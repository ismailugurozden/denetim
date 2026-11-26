import Papa from 'papaparse';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url';
import { normalizeBomRows, parseXlsxBufferToRows, type NormalizedBomReport } from '@isohaccp/compiler-core';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface WorkerParseRequest {
  id: string;
  fileName: string;
  arrayBuffer: ArrayBuffer;
}

export interface WorkerParseResponse {
  id: string;
  ok: boolean;
  report?: NormalizedBomReport;
  error?: string;
}

const HEADER_COL_REGEX = /^(part\s*(code|no|id|number)?|parça\s*(kodu|no)?|kod|code|item|sku)$/i;

function parseTextLinesToRows(text: string): Array<Record<string, unknown>> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  const rows: Array<Record<string, unknown>> = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes(';') || line.includes(',')) {
      const delimiter = line.includes(';') ? ';' : ',';
      const parts = line.split(delimiter).map((p) => p.trim());
      if (parts.length >= 2 && !HEADER_COL_REGEX.test(parts[0])) {
        rows.push({
          partCode: parts[0],
          name: parts[1],
          quantity: Number(parts[2] ?? 1) || 1,
          material: parts[3] ?? '',
          voltage: parts[4] ?? '',
          pressure: parts[5] ?? '',
          temperature: parts[6] ?? ''
        });
        continue;
      }
    }
    if (/motor|servo|plc|esp32|wifi|ble|316|304|ptfe|sensor|boiler|valve|pilz|breaker|relay|v|bar|°c/i.test(line)) {
      rows.push({
        partCode: `PDF-${String(i + 1).padStart(3, '0')}`,
        name: line,
        quantity: 1,
        notes: line
      });
    }
  }
  return rows;
}

self.onmessage = async (event: MessageEvent<WorkerParseRequest>) => {
  const { id, fileName, arrayBuffer } = event.data;
  try {
    const lower = fileName.toLowerCase();
    let rawRows: Array<Record<string, unknown>> = [];

    if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
      const text = new TextDecoder('utf-8').decode(arrayBuffer);
      const parsed = Papa.parse<Record<string, unknown>>(text, {
        header: true,
        skipEmptyLines: true
      });
      if (parsed.data && parsed.data.length > 0 && Object.keys(parsed.data[0]).length >= 2) {
        rawRows = parsed.data;
      } else {
        rawRows = parseTextLinesToRows(text);
      }
    } else if (lower.endsWith('.xlsx')) {
      rawRows = parseXlsxBufferToRows(arrayBuffer);
    } else if (lower.endsWith('.xls')) {
      throw new Error('Eski ikili .xls formatı güvenlik nedeniyle desteklenmez; lütfen .xlsx veya .csv kullanın.');
    } else if (lower.endsWith('.pdf')) {
      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(arrayBuffer),
        useWorkerFetch: false,
        isEvalSupported: false,
        verbosity: 0
      });
      const pdf = await loadingTask.promise;
      let fullText = '';
      try {
        for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
          const page = await pdf.getPage(pageNo);
          const content = await page.getTextContent();
          // Reconstruct lines using Y-coordinate differences so multi-line BOM tables split accurately
          let prevY: number | null = null;
          let lineBuf = '';
          for (const item of content.items) {
            if (!('str' in item)) continue;
            const y = Array.isArray(item.transform) ? Number(item.transform[5]) : null;
            if (prevY !== null && y !== null && Math.abs(y - prevY) > 3) {
              if (lineBuf.trim()) fullText += lineBuf.trim() + '\n';
              lineBuf = '';
            }
            lineBuf += item.str + ' ';
            if (y !== null) prevY = y;
          }
          if (lineBuf.trim()) fullText += lineBuf.trim() + '\n';
        }
      } finally {
        await pdf.destroy();
      }
      rawRows = parseTextLinesToRows(fullText);
    } else {
      throw new Error(`Desteklenmeyen BOM dosya formatı: ${fileName} (.xlsx, .csv, .pdf kullanın)`);
    }

    const report = normalizeBomRows(rawRows);
    const response: WorkerParseResponse = { id, ok: true, report };
    self.postMessage(response);
  } catch (err) {
    const response: WorkerParseResponse = {
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    };
    self.postMessage(response);
  }
};
