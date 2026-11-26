import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import {
  compileComplianceDag,
  evaluatePhase2Regimes,
  normalizeBomRows,
  ProductParameterVectorSchema,
  type MachineSubType
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { buildDocumentIR } from '../backend/src/compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../backend/src/compiler/docxGenerator.js';
import { generateCycloneDxSbom } from '../backend/src/compiler/sbomGenerator.js';
import { verifyStripeWebhookSignature } from '../backend/src/services/paymentProvider.js';
import { LocalFilesystemStorageAdapter } from '../backend/src/storage/artifactStorage.js';

function makeVector(overrides: Record<string, unknown> = {}) {
  return ProductParameterVectorSchema.parse({
    productName: 'V42 Ticari Tamamlanma Ünitesi',
    modelCode: 'V42-PRO',
    serialPrefix: 'SN-2027-V42',
    manufacturerName: 'Anadolu Makine San. A.Ş.',
    manufacturerVkn: '1234567890',
    manufacturerAddress: 'Ankara OSB, Türkiye',
    marketDate: '2027-03-01',
    ...overrides
  });
}

describe('V4.2 Commercial Completion: 200 AST C-Type Rules, 4-Layer DOCX, Local Storage, Payment Adapters & Zero-Fabrication SBOM', () => {
  let built: BuiltApp;
  let storageDir = '';
  const stripeWebhookSecret = 'whsec_test_secret_v42_minimum_64_chars_abcdef0123456789abcdef012345';

  beforeAll(async () => {
    storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'isohaccp-v42-storage-'));
    built = await buildApp({
      dbMode: 'sqlite',
      dataDir: ':memory:',
      staffDbMode: 'sqlite',
      staffDataDir: ':memory:',
      jwtSecret: 'v42-customer-secret-minimum-64-chars-1111222233334444555566667777',
      staffJwtSecret: 'v42-staff-secret-minimum-64-chars-aaaabbbbccccddddeeeeffff00001111',
      paymentWebhookSecret: 'v42-webhook-secret-minimum-64-chars-99998888777766665555444433332222',
      storageMode: 'local',
      storageLocalDir: storageDir
    });
  });

  afterAll(async () => {
    await built.app.close();
    if (storageDir && fs.existsSync(storageDir)) {
      fs.rmSync(storageDir, { recursive: true, force: true });
    }
  });

  it('covers all 12 previously absent C-type standards across 233 unique AST rules and evaluates machineSubType deterministically', () => {
    expect(RULE_PACK_V2026_11.ruleCount).toBe(233);
    expect(new Set(RULE_PACK_V2026_11.rules.map((r) => r.id)).size).toBe(233);

    const corpus = RULE_PACK_V2026_11.rules
      .map((r) => `${r.normativeCode} ${r.titleTr}`)
      .join(' | ');

    const requiredCStandards = [
      'EN 453',
      'EN 454',
      'EN 12505',
      'EN 13951',
      'EN 415',
      'EN ISO 10218',
      'EN 619',
      'EN 12012',
      'EN ISO 16092',
      'EN 60335',
      'EN ISO 13688',
      'EN 1090-1'
    ];
    for (const std of requiredCStandards) {
      expect(corpus).toContain(std);
    }

    const expectedSubTypeRuleMap: Array<[MachineSubType, string, string]> = [
      ['food_mixer', 'MACH-026', 'EN 453:2014'],
      ['centrifuge', 'MACH-028', 'EN 12505'],
      ['liquid_pump', 'MACH-029', 'EN 13951'],
      ['packaging', 'MACH-030', 'EN 415-1'],
      ['robot_cobot', 'MACH-031', 'EN ISO 10218'],
      ['conveyor', 'MACH-032', 'EN 619'],
      ['shredder', 'MACH-033', 'EN 12012'],
      ['press', 'MACH-034', 'EN ISO 16092']
    ];

    for (const [subType, ruleId, stdPrefix] of expectedSubTypeRuleMap) {
      const vec = makeVector({ hasMovingParts: true, machineSubType: subType });
      const dag = compileComplianceDag(
        vec,
        RULE_PACK_V2026_11.rules,
        RULE_PACK_V2026_11.version,
        RULE_PACK_V2026_11.sha256
      );
      expect(dag.triggeredRules.some((r) => r.id === ruleId)).toBe(true);
      expect(dag.technicalFileStandards.some((s) => s.includes(stdPrefix))).toBe(true);
    }
  });

  it('produces rich Phase 2 CPR/MDR/PPE/TSD regime rationales via evaluatePhase2Regimes inside sec-08-phase2-regimes', () => {
    const vec = makeVector({
      isConstructionProduct: true,
      isMedicalDevice: true,
      hasElectronicControl: true,
      isPpeProduct: true,
      isToyProduct: true
    });
    const assessments = evaluatePhase2Regimes(vec);
    expect(assessments.map((a) => a.regimeCode)).toEqual([
      '(EU) 2024/3110 (CPR)',
      '(EU) 2017/745 (MDR)',
      '(EU) 2016/425 (PPE)',
      '2009/48/EC (TSD) / (EU) 2025/2509'
    ]);

    const dag = compileComplianceDag(
      vec,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const ir = buildDocumentIR(vec, dag, '2026-11-26T00:00:00.000Z');
    const sec08 = ir.sections.find((s) => s.sectionId === 'sec-08-phase2-regimes');
    expect(sec08).toBeDefined();
    expect(sec08!.paragraphsTr.join('\n')).toContain('AVCP');
    expect(sec08!.paragraphsTr.join('\n')).toContain('EUDAMED');
    expect(dag.triggeredRules.some((r) => r.id === 'CEX-015')).toBe(true);
    expect(dag.triggeredRules.some((r) => r.id === 'CEX-016')).toBe(true);
    expect(dag.triggeredRules.some((r) => r.id === 'CEX-017')).toBe(true);
  });

  it('propagates BomRow.version into CycloneDX v1.5 and omits synthetic @1.0.0 when version is absent', () => {
    const bomReport = normalizeBomRows([
      {
        partCode: 'PLC-FW-1',
        name: 'Safety Firmware With Declared Rev',
        version: '3.4.2-lts',
        quantity: 1,
        unit: 'pcs',
        category: 'software_firmware'
      },
      {
        partCode: 'WIFI-CHIP-2',
        name: 'Unversioned Wi-Fi Radio Chip',
        quantity: 1,
        unit: 'pcs',
        category: 'radio_wireless'
      }
    ]);

    const vec = makeVector({
      hasElectronicControl: true,
      hasRadioModule: true,
      radioProtocols: ['Wi-Fi'],
      hasSoftwareOrFirmware: true,
      bomRows: bomReport.rows
    });
    const dag = compileComplianceDag(
      vec,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const sbom = generateCycloneDxSbom(vec, dag, '2026-11-26T00:00:00.000Z');
    const parsed = JSON.parse(sbom.json) as {
      components: Array<{
        'bom-ref': string;
        version?: string;
        purl?: string;
        properties: Array<{ name: string; value: string }>;
      }>;
    };

    const fw = parsed.components.find((c) => c['bom-ref'].includes('PLC-FW-1'));
    expect(fw?.version).toBe('3.4.2-lts');
    expect(fw?.purl).toBe('pkg:generic/plc-fw-1@3.4.2-lts');

    const radio = parsed.components.find((c) => c['bom-ref'].includes('WIFI-CHIP-2'));
    expect(radio?.version).toBeUndefined();
    expect(radio?.purl).toBe('pkg:generic/wifi-chip-2');
    expect(
      radio?.properties.some((p) => p.name === 'isohaccp:versionStatus' && p.value === 'VERSION_VERIFICATION_REQUIRED')
    ).toBe(true);
  });

  it('preserves bit-level determinism on 4-layer VML watermarked DOCX buffers', async () => {
    const vec = makeVector({ hasMovingParts: true, voltageAc: 380, foodContact: true });
    const dag = compileComplianceDag(
      vec,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const ir = buildDocumentIR(vec, dag, '2026-11-26T00:00:00.000Z');
    const doc1 = await generateDeterministicDocx(ir);
    const doc2 = await generateDeterministicDocx(ir);
    expect(doc1.equals(doc2)).toBe(true);

    const headerXml = strFromU8(unzipSync(new Uint8Array(doc1))['word/header1.xml']);
    expect(headerXml).toContain('PowerPlusWaterMarkObject357476642');
    expect(headerXml).toContain('TASLAK - RESMİ BELGE DEĞİLDİR');
  });

  it('stores artifacts cleanly on LocalFilesystemStorageAdapter, leaves DB inline BYTEA empty, verifies disk SHA-256 & rejects tampered files', async () => {
    const health = await built.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json().storageMode).toBe('local');
    expect(health.json().ruleCount).toBe(233);

    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'storage-test@v42.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Storage Tester',
        companyName: 'V42 Depolama San. A.Ş.',
        vkn: '1234567890',
        address: 'Ankara OSB',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(reg.statusCode).toBe(201);
    const token = reg.json().token as string;
    const tenantId = reg.json().tenant.id as string;

    const comp = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: makeVector({ hasMovingParts: true, voltageAc: 380 }) }
    });
    expect(comp.statusCode).toBe(201);
    const draft = comp.json().draft;
    const draftId = draft.draftId as string;

    // Inline BYTEA in DB must be empty when STORAGE_MODE=local
    const dbByteRow = await built.db.querySystem<{ docx_len: number; pdf_len: number }>(
      'SELECT LENGTH(docx_bytes) AS docx_len, LENGTH(pdf_bytes) AS pdf_len FROM compiled_drafts WHERE id = $1',
      [draftId]
    );
    expect(Number(dbByteRow.rows[0].docx_len)).toBe(0);
    expect(Number(dbByteRow.rows[0].pdf_len)).toBe(0);

    // Content-addressed files must exist on disk
    const pdfDiskPath = path.join(storageDir, tenantId.toLowerCase(), `${draft.pdfSha256}.pdf`);
    expect(fs.existsSync(pdfDiskPath)).toBe(true);

    // Sign Clickwrap & verify download reads cleanly from disk storage
    const sign = await built.app.inject({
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
    expect(sign.statusCode).toBe(200);

    const dlPdf = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/pdf`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(dlPdf.statusCode).toBe(200);
    expect(dlPdf.rawPayload.byteLength).toBeGreaterThan(2000);

    // Corrupting the file on disk must fail integrity check
    const origDiskBytes = fs.readFileSync(pdfDiskPath);
    const badDiskBytes = Buffer.from(origDiskBytes);
    badDiskBytes[100] ^= 0xff;
    fs.writeFileSync(pdfDiskPath, badDiskBytes);
    await expect(
      (built.artifactStorage as LocalFilesystemStorageAdapter).getObject({
        tenantId,
        sha256: draft.pdfSha256,
        extension: 'pdf'
      })
    ).rejects.toThrow(/STORAGE_INTEGRITY_MISMATCH/);

    // Restore valid bytes and verify retention purge behavior
    fs.writeFileSync(pdfDiskPath, origDiskBytes);
    const oldTime = new Date(Date.now() - 40 * 86_400_000);
    fs.utimesSync(pdfDiskPath, oldTime, oldTime);
    const purged = await (built.artifactStorage as LocalFilesystemStorageAdapter).purgeExpired(30);
    expect(purged).toBeGreaterThanOrEqual(1);
    expect(fs.existsSync(pdfDiskPath)).toBe(false);
  });

  it('handles disabled payment mode safely in production without gateway keys and verifies Stripe HMAC webhook idempotently', async () => {
    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'billing-v42@firma.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Billing Tester',
        companyName: 'V42 Ödeme San. A.Ş.',
        vkn: '1111111114',
        address: 'İzmir OSB',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(reg.statusCode).toBe(201);
    const token = reg.json().token as string;
    const tenantId = reg.json().tenant.id as string;

    // Without gateway keys in test env, checkout-session enters sandbox mode
    const sessionRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/checkout-session',
      headers: { authorization: `Bearer ${token}` },
      payload: { planId: 'consultant_pro_79' }
    });
    expect(sessionRes.statusCode).toBe(200);
    expect(sessionRes.json().mode).toBe('sandbox');

    // Verify Stripe HMAC webhook endpoint with STRIPE_WEBHOOK_SECRET
    const prevStripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    process.env.STRIPE_WEBHOOK_SECRET = stripeWebhookSecret;
    try {
      const eventPayload = JSON.stringify({
        id: 'evt_v42_001',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_v42_001',
            client_reference_id: tenantId,
            metadata: {
              tenantId,
              planId: 'consultant_pro_79',
              paymentReference: 'STRIPE-CS-V42-001'
            }
          }
        }
      });
      const ts = Math.floor(Date.now() / 1000);
      const sigHex = createHmac('sha256', stripeWebhookSecret)
        .update(`${ts}.${eventPayload}`, 'utf8')
        .digest('hex');

      expect(
        verifyStripeWebhookSignature(eventPayload, `t=${ts},v1=${sigHex}`, stripeWebhookSecret)
      ).toBe(true);

      const badRes = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/webhook/stripe',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': `t=${ts},v1=${'0'.repeat(64)}`
        },
        payload: eventPayload
      });
      expect(badRes.statusCode).toBe(403);

      const okRes = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/webhook/stripe',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': `t=${ts},v1=${sigHex}`
        },
        payload: eventPayload
      });
      expect(okRes.statusCode).toBe(200);
      expect(okRes.json().subscriptionTier).toBe('consultant_pro_79');
      expect(okRes.json().draftCredits).toBe(9999);

      const replayRes = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/webhook/stripe',
        headers: {
          'content-type': 'application/json',
          'stripe-signature': `t=${ts},v1=${sigHex}`
        },
        payload: eventPayload
      });
      expect(replayRes.statusCode).toBe(200);
      expect(replayRes.json().alreadyProcessed).toBe(true);
    } finally {
      if (prevStripeWebhookSecret !== undefined) {
        process.env.STRIPE_WEBHOOK_SECRET = prevStripeWebhookSecret;
      } else {
        delete process.env.STRIPE_WEBHOOK_SECRET;
      }
    }

    // Verify PaymentProviderService selects 'disabled' in NODE_ENV=production without gateway keys
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSandbox = process.env.ALLOW_SANDBOX_CHECKOUT;
    const prevStripe = process.env.STRIPE_SECRET_KEY;
    const prevIyzKey = process.env.IYZICO_API_KEY;
    const prevIyzSec = process.env.IYZICO_SECRET_KEY;
    process.env.NODE_ENV = 'production';
    delete process.env.ALLOW_SANDBOX_CHECKOUT;
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.IYZICO_API_KEY;
    delete process.env.IYZICO_SECRET_KEY;
    try {
      const { PaymentProviderService } = await import('../backend/src/services/paymentProvider.js');
      const prodProvider = new PaymentProviderService();
      expect(prodProvider.mode).toBe('disabled');
      const disabledOutcome = await prodProvider.createCheckoutSession({
        plan: {
          id: 'single_credit_49',
          nameTr: '1. Tekil Ürün',
          priceUsd: 49,
          billingCycle: 'Tek Seferlik',
          creditsAdded: 1,
          descriptionTr: 'Test'
        },
        tenantId,
        customerEmail: 'billing-v42@firma.com.tr',
        successUrl: 'https://app.isohaccp.com/?billing=success',
        cancelUrl: 'https://app.isohaccp.com/?billing=cancelled',
        billingSigningSecret: 'secret'
      });
      expect(disabledOutcome.mode).toBe('disabled');
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevSandbox !== undefined) process.env.ALLOW_SANDBOX_CHECKOUT = prevSandbox;
      if (prevStripe !== undefined) process.env.STRIPE_SECRET_KEY = prevStripe;
      if (prevIyzKey !== undefined) process.env.IYZICO_API_KEY = prevIyzKey;
      if (prevIyzSec !== undefined) process.env.IYZICO_SECRET_KEY = prevIyzSec;
    }
  });
});
