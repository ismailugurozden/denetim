import type { Iso12100HazardRow, MachineSubCategory } from '../schemas.js';

export type CTypeLibraryKey =
  | 'cnc_machine_tool'
  | 'packaging'
  | 'plastic_injection'
  | 'conveyor'
  | 'food_line'
  | 'robot_cobot'
  | 'press'
  | 'shredder'
  | 'liquid_pump'
  | 'centrifuge'
  | 'commercial_appliance';

export const C_TYPE_STANDARD_LABELS: Record<CTypeLibraryKey, { standard: string; titleTr: string }> = {
  cnc_machine_tool: {
    standard: 'EN ISO 16090-1:2022',
    titleTr: 'CNC & Takım Tezgahları (İşleme Merkezleri)'
  },
  packaging: {
    standard: 'EN 415-1:2014 / EN 415-10:2014',
    titleTr: 'Ambalaj ve Paketleme Makineleri'
  },
  plastic_injection: {
    standard: 'EN ISO 20430:2020',
    titleTr: 'Plastik ve Kauçuk Enjeksiyon Makineleri'
  },
  conveyor: {
    standard: 'EN 619:2022',
    titleTr: 'Sürekli Taşıma Sistemleri ve Konveyörler'
  },
  food_line: {
    standard: 'EN 453:2014 / EN 454:2014 / EN 1672-2:2020',
    titleTr: 'Hijyenik Gıda İşleme ve Hamur Hatları'
  },
  robot_cobot: {
    standard: 'EN ISO 10218-1:2025 / ISO/TS 15066',
    titleTr: 'Endüstriyel Robot & İşbirlikçi Cobot Hücreleri'
  },
  press: {
    standard: 'EN ISO 16092-1:2018 / EN ISO 16092-3',
    titleTr: 'Hidrolik, Mekanik ve Pnömatik Presler'
  },
  shredder: {
    standard: 'EN 12012-1:2018',
    titleTr: 'Kırma, Öğütme ve Parçalama (Shredder) Makineleri'
  },
  liquid_pump: {
    standard: 'EN 13951:2012 / EN 809+A1',
    titleTr: 'Sıvı Pompaları ve Yüksek Basınç Transfer Üniteleri'
  },
  centrifuge: {
    standard: 'EN 12505:2000+A1:2009 / EN 12547',
    titleTr: 'Endüstriyel Santrifüj ve Separatörler'
  },
  commercial_appliance: {
    standard: 'EN 60335-1:2023 / EN 60335-2-64',
    titleTr: 'Ticari Mutfak ve Endüstriyel Proses Cihazları'
  }
};

export const C_TYPE_HAZARD_LIBRARY: Record<CTypeLibraryKey, Iso12100HazardRow[]> = {
  cnc_machine_tool: [
    {
      hazardId: 'HAZ-CNC-01',
      source: 'machineSubCategory=cnc_machine_tool (Spindle & Tool Breakage)',
      hazardGroupTr: 'CNC İşleme Merkezinde Takım Kırılması ve Yüksek Enerjili Parça Fırlaması',
      hazardGroupEn: 'Tool Breakage & High-Energy Part/Chip Ejection on CNC Machining Centre',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Kesme kuvveti/tork izleme sınırlaması ve iş mili maks. devir sınırının kontrol sisteminde donanımsal kısıtlanması.',
      step1InherentlySafeEn:
        'Limit spindle speed and cutting torque envelope deterministically in CNC servo drive firmware.',
      step2SafeguardingTr:
        'EN ISO 16090-1 §5.2.3 sınıfına uygun çok katmanlı polikarbonat güvenlik camı (darbe direnç sınıfı B/C) ve tam kapalı talaş muhafazası.',
      step2SafeguardingEn:
        'EN ISO 16090-1 §5.2.3 multi-layer polycarbonate viewing glazing (impact resistance class B/C) with full splash/chip enclosure.',
      step3InformationForUseTr:
        'Polikarbonat cam değişim ömrü etiketi (2–5 yıl), balanssız bağlama uyarısı ve fikstür sıkma torku tablosu.',
      step3InformationForUseEn:
        'Polycarbonate glazing replacement interval label, unbalanced chuck warning, and fixture clamping torque chart.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 16090-1:2022 §5.2.3, EN ISO 12100'
    },
    {
      hazardId: 'HAZ-CNC-02',
      source: 'machineSubCategory=cnc_machine_tool (Axis & Spindle Access)',
      hazardGroupTr: 'İş Mili, Takım Değiştirici (ATC) ve Eksen Hareketlerinden Kaynaklı Ezilme / Kesilme',
      hazardGroupEn: 'Crushing & Shearing by High-Speed Spindle, ATC Turret & Linear Axes',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Ayar modunda (Mode 2) eksen ilerleme hızının ≤ 2 m/dk ve iş mili dönüşünün güvenli sınırlandırılması.',
      step1InherentlySafeEn:
        'Restrict axis feed to ≤ 2 m/min and apply Safe Limited Speed (SLS) in setting/teach operating mode.',
      step2SafeguardingTr:
        'EN ISO 14119 tip-2/4 solenoid kilitlemeli operatör kapısı (durma sinyali gelmeden açılmaz) + EN 61800-5-2 STO/SLS güvenlik fonksiyonu.',
      step2SafeguardingEn:
        'EN ISO 14119 guard locking interlock (locked until zero spindle speed) + EN 61800-5-2 STO/SLS drive safety.',
      step3InformationForUseTr:
        'Mod seçici anahtarlı yetki prosedürü, tutmalı kumanda (hold-to-run) ve üç konumlu onay butonu (enabling switch) eğitimi.',
      step3InformationForUseEn:
        'Key-operated mode selector authorization rules and three-position enabling device procedure in manual.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 16090-1:2022 §5.2.4, EN ISO 14119:2025, EN ISO 13849-1'
    },
    {
      hazardId: 'HAZ-CNC-03',
      source: 'machineSubCategory=cnc_machine_tool (Coolant Mist & Fire)',
      hazardGroupTr: 'Soğutma Sıvısı Buharı (Mist) Solunması ve Yağ Bazlı Talaş Yangını / Patlama',
      hazardGroupEn: 'Coolant Mist Inhalation & Oil-Based Swarf Fire / Deflagration inside Enclosure',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Yüksek parlama noktalı emülsiyon seçimi ve kabin içi durgun buhar ceplerini önleyen negatif basınç geometrisi.',
      step1InherentlySafeEn:
        'High flash-point coolant selection and negative-pressure enclosure geometry preventing mist stagnation.',
      step2SafeguardingTr:
        'EN ISO 16090-1 §5.6 uyarınca entegre yağ buharı emiş arabirimi (interlocked mist extractor) ve yağlı talaşta otomatik CO₂/sis söndürme arayüzü.',
      step2SafeguardingEn:
        'EN ISO 16090-1 §5.6 interlocked oil-mist extraction port and automatic fire-detection/suppression interlock.',
      step3InformationForUseTr:
        'Soğutucu filtrasyon bakım çizelgesi, magnezyum/titanyum talaşına özel kuru toz uyarısı ve SDS yönergesi.',
      step3InformationForUseEn:
        'Coolant mist filter maintenance schedule, reactive swarf (Mg/Ti) hazard warning, and coolant SDS references.',
      residualRiskScore: 3,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 16090-1:2022 §5.6, EN ISO 19353'
    }
  ],
  packaging: [
    {
      hazardId: 'HAZ-PKG-01',
      source: 'machineSubCategory=packaging (Sealing Jaws & Cutting Knife)',
      hazardGroupTr: 'Isıtmalı Yapıştırma Çenesi ve Kesme Bıçağı ile Parmak Kesilmesi / Termal Yanık',
      hazardGroupEn: 'Severing, Crushing & Thermal Burns at Heated Sealing Jaws and Cutting Knife',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Çene açıklığının ≤ 6 mm sınırlandırılması veya tehlike bölgesinin operatör erişim alanından uzağa yerleştirilmesi.',
      step1InherentlySafeEn:
        'Restrict jaw opening stroke ≤ 6 mm or locate sealing actuators outside operator reach envelope.',
      step2SafeguardingTr:
        'EN 415-10 §5.2 uyarınca kilitlemeli şeffaf koruyucu kapak, pnömatik çene dump valfi ve ISO 13855 hesaplı güvenlik ışık perdesi.',
      step2SafeguardingEn:
        'EN 415-10 §5.2 interlocked transparent guard hood, pneumatic jaw dump valve, and EN ISO 13855 light curtain.',
      step3InformationForUseTr:
        'Sıcak yüzey (ISO 7010 W017) & kesici bıçak (W025) ikazı ve bıçak değiştirme kilitleme (LOTO) prosedürü.',
      step3InformationForUseEn:
        'Hot surface (W017) & sharp blade (W025) labels plus blade replacement LOTO procedure.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 415-10:2014 §5.2, EN 415-1:2014, EN ISO 13732-1'
    },
    {
      hazardId: 'HAZ-PKG-02',
      source: 'machineSubCategory=packaging (Film Roll & Drive Nip)',
      hazardGroupTr: 'Ambalaj Filmi Çözme Makarası, Çekici Rulo ve Sarıcıda Kapılma / Sıkışma (Nip-Point)',
      hazardGroupEn: 'Drawing-in & Entanglement at Film Unwind Reel, Pull Rollers & Rewinder Nip Points',
      initialSeverity: 4,
      initialProbability: 4,
      initialRiskScore: 16,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Açık rulo nip noktalarından çıkıntılı kama ve mil uçlarının düz kaplinlerle gizlenmesi.',
      step1InherentlySafeEn:
        'Flush shaft ends and enclosed couplings eliminating protruding keys at film feed rollers.',
      step2SafeguardingTr:
        'EN 415-1 §5.3 uyumlu sabit sıkışma noktası koruyucuları (EN ISO 13857) ve rulo yükleme noktasında acil durdurma şalteri.',
      step2SafeguardingEn:
        'EN 415-1 §5.3 fixed nip-point guards compliant with EN ISO 13857 plus reachable roll-loading E-Stop.',
      step3InformationForUseTr:
        'Makine çalışırken film besleme yasağı, bol kıyafet/takı yasağı ve düşük hızlı jog (inching) kullanımı.',
      step3InformationForUseEn:
        'Prohibition on threading film while running, loose clothing restriction, and safe inching mode guide.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 415-1:2014 §5.3, EN ISO 13857'
    },
    {
      hazardId: 'HAZ-PKG-03',
      source: 'machineSubCategory=packaging (Infeed / Outfeed Tunnels)',
      hazardGroupTr: 'Paket Giriş / Çıkış Tüneli Üzerinden Tehlike Bölgesine Kol Uzatımı',
      hazardGroupEn: 'Operator Arm Reach through Carton Infeed / Discharge Tunnel into Moving Mechanism',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Tünel kesit yüksekliğinin ürün boyutuna minimum toleransla sınırlandırılması.',
      step1InherentlySafeEn:
        'Size tunnel aperture clearance tightly to maximum carton envelope to prevent torso/shoulder access.',
      step2SafeguardingTr:
        'EN 415-10 §5.2.2 ve EN ISO 13857 Tablo 2/4 uyarınca tünel uzunluğunun ≥ 850 mm (veya fleksibıl flap + kilitlemeli kapak) sağlanması.',
      step2SafeguardingEn:
        'EN 415-10 §5.2.2 & EN ISO 13857 reach-distance tunnel geometry (≥ 850 mm or interlocked hinged tunnel flap).',
      step3InformationForUseTr:
        'Tünel içine el sokmama piktogramı (W024) ve sıkışma giderme çubuğu (jam-clearing tool) kullanım talimatı.',
      step3InformationForUseEn:
        'No-reach pictogram at tunnel openings and mandatory jam-clearing tool usage instruction.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 415-10:2014 §5.2.2, EN ISO 13857:2019'
    }
  ],
  plastic_injection: [
    {
      hazardId: 'HAZ-INJ-01',
      source: 'machineSubCategory=plastic_injection (Mould Closing Area)',
      hazardGroupTr: 'Kalıp Kapama Alanında Yüksek Tonajlı Ezilme ve Kesilme Tehlikesi',
      hazardGroupEn: 'High-Tonnage Mould Platen Closing Crushing & Shearing Hazard',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Kapı açıkken hidrolik/servo kapama devresinin çift yollu mekanik kesimi.',
      step1InherentlySafeEn:
        'Physical dual-channel isolation of mould closing hydraulic/servo energy whenever gate opens.',
      step2SafeguardingTr:
        'EN ISO 20430 §5.2.1 uyumlu çift kanallı elektrikli + hidrolik/mekanik düşürme kilitli emniyet kapısı (PL e / Cat 3–4, arka kapı kilitlemeli).',
      step2SafeguardingEn:
        'EN ISO 20430 §5.2.1 dual-channel electrical + hydraulic/mechanical Scotch drop-bar interlocked mould gate (PL e).',
      step3InformationForUseTr:
        'Kalıp bağlama öncesi günlük emniyet kapısı düşürme çubuğu testi ve arka kalıp kapısı erişim prosedürü.',
      step3InformationForUseEn:
        'Daily pre-shift gate interlock & mechanical restraint verification checklist and rear-gate lock rules.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 20430:2020 §5.2.1, EN ISO 13849-1 (PL e)'
    },
    {
      hazardId: 'HAZ-INJ-02',
      source: 'machineSubCategory=plastic_injection (Nozzle & Heating Barrel)',
      hazardGroupTr: 'Enjeksiyon Memesi (Nozul) Eriyik Polimer Sıçraması ve Kovan Yüksek Isı Yanığı',
      hazardGroupEn: 'Molten Polymer Splashing at Injection Nozzle & High-Temperature Barrel Burn',
      initialSeverity: 4,
      initialProbability: 4,
      initialRiskScore: 16,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Isıtıcı kovan (180–350 °C) çevresinde dokunulabilir yüzey sıcaklığını düşüren termal koruma ceketleri.',
      step1InherentlySafeEn:
        'Full thermal shrouding around plasticising barrel (180–350 °C) reducing accessible touch temperature.',
      step2SafeguardingTr:
        'EN ISO 20430 §5.3 uyarınca kilitlemeli purge / nozul sıçrama siperi (açıldığında enjeksiyon ileri hareketi durur) ve basınç tahliye kilidi.',
      step2SafeguardingEn:
        'EN ISO 20430 §5.3 interlocked nozzle splash guard halting injection stroke when opened.',
      step3InformationForUseTr:
        'Yüz siperi + ısı eldiveni zorunluluğu, eriyik purge basınç boşaltma ve sıcak yüzey ISO 7010 W017 etiketleri.',
      step3InformationForUseEn:
        'Mandatory face shield + heat gloves during purging, depressurization steps, and W017 hot surface labels.',
      residualRiskScore: 3,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 20430:2020 §5.3, EN ISO 13732-1'
    },
    {
      hazardId: 'HAZ-INJ-03',
      source: 'machineSubCategory=plastic_injection (Hopper & Screw Feed)',
      hazardGroupTr: 'Besleme Hunisi (Hopper) Boğazında Dönen Vida ile Kapılma / Kesilme',
      hazardGroupEn: 'Feed Throat Entanglement & Shearing Hazard with Rotating Plasticising Screw',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Besleme boğazı derinliğinin EN ISO 13857 parmak/el erişim mesafesinin üzerinde tasarlanması.',
      step1InherentlySafeEn:
        'Hopper throat geometry extending beyond EN ISO 13857 reach depth.',
      step2SafeguardingTr:
        'EN ISO 20430 §5.4 uyarınca aletsiz sökülemeyen koruyucu ızgara / mıknatıs kapağı kilidi ve vida dönüş durdurma.',
      step2SafeguardingEn:
        'EN ISO 20430 §5.4 captive tool-fastened feed-throat grille or interlocked magnet cleanout lid.',
      step3InformationForUseTr:
        'Hammadde köprülenmesini elle giderme yasağı ve vida temizleme kilitleme prosedürü.',
      step3InformationForUseEn:
        'Prohibition on hand-clearing hopper bridging and LOTO rule for screw/hopper cleaning.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 20430:2020 §5.4, EN ISO 13857'
    }
  ],
  conveyor: [
    {
      hazardId: 'HAZ-CNV-01',
      source: 'machineSubCategory=conveyor (Head/Tail Pulleys & Rollers)',
      hazardGroupTr: 'Tahrik / Kuyruk Tamburu ve Rulo Giriş Noktalarında (Nip-Point) Sıkışma & Kapılma',
      hazardGroupEn: 'In-Running Nip Point Crushing & Entanglement at Head/Tail Pulleys and Rollers',
      initialSeverity: 4,
      initialProbability: 4,
      initialRiskScore: 16,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Taşıma rulolarının pop-out (yukarı kalkar) tip veya tahriksiz serbest geçit aralıklı tasarlanması.',
      step1InherentlySafeEn:
        'Use pop-out gravity rollers at transfer zones to eliminate fixed trapping nips.',
      step2SafeguardingTr:
        'EN 619 §5.1.1 uyumlu tam kapalı alt/yan tambur nip koruyucuları (EN ISO 13857 açıklık doğrulamalı).',
      step2SafeguardingEn:
        'EN 619 §5.1.1 full fixed nip-point enclosures at head, tail, snub pulleys, and chain drives.',
      step3InformationForUseTr:
        'Hareketli bant üzerinde temizlik/gergi ayarı yasağı ve ISO 7010 W024 sıkışma uyarı etiketleri.',
      step3InformationForUseEn:
        'Ban on adjusting tension or cleaning moving belts; W024 nip-point warning decals.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 619:2022 §5.1.1, EN ISO 13857'
    },
    {
      hazardId: 'HAZ-CNV-02',
      source: 'machineSubCategory=conveyor (Line-Length Emergency Stop)',
      hazardGroupTr: 'Uzun Konveyör Hattı Boyunca Operatör Müdahalesinde Geç Durma / Sürüklenme',
      hazardGroupEn: 'Delayed Emergency Stopping & Dragging Along Extended Conveyor Paths',
      initialSeverity: 5,
      initialProbability: 3,
      initialRiskScore: 15,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Hat hızının proses gereksinimi ile sınırlandırılması ve keskin geçiş noktası olmaması.',
      step1InherentlySafeEn:
        'Limit belt linear velocity to minimum process rate with smooth guide transitions.',
      step2SafeguardingTr:
        'EN 619 §5.4 ve EN ISO 13850 uyarınca erişilebilir tüm hat boyunca kopma-algılamalı ipli acil durdurma şalteri (maks. 40 m açıklık, her 10 m erişim).',
      step2SafeguardingEn:
        'EN 619 §5.4 & EN ISO 13850 tensioned pull-wire E-Stop switches with slack/break detection along full accessible length.',
      step3InformationForUseTr:
        'İpli acil durdurma test prosedürü, yerel sıfırlama (reset) ve yeniden başlatma öncesi görsel kontrol kuralı.',
      step3InformationForUseEn:
        'Pull-cord E-Stop periodic test rule and mandatory visual sweep prior to local latch reset.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 619:2022 §5.4, EN ISO 13850:2015'
    },
    {
      hazardId: 'HAZ-CNV-03',
      source: 'machineSubCategory=conveyor (Load Fall & Transfer Points)',
      hazardGroupTr: 'Yüksekte veya Eğimli Konveyörden Yük Düşmesi ve Geçiş Noktası Kesme Riski',
      hazardGroupEn: 'Falling Unit Loads from Elevated/Inclined Conveyors & Transfer Shearing',
      initialSeverity: 3,
      initialProbability: 4,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Eğim açısının malzeme sürtünme katsayısına uygun tutulması ve pürüzlü tutucu bant seçimi.',
      step1InherentlySafeEn:
        'Keep incline pitch within product friction stability envelope using high-grip belting.',
      step2SafeguardingTr:
        'EN 619 §5.2 yan düşme korkulukları, alt geçit koruma tavaları ve kesme noktasız geçiş plakaları.',
      step2SafeguardingEn:
        'EN 619 §5.2 side containment rails, overhead underpass catch pans, and shear-free transfer plates.',
      step3InformationForUseTr:
        'Maksimum birim yük ağırlığı (kg/m) etiketi ve personel geçiş köprüsü kılavuzu.',
      step3InformationForUseEn:
        'Maximum unit load capacity label (kg/m) and designated pedestrian crossover rules.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 619:2022 §5.2'
    }
  ],
  food_line: [
    {
      hazardId: 'HAZ-FDL-01',
      source: 'machineSubCategory=food_line (Mixing / Kneading Bowl & Agitator)',
      hazardGroupTr: 'Gıda Karıştırma / Yoğurma Kolunda Kapılma, Ezilme ve Uzuv Kopması',
      hazardGroupEn: 'Entanglement, Crushing & Amputation by Food Mixer / Kneader Blades and Agitators',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Kazan kapağı kapalı konumda olmadan bıçak/kol tahrikinin devreye alınamaması.',
      step1InherentlySafeEn:
        'Mechanical + electrical drive inhibition preventing agitator rotation unless bowl lid is closed.',
      step2SafeguardingTr:
        'EN 453 / EN 454 §5.2 uyarınca kilitlemeli kazan koruyucu kapağı ve açıldığında durma süresinin EN ISO 13855 erişim süresinden kısa olması (motor freni + kapak gecikme kilidi).',
      step2SafeguardingEn:
        'EN 453 / EN 454 §5.2 interlocked bowl guard + motor brake/guard lock guaranteeing stopping before hand reach (EN ISO 13855).',
      step3InformationForUseTr:
        'El ile numune alma yasağı, kapak açıkken yalnızca durmuş halde temizlik ve günlük fren durma süresi kontrolü.',
      step3InformationForUseEn:
        'Ban on manual sampling while rotating and daily interlock brake stopping verification log.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 453:2014, EN 454:2014, EN ISO 13855:2024'
    },
    {
      hazardId: 'HAZ-FDL-02',
      source: 'machineSubCategory=food_line (Hygienic Dead Zones & Cleanability)',
      hazardGroupTr: 'Ölü Bölge, Pürüzlü Kaynak veya Sökülemeyen Parça Kaynaklı Mikrobiyal Biyofilm Kontaminasyonu',
      hazardGroupEn: 'Microbial Biofilm Harborage in Dead Zones, Rough Welds or Non-Cleanable Joints',
      initialSeverity: 4,
      initialProbability: 4,
      initialRiskScore: 16,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'EN 1672-2 §5.2 uyarınca gıda temaslı yüzeylerde AISI 316L (Ra ≤ 0.8 µm), R ≥ 3 mm yuvarlatılmış iç köşeler ve kendinden drenajlı eğim.',
      step1InherentlySafeEn:
        'EN 1672-2 §5.2 AISI 316L food contact surfaces (Ra ≤ 0.8 µm), corner radii R ≥ 3 mm, and self-draining geometry.',
      step2SafeguardingTr:
        'Aletsiz sökülebilir hijyenik klemp bağlantılar, EPDM/PTFE (EC) 1935/2004 uyumlu gömme contalar ve kapalı şase kaynak dikişleri.',
      step2SafeguardingEn:
        'Tool-free hygienic tri-clamp joints, flush (EC) 1935/2004 elastomers, and continuously ground hollow-section welds.',
      step3InformationForUseTr:
        'Doğrulanmış CIP/SIP sanitasyon reçetesi (sıcaklık, debi, kimyasal ppm) ve alerjen değişim doğrulama kılavuzu.',
      step3InformationForUseEn:
        'Validated CIP/SIP sanitation SOP (temperature, flow, caustic/acid ppm) and allergen swap check.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 1672-2:2020 §5.2, EN ISO 14159, (EC) 1935/2004'
    },
    {
      hazardId: 'HAZ-FDL-03',
      source: 'machineSubCategory=food_line (Washdown Ingress & Food-Grade Lubricants)',
      hazardGroupTr: 'Yüksek Basınçlı Yıkamada (Washdown) Elektrik Kaçağı ve Yağlayıcı Kimyasal Sızıntısı',
      hazardGroupEn: 'Electrical Shock under High-Pressure Washdown & Lubricant Contamination of Food',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Tahrik ve rulman yuvalarının gıda bölgesinin altına veya dışına konumlandırılması ve NSF H1 gıda uyumlu gres kullanımı.',
      step1InherentlySafeEn:
        'Mount bearings/drives outside the Food Zone with catch trays and exclusive NSF H1 food-grade lubricants.',
      step2SafeguardingTr:
        'EN 1672-2 + EN 60204-1 uyumlu IP66/IP69K paslanmaz elektrik panosu, hijyenik kablo rakorları ve çift dudaklı mil keçesi.',
      step2SafeguardingEn:
        'EN 1672-2 + EN 60204-1 IP66/IP69K hygienic stainless control cabinets, sanitary cable glands, and double-lip seals.',
      step3InformationForUseTr:
        'Yıkama öncesi acil kapama/izolasyon kuralı ve gıda sınıfı yağlayıcı değişim kayıt formu.',
      step3InformationForUseEn:
        'Pre-washdown isolation rule and NSF H1 food-grade lubrication maintenance log.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 1672-2:2020, EN 60204-1:2018, NSF H1'
    }
  ],
  robot_cobot: [
    {
      hazardId: 'HAZ-ROB-01',
      source: 'machineSubCategory=robot_cobot (Collision & Clamping Force)',
      hazardGroupTr: 'Robot Kolu / İşbirlikçi Cobot ile Operatör Vücut Çarpışması ve Sıkışma (Quasi-Static)',
      hazardGroupEn: 'Robot Arm / Collaborative Cobot Body Impact & Quasi-Static Clamping',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Kol bağlantılarında keskin kenarların yuvarlatılması (≥ 5 mm) ve hız/kuvvet profillerinin ISO/TS 15066 biyomekanik sınırlarına çekilmesi.',
      step1InherentlySafeEn:
        'Round link geometries (r ≥ 5 mm) and constrain TCP linear speed & power within ISO/TS 15066 biomechanical thresholds.',
      step2SafeguardingTr:
        'EN ISO 10218-1:2025 §5.10 uyarınca Emniyet Dereceli Monitörlü Durdurma (SMS), Hız/Mesafe İzleme (SSM) ışık perdesi ve tork/kuvvet sınırlamalı PFL kontrolcüsü (PL d / Cat 3).',
      step2SafeguardingEn:
        'EN ISO 10218-1:2025 §5.10 Safety-Rated Monitored Stop (SMS), Speed & Separation Monitoring (SSM) scanner, and PFL torque-limiting controller (PL d / Cat 3).',
      step3InformationForUseTr:
        'Kollaboratif çalışma bölgesi sınır işaretlemesi, maksimum yük/hız tablosu ve ISO/TS 15066 kuvvet doğrulama periyotları.',
      step3InformationForUseEn:
        'Floor boundary demarcation for collaborative workspace, max payload/velocity table, and periodic ISO/TS 15066 force validation.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 10218-1:2025 §5.10, ISO/TS 15066'
    },
    {
      hazardId: 'HAZ-ROB-02',
      source: 'machineSubCategory=robot_cobot (Tool / End-Effector Drop)',
      hazardGroupTr: 'Enerji Kesintisinde Robot Tutucu (Gripper) Parça Bırakma veya Kol Düşmesi',
      hazardGroupEn: 'Workpiece Ejection / Gripper Drop & Vertical Axis Collapse on Power Loss',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Kendinden kilitlemeli mekanik çeneler veya mekanik yay geri dönüşlü gripper seçimi.',
      step1InherentlySafeEn:
        'Use fail-safe spring-closed mechanical grippers and self-locking actuator geometry.',
      step2SafeguardingTr:
        'EN ISO 10218-1 §5.4 uyarınca eksenlerde emniyetli tutma frenleri (fail-safe holding brakes) ve pnömatik vakum için çek-valfli rezervuar kilidi.',
      step2SafeguardingEn:
        'EN ISO 10218-1 §5.4 fail-safe electro-mechanical holding brakes and check-valved pneumatic/vacuum gripper retention.',
      step3InformationForUseTr:
        'Eksen freni manuel serbest bırakma talimatı ve acil durum ağırlık destekleme ikazı.',
      step3InformationForUseEn:
        'Manual brake-release rescue procedure and drop-zone clearance signage inside cell.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 10218-1:2025 §5.4, EN ISO 13849-1'
    },
    {
      hazardId: 'HAZ-ROB-03',
      source: 'machineSubCategory=robot_cobot (Teach Mode / Cell Re-entry)',
      hazardGroupTr: 'Hücre İçi Öğretme (Teach) Modunda Beklenmedik Hareket & Kilitli Hücrede Mahsur Kalma',
      hazardGroupEn: 'Unexpected Motion in Teach Mode & Operator Trapping inside Fenced Cell',
      initialSeverity: 5,
      initialProbability: 3,
      initialRiskScore: 15,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Teach modunda maksimum TCP hızının donanımsal olarak ≤ 250 mm/s sınırlandırılması.',
      step1InherentlySafeEn:
        'Hardware-enforced reduced TCP speed limit ≤ 250 mm/s during manual teach mode.',
      step2SafeguardingTr:
        'Teach pendant üzerinde 3 konumlu onay anahtarı (3-position enabling switch), dışarıda sıfırlama butonu (EN ISO 10218-2) ve içeriden acil çıkış kilidi.',
      step2SafeguardingEn:
        '3-position enabling switch on teach pendant, external-only cell reset push-button, and trapped-person interior release.',
      step3InformationForUseTr:
        'Hücreye giriş öncesi LOTO / tek anahtar (trapped-key) prosedürü ve günlük enabling switch fonksiyon testi.',
      step3InformationForUseEn:
        'Trapped-key cell entry protocol and pre-shift three-position enabling switch test.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 10218-1:2025, EN ISO 10218-2'
    }
  ],
  press: [
    {
      hazardId: 'HAZ-PRS-01',
      source: 'machineSubCategory=press (Die Closing Crushing Zone)',
      hazardGroupTr: 'Pres Koçu / Kalıp Kapama Alanında El ve Kol Ezilmesi / Kopması',
      hazardGroupEn: 'Ram / Die Closing Crushing & Amputation Hazard at Press Tooling Zone',
      initialSeverity: 5,
      initialProbability: 5,
      initialRiskScore: 25,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Açık strokun ≤ 6 mm kapalı kalıp geometrisiyle sınırlandırılması veya otomatik besleme kanalının kullanılması.',
      step1InherentlySafeEn:
        'Use closed-die tools (stroke clearance ≤ 6 mm) or automated strip/blank feeding.',
      step2SafeguardingTr:
        'EN ISO 16092-1:2018 §5.3 uyarınca Tip 4 güvenlik ışık perdesi (EN ISO 13855 durma mesafesi hesaplı), çift el kumanda (EN ISO 13851 Tip III-C) ve PL e / Cat 4 emniyet valf bloğu.',
      step2SafeguardingEn:
        'EN ISO 16092-1:2018 §5.3 Type 4 AOPD light curtain (EN ISO 13855 stop-time verified), Type III-C two-hand control, and redundant monitored press valve (PL e / Cat 4).',
      step3InformationForUseTr:
        'Periyodik pres fren/valf durma süresi ölçüm defteri (overrun check) ve kalıp ayarında destek takozu kullanımı.',
      step3InformationForUseEn:
        'Mandatory periodic stopping-time overrun test log and mechanical ram-support block procedure.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 16092-1:2018 §5.3, EN ISO 16092-3, (EU) 2023/1230 Ek I'
    },
    {
      hazardId: 'HAZ-PRS-02',
      source: 'machineSubCategory=press (Unintended Gravity Fall)',
      hazardGroupTr: 'Hidrolik / Mekanik Pres Koçunun Kontrolsüz Yerçekimi Düşmesi (Repeat Stroke)',
      hazardGroupEn: 'Unintended Gravity Descent or Uncommanded Repeat Stroke of Press Slide',
      initialSeverity: 5,
      initialProbability: 3,
      initialRiskScore: 15,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Mekanik kilitli silindir veya kendinden dengelemeli karşı ağırlık geometrisi.',
      step1InherentlySafeEn:
        'Mechanically locked cylinder restraint or fail-safe counterbalance geometry.',
      step2SafeguardingTr:
        'EN ISO 16092-3 §5.2 çift kanallı izlemeli düşürme önleyici mekanik tutma cihazı (restraint device) + dinamik valf spool pozisyon izleme.',
      step2SafeguardingEn:
        'EN ISO 16092-3 §5.2 monitored mechanical slide-restraint system + dual-monitored hydraulic safety valve spools.',
      step3InformationForUseTr:
        'Kalıp bakımında kilitli mekanik takoz/piston pimi takma talimatı ve hidrolik akümülatör deşarj uyarısı.',
      step3InformationForUseEn:
        'Die-set safety block insertion SOP and hydraulic accumulator zero-energy isolation notice.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 16092-3:2018 §5.2, EN ISO 13849-1 (PL e)'
    },
    {
      hazardId: 'HAZ-PRS-03',
      source: 'machineSubCategory=press (Ejection & Hydraulic Hose Whip)',
      hazardGroupTr: 'Yüksek Tonajlı Şekillendirmede Kalıp Parçası Fırlaması ve Hidrolik Hortum Patlaması',
      hazardGroupEn: 'Shattered Tooling Ejection under Tonnage & High-Pressure Hydraulic Hose Whip',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Aşırı tonaj emniyet pimi / basınç sınırlandırıcı valf ve sert borulu ana hat yönlendirmesi.',
      step1InherentlySafeEn:
        'Overload pressure relief valves and rigid steel piping for high-pressure main circuits.',
      step2SafeguardingTr:
        'EN ISO 16092-1 §5.4 çevresel fırlama siperi ve ISO 4413 patlama/kırbaçlama önleyici hortum kılıfları.',
      step2SafeguardingEn:
        'EN ISO 16092-1 §5.4 peripheral fragment containment screens and ISO 4413 anti-whip hose sleeving.',
      step3InformationForUseTr:
        'Yüksek basınç hortum değişim ömrü (4–6 yıl) ve kalıp aşırı yük basıncı tablosu.',
      step3InformationForUseEn:
        'Hydraulic hose replacement schedule and maximum die-set tonnage limit decals.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN ISO 16092-1:2018 §5.4, EN ISO 4413:2010'
    }
  ],
  shredder: [
    {
      hazardId: 'HAZ-SHR-01',
      source: 'machineSubCategory=shredder (Feed Hopper Rotor Access)',
      hazardGroupTr: 'Kırma / Parçalama Rotor Bıçaklarına Huni Üzerinden Düşme ve Uzuv Çekilmesi',
      hazardGroupEn: 'Whole-Body Fall or Limb Draw-In into Rotating Shredder Rotor Blades via Hopper',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Huni besleme ağzının zeminden ≥ 1400 mm yükseklikte ve EN ISO 13857 erişim mesafesinden derin konumlandırılması.',
      step1InherentlySafeEn:
        'Elevate hopper rim ≥ 1400 mm or install depth baffles exceeding EN ISO 13857 reach limits.',
      step2SafeguardingTr:
        'EN 12012-1:2018 §4.2 uyarınca sıfır-devir kilitli bakım kapağı (zero-speed rotor switch + solenoid lock) ve besleme konveyöründe çekme-telli acil durdurma.',
      step2SafeguardingEn:
        'EN 12012-1:2018 §4.2 trapped-key / zero-speed interlocked rotor access door and infeed pull-wire E-Stop.',
      step3InformationForUseTr:
        'Huni üstünde çalışma/tıkanıklık açma yasağı, tam LOTO ve rotor durma süresi uyarısı.',
      step3InformationForUseEn:
        'Strict ban on climbing onto feed hopper, mandatory LOTO, and rotor coast-down time placard.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 12012-1:2018 §4.2, EN ISO 13857, EN ISO 14119'
    },
    {
      hazardId: 'HAZ-SHR-02',
      source: 'machineSubCategory=shredder (Kickback / Flying Fragments)',
      hazardGroupTr: 'Kırıcı Hazneden Sert Parça Geri Tepmesi (Kickback) ve Fırlama Riski',
      hazardGroupEn: 'High-Velocity Hard-Object Kickback & Material Ejection from Shredding Chamber',
      initialSeverity: 4,
      initialProbability: 4,
      initialRiskScore: 16,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Rotor tork izlemeli otomatik geri-döndürme (auto-reverse) sıkışma giderme mantığı.',
      step1InherentlySafeEn:
        'Automatic torque-sensing rotor reversal cycle clearing over-load jams without manual access.',
      step2SafeguardingTr:
        'EN 12012-1 §4.3 uyarınca huni ağzında ağır hizmet tipi örtüşen lastik/çelik perde ve kapalı şut.',
      step2SafeguardingEn:
        'EN 12012-1 §4.3 overlapping heavy-duty rubber/steel anti-kickback hopper curtains.',
      step3InformationForUseTr:
        'Göz/yüz koruyucu (Kişisel Koruyucu Donanım) ve beslenemez metal/basınçlı tüp yasağı etiketi.',
      step3InformationForUseEn:
        'Mandatory eye/face PPE signage and prohibition on pressurized cylinders or tramp steel.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 12012-1:2018 §4.3'
    },
    {
      hazardId: 'HAZ-SHR-03',
      source: 'machineSubCategory=shredder (Dust Explosion & Noise)',
      hazardGroupTr: 'Parçalama Esnasında Yanıcı Toz Patlaması (ATEX Bölge 20/21) ve ≥ 85 dB(A) Gürültü',
      hazardGroupEn: 'Combustible Dust Deflagration inside Chamber & High Acoustic Emission ≥ 85 dB(A)',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Düşük devirli yüksek torklu kesme geometrisiyle kıvılcım ve ince toz oluşumunun azaltılması.',
      step1InherentlySafeEn:
        'Low-RPM high-torque cutting geometry minimizing frictional sparks and fine dust clouds.',
      step2SafeguardingTr:
        'EN 12012-1 §4.6 + EN 1127-1 toz emiş bağlantısı, kıvılcım algılama söndürme kilidi ve akustik muhafaza.',
      step2SafeguardingEn:
        'EN 12012-1 §4.6 dust extraction interlock, spark-arrest system, and acoustic damping shroud.',
      step3InformationForUseTr:
        'Beyan edilmiş A-ağırlıklı ses basınç düzeyi dB(A) ve kulak koruyucu ISO 7010 M003 etiketi.',
      step3InformationForUseEn:
        'Declared dB(A) emission values in manual and mandatory hearing protection (M003) signage.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 12012-1:2018 §4.6, EN 1127-1:2019, EN ISO 3744'
    }
  ],
  liquid_pump: [
    {
      hazardId: 'HAZ-PMP-01',
      source: 'machineSubCategory=liquid_pump (Dead-Head Overpressure)',
      hazardGroupTr: 'Çıkış Vanası Kapalıyken (Dead-Head) Aşırı Basınç Yükselmesi ve Gövde Patlaması',
      hazardGroupEn: 'Overpressurization, Casing Rupture & Seal Blowout during Closed-Valve (Dead-Head) Operation',
      initialSeverity: 5,
      initialProbability: 3,
      initialRiskScore: 15,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Maksimum sıfır-debi (shut-off) basıncına ≥ 1.5x dayanımlı gövde et kalınlığı seçimi.',
      step1InherentlySafeEn:
        'Size pump casing pressure boundary ≥ 1.5x maximum dead-head shut-off pressure.',
      step2SafeguardingTr:
        'EN 809 §5.2 & EN 13951:2012 uyarınca entegre basınç tahliye/by-pass emniyet valfi ve yüksek basınç/akış şalteri kilidi.',
      step2SafeguardingEn:
        'EN 809 §5.2 & EN 13951:2012 integral relief/by-pass safety valve and high-pressure trip interlock.',
      step3InformationForUseTr:
        'Maksimum çalışma basıncı (PS) ve sıcaklığı (TS) plakası, kapatma vanası açılış sırası talimatı.',
      step3InformationForUseEn:
        'Nameplate PS/TS limits and pre-start discharge-valve open verification guide.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 13951:2012, EN 809:1998+A1:2009 §5.2, 2014/68/EU'
    },
    {
      hazardId: 'HAZ-PMP-02',
      source: 'machineSubCategory=liquid_pump (Coupling & Rotating Shaft)',
      hazardGroupTr: 'Pompa–Motor Kaplini ve Açık Mekanik Salmastra Milinde Kapılma / Sıkışma',
      hazardGroupEn: 'Entanglement & Shearing at Exposed Pump-to-Motor Coupling & Rotating Shaft',
      initialSeverity: 4,
      initialProbability: 4,
      initialRiskScore: 16,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Monoblok (close-coupled) tahrik veya çıkıntısız gömme cıvatalı emniyet kaplini kullanımı.',
      step1InherentlySafeEn:
        'Use close-coupled monoblock construction or flush-fastened balanced safety couplings.',
      step2SafeguardingTr:
        'EN 809 §5.1 ve EN ISO 13857 uyarınca 360° tam kapalı sabit kaplin muhafazası (aletsiz sökülemez bağlantı).',
      step2SafeguardingEn:
        'EN 809 §5.1 & EN ISO 13857 360-degree captive tool-fastened rigid coupling guard.',
      step3InformationForUseTr:
        'Muhafazasız çalıştırma yasağı ve kaplin ayarı öncesi enerji izolasyon (LOTO) kuralı.',
      step3InformationForUseEn:
        'Prohibition on operating with coupling guard removed and shaft-alignment LOTO warning.',
      residualRiskScore: 1,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 809:1998+A1:2009 §5.1, EN ISO 14120'
    },
    {
      hazardId: 'HAZ-PMP-03',
      source: 'machineSubCategory=liquid_pump (Hot / Hazardous Fluid Leak)',
      hazardGroupTr: 'Kuru Çalışma Kaynaklı Salmastra Aşırı Isınması ve Tehlikeli/Sıcak Akışkan Püskürmesi',
      hazardGroupEn: 'Dry-Run Mechanical Seal Overheating & Hot / Hazardous Process Fluid Spray',
      initialSeverity: 4,
      initialProbability: 3,
      initialRiskScore: 12,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'ATEX veya tehlikeli akışkanlarda manyetik kaplinli (salmastrasız / sealless) pompa tasarımı.',
      step1InherentlySafeEn:
        'Employ magnetic-drive sealless pump architecture for toxic or flammable process media.',
      step2SafeguardingTr:
        'EN 13951 §5.4 kuru çalışma algılayıcı termistör/akış şalteri ve flanş/salmastra sıçrama siperi.',
      step2SafeguardingEn:
        'EN 13951 §5.4 dry-run thermal/flow trip protection and flange/seal splash deflector shield.',
      step3InformationForUseTr:
        'Akışkan uyumluluk (kimyasal direnç) matrisi ve salmastra sızıntı günlük kontrol prosedürü.',
      step3InformationForUseEn:
        'Elastomer/wetted-part chemical compatibility table and daily seal leakage check log.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 13951:2012 §5.4, EN 809, EN 1127-1'
    }
  ],
  centrifuge: [
    {
      hazardId: 'HAZ-CNT-01',
      source: 'machineSubCategory=centrifuge (Basket / Bowl Interlock)',
      hazardGroupTr: 'Yüksek Devirli Santrifüj Tamburu Dönerken Kapağın Açılması (Uzuv Kopması & Fırlama)',
      hazardGroupEn: 'Lid Opening While High-Inertia Centrifuge Drum Spins (Amputation & Ejection)',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Tambur kapağı tam kilitlenmeden tahrik sürücüsünün enerji alamaması.',
      step1InherentlySafeEn:
        'Mechanical + electrical drive inhibition unless centrifuge lid lock bolt is engaged.',
      step2SafeguardingTr:
        'EN 12505:2000+A1:2009 §5.2 & EN 12547 uyarınca sıfır-devir algılamalı çift kanallı kapak kilidi (EN ISO 14119, PL d/e — tambur < 0.1 Hz olmadan açılmaz).',
      step2SafeguardingEn:
        'EN 12505 §5.2 & EN 12547 dual-channel zero-speed guard locking (EN ISO 14119 PL d/e — lid locked until bowl speed < 0.1 Hz).',
      step3InformationForUseTr:
        'Kapak acil manuel açma prosedürü (yalnızca görsel tam durma teyidinden sonra) ve maksimum yük/devir etiketi.',
      step3InformationForUseEn:
        'Emergency manual lid override rule (only after confirmed zero motion) and max RPM/density placard.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 12505:2000+A1:2009 §5.2, EN 12547:2014, EN ISO 14119'
    },
    {
      hazardId: 'HAZ-CNT-02',
      source: 'machineSubCategory=centrifuge (Unbalance & Rotor Burst)',
      hazardGroupTr: 'Balanssız Yükleme (Out-of-Balance) Sebebiyle Şase Devrilmesi veya Rotor Parçalanması',
      hazardGroupEn: 'Severe Unbalance Vibration Causing Frame Rupture or High-Energy Rotor Burst',
      initialSeverity: 5,
      initialProbability: 3,
      initialRiskScore: 15,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'EN 12547 uyarınca ≥ 1.5x çalışma devrinde rotor yorulma / patlama mukavemeti hesaplaması.',
      step1InherentlySafeEn:
        'Structural containment casing and rotor safety factor designed for overspeed + unbalance impact.',
      step2SafeguardingTr:
        'EN 12505 §5.3 otomatik balanssızlık/titreşim kesici sensör (vibration trip switch) + elektronik aşırı devir koruyucu (overspeed PL d).',
      step2SafeguardingEn:
        'EN 12505 §5.3 hardwired unbalance vibration trip switch + safety-rated overspeed shutdown.',
      step3InformationForUseTr:
        'İzin verilen maksimum ürün yoğunluğu (kg/dm³), simetrik yükleme kuralı ve yıllık rotor NDT (tahribatsız muayene) şartı.',
      step3InformationForUseEn:
        'Max process slurry density limit (kg/dm³), symmetrical loading SOP, and annual rotor NDT inspection.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 12505:2000+A1:2009 §5.3, EN 12547:2014'
    },
    {
      hazardId: 'HAZ-CNT-03',
      source: 'machineSubCategory=centrifuge (Solvent Vapor & Inerting)',
      hazardGroupTr: 'Solventli veya Tozlu Ayrıştırmada İç Hazne Patlama Atmosferi ve Statik Deşarj',
      hazardGroupEn: 'Solvent Vapor / Dust Deflagration & Electrostatic Ignition inside Centrifuge Drum',
      initialSeverity: 5,
      initialProbability: 3,
      initialRiskScore: 15,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Tüm tambur, mil ve conta elemanlarında kesintisiz statik topraklama sürekliliği (< 10 Ω).',
      step1InherentlySafeEn:
        'Continuous equipotential electrostatic bonding across bowl, shaft bearings, and gaskets (< 10 Ω).',
      step2SafeguardingTr:
        'EN 12547 §5.5 azot (N₂) inertleme ve O₂ analizörü kilidi (O₂ sınırı aşılırsa otomatik durdurma) + ATEX uyumlu tahrik.',
      step2SafeguardingEn:
        'EN 12547 §5.5 N₂ inert-gas blanketing with O₂ concentration shutdown interlock + ATEX drive.',
      step3InformationForUseTr:
        'N₂ basınç/oksijen eşik değerleri, Ex bölge işaretlemesi ve antistatik bakım kılavuzu.',
      step3InformationForUseEn:
        'N₂ purge O₂ threshold limits, ATEX Ex-marking chart, and electrostatic continuity check.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 12547:2014 §5.5, EN 1127-1, EN 12505'
    }
  ],
  commercial_appliance: [
    {
      hazardId: 'HAZ-CAP-01',
      source: 'machineSubCategory=commercial_appliance (Mechanical Food Blade & Drive)',
      hazardGroupTr: 'Ticari Mutfak / Gıda İşleme Cihazında Döner Bıçak veya Karıştırıcı ile Parmak Yaralanması',
      hazardGroupEn: 'Finger Severing / Crushing at Commercial Kitchen Mixer, Cutter or Slicer Blade',
      initialSeverity: 5,
      initialProbability: 4,
      initialRiskScore: 20,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Besleme boğazı ölçülerinin parmak girişine kapalı (EN 60335-2-64 test probu B/19 uyumlu) tasarlanması.',
      step1InherentlySafeEn:
        'Size feed-chute geometry to block IEC 60335-2-64 test probes B / 19 from reaching rotating blades.',
      step2SafeguardingTr:
        'EN 60335-2-64 §20.102 uyarınca kapak/hazne kilitlemeli emniyet şalteri + 1.5–4 sn mekanik durma freni.',
      step2SafeguardingEn:
        'EN 60335-2-64 §20.102 interlocked hopper/bowl lid switch + mechanical run-down brake (≤ 2 s stop).',
      step3InformationForUseTr:
        'İtici tokmak (pusher) zorunluluğu ve bıçak temizliği öncesi fiş çekme / ana şalter kesme uyarısı.',
      step3InformationForUseEn:
        'Mandatory food pusher usage instructions and unplug/isolate warning prior to blade cleaning.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 60335-1:2023, EN 60335-2-64 §20.102'
    },
    {
      hazardId: 'HAZ-CAP-02',
      source: 'machineSubCategory=commercial_appliance (Thermal Burn & Steam Scald)',
      hazardGroupTr: 'Ticari Pişirici / Kazan Yüzeyinde Yüksek Isı Yanığı ve Buhar Haşlanması',
      hazardGroupEn: 'Hot Accessible Surface Contact Burns & Pressurized Steam Scalding Hazard',
      initialSeverity: 4,
      initialProbability: 4,
      initialRiskScore: 16,
      initialRiskLevel: 'CRITICAL',
      step1InherentlySafeTr:
        'Çift cidarlı termal izolasyon ve kullanıcı kulplarında iletimsiz polimer kaplama kullanımı.',
      step1InherentlySafeEn:
        'Double-wall thermal jacket insulation and low-conductivity handle materials meeting EN 60335 Cl. 11.',
      step2SafeguardingTr:
        'EN 60335-1:2023 Madde 11 & Madde 19 termal limit/kuru kaynama kesici termostatı (kendiliğinden sıfırlanmayan emniyet kesicisi).',
      step2SafeguardingEn:
        'EN 60335-1:2023 Cl. 11 & Cl. 19 non-self-resetting thermal cut-out preventing abnormal overheating.',
      step3InformationForUseTr:
        'Sıcak yüzey ve buhar çıkışı ISO 7010 W017/W036 uyarı piktogramları ve kapak açma açısı talimatı.',
      step3InformationForUseEn:
        'Hot surface (W017) & steam-release decals and safe lid-opening angle instructions.',
      residualRiskScore: 2,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 60335-1:2023 Cl. 11/19, EN ISO 13732-1'
    },
    {
      hazardId: 'HAZ-CAP-03',
      source: 'machineSubCategory=commercial_appliance (Moisture Ingress & Leakage)',
      hazardGroupTr: 'Islak Mutfak Zemininde / Yıkamada Su Sızması Kaynaklı Elektrik Çarpması',
      hazardGroupEn: 'Electric Shock from Washdown Water Ingress & Insulation Leakage in Commercial Kitchens',
      initialSeverity: 5,
      initialProbability: 3,
      initialRiskScore: 15,
      initialRiskLevel: 'HIGH',
      step1InherentlySafeTr:
        'Yüksek voltajlı güç kartlarının cihaz tabanından yükseltilmiş sızdırmaz bölmeye yerleştirilmesi.',
      step1InherentlySafeEn:
        'Elevate live PCB & heater terminations above potential splash pooling levels inside sealed housing.',
      step2SafeguardingTr:
        'EN 60335-1:2023 Madde 15/16 uyarınca minimum IPX4/IPX5 sızdırmazlık sınıfı, Sınıf I toprak sürekliliği ve kaçak akım dayanımı.',
      step2SafeguardingEn:
        'EN 60335-1:2023 Cl. 15/16 minimum IPX4/IPX5 moisture resistance, Class I PE bonding & hi-pot insulation.',
      step3InformationForUseTr:
        'Tazyikli su jeti temizliği sınırı (IP koduna göre), 30 mA RCD kaçak akım rölesi gereksinimi ve eşpotansiyel barası işareti.',
      step3InformationForUseEn:
        'Cleaning jet IP restrictions, 30 mA RCD supply prerequisite, and equipotential bonding terminal label.',
      residualRiskScore: 1,
      residualRiskLevel: 'LOW',
      normativeRef: 'EN 60335-1:2023 Cl. 15/16/27, EN 60335-2-64'
    }
  ]
};

export function resolveCTypeLibraryKey(subCategory?: MachineSubCategory | string | null): CTypeLibraryKey | null {
  if (!subCategory) return null;
  if (subCategory === 'food_mixer' || subCategory === 'food_line') return 'food_line';
  if (
    subCategory === 'cnc_machine_tool' ||
    subCategory === 'packaging' ||
    subCategory === 'plastic_injection' ||
    subCategory === 'conveyor' ||
    subCategory === 'robot_cobot' ||
    subCategory === 'press' ||
    subCategory === 'shredder' ||
    subCategory === 'liquid_pump' ||
    subCategory === 'centrifuge' ||
    subCategory === 'commercial_appliance'
  ) {
    return subCategory;
  }
  return null;
}

export function getCTypeHazardsForCategory(subCategory?: MachineSubCategory | string | null): Iso12100HazardRow[] {
  const key = resolveCTypeLibraryKey(subCategory);
  if (!key) return [];
  return C_TYPE_HAZARD_LIBRARY[key].map((row) => ({ ...row }));
}
