import { createHmac } from 'node:crypto';
import { crc32 } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  calculateHaccpPlan,
  calculatePedCategory,
  compileComplianceDag,
  normalizeBomRows,
  parseXlsxBufferToRows,
  ProductParameterVectorSchema
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11, SUPERSEDED_STANDARDS_REGISTRY } from '@isohaccp/rule-packs';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { extractClientIp } from '../backend/src/auth/security.js';
import { generateTotpCode } from '../backend/src/auth/totp.js';
import { EmailService } from '../backend/src/services/emailService.js';

function createStoredZip(entries: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.from(entry.content, 'utf8');
    const crc = crc32(dataBuf) >>> 0;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function makeBaseVector(overrides: Record<string, unknown> = {}) {
  return ProductParameterVectorSchema.parse({
    productName: 'Endüstriyel Otomasyon Ünitesi',
    modelCode: 'V41-UNIT',
    serialPrefix: 'SN-V41',
    manufacturerName: 'Anadolu Makine A.Ş.',
    manufacturerVkn: '1234567890',
    manufacturerAddress: 'Ankara OSB, Türkiye',
    marketDate: '2027-02-01',
    ...overrides
  });
}

describe('V4.1 Full-System Remediation Regression Suite', () => {
  let built: BuiltApp;
  const webhookSecret = 'prod-webhook-secret-minimum-64-chars-abcdef0123456789abcdef01234567';
  const totpKey = 'prod-totp-aes-key-minimum-64-chars-9876543210fedcba9876543210fedcba';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'sqlite',
      dataDir: ':memory:',
      staffDbMode: 'sqlite',
      staffDataDir: ':memory:',
      jwtSecret: 'customer-jwt-secret-test-minimum-64-chars-111122223333444455556666',
      staffJwtSecret: 'staff-jwt-secret-test-minimum-64-chars-aaaabbbbccccddddeeeeffff',
      paymentWebhookSecret: webhookSecret,
      totpEncryptionKey: totpKey
    });
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('prevents BOM keyword substring false positives (cable/flexible/25g/3045) while catching exact BLE/5G', () => {
    const cleanReport = normalizeBomRows([
      {
        partCode: 'CBL-01',
        name: 'Flexible Armored Cable Assembly 25g Shielded',
        quantity: 2,
        unit: 'pcs',
        material: 'Alloy 3045 Steel'
      }
    ]);
    expect(cleanReport.detectedRadioModule).toBe(false);
    expect(cleanReport.detectedFoodContactMaterials).toEqual([]);

    const radioReport = normalizeBomRows([
      {
        partCode: 'MOD-02',
        name: 'Industrial BLE / 5G Telemetry Gateway',
        quantity: 1,
        unit: 'pcs',
        material: 'AISI 304 Stainless Housing'
      }
    ]);
    expect(radioReport.detectedRadioModule).toBe(true);
    expect(radioReport.detectedFoodContactMaterials.length).toBeGreaterThan(0);
  });

  it('parses OOXML .xlsx with relative worksheet targets and self-closing <c .../> empty cells', () => {
    const zip = createStoredZip([
      {
        name: 'xl/workbook.xml',
        content:
          '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="BOM" sheetId="1" r:id="rId1"/></sheets></workbook>'
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        content:
          '<Relationships><Relationship Id="rId1" Target="../worksheets/sheet2.xml"/></Relationships>'
      },
      {
        name: 'xl/worksheets/sheet2.xml',
        content:
          '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>PartCode</t></is></c><c r="B1" t="inlineStr"><is><t>Name</t></is></c><c r="C1" t="inlineStr"><is><t>Quantity</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>MTR-1</t></is></c><c r="B2"/><c r="C2"><v>4</v></c></row></sheetData></worksheet>'
      }
    ]);

    const rows = parseXlsxBufferToRows(zip);
    expect(rows).toHaveLength(1);
    expect(rows[0].PartCode).toBe('MTR-1');
    expect(rows[0].Name).toBe('');
    expect(rows[0].Quantity).toBe('4');
  });

  it('fixes PED zero-volume guard, PATX-002 Category II-IV precision, SPVD liquid exclusion, MACH-022 AI-only scope, ELEC-001 upper bound, and HACCP cold-chain limits', () => {
    const zeroVolPed = calculatePedCategory(12, 0, 'group2_gas');
    expect(zeroVolPed.applicable).toBe(false);
    expect(zeroVolPed.category).toBe('NONE');

    // group2_gas Cat I (PS=10, V=10 -> 100 bar*L <= 200) must NOT fire PATX-002 Notified Body lock
    const gasCatIDag = compileComplianceDag(
      makeBaseVector({
        hasMovingParts: false,
        maxPressureBar: 10,
        vesselVolumeL: 10,
        fluidGroup: 'group2_gas',
        foodContact: false
      }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(gasCatIDag.pedClassification.category).toBe('CAT_I');
    expect(gasCatIDag.triggeredRules.some((r) => r.id === 'PATX-002')).toBe(false);
    expect(gasCatIDag.triggeredRules.some((r) => r.id === 'PATX-006')).toBe(true);

    // group2_liquid food tank (PS=8, V=100) must NOT trigger PATX-002 or PATX-006 SPVD
    const foodTankDag = compileComplianceDag(
      makeBaseVector({
        hasMovingParts: false,
        maxPressureBar: 8,
        vesselVolumeL: 100,
        fluidGroup: 'group2_liquid',
        foodContact: true
      }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(foodTankDag.pedClassification.category).toBe('SEP');
    expect(foodTankDag.triggeredRules.some((r) => r.id === 'PATX-002')).toBe(false);
    expect(foodTankDag.triggeredRules.some((r) => r.id === 'PATX-006')).toBe(false);

    // group1_gas Cat II (PS=10, V=10 -> 100 bar*L) MUST fire PATX-002
    const group1CatIIDag = compileComplianceDag(
      makeBaseVector({
        hasMovingParts: false,
        maxPressureBar: 10,
        vesselVolumeL: 10,
        fluidGroup: 'group1_gas',
        foodContact: false
      }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(group1CatIIDag.pedClassification.category).toBe('CAT_II');
    expect(group1CatIIDag.triggeredRules.some((r) => r.id === 'PATX-002')).toBe(true);

    // Deterministic 2027 PLC without adaptive AI must NOT fire MACH-022 Module B AI lock
    const plc2027Dag = compileComplianceDag(
      makeBaseVector({
        marketDate: '2027-02-01',
        hasMovingParts: true,
        hasSoftwareOrFirmware: true,
        hasAdaptiveAI: false
      }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(plc2027Dag.triggeredRules.some((r) => r.id === 'MACH-022')).toBe(false);

    // Medium voltage > 1000 VAC must NOT fire LVD ELEC-001
    const mvDag = compileComplianceDag(
      makeBaseVector({
        hasMovingParts: false,
        hasRadioModule: false,
        voltageAc: 1500,
        voltageDc: 0
      }),
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(mvDag.triggeredRules.some((r) => r.id === 'ELEC-001')).toBe(false);

    // Cold-chain at -18C must keep T <= -18C (not clamp up to 4C)
    const frozenHaccp = calculateHaccpPlan(
      makeBaseVector({
        foodContact: true,
        processTempC: -18
      })
    );
    expect(frozenHaccp.evaluatedSteps[0].criticalLimitText).toContain('T ≤ -18°C');
  });

  it('keeps 58 unique entries in SUPERSEDED_STANDARDS_REGISTRY without duplicates', () => {
    const codes = SUPERSEDED_STANDARDS_REGISTRY.map((e) => e.obsoleteCode);
    expect(codes.length).toBe(58);
    expect(new Set(codes).size).toBe(58);
    expect(codes.filter((c) => c === 'OHSAS 18001')).toHaveLength(1);
  });

  it('enforces HMAC-verified billing webhook, blocks production sandbox checkout, isolates TOTP key, and blocks 2FA setup overwrite when active', async () => {
    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        companyName: 'V41 Sanayi A.Ş.',
        vkn: '1234567890',
        address: 'Bursa OSB',
        email: 'ceo@v41sanayi.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Kemal Yilmaz',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(reg.statusCode).toBe(201);
    const tenantId = reg.json().tenant.id as string;
    const customerToken = reg.json().token as string;

    // 1. In NODE_ENV=production without ALLOW_SANDBOX_CHECKOUT, /checkout returns 403 PAYMENT_PROVIDER_REQUIRED
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const intentRes = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/checkout-intent',
        headers: { authorization: `Bearer ${customerToken}` },
        payload: { planId: 'consultant_pro_79' }
      });
      expect(intentRes.statusCode).toBe(200);
      const intent = intentRes.json();

      const blockedCheckout = await built.app.inject({
        method: 'POST',
        url: '/api/v1/billing/checkout',
        headers: { authorization: `Bearer ${customerToken}` },
        payload: {
          planId: 'consultant_pro_79',
          paymentReference: intent.paymentReference,
          checkoutToken: intent.checkoutToken,
          expiresAt: intent.expiresAt
        }
      });
      expect(blockedCheckout.statusCode).toBe(403);
      expect(blockedCheckout.json().code).toBe('PAYMENT_PROVIDER_REQUIRED');
    } finally {
      process.env.NODE_ENV = prevEnv;
    }

    // 2. Signed provider webhook verifies HMAC-SHA256, rejects bad signature (403) & replay (409)
    const paymentReference = 'STRIPE-WH-V41-0001';
    const validSig = createHmac('sha256', webhookSecret)
      .update(`${tenantId}|factory_249|${paymentReference}`, 'utf8')
      .digest('hex');

    const badWebhook = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/webhook',
      headers: { 'x-payment-signature': '0'.repeat(64) },
      payload: { tenantId, planId: 'factory_249', paymentReference }
    });
    expect(badWebhook.statusCode).toBe(403);

    const okWebhook = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/webhook',
      headers: { 'x-payment-signature': validSig },
      payload: { tenantId, planId: 'factory_249', paymentReference }
    });
    expect(okWebhook.statusCode).toBe(200);
    expect(okWebhook.json().subscriptionTier).toBe('factory_249');
    expect(okWebhook.json().draftCredits).toBe(9999);

    const replayWebhook = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/webhook',
      headers: { 'x-payment-signature': validSig },
      payload: { tenantId, planId: 'factory_249', paymentReference }
    });
    expect(replayWebhook.statusCode).toBe(409);

    // 3. Staff TOTP setup conflict guard (409 when already enabled) + isolated totpKey works
    const staffLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026'
      }
    });
    expect(staffLogin.statusCode).toBe(200);
    const staffToken = staffLogin.json().token as string;

    const setup1 = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/setup',
      headers: { authorization: `Bearer ${staffToken}` }
    });
    expect(setup1.statusCode).toBe(200);
    const otp = generateTotpCode(setup1.json().secret as string);

    const enableRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/enable',
      headers: { authorization: `Bearer ${staffToken}` },
      payload: { totpCode: otp }
    });
    expect(enableRes.statusCode).toBe(200);

    const setupOverwriteBlocked = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/setup',
      headers: { authorization: `Bearer ${staffToken}` }
    });
    expect(setupOverwriteBlocked.statusCode).toBe(409);
  });

  it('ignores spoofable X-Forwarded-For in extractClientIp and redacts production email outbox tokens', async () => {
    const fakeReq = {
      ip: '198.51.100.42',
      headers: { 'x-forwarded-for': '203.0.113.99' }
    } as Parameters<typeof extractClientIp>[0];
    expect(extractClientIp(fakeReq)).toBe('198.51.100.42');

    const prodEmail = new EmailService({ storeOutboxTokens: false });
    await prodEmail.sendEmailVerification({
      to: 'sec@firma.com.tr',
      fullName: 'Sec Ops',
      token: 'secret-token-should-not-leak',
      verifyUrl: 'https://app.isohaccp.com/#/verify-email/secret-token-should-not-leak'
    });
    const outbox = prodEmail.getOutbox();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].token).toBeUndefined();
    expect(outbox[0].link).toBeUndefined();
    expect(outbox[0].text).toBe('[REDACTED IN PRODUCTION OUTBOX]');
  });
});
