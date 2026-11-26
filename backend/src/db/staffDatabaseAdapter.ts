import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import pg from 'pg';
import { canonicalJson } from '@isohaccp/compiler-core';
import { hashPasswordAsync } from '../auth/security.js';
import type { StaffRole } from '../auth/rbac.js';
import {
  GENESIS_PREV_HASH,
  normalizeIpAddress,
  parseJsonColumn,
  type AuditChainVerificationResult,
  type DatabaseEngineName,
  type QueryResult
} from './types.js';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const STAFF_AUDIT_LOCK_KEY = 72232027;

export interface StaffAuditEntry {
  sequenceId: number;
  actorStaffId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetTenantId: string | null;
  targetResourceId: string | null;
  detailJson: Record<string, unknown>;
  actorIp: string;
  prevLedgerHash: string;
  ledgerRecordHash: string;
  recordedAt: string;
}

export interface AppendStaffAuditParams {
  actorStaffId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetTenantId?: string | null;
  targetResourceId?: string | null;
  detailJson?: Record<string, unknown>;
  actorIp: string;
}

export interface StaffDatabaseOptions {
  mode?: 'postgres' | 'sqlite';
  connectionString?: string;
  dataDir?: string;
}

function resolveStaffMigrationPath(): string {
  const candidates = [
    resolve(__dirname, '../../migrations/002_init_staff_db.sql'),
    resolve(process.cwd(), 'backend/migrations/002_init_staff_db.sql'),
    resolve(process.cwd(), 'migrations/002_init_staff_db.sql')
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('002_init_staff_db.sql migration dosyasi bulunamadi.');
}

function toSqliteBindValue(val: unknown): SQLInputValue {
  if (val === undefined || val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number' || typeof val === 'string' || typeof val === 'bigint') return val;
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) return val;
  if (val instanceof Date) return val.toISOString();
  return JSON.stringify(val);
}

function translatePgSqlToSqlite(sql: string, params: unknown[]): { sql: string; params: SQLInputValue[] } {
  let cleaned = sql.replace(/::(uuid|inet|jsonb|json|text|varchar|char|integer|bigint|boolean|timestamptz|bytea)\b/gi, '');
  cleaned = cleaned.replace(/\bNOW\s*\(\s*\)/gi, "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
  cleaned = cleaned.replace(/\bFOR\s+(UPDATE|SHARE)(\s+SKIP\s+LOCKED)?\b/gi, '');

  const expandedParams: SQLInputValue[] = [];
  let out = '';
  let inSingleQuote = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === "'") {
      out += ch;
      if (inSingleQuote && cleaned[i + 1] === "'") {
        out += "'";
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }

    if (!inSingleQuote && ch === '$') {
      let j = i + 1;
      while (j < cleaned.length && cleaned[j] >= '0' && cleaned[j] <= '9') {
        j++;
      }
      if (j > i + 1) {
        const idx = Number(cleaned.slice(i + 1, j)) - 1;
        expandedParams.push(toSqliteBindValue(params[idx]));
        out += '?';
        i = j - 1;
        continue;
      }
    }

    out += ch;
  }

  return { sql: out, params: expandedParams };
}

function shouldReturnRows(sql: string): boolean {
  const trimmed = sql.trimStart().toUpperCase();
  if (trimmed.startsWith('SELECT') || trimmed.startsWith('WITH') || trimmed.startsWith('PRAGMA')) {
    return true;
  }
  return /\bRETURNING\b/i.test(sql);
}

export function computeStaffLedgerHash(params: {
  actorStaffId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetTenantId: string | null;
  targetResourceId: string | null;
  detailCanonical: string;
  actorIp: string;
  prevLedgerHash: string;
}): string {
  const canonical = [
    params.actorStaffId.trim().toLowerCase(),
    params.actorEmail.trim().toLowerCase(),
    params.actorRole.trim(),
    params.action.trim(),
    (params.targetTenantId ?? '').trim().toLowerCase(),
    (params.targetResourceId ?? '').trim(),
    params.detailCanonical,
    normalizeIpAddress(params.actorIp),
    params.prevLedgerHash.trim().toLowerCase()
  ].join('|');

  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function mapStaffLedgerRow(row: Record<string, unknown>): StaffAuditEntry {
  const recordedRaw = row.recorded_at;
  const recordedAt =
    recordedRaw instanceof Date ? recordedRaw.toISOString() : new Date(String(recordedRaw)).toISOString();

  return {
    sequenceId: Number(row.sequence_id),
    actorStaffId: String(row.actor_staff_id),
    actorEmail: String(row.actor_email),
    actorRole: String(row.actor_role),
    action: String(row.action),
    targetTenantId: row.target_tenant_id ? String(row.target_tenant_id) : null,
    targetResourceId: row.target_resource_id ? String(row.target_resource_id) : null,
    detailJson: parseJsonColumn<Record<string, unknown>>(row.detail_json || '{}'),
    actorIp: normalizeIpAddress(String(row.actor_ip)),
    prevLedgerHash: String(row.prev_ledger_hash).trim(),
    ledgerRecordHash: String(row.ledger_record_hash).trim(),
    recordedAt
  };
}

export class StaffDatabaseAdapter {
  public readonly engineName: DatabaseEngineName;
  private readonly mode: 'postgres' | 'sqlite';
  private readonly connectionString?: string;
  private readonly dataDir?: string;
  private pool: pg.Pool | null = null;
  private pglite: PGlite | null = null;
  private sqliteDb: DatabaseSync | null = null;
  private mutex: Promise<void> = Promise.resolve();
  private initialized = false;

  constructor(opts: StaffDatabaseOptions = {}) {
    this.mode = opts.mode ?? (process.env.STAFF_DB_MODE === 'sqlite' ? 'sqlite' : 'postgres');
    this.connectionString = opts.connectionString || process.env.STAFF_DATABASE_URL || undefined;
    this.dataDir = opts.dataDir;

    if (this.mode === 'sqlite') {
      this.engineName = 'sqlite-wal';
    } else if (this.connectionString) {
      this.engineName = 'postgresql';
    } else {
      this.engineName = 'pglite-postgres-16';
    }
  }

  private async runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.mutex;
    let release!: () => void;
    this.mutex = new Promise<void>((res) => {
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

    if (this.mode === 'sqlite') {
      const dbPath = this.dataDir || ':memory:';
      if (dbPath !== ':memory:') {
        mkdirSync(dirname(dbPath), { recursive: true });
      }
      const db = new DatabaseSync(dbPath);
      db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      db.function('gen_random_uuid', () => randomUUID());
      db.function('now', () => new Date().toISOString());

      db.exec(`
        CREATE TABLE IF NOT EXISTS staff_users (
          id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          department TEXT NOT NULL DEFAULT 'Platform Operasyon',
          role TEXT NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 1,
          totp_secret_enc TEXT,
          totp_enabled INTEGER NOT NULL DEFAULT 0,
          totp_verified_at TEXT,
          last_login_at TEXT,
          created_at TEXT NOT NULL DEFAULT (now())
        );

        CREATE TABLE IF NOT EXISTS staff_sessions (
          id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
          staff_user_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
          ip_address TEXT NOT NULL,
          user_agent TEXT NOT NULL DEFAULT '',
          revoked INTEGER NOT NULL DEFAULT 0,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (now())
        );

        CREATE TABLE IF NOT EXISTS staff_tenant_notes (
          id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
          target_tenant_id TEXT NOT NULL,
          author_staff_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE RESTRICT,
          category TEXT NOT NULL DEFAULT 'support',
          note_text TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (now())
        );

        CREATE TABLE IF NOT EXISTS staff_audit_ledger (
          sequence_id INTEGER PRIMARY KEY AUTOINCREMENT,
          actor_staff_id TEXT NOT NULL,
          actor_email TEXT NOT NULL,
          actor_role TEXT NOT NULL,
          action TEXT NOT NULL,
          target_tenant_id TEXT,
          target_resource_id TEXT,
          detail_json TEXT NOT NULL DEFAULT '{}',
          actor_ip TEXT NOT NULL,
          prev_ledger_hash TEXT NOT NULL,
          ledger_record_hash TEXT NOT NULL UNIQUE,
          recorded_at TEXT NOT NULL DEFAULT (now())
        );

        CREATE TRIGGER IF NOT EXISTS trg_immutable_staff_audit_ledger_update
        BEFORE UPDATE ON staff_audit_ledger
        BEGIN
          SELECT RAISE(ABORT, 'staff_audit_ledger tablosu salt-eklenebilir yapidadir; ic personel denetim kayitlari degistirilemez.');
        END;

        CREATE TRIGGER IF NOT EXISTS trg_immutable_staff_audit_ledger_delete
        BEFORE DELETE ON staff_audit_ledger
        BEGIN
          SELECT RAISE(ABORT, 'staff_audit_ledger tablosu salt-eklenebilir yapidadir; ic personel denetim kayitlari degistirilemez.');
        END;

        CREATE INDEX IF NOT EXISTS idx_staff_sessions_user ON staff_sessions(staff_user_id);
        CREATE INDEX IF NOT EXISTS idx_staff_tenant_notes_tenant ON staff_tenant_notes(target_tenant_id);
        CREATE INDEX IF NOT EXISTS idx_staff_audit_ledger_target_tenant ON staff_audit_ledger(target_tenant_id);
        CREATE INDEX IF NOT EXISTS idx_staff_audit_ledger_actor ON staff_audit_ledger(actor_staff_id);

        CREATE TABLE IF NOT EXISTS ojeu_update_queue (
          id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
          diff_key TEXT UNIQUE NOT NULL,
          standard_code TEXT NOT NULL,
          previous_code TEXT NOT NULL,
          change_type TEXT NOT NULL,
          oj_reference TEXT NOT NULL,
          effective_date TEXT NOT NULL,
          cessation_date TEXT,
          affected_rule_ids_json TEXT NOT NULL DEFAULT '[]',
          summary_tr TEXT NOT NULL,
          summary_en TEXT NOT NULL,
          source_feed TEXT NOT NULL DEFAULT 'ojeu-harmonised-snapshot',
          status TEXT NOT NULL DEFAULT 'pending',
          proposed_version TEXT,
          reviewed_by_staff_id TEXT,
          reviewed_by_email TEXT,
          review_note TEXT,
          affected_draft_count INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (now()),
          reviewed_at TEXT
        );

        CREATE TABLE IF NOT EXISTS rulepack_revisions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          version TEXT UNIQUE NOT NULL,
          base_version TEXT NOT NULL,
          rule_pack_sha256 TEXT NOT NULL,
          queue_item_id TEXT REFERENCES ojeu_update_queue(id) ON DELETE SET NULL,
          approved_by_staff_id TEXT,
          approved_by_email TEXT,
          summary_tr TEXT NOT NULL,
          affected_draft_count INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (now())
        );

        CREATE INDEX IF NOT EXISTS idx_ojeu_update_queue_status ON ojeu_update_queue(status);
        CREATE INDEX IF NOT EXISTS idx_rulepack_revisions_created ON rulepack_revisions(created_at);
      `);
      const staffCols = db.prepare('PRAGMA table_info(staff_users)').all() as Array<{ name: string }>;
      if (!staffCols.some((c) => c.name === 'totp_secret_enc')) {
        db.exec('ALTER TABLE staff_users ADD COLUMN totp_secret_enc TEXT;');
      }
      if (!staffCols.some((c) => c.name === 'totp_enabled')) {
        db.exec('ALTER TABLE staff_users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0;');
      }
      if (!staffCols.some((c) => c.name === 'totp_verified_at')) {
        db.exec('ALTER TABLE staff_users ADD COLUMN totp_verified_at TEXT;');
      }
      this.sqliteDb = db;
    } else {
      const migrationSql = await readFile(resolveStaffMigrationPath(), 'utf8');
      if (this.connectionString) {
        const useSsl =
          process.env.DATABASE_SSL === 'require' || /[?&]sslmode=require\b/i.test(this.connectionString);
        this.pool = new Pool({
          connectionString: this.connectionString,
          max: 15,
          idleTimeoutMillis: 30000,
          statement_timeout: 30000,
          application_name: 'isohaccp-staff-api',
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
    }

    this.initialized = true;
    await this.seedInitialStaffAdminIfEmpty();
  }

  private async seedInitialStaffAdminIfEmpty(): Promise<void> {
    const existing = await this.query<{ id: string }>('SELECT id FROM staff_users LIMIT 1');
    if (existing.rows.length > 0) return;

    const bootstrapEmail = process.env.STAFF_BOOTSTRAP_EMAIL;
    const bootstrapPassword = process.env.STAFF_BOOTSTRAP_PASSWORD;

    if (process.env.NODE_ENV === 'production' && (!bootstrapEmail || !bootstrapPassword)) {
      return;
    }

    const email = (bootstrapEmail || 'admin@isohaccp-internal.local').trim().toLowerCase();
    const password = bootstrapPassword || 'StaffAdmin!2026';
    const fullName = process.env.STAFF_BOOTSTRAP_NAME || 'Sistem Baş Yöneticisi';
    const role: StaffRole = 'staff_super_admin';

    const passwordHash = await hashPasswordAsync(password);
    const inserted = await this.query<{ id: string }>(
      `INSERT INTO staff_users (email, password_hash, full_name, department, role, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING id`,
      [email, passwordHash, fullName, 'Platform & Güvenlik', role]
    );

    await this.appendStaffAudit({
      actorStaffId: inserted.rows[0].id,
      actorEmail: email,
      actorRole: role,
      action: 'STAFF_BOOTSTRAP',
      targetResourceId: inserted.rows[0].id,
      detailJson: { note: 'Initial staff_super_admin seeded in isolated staffDb' },
      actorIp: '127.0.0.1'
    });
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
    if (this.sqliteDb) {
      this.sqliteDb.close();
      this.sqliteDb = null;
    }
    this.initialized = false;
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    if (this.sqliteDb) {
      return this.runSerialized(async () => {
        const translated = translatePgSqlToSqlite(sql, params);
        const stmt = this.sqliteDb!.prepare(translated.sql);
        if (shouldReturnRows(translated.sql)) {
          const rows = stmt.all(...translated.params) as T[];
          return { rows, rowCount: rows.length };
        }
        const info = stmt.run(...translated.params);
        return { rows: [], rowCount: Number(info.changes ?? 0) };
      });
    }

    if (this.pool) {
      const res = await this.pool.query(sql, params);
      return {
        rows: res.rows as T[],
        rowCount: res.rowCount ?? res.rows.length
      };
    }

    if (this.pglite) {
      return this.runSerialized(async () => {
        const res = await this.pglite!.query<T>(sql, params);
        return {
          rows: res.rows,
          rowCount: res.affectedRows ?? res.rows.length
        };
      });
    }

    throw new Error('Staff veritabani baslatilmadi.');
  }

  async appendStaffAudit(params: AppendStaffAuditParams): Promise<StaffAuditEntry> {
    const normalizedIp = normalizeIpAddress(params.actorIp);
    const detailObj = params.detailJson ?? {};
    const detailCanonical = canonicalJson(detailObj);

    if (this.sqliteDb) {
      return this.runSerialized(async () => {
        const db = this.sqliteDb!;
        db.exec('BEGIN IMMEDIATE');
        try {
          const lastRow = db
            .prepare('SELECT ledger_record_hash FROM staff_audit_ledger ORDER BY sequence_id DESC LIMIT 1')
            .get() as { ledger_record_hash: string } | undefined;

          const prevHash = lastRow?.ledger_record_hash?.trim() || GENESIS_PREV_HASH;
          const recordHash = computeStaffLedgerHash({
            actorStaffId: params.actorStaffId,
            actorEmail: params.actorEmail,
            actorRole: params.actorRole,
            action: params.action,
            targetTenantId: params.targetTenantId ?? null,
            targetResourceId: params.targetResourceId ?? null,
            detailCanonical,
            actorIp: normalizedIp,
            prevLedgerHash: prevHash
          });

          const inserted = db
            .prepare(
              `INSERT INTO staff_audit_ledger (
                actor_staff_id, actor_email, actor_role, action,
                target_tenant_id, target_resource_id, detail_json,
                actor_ip, prev_ledger_hash, ledger_record_hash
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              RETURNING
                sequence_id, actor_staff_id, actor_email, actor_role, action,
                target_tenant_id, target_resource_id, detail_json,
                actor_ip, prev_ledger_hash, ledger_record_hash, recorded_at`
            )
            .get(
              params.actorStaffId,
              params.actorEmail.trim().toLowerCase(),
              params.actorRole,
              params.action,
              params.targetTenantId ?? null,
              params.targetResourceId ?? null,
              detailCanonical,
              normalizedIp,
              prevHash,
              recordHash
            ) as Record<string, unknown>;

          db.exec('COMMIT');
          return mapStaffLedgerRow(inserted);
        } catch (err) {
          try {
            db.exec('ROLLBACK');
          } catch {
            // ignore rollback error
          }
          throw err;
        }
      });
    }

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock($1)', [STAFF_AUDIT_LOCK_KEY]);
        const prevRes = await client.query<{ ledger_record_hash: string }>(
          'SELECT ledger_record_hash FROM staff_audit_ledger ORDER BY sequence_id DESC LIMIT 1'
        );
        const prevHash = prevRes.rows[0]?.ledger_record_hash?.trim() || GENESIS_PREV_HASH;
        const recordHash = computeStaffLedgerHash({
          actorStaffId: params.actorStaffId,
          actorEmail: params.actorEmail,
          actorRole: params.actorRole,
          action: params.action,
          targetTenantId: params.targetTenantId ?? null,
          targetResourceId: params.targetResourceId ?? null,
          detailCanonical,
          actorIp: normalizedIp,
          prevLedgerHash: prevHash
        });

        const ins = await client.query<Record<string, unknown>>(
          `INSERT INTO staff_audit_ledger (
            actor_staff_id, actor_email, actor_role, action,
            target_tenant_id, target_resource_id, detail_json,
            actor_ip, prev_ledger_hash, ledger_record_hash
          ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10)
          RETURNING *`,
          [
            params.actorStaffId,
            params.actorEmail.trim().toLowerCase(),
            params.actorRole,
            params.action,
            params.targetTenantId ?? null,
            params.targetResourceId ?? null,
            detailCanonical,
            normalizedIp,
            prevHash,
            recordHash
          ]
        );
        await client.query('COMMIT');
        return mapStaffLedgerRow(ins.rows[0]);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    if (this.pglite) {
      return this.runSerialized(async () => {
        const txClient = this.pglite!;
        await txClient.query('BEGIN');
        try {
          await txClient.query('SELECT pg_advisory_xact_lock($1)', [STAFF_AUDIT_LOCK_KEY]);
          const prevRes = await txClient.query<{ ledger_record_hash: string }>(
            'SELECT ledger_record_hash FROM staff_audit_ledger ORDER BY sequence_id DESC LIMIT 1'
          );
          const prevHash = prevRes.rows[0]?.ledger_record_hash?.trim() || GENESIS_PREV_HASH;
          const recordHash = computeStaffLedgerHash({
            actorStaffId: params.actorStaffId,
            actorEmail: params.actorEmail,
            actorRole: params.actorRole,
            action: params.action,
            targetTenantId: params.targetTenantId ?? null,
            targetResourceId: params.targetResourceId ?? null,
            detailCanonical,
            actorIp: normalizedIp,
            prevLedgerHash: prevHash
          });

          const ins = await txClient.query<Record<string, unknown>>(
            `INSERT INTO staff_audit_ledger (
              actor_staff_id, actor_email, actor_role, action,
              target_tenant_id, target_resource_id, detail_json,
              actor_ip, prev_ledger_hash, ledger_record_hash
            ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10)
            RETURNING *`,
            [
              params.actorStaffId,
              params.actorEmail.trim().toLowerCase(),
              params.actorRole,
              params.action,
              params.targetTenantId ?? null,
              params.targetResourceId ?? null,
              detailCanonical,
              normalizedIp,
              prevHash,
              recordHash
            ]
          );
          await txClient.query('COMMIT');
          return mapStaffLedgerRow(ins.rows[0]);
        } catch (err) {
          await txClient.query('ROLLBACK');
          throw err;
        }
      });
    }

    throw new Error('Staff veritabani baslatilmadi.');
  }

  async verifyStaffAuditChain(): Promise<AuditChainVerificationResult> {
    const res = await this.query<Record<string, unknown>>(
      'SELECT * FROM staff_audit_ledger ORDER BY sequence_id ASC'
    );
    const entries = res.rows.map(mapStaffLedgerRow);

    let expectedPrev = GENESIS_PREV_HASH;
    for (const entry of entries) {
      if (entry.prevLedgerHash !== expectedPrev) {
        return {
          valid: false,
          totalRecords: entries.length,
          brokenSequenceId: entry.sequenceId,
          reason: `Ic denetim zinciri kirildi (#${entry.sequenceId}): prev_ledger_hash eslesmiyor.`
        };
      }
      const recomputed = computeStaffLedgerHash({
        actorStaffId: entry.actorStaffId,
        actorEmail: entry.actorEmail,
        actorRole: entry.actorRole,
        action: entry.action,
        targetTenantId: entry.targetTenantId,
        targetResourceId: entry.targetResourceId,
        detailCanonical: canonicalJson(entry.detailJson || {}),
        actorIp: entry.actorIp,
        prevLedgerHash: entry.prevLedgerHash
      });
      if (recomputed !== entry.ledgerRecordHash) {
        return {
          valid: false,
          totalRecords: entries.length,
          brokenSequenceId: entry.sequenceId,
          reason: `Ic denetim zinciri kurcalanmis (#${entry.sequenceId}): SHA-256 kaydi tutarsiz.`
        };
      }
      expectedPrev = entry.ledgerRecordHash;
    }

    return {
      valid: true,
      totalRecords: entries.length
    };
  }
}
