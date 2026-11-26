import { ast, type DomainRuleNode } from './types.js';

export const GFSI_FOOD_RULES: DomainRuleNode<'gfsi_food'>[] = [
  // FSSC 22000 v6 (3 rules)
  {
    id: 'GFSI-001',
    domain: 'gfsi_food',
    normativeCode: 'FSSC 22000 Version 6.0',
    clauseCode: 'Part 2 §2.5.1–§2.5.4 (Fraud & Defense)',
    titleTr: 'FSSC 22000 v6 Gıda Savunması (TACCP) ve Gıda Sahteciliği / Taklit-Tağşiş Önleme (VACCP)',
    titleEn: 'FSSC 22000 v6 Food Defense (TACCP) & Food Fraud Mitigation Plan (VACCP)',
    structuralHeadingTr: 'Tesis Güvenlik Kısıtlamaları ve Tedarik Zinciri Ekonomik Tağşiş Zafiyet Puanlaması',
    structuralHeadingEn: 'Facility Threat Vulnerability Matrix & Raw Material Fraud Mitigation Controls',
    requiredInputParams: ['fssc22000Scope'],
    mathThresholdSummary: 'fssc22000Scope == true',
    predicate: ast.eq('fssc22000Scope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Yıllık gözden geçirilmiş TACCP gıda savunma tatbikatı ve hammadde bazlı VACCP taklit/tağşiş azaltım planı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach reviewed FSSC 22000 v6 Food Defense (TACCP) and Food Fraud Vulnerability Assessment (VACCP) plans.',
    severity: 'critical'
  },
  {
    id: 'GFSI-002',
    domain: 'gfsi_food',
    normativeCode: 'FSSC 22000 Version 6.0',
    clauseCode: 'Part 2 §2.5.6, §2.5.8 & §2.5.15',
    titleTr: 'FSSC 22000 v6 Alerjen Yönetimi, Gıda Güvenliği ve Kalite Kültürü ve Ekipman Yönetimi',
    titleEn: 'FSSC 22000 v6 Allergen Control, Food Safety & Quality Culture and Equipment Design Specs',
    structuralHeadingTr: 'Çapraz Bulaşma Doğrulaması, Kültür Anketi KPI ve Yeni Ekipman Hijyen Şartnamesi',
    structuralHeadingEn: 'Allergen Swab Validation, Culture Maturity Action Plan & Hygienic Equipment Purchasing Specs',
    requiredInputParams: ['fssc22000Scope'],
    mathThresholdSummary: 'fssc22000Scope == true',
    predicate: ast.eq('fssc22000Scope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Alerjen temizlik validasyon (ELISA/swab) raporları ve FSSC v6 §2.5.8 Kalite Kültürü iyileştirme aksiyon planı yüklenmelidir.',
    evidenceLockPromptEn:
      'Provide validated allergen changeover swab/ELISA test results and FSSC v6 §2.5.8 Food Safety Culture action plan.',
    severity: 'critical'
  },
  {
    id: 'GFSI-003',
    domain: 'gfsi_food',
    normativeCode: 'FSSC 22000 Version 6.0',
    clauseCode: 'Part 2 §2.5.16 (Food Loss & Waste) & ISO/TS 22002-1',
    titleTr: 'FSSC 22000 v6 Gıda Kaybı ve İsraf Azaltım Stratejisi ile Çevre İzleme Programı',
    titleEn: 'FSSC 22000 v6 Food Loss & Waste Strategy & Pathogen Environmental Monitoring Program',
    structuralHeadingTr: 'Listeria/Salmonella Çevresel Sürüntü Planı ve Gıda İsrafı Ölçüm Hedefleri',
    structuralHeadingEn: 'Zone 1–4 Environmental Pathogen Monitoring Schedule & Food Loss Reduction KPIs',
    requiredInputParams: ['fssc22000Scope'],
    mathThresholdSummary: 'fssc22000Scope == true',
    predicate: ast.eq('fssc22000Scope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Çevre mikrobiyolojik izleme haritası ve FSSC v6 zorunlu gıda kaybı/israfı politikası üst yönetimce onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve risk-based Environmental Monitoring Program and mandatory FSSC v6 Food Loss & Waste reduction policy.',
    severity: 'major'
  },

  // BRCGS Food Safety Issue 9 (3 rules)
  {
    id: 'GFSI-004',
    domain: 'gfsi_food',
    normativeCode: 'BRCGS Global Standard Food Safety Issue 9',
    clauseCode: '§1.1.2 & §2 (Food Safety Culture + Senior Mgmt)',
    titleTr: 'BRCGS Issue 9 Gıda Güvenliği Kültürü Planı (§1.1.2) ve Codex HACCP Entegrasyonu (§2)',
    titleEn: 'BRCGS Issue 9 Food Safety Culture Action Plan (§1.1.2) & Codex Alimentarius HACCP (§2)',
    structuralHeadingTr: 'Üst Yönetim Taahhüdü, Açık İletişim/Bildirim Kültürü ve Doğrulanmış Akış Şemaları',
    structuralHeadingEn: 'Senior Management Culture Metrics, Whistleblowing Mechanism & Verified Process Flow Diagrams',
    requiredInputParams: ['brcgsScope'],
    mathThresholdSummary: 'brcgsScope == true (Requires unannounced 1-in-3 audit readiness)',
    predicate: ast.eq('brcgsScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'BRCGS §1.1.2 Gıda Güvenliği ve Kalite Kültürü planı ile yerinde doğrulanmış akış şemaları ve HACCP çalışması eklenmelidir.',
    evidenceLockPromptEn:
      'Attach BRCGS Issue 9 §1.1.2 Food Safety Culture plan and floor-verified Codex HACCP study.',
    severity: 'critical'
  },
  {
    id: 'GFSI-005',
    domain: 'gfsi_food',
    normativeCode: 'BRCGS Global Standard Food Safety Issue 9',
    clauseCode: '§3.5 & §3.9 (Supplier Approval & Mock Recall)',
    titleTr: 'BRCGS Issue 9 Risk Bazlı Tedarikçi Onayı ve ≤ 4 Saat İleri/Geri Geri Çağırma Tatbikatı',
    titleEn: 'BRCGS Issue 9 Supplier Risk Approval & 4-Hour Forward/Backward Traceability Mock Recall',
    structuralHeadingTr: 'Kütle Denkliği (Mass Balance) Doğrulaması ve Birincil Ambalaj İzlenebilirliği',
    structuralHeadingEn: 'Mass Balance Reconciliation Audit (<4h) & Primary Packaging Supplier GFSI Verification',
    requiredInputParams: ['brcgsScope'],
    mathThresholdSummary: 'brcgsScope == true (Mass balance reconciliation within 4 hours)',
    predicate: ast.eq('brcgsScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      '4 saat sınırında tamamlanmış dikey izlenebilirlik & kütle denkliği (mass balance) geri çağırma tatbikat raporu yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach completed <4h mock recall traceability and mass-balance reconciliation verification report.',
    severity: 'critical'
  },
  {
    id: 'GFSI-006',
    domain: 'gfsi_food',
    normativeCode: 'BRCGS Global Standard Food Safety Issue 9',
    clauseCode: '§4.9, §4.10 & §4.11 (Foreign Body & CIP)',
    titleTr: 'BRCGS Issue 9 Cam/Sert Plastik/Bıçak Kontrolü, Metal/X-Ray Dedektör Validasyonu ve Hijyen Bölgeleme',
    titleEn: 'BRCGS Issue 9 Glass/Brittle Plastic Register, Foreign-Body Detection (Metal/X-Ray) & Zoning',
    structuralHeadingTr: 'Test Çubuğu Doğrulama (Fe/Non-Fe/SS) Aralığı, Yüksek Risk/Yüksek Bakım Bariyerleri',
    structuralHeadingEn: 'Foreign-Body Detector Reject Mechanism Verification & High-Risk / High-Care Barrier Controls',
    requiredInputParams: ['brcgsScope'],
    mathThresholdSummary: 'brcgsScope == true',
    predicate: ast.eq('brcgsScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Metal/X-Ray dedektörü duyarlılık + pnömatik ret doğrulama kayıtları ve cam/sert plastik kontrol listesi eklenmelidir.',
    evidenceLockPromptEn:
      'Provide Metal/X-Ray sensitivity & fail-safe reject verification logs plus signed glass/brittle plastic register.',
    severity: 'major'
  },

  // IFS Food v8 (3 rules)
  {
    id: 'GFSI-007',
    domain: 'gfsi_food',
    normativeCode: 'IFS Food Version 8',
    clauseCode: 'KO #1–KO #5 (Governance, HACCP, Hygiene, Specs, Traceability)',
    titleTr: 'IFS Food v8 Knock-Out (KO) Maddeleri: Yönetim Gözden Geçirmesi, HACCP Kontrolü ve İzlenebilirlik',
    titleEn: 'IFS Food v8 Knock-Out (KO) Requirements Audit & D-Score Prevention Controls',
    structuralHeadingTr: 'KO Puan Sıfırlama Riskine Karşı Günlük CCP İzleme, Personel Hijyeni ve Müşteri Şartnamesi Uyumu',
    structuralHeadingEn: 'Zero-Tolerance Knock-Out Verification for Governance, CCP Monitoring & Customer Specs',
    requiredInputParams: ['ifsFoodScope'],
    mathThresholdSummary: 'ifsFoodScope == true (10 Knock-Out rules; any KO scored D causes certification failure)',
    predicate: ast.eq('ifsFoodScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'IFS Food v8 kapsamındaki tüm Knock-Out (KO) maddeleri için ön denetim uyum kanıtları ve imzalı reçete/şartname kontrolü eklenmelidir.',
    evidenceLockPromptEn:
      'Attach pre-audit readiness evidence covering every IFS Food v8 Knock-Out (KO) clause and signed recipe compliance.',
    severity: 'critical'
  },
  {
    id: 'GFSI-008',
    domain: 'gfsi_food',
    normativeCode: 'IFS Food Version 8',
    clauseCode: '§4.14 & §5.8 (Foreign Material + Quantity/Weight Control)',
    titleTr: 'IFS Food v8 Yabancı Madde Önleme, Net Ağırlık Kontrolü (e-İşareti) ve Etiket Doğrulama',
    titleEn: 'IFS Food v8 Foreign Material Mitigation, Net Weight/Volume Verification & Online Label Check',
    structuralHeadingTr: 'Birim Tartım (Checkweigher) Kalibrasyonu, Hat Başlangıcı/Geçiş Etiket Doğrulaması',
    structuralHeadingEn: 'Checkweigher Statistical Weight Control & Line Changeover Barcode/Allergen Verification',
    requiredInputParams: ['ifsFoodScope'],
    mathThresholdSummary: 'ifsFoodScope == true',
    predicate: ast.eq('ifsFoodScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Terazi/checkweigher kalibrasyon belgeleri ile hat geçişi etiket & barkod okuyucu doğrulama test kayıtları yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach checkweigher legal metrology calibration certificates and line-clearance/label scanner verification logs.',
    severity: 'major'
  },
  {
    id: 'GFSI-009',
    domain: 'gfsi_food',
    normativeCode: 'IFS Food Version 8',
    clauseCode: 'KO #8–KO #10 (Internal Audits, Recalls & CAPA)',
    titleTr: 'IFS Food v8 İç Tetkik Programı (KO #8), Geri Çekme Prosedürü (KO #9) ve Düzeltici Faaliyetler (KO #10)',
    titleEn: 'IFS Food v8 Annual Internal Audit (KO #8), Withdrawal/Recall (KO #9) & Corrective Actions (KO #10)',
    structuralHeadingTr: 'Tam Kapsamlı 12 Aylık İç Denetim ve B-Puanı Sapma Kapatma Takibi',
    structuralHeadingEn: '12-Month Full-Scope Internal Audit Evidence & Rapid CAPA Effectiveness Verification',
    requiredInputParams: ['ifsFoodScope'],
    mathThresholdSummary: 'ifsFoodScope == true',
    predicate: ast.eq('ifsFoodScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'IFS Food v8 iç denetim raporu, ürün geri çekme tatbikatı ve kök neden CAPA etkinlik doğrulaması onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve annual IFS Food v8 internal audit summary, recall drill record, and CAPA effectiveness verification.',
    severity: 'critical'
  },

  // SQF Edition 10 (Transition 2027-01-02 from Ed. 9) & GLOBALG.A.P. IFA v6 (3 rules)
  {
    id: 'GFSI-010',
    domain: 'gfsi_food',
    normativeCode: 'SQF Code Edition 10',
    clauseCode: 'System Element §2.1 & §2.4 (SQF Practitioner & Food Safety Plan · Ed. 10)',
    titleTr: 'SQF Ed. 10 (Ed. 9 Geçişi) Yetkili SQF Practitioner Ataması ve Risk Bazlı Ön Koşul / HACCP Validasyonu',
    titleEn: 'SQF Edition 10 Designated SQF Practitioner & Validated HACCP Food Safety/Quality Plan',
    structuralHeadingTr: '2 Ocak 2027 Zorunlu Denetim Geçişi · Yetkinlik Belgeli SQF Uzmanı ve HACCP Validasyonu',
    structuralHeadingEn: 'SQF Code Edition 10 Mandatory Audits (2027-01-02) · Certified Practitioner & Validated Limits',
    requiredInputParams: ['sqfGlobalGapScope'],
    mathThresholdSummary: 'sqfGlobalGapScope == true (SQF Ed. 10 mandatory audit cutover: 2027-01-02)',
    predicate: ast.eq('sqfGlobalGapScope', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Yetkili SQF Practitioner eğitim/sertifika belgesi ve SQF Edition 10 (2 Ocak 2027 geçişi) uyarınca valide edilmiş HACCP/Kalite planı yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach SQF Practitioner training certificate and scientifically validated SQF Food Safety/Quality Plan aligned with SQF Code Edition 10.',
    severity: 'critical'
  },
  {
    id: 'GFSI-011',
    domain: 'gfsi_food',
    normativeCode: 'GLOBALG.A.P. IFA v6 (Smart / GFS)',
    clauseCode: 'FV / Principles & Criteria (MRL & Plant Protection)',
    titleTr: 'GLOBALG.A.P. IFA v6 Zirai İlaç Kalıntı (MRL) Kontrolü, Gübreleme ve Sulama Suyu Güvenliği',
    titleEn: 'GLOBALG.A.P. IFA v6 Pesticide MRL Compliance, Integrated Pest Management (IPM) & Water Safety',
    structuralHeadingTr: 'Akredite Çoklu Kalıntı (Multi-Residue) Analizleri ve Hasat Öncesi Bekleme (PHI) Kaydı',
    structuralHeadingEn: 'Accredited Pesticide MRL Multi-Residue Reports, PHI Logs & Irrigation Microbiological Testing',
    requiredInputParams: ['sqfGlobalGapScope'],
    mathThresholdSummary: 'sqfGlobalGapScope == true',
    predicate: ast.eq('sqfGlobalGapScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Akredite tarımsal ürün MRL kalıntı analiz raporu ve sulama/yıkama suyu mikrobiyolojik uygunluk testi eklenmelidir.',
    evidenceLockPromptEn:
      'Provide accredited MRL multi-residue pesticide lab report and agricultural irrigation/wash water test results.',
    severity: 'critical'
  },
  {
    id: 'GFSI-012',
    domain: 'gfsi_food',
    normativeCode: 'GLOBALG.A.P. IFA v6 & GRASP',
    clauseCode: 'Biodiversity, Sustainability & Traceability',
    titleTr: 'GLOBALG.A.P. IFA v6 GGN İzlenebilirlik Etiketlemesi, Toprak/Biyoçeşitlilik Planı ve Sosyal Uyum',
    titleEn: 'GLOBALG.A.P. IFA v6 GGN Batch Traceability, Biodiversity Plan & Worker Welfare Compliance',
    structuralHeadingTr: 'Hasat Parsel Kodu / GGN Numarası ve Sürekli İyileştirme Çiftlik Planı',
    structuralHeadingEn: 'Lot/GGN Segregation Traceability & IFA v6 Farm Sustainability Continuous Improvement Log',
    requiredInputParams: ['sqfGlobalGapScope'],
    mathThresholdSummary: 'sqfGlobalGapScope == true',
    predicate: ast.eq('sqfGlobalGapScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'GGN izlenebilirlik ayrıştırma kaydı, biyoçeşitlilik yönetim planı ve çalışan sağlığı/hijyen doğrulama kanıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach GGN segregation traceability records, biodiversity plan, and farm worker health/safety compliance proof.',
    severity: 'major'
  },

  // Helal (OIC/SMIIC 1:2019) & Kosher (3 rules)
  {
    id: 'GFSI-013',
    domain: 'gfsi_food',
    normativeCode: 'OIC/SMIIC 1:2019 & Kosher Supervision',
    clauseCode: 'Cl. 5 & Cl. 6 (Dedicated Lines / Cross-Contamination Firewall)',
    titleTr: 'Helal (OIC/SMIIC 1) ve Kosher Hat İzolasyonu, Haram/Non-Kosher Çapraz Bulaşma Sıfırlama Bariyeri',
    titleEn: 'Halal (OIC/SMIIC 1:2019) & Kosher Line Segregation, Dedicated Utensils & Ritual Cleaning',
    structuralHeadingTr: 'Alkol, Domuz Türevi ve Et-Süt Ayrımı için Fiziksel Hat Bariyerleri ve Kasherization',
    structuralHeadingEn: 'Zero Cross-Contamination Segregation Controls, Dedicated Storage & Ritual CIP Validation',
    requiredInputParams: ['halalKosherScope'],
    mathThresholdSummary: 'halalKosherScope == true',
    predicate: ast.eq('halalKosherScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Helal / Kosher üretim hatlarının fiziksel izolasyon şeması, CIP arındırma (ritual wash) ve kesim/hayvansal kaynak belgeleri eklenmelidir.',
    evidenceLockPromptEn:
      'Attach physical line segregation maps, validated ritual CIP/clean-down procedures, and slaughter/animal-origin traceability.',
    severity: 'critical'
  },
  {
    id: 'GFSI-014',
    domain: 'gfsi_food',
    normativeCode: 'OIC/SMIIC 1:2019 & Kosher Ingredient Verification',
    clauseCode: 'Cl. 7 & Cl. 8 (Additives, Enzymes, Alcohol & Processing Aids)',
    titleTr: 'Helal & Kosher Girdi/Katkı Maddesi (Jelatin, Enzim, Emülgatör, Çözücü Alkol) Sertifika Taraması',
    titleEn: 'Halal & Kosher Ingredient/Additive Screening (Enzymes, Gelatin, Emulsifiers, Carrier Solvents)',
    structuralHeadingTr: 'E-Kodlu Katkılar ve Yağlayıcıların (H1 Gıda Sınıfı) Yetkili Kuruluş Sertifikasyonu',
    structuralHeadingEn: 'Approved Raw Material & Food-Grade H1 Lubricant Halal/Kosher Certificate Registry',
    requiredInputParams: ['halalKosherScope'],
    mathThresholdSummary: 'halalKosherScope == true (Ethanol threshold per OIC/SMIIC 1:2019)',
    predicate: ast.eq('halalKosherScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Kritik katkı maddeleri için güncel Helal/Kosher hammadde sertifikaları ile DNA/alkol kalıntısı laboratuvar analiz raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide valid raw-material Halal/Kosher certificates and accredited porcine-DNA / ethanol residue lab screening reports.',
    severity: 'critical'
  },
  {
    id: 'GFSI-015',
    domain: 'gfsi_food',
    normativeCode: 'OIC/SMIIC 1:2019 / HAK & Rabbinical Kosher Cert',
    clauseCode: 'Packaging, Logo Authorization & Supervisory Audit',
    titleTr: 'Helal / Kosher Ambalaj Logo İzni, Müslüman Şahit / Haham Gözetimi (Mashgiach) ve İç Helal Komitesi',
    titleEn: 'Halal/Kosher Certification Body Logo Control, Internal Halal Committee & Supervisory Log',
    structuralHeadingTr: 'Yetkili Belgelendirme Kuruluşu (HAK/SMIIC & OU/OK) Sözleşme ve Logo Kullanım Onayı',
    structuralHeadingEn: 'Authorized Certifier Supervision Records & Internal Halal/Kosher Committee Charter',
    requiredInputParams: ['halalKosherScope'],
    mathThresholdSummary: 'halalKosherScope == true',
    predicate: ast.eq('halalKosherScope', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Akredite Helal (HAK/SMIIC uyumlu) ve/veya Kosher belgelendirme kuruluşu aktif sertifikası ile iç komite ataması eklenmelidir.',
    evidenceLockPromptEn:
      'Attach valid accredited Halal (OIC/SMIIC) and/or Kosher certification plus internal committee oversight log.',
    severity: 'major'
  }
];
