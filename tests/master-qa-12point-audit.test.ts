import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import mammoth from 'mammoth';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import QRCode from 'qrcode';
import {
  canonicalSha256,
  compileComplianceDag,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11, SUPERSEDED_STANDARDS_REGISTRY } from '@isohaccp/rule-packs';
import { buildApp, type BuiltApp } from '../backend/src/app.js';
import { buildDocumentIR } from '../backend/src/compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../backend/src/compiler/docxGenerator.js';
import { generateDeterministicPdf } from '../backend/src/compiler/pdfGenerator.js';

const QA_VECTOR_BASE: ProductParameterVector = {
  productName: 'Endüstriyel Çift Cidarlı Yoğurt & Sos Karıştırıcı ŞİÜĞÇÖ',
  modelCode: 'QA-380-R',
  serialPrefix: 'SN-2027-QA',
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
  powerKw: 6.0,
  ipRating: 'IP66',
  hasElectronicControl: true,
  hasRadioModule: true,
  radioProtocols: ['Wi-Fi 2.4GHz', 'BLE 5.0'],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 4.5,
  vesselVolumeL: 120,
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
    safetyFunctionName: 'Kapak İnterlok & Acil Stop Devresi'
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
      partCode: 'PLC-QA1',
      name: 'Safety PLC Firmware v4.0',
      quantity: 1,
      unit: 'pcs',
      voltageDcV: 24,
      safetyComponent: true,
      category: 'control_electronics'
    },
    {
      partCode: 'RF-QA2',
      name: 'Wi-Fi / BLE Industrial Transceiver',
      quantity: 1,
      unit: 'pcs',
      voltageDcV: 3.3,
      isRadioTransceiver: true,
      category: 'radio_wireless'
    }
  ],
  outputLanguage: 'bilingual'
};

describe('Master 12-Point Commercial QA Audit Suite', () => {
  let built: BuiltApp;
  let tokenA = '';
  let tokenB = '';
  let tenantAId = '';
  let tenantBId = '';

  beforeAll(async () => {
    built = await buildApp({
      dbMode: 'postgres',
      staffDbMode: 'postgres',
      dataDir: 'memory://',
      staffDataDir: 'memory://'
    });

    const regA = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'qa-company-a@anadoluproses.com.tr',
        password: 'QaStrongPassword!2026',
        fullName: 'Baş Mühendis A',
        companyName: 'Anadolu Proses Makine San. A.Ş.',
        vkn: '1234567890',
        address: 'İvedik OSB, Ankara',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regA.statusCode).toBe(201);
    tokenA = regA.json().token as string;
    tenantAId = regA.json().tenant.id as string;

    const regB = await built.app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'qa-company-b@egeproses.com.tr',
        password: 'QaStrongPassword!2026',
        fullName: 'Baş Mühendis B',
        companyName: 'Ege Proses A.Ş.',
        vkn: '1111111114',
        address: 'Kemalpaşa OSB, İzmir',
        acceptedTtk18: true,
        acceptedTbk115: true
      }
    });
    expect(regB.statusCode).toBe(201);
    tokenB = regB.json().token as string;
    tenantBId = regB.json().tenant.id as string;
  });

  afterAll(async () => {
    await built.app.close();
  });

  it('1.1–1.2 verifies bit-level determinism, Machinery+380VAC LVD exclusion, and RED/EMC absorption', async () => {
    // Moving parts + 380V AC WITHOUT radio -> (EU) 2023/1230 in DoC, LVD & 2006/42/EC excluded
    const noRadioDag = compileComplianceDag(
      { ...QA_VECTOR_BASE, hasRadioModule: false, radioProtocols: [] },
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const noRadioDocCodes = new Set(noRadioDag.docDirectives.map((d) => d.code));
    const noRadioExclCodes = new Set(noRadioDag.excludedDirectives.map((d) => d.code));
    expect(noRadioDocCodes.has('(EU) 2023/1230')).toBe(true);
    expect(noRadioDocCodes.has('2014/35/EU (LVD)')).toBe(false);
    expect(noRadioExclCodes.has('2014/35/EU (LVD)')).toBe(true);
    expect(noRadioExclCodes.has('2006/42/EC')).toBe(true);

    // Enable Radio Module -> RED active, both LVD and EMC absorbed/excluded
    const radioDag = compileComplianceDag(
      QA_VECTOR_BASE,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const radioDocCodes = new Set(radioDag.docDirectives.map((d) => d.code));
    const radioExclCodes = new Set(radioDag.excludedDirectives.map((d) => d.code));
    expect(radioDocCodes.has('2014/53/EU (RED)')).toBe(true);
    expect(radioExclCodes.has('2014/35/EU (LVD)')).toBe(true);
    expect(radioExclCodes.has('2014/30/EU (EMC)')).toBe(true);

    // 1.1 Bit-level determinism across two independent compilations with deterministic timestamp
    const fixedUtc = '2026-11-25T18:00:00.000Z';
    const dag1 = compileComplianceDag(
      QA_VECTOR_BASE,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const dag2 = compileComplianceDag(
      QA_VECTOR_BASE,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const ir1 = buildDocumentIR(QA_VECTOR_BASE, dag1, fixedUtc);
    const ir2 = buildDocumentIR(QA_VECTOR_BASE, dag2, fixedUtc);
    expect(canonicalSha256(ir1)).toBe(canonicalSha256(ir2));

    const [docx1, docx2, pdf1, pdf2] = await Promise.all([
      generateDeterministicDocx(ir1),
      generateDeterministicDocx(ir2),
      generateDeterministicPdf(ir1),
      generateDeterministicPdf(ir2)
    ]);
    expect(createHash('sha256').update(docx1).digest('hex')).toBe(
      createHash('sha256').update(docx2).digest('hex')
    );
    expect(createHash('sha256').update(pdf1).digest('hex')).toBe(
      createHash('sha256').update(pdf2).digest('hex')
    );

    // Give Tenant A consultant_pro_79 tier and verify API compilation + inputPayloadSha256 consistency
    await built.db.querySystem("UPDATE tenants SET subscription_tier = 'consultant_pro_79', draft_credits = 10 WHERE id = $1", [tenantAId]);

    const c1 = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { vector: QA_VECTOR_BASE }
    });
    const c2 = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { vector: QA_VECTOR_BASE }
    });
    expect(c1.statusCode).toBe(201);
    expect(c2.statusCode).toBe(201);

    const d1 = c1.json().draft;
    const d2 = c2.json().draft;
    expect(d1.inputPayloadSha256).toBe(d2.inputPayloadSha256);
    expect(d1.rulePackSha256).toBe(d2.rulePackSha256);
    expect(canonicalSha256(d1.documentIr.sections.slice(1))).toBe(
      canonicalSha256(d2.documentIr.sections.slice(1))
    );
  });

  it('1.3–1.4 catches OHSAS 18001 + ISO/IEC 27001:2013 out of 58 unique superseded standards & forbids fabricated test values', async () => {
    expect(SUPERSEDED_STANDARDS_REGISTRY.length).toBe(58);
    expect(new Set(SUPERSEDED_STANDARDS_REGISTRY.map((s) => s.obsoleteCode)).size).toBe(58);

    const scanRes = await built.app.inject({
      method: 'POST',
      url: '/api/v1/scanner/analyze',
      payload: {
        text: 'Fabrikamız OHSAS 18001 ve ISO/IEC 27001:2013 standartlarına göre belgelendirilmiştir.'
      }
    });
    expect(scanRes.statusCode).toBe(200);
    const findings = scanRes.json().findings as Array<{ detectedToken: string; legalReference: string }>;
    const tokens = new Set(findings.map((f) => f.detectedToken));
    expect(tokens.has('OHSAS 18001')).toBe(true);
    expect(tokens.has('ISO/IEC 27001:2013')).toBe(true);

    const dag = compileComplianceDag(
      QA_VECTOR_BASE,
      RULE_PACK_V2026_11.rules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256
    );
    const testLocks = dag.evidenceLocks.filter((l) => l.prefix === 'TEST_RAPORU_GEREKLİ');
    expect(testLocks.length).toBeGreaterThan(0);
    for (const lock of testLocks) {
      expect(lock.status).toBe('locked');
      expect(lock.reportReference).toBeUndefined();
      expect(lock.accreditedLab).toBeUndefined();
    }
  });

  it('2.1–2.3 + 3.1 + 3.2 + 3.3 verifies VKN gate, Clickwrap 403, real DOCX/PDF/ZIP inspection, SVG QR, strict CycloneDX 1.5, SHA-256 tamper & PostgreSQL RLS', async () => {
    // 3.2 Invalid & Empty VKN rejection
    for (const badVkn of ['', '123456789', '12345678901', '1234567891']) {
      const badReg = await built.app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: `bad-${badVkn || 'empty'}@test.com.tr`,
          password: 'Password!2026',
          fullName: 'Bireysel Deneme',
          companyName: 'Deneme Co',
          vkn: badVkn,
          address: 'Test Adres Ankara',
          acceptedTtk18: true,
          acceptedTbk115: true
        }
      });
      expect(badReg.statusCode).toBe(400);
    }

    // Compile a fresh draft for Tenant B
    const compB = await built.app.inject({
      method: 'POST',
      url: '/api/v1/compiler/compile',
      headers: { authorization: `Bearer ${tokenB}` },
      payload: { vector: { ...QA_VECTOR_BASE, manufacturerVkn: '1111111114' } }
    });
    expect(compB.statusCode).toBe(201);
    const draftId = compB.json().draft.draftId as string;

    // 3.1 Unsigned Clickwrap API Gate (403 on pdf/docx/zip)
    for (const endpoint of ['pdf', 'docx', 'zip']) {
      const blocked = await built.app.inject({
        method: 'GET',
        url: `/api/v1/drafts/${draftId}/download/${endpoint}`,
        headers: { authorization: `Bearer ${tokenB}` }
      });
      expect(blocked.statusCode).toBe(403);
    }

    // Sign Clickwrap
    const signRes = await built.app.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/sign-clickwrap`,
      headers: { authorization: `Bearer ${tokenB}` },
      payload: {
        acceptedDraftStatus: true,
        acceptedTbk115: true,
        acceptedLiabilityCap: true,
        confirmedVkn: '1111111114'
      }
    });
    expect(signRes.statusCode).toBe(200);
    const ledgerEntry = signRes.json().ledgerEntry;

    // Download full signed 5-file ZIP
    const zipRes = await built.app.inject({
      method: 'GET',
      url: `/api/v1/drafts/${draftId}/download/zip`,
      headers: { authorization: `Bearer ${tokenB}` }
    });
    expect(zipRes.statusCode).toBe(200);
    const zipEntries = unzipSync(new Uint8Array(zipRes.rawPayload));

    const pdfBytes = zipEntries['01_QA-380-R_Technical_Dossier.pdf'];
    const docxBytes = zipEntries['02_QA-380-R_Technical_Dossier.docx'];
    const svgText = strFromU8(zipEntries['03_CE_Nameplate_DPP.svg']);
    const sbomText = strFromU8(zipEntries['04_CRA_Software_BOM.cdx.json']);
    expect(pdfBytes?.byteLength).toBeGreaterThan(2000);
    expect(docxBytes?.byteLength).toBeGreaterThan(2000);

    // 2.1 Parse real DOCX via mammoth + OOXML XML check
    const docxText = (await mammoth.extractRawText({ buffer: Buffer.from(docxBytes) })).value;
    const docxXmlParts = unzipSync(docxBytes);
    const docXml = strFromU8(docxXmlParts['word/document.xml']);
    expect(docXml).toContain('<w:tbl>');
    expect(docxText).toContain('ÖN TASLAK');
    expect(docxText).toContain('ŞİÜĞÇÖ');
    expect(docxText).toContain('[TEST_RAPORU_GEREKLİ]');

    // 2.1 Parse real PDF via pdfjs-dist (pass a Uint8Array copy so pdfjs does not detach pdfBytes)
    const pdfDoc = await getDocument({ data: new Uint8Array(pdfBytes), useWorkerFetch: false, isEvalSupported: false, verbosity: 0 }).promise;
    let fullPdfText = '';
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const tc = await page.getTextContent();
      fullPdfText += tc.items.map((it) => ('str' in it ? String(it.str) : '')).join(' ') + '\n';
    }
    await pdfDoc.destroy();
    expect(pdfDoc.numPages).toBeGreaterThanOrEqual(4);
    expect(fullPdfText).toContain('ÖN TASLAK');
    expect(fullPdfText).toContain('[TEST_RAPORU_GEREKLİ]');
    expect(fullPdfText).toContain('Anadolu Proses');

    // 2.2 Verify embedded SVG QR code encodes exact verifyUrl
    const verifyUrl = `http://127.0.0.1:5173/#/verify/${compB.json().draft.inputPayloadSha256}`;
    const expectedQrSvg = await QRCode.toString(verifyUrl, {
      type: 'svg',
      margin: 1,
      width: 120,
      color: { dark: '#0F172A', light: '#FFFFFF' }
    });
    const pathMatch = expectedQrSvg.match(/d="([^"]+)"/);
    expect(pathMatch?.[1]).toBeTruthy();
    expect(svgText).toContain(pathMatch![1]);

    // 2.2 Validate strict CycloneDX v1.5 JSON structure
    const sbom = JSON.parse(sbomText);
    expect(sbom.$schema).toBe('http://cyclonedx.org/schema/bom-1.5.schema.json');
    expect(sbom.bomFormat).toBe('CycloneDX');
    expect(sbom.specVersion).toBe('1.5');
    expect(sbom.serialNumber).toMatch(/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(sbom.version).toBe(1);
    expect(sbom.metadata.manufacture?.name).toBe('Anadolu Proses Makine San. A.Ş.');
    expect(sbom.metadata.component.manufacturer).toBeUndefined();
    expect(sbom.metadata.component.supplier?.name).toBe('Anadolu Proses Makine San. A.Ş.');
    expect(sbom.components.length).toBeGreaterThanOrEqual(2);
    for (const comp of sbom.components as Array<{ type: string; 'bom-ref': string; name: string; purl?: string }>) {
      expect(['application', 'framework', 'library', 'container', 'operating-system', 'device', 'firmware', 'file']).toContain(comp.type);
      expect(comp['bom-ref']).toBeTruthy();
      expect(comp.name).toBeTruthy();
      expect(comp.purl).toMatch(/^pkg:/);
    }

    // 2.3 SHA-256 original vs 1-byte tampered PDF verification
    const origPdfHash = createHash('sha256').update(pdfBytes).digest('hex');
    expect(origPdfHash).toBe(ledgerEntry.pdfSha256);
    const verifyOrig = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${origPdfHash}` });
    expect(verifyOrig.statusCode).toBe(200);
    expect(verifyOrig.json().verified).toBe(true);

    const tamperedBytes = new Uint8Array(pdfBytes);
    tamperedBytes[tamperedBytes.length - 10] ^= 0xff;
    const tamperedHash = createHash('sha256').update(tamperedBytes).digest('hex');
    expect(tamperedHash).not.toBe(origPdfHash);
    const verifyTampered = await built.app.inject({ method: 'GET', url: `/api/v1/public/verify/${tamperedHash}` });
    expect(verifyTampered.statusCode).toBe(200);
    expect(verifyTampered.json().verified).toBe(false);

    // 3.3 Immutable Ledger UPDATE/DELETE rejection + PostgreSQL RLS cross-tenant isolation
    await expect(
      built.db.querySystem("UPDATE sha256_audit_ledger SET clickwrap_version = 'TAMPERED'")
    ).rejects.toThrow();
    await expect(
      built.db.querySystem('DELETE FROM sha256_audit_ledger')
    ).rejects.toThrow();

    const tenantASeesB = await built.db.withTenant(tenantAId, async (tx) => {
      const r = await tx.query<{ id: string }>('SELECT id FROM compiled_drafts WHERE id = $1', [draftId]);
      return r.rows;
    });
    expect(tenantASeesB).toHaveLength(0);

    const tenantBSeesOwn = await built.db.withTenant(tenantBId, async (tx) => {
      const r = await tx.query<{ id: string }>('SELECT id FROM compiled_drafts WHERE id = $1', [draftId]);
      return r.rows;
    });
    expect(tenantBSeesOwn).toHaveLength(1);
  });
});
