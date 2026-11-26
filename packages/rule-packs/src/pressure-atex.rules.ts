import { ast, type DomainRuleNode } from './types.js';

export const PRESSURE_ATEX_RULES: DomainRuleNode<'pressure_atex'>[] = [
  {
    id: 'PATX-001',
    domain: 'pressure_atex',
    normativeCode: '2014/68/EU (PED)',
    clauseCode: 'Art. 1 & Art. 4',
    titleTr: 'Basınçlı Ekipmanlar Direktifi (PED) Kapsamı (PS > 0.5 bar) ve SEP / Kategori Sınıflandırması',
    titleEn: 'Pressure Equipment Directive (PED) Scope (PS > 0.5 bar) & SEP / Category Classification',
    structuralHeadingTr: 'Azami İzin Verilebilir Basınç (PS) x Hacim (V) ve Akışkan Grubu (Grup 1/2) Tablo Tayini',
    structuralHeadingEn: 'PS (bar) x V (L) Product and Fluid Group (Group 1/2) Annex II Classification',
    requiredInputParams: ['maxPressureBar', 'vesselVolumeL', 'pedProductBarL'],
    mathThresholdSummary: 'maxPressureBar > 0.5 (Annex II Tables 1–9 by PS, V/DN & Fluid Group)',
    predicate: ast.gt('maxPressureBar', 0.5),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'PED 2014/68/EU Ek II akışkan grubu (tehlikeli Grup 1 / diğer Grup 2), PS*V çarpımı ve SEP / Kategori I–IV sınıflandırma hesabı yetkili mühendisçe onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve PED 2014/68/EU Annex II fluid group classification, PS*V calculation, and resulting SEP / Category I–IV assignment.',
    severity: 'critical'
  },
  {
    id: 'PATX-002',
    domain: 'pressure_atex',
    normativeCode: '2014/68/EU (PED)',
    clauseCode: 'Art. 14 & Annex III (Modules A2, B, C2, D, E, F, G, H/H1)',
    titleTr: 'PED Kategori II–IV Basınçlı Ekipmanlar — Zorunlu Onaylanmış Kuruluş (Notified Body) Kilidi',
    titleEn: 'PED Category II–IV Pressure Equipment — Mandatory Notified Body Conformity Lock',
    structuralHeadingTr: 'PS*V > 50 bar*L (veya Kat II-IV Sınır Aşımı) İçin Onaylanmış Kuruluş Uygunluk Değerlendirmesi',
    structuralHeadingEn: 'Mandatory Notified Body Assessment for Category II–IV Vessels (PS*V > 50 bar*L)',
    requiredInputParams: ['maxPressureBar', 'vesselVolumeL', 'pedProductBarL', 'fluidGroup'],
    mathThresholdSummary: 'PED Annex II Tables 1–4 Category II–IV thresholds (Notified Body mandatory)',
    predicate: ast.and(
      ast.gt('maxPressureBar', 0.5),
      ast.gt('vesselVolumeL', 0),
      ast.or(
        ast.and(
          ast.eq('fluidGroup', 'group1_gas'),
          ast.or(
            ast.gt('maxPressureBar', 1000),
            ast.and(ast.gt('vesselVolumeL', 1), ast.gt('pedProductBarL', 50)),
            ast.and(ast.lte('vesselVolumeL', 1), ast.gt('maxPressureBar', 200))
          )
        ),
        ast.and(
          ast.eq('fluidGroup', 'group2_gas'),
          ast.or(
            ast.gt('maxPressureBar', 3000),
            ast.and(ast.gt('vesselVolumeL', 1), ast.gt('pedProductBarL', 200)),
            ast.and(ast.lte('vesselVolumeL', 1), ast.gt('maxPressureBar', 1000))
          )
        ),
        ast.and(
          ast.eq('fluidGroup', 'group1_liquid'),
          ast.or(
            ast.gt('maxPressureBar', 500),
            ast.and(ast.gt('vesselVolumeL', 1), ast.gt('maxPressureBar', 10), ast.gt('pedProductBarL', 200))
          )
        ),
        ast.and(
          ast.eq('fluidGroup', 'group2_liquid'),
          ast.gt('maxPressureBar', 1000),
          ast.gt('vesselVolumeL', 10)
        )
      )
    ),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'PED Kategori II–IV eşiği (PS > 0.5 bar ve PS*V > 50 bar*L) aşıldı. Onaylanmış Kuruluş (NB) sertifika/gözetim numarası (Modül B/D/G/H) girilmeden uygunluk beyanı yayımlanamaz.',
    evidenceLockPromptEn:
      'PED Category II–IV threshold exceeded (PS > 0.5 bar and PS*V > 50 bar*L). Notified Body module approval number (e.g., B+D, G, or H) is mandatory prior to DoC release.',
    severity: 'critical'
  },
  {
    id: 'PATX-003',
    domain: 'pressure_atex',
    normativeCode: 'EN 13445-1..-5:2021',
    clauseCode: 'Parts 1–5 (Design, Fabrication, Inspection)',
    titleTr: 'Ateşle Temas Etmeyen Basınçlı Kaplar (EN 13445) — Et Kalınlığı, Kaynak NDT ve Hidrostatik Test',
    titleEn: 'Unfired Pressure Vessels (EN 13445) — Wall Thickness, Weld NDT & Hydrostatic Proof Test',
    structuralHeadingTr: 'Gövde/Bombe Mukavemet Hesabı, Kaynak Yöntemi (WPQR/WPS), RT/UT Muayene ve 1.43xPS Testi',
    structuralHeadingEn: 'Shell/Head Thickness Calculation, Welding Qualification (WPQR/WPS), NDT & Hydrostatic Test (>= 1.43*PS)',
    requiredInputParams: ['maxPressureBar', 'vesselVolumeL'],
    mathThresholdSummary: 'maxPressureBar > 0.5 && vesselVolumeL > 1; P_hydro >= max(1.25*PS*(f_a/f_t), 1.43*PS)',
    predicate: ast.and(
      ast.gt('maxPressureBar', 0.5),
      ast.gt('vesselVolumeL', 1)
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 13445 tasarım hesabı, EN ISO 15614-1 kaynak prosedürü (WPQR), tahribatsız muayene (RT/UT/PT) ve hidrostatik basınç testi (>= 1.43xPS) raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 13445 mechanical design calculations, WPQR/WPS welding records, NDT (RT/UT/PT) reports, and hydrostatic test certificate (>= 1.43*PS).',
    severity: 'critical'
  },
  {
    id: 'PATX-004',
    domain: 'pressure_atex',
    normativeCode: 'EN 13480-1..-5:2024',
    clauseCode: 'Parts 1–5 (Metallic Industrial Piping)',
    titleTr: 'Metalik Endüstriyel Boru Hatları (EN 13480) — Gerilme Analizi, Kaynak İzlenebilirliği ve Basınç Testi',
    titleEn: 'Metallic Industrial Piping (EN 13480) — Flexibility/Stress Analysis, Weld Traceability & Proof Test',
    structuralHeadingTr: 'DN/PS Sınıfı Borulama Tasarımı, Malzeme Sertifikası (EN 10204 3.1) ve Sızdırmazlık Testi',
    structuralHeadingEn: 'Piping Stress Analysis, Material Traceability (EN 10204 3.1) & Leak/Pressure Test',
    requiredInputParams: ['maxPressureBar'],
    mathThresholdSummary: 'maxPressureBar > 0.5 (DN * PS thresholds per PED Annex II Tables 6–9)',
    predicate: ast.gt('maxPressureBar', 0.5),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Basınçlı boru hatları için EN 13480 boru izometrisi, kaynakçı sertifikaları, NDT yüzdeleri ve hidrostatik/pnömatik sızdırmazlık test raporu yüklenmelidir.',
    evidenceLockPromptEn:
      'Upload EN 13480 piping isometric, welder qualifications, NDT coverage log, and hydrostatic/pneumatic pressure test record.',
    severity: 'major'
  },
  {
    id: 'PATX-005',
    domain: 'pressure_atex',
    normativeCode: 'EN ISO 4126-1:2013',
    clauseCode: 'Cl. 5 - Cl. 8 (Safety Valves)',
    titleTr: 'Aşırı Basınca Karşı Koruma İçin Emniyet Aksesuarları — Emniyet Valfi Ayar ve Deşarj Kapasitesi',
    titleEn: 'Safety Devices for Protection Against Excessive Pressure — Safety Valve Set Pressure & Capacity',
    structuralHeadingTr: 'PED Kategori IV Emniyet Aksesuarı Sertifikası, Ayar Basıncı (<= PS) ve Tahliye Debisi Hesabı',
    structuralHeadingEn: 'PED Cat IV Safety Accessory Certification, Set Pressure (<= PS) & Discharge Sizing',
    requiredInputParams: ['maxPressureBar'],
    mathThresholdSummary: 'maxPressureBar > 0.5; P_set <= PS; overpressure accumulation <= 1.10 * PS',
    predicate: ast.gt('maxPressureBar', 0.5),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Emniyet valfinin (safety relief valve) CE/PED Kategori IV AB Uygunluk Beyanı, kalibrasyon sertifikası ve P_set <= PS deşarj kapasite hesabı bağlanmalıdır.',
    evidenceLockPromptEn:
      'Link PED Category IV EU DoC and calibration certificate for each safety relief valve, verifying set pressure <= PS and discharge capacity.',
    severity: 'critical'
  },
  {
    id: 'PATX-006',
    domain: 'pressure_atex',
    normativeCode: '2014/29/EU (SPVD)',
    clauseCode: 'Art. 1, Art. 13 & Annex I',
    titleTr: 'Basit Basınçlı Kaplar Direktifi (SPVD) — Hava/Azot Seri Üretim Kapları (PS <= 30 bar, PS*V <= 10000 bar*L)',
    titleEn: 'Simple Pressure Vessels Directive (SPVD) — Air/Nitrogen Vessels (PS <= 30 bar, PS*V > 50 bar*L)',
    structuralHeadingTr: 'EN 286-1 Kapsamında Kaynaklı Hava/Azot Tankları İçin SPVD Uygunluk Değerlendirmesi',
    structuralHeadingEn: 'Welded Air/Nitrogen Receiver Evaluation Under SPVD & EN 286-1',
    requiredInputParams: ['maxPressureBar', 'vesselVolumeL', 'pedProductBarL', 'fluidGroup', 'foodContact'],
    mathThresholdSummary: 'fluidGroup == "group2_gas" && !foodContact && 0.5 < maxPressureBar <= 30 && pedProductBarL > 50',
    predicate: ast.and(
      ast.eq('fluidGroup', 'group2_gas'),
      ast.eq('foodContact', false),
      ast.gt('maxPressureBar', 0.5),
      ast.lte('maxPressureBar', 30),
      ast.gt('pedProductBarL', 50),
      ast.gt('vesselVolumeL', 0)
    ),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'Eğer kap seri üretim hava/azot tankı ise 2014/29/EU (SPVD) kapsamında PS*V > 50 bar*L için Onaylanmış Kuruluş Tip İncelemesi (Modül B) veya uygunluk doğrulaması (Modül C1/C2) eklenmelidir; değilse PED kapsamında değerlendirilir.',
    evidenceLockPromptEn:
      'If vessel is a series-manufactured air/nitrogen receiver, attach 2014/29/EU (SPVD) Notified Body Module B/C1/C2 certification for PS*V > 50 bar*L (otherwise evaluate under PED).',
    severity: 'major'
  },
  {
    id: 'PATX-007',
    domain: 'pressure_atex',
    normativeCode: '2014/34/EU (ATEX)',
    clauseCode: 'Art. 1, Art. 13 & Annex I',
    titleTr: 'Muhtemel Patlayıcı Ortamda Kullanılan Teçhizat Direktifi (ATEX) — Bölge/Kategori Eşleştirmesi',
    titleEn: 'ATEX Directive (2014/34/EU) — Explosive Atmosphere Equipment Group & Category Assignment',
    structuralHeadingTr: 'Zone 0/20 -> Kat 1G/1D, Zone 1/21 -> Kat 2G/2D, Zone 2/22 -> Kat 3G/3D İşaretlemesi',
    structuralHeadingEn: 'Zone 0/20 -> Cat 1, Zone 1/21 -> Cat 2, Zone 2/22 -> Cat 3 Ex Marking & EPL Mapping',
    requiredInputParams: ['atexZone'],
    mathThresholdSummary: 'atexZone != "none" (zone_2_22 -> Cat 3, zone_1_21 -> Cat 2, zone_0_20 -> Cat 1)',
    predicate: ast.neq('atexZone', 'none'),
    evidenceLockPrefix: 'ONAY_GEREKLİ',
    evidenceLockPromptTr:
      'ATEX Zone sınıfına uygun Grup II (Gaz G / Toz D) ekipman kategorisi, sıcaklık sınıfı (T1–T6 / max yüzey sıcaklığı) ve Ex işaretleme etiketi onaylanmalıdır.',
    evidenceLockPromptEn:
      'Approve ATEX Equipment Group II (Gas G / Dust D) category, temperature class (T1–T6 / max surface temp), and Ex nameplate string matching declared zone.',
    severity: 'critical'
  },
  {
    id: 'PATX-008',
    domain: 'pressure_atex',
    normativeCode: 'EN IEC 60079-0:2018',
    clauseCode: 'Cl. 5 - Cl. 29 (Ex General Requirements)',
    titleTr: 'Patlayıcı Ortamlar — Elektriksel Ekipmanlar İçin Genel Gereksinimler (Ex d / Ex e / Ex i / Ex p / Ex t)',
    titleEn: 'Explosive Atmospheres — Electrical Equipment General Requirements (Ex d / Ex e / Ex i / Ex t)',
    structuralHeadingTr: 'Maksimum Yüzey Sıcaklığı, Darbe Dayanımı (7 J / 4 J), Elektrostatik Yük ve Kablo Rakoru Ex Uyumu',
    structuralHeadingEn: 'Max Surface Temperature Margin, Enclosure Impact Test, Electrostatic & Ex Cable Gland Compliance',
    requiredInputParams: ['atexZone', 'voltageAc', 'voltageDc', 'hasElectronicControl'],
    mathThresholdSummary: 'atexZone != "none" && (voltageAc > 0 || voltageDc > 0 || hasElectronicControl)',
    predicate: ast.and(
      ast.neq('atexZone', 'none'),
      ast.or(
        ast.gt('voltageAc', 0),
        ast.gt('voltageDc', 0),
        ast.eq('hasElectronicControl', true)
      )
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'ATEX elektrikli bileşenler ve komple pano/cihaz için EN IEC 60079-0 termal yükselme, IP, darbe ve koruma tipi (Ex d/e/i/t) test raporu veya ATEX bileşen sertifikaları eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN IEC 60079-0 thermal, IP, impact, and protection-concept (Ex d/e/i/t) test report or ATEX component certificates for all electrical assemblies.',
    severity: 'critical'
  },
  {
    id: 'PATX-009',
    domain: 'pressure_atex',
    normativeCode: 'EN ISO 80079-36:2016 & EN ISO 80079-37:2016',
    clauseCode: 'Cl. 5 - Cl. 8 (Ex h)',
    titleTr: 'Patlayıcı Ortamlar İçin Elektrik Dışı (Mekanik) Ekipman Ateşleme Tehlikesi Değerlendirmesi (Ex h)',
    titleEn: 'Non-Electrical Equipment for Explosive Atmospheres — Ignition Hazard Assessment & Ex h Protection',
    structuralHeadingTr: 'Sürtünme Kıvılcımı, Sıcak Rulman Yüzeyi, Statik Elektrik ve Yapısal Emniyet (Ex h / c / b / k)',
    structuralHeadingEn: 'Mechanical Spark, Hot Bearing Surface, Electrostatic Discharge & Constructional Safety (Ex h)',
    requiredInputParams: ['atexZone', 'hasMovingParts'],
    mathThresholdSummary: 'atexZone != "none" && hasMovingParts == true (EN ISO 80079-36 ignition source matrix)',
    predicate: ast.and(
      ast.neq('atexZone', 'none'),
      ast.eq('hasMovingParts', true)
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Hareketli mekanik aksamlar için EN ISO 80079-36 ateşleme kaynağı değerlendirme tablosu (sıcak yüzey, mekanik kıvılcım, kayış elektrostatik yükü) ve EN ISO 80079-37 Ex h koruma kanıtı eklenmelidir.',
    evidenceLockPromptEn:
      'Provide EN ISO 80079-36 ignition hazard assessment matrix (hot surfaces, frictional sparks, belt electrostatics) and EN ISO 80079-37 Ex h compliance evidence.',
    severity: 'critical'
  },
  {
    id: 'PATX-010',
    domain: 'pressure_atex',
    normativeCode: '2014/34/EU (ATEX)',
    clauseCode: 'Art. 13(1)(a) & Annex III',
    titleTr: 'ATEX Zone 0/20 (Kategori 1) — Zorunlu Onaylanmış Kuruluş AB Tip İnceleme Sertifikası Kilidi',
    titleEn: 'ATEX Zone 0/20 (Category 1) — Mandatory Notified Body EU-Type Examination Certificate Lock',
    structuralHeadingTr: 'İki Bağımsız Hata Koşulunda Güvenlik ve Kategori 1 İçin NB Modül B + D/F Zorunluluğu',
    structuralHeadingEn: 'Two-Fault Tolerance & Mandatory Notified Body Module B + Module D/F for Category 1',
    requiredInputParams: ['atexZone'],
    mathThresholdSummary: 'atexZone == "zone_0_20" (Equipment Category 1G / 1D requires Notified Body)',
    predicate: ast.eq('atexZone', 'zone_0_20'),
    evidenceLockPrefix: 'ONAYLANMIŞ_KURULUŞ_ZORUNLU',
    evidenceLockPromptTr:
      'ATEX Zone 0/20 (Ekipman Kategorisi 1) tespit edildi. 2014/34/EU Madde 13(1)(a) uyarınca Onaylanmış Kuruluş (NB) AB Tip İnceleme Sertifikası ve QAN/PQAN onayı olmadan piyasaya arz edilemez.',
    evidenceLockPromptEn:
      'ATEX Zone 0/20 (Category 1) detected. Under 2014/34/EU Art. 13(1)(a), Notified Body EU-Type Examination Certificate plus Module D/F QAN is strictly mandatory.',
    severity: 'critical'
  }
];
