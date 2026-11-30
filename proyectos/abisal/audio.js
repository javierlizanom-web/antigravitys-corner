// Motor de audio submarino procedural (Web Audio API · 0 archivos externos)
window.AbisalAudio = (() => {
  let ctx = null;
  let master = null;
  let ambientGain = null;
  let ambientFilter = null;
  let thrusterGain = null;
  let thrusterOsc = null;
  let enabled = true;
  let initialized = false;

  function init() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    initialized = true;

    master = ctx.createGain();
    master.gain.value = enabled ? 0.8 : 0.0;
    master.connect(ctx.destination);

    // 1. Hidrófono ambiental (ruido marrón filtrado)
    const bufSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 2.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    ambientFilter = ctx.createBiquadFilter();
    ambientFilter.type = 'lowpass';
    ambientFilter.frequency.value = 260;

    ambientGain = ctx.createGain();
    ambientGain.gain.value = 0.14;

    noise.connect(ambientFilter);
    ambientFilter.connect(ambientGain);
    ambientGain.connect(master);
    noise.start();

    // 2. Zumbido suave de propulsores
    thrusterOsc = ctx.createOscillator();
    thrusterOsc.type = 'triangle';
    thrusterOsc.frequency.value = 64;

    const thrusterFilter = ctx.createBiquadFilter();
    thrusterFilter.type = 'lowpass';
    thrusterFilter.frequency.value = 180;

    thrusterGain = ctx.createGain();
    thrusterGain.gain.value = 0.0001;

    thrusterOsc.connect(thrusterFilter);
    thrusterFilter.connect(thrusterGain);
    thrusterGain.connect(master);
    thrusterOsc.start();
  }

  function setEnabled(on) {
    enabled = on;
    if (master && ctx) {
      master.gain.setTargetAtTime(enabled ? 0.8 : 0.0, ctx.currentTime, 0.08);
    }
  }

  function isEnabled() {
    return enabled;
  }

  function updateContinuous(depthRatio, thrustAmount) {
    if (!ctx || !initialized) return;
    const now = ctx.currentTime;
    // A mayor profundidad, sonido más grave y profundo
    const cutoff = 320 - depthRatio * 190;
    ambientFilter.frequency.setTargetAtTime(Math.max(95, cutoff), now, 0.2);
    ambientGain.gain.setTargetAtTime(0.11 + depthRatio * 0.09, now, 0.2);

    const tGain = Math.min(0.085, thrustAmount * 0.085);
    thrusterGain.gain.setTargetAtTime(tGain, now, 0.08);
    thrusterOsc.frequency.setTargetAtTime(58 + thrustAmount * 36, now, 0.08);
  }

  function playSonar() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    // Ping principal + 2 ecos de caverna
    [0, 0.42, 0.92].forEach((delay, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1280 - idx * 45, now + delay);
      osc.frequency.exponentialRampToValueAtTime(1180 - idx * 50, now + delay + 0.55);

      const peak = [0.22, 0.08, 0.03][idx];
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(peak, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.75);

      osc.connect(gain);
      gain.connect(master);
      osc.start(now + delay);
      osc.stop(now + delay + 0.8);
    });
  }

  function playFlare() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(170, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function playCollect() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = now + i * 0.06;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  function playDiscovery() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = now + i * 0.09;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  function playCreak() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(62, now + 0.26);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 180;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  function playMonolithChord() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    [130.81, 196.0, 261.63, 329.63, 392.0].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 2.9);
    });
  }

  function playRadio() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = now + i * 0.09;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  function playLeviathanSong() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 2.4);
    osc.frequency.exponentialRampToValueAtTime(92, now + 3.6);

    osc2.frequency.setValueAtTime(177, now);
    osc2.frequency.exponentialRampToValueAtTime(114, now + 2.4);

    filter.type = 'lowpass';
    filter.frequency.value = 340;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 3.9);
    osc2.stop(now + 3.9);
  }

  return {
    init,
    setEnabled,
    isEnabled,
    updateContinuous,
    playSonar,
    playFlare,
    playCollect,
    playDiscovery,
    playCreak,
    playMonolithChord,
    playRadio,
    playLeviathanSong
  };
})();
