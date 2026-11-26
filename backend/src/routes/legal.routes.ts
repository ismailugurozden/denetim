import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import {
  compileComplianceDag,
  type DagCompilationResult,
  type EvidenceLock,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { extractClientIp, requireCustomerPermission } from '../auth/security.js';
import { buildDocumentIR } from '../compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../compiler/docxGenerator.js';
import { generateCeNameplateSvg } from '../compiler/nameplateGenerator.js';
import { generateDeterministicPdf } from '../compiler/pdfGenerator.js';
import { generateCycloneDxSbom } from '../compiler/sbomGenerator.js';
import { createDeterministicZip } from '../compiler/zipBundler.js';
import { assertValidUuid, parseJsonColumn, toBuffer, type DatabaseAdapter } from '../db/types.js';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import type { EmailService } from '../services/emailService.js';
import { sanitizeEvidenceFileName } from '../services/evidenceUploadService.js';
import { getActiveRulePackRules } from '../services/ojeuSyncService.js';
import type { ArtifactStorageAdapter } from '../storage/artifactStorage.js';
import { mapDraftRowToSummary, sha256BufferHex } from './compiler.routes.js';
import { registerEvidencePortalRoutes } from './evidencePortal.routes.js';

const CLICKWRAP_VERSION = 'CW-2026.1-TBK115-TTK18';

const EvidenceUnlockSchema = z.object({
  lockId: z.string().min(2, 'Kilit ID zorunludur.').max(120),
  reportReference: z.string().min(2, 'Akredite test rapor numarasi zorunludur.').max(160),
  accreditedLab: z.string().min(2, 'Akredite laboratuvar / kurulus adi zorunludur.').max(160),
  issuedDate: z.string().min(4, 'Rapor tarihi zorunludur.').max(20),
  verifiedByEngineer: z.string().min(2, 'Dogrulayan muhendis bilgisi zorunludur.').max(160)
});

const SignClickwrapSchema = z.object({
  acceptedDraftStatus: z.boolean(),
  acceptedTbk115: z.boolean(),
  acceptedLiabilityCap: z.boolean(),
  confirmedVkn: z.string().min(1, 'Imza dogrulamasi icin VKN zorunludur.')
});

export interface LegalRoutesDeps {
  db: DatabaseAdapter;
  staffDb?: StaffDatabaseAdapter;
  emailService?: EmailService;
  requireAuth: preHandlerHookHandler;
  publicVerifyBaseUrl?: string;
  artifactStorage?: ArtifactStorageAdapter;
}

export async function registerLegalRoutes(app: FastifyInstance, deps: LegalRoutesDeps): Promise<void> {
  const { db, staffDb, requireAuth, publicVerifyBaseUrl, artifactStorage } = deps;
  const verifyBaseUrl = (publicVerifyBaseUrl || 'http://127.0.0.1:5173').replace(/\/+$/, '');

  async function resolveStoredArtifact(
    inlineVal: unknown,
    tenantId: string,
    sha256: string,
    extension: 'docx' | 'pdf'
  ): Promise<Buffer> {
    const inlineBuf = toBuffer(inlineVal);
    if (inlineBuf.byteLength > 0) {
      return inlineBuf;
    }
    if (artifactStorage && artifactStorage.mode !== 'db') {
      const extBuf = await artifactStorage.getObject({ tenantId, sha256, extension });
      if (extBuf) {
        return extBuf;
      }
    }
    throw Object.assign(new Error(`${extension.toUpperCase()} dosyasi depolama katmaninda bulunamadi.`), {
      statusCode: 404
    });
  }

  app.post(
    '/api/v1/drafts/:id/evidence',
    { preHandler: [requireAuth, requireCustomerPermission('evidence.unlock')] },
    async (request, reply) => {
    const { id } = request.params as { id: string };
    let validDraftId: string;
    try {
      validDraftId = assertValidUuid(id, 'draftId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
    }

    const parsed = EvidenceUnlockSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: parsed.error.issues[0]?.message || 'Kanit kilidi acma verileri gecersiz.'
      });
    }

    const body = parsed.data;
    const tenantId = request.authUser!.tenantId;

    // Step 1: Load draft & verify state + record unlock inside RLS transaction
    const state = await db.withTenant(tenantId, async (tx) => {
      const draftRes = await tx.query<Record<string, unknown>>(
        `SELECT
          d.id,
          d.product_id,
          d.client_id,
          d.compiled_at_utc,
          d.clickwrap_signed,
          d.dag_result_json,
          p.product_name,
          p.model_code,
          p.input_json
        FROM compiled_drafts d
        JOIN products p ON p.id = d.product_id
        WHERE d.id = $1
        FOR UPDATE`,
        [validDraftId]
      );

      if (draftRes.rows.length === 0) {
        return { ok: false as const, status: 404, error: 'Taslak bulunamadi.' };
      }

      const row = draftRes.rows[0];
      if (row.clickwrap_signed) {
        return {
          ok: false as const,
          status: 409,
          error:
            'Clickwrap beyani ile imzalanmis ve sha256_audit_ledger zincirine muhurlenmis taslak uzerinde kanit kilidi degistirilemez.'
        };
      }

      const prevDag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
      const targetLock = prevDag.evidenceLocks.find((l) => l.lockId === body.lockId);
      if (!targetLock) {
        return {
          ok: false as const,
          status: 404,
          error: `Belirtilen kanit kilidi (${body.lockId}) bu taslagin tetiklenen kilitleri arasinda bulunamadi.`
        };
      }

      await tx.query(
        `INSERT INTO evidence_unlocks (
          tenant_id, compiled_draft_id, lock_id, report_reference, accredited_lab, issued_date, verified_by_engineer
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (compiled_draft_id, lock_id)
        DO UPDATE SET
          report_reference = EXCLUDED.report_reference,
          accredited_lab = EXCLUDED.accredited_lab,
          issued_date = EXCLUDED.issued_date,
          verified_by_engineer = EXCLUDED.verified_by_engineer`,
        [
          tenantId,
          validDraftId,
          body.lockId,
          body.reportReference.trim(),
          body.accreditedLab.trim(),
          body.issuedDate.trim(),
          body.verifiedByEngineer.trim()
        ]
      );

      const unlocksRes = await tx.query<{
        lock_id: string;
        report_reference: string;
        accredited_lab: string;
        issued_date: string;
        verified_by_engineer: string;
      }>(
        `SELECT lock_id, report_reference, accredited_lab, issued_date, verified_by_engineer
         FROM evidence_unlocks
         WHERE compiled_draft_id = $1`,
        [validDraftId]
      );

      const unlockedLocks: EvidenceLock[] = unlocksRes.rows.map((u) => {
        const matched = prevDag.evidenceLocks.find((l) => l.lockId === u.lock_id);
        return {
          lockId: u.lock_id,
          ruleId: matched?.ruleId ?? u.lock_id.replace(/^LOCK-/, ''),
          prefix: matched?.prefix ?? 'KANIT_GEREKLİ',
          normativeCode: matched?.normativeCode ?? '',
          clauseCode: matched?.clauseCode ?? '',
          promptTr: matched?.promptTr ?? '',
          promptEn: matched?.promptEn ?? '',
          status: 'unlocked',
          reportReference: u.report_reference,
          accreditedLab: u.accredited_lab,
          issuedDate: u.issued_date,
          verifiedByEngineer: u.verified_by_engineer
        };
      });

      return {
        ok: true as const,
        vector: parseJsonColumn<ProductParameterVector>(row.input_json),
        compiledAtUtc: String(row.compiled_at_utc),
        productName: String(row.product_name),
        modelCode: String(row.model_code),
        unlockedLocks
      };
    });

    if (!state.ok) {
      return reply.status(state.status).send({ error: state.error });
    }

    // Step 2: Deterministically recompile DAG -> DocumentIR -> DOCX + PDF preserving compiledAtUtc
    const activeRules = await getActiveRulePackRules(staffDb);
    const recompiledDag = compileComplianceDag(
      state.vector,
      activeRules,
      RULE_PACK_V2026_11.version,
      RULE_PACK_V2026_11.sha256,
      state.unlockedLocks
    );
    const recompiledIr = buildDocumentIR(state.vector, recompiledDag, state.compiledAtUtc);

    const [docxBuffer, pdfBuffer] = await Promise.all([
      generateDeterministicDocx(recompiledIr),
      generateDeterministicPdf(recompiledIr)
    ]);

    const docxSha256 = sha256BufferHex(docxBuffer);
    const pdfSha256 = sha256BufferHex(pdfBuffer);

    const storeExternally = Boolean(artifactStorage && artifactStorage.mode !== 'db');
    if (storeExternally && artifactStorage) {
      await Promise.all([
        artifactStorage.putObject({
          tenantId,
          sha256: docxSha256,
          extension: 'docx',
          contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          bytes: docxBuffer
        }),
        artifactStorage.putObject({
          tenantId,
          sha256: pdfSha256,
          extension: 'pdf',
          contentType: 'application/pdf',
          bytes: pdfBuffer
        })
      ]);
    }
    const dbDocxBytes = storeExternally ? Buffer.alloc(0) : docxBuffer;
    const dbPdfBytes = storeExternally ? Buffer.alloc(0) : pdfBuffer;

    // Step 3: Persist updated compiled_drafts inside RLS transaction
    const updatedRow = await db.withTenant(tenantId, async (tx) => {
      const checkSigned = await tx.query<{ clickwrap_signed: boolean | number }>(
        'SELECT clickwrap_signed FROM compiled_drafts WHERE id = $1 FOR UPDATE',
        [validDraftId]
      );
      if (checkSigned.rows.length === 0) {
        throw Object.assign(new Error('Taslak bulunamadi.'), { statusCode: 404 });
      }
      if (checkSigned.rows[0].clickwrap_signed) {
        throw Object.assign(new Error('Taslak bu esnada Clickwrap ile imzalandi.'), { statusCode: 409 });
      }

      const upd = await tx.query<Record<string, unknown>>(
        `UPDATE compiled_drafts
         SET
           dag_result_json = $2::jsonb,
           document_ir_json = $3::jsonb,
           docx_sha256 = $4,
           pdf_sha256 = $5,
           docx_bytes = $6,
           pdf_bytes = $7
         WHERE id = $1
         RETURNING
           id,
           product_id,
           client_id,
           rule_pack_version,
           rule_pack_sha256,
           input_payload_sha256,
           output_language,
           compiled_at_utc,
           dag_result_json,
           document_ir_json,
           docx_sha256,
           pdf_sha256,
           clickwrap_signed,
           clickwrap_version,
           signed_at,
           needs_review,
           needs_review_reason`,
        [
          validDraftId,
          JSON.stringify(recompiledDag),
          JSON.stringify(recompiledIr),
          docxSha256,
          pdfSha256,
          dbDocxBytes,
          dbPdfBytes
        ]
      );

      return {
        ...upd.rows[0],
        product_name: state.productName,
        model_code: state.modelCode,
        input_json: state.vector
      };
    });

    return reply.send({
      draft: mapDraftRowToSummary(updatedRow)
    });
  });

  await registerEvidencePortalRoutes(app, { ...deps, resolveStoredArtifact });

  app.post(
    '/api/v1/drafts/:id/sign-clickwrap',
    { preHandler: [requireAuth, requireCustomerPermission('draft.sign')] },
    async (request, reply) => {
    const { id } = request.params as { id: string };
    let validDraftId: string;
    try {
      validDraftId = assertValidUuid(id, 'draftId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
    }

    const parsed = SignClickwrapSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: parsed.error.issues[0]?.message || 'Clickwrap imza bilgileri gecersiz.'
      });
    }

    const body = parsed.data;
    if (!body.acceptedDraftStatus || !body.acceptedTbk115 || !body.acceptedLiabilityCap) {
      return reply.status(400).send({
        error:
          'HUKUKI GUVENLIK DUVARI: On Taslak beyani, 7223 s. Kanun / TBK m.115-116 sorumsuzluk kaydi ve parasal ust sinir (Liability Cap) kutularinin tamami onaylanmalidir.'
      });
    }

    const authUser = request.authUser!;
    if (body.confirmedVkn.trim() !== authUser.vkn) {
      return reply.status(400).send({
        error: `Girilen VKN (${body.confirmedVkn.trim()}) yetkili tacir hesabi VKN'si (${authUser.vkn}) ile eslesmiyor.`
      });
    }

    const signerIp = extractClientIp(request);
    const tenantId = authUser.tenantId;

    const atomicResult = await db.signClickwrapAndAppendLedger({
      tenantId,
      draftId: validDraftId,
      signerTaxId: authUser.vkn,
      clickwrapVersion: CLICKWRAP_VERSION,
      signerIp
    });

    if (!atomicResult.ok) {
      return reply.status(atomicResult.status).send({ error: atomicResult.error });
    }

    return reply.send({
      draft: mapDraftRowToSummary(atomicResult.draftRow),
      ledgerEntry: atomicResult.ledgerEntry
    });
  });

  app.get(
    '/api/v1/drafts/:id/nameplate.svg',
    { preHandler: [requireAuth, requireCustomerPermission('draft.read')] },
    async (request, reply) => {
    const { id } = request.params as { id: string };
    const { download } = request.query as { download?: string };
    let validDraftId: string;
    try {
      validDraftId = assertValidUuid(id, 'draftId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
    }

    const tenantId = request.authUser!.tenantId;

    const row = await db.withTenant(tenantId, async (tx) => {
      const res = await tx.query<Record<string, unknown>>(
        `SELECT
          d.id,
          d.input_payload_sha256,
          d.clickwrap_signed,
          d.dag_result_json,
          p.input_json
        FROM compiled_drafts d
        JOIN products p ON p.id = d.product_id
        WHERE d.id = $1
        LIMIT 1`,
        [validDraftId]
      );
      return res.rows[0] ?? null;
    });

    if (!row) {
      return reply.status(404).send({ error: 'Taslak bulunamadi.' });
    }

    if ((download === '1' || download === 'true') && !row.clickwrap_signed) {
      return reply.status(403).send({
        error:
          'HUKUKI GUVENLIK DUVARI (403): Clickwrap irade beyani imzalanmadan CE Tip Etiketi dosyasi indirilemez.'
      });
    }

    const vector = parseJsonColumn<ProductParameterVector>(row.input_json);
    const dag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
    const verifyUrl = `${verifyBaseUrl}/#/verify/${String(row.input_payload_sha256).trim()}`;
    const svg = await generateCeNameplateSvg(
      vector,
      dag,
      validDraftId,
      Boolean(row.clickwrap_signed),
      verifyUrl
    );

    return reply.header('Content-Type', 'image/svg+xml; charset=utf-8').send(svg);
  });

  app.get(
    '/api/v1/drafts/:id/sbom.json',
    { preHandler: [requireAuth, requireCustomerPermission('draft.read')] },
    async (request, reply) => {
    const { id } = request.params as { id: string };
    const { download } = request.query as { download?: string };
    let validDraftId: string;
    try {
      validDraftId = assertValidUuid(id, 'draftId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
    }

    const tenantId = request.authUser!.tenantId;

    const row = await db.withTenant(tenantId, async (tx) => {
      const res = await tx.query<Record<string, unknown>>(
        `SELECT
          d.id,
          d.clickwrap_signed,
          d.compiled_at_utc,
          d.dag_result_json,
          p.input_json
        FROM compiled_drafts d
        JOIN products p ON p.id = d.product_id
        WHERE d.id = $1
        LIMIT 1`,
        [validDraftId]
      );
      return res.rows[0] ?? null;
    });

    if (!row) {
      return reply.status(404).send({ error: 'Taslak bulunamadi.' });
    }

    if ((download === '1' || download === 'true') && !row.clickwrap_signed) {
      return reply.status(403).send({
        error:
          'HUKUKI GUVENLIK DUVARI (403): Clickwrap irade beyani imzalanmadan CRA SBOM dosyasi indirilemez.'
      });
    }

    const vector = parseJsonColumn<ProductParameterVector>(row.input_json);
    const dag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
    const sbom = generateCycloneDxSbom(vector, dag, String(row.compiled_at_utc));

    if (!row.clickwrap_signed) {
      const parsedPreview = JSON.parse(sbom.json) as {
        metadata?: { properties?: Array<{ name: string; value: string }> };
      };
      if (parsedPreview.metadata) {
        parsedPreview.metadata.properties = [
          ...(parsedPreview.metadata.properties ?? []),
          {
            name: 'isohaccp:legalStatus',
            value: 'UNVERIFIED_PREVIEW_CLICKWRAP_REQUIRED'
          }
        ];
      }
      return reply
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('X-Preview-Only', 'true')
        .header('Cache-Control', 'no-store')
        .header('X-Document-Sha256', sbom.sha256)
        .send(JSON.stringify(parsedPreview, null, 2));
    }

    return reply
      .header('Content-Type', 'application/json; charset=utf-8')
      .header('X-Document-Sha256', sbom.sha256)
      .send(sbom.json);
  });

  app.get(
    '/api/v1/drafts/:id/download/:format',
    { preHandler: [requireAuth, requireCustomerPermission('draft.download')] },
    async (request, reply) => {
    const { id, format } = request.params as { id: string; format: string };
    if (
      format !== 'docx' &&
      format !== 'pdf' &&
      format !== 'zip' &&
      format !== 'svg' &&
      format !== 'sbom'
    ) {
      return reply
        .status(400)
        .send({ error: 'Desteklenmeyen indirme formati. Yalnizca docx, pdf, zip, svg veya sbom.' });
    }

    let validDraftId: string;
    try {
      validDraftId = assertValidUuid(id, 'draftId');
    } catch (err) {
      return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
    }

    const tenantId = request.authUser!.tenantId;

    const bundleData = await db.withTenant(tenantId, async (tx) => {
      const res = await tx.query<Record<string, unknown>>(
        `SELECT
          d.id,
          d.clickwrap_signed,
          d.docx_sha256,
          d.pdf_sha256,
          d.docx_bytes,
          d.pdf_bytes,
          d.input_payload_sha256,
          d.rule_pack_version,
          d.rule_pack_sha256,
          d.compiled_at_utc,
          d.dag_result_json,
          p.model_code,
          p.input_json
        FROM compiled_drafts d
        JOIN products p ON p.id = d.product_id
        WHERE d.id = $1
        LIMIT 1`,
        [validDraftId]
      );
      const draftRow = res.rows[0] ?? null;
      if (!draftRow) {
        return null;
      }

      let ledgerRow: Record<string, unknown> | null = null;
      let evidenceUploadRows: Array<Record<string, unknown>> = [];
      if (format === 'zip' && Boolean(draftRow.clickwrap_signed)) {
        const clickwrapLedgerRes = await tx.query<Record<string, unknown>>(
          `SELECT sequence_id, ledger_record_hash, prev_ledger_hash, recorded_at, clickwrap_version
           FROM sha256_audit_ledger
           WHERE compiled_draft_id = $1 AND clickwrap_version NOT LIKE 'EV:%'
           ORDER BY sequence_id DESC
           LIMIT 1`,
          [validDraftId]
        );
        if (clickwrapLedgerRes.rows.length > 0) {
          ledgerRow = clickwrapLedgerRes.rows[0];
        } else {
          const fallbackLedgerRes = await tx.query<Record<string, unknown>>(
            `SELECT sequence_id, ledger_record_hash, prev_ledger_hash, recorded_at, clickwrap_version
             FROM sha256_audit_ledger
             WHERE compiled_draft_id = $1
             ORDER BY sequence_id DESC
             LIMIT 1`,
            [validDraftId]
          );
          ledgerRow = fallbackLedgerRes.rows[0] ?? null;
        }

        const uploadsRes = await tx.query<Record<string, unknown>>(
          `SELECT lock_code, file_name, file_sha256, file_bytes, uploader_type, uploader_name, ledger_record_hash, uploaded_at
           FROM evidence_uploads
           WHERE compiled_draft_id = $1 AND (review_status IS NULL OR review_status != 'rejected')
           ORDER BY uploaded_at ASC`,
          [validDraftId]
        );
        evidenceUploadRows = uploadsRes.rows;
      }

      return { draftRow, ledgerRow, evidenceUploadRows };
    });

    if (!bundleData) {
      return reply.status(404).send({ error: 'Taslak bulunamadi.' });
    }

    const { draftRow: row, ledgerRow, evidenceUploadRows } = bundleData;

    // HARD 403 LEGAL FIREWALL GATE
    if (!row.clickwrap_signed) {
      return reply.status(403).send({
        error:
          'HUKUKI GUVENLIK DUVARI (403): Clickwrap irade beyani (On Taslak + TBK m.115-116 + Liability Cap) imzalanmadan .docx, .pdf, .zip, .svg veya .sbom dosyasi indirilemez.'
      });
    }

    const safeModel = String(row.model_code || 'DRAFT').replace(/[^A-Za-z0-9_-]/g, '_');

    if (format === 'svg') {
      const vector = parseJsonColumn<ProductParameterVector>(row.input_json);
      const dag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
      const verifyUrl = `${verifyBaseUrl}/#/verify/${String(row.input_payload_sha256).trim()}`;
      const svg = await generateCeNameplateSvg(vector, dag, validDraftId, true, verifyUrl);
      const svgSha256 = sha256BufferHex(Buffer.from(svg, 'utf8'));
      return reply
        .header('Content-Type', 'image/svg+xml; charset=utf-8')
        .header('Content-Disposition', `attachment; filename="${safeModel}_CE_NAMEPLATE_${validDraftId.slice(0, 8)}.svg"`)
        .header('X-Document-Sha256', svgSha256)
        .send(svg);
    }

    if (format === 'sbom') {
      const vector = parseJsonColumn<ProductParameterVector>(row.input_json);
      const dag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
      const sbom = generateCycloneDxSbom(vector, dag, String(row.compiled_at_utc));
      return reply
        .header('Content-Type', 'application/json; charset=utf-8')
        .header('Content-Disposition', `attachment; filename="${safeModel}_CRA_SBOM_${validDraftId.slice(0, 8)}.cdx.json"`)
        .header('X-Document-Sha256', sbom.sha256)
        .send(sbom.json);
    }

    if (format === 'zip') {
      const [pdfBytes, docxBytes] = await Promise.all([
        resolveStoredArtifact(row.pdf_bytes, tenantId, String(row.pdf_sha256).trim(), 'pdf'),
        resolveStoredArtifact(row.docx_bytes, tenantId, String(row.docx_sha256).trim(), 'docx')
      ]);
      const vector = parseJsonColumn<ProductParameterVector>(row.input_json);
      const dag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
      const compiledAtUtc = String(row.compiled_at_utc);
      const inputPayloadSha256 = String(row.input_payload_sha256).trim();
      const verifyUrl = `${verifyBaseUrl}/#/verify/${inputPayloadSha256}`;

      const [nameplateSvg, sbom] = await Promise.all([
        generateCeNameplateSvg(vector, dag, validDraftId, true, verifyUrl),
        Promise.resolve(generateCycloneDxSbom(vector, dag, compiledAtUtc))
      ]);

      const evidenceZipEntries: Array<{ name: string; data: Buffer }> = [];
      const usedKanitPaths = new Set<string>();
      const evidenceManifest: Array<{
        lockCode: string;
        fileName: string;
        zipPath: string;
        fileSha256: string;
        uploaderType: string;
        ledgerRecordHash: string;
      }> = [];

      for (let i = 0; i < evidenceUploadRows.length; i++) {
        const ev = evidenceUploadRows[i];
        const sha = String(ev.file_sha256).trim();
        const lockPrefix = String(ev.lock_code || 'LOCK').replace(/[^A-Za-z0-9_-]/g, '_');
        const safeOriginal = sanitizeEvidenceFileName(String(ev.file_name), lockPrefix);
        let candidatePath = `05_Kanitlar/${lockPrefix}_${safeOriginal}`;
        if (usedKanitPaths.has(candidatePath)) {
          candidatePath = `05_Kanitlar/${i + 1}_${lockPrefix}_${safeOriginal}`;
        }
        usedKanitPaths.add(candidatePath);
        const evPdfBytes = await resolveStoredArtifact(ev.file_bytes, tenantId, sha, 'pdf');
        evidenceZipEntries.push({ name: candidatePath, data: evPdfBytes });
        evidenceManifest.push({
          lockCode: String(ev.lock_code),
          fileName: String(ev.file_name),
          zipPath: candidatePath,
          fileSha256: sha,
          uploaderType: String(ev.uploader_type),
          ledgerRecordHash: String(ev.ledger_record_hash).trim()
        });
      }

      const ledgerCertificate = {
        certificateVersion: '1.0',
        draftId: validDraftId,
        productName: vector.productName,
        modelCode: vector.modelCode,
        compiledAtUtc,
        inputPayloadSha256,
        rulePackVersion: String(row.rule_pack_version),
        rulePackSha256: String(row.rule_pack_sha256).trim(),
        docxSha256: String(row.docx_sha256).trim(),
        pdfSha256: String(row.pdf_sha256).trim(),
        sbomSha256: sbom.sha256,
        verifyUrl,
        evidenceUploads: evidenceManifest,
        ledger: ledgerRow
          ? {
              sequenceId: Number(ledgerRow.sequence_id),
              ledgerRecordHash: String(ledgerRow.ledger_record_hash).trim(),
              prevLedgerHash: String(ledgerRow.prev_ledger_hash).trim(),
              clickwrapVersion: String(ledgerRow.clickwrap_version),
              recordedAt:
                ledgerRow.recorded_at instanceof Date
                  ? ledgerRow.recorded_at.toISOString()
                  : new Date(String(ledgerRow.recorded_at)).toISOString()
            }
          : null
      };

      const zipBuffer = createDeterministicZip(
        [
          { name: `01_${safeModel}_Technical_Dossier.pdf`, data: pdfBytes },
          { name: `02_${safeModel}_Technical_Dossier.docx`, data: docxBytes },
          { name: '03_CE_Nameplate_DPP.svg', data: Buffer.from(nameplateSvg, 'utf8') },
          { name: '04_CRA_Software_BOM.cdx.json', data: Buffer.from(sbom.json, 'utf8') },
          {
            name: '05_Audit_Ledger_Certificate.json',
            data: Buffer.from(JSON.stringify(ledgerCertificate, null, 2), 'utf8')
          },
          ...evidenceZipEntries
        ],
        compiledAtUtc
      );
      const zipSha256 = sha256BufferHex(zipBuffer);
      const zipFileName = `${safeModel}_TASLAK_${validDraftId.slice(0, 8)}.zip`;

      return reply
        .header('Content-Type', 'application/zip')
        .header('Content-Disposition', `attachment; filename="${zipFileName}"`)
        .header('X-Document-Sha256', zipSha256)
        .send(zipBuffer);
    }

    const fileName = `${safeModel}_TASLAK_${validDraftId.slice(0, 8)}.${format}`;
    const sha256 = String(format === 'docx' ? row.docx_sha256 : row.pdf_sha256).trim();
    const bytes = await resolveStoredArtifact(
      format === 'docx' ? row.docx_bytes : row.pdf_bytes,
      tenantId,
      sha256,
      format
    );
    const contentType =
      format === 'docx'
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        : 'application/pdf';

    return reply
      .header('Content-Type', contentType)
      .header('Content-Disposition', `attachment; filename="${fileName}"`)
      .header('X-Document-Sha256', sha256)
      .send(bytes);
  });
}
