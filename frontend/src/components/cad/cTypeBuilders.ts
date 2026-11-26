import * as THREE from 'three';
import type { CTypeLibraryKey } from '@isohaccp/compiler-core';

export type CadSubsystemId =
  | 'chassis'
  | 'vessel'
  | 'drive'
  | 'control'
  | 'radio'
  | 'thermal'
  | 'safety_zone';

export type CadHygieneZoneTag = 'food_zone' | 'splash_zone' | 'non_food_zone';

export interface StudioMaterialProps {
  color: number;
  emissive: number;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
  opacity: number;
  transparent: boolean;
  wireframe: boolean;
}

export function createTaggedMaterial(params: {
  color: number;
  metalness?: number;
  roughness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  opacity?: number;
  transparent?: boolean;
  side?: THREE.Side;
  map?: THREE.Texture;
}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: params.color,
    metalness: params.metalness ?? 0.72,
    roughness: params.roughness ?? 0.3,
    emissive: params.emissive ?? 0x000000,
    emissiveIntensity: params.emissiveIntensity ?? 0,
    opacity: params.opacity ?? 1,
    transparent: params.transparent ?? false,
    side: params.side ?? THREE.FrontSide,
    map: params.map
  });
  return mat;
}

export function registerMesh(
  mesh: THREE.Mesh,
  subsystemId: CadSubsystemId,
  hygieneZone: CadHygieneZoneTag,
  options?: { thermalSensitive?: boolean; skipModeTint?: boolean }
): THREE.Mesh {
  const mat = mesh.material as THREE.MeshStandardMaterial;
  const studio: StudioMaterialProps = {
    color: mat.color.getHex(),
    emissive: mat.emissive.getHex(),
    emissiveIntensity: mat.emissiveIntensity,
    metalness: mat.metalness,
    roughness: mat.roughness,
    opacity: mat.opacity,
    transparent: mat.transparent,
    wireframe: mat.wireframe
  };
  mesh.userData.subsystemId = subsystemId;
  mesh.userData.hygieneZone = hygieneZone;
  mesh.userData.studioStyle = studio;
  mesh.userData.thermalSensitive = options?.thermalSensitive === true;
  mesh.userData.skipModeTint = options?.skipModeTint === true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function tagGroupHierarchy(group: THREE.Object3D, subsystemId: CadSubsystemId) {
  group.userData.subsystemId = subsystemId;
  group.traverse((child) => {
    child.userData.subsystemId = subsystemId;
  });
}

/**
 * Builds distinct parametric 3D CAD sub-assemblies for all 11 specialized C-Type machinery classes.
 */
export function buildCTypeAssemblies(): Record<CTypeLibraryKey, THREE.Group> {
  // 1. CNC / Machine Tool (EN ISO 16090-1:2022)
  const cnc = new THREE.Group();
  cnc.name = 'ctype_cnc_machine_tool';
  for (const xPost of [-1.22, 1.22]) {
    const col = registerMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 2.15, 0.24),
        createTaggedMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.34 })
      ),
      'vessel',
      'non_food_zone'
    );
    col.position.set(xPost, 1.52, -0.35);
    cnc.add(col);
  }
  const crossBeam = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(2.68, 0.22, 0.28),
      createTaggedMaterial({ color: 0x1d4ed8, metalness: 0.6, roughness: 0.32 })
    ),
    'vessel',
    'non_food_zone'
  );
  crossBeam.position.set(0, 2.52, -0.35);
  const spindleHead = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.62, 24),
      createTaggedMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.24 })
    ),
    'vessel',
    'non_food_zone'
  );
  spindleHead.position.set(0, 2.15, -0.1);
  const glazingDoor = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.35, 0.04),
      createTaggedMaterial({ color: 0x38bdf8, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.28 })
    ),
    'vessel',
    'non_food_zone'
  );
  glazingDoor.position.set(0, 1.38, 1.02);
  cnc.add(crossBeam, spindleHead, glazingDoor);
  tagGroupHierarchy(cnc, 'vessel');

  // 2. Packaging Line (EN 415-1 / EN 415-10)
  const packaging = new THREE.Group();
  packaging.name = 'ctype_packaging';
  const filmRoll = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.92, 24),
      createTaggedMaterial({ color: 0x0ea5e9, metalness: 0.25, roughness: 0.45 })
    ),
    'vessel',
    'splash_zone'
  );
  filmRoll.rotation.z = Math.PI / 2;
  filmRoll.position.set(-0.92, 2.05, 0.65);
  const upperJaw = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.14, 0.32),
      createTaggedMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.28 })
    ),
    'vessel',
    'splash_zone',
    { thermalSensitive: true }
  );
  upperJaw.position.set(0.75, 1.38, 0.72);
  const lowerJaw = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.14, 0.32),
      createTaggedMaterial({ color: 0xd97706, metalness: 0.78, roughness: 0.28 })
    ),
    'vessel',
    'splash_zone',
    { thermalSensitive: true }
  );
  lowerJaw.position.set(0.75, 1.12, 0.72);
  const tunnelHood = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.56, 0.96),
      createTaggedMaterial({ color: 0xf59e0b, metalness: 0.35, roughness: 0.4, transparent: true, opacity: 0.42 })
    ),
    'vessel',
    'non_food_zone'
  );
  tunnelHood.position.set(1.18, 1.35, 0.02);
  packaging.add(filmRoll, upperJaw, lowerJaw, tunnelHood);
  tagGroupHierarchy(packaging, 'vessel');

  // 3. Plastic Injection Moulding (EN ISO 20430:2020)
  const injection = new THREE.Group();
  injection.name = 'ctype_plastic_injection';
  for (const ty of [0.85, 1.65]) {
    for (const tz of [-0.55, 0.55]) {
      const tieBar = registerMesh(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.045, 2.25, 16),
          createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 })
        ),
        'vessel',
        'non_food_zone'
      );
      tieBar.rotation.z = Math.PI / 2;
      tieBar.position.set(-0.25, ty, tz);
      injection.add(tieBar);
    }
  }
  const fixedPlaten = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.15, 1.35),
      createTaggedMaterial({ color: 0x1e3a8a, metalness: 0.65, roughness: 0.32 })
    ),
    'vessel',
    'non_food_zone'
  );
  fixedPlaten.position.set(0.65, 1.25, 0);
  const movingPlaten = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 1.12, 1.3),
      createTaggedMaterial({ color: 0x2563eb, metalness: 0.65, roughness: 0.32 })
    ),
    'vessel',
    'non_food_zone'
  );
  movingPlaten.position.set(-0.55, 1.25, 0);
  const heatedBarrel = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 1.15, 20),
      createTaggedMaterial({ color: 0xdc2626, metalness: 0.72, roughness: 0.3 })
    ),
    'vessel',
    'non_food_zone',
    { thermalSensitive: true }
  );
  heatedBarrel.rotation.z = Math.PI / 2;
  heatedBarrel.position.set(1.38, 1.25, 0);
  const hopper = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.1, 0.48, 18),
      createTaggedMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 })
    ),
    'vessel',
    'non_food_zone'
  );
  hopper.position.set(1.62, 1.72, 0);
  injection.add(fixedPlaten, movingPlaten, heatedBarrel, hopper);
  tagGroupHierarchy(injection, 'vessel');

  // 4. Continuous Handling Conveyor (EN 619:2022)
  const conveyor = new THREE.Group();
  conveyor.name = 'ctype_conveyor';
  const deck = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.14, 1.12),
      createTaggedMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.6 })
    ),
    'vessel',
    'splash_zone'
  );
  deck.position.set(0, 0.92, 0);
  for (let i = -5; i <= 5; i++) {
    const roller = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 1.06, 14),
        createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 })
      ),
      'vessel',
      'splash_zone'
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(i * 0.3, 1.01, 0);
    conveyor.add(roller);
  }
  for (const zSide of [-0.6, 0.6]) {
    const sideRail = registerMesh(
      new THREE.Mesh(
        new THREE.BoxGeometry(3.45, 0.22, 0.05),
        createTaggedMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.35 })
      ),
      'vessel',
      'non_food_zone'
    );
    sideRail.position.set(0, 1.06, zSide);
    conveyor.add(sideRail);
  }
  const pullWire = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 3.35, 10),
      createTaggedMaterial({ color: 0xef4444, metalness: 0.3, roughness: 0.4, emissive: 0x991b1b, emissiveIntensity: 0.45 })
    ),
    'vessel',
    'non_food_zone'
  );
  pullWire.rotation.z = Math.PI / 2;
  pullWire.position.set(0, 1.22, 0.66);
  conveyor.add(deck, pullWire);
  tagGroupHierarchy(conveyor, 'vessel');

  // 5. Food Processing Line (EN 453 / EN 454 / EN 1672-2)
  const foodLine = new THREE.Group();
  foodLine.name = 'ctype_food_line';
  const cipRing = registerMesh(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.036, 14, 36),
      createTaggedMaterial({ color: 0x10b981, metalness: 0.82, roughness: 0.2 })
    ),
    'vessel',
    'food_zone'
  );
  cipRing.rotation.x = Math.PI / 2;
  cipRing.position.set(0, 2.15, 0);
  const hopperFunnel = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.18, 0.52, 24),
      createTaggedMaterial({ color: 0xdbeafe, metalness: 0.88, roughness: 0.16 })
    ),
    'vessel',
    'food_zone'
  );
  hopperFunnel.position.set(0.88, 2.28, 0.42);
  foodLine.add(cipRing, hopperFunnel);
  tagGroupHierarchy(foodLine, 'vessel');

  // 6. Industrial Robot / Cobot Cell (EN ISO 10218-1 / ISO/TS 15066)
  const robotCobot = new THREE.Group();
  robotCobot.name = 'ctype_robot_cobot';
  const pedestal = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 0.68, 24),
      createTaggedMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.35 })
    ),
    'vessel',
    'non_food_zone'
  );
  pedestal.position.set(0, 0.85, 0.45);
  const lowerArm = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.92, 0.18),
      createTaggedMaterial({ color: 0xf97316, metalness: 0.55, roughness: 0.32 })
    ),
    'vessel',
    'non_food_zone'
  );
  lowerArm.rotation.z = -0.32;
  lowerArm.position.set(-0.15, 1.56, 0.45);
  const wristLink = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.78, 16),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.22 })
    ),
    'vessel',
    'non_food_zone'
  );
  wristLink.rotation.z = 1.1;
  wristLink.position.set(0.22, 1.98, 0.45);
  const scannerRing = registerMesh(
    new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.025, 10, 44),
      createTaggedMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 0.6, transparent: true, opacity: 0.65 })
    ),
    'safety_zone',
    'non_food_zone'
  );
  scannerRing.rotation.x = Math.PI / 2;
  scannerRing.position.set(0, 0.56, 0.2);
  robotCobot.add(pedestal, lowerArm, wristLink, scannerRing);
  tagGroupHierarchy(robotCobot, 'vessel');

  // 7. Hydraulic / Mechanical Press (EN ISO 16092-1 / 16092-3)
  const press = new THREE.Group();
  press.name = 'ctype_press';
  const crown = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.48, 1.15),
      createTaggedMaterial({ color: 0x1e3a8a, metalness: 0.68, roughness: 0.32 })
    ),
    'vessel',
    'non_food_zone'
  );
  crown.position.set(0, 2.52, 0);
  const bolster = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 0.28, 1.1),
      createTaggedMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.28 })
    ),
    'vessel',
    'non_food_zone'
  );
  bolster.position.set(0, 0.92, 0);
  const upperRam = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.34, 0.88),
      createTaggedMaterial({ color: 0xf59e0b, metalness: 0.62, roughness: 0.28 })
    ),
    'vessel',
    'non_food_zone'
  );
  upperRam.position.set(0, 1.85, 0);
  for (const xCol of [-0.88, 0.88]) {
    const tiePost = registerMesh(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.45, 16),
        createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 })
      ),
      'vessel',
      'non_food_zone'
    );
    tiePost.position.set(xCol, 1.68, 0.45);
    press.add(tiePost);
  }
  const lightCurtain = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.82, 0.02),
      createTaggedMaterial({ color: 0xef4444, transparent: true, opacity: 0.22, emissive: 0xdc2626, emissiveIntensity: 0.35 })
    ),
    'safety_zone',
    'non_food_zone'
  );
  lightCurtain.position.set(0, 1.42, 0.72);
  press.add(crown, bolster, upperRam, lightCurtain);
  tagGroupHierarchy(press, 'vessel');

  // 8. Shredder / Granulator (EN 12012-1:2018)
  const shredder = new THREE.Group();
  shredder.name = 'ctype_shredder';
  const cuttingBox = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.72, 1.12),
      createTaggedMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 })
    ),
    'vessel',
    'non_food_zone'
  );
  cuttingBox.position.set(0, 1.08, 0);
  const tallHopper = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.56, 0.88, 4),
      createTaggedMaterial({ color: 0xd97706, metalness: 0.55, roughness: 0.38 })
    ),
    'vessel',
    'non_food_zone'
  );
  tallHopper.rotation.y = Math.PI / 4;
  tallHopper.position.set(0, 1.88, 0);
  shredder.add(cuttingBox, tallHopper);
  tagGroupHierarchy(shredder, 'vessel');

  // 9. Liquid Pump Unit (EN 13951 / EN 809)
  const liquidPump = new THREE.Group();
  liquidPump.name = 'ctype_liquid_pump';
  const voluteCasing = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.32, 24),
      createTaggedMaterial({ color: 0x0284c7, metalness: 0.78, roughness: 0.25 })
    ),
    'vessel',
    'splash_zone'
  );
  voluteCasing.rotation.z = Math.PI / 2;
  voluteCasing.position.set(-0.28, 1.05, 0.48);
  const dischargePipe = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.78, 18),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 })
    ),
    'vessel',
    'food_zone'
  );
  dischargePipe.position.set(-0.28, 1.56, 0.48);
  const couplingGuard = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.28, 0.28),
      createTaggedMaterial({ color: 0xf59e0b, metalness: 0.45, roughness: 0.35 })
    ),
    'drive',
    'non_food_zone'
  );
  couplingGuard.position.set(0.16, 1.05, 0.48);
  liquidPump.add(voluteCasing, dischargePipe, couplingGuard);
  tagGroupHierarchy(liquidPump, 'vessel');

  // 10. Centrifuge / Separator (EN 12505 / EN 12547)
  const centrifuge = new THREE.Group();
  centrifuge.name = 'ctype_centrifuge';
  const outerBowl = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.82, 28),
      createTaggedMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 })
    ),
    'vessel',
    'food_zone'
  );
  outerBowl.position.set(0, 1.25, 0.2);
  const lidLock = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.12, 0.22),
      createTaggedMaterial({ color: 0xef4444, metalness: 0.5, roughness: 0.35 })
    ),
    'vessel',
    'splash_zone'
  );
  lidLock.position.set(0.62, 1.68, 0.2);
  centrifuge.add(outerBowl, lidLock);
  tagGroupHierarchy(centrifuge, 'vessel');

  // 11. Commercial Kitchen / Process Appliance (EN 60335-1 / 2-64)
  const commercialAppliance = new THREE.Group();
  commercialAppliance.name = 'ctype_commercial_appliance';
  const stainlessCabinet = registerMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 1.02, 0.95),
      createTaggedMaterial({ color: 0xcbd5e1, metalness: 0.86, roughness: 0.22 })
    ),
    'vessel',
    'splash_zone',
    { thermalSensitive: true }
  );
  stainlessCabinet.position.set(0, 1.15, 0.25);
  const interlockedChute = registerMesh(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.44, 20),
      createTaggedMaterial({ color: 0x10b981, metalness: 0.72, roughness: 0.22 })
    ),
    'vessel',
    'food_zone'
  );
  interlockedChute.position.set(0.28, 1.84, 0.32);
  commercialAppliance.add(stainlessCabinet, interlockedChute);
  tagGroupHierarchy(commercialAppliance, 'vessel');

  return {
    cnc_machine_tool: cnc,
    packaging,
    plastic_injection: injection,
    conveyor,
    food_line: foodLine,
    robot_cobot: robotCobot,
    press,
    shredder,
    liquid_pump: liquidPump,
    centrifuge,
    commercial_appliance: commercialAppliance
  };
}
