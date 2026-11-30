// ESTACIÓN ECO-7 — Motor de Audio Procedural (Web Audio API)
// Sintetiza estática de radio, filtro pasabanda, silbido heterodino,
// tonos CW/Morse, púlsares, FSK, motor de antena e impresora térmica.

class RadioAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.noiseGain = null;
    this.noiseFilter = null;
    this.signalOsc1 = null;
    this.signalOsc2 = null;
    this.signalGain = null;
    this.motorOsc = null;
    this.motorGain = null;
    this.volume = 0.45;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.ctx.destination);

    // 1. Generador de ruido blanco/rosa en bucle para estática de radio
    const bufferSize = this.ctx.sampleRate * 3;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Mezcla suave hacia ruido rosa cálido de receptor analógico
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.16) * 0.55;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    this.noiseFilter = this.ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 1100;
    this.noiseFilter.Q.value = 1.2;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.22;

    noiseSrc.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.masterGain);
    noiseSrc.start();

    // 2. Osciladores de señal recibida (portadora + armónico)
    this.signalOsc1 = this.ctx.createOscillator();
    this.signalOsc1.type = 'sine';
    this.signalOsc1.frequency.value = 680;

    this.signalOsc2 = this.ctx.createOscillator();
    this.signalOsc2.type = 'triangle';
    this.signalOsc2.frequency.value = 1020;

    const osc2SubGain = this.ctx.createGain();
    osc2SubGain.gain.value = 0.22;

    this.signalGain = this.ctx.createGain();
    this.signalGain.gain.value = 0;

    const sigFilter = this.ctx.createBiquadFilter();
    sigFilter.type = 'bandpass';
    sigFilter.frequency.value = 900;
    sigFilter.Q.value = 0.8;

    this.signalOsc1.connect(sigFilter);
    this.signalOsc2.connect(osc2SubGain);
    osc2SubGain.connect(sigFilter);
    sigFilter.connect(this.signalGain);
    this.signalGain.connect(this.masterGain);

    this.signalOsc1.start();
    this.signalOsc2.start();

    // 3. Zumbido grave del motor de la parábola al girar
    this.motorOsc = this.ctx.createOscillator();
    this.motorOsc.type = 'sawtooth';
    this.motorOsc.frequency.value = 68;

    const motorFilter = this.ctx.createBiquadFilter();
    motorFilter.type = 'lowpass';
    motorFilter.frequency.value = 150;

    this.motorGain = this.ctx.createGain();
    this.motorGain.gain.value = 0;

    this.motorOsc.connect(motorFilter);
    motorFilter.connect(this.motorGain);
    this.motorGain.connect(this.masterGain);
    this.motorOsc.start();
  }

  toggle(forceState) {
    if (!this.ctx) this.init();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = typeof forceState === 'boolean' ? forceState : !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, now, 0.06);
    if (this.enabled) this.playSwitch(true);
    return this.enabled;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  /**
   * Actualiza los parámetros de audio en cada frame según la recepción actual.
   */
  update(reception, bwKey, isSlewing, timeSec) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Filtro de estática según ancho de banda seleccionado
    const qMap = { wide: 0.7, medium: 2.1, narrow: 5.5 };
    const fMap = { wide: 1250, medium: 950, narrow: 740 };
    this.noiseFilter.Q.setTargetAtTime(qMap[bwKey] || 2.1, now, 0.08);
    this.noiseFilter.frequency.setTargetAtTime(fMap[bwKey] || 950, now, 0.08);

    // Nivel de estática (baja ligeramente cuando hay una señal fuerte bloqueada)
    const best = reception.strongest;
    const bestSnr = best ? best.snr : 0;
    const targetNoise = Math.max(0.05, reception.noiseLevel * (1 - bestSnr * 0.55) * 0.55);
    this.noiseGain.gain.setTargetAtTime(targetNoise, now, 0.05);

    // Señal recibida + silbido heterodino
    if (best && best.snr > 0.08) {
      const sig = best.signal;
      const absDelta = Math.abs(best.freqDelta);
      // Desplazamiento de tono heterodino realista al acercarse a la frecuencia exacta
      const hetOffset = Math.min(1400, absDelta * 650);
      let baseFreq = 680;
      let secondFreq = 1020;

      if (sig.type === 'pulsar') {
        baseFreq = 165 + hetOffset * 0.35;
        secondFreq = 330 + hetOffset * 0.5;
      } else if (sig.type === 'morse') {
        baseFreq = 700 + hetOffset;
        secondFreq = baseFreq * 1.5;
      } else if (sig.type === 'primes') {
        baseFreq = 528 + hetOffset;
        secondFreq = baseFreq * 1.498;
      } else if (sig.type === 'fsk') {
        const shift = best.envelope > 0.8 ? 190 : 0;
        baseFreq = 780 + shift + hetOffset;
        secondFreq = baseFreq * 1.25;
      } else if (sig.type === 'harmonic') {
        baseFreq = 440 + Math.sin(timeSec * 1.9) * 28 + hetOffset;
        secondFreq = baseFreq * 1.25;
      } else if (sig.type === 'sstv') {
        // Modulación de frecuencia típica de SSTV (1200 Hz sync + 1500–2300 Hz luminancia)
        const linePhase = (timeSec * 7.5) % 1;
        baseFreq = (linePhase < 0.12 ? 1200 : 1500 + 680 * (0.5 + 0.5 * Math.sin(timeSec * 23 + Math.cos(timeSec * 5)))) + hetOffset * 0.6;
        secondFreq = baseFreq * 0.5;
      }

      this.signalOsc1.frequency.setTargetAtTime(baseFreq, now, 0.02);
      this.signalOsc2.frequency.setTargetAtTime(secondFreq, now, 0.02);

      const amp = Math.pow(best.snr, 1.35) * best.envelope * 0.36;
      this.signalGain.gain.setTargetAtTime(amp, now, 0.015);
    } else {
      this.signalGain.gain.setTargetAtTime(0, now, 0.04);
    }

    // Motor de la parábola
    this.motorGain.gain.setTargetAtTime(isSlewing ? 0.08 : 0, now, 0.06);
  }

  playTick() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.018);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.025);
  }

  playSwitch(on = true) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 420 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 840 : 140, now + 0.03);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playLockChime() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.16, now + i * 0.08 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.3);
    });
  }

  playPrinterBurst() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 8; i++) {
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190 + (i % 3) * 45, t);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.03);
    }
  }

  /**
   * Reproduce un breve barrido acústico SSTV durante la decodificación visual.
   */
  playSstvChirp() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.linearRampToValueAtTime(2100, now + 0.07);
    osc.frequency.linearRampToValueAtTime(1500, now + 0.14);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /**
   * Reproduce una muestra de cinta magnética (normal o invertida).
   */
  playTapeSnippet(reversed = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const freqs = reversed
      ? [740, 620, 740, 520, 680, 780]
      : [520, 680, 520, 740, 620, 480];
    freqs.forEach((f, i) => {
      const t = now + i * 0.18;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = reversed ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      if (reversed) {
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(0.13, t + 0.13);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      } else {
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      }
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  /**
   * Pulso potente de transmisión de 50 kW para la decisión final (Noche 7).
   */
  playTransmitBurst(mode) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const seq = mode === 'bridge'
      ? [440, 554.37, 659.25, 880]
      : mode === 'neutral'
        ? [520, 520]
        : [220];
    seq.forEach((f, i) => {
      const t = now + i * 0.22;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }
}
