import * as THREE from 'three';
import { LANE_SPACING, roadAngle, roadCenter } from './Track.js';
import { clamp, pick, randRange } from './utils.js';

const LANES = [-1, 0, 1];

function box(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

function cyl(parent, rt, rb, h, x, y, z, mat, seg = 8, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

export class WorldEntities {
  constructor(scene, mode, mats, lib) {
    this.scene = scene;
    this.mode = mode;
    this.mats = mats;
    this.lib = lib;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.obstacles = [];
    this.tempos = [];
    this.trains = [];
    this.bikes = [];
    this.bats = [];
    this.ghosts = [];
    this.crowds = [];
    this.droppings = [];
    this.people = [];
    this.falling = [];
    this.shatteredPieces = [];
    this.coins = [];
    this.powerups = [];
    this.nextSpawnS = 30;
    this.nextPersonS = 26;
    this.nextCrowdS = 70;
    this.nextDropS = 55;
    this.nextBatS = 120;
    this.ghostTimer = 0;
    this.spawnCounter = 0;

    // Shared geometries
    this.coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.08, 14);
    this.coinGeo.rotateX(Math.PI / 2);
    this.shadowGeo = new THREE.CircleGeometry(0.95, 18);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.orbGeo = new THREE.OctahedronGeometry(0.46, 0);
    this.orbRingGeo = new THREE.TorusGeometry(0.68, 0.04, 6, 20);

    // Individual curved Newari clay tile shard geometry (reused for rooftop & break fragments)
    this.tileGeo = new THREE.CylinderGeometry(0.11, 0.135, 0.44, 6, 1, false, -Math.PI * 0.55, Math.PI * 1.1);
    this.tileGeo.rotateX(Math.PI / 2);
    this.iceShardGeo = new THREE.DodecahedronGeometry(0.24, 0);
    this.pumpkinChunkGeo = new THREE.SphereGeometry(0.26, 7, 5, 0, Math.PI * 0.9, 0, Math.PI * 0.8);
    // Tempo wheels: cylinder axis turned to X so the wheel spins around X.
    this.wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.2, 12);
    this.wheelGeo.rotateZ(Math.PI / 2);
    this.wheelGeo.userData.shared = true;
    this.shadowGeo.userData.shared = true;
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
  }

  placeOnTrack(obj, s, laneOffset, y = 0) {
    obj.position.set(roadCenter(s) + laneOffset, y, s);
    obj.rotation.y = roadAngle(s);
  }

  buildFallingMesh() {
    const g = new THREE.Group();
    if (this.mode.id === 'kathmandu') {
      // Sliding cascade of Nepali house clay (jhingati) tiles & snapped roof lath from beside the street
      const roof = this.mats.roof;
      const roofAlt = this.mats.roofAlt;
      const timber = this.mats.woodDark;

      // Loose wooden roof batten beams holding part of the slipping tile cluster
      box(g, 1.65, 0.09, 0.14, 0, 0.2, -0.4, timber, 0.06, 0.08, -0.1);
      box(g, 1.55, 0.09, 0.14, 0.06, 0.28, 0.38, this.mats.wood, -0.05, -0.06, 0.08);

      // Staggered curved terracotta clay tiles tumbling together from the house eaves (bigger & clearer)
      for (let row = 0; row < 3; row += 1) {
        for (let col = -1; col <= 2; col += 1) {
          const tileMat = (row + col) % 2 === 0 ? roof : roofAlt;
          const tile = new THREE.Mesh(this.tileGeo, tileMat);
          tile.position.set(
            (row - 1) * 0.5 + randRange(Math.random, -0.1, 0.1),
            0.28 + (2 - row) * 0.18 + randRange(Math.random, -0.06, 0.06),
            (col - 0.5) * 0.5 + randRange(Math.random, -0.08, 0.08)
          );
          tile.rotation.set(
            randRange(Math.random, -0.3, 0.3),
            Math.PI / 2 + randRange(Math.random, -0.25, 0.25),
            randRange(Math.random, -0.45, 0.45)
          );
          tile.scale.setScalar(1.55);
          g.add(tile);
        }
      }
      g.scale.setScalar(1.35);
    } else if (this.mode.id === 'snow') {
      // Avalanche ice & snow cluster
      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), this.mats.road);
      core.position.y = 0.85;
      core.scale.set(1.12, 0.9, 1.05);
      g.add(core);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const shard = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 0.88, 5),
          i % 2 === 0 ? this.mats.ice : this.mats.stone
        );
        shard.position.set(Math.cos(a) * 0.56, 0.78 + (i % 2) * 0.34, Math.sin(a) * 0.56);
        shard.rotation.set(Math.sin(a) * 0.7, a, Math.cos(a) * 0.7);
        g.add(shard);
      }
      g.scale.setScalar(1.15);
    } else {
      // Giant Jungle Pumpkin
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI;
        const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.88, 10, 8), this.mats.pumpkin);
        lobe.position.y = 0.84;
        lobe.scale.set(0.62, 0.86, 1.04);
        lobe.rotation.y = a;
        g.add(lobe);
      }
      const stem = cyl(g, 0.12, 0.2, 0.55, 0, 1.68, 0, this.mats.vine, 6, 0.18, 0, -0.2);
      stem.rotation.z = -0.22;
      for (let i = 0; i < 3; i += 1) {
        box(g, 0.08, 0.7, 0.08, (i - 1) * 0.45, 1.45, 0.2, this.mats.vine, 0.25, 0, (i - 1) * 0.3);
      }
      g.scale.setScalar(1.1);
    }
    return g;
  }

  buildRubblePile() {
    // Low broken tile/ice/pumpkin debris left on the street after impact
    const g = new THREE.Group();
    const count = 8;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const r = 0.25 + (i % 3) * 0.26;
      let geo = this.tileGeo;
      let mat = i % 2 === 0 ? this.mats.roof : this.mats.roofAlt;
      if (this.mode.id === 'snow') {
        geo = this.iceShardGeo;
        mat = i % 2 === 0 ? this.mats.ice : this.mats.road;
      } else if (this.mode.id === 'jungle') {
        geo = this.pumpkinChunkGeo;
        mat = i % 3 === 0 ? this.mats.vine : this.mats.pumpkin;
      }
      const m = new THREE.Mesh(geo, mat);
      m.position.set(Math.cos(a) * r, 0.14 + (i % 2) * 0.08, Math.sin(a) * r);
      m.rotation.set(randRange(Math.random, -0.6, 0.6), a, randRange(Math.random, -0.6, 0.6));
      m.scale.setScalar(0.85 + (i % 2) * 0.3);
      g.add(m);
    }
    return g;
  }

  buildCrackEffect() {
    // Glowing jagged crack that appears on the house wall before the roof gives way
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffa53d,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      userData: { disposable: true },
    });
    let x = 0;
    let y = -1.25;
    const segments = 8;
    for (let i = 0; i < segments; i += 1) {
      const len = randRange(Math.random, 0.32, 0.5);
      const ang = (i % 2 === 0 ? 1 : -1) * randRange(Math.random, 0.35, 0.75);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.07, len, 0.07), mat);
      seg.position.set(x, y, 0);
      seg.rotation.z = ang;
      g.add(seg);
      y += Math.cos(ang) * len * 0.82;
      x += Math.sin(ang) * len * 0.82 + randRange(Math.random, -0.05, 0.05);
    }
    const branch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), mat);
    branch.position.set(x * 0.35 + 0.16, y - 0.42, 0);
    branch.rotation.z = -0.7;
    g.add(branch);
    g.userData.crackMat = mat;
    return g;
  }

  spawnShatterFragments(s, lateral) {
    const cx = roadCenter(s) + lateral;
    const cz = s;
    const count = 16;
    for (let i = 0; i < count; i += 1) {
      let geo = this.tileGeo;
      let mat = i % 3 === 0 ? this.mats.woodDark : i % 2 === 0 ? this.mats.roof : this.mats.roofAlt;
      if (this.mode.id === 'snow') {
        geo = this.iceShardGeo;
        mat = i % 2 === 0 ? this.mats.ice : this.mats.road;
      } else if (this.mode.id === 'jungle') {
        geo = this.pumpkinChunkGeo;
        mat = i % 4 === 0 ? this.mats.vine : i % 2 === 0 ? this.mats.pumpkin : this.mats.pumpkinDark;
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        cx + randRange(Math.random, -0.65, 0.65),
        randRange(Math.random, 0.2, 0.8),
        cz + randRange(Math.random, -0.65, 0.65)
      );
      mesh.rotation.set(Math.random() * 4, Math.random() * 4, Math.random() * 4);
      mesh.scale.setScalar(randRange(Math.random, 0.7, 1.25));
      this.group.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = randRange(Math.random, 2.2, 6.4);
      this.shatteredPieces.push({
        mesh,
        s,
        vx: Math.cos(angle) * spd,
        vy: randRange(Math.random, 3.2, 7.6),
        vz: Math.sin(angle) * spd,
        rx: randRange(Math.random, -10, 10),
        ry: randRange(Math.random, -10, 10),
        rz: randRange(Math.random, -10, 10),
        bounces: 0,
        life: 3.2,
      });
    }
  }

  buildObstacleMesh(kind) {
    const g = new THREE.Group();
    if (kind === 'low') {
      if (this.mode.id === 'kathmandu') {
        box(g, 1.75, 0.85, 1.38, 0, 0.74, 0, this.mats.wood);
        box(g, 1.86, 0.18, 1.48, 0, 1.2, 0, this.mats.brick[0]);
        box(g, 0.95, 0.45, 0.82, 0, 1.48, 0, this.mats.marigold);
        for (const side of [-1, 1]) {
          cyl(g, 0.36, 0.36, 0.12, side * 0.94, 0.36, 0, this.mats.woodDark, 10, 0, 0, Math.PI / 2);
        }
      } else if (this.mode.id === 'snow') {
        box(g, 1.7, 0.72, 1.4, 0, 0.56, 0, this.mats.wood);
        box(g, 1.2, 0.65, 1.05, 0, 1.24, 0, this.mats.ice);
        for (const side of [-1, 1]) {
          box(g, 0.14, 0.14, 1.95, side * 0.8, 0.12, 0, this.mats.woodDark);
        }
      } else {
        box(g, 1.42, 0.4, 1.42, 0, 0.2, 0, this.mats.stoneDark);
        box(g, 1.08, 1.35, 1.08, 0, 1.08, 0, this.mats.stone);
        box(g, 1.28, 0.22, 1.28, 0, 1.8, 0, this.mats.moss);
      }
    } else if (kind === 'jump') {
      if (this.mode.id === 'kathmandu') {
        for (const side of [-1, 1]) {
          box(g, 0.18, 0.92, 0.18, side * 0.86, 0.46, 0, this.mats.woodDark);
        }
        box(g, 2.15, 0.34, 0.18, 0, 0.68, 0, this.mats.marigold);
        box(g, 2.0, 0.18, 0.14, 0, 0.32, 0, this.mats.wood);
      } else if (this.mode.id === 'snow') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), this.mats.stone);
        rock.scale.set(1.45, 0.74, 0.9);
        rock.position.y = 0.44;
        g.add(rock);
        const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), this.mats.road);
        cap.scale.set(1.4, 0.38, 0.85);
        cap.position.y = 0.7;
        g.add(cap);
      } else {
        cyl(g, 0.4, 0.44, 2.15, 0, 0.4, 0, this.mats.bark, 9, 0, 0, Math.PI / 2);
        box(g, 1.55, 0.14, 0.45, 0, 0.8, 0, this.mats.moss);
      }
    } else {
      for (const side of [-1, 1]) {
        box(g, 0.18, 3.1, 0.18, side * 1.08, 1.55, 0, this.mats.woodDark);
      }
      if (this.mode.id === 'kathmandu') {
        box(g, 2.4, 0.9, 0.25, 0, 2.15, 0, this.mats.wood);
        box(g, 2.25, 0.65, 0.18, 0, 1.6, 0, this.mats.marigold);
      } else if (this.mode.id === 'snow') {
        box(g, 2.4, 0.45, 0.35, 0, 2.55, 0, this.mats.woodDark);
        for (let i = -2; i <= 2; i += 1) {
          const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.1, 5), this.mats.ice);
          icicle.position.set(i * 0.42, 1.88, 0);
          icicle.rotation.x = Math.PI;
          g.add(icicle);
        }
      } else {
        box(g, 2.4, 0.4, 0.35, 0, 2.55, 0, this.mats.bark);
        for (let i = -2; i <= 2; i += 1) {
          box(g, 0.28, 1.15, 0.25, i * 0.44, 1.85, 0, this.mats.vine, 0, 0, i % 2 ? 0.1 : -0.1);
        }
      }
    }
    return g;
  }

  buildTempoMesh() {
    // Classic Nepali three-wheeler tempo. Front faces +z (the driving direction).
    const palette =
      {
        kathmandu: { body: 0xc93a28, trim: 0xf2b84b, roof: 0x2a1512 },
        snow: { body: 0xeef3f6, trim: 0x9ed8ef, roof: 0x33424c },
        jungle: { body: 0x3f7a35, trim: 0xe58a2f, roof: 0x1d2a18 },
      }[this.mode.id] || { body: 0xc93a28, trim: 0xf2b84b, roof: 0x2a1512 };

    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: palette.body,
      roughness: 0.5,
      metalness: 0.18,
      emissive: palette.body,
      emissiveIntensity: 0.06,
      userData: { disposable: true },
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: palette.trim,
      roughness: 0.38,
      metalness: 0.45,
      userData: { disposable: true },
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: palette.roof,
      roughness: 0.72,
      userData: { disposable: true },
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1c2b30,
      roughness: 0.14,
      metalness: 0.6,
      transparent: true,
      opacity: 0.85,
      userData: { disposable: true },
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffe9a8,
      emissive: 0xffc94d,
      emissiveIntensity: 1.2,
      userData: { disposable: true },
    });
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff4a3a,
      emissive: 0xff2a1a,
      emissiveIntensity: 1.1,
      userData: { disposable: true },
    });
    const garlandMat = new THREE.MeshStandardMaterial({
      color: 0xe88c20,
      emissive: 0x5a2400,
      emissiveIntensity: 0.25,
      roughness: 0.8,
      userData: { disposable: true },
    });

    // Lower body, passenger cabin and roof
    box(g, 1.55, 0.62, 2.5, 0, 0.78, 0, bodyMat);
    box(g, 1.45, 0.72, 1.55, 0, 1.35, -0.35, bodyMat);
    box(g, 1.6, 0.1, 2.2, 0, 1.78, -0.25, roofMat);

    // Windows
    box(g, 1.15, 0.5, 0.06, 0, 1.38, 0.48, glassMat, -0.18);
    for (const side of [-1, 1]) {
      box(g, 0.05, 0.42, 1.15, side * 0.74, 1.4, -0.38, glassMat);
    }
    box(g, 1.0, 0.4, 0.05, 0, 1.42, -1.12, glassMat);

    // Nose, bumper and lights
    box(g, 1.35, 0.5, 0.6, 0, 0.62, 1.28, bodyMat);
    box(g, 1.5, 0.14, 0.18, 0, 0.38, 1.5, trimMat);
    for (const side of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), headMat);
      head.position.set(side * 0.5, 0.6, 1.47);
      g.add(head);
      box(g, 0.22, 0.1, 0.05, side * 0.55, 0.72, -1.26, tailMat);
    }

    // One front wheel, two rear wheels
    const wheels = [];
    const addWheel = (x, z) => {
      const w = new THREE.Mesh(this.wheelGeo, this.mats.woodDark);
      w.position.set(x, 0.34, z);
      g.add(w);
      wheels.push(w);
    };
    addWheel(0, 1.05);
    addWheel(-0.72, -0.9);
    addWheel(0.72, -0.9);

    // Roof board and a marigold garland over the windshield
    box(g, 0.5, 0.26, 0.12, 0, 1.96, 0.55, trimMat);
    for (let i = -2; i <= 2; i += 1) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), garlandMat);
      flower.position.set(i * 0.24, 1.56, 0.5);
      g.add(flower);
    }

    // Soft contact shadow so the tempo sits on the road.
    const sh = new THREE.Mesh(this.shadowGeo, this.contactShadowMat);
    sh.scale.set(0.95, 1, 1.45);
    sh.position.y = 0.02;
    g.add(sh);

    g.userData.wheels = wheels;
    return g;
  }

  buildTrainMesh() {
    // Oncoming steam locomotive. Front faces +z; the group is flipped when it drives.
    const accent =
      this.mode.id === 'snow' ? 0x9ed8ef : this.mode.id === 'jungle' ? 0x8fbf4d : 0xf2b84b;
    const g = new THREE.Group();

    const metal = new THREE.MeshStandardMaterial({
      color: 0x4a5560,
      metalness: 0.6,
      roughness: 0.38,
      userData: { disposable: true },
    });
    const dark = new THREE.MeshStandardMaterial({
      color: 0x22282e,
      metalness: 0.45,
      roughness: 0.55,
      userData: { disposable: true },
    });
    const trim = new THREE.MeshStandardMaterial({
      color: accent,
      metalness: 0.55,
      roughness: 0.32,
      emissive: accent,
      emissiveIntensity: 0.16,
      userData: { disposable: true },
    });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x16232b,
      metalness: 0.6,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9,
      userData: { disposable: true },
    });
    const head = new THREE.MeshStandardMaterial({
      color: 0xfff2c0,
      emissive: 0xffd257,
      emissiveIntensity: 1.8,
      userData: { disposable: true },
    });

    // Chassis and cabin
    box(g, 1.9, 0.35, 6.0, 0, 0.55, 0, dark);
    box(g, 1.75, 1.5, 1.7, 0, 1.55, -1.75, metal);
    box(g, 1.95, 0.14, 2.1, 0, 2.36, -1.75, dark);
    box(g, 1.15, 0.55, 0.08, 0, 1.75, -0.88, glass);
    for (const side of [-1, 1]) {
      box(g, 0.05, 0.45, 0.9, side * 0.89, 1.7, -1.85, glass);
    }

    // Boiler with smokebox, rings and chimney
    const boiler = cyl(g, 0.62, 0.62, 3.8, 0, 1.35, 0.9, metal, 14, Math.PI / 2);
    boiler.scale.y = 1.0;
    cyl(g, 0.68, 0.68, 0.28, 0, 1.35, 2.85, dark, 14, Math.PI / 2);
    for (const z of [-0.2, 0.9, 1.95]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.645, 0.028, 6, 20), trim);
      ring.position.set(0, 1.35, z);
      g.add(ring);
    }
    cyl(g, 0.16, 0.22, 0.7, 0, 2.15, 1.9, dark, 10);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), trim);
    dome.position.set(0, 1.95, 0.35);
    dome.scale.set(1, 0.8, 1);
    g.add(dome);

    // Headlamp on the smokebox door
    box(g, 0.42, 0.34, 0.24, 0, 1.7, 3.02, dark);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), head);
    lamp.position.set(0, 1.7, 3.15);
    g.add(lamp);

    // Cowcatcher and buffers
    box(g, 1.85, 0.42, 0.55, 0, 0.45, 3.0, trim, 0.5);
    for (const side of [-1, 1]) {
      cyl(g, 0.11, 0.11, 0.3, side * 0.6, 0.6, 3.15, dark, 8, Math.PI / 2);
    }

    // Driving wheels
    const wheels = [];
    for (const z of [-2.1, -1.1, 0.1, 1.5, 2.4]) {
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(this.wheelGeo, dark);
        w.position.set(side * 0.84, 0.32, z);
        w.scale.setScalar(z === 2.4 ? 0.7 : 0.95);
        g.add(w);
        wheels.push(w);
      }
    }

    // Two long passenger coaches trailing the locomotive
    for (const cz of [-5.8, -10.8]) {
      box(g, 1.85, 0.3, 4.6, 0, 0.6, cz, dark);
      box(g, 1.75, 1.55, 4.4, 0, 1.5, cz, metal);
      box(g, 1.95, 0.16, 4.6, 0, 2.33, cz, dark);
      box(g, 1.78, 0.12, 4.42, 0, 1.0, cz, trim);
      for (const side of [-1, 1]) {
        for (let w = -1; w <= 1; w += 1) {
          box(g, 0.05, 0.5, 0.8, side * 0.89, 1.68, cz + w * 1.25, glass);
        }
      }
      for (const zz of [cz - 1.4, cz + 1.4]) {
        for (const side of [-1, 1]) {
          const w = new THREE.Mesh(this.wheelGeo, dark);
          w.position.set(side * 0.82, 0.3, zz);
          w.scale.setScalar(0.85);
          g.add(w);
          wheels.push(w);
        }
      }
    }
    box(g, 0.18, 0.18, 1.2, 0, 0.7, -3.6, dark);
    box(g, 0.18, 0.18, 1.0, 0, 0.7, -8.4, dark);

    // Contact shadow
    const sh = new THREE.Mesh(this.shadowGeo, this.contactShadowMat);
    sh.scale.set(1.0, 1, 5.4);
    sh.position.set(0, 0.02, -4.2);
    g.add(sh);

    g.userData.wheels = wheels;
    return g;
  }

  buildPersonMesh() {
    const g = new THREE.Group();
    const skinTones = [0xb37452, 0x8d5a3b, 0xd9a06f, 0x6b4226, 0xe0b48d];
    const clothTones = [0xc0392b, 0x2471a3, 0x1e8449, 0xaf601a, 0x7d3c98, 0xc9a227, 0xd35400, 0x566573];
    const pantTones = [0x2c3e50, 0x4a3728, 0x1b2631, 0x51312a];

    const skin = new THREE.MeshStandardMaterial({
      color: pick(Math.random, skinTones),
      roughness: 0.62,
      userData: { disposable: true },
    });
    const cloth = new THREE.MeshStandardMaterial({
      color: pick(Math.random, clothTones),
      roughness: 0.85,
      userData: { disposable: true },
    });
    const pants = new THREE.MeshStandardMaterial({
      color: pick(Math.random, pantTones),
      roughness: 0.9,
      userData: { disposable: true },
    });
    const hair = new THREE.MeshStandardMaterial({
      color: 0x1b120f,
      roughness: 0.6,
      userData: { disposable: true },
    });

    // Torso + head + hair
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.3, 6, 10), cloth);
    torso.position.y = 0.82;
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), skin);
    head.position.y = 1.2;
    g.add(head);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, 0, 1.5),
      hair
    );
    cap.position.y = 1.22;
    g.add(cap);

    // Swinging legs and arms
    const legs = [];
    const arms = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.07, 0.5, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.4, 4, 8), pants);
      leg.position.y = -0.25;
      hip.add(leg);
      g.add(hip);
      legs.push(hip);

      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.17, 0.95, 0);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.3, 4, 8), cloth);
      arm.position.y = -0.17;
      shoulder.add(arm);
      g.add(shoulder);
      arms.push(shoulder);
    }

    g.scale.setScalar(randRange(Math.random, 1.0, 1.15));

    const sh = new THREE.Mesh(this.shadowGeo, this.contactShadowMat);
    sh.scale.setScalar(0.32);
    sh.position.y = 0.01;
    g.add(sh);

    g.userData.legs = legs;
    g.userData.arms = arms;
    g.userData.head = head;
    return g;
  }

  buildBikeMesh() {
    // Speedy superbike with a rider. Front faces +z.
    const accent =
      this.mode.id === 'snow' ? 0x9ed8ef : this.mode.id === 'jungle' ? 0x8fbf4d : 0xf2b84b;
    const g = new THREE.Group();
    const mk = (color, opts = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...opts, userData: { disposable: true } });
    const paint = mk(0xd8342a, { metalness: 0.5, roughness: 0.26 });
    const dark = mk(0x171a1d, { metalness: 0.5, roughness: 0.45 });
    const trim = mk(accent, { metalness: 0.6, roughness: 0.3, emissive: accent, emissiveIntensity: 0.2 });
    const head = mk(0xfff2c0, { emissive: 0xffd257, emissiveIntensity: 1.7 });
    const jacket = mk(0x232833, { roughness: 0.75 });

    const wheels = [];
    for (const z of [0.85, -0.78]) {
      const w = new THREE.Mesh(this.wheelGeo, dark);
      w.position.set(0, 0.3, z);
      w.scale.setScalar(0.8);
      g.add(w);
      wheels.push(w);
    }

    // Frame, tank, seat and fairing
    box(g, 0.22, 0.3, 1.5, 0, 0.62, 0, paint);
    box(g, 0.34, 0.28, 0.7, 0, 0.82, 0.15, paint);
    box(g, 0.3, 0.14, 0.5, 0, 0.84, -0.5, dark);
    box(g, 0.34, 0.42, 0.35, 0, 0.72, 0.85, paint, -0.25);
    box(g, 0.32, 0.26, 0.05, 0, 0.98, 0.72, dark, -0.35);
    box(g, 0.62, 0.05, 0.05, 0, 0.95, 0.72, dark);
    cyl(g, 0.05, 0.06, 0.7, 0.17, 0.45, -0.5, trim, 6, Math.PI / 2);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), head);
    lamp.position.set(0, 0.76, 1.03);
    g.add(lamp);

    // Rider
    const rider = new THREE.Group();
    rider.position.set(0, 0.95, -0.25);
    g.add(rider);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 10), jacket);
    torso.position.y = 0.22;
    torso.rotation.x = 0.35;
    rider.add(torso);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), paint);
    helmet.position.set(0, 0.55, 0.06);
    rider.add(helmet);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.3, 4, 8), jacket);
      arm.position.set(side * 0.16, 0.3, 0.22);
      arm.rotation.x = 0.9;
      rider.add(arm);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.26, 4, 8), dark);
      leg.position.set(side * 0.12, -0.02, 0);
      leg.rotation.x = -0.5;
      rider.add(leg);
    }

    const sh = new THREE.Mesh(this.shadowGeo, this.contactShadowMat);
    sh.scale.set(0.5, 1, 1.0);
    sh.position.y = 0.02;
    g.add(sh);
    g.scale.setScalar(1.15);

    g.userData.wheels = wheels;
    return g;
  }

  buildCreatureMesh(kind) {
    // Pigeon / sparrow flying overhead, or a monkey in the canopy.
    const g = new THREE.Group();
    const mk = (color, opts = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...opts, userData: { disposable: true } });
    const wings = [];

    if (kind === 'monkey') {
      const fur = mk(0x6b4a2b);
      const face = mk(0xc99a6b);
      const ropeMat = mk(0x4a3a22, { roughness: 1 });
      const woodMat = mk(0x5b4226);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), fur);
      body.scale.set(1, 1.15, 0.9);
      g.add(body);
      const headM = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), fur);
      headM.position.y = 0.42;
      g.add(headM);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), face);
      muzzle.position.set(0, 0.38, 0.16);
      muzzle.scale.set(1, 0.8, 0.7);
      g.add(muzzle);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), face);
        ear.position.set(side * 0.2, 0.46, 0);
        g.add(ear);
      }
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 5, 12, Math.PI), fur);
      tail.position.set(0, -0.18, -0.2);
      tail.rotation.x = Math.PI / 2;
      g.add(tail);

      // Swinging arms; the right hand holds the stick
      const arms = [];
      for (const side of [-1, 1]) {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.28, 0.2, 0);
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.4, 4, 8), fur);
        arm.position.y = -0.2;
        shoulder.add(arm);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), face);
        hand.position.y = -0.44;
        shoulder.add(hand);
        shoulder.rotation.z = side === 1 ? -0.6 : 0.5;
        g.add(shoulder);
        arms.push(shoulder);
      }
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.0, 6), woodMat);
      stick.position.set(0, -0.55, 0.22);
      stick.rotation.x = 1.15;
      stick.rotation.z = 0.35;
      arms[1].add(stick);

      // Rope hanging from a tree branch
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 7.6, 5), ropeMat);
      rope.position.y = 4.4;
      g.add(rope);
      box(g, 1.5, 0.14, 0.14, 0, 8.2, 0, woodMat);

      g.userData.arms = arms;
      g.userData.stick = stick;
    } else {
      const sparrow = kind === 'sparrow';
      const bodyCol = sparrow ? 0x8a6a45 : 0x8f99a3;
      const bellyCol = sparrow ? 0xd8c8a8 : 0xd7dde2;
      const body = new THREE.Mesh(new THREE.SphereGeometry(sparrow ? 0.2 : 0.24, 12, 10), mk(bodyCol));
      body.scale.set(0.9, 0.9, 1.35);
      g.add(body);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(sparrow ? 0.17 : 0.2, 10, 8), mk(bellyCol));
      belly.position.set(0, -0.06, 0.04);
      belly.scale.set(0.8, 0.7, 1.1);
      g.add(belly);
      const headM = new THREE.Mesh(new THREE.SphereGeometry(sparrow ? 0.11 : 0.13, 10, 8), mk(bodyCol));
      headM.position.set(0, 0.16, 0.22);
      g.add(headM);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), mk(0xe08a2a));
      beak.position.set(0, 0.15, 0.36);
      beak.rotation.x = Math.PI / 2;
      g.add(beak);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.4), mk(sparrow ? 0x6d5236 : 0x6d7780));
        wing.position.set(side * 0.24, 0.05, -0.02);
        wing.rotation.z = side * 0.35;
        g.add(wing);
        wings.push(wing);
      }
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.3), mk(bodyCol));
      tail.position.set(0, 0.02, -0.32);
      tail.rotation.x = 0.25;
      g.add(tail);
    }

    g.userData.wings = wings;
    return g;
  }

  buildDropMarker(color) {
    // White dotted ring on the road showing where the mess will land.
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      userData: { disposable: true },
    });
    const dotGeo = new THREE.SphereGeometry(0.065, 6, 5);
    dotGeo.scale(1, 0.35, 1);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const dot = new THREE.Mesh(dotGeo, mat);
      dot.position.set(Math.cos(a) * 0.95, 0.03, Math.sin(a) * 0.95);
      g.add(dot);
    }
    g.userData.mat = mat;
    return g;
  }

  buildSplat(kind) {
    const g = new THREE.Group();
    if (kind === 'poop') {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf5f5e8,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        userData: { disposable: true },
      });
      const core = new THREE.Mesh(new THREE.CircleGeometry(0.34, 10), mat);
      core.rotation.x = -Math.PI / 2;
      g.add(core);
      for (let i = 0; i < 5; i += 1) {
        const blob = new THREE.Mesh(new THREE.CircleGeometry(0.2 + (i % 3) * 0.07, 8), mat);
        blob.rotation.x = -Math.PI / 2;
        blob.position.set(Math.cos(i * 2.1) * 0.35, 0.01, Math.sin(i * 2.1) * 0.3);
        g.add(blob);
      }
      g.userData.mat = mat;
    } else {
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9, userData: { disposable: true } });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f7a32, roughness: 0.9, userData: { disposable: true } });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9, 6), stemMat);
      stem.rotation.z = Math.PI / 2;
      stem.position.y = 0.07;
      g.add(stem);
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), leafMat);
        leaf.position.set(side * 0.3, 0.05, 0);
        leaf.scale.set(1, 0.3, 0.6);
        g.add(leaf);
      }
      g.userData.mat = leafMat;
    }
    return g;
  }

  buildBatMesh() {
    // Dark bat with furry body, fangs and scalloped membrane wings.
    const g = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({
      color: 0x241a1c,
      roughness: 0.9,
      emissive: 0x160809,
      emissiveIntensity: 0.35,
      userData: { disposable: true },
    });
    const membrane = new THREE.MeshStandardMaterial({
      color: 0x2e1f22,
      roughness: 0.85,
      side: THREE.DoubleSide,
      userData: { disposable: true },
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff1a10,
      emissiveIntensity: 2.0,
      userData: { disposable: true },
    });
    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xf2ece0,
      roughness: 0.4,
      userData: { disposable: true },
    });

    // Furry body + head
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), fur);
    body.scale.set(0.85, 0.8, 1.5);
    g.add(body);
    const headM = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), fur);
    headM.position.set(0, 0.04, 0.24);
    g.add(headM);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), fur);
    snout.position.set(0, 0.02, 0.33);
    snout.scale.set(1, 0.7, 0.9);
    g.add(snout);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 5), fur);
      ear.position.set(side * 0.06, 0.15, 0.22);
      ear.rotation.z = side * -0.25;
      g.add(ear);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4), fangMat);
      fang.position.set(side * 0.03, -0.04, 0.36);
      fang.rotation.x = Math.PI;
      g.add(fang);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), eyeMat);
      e.position.set(side * 0.045, 0.06, 0.33);
      g.add(e);
    }

    // Scalloped membrane wings with finger bones
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.52, 0.18);
    shape.lineTo(0.98, 0.06);
    shape.lineTo(0.72, -0.04);
    shape.lineTo(0.82, -0.2);
    shape.lineTo(0.52, -0.1);
    shape.lineTo(0.46, -0.26);
    shape.lineTo(0.24, -0.12);
    shape.lineTo(0.12, -0.2);
    shape.lineTo(0, -0.06);
    const wingGeo = new THREE.ShapeGeometry(shape);
    const wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.1, 0.02, 0.02);
      pivot.userData.side = side;
      const wing = new THREE.Mesh(wingGeo, membrane);
      wing.rotation.x = -Math.PI / 2;
      if (side < 0) wing.scale.x = -1;
      pivot.add(wing);
      for (let i = 0; i < 3; i += 1) {
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.5 + i * 0.1, 4), fur);
        bone.position.set(side * (0.25 + i * 0.05), 0, 0.14 - i * 0.12);
        bone.rotation.z = side * (Math.PI / 2 - 0.15 - i * 0.2);
        pivot.add(bone);
      }
      g.add(pivot);
      wings.push(pivot);
    }
    g.userData.wings = wings;
    g.scale.setScalar(1.1);
    return g;
  }

  buildKichkandiMesh() {
    // Gaunt woman in a blood-stained white sari with wild black hair.
    const g = new THREE.Group();
    const mk = (color, opts = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts, userData: { disposable: true } });
    const sari = mk(0xe9e4da, { emissive: 0xbdb6a8, emissiveIntensity: 0.45, roughness: 0.9 });
    const hairMat = mk(0x070608, { roughness: 0.95 });
    const skin = mk(0xb9b7a8, { emissive: 0x6a665c, emissiveIntensity: 0.3, roughness: 0.7 });
    const socket = mk(0x0a0000, { roughness: 0.9 });
    const eyeMat = mk(0xff2a1a, { emissive: 0xff1a0a, emissiveIntensity: 2.4 });
    const blood = mk(0x6e0401, { emissive: 0x2a0000, emissiveIntensity: 0.4, roughness: 0.6 });
    const mouthMat = mk(0x120000, { roughness: 0.9 });

    // Tattered, blood-stained sari
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.66, 1.5, 10, 1, true), sari);
    skirt.position.y = 0.75;
    g.add(skirt);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const strip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 4), sari);
      strip.position.set(Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.6);
      strip.rotation.x = Math.PI;
      g.add(strip);
    }
    for (let i = 0; i < 4; i += 1) {
      const stain = new THREE.Mesh(new THREE.CircleGeometry(0.12 + (i % 3) * 0.05, 7), blood);
      const a = i * 1.7;
      stain.position.set(Math.cos(a) * 0.35, 0.5 + i * 0.22, Math.sin(a) * 0.35 + 0.25);
      stain.lookAt(0, stain.position.y, 5);
      g.add(stain);
    }

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.3, 5, 8), sari);
    torso.position.y = 1.38;
    g.add(torso);

    // Tilted head: sunken sockets, burning pupils, gaping mouth
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skin);
    head.position.set(0.02, 1.76, 0);
    head.scale.set(0.9, 1.1, 0.9);
    head.rotation.z = 0.18;
    g.add(head);
    for (const side of [-1, 1]) {
      const hole = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), socket);
      hole.position.set(0.02 + side * 0.07, 1.79, 0.15);
      hole.scale.set(1, 1.25, 0.5);
      g.add(hole);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), eyeMat);
      pupil.position.set(0.02 + side * 0.07, 1.79, 0.19);
      g.add(pupil);
    }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), mouthMat);
    mouth.position.set(0.02, 1.66, 0.16);
    mouth.scale.set(0.9, 1.4, 0.5);
    g.add(mouth);

    // Long wild hair, some strands over the face
    const hairGroup = new THREE.Group();
    hairGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, 1.6), hairMat));
    for (let i = 0; i < 9; i += 1) {
      const strand = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.55 + (i % 3) * 0.2, 4, 5), hairMat);
      const a = (i / 9) * Math.PI * 2;
      strand.position.set(Math.cos(a) * 0.13, -0.3 - (i % 3) * 0.08, Math.sin(a) * 0.12 - 0.05);
      strand.rotation.z = Math.cos(a) * 0.35;
      strand.rotation.x = Math.sin(a) * 0.25 + 0.1;
      hairGroup.add(strand);
    }
    hairGroup.position.y = 1.8;
    hairGroup.rotation.z = 0.1;
    g.add(hairGroup);

    // Long reaching arms ending in claws
    const arms = [];
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.2, 1.46, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.42, 4, 6), skin);
      upper.position.y = -0.22;
      shoulder.add(upper);
      const hand = new THREE.Group();
      hand.position.y = -0.46;
      hand.rotation.x = -1.3;
      for (let f = -1; f <= 1; f += 1) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.16, 4), skin);
        claw.position.set(f * 0.04, -0.08, 0);
        claw.rotation.x = Math.PI;
        hand.add(claw);
      }
      shoulder.add(hand);
      shoulder.rotation.x = -1.25;
      g.add(shoulder);
      arms.push(shoulder);
    }

    g.userData.arms = arms;
    g.userData.hair = hairGroup;
    return g;
  }

  spawnCoin(s, lane, y = 0.72) {
    const mesh = new THREE.Mesh(this.coinGeo, this.mats.coin);
    this.placeOnTrack(mesh, s, lane * LANE_SPACING, y);
    this.group.add(mesh);
    this.coins.push({
      mesh,
      s,
      lane,
      lateral: lane * LANE_SPACING,
      y,
      baseY: y,
      collected: false,
      phase: s * 0.35,
    });
  }

  spawnCoinLine(startS, lane, count, step = 2.2, arcJump = false) {
    for (let i = 0; i < count; i += 1) {
      const s = startS + i * step;
      let y = 0.72;
      if (arcJump && count >= 3) {
        const t = i / (count - 1);
        y = 0.72 + Math.sin(t * Math.PI) * 1.48;
      }
      this.spawnCoin(s, lane, y);
    }
  }

  spawnPowerup(s, lane) {
    const types = ['shield', 'magnet', 'double', 'dash'];
    const type = types[this.spawnCounter % types.length];
    const colors = {
      shield: 0x74e5ff,
      magnet: 0xff9b42,
      double: 0xf7dc5c,
      dash: 0xff5a4f,
    };
    const g = new THREE.Group();
    const core = new THREE.Group();
    const itemMat = (color, opts = {}) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.55,
        metalness: 0.12,
        emissive: color,
        emissiveIntensity: 0.28,
        ...opts,
        userData: { disposable: true },
      });

    if (type === 'shield') {
      // Rudraksha bead shield
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 16, 12),
        itemMat(0x8a5a33, { roughness: 0.8, emissiveIntensity: 0.18 })
      );
      bead.scale.set(1, 1.1, 1);
      core.add(bead);
      for (let i = 0; i < 5; i += 1) {
        const groove = new THREE.Mesh(
          new THREE.TorusGeometry(0.345, 0.028, 5, 18),
          itemMat(0x5b3a20, { roughness: 0.9, emissiveIntensity: 0.1 })
        );
        groove.rotation.x = Math.PI / 2;
        groove.rotation.y = (i / 5) * Math.PI;
        groove.position.y = -0.16 + i * 0.08;
        core.add(groove);
      }
      const capMat = itemMat(0xe6b84c, { metalness: 0.7, roughness: 0.3, emissiveIntensity: 0.3 });
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 8), capMat);
      cap.position.y = 0.42;
      core.add(cap);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.12, 8), capMat);
      base.position.y = -0.42;
      core.add(base);
    } else if (type === 'magnet') {
      // Mala prayer-bead ring with a guru bead and tassel
      const beadMat = itemMat(0x7a4a2a, { roughness: 0.75, emissiveIntensity: 0.15 });
      const threadMat = itemMat(0xd94b34, { roughness: 0.7 });
      for (let i = 0; i < 11; i += 1) {
        const a = (i / 11) * Math.PI * 2;
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), beadMat);
        bead.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0);
        bead.scale.set(1, 1, 0.8);
        core.add(bead);
      }
      const guru = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), itemMat(0xe6b84c, { metalness: 0.6, roughness: 0.3 }));
      guru.position.y = -0.46;
      core.add(guru);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), threadMat);
      tassel.position.y = -0.7;
      tassel.rotation.x = Math.PI;
      core.add(tassel);
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 4, 10), threadMat);
      loop.position.y = 0.48;
      core.add(loop);
    } else if (type === 'double') {
      // Marigold (sayapatri) blessing cluster
      const petal = itemMat(0xffa21f, { roughness: 0.6, emissiveIntensity: 0.35 });
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), itemMat(0xffd35c, { emissiveIntensity: 0.4 }));
      core.add(center);
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const r = 0.22 + (i % 3) * 0.06;
        const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), petal);
        blossom.position.set(Math.cos(a) * r, Math.sin(a) * r, (i % 2 ? 0.1 : -0.1));
        blossom.scale.set(1, 0.8, 0.7);
        core.add(blossom);
      }
      const leafMat = itemMat(0x4f6930, { roughness: 0.8, emissiveIntensity: 0.1 });
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), leafMat);
        leaf.position.set(side * 0.34, -0.3, 0);
        leaf.scale.set(0.6, 1.2, 0.35);
        leaf.rotation.z = side * 0.6;
        core.add(leaf);
      }
    } else {
      // Lakhe mask energy
      const face = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 14, 12),
        itemMat(0xd9382a, { roughness: 0.5, emissiveIntensity: 0.3 })
      );
      face.scale.set(0.95, 1.12, 0.6);
      core.add(face);
      const goldMat = itemMat(0xe6b84c, { metalness: 0.65, roughness: 0.28, emissiveIntensity: 0.35 });
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.34, 8), goldMat);
      crown.position.y = 0.42;
      core.add(crown);
      for (let i = 0; i < 3; i += 1) {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2 + i * 0.05, 5), goldMat);
        spire.position.set((i - 1) * 0.15, 0.6 + (i === 1 ? 0.08 : 0), 0);
        core.add(spire);
      }
      const browMat = itemMat(0x5c1410, { roughness: 0.7, emissiveIntensity: 0.12 });
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.1), browMat);
      brow.position.set(0, 0.16, 0.16);
      core.add(brow);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), itemMat(0xf4e3b8, { emissiveIntensity: 0.4 }));
        eye.position.set(side * 0.13, 0.06, 0.18);
        eye.scale.set(1, 0.8, 0.5);
        core.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), itemMat(0x1a1110, { emissiveIntensity: 0 }));
        pupil.position.set(side * 0.13, 0.06, 0.23);
        core.add(pupil);
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), itemMat(0xf4e3b8, { emissiveIntensity: 0.2 }));
        fang.position.set(side * 0.12, -0.22, 0.16);
        fang.rotation.x = Math.PI;
        core.add(fang);
      }
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.06), itemMat(0x2a0b08, { emissiveIntensity: 0.05 }));
      mouth.position.set(0, -0.15, 0.19);
      core.add(mouth);
    }

    const ring = new THREE.Mesh(this.orbRingGeo, this.mats.aura);
    ring.rotation.x = Math.PI / 2;
    g.add(core, ring);
    this.placeOnTrack(g, s, lane * LANE_SPACING, 1.05);
    this.group.add(g);
    this.powerups.push({
      type,
      group: g,
      core,
      ring,
      s,
      lane,
      lateral: lane * LANE_SPACING,
      collected: false,
    });
  }

  spawnObstacle(s, lane, kind) {
    const mesh = this.buildObstacleMesh(kind);
    this.placeOnTrack(mesh, s, lane * LANE_SPACING, 0);
    this.group.add(mesh);
    this.obstacles.push({
      mesh,
      s,
      lane,
      lateral: lane * LANE_SPACING,
      kind,
      hit: false,
    });
  }

  spawnTempo(s, lane) {
    const mesh = this.buildTempoMesh();
    this.placeOnTrack(mesh, s, lane * LANE_SPACING, 0);
    this.group.add(mesh);
    this.tempos.push({
      mesh,
      kind: 'tempo',
      s,
      lane,
      lateral: lane * LANE_SPACING,
      wheels: mesh.userData.wheels || [],
      frontLen: 1.4,
      backLen: 1.4,
      hit: false,
    });
  }

  spawnTrain(s, lane) {
    const mesh = this.buildTrainMesh();
    this.placeOnTrack(mesh, s, lane * LANE_SPACING, 0);
    this.group.add(mesh);
    this.trains.push({
      mesh,
      kind: 'train',
      s,
      lane,
      lateral: lane * LANE_SPACING,
      wheels: mesh.userData.wheels || [],
      frontLen: 3.5,
      backLen: 13,
      hit: false,
    });
  }

  spawnBike(s, lane) {
    const mesh = this.buildBikeMesh();
    this.placeOnTrack(mesh, s, lane * LANE_SPACING, 0);
    this.group.add(mesh);
    this.bikes.push({
      mesh,
      kind: 'bike',
      s,
      lane,
      lateral: lane * LANE_SPACING,
      wheels: mesh.userData.wheels || [],
      frontLen: 1.0,
      backLen: 1.0,
      canJumpOver: true,
      hit: false,
    });
  }

  spawnCrowd(s, lane) {
    const count = 4 + Math.floor(Math.random() * 3);
    const members = [];
    for (let i = 0; i < count; i += 1) {
      const mesh = this.buildPersonMesh();
      this.group.add(mesh);
      members.push({
        mesh,
        offsetS: randRange(Math.random, -2.2, 2.2),
        offsetX: randRange(Math.random, -0.75, 0.75),
        phase: Math.random() * Math.PI * 2,
        walkSpeed: randRange(Math.random, 0.7, 1.3),
        legs: mesh.userData.legs,
        arms: mesh.userData.arms,
        head: mesh.userData.head,
      });
    }
    this.crowds.push({ s, lane, lateral: lane * LANE_SPACING, members, hit: false });
  }

  spawnDropping(s, lane) {
    const kind = this.mode.id === 'jungle' ? 'stem' : 'poop';
    const creatureKind =
      this.mode.id === 'jungle' ? 'monkey' : this.mode.id === 'snow' ? 'sparrow' : 'pigeon';
    const lateral = lane * LANE_SPACING;

    const creature = this.buildCreatureMesh(creatureKind);
    const baseY = creatureKind === 'monkey' ? 4.4 : 4.8;
    // The monkey hangs above the spot; birds wait farther ahead and fly in.
    const startS = creatureKind === 'monkey' ? s : s + 32;
    this.placeOnTrack(creature, startS, lateral, baseY);
    this.group.add(creature);

    const marker = this.buildDropMarker(0xff2a1a);
    this.placeOnTrack(marker, s, lateral, 0);
    marker.visible = false;
    this.group.add(marker);

    this.droppings.push({
      creature,
      creatureKind,
      marker,
      kind,
      s,
      lane,
      lateral,
      creatureS: startS,
      baseY,
      state: 'waiting',
      timer: 0,
      swoopT: 0,
      fallDur: 0.45,
      drop: null,
      dropStartY: baseY,
      splat: null,
      hit: false,
      phase: Math.random() * Math.PI * 2,
      heldStick: creature.userData.stick || null,
    });
  }

  spawnBat(s, lane) {
    const mesh = this.buildBatMesh();
    this.placeOnTrack(mesh, s, lane * LANE_SPACING, 1.35);
    this.group.add(mesh);
    this.bats.push({
      mesh,
      s,
      lane,
      lateral: lane * LANE_SPACING,
      wings: mesh.userData.wings || [],
      hit: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  spawnGhost(s) {
    const mesh = this.buildKichkandiMesh();
    this.group.add(mesh);
    this.ghosts.push({
      mesh,
      s,
      lateral: randRange(Math.random, -3.2, 3.2),
      baseY: randRange(Math.random, 0.15, 0.6),
      speed: randRange(Math.random, 9, 15),
      phase: Math.random() * Math.PI * 2,
      arms: mesh.userData.arms,
      hair: mesh.userData.hair,
    });
  }

  spawnPerson(s) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const lateral = side * randRange(Math.random, 4.55, 5.35);
    const mesh = this.buildPersonMesh();
    this.placeOnTrack(mesh, s, lateral, 0.14);
    this.group.add(mesh);
    this.people.push({
      mesh,
      s,
      lateral,
      dir: Math.random() < 0.5 ? 1 : -1,
      walkSpeed: randRange(Math.random, 0.7, 1.5),
      phase: Math.random() * Math.PI * 2,
      legs: mesh.userData.legs,
      arms: mesh.userData.arms,
      head: mesh.userData.head,
    });
  }

  // Pick a lane with clear road between the player and a vehicle spawn point,
  // so oncoming traffic never drives through barriers or other vehicles.
  pickClearLane(playerS, vehicleS, backLen = 8) {
    const free = LANES.filter((lane) => {
      const blockedByObstacle = this.obstacles.some(
        (o) => o.lane === lane && o.s > playerS + 3 && o.s < vehicleS + backLen
      );
      const blockedByVehicle =
        this.tempos.some((t) => t.lane === lane && Math.abs(t.s - vehicleS) < 34) ||
        this.trains.some((t) => t.lane === lane && Math.abs(t.s - vehicleS) < 40) ||
        this.bikes.some((t) => t.lane === lane && Math.abs(t.s - vehicleS) < 30) ||
        this.crowds.some((c) => c.lane === lane && Math.abs(c.s - vehicleS) < 26);
      return !blockedByObstacle && !blockedByVehicle;
    });
    return free.length ? pick(Math.random, free) : null;
  }

  spawnFallingHazard(s, lane, playerS, speed) {
    const mesh = this.buildFallingMesh();
    const rubble = this.buildRubblePile();
    rubble.visible = false;
    this.placeOnTrack(rubble, s, lane * LANE_SPACING, 0);
    this.group.add(rubble);

    // Random side house / cliff eaves origin
    const sideDir = this.mode.id === 'snow' ? -1 : Math.random() < 0.5 ? -1 : 1;
    const startHeight =
      this.mode.id === 'kathmandu'
        ? randRange(Math.random, 8.6, 11.2)
        : this.mode.id === 'snow'
          ? randRange(Math.random, 15, 20)
          : randRange(Math.random, 13, 18);
    const houseEdgeX = sideDir * 5.35;
    const targetLat = lane * LANE_SPACING;
    const startSideOffset = this.mode.id === 'jungle' ? randRange(Math.random, -1.2, 1.2) : houseEdgeX - targetLat;

    // Rooftop stays hidden until it actually breaks loose from the house
    this.placeOnTrack(mesh, s, targetLat + startSideOffset, startHeight);
    mesh.visible = false;
    this.group.add(mesh);

    // Ground warning ring marks the exact landing lane
    const warnRing = new THREE.Mesh(this.shadowGeo, this.mats.warn.clone());
    warnRing.material.opacity = 0.16;
    warnRing.scale.setScalar(0.95);
    this.placeOnTrack(warnRing, s, targetLat, 0.025);
    this.group.add(warnRing);

    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x120805,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      userData: { disposable: true },
    });
    const shadow = new THREE.Mesh(this.shadowGeo, shadowMat);
    shadow.scale.setScalar(0.5);
    this.placeOnTrack(shadow, s, targetLat + startSideOffset, 0.02);
    shadow.visible = false;
    this.group.add(shadow);

    // Jagged glowing crack above on the house wall (appears before the roof falls)
    const crackHeight =
      this.mode.id === 'kathmandu' ? randRange(Math.random, 5.4, 6.9) : startHeight - 1.35;
    const crack = this.buildCrackEffect();
    const crackMat = crack.userData.crackMat;
    this.placeOnTrack(crack, s, targetLat + startSideOffset, crackHeight);
    crack.rotation.y += sideDir < 0 ? Math.PI / 2 : -Math.PI / 2;
    crack.visible = false;
    this.group.add(crack);

    const crackTime = 0.55;
    const fallDuration = 0.5;

    this.falling.push({
      mesh,
      rubble,
      shadow,
      warnRing,
      crack,
      crackMat,
      s,
      lane,
      lateral: targetLat,
      startHeight,
      startSideOffset,
      y: startHeight,
      progress: 0,
      crackTime,
      fallDuration,
      state: 'waiting', // waiting -> cracking -> falling -> impact
      crackTimer: 0,
      impactTimer: 0,
      landed: false,
      impacted: false,
      hit: false,
      nearMissed: false,
      vanishTimer: null,
      spinX: randRange(Math.random, -2.8, 2.8),
      spinZ: -sideDir * randRange(Math.random, 1.4, 3.2),
    });
  }

  spawnPattern(s, playerS, speed) {
    this.spawnCounter += 1;
    const difficulty = clamp(s / 650, 0, 1);

    const safeLane = pick(Math.random, LANES);
    const otherLanes = LANES.filter((l) => l !== safeLane);
    // Track how far forward this pattern places hazards so the next pattern
    // can be pushed beyond it with a safe, speed-aware gap.
    let reach = 8;

    const roll = Math.random();
    if (roll < 0.07) {
      // Oncoming train: fast, heavy and impossible to jump over.
      const trainS = Math.max(s + 16, playerS + 95);
      const trainLane = this.pickClearLane(playerS, trainS, 16);
      if (trainLane !== null) {
        this.spawnTrain(trainS, trainLane);
        reach = Math.max(reach, trainS - s + 8);
        this.spawnCoinLine(
          s + 5,
          pick(Math.random, LANES.filter((l) => l !== trainLane)),
          4,
          2.1,
          false
        );
      } else {
        this.spawnCoinLine(s + 3, safeLane, 4, 2.2, false);
      }
    } else if (roll < 0.17) {
      // Oncoming Nepali tempo: a three-wheeler driving toward the runner.
      const tempoS = Math.max(s + 14, playerS + 80);
      const tempoLane = this.pickClearLane(playerS, tempoS);
      if (tempoLane !== null) {
        this.spawnTempo(tempoS, tempoLane);
        reach = Math.max(reach, tempoS - s + 8);
        this.spawnCoinLine(
          s + 5,
          pick(Math.random, LANES.filter((l) => l !== tempoLane)),
          4,
          2.1,
          false
        );
      } else {
        this.spawnCoinLine(s + 3, safeLane, 4, 2.2, false);
      }
    } else if (roll < 0.27) {
      // Superbike: very fast oncoming rider. Jump over it or change lane.
      const bikeS = Math.max(s + 18, playerS + 105);
      const bikeLane = this.pickClearLane(playerS, bikeS);
      if (bikeLane !== null) {
        this.spawnBike(bikeS, bikeLane);
        reach = Math.max(reach, bikeS - s + 8);
        this.spawnCoinLine(
          s + 5,
          pick(Math.random, LANES.filter((l) => l !== bikeLane)),
          4,
          2.1,
          false
        );
      } else {
        this.spawnCoinLine(s + 3, safeLane, 4, 2.2, false);
      }
    } else if (roll < 0.48) {
      // Falling hazards with coins
      const fallLane = pick(Math.random, LANES);
      const fallOffset = randRange(Math.random, 9, 13);
      this.spawnFallingHazard(s + fallOffset, fallLane, playerS, speed);
      reach = Math.max(reach, fallOffset);
      if (Math.random() < 0.55) {
        this.spawnCoinLine(s + 5, fallLane, 4, 2.0, false);
      } else {
        this.spawnCoinLine(s + 3, safeLane, 4, 2.2, false);
      }
      if (Math.random() < 0.35 + difficulty * 0.35) {
        const secondLane = pick(Math.random, LANES.filter((l) => l !== fallLane));
        const secondOffset = randRange(Math.random, 13, 18);
        this.spawnFallingHazard(s + secondOffset, secondLane, playerS, speed);
        reach = Math.max(reach, secondOffset);
      }
    } else if (roll < 0.64) {
      // Force jump or slide across lanes sometimes
      const forceKind = Math.random() < 0.55 ? 'jump' : 'slide';
      for (const l of LANES) {
        this.spawnObstacle(s + 8, l, forceKind);
      }
      reach = Math.max(reach, 8);
      this.spawnCoinLine(s + 4, safeLane, 4, 2.0, forceKind === 'jump');
    } else if (roll < 0.8) {
      const obsLane1 = otherLanes[0];
      const obsLane2 = otherLanes[1];
      const k1 = pick(Math.random, ['jump', 'slide', 'jump']); // bias toward jump/slide
      const k2 = pick(Math.random, ['jump', 'slide']);
      this.spawnObstacle(s + 7, obsLane1, k1);
      this.spawnObstacle(s + 9.5, obsLane2, k2);
      reach = Math.max(reach, 9.5);
      this.spawnCoinLine(s + 3, safeLane, 4, 2.1, k1 === 'jump');
    } else if (roll < 0.92) {
      const obsLane = otherLanes[0];
      const fallLane = pick(Math.random, LANES.filter((l) => l !== obsLane));
      const fallOffset = randRange(Math.random, 11.5, 14.5);
      this.spawnObstacle(s + 7, obsLane, pick(Math.random, ['jump', 'slide']));
      this.spawnFallingHazard(s + fallOffset, fallLane, playerS, speed);
      reach = Math.max(reach, 7, fallOffset);
      this.spawnCoinLine(s + 7, fallLane, 3, 2.1, false);
    } else {
      const waveKind = Math.random() < 0.5 ? 'jump' : 'slide';
      for (const l of LANES) {
        this.spawnObstacle(s + 8, l, waveKind);
      }
      reach = Math.max(reach, 8);
      this.spawnCoinLine(s + 4, pick(Math.random, LANES), 4, 2.0, waveKind === 'jump');
    }

    if (this.spawnCounter % 7 === 0) {
      this.spawnPowerup(s + 6, safeLane);
    }

    return reach;
  }

  clearAhead(playerS, range = 26) {
    for (const obs of this.obstacles) {
      if (obs.s >= playerS - 3 && obs.s <= playerS + range) {
        obs.hit = true;
        obs.mesh.visible = false;
      }
    }
    for (const t of this.tempos) {
      if (t.s >= playerS - 3 && t.s <= playerS + range) {
        t.hit = true;
        t.mesh.visible = false;
      }
    }
    for (const t of this.trains) {
      if (t.s >= playerS - 3 && t.s <= playerS + range) {
        t.hit = true;
        t.mesh.visible = false;
      }
    }
    for (const t of this.bikes) {
      if (t.s >= playerS - 3 && t.s <= playerS + range) {
        t.hit = true;
        t.mesh.visible = false;
      }
    }
    for (const b of this.bats) {
      if (b.s >= playerS - 3 && b.s <= playerS + range) {
        b.hit = true;
        b.mesh.visible = false;
      }
    }
    for (const f of this.falling) {
      if (f.s >= playerS - 3 && f.s <= playerS + range) {
        f.hit = true;
        f.mesh.visible = false;
        f.rubble.visible = false;
        f.shadow.visible = false;
        if (f.warnRing) f.warnRing.visible = false;
        if (f.crack) f.crack.visible = false;
      }
    }
  }

  update(dt, player, speed, time, callbacks) {
    const spawnHorizon = player.s + 175;
    while (this.nextSpawnS < spawnHorizon) {
      // `spawnPattern` returns how far forward it placed its last hazard.
      // Push the next group beyond that reach plus a speed-aware gap, so the
      // player always lands and has time to react before the next obstacle.
      const reach = this.spawnPattern(this.nextSpawnS, player.s, speed);
      this.nextSpawnS += Math.max(reach, 8) + minObstacleGap(speed) + Math.random() * 5;
    }

    // Update falling hazards
    for (let i = this.falling.length - 1; i >= 0; i -= 1) {
      const f = this.falling[i];
      if (f.s < player.s - 18) {
        this.removeFalling(i);
        continue;
      }

      const distToPlayer = f.s - player.s;

      if (f.state === 'waiting') {
        // Start the crack exactly one full reaction window before the player arrives:
        // crack + fall + a tiny lead = time for the player to reach the landing lane.
        const triggerDist = Math.max(12, speed * (f.crackTime + f.fallDuration + 0.08));
        if (f.warnRing) f.warnRing.material.opacity = 0.16;
        if (distToPlayer > 2 && distToPlayer <= triggerDist) {
          // Fit the crack + fall into the exact remaining travel time,
          // so the roof lands right as the player reaches that lane.
          const travel = Math.max(0.55, distToPlayer / Math.max(7, speed));
          f.crackTime = clamp(travel * 0.46, 0.34, 0.65);
          f.fallDuration = clamp(travel * 0.54 - 0.05, 0.3, 0.7);
          f.state = 'cracking';
          f.crackTimer = f.crackTime;
          f.mesh.visible = false;
          if (f.crack) {
            f.crack.visible = true;
            f.crackMat.opacity = 0;
          }
          if (f.shadow) f.shadow.visible = true;
          callbacks.onFallWarning?.();
        }
      }

      if (f.state === 'cracking') {
        f.crackTimer -= dt;
        const t = clamp(1 - Math.max(0, f.crackTimer) / f.crackTime, 0, 1);
        // Crack glows and flickers while the roof above is about to give way
        if (f.crack) {
          const flicker = 0.55 + Math.abs(Math.sin(time * 26 + f.s)) * 0.45;
          f.crackMat.opacity = Math.min(1, t * 1.4) * flicker;
          f.crack.scale.setScalar(0.9 + t * 0.18);
        }
        if (f.warnRing) {
          f.warnRing.scale.setScalar(0.95 + Math.sin(time * 18) * 0.12);
          f.warnRing.material.opacity = 0.35 + t * 0.5;
        }
        if (f.shadow) {
          f.shadow.visible = true;
          f.shadow.material.opacity = 0.15 + t * 0.2;
        }
        if (f.crackTimer <= 0) {
          // Re-time the fall from the player's CURRENT speed so it still lands
          // right at the player's feet if the speed changed during the crack.
          const travel = Math.max(0.32, (f.s - player.s) / Math.max(7, speed));
          f.fallDuration = clamp(travel - 0.06, 0.3, 0.95);
          f.state = 'falling';
          f.progress = 0;
          f.mesh.visible = true;
          this.placeOnTrack(f.mesh, f.s, f.lateral + f.startSideOffset, f.startHeight);
          if (f.crack) f.crack.visible = false;
        }
      }

      if (f.state === 'falling') {
        f.progress = Math.min(1, f.progress + dt / f.fallDuration);
        const p = f.progress;
        const ease = p * p;
        f.y = f.startHeight * (1 - ease);
        const currentSideOffset = f.startSideOffset * (1 - ease);
        this.placeOnTrack(f.mesh, f.s, f.lateral + currentSideOffset, f.y);
        f.mesh.rotation.x = (1 - ease) * f.spinX;
        f.mesh.rotation.z = (1 - ease) * f.spinZ;

        this.placeOnTrack(f.shadow, f.s, f.lateral + currentSideOffset, 0.02);
        f.shadow.scale.setScalar(0.5 + p * 0.9);
        f.shadow.material.opacity = 0.3 + p * 0.55;
        if (f.warnRing) {
          this.placeOnTrack(f.warnRing, f.s, f.lateral, 0.025);
          const pulse = 0.85 + Math.sin(time * 20) * 0.15;
          f.warnRing.scale.setScalar((1.05 + p * 0.5) * pulse);
          f.warnRing.material.opacity = Math.min(0.95, 0.55 + p * 0.4);
        }

        if (f.progress >= 1) {
          // Roof reaches the lane: clip the player once if they failed to dodge
          const dz = Math.abs(f.s - player.s);
          const dx = Math.abs(f.lateral - player.lateral);
          if (!f.hit && !player.dead && dz < 1.45 && dx < 1.2) {
            f.hit = true;
            callbacks.onHit?.('fall', f);
          }

          // Crack apart and vanish immediately: no rubble pile is left on the path
          f.state = 'impact';
          f.impactTimer = 0.38;
          f.landed = true;
          f.y = 0;
          f.mesh.visible = false;
          f.shadow.visible = false;
          if (f.warnRing) f.warnRing.visible = false;
          if (f.crack) f.crack.visible = false;
          f.rubble.visible = false;
          if (!f.impacted) {
            f.impacted = true;
            this.spawnShatterFragments(f.s, f.lateral);
            callbacks.onFallImpact?.(roadCenter(f.s) + f.lateral, 0, f.s);
          }
        }
      }

      if (f.state === 'impact') {
        f.impactTimer -= dt;
        // Short danger window so a perfectly-timed arrival still gets hit once
        if (!f.hit && !player.dead) {
          const dz = Math.abs(f.s - player.s);
          const dx = Math.abs(f.lateral - player.lateral);
          if (dz < 1.5 && dx < 1.1) {
            f.hit = true;
            callbacks.onHit?.('fall', f);
          }
        }
        if (f.impactTimer <= 0) {
          this.removeFalling(i);
          continue;
        }
      }

      if (!f.hit && !player.dead) {
        const dz = Math.abs(f.s - player.s);
        const dx = Math.abs(f.lateral - player.lateral);

        if (!f.nearMissed && f.state === 'impact' && dz < 1.9 && dx >= 1.1 && dx < 3.5) {
          f.nearMissed = true;
          callbacks.onNearMiss?.();
        }

        if (f.state === 'falling') {
          const hazardHeight = f.y;
          const playerTop = player.y + (player.isSliding ? 0.85 : 1.55);
          const hitsAir = hazardHeight <= playerTop && hazardHeight >= player.y - 0.6;
          if (dz < 1.15 && dx < 1.05 && hitsAir) {
            f.hit = true;
            callbacks.onHit?.('fall', f);
          }
        }
      }
    }

    // Update shattering 3D debris pieces (bouncing & spinning across street)
    for (let i = this.shatteredPieces.length - 1; i >= 0; i -= 1) {
      const p = this.shatteredPieces[i];
      p.life -= dt;
      if (p.life <= 0 || p.s < player.s - 20) {
        this.group.remove(p.mesh);
        this.shatteredPieces.splice(i, 1);
        continue;
      }
      p.vy -= 21 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.rotation.z += p.rz * dt;
      if (p.mesh.position.y <= 0.08) {
        p.mesh.position.y = 0.08;
        if (p.bounces < 2) {
          p.vy = Math.abs(p.vy) * 0.42;
          p.vx *= 0.65;
          p.vz *= 0.65;
          p.bounces += 1;
        } else {
          p.vy = 0;
          p.vx *= 0.88;
          p.vz *= 0.88;
          p.rx *= 0.85;
          p.ry *= 0.85;
          p.rz *= 0.85;
        }
      }
    }

    // Bats swoop at the runner; touching one starts horror mode.
    if (!callbacks.horrorActive) {
      while (this.nextBatS < player.s + 150) {
        const batLane = pick(Math.random, LANES);
        const busy = this.obstacles.some(
          (o) => o.lane === batLane && Math.abs(o.s - this.nextBatS) < 6
        );
        if (!busy) this.spawnBat(this.nextBatS, batLane);
        this.nextBatS += randRange(Math.random, 130, 210);
      }
    }
    for (let i = this.bats.length - 1; i >= 0; i -= 1) {
      const b = this.bats[i];
      if (b.s < player.s - 12) {
        this.group.remove(b.mesh);
        disposeGroup(b.mesh);
        this.bats.splice(i, 1);
        continue;
      }
      b.s -= Math.min(16 + player.s / 70, 30) * dt;
      this.placeOnTrack(b.mesh, b.s, b.lateral, 1.35);
      b.mesh.position.y = 1.35 + Math.sin(time * 3 + b.phase) * 0.25;
      const flap = Math.abs(Math.sin(time * 22 + b.phase));
      for (const w of b.wings) w.rotation.z = w.userData.side * (0.15 + flap * 0.9);

      if (!b.hit && !player.dead) {
        const dz = Math.abs(b.s - player.s);
        const dx = Math.abs(b.lateral - player.lateral);
        const dodged = player.isSliding || player.jumpHeight > 0.9;
        if (dz < 1.1 && dx < 1.0 && !dodged) {
          b.hit = true;
          callbacks.onHit?.('bat', b);
        }
      }
    }

    // Kichkandi spirits swarm the road while horror mode is active.
    if (callbacks.horrorActive) {
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0 && this.ghosts.length < 24) {
        this.ghostTimer = randRange(Math.random, 0.22, 0.45);
        const count = 1 + Math.floor(Math.random() * 3);
        for (let k = 0; k < count; k += 1) {
          this.spawnGhost(player.s + randRange(Math.random, 42, 78));
        }
      }
    }
    for (let i = this.ghosts.length - 1; i >= 0; i -= 1) {
      const gh = this.ghosts[i];
      if (gh.s < player.s - 10) {
        this.group.remove(gh.mesh);
        disposeGroup(gh.mesh);
        this.ghosts.splice(i, 1);
        continue;
      }
      gh.s -= gh.speed * dt;
      const wob = Math.sin(time * 2.2 + gh.phase);
      this.placeOnTrack(
        gh.mesh,
        gh.s,
        gh.lateral + wob * 0.5,
        gh.baseY + Math.sin(time * 1.7 + gh.phase) * 0.18
      );
      gh.mesh.rotation.y = roadAngle(gh.s) + Math.PI;
      gh.mesh.rotation.z = wob * 0.08;
      gh.arms[0].rotation.x = -1.25 + wob * 0.18;
      gh.arms[1].rotation.x = -1.25 - wob * 0.18;
      gh.hair.rotation.z = 0.1 + wob * 0.12;
    }

    // Oncoming traffic drives toward the runner and speeds up with the score.
    this.updateOncoming(this.tempos, dt, player, time, callbacks, (ps) => Math.min(2.6 + ps / 160, 8.5));
    this.updateOncoming(this.trains, dt, player, time, callbacks, (ps) => Math.min(6.5 + ps / 200, 13));
    this.updateOncoming(this.bikes, dt, player, time, callbacks, (ps) => Math.min(14 + ps / 110, 26));

    // Crowds walking on the road: run around them without touching.
    while (this.nextCrowdS < player.s + 150) {
      const crowdLane = this.pickClearLane(player.s, this.nextCrowdS + 4, 8);
      if (crowdLane !== null) this.spawnCrowd(this.nextCrowdS, crowdLane);
      this.nextCrowdS += randRange(Math.random, 90, 150);
    }
    for (let i = this.crowds.length - 1; i >= 0; i -= 1) {
      const c = this.crowds[i];
      if (c.s < player.s - 16) {
        for (const m of c.members) {
          this.group.remove(m.mesh);
          disposeGroup(m.mesh);
        }
        this.crowds.splice(i, 1);
        continue;
      }
      c.s += 0.9 * dt;
      for (const m of c.members) {
        m.offsetS += m.walkSpeed * dt;
        if (c.hit) m.offsetX += (m.offsetX >= 0 ? 1 : -1) * dt * 1.6;
        const ms = c.s + m.offsetS;
        const lat = c.lateral + m.offsetX;
        this.placeOnTrack(m.mesh, ms, lat, 0);
        const swing = Math.sin(time * 5.4 + m.phase) * 0.55;
        m.legs[0].rotation.x = swing;
        m.legs[1].rotation.x = -swing;
        m.arms[0].rotation.x = -swing * 0.75;
        m.arms[1].rotation.x = swing * 0.75;
        m.head.rotation.y = Math.sin(time * 0.8 + m.phase) * 0.3;

        if (!c.hit && !player.dead) {
          if (Math.abs(ms - player.s) < 0.9 && Math.abs(lat - player.lateral) < 0.85) {
            c.hit = true;
            callbacks.onHit?.('crowd', c);
          }
        }
      }
    }

    // Birds and monkeys overhead: dodge the mess they drop.
    while (this.nextDropS < player.s + 130) {
      const lane = pick(Math.random, LANES);
      const busy = this.obstacles.some(
        (o) => o.lane === lane && Math.abs(o.s - this.nextDropS) < 7
      );
      if (!busy) this.spawnDropping(this.nextDropS, lane);
      this.nextDropS += randRange(Math.random, 70, 120);
    }
    this.updateDroppings(dt, player, speed, time, callbacks);

    // Pedestrians stroll along both sidewalks.
    while (this.nextPersonS < player.s + 165) {
      this.spawnPerson(this.nextPersonS);
      this.nextPersonS += randRange(Math.random, 9, 22);
    }
    for (let i = this.people.length - 1; i >= 0; i -= 1) {
      const p = this.people[i];
      if (p.s < player.s - 14 || p.s > player.s + 195) {
        this.group.remove(p.mesh);
        disposeGroup(p.mesh);
        this.people.splice(i, 1);
        continue;
      }
      p.s += p.dir * p.walkSpeed * dt;
      this.placeOnTrack(p.mesh, p.s, p.lateral, 0.14);
      p.mesh.rotation.y = roadAngle(p.s) + (p.dir > 0 ? 0 : Math.PI);
      const swing = Math.sin(time * 5.2 + p.phase) * 0.55;
      p.legs[0].rotation.x = swing;
      p.legs[1].rotation.x = -swing;
      p.arms[0].rotation.x = -swing * 0.75;
      p.arms[1].rotation.x = swing * 0.75;
      p.head.rotation.y = Math.sin(time * 0.7 + p.phase) * 0.35;
    }

    // Update static obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i -= 1) {
      const obs = this.obstacles[i];
      if (obs.s < player.s - 18) {
        this.group.remove(obs.mesh);
        disposeGroup(obs.mesh);
        this.obstacles.splice(i, 1);
        continue;
      }
      if (!obs.hit && !player.dead) {
        const dz = Math.abs(obs.s - player.s);
        const dx = Math.abs(obs.lateral - player.lateral);
        if (dz < 0.95 && dx < 1.0) {
          let collides = true;
          if (obs.kind === 'jump' && player.jumpHeight > 0.68) collides = false;
          if (obs.kind === 'slide' && player.isSliding) collides = false;
          if (collides) {
            obs.hit = true;
            callbacks.onHit?.(obs.kind, obs);
          }
        }
      }
    }

    // Update coins
    const magnetOn = callbacks.isMagnetActive?.() ?? false;
    for (let i = this.coins.length - 1; i >= 0; i -= 1) {
      const c = this.coins[i];
      if (c.s < player.s - 12 || c.collected) {
        this.group.remove(c.mesh);
        this.coins.splice(i, 1);
        continue;
      }
      c.mesh.rotation.y = time * 3.8 + c.phase;
      c.y = c.baseY + Math.sin(time * 3.8 + c.phase) * 0.1;

      if (magnetOn && c.s - player.s < 14 && c.s - player.s > -2) {
        c.lateral += (player.lateral - c.lateral) * Math.min(1, dt * 11);
        c.s += (player.s - c.s) * Math.min(1, dt * 9);
        c.y += (player.y + 0.9 - c.y) * Math.min(1, dt * 10);
      }

      this.placeOnTrack(c.mesh, c.s, c.lateral, c.y);

      const dz = Math.abs(c.s - player.s);
      const dx = Math.abs(c.lateral - player.lateral);
      const dy = Math.abs(c.y - (player.y + (player.isSliding ? 0.5 : 0.95)));
      if (!player.dead && dz < 1.25 && dx < 1.25 && dy < 1.35) {
        c.collected = true;
        callbacks.onCoin?.(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z);
      }
    }

    // Update powerups
    for (let i = this.powerups.length - 1; i >= 0; i -= 1) {
      const p = this.powerups[i];
      if (p.s < player.s - 12 || p.collected) {
        this.group.remove(p.group);
        disposeGroup(p.group);
        this.powerups.splice(i, 1);
        continue;
      }
      p.core.rotation.y = time * 2.6;
      p.core.rotation.x = Math.sin(time * 2) * 0.4;
      p.ring.rotation.z = time * 2.2;
      p.group.position.y = 1.05 + Math.sin(time * 3.2) * 0.16;

      const dz = Math.abs(p.s - player.s);
      const dx = Math.abs(p.lateral - player.lateral);
      if (!player.dead && dz < 1.3 && dx < 1.3) {
        p.collected = true;
        callbacks.onPowerup?.(p.type);
      }
    }
  }

  updateOncoming(list, dt, player, time, callbacks, speedFor) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const v = list[i];
      const front = v.frontLen ?? 1.4;
      const back = v.backLen ?? 1.4;
      if (v.s < player.s - (back + 12)) {
        this.group.remove(v.mesh);
        disposeGroup(v.mesh);
        list.splice(i, 1);
        continue;
      }

      const vSpeed = speedFor(player.s);
      v.s -= vSpeed * dt;
      this.placeOnTrack(v.mesh, v.s, v.lateral, 0);
      // The models face forward along +s, so flip them to face the runner.
      v.mesh.rotation.y += Math.PI;
      v.mesh.position.y = Math.abs(Math.sin(time * 16 + v.s * 0.6)) * 0.02;
      const wheelSpin = (vSpeed * dt) / 0.34;
      for (const w of v.wheels) w.rotation.x += wheelSpin;

      if (!v.hit && !player.dead) {
        const dx = Math.abs(v.lateral - player.lateral);
        const inLine = player.s > v.s - front - 0.45 && player.s < v.s + back + 0.45;
        const jumpedOver = v.canJumpOver && player.jumpHeight > 1.0;
        if (inLine && dx < 1.0 && !jumpedOver) {
          v.hit = true;
          callbacks.onHit?.(v.kind, v);
        }
      }
    }
  }

  updateDroppings(dt, player, speed, time, callbacks) {
    for (let i = this.droppings.length - 1; i >= 0; i -= 1) {
      const d = this.droppings[i];
      const dist = d.s - player.s;
      if (dist < -14) {
        this.removeDropping(i);
        continue;
      }

      const wings = d.creature.userData.wings || [];
      const flap = Math.sin(time * 18 + d.phase);
      for (let k = 0; k < wings.length; k += 1) {
        const side = wings[k].userData.side ?? (k === 0 ? 1 : -1);
        wings[k].rotation.z = side * (0.25 + flap * 0.6);
      }

      if (d.creatureKind === 'monkey') {
        // Hanging from the rope, swinging gently
        d.creature.position.y = d.baseY + Math.sin(time * 1.6 + d.phase) * 0.12;
        d.creature.rotation.z = Math.sin(time * 1.2 + d.phase) * 0.1;
        const arms = d.creature.userData.arms || [];
        if (d.state === 'waiting' && arms[1]) {
          arms[1].rotation.z = -0.6 + Math.sin(time * 2.5 + d.phase) * 0.2;
        }
      } else if (d.state === 'waiting') {
        // Bird hovers ahead of the marked spot, flapping
        d.creatureS = d.s + 32 + Math.sin(time * 1.3 + d.phase) * 1.5;
        this.placeOnTrack(
          d.creature,
          d.creatureS,
          d.lateral,
          d.baseY + Math.sin(time * 2 + d.phase) * 0.15
        );
      }

      if (d.state === 'waiting') {
        d.marker.visible = dist < 70 && dist > -2;
        if (d.marker.visible) {
          d.marker.scale.setScalar(0.85 + Math.sin(time * 8 + d.phase) * 0.1);
          d.marker.userData.mat.opacity = dist < 28 ? 0.95 : 0.5;
        }
        if (dist > 2 && dist <= Math.max(10, speed * 0.9)) {
          d.state = 'swoop';
          d.timer = 0;
          d.swoopT = 0;
        }
      }

      if (d.state === 'swoop') {
        d.timer += dt;
        if (d.creatureKind === 'monkey') {
          // Wind up the throwing arm, then release the stick
          const arms = d.creature.userData.arms || [];
          const t = clamp(d.timer / 0.35, 0, 1);
          if (arms[1]) arms[1].rotation.z = -0.6 - t * 2.2;
          if (d.timer >= 0.35) this.startDrop(d);
        } else {
          // Dive in from the front to the marked spot
          d.swoopT = Math.min(1, d.swoopT + dt / 0.45);
          d.creatureS = d.s + 32 * (1 - d.swoopT);
          this.placeOnTrack(d.creature, d.creatureS, d.lateral, d.baseY - d.swoopT * 0.8);
          if (d.swoopT >= 1) this.startDrop(d);
        }
      } else if (d.creatureKind !== 'monkey' && d.state !== 'waiting') {
        // The bird keeps flying past the runner
        d.creatureS -= 22 * dt;
        this.placeOnTrack(
          d.creature,
          d.creatureS,
          d.lateral,
          d.baseY + Math.sin(time * 3 + d.phase) * 0.25
        );
      }

      if (d.state === 'falling') {
        d.timer += dt;
        const t = clamp(d.timer / d.fallDur, 0, 1);
        const y = d.dropStartY * (1 - t * t);
        this.placeOnTrack(d.drop, d.s, d.lateral, y);
        d.drop.rotation.x += dt * 9;
        if (t >= 1) {
          d.state = 'splat';
          d.timer = 0;
          this.placeOnTrack(d.drop, d.s, d.lateral, 0.04);
          d.splat = this.buildSplat(d.kind);
          this.placeOnTrack(d.splat, d.s, d.lateral, 0.03);
          this.group.add(d.splat);
        }
      } else if (d.state === 'splat') {
        d.timer += dt;
        const fade = clamp(1 - (d.timer - 1.4) / 0.9, 0, 1);
        if (d.splat) {
          d.splat.scale.setScalar(0.8 + Math.min(0.25, d.timer * 0.6));
          if (d.splat.userData.mat && d.splat.userData.mat.transparent) {
            d.splat.userData.mat.opacity = 0.85 * fade;
          }
        }
        if (d.timer > 2.4) {
          this.removeDropping(i);
          continue;
        }
      }

      // Running under the red dotted area while the mess comes down is fatal
      const fresh = d.state === 'splat' && d.timer < 1.2;
      if (!d.hit && !player.dead && (d.state === 'falling' || fresh)) {
        const dz = Math.abs(d.s - player.s);
        const dx = Math.abs(d.lateral - player.lateral);
        if (dz < 1.3 && dx < 1.0) {
          d.hit = true;
          callbacks.onHit?.('drop', d);
        }
      }
    }
  }

  startDrop(d) {
    if (d.state === 'falling' || d.state === 'splat') return;
    d.state = 'falling';
    d.timer = 0;
    d.dropStartY = d.creature.position.y;
    if (d.heldStick) d.heldStick.visible = false;
    if (d.kind === 'poop') {
      d.drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.6, userData: { disposable: true } })
      );
    } else {
      d.drop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.07, 0.9, 6),
        new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9, userData: { disposable: true } })
      );
    }
    this.group.add(d.drop);
  }

  removeDropping(index) {
    const d = this.droppings[index];
    this.group.remove(d.creature);
    disposeGroup(d.creature);
    this.group.remove(d.marker);
    disposeGroup(d.marker);
    if (d.drop) {
      this.group.remove(d.drop);
      disposeGroup(d.drop);
    }
    if (d.splat) {
      this.group.remove(d.splat);
      disposeGroup(d.splat);
    }
    this.droppings.splice(index, 1);
  }

  removeFalling(index) {
    const f = this.falling[index];
    this.group.remove(f.mesh);
    this.group.remove(f.rubble);
    this.group.remove(f.shadow);
    if (f.warnRing) {
      this.group.remove(f.warnRing);
      f.warnRing.material.dispose();
    }
    if (f.crack) {
      this.group.remove(f.crack);
      disposeGroup(f.crack);
    }
    disposeGroup(f.mesh);
    disposeGroup(f.rubble);
    f.shadow.material.dispose();
    this.falling.splice(index, 1);
  }

  dispose() {
    this.scene.remove(this.group);
    for (const obs of this.obstacles) disposeGroup(obs.mesh);
    for (const t of this.tempos) disposeGroup(t.mesh);
    for (const t of this.trains) disposeGroup(t.mesh);
    for (const t of this.bikes) disposeGroup(t.mesh);
    for (const b of this.bats) disposeGroup(b.mesh);
    for (const gh of this.ghosts) disposeGroup(gh.mesh);
    for (const c of this.crowds) for (const m of c.members) disposeGroup(m.mesh);
    for (const d of this.droppings) {
      disposeGroup(d.creature);
      disposeGroup(d.marker);
      if (d.drop) disposeGroup(d.drop);
      if (d.splat) disposeGroup(d.splat);
    }
    for (const p of this.people) disposeGroup(p.mesh);
    this.contactShadowMat.dispose();
    for (const f of this.falling) {
      disposeGroup(f.mesh);
      disposeGroup(f.rubble);
      f.shadow.material.dispose();
      if (f.warnRing) f.warnRing.material.dispose();
      if (f.crack) disposeGroup(f.crack);
    }
    for (const p of this.powerups) disposeGroup(p.group);
    this.coinGeo.dispose();
    this.shadowGeo.dispose();
    this.orbGeo.dispose();
    this.orbRingGeo.dispose();
    this.tileGeo.dispose();
    this.iceShardGeo.dispose();
    this.pumpkinChunkGeo.dispose();
    this.wheelGeo.dispose();
    this.obstacles.length = 0;
    this.tempos.length = 0;
    this.trains.length = 0;
    this.bikes.length = 0;
    this.bats.length = 0;
    this.ghosts.length = 0;
    this.crowds.length = 0;
    this.droppings.length = 0;
    this.people.length = 0;
    this.falling.length = 0;
    this.shatteredPieces.length = 0;
    this.coins.length = 0;
    this.powerups.length = 0;
  }
}

// Clear distance kept between one obstacle group and the next. Jump airtime is
// ~0.67s, so the gap covers the whole arc plus ~0.6s of reaction/landing time at
// any current speed (roughly 1.3s of breathing room total).
function minObstacleGap(speed) {
  return clamp(speed * 1.3, 22, 38);
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry && !obj.geometry.userData?.shared) obj.geometry.dispose();
    if (obj.material && obj.material.userData?.disposable) {
      obj.material.dispose();
    }
  });
}
