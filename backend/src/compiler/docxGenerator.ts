import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ITableCellOptions
} from 'docx';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { DocumentIR, DocumentSectionIR } from '@isohaccp/compiler-core';
import { decodeBrandLogo } from './brandLogo.js';
import { normalizeZipTimestamps } from './zipDeterminism.js';

const LOCK_BADGE_PATTERN =
  /(\[(?:TEST_RAPORU_GEREKLİ|KANIT_GEREKLİ|SERTİFİKA_GEREKLİ|ONAY_GEREKLİ|ONAYLANMIŞ_KURULUŞ_ZORUNLU)\])/g;

const FONT_BODY = 'Calibri';
const COLOR_NAVY = '0F172A';
const COLOR_SLATE = '334155';
const COLOR_RED_DARK = '991B1B';
const COLOR_RED_BORDER = 'B91C1C';
const COLOR_AMBER_BG = 'FEF2F2';
const COLOR_HEADER_BG = '1E293B';
const COLOR_ROW_ALT_BG = 'F8FAFC';
const COLOR_BORDER = 'CBD5E1';

function renderRichRuns(
  text: string,
  options: { size?: number; bold?: boolean; color?: string; italics?: boolean } = {}
): TextRun[] {
  const parts = text.split(LOCK_BADGE_PATTERN);
  const runs: TextRun[] = [];
  const size = options.size ?? 20; // 10pt in half-points

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('[') && part.endsWith(']') && LOCK_BADGE_PATTERN.test(part)) {
      LOCK_BADGE_PATTERN.lastIndex = 0;
      runs.push(
        new TextRun({
          text: part,
          bold: true,
          size,
          font: FONT_BODY,
          color: COLOR_RED_DARK,
          shading: {
            type: ShadingType.CLEAR,
            color: 'auto',
            fill: 'FEE2E2'
          }
        })
      );
    } else {
      LOCK_BADGE_PATTERN.lastIndex = 0;
      runs.push(
        new TextRun({
          text: part,
          bold: options.bold,
          italics: options.italics,
          size,
          font: FONT_BODY,
          color: options.color ?? COLOR_NAVY
        })
      );
    }
  }

  return runs.length > 0
    ? runs
    : [new TextRun({ text: '', size, font: FONT_BODY, color: options.color ?? COLOR_NAVY })];
}

function createDraftBanner(lines: string[], isPrimaryCover: boolean): Table {
  const paragraphs = lines.map(
    (line, idx) =>
      new Paragraph({
        alignment: idx === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { before: 40, after: 40 },
        children: renderRichRuns(line, {
          size: idx === 0 ? (isPrimaryCover ? 22 : 18) : 17,
          bold: idx === 0,
          color: COLOR_RED_DARK
        })
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: {
              type: ShadingType.CLEAR,
              color: 'auto',
              fill: COLOR_AMBER_BG
            },
            margins: { top: 100, bottom: 100, left: 140, right: 140 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 12, color: COLOR_RED_BORDER },
              bottom: { style: BorderStyle.SINGLE, size: 12, color: COLOR_RED_BORDER },
              left: { style: BorderStyle.SINGLE, size: 24, color: COLOR_RED_BORDER },
              right: { style: BorderStyle.SINGLE, size: 12, color: COLOR_RED_BORDER }
            },
            children: paragraphs
          })
        ]
      })
    ]
  });
}

function createSectionTable(
  headers: string[],
  rows: string[][]
): Table {
  const colCount = Math.max(1, headers.length);
  const colWidthPct = Math.floor(100 / colCount);

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h) => {
      const cellOpts: ITableCellOptions = {
        width: { size: colWidthPct, type: WidthType.PERCENTAGE },
        shading: {
          type: ShadingType.CLEAR,
          color: 'auto',
          fill: COLOR_HEADER_BG
        },
        margins: { top: 80, bottom: 80, left: 100, right: 100 },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_HEADER_BG },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_HEADER_BG },
          left: { style: BorderStyle.SINGLE, size: 4, color: '475569' },
          right: { style: BorderStyle.SINGLE, size: 4, color: '475569' }
        },
        children: [
          new Paragraph({
            spacing: { before: 20, after: 20 },
            children: [
              new TextRun({
                text: h,
                bold: true,
                size: 18,
                font: FONT_BODY,
                color: 'FFFFFF'
              })
            ]
          })
        ]
      };
      return new TableCell(cellOpts);
    })
  });

  const bodyRows = rows.map((rowValues, rowIdx) => {
    const fill = rowIdx % 2 === 1 ? COLOR_ROW_ALT_BG : 'FFFFFF';
    return new TableRow({
      cantSplit: true,
      children: headers.map((_, colIdx) => {
        const cellText = rowValues[colIdx] ?? '';
        return new TableCell({
          width: { size: colWidthPct, type: WidthType.PERCENTAGE },
          shading: {
            type: ShadingType.CLEAR,
            color: 'auto',
            fill
          },
          margins: { top: 70, bottom: 70, left: 100, right: 100 },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
            left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
            right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
          },
          children: [
            new Paragraph({
              spacing: { before: 20, after: 20 },
              children: renderRichRuns(cellText, { size: 17, color: COLOR_NAVY })
            })
          ]
        });
      })
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows]
  });
}

function selectLanguageContent(ir: DocumentIR, section: DocumentSectionIR): {
  heading: string;
  paragraphs: string[];
  table?: { headers: string[]; rows: string[][] };
  bannerLines: string[];
} {
  if (ir.outputLanguage === 'tr') {
    return {
      heading: section.headingTr,
      paragraphs: section.paragraphsTr,
      table: section.table
        ? {
            headers: section.table.headersTr,
            rows: section.table.rows.map((r) => r.tr)
          }
        : undefined,
      bannerLines: [ir.watermarkTextTr]
    };
  }

  if (ir.outputLanguage === 'en') {
    return {
      heading: section.headingEn,
      paragraphs: section.paragraphsEn,
      table: section.table
        ? {
            headers: section.table.headersEn,
            rows: section.table.rows.map((r) => r.en)
          }
        : undefined,
      bannerLines: [ir.watermarkTextEn]
    };
  }

  // Bilingual TR + EN
  const maxParas = Math.max(section.paragraphsTr.length, section.paragraphsEn.length);
  const bilingualParas: string[] = [];
  for (let i = 0; i < maxParas; i++) {
    if (section.paragraphsTr[i]) bilingualParas.push(`[TR] ${section.paragraphsTr[i]}`);
    if (section.paragraphsEn[i]) bilingualParas.push(`[EN] ${section.paragraphsEn[i]}`);
  }

  const bilingualTable = section.table
    ? {
        headers: section.table.headersTr.map((hTr, idx) => {
          const hEn = section.table?.headersEn[idx] ?? '';
          return hTr === hEn ? hTr : `${hTr} / ${hEn}`;
        }),
        rows: section.table.rows.map((r) =>
          r.tr.map((cellTr, idx) => {
            const cellEn = r.en[idx] ?? '';
            return cellTr === cellEn ? cellTr : `${cellTr} / ${cellEn}`;
          })
        )
      }
    : undefined;

  return {
    heading: `${section.headingTr} / ${section.headingEn}`,
    paragraphs: bilingualParas,
    table: bilingualTable,
    bannerLines: [ir.watermarkTextTr, ir.watermarkTextEn]
  };
}

/**
 * Pins docx v9 CoreProperties created/modified XML timestamps to `compiledAtUtc`
 * so `docProps/core.xml` inside the OOXML archive is 100% deterministic.
 */
function pinCorePropertyTimestamps(doc: Document, compiledAtUtc: string): void {
  const iso = new Date(compiledAtUtc).toISOString();
  const coreProps = doc.CoreProperties as unknown as {
    root?: Array<{ rootKey?: string; root?: unknown[] }>;
  };

  if (!coreProps || !Array.isArray(coreProps.root)) {
    return;
  }

  for (const node of coreProps.root) {
    if (
      node &&
      (node.rootKey === 'dcterms:created' || node.rootKey === 'dcterms:modified') &&
      Array.isArray(node.root) &&
      node.root.length >= 2
    ) {
      node.root[1] = iso;
    }
  }
}

/**
 * Generates a deterministic, 4-layer legal-firewalled DOCX buffer from `DocumentIR`.
 * Byte-exact reproducibility is guaranteed across runs with identical inputs.
 */
export async function generateDeterministicDocx(ir: DocumentIR): Promise<Buffer> {
  const headerWarning =
    ir.outputLanguage === 'en'
      ? `PRELIMINARY DRAFT · UNAPPROVED ENGINEERING OUTPUT · Model: ${ir.modelCode} · Input SHA-256: ${ir.inputPayloadSha256.slice(0, 16)}`
      : `ÖN TASLAK (DRAFT) · ONAYSIZ MÜHENDİSLİK ÇIKTISI · Model: ${ir.modelCode} · Input SHA-256: ${ir.inputPayloadSha256.slice(0, 16)}`;

  const footerText =
    ir.outputLanguage === 'en'
      ? `TBK Art. 115-116 & Law No. 7223 | RulePack SHA-256: ${ir.rulePackSha256.slice(0, 16)} | Page `
      : `TBK m.115-116 & 7223 S.K. | RulePack SHA-256: ${ir.rulePackSha256.slice(0, 16)} | Sayfa `;

  const docChildren: Array<Paragraph | Table> = [];

  const brandLogo = decodeBrandLogo(ir.brandLogoBase64);
  if (brandLogo) {
    docChildren.push(
      new Paragraph({
        spacing: { before: 0, after: 100 },
        children: [
          new ImageRun({
            type: brandLogo.type,
            data: brandLogo.bytes,
            transformation: { width: 130, height: 48 }
          })
        ]
      })
    );
  }

  // Cover title block
  docChildren.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 80, after: 80 },
      children: [
        new TextRun({
          text: `${ir.productName} (${ir.modelCode})`,
          bold: true,
          size: 34,
          font: FONT_BODY,
          color: COLOR_NAVY
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 0, after: 140 },
      children: [
        new TextRun({
          text:
            ir.outputLanguage === 'en'
              ? `Deterministic Regulatory Technical File Draft | ${ir.manufacturerName} (Tax ID: ${ir.manufacturerVkn}) | ${ir.draftVersion}`
              : `Deterministik Mevzuat Teknik Dosya Taslağı | ${ir.manufacturerName} (VKN: ${ir.manufacturerVkn}) | ${ir.draftVersion}`,
          size: 21,
          color: COLOR_SLATE,
          font: FONT_BODY
        })
      ]
    })
  );

  const coverDisclaimerLines =
    ir.outputLanguage === 'tr'
      ? [ir.watermarkTextTr, ir.legalDisclaimerTr]
      : ir.outputLanguage === 'en'
        ? [ir.watermarkTextEn, ir.legalDisclaimerEn]
        : [ir.watermarkTextTr, ir.watermarkTextEn, ir.legalDisclaimerTr, ir.legalDisclaimerEn];

  docChildren.push(createDraftBanner(coverDisclaimerLines, true));
  docChildren.push(new Paragraph({ spacing: { before: 120, after: 80 }, children: [] }));

  for (let sIdx = 0; sIdx < ir.sections.length; sIdx++) {
    const section = ir.sections[sIdx];
    const localized = selectLanguageContent(ir, section);

    docChildren.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 220, after: 100 },
        pageBreakBefore: sIdx > 0 && sIdx % 2 === 0,
        children: [
          new TextRun({
            text: localized.heading,
            bold: true,
            size: 26,
            font: FONT_BODY,
            color: COLOR_NAVY
          })
        ]
      })
    );

    // Layer 3: High-contrast draft firewall notice box at top of every major section
    docChildren.push(createDraftBanner(localized.bannerLines, false));
    docChildren.push(new Paragraph({ spacing: { before: 60, after: 40 }, children: [] }));

    for (const para of localized.paragraphs) {
      docChildren.push(
        new Paragraph({
          spacing: { before: 60, after: 80 },
          children: renderRichRuns(para, { size: 20, color: COLOR_NAVY })
        })
      );
    }

    if (localized.table && localized.table.headers.length > 0) {
      docChildren.push(createSectionTable(localized.table.headers, localized.table.rows));
      docChildren.push(new Paragraph({ spacing: { before: 100, after: 80 }, children: [] }));
    }
  }

  const doc = new Document({
    creator: `ISOHACCP Deterministic Compiler (${ir.manufacturerName})`,
    lastModifiedBy: `ISOHACCP Compiler ${ir.draftVersion}`,
    title: `DRAFT Technical File - ${ir.productName} (${ir.modelCode})`,
    subject: `CE / HACCP / ISO 9001:2026 Draft | VKN: ${ir.manufacturerVkn}`,
    description: `Draft=${ir.draftVersion}; InputSHA256=${ir.inputPayloadSha256}; RulePackSHA256=${ir.rulePackSha256}; CompiledAtUtc=${ir.compiledAtUtc}; VKN=${ir.manufacturerVkn}; UnresolvedLocks=${ir.unresolvedLockCount}`,
    keywords: 'CE, EU DoC, 2023/1230, ISO 12100, ISO 13849-1, HACCP, ISO 9001:2026, DRAFT',
    revision: 1,
    customProperties: [
      { name: 'isohaccp_draft_version', value: ir.draftVersion },
      { name: 'isohaccp_input_payload_sha256', value: ir.inputPayloadSha256 },
      { name: 'isohaccp_rule_pack_sha256', value: ir.rulePackSha256 },
      { name: 'isohaccp_compiled_at_utc', value: ir.compiledAtUtc },
      { name: 'isohaccp_manufacturer_vkn', value: ir.manufacturerVkn },
      { name: 'isohaccp_unresolved_lock_count', value: String(ir.unresolvedLockCount) }
    ],
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width in twips
              height: 16838 // A4 height in twips
            },
            margin: {
              top: 1134,
              bottom: 1134,
              left: 1020,
              right: 1020
            }
          }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_RED_BORDER }
                },
                spacing: { after: 80 },
                children: [
                  new TextRun({
                    text: headerWarning,
                    bold: true,
                    size: 16,
                    font: FONT_BODY,
                    color: COLOR_RED_DARK
                  })
                ]
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER }
                },
                spacing: { before: 80 },
                children: [
                  new TextRun({
                    text: footerText,
                    size: 16,
                    font: FONT_BODY,
                    color: COLOR_SLATE
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    font: FONT_BODY,
                    color: COLOR_SLATE
                  }),
                  new TextRun({
                    text: ' / ',
                    size: 16,
                    font: FONT_BODY,
                    color: COLOR_SLATE
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    font: FONT_BODY,
                    color: COLOR_SLATE
                  })
                ]
              })
            ]
          })
        },
        children: docChildren
      }
    ]
  });

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Injects a Word/LibreOffice compatible VML 45-degree diagonal draft watermark into header1.xml
 * (Layer 4 visual parity with PDF) while preserving byte-level zip timestamp determinism.
 */
function injectVmlDiagonalWatermark(docxBuffer: Buffer, ir: DocumentIR): Buffer {
  const files = unzipSync(new Uint8Array(docxBuffer));
  const headerKey = Object.keys(files)
    .filter((k) => /^word\/header\d*\.xml$/.test(k))
    .sort()[0];

  if (headerKey) {
    let headerXml = strFromU8(files[headerKey]);
    if (!headerXml.includes('xmlns:v=')) {
      headerXml = headerXml.replace(
        '<w:hdr ',
        '<w:hdr xmlns:v="urn:schemas-microsoft-com:vml" '
      );
    }
    if (!headerXml.includes('xmlns:o=')) {
      headerXml = headerXml.replace(
        '<w:hdr ',
        '<w:hdr xmlns:o="urn:schemas-microsoft-com:office:office" '
      );
    }

    const watermarkLabel = escapeXmlAttr(
      ir.outputLanguage === 'en' ? 'DRAFT - NOT AN OFFICIAL DOCUMENT' : 'TASLAK - RESMİ BELGE DEĞİLDİR'
    );

    const vmlParagraph =
      `<w:p><w:r><w:pict>` +
      `<v:shapetype id="_x0000_t136" coordsize="21600,21600" o:spt="136" adj="10800" path="m@7,l@8,m@5,21600l@6,21600e">` +
      `<v:formulas><v:f eqn="sum #0 0 10800"/><v:f eqn="prod #0 2 1"/><v:f eqn="sum 21600 0 @1"/><v:f eqn="sum 0 0 @2"/><v:f eqn="sum 21600 0 @3"/><v:f eqn="if @0 @3 0"/><v:f eqn="if @0 21600 @1"/><v:f eqn="if @0 0 @2"/><v:f eqn="if @0 @4 21600"/><v:f eqn="mid @5 @6"/><v:f eqn="mid @8 @5"/><v:f eqn="mid @7 @8"/><v:f eqn="mid @6 @7"/><v:f eqn="sum @6 0 @5"/></v:formulas>` +
      `<v:path textpathok="t" o:connecttype="custom" o:connectlocs="@9,0;@10,10800;@11,21600;@12,10800" o:connectangles="270,180,90,0"/>` +
      `<v:textpath on="t" fitshape="t"/><v:handles><v:h position="#0,bottomRight" xrange="6629,14971"/></v:handles>` +
      `<o:lock v:ext="edit" text="t" shapetype="t"/></v:shapetype>` +
      `<v:shape id="PowerPlusWaterMarkObject357476642" o:spid="_x0000_s2049" type="#_x0000_t136" ` +
      `style="position:absolute;margin-left:0;margin-top:0;width:468pt;height:117pt;rotation:315;z-index:-251657216;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" ` +
      `o:allowincell="f" fillcolor="#dc2626" stroked="f">` +
      `<v:fill opacity=".16"/><v:textpath style="font-family:&quot;Calibri&quot;;font-size:1pt" string="${watermarkLabel}"/>` +
      `</v:shape></w:pict></w:r></w:p>`;

    headerXml = headerXml.replace('</w:hdr>', `${vmlParagraph}</w:hdr>`);
    files[headerKey] = strToU8(headerXml);
  }

  // Ensure deterministic drawing object IDs across repeated invocations (docx uses a global counter for wp:docPr)
  if (files['word/document.xml']) {
    let docPrCounter = 0;
    let docXml = strFromU8(files['word/document.xml']);
    docXml = docXml.replace(/<wp:docPr id="\d+"/g, () => `<wp:docPr id="${++docPrCounter}"`);
    files['word/document.xml'] = strToU8(docXml);
  }

  const sortedEntries: Record<string, Uint8Array> = {};
  for (const key of Object.keys(files).sort()) {
    sortedEntries[key] = files[key];
  }
  const repacked = zipSync(sortedEntries, {
    level: 6,
    mtime: new Date(ir.compiledAtUtc)
  });
  return Buffer.from(repacked);
}

  pinCorePropertyTimestamps(doc, ir.compiledAtUtc);

  const rawBuffer = await Packer.toBuffer(doc);
  const watermarked = injectVmlDiagonalWatermark(Buffer.from(rawBuffer), ir);
  return normalizeZipTimestamps(watermarked, ir.compiledAtUtc);
}
