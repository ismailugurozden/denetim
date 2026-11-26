import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import QRCode from 'qrcode';
import type { ProductParameterVector } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { generateTotpCode } from '../backend/src/auth/totp.js';

const HARDENING_VECTOR: ProductParameterVector = {
  productName: 'V3.1 Sertleştirilmiş Endüstriyel Mikser',
  modelCode: 'MIX-HARDEN-100',
  serialPrefix: 'SN-2027-H',
  manufacturerName: 'İzmir Güvenli Makine A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Kemalpaşa OSB, İzmir',
  marketDate: '2027-04-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 3.5,
  ipRating: 'IP65',
  hasElectronicControl: true,
  hasRadioModule: false,
  radioProtocols: [],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 1.0,
  vesselVolumeL: 80,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: true,
  isFoodProcessFacility: false,
  foodContactMaterials: ['AISI 316L'],
  processTempC: 75,
  hygieneZone: 'food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Acil Stop'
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

function readZipEntryUtf8(zipBuffer: Buffer, targetName: string): string {
  let offset = 0;
  while (offset + 30 <= zipBuffer.length) {
    const sig = zipBuffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const method = zipBuffer.readUInt16LE(offset + 8);
    const compSize = zipBuffer.readUInt32LE(offset + 18);
    const nameLen = zipBuffer.readUInt16LE(offset + 26);
    const extraLen = zipBuffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const fileName = zipBuffer.subarray(nameStart, nameStart + nameLen).toString('utf8');
    const dataStart = nameStart + nameLen + extraLen;
    const payload = zipBuffer.subarray(dataStart, dataStart + compSize);
    if (fileName === targetName) {
      const raw = method === 8 ? inflateRawSync(payload) : payload;
      return raw.toString('utf8');
    }
    offset = dataStart + compSize;
  }
  throw new Error(`ZIP entry not found: ${targetName}`);
}

describe('V3.1 Production Hardening: Email Verify/Reset, Staff TOTP 2FA, Helmet, CORS, Rate Limit & Dynamic Verify URL', () => {
  let built: BuiltApp;

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      staffDbMode: 'postgres',
      corsOrigins: ['https://app.custom.example.com', 'https://ops.custom.example.com'],
      publicVerifyBaseUrl: 'https://verify.custom.example.com/',
      authRateLimitMax: 50
    });
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('enforces Helmet security headers and explicit CORS origin allowlist', async () => {
    const allowedRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/health',
      headers: { origin: 'https://app.custom.example.com' }
    });
    expect(allowedRes.statusCode).toBe(200);
    expect(allowedRes.headers['x-content-type-options']).toBe('nosniff');
    expect(allowedRes.headers['x-frame-options']).toBe('DENY');
    expect(allowedRes.headers['access-control-allow-origin']).toBe('https://app.custom.example.com');
    expect(allowedRes.json().publicVerifyBaseUrl).toBe('https://verify.custom.example.com');

    const deniedRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/health',
      headers: { origin: 'https://evil-attacker.example.org' }
    });
    expect(deniedRes.statusCode).toBe(200);
    expect(deniedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('completes customer email verification, forgot-password, and password reset (with anti-enumeration)', async () => {
    built.emailService.clearOutbox();

    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'security@izmir-makine.com.tr',
        password: 'InitialPassword!2026',
        fullName: 'Selim Güven',
        companyName: 'İzmir Güvenli Makine A.Ş.',
        vkn: '1234567890',
        address: 'Kemalpaşa OSB İzmir',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(reg.statusCode).toBe(201);
    const token = reg.json().token as string;
    expect(reg.json().user.emailVerified).toBe(false);

    const verifyEmailRecord = built.emailService
      .getOutbox()
      .find((m) => m.kind === 'email_verification' && m.to === 'security@izmir-makine.com.tr');
    expect(verifyEmailRecord?.token).toBeTruthy();
    expect(verifyEmailRecord?.link).toContain('https://verify.custom.example.com/#/verify-email/');

    const verifyRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-email',
      payload: { token: verifyEmailRecord!.token }
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().emailVerified).toBe(true);

    // Replay verify token fails cleanly
    const verifyReplay = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-email',
      payload: { token: verifyEmailRecord!.token }
    });
    expect(verifyReplay.statusCode).toBe(400);

    // Confirm /me now shows emailVerified: true
    const meRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${token}` }
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().user.emailVerified).toBe(true);

    // Anti-enumeration for unknown email -> returns 200 without sending mail
    const countBefore = built.emailService.getOutbox().length;
    const unknownForgot = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/forgot-password',
      payload: { email: 'nonexistent@example.com' }
    });
    expect(unknownForgot.statusCode).toBe(200);
    expect(built.emailService.getOutbox().length).toBe(countBefore);

    // Real forgot-password dispatches token -> reset updates password
    const realForgot = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/forgot-password',
      payload: { email: 'security@izmir-makine.com.tr' }
    });
    expect(realForgot.statusCode).toBe(200);
    const resetMail = built.emailService
      .getOutbox()
      .find((m) => m.kind === 'password_reset' && m.to === 'security@izmir-makine.com.tr');
    expect(resetMail?.token).toBeTruthy();

    const resetRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/reset-password',
      payload: {
        token: resetMail!.token,
        newPassword: 'RotatedStrong!2027'
      }
    });
    expect(resetRes.statusCode).toBe(200);

    const oldLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'security@izmir-makine.com.tr', password: 'InitialPassword!2026' }
    });
    expect(oldLogin.statusCode).toBe(401);

    const newLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'security@izmir-makine.com.tr', password: 'RotatedStrong!2027' }
    });
    expect(newLogin.statusCode).toBe(200);
    expect(newLogin.json().user.emailVerified).toBe(true);
  });

  it('embeds configurable PUBLIC_VERIFY_BASE_URL in CE Nameplate SVG QR and ZIP Audit Certificate', async () => {
    const login = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'security@izmir-makine.com.tr', password: 'RotatedStrong!2027' }
    });
    const token = login.json().token as string;

    const comp = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: HARDENING_VECTOR }
    });
    expect(comp.statusCode).toBe(201);
    const draftId = comp.json().draft.draftId as string;
    const inputHash = comp.json().draft.inputPayloadSha256 as string;

    const expectedVerifyUrl = `https://verify.custom.example.com/#/verify/${inputHash}`;
    const expectedQrSvg = await QRCode.toString(expectedVerifyUrl, {
      type: 'svg',
      margin: 1,
      width: 120,
      color: { dark: '#0F172A', light: '#FFFFFF' }
    });
    const pathMatch = expectedQrSvg.match(/<path[^>]*d="([^"]+)"/i);
    expect(pathMatch?.[1]).toBeTruthy();

    const nameplateRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/nameplate.svg`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(nameplateRes.statusCode).toBe(200);
    expect(nameplateRes.body).toContain('<svg');
    expect(nameplateRes.body).toContain(pathMatch![1]);
    expect(nameplateRes.body).not.toContain('verify.isohaccp.local');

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

    const zipRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(zipRes.statusCode).toBe(200);
    const certRaw = readZipEntryUtf8(zipRes.rawPayload, '05_Audit_Ledger_Certificate.json');
    const cert = JSON.parse(certRaw) as { verifyUrl: string };
    expect(cert.verifyUrl).toBe(`https://verify.custom.example.com/#/verify/${inputHash}`);
  });

  it('enforces Staff RFC 6238 TOTP 2FA setup, login enforcement, failure auditing & disable flow', async () => {
    const initialLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: { email: 'admin@isohaccp-internal.local', password: 'StaffAdmin!2026' }
    });
    expect(initialLogin.statusCode).toBe(200);
    expect(initialLogin.json().staff.totpEnabled).toBe(false);
    const staffToken = initialLogin.json().token as string;

    const setup = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/setup',
      headers: { authorization: `Bearer ${staffToken}` },
      payload: {}
    });
    expect(setup.statusCode).toBe(200);
    const { secret, qrSvg, otpauthUri } = setup.json() as {
      secret: string;
      qrSvg: string;
      otpauthUri: string;
    };
    expect(qrSvg).toContain('<svg');
    expect(otpauthUri).toContain('otpauth://totp/');

    const validCode = generateTotpCode(secret);
    const enable = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/enable',
      headers: { authorization: `Bearer ${staffToken}` },
      payload: { totpCode: validCode }
    });
    expect(enable.statusCode).toBe(200);
    expect(enable.json().totpEnabled).toBe(true);

    // Login without TOTP -> 401 TOTP_REQUIRED
    const missingOtp = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: { email: 'admin@isohaccp-internal.local', password: 'StaffAdmin!2026' }
    });
    expect(missingOtp.statusCode).toBe(401);
    expect(missingOtp.json().code).toBe('TOTP_REQUIRED');

    // Login with invalid TOTP -> 401 INVALID_TOTP + audited
    const wrongOtp = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026',
        totpCode: validCode === '000000' ? '111111' : '000000'
      }
    });
    expect(wrongOtp.statusCode).toBe(401);
    expect(wrongOtp.json().code).toBe('INVALID_TOTP');

    // Login with valid TOTP -> 200
    const goodLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026',
        totpCode: generateTotpCode(secret)
      }
    });
    expect(goodLogin.statusCode).toBe(200);
    expect(goodLogin.json().staff.totpEnabled).toBe(true);
    const freshToken = goodLogin.json().token as string;

    const disable = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/2fa/disable',
      headers: { authorization: `Bearer ${freshToken}` },
      payload: { password: 'StaffAdmin!2026', totpCode: generateTotpCode(secret) }
    });
    expect(disable.statusCode).toBe(200);
    expect(disable.json().totpEnabled).toBe(false);

    const auditVerify = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/audit-ledger/verify',
      headers: { authorization: `Bearer ${freshToken}` }
    });
    expect(auditVerify.statusCode).toBe(200);
    expect(auditVerify.json().valid).toBe(true);
  });

  it('enforces HTTP 429 route-level rate limiting on brute-force auth login bursts', async () => {
    const strictApp = await buildApp({
      dbMode: 'sqlite',
      staffDbMode: 'sqlite',
      rateLimitMax: 100,
      authRateLimitMax: 3
    });
    try {
      const results: number[] = [];
      for (let i = 0; i < 4; i++) {
        const res = await strictApp.app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { email: 'missing@example.com', password: 'wrong' }
        });
        results.push(res.statusCode);
      }
      expect(results.slice(0, 3)).toEqual([401, 401, 401]);
      expect(results[3]).toBe(429);
    } finally {
      await strictApp.app.close();
    }
  });
});
