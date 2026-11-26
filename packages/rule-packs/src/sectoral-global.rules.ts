import { ast, type DomainRuleNode } from './types.js';

export const SECTORAL_GLOBAL_RULES: DomainRuleNode<'sectoral_global'>[] = [
  // IATF 16949:2016 (3 rules)
  {
    id: 'SEC-001',
    domain: 'sectoral_global',
    normativeCode: 'IATF 16949:2016',
    clauseCode: 'Cl. 8.3.2 & Cl. 8.5.1.1 (APQP, Control Plan & DFMEA/PFMEA)',
    titleTr: 'IATF 16949 APQP Faz Geçişleri, AIAG-VDA Uyumlu DFMEA/PFMEA ve Üretim Kontrol Planı',
    titleEn: 'IATF 16949 APQP Phase Gates, AIAG-VDA Harmonized DFMEA/PFMEA & Production Control Plan',
    structuralHeadingTr: 'Özel Karakteristikler (SC/CC) Eşlemesi, Poka-Yoke Hata Önleme ve Güvenli Başlatma Planı',
    structuralHeadingEn: 'Special Characteristics (SC/CC) Matrix, Mistake-Proofing (Poka-Yoke) & Safe Launch Control Plan',
    requiredInputParams: ['automotiveIatfScope'],
    mathThresholdSummary: 'automotiveIatfScope == true',
    predicate: ast.eq('automotiveIatfScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'AIAG-VDA 7-Adımlı DFMEA/PFMEA dosyası, Özel Karakteristikler matrisi ve imzalı Üretim Kontrol Planı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach AIAG-VDA 7-step DFMEA/PFMEA package, Special Characteristics mapping, and Production Control Plan.',
    severity: 'critical'
  },
  {
    id: 'SEC-002',
    domain: 'sectoral_global',
    normativeCode: 'IATF 16949:2016 & AIAG Core Tools',
    clauseCode: 'Cl. 7.1.5.1.1 (MSA) & Cl. 8.3.4.4 (PPAP Level 3)',
    titleTr: 'IATF 16949 PPAP Seviye 3 Onay Paketi, MSA Gage R&R (%10 Sınırı) ve SPC Süreç Yeterliliği (Cpk ≥ 1.33/1.67)',
    titleEn: 'IATF 16949 PPAP Level 3 Submission, MSA Gage R&R (<10%) & Initial SPC Capability (Cpk/Ppk)',
    structuralHeadingTr: 'Parça Sunum Garanti Belgesi (PSW), Boyutsal Sonuçlar ve IMDS Malzeme Bildirimi',
    structuralHeadingEn: 'Part Submission Warrant (PSW), Full Dimensional Results, IMDS ID & SPC Ppk/Cpk Proof',
    requiredInputParams: ['automotiveIatfScope'],
    mathThresholdSummary: 'automotiveIatfScope == true (Gage R&R <= 10%, Ppk >= 1.67, Cpk >= 1.33)',
    predicate: ast.eq('automotiveIatfScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Onaylı PPAP PSW dosyası, %10 altı Gage R&R ölçüm sistemi analizi ve Cpk/Ppk istatistiksel yeterlilik raporları yüklenmelidir.',
    evidenceLockPromptEn:
      'Provide PPAP Level 3 PSW, MSA Gage R&R report (%GRR <= 10%), and SPC process capability studies (Cpk/Ppk).',
    severity: 'critical'
  },
  {
    id: 'SEC-003',
    domain: 'sectoral_global',
    normativeCode: 'IATF 16949:2016 & OEM CSRs',
    clauseCode: 'Cl. 4.4.1.2 (Product Safety) & Cl. 10.2.3 (8D / NTF)',
    titleTr: 'IATF 16949 Ürün Güvenliği Süreci, Müşteriye Özel Gerekler (CSR) ve 8D Kök Neden Çözümü',
    titleEn: 'IATF 16949 Cl. 4.4.1.2 Product Safety Management, OEM Customer Specifics (CSRs) & 8D Problem Solving',
    structuralHeadingTr: 'Tedarik Zinciri Esnekliği, Garanti/NTF (Hata Bulunamadı) Analizi ve 2. Taraf Laboratuvar Kapsamı',
    structuralHeadingEn: 'Tier-2 Supplier Development, Warranty/NTF Analysis & Internal Lab Scope (ISO/IEC 17025 ref)',
    requiredInputParams: ['automotiveIatfScope'],
    mathThresholdSummary: 'automotiveIatfScope == true',
    predicate: ast.eq('automotiveIatfScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'OEM Müşteri Özel İstekleri (CSR) uyum matrisi, Ürün Güvenliği sorumlusu ataması ve dahili laboratuvar kapsamı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve OEM Customer-Specific Requirements (CSR) compliance matrix, Product Safety role charter, and lab scope.',
    severity: 'major'
  },

  // AS9100D / EN 9100:2018 (3 rules)
  {
    id: 'SEC-004',
    domain: 'sectoral_global',
    normativeCode: 'AS9100D / EN 9100:2018',
    clauseCode: 'Cl. 8.1.4 (Counterfeit Parts) & Cl. 8.5.1 (FOD)',
    titleTr: 'AS9100D Madde 8.1.4 Sahte Parça Önleme Programı ve Yabancı Madde Hasarı (FOD) Kontrolü',
    titleEn: 'AS9100D Cl. 8.1.4 Counterfeit Parts Prevention & Cl. 8.5.1 Foreign Object Debris (FOD) Control',
    structuralHeadingTr: 'OCM/Yetkili Distribütör İzlenebilirlik Zinciri, Şüpheli Parça Karantinası ve FOD Alan Denetimi',
    structuralHeadingEn: 'OCM/Authorized Distributor Chain Verification, Suspect Quarantine & Tool-Control FOD Program',
    requiredInputParams: ['aerospaceAs9100Scope'],
    mathThresholdSummary: 'aerospaceAs9100Scope == true',
    predicate: ast.eq('aerospaceAs9100Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Sahte parça risk analiz matrisi, OCM CoC lot izlenebilirlik kayıtları ve FOD takım/bölge kontrol protokolü eklenmelidir.',
    evidenceLockPromptEn:
      'Attach AS9100D Cl. 8.1.4 Counterfeit Parts Prevention Plan, OCM CoC traceability records, and FOD control checklist.',
    severity: 'critical'
  },
  {
    id: 'SEC-005',
    domain: 'sectoral_global',
    normativeCode: 'AS9100D & AS9102 Rev C (FAI)',
    clauseCode: 'Cl. 8.5.1.3 & AS9102 Form 1–3',
    titleTr: 'AS9102 Rev C İlk Ürün Muayenesi (FAI Form 1/2/3), Kritik Unsurlar (KCs) ve Konfigürasyon Yönetimi',
    titleEn: 'AS9102 Rev C First Article Inspection (FAI Forms 1–3), Key Characteristics & Configuration Control',
    structuralHeadingTr: 'Balonlu Teknik Resim, Özel Proses (NADCAP) Doğrulaması ve Kalıcı Konfigürasyon Dondurma',
    structuralHeadingEn: 'Ballooned Engineering Drawing FAIR, Special Process (NADCAP) Sign-off & Configuration Baseline',
    requiredInputParams: ['aerospaceAs9100Scope'],
    mathThresholdSummary: 'aerospaceAs9100Scope == true',
    predicate: ast.eq('aerospaceAs9100Scope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'AS9102 Form 1, Form 2 (Malzeme/NADCAP Özel Proses) ve Form 3 (Tam Boyutsal Karakteristikler) imzalı FAI paketi yüklenmelidir.',
    evidenceLockPromptEn:
      'Provide signed AS9102 Rev C First Article Inspection Report (Forms 1, 2, 3) with ballooned drawing references.',
    severity: 'critical'
  },
  {
    id: 'SEC-006',
    domain: 'sectoral_global',
    normativeCode: 'AS9100D / EN 9100:2018',
    clauseCode: 'Cl. 8.1.1 (Operational Risk) & PEAR / OASIS Readiness',
    titleTr: 'AS9100D Madde 8.1.1 Havacılık Operasyonel Risk Yönetimi ve Kritik Proses Süreç Etkinlik Raporu (PEAR)',
    titleEn: 'AS9100D Cl. 8.1.1 Operational Risk Management, Airworthiness Product Safety & OASIS PEAR Readiness',
    structuralHeadingTr: 'Uçuşa Elverişlilik Etki Analizi, Personel Farkındalık/Etik Uyumu ve Müşteri Bildirim Kanalları',
    structuralHeadingEn: 'Airworthiness Escape Risk Mitigation, Human Factors Training & IAQG OASIS PEAR KPI Tracking',
    requiredInputParams: ['aerospaceAs9100Scope'],
    mathThresholdSummary: 'aerospaceAs9100Scope == true (Strict OTD & Quality Escapes KPI tracking)',
    predicate: ast.eq('aerospaceAs9100Scope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Operasyonel risk kayıt defteri, ürün güvenliği farkındalık kayıtları ve OASIS süreç etkinlik göstergeleri onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve AS9100D operational risk register, product safety ethics/awareness logs, and PEAR effectiveness KPIs.',
    severity: 'major'
  },

  // REACH (EC) 1907/2006 & KKDİK (3 rules)
  {
    id: 'SEC-007',
    domain: 'sectoral_global',
    normativeCode: 'REACH (EC) 1907/2006 & KKDİK (TC)',
    clauseCode: 'REACH Art. 33 & EU Waste Framework Directive Art. 9 (SCIP)',
    titleTr: 'REACH Madde 33 & ECHA SCIP Bildirimi: Eşya İçi >%0.1 (w/w) SVHC Aday Listesi Beyanı',
    titleEn: 'REACH Art. 33 & ECHA SCIP Notification: Candidate List SVHC >0.1% w/w Article Declaration',
    structuralHeadingTr: 'Malzeme Ağacı (BOM) Parça Düzeyinde Ağırlıkça %0.1 Eşik Hesaplaması ve Güvenli Kullanım Talimatı',
    structuralHeadingEn: 'Component-Level >0.1% w/w SVHC Calculation, Safe-Use Information & SCIP Dossier ID',
    requiredInputParams: ['chemicalReachKkdiskScope'],
    mathThresholdSummary: 'chemicalReachKkdiskScope == true (SVHC threshold > 0.1% weight by weight)',
    predicate: ast.eq('chemicalReachKkdiskScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ECHA SCIP dosya numarası veya tüm BOM alt bileşenlerinde >%0.1 w/w SVHC bulunmadığına dair tedarikçi/lab beyanı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach ECHA SCIP notification ID or verified BOM declaration confirming SVHC <= 0.1% w/w across all articles.',
    severity: 'critical'
  },
  {
    id: 'SEC-008',
    domain: 'sectoral_global',
    normativeCode: 'REACH Annex XVII & TR KKDİK Ek-17',
    clauseCode: 'Restricted Substances & Heavy Metals / PFAS Screening',
    titleTr: 'REACH Ek XVII / Türkiye KKDİK Kısıtlı Maddeler Taraması ve Akredite Kimyasal Analiz',
    titleEn: 'REACH Annex XVII / TR KKDİK Restricted Substances & Heavy Metal / PAH / Phthalate Screening',
    structuralHeadingTr: 'Kadmiyum, Kurşun, Azoboyalar, Nikel Salınımı, PAH ve Mikroplastik Kısıtlamaları',
    structuralHeadingEn: 'Annex XVII Analytical Screening (Cadmium, Lead, PAH, Phthalates, Nickel Release)',
    requiredInputParams: ['chemicalReachKkdiskScope'],
    mathThresholdSummary: 'chemicalReachKkdiskScope == true',
    predicate: ast.eq('chemicalReachKkdiskScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Yüksek riskli polimer/kaplama/metal bileşenler için REACH Ek XVII / KKDİK Ek-17 kimyasal tarama raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide accredited REACH Annex XVII / TR KKDİK restricted substances screening report for high-risk materials.',
    severity: 'critical'
  },
  {
    id: 'SEC-009',
    domain: 'sectoral_global',
    normativeCode: 'TR KKDİK (30105 Mükerrer) & CLP/SEA',
    clauseCode: 'KKDİK Geçici/Ön Kayıt, KDU Onaylı GBF (SDS) & Tek Temsilci (OR)',
    titleTr: 'Türkiye KKDİK Çevre Bakanlığı KKS Ön/Tam Kaydı, KDU İmzalı GBF ve AB/TR Tek Temsilci (OR) Ataması',
    titleEn: 'Turkey KKDİK Ministry KKS Registration, Certified KDU Safety Data Sheets (SDS) & Only Representative',
    structuralHeadingTr: '≥ 1 Ton/Yıl Madde Tonaj Takibi, 16 Bölümlü GBF ve SEA/CLP Zehir Merkezi (PCN/UFI) Kodu',
    structuralHeadingEn: '>= 1 tpa Tonnage Tracking, KDU-Certified 16-Section SDS & CLP/SEA PCN-UFI Formulation Link',
    requiredInputParams: ['chemicalReachKkdiskScope'],
    mathThresholdSummary: 'chemicalReachKkdiskScope == true (Registration required at >= 1 tonne/year)',
    predicate: ast.eq('chemicalReachKkdiskScope', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'KDU sertifika numaralı Türkçe/İngilizce 16 bölümlü GBF (SDS) ve KKS ön/kesin kayıt alındı belgeleri yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach KDU-certified 16-section Safety Data Sheets (SDS) and REACH/KKDİK tonnage registration confirmation.',
    severity: 'major'
  },

  // US FDA 21 CFR (3 rules)
  {
    id: 'SEC-010',
    domain: 'sectoral_global',
    normativeCode: 'US FDA 21 CFR Part 117 / FSMA (HARPC & FSVP)',
    clauseCode: '21 CFR §117.126 (PCQI) & §1.500 (FSVP)',
    titleTr: 'ABD FDA FSMA Önleyici Kontroller (HARPC / PCQI Onayı) ve Yabancı Tedarikçi Doğrulama (FSVP)',
    titleEn: 'US FDA FSMA Preventive Controls (HARPC Signed by PCQI) & Foreign Supplier Verification (FSVP)',
    structuralHeadingTr: 'Biyoterrorizm / FDA FFR Tesis Kaydı, ABD Temsilcisi (US Agent) ve Tehlike Analizi',
    structuralHeadingEn: 'FDA Facility Registration (FFR), US Agent Designation, PCQI Food Safety Plan & FSVP',
    requiredInputParams: ['usFda21CfrScope'],
    mathThresholdSummary: 'usFda21CfrScope == true (FDA FFR biennial renewal & PCQI sign-off mandatory)',
    predicate: ast.eq('usFda21CfrScope', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Aktif FDA Tesis Kayıt Numarası (FEI/FFR), atanmış US Agent bilgisi ve PCQI imzalı HARPC Gıda Güvenliği Planı yüklenmelidir.',
    evidenceLockPromptEn:
      'Provide active FDA Facility Registration (FFR/FEI), US Agent designation, and PCQI-signed FSMA HARPC plan.',
    severity: 'critical'
  },
  {
    id: 'SEC-011',
    domain: 'sectoral_global',
    normativeCode: 'US FDA 21 CFR Part 11',
    clauseCode: '§11.10 (Audit Trails, Electronic Signatures & CSV)',
    titleTr: 'ABD FDA 21 CFR Part 11 Elektronik Kayıt Bütünlüğü, Değiştirilemez Denetim İzi ve Elektronik İmza',
    titleEn: 'US FDA 21 CFR Part 11 Electronic Records, Computer-Generated Audit Trails & E-Signatures',
    structuralHeadingTr: 'Zaman Damgalı Değiştirilemez Kullanıcı İşlem Logu, Çift Faktörlü Onay ve GAMP 5 CSV Validasyonu',
    structuralHeadingEn: 'Tamper-Evident Time-Stamped Audit Trails, Signature Manifestation & Software CSV Validation',
    requiredInputParams: ['usFda21CfrScope'],
    mathThresholdSummary: 'usFda21CfrScope == true',
    predicate: ast.eq('usFda21CfrScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Part 11 yazılım doğrulama (CSV/IQ-OQ-PQ) raporu, denetim izi ekran/dışa aktarım kanıtı ve e-imza bağlama testi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach 21 CFR Part 11 CSV validation report verifying immutable audit trails and unique e-signature manifestation.',
    severity: 'critical'
  },
  {
    id: 'SEC-012',
    domain: 'sectoral_global',
    normativeCode: 'US FDA 21 CFR Part 820 (QMSR) & Labeling',
    clauseCode: 'QMSR ISO 13485 Alignment & 510(k)/PMA/Food Labeling',
    titleTr: 'ABD FDA 21 CFR Part 820 QMSR Kalite Sistemi Uyumu veya 21 CFR 101 Nutrition/Alerjen Etiketleme Doğrulaması',
    titleEn: 'US FDA 21 CFR Part 820 (QMSR) Quality System Alignment & 21 CFR 101 US Market Labeling Check',
    structuralHeadingTr: 'FDA Uyumlu Etiket Formatı (Susam/Majör 9 Alerjen) ve Şikayet / MDR Geri Bildirim Kaydı',
    structuralHeadingEn: 'US 9-Major Allergen / Nutrition Facts Compliance & FDA Complaint/MDR Reporting SOP',
    requiredInputParams: ['usFda21CfrScope'],
    mathThresholdSummary: 'usFda21CfrScope == true',
    predicate: ast.eq('usFda21CfrScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'ABD etiketleme mevzuatı (9 majör alerjen / UDI GUDID veya 510(k) numarası) uygunluğu düzenleyici temsilci tarafından onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve US FDA market labeling proof (Major 9 Allergens / Nutrition Facts or FDA 510(k)/GUDID UDI alignment).',
    severity: 'major'
  },

  // UKCA Great Britain Market (3 rules)
  {
    id: 'SEC-013',
    domain: 'sectoral_global',
    normativeCode: 'UKCA / UK Statutory Instruments (GB)',
    clauseCode: 'UK Supply of Machinery (Safety) Regs 2008 & UK DoC',
    titleTr: 'Birleşik Krallık UKCA Uygunluk Beyanı (UK DoC): AB Direktifi Yerine Birleşik Krallık SI Yasalarına Atıf',
    titleEn: 'UK Declaration of Conformity (UK DoC) Citing Great Britain Statutory Instruments Instead of EU Law',
    structuralHeadingTr: 'Supply of Machinery (Safety) 2008, Electrical Equipment 2016, EMC 2016 & Radio 2017 SI Eşleşmesi',
    structuralHeadingEn: 'Mandatory UK SI Legislation Mapping (Machinery 2008, Electrical 2016, EMC 2016, Radio 2017)',
    requiredInputParams: ['ukcaMarketScope'],
    mathThresholdSummary: 'ukcaMarketScope == true',
    predicate: ast.eq('ukcaMarketScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'AB direktif numaraları yerine Birleşik Krallık Statutory Instruments (SI) yasalarına atıf yapan taslak UK DoC eklenmelidir.',
    evidenceLockPromptEn:
      'Attach UK Declaration of Conformity referencing Great Britain Statutory Instruments rather than EU directives.',
    severity: 'critical'
  },
  {
    id: 'SEC-014',
    domain: 'sectoral_global',
    normativeCode: 'UKCA / UK Government Designated Standards',
    clauseCode: 'BS Designated Standards & UK Approved Body (AB)',
    titleTr: 'UKCA Atanmış Standartlar (BS / EN) Listesi ve Zorunlu Durumlarda UK Approved Body Onayı',
    titleEn: 'UK Designated Standards Validation & UK Approved Body (CAB) Number Assignment',
    structuralHeadingTr: 'Yüksek Riskli/ATEX/PED Ürünlerde AB Notified Body Yerine UK Approved Body (UKAB) Sertifikasyonu',
    structuralHeadingEn: 'UK Approved Body Conformity Certificate Check & BS Designated Standard Version Verification',
    requiredInputParams: ['ukcaMarketScope'],
    mathThresholdSummary: 'ukcaMarketScope == true',
    predicate: ast.eq('ukcaMarketScope', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Güncel GOV.UK Designated Standards eşleştirmesi ve kapsam dahilindeyse UK Approved Body (UKAB) tip/kalite belgesi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach GOV.UK Designated Standards check and UK Approved Body certificate where third-party assessment applies.',
    severity: 'major'
  },
  {
    id: 'SEC-015',
    domain: 'sectoral_global',
    normativeCode: 'UK Product Safety & UKNI/UKCA Marking',
    clauseCode: 'UK Authorised Representative / Importer Address & CE-Fast-Track Check',
    titleTr: 'Birleşik Krallık İthalatçı/Yetkili Temsilci (UK Address) Etiketlemesi ve 10 Yıllık GB Teknik Dosya Muhafazası',
    titleEn: 'Great Britain Importer / UK Responsible Person Labeling & 10-Year UK Technical File Retention',
    structuralHeadingTr: 'İngiltere/İskoçya/Galler Fiziksel Adresi, Minimum 5 mm UKCA Logosu ve İngilizce Kılavuzlar',
    structuralHeadingEn: 'UK Importer Name & GB Street Address Marking, >= 5 mm UKCA Mark Proportions & English Manuals',
    requiredInputParams: ['ukcaMarketScope'],
    mathThresholdSummary: 'ukcaMarketScope == true (UKCA logo minimum height 5 mm)',
    predicate: ast.eq('ukcaMarketScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Birleşik Krallık ithalatçı/sorumlu kişi GB adres etiketi ve İngilizce kullanıcı dokümantasyonu uygunluğu onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve Great Britain importer/responsible person address marking, UKCA >= 5 mm artwork, and English manuals.',
    severity: 'major'
  }
];
