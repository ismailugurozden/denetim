import { ast, type DomainRuleNode } from './types.js';

export const ELECTRICAL_RULES: DomainRuleNode<'electrical'>[] = [
  {
    id: 'ELEC-001',
    domain: 'electrical',
    normativeCode: '2014/35/EU (LVD)',
    clauseCode: 'Art. 1 & Annex II',
    titleTr: 'Alçak Gerilim Direktifi (LVD) Kapsam ve Karşılıklı Dışlama Kuralı (50–1000 V AC / 75–1500 V DC)',
    titleEn: 'Low Voltage Directive (LVD) Scope & Mutual Exclusion Gate (50–1000 V AC / 75–1500 V DC)',
    structuralHeadingTr: 'Makine veya Telsiz Ekipmanı Olmayan Elektrikli Cihazlar İçin LVD Aktivasyonu',
    structuralHeadingEn: 'LVD Activation Exclusively for Non-Machinery, Non-Radio Electrical Equipment',
    requiredInputParams: ['hasMovingParts', 'hasAdaptiveAI', 'hasRadioModule', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: '!hasMovingParts && !hasAdaptiveAI && !hasRadioModule && (voltageAc >= 50 || voltageDc >= 75)',
    predicate: ast.and(
      ast.eq('hasMovingParts', false),
      ast.eq('hasAdaptiveAI', false),
      ast.eq('hasRadioModule', false),
      ast.or(
        ast.and(ast.gte('voltageAc', 50), ast.lte('voltageAc', 1000)),
        ast.and(ast.gte('voltageDc', 75), ast.lte('voltageDc', 1500))
      )
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Ürün hareketli makine parçası ve radyo modülü içermediğinden LVD 2014/35/EU AB Uygunluk Beyanında bağımsız direktif olarak listelenir; kapsam doğrulaması onaylanmalıdır.',
    evidenceLockPromptEn:
      'Product has no moving machinery parts and no radio module; confirm independent listing of 2014/35/EU (LVD) in the EU Declaration of Conformity.',
    severity: 'critical'
  },
  {
    id: 'ELEC-002',
    domain: 'electrical',
    normativeCode: '2014/35/EU (LVD)',
    clauseCode: 'Annex I Sec. 1–3',
    titleTr: 'LVD Ek I Temel Güvenlik Hedefleri — Elektrik Çarpması, Termal ve Mekanik Tehlike Koruması',
    titleEn: 'LVD Annex I Principal Safety Objectives — Electric Shock, Thermal & Mechanical Protection',
    structuralHeadingTr: 'Temel Yalıtım, Kaçak Akım, Sıcaklık Artışı ve Yangın Yayılımı Önlemleri',
    structuralHeadingEn: 'Basic/Reinforced Insulation, Leakage Current, Temperature Rise & Fire Enclosure Checks',
    requiredInputParams: ['hasMovingParts', 'hasAdaptiveAI', 'hasRadioModule', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: '!hasMovingParts && !hasAdaptiveAI && !hasRadioModule && (voltageAc >= 50 || voltageDc >= 75)',
    predicate: ast.and(
      ast.eq('hasMovingParts', false),
      ast.eq('hasAdaptiveAI', false),
      ast.eq('hasRadioModule', false),
      ast.or(
        ast.and(ast.gte('voltageAc', 50), ast.lte('voltageAc', 1000)),
        ast.and(ast.gte('voltageDc', 75), ast.lte('voltageDc', 1500))
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Akredite laboratuvar LVD test raporu (temas akımı, dielektrik dayanım, anormal çalışma ve ısınma testi) referans numarası girilmelidir.',
    evidenceLockPromptEn:
      'Enter accredited laboratory LVD test report reference covering touch current, dielectric strength, abnormal operation, and thermal rise.',
    severity: 'critical'
  },
  {
    id: 'ELEC-003',
    domain: 'electrical',
    normativeCode: '2014/30/EU (EMC)',
    clauseCode: 'Art. 1 & Art. 2',
    titleTr: 'Elektromanyetik Uyumluluk Direktifi (EMC) Kapsamı — RED İle Karşılıklı Dışlama',
    titleEn: 'Electromagnetic Compatibility Directive (EMC) Scope — Mutual Exclusion with RED',
    structuralHeadingTr: 'Radyo Modülü Bulunmayan Aktif Elektronik/Elektrikli Sistemler İçin EMC Zorunluluğu',
    structuralHeadingEn: 'EMC Applicability for Non-Radio Active Electronic and Electrical Apparatus',
    requiredInputParams: ['hasRadioModule', 'hasElectronicControl', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: '!hasRadioModule && (hasElectronicControl || voltageAc >= 50 || voltageDc >= 12)',
    predicate: ast.and(
      ast.eq('hasRadioModule', false),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 12)
      )
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Cihazda radyo vericisi/alıcısı bulunmadığından 2014/30/EU EMC Direktifi aktif olarak DoC belgesine dahil edilir; EMC değerlendirme kapsamı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Without a radio transceiver, 2014/30/EU (EMC) applies directly to the EU Declaration of Conformity; approve EMC apparatus assessment scope.',
    severity: 'critical'
  },
  {
    id: 'ELEC-004',
    domain: 'electrical',
    normativeCode: '2014/30/EU (EMC)',
    clauseCode: 'Annex I & Annex II',
    titleTr: 'EMC Ek I Temel Gerekler — İletilen/Işıyan Bozulma Sınırları ve Bağışıklık Değerlendirmesi',
    titleEn: 'EMC Annex I Essential Requirements — Conducted/Radiated Emission & Immunity Assessment',
    structuralHeadingTr: 'Elektromanyetik Ortam Sınıflandırması ve EMC Teknik Dosya Raporu',
    structuralHeadingEn: 'Electromagnetic Environment Classification & EMC Technical Assessment Record',
    requiredInputParams: ['hasRadioModule', 'hasElectronicControl', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: '!hasRadioModule && (hasElectronicControl || voltageAc >= 50 || voltageDc >= 12)',
    predicate: ast.and(
      ast.eq('hasRadioModule', false),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 12)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EMC laboratuvar ölçüm raporu (CISPR/EN 55011 veya EN 55032 emisyon + ESD/EFT/Surge/Radiated bağışıklık) yüklenmelidir.',
    evidenceLockPromptEn:
      'Attach EMC test report covering conducted/radiated emissions and ESD, EFT, surge, and radiated RF immunity.',
    severity: 'critical'
  },
  {
    id: 'ELEC-005',
    domain: 'electrical',
    normativeCode: '2011/65/EU & (EU) 2015/863 (RoHS 3)',
    clauseCode: 'Art. 2(4)(d) & Annex II',
    titleTr: 'RoHS 3 Tehlikeli Madde Kısıtlaması (10 Madde) ve Büyük Sabit Endüstriyel Takım (LSSIT) İstisnası',
    titleEn: 'RoHS 3 Substance Restriction (10 Substances) with LSSIT Exclusion Gate',
    structuralHeadingTr: 'Pb, Hg, Cr6+, PBB, PBDE (<= 0.1%), Cd (<= 0.01%) ve 4 Ftalat Uyum Kontrolü',
    structuralHeadingEn: 'Homogeneous Material Thresholds for Pb, Hg, Cr(VI), PBB, PBDE, Cd & 4 Phthalates',
    requiredInputParams: ['hasElectronicControl', 'voltageAc', 'voltageDc', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '(hasElectronicControl || voltageAc > 0 || voltageDc > 0) && !isLargeScaleStationaryIndustrialTool; Cd <= 0.01%, others <= 0.1% w/w',
    predicate: ast.and(
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gt('voltageAc', 0),
        ast.gt('voltageDc', 0)
      ),
      ast.eq('isLargeScaleStationaryIndustrialTool', false)
    ),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'BOM üzerindeki her elektriksel/elektronik parça için RoHS 3 (2011/65/EU + (EU) 2015/863) tedarikçi uygunluk beyanı veya XRF/ICP-MS laboratuvar sertifikası bağlanmalıdır.',
    evidenceLockPromptEn:
      'Link RoHS 3 (2011/65/EU + (EU) 2015/863) supplier declarations or XRF/ICP-MS test certificates for all electrical/electronic BOM items.',
    severity: 'critical'
  },
  {
    id: 'ELEC-006',
    domain: 'electrical',
    normativeCode: 'EN IEC 63000:2018 (replaces EN 50581)',
    clauseCode: 'Cl. 4.2 & Cl. 4.3',
    titleTr: 'RoHS Teknik Dokümantasyonu — Malzeme Risk Değerlendirmesi ve Tedarikçi Beyanı Doğrulaması',
    titleEn: 'RoHS Technical Documentation — Material Risk Assessment & Supplier Declaration Control',
    structuralHeadingTr: 'EN 50581 Yerine EN IEC 63000:2018 Tabanlı BOM Risk Derecelendirme Matrisi',
    structuralHeadingEn: 'EN IEC 63000:2018 (Superseding EN 50581) BOM Material Risk Matrix',
    requiredInputParams: ['hasElectronicControl', 'voltageAc', 'voltageDc', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '(hasElectronicControl || voltageAc > 0 || voltageDc > 0) && !isLargeScaleStationaryIndustrialTool',
    predicate: ast.and(
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gt('voltageAc', 0),
        ast.gt('voltageDc', 0)
      ),
      ast.eq('isLargeScaleStationaryIndustrialTool', false)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN IEC 63000:2018 (mülga EN 50581 yerine) kapsamında yüksek/düşük riskli bileşenlerin tedarikçi güvenilirlik değerlendirmesi ve belge geçerlilik arşivi eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN IEC 63000:2018 (replacing withdrawn EN 50581) BOM substance risk assessment and verified supplier declaration repository.',
    severity: 'major'
  },
  {
    id: 'ELEC-007',
    domain: 'electrical',
    normativeCode: 'EN 60204-1:2018',
    clauseCode: 'Cl. 18.2 (Test 1)',
    titleTr: 'Koruyucu Kuşaklama (Topraklama) Devresi Süreklilik Doğrulaması',
    titleEn: 'Verification of Continuity of the Protective Bonding Circuit (PE Continuity)',
    structuralHeadingTr: 'PE Terminali İle Tüm Erişilebilir İletken Gövde Parçaları Arası Gerilim Düşümü / Direnç Testi',
    structuralHeadingEn: 'Earth Continuity Voltage Drop / Resistance Verification Across Exposed Conductive Parts',
    requiredInputParams: ['voltageAc', 'voltageDc', 'hasMovingParts', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '(voltageAc >= 50 || voltageDc >= 75) && (hasMovingParts || isLargeScaleStationaryIndustrialTool); I_test >= 10 A AC/DC, U_drop <= table limit',
    predicate: ast.and(
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      ),
      ast.or(
        ast.eq('hasMovingParts', true),
        ast.eq('isLargeScaleStationaryIndustrialTool', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 60204-1 Madde 18.2 Test 1 uyarınca >= 10 A test akımıyla ölçülen PE süreklilik direnç/gerilim düşümü tablosu ve kalibre cihaz seri no kaydı yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload EN 60204-1 Cl. 18.2 Test 1 protective bonding continuity log (>= 10 A test current) with calibrated instrument serial number.',
    severity: 'critical'
  },
  {
    id: 'ELEC-008',
    domain: 'electrical',
    normativeCode: 'EN 60204-1:2018',
    clauseCode: 'Cl. 18.3',
    titleTr: 'Güç Devresi İle Koruyucu Kuşaklama Arası Yalıtım Direnci Testi (>= 1 MOhm @ 500 V DC)',
    titleEn: 'Insulation Resistance Test Between Live Conductors and Protective Bonding (>= 1 MOhm)',
    structuralHeadingTr: '500 V DC Test Geriliminde Minimum 1 MOhm Yalıtım Direnci Ölçüm Zorunluluğu',
    structuralHeadingEn: 'Mandatory Minimum 1 MOhm Insulation Resistance Verification at 500 V DC',
    requiredInputParams: ['voltageAc', 'voltageDc', 'hasMovingParts', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '(voltageAc >= 50 || voltageDc >= 75) && (hasMovingParts || isLargeScaleStationaryIndustrialTool); R_ins >= 1.0 MOhm @ 500 V DC',
    predicate: ast.and(
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      ),
      ast.or(
        ast.eq('hasMovingParts', true),
        ast.eq('isLargeScaleStationaryIndustrialTool', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 60204-1 Madde 18.3 uyarınca faz-toprak arası 500 V DC altında ölçülmüş >= 1 MOhm yalıtım direnci test raporu (SPD/filtre ayrımı notuyla) eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN 60204-1 Cl. 18.3 insulation resistance record (>= 1 MOhm at 500 V DC) noting surge-arrester disconnection where applicable.',
    severity: 'critical'
  },
  {
    id: 'ELEC-009',
    domain: 'electrical',
    normativeCode: 'EN 60204-1:2018',
    clauseCode: 'Cl. 18.4',
    titleTr: 'Gerilim Dayanım (Dielektrik / Hi-Pot) Testi — 50/60 Hz 2xUn veya Min. 1000 V AC',
    titleEn: 'Voltage Withstand (Dielectric / Hi-Pot) Test — 2xUn or Min. 1000 V AC for >= 1 s',
    structuralHeadingTr: 'Anma Geriliminin İki Katı veya En Az 1000 V AC İle Delinme/Atlama Olmaksızın Dayanım Testi',
    structuralHeadingEn: 'High-Voltage Dielectric Withstand Without Breakdown or Flashover',
    requiredInputParams: ['voltageAc', 'voltageDc', 'hasMovingParts', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '(voltageAc >= 50 || voltageDc >= 75) && (hasMovingParts || isLargeScaleStationaryIndustrialTool); U_test = max(2*Un, 1000 V AC) >= 1 s',
    predicate: ast.and(
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      ),
      ast.or(
        ast.eq('hasMovingParts', true),
        ast.eq('isLargeScaleStationaryIndustrialTool', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 60204-1 Madde 18.4 uyarınca uygulanan dielektrik test gerilimi, süresi (>= 1 s) ve kaçak akım eşiği sonucu imzalı test formuna işlenmelidir.',
    evidenceLockPromptEn:
      'Record EN 60204-1 Cl. 18.4 dielectric withstand test voltage, dwell duration (>= 1 s), and pass/fail leakage threshold in signed test report.',
    severity: 'critical'
  },
  {
    id: 'ELEC-010',
    domain: 'electrical',
    normativeCode: 'EN 60204-1:2018',
    clauseCode: 'Cl. 18.5 & Cl. 18.6',
    titleTr: 'Artık Gerilime Karşı Koruma (<= 60 V / 5 s) ve Elektriksel Fonksiyonel Doğrulama Testleri',
    titleEn: 'Protection Against Residual Voltages (<= 60 V within 5 s) & Functional Safety Circuit Tests',
    structuralHeadingTr: 'Besleme Kesildikten Sonra Kapasitör Deşarj Süresi ve Fonksiyonel Kilitleme Testi',
    structuralHeadingEn: 'Post-Disconnection Capacitor Discharge Time & Functional Control Sequence Verification',
    requiredInputParams: ['voltageAc', 'voltageDc', 'hasMovingParts'],
    mathThresholdSummary: '(voltageAc >= 50 || voltageDc >= 75) && hasMovingParts; U_residual <= 60 V within 5 s',
    predicate: ast.and(
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      ),
      ast.eq('hasMovingParts', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Güç kesildikten 5 saniye sonra erişilebilir canlı uçlarda gerilimin <= 60 V DC düştüğünü ve tüm güvenlik kilitlemelerinin çalıştığını gösteren devreye alma raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Verify residual voltage decays to <= 60 V within 5 s after supply disconnection and document functional test sequence.',
    severity: 'major'
  },
  {
    id: 'ELEC-011',
    domain: 'electrical',
    normativeCode: 'EN IEC 62368-1:2020+A11:2020',
    clauseCode: 'Cl. 4 - Cl. 9',
    titleTr: 'Ses/Video, Bilgi ve İletişim Teknolojileri Ekipmanları (ICT/AV) Tehlike Temelli Güvenlik (HBSE)',
    titleEn: 'Audio/Video, Information & Communication Technology Equipment (ICT/AV) — Hazard-Based Safety',
    structuralHeadingTr: 'Enerji Kaynağı Sınıflandırması (ES1/ES2/ES3, PS1/PS2/PS3, TS1/TS2/TS3) (Mülga EN 60950-1/60065 Yerine)',
    structuralHeadingEn: 'Energy Source Classification ES/PS/TS Safety Safeguards (Superseding EN 60950-1 & EN 60065)',
    requiredInputParams: ['hasMovingParts', 'hasElectronicControl', 'voltageAc', 'voltageDc', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: '!hasMovingParts && hasElectronicControl && (voltageAc >= 50 || voltageDc >= 75 || hasSoftwareOrFirmware)',
    predicate: ast.and(
      ast.eq('hasMovingParts', false),
      ast.eq('hasElectronicControl', true),
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75),
        ast.eq('hasSoftwareOrFirmware', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'ICT/AV ve endüstriyel kontrol paneli güç kaynakları için güncel EN IEC 62368-1 (mülga EN 60950-1 yerine) güvenlik test raporu veya CB sertifikası eklenmelidir.',
    evidenceLockPromptEn:
      'Attach current EN IEC 62368-1 (replacing withdrawn EN 60950-1) CB test certificate or accredited report for ICT/AV power and control electronics.',
    severity: 'major'
  },
  {
    id: 'ELEC-012',
    domain: 'electrical',
    normativeCode: 'EN 61010-1:2010+A1:2019',
    clauseCode: 'Cl. 6 - Cl. 10',
    titleTr: 'Ölçme, Kontrol ve Laboratuvar Kullanımı İçin Elektrikli Ekipman Güvenliği (Ölçüm Kategorisi)',
    titleEn: 'Safety Requirements for Electrical Equipment for Measurement, Control & Laboratory Use',
    structuralHeadingTr: 'Hava/Yüzeysel Yalıtım Mesafeleri, Ölçüm Kategorisi (CAT II–IV) ve Sıcaklık Sınırları',
    structuralHeadingEn: 'Clearances, Creepage Distances, Overvoltage Category (CAT II–IV) & Thermal Limits',
    requiredInputParams: ['hasMovingParts', 'hasElectronicControl', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: '!hasMovingParts && hasElectronicControl && (voltageAc >= 50 || voltageDc >= 75)',
    predicate: ast.and(
      ast.eq('hasMovingParts', false),
      ast.eq('hasElectronicControl', true),
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Laboratuvar/ölçüm/proses kontrol cihazları için EN 61010-1 aşırı gerilim kategorisi, kirlilik derecesi ve tek hata koşulu test raporu ibraz edilmelidir.',
    evidenceLockPromptEn:
      'Provide EN 61010-1 test report specifying overvoltage category, pollution degree, and single-fault condition compliance for measurement/control devices.',
    severity: 'major'
  },
  {
    id: 'ELEC-013',
    domain: 'electrical',
    normativeCode: 'EN 60529:1991+A2:2013',
    clauseCode: 'Cl. 13 & Cl. 14',
    titleTr: 'Mahfazalar Tarafından Sağlanan Koruma Dereceleri (IP Kodu — Katı Cisim ve Su Girişi)',
    titleEn: 'Degrees of Protection Provided by Enclosures (IP Code — Solid & Liquid Ingress Verification)',
    structuralHeadingTr: 'Beyan Edilen IP Derecesinin (Örn. IP54 / IP65 / IP67 / IP69K) Laboratuvar Doğrulaması',
    structuralHeadingEn: 'Verification of Declared Enclosure IP Rating (e.g., IP54 / IP65 / IP67)',
    requiredInputParams: ['voltageAc', 'voltageDc', 'hasElectronicControl'],
    mathThresholdSummary: 'voltageAc > 0 || voltageDc > 0 || hasElectronicControl (First digit 0..6, second digit 0..9)',
    predicate: ast.or(
      ast.gt('voltageAc', 0),
      ast.gt('voltageDc', 0),
      ast.eq('hasElectronicControl', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Pano ve saha kutuları için beyan edilen IP derecesini doğrulayan EN 60529 toz/su giriş testi raporu veya muhafaza üretici sertifikası eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 60529 dust/water ingress test report or certified enclosure datasheet matching the declared product IP rating.',
    severity: 'major'
  },
  {
    id: 'ELEC-014',
    domain: 'electrical',
    normativeCode: 'EN IEC 61000-6-2:2019',
    clauseCode: 'Cl. 8 & Table 1–4',
    titleTr: 'Endüstriyel Ortamlar İçin EMC Bağışıklık Standardı (ESD, Hızlı Geçici Darbe, Surge, RF Alan)',
    titleEn: 'EMC Generic Immunity Standard for Industrial Environments (ESD, EFT, Surge, Conducted/Radiated RF)',
    structuralHeadingTr: 'Endüstriyel Tesislerde Performans Kriteri A/B/C Altında Elektromanyetik Bağışıklık Testleri',
    structuralHeadingEn: 'Industrial Immunity Levels & Performance Criteria A/B/C Compliance',
    requiredInputParams: ['hasRadioModule', 'hasElectronicControl', 'voltageAc', 'voltageDc', 'hasMovingParts', 'powerKw', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '!hasRadioModule && (hasElectronicControl || voltageAc >= 50 || voltageDc >= 12) && (hasMovingParts || powerKw >= 1 || isLargeScaleStationaryIndustrialTool)',
    predicate: ast.and(
      ast.eq('hasRadioModule', false),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 12)
      ),
      ast.or(
        ast.eq('hasMovingParts', true),
        ast.gte('powerKw', 1),
        ast.eq('isLargeScaleStationaryIndustrialTool', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN IEC 61000-6-2 kapsamında +/-4 kV kontak / +/-8 kV hava ESD, 10 V/m ışımalı RF, EFT/Burst ve Surge bağışıklık test raporu yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload EN IEC 61000-6-2 industrial immunity report covering ESD, 10 V/m radiated RF, EFT/burst, and surge with Criteria A/B evaluation.',
    severity: 'critical'
  },
  {
    id: 'ELEC-015',
    domain: 'electrical',
    normativeCode: 'EN IEC 61000-6-4:2019',
    clauseCode: 'Cl. 9 & Table 1–2',
    titleTr: 'Endüstriyel Ortamlar İçin EMC Emisyon Standardı (İletilen ve Işıyan Bozulma Sınırları)',
    titleEn: 'EMC Generic Emission Standard for Industrial Environments (Conducted & Radiated Limits)',
    structuralHeadingTr: '150 kHz – 30 MHz İletilen Emisyon ve 30 MHz – 6 GHz Işıyan Emisyon Sınıf A Sınırları',
    structuralHeadingEn: 'Class A Conducted (150 kHz–30 MHz) and Radiated (30 MHz–6 GHz) Emission Limits',
    requiredInputParams: ['hasRadioModule', 'hasElectronicControl', 'voltageAc', 'voltageDc', 'hasMovingParts', 'powerKw', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '!hasRadioModule && (hasElectronicControl || voltageAc >= 50 || voltageDc >= 12) && (hasMovingParts || powerKw >= 1 || isLargeScaleStationaryIndustrialTool)',
    predicate: ast.and(
      ast.eq('hasRadioModule', false),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 12)
      ),
      ast.or(
        ast.eq('hasMovingParts', true),
        ast.gte('powerKw', 1),
        ast.eq('isLargeScaleStationaryIndustrialTool', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN IEC 61000-6-4 (veya VFD/sürücülü makinelerde EN 61800-3) iletilen/ışıyan emisyon ölçüm grafikleri ve limit altı geçiş raporu sunulmalıdır.',
    evidenceLockPromptEn:
      'Provide EN IEC 61000-6-4 (or EN 61800-3 for variable speed drives) conducted and radiated emission plots demonstrating compliance below Class A limits.',
    severity: 'critical'
  },
  {
    id: 'ELEC-016',
    domain: 'electrical',
    normativeCode: 'EN IEC 61000-6-1:2019 & EN IEC 61000-6-3:2021',
    clauseCode: 'Residential/Commercial EMC',
    titleTr: 'Konut, Ticari ve Hafif Endüstriyel Ortamlar İçin EMC Bağışıklık ve Sınıf B Emisyon Uyumu',
    titleEn: 'EMC Immunity & Class B Emission Standards for Residential, Commercial & Light-Industrial',
    structuralHeadingTr: 'Makine Dışı Ticari/Ofis/Hafif Endüstriyel Cihazlar İçin Sıkılaştırılmış Emisyon Sınırları',
    structuralHeadingEn: 'Tighter Class B Emission Limits for Non-Machinery Commercial & Light-Industrial Devices',
    requiredInputParams: ['hasRadioModule', 'hasMovingParts', 'isLargeScaleStationaryIndustrialTool', 'hasElectronicControl', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: '!hasRadioModule && !hasMovingParts && !isLargeScaleStationaryIndustrialTool && (hasElectronicControl || voltageAc >= 50 || voltageDc >= 12)',
    predicate: ast.and(
      ast.eq('hasRadioModule', false),
      ast.eq('hasMovingParts', false),
      ast.eq('isLargeScaleStationaryIndustrialTool', false),
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 12)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Konut/ticari ortam cihazları için güncel EN IEC 61000-6-3:2021 (mülga 2007 sürümü yerine) ve EN IEC 61000-6-1 test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach current EN IEC 61000-6-3:2021 (replacing withdrawn 2007 edition) and EN IEC 61000-6-1 test report for residential/commercial equipment.',
    severity: 'major'
  },
  {
    id: 'ELEC-017',
    domain: 'electrical',
    normativeCode: 'EN IEC 61439-1:2021 & EN IEC 61439-2:2021',
    clauseCode: 'Cl. 10 & Cl. 11',
    titleTr: 'Alçak Gerilim Anahtarlama ve Kontrol Düzenleri (Pano Tasarım ve Rutin Doğrulama)',
    titleEn: 'Low-Voltage Switchgear and Controlgear Assemblies — Design & Routine Verification',
    structuralHeadingTr: 'Sıcaklık Artışı, Kısa Devre Dayanımı (Icw/Ipk) ve Pano Rutin Doğrulama Protokolü',
    structuralHeadingEn: 'Temperature-Rise, Short-Circuit Withstand (Icw/Ipk) & Routine Assembly Verification',
    requiredInputParams: ['voltageAc', 'voltageDc'],
    mathThresholdSummary: 'voltageAc >= 50 || voltageDc >= 75 (<= 1000 V AC / <= 1500 V DC assembly)',
    predicate: ast.or(
      ast.gte('voltageAc', 50),
      ast.gte('voltageDc', 75)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Elektrik panosu için EN IEC 61439-1:2021 Madde 10 tasarım doğrulaması (termal hesap/test, kısa devre koordinasyonu) ve Madde 11 rutin kontrol formu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN IEC 61439-1:2021 Cl. 10 design verification (temperature rise, short-circuit rating) and Cl. 11 routine inspection checklist.',
    severity: 'major'
  },
  {
    id: 'ELEC-018',
    domain: 'electrical',
    normativeCode: 'EN 60947-5-1:2017',
    clauseCode: 'Annex K & Direct Opening',
    titleTr: 'Kumanda Devresi Aygıtları ve Anahtarlama Elemanları — Zorunlu Pozitif Açma (Direct Opening Action)',
    titleEn: 'Control Circuit Devices & Switching Elements — Positive/Direct Opening Operation',
    structuralHeadingTr: 'Acil Durdurma ve Güvenlik Kilidi Kontaklarında Kaynaklı Kontak Ayrılma Güvencesi',
    structuralHeadingEn: 'Direct Opening Action Assurance for E-Stop & Safety Limit Switch Contacts',
    requiredInputParams: ['hasElectronicControl', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: 'hasElectronicControl && (voltageAc >= 50 || voltageDc >= 24)',
    predicate: ast.and(
      ast.eq('hasElectronicControl', true),
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 24)
      )
    ),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Güvenlik devrelerinde kullanılan kontaktör, limit switch ve E-Stop kontaklarının EN 60947-5-1 Annex K pozitif açma sertifikaları ve datasheetleri dosyalanmalıdır.',
    evidenceLockPromptEn:
      'File manufacturer certificates and datasheets confirming EN 60947-5-1 Annex K direct opening compliance for safety switches and E-Stop contacts.',
    severity: 'major'
  },
  {
    id: 'ELEC-019',
    domain: 'electrical',
    normativeCode: 'EN 60204-1:2018',
    clauseCode: 'Cl. 5 & Cl. 6',
    titleTr: 'Ana Besleme Ayırma Aygıtı ve Doğrudan/Dolaylı Temasa Karşı Elektrik Çarpması Koruması',
    titleEn: 'Supply Disconnecting Device & Protection Against Direct and Indirect Electric Shock',
    structuralHeadingTr: 'Kilitlenebilir Ana Şalter (OFF Konumu), IP2X Parmak Koruması ve RCD/Otomatik Kesme',
    structuralHeadingEn: 'Lockable Main Isolator, IP2X Finger-Safe Live Parts & Automatic Disconnection of Supply',
    requiredInputParams: ['voltageAc', 'voltageDc', 'hasMovingParts', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '(voltageAc >= 50 || voltageDc >= 75) && (hasMovingParts || isLargeScaleStationaryIndustrialTool); IP2X / IPXXB internal barriers',
    predicate: ast.and(
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75)
      ),
      ast.or(
        ast.eq('hasMovingParts', true),
        ast.eq('isLargeScaleStationaryIndustrialTool', true)
      )
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Pano içi canlı baralar için IP2X/IPXXB bariyer yerleşimi, kilitlenebilir ana ayırıcı fotoğrafı ve hata çevrim empedansı hesabı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach evidence of IP2X/IPXXB live-part shrouding inside cabinets, lockable main isolator, and fault-loop disconnection coordination.',
    severity: 'major'
  },
  {
    id: 'ELEC-020',
    domain: 'electrical',
    normativeCode: 'EN IEC 61000-3-2:2019 & EN 61000-3-3:2013',
    clauseCode: 'Mains Harmonics & Flicker',
    titleTr: 'Alçak Gerilim Şebekelerine Harmonik Akım Emisyonu ve Gerilim Dalgalanması (Flicker) Sınırları',
    titleEn: 'Limits for Harmonic Current Emissions & Voltage Fluctuations / Flicker on LV Mains',
    structuralHeadingTr: '<= 16 A Faz Başına Şebeke Bağlantılı Cihazlarda Harmonik ve Flicker Uyumu',
    structuralHeadingEn: 'Mains Harmonic & Flicker Limits for Equipment Connected to Public LV Supply',
    requiredInputParams: ['hasRadioModule', 'voltageAc', 'powerKw'],
    mathThresholdSummary: '!hasRadioModule && voltageAc >= 50 && powerKw > 0',
    predicate: ast.and(
      ast.eq('hasRadioModule', false),
      ast.gte('voltageAc', 50),
      ast.gt('powerKw', 0)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Kamu alçak gerilim şebekesine bağlanan cihazlarda EN IEC 61000-3-2 harmonik akım ve EN 61000-3-3 flicker ölçüm raporu (veya >16 A endüstriyel bağlantı muafiyet notu) eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN IEC 61000-3-2 harmonic current and EN 61000-3-3 flicker test report (or >16 A / professional-installation technical justification).',
    severity: 'info'
  },
  {
    id: 'ELEC-021',
    domain: 'electrical',
    normativeCode: '2014/35/EU Annex III & 2014/30/EU Annex II',
    clauseCode: 'Module A Internal Production Control',
    titleTr: 'LVD/EMC Teknik Dosya İç Üretim Kontrolü, Risk Analizi ve Seri Üretim Uygunluk Takibi',
    titleEn: 'LVD/EMC Internal Production Control (Module A) Technical File & Risk Analysis',
    structuralHeadingTr: 'Elektriksel/EMC Risk Değerlendirmesi, Devre Şeması, BOM ve Üretim Kontrol Planı',
    structuralHeadingEn: 'Electrical/EMC Risk Assessment, Schematics, BOM & Series Production Control Plan',
    requiredInputParams: ['hasMovingParts', 'hasRadioModule', 'voltageAc', 'voltageDc', 'hasElectronicControl'],
    mathThresholdSummary: '!hasMovingParts && !hasRadioModule && (voltageAc >= 50 || voltageDc >= 75 || hasElectronicControl)',
    predicate: ast.and(
      ast.eq('hasMovingParts', false),
      ast.eq('hasRadioModule', false),
      ast.or(
        ast.gte('voltageAc', 50),
        ast.gte('voltageDc', 75),
        ast.eq('hasElectronicControl', true)
      )
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      '2014/35/EU Ek III ve 2014/30/EU Ek II kapsamında hazırlanmış teknik dosya risk analizi, devre şemaları ve seri üretim kalite kontrol planı onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve Module A Technical File containing adequate risk analysis, circuit schematics, and series production conformity controls per LVD Annex III / EMC Annex II.',
    severity: 'major'
  },
  {
    id: 'ELEC-022',
    domain: 'electrical',
    normativeCode: 'Commission Delegated Directive (EU) 2015/863',
    clauseCode: 'Annex II Phthalates',
    titleTr: 'Kablo, Conta ve Polimer Bileşenlerde 4 Ftalat (DEHP, BBP, DBP, DIBP <= %0.1) Doğrulaması',
    titleEn: 'Verification of 4 Restricted Phthalates (DEHP, BBP, DBP, DIBP <= 0.1% w/w) in Polymers & Cables',
    structuralHeadingTr: 'PVC İzolasyon, Esnek Kablo Kılıfı ve Plastik Muhafazalarda Ftalat Analizi',
    structuralHeadingEn: 'Phthalate Screening for PVC Cable Jackets, Seals and Polymeric Housings',
    requiredInputParams: ['hasElectronicControl', 'voltageAc', 'voltageDc', 'isLargeScaleStationaryIndustrialTool'],
    mathThresholdSummary: '(hasElectronicControl || voltageAc > 0 || voltageDc > 0) && !isLargeScaleStationaryIndustrialTool; each phthalate <= 0.1% w/w',
    predicate: ast.and(
      ast.or(
        ast.eq('hasElectronicControl', true),
        ast.gt('voltageAc', 0),
        ast.gt('voltageDc', 0)
      ),
      ast.eq('isLargeScaleStationaryIndustrialTool', false)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Tüm esnek kablolar, PVC makaronlar ve polimer contalar için DEHP/BBP/DBP/DIBP <= %0.1 (1000 ppm) GC-MS veya tedarikçi RoHS 3 laboratuvar raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach GC-MS or accredited RoHS 3 compliance reports confirming DEHP, BBP, DBP, and DIBP <= 0.1% (1000 ppm) in cables, seals, and polymers.',
    severity: 'major'
  },
  // V4.2 Product-Specific & Appliance Electrical Safety Rules (ELEC-023..ELEC-024)
  {
    id: 'ELEC-023',
    domain: 'electrical',
    normativeCode: 'EN 60335-1:2023 (C-Type Appliance)',
    clauseCode: 'Cl. 7, Cl. 8, Cl. 19 & Cl. 22',
    titleTr: 'Ev ve Ticari Tip Elektrikli Cihaz Güvenliği (EN 60335-1) — Kaçak Akım, Anormal Çalışma ve Yapı',
    titleEn: 'Household & Similar Commercial Electrical Appliances Safety (EN 60335-1:2023)',
    structuralHeadingTr: 'Sınıf I/II Yalıtım Koordinasyonu, IP Sıçrama Dayanımı, Anormal Isınma ve Klemens Güvenliği',
    structuralHeadingEn: 'Class I/II Insulation Coordination, Abnormal Operation Heating, Leakage Current & Construction',
    requiredInputParams: ['hasMovingParts', 'hasRadioModule', 'voltageAc', 'voltageDc', 'machineSubType'],
    mathThresholdSummary: '(!hasMovingParts && !hasRadioModule && (voltageAc >= 50 || voltageDc >= 75)) || machineSubType == "commercial_appliance"',
    predicate: ast.or(
      ast.and(
        ast.eq('hasMovingParts', false),
        ast.eq('hasRadioModule', false),
        ast.or(ast.gte('voltageAc', 50), ast.gte('voltageDc', 75))
      ),
      ast.eq('machineSubType', 'commercial_appliance')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Akredite laboratuvar EN 60335-1:2023 tam tip testi raporu (dielektrik, anormal çalışma Md. 19, nem/IP dayanımı) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach accredited laboratory EN 60335-1:2023 type-test report (dielectric strength, Clause 19 abnormal operation, moisture resistance).',
    severity: 'critical'
  },
  {
    id: 'ELEC-024',
    domain: 'electrical',
    normativeCode: 'EN 60335-2-64:2000+A1:2002+A2:2017 (C-Type Commercial Kitchen)',
    clauseCode: 'Cl. 11 & Cl. 20 (Commercial Electric Kitchen Machines)',
    titleTr: 'Ticari Mutfak & Endüstriyel Gıda Elektrikli Makineleri (EN 60335-2-64) — Sıçrama & Kararlılık',
    titleEn: 'Commercial Electric Kitchen Machines (EN 60335-2-64) — Mechanical Stability & Liquid Spillage',
    structuralHeadingTr: 'C-Tipi Ticari Gıda Cihazlarında 10° Eğim Devrilme Testi ve IPX3/X4 Sıvı Dökülme Koruması',
    structuralHeadingEn: '10-Degree Stability Check, Bowl Spillage Dielectric Check & Moving Tool Guarding',
    requiredInputParams: ['foodContact', 'machineSubType'],
    mathThresholdSummary: 'foodContact && (machineSubType == "commercial_appliance" || machineSubType == "food_mixer")',
    predicate: ast.and(
      ast.eq('foodContact', true),
      ast.or(
        ast.eq('machineSubType', 'commercial_appliance'),
        ast.eq('machineSubType', 'food_mixer')
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Ticari gıda mutfak cihazı için EN 60335-2-64 devrilme kararlılığı ve sıvı sıçrama sonrası kaçak akım testi raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 60335-2-64 stability tilt and post-spillage electrical leakage/dielectric test report.',
    severity: 'major'
  }
];
