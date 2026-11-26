import { createHash, randomUUID } from 'node:crypto';
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import Papa from 'papaparse';
import {
  compileComplianceDag,
  normalizeBomRows,
  parseXlsxBufferToRows,
  ProductParameterVectorSchema,
  type DagCompilationResult,
  type DocumentIR,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import { RULE_PACK_V2026_11 } from '@isohaccp/rule-packs';
import { buildDocumentIR } from '../compiler/documentIrBuilder.js';
import { generateDeterministicDocx } from '../compiler/docxGenerator.js';
import { generateDeterministicPdf } from '../compiler/pdfGenerator.js';
import { requireCustomerPermission } from '../auth/security.js';
import type { StaffDatabaseAdapter } from '../db/staffDatabaseAdapter.js';
import { assertValidUuid, parseJsonColumn, type DatabaseAdapter } from '../db/types.js';
import { computeMarketReadinessPercent } from '../services/evidenceUploadService.js';
import { getActiveRulePackMetadata, getActiveRulePackRules } from '../services/ojeuSyncService.js';
import type { ArtifactStorageAdapter } from '../storage/artifactStorage.js';

export interface CompiledDraftSummaryDto {
  draftId: string;
  productId: string;
  clientId: string | null;
  productName: string;
  modelCode: string;
  outputLanguage: 'tr' | 'en' | 'bilingual';
  compiledAtUtc: string;
  rulePackVersion: string;
  rulePackSha256: string;
  inputPayloadSha256: string;
  docxSha256: string;
  pdfSha256: string;
  clickwrapSigned: boolean;
  clickwrapVersion: string | null;
  signedAt: string | null;
  needsReview: boolean;
  needsReviewReason: string | null;
  parentDraftId: string | null;
  revisionNumber: number;
  approvalStatus: 'draft' | 'pending_signature' | 'signed';
  marketReadinessPercent: number;
  inputVector?: ProductParameterVector;
  dagResult: DagCompilationResult;
  documentIr: DocumentIR;
}

export function mapDraftRowToSummary(row: Record<string, unknown>): CompiledDraftSummaryDto {
  const signedAtRaw = row.signed_at;
  const signedAt = signedAtRaw
    ? signedAtRaw instanceof Date
      ? signedAtRaw.toISOString()
      : String(signedAtRaw)
    : null;

  const inputVector =
    row.input_json !== undefined && row.input_json !== null
      ? parseJsonColumn<ProductParameterVector>(row.input_json)
      : undefined;

  const dagResult = parseJsonColumn<DagCompilationResult>(row.dag_result_json);
  const signed = Boolean(row.clickwrap_signed);

  return {
    draftId: String(row.id),
    productId: String(row.product_id),
    clientId: row.client_id ? String(row.client_id) : null,
    productName: String(row.product_name),
    modelCode: String(row.model_code),
    outputLanguage: String(row.output_language) as 'tr' | 'en' | 'bilingual',
    compiledAtUtc: String(row.compiled_at_utc),
    rulePackVersion: String(row.rule_pack_version),
    rulePackSha256: String(row.rule_pack_sha256).trim(),
    inputPayloadSha256: String(row.input_payload_sha256).trim(),
    docxSha256: String(row.docx_sha256).trim(),
    pdfSha256: String(row.pdf_sha256).trim(),
    clickwrapSigned: signed,
    clickwrapVersion: row.clickwrap_version ? String(row.clickwrap_version) : null,
    signedAt,
    needsReview: Boolean(row.needs_review),
    needsReviewReason: row.needs_review_reason ? String(row.needs_review_reason) : null,
    parentDraftId: row.parent_draft_id ? String(row.parent_draft_id) : null,
    revisionNumber: Number(row.revision_number ?? 1),
    approvalStatus: signed
      ? 'signed'
      : ((row.approval_status ? String(row.approval_status) : 'draft') as
          | 'draft'
          | 'pending_signature'
          | 'signed'),
    marketReadinessPercent: computeMarketReadinessPercent(dagResult),
    inputVector,
    dagResult,
    documentIr: parseJsonColumn<DocumentIR>(row.document_ir_json)
  };
}

export function sha256BufferHex(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

const UNLIMITED_TIERS = new Set(['consultant_pro_79', 'factory_249']);

export interface CompilerRoutesDeps {
  db: DatabaseAdapter;
  staffDb?: StaffDatabaseAdapter;
  requireAuth: preHandlerHookHandler;
  artifactStorage?: ArtifactStorageAdapter;
}

export async function registerCompilerRoutes(app: FastifyInstance, deps: CompilerRoutesDeps): Promise<void> {
  const { db, staffDb, requireAuth, artifactStorage } = deps;

  app.post(
    '/api/v1/bom/parse',
    { preHandler: [requireAuth, requireCustomerPermission('bom.parse')] },
    async (request, reply) => {
      let rawRows: Array<Record<string, unknown>>;

      if (request.isMultipart()) {
        const file = await request.file();
        if (!file) {
          return reply.status(400).send({ error: 'BOM dosyasi yuklenmedi.' });
        }
        const buf = await file.toBuffer();
        const lower = (file.filename || '').toLowerCase();

        if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
          const text = buf.toString('utf8');
          const parsed = Papa.parse<Record<string, unknown>>(text, {
            header: true,
            skipEmptyLines: true
          });
          rawRows = parsed.data ?? [];
        } else if (lower.endsWith('.xlsx')) {
          rawRows = parseXlsxBufferToRows(buf);
          if (rawRows.length === 0) {
            return reply.status(400).send({ error: 'Excel (.xlsx) dosyasinda islenecek BOM satiri bulunamadi.' });
          }
        } else {
          return reply.status(400).send({
            error: 'Desteklenmeyen BOM dosya formati. Guvenli .csv veya modern OOXML .xlsx yukleyin.'
          });
        }
      } else {
        const body = request.body as { rows?: unknown } | unknown[] | undefined;
        if (Array.isArray(body)) {
          rawRows = body as Array<Record<string, unknown>>;
        } else if (body && typeof body === 'object' && Array.isArray(body.rows)) {
          rawRows = body.rows as Array<Record<string, unknown>>;
        } else {
          return reply.status(400).send({
            error: 'Gecersiz BOM verisi. { rows: [...] } JSON govdesi veya .csv/.xlsx dosyasi gonderin.'
          });
        }
      }

      const report = normalizeBomRows(rawRows);
      return reply.send({ report });
    }
  );

  app.post('/api/v1/compiler/preview', async (request, reply) => {
    const parsed = ProductParameterVectorSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: `Parametre vektoru dogrulama hatasi: ${parsed.error.issues[0]?.message || 'Gecersiz girdi'}`,
        issues: parsed.error.issues
      });
    }

    const vector = parsed.data;
    const [activePack, activeRules] = staffDb
      ? await Promise.all([getActiveRulePackMetadata(staffDb), getActiveRulePackRules(staffDb)])
      : [
          { version: RULE_PACK_V2026_11.version, sha256: RULE_PACK_V2026_11.sha256 },
          RULE_PACK_V2026_11.rules
        ];

    const dagResult = compileComplianceDag(vector, activeRules, activePack.version, activePack.sha256);
    const bomReport =
      vector.bomRows.length > 0
        ? normalizeBomRows(vector.bomRows as unknown as Array<Record<string, unknown>>)
        : undefined;

    return reply.send({
      dagResult,
      bomReport
    });
  });

  app.post(
    '/api/v1/compiler/compile',
    { preHandler: [requireAuth, requireCustomerPermission('draft.compile')] },
    async (request, reply) => {
      const rawBody = request.body as { vector?: unknown; clientId?: string | null } | undefined;
      const candidateVector =
        rawBody && typeof rawBody === 'object' && 'vector' in rawBody && rawBody.vector !== undefined
          ? rawBody.vector
          : rawBody;

      const parsedVector = ProductParameterVectorSchema.safeParse(candidateVector);
      if (!parsedVector.success) {
        return reply.status(400).send({
          error: `Urun parametre vektoru gecersiz: ${parsedVector.error.issues[0]?.message || 'Zod dogrulama hatasi'}`,
          issues: parsedVector.error.issues
        });
      }

      const vector: ProductParameterVector = parsedVector.data;
      const rawClientId =
        rawBody && typeof rawBody === 'object' && 'clientId' in rawBody ? rawBody.clientId : null;
      let validClientId: string | null = null;
      if (rawClientId) {
        try {
          validClientId = assertValidUuid(String(rawClientId), 'clientId');
        } catch (err) {
          return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz clientId.' });
        }
      }

      const tenantId = request.authUser!.tenantId;

      const preCheck = await db.withTenant(tenantId, async (tx) => {
        const tRes = await tx.query<{ subscription_tier: string; draft_credits: number }>(
          'SELECT subscription_tier, draft_credits FROM tenants WHERE id = $1',
          [tenantId]
        );
        if (tRes.rows.length === 0) {
          throw new Error('Kiraci hesabi bulunamadi.');
        }

        if (validClientId) {
          const cRes = await tx.query<{ id: string }>(
            'SELECT id FROM consultant_clients WHERE id = $1',
            [validClientId]
          );
          if (cRes.rows.length === 0) {
            return { ok: false as const, status: 404, error: 'Secilen danismanlik musterisi bulunamadi.' };
          }
        }

        const tier = tRes.rows[0].subscription_tier;
        const credits = Number(tRes.rows[0].draft_credits);
        if (!UNLIMITED_TIERS.has(tier) && credits < 1) {
          return {
            ok: false as const,
            status: 402,
            code: 'INSUFFICIENT_CREDITS',
            error:
              'Yetersiz taslak derleme kredisi. Devam etmek icin $49 Tekil Urun Kredisi veya sinirsiz abonelik paketi satin alin.'
          };
        }

        return { ok: true as const };
      });

      if (!preCheck.ok) {
        return reply.status(preCheck.status).send({
          error: preCheck.error,
          code: 'code' in preCheck ? preCheck.code : undefined
        });
      }

      const [activePack, activeRules] = staffDb
        ? await Promise.all([getActiveRulePackMetadata(staffDb), getActiveRulePackRules(staffDb)])
        : [
            { version: RULE_PACK_V2026_11.version, sha256: RULE_PACK_V2026_11.sha256 },
            RULE_PACK_V2026_11.rules
          ];

      const compiledAtUtc = new Date().toISOString();
      const dagResult = compileComplianceDag(vector, activeRules, activePack.version, activePack.sha256);
      const documentIr = buildDocumentIR(vector, dagResult, compiledAtUtc);

      const [docxBuffer, pdfBuffer] = await Promise.all([
        generateDeterministicDocx(documentIr),
        generateDeterministicPdf(documentIr)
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

      const txResult = await db.withTenant(tenantId, async (tx) => {
        const tRes = await tx.query<{ subscription_tier: string; draft_credits: number }>(
          'SELECT subscription_tier, draft_credits FROM tenants WHERE id = $1 FOR UPDATE',
          [tenantId]
        );
        const tier = tRes.rows[0].subscription_tier;
        let remainingCredits = Number(tRes.rows[0].draft_credits);

        if (!UNLIMITED_TIERS.has(tier)) {
          if (remainingCredits < 1) {
            throw Object.assign(new Error('Yetersiz taslak kredisi.'), { statusCode: 402, code: 'INSUFFICIENT_CREDITS' });
          }
          const upd = await tx.query<{ draft_credits: number }>(
            `UPDATE tenants
             SET draft_credits = draft_credits - 1
             WHERE id = $1 AND draft_credits >= 1
             RETURNING draft_credits`,
            [tenantId]
          );
          remainingCredits = Number(upd.rows[0].draft_credits);

          await tx.query(
            `INSERT INTO credit_ledger (tenant_id, entry_type, amount_usd, credit_delta, description)
             VALUES ($1, 'compile_debit', 0, -1, $2)`,
            [tenantId, `Taslak Derleme: ${vector.productName} (${vector.modelCode})`]
          );
        }

        const prodRes = await tx.query<{ id: string }>(
          `INSERT INTO products (
            tenant_id, client_id, product_name, model_code, input_json, input_sha256
          ) VALUES ($1, $2, $3, $4, $5::jsonb, $6)
          RETURNING id`,
          [
            tenantId,
            validClientId,
            vector.productName,
            vector.modelCode,
            JSON.stringify(vector),
            dagResult.inputSha256
          ]
        );
        const productId = prodRes.rows[0].id;

        const draftRes = await tx.query<Record<string, unknown>>(
          `INSERT INTO compiled_drafts (
            tenant_id,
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
            docx_bytes,
            pdf_bytes,
            clickwrap_signed,
            revision_number,
            approval_status
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, $13, $14, false, 1, 'draft'
          )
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
            needs_review_reason,
            parent_draft_id,
            revision_number,
            approval_status`,
          [
            tenantId,
            productId,
            validClientId,
            dagResult.rulePackVersion,
            dagResult.rulePackSha256,
            dagResult.inputSha256,
            vector.outputLanguage,
            compiledAtUtc,
            JSON.stringify(dagResult),
            JSON.stringify(documentIr),
            docxSha256,
            pdfSha256,
            dbDocxBytes,
            dbPdfBytes
          ]
        );

        const draftSummary = mapDraftRowToSummary({
          ...draftRes.rows[0],
          product_name: vector.productName,
          model_code: vector.modelCode,
          input_json: vector
        });

        return {
          draft: draftSummary,
          remainingCredits,
          subscriptionTier: tier
        };
      });

      return reply.status(201).send(txResult);
    }
  );

  app.post(
    '/api/v1/drafts/:id/clone-revision',
    { preHandler: [requireAuth, requireCustomerPermission('draft.compile')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validDraftId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
      }

      const tenantId = request.authUser!.tenantId;
      const source = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<Record<string, unknown>>(
          `SELECT d.id, d.product_id, d.client_id, d.revision_number, p.product_name, p.model_code, p.input_json
           FROM compiled_drafts d
           JOIN products p ON p.id = d.product_id
           WHERE d.id = $1 LIMIT 1`,
          [validDraftId]
        );
        return res.rows[0] ?? null;
      });

      if (!source) {
        return reply.status(404).send({ error: 'Kaynak taslak bulunamadi.' });
      }

      const vector = parseJsonColumn<ProductParameterVector>(source.input_json);
      const nextRevision = Number(source.revision_number ?? 1) + 1;
      const [activePack, activeRules] = staffDb
        ? await Promise.all([getActiveRulePackMetadata(staffDb), getActiveRulePackRules(staffDb)])
        : [
            { version: RULE_PACK_V2026_11.version, sha256: RULE_PACK_V2026_11.sha256 },
            RULE_PACK_V2026_11.rules
          ];

      const compiledAtUtc = new Date().toISOString();
      const dagResult = compileComplianceDag(vector, activeRules, activePack.version, activePack.sha256);
      const documentIr = buildDocumentIR(vector, dagResult, compiledAtUtc);

      const [docxBuffer, pdfBuffer] = await Promise.all([
        generateDeterministicDocx(documentIr),
        generateDeterministicPdf(documentIr)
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

      const cloned = await db.withTenant(tenantId, async (tx) => {
        const tRes = await tx.query<{ subscription_tier: string; draft_credits: number }>(
          'SELECT subscription_tier, draft_credits FROM tenants WHERE id = $1 FOR UPDATE',
          [tenantId]
        );
        const tier = tRes.rows[0].subscription_tier;
        if (!UNLIMITED_TIERS.has(tier)) {
          if (Number(tRes.rows[0].draft_credits) < 1) {
            throw Object.assign(new Error('Yeni revizyon olusturmak icin kredi gerekli.'), {
              statusCode: 402,
              code: 'INSUFFICIENT_CREDITS'
            });
          }
          await tx.query(
            `UPDATE tenants SET draft_credits = draft_credits - 1 WHERE id = $1 AND draft_credits >= 1`,
            [tenantId]
          );
          await tx.query(
            `INSERT INTO credit_ledger (tenant_id, entry_type, amount_usd, credit_delta, description)
             VALUES ($1, 'compile_debit', 0, -1, $2)`,
            [tenantId, `Revizyon R${nextRevision} Derleme: ${vector.productName} (${vector.modelCode})`]
          );
        }

        const ins = await tx.query<Record<string, unknown>>(
          `INSERT INTO compiled_drafts (
            tenant_id, product_id, client_id, rule_pack_version, rule_pack_sha256,
            input_payload_sha256, output_language, compiled_at_utc, dag_result_json, document_ir_json,
            docx_sha256, pdf_sha256, docx_bytes, pdf_bytes, clickwrap_signed,
            parent_draft_id, revision_number, approval_status
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb,
            $11, $12, $13, $14, false, $15, $16, 'draft'
          )
          RETURNING
            id, product_id, client_id, rule_pack_version, rule_pack_sha256,
            input_payload_sha256, output_language, compiled_at_utc, dag_result_json, document_ir_json,
            docx_sha256, pdf_sha256, clickwrap_signed, clickwrap_version, signed_at,
            needs_review, needs_review_reason, parent_draft_id, revision_number, approval_status`,
          [
            tenantId,
            String(source.product_id),
            source.client_id ? String(source.client_id) : null,
            dagResult.rulePackVersion,
            dagResult.rulePackSha256,
            dagResult.inputSha256,
            vector.outputLanguage,
            compiledAtUtc,
            JSON.stringify(dagResult),
            JSON.stringify(documentIr),
            docxSha256,
            pdfSha256,
            storeExternally ? Buffer.alloc(0) : docxBuffer,
            storeExternally ? Buffer.alloc(0) : pdfBuffer,
            validDraftId,
            nextRevision
          ]
        );
        return ins.rows[0];
      });

      return reply.status(201).send({
        draft: mapDraftRowToSummary({
          ...cloned,
          product_name: String(source.product_name),
          model_code: String(source.model_code),
          input_json: vector
        })
      });
    }
  );

  app.post(
    '/api/v1/drafts/:id/request-signature',
    { preHandler: [requireAuth, requireCustomerPermission('draft.compile')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      let validDraftId: string;
      try {
        validDraftId = assertValidUuid(id, 'draftId');
      } catch (err) {
        return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz draftId.' });
      }
      const authUser = request.authUser!;

      const updated = await db.withTenant(authUser.tenantId, async (tx) => {
        const res = await tx.query<Record<string, unknown>>(
          `SELECT d.id, d.clickwrap_signed, p.product_name, p.model_code
           FROM compiled_drafts d
           JOIN products p ON p.id = d.product_id
           WHERE d.id = $1 LIMIT 1`,
          [validDraftId]
        );
        if (res.rows.length === 0) return { ok: false as const, status: 404 as const, error: 'Taslak bulunamadi.' };
        if (res.rows[0].clickwrap_signed) {
          return { ok: false as const, status: 409 as const, error: 'Taslak zaten Clickwrap ile imzalanmis.' };
        }
        await tx.query(
          `UPDATE compiled_drafts SET approval_status = 'pending_signature' WHERE id = $1`,
          [validDraftId]
        );
        await tx.query(
          `INSERT INTO tenant_notifications (id, tenant_id, kind, title, body, resource_id)
           VALUES ($1, $2, 'signature_requested', $3, $4, $5)`,
          [
            randomUUID(),
            authUser.tenantId,
            `Clickwrap İmza Talebi: ${String(res.rows[0].product_name)}`,
            `${authUser.email} tarafından ${String(res.rows[0].model_code)} teknik dosyası için yasal Clickwrap mühürleme onayı istendi.`,
            validDraftId
          ]
        );
        return { ok: true as const };
      });

      if (!updated.ok) {
        return reply.status(updated.status).send({ error: updated.error });
      }
      return reply.send({ requested: true, approvalStatus: 'pending_signature' });
    }
  );

  app.get(
    '/api/v1/drafts',
    { preHandler: [requireAuth, requireCustomerPermission('draft.read')] },
    async (request, reply) => {
      const tenantId = request.authUser!.tenantId;
      const query = (request.query ?? {}) as {
        clientId?: string;
        needsReview?: string;
        signed?: string;
        search?: string;
        page?: string;
        limit?: string;
      };

      const page = Math.max(1, Number(query.page || 1) || 1);
      const limit = Math.min(200, Math.max(1, Number(query.limit || 100) || 100));
      const offset = (page - 1) * limit;

      const conditions: string[] = [];
      const params: unknown[] = [];

      if (query.clientId) {
        try {
          const validClient = assertValidUuid(query.clientId, 'clientId');
          params.push(validClient);
          conditions.push(`d.client_id = $${params.length}`);
        } catch (err) {
          return reply.status(400).send({ error: err instanceof Error ? err.message : 'Gecersiz clientId.' });
        }
      }
      if (query.needsReview === 'true') {
        conditions.push('d.needs_review = true');
      } else if (query.needsReview === 'false') {
        conditions.push('d.needs_review = false');
      }
      if (query.signed === 'true') {
        conditions.push('d.clickwrap_signed = true');
      } else if (query.signed === 'false') {
        conditions.push('d.clickwrap_signed = false');
      }
      if (query.search && query.search.trim().length > 0) {
        params.push(`%${query.search.trim().toLowerCase()}%`);
        conditions.push(
          `(LOWER(p.product_name) LIKE $${params.length} OR LOWER(p.model_code) LIKE $${params.length})`
        );
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await db.withTenant(tenantId, async (tx) => {
        const countRes = await tx.query<{ cnt: string | number }>(
          `SELECT COUNT(*) AS cnt
           FROM compiled_drafts d
           JOIN products p ON p.id = d.product_id
           ${whereSql}`,
          params
        );
        const total = Number(countRes.rows[0]?.cnt ?? 0);

        const listParams = [...params, limit, offset];
        const res = await tx.query<Record<string, unknown>>(
          `SELECT
            d.id,
            d.product_id,
            d.client_id,
            p.product_name,
            p.model_code,
            p.input_json,
            d.output_language,
            d.compiled_at_utc,
            d.rule_pack_version,
            d.rule_pack_sha256,
            d.input_payload_sha256,
            d.docx_sha256,
            d.pdf_sha256,
            d.clickwrap_signed,
            d.clickwrap_version,
            d.signed_at,
            d.needs_review,
            d.needs_review_reason,
            d.parent_draft_id,
            d.revision_number,
            d.approval_status,
            d.dag_result_json,
            d.document_ir_json
          FROM compiled_drafts d
          JOIN products p ON p.id = d.product_id
          ${whereSql}
          ORDER BY d.created_at DESC
          LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        return { rows: res.rows, total };
      });

      return reply.send({
        drafts: result.rows.map(mapDraftRowToSummary),
        total: result.total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(result.total / limit))
      });
    }
  );

  app.get(
    '/api/v1/drafts/:id',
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

      const row = await db.withTenant(tenantId, async (tx) => {
        const res = await tx.query<Record<string, unknown>>(
          `SELECT
            d.id,
            d.product_id,
            d.client_id,
            p.product_name,
            p.model_code,
            p.input_json,
            d.output_language,
            d.compiled_at_utc,
            d.rule_pack_version,
            d.rule_pack_sha256,
            d.input_payload_sha256,
            d.docx_sha256,
            d.pdf_sha256,
            d.clickwrap_signed,
            d.clickwrap_version,
            d.signed_at,
            d.needs_review,
            d.needs_review_reason,
            d.parent_draft_id,
            d.revision_number,
            d.approval_status,
            d.dag_result_json,
            d.document_ir_json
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

      return reply.send({
        draft: mapDraftRowToSummary(row)
      });
    }
  );
}
