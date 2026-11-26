import { ast, type DomainRuleNode } from './types.js';

export const HACCP_FOOD_RULES: DomainRuleNode<'haccp_food'>[] = [
  {
    id: 'HACC-001',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 4.1 – Cl. 4.4',
    titleTr: 'Gıda Güvenliği Yönetim Sistemi (GGYS) Kuruluş Bağlamı, İlgili Taraflar ve Kapsam Tanımı',
    titleEn: 'FSMS Context of the Organization, Interested Parties & Scope Determination',
    structuralHeadingTr: 'Gıda Zinciri Rolü, İç/Dış Hususlar ve GGYS Süreç Etkileşim Sınırları',
    structuralHeadingEn: 'Food Chain Role, External/Internal Issues & FSMS Process Scope Boundaries',
    requiredInputParams: ['foodContact', 'isFoodProcessFacility'],
    mathThresholdSummary: 'foodContact == true || isFoodProcessFacility == true',
    predicate: ast.or(
      ast.eq('foodContact', true),
      ast.eq('isFoodProcessFacility', true)
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 22000:2018 Madde 4 uyarınca tesisin gıda zincirindeki rolü, dış kaynaklı prosesler ve yasal/müşteri gıda güvenliği gereksinimleri kapsam belgesi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve ISO 22000:2018 Cl. 4 FSMS scope document defining food-chain role, outsourced processes, and statutory food safety requirements.',
    severity: 'major'
  },
  {
    id: 'HACC-002',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 5.1 – Cl. 5.3',
    titleTr: 'Liderlik, Gıda Güvenliği Politikası ve Gıda Güvenliği Ekip Lideri Ataması',
    titleEn: 'Leadership, Food Safety Policy & Food Safety Team Leader Appointment',
    structuralHeadingTr: 'Üst Yönetim Taahhüdü, Gıda Güvenliği Kültürü ve Çok Disiplinli HACCP Ekip Yetkisi',
    structuralHeadingEn: 'Top Management Commitment, Food Safety Culture & Multidisciplinary Team Authority',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Üst yönetim imzalı Gıda Güvenliği Politikası ve yetkili Gıda Güvenliği Ekip Lideri atama yazısı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve signed Food Safety Policy and formal appointment charter for the Food Safety Team Leader.',
    severity: 'major'
  },
  {
    id: 'HACC-003',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 6.1 – Cl. 6.3',
    titleTr: 'GGYS Risk/Fırsat Planlaması, Ölçülebilir Hedefler ve Değişiklik Yönetimi',
    titleEn: 'FSMS Risk & Opportunity Actions, Measurable Objectives & Management of Change',
    structuralHeadingTr: 'Kurumsal Risk Matrisi, Yıllık GGYS Hedefleri ve Formülasyon/Ekipman Değişiklik Kontrolü',
    structuralHeadingEn: 'Organizational Risk Register, FSMS Objectives & Recipe/Equipment Change Control',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 22000:2018 Madde 6 kapsamında GGYS risk/fırsat kaydı ve gıda güvenliği hedefleri takip planı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve ISO 22000:2018 Cl. 6 organizational risk/opportunity register and measurable food safety objectives plan.',
    severity: 'info'
  },
  {
    id: 'HACC-004',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 7.1 – Cl. 7.5',
    titleTr: 'Kaynaklar, Yetkinlik, Dış/İç İletişim ve Dokümante Edilmiş Bilgi Kontrolü',
    titleEn: 'Support, Resources, Competence, External Communication & Documented Information',
    structuralHeadingTr: 'Hijyen Eğitim Kayıtları, Tedarikçi/Otorite İletişim Matrisi ve Kayıt Bütünlüğü',
    structuralHeadingEn: 'Hygiene Training Records, Authority/Supplier Communication Matrix & Record Integrity',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Gıda güvenliği ekibi HACCP eğitim sertifikaları, personel hijyen eğitim kayıtları ve tedarikçi iletişim protokolü eklenmelidir.',
    evidenceLockPromptEn:
      'Attach HACCP team training credentials, personnel hygiene training logs, and external/internal communication records.',
    severity: 'major'
  },
  {
    id: 'HACC-005',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018 & ISO/TS 22002-1',
    clauseCode: 'Cl. 8.2 (PRPs)',
    titleTr: 'Ön Gereksinim Programları (ÖGP / PRP) — Tesis Hijyeni, Haşere Kontrol, Temizlik ve Personel Hijyeni',
    titleEn: 'Prerequisite Programmes (PRPs) — Facility Sanitation, Pest Control, Utilities & Hygiene',
    structuralHeadingTr: 'Hava/Su/Buhar Kalitesi, Çapraz Bulaşma Zonlaması ve Doğrulanmış Temizlik Planları',
    structuralHeadingEn: 'Air/Water/Steam Potability, Hygiene Zoning & Validated Sanitation Schedules',
    requiredInputParams: ['foodContact', 'isFoodProcessFacility'],
    mathThresholdSummary: 'foodContact == true || isFoodProcessFacility == true',
    predicate: ast.or(
      ast.eq('foodContact', true),
      ast.eq('isFoodProcessFacility', true)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 22000 Madde 8.2 uyarınca ÖGP/PRP doğrulama kayıtları (içilebilir su analizi, SSOP temizlik planı, haşere kontrol sözleşmesi/raporu) eklenmelidir.',
    evidenceLockPromptEn:
      'Provide ISO 22000 Cl. 8.2 PRP verification records (potable water test, SSOP sanitation schedule, pest control logs).',
    severity: 'critical'
  },
  {
    id: 'HACC-006',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018 & Reg (EC) 178/2002',
    clauseCode: 'Cl. 8.3 (Traceability)',
    titleTr: 'Lot/Parti İzlenebilirlik Sistemi (Bir Adım Geri / Bir Adım İleri & Kütle Denkliği)',
    titleEn: 'Traceability System (One-Step-Back / One-Step-Forward Lot Linkage & Mass Balance)',
    structuralHeadingTr: 'Hammadde, Gıda İle Temas Eden Ambalaj ve Nihai Ürün Parti İlişkilendirme Tatbikatı',
    structuralHeadingEn: 'Raw Material, Food-Contact Packaging & Finished Lot Linkage With Timed Recall Drill',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true (Mock traceability drill <= 4 hours, mass balance 99–101%)',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Son 12 ay içinde yapılmış tek parti izlenebilirlik ve kütle denkliği tatbikat raporu (hedef <= 4 saat geri izleme süresi) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach annual mock traceability and mass-balance drill report demonstrating <= 4-hour backward/forward lot retrieval.',
    severity: 'critical'
  },
  {
    id: 'HACC-007',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 8.4',
    titleTr: 'Acil Durumlara Hazırlık ve Müdahale (Enerji Kesintisi, Sabotaj, Kontaminasyon, Geri Çağırma)',
    titleEn: 'Emergency Preparedness and Response (Power Loss, Contamination, Food Defense & Recall)',
    structuralHeadingTr: 'Gıda Güvenliği Kriz Senaryoları ve Yıllık Geri Çağırma (Mock Recall) Tatbikatı',
    structuralHeadingEn: 'Food Safety Crisis Scenarios & Annual Product Recall Simulation',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Acil durum müdahale planı (soğuk zincir kesintisi, kimyasal sızıntı, ürün geri çağırma) ve kriz ekip iletişim listesi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve Emergency Preparedness & Response Plan covering power/cooling loss, contamination events, and product recall protocol.',
    severity: 'major'
  },
  {
    id: 'HACC-008',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 8.5.1',
    titleTr: 'Tehlike Kontrolü Ön Adımları — Ürün Özellikleri, Kullanım Amacı ve Yerinde Doğrulanmış Akış Şeması',
    titleEn: 'Preliminary Steps for Hazard Control — Product Specs, Intended Use & Verified Flow Diagrams',
    structuralHeadingTr: 'Biyolojik/Kimyasal/Fiziksel/Alerjen Özellikler, Raf Ömrü ve Hat İçi Akış Şeması İmza Onayı',
    structuralHeadingEn: 'Material/Product Characteristics, Intended Use & On-Site Verified Process Flow Diagram',
    requiredInputParams: ['foodContact', 'isFoodProcessFacility'],
    mathThresholdSummary: 'foodContact == true || isFoodProcessFacility == true',
    predicate: ast.or(
      ast.eq('foodContact', true),
      ast.eq('isFoodProcessFacility', true)
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Proses akış şemasının sahada fiili üretim hattıyla birebir doğrulandığına dair gıda güvenliği ekibi imza tutanağı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve on-site verified process flow diagram and raw material / finished product technical specifications signed by the HACCP team.',
    severity: 'major'
  },
  {
    id: 'HACC-009',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 8.5.2 (Q1–Q4 Decision Tree)',
    titleTr: 'Tehlike Analizi, Risk Skorlama (Şiddet x Olasılık) ve Q1–Q4 Karar Ağacı İle CCP / OPRP Tayini',
    titleEn: 'Hazard Analysis, Risk Scoring (S x L) & Q1–Q4 Decision Tree for CCP / OPRP Classification',
    structuralHeadingTr: 'Her Proses Adımında Deterministik SxL Skorlaması ve KKN (CCP) / OÖGP (OPRP) Ayrımı',
    structuralHeadingEn: 'Deterministic Severity x Likelihood Risk Scoring and CCP vs OPRP Classification',
    requiredInputParams: ['foodContact', 'isFoodProcessFacility'],
    mathThresholdSummary: '(foodContact || isFoodProcessFacility); Risk = Severity(1..5) * Likelihood(1..5); Q1..Q4 deterministic CCP/OPRP split',
    predicate: ast.or(
      ast.eq('foodContact', true),
      ast.eq('isFoodProcessFacility', true)
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Tüm proses adımlarını (biyolojik, kimyasal, fiziksel, alerjen) kapsayan tehlike analizi matrisi ve Q1–Q4 CCP/OPRP karar ağacı çıktısı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve full hazard analysis matrix (biological, chemical, physical, allergen) and Q1–Q4 CCP/OPRP decision-tree outputs.',
    severity: 'critical'
  },
  {
    id: 'HACC-010',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 8.5.3',
    titleTr: 'Kontrol Önlemlerinin ve Önlem Kombinasyonlarının Uygulama Öncesi Geçerli Kılınması (Validation)',
    titleEn: 'Validation of Control Measures and Combinations of Control Measures Prior to Implementation',
    structuralHeadingTr: 'Kritik Limitlerin Bilimsel/Deneysel Olarak Tehlikeyi Kabul Edilebilir Düzeye İndirdiğinin Kanıtı',
    structuralHeadingEn: 'Scientific & Experimental Proof That Critical Limits Consistently Achieve Safe Hazard Reduction',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true (Pre-implementation scientific/challenge study validation)',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Her CCP ve OPRP için belirlenen kritik limit/eylem kriterinin etkinliğini kanıtlayan validasyon çalışması (ısı dağılım testi, challenge test veya bilimsel literatür) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach scientific/experimental validation reports (thermal distribution, microbial challenge test, or authoritative reference) for each CCP/OPRP.',
    severity: 'critical'
  },
  {
    id: 'HACC-011',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 8.5.4',
    titleTr: 'Tehlike Kontrol Planı (HACCP/OPRP Planı) — Kritik Limitler, İzleme Sıklığı ve Düzeltici Faaliyetler',
    titleEn: 'Hazard Control Plan (HACCP/OPRP Plan) — Critical Limits, Monitoring & Corrective Actions',
    structuralHeadingTr: 'Ölçülebilir/Gözlemlenebilir Limitler, Sürekli/Periyodik İzleme ve Sapma Müdahale Protokolü',
    structuralHeadingEn: 'Measurable Critical Limits, Monitoring Frequency/Responsibility & Immediate Corrections',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true (100% CCPs must have measurable numerical critical limits)',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Aktif üretim vardiyalarına ait CCP kritik limit izleme kayıtları (sıcaklık, süre, pH, metal dedektör) ve sapma anı düzeltici faaliyet tutanakları bağlanmalıdır.',
    evidenceLockPromptEn:
      'Attach live shift CCP/OPRP monitoring logs (temperature, time, pH, metal detector checks) and documented deviation corrections.',
    severity: 'critical'
  },
  {
    id: 'HACC-012',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 8.7 & Cl. 8.8',
    titleTr: 'İzleme/Ölçme Cihazları Kalibrasyonu ve ÖGP / Tehlike Kontrol Planı Doğrulaması (Verification)',
    titleEn: 'Control of Monitoring/Measuring Equipment & Verification of PRPs and Hazard Control Plan',
    structuralHeadingTr: 'Sıcaklık/Basınç/Terazi/pH Metre Kalibrasyonu ve Planlanmış Mikrobiyolojik Doğrulama Analizleri',
    structuralHeadingEn: 'Calibration Traceability for Probes/Scales & Scheduled Verification Testing',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'CCP izlemede kullanılan termokupl, datalogger ve terazilerin izlenebilir kalibrasyon sertifikaları ile periyodik ürün/yüzey doğrulama analiz raporları yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload traceable calibration certificates for CCP probes/scales and scheduled verification lab test reports (swab/finished product).',
    severity: 'critical'
  },
  {
    id: 'HACC-013',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 8.9',
    titleTr: 'Uygun Olmayan Ürün ve Proses Kontrolü — Karantina, Yeniden Değerlendirme ve Geri Çekme',
    titleEn: 'Control of Product & Process Nonconformities — Hold/Quarantine, Evaluation & Withdrawal',
    structuralHeadingTr: 'Kritik Limit Aşımında Üretilen Tüm Partilerin Güvenli Karantinası ve İmha/Yeniden İşleme Kararı',
    structuralHeadingEn: 'Automatic Quarantine of Suspect Lots Upon Critical Limit Breach & Disposition Sign-Off',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Kritik limit aşımı veya potansiyel güvensiz ürün durumunda karantina etiketi, gıda güvenliği değerlendirme kaydı ve elden çıkarma onayı belgelenmelidir.',
    evidenceLockPromptEn:
      'Document quarantine lock-out records, safety re-evaluation decisions, and disposition approvals for potentially unsafe product lots.',
    severity: 'major'
  },
  {
    id: 'HACC-014',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 9.1 – Cl. 9.3',
    titleTr: 'GGYS Performans İzleme, İç Tetkik ve Yönetim Gözden Geçirmesi (YGG)',
    titleEn: 'FSMS Performance Evaluation, Internal Audit & Management Review',
    structuralHeadingTr: 'Doğrulama Sonuçları Analizi, Bağımsız İç Tetkik ve Yıllık YGG Çıktıları',
    structuralHeadingEn: 'Verification Trend Analysis, Independent Internal Audit & Management Review Minutes',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 22000 Madde 9.2 iç tetkik raporu ve Madde 9.3 Yönetim Gözden Geçirmesi toplantı tutanağı üst yönetim tarafından onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve ISO 22000 Cl. 9.2 internal audit report and Cl. 9.3 Management Review inputs/outputs minutes.',
    severity: 'major'
  },
  {
    id: 'HACC-015',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018',
    clauseCode: 'Cl. 10.1 – Cl. 10.3',
    titleTr: 'Uygunsuzluk Kök Neden Analizi, Düzeltici Faaliyet (DÖF/CAPA) ve GGYS Güncellemesi',
    titleEn: 'Nonconformity Root-Cause, Corrective Action (CAPA) & Continual Updating of FSMS',
    structuralHeadingTr: 'Tekrarı Önleyici Kök Neden Kapatma ve Tehlike Analizinin Güncellenmesi',
    structuralHeadingEn: 'Recurrence Prevention CAPA Closure & Periodic Updating of Hazard Control Plan',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Açılan tüm gıda güvenliği uygunsuzlukları için kök neden analizi, etkinlik doğrulaması ve GGYS güncelleme kayıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Provide root-cause CAPA closure logs, effectiveness checks, and FSMS updating evidence.',
    severity: 'major'
  },
  {
    id: 'HACC-016',
    domain: 'haccp_food',
    normativeCode: 'Commission Notice 2022/C 355/01',
    clauseCode: 'Codex HACCP 12 Steps & Food Safety Culture',
    titleTr: 'AB Komisyonu Bildirimi 2022/C 355/01 — Codex HACCP 7 İlke / 12 Adım ve Gıda Güvenliği Kültürü',
    titleEn: 'EC Notice 2022/C 355/01 — Codex Alimentarius HACCP 12-Step & Food Safety Culture Alignment',
    structuralHeadingTr: 'AB (EC) 852/2004 Ek II Bölüm XIa Gıda Güvenliği Kültürü ve Esnek/Tam HACCP Uyumluluğu',
    structuralHeadingEn: 'Alignment with Reg (EC) 852/2004 Food Safety Culture & Codex CXC 1-1969 Rev. 2020',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true (12-step Codex sequence + 4 Food Safety Culture pillars)',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'AB 2022/C 355/01 kılavuzu uyarınca 12 adımlı Codex HACCP akışı ve Gıda Güvenliği Kültürü (farkındalık, iletişim, taahhüt, kaynak) değerlendirmesi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve alignment with EC Notice 2022/C 355/01 Codex 12-step HACCP sequence and the four statutory Food Safety Culture pillars.',
    severity: 'major'
  },
  {
    id: 'HACC-017',
    domain: 'haccp_food',
    normativeCode: 'Regulation (EC) No 1935/2004',
    clauseCode: 'Art. 3, Art. 15, Art. 16 & Art. 17',
    titleTr: 'Gıda İle Temas Eden Malzemeler (FCM) Çerçeve Tüzüğü — İnertlik, Uygunluk Beyanı (DoC) ve İzlenebilirlik',
    titleEn: 'Food Contact Materials Framework Reg (EC) 1935/2004 — Safety, DoC & Traceability',
    structuralHeadingTr: 'İnsan Sağlığına Zararlı Madde Geçişi Olmaması, Duyusal Bozulma Yasağı ve Kadeh-Çatal Sembolü',
    structuralHeadingEn: 'Non-Migration / Organoleptic Neutrality, Written DoC & Glass-and-Fork Symbol Compliance',
    requiredInputParams: ['foodContact'],
    mathThresholdSummary: 'foodContact == true (Art. 3 inertness + Art. 16 mandatory written DoC)',
    predicate: ast.eq('foodContact', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Gıda ile temas eden tüm metal, polimer, elastomer ve conta bileşenleri için (EC) 1935/2004 Madde 16 yazılı Gıda Temas Uygunluk Beyanı (DoC) yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload written Food Contact Declarations of Compliance (DoC) per (EC) 1935/2004 Art. 16 for all food-zone metals, plastics, elastomers, and seals.',
    severity: 'critical'
  },
  {
    id: 'HACC-018',
    domain: 'haccp_food',
    normativeCode: 'Regulation (EU) No 10/2011',
    clauseCode: 'Art. 11, Art. 12 & Annex I/V',
    titleTr: 'Gıda İle Temas Eden Plastik Malzemeler — Toplam Migrasyon (OML <= 10 mg/dm2) ve Spesifik Migrasyon (SML)',
    titleEn: 'Plastic Food Contact Materials Reg (EU) 10/2011 — Overall (<= 10 mg/dm2) & Specific Migration Limits',
    structuralHeadingTr: 'Gıda Simülantlarında (A/B/C/D1/D2/E) Proses Sıcaklığı ve Temas Süresine Göre Migrasyon Testi',
    structuralHeadingEn: 'Migration Testing in Food Simulants Matched to Worst-Case Process Temperature & Contact Time',
    requiredInputParams: ['foodContact', 'processTempC'],
    mathThresholdSummary: 'foodContact == true; OML <= 10 mg/dm2 (or 60 mg/kg); SML per Union List Annex I',
    predicate: ast.eq('foodContact', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Polimer/plastik gıda temas parçaları (PTFE, POM, UHMW-PE, silikon, PU konveyör bant) için proses sıcaklığına uygun (EU) 10/2011 OML/SML migrasyon test raporu yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach (EU) 10/2011 OML (<= 10 mg/dm2) and SML migration test reports at worst-case process temperature for all plastic/polymer food-contact parts.',
    severity: 'critical'
  },
  {
    id: 'HACC-019',
    domain: 'haccp_food',
    normativeCode: 'Regulation (EC) No 2023/2006 (FCM GMP)',
    clauseCode: 'Art. 4 - Art. 7 & Annex',
    titleTr: 'Gıda İle Temas Eden Malzeme ve Eşyalar İçin İyi Üretim Uygulamaları (GMP)',
    titleEn: 'Good Manufacturing Practice (GMP) for Food Contact Materials and Articles ((EC) 2023/2006)',
    structuralHeadingTr: 'Kalite Güvence Sistemi, Mürekkep/Yapıştırıcı/Yağlayıcı Set-Off Kontrolü ve Temiz Üretim',
    structuralHeadingEn: 'FCM Quality Assurance, Printing Ink/Adhesive/Lubricant Contamination Prevention & Traceability',
    requiredInputParams: ['foodContact'],
    mathThresholdSummary: 'foodContact == true (NSF H1 food-grade lubricants where incidental contact possible)',
    predicate: ast.eq('foodContact', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Gıda temaslı ekipman imalatında (EC) 2023/2006 GMP uyumu, kaynak/polisaj sonrası kimyasal kalıntı temizliği ve varsa NSF H1 gıda sınıfı yağlayıcı sertifikası eklenmelidir.',
    evidenceLockPromptEn:
      'Document (EC) 2023/2006 GMP controls during fabrication, post-welding pickling/passivation rinse, and NSF H1 food-grade lubricant certificates.',
    severity: 'major'
  },
  {
    id: 'HACC-020',
    domain: 'haccp_food',
    normativeCode: 'EN 1672-2:2020',
    clauseCode: 'Cl. 5.2 & Cl. 5.3 (Hygiene Zones & Surface Roughness)',
    titleTr: 'Gıda İşleme Makineleri Hijyen Gereklilikleri — Gıda Bölgesi Yüzey Pürüzlülüğü (Ra <= 0.8 um)',
    titleEn: 'Food Processing Machinery Hygiene Requirements (EN 1672-2:2020) — Surface Finish Ra <= 0.8 um',
    structuralHeadingTr: 'Gıda / Sıçrama / Gıda Dışı Bölge Ayrımı, Keskin Köşe Yarıçapı (>= 3 mm) ve Profilometre Testi',
    structuralHeadingEn: 'Food/Splash/Non-Food Zone Design, Internal Corner Radii (>= 3 mm) & Profilometer Ra <= 0.8 um',
    requiredInputParams: ['foodContact', 'hasMovingParts'],
    mathThresholdSummary: 'foodContact == true && hasMovingParts == true; Food zone Ra <= 0.8 um, internal corner radius >= 3 mm',
    predicate: ast.and(
      ast.eq('foodContact', true),
      ast.eq('hasMovingParts', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 1672-2:2020 uyarınca gıda temas yüzeylerinde ölçülmüş yüzey pürüzlülüğü raporu (Ra <= 0.8 um, kaynak dikişi taşlanmış/pasivasyonlu) ve hijyenik tasarım kontrol listesi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach calibrated profilometer report verifying Ra <= 0.8 um on food-contact surfaces and welds, plus EN 1672-2:2020 hygiene zone compliance checklist.',
    severity: 'critical'
  },
  {
    id: 'HACC-021',
    domain: 'haccp_food',
    normativeCode: 'EN 1672-2:2020',
    clauseCode: 'Cl. 5.3.4 – Cl. 5.3.6 (Drainability & Cleanability)',
    titleTr: 'EN 1672-2:2020 CIP Temizlenebilirlik, Kendiliğinden Drenaj (Self-Drainability) ve Ölü Hat (Dead-Leg) Önleme',
    titleEn: 'EN 1672-2:2020 CIP Cleanability, Self-Drainability & Dead-Leg Avoidance (L/D <= 1.5)',
    structuralHeadingTr: 'Sıvı Birikmesini Önleyen Eğimler, Dişli Bağlantı Yasağı ve L/D Oranı Sınırları',
    structuralHeadingEn: 'Self-Draining Slopes, Exposed Thread Prohibition & Dead-Leg L/D <= 1.5 Ratio',
    requiredInputParams: ['foodContact'],
    mathThresholdSummary: 'foodContact == true; Dead-leg ratio L/D <= 1.5 (ideally <= 1.0); zero exposed threads in food zone',
    predicate: ast.eq('foodContact', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Boru hatları ve haznelerde ölü hacim (dead-leg L/D <= 1.5) bulunmadığı, açıkta vida dişi olmadığı ve CIP sonrası tam drenaj sağlandığı teknik resimle belgelenmelidir.',
    evidenceLockPromptEn:
      'Verify via engineering drawings and CIP drainage test that dead-legs satisfy L/D <= 1.5, no exposed threads exist in food zones, and tanks self-drain completely.',
    severity: 'major'
  },
  {
    id: 'HACC-022',
    domain: 'haccp_food',
    normativeCode: 'EN 10204:2004 Type 3.1',
    clauseCode: 'Cl. 4.1 (Inspection Certificate 3.1)',
    titleTr: 'EN 10204 Tip 3.1 Metalik Malzeme Muayene Sertifikası Kilidi (AISI 304 / AISI 316L İzlenebilirliği)',
    titleEn: 'EN 10204 Type 3.1 Metallic Material Certificate Lock for AISI 304 / 316L Food Contact Surfaces',
    structuralHeadingTr: 'Sac, Boru, Mil ve Kaynak Sarf Malzemelerinde Döküm/Heat Numarası Bazlı Kimyasal Analiz Sertifikası',
    structuralHeadingEn: 'Heat-Number Traceable Mill Certificate (3.1) for Stainless Steel Sheets, Pipes & Shafts',
    requiredInputParams: ['foodContact'],
    mathThresholdSummary: 'foodContact == true; AISI 304 (1.4301) or AISI 316L (1.4404) with EN 10204 3.1 heat traceability',
    predicate: ast.eq('foodContact', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Gıda ile temas eden tüm paslanmaz çelik parçalar (AISI 304/316L) için döküm (heat) numaralı EN 10204 3.1 malzeme sertifikaları sisteme bağlanmalıdır.',
    evidenceLockPromptEn:
      'Link heat-number traceable EN 10204 Type 3.1 mill certificates for all AISI 304 / 316L stainless steel food-contact components.',
    severity: 'critical'
  },
  {
    id: 'HACC-023',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018 Cl. 8.5.3 & Codex Thermal CCP',
    clauseCode: 'Thermal Lethality Validation (>= 60 C)',
    titleTr: 'Termal Pastörizasyon / Sterilizasyon CCP Validasyonu (Sıcaklık–Süre Letalite / F0–P0 Değeri)',
    titleEn: 'Thermal Pasteurization / Sterilization CCP Validation (Time-Temperature Lethality >= 60 C)',
    structuralHeadingTr: 'En Soğuk Nokta (Cold Spot) Sıcaklık Dağılımı ve Minimum Tutma Süresi Doğrulaması',
    structuralHeadingEn: 'Cold-Spot Heat Penetration / Distribution Mapping & Holding-Tube Residence Validation',
    requiredInputParams: ['foodContact', 'isFoodProcessFacility', 'processTempC'],
    mathThresholdSummary: '(foodContact || isFoodProcessFacility) && processTempC >= 60 (e.g., >= 72 C / 15 s HTST or validated F0/P0)',
    predicate: ast.and(
      ast.or(
        ast.eq('foodContact', true),
        ast.eq('isFoodProcessFacility', true)
      ),
      ast.gte('processTempC', 60)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Proses sıcaklığı >= 60 C tespit edildi. Termal pastörizasyon/pişirme CCP adımında soğuk nokta sıcaklık dağılımı, akış yönlendirme valfi (FDV) testi ve log kayıt doğrulama raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Process temperature >= 60 C detected. Upload thermal cold-spot validation report, holding time / flow-diversion valve test, and lethality (P0/F0) calculation.',
    severity: 'critical'
  },
  {
    id: 'HACC-024',
    domain: 'haccp_food',
    normativeCode: 'Regulation (EU) No 1169/2011 & CXC 1-1969',
    clauseCode: 'Annex II (14 Allergens) & Cross-Contact Control',
    titleTr: 'Alerjen Çapraz Temas (Cross-Contact) Kontrolü, Hat Temizliği ve ELISA Swab Doğrulaması',
    titleEn: 'Allergen Cross-Contact Control, Line Changeover Clearance & Swab Verification',
    structuralHeadingTr: '14 Yasal Alerjen Matrisi, Üretim Sıralaması ve Validasyon Swab Testleri',
    structuralHeadingEn: '14 Statutory Allergen Matrix, Production Scheduling & Post-Changeover Allergen Swab Validation',
    requiredInputParams: ['isFoodProcessFacility'],
    mathThresholdSummary: 'isFoodProcessFacility == true (14 EU Annex II allergens; zero cross-contact threshold)',
    predicate: ast.eq('isFoodProcessFacility', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Üretim hattı geçişlerinde alerjen temizlik validasyonu (hızlı protein/ELISA swab testi) ve tesis alerjen çapraz bulaşma kontrol matrisi yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload post-sanitation allergen changeover validation (ELISA/lateral-flow swab test reports) and facility allergen cross-contact matrix.',
    severity: 'critical'
  },
  {
    id: 'HACC-025',
    domain: 'haccp_food',
    normativeCode: 'ISO 22000:2018 Cl. 8.5.4 & BRCGS/IFS Physical CCP',
    clauseCode: 'Metal Detection / X-Ray Foreign Body CCP',
    titleTr: 'Fiziksel Tehlike CCP — Metal Dedektör / X-Ray Hassasiyet Doğrulaması (Fe / Non-Fe / SS316 Test Parçaları)',
    titleEn: 'Physical Hazard CCP — Metal Detector / X-Ray Sensitivity & Reject Mechanism Verification',
    structuralHeadingTr: 'Saatlik/Parti Başı Test Çubukları (Fe, Non-Fe, Paslanmaz 316) ve Otomatik Ret (Reject) Kilidi',
    structuralHeadingEn: 'Certified Fe, Non-Fe & SS316 Test Pieces Verification and Fail-Safe Reject Bin Interlock',
    requiredInputParams: ['isFoodProcessFacility', 'foodContact', 'hasElectronicControl'],
    mathThresholdSummary: 'isFoodProcessFacility == true || (foodContact == true && hasElectronicControl)',
    predicate: ast.or(
      ast.eq('isFoodProcessFacility', true),
      ast.and(
        ast.eq('foodContact', true),
        ast.eq('hasElectronicControl', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Metal dedektör veya X-Ray ünitesi için kalibreli Fe, Non-Fe ve AISI 316 test parçalarıyla yapılmış hassasiyet ve pnömatik ret mekanizması doğrulama raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach metal detector / X-ray CCP verification log using certified Fe, Non-Fe, and SS316 test wands confirming automatic reject actuation.',
    severity: 'critical'
  }
];
