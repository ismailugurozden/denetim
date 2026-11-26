import { createHash, randomUUID } from 'node:crypto';
import {
  compileComplianceDag,
  type AuditLedgerEntry,
  type DagCompilationResult,
  type EvidenceLock,
  type ProductParameterVector,
  type RuleNode
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { buildDocumentIR } from '../compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../compiler/docxGenerator.js';
import { generateDeterministicPdf } from '../compiler/pdfGenerator.js';
import { parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import type { ArtifactStorageAdapter } from '../storage/artifactStorage.js';

export const MAX_EVIDENCE_PDF_BYTES = 15 * 1024 * 1024;

export interface EvidenceUploadDto {
  id: string;
  productId: string;
  compiledDraftId: string;
  lockCode: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  fileSha256: string;
  uploaderType: 'tenant_user' | 'supplier_token';
  uploaderName: string;
  uploaderOrg: string | null;
  reportReference: string | null;
  issuedDate: string | null;
  ledgerRecordHash: string;
  reviewStatus: 'approved' | 'pending' | 'rejected';
  reviewedByEmail: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  supplierLegalAcceptedAt: string | null;
  uploadedAt: string;
}

export interface SupplierUploadLinkDto {
  id: string;
  compiledDraftId: string;
  lockCode: string;
  supplierName: string;
  supplierEmail: string | null;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export function computeMarketReadinessPercent(dag: Pick<DagCompilationResult, 'evidenceLocks'>): number {
  const total = dag.evidenceLocks?.length ?? 0;
  if (total === 0) return 100;
  const unlocked = dag.evidenceLocks.filter((l) => l.status === 'unlocked').length;
  return Math.round((unlocked / total) * 100);
}

export function sanitizeEvidenceFileName(rawName: string | undefined, fallbackLockCode: string): string {
  const base = (rawName || `${fallbackLockCode}_kanit.pdf`)
    .replace(/[/\\]/g, '_')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '');
  const trimmed = base.slice(0, 120) || `${fallbackLockCode}_kanit.pdf`;
  return trimmed.toLowerCase().endsWith('.pdf') ? trimmed : `${trimmed}.pdf`;
}

export function validatePdfUploadBuffer(buf: Buffer): { ok: true } | { ok: false; error: string } {
  if (!buf || buf.length < 8) {
    return { ok: false, error: 'Yuklenen PDF dosyasi bos veya gecersiz.' };
  }
  if (buf.length > MAX_EVIDENCE_PDF_BYTES) {
    return { ok: false, error: 'Kanit PDF dosyasi en fazla 15 MB olabilir.' };
  }
  if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return {
      ok: false,
      error: 'Yalnizca gecerli PDF (%PDF-) belgeleri kanit kilidine yuklenebilir.'
    };
  }
  const tailSlice = buf.subarray(Math.max(0, buf.length - 1024)).toString('latin1');
  if (!tailSlice.includes('%%EOF')) {
    return {
      ok: false,
      error: 'PDF dosyasi eksik veya bozuk (%%EOF sonlandirma isareti bulunamadi).'
    };
  }
  const fullLatin1 = buf.toString('latin1');
  if (/\/(JavaScript|JS|Launch|OpenAction|AA)(?=[\s/<>[\]()\r\n])/.test(fullLatin1)) {
    return {
      ok: false,
      error: 'Guvenlik politikasi: Gomulu JavaScript, Launch veya OpenAction iceren PDF belgeleri reddedildi.'
    };
  }
  return { ok: true };
}

export function mapEvidenceUploadRow(row: Record<string, unknown>): EvidenceUploadDto {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    compiledDraftId: String(row.compiled_draft_id),
    lockCode: String(row.lock_code),
    fileName: String(row.file_name),
    mimeType: String(row.mime_type || 'application/pdf'),
    fileSize: Number(row.file_size),
    fileSha256: String(row.file_sha256).trim(),
    uploaderType: String(row.uploader_type) as 'tenant_user' | 'supplier_token',
    uploaderName: String(row.uploader_name),
    uploaderOrg: row.uploader_org ? String(row.uploader_org) : null,
    reportReference: row.report_reference ? String(row.report_reference) : null,
    issuedDate: row.issued_date ? String(row.issued_date) : null,
    ledgerRecordHash: String(row.ledger_record_hash).trim(),
    reviewStatus: (row.review_status ? String(row.review_status) : 'approved') as 'approved' | 'pending' | 'rejected',
    reviewedByEmail: row.reviewed_by_email ? String(row.reviewed_by_email) : null,
    reviewedAt: row.reviewed_at
      ? row.reviewed_at instanceof Date
        ? row.reviewed_at.toISOString()
        : String(row.reviewed_at)
      : null,
    reviewNote: row.review_note ? String(row.review_note) : null,
    supplierLegalAcceptedAt: row.supplier_legal_accepted_at
      ? row.supplier_legal_accepted_at instanceof Date
        ? row.supplier_legal_accepted_at.toISOString()
        : String(row.supplier_legal_accepted_at)
      : null,
    uploadedAt:
      row.uploaded_at instanceof Date ? row.uploaded_at.toISOString() : String(row.uploaded_at)
  };
}

export function mapSupplierLinkRow(row: Record<string, unknown>): SupplierUploadLinkDto {
  return {
    id: String(row.id),
    compiledDraftId: String(row.compiled_draft_id),
    lockCode: String(row.lock_code),
    supplierName: String(row.supplier_name),
    supplierEmail: row.supplier_email ? String(row.supplier_email) : null,
    expiresAt: row.expires_at instanceof Date ? row.expires_at.toISOString() : String(row.expires_at),
    usedAt: row.used_at
      ? row.used_at instanceof Date
        ? row.used_at.toISOString()
        : String(row.used_at)
      : null,
    revokedAt: row.revoked_at
      ? row.revoked_at instanceof Date
        ? row.revoked_at.toISOString()
        : String(row.revoked_at)
      : null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
  };
}

export interface ProcessEvidencePdfParams {
  db: DatabaseAdapter;
  artifactStorage?: ArtifactStorageAdapter;
  activeRules?: RuleNode[];
  tenantId: string;
  draftId: string;
  lockCode: string;
  fileName: string;
  pdfBytes: Buffer;
  uploaderType: 'tenant_user' | 'supplier_token';
  uploaderName: string;
  uploaderOrg?: string;
  reportReference?: string;
  issuedDate?: string;
  signerIp: string;
  supplierTokenId?: string;
  supplierLegalAcceptedAt?: string | null;
}

export async function processEvidencePdfUpload(
  params: ProcessEvidencePdfParams
): Promise<
  | { ok: false; status: 400 | 404 | 409 | 410; error: string }
  | {
      ok: true;
      updatedDraftRow: Record<string, unknown>;
      evidenceUpload: EvidenceUploadDto;
      ledgerEntry: AuditLedgerEntry;
      marketReadinessPercent: number;
    }
> {
  const {
    db,
    artifactStorage,
    activeRules,
    tenantId,
    draftId,
    lockCode,
    pdfBytes,
    uploaderType,
    uploaderName,
    uploaderOrg,
    reportReference,
    issuedDate,
    signerIp,
    supplierTokenId,
    supplierLegalAcceptedAt
  } = params;

  const pdfCheck = validatePdfUploadBuffer(pdfBytes);
  if (!pdfCheck.ok) {
    return { ok: false, status: 400, error: pdfCheck.error };
  }

  const safeFileName = sanitizeEvidenceFileName(params.fileName, lockCode);
  const fileSha256 = createHash('sha256').update(pdfBytes).digest('hex');
  const resolvedReportRef = (reportReference || `PDF-${fileSha256.slice(0, 12).toUpperCase()}`).slice(0, 160);
  const resolvedOrg = (uploaderOrg || uploaderName).slice(0, 160);
  const resolvedIssuedDate = (issuedDate || new Date().toISOString().slice(0, 10)).slice(0, 20);

  // Step 1: Read-only preflight inside tenant RLS (NO mutations yet so failed compile/upload never burns tokens or writes unlocks)
  const state = await db.withTenant(tenantId, async (tx) => {
    if (supplierTokenId) {
      const tokRes = await tx.query<{
        used_at: string | null;
        revoked_at: string | null;
        expires_at: string;
      }>(
        `SELECT used_at, revoked_at, expires_at
         FROM supplier_upload_tokens
         WHERE id = $1
         LIMIT 1`,
        [supplierTokenId]
      );
      if (tokRes.rows.length === 0) {
        return { ok: false as const, status: 404 as const, error: 'Yukleme linki bulunamadi.' };
      }
      const tok = tokRes.rows[0];
      if (tok.revoked_at) {
        return { ok: false as const, status: 410 as const, error: 'Bu tedarikci yukleme linki iptal edilmistir.' };
      }
      if (tok.used_at) {
        return {
          ok: false as const,
          status: 410 as const,
          error: 'Bu tek kullanimlik yukleme linki daha once kullanilmistir.'
        };
      }
      const expMs = Date.parse(String(tok.expires_at));
      if (Number.isFinite(expMs) && Date.now() > expMs) {
        return { ok: false as const, status: 410 as const, error: 'Bu yukleme linkinin suresi dolmustur.' };
      }
    }

    const res = await tx.query<Record<string, unknown>>(
      `SELECT
        d.id,
        d.product_id,
        d.clickwrap_signed,
        d.compiled_at_utc,
        d.rule_pack_version,
        d.rule_pack_sha256,
        d.dag_result_json,
        p.product_name,
        p.model_code,
        p.input_json,
        t.vkn
      FROM compiled_drafts d
      JOIN products p ON p.id = d.product_id
      JOIN tenants t ON t.id = d.tenant_id
      WHERE d.id = $1
      LIMIT 1`,
      [draftId]
    );

    if (res.rows.length === 0) {
      return { ok: false as const, status: 404 as const, error: 'Taslak bulunamadi.' };
    }

    const row = res.rows[0];
    if (row.clickwrap_signed) {
      return {
        ok: false as const,
        status: 409 as const,
        error:
          'Bu taslak Clickwrap ile muhurlendigi icin uzerinde kanit kilidi degistirilemez. Yeni bir revizyon derleyin.'
      };
    }

    const prevDag = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
    const lockExists = prevDag.evidenceLocks.some((l) => l.lockId === lockCode);
    if (!lockExists) {
      return {
        ok: false as const,
        status: 400 as const,
        error: `Gecersiz lockCode: ${lockCode} bu taslakta aktif degil.`
      };
    }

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
      [draftId]
    );

    const unlockMap = new Map(unlocksRes.rows.map((u) => [u.lock_id, u]));
    unlockMap.set(lockCode, {
      lock_id: lockCode,
      report_reference: resolvedReportRef,
      accredited_lab: resolvedOrg,
      issued_date: resolvedIssuedDate,
      verified_by_engineer: uploaderName.slice(0, 160)
    });

    const unlockedLocks: EvidenceLock[] = Array.from(unlockMap.values()).map((u) => {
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
      productId: String(row.product_id),
      productName: String(row.product_name),
      modelCode: String(row.model_code),
      tenantVkn: String(row.vkn),
      vector: parseJsonColumn<ProductParameterVector>(row.input_json),
      compiledAtUtc: String(row.compiled_at_utc),
      rulePackVersion: String(row.rule_pack_version),
      rulePackSha256: String(row.rule_pack_sha256).trim(),
      unlockedLocks
    };
  });

  if (!state.ok) {
    return state;
  }

  // Step 2: Recompile deterministic DAG -> DocumentIR -> DOCX + PDF & write external storage before DB mutation
  const recompiledDag = compileComplianceDag(
    state.vector,
    activeRules ?? RULE_PACK_V2026_11.rules,
    state.rulePackVersion,
    state.rulePackSha256,
    state.unlockedLocks
  );
  const recompiledIr = buildDocumentIR(state.vector, recompiledDag, state.compiledAtUtc);

  const [docxBuffer, pdfBuffer] = await Promise.all([
    generateDeterministicDocx(recompiledIr),
    generateDeterministicPdf(recompiledIr)
  ]);

  const docxSha256 = createHash('sha256').update(docxBuffer).digest('hex');
  const draftPdfSha256 = createHash('sha256').update(pdfBuffer).digest('hex');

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
        sha256: draftPdfSha256,
        extension: 'pdf',
        contentType: 'application/pdf',
        bytes: pdfBuffer
      }),
      artifactStorage.putObject({
        tenantId,
        sha256: fileSha256,
        extension: 'pdf',
        contentType: 'application/pdf',
        bytes: pdfBytes
      })
    ]);
  }
  const dbDocxBytes = storeExternally ? Buffer.alloc(0) : docxBuffer;
  const dbPdfBytes = storeExternally ? Buffer.alloc(0) : pdfBuffer;
  const dbUploadBytes = storeExternally ? Buffer.alloc(0) : pdfBytes;

  // Step 3: Append uploaded PDF SHA-256 into immutable sha256_audit_ledger chain
  const ledgerEntry = await db.appendAuditLedger({
    tenantId,
    compiledDraftId: draftId,
    signerTaxId: state.tenantVkn,
    clickwrapVersion: `EV:${lockCode.slice(0, 28)}`,
    signerIp,
    inputPayloadSha256: recompiledDag.inputSha256,
    rulePackSha256: state.rulePackSha256,
    docxSha256,
    pdfSha256: fileSha256
  });

  // Step 4: Single atomic transaction with FOR UPDATE + atomic supplier token consumption + evidence_unlocks + compiled_drafts + evidence_uploads
  const saved = await db.withTenant(tenantId, async (tx) => {
    const lockDraft = await tx.query<{ clickwrap_signed: boolean | number }>(
      `SELECT clickwrap_signed FROM compiled_drafts WHERE id = $1 FOR UPDATE`,
      [draftId]
    );
    if (lockDraft.rows.length === 0) {
      return { ok: false as const, status: 404 as const, error: 'Taslak bulunamadi.' };
    }
    if (lockDraft.rows[0].clickwrap_signed) {
      return {
        ok: false as const,
        status: 409 as const,
        error: 'Taslak bu esnada Clickwrap ile imzalandigi icin kanit yuklenemez.'
      };
    }

    if (supplierTokenId) {
      const nowIso = new Date().toISOString();
      const consumeRes = await tx.query<{ id: string }>(
        `UPDATE supplier_upload_tokens
         SET used_at = $1
         WHERE id = $2
           AND used_at IS NULL
           AND revoked_at IS NULL
           AND expires_at > $1
         RETURNING id`,
        [nowIso, supplierTokenId]
      );
      if (consumeRes.rows.length === 0) {
        return {
          ok: false as const,
          status: 410 as const,
          error: 'Bu tek kullanimlik yukleme linki baska bir islem tarafindan kullanilmis, iptal edilmis veya suresi dolmustur.'
        };
      }
    }

    await tx.query(
      `INSERT INTO evidence_unlocks (
        tenant_id, compiled_draft_id, lock_id, report_reference, accredited_lab, issued_date, verified_by_engineer
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (compiled_draft_id, lock_id) DO UPDATE SET
        report_reference = EXCLUDED.report_reference,
        accredited_lab = EXCLUDED.accredited_lab,
        issued_date = EXCLUDED.issued_date,
        verified_by_engineer = EXCLUDED.verified_by_engineer`,
      [tenantId, draftId, lockCode, resolvedReportRef, resolvedOrg, resolvedIssuedDate, uploaderName.slice(0, 160)]
    );

    const updDraft = await tx.query<Record<string, unknown>>(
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
        draftId,
        JSON.stringify(recompiledDag),
        JSON.stringify(recompiledIr),
        docxSha256,
        draftPdfSha256,
        dbDocxBytes,
        dbPdfBytes
      ]
    );

    const insUpload = await tx.query<Record<string, unknown>>(
      `INSERT INTO evidence_uploads (
        id, tenant_id, product_id, compiled_draft_id, lock_code, file_name, mime_type,
        file_size, file_sha256, file_bytes, uploader_type, uploader_name, uploader_org,
        report_reference, issued_date, ledger_record_hash, review_status, supplier_legal_accepted_at
      ) VALUES ($1, $2, $3, $4, $5, $6, 'application/pdf', $7, $8, $9, $10, $11, $12, $13, $14, $15, 'approved', $16)
      RETURNING *`,
      [
        randomUUID(),
        tenantId,
        state.productId,
        draftId,
        lockCode,
        safeFileName,
        pdfBytes.length,
        fileSha256,
        dbUploadBytes,
        uploaderType,
        uploaderName.slice(0, 160),
        resolvedOrg,
        resolvedReportRef,
        resolvedIssuedDate,
        ledgerEntry.ledgerRecordHash,
        supplierLegalAcceptedAt || null
      ]
    );

    return {
      ok: true as const,
      updatedDraftRow: {
        ...updDraft.rows[0],
        product_name: state.productName,
        model_code: state.modelCode,
        input_json: state.vector
      },
      evidenceUpload: mapEvidenceUploadRow(insUpload.rows[0])
    };
  });

  if (!saved.ok) {
    return saved;
  }

  return {
    ok: true,
    updatedDraftRow: saved.updatedDraftRow,
    evidenceUpload: saved.evidenceUpload,
    ledgerEntry,
    marketReadinessPercent: computeMarketReadinessPercent(recompiledDag)
  };
}
