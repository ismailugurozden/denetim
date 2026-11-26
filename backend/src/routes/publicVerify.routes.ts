import type { FastifyInstance } from 'fastify';
import type { AuditChainVerificationResult, DatabaseAdapter } from '../db/types.js';

const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;

export type MatchedHashField =
  | 'ledger_record_hash'
  | 'docx_sha256'
  | 'pdf_sha256'
  | 'input_payload_sha256';

export interface PublicVerifyRoutesDeps {
  db: DatabaseAdapter;
  verifyRateLimitMax?: number;
}

function maskVkn(rawVkn: string): string {
  const vkn = rawVkn.trim();
  if (vkn.length <= 6) return '***';
  return `${vkn.slice(0, 3)}****${vkn.slice(-3)}`;
}

function determineMatchedField(
  queriedHash: string,
  hashes: {
    ledgerRecordHash: string;
    docxSha256: string;
    pdfSha256: string;
    inputPayloadSha256: string;
  }
): MatchedHashField {
  if (hashes.ledgerRecordHash === queriedHash) return 'ledger_record_hash';
  if (hashes.docxSha256 === queriedHash) return 'docx_sha256';
  if (hashes.pdfSha256 === queriedHash) return 'pdf_sha256';
  return 'input_payload_sha256';
}

export async function registerPublicVerifyRoutes(
  app: FastifyInstance,
  deps: PublicVerifyRoutesDeps
): Promise<void> {
  const { db, verifyRateLimitMax = 45 } = deps;

  let cachedHeadKey: string | null = null;
  let cachedChainResult: AuditChainVerificationResult | null = null;

  async function getVerifiedChainWithHeadCache(): Promise<AuditChainVerificationResult> {
    const headRes = await db.querySystem<{ sequence_id: number; ledger_record_hash: string }>(
      'SELECT sequence_id, ledger_record_hash FROM sha256_audit_ledger ORDER BY sequence_id DESC LIMIT 1'
    );
    const headRow = headRes.rows[0];
    const headKey = headRow
      ? `${Number(headRow.sequence_id)}:${String(headRow.ledger_record_hash).trim()}`
      : 'empty';

    if (cachedChainResult && cachedHeadKey === headKey) {
      return cachedChainResult;
    }

    const fresh = await db.verifyAuditChain();
    cachedHeadKey = headKey;
    cachedChainResult = fresh;
    return fresh;
  }

  app.get(
    '/api/v1/public/verify/:hash',
    { config: { rateLimit: { max: verifyRateLimitMax, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { hash } = request.params as { hash: string };
      const candidate = typeof hash === 'string' ? hash.trim() : '';

      if (!SHA256_HEX_REGEX.test(candidate)) {
        return reply.status(400).send({
          error: 'Gecersiz SHA-256 hash formati. 64 karakter hexadecimal deger beklenmektedir.'
        });
      }

      const queriedHash = candidate.toLowerCase();

      const [queryRes, chain] = await Promise.all([
        db.querySystem<Record<string, unknown>>(
          `SELECT
            sequence_id,
            signer_tax_id,
            clickwrap_version,
            input_payload_sha256,
            rule_pack_sha256,
            docx_sha256,
            pdf_sha256,
            ledger_record_hash,
            recorded_at
          FROM sha256_audit_ledger
          WHERE ledger_record_hash = $1
             OR docx_sha256 = $1
             OR pdf_sha256 = $1
             OR input_payload_sha256 = $1
          ORDER BY sequence_id DESC
          LIMIT 1`,
          [queriedHash]
        ),
        getVerifiedChainWithHeadCache()
      ]);

      if (queryRes.rows.length === 0) {
        return reply.send({
          verified: false,
          queriedHash,
          chainIntact: chain.valid,
          totalChainRecords: chain.totalRecords
        });
      }

      const row = queryRes.rows[0];
      const inputPayloadSha256 = String(row.input_payload_sha256).trim().toLowerCase();
      const rulePackSha256 = String(row.rule_pack_sha256).trim().toLowerCase();
      const docxSha256 = String(row.docx_sha256).trim().toLowerCase();
      const pdfSha256 = String(row.pdf_sha256).trim().toLowerCase();
      const ledgerRecordHash = String(row.ledger_record_hash).trim().toLowerCase();

      const matchedField = determineMatchedField(queriedHash, {
        ledgerRecordHash,
        docxSha256,
        pdfSha256,
        inputPayloadSha256
      });

      const recordedAtRaw = row.recorded_at;
      const recordedAt =
        recordedAtRaw instanceof Date
          ? recordedAtRaw.toISOString()
          : new Date(String(recordedAtRaw)).toISOString();

      return reply.send({
        verified: true,
        queriedHash,
        matchedField,
        sequenceId: Number(row.sequence_id),
        maskedSignerVkn: maskVkn(String(row.signer_tax_id ?? '')),
        clickwrapVersion: String(row.clickwrap_version),
        inputPayloadSha256,
        rulePackSha256,
        docxSha256,
        pdfSha256,
        ledgerRecordHash,
        recordedAt,
        chainIntact: chain.valid,
        totalChainRecords: chain.totalRecords
      });
    }
  );
}
