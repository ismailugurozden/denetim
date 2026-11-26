import type {
  Iso9001ClauseGap,
  Iso9001GapResult,
  ProductParameterVector
} from '../schemas.js';

interface ClauseDefinition {
  clause: string;
  titleTr: string;
  titleEn: string;
  is2026NewOrRevised: boolean;
  isCompliant: (v: ProductParameterVector) => boolean;
  actionTr: string;
  actionEn: string;
  evidenceLock: string;
}

const ISO_9001_2026_CLAUSES: ClauseDefinition[] = [
  {
    clause: '4.1',
    titleTr: 'Kuruluşun Bağlamı ve İklim Değişikliği Değerlendirmesi',
    titleEn: 'Understanding the Organization, Context & Climate Change Assessment',
    is2026NewOrRevised: true,
    isCompliant: (v) => v.iso9001Checklist.hasClimateChangeAssessment,
    actionTr:
      'İklim değişikliğinin (enerji/soğutma/tedarik zinciri ve ürün karbon ayak izi) KYS bağlamına uygunluğunu belgeleyin (2024 AMD 1 / 2026 Revizyonu).',
    actionEn:
      'Document whether climate change is a relevant QMS context issue covering energy, thermal resilience, and supply-chain continuity.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001:2026 Madde 4.1 İklim Değişikliği Bağlam Analizi'
  },
  {
    clause: '4.2',
    titleTr: 'İlgili Tarafların İhtiyaçları, Beklentileri ve Mevzuat Uyumu',
    titleEn: 'Needs and Expectations of Interested Parties & Regulatory Stakeholders',
    is2026NewOrRevised: true,
    isCompliant: (v) =>
      v.iso9001Checklist.hasClimateChangeAssessment && v.iso9001Checklist.hasRiskOpportunityRegister,
    actionTr:
      'Müşteri, onaylanmış kuruluş, piyasa gözetimi ve iklim/sürdürülebilirlik paydaş beklentilerini matris haline getirin.',
    actionEn:
      'Maintain an interested-party register capturing regulatory, Notified Body, customer, and climate expectations.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001:2026 Madde 4.2 İlgili Taraf Beklenti Matrisi'
  },
  {
    clause: '5.1',
    titleTr: 'Liderlik, Taahhüt ve Kalite Kültürü & Etik Davranış',
    titleEn: 'Leadership, Commitment, Quality Culture & Ethical Behaviour',
    is2026NewOrRevised: true,
    isCompliant: (v) => v.iso9001Checklist.hasQualityCultureProgram,
    actionTr:
      'Üst yönetim tarafından imzalı Kalite Kültürü ve Etik Beyanı yayımlayın; çalışan geri bildirim ve hata bildirim kanallarını devreye alın.',
    actionEn:
      'Publish top-management Quality Culture & Ethical Behaviour charter with active non-punitive issue escalation channels.',
    evidenceLock: '[ONAY_GEREKLİ]: ISO 9001:2026 Madde 5.1 Kalite Kültürü ve Etik Programı'
  },
  {
    clause: '6.1',
    titleTr: 'Risk ve Fırsatların Belirlenmesi (İklim ve Dijital Dayanıklılık Dahil)',
    titleEn: 'Actions to Address Risks, Opportunities & Climate/Operational Resilience',
    is2026NewOrRevised: true,
    isCompliant: (v) =>
      v.iso9001Checklist.hasRiskOpportunityRegister && v.iso9001Checklist.hasClimateChangeAssessment,
    actionTr:
      'Risk ve fırsatları ayrı ayrı tanımlayan, olasılık×şiddet skorlu ve iklim/tedarik risklerini içeren güncel kayıt oluşturun.',
    actionEn:
      'Establish a structured Risk & Opportunity Register distinguishing risks from opportunities including climate and supply disruptions.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001:2026 Madde 6.1 Risk ve Fırsat Kaydı'
  },
  {
    clause: '6.3',
    titleTr: 'Değişikliklerin Planlanması ve Mühendislik Etki Analizi',
    titleEn: 'Planning of Changes & Engineering Change Impact Assessment',
    is2026NewOrRevised: true,
    isCompliant: (v) =>
      v.iso9001Checklist.hasRiskOpportunityRegister && v.iso9001Checklist.hasDesignVerificationPlan,
    actionTr:
      'BOM, yazılım/firmware ve regülasyon değişikliklerinin CE uyumluluğuna etkisini değerlendiren Değişiklik Yönetimi (ECN) akışı kurun.',
    actionEn:
      'Implement an Engineering Change Notice (ECN) impact assessment workflow covering BOM, firmware, and compliance impacts.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001:2026 Madde 6.3 Değişiklik Planlama Kaydı'
  },
  {
    clause: '7.1.5',
    titleTr: 'İzleme ve Ölçme Kaynakları (Metrolojik İzlenebilirlik ve Kalibrasyon)',
    titleEn: 'Monitoring and Measuring Resources (Calibration & Metrological Traceability)',
    is2026NewOrRevised: false,
    isCompliant: (v) => v.iso9001Checklist.hasCalibrationRecords,
    actionTr:
      'Tüm emniyet/proses sensörleri (PT100, manometre, multimetre, yüksek gerilim test cihazı) için ISO/IEC 17025 izlenebilir kalibrasyon sertifikalarını ekleyin.',
    actionEn:
      'Maintain ISO/IEC 17025 traceable calibration certificates for all safety and process measuring instruments.',
    evidenceLock: '[SERTİFİKA_GEREKLİ]: ISO 9001 Madde 7.1.5 Kalibrasyon Sertifikaları'
  },
  {
    clause: '7.5',
    titleTr: 'Dokümante Edilmiş Bilgi ve Dijital İzlenebilirlik / Veri Bütünlüğü',
    titleEn: 'Documented Information, Digital Traceability & Data Integrity',
    is2026NewOrRevised: true,
    isCompliant: (v) => v.iso9001Checklist.hasDigitalTraceabilityMatrix,
    actionTr:
      'Revizyon kontrollü, SHA-256 bütünlük özetli ve rol tabanlı erişim yetkili dijital doküman izlenebilirlik matrisi oluşturun.',
    actionEn:
      'Deploy version-controlled digital documented information with cryptographic integrity hashes and access audit trails.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001:2026 Madde 7.5 Dijital Doküman İzlenebilirlik Matrisi'
  },
  {
    clause: '8.3',
    titleTr: 'Ürün ve Hizmetlerin Tasarım ve Geliştirme Doğrulaması',
    titleEn: 'Design and Development Verification & Validation',
    is2026NewOrRevised: false,
    isCompliant: (v) => v.iso9001Checklist.hasDesignVerificationPlan,
    actionTr:
      'Tasarım girdi/çıktı eşleştirme tablosu, tip test protokolleri ve tasarım doğrulama/geçerli kılma raporlarını tamamlayın.',
    actionEn:
      'Complete design input-output traceability matrix, type-test protocols, and design verification/validation sign-off records.',
    evidenceLock: '[TEST_RAPORU_GEREKLİ]: ISO 9001 Madde 8.3 Tasarım Doğrulama ve Geçerli Kılma Planı'
  },
  {
    clause: '8.4',
    titleTr: 'Dışarıdan Tedarik Edilen Proses, Ürün ve Hizmetlerin Kontrolü',
    titleEn: 'Control of Externally Provided Processes, Products and Services',
    is2026NewOrRevised: false,
    isCompliant: (v) => v.iso9001Checklist.hasSupplierEvaluation,
    actionTr:
      'Kritik bileşen tedarikçileri (emniyet rölesi, 316L çelik, radyo modülü) için yıllık performans değerlendirme ve uygunluk sertifikası denetimi yapın.',
    actionEn:
      'Conduct periodic supplier qualification and incoming CoC/mill-certificate verification for safety-critical BOM vendors.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001 Madde 8.4 Onaylı Tedarikçi Değerlendirme Kaydı'
  },
  {
    clause: '8.6',
    titleTr: 'Ürün ve Hizmetlerin Serbest Bırakılması ve Seri/Lot İzlenebilirliği',
    titleEn: 'Release of Products and Services & Serial/Lot Traceability',
    is2026NewOrRevised: false,
    isCompliant: (v) =>
      v.iso9001Checklist.hasDigitalTraceabilityMatrix && v.iso9001Checklist.hasCalibrationRecords,
    actionTr:
      'Sevkiyat öncesi son muayene (FAT), seri numarası eşleştirme ve yetkili kalite sorumlusu onay kaydını zorunlu kılın.',
    actionEn:
      'Enforce final acceptance test (FAT) release checklist linking serial numbers, calibrated test records, and authorized release sign-off.',
    evidenceLock: '[ONAY_GEREKLİ]: ISO 9001 Madde 8.6 Son Kontrol ve Ürün Serbest Bırakma Kaydı'
  },
  {
    clause: '9.2.2',
    titleTr: 'İç Tetkik Programı ve Kalite Hedefleri Ölçümü',
    titleEn: 'Internal Audit Program & Quality Objectives Verification',
    is2026NewOrRevised: false,
    isCompliant: (v) => v.iso9001Checklist.hasInternalAuditSchedule,
    actionTr:
      'Yıllık risk bazlı iç tetkik takvimi, bağımsız tetkikçi atamaları ve ISO 9001:2026 uyumluluk bulgu takip planı hazırlayın.',
    actionEn:
      'Publish annual risk-based internal audit schedule with independent auditors and objective KPI tracking.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001 Madde 9.2.2 Yıllık İç Tetkik Programı'
  },
  {
    clause: '9.3',
    titleTr: 'Yönetimin Gözden Geçirmesi (YGG) — İklim & Kültür Girdileri Dahil',
    titleEn: 'Management Review (YGG) — Including Climate & Quality Culture Inputs',
    is2026NewOrRevised: true,
    isCompliant: (v) => v.iso9001Checklist.hasManagementReviewInputs,
    actionTr:
      'YGG gündemine iklim değişikliği etkileri, kalite kültürü göstergeleri ve kaynak yeterliliği çıktılarını ekleyin.',
    actionEn:
      'Include climate change trends, quality culture metrics, audit outcomes, and resource decisions in Management Review minutes.',
    evidenceLock: '[ONAY_GEREKLİ]: ISO 9001:2026 Madde 9.3 Yönetimin Gözden Geçirmesi (YGG) Tutanağı'
  },
  {
    clause: '10.2',
    titleTr: 'Uygunsuzluk ve Düzeltici Faaliyet (DÖF / CAPA)',
    titleEn: 'Nonconformity and Corrective Action (CAPA)',
    is2026NewOrRevised: false,
    isCompliant: (v) => v.iso9001Checklist.hasNonconformityCapaLog,
    actionTr:
      'Kök neden analizi (5-Neden / Balık Kılçığı), düzeltici faaliyet etkinlik doğrulaması ve tekrar önleme kaydı oluşturun.',
    actionEn:
      'Maintain a closed-loop CAPA log with root-cause analysis (5-Why / Ishikawa) and effectiveness verification.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001 Madde 10.2 Uygunsuzluk ve DÖF (CAPA) Kayıt Defteri'
  },
  {
    clause: '10.3',
    titleTr: 'Sürekli İyileştirme, Veri Analitiği ve Kalite Kültürünün Geliştirilmesi',
    titleEn: 'Continual Improvement, Process Analytics & Quality Culture Evolution',
    is2026NewOrRevised: true,
    isCompliant: (v) =>
      v.iso9001Checklist.hasNonconformityCapaLog &&
      v.iso9001Checklist.hasManagementReviewInputs &&
      v.iso9001Checklist.hasQualityCultureProgram,
    actionTr:
      'İstatistiksel proses kontrol (SPC), DÖF eğilim analizi ve YGG çıktılarını birleştiren sürekli iyileştirme yol haritasını belgeleyin.',
    actionEn:
      'Maintain a continual improvement roadmap integrating SPC/process metrics, CAPA trends, and Management Review outcomes.',
    evidenceLock: '[KANIT_GEREKLİ]: ISO 9001:2026 Madde 10.3 Sürekli İyileştirme Performans Kaydı'
  }
];

/**
 * Evaluates ISO 9001:2026 readiness across core QMS clauses against the product's
 * QMS checklist, producing readiness percentage, gap count, and evidence locks.
 */
export function calculateIso9001Gaps(vector: ProductParameterVector): Iso9001GapResult {
  if (!vector.isoScope) {
    return {
      applicable: false,
      readinessPercent: 100,
      totalClausesEvaluated: 0,
      gapCount: 0,
      transitionDeadline: '2029-09-30',
      clauses: []
    };
  }

  let compliantCount = 0;
  const clauses: Iso9001ClauseGap[] = ISO_9001_2026_CLAUSES.map((def) => {
    const compliant = def.isCompliant(vector);
    if (compliant) {
      compliantCount += 1;
    }

    return {
      clause: def.clause,
      titleTr: def.titleTr,
      titleEn: def.titleEn,
      is2026NewOrRevised: def.is2026NewOrRevised,
      status: compliant ? 'compliant' : 'gap_detected',
      actionTr: compliant
        ? `Madde ${def.clause} kanıtı mevcut; periyodik gözden geçirme kapsamında güncel tutulmalıdır.`
        : def.actionTr,
      actionEn: compliant
        ? `Clause ${def.clause} evidence is present; maintain under periodic QMS review.`
        : def.actionEn,
      requiredEvidenceLock: compliant ? undefined : def.evidenceLock
    };
  });

  const totalClausesEvaluated = clauses.length;
  const gapCount = totalClausesEvaluated - compliantCount;
  const readinessPercent =
    totalClausesEvaluated > 0 ? Math.round((compliantCount / totalClausesEvaluated) * 100) : 100;

  return {
    applicable: true,
    readinessPercent,
    totalClausesEvaluated,
    gapCount,
    transitionDeadline: '2029-09-30',
    clauses
  };
}
