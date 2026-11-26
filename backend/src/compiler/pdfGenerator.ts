import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as fontkitModule from '@pdf-lib/fontkit';
import { PDFDocument, PDFName, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { Fontkit } from 'pdf-lib/cjs/types/fontkit.js';
import type { DocumentIR, DocumentSectionIR } from '@isohaccp/compiler-core';
import { decodeBrandLogo } from './brandLogo.js';

const require = createRequire(import.meta.url);
const FONT_REGULAR_PATH = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
const FONT_BOLD_PATH = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf');
const FONT_MONO_PATH = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSansMono.ttf');

const fontkitInstance = ((fontkitModule as unknown as { default?: Fontkit }).default ??
  fontkitModule) as unknown as Fontkit;

let cachedFontBytes: Promise<{
  regular: Uint8Array;
  bold: Uint8Array;
  mono: Uint8Array;
}> | null = null;

function loadDejaVuFontBytes(): Promise<{
  regular: Uint8Array;
  bold: Uint8Array;
  mono: Uint8Array;
}> {
  if (!cachedFontBytes) {
    cachedFontBytes = Promise.all([
      fs.readFile(FONT_REGULAR_PATH),
      fs.readFile(FONT_BOLD_PATH),
      fs.readFile(FONT_MONO_PATH)
    ]).then(([regular, bold, mono]) => ({
      regular: new Uint8Array(regular),
      bold: new Uint8Array(bold),
      mono: new Uint8Array(mono)
    }));
  }
  return cachedFontBytes;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_LEFT = 40;
const MARGIN_RIGHT = 40;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;
const TOP_START_Y = A4_HEIGHT - 64;
const BOTTOM_LIMIT_Y = 58;

const LOCK_TOKEN_REGEX =
  /\[(TEST_RAPORU_GEREKLİ|KANIT_GEREKLİ|SERTİFİKA_GEREKLİ|ONAY_GEREKLİ|ONAYLANMIŞ_KURULUŞ_ZORUNLU)\]/;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildXmpMetadataXml(ir: DocumentIR): string {
  const title = escapeXml(`DRAFT Technical File - ${ir.productName} (${ir.modelCode})`);
  const creator = escapeXml(ir.manufacturerName);
  const compiledUtc = escapeXml(new Date(ir.compiledAtUtc).toISOString());

  return [
    '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    '  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '    <rdf:Description rdf:about=""',
    '      xmlns:dc="http://purl.org/dc/elements/1.1/"',
    '      xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
    '      xmlns:isohaccp="https://isohaccp.io/ns/compliance/1.0/">',
    `      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${title}</rdf:li></rdf:Alt></dc:title>`,
    `      <dc:creator><rdf:Seq><rdf:li>${creator}</rdf:li></rdf:Seq></dc:creator>`,
    `      <xmp:CreateDate>${compiledUtc}</xmp:CreateDate>`,
    `      <xmp:ModifyDate>${compiledUtc}</xmp:ModifyDate>`,
    `      <isohaccp:DraftVersion>${escapeXml(ir.draftVersion)}</isohaccp:DraftVersion>`,
    `      <isohaccp:InputPayloadSha256>${escapeXml(ir.inputPayloadSha256)}</isohaccp:InputPayloadSha256>`,
    `      <isohaccp:RulePackSha256>${escapeXml(ir.rulePackSha256)}</isohaccp:RulePackSha256>`,
    `      <isohaccp:ManufacturerVkn>${escapeXml(ir.manufacturerVkn)}</isohaccp:ManufacturerVkn>`,
    `      <isohaccp:CompiledAtUtc>${compiledUtc}</isohaccp:CompiledAtUtc>`,
    `      <isohaccp:UnresolvedLockCount>${ir.unresolvedLockCount}</isohaccp:UnresolvedLockCount>`,
    '    </rdf:Description>',
    '  </rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>'
  ].join('\n');
}

function wrapTextToWidth(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safeMax = Math.max(24, maxWidth);
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }

    const words = para.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= safeMax) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
      }

      // Break long unbroken tokens (e.g., SHA-256 digests or long standards strings)
      if (font.widthOfTextAtSize(word, fontSize) <= safeMax) {
        currentLine = word;
      } else {
        let chunk = '';
        for (const ch of word) {
          const next = chunk + ch;
          if (font.widthOfTextAtSize(next, fontSize) <= safeMax) {
            chunk = next;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        currentLine = chunk;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines.length > 0 ? lines : [''];
}

function selectSectionContent(
  ir: DocumentIR,
  section: DocumentSectionIR
): {
  heading: string;
  paragraphs: string[];
  table?: { headers: string[]; rows: string[][] };
} {
  if (ir.outputLanguage === 'tr') {
    return {
      heading: section.headingTr,
      paragraphs: section.paragraphsTr,
      table: section.table
        ? { headers: section.table.headersTr, rows: section.table.rows.map((r) => r.tr) }
        : undefined
    };
  }

  if (ir.outputLanguage === 'en') {
    return {
      heading: section.headingEn,
      paragraphs: section.paragraphsEn,
      table: section.table
        ? { headers: section.table.headersEn, rows: section.table.rows.map((r) => r.en) }
        : undefined
    };
  }

  const maxParas = Math.max(section.paragraphsTr.length, section.paragraphsEn.length);
  const paragraphs: string[] = [];
  for (let i = 0; i < maxParas; i++) {
    if (section.paragraphsTr[i]) paragraphs.push(`[TR] ${section.paragraphsTr[i]}`);
    if (section.paragraphsEn[i]) paragraphs.push(`[EN] ${section.paragraphsEn[i]}`);
  }

  const table = section.table
    ? {
        headers: section.table.headersTr.map((hTr, idx) => {
          const hEn = section.table?.headersEn[idx] ?? '';
          return hTr === hEn ? hTr : `${hTr} / ${hEn}`;
        }),
        rows: section.table.rows.map((r) =>
          r.tr.map((cTr, idx) => {
            const cEn = r.en[idx] ?? '';
            return cTr === cEn ? cTr : `${cTr} / ${cEn}`;
          })
        )
      }
    : undefined;

  return {
    heading: `${section.headingTr} / ${section.headingEn}`,
    paragraphs,
    table
  };
}

interface PdfLayoutCursor {
  pdfDoc: PDFDocument;
  page: PDFPage;
  y: number;
  fontRegular: PDFFont;
  fontBold: PDFFont;
  fontMono: PDFFont;
}

function addFreshPage(cursor: PdfLayoutCursor): PDFPage {
  const page = cursor.pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  cursor.page = page;
  cursor.y = TOP_START_Y;
  return page;
}

function ensureSpace(cursor: PdfLayoutCursor, neededHeight: number): void {
  if (cursor.y - neededHeight < BOTTOM_LIMIT_Y) {
    addFreshPage(cursor);
  }
}

function drawDraftBannerBox(cursor: PdfLayoutCursor, lines: string[]): void {
  const fontSize = 8.2;
  const lineHeight = 11.5;
  const wrapped: string[] = [];
  for (const line of lines) {
    wrapped.push(...wrapTextToWidth(line, cursor.fontBold, fontSize, CONTENT_WIDTH - 20));
  }

  const boxHeight = wrapped.length * lineHeight + 14;
  ensureSpace(cursor, boxHeight + 8);

  const boxTopY = cursor.y;
  const boxBottomY = boxTopY - boxHeight;

  cursor.page.drawRectangle({
    x: MARGIN_LEFT,
    y: boxBottomY,
    width: CONTENT_WIDTH,
    height: boxHeight,
    color: rgb(0.996, 0.949, 0.949),
    borderColor: rgb(0.725, 0.11, 0.11),
    borderWidth: 1.1
  });

  let textY = boxTopY - 12;
  for (const wLine of wrapped) {
    cursor.page.drawText(wLine, {
      x: MARGIN_LEFT + 10,
      y: textY,
      size: fontSize,
      font: cursor.fontBold,
      color: rgb(0.6, 0.106, 0.106)
    });
    textY -= lineHeight;
  }

  cursor.y = boxBottomY - 10;
}

function drawTable(cursor: PdfLayoutCursor, headers: string[], rows: string[][]): void {
  const colCount = Math.max(1, headers.length);
  const colWidth = CONTENT_WIDTH / colCount;
  const fontSize = colCount >= 6 ? 7.0 : colCount >= 4 ? 7.6 : 8.4;
  const lineHeight = fontSize + 3.0;
  const padX = 5;
  const padY = 5;

  const drawRow = (cells: string[], isHeader: boolean, rowIdx: number): void => {
    const fontToUse = isHeader ? cursor.fontBold : cursor.fontRegular;
    const wrappedCells = cells.map((cell) =>
      wrapTextToWidth(cell, fontToUse, fontSize, colWidth - padX * 2)
    );
    const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
    const rowHeight = maxLines * lineHeight + padY * 2;

    if (cursor.y - rowHeight < BOTTOM_LIMIT_Y) {
      addFreshPage(cursor);
      if (!isHeader) {
        drawRow(headers, true, -1);
      }
    }

    const rowTopY = cursor.y;
    const rowBottomY = rowTopY - rowHeight;

    for (let c = 0; c < colCount; c++) {
      const cellX = MARGIN_LEFT + c * colWidth;
      const cellLines = wrappedCells[c] ?? [''];
      const rawCell = cells[c] ?? '';
      const hasLockBadge = !isHeader && LOCK_TOKEN_REGEX.test(rawCell);

      cursor.page.drawRectangle({
        x: cellX,
        y: rowBottomY,
        width: colWidth,
        height: rowHeight,
        color: isHeader
          ? rgb(0.118, 0.161, 0.231)
          : hasLockBadge
            ? rgb(1.0, 0.955, 0.955)
            : rowIdx % 2 === 1
              ? rgb(0.973, 0.98, 0.988)
              : rgb(1, 1, 1),
        borderColor: isHeader ? rgb(0.278, 0.333, 0.412) : rgb(0.796, 0.835, 0.882),
        borderWidth: 0.6
      });

      let lineY = rowTopY - padY - fontSize;
      for (const line of cellLines) {
        const lineHasLock = !isHeader && LOCK_TOKEN_REGEX.test(line);
        cursor.page.drawText(line, {
          x: cellX + padX,
          y: lineY,
          size: fontSize,
          font: isHeader || lineHasLock ? cursor.fontBold : cursor.fontRegular,
          color: isHeader
            ? rgb(1, 1, 1)
            : lineHasLock
              ? rgb(0.6, 0.106, 0.106)
              : rgb(0.059, 0.09, 0.165)
        });
        lineY -= lineHeight;
      }
    }

    cursor.y = rowBottomY;
  };

  drawRow(headers, true, -1);
  for (let r = 0; r < rows.length; r++) {
    drawRow(rows[r], false, r);
  }
  cursor.y -= 10;
}

function applyPageFirewallOverlays(
  pdfDoc: PDFDocument,
  ir: DocumentIR,
  fontRegular: PDFFont,
  fontBold: PDFFont,
  fontMono: PDFFont
): void {
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const isEnglish = ir.outputLanguage === 'en';
  const headerStripText = isEnglish
    ? `PRELIMINARY DRAFT · UNAPPROVED ENGINEERING OUTPUT · TAX ID: ${ir.manufacturerVkn} · ${ir.modelCode}`
    : `ÖN TASLAK (DRAFT) · ONAYSIZ MÜHENDİSLİK ÇIKTISI · VKN: ${ir.manufacturerVkn} · ${ir.modelCode}`;
  const watermarkText = isEnglish
    ? 'DRAFT - NOT AN OFFICIAL DOCUMENT'
    : 'TASLAK - RESMİ BELGE DEĞİLDİR';

  for (let idx = 0; idx < totalPages; idx++) {
    const page = pages[idx];

    // Layer 1: Header strip on EVERY page
    page.drawRectangle({
      x: MARGIN_LEFT,
      y: A4_HEIGHT - 42,
      width: CONTENT_WIDTH,
      height: 18,
      color: rgb(0.996, 0.949, 0.949),
      borderColor: rgb(0.725, 0.11, 0.11),
      borderWidth: 0.8
    });
    page.drawText(headerStripText, {
      x: MARGIN_LEFT + 8,
      y: A4_HEIGHT - 36,
      size: 7.8,
      font: fontBold,
      color: rgb(0.6, 0.106, 0.106)
    });

    // Layer 2: Footer strip on EVERY page
    const footerStripText = isEnglish
      ? `Law No. 7223 & TCO Art.115-116 | Input SHA-256: ${ir.inputPayloadSha256.slice(0, 16)} | RulePack: ${ir.rulePackSha256.slice(0, 12)} | Page ${idx + 1} / ${totalPages}`
      : `7223 S.K. & TBK m.115-116 | Input SHA-256: ${ir.inputPayloadSha256.slice(0, 16)} | RulePack: ${ir.rulePackSha256.slice(0, 12)} | Sayfa ${idx + 1} / ${totalPages}`;
    page.drawLine({
      start: { x: MARGIN_LEFT, y: 40 },
      end: { x: A4_WIDTH - MARGIN_RIGHT, y: 40 },
      thickness: 0.7,
      color: rgb(0.796, 0.835, 0.882)
    });
    page.drawText(footerStripText, {
      x: MARGIN_LEFT,
      y: 26,
      size: 7.4,
      font: fontMono,
      color: rgb(0.278, 0.333, 0.412)
    });

    // Layer 3: 45-degree (42 deg) diagonal semi-transparent watermark across EVERY page
    page.drawText(watermarkText, {
      x: isEnglish ? 76 : 98,
      y: 240,
      size: isEnglish ? 27 : 32,
      font: fontBold,
      color: rgb(0.725, 0.11, 0.11),
      opacity: 0.11,
      rotate: degrees(42)
    });

    // Subtle secondary diagonal draft stamp near upper-center
    page.drawText(`DRAFT · ${ir.draftVersion} · VKN ${ir.manufacturerVkn}`, {
      x: 135,
      y: 520,
      size: 16,
      font: fontRegular,
      color: rgb(0.4, 0.45, 0.52),
      opacity: 0.09,
      rotate: degrees(42)
    });
  }
}

/**
 * Generates a deterministic, A4-paginated PDF with full Turkish/Unicode DejaVu TTF
 * embedding (subset: false), 4-layer legal firewall, diagonal watermark on every page,
 * and embedded XMP metadata stream.
 */
export async function generateDeterministicPdf(ir: DocumentIR): Promise<Buffer> {
  const compiledDate = new Date(ir.compiledAtUtc);
  if (Number.isNaN(compiledDate.getTime())) {
    throw new Error(`Invalid compiledAtUtc timestamp: "${ir.compiledAtUtc}"`);
  }

  const pdfDoc = await PDFDocument.create({ updateMetadata: false });
  pdfDoc.registerFontkit(fontkitInstance);

  const fontBytes = await loadDejaVuFontBytes();
  const fontRegular = await pdfDoc.embedFont(fontBytes.regular, {
    subset: false,
    customName: 'DejaVuSans'
  });
  const fontBold = await pdfDoc.embedFont(fontBytes.bold, {
    subset: false,
    customName: 'DejaVuSans-Bold'
  });
  const fontMono = await pdfDoc.embedFont(fontBytes.mono, {
    subset: false,
    customName: 'DejaVuSansMono'
  });

  // Document info dictionary (deterministic)
  pdfDoc.setTitle(`DRAFT Technical File - ${ir.productName} (${ir.modelCode})`);
  pdfDoc.setAuthor(`ISOHACCP Deterministic Compiler (${ir.manufacturerName})`);
  pdfDoc.setSubject(`CE / HACCP / ISO 9001:2026 Draft | VKN: ${ir.manufacturerVkn}`);
  pdfDoc.setKeywords(['CE', 'EU DoC', '2023/1230', 'ISO 12100', 'ISO 13849-1', 'HACCP', 'ISO 9001:2026', 'DRAFT']);
  pdfDoc.setCreator('ISOHACCP Compliance Compiler');
  pdfDoc.setProducer('ISOHACCP Deterministic PDF Engine (pdf-lib + DejaVu)');
  pdfDoc.setCreationDate(compiledDate);
  pdfDoc.setModificationDate(compiledDate);

  // Layer 4: Embedded XMP XML Metadata Stream
  const xmpXml = buildXmpMetadataXml(ir);
  const xmpStream = pdfDoc.context.stream(xmpXml, {
    Type: 'Metadata',
    Subtype: 'XML'
  });
  const xmpRef = pdfDoc.context.register(xmpStream);
  pdfDoc.catalog.set(PDFName.of('Metadata'), xmpRef);

  const cursor: PdfLayoutCursor = {
    pdfDoc,
    page: pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]),
    y: TOP_START_Y,
    fontRegular,
    fontBold,
    fontMono
  };

  // Optional white-label manufacturer/consultant logo on top-right of cover page
  const brandLogo = decodeBrandLogo(ir.brandLogoBase64);
  if (brandLogo) {
    try {
      const embeddedImg =
        brandLogo.type === 'png'
          ? await pdfDoc.embedPng(brandLogo.bytes)
          : await pdfDoc.embedJpg(brandLogo.bytes);
      const dims = embeddedImg.scaleToFit(110, 40);
      cursor.page.drawImage(embeddedImg, {
        x: A4_WIDTH - MARGIN_RIGHT - dims.width,
        y: cursor.y - dims.height + 14,
        width: dims.width,
        height: dims.height
      });
    } catch {
      // Ignore corrupt image streams safely so draft compilation never aborts
    }
  }

  // Cover title block
  const titleMaxWidth = brandLogo ? CONTENT_WIDTH - 120 : CONTENT_WIDTH;
  const titleLines = wrapTextToWidth(`${ir.productName} (${ir.modelCode})`, fontBold, 16, titleMaxWidth);
  for (const tLine of titleLines) {
    cursor.page.drawText(tLine, {
      x: MARGIN_LEFT,
      y: cursor.y,
      size: 16,
      font: fontBold,
      color: rgb(0.059, 0.09, 0.165)
    });
    cursor.y -= 21;
  }

  const subtitleText =
    ir.outputLanguage === 'en'
      ? `Deterministic Regulatory Technical File Draft | ${ir.manufacturerName} (Tax ID: ${ir.manufacturerVkn}) | ${ir.draftVersion}`
      : `Deterministik Mevzuat Teknik Dosya Taslağı | ${ir.manufacturerName} (VKN: ${ir.manufacturerVkn}) | ${ir.draftVersion}`;

  for (const sLine of wrapTextToWidth(subtitleText, fontRegular, 9.5, CONTENT_WIDTH)) {
    cursor.page.drawText(sLine, {
      x: MARGIN_LEFT,
      y: cursor.y,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.278, 0.333, 0.412)
    });
    cursor.y -= 13;
  }
  cursor.y -= 4;

  const coverFirewallLines =
    ir.outputLanguage === 'tr'
      ? [ir.watermarkTextTr, ir.legalDisclaimerTr]
      : ir.outputLanguage === 'en'
        ? [ir.watermarkTextEn, ir.legalDisclaimerEn]
        : [ir.watermarkTextTr, ir.watermarkTextEn, ir.legalDisclaimerTr, ir.legalDisclaimerEn];

  drawDraftBannerBox(cursor, coverFirewallLines);

  // Render all 7 sections
  for (const section of ir.sections) {
    const localized = selectSectionContent(ir, section);

    const headingLines = wrapTextToWidth(localized.heading, fontBold, 11.5, CONTENT_WIDTH);
    ensureSpace(cursor, headingLines.length * 15 + 36);

    cursor.y -= 6;
    for (const hLine of headingLines) {
      cursor.page.drawText(hLine, {
        x: MARGIN_LEFT,
        y: cursor.y,
        size: 11.5,
        font: fontBold,
        color: rgb(0.059, 0.09, 0.165)
      });
      cursor.y -= 15;
    }

    cursor.page.drawLine({
      start: { x: MARGIN_LEFT, y: cursor.y + 4 },
      end: { x: A4_WIDTH - MARGIN_RIGHT, y: cursor.y + 4 },
      thickness: 0.8,
      color: rgb(0.58, 0.639, 0.722)
    });
    cursor.y -= 8;

    const bodyFontSize = 9.0;
    const bodyLineHeight = 12.5;
    for (const para of localized.paragraphs) {
      const wrappedPara = wrapTextToWidth(para, fontRegular, bodyFontSize, CONTENT_WIDTH);
      for (const pLine of wrappedPara) {
        ensureSpace(cursor, bodyLineHeight + 2);
        const hasLock = LOCK_TOKEN_REGEX.test(pLine);
        cursor.page.drawText(pLine, {
          x: MARGIN_LEFT,
          y: cursor.y,
          size: bodyFontSize,
          font: hasLock ? fontBold : fontRegular,
          color: hasLock ? rgb(0.6, 0.106, 0.106) : rgb(0.059, 0.09, 0.165)
        });
        cursor.y -= bodyLineHeight;
      }
      cursor.y -= 4;
    }

    if (localized.table && localized.table.headers.length > 0) {
      drawTable(cursor, localized.table.headers, localized.table.rows);
    }
  }

  applyPageFirewallOverlays(pdfDoc, ir, fontRegular, fontBold, fontMono);

  const savedBytes = await pdfDoc.save({ useObjectStreams: false });
  return Buffer.from(savedBytes);
}
