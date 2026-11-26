import type {
  BomCategory,
  BomRow,
  NormalizedBomReport,
  ProductParameterVector
} from './schemas.js';

export interface ParsedVoltage {
  acV?: number;
  dcV?: number;
  frequencyHz?: number;
  warning?: string;
}

export interface ParsedPressure {
  bar?: number;
  warning?: string;
}

export interface ParsedTemperature {
  celsius?: number;
  warning?: string;
}

export interface ParsedPower {
  watts?: number;
  warning?: string;
}

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

function normalizeDecimalString(raw: string): string {
  return raw.replace(/,/g, '.').trim();
}

/**
 * Parses voltage expressions such as '380V AC', '400 VAC 3-phase', '24 VDC',
 * '0.4 kV', '230V', '12V DC', '5V', '500 mV DC', '110-240 VAC 50/60 Hz'.
 */
export function parseVoltageString(raw: string): ParsedVoltage {
  const text = normalizeDecimalString(raw);
  if (!text) {
    return {};
  }

  let frequencyHz: number | undefined;
  const freqMatch = text.match(/(\d+(?:\.\d+)?)\s*hz\b/i);
  if (freqMatch) {
    frequencyHz = Number(freqMatch[1]);
  }

  // Handle combined AC + DC strings explicitly (e.g., "380V AC / 24V DC")
  const explicitAc = text.match(
    /(?:3\s*[x×]\s*)?(?:\d+(?:\.\d+)?\s*[-–]\s*)?(\d+(?:\.\d+)?)\s*(k?m?v)\s*(?:ac|trifaze|monofaze|faz)\b|\b(\d+(?:\.\d+)?)\s*vac\b/i
  );
  const explicitDc = text.match(
    /(?:\d+(?:\.\d+)?\s*[-–]\s*)?(\d+(?:\.\d+)?)\s*(k?m?v)\s*(?:dc|direct\s*current|doğru\s*akım)\b|\b(\d+(?:\.\d+)?)\s*vdc\b/i
  );
  if (explicitAc && explicitDc) {
    const scaleVolt = (numStr: string, unitStr?: string) => {
      const n = Number(numStr);
      const u = (unitStr || '').toLowerCase();
      if (u.startsWith('k')) return roundTo(n * 1000, 4);
      if (u.startsWith('m')) return roundTo(n * 0.001, 4);
      return roundTo(n, 4);
    };
    const acVal = explicitAc[1]
      ? scaleVolt(explicitAc[1], explicitAc[2])
      : scaleVolt(explicitAc[3], 'v');
    const dcVal = explicitDc[1]
      ? scaleVolt(explicitDc[1], explicitDc[2])
      : scaleVolt(explicitDc[3], 'v');
    if (Number.isFinite(acVal) && Number.isFinite(dcVal)) {
      return { acV: acVal, dcV: dcVal, frequencyHz: frequencyHz ?? 50 };
    }
  }

  // Match optional phase multiplier like 3x400V, ranges like 110-240V, or single value like 0.4 kV
  const voltMatch = text.match(
    /(?:3\s*[x×]\s*)?(?:(\d+(?:\.\d+)?)\s*[-–/]\s*)?(\d+(?:\.\d+)?)\s*(kv|mv|vac|vdc|v)\b/i
  );
  if (!voltMatch) {
    return { frequencyHz, warning: `Unrecognized voltage string: "${raw}"` };
  }

  const numericVal = Number(voltMatch[2]);
  if (!Number.isFinite(numericVal) || numericVal < 0) {
    return { frequencyHz, warning: `Invalid voltage value in "${raw}"` };
  }

  const unitToken = voltMatch[3].toLowerCase();
  let volts = numericVal;
  if (unitToken === 'kv') {
    volts = numericVal * 1000;
  } else if (unitToken === 'mv') {
    volts = numericVal * 0.001;
  }
  volts = roundTo(volts, 4);

  const hasAcToken =
    unitToken === 'vac' ||
    /\b(ac|3-?phase|3\s*faz|three\s*phase|monofaze|trifaze|hz)\b/i.test(text);
  const hasDcToken =
    unitToken === 'vdc' ||
    /\b(dc|direct\s*current|doğru\s*akım)\b/i.test(text);

  if (hasAcToken && hasDcToken) {
    return { acV: volts, dcV: volts, frequencyHz };
  }
  if (hasAcToken) {
    return { acV: volts, frequencyHz: frequencyHz ?? 50 };
  }
  if (hasDcToken) {
    return { dcV: volts, frequencyHz };
  }

  // Heuristic when AC/DC is omitted: >= 50V is typically mains AC, < 50V is typically SELV DC
  if (volts >= 50) {
    return {
      acV: volts,
      frequencyHz: frequencyHz ?? 50,
      warning: `Voltage "${raw}" lacked explicit AC/DC qualifier; classified as ${volts}V AC.`
    };
  }
  return {
    dcV: volts,
    frequencyHz,
    warning: `Voltage "${raw}" lacked explicit AC/DC qualifier; classified as ${volts}V DC.`
  };
}

/**
 * Parses pressure expressions such as '6 bar', '800 kPa', '1.2 MPa', '150 psi'.
 * Normalizes all units to bar.
 */
export function parsePressureString(raw: string): ParsedPressure {
  const text = normalizeDecimalString(raw);
  if (!text) {
    return {};
  }

  const match = text.match(/(-?\d+(?:\.\d+)?)\s*(mpa|kpa|pa|psig|psi|barg|bara|bar)\b/i);
  if (!match) {
    return { warning: `Unrecognized pressure string: "${raw}"` };
  }

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 0) {
    return { warning: `Invalid pressure value in "${raw}"` };
  }

  const unit = match[2].toLowerCase();
  let bar: number;
  switch (unit) {
    case 'mpa':
      bar = value * 10;
      break;
    case 'kpa':
      bar = value / 100;
      break;
    case 'pa':
      bar = value / 100000;
      break;
    case 'psi':
    case 'psig':
      bar = value * 0.0689476;
      break;
    case 'bar':
    case 'barg':
    case 'bara':
    default:
      bar = value;
      break;
  }

  return { bar: roundTo(bar, 4) };
}

/**
 * Parses temperature expressions such as '121 °C', '250 F', '393 K' and normalizes to °C.
 */
export function parseTemperatureString(raw: string): ParsedTemperature {
  const text = normalizeDecimalString(raw);
  if (!text) {
    return {};
  }

  const match = text.match(/(-?\d+(?:\.\d+)?)\s*(?:°\s*)?(c|f|k|kelvin|celsius|fahrenheit)\b/i);
  if (!match) {
    return { warning: `Unrecognized temperature string: "${raw}"` };
  }

  const value = Number(match[1]);
  if (!Number.isFinite(value)) {
    return { warning: `Invalid temperature value in "${raw}"` };
  }

  const unit = match[2].toLowerCase();
  let celsius: number;
  if (unit === 'f' || unit === 'fahrenheit') {
    celsius = ((value - 32) * 5) / 9;
  } else if (unit === 'k' || unit === 'kelvin') {
    celsius = value - 273.15;
  } else {
    celsius = value;
  }

  return { celsius: roundTo(celsius, 2) };
}

/**
 * Parses power expressions such as '5.5 kW', '750 W', '2 HP' and normalizes to Watts.
 */
export function parsePowerString(raw: string): ParsedPower {
  const text = normalizeDecimalString(raw);
  if (!text) {
    return {};
  }

  const match = text.match(/(\d+(?:\.\d+)?)\s*(mw|kw|w|hp|bg)\b/i);
  if (!match) {
    return { warning: `Unrecognized power string: "${raw}"` };
  }

  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 0) {
    return { warning: `Invalid power value in "${raw}"` };
  }

  const unit = match[2].toLowerCase();
  let watts: number;
  if (unit === 'kw') {
    watts = value * 1000;
  } else if (unit === 'mw') {
    watts = text.includes('MW') ? value * 1_000_000 : value * 0.001;
  } else if (unit === 'hp' || unit === 'bg') {
    watts = value * 745.7;
  } else {
    watts = value;
  }

  return { watts: roundTo(watts, 2) };
}

const SAFETY_KEYWORDS = [
  'pilz',
  'e-stop',
  'estop',
  'emergency stop',
  'acil durdurma',
  'safety relay',
  'emniyet rölesi',
  'interlock',
  'light curtain',
  'ışık perdesi',
  'safety switch',
  'emniyet şalteri',
  'schmersal',
  'safety plc',
  'relief valve',
  'emniyet ventili',
  'safety valve'
];

const RADIO_KEYWORDS = [
  'esp32',
  'esp8266',
  'ble',
  'bluetooth',
  'wifi',
  'wi-fi',
  'lora',
  'lorawan',
  'zigbee',
  'nfc',
  'rfid',
  'gsm',
  'lte',
  '4g',
  '5g',
  'nb-iot',
  'wireless',
  'kablosuz',
  'antenna',
  'anten',
  'transceiver',
  'rf module'
];

const DRIVE_KEYWORDS = [
  'servo',
  'motor',
  'gearbox',
  'redüktör',
  'actuator',
  'aktuatör',
  'piston',
  'cylinder',
  'silindir',
  'conveyor',
  'konveyör',
  'pump',
  'pompa',
  'fan',
  'compressor',
  'kompresör',
  'spindle',
  'blade',
  'bıçak',
  'mixer',
  'karıştırıcı',
  'agitator',
  'belt',
  'kayış',
  'chain',
  'zincir'
];

const FOOD_CONTACT_KEYWORDS = [
  '316l',
  'aisi 316',
  '1.4404',
  '304l',
  'aisi 304',
  '304',
  '1.4301',
  'ptfe',
  'teflon',
  'peek',
  'epdm',
  'silicone',
  'viton',
  'fkm',
  'uhmwpe',
  'pom-c',
  'food grade',
  'food-grade',
  'gıda uyumlu',
  'gıda teması',
  '1935/2004'
];

const PRESSURE_KEYWORDS = [
  'boiler',
  'kazan',
  'autoclave',
  'otoklav',
  'pressure vessel',
  'basınçlı kap',
  'receiver',
  'hava tankı',
  'heat exchanger',
  'eşanjör',
  'steam',
  'buhar',
  'manifold',
  'accumulator'
];

const ELECTRICAL_KEYWORDS = [
  'psu',
  'power supply',
  'güç kaynağı',
  'transformer',
  'trafo',
  'breaker',
  'sigorta',
  'mcb',
  'mccb',
  'contactor',
  'kontaktör',
  'ups',
  'rectifier',
  'doğrultucu',
  'meanwell',
  'klemens',
  'terminal block'
];

const CONTROL_KEYWORDS = [
  'plc',
  'hmi',
  'scada',
  'pcb',
  'mcu',
  'stm32',
  'arduino',
  'raspberry',
  'controller',
  'kontrolör',
  'sensor',
  'sensör',
  'thermocouple',
  'pt100',
  'encoder',
  'enkoder',
  'vfd',
  'inverter',
  'sürücü',
  'relay',
  'röle'
];

const SOFTWARE_KEYWORDS = ['firmware', 'software', 'yazılım', 'rtos', 'linux', 'os image'];

const FRAME_KEYWORDS = ['frame', 'şasi', 'chassis', 'enclosure', 'pano', 'cabinet', 'housing', 'gövde'];

function escapeKeywordRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeyword(haystack: string, keywords: string[]): boolean {
  return keywords.some((kw) => {
    const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_])${escapeKeywordRegex(kw)}($|[^\\p{L}\\p{N}_])`, 'iu');
    return pattern.test(haystack);
  });
}

function extractFoodMaterials(haystack: string, materialRaw?: string): string[] {
  const found: string[] = [];
  const checks: Array<[RegExp, string]> = [
    [/(?:^|[^a-z0-9])(316l?|1\.4404)(?:$|[^a-z0-9])/i, 'AISI 316L (1.4404)'],
    [/(?:^|[^a-z0-9])(304l?|1\.4301)(?:$|[^a-z0-9])/i, 'AISI 304 (1.4301)'],
    [/(?:^|[^a-z0-9])(ptfe|teflon)(?:$|[^a-z0-9])/i, 'PTFE (FDA / EC 1935/2004)'],
    [/(?:^|[^a-z0-9])peek(?:$|[^a-z0-9])/i, 'PEEK (Food Grade)'],
    [/(?:^|[^a-z0-9])epdm(?:$|[^a-z0-9])/i, 'EPDM Food-Grade Elastomer'],
    [/(?:^|[^a-z0-9])silicone(?:$|[^a-z0-9])/i, 'Food-Grade Silicone'],
    [/(?:^|[^a-z0-9])uhmwpe(?:$|[^a-z0-9])/i, 'UHMW-PE'],
    [/(?:^|[^a-z0-9])(viton|fkm)(?:$|[^a-z0-9])/i, 'FKM / Viton']
  ];
  for (const [regex, label] of checks) {
    if (regex.test(haystack) || (materialRaw && regex.test(materialRaw))) {
      found.push(label);
    }
  }
  return found;
}

function classifyBomCategory(
  searchableText: string,
  pressureBar: number | undefined,
  voltageAcV: number | undefined,
  voltageDcV: number | undefined
): {
  category: BomCategory;
  hasMovingElement: boolean;
  isRadioTransceiver: boolean;
  foodContactSurface: boolean;
  safetyComponent: boolean;
} {
  const isSafety = containsKeyword(searchableText, SAFETY_KEYWORDS);
  const isRadio = containsKeyword(searchableText, RADIO_KEYWORDS);
  const isDrive = containsKeyword(searchableText, DRIVE_KEYWORDS);
  const isPressure = containsKeyword(searchableText, PRESSURE_KEYWORDS) || (pressureBar ?? 0) > 0.5;
  const isFood = containsKeyword(searchableText, FOOD_CONTACT_KEYWORDS);
  const isControl = containsKeyword(searchableText, CONTROL_KEYWORDS);
  const isElectrical = containsKeyword(searchableText, ELECTRICAL_KEYWORDS);
  const isSoftware = containsKeyword(searchableText, SOFTWARE_KEYWORDS);
  const isFrame = containsKeyword(searchableText, FRAME_KEYWORDS);

  let category: BomCategory = 'other';
  if (isSafety) {
    category = 'safety_interlock';
  } else if (isRadio) {
    category = 'radio_wireless';
  } else if (isDrive) {
    category = 'drive_actuator';
  } else if (isPressure) {
    category = 'pressure_vessel';
  } else if (isControl) {
    category = 'control_electronics';
  } else if (isElectrical || (voltageAcV ?? 0) > 0 || (voltageDcV ?? 0) > 0) {
    category = 'electrical_supply';
  } else if (isFood) {
    category = 'food_contact_material';
  } else if (isSoftware) {
    category = 'software_firmware';
  } else if (isFrame) {
    category = 'structural_frame';
  }

  return {
    category,
    hasMovingElement: isDrive,
    isRadioTransceiver: isRadio,
    foodContactSurface: isFood,
    safetyComponent: isSafety
  };
}

function readStringField(row: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return undefined;
}

function readNumberField(row: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(normalizeDecimalString(val));
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return undefined;
}

function readBooleanField(row: Record<string, unknown>, keys: string[]): boolean | undefined {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === 'boolean') {
      return val;
    }
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'true' || lower === '1' || lower === 'yes' || lower === 'evet') {
        return true;
      }
      if (lower === 'false' || lower === '0' || lower === 'no' || lower === 'hayır') {
        return false;
      }
    }
  }
  return undefined;
}

/**
 * Normalizes arbitrary BOM rows (CSV/JSON/ERP exports) into canonical SI units
 * and engineering risk categories.
 */
export function normalizeBomRows(rawRows: Array<Record<string, unknown>>): NormalizedBomReport {
  const rows: BomRow[] = [];
  const warnings: string[] = [];
  const safetySet = new Set<string>();
  const foodMaterialSet = new Set<string>();

  let detectedMaxVoltageAcV = 0;
  let detectedMaxVoltageDcV = 0;
  let detectedMaxPressureBar = 0;
  let detectedMaxTemperatureC = -Infinity;
  let detectedMinTemperatureC = Infinity;
  let hasTempReading = false;
  let detectedMovingParts = false;
  let detectedRadioModule = false;
  let detectedFoodContact = false;

  rawRows.forEach((raw, idx) => {
    const partCode =
      readStringField(raw, ['partCode', 'part_code', 'code', 'sku', 'partNumber']) ??
      `PART-${String(idx + 1).padStart(3, '0')}`;
    const name =
      readStringField(raw, ['name', 'partName', 'description', 'title', 'item']) ?? partCode;
    const quantity = Math.max(0, readNumberField(raw, ['quantity', 'qty', 'count']) ?? 1);
    const version = readStringField(raw, ['version', 'ver', 'rev', 'revision', 'firmwareVersion', 'sürüm']);
    const unit = readStringField(raw, ['unit', 'uom']) ?? 'pcs';
    const material = readStringField(raw, ['material', 'alloy', 'grade']);
    const notes = readStringField(raw, ['notes', 'note', 'remarks', 'spec']);

    const voltageRaw = readStringField(raw, ['voltageRaw', 'voltage_raw', 'voltage', 'supplyVoltage']);
    const pressureRaw = readStringField(raw, ['pressureRaw', 'pressure_raw', 'pressure', 'maxPressure']);
    const temperatureRaw = readStringField(raw, [
      'temperatureRaw',
      'temperature_raw',
      'temperature',
      'temp'
    ]);
    const powerRaw = readStringField(raw, ['powerRaw', 'power_raw', 'power', 'rating']);

    let voltageAcV = readNumberField(raw, ['voltageAcV', 'voltageAc']);
    let voltageDcV = readNumberField(raw, ['voltageDcV', 'voltageDc']);
    let frequencyHz = readNumberField(raw, ['frequencyHz', 'frequency']);

    if (voltageRaw) {
      const pv = parseVoltageString(voltageRaw);
      if (pv.acV !== undefined && voltageAcV === undefined) {
        voltageAcV = pv.acV;
      }
      if (pv.dcV !== undefined && voltageDcV === undefined) {
        voltageDcV = pv.dcV;
      }
      if (pv.frequencyHz !== undefined && frequencyHz === undefined) {
        frequencyHz = pv.frequencyHz;
      }
      if (pv.warning) {
        warnings.push(`[${partCode}] ${pv.warning}`);
      }
    }

    let pressureBar = readNumberField(raw, ['pressureBar', 'maxPressureBar']);
    if (pressureRaw && pressureBar === undefined) {
      const pp = parsePressureString(pressureRaw);
      if (pp.bar !== undefined) {
        pressureBar = pp.bar;
      }
      if (pp.warning) {
        warnings.push(`[${partCode}] ${pp.warning}`);
      }
    }

    let temperatureC = readNumberField(raw, ['temperatureC', 'tempC']);
    if (temperatureRaw && temperatureC === undefined) {
      const pt = parseTemperatureString(temperatureRaw);
      if (pt.celsius !== undefined) {
        temperatureC = pt.celsius;
      }
      if (pt.warning) {
        warnings.push(`[${partCode}] ${pt.warning}`);
      }
    }

    let powerW = readNumberField(raw, ['powerW']);
    if (powerW === undefined) {
      const kw = readNumberField(raw, ['powerKw']);
      if (kw !== undefined) {
        powerW = roundTo(kw * 1000, 2);
      }
    }
    if (powerRaw && powerW === undefined) {
      const ppw = parsePowerString(powerRaw);
      if (ppw.watts !== undefined) {
        powerW = ppw.watts;
      }
      if (ppw.warning) {
        warnings.push(`[${partCode}] ${ppw.warning}`);
      }
    }

    const searchableText = [partCode, name, material ?? '', notes ?? '', voltageRaw ?? '', pressureRaw ?? '']
      .join(' ')
      .toLowerCase();

    const classified = classifyBomCategory(searchableText, pressureBar, voltageAcV, voltageDcV);

    const explicitCategory = readStringField(raw, ['category']) as BomCategory | undefined;
    const category: BomCategory = explicitCategory ?? classified.category;

    const hasMovingElement =
      readBooleanField(raw, ['hasMovingElement', 'moving']) ?? classified.hasMovingElement;
    const isRadioTransceiver =
      readBooleanField(raw, ['isRadioTransceiver', 'radio']) ?? classified.isRadioTransceiver;
    const foodContactSurface =
      readBooleanField(raw, ['foodContactSurface', 'foodContact']) ?? classified.foodContactSurface;
    const safetyComponent =
      readBooleanField(raw, ['safetyComponent', 'safety']) ?? classified.safetyComponent;

    if (voltageAcV !== undefined && voltageAcV > detectedMaxVoltageAcV) {
      detectedMaxVoltageAcV = voltageAcV;
    }
    if (voltageDcV !== undefined && voltageDcV > detectedMaxVoltageDcV) {
      detectedMaxVoltageDcV = voltageDcV;
    }
    if (pressureBar !== undefined && pressureBar > detectedMaxPressureBar) {
      detectedMaxPressureBar = pressureBar;
    }
    if (temperatureC !== undefined) {
      hasTempReading = true;
      if (temperatureC > detectedMaxTemperatureC) {
        detectedMaxTemperatureC = temperatureC;
      }
      if (temperatureC < detectedMinTemperatureC) {
        detectedMinTemperatureC = temperatureC;
      }
    }

    if (hasMovingElement) {
      detectedMovingParts = true;
    }
    if (isRadioTransceiver) {
      detectedRadioModule = true;
    }
    if (foodContactSurface) {
      detectedFoodContact = true;
    }
    if (safetyComponent) {
      safetySet.add(`${partCode} (${name})`);
    }
    for (const mat of extractFoodMaterials(searchableText, material)) {
      foodMaterialSet.add(mat);
    }

    rows.push({
      partCode,
      name,
      version,
      quantity,
      unit,
      material,
      voltageRaw,
      voltageAcV,
      voltageDcV,
      powerW,
      pressureRaw,
      pressureBar,
      temperatureRaw,
      temperatureC,
      frequencyHz,
      hasMovingElement,
      isRadioTransceiver,
      foodContactSurface,
      safetyComponent,
      category,
      notes
    });
  });

  return {
    totalItems: rows.length,
    rows,
    detectedMaxVoltageAcV: roundTo(detectedMaxVoltageAcV, 4),
    detectedMaxVoltageDcV: roundTo(detectedMaxVoltageDcV, 4),
    detectedMaxPressureBar: roundTo(detectedMaxPressureBar, 4),
    detectedMaxTemperatureC: hasTempReading ? roundTo(detectedMaxTemperatureC, 2) : 20,
    detectedMinTemperatureC: hasTempReading ? roundTo(detectedMinTemperatureC, 2) : 20,
    detectedMovingParts,
    detectedRadioModule,
    detectedFoodContact,
    detectedSafetyComponents: Array.from(safetySet).sort(),
    detectedFoodContactMaterials: Array.from(foodMaterialSet).sort(),
    warnings
  };
}

/**
 * Merges normalized BOM metrics into a ProductParameterVector without discarding
 * explicit engineering overrides that exceed detected BOM values.
 */
export function mergeBomIntoProductVector(
  vector: ProductParameterVector,
  report: NormalizedBomReport
): ProductParameterVector {
  const mergedFoodMaterials = Array.from(
    new Set([...vector.foodContactMaterials, ...report.detectedFoodContactMaterials])
  ).sort();

  const totalBomPowerKw = roundTo(
    report.rows.reduce((sum, r) => sum + ((r.powerW ?? 0) * r.quantity) / 1000, 0),
    3
  );

  const hasBomElectronics = report.rows.some(
    (r) =>
      r.category === 'control_electronics' ||
      r.category === 'electrical_supply' ||
      r.category === 'radio_wireless' ||
      (r.voltageDcV ?? 0) > 0
  );

  const hasBomSoftware = report.rows.some(
    (r) =>
      r.category === 'software_firmware' ||
      r.category === 'radio_wireless' ||
      r.category === 'control_electronics'
  );

  let nextProcessTempC = vector.processTempC;
  if (report.rows.some((r) => r.temperatureC !== undefined)) {
    if (report.detectedMaxTemperatureC > nextProcessTempC) {
      nextProcessTempC = report.detectedMaxTemperatureC;
    } else if (report.detectedMinTemperatureC < nextProcessTempC && report.detectedMinTemperatureC < 0) {
      nextProcessTempC = report.detectedMinTemperatureC;
    }
  }

  const nextFoodContact = vector.foodContact || report.detectedFoodContact;

  return {
    ...vector,
    hasMovingParts: vector.hasMovingParts || report.detectedMovingParts,
    voltageAc: Math.max(vector.voltageAc, report.detectedMaxVoltageAcV),
    voltageDc: Math.max(vector.voltageDc, report.detectedMaxVoltageDcV),
    powerKw: Math.max(vector.powerKw, totalBomPowerKw),
    hasElectronicControl: vector.hasElectronicControl || hasBomElectronics,
    hasRadioModule: vector.hasRadioModule || report.detectedRadioModule,
    hasSoftwareOrFirmware: vector.hasSoftwareOrFirmware || hasBomSoftware,
    maxPressureBar: Math.max(vector.maxPressureBar, report.detectedMaxPressureBar),
    foodContact: nextFoodContact,
    foodContactMaterials: mergedFoodMaterials,
    processTempC: nextProcessTempC,
    hygieneZone:
      vector.hygieneZone === 'non_food_zone' && nextFoodContact ? 'food_zone' : vector.hygieneZone,
    bomRows: report.rows.length > 0 ? report.rows : vector.bomRows
  };
}
