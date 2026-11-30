// TÚNEL DE VIENTO — Controlador, renderizado de mapas de color y dibujo interactivo

const canvas = document.getElementById('tunnel-canvas');
const ctx = canvas.getContext('2d');

const elTelSpeed = document.getElementById('tel-speed');
const elTelTurb = document.getElementById('tel-turb');
const elViewCaption = document.getElementById('view-caption');
const elAoaSlider = document.getElementById('aoa-slider');
const elAoaVal = document.getElementById('aoa-val');
const elWindSlider = document.getElementById('wind-slider');
const elWindVal = document.getElementById('wind-val');
const elBandsSlider = document.getElementById('bands-slider');
const elBandsVal = document.getElementById('bands-val');
const elBrushSlider = document.getElementById('brush-slider');
const elBrushVal = document.getElementById('brush-val');

const fluid = new WindTunnelFluid(140, 72);

// Canvas offscreen de resolución nativa del fluido para escalado suave
const offCanvas = document.createElement('canvas');
offCanvas.width = fluid.nx;
offCanvas.height = fluid.ny;
const offCtx = offCanvas.getContext('2d');
const imgData = offCtx.createImageData(fluid.nx, fluid.ny);

const state = {
  viewMode: 'smoke', // 'smoke' | 'vorticity' | 'speed'
  preset: 'airfoil',
  aoa: 8,
  brushRadius: 3.5,
  paused: false,
  drawing: false,
  erasing: false
};

const VIEW_CAPTIONS = {
  smoke: 'Modo: Líneas de Humo (Flujo laminar y estela)',
  vorticity: 'Modo: Vorticidad (Azul = horario · Naranja = antihorario)',
  speed: 'Modo: Mapa Térmico de Velocidad (Efecto Venturi)'
};

function renderFluid() {
  const data = imgData.data;
  const nx = fluid.nx;
  const ny = fluid.ny;
  const u = fluid.u;
  const v = fluid.v;
  const dye = fluid.dye;
  const solid = fluid.solid;

  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const i = y * nx + x;
      const p = i * 4;

      if (solid[i]) {
        // Obstáculo sólido metálico gris-pizarra con borde luminoso
        const isEdge = (x > 0 && !solid[i - 1]) || (x < nx - 1 && !solid[i + 1]) ||
                       (y > 0 && !solid[i - nx]) || (y < ny - 1 && !solid[i + nx]);
        data[p]     = isEdge ? 195 : 74;
        data[p + 1] = isEdge ? 212 : 86;
        data[p + 2] = isEdge ? 228 : 102;
        data[p + 3] = 255;
        continue;
      }

      if (state.viewMode === 'smoke') {
        const d = Math.max(0, Math.min(1, dye[i]));
        const spd = Math.min(1, Math.hypot(u[i], v[i]) / 2.6);
        data[p]     = Math.floor(14 + d * 195 + spd * 24);
        data[p + 1] = Math.floor(20 + d * 222 + spd * 18);
        data[p + 2] = Math.floor(28 + d * 225);
        data[p + 3] = 255;
      } else if (state.viewMode === 'vorticity') {
        let curl = 0;
        if (x > 0 && x < nx - 1 && y > 0 && y < ny - 1) {
          curl = (v[i + 1] - v[i - 1]) - (u[i + nx] - u[i - nx]);
        }
        const mag = Math.min(1, Math.abs(curl) * 1.45);
        if (curl >= 0) {
          // Naranja cálido
          data[p]     = Math.floor(18 + mag * 237);
          data[p + 1] = Math.floor(22 + mag * 125);
          data[p + 2] = Math.floor(30 + mag * 32);
        } else {
          // Azul cobalto / cian
          data[p]     = Math.floor(18 + mag * 40);
          data[p + 1] = Math.floor(22 + mag * 185);
          data[p + 2] = Math.floor(30 + mag * 225);
        }
        data[p + 3] = 255;
      } else {
        // Mapa térmico de velocidad
        const s = Math.min(1, Math.hypot(u[i], v[i]) / 2.5);
        let r, g, b;
        if (s < 0.45) {
          const k = s / 0.45;
          r = 16 + k * 25;
          g = 24 + k * 140;
          b = 42 + k * 175;
        } else if (s < 0.78) {
          const k = (s - 0.45) / 0.33;
          r = 41 + k * 205;
          g = 164 + k * 66;
          b = 217 - k * 155;
        } else {
          const k = (s - 0.78) / 0.22;
          r = 246 + k * 9;
          g = 230 - k * 110;
          b = 62 - k * 30;
        }
        data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
      }
    }
  }

  offCtx.putImageData(imgData, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(offCanvas, 0, 0, canvas.width, canvas.height);
}

// Dibujo de obstáculos con ratón
function paintFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const gx = ((e.clientX - rect.left) / rect.width) * fluid.nx;
  const gy = ((e.clientY - rect.top) / rect.height) * fluid.ny;
  fluid.paintObstacle(gx, gy, state.brushRadius, state.erasing);
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  state.drawing = true;
  state.erasing = e.button === 2;
  canvas.setPointerCapture(e.pointerId);
  paintFromEvent(e);
});
canvas.addEventListener('pointermove', e => {
  if (state.drawing) paintFromEvent(e);
});
canvas.addEventListener('pointerup', () => { state.drawing = false; });

// Controles
document.querySelectorAll('#preset-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.preset = btn.dataset.preset;
    document.querySelectorAll('#preset-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
    if (state.preset === 'empty') {
      fluid.clearObstacles();
      fluid.clearFluid();
    } else {
      fluid.loadPreset(state.preset, state.aoa);
    }
  });
});

document.querySelectorAll('#view-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.viewMode = btn.dataset.view;
    document.querySelectorAll('#view-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
    elViewCaption.textContent = VIEW_CAPTIONS[state.viewMode];
  });
});

elAoaSlider.addEventListener('input', () => {
  state.aoa = Number(elAoaSlider.value);
  elAoaVal.textContent = `${state.aoa >= 0 ? '+' : ''}${state.aoa}°`;
  if (state.preset === 'airfoil') {
    fluid.loadPreset('airfoil', state.aoa);
  }
});

elWindSlider.addEventListener('input', () => {
  fluid.windSpeed = Number(elWindSlider.value) / 100;
  elWindVal.textContent = fluid.windSpeed.toFixed(2);
});

elBandsSlider.addEventListener('input', () => {
  fluid.smokeBands = Number(elBandsSlider.value);
  elBandsVal.textContent = String(fluid.smokeBands);
});

elBrushSlider.addEventListener('input', () => {
  state.brushRadius = Number(elBrushSlider.value) / 10;
  elBrushVal.textContent = state.brushRadius.toFixed(1);
});

document.getElementById('btn-clear-obs').addEventListener('click', () => {
  fluid.clearObstacles();
});

document.getElementById('btn-pause').addEventListener('click', e => {
  state.paused = !state.paused;
  e.target.textContent = state.paused ? '▶ REANUDAR' : '⏸ PAUSA';
});

document.getElementById('btn-export').addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `tunel-viento-${state.preset}-${state.viewMode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});

// Arranque con perfil alar NACA
fluid.loadPreset('airfoil', state.aoa);

let frameCount = 0;
function loop() {
  if (!state.paused) {
    fluid.step(0.22);
    fluid.step(0.22);
  }
  renderFluid();

  frameCount++;
  if (frameCount % 12 === 0) {
    const tel = fluid.getTelemetry();
    elTelSpeed.textContent = `${(tel.maxSpeed * 12).toFixed(1)} m/s`;
    elTelTurb.textContent = tel.turbulence.toFixed(3);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
