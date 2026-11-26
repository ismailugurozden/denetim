import type {
  HaccpEvaluatedStep,
  HaccpPlanResult,
  HaccpStepInput,
  ProductParameterVector
} from '../schemas.js';

function buildDefaultHaccpSteps(vector: ProductParameterVector): HaccpStepInput[] {
  const steps: HaccpStepInput[] = [];

  if (vector.processTempC >= 60) {
    steps.push({
      stepId: 'HACCP-STEP-01',
      processStep: 'Termal Pastörizasyon / Isıl İşlem / Thermal Kill Step',
      hazardType: 'biological',
      hazardDescription:
        'Patogen mikroorganizma canlı kalması (Listeria monocytogenes, Salmonella spp.) / Pathogen survival',
      severity1to5: 5,
      likelihood1to5: 3,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: true,
      q3CouldExceedAcceptableLevel: true,
      q4SubsequentStepEliminates: false,
      targetTempC: vector.processTempC,
      holdingTimeSec: 120,
      criticalLimitText: `T ≥ ${vector.processTempC}°C (min. 120 sn bekleme / holding time)`,
      monitoringMethod: 'Kalibreli PT100 çift sensör + sürekli PID veri kaydedici / Continuous calibrated PT100 logger',
      correctiveAction: 'Otomatik akış saptırma vanası (divert valve), partiyi karantinaya al ve yeniden işle / Auto-divert & quarantine lot'
    });
  } else if (vector.processTempC <= 4) {
    steps.push({
      stepId: 'HACCP-STEP-01',
      processStep: 'Soğuk Zincir Muhafaza / Cold Chain Preservation',
      hazardType: 'biological',
      hazardDescription:
        'Sıcaklık sapmasına bağlı mikrobiyal üreme / Microbial proliferation due to temperature abuse',
      severity1to5: 4,
      likelihood1to5: 3,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: false,
      q3CouldExceedAcceptableLevel: true,
      q4SubsequentStepEliminates: false,
      targetTempC: vector.processTempC,
      criticalLimitText: `T ≤ ${Math.min(4, vector.processTempC)}°C sürekli ürün/hava sıcaklığı`,
      monitoringMethod: 'Sürekli dijital sıcaklık izleme ve eşik alarmı / Continuous digital telemetry with threshold alarm',
      correctiveAction: 'Ürünü yedek soğuk odaya aktar ve mikrobiyolojik raf ömrü doğrulaması yap / Transfer & verify stability'
    });
  } else {
    steps.push({
      stepId: 'HACCP-STEP-01',
      processStep: 'Hijyenik Proses ve Sıcaklık Kontrolü / Hygienic Processing',
      hazardType: 'biological',
      hazardDescription:
        'Biyofilm oluşumu ve ortam kontaminasyonu / Biofilm harborage and environmental contamination',
      severity1to5: 3,
      likelihood1to5: 2,
      q1ControlMeasureExists: true,
      q2EliminatesOrReducesToAcceptable: false,
      q3CouldExceedAcceptableLevel: false,
      q4SubsequentStepEliminates: true,
      targetTempC: vector.processTempC,
      criticalLimitText: `AISI 316L yüzey Ra ≤ 0.8 µm, ortam sıcaklığı kontrollü (${vector.processTempC}°C)`,
      monitoringMethod: 'Vardiya öncesi ATP biyolüminesans swab testi / Pre-shift ATP swab verification',
      correctiveAction: 'CIP temizliğini tekrarla ve hat onayını yeniden ver / Repeat CIP cycle and re-verify'
    });
  }

  steps.push({
    stepId: 'HACCP-STEP-02',
    processStep: 'Yabancı Madde ve Metal Aşınma Kontrolü / Foreign Body & Metal Control',
    hazardType: 'physical',
    hazardDescription:
      vector.hasMovingParts
        ? 'Hareketli parça aşınması, conta kopması veya metalik yabancı madde / Moving part wear or metallic fragments'
        : 'Üretim hattından metalik/plastik yabancı madde geçişi / Foreign physical contamination',
    severity1to5: 4,
    likelihood1to5: vector.hasMovingParts ? 3 : 2,
    q1ControlMeasureExists: true,
    q2EliminatesOrReducesToAcceptable: false,
    q3CouldExceedAcceptableLevel: true,
    q4SubsequentStepEliminates: vector.hasMovingParts ? false : true,
    criticalLimitText: 'Fe ≤ 1.5 mm, Non-Fe ≤ 2.0 mm, SS 316 ≤ 2.5 mm dedektör hassasiyeti / Elek bütünlüğü',
    monitoringMethod: 'Saatlik sertifikalı test kiti ile metal dedektör/elek doğrulaması / Hourly test-piece check',
    correctiveAction: 'Son kontrolden itibaren üretilen tüm lotu durdur ve %100 yeniden tarama yap / Hold & re-screen lot'
  });

  steps.push({
    stepId: 'HACCP-STEP-03',
    processStep: 'CIP Sanitasyon ve Alerjen Durulama / CIP Sanitation & Allergen Rinse',
    hazardType: 'chemical',
    hazardDescription:
      'CIP deterjan/dezenfektan kalıntısı ve alerjen çapraz bulaşması / CIP chemical residue & allergen cross-contact',
    severity1to5: 4,
    likelihood1to5: 2,
    q1ControlMeasureExists: true,
    q2EliminatesOrReducesToAcceptable: false,
    q3CouldExceedAcceptableLevel: true,
    q4SubsequentStepEliminates: true,
    criticalLimitText: 'Son durulama iletkenliği ≤ giriş suyu + 50 µS/cm, pH 6.5–7.5',
    monitoringMethod: 'Hat içi iletkenlik sensörü ve pH şerit/prob ölçümü / Inline conductivity & pH verification',
    correctiveAction: 'Otomatik ilave durulama çevrimi başlat; temizlik öncesi üretime izin verme / Trigger extra rinse'
  });

  return steps;
}

function evaluateDecisionTree(step: HaccpStepInput): {
  classification: 'CCP' | 'OPRP' | 'PRP';
  decisionPath: string;
} {
  if (!step.q1ControlMeasureExists) {
    return {
      classification: 'PRP',
      decisionPath: 'Q1=No → Modify step/process; control via PRP'
    };
  }
  if (step.q2EliminatesOrReducesToAcceptable) {
    return {
      classification: 'CCP',
      decisionPath: 'Q1=Yes → Q2=Yes (Designed to eliminate/reduce) → CCP'
    };
  }
  if (!step.q3CouldExceedAcceptableLevel) {
    return {
      classification: 'PRP',
      decisionPath: 'Q1=Yes → Q2=No → Q3=No (Unlikely to exceed acceptable level) → PRP'
    };
  }
  if (!step.q4SubsequentStepEliminates) {
    return {
      classification: 'CCP',
      decisionPath: 'Q1=Yes → Q2=No → Q3=Yes → Q4=No (No subsequent elimination step) → CCP'
    };
  }
  return {
    classification: 'OPRP',
    decisionPath: 'Q1=Yes → Q2=No → Q3=Yes → Q4=Yes (Subsequent step controls hazard) → OPRP'
  };
}

/**
 * Evaluates food hygiene requirements, surface roughness (Ra), material compliance,
 * and the Codex Alimentarius / ISO 22000 Cl. 8.5.2 Q1–Q4 HACCP decision tree.
 */
export function calculateHaccpPlan(vector: ProductParameterVector): HaccpPlanResult {
  if (!vector.foodContact && !vector.isFoodProcessFacility) {
    return {
      applicable: false,
      hygieneZoneClassification: vector.hygieneZone,
      surfaceRoughnessRequirementRaUm: 3.2,
      materialRequirement:
        'Gıda teması veya gıda üretim tesisi kapsamı aktif değil / Food contact & food facility scope not active.',
      evaluatedSteps: [],
      ccpCount: 0,
      oprpCount: 0,
      prpCount: 0
    };
  }

  const surfaceRoughnessRequirementRaUm = vector.hygieneZone === 'food_zone' ? 0.8 : 1.6;
  const declaredMaterials =
    vector.foodContactMaterials.length > 0
      ? vector.foodContactMaterials.join(', ')
      : 'AISI 316L (1.4404) / AISI 304 (1.4301) Paslanmaz Çelik, PTFE / EPDM (EC 1935/2004)';

  const materialRequirement = `Gıda temas yüzeyleri AISI 316L (1.4404) veya AISI 304 (1.4301) paslanmaz çelik ile (EC) 1935/2004 & FDA uyumlu elastomerlerden üretilmeli, yüzey pürüzlülüğü Ra ≤ ${surfaceRoughnessRequirementRaUm} µm olmalıdır. Aktif malzemeler: ${declaredMaterials}.`;

  const stepsToEvaluate =
    vector.haccpSteps.length > 0 ? vector.haccpSteps : buildDefaultHaccpSteps(vector);

  let ccpCount = 0;
  let oprpCount = 0;
  let prpCount = 0;

  const evaluatedSteps: HaccpEvaluatedStep[] = stepsToEvaluate.map((step) => {
    const riskScore = step.severity1to5 * step.likelihood1to5;
    const { classification, decisionPath } = evaluateDecisionTree(step);

    if (classification === 'CCP') ccpCount += 1;
    else if (classification === 'OPRP') oprpCount += 1;
    else prpCount += 1;

    const elevatedRiskEscalation =
      riskScore >= 12
        ? ' [YÜKSEK RİSK ≥12: Sürekli otomatik kayıt ve vardiya başı doğrulama zorunlu / ELEVATED RISK ≥12: Continuous automated monitoring required]'
        : '';

    const verificationRecordLock =
      classification === 'CCP'
        ? `[KANIT_GEREKLİ]: ${step.stepId} CCP Kritik Limit Doğrulama ve Kalibrasyon Kaydı (ISO 22000 §8.5.4)`
        : classification === 'OPRP'
          ? `[KANIT_GEREKLİ]: ${step.stepId} OPRP İzleme ve CIP/Bakım Doğrulama Kaydı (ISO 22000 §8.5.4)`
          : `[KANIT_GEREKLİ]: ${step.stepId} PRP Hijyen Önkoşul Kontrol Kaydı`;

    return {
      stepId: step.stepId,
      processStep: step.processStep,
      hazardType: step.hazardType,
      hazardDescription: step.hazardDescription,
      riskScore,
      classification,
      decisionPath: `${decisionPath}${elevatedRiskEscalation}`,
      criticalLimitText: step.criticalLimitText,
      monitoringMethod: `${step.monitoringMethod}${riskScore >= 12 ? ' (Sürekli / Continuous)' : ''}`,
      correctiveAction: step.correctiveAction,
      verificationRecordLock
    };
  });

  return {
    applicable: true,
    hygieneZoneClassification: vector.hygieneZone,
    surfaceRoughnessRequirementRaUm,
    materialRequirement,
    evaluatedSteps,
    ccpCount,
    oprpCount,
    prpCount
  };
}
