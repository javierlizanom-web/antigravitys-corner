// ESTACIÓN ECO-7 — Renderizadores CRT (Osciloscopio, Espectrograma Cascada y Radar Celeste)

class CRTRenderer {
  constructor(scopeCanvas, waterfallCanvas, radarCanvas) {
    this.scopeCanvas = scopeCanvas;
    this.scopeCtx = scopeCanvas.getContext('2d');

    this.wfCanvas = waterfallCanvas;
    this.wfCtx = waterfallCanvas.getContext('2d');

    this.radarCanvas = radarCanvas;
    this.radarCtx = radarCanvas.getContext('2d');

    // Buffer auxiliar para desplazar la cascada sin artefactos
    this.wfBuffer = document.createElement('canvas');
    this.wfBuffer.width = waterfallCanvas.width;
    this.wfBuffer.height = waterfallCanvas.height;
    this.wfBufCtx = this.wfBuffer.getContext('2d');

    this.clearWaterfall();
    this.sweepAngle = 0;
  }

  clearWaterfall() {
    const w = this.wfCanvas.width;
    const h = this.wfCanvas.height;
    this.wfCtx.fillStyle = '#07110b';
    this.wfCtx.fillRect(0, 0, w, h);
    this.wfBufCtx.fillStyle = '#07110b';
    this.wfBufCtx.fillRect(0, 0, w, h);
  }

  /**
   * Dibuja el osciloscopio de fósforo verde en tiempo real.
   */
  drawScope(reception, timeSec, powerOn) {
    const ctx = this.scopeCtx;
    const w = this.scopeCanvas.width;
    const h = this.scopeCanvas.height;

    // Persistencia de fósforo (ligero rastro)
    ctx.fillStyle = 'rgba(6, 16, 10, 0.36)';
    ctx.fillRect(0, 0, w, h);

    // Retícula CRT
    ctx.strokeStyle = 'rgba(72, 255, 155, 0.10)';
    ctx.lineWidth = 1;
    const cols = 10, rows = 4;
    for (let i = 1; i < cols; i++) {
      const x = (w / cols) * i;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let j = 1; j < rows; j++) {
      const y = (h / rows) * j;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    // Eje central más marcado
    ctx.strokeStyle = 'rgba(72, 255, 155, 0.22)';
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    if (!powerOn) return;

    const best = reception.strongest;
    const snr = best ? best.snr : 0;
    const env = best ? best.envelope : 0;
    const noiseAmp = (0.12 + reception.noiseLevel * 0.65) * (1 - snr * 0.55) * (h * 0.34);
    const sigAmp = snr * env * (h * 0.38);

    const freqCycles = best
      ? (best.signal.type === 'pulsar' ? 2.5 : best.signal.type === 'fsk' ? (env > 0.8 ? 14 : 9) : 8 + Math.min(12, Math.abs(best.freqDelta) * 8))
      : 6;

    // Color pasa de verde fósforo a ámbar brillante cuando hay bloqueo fuerte
    const isLocked = snr >= 0.72;
    const strokeColor = isLocked ? '#ffb84d' : '#52ff9a';
    const glowColor = isLocked ? 'rgba(255, 184, 77, 0.65)' : 'rgba(82, 255, 154, 0.55)';

    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = isLocked ? 12 : 7;
    ctx.lineWidth = isLocked ? 2.2 : 1.7;
    ctx.beginPath();

    const samples = 220;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const x = t * w;
      const noise = (Math.random() * 2 - 1) * noiseAmp;
      let wave = 0;

      if (best && snr > 0.05) {
        const phase = t * Math.PI * 2 * freqCycles - timeSec * 14;
        if (best.signal.type === 'pulsar') {
          wave = Math.sin(phase) * Math.exp(-Math.pow((t - 0.5) * 4.5, 2)) * sigAmp * 1.4;
        } else if (best.signal.type === 'harmonic') {
          wave = (Math.sin(phase) * 0.65 + Math.sin(phase * 1.5 + timeSec * 3) * 0.35) * sigAmp;
        } else {
          wave = Math.sin(phase) * sigAmp;
        }
      }

      const y = h / 2 + wave + noise;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Dibuja el espectrograma en cascada (frecuencia vs tiempo).
   * Ventana visible: ±6 MHz alrededor de tunedFreq.
   */
  drawWaterfall(reception, tunedFreq, bwKey, powerOn) {
    const ctx = this.wfCtx;
    const bCtx = this.wfBufCtx;
    const w = this.wfCanvas.width;
    const h = this.wfCanvas.height;

    if (!powerOn) {
      ctx.fillStyle = '#07110b';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    // Desplaza el buffer 2 px hacia abajo
    bCtx.drawImage(this.wfBuffer, 0, 2);

    // Genera la nueva línea superior (2 px de alto)
    const spanMhz = 12.0; // ±6 MHz
    const rowImg = bCtx.createImageData(w, 2);
    const data = rowImg.data;
    const baseNoise = reception.noiseLevel * 0.6;

    for (let x = 0; x < w; x++) {
      const norm = (x / (w - 1)) - 0.5; // -0.5 .. +0.5
      const f = tunedFreq + norm * spanMhz;

      // Ruido de fondo granular
      let energy = (Math.random() * 0.45 + 0.15) * baseNoise;

      // Suma la contribución de cada señal de la noche según puntería de la antena
      for (const item of reception.items) {
        // Incluso con la antena algo desviada se intuye un trazo tenue en cascada
        const visibleGain = Math.max(item.dishGain, item.dishGain * 0.5 + 0.12);
        const df = f - item.signal.freq;
        const sigma = Math.max(0.11, item.signal.bandwidth * 0.36);
        const spectral = Math.exp(-0.5 * (df / sigma) ** 2);
        energy += spectral * item.signal.strength * visibleGain * (0.28 + 0.72 * item.envelope);
      }

      energy = Math.max(0, Math.min(1, energy));

      // Paleta de fósforo térmico: negro verdoso -> verde -> ámbar -> blanco cálido
      let r, g, b;
      if (energy < 0.35) {
        const k = energy / 0.35;
        r = Math.floor(6 + k * 14);
        g = Math.floor(17 + k * 90);
        b = Math.floor(11 + k * 42);
      } else if (energy < 0.72) {
        const k = (energy - 0.35) / 0.37;
        r = Math.floor(20 + k * 220);
        g = Math.floor(107 + k * 120);
        b = Math.floor(53 - k * 15);
      } else {
        const k = (energy - 0.72) / 0.28;
        r = Math.floor(240 + k * 15);
        g = Math.floor(227 + k * 25);
        b = Math.floor(38 + k * 190);
      }

      for (let row = 0; row < 2; row++) {
        const idx = (row * w + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }

    bCtx.putImageData(rowImg, 0, 0);

    // Copia buffer al canvas visible y superpone guías de sintonía
    ctx.drawImage(this.wfBuffer, 0, 0);

    // Banda pasante del filtro actual (ANCHO / MEDIO / ESTRECHO)
    const bw = BANDWIDTHS[bwKey] || BANDWIDTHS.medium;
    const bwPx = Math.max(8, (bw.mhz / spanMhz) * w);
    const cx = w / 2;

    ctx.fillStyle = 'rgba(255, 184, 77, 0.08)';
    ctx.fillRect(cx - bwPx / 2, 0, bwPx, h);

    ctx.strokeStyle = 'rgba(255, 184, 77, 0.45)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - bwPx / 2, 0); ctx.lineTo(cx - bwPx / 2, h);
    ctx.moveTo(cx + bwPx / 2, 0); ctx.lineTo(cx + bwPx / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Línea central exacta de sintonía
    ctx.strokeStyle = 'rgba(255, 210, 120, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
    ctx.stroke();

    // Etiquetas de escala de frecuencia en la parte inferior
    ctx.fillStyle = 'rgba(7, 17, 11, 0.72)';
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillStyle = '#92d8a8';
    ctx.font = '10px "SF Mono", "Menlo", monospace';
    ctx.textAlign = 'center';
    [-4, -2, 0, 2, 4].forEach(offset => {
      const px = cx + (offset / spanMhz) * w;
      const label = (tunedFreq + offset).toFixed(1);
      ctx.fillText(label, px, h - 5);
    });
  }

  /**
   * Dibuja el radar polar del radiotelescopio (Azimut 0-360°, Elevación 0-90°).
   */
  drawRadar(night, dishAz, dishEl, targetAz, targetEl, capturedIds, dt) {
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) * 0.43;

    this.sweepAngle = (this.sweepAngle + dt * 1.1) % (Math.PI * 2);

    ctx.fillStyle = '#07120c';
    ctx.fillRect(0, 0, w, h);

    // Anillos concéntricos de elevación (0°, 30°, 60°)
    ctx.strokeStyle = 'rgba(72, 255, 155, 0.16)';
    ctx.lineWidth = 1;
    [1, 0.667, 0.333].forEach(frac => {
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * frac, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Ejes cardinales
    for (let deg = 0; deg < 360; deg += 45) {
      const rad = (deg - 90) * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(rad) * maxR, cy + Math.sin(rad) * maxR);
      ctx.stroke();
    }

    // Etiquetas cardinales N/E/S/O
    ctx.fillStyle = 'rgba(154, 224, 178, 0.75)';
    ctx.font = 'bold 11px "SF Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy - maxR - 11);
    ctx.fillText('S', cx, cy + maxR + 11);
    ctx.fillText('E', cx + maxR + 11, cy);
    ctx.fillText('O', cx - maxR - 11, cy);

    // Haz rotatorio suave del radar de vigilancia
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.sweepAngle);
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, maxR);
    grad.addColorStop(0, 'rgba(72, 255, 155, 0.16)');
    grad.addColorStop(1, 'rgba(72, 255, 155, 0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR, -0.35, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const polarToXY = (az, el) => {
      const r = ((90 - Math.max(0, Math.min(90, el))) / 90) * maxR;
      const rad = (az - 90) * Math.PI / 180;
      return { x: cx + Math.cos(rad) * r, y: cy + Math.sin(rad) * r };
    };

    // Referencias estelares del catálogo
    ctx.fillStyle = 'rgba(154, 224, 178, 0.35)';
    ctx.font = '9px "SF Mono", monospace';
    for (const star of CATALOG_STARS) {
      const p = polarToXY(star.az, star.el);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(star.name, p.x, p.y - 8);
    }

    // Señales de la noche: ecos tenues si aún no se han capturado, fijos si ya están archivados
    for (const sig of night.signals) {
      const p = polarToXY(sig.az, sig.el);
      const isCaptured = capturedIds.has(sig.id);

      if (isCaptured) {
        ctx.fillStyle = '#52ff9a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(82, 255, 154, 0.5)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#c8ffe0';
        ctx.font = 'bold 9px "SF Mono", monospace';
        ctx.fillText(sig.catalogCode, p.x, p.y + 13);
      } else {
        // Eco electromagnético sutil que brilla al pasar el barrido
        const sigRad = ((sig.az - 90) * Math.PI / 180 + Math.PI * 2) % (Math.PI * 2);
        let diff = this.sweepAngle - sigRad;
        if (diff < 0) diff += Math.PI * 2;
        const fade = Math.max(0.14, 1 - diff / 3.4);
        ctx.fillStyle = sig.catalogCode === 'NO-CAT'
          ? `rgba(255, 178, 72, ${fade * 0.85})`
          : `rgba(82, 255, 154, ${fade * 0.72})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Objetivo seleccionado (cruz discontinua)
    const tPos = polarToXY(targetAz, targetEl);
    ctx.strokeStyle = 'rgba(255, 184, 77, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tPos.x - 6, tPos.y); ctx.lineTo(tPos.x + 6, tPos.y);
    ctx.moveTo(tPos.x, tPos.y - 6); ctx.lineTo(tPos.x, tPos.y + 6);
    ctx.stroke();

    // Posición real del haz de la antena parabólica
    const dPos = polarToXY(dishAz, dishEl);
    ctx.strokeStyle = '#ffb84d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(dPos.x, dPos.y, 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 184, 77, 0.14)';
    ctx.beginPath();
    ctx.arc(dPos.x, dPos.y, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffd58a';
    ctx.beginPath();
    ctx.arc(dPos.x, dPos.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
