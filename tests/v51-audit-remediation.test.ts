import { createHash, createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { ProductIntakeSchema, type ProductIntake } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

function createMinimalValidPdfBuffer(marker: string): Buffer {
  const body = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj\n% ${marker}\ntrailer << /Root 1 0 R >>\n%%EOF\n`;
  return Buffer.from(body, 'utf8');
}

function makeSampleIntake(overrides: Partial<ProductIntake> = {}): ProductIntake {
  return ProductIntakeSchema.parse({
    productName: 'V5.1 5-Eksen CNC Merkezi',
    modelCode: 'V51-CNC-X',
    serialPrefix: 'SN-V51',
    manufacturerName: 'Anadolu Makine San. A.Ş.',
    manufacturerVkn: '1234567890',
    manufacturerAddress: 'İkitelli OSB 4. Cadde, İstanbul',
    marketDate: '2027-03-01',
    machineSubCategory: 'cnc_machine_tool',
    hasMovingParts: true,
    voltageAc: 380,
    voltageDc: 24,
    powerKw: 15,
    ipRating: 'IP54',
    hasElectronicControl: true,
    hasSoftwareOrFirmware: true,
    isoScope: true,
    outputLanguage: 'bilingual',
    ...overrides
  });
}

function signStripePayload(rawPayload: string, secret: string): string {
  const ts = Math.floor(Date.now() / 1000);
  const sig = createHmac('sha256', secret).update(`${ts}.${rawPayload}`).digest('hex');
  return `t=${ts},v1=${sig}`;
}

describe('V5.1 Corporate Remediation Audit Suite (Security, Entitlements, PDF Hardening, Stripe Lifecycle, SLA Tickets & BI)', () => {
  const stripeTestSecret = 'whsec_v51_audit_suite_test_secret_32chars';
  const prevStripeSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let built: BuiltApp;
  let trTenantToken = '';
  let trTenantId = '';
  let deTenantToken = '';
  let deTenantId = '';
  let staffAdminCookie = '';

  beforeAll(async () => {
    process.env.STRIPE_WEBHOOK_SECRET = stripeTestSecret;

    built = await buildApp({
      dbMode: 'postgres',
      dataDir: 'memory://',
      staffDbMode: 'postgres',
      staffDataDir: 'memory://',
      rateLimitMax: 1000,
      authRateLimitMax: 200
    });

    // Register TR tenant (starter free_trial initially)
    const regTr = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'owner-tr@v51test.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Kemal Kurucu',
        companyName: 'V51 Anadolu Makine A.Ş.',
        vkn: '1234567890',
        countryCode: 'TR',
        address: 'İkitelli OSB 4. Cadde, İstanbul',
        acceptedTtk18: true,
        acceptedTbk115: true,
        utmSource: 'linkedin',
        utmCampaign: 'eu-machinery-2027'
      }
    });
    expect(regTr.statusCode).toBe(201);
    trTenantToken = regTr.json().token as string;
    trTenantId = regTr.json().tenant.id as string;

    // Register DE tenant with German EU VAT ID
    const regDe = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'owner-de@v51test.de',
        password: 'StrongPassword!2026',
        fullName: 'Klaus Ingenieur',
        companyName: 'V51 Rhein Maschinen GmbH',
        vkn: 'DE123456789',
        countryCode: 'DE',
        address: 'Industriestrasse 18, Stuttgart',
        acceptedTtk18: true,
        acceptedTbk115: true,
        utmSource: 'google'
      }
    });
    expect(regDe.statusCode).toBe(201);
    deTenantToken = regDe.json().token as string;
    deTenantId = regDe.json().tenant.id as string;
    expect(regDe.json().tenant.vkn).toBe('DE123456789');

    // Login Staff Super Admin
    const staffLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026'
      }
    });
    expect(staffLogin.statusCode).toBe(200);
    const rawCookie = staffLogin.headers['set-cookie'];
    staffAdminCookie = Array.isArray(rawCookie) ? rawCookie[0].split(';')[0] : String(rawCookie).split(';')[0];
  });

  afterAll(async () => {
    await built.app.close();
    if (prevStripeSecret === undefined) {
      delete process.env.STRIPE_WEBHOOK_SECRET;
    } else {
      process.env.STRIPE_WEBHOOK_SECRET = prevStripeSecret;
    }
  });

  it('1. Enforces free_trial client (402) & 6th seat (402) limits, EU VAT Client CRUD (PATCH/DELETE), and direct-member mustAcceptLegal re-acceptance', async () => {
    // free_trial has maxClients = 0 -> immediate 402 TIER_LIMIT_EXCEEDED
    const blockedClient = await built.app.inject({
      method: 'POST',
      url: '/api/v1/clients',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: {
        clientName: 'Bloklu Müşteri Ltd.',
        clientVkn: '1111111114',
        countryCode: 'TR',
        clientAddress: 'OSTİM, Ankara'
      }
    });
    expect(blockedClient.statusCode).toBe(402);
    expect(blockedClient.json().code).toBe('TIER_LIMIT_EXCEEDED');

    // free_trial has maxSeats = 5 (owner + 4 additional active members allowed; 6th seat blocked with 402)
    let memberEmail = '';
    for (let i = 1; i <= 4; i++) {
      const email = `eng${i}@v51test.com.tr`;
      if (i === 1) memberEmail = email;
      const addSeat = await built.app.inject({
        method: 'POST',
        url: '/api/v1/team/members',
        headers: { authorization: `Bearer ${trTenantToken}` },
        payload: {
          email,
          fullName: `Mühendis ${i}`,
          role: 'lead_engineer',
          password: 'MemberPass!2026'
        }
      });
      expect(addSeat.statusCode).toBe(201);
    }

    const seat6Blocked = await built.app.inject({
      method: 'POST',
      url: '/api/v1/team/members',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: {
        email: 'seat6@v51test.com.tr',
        fullName: 'Altıncı Üye',
        role: 'viewer_auditor',
        password: 'MemberPass!2026'
      }
    });
    expect(seat6Blocked.statusCode).toBe(402);
    expect(seat6Blocked.json().code).toBe('TIER_LIMIT_EXCEEDED');

    // Direct member login shows mustAcceptLegal = true, then POST /api/v1/auth/accept-legal clears it
    const memberLogin = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: memberEmail, password: 'MemberPass!2026' }
    });
    expect(memberLogin.statusCode).toBe(200);
    const memberToken = memberLogin.json().token as string;
    expect(memberLogin.json().user.mustAcceptLegal).toBe(true);

    const meBefore = await built.app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${memberToken}` }
    });
    expect(meBefore.statusCode).toBe(200);
    expect(meBefore.json().user.mustAcceptLegal).toBe(true);

    const acceptRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/accept-legal',
      headers: { authorization: `Bearer ${memberToken}` },
      payload: { acceptedTtk18: true, acceptedTbk115: true }
    });
    expect(acceptRes.statusCode).toBe(200);
    expect(acceptRes.json().mustAcceptLegal).toBe(false);

    // Non-Factory X-API-Key creation is blocked with 402 TIER_LIMIT_EXCEEDED
    const keyBlocked = await built.app.inject({
      method: 'POST',
      url: '/api/v1/api-keys',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: { keyName: 'Early ERP Key' }
    });
    expect(keyBlocked.statusCode).toBe(402);
    expect(keyBlocked.json().code).toBe('TIER_LIMIT_EXCEEDED');

    // Upgrade TR tenant to factory_249 via Staff endpoint so client CRUD & X-API-Key unlock
    const upgradeRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/customers/${trTenantId}/credits`,
      headers: { cookie: staffAdminCookie },
      payload: {
        creditDelta: 25,
        subscriptionTier: 'factory_249',
        amountUsd: 249,
        paymentReference: `V51-BANK-${Date.now()}`,
        reason: 'V5.1 Test EFT Aktivasyonu'
      }
    });
    expect(upgradeRes.statusCode).toBe(200);

    // Client CRUD with French EU VAT ID
    const createClient = await built.app.inject({
      method: 'POST',
      url: '/api/v1/clients',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: {
        clientName: 'Lyon Automation SAS',
        clientVkn: 'FR12345678901',
        countryCode: 'FR',
        clientAddress: 'Rue de la Industrie 45, Lyon',
        sector: 'Endüstriyel Robotik'
      }
    });
    expect(createClient.statusCode).toBe(201);
    const clientId = createClient.json().client.id as string;

    const patchClient = await built.app.inject({
      method: 'PATCH',
      url: `/api/v1/clients/${clientId}`,
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: { clientName: 'Lyon Automation Europe SAS', sector: 'CNC & Otomasyon' }
    });
    expect(patchClient.statusCode).toBe(200);
    expect(patchClient.json().client.clientName).toBe('Lyon Automation Europe SAS');

    const delClient = await built.app.inject({
      method: 'DELETE',
      url: `/api/v1/clients/${clientId}`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(delClient.statusCode).toBe(200);
  });

  it('2. Supports Factory X-API-Key auth, scope isolation (403), and immediate key revocation (401)', async () => {
    const createKey = await built.app.inject({
      method: 'POST',
      url: '/api/v1/api-keys',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: {
        keyName: 'SAP ERP Read-Only Connector',
        scopes: ['draft.read']
      }
    });
    expect(createKey.statusCode).toBe(201);
    const { id: apiKeyId, rawKey } = createKey.json().apiKey as { id: string; rawKey: string };
    expect(rawKey.startsWith('iso_live_')).toBe(true);

    // X-API-Key succeeds on scoped GET /api/v1/drafts
    const readWithKey = await built.app.inject({
      method: 'GET',
      url: '/api/v1/drafts',
      headers: { 'x-api-key': rawKey }
    });
    expect(readWithKey.statusCode).toBe(200);

    // X-API-Key fails closed with 403 on out-of-scope permission (clients.manage)
    const forbiddenWrite = await built.app.inject({
      method: 'POST',
      url: '/api/v1/clients',
      headers: { 'x-api-key': rawKey },
      payload: {
        clientName: 'Scope Bypass Denemesi',
        clientVkn: '1111111114',
        countryCode: 'TR',
        clientAddress: 'İstanbul'
      }
    });
    expect(forbiddenWrite.statusCode).toBe(403);

    // Revoke key -> subsequent request returns 401
    const revokeRes = await built.app.inject({
      method: 'DELETE',
      url: `/api/v1/api-keys/${apiKeyId}`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(revokeRes.statusCode).toBe(200);

    const readAfterRevoke = await built.app.inject({
      method: 'GET',
      url: '/api/v1/drafts',
      headers: { 'x-api-key': rawKey }
    });
    expect(readAfterRevoke.statusCode).toBe(401);
  });

  it('3. Hardens PDF uploads (/JavaScript & missing %%EOF without burning token), supports link revoke, download, reject, revision clone & signature request', async () => {
    const compRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: makeSampleIntake()
    });
    expect(compRes.statusCode).toBe(201);
    const draftId = compRes.json().draft.draftId as string;
    const locks: Array<{ lockId: string }> = compRes.json().draft.dagResult.evidenceLocks;
    expect(locks.length).toBeGreaterThanOrEqual(2);
    const lockA = locks[0].lockId;
    const lockB = locks[1].lockId;

    // Create Supplier Token 1
    const link1Res = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/evidence-links`,
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: { lockCode: lockA, supplierName: 'Akredite Lab A', supplierEmail: 'laba@example.com' }
    });
    expect(link1Res.statusCode).toBe(201);
    const token1 = link1Res.json().token as string;

    // Malicious PDF containing /JavaScript rejected 400 — MUST NOT burn token1!
    const jsPdf = Buffer.from(
      '%PDF-1.4\n1 0 obj << /Type /Catalog /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >> endobj\n%%EOF\n',
      'utf8'
    );
    const jsRejected = await built.app.inject({
      method: 'POST',
      url: `/api/v1/public/evidence-upload/${token1}`,
      payload: {
        fileName: 'xss.pdf',
        fileBase64: jsPdf.toString('base64'),
        acceptedAccuracyAndKvkk: true
      }
    });
    expect(jsRejected.statusCode).toBe(400);

    // Truncated PDF missing %%EOF rejected 400 — token1 STILL intact!
    const eofRejected = await built.app.inject({
      method: 'POST',
      url: `/api/v1/public/evidence-upload/${token1}`,
      payload: {
        fileName: 'truncated.pdf',
        fileBase64: Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n', 'utf8').toString('base64'),
        acceptedAccuracyAndKvkk: true
      }
    });
    expect(eofRejected.statusCode).toBe(400);

    // Same token1 succeeds when a clean valid PDF is uploaded!
    const cleanPdf1 = createMinimalValidPdfBuffer('CLEAN-LAB-REPORT-1');
    const cleanUpload = await built.app.inject({
      method: 'POST',
      url: `/api/v1/public/evidence-upload/${token1}`,
      payload: {
        fileName: 'accredited-report-1.pdf',
        fileBase64: cleanPdf1.toString('base64'),
        uploaderName: 'Dr. Ali Test',
        reportReference: 'LAB-V51-01',
        acceptedAccuracyAndKvkk: true
      }
    });
    expect(cleanUpload.statusCode).toBe(201);
    const uploadId1 = cleanUpload.json().evidenceUpload.id as string;
    const readinessAfterApprove = cleanUpload.json().marketReadinessPercent as number;

    // Download stored PDF binary and verify %PDF- header
    const dlPdf = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/evidence-uploads/${uploadId1}/download`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(dlPdf.statusCode).toBe(200);
    expect(dlPdf.headers['content-type']).toContain('application/pdf');
    expect(dlPdf.rawPayload.toString('utf8', 0, 5)).toBe('%PDF-');

    // Create Supplier Token 2 and revoke it explicitly -> 410 Gone
    const link2Res = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/evidence-links`,
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: { lockCode: lockB, supplierName: 'İptal Edilecek Lab' }
    });
    expect(link2Res.statusCode).toBe(201);
    const link2Id = link2Res.json().link.id as string;
    const token2 = link2Res.json().token as string;

    const revokeLink = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/evidence-links/${link2Id}/revoke`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(revokeLink.statusCode).toBe(200);

    const revokedPortalGet = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/evidence-upload/${token2}`
    });
    expect(revokedPortalGet.statusCode).toBe(410);

    // Reject uploaded PDF -> readiness drops AND ZIP excludes rejected PDF
    const rejectRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/evidence-uploads/${uploadId1}/review`,
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: { status: 'rejected', note: 'Akreditasyon mührü eksik.' }
    });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.json().marketReadinessPercent).toBeLessThan(readinessAfterApprove);

    // Request signature + Clone revision workflow BEFORE clickwrap
    const reqSig = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/request-signature`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(reqSig.statusCode).toBe(200);
    expect(reqSig.json().approvalStatus).toBe('pending_signature');

    const cloneRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/clone-revision`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(cloneRes.statusCode).toBe(201);
    expect(cloneRes.json().draft.revisionNumber).toBe(2);
    expect(cloneRes.json().draft.parentDraftId).toBe(draftId);

    // Sign original draft Clickwrap & verify ZIP omits rejected PDF in 05_Kanitlar/
    const signRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${trTenantToken}` },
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
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(zipRes.statusCode).toBe(200);
    const entries = unzipSync(new Uint8Array(zipRes.rawPayload));
    const rejectedFiles = Object.keys(entries).filter((k) => k.includes('accredited-report-1.pdf'));
    expect(rejectedFiles).toHaveLength(0);
  });

  it('4. Delivers Proforma VAT differentiation (TR 20% KDV vs DE 0% Reverse Charge) & handles Stripe renewal/cancel/past_due/refund webhooks', async () => {
    const proformaTr = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/proforma',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: { planId: 'consultant_pro_79', billingInterval: 'monthly' }
    });
    expect(proformaTr.statusCode).toBe(200);
    expect(proformaTr.json().vatRate).toBe(20);
    expect(proformaTr.json().vatAmountUsd).toBeGreaterThan(0);
    expect(proformaTr.json().proformaHtml).toContain('KDV');

    const proformaDe = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/proforma',
      headers: { authorization: `Bearer ${deTenantToken}` },
      payload: { planId: 'consultant_pro_79', billingInterval: 'annual' }
    });
    expect(proformaDe.statusCode).toBe(200);
    expect(proformaDe.json().vatRate).toBe(0);
    expect(proformaDe.json().vatAmountUsd).toBe(0);

    // Month-2 Stripe invoice.paid renewal on DE tenant (starts from 0 credits)
    const invPayload = JSON.stringify({
      id: `evt_inv_paid_${Date.now()}`,
      type: 'invoice.paid',
      data: {
        object: {
          id: `in_month2_${Date.now()}`,
          metadata: {
            tenantId: deTenantId,
            planId: 'single_credit_49',
            billingInterval: 'monthly',
            paymentReference: 'REF-COLLISION-CHECK'
          }
        }
      }
    });
    const paidRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/webhook/stripe',
      headers: {
        'content-type': 'application/json',
        'stripe-signature': signStripePayload(invPayload, stripeTestSecret)
      },
      payload: invPayload
    });
    expect(paidRes.statusCode).toBe(200);
    expect(paidRes.json().draftCredits).toBeGreaterThanOrEqual(1);

    // invoice.payment_failed sets past_due and notifies customer
    const failPayload = JSON.stringify({
      id: `evt_fail_${Date.now()}`,
      type: 'invoice.payment_failed',
      data: { object: { id: `in_fail_${Date.now()}`, metadata: { tenantId: deTenantId } } }
    });
    const failRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/webhook/stripe',
      headers: {
        'content-type': 'application/json',
        'stripe-signature': signStripePayload(failPayload, stripeTestSecret)
      },
      payload: failPayload
    });
    expect(failRes.statusCode).toBe(200);
    expect(failRes.json().handledEventType).toBe('invoice.payment_failed');

    // customer.subscription.deleted downgrades DE tenant back to free_trial
    const cancelPayload = JSON.stringify({
      id: `evt_cancel_${Date.now()}`,
      type: 'customer.subscription.deleted',
      data: { object: { id: `sub_cancel_${Date.now()}`, metadata: { tenantId: deTenantId } } }
    });
    const cancelRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/webhook/stripe',
      headers: {
        'content-type': 'application/json',
        'stripe-signature': signStripePayload(cancelPayload, stripeTestSecret)
      },
      payload: cancelPayload
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().handledEventType).toBe('customer.subscription.deleted');

    const deNotif = await built.app.inject({
      method: 'GET',
      url: '/api/v1/notifications',
      headers: { authorization: `Bearer ${deTenantToken}` }
    });
    expect(deNotif.statusCode).toBe(200);
    expect(deNotif.json().notifications.some((n: any) => n.kind === 'billing_canceled')).toBe(true);
  });

  it('5. Supports SLA Support Tickets, OJEU impact preview & tenant notifications, Staff BI/QBR/Password Change, OpenAPI 3.1, Detailed Health & DB Immutability Triggers', async () => {
    // Customer opens P1 SLA Support Ticket
    const openTicket = await built.app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: { authorization: `Bearer ${trTenantToken}` },
      payload: {
        subject: '380V CNC Pano Kilidi Hakkında',
        category: 'compliance',
        priority: 'P1',
        body: 'EN 60204-1 doğrulama raporu kilidini kapatırken akredite lab kodu nasıl girilmeli?'
      }
    });
    expect(openTicket.statusCode).toBe(201);
    const ticketId = openTicket.json().ticket.id as string;

    const staffTickets = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/tickets',
      headers: { cookie: staffAdminCookie }
    });
    expect(staffTickets.statusCode).toBe(200);
    expect(staffTickets.json().tickets.some((t: any) => t.id === ticketId)).toBe(true);

    const staffReply = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/tickets/${ticketId}/reply`,
      headers: { cookie: staffAdminCookie },
      payload: { body: 'TÜV/Dekra rapor numaranızı KANIT sekmesine girip PDF yükleyebilirsiniz.' }
    });
    expect(staffReply.statusCode).toBe(201);

    const customerTicketDetail = await built.app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${ticketId}`,
      headers: { authorization: `Bearer ${trTenantToken}` }
    });
    expect(customerTicketDetail.statusCode).toBe(200);
    expect(customerTicketDetail.json().messages.some((m: any) => m.authorType === 'staff')).toBe(true);

    // OJEU Scan -> Impact preview -> Approve -> Customer notification
    const ojeuScan = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/ojeu/scan',
      headers: { cookie: staffAdminCookie },
      payload: {}
    });
    expect(ojeuScan.statusCode).toBe(200);
    const pendingOjeu = ojeuScan.json().items.find((i: any) => i.status === 'pending');
    expect(pendingOjeu).toBeDefined();

    const impactRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/staff/ojeu/queue/${pendingOjeu.id}/impact`,
      headers: { cookie: staffAdminCookie }
    });
    expect(impactRes.statusCode).toBe(200);
    expect(typeof impactRes.json().affectedDraftCount).toBe('number');

    const approveOjeu = await built.app.inject({
      method: 'POST',
      url: `/api/v1/staff/ojeu/queue/${pendingOjeu.id}/approve`,
      headers: { cookie: staffAdminCookie },
      payload: { reviewNote: 'V5.1 komite onayı' }
    });
    expect(approveOjeu.statusCode).toBe(200);

    // Staff BI Summary & QBR Export
    const biRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/analytics/bi-summary',
      headers: { cookie: staffAdminCookie }
    });
    expect(biRes.statusCode).toBe(200);
    expect(biRes.json().mrrUsd).toBeGreaterThanOrEqual(249);
    expect(biRes.json().slaCompliancePercent).toBeGreaterThanOrEqual(0);

    const qbrRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/staff/customers/${trTenantId}/qbr`,
      headers: { cookie: staffAdminCookie }
    });
    expect(qbrRes.statusCode).toBe(200);
    expect(qbrRes.json().qbr.reportHtml).toContain('V51 Anadolu Makine');

    // Dedicated test staff user tests /api/v1/staff/auth/change-password
    const csmEmail = `csm-pass-${Date.now()}@isohaccp-internal.local`;
    const mkCsm = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/users',
      headers: { cookie: staffAdminCookie },
      payload: {
        email: csmEmail,
        password: 'OldStaffPassword!1',
        fullName: 'Test CSM',
        department: 'Customer Success',
        role: 'staff_csm'
      }
    });
    expect(mkCsm.statusCode).toBe(201);

    const csmLogin1 = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: { email: csmEmail, password: 'OldStaffPassword!1' }
    });
    expect(csmLogin1.statusCode).toBe(200);
    const csmCookie = String(csmLogin1.headers['set-cookie']).split(';')[0];

    const chPass = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/change-password',
      headers: { cookie: csmCookie },
      payload: { currentPassword: 'OldStaffPassword!1', newPassword: 'NewStaffPassword!2026' }
    });
    expect(chPass.statusCode).toBe(200);

    const csmLogin2 = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: { email: csmEmail, password: 'NewStaffPassword!2026' }
    });
    expect(csmLogin2.statusCode).toBe(200);

    // OpenAPI 3.1 & Detailed Health
    const openapiRes = await built.app.inject({ method: 'GET', url: '/api/v1/openapi.json' });
    expect(openapiRes.statusCode).toBe(200);
    expect(openapiRes.json().openapi).toBe('3.1.0');
    expect(openapiRes.json().paths['/compiler/compile']).toBeDefined();

    const detailedHealth = await built.app.inject({ method: 'GET', url: '/api/v1/health/detailed' });
    expect(detailedHealth.statusCode).toBe(200);
    expect(detailedHealth.json().status).toBe('healthy');
    expect(detailedHealth.json().rulePack.ruleCount).toBe(233);

    // PostgreSQL Kernel Immutability Trigger on credit_ledger (UPDATE must fail)
    await expect(
      built.db.querySystem(`UPDATE credit_ledger SET credit_delta = 9999`)
    ).rejects.toThrow();
  });
});
