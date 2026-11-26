import { ast, type DomainRuleNode } from './types.js';

export const ISO9001_2026_RULES: DomainRuleNode<'iso9001_2026'>[] = [
  {
    id: 'QMS-001',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 4.1 (2026 Climate Change Pillar)',
    titleTr: 'Madde 4.1 Kuruluşun Bağlamının Anlaşılması ve İklim Değişikliğinin İlgili Bir Husus Olarak Belirlenmesi',
    titleEn: 'Cl. 4.1 Understanding the Organization, Context & Climate Change Relevance Assessment (2026 Pillar)',
    structuralHeadingTr: 'İç/Dış Hususlar Matrisi ve Zorunlu İklim Değişikliği Etki Değerlendirmesi (Amd 1:2024 / 2026 Revizyonu)',
    structuralHeadingEn: 'Internal/External Issues Register Including Mandatory Climate Change Relevance Determination',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (IAF transition deadline: 2029-09-30)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 9001:2026 Madde 4.1 uyarınca kuruluşun iklim değişikliğinin KYS açısından ilgili olup olmadığını belirlediği bağlam matrisi (PESTLE/SWOT) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach ISO 9001:2026 Cl. 4.1 organizational context matrix explicitly documenting whether climate change is a relevant issue.',
    severity: 'critical',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-002',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 4.2 (2026 Climate & Stakeholders)',
    titleTr: 'Madde 4.2 İlgili Tarafların İhtiyaç ve Beklentileri — İklim ve Sürdürülebilirlik Gereksinimleri',
    titleEn: 'Cl. 4.2 Needs and Expectations of Interested Parties Including Climate & Regulatory Expectations',
    structuralHeadingTr: 'Müşteri, Düzenleyici Otorite ve Tedarik Zinciri İklim/ESG Beklentileri Kaydı',
    structuralHeadingEn: 'Interested Party Register Capturing Statutory, Customer & Climate-Related Requirements',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Müşteriler, düzenleyici kurumlar ve ilgili tarafların iklim/karbon/izlenebilirlik beklentilerini kapsayan Madde 4.2 izleme tablosu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide Cl. 4.2 interested parties register tracking customer, statutory, and climate/sustainability expectations.',
    severity: 'major',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-003',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 4.3 & Cl. 4.4',
    titleTr: 'Madde 4.3 & 4.4 KYS Kapsamının Belirlenmesi, Süreç Etkileşim Haritası ve Dijital İş Akışı',
    titleEn: 'Cl. 4.3 & 4.4 Determining QMS Scope, Process Interaction Matrix & Digital Process Governance',
    structuralHeadingTr: 'Kapsam Sınırları, Uygulanabilirlik Gerekçeleri ve Süreç KPI Sahiplikleri',
    structuralHeadingEn: 'Scope Boundaries, Justified Exclusions (if any) & Process KPI Ownership',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'KYS kapsam bildirimi, proses etkileşim haritası (girdi/çıktı/risk/KPI) ve hariç tutma gerekçeleri yönetim temsilcisi tarafından onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve QMS scope statement, process interaction turtle diagrams (inputs/outputs/KPIs), and any justified non-applicability rationale.',
    severity: 'major'
  },
  {
    id: 'QMS-004',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 5.1 (2026 Quality Culture & Ethics Pillar)',
    titleTr: 'Madde 5.1 Liderlik, Taahhüt, Kalite Kültürü ve Etik Davranışın Teşvik Edilmesi (2026 Revizyonu)',
    titleEn: 'Cl. 5.1 Leadership, Commitment, Quality Culture & Ethical Behavior Promotion (2026 Pillar)',
    structuralHeadingTr: 'Üst Yönetimin Kalite Kültürü, Etik Raporlama ve Müşteri Odaklılık Liderliği',
    structuralHeadingEn: 'Top Management Accountability for Quality Culture, Ethical Conduct & Speak-Up Climate',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (ISO 9001:2026 new mandatory focus on quality culture & ethical behavior)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 9001:2026 Madde 5.1 kapsamında Kalite Kültürü ve Etik Davranış Beyanı/Programı üst yönetim tarafından imzalanıp onaylanmalıdır.',
    evidenceLockPromptEn:
      'Top management must approve and sign the Quality Culture & Ethical Behavior Program Charter per ISO 9001:2026 Cl. 5.1.',
    severity: 'critical',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-005',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 5.2 & Cl. 5.3',
    titleTr: 'Madde 5.2 & 5.3 Kalite Politikası, Kurumsal Roller, Sorumluluklar ve Yetkiler',
    titleEn: 'Cl. 5.2 & 5.3 Quality Policy, Organizational Roles, Responsibilities & Authorities',
    structuralHeadingTr: 'Erişilebilir Kalite Politikası ve Güncel Görev/Yetki Matrisi (RACI)',
    structuralHeadingEn: 'Communicated Quality Policy & RACI Authority Matrix for Quality Conformity',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Güncel Kalite Politikası ile kalite uygunluğunu durdurma/onaylama yetkilerini içeren görev tanımları ve RACI matrisi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve current Quality Policy and organizational RACI authority matrix including stop-shipment authority.',
    severity: 'major'
  },
  {
    id: 'QMS-006',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 6.1.2 & Cl. 6.1.3 (Separated Risks & Opportunities)',
    titleTr: 'Madde 6.1.2 & 6.1.3 Riskler ve Fırsatların Ayrı Ele Alınması — İklim ve Tedarik Zinciri Dayanıklılığı (2026)',
    titleEn: 'Cl. 6.1.2 & Cl. 6.1.3 Separated Risk and Opportunity Actions Including Climate Resilience (2026)',
    structuralHeadingTr: 'Risklerin (6.1.2) ve Fırsatların (6.1.3) Karma Başlık Yerine Ayrı Kayıtlarla İzlenmesi',
    structuralHeadingEn: 'Formally Separated Risk (6.1.2) & Opportunity (6.1.3) Registers with Climate Resilience Actions',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (Cl. 6.1.2 Risks separated from Cl. 6.1.3 Opportunities)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 9001:2026 Madde 6.1.2 (Riskler) ve Madde 6.1.3 (Fırsatlar) artık ayrı ayrı değerlendirilmek zorundadır; ayrıştırılmış risk/fırsat matrisleri ve iklim kesinti aksiyonları eklenmelidir.',
    evidenceLockPromptEn:
      'Provide separately evaluated Risk (Cl. 6.1.2) and Opportunity (Cl. 6.1.3) registers incorporating climate/supply disruption actions.',
    severity: 'critical',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-007',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 6.2',
    titleTr: 'Madde 6.2 Kalite Hedefleri ve Bunlara Ulaşmak İçin Planlama (SMART KPI İzleme)',
    titleEn: 'Cl. 6.2 Quality Objectives and Planning to Achieve Them (SMART KPI Governance)',
    structuralHeadingTr: 'İlgili Fonksiyon/Seviyelerde Ölçülebilir Hedefler, Kaynaklar, Sorumlular ve Terminler',
    structuralHeadingEn: 'Measurable Quality Objectives Across Functions With Owners, Resources & Target Dates',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Departman bazlı ölçülebilir kalite hedefleri tablosu (mevcut durum, hedef, aksiyon, sorumlu, termin) üst yönetimce onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve departmental SMART quality objectives scorecard specifying baselines, targets, actions, owners, and deadlines.',
    severity: 'major'
  },
  {
    id: 'QMS-008',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 6.3',
    titleTr: 'Madde 6.3 Değişikliklerin Planlanması — KYS Bütünlüğü, Kaynak ve Risk Etki Analizi',
    titleEn: 'Cl. 6.3 Planning of Changes — QMS Integrity, Resource & Risk Impact Control',
    structuralHeadingTr: 'Planlı Yapısal/Süreç/Yazılım Değişikliklerinde Önceden Etki Analizi (MOC)',
    structuralHeadingEn: 'Pre-Implementation Management of Change (MOC) Impact Review',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'KYS üzerinde yapılan organizasyonel, teknolojik veya proses değişiklikleri için Madde 6.3 değişiklik etki değerlendirme ve onay kaydı sunulmalıdır.',
    evidenceLockPromptEn:
      'Submit Cl. 6.3 Management of Change (MOC) impact assessment and approval log for planned QMS/process changes.',
    severity: 'info'
  },
  {
    id: 'QMS-009',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 7.1.1 – Cl. 7.1.4',
    titleTr: 'Madde 7.1.1–7.1.4 Kaynaklar, Kişiler, Altyapı ve Proses İşletimi İçin Çevre (Fiziksel/Sosyal)',
    titleEn: 'Cl. 7.1.1–7.1.4 Resources, People, Infrastructure & Environment for Process Operation',
    structuralHeadingTr: 'Önleyici Bakım Planları, Bilgi Sistemleri Altyapısı ve Güvenli/Etik Çalışma Ortamı',
    structuralHeadingEn: 'Preventive Maintenance Schedules, IT Infrastructure & Safe/Non-Discriminatory Work Environment',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Üretim ekipmanları önleyici bakım planı, BT/altyapı yeterlilik kaydı ve proses çevre koşulları (sıcaklık, nem, ESD, ergonomi) izleme kanıtı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach preventive maintenance schedules, IT infrastructure capacity logs, and process environment monitoring evidence.',
    severity: 'info'
  },
  {
    id: 'QMS-010',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 7.1.5',
    titleTr: 'Madde 7.1.5 İzleme ve Ölçme Kaynakları — Akredite (ISO/IEC 17025) Kalibrasyon Kilidi',
    titleEn: 'Cl. 7.1.5 Monitoring and Measuring Resources — Accredited Calibration Traceability Lock',
    structuralHeadingTr: 'Ulusal/Uluslararası Standartlara İzlenebilir Kalibrasyon ve Sapma Halinde Geriye Dönük Etki',
    structuralHeadingEn: 'Metrological Traceability to SI Standards & Retroactive Evaluation on Out-of-Calibration Findings',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (100% active measurement devices within valid calibration interval)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Tüm ölçüm, test ve muayene cihazları (multimetre, hipot, kumpas, termokupl, manometre) için geçerli ISO/IEC 17025 akredite kalibrasyon sertifikaları yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload valid ISO/IEC 17025 accredited calibration certificates for all monitoring and measuring equipment used in conformity verification.',
    severity: 'critical'
  },
  {
    id: 'QMS-011',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 7.1.6',
    titleTr: 'Madde 7.1.6 Kurumsal Bilgi — Teknik Birikim, Öğrenilmiş Dersler ve Dijital Bilgi Koruma',
    titleEn: 'Cl. 7.1.6 Organizational Knowledge — Lessons Learned, Engineering Know-How & Retention',
    structuralHeadingTr: 'Kritik Uzmanlık Kaybını Önleyen Bilgi Tabanı ve Revizyon Bilgi Aktarımı',
    structuralHeadingEn: 'Captured Engineering Know-How, Failure Lessons Learned & Knowledge Transfer',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Ürün/proses bilgi tabanı, saha arıza dersleri (lessons learned) arşivi ve standart değişim takip mekanizması kanıtlanmalıdır.',
    evidenceLockPromptEn:
      'Provide evidence of organizational knowledge repository, field failure lessons learned, and standards-update tracking.',
    severity: 'info'
  },
  {
    id: 'QMS-012',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 7.2 & Cl. 7.3 (2026 Culture Awareness)',
    titleTr: 'Madde 7.2 & 7.3 Yetkinlik, Kalite Kültürü Farkındalığı ve Etik Davranış Bilinci',
    titleEn: 'Cl. 7.2 & 7.3 Competence, Quality Culture & Ethical Behavior Awareness (2026 Revision)',
    structuralHeadingTr: 'Eğitim/Yetkinlik Matrisi, Etkinlik Değerlendirmesi ve Kalite Politikası/Kültürü Farkındalığı',
    structuralHeadingEn: 'Role Competence Matrix, Training Effectiveness & Quality Culture/Ethics Awareness',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Personel yetkinlik matrisi, eğitim etkinlik değerlendirme kayıtları ve 2026 kalite kültürü/etik farkındalık bilgilendirme kanıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach personnel competence matrix, training effectiveness evaluations, and quality culture / ethical awareness briefing records.',
    severity: 'major',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-013',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 7.4 & Cl. 7.5 (2026 Digital Traceability)',
    titleTr: 'Madde 7.4 & 7.5 İletişim ve Dokümante Edilmiş Bilgi — Dijital İzlenebilirlik ve Veri Bütünlüğü',
    titleEn: 'Cl. 7.4 & 7.5 Communication & Documented Information — Digital Traceability & Integrity (2026)',
    structuralHeadingTr: 'Değişmez Kayıt Zinciri, Sürüm Kontrolü, Erişim Yetkilendirme ve Yedekleme Güvenliği',
    structuralHeadingEn: 'Tamper-Evident Digital Record Control, Versioning, Access Control & Backup Integrity',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (SHA-256 / immutable audit trail for digital documented information)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 9001:2026 Madde 7.5 kapsamında dijital dokümante edilmiş bilgilerin revizyon kontrolü, kriptografik/log bütünlüğü, erişim yetkisi ve yedekleme testi belgelenmelidir.',
    evidenceLockPromptEn:
      'Document digital documented-information version control, tamper-evident integrity, access control, and verified backup recovery per Cl. 7.5.',
    severity: 'major',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-014',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.1',
    titleTr: 'Madde 8.1 Operasyonel Planlama ve Kontrol — Kabul Kriterleri ve Dış Kaynaklı Proses Kontrolü',
    titleEn: 'Cl. 8.1 Operational Planning and Control — Process Criteria & Outsourced Process Governance',
    structuralHeadingTr: 'Üretim/Hizmet Kontrol Planları, Kaynak Tahsisi ve Planlanmamış Değişiklik İncelemesi',
    structuralHeadingEn: 'Operational Control Plans, Acceptance Criteria & Unintended Change Mitigation',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Ürün/hizmet gerçekleştirme kontrol planı, proses kabul kriterleri ve dış kaynaklı operasyonların kontrol yöntemi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve operational control plan defining product/service acceptance criteria and outsourced process controls.',
    severity: 'major'
  },
  {
    id: 'QMS-015',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.2',
    titleTr: 'Madde 8.2 Ürün ve Hizmetler İçin Şartlar — Müşteri ve Yasal/Mevzuat Şartlarının Gözden Geçirilmesi',
    titleEn: 'Cl. 8.2 Requirements for Products and Services — Customer & Statutory Contract Review',
    structuralHeadingTr: 'Sipariş Kabulü Öncesi Teknik Yapılabilirlik, CE/Mevzuat Gereksinimi ve Sözleşme Değişikliği',
    structuralHeadingEn: 'Pre-Commitment Technical Feasibility, Statutory/CE Requirement Check & Amendment Control',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Müşteri teknik şartnamesi, uygulanabilir yasal/CE mevzuat şartları ve sipariş/sözleşme gözden geçirme onay kayıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach customer specification review, statutory/regulatory requirement check, and signed order/contract review records.',
    severity: 'major'
  },
  {
    id: 'QMS-016',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.3',
    titleTr: 'Madde 8.3 Ürün ve Hizmetlerin Tasarımı ve Geliştirilmesi — Doğrulama, Geçerli Kılma ve Değişiklik Kontrolü',
    titleEn: 'Cl. 8.3 Design and Development — Planning, Reviews, Verification, Validation & Change Control',
    structuralHeadingTr: 'Tasarım Girdi-Çıktı İzlenebilirliği, Prototip Doğrulama Testleri ve Mühendislik Değişiklik Emri (ECO)',
    structuralHeadingEn: 'Design Input-to-Output Traceability, Prototype Verification/Validation & ECO Logs',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Tasarım gözden geçirme tutanakları, tasarım doğrulama (test/simülasyon) ve saha şartlarında geçerli kılma (validasyon) raporları ile ECO kayıtları yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload design review minutes, verification test reports, operational validation records, and Engineering Change Order (ECO) logs.',
    severity: 'critical'
  },
  {
    id: 'QMS-017',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.4',
    titleTr: 'Madde 8.4 Dışarıdan Tedarik Edilen Proses, Ürün ve Hizmetlerin Kontrolü — Tedarikçi Değerlendirme',
    titleEn: 'Cl. 8.4 Control of Externally Provided Processes, Products & Services — Supplier Risk & Evaluation',
    structuralHeadingTr: 'Onaylı Tedarikçi Listesi (AVL), Giriş Kalite Kontrol ve Periyodik Performans Puanlaması',
    structuralHeadingEn: 'Approved Vendor List (AVL), Incoming Inspection Criteria & Periodic Supplier Scoring',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Kritik bileşen/taşeron tedarikçiler için seçim, izleme, yıllık yeniden değerlendirme skor kartı ve giriş kalite kontrol (IQC) kayıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach supplier selection, Approved Vendor List, incoming inspection criteria, and periodic supplier performance scorecards.',
    severity: 'major'
  },
  {
    id: 'QMS-018',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.5.1 – Cl. 8.5.3',
    titleTr: 'Madde 8.5.1–8.5.3 Üretim/Hizmet Sunumu Kontrolü, Tanımlama/İzlenebilirlik ve Müşteri Mülkiyeti',
    titleEn: 'Cl. 8.5.1–8.5.3 Production & Service Provision Control, Identification/Traceability & Customer Property',
    structuralHeadingTr: 'İş Emri/Seri Numarası İzlenebilirliği, Özel Proses Validasyonu ve Müşteri Numunesi Koruması',
    structuralHeadingEn: 'Work-Order / Serial Number Traceability, Special Process Validation & Customer Property Protection',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Seri numarası/lot izlenebilirlik iş emri kayıtları, kaynak/kaplama gibi özel proses validasyonu ve müşteri/tedarikçi mülkiyeti hasar bildirim kayıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Provide serial/lot traceability traveler logs, special-process validation records, and customer/external-provider property control logs.',
    severity: 'major'
  },
  {
    id: 'QMS-019',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.5.4 – Cl. 8.5.6',
    titleTr: 'Madde 8.5.4–8.5.6 Muhafaza, Teslimat Sonrası Faaliyetler ve Üretim Değişikliklerinin Kontrolü',
    titleEn: 'Cl. 8.5.4–8.5.6 Preservation, Post-Delivery Activities & Control of Production Changes',
    structuralHeadingTr: 'Ambalajlama/Depolama/ESD Koruması, Garanti/Servis Geri Bildirimi ve Üretim Değişiklik Onayı',
    structuralHeadingEn: 'Handling/Packaging/ESD Preservation, Warranty/Field Service Feedback & Production Change Sign-Off',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Ürün muhafaza/ambalaj şartları, teslimat sonrası saha/garanti bakım döngüsü ve üretim hattı değişiklik yetkilendirme kayıtları sunulmalıdır.',
    evidenceLockPromptEn:
      'Document preservation/packaging standards, post-delivery warranty/field feedback loops, and authorized production change records.',
    severity: 'info'
  },
  {
    id: 'QMS-020',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.6',
    titleTr: 'Madde 8.6 Ürün ve Hizmetlerin Serbest Bırakılması (Final Kalite Onayı ve İzlenebilirlik)',
    titleEn: 'Cl. 8.6 Release of Products and Services (Authorized Conformity Verification & Sign-Off)',
    structuralHeadingTr: 'Planlanmış Tüm Testler Tamamlanmadan Sevkiyat Engeli ve Serbest Bırakan Yetkili İmza',
    structuralHeadingEn: 'Mandatory Release Gate Requiring Passing Inspection Records & Named Authorizing Signatory',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (Zero unverified shipment release)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Sevkiyat öncesi final muayene ve test kriterlerinin tamamının karşılandığını onaylayan yetkili kalite serbest bırakma (release) imzası eklenmelidir.',
    evidenceLockPromptEn:
      'Attach authorized final inspection & release sign-off proving all planned acceptance criteria were met prior to customer delivery.',
    severity: 'critical'
  },
  {
    id: 'QMS-021',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 8.7',
    titleTr: 'Madde 8.7 Uygun Olmayan Çıktıların Kontrolü — Karantina, Yeniden İşleme, Şartlı Kabul ve İmha',
    titleEn: 'Cl. 8.7 Control of Nonconforming Outputs — Segregation, Rework Verification & Customer Concession',
    structuralHeadingTr: 'Hatalı Ürün Tanımlama/Ayırma, Yeniden İşlem Sonrası Tekrar Muayene ve Müşteri İzni Kaydı',
    structuralHeadingEn: 'Nonconforming Segregation, Post-Rework Re-Verification & Documented Concession Authorities',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Uygun olmayan ürün tutanağı (NCR), karantina alanı kontrolü, yeniden işleme sonrası tekrar test kaydı ve varsa müşteri şartlı kabul (concession) onayı eklenmelidir.',
    evidenceLockPromptEn:
      'Provide Nonconformance Reports (NCR), physical/system quarantine logs, post-rework re-inspection results, and customer concession approvals.',
    severity: 'major'
  },
  {
    id: 'QMS-022',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 9.1',
    titleTr: 'Madde 9.1 İzleme, Ölçme, Analiz, Değerlendirme ve Müşteri Memnuniyeti İzleme',
    titleEn: 'Cl. 9.1 Monitoring, Measurement, Analysis, Evaluation & Customer Satisfaction Tracking',
    structuralHeadingTr: 'KYS Performans Göstergeleri Trend Analizi, Müşteri Algısı ve Süreç Etkinlik Verisi',
    structuralHeadingEn: 'QMS KPI Trend Analytics, Customer Perception Metrics & Process Conformity Data',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Müşteri memnuniyeti anket/şikayet/iade trend raporu ve süreç KPI analiz çıktıları sisteme yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload customer satisfaction trend analysis (surveys, complaints, returns) and QMS process KPI evaluation dashboards.',
    severity: 'major'
  },
  {
    id: 'QMS-023',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 9.2.1 & Cl. 9.2.2 (2026 Audit Objectives Focus)',
    titleTr: 'Madde 9.2.1 & 9.2.2 İç Tetkik Programı, Tetkik Hedeflerinin Tanımlanması ve Bağımsızlık (2026 Odağı)',
    titleEn: 'Cl. 9.2.1 & 9.2.2 Internal Audit Programme & Defined Audit Objectives (2026 Revision Focus)',
    structuralHeadingTr: 'Risk Tabanlı Tetkik Planı, Her Tetkik İçin Net Tetkik Hedefi ve Objektif Tarafsızlık',
    structuralHeadingEn: 'Risk-Based Audit Schedule, Explicit Per-Audit Objectives & Auditor Impartiality',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (ISO 9001:2026 Cl. 9.2.2 explicit audit objectives per audit cycle)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'ISO 9001:2026 Madde 9.2 uyarınca iç tetkik programı Madde 5.1.1 (Kalite Kültürü & Etik Davranış) değerlendirmesini ve Madde 4.1 iklim değişikliği güncellemelerini açıkça kapsamalıdır.',
    evidenceLockPromptEn:
      'Attach annual internal audit programme explicitly auditing Cl. 5.1.1 Quality Culture/Ethics and Cl. 4.1 climate change context updates per ISO 9001:2026 Cl. 9.2.',
    severity: 'critical',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-024',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 9.3 (2026 Management Review Inputs/Outputs)',
    titleTr: 'Madde 9.3 Yönetim Gözden Geçirmesi (YGG) — İklim, Kalite Kültürü ve Stratejik Girdi/Çıktılar',
    titleEn: 'Cl. 9.3 Management Review (YGG) — Climate, Quality Culture, Risk & Resource Decisions',
    structuralHeadingTr: 'Zorunlu Tüm YGG Girdi Maddeleri ve Kaynak/İyileştirme Kararlarını İçeren İmzalı YGG Tutanağı',
    structuralHeadingEn: 'Complete Statutory Management Review Inputs & Resource/Improvement Output Decisions',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true (9.3.2 mandatory inputs + 9.3.3 output action decisions)',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'İklim değişikliği etkileri, kalite kültürü göstergeleri, tetkik sonuçları, tedarikçi performansı ve kaynak ihtiyaçlarını içeren YGG raporu üst yönetim tarafından onaylanmalıdır.',
    evidenceLockPromptEn:
      'Top management must approve Management Review (YGG) minutes covering climate relevance, quality culture metrics, audit trends, supplier KPIs, and resource decisions.',
    severity: 'critical',
    effectiveFrom: '2026-09-16'
  },
  {
    id: 'QMS-025',
    domain: 'iso9001_2026',
    normativeCode: 'ISO 9001:2026',
    clauseCode: 'Cl. 10.1 – Cl. 10.3',
    titleTr: 'Madde 10.1–10.3 İyileştirme, Uygunsuzluk ve Düzeltici Faaliyet (DÖF/CAPA) ve Sürekli İyileştirme',
    titleEn: 'Cl. 10.1–10.3 Improvement, Nonconformity & Corrective Action (CAPA) & Continual Improvement',
    structuralHeadingTr: '5-Neden / Balık Kılçığı Kök Neden Analizi, Risk Güncelleme ve Etkinlik Doğrulama',
    structuralHeadingEn: 'Root-Cause Analysis (5-Why/Ishikawa), Risk Register Feedback & CAPA Effectiveness Closure',
    requiredInputParams: ['isoScope'],
    mathThresholdSummary: 'isoScope == true',
    predicate: ast.eq('isoScope', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Tüm iç tetkik ve müşteri şikayeti uygunsuzlukları için kök neden analizi, düzeltici faaliyet (CAPA) kapanışı ve etkinlik doğrulama kanıtları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach root-cause analysis logs, Corrective Action (CAPA) closure records, and post-implementation effectiveness verification.',
    severity: 'major'
  }
];
