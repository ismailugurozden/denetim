import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import mammoth from 'mammoth';
import { PDFDocument, PDFName } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { Resvg } from '@resvg/resvg-js';
import jsQR from 'jsqr';
import { Validation, Spec } from '@cyclonedx/cyclonedx-library';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import addFormatsDraft2019 from 'ajv-formats-draft2019';
import { ProductParameterVectorSchema, type ProductParameterVector } from '@isohaccp/compiler-core';
import { buildApp, type BuiltApp } from '../backend/src/app.js';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function sha256Hex(buf: Uint8Array | Buffer | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

const PRODUCT_X_VECTOR: ProductParameterVector = ProductParameterVectorSchema.parse({
  productName: 'X-380 Wi-Fi Gıda Karıştırma Makinesi ŞİÜĞÇÖ',
  modelCode: 'X-380-WF',
  serialPrefix: 'SN-2027-X380',
  manufacturerName: 'Anadolu Proses Makine San. A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'İvedik OSB, Yenimahalle, Ankara / Türkiye',
  marketDate: '2027-03-01',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 380,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 5.5,
  ipRating: 'IP66',
  hasElectronicControl: true,
  hasRadioModule: true,
  radioProtocols: ['Wi-Fi 2.4GHz'],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 0,
  vesselVolumeL: 0,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: true,
  isFoodProcessFacility: true,
  foodContactMaterials: ['AISI 316L', 'PTFE'],
  processTempC: 85,
  hygieneZone: 'food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Kazan Kapağı İnterlok & Acil Stop Devresi'
  },
  haccpSteps: [],
  iso9001Checklist: {
    hasClimateChangeAssessment: true,
    hasQualityCultureProgram: true,
    hasDigitalTraceabilityMatrix: true,
    hasCalibrationRecords: true,
    hasInternalAuditSchedule: true,
    hasManagementReviewInputs: true,
    hasSupplierEvaluation: true,
    hasDesignVerificationPlan: true,
    hasRiskOpportunityRegister: true,
    hasNonconformityCapaLog: true
  },
  bomRows: [
    {
      partCode: 'MTR-380-5K5',
      name: '3-Phase Stainless Mixer Drive Motor 380VAC 5.5kW',
      quantity: 1,
      unit: 'pcs',
      voltageAcV: 380,
      category: 'drive_actuator'
    },
    {
      partCode: 'PLC-SF-20',
      name: 'Safety PLC Controller with Embedded Firmware',
      quantity: 1,
      unit: 'pcs',
      voltageDcV: 24,
      safetyComponent: true,
      category: 'control_electronics'
    },
    {
      partCode: 'WIFI-MOD-24',
      name: 'Industrial Wi-Fi 2.4GHz Telemetry Module',
      quantity: 1,
      unit: 'pcs',
      voltageDcV: 3.3,
      isRadioTransceiver: true,
      category: 'radio_wireless'
    },
    {
      partCode: 'BOWL-316L',
      name: 'AISI 316L Mixing Vessel Bowl',
      quantity: 1,
      unit: 'pcs',
      material: 'AISI 316L',
      category: 'food_contact_material'
    },
    {
      partCode: 'SEAL-PTFE-01',
      name: 'FDA/EC 1935 PTFE Shaft Seal',
      quantity: 2,
      unit: 'pcs',
      material: 'PTFE',
      category: 'food_contact_material'
    }
  ],
  outputLanguage: 'bilingual'
});

describe('Product X Full End-to-End Dossier Simulation & Artifact Verification', () => {
  let built: BuiltApp;

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      dataDir: 'memory://',
      staffDbMode: 'sqlite',
      staffDataDir: ':memory:'
    });
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('compiles Product X end-to-end and verifies all 5 deliverables, legal gates, QR decode, CycloneDX v1.5, ZIP & tamper rejection', async () => {
    // 1. Legal gates: VKN & registration acceptance
    const vknTests: Array<{ vkn: string; status: number }> = [];
    for (const badVkn of ['', '123456789', '1234567891']) {
      const r = await built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: `vkn-${badVkn || 'empty'}@xmakine.com.tr`,
          password: 'Password!2026',
          fullName: 'Test Kullanici',
          companyName: 'X Makine San. A.Ş.',
          vkn: badVkn,
          address: 'İvedik OSB Ankara',
          acceptedTtk18: true,
          acceptedTbk115: true
        }
      });
      expect(r.statusCode).toBe(400);
      vknTests.push({ vkn: badVkn, status: r.statusCode });
    }

    const noTbkReg = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'notbk@xmakine.com.tr',
        password: 'Password!2026',
        fullName: 'Test Kullanici',
        companyName: 'X Makine San. A.Ş.',
        vkn: '1234567890',
        address: 'İvedik OSB Ankara',
        acceptedTtk18: true,
        acceptedTbk115: false
      }
    });
    expect(noTbkReg.statusCode).toBe(400);

    const regRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'lead@anadoluproses.com.tr',
        password: 'StrongPassword!2026',
        fullName: 'Ahmet Demir',
        companyName: 'Anadolu Proses Makine San. A.Ş.',
        vkn: '1234567890',
        address: 'İvedik OSB, Yenimahalle, Ankara / Türkiye',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regRes.statusCode).toBe(201);
    const token = regRes.json().token as string;

    // Compile Product X
    const compRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${token}` },
      payload: { vector: PRODUCT_X_VECTOR }
    });
    expect(compRes.statusCode).toBe(201);
    const compiledDraft = compRes.json().draft;
    const draftId = compiledDraft.draftId as string;
    const inputPayloadSha256 = compiledDraft.inputPayloadSha256 as string;
    const rulePackSha256 = compiledDraft.rulePackSha256 as string;

    // Pre-clickwrap gates
    const preDownloadStatuses: Record<string, number> = {};
    for (const fmt of ['docx', 'pdf', 'zip', 'svg', 'sbom']) {
      const res = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftId}/download/${fmt}`,
        headers: { authorization: `Bearer ${token}` }
      });
      expect(res.statusCode).toBe(403);
      preDownloadStatuses[fmt] = res.statusCode;
    }

    const preNameplate = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/nameplate.svg`,
      headers: { authorization: `Bearer ${token}` }
    });
    preDownloadStatuses['nameplate.svg'] = preNameplate.statusCode;

    const preSbom = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/sbom.json`,
      headers: { authorization: `Bearer ${token}` }
    });
    preDownloadStatuses['sbom.json'] = preSbom.statusCode;

    // Invalid Clickwrap attempts
    const badCapSign = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: false,
        confirmedVkn: '1234567890'
      }
    });
    expect(badCapSign.statusCode).toBeGreaterThanOrEqual(400);
    expect(badCapSign.statusCode).toBeLessThan(500);

    const badVknSign = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1111111114'
      }
    });
    expect(badVknSign.statusCode).toBeGreaterThanOrEqual(400);
    expect(badVknSign.statusCode).toBeLessThan(500);

    // Valid Clickwrap signature
    const signRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1234567890'
      }
    });
    expect(signRes.statusCode).toBe(200);
    const ledgerEntry = signRes.json().ledgerEntry;

    // 2. Download all 5 artifacts & verify X-Document-Sha256 headers
    const docxRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/docx`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(docxRes.statusCode).toBe(200);
    const docxBytes = new Uint8Array(docxRes.rawPayload);
    const docxSha256 = sha256Hex(docxBytes);
    expect(docxRes.headers['x-document-sha256']).toBe(docxSha256);

    const pdfRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/pdf`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(pdfRes.statusCode).toBe(200);
    const pdfBytes = new Uint8Array(pdfRes.rawPayload);
    const pdfSha256 = sha256Hex(pdfBytes);
    expect(pdfRes.headers['x-document-sha256']).toBe(pdfSha256);

    const svgRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/nameplate.svg`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(svgRes.statusCode).toBe(200);
    const svgText = svgRes.body;

    const sbomRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/sbom.json`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(sbomRes.statusCode).toBe(200);
    const sbomText = sbomRes.body;
    const sbomSha256 = sha256Hex(sbomText);
    expect(sbomRes.headers['x-document-sha256']).toBe(sbomSha256);

    const zipRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(zipRes.statusCode).toBe(200);
    const zipBytes = new Uint8Array(zipRes.rawPayload);
    const zipSha256 = sha256Hex(zipBytes);
    expect(zipRes.headers['x-document-sha256']).toBe(zipSha256);

    // 3. DOCX Inspection
    const docxText = (await mammoth.extractRawText({ buffer: Buffer.from(docxBytes) })).value;
    const expectedHeadings = [
      '1. Kapak, Kriptografik İzlenebilirlik ve Yasal Taslak Güvenlik Duvarı',
      '2. AB Uygunluk Beyanı (EU DoC) Taslağı ve Karşılıklı Dışlama Matrisi',
      '3. EN ISO 12100 Risk Değerlendirme Matrisi ve EN ISO 13849-1 Emniyet Fonksiyonu (PLr)',
      '4. Gıda Güvenliği / HACCP CCP & OPRP Planı ve EN 1672-2 Hijyenik Tasarım',
      '5. ISO 9001:2026 Geçiş ve Boşluk Analizi Matrisi (Madde 4.1–10.3)',
      '6. Basınçlı Ekipmanlar (PED), ATEX ve Malzeme Listesi (BOM) Teknik Özeti',
      '7. Zorunlu Kanıt Kilitleri Listesi (Kilitli ve Açık Doğrulama Kapıları)'
    ];
    for (const h of expectedHeadings) {
      expect(docxText).toContain(h);
    }
    expect(docxText).not.toContain('4. Gıda Güvenliği / HACCP Planı ve EN 1672-2 Hijyenik Tasarım (Uygulanmaz / N/A)');
    const sec08Present = docxText.includes('8. Faz 2 Küresel Standartlar');

    const sectionWordCounts: Record<string, number> = {};
    const positions = expectedHeadings.map((h) => ({ h, idx: docxText.indexOf(h) }));
    for (let i = 0; i < positions.length; i++) {
      const start = positions[i].idx;
      const end = i + 1 < positions.length ? positions[i + 1].idx : docxText.length;
      const slice = docxText.slice(start, end);
      const wc = slice.trim().split(/\s+/).filter(Boolean).length;
      sectionWordCounts[`sec-0${i + 1}`] = wc;
      expect(wc).toBeGreaterThanOrEqual(40);
    }

    const docxXmlParts = unzipSync(docxBytes);
    const docXml = strFromU8(docxXmlParts['word/document.xml']);
    const tableCount = (docXml.match(/<w:tbl\b/g) || []).length;
    expect(tableCount).toBeGreaterThanOrEqual(7);

    const headerFiles = Object.keys(docxXmlParts).filter((k) => /^word\/header\d*\.xml$/.test(k));
    const footerFiles = Object.keys(docxXmlParts).filter((k) => /^word\/footer\d*\.xml$/.test(k));
    expect(headerFiles.length).toBeGreaterThan(0);
    expect(footerFiles.length).toBeGreaterThan(0);
    const combinedHeaders = headerFiles.map((k) => strFromU8(docxXmlParts[k])).join('\n');
    expect(combinedHeaders).toContain('ÖN TASLAK');
    expect(combinedHeaders).toContain(inputPayloadSha256.slice(0, 16));

    const allDocxXml = Object.entries(docxXmlParts)
      .filter(([k]) => k.endsWith('.xml'))
      .map(([, v]) => strFromU8(v))
      .join('\n');
    const docxHasDiagonalWatermark = /PowerPlusWaterMarkObject|v:shape|w:pict/.test(allDocxXml);
    expect(docxHasDiagonalWatermark).toBe(true);
    const docxHasCustomXml = Boolean(docxXmlParts['docProps/custom.xml']);

    // 4. PDF Inspection
    const pdfDoc = await getDocument({
      data: new Uint8Array(pdfBytes),
      useWorkerFetch: false,
      isEvalSupported: false,
      verbosity: 0
    }).promise;
    const pdfPageCount = pdfDoc.numPages;
    expect(pdfPageCount).toBeGreaterThanOrEqual(4);
    for (let i = 1; i <= pdfPageCount; i++) {
      const page = await pdfDoc.getPage(i);
      const tc = await page.getTextContent();
      const pageText = tc.items.map((it) => ('str' in it ? String(it.str) : '')).join(' ');
      expect(pageText).toContain('ÖN TASLAK');
      expect(pageText).toContain('TASLAK - RESMİ BELGE DEĞİLDİR');
    }
    await pdfDoc.destroy();

    const pdfLatin1 = Buffer.from(pdfBytes).toString('latin1');
    expect(pdfLatin1).toContain('<x:xmpmeta');
    expect(pdfLatin1).toContain(inputPayloadSha256);
    expect(pdfLatin1).toContain(rulePackSha256);

    const loadedPdf = await PDFDocument.load(pdfBytes);
    const metadataEntry = loadedPdf.catalog.get(PDFName.of('Metadata'));
    expect(metadataEntry).toBeDefined();

    // 5. SVG Nameplate + QR PNG render & jsQR decode
    const expectedVerifyUrl = `http://127.0.0.1:5173/#/verify/${inputPayloadSha256}`;
    expect(svgText).toContain('X-380-WF');
    expect(svgText).toContain('380');
    expect(svgText).toContain('(EC) 1935/2004');
    expect(svgText).toContain('2011/65/EU + (EU) 2015/863');
    expect(svgText).toContain(inputPayloadSha256.slice(0, 16).toUpperCase());

    const postSvgDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/svg`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(postSvgDl.statusCode).toBe(200);
    expect(postSvgDl.headers['x-document-sha256']).toBeTruthy();

    const postSbomDl = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/sbom`,
      headers: { authorization: `Bearer ${token}` }
    });
    expect(postSbomDl.statusCode).toBe(200);
    expect(postSbomDl.headers['x-document-sha256']).toBe(sbomSha256);

    let decodedQrText: string | null = null;
    let qrPngBuffer: Buffer | null = null;
    let qrDecodeZoom = 4;
    for (const zoom of [4, 6, 8]) {
      const rendered = new Resvg(svgText, {
        fitTo: { mode: 'zoom', value: zoom },
        background: '#ffffff'
      }).render();
      const qr = jsQR(new Uint8ClampedArray(rendered.pixels), rendered.width, rendered.height);
      if (qr?.data) {
        decodedQrText = qr.data;
        qrPngBuffer = Buffer.from(rendered.asPng());
        qrDecodeZoom = zoom;
        break;
      }
    }
    expect(decodedQrText).toBe(expectedVerifyUrl);

    // 6. CycloneDX v1.5 Strict Validation
    let sbomValidationPath = 'JsonStrictValidator';
    let sbomErrors: unknown = null;
    try {
      const validator = new Validation.JsonStrictValidator(Spec.Version.v1dot5);
      sbomErrors = await validator.validate(sbomText);
    } catch {
      sbomValidationPath = 'Ajv+CycloneDX1.5Schema';
      const schemaDir = path.join(ROOT_DIR, 'node_modules', '@cyclonedx', 'cyclonedx-library', 'res', 'schema');
      const bomSchema = JSON.parse(fs.readFileSync(path.join(schemaDir, 'bom-1.5.SNAPSHOT.schema.json'), 'utf8'));
      const spdxSchema = JSON.parse(fs.readFileSync(path.join(schemaDir, 'spdx.SNAPSHOT.schema.json'), 'utf8'));
      const jsfSchema = JSON.parse(fs.readFileSync(path.join(schemaDir, 'jsf-0.82.SNAPSHOT.schema.json'), 'utf8'));
      const ajv = new Ajv({ strict: false, allErrors: true });
      addFormats(ajv);
      addFormatsDraft2019(ajv);
      ajv.addSchema(spdxSchema);
      ajv.addSchema(jsfSchema);
      const validate = ajv.compile(bomSchema);
      const parsed = JSON.parse(sbomText);
      const valid = validate(parsed);
      sbomErrors = valid ? null : validate.errors;
    }
    expect(sbomErrors).toBeNull();

    const sbomParsed = JSON.parse(sbomText) as {
      components: Array<{ 'bom-ref': string; name: string; type: string; purl?: string }>;
    };
    const purls = sbomParsed.components.map((c) => c.purl || '');
    const syntheticAt100Count = purls.filter((p) => p.endsWith('@1.0.0')).length;
    expect(syntheticAt100Count).toBe(0);

    // 7. ZIP Package Verification
    const zipEntries = unzipSync(zipBytes);
    const actualZipNames = Object.keys(zipEntries).sort();
    const expectedZipNames = [
      '01_X-380-WF_Technical_Dossier.pdf',
      '02_X-380-WF_Technical_Dossier.docx',
      '03_CE_Nameplate_DPP.svg',
      '04_CRA_Software_BOM.cdx.json',
      '05_Audit_Ledger_Certificate.json'
    ].sort();
    expect(actualZipNames).toEqual(expectedZipNames);

    expect(sha256Hex(zipEntries['01_X-380-WF_Technical_Dossier.pdf'])).toBe(pdfSha256);
    expect(sha256Hex(zipEntries['02_X-380-WF_Technical_Dossier.docx'])).toBe(docxSha256);

    const certJson = JSON.parse(strFromU8(zipEntries['05_Audit_Ledger_Certificate.json'])) as {
      pdfSha256: string;
      docxSha256: string;
      inputPayloadSha256: string;
      sbomSha256: string;
      ledger: { ledgerRecordHash: string } | null;
    };
    expect(certJson.pdfSha256).toBe(pdfSha256);
    expect(certJson.docxSha256).toBe(docxSha256);
    expect(certJson.inputPayloadSha256).toBe(inputPayloadSha256);
    expect(certJson.sbomSha256).toBe(sbomSha256);

    // 8. Public Verify + 1-byte tamper tests
    const verifyPdf = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${pdfSha256}` });
    expect(verifyPdf.statusCode).toBe(200);
    expect(verifyPdf.json().verified).toBe(true);
    expect(verifyPdf.json().matchedField).toBe('pdf_sha256');

    const verifyDocx = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${docxSha256}` });
    expect(verifyDocx.statusCode).toBe(200);
    expect(verifyDocx.json().verified).toBe(true);
    expect(verifyDocx.json().matchedField).toBe('docx_sha256');

    const verifyLedger = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/verify/${ledgerEntry.ledgerRecordHash}`
    });
    expect(verifyLedger.statusCode).toBe(200);
    expect(verifyLedger.json().verified).toBe(true);
    expect(verifyLedger.json().matchedField).toBe('ledger_record_hash');

    const tamperedPdf = new Uint8Array(pdfBytes);
    tamperedPdf[Math.floor(tamperedPdf.length / 2)] ^= 0xff;
    const tamperedPdfHash = sha256Hex(tamperedPdf);
    const verifyTamperedPdf = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/verify/${tamperedPdfHash}`
    });
    expect(verifyTamperedPdf.statusCode).toBe(200);
    expect(verifyTamperedPdf.json().verified).toBe(false);

    const tamperedDocx = new Uint8Array(docxBytes);
    tamperedDocx[Math.floor(tamperedDocx.length / 2)] ^= 0xff;
    const tamperedDocxHash = sha256Hex(tamperedDocx);
    const verifyTamperedDocx = await built.app.inject({
      method: 'GET',
      url: `/api/v1/public/verify/${tamperedDocxHash}`
    });
    expect(verifyTamperedDocx.statusCode).toBe(200);
    expect(verifyTamperedDocx.json().verified).toBe(false);

    const auditViewSource = fs.readFileSync(
      path.join(ROOT_DIR, 'frontend', 'src', 'components', 'AuditLedgerView.tsx'),
      'utf8'
    );
    const clientSideDragDropSha256 = auditViewSource.includes("crypto.subtle.digest('SHA-256'");
    expect(clientSideDragDropSha256).toBe(true);

    // Optional artifact output for external inspection
    const outDir = process.env.PRODUCT_X_OUT_DIR;
    if (outDir) {
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'X-380-WF_Dossier.docx'), docxBytes);
      fs.writeFileSync(path.join(outDir, 'X-380-WF_Dossier.pdf'), pdfBytes);
      fs.writeFileSync(path.join(outDir, 'X-380-WF_Nameplate_DPP.svg'), svgText, 'utf8');
      if (qrPngBuffer) {
        fs.writeFileSync(path.join(outDir, 'X-380-WF_Nameplate_DPP.png'), qrPngBuffer);
      }
      fs.writeFileSync(path.join(outDir, 'X-380-WF_CRA_SBOM.cdx.json'), sbomText, 'utf8');
      fs.writeFileSync(path.join(outDir, 'X-380-WF_Bundle.zip'), zipBytes);
      fs.writeFileSync(
        path.join(outDir, 'product-x-report.json'),
        JSON.stringify(
          {
            draftId,
            inputPayloadSha256,
            rulePackSha256,
            docxSha256,
            pdfSha256,
            sbomSha256,
            zipSha256,
            ledgerRecordHash: ledgerEntry.ledgerRecordHash,
            legalGates: {
              vknTests,
              noTbkRegisterStatus: noTbkReg.statusCode,
              preDownloadStatuses,
              badCapSignStatus: badCapSign.statusCode,
              badVknSignStatus: badVknSign.statusCode,
              validSignStatus: signRes.statusCode
            },
            docx: {
              byteLength: docxBytes.byteLength,
              sectionWordCounts,
              sec08Present,
              tableCount,
              headerFiles,
              footerFiles,
              docxHasDiagonalWatermark,
              docxHasCustomXml
            },
            pdf: {
              byteLength: pdfBytes.byteLength,
              pageCount: pdfPageCount,
              hasXmpStream: true
            },
            nameplate: {
              decodedQrText,
              qrDecodeZoom,
              expectedVerifyUrl
            },
            sbom: {
              validationPath: sbomValidationPath,
              validationErrors: sbomErrors,
              componentCount: sbomParsed.components.length,
              purls,
              syntheticAt100Count
            },
            zip: {
              byteLength: zipBytes.byteLength,
              entries: actualZipNames
            },
            publicVerify: {
              pdfVerified: verifyPdf.json().verified,
              docxVerified: verifyDocx.json().verified,
              ledgerVerified: verifyLedger.json().verified,
              tamperedPdfVerified: verifyTamperedPdf.json().verified,
              tamperedDocxVerified: verifyTamperedDocx.json().verified,
              clientSideDragDropSha256
            }
          },
          null,
          2
        ),
        'utf8'
      );
    }
  }, 120000);
});
