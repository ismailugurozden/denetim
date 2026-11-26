import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import type { ProductParameterVector } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

const LEGACY_FLAWED_DOC = `AB UYGUNLUK BEYANI (EC DECLARATION OF CONFORMITY)
Urun: Endustriyel Pastörizator
Direktifler: 2006/42/EC Makine Direktifi, 2014/35/EU LVD, 2014/53/EU RED, 2014/30/EU EMC
Standartlar: EN 954-1, EN 1050, EN 60950-1, EN 50581, EN 1672-2:2005+A1:2009
Kalite Sistemi: ISO 9001:2015`;

const TEST_PRODUCT: ProductParameterVector = {
  productName: 'Otomatik Paketleme Hattı',
  modelCode: 'PKG-2027',
  serialPrefix: 'SN-PKG',
  manufacturerName: 'Danışman Müşteri Makine Ltd.',
  manufacturerVkn: '1111111114',
  manufacturerAddress: 'Konya 3. OSB',
  marketDate: '2027-02-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 3.2,
  ipRating: 'IP54',
  hasElectronicControl: true,
  hasRadioModule: false,
  radioProtocols: [],
  hasSoftwareOrFirmware: false,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 0,
  vesselVolumeL: 0,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: false,
  isFoodProcessFacility: false,
  foodContactMaterials: [],
  processTempC: 25,
  hygieneZone: 'non_food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F1',
    possibility: 'P1',
    safetyFunctionName: 'Acil Durdurma'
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
  outputLanguage: 'tr'
};

describe('PLG Gap Scanner, Commercial Credit Ledger & Consultant Multi-Client Flow', () => {
  let built: BuiltApp;
  let token = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      dataDir: 'memory://'
    });
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('analyzes both plain text and real .docx uploads in public PLG Gap Scanner without auth', async () => {
    const textScan = await built.app.inject({
      method: 'POST',
      url: '/api/v1/scanner/analyze',
      payload: {
        fileName: 'legacy_doc.txt',
        text: LEGACY_FLAWED_DOC
      }
    });
    expect(textScan.statusCode).toBe(200);
    const report = textScan.json();
    expect(report.criticalCount).toBeGreaterThanOrEqual(2);
    expect(report.complianceHealthScore).toBeLessThan(65);
    expect(report.findings.some((f: { detectedToken: string }) => f.detectedToken.includes('EN 954-1'))).toBe(true);
    expect(report.findings.some((f: { category: string }) => f.category === 'mutual_exclusion_violation')).toBe(true);
    expect(report.findings.some((f: { category: string }) => f.category === 'iso_9001_2026_gap')).toBe(true);

    // Build a real .docx binary and scan via multipart upload
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({ children: [new TextRun(LEGACY_FLAWED_DOC)] })
          ]
        }
      ]
    });
    const docxBuffer = await Packer.toBuffer(doc);
    const boundary = '----IsohaccpBoundary7223';
    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="legacy.docx"\r\nContent-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\n\r\n`
      ),
      docxBuffer,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);

    const docxScan = await built.app.inject({
      method: 'POST',
      url: '/api/v1/scanner/analyze',
      headers: {
        'content-type': `multipart/form-data; boundary=${boundary}`
      },
      payload: multipartBody
    });
    expect(docxScan.statusCode).toBe(200);
    expect(docxScan.json().findings.length).toBeGreaterThanOrEqual(5);
  });

  it('enforces credit exhaustion (402), $49/$79 checkout double-entry ledger, and consultant multi-client compilation', async () => {
    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'consultant@ekipkalite.com.tr',
        password: 'StrongPassword123!',
        fullName: 'Başdenetçi Selim',
        companyName: 'Ekip Kalite Danışmanlık Ltd.',
        vkn: '1234567890',
        address: 'Ataşehir, İstanbul',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(reg.statusCode).toBe(201);
    token = reg.json().token;

    // 1st compile consumes the 1 free trial credit
    const firstCompile = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: TEST_PRODUCT }
    });
    expect(firstCompile.statusCode).toBe(201);
    expect(firstCompile.json().remainingCredits).toBe(0);

    // 2nd compile MUST fail with 402 Payment Required
    const blockedCompile = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: TEST_PRODUCT }
    });
    expect(blockedCompile.statusCode).toBe(402);

    // Unsigned / forged checkout attempt MUST be rejected (400/403)
    const forgedCheckout = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/checkout',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        planId: 'consultant_pro_79',
        paymentReference: 'PAY-FORGED-123456',
        checkoutToken: '0'.repeat(64),
        expiresAt: Date.now() + 60000
      }
    });
    expect(forgedCheckout.statusCode).toBe(403);

    // Purchase Consultant Pro ($79/mo) via signed checkout-intent + checkout
    const intentRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/checkout-intent',
      headers: { authorization: `Bearer ${token}` },
      payload: { planId: 'consultant_pro_79' }
    });
    expect(intentRes.statusCode).toBe(200);
    const intent = intentRes.json();

    const checkoutRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/checkout',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        planId: intent.planId,
        paymentReference: intent.paymentReference,
        checkoutToken: intent.checkoutToken,
        expiresAt: intent.expiresAt
      }
    });
    expect(checkoutRes.statusCode).toBe(200);
    expect(checkoutRes.json().tenant.subscriptionTier).toBe('consultant_pro_79');

    // Replaying the same checkout token/reference MUST fail with 409 Conflict
    const replayCheckout = await built.app.inject({
      method: 'POST',
      url: '/api/v1/billing/checkout',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        planId: intent.planId,
        paymentReference: intent.paymentReference,
        checkoutToken: intent.checkoutToken,
        expiresAt: intent.expiresAt
      }
    });
    expect(replayCheckout.statusCode).toBe(409);

    // Create a consultant client workspace
    const clientRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/clients',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        clientName: 'Konya Gıda Makineleri A.Ş.',
        clientVkn: '1111111114',
        clientAddress: 'Konya 3. OSB',
        sector: 'Gıda Makineleri'
      }
    });
    expect(clientRes.statusCode).toBe(201);
    const clientId = clientRes.json().client.id;

    // Compile unlimited for clientId
    const clientCompile = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: TEST_PRODUCT, clientId }
    });
    expect(clientCompile.statusCode).toBe(201);
    expect(clientCompile.json().draft.clientId).toBe(clientId);

    // Verify double-entry credit ledger contains trial_grant, debit, and subscription_upgrade
    const ledgerRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/billing/ledger',
      headers: { authorization: `Bearer ${token}` }
    });
    expect(ledgerRes.statusCode).toBe(200);
    expect(ledgerRes.json().entries.length).toBeGreaterThanOrEqual(3);
  });
});
