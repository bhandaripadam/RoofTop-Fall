export class SoundEngine {
  constructor({ music = true, sfx = true } = {}) {
    this.ctx = null;
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    this.modeId = 'kathmandu';
    this.musicTimer = null;
    this.step = 0;
    this.running = false;
    this.horrorNodes = null;
    this.horrorShriek = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSettings({ music, sfx }) {
    if (typeof music === 'boolean') this.musicEnabled = music;
    if (typeof sfx === 'boolean') this.sfxEnabled = sfx;
    if (!this.musicEnabled) this.stopMusic();
    else if (this.running) this.startMusic(this.modeId);
  }

  tone({ freq = 440, endFreq = null, type = 'sine', dur = 0.14, gain = 0.12, attack = 0.008, delay = 0 }) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise({ dur = 0.2, gain = 0.12, filterFreq = 800, delay = 0 }) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    const now = ctx.currentTime + delay;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  playCoin(combo = 1) {
    const pitch = 780 + Math.min(8, combo) * 42;
    this.tone({ freq: pitch, endFreq: pitch * 1.25, type: 'triangle', dur: 0.11, gain: 0.1 });
    this.tone({ freq: pitch * 1.5, type: 'sine', dur: 0.16, gain: 0.06, delay: 0.03 });
  }

  playSwitch() {
    this.tone({ freq: 260, endFreq: 420, type: 'sine', dur: 0.075, gain: 0.07 });
  }

  playJump() {
    this.tone({ freq: 240, endFreq: 560, type: 'triangle', dur: 0.16, gain: 0.1 });
  }

  playSlide() {
    this.noise({ dur: 0.16, gain: 0.08, filterFreq: 1400 });
    this.tone({ freq: 320, endFreq: 160, type: 'sine', dur: 0.14, gain: 0.06 });
  }

  playWarning() {
    this.tone({ freq: 520, endFreq: 660, type: 'sawtooth', dur: 0.09, gain: 0.045 });
  }

  playFallImpact(modeId = 'kathmandu') {
    if (modeId === 'snow') {
      this.noise({ dur: 0.36, gain: 0.16, filterFreq: 420 });
      this.tone({ freq: 110, endFreq: 42, type: 'sine', dur: 0.28, gain: 0.14 });
    } else if (modeId === 'jungle') {
      this.tone({ freq: 180, endFreq: 55, type: 'triangle', dur: 0.22, gain: 0.16 });
      this.noise({ dur: 0.18, gain: 0.1, filterFreq: 750 });
    } else {
      this.noise({ dur: 0.22, gain: 0.14, filterFreq: 1600 });
      this.tone({ freq: 150, endFreq: 52, type: 'square', dur: 0.18, gain: 0.09 });
    }
  }

  playNearMiss() {
    this.tone({ freq: 587, type: 'triangle', dur: 0.12, gain: 0.09 });
    this.tone({ freq: 880, type: 'sine', dur: 0.18, gain: 0.08, delay: 0.05 });
  }

  playPowerup() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', dur: 0.16, gain: 0.09, delay: i * 0.05 });
    });
  }

  playLandmark() {
    this.tone({ freq: 392, type: 'sine', dur: 0.65, gain: 0.1 });
    this.tone({ freq: 587.3, type: 'sine', dur: 0.55, gain: 0.07, delay: 0.08 });
  }

  playShieldBreak() {
    this.noise({ dur: 0.28, gain: 0.14, filterFreq: 2200 });
    this.tone({ freq: 700, endFreq: 210, type: 'sawtooth', dur: 0.25, gain: 0.09 });
  }

  playStumble() {
    this.noise({ dur: 0.18, gain: 0.14, filterFreq: 1100 });
    this.tone({ freq: 185, endFreq: 90, type: 'triangle', dur: 0.16, gain: 0.12 });
  }

  playGrowl() {
    this.tone({ freq: 120, endFreq: 68, type: 'sawtooth', dur: 0.34, gain: 0.09 });
    this.noise({ dur: 0.25, gain: 0.07, filterFreq: 380, delay: 0.04 });
  }

  playCrash() {
    this.noise({ dur: 0.42, gain: 0.2, filterFreq: 950 });
    this.tone({ freq: 210, endFreq: 48, type: 'sawtooth', dur: 0.42, gain: 0.14 });
  }

  playRevive() {
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      this.tone({ freq: f, type: 'sine', dur: 0.35, gain: 0.11, delay: i * 0.07 });
    });
  }

  playBatScreech() {
    this.tone({ freq: 1800, endFreq: 420, type: 'sawtooth', dur: 0.28, gain: 0.07 });
    this.noise({ dur: 0.2, gain: 0.05, filterFreq: 3000 });
  }

  startHorror() {
    if (this.horrorNodes) return;
    if (!this.musicEnabled && !this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(0.14, now + 2.5);
    master.connect(ctx.destination);

    // Low dissonant drone
    const drones = [];
    for (const [i, f] of [55, 58.27, 110.6].entries()) {
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? 'sawtooth' : 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 2 ? 0.06 : 0.22;
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      drones.push(osc);
    }

    // Whispering wind noise
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.9;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.3;
    noiseSrc.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noiseSrc.start(now);

    // Slow wobble on the drone
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 8;
    lfo.connect(lfoGain);
    lfoGain.connect(drones[0].frequency);
    lfo.start(now);

    this.horrorNodes = { master, stops: [...drones, noiseSrc, lfo] };
    this.horrorShriek = window.setInterval(() => {
      if (!this.horrorNodes) return;
      this.tone({ freq: 700 + Math.random() * 900, endFreq: 90, type: 'sawtooth', dur: 1.3, gain: 0.045 });
    }, 5200);
  }

  stopHorror() {
    window.clearInterval(this.horrorShriek);
    this.horrorShriek = null;
    if (!this.horrorNodes) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const { master, stops } = this.horrorNodes;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    for (const node of stops) {
      try {
        node.stop(now + 1.3);
      } catch {
        // already stopped
      }
    }
    this.horrorNodes = null;
  }

  startMusic(modeId = 'kathmandu') {
    this.modeId = modeId;
    this.running = true;
    if (!this.musicEnabled) return;
    this.stopMusic(false);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const scales = {
      kathmandu: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33], // D pentatonic festival melody
      snow: [261.63, 311.13, 349.23, 392.0, 466.16, 523.25], // Ethereal minor pentatonic
      jungle: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88], // Warm forest pentatonic
    };
    const intervalMs = modeId === 'snow' ? 360 : modeId === 'jungle' ? 250 : 230;

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.running) return;
      const scale = scales[this.modeId] || scales.kathmandu;
      const s = this.step;
      this.step += 1;

      // Soft madal / drum pulse on beat
      if (s % 2 === 0) {
        this.musicNote(s % 4 === 0 ? 92 : 128, 'sine', 0.12, 0.045, true);
      }
      // Melodic phrase
      if (s % 2 === 0 || s % 7 === 0) {
        const idx = (s * 3 + Math.floor(s / 4)) % scale.length;
        const type = this.modeId === 'snow' ? 'sine' : this.modeId === 'jungle' ? 'triangle' : 'triangle';
        this.musicNote(scale[idx], type, this.modeId === 'snow' ? 0.42 : 0.2, 0.032, false);
      }
    }, intervalMs);
  }

  musicNote(freq, type, dur, gain, drop) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (drop) osc.frequency.exponentialRampToValueAtTime(42, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  stopMusic(clearRunning = true) {
    if (clearRunning) this.running = false;
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
