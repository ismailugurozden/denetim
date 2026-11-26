import { existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import pg from 'pg';
import type { AuditLedgerEntry } from '@isohaccp/compiler-core';
import {
  assertValidUuid,
  computeLedgerRecordHash,
  GENESIS_PREV_HASH,
  LEDGER_ADVISORY_LOCK_KEY,
  normalizeIpAddress,
  type AppendAuditLedgerParams,
  type AuditChainVerificationResult,
  type DatabaseAdapter,
  type DatabaseEngineName,
  type QueryResult,
  type SignClickwrapResult,
  type TxClient
} from './types.js';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function resolveMigrationPath(): string {
  const candidates = [
    resolve(__dirname, '../../migrations/001_init_postgres_rls.sql'),
    resolve(process.cwd(), 'backend/migrations/001_init_postgres_rls.sql'),
    resolve(process.cwd(), 'migrations/001_init_postgres_rls.sql')
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('001_init_postgres_rls.sql migration dosyasi bulunamadi.');
}

function mapLedgerRow(row: Record<string, unknown>): AuditLedgerEntry {
  const recordedRaw = row.recorded_at;
  const recordedAt =
    recordedRaw instanceof Date ? recordedRaw.toISOString() : new Date(String(recordedRaw)).toISOString();

  return {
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
    recordedAt
  };
}

export interface PostgresAdapterOptions {
  connectionString?: string;
  dataDir?: string;
}

export class PostgresDatabaseAdapter implements DatabaseAdapter {
  public readonly engineName: DatabaseEngineName;
  private readonly connectionString?: string;
  private readonly dataDir?: string;
  private pool: pg.Pool | null = null;
  private pglite: PGlite | null = null;
  private pgliteMutex: Promise<void> = Promise.resolve();
  private initialized = false;
  private verifiedCheckpoint: { sequenceId: number; ledgerRecordHash: string; totalRecords: number } | null = null;

  constructor(opts: PostgresAdapterOptions = {}) {
    this.connectionString = opts.connectionString || process.env.DATABASE_URL || undefined;
    this.dataDir = opts.dataDir;
    this.engineName = this.connectionString ? 'postgresql' : 'pglite-postgres-16';
  }

  private async runPgliteSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.pgliteMutex;
    let release!: () => void;
    this.pgliteMutex = new Promise<void>((res) => {
      release = res;
    });
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    const migrationSql = await readFile(resolveMigrationPath(), 'utf8');

    if (this.connectionString) {
      const useSsl =
        process.env.DATABASE_SSL === 'require' || /[?&]sslmode=require\b/i.test(this.connectionString);
      this.pool = new Pool({
        connectionString: this.connectionString,
        max: 20,
        idleTimeoutMillis: 30000,
        statement_timeout: 30000,
        application_name: 'isohaccp-customer-api',
        ...(useSsl
          ? { ssl: { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' } }
          : {})
      });
      const client = await this.pool.connect();
      try {
        await client.query(migrationSql);
      } finally {
        client.release();
      }
    } else {
      const targetDir = this.dataDir ?? 'memory://';
      const isMemory = targetDir === ':memory:' || targetDir === 'memory://';
      if (!isMemory) {
        mkdirSync(targetDir, { recursive: true });
      }
      this.pglite = isMemory
        ? new PGlite({ extensions: { pgcrypto } })
        : new PGlite(targetDir, { extensions: { pgcrypto } });
      await this.pglite.waitReady;
      await this.pglite.exec(migrationSql);
    }

    this.initialized = true;
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
    if (this.pglite) {
      await this.pglite.close();
      this.pglite = null;
    }
    this.initialized = false;
  }

  async querySystem<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query("SELECT set_config('app.bypass_rls_system', 'on', true)");
        const res = await client.query(sql, params);
        await client.query('COMMIT');
        return {
          rows: res.rows as T[],
          rowCount: res.rowCount ?? res.rows.length
        };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }

    if (!this.pglite) {
      throw new Error('Veritabani baslatilmadi.');
    }

    return this.runPgliteSerialized(async () => {
      const pgDb = this.pglite!;
      await pgDb.exec('BEGIN');
      try {
        await pgDb.query("SELECT set_config('app.bypass_rls_system', 'on', true)");
        const res = await pgDb.query<T>(sql, params);
        await pgDb.exec('COMMIT');
        return {
          rows: res.rows,
          rowCount: res.affectedRows ?? res.rows.length
        };
      } catch (err) {
        await pgDb.exec('ROLLBACK').catch(() => {});
        throw err;
      }
    });
  }

  async withTenant<T>(tenantId: string, fn: (tx: TxClient) => Promise<T>): Promise<T> {
    const validTenantId = assertValidUuid(tenantId, 'tenantId');

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SET LOCAL ROLE app_tenant_user');
        await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [validTenantId]);

        const tx: TxClient = {
          tenantId: validTenantId,
          query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
            const res = await client.query(sql, params);
            return {
              rows: res.rows as R[],
              rowCount: res.rowCount ?? res.rows.length
            };
          }
        };

        const result = await fn(tx);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }

    if (!this.pglite) {
      throw new Error('Veritabani baslatilmadi.');
    }

    return this.runPgliteSerialized(async () => {
      const pgDb = this.pglite!;
      await pgDb.exec('BEGIN');
      try {
        await pgDb.exec('SET LOCAL ROLE app_tenant_user');
        await pgDb.query("SELECT set_config('app.current_tenant_id', $1, true)", [validTenantId]);

        const tx: TxClient = {
          tenantId: validTenantId,
          query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
            const res = await pgDb.query<R>(sql, params);
            return {
              rows: res.rows,
              rowCount: res.affectedRows ?? res.rows.length
            };
          }
        };

        const result = await fn(tx);
        await pgDb.exec('COMMIT');
        return result;
      } catch (err) {
        await pgDb.exec('ROLLBACK').catch(() => {});
        throw err;
      }
    });
  }

  async appendAuditLedger(params: AppendAuditLedgerParams): Promise<AuditLedgerEntry> {
    const validTenantId = assertValidUuid(params.tenantId, 'tenantId');
    const validDraftId = assertValidUuid(params.compiledDraftId, 'compiledDraftId');
    const normalizedIp = normalizeIpAddress(params.signerIp);

    const runInsert = async (
      execQuery: <R = Record<string, unknown>>(sql: string, qParams?: unknown[]) => Promise<QueryResult<R>>
    ): Promise<AuditLedgerEntry> => {
      await execQuery("SELECT set_config('app.bypass_rls_system', 'on', true)");
      await execQuery(`SELECT pg_advisory_xact_lock(${LEDGER_ADVISORY_LOCK_KEY})`);
      const latest = await execQuery<{ ledger_record_hash: string }>(
        'SELECT ledger_record_hash FROM sha256_audit_ledger ORDER BY sequence_id DESC LIMIT 1'
      );
      const prevLedgerHash =
        latest.rows.length > 0 ? String(latest.rows[0].ledger_record_hash).trim().toLowerCase() : GENESIS_PREV_HASH;

      const ledgerRecordHash = computeLedgerRecordHash({
        tenantId: validTenantId,
        compiledDraftId: validDraftId,
        signerTaxId: params.signerTaxId,
        clickwrapVersion: params.clickwrapVersion,
        signerIp: normalizedIp,
        inputPayloadSha256: params.inputPayloadSha256,
        rulePackSha256: params.rulePackSha256,
        docxSha256: params.docxSha256,
        pdfSha256: params.pdfSha256,
        prevLedgerHash
      });

      const inserted = await execQuery<Record<string, unknown>>(
        `INSERT INTO sha256_audit_ledger (
          tenant_id,
          compiled_draft_id,
          signer_tax_id,
          clickwrap_version,
          signer_ip,
          input_payload_sha256,
          rule_pack_sha256,
          docx_sha256,
          pdf_sha256,
          prev_ledger_hash,
          ledger_record_hash
        ) VALUES ($1, $2, $3, $4, $5::inet, $6, $7, $8, $9, $10, $11)
        RETURNING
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
          recorded_at`,
        [
          validTenantId,
          validDraftId,
          params.signerTaxId,
          params.clickwrapVersion,
          normalizedIp,
          params.inputPayloadSha256.toLowerCase(),
          params.rulePackSha256.toLowerCase(),
          params.docxSha256.toLowerCase(),
          params.pdfSha256.toLowerCase(),
          prevLedgerHash,
          ledgerRecordHash
        ]
      );

      return mapLedgerRow(inserted.rows[0]);
    };

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const entry = await runInsert(async <R = Record<string, unknown>>(sql: string, qParams: unknown[] = []) => {
          const res = await client.query(sql, qParams);
          return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
        });
        await client.query('COMMIT');
        return entry;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }

    if (!this.pglite) {
      throw new Error('Veritabani baslatilmadi.');
    }

    return this.runPgliteSerialized(async () => {
      const pgDb = this.pglite!;
      await pgDb.exec('BEGIN');
      try {
        const entry = await runInsert(async <R = Record<string, unknown>>(sql: string, qParams: unknown[] = []) => {
          const res = await pgDb.query<R>(sql, qParams);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        });
        await pgDb.exec('COMMIT');
        return entry;
      } catch (err) {
        await pgDb.exec('ROLLBACK').catch(() => {});
        throw err;
      }
    });
  }

  async signClickwrapAndAppendLedger(params: {
    tenantId: string;
    draftId: string;
    signerTaxId: string;
    clickwrapVersion: string;
    signerIp: string;
  }): Promise<SignClickwrapResult> {
    const validTenantId = assertValidUuid(params.tenantId, 'tenantId');
    const validDraftId = assertValidUuid(params.draftId, 'draftId');
    const normalizedIp = normalizeIpAddress(params.signerIp);

    const runAtomic = async (
      execSql: (sql: string) => Promise<void>,
      execQuery: <R = Record<string, unknown>>(sql: string, qParams?: unknown[]) => Promise<QueryResult<R>>
    ): Promise<SignClickwrapResult> => {
      await execSql('SET LOCAL ROLE app_tenant_user');
      await execQuery("SELECT set_config('app.current_tenant_id', $1, true)", [validTenantId]);

      const existing = await execQuery<Record<string, unknown>>(
        `SELECT
          d.id,
          d.clickwrap_signed,
          d.input_payload_sha256,
          d.rule_pack_sha256,
          d.docx_sha256,
          d.pdf_sha256,
          p.product_name,
          p.model_code,
          p.input_json
        FROM compiled_drafts d
        JOIN products p ON p.id = d.product_id
        WHERE d.id = $1
        FOR UPDATE`,
        [validDraftId]
      );

      if (existing.rows.length === 0) {
        return { ok: false, status: 404, error: 'Taslak bulunamadi.' };
      }
      if (existing.rows[0].clickwrap_signed) {
        return {
          ok: false,
          status: 409,
          error: 'Bu taslak icin Clickwrap irade beyani zaten imzalanmis ve deftere islenmistir.'
        };
      }

      const upd = await execQuery<Record<string, unknown>>(
        `UPDATE compiled_drafts
         SET
           clickwrap_signed = true,
           clickwrap_version = $2,
           signed_at = NOW(),
           signer_ip = $3::inet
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
        [validDraftId, params.clickwrapVersion, normalizedIp]
      );

      const draftRow: Record<string, unknown> = {
        ...upd.rows[0],
        product_name: existing.rows[0].product_name,
        model_code: existing.rows[0].model_code,
        input_json: existing.rows[0].input_json
      };

      // Switch back to table owner context inside the SAME transaction so the global hash-chain head is visible
      await execSql('RESET ROLE');
      await execQuery("SELECT set_config('app.bypass_rls_system', 'on', true)");
      await execQuery(`SELECT pg_advisory_xact_lock(${LEDGER_ADVISORY_LOCK_KEY})`);

      const latest = await execQuery<{ ledger_record_hash: string }>(
        'SELECT ledger_record_hash FROM sha256_audit_ledger ORDER BY sequence_id DESC LIMIT 1'
      );
      const prevLedgerHash =
        latest.rows.length > 0 ? String(latest.rows[0].ledger_record_hash).trim().toLowerCase() : GENESIS_PREV_HASH;

      const inputSha = String(draftRow.input_payload_sha256).trim().toLowerCase();
      const rulePackSha = String(draftRow.rule_pack_sha256).trim().toLowerCase();
      const docxSha = String(draftRow.docx_sha256).trim().toLowerCase();
      const pdfSha = String(draftRow.pdf_sha256).trim().toLowerCase();

      const ledgerRecordHash = computeLedgerRecordHash({
        tenantId: validTenantId,
        compiledDraftId: validDraftId,
        signerTaxId: params.signerTaxId,
        clickwrapVersion: params.clickwrapVersion,
        signerIp: normalizedIp,
        inputPayloadSha256: inputSha,
        rulePackSha256: rulePackSha,
        docxSha256: docxSha,
        pdfSha256: pdfSha,
        prevLedgerHash
      });

      const inserted = await execQuery<Record<string, unknown>>(
        `INSERT INTO sha256_audit_ledger (
          tenant_id,
          compiled_draft_id,
          signer_tax_id,
          clickwrap_version,
          signer_ip,
          input_payload_sha256,
          rule_pack_sha256,
          docx_sha256,
          pdf_sha256,
          prev_ledger_hash,
          ledger_record_hash
        ) VALUES ($1, $2, $3, $4, $5::inet, $6, $7, $8, $9, $10, $11)
        RETURNING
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
          recorded_at`,
        [
          validTenantId,
          validDraftId,
          params.signerTaxId,
          params.clickwrapVersion,
          normalizedIp,
          inputSha,
          rulePackSha,
          docxSha,
          pdfSha,
          prevLedgerHash,
          ledgerRecordHash
        ]
      );

      return {
        ok: true,
        draftRow,
        ledgerEntry: mapLedgerRow(inserted.rows[0])
      };
    };

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const outcome = await runAtomic(
          async (sql) => {
            await client.query(sql);
          },
          async <R = Record<string, unknown>>(sql: string, qParams: unknown[] = []) => {
            const res = await client.query(sql, qParams);
            return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
          }
        );
        if (!outcome.ok) {
          await client.query('ROLLBACK');
          return outcome;
        }
        await client.query('COMMIT');
        return outcome;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }

    if (!this.pglite) {
      throw new Error('Veritabani baslatilmadi.');
    }

    return this.runPgliteSerialized(async () => {
      const pgDb = this.pglite!;
      await pgDb.exec('BEGIN');
      try {
        const outcome = await runAtomic(
          async (sql) => {
            await pgDb.exec(sql);
          },
          async <R = Record<string, unknown>>(sql: string, qParams: unknown[] = []) => {
            const res = await pgDb.query<R>(sql, qParams);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          }
        );
        if (!outcome.ok) {
          await pgDb.exec('ROLLBACK');
          return outcome;
        }
        await pgDb.exec('COMMIT');
        return outcome;
      } catch (err) {
        await pgDb.exec('ROLLBACK').catch(() => {});
        throw err;
      }
    });
  }

  async verifyAuditChain(tenantId?: string): Promise<AuditChainVerificationResult> {
    const validFilterTenantId = tenantId ? assertValidUuid(tenantId, 'tenantId') : undefined;

    if (!validFilterTenantId && this.verifiedCheckpoint) {
      const metaRes = await this.querySystem<{ cnt: string | number; max_seq: string | number | null }>(
        'SELECT COUNT(*) AS cnt, MAX(sequence_id) AS max_seq FROM sha256_audit_ledger'
      );
      const totalInDb = Number(metaRes.rows[0]?.cnt ?? 0);
      const maxSeqInDb = Number(metaRes.rows[0]?.max_seq ?? 0);
      if (totalInDb === this.verifiedCheckpoint.totalRecords && maxSeqInDb === this.verifiedCheckpoint.sequenceId) {
        return {
          valid: true,
          totalRecords: totalInDb
        };
      }
      if (totalInDb > this.verifiedCheckpoint.totalRecords && maxSeqInDb > this.verifiedCheckpoint.sequenceId) {
        const deltaRes = await this.querySystem<Record<string, unknown>>(
          `SELECT
            sequence_id, tenant_id, compiled_draft_id, signer_tax_id, clickwrap_version,
            host(signer_ip) AS signer_ip, input_payload_sha256, rule_pack_sha256,
            docx_sha256, pdf_sha256, prev_ledger_hash, ledger_record_hash, recorded_at
           FROM sha256_audit_ledger
           WHERE sequence_id > $1
           ORDER BY sequence_id ASC`,
          [this.verifiedCheckpoint.sequenceId]
        );
        const deltaRows = deltaRes.rows.map(mapLedgerRow);
        if (this.verifiedCheckpoint.totalRecords + deltaRows.length === totalInDb) {
          let expectedPrev = this.verifiedCheckpoint.ledgerRecordHash;
          let checkpointBroken = false;
          for (const row of deltaRows) {
            if (row.prevLedgerHash.toLowerCase() !== expectedPrev) {
              return {
                valid: false,
                totalRecords: totalInDb,
                brokenSequenceId: row.sequenceId,
                reason: `Zincir baglantisi kopuk (seq #${row.sequenceId}): prev_ledger_hash beklenen ${expectedPrev.slice(0, 12)} yerine ${row.prevLedgerHash.slice(0, 12)}.`
              };
            }
            const expectedHash = computeLedgerRecordHash({
              tenantId: row.tenantId,
              compiledDraftId: row.compiledDraftId,
              signerTaxId: row.signerTaxId,
              clickwrapVersion: row.clickwrapVersion,
              signerIp: row.signerIp,
              inputPayloadSha256: row.inputPayloadSha256,
              rulePackSha256: row.rulePackSha256,
              docxSha256: row.docxSha256,
              pdfSha256: row.pdfSha256,
              prevLedgerHash: row.prevLedgerHash
            });
            if (row.ledgerRecordHash.toLowerCase() !== expectedHash) {
              checkpointBroken = true;
              break;
            }
            expectedPrev = expectedHash;
          }
          if (!checkpointBroken && deltaRows.length > 0) {
            const last = deltaRows[deltaRows.length - 1];
            this.verifiedCheckpoint = {
              sequenceId: last.sequenceId,
              ledgerRecordHash: expectedPrev,
              totalRecords: totalInDb
            };
            return { valid: true, totalRecords: totalInDb };
          }
        }
      }
      this.verifiedCheckpoint = null;
    }

    const res = await this.querySystem<Record<string, unknown>>(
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
      ORDER BY sequence_id ASC`
    );

    const rows = res.rows.map(mapLedgerRow);
    const totalRecords = validFilterTenantId
      ? rows.filter((r) => r.tenantId.toLowerCase() === validFilterTenantId).length
      : rows.length;

    let expectedPrev = GENESIS_PREV_HASH;
    for (const row of rows) {
      if (row.prevLedgerHash.toLowerCase() !== expectedPrev) {
        this.verifiedCheckpoint = null;
        return {
          valid: false,
          totalRecords,
          brokenSequenceId: row.sequenceId,
          reason: `Zincir baglantisi kopuk (seq #${row.sequenceId}): prev_ledger_hash beklenen ${expectedPrev.slice(0, 12)} yerine ${row.prevLedgerHash.slice(0, 12)}.`
        };
      }

      const expectedHash = computeLedgerRecordHash({
        tenantId: row.tenantId,
        compiledDraftId: row.compiledDraftId,
        signerTaxId: row.signerTaxId,
        clickwrapVersion: row.clickwrapVersion,
        signerIp: row.signerIp,
        inputPayloadSha256: row.inputPayloadSha256,
        rulePackSha256: row.rulePackSha256,
        docxSha256: row.docxSha256,
        pdfSha256: row.pdfSha256,
        prevLedgerHash: row.prevLedgerHash
      });

      if (row.ledgerRecordHash.toLowerCase() !== expectedHash) {
        this.verifiedCheckpoint = null;
        return {
          valid: false,
          totalRecords,
          brokenSequenceId: row.sequenceId,
          reason: `SHA-256 kayit ozeti uyusmuyor (seq #${row.sequenceId}): veri degistirilmis olabilir.`
        };
      }

      expectedPrev = expectedHash;
    }

    if (!validFilterTenantId && rows.length > 0) {
      this.verifiedCheckpoint = {
        sequenceId: rows[rows.length - 1].sequenceId,
        ledgerRecordHash: expectedPrev,
        totalRecords: rows.length
      };
    }

    return {
      valid: true,
      totalRecords
    };
  }
}
