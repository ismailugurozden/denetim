import path from 'node:path';
import mammoth from 'mammoth';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type {
  GapScanFinding,
  GapScanReport,
  SupersededStandardEntry
} from '@isohaccp/compiler-core';
import { SUPERSEDED_STANDARDS_REGISTRY } from '@isohaccp/rule-packs';

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json']);
const TEXT_MIME_TYPES = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json'
]);

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Case-insensitive token/code matcher that allows flexible whitespace
 * while enforcing alphanumeric token boundaries around the standard/directive code.
 */
function containsCodeToken(text: string, token: string): boolean {
  const escaped = escapeRegex(token.trim()).replace(/\s+/g, '\\s+');
  const pattern = new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`, 'i');
  return pattern.test(text);
}

function matchesAnyPattern(text: string, patterns: RegExp[]): boolean {
  return patterns.some((re) => re.test(text));
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    isEvalSupported: false,
    verbosity: 0
  });

  const pdfDoc = await loadingTask.promise;
  try {
    const pages: string[] = [];
    for (let pageIndex = 1; pageIndex <= pdfDoc.numPages; pageIndex++) {
      const page = await pdfDoc.getPage(pageIndex);
      const textContent = await page.getTextContent();
      const pageStrings: string[] = [];

      for (const item of textContent.items) {
        if (typeof item === 'object' && item !== null && 'str' in item) {
          const strVal = (item as { str?: unknown }).str;
          if (typeof strVal === 'string' && strVal.length > 0) {
            pageStrings.push(strVal);
          }
        }
      }

      pages.push(pageStrings.join(' '));
    }
    return pages.join('\n');
  } finally {
    await pdfDoc.destroy();
  }
}

async function extractRawText(
  buffer: Buffer,
  fileName: string,
  mimeType?: string
): Promise<string> {
  const ext = path.extname(fileName).toLowerCase();
  const normalizedMime = mimeType?.toLowerCase().split(';')[0]?.trim();

  if (ext === '.docx' || normalizedMime === DOCX_MIME) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value ?? '';
  }

  if (ext === '.pdf' || normalizedMime === 'application/pdf') {
    return extractPdfText(buffer);
  }

  if (
    TEXT_EXTENSIONS.has(ext) ||
    (normalizedMime !== undefined &&
      (TEXT_MIME_TYPES.has(normalizedMime) || normalizedMime.startsWith('text/')))
  ) {
    return buffer.toString('utf8');
  }

  throw new Error(
    `Unsupported document format for gap scanning: fileName="${fileName}", mimeType="${mimeType ?? 'unknown'}". Supported formats: .docx, .pdf, .txt, .md, .csv, .json.`
  );
}

function calculateHealthScore(findings: GapScanFinding[]): {
  score: number;
  criticalCount: number;
  majorCount: number;
  warningCount: number;
  recommendedTier: GapScanReport['recommendedTier'];
} {
  let criticalCount = 0;
  let majorCount = 0;
  let warningCount = 0;

  for (const f of findings) {
    if (f.severity === 'critical') criticalCount++;
    else if (f.severity === 'major') majorCount++;
    else warningCount++;
  }

  const rawScore = 100 - criticalCount * 20 - majorCount * 10 - warningCount * 5;
  const score = Math.max(0, Math.min(100, rawScore));

  let recommendedTier: GapScanReport['recommendedTier'];
  if (criticalCount >= 2 || score < 45) {
    recommendedTier = 'factory_249';
  } else if (criticalCount >= 1 || majorCount >= 2 || score < 75) {
    recommendedTier = 'consultant_pro_79';
  } else {
    recommendedTier = 'single_credit_49';
  }

  return {
    score,
    criticalCount,
    majorCount,
    warningCount,
    recommendedTier
  };
}

/**
 * Extracts text from uploaded `.docx`, `.pdf`, or plain-text compliance documents
 * and performs deterministic PLG gap scanning against SUPERSEDED_STANDARDS_REGISTRY,
 * EU mutual exclusion rules, 2027 Machinery Regulation transition, ISO 9001:2026 pillars,
 * and mandatory EN ISO 13849-1 / HACCP CCP evidence locks.
 */
export async function analyzeUploadedDocument(
  buffer: Buffer,
  fileName: string,
  mimeType?: string,
  scannedAtUtc: string = new Date().toISOString()
): Promise<GapScanReport> {
  const rawText = await extractRawText(buffer, fileName, mimeType);
  const extractedChars = rawText.length;
  const text = rawText.replace(/\s+/g, ' ').trim();

  const findings: GapScanFinding[] = [];
  const seenKeys = new Set<string>();

  const pushFinding = (finding: Omit<GapScanFinding, 'findingId'>): void => {
    const dedupKey = `${finding.category}::${finding.detectedToken.toUpperCase()}`;
    if (seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);
    findings.push({
      findingId: `GAP-${String(findings.length + 1).padStart(3, '0')}`,
      ...finding
    });
  };

  // 1. Scan against SUPERSEDED_STANDARDS_REGISTRY
  const registry: readonly SupersededStandardEntry[] = SUPERSEDED_STANDARDS_REGISTRY;
  for (const entry of registry) {
    if (containsCodeToken(text, entry.obsoleteCode)) {
      pushFinding({
        category: 'superseded_standard',
        severity: entry.severity,
        detectedToken: entry.obsoleteCode,
        replacementOrFixTr: `Yürürlükten kaldırılan "${entry.obsoleteCode}" (${entry.titleTr}) yerine "${entry.replacementCode}" standardına güncelleyin (geri çekilme: ${entry.withdrawalDate}). ${entry.reasonTr}`,
        replacementOrFixEn: `Replace withdrawn "${entry.obsoleteCode}" with "${entry.replacementCode}" (withdrawn: ${entry.withdrawalDate}). ${entry.reasonEn}`,
        legalReference: `${entry.replacementCode} (Supersedes ${entry.obsoleteCode})`
      });
    }
  }

  // 2. Mutual Exclusion Violation: Machinery (2006/42/EC or 2023/1230) + LVD (2014/35/EU or LVD)
  const hasMachinery = matchesAnyPattern(text, [
    /\b2006\/42\/(?:EC|AT)\b/i,
    /\b2023\/1230\b/i,
    /\bMachinery\s+(?:Directive|Regulation)\b/i,
    /\bMakine\s+(?:Emniyeti|Yönetmeliği|Tüzüğü)\b/i
  ]);
  const has2006Machinery = /\b2006\/42\/(?:EC|AT)\b/i.test(text);
  const has2023Machinery = /\b2023\/1230\b/i.test(text);

  const hasLvd = matchesAnyPattern(text, [
    /\b2014\/35\/(?:EU|AB)\b/i,
    /\b2006\/95\/EC\b/i,
    /\bLVD\b/,
    /\bLow\s+Voltage\s+Directive\b/i,
    /\bAlçak\s+Gerilim\s+Yönetmeliği\b/i
  ]);

  const hasEmc = matchesAnyPattern(text, [
    /\b2014\/30\/(?:EU|AB)\b/i,
    /\b2004\/108\/EC\b/i,
    /\bEMC\b/,
    /\bElectromagnetic\s+Compatibility\b/i,
    /\bElektromanyetik\s+Uyumluluk\b/i
  ]);

  const hasRed = matchesAnyPattern(text, [
    /\b2014\/53\/(?:EU|AB)\b/i,
    /\bRED\b/,
    /\bRadio\s+Equipment\s+Directive\b/i,
    /\bTelsiz\s+Ekipmanları\s+Yönetmeliği\b/i
  ]);

  if (hasMachinery && hasLvd) {
    pushFinding({
      category: 'mutual_exclusion_violation',
      severity: 'critical',
      detectedToken: 'Machinery + 2014/35/EU (LVD)',
      replacementOrFixTr:
        'AB Uygunluk Beyanı (DoC) üzerinde Makine mevzuatı (2006/42/EC veya (EU) 2023/1230) ile LVD (2014/35/EU) aynı anda beyan edilemez. Elektriksel güvenlik hedefleri Makine Ek I §1.5.1 kapsamındadır; LVD DoC listesinden çıkarılmalıdır.',
      replacementOrFixEn:
        'EU DoC must NOT declare LVD (2014/35/EU) alongside Machinery (2006/42/EC or (EU) 2023/1230). Electrical safety objectives are absorbed under Annex I §1.5.1; remove LVD from the DoC.',
      legalReference: '2006/42/EC Annex I §1.5.1, (EU) 2023/1230 Annex III §1.5.1 & EU Blue Guide §2.1'
    });
  }

  // 3. Mutual Exclusion Violation: RED (2014/53/EU) + LVD or EMC
  if (hasRed && (hasLvd || hasEmc)) {
    const conflicted = [hasLvd ? '2014/35/EU (LVD)' : null, hasEmc ? '2014/30/EU (EMC)' : null]
      .filter(Boolean)
      .join(' & ');
    pushFinding({
      category: 'mutual_exclusion_violation',
      severity: 'critical',
      detectedToken: `2014/53/EU (RED) + ${conflicted}`,
      replacementOrFixTr: `RED (2014/53/EU) kapsamındaki radyo ekipmanlarında ${conflicted} direktifleri Madde 3(1)(a)-(b) içine emilir; DoC üzerinden ${conflicted} referanslarını kaldırın.`,
      replacementOrFixEn: `For radio equipment under RED (2014/53/EU), ${conflicted} are absorbed into Art. 3(1)(a)-(b); remove ${conflicted} from the EU DoC.`,
      legalReference: 'Directive 2014/53/EU Art. 1(4) & Art. 3(1)(a)-(b), EU Blue Guide §2.1'
    });
  }

  // 4. Machinery 2027-01-20 Transition Gap
  if (has2006Machinery && !has2023Machinery) {
    pushFinding({
      category: 'machinery_2027_transition',
      severity: 'major',
      detectedToken: '2006/42/EC without (EU) 2023/1230',
      replacementOrFixTr:
        'Belge yalnızca 2006/42/EC referansı içeriyor; 2027-01-20 itibarıyla zorunlu olacak (EU) 2023/1230 Makine Yönetmeliği (Ek III siber/yazılım emniyeti ve dijital talimatlar dahil) geçiş hazırlığı eksik.',
      replacementOrFixEn:
        'Document references 2006/42/EC without (EU) 2023/1230 Machinery Regulation readiness (mandatory 2027-01-20, including Annex III cybersecurity/AI & digital instructions).',
      legalReference: 'Regulation (EU) 2023/1230 Art. 52 & Art. 54 (Mandatory 2027-01-20)'
    });
  }

  // 5. ISO 9001:2026 Transition & Clause Gaps
  const mentionsIso9001_2015 = /\bISO\s*9001\s*[:-]?\s*2015\b/i.test(text);
  const hasClimateChange = matchesAnyPattern(text, [
    /\biklim\s+değişikliği\b/i,
    /\bclimate\s+change\b/i,
    /\bAmd\s*1\s*:\s*2024\b/i,
    /\bAMD\s*1\b/i
  ]);
  const hasQualityCulture = matchesAnyPattern(text, [
    /\bkalite\s+kültürü\b/i,
    /\bquality\s+culture\b/i,
    /\betik\s+davranış\b/i,
    /\bethical\s+behavio[u]?r\b/i
  ]);
  const hasAuditObjectives = matchesAnyPattern(text, [
    /\biç\s+tetkik\s+hedefleri\b/i,
    /\binternal\s+audit\s+objectives\b/i,
    /\b9\.2\.2\b/
  ]);

  if (mentionsIso9001_2015) {
    pushFinding({
      category: 'iso_9001_2026_gap',
      severity: 'major',
      detectedToken: 'ISO 9001:2015',
      replacementOrFixTr:
        'Doküman ISO 9001:2015 referansı kullanıyor. 2029-09-30 zorunlu geçiş tarihine kadar ISO 9001:2026 boşluk analizi (4.1 iklim değişikliği, 5.1 kalite kültürü, 9.2.2 iç tetkik hedefleri) yapılmalıdır.',
      replacementOrFixEn:
        'Document cites ISO 9001:2015. Perform ISO 9001:2026 gap alignment (4.1 climate change, 5.1 quality culture, 9.2.2 internal audit objectives) prior to the 2029-09-30 transition deadline.',
      legalReference: 'ISO 9001:2026 Transition (Deadline: 2029-09-30)'
    });
  }

  if (!hasClimateChange) {
    pushFinding({
      category: 'iso_9001_2026_gap',
      severity: 'major',
      detectedToken: 'Missing ISO 9001 Clause 4.1/6.1 Climate Change Assessment',
      replacementOrFixTr:
        'ISO 9001:2015/Amd 1:2024 & ISO 9001:2026 Madde 4.1/6.1 kapsamında iklim değişikliği bağlam ve risk değerlendirmesi belgede tespit edilemedi.',
      replacementOrFixEn:
        'Climate change context and risk assessment under ISO 9001:2015/Amd 1:2024 & ISO 9001:2026 Clauses 4.1/6.1 was not detected in the document.',
      legalReference: 'ISO 9001:2026 Clauses 4.1, 4.2 & 6.1 (Amd 1:2024)'
    });
  }

  if (!hasQualityCulture) {
    pushFinding({
      category: 'iso_9001_2026_gap',
      severity: 'warning',
      detectedToken: 'Missing ISO 9001:2026 Clause 5.1 Quality Culture & Ethics',
      replacementOrFixTr:
        'ISO 9001:2026 Madde 5.1 kapsamında liderlik, kalite kültürü ve etik davranış taahhüdü ifadesi bulunamadı.',
      replacementOrFixEn:
        'Quality culture and ethical behaviour commitment required by ISO 9001:2026 Clause 5.1 was not detected.',
      legalReference: 'ISO 9001:2026 Clause 5.1'
    });
  }

  if (!hasAuditObjectives) {
    pushFinding({
      category: 'iso_9001_2026_gap',
      severity: 'warning',
      detectedToken: 'Missing ISO 9001:2026 Clause 9.2.2 Internal Audit Objectives',
      replacementOrFixTr:
        'ISO 9001:2026 Madde 9.2.2 kapsamında risk temelli iç tetkik hedefleri ve program doğrulaması eksik.',
      replacementOrFixEn:
        'Risk-based internal audit objectives required under ISO 9001:2026 Clause 9.2.2 were not detected.',
      legalReference: 'ISO 9001:2026 Clause 9.2.2'
    });
  }

  // 6. Missing EN ISO 13849-1 & HACCP CCP Evidence Locks
  const hasIso13849 = matchesAnyPattern(text, [
    /\b(?:EN\s+)?ISO\s*13849-1\b/i,
    /\bPLr\b/,
    /\bPerformance\s+Level\b/i
  ]);

  if (!hasIso13849) {
    pushFinding({
      category: 'missing_evidence',
      severity: hasMachinery ? 'major' : 'warning',
      detectedToken: 'Missing EN ISO 13849-1 (PLr) Evidence Lock',
      replacementOrFixTr:
        'Emniyetle ilgili kontrol devreleri için EN ISO 13849-1 performans seviyesi (PLr / MTTFd / DCavg) ve [TEST_RAPORU_GEREKLİ] kanıt kilidi bulunamadı.',
      replacementOrFixEn:
        'EN ISO 13849-1 Performance Level (PLr / MTTFd / DCavg) verification and [TEST_RAPORU_GEREKLİ] evidence lock for safety-related control circuits not found.',
      legalReference: 'EN ISO 13849-1:2023'
    });
  }

  const mentionsFoodDomain = matchesAnyPattern(text, [
    /\bhaccp\b/i,
    /\bgıda\b/i,
    /\bfood\b/i,
    /\b1672-2\b/,
    /\b22000\b/,
    /\bhijyen/i,
    /\bhygien/i
  ]);
  const hasHaccpCcp = matchesAnyPattern(text, [
    /\bHACCP\b/i,
    /\bCCP\b/,
    /\bOPRP\b/,
    /\bKritik\s+Kontrol\s+Noktası\b/i,
    /\bCritical\s+Control\s+Point\b/i
  ]);

  if (!hasHaccpCcp) {
    pushFinding({
      category: 'missing_evidence',
      severity: mentionsFoodDomain ? 'major' : 'warning',
      detectedToken: 'Missing HACCP CCP / OPRP Evidence Lock',
      replacementOrFixTr:
        'Codex CXC 1-1969 / ISO 22000 §8.5 kapsamında HACCP CCP / OPRP karar ağacı veya gıda temas uygulanmazlık (N/A) kanıt kilidi [KANIT_GEREKLİ] tespit edilmedi.',
      replacementOrFixEn:
        'No HACCP CCP / OPRP decision-tree verification or formal food-contact N/A justification [KANIT_GEREKLİ] under Codex CXC 1-1969 / ISO 22000 §8.5 detected.',
      legalReference: 'Codex HACCP CXC 1-1969, ISO 22000:2018 §8.5 & EN 1672-2'
    });
  }

  const { score, criticalCount, majorCount, warningCount, recommendedTier } =
    calculateHealthScore(findings);

  return {
    scannedAtUtc,
    sourceFileName: fileName,
    extractedChars,
    complianceHealthScore: score,
    criticalCount,
    majorCount,
    warningCount,
    findings,
    recommendedTier
  };
}
