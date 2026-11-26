pub mod ledger;
pub mod rulepack;
pub mod rulepack_pubkey;
pub mod vkn;

use crate::ledger::{
    AirGappedLedger, AirGappedLedgerEntry, AppendLedgerInput, ChainVerificationResult,
};
use crate::rulepack::{
    compile_airgapped_vector_offline, verify_bundled_rulepack, AirGappedCompileResult,
    VerifiedRulePackInfo,
};
use crate::vkn::{validate_turkish_vkn, VknValidationResult};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub ledger: Mutex<AirGappedLedger>,
    pub db_path: PathBuf,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AirGappedStatus {
    pub air_gapped: bool,
    pub engine: String,
    pub engine_version: String,
    pub db_path: String,
    pub journal_mode: String,
    pub total_records: usize,
    pub chain_valid: bool,
    pub broken_sequence_id: Option<i64>,
    pub rulepack_ed25519_verified: bool,
    pub rulepack_rule_count: usize,
}

#[tauri::command]
fn get_airgapped_status(state: tauri::State<'_, AppState>) -> Result<AirGappedStatus, String> {
    let ledger = state
        .ledger
        .lock()
        .map_err(|e| format!("Ledger mutex poisoned: {}", e))?;
    let verification = ledger.verify_chain().map_err(|e| e.to_string())?;
    let pack = verify_bundled_rulepack();

    Ok(AirGappedStatus {
        air_gapped: true,
        engine: "isohaccp-rust-sqlite-wal".to_string(),
        engine_version: env!("CARGO_PKG_VERSION").to_string(),
        db_path: state.db_path.to_string_lossy().to_string(),
        journal_mode: verification.journal_mode,
        total_records: verification.total_records,
        chain_valid: verification.valid,
        broken_sequence_id: verification.broken_sequence_id,
        rulepack_ed25519_verified: pack.as_ref().map(|p| p.ed25519_verified).unwrap_or(false),
        rulepack_rule_count: pack.as_ref().map(|p| p.rule_count).unwrap_or(0),
    })
}

#[tauri::command]
fn verify_signed_rulepack() -> Result<VerifiedRulePackInfo, String> {
    verify_bundled_rulepack()
}

#[tauri::command]
fn compile_airgapped_draft(vector: serde_json::Value) -> Result<AirGappedCompileResult, String> {
    compile_airgapped_vector_offline(&vector)
}

#[tauri::command]
fn validate_vkn_cmd(vkn: String) -> VknValidationResult {
    validate_turkish_vkn(&vkn)
}

#[tauri::command]
fn append_airgapped_ledger(
    state: tauri::State<'_, AppState>,
    input: AppendLedgerInput,
) -> Result<AirGappedLedgerEntry, String> {
    let mut ledger = state
        .ledger
        .lock()
        .map_err(|e| format!("Ledger mutex poisoned: {}", e))?;
    ledger.append_entry(&input).map_err(|e| e.to_string())
}

#[tauri::command]
fn verify_airgapped_ledger(
    state: tauri::State<'_, AppState>,
) -> Result<ChainVerificationResult, String> {
    let ledger = state
        .ledger
        .lock()
        .map_err(|e| format!("Ledger mutex poisoned: {}", e))?;
    ledger.verify_chain().map_err(|e| e.to_string())
}

#[tauri::command]
fn list_airgapped_ledger(
    state: tauri::State<'_, AppState>,
    limit: Option<usize>,
) -> Result<Vec<AirGappedLedgerEntry>, String> {
    let ledger = state
        .ledger
        .lock()
        .map_err(|e| format!("Ledger mutex poisoned: {}", e))?;
    ledger.list_entries(limit).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let local_data_dir = app.path().app_local_data_dir()?;
            std::fs::create_dir_all(&local_data_dir)?;
            let db_path = local_data_dir.join("isohaccp_airgapped_ledger.sqlite3");
            let ledger = AirGappedLedger::open(&db_path)?;

            app.manage(AppState {
                ledger: Mutex::new(ledger),
                db_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_airgapped_status,
            verify_signed_rulepack,
            compile_airgapped_draft,
            validate_vkn_cmd,
            append_airgapped_ledger,
            verify_airgapped_ledger,
            list_airgapped_ledger
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
