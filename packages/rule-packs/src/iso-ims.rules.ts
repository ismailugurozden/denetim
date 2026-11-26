import { ast, type DomainRuleNode } from './types.js';

export const ISO_IMS_RULES: DomainRuleNode<'iso_ims'>[] = [
  // ISO 14001:2015+Amd 1:2024 (4 rules)
  {
    id: 'IMS-001',
    domain: 'iso_ims',
    normativeCode: 'ISO 14001:2015+Amd 1:2024',
    clauseCode: 'Cl. 4.1 & Cl. 4.2 (Climate Amendment)',
    titleTr: 'Madde 4.1 & 4.2 Çevre Bağlamı ve İklim Değişikliği İlgililik Analizi',
    titleEn: 'Cl. 4.1 & 4.2 Environmental Context & Climate Change Relevance Determination',
    structuralHeadingTr: 'ÇYS İklim Değişikliği Bağlamı ve İlgili Taraf Beklentileri Kaydı',
    structuralHeadingEn: 'EMS Climate Change Context & Interested Parties Compliance Obligations Register',
    requiredInputParams: ['iso14001Scope'],
    mathThresholdSummary: 'iso14001Scope == true',
    predicate: ast.eq('iso14001Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 14001:2015+Amd 1:2024 uyarınca iklim değişikliğinin ÇYS bağlamına etkisi ve ilgili taraf yasal beklentileri matrisi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EMS organizational context matrix addressing climate change relevance per ISO 14001:2015/Amd 1:2024.',
    severity: 'critical'
  },
  {
    id: 'IMS-002',
    domain: 'iso_ims',
    normativeCode: 'ISO 14001:2015+Amd 1:2024',
    clauseCode: 'Cl. 6.1.2 & Cl. 6.1.3',
    titleTr: 'Madde 6.1.2 Yaşam Döngüsü Bakış Açılı Önemli Çevre Boyutları ve Uygunluk Yükümlülükleri',
    titleEn: 'Cl. 6.1.2 Life-Cycle Environmental Aspects & Legal Compliance Obligations Matrix',
    structuralHeadingTr: 'Çevre Boyut ve Etki Değerlendirme Puanlama Tablosu (Hava/Su/Atık/Toprak)',
    structuralHeadingEn: 'Environmental Aspects & Impacts Lifecycle Scoring Register',
    requiredInputParams: ['iso14001Scope'],
    mathThresholdSummary: 'iso14001Scope == true',
    predicate: ast.eq('iso14001Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Hammadde temininden bertarafa yaşam döngüsü boyut/etki puanlama tablosu ile güncel ÇED/izin/emisyon uygunluk listesi eklenmelidir.',
    evidenceLockPromptEn:
      'Provide lifecycle environmental aspect register and applicable environmental permit compliance obligations matrix.',
    severity: 'critical'
  },
  {
    id: 'IMS-003',
    domain: 'iso_ims',
    normativeCode: 'ISO 14001:2015+Amd 1:2024',
    clauseCode: 'Cl. 8.1 & Cl. 8.2',
    titleTr: 'Madde 8.1 & 8.2 Atık Yönetimi, Kimyasal Sızıntı Kontrolü ve Çevresel Acil Durum Tatbikatları',
    titleEn: 'Cl. 8.1 & 8.2 Operational Waste/Effluent Controls & Environmental Emergency Preparedness',
    structuralHeadingTr: 'Tehlikeli/Tehlikesiz Atık İzlenebilirliği ve Dökülme Müdahale Tatbikat Kayıtları',
    structuralHeadingEn: 'Hazardous Waste Tracking & Environmental Emergency Spill Drill Records',
    requiredInputParams: ['iso14001Scope'],
    mathThresholdSummary: 'iso14001Scope == true',
    predicate: ast.eq('iso14001Scope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Akredite baca gazı/atıksu ölçüm raporu ile yıllık çevresel acil durum (kimyasal dökülme/yangın) tatbikat tutanağı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach accredited emissions/effluent test report and annual environmental spill emergency drill log.',
    severity: 'major'
  },
  {
    id: 'IMS-004',
    domain: 'iso_ims',
    normativeCode: 'ISO 14001:2015+Amd 1:2024',
    clauseCode: 'Cl. 9.1.2 & Cl. 9.3',
    titleTr: 'Madde 9.1.2 Yasal Uygunluk Değerlendirmesi ve ÇYS Yönetimin Gözden Geçirmesi',
    titleEn: 'Cl. 9.1.2 Periodic Evaluation of Legal Compliance & EMS Management Review',
    structuralHeadingTr: 'Çevre Performans Göstergeleri (KPI) ve Yıllık YGG Çıktı Kararları',
    structuralHeadingEn: 'EMS Legal Compliance Evaluation Log & Management Review Minutes',
    requiredInputParams: ['iso14001Scope'],
    mathThresholdSummary: 'iso14001Scope == true',
    predicate: ast.eq('iso14001Scope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Çevre mevzuatı uygunluk değerlendirme kaydı ve çevresel performans hedeflerini içeren YGG kararı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve periodic environmental compliance evaluation and Management Review outputs per ISO 14001 Cl. 9.1.2 & 9.3.',
    severity: 'major'
  },

  // ISO 45001:2018+Amd 1:2024 (4 rules)
  {
    id: 'IMS-005',
    domain: 'iso_ims',
    normativeCode: 'ISO 45001:2018+Amd 1:2024',
    clauseCode: 'Cl. 5.4 (Worker Participation)',
    titleTr: 'Madde 5.4 Çalışanların Danışılması, İSG Temsilcisi Seçimi ve Katılım Kayıtları',
    titleEn: 'Cl. 5.4 Consultation and Participation of Non-Managerial Workers (OH&S)',
    structuralHeadingTr: 'İSG Kurulu Toplantı Tutanakları ve Çalışan Tehlike Bildirim Mekanizması',
    structuralHeadingEn: 'Worker OH&S Representation, Committee Minutes & Stop-Work Authority',
    requiredInputParams: ['iso45001Scope'],
    mathThresholdSummary: 'iso45001Scope == true',
    predicate: ast.eq('iso45001Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Yönetici olmayan çalışanların İSG risk değerlendirmesi, politika ve olay araştırmalarına katılım tutanakları eklenmelidir.',
    evidenceLockPromptEn:
      'Provide documented proof of non-managerial worker consultation and participation in OH&S decisions (ISO 45001 Cl. 5.4).',
    severity: 'critical'
  },
  {
    id: 'IMS-006',
    domain: 'iso_ims',
    normativeCode: 'ISO 45001:2018+Amd 1:2024',
    clauseCode: 'Cl. 6.1.2 (OH&S Hazard Identification)',
    titleTr: 'Madde 6.1.2 İSG Tehlike Tanımlama, Fine-Kinney/L-Matrisi Risk Analizi ve İklim Etkenleri',
    titleEn: 'Cl. 6.1.2 Workplace Hazard Identification, OH&S Risk Assessment & Climate Stress',
    structuralHeadingTr: 'Rutin/Rutin Dışı İşler, Taşeron ve Fiziksel/Kimyasal Risk Değerlendirmesi',
    structuralHeadingEn: 'Routine, Non-Routine & Contractor OH&S Risk Assessment Matrix',
    requiredInputParams: ['iso45001Scope'],
    mathThresholdSummary: 'iso45001Scope == true',
    predicate: ast.eq('iso45001Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Tüm saha prosesleri, bakım-onarım ve yüklenici faaliyetlerini kapsayan imzalı İSG risk değerlendirmesi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach signed workplace OH&S hazard identification & risk assessment matrix covering routine, non-routine, and contractor tasks.',
    severity: 'critical'
  },
  {
    id: 'IMS-007',
    domain: 'iso_ims',
    normativeCode: 'ISO 45001:2018+Amd 1:2024',
    clauseCode: 'Cl. 8.1.2 & Cl. 8.1.3',
    titleTr: 'Madde 8.1.2 Kontrol Hiyerarşisi (LOTO, Mühendislik Kontrolleri, KKD) ve Değişiklik Yönetimi',
    titleEn: 'Cl. 8.1.2 Hierarchy of OH&S Controls (Elimination, Engineering, LOTO, PPE) & MOC',
    structuralHeadingTr: 'Kilitleme-Etiketleme (LOTO) Prosedürü, İş İzinleri ve Ortam Ölçüm Kontrolleri',
    structuralHeadingEn: 'LOTO Isolation Procedures, Permit-to-Work & Hierarchy of Controls Plan',
    requiredInputParams: ['iso45001Scope'],
    mathThresholdSummary: 'iso45001Scope == true',
    predicate: ast.eq('iso45001Scope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Akredite İSG ortam ölçümleri (gürültü/toz/aydınlatma/termal konfor), iş ekipmanı periyodik kontrolleri ve LOTO talimatları eklenmelidir.',
    evidenceLockPromptEn:
      'Provide accredited occupational hygiene measurements, statutory machinery periodic inspection reports, and LOTO isolation instructions.',
    severity: 'major'
  },
  {
    id: 'IMS-008',
    domain: 'iso_ims',
    normativeCode: 'ISO 45001:2018+Amd 1:2024',
    clauseCode: 'Cl. 8.2 & Cl. 10.2',
    titleTr: 'Madde 8.2 & 10.2 İSG Acil Durum Planı, İş Kazası/Ramak Kala Kök Neden Analizi',
    titleEn: 'Cl. 8.2 & 10.2 Emergency Response Readiness & Incident/Near-Miss Root Cause Analysis',
    structuralHeadingTr: 'Yangın/Tahliye/İlk Yardım Tatbikatları ve Ramak Kala Kök Neden Kapatma Defteri',
    structuralHeadingEn: 'Emergency Evacuation Drills & Incident/Near-Miss Root Cause Corrective Log',
    requiredInputParams: ['iso45001Scope'],
    mathThresholdSummary: 'iso45001Scope == true',
    predicate: ast.eq('iso45001Scope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Yıllık tahliye/ilkyardım tatbikat raporları ile ramak kala ve iş kazası kök neden (5-Why/Balık Kılçığı) kayıtları onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve annual OH&S emergency evacuation drill log and incident/near-miss root cause corrective action records.',
    severity: 'major'
  },

  // ISO/IEC 27001:2022 (4 rules)
  {
    id: 'IMS-009',
    domain: 'iso_ims',
    normativeCode: 'ISO/IEC 27001:2022',
    clauseCode: 'Cl. 6.1.2 & Cl. 6.1.3 (SoA)',
    titleTr: 'Madde 6.1.2 & 6.1.3 BGYS Risk Değerlendirmesi ve 93 Ek-A Kontrolleri Uygulanabilirlik Bildirgesi (SoA)',
    titleEn: 'Cl. 6.1.2 & 6.1.3 ISMS Risk Assessment & Statement of Applicability (93 Annex A Controls)',
    structuralHeadingTr: 'Varlık Envanteri, Tehdit-Zafiyet Risk Matrisi ve SoA Matrisi',
    structuralHeadingEn: 'Information Asset Inventory, Risk Treatment Plan & Statement of Applicability (SoA)',
    requiredInputParams: ['iso27001Scope'],
    mathThresholdSummary: 'iso27001Scope == true (Annex A reorganized into 4 themes / 93 controls)',
    predicate: ast.eq('iso27001Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ISO/IEC 27001:2022 uyumlu 4 tema altında 93 Ek-A kontrolünün uygulama/hariç tutma gerekçelerini içeren güncel SoA eklenmelidir.',
    evidenceLockPromptEn:
      'Attach current ISO/IEC 27001:2022 Statement of Applicability (SoA) covering all 93 Annex A controls across 4 themes.',
    severity: 'critical'
  },
  {
    id: 'IMS-010',
    domain: 'iso_ims',
    normativeCode: 'ISO/IEC 27001:2022',
    clauseCode: 'Annex A.8.8 & A.8.24',
    titleTr: 'Ek A.8.8 Teknik Zafiyet Yönetimi (Sızma Testi) ve A.8.24 Kriptografi Politikası',
    titleEn: 'Annex A.8.8 Management of Technical Vulnerabilities & A.8.24 Cryptographic Controls',
    structuralHeadingTr: 'Bağımsız Sızma Testi (Pentest), Yama Yönetimi SLA ve Anahtar Yaşam Döngüsü',
    structuralHeadingEn: 'Penetration Testing Evidence, Patch Management SLA & Key Management Standard',
    requiredInputParams: ['iso27001Scope'],
    mathThresholdSummary: 'iso27001Scope == true',
    predicate: ast.eq('iso27001Scope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Güncel zafiyet tarama / bağımsız sızma testi (pentest) raporu ve kritik bulgu kapatma kanıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach recent vulnerability assessment / independent penetration testing report with remediation closure evidence.',
    severity: 'critical'
  },
  {
    id: 'IMS-011',
    domain: 'iso_ims',
    normativeCode: 'ISO/IEC 27001:2022',
    clauseCode: 'Annex A.5.15, A.5.17 & A.8.15',
    titleTr: 'Ek A.5.15/A.5.17 En Az Yetki (MFA/RBAC) ve A.8.15 Güvenlik Loglama & İzleme',
    titleEn: 'Annex A.5.15/A.5.17 Least-Privilege Access (MFA/RBAC) & A.8.15 Audit Logging',
    structuralHeadingTr: 'Çok Faktörlü Kimlik Doğrulama (MFA), Erişim Gözden Geçirme ve Değiştirilemez Loglama',
    structuralHeadingEn: 'MFA Enforcement, Periodic Access Reviews & Tamper-Evident Security Logging',
    requiredInputParams: ['iso27001Scope'],
    mathThresholdSummary: 'iso27001Scope == true',
    predicate: ast.eq('iso27001Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Ayrıcalıklı hesap MFA doğrulaması, periyodik erişim hakları gözden geçirme tutanağı ve SIEM/log saklama kanıtı eklenmelidir.',
    evidenceLockPromptEn:
      'Provide privileged account MFA enforcement records, periodic user access review sign-off, and SIEM/audit log retention proof.',
    severity: 'major'
  },
  {
    id: 'IMS-012',
    domain: 'iso_ims',
    normativeCode: 'ISO/IEC 27001:2022',
    clauseCode: 'Annex A.5.29 & A.5.30',
    titleTr: 'Ek A.5.29 & A.5.30 İş Sürekliliği için BİT Hazırlığı, Yedekleme ve Olay Müdahale Testi',
    titleEn: 'Annex A.5.29 & A.5.30 ICT Readiness for Business Continuity, Backup Restore & Incident Drills',
    structuralHeadingTr: 'RTO/RPO Hedefleri, Değişmez Yedek Geri Yükleme Testi ve Siber Olay Tatbikatı',
    structuralHeadingEn: 'ICT BCP RTO/RPO Targets, Immutable Backup Restore Test & Incident Response Drill',
    requiredInputParams: ['iso27001Scope'],
    mathThresholdSummary: 'iso27001Scope == true',
    predicate: ast.eq('iso27001Scope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Son 6 ay içinde gerçekleştirilmiş şifreli yedek geri yükleme (restore) doğrulama raporu ve siber olay tatbikat kaydı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach recent backup restoration test report and cybersecurity incident response tabletop/live exercise log.',
    severity: 'major'
  },

  // ISO 13485:2016 (2 rules)
  {
    id: 'IMS-013',
    domain: 'iso_ims',
    normativeCode: 'ISO 13485:2016',
    clauseCode: 'Cl. 4.2.3 & Cl. 4.2.4',
    titleTr: 'Madde 4.2.3 Tıbbi Cihaz Dosyası (MDF) ve Elektronik Kayıt Doğrulaması',
    titleEn: 'Cl. 4.2.3 Medical Device File (MDF) & Regulatory Document Control',
    structuralHeadingTr: 'Her Tıbbi Cihaz Ailesi İçin MDF Klasörleme, Etiketleme ve İzlenebilirlik Arşivi',
    structuralHeadingEn: 'Per-Device Medical Device File (MDF) Index, Labeling & Master Specification Control',
    requiredInputParams: ['iso13485Scope'],
    mathThresholdSummary: 'iso13485Scope == true',
    predicate: ast.eq('iso13485Scope', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Her tıbbi cihaz modeli için eksiksiz Medical Device File (MDF) dizini ve yürürlükteki tıbbi cihaz KYS sertifikasyon kanıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach complete Medical Device File (MDF) index and ISO 13485:2016 quality system documentation per product family.',
    severity: 'critical'
  },
  {
    id: 'IMS-014',
    domain: 'iso_ims',
    normativeCode: 'ISO 13485:2016',
    clauseCode: 'Cl. 7.3 & Cl. 7.5.6',
    titleTr: 'Madde 7.3 Tasarım Geçmişi Dosyası (DHF) ve Cl. 7.5.6 Proses/Yazılım Validasyonu (IQ/OQ/PQ)',
    titleEn: 'Cl. 7.3 Design History File (DHF) & Cl. 7.5.6 Process / CSV Software Validation',
    structuralHeadingTr: 'QMS Yazılım Validasyonu (Cl. 4.1.6), Sterilizasyon/Proses Doğrulama Protokolleri',
    structuralHeadingEn: 'Design Verification/Validation Transfer, Special Process IQ/OQ/PQ & QMS Software Validation',
    requiredInputParams: ['iso13485Scope'],
    mathThresholdSummary: 'iso13485Scope == true',
    predicate: ast.eq('iso13485Scope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Özel prosesler (sterilizasyon/kaynak/kalıplama) için IQ/OQ/PQ validasyon raporları ile Cl. 4.1.6 yazılım doğrulama kanıtı eklenmelidir.',
    evidenceLockPromptEn:
      'Provide IQ/OQ/PQ process validation reports and ISO 13485 Cl. 4.1.6 QMS software validation protocol & summary report.',
    severity: 'critical'
  },

  // ISO 50001:2018 (2 rules)
  {
    id: 'IMS-015',
    domain: 'iso_ims',
    normativeCode: 'ISO 50001:2018',
    clauseCode: 'Cl. 6.3, Cl. 6.4 & Cl. 6.5',
    titleTr: 'Madde 6.3–6.5 Enerji Gözden Geçirmesi, SEU Belirleme, EnPI ve Enerji Referans Çizgisi (EnB)',
    titleEn: 'Cl. 6.3–6.5 Energy Review, Significant Energy Uses (SEUs), EnPIs & Energy Baseline (EnB)',
    structuralHeadingTr: 'Önemli Enerji Kullanımları (SEU) ve Normalleştirilmiş Enerji Performans Göstergeleri',
    structuralHeadingEn: 'Significant Energy Uses (SEUs), Regression-Normalized EnPIs & Energy Baseline (EnB)',
    requiredInputParams: ['iso50001Scope'],
    mathThresholdSummary: 'iso50001Scope == true',
    predicate: ast.eq('iso50001Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Önemli Enerji Kullanımları (SEU) enerji etüdü, baz yıl EnB hesaplaması ve EnPI performans metrikleri sisteme yüklenmelidir.',
    evidenceLockPromptEn:
      'Provide Significant Energy Uses (SEU) audit, Energy Baseline (EnB) normalization variables, and EnPI tracking calculations.',
    severity: 'major'
  },
  {
    id: 'IMS-016',
    domain: 'iso_ims',
    normativeCode: 'ISO 50001:2018',
    clauseCode: 'Cl. 6.6 & Cl. 8.3',
    titleTr: 'Madde 6.6 Enerji Veri Toplama Planı ve Cl. 8.3 Yaşam Boyu Enerji Verimli Satınalma',
    titleEn: 'Cl. 6.6 Energy Data Collection Plan & Cl. 8.3 Energy-Efficient Equipment Procurement',
    structuralHeadingTr: 'Alt-Sayaç Kalibrasyonu ve IE4/Motor/Kompresör Yaşam Boyu Enerji Değerlendirmesi',
    structuralHeadingEn: 'Sub-Metering Verification Plan & Life-Cycle Energy Efficiency Procurement Criteria',
    requiredInputParams: ['iso50001Scope'],
    mathThresholdSummary: 'iso50001Scope == true',
    predicate: ast.eq('iso50001Scope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Sayaç kalibrasyon doğrulama planı ve yeni ekipman satınalmalarında enerji verimliliği değerlendirme şartnamesi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve sub-metering verification schedule and lifecycle energy performance procurement evaluation procedure.',
    severity: 'major'
  }
];
