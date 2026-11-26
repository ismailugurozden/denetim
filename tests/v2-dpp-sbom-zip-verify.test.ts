import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ProductParameterVector } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

const V2_TEST_VECTOR: ProductParameterVector = {
  productName: 'Endüstriyel IoT Pastörizatör & Eşanjör',
  modelCode: 'PAST-V2-PRO',
  serialPrefix: 'SN-2027-DPP',
  manufacturerName: 'Bursa Proses Makine A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Nilüfer OSB 14. Cadde, Bursa',
  marketDate: '2027-03-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 7.5,
  ipRating: 'IP66',
  hasElectronicControl: true,
  hasRadioModule: true,
  radioProtocols: ['Wi-Fi 2.4GHz', 'BLE 5.0'],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 3.5,
  vesselVolumeL: 150,
  fluidGroup: 'group2_liquid',
  atexZone: 'zone_2_22',
  foodContact: true,
  isFoodProcessFacility: true,
  foodContactMaterials: ['AISI 316L', 'PTFE'],
  processTempC: 132,
  hygieneZone: 'food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Kapak İnterlok ve Acil Durdurma'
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
  bomRows: [
    {
      partCode: 'PLC-900',
      name: 'Safety PLC Firmware v3.4',
      quantity: 1,
      unit: 'pcs',
      voltageDcV: 24,
      safetyComponent: true,
      category: 'control_electronics'
    },
    {
      partCode: 'RF-ESP32',
      name: 'ESP32-S3 Wi-Fi/BLE Telemetry Module',
      quantity: 1,
      unit: 'pcs',
      voltageDcV: 3.3,
      isRadioTransceiver: true,
      category: 'radio_wireless'
    }
  ],
  outputLanguage: 'bilingual'
};

describe('V2.0 Strategic Modules: CE Nameplate + QR DPP, CRA CycloneDX SBOM, Deterministic .ZIP & Public Hash Verifier', () => {
  let built: BuiltApp;
  let token = '';
  let draftId = '';

  beforeAll(async () => {
    built = await buildApp({ dbMode: 'postgres', dataDir: 'memory://' });

    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'v2-director@bursaproses.com.tr',
        password: 'StrongPassword123!',
        fullName: 'Baş Mühendis',
        companyName: 'Bursa Proses Makine A.Ş.',
        vkn: '1234567890',
        address: 'Nilüfer OSB 14. Cadde, Bursa',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    token = reg.json().token;

    const comp = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: V2_TEST_VECTOR }
    });
    expect(comp.statusCode).toBe(201);
    draftId = comp.json().draft.draftId;
    expect(comp.json().draft.inputVector?.atexZone).toBe('zone_2_22');
    expect(comp.json().draft.inputVector?.maxPressureBar).toBe(3.5);
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('persists full inputVector on GET /api/v1/drafts/:id for 3D Studio reload', async () => {
    const res = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(res.statusCode).toBe(200);
    const loaded = res.json().draft;
    expect(loaded.inputVector).toBeDefined();
    expect(loaded.inputVector.atexZone).toBe('zone_2_22');
    expect(loaded.inputVector.bomRows).toHaveLength(2);
  });

  it('generates statutory CE Nameplate SVG with embedded QR Digital Product Passport & specimen gate', async () => {
    const res = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/nameplate.svg`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('image/svg+xml');
    const svg = res.body;
    expect(svg).toContain('<svg');
    expect(svg).toContain('PAST-V2-PRO');
    expect(svg).toContain('1234567890');
    expect(svg).toContain('ÖRNEK TASLAK');
    expect(svg).toContain('<path');
  });

  it('compiles deterministic CRA (EU) 2024/2847 CycloneDX v1.5 SBOM JSON', async () => {
    const res1 = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/sbom.json`,
      headers: { authorization: `Bearer ${token}` }
    });
    const res2 = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/sbom.json`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(res1.statusCode).toBe(200);
    expect(res1.body).toBe(res2.body);
    const sbom = res1.json();
    expect(sbom.bomFormat).toBe('CycloneDX');
    expect(sbom.specVersion).toBe('1.5');
    expect(sbom.components.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(sbom)).toContain('ESP32-S3');
  });

  it('enforces Clickwrap 403 on .zip bundle, delivers deterministic 5-file .zip, and verifies public hash portal', async () => {
    const blockedZip = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(blockedZip.statusCode).toBe(403);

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
    const ledgerEntry = sign.json().ledgerEntry;

    const zip1 = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${token}` }
    });
    const zip2 = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(zip1.statusCode).toBe(200);
    expect(zip1.headers['content-type']).toContain('application/zip');
    expect(Buffer.compare(zip1.rawPayload, zip2.rawPayload)).toBe(0);

    const zipStr = zip1.rawPayload.toString('latin1');
    expect(zipStr).toContain('01_PAST-V2-PRO_Technical_Dossier.pdf');
    expect(zipStr).toContain('02_PAST-V2-PRO_Technical_Dossier.docx');
    expect(zipStr).toContain('03_CE_Nameplate_DPP.svg');
    expect(zipStr).toContain('04_CRA_Software_BOM.cdx.json');
    expect(zipStr).toContain('05_Audit_Ledger_Certificate.json');

    // Public zero-knowledge verification by PDF hash and Ledger hash (no auth header!)
    const verifyPdf = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/verify/${ledgerEntry.pdfSha256}`
    });
    expect(verifyPdf.statusCode).toBe(200);
    expect(verifyPdf.json().verified).toBe(true);
    expect(verifyPdf.json().chainIntact).toBe(true);
    expect(verifyPdf.json().maskedSignerVkn).toBe('123****890');
    expect(verifyPdf.json().matchedField).toBe('pdf_sha256');

    const verifyMissing = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/verify/${'f'.repeat(64)}`
    });
    expect(verifyMissing.statusCode).toBe(200);
    expect(verifyMissing.json().verified).toBe(false);
  });
});
