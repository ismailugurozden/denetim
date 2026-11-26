use chrono::{SecondsFormat, Utc};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fmt;
use std::path::{Path, PathBuf};
use std::time::Duration;

const IMMUTABLE_LEDGER_TRIGGER_MSG: &str =
    "sha256_audit_ledger tablosu salt-eklenebilir yapidadir; gecmis denetim kayitlari degistirilemez.";

#[derive(Debug)]
pub enum LedgerError {
    Sqlite(rusqlite::Error),
    Io(std::io::Error),
    Validation(String),
}

impl fmt::Display for LedgerError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            LedgerError::Sqlite(err) => write!(f, "SQLite error: {}", err),
            LedgerError::Io(err) => write!(f, "I/O error: {}", err),
            LedgerError::Validation(msg) => write!(f, "Validation error: {}", msg),
        }
    }
}

impl std::error::Error for LedgerError {}

impl From<rusqlite::Error> for LedgerError {
    fn from(value: rusqlite::Error) -> Self {
        LedgerError::Sqlite(value)
    }
}

impl From<std::io::Error> for LedgerError {
    fn from(value: std::io::Error) -> Self {
        LedgerError::Io(value)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppendLedgerInput {
    pub tenant_id: String,
    pub compiled_draft_id: String,
    pub signer_tax_id: String,
    pub clickwrap_version: String,
    pub signer_ip: String,
    pub input_payload_sha256: String,
    pub rule_pack_sha256: String,
    pub docx_sha256: String,
    pub pdf_sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AirGappedLedgerEntry {
    pub sequence_id: i64,
    pub tenant_id: String,
    pub compiled_draft_id: String,
    pub signer_tax_id: String,
    pub clickwrap_version: String,
    pub signer_ip: String,
    pub input_payload_sha256: String,
    pub rule_pack_sha256: String,
    pub docx_sha256: String,
    pub pdf_sha256: String,
    pub prev_ledger_hash: String,
    pub ledger_record_hash: String,
    pub recorded_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ChainVerificationResult {
    pub valid: bool,
    pub total_records: usize,
    pub broken_sequence_id: Option<i64>,
    pub journal_mode: String,
    pub reason: Option<String>,
}

pub struct AirGappedLedger {
    conn: Connection,
    db_path: PathBuf,
}

impl AirGappedLedger {
    /// Opens (or creates) the air-gapped SQLite WAL database at `path`, enforces
    /// strict durability pragmas, and ensures the append-only `sha256_audit_ledger`
    /// table and mutation-blocking triggers exist.
    pub fn open(path: &Path) -> Result<Self, LedgerError> {
        if let Some(parent) = path.parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent)?;
            }
        }

        let conn = Connection::open(path)?;
        conn.busy_timeout(Duration::from_secs(5))?;

        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = FULL;
            PRAGMA foreign_keys = ON;
            ",
        )?;

        let schema_sql = format!(
            "
            CREATE TABLE IF NOT EXISTS sha256_audit_ledger (
                sequence_id INTEGER PRIMARY KEY AUTOINCREMENT,
                tenant_id TEXT NOT NULL,
                compiled_draft_id TEXT NOT NULL,
                signer_tax_id TEXT NOT NULL,
                clickwrap_version TEXT NOT NULL,
                signer_ip TEXT NOT NULL,
                input_payload_sha256 TEXT NOT NULL,
                rule_pack_sha256 TEXT NOT NULL,
                docx_sha256 TEXT NOT NULL,
                pdf_sha256 TEXT NOT NULL,
                prev_ledger_hash TEXT NOT NULL,
                ledger_record_hash TEXT NOT NULL UNIQUE,
                recorded_at TEXT NOT NULL
            );

            CREATE TRIGGER IF NOT EXISTS trg_immutable_audit_ledger_update
            BEFORE UPDATE ON sha256_audit_ledger
            FOR EACH ROW
            BEGIN
                SELECT RAISE(ABORT, '{msg}');
            END;

            CREATE TRIGGER IF NOT EXISTS trg_immutable_audit_ledger_delete
            BEFORE DELETE ON sha256_audit_ledger
            FOR EACH ROW
            BEGIN
                SELECT RAISE(ABORT, '{msg}');
            END;
            ",
            msg = IMMUTABLE_LEDGER_TRIGGER_MSG
        );

        conn.execute_batch(&schema_sql)?;

        Ok(Self {
            conn,
            db_path: path.to_path_buf(),
        })
    }

    pub fn db_path(&self) -> &Path {
        &self.db_path
    }

    pub fn journal_mode(&self) -> Result<String, LedgerError> {
        let mode: String = self
            .conn
            .query_row("PRAGMA journal_mode;", [], |row| row.get(0))?;
        Ok(mode.to_lowercase())
    }

    /// Appends a new cryptographically chained entry inside an `IMMEDIATE` SQLite transaction.
    pub fn append_entry(
        &mut self,
        input: &AppendLedgerInput,
    ) -> Result<AirGappedLedgerEntry, LedgerError> {
        let tenant_id = require_non_empty(&input.tenant_id, "tenantId")?;
        let compiled_draft_id = require_non_empty(&input.compiled_draft_id, "compiledDraftId")?;
        let raw_signer_tax_id = require_non_empty(&input.signer_tax_id, "signerTaxId")?;
        let vkn_check = crate::vkn::validate_turkish_vkn(&raw_signer_tax_id);
        if !vkn_check.valid {
            return Err(LedgerError::Validation(vkn_check.reason_en));
        }
        let signer_tax_id = vkn_check.normalized;
        let clickwrap_version = require_non_empty(&input.clickwrap_version, "clickwrapVersion")?;
        let signer_ip = require_non_empty(&input.signer_ip, "signerIp")?;

        let input_payload_sha256 =
            normalize_sha256_hex(&input.input_payload_sha256, "inputPayloadSha256")?;
        let rule_pack_sha256 = normalize_sha256_hex(&input.rule_pack_sha256, "rulePackSha256")?;
        let docx_sha256 = normalize_sha256_hex(&input.docx_sha256, "docxSha256")?;
        let pdf_sha256 = normalize_sha256_hex(&input.pdf_sha256, "pdfSha256")?;

        let tx = self
            .conn
            .transaction_with_behavior(TransactionBehavior::Immediate)?;

        let last_row: Option<(i64, String)> = tx
            .query_row(
                "SELECT sequence_id, ledger_record_hash
                 FROM sha256_audit_ledger
                 ORDER BY sequence_id DESC
                 LIMIT 1",
                [],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()?;

        let (sequence_id, prev_ledger_hash) = match last_row {
            Some((last_seq, last_hash)) => (last_seq + 1, last_hash),
            None => (1, "0".repeat(64)),
        };

        let recorded_at = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);

        let ledger_record_hash = compute_ledger_record_hash(
            sequence_id,
            &tenant_id,
            &compiled_draft_id,
            &signer_tax_id,
            &clickwrap_version,
            &signer_ip,
            &input_payload_sha256,
            &rule_pack_sha256,
            &docx_sha256,
            &pdf_sha256,
            &prev_ledger_hash,
            &recorded_at,
        );

        tx.execute(
            "INSERT INTO sha256_audit_ledger (
                sequence_id,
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
                ledger_record_hash,
                recorded_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
            params![
                sequence_id,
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
                ledger_record_hash,
                recorded_at,
            ],
        )?;

        tx.commit()?;

        Ok(AirGappedLedgerEntry {
            sequence_id,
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
            ledger_record_hash,
            recorded_at,
        })
    }

    /// Walks all records ordered by `sequence_id ASC`, recomputes every SHA-256 hash,
    /// and verifies both sequence continuity and `prev_ledger_hash` linkage.
    pub fn verify_chain(&self) -> Result<ChainVerificationResult, LedgerError> {
        let journal_mode = self.journal_mode()?;

        let mut stmt = self.conn.prepare(
            "SELECT
                sequence_id,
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
                ledger_record_hash,
                recorded_at
             FROM sha256_audit_ledger
             ORDER BY sequence_id ASC",
        )?;

        let rows = stmt.query_map([], map_ledger_row)?;

        let mut expected_prev_hash = "0".repeat(64);
        let mut expected_seq: i64 = 1;
        let mut total_records: usize = 0;

        for row_res in rows {
            let entry = row_res?;
            total_records += 1;

            if entry.sequence_id != expected_seq {
                return Ok(ChainVerificationResult {
                    valid: false,
                    total_records,
                    broken_sequence_id: Some(entry.sequence_id),
                    journal_mode,
                    reason: Some(format!(
                        "Sequence continuity broken: expected sequence_id {}, found {}",
                        expected_seq, entry.sequence_id
                    )),
                });
            }

            if entry.prev_ledger_hash != expected_prev_hash {
                return Ok(ChainVerificationResult {
                    valid: false,
                    total_records,
                    broken_sequence_id: Some(entry.sequence_id),
                    journal_mode,
                    reason: Some(format!(
                        "prev_ledger_hash mismatch at sequence_id {}",
                        entry.sequence_id
                    )),
                });
            }

            let recomputed = compute_ledger_record_hash(
                entry.sequence_id,
                &entry.tenant_id,
                &entry.compiled_draft_id,
                &entry.signer_tax_id,
                &entry.clickwrap_version,
                &entry.signer_ip,
                &entry.input_payload_sha256,
                &entry.rule_pack_sha256,
                &entry.docx_sha256,
                &entry.pdf_sha256,
                &entry.prev_ledger_hash,
                &entry.recorded_at,
            );

            if entry.ledger_record_hash != recomputed {
                return Ok(ChainVerificationResult {
                    valid: false,
                    total_records,
                    broken_sequence_id: Some(entry.sequence_id),
                    journal_mode,
                    reason: Some(format!(
                        "ledger_record_hash mismatch at sequence_id {}",
                        entry.sequence_id
                    )),
                });
            }

            expected_prev_hash = entry.ledger_record_hash;
            expected_seq += 1;
        }

        Ok(ChainVerificationResult {
            valid: true,
            total_records,
            broken_sequence_id: None,
            journal_mode,
            reason: None,
        })
    }

    /// Lists ledger entries ordered newest-first (`sequence_id DESC`).
    pub fn list_entries(&self, limit: Option<usize>) -> Result<Vec<AirGappedLedgerEntry>, LedgerError> {
        let effective_limit = limit.unwrap_or(200).min(5000) as i64;
        let mut stmt = self.conn.prepare(
            "SELECT
                sequence_id,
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
                ledger_record_hash,
                recorded_at
             FROM sha256_audit_ledger
             ORDER BY sequence_id DESC
             LIMIT ?1",
        )?;

        let rows = stmt.query_map(params![effective_limit], map_ledger_row)?;
        let mut entries = Vec::new();
        for row in rows {
            entries.push(row?);
        }
        Ok(entries)
    }

    #[cfg(test)]
    pub(crate) fn raw_connection(&self) -> &Connection {
        &self.conn
    }
}

fn map_ledger_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<AirGappedLedgerEntry> {
    Ok(AirGappedLedgerEntry {
        sequence_id: row.get(0)?,
        tenant_id: row.get(1)?,
        compiled_draft_id: row.get(2)?,
        signer_tax_id: row.get(3)?,
        clickwrap_version: row.get(4)?,
        signer_ip: row.get(5)?,
        input_payload_sha256: row.get(6)?,
        rule_pack_sha256: row.get(7)?,
        docx_sha256: row.get(8)?,
        pdf_sha256: row.get(9)?,
        prev_ledger_hash: row.get(10)?,
        ledger_record_hash: row.get(11)?,
        recorded_at: row.get(12)?,
    })
}

fn require_non_empty(value: &str, field_name: &str) -> Result<String, LedgerError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(LedgerError::Validation(format!(
            "{} cannot be empty",
            field_name
        )));
    }
    Ok(trimmed.to_string())
}

fn normalize_sha256_hex(value: &str, field_name: &str) -> Result<String, LedgerError> {
    let trimmed = value.trim();
    if trimmed.len() != 64 || !trimmed.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err(LedgerError::Validation(format!(
            "{} must be a 64-character hexadecimal SHA-256 digest",
            field_name
        )));
    }
    Ok(trimmed.to_ascii_lowercase())
}

/// Computes the deterministic SHA-256 digest for a ledger entry using length-prefixed
/// canonical field encoding to eliminate delimiter-injection ambiguity.
#[allow(clippy::too_many_arguments)]
pub fn compute_ledger_record_hash(
    sequence_id: i64,
    tenant_id: &str,
    compiled_draft_id: &str,
    signer_tax_id: &str,
    clickwrap_version: &str,
    signer_ip: &str,
    input_payload_sha256: &str,
    rule_pack_sha256: &str,
    docx_sha256: &str,
    pdf_sha256: &str,
    prev_ledger_hash: &str,
    recorded_at: &str,
) -> String {
    let mut hasher = Sha256::new();
    hasher.update(b"ISOHACCP_SHA256_AUDIT_LEDGER_V1");
    hasher.update(sequence_id.to_be_bytes());
    for field in [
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
        recorded_at,
    ] {
        hasher.update((field.len() as u64).to_be_bytes());
        hasher.update(field.as_bytes());
    }
    hex::encode(hasher.finalize())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_COUNTER: AtomicU64 = AtomicU64::new(1);

    struct TempDb {
        path: PathBuf,
    }

    impl TempDb {
        fn new(label: &str) -> Self {
            let id = TEST_COUNTER.fetch_add(1, Ordering::Relaxed);
            let dir = std::env::temp_dir().join(format!(
                "isohaccp_ledger_test_{}_{}_{}",
                label,
                std::process::id(),
                id
            ));
            Self {
                path: dir.join("audit_ledger.sqlite3"),
            }
        }
    }

    impl Drop for TempDb {
        fn drop(&mut self) {
            if let Some(dir) = self.path.parent() {
                let _ = std::fs::remove_dir_all(dir);
            }
        }
    }

    fn sample_input(draft_suffix: &str, fill: char) -> AppendLedgerInput {
        let digest = std::iter::repeat(fill).take(64).collect::<String>();
        AppendLedgerInput {
            tenant_id: "tenant-bursa-makine-001".to_string(),
            compiled_draft_id: format!("draft-{}", draft_suffix),
            signer_tax_id: "1234567890".to_string(),
            clickwrap_version: "v2026.1-tbk115".to_string(),
            signer_ip: "127.0.0.1".to_string(),
            input_payload_sha256: digest.clone(),
            rule_pack_sha256: digest.clone(),
            docx_sha256: digest.clone(),
            pdf_sha256: digest,
        }
    }

    #[test]
    fn opens_in_wal_mode_and_empty_chain_is_valid() {
        let tmp = TempDb::new("wal_empty");
        let ledger = AirGappedLedger::open(&tmp.path).expect("failed to open WAL ledger");

        assert_eq!(ledger.journal_mode().expect("journal_mode"), "wal");
        let fk: i64 = ledger
            .raw_connection()
            .query_row("PRAGMA foreign_keys;", [], |r| r.get(0))
            .expect("foreign_keys pragma");
        assert_eq!(fk, 1);

        let sync_mode: i64 = ledger
            .raw_connection()
            .query_row("PRAGMA synchronous;", [], |r| r.get(0))
            .expect("synchronous pragma");
        // FULL = 2 in SQLite
        assert_eq!(sync_mode, 2);

        let verification = ledger.verify_chain().expect("verify empty chain");
        assert!(verification.valid);
        assert_eq!(verification.total_records, 0);
        assert_eq!(verification.broken_sequence_id, None);
        assert_eq!(verification.journal_mode, "wal");
    }

    #[test]
    fn appends_multiple_entries_and_verifies_hash_chain() {
        let tmp = TempDb::new("append_verify");
        let mut ledger = AirGappedLedger::open(&tmp.path).expect("open ledger");

        let e1 = ledger
            .append_entry(&sample_input("001", 'a'))
            .expect("append entry 1");
        let e2 = ledger
            .append_entry(&sample_input("002", 'b'))
            .expect("append entry 2");
        let e3 = ledger
            .append_entry(&sample_input("003", 'c'))
            .expect("append entry 3");

        assert_eq!(e1.sequence_id, 1);
        assert_eq!(e1.prev_ledger_hash, "0".repeat(64));
        assert_eq!(e1.ledger_record_hash.len(), 64);

        assert_eq!(e2.sequence_id, 2);
        assert_eq!(e2.prev_ledger_hash, e1.ledger_record_hash);

        assert_eq!(e3.sequence_id, 3);
        assert_eq!(e3.prev_ledger_hash, e2.ledger_record_hash);

        let verification = ledger.verify_chain().expect("verify chain");
        assert!(verification.valid);
        assert_eq!(verification.total_records, 3);
        assert_eq!(verification.broken_sequence_id, None);
        assert_eq!(verification.journal_mode, "wal");

        let listed = ledger.list_entries(Some(10)).expect("list entries");
        assert_eq!(listed.len(), 3);
        assert_eq!(listed[0].sequence_id, 3);
        assert_eq!(listed[2].sequence_id, 1);
    }

    #[test]
    fn direct_update_and_delete_fail_with_immutable_trigger_error() {
        let tmp = TempDb::new("immutable_triggers");
        let mut ledger = AirGappedLedger::open(&tmp.path).expect("open ledger");
        ledger
            .append_entry(&sample_input("001", 'd'))
            .expect("append entry");

        let update_err = ledger
            .raw_connection()
            .execute(
                "UPDATE sha256_audit_ledger SET signer_tax_id = '9999999999' WHERE sequence_id = 1",
                [],
            )
            .expect_err("UPDATE must be aborted by trigger");
        assert!(
            update_err.to_string().contains(IMMUTABLE_LEDGER_TRIGGER_MSG),
            "Unexpected UPDATE error: {}",
            update_err
        );

        let delete_err = ledger
            .raw_connection()
            .execute("DELETE FROM sha256_audit_ledger WHERE sequence_id = 1", [])
            .expect_err("DELETE must be aborted by trigger");
        assert!(
            delete_err.to_string().contains(IMMUTABLE_LEDGER_TRIGGER_MSG),
            "Unexpected DELETE error: {}",
            delete_err
        );

        let verification = ledger.verify_chain().expect("verify after blocked mutations");
        assert!(verification.valid);
        assert_eq!(verification.total_records, 1);
    }

    #[test]
    fn verify_chain_detects_tampering_if_trigger_bypassed_externally() {
        let tmp = TempDb::new("tamper_detect");
        let mut ledger = AirGappedLedger::open(&tmp.path).expect("open ledger");
        ledger
            .append_entry(&sample_input("001", 'e'))
            .expect("append 1");
        ledger
            .append_entry(&sample_input("002", 'f'))
            .expect("append 2");

        // Simulate offline forensic file tampering by dropping trigger in a test connection
        ledger
            .raw_connection()
            .execute_batch(
                "
                DROP TRIGGER trg_immutable_audit_ledger_update;
                UPDATE sha256_audit_ledger SET signer_ip = '10.0.0.99' WHERE sequence_id = 2;
                ",
            )
            .expect("simulate external tampering");

        let verification = ledger.verify_chain().expect("verify tampered chain");
        assert!(!verification.valid);
        assert_eq!(verification.total_records, 2);
        assert_eq!(verification.broken_sequence_id, Some(2));
    }

    #[test]
    fn rejects_invalid_sha256_digest_length() {
        let tmp = TempDb::new("invalid_digest");
        let mut ledger = AirGappedLedger::open(&tmp.path).expect("open ledger");
        let mut bad = sample_input("bad", 'a');
        bad.docx_sha256 = "not-a-sha256".to_string();

        let err = ledger
            .append_entry(&bad)
            .expect_err("must reject invalid sha256");
        assert!(err.to_string().contains("64-character hexadecimal"));
    }
}
