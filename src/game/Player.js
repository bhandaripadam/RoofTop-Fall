import * as THREE from 'three';
import { clamp, damp } from './utils.js';
import { roadAngle, roadCenter } from './Track.js';

const MODE_LOOKS = {
  kathmandu: {
    cloth: 0xf4eee2,
    cloth2: 0xe9dfcc,
    pants: 0xf4eee2,
    accent: 0xe6b84c,
    trim: 0x274b9e,
    skin: 0xb37452,
    hair: 0x1b120f,
    shoe: 0x2b1d15,
    scarf: 0xc8202f,
  },
  snow: {
    cloth: 0xf1f4f6,
    cloth2: 0xe3e9ec,
    pants: 0xf1f4f6,
    accent: 0xe7c465,
    trim: 0x274b9e,
    skin: 0xbc7f5c,
    hair: 0x1b120f,
    shoe: 0x38271c,
    scarf: 0xc8202f,
  },
  jungle: {
    cloth: 0xf2eddf,
    cloth2: 0xe6ddc9,
    pants: 0xf2eddf,
    accent: 0xe5b74a,
    trim: 0x274b9e,
    skin: 0xb07554,
    hair: 0x1b120f,
    shoe: 0x392719,
    scarf: 0xc8202f,
  },
};

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.03,
    ...opts,
  });
}

function addMesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export class Player {
  constructor(scene, lib, mode) {
    this.scene = scene;
    this.lib = lib;
    this.mode = mode;
    this.group = new THREE.Group();
    this.visual = new THREE.Group();
    this.group.add(this.visual);
    this.visual.scale.setScalar(0.92);
    scene.add(this.group);

    this.s = 0;
    this.lane = 0;
    this.targetLane = 0;
    this.lateral = 0;
    this.ground = 0.08;
    this.y = this.ground;
    this.vy = 0;
    this.onGround = true;
    this.isSliding = false;
    this.slideTimer = 0;
    this.stumbleTimer = 0;
    this.dead = false;
    this.deathTime = 0;
    this.runPhase = 0;
    this.idleTime = 0;
    this.prevLateral = 0;
    this.lean = 0;
    this.speed = 0;
    this.laneSwitchPulse = 0;
    this.jumpBuffer = 0;
    this.slideBuffer = 0;
    this.jumpSquash = 0;
    this.blinkTimer = 1.8;
    this.blinkTime = 0;
    this.shielded = false;
    this.shieldColor = 0x8ce9ff;
    this.materials = {};
    this.attachments = {};

    this.buildModel();
    this.buildShadow();
    this.buildAura();
    this.applyLook(mode);
    this.setShield(false);
    this.placeAt(0, 0, 0);
  }

  buildModel() {
    const m = this.materials;
    m.cloth = mat(0xb92c24, { map: this.lib.fabric, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.7 });
    m.cloth2 = mat(0x7c1c17, { map: this.lib.fabric, roughness: 0.68, metalness: 0.0, envMapIntensity: 0.6 });
    m.pants = mat(0x24232c, { map: this.lib.fabric, roughness: 0.7, metalness: 0.0 });
    m.accent = mat(0xe6b84c, { metalness: 0.55, roughness: 0.3, emissive: 0x2a1c02, emissiveIntensity: 0.14 });
    m.trim = mat(0xf4e3b8, { map: this.lib.fabric, roughness: 0.66 });
    m.skin = mat(0xb37452, { map: this.lib.skinDetail, roughness: 0.46, metalness: 0.0, emissive: 0x1c0b05, emissiveIntensity: 0.18 });
    m.lip = mat(0x9a4c42, { roughness: 0.42 });
    m.cheek = mat(0xc46958, { roughness: 0.6 });
    m.hair = mat(0x1b120f, { roughness: 0.5, metalness: 0.06 });
    m.shoe = mat(0x2b1d15, { roughness: 0.52 });
    m.sole = mat(0xe6dcc8, { roughness: 0.78 });
    m.scarf = mat(0xd94b34, { map: this.lib.fabric, roughness: 0.68 });
    m.eye = mat(0x18110e, { roughness: 0.18 });
    m.iris = mat(0x3a2417, { roughness: 0.22 });
    m.white = mat(0xfaf3e4, { roughness: 0.32 });
    m.fur = mat(0xe8dcc3, { roughness: 0.95 });
    m.dhaka = new THREE.MeshStandardMaterial({ map: this.lib.dhakaFlag, roughness: 0.84, metalness: 0.02 });
    m.flagBlue = mat(0x123c8c, { roughness: 0.62 });

    const visual = this.visual;

    // Sculpted pelvis & flared traditional pleated tunic skirt (Gunyo-Cholo / Kurta)
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 0.76;
    visual.add(this.pelvis);

    const skirtProfile = [
      new THREE.Vector2(0.0, 0.22),
      new THREE.Vector2(0.16, 0.2),
      new THREE.Vector2(0.19, 0.08),
      new THREE.Vector2(0.24, -0.08),
      new THREE.Vector2(0.27, -0.2),
      new THREE.Vector2(0.25, -0.21),
    ];
    const skirtGeo = new THREE.LatheGeometry(skirtProfile, 26);
    addMesh(this.pelvis, skirtGeo, m.cloth2, 0, 0, 0);

    // Golden embroidered skirt hem & patuka waist sash
    const hemRing = addMesh(this.pelvis, new THREE.TorusGeometry(0.26, 0.018, 6, 22), m.accent, 0, -0.19, 0);
    hemRing.rotation.x = Math.PI / 2;

    // Soft pleat folds so the skirt reads as fabric instead of a smooth cone
    for (const [foldY, foldR] of [[-0.13, 0.258], [-0.03, 0.24], [0.07, 0.215]]) {
      const fold = addMesh(this.pelvis, new THREE.TorusGeometry(foldR, 0.011, 5, 26), m.cloth2, 0, foldY, 0);
      fold.rotation.x = Math.PI / 2;
      fold.scale.set(1, 1, 0.96);
    }

    // Anatomically tapered torso (waist -> ribcage -> rounded shoulders)
    this.torso = new THREE.Group();
    this.torso.position.y = 0.82;
    visual.add(this.torso);

    const torsoProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.155, 0.02),
      new THREE.Vector2(0.145, 0.12),
      new THREE.Vector2(0.185, 0.3),
      new THREE.Vector2(0.205, 0.43),
      new THREE.Vector2(0.15, 0.49),
      new THREE.Vector2(0.08, 0.51),
    ];
    const torsoMesh = addMesh(this.torso, new THREE.LatheGeometry(torsoProfile, 26), m.cloth);
    torsoMesh.scale.set(1.08, 1, 0.74);

    // Traditional wrapped Nepali Cholo front flap & golden buttons
    const lapel = addMesh(this.torso, new THREE.CylinderGeometry(0.12, 0.15, 0.44, 12, 1, false, -0.5, 1.0), m.trim, 0, 0.25, 0.045);
    lapel.scale.set(1, 1, 0.7);
    for (let i = 0; i < 3; i += 1) {
      addMesh(this.torso, new THREE.SphereGeometry(0.019, 8, 6), m.accent, 0.04, 0.14 + i * 0.11, 0.145);
    }

    // Woven Patuka waist sash (curved torus)
    const sash = addMesh(this.torso, new THREE.TorusGeometry(0.158, 0.036, 8, 22), m.dhaka, 0, 0.05, 0);
    sash.rotation.x = Math.PI / 2;
    sash.scale.set(1.06, 0.78, 1);

    // Rounded shoulders
    for (const side of [-1, 1]) {
      addMesh(this.torso, new THREE.SphereGeometry(0.09, 10, 8), m.cloth, side * 0.2, 0.42, 0);
    }

    // Sculpted neck + collarbone
    addMesh(visual, new THREE.CapsuleGeometry(0.058, 0.08, 6, 10), m.skin, 0, 1.34, 0.01);
    const necklace = addMesh(visual, new THREE.TorusGeometry(0.072, 0.011, 5, 20), m.accent, 0, 1.315, 0.02);
    necklace.rotation.x = Math.PI / 2 + 0.12;

    // Realistic sculpted head
    this.head = new THREE.Group();
    this.head.position.set(0, 1.5, 0.01);
    visual.add(this.head);

    // Cranium + tapered jaw/chin
    const cranium = addMesh(this.head, new THREE.SphereGeometry(0.185, 26, 20), m.skin, 0, 0.02, -0.01);
    cranium.scale.set(0.92, 1.02, 0.96);
    const jaw = addMesh(this.head, new THREE.SphereGeometry(0.142, 20, 14), m.skin, 0, -0.055, 0.02);
    jaw.scale.set(0.84, 0.92, 0.9);

    // Ears
    for (const side of [-1, 1]) {
      const ear = addMesh(this.head, new THREE.SphereGeometry(0.038, 8, 6), m.skin, side * 0.168, 0.0, -0.01);
      ear.scale.set(0.45, 1.0, 0.7);
      addMesh(this.head, new THREE.SphereGeometry(0.015, 6, 4), m.accent, side * 0.172, -0.035, 0);
    }

    // Sculpted nose & nostrils
    const nose = addMesh(this.head, new THREE.CapsuleGeometry(0.016, 0.035, 4, 8), m.skin, 0, -0.01, 0.172);
    nose.rotation.x = -0.35;

    // Expressive eyes (sclera, iris, pupil, highlight, eyebrows)
    this.eyeGroups = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.064, 0.03, 0.148);
      this.head.add(eye);
      this.eyeGroups.push(eye);
      const sclera = addMesh(eye, new THREE.SphereGeometry(0.028, 12, 10), m.white, 0, 0, 0);
      sclera.scale.set(1.08, 0.85, 0.65);
      addMesh(eye, new THREE.SphereGeometry(0.018, 10, 8), m.iris, 0, 0, 0.015).scale.z = 0.6;
      addMesh(eye, new THREE.SphereGeometry(0.011, 8, 6), m.eye, 0, 0, 0.023);
      addMesh(eye, new THREE.SphereGeometry(0.005, 6, 4), m.white, side * 0.007, 0.008, 0.03);

      const brow = addMesh(this.head, new THREE.CapsuleGeometry(0.009, 0.042, 4, 6), m.hair, side * 0.065, 0.068, 0.16);
      brow.rotation.z = Math.PI / 2 - side * 0.12;

      const cheek = addMesh(this.head, new THREE.SphereGeometry(0.028, 8, 6), m.cheek, side * 0.105, -0.025, 0.132);
      cheek.scale.set(1, 0.7, 0.4);
    }

    // Lips
    const smile = addMesh(this.head, new THREE.TorusGeometry(0.032, 0.007, 5, 10, Math.PI), m.lip, 0, -0.06, 0.155);
    smile.rotation.z = Math.PI;

    // Hair cap, bangs & swinging back braid
    const hairCap = addMesh(
      this.head,
      new THREE.SphereGeometry(0.192, 24, 18, 0, Math.PI * 2, 0, 1.45),
      m.hair,
      0,
      0.03,
      -0.02
    );
    hairCap.scale.set(0.95, 1.02, 0.98);
    for (const side of [-1, 1]) {
      const lock = addMesh(this.head, new THREE.CapsuleGeometry(0.035, 0.11, 5, 8), m.hair, side * 0.135, -0.01, -0.08);
      lock.rotation.x = 0.25;
    }
    // Fine strand detail around the hairline for a less "helmet-like" look
    for (let i = 0; i < 5; i += 1) {
      const strand = addMesh(
        this.head,
        new THREE.CapsuleGeometry(0.012, 0.1, 4, 6),
        m.hair,
        (i - 2) * 0.052,
        -0.045,
        -0.145
      );
      strand.rotation.x = 0.42;
      strand.rotation.z = (i - 2) * 0.07;
    }

    this.braid = new THREE.Group();
    this.braid.position.set(0, -0.04, -0.175);
    this.head.add(this.braid);
    for (let i = 0; i < 4; i += 1) {
      addMesh(this.braid, new THREE.SphereGeometry(0.042 - i * 0.006, 8, 6), m.hair, 0, -i * 0.065, -i * 0.015);
    }
    addMesh(this.braid, new THREE.SphereGeometry(0.026, 6, 5), m.accent, 0, -0.24, -0.055);

    // Traditional Dhaka Topi in Nepal-flag crimson and blue
    this.topi = new THREE.Group();
    this.topi.position.set(0, 0.175, -0.015);
    this.topi.rotation.z = 0.05;
    this.topi.rotation.x = -0.06;
    this.head.add(this.topi);
    // Folded blue band with a gold edge
    addMesh(this.topi, new THREE.CylinderGeometry(0.175, 0.195, 0.075, 22), m.flagBlue, 0, -0.045, 0);
    addMesh(this.topi, new THREE.TorusGeometry(0.193, 0.012, 5, 22), m.accent, 0, -0.082, 0).rotation.x = Math.PI / 2;
    // Patterned crimson crown tapering to a flat top
    addMesh(this.topi, new THREE.CylinderGeometry(0.135, 0.172, 0.11, 22), m.dhaka, 0, 0.045, 0);
    addMesh(this.topi, new THREE.CylinderGeometry(0.135, 0.135, 0.018, 22), m.dhaka, 0, 0.108, 0);
    addMesh(this.topi, new THREE.TorusGeometry(0.137, 0.01, 5, 22), m.accent, 0, 0.118, 0).rotation.x = Math.PI / 2;
    addMesh(this.topi, new THREE.SphereGeometry(0.018, 8, 6), m.accent, 0, 0.12, 0.045);

    // Multi-segment animated scarf / patuka
    this.scarf = new THREE.Group();
    this.scarf.position.set(0, 1.3, -0.01);
    visual.add(this.scarf);
    const scarfRing = addMesh(this.scarf, new THREE.TorusGeometry(0.125, 0.042, 8, 18), m.scarf, 0, 0, 0);
    scarfRing.rotation.x = Math.PI / 2;

    this.scarfSeg1 = new THREE.Group();
    this.scarfSeg1.position.set(-0.04, -0.02, -0.12);
    this.scarf.add(this.scarfSeg1);
    const seg1Mesh = addMesh(this.scarfSeg1, new THREE.CapsuleGeometry(0.042, 0.18, 5, 8), m.scarf, 0, -0.11, 0);
    seg1Mesh.scale.set(1.4, 1, 0.45);

    this.scarfSeg2 = new THREE.Group();
    this.scarfSeg2.position.set(0, -0.21, 0);
    this.scarfSeg1.add(this.scarfSeg2);
    const seg2Mesh = addMesh(this.scarfSeg2, new THREE.CapsuleGeometry(0.038, 0.16, 5, 8), m.scarf, 0, -0.1, 0);
    seg2Mesh.scale.set(1.35, 1, 0.42);
    // Keep compatibility reference
    this.scarfTail = this.scarfSeg1;

    // Snow mode fur collar & hood
    const collar = addMesh(visual, new THREE.TorusGeometry(0.165, 0.055, 8, 18), m.fur, 0, 1.29, 0);
    collar.rotation.x = Math.PI / 2;
    const hood = addMesh(
      this.head,
      new THREE.SphereGeometry(0.215, 14, 10, 0, Math.PI * 2, 0, 1.65),
      m.cloth2,
      0,
      0.025,
      -0.03
    );
    hood.scale.set(0.98, 1.04, 0.96);
    this.attachments.snowCollar = collar;
    this.attachments.hood = hood;
    collar.visible = this.mode.id === 'snow';
    hood.visible = this.mode.id === 'snow';

    // Articulated organic arms (shoulder -> upper arm -> elbow -> forearm -> sculpted hand)
    this.arms = {};
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.225, 1.24, 0);
      visual.add(shoulder);
      addMesh(shoulder, new THREE.CapsuleGeometry(0.052, 0.18, 8, 14), m.cloth, 0, -0.12, 0);
      // Embroidered sleeve cuff
      const cuff = addMesh(shoulder, new THREE.TorusGeometry(0.055, 0.012, 5, 16), m.trim, 0, -0.205, 0);
      cuff.rotation.x = Math.PI / 2;

      const elbow = new THREE.Group();
      elbow.position.y = -0.24;
      shoulder.add(elbow);
      addMesh(elbow, new THREE.SphereGeometry(0.044, 8, 6), m.cloth2, 0, 0, 0);
      addMesh(elbow, new THREE.CapsuleGeometry(0.042, 0.16, 8, 14), m.skin, 0, -0.11, 0);
      // Bangle
      const bangle = addMesh(elbow, new THREE.TorusGeometry(0.043, 0.01, 5, 12), m.accent, 0, -0.18, 0);
      bangle.rotation.x = Math.PI / 2;
      // Hand + thumb
      const palm = addMesh(elbow, new THREE.SphereGeometry(0.046, 8, 6), m.skin, 0, -0.23, 0.01);
      palm.scale.set(0.85, 1.15, 0.65);
      addMesh(elbow, new THREE.CapsuleGeometry(0.014, 0.028, 4, 6), m.skin, -side * 0.032, -0.22, 0.025);

      this.arms[side] = { shoulder, elbow };
      shoulder.rotation.z = side * 0.1;
    }

    // Articulated organic legs (hip -> thigh -> knee -> calf -> ankle -> sculpted shoe)
    this.legs = {};
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.105, 0.72, 0);
      visual.add(hip);
      addMesh(hip, new THREE.CapsuleGeometry(0.072, 0.22, 8, 14), m.pants, 0, -0.16, 0);

      const knee = new THREE.Group();
      knee.position.y = -0.32;
      hip.add(knee);
      addMesh(knee, new THREE.SphereGeometry(0.062, 8, 6), m.pants, 0, 0, 0);
      addMesh(knee, new THREE.CapsuleGeometry(0.056, 0.22, 8, 14), m.pants, 0, -0.16, 0);

      // Sculpted shoe (upper + rounded toe + cushioned sole)
      const ankle = new THREE.Group();
      ankle.position.set(0, -0.32, 0.03);
      knee.add(ankle);
      const shoeGroup = new THREE.Group();
      ankle.add(shoeGroup);
      const upper = addMesh(shoeGroup, new THREE.CapsuleGeometry(0.058, 0.12, 8, 12), m.shoe, 0, 0.015, 0.02);
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(1.05, 1, 0.85);
      const sole = addMesh(shoeGroup, new THREE.CapsuleGeometry(0.06, 0.13, 5, 10), m.sole, 0, -0.02, 0.02);
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.08, 1, 0.42);

      this.legs[side] = { hip, knee, ankle };
    }

    // Woven coin pouch at waist
    this.bag = new THREE.Group();
    this.bag.position.set(-0.2, 0.84, -0.1);
    const pouch = addMesh(this.bag, new THREE.SphereGeometry(0.095, 10, 8), m.accent);
    pouch.scale.set(0.85, 1.1, 0.78);
    addMesh(this.bag, new THREE.TorusGeometry(0.045, 0.014, 5, 12), m.cloth2, 0, 0.08, 0).rotation.x = Math.PI / 2;
    visual.add(this.bag);
  }

  buildShadow() {
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.lib.dust,
      color: 0x180d08,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.05), shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 1;
    this.scene.add(this.shadow);
  }

  buildAura() {
    this.aura = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: this.shieldColor,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.auraMaterial = ringMat;
    this.auraRings = [];
    for (let i = 0; i < 2; i += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76 + i * 0.14, 0.022, 5, 32), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.7 + i * 0.22;
      this.aura.add(ring);
      this.auraRings.push(ring);
    }
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 18, 12),
      new THREE.MeshBasicMaterial({
        color: this.shieldColor,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    shell.position.y = 0.9;
    this.aura.add(shell);
    this.auraShell = shell;
    this.aura.visible = false;
    this.visual.add(this.aura);
  }

  applyLook(mode) {
    this.mode = mode;
    const look = MODE_LOOKS[mode.id] || MODE_LOOKS.kathmandu;
    const m = this.materials;
    m.cloth.color.setHex(look.cloth);
    m.cloth2.color.setHex(look.cloth2);
    m.pants.color.setHex(look.pants);
    m.accent.color.setHex(look.accent);
    m.trim.color.setHex(look.trim);
    m.skin.color.setHex(look.skin);
    m.shoe.color.setHex(look.shoe);
    m.scarf.color.setHex(look.scarf);
    if (this.attachments.snowCollar) this.attachments.snowCollar.visible = mode.id === 'snow';
    if (this.attachments.hood) this.attachments.hood.visible = mode.id === 'snow';
  }

  setShield(active, color = this.shieldColor) {
    this.shielded = active;
    this.shieldColor = color;
    this.aura.visible = active;
    this.auraMaterial.color.setHex(color);
    this.auraShell.material.color.setHex(color);
  }

  placeAt(s, lane, lateral = lane * 2.65) {
    this.s = s;
    this.lane = lane;
    this.targetLane = lane;
    this.lateral = lateral;
    this.prevLateral = lateral;
    this.group.position.set(roadCenter(s) + lateral, this.ground, s);
    this.group.rotation.y = roadAngle(s);
    this.shadow.position.set(this.group.position.x, 0.02, this.group.position.z);
    this.jumpBuffer = 0;
    this.slideBuffer = 0;
    this.jumpSquash = 0;
    this.visual.scale.set(0.92, 0.92, 0.92);
  }

  switchLane(direction) {
    if (this.dead) return false;
    // Lane changes work on the ground, mid-jump, and while sliding.
    const next = clamp(this.targetLane + direction, -1, 1);
    if (next === this.targetLane) return false;
    this.targetLane = next;
    this.laneSwitchPulse = 1;
    // Small anticipation lean so lane changes read instantly.
    this.lean = clamp(this.lean + direction * 0.05, -0.5, 0.5);
    return true;
  }

  jump() {
    if (this.dead) return false;
    if (this.isSliding && this.onGround) {
      // Jumping cancels a slide — feels far more responsive.
      this.isSliding = false;
      this.slideTimer = 0;
    }
    if (this.onGround) {
      this.startJump();
      return true;
    }
    // Buffer a slightly-early jump and fire it the moment we land.
    this.jumpBuffer = 0.16;
    return true;
  }

  startJump() {
    this.vy = 9.3;
    this.onGround = false;
    this.jumpBuffer = 0;
    this.jumpSquash = 0.18;
  }

  slide() {
    if (this.dead) return false;
    if (this.onGround) {
      this.startSlide();
      return true;
    }
    // Mid-air: dive down immediately and slide the moment we touch the ground.
    this.vy = Math.min(this.vy, -16);
    this.jumpBuffer = 0;
    this.slideBuffer = 0.5;
    return true;
  }

  startSlide() {
    this.isSliding = true;
    this.slideTimer = 0.62;
    this.slideBuffer = 0;
    this.vy = Math.min(this.vy, 0);
  }

  stumble() {
    if (this.dead) return;
    this.stumbleTimer = 0.55;
    this.vy = Math.max(this.vy, 2.6);
    this.onGround = false;
  }

  bounce() {
    if (this.dead) return;
    this.vy = Math.max(this.vy, 3.5);
    this.onGround = false;
  }

  get jumpHeight() {
    return Math.max(0, this.y - this.ground);
  }

  update(dt, speed, time) {
    this.speed = speed;
    if (this.dead) {
      this.deathTime += dt;
      this.visual.rotation.z = Math.min(1.45, this.deathTime * 3.6);
      this.visual.rotation.x += dt * 2.4;
      this.visual.position.y = Math.max(-0.4, -this.deathTime * 1.15);
      return;
    }

    // Natural blinking keeps the face alive without extra geometry.
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.2 + Math.random() * 2.8;
      this.blinkTime = 0.13;
    }
    this.blinkTime = Math.max(0, this.blinkTime - dt);
    const blink = this.blinkTime > 0 ? Math.sin((this.blinkTime / 0.13) * Math.PI) : 0;
    for (const eye of this.eyeGroups) eye.scale.y = 1 - blink * 0.88;

    this.prevLateral = this.lateral;
    const target = this.targetLane * 2.65;
    this.lateral = damp(this.lateral, target, 19, dt);
    if (Math.abs(this.lateral - target) < 0.015) this.lateral = target;

    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.slideBuffer > 0) this.slideBuffer = Math.max(0, this.slideBuffer - dt);
    this.jumpSquash = Math.max(0, this.jumpSquash - dt * 1.6);
    // Landing squash-and-stretch for weighty, readable jumps
    const baseScale = 0.92;
    this.visual.scale.set(
      baseScale * (1 + this.jumpSquash * 0.12),
      baseScale * (1 - this.jumpSquash * 0.24),
      baseScale
    );

    if (!this.onGround) {
      // Snappier rise, heavier fall — reads as real gravity.
      const gravity = this.vy > 0 ? 26 : 34;
      this.vy -= gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= this.ground) {
        this.y = this.ground;
        this.vy = 0;
        this.onGround = true;
        // Fire any buffered action the instant we touch down.
        if (this.jumpBuffer > 0) this.startJump();
        else if (this.slideBuffer > 0) this.startSlide();
      }
    }

    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this.isSliding = false;
    }
    if (this.stumbleTimer > 0) {
      this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    }

    const s = this.s;
    const angle = roadAngle(s);
    this.group.position.x = roadCenter(s) + this.lateral;
    this.group.position.z = s;
    this.group.position.y = this.y;
    this.group.rotation.y = angle;

    const lateralVelocity = (this.lateral - this.prevLateral) / Math.max(dt, 0.001);
    this.lean = damp(this.lean, -lateralVelocity * 0.026, 9, dt);
    this.laneSwitchPulse = Math.max(0, this.laneSwitchPulse - dt * 3.5);

    this.runPhase += dt * (5.8 + speed * 0.22);
    const run = Math.sin(this.runPhase);
    const run2 = Math.sin(this.runPhase * 2);
    const moving = speed > 0.1;

    if (this.isSliding) {
      this.visual.rotation.x = damp(this.visual.rotation.x, 1.15, 18, dt);
      this.visual.rotation.z = damp(this.visual.rotation.z, this.lean * 1.6, 12, dt);
      this.visual.position.y = damp(this.visual.position.y, -0.35, 20, dt);
      this.legs[-1].hip.rotation.x = -0.55;
      this.legs[1].hip.rotation.x = -0.2;
      this.legs[-1].knee.rotation.x = 0.55;
      this.legs[1].knee.rotation.x = 0.55;
      this.legs[-1].ankle.rotation.x = 0.45;
      this.legs[1].ankle.rotation.x = 0.45;
      this.arms[-1].shoulder.rotation.x = 0.85;
      this.arms[1].shoulder.rotation.x = 0.85;
      this.arms[-1].elbow.rotation.x = -1.0;
      this.arms[1].elbow.rotation.x = -1.0;
      this.scarfSeg1.rotation.x = 1.2;
      this.scarfSeg2.rotation.x = 0.4;
    } else if (!this.onGround) {
      const stumbleWobble = this.stumbleTimer > 0 ? Math.sin(time * 28) * 0.22 : 0;
      this.visual.rotation.x = damp(this.visual.rotation.x, 0.24, 10, dt);
      this.visual.rotation.z = damp(this.visual.rotation.z, this.lean * 1.2 + stumbleWobble, 12, dt);
      this.visual.position.y = damp(this.visual.position.y, 0, 12, dt);
      this.legs[-1].hip.rotation.x = 0.72;
      this.legs[1].hip.rotation.x = -0.35;
      this.legs[-1].knee.rotation.x = 0.85;
      this.legs[1].knee.rotation.x = 0.22;
      this.legs[-1].ankle.rotation.x = -0.35;
      this.legs[1].ankle.rotation.x = 0.3;
      this.arms[-1].shoulder.rotation.x = -1.65;
      this.arms[1].shoulder.rotation.x = -1.55;
      this.arms[-1].elbow.rotation.x = -0.45;
      this.arms[1].elbow.rotation.x = -0.45;
      this.scarfSeg1.rotation.x = 1.15;
      this.scarfSeg2.rotation.x = 0.35;
    } else if (moving) {
      const stumbleTilt = this.stumbleTimer > 0 ? Math.sin(time * 32) * 0.16 : 0;
      const stride = run;
      const weight = Math.abs(run2);
      // Grounded, weight-shifted run: modest lean, hip/shoulder counter-rotation,
      // heel-to-toe foot roll and a natural two-beat bob.
      this.visual.rotation.x = damp(this.visual.rotation.x, 0.12 + Math.min(0.07, speed * 0.0019), 9, dt);
      this.visual.rotation.z = damp(this.visual.rotation.z, this.lean * 0.85 + stride * 0.022 + stumbleTilt, 9, dt);
      this.visual.position.y = damp(this.visual.position.y, weight * 0.038, 20, dt);
      this.torso.rotation.y = -stride * 0.1;
      this.pelvis.rotation.y = stride * 0.075;
      this.head.rotation.z = -this.lean * 0.32 - stride * 0.014;
      this.head.rotation.y = stride * 0.025;

      const legSwing = stride * 0.78;
      this.legs[-1].hip.rotation.x = legSwing;
      this.legs[1].hip.rotation.x = -legSwing;
      this.legs[-1].knee.rotation.x = Math.max(0, -stride) * 1.12 + 0.1;
      this.legs[1].knee.rotation.x = Math.max(0, stride) * 1.12 + 0.1;
      this.legs[-1].ankle.rotation.x = -Math.max(0, stride) * 0.5 + Math.max(0, -stride) * 0.18;
      this.legs[1].ankle.rotation.x = -Math.max(0, -stride) * 0.5 + Math.max(0, stride) * 0.18;

      this.arms[-1].shoulder.rotation.x = -legSwing * 0.7 - 0.1;
      this.arms[1].shoulder.rotation.x = legSwing * 0.7 - 0.1;
      this.arms[-1].shoulder.rotation.z = 0.12 + weight * 0.03;
      this.arms[1].shoulder.rotation.z = -0.12 - weight * 0.03;
      this.arms[-1].elbow.rotation.x = -1.02 - Math.max(0, stride) * 0.3;
      this.arms[1].elbow.rotation.x = -1.02 - Math.max(0, -stride) * 0.3;

      this.braid.rotation.x = 0.32 + weight * 0.26;
      this.braid.rotation.z = Math.sin(this.runPhase * 0.8) * 0.13;
      this.scarfSeg1.rotation.x = 0.42 + weight * 0.4;
      this.scarfSeg1.rotation.z = Math.sin(this.runPhase * 0.7) * 0.2;
      this.scarfSeg2.rotation.x = 0.28 + Math.cos(this.runPhase * 1.1) * 0.24;
    } else {
      this.idleUpdate(dt, time);
      return;
    }

    this.shadow.position.set(this.group.position.x, 0.022, this.group.position.z);
    const jumpT = clamp(this.jumpHeight / 2, 0, 1);
    this.shadow.scale.setScalar(1 - jumpT * 0.45);
    this.shadow.material.opacity = 0.45 - jumpT * 0.22;

    if (this.aura.visible) {
      const t = time * 2;
      this.aura.rotation.y = t * 0.8;
      this.auraRings[0].rotation.z = t;
      this.auraRings[1].rotation.z = -t * 1.2;
      this.auraShell.scale.setScalar(0.96 + Math.sin(t * 1.7) * 0.035);
      this.auraMaterial.opacity = 0.4 + Math.sin(t * 2.2) * 0.12;
    }
    this.bag.position.y = 0.84 + Math.abs(run) * 0.025;
  }

  idleUpdate(dt, time) {
    this.idleTime += dt;
    this.runPhase += dt * 1.4;
    this.visual.scale.set(0.92, 0.92, 0.92);
    const breath = Math.sin(time * 1.8) * 0.014;
    this.visual.rotation.x = damp(this.visual.rotation.x, 0.02, 5, dt);
    this.visual.position.y = breath;
    this.legs[-1].hip.rotation.x = damp(this.legs[-1].hip.rotation.x, 0.03, 5, dt);
    this.legs[1].hip.rotation.x = damp(this.legs[1].hip.rotation.x, -0.03, 5, dt);
    this.legs[-1].knee.rotation.x = damp(this.legs[-1].knee.rotation.x, 0.02, 5, dt);
    this.legs[1].knee.rotation.x = damp(this.legs[1].knee.rotation.x, 0.02, 5, dt);
    this.legs[-1].ankle.rotation.x = damp(this.legs[-1].ankle.rotation.x, 0, 5, dt);
    this.legs[1].ankle.rotation.x = damp(this.legs[1].ankle.rotation.x, 0, 5, dt);
    this.arms[-1].shoulder.rotation.x = damp(this.arms[-1].shoulder.rotation.x, 0.06, 5, dt);
    this.arms[1].shoulder.rotation.x = damp(this.arms[1].shoulder.rotation.x, 0.06, 5, dt);
    this.arms[-1].elbow.rotation.x = damp(this.arms[-1].elbow.rotation.x, -0.15, 5, dt);
    this.arms[1].elbow.rotation.x = damp(this.arms[1].elbow.rotation.x, -0.15, 5, dt);
    this.head.rotation.z = Math.sin(time * 0.7) * 0.06;
    this.head.rotation.y = Math.sin(time * 0.45) * 0.18;
    this.scarfSeg1.rotation.x = 0.3 + Math.sin(time * 2.1) * 0.12;
    this.scarfSeg2.rotation.x = 0.15 + Math.cos(time * 2.3) * 0.1;
    this.shadow.position.set(this.group.position.x, 0.022, this.group.position.z);
  }

  revive() {
    this.dead = false;
    this.deathTime = 0;
    this.stumbleTimer = 0;
    this.jumpBuffer = 0;
    this.slideBuffer = 0;
    this.jumpSquash = 0;
    this.visual.rotation.set(0, 0, 0);
    this.visual.position.y = 0;
    this.isSliding = false;
    this.slideTimer = 0;
    this.onGround = true;
    this.y = this.ground;
    this.vy = 0;
    this.setShield(true, 0xffcf6b);
  }

  die() {
    this.dead = true;
    this.deathTime = 0;
  }

  dispose() {
    this.scene.remove(this.group);
    this.scene.remove(this.shadow);
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}
