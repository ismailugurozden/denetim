import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { AuditLedgerEntry } from '@isohaccp/compiler-core';
import {
  assertValidUuid,
  computeLedgerRecordHash,
  GENESIS_PREV_HASH,
  normalizeIpAddress,
  type AppendAuditLedgerParams,
  type AuditChainVerificationResult,
  type DatabaseAdapter,
  type DatabaseEngineName,
  type QueryResult,
  type SignClickwrapResult,
  type TxClient
} from './types.js';

const RLS_TABLES = new Set([
  'tenants',
  'users',
  'consultant_clients',
  'products',
  'compiled_drafts',
  'evidence_unlocks',
  'credit_ledger',
  'sha256_audit_ledger',
  'tenant_invitations',
  'support_access_grants',
  'support_access_logs',
  'evidence_uploads',
  'supplier_upload_tokens',
  'tenant_notifications',
  'support_tickets',
  'support_ticket_messages',
  'tenant_api_keys',
  'product_events'
]);

const SQL_KEYWORDS_AFTER_TABLE = new Set([
  'WHERE',
  'ORDER',
  'GROUP',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'JOIN',
  'INNER',
  'LEFT',
  'RIGHT',
  'FULL',
  'CROSS',
  'ON',
  'UNION',
  'EXCEPT',
  'INTERSECT',
  'SET',
  'VALUES',
  'RETURNING'
]);

function toSqliteBindValue(val: unknown): SQLInputValue {
  if (val === undefined || val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'number' || typeof val === 'string' || typeof val === 'bigint') return val;
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) return val;
  if (val instanceof Date) return val.toISOString();
  return JSON.stringify(val);
}

function translatePgSqlToSqlite(sql: string, params: unknown[]): { sql: string; params: SQLInputValue[] } {
  // Strip Postgres type casts like ::uuid, ::inet, ::jsonb, ::text, ::timestamptz, ::integer
  let cleaned = sql.replace(/::(uuid|inet|jsonb|json|text|varchar|char|integer|int|bigint|boolean|timestamptz|bytea|numeric)\b/gi, '');
  // Translate PostgreSQL NOW() and host(col)
  cleaned = cleaned.replace(/\bNOW\s*\(\s*\)/gi, "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
  cleaned = cleaned.replace(/\bhost\s*\(\s*([a-zA-Z0-9_.]+)\s*\)/gi, '$1');
  // Strip FOR UPDATE / FOR SHARE locking clauses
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

function scopeSelectTablesForTenant(sql: string, validTenantId: string): string {
  // Replace FROM <table> or JOIN <table> for RLS tables with tenant-filtered subquery
  return sql.replace(
    /\b(FROM|JOIN)\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*))?/gi,
    (fullMatch, keyword: string, tableName: string, maybeAlias?: string) => {
      const lowerTable = tableName.toLowerCase();
      if (!RLS_TABLES.has(lowerTable)) {
        return fullMatch;
      }
      const tenantCol = lowerTable === 'tenants' ? 'id' : 'tenant_id';
      const subquery = `(SELECT * FROM main.${lowerTable} WHERE ${tenantCol} = '${validTenantId}')`;
      if (maybeAlias && !SQL_KEYWORDS_AFTER_TABLE.has(maybeAlias.toUpperCase())) {
        return `${keyword} ${subquery} ${maybeAlias}`;
      }
      if (maybeAlias) {
        return `${keyword} ${subquery} AS ${lowerTable} ${maybeAlias}`;
      }
      return `${keyword} ${subquery} AS ${lowerTable}`;
    }
  );
}

function scopeMutationForTenant(sql: string, params: unknown[], validTenantId: string): string {
  const trimmed = sql.trim();

  // Enforce INSERT tenant_id check
  const insertMatch = trimmed.match(/^INSERT\s+INTO\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]+)\)/i);
  if (insertMatch) {
    const table = insertMatch[1].toLowerCase();
    if (RLS_TABLES.has(table)) {
      const cols = insertMatch[2].split(',').map((c) => c.trim().toLowerCase());
      const expectedCol = table === 'tenants' ? 'id' : 'tenant_id';
      const tenantColIdx = cols.indexOf(expectedCol);
      if (tenantColIdx === -1) {
        throw new Error(`RLS ihlali: ${table} tablosuna ${expectedCol} olmadan ekleme yapilamaz.`);
      }
      const valuesMatch = trimmed.match(/\bVALUES\s*\(([^)]+)\)/i);
      if (valuesMatch) {
        const valTokens = valuesMatch[1].split(',').map((v) => v.trim());
        const token = valTokens[tenantColIdx];
        if (token && token.startsWith('$')) {
          const pIdx = Number(token.slice(1).replace(/::\w+/g, '')) - 1;
          const supplied = String(params[pIdx] ?? '').trim().toLowerCase();
          if (supplied !== validTenantId) {
            throw new Error(`RLS ihlali: ${table} tablosuna baska tenant_id ile yazilamaz.`);
          }
        }
      }
    }
    return sql;
  }

  // Enforce UPDATE / DELETE WHERE tenant_id = ...
  const updateMatch = trimmed.match(/^UPDATE\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+/i);
  if (updateMatch && RLS_TABLES.has(updateMatch[1].toLowerCase())) {
    const tenantCol = updateMatch[1].toLowerCase() === 'tenants' ? 'id' : 'tenant_id';
    const returningIdx = trimmed.search(/\bRETURNING\b/i);
    const body = returningIdx >= 0 ? trimmed.slice(0, returningIdx) : trimmed;
    const returningClause = returningIdx >= 0 ? ' ' + trimmed.slice(returningIdx) : '';
    const whereMatch = body.match(/\bWHERE\b([\s\S]*)$/i);
    if (whereMatch) {
      const prefix = body.slice(0, whereMatch.index!);
      const cond = whereMatch[1].trim();
      return `${prefix} WHERE (${cond}) AND ${tenantCol} = '${validTenantId}'${returningClause}`;
    }
    return `${body} WHERE ${tenantCol} = '${validTenantId}'${returningClause}`;
  }

  const deleteMatch = trimmed.match(/^DELETE\s+FROM\s+([a-zA-Z_][a-zA-Z0-9_]*)\b/i);
  if (deleteMatch && RLS_TABLES.has(deleteMatch[1].toLowerCase())) {
    const tenantCol = deleteMatch[1].toLowerCase() === 'tenants' ? 'id' : 'tenant_id';
    const returningIdx = trimmed.search(/\bRETURNING\b/i);
    const body = returningIdx >= 0 ? trimmed.slice(0, returningIdx) : trimmed;
    const returningClause = returningIdx >= 0 ? ' ' + trimmed.slice(returningIdx) : '';
    const whereMatch = body.match(/\bWHERE\b([\s\S]*)$/i);
    if (whereMatch) {
      const prefix = body.slice(0, whereMatch.index!);
      const cond = whereMatch[1].trim();
      return `${prefix} WHERE (${cond}) AND ${tenantCol} = '${validTenantId}'${returningClause}`;
    }
    return `${body} WHERE ${tenantCol} = '${validTenantId}'${returningClause}`;
  }

  return scopeSelectTablesForTenant(sql, validTenantId);
}

function shouldReturnRows(sql: string): boolean {
  const trimmed = sql.trimStart().toUpperCase();
  if (trimmed.startsWith('SELECT') || trimmed.startsWith('WITH') || trimmed.startsWith('PRAGMA')) {
    return true;
  }
  return /\bRETURNING\b/i.test(sql);
}

function mapSqliteLedgerRow(row: Record<string, unknown>): AuditLedgerEntry {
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
    recordedAt: String(row.recorded_at)
  };
}

export class SqliteDatabaseAdapter implements DatabaseAdapter {
  public readonly engineName: DatabaseEngineName = 'sqlite-wal';
  private readonly dbPath: string;
  private db: DatabaseSync | null = null;
  private txMutex: Promise<void> = Promise.resolve();

  constructor(dbPath = ':memory:') {
    this.dbPath = dbPath;
  }

  private async runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.txMutex;
    let release!: () => void;
    this.txMutex = new Promise<void>((res) => {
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
    if (this.db) return;

    if (this.dbPath !== ':memory:') {
      mkdirSync(dirname(this.dbPath), { recursive: true });
    }

    const db = new DatabaseSync(this.dbPath);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

    db.function('gen_random_uuid', () => randomUUID());
    db.function('now', () => new Date().toISOString());
    db.function('host', (val) => normalizeIpAddress(val == null ? '' : String(val)));

    db.exec(`
      CREATE TABLE IF NOT EXISTS tenants (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        company_name TEXT NOT NULL,
        vkn TEXT UNIQUE NOT NULL,
        country_code TEXT NOT NULL DEFAULT 'TR',
        tax_id_type TEXT NOT NULL DEFAULT 'TR_VKN',
        address TEXT NOT NULL,
        subscription_tier TEXT NOT NULL DEFAULT 'free_trial',
        subscription_status TEXT NOT NULL DEFAULT 'active',
        billing_interval TEXT NOT NULL DEFAULT 'monthly',
        subscription_started_at TEXT,
        current_period_end TEXT,
        canceled_at TEXT,
        external_customer_id TEXT,
        external_subscription_id TEXT,
        utm_source TEXT,
        utm_medium TEXT,
        utm_campaign TEXT,
        assigned_csm_staff_id TEXT,
        draft_credits INTEGER NOT NULL DEFAULT 1,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner',
        is_active INTEGER NOT NULL DEFAULT 1,
        invited_by_user_id TEXT,
        email_verified INTEGER NOT NULL DEFAULT 0,
        email_verified_at TEXT,
        token_version INTEGER NOT NULL DEFAULT 1,
        accepted_ttk18 INTEGER NOT NULL,
        accepted_tbk115 INTEGER NOT NULL,
        accepted_at TEXT NOT NULL,
        must_accept_legal INTEGER NOT NULL DEFAULT 0,
        last_login_at TEXT,
        last_active_at TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS auth_tokens (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_type TEXT NOT NULL,
        token_hash TEXT UNIQUE NOT NULL,
        expires_at TEXT NOT NULL,
        used_at TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS tenant_invitations (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        email TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT NOT NULL,
        invite_code TEXT UNIQUE NOT NULL,
        invited_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        status TEXT NOT NULL DEFAULT 'pending',
        expires_at TEXT NOT NULL,
        accepted_at TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS support_access_grants (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        compiled_draft_id TEXT REFERENCES compiled_drafts(id) ON DELETE CASCADE,
        granted_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        reason TEXT NOT NULL,
        scope TEXT NOT NULL DEFAULT 'read_only_draft',
        status TEXT NOT NULL DEFAULT 'active',
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS support_access_logs (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        grant_id TEXT NOT NULL REFERENCES support_access_grants(id) ON DELETE RESTRICT,
        compiled_draft_id TEXT NOT NULL REFERENCES compiled_drafts(id) ON DELETE RESTRICT,
        staff_user_id TEXT NOT NULL,
        staff_email TEXT NOT NULL,
        staff_role TEXT NOT NULL,
        action TEXT NOT NULL DEFAULT 'SUPPORT_DRAFT_INSPECTED',
        staff_ledger_hash TEXT NOT NULL,
        accessed_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS consultant_clients (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        client_name TEXT NOT NULL,
        client_vkn TEXT NOT NULL,
        country_code TEXT NOT NULL DEFAULT 'TR',
        client_address TEXT NOT NULL,
        sector TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        client_id TEXT REFERENCES consultant_clients(id) ON DELETE SET NULL,
        product_name TEXT NOT NULL,
        model_code TEXT NOT NULL,
        input_json TEXT NOT NULL,
        input_sha256 TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS compiled_drafts (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        client_id TEXT REFERENCES consultant_clients(id) ON DELETE SET NULL,
        rule_pack_version TEXT NOT NULL,
        rule_pack_sha256 TEXT NOT NULL,
        input_payload_sha256 TEXT NOT NULL,
        output_language TEXT NOT NULL,
        compiled_at_utc TEXT NOT NULL,
        dag_result_json TEXT NOT NULL,
        document_ir_json TEXT NOT NULL,
        docx_sha256 TEXT NOT NULL,
        pdf_sha256 TEXT NOT NULL,
        docx_bytes BLOB NOT NULL,
        pdf_bytes BLOB NOT NULL,
        clickwrap_signed INTEGER NOT NULL DEFAULT 0,
        clickwrap_version TEXT,
        signed_at TEXT,
        signer_ip TEXT,
        needs_review INTEGER NOT NULL DEFAULT 0,
        needs_review_reason TEXT,
        parent_draft_id TEXT,
        revision_number INTEGER NOT NULL DEFAULT 1,
        approval_status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS evidence_uploads (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        compiled_draft_id TEXT NOT NULL REFERENCES compiled_drafts(id) ON DELETE CASCADE,
        lock_code TEXT NOT NULL,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL DEFAULT 'application/pdf',
        file_size INTEGER NOT NULL,
        file_sha256 TEXT NOT NULL,
        file_bytes BLOB NOT NULL,
        uploader_type TEXT NOT NULL,
        uploader_name TEXT NOT NULL,
        uploader_org TEXT,
        report_reference TEXT,
        issued_date TEXT,
        ledger_record_hash TEXT NOT NULL,
        review_status TEXT NOT NULL DEFAULT 'approved',
        reviewed_by_email TEXT,
        reviewed_at TEXT,
        review_note TEXT,
        supplier_legal_accepted_at TEXT,
        uploaded_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS supplier_upload_tokens (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        compiled_draft_id TEXT NOT NULL REFERENCES compiled_drafts(id) ON DELETE CASCADE,
        lock_code TEXT NOT NULL,
        token_hash TEXT UNIQUE NOT NULL,
        supplier_name TEXT NOT NULL,
        supplier_email TEXT,
        expires_at TEXT NOT NULL,
        used_at TEXT,
        revoked_at TEXT,
        created_by_user_id TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS evidence_unlocks (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        compiled_draft_id TEXT NOT NULL REFERENCES compiled_drafts(id) ON DELETE CASCADE,
        lock_id TEXT NOT NULL,
        report_reference TEXT NOT NULL,
        accredited_lab TEXT NOT NULL,
        issued_date TEXT NOT NULL,
        verified_by_engineer TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (now()),
        UNIQUE (compiled_draft_id, lock_id)
      );

      CREATE TABLE IF NOT EXISTS credit_ledger (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        entry_type TEXT NOT NULL,
        amount_usd REAL NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'USD',
        vat_rate REAL NOT NULL DEFAULT 20.0,
        vat_amount REAL NOT NULL DEFAULT 0,
        gross_amount REAL NOT NULL DEFAULT 0,
        invoice_reference TEXT,
        credit_delta INTEGER NOT NULL,
        description TEXT NOT NULL,
        payment_reference TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TRIGGER IF NOT EXISTS trg_immutable_credit_ledger_update
      BEFORE UPDATE ON credit_ledger
      BEGIN
        SELECT RAISE(ABORT, 'credit_ledger tablosu salt-eklenebilir (append-only) mali defterdir; gecmis kayitlar degistirilemez.');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_immutable_credit_ledger_delete
      BEFORE DELETE ON credit_ledger
      BEGIN
        SELECT RAISE(ABORT, 'credit_ledger tablosu salt-eklenebilir (append-only) mali defterdir; gecmis kayitlar degistirilemez.');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_immutable_support_access_logs_update
      BEFORE UPDATE ON support_access_logs
      BEGIN
        SELECT RAISE(ABORT, 'support_access_logs tablosu salt-eklenebilir yapidadir; gizlilik erisim kayitlari degistirilemez.');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_immutable_support_access_logs_delete
      BEFORE DELETE ON support_access_logs
      BEGIN
        SELECT RAISE(ABORT, 'support_access_logs tablosu salt-eklenebilir yapidadir; gizlilik erisim kayitlari degistirilemez.');
      END;

      CREATE TABLE IF NOT EXISTS plg_scan_leads (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        email TEXT NOT NULL,
        company_name TEXT NOT NULL DEFAULT '',
        phone TEXT,
        source_type TEXT NOT NULL DEFAULT 'scanner',
        health_score INTEGER,
        recommended_tier TEXT,
        detected_directives_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT,
        utm_source TEXT,
        utm_medium TEXT,
        utm_campaign TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS tenant_notifications (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        resource_id TEXT,
        read_at TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS support_tickets (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        compiled_draft_id TEXT REFERENCES compiled_drafts(id) ON DELETE SET NULL,
        priority TEXT NOT NULL DEFAULT 'P2',
        status TEXT NOT NULL DEFAULT 'open',
        subject TEXT NOT NULL,
        description TEXT NOT NULL,
        error_code TEXT,
        request_id TEXT,
        sla_first_response_due_at TEXT NOT NULL,
        first_responded_at TEXT,
        resolved_at TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS support_ticket_messages (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        sender_type TEXT NOT NULL,
        sender_email TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS tenant_api_keys (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        name TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        key_hash TEXT UNIQUE NOT NULL,
        scopes_json TEXT NOT NULL DEFAULT '["draft.read","draft.compile","bom.parse"]',
        revoked_at TEXT,
        last_used_at TEXT,
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS product_events (
        id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()),
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        user_id TEXT,
        event_name TEXT NOT NULL,
        properties_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TABLE IF NOT EXISTS sha256_audit_ledger (
        sequence_id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        compiled_draft_id TEXT NOT NULL REFERENCES compiled_drafts(id) ON DELETE RESTRICT,
        signer_tax_id TEXT NOT NULL,
        clickwrap_version TEXT NOT NULL,
        signer_ip TEXT NOT NULL,
        input_payload_sha256 TEXT NOT NULL,
        rule_pack_sha256 TEXT NOT NULL,
        docx_sha256 TEXT NOT NULL,
        pdf_sha256 TEXT NOT NULL,
        prev_ledger_hash TEXT NOT NULL,
        ledger_record_hash TEXT NOT NULL UNIQUE,
        recorded_at TEXT NOT NULL DEFAULT (now())
      );

      CREATE TRIGGER IF NOT EXISTS trg_immutable_audit_ledger_update
      BEFORE UPDATE ON sha256_audit_ledger
      BEGIN
        SELECT RAISE(ABORT, 'sha256_audit_ledger tablosu salt-eklenebilir yapidadir; gecmis denetim kayitlari degistirilemez.');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_immutable_audit_ledger_delete
      BEFORE DELETE ON sha256_audit_ledger
      BEGIN
        SELECT RAISE(ABORT, 'sha256_audit_ledger tablosu salt-eklenebilir yapidadir; gecmis denetim kayitlari degistirilemez.');
      END;

      CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON users(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_consultant_clients_tenant_id ON consultant_clients(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_products_tenant_id ON products(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_products_client_id ON products(client_id);
      CREATE INDEX IF NOT EXISTS idx_compiled_drafts_tenant_id ON compiled_drafts(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_compiled_drafts_product_id ON compiled_drafts(product_id);
      CREATE INDEX IF NOT EXISTS idx_compiled_drafts_client_id ON compiled_drafts(client_id);
      CREATE INDEX IF NOT EXISTS idx_evidence_unlocks_tenant_id ON evidence_unlocks(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_evidence_unlocks_compiled_draft_id ON evidence_unlocks(compiled_draft_id);
      CREATE INDEX IF NOT EXISTS idx_credit_ledger_tenant_id ON credit_ledger(tenant_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_credit_ledger_payment_ref_unique ON credit_ledger(payment_reference) WHERE payment_reference IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_tenant_id ON sha256_audit_ledger(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_compiled_draft_id ON sha256_audit_ledger(compiled_draft_id);
      CREATE INDEX IF NOT EXISTS idx_tenant_invitations_tenant_id ON tenant_invitations(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_support_access_grants_tenant_id ON support_access_grants(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_support_access_grants_draft_id ON support_access_grants(compiled_draft_id);
      CREATE INDEX IF NOT EXISTS idx_support_access_logs_tenant_id ON support_access_logs(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_support_access_logs_grant_id ON support_access_logs(grant_id);
      CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_id ON auth_tokens(user_id);
      CREATE INDEX IF NOT EXISTS idx_auth_tokens_hash ON auth_tokens(token_hash);
      CREATE INDEX IF NOT EXISTS idx_evidence_uploads_tenant_id ON evidence_uploads(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_evidence_uploads_draft_id ON evidence_uploads(compiled_draft_id);
      CREATE INDEX IF NOT EXISTS idx_supplier_upload_tokens_tenant_id ON supplier_upload_tokens(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_supplier_upload_tokens_hash ON supplier_upload_tokens(token_hash);
      CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_docx_sha256 ON sha256_audit_ledger(docx_sha256);
      CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_pdf_sha256 ON sha256_audit_ledger(pdf_sha256);
      CREATE INDEX IF NOT EXISTS idx_sha256_audit_ledger_input_sha256 ON sha256_audit_ledger(input_payload_sha256);
      CREATE INDEX IF NOT EXISTS idx_plg_scan_leads_created ON plg_scan_leads(created_at);
      CREATE INDEX IF NOT EXISTS idx_tenant_notifications_tenant ON tenant_notifications(tenant_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_support_tickets_tenant ON support_tickets(tenant_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_support_ticket_messages_ticket ON support_ticket_messages(ticket_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_tenant_api_keys_hash ON tenant_api_keys(key_hash);
      CREATE INDEX IF NOT EXISTS idx_product_events_tenant ON product_events(tenant_id, created_at);
    `);

    const ensureSqliteColumns = (table: string, defs: Array<[string, string]>) => {
      const existing = new Set(
        (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name)
      );
      for (const [col, sqlType] of defs) {
        if (!existing.has(col)) {
          db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${sqlType};`);
        }
      }
    };

    ensureSqliteColumns('tenants', [
      ['country_code', "TEXT NOT NULL DEFAULT 'TR'"],
      ['tax_id_type', "TEXT NOT NULL DEFAULT 'TR_VKN'"],
      ['subscription_status', "TEXT NOT NULL DEFAULT 'active'"],
      ['billing_interval', "TEXT NOT NULL DEFAULT 'monthly'"],
      ['subscription_started_at', 'TEXT'],
      ['current_period_end', 'TEXT'],
      ['canceled_at', 'TEXT'],
      ['external_customer_id', 'TEXT'],
      ['external_subscription_id', 'TEXT'],
      ['utm_source', 'TEXT'],
      ['utm_medium', 'TEXT'],
      ['utm_campaign', 'TEXT'],
      ['assigned_csm_staff_id', 'TEXT']
    ]);
    ensureSqliteColumns('consultant_clients', [['country_code', "TEXT NOT NULL DEFAULT 'TR'"]]);
    ensureSqliteColumns('compiled_drafts', [
      ['needs_review', 'INTEGER NOT NULL DEFAULT 0'],
      ['needs_review_reason', 'TEXT'],
      ['parent_draft_id', 'TEXT'],
      ['revision_number', 'INTEGER NOT NULL DEFAULT 1'],
      ['approval_status', "TEXT NOT NULL DEFAULT 'draft'"]
    ]);
    ensureSqliteColumns('users', [
      ['is_active', 'INTEGER NOT NULL DEFAULT 1'],
      ['invited_by_user_id', 'TEXT'],
      ['email_verified', 'INTEGER NOT NULL DEFAULT 0'],
      ['email_verified_at', 'TEXT'],
      ['token_version', 'INTEGER NOT NULL DEFAULT 1'],
      ['must_accept_legal', 'INTEGER NOT NULL DEFAULT 0'],
      ['last_login_at', 'TEXT'],
      ['last_active_at', 'TEXT']
    ]);
    ensureSqliteColumns('credit_ledger', [
      ['currency', "TEXT NOT NULL DEFAULT 'USD'"],
      ['vat_rate', 'REAL NOT NULL DEFAULT 20.0'],
      ['vat_amount', 'REAL NOT NULL DEFAULT 0'],
      ['gross_amount', 'REAL NOT NULL DEFAULT 0'],
      ['invoice_reference', 'TEXT']
    ]);
    ensureSqliteColumns('evidence_uploads', [
      ['review_status', "TEXT NOT NULL DEFAULT 'approved'"],
      ['reviewed_by_email', 'TEXT'],
      ['reviewed_at', 'TEXT'],
      ['review_note', 'TEXT'],
      ['supplier_legal_accepted_at', 'TEXT']
    ]);
    ensureSqliteColumns('supplier_upload_tokens', [['revoked_at', 'TEXT']]);

    this.db = db;
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  private execRaw<T = Record<string, unknown>>(sql: string, params: unknown[] = []): QueryResult<T> {
    if (!this.db) {
      throw new Error('SQLite veritabani baslatilmadi.');
    }
    const translated = translatePgSqlToSqlite(sql, params);
    const stmt = this.db.prepare(translated.sql);
    if (shouldReturnRows(translated.sql)) {
      const rows = stmt.all(...translated.params) as T[];
      return { rows, rowCount: rows.length };
    }
    const info = stmt.run(...translated.params);
    return { rows: [], rowCount: Number(info.changes ?? 0) };
  }

  async querySystem<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    return this.execRaw<T>(sql, params);
  }

  async withTenant<T>(tenantId: string, fn: (tx: TxClient) => Promise<T>): Promise<T> {
    return this.runSerialized(async () => {
      if (!this.db) {
        throw new Error('SQLite veritabani baslatilmadi.');
      }
      const validTenantId = assertValidUuid(tenantId, 'tenantId');

      this.db.exec('BEGIN IMMEDIATE');
      try {
        const tx: TxClient = {
          tenantId: validTenantId,
          query: async <R = Record<string, unknown>>(sql: string, params: unknown[] = []) => {
            const scopedSql = scopeMutationForTenant(sql, params, validTenantId);
            return this.execRaw<R>(scopedSql, params);
          }
        };
        const result = await fn(tx);
        this.db.exec('COMMIT');
        return result;
      } catch (err) {
        try {
          this.db.exec('ROLLBACK');
        } catch {
          // ignore rollback error
        }
        throw err;
      }
    });
  }

  async appendAuditLedger(params: AppendAuditLedgerParams): Promise<AuditLedgerEntry> {
    return this.runSerialized(async () => {
      if (!this.db) {
        throw new Error('SQLite veritabani baslatilmadi.');
      }
      const validTenantId = assertValidUuid(params.tenantId, 'tenantId');
      const validDraftId = assertValidUuid(params.compiledDraftId, 'compiledDraftId');
      const normalizedIp = normalizeIpAddress(params.signerIp);

      this.db.exec('BEGIN IMMEDIATE');
      try {
        const latest = this.execRaw<{ ledger_record_hash: string }>(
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

        const inserted = this.execRaw<Record<string, unknown>>(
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
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          RETURNING *`,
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

        this.db.exec('COMMIT');
        return mapSqliteLedgerRow(inserted.rows[0]);
      } catch (err) {
        try {
          this.db.exec('ROLLBACK');
        } catch {
          // ignore rollback error
        }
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
    return this.runSerialized(async () => {
      if (!this.db) {
        throw new Error('SQLite veritabani baslatilmadi.');
      }
      const validTenantId = assertValidUuid(params.tenantId, 'tenantId');
      const validDraftId = assertValidUuid(params.draftId, 'draftId');
      const normalizedIp = normalizeIpAddress(params.signerIp);

      this.db.exec('BEGIN IMMEDIATE');
      try {
        const existingSql = scopeSelectTablesForTenant(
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
          WHERE d.id = $1`,
          validTenantId
        );
        const existing = this.execRaw<Record<string, unknown>>(existingSql, [validDraftId]);

        if (existing.rows.length === 0) {
          this.db.exec('ROLLBACK');
          return { ok: false, status: 404, error: 'Taslak bulunamadi.' };
        }
        if (existing.rows[0].clickwrap_signed) {
          this.db.exec('ROLLBACK');
          return {
            ok: false,
            status: 409,
            error: 'Bu taslak icin Clickwrap irade beyani zaten imzalanmis ve deftere islenmistir.'
          };
        }

        const updSql = scopeMutationForTenant(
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
          [validDraftId, params.clickwrapVersion, normalizedIp],
          validTenantId
        );
        const upd = this.execRaw<Record<string, unknown>>(updSql, [
          validDraftId,
          params.clickwrapVersion,
          normalizedIp
        ]);

        const draftRow: Record<string, unknown> = {
          ...upd.rows[0],
          product_name: existing.rows[0].product_name,
          model_code: existing.rows[0].model_code,
          input_json: existing.rows[0].input_json
        };

        const latest = this.execRaw<{ ledger_record_hash: string }>(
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

        const inserted = this.execRaw<Record<string, unknown>>(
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
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          RETURNING *`,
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

        this.db.exec('COMMIT');
        return {
          ok: true,
          draftRow,
          ledgerEntry: mapSqliteLedgerRow(inserted.rows[0])
        };
      } catch (err) {
        try {
          this.db.exec('ROLLBACK');
        } catch {
          // ignore rollback error
        }
        throw err;
      }
    });
  }

  async verifyAuditChain(tenantId?: string): Promise<AuditChainVerificationResult> {
    const validFilterTenantId = tenantId ? assertValidUuid(tenantId, 'tenantId') : undefined;

    const res = this.execRaw<Record<string, unknown>>(
      'SELECT * FROM sha256_audit_ledger ORDER BY sequence_id ASC'
    );

    const rows = res.rows.map(mapSqliteLedgerRow);
    const totalRecords = validFilterTenantId
      ? rows.filter((r) => r.tenantId.toLowerCase() === validFilterTenantId).length
      : rows.length;

    let expectedPrev = GENESIS_PREV_HASH;
    for (const row of rows) {
      if (row.prevLedgerHash.toLowerCase() !== expectedPrev) {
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
        return {
          valid: false,
          totalRecords,
          brokenSequenceId: row.sequenceId,
          reason: `SHA-256 kayit ozeti uyusmuyor (seq #${row.sequenceId}): veri degistirilmis olabilir.`
        };
      }

      expectedPrev = expectedHash;
    }

    return {
      valid: true,
      totalRecords
    };
  }
}
