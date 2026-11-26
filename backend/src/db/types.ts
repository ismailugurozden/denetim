import { createHash } from 'node:crypto';
import type { AuditLedgerEntry } from '@isohaccp/compiler-core';

export type DatabaseEngineName = 'pglite-postgres-16' | 'postgresql' | 'sqlite-wal';

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface TxClient {
  readonly tenantId: string;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
}

export interface AppendAuditLedgerParams {
  tenantId: string;
  compiledDraftId: string;
  signerTaxId: string;
  clickwrapVersion: string;
  signerIp: string;
  inputPayloadSha256: string;
  rulePackSha256: string;
  docxSha256: string;
  pdfSha256: string;
}

export interface AuditChainVerificationResult {
  valid: boolean;
  totalRecords: number;
  brokenSequenceId?: number;
  reason?: string;
}

export type SignClickwrapResult =
  | {
      ok: true;
      draftRow: Record<string, unknown>;
      ledgerEntry: AuditLedgerEntry;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

export interface DatabaseAdapter {
  readonly engineName: DatabaseEngineName;
  init(): Promise<void>;
  close(): Promise<void>;
  querySystem<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  withTenant<T>(tenantId: string, fn: (tx: TxClient) => Promise<T>): Promise<T>;
  verifyAuditChain(tenantId?: string): Promise<AuditChainVerificationResult>;
  appendAuditLedger(params: AppendAuditLedgerParams): Promise<AuditLedgerEntry>;
  signClickwrapAndAppendLedger(params: {
    tenantId: string;
    draftId: string;
    signerTaxId: string;
    clickwrapVersion: string;
    signerIp: string;
  }): Promise<SignClickwrapResult>;
}

export const GENESIS_PREV_HASH = '0'.repeat(64);

export const LEDGER_ADVISORY_LOCK_KEY = 72232026;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertValidUuid(value: string, label = 'UUID'): string {
  const trimmed = value.trim();
  if (!UUID_REGEX.test(trimmed)) {
    throw new Error(`Gecersiz ${label} formati.`);
  }
  return trimmed.toLowerCase();
}

export function normalizeIpAddress(ip: string | undefined | null): string {
  if (!ip || typeof ip !== 'string') return '127.0.0.1';
  let cleaned = ip.trim();
  if (cleaned.startsWith('::ffff:')) {
    cleaned = cleaned.slice(7);
  }
  const slashIdx = cleaned.indexOf('/');
  if (slashIdx > 0) {
    cleaned = cleaned.slice(0, slashIdx);
  }
  // Handle IPv4 with port (e.g. 127.0.0.1:54321)
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(cleaned)) {
    cleaned = cleaned.split(':')[0];
  }
  return cleaned || '127.0.0.1';
}

export function toBuffer(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  if (ArrayBuffer.isView(value)) return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  if (typeof value === 'string') {
    if (value.startsWith('\\x') || value.startsWith('0x')) {
      return Buffer.from(value.slice(2), 'hex');
    }
    return Buffer.from(value, 'base64');
  }
  throw new Error('Ikili (BYTEA) veri Buffer formatina donusturulemedi.');
}

export function parseJsonColumn<T>(value: unknown): T {
  if (typeof value === 'string') {
    return JSON.parse(value) as T;
  }
  return value as T;
}

export function computeLedgerRecordHash(params: {
  tenantId: string;
  compiledDraftId: string;
  signerTaxId: string;
  clickwrapVersion: string;
  signerIp: string;
  inputPayloadSha256: string;
  rulePackSha256: string;
  docxSha256: string;
  pdfSha256: string;
  prevLedgerHash: string;
}): string {
  const canonical = [
    params.tenantId.trim().toLowerCase(),
    params.compiledDraftId.trim().toLowerCase(),
    params.signerTaxId.trim(),
    params.clickwrapVersion.trim(),
    normalizeIpAddress(params.signerIp),
    params.inputPayloadSha256.trim().toLowerCase(),
    params.rulePackSha256.trim().toLowerCase(),
    params.docxSha256.trim().toLowerCase(),
    params.pdfSha256.trim().toLowerCase(),
    params.prevLedgerHash.trim().toLowerCase()
  ].join('|');

  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}
