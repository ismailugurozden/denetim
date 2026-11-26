import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  compileComplianceDag,
  ProductIntakeSchema,
  type CTypeLibraryKey,
  type ProductIntake
} from '@isohaccp/compiler-core';
import { C_TYPE_HAZARD_MATRIX_SPECS, RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { buildDocumentIR } from '../backend/src/compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../backend/src/compiler/docxGenerator.js';
import { generateDeterministicPdf } from '../backend/src/compiler/pdfGenerator.js';

// Valid 1x1 PNG (transparent pixel)
const SAMPLE_1X1_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function makeV6Intake(subCategory: CTypeLibraryKey, overrides: Partial<ProductIntake> = {}): ProductIntake {
  return ProductIntakeSchema.parse({
    productName: `V6 Test ${subCategory}`,
    modelCode: `V6-${subCategory.toUpperCase()}`,
    serialPrefix: 'SN-V6',
    manufacturerName: 'Anadolu V6 Makine A.Ş.',
    manufacturerVkn: '1234567890',
    manufacturerAddress: 'İkitelli OSB 12. Cadde, İstanbul',
    marketDate: '2027-04-01',
    machineSubCategory: subCategory,
    machineSubType: subCategory,
    hasMovingParts: true,
    voltageAc: 380,
    voltageDc: 24,
    powerKw: 18,
    ipRating: 'IP54',
    hasElectronicControl: true,
    hasSoftwareOrFirmware: true,
    isoScope: true,
    outputLanguage: 'bilingual',
    ...overrides
  });
}

describe('V6.0 Full Code Readiness: 11 C-Type Classes (233 Rules), White-Label Logo & Full Mode 2 Inspection', () => {
  let built: BuiltApp;
  let customerToken = '';
  let customerId = '';
  let staffAdminCookie = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      dataDir: 'memory://',
      staffDbMode: 'postgres',
      staffDataDir: 'memory://',
      rateLimitMax: 500,
      authRateLimitMax: 100
    });

    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'v6@anadolumakine.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'V6 Başmühendis',
        companyName: 'Anadolu V6 Makine A.Ş.',
        vkn: '1234567890',
        address: 'İkitelli OSB 12. Cadde, İstanbul',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(reg.statusCode).toBe(201);
    customerToken = reg.json().token as string;
    customerId = reg.json().tenant.id as string;

    const staffLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026'
      }
    });
    expect(staffLogin.statusCode).toBe(200);
    const cookieHdr = staffLogin.headers['set-cookie'];
    staffAdminCookie = Array.isArray(cookieHdr) ? cookieHdr[0].split(';')[0] : String(cookieHdr).split(';')[0];

    const allot = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/customers/${customerId}/credits`,
      headers: { cookie: staffAdminCookie },
      payload: {
        creditDelta: 20,
        subscriptionTier: 'factory_249',
        reason: 'V6.0 Test Allotment'
      }
    });
    expect(allot.statusCode).toBe(200);
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('covers all 11 specialized C-Type machinery classes with 233 unique AST rules and 33 EN ISO 12100 hazard rows', () => {
    expect(RULE_PACK_V2026_11.ruleCount).toBe(233);
    expect(C_TYPE_HAZARD_MATRIX_SPECS).toHaveLength(11);
    const totalHazardRows = C_TYPE_HAZARD_MATRIX_SPECS.reduce((acc, s) => acc + s.hazardCount, 0);
    expect(totalHazardRows).toBe(33);

    const new6Expected: Array<{ subCategory: CTypeLibraryKey; ruleId: string; hazardId: string }> = [
      { subCategory: 'robot_cobot', ruleId: 'CTYPE-016', hazardId: 'HAZ-ROB-01' },
      { subCategory: 'press', ruleId: 'CTYPE-019', hazardId: 'HAZ-PRS-01' },
      { subCategory: 'shredder', ruleId: 'CTYPE-022', hazardId: 'HAZ-SHR-01' },
      { subCategory: 'liquid_pump', ruleId: 'CTYPE-025', hazardId: 'HAZ-PMP-01' },
      { subCategory: 'centrifuge', ruleId: 'CTYPE-028', hazardId: 'HAZ-CNT-01' },
      { subCategory: 'commercial_appliance', ruleId: 'CTYPE-031', hazardId: 'HAZ-CAP-01' }
    ];

    for (const item of new6Expected) {
      const vec = makeV6Intake(item.subCategory);
      const dag = compileComplianceDag(
        vec,
        RULE_PACK_V2026_11.rules,
        RULE_PACK_V2026_11.version,
        RULE_PACK_V2026_11.sha256
      );
      expect(dag.triggeredRules.some((r) => r.id === item.ruleId)).toBe(true);
      expect(dag.iso12100Matrix.some((h) => h.hazardId === item.hazardId)).toBe(true);
    }
  });

  it('embeds optional White-Label PNG logo into DOCX & PDF deterministically and ignores malformed logo payloads safely', async () => {
    const compiledAtUtc = '2026-11-26T12:00:00.000Z';
    const vecWithLogo = makeV6Intake('robot_cobot', { brandLogoBase64: SAMPLE_1X1_PNG_DATA_URI });
    const dag = compileComplianceDag(
      vecWithLogo,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const irWithLogo = buildDocumentIR(vecWithLogo, dag, compiledAtUtc);

    const [docx1, docx2, pdf1, pdf2] = await Promise.all([
      generateDeterministicDocx(irWithLogo),
      generateDeterministicDocx(irWithLogo),
      generateDeterministicPdf(irWithLogo),
      generateDeterministicPdf(irWithLogo)
    ]);

    expect(createHash('sha256').update(docx1).digest('hex')).toBe(
      createHash('sha256').update(docx2).digest('hex')
    );
    expect(createHash('sha256').update(pdf1).digest('hex')).toBe(
      createHash('sha256').update(pdf2).digest('hex')
    );

    const docxEntries = unzipSync(new Uint8Array(docx1));
    expect(Object.keys(docxEntries).some((k) => k.startsWith('word/media/'))).toBe(true);

    // Malformed logo payload never throws
    const irBadLogo = buildDocumentIR(
      makeV6Intake('press', { brandLogoBase64: 'data:image/png;base64,INVALID_BYTES!!!' }),
      dag,
      compiledAtUtc
    );
    const [badDocx, badPdf] = await Promise.all([
      generateDeterministicDocx(irBadLogo),
      generateDeterministicPdf(irBadLogo)
    ]);
    expect(badDocx.byteLength).toBeGreaterThan(2000);
    expect(badPdf.byteLength).toBeGreaterThan(2000);
  });

  it('returns full inputVector (with BOM rows) and un-sliced triggeredRules on Mode 2 Staff Inspection', async () => {
    const comp = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${customerToken}` },
      payload: makeV6Intake('press', {
        bomRows: [
          {
            partCode: 'VLV-440',
            name: 'Dual Monitored Press Safety Valve PL e',
            quantity: 1,
            unit: 'pcs',
            category: 'safety_interlock',
            safetyComponent: true
          }
        ]
      })
    });
    expect(comp.statusCode).toBe(201);
    const draftId = comp.json().draft.draftId as string;

    const grantRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/support-grants',
      headers: { authorization: `Bearer ${customerToken}` },
      payload: {
        compiledDraftId: draftId,
        reason: 'V6 Full Mode 2 inspection check',
        durationHours: 24
      }
    });
    expect(grantRes.statusCode).toBe(201);

    const inspectRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/staff/customers/${customerId}/drafts/${draftId}/inspect`,
      headers: { cookie: staffAdminCookie }
    });
    expect(inspectRes.statusCode).toBe(200);
    const inspected = inspectRes.json().draft;
    expect(inspected.inputVector).toBeDefined();
    expect(inspected.inputVector.machineSubCategory).toBe('press');
    expect(inspected.inputVector.bomRows).toHaveLength(1);
    expect(inspected.inputVector.bomRows[0].partCode).toBe('VLV-440');
    expect(inspected.dagResult.triggeredRules.length).toBeGreaterThan(15);
  });
});
