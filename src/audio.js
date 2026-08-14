// Procedural weapon / world audio — no asset files, all WebAudio synthesis.
// Extended with per-weapon audio profiles (M4, AK-47, Shotgun, Sniper).
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ready = false;
  }
  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 22; comp.ratio.value = 8;
    comp.attack.value = 0.003; comp.release.value = 0.22;
    this.master.connect(comp).connect(this.ctx.destination);
    this.noiseBuf = this._makeNoise(2.0);
    this.ready = true;
  }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  _makeNoise(sec) {
    const sr = this.ctx.sampleRate, len = sr * sec;
    const b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  _noise(dur, { type = 'bandpass', freq = 1200, q = 1, gain = 1, attack = 0.001, decay = 0.2, pan = 0 } = {}) {
    if (!this.ready) return null;
    const c = this.ctx, t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    const p = c.createStereoPanner(); p.pan.value = pan;
    src.connect(f).connect(g).connect(p).connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
    return g;
  }
  _tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, pan = 0 } = {}) {
    if (!this.ready) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner(); p.pan.value = pan;
    o.connect(g).connect(p).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /* ================================================================ */
  /*  WEAPON-SPECIFIC SHOT PROFILES                                   */
  /* ================================================================ */

  // M4 — original layered gunshot
  shotM4() {
    if (!this.ready) return;
    this._noise(0.18, { type: 'highpass', freq: 1800, gain: 0.85, attack: 0.0006, decay: 0.055 });
    this._noise(0.3, { type: 'bandpass', freq: 420, q: 0.7, gain: 0.7, attack: 0.001, decay: 0.16 });
    this._tone(150, 0.14, { type: 'triangle', gain: 0.4, slideTo: 48 });
    setTimeout(() => this.ready && this._noise(0.6, { type: 'lowpass', freq: 900, gain: 0.10, attack: 0.02, decay: 0.5, pan: -0.35 }), 90);
    setTimeout(() => this.ready && this._noise(0.7, { type: 'lowpass', freq: 620, gain: 0.07, attack: 0.03, decay: 0.6, pan: 0.4 }), 190);
  }

  // AK-47 — deeper, more bass-heavy, distinctive clang
  shotAK47() {
    if (!this.ready) return;
    this._noise(0.20, { type: 'highpass', freq: 1400, gain: 0.80, attack: 0.0006, decay: 0.065 });
    this._noise(0.35, { type: 'bandpass', freq: 280, q: 0.6, gain: 0.80, attack: 0.001, decay: 0.20 });
    this._tone(100, 0.18, { type: 'triangle', gain: 0.50, slideTo: 35 });
    // metallic clang overtone
    this._tone(2200, 0.04, { type: 'square', gain: 0.06, slideTo: 800 });
    setTimeout(() => this.ready && this._noise(0.7, { type: 'lowpass', freq: 800, gain: 0.12, attack: 0.025, decay: 0.55, pan: -0.4 }), 100);
    setTimeout(() => this.ready && this._noise(0.8, { type: 'lowpass', freq: 550, gain: 0.08, attack: 0.035, decay: 0.65, pan: 0.45 }), 210);
  }

  // Shotgun — massive boom, very low punch
  shotShotgun() {
    if (!this.ready) return;
    this._noise(0.25, { type: 'highpass', freq: 800, gain: 0.90, attack: 0.0004, decay: 0.08 });
    this._noise(0.5, { type: 'bandpass', freq: 180, q: 0.5, gain: 0.95, attack: 0.001, decay: 0.30 });
    this._tone(60, 0.25, { type: 'triangle', gain: 0.65, slideTo: 25 });
    this._tone(120, 0.15, { type: 'sine', gain: 0.35, slideTo: 30 });
    // long reverb tail
    setTimeout(() => this.ready && this._noise(1.0, { type: 'lowpass', freq: 500, gain: 0.15, attack: 0.03, decay: 0.8, pan: -0.3 }), 80);
    setTimeout(() => this.ready && this._noise(1.2, { type: 'lowpass', freq: 350, gain: 0.10, attack: 0.04, decay: 1.0, pan: 0.35 }), 180);
  }

  // Sniper — sharp authoritative crack with long echo
  shotSniper() {
    if (!this.ready) return;
    this._noise(0.15, { type: 'highpass', freq: 3000, gain: 0.95, attack: 0.0003, decay: 0.04 });
    this._noise(0.25, { type: 'bandpass', freq: 350, q: 0.7, gain: 0.65, attack: 0.0008, decay: 0.18 });
    this._tone(80, 0.20, { type: 'triangle', gain: 0.55, slideTo: 22 });
    // sharp transient
    this._tone(4000, 0.015, { type: 'square', gain: 0.08, slideTo: 1500 });
    // long echo
    setTimeout(() => this.ready && this._noise(1.2, { type: 'lowpass', freq: 700, gain: 0.12, attack: 0.04, decay: 1.0, pan: -0.45 }), 120);
    setTimeout(() => this.ready && this._noise(1.5, { type: 'lowpass', freq: 450, gain: 0.08, attack: 0.05, decay: 1.2, pan: 0.5 }), 280);
    setTimeout(() => this.ready && this._noise(1.0, { type: 'lowpass', freq: 300, gain: 0.05, attack: 0.06, decay: 0.9, pan: 0.0 }), 450);
  }

  // Dispatch: call the right shot profile based on weapon type
  shot(weaponType = 'm4') {
    switch (weaponType) {
      case 'ak47':    this.shotAK47(); break;
      case 'shotgun': this.shotShotgun(); break;
      case 'sniper':  this.shotSniper(); break;
      default:        this.shotM4(); break;
    }
  }

  /* ---- weapon-specific reload sounds ---- */

  // M4 reload
  magOutM4() { this._noise(0.1, { type: 'bandpass', freq: 2600, q: 2, gain: 0.22, decay: 0.07 }); this._tone(320, 0.07, { type: 'square', gain: 0.07 }); }
  magInM4() { this._noise(0.09, { type: 'bandpass', freq: 1500, q: 1.4, gain: 0.3, decay: 0.06 }); this._tone(180, 0.08, { type: 'triangle', gain: 0.16 }); }
  boltReleaseM4() { this._noise(0.12, { type: 'bandpass', freq: 3400, q: 1.6, gain: 0.3, decay: 0.08 }); this._tone(900, 0.05, { type: 'square', gain: 0.08, slideTo: 380 }); }

  // AK-47 reload — rock-n-lock magazine
  magOutAK47() { this._noise(0.12, { type: 'bandpass', freq: 2200, q: 1.8, gain: 0.25, decay: 0.08 }); this._tone(280, 0.08, { type: 'square', gain: 0.08 }); }
  magInAK47() { this._noise(0.10, { type: 'bandpass', freq: 1800, q: 1.2, gain: 0.35, decay: 0.07 }); this._tone(150, 0.10, { type: 'triangle', gain: 0.18 }); this._tone(600, 0.03, { type: 'square', gain: 0.05, slideTo: 200 }); }
  boltReleaseAK47() { this._noise(0.14, { type: 'bandpass', freq: 2800, q: 1.4, gain: 0.28, decay: 0.09 }); this._tone(700, 0.06, { type: 'square', gain: 0.09, slideTo: 300 }); }

  // Shotgun reload — pump rack + shell insert
  magOutShotgun() { this._noise(0.08, { type: 'bandpass', freq: 1200, q: 1.0, gain: 0.20, decay: 0.05 }); }
  magInShotgun() { this._noise(0.06, { type: 'bandpass', freq: 3000, q: 2.0, gain: 0.22, decay: 0.04 }); this._tone(800, 0.03, { type: 'square', gain: 0.04, slideTo: 400 }); }
  boltReleaseShotgun() { this.pumpRack(); }
  pumpRack() {
    this._noise(0.12, { type: 'bandpass', freq: 1600, q: 1.2, gain: 0.35, decay: 0.08 });
    this._noise(0.08, { type: 'highpass', freq: 2500, gain: 0.18, decay: 0.04 });
    this._tone(200, 0.06, { type: 'triangle', gain: 0.10, slideTo: 80 });
  }

  // Sniper reload — bolt pull + mag + bolt forward
  magOutSniper() { this._noise(0.10, { type: 'bandpass', freq: 2400, q: 1.8, gain: 0.20, decay: 0.06 }); this._tone(350, 0.06, { type: 'square', gain: 0.06 }); }
  magInSniper() { this._noise(0.08, { type: 'bandpass', freq: 1600, q: 1.3, gain: 0.28, decay: 0.05 }); this._tone(160, 0.07, { type: 'triangle', gain: 0.14 }); }
  boltReleaseSniper() { this.boltPull(); }
  boltPull() {
    this._noise(0.16, { type: 'bandpass', freq: 3200, q: 1.5, gain: 0.32, decay: 0.10 });
    this._tone(1000, 0.06, { type: 'square', gain: 0.10, slideTo: 420 });
    setTimeout(() => this.ready && this._noise(0.08, { type: 'highpass', freq: 4000, gain: 0.12, decay: 0.03 }), 80);
  }

  // Dispatch: weapon-specific reload sounds
  magOut(weaponType = 'm4') {
    switch (weaponType) {
      case 'ak47':    this.magOutAK47(); break;
      case 'shotgun': this.magOutShotgun(); break;
      case 'sniper':  this.magOutSniper(); break;
      default:        this.magOutM4(); break;
    }
  }
  magIn(weaponType = 'm4') {
    switch (weaponType) {
      case 'ak47':    this.magInAK47(); break;
      case 'shotgun': this.magInShotgun(); break;
      case 'sniper':  this.magInSniper(); break;
      default:        this.magInM4(); break;
    }
  }
  boltRelease(weaponType = 'm4') {
    switch (weaponType) {
      case 'ak47':    this.boltReleaseAK47(); break;
      case 'shotgun': this.boltReleaseShotgun(); break;
      case 'sniper':  this.boltReleaseSniper(); break;
      default:        this.boltReleaseM4(); break;
    }
  }

  /* ---- shared / world sounds (unchanged) ---- */
  dryFire() { this._tone(2100, 0.03, { type: 'square', gain: 0.06 }); this._noise(0.04, { type: 'highpass', freq: 3000, gain: 0.12, decay: 0.03 }); }
  impact(pan = 0) { this._noise(0.14, { type: 'bandpass', freq: 2200, q: 1.1, gain: 0.22, decay: 0.09, pan }); }
  fleshHit(pan = 0) { this._noise(0.16, { type: 'lowpass', freq: 700, gain: 0.32, decay: 0.11, pan }); this._tone(90, 0.1, { type: 'sine', gain: 0.18, slideTo: 45 }); }
  hurt() { this._noise(0.35, { type: 'lowpass', freq: 400, gain: 0.4, decay: 0.3 }); this._tone(70, 0.3, { type: 'sine', gain: 0.25, slideTo: 40 }); }
  enemyShot(pan = 0) {
    this._noise(0.14, { type: 'bandpass', freq: 1100, q: 0.8, gain: 0.28, decay: 0.09, pan });
    this._tone(120, 0.1, { type: 'triangle', gain: 0.14, slideTo: 50, pan });
  }
  step(pan = 0) { this._noise(0.09, { type: 'bandpass', freq: 900, q: 0.6, gain: 0.055, attack: 0.004, decay: 0.06, pan }); }
  uiClick() { this._tone(760, 0.05, { type: 'square', gain: 0.07, slideTo: 420 }); }
  levelUp() { [523, 659, 880].forEach((f, i) => setTimeout(() => this.ready && this._tone(f, 0.22, { type: 'triangle', gain: 0.12 }), i * 90)); }

  // Countdown beep
  countdownBeep() { this._tone(880, 0.12, { type: 'square', gain: 0.10, slideTo: 660 }); }
  countdownGo() { this._tone(1320, 0.25, { type: 'triangle', gain: 0.14, slideTo: 880 }); }
}
export const audio = new AudioEngine();
