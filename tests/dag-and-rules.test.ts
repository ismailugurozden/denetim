import { describe, expect, it } from 'vitest';
import {
  calculateHaccpPlan,
  calculateIso12100Matrix,
  calculateIso13849,
  calculateIso9001Gaps,
  calculatePedCategory,
  compileComplianceDag,
  mergeBomIntoProductVector,
  normalizeBomRows,
  validateTurkishVkn,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11, SUPERSEDED_STANDARDS_REGISTRY } from '@isohaccp/rule-packs';

const BASE_VECTOR: ProductParameterVector = {
  productName: 'Endüstriyel IoT Pastörizatör Ünitesi',
  modelCode: 'PAST-400',
  serialPrefix: 'SN-2027',
  manufacturerName: 'Anadolu Gıda Makine A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Nilüfer OSB 14. Cadde, Bursa',
  marketDate: '2026-12-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 5.5,
  ipRating: 'IP65',
  hasElectronicControl: true,
  hasRadioModule: false,
  radioProtocols: [],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 3.5,
  vesselVolumeL: 150,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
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
    safetyFunctionName: 'Kazan Kapağı İnterlok ve Acil Durdurma'
  },
  haccpSteps: [
    {
      stepId: 'H-01',
      processStep: 'Pastörizasyon Isıl İşlem',
      hazardType: 'biological',
      hazardDescription: 'Patogen mikroorganizma canlı kalması',
      severity1to5: 5,
      likelihood1to5: 3,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: true,
      q3CouldExceedAcceptableLevel: true,
      q4SubsequentStepEliminates: false,
      targetTempC: 72,
      holdingTimeSec: 15,
      criticalLimitText: '>= 72 C / 15 s',
      monitoringMethod: 'Çift PT100 kaydedici',
      correctiveAction: 'Akış saptırma vanasını aktive et'
    },
    {
      stepId: 'H-02',
      processStep: 'Metal Dedektör Kontrolü',
      hazardType: 'physical',
      hazardDescription: 'Salmastra aşınma metal parçacığı',
      severity1to5: 4,
      likelihood1to5: 2,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: false,
      q3CouldExceedAcceptableLevel: true,
      q4SubsequentStepEliminates: true,
      criticalLimitText: '1.5 mm Fe ret',
      monitoringMethod: '2 saatlik test çubuğu',
      correctiveAction: 'Partiyi karantinaya al'
    }
  ],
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

describe('Rule Packs, Turkish VKN & Mutual-Exclusion DAG', () => {
  it('contains >= 125 unique AST rules and >= 35 superseded standards', () => {
    expect(RULE_PACK_V2026_11.rules.length).toBeGreaterThanOrEqual(125);
    expect(RULE_PACK_V2026_11.ruleCount).toBe(RULE_PACK_V2026_11.rules.length);
    const ids = new Set(RULE_PACK_V2026_11.rules.map((r) => r.id));
    expect(ids.size).toBe(RULE_PACK_V2026_11.rules.length);
    expect(SUPERSEDED_STANDARDS_REGISTRY.length).toBeGreaterThanOrEqual(35);
    expect(RULE_PACK_V2026_11.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('validates official Turkish 10-digit VKN checksums accurately', () => {
    expect(validateTurkishVkn('1234567890').valid).toBe(true);
    expect(validateTurkishVkn('1234567891').valid).toBe(false);
    expect(validateTurkishVkn('0000000000').valid).toBe(false);
    expect(validateTurkishVkn('12345678901').valid).toBe(false);
    expect(validateTurkishVkn('1111111114').valid).toBe(true);
  });

  it('normalizes SI units from raw BOM rows and merges detected hazards', () => {
    const report = normalizeBomRows([
      {
        partCode: 'MTR-1',
        name: 'Servo Motor 5.5 kW',
        quantity: 2,
        voltage: '0.4 kV AC',
        temperature: '185 F'
      },
      {
        partCode: 'RF-1',
        name: 'ESP32 Wi-Fi BLE Module',
        quantity: 1,
        voltage: '3.3V DC'
      },
      {
        partCode: 'TNK-1',
        name: 'AISI 316L Pressure Boiler',
        quantity: 1,
        material: 'AISI 316L',
        pressure: '150 psi',
        temperature: '121 C'
      }
    ]);

    expect(report.totalItems).toBe(3);
    expect(report.detectedMaxVoltageAcV).toBeCloseTo(400, 1);
    expect(report.detectedMaxPressureBar).toBeGreaterThan(10);
    expect(report.detectedMaxTemperatureC).toBeCloseTo(121, 1);
    expect(report.detectedMovingParts).toBe(true);
    expect(report.detectedRadioModule).toBe(true);
    expect(report.detectedFoodContact).toBe(true);

    const merged = mergeBomIntoProductVector(
      { ...BASE_VECTOR, hasRadioModule: false, maxPressureBar: 0 },
      report
    );
    expect(merged.hasRadioModule).toBe(true);
    expect(merged.maxPressureBar).toBeGreaterThan(10);
  });

  it('applies Machinery/LVD mutual exclusion before and after 2027-01-20 cutover', () => {
    const pre2027 = compileComplianceDag(
      BASE_VECTOR,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const activeCodesPre = pre2027.docDirectives.map((d) => d.code);
    const excludedCodesPre = pre2027.excludedDirectives.map((d) => d.code);

    expect(activeCodesPre).toContain('2006/42/EC');
    expect(activeCodesPre).not.toContain('(EU) 2023/1230');
    expect(activeCodesPre).toContain('2014/30/EU (EMC)');
    expect(activeCodesPre).not.toContain('2014/35/EU (LVD)');
    expect(excludedCodesPre).toContain('2014/35/EU (LVD)');
    expect(pre2027.technicalFileStandards.some((s) => s.includes('EN 60204-1'))).toBe(true);

    const post2027 = compileComplianceDag(
      { ...BASE_VECTOR, marketDate: '2027-02-01' },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const activeCodesPost = post2027.docDirectives.map((d) => d.code);
    expect(activeCodesPost).toContain('(EU) 2023/1230');
    expect(activeCodesPost).not.toContain('2006/42/EC');
  });

  it('excludes BOTH LVD and EMC from DoC when hasRadioModule=true and enforces RED + CRA', () => {
    const radioDag = compileComplianceDag(
      { ...BASE_VECTOR, marketDate: '2027-02-15', hasRadioModule: true, isHighRiskAnnexI: true },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );

    const active = radioDag.docDirectives.map((d) => d.code);
    const excluded = radioDag.excludedDirectives.map((d) => d.code);

    expect(active).toContain('2014/53/EU (RED)');
    expect(active).toContain('(EU) 2024/2847 (CRA)');
    expect(active).not.toContain('2014/35/EU (LVD)');
    expect(active).not.toContain('2014/30/EU (EMC)');
    expect(excluded).toContain('2014/35/EU (LVD)');
    expect(excluded).toContain('2014/30/EU (EMC)');
    expect(radioDag.notifiedBodyMandatory).toBe(true);
    expect(radioDag.evidenceLocks.some((l) => l.prefix === 'ONAYLANMIŞ_KURULUŞ_ZORUNLU')).toBe(true);
  });

  it('computes accurate ISO 13849 PLr, ISO 12100 matrix, HACCP Q1-Q4, ISO 9001:2026 & PED categories', () => {
    expect(calculateIso13849({ severity: 'S2', frequency: 'F2', possibility: 'P2', safetyFunctionName: 'E-Stop' }, true).requiredPlr).toBe('e');
    expect(calculateIso13849({ severity: 'S1', frequency: 'F1', possibility: 'P1', safetyFunctionName: 'Guard' }, true).requiredPlr).toBe('a');

    const matrix = calculateIso12100Matrix(BASE_VECTOR);
    expect(matrix.length).toBeGreaterThanOrEqual(4);
    expect(matrix.every((row) => row.residualRiskScore < row.initialRiskScore)).toBe(true);

    const haccp = calculateHaccpPlan(BASE_VECTOR);
    expect(haccp.applicable).toBe(true);
    expect(haccp.surfaceRoughnessRequirementRaUm).toBe(0.8);
    expect(haccp.evaluatedSteps[0].classification).toBe('CCP');
    expect(haccp.evaluatedSteps[1].classification).toBe('OPRP');

    const iso9001 = calculateIso9001Gaps(BASE_VECTOR);
    expect(iso9001.applicable).toBe(true);
    expect(iso9001.transitionDeadline).toBe('2029-09-30');
    expect(iso9001.gapCount).toBeGreaterThan(0);

    const ped = calculatePedCategory(3.5, 150, 'group2_liquid');
    expect(ped.applicable).toBe(true);
    expect(ped.psTimesV).toBe(525);
    expect(ped.category).toBe('SEP');
    expect(ped.notifiedBodyRequired).toBe(false);

    // Exact PED 2014/68/EU Annex II V <= 1 L and Table 2 boundaries
    expect(calculatePedCategory(150, 0.8, 'group1_gas').category).toBe('SEP');
    expect(calculatePedCategory(250, 0.8, 'group1_gas').category).toBe('CAT_III');
    expect(calculatePedCategory(1200, 0.8, 'group1_gas').category).toBe('CAT_IV');
    expect(calculatePedCategory(4, 1000, 'group2_gas').category).toBe('CAT_III');
    expect(calculatePedCategory(5, 800, 'group2_gas').category).toBe('CAT_IV');
  });
});
