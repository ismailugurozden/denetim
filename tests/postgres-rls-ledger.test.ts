import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import type { ProductParameterVector } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

const SAMPLE_VECTOR: ProductParameterVector = {
  productName: 'CNC Endüstriyel Kesim ve Dolum Makinesi',
  modelCode: 'CNC-FILL-900',
  serialPrefix: 'SN-2027-RLS',
  manufacturerName: 'Marmara Makine A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Dilovası OSB, Kocaeli',
  marketDate: '2027-03-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 4.5,
  ipRating: 'IP55',
  hasElectronicControl: true,
  hasRadioModule: false,
  radioProtocols: [],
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

describe('Real PostgreSQL 16 (PGlite) RLS Isolation, Clickwrap Gate & Immutable SHA-256 Ledger', () => {
  let built: BuiltApp;
  let tokenA = '';
  let tokenB = '';
  let draftIdA = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      dataDir: 'memory://'
    });
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('rejects invalid VKN on registration and creates isolated B2B tenants', async () => {
    const badVknRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'bad@test.com',
        password: 'Password123!',
        fullName: 'Test User',
        companyName: 'Bad VKN Co',
        vkn: '1234567891',
        address: 'İstanbul OSB',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(badVknRes.statusCode).toBe(400);

    const regA = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'tenanta@marmara.com.tr',
        password: 'Password123!',
        fullName: 'Mühendis A',
        companyName: 'Marmara Makine A.Ş.',
        vkn: '1234567890',
        address: 'Dilovası OSB, Kocaeli',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regA.statusCode).toBe(201);
    tokenA = regA.json().token;

    const regB = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'tenantb@ege.com.tr',
        password: 'Password123!',
        fullName: 'Mühendis B',
        companyName: 'Ege Gıda Teknolojileri A.Ş.',
        vkn: '1111111114',
        address: 'Kemalpaşa OSB, İzmir',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regB.statusCode).toBe(201);
    tokenB = regB.json().token;
  });

  it('enforces PostgreSQL RLS cross-tenant isolation and Clickwrap 403 download gate', async () => {
    expect(built.db.engineName).toBe('pglite-postgres-16');

    const compileRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { vector: SAMPLE_VECTOR }
    });
    expect(compileRes.statusCode).toBe(201);
    const compiled = compileRes.json().draft;
    draftIdA = compiled.draftId;
    expect(compiled.clickwrapSigned).toBe(false);

    // Tenant B MUST NOT see Tenant A's drafts (PostgreSQL RLS app_tenant_user NOBYPASSRLS)
    const listB = await built.app.inject({
      method: 'GET',
      url: '/api/v1/drafts',
      headers: { authorization: `Bearer ${tokenB}` }
    });
    expect(listB.statusCode).toBe(200);
    expect(listB.json().drafts).toHaveLength(0);

    const getOneB = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftIdA}`,
      headers: { authorization: `Bearer ${tokenB}` }
    });
    expect(getOneB.statusCode).toBe(404);

    // Download MUST return 403 before Clickwrap is signed
    const blockedPdf = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftIdA}/download/pdf`,
      headers: { authorization: `Bearer ${tokenA}` }
    });
    expect(blockedPdf.statusCode).toBe(403);

    // Unlock first evidence lock before signing
    const firstLockId = compiled.dagResult.evidenceLocks[0].lockId;
    const unlockRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftIdA}/evidence`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        lockId: firstLockId,
        reportReference: 'TURKAK-2026-9910',
        accreditedLab: 'TSE Lab Ankara',
        issuedDate: '2026-11-20',
        verifiedByEngineer: 'Müh. Ahmet Kaya'
      }
    });
    expect(unlockRes.statusCode).toBe(200);
    const unlockedDraft = unlockRes.json().draft;
    expect(unlockedDraft.dagResult.evidenceLocks[0].status).toBe('unlocked');

    // Sign Clickwrap
    const signRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftIdA}/sign-clickwrap`,
      headers: { authorization: `Bearer ${tokenA}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1234567890'
      }
    });
    expect(signRes.statusCode).toBe(200);
    expect(signRes.json().draft.clickwrapSigned).toBe(true);
    expect(signRes.json().ledgerEntry.ledgerRecordHash).toMatch(/^[a-f0-9]{64}$/);

    // Download DOCX & PDF and verify binary SHA-256 matches header
    const docxDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftIdA}/download/docx`,
      headers: { authorization: `Bearer ${tokenA}` }
    });
    expect(docxDl.statusCode).toBe(200);
    const docxDigest = createHash('sha256').update(docxDl.rawPayload).digest('hex');
    expect(docxDl.headers['x-document-sha256']).toBe(docxDigest);

    const pdfDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftIdA}/download/pdf`,
      headers: { authorization: `Bearer ${tokenA}` }
    });
    expect(pdfDl.statusCode).toBe(200);
    const pdfDigest = createHash('sha256').update(pdfDl.rawPayload).digest('hex');
    expect(pdfDl.headers['x-document-sha256']).toBe(pdfDigest);
    expect(pdfDl.rawPayload.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  it('verifies SHA-256 audit chain across multi-tenant sequential signings and enforces PostgreSQL immutable trigger', async () => {
    // Tenant B compiles and signs its own draft sequentially on the global hash chain
    const compileB = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${tokenB}` },
      payload: {
        vector: {
          ...SAMPLE_VECTOR,
          manufacturerName: 'Ege Gıda Teknolojileri A.Ş.',
          manufacturerVkn: '1111111114'
        }
      }
    });
    expect(compileB.statusCode).toBe(201);
    const draftIdB = compileB.json().draft.draftId;

    const signB = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftIdB}/sign-clickwrap`,
      headers: { authorization: `Bearer ${tokenB}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1111111114'
      }
    });
    expect(signB.statusCode).toBe(200);

    // Tenant A and Tenant B each see ONLY their own 1 ledger record under PostgreSQL RLS
    const ledgerA = await built.app.inject({
      method: 'GET',
      url: '/api/v1/ledger',
      headers: { authorization: `Bearer ${tokenA}` }
    });
    const ledgerB = await built.app.inject({
      method: 'GET',
      url: '/api/v1/ledger',
      headers: { authorization: `Bearer ${tokenB}` }
    });
    expect(ledgerA.json().entries).toHaveLength(1);
    expect(ledgerB.json().entries).toHaveLength(1);
    expect(ledgerB.json().entries[0].prevLedgerHash).toBe(ledgerA.json().entries[0].ledgerRecordHash);

    const verifyRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/ledger/verify',
      headers: { authorization: `Bearer ${tokenA}` }
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().valid).toBe(true);
    expect(verifyRes.json().totalRecords).toBe(2);

    await expect(
      built.db.querySystem("UPDATE sha256_audit_ledger SET signer_tax_id = '0000000000'")
    ).rejects.toThrow(/sha256_audit_ledger tablosu salt-eklenebilir yapidadir/);

    await expect(
      built.db.querySystem('DELETE FROM sha256_audit_ledger')
    ).rejects.toThrow(/sha256_audit_ledger tablosu salt-eklenebilir yapidadir/);
  });
});
