import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, lerp, pick, randRange, seededRandom } from './utils.js';

export const CHUNK_LENGTH = 32;
export const ROAD_HALF = 4.2;
export const LANE_SPACING = 2.65;

export function roadCenter(s) {
  return (
    Math.sin(s * 0.02) * 9.2 +
    Math.sin(s * 0.0078 + 1.8) * 5.1 +
    Math.sin(s * 0.052 + 0.4) * 1.15
  );
}

export function roadSlope(s) {
  return (
    Math.cos(s * 0.02) * 9.2 * 0.02 +
    Math.cos(s * 0.0078 + 1.8) * 5.1 * 0.0078 +
    Math.cos(s * 0.052 + 0.4) * 1.15 * 0.052
  );
}

export function roadAngle(s) {
  return Math.atan2(roadSlope(s), 1);
}

export function roadPoint(s, lateral = 0) {
  const a = roadAngle(s);
  return new THREE.Vector3(
    roadCenter(s) + Math.cos(a) * lateral,
    0,
    s - Math.sin(a) * lateral
  );
}

export function laneX(lane) {
  return lane * LANE_SPACING;
}

function sideTransform(s, side, offset) {
  const a = roadAngle(s);
  const x = roadCenter(s) + Math.cos(a) * offset * side;
  const z = s - Math.sin(a) * offset * side;
  const rotation = a + (side > 0 ? Math.PI : 0);
  return { x, z, rotation };
}

function addBox(parent, w, h, d, x, y, z, material, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, rt, rb, h, x, y, z, material, segments = 8, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

function addPlane(parent, w, h, x, y, z, material, rx = 0, ry = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0);
  parent.add(mesh);
  return mesh;
}

function makeRibbonGeometry(base, length, leftOffset, rightOffset, y, uScale = 14) {
  const steps = 10;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const s = base + t * length;
    const a = roadAngle(s);
    const cx = roadCenter(s);
    const rx = Math.cos(a);
    const rz = -Math.sin(a);
    positions.push(cx + rx * leftOffset, y, s + rz * leftOffset);
    positions.push(cx + rx * rightOffset, y, s + rz * rightOffset);
    uvs.push(leftOffset / uScale, s / uScale);
    uvs.push(rightOffset / uScale, s / uScale);
    if (i < steps) {
      const k = i * 2;
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeFlagLine(s, height, span, width, materials, lib, sag = 0.7) {
  const group = new THREE.Group();
  const center = roadCenter(s);
  const a = roadAngle(s);
  const first = new THREE.Vector3(center - Math.cos(a) * span, height, s + Math.sin(a) * span);
  const last = new THREE.Vector3(center + Math.cos(a) * span, height, s - Math.sin(a) * span);
  const ropePositions = [];
  for (let i = 0; i <= 12; i += 1) {
    const t = i / 12;
    const p = first.clone().lerp(last, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    ropePositions.push(p.x, p.y, p.z);
  }
  const ropeGeo = new THREE.BufferGeometry();
  ropeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ropePositions, 3));
  const rope = new THREE.Line(
    ropeGeo,
    new THREE.LineBasicMaterial({ color: 0x3a2c22, transparent: true, opacity: 0.7 })
  );
  group.add(rope);

  const positions = [];
  const colors = [];
  const flagColors = [0x2d74c4, 0xe8e4d8, 0xc43f31, 0x3f8b54, 0xe6b43a];
  const baseColors = flagColors.map((c) => new THREE.Color(c));
  const tangent = last.clone().sub(first).normalize();
  const perp = new THREE.Vector3(-tangent.z, 0, tangent.x);
  const flagCount = 14;
  for (let i = 0; i < flagCount; i += 1) {
    const t = (i + 1) / (flagCount + 1);
    const p = first.clone().lerp(last, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    const fw = width;
    const fh = width * 1.4;
    const flap = Math.sin(i * 1.7 + s) * 0.18;
    const a0 = p.clone().addScaledVector(tangent, -fw / 2);
    const a1 = p.clone().addScaledVector(tangent, fw / 2);
    const a2 = p.clone().addScaledVector(tangent, fw / 2 + flap);
    a2.y -= fh;
    const a3 = p.clone().addScaledVector(tangent, -fw / 2 + flap);
    a3.y -= fh * 0.94;
    const color = baseColors[i % baseColors.length];
    const verts = [a0, a1, a2, a0, a2, a3];
    for (const v of verts) {
      positions.push(v.x, v.y, v.z);
      colors.push(color.r, color.g, color.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, materials.flag);
  group.add(mesh);
  if (lib) group.userData.flagMesh = mesh;
  return group;
}

function buildNewariHouse(rng, mats, lib, forcedWidth = null) {
  const g = new THREE.Group();
  const depth = randRange(rng, 4.4, 5.2);
  const width = forcedWidth ?? randRange(rng, 6.3, 8.5);
  const floors = rng() < 0.4 ? 3 : 2;
  const floorH = 2.25;
  const bodyH = floors * floorH;
  const brick = pick(rng, mats.brick);
  const roofMat = rng() < 0.35 ? mats.roofAlt : mats.roof;

  addBox(g, depth + 0.55, 0.7, width + 0.45, 0, 0.35, 0, mats.stone);
  addBox(g, depth, bodyH, width, 0, 0.7 + bodyH / 2, 0, brick);
  addBox(g, depth + 0.1, 0.16, width + 0.15, 0, 0.72 + bodyH, 0, mats.woodDark);

  const front = depth / 2 + 0.03;
  const doorLit = rng() < 0.65;
  addPlane(g, 1.15, 2.02, front + 0.01, 1.78, 0, doorLit ? mats.windowLit : mats.windowDark, 0, Math.PI / 2);
  addBox(g, 0.18, 2.25, 0.22, front + 0.06, 1.82, -0.72, mats.woodDark);
  addBox(g, 0.18, 2.25, 0.22, front + 0.06, 1.82, 0.72, mats.woodDark);
  addBox(g, 0.18, 0.18, 1.65, front + 0.08, 2.9, 0, mats.woodDark);

  for (let f = 0; f < floors; f += 1) {
    const y = 0.7 + f * floorH;
    addBox(g, 0.17, 0.2, width + 0.12, front + 0.07, y + 0.04, 0, mats.woodDark);
    addBox(g, 0.17, 0.18, width + 0.12, front + 0.07, y + floorH - 0.1, 0, mats.wood);
    const cols = rng() < 0.5 ? 2 : 3;
    for (let c = 0; c < cols; c += 1) {
      const z = cols === 2 ? (c === 0 ? -width * 0.24 : width * 0.24) : (c - 1) * width * 0.27;
      const lit = rng() < 0.42;
      addPlane(
        g,
        cols === 3 ? 0.88 : 1.02,
        1.25,
        front + 0.08,
        y + 1.12,
        z,
        lit ? mats.windowLit : mats.windowDark,
        0,
        Math.PI / 2
      );
      addBox(g, 0.12, 1.45, 1.24, front + 0.13, y + 1.12, z, mats.woodDark);
    }
    if (rng() < 0.55) {
      const sideLit = rng() < 0.35;
      for (const side of [-1, 1]) {
        addPlane(
          g,
          width * 0.2,
          0.9,
          0.8,
          y + 1.1,
          side * (width / 2 + 0.02),
          sideLit ? mats.windowLit : mats.windowDark,
          0,
          side > 0 ? 0 : Math.PI
        );
      }
    }
  }

  // Carved balcony
  if (rng() < 0.58 && floors > 1) {
    const by = 0.7 + floorH;
    addBox(g, 1.15, 0.16, width * 0.62, front + 0.6, by, 0, mats.woodDark);
    addBox(g, 0.14, 0.85, width * 0.62, front + 1.15, by + 0.45, 0, mats.wood);
    addBox(g, 0.12, 0.9, 0.12, front + 1.15, by + 0.45, -width * 0.27, mats.woodDark);
    addBox(g, 0.12, 0.9, 0.12, front + 1.15, by + 0.45, width * 0.27, mats.woodDark);
    for (let i = -2; i <= 2; i += 1) {
      addBox(g, 0.1, 0.55, 0.1, front + 1.14, by + 0.32, i * width * 0.11, mats.woodDark);
    }
  }

  // Roof slopes
  const half = depth / 2 + 0.72;
  const rise = 1.18;
  const len = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  const top = 0.7 + bodyH + 0.13;
  for (const side of [-1, 1]) {
    const roof = addBox(
      g,
      len,
      0.14,
      width + 0.45,
      (side * half) / 2,
      top + rise / 2,
      0,
      roofMat,
      0,
      0,
      side > 0 ? -angle : angle
    );
    roof.userData.roof = true;
  }
  addBox(g, 0.32, 0.22, width + 0.55, 0, top + rise + 0.02, 0, mats.woodDark);
  // Overhanging clay tile eaves facing the street
  const tileCount = Math.max(6, Math.floor(width / 0.72));
  for (let i = 0; i < tileCount; i += 1) {
    const tz = -width / 2 + 0.36 + (i / Math.max(1, tileCount - 1)) * (width - 0.72);
    addCylinder(g, 0.12, 0.14, 0.46, half - 0.08, top + 0.03, tz, roofMat, 6, 0, 0, Math.PI / 2 - angle);
  }

  // Tiny rooftop details
  if (rng() < 0.45) {
    addBox(g, 0.55, 0.65, 0.55, -depth * 0.2, top + 0.3, width * 0.22, mats.stoneDark);
    addCylinder(g, 0.12, 0.12, 0.5, -depth * 0.2 + 0.3, top + 0.7, width * 0.22, mats.wood, 6);
  }
  if (rng() < 0.35) {
    addBox(g, 0.22, 0.3, 0.35, 0.2, top + rise + 0.35, -width * 0.2, mats.white);
    addBox(g, 0.2, 0.13, 0.08, 0.2, top + rise + 0.43, -width * 0.2 + 0.18, mats.marigold);
  }
  // Marigold garland above the door
  if (rng() < 0.5) {
    for (let i = -3; i <= 3; i += 1) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.095, 6, 5), mats.marigold);
      m.position.set(front + 0.15, 3.05 - Math.abs(i) * 0.07, i * 0.14);
      g.add(m);
    }
  }
  return g;
}

function buildSnowLodge(rng, mats, lib) {
  const g = new THREE.Group();
  const depth = randRange(rng, 4.4, 5.8);
  const width = randRange(rng, 6.2, 8.4);
  const floors = rng() < 0.5 ? 2 : 1;
  const floorH = 2.3;
  const bodyH = 0.5 + floors * floorH;
  const stone = pick(rng, mats.brick);

  addBox(g, depth + 0.55, 0.6, width + 0.5, 0, 0.3, 0, mats.stoneDark);
  addBox(g, depth, bodyH, width, 0, 0.5 + bodyH / 2, 0, stone);
  addBox(g, depth + 0.1, 0.38, width + 0.1, 0, 1.1, 0, mats.woodDark);
  const front = depth / 2 + 0.04;
  addPlane(g, 1.1, 2, front, 1.75, 0, mats.windowLit, 0, Math.PI / 2);
  addBox(g, 0.16, 2.2, 0.18, front + 0.04, 1.8, -0.68, mats.woodDark);
  addBox(g, 0.16, 2.2, 0.18, front + 0.04, 1.8, 0.68, mats.woodDark);
  for (let f = 0; f < floors; f += 1) {
    const y = 0.75 + f * floorH;
    for (const z of [-width * 0.25, width * 0.25]) {
      addPlane(g, 0.9, 1.0, front + 0.05, y + 1.0, z, rng() < 0.65 ? mats.windowLit : mats.windowDark, 0, Math.PI / 2);
      addBox(g, 0.12, 1.18, 1.06, front + 0.1, y + 1.0, z, mats.woodDark);
    }
  }
  const top = 0.5 + bodyH;
  const half = depth / 2 + 0.55;
  const rise = 0.75;
  const len = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    addBox(g, len, 0.16, width + 1.1, (side * half) / 2, top + rise / 2, 0, mats.roof, 0, 0, side > 0 ? -angle : angle);
    addBox(g, len * 0.96, 0.14, width + 1.16, (side * half) / 2, top + rise / 2 + 0.16, 0, mats.snow, 0, 0, side > 0 ? -angle : angle);
  }
  addBox(g, 0.4, 0.3, width + 1.2, 0, top + rise + 0.17, 0, mats.snow);
  // Snow drift on the base
  addBox(g, depth + 0.65, 0.18, width + 0.6, 0, 0.68, 0, mats.snow);
  if (rng() < 0.5) {
    addCylinder(g, 0.1, 0.15, 3.2, -depth * 0.3, top + 1.6, width * 0.3, mats.wood, 6);
    const flags = makeFlagLine(0, 0, 1, 0.28, mats, lib, 0);
    flags.position.set(-depth * 0.3, top + 3.1, width * 0.3);
    flags.scale.set(0.7, 0.7, 0.7);
    g.add(flags);
  }
  return g;
}

function buildJungleHut(rng, mats) {
  const g = new THREE.Group();
  const depth = randRange(rng, 4.3, 5.2);
  const width = randRange(rng, 5.8, 7.5);
  const lift = randRange(rng, 0.5, 0.95);
  for (const x of [-depth * 0.32, depth * 0.32]) {
    for (const z of [-width * 0.34, width * 0.34]) {
      addCylinder(g, 0.12, 0.16, lift + 0.8, x, lift / 2, z, mats.woodDark, 6);
    }
  }
  addBox(g, depth + 0.35, 0.18, width + 0.4, 0, lift, 0, mats.wood);
  addBox(g, depth, 2.2, width, 0, lift + 1.25, 0, pick(rng, mats.brick));
  const front = depth / 2 + 0.02;
  addPlane(g, 1.0, 1.85, front, lift + 1.2, 0, mats.windowLit, 0, Math.PI / 2);
  for (const z of [-width * 0.26, width * 0.26]) {
    addPlane(g, 0.75, 0.8, front + 0.02, lift + 1.5, z, mats.windowDark, 0, Math.PI / 2);
  }
  const top = lift + 2.45;
  const half = depth / 2 + 0.8;
  const rise = 1.35;
  const len = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    addBox(g, len, 0.18, width + 1.3, (side * half) / 2, top + rise / 2, 0, mats.thatch, 0, 0, side > 0 ? -angle : angle);
  }
  addBox(g, 0.32, 0.25, width + 1.35, 0, top + rise + 0.05, 0, mats.woodDark);
  // Vines
  for (let i = 0; i < 3; i += 1) {
    addCylinder(g, 0.025, 0.02, 1.2 + rng(), -depth * 0.4 + i * 0.3, top - 0.6, width * 0.4, mats.vine, 4);
  }
  return g;
}

function buildStoneHut(rng, mats) {
  const g = new THREE.Group();
  const width = randRange(rng, 4.8, 6.2);
  const depth = randRange(rng, 3.8, 4.6);
  addBox(g, depth, 2.8, width, 0, 1.4, 0, mats.stoneDark);
  addBox(g, depth + 0.35, 0.2, width + 0.35, 0, 2.9, 0, mats.stone);
  addBox(g, depth + 0.2, 0.18, width + 0.2, 0, 2.53, 0, mats.moss);
  addPlane(g, 1, 1.7, depth / 2 + 0.02, 1.2, 0, mats.windowLit, 0, Math.PI / 2);
  addCylinder(g, 0.03, 0.03, 2.5, depth * 0.3, 3.8, width * 0.25, mats.vine, 4);
  return g;
}

function buildPagodaTemple(rng, mats, lib, scale = 1) {
  const g = new THREE.Group();
  addBox(g, 5.2, 0.5, 5.2, 0, 0.25, 0, mats.stoneDark);
  addBox(g, 4.7, 0.5, 4.7, 0, 0.72, 0, mats.stone);
  addBox(g, 4.2, 0.5, 4.2, 0, 1.2, 0, mats.stoneDark);
  addBox(g, 3.4, 2.7, 3.4, 0, 2.8, 0, mats.brick[0]);
  const tiers = 3;
  let y = 4.1;
  for (let i = 0; i < tiers; i += 1) {
    const w = 3.5 - i * 0.45;
    addBox(g, w, 1.35, w, 0, y + 0.65, 0, mats.wood);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCylinder(g, 0.1, 0.12, 1.35, (sx * w) / 2.2, y + 0.65, (sz * w) / 2.2, mats.woodDark, 6);
      }
    }
    const radius = w * 0.93;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(radius, 1.15, 4), mats.roof);
    roof.position.set(0, y + 1.9, 0);
    roof.rotation.y = Math.PI / 4;
    g.add(roof);
    y += 1.33;
  }
  addCylinder(g, 0.28, 0.42, 1.4, 0, y + 0.6, 0, mats.gold, 8);
  addCylinder(g, 0.08, 0.18, 2.8, 0, y + 2.2, 0, mats.gold, 8);
  for (let i = 0; i < 4; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27 - i * 0.03, 0.045, 5, 12), mats.gold);
    ring.position.set(0, y + 1.6 + i * 0.32, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  const bell = addCylinder(g, 0.1, 0.2, 0.3, 0.9, 2.7, 1.6, mats.gold, 8);
  bell.userData.bell = true;
  g.scale.setScalar(scale);
  return g;
}

function buildStupa(rng, mats) {
  const g = new THREE.Group();
  addBox(g, 5.8, 0.55, 5.8, 0, 0.28, 0, mats.stoneDark);
  addBox(g, 5.0, 0.55, 5.0, 0, 0.83, 0, mats.white);
  addBox(g, 4.2, 0.55, 4.2, 0, 1.38, 0, mats.white);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), mats.white);
  dome.position.y = 1.65;
  dome.scale.y = 0.82;
  g.add(dome);
  addBox(g, 1.3, 1.1, 1.3, 0, 3.75, 0, mats.gold);
  // Painted eyes on the harmika, facing across the street.
  for (const side of [-1, 1]) {
    addBox(g, 0.05, 0.27, 0.42, side * 0.67, 3.85, 0, mats.white);
    addBox(g, 0.04, 0.11, 0.12, side * 0.71, 3.85, 0, mats.stoneDark);
  }
  addCylinder(g, 0.12, 0.38, 3.1, 0, 5.7, 0, mats.gold, 8);
  for (let i = 0; i < 7; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36 - i * 0.025, 0.05, 5, 12), mats.gold);
    ring.position.set(0, 4.7 + i * 0.26, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  g.add(makeFlagLine(0, 3.4, 4.3, 0.34, mats, null, 0.45));
  g.scale.setScalar(0.95);
  return g;
}

function buildDharahara(rng, mats) {
  const g = new THREE.Group();
  addBox(g, 5.4, 0.6, 5.4, 0, 0.3, 0, mats.stoneDark);
  addCylinder(g, 1.5, 2.0, 3.2, 0, 2.2, 0, mats.white, 12);
  for (let i = 0; i < 5; i += 1) {
    const y = 4.2 + i * 2.4;
    addCylinder(g, 1.0 - i * 0.1, 1.15 - i * 0.1, 2.0, 0, y, 0, mats.white, 10);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35 - i * 0.12, 0.12, 6, 18), mats.stoneDark);
    ring.position.y = y - 1.0;
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  addCylinder(g, 0.45, 0.65, 1.4, 0, 15.6, 0, mats.white, 8);
  addCylinder(g, 0.15, 0.45, 1.1, 0, 16.8, 0, mats.gold, 8);
  addCylinder(g, 0.03, 0.12, 2.2, 0, 18.2, 0, mats.gold, 6);
  g.scale.setScalar(0.82);
  return g;
}

function buildPalace(rng, mats) {
  const g = new THREE.Group();
  const width = 13;
  addBox(g, 5.4, 0.6, width + 0.4, 0, 0.3, 0, mats.stoneDark);
  addBox(g, 5.0, 4.8, width, 0, 2.9, 0, mats.brick[1]);
  for (let i = 0; i < 4; i += 1) {
    const z = (i - 1.5) * 2.75;
    addPlane(g, 1.3, 1.5, 2.53, 2.1, z, mats.windowLit, 0, Math.PI / 2);
    addPlane(g, 1.2, 1.4, 2.54, 4.0, z, i % 2 ? mats.windowDark : mats.windowLit, 0, Math.PI / 2);
    addBox(g, 0.18, 4.8, 0.18, 2.58, 2.9, z - 1.3, mats.woodDark);
  }
  addBox(g, 6.2, 0.3, width + 1.2, 0.35, 5.55, 0, mats.woodDark);
  addBox(g, 5.8, 0.2, width + 1.6, 0, 5.78, 0, mats.roof);
  addBox(g, 1.6, 0.5, width + 1.7, 2.3, 5.45, 0, mats.wood);
  for (let i = 0; i < 12; i += 1) {
    addCylinder(g, 0.07, 0.09, 0.8, 2.95, 5.55, -width / 2 + i * (width / 11), mats.woodDark, 5);
  }
  return g;
}

function buildShrine(rng, mats) {
  const g = new THREE.Group();
  addBox(g, 4.1, 0.45, 4.1, 0, 0.22, 0, mats.stoneDark);
  addBox(g, 3.5, 0.45, 3.5, 0, 0.68, 0, mats.stone);
  addBox(g, 2.5, 2.1, 2.5, 0, 1.85, 0, mats.brick[2]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(g, 0.13, 0.17, 2.3, sx * 1.15, 2.1, sz * 1.15, mats.wood, 6);
    }
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.0, 4), mats.roof);
  roof.position.y = 3.45;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  addCylinder(g, 0.08, 0.16, 1.8, 0, 4.55, 0, mats.gold, 7);
  addCylinder(g, 0.18, 0.25, 0.4, 0, 3.9, 0, mats.gold, 8);
  g.add(makeFlagLine(0, 2.5, 3.1, 0.3, mats, null, 0.4));
  return g;
}

function buildMonastery(rng, mats) {
  const g = new THREE.Group();
  const width = 12.5;
  addBox(g, 5.4, 0.6, width + 0.5, 0, 0.3, 0, mats.stoneDark);
  addBox(g, 4.8, 4.2, width, 0, 2.8, 0, mats.white);
  addBox(g, 4.9, 0.7, width + 0.1, 0, 4.0, 0, mats.brick[0]);
  for (let i = 0; i < 5; i += 1) {
    const z = (i - 2) * 2.15;
    addPlane(g, 0.95, 1.2, 2.43, 2.1, z, mats.windowLit, 0, Math.PI / 2);
    addBox(g, 0.18, 2.5, 0.16, 2.49, 2.3, z - 0.9, mats.woodDark);
  }
  addBox(g, 5.6, 0.25, width + 1.4, 0, 4.52, 0, mats.snow);
  addBox(g, 5.3, 0.3, width + 1.0, 0, 4.75, 0, mats.gold);
  addBox(g, 3.8, 0.22, 4.4, 0, 5.02, 0, mats.snow);
  addCylinder(g, 0.08, 0.18, 2.4, 0, 6.1, 0, mats.gold, 8);
  g.add(makeFlagLine(0, 4.8, 6.0, 0.35, mats, null, 0.6));
  return g;
}

function buildChorten(rng, mats) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i += 1) {
    addBox(g, 4.2 - i * 0.5, 0.55, 4.2 - i * 0.5, 0, 0.28 + i * 0.55, 0, mats.white);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.white);
  dome.position.y = 1.9;
  dome.scale.y = 0.92;
  g.add(dome);
  addBox(g, 0.8, 0.8, 0.8, 0, 3.35, 0, mats.gold);
  addCylinder(g, 0.07, 0.25, 2.7, 0, 5.0, 0, mats.gold, 7);
  for (let i = 0; i < 5; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25 - i * 0.03, 0.04, 5, 10), mats.gold);
    ring.position.y = 4.2 + i * 0.26;
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  g.add(makeFlagLine(0, 2.3, 3.2, 0.3, mats, null, 0.4));
  return g;
}

function buildPrayerWheelWall(rng, mats) {
  const g = new THREE.Group();
  addBox(g, 6.0, 0.6, 2.0, 0, 0.3, 0, mats.stoneDark);
  addBox(g, 5.6, 2.4, 0.5, 0, 1.7, 0, mats.wood);
  for (let i = 0; i < 9; i += 1) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.32, 10), mats.gold);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(-2.4 + i * 0.6, 1.55, 0.36);
    g.add(wheel);
  }
  addBox(g, 6.3, 0.18, 2.3, 0, 3.0, 0, mats.roof);
  addBox(g, 6.0, 0.22, 2.2, 0, 3.2, 0, mats.snow);
  g.add(makeFlagLine(0, 3.6, 3.9, 0.32, mats, null, 0.45));
  return g;
}

function buildIcePeak(rng, mats) {
  const g = new THREE.Group();
  const h = randRange(rng, 8, 15);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(4.0, h, 6), mats.ice);
  rock.position.y = h / 2;
  g.add(rock);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4.2, 6), mats.snow);
  cap.position.y = h - 1.2;
  g.add(cap);
  for (let i = 0; i < 4; i += 1) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.5, randRange(rng, 2, 5), 5), mats.ice);
    shard.position.set(randRange(rng, -3, 3), randRange(rng, 2, 6), randRange(rng, -3, 3));
    shard.rotation.z = (rng() - 0.5) * 0.5;
    g.add(shard);
  }
  return g;
}

function buildStoneShrine(rng, mats) {
  const g = new THREE.Group();
  addBox(g, 5.0, 0.5, 5.0, 0, 0.25, 0, mats.stoneDark);
  addBox(g, 4.1, 0.7, 4.1, 0, 0.85, 0, mats.stone);
  addBox(g, 3.2, 1.5, 3.2, 0, 1.95, 0, mats.stoneDark);
  addBox(g, 2.2, 1.4, 2.2, 0, 3.35, 0, mats.stone);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.2, 4), mats.stoneDark);
  roof.position.y = 4.65;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  addCylinder(g, 0.04, 0.1, 1.8, 0, 5.6, 0, mats.gold, 6);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), new THREE.MeshStandardMaterial({
    color: 0xbaf5a1,
    emissive: 0x6dff74,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  }));
  orb.position.y = 3.2;
  orb.position.x = 1.7;
  g.add(orb);
  for (let i = 0; i < 5; i += 1) {
    addCylinder(g, 0.025, 0.02, 1.5 + rng() * 1.5, -2 + i * 0.9, 3.5, 1.2, mats.vine, 4);
  }
  return g;
}

function buildRuinGate(rng, mats) {
  const g = new THREE.Group();
  for (const z of [-2.2, 2.2]) {
    addBox(g, 1.0, 5.0, 0.9, 0, 2.5, z, mats.stone);
    addBox(g, 1.3, 0.35, 1.2, 0, 0.17, z, mats.stoneDark);
    addBox(g, 1.25, 0.3, 1.15, 0, 5.0, z, mats.moss);
  }
  addBox(g, 1.0, 0.65, 5.4, 0, 4.8, 0, mats.stoneDark);
  addBox(g, 1.2, 0.25, 5.7, 0, 5.2, 0, mats.moss);
  addCylinder(g, 0.04, 0.03, 2.6, 0.55, 3.5, -1.6, mats.vine, 4);
  addCylinder(g, 0.04, 0.03, 2.1, 0.55, 3.2, 1.5, mats.vine, 4);
  return g;
}

function buildBanyanTree(rng, mats) {
  const g = new THREE.Group();
  const h = randRange(rng, 8, 12);
  addCylinder(g, 0.7, 1.3, h, 0, h / 2, 0, mats.bark, 8);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + rng();
    const r = randRange(rng, 2.5, 5.0);
    addCylinder(g, 0.04, 0.12, randRange(rng, 3, 7), Math.cos(a) * r, randRange(rng, h * 0.4, h), Math.sin(a) * r, mats.bark, 4);
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const foliage = new THREE.Mesh(
      new THREE.IcosahedronGeometry(randRange(rng, 2.2, 3.5), 1),
      i % 2 ? mats.leaf : mats.leafLight
    );
    foliage.position.set(Math.cos(a) * 3.0, h + randRange(rng, -1, 2.5), Math.sin(a) * 3.0);
    foliage.scale.y = 0.7;
    g.add(foliage);
  }
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(3.8, 1), mats.leaf);
  crown.position.y = h + 1.8;
  crown.scale.y = 0.65;
  g.add(crown);
  return g;
}

function buildStatue(rng, mats) {
  const g = new THREE.Group();
  addBox(g, 3.0, 0.5, 3.6, 0, 0.25, 0, mats.stoneDark);
  addBox(g, 2.2, 0.5, 2.8, 0, 0.75, 0, mats.stone);
  addBox(g, 1.7, 1.5, 2.1, 0, 1.75, 0, mats.stoneDark);
  addBox(g, 1.3, 0.7, 1.4, 0, 2.85, 0.2, mats.stone);
  addCylinder(g, 0.24, 0.3, 0.7, 0, 3.45, 0.2, mats.stoneDark, 8);
  addCylinder(g, 0.06, 0.13, 0.8, 0, 2.65, 1.05, mats.stone, 6, Math.PI / 2.6);
  addCylinder(g, 0.03, 0.025, 1.6, 0.9, 1.2, 0.9, mats.vine, 4);
  return g;
}

function buildStartGate(mode, mats) {
  const g = new THREE.Group();
  const color = mode.id === 'kathmandu' ? mats.woodDark : mode.id === 'snow' ? mats.woodDark : mats.woodDark;
  for (const side of [-1, 1]) {
    addBox(g, 0.45, 5.8, 0.45, side * 5.7, 2.9, 0, color);
    addBox(g, 1.1, 0.45, 1.1, side * 5.7, 0.22, 0, mats.stoneDark);
    addBox(g, 1.1, 0.45, 1.1, side * 5.7, 5.5, 0, mats.stoneDark);
  }
  addBox(g, 12.0, 0.5, 0.55, 0, 5.95, 0, color);
  addBox(g, 12.6, 0.18, 0.8, 0, 6.25, 0, mats.roof);
  if (mode.id === 'kathmandu') {
    const banner = addPlane(g, 7.0, 1.25, 0, 5.0, 0.02, mats.marigold);
    banner.material = mats.marigold;
    for (let i = 0; i < 7; i += 1) {
      addBox(g, 0.18, 0.35, 0.04, -2.8 + i * 0.94, 4.42, 0.05, mats.gold);
    }
  } else if (mode.id === 'snow') {
    for (let i = 0; i < 7; i += 1) {
      addBox(g, 0.18, 0.35, 0.04, -2.8 + i * 0.94, 4.42, 0.05, mats.gold);
    }
    addBox(g, 11.3, 0.2, 0.8, 0, 6.42, 0, mats.snow);
  } else {
    addCylinder(g, 0.1, 0.14, 4.5, -5.7, 2.2, 0.5, mats.vine, 5);
    addCylinder(g, 0.1, 0.14, 3.7, 5.7, 2.6, 0.5, mats.vine, 5);
    addBox(g, 7.0, 1.2, 0.1, 0, 5.0, 0.02, mats.thatch);
  }
  return g;
}

const LANDMARK_BUILDERS = {
  pagoda: buildPagodaTemple,
  stupa: buildStupa,
  dharahara: buildDharahara,
  palace: buildPalace,
  shrine: buildShrine,
  monastery: buildMonastery,
  chorten: buildChorten,
  wheelWall: buildPrayerWheelWall,
  icePeak: buildIcePeak,
  stoneShrine: buildStoneShrine,
  ruinGate: buildRuinGate,
  banyan: buildBanyanTree,
  statue: buildStatue,
};

const LANDMARK_TYPES = {
  kathmandu: ['pagoda', 'stupa', 'palace', 'shrine', 'dharahara', 'stupa'],
  snow: ['monastery', 'chorten', 'icePeak', 'wheelWall', 'chorten', 'icePeak'],
  jungle: ['banyan', 'stoneShrine', 'ruinGate', 'statue', 'banyan', 'stoneShrine'],
};

export class Track {
  constructor(scene, mode, lib, mats) {
    this.scene = scene;
    this.mode = mode;
    this.lib = lib;
    this.mats = mats;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.chunks = new Map();
    this.animated = [];
    this.landmarks = [];
    this.landmarkCount = 0;
    this.time = 0;
    this.lastPlayerS = 0;
    this.glowMaterials = new Map();
    this.ropeMaterials = [];
    this.laneMaterials = [];
    this.buildInitial(0);
  }

  getGlowMaterial(color = 0xffb84e, opacity = 0.72) {
    const key = `${color}-${opacity}`;
    if (!this.glowMaterials.has(key)) {
      this.glowMaterials.set(
        key,
        new THREE.SpriteMaterial({
          map: this.lib.glow,
          color,
          transparent: true,
          opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
    }
    return this.glowMaterials.get(key);
  }

  buildInitial(playerS) {
    const first = Math.floor(playerS / CHUNK_LENGTH) - 1;
    for (let i = first; i <= first + 8; i += 1) this.buildChunk(i);
    this.lastPlayerS = playerS;
  }

  buildChunk(index) {
    if (this.chunks.has(index)) return;
    const base = index * CHUNK_LENGTH;
    const rng = seededRandom((index + 1000) * 7919 + this.mode.order * 3323);
    const group = new THREE.Group();
    const record = { index, base, group, animated: [] };

    // Road, curb, pavements, shoulders.
    const road = new THREE.Mesh(makeRibbonGeometry(base, CHUNK_LENGTH, -ROAD_HALF, ROAD_HALF, 0, 8), this.mats.road);
    group.add(road);
    for (const side of [-1, 1]) {
      const a = side < 0 ? -ROAD_HALF - 1.55 : ROAD_HALF;
      const b = side < 0 ? -ROAD_HALF : ROAD_HALF + 1.55;
      const sidewalk = new THREE.Mesh(
        makeRibbonGeometry(base, CHUNK_LENGTH, a, b, 0.14, 8),
        this.mats.sidewalk
      );
      group.add(sidewalk);
      const curb = new THREE.Mesh(
        makeRibbonGeometry(base, CHUNK_LENGTH, side * (ROAD_HALF - 0.02) - 0.05, side * (ROAD_HALF - 0.02) + 0.05, 0.16, 8),
        this.mats.stoneDark
      );
      group.add(curb);
      const shoulderA = side < 0 ? -34 : ROAD_HALF + 1.55;
      const shoulderB = side < 0 ? -ROAD_HALF - 1.55 : 34;
      const shoulder = new THREE.Mesh(
        makeRibbonGeometry(base, CHUNK_LENGTH, shoulderA, shoulderB, -0.04, 10),
        this.mats.ground
      );
      group.add(shoulder);
    }

    // Subtle lane guidance in keeping with each setting.
    if (!this.laneMat) {
      this.laneMat = new THREE.MeshBasicMaterial({
        color: this.mode.id === 'snow' ? 0x9bd7e8 : this.mode.id === 'jungle' ? 0x8ca65e : 0xd8b262,
        transparent: true,
        opacity: this.mode.id === 'snow' ? 0.16 : 0.12,
        depthWrite: false,
      });
      this.laneMaterials.push(this.laneMat);
    }
    for (const side of [-1, 1]) {
      const x = side * LANE_SPACING * 0.5;
      const strip = new THREE.Mesh(
        makeRibbonGeometry(base, CHUNK_LENGTH, x - 0.035, x + 0.035, 0.007, 8),
        this.laneMat
      );
      group.add(strip);
    }

    // A landmark every fourth chunk.
    let landmarkS = null;
    let landmarkSide = null;
    if ((((index % 4) + 4) % 4) === 1 && index >= 1) {
      landmarkS = base + 13 + rng() * 7;
      landmarkSide = this.mode.id === 'snow' ? 1 : index % 2 === 0 ? -1 : 1;
      const types = LANDMARK_TYPES[this.mode.id];
      const type = types[this.landmarkCount % types.length];
      const fact = this.mode.facts[this.landmarkCount % this.mode.facts.length];
      const builder = LANDMARK_BUILDERS[type] || buildShrine;
      const landmark = builder(rng, this.mats, this.lib, 0.95);
      const offset = type === 'icePeak' ? 18 : 12.4;
      const t = sideTransform(landmarkS, landmarkSide, offset);
      landmark.position.set(t.x, 0, t.z);
      landmark.rotation.y = t.rotation;
      group.add(landmark);
      this.landmarks.push({ s: landmarkS, fact, used: false, type });
      this.landmarkCount += 1;
      record.landmark = landmarkS;
    }

    // Houses and local dwellings (compact wall-to-wall in Kathmandu except around historic landmarks).
    const sides = this.mode.id === 'snow' ? [1] : [-1, 1];
    for (const side of sides) {
      if (this.mode.id === 'kathmandu') {
        // One aligned facade line per side so the row reads as a continuous,
        // wall-to-wall Newari street rather than a jagged row of detached boxes.
        const offset = 7.55 + (rng() - 0.5) * 0.08;
        let cursor = 0;
        while (cursor < CHUNK_LENGTH - 0.01) {
          const remaining = CHUNK_LENGTH - cursor;
          const width = remaining <= 9.5 ? remaining : randRange(rng, 6.4, 8.2);
          const centerS = base + cursor + width / 2;
          if (landmarkS && side === landmarkSide && Math.abs(centerS - landmarkS) < 5.5) {
            // Small open courtyard in front of the monument, not a hole in the row.
            cursor += width;
            continue;
          }
          const building = buildNewariHouse(rng, this.mats, this.lib, width);
          const t = sideTransform(centerS, side, offset);
          building.position.set(t.x, 0, t.z);
          building.rotation.y = t.rotation;
          group.add(building);
          cursor += width;
        }
      } else {
        let cursor = 0.5 + rng() * 1.2;
        while (cursor < CHUNK_LENGTH - 3.5) {
          const width = randRange(rng, 6.4, 8.5);
          const centerS = base + cursor + width / 2;
          if (centerS + width / 2 > base + CHUNK_LENGTH - 0.5) break;
          if (landmarkS && side === landmarkSide && Math.abs(centerS - landmarkS) < 10.5) {
            cursor += 3.5;
            continue;
          }
          const building =
            this.mode.id === 'snow'
              ? buildSnowLodge(rng, this.mats, this.lib)
              : rng() < 0.7
              ? buildJungleHut(rng, this.mats)
              : buildStoneHut(rng, this.mats);
          const offset = this.mode.id === 'snow' ? randRange(rng, 8.4, 9.6) : randRange(rng, 7.9, 9.2);
          const t = sideTransform(centerS, side, offset);
          building.position.set(t.x, 0, t.z);
          building.rotation.y = t.rotation;
          group.add(building);
          cursor += width + randRange(rng, 0.4, 1.2);
        }
      }
    }

    // Street-side details.
    this.addRoadsideDetails(group, base, index, rng, record);

    // Prayer flags across the lane.
    if (index % 2 === 0) {
      const flagS = base + 15 + rng() * 4;
      const flag = makeFlagLine(
        flagS,
        this.mode.id === 'jungle' ? 5.6 : 5.3,
        this.mode.id === 'jungle' ? 5.0 : 5.4,
        this.mode.id === 'snow' ? 0.30 : 0.36,
        this.mats,
        this.lib,
        0.7
      );
      group.add(flag);
      record.animated.push({ type: 'flag', obj: flag, phase: rng() * 10, amp: 0.007 });
    }

    if (index === 0) {
      const gate = buildStartGate(this.mode, this.mats);
      const t = sideTransform(18, 1, 0);
      gate.position.set(t.x, 0, t.z);
      gate.rotation.y = t.rotation;
      group.add(gate);
    }

    if (this.mode.id === 'snow') this.addSnowCliff(group, base, rng);
    if (this.mode.id === 'jungle') this.addJungleCanopy(group, base, rng, index);
    if (this.mode.id === 'kathmandu') this.addCityRoofs(group, base, rng, index);

    // Collapse the chunk's many static meshes into one draw call per material.
    // Flags and lanterns stay separate because they are animated.
    mergeChunkStatics(group, record.animated.map((a) => a.obj));

    this.group.add(group);
    this.chunks.set(index, record);
    this.animated.push(...record.animated);
  }

  addRoadsideDetails(group, base, index, rng, record) {
    const lampCount = this.mode.id === 'kathmandu' ? 2 : this.mode.id === 'snow' ? 1 : 0;
    for (let i = 0; i < lampCount; i += 1) {
      const s = base + 6 + i * 14 + rng() * 4;
      const side = i % 2 === 0 ? -1 : 1;
      const t = sideTransform(s, side, 5.25);
      if (this.mode.id === 'kathmandu') {
        const lamp = this.buildKathmanduLamp();
        lamp.position.set(t.x, 0, t.z);
        lamp.rotation.y = t.rotation;
        group.add(lamp);
        record.animated.push({ type: 'lamp', obj: lamp, phase: rng() * 6, amp: 0.04 });
      } else {
        const post = new THREE.Group();
        addBox(post, 0.14, 2.5, 0.14, 0, 1.25, 0, this.mats.woodDark);
        addBox(post, 0.42, 0.3, 0.42, 0, 2.55, 0, this.mats.ice || this.mats.stone);
        const glow = new THREE.Sprite(this.getGlowMaterial(0x9ddfff, 0.55));
        glow.position.set(0, 2.55, 0);
        glow.scale.setScalar(1.8);
        post.add(glow);
        post.position.set(t.x, 0, t.z);
        post.rotation.y = t.rotation;
        group.add(post);
      }
    }

    if (this.mode.id === 'kathmandu') {
      for (let i = 0; i < 3; i += 1) {
        if (rng() > 0.55) continue;
        const s = base + 3 + rng() * 26;
        const side = rng() < 0.5 ? -1 : 1;
        const t = sideTransform(s, side, randRange(rng, 5.1, 6.2));
        const plant = new THREE.Group();
        addCylinder(plant, 0.18, 0.25, 0.45, 0, 0.23, 0, this.mats.stoneDark, 8);
        const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.43, 1), this.mats.leaf);
        leaves.position.y = 0.65;
        plant.add(leaves);
        for (let j = 0; j < 4; j += 1) {
          const flower = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 5), this.mats.marigold);
          flower.position.set(Math.cos(j * 1.7) * 0.32, 0.73, Math.sin(j * 1.7) * 0.32);
          plant.add(flower);
        }
        plant.position.set(t.x, 0, t.z);
        group.add(plant);
      }
    } else if (this.mode.id === 'snow') {
      for (let i = 0; i < 2; i += 1) {
        if (rng() > 0.5) continue;
        const s = base + 4 + rng() * 24;
        const side = rng() < 0.7 ? 1 : -1;
        const t = sideTransform(s, side, randRange(rng, 6.0, 8.0));
        const rocks = new THREE.Group();
        addCylinder(rocks, 0.2, 0.5, 0.6, 0, 0.3, 0, this.mats.stoneDark, 6);
        addCylinder(rocks, 0.15, 0.3, 0.4, 0.35, 0.5, 0.1, this.mats.stone, 5);
        addCylinder(rocks, 0.1, 0.2, 0.3, -0.25, 0.7, -0.1, this.mats.stone, 5);
        rocks.position.set(t.x, 0, t.z);
        group.add(rocks);
      }
      for (let i = 0; i < 2; i += 1) {
        const s = base + 5 + i * 13 + rng() * 3;
        const t = sideTransform(s, 1, randRange(rng, 10, 16));
        const pine = this.buildPine(rng);
        pine.position.set(t.x, 0, t.z);
        pine.rotation.y = rng() * Math.PI * 2;
        group.add(pine);
      }
    } else {
      for (let i = 0; i < 8; i += 1) {
        const s = base + 2 + rng() * 28;
        const side = rng() < 0.5 ? -1 : 1;
        const t = sideTransform(s, side, randRange(rng, 5.3, 8.5));
        const patch = new THREE.Group();
        for (let j = 0; j < 4; j += 1) {
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.0, 4), j % 2 ? this.mats.leaf : this.mats.leafLight);
          frond.position.set(Math.cos(j * 2.1) * 0.25, 0.5, Math.sin(j * 2.1) * 0.25);
          frond.rotation.z = Math.cos(j * 2.1) * 0.5;
          frond.rotation.x = Math.sin(j * 2.1) * 0.5;
          patch.add(frond);
        }
        patch.position.set(t.x, 0, t.z);
        group.add(patch);
      }
      for (let i = 0; i < 5; i += 1) {
        if (rng() > 0.6) continue;
        const s = base + 4 + rng() * 27;
        const side = rng() < 0.5 ? -1 : 1;
        const t = sideTransform(s, side, randRange(rng, 5.5, 7.2));
        const mushroom = new THREE.Group();
        addCylinder(mushroom, 0.05, 0.08, 0.36, 0, 0.18, 0, this.mats.moss, 5);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.flower);
        cap.position.y = 0.37;
        cap.scale.y = 0.5;
        mushroom.add(cap);
        mushroom.position.set(t.x, 0, t.z);
        group.add(mushroom);
      }
    }
  }

  buildKathmanduLamp() {
    const g = new THREE.Group();
    addBox(g, 0.15, 3.4, 0.15, 0, 1.7, 0, this.mats.woodDark);
    addBox(g, 0.85, 0.15, 0.15, 0.3, 3.35, 0, this.mats.wood);
    const cord = addBox(g, 0.035, 0.55, 0.035, 0.65, 3.0, 0, this.mats.woodDark);
    const lantern = new THREE.Group();
    lantern.position.set(0.65, 2.7, 0);
    addCylinder(lantern, 0.19, 0.22, 0.34, 0, 0, 0, this.mats.marigold, 8);
    addCylinder(lantern, 0.13, 0.18, 0.06, 0, 0.2, 0, this.mats.woodDark, 8);
    const glow = new THREE.Sprite(this.getGlowMaterial(0xffc35e, 0.8));
    glow.scale.setScalar(1.9);
    lantern.add(glow);
    g.add(lantern);
    g.userData.lantern = lantern;
    cord.userData.lanternCord = true;
    return g;
  }

  buildPine(rng) {
    const g = new THREE.Group();
    const h = randRange(rng, 5.5, 9.5);
    addCylinder(g, 0.12, 0.25, h * 0.55, 0, h * 0.27, 0, this.mats.woodDark, 6);
    for (let i = 0; i < 3; i += 1) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.4 - i * 0.26, 2.8 - i * 0.4, 7),
        this.mats.leaf
      );
      cone.position.y = h * 0.35 + i * 1.55;
      g.add(cone);
      const snow = new THREE.Mesh(
        new THREE.ConeGeometry(1.42 - i * 0.26, 0.42, 7),
        this.mats.snow
      );
      snow.position.y = cone.position.y + (1.4 - i * 0.2);
      g.add(snow);
    }
    return g;
  }

  addSnowCliff(group, base, rng) {
    // A real gorge: towering rock faces hem the trail on both sides, with
    // snow shelves, ice shards and drifts spilling down toward the path.
    for (const side of [-1, 1]) {
      const wallOffset = side < 0 ? randRange(rng, 15.5, 18.2) : randRange(rng, 16.2, 19.2);
      for (let i = 0; i < 6; i += 1) {
        const s = base + i * 5.5 + rng() * 2.4;
        const t = sideTransform(s, side, wallOffset + randRange(rng, -1.0, 1.4));
        const cluster = new THREE.Group();
        const h = randRange(rng, 16, 30);
        const rock = new THREE.Mesh(
          new THREE.ConeGeometry(randRange(rng, 4.2, 6.8), h, 6),
          this.mats.stoneDark
        );
        rock.position.y = h / 2;
        rock.rotation.y = rng() * Math.PI;
        rock.rotation.z = side * randRange(rng, 0.02, 0.12);
        cluster.add(rock);
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(randRange(rng, 2.6, 4.0), h * 0.3, 6),
          this.mats.snow
        );
        cap.position.y = h * 0.84;
        cap.rotation.y = rock.rotation.y;
        cluster.add(cap);
        for (let j = 0; j < 3; j += 1) {
          const shard = new THREE.Mesh(
            new THREE.ConeGeometry(0.3, randRange(rng, 1.4, 4.2), 5),
            this.mats.ice
          );
          shard.position.set(
            randRange(rng, -3.2, 3.2),
            randRange(rng, 2.5, h * 0.55),
            randRange(rng, -2.4, 2.4)
          );
          shard.rotation.set(randRange(rng, -0.4, 0.4), rng() * Math.PI, randRange(rng, -0.4, 0.4));
          cluster.add(shard);
        }
        const drift = new THREE.Mesh(
          new THREE.SphereGeometry(randRange(rng, 2.4, 4.2), 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
          this.mats.snow
        );
        drift.scale.y = 0.32;
        drift.position.y = 0.05;
        cluster.add(drift);
        cluster.position.set(t.x, 0, t.z);
        cluster.rotation.y = rng() * Math.PI;
        group.add(cluster);
      }

      // Snow banks hugging the trail edge.
      for (let i = 0; i < 4; i += 1) {
        const s = base + i * 8 + rng() * 3.5;
        const t = sideTransform(s, side, randRange(rng, 6.2, 8.0));
        const bank = new THREE.Mesh(
          new THREE.SphereGeometry(randRange(rng, 1.1, 2.2), 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
          this.mats.snow
        );
        bank.scale.set(1.5, 0.42, 1.0);
        bank.position.set(t.x, 0.04, t.z);
        group.add(bank);
      }
    }
  }

  addJungleCanopy(group, base, rng, index) {
    // Dense sal/banyan thicket on both sides, every chunk.
    for (const side of [-1, 1]) {
      const s = base + 3 + rng() * 26;
      const t = sideTransform(s, side, randRange(rng, 9.5, 13.0));
      const tree = buildBanyanTree(rng, this.mats);
      tree.scale.setScalar(randRange(rng, 1.15, 1.7));
      tree.position.set(t.x, 0, t.z);
      tree.rotation.y = rng() * Math.PI * 2;
      group.add(tree);
    }

    // Undergrowth crowding the trail edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i += 1) {
        const s = base + 2 + i * 6.2 + rng() * 3.0;
        const t = sideTransform(s, side, randRange(rng, 5.4, 8.2));
        const bush = new THREE.Group();
        for (let j = 0; j < 4; j += 1) {
          const leaf = new THREE.Mesh(
            new THREE.IcosahedronGeometry(randRange(rng, 0.5, 1.05), 1),
            j % 2 ? this.mats.leaf : this.mats.leafLight
          );
          leaf.position.set(randRange(rng, -0.7, 0.7), 0.35 + rng() * 0.6, randRange(rng, -0.7, 0.7));
          leaf.scale.y = 0.6;
          bush.add(leaf);
        }
        const fernStem = new THREE.Group();
        for (let j = 0; j < 5; j += 1) {
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 4), this.mats.leafLight);
          frond.position.set(Math.cos(j * 1.3) * 0.3, 0.45, Math.sin(j * 1.3) * 0.3);
          frond.rotation.z = Math.cos(j * 1.3) * 0.7;
          frond.rotation.x = Math.sin(j * 1.3) * 0.7;
          fernStem.add(frond);
        }
        bush.add(fernStem);
        bush.position.set(t.x, 0, t.z);
        bush.rotation.y = rng() * Math.PI * 2;
        group.add(bush);
      }
    }

    // Hanging lianas across the trail.
    if (index % 2 === 0) {
      const s = base + 6 + rng() * 18;
      const t = sideTransform(s, -1, 6.6);
      for (let i = 0; i < 4; i += 1) {
        const vine = addCylinder(
          group,
          0.035,
          0.03,
          randRange(rng, 2.4, 5.2),
          t.x + 1.6 + i * 1.15,
          randRange(rng, 5.2, 7.4),
          t.z + randRange(rng, -1.2, 1.2),
          this.mats.vine,
          4
        );
        vine.rotation.z = randRange(rng, -0.18, 0.18);
      }
      for (let i = 0; i < 3; i += 1) {
        const pumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), this.mats.pumpkin);
        pumpkin.scale.y = 0.72;
        pumpkin.position.set(t.x + 2 + i * 1.4, 7.6 + rng() * 1.8, t.z + randRange(rng, -1.5, 1.5));
        group.add(pumpkin);
      }
    }

    if (index % 3 === 0) {
      // A branch reaching over the path.
      const s = base + 12 + rng() * 8;
      const t = sideTransform(s, -1, 9.5);
      const branch = addCylinder(group, 0.12, 0.22, 9.0, t.x + 4.0, 7.0, t.z, this.mats.bark, 5, 0, 0, Math.PI / 2.8);
      branch.rotation.z = Math.PI / 2.8;
      for (let i = 0; i < 4; i += 1) {
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(randRange(rng, 0.7, 1.3), 1), this.mats.leaf);
        leaf.position.set(t.x + 3 + i * 1.7, 9 + rng() * 2, t.z + randRange(rng, -2, 2));
        leaf.scale.y = 0.55;
        group.add(leaf);
      }
    }
  }

  addCityRoofs(group, base, rng, index) {
    if (index % 3 !== 0) return;
    for (let i = 0; i < 2; i += 1) {
      const s = base + 5 + i * 13 + rng() * 9;
      const side = (index + i) % 2 === 0 ? -1 : 1;
      const t = sideTransform(s, side, randRange(rng, 13, 18));
      const g = new THREE.Group();
      addBox(g, 4.2, 2.2, 4.4, 0, 1.1, 0, this.mats.brick[0]);
      const half = 2.55;
      const rise = 1.3;
      const len = Math.hypot(half, rise);
      const angle = Math.atan2(rise, half);
      for (const side2 of [-1, 1]) {
        addBox(g, len, 0.14, 4.8, (side2 * half) / 2, 2.4 + rise / 2, 0, this.mats.roof, 0, 0, side2 > 0 ? -angle : angle);
      }
      addBox(g, 0.2, 0.18, 4.7, 0, 3.7, 0, this.mats.woodDark);
      g.position.set(t.x, 0, t.z);
      g.rotation.y = t.rotation;
      group.add(g);
    }
  }

  update(dt, playerS) {
    this.time += dt;
    const desiredAhead = Math.floor((playerS + 240) / CHUNK_LENGTH);
    for (let i = this.lastPlayerS >= 0 ? Math.floor((playerS - 50) / CHUNK_LENGTH) : -1; i <= desiredAhead; i += 1) {
      this.buildChunk(i);
    }
    this.lastPlayerS = playerS;

    for (const [index, record] of this.chunks) {
      if (record.base + CHUNK_LENGTH < playerS - 55) {
        this.group.remove(record.group);
        record.group.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
        });
        this.chunks.delete(index);
      }
    }

    for (const anim of this.animated) {
      if (!anim.obj.parent) continue;
      if (anim.type === 'lamp') {
        const lantern = anim.obj.userData.lantern;
        if (lantern) lantern.rotation.z = Math.sin(this.time * 1.2 + anim.phase) * anim.amp;
      } else if (anim.type === 'flag') {
        anim.obj.rotation.y = Math.sin(this.time * 0.7 + anim.phase) * anim.amp;
      }
    }
    this.animated = this.animated.filter((a) => a.obj.parent);
  }

  consumeLandmark(playerS) {
    for (const l of this.landmarks) {
      if (!l.used && playerS >= l.s - 14) {
        l.used = true;
        return l;
      }
    }
    return null;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    for (const mat of this.glowMaterials.values()) mat.dispose();
    for (const mat of this.laneMaterials) mat.dispose();
    this.glowMaterials.clear();
    this.laneMaterials.length = 0;
    this.chunks.clear();
    this.animated.length = 0;
    this.landmarks.length = 0;
  }
}

// Collapse a chunk's static meshes into one draw call per material. Animated
// subtrees (flags, lanterns) are skipped so their transforms keep working.
function mergeChunkStatics(group, animatedRoots = []) {
  group.updateMatrixWorld(true);
  const skip = new Set();
  for (const root of animatedRoots) root.traverse((o) => skip.add(o));

  const allMeshes = [];
  group.traverse((o) => {
    if (o.isMesh) allMeshes.push(o);
  });
  const refCount = new Map();
  for (const m of allMeshes) refCount.set(m.geometry, (refCount.get(m.geometry) || 0) + 1);

  const groupInverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const removable = [];

  for (const m of allMeshes) {
    if (skip.has(m) || Array.isArray(m.material)) continue;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      const count = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    geo.clearGroups();
    const rel = new THREE.Matrix4().multiplyMatrices(groupInverse, m.matrixWorld);
    geo.applyMatrix4(rel);
    const key = m.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { material: m.material, geos: [] });
    buckets.get(key).geos.push(geo);
    removable.push(m);
  }

  for (const m of removable) {
    m.parent?.remove(m);
    const left = (refCount.get(m.geometry) || 1) - 1;
    refCount.set(m.geometry, left);
    if (left === 0) m.geometry.dispose();
  }

  for (const { material, geos } of buckets.values()) {
    if (!geos.length) continue;
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) {
      // Keep the visuals if a merge was not possible.
      for (const geo of geos) group.add(new THREE.Mesh(geo, material));
      continue;
    }
    if (geos.length > 1) for (const geo of geos) geo.dispose();
    group.add(new THREE.Mesh(merged, material));
  }
}
