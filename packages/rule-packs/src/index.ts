import { C_TYPE_HAZARD_MATRIX_SPECS, C_TYPE_MACHINERY_RULES } from './c-type-machinery.rules.js';
import { CE_EXTENDED_RULES } from './ce-extended.rules.js';
import { buildGlobalCoverageCatalog, type CertificationFamilyCoverage } from './coverageCatalog.js';
import { ELECTRICAL_RULES } from './electrical.rules.js';
import { GFSI_FOOD_RULES } from './gfsi-food.rules.js';
import { HACCP_FOOD_RULES } from './haccp-food.rules.js';
import { ISO9001_2026_RULES } from './iso9001-2026.rules.js';
import { ISO_IMS_RULES } from './iso-ims.rules.js';
import { MACHINERY_RULES } from './machinery.rules.js';
import {
  computeOjeuRulePackDiff,
  DEFAULT_OJEU_WATCH_SNAPSHOT,
  type OjeuChangeType,
  type OjeuDiffCandidate,
  type OjeuDiffReport,
  type OjeuStandardEntry
} from './ojeuSnapshot.js';
import { PRESSURE_ATEX_RULES } from './pressure-atex.rules.js';
import { RADIO_CYBER_RULES } from './radio-cyber.rules.js';
import { SECTORAL_GLOBAL_RULES } from './sectoral-global.rules.js';
import { canonicalJsonStringify, sha256Hex } from './sha256.js';
import { SUPERSEDED_STANDARDS_REGISTRY } from './superseded.registry.js';
import type { RuleNode, RulePack } from './types.js';

export * from './types.js';
export type {
  CertificationFamilyCoverage,
  OjeuChangeType,
  OjeuDiffCandidate,
  OjeuDiffReport,
  OjeuStandardEntry
};
export {
  MACHINERY_RULES,
  C_TYPE_MACHINERY_RULES,
  C_TYPE_HAZARD_MATRIX_SPECS,
  ELECTRICAL_RULES,
  RADIO_CYBER_RULES,
  PRESSURE_ATEX_RULES,
  HACCP_FOOD_RULES,
  ISO9001_2026_RULES,
  ISO_IMS_RULES,
  CE_EXTENDED_RULES,
  GFSI_FOOD_RULES,
  SECTORAL_GLOBAL_RULES,
  SUPERSEDED_STANDARDS_REGISTRY,
  DEFAULT_OJEU_WATCH_SNAPSHOT,
  computeOjeuRulePackDiff,
  buildGlobalCoverageCatalog,
  sha256Hex,
  canonicalJsonStringify
};

export const ALL_RULES: RuleNode[] = [
  ...MACHINERY_RULES,
  ...C_TYPE_MACHINERY_RULES,
  ...ELECTRICAL_RULES,
  ...RADIO_CYBER_RULES,
  ...PRESSURE_ATEX_RULES,
  ...HACCP_FOOD_RULES,
  ...ISO9001_2026_RULES,
  ...ISO_IMS_RULES,
  ...CE_EXTENDED_RULES,
  ...GFSI_FOOD_RULES,
  ...SECTORAL_GLOBAL_RULES
];

const RULE_PACK_CANONICAL_JSON = canonicalJsonStringify(ALL_RULES);
const RULE_PACK_SHA256 = sha256Hex(RULE_PACK_CANONICAL_JSON);

export const RULE_PACK_V2026_11: RulePack = {
  packId: 'isohaccp-eu-tr-compliance-2026-11',
  version: '2026.11.9-v6.0',
  publishedAt: '2026-11-26T00:00:00Z',
  ruleCount: ALL_RULES.length,
  sha256: RULE_PACK_SHA256,
  rules: ALL_RULES
};

export const GLOBAL_CERTIFICATION_COVERAGE_CATALOG: CertificationFamilyCoverage[] =
  buildGlobalCoverageCatalog(ALL_RULES);
