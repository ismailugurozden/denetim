import type { Iso12100HazardRow, ProductParameterVector } from '../schemas.js';
import { getCTypeHazardsForCategory } from './cTypeHazards.js';

function classifyInitialRisk(score: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
  if (score >= 16) return 'CRITICAL';
  if (score >= 10) return 'HIGH';
  if (score >= 5) return 'MEDIUM';
  return 'LOW';
}

function classifyResidualRisk(score: number): 'LOW' | 'MEDIUM' | 'HIGH' {
  if (score >= 10) return 'HIGH';
  if (score >= 5) return 'MEDIUM';
  return 'LOW';
}

/**
 * Deterministically generates EN ISO 12100 3-step hazard identification and
 * risk reduction matrix rows based on active product engineering parameters.
 */
export function calculateIso12100Matrix(vector: ProductParameterVector): Iso12100HazardRow[] {
  const rows: Iso12100HazardRow[] = [];

  if (vector.hasMovingParts) {
    const initialSeverity = vector.isHighRiskAnnexI ? 5 : 4;
    const initialProbability = vector.isHighRiskAnnexI ? 4 : 4;
    const initialRiskScore = initialSeverity * initialProbability;
    const residualSeverity = 2;
    const residualProbability = 1;
    const residualRiskScore = residualSeverity * residualProbability;

    rows.push({
      hazardId: 'ISO12100-MECH-01',
      source: 'hasMovingParts / Drive Actuators',
      hazardGroupTr: 'Mekanik Tehlikeler (Ezilme, Kesilme, Kapılma ve Sıkışma)',
      hazardGroupEn: 'Mechanical Hazards (Crushing, Shearing, Entanglement & Drawing-in)',
      initialSeverity,
      initialProbability,
      initialRiskScore,
      initialRiskLevel: classifyInitialRisk(initialRiskScore),
      step1InherentlySafeTr:
        'Hareketli aktüatörlerde sıkışma boşluklarının EN ISO 13854 minimum açıklık değerlerine göre tasarlanması ve keskin kenarların pahlanması.',
      step1InherentlySafeEn:
        'Design moving clearances to EN ISO 13854 minimum crushing gaps and eliminate sharp edges/burrs by geometry.',
      step2SafeguardingTr:
        'EN ISO 14120 sabit/kilitlemeli koruyucular, EN ISO 14119 kapak swici ve EN ISO 13850 acil durdurma devresi (EN ISO 13849-1 PLr uyumlu).',
      step2SafeguardingEn:
        'Fixed and interlocked guards per EN ISO 14120 & EN ISO 14119, safety light curtain where needed, and EN ISO 13850 E-Stop.',
      step3InformationForUseTr:
        'Hareketli parça uyarı piktogramları (ISO 7010 W024), LOTO bakım prosedürü ve kalan risklerin kullanım kılavuzunda beyanı.',
      step3InformationForUseEn:
        'ISO 7010 mechanical hazard pictograms, LOTO isolation instructions, and residual risk warnings in the user manual.',
      residualRiskScore,
      residualRiskLevel: classifyResidualRisk(residualRiskScore),
      normativeRef: 'EN ISO 12100 §6, EN ISO 14120, EN ISO 13857, EN ISO 13849-1'
    });
  }

  if (vector.voltageAc >= 50 || vector.voltageDc >= 75) {
    const isHighPower = vector.voltageAc >= 380 || vector.voltageDc >= 400 || vector.powerKw >= 5;
    const initialSeverity = isHighPower ? 5 : 4;
    const initialProbability = isHighPower ? 4 : 3;
    const initialRiskScore = initialSeverity * initialProbability;
    const residualRiskScore = 3;

    rows.push({
      hazardId: 'ISO12100-ELEC-02',
      source: `voltageAc=${vector.voltageAc}V / voltageDc=${vector.voltageDc}V`,
      hazardGroupTr: 'Elektriksel Tehlikeler (Doğrudan/Dolaylı Temas, Ark Parlaması, Kısa Devre)',
      hazardGroupEn: 'Electrical Hazards (Direct/Indirect Contact, Arc Flash & Short-Circuit)',
      initialSeverity,
      initialProbability,
      initialRiskScore,
      initialRiskLevel: classifyInitialRisk(initialRiskScore),
      step1InherentlySafeTr:
        'Operatör arayüzlerinde SELV/PELV (<24 VDC) kontrol gerilimi kullanımı ve güç devrelerinden galvanik izolasyon.',
      step1InherentlySafeEn:
        'Use SELV/PELV (<24 VDC) for operator interfaces with reinforced galvanic isolation from hazardous mains voltage.',
      step2SafeguardingTr:
        `EN 60204-1 / EN 61010-1 uyumlu ${vector.ipRating} koruma sınıfı pano, koruyucu topraklama sürekliliği (<0.1 Ω), kaçak akım koruması (RCD) ve ana kilitlenebilir şalter.`,
      step2SafeguardingEn:
        `Lockable ${vector.ipRating} enclosure per EN 60204-1 / EN 61010-1, protective bonding continuity (<0.1 Ω), RCD protection, and lockable main disconnector.`,
      step3InformationForUseTr:
        'ISO 7010 W012 yüksek gerilim uyarı etiketi, tek hat elektrik şeması ve yetkili teknisyen müdahale talimatı.',
      step3InformationForUseEn:
        'ISO 7010 W012 electrical hazard warning labels, single-line wiring schematics, and qualified electrician servicing rules.',
      residualRiskScore,
      residualRiskLevel: classifyResidualRisk(residualRiskScore),
      normativeRef: vector.hasMovingParts
        ? 'EN 60204-1, EN ISO 12100 §6.2.2'
        : 'EN 61010-1 / EN 62368-1, EN ISO 12100'
    });
  }

  if (vector.processTempC >= 60 || vector.processTempC <= -10) {
    const isExtremeThermal = vector.processTempC >= 120 || vector.processTempC <= -30;
    const initialSeverity = isExtremeThermal ? 4 : 3;
    const initialProbability = 4;
    const initialRiskScore = initialSeverity * initialProbability;
    const residualRiskScore = 3;

    rows.push({
      hazardId: 'ISO12100-THERM-03',
      source: `processTempC=${vector.processTempC}°C`,
      hazardGroupTr:
        vector.processTempC >= 60
          ? 'Termal Tehlikeler (Sıcak Yüzey Yanığı, Kızgın Buhar / Akışkan Haşlanması)'
          : 'Termal Tehlikeler (Kriyojenik Soğuk Yanığı ve Donma)',
      hazardGroupEn:
        vector.processTempC >= 60
          ? 'Thermal Hazards (Hot Surface Burns & Scalding Fluid/Steam Ejection)'
          : 'Thermal Hazards (Cryogenic Cold Burns & Frostbite)',
      initialSeverity,
      initialProbability,
      initialRiskScore,
      initialRiskLevel: classifyInitialRisk(initialRiskScore),
      step1InherentlySafeTr:
        'Çift cidarlı termal izolasyon ceketi ile dokunulabilir dış yüzey sıcaklığının EN ISO 13732-1 sınırları içinde tutulması.',
      step1InherentlySafeEn:
        'Double-wall thermal insulation jacket keeping accessible surface temperatures within EN ISO 13732-1 / 13732-3 touch limits.',
      step2SafeguardingTr:
        'Bağımsız donanımsal aşırı sıcaklık kesici termostat (PT100 + emniyet rölesi) ve kapak açılmadan önce termal kilitleme.',
      step2SafeguardingEn:
        'Independent hardware over-temperature safety limiter (PT100 + safety relay) and thermal door interlock.',
      step3InformationForUseTr:
        'ISO 7010 W017 sıcak yüzey / W010 düşük sıcaklık ikaz etiketi ve ısıya dayanıklı KKD (eldiven) zorunluluğu.',
      step3InformationForUseEn:
        'ISO 7010 W017 hot surface / W010 low temperature warning sign and mandatory thermal PPE instructions.',
      residualRiskScore,
      residualRiskLevel: classifyResidualRisk(residualRiskScore),
      normativeRef: 'EN ISO 13732-1, EN ISO 12100 §6.2.4'
    });
  }

  if (vector.maxPressureBar > 0.5) {
    const pedProduct = vector.maxPressureBar * vector.vesselVolumeL;
    const isHighEnergy = vector.maxPressureBar >= 10 || pedProduct > 200;
    const initialSeverity = isHighEnergy ? 5 : 4;
    const initialProbability = isHighEnergy ? 3 : 3;
    const initialRiskScore = initialSeverity * initialProbability;
    const residualRiskScore = isHighEnergy ? 4 : 3;

    rows.push({
      hazardId: 'ISO12100-PRES-04',
      source: `maxPressureBar=${vector.maxPressureBar} bar, vesselVolumeL=${vector.vesselVolumeL} L (PS·V=${pedProduct.toFixed(1)})`,
      hazardGroupTr: 'Basınç ve Pnömatik/Hidrolik Enerji Tehlikeleri (Yırtılma, Patlama, Yüksek Basınçlı Fışkırma)',
      hazardGroupEn: 'Pressure & Stored Fluid Energy Hazards (Vessel Rupture, Burst & High-Pressure Jetting)',
      initialSeverity,
      initialProbability,
      initialRiskScore,
      initialRiskLevel: classifyInitialRisk(initialRiskScore),
      step1InherentlySafeTr:
        'EN 13445 / ASME Sec. VIII hesap katsayılarına göre et kalınlığı ve kaynak faktörü tasarımı; kör noktasız tahliye geometrisi.',
      step1InherentlySafeEn:
        'Wall thickness and weld joint efficiency sized per EN 13445 with non-blocking vent geometry.',
      step2SafeguardingTr:
        'CE sertifikalı yaylı emniyet ventili (PS ayarlı), bağımsız basınç anahtarı (Pmax kesici), hidrostatik test (1.43×PS) ve basınç varken kapak açılmasını önleyen mekanik kilit.',
      step2SafeguardingEn:
        'CE-certified spring-loaded safety relief valve set at PS, independent high-pressure cutout switch, 1.43×PS hydrostatic proof test, and pressure-retaining interlock.',
      step3InformationForUseTr:
        'Basınçlı kap veri plakası (PS, TS, V), periyodik muayene aralığı ve basınç tahliye prosedürü.',
      step3InformationForUseEn:
        'Pressure nameplate (PS, TS, V), periodic inspection schedule, and safe depressurization procedure.',
      residualRiskScore,
      residualRiskLevel: classifyResidualRisk(residualRiskScore),
      normativeRef: '2014/68/EU (PED), EN 13445, EN ISO 4413 / EN ISO 4414'
    });
  }

  if (vector.hasRadioModule) {
    const initialSeverity = 3;
    const initialProbability = 4;
    const initialRiskScore = initialSeverity * initialProbability;
    const residualRiskScore = 3;

    rows.push({
      hazardId: 'ISO12100-RF-CYBER-05',
      source: `hasRadioModule=true (${vector.radioProtocols.join(', ') || 'RF Transceiver'})`,
      hazardGroupTr: 'Elektromanyetik Girişim (EMI), RF Maruziyet ve Siber Müdahale Kaynaklı Kontrol Kaybı',
      hazardGroupEn: 'Electromagnetic Interference (EMI), RF Exposure & Cyber-Tampering Control Loss',
      initialSeverity,
      initialProbability,
      initialRiskScore,
      initialRiskLevel: classifyInitialRisk(initialRiskScore),
      step1InherentlySafeTr:
        'Emniyet fonksiyonlarının (E-Stop, kilitler) kablosuz/IP ağından tamamen izole donanımsal devrelerde tutulması.',
      step1InherentlySafeEn:
        'Segregate all functional safety circuits (E-Stop, interlocks) on hardwired paths isolated from wireless/IP stacks.',
      step2SafeguardingTr:
        'RED Madde 3(1)(a)/(b) uyumlu RF ekranlama, imzalı güvenli önyükleme (Secure Boot), TLS 1.3 / şifreli haberleşme ve CRA (EU) 2024/2847 SBOM zafiyet kontrolü.',
      step2SafeguardingEn:
        'RED Art. 3(1) EMC shielding, signed Secure Boot, encrypted authenticated radio links, and CRA (EU) 2024/2847 SBOM vulnerability management.',
      step3InformationForUseTr:
        'RF frekans bandı / EIRP beyanı, güvenlik güncelleme destek süresi ve ağ segmentasyon kılavuzu.',
      step3InformationForUseEn:
        'Declared RF bands/EIRP power, security patch support window, and network segmentation guidance.',
      residualRiskScore,
      residualRiskLevel: classifyResidualRisk(residualRiskScore),
      normativeRef: '2014/53/EU (RED), (EU) 2024/2847 (CRA), EN 301 489-1, EN IEC 62443-4-2'
    });
  }

  if (vector.foodContact || vector.isFoodProcessFacility) {
    const initialSeverity = 4;
    const initialProbability = 3;
    const initialRiskScore = initialSeverity * initialProbability;
    const residualRiskScore = 2;

    rows.push({
      hazardId: 'ISO12100-HYG-06',
      source: `foodContact=${vector.foodContact}, hygieneZone=${vector.hygieneZone}`,
      hazardGroupTr: 'Biyolojik ve Kimyasal Gıda Kontaminasyonu (Biyofilm, Yağ/Gres Sızıntısı, Migrasyon)',
      hazardGroupEn: 'Biological & Chemical Food Contamination (Biofilm Harborage, Lubricant Leak & Migration)',
      initialSeverity,
      initialProbability,
      initialRiskScore,
      initialRiskLevel: classifyInitialRisk(initialRiskScore),
      step1InherentlySafeTr:
        `Gıda temas bölgelerinde AISI 316L (Ra ≤ ${vector.hygieneZone === 'food_zone' ? '0.8' : '1.6'} µm), ölü bölgesiz CIP kaynak geometrisi ve NSF H1 gıda sınıfı yağlayıcılar.`,
      step1InherentlySafeEn:
        `AISI 316L surfaces (Ra ≤ ${vector.hygieneZone === 'food_zone' ? '0.8' : '1.6'} µm), crevice-free self-draining CIP welds, and NSF H1 food-grade lubricants.`,
      step2SafeguardingTr:
        '(EC) 1935/2004 migrasyon test belgeli contalar (PTFE/EPDM), çift dudaklı sızdırmazlık keçeleri ve sızıntı toplama tepsisi.',
      step2SafeguardingEn:
        '(EC) 1935/2004 migration-certified elastomers (PTFE/EPDM), double-lip shaft seals, and catch-tray leak containment.',
      step3InformationForUseTr:
        'Doğrulanmış CIP/SIP temizlik protokolü, alerjen çapraz bulaşma temizlik kontrol listesi ve gıda uygunluk beyanı (DoC).',
      step3InformationForUseEn:
        'Validated CIP/SIP sanitation protocol, allergen changeover checklist, and Food Contact Declaration of Compliance.',
      residualRiskScore,
      residualRiskLevel: classifyResidualRisk(residualRiskScore),
      normativeRef: 'EN 1672-2, EN ISO 14159, (EC) 1935/2004, ISO 22000'
    });
  }

  if (vector.atexZone !== 'none') {
    const isZone0 = vector.atexZone === 'zone_0_20';
    const isZone1 = vector.atexZone === 'zone_1_21';
    const initialSeverity = 5;
    const initialProbability = isZone0 ? 5 : isZone1 ? 4 : 3;
    const initialRiskScore = initialSeverity * initialProbability;
    const residualRiskScore = isZone0 ? 4 : 3;

    rows.push({
      hazardId: 'ISO12100-ATEX-07',
      source: `atexZone=${vector.atexZone}`,
      hazardGroupTr: 'Patlayıcı Ortam Tutuşma Tehlikesi (Kıvılcım, Sıcak Yüzey, Elektrostatik Deşarj)',
      hazardGroupEn: 'Explosive Atmosphere Ignition Hazard (Arc/Spark, Hot Surface & Electrostatic Discharge)',
      initialSeverity,
      initialProbability,
      initialRiskScore,
      initialRiskLevel: classifyInitialRisk(initialRiskScore),
      step1InherentlySafeTr:
        'Mekanik sürtünme ve aşırı ısınma kaynaklarının ortadan kaldırılması; iletken/antistatik malzemelerle eşpotansiyel kuşaklama.',
      step1InherentlySafeEn:
        'Eliminate mechanical friction/impact ignition sources and provide equipotential bonding across conductive parts.',
      step2SafeguardingTr:
        `EN IEC 60079-0 / EN ISO 80079-36 uyumlu Ex muhafaza (Ex d / Ex e / Ex i), ${vector.atexZone} kategorisine uygun Onaylanmış Kuruluş ATEX sertifikalı bileşenler.`,
      step2SafeguardingEn:
        `Ex-certified assemblies (Ex d / Ex e / Ex i) per EN IEC 60079-0 & EN ISO 80079-36 rated for ${vector.atexZone}.`,
      step3InformationForUseTr:
        'CE + Ex altıgen işareti, sıcaklık sınıfı (T1–T6) ve gaz/toz grubu işaretlemesi ile Ex bakım talimatları.',
      step3InformationForUseEn:
        'CE + Ex hexagon marking, temperature class (T1–T6), gas/dust group labeling, and Ex maintenance rules.',
      residualRiskScore,
      residualRiskLevel: classifyResidualRisk(residualRiskScore),
      normativeRef: '2014/34/EU (ATEX), EN IEC 60079-0, EN 1127-1, EN ISO 80079-36'
    });
  }

  if (vector.hasMovingParts) {
    const subCategory = vector.machineSubCategory ?? vector.machineSubType ?? 'general';
    const cTypeRows = getCTypeHazardsForCategory(subCategory);
    for (const cRow of cTypeRows) {
      rows.push(cRow);
    }
  }

  return rows;
}
