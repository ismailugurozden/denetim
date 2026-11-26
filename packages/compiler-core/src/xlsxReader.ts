import { strFromU8, unzipSync } from 'fflate';

const MAX_ARCHIVE_BYTES = 10 * 1024 * 1024;
const MAX_DECOMPRESSED_BYTES = 15 * 1024 * 1024;
const MAX_ROWS = 5000;
const MAX_COLS = 64;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function stripTagsAndDecode(xmlFragment: string): string {
  const withoutTags = xmlFragment.replace(/<[^>]+>/g, '');
  return decodeXmlEntities(withoutTags).trim();
}

function parseSharedStrings(xml: string): string[] {
  const results: string[] = [];
  const siRegex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    const inner = match[1];
    const tParts: string[] = [];
    const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(inner)) !== null) {
      tParts.push(decodeXmlEntities(tMatch[1]));
    }
    results.push(tParts.length > 0 ? tParts.join('') : stripTagsAndDecode(inner));
  }
  return results;
}

function columnRefToIndex(colLetters: string): number {
  let idx = 0;
  const upper = colLetters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const code = upper.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      idx = idx * 26 + (code - 64);
    }
  }
  return idx - 1;
}

function resolveFirstSheetPath(files: Record<string, Uint8Array>): string {
  const workbookBytes = files['xl/workbook.xml'];
  const relsBytes = files['xl/_rels/workbook.xml.rels'];
  if (workbookBytes && relsBytes) {
    const wbXml = strFromU8(workbookBytes);
    const relsXml = strFromU8(relsBytes);
    const sheetMatch = wbXml.match(/<sheet\b[^>]*r:id="([^"]+)"/i);
    if (sheetMatch) {
      const rId = sheetMatch[1];
      const relRegex = new RegExp(`<Relationship\\b[^>]*Id="${rId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*Target="([^"]+)"`, 'i');
      const relMatch = relsXml.match(relRegex);
      if (relMatch) {
        const cleanTarget = relMatch[1].replace(/^(\.\.\/)+/, '').replace(/^\/+/, '');
        const candidate = cleanTarget.startsWith('xl/') ? cleanTarget : `xl/${cleanTarget}`;
        if (files[candidate]) return candidate;
      }
    }
  }
  if (files['xl/worksheets/sheet1.xml']) {
    return 'xl/worksheets/sheet1.xml';
  }
  const anySheet = Object.keys(files)
    .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
    .sort()[0];
  if (!anySheet) {
    throw new Error('Excel (.xlsx) dosyasinda calisma sayfasi bulunamadi.');
  }
  return anySheet;
}

function parseCellValue(cellInner: string, cellType: string, sharedStrings: string[]): string {
  if (cellType === 'inlineStr') {
    const isMatch = cellInner.match(/<is(?:\s[^>]*)?>([\s\S]*?)<\/is>/i);
    return isMatch ? stripTagsAndDecode(isMatch[1]) : stripTagsAndDecode(cellInner);
  }
  const vMatch = cellInner.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/i);
  if (!vMatch) return '';
  const rawVal = decodeXmlEntities(vMatch[1]).trim();
  if (cellType === 's') {
    const idx = Number(rawVal);
    return Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : '';
  }
  if (cellType === 'b') {
    return rawVal === '1' || rawVal.toLowerCase() === 'true' ? 'TRUE' : 'FALSE';
  }
  return rawVal;
}

/**
 * Safe, zero-eval OOXML `.xlsx` parser built directly on `fflate` with
 * anti-ZIP-bomb byte caps and prototype-pollution guards (`__proto__`/`constructor`/`prototype` stripped).
 */
export function parseXlsxBufferToRows(input: ArrayBuffer | Uint8Array): Array<Record<string, unknown>> {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength === 0) {
    throw new Error('Yuklenen .xlsx dosyasi bos.');
  }
  if (bytes.byteLength > MAX_ARCHIVE_BYTES) {
    throw new Error('Excel (.xlsx) arsivi izin verilen 10 MB guvenlik sinirini asiyor.');
  }

  let totalDecompressed = 0;
  const files = unzipSync(bytes, {
    filter: (file) => {
      totalDecompressed += file.originalSize || 0;
      if (totalDecompressed > MAX_DECOMPRESSED_BYTES) {
        throw new Error('Excel (.xlsx) arsivi acilmis boyut sinirini (15 MB) asiyor.');
      }
      return true;
    }
  });

  let actualTotal = 0;
  for (const buf of Object.values(files)) {
    actualTotal += buf.byteLength;
    if (actualTotal > MAX_DECOMPRESSED_BYTES) {
      throw new Error('Excel (.xlsx) icerigi izin verilen bellek sinirini (15 MB) asiyor.');
    }
  }

  const sharedStrings = files['xl/sharedStrings.xml']
    ? parseSharedStrings(strFromU8(files['xl/sharedStrings.xml']))
    : [];

  const sheetPath = resolveFirstSheetPath(files);
  const sheetXml = strFromU8(files[sheetPath]);

  const rawTable: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    if (rawTable.length >= MAX_ROWS) {
      throw new Error(`Excel (.xlsx) satir limiti (${MAX_ROWS}) asildi.`);
    }
    const rowCells: string[] = [];
    const cellRegex = /<c\b([^/>]*)(?:\/>|>([\s\S]*?)<\/c>)/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] || '';
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/i);
      const typeMatch = attrs.match(/\bt="([^"]+)"/i);
      const colIdx = refMatch ? columnRefToIndex(refMatch[1]) : rowCells.length;
      if (colIdx < 0 || colIdx >= MAX_COLS) {
        continue;
      }
      while (rowCells.length <= colIdx) {
        rowCells.push('');
      }
      rowCells[colIdx] = parseCellValue(inner, typeMatch ? typeMatch[1] : '', sharedStrings);
    }
    if (rowCells.some((c) => c !== '')) {
      rawTable.push(rowCells);
    }
  }

  if (rawTable.length === 0) {
    return [];
  }

  const headers = rawTable[0].map((h, i) => {
    const clean = h.trim();
    if (!clean || FORBIDDEN_KEYS.has(clean.toLowerCase())) {
      return `col_${i + 1}`;
    }
    return clean;
  });

  const rows: Array<Record<string, unknown>> = [];
  for (let r = 1; r < rawTable.length; r++) {
    const rowArr = rawTable[r];
    const obj: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      const val = rowArr[c] ?? '';
      if (val !== '') hasValue = true;
      obj[key] = val;
    }
    if (hasValue) {
      rows.push({ ...obj });
    }
  }

  return rows;
}
