import { randomBytes, createHash, randomUUID } from 'node:crypto';
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import {
  compileComplianceDag,
  type DagCompilationResult,
  type EvidenceLock,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { extractClientIp, requireCustomerPermission } from '../auth/security.js';
import { buildDocumentIR } from '../compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../compiler/docxGenerator.js';
import { generateDeterministicPdf } from '../compiler/pdfGenerator.js';
import { assertValidUuid, parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import type { EmailService } from '../services/emailService.js';
import {
  mapEvidenceUploadRow,
  mapSupplierLinkRow,
  processEvidencePdfUpload,
  sanitizeEvidenceFileName,
  validatePdfUploadBuffer
} from '../services/evidenceUploadService.js';
import { getActiveRulePackRules } from '../services/ojeuSyncService.js';
import type { ArtifactStorageAdapter } from '../storage/artifactStorage.js';
import { mapDraftRowToSummary, sha256BufferHex } from './compiler.routes.js';

export interface EvidencePortalRoutesDeps {
  db: DatabaseAdapter;
  staffDb?: StaffDatabaseAdapter;
  emailService?: EmailService;
  requireAuth: preHandlerHookHandler;
  publicVerifyBaseUrl?: string;
  artifactStorage?: ArtifactStorageAdapter;
  resolveStoredArtifact: (
    inlineVal: unknown,
    tenantId: string,
    sha256: string,
    extension: 'docx' | 'pdf'
  ) => Promise<Buffer>;
}

const EvidencePdfJsonSchema = z.object({
  lockCode: z.string().min(2, 'lockCode zorunludur.').max(120),
  fileName: z.string().min(1).max(240).optional(),
  fileBase64: z.string().min(8, 'Gecerli base64 PDF verisi zorunludur.'),
  reportReference: z.string().max(160).optional(),
  accreditedLab: z.string().max(160).optional(),
  issuedDate: z.string().max(20).optional(),
  verifiedByEngineer: z.string().max(160).optional()
});

const SupplierLinkCreateSchema = z.object({
  lockCode: z.string().min(2, 'lockCode zorunludur.').max(120),
  supplierName: z.string().min(2, 'Tedarikci / laboratuvar adi zorunludur.').max(160),
  supplierEmail: z.string().email('Gecerli tedarikci e-postasi girin.').optional().or(z.literal('')),
  expiresInHours: z.number().int().min(1).max(720).default(72)
});

async function extractEvidenceUploadPayload(request: any): Promise<{
  lockCode: string;
  fileName: string;
  pdfBytes: Buffer;
  reportReference?: string;
  uploaderName?: string;
  uploaderOrg?: string;
  issuedDate?: string;
} | { error: string }> {
  if (request.isMultipart()) {
    const fields: Record<string, string> = {};
    let fileBuf: Buffer | null = null;
    let rawFileName = 'evidence.pdf';

    const parts = request.parts();
    for await (const part of parts) {
      if (part.type === 'file') {
        rawFileName = part.filename || rawFileName;
        fileBuf = await part.toBuffer();
      } else {
        fields[part.fieldname] = String(part.value ?? '').trim();
      }
    }

    if (!fileBuf) {
      return { error: 'Yuklenecek PDF dosyasi form icinde bulunamadi.' };
    }
    if (!fields.lockCode || fields.lockCode.length < 2) {
      return { error: 'lockCode alani zorunludur.' };
    }
    return {
      lockCode: fields.lockCode,
      fileName: rawFileName,
      pdfBytes: fileBuf,
      reportReference: fields.reportReference || undefined,
      uploaderName: fields.uploaderName || fields.verifiedByEngineer || undefined,
      uploaderOrg: fields.uploaderOrg || fields.accreditedLab || undefined,
      issuedDate: fields.issuedDate || undefined
    };
  }

  const parsed = EvidencePdfJsonSchema.safeParse(request.body);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'PDF yukleme verileri gecersiz.' };
  }
  const cleanB64 = parsed.data.fileBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
  const pdfBytes = Buffer.from(cleanB64, 'base64');
  return {
    lockCode: parsed.data.lockCode.trim(),
    fileName: parsed.data.fileName || `${parsed.data.lockCode.trim()}.pdf`,
    pdfBytes,
    reportReference: parsed.data.reportReference?.trim(),
    uploaderName: parsed.data.verifiedByEngineer?.trim(),
    uploaderOrg: parsed.data.accreditedLab?.trim(),
    issuedDate: parsed.data.issuedDate?.trim()
  };
}

export async function registerEvidencePortalRoutes(
  app: FastifyInstance,
  deps: EvidencePortalRoutesDeps
): Promise<void> {
  const { db, staffDb, emailService, requireAuth, publicVerifyBaseUrl, artifactStorage, resolveStoredArtifact } = deps;
  const verifyBaseUrl = (publicVerifyBaseUrl || 'http://127.0.0.1:5173').replace(/\/+$/, '');

  app.get(
    '/api/v1/drafts/:id/evidence-uploads',
    { preHandler: [requireAuth, requireCustomerPermission('draft.read')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validDraftId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
      }
      const tenantId = request.authUser!.tenantId;

      const data = await db.withTenant(tenantId, async (tx) => {
        const draftRes = await tx.query<{ dag_result_json: unknown }>(
          'SELECT dag_result_json FROM compiled_drafts WHERE id = $1 LIMIT 1',
          [validDraftId]
        );
        if (draftRes.rows.length === 0) return null;

        const [uploadsRes, linksRes] = await Promise.all([
          tx.query<Record<string, unknown>>(
            `SELECT id, product_id, compiled_draft_id, lock_code, file_name, mime_type, file_size,
                    file_sha256, uploader_type, uploader_name, uploader_org, report_reference,
                    issued_date, ledger_record_hash, review_status, reviewed_by_email, reviewed_at,
                    review_note, supplier_legal_accepted_at, uploaded_at
             FROM evidence_uploads
             WHERE compiled_draft_id = $1
             ORDER BY uploaded_at DESC`,
            [validDraftId]
          ),
          tx.query<Record<string, unknown>>(
            `SELECT id, compiled_draft_id, lock_code, supplier_name, supplier_email, expires_at, used_at, revoked_at, created_at
             FROM supplier_upload_tokens
             WHERE compiled_draft_id = $1
             ORDER BY created_at DESC`,
            [validDraftId]
          )
        ]);

        const dag = parseJsonColumn<DagCompilationResult>(draftRes.rows[0].dag_result_json);
        const total = dag.evidenceLocks.length;
        const unlocked = dag.evidenceLocks.filter((l) => l.status === 'unlocked').length;

        return {
          evidenceUploads: uploadsRes.rows.map(mapEvidenceUploadRow),
          supplierLinks: linksRes.rows.map(mapSupplierLinkRow),
          marketReadinessPercent: total === 0 ? 100 : Math.round((unlocked / total) * 100)
        };
      });

      if (!data) {
        return reply.status(404).send({ error: 'Taslak bulunamadi.' });
      }
      return reply.send(data);
    }
  );

  app.post(
    '/api/v1/drafts/:id/evidence-upload',
    { preHandler: [requireAuth, requireCustomerPermission('evidence.unlock')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validDraftId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
      }

      const payload = await extractEvidenceUploadPayload(request);
      if ('error' in payload) {
        return reply.status(400).send({ error: payload.error });
      }

      const authUser = request.authUser!;
      const activeRules = await getActiveRulePackRules(staffDb);
      const outcome = await processEvidencePdfUpload({
        db,
        artifactStorage,
        activeRules,
        tenantId: authUser.tenantId,
        draftId: validDraftId,
        lockCode: payload.lockCode,
        fileName: payload.fileName,
        pdfBytes: payload.pdfBytes,
        uploaderType: 'tenant_user',
        uploaderName: payload.uploaderName || authUser.email,
        uploaderOrg: payload.uploaderOrg,
        reportReference: payload.reportReference,
        issuedDate: payload.issuedDate,
        signerIp: extractClientIp(request)
      });

      if (!outcome.ok) {
        return reply.status(outcome.status).send({ error: outcome.error });
      }

      const draftSummary = mapDraftRowToSummary(outcome.updatedDraftRow);
      await db
        .withTenant(authUser.tenantId, (tx) =>
          tx.query(
            `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
             VALUES ($1, $2, 'evidence_uploaded', $3, $4, $5)`,
            [
              randomUUID(),
              authUser.tenantId,
              `Kanıt Yüklendi: ${payload.lockCode}`,
              `"${draftSummary.productName}" için ${outcome.evidenceUpload.fileName} SHA-256 defterine işlendi (Hazırlık: %${outcome.marketReadinessPercent}).`,
              validDraftId
            ]
          )
        )
        .catch((err) => {
          request.log.warn({ err }, 'Evidence upload notification insert failed');
        });

      return reply.status(201).send({
        draft: draftSummary,
        evidenceUpload: outcome.evidenceUpload,
        ledgerEntry: outcome.ledgerEntry,
        marketReadinessPercent: outcome.marketReadinessPercent
      });
    }
  );

  app.post(
    '/api/v1/drafts/:id/evidence-links',
    { preHandler: [requireAuth, requireCustomerPermission('evidence.unlock')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validDraftId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
      }

      const parsed = SupplierLinkCreateSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message || 'Tedarikci link parametreleri gecersiz.'
        });
      }

      const body = parsed.data;
      const authUser = request.authUser!;
      const rawToken = randomBytes(24).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken, 'utf8').digest('hex');
      const expiresAt = new Date(Date.now() + body.expiresInHours * 3600 * 1000).toISOString();

      const created = await db.withTenant(authUser.tenantId, async (tx) => {
        const draftRes = await tx.query<{
          id: string;
          product_id: string;
          clickwrap_signed: boolean | number;
          dag_result_json: unknown;
          product_name: string;
          company_name: string;
        }>(
          `SELECT d.id, d.product_id, d.clickwrap_signed, d.dag_result_json, p.product_name, t.company_name
           FROM compiled_drafts d
           JOIN products p ON p.id = d.product_id
           JOIN tenants t ON t.id = d.tenant_id
           WHERE d.id = $1 LIMIT 1`,
          [validDraftId]
        );
        if (draftRes.rows.length === 0) {
          return { ok: false as const, status: 404 as const, error: 'Taslak bulunamadi.' };
        }
        const row = draftRes.rows[0];
        if (row.clickwrap_signed) {
          return {
            ok: false as const,
            status: 409 as const,
            error: 'Clickwrap imzalanmis taslak icin tedarikci linki olusturulamaz.'
          };
        }
        const dag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
        if (!dag.evidenceLocks.some((l) => l.lockId === body.lockCode)) {
          return {
            ok: false as const,
            status: 400 as const,
            error: `Gecersiz lockCode: ${body.lockCode}`
          };
        }

        const ins = await tx.query<Record<string, unknown>>(
          `INSERT INTO supplier_upload_tokens (
            id, tenant_id, product_id, compiled_draft_id, lock_code, token_hash,
            supplier_name, supplier_email, expires_at, created_by_user_id
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          RETURNING id, compiled_draft_id, lock_code, supplier_name, supplier_email, expires_at, used_at, revoked_at, created_at`,
          [
            randomUUID(),
            authUser.tenantId,
            String(row.product_id),
            validDraftId,
            body.lockCode,
            tokenHash,
            body.supplierName.trim(),
            body.supplierEmail?.trim() || null,
            expiresAt,
            authUser.userId
          ]
        );

        return {
          ok: true as const,
          link: mapSupplierLinkRow(ins.rows[0]),
          productName: String(row.product_name),
          companyName: String(row.company_name)
        };
      });

      if (!created.ok) {
        return reply.status(created.status).send({ error: created.error });
      }

      const uploadUrl = `${verifyBaseUrl}/upload-evidence/${rawToken}`;
      if (emailService && created.link.supplierEmail) {
        emailService
          .sendSupplierUploadInvite({
            to: created.link.supplierEmail,
            supplierName: created.link.supplierName,
            companyName: created.companyName,
            productName: created.productName,
            lockCode: body.lockCode,
            uploadUrl,
            expiresAt: created.link.expiresAt
          })
          .catch((err) => {
            request.log.warn({ err, supplierEmail: created.link.supplierEmail }, 'Supplier invite email failed');
          });
      }

      return reply.status(201).send({
        link: created.link,
        token: rawToken,
        uploadUrl,
        hashUploadUrl: `${verifyBaseUrl}/#/upload-evidence/${rawToken}`
      });
    }
  );

  app.post(
    '/api/v1/drafts/:id/evidence-links/:linkId/revoke',
    { preHandler: [requireAuth, requireCustomerPermission('evidence.unlock')] },
    async (request, reply) => {
      const { id, linkId } = request.params as { id: string; linkId: string };
      let validDraftId: string;
      let validLinkId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
        validLinkId = assertValidUuid(linkId, 'linkId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz UUID.' });
      }

      const revoked = await db.withTenant(request.authUser!.tenantId, async (tx) => {
        const res = await tx.query<Record<string, unknown>>(
          `UPDATE supplier_upload_tokens
           SET revoked_at = COALESCE(revoked_at, $1)
           WHERE id = $2 AND compiled_draft_id = $3
           RETURNING id, compiled_draft_id, lock_code, supplier_name, supplier_email, expires_at, used_at, revoked_at, created_at`,
          [new Date().toISOString(), validLinkId, validDraftId]
        );
        return res.rows[0] ?? null;
      });

      if (!revoked) {
        return reply.status(404).send({ error: 'Tedarikci yukleme baglantisi bulunamadi.' });
      }

      return reply.send({ link: mapSupplierLinkRow(revoked) });
    }
  );

  app.get(
    '/api/v1/drafts/:id/evidence-uploads/:uploadId/download',
    { preHandler: [requireAuth, requireCustomerPermission('draft.read')] },
    async (request, reply) => {
      const { id, uploadId } = request.params as { id: string; uploadId: string };
      let validDraftId: string;
      let validUploadId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
        validUploadId = assertValidUuid(uploadId, 'uploadId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz UUID.' });
      }

      const tenantId = request.authUser!.tenantId;
      const uploadRow = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<Record<string, unknown>>(
          `SELECT id, file_name, file_sha256, file_bytes
           FROM evidence_uploads
           WHERE id = $1 AND compiled_draft_id = $2
           LIMIT 1`,
          [validUploadId, validDraftId]
        );
        return res.rows[0] ?? null;
      });

      if (!uploadRow) {
        return reply.status(404).send({ error: 'Yuklenen kanit PDF dosyasi bulunamadi.' });
      }

      const sha = String(uploadRow.file_sha256).trim();
      const pdfBytes = await resolveStoredArtifact(uploadRow.file_bytes, tenantId, sha, 'pdf');
      const safeName = sanitizeEvidenceFileName(String(uploadRow.file_name), 'kanit');
      return reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', `attachment; filename="${safeName}"`)
        .header('X-Document-Sha256', sha)
        .send(pdfBytes);
    }
  );

  app.post(
    '/api/v1/drafts/:id/evidence-uploads/:uploadId/review',
    { preHandler: [requireAuth, requireCustomerPermission('evidence.unlock')] },
    async (request, reply) => {
      const { id, uploadId } = request.params as { id: string; uploadId: string };
      let validDraftId: string;
      let validUploadId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
        validUploadId = assertValidUuid(uploadId, 'uploadId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz UUID.' });
      }

      const ReviewSchema = z.object({
        status: z.enum(['approved', 'rejected']),
        note: z.string().max(400).optional()
      });
      const parsed = ReviewSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message || 'Inceleme verisi gecersiz.' });
      }

      const authUser = request.authUser!;
      const nowIso = new Date().toISOString();

      const txState = await db.withTenant(authUser.tenantId, async (tx) => {
        const upRes = await tx.query<Record<string, unknown>>(
          `UPDATE evidence_uploads
           SET review_status = $1,
               reviewed_by_email = $2,
               reviewed_at = $3,
               review_note = $4
           WHERE id = $5 AND compiled_draft_id = $6
           RETURNING *`,
          [
            parsed.data.status,
            authUser.email,
            nowIso,
            parsed.data.note?.trim() || null,
            validUploadId,
            validDraftId
          ]
        );
        if (upRes.rows.length === 0) {
          return { ok: false as const, status: 404 as const, error: 'Kanit kaydi bulunamadi.' };
        }
        const uploadRow = upRes.rows[0];
        const lockCode = String(uploadRow.lock_code);

        const draftRes = await tx.query<Record<string, unknown>>(
          `SELECT d.id, d.clickwrap_signed, d.compiled_at_utc, d.rule_pack_version, d.rule_pack_sha256,
                  d.dag_result_json, p.product_name, p.model_code, p.input_json
           FROM compiled_drafts d
           JOIN products p ON p.id = d.product_id
           WHERE d.id = $1 FOR UPDATE`,
          [validDraftId]
        );
        if (draftRes.rows.length === 0) {
          return { ok: false as const, status: 404 as const, error: 'Taslak bulunamadi.' };
        }
        if (Boolean(draftRes.rows[0].clickwrap_signed) && parsed.data.status === 'rejected') {
          return {
            ok: false as const,
            status: 409 as const,
            error: 'Clickwrap imzali taslaktaki kanit reddedilemez; yeni revizyon derleyin.'
          };
        }

        if (parsed.data.status === 'rejected') {
          await tx.query(
            `DELETE FROM evidence_unlocks WHERE compiled_draft_id = $1 AND lock_id = $2`,
            [validDraftId, lockCode]
          );
        }

        const unlocksRes = await tx.query<Record<string, unknown>>(
          `SELECT lock_id, report_reference, accredited_lab, issued_date, verified_by_engineer
           FROM evidence_unlocks WHERE compiled_draft_id = $1`,
          [validDraftId]
        );

        return {
          ok: true as const,
          evidenceUpload: mapEvidenceUploadRow(uploadRow),
          draftRow: draftRes.rows[0],
          unlocks: unlocksRes.rows
        };
      });

      if (!txState.ok) {
        return reply.status(txState.status).send({ error: txState.error });
      }

      if (parsed.data.status === 'rejected') {
        const vector = parseJsonColumn<ProductParameterVector>(txState.draftRow.input_json);
        const prevDag = parseJsonColumn<DagCompilationResult>(txState.draftRow.dag_result_json);
        const unlockedLocks: EvidenceLock[] = txState.unlocks.map((u) => {
          const matched = prevDag.evidenceLocks.find((l) => l.lockId === String(u.lock_id));
          return {
            lockId: String(u.lock_id),
            ruleId: matched?.ruleId ?? String(u.lock_id).replace(/^LOCK-/, ''),
            prefix: matched?.prefix ?? 'KANIT_GEREKLİ',
            normativeCode: matched?.normativeCode ?? '',
            clauseCode: matched?.clauseCode ?? '',
            promptTr: matched?.promptTr ?? '',
            promptEn: matched?.promptEn ?? '',
            status: 'unlocked',
            reportReference: String(u.report_reference),
            accreditedLab: String(u.accredited_lab),
            issuedDate: String(u.issued_date),
            verifiedByEngineer: String(u.verified_by_engineer)
          };
        });
        const activeRules = await getActiveRulePackRules(staffDb);
        const recompiledDag = compileComplianceDag(
          vector,
          activeRules,
          String(txState.draftRow.rule_pack_version),
          String(txState.draftRow.rule_pack_sha256).trim(),
          unlockedLocks
        );
        const recompiledIr = buildDocumentIR(vector, recompiledDag, String(txState.draftRow.compiled_at_utc));
        const [docxBuf, pdfBuf] = await Promise.all([
          generateDeterministicDocx(recompiledIr),
          generateDeterministicPdf(recompiledIr)
        ]);
        const docxSha = sha256BufferHex(docxBuf);
        const pdfSha = sha256BufferHex(pdfBuf);
        const storeExternally = Boolean(artifactStorage && artifactStorage.mode !== 'db');
        if (storeExternally && artifactStorage) {
          await Promise.all([
            artifactStorage.putObject({
              tenantId: authUser.tenantId,
              sha256: docxSha,
              extension: 'docx',
              contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              bytes: docxBuf
            }),
            artifactStorage.putObject({
              tenantId: authUser.tenantId,
              sha256: pdfSha,
              extension: 'pdf',
              contentType: 'application/pdf',
              bytes: pdfBuf
            })
          ]);
        }

        const updatedDraft = await db.withTenant(authUser.tenantId, async (tx) => {
          const res = await tx.query<Record<string, unknown>>(
            `UPDATE compiled_drafts
             SET dag_result_json = $2::jsonb, document_ir_json = $3::jsonb,
                 docx_sha256 = $4, pdf_sha256 = $5, docx_bytes = $6, pdf_bytes = $7
             WHERE id = $1
             RETURNING id, product_id, client_id, rule_pack_version, rule_pack_sha256,
                       input_payload_sha256, output_language, compiled_at_utc, dag_result_json,
                       document_ir_json, docx_sha256, pdf_sha256, clickwrap_signed, clickwrap_version,
                       signed_at, needs_review, needs_review_reason, parent_draft_id, revision_number, approval_status`,
            [
              validDraftId,
              JSON.stringify(recompiledDag),
              JSON.stringify(recompiledIr),
              docxSha,
              pdfSha,
              storeExternally ? Buffer.alloc(0) : docxBuf,
              storeExternally ? Buffer.alloc(0) : pdfBuf
            ]
          );
          return res.rows[0];
        });

        const draftSummary = mapDraftRowToSummary({
          ...updatedDraft,
          product_name: String(txState.draftRow.product_name),
          model_code: String(txState.draftRow.model_code),
          input_json: vector
        });

        return reply.send({
          evidenceUpload: txState.evidenceUpload,
          marketReadinessPercent: draftSummary.marketReadinessPercent,
          draft: draftSummary
        });
      }

      return reply.send({ evidenceUpload: txState.evidenceUpload });
    }
  );

  app.get(
    '/api/v1/public/evidence-upload/:token',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { token } = request.params as { token: string };
      const clean = (token || '').trim();
      if (!/^[a-f0-9]{24,128}$/i.test(clean)) {
        return reply.status(400).send({ error: 'Gecersiz yukleme token formati.' });
      }

      const tokenHash = createHash('sha256').update(clean, 'utf8').digest('hex');
      const res = await db.querySystem<Record<string, unknown>>(
        `SELECT
          s.id, s.tenant_id, s.compiled_draft_id, s.lock_code, s.supplier_name, s.expires_at, s.used_at, s.revoked_at,
          p.product_name, p.model_code, t.company_name, d.dag_result_json
         FROM supplier_upload_tokens s
         JOIN compiled_drafts d ON d.id = s.compiled_draft_id
         JOIN products p ON p.id = s.product_id
         JOIN tenants t ON t.id = s.tenant_id
         WHERE s.token_hash = $1
         LIMIT 1`,
        [tokenHash]
      );

      if (res.rows.length === 0) {
        return reply.status(404).send({ error: 'Tedarikci kanit yukleme baglantisi bulunamadi.' });
      }

      const row = res.rows[0];
      if (row.revoked_at) {
        return reply.status(410).send({
          error: 'Bu tedarikci yukleme linki uretici tarafindan iptal edilmistir (410).'
        });
      }
      if (row.used_at) {
        return reply.status(410).send({
          error: 'Bu tek kullanimlik yukleme linki daha once kullanilmis ve kapatilmistir.'
        });
      }
      const expMs = Date.parse(String(row.expires_at));
      if (Number.isFinite(expMs) && Date.now() > expMs) {
        return reply.status(410).send({ error: 'Bu yukleme linkinin suresi dolmustur.' });
      }

      const dag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
      const matchedLock = dag.evidenceLocks.find((l) => l.lockId === String(row.lock_code));

      return reply.send({
        valid: true,
        lockCode: String(row.lock_code),
        lockPrefix: matchedLock?.prefix ?? 'TEST_RAPORU_GEREKLİ',
        normativeCode: matchedLock?.normativeCode ?? '',
        clauseCode: matchedLock?.clauseCode ?? '',
        promptTr: matchedLock?.promptTr ?? '',
        promptEn: matchedLock?.promptEn ?? '',
        productName: String(row.product_name),
        modelCode: String(row.model_code),
        manufacturerName: String(row.company_name),
        supplierName: String(row.supplier_name),
        expiresAt: row.expires_at instanceof Date ? row.expires_at.toISOString() : String(row.expires_at)
      });
    }
  );

  app.post(
    '/api/v1/public/evidence-upload/:token',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { token } = request.params as { token: string };
      const clean = (token || '').trim();
      if (!/^[a-f0-9]{24,128}$/i.test(clean)) {
        return reply.status(400).send({ error: 'Gecersiz yukleme token formati.' });
      }

      const tokenHash = createHash('sha256').update(clean, 'utf8').digest('hex');
      const tokenLookup = await db.querySystem<Record<string, unknown>>(
        `SELECT id, tenant_id, compiled_draft_id, lock_code, supplier_name, expires_at, used_at, revoked_at
         FROM supplier_upload_tokens
         WHERE token_hash = $1
         LIMIT 1`,
        [tokenHash]
      );

      if (tokenLookup.rows.length === 0) {
        return reply.status(404).send({ error: 'Yukleme linki bulunamadi.' });
      }
      const tokenRow = tokenLookup.rows[0];
      if (tokenRow.revoked_at) {
        return reply.status(410).send({ error: 'Bu tedarikci yukleme linki iptal edilmistir (410).' });
      }
      if (tokenRow.used_at) {
        return reply.status(410).send({
          error: 'Bu tek kullanimlik yukleme linki zaten kullanilmistir (410).'
        });
      }
      const expMs = Date.parse(String(tokenRow.expires_at));
      if (Number.isFinite(expMs) && Date.now() > expMs) {
        return reply.status(410).send({ error: 'Bu yukleme linkinin suresi dolmustur.' });
      }

      let fileName = `${String(tokenRow.lock_code)}.pdf`;
      let pdfBytes: Buffer;
      let uploaderName = String(tokenRow.supplier_name);
      let uploaderOrg = String(tokenRow.supplier_name);
      let reportReference: string | undefined;
      let issuedDate: string | undefined;
      let acceptedAccuracyAndKvkk: boolean | undefined;

      if (request.isMultipart()) {
        const fields: Record<string, string> = {};
        let fileBuf: Buffer | null = null;
        for await (const part of request.parts()) {
          if (part.type === 'file') {
            fileName = part.filename || fileName;
            fileBuf = await part.toBuffer();
          } else {
            fields[part.fieldname] = String(part.value ?? '').trim();
          }
        }
        if (!fileBuf) {
          return reply.status(400).send({ error: 'Yuklenecek PDF dosyasi eklenmedi.' });
        }
        pdfBytes = fileBuf;
        uploaderName = fields.uploaderName || uploaderName;
        uploaderOrg = fields.uploaderOrg || fields.accreditedLab || uploaderOrg;
        reportReference = fields.reportReference || undefined;
        issuedDate = fields.issuedDate || undefined;
        if (fields.acceptedAccuracyAndKvkk !== undefined) {
          acceptedAccuracyAndKvkk = fields.acceptedAccuracyAndKvkk === 'true';
        }
      } else {
        const body = (request.body ?? {}) as {
          fileName?: string;
          fileBase64?: string;
          uploaderName?: string;
          uploaderOrg?: string;
          accreditedLab?: string;
          reportReference?: string;
          issuedDate?: string;
          acceptedAccuracyAndKvkk?: boolean;
        };
        if (!body.fileBase64) {
          return reply.status(400).send({ error: 'fileBase64 veya multipart PDF zorunludur.' });
        }
        pdfBytes = Buffer.from(
          body.fileBase64.replace(/^data:application\/pdf;base64,/i, '').trim(),
          'base64'
        );
        if (body.fileName) fileName = body.fileName;
        if (body.uploaderName) uploaderName = body.uploaderName.trim();
        if (body.uploaderOrg || body.accreditedLab) {
          uploaderOrg = (body.uploaderOrg || body.accreditedLab || uploaderOrg).trim();
        }
        if (body.reportReference) reportReference = body.reportReference.trim();
        if (body.issuedDate) issuedDate = body.issuedDate.trim();
        acceptedAccuracyAndKvkk = body.acceptedAccuracyAndKvkk;
      }

      if (acceptedAccuracyAndKvkk === false) {
        return reply.status(400).send({
          error: 'Yuklenen PDF belgesinin dogrulugu ve KVKK aydinlatma onayi reddedilemez.'
        });
      }

      const prePdfCheck = validatePdfUploadBuffer(pdfBytes);
      if (!prePdfCheck.ok) {
        return reply.status(400).send({ error: prePdfCheck.error });
      }

      const tenantId = String(tokenRow.tenant_id);
      const tokenId = String(tokenRow.id);
      const activeRules = await getActiveRulePackRules(staffDb);

      const outcome = await processEvidencePdfUpload({
        db,
        artifactStorage,
        activeRules,
        tenantId,
        draftId: String(tokenRow.compiled_draft_id),
        lockCode: String(tokenRow.lock_code),
        fileName,
        pdfBytes,
        uploaderType: 'supplier_token',
        uploaderName,
        uploaderOrg,
        reportReference,
        issuedDate,
        signerIp: extractClientIp(request),
        supplierTokenId: tokenId,
        supplierLegalAcceptedAt: acceptedAccuracyAndKvkk ? new Date().toISOString() : null
      });

      if (!outcome.ok) {
        return reply.status(outcome.status).send({ error: outcome.error });
      }

      const draftProductName = String(outcome.updatedDraftRow.product_name ?? 'Teknik Dosya');
      await db
        .withTenant(tenantId, (tx) =>
          tx.query(
            `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
             VALUES ($1, $2, 'supplier_evidence_uploaded', $3, $4, $5)`,
            [
              randomUUID(),
              tenantId,
              `Tedarikçi Kanıtı Geldi: ${String(tokenRow.lock_code)}`,
              `${uploaderName} (${uploaderOrg}) "${draftProductName}" için ${outcome.evidenceUpload.fileName} yükledi (Hazırlık: %${outcome.marketReadinessPercent}).`,
              String(tokenRow.compiled_draft_id)
            ]
          )
        )
        .catch((err) => {
          request.log.warn({ err }, 'Supplier upload notification failed');
        });

      if (emailService) {
        const ownerRes = await db
          .querySystem<{ email: string }>(
            `SELECT email FROM users WHERE tenant_id = $1 AND is_active = true ORDER BY created_at ASC LIMIT 1`,
            [tenantId]
          )
          .catch(() => ({ rows: [] as Array<{ email: string }> }));
        if (ownerRes.rows[0]?.email) {
          emailService
            .sendEvidenceUploadedNotification({
              to: ownerRes.rows[0].email,
              productName: draftProductName,
              lockCode: String(tokenRow.lock_code),
              fileName: outcome.evidenceUpload.fileName,
              fileSha256: outcome.evidenceUpload.fileSha256,
              portalUrl: `${verifyBaseUrl}/app/drafts/${String(tokenRow.compiled_draft_id)}`
            })
            .catch((err) => {
              request.log.warn({ err }, 'Evidence uploaded email failed');
            });
        }
      }

      return reply.status(201).send({
        uploaded: true,
        evidenceUpload: outcome.evidenceUpload,
        ledgerRecordHash: outcome.ledgerEntry.ledgerRecordHash,
        marketReadinessPercent: outcome.marketReadinessPercent
      });
    }
  );
}
