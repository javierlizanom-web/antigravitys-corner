// audio.js — Sintetizador procedural para Órbita Cero (Web Audio API, sin archivos externos)
window.OrbitaAudio = (() => {
  let ac = null;
  let enabled = true;
  let thrusterGain = null;
  let thrusterFilter = null;
  let initialized = false;

  function ensure() {
    if (!enabled) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
    }
    if (ac.state === 'suspended') ac.resume();
    if (!initialized && ac) {
      initialized = true;
      // Motor de propulsor continuo (ruido rosa filtrado controlado por ganancia)
      const len = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.05;
        b1 = 0.985 * b1 + w * 0.08;
        b2 = 0.950 * b2 + w * 0.12;
        data[i] = (b0 + b1 + b2) * 0.35;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      thrusterFilter = ac.createBiquadFilter();
      thrusterFilter.type = 'bandpass';
      thrusterFilter.frequency.value = 340;
      thrusterFilter.Q.value = 1.2;

      thrusterGain = ac.createGain();
      thrusterGain.gain.value = 0.0001;

      src.connect(thrusterFilter);
      thrusterFilter.connect(thrusterGain);
      thrusterGain.connect(ac.destination);
      src.start();
    }
    return ac;
  }

  function setThrust(amount) {
    if (!ac || !thrusterGain || !enabled) return;
    const now = ac.currentTime;
    const target = Math.max(0.0001, Math.min(0.18, amount * 0.16));
    thrusterGain.gain.setTargetAtTime(target, now, 0.04);
    thrusterFilter.frequency.setTargetAtTime(260 + amount * 360, now, 0.05);
  }

  function playTone(freq, duration = 0.35, type = 'sine', volume = 0.08, delay = 0) {
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playBeacon(index = 0) {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    const base = notes[index % notes.length];
    playTone(base, 0.45, 'sine', 0.09, 0);
    playTone(base * 1.5, 0.55, 'triangle', 0.045, 0.07);
  }

  function playLandSuccess() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      playTone(f, 0.85, 'sine', 0.08, i * 0.1);
    });
  }

  function playCrash() {
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (!enabled && thrusterGain && ac) {
      thrusterGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.03);
    }
  }

  return {
    ensure,
    setThrust,
    playBeacon,
    playLandSuccess,
    playCrash,
    setEnabled,
    isEnabled: () => enabled,
  };
})();
