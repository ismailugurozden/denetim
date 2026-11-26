import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import type { AuditLedgerEntry } from '@isohaccp/compiler-core';
import { requireCustomerPermission } from '../auth/security.js';
import { normalizeIpAddress, type DatabaseAdapter } from '../db/types.js';

export interface LedgerRoutesDeps {
  db: DatabaseAdapter;
  requireAuth: preHandlerHookHandler;
}

export async function registerLedgerRoutes(app: FastifyInstance, deps: LedgerRoutesDeps): Promise<void> {
  const { db, requireAuth } = deps;

  app.get(
    '/api/v1/ledger',
    { preHandler: [requireAuth, requireCustomerPermission('ledger.read')] },
    async (request, reply) => {
    const tenantId = request.authUser!.tenantId;

    const rows = await db.withTenant(tenantId, async (tx) => {
      const res = await tx.query<Record<string, unknown>>(
        `SELECT
          sequence_id,
          tenant_id,
          compiled_draft_id,
          signer_tax_id,
          clickwrap_version,
          host(signer_ip) AS signer_ip,
          input_payload_sha256,
          rule_pack_sha256,
          docx_sha256,
          pdf_sha256,
          prev_ledger_hash,
          ledger_record_hash,
          recorded_at
        FROM sha256_audit_ledger
        ORDER BY sequence_id DESC`
      );
      return res.rows;
    });

    const entries: AuditLedgerEntry[] = rows.map((row) => ({
      sequenceId: Number(row.sequence_id),
      tenantId: String(row.tenant_id),
      compiledDraftId: String(row.compiled_draft_id),
      signerTaxId: String(row.signer_tax_id),
      clickwrapVersion: String(row.clickwrap_version),
      signerIp: normalizeIpAddress(String(row.signer_ip)),
      inputPayloadSha256: String(row.input_payload_sha256).trim(),
      rulePackSha256: String(row.rule_pack_sha256).trim(),
      docxSha256: String(row.docx_sha256).trim(),
      pdfSha256: String(row.pdf_sha256).trim(),
      prevLedgerHash: String(row.prev_ledger_hash).trim(),
      ledgerRecordHash: String(row.ledger_record_hash).trim(),
      recordedAt:
        row.recorded_at instanceof Date
          ? row.recorded_at.toISOString()
          : new Date(String(row.recorded_at)).toISOString()
    }));

    return reply.send({ entries });
  });

  app.get(
    '/api/v1/ledger/verify',
    { preHandler: [requireAuth, requireCustomerPermission('ledger.read')] },
    async (_request, reply) => {
    const result = await db.verifyAuditChain();
    return reply.send({
      ...result,
      engine: db.engineName,
      verifiedAtUtc: new Date().toISOString()
    });
  });
}
