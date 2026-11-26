import { ast, type DomainRuleNode } from './types.js';

export const CE_EXTENDED_RULES: DomainRuleNode<'ce_extended'>[] = [
  // CPR (EU) 2024/3110 (4 rules)
  {
    id: 'CEX-001',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2024/3110 (CPR)',
    clauseCode: 'Art. 11 & Art. 15 (DoPC)',
    titleTr: 'CPR (AB) 2024/3110 Performans ve Uygunluk Beyanı (DoPC) ve Temel Karakteristikler',
    titleEn: 'CPR (EU) 2024/3110 Declaration of Performance and Conformity (DoPC) & Essential Characteristics',
    structuralHeadingTr: 'Eski 305/2011 DoP yerine Yeni DoPC Beyanı ve Sürdürülebilirlik Performans Alanları',
    structuralHeadingEn: 'Declaration of Performance and Conformity (DoPC) Replacing Legacy 305/2011 DoP',
    requiredInputParams: ['isConstructionProduct'],
    mathThresholdSummary: 'isConstructionProduct == true',
    predicate: ast.eq('isConstructionProduct', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'CPR (AB) 2024/3110 uyumlu Performans ve Uygunluk Beyanı (DoPC) ile temel karakteristik beyan değerleri yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach CPR (EU) 2024/3110 Declaration of Performance and Conformity (DoPC) covering all harmonized essential characteristics.',
    severity: 'critical'
  },
  {
    id: 'CEX-002',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2024/3110 (CPR)',
    clauseCode: 'Annex IX (AVCP & FPC)',
    titleTr: 'CPR Ek IX AVCP Sistem (1+/1/2+/3/4) Uygunluk Değerlendirmesi ve Fabrika Üretim Kontrolü (FPC)',
    titleEn: 'CPR Annex IX AVCP System Assessment & Factory Production Control (FPC)',
    structuralHeadingTr: 'Onaylanmış Kuruluş FPC Sertifikası veya Modül 3 Tip Testi & Sürekli Numune Kontrolü',
    structuralHeadingEn: 'Notified Body AVCP Certification / Initial Type Testing (ITT) & Continuous FPC Plan',
    requiredInputParams: ['isConstructionProduct'],
    mathThresholdSummary: 'isConstructionProduct == true',
    predicate: ast.eq('isConstructionProduct', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Yapı malzemesi AVCP sınıfına uygun İlk Tip Testi (ITT) raporu ve Fabrika Üretim Kontrolü (FPC) muayene planı eklenmelidir.',
    evidenceLockPromptEn:
      'Provide accredited Initial Type Testing (ITT) report and documented Factory Production Control (FPC) inspection records.',
    severity: 'critical'
  },
  {
    id: 'CEX-003',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2024/3110 (CPR) & EN 15804+A2',
    clauseCode: 'Annex II (Environmental Sustainability / GWP)',
    titleTr: 'CPR Yaşam Döngüsü Çevresel Sürdürülebilirlik Beyanı (GWP / EPD Modülleri A1–D)',
    titleEn: 'CPR Environmental Sustainability & Global Warming Potential (GWP) LCA / EPD Declaration',
    structuralHeadingTr: 'EN 15804+A2 Uygunluğunda Zorunlu İklim Etki Beyanı ve AVCP 3+ Doğrulaması',
    structuralHeadingEn: 'Mandatory EN 15804+A2 GWP Lifecycle Indicators & AVCP 3+ Validation',
    requiredInputParams: ['isConstructionProduct'],
    mathThresholdSummary: 'isConstructionProduct == true',
    predicate: ast.eq('isConstructionProduct', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN 15804+A2 standardına uygun doğrulanmış EPD veya Yaşam Döngüsü İklim Etkisi (GWP-total) hesaplama dosyası eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 15804+A2 compliant Environmental Product Declaration (EPD) / GWP lifecycle calculation evidence.',
    severity: 'major'
  },
  {
    id: 'CEX-004',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2024/3110 (CPR)',
    clauseCode: 'Art. 75–79 (Construction DPP)',
    titleTr: 'CPR Dijital Ürün Pasaportu (Construction DPP) Veri Taşıyıcısı ve 10 Yıllık Arşivleme',
    titleEn: 'CPR Digital Product Passport (DPP) Data Carrier & 10-Year Digital Traceability',
    structuralHeadingTr: 'Kalıcı QR/Veri Matrisi Üzerinden DoPC ve Güvenlik Bilgi Formuna Doğrudan Erişim',
    structuralHeadingEn: 'Permanent QR Data Carrier Linking DoPC, REACH SDS & Recycling Instructions',
    requiredInputParams: ['isConstructionProduct'],
    mathThresholdSummary: 'isConstructionProduct == true',
    predicate: ast.eq('isConstructionProduct', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Ürün/ambalaj üzerindeki QR veri taşıyıcısının geçerli Construction DPP kaydına ve DoPC bağlantısına yönlendirdiği onaylanmalıdır.',
    evidenceLockPromptEn:
      'Confirm construction product QR data carrier links directly to a compliant Digital Product Passport and DoPC archive.',
    severity: 'major'
  },

  // MDR (EU) 2017/745 (4 rules)
  {
    id: 'CEX-005',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2017/745 (MDR)',
    clauseCode: 'Annex I GSPR & Annex VIII',
    titleTr: 'MDR Ek VIII Sınıf Belirleme (I/IIa/IIb/III) ve Ek I Genel Güvenlilik ve Performans Gerekleri (GSPR)',
    titleEn: 'MDR Annex VIII Device Risk Classification & Annex I GSPR Verification Checklist',
    structuralHeadingTr: 'Tüm Ek I Maddeleri İçin Uygulanabilirlik, Harmonize Standart ve CS Eşleştirme Matrisi',
    structuralHeadingEn: 'Complete MDR Annex I GSPR Checklist & Rule-by-Rule Risk Classification Rationale',
    requiredInputParams: ['isMedicalDevice'],
    mathThresholdSummary: 'isMedicalDevice == true',
    predicate: ast.eq('isMedicalDevice', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'MDR Ek VIII risk sınıfı gerekçesi ve Ek I (GSPR 1–23) kontrol listesinin tüm maddelerinin doğrulama referansları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach MDR Annex VIII classification rationale and completed Annex I GSPR checklist referencing objective test evidence.',
    severity: 'critical'
  },
  {
    id: 'CEX-006',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2017/745 (MDR)',
    clauseCode: 'Art. 52 (Notified Body Conformity)',
    titleTr: 'MDR Madde 52 Onaylanmış Kuruluş Zorunlu Uygunluk Değerlendirmesi (Ek IX / X / XI)',
    titleEn: 'MDR Art. 52 Mandatory Notified Body Conformity Assessment & EU QMS/Technical Certificate',
    structuralHeadingTr: 'Sınıf Is/Im/Ir, IIa, IIb ve III Cihazlar İçin 4 Haneli NB Numaralı CE İşaretleme Kilidi',
    structuralHeadingEn: 'Mandatory EU Notified Body Review & 4-Digit NB Number Authorization Gate',
    requiredInputParams: ['isMedicalDevice'],
    mathThresholdSummary: 'isMedicalDevice == true',
    predicate: ast.eq('isMedicalDevice', true),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'MDR kapsamında atanan Onaylanmış Kuruluş (NB) sertifika numarası veya Sınıf I öz-beyan dışı muafiyet kanıtı girilmeden CE basılamaz.',
    evidenceLockPromptEn:
      'EU Notified Body certificate number under MDR Art. 52 (or documented Class I non-sterile/non-measuring confirmation) is mandatory.',
    severity: 'critical'
  },
  {
    id: 'CEX-007',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2017/745 (MDR) & MDCG 2020-5',
    clauseCode: 'Art. 61 & Annex XIV (CER + PMS + PSUR)',
    titleTr: 'MDR Madde 61 Klinik Değerlendirme Raporu (CER), Piyasaya Arz Sonrası Gözetim (PMS) ve PSUR',
    titleEn: 'MDR Art. 61 Clinical Evaluation Report (CER), Post-Market Surveillance (PMS) & PSUR Plan',
    structuralHeadingTr: 'Klinik Veri Literatür/Araştırma Değerlendirmesi, Vigilans ve PMCF Planı',
    structuralHeadingEn: 'Clinical Evaluation Plan/Report (CEP/CER), PMS Plan & PMCF/PSUR Lifecycle Governance',
    requiredInputParams: ['isMedicalDevice'],
    mathThresholdSummary: 'isMedicalDevice == true',
    predicate: ast.eq('isMedicalDevice', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Klinik Değerlendirme Raporu (CER), biyouyumluluk (ISO 10993) / elektriksel güvenlik (IEC 60601-1) raporları ve PMS planı yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach signed Clinical Evaluation Report (CER), ISO 10993 / IEC 60601-1 test reports, and PMS/PMCF plan.',
    severity: 'critical'
  },
  {
    id: 'CEX-008',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2017/745 (MDR)',
    clauseCode: 'Art. 15 (PRRC) & Art. 27 (EUDAMED UDI)',
    titleTr: 'MDR Madde 15 Mevzuata Uyum Sorumlusu (PRRC) Ataması ve Madde 27 EUDAMED Basic UDI-DI',
    titleEn: 'MDR Art. 15 Person Responsible for Regulatory Compliance (PRRC) & Art. 27 UDI Registration',
    structuralHeadingTr: 'PRRC Yetkinlik Kanıtı, SRN Numarası ve GS1/HIBCC UDI-DI Taşıyıcı Doğrulaması',
    structuralHeadingEn: 'PRRC Appointment Credentials, EUDAMED SRN & Basic UDI-DI Carrier Verification',
    requiredInputParams: ['isMedicalDevice'],
    mathThresholdSummary: 'isMedicalDevice == true',
    predicate: ast.eq('isMedicalDevice', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Yetkili PRRC atama yazısı, EUDAMED SRN kaydı ve etiket üzerindeki Basic UDI-DI / HIBC/GS1 barkod doğrulaması eklenmelidir.',
    evidenceLockPromptEn:
      'Provide PRRC qualification & appointment record, EUDAMED SRN, and UDI-DI label carrier verification.',
    severity: 'major'
  },

  // PPE (EU) 2016/425 (3 rules)
  {
    id: 'CEX-009',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2016/425 (PPE)',
    clauseCode: 'Annex I & Art. 19 (Category I / II / III)',
    titleTr: 'KKD (AB) 2016/425 Ek I Risk Kategorilendirmesi (Kat I/II/III) ve Temel Sağlık/Güvenlik Gerekleri',
    titleEn: 'PPE (EU) 2016/425 Annex I Risk Categorization (Cat I/II/III) & EHSR Compliance Matrix',
    structuralHeadingTr: 'Koruma Düzeyi Sınıflandırması ve Kategori II/III Onaylanmış Kuruluş Rota Belirleme',
    structuralHeadingEn: 'PPE Hazard Category Determination & Annex II Essential Health/Safety Checklist',
    requiredInputParams: ['isPpeProduct'],
    mathThresholdSummary: 'isPpeProduct == true',
    predicate: ast.eq('isPpeProduct', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'KKD Ek I risk kategorisi gerekçesi ve Ek II Temel Sağlık/Güvenlik Gerekleri uyum matrisi dosyalanmalıdır.',
    evidenceLockPromptEn:
      'Document PPE Category I/II/III justification per Annex I and complete Annex II EHSR compliance mapping.',
    severity: 'critical'
  },
  {
    id: 'CEX-010',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2016/425 (PPE)',
    clauseCode: 'Annex V (Module B) & Annex VII/VIII (Cat III)',
    titleTr: 'KKD Ek V (Modül B) AB Tip İncelemesi ve Kat III Modül C2/D Yıllık Üretim Gözetimi',
    titleEn: 'PPE Annex V (Module B) EU Type-Examination & Category III Module C2/D Surveillance',
    structuralHeadingTr: 'Akredite KKD Performans Testi ve Kat II/III NB Tip İnceleme Sertifikası',
    structuralHeadingEn: 'Notified Body EU Type-Examination Certificate & Annual Cat III Surveillance',
    requiredInputParams: ['isPpeProduct'],
    mathThresholdSummary: 'isPpeProduct == true',
    predicate: ast.eq('isPpeProduct', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Kategori II/III KKD için Modül B AB Tip İnceleme sertifikası (Kat III için ayrıca Modül C2 veya D belgesi) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach Module B EU Type-Examination certificate (plus Module C2/D surveillance certificate if Category III).',
    severity: 'critical'
  },
  {
    id: 'CEX-011',
    domain: 'ce_extended',
    normativeCode: 'Regulation (EU) 2016/425 (PPE)',
    clauseCode: 'Annex II §1.4 & Art. 8(8)',
    titleTr: 'KKD Kullanıcı Talimatları, Performans Piktogramları ve AB Uygunluk Beyanı Çevrimiçi Erişimi',
    titleEn: 'PPE Mandatory User Instructions, Hazard Pictograms & EU DoC Web Link / Enclosure',
    structuralHeadingTr: 'Son Kullanım Tarihi (Obsolescence), Bakım ve Çok Dilli Performans Piktogram Doğrulaması',
    structuralHeadingEn: 'PPE Instructions for Use (§1.4), Expiry/Obsolescence Dating & EU DoC Access',
    requiredInputParams: ['isPpeProduct'],
    mathThresholdSummary: 'isPpeProduct == true',
    predicate: ast.eq('isPpeProduct', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Ek II §1.4 kapsamındaki kullanıcı kılavuzu, koruma seviyesi piktogramları ve web DoC URL adresi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve PPE instructions for use (Annex II §1.4), performance rating pictograms, and printed/online EU DoC URL.',
    severity: 'major'
  },

  // Toy Safety Directive 2009/48/EC & Regulation (EU) 2025/2509 Transition (3 rules)
  {
    id: 'CEX-012',
    domain: 'ce_extended',
    normativeCode: 'Directive 2009/48/EC & Reg. (EU) 2025/2509 (EN 71-1 / EN 71-2)',
    clauseCode: 'Annex II Part I–II & Art. 18 (2025/2509 App. 2030-08-01)',
    titleTr: 'Oyuncak Güvenliği EN 71-1 Fiziksel/Mekanik (Küçük Parça/Boğulma) ve EN 71-2 Yanmazlık Testleri',
    titleEn: 'Toy Safety EN 71-1 Mechanical/Small-Parts & EN 71-2 Flammability Safety Assessment',
    structuralHeadingTr: '36 Ay Altı Küçük Parça Silindiri, Çekme/Tork Mukavemeti ve Alev Yayılım Testi',
    structuralHeadingEn: 'Small-Parts Cylinder Verification (<36m), Tension/Torque & Flammability Limits',
    requiredInputParams: ['isToyProduct'],
    mathThresholdSummary: 'isToyProduct == true',
    predicate: ast.eq('isToyProduct', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Akredite laboratuvardan alınmış EN 71-1 (fiziksel/mekanik) ve EN 71-2 (yanmazlık) test raporları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach accredited EN 71-1 (physical/mechanical) and EN 71-2 (flammability) laboratory test reports.',
    severity: 'critical'
  },
  {
    id: 'CEX-013',
    domain: 'ce_extended',
    normativeCode: 'Directive 2009/48/EC & Reg. (EU) 2025/2509 (EN 71-3)',
    clauseCode: 'Annex II Part III (19 Elements, PFAS, Bisphenols & CMR)',
    titleTr: 'Oyuncak EN 71-3 19 Ağır Element Migrasyonu, Fitalat, PFAS/Bisfenol ve CMR Kimyasal Güvenliği',
    titleEn: 'Toy EN 71-3 Migration, REACH Phthalate, CMR & (EU) 2025/2509 PFAS/Bisphenol Safety',
    structuralHeadingTr: 'Her Boya/Polimer/Tekstil Bileşeni İçin Toksikolojik Migrasyon, PFAS ve Endokrin Bozucular Kontrolü',
    structuralHeadingEn: 'Toxicological Chemical Migration, PFAS & Endocrine Disruptor Assessment Across Toy Materials',
    requiredInputParams: ['isToyProduct'],
    mathThresholdSummary: 'isToyProduct == true',
    predicate: ast.eq('isToyProduct', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Tüm erişilebilir oyuncak malzemeleri için EN 71-3 ağır element migrasyon raporu ve (AB) 2025/2509 hazırlığı (PFAS, bisfenol, endokrin bozucu ve CMR) uygunluk beyanı yüklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN 71-3 migration test reports and chemical safety assessment covering CMR, phthalates, PFAS, and bisphenols per Reg. (EU) 2025/2509.',
    severity: 'critical'
  },
  {
    id: 'CEX-014',
    domain: 'ce_extended',
    normativeCode: 'Directive 2009/48/EC & Reg. (EU) 2025/2509 (TSD DPP)',
    clauseCode: 'Art. 11 & Annex V (Age Warnings & Digital Product Passport)',
    titleTr: 'Oyuncak Yaş Uyarı Piktogramları (0–3 Yaş Yasak İkonu), İzlenebilirlik ve Oyuncak DPP Hazırlığı',
    titleEn: 'Toy Mandatory Age Warnings (0–3 Restriction Pictogram), Traceability & Toy DPP Readiness',
    structuralHeadingTr: 'Minimum 10 mm Uyarı Piktogramı, Parti Kodu ve QR Dijital Ürün Pasaportu (DPP) Geçişi',
    structuralHeadingEn: 'Warning Label Legibility, Batch Traceability & Toy Regulation (EU) 2025/2509 DPP Transition',
    requiredInputParams: ['isToyProduct'],
    mathThresholdSummary: 'isToyProduct == true',
    predicate: ast.eq('isToyProduct', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Ek V yaş uyarı etiketlemesi, 0–3 yaş sembol boyutları ve ürün parti izlenebilirlik baskısı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve mandatory Annex V age warnings, 0–3 pictogram dimensions, and batch traceability marking.',
    severity: 'major'
  },
  // V4.2 Harmonized Extended CE Product-Specific Standards (CEX-015..CEX-017)
  {
    id: 'CEX-015',
    domain: 'ce_extended',
    normativeCode: 'EN 1090-1:2009+A1:2011 (Structural Construction CPR)',
    clauseCode: 'Cl. 4 – Cl. 6 & Annex ZA (EXC1–EXC4 FPC)',
    titleTr: 'Çelik & Alüminyum Taşıyıcı Yapı Bileşenleri (EN 1090-1) — EXC Sınıfı & Kaynak Koordinasyonu',
    titleEn: 'Execution of Steel & Aluminium Structural Components (EN 1090-1) — Execution Class EXC1–EXC4 & FPC',
    structuralHeadingTr: 'AVCP 2+ Kapsamında Kaynak Koordinatörü (EN ISO 14731) ve EN 1090-2 İmalat Kontrol Planı',
    structuralHeadingEn: 'Notified Body AVCP 2+ FPC Certificate, Welding Coordinator (EN ISO 14731) & EXC Traceability',
    requiredInputParams: ['isConstructionProduct'],
    mathThresholdSummary: 'isConstructionProduct == true (AVCP 2+ FPC + EN 1090-1 Structural CE Marking)',
    predicate: ast.eq('isConstructionProduct', true),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'Taşıyıcı yapı elemanı ise EN 1090-1 AVCP Sistem 2+ Onaylanmış Kuruluş FPC sertifikası ve EN ISO 3834/14731 kaynak koordinasyon kaydı yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 1090-1 AVCP System 2+ Notified Body FPC certificate and EN ISO 3834/14731 welding coordination records.',
    severity: 'critical'
  },
  {
    id: 'CEX-016',
    domain: 'ce_extended',
    normativeCode: 'EN ISO 13688:2013+A1:2021 (PPE General Ergonomics & Sizing)',
    clauseCode: 'Cl. 4 – Cl. 7 (Innocuousness, Ageing & Sizing)',
    titleTr: 'Koruyucu Giysi & KKD Genel Gereklilikler (EN ISO 13688) — Zararsızlık (pH/Azo) & Beden Etiketi',
    titleEn: 'Protective Clothing & PPE General Requirements (EN ISO 13688) — Innocuousness, Comfort & Marking',
    structuralHeadingTr: 'Azo Boyar Madde / Cr(VI) / pH Zararsızlık Testi ve Yıkama Sonrası Boyutsal Değişim',
    structuralHeadingEn: 'Innocuousness (pH, Azo Dyes, Cr VI), Ergonomics, Ageing & Pictogram Marking Verification',
    requiredInputParams: ['isPpeProduct'],
    mathThresholdSummary: 'isPpeProduct == true (EN ISO 13688 baseline paired with product-specific EN PPE standard)',
    predicate: ast.eq('isPpeProduct', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 13688 uyarınca malzeme zararsızlık (pH, ağır metal/azo boya), ergonomik boyutlama ve yıkama yaşlandırma test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 13688 material innocuousness (pH, restricted substances), sizing ergonomics, and pre-conditioning test report.',
    severity: 'major'
  },
  {
    id: 'CEX-017',
    domain: 'ce_extended',
    normativeCode: 'EN 60601-1:2006/A2:2021 (Active Medical Electrical)',
    clauseCode: 'Cl. 4 – Cl. 17 & EN 60601-1-2 EMC',
    titleTr: 'Elektrikli Tıbbi Cihaz Temel Güvenlik (EN 60601-1) — MOPP/MOOP İzolasyon & Hasta Kaçak Akımı',
    titleEn: 'Medical Electrical Equipment Basic Safety & Essential Performance (EN 60601-1 + EN 60601-1-2 EMC)',
    structuralHeadingTr: '2x MOPP Hasta İzolasyonu, Toprak/Hasta Kaçak Akımı ve Tıbbi Ortam EMC Bağışıklığı',
    structuralHeadingEn: '2x MOPP Patient Protection, Touch/Patient Leakage Limits & Medical EMC Immunity',
    requiredInputParams: ['isMedicalDevice', 'hasElectronicControl', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: 'isMedicalDevice && (hasElectronicControl || voltageAc > 0 || voltageDc > 0)',
    predicate: ast.and(
      ast.eq('isMedicalDevice', true),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gt('voltageAc', 0),
        ast.gt('voltageDc', 0)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Aktif elektrikli tıbbi cihaz için akredite EN 60601-1 (kaçak akım, MOPP/MOOP dielektrik) ve EN 60601-1-2 EMC test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach accredited EN 60601-1 electrical safety (patient leakage, 2x MOPP) and EN 60601-1-2 medical EMC test reports.',
    severity: 'critical'
  }
];
