import type { Iso13849Input, Iso13849Result } from '../schemas.js';

interface PlrMapping {
  requiredPlr: 'a' | 'b' | 'c' | 'd' | 'e';
  recommendedCategory: 'B' | '1' | '2' | '3' | '4';
  minMttfdYears: number;
  minDcAvgPercent: number;
}

const ISO_13849_RISK_GRAPH: Record<string, PlrMapping> = {
  'S1-F1-P1': { requiredPlr: 'a', recommendedCategory: 'B', minMttfdYears: 3, minDcAvgPercent: 0 },
  'S1-F1-P2': { requiredPlr: 'b', recommendedCategory: 'B', minMttfdYears: 10, minDcAvgPercent: 0 },
  'S1-F2-P1': { requiredPlr: 'b', recommendedCategory: '1', minMttfdYears: 30, minDcAvgPercent: 0 },
  'S1-F2-P2': { requiredPlr: 'c', recommendedCategory: '1', minMttfdYears: 30, minDcAvgPercent: 0 },
  'S2-F1-P1': { requiredPlr: 'c', recommendedCategory: '2', minMttfdYears: 10, minDcAvgPercent: 60 },
  'S2-F1-P2': { requiredPlr: 'd', recommendedCategory: '3', minMttfdYears: 10, minDcAvgPercent: 90 },
  'S2-F2-P1': { requiredPlr: 'd', recommendedCategory: '3', minMttfdYears: 10, minDcAvgPercent: 90 },
  'S2-F2-P2': { requiredPlr: 'e', recommendedCategory: '4', minMttfdYears: 30, minDcAvgPercent: 99 }
};

/**
 * Computes required Performance Level (PLr), designated architecture Category,
 * minimum MTTFd (years), and minimum Diagnostic Coverage (DCavg %) using the
 * EN ISO 13849-1 Annex A risk graph.
 */
export function calculateIso13849(
  input: Iso13849Input,
  hasMovingParts: boolean
): Iso13849Result {
  const key = `${input.severity}-${input.frequency}-${input.possibility}`;
  const mapping = ISO_13849_RISK_GRAPH[key] ?? ISO_13849_RISK_GRAPH['S2-F2-P1'];

  const scopeNoteTr = hasMovingParts
    ? 'Makine hareketli aksamı aktif olduğundan emniyet fonksiyonu zorunludur.'
    : 'Hareketli makine aksamı pasif; yardımcı/proses emniyet kilidi referansı olarak hesaplanmıştır.';
  const scopeNoteEn = hasMovingParts
    ? 'Moving machinery parts are active; safety-related control function is mandatory.'
    : 'No moving machinery parts declared; computed as auxiliary/process interlock baseline.';

  return {
    safetyFunctionName: input.safetyFunctionName,
    severity: input.severity,
    frequency: input.frequency,
    possibility: input.possibility,
    requiredPlr: mapping.requiredPlr,
    recommendedCategory: mapping.recommendedCategory,
    minMttfdYears: mapping.minMttfdYears,
    minDcAvgPercent: mapping.minDcAvgPercent,
    rationaleTr: `EN ISO 13849-1 Ek A risk grafiği (${input.severity} + ${input.frequency} + ${input.possibility}) sonucuna göre gerekli performans düzeyi PLr='${mapping.requiredPlr}', önerilen mimari Kategori ${mapping.recommendedCategory}, minimum kanal MTTFd ≥ ${mapping.minMttfdYears} yıl ve minimum ortalama tanısal kapsam DCavg ≥ %${mapping.minDcAvgPercent} olarak belirlenmiştir. ${scopeNoteTr}`,
    rationaleEn: `Per EN ISO 13849-1 Annex A risk graph (${input.severity} + ${input.frequency} + ${input.possibility}), required Performance Level is PLr='${mapping.requiredPlr}', recommended designated architecture is Category ${mapping.recommendedCategory} with minimum channel MTTFd ≥ ${mapping.minMttfdYears} years and minimum DCavg ≥ ${mapping.minDcAvgPercent}%. ${scopeNoteEn}`
  };
}
