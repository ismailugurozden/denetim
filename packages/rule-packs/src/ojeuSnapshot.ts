import { canonicalJsonStringify, sha256Hex } from './sha256.js';
import type { RuleNode, SupersededStandardEntry } from './types.js';

export type OjeuChangeType =
  | 'new_harmonised_edition'
  | 'cessation_date_set'
  | 'regulation_citation_added';

export interface OjeuStandardEntry {
  standardCode: string;
  previousCode: string;
  changeType: OjeuChangeType;
  ojReference: string;
  effectiveDate: string;
  cessationDate?: string | null;
  directiveContext: string;
  summaryTr: string;
  summaryEn: string;
}

export interface OjeuDiffCandidate {
  diffKey: string;
  standardCode: string;
  previousCode: string;
  changeType: OjeuChangeType;
  ojReference: string;
  effectiveDate: string;
  cessationDate: string | null;
  affectedRuleIds: string[];
  summaryTr: string;
  summaryEn: string;
}

export interface OjeuDiffReport {
  scannedAtUtc: string;
  currentVersion: string;
  checkedStandardsCount: number;
  candidates: OjeuDiffCandidate[];
}

/**
 * Deterministic OJEU Harmonised Standards Watch Feed (2026–2027 transition cycle).
 * Designed for reproducible offline diff scanning without external network dependency;
 * Staff can also inject updated OJEU JSON feeds into the scan endpoint.
 */
export const DEFAULT_OJEU_WATCH_SNAPSHOT: OjeuStandardEntry[] = [
  {
    standardCode: 'EN ISO 13850:2025',
    previousCode: 'EN ISO 13850:2015',
    changeType: 'new_harmonised_edition',
    ojReference: 'OJ L, 2026/0842 (2026-10-14)',
    effectiveDate: '2026-10-14',
    cessationDate: '2027-04-30',
    directiveContext: '2006/42/EC -> (EU) 2023/1230',
    summaryTr:
      'Acil durdurma donanımı için EN ISO 13850:2025 baskısı AB Resmi Gazetesinde (OJEU) yayımlandı; aktif/inaktif aydınlatmalı E-Stop gereksinimleri güncellendi.',
    summaryEn:
      'EN ISO 13850:2025 emergency stop edition cited in OJEU updating illuminated actuator/inactive stop rules.'
  },
  {
    standardCode: 'EN IEC 60204-1:2018+A1:2025',
    previousCode: 'EN 60204-1:2018',
    changeType: 'new_harmonised_edition',
    ojReference: 'OJ L, 2026/0915 (2026-11-02)',
    effectiveDate: '2026-11-02',
    cessationDate: '2027-06-30',
    directiveContext: '(EU) 2023/1230 & 2014/35/EU',
    summaryTr:
      'Makinelerin elektrik donanımı standardı EN 60204-1 için A1:2025 değişikliği (VFD kaçak akım ve kilitleme devreleri) harmonizasyon listesine eklendi.',
    summaryEn:
      'Amendment A1:2025 to EN 60204-1:2018 published in OJEU updating VFD RCD compatibility and control isolation.'
  },
  {
    standardCode: 'EN 415-1:2024',
    previousCode: 'EN 415-1:2014',
    changeType: 'regulation_citation_added',
    ojReference: 'OJ L, 2026/0780 (2026-09-28)',
    effectiveDate: '2027-01-20',
    cessationDate: '2027-01-20',
    directiveContext: '(EU) 2023/1230 Packaging C-Type',
    summaryTr:
      'Ambalaj makineleri terminoloji ve genel güvenlik standardı EN 415-1:2024, (AB) 2023/1230 Makine Tüzüğü altına taşındı.',
    summaryEn:
      'EN 415-1:2024 packaging machinery safety cited under Machinery Regulation (EU) 2023/1230.'
  },
  {
    standardCode: 'EN ISO 14119:2025',
    previousCode: 'EN ISO 14119:2013',
    changeType: 'cessation_date_set',
    ojReference: 'OJ L, 2026/0612 (2026-08-19)',
    effectiveDate: '2026-08-19',
    cessationDate: '2026-12-31',
    directiveContext: '2006/42/EC / (EU) 2023/1230 Interlocks',
    summaryTr:
      'EN ISO 14119:2013 baskısı için uygunluk varsayımı bitiş tarihi (DoC) 31.12.2026 olarak kesinleşti; Tip 5 anahtar transfer ve fault-masking içeren 2025 sürümü zorunlu hale geliyor.',
    summaryEn:
      'Presumption of conformity cessation date confirmed for EN ISO 14119:2013; transition to 2025 edition required.'
  }
];

function extractFamilyPrefix(code: string): string {
  const cleaned = code.trim().toUpperCase();
  const colonIdx = cleaned.indexOf(':');
  const beforeYear = colonIdx > 0 ? cleaned.slice(0, colonIdx) : cleaned;
  return beforeYear.replace(/\s+\(C-TYPE.*\)/i, '').trim();
}

export function computeOjeuRulePackDiff(
  rules: RuleNode[],
  supersededRegistry: SupersededStandardEntry[],
  ojeuEntries: OjeuStandardEntry[],
  currentVersion: string
): OjeuDiffReport {
  const candidates: OjeuDiffCandidate[] = [];

  for (const entry of ojeuEntries) {
    const newCodeUpper = entry.standardCode.trim().toUpperCase();
    const prevCodeUpper = entry.previousCode.trim().toUpperCase();
    const familyPrefix = extractFamilyPrefix(entry.previousCode);

    const alreadyActiveInSuperseded = supersededRegistry.some(
      (s) =>
        s.replacementCode.toUpperCase() === newCodeUpper &&
        entry.changeType === 'cessation_date_set' &&
        rules.some((r) => r.normativeCode.toUpperCase().includes(newCodeUpper))
    );

    const matchedRuleIds = rules
      .filter((r) => {
        const hay = `${r.normativeCode} ${r.clauseCode} ${r.titleEn}`.toUpperCase();
        if (hay.includes(prevCodeUpper)) return true;
        if (familyPrefix.length >= 5 && hay.includes(familyPrefix)) return true;
        return false;
      })
      .map((r) => r.id);

    // Emit diff when rules either still cite previousCode / family edition without exact newCode,
    // or when cessation notice affects tracked rules.
    const exactNewPresentOnAllMatched =
      matchedRuleIds.length > 0 &&
      matchedRuleIds.every((id) => {
        const rule = rules.find((r) => r.id === id);
        return rule ? rule.normativeCode.toUpperCase().includes(newCodeUpper) : false;
      });

    if (exactNewPresentOnAllMatched && alreadyActiveInSuperseded && entry.changeType !== 'new_harmonised_edition') {
      continue;
    }

    const diffKey = sha256Hex(
      canonicalJsonStringify({
        standardCode: entry.standardCode,
        previousCode: entry.previousCode,
        changeType: entry.changeType,
        ojReference: entry.ojReference,
        effectiveDate: entry.effectiveDate
      })
    );

    candidates.push({
      diffKey,
      standardCode: entry.standardCode,
      previousCode: entry.previousCode,
      changeType: entry.changeType,
      ojReference: entry.ojReference,
      effectiveDate: entry.effectiveDate,
      cessationDate: entry.cessationDate ?? null,
      affectedRuleIds: matchedRuleIds,
      summaryTr: entry.summaryTr,
      summaryEn: entry.summaryEn
    });
  }

  return {
    scannedAtUtc: new Date().toISOString(),
    currentVersion,
    checkedStandardsCount: ojeuEntries.length,
    candidates
  };
}
