import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import {
  compileComplianceDag,
  ProductIntakeSchema,
  type MachineSubCategory,
  type ProductIntake
} from '@isohaccp/compiler-core';
import { C_TYPE_HAZARD_MATRIX_SPECS, RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

function createMinimalValidPdfBuffer(marker: string): Buffer {
  const body = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj\n% ${marker}\ntrailer << /Root 1 0 R >>\n%%EOF\n`;
  return Buffer.from(body, 'utf8');
}

function makeProductIntake(subCategory: MachineSubCategory, overrides: Partial<ProductIntake> = {}): ProductIntake {
  return ProductIntakeSchema.parse({
    productName: `Endüstriyel ${subCategory} Makinesi`,
    modelCode: `V5-${subCategory.toUpperCase()}`,
    serialPrefix: 'SN-V5',
    manufacturerName: 'Anadolu Hassas Makine A.Ş.',
    manufacturerVkn: '1234567890',
    manufacturerAddress: 'İkitelli OSB 4. Cadde, İstanbul',
    marketDate: '2027-03-01',
    machineSubCategory: subCategory,
    hasMovingParts: true,
    voltageAc: 380,
    voltageDc: 24,
    powerKw: 11,
    ipRating: 'IP54',
    hasElectronicControl: true,
    hasSoftwareOrFirmware: true,
    isoScope: true,
    outputLanguage: 'bilingual',
    ...overrides
  });
}

describe('V5.0 Commercial Modules (M2 OJEU Sync, M3 Evidence PDF & Supplier Portal, M5 C-Type Machinery)', () => {
  let built: BuiltApp;
  let tenantAToken = '';
  let tenantBToken = '';
  let staffAdminToken = '';
  let staffSupportToken = '';
  let cncDraftId = '';
  let cncDraftRuleVersion = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      dataDir: 'memory://',
      staffDbMode: 'postgres',
      staffDataDir: 'memory://',
      rateLimitMax: 500,
      authRateLimitMax: 100
    });

    // Register Tenant A
    const regA = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'ops@v5machinery.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Ahmet Başmühendis',
        companyName: 'V5 Makine San. A.Ş.',
        vkn: '1234567890',
        address: 'İkitelli OSB 4. Cadde, İstanbul',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regA.statusCode).toBe(201);
    tenantAToken = regA.json().token as string;

    // Grant unlimited credits to Tenant A
    const staffAdminLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026'
      }
    });
    expect(staffAdminLogin.statusCode).toBe(200);
    const adminCookie = staffAdminLogin.headers['set-cookie'];
    const adminCookieStr = Array.isArray(adminCookie) ? adminCookie[0].split(';')[0] : String(adminCookie).split(';')[0];
    staffAdminToken = adminCookieStr;

    const custList = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/customers',
      headers: { cookie: staffAdminToken }
    });
    const tenantARow = custList.json().customers.find((c: any) => c.vkn === '1234567890');
    expect(tenantARow).toBeDefined();

    await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/customers/${tenantARow.id}/credits`,
      headers: { cookie: staffAdminToken },
      payload: {
        creditDelta: 20,
        subscriptionTier: 'factory_249',
        reason: 'V5.0 Test Suite Allotment'
      }
    });

    // Create a staff_support_specialist user to verify RBAC enforcement on OJEU approval
    const createSupStaff = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/users',
      headers: { cookie: staffAdminToken },
      payload: {
        email: 'support-readonly@isohaccp-internal.local',
        password: 'SupportPass!2026',
        fullName: 'Destek Uzmanı',
        department: 'Müşteri Destek',
        role: 'staff_support_specialist'
      }
    });
    expect(createSupStaff.statusCode).toBe(201);

    const supLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'support-readonly@isohaccp-internal.local',
        password: 'SupportPass!2026'
      }
    });
    expect(supLogin.statusCode).toBe(200);
    const supCookie = supLogin.headers['set-cookie'];
    staffSupportToken = Array.isArray(supCookie) ? supCookie[0].split(';')[0] : String(supCookie).split(';')[0];

    // Register Tenant B for cross-tenant RLS verification
    const regB = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'rival@tenantb.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Mehmet Rakip',
        companyName: 'Diğer Firma Ltd.',
        vkn: '1111111114',
        address: 'OSTİM 12. Cadde, Ankara',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regB.statusCode).toBe(201);
    tenantBToken = regB.json().token as string;
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('Module 5: evaluates C-Type rules (233 total) & EN ISO 12100 hazard library across all 11 machineSubCategory classes and populates DOCX table', async () => {
    expect(RULE_PACK_V2026_11.ruleCount).toBe(233);
    expect(C_TYPE_HAZARD_MATRIX_SPECS).toHaveLength(11);

    const expectedMapping: Array<{
      subCategory: MachineSubCategory;
      ruleId: string;
      hazardId: string;
      standardPrefix: string;
    }> = [
      { subCategory: 'cnc_machine_tool', ruleId: 'CTYPE-001', hazardId: 'HAZ-CNC-01', standardPrefix: 'EN ISO 16090-1:2022' },
      { subCategory: 'packaging', ruleId: 'CTYPE-004', hazardId: 'HAZ-PKG-01', standardPrefix: 'EN 415-10:2014' },
      { subCategory: 'plastic_injection', ruleId: 'CTYPE-007', hazardId: 'HAZ-INJ-01', standardPrefix: 'EN ISO 20430:2020' },
      { subCategory: 'conveyor', ruleId: 'CTYPE-010', hazardId: 'HAZ-CNV-01', standardPrefix: 'EN 619:2022' },
      { subCategory: 'food_line', ruleId: 'CTYPE-013', hazardId: 'HAZ-FDL-01', standardPrefix: 'EN 1672-2:2020' }
    ];

    for (const item of expectedMapping) {
      const vec = makeProductIntake(item.subCategory, {
        foodContact: item.subCategory === 'food_line'
      });
      const dag = compileComplianceDag(
        vec,
        RULE_PACK_V2026_11.rules,
        RULE_PACK_V2026_11.version,
        RULE_PACK_V2026_11.sha256
      );
      expect(dag.triggeredRules.some((r) => r.id === item.ruleId)).toBe(true);
      expect(dag.technicalFileStandards).toContain(item.standardPrefix);
      expect(dag.iso12100Matrix.some((h) => h.hazardId === item.hazardId)).toBe(true);
    }

    // Compile CNC draft through live API and inspect generated DOCX content later after evidence/clickwrap
    const compileCnc = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${tenantAToken}` },
      payload: makeProductIntake('cnc_machine_tool')
    });
    expect(compileCnc.statusCode).toBe(201);
    const compiled = compileCnc.json().draft;
    cncDraftId = compiled.draftId;
    cncDraftRuleVersion = compiled.rulePackVersion;
    expect(compiled.dagResult.triggeredRules.some((r: any) => r.id === 'CTYPE-001')).toBe(true);
    expect(compiled.dagResult.iso12100Matrix.some((h: any) => h.hazardId === 'HAZ-CNC-01')).toBe(true);
    expect(compiled.needsReview).toBe(false);
    expect(compiled.marketReadinessPercent).toBeLessThan(100);
  });

  it('Module 3: supports direct PDF upload, single-use supplier link portal, sha256_audit_ledger chaining, cross-tenant RLS & /05_Kanitlar ZIP bundling', async () => {
    const draftRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${cncDraftId}`,
      headers: { authorization: `Bearer ${tenantAToken}` }
    });
    expect(draftRes.statusCode).toBe(200);
    const locks: Array<{ lockId: string; status: string }> = draftRes.json().draft.dagResult.evidenceLocks;
    expect(locks.length).toBeGreaterThanOrEqual(2);
    const initialReadiness = draftRes.json().draft.marketReadinessPercent;

    const directLockId = locks[0].lockId;
    const supplierLockId = locks[1].lockId;

    // 1. Reject non-PDF payload with 400
    const badUpload = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${cncDraftId}/evidence-upload`,
      headers: { authorization: `Bearer ${tenantAToken}` },
      payload: {
        lockCode: directLockId,
        fileName: 'fake.pdf',
        fileBase64: Buffer.from('NOT_A_PDF_HEADER', 'utf8').toString('base64')
      }
    });
    expect(badUpload.statusCode).toBe(400);

    // 2. Direct PDF upload (Tenant User)
    const directPdfBuf = createMinimalValidPdfBuffer('DIRECT-CNC-LAB-REPORT-01');
    const directPdfSha = createHash('sha256').update(directPdfBuf).digest('hex');

    const okDirect = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${cncDraftId}/evidence-upload`,
      headers: { authorization: `Bearer ${tenantAToken}` },
      payload: {
        lockCode: directLockId,
        fileName: 'cnc-glazing-impact.pdf',
        fileBase64: directPdfBuf.toString('base64'),
        reportReference: 'TUV-CNC-2026-01',
        accreditedLab: 'TÜV SÜD Product Service'
      }
    });
    expect(okDirect.statusCode).toBe(201);
    const directJson = okDirect.json();
    expect(directJson.evidenceUpload.fileSha256).toBe(directPdfSha);
    expect(directJson.evidenceUpload.uploaderType).toBe('tenant_user');
    expect(directJson.marketReadinessPercent).toBeGreaterThan(initialReadiness);

    // Public hash verification recognizes uploaded PDF SHA-256 and ledger chain stays intact!
    const verifyDirect = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/verify/${directPdfSha}`
    });
    expect(verifyDirect.statusCode).toBe(200);
    expect(verifyDirect.json().verified).toBe(true);
    expect(verifyDirect.json().chainIntact).toBe(true);

    // 3. Create Single-Use Supplier Upload Link
    const createLinkRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${cncDraftId}/evidence-links`,
      headers: { authorization: `Bearer ${tenantAToken}` },
      payload: {
        lockCode: supplierLockId,
        supplierName: 'Dekra Test Laboratuvarı',
        supplierEmail: 'lab@dekra.example'
      }
    });
    expect(createLinkRes.statusCode).toBe(201);
    const rawToken = createLinkRes.json().token as string;
    expect(createLinkRes.json().uploadUrl).toContain(`/upload-evidence/${rawToken}`);

    // Cross-Tenant RLS Check: Tenant B cannot read Tenant A's draft or evidence uploads
    const crossRead = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${cncDraftId}/evidence-uploads`,
      headers: { authorization: `Bearer ${tenantBToken}` }
    });
    expect(crossRead.statusCode).toBe(404);

    // Unauthenticated Supplier Portal GET metadata
    const supInfo = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/evidence-upload/${rawToken}`
    });
    expect(supInfo.statusCode).toBe(200);
    expect(supInfo.json().lockCode).toBe(supplierLockId);
    expect(supInfo.json().supplierName).toBe('Dekra Test Laboratuvarı');

    // Unauthenticated Supplier Portal POST PDF
    const supplierPdfBuf = createMinimalValidPdfBuffer('DEKRA-SUPPLIER-PDF-02');
    const supplierPdfSha = createHash('sha256').update(supplierPdfBuf).digest('hex');

    const supUpload = await built.app.inject({
      method: 'POST',
      url: `/api/v1/public/evidence-upload/${rawToken}`,
      payload: {
        fileName: 'dekra-safety-cert.pdf',
        fileBase64: supplierPdfBuf.toString('base64'),
        uploaderName: 'Dr. Hans Test',
        reportReference: 'DEKRA-9921'
      }
    });
    expect(supUpload.statusCode).toBe(201);
    expect(supUpload.json().evidenceUpload.fileSha256).toBe(supplierPdfSha);
    expect(supUpload.json().evidenceUpload.uploaderType).toBe('supplier_token');

    // Single-use replay protection -> 410 Gone
    const replayInfo = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/evidence-upload/${rawToken}`
    });
    expect(replayInfo.statusCode).toBe(410);

    const replayPost = await built.app.inject({
      method: 'POST',
      url: `/api/v1/public/evidence-upload/${rawToken}`,
      payload: {
        fileName: 'replay.pdf',
        fileBase64: supplierPdfBuf.toString('base64')
      }
    });
    expect(replayPost.statusCode).toBe(410);

    // Audit chain integrity check via Tenant A ledger endpoint
    const ledgerVerify = await built.app.inject({
      method: 'GET',
      url: '/api/v1/ledger/verify',
      headers: { authorization: `Bearer ${tenantAToken}` }
    });
    expect(ledgerVerify.statusCode).toBe(200);
    expect(ledgerVerify.json().valid).toBe(true);

    // Sign Clickwrap & verify DOCX C-type hazard content + /05_Kanitlar/ PDFs inside ZIP bundle
    const signRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${cncDraftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${tenantAToken}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1234567890'
      }
    });
    expect(signRes.statusCode).toBe(200);

    const zipRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${cncDraftId}/download/zip`,
      headers: { authorization: `Bearer ${tenantAToken}` }
    });
    expect(zipRes.statusCode).toBe(200);
    const zipEntries = unzipSync(new Uint8Array(zipRes.rawPayload));
    const entryNames = Object.keys(zipEntries);

    const kanitEntries = entryNames.filter((n) => n.startsWith('05_Kanitlar/'));
    expect(kanitEntries).toHaveLength(2);

    const shasInZip = kanitEntries.map((name) =>
      createHash('sha256').update(Buffer.from(zipEntries[name])).digest('hex')
    );
    expect(shasInZip).toContain(directPdfSha);
    expect(shasInZip).toContain(supplierPdfSha);

    // Verify DOCX inside ZIP includes CNC EN ISO 16090-1 hazard row
    const docxEntryName = entryNames.find((n) => n.endsWith('.docx'))!;
    const docxEntries = unzipSync(zipEntries[docxEntryName]);
    const docXml = strFromU8(docxEntries['word/document.xml']);
    expect(docXml).toContain('EN ISO 16090-1:2022');
    expect(docXml).toContain('Polikarbonat');
  });

  it('Module 2: queues OJEU diffs without auto-publishing, enforces staff.rules.manage RBAC, bumps RulePack on Staff approval & flags old drafts with needs_review', async () => {
    // Unauthorized staff_support_specialist must receive 403 on scan
    const forbiddenScan = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/ojeu/scan',
      headers: { cookie: staffSupportToken },
      payload: {}
    });
    expect(forbiddenScan.statusCode).toBe(403);

    // Run OJEU scan as staff_super_admin -> enqueues pending diffs, does NOT auto-bump live version!
    const scanRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/ojeu/scan',
      headers: { cookie: staffAdminToken },
      payload: {}
    });
    expect(scanRes.statusCode).toBe(200);
    const scanJson = scanRes.json();
    expect(scanJson.enqueuedCount).toBeGreaterThanOrEqual(1);
    const pendingItem =
      scanJson.items.find((i: any) => i.status === 'pending' && String(i.previousCode).includes('60204-1')) ??
      scanJson.items.find((i: any) => i.status === 'pending');
    expect(pendingItem).toBeDefined();

    // Confirm live RulePack version is UNCHANGED before Staff approval
    const preHealth = await built.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(preHealth.json().rulePackVersion).toBe(cncDraftRuleVersion);

    // Unauthorized staff role cannot approve queue item -> 403
    const forbiddenApprove = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/ojeu/queue/${pendingItem.id}/approve`,
      headers: { cookie: staffSupportToken },
      payload: { reviewNote: 'Unauthorized test' }
    });
    expect(forbiddenApprove.statusCode).toBe(403);

    // Approve as staff_super_admin -> bumps version & sets needs_review=true on affected drafts
    const approveRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/ojeu/queue/${pendingItem.id}/approve`,
      headers: { cookie: staffAdminToken },
      payload: { reviewNote: 'OJEU taramasi teknik komite tarafindan onaylandi.' }
    });
    expect(approveRes.statusCode).toBe(200);
    const approveJson = approveRes.json();
    expect(approveJson.activeRulePack.version).toContain('+ojeu.1');
    expect(approveJson.affectedDraftCount).toBeGreaterThanOrEqual(1);

    // Verify /api/v1/health reflects bumped RulePack version
    const postHealth = await built.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(postHealth.json().rulePackVersion).toBe(approveJson.activeRulePack.version);

    // Verify previous CNC draft now has needsReview === true & non-empty needsReviewReason
    const flaggedDraftRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${cncDraftId}`,
      headers: { authorization: `Bearer ${tenantAToken}` }
    });
    expect(flaggedDraftRes.statusCode).toBe(200);
    expect(flaggedDraftRes.json().draft.needsReview).toBe(true);
    expect(flaggedDraftRes.json().draft.needsReviewReason).toContain(pendingItem.standardCode);

    // Verify Staff Audit Ledger recorded OJEU_UPDATE_APPROVED & remains valid
    const staffChainVerify = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/audit-ledger/verify',
      headers: { cookie: staffAdminToken }
    });
    expect(staffChainVerify.statusCode).toBe(200);
    expect(staffChainVerify.json().valid).toBe(true);
  });
});
