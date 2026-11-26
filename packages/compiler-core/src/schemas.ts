import { z } from 'zod';

export const OutputLanguageSchema = z.enum(['tr', 'en', 'bilingual']);
export type OutputLanguage = z.infer<typeof OutputLanguageSchema>;

export const AtexZoneSchema = z.enum(['none', 'zone_2_22', 'zone_1_21', 'zone_0_20']);
export type AtexZone = z.infer<typeof AtexZoneSchema>;

export const FluidGroupSchema = z.enum(['group1_gas', 'group2_gas', 'group1_liquid', 'group2_liquid']);
export type FluidGroup = z.infer<typeof FluidGroupSchema>;

export const HygieneZoneSchema = z.enum(['food_zone', 'splash_zone', 'non_food_zone']);
export type HygieneZone = z.infer<typeof HygieneZoneSchema>;

export const MachineSubCategorySchema = z.enum([
  'general',
  'cnc_machine_tool',
  'packaging',
  'plastic_injection',
  'conveyor',
  'food_line',
  'food_mixer',
  'robot_cobot',
  'press',
  'shredder',
  'liquid_pump',
  'centrifuge',
  'commercial_appliance'
]);
export type MachineSubCategory = z.infer<typeof MachineSubCategorySchema>;

export const MachineSubTypeSchema = MachineSubCategorySchema;
export type MachineSubType = MachineSubCategory;

export const BomCategorySchema = z.enum([
  'drive_actuator',
  'electrical_supply',
  'safety_interlock',
  'radio_wireless',
  'food_contact_material',
  'pressure_vessel',
  'control_electronics',
  'structural_frame',
  'software_firmware',
  'other'
]);
export type BomCategory = z.infer<typeof BomCategorySchema>;

export const BomRowSchema = z.object({
  partCode: z.string().min(1),
  name: z.string().min(1),
  version: z.string().max(80).optional(),
  quantity: z.number().nonnegative().default(1),
  unit: z.string().default('pcs'),
  material: z.string().optional(),
  voltageRaw: z.string().optional(),
  voltageAcV: z.number().nonnegative().optional(),
  voltageDcV: z.number().nonnegative().optional(),
  powerW: z.number().nonnegative().optional(),
  pressureRaw: z.string().optional(),
  pressureBar: z.number().nonnegative().optional(),
  temperatureRaw: z.string().optional(),
  temperatureC: z.number().optional(),
  frequencyHz: z.number().nonnegative().optional(),
  hasMovingElement: z.boolean().optional(),
  isRadioTransceiver: z.boolean().optional(),
  foodContactSurface: z.boolean().optional(),
  safetyComponent: z.boolean().optional(),
  category: BomCategorySchema.default('other'),
  notes: z.string().optional()
});
export type BomRow = z.infer<typeof BomRowSchema>;

export const NormalizedBomReportSchema = z.object({
  totalItems: z.number().int().nonnegative(),
  rows: z.array(BomRowSchema),
  detectedMaxVoltageAcV: z.number().nonnegative(),
  detectedMaxVoltageDcV: z.number().nonnegative(),
  detectedMaxPressureBar: z.number().nonnegative(),
  detectedMaxTemperatureC: z.number(),
  detectedMinTemperatureC: z.number(),
  detectedMovingParts: z.boolean(),
  detectedRadioModule: z.boolean(),
  detectedFoodContact: z.boolean(),
  detectedSafetyComponents: z.array(z.string()),
  detectedFoodContactMaterials: z.array(z.string()),
  warnings: z.array(z.string())
});
export type NormalizedBomReport = z.infer<typeof NormalizedBomReportSchema>;

export const Iso13849InputSchema = z.object({
  severity: z.enum(['S1', 'S2']).default('S2'),
  frequency: z.enum(['F1', 'F2']).default('F2'),
  possibility: z.enum(['P1', 'P2']).default('P1'),
  safetyFunctionName: z.string().default('Acil Durdurma ve Hareketli Koruyucu Kilidi / E-Stop & Guard Interlock')
});
export type Iso13849Input = z.infer<typeof Iso13849InputSchema>;

export const HaccpStepInputSchema = z.object({
  stepId: z.string().min(1),
  processStep: z.string().min(1),
  hazardType: z.enum(['biological', 'chemical', 'physical', 'allergen']),
  hazardDescription: z.string().min(1),
  severity1to5: z.number().int().min(1).max(5),
  likelihood1to5: z.number().int().min(1).max(5),
  q1ControlMeasureExists: z.boolean(),
  q2EliminatesOrReducesToAcceptable: z.boolean(),
  q3CouldExceedAcceptableLevel: z.boolean(),
  q4SubsequentStepEliminates: z.boolean(),
  targetTempC: z.number().optional(),
  holdingTimeSec: z.number().nonnegative().optional(),
  criticalLimitText: z.string().min(1),
  monitoringMethod: z.string().min(1),
  correctiveAction: z.string().min(1)
});
export type HaccpStepInput = z.infer<typeof HaccpStepInputSchema>;

export const Iso9001ChecklistInputSchema = z.object({
  hasClimateChangeAssessment: z.boolean().default(false),
  hasQualityCultureProgram: z.boolean().default(false),
  hasDigitalTraceabilityMatrix: z.boolean().default(false),
  hasCalibrationRecords: z.boolean().default(false),
  hasInternalAuditSchedule: z.boolean().default(false),
  hasManagementReviewInputs: z.boolean().default(false),
  hasSupplierEvaluation: z.boolean().default(false),
  hasDesignVerificationPlan: z.boolean().default(false),
  hasRiskOpportunityRegister: z.boolean().default(false),
  hasNonconformityCapaLog: z.boolean().default(false)
});
export type Iso9001ChecklistInput = z.infer<typeof Iso9001ChecklistInputSchema>;

export const ProductParameterVectorSchema = z.object({
  productName: z.string().min(2).max(160),
  modelCode: z.string().min(1).max(80),
  serialPrefix: z.string().max(40).default('SN-2026'),
  manufacturerName: z.string().min(2).max(160),
  manufacturerVkn: z
    .string()
    .regex(/^(?:\d{10}|[A-Z]{2}[A-Z0-9]{7,13})$/, 'Geçerli 10 haneli GİB VKN veya AB VAT numarası girin.'),
  manufacturerAddress: z.string().min(5).max(300),
  authorizedRepresentative: z.string().max(160).optional(),
  marketDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  machineSubCategory: MachineSubCategorySchema.optional(),
  machineSubType: MachineSubTypeSchema.optional(),
  hasMovingParts: z.boolean().default(false),
  isHighRiskAnnexI: z.boolean().default(false),
  isPartlyCompletedMachinery: z.boolean().default(false),
  voltageAc: z.number().min(0).max(50000).default(0),
  voltageDc: z.number().min(0).max(50000).default(0),
  frequencyHz: z.number().min(0).max(1000).default(50),
  powerKw: z.number().min(0).max(10000).default(0),
  ipRating: z.string().default('IP54'),
  hasElectronicControl: z.boolean().default(false),
  hasRadioModule: z.boolean().default(false),
  radioProtocols: z.array(z.string().max(40)).max(20).default([]),
  hasSoftwareOrFirmware: z.boolean().default(false),
  isLargeScaleStationaryIndustrialTool: z.boolean().default(false),
  maxPressureBar: z.number().min(0).max(2000).default(0),
  vesselVolumeL: z.number().min(0).max(100000).default(0),
  fluidGroup: FluidGroupSchema.default('group2_liquid'),
  atexZone: AtexZoneSchema.default('none'),
  foodContact: z.boolean().default(false),
  isFoodProcessFacility: z.boolean().default(false),
  foodContactMaterials: z.array(z.string().max(80)).max(30).default([]),
  processTempC: z.number().min(-80).max(600).default(20),
  hygieneZone: HygieneZoneSchema.default('non_food_zone'),
  isoScope: z.boolean().default(true),
  iso13849Input: Iso13849InputSchema.default({
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Acil Durdurma ve Hareketli Koruyucu Kilidi / E-Stop & Guard Interlock'
  }),
  haccpSteps: z.array(HaccpStepInputSchema).max(100).default([]),
  iso9001Checklist: Iso9001ChecklistInputSchema.default({
    hasClimateChangeAssessment: false,
    hasQualityCultureProgram: false,
    hasDigitalTraceabilityMatrix: false,
    hasCalibrationRecords: false,
    hasInternalAuditSchedule: false,
    hasManagementReviewInputs: false,
    hasSupplierEvaluation: false,
    hasDesignVerificationPlan: false,
    hasRiskOpportunityRegister: false,
    hasNonconformityCapaLog: false
  }),
  bomRows: z.array(BomRowSchema).max(1000).default([]),
  outputLanguage: OutputLanguageSchema.default('bilingual'),
  brandLogoBase64: z.string().max(700_000).optional(),
  // V4.1 Self-evolving AI / ML safety software under (EU) 2023/1230 Annex I Part A
  hasAdaptiveAI: z.boolean().optional(),
  // V4.0 Phase 2 Optional Multi-Standard & Regional Scopes (backward-compatible)
  iso14001Scope: z.boolean().optional(),
  iso45001Scope: z.boolean().optional(),
  iso27001Scope: z.boolean().optional(),
  iso13485Scope: z.boolean().optional(),
  iso50001Scope: z.boolean().optional(),
  isConstructionProduct: z.boolean().optional(),
  isMedicalDevice: z.boolean().optional(),
  isPpeProduct: z.boolean().optional(),
  isToyProduct: z.boolean().optional(),
  fssc22000Scope: z.boolean().optional(),
  brcgsScope: z.boolean().optional(),
  ifsFoodScope: z.boolean().optional(),
  sqfGlobalGapScope: z.boolean().optional(),
  halalKosherScope: z.boolean().optional(),
  automotiveIatfScope: z.boolean().optional(),
  aerospaceAs9100Scope: z.boolean().optional(),
  chemicalReachKkdiskScope: z.boolean().optional(),
  usFda21CfrScope: z.boolean().optional(),
  ukcaMarketScope: z.boolean().optional()
});
export type ProductParameterVector = z.infer<typeof ProductParameterVectorSchema>;
export const ProductIntakeSchema = ProductParameterVectorSchema;
export type ProductIntake = ProductParameterVector;

export const AstFieldSchema = z.enum([
  'hasMovingParts',
  'isHighRiskAnnexI',
  'isPartlyCompletedMachinery',
  'voltageAc',
  'voltageDc',
  'powerKw',
  'hasElectronicControl',
  'hasRadioModule',
  'hasSoftwareOrFirmware',
  'hasAdaptiveAI',
  'isLargeScaleStationaryIndustrialTool',
  'maxPressureBar',
  'vesselVolumeL',
  'fluidGroup',
  'atexZone',
  'foodContact',
  'isFoodProcessFacility',
  'processTempC',
  'isoScope',
  'marketDate',
  'machineSubCategory',
  'machineSubType',
  'pedProductBarL',
  'iso14001Scope',
  'iso45001Scope',
  'iso27001Scope',
  'iso13485Scope',
  'iso50001Scope',
  'isConstructionProduct',
  'isMedicalDevice',
  'isPpeProduct',
  'isToyProduct',
  'fssc22000Scope',
  'brcgsScope',
  'ifsFoodScope',
  'sqfGlobalGapScope',
  'halalKosherScope',
  'automotiveIatfScope',
  'aerospaceAs9100Scope',
  'chemicalReachKkdiskScope',
  'usFda21CfrScope',
  'ukcaMarketScope'
]);
export type AstField = z.infer<typeof AstFieldSchema>;

export type AstExpr =
  | { op: 'eq'; field: AstField; value: string | number | boolean }
  | { op: 'neq'; field: AstField; value: string | number | boolean }
  | { op: 'gte'; field: AstField; value: string | number }
  | { op: 'gt'; field: AstField; value: string | number }
  | { op: 'lte'; field: AstField; value: string | number }
  | { op: 'lt'; field: AstField; value: string | number }
  | { op: 'and'; args: AstExpr[] }
  | { op: 'or'; args: AstExpr[] }
  | { op: 'not'; arg: AstExpr };

export const EvidenceLockPrefixSchema = z.enum([
  'TEST_RAPORU_GEREKLİ',
  'KANIT_GEREKLİ',
  'SERTİFİKA_GEREKLİ',
  'ONAY_GEREKLİ',
  'ONAYLANMIŞ_KURULUŞ_ZORUNLU'
]);
export type EvidenceLockPrefix = z.infer<typeof EvidenceLockPrefixSchema>;

export const RuleDomainSchema = z.enum([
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
]);
export type RuleDomain = z.infer<typeof RuleDomainSchema>;

export interface RuleNode {
  id: string;
  domain: RuleDomain;
  normativeCode: string;
  clauseCode: string;
  titleTr: string;
  titleEn: string;
  structuralHeadingTr: string;
  structuralHeadingEn: string;
  requiredInputParams: AstField[];
  mathThresholdSummary: string;
  predicate: AstExpr;
  evidenceLockPrefix?: EvidenceLockPrefix;
  evidenceLockPromptTr?: string;
  evidenceLockPromptEn?: string;
  severity: 'critical' | 'major' | 'info';
  effectiveFrom?: string;
  supersededBy?: string;
}

export interface RulePack {
  packId: string;
  version: string;
  publishedAt: string;
  ruleCount: number;
  sha256: string;
  rules: RuleNode[];
}

export interface DirectiveDecision {
  code: string;
  nameTr: string;
  nameEn: string;
  legalBasis: string;
  status: 'active_in_doc' | 'excluded_by_mutual_exclusion' | 'not_applicable';
  reasonTr: string;
  reasonEn: string;
}

export interface EvidenceLock {
  lockId: string;
  ruleId: string;
  prefix: EvidenceLockPrefix;
  normativeCode: string;
  clauseCode: string;
  promptTr: string;
  promptEn: string;
  status: 'locked' | 'unlocked';
  reportReference?: string;
  accreditedLab?: string;
  issuedDate?: string;
  verifiedByEngineer?: string;
}

export interface Iso12100HazardRow {
  hazardId: string;
  source: string;
  hazardGroupTr: string;
  hazardGroupEn: string;
  initialSeverity: number;
  initialProbability: number;
  initialRiskScore: number;
  initialRiskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  step1InherentlySafeTr: string;
  step1InherentlySafeEn: string;
  step2SafeguardingTr: string;
  step2SafeguardingEn: string;
  step3InformationForUseTr: string;
  step3InformationForUseEn: string;
  residualRiskScore: number;
  residualRiskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  normativeRef: string;
}

export interface Iso13849Result {
  safetyFunctionName: string;
  severity: 'S1' | 'S2';
  frequency: 'F1' | 'F2';
  possibility: 'P1' | 'P2';
  requiredPlr: 'a' | 'b' | 'c' | 'd' | 'e';
  recommendedCategory: 'B' | '1' | '2' | '3' | '4';
  minMttfdYears: number;
  minDcAvgPercent: number;
  rationaleTr: string;
  rationaleEn: string;
}

export interface HaccpEvaluatedStep {
  stepId: string;
  processStep: string;
  hazardType: 'biological' | 'chemical' | 'physical' | 'allergen';
  hazardDescription: string;
  riskScore: number;
  classification: 'CCP' | 'OPRP' | 'PRP';
  decisionPath: string;
  criticalLimitText: string;
  monitoringMethod: string;
  correctiveAction: string;
  verificationRecordLock: string;
}

export interface HaccpPlanResult {
  applicable: boolean;
  hygieneZoneClassification: HygieneZone;
  surfaceRoughnessRequirementRaUm: number;
  materialRequirement: string;
  evaluatedSteps: HaccpEvaluatedStep[];
  ccpCount: number;
  oprpCount: number;
  prpCount: number;
}

export interface Iso9001ClauseGap {
  clause: string;
  titleTr: string;
  titleEn: string;
  is2026NewOrRevised: boolean;
  status: 'compliant' | 'gap_detected';
  actionTr: string;
  actionEn: string;
  requiredEvidenceLock?: string;
}

export interface Iso9001GapResult {
  applicable: boolean;
  readinessPercent: number;
  totalClausesEvaluated: number;
  gapCount: number;
  transitionDeadline: '2029-09-30';
  clauses: Iso9001ClauseGap[];
}

export interface PedClassificationResult {
  applicable: boolean;
  psBar: number;
  volumeL: number;
  psTimesV: number;
  category: 'NONE' | 'SEP' | 'CAT_I' | 'CAT_II' | 'CAT_III' | 'CAT_IV';
  notifiedBodyRequired: boolean;
  rationaleTr: string;
  rationaleEn: string;
}

export interface DagCompilationResult {
  inputSha256: string;
  rulePackVersion: string;
  rulePackSha256: string;
  docDirectives: DirectiveDecision[];
  excludedDirectives: DirectiveDecision[];
  technicalFileStandards: string[];
  triggeredRules: RuleNode[];
  evidenceLocks: EvidenceLock[];
  iso12100Matrix: Iso12100HazardRow[];
  iso13849: Iso13849Result;
  haccpPlan: HaccpPlanResult;
  iso9001Gaps: Iso9001GapResult;
  pedClassification: PedClassificationResult;
  notifiedBodyMandatory: boolean;
}

export interface DocumentSectionIR {
  sectionId: string;
  headingTr: string;
  headingEn: string;
  paragraphsTr: string[];
  paragraphsEn: string[];
  table?: {
    headersTr: string[];
    headersEn: string[];
    rows: Array<{ tr: string[]; en: string[] }>;
  };
}

export interface DocumentIR {
  draftVersion: string;
  compiledAtUtc: string;
  outputLanguage: OutputLanguage;
  productName: string;
  modelCode: string;
  manufacturerName: string;
  manufacturerVkn: string;
  brandLogoBase64?: string;
  inputPayloadSha256: string;
  rulePackSha256: string;
  watermarkTextTr: string;
  watermarkTextEn: string;
  legalDisclaimerTr: string;
  legalDisclaimerEn: string;
  unresolvedLockCount: number;
  sections: DocumentSectionIR[];
}

export interface SupersededStandardEntry {
  obsoleteCode: string;
  titleTr: string;
  replacementCode: string;
  withdrawalDate: string;
  reasonTr: string;
  reasonEn: string;
  severity: 'critical' | 'major';
}

export interface GapScanFinding {
  findingId: string;
  category: 'superseded_standard' | 'mutual_exclusion_violation' | 'iso_9001_2026_gap' | 'machinery_2027_transition' | 'missing_evidence';
  severity: 'critical' | 'major' | 'warning';
  detectedToken: string;
  replacementOrFixTr: string;
  replacementOrFixEn: string;
  legalReference: string;
}

export interface GapScanReport {
  scannedAtUtc: string;
  sourceFileName: string;
  extractedChars: number;
  complianceHealthScore: number;
  criticalCount: number;
  majorCount: number;
  warningCount: number;
  findings: GapScanFinding[];
  recommendedTier: 'single_credit_49' | 'consultant_pro_79' | 'factory_249';
}

export interface AuditLedgerEntry {
  sequenceId: number;
  tenantId: string;
  compiledDraftId: string;
  signerTaxId: string;
  clickwrapVersion: string;
  signerIp: string;
  inputPayloadSha256: string;
  rulePackSha256: string;
  docxSha256: string;
  pdfSha256: string;
  prevLedgerHash: string;
  ledgerRecordHash: string;
  recordedAt: string;
}
