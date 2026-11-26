import { invokeTauriIfAvailable, isTauriRuntime } from './client';

export interface AirGappedStatusPayload {
  air_gapped: boolean;
  engine: string;
  engine_version: string;
  db_path: string;
  journal_mode: string;
  total_records: number;
  chain_valid: boolean;
  broken_sequence_id: number | null;
  rulepack_ed25519_verified: boolean;
  rulepack_rule_count: number;
}

export interface VerifiedRulePackOfflinePayload {
  packId: string;
  version: string;
  ruleCount: number;
  rulePackSha256: string;
  publicKeyHex: string;
  ed25519Verified: boolean;
}

export interface AirGappedCompileOfflineResult {
  ed25519Verified: boolean;
  rulePackVersion: string;
  totalRules: number;
  triggeredRuleCount: number;
  triggeredRuleIds: string[];
  evidenceLockCount: number;
  compilationSha256: string;
}

export interface TauriLedgerVerifyResult {
  valid: boolean;
  total_records: number;
  broken_sequence_id: number | null;
  journal_mode: string;
}

export interface TauriLedgerEntry {
  sequence_id: number;
  product_name: string;
  model_code: string;
  signer_tax_id: string;
  input_payload_sha256: string;
  rule_pack_sha256: string;
  prev_ledger_hash: string;
  ledger_record_hash: string;
  recorded_at: string;
}

export { isTauriRuntime };

export async function getAirGappedStatus(): Promise<AirGappedStatusPayload | null> {
  return invokeTauriIfAvailable<AirGappedStatusPayload>('get_airgapped_status');
}

export async function verifySignedRulepackOffline(): Promise<VerifiedRulePackOfflinePayload | null> {
  return invokeTauriIfAvailable<VerifiedRulePackOfflinePayload>('verify_signed_rulepack');
}

export async function compileAirGappedDraftOffline(
  vector: Record<string, unknown>
): Promise<AirGappedCompileOfflineResult | null> {
  return invokeTauriIfAvailable<AirGappedCompileOfflineResult>('compile_airgapped_draft', { vector });
}

export async function validateVknOffline(
  vkn: string
): Promise<{ valid: boolean; normalized: string; reasonTr: string } | null> {
  return invokeTauriIfAvailable('validate_vkn_cmd', { vkn });
}

export async function appendAirGappedLedger(input: {
  productName: string;
  modelCode: string;
  signerTaxId: string;
  clickwrapVersion: string;
  inputPayloadSha256: string;
  rulePackSha256: string;
}): Promise<TauriLedgerEntry | null> {
  return invokeTauriIfAvailable<TauriLedgerEntry>('append_airgapped_ledger', { input });
}

export async function verifyAirGappedLedger(): Promise<TauriLedgerVerifyResult | null> {
  return invokeTauriIfAvailable<TauriLedgerVerifyResult>('verify_airgapped_ledger');
}

export async function listAirGappedLedger(limit = 50): Promise<TauriLedgerEntry[] | null> {
  return invokeTauriIfAvailable<TauriLedgerEntry[]>('list_airgapped_ledger', { limit });
}
