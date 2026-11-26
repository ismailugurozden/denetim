import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  resolveCTypeLibraryKey,
  C_TYPE_STANDARD_LABELS,
  type CTypeLibraryKey,
  type DagCompilationResult,
  type DirectiveDecision,
  type EvidenceLock,
  type Iso12100HazardRow,
  type ProductParameterVector
} from '@isohaccp/compiler-core';
import {
  Box,
  Camera,
  Download,
  Flame,
  Layers,
  Lock,
  Radio,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap
} from 'lucide-react';
import {
  buildCTypeAssemblies,
  createTaggedMaterial,
  registerMesh,
  tagGroupHierarchy,
  type StudioMaterialProps
} from './cad/cTypeBuilders';

export type SubsystemId =
  | 'chassis'
  | 'vessel'
  | 'drive'
  | 'control'
  | 'radio'
  | 'thermal'
  | 'safety_zone';

export type CadViewMode = 'studio' | 'blueprint' | 'hygiene' | 'risk';
export type CameraPreset = 'isometric' | 'front' | 'top';
export type HygieneZoneTag = 'food_zone' | 'splash_zone' | 'non_food_zone';
export type RiskGrade = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface MachineDigitalTwin3DProps {
  vector: ProductParameterVector;
  dag: DagCompilationResult;
  theme: 'dark' | 'light';
  onSelectSubsystem?: (subsystemId: string) => void;
}

interface DynamicRigRefs {
  prvAssembly: THREE.Group;
  impellerShaftGroup: THREE.Group;
  guardCageGroup: THREE.Group;
  cTypeGroups: Record<CTypeLibraryKey, THREE.Group>;
  rfRings: THREE.Mesh[];
  thermalMeshes: THREE.Mesh[];
  atexDome: THREE.Mesh;
  atexDomeWire: THREE.LineSegments;
  perimeterSegments: THREE.Mesh[];
  andonRed: THREE.Mesh;
  andonAmber: THREE.Mesh;
  andonGreen: THREE.Mesh;
  hmiScreen: THREE.Mesh;
  hmiTexture: THREE.CanvasTexture;
}

interface SubsystemMetadata {
  id: SubsystemId;
  titleTr: string;
  titleEn: string;
  materialSpec: string;
  hygieneZone: HygieneZoneTag;
  riskLevel: RiskGrade;
  directives: DirectiveDecision[];
  standards: string[];
  matchingLocks: EvidenceLock[];
  lockedCount: number;
}

interface FallbackHitBox {
  id: SubsystemId;
  cx: number;
  cy: number;
  r: number;
}

const CAMERA_TARGET = new THREE.Vector3(0, 1.18, 0);

const CAMERA_PRESET_POSITIONS: Record<CameraPreset, THREE.Vector3> = {
  isometric: new THREE.Vector3(4.35, 3.15, 4.65),
  front: new THREE.Vector3(0, 1.38, 5.75),
  top: new THREE.Vector3(0, 6.45, 0.04)
};

const EXPLODE_VECTORS: Record<SubsystemId, THREE.Vector3> = {
  vessel: new THREE.Vector3(0, 0, 0),
  drive: new THREE.Vector3(0, 1.25, 0),
  control: new THREE.Vector3(-1.15, 0, 0),
  thermal: new THREE.Vector3(1.15, 0, 0),
  radio: new THREE.Vector3(0, 0.9, 0.85),
  chassis: new THREE.Vector3(0, -0.82, 0),
  safety_zone: new THREE.Vector3(0, 0, 0)
};

const RISK_COLORS: Record<RiskGrade, number> = {
  CRITICAL: 0xdc2626,
  HIGH: 0xef4444,
  MEDIUM: 0xf59e0b,
  LOW: 0x10b981
};

const HYGIENE_COLORS: Record<HygieneZoneTag, number> = {
  food_zone: 0x10b981,
  splash_zone: 0xf59e0b,
  non_food_zone: 0x64748b
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const SUBSYSTEM_ORDER: SubsystemId[] = [
  'vessel',
  'drive',
  'control',
  'thermal',
  'radio',
  'chassis',
  'safety_zone'
];

const RISK_RANK: Record<RiskGrade, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4
};

function maxRisk(a: RiskGrade, b: RiskGrade): RiskGrade {
  return RISK_RANK[a] >= RISK_RANK[b] ? a : b;
}

function getSubsystemRiskLevel(
  id: SubsystemId,
  vector: ProductParameterVector,
  dag: DagCompilationResult
): RiskGrade {
  const keywordMap: Record<SubsystemId, RegExp> = {
    drive: /mov|mech|rotat|impeller|guard|14120|13849|drive|hareket|ezilme/i,
    vessel: /press|vessel|ped|4126|2014\/68|basınç|kazan/i,
    thermal: /therm|temp|burn|heat|hot|cold|sıcak|yanık|pastör|haccp/i,
    control: /electr|shock|60204|lvd|13850|e-stop|emc|elektrik/i,
    radio: /radio|rf|red|cyber|2014\/53|cra|wireless|telsiz/i,
    safety_zone: /atex|explos|13857|zone|patlama/i,
    chassis: /ergon|struct|slip|trip|stab|şasi|devrilme/i
  };

  let level: RiskGrade = 'LOW';
  const pattern = keywordMap[id];
  for (const row of dag.iso12100Matrix as Iso12100HazardRow[]) {
    const haystack = `${row.source} ${row.hazardGroupEn} ${row.hazardGroupTr} ${row.normativeRef}`;
    if (pattern.test(haystack)) {
      level = maxRisk(level, row.initialRiskLevel);
    }
  }

  // Deterministic physical threshold augmentation
  if (id === 'drive' && vector.hasMovingParts) {
    level = maxRisk(level, vector.isHighRiskAnnexI ? 'CRITICAL' : 'HIGH');
  } else if (id === 'vessel') {
    if (dag.pedClassification.notifiedBodyRequired || vector.maxPressureBar >= 4) {
      level = maxRisk(level, 'CRITICAL');
    } else if (vector.maxPressureBar > 0.5) {
      level = maxRisk(level, 'HIGH');
    }
  } else if (id === 'thermal') {
    if (vector.processTempC >= 85 || vector.processTempC <= -10) {
      level = maxRisk(level, 'HIGH');
    } else if (vector.processTempC >= 65 || vector.processTempC < 5) {
      level = maxRisk(level, 'MEDIUM');
    }
  } else if (id === 'control') {
    if (vector.voltageAc >= 230) {
      level = maxRisk(level, 'HIGH');
    } else if (vector.voltageAc > 0 || vector.hasElectronicControl) {
      level = maxRisk(level, 'MEDIUM');
    }
  } else if (id === 'safety_zone') {
    if (vector.atexZone !== 'none') {
      level = maxRisk(level, 'CRITICAL');
    } else if (vector.hasMovingParts) {
      level = maxRisk(level, 'MEDIUM');
    }
  } else if (id === 'radio' && vector.hasRadioModule) {
    level = maxRisk(level, 'MEDIUM');
  }

  return level;
}

function getSubsystemMetadata(
  id: SubsystemId,
  vector: ProductParameterVector,
  dag: DagCompilationResult
): SubsystemMetadata {
  const activeDirectives = dag.docDirectives.filter((d) => d.status === 'active_in_doc');

  const specs: Record<
    SubsystemId,
    {
      titleTr: string;
      titleEn: string;
      materialSpec: string;
      hygieneZone: HygieneZoneTag;
      dirRegex: RegExp;
      stdRegex: RegExp;
      coreStandards: string[];
      lockRegex: RegExp;
    }
  > = {
    chassis: {
      titleTr: 'Yapısal I-Profil Şasi & Terazi Ayakları',
      titleEn: 'Structural I-Beam Skid & Leveling Feet',
      materialSpec: 'AISI 304 / Powder-Coated Frame',
      hygieneZone: 'non_food_zone',
      dirRegex: /2023\/1230|2006\/42/i,
      stdRegex: /12100|1672|14159/i,
      coreStandards: ['EN ISO 12100', 'EN 1672-2'],
      lockRegex: /12100|mach|struct|frame/i
    },
    vessel: {
      titleTr: 'Cidarlı Basınçlı Proses Kazanı & PRV',
      titleEn: 'Jacketed AISI 316L Vessel & EN ISO 4126-1 PRV',
      materialSpec: `AISI 316L • ${vector.vesselVolumeL} L • ${vector.maxPressureBar.toFixed(1)} bar`,
      hygieneZone: vector.foodContact ? 'food_zone' : 'splash_zone',
      dirRegex: /2014\/68|1935\/2004|2023\/2006|2023\/1230/i,
      stdRegex: /4126|13445|1672|1935|ped|haccp/i,
      coreStandards: ['EN ISO 4126-1', 'EN 13445', 'EN 1672-2'],
      lockRegex: /ped|4126|2014\/68|1935|food|vessel|haccp/i
    },
    drive: {
      titleTr: '3-Faz Servo Tahrik, Redüktör & Koruma Kafesi',
      titleEn: 'Top Servo Motor, Impeller & EN ISO 14120 Guard',
      materialSpec: `${vector.powerKw.toFixed(1)} kW • ${vector.hasMovingParts ? 'Active Agitator' : 'Static'}`,
      hygieneZone: 'splash_zone',
      dirRegex: /2023\/1230|2006\/42|2014\/35|2014\/30/i,
      stdRegex: /14120|13849|14119|12100|60034/i,
      coreStandards: ['EN ISO 14120', 'EN ISO 13849-1', 'EN ISO 14119'],
      lockRegex: /14120|13849|mov|mach|guard|interlock/i
    },
    control: {
      titleTr: 'EN 60204-1 IP65 Kontrol Panosu & Acil Durdurma',
      titleEn: 'IP65 Control Cabinet, LOTO, HMI & EN ISO 13850 E-Stop',
      materialSpec: `${vector.ipRating} Stainless • PLr ${dag.iso13849.requiredPlr.toUpperCase()} (Cat ${dag.iso13849.recommendedCategory})`,
      hygieneZone: 'splash_zone',
      dirRegex: /2023\/1230|2014\/35|2014\/30|2011\/65|2024\/2847/i,
      stdRegex: /60204|13850|13849|61000|60529/i,
      coreStandards: ['EN 60204-1', 'EN ISO 13850', 'EN ISO 13849-1'],
      lockRegex: /60204|13850|lvd|emc|electr|pl|rohs|2014\/35|2014\/30/i
    },
    radio: {
      titleTr: 'Kablosuz IoT Telemetri & RF Ağ Geçidi',
      titleEn: 'Wireless Telemetry Gateway & RF Mast',
      materialSpec: vector.hasRadioModule
        ? vector.radioProtocols.join(' / ') || 'Wi-Fi / BLE 5.0'
        : 'Module Disabled',
      hygieneZone: 'non_food_zone',
      dirRegex: /2014\/53|2024\/2847|2014\/30/i,
      stdRegex: /300 328|301 489|62368|18031|red|cra/i,
      coreStandards: ['ETSI EN 300 328', 'ETSI EN 301 489', 'EN 18031'],
      lockRegex: /red|2014\/53|300|301|radio|cyber|cra|2024\/2847/i
    },
    thermal: {
      titleTr: 'Gövde-Boru Eşanjör & Hijyenik Vana Manifoldu',
      titleEn: 'Shell-and-Tube Heat Exchanger & Sanitary Manifold',
      materialSpec: `AISI 316L / PTFE • ${vector.processTempC} °C`,
      hygieneZone: vector.foodContact ? 'food_zone' : 'splash_zone',
      dirRegex: /2014\/68|1935\/2004|2023\/1230/i,
      stdRegex: /1672|13445|4126|22000|haccp/i,
      coreStandards: ['EN 1672-2', 'EN 13445', 'ISO 22000 / HACCP'],
      lockRegex: /haccp|temp|therm|1935|1672|ped|2014\/68/i
    },
    safety_zone: {
      titleTr: 'EN ISO 13857 Güvenlik Zonu & ATEX Kubbesi',
      titleEn: 'Safety Perimeter Ring & ATEX Hazard Dome',
      materialSpec:
        vector.atexZone === 'none'
          ? 'EN ISO 13857 Safe Distance Perimeter'
          : `ATEX ${vector.atexZone.toUpperCase()} Explosive Atmosphere`,
      hygieneZone: 'non_food_zone',
      dirRegex: /2014\/34|2023\/1230|2006\/42/i,
      stdRegex: /13857|60079|80079|1127/i,
      coreStandards:
        vector.atexZone !== 'none'
          ? ['EN ISO 13857', 'EN IEC 60079-0', 'EN ISO 80079-36']
          : ['EN ISO 13857', 'EN ISO 12100'],
      lockRegex: /atex|2014\/34|60079|80079|13857|zone/i
    }
  };

  const cfg = specs[id];
  const matchedDirectives = activeDirectives.filter((d) =>
    cfg.dirRegex.test(`${d.code} ${d.nameEn} ${d.legalBasis}`)
  );
  const directives = matchedDirectives.length > 0 ? matchedDirectives : activeDirectives.slice(0, 2);

  const matchedStds = dag.technicalFileStandards.filter((s) => cfg.stdRegex.test(s));
  const combinedStandards = Array.from(new Set([...cfg.coreStandards, ...matchedStds])).slice(0, 5);

  const matchingLocks = dag.evidenceLocks.filter((l) =>
    cfg.lockRegex.test(`${l.normativeCode} ${l.clauseCode} ${l.ruleId} ${l.promptEn}`)
  );
  const lockedCount = matchingLocks.filter((l) => l.status === 'locked').length;

  return {
    id,
    titleTr: cfg.titleTr,
    titleEn: cfg.titleEn,
    materialSpec: cfg.materialSpec,
    hygieneZone: cfg.hygieneZone,
    riskLevel: getSubsystemRiskLevel(id, vector, dag),
    directives,
    standards: combinedStandards,
    matchingLocks,
    lockedCount
  };
}

function getThermalTint(processTempC: number): { color: number; emissive: number; emissiveIntensity: number } {
  if (processTempC < 5) {
    return { color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 0.42 };
  }
  if (processTempC >= 65) {
    const heatFactor = Math.min(1, (processTempC - 65) / 85);
    const color = heatFactor > 0.5 ? 0xf87171 : 0xfb923c;
    const emissive = heatFactor > 0.5 ? 0xdc2626 : 0xea580c;
    return { color, emissive, emissiveIntensity: 0.28 + heatFactor * 0.42 };
  }
  return { color: 0xbac4cf, emissive: 0x000000, emissiveIntensity: 0 };
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, '#cbd5e1');
    grad.addColorStop(0.5, '#64748b');
    grad.addColorStop(0.65, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Bright softbox strips for crisp stainless-steel specular highlights
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillRect(40, 24, 150, 32);
    ctx.fillRect(300, 36, 170, 28);
    ctx.fillStyle = 'rgba(147,197,253,0.65)';
    ctx.fillRect(180, 74, 110, 22);

    const eqTex = new THREE.CanvasTexture(canvas);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.colorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmrem.dispose();
    return rt;
  } catch {
    return null;
  }
}

function createHmiScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#071a3d';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 148);
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(12, 12, 232, 26);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('HMI • EN 60204-1 PLC', 20, 30);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('SYSTEM RUN', 20, 68);
    ctx.fillStyle = '#34d399';
    ctx.font = '13px monospace';
    ctx.fillText('TEMP / BAR / INTERLOCK OK', 20, 96);
    // Waveform bar
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 20; x <= 236; x += 12) {
      const y = 128 + Math.sin(x * 0.08) * 10;
      if (x === 20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildChassisSubsystem(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'chassis';

  const frameColor = 0x334155;
  const stainlessColor = 0xcbd5e1;

  // Main longitudinal & transverse I-beams
  const makeIBeam = (length: number, axis: 'x' | 'z', x: number, y: number, z: number) => {
    const beam = new THREE.Group();
    const webGeo =
      axis === 'x'
        ? new THREE.BoxGeometry(length, 0.14, 0.03)
        : new THREE.BoxGeometry(0.03, 0.14, length);
    const flangeGeo =
      axis === 'x'
        ? new THREE.BoxGeometry(length, 0.024, 0.13)
        : new THREE.BoxGeometry(0.13, 0.024, length);

    const web = registerMesh(
      new THREE.Mesh(webGeo, createTaggedMaterial({ color: frameColor, metalness: 0.65, roughness: 0.42 })),
      'chassis',
      'non_food_zone'
    );
    const topFlange = registerMesh(
      new THREE.Mesh(flangeGeo, createTaggedMaterial({ color: frameColor, metalness: 0.65, roughness: 0.42 })),
      'chassis',
      'non_food_zone'
    );
    topFlange.position.y = 0.072;
    const botFlange = registerMesh(
      new THREE.Mesh(flangeGeo, createTaggedMaterial({ color: frameColor, metalness: 0.65, roughness: 0.42 })),
      'chassis',
      'non_food_zone'
    );
    botFlange.position.y = -0.072;

    beam.add(web, topFlange, botFlange);
    beam.position.set(x, y, z);
    return beam;
  };

  group.add(makeIBeam(3.45, 'x', 0, 0.28, -0.95));
  group.add(makeIBeam(3.45, 'x', 0, 0.28, 0.95));
  group.add(makeIBeam(2.05, 'z', -1.55, 0.28, 0));
  group.add(makeIBeam(2.05, 'z', 0, 0.28, 0));
  group.add(makeIBeam(2.05, 'z', 1.55, 0.28, 0));

  // Central stainless vessel cradle saddle plate
  const saddlePlate = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.92, 0.05, 32),
      createTaggedMaterial({ color: stainlessColor, metalness: 0.85, roughness: 0.26 })
    ),
    'chassis',
    'non_food_zone'
  );
  saddlePlate.position.set(0, 0.39, 0);
  group.add(saddlePlate);

  // 4 Vessel Support Legs connecting skid to vessel lower collar
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.065, 0.36, 16),
        createTaggedMaterial({ color: stainlessColor, metalness: 0.88, roughness: 0.22 })
      ),
      'chassis',
      'non_food_zone'
    );
    leg.position.set(Math.cos(angle) * 0.72, 0.56, Math.sin(angle) * 0.72);
    group.add(leg);
  }

  // 4 Adjustable Leveling Feet
  const footCoords: [number, number][] = [
    [-1.58, -0.95],
    [1.58, -0.95],
    [-1.58, 0.95],
    [1.58, 0.95]
  ];
  for (const [fx, fz] of footCoords) {
    const spindle = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.18, 12),
        createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
      ),
      'chassis',
      'non_food_zone'
    );
    spindle.position.set(fx, 0.12, fz);

    const jamNut = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.058, 0.058, 0.03, 6),
        createTaggedMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 })
      ),
      'chassis',
      'non_food_zone'
    );
    jamNut.position.set(fx, 0.16, fz);

    const pad = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.115, 0.04, 20),
        createTaggedMaterial({ color: 0x1e293b, metalness: 0.2, roughness: 0.85 })
      ),
      'chassis',
      'non_food_zone'
    );
    pad.position.set(fx, 0.02, fz);

    group.add(spindle, jamNut, pad);
  }

  tagGroupHierarchy(group, 'chassis');
  return group;
}

function buildVesselSubsystem(): { group: THREE.Group; prvAssembly: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'vessel';

  const steelColor = 0xd6dee6;
  const jacketColor = 0xb8c4d0;

  // Main AISI 316L cylindrical pressure vessel shell
  const shell = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.78, 1.38, 40, 1, false),
      createTaggedMaterial({ color: steelColor, metalness: 0.88, roughness: 0.22 })
    ),
    'vessel',
    'food_zone'
  );
  shell.position.y = 1.48;
  group.add(shell);

  // Outer thermal dimple jacket band
  const jacket = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.815, 0.815, 0.96, 40),
      createTaggedMaterial({ color: jacketColor, metalness: 0.84, roughness: 0.28 })
    ),
    'vessel',
    'food_zone'
  );
  jacket.position.y = 1.42;
  group.add(jacket);

  // Weld seam collars
  for (const wy of [0.94, 1.9, 2.17]) {
    const seam = registerMesh(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.815, 0.014, 10, 40),
        createTaggedMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 })
      ),
      'vessel',
      'food_zone'
    );
    seam.rotation.x = Math.PI / 2;
    seam.position.y = wy;
    group.add(seam);
  }

  // Domed Top Head (torispherical profile)
  const topDome = registerMesh(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.78, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.45),
      createTaggedMaterial({ color: steelColor, metalness: 0.88, roughness: 0.22 })
    ),
    'vessel',
    'food_zone'
  );
  topDome.scale.set(1, 0.56, 1);
  topDome.position.y = 2.08;
  group.add(topDome);

  // Domed Bottom Head
  const botDome = registerMesh(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.78, 36, 18, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
      createTaggedMaterial({ color: steelColor, metalness: 0.88, roughness: 0.22 })
    ),
    'vessel',
    'food_zone'
  );
  botDome.scale.set(1, 0.52, 1);
  botDome.position.y = 0.88;
  group.add(botDome);

  // Sight Glass Porthole (front +Z face)
  const sightCollar = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.14, 24),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
    ),
    'vessel',
    'food_zone'
  );
  sightCollar.rotation.x = Math.PI / 2;
  sightCollar.position.set(0, 1.56, 0.81);

  const sightGlass = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.03, 24),
      createTaggedMaterial({
        color: 0x0ea5e9,
        metalness: 0.15,
        roughness: 0.08,
        opacity: 0.62,
        transparent: true,
        emissive: 0x0369a1,
        emissiveIntensity: 0.25
      })
    ),
    'vessel',
    'food_zone'
  );
  sightGlass.rotation.x = Math.PI / 2;
  sightGlass.position.set(0, 1.56, 0.875);
  group.add(sightCollar, sightGlass);

  // Sight glass bolts
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const bolt = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.013, 0.013, 0.03, 6),
        createTaggedMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.3 })
      ),
      'vessel',
      'food_zone'
    );
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(Math.cos(a) * 0.155, 1.56 + Math.sin(a) * 0.155, 0.88);
    group.add(bolt);
  }

  // Sanitary Top Manway Hatch
  const manwayNeck = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.12, 24),
      createTaggedMaterial({ color: steelColor, metalness: 0.88, roughness: 0.2 })
    ),
    'vessel',
    'food_zone'
  );
  manwayNeck.position.set(-0.34, 2.36, 0.28);
  manwayNeck.rotation.z = 0.22;

  const manwayLid = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.23, 0.035, 24),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 })
    ),
    'vessel',
    'food_zone'
  );
  manwayLid.position.set(-0.355, 2.42, 0.28);
  manwayLid.rotation.z = 0.22;

  const manwayWheel = registerMesh(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.014, 10, 20),
      createTaggedMaterial({ color: 0x1e293b, metalness: 0.3, roughness: 0.65 })
    ),
    'vessel',
    'splash_zone'
  );
  manwayWheel.rotation.x = Math.PI / 2;
  manwayWheel.rotation.y = 0.22;
  manwayWheel.position.set(-0.37, 2.47, 0.28);
  group.add(manwayNeck, manwayLid, manwayWheel);

  // Vertical EN ISO 4126-1 Brass/Red Pressure Relief Valve (PRV)
  const prvAssembly = new THREE.Group();
  prvAssembly.name = 'prvAssembly';

  const prvNozzle = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.05, 0.16, 16),
      createTaggedMaterial({ color: steelColor, metalness: 0.88, roughness: 0.22 })
    ),
    'vessel',
    'food_zone'
  );
  prvNozzle.position.set(0.38, 2.41, -0.2);

  const prvBrassBody = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.055, 0.14, 16),
      createTaggedMaterial({ color: 0xd97706, metalness: 0.86, roughness: 0.26 })
    ),
    'vessel',
    'splash_zone'
  );
  prvBrassBody.position.set(0.38, 2.54, -0.2);

  const prvRedCap = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.065, 0.16, 16),
      createTaggedMaterial({
        color: 0xdc2626,
        metalness: 0.45,
        roughness: 0.35,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.25
      })
    ),
    'vessel',
    'splash_zone'
  );
  prvRedCap.position.set(0.38, 2.68, -0.2);

  const prvOutlet = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.11, 12),
      createTaggedMaterial({ color: 0xd97706, metalness: 0.86, roughness: 0.28 })
    ),
    'vessel',
    'splash_zone'
  );
  prvOutlet.rotation.z = Math.PI / 2;
  prvOutlet.position.set(0.46, 2.54, -0.2);

  prvAssembly.add(prvNozzle, prvBrassBody, prvRedCap, prvOutlet);
  group.add(prvAssembly);

  tagGroupHierarchy(group, 'vessel');
  return { group, prvAssembly };
}

function buildDriveSubsystem(): {
  group: THREE.Group;
  impellerShaftGroup: THREE.Group;
  guardCageGroup: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'drive';

  // Mounting bridge plate above top dome
  const bridge = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 0.06, 24),
      createTaggedMaterial({ color: 0xcbd5e1, metalness: 0.86, roughness: 0.25 })
    ),
    'drive',
    'splash_zone'
  );
  bridge.position.y = 2.54;
  group.add(bridge);

  // Planetary Gearbox
  const gearbox = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.26, 24),
      createTaggedMaterial({ color: 0x3b82f6, metalness: 0.58, roughness: 0.35 })
    ),
    'drive',
    'splash_zone'
  );
  gearbox.position.y = 2.86;
  group.add(gearbox);

  // 3-Phase Servo Motor Stator Body
  const motorBody = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.44, 24),
      createTaggedMaterial({ color: 0x1e3a8a, metalness: 0.62, roughness: 0.32 })
    ),
    'drive',
    'splash_zone'
  );
  motorBody.position.y = 3.22;
  group.add(motorBody);

  // Cooling Fins around motor housing
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12;
    const fin = registerMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.36, 0.05),
        createTaggedMaterial({ color: 0x60a5fa, metalness: 0.72, roughness: 0.28 })
      ),
      'drive',
      'splash_zone'
    );
    fin.position.set(Math.cos(angle) * 0.21, 3.22, Math.sin(angle) * 0.21);
    fin.rotation.y = -angle;
    group.add(fin);
  }

  // Motor terminal box
  const termBox = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.12),
      createTaggedMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.45 })
    ),
    'drive',
    'non_food_zone'
  );
  termBox.position.set(0.24, 3.25, 0);
  group.add(termBox);

  // Fan cowl cap
  const fanCowl = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.12, 24),
      createTaggedMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.4 })
    ),
    'drive',
    'non_food_zone'
  );
  fanCowl.position.y = 3.49;
  group.add(fanCowl);

  // Rotating Agitator Coupling + Vertical Shaft + Impeller Blades
  const impellerShaftGroup = new THREE.Group();
  impellerShaftGroup.name = 'impellerShaftGroup';

  const coupling = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.14, 16),
      createTaggedMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.25 })
    ),
    'drive',
    'splash_zone'
  );
  coupling.position.y = 2.66;

  // Coupling indicator fins so rotation is clearly visible externally!
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const key = registerMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.1, 0.05),
        createTaggedMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.4 })
      ),
      'drive',
      'splash_zone'
    );
    key.position.set(Math.cos(a) * 0.085, 2.66, Math.sin(a) * 0.085);
    key.rotation.y = -a;
    impellerShaftGroup.add(key);
  }

  const shaft = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 1.55, 16),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 })
    ),
    'drive',
    'food_zone'
  );
  shaft.position.y = 1.88;

  // Impeller Hub & 4 Pitched Blades inside vessel (visible in blueprint / exploded / sight glass)
  const hub = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.1, 16),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 })
    ),
    'drive',
    'food_zone'
  );
  hub.position.y = 1.18;
  impellerShaftGroup.add(coupling, shaft, hub);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const blade = registerMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.09, 0.018),
        createTaggedMaterial({ color: 0xf1f5f9, metalness: 0.9, roughness: 0.18 })
      ),
      'drive',
      'food_zone'
    );
    blade.position.set(Math.cos(a) * 0.24, 1.18, Math.sin(a) * 0.24);
    blade.rotation.y = -a;
    blade.rotation.x = 0.45;
    impellerShaftGroup.add(blade);
  }

  group.add(impellerShaftGroup);

  // EN ISO 14120 Perforated Translucent Polycarbonate / Mesh Safety Interlock Guard Cage
  const guardCageGroup = new THREE.Group();
  guardCageGroup.name = 'guardCageGroup';

  const guardCylinder = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.28, 24, 1, true),
      createTaggedMaterial({
        color: 0xfef08a,
        metalness: 0.15,
        roughness: 0.2,
        opacity: 0.34,
        transparent: true,
        side: THREE.DoubleSide
      })
    ),
    'drive',
    'splash_zone'
  );
  guardCylinder.position.y = 2.68;

  const guardRingTop = registerMesh(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.016, 10, 28),
      createTaggedMaterial({ color: 0xeab308, metalness: 0.4, roughness: 0.4 })
    ),
    'drive',
    'splash_zone'
  );
  guardRingTop.rotation.x = Math.PI / 2;
  guardRingTop.position.y = 2.81;

  const guardRingBot = registerMesh(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.016, 10, 28),
      createTaggedMaterial({ color: 0xeab308, metalness: 0.4, roughness: 0.4 })
    ),
    'drive',
    'splash_zone'
  );
  guardRingBot.rotation.x = Math.PI / 2;
  guardRingBot.position.y = 2.55;

  // Guard Interlock Switch Block
  const interlockSwitch = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.11, 0.06),
      createTaggedMaterial({ color: 0xdc2626, metalness: 0.35, roughness: 0.4 })
    ),
    'drive',
    'splash_zone'
  );
  interlockSwitch.position.set(-0.29, 2.68, 0.06);

  guardCageGroup.add(guardCylinder, guardRingTop, guardRingBot, interlockSwitch);
  group.add(guardCageGroup);

  tagGroupHierarchy(group, 'drive');
  return { group, impellerShaftGroup, guardCageGroup };
}

function buildControlSubsystem(): {
  group: THREE.Group;
  andonRed: THREE.Mesh;
  andonAmber: THREE.Mesh;
  andonGreen: THREE.Mesh;
  hmiScreen: THREE.Mesh;
  hmiTexture: THREE.CanvasTexture;
} {
  const group = new THREE.Group();
  group.name = 'control';

  // Mounting cantilever arm from skid left side
  const mountArm = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.09, 0.14),
      createTaggedMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.36 })
    ),
    'control',
    'non_food_zone'
  );
  mountArm.position.set(-1.18, 0.88, 0);
  group.add(mountArm);

  // EN 60204-1 IP65 Stainless Electrical Control Cabinet
  const cabinet = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.06, 0.48),
      createTaggedMaterial({ color: 0xd8e0e8, metalness: 0.85, roughness: 0.26 })
    ),
    'control',
    'splash_zone'
  );
  cabinet.position.set(-1.42, 1.24, 0);
  group.add(cabinet);

  // Cabinet Front Door Bevel
  const door = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.98, 0.03),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 })
    ),
    'control',
    'splash_zone'
  );
  door.position.set(-1.42, 1.24, 0.245);
  group.add(door);

  // Glowing Cobalt-Blue HMI Touchscreen
  const hmiTexture = createHmiScreenTexture();
  const hmiBezel = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.26, 0.025),
      createTaggedMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.5 })
    ),
    'control',
    'splash_zone'
  );
  hmiBezel.position.set(-1.42, 1.44, 0.262);

  const hmiScreen = registerMesh(
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.22),
      createTaggedMaterial({
        color: 0x3b82f6,
        metalness: 0.1,
        roughness: 0.15,
        emissive: 0x2563eb,
        emissiveIntensity: 0.85,
        map: hmiTexture
      })
    ),
    'control',
    'splash_zone',
    { skipModeTint: true }
  );
  hmiScreen.position.set(-1.42, 1.44, 0.277);
  group.add(hmiBezel, hmiScreen);

  // Rotary Red/Yellow LOTO Main Isolator Switch
  const lotoBackplate = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.13, 0.02),
      createTaggedMaterial({ color: 0xfacc15, metalness: 0.2, roughness: 0.4 })
    ),
    'control',
    'splash_zone'
  );
  lotoBackplate.position.set(-1.26, 1.0, 0.264);

  const lotoHandle = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.09, 0.045),
      createTaggedMaterial({ color: 0xdc2626, metalness: 0.25, roughness: 0.35 })
    ),
    'control',
    'splash_zone'
  );
  lotoHandle.position.set(-1.26, 1.0, 0.285);
  lotoHandle.rotation.z = 0.55;
  group.add(lotoBackplate, lotoHandle);

  // 3-Color Andon Status Stack Light atop cabinet
  const pole = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.028, 0.2, 12),
      createTaggedMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 })
    ),
    'control',
    'non_food_zone'
  );
  pole.position.set(-1.42, 1.87, 0);

  const andonGreen = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.08, 16),
      createTaggedMaterial({
        color: 0x22c55e,
        metalness: 0.2,
        roughness: 0.2,
        emissive: 0x16a34a,
        emissiveIntensity: 0.85
      })
    ),
    'control',
    'non_food_zone',
    { skipModeTint: true }
  );
  andonGreen.position.set(-1.42, 2.01, 0);

  const andonAmber = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.08, 16),
      createTaggedMaterial({
        color: 0xf59e0b,
        metalness: 0.2,
        roughness: 0.2,
        emissive: 0xd97706,
        emissiveIntensity: 0.25
      })
    ),
    'control',
    'non_food_zone',
    { skipModeTint: true }
  );
  andonAmber.position.set(-1.42, 2.1, 0);

  const andonRed = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.08, 16),
      createTaggedMaterial({
        color: 0xef4444,
        metalness: 0.2,
        roughness: 0.2,
        emissive: 0xb91c1c,
        emissiveIntensity: 0.25
      })
    ),
    'control',
    'non_food_zone',
    { skipModeTint: true }
  );
  andonRed.position.set(-1.42, 2.19, 0);
  group.add(pole, andonGreen, andonAmber, andonRed);

  // Floor-mounted EN ISO 13850 Yellow/Red Emergency Stop Pedestal
  const estopBase = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.04, 20),
      createTaggedMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 })
    ),
    'control',
    'non_food_zone'
  );
  estopBase.position.set(-1.68, 0.02, 0.85);

  const estopPost = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 0.92, 16),
      createTaggedMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 })
    ),
    'control',
    'non_food_zone'
  );
  estopPost.position.set(-1.68, 0.5, 0.85);

  const estopBox = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.14, 0.16),
      createTaggedMaterial({ color: 0xfacc15, metalness: 0.2, roughness: 0.35 })
    ),
    'control',
    'splash_zone'
  );
  estopBox.position.set(-1.68, 1.0, 0.85);

  const estopMushroom = registerMesh(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      createTaggedMaterial({
        color: 0xdc2626,
        metalness: 0.2,
        roughness: 0.3,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.35
      })
    ),
    'control',
    'splash_zone'
  );
  estopMushroom.position.set(-1.68, 1.08, 0.85);
  group.add(estopBase, estopPost, estopBox, estopMushroom);

  tagGroupHierarchy(group, 'control');
  return { group, andonRed, andonAmber, andonGreen, hmiScreen, hmiTexture };
}

function buildRadioSubsystem(): { group: THREE.Group; rfRings: THREE.Mesh[] } {
  const group = new THREE.Group();
  group.name = 'radio';

  const gatewayBox = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.3, 0.16),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.4 })
    ),
    'radio',
    'non_food_zone'
  );
  gatewayBox.position.set(-0.62, 1.92, 0.82);

  const statusLed = registerMesh(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 12, 12),
      createTaggedMaterial({
        color: 0x06b6d4,
        metalness: 0.1,
        roughness: 0.2,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.0
      })
    ),
    'radio',
    'non_food_zone',
    { skipModeTint: true }
  );
  statusLed.position.set(-0.62, 1.98, 0.905);

  const antennaMast = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.56, 12),
      createTaggedMaterial({ color: 0x0f172a, metalness: 0.45, roughness: 0.4 })
    ),
    'radio',
    'non_food_zone'
  );
  antennaMast.position.set(-0.62, 2.34, 0.82);

  const antennaTip = registerMesh(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 14, 14),
      createTaggedMaterial({
        color: 0x22d3ee,
        metalness: 0.2,
        roughness: 0.2,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.8
      })
    ),
    'radio',
    'non_food_zone'
  );
  antennaTip.position.set(-0.62, 2.63, 0.82);

  // Dual animated concentric cyan RF wave torus rings
  const rfRings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const ring = registerMesh(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.012, 10, 36),
        createTaggedMaterial({
          color: 0x22d3ee,
          metalness: 0.1,
          roughness: 0.2,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.1,
          opacity: 0.8,
          transparent: true
        })
      ),
      'radio',
      'non_food_zone',
      { skipModeTint: true }
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-0.62, 2.6, 0.82);
    ring.userData.phaseOffset = i * 0.5;
    rfRings.push(ring);
    group.add(ring);
  }

  group.add(gatewayBox, statusLed, antennaMast, antennaTip);
  tagGroupHierarchy(group, 'radio');
  return { group, rfRings };
}

function buildThermalSubsystem(): { group: THREE.Group; thermalMeshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  group.name = 'thermal';
  const thermalMeshes: THREE.Mesh[] = [];

  const registerThermal = (mesh: THREE.Mesh, hygiene: HygieneZoneTag = 'food_zone') => {
    registerMesh(mesh, 'thermal', hygiene, { thermalSensitive: true });
    thermalMeshes.push(mesh);
    return mesh;
  };

  // Shell-and-tube heat exchanger support cradles
  for (const xPos of [1.18, 1.66]) {
    const cradle = registerMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.42, 0.32),
        createTaggedMaterial({ color: 0x475569, metalness: 0.72, roughness: 0.35 })
      ),
      'thermal',
      'non_food_zone'
    );
    cradle.position.set(xPos, 0.56, 0);
    group.add(cradle);
  }

  // Horizontal Shell-and-Tube Heat Exchanger Body
  const shell = registerThermal(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.96, 28),
      createTaggedMaterial({ color: 0xc4cdd6, metalness: 0.86, roughness: 0.24 })
    ),
    'food_zone'
  );
  shell.rotation.z = Math.PI / 2;
  shell.position.set(1.42, 0.86, 0);
  group.add(shell);

  // End Bonnets & Flanges
  for (const xEnd of [0.92, 1.92]) {
    const flange = registerThermal(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.05, 24),
        createTaggedMaterial({ color: 0xd8e0e8, metalness: 0.88, roughness: 0.22 })
      ),
      'food_zone'
    );
    flange.rotation.z = Math.PI / 2;
    flange.position.set(xEnd, 0.86, 0);
    group.add(flange);
  }

  // Sanitary Piping Manifold connecting Vessel to Heat Exchanger
  const lowerPipe = registerThermal(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.78, 16),
      createTaggedMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.2 })
    ),
    'food_zone'
  );
  lowerPipe.rotation.z = Math.PI / 2;
  lowerPipe.position.set(0.95, 1.12, 0.18);

  const riserPipe = registerThermal(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.74, 16),
      createTaggedMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.2 })
    ),
    'food_zone'
  );
  riserPipe.position.set(1.32, 1.48, 0.18);

  const upperPipe = registerThermal(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.62, 16),
      createTaggedMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.2 })
    ),
    'food_zone'
  );
  upperPipe.rotation.z = Math.PI / 2;
  upperPipe.position.set(1.02, 1.84, 0.18);

  group.add(lowerPipe, riserPipe, upperPipe);

  // Two Sanitary Pneumatic Diaphragm Valves
  for (const vy of [1.26, 1.66]) {
    const valveBody = registerThermal(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 16, 14),
        createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 })
      ),
      'food_zone'
    );
    valveBody.position.set(1.32, vy, 0.18);

    const actuator = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.06, 0.14, 16),
        createTaggedMaterial({ color: 0x0284c7, metalness: 0.55, roughness: 0.35 })
      ),
      'thermal',
      'splash_zone'
    );
    actuator.rotation.z = -Math.PI / 2;
    actuator.position.set(1.44, vy, 0.18);
    group.add(valveBody, actuator);
  }

  tagGroupHierarchy(group, 'thermal');
  return { group, thermalMeshes };
}

function buildSafetyZoneSubsystem(): {
  group: THREE.Group;
  atexDome: THREE.Mesh;
  atexDomeWire: THREE.LineSegments;
  perimeterSegments: THREE.Mesh[];
} {
  const group = new THREE.Group();
  group.name = 'safety_zone';

  // EN ISO 13857 Dashed Safety Perimeter Ring
  const perimeterSegments: THREE.Mesh[] = [];
  const segCount = 24;
  const arcSpan = (Math.PI * 2) / segCount;
  for (let i = 0; i < segCount; i++) {
    const seg = registerMesh(
      new THREE.Mesh(
        new THREE.RingGeometry(2.38, 2.48, 8, 1, i * arcSpan, arcSpan * 0.62),
        createTaggedMaterial({
          color: i % 2 === 0 ? 0xf59e0b : 0x334155,
          metalness: 0.2,
          roughness: 0.65,
          emissive: i % 2 === 0 ? 0xb45309 : 0x000000,
          emissiveIntensity: i % 2 === 0 ? 0.35 : 0,
          side: THREE.DoubleSide
        })
      ),
      'safety_zone',
      'non_food_zone'
    );
    seg.rotation.x = -Math.PI / 2;
    seg.position.y = 0.012;
    perimeterSegments.push(seg);
    group.add(seg);
  }

  // Translucent Geodesic ATEX Hazard Dome (upper hemisphere)
  const domeGeo = new THREE.IcosahedronGeometry(2.42, 2);
  const atexDome = registerMesh(
    new THREE.Mesh(
      domeGeo,
      createTaggedMaterial({
        color: 0xf97316,
        metalness: 0.1,
        roughness: 0.3,
        emissive: 0xea580c,
        emissiveIntensity: 0.35,
        opacity: 0.12,
        transparent: true,
        side: THREE.DoubleSide
      })
    ),
    'safety_zone',
    'non_food_zone',
    { skipModeTint: true }
  );
  atexDome.position.y = 1.15;

  const wireGeo = new THREE.WireframeGeometry(domeGeo);
  const wireMat = new THREE.LineBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.45
  });
  const atexDomeWire = new THREE.LineSegments(wireGeo, wireMat);
  atexDomeWire.position.y = 1.15;
  atexDomeWire.userData.subsystemId = 'safety_zone';

  group.add(atexDome, atexDomeWire);
  tagGroupHierarchy(group, 'safety_zone');
  return { group, atexDome, atexDomeWire, perimeterSegments };
}

function disposeMaterialTextures(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map) std.map.dispose();
  if (std.bumpMap) std.bumpMap.dispose();
  if (std.roughnessMap) std.roughnessMap.dispose();
  if (std.emissiveMap) std.emissiveMap.dispose();
}

function drawFallback25DScene(
  canvas: HTMLCanvasElement,
  vector: ProductParameterVector,
  dag: DagCompilationResult,
  viewMode: CadViewMode,
  preset: CameraPreset,
  explodePct: number,
  selectedId: SubsystemId | null,
  theme: 'dark' | 'light',
  animTime: number
): FallbackHitBox[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const w = canvas.width;
  const h = canvas.height;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.save();
  ctx.scale(dpr, dpr);
  const vw = w / dpr;
  const vh = h / dpr;

  // Background
  if (viewMode === 'blueprint') {
    ctx.fillStyle = theme === 'dark' ? '#081529' : '#e8f1ff';
  } else {
    ctx.fillStyle = theme === 'dark' ? '#0a0f1c' : '#f1f5f9';
  }
  ctx.fillRect(0, 0, vw, vh);

  // Blueprint / studio grid
  ctx.strokeStyle =
    viewMode === 'blueprint'
      ? theme === 'dark'
        ? 'rgba(56, 189, 248, 0.16)'
        : 'rgba(37, 99, 235, 0.16)'
      : theme === 'dark'
      ? 'rgba(148, 163, 184, 0.12)'
      : 'rgba(100, 116, 139, 0.14)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let gx = 0; gx < vw; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, vh);
    ctx.stroke();
  }
  for (let gy = 0; gy < vh; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(vw, gy);
    ctx.stroke();
  }

  const scale = Math.min(vw, vh) / 6.2;
  const ox = vw * 0.5;
  const oy = vh * 0.64;
  const t = explodePct / 100;

  const project = (x: number, y: number, z: number): [number, number] => {
    if (preset === 'front') {
      return [ox + x * scale, oy - (y - 1.1) * scale];
    }
    if (preset === 'top') {
      return [ox + x * scale, vh * 0.5 + z * scale];
    }
    // Isometric projection
    const px = ox + (x - z) * 0.866 * scale;
    const py = oy + ((x + z) * 0.42 - (y - 0.8)) * scale;
    return [px, py];
  };

  const colorFor = (id: SubsystemId, baseHex: string): string => {
    if (viewMode === 'blueprint') {
      return theme === 'dark' ? '#38bdf8' : '#1d4ed8';
    }
    if (viewMode === 'hygiene') {
      const meta = getSubsystemMetadata(id, vector, dag);
      return '#' + HYGIENE_COLORS[meta.hygieneZone].toString(16).padStart(6, '0');
    }
    if (viewMode === 'risk') {
      const lvl = getSubsystemRiskLevel(id, vector, dag);
      return '#' + RISK_COLORS[lvl].toString(16).padStart(6, '0');
    }
    return baseHex;
  };

  const hitBoxes: FallbackHitBox[] = [];

  const drawSubRect = (
    id: SubsystemId,
    wx: number,
    wy: number,
    wz: number,
    bw: number,
    bh: number,
    baseColor: string,
    label: string
  ) => {
    const off = EXPLODE_VECTORS[id];
    const [cx, cy] = project(wx + off.x * t, wy + off.y * t, wz + off.z * t);
    const rw = bw * scale;
    const rh = bh * scale;
    const fill = colorFor(id, baseColor);
    const isSel = selectedId === id;

    ctx.save();
    if (viewMode === 'blueprint') {
      ctx.fillStyle = theme === 'dark' ? 'rgba(56, 189, 248, 0.08)' : 'rgba(29, 78, 216, 0.07)';
      ctx.strokeStyle = fill;
    } else {
      ctx.fillStyle = fill;
      ctx.strokeStyle = isSel ? '#38bdf8' : theme === 'dark' ? '#0f172a' : '#334155';
    }
    ctx.lineWidth = isSel ? 3 : 1.6;
    drawRoundedRect(ctx, cx - rw / 2, cy - rh / 2, rw, rh, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme === 'dark' || viewMode !== 'blueprint' ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 3);
    ctx.restore();

    hitBoxes.push({ id, cx, cy, r: Math.max(rw, rh) * 0.55 });
  };

  // Safety Zone Perimeter
  const [sx, sy] = project(0, 0, 0);
  ctx.save();
  ctx.strokeStyle = vector.atexZone !== 'none' ? '#f97316' : '#f59e0b';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = selectedId === 'safety_zone' ? 3 : 2;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 20, scale * 2.2, preset === 'top' ? scale * 2.2 : scale * 1.05, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (vector.atexZone !== 'none') {
    ctx.fillStyle = 'rgba(249, 115, 22, 0.08)';
    ctx.fill();
  }
  ctx.restore();
  hitBoxes.push({ id: 'safety_zone', cx: sx, cy: sy + 20, r: scale * 1.2 });

  // Chassis
  drawSubRect('chassis', 0, 0.28, 0, 2.5, 0.34, '#475569', 'CHASSIS');

  // Vessel
  drawSubRect('vessel', 0, 1.48, 0, 1.28, 1.45, '#94a3b8', `VESSEL ${vector.maxPressureBar}bar`);
  if (vector.maxPressureBar > 0.5) {
    const [px, py] = project(0.38, 2.58, -0.2);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(px - 6, py - 14, 12, 20);
  }

  // Drive + Impeller rotation indicator
  drawSubRect('drive', 0, 2.96, 0, 0.62, 0.72, '#1d4ed8', vector.hasMovingParts ? 'DRIVE ⟳' : 'DRIVE');
  if (vector.hasMovingParts) {
    const off = EXPLODE_VECTORS.drive;
    const [dx, dy] = project(off.x * t, 2.68 + off.y * t, off.z * t);
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dx, dy, 16, animTime * 3, animTime * 3 + Math.PI * 1.3);
    ctx.stroke();
    ctx.restore();
  }

  // Control Cabinet + E-Stop
  drawSubRect('control', -1.42, 1.24, 0, 0.64, 1.02, '#64748b', `IP65 ${vector.voltageAc}V`);

  // Thermal Heat Exchanger
  const thermTint = getThermalTint(vector.processTempC);
  const thermHex = '#' + thermTint.color.toString(16).padStart(6, '0');
  drawSubRect('thermal', 1.42, 0.96, 0, 0.84, 0.54, thermHex, `${vector.processTempC}°C`);

  // Radio Gateway
  if (vector.hasRadioModule) {
    drawSubRect('radio', -0.62, 2.1, 0.82, 0.34, 0.42, '#0891b2', 'RF IOT');
    const off = EXPLODE_VECTORS.radio;
    const [rx, ry] = project(-0.62 + off.x * t, 2.55 + off.y * t, 0.82 + off.z * t);
    const pulse = (animTime * 0.8) % 1;
    ctx.strokeStyle = `rgba(34, 211, 238, ${1 - pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, 10 + pulse * 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
  return hitBoxes;
}

export function MachineDigitalTwin3D({
  vector,
  dag,
  theme,
  onSelectSubsystem
}: MachineDigitalTwin3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewMode, setViewMode] = useState<CadViewMode>('studio');
  const [explodePct, setExplodePct] = useState<number>(0);
  const [selectedSubsystem, setSelectedSubsystem] = useState<SubsystemId | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('isometric');

  // Mutable refs for animation loop without rebuilding Three.js scene
  const vectorRef = useRef(vector);
  const dagRef = useRef(dag);
  const themeRef = useRef(theme);
  const viewModeRef = useRef(viewMode);
  const explodeTargetRef = useRef(explodePct / 100);
  const selectedRef = useRef<SubsystemId | null>(selectedSubsystem);
  const presetRef = useRef<CameraPreset>(activePreset);
  const onSelectRef = useRef(onSelectSubsystem);

  vectorRef.current = vector;
  dagRef.current = dag;
  themeRef.current = theme;
  viewModeRef.current = viewMode;
  explodeTargetRef.current = explodePct / 100;
  selectedRef.current = selectedSubsystem;
  presetRef.current = activePreset;
  onSelectRef.current = onSelectSubsystem;

  // Imperative Three.js refs
  const threeCtxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    subsystems: Record<SubsystemId, THREE.Group>;
    dynamicRefs: DynamicRigRefs;
    ambientLight: THREE.AmbientLight;
    hemiLight: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    gridHelper: THREE.GridHelper;
    cameraTweenTarget: THREE.Vector3 | null;
    applyVisualState: () => void;
  } | null>(null);

  const fallbackHitBoxesRef = useRef<FallbackHitBox[]>([]);

  const selectSubsystem = useCallback((id: SubsystemId | null) => {
    setSelectedSubsystem(id);
    if (id) {
      onSelectRef.current?.(id);
    }
  }, []);

  const triggerCameraPreset = useCallback((preset: CameraPreset) => {
    setActivePreset(preset);
    const ctx = threeCtxRef.current;
    if (ctx) {
      ctx.cameraTweenTarget = CAMERA_PRESET_POSITIONS[preset].clone();
      ctx.controls.target.copy(CAMERA_TARGET);
    }
  }, []);

  const handleResetView = useCallback(() => {
    setExplodePct(0);
    setSelectedSubsystem(null);
    triggerCameraPreset('isometric');
  }, [triggerCameraPreset]);

  const handleExportPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (threeCtxRef.current) {
      const { renderer, scene, camera } = threeCtxRef.current;
      renderer.render(scene, camera);
    }
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `cad_twin_${vectorRef.current.modelCode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Ignore export errors in restricted sandboxed contexts
    }
  }, []);

  // Build WebGL scene (or gracefully fall back to 2.5D Canvas)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    setWebglUnavailable(false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const envTarget = createStudioEnvironment(renderer);
    if (envTarget) {
      scene.environment = envTarget.texture;
    }

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 320);
    renderer.setSize(initW, initH, false);

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 80);
    camera.position.copy(CAMERA_PRESET_POSITIONS.isometric);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.copy(CAMERA_TARGET);
    controls.minDistance = 2.4;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI * 0.495;

    // Studio Lighting Rig
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.65);
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    keyLight.position.set(5.5, 8.2, 4.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.1);
    rimLight.position.set(-5.2, 4.5, -4.6);

    scene.add(ambientLight, hemiLight, keyLight, rimLight);

    // Ground Grid & Shadow Receiver Plane
    const gridHelper = new THREE.GridHelper(12, 24, 0x3b82f6, 0x334155);
    gridHelper.position.y = 0.002;
    scene.add(gridHelper);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShadowMaterial({ opacity: 0.24 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // Build all 7 subsystems
    const chassisGroup = buildChassisSubsystem();
    const { group: vesselGroup, prvAssembly } = buildVesselSubsystem();
    const { group: driveGroup, impellerShaftGroup, guardCageGroup } = buildDriveSubsystem();
    const { group: controlGroup, andonRed, andonAmber, andonGreen, hmiScreen, hmiTexture } =
      buildControlSubsystem();
    const { group: radioGroup, rfRings } = buildRadioSubsystem();
    const { group: thermalGroup, thermalMeshes } = buildThermalSubsystem();
    const { group: safetyZoneGroup, atexDome, atexDomeWire, perimeterSegments } =
      buildSafetyZoneSubsystem();
    const cTypeGroups = buildCTypeAssemblies();
    for (const cGrp of Object.values(cTypeGroups)) {
      vesselGroup.add(cGrp);
    }

    const subsystems: Record<SubsystemId, THREE.Group> = {
      chassis: chassisGroup,
      vessel: vesselGroup,
      drive: driveGroup,
      control: controlGroup,
      radio: radioGroup,
      thermal: thermalGroup,
      safety_zone: safetyZoneGroup
    };

    const machineRoot = new THREE.Group();
    for (const id of SUBSYSTEM_ORDER) {
      machineRoot.add(subsystems[id]);
    }
    scene.add(machineRoot);

    const dynamicRefs: DynamicRigRefs = {
      prvAssembly,
      impellerShaftGroup,
      guardCageGroup,
      cTypeGroups,
      rfRings,
      thermalMeshes,
      atexDome,
      atexDomeWire,
      perimeterSegments,
      andonRed,
      andonAmber,
      andonGreen,
      hmiScreen,
      hmiTexture
    };

    const applyVisualState = () => {
      const curVec = vectorRef.current;
      const curDag = dagRef.current;
      const curMode = viewModeRef.current;
      const curTheme = themeRef.current;
      const curSelected = selectedRef.current;

      // Scene background & lighting balance by view mode & theme
      if (curMode === 'blueprint') {
        scene.background = new THREE.Color(curTheme === 'dark' ? 0x071426 : 0xeaf2ff);
        scene.environment = null;
        ambientLight.intensity = 0.85;
        keyLight.intensity = 1.0;
      } else {
        scene.background = new THREE.Color(curTheme === 'dark' ? 0x090f1d : 0xf1f5f9);
        if (envTarget) scene.environment = envTarget.texture;
        ambientLight.intensity = curTheme === 'dark' ? 0.42 : 0.62;
        hemiLight.intensity = curTheme === 'dark' ? 0.65 : 0.85;
        keyLight.intensity = curTheme === 'dark' ? 2.2 : 1.95;
        rimLight.intensity = curTheme === 'dark' ? 1.15 : 0.85;
      }
      gridHelper.visible = curMode !== 'risk';

      // Visibility driven by ProductParameterVector
      prvAssembly.visible = curVec.maxPressureBar > 0.5;
      guardCageGroup.visible = curVec.hasMovingParts;
      radioGroup.visible = curVec.hasRadioModule === true;
      atexDome.visible = curVec.atexZone !== 'none';
      atexDomeWire.visible = curVec.atexZone !== 'none';

      const activeCType = resolveCTypeLibraryKey(
        curVec.machineSubCategory ?? curVec.machineSubType ?? 'general'
      );
      for (const [k, cGrp] of Object.entries(cTypeGroups) as Array<[CTypeLibraryKey, THREE.Group]>) {
        cGrp.visible = activeCType === k;
      }

      const thermalTint = getThermalTint(curVec.processTempC);

      // Update materials across all 7 subsystems
      for (const id of SUBSYSTEM_ORDER) {
        const grp = subsystems[id];
        const isSelected = curSelected === id;
        const riskLevel = getSubsystemRiskLevel(id, curVec, curDag);
        const riskHex = RISK_COLORS[riskLevel];

        grp.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const studio = obj.userData.studioStyle as StudioMaterialProps | undefined;
          if (!studio) return;
          const mat = obj.material as THREE.MeshStandardMaterial;

          if (curMode === 'blueprint') {
            mat.wireframe = true;
            mat.color.setHex(curTheme === 'dark' ? 0x38bdf8 : 0x1d4ed8);
            mat.emissive.setHex(isSelected ? 0x0ea5e9 : 0x000000);
            mat.emissiveIntensity = isSelected ? 0.85 : 0.12;
            mat.metalness = 0.1;
            mat.roughness = 0.8;
            mat.transparent = studio.transparent;
            mat.opacity = studio.transparent ? 0.55 : 0.92;
            return;
          }

          mat.wireframe = false;

          if (obj.userData.skipModeTint && curMode === 'studio') {
            mat.color.setHex(studio.color);
            mat.emissive.setHex(studio.emissive);
            mat.emissiveIntensity = studio.emissiveIntensity;
            mat.metalness = studio.metalness;
            mat.roughness = studio.roughness;
            mat.transparent = studio.transparent;
            mat.opacity = studio.opacity;
            return;
          }

          if (curMode === 'hygiene') {
            const hz = (obj.userData.hygieneZone as HygieneZoneTag) || 'non_food_zone';
            const effectiveHz: HygieneZoneTag =
              hz === 'food_zone' && !curVec.foodContact ? 'splash_zone' : hz;
            const foodColor = id === 'thermal' || id === 'drive' ? 0x06b6d4 : HYGIENE_COLORS[effectiveHz];
            const finalHzColor = effectiveHz === 'food_zone' ? foodColor : HYGIENE_COLORS[effectiveHz];
            mat.color.setHex(finalHzColor);
            mat.metalness = 0.35;
            mat.roughness = 0.45;
            mat.emissive.setHex(isSelected ? 0xffffff : finalHzColor);
            mat.emissiveIntensity = isSelected ? 0.32 : 0.14;
            mat.transparent = studio.transparent;
            mat.opacity = studio.opacity;
            return;
          }

          if (curMode === 'risk') {
            mat.color.setHex(riskHex);
            mat.metalness = 0.32;
            mat.roughness = 0.42;
            mat.emissive.setHex(riskHex);
            mat.emissiveIntensity = isSelected ? 0.52 : riskLevel === 'CRITICAL' ? 0.36 : 0.18;
            mat.transparent = studio.transparent;
            mat.opacity = studio.opacity;
            return;
          }

          // Studio PBR mode
          mat.metalness = studio.metalness;
          mat.roughness = studio.roughness;
          mat.transparent = studio.transparent;
          mat.opacity = studio.opacity;

          if (obj.userData.thermalSensitive) {
            mat.color.setHex(thermalTint.color);
            mat.emissive.setHex(isSelected ? 0x2563eb : thermalTint.emissive);
            mat.emissiveIntensity = isSelected ? 0.42 : thermalTint.emissiveIntensity;
          } else {
            mat.color.setHex(studio.color);
            mat.emissive.setHex(isSelected ? 0x2563eb : studio.emissive);
            mat.emissiveIntensity = isSelected ? 0.36 : studio.emissiveIntensity;
          }
        });
      }

      // Apply dynamic Andon Stack Light emissive intensities AFTER subsystem material loop
      // so skipModeTint in Studio mode never overwrites live critical/lock telemetry signals.
      const hasCriticalRisk = curDag.iso12100Matrix.some((r) => r.initialRiskLevel === 'CRITICAL');
      const hasLockedEvidence = curDag.evidenceLocks.some((l) => l.status === 'locked');
      (andonRed.material as THREE.MeshStandardMaterial).emissiveIntensity = hasCriticalRisk ? 1.0 : 0.15;
      (andonAmber.material as THREE.MeshStandardMaterial).emissiveIntensity = hasLockedEvidence ? 0.9 : 0.18;
      (andonGreen.material as THREE.MeshStandardMaterial).emissiveIntensity =
        !hasCriticalRisk && !hasLockedEvidence ? 1.1 : 0.25;
    };

    threeCtxRef.current = {
      renderer,
      scene,
      camera,
      controls,
      subsystems,
      dynamicRefs,
      ambientLight,
      hemiLight,
      keyLight,
      rimLight,
      gridHelper,
      cameraTweenTarget: null,
      applyVisualState
    };

    applyVisualState();

    // Cancel camera tween if user manually interacts
    const handleControlsStart = () => {
      if (threeCtxRef.current) {
        threeCtxRef.current.cameraTweenTarget = null;
      }
    };
    controls.addEventListener('start', handleControlsStart);

    // Raycaster pointer click (ignoring orbit drags > 5px)
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 5) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(machineRoot.children, true);

      const isObjectTreeVisible = (obj: THREE.Object3D): boolean => {
        let node: THREE.Object3D | null = obj;
        while (node) {
          if (!node.visible) return false;
          node = node.parent;
        }
        return true;
      };

      for (const hit of hits) {
        if (!isObjectTreeVisible(hit.object)) continue;
        let curr: THREE.Object3D | null = hit.object;
        while (curr) {
          const sid = curr.userData?.subsystemId as SubsystemId | undefined;
          if (sid) {
            selectSubsystem(sid);
            return;
          }
          curr = curr.parent;
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive rendering
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !renderer) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 240);
      const h = Math.max(Math.floor(entry.contentRect.height), 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Animation Loop
    let currentExplode = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      // Smooth Exploded View Interpolation
      const targetExplode = explodeTargetRef.current;
      currentExplode += (targetExplode - currentExplode) * Math.min(1, dt * 8);
      for (const id of SUBSYSTEM_ORDER) {
        const off = EXPLODE_VECTORS[id];
        subsystems[id].position.set(
          off.x * currentExplode,
          off.y * currentExplode,
          off.z * currentExplode
        );
      }

      // Smooth Camera Preset Tween
      const ctxObj = threeCtxRef.current;
      if (ctxObj?.cameraTweenTarget) {
        camera.position.lerp(ctxObj.cameraTweenTarget, Math.min(1, dt * 6.5));
        if (camera.position.distanceTo(ctxObj.cameraTweenTarget) < 0.02) {
          camera.position.copy(ctxObj.cameraTweenTarget);
          ctxObj.cameraTweenTarget = null;
        }
      }

      // Impeller rotation when hasMovingParts === true
      if (vectorRef.current.hasMovingParts) {
        impellerShaftGroup.rotation.y += dt * 3.4;
      }

      // Pulsing Concentric Cyan RF Wave Torus Rings
      if (vectorRef.current.hasRadioModule) {
        const tSec = now * 0.001;
        for (const ring of rfRings) {
          const offset = (ring.userData.phaseOffset as number) || 0;
          const phase = (tSec * 0.85 + offset) % 1;
          const scale = 0.65 + phase * 1.95;
          ring.scale.set(scale, scale, 1);
          const mat = ring.material as THREE.MeshStandardMaterial;
          mat.opacity = Math.max(0.05, (1 - phase) * 0.85);
        }
      }

      // Gentle ATEX Geodesic Dome pulse
      if (vectorRef.current.atexZone !== 'none') {
        const pulse = 0.1 + Math.sin(now * 0.003) * 0.04;
        (atexDome.material as THREE.MeshStandardMaterial).opacity = pulse;
      }

      controls.update();
      renderer?.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      controls.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => {
              disposeMaterialTextures(m);
              m.dispose();
            });
          } else if (mat) {
            disposeMaterialTextures(mat);
            mat.dispose();
          }
        }
      });

      hmiTexture.dispose();
      envTarget?.dispose();
      renderer?.dispose();
      threeCtxRef.current = null;
    };
  }, [selectSubsystem]);

  // Synchronize prop/state updates into existing WebGL scene
  useEffect(() => {
    threeCtxRef.current?.applyVisualState();
  }, [vector, dag, viewMode, theme, selectedSubsystem]);

  // 2.5D Canvas Fallback loop & ResizeObserver when WebGL is unavailable
  useEffect(() => {
    if (!webglUnavailable) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(Math.floor(container.clientWidth), 240);
      const h = Math.max(Math.floor(container.clientHeight), 240);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    const renderLoop = (now: number) => {
      rafId = requestAnimationFrame(renderLoop);
      fallbackHitBoxesRef.current = drawFallback25DScene(
        canvas,
        vectorRef.current,
        dagRef.current,
        viewModeRef.current,
        presetRef.current,
        explodeTargetRef.current * 100,
        selectedRef.current,
        themeRef.current,
        now * 0.001
      );
    };
    rafId = requestAnimationFrame(renderLoop);

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const boxes = [...fallbackHitBoxesRef.current].reverse();
      for (const box of boxes) {
        if (Math.hypot(x - box.cx, y - box.cy) <= box.r) {
          selectSubsystem(box.id);
          return;
        }
      }
    };
    canvas.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('click', onClick);
    };
  }, [webglUnavailable, selectSubsystem]);

  const selectedMeta = useMemo(() => {
    if (!selectedSubsystem) return null;
    return getSubsystemMetadata(selectedSubsystem, vector, dag);
  }, [selectedSubsystem, vector, dag]);

  const isDark = theme === 'dark';
  const hudBg = isDark ? 'rgba(10, 15, 29, 0.88)' : 'rgba(255, 255, 255, 0.92)';
  const hudBorder = isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.16)';
  const textMain = isDark ? '#f8fafc' : '#0f172a';
  const textMute = isDark ? '#94a3b8' : '#475569';

  const modeButtons: Array<{ id: CadViewMode; label: string; icon: React.ReactNode }> = [
    { id: 'studio', label: 'Studio PBR', icon: <Sparkles size={13} /> },
    { id: 'blueprint', label: 'Blueprint CAD', icon: <Box size={13} /> },
    { id: 'hygiene', label: 'EN 1672-2 Hijyen', icon: <Layers size={13} /> },
    { id: 'risk', label: 'ISO 12100 Risk', icon: <ShieldAlert size={13} /> }
  ];

  const riskBadgeColors: Record<RiskGrade, { bg: string; fg: string }> = {
    CRITICAL: { bg: 'rgba(220, 38, 38, 0.18)', fg: '#ef4444' },
    HIGH: { bg: 'rgba(239, 68, 68, 0.16)', fg: '#f87171' },
    MEDIUM: { bg: 'rgba(245, 158, 11, 0.16)', fg: '#f59e0b' },
    LOW: { bg: 'rgba(16, 185, 129, 0.16)', fg: '#10b981' }
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: 580,
        minHeight: 480,
        borderRadius: 10,
        overflow: 'hidden',
        border: `1px solid ${hudBorder}`,
        background: isDark ? '#090f1d' : '#f1f5f9',
        userSelect: 'none'
      }}
    >
      {/* Interactive 3D WebGL / 2.5D Fallback Canvas */}
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: 'grab'
        }}
      />

      {/* Top Toolbar: 4 CAD View Modes + Camera Presets + Snapshot */}
      <div
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          right: 10,
          zIndex: 12,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 6,
          pointerEvents: 'none'
        }}
      >
        {/* View Modes */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
            padding: 4,
            borderRadius: 8,
            background: hudBg,
            border: `1px solid ${hudBorder}`,
            backdropFilter: 'blur(10px)',
            pointerEvents: 'auto'
          }}
        >
          {modeButtons.map((btn) => {
            const active = viewMode === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setViewMode(btn.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  borderRadius: 6,
                  border: active
                    ? '1px solid #2563eb'
                    : `1px solid transparent`,
                  background: active ? '#2563eb' : 'transparent',
                  color: active ? '#ffffff' : textMain,
                  fontSize: 11,
                  fontWeight: 600,
                  fontFamily: 'ui-monospace, monospace',
                  cursor: 'pointer'
                }}
              >
                {btn.icon}
                {btn.label}
              </button>
            );
          })}
        </div>

        {/* Camera Presets & PNG Snapshot */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
            padding: 4,
            borderRadius: 8,
            background: hudBg,
            border: `1px solid ${hudBorder}`,
            backdropFilter: 'blur(10px)',
            pointerEvents: 'auto'
          }}
        >
          {(
            [
              { id: 'isometric', label: 'İzometrik' },
              { id: 'front', label: 'Ön Görünüm' },
              { id: 'top', label: 'Üst Görünüm' }
            ] as Array<{ id: CameraPreset; label: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => triggerCameraPreset(p.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 9px',
                borderRadius: 6,
                border:
                  activePreset === p.id
                    ? `1px solid ${isDark ? '#38bdf8' : '#2563eb'}`
                    : '1px solid transparent',
                background:
                  activePreset === p.id
                    ? isDark
                      ? 'rgba(56, 189, 248, 0.16)'
                      : 'rgba(37, 99, 235, 0.1)'
                    : 'transparent',
                color: textMain,
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <Camera size={12} />
              {p.label}
            </button>
          ))}

          <button
            type="button"
            onClick={handleResetView}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '5px 9px',
              borderRadius: 6,
              border: '1px solid transparent',
              background: 'transparent',
              color: textMute,
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={12} />
            Sıfırla
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '5px 10px',
              borderRadius: 6,
              border: '1px solid rgba(16, 185, 129, 0.45)',
              background: 'rgba(16, 185, 129, 0.14)',
              color: isDark ? '#34d399' : '#047857',
              fontSize: 11,
              fontWeight: 700,
              fontFamily: 'ui-monospace, monospace',
              cursor: 'pointer'
            }}
          >
            <Download size={12} />
            3D CAD .PNG
          </button>
        </div>
      </div>

      {/* Live Twin Telemetry & Mode Legend Strip (bottom-left when no subsystem HUD is open) */}
      {!selectedMeta ? (
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: 12,
            zIndex: 6,
            maxWidth: 'calc(100% - 275px)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
            pointerEvents: 'none'
          }}
        >
        <span
          style={{
            padding: '3px 8px',
            borderRadius: 6,
            background: hudBg,
            border: `1px solid ${hudBorder}`,
            color: textMain,
            fontSize: 11,
            fontFamily: 'ui-monospace, monospace',
            backdropFilter: 'blur(8px)'
          }}
        >
          {vector.modelCode} • {webglUnavailable ? '2.5D CAD Fallback' : 'WebGL PBR Twin'}
        </span>

        {(() => {
          const activeCType = resolveCTypeLibraryKey(
            vector.machineSubCategory ?? vector.machineSubType ?? 'general'
          );
          if (!activeCType) return null;
          const label = C_TYPE_STANDARD_LABELS[activeCType];
          return (
            <span
              style={{
                padding: '3px 8px',
                borderRadius: 6,
                background: 'rgba(59, 130, 246, 0.18)',
                border: '1px solid rgba(59, 130, 246, 0.45)',
                color: isDark ? '#93c5fd' : '#1d4ed8',
                fontSize: 11,
                fontFamily: 'ui-monospace, monospace'
              }}
            >
              C-TİPİ · {label.standard}
            </span>
          );
        })()}

        {vector.hasRadioModule ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 8px',
              borderRadius: 6,
              background: 'rgba(6, 182, 212, 0.16)',
              border: '1px solid rgba(6, 182, 212, 0.4)',
              color: isDark ? '#22d3ee' : '#0e7490',
              fontSize: 11,
              fontFamily: 'ui-monospace, monospace'
            }}
          >
            <Radio size={11} /> RF ACTIVE
          </span>
        ) : null}

        {vector.atexZone !== 'none' ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 8px',
              borderRadius: 6,
              background: 'rgba(249, 115, 22, 0.18)',
              border: '1px solid rgba(249, 115, 22, 0.45)',
              color: isDark ? '#fb923c' : '#c2410c',
              fontSize: 11,
              fontFamily: 'ui-monospace, monospace'
            }}
          >
            <Flame size={11} /> ATEX {vector.atexZone.toUpperCase()}
          </span>
        ) : null}

        {viewMode === 'hygiene' ? (
          <span
            style={{
              padding: '3px 8px',
              borderRadius: 6,
              background: hudBg,
              border: `1px solid ${hudBorder}`,
              color: textMain,
              fontSize: 10,
              fontFamily: 'ui-monospace, monospace'
            }}
          >
            <span style={{ color: '#10b981' }}>● Gıda Teması</span> ·{' '}
            <span style={{ color: '#f59e0b' }}>● Sıçrama Zonu</span> ·{' '}
            <span style={{ color: '#64748b' }}>● Gıda Dışı</span>
          </span>
        ) : null}

        {viewMode === 'risk' ? (
          <span
            style={{
              padding: '3px 8px',
              borderRadius: 6,
              background: hudBg,
              border: `1px solid ${hudBorder}`,
              color: textMain,
              fontSize: 10,
              fontFamily: 'ui-monospace, monospace'
            }}
          >
            <span style={{ color: '#ef4444' }}>● Kritik/Yüksek</span> ·{' '}
            <span style={{ color: '#f59e0b' }}>● Orta</span> ·{' '}
            <span style={{ color: '#10b981' }}>● Düşük Risk</span>
          </span>
        ) : null}
        </div>
      ) : null}

      {/* Bottom-Right Exploded View Slider */}
      <div
        style={{
          position: 'absolute',
          bottom: 12,
          right: 12,
          width: 245,
          padding: '10px 12px',
          borderRadius: 8,
          background: hudBg,
          border: `1px solid ${hudBorder}`,
          backdropFilter: 'blur(10px)',
          color: textMain
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 6,
            fontSize: 11,
            fontWeight: 600,
            fontFamily: 'ui-monospace, monospace'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <SlidersHorizontal size={12} />
            PATLATILMIŞ GÖRÜNÜM
          </span>
          <span style={{ color: '#3b82f6' }}>{explodePct}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={explodePct}
          aria-label="Exploded View Slider"
          onChange={(e) => setExplodePct(Number(e.target.value))}
          style={{ width: '100%', accentColor: '#2563eb', cursor: 'pointer' }}
        />
        <div style={{ fontSize: 10, color: textMute, marginTop: 4 }}>
          {selectedMeta
            ? `Seçili: ${selectedMeta.id.toUpperCase()}`
            : 'Alt sistem seçin veya klavyeden seçin:'}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
          {(['chassis', 'vessel', 'drive', 'control', 'radio', 'thermal', 'safety_zone'] as SubsystemId[]).map((sid) => (
            <button
              key={sid}
              type="button"
              onClick={() => selectSubsystem(sid)}
              style={{
                padding: '2px 6px',
                borderRadius: 4,
                fontSize: 9.5,
                cursor: 'pointer',
                fontFamily: 'ui-monospace, monospace',
                border: `1px solid ${selectedSubsystem === sid ? '#3b82f6' : hudBorder}`,
                background: selectedSubsystem === sid ? 'rgba(37, 99, 235, 0.22)' : 'transparent',
                color: textMain
              }}
            >
              {sid}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-Left Interactive Raycast Hotspot HUD */}
      {selectedMeta ? (
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: 12,
            zIndex: 10,
            width: 340,
            maxWidth: 'calc(100% - 270px)',
            maxHeight: 'calc(100% - 132px)',
            overflowY: 'auto',
            padding: 12,
            borderRadius: 10,
            background: hudBg,
            border: `1px solid ${hudBorder}`,
            backdropFilter: 'blur(12px)',
            color: textMain,
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.28)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 10,
                  fontFamily: 'ui-monospace, monospace',
                  color: '#3b82f6',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em'
                }}
              >
                <Zap size={11} />
                <span>SUBSYSTEM: {selectedMeta.id}</span>
                <span
                  style={{
                    padding: '1px 6px',
                    borderRadius: 4,
                    background: riskBadgeColors[selectedMeta.riskLevel].bg,
                    color: riskBadgeColors[selectedMeta.riskLevel].fg,
                    fontWeight: 700
                  }}
                >
                  {selectedMeta.riskLevel}
                </span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 3, lineHeight: 1.25 }}>
                {selectedMeta.titleTr}
              </div>
              <div style={{ fontSize: 11, color: textMute, marginTop: 2 }}>
                {selectedMeta.titleEn} • {selectedMeta.materialSpec}
              </div>
            </div>

            <button
              type="button"
              aria-label="Kapat"
              onClick={() => setSelectedSubsystem(null)}
              style={{
                background: 'transparent',
                border: `1px solid ${hudBorder}`,
                borderRadius: 6,
                color: textMute,
                padding: 4,
                cursor: 'pointer',
                lineHeight: 0
              }}
            >
              <X size={13} />
            </button>
          </div>

          {/* Physical Parameters Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 6,
              marginTop: 10,
              padding: 8,
              borderRadius: 6,
              background: isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(241, 245, 249, 0.9)',
              border: `1px solid ${hudBorder}`,
              fontFamily: 'ui-monospace, monospace'
            }}
          >
            <div>
              <div style={{ fontSize: 9, color: textMute }}>BESLEME</div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{vector.voltageAc} Vac</div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: textMute }}>BASINÇ</div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{vector.maxPressureBar.toFixed(1)} bar</div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: textMute }}>SICAKLIK</div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{vector.processTempC} °C</div>
            </div>
            <div>
              <div style={{ fontSize: 9, color: textMute }}>YÜZEY</div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>
                Ra ≤ {dag.haccpPlan.surfaceRoughnessRequirementRaUm.toFixed(1)}
              </div>
            </div>
          </div>

          {/* Active EU Directives & EN Standards */}
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 10, fontFamily: 'ui-monospace, monospace', color: textMute, marginBottom: 4 }}>
              AKTİF AB DİREKTİFLERİ & EN STANDARTLARI
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {selectedMeta.directives.map((d) => (
                <span
                  key={d.code}
                  style={{
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontSize: 10,
                    fontFamily: 'ui-monospace, monospace',
                    background: 'rgba(37, 99, 235, 0.16)',
                    border: '1px solid rgba(37, 99, 235, 0.35)',
                    color: isDark ? '#93c5fd' : '#1d4ed8',
                    fontWeight: 600
                  }}
                >
                  {d.code}
                </span>
              ))}
              {selectedMeta.standards.map((std) => (
                <span
                  key={std}
                  style={{
                    padding: '2px 6px',
                    borderRadius: 4,
                    fontSize: 10,
                    fontFamily: 'ui-monospace, monospace',
                    background: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.12)',
                    border: `1px solid ${hudBorder}`,
                    color: textMain
                  }}
                >
                  {std}
                </span>
              ))}
            </div>
          </div>

          {/* Evidence Locks Summary */}
          <div
            style={{
              marginTop: 10,
              paddingTop: 8,
              borderTop: `1px solid ${hudBorder}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 11,
              fontFamily: 'ui-monospace, monospace'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: textMute }}>
              <Lock size={12} color={selectedMeta.lockedCount > 0 ? '#f59e0b' : '#10b981'} />
              Eşleşen Kanıt Kilidi (Evidence Locks)
            </span>
            <span
              style={{
                fontWeight: 700,
                color: selectedMeta.lockedCount > 0 ? '#f59e0b' : '#10b981'
              }}
            >
              {selectedMeta.lockedCount} Kilitli / {selectedMeta.matchingLocks.length} Toplam
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default MachineDigitalTwin3D;
