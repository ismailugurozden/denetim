import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crc32 } from 'node:zlib';
import {
  ProductParameterVectorSchema,
  parseXlsxBufferToRows,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { generateTotpCode } from '../backend/src/auth/totp.js';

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
    centralHeader.writeUInt16LE(0, 14);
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

function extractCookiePair(setCookieHeader: string | string[] | undefined, cookieName: string): string {
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  const hit = list.find((item) => item.startsWith(`${cookieName}=`));
  if (!hit) {
    throw new Error(`Cookie not found: ${cookieName}`);
  }
  return hit.split(';')[0];
}

const VALID_VECTOR: ProductParameterVector = {
  productName: 'Siber Guvenli Dolum Hatti',
  modelCode: 'SEC-2027-X',
  serialPrefix: 'SN-SEC',
  manufacturerName: 'Ankara Guvenli Makine A.S.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'OSTIM OSB, Ankara',
  marketDate: '2027-05-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 4.0,
  ipRating: 'IP65',
  hasElectronicControl: true,
  hasRadioModule: false,
  radioProtocols: [],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 1.2,
  vesselVolumeL: 50,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: true,
  isFoodProcessFacility: false,
  foodContactMaterials: ['AISI 316L'],
  processTempC: 70,
  hygieneZone: 'food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Acil Stop Devresi'
  },
  haccpSteps: [],
  iso9001Checklist: {
    hasClimateChangeAssessment: true,
    hasQualityCultureProgram: true,
    hasDigitalTraceabilityMatrix: true,
    hasCalibrationRecords: true,
    hasInternalAuditSchedule: true,
    hasManagementReviewInputs: true,
    hasSupplierEvaluation: true,
    hasDesignVerificationPlan: true,
    hasRiskOpportunityRegister: true,
    hasNonconformityCapaLog: true
  },
  bomRows: [],
  outputLanguage: 'bilingual'
};

describe('Cybersecurity Audit Remediation (Safe OOXML, HttpOnly Cookies, Token Version, Forced 2FA & Public Limits)', () => {
  let built: BuiltApp;

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      staffDbMode: 'postgres',
      enforceStaff2fa: true,
      scannerRateLimitMax: 3,
      verifyRateLimitMax: 4
    });
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('safely parses .xlsx OOXML via fflate, neutralizes __proto__/constructor headers, and enforces size/bounds limits', () => {
    const xlsxBuffer = createStoredZip([
      {
        name: 'xl/workbook.xml',
        content:
          '<?xml version="1.0" encoding="UTF-8"?><workbook><sheets><sheet name="BOM" sheetId="1" r:id="rId1"/></sheets></workbook>'
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        content:
          '<?xml version="1.0" encoding="UTF-8"?><Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'
      },
      {
        name: 'xl/sharedStrings.xml',
        content:
          '<?xml version="1.0" encoding="UTF-8"?><sst><si><t>__proto__</t></si><si><t>Parca Adi</t></si><si><t>Malzeme</t></si><si><t>constructor</t></si><si><t>Servo Motor</t></si></sst>'
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        content:
          '<?xml version="1.0" encoding="UTF-8"?><worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>polluted</t></is></c><c r="B2" t="s"><v>4</v></c><c r="C2" t="inlineStr"><is><t>AISI 304</t></is></c><c r="D2" t="inlineStr"><is><t>ignoredKey</t></is></c></row></sheetData></worksheet>'
      }
    ]);

    const rows = parseXlsxBufferToRows(xlsxBuffer);
    expect(rows).toHaveLength(1);
    expect(Object.getPrototypeOf(rows[0])).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(rows[0], '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(rows[0], 'constructor')).toBe(false);
    expect(rows[0].col_1).toBe('polluted');
    expect(rows[0]['Parca Adi']).toBe('Servo Motor');
    expect(rows[0].Malzeme).toBe('AISI 304');
    expect(rows[0].col_4).toBe('ignoredKey');

    const oversized = new Uint8Array(10 * 1024 * 1024 + 16);
    expect(() => parseXlsxBufferToRows(oversized)).toThrow(/10 MB/);

    const hugeProtocols = Array.from({ length: 21 }, (_, idx) => `proto-${idx}`);
    expect(
      ProductParameterVectorSchema.safeParse({ ...VALID_VECTOR, radioProtocols: hugeProtocols }).success
    ).toBe(false);
  });

  it('authenticates customer sessions via HttpOnly SameSite=Strict cookie and revokes tokens on logout-all, reset-password, and role edits', async () => {
    const regRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'sec-owner@ankaramakine.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Guvenlik Sahibi',
        companyName: 'Ankara Guvenli Makine A.S.',
        vkn: '1234567890',
        address: 'OSTIM OSB, Ankara',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regRes.statusCode).toBe(201);
    const setCookieHeader = regRes.headers['set-cookie'];
    const rawCookieList = Array.isArray(setCookieHeader) ? setCookieHeader : [String(setCookieHeader)];
    const customerSetCookie = rawCookieList.find((c) => c.startsWith('cc_customer_session='))!;
    expect(customerSetCookie).toContain('HttpOnly');
    expect(customerSetCookie).toContain('SameSite=Strict');

    const cookiePair = extractCookiePair(setCookieHeader, 'cc_customer_session');
    const bearerToken = regRes.json().token as string;

    const meCookieRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: cookiePair }
    });
    expect(meCookieRes.statusCode).toBe(200);
    expect(meCookieRes.json().user.email).toBe('sec-owner@ankaramakine.com.tr');

    const logoutAllRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout-all',
      headers: { cookie: cookiePair }
    });
    expect(logoutAllRes.statusCode).toBe(200);
    expect(extractCookiePair(logoutAllRes.headers['set-cookie'], 'cc_customer_session')).toBe('cc_customer_session=');

    const revokedBearerRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${bearerToken}` }
    });
    expect(revokedBearerRes.statusCode).toBe(401);
    expect(revokedBearerRes.json().code).toBe('SESSION_REVOKED');

    const loginRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'sec-owner@ankaramakine.com.tr', password: 'StrongPassword!2026' }
    });
    expect(loginRes.statusCode).toBe(200);
    const ownerTokenAfterLogin = loginRes.json().token as string;

    const addMemberRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/team/members',
      headers: { authorization: `Bearer ${ownerTokenAfterLogin}` },
      payload: {
        email: 'eng-sec@ankaramakine.com.tr',
        password: 'EngPassword!2026',
        fullName: 'Test Muhendisi',
        role: 'lead_engineer'
      }
    });
    expect(addMemberRes.statusCode).toBe(201);
    const memberId = addMemberRes.json().member.id as string;

    const engLoginRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'eng-sec@ankaramakine.com.tr', password: 'EngPassword!2026' }
    });
    expect(engLoginRes.statusCode).toBe(200);
    const engToken = engLoginRes.json().token as string;

    const roleUpdateRes = await built.app.inject({
      method: 'PATCH',
      url: `/api/v1/team/members/${memberId}`,
      headers: { authorization: `Bearer ${ownerTokenAfterLogin}` },
      payload: { role: 'viewer_auditor' }
    });
    expect(roleUpdateRes.statusCode).toBe(200);

    const engRevokedRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${engToken}` }
    });
    expect(engRevokedRes.statusCode).toBe(401);
    expect(engRevokedRes.json().code).toBe('SESSION_REVOKED');

    await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/forgot-password',
      payload: { email: 'sec-owner@ankaramakine.com.tr' }
    });
    const resetSent = [...built.emailService.getOutbox()].reverse().find((m) => m.kind === 'password_reset');
    expect(resetSent?.token).toBeTruthy();

    const resetRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/reset-password',
      payload: { token: resetSent!.token, newPassword: 'NewStrongPassword!2026' }
    });
    expect(resetRes.statusCode).toBe(200);

    const ownerOldTokenAfterReset = await built.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${ownerTokenAfterLogin}` }
    });
    expect(ownerOldTokenAfterReset.statusCode).toBe(401);
    expect(ownerOldTokenAfterReset.json().code).toBe('SESSION_REVOKED');
  });

  it('enforces ENFORCE_STAFF_2FA via HttpOnly cookie until TOTP enrollment completes', async () => {
    const staffLoginRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026'
      }
    });
    expect(staffLoginRes.statusCode).toBe(200);
    expect(staffLoginRes.json().staff.twoFactorEnforcementRequired).toBe(true);
    const staffCookie = extractCookiePair(staffLoginRes.headers['set-cookie'], 'cc_staff_session');

    const blockedOverview = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/overview',
      headers: { cookie: staffCookie }
    });
    expect(blockedOverview.statusCode).toBe(403);
    expect(blockedOverview.json().code).toBe('STAFF_2FA_ENROLLMENT_REQUIRED');

    const setupRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/setup',
      headers: { cookie: staffCookie },
      payload: {}
    });
    expect(setupRes.statusCode).toBe(200);
    const { secret } = setupRes.json() as { secret: string };

    const enableRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/enable',
      headers: { cookie: staffCookie },
      payload: { totpCode: generateTotpCode(secret) }
    });
    expect(enableRes.statusCode).toBe(200);

    const unlockedOverview = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/overview',
      headers: { cookie: staffCookie }
    });
    expect(unlockedOverview.statusCode).toBe(200);
  });

  it('enforces scanner payload cap & rate-limit and public verify cache refresh & rate-limit', async () => {
    const tooLargeScan = await built.app.inject({
      method: 'POST',
      url: '/api/v1/scanner/analyze',
      payload: { text: 'X'.repeat(500_005) }
    });
    expect(tooLargeScan.statusCode).toBe(400);

    for (let i = 0; i < 2; i++) {
      const okScan = await built.app.inject({
        method: 'POST',
        url: '/api/v1/scanner/analyze',
        payload: { text: 'ISO 9001:2015 Kalite Politikasi ve HACCP CCP Kayitlari ozeti.' }
      });
      expect(okScan.statusCode).toBe(200);
    }

    const rateLimitedScan = await built.app.inject({
      method: 'POST',
      url: '/api/v1/scanner/analyze',
      payload: { text: 'ISO 9001:2015 Kalite Politikasi ve HACCP CCP Kayitlari ozeti.' }
    });
    expect(rateLimitedScan.statusCode).toBe(429);

    const cacheRegRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'cache-owner@ankaramakine.com.tr',
        password: 'CachePassword!2026',
        fullName: 'Cache Test Kullanicisi',
        companyName: 'Ankara Cache A.S.',
        vkn: '1111111114',
        address: 'OSTIM OSB, Ankara',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(cacheRegRes.statusCode).toBe(201);
    const token = cacheRegRes.json().token as string;

    const missingHash = '0'.repeat(64);
    const v1 = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${missingHash}` });
    expect(v1.statusCode).toBe(200);
    expect(v1.json().totalChainRecords).toBe(0);

    const compileRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: { ...VALID_VECTOR, manufacturerVkn: '1111111114' } }
    });
    expect(compileRes.statusCode).toBe(201);
    const draftId = compileRes.json().draft.draftId as string;

    const signRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1111111114'
      }
    });
    expect(signRes.statusCode).toBe(200);
    const ledgerHash = signRes.json().ledgerEntry.ledgerRecordHash as string;

    const v2 = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${ledgerHash}` });
    expect(v2.statusCode).toBe(200);
    expect(v2.json().verified).toBe(true);
    expect(v2.json().totalChainRecords).toBe(1);

    const v3 = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${ledgerHash}` });
    const v4 = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${ledgerHash}` });
    expect(v3.statusCode).toBe(200);
    expect(v4.statusCode).toBe(200);

    const v5RateLimited = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${ledgerHash}` });
    expect(v5RateLimited.statusCode).toBe(429);
  });
});
