import * as THREE from 'three';
import { clamp, lerp, seededRandom } from './utils.js';

function makeSkyDome() {
  const uniforms = {
    topColor: { value: new THREE.Color(0x4f91b7) },
    bottomColor: { value: new THREE.Color(0xf3bd81) },
    offset: { value: 0.03 },
    exponent: { value: 0.72 },
    hazeColor: { value: new THREE.Color(0xf3bd81) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform vec3 hazeColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
        float t = pow(max(h, 0.0), exponent);
        vec3 col = mix(bottomColor, topColor, t);
        float haze = pow(1.0 - max(h, 0.0), 3.0) * 0.22;
        col = mix(col, hazeColor, haze);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), material);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function makeCloudTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const rng = seededRandom(4242);
  for (let i = 0; i < 18; i += 1) {
    const x = 40 + rng() * 176;
    const y = 45 + rng() * 45;
    const r = 14 + rng() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.30)');
    g.addColorStop(0.6, 'rgba(255,255,255,.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ridgeShape(width, height, seed, roughness = 1, canopy = false) {
  const rng = seededRandom(seed);
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  const steps = 26;
  let x = -width / 2;
  for (let i = 0; i <= steps; i += 1) {
    x = -width / 2 + (i / steps) * width;
    let y = height * (0.2 + rng() * 0.24);
    if (canopy) {
      y = height * (0.08 + Math.abs(Math.sin(i * 1.4 + seed)) * 0.12 + rng() * 0.05);
    } else {
      const peak = Math.max(0, Math.sin((i / steps) * Math.PI + seed * 0.1));
      y = height * (0.12 + peak * (0.45 + rng() * 0.38) + rng() * 0.09 * roughness);
    }
    shape.lineTo(x, y);
  }
  shape.lineTo(width / 2, 0);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function makeRidgeLayer(width, height, distance, color, seed, opacity = 1, canopy = false) {
  const geo = ridgeShape(width, height, seed, 1, canopy);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -5, distance);
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  return mesh;
}

function makeStars() {
  const rng = seededRandom(777);
  const count = 260;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(0.2 + rng() * 0.75);
    const r = 500;
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r + 50;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    sizes[i] = 0.5 + rng() * 1.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const mat = new THREE.PointsMaterial({
    color: 0xdfeaff,
    size: 1.6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.renderOrder = -30;
  points.frustumCulled = false;
  return points;
}

export class Sky {
  constructor(scene, mode, lib) {
    this.scene = scene;
    this.mode = mode;
    this.lib = lib;
    this.group = new THREE.Group();
    this.group.frustumCulled = false;
    scene.add(this.group);

    const { mesh, uniforms } = makeSkyDome();
    this.dome = mesh;
    this.uniforms = uniforms;
    this.group.add(mesh);

    this.colors = {
      top: new THREE.Color(mode.skyTop),
      bottom: new THREE.Color(mode.skyBottom),
      duskTop: new THREE.Color(
        mode.id === 'kathmandu' ? '#182944' : mode.id === 'snow' ? '#0a1630' : '#071b25'
      ),
      duskBottom: new THREE.Color(
        mode.id === 'kathmandu' ? '#e98355' : mode.id === 'snow' ? '#998299' : '#4e3d60'
      ),
    };
    this.currentFog = new THREE.Color(mode.fog);

    this.sun = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: lib.sun,
        color: mode.id === 'jungle' ? 0xffd27c : 0xfff3cd,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    );
    this.sun.scale.setScalar(mode.id === 'jungle' ? 85 : 100);
    this.sun.position.set(-135, 115, 320);
    this.group.add(this.sun);

    this.cloudTexture = makeCloudTexture();
    this.clouds = [];
    const cloudCount = mode.id === 'snow' ? 7 : 5;
    for (let i = 0; i < cloudCount; i += 1) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.cloudTexture,
          color: mode.id === 'kuwait' ? 0xffffff : 0xffffff,
          transparent: true,
          opacity: mode.id === 'snow' ? 0.24 : 0.18,
          depthWrite: false,
          fog: false,
        })
      );
      sprite.position.set(
        -260 + i * (520 / cloudCount) + (i % 2 ? 20 : -10),
        90 + (i % 3) * 28,
        270 + (i % 2) * 45
      );
      const baseScale = 95 + (i % 3) * 35;
      sprite.scale.set(baseScale, baseScale * 0.34, 1);
      sprite.userData.drift = 1.2 + (i % 4) * 0.55;
      sprite.userData.baseX = sprite.position.x;
      this.group.add(sprite);
      this.clouds.push(sprite);
    }

    if (mode.id === 'kathmandu') {
      this.group.add(makeRidgeLayer(900, 105, 360, 0x6989a0, 11, 0.72));
      this.group.add(makeRidgeLayer(760, 62, 300, 0x526f80, 31, 0.88));
      this.group.add(makeRidgeLayer(660, 26, 250, 0x3e554b, 55, 0.85));
      // Snowcaps on the highest distant ridge.
      const cap = makeRidgeLayer(900, 34, 359, 0xd8e4ea, 91, 0.4);
      cap.position.y = 60;
      this.group.add(cap);
    } else if (mode.id === 'snow') {
      this.group.add(makeRidgeLayer(920, 190, 370, 0x7d96ab, 21, 0.68));
      this.group.add(makeRidgeLayer(780, 130, 310, 0x566d85, 42, 0.86));
      this.group.add(makeRidgeLayer(680, 55, 250, 0x354a5e, 72, 0.95));
      const cap = makeRidgeLayer(920, 72, 369, 0xf0f8fc, 91, 0.5);
      cap.position.y = 135;
      this.group.add(cap);
    } else {
      this.group.add(makeRidgeLayer(920, 85, 350, 0x284640, 17, 0.8, true));
      this.group.add(makeRidgeLayer(760, 62, 285, 0x203a33, 39, 0.9, true));
      this.group.add(makeRidgeLayer(680, 34, 235, 0x152b27, 65, 0.95, true));
      const moonGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: lib.softGlow,
          color: 0xffd489,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        })
      );
      moonGlow.scale.setScalar(210);
      moonGlow.position.set(130, 125, 330);
      this.group.add(moonGlow);
    }

    this.stars = makeStars();
    this.group.add(this.stars);

    this.progress = 0;
    this.setProgress(0);
    this.update(0, { position: new THREE.Vector3() }, 0);
  }

  setProgress(progress) {
    this.progress = clamp(progress, 0, 1);
    const t = this.progress;
    const top = this.colors.top.clone().lerp(this.colors.duskTop, t);
    const bottom = this.colors.bottom.clone().lerp(this.colors.duskBottom, t);
    this.uniforms.topColor.value.copy(top);
    this.uniforms.bottomColor.value.copy(bottom);
    this.uniforms.hazeColor.value.copy(bottom);
    this.sun.material.opacity = 0.95 - t * 0.65;
    this.sun.material.color.set(
      this.mode.id === 'jungle'
        ? new THREE.Color(0xffd27c).lerp(new THREE.Color(0xff9a62), t)
        : new THREE.Color(0xfff3cd).lerp(new THREE.Color(0xff9a62), t)
    );
    this.stars.material.opacity = t * (this.mode.id === 'jungle' ? 0.95 : 0.8);
    this.currentFog.copy(new THREE.Color(this.mode.fog)).lerp(
      new THREE.Color(
        this.mode.id === 'kathmandu' ? '#a5654e' : this.mode.id === 'snow' ? '#6f7188' : '#394a43'
      ),
      t
    );
  }

  update(dt, camera, time) {
    this.group.position.set(camera.position.x * 0.55, 0, camera.position.z);
    for (const cloud of this.clouds) {
      cloud.position.x += cloud.userData.drift * dt;
      if (cloud.position.x > 310) {
        cloud.position.x = -310;
        cloud.userData.baseX = -310;
      }
    }
    this.stars.rotation.y = time * 0.003;
    this.sun.material.rotation = Math.sin(time * 0.01) * 0.02;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map && obj.material.map !== this.lib.sun && obj.material.map !== this.lib.softGlow) {
          if (obj.material.map !== this.cloudTexture) obj.material.map.dispose?.();
        }
        obj.material.dispose();
      }
    });
    this.cloudTexture.dispose();
  }
}
