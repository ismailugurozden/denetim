import { C_TYPE_HAZARD_LIBRARY, type CTypeLibraryKey } from '@isohaccp/compiler-core';
import type { RuleNode } from './types.js';

const ast = {
  eq: (field: any, value: string | number | boolean) => ({ op: 'eq' as const, field, value }),
  neq: (field: any, value: string | number | boolean) => ({ op: 'neq' as const, field, value }),
  and: (...args: any[]) => ({ op: 'and' as const, args }),
  or: (...args: any[]) => ({ op: 'or' as const, args })
};

export interface CTypeHazardMatrixSpec {
  subCategory: CTypeLibraryKey;
  standard: string;
  hazardCount: number;
  hazardIds: string[];
}

export const C_TYPE_HAZARD_MATRIX_SPECS: CTypeHazardMatrixSpec[] = (
  Object.keys(C_TYPE_HAZARD_LIBRARY) as CTypeLibraryKey[]
).map((key) => ({
  subCategory: key,
  standard: C_TYPE_HAZARD_LIBRARY[key][0]?.normativeRef ?? '',
  hazardCount: C_TYPE_HAZARD_LIBRARY[key].length,
  hazardIds: C_TYPE_HAZARD_LIBRARY[key].map((h) => h.hazardId)
}));

/**
 * V5.0 Module 5: Deterministic Type-C Machinery Rule Library covering:
 * - CNC / Takım Tezgahları (EN ISO 16090-1:2022)
 * - Paketleme Makineleri (EN 415-1:2014 / EN 415-10:2014)
 * - Plastik Enjeksiyon (EN ISO 20430:2020)
 * - Konveyörler (EN 619:2022)
 * - Gıda Hatları (EN 453:2014 / EN 454:2014 / EN 1672-2:2020)
 */
export const C_TYPE_MACHINERY_RULES: RuleNode[] = [
  // =========================================================================
  // 1. CNC / TAKIM TEZGAHLARI (EN ISO 16090-1:2022)
  // =========================================================================
  {
    id: 'CTYPE-001',
    domain: 'machinery',
    normativeCode: 'EN ISO 16090-1:2022 (C-Type)',
    clauseCode: 'Cl. 5.2.3 (Guard Glazing & Chip/Projectile Containment)',
    titleTr: 'CNC İşleme Merkezi Darbe Dayanımlı Polikarbonat Muhafaza & Fırlama Koruması',
    titleEn: 'CNC Machining Centre Impact-Resistant Guard Glazing & Ejection Containment',
    structuralHeadingTr: 'EN ISO 16090-1 Madde 5.2.3 Talaş/Parça Fırlama Dayanım ve Görüş Camı Doğrulaması',
    structuralHeadingEn: 'EN ISO 16090-1 Cl. 5.2.3 Guard Impact Resistance & Viewing Window Spec',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "cnc_machine_tool"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'cnc_machine_tool')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 16090-1 Ek A uyarınca kabin sacı ve polikarbonat güvenlik camı darbe direnç sınıfı (B/C) balistik test raporu ile değişim ömrü etiketi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 16090-1 Annex A enclosure wall & polycarbonate glazing impact-resistance test certificate (Class B/C).',
    severity: 'critical'
  },
  {
    id: 'CTYPE-002',
    domain: 'machinery',
    normativeCode: 'EN ISO 16090-1:2022 (C-Type)',
    clauseCode: 'Cl. 5.2.4 & Cl. 5.10 (Spindle Guard Locking & STO/SLS Mode Control)',
    titleTr: 'CNC İş Mili Kilitlemeli Kapı (EN ISO 14119) & Güvenli Hız Sınırlama (SLS)',
    titleEn: 'CNC Spindle Guard Locking Interlock & Safe Limited Speed (Mode 2 Setting)',
    structuralHeadingTr: 'İş Mili Durma Algılamalı Kapı Kilidi, Mod Seçici Anahtar ve STO/SLS Fonksiyonel Emniyet',
    structuralHeadingEn: 'Zero-Speed Spindle Door Interlocking, Operating Mode Selector & STO/SLS Safety',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "cnc_machine_tool"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'cnc_machine_tool')
    ),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Solenoid kapı kilidi (EN ISO 14119) ve CNC sürücü STO/SLS emniyet kartı için PLr / SIL doğrulama raporu ile Mode 2 onay butonu devresi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 14119 guard-locking switch & drive STO/SLS functional safety PLr certificate.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-003',
    domain: 'machinery',
    normativeCode: 'EN ISO 16090-1:2022 (C-Type)',
    clauseCode: 'Cl. 5.6 & Cl. 5.12 (Coolant Mist Extraction & Chuck Clamping Pressure)',
    titleTr: 'CNC Soğutucu Buhar Emişi, Yangın Kilidi & Hidrolik Ayna Sıkma Basıncı İzleme',
    titleEn: 'CNC Coolant Mist Extraction Interlock, Swarf Fire Control & Chuck Pressure Monitoring',
    structuralHeadingTr: 'Negatif Basınçlı Mist Filtrasyon Arabirimi ve Ayna Basınç Düşümü Kilidi',
    structuralHeadingEn: 'Enclosure Coolant Mist Extraction, Fire Suppression & Clamping Pressure Interlock',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "cnc_machine_tool"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'cnc_machine_tool')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'CNC kabin emiş debisi teknik verisi, yağlı talaş yangın kesme kilidi ve iş mili dönerken hidrolik ayna basınç düşümü stop devresi belgelenmelidir.',
    evidenceLockPromptEn:
      'Document coolant mist extraction interlock and hydraulic chuck clamping-pressure loss stop verification.',
    severity: 'major'
  },

  // =========================================================================
  // 2. PAKETLEME MAKİNELERİ (EN 415-1:2014 & EN 415-10:2014)
  // =========================================================================
  {
    id: 'CTYPE-004',
    domain: 'machinery',
    normativeCode: 'EN 415-10:2014 (C-Type)',
    clauseCode: 'Cl. 5.2 (Sealing Jaws & Cutting Knife Guarding)',
    titleTr: 'Paketleme Isıtmalı Yapıştırma Çenesi & Kesme Bıçağı Emniyet Kilidi (EN 415-10)',
    titleEn: 'Packaging Heated Sealing Jaws & Cutting Knife Interlocked Guarding (EN 415-10)',
    structuralHeadingTr: 'EN 415-10 Çene Kapama Koruması, Pnömatik Basınç Tahliye ve Sıcak Yüzey İzolasyonu',
    structuralHeadingEn: 'EN 415-10 Sealing Jaw Interlock, Pneumatic Dump Valve & Thermal Protection',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "packaging"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'packaging')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 415-10 uyarınca çene kapanma stroku/enerji tahliye testi, ışık perdesi durma mesafesi (EN ISO 13855) ve ısıtmalı çene kapağı doğrulaması eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 415-10 sealing jaw dump-valve test, EN ISO 13855 light curtain stopping time, and guard verification.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-005',
    domain: 'machinery',
    normativeCode: 'EN 415-10:2014 (C-Type)',
    clauseCode: 'Cl. 5.2.2 (Infeed / Outfeed Tunnel Safety Distance)',
    titleTr: 'Paketleme Giriş / Çıkış Tüneli Erişim Mesafesi ve Sıkışma Koruması (EN ISO 13857)',
    titleEn: 'Packaging Infeed / Discharge Tunnel Reach Distance & Flap Interlock (EN 415-10)',
    structuralHeadingTr: 'Tünel Açıklığı — Tehlike Bölgesi Mesafe Hesabı ve Mafsallı Kapak Swici',
    structuralHeadingEn: 'Tunnel Aperture to Hazard Zone Reach Calculation & Hinged Flap Interlock',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "packaging"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'packaging')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN 415-10 ve EN ISO 13857 Tablo 2/4 uyarınca giriş/çıkış tünel boyut çizimi (en az 850 mm veya kilitlemeli tünel kapağı) doğrulanmalıdır.',
    evidenceLockPromptEn:
      'Verify EN 415-10 & EN ISO 13857 tunnel reach dimension drawing (≥ 850 mm or interlocked hinged flap).',
    severity: 'major'
  },
  {
    id: 'CTYPE-006',
    domain: 'machinery',
    normativeCode: 'EN 415-1:2014 (C-Type)',
    clauseCode: 'Cl. 5.3 (Film Unwind Reel & Roller Nip Points)',
    titleTr: 'Ambalaj Film Çözücü, Çekici Rulo & Sarıcı Nip Noktası Koruyucuları (EN 415-1)',
    titleEn: 'Packaging Film Unwind, Dancer Roller & Rewinder Nip-Point Safeguarding (EN 415-1)',
    structuralHeadingTr: 'EN 415-1 Film Rulosu Nip Noktası Sabit Muhafazaları ve Düşük Hızlı Sürme (Inch) Devresi',
    structuralHeadingEn: 'EN 415-1 Film Feed Roller Nip-Point Guards & Safe Inching Control Circuit',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "packaging"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'packaging')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN 415-1 uyarınca film çekici rulo sıkışma noktası koruyucuları ve bakım/film sürme için tutmalı (hold-to-run) düşük hız kontrolü doğrulanmalıdır.',
    evidenceLockPromptEn:
      'Document EN 415-1 film roller nip-point guarding and hold-to-run safe inching mode for film threading.',
    severity: 'major'
  },

  // =========================================================================
  // 3. PLASTİK ENJEKSİYON MAKİNELERİ (EN ISO 20430:2020)
  // =========================================================================
  {
    id: 'CTYPE-007',
    domain: 'machinery',
    normativeCode: 'EN ISO 20430:2020 (C-Type)',
    clauseCode: 'Cl. 5.2.1 (Mould Area Interlocking & Scotch Drop-Bar)',
    titleTr: 'Plastik Enjeksiyon Kalıp Kapama Çift Kilitlemeli Emniyet Kapısı (PL e · EN ISO 20430)',
    titleEn: 'Injection Moulding Dual-Interlocked Mould Gate & Mechanical Restraint (EN ISO 20430)',
    structuralHeadingTr: 'EN ISO 20430 Madde 5.2.1 Ön/Arka Kalıp Kapısı Elektriksel + Hidrolik/Mekanik Kilit (PL e)',
    structuralHeadingEn: 'EN ISO 20430 Cl. 5.2.1 Front/Rear Mould Gate Dual Electrical + Mechanical Interlock (PL e)',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "plastic_injection"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'plastic_injection')
    ),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 20430 uyarınca kalıp kapama hareketi için PL e / Cat 3-4 çift kanallı emniyet kapısı + hidrolik düşürme valfi/mekanik kilit devresi belgelenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 20430 PL e dual-channel mould area gate interlock & hydraulic/mechanical restraint validation.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-008',
    domain: 'machinery',
    normativeCode: 'EN ISO 20430:2020 (C-Type)',
    clauseCode: 'Cl. 5.3 (Nozzle Splash Guard & Plasticising Barrel Thermal Shield)',
    titleTr: 'Enjeksiyon Nozul Sıçrama Siperi Kilidi & Kovan Termal İzolasyon Koruması',
    titleEn: 'Injection Nozzle Interlocked Splash Guard & Heated Barrel Thermal Shroud',
    structuralHeadingTr: 'EN ISO 20430 Madde 5.3 Eriyik Polimer Sıçrama Muhafazası ve Purge Emniyeti',
    structuralHeadingEn: 'EN ISO 20430 Cl. 5.3 Melt Splash Nozzle Shield & Interlocked Purge Protection',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "plastic_injection"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'plastic_injection')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Nozul sıçrama siperi açıkken enjeksiyon ve plastikleştirme kesme kilidi ile kovan dış muhafaza yüzey sıcaklık testi (EN ISO 13732-1) eklenmelidir.',
    evidenceLockPromptEn:
      'Attach nozzle splash guard interlock functional test and EN ISO 13732-1 barrel cover touch temperature measurement.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-009',
    domain: 'machinery',
    normativeCode: 'EN ISO 20430:2020 (C-Type)',
    clauseCode: 'Cl. 5.4 & Cl. 5.7 (Hopper Feed-Throat & Tie-Bar / Core-Puller Guards)',
    titleTr: 'Enjeksiyon Besleme Hunisi (Hopper) Boğaz Koruması & İtici/Maça Kilitlemesi',
    titleEn: 'Injection Feed-Throat Hopper Grille & Tie-Bar / Core-Puller Access Interlock',
    structuralHeadingTr: 'Huni Boğazı Dönen Vida Erişim Koruması ve Arka Kalıp/Maça Emniyet Sınırı',
    structuralHeadingEn: 'Hopper Screw Entanglement Guarding & Core-Puller/Ejector Movement Interlocking',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "plastic_injection"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'plastic_injection')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 20430 uyarınca besleme hunisi koruyucu ızgarası (EN ISO 13857) ve arka kapı / hidrolik itici kilitleme devresi şeması doğrulanmalıdır.',
    evidenceLockPromptEn:
      'Verify EN ISO 20430 feed-throat guard geometry (EN ISO 13857) and core-puller/ejector gate interlock.',
    severity: 'major'
  },

  // =========================================================================
  // 4. KONVEYÖRLER (EN 619:2022)
  // =========================================================================
  {
    id: 'CTYPE-010',
    domain: 'machinery',
    normativeCode: 'EN 619:2022 (C-Type)',
    clauseCode: 'Cl. 5.1.1 (Head/Tail Roller & Chain Drive Nip-Point Enclosures)',
    titleTr: 'Konveyör Tambur / Rulo Sıkışma Noktası (Nip-Point) Kapamaları (EN 619 §5.1.1)',
    titleEn: 'Conveyor Head/Tail Pulley & Roller In-Running Nip Guards (EN 619 §5.1.1)',
    structuralHeadingTr: 'EN 619 Madde 5.1.1 Tahrik, Kuyruk ve Gergi Tamburu Nip Noktası Sabit Muhafazaları',
    structuralHeadingEn: 'EN 619 Cl. 5.1.1 Pulley & Chain Nip-Point Fixed Guards per EN ISO 13857',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "conveyor"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'conveyor')
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 619 §5.1.1 ve EN ISO 13857 uyarınca tüm tambur/zincir sıkışma noktası koruyucularının açıklık ve dayanım muayene raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 619 §5.1.1 & EN ISO 13857 roller/pulley nip-point guard aperture & rigidity inspection report.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-011',
    domain: 'machinery',
    normativeCode: 'EN 619:2022 (C-Type)',
    clauseCode: 'Cl. 5.4 & EN ISO 13850 (Pull-Wire Rope Emergency Stops)',
    titleTr: 'Konveyör Hattı Boyunca İpli Acil Durdurma & Hat Kopma Algılaması (EN 619 §5.4)',
    titleEn: 'Conveyor Line-Length Pull-Wire E-Stop Switches with Cable-Break Detection (EN 619 §5.4)',
    structuralHeadingTr: 'Erişilebilir Hat Uzunluğu Boyunca İpli Acil Durdurma Yerleşimi ve Yerel Reset',
    structuralHeadingEn: 'Pull-Wire Emergency Stop Coverage, Tension/Break Monitoring & Local Latch Reset',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "conveyor"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'conveyor')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Konveyör erişim bölgeleri boyunca ipli E-Stop şalter yerleşim planı (tel kopma izlemeli) ve durma mesafesi testi belgelenmelidir.',
    evidenceLockPromptEn:
      'Verify pull-wire E-Stop layout along accessible conveyor path and cable-break fault trip verification.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-012',
    domain: 'machinery',
    normativeCode: 'EN 619:2022 (C-Type)',
    clauseCode: 'Cl. 5.2 (Side Containment Rails & Transfer Shear Elimination)',
    titleTr: 'Konveyör Yük Düşme Korkulukları, Alt Geçit Tava & Transfer Noktası Koruması',
    titleEn: 'Conveyor Side Guard Rails, Underpass Catch Pans & Shear-Free Transfer Plates',
    structuralHeadingTr: 'EN 619 Madde 5.2 Birim Yük Tutma Bariyeri ve İstasyonlar Arası Geçiş Plakası',
    structuralHeadingEn: 'EN 619 Cl. 5.2 Load Retention Side Rails, Overhead Pans & Transfer Guards',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "conveyor"',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.eq('machineSubCategory', 'conveyor')
    ),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Eğimli ve yüksek konveyör kesitleri için yük tutucu yan korkuluklar ile geçiş noktası sıkışma plakası montaj kanıtı eklenmelidir.',
    evidenceLockPromptEn:
      'Document EN 619 side containment guard rails and shear-free transfer plates between adjacent conveyor sections.',
    severity: 'major'
  },

  // =========================================================================
  // 5. GIDA HATLARI (EN 453 / EN 454 / EN 1672-2)
  // =========================================================================
  {
    id: 'CTYPE-013',
    domain: 'machinery',
    normativeCode: 'EN 453:2014 / EN 454:2014 (C-Type)',
    clauseCode: 'Cl. 5.2 (Interlocked Bowl Guard & Run-Down Stopping Time)',
    titleTr: 'Gıda İşleme Hattı / Mikser Kilitlemeli Kazan Kapağı & Atalet Fren Testi',
    titleEn: 'Food Line / Mixer Interlocked Bowl Lid & Run-Down Brake Stopping Verification',
    structuralHeadingTr: 'EN 453 / EN 454 Madde 5.2 Kazan Kapağı Kilidi ve EN ISO 13855 Durma Süresi Doğrulaması',
    structuralHeadingEn: 'EN 453 / EN 454 Cl. 5.2 Bowl Guard Interlock & EN ISO 13855 Stopping Time Proof',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && (machineSubCategory == "food_line" || machineSubCategory == "food_mixer")',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(ast.eq('machineSubCategory', 'food_line'), ast.eq('machineSubCategory', 'food_mixer'))
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Kazan kapağı veya gözetleme ızgarası açıldığında karıştırıcı kolun operatör erişim süresinden önce durduğuna dair fren durma süresi ölçüm raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach brake run-down stopping-time measurement confirming agitator standstill before operator hand entry (EN 453/454).',
    severity: 'critical'
  },
  {
    id: 'CTYPE-014',
    domain: 'machinery',
    normativeCode: 'EN 1672-2:2020 (C-Type Hygiene)',
    clauseCode: 'Cl. 5.2 & Cl. 5.3 (Hygienic Surface Roughness Ra <= 0.8 um & Cleanability)',
    titleTr: 'Gıda Hattı Hijyenik Tasarım — Yüzey Pürüzlülüğü (Ra ≤ 0.8 µm) & Ölü Bölgesiz CIP',
    titleEn: 'Food Line Hygienic Design — Surface Roughness (Ra ≤ 0.8 µm) & Crevice-Free Cleanability',
    structuralHeadingTr: 'EN 1672-2 Gıda Zonu Kaynak Dikişi, Yarıçaplı İç Köşeler ve (EC) 1935/2004 Conta Kontrolü',
    structuralHeadingEn: 'EN 1672-2 Food Zone Weld Finish, Internal Radii & (EC) 1935/2004 Gasket Audit',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && (machineSubCategory == "food_line" || machineSubCategory == "food_mixer")',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(ast.eq('machineSubCategory', 'food_line'), ast.eq('machineSubCategory', 'food_mixer'))
    ),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Gıda temaslı paslanmaz yüzeyler için profilometre Ra ≤ 0.8 µm ölçüm raporu ve elastik contalar için (EC) 1935/2004 migrasyon test sertifikası eklenmelidir.',
    evidenceLockPromptEn:
      'Attach Ra ≤ 0.8 µm surface roughness profilometer test report and (EC) 1935/2004 elastomer migration certificates.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-015',
    domain: 'machinery',
    normativeCode: 'EN 1672-2:2020 & EN 60204-1',
    clauseCode: 'Cl. 5.4 (Washdown Ingress Protection & NSF H1 Lubricants)',
    titleTr: 'Gıda Hattı Basınçlı Yıkama Koruması (IP66/IP69K) & NSF H1 Gıda Yağlayıcı Sertifikası',
    titleEn: 'Food Line High-Pressure Washdown Enclosure Rating (IP66/IP69K) & NSF H1 Lubricants',
    structuralHeadingTr: 'Washdown Pano Sızdırmazlığı ve Tahrik Rulmanlarında Gıda Uyumlu (NSF H1) Yağlama',
    structuralHeadingEn: 'Washdown Cabinet Ingress Verification & Food-Grade NSF H1 Bearing Lubrication',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && (machineSubCategory == "food_line" || machineSubCategory == "food_mixer")',
    predicate: ast.and(
      ast.eq('hasMovingParts', true),
      ast.or(ast.eq('machineSubCategory', 'food_line'), ast.eq('machineSubCategory', 'food_mixer'))
    ),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Paslanmaz kontrol panosu IP66/IP69K sızdırmazlık sertifikası ve hat üzerindeki tüm tahrik/redüktörlerde NSF H1 gıda uyumlu yağlayıcı belgesi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach IP66/IP69K washdown enclosure rating certificate and NSF H1 food-grade lubricant CoC.',
    severity: 'major'
  },

  // =========================================================================
  // 6. ENDÜSTRİYEL ROBOT & COBOT (EN ISO 10218-1:2025 / ISO/TS 15066)
  // =========================================================================
  {
    id: 'CTYPE-016',
    domain: 'machinery',
    normativeCode: 'EN ISO 10218-1:2025 (C-Type)',
    clauseCode: 'Cl. 5.10 & ISO/TS 15066 (SMS / SSM / PFL Force Limits)',
    titleTr: 'Robot / Cobot İşbirliği Emniyet Modları (SMS/SSM/PFL) & Biyomekanik Kuvvet Testi',
    titleEn: 'Industrial Robot & Cobot Collaborative Modes (SMS/SSM/PFL) & Biomechanical Force Verification',
    structuralHeadingTr: 'EN ISO 10218-1 İşbirlikçi Çalışma Fonksiyonları ve ISO/TS 15066 Çarpışma Enerji Sınırları',
    structuralHeadingEn: 'EN ISO 10218-1 Collaborative Functions & ISO/TS 15066 Contact Force Validation',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "robot_cobot"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'robot_cobot')),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'ISO/TS 15066 uyarınca biyomekanik kuvvet/basınç ölçüm raporu veya Emniyetli Hız/Mesafe (SSM/SMS) alan tarayıcı durma süresi testi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach ISO/TS 15066 contact pressure/force measurement report or EN ISO 10218-1 SSM/SMS stop validation.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-017',
    domain: 'machinery',
    normativeCode: 'EN ISO 10218-1:2025 (C-Type)',
    clauseCode: 'Cl. 5.4 & Cl. 5.7 (Fail-Safe Axis Holding Brakes & 3-Pos Enabling Switch)',
    titleTr: 'Robot Eksen Tutma Frenleri & Öğretme Konsolu 3 Konumlu Onay Anahtarı',
    titleEn: 'Robot Fail-Safe Axis Holding Brakes & 3-Position Enabling Pendant Verification',
    structuralHeadingTr: 'Enerji Kesintisinde Düşme Önleyici Frenler, Gripper Parça Tutma ve Teach Hız Kilidi (≤ 250 mm/s)',
    structuralHeadingEn: 'Power-Loss Axis Brakes, Fail-Safe Gripper Retention & Reduced Teach Speed (≤ 250 mm/s)',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "robot_cobot"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'robot_cobot')),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Robot güvenlik kontrolcüsü PL d / Cat 3 sertifikası, teach pendant 3 konumlu enabling switch ve tutucu gripper enerji kesinti testi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach robot controller PL d / Cat 3 functional safety certificate and gripper power-loss retention verification.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-018',
    domain: 'machinery',
    normativeCode: 'EN ISO 10218-2:2025 (C-Type Cell Integration)',
    clauseCode: 'Cl. 5.6 (Cell Perimeter Safeguarding & External Trapped-Person Reset)',
    titleTr: 'Robot Hücre Çevre Koruması, Harici Sıfırlama & İçeriden Acil Çıkış Kilidi',
    titleEn: 'Robot Cell Perimeter Safeguarding, External Reset & Interior Trapped-Person Release',
    structuralHeadingTr: 'EN ISO 10218-2 Hücre Kapısı, Işık Perdesi Kilidi ve Dışarıdan Görsel Reset Şartı',
    structuralHeadingEn: 'EN ISO 10218-2 Perimeter Fencing Interlock, External Reset & Interior Escape',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "robot_cobot"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'robot_cobot')),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Hücre yerleşim planı, EN ISO 13855 erişim mesafesi hesabı ve dışarıdan manuel reset / içeriden çıkış prosedürü eklenmelidir.',
    evidenceLockPromptEn:
      'Document robot cell layout, EN ISO 13855 safety distance calculation, and external reset protocol.',
    severity: 'major'
  },

  // =========================================================================
  // 7. HİDROLİK / MEKANİK PRESLER (EN ISO 16092-1 / 16092-3)
  // =========================================================================
  {
    id: 'CTYPE-019',
    domain: 'machinery',
    normativeCode: 'EN ISO 16092-1:2018 (C-Type)',
    clauseCode: 'Cl. 5.3 (Type 4 AOPD Light Curtain & Two-Hand Control PL e)',
    titleTr: 'Pres Kalıp Alanı Tip 4 Işık Perdesi / Tip III-C Çift El Kumandası (PL e / Cat 4)',
    titleEn: 'Press Die Area Type 4 AOPD Light Curtain & Type III-C Two-Hand Control (PL e)',
    structuralHeadingTr: 'EN ISO 16092-1 Kalıp Erişim Koruması ve EN ISO 13855 Overrun Durma Mesafesi Hesabı',
    structuralHeadingEn: 'EN ISO 16092-1 Die-Zone Safeguarding & EN ISO 13855 Overrun Stopping Calculation',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "press"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'press')),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Pres durma süresi (stop-time / overrun) ölçüm raporu ve Tip 4 ışık perdesi ile EN ISO 13851 Tip III-C çift el emniyet rölesi doğrulaması eklenmelidir.',
    evidenceLockPromptEn:
      'Attach press stopping-time measurement report and Type 4 AOPD / Type III-C two-hand control verification.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-020',
    domain: 'machinery',
    normativeCode: 'EN ISO 16092-3:2018 (C-Type Hydraulic Press)',
    clauseCode: 'Cl. 5.2 (Dual-Monitored Press Safety Valve & Gravity Restraint Device)',
    titleTr: 'Pres Koçu Yerçekimi Düşme Tutucu (Restraint Device) & Çift İzlemeli Emniyet Valfi',
    titleEn: 'Hydraulic Press Slide Gravity Restraint Device & Monitored Redundant Press Valve',
    structuralHeadingTr: 'EN ISO 16092-3 Koç Düşmesi Önleme Kilidi ve Spool Pozisyon İzlemeli Valf Bloğu',
    structuralHeadingEn: 'EN ISO 16092-3 Monitored Mechanical Slide Restraint & Dynamic Press Safety Valve',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "press"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'press')),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Emniyetli pres valf bloğu PL e sertifikası, mekanik düşürme tutucu kilidi doğrulaması ve (EU) 2023/1230 Ek I Onaylanmış Kuruluş kaydı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach certified PL e monitored press safety valve certificate and slide-restraint verification.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-021',
    domain: 'machinery',
    normativeCode: 'EN ISO 16092-1:2018 & EN ISO 4413',
    clauseCode: 'Cl. 5.4 (Tool Ejection Containment & Hydraulic Anti-Whip Protection)',
    titleTr: 'Pres Kalıp Parça Fırlama Siperi & EN ISO 4413 Hidrolik Hortum Patlama Koruması',
    titleEn: 'Press Fragment Containment Guarding & EN ISO 4413 Hydraulic Anti-Whip Protection',
    structuralHeadingTr: 'Aşırı Tonaj Emniyeti, Hidrolik Akümülatör Tahliyesi ve Hortum Kırbaçlama Kılıfı',
    structuralHeadingEn: 'Overload Pressure Relief, Accumulator Dump Valve & Anti-Whip Hose Sleeving',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "press"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'press')),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Hidrolik şema (EN ISO 4413), akümülatör otomatik deşarj doğrulaması ve yüksek basınç hortum koruma kılıf listesi belgelenmelidir.',
    evidenceLockPromptEn:
      'Document EN ISO 4413 hydraulic circuit, accumulator depressurization check, and anti-whip hose protection.',
    severity: 'major'
  },

  // =========================================================================
  // 8. KIRMA & PARÇALAMA (SHREDDER - EN 12012-1:2018)
  // =========================================================================
  {
    id: 'CTYPE-022',
    domain: 'machinery',
    normativeCode: 'EN 12012-1:2018 (C-Type)',
    clauseCode: 'Cl. 4.2 (Hopper Geometry & Zero-Speed Rotor Access Interlock)',
    titleTr: 'Parçalayıcı (Shredder) Besleme Huni Erişim Engeli & Sıfır-Devir Rotor Kapağı Kilidi',
    titleEn: 'Shredder Feed Hopper Reach Barrier & Zero-Speed Rotor Access Door Interlock',
    structuralHeadingTr: 'EN 12012-1 Huni Yüksekliği / Derinliği ve Rotor Tam Durma Algılamalı Bakım Kilidi',
    structuralHeadingEn: 'EN 12012-1 Hopper Elevation/Depth & Zero-Speed Trapped-Key Rotor Access',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "shredder"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'shredder')),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Huni erişim mesafesi doğrulaması (EN ISO 13857) ve sıfır-devir röleli solenoid kapak kilidi devresi doğrulama raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 13857 hopper reach verification and zero-speed rotor guard-lock test record.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-023',
    domain: 'machinery',
    normativeCode: 'EN 12012-1:2018 (C-Type)',
    clauseCode: 'Cl. 4.3 (Anti-Kickback Curtains & Auto-Reverse Torque Control)',
    titleTr: 'Parçalayıcı Geri Tepme (Kickback) Önleme Perdeleri & Tork İzlemeli Geri Döndürme',
    titleEn: 'Shredder Anti-Kickback Hopper Curtains & Torque-Sensing Auto-Reverse Jam Control',
    structuralHeadingTr: 'EN 12012-1 Sert Parça Fırlama Kalkanı ve Çekme-Telli Konveyör Acil Durdurması',
    structuralHeadingEn: 'EN 12012-1 Fragment Deflection Curtains & Infeed Pull-Cord E-Stop Circuit',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "shredder"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'shredder')),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Huni geri tepme perde detayı, sıkışma anında otomatik geri döndürme (auto-reverse) akım/tork eğrisi ve acil durdurma kanıtı eklenmelidir.',
    evidenceLockPromptEn:
      'Document anti-kickback hopper curtain geometry and auto-reverse overload jam-clearing controls.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-024',
    domain: 'machinery',
    normativeCode: 'EN 12012-1:2018 & EN ISO 3744',
    clauseCode: 'Cl. 4.6 (Dust Extraction Deflagration & Acoustic Noise Declaration)',
    titleTr: 'Parçalayıcı Yanıcı Toz Emiş Kilidi, Kıvılcım Önleme & Gürültü Emisyon Beyanı dB(A)',
    titleEn: 'Shredder Combustible Dust Extraction Interlock & Declared dB(A) Acoustic Measurement',
    structuralHeadingTr: 'EN 12012-1 Toz Filtrasyon Arabirimi ve Makine Direktifi Ek I §1.7.4.2(u) Ses Ölçümü',
    structuralHeadingEn: 'EN 12012-1 Dust Extraction Interlock & Acoustic Sound Power Declaration (EN ISO 3744)',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "shredder"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'shredder')),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN ISO 3744 yükte/boşta gürültü emisyon raporu (LpA / LWA) ve varsa toz emiş / kıvılcım söndürme kilidi dokümanı eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN ISO 3744 declared noise emission measurement report (LpA / LWA) and dust-extraction interlock spec.',
    severity: 'major'
  },

  // =========================================================================
  // 9. SIVI POMPALARI (EN 13951:2012 / EN 809+A1)
  // =========================================================================
  {
    id: 'CTYPE-025',
    domain: 'machinery',
    normativeCode: 'EN 13951:2012 & EN 809 (C-Type)',
    clauseCode: 'Cl. 5.2 (Dead-Head Overpressure Relief & Hydrostatic Casing Integrity)',
    titleTr: 'Sıvı Pompası Kapalı Vana (Dead-Head) Aşırı Basınç Tahliye & Hidrostatik Gövde Testi',
    titleEn: 'Liquid Pump Dead-Head Overpressure Relief Valve & Hydrostatic Casing Proof Test',
    structuralHeadingTr: 'EN 13951 & EN 809 Emniyet By-Pass / Tahliye Valfi ve Maksimum Shut-off Dayanımı',
    structuralHeadingEn: 'EN 13951 & EN 809 Relief/By-Pass Protection and Dead-Head Proof Pressure',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "liquid_pump"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'liquid_pump')),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      '1.5× maks. shut-off basıncında gövde hidrostatik test raporu ve emniyet tahliye/by-pass valfi açma basınç kalibrasyon belgesi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach 1.5x shut-off hydrostatic casing proof report and pressure-relief valve set-point certificate.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-026',
    domain: 'machinery',
    normativeCode: 'EN 809:1998+A1:2009 (C-Type)',
    clauseCode: 'Cl. 5.1 (360-Degree Rigid Shaft & Coupling Guarding)',
    titleTr: 'Pompa–Motor Dönen Mil ve Kaplin 360° Aletsiz Sökülemez Muhafazası',
    titleEn: 'Pump-to-Motor 360° Captive Rigid Shaft & Coupling Guarding (EN 809 Cl. 5.1)',
    structuralHeadingTr: 'EN ISO 14120 & EN 809 Tam Kapalı Kaplin Muhafazası ve Kama Fırlama Önlemi',
    structuralHeadingEn: 'EN ISO 14120 & EN 809 Enclosed Coupling Guard & Fastener Retention Verification',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "liquid_pump"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'liquid_pump')),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Kaplin muhafazası mekanik çizimi (EN ISO 13857 açıklık doğrulamalı) ve cıvatalı/kilitli montaj pozu belgelenmelidir.',
    evidenceLockPromptEn:
      'Document EN 809 & EN ISO 13857 360° captive coupling guard mechanical drawing.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-027',
    domain: 'machinery',
    normativeCode: 'EN 13951:2012 (C-Type)',
    clauseCode: 'Cl. 5.4 (Dry-Run Thermal Trip & Mechanical Seal Spray Containment)',
    titleTr: 'Pompa Kuru Çalışma Termistör/Akış Koruması & Flanş / Salmastra Sıçrama Siperi',
    titleEn: 'Pump Dry-Run Thermal/Flow Cut-Off & Mechanical Seal Splash Containment Shield',
    structuralHeadingTr: 'EN 13951 Kuru Çalışma Sıcaklık Kesicisi ve Tehlikeli/Sıcak Akışkan Püskürme Kalkanı',
    structuralHeadingEn: 'EN 13951 Dry-Run Seal Over-Temperature Trip & Flange Spray Deflector Spec',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "liquid_pump"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'liquid_pump')),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Kuru çalışma koruma rölesi / Pt100 kesme ayarı ve ıslak aksam + salmastra kimyasal/sıcaklık uyumluluk matrisi eklenmelidir.',
    evidenceLockPromptEn:
      'Attach dry-run thermal/flow trip verification and wetted-material chemical/temperature compatibility chart.',
    severity: 'major'
  },

  // =========================================================================
  // 10. SANTRİFÜJ & SEPARATÖRLER (EN 12505:2000+A1:2009 / EN 12547)
  // =========================================================================
  {
    id: 'CTYPE-028',
    domain: 'machinery',
    normativeCode: 'EN 12505:2000+A1:2009 (C-Type)',
    clauseCode: 'Cl. 5.2 (Zero-Speed Lid Guard Locking Interlock PL d/e)',
    titleTr: 'Santrifüj Yüksek Ataletli Tambur Sıfır-Devir Kapak Kilidi (< 0.1 Hz)',
    titleEn: 'Centrifuge High-Inertia Drum Zero-Speed Lid Guard Locking Interlock (< 0.1 Hz)',
    structuralHeadingTr: 'EN 12505 & EN ISO 14119 Tambur Tam Durmadan Kapağın Açılmasını Engelleyen Çift Kilit',
    structuralHeadingEn: 'EN 12505 & EN ISO 14119 Dual-Channel Zero-Speed Interlock Until Standstill',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "centrifuge"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'centrifuge')),
    evidenceLockPrefix: 'SERTİFİKA_GEREKLİ',
    evidenceLockPromptTr:
      'Güvenlik dereceli hız monitörü (zero-speed monitor) + solenoid kapak kilidi PL d/e doğrulaması ve durma süresi ölçümü eklenmelidir.',
    evidenceLockPromptEn:
      'Attach safety-rated zero-speed monitor + guard-locking PL d/e certificate and coast-down verification.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-029',
    domain: 'machinery',
    normativeCode: 'EN 12505 & EN 12547:2014 (C-Type)',
    clauseCode: 'Cl. 5.3 (Unbalance Vibration Trip, Overspeed & Rotor Containment)',
    titleTr: 'Santrifüj Balanssızlık Titreşim Kesicisi, Aşırı Devir Kilidi & Rotor Muhafaza Hesabı',
    titleEn: 'Centrifuge Unbalance Vibration Trip, Safety Overspeed Cut-Off & Rotor Burst Containment',
    structuralHeadingTr: 'EN 12547 Yorulma / Patlama Dayanım Katsayısı ve Dinamik Titreşim Koruması',
    structuralHeadingEn: 'EN 12547 Rotor Structural Margin, Overspeed Trip & Vibration Cut-Out Verification',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "centrifuge"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'centrifuge')),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'Rotor balans & tahribatsız muayene (NDT) sertifikası, aşırı devir kesme testi ve balanssızlık sensörü tetikleme raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach rotor balance & NDT report, overspeed shutdown verification, and unbalance trip test record.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-030',
    domain: 'machinery',
    normativeCode: 'EN 12547:2014 (C-Type)',
    clauseCode: 'Cl. 5.5 (Electrostatic Continuity & Solvent N2 Inerting Interlock)',
    titleTr: 'Santrifüj Statik Topraklama Sürekliliği (< 10 Ω) & Solvent Azot (N₂) İnertleme Kilidi',
    titleEn: 'Centrifuge Electrostatic Equipotential Bonding (< 10 Ω) & N₂ Inerting / O₂ Trip',
    structuralHeadingTr: 'EN 12547 Tambur–Mil Statik Deşarj Önlemi ve Yanıcı Buharda O₂ Konsantrasyon Kesicisi',
    structuralHeadingEn: 'EN 12547 Drum-to-Frame Bonding Continuity & Solvent Atmosphere O₂ Trip Interlock',
    requiredInputParams: ['hasMovingParts', 'machineSubCategory'],
    mathThresholdSummary: 'hasMovingParts && machineSubCategory == "centrifuge"',
    predicate: ast.and(ast.eq('hasMovingParts', true), ast.eq('machineSubCategory', 'centrifuge')),
    evidenceLockPrefix: 'KANIT_GEREKLİ',
    evidenceLockPromptTr:
      'Tambur-şase arası statik topraklama (< 10 Ω) süreklilik ölçümü ve varsa N₂/O₂ inertleme emniyet matriksi belgelenmelidir.',
    evidenceLockPromptEn:
      'Document drum-to-earth bonding (< 10 Ω) test log and N₂ inerting / O₂ interlock logic where flammable media apply.',
    severity: 'major'
  },

  // =========================================================================
  // 11. TİCARİ MUTFAK & PROSES CİHAZLARI (EN 60335-1:2023 / EN 60335-2-64)
  // =========================================================================
  {
    id: 'CTYPE-031',
    domain: 'electrical',
    normativeCode: 'EN 60335-2-64:2021+A1 (C-Type)',
    clauseCode: 'Cl. 20.102 (Interlocked Hopper/Lid Safety & <= 2s Mechanical Blade Brake)',
    titleTr: 'Ticari Gıda Cihazı Kapak Kilidi, IEC Test Probu Koruması & ≤ 2 sn Bıçak Freni',
    titleEn: 'Commercial Kitchen Appliance Interlocked Guard, Probe B Guarding & ≤ 2s Blade Brake',
    structuralHeadingTr: 'EN 60335-2-64 Madde 20.102 Besleme Boğazı Geometrisi ve Kapak Açıldığında Hızlı Durma',
    structuralHeadingEn: 'EN 60335-2-64 Cl. 20.102 Feed Throat Guarding & Interlocked Quick-Stop Brake',
    requiredInputParams: ['machineSubCategory'],
    mathThresholdSummary: 'machineSubCategory == "commercial_appliance"',
    predicate: ast.eq('machineSubCategory', 'commercial_appliance'),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 60335-2-64 Madde 20 mekanik tehlike test raporu (Test Probu B/19 ve bıçak durma süresi ≤ 2 sn) akredite laboratuvarca doğrulanmalıdır.',
    evidenceLockPromptEn:
      'Attach accredited EN 60335-2-64 Cl. 20 mechanical hazard test report (probe exclusion & blade stop-time).',
    severity: 'critical'
  },
  {
    id: 'CTYPE-032',
    domain: 'electrical',
    normativeCode: 'EN 60335-1:2023 (C-Type Safety)',
    clauseCode: 'Cl. 11 & Cl. 19 (Heating Surface Limits & Non-Self-Resetting Thermal Cut-Out)',
    titleTr: 'Ticari Cihaz Isınma (Cl. 11) & Kendiliğinden Sıfırlanmayan Emniyet Termostatı (Cl. 19)',
    titleEn: 'Commercial Appliance Surface Heating Limits (Cl. 11) & Non-Self-Resetting Cut-Out (Cl. 19)',
    structuralHeadingTr: 'EN 60335-1 Anormal Çalışma (Kuru Çalışma / Kilitli Rotor) & Termal Yanık Koruması',
    structuralHeadingEn: 'EN 60335-1 Abnormal Operation Thermal Protection & Accessible Temperature Limits',
    requiredInputParams: ['machineSubCategory'],
    mathThresholdSummary: 'machineSubCategory == "commercial_appliance"',
    predicate: ast.eq('machineSubCategory', 'commercial_appliance'),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 60335-1 Madde 11 normal ısınma ve Madde 19 anormal çalışma / kuru kaynama kesici termostat test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 60335-1 Cl. 11 heating & Cl. 19 abnormal operation / non-self-resetting thermal cut-out test report.',
    severity: 'critical'
  },
  {
    id: 'CTYPE-033',
    domain: 'electrical',
    normativeCode: 'EN 60335-1:2023 (C-Type Safety)',
    clauseCode: 'Cl. 15, Cl. 16 & Cl. 27 (Moisture IPX4/IPX5, Leakage Current & PE Bonding)',
    titleTr: 'Ticari Cihaz Islak Ortam IPX4/IPX5 Sızdırmazlık, Kaçak Akım & Topraklama Testi',
    titleEn: 'Commercial Appliance IPX4/IPX5 Moisture Ingress, Leakage Current & Class I Bonding',
    structuralHeadingTr: 'EN 60335-1 Madde 15 Su Püskürtme / Taşma Sonrası Dielektrik Dayanım ve Eşpotansiyel Barası',
    structuralHeadingEn: 'EN 60335-1 Cl. 15/16/27 Spillage & Washdown Dielectric Proof & Equipotential Terminal',
    requiredInputParams: ['machineSubCategory'],
    mathThresholdSummary: 'machineSubCategory == "commercial_appliance"',
    predicate: ast.eq('machineSubCategory', 'commercial_appliance'),
    evidenceLockPrefix: 'TEST_RAPORU_GEREKLİ',
    evidenceLockPromptTr:
      'EN 60335-1 Madde 15/16 nem/su sızdırmazlık sonrası yüksek gerilim/kaçak akım ve Madde 27 toprak sürekliliği test raporu eklenmelidir.',
    evidenceLockPromptEn:
      'Attach EN 60335-1 Cl. 15/16 moisture ingress dielectric/leakage test & Cl. 27 earth continuity report.',
    severity: 'major'
  }
];
