import QRCode from 'qrcode';
import type { DagCompilationResult, ProductParameterVector } from '@isohaccp/compiler-core';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(value: string, maxLen: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function wrapDirectivesLines(directives: string[], maxLineLen: number): string[] {
  if (directives.length === 0) {
    return ['N/A — KAPSAM DIŞI'];
  }
  const lines: string[] = [];
  let current = '';

  for (const token of directives) {
    const piece = current ? `${current} · ${token}` : token;
    if (piece.length <= maxLineLen) {
      current = piece;
    } else {
      if (current) lines.push(current);
      current = token;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= 2) return lines;
  const line2Raw = lines.slice(1).join(' · ');
  if (line2Raw.length <= maxLineLen) {
    return [lines[0], line2Raw];
  }
  const trimmed = line2Raw.slice(0, Math.max(0, maxLineLen - 6)).replace(/\s*·\s*$/, '');
  const omitted = lines.length - 2;
  return [lines[0], `${trimmed} (+${omitted})`];
}

function extractEmbeddedQrParts(rawQrSvg: string): { viewBox: string; inner: string } {
  const withoutXmlDecl = rawQrSvg.replace(/<\?xml[\s\S]*?\?>\s*/i, '').trim();
  const viewBoxMatch = withoutXmlDecl.match(/viewBox="([^"]+)"/i);
  const innerMatch = withoutXmlDecl.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
  return {
    viewBox: viewBoxMatch ? viewBoxMatch[1] : '0 0 120 120',
    inner: innerMatch ? innerMatch[1].trim() : withoutXmlDecl
  };
}

function renderAtexBadge(atexZone: ProductParameterVector['atexZone']): string {
  if (atexZone === 'none') {
    return '';
  }

  const cx = 148;
  const cy = 344;
  const r = 20;
  const points: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const px = (cx + r * Math.cos(angle)).toFixed(2);
    const py = (cy + r * Math.sin(angle)).toFixed(2);
    points.push(`${px},${py}`);
  }

  const zoneLabelMap: Record<Exclude<ProductParameterVector['atexZone'], 'none'>, string> = {
    zone_0_20: 'ZONE 0/20 (CAT 1)',
    zone_1_21: 'ZONE 1/21 (CAT 2)',
    zone_2_22: 'ZONE 2/22 (CAT 3)'
  };
  const zoneLabel = escapeXml(zoneLabelMap[atexZone]);

  return `
  <g id="atex-badge">
    <polygon points="${points.join(' ')}" fill="#FACC15" stroke="#0F172A" stroke-width="2.2" />
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#0F172A">Ex</text>
    <text x="176" y="${cy - 2}" font-family="DejaVu Sans, Arial, sans-serif" font-size="9" font-weight="700" fill="#0F172A">ATEX 2014/34/EU</text>
    <text x="176" y="${cy + 11}" font-family="DejaVu Sans Mono, monospace" font-size="9" font-weight="600" fill="#334155">${zoneLabel}</text>
  </g>`;
}

/**
 * Generates a deterministic 720x400 brushed-metal CE industrial nameplate SVG
 * compliant with Regulation (EU) 2023/1230 Annex III §1.7.3 and embedded DPP QR verification.
 */
export async function generateCeNameplateSvg(
  vector: ProductParameterVector,
  dag: DagCompilationResult,
  draftId: string,
  clickwrapSigned: boolean,
  verifyUrl: string
): Promise<string> {
  const rawQrSvg = await QRCode.toString(verifyUrl, {
    type: 'svg',
    margin: 1,
    width: 120,
    color: { dark: '#0F172A', light: '#FFFFFF' }
  });
  const qrParts = extractEmbeddedQrParts(rawQrSvg);

  const unresolvedLocks = dag.evidenceLocks.filter((lock) => lock.status === 'locked').length;
  const isSpecimen = !clickwrapSigned || unresolvedLocks > 0;

  const yearOfConstruction = vector.marketDate.slice(0, 4);
  const manufacturerName = escapeXml(truncateText(vector.manufacturerName, 46));
  const manufacturerVkn = escapeXml(vector.manufacturerVkn);
  const manufacturerAddress = escapeXml(truncateText(vector.manufacturerAddress, 62));
  const productName = escapeXml(truncateText(vector.productName, 44));
  const modelCode = escapeXml(truncateText(vector.modelCode, 28));
  const serialPrefix = escapeXml(truncateText(vector.serialPrefix, 22));
  const yearEsc = escapeXml(yearOfConstruction);

  const electricalRatings = escapeXml(
    `${vector.voltageAc}V AC / ${vector.voltageDc}V DC · ${vector.frequencyHz}Hz · ${vector.powerKw}kW · ${vector.ipRating}`
  );
  const pressureTempRatings = escapeXml(
    `PS ${vector.maxPressureBar} bar · V ${vector.vesselVolumeL} L · T ${vector.processTempC}°C`
  );

  const activeDirectives = dag.docDirectives
    .filter((d) => d.status === 'active_in_doc')
    .map((d) => d.code);
  const directiveLines = wrapDirectivesLines(activeDirectives, 66);
  const isTwoLineDirectives = directiveLines.length > 1;
  const directivesSvgText = isTwoLineDirectives
    ? `<text x="38" y="307.5" font-family="DejaVu Sans Mono, monospace" font-size="8.2" font-weight="700" fill="#E2E8F0">ACTIVE DoC: ${escapeXml(directiveLines[0])}</text>
  <text x="38" y="319" font-family="DejaVu Sans Mono, monospace" font-size="8.2" font-weight="700" fill="#CBD5E1">${escapeXml(directiveLines[1])}</text>`
    : `<text x="38" y="313.5" font-family="DejaVu Sans Mono, monospace" font-size="9.2" font-weight="700" fill="#E2E8F0">ACTIVE DoC: ${escapeXml(directiveLines[0])}</text>`;

  const draftRef = escapeXml(draftId.slice(0, 8).toUpperCase());
  const hashShort = escapeXml(dag.inputSha256.slice(0, 16).toUpperCase());

  const specimenBanner = isSpecimen
    ? `
  <g id="specimen-warning">
    <rect x="18" y="14" width="684" height="24" rx="4" fill="#B91C1C" stroke="#F59E0B" stroke-width="1.2" />
    <text x="360" y="30" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.4" fill="#FEF3C7">ÖRNEK TASLAK / SPECIMEN — PİYASAYA ARZ İÇİN GEÇERLİ DEĞİLDİR</text>
    <g opacity="0.18" transform="rotate(-14 360 215)">
      <rect x="60" y="192" width="600" height="36" rx="4" fill="#B45309" />
      <text x="360" y="215" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">ÖRNEK TASLAK / SPECIMEN — PİYASAYA ARZ İÇİN GEÇERLİ DEĞİLDİR</text>
    </g>
  </g>`
    : '';

  const headerTopY = isSpecimen ? 46 : 22;
  const divider1Y = isSpecimen ? 108 : 96;
  const lockStatusLabel = escapeXml(
    isSpecimen
      ? `SPECIMEN · LOCKS: ${unresolvedLocks} · SIGNED: ${clickwrapSigned ? 'YES' : 'NO'}`
      : `VERIFIED RECORD · EU 2023/1230 §1.7.3`
  );

  const atexBadgeSvg = renderAtexBadge(vector.atexZone);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="400" viewBox="0 0 720 400" role="img" aria-label="CE Industrial Nameplate - ${modelCode}">
  <defs>
    <linearGradient id="brushedMetalBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0" />
      <stop offset="28%" stop-color="#F8FAFC" />
      <stop offset="55%" stop-color="#CBD5E1" />
      <stop offset="82%" stop-color="#F1F5F9" />
      <stop offset="100%" stop-color="#94A3B8" />
    </linearGradient>
    <linearGradient id="plateHeaderBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="100%" stop-color="#1E293B" />
    </linearGradient>
    <pattern id="brushedGrain" width="720" height="6" patternUnits="userSpaceOnUse">
      <line x1="0" y1="1" x2="720" y2="1" stroke="#0F172A" stroke-opacity="0.035" stroke-width="1" />
      <line x1="0" y1="4" x2="720" y2="4" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="1" />
    </pattern>
  </defs>

  <!-- Brushed Steel Plate Base -->
  <rect x="2" y="2" width="716" height="396" rx="14" fill="url(#brushedMetalBg)" stroke="#334155" stroke-width="3" />
  <rect x="10" y="10" width="700" height="380" rx="10" fill="url(#brushedGrain)" stroke="#475569" stroke-width="1.2" />

  <!-- Corner Mounting Rivets -->
  <circle cx="24" cy="24" r="5" fill="#94A3B8" stroke="#334155" stroke-width="1.2" />
  <circle cx="696" cy="24" r="5" fill="#94A3B8" stroke="#334155" stroke-width="1.2" />
  <circle cx="24" cy="376" r="5" fill="#94A3B8" stroke="#334155" stroke-width="1.2" />
  <circle cx="696" cy="376" r="5" fill="#94A3B8" stroke="#334155" stroke-width="1.2" />

  ${specimenBanner}

  <!-- Manufacturer Identity Block (Regulation (EU) 2023/1230 Annex III §1.7.3) -->
  <g id="manufacturer-block">
    <text x="34" y="${headerTopY + 14}" font-family="DejaVu Sans, Arial, sans-serif" font-size="9" font-weight="700" letter-spacing="1" fill="#475569">MANUFACTURER / İMALATÇI (REG. EU 2023/1230 §1.7.3)</text>
    <text x="34" y="${headerTopY + 33}" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="#0F172A">${manufacturerName}</text>
    <text x="34" y="${headerTopY + 49}" font-family="DejaVu Sans, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#1E293B">${manufacturerAddress} · VKN: ${manufacturerVkn}</text>
  </g>

  <!-- Draft & Year Badge Top Right -->
  <g id="year-badge">
    <rect x="556" y="${headerTopY}" width="134" height="50" rx="6" fill="url(#plateHeaderBar)" />
    <text x="623" y="${headerTopY + 17}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" font-weight="700" letter-spacing="0.8" fill="#94A3B8">YEAR OF CONST.</text>
    <text x="623" y="${headerTopY + 39}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="19" font-weight="700" fill="#F8FAFC">${yearEsc}</text>
  </g>

  <line x1="28" y1="${divider1Y}" x2="692" y2="${divider1Y}" stroke="#475569" stroke-width="1.2" />

  <!-- Product & Technical Parameters Grid -->
  <g id="product-specs">
    <rect x="28" y="120" width="520" height="44" rx="5" fill="#FFFFFF" fill-opacity="0.65" stroke="#94A3B8" stroke-width="1" />
    <text x="38" y="135" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#475569">DESIGNATION / ÜRÜN ADI</text>
    <text x="38" y="154" font-family="DejaVu Sans, Arial, sans-serif" font-size="13.5" font-weight="700" fill="#0F172A">${productName}</text>

    <rect x="28" y="170" width="256" height="40" rx="5" fill="#FFFFFF" fill-opacity="0.65" stroke="#94A3B8" stroke-width="1" />
    <text x="38" y="184" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#475569">SERIES / TYPE / MODEL CODE</text>
    <text x="38" y="201" font-family="DejaVu Sans Mono, monospace" font-size="12.5" font-weight="700" fill="#0F172A">${modelCode}</text>

    <rect x="292" y="170" width="256" height="40" rx="5" fill="#FFFFFF" fill-opacity="0.65" stroke="#94A3B8" stroke-width="1" />
    <text x="302" y="184" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#475569">SERIAL PREFIX / DRAFT REF</text>
    <text x="302" y="201" font-family="DejaVu Sans Mono, monospace" font-size="12" font-weight="700" fill="#0F172A">${serialPrefix} · #${draftRef}</text>

    <rect x="28" y="216" width="520" height="36" rx="5" fill="#FFFFFF" fill-opacity="0.65" stroke="#94A3B8" stroke-width="1" />
    <text x="38" y="229" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#475569">ELECTRICAL RATINGS / ELEKTRİKSEL DEĞERLER</text>
    <text x="38" y="245" font-family="DejaVu Sans Mono, monospace" font-size="11.5" font-weight="600" fill="#0F172A">${electricalRatings}</text>

    <rect x="28" y="258" width="520" height="36" rx="5" fill="#FFFFFF" fill-opacity="0.65" stroke="#94A3B8" stroke-width="1" />
    <text x="38" y="271" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#475569">PRESSURE &amp; PROCESS RATINGS / BASINÇ &amp; SICAKLIK</text>
    <text x="38" y="287" font-family="DejaVu Sans Mono, monospace" font-size="11.5" font-weight="600" fill="#0F172A">${pressureTempRatings}</text>
  </g>

  <!-- Digital Product Passport (DPP) QR Card -->
  <g id="dpp-qr-card">
    <rect x="562" y="120" width="134" height="172" rx="6" fill="#FFFFFF" stroke="#334155" stroke-width="1.4" />
    <text x="629" y="133" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" font-weight="700" letter-spacing="0.6" fill="#0F172A">DIGITAL PASSPORT</text>
    <svg x="572" y="138" width="116" height="116" viewBox="${escapeXml(qrParts.viewBox)}" shape-rendering="crispEdges">
      ${qrParts.inner}
    </svg>
    <text x="629" y="267" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="8" font-weight="700" fill="#334155">SHA256:${hashShort}</text>
    <text x="629" y="282" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="7.5" font-weight="600" fill="#64748B">SCAN TO VERIFY LEDGER</text>
  </g>

  <!-- Active Directives Strip (Full 1- or 2-line wrap without ellipsis truncation) -->
  <rect x="28" y="296" width="668" height="28" rx="4" fill="#0F172A" />
  ${directivesSvgText}

  <!-- Bottom Marks Row: Proportional CE Mark + Optional ATEX [Ex] + Status -->
  <g id="ce-mark" aria-label="CE Conformity Mark">
    <!-- Official CE proportional arcs: R_outer=22, R_inner=15.6, center C=(48,354), center E=(84,354) -->
    <path d="M 48 335.2 A 18.8 18.8 0 1 0 48 372.8" fill="none" stroke="#0F172A" stroke-width="6.4" stroke-linecap="butt" />
    <path d="M 84 335.2 A 18.8 18.8 0 1 0 84 372.8" fill="none" stroke="#0F172A" stroke-width="6.4" stroke-linecap="butt" />
    <line x1="65.2" y1="354" x2="81" y2="354" stroke="#0F172A" stroke-width="6.4" stroke-linecap="butt" />
  </g>

  ${atexBadgeSvg}

  <g id="compliance-footer">
    <text x="692" y="347" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="9" font-weight="700" fill="${isSpecimen ? '#991B1B' : '#0F172A'}">${lockStatusLabel}</text>
    <text x="692" y="363" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="8.5" fill="#475569">ISOHACCP Deterministic Compiler · RulePack ${escapeXml(dag.rulePackVersion)}</text>
  </g>
</svg>
`;
}
