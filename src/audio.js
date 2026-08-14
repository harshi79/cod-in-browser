// Procedural weapon / world audio — no asset files, all WebAudio synthesis.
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
    // gentle bus compression so shots don't clip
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

  shot() {
    if (!this.ready) return;
    // crack
    this._noise(0.18, { type: 'highpass', freq: 1800, gain: 0.85, attack: 0.0006, decay: 0.055 });
    // body
    this._noise(0.3, { type: 'bandpass', freq: 420, q: 0.7, gain: 0.7, attack: 0.001, decay: 0.16 });
    // punch
    this._tone(150, 0.14, { type: 'triangle', gain: 0.4, slideTo: 48 });
    // tail / valley slap-back
    setTimeout(() => this.ready && this._noise(0.6, { type: 'lowpass', freq: 900, gain: 0.10, attack: 0.02, decay: 0.5, pan: -0.35 }), 90);
    setTimeout(() => this.ready && this._noise(0.7, { type: 'lowpass', freq: 620, gain: 0.07, attack: 0.03, decay: 0.6, pan: 0.4 }), 190);
  }
  dryFire() { this._tone(2100, 0.03, { type: 'square', gain: 0.06 }); this._noise(0.04, { type: 'highpass', freq: 3000, gain: 0.12, decay: 0.03 }); }
  magOut() { this._noise(0.1, { type: 'bandpass', freq: 2600, q: 2, gain: 0.22, decay: 0.07 }); this._tone(320, 0.07, { type: 'square', gain: 0.07 }); }
  magIn() { this._noise(0.09, { type: 'bandpass', freq: 1500, q: 1.4, gain: 0.3, decay: 0.06 }); this._tone(180, 0.08, { type: 'triangle', gain: 0.16 }); }
  boltRelease() { this._noise(0.12, { type: 'bandpass', freq: 3400, q: 1.6, gain: 0.3, decay: 0.08 }); this._tone(900, 0.05, { type: 'square', gain: 0.08, slideTo: 380 }); }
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
}
export const audio = new AudioEngine();
