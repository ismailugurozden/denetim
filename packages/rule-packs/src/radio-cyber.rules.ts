import { ast, type DomainRuleNode } from './types.js';

export const RADIO_CYBER_RULES: DomainRuleNode<'radio_cyber'>[] = [
  {
    id: 'RAD-001',
    domain: 'radio_cyber',
    normativeCode: '2014/53/EU (RED)',
    clauseCode: 'Art. 3.1(a)',
    titleTr: 'RED Madde 3.1(a) Sağlık ve Elektrik Güvenliği — Sıfır Voltaj (0 V) Alt Sınırı (LVD Dışlanır)',
    titleEn: 'RED Art. 3.1(a) Health & Electrical Safety — Zero Voltage (0 V) Lower Limit (Subsumes LVD)',
    structuralHeadingTr: 'Her Türlü Besleme Geriliminde (3.3 V / 5 V / Pil Dahil) Elektrik, Termal ve Mekanik Güvenlik',
    structuralHeadingEn: 'Full Electrical, Thermal & Mechanical Safety Regardless of Supply Voltage (Including Battery/SELV)',
    requiredInputParams: ['hasRadioModule', 'voltageAc', 'voltageDc'],
    mathThresholdSummary: 'hasRadioModule == true (voltage lower bound = 0 V AC / 0 V DC; 2014/35/EU LVD excluded)',
    predicate: ast.eq('hasRadioModule', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'RED Madde 3.1(a) uyarınca LVD 50V/75V alt sınırı uygulanmaz (0 V dahil). EN IEC 62368-1 / EN 61010-1 uyumlu güvenlik ve batarya/termal test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Under RED Art. 3.1(a), no 50V/75V LVD lower threshold applies (0 V floor). Attach EN IEC 62368-1 / EN 61010-1 safety & thermal/battery test report.',
    severity: 'critical'
  },
  {
    id: 'RAD-002',
    domain: 'radio_cyber',
    normativeCode: '2014/53/EU (RED)',
    clauseCode: 'Art. 3.1(b)',
    titleTr: 'RED Madde 3.1(b) Elektromanyetik Uyumluluk — 2014/30/EU EMC Direktifini Kapsar/Dışlar',
    titleEn: 'RED Art. 3.1(b) Electromagnetic Compatibility — Subsumes 2014/30/EU EMC Directive',
    structuralHeadingTr: 'Radyo Modüllü Ekipmanda Verici/Alıcı Açıkken Kombine EMC Emisyon ve Bağışıklık Uyumu',
    structuralHeadingEn: 'Combined Radio + Host EMC Emission & Immunity Verification in Active Tx/Rx Modes',
    requiredInputParams: ['hasRadioModule'],
    mathThresholdSummary: 'hasRadioModule == true (2014/30/EU excluded from DoC; evaluated under RED Art. 3.1(b))',
    predicate: ast.eq('hasRadioModule', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      '2014/30/EU DoC listesinden çıkarılıp RED Madde 3.1(b) altında değerlendirilir; radyo aktifken yapılmış sistem seviyesi EMC raporu yüklenmelidir.',
    evidenceLockPromptEn:
      '2014/30/EU is excluded from the DoC and subsumed by RED Art. 3.1(b); attach system-level EMC report with radio transceiver active.',
    severity: 'critical'
  },
  {
    id: 'RAD-003',
    domain: 'radio_cyber',
    normativeCode: '2014/53/EU (RED)',
    clauseCode: 'Art. 3.2',
    titleTr: 'RED Madde 3.2 Radyo Spektrumunun Etkin ve Verimli Kullanımı (Sahte/Harmonik Emisyon Kontrolü)',
    titleEn: 'RED Art. 3.2 Effective & Efficient Use of Radio Spectrum (Spurious & Bandwidth Compliance)',
    structuralHeadingTr: 'Modül Entegrasyonu Sonrası Nihai Ürün Anten/RF Çıkış Gücü ve Sahte Yayılım Doğrulaması',
    structuralHeadingEn: 'Host-Integrated Final Product RF Output Power, Duty Cycle & Spurious Emission Verification',
    requiredInputParams: ['hasRadioModule'],
    mathThresholdSummary: 'hasRadioModule == true (Tx EIRP, occupied bandwidth, spurious domain limits)',
    predicate: ast.eq('hasRadioModule', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Ön sertifikalı radyo modülü kullanılsa dahi nihai ana ürün (host) üzerinde ışımalı RF sahte yayılım (radiated spurious emissions) test raporu sunulmalıdır.',
    evidenceLockPromptEn:
      'Even with a pre-certified RF module, provide final host-integrated radiated spurious emission and RF compliance test report.',
    severity: 'critical'
  },
  {
    id: 'RAD-004',
    domain: 'radio_cyber',
    normativeCode: '2014/53/EU (RED) & Delegated Reg (EU) 2022/30',
    clauseCode: 'Art. 3.3(d)',
    titleTr: 'RED Madde 3.3(d) İletişim Ağlarına Zarar Vermeme ve Bant Genişliği Kötüye Kullanım Koruması',
    titleEn: 'RED Art. 3.3(d) Network Protection — Preventing Harm to Networks & Service Degradation',
    structuralHeadingTr: 'Ağ Bağlantılı Radyo Cihazlarında DoS/Trafik Taşkını Önleme ve Ağ Erişim Kontrolü',
    structuralHeadingEn: 'Traffic Flooding Prevention, Malformed Packet Resilience & Network Access Controls',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: 'hasRadioModule == true && hasSoftwareOrFirmware == true',
    predicate: ast.and(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'İnternet/ağ bağlantılı radyo cihazı için RED Madde 3.3(d) uyarınca ağ koruma mekanizmaları (rate-limiting, kimlik doğrulama, güvenli protokoller) test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach RED Art. 3.3(d) network protection test evidence (rate-limiting, authenticated interfaces, resilience against malformed traffic).',
    severity: 'critical'
  },
  {
    id: 'RAD-005',
    domain: 'radio_cyber',
    normativeCode: '2014/53/EU (RED) & Delegated Reg (EU) 2022/30',
    clauseCode: 'Art. 3.3(e)',
    titleTr: 'RED Madde 3.3(e) Kişisel Verilerin ve Kullanıcı Mahremiyetinin Korunması',
    titleEn: 'RED Art. 3.3(e) Safeguards for Personal Data and User Privacy Protection',
    structuralHeadingTr: 'Depolanan ve İletilen Verilerin Şifrelenmesi (TLS 1.2+/AES), Varsayılan Parola Yasağı',
    structuralHeadingEn: 'Encryption at Rest/in Transit, Unique Per-Device Credentials & Privacy Access Control',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: 'hasRadioModule == true && hasSoftwareOrFirmware == true',
    predicate: ast.and(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'RED Madde 3.3(e) kapsamında cihaz başına benzersiz parola/anahtar, şifreli haberleşme (TLS 1.2+/AES) ve kişisel veri koruma doğrulama raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide RED Art. 3.3(e) privacy compliance report verifying unique per-device credentials, encrypted storage/transport, and consent controls.',
    severity: 'critical'
  },
  {
    id: 'RAD-006',
    domain: 'radio_cyber',
    normativeCode: '2014/53/EU (RED) & Delegated Reg (EU) 2022/30',
    clauseCode: 'Art. 3.3(f)',
    titleTr: 'RED Madde 3.3(f) Parasal Değer ve Sanal Para Transferlerinde Dolandırıcılığa Karşı Koruma',
    titleEn: 'RED Art. 3.3(f) Protection Against Fraud for Monetary & Virtual Value Transfers',
    structuralHeadingTr: 'Ödeme/E-Para/Yetkilendirme İşlemi Yapan Cihazlarda İşlem Bütünlüğü ve Çok Faktörlü Doğrulama',
    structuralHeadingEn: 'Transaction Integrity, Anti-Spoofing & Cryptographic Verification for Payment-Capable Radio Devices',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: 'hasRadioModule == true && hasSoftwareOrFirmware == true (if monetary/value transfer supported)',
    predicate: ast.and(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Cihaz finansal/ödeme işlemi destekliyorsa Madde 3.3(f) kriptografik işlem doğrulama kanıtı; desteklemiyorsa kapsam dışı teknik gerekçe beyanı eklenmelidir.',
    evidenceLockPromptEn:
      'If device processes monetary/virtual transfers, attach Art. 3.3(f) cryptographic anti-fraud evidence; otherwise provide signed non-applicability rationale.',
    severity: 'info'
  },
  {
    id: 'RAD-007',
    domain: 'radio_cyber',
    normativeCode: 'ETSI EN 300 328 V2.2.2',
    clauseCode: 'Cl. 4.3 & Cl. 5',
    titleTr: '2.4 GHz ISM Bandı Geniş Bant İletim Sistemleri (Wi-Fi / Bluetooth / Zigbee) RF Uygunluğu',
    titleEn: '2.4 GHz ISM Band Wideband Transmission Systems (Wi-Fi / BLE / Zigbee) RF Compliance',
    structuralHeadingTr: 'Max 100 mW (20 dBm) EIRP, Güç Spektral Yoğunluğu, Uyarlanabilirlik (Adaptivity) ve Alıcı Bloklama',
    structuralHeadingEn: 'Max 20 dBm (100 mW) EIRP, Power Spectral Density, Adaptivity (LBT/DAA) & Receiver Blocking',
    requiredInputParams: ['hasRadioModule'],
    mathThresholdSummary: 'hasRadioModule == true; 2400–2483.5 MHz, EIRP <= 20 dBm (100 mW), PSD <= 10 dBm/MHz',
    predicate: ast.eq('hasRadioModule', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      '2.4 GHz (BLE/Wi-Fi/IEEE 802.15.4) içeren sistemlerde güncel ETSI EN 300 328 V2.2.2 (mülga V2.1.1/V1.8.1 değil) alıcı bloklama ve RF test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'For 2.4 GHz BLE/Wi-Fi/802.15.4 systems, attach ETSI EN 300 328 V2.2.2 (not superseded V2.1.1) RF and receiver blocking test report.',
    severity: 'major'
  },
  {
    id: 'RAD-008',
    domain: 'radio_cyber',
    normativeCode: 'ETSI EN 301 893 V2.2.1',
    clauseCode: 'Cl. 4.2 & Cl. 4.4 (OJEU (EU) 2025/893)',
    titleTr: '5 GHz RLAN / Wi-Fi Geniş Bant Radyo Erişim Sistemleri — DFS ve TPC Uyumu',
    titleEn: '5 GHz High-Performance RLAN / Wi-Fi — Dynamic Frequency Selection (DFS) & TPC',
    structuralHeadingTr: '5150–5350 / 5470–5725 MHz Bantlarında Radar Algılama (DFS) ve İç Mekan Kısıtlaması',
    structuralHeadingEn: '5 GHz Band Radar Detection (DFS), Transmit Power Control (TPC) & Indoor Restriction Checks',
    requiredInputParams: ['hasRadioModule'],
    mathThresholdSummary: 'hasRadioModule == true (if 5 GHz RLAN active: DFS channel move time <= 10 s, EIRP <= 23/30 dBm)',
    predicate: ast.eq('hasRadioModule', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      '5 GHz Wi-Fi/RLAN modülü varsa güncel ETSI EN 301 893 V2.2.1 DFS radar algılama test raporu ve ambalajda 5150–5350 MHz iç mekan kullanım kısıtı işareti doğrulanmalıdır.',
    evidenceLockPromptEn:
      'If 5 GHz RLAN is present, attach ETSI EN 301 893 V2.2.1 DFS radar-detection test report and verify 5150–5350 MHz indoor-only packaging marking.',
    severity: 'info'
  },
  {
    id: 'RAD-009',
    domain: 'radio_cyber',
    normativeCode: 'ETSI EN 301 489-1 V2.2.3 & ETSI EN 301 489-17 V3.3.1',
    clauseCode: 'Cl. 7 - Cl. 9 (OJEU (EU) 2025/893)',
    titleTr: 'Radyo Ekipmanları İçin Ortak ve Geniş Bant Veri İletim EMC Standardı',
    titleEn: 'Common & Wideband Data Transmission EMC Standards for Radio Equipment',
    structuralHeadingTr: 'Tx/Rx Aktif İletişim Bağlantısı Sırasında Dışlama Bandı ve Bağışıklık Performans Kriteri',
    structuralHeadingEn: 'Exclusion Band Handling & Continuous Communication Immunity Under Active RF Link',
    requiredInputParams: ['hasRadioModule'],
    mathThresholdSummary: 'hasRadioModule == true; EN 301 489-1 V2.2.3 + EN 301 489-17 V3.3.1 (or -3/-52 per protocol)',
    predicate: ast.eq('hasRadioModule', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Güncel ETSI EN 301 489-1 V2.2.3 ve ETSI EN 301 489-17 V3.3.1 (veya protokol alt bölümü -3/-52) kapsamında aktif radyo bağlantısı altında EMC test raporu yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload EMC test report per current ETSI EN 301 489-1 V2.2.3 and EN 301 489-17 V3.3.1 (or applicable part -3/-52) tested under active wireless link.',
    severity: 'critical'
  },
  {
    id: 'RAD-010',
    domain: 'radio_cyber',
    normativeCode: 'EN 62479:2010 & EN IEC 62311:2020',
    clauseCode: 'EMF / SAR Evaluation',
    titleTr: 'İnsanların Elektromanyetik Alanlara (EMF / SAR) Maruz Kalma Sınır Değerlendirmesi',
    titleEn: 'Assessment of Human Exposure to Electromagnetic Fields (EMF / SAR / 20 mW Exemption)',
    structuralHeadingTr: 'Ortalama Çıkış Gücü <= 20 mW Muafiyet Analizi veya 20 cm Mesafe MPE/SAR Hesabı',
    structuralHeadingEn: 'Low-Power <= 20 mW Exclusion Check or 20 cm MPE / SAR Compliance Assessment',
    requiredInputParams: ['hasRadioModule'],
    mathThresholdSummary: 'hasRadioModule == true; EN 62479 low-power <= 20 mW OR EN IEC 62311 MPE / EN 50566 SAR <= 2.0 W/kg',
    predicate: ast.eq('hasRadioModule', true),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Anten kazancı ve görev döngüsü (duty cycle) dahil EN 62479 düşük güç değerlendirmesi veya EN IEC 62311 MPE/SAR raporu (minimum ayırma mesafesiyle) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 62479 low-power exclusion calculation or EN IEC 62311 MPE/SAR evaluation report specifying minimum separation distance.',
    severity: 'major'
  },
  {
    id: 'RAD-011',
    domain: 'radio_cyber',
    normativeCode: 'EN 18031-1:2024',
    clauseCode: 'Cl. 6 (ACM, AUM, SSM, NCM, GEC)',
    titleTr: 'İnternete Bağlı Radyo Ekipmanları İçin Ortak Siber Güvenlik Gereksinimleri (RED 3.3(d))',
    titleEn: 'Common Security Requirements for Internet-Connected Radio Equipment (EN 18031-1)',
    structuralHeadingTr: 'Erişim Kontrolü (ACM), Kimlik Doğrulama (AUM), Güvenli Güncelleme (SUM) ve Ağ Koruması (NCM)',
    structuralHeadingEn: 'Access Control, Authentication, Secure Update, Secure Storage & Network Resilience Mechanisms',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: 'hasRadioModule == true && hasSoftwareOrFirmware == true',
    predicate: ast.and(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 18031-1 karar ağacı (Decision Tree) değerlendirmesi ve doğrulama test kanıtları (güvenli önyükleme, şifreli iletişim, yetkisiz arayüz kapatma) yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload EN 18031-1 decision-tree assessment and functional verification tests (secure boot, encrypted transport, interface hardening).',
    severity: 'critical'
  },
  {
    id: 'RAD-012',
    domain: 'radio_cyber',
    normativeCode: 'EN 18031-2:2024',
    clauseCode: 'Cl. 6 (Data & Privacy Mechanisms)',
    titleTr: 'Veri İşleyen Radyo Ekipmanları İçin Mahremiyet ve Veri Güvenliği Gereksinimleri (RED 3.3(e))',
    titleEn: 'Security Requirements for Radio Equipment Processing Personal/Traffic/Location Data (EN 18031-2)',
    structuralHeadingTr: 'Hassas Güvenlik/Kişisel Verilerin Korunması, Kriptografik Silme ve Ebeveyn/Erişim Kontrolleri',
    structuralHeadingEn: 'Protection of Stored Security/Personal Assets, Cryptographic Erasure & Logging Integrity',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: 'hasRadioModule == true && hasSoftwareOrFirmware == true',
    predicate: ast.and(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 18031-2 kapsamında kişisel/konum/trafik verisi işleyen radyo modülleri için güvenli depolama, fabrika sıfırlamada güvenli silme ve log bütünlüğü raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN 18031-2 verification covering encrypted storage of sensitive/personal assets, secure factory-reset erasure, and audit log protection.',
    severity: 'critical'
  },
  {
    id: 'RAD-013',
    domain: 'radio_cyber',
    normativeCode: '2014/53/EU (RED)',
    clauseCode: 'Art. 17(3) & (4) — Annex III Module B',
    titleTr: 'Uyumlaştırılmış Standart Olmadan Art. 3.2/3.3 Uygulamasında Onaylanmış Kuruluş Zorunluluğu',
    titleEn: 'Mandatory Notified Body EU-Type Examination When Harmonised Art. 3.2/3.3 Standards Are Not Applied',
    structuralHeadingTr: 'Özel Frekans/Siber Güvenlik İstisnalarında NB Tip İnceleme Kilidi',
    structuralHeadingEn: 'Notified Body Type-Examination Lock for Non-Harmonised RF or Restricted Cybersecurity Clauses',
    requiredInputParams: ['hasRadioModule', 'isHighRiskAnnexI'],
    mathThresholdSummary: 'hasRadioModule == true && isHighRiskAnnexI == true (e.g., restricted EN 18031 clauses / non-harmonised RF)',
    predicate: ast.and(
      ast.eq('hasRadioModule', true),
      ast.eq('isHighRiskAnnexI', true)
    ),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'RED Madde 17(3)/(4) uyarınca uyumlaştırılmış standartların tam kapsamadığı veya kısıtlı uygulandığı senaryoda Onaylanmış Kuruluş (NB) AB Tip İnceleme Sertifikası zorunludur.',
    evidenceLockPromptEn:
      'Under RED Art. 17(3)/(4), where harmonised standards for Art. 3.2/3.3 are absent or partially applied, a Notified Body EU-Type Examination Certificate is mandatory.',
    severity: 'critical'
  },
  {
    id: 'RAD-014',
    domain: 'radio_cyber',
    normativeCode: 'Regulation (EU) 2024/2847 (CRA)',
    clauseCode: 'Art. 13 & Annex VII',
    titleTr: 'AB Siber Dayanıklılık Yasası (CRA) — Dijital Öğeler İçin Siber Güvenlik Risk Değerlendirmesi',
    titleEn: 'EU Cyber Resilience Act (CRA) — Cybersecurity Risk Assessment & Annex VII Technical Documentation',
    structuralHeadingTr: 'Radyo veya Yazılım/Firmware İçeren Tüm Bağlı Ürünlerde Yaşam Döngüsü Risk Analizi',
    structuralHeadingEn: 'Lifecycle Cybersecurity Risk Assessment for Products with Digital Elements',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: 'hasRadioModule == true || hasSoftwareOrFirmware == true',
    predicate: ast.or(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      '(EU) 2024/2847 Madde 13 ve Ek VII uyarınca tehdit modellemesi (STRIDE/attack-surface), destek süresi beyanı ve siber güvenlik risk değerlendirmesi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve lifecycle cybersecurity risk assessment, threat model, and declared support period per (EU) 2024/2847 Art. 13 & Annex VII.',
    severity: 'critical',
    effectiveFrom: '2026-09-11'
  },
  {
    id: 'RAD-015',
    domain: 'radio_cyber',
    normativeCode: 'Regulation (EU) 2024/2847 (CRA)',
    clauseCode: 'Annex I Part I (Sec. 1–2)',
    titleTr: 'CRA Ek I Bölüm I — Bilinen İstismar Edilebilir Açık Olmadan Teslimat ve Varsayılan Güvenli Ayarlar',
    titleEn: 'CRA Annex I Part I — No Known Exploitable Vulnerabilities & Secure-by-Default Configuration',
    structuralHeadingTr: 'Fabrika Çıkışı Güvenli Yapılandırma, En Az Ayrıcalık İlkesi ve Saldırı Yüzeyi Minimizasyonu',
    structuralHeadingEn: 'Zero Known Exploitable CVEs at Release, Least Privilege & Attack Surface Minimization',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: '(hasRadioModule || hasSoftwareOrFirmware); Known exploitable CVEs == 0 at market placement',
    predicate: ast.or(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Piyasaya arz öncesi statik/dinamik kod taraması, CVE açığı bulunmadığını gösteren zafiyet tarama raporu ve varsayılan güvenli yapılandırma kontrol listesi yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload pre-release vulnerability scan confirming zero known exploitable CVEs, plus secure-by-default port/service hardening report.',
    severity: 'critical'
  },
  {
    id: 'RAD-016',
    domain: 'radio_cyber',
    normativeCode: 'Regulation (EU) 2024/2847 (CRA)',
    clauseCode: 'Annex I Part II (Sec. 1) & Annex VII',
    titleTr: 'CRA Ek I Bölüm II — Makine Tarafından Okunabilir Yazılım Malzeme Listesi (SBOM: CycloneDX / SPDX)',
    titleEn: 'CRA Annex I Part II — Machine-Readable Software Bill of Materials (CycloneDX / SPDX SBOM)',
    structuralHeadingTr: 'Tüm Üçüncü Parti Kütüphane, RTOS/Linux Çekirdek ve Açık Kaynak Bileşenlerin SBOM Kaydı',
    structuralHeadingEn: 'Complete Third-Party, Firmware, OS & Open-Source Component Inventory in CycloneDX/SPDX',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: '(hasRadioModule || hasSoftwareOrFirmware); SBOM format in {CycloneDX >= 1.4, SPDX >= 2.3}',
    predicate: ast.or(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Ürün yazılım sürümüyle eşleşen CycloneDX veya SPDX formatında makine tarafından okunabilir SBOM dosyası ve bileşen hash kaydı teknik dosyaya bağlanmalıdır.',
    evidenceLockPromptEn:
      'Attach machine-readable CycloneDX or SPDX SBOM aligned to the released firmware version and store cryptographic digest in the Technical File.',
    severity: 'critical'
  },
  {
    id: 'RAD-017',
    domain: 'radio_cyber',
    normativeCode: 'Regulation (EU) 2024/2847 (CRA)',
    clauseCode: 'Art. 14 & Annex I Part II (Sec. 2–6)',
    titleTr: 'CRA Zafiyet Yönetimi, Koordineli Açıklama Politikası (CVD) ve 24 Saat ENISA/CSIRT Bildirim Hazırlığı',
    titleEn: 'CRA Vulnerability Handling, Coordinated Vulnerability Disclosure (CVD) & 24h ENISA Notification',
    structuralHeadingTr: 'Aktif İstismar Edilen Açıklarda 24 Saat Erken Uyarı ve 72 Saat Teknik Bildirim Süreci',
    structuralHeadingEn: '24h Early Warning / 72h Technical Notification Workflow & Public CVD Contact Channel',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: '(hasRadioModule || hasSoftwareOrFirmware); early warning <= 24 h, notification <= 72 h, final report <= 14 d',
    predicate: ast.or(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'Yayınlanmış Koordineli Zafiyet Açıklama (CVD) politikası (security.txt / PSIRT irtibatı) ve 24/72 saatlik CSIRT/ENISA olay bildirim prosedürü onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve published Coordinated Vulnerability Disclosure (CVD) policy (PSIRT contact) and 24h/72h CSIRT/ENISA incident reporting SOP.',
    severity: 'major',
    effectiveFrom: '2026-09-11'
  },
  {
    id: 'RAD-018',
    domain: 'radio_cyber',
    normativeCode: 'Regulation (EU) 2024/2847 (CRA)',
    clauseCode: 'Annex I Part I (Sec. 2(b)/(c)) & Part II',
    titleTr: 'CRA Kriptografik İmzalı OTA Güncelleme Bütünlüğü ve Geri Alma (Rollback) Koruması',
    titleEn: 'CRA Cryptographically Signed OTA Update Integrity, Rollback Protection & Security Support Period',
    structuralHeadingTr: 'Güvenli OTA/Yerel Güncelleme İmza Doğrulaması ve En Az 5 Yıl Güvenlik Desteği Taahhüdü',
    structuralHeadingEn: 'Signed OTA/Local Update Authenticity Verification & Minimum Support Period Declaration',
    requiredInputParams: ['hasRadioModule', 'hasSoftwareOrFirmware'],
    mathThresholdSummary: '(hasRadioModule || hasSoftwareOrFirmware); asymmetric signature check + anti-rollback + support period declared',
    predicate: ast.or(
      ast.eq('hasRadioModule', true),
      ast.eq('hasSoftwareOrFirmware', true)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Firmware/OTA güncellemelerinin asimetrik kriptografik imza doğrulaması (ECDSA/Ed25519/RSA), anti-rollback sayacı ve kullanıcıya beyan edilen güvenlik destek bitiş tarihi belgelenmelidir.',
    evidenceLockPromptEn:
      'Document asymmetric signature verification for firmware/OTA updates, anti-rollback protection, and declared security support end-date in user info.',
    severity: 'major'
  }
];
