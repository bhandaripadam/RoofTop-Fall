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
    this.falling = [];
    this.shatteredPieces = [];
    this.coins = [];
    this.powerups = [];
    this.nextSpawnS = 30;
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
    if (roll < 0.32) {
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
    } else if (roll < 0.55) {
      // Force jump or slide across lanes sometimes
      const forceKind = Math.random() < 0.55 ? 'jump' : 'slide';
      for (const l of LANES) {
        this.spawnObstacle(s + 8, l, forceKind);
      }
      reach = Math.max(reach, 8);
      this.spawnCoinLine(s + 4, safeLane, 4, 2.0, forceKind === 'jump');
    } else if (roll < 0.75) {
      const obsLane1 = otherLanes[0];
      const obsLane2 = otherLanes[1];
      const k1 = pick(Math.random, ['jump', 'slide', 'jump']); // bias toward jump/slide
      const k2 = pick(Math.random, ['jump', 'slide']);
      this.spawnObstacle(s + 7, obsLane1, k1);
      this.spawnObstacle(s + 9.5, obsLane2, k2);
      reach = Math.max(reach, 9.5);
      this.spawnCoinLine(s + 3, safeLane, 4, 2.1, k1 === 'jump');
    } else if (roll < 0.9) {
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
    this.obstacles.length = 0;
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
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material && obj.material.userData?.disposable) {
      obj.material.dispose();
    }
  });
}
