import { createHash } from 'node:crypto';
import type { BomRow, DagCompilationResult, ProductParameterVector } from '@isohaccp/compiler-core';

const CRA_RELEVANT_CATEGORIES = new Set<BomRow['category']>([
  'control_electronics',
  'electrical_supply',
  'radio_wireless',
  'safety_interlock',
  'software_firmware'
]);

interface CycloneDxProperty {
  name: string;
  value: string;
}

interface CycloneDxComponent {
  type: 'device' | 'firmware' | 'application' | 'library';
  'bom-ref': string;
  name: string;
  version?: string;
  description?: string;
  purl?: string;
  properties: CycloneDxProperty[];
}

export interface CycloneDxSbomResult {
  json: string;
  sha256: string;
  componentCount: number;
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function toDeterministicUuid(sha256Hex: string): string {
  const hex = sha256Hex.toLowerCase().replace(/[^a-f0-9]/g, '').padEnd(32, '0').slice(0, 32);
  const part1 = hex.slice(0, 8);
  const part2 = hex.slice(8, 12);
  const part3 = `4${hex.slice(13, 16)}`;
  const variantNibble = ['8', '9', 'a', 'b'][Number.parseInt(hex[16] || '0', 16) % 4];
  const part4 = `${variantNibble}${hex.slice(17, 20)}`;
  const part5 = hex.slice(20, 32);
  return `${part1}-${part2}-${part3}-${part4}-${part5}`;
}

function slugifyPurlName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'component';
}

function isCraRelevantBomRow(row: BomRow): boolean {
  return (
    CRA_RELEVANT_CATEGORIES.has(row.category) ||
    row.isRadioTransceiver === true ||
    row.safetyComponent === true
  );
}

function mapBomRowToComponent(row: BomRow, index: number): CycloneDxComponent {
  const type: CycloneDxComponent['type'] =
    row.category === 'software_firmware' ? 'firmware' : 'device';

  const declaredVersion = row.version?.trim();
  const properties: CycloneDxProperty[] = [
    { name: 'isohaccp:bomCategory', value: row.category },
    { name: 'isohaccp:partCode', value: row.partCode },
    { name: 'isohaccp:quantity', value: `${row.quantity} ${row.unit}` },
    {
      name: 'isohaccp:versionStatus',
      value: declaredVersion ? 'declared_in_bom' : 'VERSION_VERIFICATION_REQUIRED'
    }
  ];

  if (row.material) {
    properties.push({ name: 'isohaccp:material', value: row.material });
  }
  if (row.voltageAcV !== undefined) {
    properties.push({ name: 'isohaccp:voltageAcV', value: String(row.voltageAcV) });
  }
  if (row.voltageDcV !== undefined) {
    properties.push({ name: 'isohaccp:voltageDcV', value: String(row.voltageDcV) });
  }
  if (row.frequencyHz !== undefined) {
    properties.push({ name: 'isohaccp:frequencyHz', value: String(row.frequencyHz) });
  }
  if (row.isRadioTransceiver !== undefined) {
    properties.push({ name: 'isohaccp:isRadioTransceiver', value: String(row.isRadioTransceiver) });
  }
  if (row.safetyComponent !== undefined) {
    properties.push({ name: 'isohaccp:safetyComponent', value: String(row.safetyComponent) });
  }

  const slug = slugifyPurlName(row.partCode);
  return {
    type,
    'bom-ref': `bom:${row.partCode}:${index + 1}`,
    name: row.name,
    ...(declaredVersion ? { version: declaredVersion } : {}),
    purl: declaredVersion ? `pkg:generic/${slug}@${encodeURIComponent(declaredVersion)}` : `pkg:generic/${slug}`,
    properties
  };
}

function buildBaselineComponents(vector: ProductParameterVector): CycloneDxComponent[] {
  const components: CycloneDxComponent[] = [];
  const modelSlug = slugifyPurlName(vector.modelCode);

  if (vector.hasElectronicControl) {
    components.push({
      type: 'device',
      'bom-ref': 'baseline:electronic-control',
      name: `${vector.modelCode} Electronic Control Unit`,
      version: vector.modelCode,
      description: 'Baseline industrial electronic control assembly derived from ProductParameterVector.',
      purl: `pkg:generic/${modelSlug}-ecu`,
      properties: [
        { name: 'isohaccp:bomCategory', value: 'control_electronics' },
        { name: 'isohaccp:versionStatus', value: 'derived_from_model_code' },
        { name: 'isohaccp:voltageAcV', value: String(vector.voltageAc) },
        { name: 'isohaccp:voltageDcV', value: String(vector.voltageDc) },
        { name: 'isohaccp:ipRating', value: vector.ipRating }
      ]
    });
  }

  if (vector.hasRadioModule) {
    const protocols = [...vector.radioProtocols]
      .map((p) => p.trim())
      .filter((p) => p.length > 0)
      .sort(compareAscii);

    if (protocols.length > 0) {
      protocols.forEach((protocol, idx) => {
        components.push({
          type: 'device',
          'bom-ref': `baseline:radio:${slugifyPurlName(protocol)}:${idx + 1}`,
          name: `Radio Transceiver Module (${protocol})`,
          description: `Wireless communication subsystem supporting ${protocol} under RED 2014/53/EU & CRA 2024/2847.`,
          purl: `pkg:generic/${modelSlug}-radio-${slugifyPurlName(protocol)}`,
          properties: [
            { name: 'isohaccp:bomCategory', value: 'radio_wireless' },
            { name: 'isohaccp:versionStatus', value: 'VERSION_VERIFICATION_REQUIRED' },
            { name: 'isohaccp:radioProtocol', value: protocol },
            { name: 'isohaccp:isRadioTransceiver', value: 'true' }
          ]
        });
      });
    } else {
      components.push({
        type: 'device',
        'bom-ref': 'baseline:radio-module',
        name: `${vector.modelCode} Integrated Radio Module`,
        description: 'Integrated radio transceiver module declared in ProductParameterVector.',
        purl: `pkg:generic/${modelSlug}-radio`,
        properties: [
          { name: 'isohaccp:bomCategory', value: 'radio_wireless' },
          { name: 'isohaccp:versionStatus', value: 'VERSION_VERIFICATION_REQUIRED' },
          { name: 'isohaccp:isRadioTransceiver', value: 'true' }
        ]
      });
    }
  }

  if (vector.hasSoftwareOrFirmware) {
    components.push({
      type: 'firmware',
      'bom-ref': 'baseline:embedded-firmware',
      name: `${vector.modelCode} Embedded Control Firmware`,
      description: 'Embedded machine/control firmware subject to Cyber Resilience Act (EU) 2024/2847 Annex I & VII.',
      purl: `pkg:generic/${modelSlug}-firmware`,
      properties: [
        { name: 'isohaccp:bomCategory', value: 'software_firmware' },
        { name: 'isohaccp:versionStatus', value: 'VERSION_VERIFICATION_REQUIRED' },
        { name: 'isohaccp:craScope', value: 'EU Regulation 2024/2847 Annex I & VII' }
      ]
    });
  }

  return components;
}

/**
 * Deterministically generates a genuine CycloneDX v1.5 Software/Hardware Bill of Materials
 * aligned with EU Cyber Resilience Act (Regulation (EU) 2024/2847 Annex I & VII).
 */
export function generateCycloneDxSbom(
  vector: ProductParameterVector,
  dag: DagCompilationResult,
  compiledAtUtc: string
): CycloneDxSbomResult {
  const serialUuid = toDeterministicUuid(dag.inputSha256);

  const craBomComponents = vector.bomRows
    .filter(isCraRelevantBomRow)
    .sort((a, b) => compareAscii(a.partCode, b.partCode) || compareAscii(a.name, b.name))
    .map(mapBomRowToComponent);

  const components: CycloneDxComponent[] =
    craBomComponents.length > 0 ? craBomComponents : buildBaselineComponents(vector);

  const craProperties: CycloneDxProperty[] = [
    {
      name: 'cra:compliance:regulation',
      value: 'EU Regulation 2024/2847 Annex I & VII'
    },
    {
      name: 'cra:compliance:sbomFormat',
      value: 'CycloneDX v1.5'
    },
    {
      name: 'cra:compliance:vulnerabilityDisclosureContact',
      value: `${vector.manufacturerName} (VKN ${vector.manufacturerVkn}) — ${vector.manufacturerAddress}`
    },
    {
      name: 'cra:compliance:inputSha256',
      value: dag.inputSha256
    },
    {
      name: 'cra:compliance:rulePackSha256',
      value: dag.rulePackSha256
    }
  ];

  const bomDocument = {
    $schema: 'http://cyclonedx.org/schema/bom-1.5.schema.json',
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    serialNumber: `urn:uuid:${serialUuid}`,
    version: 1,
    metadata: {
      timestamp: compiledAtUtc,
      tools: {
        components: [
          {
            type: 'application',
            name: 'ISOHACCP Deterministic Compliance Compiler',
            version: dag.rulePackVersion,
            supplier: {
              name: 'ISOHACCP'
            }
          }
        ]
      },
      manufacture: {
        name: vector.manufacturerName
      },
      component: {
        type: 'device',
        'bom-ref': `product:${vector.modelCode}`,
        name: vector.productName,
        version: vector.modelCode,
        publisher: vector.manufacturerName,
        supplier: {
          name: vector.manufacturerName
        },
        properties: [
          { name: 'isohaccp:modelCode', value: vector.modelCode },
          { name: 'isohaccp:manufacturerName', value: vector.manufacturerName },
          { name: 'isohaccp:manufacturerVkn', value: vector.manufacturerVkn },
          { name: 'isohaccp:inputSha256', value: dag.inputSha256 }
        ]
      },
      properties: craProperties
    },
    components,
    properties: craProperties
  };

  const json = JSON.stringify(bomDocument, null, 2);
  const sha256 = createHash('sha256').update(json, 'utf8').digest('hex');

  return {
    json,
    sha256,
    componentCount: components.length
  };
}
