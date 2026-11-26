import type { AstExpr, AstField, ProductParameterVector } from './schemas.js';

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

const SHA256_INIT = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

/**
 * Pure isomorphic TypeScript FIPS 180-4 SHA-256 implementation.
 * Runs synchronously without Node built-ins across Node, Vitest, Vite browsers, and Web Workers.
 */
export function sha256Hex(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const msgLen = bytes.length;
  const bitLen = msgLen * 8;

  // Padded length must be a multiple of 64 bytes with room for 0x80 + 8-byte bit length
  const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[msgLen] = 0x80;

  const view = new DataView(padded.buffer);
  const bitLenHi = Math.floor(bitLen / 0x100000000);
  const bitLenLo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  const hash = new Uint32Array(SHA256_INIT);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = hash[0];
    let b = hash[1];
    let c = hash[2];
    let d = hash[3];
    let e = hash[4];
    let f = hash[5];
    let g = hash[6];
    let h = hash[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }

  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += hash[i].toString(16).padStart(8, '0');
  }
  return hex;
}

function serializeCanonical(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    // Normalize -0 to 0 for RFC 8785 / JCS canonical number representation
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'bigint') {
    return JSON.stringify(value.toString());
  }
  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => (item === undefined ? 'null' : serializeCanonical(item)));
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const toJson = (record as { toJSON?: () => unknown }).toJSON;
    if (typeof toJson === 'function') {
      return serializeCanonical(toJson.call(record));
    }
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined && typeof record[k] !== 'function' && typeof record[k] !== 'symbol')
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    const parts: string[] = [];
    for (const key of keys) {
      parts.push(`${JSON.stringify(key)}:${serializeCanonical(record[key])}`);
    }
    return `{${parts.join(',')}}`;
  }
  return 'null';
}

/**
 * Produces deterministic canonical JSON with recursively sorted object keys,
 * preserved array order, and deterministic float representation.
 */
export function canonicalJson(value: unknown): string {
  return serializeCanonical(value);
}

/**
 * Computes the deterministic SHA-256 digest of any value serialized via canonicalJson.
 */
export function canonicalSha256(value: unknown): string {
  return sha256Hex(canonicalJson(value));
}

function resolveAstField(field: AstField, vector: ProductParameterVector): string | number | boolean {
  switch (field) {
    case 'pedProductBarL':
      return vector.maxPressureBar * vector.vesselVolumeL;
    case 'hasMovingParts':
      return vector.hasMovingParts;
    case 'isHighRiskAnnexI':
      return vector.isHighRiskAnnexI;
    case 'isPartlyCompletedMachinery':
      return vector.isPartlyCompletedMachinery;
    case 'voltageAc':
      return vector.voltageAc;
    case 'voltageDc':
      return vector.voltageDc;
    case 'powerKw':
      return vector.powerKw;
    case 'hasElectronicControl':
      return vector.hasElectronicControl;
    case 'hasRadioModule':
      return vector.hasRadioModule;
    case 'hasSoftwareOrFirmware':
      return vector.hasSoftwareOrFirmware;
    case 'hasAdaptiveAI':
      return Boolean(vector.hasAdaptiveAI);
    case 'isLargeScaleStationaryIndustrialTool':
      return vector.isLargeScaleStationaryIndustrialTool;
    case 'maxPressureBar':
      return vector.maxPressureBar;
    case 'vesselVolumeL':
      return vector.vesselVolumeL;
    case 'fluidGroup':
      return vector.fluidGroup;
    case 'atexZone':
      return vector.atexZone;
    case 'foodContact':
      return vector.foodContact;
    case 'isFoodProcessFacility':
      return vector.isFoodProcessFacility;
    case 'processTempC':
      return vector.processTempC;
    case 'isoScope':
      return vector.isoScope;
    case 'marketDate':
      return vector.marketDate;
    case 'machineSubCategory':
      return vector.machineSubCategory ?? vector.machineSubType ?? 'general';
    case 'machineSubType':
      return vector.machineSubType ?? vector.machineSubCategory ?? 'general';
    case 'iso14001Scope':
      return Boolean(vector.iso14001Scope);
    case 'iso45001Scope':
      return Boolean(vector.iso45001Scope);
    case 'iso27001Scope':
      return Boolean(vector.iso27001Scope);
    case 'iso13485Scope':
      return Boolean(vector.iso13485Scope);
    case 'iso50001Scope':
      return Boolean(vector.iso50001Scope);
    case 'isConstructionProduct':
      return Boolean(vector.isConstructionProduct);
    case 'isMedicalDevice':
      return Boolean(vector.isMedicalDevice);
    case 'isPpeProduct':
      return Boolean(vector.isPpeProduct);
    case 'isToyProduct':
      return Boolean(vector.isToyProduct);
    case 'fssc22000Scope':
      return Boolean(vector.fssc22000Scope);
    case 'brcgsScope':
      return Boolean(vector.brcgsScope);
    case 'ifsFoodScope':
      return Boolean(vector.ifsFoodScope);
    case 'sqfGlobalGapScope':
      return Boolean(vector.sqfGlobalGapScope);
    case 'halalKosherScope':
      return Boolean(vector.halalKosherScope);
    case 'automotiveIatfScope':
      return Boolean(vector.automotiveIatfScope);
    case 'aerospaceAs9100Scope':
      return Boolean(vector.aerospaceAs9100Scope);
    case 'chemicalReachKkdiskScope':
      return Boolean(vector.chemicalReachKkdiskScope);
    case 'usFda21CfrScope':
      return Boolean(vector.usFda21CfrScope);
    case 'ukcaMarketScope':
      return Boolean(vector.ukcaMarketScope);
  }
}

/**
 * Deterministically evaluates a rule predicate AST against a ProductParameterVector.
 */
export function evaluateAst(expr: AstExpr, vector: ProductParameterVector): boolean {
  switch (expr.op) {
    case 'eq':
      return resolveAstField(expr.field, vector) === expr.value;
    case 'neq':
      return resolveAstField(expr.field, vector) !== expr.value;
    case 'gte': {
      const actual = resolveAstField(expr.field, vector);
      if (typeof actual === 'number' && typeof expr.value === 'number') {
        return actual >= expr.value;
      }
      if (typeof actual === 'string' && typeof expr.value === 'string') {
        return actual >= expr.value;
      }
      return false;
    }
    case 'gt': {
      const actual = resolveAstField(expr.field, vector);
      if (typeof actual === 'number' && typeof expr.value === 'number') {
        return actual > expr.value;
      }
      if (typeof actual === 'string' && typeof expr.value === 'string') {
        return actual > expr.value;
      }
      return false;
    }
    case 'lte': {
      const actual = resolveAstField(expr.field, vector);
      if (typeof actual === 'number' && typeof expr.value === 'number') {
        return actual <= expr.value;
      }
      if (typeof actual === 'string' && typeof expr.value === 'string') {
        return actual <= expr.value;
      }
      return false;
    }
    case 'lt': {
      const actual = resolveAstField(expr.field, vector);
      if (typeof actual === 'number' && typeof expr.value === 'number') {
        return actual < expr.value;
      }
      if (typeof actual === 'string' && typeof expr.value === 'string') {
        return actual < expr.value;
      }
      return false;
    }
    case 'and':
      return expr.args.every((arg) => evaluateAst(arg, vector));
    case 'or':
      return expr.args.some((arg) => evaluateAst(arg, vector));
    case 'not':
      return !evaluateAst(expr.arg, vector);
  }
}
