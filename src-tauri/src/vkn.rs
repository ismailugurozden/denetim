use serde::{Deserialize, Serialize};

/// Result of official Turkish 10-digit GİB VKN (Vergi Kimlik Numarası) validation.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct VknValidationResult {
    pub valid: bool,
    pub normalized: String,
    pub reason_tr: String,
    pub reason_en: String,
}

/// Validates a Turkish 10-digit Tax Identification Number (VKN) using the official
/// GİB Mod-10 / Mod-9 checksum algorithm.
///
/// Rules:
/// 1. After trimming whitespace, the VKN must consist of exactly 10 ASCII digits.
///    (11-digit TCKN values are explicitly rejected.)
/// 2. All-zero (`0000000000`) is rejected.
/// 3. For digits `d[0..9]` (0-indexed):
///    - `v1 = (d[i] + (9 - i)) % 10`
///    - If `v1 == 0`, term is `0`.
///    - Else `v2 = (v1 * 2^(9 - i)) % 9`; term is `9` if `v2 == 0` else `v2`.
///    - Expected check digit is `(10 - (sum % 10)) % 10`, which must equal `d[9]`.
pub fn validate_turkish_vkn(vkn: &str) -> VknValidationResult {
    let normalized = vkn.trim().to_string();

    if normalized.len() != 10 || !normalized.bytes().all(|b| b.is_ascii_digit()) {
        return VknValidationResult {
            valid: false,
            normalized,
            reason_tr: "VKN tam olarak 10 rakamdan oluşmalıdır (11 haneli TCKN kabul edilmez)."
                .to_string(),
            reason_en: "Turkish VKN must be exactly 10 digits (11-digit TCKN is not accepted)."
                .to_string(),
        };
    }

    if normalized == "0000000000" {
        return VknValidationResult {
            valid: false,
            normalized,
            reason_tr: "Geçersiz VKN: tüm haneler sıfır (0000000000) olamaz.".to_string(),
            reason_en: "Invalid VKN: all digits cannot be zero (0000000000).".to_string(),
        };
    }

    let digits: Vec<u32> = normalized.bytes().map(|b| (b - b'0') as u32).collect();
    let mut sum: u32 = 0;

    for i in 0..9 {
        let weight_pos = 9 - (i as u32);
        let v1 = (digits[i] + weight_pos) % 10;
        if v1 == 0 {
            continue;
        }
        let pow2 = 1u32 << weight_pos;
        let v2 = (v1 * pow2) % 9;
        sum += if v2 == 0 { 9 } else { v2 };
    }

    let expected_check_digit = (10 - (sum % 10)) % 10;
    if digits[9] != expected_check_digit {
        return VknValidationResult {
            valid: false,
            normalized,
            reason_tr: format!(
                "GİB VKN Mod-10/Mod-9 kontrol hanesi geçersiz (beklenen son hane: {}, girilen: {}).",
                expected_check_digit, digits[9]
            ),
            reason_en: format!(
                "Invalid GİB VKN Mod-10/Mod-9 check digit (expected last digit: {}, got: {}).",
                expected_check_digit, digits[9]
            ),
        };
    }

    VknValidationResult {
        valid: true,
        normalized,
        reason_tr: "GİB Mod-10/Mod-9 VKN doğrulaması başarılı.".to_string(),
        reason_en: "GİB Mod-10/Mod-9 VKN validation passed.".to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_standard_test_vkn_1234567890() {
        let res = validate_turkish_vkn("1234567890");
        assert!(res.valid);
        assert_eq!(res.normalized, "1234567890");
    }

    #[test]
    fn invalid_checksum_1234567891() {
        let res = validate_turkish_vkn("1234567891");
        assert!(!res.valid);
        assert_eq!(res.normalized, "1234567891");
        assert!(res.reason_tr.contains("kontrol hanesi geçersiz"));
    }

    #[test]
    fn invalid_all_zeros_0000000000() {
        let res = validate_turkish_vkn("0000000000");
        assert!(!res.valid);
        assert_eq!(res.normalized, "0000000000");
    }

    #[test]
    fn rejects_11_digit_tckn() {
        let res = validate_turkish_vkn("12345678901");
        assert!(!res.valid);
        assert!(res.reason_en.contains("10 digits"));
    }

    #[test]
    fn rejects_9_digit_and_non_digit_inputs() {
        assert!(!validate_turkish_vkn("123456789").valid);
        assert!(!validate_turkish_vkn("").valid);
        assert!(!validate_turkish_vkn("123456789a").valid);
        assert!(!validate_turkish_vkn("1234-56789").valid);
    }

    #[test]
    fn trims_surrounding_whitespace() {
        let res = validate_turkish_vkn("  1234567890 \n");
        assert!(res.valid);
        assert_eq!(res.normalized, "1234567890");
    }

    #[test]
    fn validates_additional_mod10_mod9_vectors() {
        // For "111111111x": sum = 0 + 9 + 7 + 7 + 3 + 8 + 5 + 3 + 4 = 46 -> check = (10 - 6) % 10 = 4
        assert!(validate_turkish_vkn("1111111114").valid);
        assert!(!validate_turkish_vkn("1111111111").valid);

        // For "000000000x": sum = 9 + 5 + 5 + 6 + 7 + 1 + 6 + 8 + 2 = 49 -> check = (10 - 9) % 10 = 1
        assert!(validate_turkish_vkn("0000000001").valid);
        assert!(!validate_turkish_vkn("0000000000").valid);
    }
}
