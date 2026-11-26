import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ProductParameterVector } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

const AIRGAPPED_VECTOR: ProductParameterVector = {
  productName: 'Hava Boşluklu Savunma Hidrolik Test Ünitesi',
  modelCode: 'AIR-HYD-01',
  serialPrefix: 'SN-SQLITE',
  manufacturerName: 'Savunma Proses Mühendislik A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'OSTİM OSB, Ankara',
  marketDate: '2027-03-10',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 11,
  ipRating: 'IP65',
  hasElectronicControl: true,
  hasRadioModule: false,
  radioProtocols: [],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 25,
  vesselVolumeL: 80,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: false,
  isFoodProcessFacility: false,
  foodContactMaterials: [],
  processTempC: 60,
  hygieneZone: 'non_food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Basınç Tahliye ve Acil Durdurma'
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

describe('Air-Gapped SQLite WAL Adapter End-to-End & Production Secret Guard', () => {
  let built: BuiltApp;
  let token = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'sqlite',
      dataDir: ':memory:'
    });
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('executes full B2B register, compile, atomic Clickwrap, download, ledger verify, and immutable SQLite triggers', async () => {
    expect(built.db.engineName).toBe('sqlite-wal');

    const reg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'airgapped@savunma.com.tr',
        password: 'Password123!',
        fullName: 'Airgap Mühendisi',
        companyName: 'Savunma Proses Mühendislik A.Ş.',
        vkn: '1234567890',
        address: 'OSTİM OSB, Ankara',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(reg.statusCode).toBe(201);
    token = reg.json().token;

    const compiled = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: AIRGAPPED_VECTOR }
    });
    expect(compiled.statusCode).toBe(201);
    const draftId = compiled.json().draft.draftId;

    const blockedDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/pdf`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(blockedDl.statusCode).toBe(403);

    const signed = await built.app.inject({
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
    expect(signed.statusCode).toBe(200);
    expect(signed.json().draft.clickwrapSigned).toBe(true);

    const pdfDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/pdf`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(pdfDl.statusCode).toBe(200);

    const ledgerRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/ledger',
      headers: { authorization: `Bearer ${token}` }
    });
    expect(ledgerRes.statusCode).toBe(200);
    expect(ledgerRes.json().entries).toHaveLength(1);

    const verifyRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/ledger/verify',
      headers: { authorization: `Bearer ${token}` }
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().valid).toBe(true);

    await expect(
      built.db.querySystem("UPDATE sha256_audit_ledger SET signer_tax_id = '0000000000'")
    ).rejects.toThrow(/sha256_audit_ledger tablosu salt-eklenebilir yapidadir/);

    await expect(
      built.db.querySystem('DELETE FROM sha256_audit_ledger')
    ).rejects.toThrow(/sha256_audit_ledger tablosu salt-eklenebilir yapidadir/);
  });

  it('refuses to start in NODE_ENV=production without a strong JWT_SECRET', async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    try {
      await expect(buildApp({ dbMode: 'sqlite', dataDir: ':memory:' })).rejects.toThrow(
        /JWT_SECRET zorunludur/
      );
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
    }
  });
});
