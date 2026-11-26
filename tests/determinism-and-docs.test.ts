import { describe, expect, it } from 'vitest';
import mammoth from 'mammoth';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { compileComplianceDag, type ProductParameterVector } from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { buildDocumentIR } from '../backend/src/compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../backend/src/compiler/docxGenerator.js';
import { generateDeterministicPdf } from '../backend/src/compiler/pdfGenerator.js';

const TURKISH_TEST_VECTOR: ProductParameterVector = {
  productName: 'Özel Çelik Yoğurt ve Peynir İşleme Kazanı ğĞıİşŞçÇöÖüÜ',
  modelCode: 'YOG-316L-500',
  serialPrefix: 'SN-2027-TR',
  manufacturerName: 'Gaziantep Endüstriyel Gıda Makineleri Şti.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Başpınar 2. OSB, Gaziantep / Türkiye',
  marketDate: '2027-02-20',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 7.5,
  ipRating: 'IP66',
  hasElectronicControl: true,
  hasRadioModule: true,
  radioProtocols: ['Wi-Fi', 'BLE'],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 2.5,
  vesselVolumeL: 250,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: true,
  isFoodProcessFacility: true,
  foodContactMaterials: ['AISI 316L', 'PTFE'],
  processTempC: 95,
  hygieneZone: 'food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Kapak İnterlok Emniyet Devresi'
  },
  haccpSteps: [],
  iso9001Checklist: {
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
  },
  bomRows: [],
  outputLanguage: 'bilingual'
};

describe('Bit-Level Determinism, Turkish Unicode Typography & 4-Layer Watermarks', () => {
  it('produces byte-for-byte identical DOCX and PDF buffers with full Turkish glyphs and XMP/watermark seals', async () => {
    const fixedTimestamp = '2026-11-25T12:00:00.000Z';
    const dag = compileComplianceDag(
      TURKISH_TEST_VECTOR,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const ir1 = buildDocumentIR(TURKISH_TEST_VECTOR, dag, fixedTimestamp);
    const ir2 = buildDocumentIR(TURKISH_TEST_VECTOR, dag, fixedTimestamp);

    const [docx1, docx2, pdf1, pdf2] = await Promise.all([
      generateDeterministicDocx(ir1),
      generateDeterministicDocx(ir2),
      generateDeterministicPdf(ir1),
      generateDeterministicPdf(ir2)
    ]);

    expect(docx1.length).toBeGreaterThan(5000);
    expect(pdf1.length).toBeGreaterThan(10000);
    expect(Buffer.compare(docx1, docx2)).toBe(0);
    expect(Buffer.compare(pdf1, pdf2)).toBe(0);

    // Verify DOCX text preserves Turkish glyphs & locks
    const docxText = (await mammoth.extractRawText({ buffer: docx1 })).value;
    expect(docxText).toContain('ğĞıİşŞçÇöÖüÜ');
    expect(docxText).toContain('YOG-316L-500');
    expect(docxText).toContain('TEST_RAPORU_GEREKLİ');
    expect(docxText).toContain(ir1.inputPayloadSha256);

    // Verify PDF header, XMP metadata XML packet, and extracted page text
    const pdfRawStr = pdf1.toString('latin1');
    expect(pdfRawStr.startsWith('%PDF-')).toBe(true);
    expect(pdfRawStr).toContain('/Metadata');

    const pdfDoc = await getDocument({
      data: new Uint8Array(pdf1),
      useWorkerFetch: false,
      isEvalSupported: false,
      verbosity: 0
    }).promise;
    expect(pdfDoc.numPages).toBeGreaterThanOrEqual(2);

    const meta = await pdfDoc.getMetadata();
    const xmpStr = JSON.stringify(meta.metadata?.getAll() ?? {}) + '\n' + pdf1.toString('utf8');
    expect(xmpStr).toContain(ir1.inputPayloadSha256);
    expect(xmpStr).toContain(ir1.rulePackSha256);

    let fullPdfText = '';
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      fullPdfText += content.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
    }
    await pdfDoc.destroy();

    expect(fullPdfText).toContain('ğĞıİşŞçÇöÖüÜ');
    expect(fullPdfText).toContain('TASLAK - RESMİ BELGE DEĞİLDİR');
    expect(fullPdfText).toContain('TEST_RAPORU_GEREKLİ');
  });

  it('localizes PDF header, footer, and diagonal watermark to English when outputLanguage=en', async () => {
    const enVector: ProductParameterVector = { ...TURKISH_TEST_VECTOR, outputLanguage: 'en' };
    const dag = compileComplianceDag(
      enVector,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const ir = buildDocumentIR(enVector, dag, '2026-11-25T12:00:00.000Z');
    const pdfBuf = await generateDeterministicPdf(ir);

    const pdfDoc = await getDocument({
      data: new Uint8Array(pdfBuf),
      useWorkerFetch: false,
      isEvalSupported: false,
      verbosity: 0
    }).promise;
    let text = '';
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((it) => ('str' in it ? it.str : '')).join(' ') + '\n';
    }
    await pdfDoc.destroy();

    const normalized = text.replace(/\s+/g, ' ');
    expect(normalized).toContain('DRAFT - NOT AN OFFICIAL DOCUMENT');
    expect(normalized).toContain('Law No. 7223 & TCO Art.115-116');
  });
});
