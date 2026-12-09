import * as THREE from 'three';
import { clamp, damp } from './utils.js';
import { roadAngle, roadCenter } from './Track.js';

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...opts });
}

function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export class Follower {
  constructor(scene, mode, lib) {
    this.scene = scene;
    this.mode = mode;
    this.lib = lib;
    this.group = new THREE.Group();
    this.visual = new THREE.Group();
    this.group.add(this.visual);
    scene.add(this.group);
    this.time = 0;
    this.runPhase = 0;
    this.rush = 0;
    this.rushActive = false;
    this.chaseGap = 5.4;
    this.hunting = false;
    this.cheerTimer = 0;
    this.y = 0;
    this.s = 0;
    this.lateral = 0;
    this.laneLean = 0;
    this.materials = [];
    this.parts = {};
    this.build();
    this.buildAura();
    this.buildShadow();
    this.group.visible = false;
  }

  build() {
    if (this.mode.id === 'kathmandu') this.buildLakhe();
    else if (this.mode.id === 'snow') this.buildYeti();
    else this.buildRhino();
  }

  buildLakhe() {
    const red = std(0x9f1f19, { roughness: 0.72 });
    const redDark = std(0x571313);
    const gold = std(0xd9a537, { metalness: 0.55, roughness: 0.35 });
    const black = std(0x1a1110);
    const white = std(0xf2ead4);
    const mane = [std(0xb52d1e), std(0xd45a25), std(0x73150f)];
    this.materials.push(red, redDark, gold, black, white, ...mane);
    const v = this.visual;
    v.scale.setScalar(1.08);

    // Body
    const torso = mesh(v, new THREE.CapsuleGeometry(0.36, 0.5, 8, 16), redDark, 0, 1.18, 0);
    torso.scale.set(1.03, 1, 0.68);
    torso.rotation.x = 0.06;
    mesh(v, new THREE.BoxGeometry(0.82, 0.18, 0.5), gold, 0, 0.72, 0);
    mesh(v, new THREE.BoxGeometry(0.07, 0.95, 0.02), gold, 0, 1.2, 0.235);
    // Shoulder mantle
    for (const side of [-1, 1]) {
      const pad = mesh(v, new THREE.SphereGeometry(0.24, 10, 8), red, side * 0.4, 1.6, 0);
      pad.scale.set(1.1, 0.7, 0.9);
    }
    // Skirt / dhoti
    const skirt = mesh(v, new THREE.ConeGeometry(0.58, 0.8, 10, 1, true), red, 0, 0.52, 0);
    skirt.rotation.y = Math.PI / 8;

    // Arms
    this.parts.arms = {};
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.46, 1.55, 0);
      v.add(shoulder);
      mesh(shoulder, new THREE.CapsuleGeometry(0.11, 0.24, 6, 10), redDark, 0, -0.19, 0);
      const elbow = new THREE.Group();
      elbow.position.y = -0.38;
      shoulder.add(elbow);
      mesh(elbow, new THREE.CapsuleGeometry(0.09, 0.24, 6, 10), red, 0, -0.2, 0);
      const hand = mesh(elbow, new THREE.SphereGeometry(0.13, 10, 8), red, 0, -0.43, 0.02);
      hand.scale.set(1, 1.2, 0.75);
      for (let i = 0; i < 3; i += 1) {
        const claw = mesh(elbow, new THREE.ConeGeometry(0.025, 0.14, 4), white, -0.06 + i * 0.06, -0.51, 0.11);
        claw.rotation.x = 0.7;
      }
      this.parts.arms[side] = { shoulder, elbow };
    }

    // Legs
    this.parts.legs = {};
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.2, 0.72, 0);
      v.add(hip);
      mesh(hip, new THREE.CapsuleGeometry(0.14, 0.2, 6, 10), redDark, 0, -0.18, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.36;
      hip.add(knee);
      mesh(knee, new THREE.CapsuleGeometry(0.12, 0.18, 6, 10), red, 0, -0.16, 0);
      const foot = mesh(knee, new THREE.CapsuleGeometry(0.13, 0.16, 6, 8), black, 0, -0.34, 0.08);
      foot.rotation.x = Math.PI / 2 + 0.04;
      foot.scale.set(1, 1, 0.55);
      this.parts.legs[side] = { hip, knee };
    }

    // Great mask head
    const head = new THREE.Group();
    head.position.set(0, 1.95, 0.03);
    v.add(head);
    this.parts.head = head;
    const face = mesh(head, new THREE.SphereGeometry(0.5, 24, 18), red);
    face.scale.set(1.05, 1.1, 0.75);
    // Sculpted cheeks, chin and muzzle
    for (const side of [-1, 1]) {
      const cheek = mesh(head, new THREE.SphereGeometry(0.18, 12, 10), red, side * 0.24, -0.08, 0.26);
      cheek.scale.set(1.1, 0.75, 0.6);
      const ear = mesh(head, new THREE.SphereGeometry(0.12, 10, 8), redDark, side * 0.48, 0, 0);
      ear.scale.set(0.45, 1.1, 0.8);
    }
    const chin = mesh(head, new THREE.SphereGeometry(0.2, 12, 10), red, 0, -0.26, 0.2);
    chin.scale.set(1.15, 0.7, 0.8);
    const muzzle = mesh(head, new THREE.SphereGeometry(0.22, 14, 10), red, 0, -0.12, 0.3);
    muzzle.scale.set(1.1, 0.7, 0.6);

    // Heavy brow ridge
    const browRidge = mesh(head, new THREE.CapsuleGeometry(0.07, 0.55, 6, 10), redDark, 0, 0.25, 0.27);
    browRidge.rotation.z = Math.PI / 2;
    browRidge.rotation.x = -0.15;

    // Eyes with dark sockets, gold rims and glowing pupils
    for (const side of [-1, 1]) {
      const socket = mesh(head, new THREE.SphereGeometry(0.19, 12, 10), redDark, side * 0.21, 0.09, 0.24);
      socket.scale.set(1, 0.9, 0.5);
      const whiteEye = mesh(head, new THREE.SphereGeometry(0.16, 14, 12), white, side * 0.21, 0.09, 0.31);
      whiteEye.scale.set(1, 0.82, 0.55);
      mesh(head, new THREE.SphereGeometry(0.075, 10, 8), black, side * 0.21, 0.09, 0.405);
      mesh(head, new THREE.SphereGeometry(0.02, 6, 5), white, side * 0.24, 0.13, 0.43);
      const rim = mesh(head, new THREE.TorusGeometry(0.165, 0.018, 6, 20), gold, side * 0.21, 0.09, 0.31);
      rim.scale.set(1, 0.82, 1);
      const eyeGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.lib.firefly,
          color: 0xffb347,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      eyeGlow.scale.setScalar(0.38);
      eyeGlow.position.set(side * 0.21, 0.09, 0.43);
      head.add(eyeGlow);
      // Brows
      const brow = mesh(head, new THREE.BoxGeometry(0.3, 0.07, 0.09), black, side * 0.21, 0.23, 0.33);
      brow.rotation.z = side * 0.28;
      // Fangs
      const fang = mesh(head, new THREE.ConeGeometry(0.06, 0.3, 5), white, side * 0.19, -0.28, 0.33);
      fang.rotation.x = Math.PI;
    }

    // Nose with nostrils
    const nose = mesh(head, new THREE.ConeGeometry(0.1, 0.26, 6), redDark, 0, -0.04, 0.4);
    nose.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      mesh(head, new THREE.SphereGeometry(0.025, 6, 5), black, side * 0.05, -0.09, 0.44);
    }
    // Grinning mouth, teeth and tongue
    mesh(head, new THREE.BoxGeometry(0.48, 0.13, 0.06), black, 0, -0.23, 0.36);
    const tongue = mesh(head, new THREE.SphereGeometry(0.1, 10, 8), redDark, 0, -0.27, 0.38);
    tongue.scale.set(1.2, 0.45, 0.5);
    for (let i = 0; i < 5; i += 1) {
      mesh(head, new THREE.ConeGeometry(0.028, 0.1, 4), white, -0.17 + i * 0.085, -0.19, 0.4).rotation.x = Math.PI;
    }

    // Layered gold crown
    const crown = new THREE.Group();
    crown.position.y = 0.44;
    head.add(crown);
    mesh(crown, new THREE.CylinderGeometry(0.31, 0.4, 0.18, 12), gold, 0, 0.02, 0);
    mesh(crown, new THREE.TorusGeometry(0.31, 0.035, 6, 16), gold, 0, 0.11, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const spike = mesh(crown, new THREE.ConeGeometry(0.07, 0.36 + (i % 2) * 0.18, 4), gold, Math.cos(a) * 0.3, 0.32, Math.sin(a) * 0.25);
      spike.rotation.z = Math.sin(a) * 0.35;
      spike.rotation.x = -Math.cos(a) * 0.35;
    }
    mesh(crown, new THREE.SphereGeometry(0.1, 8, 6), gold, 0, 0.66, 0);
    // Forehead jewel
    mesh(head, new THREE.OctahedronGeometry(0.055, 0), gold, 0, 0.18, 0.42);

    // Twin mane rings of flame-coloured spikes
    for (const [count, radius, lenBase, spread] of [[24, 0.5, 0.55, 0.85], [14, 0.62, 0.38, 1.05]]) {
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2;
        const r = radius + (i % 3) * 0.04;
        const spike = mesh(
          head,
          new THREE.ConeGeometry(0.1, lenBase + (i % 4) * 0.12, 4),
          mane[i % mane.length],
          Math.cos(a) * r,
          0.02 + Math.sin(a * 2) * 0.1,
          Math.sin(a) * r * 0.55 - 0.05
        );
        spike.rotation.z = Math.cos(a) * spread;
        spike.rotation.x = Math.sin(a) * spread;
      }
    }
    // Earrings, nose ring and chest medallion
    for (const side of [-1, 1]) {
      const ring = mesh(head, new THREE.TorusGeometry(0.11, 0.022, 5, 12), gold, side * 0.47, -0.06, 0.12);
      ring.rotation.y = Math.PI / 2;
      mesh(v, new THREE.TorusGeometry(0.09, 0.022, 5, 10), gold, side * 0.46, 1.25, 0).rotation.x = Math.PI / 2;
    }
    const noseRing = mesh(head, new THREE.TorusGeometry(0.06, 0.012, 5, 10), gold, 0.09, -0.09, 0.41);
    noseRing.rotation.y = Math.PI / 2;
    const medallion = mesh(v, new THREE.TorusGeometry(0.16, 0.03, 6, 16), gold, 0, 1.42, 0.27);
    medallion.rotation.x = Math.PI / 2.4;
  }

  buildYeti() {
    const fur = std(0xe9f2f1, { roughness: 1 });
    const furBlue = std(0xbbd9dd, { roughness: 1 });
    const face = std(0x8aa8ad, { roughness: 0.75 });
    const dark = std(0x15222a);
    const ice = std(0x8de5ff, { emissive: 0x3cc9f0, emissiveIntensity: 0.7, roughness: 0.3 });
    this.materials.push(fur, furBlue, face, dark, ice);
    const v = this.visual;
    v.scale.setScalar(1.08);

    // Body
    const body = mesh(v, new THREE.IcosahedronGeometry(0.72, 2), fur, 0, 1.15, 0);
    body.scale.set(0.95, 1.25, 0.8);
    const belly = mesh(v, new THREE.IcosahedronGeometry(0.46, 2), furBlue, 0, 1.05, 0.28);
    belly.scale.set(1, 1.25, 0.45);
    // Fur spikes
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const y = 0.7 + (i % 5) * 0.23;
      const spike = mesh(v, new THREE.ConeGeometry(0.11, 0.38, 4), i % 3 ? fur : furBlue, Math.cos(a) * 0.55, y, Math.sin(a) * 0.42);
      spike.rotation.z = Math.cos(a) * 1.1;
      spike.rotation.x = Math.sin(a) * 1.1;
    }

    // Arms
    this.parts.arms = {};
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.66, 1.62, 0);
      v.add(shoulder);
      mesh(shoulder, new THREE.CapsuleGeometry(0.17, 0.3, 8, 12), fur, 0, -0.25, 0);
      const elbow = new THREE.Group();
      elbow.position.y = -0.5;
      shoulder.add(elbow);
      mesh(elbow, new THREE.CapsuleGeometry(0.14, 0.3, 8, 12), furBlue, 0, -0.26, 0);
      const hand = mesh(elbow, new THREE.SphereGeometry(0.19, 12, 9), face, 0, -0.57, 0.02);
      hand.scale.set(1, 1.1, 0.8);
      for (let i = 0; i < 4; i += 1) {
        const finger = mesh(elbow, new THREE.CapsuleGeometry(0.035, 0.08, 5, 7), face, -0.12 + i * 0.08, -0.66, 0.12);
        finger.rotation.x = 0.5;
        const claw = mesh(elbow, new THREE.ConeGeometry(0.03, 0.13, 4), fur, -0.12 + i * 0.08, -0.73, 0.18);
        claw.rotation.x = 0.8;
      }
      this.parts.arms[side] = { shoulder, elbow };
    }

    // Legs
    this.parts.legs = {};
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.28, 0.72, 0);
      v.add(hip);
      mesh(hip, new THREE.CapsuleGeometry(0.21, 0.24, 8, 12), fur, 0, -0.23, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.47;
      hip.add(knee);
      mesh(knee, new THREE.CapsuleGeometry(0.17, 0.18, 8, 12), furBlue, 0, -0.16, 0);
      const foot = mesh(knee, new THREE.CapsuleGeometry(0.16, 0.24, 6, 10), fur, 0, -0.34, 0.09);
      foot.rotation.x = Math.PI / 2 + 0.05;
      foot.scale.set(1, 1, 0.55);
      for (let i = 0; i < 3; i += 1) {
        const toe = mesh(knee, new THREE.SphereGeometry(0.055, 6, 5), fur, -0.1 + i * 0.1, -0.39, 0.34);
        toe.scale.set(0.8, 0.6, 1.2);
      }
      this.parts.legs[side] = { hip, knee };
    }

    // Head: broad ape-like skull with a heavy brow and shaggy mane.
    const head = new THREE.Group();
    head.position.set(0, 2.16, 0.05);
    v.add(head);
    this.parts.head = head;
    const cranium = mesh(head, new THREE.IcosahedronGeometry(0.44, 2), fur, 0, 0.02, -0.03);
    cranium.scale.set(1, 1.05, 0.92);
    const faceMesh = mesh(head, new THREE.SphereGeometry(0.32, 16, 12), face, 0, -0.03, 0.25);
    faceMesh.scale.set(0.95, 1.05, 0.5);
    const muzzle = mesh(head, new THREE.SphereGeometry(0.2, 12, 10), face, 0, -0.18, 0.3);
    muzzle.scale.set(1.2, 0.7, 0.65);
    // Deep-set eyes with icy glow
    for (const side of [-1, 1]) {
      const socket = mesh(head, new THREE.SphereGeometry(0.1, 10, 8), furBlue, side * 0.14, 0.05, 0.28);
      socket.scale.set(1.1, 0.9, 0.5);
      const eye = mesh(head, new THREE.SphereGeometry(0.062, 10, 8), ice, side * 0.14, 0.05, 0.34);
      eye.scale.set(1, 1.2, 0.6);
      const pupil = mesh(head, new THREE.SphereGeometry(0.028, 8, 6), dark, side * 0.14, 0.05, 0.38);
      pupil.scale.z = 0.5;
    }
    // Heavy brow ridge
    const brow = mesh(head, new THREE.CapsuleGeometry(0.06, 0.36, 6, 8), furBlue, 0, 0.16, 0.3);
    brow.rotation.z = Math.PI / 2;
    // Wide nose and nostrils
    const nose = mesh(head, new THREE.SphereGeometry(0.1, 10, 8), dark, 0, -0.1, 0.4);
    nose.scale.set(1.4, 0.65, 0.7);
    for (const side of [-1, 1]) mesh(head, new THREE.SphereGeometry(0.022, 6, 5), dark, side * 0.05, -0.16, 0.44);
    // Mouth, lower lip and teeth
    mesh(head, new THREE.BoxGeometry(0.3, 0.05, 0.05), dark, 0, -0.22, 0.4);
    const lip = mesh(head, new THREE.SphereGeometry(0.1, 10, 8), face, 0, -0.26, 0.38);
    lip.scale.set(1.4, 0.4, 0.5);
    for (let i = 0; i < 4; i += 1) {
      mesh(head, new THREE.ConeGeometry(0.02, 0.07, 4), fur, -0.075 + i * 0.05, -0.19, 0.43).rotation.x = Math.PI;
    }
    // Ears
    for (const side of [-1, 1]) {
      const ear = mesh(head, new THREE.SphereGeometry(0.09, 8, 6), fur, side * 0.4, 0.18, -0.06);
      ear.scale.set(0.45, 1, 0.7);
      ear.rotation.z = side * -0.4;
    }
    // Shaggy mane framing the face
    for (let ring = 0; ring < 2; ring += 1) {
      const count = ring === 0 ? 16 : 12;
      const radius = ring === 0 ? 0.38 : 0.48;
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2;
        const tuft = mesh(
          head,
          new THREE.ConeGeometry(ring === 0 ? 0.075 : 0.09, ring === 0 ? 0.3 : 0.42, 4),
          i % 3 ? fur : furBlue,
          Math.cos(a) * radius,
          0.12 + Math.sin(a) * 0.18,
          -0.14 + Math.sin(a * 2) * 0.04
        );
        tuft.rotation.z = Math.cos(a) * 0.8;
        tuft.rotation.x = Math.sin(a) * 0.8;
      }
    }
    // Glowing frost on shoulders
    for (const side of [-1, 1]) {
      const iceCrystal = mesh(head, new THREE.OctahedronGeometry(0.07, 0), ice, side * 0.25, 0.38, 0.1);
      iceCrystal.rotation.z = side * 0.4;
    }
  }

  buildRhino() {
    const skin = std(0x8a8176, { roughness: 0.9 });
    const skinDark = std(0x5c554d, { roughness: 0.95 });
    const skinLight = std(0xa39a8d, { roughness: 0.88 });
    const horn = std(0xe2d8c0, { roughness: 0.55, metalness: 0.15 });
    const dark = std(0x1b1714);
    const glow = std(0x9fe5c3, { emissive: 0x52e3a1, emissiveIntensity: 0.45, roughness: 0.3 });
    this.materials.push(skin, skinDark, skinLight, horn, dark, glow);
    const v = this.visual;
    v.scale.setScalar(1.02);

    // Heavy barrel body with shoulder and hip masses.
    const body = mesh(v, new THREE.SphereGeometry(0.8, 20, 14), skin, 0, 1.0, 0);
    body.scale.set(1.08, 0.82, 1.55);
    const shoulderMass = mesh(v, new THREE.SphereGeometry(0.62, 16, 12), skin, 0, 1.08, 0.62);
    shoulderMass.scale.set(1.0, 0.9, 0.75);
    const hipMass = mesh(v, new THREE.SphereGeometry(0.58, 16, 12), skin, 0, 1.0, -0.7);
    hipMass.scale.set(1.02, 0.9, 0.8);
    const hump = mesh(v, new THREE.SphereGeometry(0.5, 14, 10), skinDark, 0, 1.38, -0.15);
    hump.scale.set(1.05, 0.6, 0.95);
    const belly = mesh(v, new THREE.SphereGeometry(0.62, 16, 10), skinLight, 0, 0.78, 0.05);
    belly.scale.set(1.0, 0.5, 1.35);

    // Armour-like skin folds and side plates.
    for (let i = 0; i < 5; i += 1) {
      const fold = mesh(v, new THREE.TorusGeometry(0.66 - i * 0.025, 0.045, 6, 18), skinDark, 0, 0.82 + i * 0.1, -0.66 + i * 0.24);
      fold.rotation.x = Math.PI / 2;
      fold.scale.set(1, 1.35, 1);
    }
    for (const side of [-1, 1]) {
      const plate = mesh(v, new THREE.SphereGeometry(0.3, 10, 8), skinDark, side * 0.55, 1.12, -0.1);
      plate.scale.set(0.4, 0.9, 1.4);
    }

    // Head: elongated snout, jaw, eyes, ears and a smooth horn.
    const head = new THREE.Group();
    head.position.set(0, 1.08, 1.32);
    v.add(head);
    this.parts.head = head;
    const skull = mesh(head, new THREE.SphereGeometry(0.38, 16, 12), skin, 0, 0.04, 0.1);
    skull.scale.set(1.0, 0.9, 1.1);
    const snout = mesh(head, new THREE.CapsuleGeometry(0.26, 0.4, 8, 12), skin, 0, -0.06, 0.42);
    snout.rotation.x = Math.PI / 2;
    snout.scale.set(1.05, 1, 0.82);
    const jaw = mesh(head, new THREE.SphereGeometry(0.24, 12, 8), skinLight, 0, -0.22, 0.38);
    jaw.scale.set(1.15, 0.55, 1.2);
    // Mouth line and nostrils
    mesh(head, new THREE.BoxGeometry(0.42, 0.035, 0.06), dark, 0, -0.15, 0.7);
    for (const side of [-1, 1]) {
      const nostril = mesh(head, new THREE.SphereGeometry(0.045, 6, 5), dark, side * 0.11, -0.02, 0.78);
      nostril.scale.set(1, 0.7, 0.5);
    }
    // Eyes with heavy lids
    for (const side of [-1, 1]) {
      const socket = mesh(head, new THREE.SphereGeometry(0.09, 8, 6), skinDark, side * 0.27, 0.16, 0.26);
      socket.scale.set(1, 0.8, 0.5);
      mesh(head, new THREE.SphereGeometry(0.045, 8, 6), dark, side * 0.27, 0.16, 0.32);
      const eyeGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.lib.firefly,
          color: 0xa3ffd3,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      eyeGlow.scale.setScalar(0.26);
      eyeGlow.position.set(side * 0.27, 0.16, 0.35);
      head.add(eyeGlow);
    }
    // Ears with inner cup
    for (const side of [-1, 1]) {
      const ear = mesh(head, new THREE.SphereGeometry(0.13, 8, 6), skinDark, side * 0.3, 0.36, -0.12);
      ear.scale.set(0.55, 1, 0.7);
      ear.rotation.z = side * -0.5;
      const inner = mesh(head, new THREE.SphereGeometry(0.09, 8, 6), skinLight, side * 0.3, 0.36, -0.05);
      inner.scale.set(0.4, 0.8, 0.4);
    }
    // Smooth tapered horn + small second horn
    const hornProfile = [
      new THREE.Vector2(0.14, 0),
      new THREE.Vector2(0.12, 0.16),
      new THREE.Vector2(0.08, 0.34),
      new THREE.Vector2(0.045, 0.5),
      new THREE.Vector2(0.005, 0.62),
    ];
    const bigHorn = mesh(head, new THREE.LatheGeometry(hornProfile, 10), horn, 0, 0.04, 0.36);
    bigHorn.rotation.x = Math.PI / 2 - 0.16;
    const smallHorn = mesh(head, new THREE.ConeGeometry(0.075, 0.3, 6), horn, 0, 0.24, 0.18);
    smallHorn.rotation.x = Math.PI / 2 - 0.1;
    const tip = mesh(head, new THREE.ConeGeometry(0.03, 0.14, 6), glow, 0, 0.14, 0.96);
    tip.rotation.x = Math.PI / 2 - 0.16;

    // Legs with toes
    this.parts.legs = {};
    const legPositions = [
      [-0.4, 0.78, 0.62],
      [0.4, 0.78, 0.62],
      [-0.4, 0.78, -0.62],
      [0.4, 0.78, -0.62],
    ];
    this.parts.rhinoLegs = [];
    legPositions.forEach(([x, y, z], i) => {
      const hip = new THREE.Group();
      hip.position.set(x, y, z);
      v.add(hip);
      mesh(hip, new THREE.CapsuleGeometry(0.2, 0.22, 8, 10), skinDark, 0, -0.2, 0);
      const knee = new THREE.Group();
      knee.position.y = -0.4;
      hip.add(knee);
      mesh(knee, new THREE.CapsuleGeometry(0.16, 0.16, 8, 10), skin, 0, -0.16, 0);
      const foot = mesh(knee, new THREE.CylinderGeometry(0.2, 0.24, 0.14, 8), dark, 0, -0.34, 0.02);
      for (let t = -1; t <= 1; t += 1) {
        const toe = mesh(knee, new THREE.SphereGeometry(0.07, 6, 5), skinDark, t * 0.11, -0.4, 0.14);
        toe.scale.set(1, 0.6, 1.3);
      }
      this.parts.rhinoLegs.push({ hip, knee, phase: i < 2 ? 0 : Math.PI, foot });
    });
    // Tail with tuft
    const tail = mesh(v, new THREE.CylinderGeometry(0.03, 0.06, 0.75, 6), skinDark, 0, 1.3, -1.28);
    tail.rotation.x = 1.15;
    const tuft = mesh(v, new THREE.ConeGeometry(0.09, 0.3, 5), dark, 0, 0.7, -1.55);
    tuft.rotation.x = -0.4;
  }

  buildAura() {
    this.aura = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd46a,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.auraMaterial = ringMat;
    for (let i = 0; i < 2; i += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0 + i * 0.2, 0.025, 5, 30), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.9 + i * 0.35;
      this.aura.add(ring);
    }
    this.aura.visible = false;
    this.visual.add(this.aura);
  }

  buildShadow() {
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.7),
      new THREE.MeshBasicMaterial({
        map: this.lib.dust,
        color: 0x0d0907,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.shadow);
  }

  setRush(active) {
    this.rushActive = active;
    this.aura.visible = active;
  }

  setChase(gap, hunting = false) {
    this.chaseGap = gap;
    this.hunting = hunting;
  }

  cheer() {
    this.cheerTimer = 1.1;
  }

  update(dt, player, time, menu = false) {
    this.time += dt;
    if (!this.group.visible) return;
    this.rush = damp(this.rush, this.rushActive ? 1 : 0, 3, dt);
    this.cheerTimer = Math.max(0, this.cheerTimer - dt);

    const behind = this.rushActive ? 2.8 : this.chaseGap;
    const targetS = menu ? player.s - 3.4 : player.s - behind;
    const playerLat = menu ? 0 : player.lateral;
    // Run to the side of Maya so the guardian never covers the player on screen
    const sideStep = playerLat === 0 ? 1.9 : -Math.sign(playerLat) * 1.9;
    const desiredLat = menu
      ? -2.2
      : clamp(playerLat + sideStep + Math.sin(time * 2.4) * 0.15, -3.4, 3.4);
    this.s = damp(this.s || targetS, targetS, menu ? 5 : 22, dt);
    this.lateral = damp(this.lateral, desiredLat, menu ? 6.5 : 10, dt);
    const x = roadCenter(this.s) + this.lateral;
    const z = this.s;
    const angle = roadAngle(this.s);
    this.group.position.set(x, 0.05, z);
    this.group.rotation.y = angle;

    const closeness = clamp(1 - (this.chaseGap - 1.2) / 4.2, 0, 1);
    const playerSpeed = player.speed || 20;
    const phaseSpeed = this.rushActive ? 15 : 7.6 + closeness * 4.2 + Math.min(4.2, playerSpeed * 0.09);
    this.runPhase += dt * phaseSpeed;
    const run = Math.sin(this.runPhase);
    const run2 = Math.sin(this.runPhase * 2);
    const cheer = this.cheerTimer > 0 ? Math.sin((1.1 - this.cheerTimer) * 14) * 0.1 : 0;
    const lunge = this.hunting || closeness > 0.45 ? 0.55 + closeness * 0.6 : 0;

    if (this.mode.id === 'kathmandu') {
      this.visual.position.y = Math.abs(run2) * 0.08 + cheer;
      this.visual.rotation.z = run * 0.04;
      this.visual.rotation.x = 0.14 + this.rush * 0.22 + closeness * 0.14;
      this.visual.scale.y = 1 + Math.abs(run) * 0.02;
      const swing = run * 0.95;
      this.parts.legs[-1].hip.rotation.x = swing;
      this.parts.legs[1].hip.rotation.x = -swing;
      this.parts.legs[-1].knee.rotation.x = Math.max(0, -run) * 0.8;
      this.parts.legs[1].knee.rotation.x = Math.max(0, run) * 0.8;
      // Reach claws forward aggressively when closing in on Maya
      this.parts.arms[-1].shoulder.rotation.x = -swing * (0.9 - lunge * 0.45) - 0.35 - lunge * 0.9;
      this.parts.arms[1].shoulder.rotation.x = swing * (0.9 - lunge * 0.45) - 0.35 - lunge * 0.9;
      this.parts.arms[-1].shoulder.rotation.z = 0.38 - lunge * 0.18 + Math.sin(this.runPhase * 0.5) * 0.16;
      this.parts.arms[1].shoulder.rotation.z = -0.38 + lunge * 0.18 - Math.sin(this.runPhase * 0.5) * 0.16;
      this.parts.arms[-1].elbow.rotation.x = -0.45 - lunge * 0.25;
      this.parts.arms[1].elbow.rotation.x = -0.45 - lunge * 0.25;
      this.parts.head.rotation.z = Math.sin(this.runPhase * 0.5) * 0.07;
      this.parts.head.rotation.y = Math.sin(this.runPhase * 0.33) * 0.1;
    } else if (this.mode.id === 'snow') {
      this.visual.position.y = Math.abs(run2) * 0.07 + cheer;
      this.visual.rotation.z = run * 0.035;
      this.visual.rotation.x = 0.12 + this.rush * 0.2 + closeness * 0.14;
      const swing = run * 0.78;
      this.parts.legs[-1].hip.rotation.x = swing;
      this.parts.legs[1].hip.rotation.x = -swing;
      this.parts.legs[-1].knee.rotation.x = Math.max(0, -run) * 0.55;
      this.parts.legs[1].knee.rotation.x = Math.max(0, run) * 0.55;
      this.parts.arms[-1].shoulder.rotation.x = -swing * (0.8 - lunge * 0.4) - lunge * 0.95;
      this.parts.arms[1].shoulder.rotation.x = swing * (0.8 - lunge * 0.4) - lunge * 0.95;
      this.parts.arms[-1].elbow.rotation.x = -0.18 - lunge * 0.2;
      this.parts.arms[1].elbow.rotation.x = -0.18 - lunge * 0.2;
      this.parts.head.rotation.z = Math.sin(this.runPhase * 0.4) * 0.05;
      this.parts.head.rotation.y = Math.sin(this.runPhase * 0.25) * 0.08;
    } else {
      this.visual.position.y = Math.abs(run2) * 0.05 + cheer * 0.5;
      this.visual.rotation.z = run * 0.025;
      this.visual.rotation.x = 0.06 + this.rush * 0.15 + closeness * 0.1;
      for (const leg of this.parts.rhinoLegs) {
        leg.hip.rotation.x = Math.sin(this.runPhase + leg.phase) * 0.58;
        leg.knee.rotation.x = Math.max(0, -Math.sin(this.runPhase + leg.phase)) * 0.38;
      }
      // Lower horn forward when charging to catch player
      this.parts.head.rotation.x = lunge * 0.26;
      this.parts.head.rotation.z = Math.sin(this.runPhase * 0.3) * 0.04 + (this.cheerTimer > 0 ? Math.sin(this.time * 18) * 0.08 : 0);
      this.parts.head.rotation.y = Math.sin(this.runPhase * 0.2) * 0.06;
    }

    if (this.aura.visible) {
      this.aura.rotation.y = time * 1.5;
      this.auraMaterial.opacity = 0.35 + Math.sin(time * 4) * 0.12;
    }

    this.shadow.position.set(this.group.position.x, 0.025, this.group.position.z);
    this.shadow.material.opacity = 0.34;
    if (menu) {
      this.visual.rotation.x = 0.02;
      this.visual.position.y = Math.sin(time * 1.3) * 0.02;
      if (this.mode.id === 'jungle') {
        this.parts.head.rotation.x = 0;
        this.parts.head.rotation.y = Math.sin(time * 0.4) * 0.18;
      } else {
        this.parts.head.rotation.z = Math.sin(time * 0.6) * 0.05;
      }
    }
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
