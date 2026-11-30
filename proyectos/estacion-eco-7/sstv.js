// ESTACIÓN ECO-7 — Decodificador Visual SSTV (Slow-Scan Television)
// Genera 3 imágenes científicas/misteriosas en fósforo verde-ámbar escaneadas línea a línea.

const SSTV_IMAGES = {
  'sstv-origin': {
    id: 'sstv-origin',
    title: 'SSTV-01 · DIAGRAMA DE ORIGEN',
    subtitle: '1420.92 MHz · 17 NOV 1978',
    caption: 'Un diagrama orbital con un planeta anillado y un vector apuntando hacia el Sol. En la esquina inferior aparece nuestra propia designación: ECO-7.'
  },
  'sstv-orbiter': {
    id: 'sstv-orbiter',
    title: 'SSTV-02 · SILUETA EN ÓRBITA',
    subtitle: '1420.96 MHz · 18 NOV 1978',
    caption: 'Estructura octaédrica regular suspendida sobre una luna helada. La escala sugiere menos de 40 metros de diámetro.'
  },
  'sstv-atacama': {
    id: 'sstv-atacama',
    title: 'SSTV-03 · ESPEJO DE ATACAMA',
    subtitle: '1421.02 MHz · 19 NOV 1978',
    caption: 'El perfil exacto de la cordillera y nuestra antena parabólica de 32m, reconstruido por eco de radar desde el espacio profundo.'
  }
};

/**
 * Dibuja la imagen fuente limpia en un canvas offscreen (240x180)
 * para luego escanearla línea a línea con ruido de radio sobre el CRT.
 */
function renderSourceImage(imageId) {
  const w = 240;
  const h = 180;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Fondo CRT profundo
  ctx.fillStyle = '#06110b';
  ctx.fillRect(0, 0, w, h);

  // Retícula telemétrica común
  ctx.strokeStyle = 'rgba(82, 255, 154, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 20; x < w; x += 20) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 20; y < h; y += 20) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Marco de transmisión
  ctx.strokeStyle = '#52ff9a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  if (imageId === 'sstv-origin') {
    // Estrellas de fondo
    for (let i = 0; i < 36; i++) {
      const sx = 16 + ((i * 67) % (w - 32));
      const sy = 16 + ((i * 43) % (h - 32));
      ctx.fillStyle = i % 5 === 0 ? '#ffb84d' : 'rgba(160, 255, 200, 0.6)';
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Planeta anillado (Saturno) a la izquierda
    ctx.save();
    ctx.translate(74, 86);
    ctx.strokeStyle = '#ffb84d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 11, -0.32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0b2215';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#52ff9a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Vector punteado hacia el Sol a la derecha
    ctx.strokeStyle = '#ffb84d';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(96, 86);
    ctx.quadraticCurveTo(145, 58, 184, 92);
    ctx.stroke();
    ctx.setLineDash([]);

    // Sol / Sistema interior
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.arc(188, 94, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 184, 77, 0.55)';
    ctx.beginPath();
    ctx.arc(188, 94, 22, 0, Math.PI * 2);
    ctx.stroke();

    // Etiqueta estilo Voyager
    ctx.fillStyle = '#52ff9a';
    ctx.font = 'bold 11px "SF Mono", monospace';
    ctx.fillText('HI 1420.405', 18, 26);
    ctx.fillStyle = '#ffb84d';
    ctx.fillText('2 · 3 · 5 · 7 · 11', 18, 162);
    ctx.fillText('-> ECO-7', 162, 162);
  } else if (imageId === 'sstv-orbiter') {
    // Horizonte de luna helada abajo
    ctx.fillStyle = '#0f281b';
    ctx.beginPath();
    ctx.arc(120, 260, 130, Math.PI * 1.15, Math.PI * 1.85);
    ctx.fill();
    ctx.strokeStyle = '#52ff9a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ondas concéntricas emanando de la sonda
    for (let r = 24; r <= 68; r += 14) {
      ctx.strokeStyle = `rgba(255, 184, 77, ${0.65 - r / 110})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(120, 74, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Silueta octaédrica geométrica en el centro
    ctx.save();
    ctx.translate(120, 74);
    ctx.fillStyle = '#081a10';
    ctx.strokeStyle = '#ffb84d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(24, 0);
    ctx.lineTo(0, 30);
    ctx.lineTo(-24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Aristas interiores
    ctx.strokeStyle = '#52ff9a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(0, 30);
    ctx.moveTo(-24, 0); ctx.lineTo(24, 0);
    ctx.stroke();

    // Núcleo brillante
    ctx.fillStyle = '#ffe5a3';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#52ff9a';
    ctx.font = 'bold 10px "SF Mono", monospace';
    ctx.fillText('OBJ: OCTA-01 · ALT 420 KM', 16, 25);
    ctx.fillStyle = '#ffb84d';
    ctx.fillText('ESCUCHANDO', 16, 162);
  } else if (imageId === 'sstv-atacama') {
    // Silueta de la cordillera de los Andes
    ctx.fillStyle = '#0c2015';
    ctx.beginPath();
    ctx.moveTo(10, 146);
    ctx.lineTo(42, 114);
    ctx.lineTo(74, 128);
    ctx.lineTo(116, 98);
    ctx.lineTo(160, 122);
    ctx.lineTo(196, 102);
    ctx.lineTo(230, 134);
    ctx.lineTo(230, 170);
    ctx.lineTo(10, 170);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#52ff9a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Antena parabólica de 32m sobre la meseta
    ctx.strokeStyle = '#ffb84d';
    ctx.lineWidth = 2.2;
    // Torre
    ctx.beginPath();
    ctx.moveTo(112, 134); ctx.lineTo(120, 110); ctx.lineTo(128, 134);
    ctx.stroke();
    // Plato parabólico inclinado hacia el cielo
    ctx.beginPath();
    ctx.arc(120, 96, 22, 0.25 * Math.PI, 1.05 * Math.PI);
    ctx.stroke();
    // Haz ascendente hacia las estrellas
    ctx.strokeStyle = 'rgba(255, 184, 77, 0.55)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(126, 86); ctx.lineTo(162, 24);
    ctx.moveTo(118, 92); ctx.lineTo(140, 24);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffb84d';
    ctx.font = 'bold 10px "SF Mono", monospace';
    ctx.fillText('LAT -23.02 · LON -67.75', 16, 25);
    ctx.fillStyle = '#52ff9a';
    ctx.fillText('OS HEMOS VISTO · RESPONDE', 16, 162);
  }

  return c;
}

class SSTVDecoder {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.currentId = null;
    this.sourceCanvas = null;
    this.scanRow = 0;
    this.scanning = false;
    this.noiseAmount = 0.08;
    this.onFinish = null;
    this.drawIdle();
  }

  drawIdle() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#06110b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(82, 255, 154, 0.14)';
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#62a87e';
    ctx.font = '11px "SF Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SIN IMAGEN SSTV CARGADA', w / 2, h / 2 - 8);
    ctx.fillStyle = '#47785b';
    ctx.font = '10px "SF Mono", monospace';
    ctx.fillText('Graba una portadora SSTV (Noches 4–6) para iniciar barrido lento', w / 2, h / 2 + 12);
    ctx.textAlign = 'left';
  }

  startDecode(imageId, snr = 0.92, onFinish = null) {
    if (!SSTV_IMAGES[imageId]) return;
    this.currentId = imageId;
    this.sourceCanvas = renderSourceImage(imageId);
    this.scanRow = 0;
    this.scanning = true;
    this.noiseAmount = Math.max(0.03, (1 - snr) * 0.45);
    this.onFinish = onFinish;

    const ctx = this.ctx;
    ctx.fillStyle = '#06110b';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Avanza el barrido lento SSTV (aprox. 3.5 segundos para una imagen completa).
   */
  step(dt) {
    if (!this.scanning || !this.sourceCanvas) return false;
    const srcW = this.sourceCanvas.width;
    const srcH = this.sourceCanvas.height;
    const dstW = this.canvas.width;
    const dstH = this.canvas.height;
    const rowsPerSec = 52;
    const nextRow = Math.min(srcH, this.scanRow + dt * rowsPerSec);

    const rStart = Math.floor(this.scanRow);
    const rEnd = Math.floor(nextRow);

    if (rEnd > rStart) {
      const sy = rStart;
      const sh = rEnd - rStart;
      const dy = (rStart / srcH) * dstH;
      const dh = (sh / srcH) * dstH;

      // Dibuja la franja escaneada desde la imagen fuente
      this.ctx.drawImage(this.sourceCanvas, 0, sy, srcW, sh, 0, dy, dstW, dh);

      // Añade ligeras motas de estática analógica sobre la línea recién escaneada
      const dots = Math.floor(dstW * this.noiseAmount * 0.5);
      for (let i = 0; i < dots; i++) {
        const nx = Math.random() * dstW;
        const ny = dy + Math.random() * dh;
        this.ctx.fillStyle = Math.random() > 0.5 ? 'rgba(82,255,154,0.45)' : 'rgba(6,17,11,0.65)';
        this.ctx.fillRect(nx, ny, 2, 1.5);
      }
    }

    // Haz luminoso de barrido horizontal
    const beamY = (nextRow / srcH) * dstH;
    if (nextRow < srcH) {
      this.ctx.fillStyle = 'rgba(255, 212, 130, 0.75)';
      this.ctx.fillRect(0, beamY, dstW, 2);
    }

    this.scanRow = nextRow;
    if (this.scanRow >= srcH) {
      this.scanning = false;
      // Redibuja limpio el último frame sin la barra del haz
      this.ctx.drawImage(this.sourceCanvas, 0, 0, srcW, srcH, 0, 0, dstW, dstH);
      if (this.onFinish) this.onFinish(this.currentId);
    }
    return this.scanning;
  }

  exportPNG() {
    if (!this.currentId) return;
    const link = document.createElement('a');
    link.download = `eco7-${this.currentId}.png`;
    link.href = this.canvas.toDataURL('image/png');
    link.click();
  }
}
