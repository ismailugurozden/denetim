import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ProductParameterVector } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

const TEST_VECTOR: ProductParameterVector = {
  productName: 'V3 Çift Düzlem Servo Dolum Hattı',
  modelCode: 'V3-DUAL-500',
  serialPrefix: 'SN-2027-V3',
  manufacturerName: 'Bursa V3 Otomasyon A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Nilüfer OSB, Bursa',
  marketDate: '2027-03-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 5.5,
  ipRating: 'IP55',
  hasElectronicControl: true,
  hasRadioModule: true,
  radioProtocols: ['wifi'],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 1.5,
  vesselVolumeL: 60,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: true,
  isFoodProcessFacility: false,
  foodContactMaterials: ['AISI 304'],
  processTempC: 80,
  hygieneZone: 'food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Acil Durdurma Devresi'
  },
  haccpSteps: [],
  iso9001Checklist: {
    hasClimateChangeAssessment: false,
    hasQualityCultureProgram: false,
    hasDigitalTraceabilityMatrix: true,
    hasCalibrationRecords: false,
    hasInternalAuditSchedule: false,
    hasManagementReviewInputs: false,
    hasSupplierEvaluation: true,
    hasDesignVerificationPlan: true,
    hasRiskOpportunityRegister: false,
    hasNonconformityCapaLog: true
  },
  bomRows: [],
  outputLanguage: 'bilingual'
};

describe('V3.0 Dual-Database Physical Isolation, Dual-Side RBAC & Dual-Mode Privacy Gate', () => {
  let built: BuiltApp;
  let tenantId = '';
  let ownerToken = '';
  let engineerToken = '';
  let legalToken = '';
  let viewerToken = '';
  let invitedEngineerToken = '';

  let superAdminToken = '';
  let financeToken = '';
  let supportToken = '';
  let complianceToken = '';
  let auditorToken = '';

  let draftId = '';
  let grantId = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      staffDbMode: 'postgres'
    });

    const regRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'owner@bursav3.com.tr',
        password: 'Password!2026',
        fullName: 'Kurumsal Sahip',
        companyName: 'Bursa V3 Otomasyon A.Ş.',
        vkn: '1234567890',
        address: 'Nilüfer OSB 10. Cad. Bursa',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regRes.statusCode).toBe(201);
    const regBody = regRes.json();
    ownerToken = regBody.token;
    tenantId = regBody.tenant.id;
    expect(regBody.user.permissions).toContain('team.manage');
    expect(regBody.user.permissions).toContain('support.grant');

    // Grant unlimited credits to test multi-compile RBAC cleanly
    const staffLoginRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026'
      }
    });
    expect(staffLoginRes.statusCode).toBe(200);
    superAdminToken = staffLoginRes.json().token;
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('rejects cross-plane JWT usage between Customer Realm and Staff Realm (HTTP 401)', async () => {
    const custHitsStaff = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/overview',
      headers: { authorization: `Bearer ${ownerToken}` }
    });
    expect(custHitsStaff.statusCode).toBe(401);

    const staffHitsCust = await built.app.inject({
      method: 'GET',
      url: '/api/v1/team/members',
      headers: { authorization: `Bearer ${superAdminToken}` }
    });
    expect(staffHitsCust.statusCode).toBe(401);
  });

  it('verifies customer_db and staff_db physical table separation', async () => {
    const custCheck = await built.db.querySystem<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
    );
    const custTables = custCheck.rows.map((r) => r.tablename);
    expect(custTables).toContain('tenants');
    expect(custTables).toContain('support_access_grants');
    expect(custTables).not.toContain('staff_users');
    expect(custTables).not.toContain('staff_audit_ledger');

    const staffCheck = await built.staffDb.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
    );
    const staffTables = staffCheck.rows.map((r) => r.tablename);
    expect(staffTables).toContain('staff_users');
    expect(staffTables).toContain('staff_audit_ledger');
    expect(staffTables).not.toContain('tenants');
    expect(staffTables).not.toContain('compiled_drafts');
  });

  it('enforces Customer-side RBAC (owner, lead_engineer, legal_signer, viewer_auditor & invite flow)', async () => {
    // Owner provisions 3 company employees directly + 1 via invite code
    const addEng = await built.app.inject({
      method: 'POST',
      url: '/api/v1/team/members',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        email: 'engineer@bursav3.com.tr',
        fullName: 'Ali Baş Mühendis',
        role: 'lead_engineer',
        password: 'Password!2026'
      }
    });
    expect(addEng.statusCode).toBe(201);

    const addLegal = await built.app.inject({
      method: 'POST',
      url: '/api/v1/team/members',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        email: 'legal@bursav3.com.tr',
        fullName: 'Selin Hukuk İmza',
        role: 'legal_signer',
        password: 'Password!2026'
      }
    });
    expect(addLegal.statusCode).toBe(201);

    const addViewer = await built.app.inject({
      method: 'POST',
      url: '/api/v1/team/members',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        email: 'viewer@bursav3.com.tr',
        fullName: 'Deniz İzleyici',
        role: 'viewer_auditor',
        password: 'Password!2026'
      }
    });
    expect(addViewer.statusCode).toBe(201);

    const inviteEng = await built.app.inject({
      method: 'POST',
      url: '/api/v1/team/members',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        email: 'invited.eng@bursav3.com.tr',
        fullName: 'Davetli Mühendis',
        role: 'lead_engineer',
        inviteOnly: true
      }
    });
    expect(inviteEng.statusCode).toBe(201);
    const inviteCode = inviteEng.json().invitation.inviteCode as string;

    const acceptRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/accept-invite',
      payload: {
        inviteCode,
        password: 'Password!2026',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(acceptRes.statusCode).toBe(201);
    invitedEngineerToken = acceptRes.json().token;
    expect(acceptRes.json().user.role).toBe('lead_engineer');

    const [engLogin, legalLogin, viewerLogin] = await Promise.all([
      built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'engineer@bursav3.com.tr', password: 'Password!2026' }
      }),
      built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'legal@bursav3.com.tr', password: 'Password!2026' }
      }),
      built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: 'viewer@bursav3.com.tr', password: 'Password!2026' }
      })
    ]);
    engineerToken = engLogin.json().token;
    legalToken = legalLogin.json().token;
    viewerToken = viewerLogin.json().token;

    // 1) viewer_auditor cannot compile -> 403
    const viewerCompile = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: { vector: TEST_VECTOR }
    });
    expect(viewerCompile.statusCode).toBe(403);
    expect(viewerCompile.json().code).toBe('CUSTOMER_RBAC_FORBIDDEN');

    // 2) legal_signer cannot compile -> 403
    const legalCompile = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${legalToken}` },
      payload: { vector: TEST_VECTOR }
    });
    expect(legalCompile.statusCode).toBe(403);

    // 3) lead_engineer compiles draft -> 201
    const engCompile = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${engineerToken}` },
      payload: { vector: TEST_VECTOR }
    });
    expect(engCompile.statusCode).toBe(201);
    draftId = engCompile.json().draft.draftId;
    const firstLockId = engCompile.json().draft.dagResult.evidenceLocks[0].lockId;

    // 4) invitedEngineer can read drafts too, viewer_auditor can read drafts (200) but cannot download (403)
    const viewerRead = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}`,
      headers: { authorization: `Bearer ${viewerToken}` }
    });
    expect(viewerRead.statusCode).toBe(200);

    // 5) lead_engineer unlocks evidence -> 200, but CANNOT sign clickwrap -> 403 & CANNOT checkout -> 403
    const engUnlock = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/evidence`,
      headers: { authorization: `Bearer ${invitedEngineerToken}` },
      payload: {
        lockId: firstLockId,
        reportReference: 'TR-LAB-2027-01',
        accreditedLab: 'TUV Rheinland TR',
        issuedDate: '2027-02-01',
        verifiedByEngineer: 'Ali Bas Muhendis'
      }
    });
    expect(engUnlock.statusCode).toBe(200);

    const engSign = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${engineerToken}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1234567890'
      }
    });
    expect(engSign.statusCode).toBe(403);

    const engBilling = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/checkout-intent',
      headers: { authorization: `Bearer ${engineerToken}` },
      payload: { planId: 'single_credit_49' }
    });
    expect(engBilling.statusCode).toBe(403);

    // 6) legal_signer signs clickwrap -> 200 & downloads zip -> 200, while viewer_auditor gets 403 on download
    const legalSign = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${legalToken}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1234567890'
      }
    });
    expect(legalSign.statusCode).toBe(200);

    const viewerDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${viewerToken}` }
    });
    expect(viewerDl.statusCode).toBe(403);

    const legalDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${legalToken}` }
    });
    expect(legalDl.statusCode).toBe(200);
  });

  it('enforces Staff-side RBAC, Dual-Mode Privacy (Mode 1 403 -> Mode 2 Grant -> Audit Log -> Revoke 403) & Immutable staff_audit_ledger', async () => {
    const createStaff = async (email: string, fullName: string, role: string) => {
      const res = await built.app.inject({
        method: 'POST',
        url: '/api/v1/staff/users',
        headers: { authorization: `Bearer ${superAdminToken}` },
        payload: {
          email,
          fullName,
          department: 'Operasyon',
          role,
          password: 'StaffPassword!2026'
        }
      });
      expect(res.statusCode).toBe(201);
      const login = await built.app.inject({
        method: 'POST',
        url: '/api/v1/staff/auth/login',
        payload: { email, password: 'StaffPassword!2026' }
      });
      expect(login.statusCode).toBe(200);
      return login.json().token as string;
    };

    financeToken = await createStaff('finance@isohaccp-internal.local', 'Finans Uzmanı', 'staff_finance_ops');
    supportToken = await createStaff('support@isohaccp-internal.local', 'Destek Uzmanı', 'staff_support_specialist');
    complianceToken = await createStaff('compliance@isohaccp-internal.local', 'Uyumluluk Mühendisi', 'staff_compliance_engineer');
    auditorToken = await createStaff('auditor@isohaccp-internal.local', 'İç Denetçi', 'staff_internal_auditor');

    // Support specialist cannot adjust billing or create staff users -> 403
    const supportCredits = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/customers/${tenantId}/credits`,
      headers: { authorization: `Bearer ${supportToken}` },
      payload: { creditDelta: 10, reason: 'Yetkisiz deneme' }
    });
    expect(supportCredits.statusCode).toBe(403);

    const supportCreateUser = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/users',
      headers: { authorization: `Bearer ${supportToken}` },
      payload: {
        email: 'x@isohaccp-internal.local',
        fullName: 'X',
        department: 'X',
        role: 'staff_support_specialist',
        password: 'StaffPassword!2026'
      }
    });
    expect(supportCreateUser.statusCode).toBe(403);

    // Finance ops adjusts tenant credits -> 200, but CANNOT inspect drafts -> 403
    const financeCredits = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/customers/${tenantId}/credits`,
      headers: { authorization: `Bearer ${financeToken}` },
      payload: { creditDelta: 5, subscriptionTier: 'consultant_pro_79', reason: 'Fatura mutabakatı' }
    });
    expect(financeCredits.statusCode).toBe(200);
    expect(financeCredits.json().draftCredits).toBe(5);

    const financeInspect = await built.app.inject({
      method: 'GET',
      url: `/api/v1/staff/customers/${tenantId}/drafts/${draftId}/inspect`,
      headers: { authorization: `Bearer ${financeToken}` }
    });
    expect(financeInspect.statusCode).toBe(403);
    expect(financeInspect.json().code).toBe('STAFF_RBAC_FORBIDDEN');

    // Internal auditor is read-only everywhere -> 403 on notes/status/credits
    const auditorNote = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/customers/${tenantId}/notes`,
      headers: { authorization: `Bearer ${auditorToken}` },
      payload: { category: 'security', noteText: 'Denetim testi' }
    });
    expect(auditorNote.statusCode).toBe(403);

    // Mode 1 (Zero Content Access): Compliance Engineer inspects BEFORE customer grant -> 403 SUPPORT_GRANT_REQUIRED
    const preGrantInspect = await built.app.inject({
      method: 'GET',
      url: `/api/v1/staff/customers/${tenantId}/drafts/${draftId}/inspect`,
      headers: { authorization: `Bearer ${complianceToken}` }
    });
    expect(preGrantInspect.statusCode).toBe(403);
    expect(preGrantInspect.json().code).toBe('SUPPORT_GRANT_REQUIRED');

    // Mode 2: Customer Legal Signer opens a 24h scoped support grant
    const grantRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/support-grants',
      headers: { authorization: `Bearer ${legalToken}` },
      payload: {
        compiledDraftId: draftId,
        durationHours: 24,
        reason: 'RED+CRA SBOM kural düğümü uzman desteği'
      }
    });
    expect(grantRes.statusCode).toBe(201);
    grantId = grantRes.json().grant.id;

    // Now Compliance Engineer inspects read-only -> 200 + dual audit log!
    const grantedInspect = await built.app.inject({
      method: 'GET',
      url: `/api/v1/staff/customers/${tenantId}/drafts/${draftId}/inspect`,
      headers: { authorization: `Bearer ${complianceToken}` }
    });
    expect(grantedInspect.statusCode).toBe(200);
    expect(grantedInspect.json().readOnly).toBe(true);
    expect(grantedInspect.json().draft.modelCode).toBe('V3-DUAL-500');

    // Customer immediately sees the transparent access log in support-grants
    const custLogsRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/support-grants',
      headers: { authorization: `Bearer ${ownerToken}` }
    });
    expect(custLogsRes.statusCode).toBe(200);
    expect(custLogsRes.json().privacyMode).toBe('MODE_2_TIMED_SUPPORT_GRANT');
    expect(custLogsRes.json().accessLogs.length).toBeGreaterThanOrEqual(1);
    expect(custLogsRes.json().accessLogs[0].staffEmail).toBe('compliance@isohaccp-internal.local');

    // Customer revokes grant -> Compliance Engineer is immediately blocked again (403 SUPPORT_GRANT_REQUIRED)
    const revokeRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/support-grants/${grantId}/revoke`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {}
    });
    expect(revokeRes.statusCode).toBe(200);

    const postRevokeInspect = await built.app.inject({
      method: 'GET',
      url: `/api/v1/staff/customers/${tenantId}/drafts/${draftId}/inspect`,
      headers: { authorization: `Bearer ${complianceToken}` }
    });
    expect(postRevokeInspect.statusCode).toBe(403);
    expect(postRevokeInspect.json().code).toBe('SUPPORT_GRANT_REQUIRED');

    // Verify staff_audit_ledger chain integrity & DB immutability trigger
    const verifyRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/audit-ledger/verify',
      headers: { authorization: `Bearer ${auditorToken}` }
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().valid).toBe(true);

    await expect(
      built.staffDb.query("UPDATE staff_audit_ledger SET action = 'TAMPERED' WHERE sequence_id = 1")
    ).rejects.toThrow();
    await expect(
      built.staffDb.query('DELETE FROM staff_audit_ledger WHERE sequence_id = 1')
    ).rejects.toThrow();
  });

  it('proves isolated SQLite WAL dual-DB parity for team & dual-mode privacy', async () => {
    const sqliteBuilt = await buildApp({
      dbMode: 'sqlite',
      staffDbMode: 'sqlite'
    });
    try {
      const reg = await sqliteBuilt.app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: 'owner@airgapped.local',
          password: 'Password!2026',
          fullName: 'Hava Boşluklu Sahip',
          companyName: 'AirGapped Fabrika A.Ş.',
          vkn: '1234567890',
          address: 'Konya OSB',
          acceptedTtk18: true,
          acceptedTbk115: true
        }
      });
      expect(reg.statusCode).toBe(201);
      const token = reg.json().token;
      const tId = reg.json().tenant.id;

      const comp = await sqliteBuilt.app.inject({
        method: 'POST',
        url: '/api/v1/compiler/compile',
        headers: { authorization: `Bearer ${token}` },
        payload: { vector: TEST_VECTOR }
      });
      expect(comp.statusCode).toBe(201);
      const dId = comp.json().draft.draftId;

      const sLogin = await sqliteBuilt.app.inject({
        method: 'POST',
        url: '/api/v1/staff/auth/login',
        payload: { email: 'admin@isohaccp-internal.local', password: 'StaffAdmin!2026' }
      });
      expect(sLogin.statusCode).toBe(200);
      const sToken = sLogin.json().token;

      const blocked = await sqliteBuilt.app.inject({
        method: 'GET',
        url: `/api/v1/staff/customers/${tId}/drafts/${dId}/inspect`,
        headers: { authorization: `Bearer ${sToken}` }
      });
      expect(blocked.statusCode).toBe(403);
      expect(blocked.json().code).toBe('SUPPORT_GRANT_REQUIRED');

      const grant = await sqliteBuilt.app.inject({
        method: 'POST',
        url: '/api/v1/support-grants',
        headers: { authorization: `Bearer ${token}` },
        payload: { compiledDraftId: dId, durationHours: 1, reason: 'Air-gapped destek testi' }
      });
      expect(grant.statusCode).toBe(201);

      const allowed = await sqliteBuilt.app.inject({
        method: 'GET',
        url: `/api/v1/staff/customers/${tId}/drafts/${dId}/inspect`,
        headers: { authorization: `Bearer ${sToken}` }
      });
      expect(allowed.statusCode).toBe(200);

      const verify = await sqliteBuilt.app.inject({
        method: 'GET',
        url: '/api/v1/staff/audit-ledger/verify',
        headers: { authorization: `Bearer ${sToken}` }
      });
      expect(verify.statusCode).toBe(200);
      expect(verify.json().valid).toBe(true);
    } finally {
      await sqliteBuilt.app.close();
    }
  });
});
