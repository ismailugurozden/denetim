import { canonicalSha256, evaluateAst } from './ast.js';
import { calculateHaccpPlan } from './calculators/haccp.js';
import { calculateIso12100Matrix } from './calculators/iso12100.js';
import { calculateIso13849 } from './calculators/iso13849.js';
import { calculateIso9001Gaps } from './calculators/iso9001.js';
import { calculatePedCategory } from './calculators/ped.js';
import type {
  DagCompilationResult,
  DirectiveDecision,
  EvidenceLock,
  ProductParameterVector,
  RuleNode
} from './schemas.js';

const MACHINERY_REGULATION_CUTOFF = '2027-01-20';

function upsertDirective(list: DirectiveDecision[], entry: DirectiveDecision): void {
  const existing = list.find((d) => d.code === entry.code);
  if (existing) {
    existing.reasonTr = `${existing.reasonTr} | ${entry.reasonTr}`;
    existing.reasonEn = `${existing.reasonEn} | ${entry.reasonEn}`;
    return;
  }
  list.push(entry);
}

/**
 * Compiles the full deterministic compliance Decision DAG for a product:
 * enforces EU directive mutual-exclusion rules (Machinery vs LVD, RED vs LVD/EMC,
 * 2006/42/EC vs (EU) 2023/1230), evaluates AST predicates, resolves evidence locks,
 * and invokes all 5 engineering calculators.
 */
export function compileComplianceDag(
  vector: ProductParameterVector,
  rules: RuleNode[],
  rulePackVersion: string,
  rulePackSha256: string,
  existingUnlocks: EvidenceLock[] = []
): DagCompilationResult {
  const inputSha256 = canonicalSha256(vector);
  const docDirectives: DirectiveDecision[] = [];
  const excludedDirectives: DirectiveDecision[] = [];
  const technicalFileStandardsSet = new Set<string>();

  const pedClassification = calculatePedCategory(
    vector.maxPressureBar,
    vector.vesselVolumeL,
    vector.fluidGroup
  );

  // 1. Machinery Directive (2006/42/EC) vs Regulation ((EU) 2023/1230) & LVD Mutual Exclusion
  if (vector.hasMovingParts) {
    const isNewMachineryReg = vector.marketDate >= MACHINERY_REGULATION_CUTOFF;

    if (isNewMachineryReg) {
      upsertDirective(docDirectives, {
        code: '(EU) 2023/1230',
        nameTr: 'Makine Tüzüğü (AB) 2023/1230',
        nameEn: 'Machinery Regulation (EU) 2023/1230',
        legalBasis: 'Regulation (EU) 2023/1230 (Applicable from 2027-01-20)',
        status: 'active_in_doc',
        reasonTr: `Piyasaya arz tarihi (${vector.marketDate}) ≥ 2027-01-20 ve hareketli aksam mevcut olduğu için 2006/42/AT yerine doğrudan (AB) 2023/1230 uygulanır.`,
        reasonEn: `Market placement date (${vector.marketDate}) ≥ 2027-01-20 with moving parts triggers Regulation (EU) 2023/1230.`
      });
      upsertDirective(excludedDirectives, {
        code: '2006/42/EC',
        nameTr: 'Eski Makine Direktifi 2006/42/AT',
        nameEn: 'Machinery Directive 2006/42/EC',
        legalBasis: 'Repealed by (EU) 2023/1230 Art. 51 on 2027-01-20',
        status: 'excluded_by_mutual_exclusion',
        reasonTr: '20 Ocak 2027 itibarıyla yürürlükten kalktığı için DoC üzerinde yer alamaz; yerine (AB) 2023/1230 geçmiştir.',
        reasonEn: 'Repealed effective 2027-01-20; replaced on EU DoC by Regulation (EU) 2023/1230.'
      });
    } else {
      upsertDirective(docDirectives, {
        code: '2006/42/EC',
        nameTr: 'Makine Emniyeti Direktifi 2006/42/AT',
        nameEn: 'Machinery Directive 2006/42/EC',
        legalBasis: 'Directive 2006/42/EC (Valid until 2027-01-19)',
        status: 'active_in_doc',
        reasonTr: `Piyasaya arz tarihi (${vector.marketDate}) < 2027-01-20 ve hareketli aksam mevcut olduğu için 2006/42/AT aktiftir.`,
        reasonEn: `Market placement date (${vector.marketDate}) < 2027-01-20 with moving parts triggers Directive 2006/42/EC.`
      });
      upsertDirective(excludedDirectives, {
        code: '(EU) 2023/1230',
        nameTr: 'Yeni Makine Tüzüğü (AB) 2023/1230',
        nameEn: 'Machinery Regulation (EU) 2023/1230',
        legalBasis: 'Regulation (EU) 2023/1230 Art. 54 (Applies from 2027-01-20)',
        status: 'not_applicable',
        reasonTr: `Piyasaya arz tarihi (${vector.marketDate}) 2027-01-20 geçiş tarihinden öncedir.`,
        reasonEn: `Market placement date (${vector.marketDate}) precedes mandatory application date 2027-01-20.`
      });
    }

    // Machinery ALWAYS absorbs LVD safety objectives -> LVD must NEVER appear on DoC
    upsertDirective(excludedDirectives, {
      code: '2014/35/EU (LVD)',
      nameTr: 'Alçak Gerilim Direktifi 2014/35/AB (LVD)',
      nameEn: 'Low Voltage Directive 2014/35/EU (LVD)',
      legalBasis: '2006/42/EC Annex I §1.5.1 / (EU) 2023/1230 Annex III §1.5.1',
      status: 'excluded_by_mutual_exclusion',
      reasonTr:
        'Makine mevzuatı elektrik güvenliği gereksinimlerini kapsadığı için 2014/35/AB (LVD) AB Uygunluk Beyanından (DoC) ZORUNLU olarak hariç tutulur; Teknik Dosyada EN 60204-1 kullanılır.',
      reasonEn:
        'Machinery legislation incorporates LVD safety objectives; 2014/35/EU (LVD) is MANDATORILY excluded from the EU DoC while EN 60204-1 is applied in the Technical File.'
    });

    technicalFileStandardsSet.add('EN ISO 12100:2010');
    technicalFileStandardsSet.add('EN ISO 13849-1:2023');
    technicalFileStandardsSet.add('EN 60204-1:2018');
    if (vector.isHighRiskAnnexI) {
      technicalFileStandardsSet.add('EN ISO 14119:2025');
      technicalFileStandardsSet.add('EN ISO 13850:2015');
    }
    const sub = vector.machineSubCategory ?? vector.machineSubType ?? 'general';
    if (sub === 'cnc_machine_tool') {
      technicalFileStandardsSet.add('EN ISO 16090-1:2022');
    } else if (sub === 'food_line' || sub === 'food_mixer' || (vector.foodContact && sub === 'general')) {
      technicalFileStandardsSet.add('EN 453:2014');
      technicalFileStandardsSet.add('EN 454:2014');
      technicalFileStandardsSet.add('EN 1672-2:2020');
    } else if (sub === 'packaging') {
      technicalFileStandardsSet.add('EN 415-1:2014');
      technicalFileStandardsSet.add('EN 415-10:2014');
    } else if (sub === 'plastic_injection') {
      technicalFileStandardsSet.add('EN ISO 20430:2020');
    } else if (sub === 'conveyor') {
      technicalFileStandardsSet.add('EN 619:2022');
    } else if (sub === 'robot_cobot') {
      technicalFileStandardsSet.add('EN ISO 10218-1:2025');
    } else if (sub === 'press') {
      technicalFileStandardsSet.add('EN ISO 16092-1:2018');
    } else if (sub === 'shredder') {
      technicalFileStandardsSet.add('EN 12012-1:2018');
    } else if (sub === 'liquid_pump') {
      technicalFileStandardsSet.add('EN 13951:2012');
    } else if (sub === 'centrifuge') {
      technicalFileStandardsSet.add('EN 12505:2000+A1:2009');
    } else if (sub === 'commercial_appliance') {
      technicalFileStandardsSet.add('EN 60335-1:2023');
    }
  }

  if (vector.hasAdaptiveAI) {
    const preCutoffIdx = excludedDirectives.findIndex(
      (d) => d.code === '(EU) 2023/1230' && d.status === 'not_applicable'
    );
    if (preCutoffIdx >= 0) {
      excludedDirectives.splice(preCutoffIdx, 1);
    }
    upsertDirective(docDirectives, {
      code: '(EU) 2023/1230',
      nameTr: 'Makine Tüzüğü (AB) 2023/1230',
      nameEn: 'Machinery Regulation (EU) 2023/1230',
      legalBasis: 'Regulation (EU) 2023/1230 Annex I Part A (Self-Evolving AI Software)',
      status: 'active_in_doc',
      reasonTr:
        'hasAdaptiveAI=true (kendi kendine evrilen AI emniyet yazılımı) seçildiği için Ek I Bölüm A uyarınca Modül B / Onaylanmış Kuruluş zorunludur.',
      reasonEn:
        'hasAdaptiveAI=true (self-evolving AI safety software) triggers mandatory Module B / Notified Body conformity assessment per Annex I Part A.'
    });
    technicalFileStandardsSet.add('Regulation (EU) 2023/1230 Annex I Part A (Adaptive AI · Module B / NB)');

    if (!vector.hasMovingParts && !vector.hasRadioModule) {
      upsertDirective(excludedDirectives, {
        code: '2014/35/EU (LVD)',
        nameTr: 'Alçak Gerilim Direktifi 2014/35/AB (LVD)',
        nameEn: 'Low Voltage Directive 2014/35/EU (LVD)',
        legalBasis: 'Regulation (EU) 2023/1230 Annex III §1.5.1',
        status: 'excluded_by_mutual_exclusion',
        reasonTr:
          'Uyarlanabilir AI (hasAdaptiveAI=true) nedeniyle ürün (AB) 2023/1230 Makine Tüzüğü kapsamına girdiğinden 2014/35/AB (LVD) AB Uygunluk Beyanından ZORUNLU olarak hariç tutulur; Teknik Dosyada EN 60204-1 uygulanır.',
        reasonEn:
          'Product falls under Regulation (EU) 2023/1230 due to adaptive AI safety software; 2014/35/EU (LVD) is excluded from the EU DoC while EN 60204-1 applies in the Technical File.'
      });
    }
  }

  // 2. Radio Equipment Directive (RED) & CRA + LVD/EMC Mutual Exclusion
  if (vector.hasRadioModule) {
    upsertDirective(docDirectives, {
      code: '2014/53/EU (RED)',
      nameTr: 'Telsiz Ekipmanları Direktifi 2014/53/AB (RED)',
      nameEn: 'Radio Equipment Directive 2014/53/EU (RED)',
      legalBasis: 'Directive 2014/53/EU Art. 3(1)(a), 3(1)(b), 3(2)',
      status: 'active_in_doc',
      reasonTr: `Kablosuz/RF modül (${vector.radioProtocols.join(', ') || 'RF'}) bulunduğu için 2014/53/AB (RED) zorunludur.`,
      reasonEn: `Presence of radio transceiver module (${vector.radioProtocols.join(', ') || 'RF'}) mandates Directive 2014/53/EU (RED).`
    });

    upsertDirective(docDirectives, {
      code: '(EU) 2024/2847 (CRA)',
      nameTr: 'Siber Dayanıklılık Tüzüğü (AB) 2024/2847 (CRA)',
      nameEn: 'Cyber Resilience Act (EU) 2024/2847 (CRA)',
      legalBasis: 'Regulation (EU) 2024/2847 Annex I',
      status: 'active_in_doc',
      reasonTr:
        'Radyo/ağ bağlantılı dijital ürünlerde SBOM, güvenli önyükleme ve zafiyet yönetimi gereklidir.',
      reasonEn:
        'Connected radio products with digital elements require SBOM, secure-by-default design, and vulnerability handling under CRA.'
    });

    // RED Art. 3(1)(a) & 3(1)(b) absorb LVD and EMC completely
    upsertDirective(excludedDirectives, {
      code: '2014/35/EU (LVD)',
      nameTr: 'Alçak Gerilim Direktifi 2014/35/AB (LVD)',
      nameEn: 'Low Voltage Directive 2014/35/EU (LVD)',
      legalBasis: '2014/53/EU Art. 3(1)(a) & 2014/35/EU Art. 1',
      status: 'excluded_by_mutual_exclusion',
      reasonTr:
        'RED Madde 3(1)(a) voltaj alt sınırı olmaksızın LVD güvenlik hedeflerini içerdiğinden 2014/35/AB DoC üzerinden hariç tutulur.',
      reasonEn:
        'RED Art. 3(1)(a) absorbs LVD electrical safety without lower voltage limit; 2014/35/EU is excluded from EU DoC.'
    });

    upsertDirective(excludedDirectives, {
      code: '2014/30/EU (EMC)',
      nameTr: 'Elektromanyetik Uyumluluk Direktifi 2014/30/AB (EMC)',
      nameEn: 'Electromagnetic Compatibility Directive 2014/30/EU (EMC)',
      legalBasis: '2014/53/EU Art. 3(1)(b) & 2014/30/EU Art. 2(2)(a)',
      status: 'excluded_by_mutual_exclusion',
      reasonTr:
        'RED Madde 3(1)(b) EMC uyumluluğunu kapsadığı için 2014/30/AB (EMC) DoC üzerinde ayrıca beyan edilemez.',
      reasonEn:
        'RED Art. 3(1)(b) absorbs EMC essential requirements; 2014/30/EU (EMC) is excluded from EU DoC.'
    });

    technicalFileStandardsSet.add('EN 300 328 V2.2.2');
    technicalFileStandardsSet.add('EN 301 489-1 V2.2.3');
    technicalFileStandardsSet.add('EN IEC 62443-4-2');
    if (!vector.hasMovingParts) {
      technicalFileStandardsSet.add('EN 62368-1:2020');
    }
  } else if (vector.hasSoftwareOrFirmware && vector.hasElectronicControl) {
    upsertDirective(docDirectives, {
      code: '(EU) 2024/2847 (CRA)',
      nameTr: 'Siber Dayanıklılık Tüzüğü (AB) 2024/2847 (CRA)',
      nameEn: 'Cyber Resilience Act (EU) 2024/2847 (CRA)',
      legalBasis: 'Regulation (EU) 2024/2847 Art. 2 & Annex I',
      status: 'active_in_doc',
      reasonTr: 'Gömülü yazılım/firmware içeren elektronik kontrol sistemi nedeniyle CRA kapsamındadır.',
      reasonEn: 'Electronic control system with embedded firmware falls within CRA scope for products with digital elements.'
    });
    technicalFileStandardsSet.add('EN IEC 62443-4-2');
  }

  // 3. Standalone LVD (Only when NOT Machinery, NOT Adaptive AI, AND NOT Radio)
  const inLvdVoltageBand =
    (vector.voltageAc >= 50 && vector.voltageAc <= 1000) ||
    (vector.voltageDc >= 75 && vector.voltageDc <= 1500);
  if (!vector.hasMovingParts && !vector.hasAdaptiveAI && !vector.hasRadioModule && inLvdVoltageBand) {
    upsertDirective(docDirectives, {
      code: '2014/35/EU (LVD)',
      nameTr: 'Alçak Gerilim Direktifi 2014/35/AB (LVD)',
      nameEn: 'Low Voltage Directive 2014/35/EU (LVD)',
      legalBasis: 'Directive 2014/35/EU Art. 1 (50–1000 VAC / 75–1500 VDC)',
      status: 'active_in_doc',
      reasonTr: `Makine/RED istisnası yok ve çalışma gerilimi (${vector.voltageAc} VAC / ${vector.voltageDc} VDC) LVD bandındadır.`,
      reasonEn: `Neither Machinery nor RED applies and supply (${vector.voltageAc} VAC / ${vector.voltageDc} VDC) is within LVD limits.`
    });
    technicalFileStandardsSet.add('EN 61010-1:2010/A1:2019');
    technicalFileStandardsSet.add('EN 62368-1:2020');
    technicalFileStandardsSet.add('EN 60335-1:2023');
  }

  // 4. Standalone EMC (Only when NOT Radio)
  if (
    !vector.hasRadioModule &&
    (vector.hasElectronicControl || vector.voltageAc >= 50 || vector.voltageDc >= 12)
  ) {
    upsertDirective(docDirectives, {
      code: '2014/30/EU (EMC)',
      nameTr: 'Elektromanyetik Uyumluluk Direktifi 2014/30/AB (EMC)',
      nameEn: 'Electromagnetic Compatibility Directive 2014/30/EU (EMC)',
      legalBasis: 'Directive 2014/30/EU Art. 2',
      status: 'active_in_doc',
      reasonTr:
        'Elektronik/elektrikli aktif devre mevcut ve RED uygulanmadığı için 2014/30/AB (EMC) zorunludur.',
      reasonEn:
        'Active electrical/electronic apparatus without RED requires compliance with Directive 2014/30/EU (EMC).'
    });
    technicalFileStandardsSet.add('EN IEC 61000-6-2:2019');
    technicalFileStandardsSet.add('EN IEC 61000-6-4:2019');
  }

  // 5. RoHS (2011/65/EU + (EU) 2015/863) with LSSIT Exemption Check
  if (
    vector.hasElectronicControl ||
    vector.hasRadioModule ||
    vector.voltageAc > 0 ||
    vector.voltageDc > 0
  ) {
    if (vector.isLargeScaleStationaryIndustrialTool) {
      upsertDirective(excludedDirectives, {
        code: '2011/65/EU + (EU) 2015/863',
        nameTr: 'RoHS Direktifi 2011/65/AB + (AB) 2015/863',
        nameEn: 'RoHS Directive 2011/65/EU + (EU) 2015/863',
        legalBasis: 'Directive 2011/65/EU Art. 2(4)(d) (LSSIT Exclusion)',
        status: 'excluded_by_mutual_exclusion',
        reasonTr:
          'Büyük Ölçekli Sabit Endüstriyel Alet (LSSIT) beyanı nedeniyle RoHS Madde 2(4)(d) kapsamında muaf tutulmuştur.',
        reasonEn:
          'Excluded under RoHS Art. 2(4)(d) as a Large-Scale Stationary Industrial Tool (LSSIT).'
      });
    } else {
      upsertDirective(docDirectives, {
        code: '2011/65/EU + (EU) 2015/863',
        nameTr: 'RoHS Direktifi 2011/65/AB + (AB) 2015/863',
        nameEn: 'RoHS Directive 2011/65/EU + (EU) 2015/863',
        legalBasis: 'Directive 2011/65/EU & Delegated Directive (EU) 2015/863',
        status: 'active_in_doc',
        reasonTr:
          'Elektrikli/elektronik ekipman bileşenleri için 10 kısıtlı madde (Pb, Hg, Cd, Cr6+, PBB, PBDE, DEHP, BBP, DBP, DIBP) uyumu zorunludur.',
        reasonEn:
          'EEE components require restricted-substance compliance across all 10 RoHS substances.'
      });
      technicalFileStandardsSet.add('EN IEC 63000:2018');
    }
  }

  // 6. Pressure Equipment Directive (PED 2014/68/EU)
  if (pedClassification.applicable && pedClassification.category !== 'NONE') {
    if (pedClassification.category === 'SEP') {
      upsertDirective(excludedDirectives, {
        code: '2014/68/EU (PED)',
        nameTr: 'Basınçlı Ekipmanlar Direktifi 2014/68/AB (PED)',
        nameEn: 'Pressure Equipment Directive 2014/68/EU (PED)',
        legalBasis: 'Directive 2014/68/EU Art. 4(3) (SEP)',
        status: 'not_applicable',
        reasonTr:
          'Basınçlı kap İyi Mühendislik Uygulaması (SEP) sınıfındadır; DoC üzerinde beyan edilmez ve PED CE işareti basılmaz.',
        reasonEn:
          'Classified as Sound Engineering Practice (SEP) under Art. 4(3); excluded from DoC and PED CE marking.'
      });
    } else {
      upsertDirective(docDirectives, {
        code: '2014/68/EU (PED)',
        nameTr: 'Basınçlı Ekipmanlar Direktifi 2014/68/AB (PED)',
        nameEn: 'Pressure Equipment Directive 2014/68/EU (PED)',
        legalBasis: `Directive 2014/68/EU Annex II (${pedClassification.category})`,
        status: 'active_in_doc',
        reasonTr: pedClassification.rationaleTr,
        reasonEn: pedClassification.rationaleEn
      });
      technicalFileStandardsSet.add('EN 13445-1..5');
    }
  }

  // 7. ATEX Directive (2014/34/EU)
  if (vector.atexZone !== 'none') {
    upsertDirective(docDirectives, {
      code: '2014/34/EU (ATEX)',
      nameTr: 'Patlayıcı Ortamlar Direktifi 2014/34/AB (ATEX)',
      nameEn: 'ATEX Equipment Directive 2014/34/EU',
      legalBasis: `Directive 2014/34/EU (${vector.atexZone})`,
      status: 'active_in_doc',
      reasonTr: `Ekipman ${vector.atexZone} patlayıcı atmosfer bölgesi için tasarlandığından ATEX Direktifi zorunludur.`,
      reasonEn: `Equipment intended for explosive atmosphere (${vector.atexZone}) requires 2014/34/EU (ATEX) conformity.`
    });
    technicalFileStandardsSet.add('EN IEC 60079-0:2018');
    technicalFileStandardsSet.add('EN 1127-1:2019');
    technicalFileStandardsSet.add('EN ISO 80079-36:2016');
  }

  // 8. Food Contact Materials Regulation ((EC) 1935/2004)
  if (vector.foodContact) {
    upsertDirective(docDirectives, {
      code: '(EC) 1935/2004',
      nameTr: 'Gıda ile Temas Eden Malzemeler Tüzüğü (AT) 1935/2004',
      nameEn: 'Food Contact Materials Regulation (EC) No 1935/2004',
      legalBasis: 'Regulation (EC) 1935/2004 & GMP (EC) 2023/2006',
      status: 'active_in_doc',
      reasonTr:
        'Doğrudan gıda teması bulunduğu için (AT) 1935/2004 migrasyon ve hijyenik tasarım uygunluğu zorunludur.',
      reasonEn:
        'Direct food contact surfaces require compliance with Regulation (EC) 1935/2004 and GMP (EC) 2023/2006.'
    });
    technicalFileStandardsSet.add('EN 1672-2:2020');
    technicalFileStandardsSet.add('EN ISO 14159:2008');
  }

  // 8B. V4.0 Phase 2 Extended AB CE & Global Regimes
  if (vector.isConstructionProduct) {
    upsertDirective(docDirectives, {
      code: '(EU) 2024/3110 (CPR)',
      nameTr: 'Yapı Malzemeleri Tüzüğü (AB) 2024/3110 (CPR)',
      nameEn: 'Construction Products Regulation (EU) 2024/3110 (CPR)',
      legalBasis: 'Regulation (EU) 2024/3110 & 305/2011 Transition (DoPC + DPP)',
      status: 'active_in_doc',
      reasonTr:
        'Yapı malzemesi kapsamı nedeniyle Performans ve Uygunluk Beyanı (DoPC), AVCP değerlendirmesi ve yaşam döngüsü EPD beyanı zorunludur.',
      reasonEn:
        'Construction product classification requires a Declaration of Performance and Conformity (DoPC), AVCP verification, and EPD sustainability metrics.'
    });
    technicalFileStandardsSet.add('EN 1090-1');
    technicalFileStandardsSet.add('EN 15804+A2');
  }

  if (vector.isMedicalDevice) {
    upsertDirective(docDirectives, {
      code: '(EU) 2017/745 (MDR)',
      nameTr: 'Tıbbi Cihaz Tüzüğü (AB) 2017/745 (MDR)',
      nameEn: 'Medical Devices Regulation (EU) 2017/745 (MDR)',
      legalBasis: 'Regulation (EU) 2017/745 Annex I GSPR, Annex II & EUDAMED UDI',
      status: 'active_in_doc',
      reasonTr:
        'Tıbbi cihaz sınıflandırması Annex I GSPR, EUDAMED UDI-DI, EN ISO 14971 risk yönetimi ve Klinik Değerlendirme (CER) zorunluluğu doğurur.',
      reasonEn:
        'Medical device scope triggers Annex I GSPR, EUDAMED UDI registration, EN ISO 14971 risk management, and Clinical Evaluation Report (CER).'
    });
    technicalFileStandardsSet.add('EN ISO 13485:2016');
    technicalFileStandardsSet.add('EN ISO 14971:2019');
    technicalFileStandardsSet.add('IEC 62304');
    if (vector.hasElectronicControl || vector.voltageAc > 0 || vector.voltageDc > 0) {
      technicalFileStandardsSet.add('EN 60601-1:2006/A2:2021');
    }
  }

  if (vector.isPpeProduct) {
    upsertDirective(docDirectives, {
      code: '(EU) 2016/425 (PPE)',
      nameTr: 'Kişisel Koruyucu Donanım Tüzüğü (AB) 2016/425 (KKD)',
      nameEn: 'Personal Protective Equipment Regulation (EU) 2016/425 (PPE)',
      legalBasis: 'Regulation (EU) 2016/425 Annex I–V (Category I–III)',
      status: 'active_in_doc',
      reasonTr:
        'KKD donanımında Kategori I/II/III risk sınıfı ve Kategori II–III için Modül B AB Tip İncelemesi zorunludur.',
      reasonEn:
        'PPE scope requires Category I–III risk classification and Module B EU Type-Examination for Category II–III equipment.'
    });
    technicalFileStandardsSet.add('EN ISO 13688:2013+A1:2021');
  }

  if (vector.isToyProduct) {
    upsertDirective(docDirectives, {
      code: '2009/48/EC (TSD)',
      nameTr: 'Oyuncak Güvenliği 2009/48/AT & (AB) 2025/2509 Tüzüğü Geçişi',
      nameEn: 'Toy Safety Directive 2009/48/EC & Regulation (EU) 2025/2509 Transition',
      legalBasis: 'Directive 2009/48/EC & Reg. (EU) 2025/2509 (Full App. 2030-08-01)',
      status: 'active_in_doc',
      reasonTr:
        'Oyuncak ürünlerinde EN 71-1/2/3 mekanik, yanmazlık ve ağır metal migrasyon testleri ile yaş uyarıları zorunludur; (AB) 2025/2509 ile DPP ve PFAS/bisfenol yasakları takvimine uyulmalıdır.',
      reasonEn:
        'Toy classification mandates EN 71-1/2/3 testing and age warnings while preparing for Toy DPP and PFAS/bisphenol bans under Reg. (EU) 2025/2509.'
    });
    technicalFileStandardsSet.add('EN 71-1:2014+A1:2018');
    technicalFileStandardsSet.add('EN 71-2:2020');
    technicalFileStandardsSet.add('EN 71-3:2019+A1:2021');
  }

  if (vector.chemicalReachKkdiskScope) {
    upsertDirective(docDirectives, {
      code: '(EC) 1907/2006 (REACH) & KKDİK',
      nameTr: 'REACH (AB) 1907/2006 & KKDİK Kimyasal Uyumu',
      nameEn: 'REACH (EC) 1907/2006 & TR KKDİK Compliance',
      legalBasis: 'REACH Art. 33 SVHC, ECHA SCIP & KKDİK EK-II SDS',
      status: 'active_in_doc',
      reasonTr:
        'AB REACH ve Türkiye KKDİK kapsamında >%0.1 w/w SVHC bildirimi, ECHA SCIP kaydı ve KDU onaylı GBF hazırlanmalıdır.',
      reasonEn:
        'Requires REACH/KKDİK >0.1% w/w SVHC communication, ECHA SCIP submission, and certified Safety Data Sheets (SDS).'
    });
    technicalFileStandardsSet.add('ECHA SCIP / SVHC >0.1% w/w');
  }

  if (vector.usFda21CfrScope) {
    upsertDirective(docDirectives, {
      code: 'US FDA 21 CFR (Part 11/117/820)',
      nameTr: 'ABD FDA 21 CFR (Part 11 / FSMA 117 / QMSR 820)',
      nameEn: 'US FDA 21 CFR (Part 11 / FSMA Part 117 / QMSR Part 820)',
      legalBasis: '21 CFR Part 11 Electronic Records, Part 117 HARPC & QMSR 820',
      status: 'active_in_doc',
      reasonTr:
        'ABD pazarı için FDA tesis kaydı, FSMA HARPC/FSVP planı ve 21 CFR Part 11 elektronik denetim izi doğrulaması zorunludur.',
      reasonEn:
        'US market entry mandates FDA facility registration, FSMA HARPC/FSVP food safety plan, and 21 CFR Part 11 audit trails.'
    });
    technicalFileStandardsSet.add('FSMA HARPC / 21 CFR Part 11');
  }

  if (vector.ukcaMarketScope) {
    upsertDirective(docDirectives, {
      code: 'UKCA (UK SI Conformity)',
      nameTr: 'Birleşik Krallık UKCA İşaretlemesi ve Birleşik Krallık DoC',
      nameEn: 'UKCA Marking (UK Statutory Instruments & UK DoC)',
      legalBasis: 'UK Supply of Machinery (Safety) Regs 2008 & UK Designated Standards',
      status: 'active_in_doc',
      reasonTr:
        'Büyük Britanya pazarı için AB DoC yerine UK SI mevzuatına atıflı UK DoC, Birleşik Krallık Yetkili Temsilcisi ve BS atanmış standartlar gereklidir.',
      reasonEn:
        'Great Britain placement requires a UK Declaration of Conformity citing UK Statutory Instruments and UK Designated Standards.'
    });
    technicalFileStandardsSet.add('UK Designated Standards & UK DoC');
  }

  if (vector.automotiveIatfScope) {
    upsertDirective(docDirectives, {
      code: 'IATF 16949:2016',
      nameTr: 'Otomotiv Kalite Yönetim Sistemi IATF 16949:2016',
      nameEn: 'Automotive Quality Management System IATF 16949:2016',
      legalBasis: 'IATF 16949:2016 Cl. 8.3/8.5 & AIAG-VDA Core Tools',
      status: 'active_in_doc',
      reasonTr:
        'Otomotiv OEM tedarik zinciri için AIAG-VDA DFMEA/PFMEA, APQP, PPAP Level 3 ve MSA/SPC istatistiksel yeterlilik zorunludur.',
      reasonEn:
        'Automotive tier supply mandates AIAG-VDA DFMEA/PFMEA, APQP, PPAP Level 3, and MSA/SPC capability records.'
    });
    technicalFileStandardsSet.add('AIAG-VDA FMEA / APQP / PPAP');
  }

  if (vector.aerospaceAs9100Scope) {
    upsertDirective(docDirectives, {
      code: 'AS9100D / EN 9100:2018',
      nameTr: 'Havacılık, Uzay ve Savunma Kalite Standardı AS9100D / EN 9100',
      nameEn: 'Aerospace Quality Management Standard AS9100D / EN 9100:2018',
      legalBasis: 'AS9100D Cl. 8.1.4 Counterfeit Prevention & AS9102 FAI',
      status: 'active_in_doc',
      reasonTr:
        'Havacılık/savunma üretiminde sahte parça önleme (Cl. 8.1.4), FOD kontrolü, Kritik Unsurlar ve AS9102 İlk Ürün Muayenesi (FAI) zorunludur.',
      reasonEn:
        'Aerospace production requires Counterfeit Parts Prevention (Cl. 8.1.4), FOD control, Key Characteristics, and AS9102 First Article Inspection (FAI).'
    });
    technicalFileStandardsSet.add('AS9102 FAI');
  }

  // 9. Evaluate RulePack AST nodes & resolve Evidence Locks
  const unlockMap = new Map<string, EvidenceLock>();
  for (const unlock of existingUnlocks) {
    unlockMap.set(unlock.lockId, unlock);
    unlockMap.set(unlock.ruleId, unlock);
  }

  const triggeredRules: RuleNode[] = [];
  const evidenceLockMap = new Map<string, EvidenceLock>();

  for (const rule of rules) {
    if (!evaluateAst(rule.predicate, vector)) {
      continue;
    }
    // Refine PED / SPVD domain rules using exact Annex II classification & fluid group
    if (rule.id === 'PATX-002' && !pedClassification.notifiedBodyRequired) {
      continue;
    }
    if (
      rule.id === 'PATX-006' &&
      (vector.fluidGroup !== 'group2_gas' || vector.foodContact || pedClassification.category === 'SEP')
    ) {
      continue;
    }
    triggeredRules.push(rule);

    if (rule.evidenceLockPrefix) {
      const lockId = `LOCK-${rule.id}`;
      const existing = unlockMap.get(lockId) ?? unlockMap.get(rule.id);
      if (!evidenceLockMap.has(lockId)) {
        evidenceLockMap.set(lockId, {
          lockId,
          ruleId: rule.id,
          prefix: rule.evidenceLockPrefix,
          normativeCode: rule.normativeCode,
          clauseCode: rule.clauseCode,
          promptTr: rule.evidenceLockPromptTr ?? rule.titleTr,
          promptEn: rule.evidenceLockPromptEn ?? rule.titleEn,
          status: existing?.status === 'unlocked' ? 'unlocked' : 'locked',
          reportReference: existing?.reportReference,
          accreditedLab: existing?.accreditedLab,
          issuedDate: existing?.issuedDate,
          verifiedByEngineer: existing?.verifiedByEngineer
        });
      }
    }
  }

  // 10. Execute all 5 deterministic engineering calculators
  const iso12100Matrix = calculateIso12100Matrix(vector);
  const iso13849 = calculateIso13849(vector.iso13849Input, vector.hasMovingParts);
  const haccpPlan = calculateHaccpPlan(vector);
  const iso9001Gaps = calculateIso9001Gaps(vector);

  const notifiedBodyMandatory =
    pedClassification.notifiedBodyRequired ||
    vector.isHighRiskAnnexI ||
    Boolean(vector.hasAdaptiveAI) ||
    Boolean(vector.isMedicalDevice) ||
    vector.atexZone === 'zone_0_20' ||
    vector.atexZone === 'zone_1_21' ||
    triggeredRules.some((r) => r.evidenceLockPrefix === 'ONAYLANMIŞ_KURULUŞ_ZORUNLU');

  return {
    inputSha256,
    rulePackVersion,
    rulePackSha256,
    docDirectives,
    excludedDirectives,
    technicalFileStandards: Array.from(technicalFileStandardsSet).sort(),
    triggeredRules,
    evidenceLocks: Array.from(evidenceLockMap.values()),
    iso12100Matrix,
    iso13849,
    haccpPlan,
    iso9001Gaps,
    pedClassification,
    notifiedBodyMandatory
  };
}
