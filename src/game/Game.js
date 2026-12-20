import * as THREE from 'three';
import { MODES } from './modes.js';
import { createMaterials, createTextureLibrary } from './textures.js';
import { Sky } from './sky.js';
import { roadAngle, roadCenter, Track } from './Track.js';
import { Player } from './Player.js';
import { Follower } from './Followers.js';
import { WorldEntities } from './Entities.js';
import { ParticleSystem } from './Particles.js';
import { clamp, damp, lerp, pick } from './utils.js';

export class Game {
  constructor(canvas, sound, callbacks) {
    this.canvas = canvas;
    this.sound = sound;
    this.callbacks = callbacks || {};

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 950);

    this.hemiLight = new THREE.HemisphereLight(0x9ec8e8, 0x7c4d35, 1.05);
    this.sunLight = new THREE.DirectionalLight(0xffd7a1, 2.6);
    this.sunLight.position.set(-18, 34, 24);
    this.scene.add(this.hemiLight, this.sunLight);

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
    this.lib = createTextureLibrary(maxAniso);

    this.mode = MODES.kathmandu;
    this.state = 'menu'; // 'menu' | 'story' | 'playing' | 'paused' | 'gameover'
    this.time = 0;
    this.shake = 0;
    this.horrorActive = false;
    this.horrorTimer = 0;
    this.horrorSmile = null;

    // Run stats
    this.distance = 0;
    this.coins = 0;
    this.bonusScore = 0;
    this.closeCalls = 0;
    this.landmarksSeen = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.barkIndex = 0;
    this.speed = 0;
    this.chaseGap = 3.3;
    this.surgeTimer = 0;
    this.introCloseTimer = 0;
    this.nextSurgeAt = 120;
    this.slowdownTimer = 0;
    this.nextSpeedMilestone = 250;
    this.dodgeStreak = 0;
    this.stepDustTimer = 0;

    // Active powerups + their full durations (used by the HUD timer bars)
    this.powerupDuration = { magnet: 8, double: 10, dash: 4.5 };
    this.powerups = {
      magnet: 0,
      double: 0,
      dash: 0,
    };
    // Short protection tail after the boost ends so a roof landing at the
    // exact moment the meter empties can never feel like a cheap death.
    this.dashGrace = 0;

    // World entities
    this.mats = null;
    this.sky = null;
    this.track = null;
    this.player = null;
    this.follower = null;
    this.entities = null;
    this.particles = null;

    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();

    this.loadMode(this.mode.id);
    this.bindInputs();

    this.lastFrame = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  loadMode(modeId) {
    this.disposeWorld();
    this.mode = MODES[modeId] || MODES.kathmandu;

    this.scene.fog = new THREE.FogExp2(this.mode.fog, 0.0085);
    this.hemiLight.color.set(this.mode.hemiSky);
    this.hemiLight.groundColor.set(this.mode.hemiGround);
    this.sunLight.color.set(this.mode.sun);
    this.sunLight.intensity = this.mode.sunIntensity;

    this.mats = createMaterials(this.lib, this.mode.id);
    this.sky = new Sky(this.scene, this.mode, this.lib);
    this.track = new Track(this.scene, this.mode, this.lib, this.mats);
    this.player = new Player(this.scene, this.lib, this.mode);
    this.follower = new Follower(this.scene, this.mode, this.lib);
    this.follower.group.visible = true;
    this.entities = new WorldEntities(this.scene, this.mode, this.mats, this.lib);
    this.particles = new ParticleSystem(this.scene, this.mode, this.lib);

    this.resetRunState();
    this.snapCameraMenu();
  }

  resetRunState() {
    this.distance = 0;
    this.coins = 0;
    this.bonusScore = 0;
    this.closeCalls = 0;
    this.landmarksSeen = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.barkIndex = 0;
    this.speed = this.mode.baseSpeed;
    this.chaseGap = 2.6;
    this.surgeTimer = 0;
    this.introCloseTimer = 1.6;
    this.nextSurgeAt = 90;
    this.slowdownTimer = 0;
    this.nextSpeedMilestone = 250;
    this.dodgeStreak = 0;
    this.stepDustTimer = 0;
    this.shake = 0;
    this.powerups.magnet = 0;
    this.powerups.double = 0;
    this.powerups.dash = 0;
    this.dashGrace = 0;

    this.player.dead = false;
    this.player.deathTime = 0;
    this.player.visual.rotation.set(0, 0, 0);
    this.player.visual.position.y = 0;
    this.player.isSliding = false;
    this.player.slideTimer = 0;
    this.player.onGround = true;
    this.player.y = this.player.ground;
    this.player.vy = 0;
    this.player.setShield(false);
    this.player.placeAt(0, 0, 0);

    this.follower.s = -2.6;
    this.follower.lateral = 1.9;
    this.follower.setRush(false);
    this.follower.update(0.016, this.player, this.time, true);
  }

  setState(nextState) {
    this.state = nextState;
    if (nextState === 'menu' || nextState === 'story' || nextState === 'gameover') {
      this.endHorror();
    }
    if (nextState === 'playing') {
      this.sound.startMusic(this.mode.id);
    } else if (nextState === 'menu' || nextState === 'paused' || nextState === 'gameover') {
      this.sound.stopMusic();
    }
  }

  startRun() {
    this.endHorror();
    this.loadMode(this.mode.id);
    this.setState('playing');
    this.follower.setRush(false);
    this.follower.cheer();
    this.emitHud();
    this.callbacks.onBark?.({
      name: this.mode.follower.barkName,
      text:
        this.mode.id === 'kathmandu'
          ? 'The roofs are waking! Left, centre, right — stay quick, little Maya!'
          : this.mode.id === 'snow'
          ? 'The pass is steep. Stay beside me and watch the falling ice!'
          : 'Listen to the canopy! Giant pumpkins are ready to drop!',
    });
  }

  pause() {
    if (this.state !== 'playing') return;
    this.setState('paused');
    this.callbacks.onStateChange?.('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.setState('playing');
    this.callbacks.onStateChange?.('playing');
  }

  revive() {
    if (this.state !== 'gameover') return;
    this.player.revive();
    this.entities.clearAhead(this.player.s, 28);
    this.chaseGap = 9.0;
    this.slowdownTimer = 0;
    this.surgeTimer = 0;
    this.follower.setChase(9.0, false);
    this.follower.setRush(true);
    this.follower.cheer();
    this.powerups.dash = 2.4;
    this.shake = 0.25;
    this.sound.playRevive();
    this.setState('playing');
    this.callbacks.onPopup?.(this.mode.revive.label.toUpperCase() + '!');
    this.callbacks.onBark?.({
      name: this.mode.follower.barkName,
      text: this.mode.revive.line,
    });
    this.callbacks.onStateChange?.('playing');
  }

  startHorror() {
    if (this.horrorActive) return;
    this.horrorActive = true;
    this.horrorTimer = 60;
    this.sound.stopMusic();
    this.sound.startHorror();
    this.sky.group.visible = false;
    // Remember the normal look so it can be restored exactly.
    this.horrorSaved = {
      windowEmissive: this.mats?.windowLit?.emissiveIntensity ?? 1.2,
      exposure: this.renderer.toneMappingExposure,
    };
    if (this.mats?.windowLit) this.mats.windowLit.emissiveIntensity = this.horrorSaved.windowEmissive * 2.1;
    this.renderer.toneMappingExposure = 1.3;
    this.buildHorrorSmile();
    this.shake = Math.max(this.shake, 0.5);
    this.callbacks.onPopup?.('THE BAT HAS AWAKENED SOMETHING...');
    this.callbacks.onWarning?.('HORROR MODE — SURVIVE 60 SECONDS');
  }

  endHorror() {
    if (!this.horrorActive) return;
    this.horrorActive = false;
    this.horrorTimer = 0;
    this.sound.stopHorror();
    if (this.sky) this.sky.group.visible = true;
    if (this.horrorSmile) {
      this.scene.remove(this.horrorSmile);
      this.horrorSmile.geometry.dispose();
      this.horrorSmile.material.map?.dispose();
      this.horrorSmile.material.dispose();
      this.horrorSmile = null;
    }
    if (this.mats?.windowLit && this.horrorSaved) {
      this.mats.windowLit.emissiveIntensity = this.horrorSaved.windowEmissive;
    }
    this.renderer.toneMappingExposure = this.horrorSaved?.exposure ?? 1.06;
    this.horrorSaved = null;
    this.hemiLight.color.set(this.mode.hemiSky);
    this.hemiLight.groundColor.set(this.mode.hemiGround);
    this.hemiLight.intensity = 1.05;
    this.sunLight.color.set(this.mode.sun);
    this.sunLight.intensity = this.mode.sunIntensity;
    if (this.scene.fog) this.scene.fog.density = 0.0085;
  }

  applyHorrorAtmosphere() {
    // Pitch-black night, but bright enough to read the road and hazards.
    this.scene.fog.color.setRGB(0.02, 0.004, 0.004);
    this.scene.fog.density = 0.028;
    this.hemiLight.color.setHex(0x4a1212);
    this.hemiLight.groundColor.setHex(0x1a0505);
    this.hemiLight.intensity = 0.62;
    this.sunLight.color.setHex(0xb01810);
    this.sunLight.intensity = 0.8;
    if (this.horrorSmile) {
      const aheadS = this.player.s + 130;
      this.horrorSmile.position.set(roadCenter(aheadS), 36, aheadS);
      this.horrorSmile.lookAt(this.camera.position.x, 6, this.camera.position.z);
      this.horrorSmile.material.opacity = 0.85 + Math.sin(this.time * 2.6) * 0.12;
      this.horrorSmile.scale.setScalar(1 + Math.sin(this.time * 1.3) * 0.04);
    }
  }

  buildHorrorSmile() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');

    // Blood-red moon
    const cx = 256;
    const cy = 128;
    const r = 105;
    const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.9);
    glow.addColorStop(0, 'rgba(200, 20, 10, 0.55)');
    glow.addColorStop(1, 'rgba(120, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 320);

    const moon = ctx.createRadialGradient(cx - 30, cy - 30, r * 0.1, cx, cy, r);
    moon.addColorStop(0, '#ff5a3a');
    moon.addColorStop(0.55, '#c81a0e');
    moon.addColorStop(1, '#5e0402');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Dark craters
    ctx.fillStyle = 'rgba(70, 0, 0, 0.35)';
    for (const [dx, dy, cr] of [[-40, -30, 18], [30, -45, 12], [45, 20, 16], [-20, 45, 10], [-55, 25, 9]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, cr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hollow eyes
    ctx.fillStyle = '#120000';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * 42, cy - 18, 20, 11, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff2a1a';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * 40, cy - 17, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bloody grin across the moon
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255, 20, 10, 0.9)';
    ctx.shadowBlur = 22;
    ctx.strokeStyle = '#3d0000';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 78, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#e01508';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy + 10, 74, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();

    // Teeth
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8dcc8';
    for (let i = 0; i < 7; i += 1) {
      const a = Math.PI * (0.28 + i * 0.073);
      const x = cx + Math.cos(a) * 74;
      const y = cy + 10 + Math.sin(a) * 74;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 8);
      ctx.lineTo(x + 6, y - 8);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
      ctx.fill();
    }

    // Dripping blood below the moon
    for (let i = 0; i < 12; i += 1) {
      const x = 110 + i * 26 + (i % 3) * 5;
      const len = 26 + ((i * 41) % 86);
      ctx.fillStyle = i % 2 ? '#6e0401' : '#9c0b05';
      ctx.beginPath();
      ctx.ellipse(x, cy + r + len * 0.3, 4 + (i % 3) * 2, len * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
    const smile = new THREE.Mesh(new THREE.PlaneGeometry(95, 59.4), material);
    smile.renderOrder = -5;
    this.scene.add(smile);
    this.horrorSmile = smile;
  }

  snapCameraMenu() {
    const s = this.player.s;
    const cx = roadCenter(s);
    this.camPos.set(cx + 3.2, 2.55, s + 6.4);
    this.camLook.set(cx - 0.8, 1.35, s - 1.2);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  bindInputs() {
    this.onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', this.onResize);

    this.onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        if (this.state === 'playing' || this.state === 'paused') e.preventDefault();
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
        return;
      }
      if (this.state !== 'playing') return;
      if (e.repeat) return; // one deliberate press = one action

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        if (this.player.switchLane(1)) this.sound.playSwitch(); // camera looks down +z, so +x is visual left
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        if (this.player.switchLane(-1)) this.sound.playSwitch();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        if (this.player.jump()) this.sound.playJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'KeyC') {
        if (this.player.slide()) this.sound.playSlide();
      }
    };
    window.addEventListener('keydown', this.onKeyDown);

    // Touch / pointer swipe controls
    let touchStart = null;
    this.onTouchStart = (e) => {
      if (this.state !== 'playing') return;
      const t = e.touches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    };
    this.onTouchEnd = (e) => {
      if (!touchStart || this.state !== 'playing') return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      touchStart = null;
      if (Math.hypot(dx, dy) < 22) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        // Swipe right moves visually right (-x), swipe left moves visually left (+x)
        if (this.player.switchLane(dx > 0 ? -1 : 1)) this.sound.playSwitch();
      } else if (dy < 0) {
        if (this.player.jump()) this.sound.playJump();
      } else {
        if (this.player.slide()) this.sound.playSlide();
      }
    };
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
  }

  handleHit(kind, entity) {
    if (this.powerups.dash > 0) {
      // Energy Boost smashes hazards cleanly!
      if (entity?.mesh) entity.mesh.visible = false;
      this.particles.emitHazardImpact(this.player.group.position.x, 0.5, this.player.s);
      this.sound.playFallImpact(this.mode.id);
      this.shake = 0.22;
      this.bonusScore += 30;
      this.callbacks.onPopup?.('ENERGY BOOST SMASH +30!');
      return;
    }

    if (this.dashGrace > 0) {
      // The meter just emptied — forgive the very last frame.
      if (entity?.mesh) entity.mesh.visible = false;
      this.particles.emitHazardImpact(this.player.group.position.x, 0.5, this.player.s);
      this.callbacks.onPopup?.('BOOST TAIL SAVED YOU!');
      return;
    }

    if (kind === 'bat') {
      // The bat does not kill: it curses the run with one minute of horror.
      if (entity?.mesh) entity.mesh.visible = false;
      this.startHorror();
      return;
    }

    if (this.player.shielded) {
      this.player.setShield(false);
      this.entities.clearAhead(this.player.s, 14);
      this.particles.emitShieldBurst(
        this.player.group.position.x,
        this.player.y,
        this.player.s
      );
      this.sound.playShieldBreak();
      this.shake = 0.35;
      this.follower.cheer();
      this.callbacks.onPopup?.('BLESSING SHIELD SAVED YOU!');
      return;
    }

    this.player.die();
    this.chaseGap = 3.0;
    this.follower.setChase(3.0, true);
    this.sound.playCrash();
    this.shake = 0.6;
    this.particles.emitHazardImpact(this.player.group.position.x, this.player.y, this.player.s);
    this.callbacks.onFlash?.();
    this.setState('gameover');

    const tip =
      kind === 'caught'
        ? this.mode.catchTip
        : kind === 'fall'
        ? this.mode.deathTip
        : kind === 'train'
        ? 'The train fills its whole lane. Move to another lane early!'
        : kind === 'tempo'
        ? 'A tempo drives straight at you. Pick a clear lane early!'
        : kind === 'bike'
        ? 'A superbike is rushing at you. Jump over it or switch lanes!'
        : kind === 'crowd'
        ? 'Never touch the crowd on the road — go around them!'
        : kind === 'drop'
        ? 'Never run under the red dotted area when a bird or monkey is above!'
        : kind === 'jump'
        ? 'Press W / Up / Space to jump over street barriers, or switch lanes.'
        : kind === 'slide'
        ? 'Press S / Down to slide under low banners, icicles, and vines.'
        : 'Switch between Left, Centre, and Right lanes early to dodge carts and pillars.';

    this.callbacks.onGameOver?.({
      mode: this.mode,
      distance: Math.floor(this.distance),
      coins: this.coins,
      closeCalls: this.closeCalls,
      landmarksSeen: this.landmarksSeen,
      score: Math.floor(this.distance + this.bonusScore),
      quote: kind === 'caught' ? this.mode.catchQuote : pick(Math.random, this.mode.deathLines),
      tip,
      caught: kind === 'caught',
    });
  }

  handleStumble() {
    if (this.powerups.dash > 0) {
      this.bonusScore += 20;
      return;
    }
    if (this.dashGrace > 0) {
      return;
    }
    if (this.player.shielded) {
      this.player.setShield(false);
      this.sound.playShieldBreak();
      this.particles.emitShieldBurst(this.player.group.position.x, this.player.y, this.player.s);
      this.callbacks.onPopup?.('SHIELD ABSORBED STUMBLE!');
      return;
    }

    this.player.stumble();
    this.sound.playStumble();
    this.sound.playGrowl();
    this.shake = Math.max(this.shake, 0.32);
    this.slowdownTimer = 0.85;
    this.surgeTimer = Math.max(this.surgeTimer, 1.3);
    this.chaseGap = Math.min(this.chaseGap, 3.0);
    this.follower.cheer();
    this.callbacks.onWarning?.(`${this.mode.follower.barkName} IS CLOSE — KEEP RUNNING!`);
  }

  activatePowerup(type) {
    this.sound.playPowerup();
    this.follower.cheer();
    if (type === 'shield') {
      this.player.setShield(true, 0x74e5ff);
      this.callbacks.onPopup?.('RUDRAKSHA SHIELD!');
    } else if (type === 'magnet') {
      this.powerups.magnet = this.powerupDuration.magnet;
      this.callbacks.onPopup?.(`MALA MAGNET (${this.powerupDuration.magnet}s)!`);
    } else if (type === 'double') {
      this.powerups.double = this.powerupDuration.double;
      this.callbacks.onPopup?.(`MARIGOLD 2X BLESSING (${this.powerupDuration.double}s)!`);
    } else if (type === 'dash') {
      this.powerups.dash = this.powerupDuration.dash;
      this.dashGrace = 0;
      this.follower.setRush(true);
      this.callbacks.onPopup?.(`${this.mode.follower.barkName} ENERGY BOOST!`);
    }
  }

  emitHud() {
    this.callbacks.onHudUpdate?.({
      distance: Math.floor(this.distance),
      coins: this.coins,
      multiplier: this.powerups.double > 0 ? 2 : 1,
      powerups: { ...this.powerups },
      powerupDuration: this.powerupDuration,
      dashGrace: this.dashGrace,
      shielded: this.player.shielded,
      chaseGap: this.chaseGap,
      hunting: this.surgeTimer > 0,
      horror: this.horrorTimer,
    });
  }

  loop(now) {
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.time += dt;

    if (this.state === 'menu' || this.state === 'story') {
      this.updatePreview(dt);
    } else if (this.state === 'playing') {
      this.updatePlaying(dt);
    } else if (this.state === 'gameover') {
      this.player.update(dt, 0, this.time);
      this.follower.update(dt, this.player, this.time, false);
      this.particles.update(dt, this.player.s, this.time);
      this.sky.update(dt, this.camera, this.time);
      this.shake = Math.max(0, this.shake - dt * 1.4);
      this.updateCamera(dt, true);
    }

    this.renderer.render(this.scene, this.camera);
  }

  updatePreview(dt) {
    this.player.idleUpdate(dt, this.time);
    this.follower.update(dt, this.player, this.time, true);
    this.track.update(dt, this.player.s);
    this.particles.update(dt, this.player.s, this.time);
    this.sky.update(dt, this.camera, this.time);

    // Gentle cinematic orbit in menu/story
    const s = this.player.s;
    const cx = roadCenter(s);
    const orbit = Math.sin(this.time * 0.35) * 0.75;
    const targetPos = new THREE.Vector3(cx + 3.1 + orbit, 2.55, s + 6.4);
    const targetLook = new THREE.Vector3(cx - 0.8, 1.38, s - 1.2);
    this.camPos.lerp(targetPos, 1 - Math.exp(-3 * dt));
    this.camLook.lerp(targetLook, 1 - Math.exp(-3 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  updatePlaying(dt) {
    // Fast speed acceleration as the game progresses forward
    const ramp = lerp(
      this.mode.baseSpeed,
      this.mode.maxSpeed,
      clamp(this.distance / 820, 0, 1)
    );
    const lateCreep = this.distance > 820 ? Math.min(3.25, (this.distance - 820) * 0.002925) : 0;
    const dashBoost = this.powerups.dash > 0 ? 6.8 : 0;
    const stumblePenalty = this.slowdownTimer > 0 ? -2.9 : 0;
    if (this.slowdownTimer > 0) this.slowdownTimer = Math.max(0, this.slowdownTimer - dt);
    this.speed = damp(this.speed, Math.max(6.5, ramp + lateCreep + dashBoost + stumblePenalty), 5, dt);

    if (this.distance >= this.nextSpeedMilestone) {
      this.nextSpeedMilestone += 250;
      this.sound.playGrowl();
      this.callbacks.onPopup?.(`${Math.floor(this.distance)}m — SPEED SURGE!`);
    }

    // Pursuer stays behind most of the time; comes closer briefly on surges or after stumbles
    if (this.distance >= this.nextSurgeAt && this.powerups.dash <= 0 && this.distance > 40) {
      this.surgeTimer = 2.2;
      this.nextSurgeAt = this.distance + 200 + Math.random() * 100;
      this.sound.playGrowl();
      this.callbacks.onWarning?.(`${this.mode.follower.barkName} IS CLOSING IN!`);
    }
    if (this.surgeTimer > 0) {
      this.surgeTimer = Math.max(0, this.surgeTimer - dt);
    }
    if (this.introCloseTimer > 0) {
      this.introCloseTimer = Math.max(0, this.introCloseTimer - dt);
    }
    // Normal: guardian stays well behind (behind the chase camera, out of the way).
    // Start of the run / surges / near misses: it briefly runs close beside Maya.
    const closeIn = this.surgeTimer > 0 || this.introCloseTimer > 0;
    const desiredGap = closeIn ? 2.6 : 12.0;
    if (this.slowdownTimer <= 0) {
      this.chaseGap = damp(this.chaseGap, desiredGap, closeIn ? 3.2 : 1.9, dt);
    }
    this.follower.setChase(this.chaseGap, this.surgeTimer > 0 || this.chaseGap < 4.2);

    // Powerup timers
    for (const key of ['magnet', 'double', 'dash']) {
      if (this.powerups[key] > 0) {
        this.powerups[key] = Math.max(0, this.powerups[key] - dt);
        if (key === 'dash' && this.powerups.dash === 0) {
          this.follower.setRush(false);
          // Small grace so the final frame of the meter still protects.
          this.dashGrace = 0.6;
        }
      }
    }
    if (this.dashGrace > 0) this.dashGrace = Math.max(0, this.dashGrace - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Advance player along winding track
    this.player.s += this.speed * dt;
    this.distance = this.player.s;
    this.player.update(dt, this.speed, this.time);
    this.follower.update(dt, this.player, this.time, false);
    this.track.update(dt, this.player.s);

    // Update sky dusk progression
    const progress = clamp(this.distance / 1200, 0, 1);
    this.sky.setProgress(progress);
    this.scene.fog.color.copy(this.sky.currentFog);
    this.sky.update(dt, this.camera, this.time);

    // Horror curse lasts one minute
    if (this.horrorTimer > 0) {
      this.horrorTimer = Math.max(0, this.horrorTimer - dt);
      if (this.horrorTimer === 0) {
        this.endHorror();
        this.callbacks.onPopup?.('THE SUN RETURNS...');
        this.sound.startMusic(this.mode.id);
      }
    }
    if (this.horrorActive) this.applyHorrorAtmosphere();

    // Update obstacles, falling tiles/avalanches/pumpkins, coins, powerups
    this.entities.update(dt, this.player, this.speed, this.time, {
      horrorActive: this.horrorActive,
      isMagnetActive: () => this.powerups.magnet > 0,
      onFallImpact: (x, y, z) => {
        this.particles.emitHazardImpact(x, y, z);
        this.sound.playFallImpact(this.mode.id);
        this.shake = Math.max(this.shake, 0.22);
      },
      onFallWarning: () => {
        this.callbacks.onWarning?.(`${this.mode.hazard.fallLabel} FALLING — DODGE!`);
      },
      onNearMiss: () => {
        this.closeCalls += 1;
        this.dodgeStreak += 1;
        const pts = 50 + Math.min(150, (this.dodgeStreak - 1) * 25);
        this.bonusScore += pts;
        this.surgeTimer = Math.max(this.surgeTimer, 1.4);
        this.chaseGap = Math.min(this.chaseGap, 3.0);
        this.sound.playNearMiss();
        this.follower.cheer();
        this.callbacks.onPopup?.(
          this.dodgeStreak > 1 ? `NARROW ESCAPE x${this.dodgeStreak}! +${pts}` : `CLOSE CALL! +${pts}`
        );
      },
      onHit: (kind, entity) => this.handleHit(kind, entity),
      onStumble: () => {
        this.dodgeStreak = 0;
        this.handleStumble();
      },
      onCoin: (x, y, z) => {
        const gain = this.powerups.double > 0 ? 2 : 1;
        this.coins += gain;
        this.combo += 1;
        this.comboTimer = 1.6;
        this.particles.emitCoinBurst(x, y, z);
        this.sound.playCoin(this.combo);
      },
      onPowerup: (type) => this.activatePowerup(type),
    });

    // Interactive sprint dust puffs under Maya's feet when running fast on ground
    this.stepDustTimer += dt;
    if (this.player.onGround && !this.player.isSliding && this.stepDustTimer > 0.14) {
      this.stepDustTimer = 0;
      const puffColor =
        this.mode.id === 'snow' ? 0xe6f7ff : this.mode.id === 'jungle' ? 0x899a56 : 0xc69e78;
      this.particles.emitBurst(this.player.group.position.x, 0.08, this.player.s - 0.2, puffColor, 2, 1.8, 0.09);
    }

    this.particles.update(dt, this.player.s, this.time);

    // Landmark cultural discovery card
    const landmark = this.track.consumeLandmark(this.player.s);
    if (landmark) {
      this.landmarksSeen += 1;
      this.bonusScore += 100;
      this.sound.playLandmark();
      this.follower.cheer();
      this.callbacks.onLandmark?.(landmark.fact);
    }

    // Guardian story barks along the run
    const nextBark = this.mode.barks[this.barkIndex];
    if (nextBark && this.distance >= nextBark.at) {
      this.barkIndex += 1;
      this.follower.cheer();
      this.callbacks.onBark?.({ name: nextBark.name, text: nextBark.text });
    }

    // Dynamic FOV & camera shake (widens strongly as speed ramps up)
    const targetFov = 58 + (this.speed - this.mode.baseSpeed) * 1.24 + (this.powerups.dash > 0 ? 5 : 0);
    this.camera.fov = damp(this.camera.fov, clamp(targetFov, 57, 75), 6, dt);
    this.camera.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 1.9);

    this.updateCamera(dt, false);
    this.emitHud();
  }

  updateCamera(dt, isDead) {
    const s = this.player.s;
    const angle = roadAngle(s);
    const backDist = isDead ? 8.2 : 7.8;
    const camS = s - backDist;
    const targetX = roadCenter(camS) + this.player.lateral * 0.62 - Math.sin(angle) * 0.4;
    const targetY = (isDead ? 4.4 : 4.05) + this.player.jumpHeight * 0.32;
    const targetZ = camS;

    this.camPos.x = damp(this.camPos.x, targetX, 9, dt);
    this.camPos.y = damp(this.camPos.y, targetY, 8, dt);
    this.camPos.z = targetZ;

    const lookS = s + 9.5;
    const lookX = roadCenter(lookS) + this.player.lateral * 0.45;
    this.camLook.x = damp(this.camLook.x, lookX, 10, dt);
    this.camLook.y = damp(this.camLook.y, 1.55 + this.player.jumpHeight * 0.2, 8, dt);
    this.camLook.z = lookS;

    this.camera.position.copy(this.camPos);
    if (this.shake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.65;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.55;
    }
    this.camera.lookAt(this.camLook);
  }

  disposeWorld() {
    this.sky?.dispose();
    this.track?.dispose();
    this.player?.dispose();
    this.follower?.dispose();
    this.entities?.dispose();
    this.particles?.dispose();
    if (this.mats) {
      for (const val of Object.values(this.mats)) {
        if (Array.isArray(val)) val.forEach((m) => m.dispose?.());
        else val?.dispose?.();
      }
    }
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.sound.stopMusic();
    this.disposeWorld();
    this.renderer.dispose();
  }
}
