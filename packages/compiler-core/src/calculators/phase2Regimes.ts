import type { ProductParameterVector } from '../schemas.js';

export interface Phase2RegimeAssessment {
  regimeCode: string;
  regimeNameTr: string;
  regimeNameEn: string;
  classificationTr: string;
  classificationEn: string;
  mandatoryStandards: string[];
  conformityRouteTr: string;
  conformityRouteEn: string;
  notifiedBodyRequired: boolean;
}

/**
 * Deterministic conformity classification helper for V4.x extended CE regimes
 * (CPR (EU) 2024/3110, MDR (EU) 2017/745, PPE (EU) 2016/425, Toys 2009/48/EC).
 */
export function evaluatePhase2Regimes(vector: ProductParameterVector): Phase2RegimeAssessment[] {
  const assessments: Phase2RegimeAssessment[] = [];

  if (vector.isConstructionProduct) {
    const isLoadBearing =
      vector.hasMovingParts || vector.maxPressureBar > 0 || vector.powerKw > 0;
    assessments.push({
      regimeCode: '(EU) 2024/3110 (CPR)',
      regimeNameTr: 'Yapı Malzemeleri Tüzüğü (CPR)',
      regimeNameEn: 'Construction Products Regulation (CPR)',
      classificationTr: isLoadBearing
        ? 'AVCP Sistem 2+ / FPC + Çevresel Sürdürülebilirlik (AVCP 3+ GWP)'
        : 'AVCP Sistem 3 / 4 + Yapı DPP & EN 15804+A2 EPD',
      classificationEn: isLoadBearing
        ? 'AVCP System 2+ FPC + Environmental Sustainability (AVCP 3+ GWP)'
        : 'AVCP System 3 / 4 + Construction DPP & EN 15804+A2 EPD',
      mandatoryStandards: ['EN 1090-1', 'EN 15804+A2'],
      conformityRouteTr:
        'Performans ve Uygunluk Beyanı (DoPC), İlk Tip Testi (ITT), Fabrika Üretim Kontrolü (FPC) ve QR DPP veri taşıyıcısı zorunludur.',
      conformityRouteEn:
        'Mandates Declaration of Performance and Conformity (DoPC), Initial Type Testing (ITT), Factory Production Control (FPC), and QR DPP.',
      notifiedBodyRequired: isLoadBearing
    });
  }

  if (vector.isMedicalDevice) {
    const isActiveElectronic =
      Boolean(vector.hasElectronicControl) ||
      Boolean(vector.hasSoftwareOrFirmware) ||
      vector.voltageAc > 0 ||
      vector.voltageDc > 0;
    assessments.push({
      regimeCode: '(EU) 2017/745 (MDR)',
      regimeNameTr: 'Tıbbi Cihaz Tüzüğü (MDR)',
      regimeNameEn: 'Medical Devices Regulation (MDR)',
      classificationTr: isActiveElectronic
        ? 'Ek VIII Aktif Tıbbi Cihaz (Sınıf IIa/IIb Baz Çizgisi)'
        : 'Ek VIII Aktif Olmayan Cihaz (Sınıf I / IIa Değerlendirmesi)',
      classificationEn: isActiveElectronic
        ? 'Annex VIII Active Medical Device (Class IIa/IIb Baseline)'
        : 'Annex VIII Non-Active Medical Device (Class I / IIa Screening)',
      mandatoryStandards: isActiveElectronic
        ? ['EN ISO 13485:2016', 'EN ISO 14971:2019', 'IEC 62304', 'EN 60601-1:2006+A2:2020']
        : ['EN ISO 13485:2016', 'EN ISO 14971:2019', 'IEC 62304'],
      conformityRouteTr:
        'Ek I GSPR (1–23) matrisi, EUDAMED UDI-DI kaydı, Klinik Değerlendirme Raporu (CER) ve Sınıf IIa+ için Onaylanmış Kuruluş Ek IX/XI denetimi gereklidir.',
      conformityRouteEn:
        'Requires Annex I GSPR matrix, EUDAMED UDI-DI registration, Clinical Evaluation Report (CER), and Notified Body Annex IX/XI for Class IIa+.',
      notifiedBodyRequired: true
    });
  }

  if (vector.isPpeProduct) {
    const isHighCat = vector.atexZone !== 'none' || vector.hasMovingParts || vector.voltageAc >= 50;
    assessments.push({
      regimeCode: '(EU) 2016/425 (PPE)',
      regimeNameTr: 'Kişisel Koruyucu Donanım Tüzüğü (KKD)',
      regimeNameEn: 'Personal Protective Equipment Regulation (PPE)',
      classificationTr: isHighCat ? 'Kategori III (Ciddi/Ölümcül Risk)' : 'Kategori II (Orta Risk · Modül B)',
      classificationEn: isHighCat ? 'Category III (Severe Hazard)' : 'Category II (Intermediate · Module B)',
      mandatoryStandards: ['EN ISO 13688:2013+A1:2021'],
      conformityRouteTr:
        'Modül B AB Tip İncelemesi (Kat III için ek Modül C2 veya Modül D yıllık üretim gözetimi) ve Ek II §1.4 kullanıcı talimatları zorunludur.',
      conformityRouteEn:
        'Requires Module B EU Type-Examination (plus Module C2 or D annual surveillance for Cat III) and Annex II §1.4 instructions.',
      notifiedBodyRequired: true
    });
  }

  if (vector.isToyProduct) {
    assessments.push({
      regimeCode: '2009/48/EC (TSD) / (EU) 2025/2509',
      regimeNameTr: 'Oyuncak Güvenliği 2009/48/AT & (AB) 2025/2509 Tüzüğü Geçişi',
      regimeNameEn: 'Toy Safety Directive 2009/48/EC & Reg. (EU) 2025/2509',
      classificationTr: 'Ek II Fiziksel + Yanmazlık + 19 Element Migrasyonu (2030-08-01 DPP & PFAS Geçişi)',
      classificationEn: 'Annex II Mechanical + Flammability + 19-Element Migration ((EU) 2025/2509 Transition)',
      mandatoryStandards: ['EN 71-1:2014+A1:2018', 'EN 71-2:2020', 'EN 71-3:2019+A1:2021'],
      conformityRouteTr:
        'EN 71-1/2/3 laboratuvar testleri, REACH/PFAS/bisfenol kimyasal taraması, >= 10 mm 0–3 yaş uyarı piktogramı ve (AB) 2025/2509 DPP hazırlığı zorunludur.',
      conformityRouteEn:
        'Requires EN 71-1/2/3 test reports, REACH/PFAS/bisphenol screening, >= 10 mm 0–3 age warning pictogram, and Toy DPP preparation.',
      notifiedBodyRequired: false
    });
  }

  return assessments;
}
