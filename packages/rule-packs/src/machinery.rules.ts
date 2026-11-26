import { ast, type DomainRuleNode } from './types.js';

export const MACHINERY_RULES: DomainRuleNode<'machinery'>[] = [
  {
    id: 'MACH-001',
    domain: 'machinery',
    normativeCode: '2006/42/EC',
    clauseCode: 'Art. 1, Art. 5 & Annex I',
    titleTr: 'Makine Emniyeti Direktifi (2006/42/EC) — 20 Ocak 2027 Öncesi Geçiş Dönemi Kapsamı',
    titleEn: 'Machinery Directive (2006/42/EC) — Pre-2027-01-20 Transition Period Scope',
    structuralHeadingTr: 'Piyasaya Arz Tarihi Bazlı Makine Direktifi Uygunluk Çerçevesi',
    structuralHeadingEn: 'Market-Date Driven Machinery Directive Conformity Framework',
    requiredInputParams: ['hasMovingParts', 'isPartlyCompletedMachinery', 'marketDate'],
    mathThresholdSummary: 'hasMovingParts == true && !isPartlyCompletedMachinery && marketDate < "2027-01-20"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('isPartlyCompletedMachinery', false),
      ast.lt('marketDate', '2027-01-20')
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      '2006/42/EC Ek I Temel Sağlık ve Güvenlik Gerekleri (EHSR) kontrol listesi yetkili mühendis tarafından onaylanmalıdır; 20.01.2027 sonrası stoklarda (EU) 2023/1230 geçiş planı not edilmelidir.',
    evidenceLockPromptEn:
      '2006/42/EC Annex I Essential Health and Safety Requirements (EHSR) checklist must be signed off by an authorized engineer; note transition plan to (EU) 2023/1230 for units placed on the market on/after 2027-01-20.',
    severity: 'critical',
    supersededBy: '(EU) 2023/1230'
  },
  {
    id: 'MACH-002',
    domain: 'machinery',
    normativeCode: 'Regulation (EU) 2023/1230',
    clauseCode: 'Art. 2, Art. 10 & Annex III',
    titleTr: 'Yeni Makine Tüzüğü (EU) 2023/1230 — 20 Ocak 2027 Zorunlu Geçiş Kesim Noktası',
    titleEn: 'Machinery Regulation (EU) 2023/1230 — Mandatory 2027-01-20 Cutover',
    structuralHeadingTr: 'AB 2023/1230 Tam Makine Uygunluk Beyanı ve Dijital Dokümantasyon Yükümlülüğü',
    structuralHeadingEn: 'EU 2023/1230 Machinery Conformity Declaration and Digital Documentation Mandate',
    requiredInputParams: ['hasMovingParts', 'isPartlyCompletedMachinery', 'marketDate'],
    mathThresholdSummary: 'hasMovingParts == true && !isPartlyCompletedMachinery && marketDate >= "2027-01-20"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('isPartlyCompletedMachinery', false),
      ast.gte('marketDate', '2027-01-20')
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      '20.01.2027 ve sonrası piyasaya arz için 2006/42/EC yerine doğrudan (EU) 2023/1230 Ek III EHSR uyumu ve Ek V AB Uygunluk Beyanı revizyon onayı zorunludur.',
    evidenceLockPromptEn:
      'For market placement on or after 2027-01-20, compliance with (EU) 2023/1230 Annex III EHSR and Annex V EU Declaration of Conformity must replace 2006/42/EC.',
    severity: 'critical',
    effectiveFrom: '2027-01-20'
  },
  {
    id: 'MACH-003',
    domain: 'machinery',
    normativeCode: '2006/42/EC & (EU) 2023/1230',
    clauseCode: 'Annex II-B / Annex V-B',
    titleTr: 'Kısmen Tamamlanmış Makine — Kuruluş Beyanı (Declaration of Incorporation)',
    titleEn: 'Partly Completed Machinery — Declaration of Incorporation (Annex II-B / Annex V-B)',
    structuralHeadingTr: 'Kısmen Tamamlanmış Makine Montaj Talimatı ve İlgili Teknik Dosya Sınırı',
    structuralHeadingEn: 'Partly Completed Machinery Assembly Instructions and Relevant Technical File Scope',
    requiredInputParams: ['hasMovingParts', 'isPartlyCompletedMachinery'],
    mathThresholdSummary: 'hasMovingParts == true && isPartlyCompletedMachinery == true',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('isPartlyCompletedMachinery', true)
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Kısmen tamamlanmış makine üzerine CE işareti vurulmaz; bunun yerine Ek II-B / Ek V-B İmalatçı Beyanı ve montaj talimatı mühendislik onayı eklenmelidir.',
    evidenceLockPromptEn:
      'Do not affix CE marking under Machinery legislation to partly completed machinery; attach approved Annex II-B / Annex V-B Declaration of Incorporation and assembly instructions.',
    severity: 'critical'
  },
  {
    id: 'MACH-004',
    domain: 'machinery',
    normativeCode: '2006/42/EC Annex IV / (EU) 2023/1230 Annex I',
    clauseCode: 'Art. 12(3)-(4) / Art. 25',
    titleTr: 'Yüksek Riskli Makine Kategorisi — Onaylanmış Kuruluş (Notified Body) Zorunluluğu',
    titleEn: 'High-Risk Machinery Category — Mandatory Notified Body Conformity Assessment',
    structuralHeadingTr: 'Ek IV / Ek I (Bölüm A & B) Yüksek Riskli Makineler İçin Modül B/H Değerlendirmesi',
    structuralHeadingEn: 'Module B/H Conformity Assessment for Annex IV / Annex I High-Risk Machinery',
    requiredInputParams: ['hasMovingParts', 'isHighRiskAnnexI'],
    mathThresholdSummary: 'hasMovingParts == true && isHighRiskAnnexI == true',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('isHighRiskAnnexI', true)
    ),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'Yüksek riskli Ek IV / Ek I makine sınıfı tespit edildi. Akredite Onaylanmış Kuruluş (NB) AB Tip İnceleme Sertifikası (Modül B) veya Tam Kalite Güvencesi (Modül H) numarası girilmeden nihai uygunluk beyanı yayımlanamaz.',
    evidenceLockPromptEn:
      'High-risk Annex IV / Annex I machinery triggered. An accredited Notified Body EU-Type Examination Certificate (Module B) or Full Quality Assurance approval (Module H) reference is mandatory prior to DoC release.',
    severity: 'critical'
  },
  {
    id: 'MACH-005',
    domain: 'machinery',
    normativeCode: 'EN ISO 12100:2010',
    clauseCode: 'Cl. 5 & Cl. 6',
    titleTr: 'Makinelerde Güvenlik — Risk Değerlendirmesi ve 3 Adımlı Risk Azaltma Metodolojisi',
    titleEn: 'Safety of Machinery — Risk Assessment and Three-Step Risk Reduction Strategy',
    structuralHeadingTr: 'İteratif Tehlike Tanımlama, Özünde Güvenli Tasarım, Koruma ve Kullanım Bilgisi',
    structuralHeadingEn: 'Iterative Hazard Identification, Inherently Safe Design, Safeguarding, and Information for Use',
    requiredInputParams: ['hasMovingParts'],
    mathThresholdSummary: 'hasMovingParts == true (Severity x Probability risk reduction matrix)',
    predicate: ast.eq('hasMovingParts', true),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 12100 Madde 5-6 kapsamında mekanik, elektriksel, termal ve ergonomik tehlikeler için 3 adımlı risk azaltma matrisi risk değerlendirme sorumlusu tarafından imzalanmalıdır.',
    evidenceLockPromptEn:
      'EN ISO 12100 Cl. 5-6 three-step risk reduction matrix covering mechanical, electrical, thermal, and ergonomic hazards must be reviewed and approved.',
    severity: 'critical'
  },
  {
    id: 'MACH-006',
    domain: 'machinery',
    normativeCode: 'EN ISO 13849-1:2023',
    clauseCode: 'Cl. 4 & Annex A',
    titleTr: 'Kumanda Sistemlerinin Güvenlikle İlgili Kısımları (SRP/CS) — Gerekli Performans Düzeyi (PLr)',
    titleEn: 'Safety-Related Parts of Control Systems (SRP/CS) — Required Performance Level (PLr)',
    structuralHeadingTr: 'S (Şiddet), F (Maruziyet Sıklığı), P (Kaçınma Olasılığı) Risk Grafiği ile PLr Tayini',
    structuralHeadingEn: 'PLr Determination via S (Severity), F (Frequency), P (Possibility of Avoidance) Risk Graph',
    requiredInputParams: ['hasMovingParts', 'hasElectronicControl', 'isHighRiskAnnexI', 'powerKw'],
    mathThresholdSummary: 'hasMovingParts == true && (hasElectronicControl || isHighRiskAnnexI || powerKw > 0) -> PLr in {a..e}',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.eq('isHighRiskAnnexI', true),
        ast.gt('powerKw', 0)
      )
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Her güvenlik fonksiyonu (Acil Durdurma, Kapı Kilidi, Işık Perdesi) için S/F/P risk grafiği gerekçesi ve hedeflenen PLr (a–e) dokümante edilmelidir.',
    evidenceLockPromptEn:
      'Document S/F/P risk graph justification and target PLr (a–e) for every safety function (E-Stop, guard interlock, light curtain).',
    severity: 'critical'
  },
  {
    id: 'MACH-007',
    domain: 'machinery',
    normativeCode: 'EN ISO 13849-1:2023',
    clauseCode: 'Cl. 4.5 & Cl. 6',
    titleTr: 'SRP/CS Mimari Kategorisi, MTTFd, DCavg ve Ortak Nedenli Arıza (CCF >= 65) Doğrulaması',
    titleEn: 'SRP/CS Architecture Category, MTTFd, DCavg and CCF (>= 65 pts) Verification',
    structuralHeadingTr: 'SISTEMA / Güvenlik Devresi Kantitatif Performans Hesabı (PL >= PLr)',
    structuralHeadingEn: 'Quantitative Safety Circuit Calculation (SISTEMA) Verifying Achieved PL >= PLr',
    requiredInputParams: ['hasMovingParts', 'hasElectronicControl'],
    mathThresholdSummary: 'Achieved PL >= PLr; Category B/1/2/3/4; CCF score >= 65/100; MTTFd channel bounds',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('hasElectronicControl', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'SISTEMA veya eşdeğer EN ISO 13849-1 hesaplama raporu (bileşen B10d/MTTFd verileri, DCavg ve CCF >= 65 puan kanıtı) ve EN ISO 13849-2 hata enjeksiyon doğrulama tutanağı yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach SISTEMA or equivalent EN ISO 13849-1 quantitative report (B10d/MTTFd, DCavg, CCF >= 65 pts) and EN ISO 13849-2 fault-injection validation log.',
    severity: 'critical'
  },
  {
    id: 'MACH-008',
    domain: 'machinery',
    normativeCode: 'EN ISO 13850:2015',
    clauseCode: 'Cl. 4.1 - Cl. 4.4',
    titleTr: 'Acil Durdurma Fonksiyonu — Tasarım İlkeleri, Durdurma Kategorisi 0/1 ve Sıfırlama Kilidi',
    titleEn: 'Emergency Stop Function — Principles for Design, Stop Category 0/1 & Latching Reset',
    structuralHeadingTr: 'Kırmızı Mantar Buton / Sarı Zemin, Mekanik Kilitleme ve Zorunlu Yeniden Başlatma Engeli',
    structuralHeadingEn: 'Red Actuator on Yellow Background, Mechanical Latching and Deliberate Reset Requirement',
    requiredInputParams: ['hasMovingParts', 'isPartlyCompletedMachinery'],
    mathThresholdSummary: 'hasMovingParts == true && !isPartlyCompletedMachinery (Stop Cat 0 or Cat 1)',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('isPartlyCompletedMachinery', false)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Acil durdurma (E-Stop) devresi Kategori 0/1 duruş süresi ölçümü, manuel reset sonrası kendiliğinden çalışmama ve buton yerleşim testi raporlanmalıdır.',
    evidenceLockPromptEn:
      'Verify E-Stop Stop Category 0/1 stopping time measurement, non-automatic restart upon reset, and actuator accessibility test.',
    severity: 'critical'
  },
  {
    id: 'MACH-009',
    domain: 'machinery',
    normativeCode: 'EN ISO 13857:2019',
    clauseCode: 'Cl. 4.2 & Cl. 4.3',
    titleTr: 'Üst ve Alt Uzuvların Tehlike Bölgelerine Erişimini Önleyen Güvenlik Mesafeleri',
    titleEn: 'Safety Distances to Prevent Hazard Zones Being Reached by Upper and Lower Limbs',
    structuralHeadingTr: 'Açıklık Boyutu (e), Uzuv Erişim Mesafesi (sr) ve Koruyucu Bariyer Yüksekliği Tablosu',
    structuralHeadingEn: 'Aperture Opening (e), Limb Reach Distance (sr) and Barrier Height Verification',
    requiredInputParams: ['hasMovingParts'],
    mathThresholdSummary: 'Slot/square opening e (mm) vs minimum safety distance sr (mm) & barrier height >= 1400..2700 mm',
    predicate: ast.eq('hasMovingParts', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Koruyucu ızgara/açıklık boyutları ile hareketli tehlike noktası arasındaki mesafelerin EN ISO 13857 Tablo 1–7 değerlerini sağladığını gösteren boyutsal teknik çizim eklenmelidir.',
    evidenceLockPromptEn:
      'Provide dimensional engineering drawing proving guard aperture sizes and barrier heights satisfy EN ISO 13857 reach distance limits.',
    severity: 'major'
  },
  {
    id: 'MACH-010',
    domain: 'machinery',
    normativeCode: 'EN ISO 14120:2015',
    clauseCode: 'Cl. 5 & Cl. 6',
    titleTr: 'Sabit ve Hareketli Koruyucuların Tasarım ve Yapımına İlişkin Genel Gerekler',
    titleEn: 'General Requirements for Design and Construction of Fixed and Movable Guards',
    structuralHeadingTr: 'Tutulmuş Bağlantı Elemanları (Captive Fasteners), Darbe Dayanımı ve Görünürlük',
    structuralHeadingEn: 'Captive Fasteners for Fixed Guards, Impact Resistance and Hazard Containment',
    requiredInputParams: ['hasMovingParts'],
    mathThresholdSummary: 'hasMovingParts == true (Fixed guards require tool + captive fasteners; mechanical impact retention)',
    predicate: ast.eq('hasMovingParts', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Sabit koruyucuların yalnızca aletle açılabildiği, söküldüğünde bağlantı elemanlarının koruyucuda veya makinede sabit kaldığı (captive fastener) ve fırlama enerjisine dayandığı doğrulanmalıdır.',
    evidenceLockPromptEn:
      'Confirm fixed guards require a tool for removal, utilize captive fasteners, and meet structural impact/containment criteria.',
    severity: 'major'
  },
  {
    id: 'MACH-011',
    domain: 'machinery',
    normativeCode: 'EN ISO 14119:2025',
    clauseCode: 'Cl. 5 - Cl. 7 (Type 1–5 Interlocks & Fault Masking)',
    titleTr: 'Koruyucularla İlişkili Kilitleme (Interlock) Düzenekleri (Tip 1–5) ve Bypass/Hata Maskeleme Önleme',
    titleEn: 'Interlocking Devices Associated with Guards — Type 1–5 Coding, Anti-Defeat & Fault Masking',
    structuralHeadingTr: 'Tip 1–5 Interlock Seçimi (Anahtar Transferi Dahil), Hata Maskeleme Analizi ve Guard Locking',
    structuralHeadingEn: 'Type 1–5 Interlock Selection (Key Transfer), Fault Masking Control & Guard Locking',
    requiredInputParams: ['hasMovingParts', 'hasElectronicControl', 'isPartlyCompletedMachinery'],
    mathThresholdSummary: 'hasMovingParts == true && (hasElectronicControl || !isPartlyCompletedMachinery); T_stop > T_access => guard locking',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.eq('isPartlyCompletedMachinery', false)
      )
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 14119:2025 uyarınca hareketli koruyucu kapaklardaki interlock anahtarlarının Tip (1–5), kodlama seviyesi, seri kontak hata maskeleme analizi, defeat önleme ve duruş süresi kilitlemesi dokümante edilmelidir.',
    evidenceLockPromptEn:
      'Document movable guard interlock type (1–5), coding level, series-contact fault masking control, anti-defeat measures, and guard-locking justification per EN ISO 14119:2025.',
    severity: 'critical'
  },
  {
    id: 'MACH-012',
    domain: 'machinery',
    normativeCode: 'EN ISO 4413:2010',
    clauseCode: 'Cl. 5.2 - Cl. 5.4',
    titleTr: 'Hidrolik Akışkan Gücü Sistemleri — Basınç Tahliye, Hortum Patlama Koruması ve Akümülatör İzolasyonu',
    titleEn: 'Hydraulic Fluid Power Safety — Relief Valves, Hose Burst Sleeving & Accumulator Isolation',
    structuralHeadingTr: 'Hidrolik Devre Emniyet Valfi Ayarı (<= 1.1x Max Çalışma Basıncı) ve Enerji Boşaltma',
    structuralHeadingEn: 'Hydraulic Relief Valve Setting, Hose Whip Restraint and Stored Energy Depressurization',
    requiredInputParams: ['hasMovingParts', 'maxPressureBar'],
    mathThresholdSummary: 'hasMovingParts == true && maxPressureBar > 0.5',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.gt('maxPressureBar', 0.5)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Hidrolik devre şeması, basınç emniyet valfi açma basıncı testi, yüksek basınç hortum koruyucu kılıfları ve akümülatör otomatik deşarj doğrulaması sunulmalıdır.',
    evidenceLockPromptEn:
      'Provide hydraulic schematic, pressure relief valve calibration test, hose containment sleeving, and accumulator bleed-down verification.',
    severity: 'major'
  },
  {
    id: 'MACH-013',
    domain: 'machinery',
    normativeCode: 'EN ISO 4414:2010',
    clauseCode: 'Cl. 5.2 - Cl. 5.4',
    titleTr: 'Pnömatik Akışkan Gücü Sistemleri — Kilitlenebilir İzolasyon Valfi ve Kontrollü Basınç Tahliyesi',
    titleEn: 'Pneumatic Fluid Power Safety — Lockable Isolation Valve & Exhaust Control',
    structuralHeadingTr: 'Pnömatik Besleme Kesme/Boşaltma Valfi ve Egzoz Gürültü/Hareket Kontrolü',
    structuralHeadingEn: 'Pneumatic Supply Isolation/Dump Valve and Safe Actuation Recovery',
    requiredInputParams: ['hasMovingParts', 'maxPressureBar'],
    mathThresholdSummary: 'hasMovingParts == true && maxPressureBar > 0',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.gt('maxPressureBar', 0)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Pnömatik devre üzerinde kilitlenebilir ana kesme/egzoz tahliye valfi, yumuşak yol verme (soft-start) ve basınç kaybı/geri dönüşünde beklenmedik hareket olmaması kanıtlanmalıdır.',
    evidenceLockPromptEn:
      'Verify lockable pneumatic supply isolation/dump valve, soft-start behaviour, and absence of hazardous motion upon air loss or restoration.',
    severity: 'major'
  },
  {
    id: 'MACH-014',
    domain: 'machinery',
    normativeCode: 'EN ISO 11161:2007+A1:2010',
    clauseCode: 'Cl. 6 - Cl. 9',
    titleTr: 'Entegre Üretim Sistemleri (IMS) — Bölge Sınırları (Span of Control) ve Hat Güvenliği',
    titleEn: 'Integrated Manufacturing Systems (IMS) — Span of Control & Zone Interconnection Safety',
    structuralHeadingTr: 'Çok Makineli Hatlarda Bölgesel Acil Durdurma, Görev (Task) Analizi ve Arayüz Güvenliği',
    structuralHeadingEn: 'Multi-Machine Line Zone E-Stop, Task Analysis and Inter-Machine Safety Interfaces',
    requiredInputParams: ['hasMovingParts', 'isLargeScaleStationaryIndustrialTool', 'powerKw'],
    mathThresholdSummary: 'hasMovingParts == true && (isLargeScaleStationaryIndustrialTool == true || powerKw >= 15)',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('isLargeScaleStationaryIndustrialTool', true),
        ast.gte('powerKw', 15)
      )
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Entegre hat/büyük sabit endüstriyel sistemlerde görev bazlı tehlike analizi, acil durdurma etki alanı (span of control) haritası ve hat arayüz kilitleme matrisi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve task-based risk assessment, span-of-control E-Stop zone map, and inter-machine interface interlocking matrix for integrated manufacturing lines.',
    severity: 'major'
  },
  {
    id: 'MACH-015',
    domain: 'machinery',
    normativeCode: 'EN 60204-1:2018',
    clauseCode: 'Cl. 4 - Cl. 10',
    titleTr: 'Makinelerin Elektrik Donanımı — Genel Gereksinimler, Besleme Kesme ve Kumanda Devreleri',
    titleEn: 'Safety of Machinery — Electrical Equipment General Rules, Disconnection & Control Circuits',
    structuralHeadingTr: 'Makine Elektrik Panosu Tasarım Kuralları (AC >= 50 V veya DC >= 75 V)',
    structuralHeadingEn: 'Machinery Electrical Cabinet Architecture (AC >= 50 V or DC >= 75 V)',
    requiredInputParams: ['hasMovingParts', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: 'hasMovingParts == true && (voltageAc >= 50 || voltageDc >= 75)',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 60204-1 Madde 5–10 uyarınca ana şalter (kilitlenebilir), aşırı akım koruması, SELV/PELV kumanda gerilimi ve iletken renk kodlaması kontrol raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN 60204-1 Cl. 5–10 verification checklist covering lockable supply disconnect, overcurrent coordination, PELV/SELV control circuits, and wire color coding.',
    severity: 'critical'
  },
  {
    id: 'MACH-016',
    domain: 'machinery',
    normativeCode: 'EN 60204-1:2018',
    clauseCode: 'Cl. 8 & Cl. 18',
    titleTr: 'Makinelerin Elektrik Donanımı — Koruyucu Kuşaklama Sürekliliği, Yalıtım Direnci ve Gerilim Testleri',
    titleEn: 'Machinery Electrical Equipment — Continuity, Insulation Resistance (>= 1 MOhm) & Dielectric Tests',
    structuralHeadingTr: 'Madde 18 Zorunlu Elektriksel Doğrulama Test Bataryası (Makine Kapsamı)',
    structuralHeadingEn: 'Clause 18 Mandatory Electrical Verification Suite (Machinery Scope)',
    requiredInputParams: ['hasMovingParts', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: 'hasMovingParts == true && (voltageAc >= 50 || voltageDc >= 75); R_ins >= 1 MOhm @ 500V DC; U_test >= 2*Un or 1000V AC',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Her seri numarası için Madde 18.2 koruyucu topraklama sürekliliği, Madde 18.3 yalıtım direnci (>= 1 MOhm) ve Madde 18.4 gerilim dayanım test raporu seri no bazlı yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach serial-numbered test records for Cl. 18.2 protective bonding continuity, Cl. 18.3 insulation resistance (>= 1 MOhm), and Cl. 18.4 voltage withstand test.',
    severity: 'critical'
  },
  {
    id: 'MACH-017',
    domain: 'machinery',
    normativeCode: 'EN ISO 13855:2024',
    clauseCode: 'Cl. 5 & Cl. 6',
    titleTr: 'Koruyucu Tertibatların İnsan Vücudu Parçalarının Yaklaşma Hızına Göre Konumlandırılması',
    titleEn: 'Positioning of Safeguards with Respect to Approach Speeds of Parts of the Human Body',
    structuralHeadingTr: 'S = (K * T) + C Formülü ile Işık Perdesi / Çift El Kumanda / Lazer Tarayıcı Güvenlik Mesafesi',
    structuralHeadingEn: 'Light Curtain, Two-Hand Control & Laser Scanner Minimum Distance S = (K * T) + C',
    requiredInputParams: ['hasMovingParts', 'hasElectronicControl', 'isHighRiskAnnexI', 'machineSubType'],
    mathThresholdSummary: 'S = (K * T) + C; baseline Type-A/B general machinery without Annex I override',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('hasElectronicControl', true),
      ast.eq('isHighRiskAnnexI', false),
      ast.eq('machineSubType', 'general')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Optoelektronik koruyucular (AOPD/ışık perdesi), lazer tarayıcılar veya çift el kumandalar için ölçülmüş duruş süresi (T) bazlı S = (K*T)+C hesap belgesi eklenmelidir.',
    evidenceLockPromptEn:
      'Document S = (K * T) + C safety distance calculation based on measured overall stopping time T for AOPD/light curtains, laser scanners, or two-hand controls.',
    severity: 'major'
  },
  {
    id: 'MACH-018',
    domain: 'machinery',
    normativeCode: 'EN ISO 13854:2019',
    clauseCode: 'Cl. 4 & Table 1',
    titleTr: 'İnsan Vücudu Parçalarının Ezilmesini Önlemek İçin En Küçük Boşluklar',
    titleEn: 'Minimum Gaps to Avoid Crushing of Parts of the Human Body',
    structuralHeadingTr: 'Vücut/Kafa/El/Parmak/Ayak Bölgesi Minimum Açıklık Eşik Değerleri (mm)',
    structuralHeadingEn: 'Minimum Crushing Gap Thresholds for Body, Head, Hand, Finger and Foot (mm)',
    requiredInputParams: ['hasMovingParts'],
    mathThresholdSummary: 'Body >= 500 mm, Head >= 300 mm, Hand >= 100 mm, Finger >= 25 mm, Foot >= 120 mm (when accessible)',
    predicate: ast.eq('hasMovingParts', true),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Hareketli parçalar ile sabit şasi arasındaki sıkışma/ezilme noktalarının EN ISO 13854 minimum boşluk şartlarını sağladığı veya koruyucu ile engellendiği CAD doğrulamasıyla kanıtlanmalıdır.',
    evidenceLockPromptEn:
      'Provide CAD clearance verification confirming moving-to-fixed pinch zones meet EN ISO 13854 minimum crushing gaps or are physically guarded.',
    severity: 'major'
  },
  {
    id: 'MACH-019',
    domain: 'machinery',
    normativeCode: 'EN ISO 14122-1..-4:2016',
    clauseCode: 'Parts 1–4',
    titleTr: 'Makinelere Kalıcı Erişim Araçları — Platformlar, Korkuluklar, Merdivenler ve Sabit El Merdivenleri',
    titleEn: 'Permanent Means of Access to Machinery — Platforms, Guardrails, Stairs & Fixed Ladders',
    structuralHeadingTr: 'Yüksekte Çalışma Platformu Korkuluk Yüksekliği (>= 1100 mm) ve Kaymaz Yüzey Gereksinimi',
    structuralHeadingEn: 'Elevated Access Platform Guardrail Height (>= 1100 mm), Toe-Plate and Slip Resistance',
    requiredInputParams: ['hasMovingParts', 'isLargeScaleStationaryIndustrialTool', 'powerKw'],
    mathThresholdSummary: 'hasMovingParts == true && (isLargeScaleStationaryIndustrialTool || powerKw >= 10); guardrail >= 1100 mm, toe-plate >= 100 mm',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('isLargeScaleStationaryIndustrialTool', true),
        ast.gte('powerKw', 10)
      )
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Operatör/bakım platformları, merdiven eğimleri ve korkuluk yüksekliklerinin (>= 1100 mm, eteklik >= 100 mm) EN ISO 14122-1..4 ile uyumu teknik resimle belgelenmelidir.',
    evidenceLockPromptEn:
      'Document operator/maintenance walkways, stair inclinations, and guardrail dimensions (>= 1100 mm height, >= 100 mm toe-plate) per EN ISO 14122-1..4.',
    severity: 'info'
  },
  {
    id: 'MACH-020',
    domain: 'machinery',
    normativeCode: 'EN ISO 11201:2010 & EN ISO 3744:2010',
    clauseCode: 'Noise Emission Declaration',
    titleTr: 'Hava Yoluyla Yayılan Gürültü Emisyonu Ölçümü ve Kullanım Kılavuzu Beyanı (LpA / LwA)',
    titleEn: 'Airborne Noise Emission Measurement and Manual Declaration (LpA / LwA / LpCpeak)',
    structuralHeadingTr: 'İş İstasyonu Ses Basıncı (LpA > 70/80 dB(A)) ve Ses Gücü Seviyesi (LwA) Test Zorunluluğu',
    structuralHeadingEn: 'Workstation Emission Sound Pressure (LpA) and Sound Power Level (LwA) Measurement',
    requiredInputParams: ['hasMovingParts', 'isPartlyCompletedMachinery'],
    mathThresholdSummary: 'hasMovingParts == true && !isPartlyCompletedMachinery; declare LpA >= 70 dB(A) & LwA if LpA > 80 dB(A)',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('isPartlyCompletedMachinery', false)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Kalibreli sonometre ile EN ISO 11201/3744 uyarınca ölçülmüş operatör kulak seviyesi LpA, tepe LpCpeak ve ses gücü LwA değerleri kullanım kılavuzuna ve test raporuna işlenmelidir.',
    evidenceLockPromptEn:
      'Attach calibrated sound-level measurement report (LpA, LpCpeak, LwA) per EN ISO 11201/3744 and verify inclusion in user instructions.',
    severity: 'major'
  },
  {
    id: 'MACH-021',
    domain: 'machinery',
    normativeCode: 'Regulation (EU) 2023/1230',
    clauseCode: 'Annex III Sec. 1.1.9',
    titleTr: 'Bozulmaya Karşı Koruma ve Güvenlik Kumanda Sistemlerinin Siber Dayanıklılığı (2027+)',
    titleEn: 'Protection Against Corruption & Cybersecurity of Safety Control Circuits (2027+)',
    structuralHeadingTr: 'Donanım/Yazılım Müdahalesine, Zararlı Bağlantıya ve Yetkisiz Parametre Değişimine Karşı Koruma',
    structuralHeadingEn: 'Hardening Against Malicious or Accidental Corruption of Connected Safety Controls',
    requiredInputParams: ['hasMovingParts', 'hasSoftwareOrFirmware', 'hasElectronicControl', 'marketDate'],
    mathThresholdSummary: 'hasMovingParts && (hasSoftwareOrFirmware || hasElectronicControl) && marketDate >= "2027-01-20"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('hasSoftwareOrFirmware', true),
        ast.eq('hasElectronicControl', true)
      ),
      ast.gte('marketDate', '2027-01-20')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      '(EU) 2023/1230 Ek III 1.1.9 uyarınca güvenlik PLC/parametrelerine yetkisiz erişimi engelleyen kriptografik imza, erişim günlüğü ve ağ ayrıştırma sızma testi sunulmalıdır.',
    evidenceLockPromptEn:
      'Provide cryptographic firmware integrity evidence, access-control logging, and safety-network segmentation test report per (EU) 2023/1230 Annex III 1.1.9.',
    severity: 'critical',
    effectiveFrom: '2027-01-20'
  },
  {
    id: 'MACH-022',
    domain: 'machinery',
    normativeCode: 'Regulation (EU) 2023/1230',
    clauseCode: 'Annex III Sec. 1.2.1 & Annex I Part A',
    titleTr: 'Otonom / Yapay Zeka (AI) Tabanlı Kendi Kendini Geliştiren Güvenlik Davranışı Denetimi (2027+)',
    titleEn: 'Safety & Reliability of Autonomous / Self-Evolving AI Control Systems (2027+)',
    structuralHeadingTr: 'Öğrenen/Otonom Yazılımlarda Sınırlandırılmış Güvenli Çalışma Zarfları ve Zorunlu NB İncelemesi',
    structuralHeadingEn: 'Bounded Safe Operating Envelopes for Self-Evolving Software & Mandatory NB Review',
    requiredInputParams: ['hasAdaptiveAI'],
    mathThresholdSummary: 'hasAdaptiveAI == true — (EU) 2023/1230 Ek I Bölüm A Modül B / Notified Body Zorunlu',
    predicate: ast.eq('hasAdaptiveAI', true),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'Makine tamamen veya kısmen kendi kendine evrilen (AI/ML) davranışa sahip güvenlik bileşeni içeriyorsa (EU) 2023/1230 Ek I Bölüm A gereği Onaylanmış Kuruluş uygunluk değerlendirmesi zorunludur.',
    evidenceLockPromptEn:
      'If safety-related behaviour incorporates fully or partially self-evolving AI/ML logic, (EU) 2023/1230 Annex I Part A mandates Notified Body third-party conformity assessment.',
    severity: 'critical',
    effectiveFrom: '2027-01-20'
  },
  {
    id: 'MACH-023',
    domain: 'machinery',
    normativeCode: 'EN IEC 62061:2021',
    clauseCode: 'Cl. 5 - Cl. 8',
    titleTr: 'Programlanabilir Elektronik Güvenlik Kumanda Sistemlerinin Fonksiyonel Güvenliği (SIL / PFHD)',
    titleEn: 'Functional Safety of Electrical, Electronic and Programmable Control Systems (SIL / PFHD)',
    structuralHeadingTr: 'Güvenlik Yazılımı Yaşam Döngüsü (SRASW), SIL 1–3 Hedefi ve Donanım Hata Toleransı (HFT)',
    structuralHeadingEn: 'Safety-Related Application Software (SRASW) Lifecycle, SIL 1–3 & Hardware Fault Tolerance',
    requiredInputParams: ['hasMovingParts', 'hasSoftwareOrFirmware', 'hasElectronicControl'],
    mathThresholdSummary: 'hasMovingParts && hasSoftwareOrFirmware && hasElectronicControl; SIL 1..3 PFHD bounds',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('hasSoftwareOrFirmware', true),
      ast.eq('hasElectronicControl', true)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Güvenlik PLC veya gömülü yazılım mimarisi için EN IEC 62061 / IEC 61508 uyumlu yazılım doğrulama matrisi (SRASW spec, CRC checksum, SIL/PL çapraz haritası) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN IEC 62061 safety-related software verification matrix (SRASW specification, parameter CRC checksum, SIL/PFHD allocation).',
    severity: 'major'
  },
  {
    id: 'MACH-024',
    domain: 'machinery',
    normativeCode: '2006/42/EC Annex VII / (EU) 2023/1230 Annex IV',
    clauseCode: 'Annex VII-A / Annex IV-A',
    titleTr: 'Makine Teknik Dosyası Bütünlüğü, Bakım/Kullanım Talimatı ve 10 Yıl Saklama Taahhüdü',
    titleEn: 'Machinery Technical Construction File Completeness, Instructions & 10-Year Retention',
    structuralHeadingTr: 'Çizimler, Hesaplar, Test Raporları, Kılavuz Dili ve Piyasa Gözetim İbraz Hazırlığı',
    structuralHeadingEn: 'Engineering Drawings, Calculations, Test Records, User Manual Language & Market Surveillance Readiness',
    requiredInputParams: ['hasMovingParts', 'isPartlyCompletedMachinery'],
    mathThresholdSummary: 'hasMovingParts == true && !isPartlyCompletedMachinery (10-year retention from last unit manufactured)',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('isPartlyCompletedMachinery', false)
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Teknik dosya indeksinin (elektrik/hidrolik/pnömatik şemalar, risk analizi, test raporları, hedef pazar dilinde kullanım kılavuzu) eksiksiz olduğu ve 10 yıl saklanacağı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Confirm complete Technical File index (schematics, risk assessment, test reports, translated user manual) and 10-year archival commitment.',
    severity: 'major'
  },
  {
    id: 'MACH-025',
    domain: 'machinery',
    normativeCode: 'EN ISO 14118:2018',
    clauseCode: 'Cl. 4 - Cl. 6',
    titleTr: 'Beklenmedik Çalıştırmanın Önlenmesi — Enerji İzolasyonu ve Kilitleme/Etiketleme (LOTO)',
    titleEn: 'Prevention of Unexpected Start-Up — Energy Isolation and Lockout/Tagout (LOTO)',
    structuralHeadingTr: 'Elektrik, Hidrolik ve Pnömatik Tüm Enerji Kaynaklarında Sıfır Enerji Doğrulaması',
    structuralHeadingEn: 'Zero-Energy Isolation & Verification Across Electrical, Hydraulic and Pneumatic Sources',
    requiredInputParams: ['hasMovingParts', 'voltageAc', 'voltageDc', 'maxPressureBar'],
    mathThresholdSummary: 'hasMovingParts == true && (voltageAc >= 50 || voltageDc >= 75 || maxPressureBar > 0)',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75),
        ast.gt('maxPressureBar', 0)
      )
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Bakım ve temizlik müdahaleleri için asma kilitlenebilir enerji kesme noktaları, artık enerji boşaltma prosedürü ve LOTO etiketleme şeması eklenmelidir.',
    evidenceLockPromptEn:
      'Provide pad-lockable energy isolation points, stored energy dissipation procedure, and LOTO isolation diagram for maintenance interventions.',
    severity: 'major'
  },
  // V4.2 Harmonized Type-C Machinery Standards (MACH-026..MACH-035)
  {
    id: 'MACH-026',
    domain: 'machinery',
    normativeCode: 'EN 453:2014 (C-Type)',
    clauseCode: 'Cl. 5.2 – Cl. 5.4 (Dough & Food Mixers)',
    titleTr: 'Gıda & Hamur Yoğurma Makineleri (EN 453) — Kazan Kapağı İnterloku ve 0.5 sn Durma Süresi',
    titleEn: 'Food & Dough Mixers (EN 453) — Bowl Guard Interlock & <= 0.5s Tool Stopping Time',
    structuralHeadingTr: 'C-Tipi Gıda Mikseri Kazan Kapağı Sıfır Hız Kilidi, Sıçrama Bölgesi ve Durma Ölçümü',
    structuralHeadingEn: 'Type-C Mixer Interlocked Guard Opening Check, Finger Trap & Braking Distance Test',
    requiredInputParams: ['hasMovingParts', 'foodContact', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && (machineSubType == "food_mixer" || (foodContact && machineSubType == "general"))',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('machineSubType', 'food_mixer'),
        ast.and(ast.eq('foodContact', true), ast.eq('machineSubType', 'general'))
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 453 C-tipi mikser güvenlik standardı uyarınca kazan kapağı açıldığında karıştırıcı ucun durma süresi ve parmak/el erişim mesafesi testi raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach Type-C EN 453 mixer braking/stopping time measurement and bowl-lid guard interlock test verification report.',
    severity: 'critical'
  },
  {
    id: 'MACH-027',
    domain: 'machinery',
    normativeCode: 'EN 454:2014 (C-Type)',
    clauseCode: 'Cl. 5 & Cl. 6 (Planetary Mixers)',
    titleTr: 'Planeter Karıştırıcı ve Çırpma Makineleri (EN 454) — Kazan Kaldırma & Aşırı Akım Kilidi',
    titleEn: 'Planetary Mixers (EN 454) — Bowl-Lift Interlock, Tool Guarding & Two-Hand Setup Control',
    structuralHeadingTr: 'C-Tipi Planeter Çırpıcı Kazan Konum Sensörü ve Sıçrama/Sıkışma Koruması',
    structuralHeadingEn: 'Type-C Planetary Mixer Bowl-in-Position Switch & Nip-Point Guarding Verification',
    requiredInputParams: ['hasMovingParts', 'foodContact', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && (machineSubType == "food_mixer" || (foodContact && machineSubType == "general"))',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('machineSubType', 'food_mixer'),
        ast.and(ast.eq('foodContact', true), ast.eq('machineSubType', 'general'))
      )
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN 454 uyarınca çıkarılabilir kazan ve aparat kilit anahtarı şeması, iki elle kumanda/kazan kilidi doğrulama kaydı eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN 454 planetary bowl-presence interlock schematic and tool entrapment guard verification record.',
    severity: 'major'
  },
  {
    id: 'MACH-028',
    domain: 'machinery',
    normativeCode: 'EN 12505:2000+A1:2009 (C-Type)',
    clauseCode: 'Cl. 5 (Centrifuges for Food)',
    titleTr: 'Gıda İşleme Santrifüjleri (EN 12505) — Sıfır Hız Kapak Kilidi & Dengesizlik Sensörü',
    titleEn: 'Food Processing Centrifuges (EN 12505) — Zero-Speed Lid Interlock & Unbalance Cutoff',
    structuralHeadingTr: 'C-Tipi Yüksek Devirli Tambur Muhafazası, Titreşim Kesici ve Acil Fren',
    structuralHeadingEn: 'Type-C High-Energy Drum Containment, Vibration Switch & Standstill Guard Interlock',
    requiredInputParams: ['hasMovingParts', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && machineSubType == "centrifuge"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubType', 'centrifuge')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 12505 kapsamında rotor patlama/muhafaza dayanım hesabı, dengesizlik titreşim kesici testi ve sıfır hız kapak kilit doğrulaması sunulmalıdır.',
    evidenceLockPromptEn:
      'Provide EN 12505 drum containment calculation, unbalance vibration trip test, and zero-speed lid interlock verification.',
    severity: 'critical'
  },
  {
    id: 'MACH-029',
    domain: 'machinery',
    normativeCode: 'EN 13951:2012 (C-Type)',
    clauseCode: 'Cl. 4 – Cl. 6 (Liquid Pumps)',
    titleTr: 'Sıvı Pompaları ve Pompa Üniteleri (EN 13951) — Kaplin Koruyucu, Kuru Çalışma ve Hijyen',
    titleEn: 'Liquid Pumps & Pump Units (EN 13951) — Coupling Guard, Hydrostatic Strength & CIP Drain',
    structuralHeadingTr: 'C-Tipi Pompa Şaft/Kaplin Muhafazası, Tahliye Güvenliği ve Termal Koruma',
    structuralHeadingEn: 'Type-C Liquid Pump Shaft Coupling Guarding, Overpressure Relief & Thermal Protection',
    requiredInputParams: ['hasMovingParts', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && machineSubType == "liquid_pump"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubType', 'liquid_pump')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 13951 uyarınca pompa kaplin/mil koruyucu dayanımı ve maksimum çalışma basıncında gövde sızdırmazlık/kavitasyon koruma raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 13951 coupling guard mechanical strength and maximum working pressure casing proof test report.',
    severity: 'major'
  },
  {
    id: 'MACH-030',
    domain: 'machinery',
    normativeCode: 'EN 415-1:2014 & EN 415-10 (C-Type)',
    clauseCode: 'Cl. 5 (Packaging Machines)',
    titleTr: 'Ambalaj ve Dolum Makineleri (EN 415) — Tünel Koruyucu, Film Kesme Bıçağı & Işık Perdesi',
    titleEn: 'Packaging Machinery Safety (EN 415) — Infeed/Discharge Tunnel Guards & Heat-Seal Interlocks',
    structuralHeadingTr: 'C-Tipi Paketleme Hattı Sıcak Çene, Kesme Bıçağı ve Muting Işık Perdesi',
    structuralHeadingEn: 'Type-C Packaging Tunnel Guards, Heat-Sealing Thermal Protection & AOPD Muting Checks',
    requiredInputParams: ['hasMovingParts', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && machineSubType == "packaging"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubType', 'packaging')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 415 uyarınca besleme/çıkış tüneli erişim açıklığı ölçümü, sıcak yapıştırma çenesi ve ışık perdesi tepki/durma süresi doğrulaması yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload EN 415 infeed tunnel opening measurements, heated-jaw guarding, and AOPD stopping-time verification.',
    severity: 'critical'
  },
  {
    id: 'MACH-031',
    domain: 'machinery',
    normativeCode: 'EN ISO 10218-1:2025 & EN ISO 10218-2 (C-Type)',
    clauseCode: 'Cl. 5 (Industrial & Collaborative Robots)',
    titleTr: 'Endüstriyel Robotlar ve Kolaboratif Hücreler (EN ISO 10218) — Kuvvet/Güç Sınırlama & Güvenli Bölge',
    titleEn: 'Industrial Robots & Cobots (EN ISO 10218) — PFL Biomechanical Limits & Cell Safety Integration',
    structuralHeadingTr: 'C-Tipi Robot Hücresi Emniyetli Hız/Alan İzleme, Tutucu Bırakma Koruması ve Validasyon',
    structuralHeadingEn: 'Type-C Robot Cell Safe Monitored Speed/Zone, Gripper Loss-of-Energy & Force-Pressure Tests',
    requiredInputParams: ['hasMovingParts', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && machineSubType == "robot_cobot"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubType', 'robot_cobot')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 10218-1/-2 (ve ISO/TS 15066 cobot temas kuvvet/basınç ölçümü) hücre entegrasyon doğrulama raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 10218-1/-2 robot cell safety integration report and ISO/TS 15066 force/pressure measurement if collaborative.',
    severity: 'critical'
  },
  {
    id: 'MACH-032',
    domain: 'machinery',
    normativeCode: 'EN 619:2022 (C-Type)',
    clauseCode: 'Cl. 5 (Continuous Handling Conveyors)',
    titleTr: 'Bantlı ve Rulolu Konveyör Sistemleri (EN 619) — Çekme Teli, Kapma Noktası & Transfer Koruması',
    titleEn: 'Continuous Mechanical Handling Equipment (EN 619) — Nip-Point Guards & Pull-Wire E-Stops',
    structuralHeadingTr: 'C-Tipi Konveyör Kuyruk/Baş Tambur Sıkışma Koruması ve İpli Acil Durdurma Doğrulaması',
    structuralHeadingEn: 'Type-C Conveyor Head/Tail Roller Nip-Point Enclosures & Emergency Pull-Cord Coverage',
    requiredInputParams: ['hasMovingParts', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && machineSubType == "conveyor"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubType', 'conveyor')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN 619 uyarınca tahrik/kuyruk tamburu sıkışma noktası kapamaları ve konveyör boyu ipli acil durdurma şeması doğrulanmalıdır.',
    evidenceLockPromptEn:
      'Verify EN 619 nip-point/shear-point guarding across rollers/transfers and pull-wire emergency stop reachability.',
    severity: 'major'
  },
  {
    id: 'MACH-033',
    domain: 'machinery',
    normativeCode: 'EN 12012-1:2018 (C-Type)',
    clauseCode: 'Cl. 4 & Cl. 5 (Size Reduction Shredders)',
    titleTr: 'Kırma / Parçalama / Öğütme Makineleri (EN 12012) — Bıçak Atalet Kilidi & Geri Tepme Koruması',
    titleEn: 'Size Reduction Shredders & Granulators (EN 12012) — Rotor Inertia Lock & Ejection Shielding',
    structuralHeadingTr: 'C-Tipi Parçalayıcı Yüksek Atalet Rotor Kilidi, Hazne Yüksekliği ve Malzeme Geri Fırlama Perdesi',
    structuralHeadingEn: 'Type-C Shredder High-Inertia Run-Down Lock, Hopper Guard Geometry & Ejection Baffles',
    requiredInputParams: ['hasMovingParts', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && machineSubType == "shredder"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubType', 'shredder')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 12012-1 kapsamındaki besleme hunisi erişim mesafesi, rotor durma kilidi (zero-speed) ve geri sıçrama perde testi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 12012-1 hopper reach-dimension audit, rotor standstill interlock proof, and ejection curtain verification.',
    severity: 'critical'
  },
  {
    id: 'MACH-034',
    domain: 'machinery',
    normativeCode: 'EN ISO 16092-1:2018 & Part 2/3 (C-Type)',
    clauseCode: 'Cl. 5 (Hydraulic / Mechanical Presses)',
    titleTr: 'Hidrolik ve Mekanik Presler (EN ISO 16092) — Çift Valf, Çift El Kumanda & Fazla Durma İzleme',
    titleEn: 'Presses Safety (EN ISO 16092) — Monitored Dual Safety Valves, Overrun Detection & Two-Hand Control',
    structuralHeadingTr: 'C-Tipi Pres Koçbaşı Tutucu, Tip III-C Çift El Kumanda ve Emniyetli Durma Mesafesi',
    structuralHeadingEn: 'Type-C Press Ram Restraint, Type III-C Two-Hand Control & Monitored Safety Valve Redundancy',
    requiredInputParams: ['hasMovingParts', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && machineSubType == "press"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubType', 'press')
    ),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'EN ISO 16092 uyarınca çift emniyet valfi izleme devresi, koçbaşı fren aşımı ölçümü ve (Ek I yüksek risk kapsamında) Modül B tip inceleme belgesi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 16092 dual-valve cross-monitoring proof, overrun stopping-time verification, and Annex I NB Module B where applicable.',
    severity: 'critical'
  },
  {
    id: 'MACH-035',
    domain: 'machinery',
    normativeCode: 'EN ISO 13855:2024',
    clauseCode: 'Cl. 5 – Cl. 9 (Safety Distance & AOPD)',
    titleTr: 'Güvenlik Cihazlarının Yaklaşma Hızına Göre Konumlandırılması (EN ISO 13855 · S = K×T + C)',
    titleEn: 'Positioning of Safeguards w.r.t. Approach Speeds of Parts of the Human Body (EN ISO 13855)',
    structuralHeadingTr: 'Işık Perdesi, Tarayıcı ve Çift El Kumanda İçin Durma Süresi & Güvenlik Mesafesi Hesabı',
    structuralHeadingEn: 'Stopping Time & Minimum Safety Distance Calculation (S = K*T + C) for Opto-Electronic Guards',
    requiredInputParams: ['hasMovingParts', 'isHighRiskAnnexI', 'machineSubType'],
    mathThresholdSummary: 'hasMovingParts && (isHighRiskAnnexI || machineSubType != "general"); K=1600/2000 mm/s',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(
        ast.eq('isHighRiskAnnexI', true),
        ast.neq('machineSubType', 'general')
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 13855:2024 formülü (S = K*T + C) ile ölçülmüş toplam makine durma süresi T ve emniyet cihazı montaj mesafesi doğrulama raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN ISO 13855:2024 measured machine stopping time T and safety distance verification report (S = K*T + C).',
    severity: 'critical'
  }
];
