import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import http from 'node:http';
import {
  calculateHaccpPlan,
  calculateIso9001Gaps,
  compileComplianceDag,
  parseVoltageString,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { analyzeUploadedDocument } from '../backend/src/compiler/gapScanner.js';
import { generateCycloneDxSbom } from '../backend/src/compiler/sbomGenerator.js';
import { S3CompatibleStorageAdapter } from '../backend/src/storage/artifactStorage.js';

function makeVector(overrides: Partial<ProductParameterVector> = {}): ProductParameterVector {
  return {
    productName: 'V4.3 Endüstriyel Test Ünitesi',
    modelCode: 'V43-TEST',
    serialPrefix: 'SN-V43',
    manufacturerName: 'Anadolu Mühendislik A.Ş.',
    manufacturerVkn: '1234567890',
    manufacturerAddress: 'OSB 4. Cadde, Ankara',
    marketDate: '2027-02-15',
    machineSubType: 'general',
    hasMovingParts: false,
    isHighRiskAnnexI: false,
    isPartlyCompletedMachinery: false,
    hasAdaptiveAI: false,
    voltageAc: 0,
    voltageDc: 24,
    frequencyHz: 50,
    powerKw: 1.5,
    ipRating: 'IP65',
    hasElectronicControl: true,
    hasRadioModule: false,
    radioProtocols: [],
    hasSoftwareOrFirmware: true,
    isLargeScaleStationaryIndustrialTool: false,
    maxPressureBar: 0,
    vesselVolumeL: 0,
    fluidGroup: 'group2_liquid',
    atexZone: 'none',
    foodContact: false,
    isFoodProcessFacility: false,
    foodContactMaterials: ['AISI 304'],
    processTempC: 25,
    hygieneZone: 'non_food_zone',
    isoScope: true,
    iso13849Input: {
      severity: 'S2',
      frequency: 'F2',
      possibility: 'P1',
      safetyFunctionName: 'Acil Stop'
    },
    haccpSteps: [],
    iso9001Checklist: {
      hasClimateChangeAssessment: false,
      hasQualityCultureProgram: false,
      hasDigitalTraceabilityMatrix: true,
      hasCalibrationRecords: false,
      hasInternalAuditSchedule: false,
      hasManagementReviewInputs: false,
      hasSupplierEvaluation: false,
      hasDesignVerificationPlan: false,
      hasRiskOpportunityRegister: false,
      hasNonconformityCapaLog: false
    },
    bomRows: [],
    outputLanguage: 'bilingual',
    ...overrides
  };
}

describe('V4.3 Hardening & Polish Verification Suite', () => {
  it('enforces distinct >= 32-char TOTP_ENCRYPTION_KEY in NODE_ENV=production', async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevJwt = process.env.JWT_SECRET;
    const prevStaffJwt = process.env.STAFF_JWT_SECRET;
    const prevTotp = process.env.TOTP_ENCRYPTION_KEY;

    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'prod-customer-secret-distinct-at-least-32-chars-001';
    process.env.STAFF_JWT_SECRET = 'prod-staff-secret-distinct-at-least-32-chars-002';
    delete process.env.TOTP_ENCRYPTION_KEY;

    try {
      await expect(buildApp({ dbMode: 'sqlite', dataDir: ':memory:' })).rejects.toThrow(
        /TOTP_ENCRYPTION_KEY zorunludur/
      );

      process.env.TOTP_ENCRYPTION_KEY = process.env.STAFF_JWT_SECRET;
      await expect(buildApp({ dbMode: 'sqlite', dataDir: ':memory:' })).rejects.toThrow(
        /TOTP_ENCRYPTION_KEY zorunludur/
      );
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevJwt !== undefined) process.env.JWT_SECRET = prevJwt;
      else delete process.env.JWT_SECRET;
      if (prevStaffJwt !== undefined) process.env.STAFF_JWT_SECRET = prevStaffJwt;
      else delete process.env.STAFF_JWT_SECRET;
      if (prevTotp !== undefined) process.env.TOTP_ENCRYPTION_KEY = prevTotp;
      else delete process.env.TOTP_ENCRYPTION_KEY;
    }
  });

  it('verifies S3CompatibleStorageAdapter SigV4 PUT/GET/DELETE and tamper rejection against ephemeral HTTP server', async () => {
    const store = new Map<string, Buffer>();
    let tamperNextGet = false;

    const s3Server = http.createServer((req, res) => {
      const key = (req.url || '').replace(/^\/+/, '');
      if (req.method === 'PUT') {
        expect(String(req.headers.authorization || '')).toContain('AWS4-HMAC-SHA256');
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(Buffer.from(c)));
        req.on('end', () => {
          store.set(key, Buffer.concat(chunks));
          res.writeHead(200).end();
        });
        return;
      }
      if (req.method === 'GET') {
        const val = store.get(key);
        if (!val) {
          res.writeHead(404).end();
          return;
        }
        const out = tamperNextGet ? Buffer.from([...val.subarray(0, 10), val[10] ^ 0xff, ...val.subarray(11)]) : val;
        tamperNextGet = false;
        res.writeHead(200, { 'Content-Type': 'application/pdf' }).end(out);
        return;
      }
      if (req.method === 'DELETE') {
        store.delete(key);
        res.writeHead(204).end();
        return;
      }
      res.writeHead(405).end();
    });

    await new Promise<void>((resolve) => s3Server.listen(0, '127.0.0.1', () => resolve()));
    const addr = s3Server.address() as { port: number };
    const endpoint = `http://127.0.0.1:${addr.port}`;

    try {
      const s3 = new S3CompatibleStorageAdapter({
        endpoint,
        bucket: 'v43-bucket',
        region: 'eu-central-1',
        accessKeyId: 'test-access-key',
        secretAccessKey: 'test-secret-key',
        forcePathStyle: true
      });
      const tenantId = '11111111-1111-4111-8111-111111111111';
      const bytes = Buffer.from('%PDF-1.7\nV43 deterministic S3 test payload', 'utf8');
      const sha256 = createHash('sha256').update(bytes).digest('hex');

      const key = await s3.putObject({
        tenantId,
        sha256,
        extension: 'pdf',
        contentType: 'application/pdf',
        bytes
      });
      expect(key).toBe(`${tenantId}/${sha256}.pdf`);

      const downloaded = await s3.getObject({ tenantId, sha256, extension: 'pdf' });
      expect(downloaded?.equals(bytes)).toBe(true);

      tamperNextGet = true;
      await expect(s3.getObject({ tenantId, sha256, extension: 'pdf' })).rejects.toThrow(
        /STORAGE_INTEGRITY_MISMATCH/
      );

      expect(await s3.deleteObject({ tenantId, sha256, extension: 'pdf' })).toBe(true);
      expect(await s3.getObject({ tenantId, sha256, extension: 'pdf' })).toBeNull();
    } finally {
      await new Promise<void>((resolve) => s3Server.close(() => resolve()));
    }
  });

  it('fixes compiler edge cases: pre-2027 adaptive AI, press NB flag, non-overlapping ISO 13855, bracketed locks, dual AC/DC, mechanical BOM SBOM & 2029-09-30', async () => {
    // 1. Pre-2027 adaptive AI moving machine: (EU) 2023/1230 appears only in docDirectives (never excludedDirectives)
    const aiMovingPre2027 = compileComplianceDag(
      makeVector({ hasMovingParts: true, hasAdaptiveAI: true, marketDate: '2026-12-01' }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(aiMovingPre2027.docDirectives.some((d) => d.code === '(EU) 2023/1230')).toBe(true);
    expect(aiMovingPre2027.excludedDirectives.some((d) => d.code === '(EU) 2023/1230')).toBe(false);

    // 2. Non-moving adaptive AI at 230VAC: LVD excluded cleanly & ELEC-001/002 do NOT fire
    const aiStatic230 = compileComplianceDag(
      makeVector({ hasMovingParts: false, hasAdaptiveAI: true, voltageAc: 230 }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(aiStatic230.docDirectives.some((d) => d.code === '2014/35/EU (LVD)')).toBe(false);
    expect(aiStatic230.excludedDirectives.some((d) => d.code === '2014/35/EU (LVD)')).toBe(true);
    expect(aiStatic230.triggeredRules.some((r) => r.id === 'ELEC-001' || r.id === 'ELEC-002')).toBe(false);

    // 3. Press subtype sets notifiedBodyMandatory=true via MACH-034 without needing isHighRiskAnnexI
    const pressDag = compileComplianceDag(
      makeVector({ hasMovingParts: true, machineSubType: 'press', isHighRiskAnnexI: false }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(pressDag.notifiedBodyMandatory).toBe(true);
    // MACH-017 (:2010) and MACH-035 (:2024) never overlap
    const has17 = pressDag.triggeredRules.some((r) => r.id === 'MACH-017');
    const has35 = pressDag.triggeredRules.some((r) => r.id === 'MACH-035');
    expect(has17).toBe(false);
    expect(has35).toBe(true);

    // 4. Bracketed lock prefixes in HACCP & ISO 9001 calculators
    const haccp = calculateHaccpPlan(makeVector({ foodContact: true }));
    expect(haccp.evaluatedSteps[0]?.verificationRecordLock).toMatch(/^\[KANIT_GEREKLİ\]:/);
    const iso = calculateIso9001Gaps(makeVector({ isoScope: true }));
    const lockedClauses = iso.clauses.filter((c) => c.requiredEvidenceLock);
    expect(lockedClauses.length).toBeGreaterThan(0);
    expect(lockedClauses.every((c) => /^\[[A-ZÇĞİÖŞÜ_]+\]:/.test(c.requiredEvidenceLock!))).toBe(true);

    // 5. Dual "380V AC / 24V DC" parser
    const parsedDual = parseVoltageString('380V AC / 24V DC 50Hz');
    expect(parsedDual.acV).toBe(380);
    expect(parsedDual.dcV).toBe(24);
    expect(parsedDual.frequencyHz).toBe(50);

    // 6. Mechanical-only BOM rows fallback to baseline electronic/software SBOM components
    const mechBomVec = makeVector({
      hasMovingParts: true,
      hasRadioModule: true,
      radioProtocols: ['Wi-Fi'],
      bomRows: [
        {
          partCode: 'FRAME-01',
          name: 'AISI 304 Govde',
          quantity: 1,
          unit: 'pcs',
          category: 'mechanical'
        }
      ]
    });
    const mechDag = compileComplianceDag(
      mechBomVec,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const sbom = generateCycloneDxSbom(mechBomVec, mechDag, '2026-11-26T00:00:00.000Z');
    const parsedSbom = JSON.parse(sbom.json) as { components: Array<{ name: string }> };
    expect(parsedSbom.components.length).toBeGreaterThan(0);

    // 7. Gap Scanner cites official ISO 9001:2026 IAF deadline 2029-09-30
    const scanReport = await analyzeUploadedDocument(
      Buffer.from('Kalite sistemimiz ISO 9001:2015 belgelidir.', 'utf8'),
      'iso2015.txt',
      'text/plain'
    );
    const isoFinding = scanReport.findings.find(
      (f) => f.category === 'iso_9001_2026_gap' && f.detectedToken === 'ISO 9001:2015'
    );
    expect(isoFinding?.legalReference).toContain('2029-09-30');
    expect(RULE_PACK_V2026_11.version).toBe('2026.11.9-v6.0');
    expect(RULE_PACK_V2026_11.rules.find((r) => r.id === 'MACH-011')?.normativeCode).toBe('EN ISO 14119:2025');
    expect(RULE_PACK_V2026_11.rules.find((r) => r.id === 'RAD-008')?.normativeCode).toBe('ETSI EN 301 893 V2.2.1');
    expect(RULE_PACK_V2026_11.rules.find((r) => r.id === 'GFSI-010')?.normativeCode).toBe('SQF Code Edition 10');
  });

  describe('SQLite WAL concurrency, Clickwrap SBOM preview watermarks, and iyzico webhook flow', () => {
    let built: BuiltApp;
    let mockIyzicoServer: http.Server;
    let prevIyzKey: string | undefined;
    let prevIyzSec: string | undefined;
    let prevIyzUrl: string | undefined;

    beforeAll(async () => {
      mockIyzicoServer = http.createServer((req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(Buffer.from(c)));
        req.on('end', () => {
          if (req.url === '/payment/iyzipos/checkoutform/auth/ecom/detail') {
            const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { token?: string };
            if (body.token === 'valid-iyz-token-123') {
              res.writeHead(200, { 'Content-Type': 'application/json' }).end(
                JSON.stringify({
                  status: 'success',
                  paymentStatus: 'SUCCESS',
                  paymentId: 'IYZ-PAY-9001',
                  conversationId: 'PAY-IYZ-V43-001',
                  basketId: `${registeredTenantId}:consultant_pro_79`
                })
              );
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json' }).end(
              JSON.stringify({ status: 'failure', paymentStatus: 'FAILURE', errorMessage: 'Invalid token' })
            );
            return;
          }
          res.writeHead(404).end();
        });
      });

      await new Promise<void>((resolve) => mockIyzicoServer.listen(0, '127.0.0.1', () => resolve()));
      const port = (mockIyzicoServer.address() as { port: number }).port;

      prevIyzKey = process.env.IYZICO_API_KEY;
      prevIyzSec = process.env.IYZICO_SECRET_KEY;
      prevIyzUrl = process.env.IYZICO_BASE_URL;
      process.env.IYZICO_API_KEY = 'iyz-test-api-key';
      process.env.IYZICO_SECRET_KEY = 'iyz-test-secret-key';
      process.env.IYZICO_BASE_URL = `http://127.0.0.1:${port}`;

      built = await buildApp({
        dbMode: 'sqlite',
        dataDir: ':memory:',
        staffDbMode: 'sqlite',
        staffDataDir: ':memory:'
      });
    });

    let registeredTenantId = '';

    afterAll(async () => {
      if (built) await built.app.close();
      await new Promise<void>((resolve) => mockIyzicoServer.close(() => resolve()));
      if (prevIyzKey !== undefined) process.env.IYZICO_API_KEY = prevIyzKey;
      else delete process.env.IYZICO_API_KEY;
      if (prevIyzSec !== undefined) process.env.IYZICO_SECRET_KEY = prevIyzSec;
      else delete process.env.IYZICO_SECRET_KEY;
      if (prevIyzUrl !== undefined) process.env.IYZICO_BASE_URL = prevIyzUrl;
      else delete process.env.IYZICO_BASE_URL;
    });

    it('runs concurrent SQLite withTenant calls safely, tags unsigned SBOM preview, and processes iyzico callback idempotently', async () => {
      const reg = await built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: 'v43-sqlite@firma.com.tr',
          password: 'StrongPassword!2026',
          fullName: 'V43 Mühendisi',
          companyName: 'V43 Kaynak ve Otomasyon A.Ş.',
          vkn: '1234567890',
          address: 'Bursa NOSAB',
          acceptedTtk18: true,
          acceptedTbk115: true
        }
      });
      expect(reg.statusCode).toBe(201);
      const token = reg.json().token as string;
      registeredTenantId = reg.json().tenant.id as string;

      // Concurrent SQLite withTenant reads/queries must not throw transaction-nesting error
      const concurrent = await Promise.all(
        Array.from({ length: 8 }, (_, idx) =>
          built.db.withTenant(registeredTenantId, async (tx) => {
            await Promise.resolve();
            const r = await tx.query<{ n: number }>(`SELECT ${idx + 1} AS n`);
            return Number(r.rows[0]?.n ?? 0);
          })
        )
      );
      expect(concurrent).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

      const comp = await built.app.inject({
        method: 'POST',
        url: '/api/v1/compiler/compile',
        headers: { authorization: `Bearer ${token}` },
        payload: {
          vector: makeVector({ hasMovingParts: true, hasRadioModule: true, radioProtocols: ['Wi-Fi'] })
        }
      });
      expect(comp.statusCode).toBe(201);
      const draftId = comp.json().draft.draftId as string;

      // Unsigned preview carries legal preview header + metadata property while download/sbom returns 403
      const previewSbom = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftId}/sbom.json`,
        headers: { authorization: `Bearer ${token}` }
      });
      expect(previewSbom.statusCode).toBe(200);
      expect(previewSbom.headers['x-preview-only']).toBe('true');
      expect(previewSbom.body).toContain('UNVERIFIED_PREVIEW_CLICKWRAP_REQUIRED');

      const blockedDownload = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftId}/download/sbom`,
        headers: { authorization: `Bearer ${token}` }
      });
      expect(blockedDownload.statusCode).toBe(403);

      // Sign Clickwrap then verify /sbom.json drops X-Preview-Only and /download/sbom returns 200
      const signRes = await built.app.inject({
        method: 'POST',
        url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
        headers: { authorization: `Bearer ${token}` },
        payload: {
          acceptedDraftStatus: true,
          acceptedTbk115: true,
          acceptedLiabilityCap: true,
          confirmedVkn: '1234567890'
        }
      });
      expect(signRes.statusCode).toBe(200);

      const signedSbom = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftId}/sbom.json`,
        headers: { authorization: `Bearer ${token}` }
      });
      expect(signedSbom.statusCode).toBe(200);
      expect(signedSbom.headers['x-preview-only']).toBeUndefined();
      expect(signedSbom.body).not.toContain('UNVERIFIED_PREVIEW_CLICKWRAP_REQUIRED');

      const dlSbom = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftId}/download/sbom`,
        headers: { authorization: `Bearer ${token}` }
      });
      expect(dlSbom.statusCode).toBe(200);

      // iyzico webhook: rejects bad token, credits valid token once, and replays idempotently (200 alreadyProcessed)
      const badIyz = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/webhook/iyzico',
        headers: { accept: 'application/json' },
        payload: { token: 'invalid-iyz-token' }
      });
      expect(badIyz.statusCode).toBe(403);

      const okIyz = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/webhook/iyzico',
        headers: { accept: 'application/json' },
        payload: { token: 'valid-iyz-token-123' }
      });
      expect(okIyz.statusCode).toBe(200);
      expect(okIyz.json().subscriptionTier).toBe('consultant_pro_79');
      expect(okIyz.json().draftCredits).toBe(9999);

      const replayIyz = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/webhook/iyzico',
        headers: { accept: 'application/json' },
        payload: { token: 'valid-iyz-token-123' }
      });
      expect(replayIyz.statusCode).toBe(200);
      expect(replayIyz.json().alreadyProcessed).toBe(true);
    });
  });
});
