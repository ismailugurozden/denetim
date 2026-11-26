import type { ProductParameterVector } from '@isohaccp/compiler-core';

export const SAMPLE_LEGACY_FLAWED_DOC_TEXT = `AB UYGUNLUK BEYANI (EC DECLARATION OF CONFORMITY)
Üretici: Anadolu Gıda Makine San. ve Tic. A.Ş.
Ürün: Endüstriyel Süt Pastörizasyon ve Homojenizasyon Ünitesi Model P-400
Tarih: 2027-03-15

Bu ürünün aşağıdaki direktiflere uygun olduğunu beyan ederiz:
- 2006/42/EC Makine Direktifi
- 2014/35/EU Alçak Gerilim Direktifi (LVD)
- 2014/30/EU Elektromanyetik Uyumluluk Direktifi (EMC)
- 2014/53/EU Radyo Ekipmanları Direktifi (RED) - Dahili Wi-Fi BLE telemetri modülü

Uygulanan Uyumlaştırılmış Standartlar:
- EN 954-1 Kategori 3 (Emniyet kumanda sistemi)
- EN 1050 Risk değerlendirmesi
- EN 292-1 ve EN 294 Emniyet mesafeleri
- EN 1088 Kapak kilitleme tertibatı
- EN 418 Acil durdurma ekipmanı
- EN 60950-1 Bilgi teknolojisi cihaz güvenliği
- EN 50581 RoHS teknik dokümantasyonu
- EN 1672-2:2005+A1:2009 Gıda işleme makineleri

Kalite ve Gıda Yönetim Sistemleri:
Fabrikamız ISO 9001:2015 ve ISO 22000:2005 belgelerine sahiptir.`;

export const SAMPLE_BOM_CSV = `partCode,name,quantity,material,voltage,pressure,temperature,notes
MTR-400,3-Fazlı Asenkron Karıştırıcı Servo Motor 5.5 kW,2,Cast Aluminum / Steel,400V AC,,85 C,Hareketli tahrik aksamı
PLC-01,Endüstriyel Emniyet PLC & HMI Kontrol Ünitesi,1,FR4 PCB / Polycarbonate,24V DC,,50 C,Safety controller + E-Stop loop
REL-02,Pilz PNOZ Emniyet Rölesi ve Kapak İnterlok Anahtarı,2,Polyamide,24V DC,,,Safety interlock category 3
RF-ESP,Wi-Fi + BLE 5.0 Telemetri ve OTA Gateway Modülü,1,FR4 / Copper,3.3V DC,,,Wireless radio transceiver module
TNK-316,Basınçlı Pastörizasyon Kazanı ve Eşanjör (150 L),1,AISI 316L Stainless Steel,,3.5 bar,132 C,Food contact zone Ra <= 0.8 um
VLV-04,Hijyenik Pnömatik Diyafram Vana ve Emniyet Ventili,4,AISI 316L / PTFE,24V DC,4.0 bar,132 C,CIP uyumlu gıda temas yüzeyi`;

export const DEFAULT_PRODUCT_PRESET: ProductParameterVector = {
  productName: 'Endüstriyel IoT Pastörizatör ve Karıştırıcı Ünitesi',
  modelCode: 'PAST-IOT-450L',
  serialPrefix: 'SN-2027-TR',
  manufacturerName: 'Bursa Proses Makine ve Otomasyon A.Ş.',
  manufacturerVkn: '1234567890',
  manufacturerAddress: 'Nilüfer Organize Sanayi Bölgesi, 14. Cadde No: 28, Bursa / Türkiye',
  authorizedRepresentative: 'EU Machinery Compliance GmbH, Munich',
  marketDate: '2027-02-15',
  machineSubType: 'food_mixer',
  hasMovingParts: true,
  isHighRiskAnnexI: false,
  isPartlyCompletedMachinery: false,
  voltageAc: 400,
  voltageDc: 24,
  frequencyHz: 50,
  powerKw: 5.5,
  ipRating: 'IP65',
  hasElectronicControl: true,
  hasRadioModule: true,
  radioProtocols: ['Wi-Fi 2.4GHz', 'BLE 5.0'],
  hasSoftwareOrFirmware: true,
  isLargeScaleStationaryIndustrialTool: false,
  maxPressureBar: 3.5,
  vesselVolumeL: 150,
  fluidGroup: 'group2_liquid',
  atexZone: 'none',
  foodContact: true,
  isFoodProcessFacility: true,
  foodContactMaterials: ['AISI 316L', 'PTFE'],
  processTempC: 132,
  hygieneZone: 'food_zone',
  isoScope: true,
  iso13849Input: {
    severity: 'S2',
    frequency: 'F2',
    possibility: 'P1',
    safetyFunctionName: 'Kazan Kapağı İnterlok ve Acil Durdurma Devresi / Lid Interlock & E-Stop'
  },
  haccpSteps: [
    {
      stepId: 'STEP-01',
      processStep: 'Pastörizasyon Isıl İşlem / Thermal Pasteurization',
      hazardType: 'biological',
      hazardDescription: 'Patogen mikroorganizmaların (Listeria, Salmonella) canlı kalması',
      severity1to5: 5,
      likelihood1to5: 3,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: true,
      q3CouldExceedAcceptableLevel: true,
      q4SubsequentStepEliminates: false,
      targetTempC: 72,
      holdingTimeSec: 15,
      criticalLimitText: 'Minimum 72.0 °C sıcaklıkta kesintisiz >= 15 saniye tutma süresi',
      monitoringMethod: 'Çift PT100 sensör ve kalibreli dijital PLC veri kaydedici (1 sn örnekleme)',
      correctiveAction: 'Otomatik akış saptırma vanasını (divert valve) aktive et, partiyi karantinaya al ve yeniden pastörize et.'
    },
    {
      stepId: 'STEP-02',
      processStep: 'CIP Kimyasal Yıkama ve Durulama / CIP Alkali Wash & Rinse',
      hazardType: 'chemical',
      hazardDescription: 'Kostik/asit deterjan kalıntısı kontaminasyonu',
      severity1to5: 4,
      likelihood1to5: 2,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: false,
      q3CouldExceedAcceptableLevel: true,
      q4SubsequentStepEliminates: false,
      criticalLimitText: 'Son durulama iletkenliği <= 1.2 mS/cm ve pH 6.5–7.5 aralığı',
      monitoringMethod: 'Hat içi iletkenlik transmitteri ve parti öncesi fenolftalein testi',
      correctiveAction: 'Otomatik durulama çevrimini tekrarlat, üretim başlangıcını kilitle.'
    },
    {
      stepId: 'STEP-03',
      processStep: 'Karıştırıcı Salmastra & Metal Temas Kontrolü / Seal & Metal Integrity',
      hazardType: 'physical',
      hazardDescription: 'Aşınma kaynaklı metal parçacık veya gres bulaşması',
      severity1to5: 4,
      likelihood1to5: 2,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: false,
      q3CouldExceedAcceptableLevel: true,
      q4SubsequentStepEliminates: true,
      criticalLimitText: 'Hat sonu 1.5 mm Fe / 2.0 mm Non-Fe / 2.5 mm SS 316 test çubuğu ret doğrulaması',
      monitoringMethod: 'Vardiya başı ve her 2 saatte bir sertifikalı test çubukları ile dedektör doğrulama',
      correctiveAction: 'Son doğrulamadan sonraki tüm ürünleri bloke et, dedektörü kalibre et.'
    }
  ],
  iso9001Checklist: {
    hasClimateChangeAssessment: false,
    hasQualityCultureProgram: false,
    hasDigitalTraceabilityMatrix: true,
    hasCalibrationRecords: false,
    hasInternalAuditSchedule: false,
    hasManagementReviewInputs: false,
    hasSupplierEvaluation: true,
    hasDesignVerificationPlan: true,
    hasRiskOpportunityRegister: false,
    hasNonconformityCapaLog: true
  },
  bomRows: [],
  outputLanguage: 'bilingual'
};
