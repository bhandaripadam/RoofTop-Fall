import * as THREE from 'three';
import { roadCenter } from './Track.js';

export class ParticleSystem {
  constructor(scene, mode, lib) {
    this.scene = scene;
    this.mode = mode;
    this.lib = lib;
    this.bursts = [];
    this.ambient = this.createAmbient();
  }

  createAmbient() {
    const count = this.mode.id === 'snow' ? 520 : this.mode.id === 'jungle' ? 200 : 120;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = 0.5 + Math.random() * 14;
      positions[i * 3 + 2] = Math.random() * 48 - 10;
      velocities.push({
        vx: (Math.random() - 0.5) * (this.mode.id === 'snow' ? 2.6 : 0.7),
        vy: this.mode.id === 'snow' ? -(2.4 + Math.random() * 3.2) : (Math.random() - 0.35) * 0.65,
        vz: (Math.random() - 0.5) * 0.8,
        phase: Math.random() * Math.PI * 2,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const map =
      this.mode.id === 'snow'
        ? this.lib.snowParticle
        : this.mode.id === 'jungle'
        ? this.lib.firefly
        : this.lib.dust;
    const color =
      this.mode.id === 'snow' ? 0xffffff : this.mode.id === 'jungle' ? 0xd9ff7a : 0xffcb66;
    const size = this.mode.id === 'snow' ? 0.4 : this.mode.id === 'jungle' ? 0.36 : 0.28;

    const mat = new THREE.PointsMaterial({
      map,
      color,
      size,
      transparent: true,
      opacity: this.mode.id === 'snow' ? 0.9 : 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.scene.add(points);
    return { points, geo, mat, velocities, count };
  }

  emitBurst(x, y, z, color, count = 14, speed = 5.5, size = 0.16) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const geo = new THREE.BoxGeometry(size, size, size);
    const items = [];
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const up = 1.5 + Math.random() * speed;
      const horiz = (0.4 + Math.random() * 0.9) * speed * 0.7;
      items.push({
        mesh,
        vx: Math.cos(a) * horiz,
        vy: up,
        vz: Math.sin(a) * horiz,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
    this.bursts.push({ items, geo, mat });
  }

  emitCoinBurst(x, y, z) {
    this.emitBurst(x, y, z, 0xffd666, 8, 3.6, 0.12);
  }

  emitHazardImpact(x, y, z) {
    const color =
      this.mode.id === 'snow' ? 0xe6f7ff : this.mode.id === 'jungle' ? 0xf28d26 : 0xc65a34;
    this.emitBurst(x, y + 0.3, z, color, 20, 7.2, 0.22);
  }

  emitShieldBurst(x, y, z) {
    this.emitBurst(x, y + 0.8, z, 0x8ce9ff, 18, 6.2, 0.18);
  }

  update(dt, playerS, time) {
    const { geo, velocities, count } = this.ambient;
    const pos = geo.attributes.position.array;
    const centerX = roadCenter(playerS + 14);
    for (let i = 0; i < count; i += 1) {
      const v = velocities[i];
      const idx = i * 3;
      pos[idx] += (v.vx + Math.sin(time * 1.4 + v.phase) * 0.3) * dt;
      pos[idx + 1] += v.vy * dt;
      pos[idx + 2] += v.vz * dt;

      if (pos[idx + 2] < playerS - 12) pos[idx + 2] = playerS + 38 + Math.random() * 8;
      if (pos[idx + 2] > playerS + 46) pos[idx + 2] = playerS - 8;
      if (pos[idx + 1] < 0.2) {
        pos[idx + 1] = 11 + Math.random() * 3;
        pos[idx] = centerX + (Math.random() - 0.5) * 24;
      }
      if (pos[idx + 1] > 14) pos[idx + 1] = 0.8;
      if (Math.abs(pos[idx] - centerX) > 16) {
        pos[idx] = centerX + (Math.random() - 0.5) * 24;
      }
    }
    geo.attributes.position.needsUpdate = true;

    for (let b = this.bursts.length - 1; b >= 0; b -= 1) {
      const burst = this.bursts[b];
      let alive = 0;
      let minRatio = 1;
      for (const item of burst.items) {
        item.life -= dt;
        if (item.life <= 0) {
          item.mesh.visible = false;
          continue;
        }
        alive += 1;
        item.vy -= 18 * dt;
        item.mesh.position.x += item.vx * dt;
        item.mesh.position.y = Math.max(0.08, item.mesh.position.y + item.vy * dt);
        item.mesh.position.z += item.vz * dt;
        item.mesh.rotation.x += 5 * dt;
        item.mesh.rotation.y += 4 * dt;
        const r = item.life / item.maxLife;
        if (r < minRatio) minRatio = r;
        item.mesh.scale.setScalar(Math.max(0.1, r));
      }
      burst.mat.opacity = Math.max(0, minRatio);
      if (alive === 0) {
        for (const item of burst.items) this.scene.remove(item.mesh);
        burst.geo.dispose();
        burst.mat.dispose();
        this.bursts.splice(b, 1);
      }
    }
  }

  dispose() {
    this.scene.remove(this.ambient.points);
    this.ambient.geo.dispose();
    this.ambient.mat.dispose();
    for (const burst of this.bursts) {
      for (const item of burst.items) this.scene.remove(item.mesh);
      burst.geo.dispose();
      burst.mat.dispose();
    }
    this.bursts.length = 0;
  }
}
