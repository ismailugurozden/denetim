use crate::rulepack_pubkey::PINNED_RULEPACK_ED25519_PUBKEY_HEX;
use ed25519_dalek::{Signature, VerifyingKey};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};

pub const BUNDLED_SIGNED_RULEPACK_JSON: &str = include_str!("../resources/rulepack.signed.json");

#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SignedRulePackEnvelope {
    pub pack_id: String,
    pub version: String,
    pub rule_count: usize,
    pub rule_pack_sha256: String,
    pub public_key_hex: String,
    pub signature_hex: String,
    pub canonical_payload_json: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CanonicalRulePackPayload {
    pub pack_id: String,
    pub version: String,
    pub rule_count: usize,
    pub rule_pack_sha256: String,
    pub rules: Vec<OfflineRuleNode>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineRuleNode {
    pub id: String,
    pub predicate: Value,
    #[serde(default)]
    pub evidence_lock_prefix: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VerifiedRulePackInfo {
    pub pack_id: String,
    pub version: String,
    pub rule_count: usize,
    pub rule_pack_sha256: String,
    pub public_key_hex: String,
    pub ed25519_verified: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AirGappedCompileResult {
    pub ed25519_verified: bool,
    pub rule_pack_version: String,
    pub total_rules: usize,
    pub triggered_rule_count: usize,
    pub triggered_rule_ids: Vec<String>,
    pub evidence_lock_count: usize,
    pub compilation_sha256: String,
}

fn decode_hex_fixed<const N: usize>(hex_str: &str, label: &str) -> Result<[u8; N], String> {
    let raw = hex::decode(hex_str.trim()).map_err(|e| format!("Invalid hex for {}: {}", label, e))?;
    raw.try_into()
        .map_err(|_| format!("{} must be exactly {} bytes", label, N))
}

pub fn verify_signed_rulepack_json(
    raw_json: &str,
    expected_pubkey_hex: &str,
) -> Result<(VerifiedRulePackInfo, Vec<OfflineRuleNode>), String> {
    let envelope: SignedRulePackEnvelope =
        serde_json::from_str(raw_json).map_err(|e| format!("Invalid signed rulepack JSON: {}", e))?;

    if envelope.public_key_hex.to_lowercase() != expected_pubkey_hex.to_lowercase() {
        return Err("Public key mismatch against pinned Ed25519 verifying key".to_string());
    }

    let pub_bytes: [u8; 32] = decode_hex_fixed(&envelope.public_key_hex, "publicKeyHex")?;
    let sig_bytes: [u8; 64] = decode_hex_fixed(&envelope.signature_hex, "signatureHex")?;

    let verifying_key = VerifyingKey::from_bytes(&pub_bytes)
        .map_err(|e| format!("Invalid Ed25519 public key: {}", e))?;
    let signature = Signature::from_bytes(&sig_bytes);

    verifying_key
        .verify_strict(envelope.canonical_payload_json.as_bytes(), &signature)
        .map_err(|e| format!("Ed25519 signature verification failed (tampered rulepack): {}", e))?;

    let payload: CanonicalRulePackPayload = serde_json::from_str(&envelope.canonical_payload_json)
        .map_err(|e| format!("Invalid canonical rulepack payload: {}", e))?;

    if payload.rules.len() != envelope.rule_count || payload.rule_count != envelope.rule_count {
        return Err(format!(
            "Rule count mismatch: envelope={}, parsed={}",
            envelope.rule_count,
            payload.rules.len()
        ));
    }

    if payload.pack_id != envelope.pack_id
        || payload.version != envelope.version
        || payload.rule_pack_sha256 != envelope.rule_pack_sha256
    {
        return Err("Envelope metadata mismatch against signed canonical payload".to_string());
    }

    let info = VerifiedRulePackInfo {
        pack_id: payload.pack_id,
        version: payload.version,
        rule_count: payload.rule_count,
        rule_pack_sha256: payload.rule_pack_sha256,
        public_key_hex: envelope.public_key_hex,
        ed25519_verified: true,
    };

    Ok((info, payload.rules))
}

fn resolve_vector_field(vector: &Value, field: &str) -> Option<Value> {
    if field == "pedProductBarL" {
        let pressure = vector.get("maxPressureBar").and_then(|v| v.as_f64()).unwrap_or(0.0);
        let volume = vector.get("vesselVolumeL").and_then(|v| v.as_f64()).unwrap_or(0.0);
        return serde_json::Number::from_f64(pressure * volume).map(Value::Number);
    }
    if field == "machineSubCategory" {
        if let Some(sub) = vector.get("machineSubCategory").filter(|v| !v.is_null()) {
            return Some(sub.clone());
        }
        if let Some(sub) = vector.get("machineSubType").filter(|v| !v.is_null()) {
            return Some(sub.clone());
        }
        return Some(Value::String("general".to_string()));
    }
    if field == "machineSubType" {
        if let Some(sub) = vector.get("machineSubType").filter(|v| !v.is_null()) {
            return Some(sub.clone());
        }
        if let Some(sub) = vector.get("machineSubCategory").filter(|v| !v.is_null()) {
            return Some(sub.clone());
        }
        return Some(Value::String("general".to_string()));
    }
    if let Some(val) = vector.get(field) {
        if !val.is_null() {
            return Some(val.clone());
        }
    }
    if field == "isoScope" {
        return Some(Value::Bool(true));
    }
    if field == "fluidGroup" {
        return Some(Value::String("group2_liquid".to_string()));
    }
    if field == "atexZone" {
        return Some(Value::String("none".to_string()));
    }
    if field == "hygieneZone" {
        return Some(Value::String("non_food_zone".to_string()));
    }
    if matches!(
        field,
        "voltageAc" | "voltageDc" | "powerKw" | "maxPressureBar" | "vesselVolumeL" | "processTempC"
    ) {
        return serde_json::Number::from_f64(0.0).map(Value::Number);
    }
    // Optional boolean scopes default to false when absent or null (parity with Zod schemas)
    if field.ends_with("Scope")
        || matches!(
            field,
            "hasAdaptiveAI"
                | "isConstructionProduct"
                | "isMedicalDevice"
                | "isPpeProduct"
                | "isToyProduct"
                | "hasElectronicControl"
                | "hasMovingParts"
                | "hasRadioModule"
                | "hasSoftwareOrFirmware"
                | "foodContact"
                | "isFoodProcessFacility"
                | "isHighRiskAnnexI"
                | "isPartlyCompletedMachinery"
                | "isLargeScaleStationaryIndustrialTool"
        )
    {
        return Some(Value::Bool(false));
    }
    None
}

fn values_equal(actual: &Value, expected: &Value) -> bool {
    match (actual, expected) {
        (Value::Bool(a), Value::Bool(b)) => a == b,
        (Value::String(a), Value::String(b)) => a == b,
        (Value::Number(a), Value::Number(b)) => match (a.as_f64(), b.as_f64()) {
            (Some(x), Some(y)) => (x - y).abs() < 1e-9,
            _ => false,
        },
        _ => false,
    }
}

fn evaluate_ast_predicate(predicate: &Value, vector: &Value) -> bool {
    let op = match predicate.get("op").and_then(|v| v.as_str()) {
        Some(op) => op,
        None => return false,
    };

    match op {
        "and" => predicate
            .get("args")
            .and_then(|v| v.as_array())
            .map(|args| args.iter().all(|arg| evaluate_ast_predicate(arg, vector)))
            .unwrap_or(false),
        "or" => predicate
            .get("args")
            .and_then(|v| v.as_array())
            .map(|args| args.iter().any(|arg| evaluate_ast_predicate(arg, vector)))
            .unwrap_or(false),
        "not" => predicate
            .get("arg")
            .map(|arg| !evaluate_ast_predicate(arg, vector))
            .unwrap_or(false),
        "eq" | "neq" | "gte" | "gt" | "lte" | "lt" => {
            let field = match predicate.get("field").and_then(|v| v.as_str()) {
                Some(f) => f,
                None => return false,
            };
            let expected = match predicate.get("value") {
                Some(v) => v,
                None => return false,
            };
            let actual = match resolve_vector_field(vector, field) {
                Some(v) => v,
                None => return false,
            };

            match op {
                "eq" => values_equal(&actual, expected),
                "neq" => !values_equal(&actual, expected),
                "gte" => match (actual.as_f64(), expected.as_f64()) {
                    (Some(a), Some(b)) => a >= b,
                    _ => match (actual.as_str(), expected.as_str()) {
                        (Some(a), Some(b)) => a >= b,
                        _ => false,
                    },
                },
                "gt" => match (actual.as_f64(), expected.as_f64()) {
                    (Some(a), Some(b)) => a > b,
                    _ => match (actual.as_str(), expected.as_str()) {
                        (Some(a), Some(b)) => a > b,
                        _ => false,
                    },
                },
                "lte" => match (actual.as_f64(), expected.as_f64()) {
                    (Some(a), Some(b)) => a <= b,
                    _ => match (actual.as_str(), expected.as_str()) {
                        (Some(a), Some(b)) => a <= b,
                        _ => false,
                    },
                },
                "lt" => match (actual.as_f64(), expected.as_f64()) {
                    (Some(a), Some(b)) => a < b,
                    _ => match (actual.as_str(), expected.as_str()) {
                        (Some(a), Some(b)) => a < b,
                        _ => false,
                    },
                },
                _ => false,
            }
        }
        _ => false,
    }
}

fn canonical_json_string(value: &Value) -> String {
    match value {
        Value::Object(map) => {
            let mut keys: Vec<&String> = map.keys().collect();
            keys.sort();
            let entries: Vec<String> = keys
                .into_iter()
                .map(|k| {
                    let key_json = serde_json::to_string(k).unwrap_or_else(|_| "\"\"".to_string());
                    let val_json = canonical_json_string(&map[k]);
                    format!("{}:{}", key_json, val_json)
                })
                .collect();
            format!("{{{}}}", entries.join(","))
        }
        Value::Array(arr) => {
            let items: Vec<String> = arr.iter().map(canonical_json_string).collect();
            format!("[{}]", items.join(","))
        }
        _ => serde_json::to_string(value).unwrap_or_default(),
    }
}

pub fn verify_bundled_rulepack() -> Result<VerifiedRulePackInfo, String> {
    let (info, _) = verify_signed_rulepack_json(
        BUNDLED_SIGNED_RULEPACK_JSON,
        PINNED_RULEPACK_ED25519_PUBKEY_HEX,
    )?;
    Ok(info)
}

pub fn compile_airgapped_vector_offline(vector: &Value) -> Result<AirGappedCompileResult, String> {
    let (info, rules) = verify_signed_rulepack_json(
        BUNDLED_SIGNED_RULEPACK_JSON,
        PINNED_RULEPACK_ED25519_PUBKEY_HEX,
    )?;

    let mut triggered_ids: Vec<String> = Vec::new();
    let mut lock_count: usize = 0;

    for rule in &rules {
        if evaluate_ast_predicate(&rule.predicate, vector) {
            triggered_ids.push(rule.id.clone());
            if rule.evidence_lock_prefix.is_some() {
                lock_count += 1;
            }
        }
    }

    triggered_ids.sort();
    let canonical_input = canonical_json_string(vector);
    let mut hasher = Sha256::new();
    hasher.update(info.rule_pack_sha256.as_bytes());
    hasher.update(b"|");
    hasher.update(triggered_ids.join(",").as_bytes());
    hasher.update(b"|");
    hasher.update(canonical_input.as_bytes());
    let compilation_sha256 = hex::encode(hasher.finalize());

    Ok(AirGappedCompileResult {
        ed25519_verified: true,
        rule_pack_version: info.version,
        total_rules: info.rule_count,
        triggered_rule_count: triggered_ids.len(),
        triggered_rule_ids: triggered_ids,
        evidence_lock_count: lock_count,
        compilation_sha256,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_signed_rulepack_passes_ed25519_verification_offline() {
        let info = verify_bundled_rulepack().expect("bundled rulepack signature must verify");
        assert!(info.ed25519_verified);
        assert_eq!(info.rule_count, 233);
    }

    #[test]
    fn tampered_rulepack_payload_fails_ed25519_verification() {
        let mut envelope: SignedRulePackEnvelope =
            serde_json::from_str(BUNDLED_SIGNED_RULEPACK_JSON).unwrap();
        envelope.canonical_payload_json = envelope.canonical_payload_json.replacen("233", "999", 1);
        let mutated_json = serde_json::to_string(&envelope).unwrap();

        let err = verify_signed_rulepack_json(&mutated_json, PINNED_RULEPACK_ED25519_PUBKEY_HEX)
            .unwrap_err();
        assert!(err.contains("Ed25519 signature verification failed"));
    }

    #[test]
    fn compiles_product_vector_deterministically_offline_without_network() {
        let sample = serde_json::json!({
            "productName": "Air-Gapped Dolum Hattı",
            "modelCode": "AG-400",
            "manufacturerVkn": "1234567890",
            "marketDate": "2027-03-01",
            "hasMovingParts": true,
            "isHighRiskAnnexI": false,
            "isPartlyCompletedMachinery": false,
            "voltageAc": 380,
            "voltageDc": 24,
            "powerKw": 5.5,
            "hasElectronicControl": true,
            "hasRadioModule": true,
            "hasSoftwareOrFirmware": true,
            "isLargeScaleStationaryIndustrialTool": false,
            "maxPressureBar": 3.5,
            "vesselVolumeL": 150,
            "atexZone": "none",
            "foodContact": true,
            "isFoodProcessFacility": true,
            "processTempC": 95,
            "isoScope": true
        });

        let run1 = compile_airgapped_vector_offline(&sample).expect("offline compile 1 failed");
        let run2 = compile_airgapped_vector_offline(&sample).expect("offline compile 2 failed");

        assert!(run1.ed25519_verified);
        assert_eq!(run1.total_rules, 233);
        assert!(run1.triggered_rule_count > 50);
        assert!(run1.evidence_lock_count > 10);
        assert_eq!(run1.compilation_sha256, run2.compilation_sha256);
    }

    #[test]
    fn partial_json_vector_applies_parity_defaults_without_null_panics() {
        let partial = serde_json::json!({
            "productName": "Minimal Pres",
            "modelCode": "PRESS-MIN",
            "manufacturerVkn": "1234567890",
            "marketDate": "2027-02-01",
            "machineSubType": "press",
            "hasMovingParts": true
        });
        let res = compile_airgapped_vector_offline(&partial)
            .expect("partial JSON compile must apply defaults cleanly");
        assert!(res.triggered_rule_ids.contains(&"MACH-034".to_string()));
        assert!(!res.triggered_rule_ids.contains(&"PATX-001".to_string()));
    }

    #[test]
    fn cnc_machine_sub_category_triggers_ctype_001_offline() {
        let cnc = serde_json::json!({
            "productName": "5-Eksen CNC Merkezi",
            "modelCode": "CNC-V5",
            "manufacturerVkn": "1234567890",
            "marketDate": "2027-04-01",
            "machineSubCategory": "cnc_machine_tool",
            "hasMovingParts": true
        });
        let res = compile_airgapped_vector_offline(&cnc).expect("CNC offline compile failed");
        assert!(res.triggered_rule_ids.contains(&"CTYPE-001".to_string()));
        assert!(res.triggered_rule_ids.contains(&"CTYPE-002".to_string()));
    }

    #[test]
    fn canonical_json_hash_is_independent_of_object_key_order() {
        let a: Value = serde_json::from_str(
            r#"{"productName":"Konveyör X","modelCode":"CNV-1","manufacturerVkn":"1234567890","marketDate":"2027-04-01","machineSubCategory":"conveyor","hasMovingParts":true,"meta":{"z":2,"a":1}}"#,
        )
        .unwrap();
        let b: Value = serde_json::from_str(
            r#"{"meta":{"a":1,"z":2},"hasMovingParts":true,"machineSubCategory":"conveyor","marketDate":"2027-04-01","manufacturerVkn":"1234567890","modelCode":"CNV-1","productName":"Konveyör X"}"#,
        )
        .unwrap();

        let run_a = compile_airgapped_vector_offline(&a).expect("compile A failed");
        let run_b = compile_airgapped_vector_offline(&b).expect("compile B failed");
        assert_eq!(run_a.compilation_sha256, run_b.compilation_sha256);
    }
}
