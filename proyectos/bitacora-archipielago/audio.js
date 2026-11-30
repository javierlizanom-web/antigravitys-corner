// BITÁCORA DEL ARCHIPIÉLAGO — Motor de Audio Náutico Procedural (Web Audio API)

class NauticalAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.master = null;
    this.seaGain = null;
    this.seaFilter = null;
    this.windGain = null;
    this.windFilter = null;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    // Ruido rosa en bucle para oleaje y viento en las velas
    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.996 * b0 + w * 0.03;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      ch[i] = (b0 + b1 + b2 + w * 0.12) * 0.5;
    }

    // Capa 1: Agua en la proa
    const seaSrc = this.ctx.createBufferSource();
    seaSrc.buffer = buf;
    seaSrc.loop = true;
    this.seaFilter = this.ctx.createBiquadFilter();
    this.seaFilter.type = 'lowpass';
    this.seaFilter.frequency.value = 340;
    this.seaGain = this.ctx.createGain();
    this.seaGain.gain.value = 0.08;
    seaSrc.connect(this.seaFilter);
    this.seaFilter.connect(this.seaGain);
    this.seaGain.connect(this.master);
    seaSrc.start();

    // Capa 2: Brisa en el velamen
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 620;
    this.windFilter.Q.value = 1.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.04;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    windSrc.start();
  }

  toggle(force) {
    if (!this.ctx) this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.enabled = typeof force === 'boolean' ? force : !this.enabled;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.52 : 0, now, 0.08);
    if (this.enabled) this.playBell();
    return this.enabled;
  }

  /** Modula el murmullo del mar y el viento según la velocidad del barco (0..1) */
  updateSailing(speedNorm, sailRatio) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1.4, speedNorm));
    this.seaFilter.frequency.setTargetAtTime(240 + s * 620, now, 0.12);
    this.seaGain.gain.setTargetAtTime(0.06 + s * 0.16, now, 0.12);
    this.windFilter.frequency.setTargetAtTime(480 + sailRatio * 420 + s * 260, now, 0.15);
    this.windGain.gain.setTargetAtTime(0.03 + sailRatio * 0.07, now, 0.15);
  }

  playBell() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [587.33, 1174.66, 1760].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      const amp = i === 0 ? 0.16 : 0.05 / i;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (i === 0 ? 1.4 : 0.6));
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.5);
    });
  }

  playLighthouse() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [392.00, 493.88, 587.33, 783.99].forEach((f, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.1);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }

  playBottle() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((f, i) => {
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  playCoin() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    [987.77, 1318.51].forEach((f, i) => {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  playWhale() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 1.4);
    osc.frequency.exponentialRampToValueAtTime(128, now + 2.4);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13, now + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 2.6);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 2.7);
  }
}
