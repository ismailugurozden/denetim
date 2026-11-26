export interface VknValidationResult {
  valid: boolean;
  normalized: string;
  taxIdType?: 'TR_VKN' | 'EU_VAT';
  countryCode?: string;
  reasonTr: string;
  reasonEn: string;
}

const EU_VAT_REGEX = /^[A-Z]{2}[A-Z0-9]{7,13}$/;

/**
 * Validates either a Turkish 10-digit Corporate Tax ID (VKN) or an EU/UK VAT ID
 * (e.g. DE123456789, IT12345678901, FRXX999999999, NL123456789B01).
 */
export function validateTaxOrVatId(rawId: string, countryCode = 'TR'): VknValidationResult {
  const cc = (countryCode || 'TR').trim().toUpperCase();
  if (cc === 'TR') {
    const res = validateTurkishVkn(rawId);
    return { ...res, taxIdType: 'TR_VKN', countryCode: 'TR' };
  }

  const normalized = rawId.replace(/[\s.-]+/g, '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) {
    return {
      valid: false,
      normalized,
      taxIdType: 'EU_VAT',
      countryCode: cc,
      reasonTr: 'Geçerli 2 harfli ISO ülke kodu (örn. DE, IT, FR, NL, GB) girin.',
      reasonEn: 'Please provide a valid 2-letter ISO country code (e.g. DE, IT, FR, NL, GB).'
    };
  }

  if (!EU_VAT_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      taxIdType: 'EU_VAT',
      countryCode: cc,
      reasonTr: `Geçerli bir AB/Uluslararası VAT numarası girin (örn. ${cc}123456789).`,
      reasonEn: `Enter a valid EU/International VAT registration number (e.g. ${cc}123456789).`
    };
  }

  return {
    valid: true,
    normalized,
    taxIdType: 'EU_VAT',
    countryCode: cc,
    reasonTr: `Geçerli Kurumsal AB/Uluslararası VAT Numarası (${normalized}).`,
    reasonEn: `Valid Corporate EU/International VAT Number (${normalized}).`
  };
}

/**
 * Validates a Turkish 10-digit Tax Identification Number (VKN - Vergi Kimlik Numarası)
 * using the official GİB (Gelir İdaresi Başkanlığı) modulo-10/9 weighted checksum algorithm.
 */
export function validateTurkishVkn(vkn: string): VknValidationResult {
  const normalized = vkn.trim();

  if (normalized.length === 11 && /^\d{11}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      reasonTr:
        '11 haneli numara T.C. Kimlik Numarası (TCKN) formatındadır; tüzel/kurumsal üretici beyanı için 10 haneli Vergi Kimlik Numarası (VKN) girilmelidir.',
      reasonEn:
        'An 11-digit number matches the Turkish Personal ID (TCKN) format; a 10-digit Corporate Tax ID (VKN) is required for manufacturer declarations.'
    };
  }

  if (!/^\d{10}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      reasonTr: 'VKN tam olarak 10 adet rakamdan oluşmalıdır (harf, boşluk veya noktalama içeremez).',
      reasonEn: 'VKN must consist of exactly 10 numeric digits with no letters, spaces, or punctuation.'
    };
  }

  if (normalized === '0000000000') {
    return {
      valid: false,
      normalized,
      reasonTr: '0000000000 geçerli bir Vergi Kimlik Numarası değildir.',
      reasonEn: '0000000000 is not a valid Turkish Tax Identification Number (VKN).'
    };
  }

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const d = normalized.charCodeAt(i) - 48;
    const w = 9 - i;
    const v = (d + w) % 10;
    let t = 0;
    if (v !== 0) {
      const p = (v * (1 << w)) % 9;
      t = p === 0 ? 9 : p;
    }
    sum += t;
  }

  const checkDigit = (10 - (sum % 10)) % 10;
  const actualLastDigit = normalized.charCodeAt(9) - 48;

  if (actualLastDigit !== checkDigit) {
    return {
      valid: false,
      normalized,
      reasonTr: `GİB VKN kontrol basamağı doğrulaması başarısız (beklenen son hane: ${checkDigit}, girilen: ${actualLastDigit}).`,
      reasonEn: `GİB VKN checksum verification failed (expected check digit: ${checkDigit}, received: ${actualLastDigit}).`
    };
  }

  return {
    valid: true,
    normalized,
    reasonTr: 'Geçerli 10 haneli GİB Vergi Kimlik Numarası (VKN).',
    reasonEn: 'Valid 10-digit Turkish GİB Tax Identification Number (VKN).'
  };
}
