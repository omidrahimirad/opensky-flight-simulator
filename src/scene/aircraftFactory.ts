import * as THREE from 'three';
import type { AircraftDefinition } from '../types';

const pearl = new THREE.MeshPhysicalMaterial({
  color: 0xf5f1e8,
  roughness: 0.28,
  metalness: 0.08,
  clearcoat: 0.58,
  clearcoatRoughness: 0.2,
  flatShading: false,
});
const underside = new THREE.MeshPhysicalMaterial({
  color: 0xbac9ce,
  roughness: 0.43,
  metalness: 0.1,
  clearcoat: 0.24,
  clearcoatRoughness: 0.32,
});
const dark = new THREE.MeshStandardMaterial({ color: 0x101921, roughness: 0.25, metalness: 0.42 });
const glass = new THREE.MeshPhysicalMaterial({
  color: 0x123c52,
  emissive: 0x061b29,
  emissiveIntensity: 0.34,
  roughness: 0.08,
  metalness: 0.22,
  clearcoat: 1,
  clearcoatRoughness: 0.06,
});
const tire = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.9 });
const metal = new THREE.MeshStandardMaterial({ color: 0xaeb8c0, roughness: 0.24, metalness: 0.82 });
const propellerMaterial = new THREE.MeshStandardMaterial({ color: 0x18242b, roughness: 0.25, metalness: 0.55 });
const panelLine = new THREE.MeshStandardMaterial({
  color: 0x667983,
  roughness: 0.46,
  metalness: 0.38,
  transparent: true,
  opacity: 0.42,
});

function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position?: [number, number, number],
  rotation?: [number, number, number],
): THREE.Mesh {
  const item = new THREE.Mesh(geometry, material);
  if (position) item.position.set(...position);
  if (rotation) item.rotation.set(...rotation);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

function createWingGeometry(halfSpan: number, rootChord: number, tipChord: number, sweep: number, thickness: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const sections = 20, profile = 40;
  for (let i = 0; i <= sections; i++) {
    const signed = i / sections * 2 - 1;
    const t = Math.abs(signed);
    const chord = THREE.MathUtils.lerp(rootChord, tipChord, t) * (t > 0.95 ? THREE.MathUtils.lerp(1, 0.12, (t - 0.95) / 0.05) : 1);
    for (let j = 0; j < profile; j++) {
      const angle = j / profile * Math.PI * 2;
      const u = (1 - Math.cos(angle)) / 2;
      const foil = 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u*u + 0.2843 * u**3 - 0.1036 * u**4);
      positions.push(signed * halfSpan, t * halfSpan * 0.035 + Math.sign(Math.sin(angle)) * foil * thickness * 1.65 * (1 - t * 0.65), sweep * t + (u - 0.5) * chord);
    }
  }
  for (let i = 0; i < sections; i++) for (let j = 0; j < profile; j++) {
    const a = i * profile + j, b = i * profile + (j + 1) % profile;
    indices.push(a, b, a + profile, b, b + profile, a + profile);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Continuous loft: nose, pressure cabin and tapered tail are one smooth shell.
function fuselageProfile(t: number): number {
  if (t < 0.18) return Math.sqrt(Math.max(0.0001, 1 - ((t - 0.18) / 0.18) ** 2));
  if (t < 0.68) return 1;
  return Math.max(0.012, Math.cos((t - 0.68) / 0.32 * Math.PI / 2));
}

function fuselagePoint(length: number, radius: number, t: number, angle: number, offset = 0): THREE.Vector3 {
  const r = radius * fuselageProfile(t) + offset;
  return new THREE.Vector3(Math.sin(angle) * r, Math.cos(angle) * r * 0.91 + Math.max(0, t - 0.68) * radius * 0.55, (t - 0.5) * (length + radius * 2));
}

function shellPatch(length: number, radius: number, t0: number, t1: number, a0: number, a1: number, offset: number, rows = 24, cols = 16): THREE.BufferGeometry {
  const vertices: number[] = [], indices: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const p = fuselagePoint(length, radius, THREE.MathUtils.lerp(t0, t1, i / rows), THREE.MathUtils.lerp(a0, a1, j / cols), offset);
    vertices.push(p.x, p.y, p.z);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + cols + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createFinGeometry(height: number, rootChord: number, tipChord: number, sweep: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-rootChord / 2, 0);
  shape.lineTo(rootChord / 2, 0);
  shape.lineTo(sweep + tipChord / 2, height);
  shape.lineTo(sweep - tipChord / 2, height);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 });
  geometry.translate(0, 0, -thickness / 2);
  geometry.rotateY(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function createRudderGeometry(
  height: number,
  rootChord: number,
  tipChord: number,
  sweep: number,
  thickness: number,
): THREE.BufferGeometry {
  const rootTrailing = rootChord / 2;
  const tipTrailing = sweep + tipChord / 2;
  const shape = new THREE.Shape();
  shape.moveTo(rootTrailing - rootChord * 0.28, height * 0.07);
  shape.lineTo(rootTrailing, height * 0.07);
  shape.lineTo(tipTrailing, height * 0.92);
  shape.lineTo(tipTrailing - tipChord * 0.62, height * 0.92);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1 });
  geometry.translate(0, 0, -thickness / 2);
  geometry.rotateY(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function addFuselage(group: THREE.Group, accent: THREE.Material, length: number, radius: number, windowCount: number): void {
  const patch = (mat: THREE.Material, t0: number, t1: number, a0: number, a1: number, offset = 0.012, rows = 24, cols = 16) => {
    const item = mesh(shellPatch(length, radius, t0, t1, a0, a1, offset, rows, cols), mat);
    item.castShadow = offset === 0;
    group.add(item);
  };
  patch(pearl, 0, 1, -Math.PI, Math.PI, 0, 72, 80);
  patch(underside, 0.015, 0.99, 1.92, 4.36, 0.009, 60, 30);
  patch(accent, 0.025, 0.96, 1.72, 4.56, 0.018, 64, 32);
  for (const side of [-1, 1]) {
    const a = side * 1.62;
    patch(dark, 0.12, 0.91, a - 0.028, a + 0.028, 0.023, 50, 3);
    // Separate curved windshield panes, with the white shell forming the frame.
    patch(glass, 0.09, 0.205, side < 0 ? -0.70 : 0.035, side < 0 ? -0.035 : 0.70, 0.019, 14, 12);
    patch(glass, 0.205, 0.28, side < 0 ? -1.22 : 0.76, side < 0 ? -0.76 : 1.22, 0.019, 10, 10);
    for (let i = 0; i < windowCount; i++) {
      const t = 0.33 + i * (0.33 / Math.max(1, windowCount - 1));
      const width = windowCount <= 3 ? 0.027 : 0.013;
      const angle = side * 1.20;
      patch(panelLine, t - width - 0.003, t + width + 0.003, angle - 0.19, angle + 0.19, 0.019, 5, 8);
      patch(glass, t - width, t + width, angle - 0.145, angle + 0.145, 0.025, 5, 8);
    }
    const doorAngle = side * 1.46;
    patch(panelLine, 0.69, 0.745, doorAngle - 0.49, doorAngle + 0.49, 0.017, 8, 12);
    patch(pearl, 0.692, 0.743, doorAngle - 0.46, doorAngle + 0.46, 0.024, 8, 12);
  }
}

function addTail(group: THREE.Group, accent: THREE.Material, z: number, size: number): void {
  const horizontal = mesh(createWingGeometry(size * 1.9, size * 0.82, size * 0.28, size * 0.3, 0.11), pearl, [0, 0.42, z]);
  const elevator = mesh(
    createWingGeometry(size * 1.72, size * 0.2, size * 0.12, size * 0.29, 0.125),
    underside,
    [0, 0.42, z + size * 0.37],
  );
  const fairing = mesh(
    createFinGeometry(size * 0.6, size * 1.16, size * 0.36, size * 0.23, 0.3),
    pearl,
    [0, 0.16, z - size * 0.13],
  );
  const finHeight = size * 1.55;
  const rootChord = size * 1.25;
  const tipChord = size * 0.36;
  const sweep = size * 0.46;
  const fin = mesh(createFinGeometry(finHeight, rootChord, tipChord, sweep, 0.17), accent, [0, 0.32, z + size * 0.08]);
  const rudder = mesh(
    createRudderGeometry(finHeight, rootChord, tipChord, sweep, 0.185),
    pearl,
    [0, 0.32, z + size * 0.08],
  );
  const tailLight = mesh(
    new THREE.SphereGeometry(size * 0.075, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xf7fbff }),
    [0, 0.36 + finHeight, z + size * 0.08 + sweep],
  );
  tailLight.name = 'navigation-light';
  group.add(horizontal, elevator, fairing, fin, rudder, tailLight);
}

function addWingDetails(group: THREE.Group, accent: THREE.Material, halfSpan: number, z: number): void {
  for (const side of [-1, 1]) {
    const fairing = mesh(new THREE.SphereGeometry(1, 16, 10), underside, [side * halfSpan * 0.4, -0.11, z + 0.55]);
    fairing.scale.set(0.12, 0.12, 0.45);
    const winglet = mesh(createFinGeometry(halfSpan * 0.055, 0.30, 0.12, 0.15, 0.045), accent, [side * halfSpan * 0.97, halfSpan * 0.035, z + 0.38]);
    group.add(fairing, winglet);
  }
}

function addPropeller(group: THREE.Group, position: [number, number, number], radius: number, accent: THREE.Material): THREE.Group {
  const propeller = new THREE.Group();
  propeller.name = 'propeller';
  const disc = mesh(
    new THREE.CircleGeometry(radius, 32),
    new THREE.MeshBasicMaterial({ color: 0xa9d8e8, transparent: true, opacity: 0.075, depthWrite: false }),
  );
  disc.castShadow = false;
  disc.receiveShadow = false;
  propeller.add(disc);
  const bladeGeometry = new THREE.BoxGeometry(radius * 0.11, radius * 0.92, 0.045);
  for (let index = 0; index < 3; index += 1) {
    const arm = new THREE.Group();
    arm.rotation.z = (index / 3) * Math.PI * 2;
    arm.add(
      mesh(bladeGeometry, propellerMaterial, [0, radius * 0.42, 0.025]),
      mesh(new THREE.BoxGeometry(radius * 0.12, radius * 0.2, 0.052), accent, [0, radius * 0.82, 0.03]),
    );
    propeller.add(arm);
  }
  const spinner = mesh(new THREE.ConeGeometry(radius * 0.2, radius * 0.48, 14), metal, [0, 0, -0.18], [-Math.PI / 2, 0, 0]);
  propeller.add(spinner);
  propeller.position.set(...position);
  group.add(propeller);
  return propeller;
}

function addTurbopropEngine(group: THREE.Group, x: number, y: number, z: number, scale: number, accent: THREE.Material): void {
  const pylon = mesh(new THREE.BoxGeometry(0.62 * scale, 0.38 * scale, 1.1 * scale), underside, [x, y + 0.38 * scale, z + 0.18 * scale]);
  const nacelle = mesh(
    new THREE.CylinderGeometry(0.38 * scale, 0.58 * scale, 2.15 * scale, 32, 4),
    pearl,
    [x, y, z],
    [Math.PI / 2, 0, 0],
  );
  const cowling = mesh(new THREE.TorusGeometry(0.55 * scale, 0.09 * scale, 8, 18), dark, [x, y, z - 1.08 * scale]);
  const intake = mesh(new THREE.CircleGeometry(0.46 * scale, 32), dark, [x, y, z - 1.1 * scale], [0, Math.PI, 0]);
  group.add(pylon, nacelle, cowling, intake);
  addPropeller(group, [x, y, z - 1.32 * scale], 1.25 * scale, accent);
}

function addJetEngine(group: THREE.Group, x: number, y: number, z: number, scale: number): void {
  const engine = mesh(
    new THREE.CylinderGeometry(0.34 * scale, 0.48 * scale, 2.25 * scale, 40, 4, true),
    pearl,
    [x, y, z],
    [Math.PI / 2, 0, 0],
  );
  const intake = mesh(new THREE.TorusGeometry(0.46 * scale, 0.075 * scale, 8, 20), metal, [x, y, z - 1.12 * scale]);
  const fan = mesh(new THREE.CircleGeometry(0.38 * scale, 32), dark, [x, y, z - 0.94 * scale], [0, Math.PI, 0]);
  const exhaust = mesh(new THREE.CylinderGeometry(0.28 * scale, 0.34 * scale, 0.34 * scale, 14), dark, [x, y, z + 1.18 * scale], [
    Math.PI / 2,
    0,
    0,
  ]);
  group.add(engine, intake, fan, exhaust);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    group.add(mesh(new THREE.BoxGeometry(0.055 * scale, 0.30 * scale, 0.025), metal, [x + Math.sin(angle) * 0.19 * scale, y + Math.cos(angle) * 0.19 * scale, z - 0.97 * scale], [0, 0, -angle + 0.25]));
  }
}

interface GearPosition {
  x: number;
  y: number;
  z: number;
  double?: boolean;
}

function addGear(group: THREE.Group, definition: AircraftDefinition, positions: GearPosition[], wheelRadius = 0.27): void {
  const wheelGeometry = new THREE.TorusGeometry(wheelRadius * 0.72, wheelRadius * 0.28, 12, 28);
  positions.forEach(({ x, z, double }) => {
    const assembly = new THREE.Group();
    const strut = mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.92, 8), metal, [0, -0.18, 0]);
    assembly.add(strut);
    const offsets = double ? [-0.17, 0.17] : [0];
    offsets.forEach((zOffset) => {
      assembly.add(mesh(wheelGeometry, tire, [0, -0.68, zOffset], [0, Math.PI / 2, 0]));
      assembly.add(mesh(new THREE.CylinderGeometry(wheelRadius * 0.55, wheelRadius * 0.55, 0.13, 20), metal, [0, -0.68, zOffset], [0, 0, Math.PI / 2]));
    });
    const door = mesh(new THREE.BoxGeometry(0.08, 0.48, 0.32), underside, [Math.sign(x || 1) * 0.12, -0.18, 0]);
    assembly.add(door);
    assembly.position.set(x, -definition.gearHeight + wheelRadius + 0.68, z);
    group.add(assembly);
  });
  group.userData.gearHeight = definition.gearHeight;
}

function createSkylark(definition: AircraftDefinition, accent: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  addFuselage(group, accent, 7.4, 0.7, 3);
  const wing = mesh(createWingGeometry(5.05, 1.55, 0.62, 0.45, 0.17), pearl, [0, 0.08, -0.15]);
  group.add(wing);
  addWingDetails(group, accent, 5.05, -0.15);
  addTail(group, accent, 4.05, 1.05);
  addTurbopropEngine(group, 0, 0.06, -3.68, 0.68, accent);
  addGear(
    group,
    definition,
    [
      { x: -1.38, y: -0.72, z: 0.72 },
      { x: 1.38, y: -0.72, z: 0.72 },
      { x: 0, y: -0.69, z: -2.72 },
    ],
    0.25,
  );
  return group;
}

function createHorizon(definition: AircraftDefinition, accent: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  addFuselage(group, accent, 12.4, 0.96, 8);
  const wing = mesh(createWingGeometry(7.45, 2.1, 0.72, 0.95, 0.22), pearl, [0, 0.1, -0.15]);
  group.add(wing);
  addWingDetails(group, accent, 7.45, -0.15);
  addTail(group, accent, 6.55, 1.48);
  addTurbopropEngine(group, -3.35, -0.02, -0.55, 1, accent);
  addTurbopropEngine(group, 3.35, -0.02, -0.55, 1, accent);
  addGear(
    group,
    definition,
    [
      { x: -2.72, y: -0.86, z: 0.62, double: true },
      { x: 2.72, y: -0.86, z: 0.62, double: true },
      { x: 0, y: -0.82, z: -4.65, double: true },
    ],
    0.3,
  );
  return group;
}

function createSwift(definition: AircraftDefinition, accent: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  addFuselage(group, accent, 10.7, 0.81, 5);
  const wing = mesh(createWingGeometry(5.65, 2.28, 0.46, 1.5, 0.17), pearl, [0, 0, 0.18]);
  group.add(wing);
  addWingDetails(group, accent, 5.65, 0.18);
  addTail(group, accent, 5.85, 1.28);
  addJetEngine(group, -1.18, 0.08, 3.48, 0.95);
  addJetEngine(group, 1.18, 0.08, 3.48, 0.95);
  addGear(
    group,
    definition,
    [
      { x: -1.48, y: -0.75, z: 0.82 },
      { x: 1.48, y: -0.75, z: 0.82 },
      { x: 0, y: -0.72, z: -3.68 },
    ],
    0.26,
  );
  return group;
}

export function createAircraft(definition: AircraftDefinition): THREE.Group {
  const accent = new THREE.MeshPhysicalMaterial({
    color: definition.accent,
    roughness: 0.24,
    metalness: 0.2,
    clearcoat: 0.64,
    clearcoatRoughness: 0.18,
    flatShading: false,
  });
  const aircraft =
    definition.id === 'skylark'
      ? createSkylark(definition, accent)
      : definition.id === 'horizon'
        ? createHorizon(definition, accent)
        : createSwift(definition, accent);
  aircraft.name = definition.name;
  const wingTip = definition.id === 'horizon' ? 7.42 : definition.id === 'swift' ? 5.62 : 5.02;
  const wingZ = definition.id === 'swift' ? 0.52 : 0.2;
  const redLight = mesh(
    new THREE.SphereGeometry(0.13, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3545 }),
    [-wingTip, 0.16, wingZ],
  );
  const greenLight = mesh(
    new THREE.SphereGeometry(0.13, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x43f5a0 }),
    [wingTip, 0.16, wingZ],
  );
  const landingLight = mesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff4ce }),
    [0, -0.45, definition.id === 'horizon' ? -5.85 : definition.id === 'swift' ? -4.95 : -3.65],
  );
  redLight.name = 'navigation-light';
  greenLight.name = 'navigation-light';
  landingLight.name = 'navigation-light';
  aircraft.add(redLight, greenLight, landingLight);
  aircraft.scale.setScalar(definition.scale);
  aircraft.userData.definition = definition;
  return aircraft;
}

export function animateAircraftParts(aircraft: THREE.Object3D, speed: number): void {
  aircraft.traverse((object) => {
    if (object.name === 'propeller') object.rotation.z += speed;
  });
}

export function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh) && !(child instanceof THREE.Points)) return;
    child.geometry.dispose();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach((material) => {
      if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
      material.dispose();
    });
  });
}
