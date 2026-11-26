import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  compileComplianceDag,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import {
  GLOBAL_CERTIFICATION_COVERAGE_CATALOG,
  RULE_PACK_V2026_11,
  SUPERSEDED_STANDARDS_REGISTRY
} from '@isohaccp/rule-packs';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { buildDocumentIR } from '../backend/src/compiler/documentIrBuilder.js';
import { analyzeUploadedDocument } from '../backend/src/compiler/gapScanner.js';

const LEGACY_VECTOR: ProductParameterVector = {
  productName: 'V4 Geriye Uyumlu Dolum Makinesi',
  modelCode: 'LEG-V4-100',
  serialPrefix: 'SN-V4',
  manufacturerName: 'Bursa V4 Endüstri A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Nilüfer OSB, Bursa',
  marketDate: '2027-06-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 4.5,
  ipRating: 'IP65',
  hasElectronicControl: true,
  hasRadioModule: false,
  radioProtocols: [],
  hasSoftwareOrFirmware: false,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 1.0,
  vesselVolumeL: 50,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: false,
  isFoodProcessFacility: false,
  foodContactMaterials: [],
  processTempC: 40,
  hygieneZone: 'non_food_zone',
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

describe('V4.0 Global Multi-Standard Compliance Expansion (200 Rules, 10 Domains & 4-Family Matrix)', () => {
  let built: BuiltApp;
  let customerToken = '';
  let staffToken = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      staffDbMode: 'postgres'
    });

    const regRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'v4-owner@bursav4.com.tr',
        password: 'V4Password!2026',
        fullName: 'V4 Sorumlusu',
        companyName: 'Bursa V4 Endüstri A.Ş.',
        vkn: '1234567890',
        address: 'Nilüfer OSB, Bursa',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regRes.statusCode).toBe(201);
    customerToken = regRes.json().token as string;

    const staffLoginRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/staff/auth/login',
      payload: {
        email: 'admin@isohaccp-internal.local',
        password: 'StaffAdmin!2026'
      }
    });
    expect(staffLoginRes.statusCode).toBe(200);
    staffToken = staffLoginRes.json().token as string;
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('exports 233 unique rules across all 10 domains, >= 48 superseded traps, and exact 4-family coverage catalog sums', () => {
    expect(RULE_PACK_V2026_11.ruleCount).toBe(233);
    expect(RULE_PACK_V2026_11.rules).toHaveLength(233);

    const uniqueIds = new Set(RULE_PACK_V2026_11.rules.map((r) => r.id));
    expect(uniqueIds.size).toBe(233);

    const domains = new Set(RULE_PACK_V2026_11.rules.map((r) => r.domain));
    expect(domains).toEqual(
      new Set([
        'machinery',
        'electrical',
        'radio_cyber',
        'pressure_atex',
        'haccp_food',
        'iso9001_2026',
        'iso_ims',
        'ce_extended',
        'gfsi_food',
        'sectoral_global'
      ])
    );

    expect(SUPERSEDED_STANDARDS_REGISTRY.length).toBeGreaterThanOrEqual(48);
    expect(GLOBAL_CERTIFICATION_COVERAGE_CATALOG).toHaveLength(4);

    const catalogTotal = GLOBAL_CERTIFICATION_COVERAGE_CATALOG.reduce(
      (sum, entry) => sum + entry.liveRuleCount,
      0
    );
    expect(catalogTotal).toBe(233);
  });

  it('preserves 7 DocumentIR sections when no Phase 2 scope is enabled', () => {
    const dag = compileComplianceDag(
      LEGACY_VECTOR,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(
      dag.triggeredRules.filter((r) =>
        ['iso_ims', 'ce_extended', 'gfsi_food', 'sectoral_global'].includes(r.domain)
      )
    ).toHaveLength(0);

    const docIr = buildDocumentIR(LEGACY_VECTOR, dag, '2026-11-25T18:00:00Z');
    expect(docIr.sections).toHaveLength(7);
  });

  it('evaluates each Phase 2 certification family accurately (16 ISO IMS, 17 Extended CE, 15 GFSI, 15 Sectoral) and sets MDR Notified Body mandatory', () => {
    const isoImsDag = compileComplianceDag(
      {
        ...LEGACY_VECTOR,
        iso14001Scope: true,
        iso45001Scope: true,
        iso27001Scope: true,
        iso13485Scope: true,
        iso50001Scope: true
      },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(isoImsDag.triggeredRules.filter((r) => r.domain === 'iso_ims')).toHaveLength(16);

    const ceExtendedDag = compileComplianceDag(
      {
        ...LEGACY_VECTOR,
        isConstructionProduct: true,
        isMedicalDevice: true,
        isPpeProduct: true,
        isToyProduct: true
      },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(ceExtendedDag.triggeredRules.filter((r) => r.domain === 'ce_extended')).toHaveLength(17);
    expect(ceExtendedDag.notifiedBodyMandatory).toBe(true);
    const ceCodes = new Set(ceExtendedDag.docDirectives.map((d) => d.code));
    expect(ceCodes.has('(EU) 2024/3110 (CPR)')).toBe(true);
    expect(ceCodes.has('(EU) 2017/745 (MDR)')).toBe(true);
    expect(ceCodes.has('(EU) 2016/425 (PPE)')).toBe(true);
    expect(ceCodes.has('2009/48/EC (TSD)')).toBe(true);

    const gfsiDag = compileComplianceDag(
      {
        ...LEGACY_VECTOR,
        fssc22000Scope: true,
        brcgsScope: true,
        ifsFoodScope: true,
        sqfGlobalGapScope: true,
        halalKosherScope: true
      },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(gfsiDag.triggeredRules.filter((r) => r.domain === 'gfsi_food')).toHaveLength(15);

    const sectoralDag = compileComplianceDag(
      {
        ...LEGACY_VECTOR,
        automotiveIatfScope: true,
        aerospaceAs9100Scope: true,
        chemicalReachKkdiskScope: true,
        usFda21CfrScope: true,
        ukcaMarketScope: true
      },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(sectoralDag.triggeredRules.filter((r) => r.domain === 'sectoral_global')).toHaveLength(15);
    const sectoralCodes = new Set(sectoralDag.docDirectives.map((d) => d.code));
    expect(sectoralCodes.has('IATF 16949:2016')).toBe(true);
    expect(sectoralCodes.has('AS9100D / EN 9100:2018')).toBe(true);
    expect(sectoralCodes.has('(EC) 1907/2006 (REACH) & KKDİK')).toBe(true);
    expect(sectoralCodes.has('US FDA 21 CFR (Part 11/117/820)')).toBe(true);
    expect(sectoralCodes.has('UKCA (UK SI Conformity)')).toBe(true);
  });

  it('detects newly added Phase 2 superseded standards via Gap Scanner', async () => {
    const sampleLegacyDoc =
      'Tesisimiz OHSAS 18001, 93/42/EEC MDD, ISO/TS 16949:2009, BRCGS Issue 8 ve FSSC 22000 v5.1 belgelerine sahiptir.';
    const report = await analyzeUploadedDocument(
      Buffer.from(sampleLegacyDoc, 'utf8'),
      'phase2-legacy.txt',
      'text/plain'
    );
    const tokens = new Set(report.findings.map((f) => f.detectedToken));
    expect(tokens.has('OHSAS 18001')).toBe(true);
    expect(tokens.has('93/42/EEC')).toBe(true);
    expect(tokens.has('ISO/TS 16949:2009')).toBe(true);
    expect(tokens.has('BRCGS Issue 8')).toBe(true);
    expect(tokens.has('FSSC 22000 v5.1')).toBe(true);
  });

  it('compiles 8-section Phase 2 draft on backend and exposes 200 rules + 4-family coverageCatalog on /api/v1/staff/rules', async () => {
    const compileRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${customerToken}` },
      payload: {
        vector: {
          ...LEGACY_VECTOR,
          iso14001Scope: true,
          isMedicalDevice: true,
          fssc22000Scope: true,
          chemicalReachKkdiskScope: true
        }
      }
    });
    expect(compileRes.statusCode).toBe(201);
    const draft = compileRes.json().draft;
    expect(draft.documentIr.sections).toHaveLength(8);
    expect(draft.documentIr.sections[7].sectionId).toBe('sec-08-phase2-regimes');
    expect(draft.dagResult.notifiedBodyMandatory).toBe(true);

    const staffRulesRes = await built.app.inject({
      method: 'GET',
      url: '/api/v1/staff/rules',
      headers: { authorization: `Bearer ${staffToken}` }
    });
    expect(staffRulesRes.statusCode).toBe(200);
    const rulesJson = staffRulesRes.json();
    expect(rulesJson.rulePack.ruleCount).toBe(233);
    expect(rulesJson.rules).toHaveLength(233);
    expect(rulesJson.coverageCatalog).toHaveLength(4);
  });

  it('triggers MACH-022 Notified Body / Module B lock when hasAdaptiveAI=true and exposes 2029-09-30 IAF deadline', () => {
    const aiDag = compileComplianceDag(
      {
        ...LEGACY_VECTOR,
        hasAdaptiveAI: true
      },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    expect(aiDag.notifiedBodyMandatory).toBe(true);
    expect(aiDag.iso9001Gaps.transitionDeadline).toBe('2029-09-30');
    expect(
      aiDag.technicalFileStandards.some((s) => s.includes('Adaptive AI · Module B / NB'))
    ).toBe(true);
    const mach022Lock = aiDag.evidenceLocks.find((l) => l.ruleId === 'MACH-022');
    expect(mach022Lock?.prefix).toBe('ONAYLANMIŞ_KURULUŞ_ZORUNLU');
  });
});
