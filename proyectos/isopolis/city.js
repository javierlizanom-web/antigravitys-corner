// ISÓPOLIS — Motor de renderizado isométrico, generador procedural y audio suave

const GRID_N = 11;
const TILE_W = 58;
const TILE_H = 29;
const FLOOR_H = 19;
const SAVE_KEY = 'isopolis-city-v1';

const PALETTES = {
  terracotta: { roof: '#c96442', roofDark: '#a24a2d', dome: '#d88255', accent: '#c96442' },
  aegean:     { roof: '#3d79b5', roofDark: '#2b598a', dome: '#5293d1', accent: '#3d79b5' },
  slate:      { roof: '#596b7a', roofDark: '#3f4e5c', dome: '#7a8f9e', accent: '#596b7a' }
};

const canvas = document.getElementById('iso-canvas');
const ctx = canvas.getContext('2d');
const elTimeSlider = document.getElementById('time-slider');
const elTimeLabel = document.getElementById('time-label');
const elCityName = document.getElementById('city-name');
const elCityStats = document.getElementById('city-stats');

// Audio suave Web Audio API
let audioCtx = null;
let audioEnabled = true;
const PENTATONIC = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33];

function playTone(level = 1, type = 'build') {
  if (!audioEnabled) return;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();

  if (type === 'water') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.12);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  } else {
    const freq = PENTATONIC[Math.max(0, Math.min(PENTATONIC.length - 1, level))];
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
  }
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.3);
}

// Estado de la ciudad: grid[y][x] = { kind: 'land'|'water'|'park'|'building'|'windmill'|'lighthouse', height: 0..5 }
const state = {
  grid: [],
  tool: 'build',
  palette: 'terracotta',
  timeVal: 35, // 0=Mañana, 35=Mediodía, 72=Atardecer, 100=Crepúsculo
  hover: null,
  birds: Array.from({ length: 5 }, (_, i) => ({
    x: 150 + i * 140,
    y: 70 + (i % 3) * 34,
    speed: 18 + i * 4,
    phase: i * 1.4
  }))
};

function createEmptyGrid() {
  state.grid = Array.from({ length: GRID_N }, () =>
    Array.from({ length: GRID_N }, () => ({ kind: 'land', height: 0 }))
  );
}

function saveCity() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      grid: state.grid,
      palette: state.palette,
      timeVal: state.timeVal,
      name: elCityName.value
    }));
  } catch (_) {}
}

function loadCity() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!Array.isArray(data.grid) || data.grid.length !== GRID_N) return false;
    state.grid = data.grid;
    if (data.palette && PALETTES[data.palette]) state.palette = data.palette;
    if (typeof data.timeVal === 'number') {
      state.timeVal = data.timeVal;
      elTimeSlider.value = String(data.timeVal);
    }
    if (typeof data.name === 'string') elCityName.value = data.name;
    document.querySelectorAll('#palette-buttons .btn').forEach(b => {
      b.classList.toggle('active', b.dataset.palette === state.palette);
    });
    updateStats();
    return true;
  } catch (_) {
    return false;
  }
}

function updateStats() {
  let buildings = 0, canals = 0;
  for (let y = 0; y < GRID_N; y++) {
    for (let x = 0; x < GRID_N; x++) {
      const c = state.grid[y][x];
      if (c.kind === 'building' || c.kind === 'windmill' || c.kind === 'lighthouse' || c.kind === 'bridge') buildings++;
      if (c.kind === 'water' || c.kind === 'bridge') canals++;
    }
  }
  elCityStats.textContent = `${buildings} estructuras · ${canals} canales`;
}

// Generadores procedurales de 4 estilos
function generatePreset(kind) {
  createEmptyGrid();
  if (kind === 'mediterranean') {
    elCityName.value = 'Cala del Sol';
    for (let y = 0; y < GRID_N; y++) {
      for (let x = 0; x < GRID_N; x++) {
        if (x + y >= 15) {
          state.grid[y][x] = { kind: 'water', height: 0 };
        } else if (x === 8 && y === 6) {
          state.grid[y][x] = { kind: 'lighthouse', height: 4 };
        } else if ((x + y) <= 4 && Math.random() < 0.72) {
          state.grid[y][x] = { kind: 'building', height: 2 + Math.floor(Math.random() * 3) };
        } else if (x + y <= 12 && Math.random() < 0.52) {
          state.grid[y][x] = { kind: 'building', height: 1 + Math.floor(Math.random() * 2) };
        } else if (Math.random() < 0.25) {
          state.grid[y][x] = { kind: 'park', height: 0 };
        }
      }
    }
  } else if (kind === 'canals') {
    elCityName.value = 'Puertos de Bruma';
    for (let y = 0; y < GRID_N; y++) {
      for (let x = 0; x < GRID_N; x++) {
        if (x === 3 || x === 7 || y === 5) {
          state.grid[y][x] = { kind: 'water', height: 0 };
        } else if (Math.random() < 0.62) {
          state.grid[y][x] = { kind: 'building', height: 1 + Math.floor(Math.random() * 3) };
        } else {
          state.grid[y][x] = { kind: 'park', height: 0 };
        }
      }
    }
    state.grid[2][5] = { kind: 'lighthouse', height: 4 };
    state.grid[5][2] = { kind: 'bridge', height: 0 };
    state.grid[5][5] = { kind: 'bridge', height: 0 };
    state.grid[2][3] = { kind: 'bridge', height: 0 };
    state.grid[7][7] = { kind: 'bridge', height: 0 };
  } else if (kind === 'citadel') {
    elCityName.value = 'Acrópolis Blanca';
    const mid = Math.floor(GRID_N / 2);
    for (let y = 0; y < GRID_N; y++) {
      for (let x = 0; x < GRID_N; x++) {
        const d = Math.hypot(x - mid, y - mid);
        if (d > 5.3) state.grid[y][x] = { kind: 'water', height: 0 };
        else if (d < 1.2) state.grid[y][x] = { kind: 'building', height: 5 };
        else if (d < 2.6) state.grid[y][x] = { kind: 'building', height: 3 };
        else if (d < 4.1 && (x + y) % 2 === 0) state.grid[y][x] = { kind: 'building', height: 2 };
        else if (d < 4.8) state.grid[y][x] = { kind: 'park', height: 0 };
      }
    }
  } else if (kind === 'windmills') {
    elCityName.value = 'Colina del Viento';
    for (let y = 0; y < GRID_N; y++) {
      for (let x = 0; x < GRID_N; x++) {
        if (y === 0 || y === GRID_N - 1 || x === 0 || x === GRID_N - 1) {
          state.grid[y][x] = { kind: 'water', height: 0 };
        } else if ((x === 3 && y === 3) || (x === 7 && y === 4) || (x === 4 && y === 7)) {
          state.grid[y][x] = { kind: 'windmill', height: 3 };
        } else if (Math.random() < 0.35) {
          state.grid[y][x] = { kind: 'park', height: 0 };
        } else if (Math.random() < 0.38) {
          state.grid[y][x] = { kind: 'building', height: 1 + Math.floor(Math.random() * 2) };
        }
      }
    }
  }
  updateStats();
  saveCity();
}

// Proyección isométrica
const ORIGIN_X = canvas.width / 2;
const ORIGIN_Y = 175;

function isoToScreen(gx, gy) {
  return {
    x: ORIGIN_X + (gx - gy) * (TILE_W / 2),
    y: ORIGIN_Y + (gx + gy) * (TILE_H / 2)
  };
}

function screenToIso(sx, sy) {
  const dx = sx - ORIGIN_X;
  const dy = sy - ORIGIN_Y;
  const gx = Math.floor((dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2);
  const gy = Math.floor((dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2);
  if (gx < 0 || gx >= GRID_N || gy < 0 || gy >= GRID_N) return null;
  return { x: gx, y: gy };
}

function getLighting() {
  const t = state.timeVal / 100; // 0..1
  if (t < 0.5) {
    return {
      bgTop: '#f8f2e4', bgBot: '#eadfc9',
      wallL: '#faf6ec', wallR: '#dfd5c3',
      ground: '#e6dcc8', groundEdge: '#cfc3ab',
      water: '#6eb8b3', waterHi: 'rgba(255,255,255,0.28)',
      park: '#96b384', windowsOn: false,
      label: t < 0.2 ? 'Mañana' : 'Mediodía'
    };
  } else if (t < 0.8) {
    return {
      bgTop: '#f2d9b8', bgBot: '#deb592',
      wallL: '#fae8d4', wallR: '#cfaf95',
      ground: '#dec9b0', groundEdge: '#bf9f82',
      water: '#5b9ea3', waterHi: 'rgba(255,222,168,0.35)',
      park: '#7f996c', windowsOn: true,
      label: 'Atardecer dorado'
    };
  } else {
    return {
      bgTop: '#243147', bgBot: '#182233',
      wallL: '#8a99ad', wallR: '#56647a',
      ground: '#3d495c', groundEdge: '#2b3442',
      water: '#2b556b', waterHi: 'rgba(170,220,245,0.22)',
      park: '#3d5949', windowsOn: true,
      label: 'Crepúsculo'
    };
  }
}

function drawDiamond(cx, cy, w, h, fill, stroke = null) {
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.lineTo(cx, cy + h);
  ctx.lineTo(cx - w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawBlock(cx, cy, floors, light, pal, isLighthouse = false, isWindmill = false, timeSec = 0) {
  const h = floors * FLOOR_H;
  const topY = cy - h;

  // Cara izquierda
  ctx.beginPath();
  ctx.moveTo(cx - TILE_W / 2 + 4, cy + TILE_H / 2);
  ctx.lineTo(cx, cy + TILE_H - 2);
  ctx.lineTo(cx, topY + TILE_H - 2);
  ctx.lineTo(cx - TILE_W / 2 + 4, topY + TILE_H / 2);
  ctx.closePath();
  ctx.fillStyle = isLighthouse ? '#f7f3ea' : light.wallL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(44,52,61,0.18)';
  ctx.stroke();

  // Cara derecha (sombra)
  ctx.beginPath();
  ctx.moveTo(cx + TILE_W / 2 - 4, cy + TILE_H / 2);
  ctx.lineTo(cx, cy + TILE_H - 2);
  ctx.lineTo(cx, topY + TILE_H - 2);
  ctx.lineTo(cx + TILE_W / 2 - 4, topY + TILE_H / 2);
  ctx.closePath();
  ctx.fillStyle = isLighthouse ? '#dcd3c2' : light.wallR;
  ctx.fill();
  ctx.stroke();

  // Franjas rojas si es faro
  if (isLighthouse) {
    for (let f = 1; f < floors; f += 2) {
      const fy = cy - f * FLOOR_H;
      ctx.fillStyle = '#c9513c';
      ctx.fillRect(cx - 12, fy + 2, 24, 6);
    }
  }

  // Ventanas en cada piso
  for (let f = 0; f < floors; f++) {
    const wy = cy - f * FLOOR_H - 2;
    const winCol = light.windowsOn ? '#ffd97d' : 'rgba(44, 52, 61, 0.42)';
    ctx.fillStyle = winCol;
    ctx.fillRect(cx - 14, wy, 5, 7);
    ctx.fillRect(cx + 9, wy, 5, 7);
  }

  // Tejado según altura / tipo
  if (isLighthouse) {
    drawDiamond(cx, topY, TILE_W - 8, TILE_H - 4, '#2c343d');
    // Linterna giratoria del faro
    ctx.fillStyle = '#ffe58f';
    ctx.beginPath();
    ctx.arc(cx, topY + 6, 7, 0, Math.PI * 2);
    ctx.fill();
    if (light.windowsOn) {
      const beamAng = timeSec * 1.4;
      ctx.save();
      ctx.translate(cx, topY + 6);
      ctx.rotate(beamAng);
      ctx.fillStyle = 'rgba(255, 232, 150, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(90, -14);
      ctx.lineTo(90, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (floors >= 4) {
    // Cúpula arquitectónica
    drawDiamond(cx, topY, TILE_W - 8, TILE_H - 4, pal.roofDark);
    ctx.fillStyle = pal.dome;
    ctx.beginPath();
    ctx.arc(cx, topY + 12, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(44,52,61,0.25)';
    ctx.stroke();
  } else {
    // Tejado inclinado a dos aguas o terraza de color
    drawDiamond(cx, topY, TILE_W - 8, TILE_H - 4, pal.roof, pal.roofDark);
  }

  // Aspas giratorias si es molino
  if (isWindmill) {
    ctx.save();
    ctx.translate(cx - 11, topY + 16);
    ctx.rotate(timeSec * 1.6);
    ctx.strokeStyle = '#5e442b';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -22);
      ctx.stroke();
      ctx.fillStyle = 'rgba(250, 244, 230, 0.85)';
      ctx.fillRect(1, -20, 6, 14);
    }
    ctx.restore();
  }
}

function drawBridge(cx, cy, light) {
  // Agua debajo del puente
  drawDiamond(cx, cy + 4, TILE_W, TILE_H, light.water, 'rgba(255,255,255,0.15)');
  // Arco de piedra blanca cruzando el canal
  ctx.save();
  ctx.fillStyle = light.wallL;
  ctx.strokeStyle = 'rgba(44,52,61,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - 22, cy + 16);
  ctx.quadraticCurveTo(cx, cy - 2, cx + 22, cy + 16);
  ctx.lineTo(cx + 16, cy + 21);
  ctx.quadraticCurveTo(cx, cy + 8, cx - 16, cy + 21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSailboat(cx, cy, timeSec, seed) {
  const bob = Math.sin(timeSec * 2.6 + seed) * 2.2;
  const drift = Math.cos(timeSec * 0.9 + seed) * 5;
  const bx = cx + drift;
  const by = cy + 16 + bob;
  // Casco
  ctx.fillStyle = '#6e472b';
  ctx.beginPath();
  ctx.moveTo(bx - 7, by);
  ctx.lineTo(bx + 7, by);
  ctx.lineTo(bx + 4, by + 3.5);
  ctx.lineTo(bx - 4, by + 3.5);
  ctx.closePath();
  ctx.fill();
  // Vela blanca
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.moveTo(bx, by - 12);
  ctx.lineTo(bx + 6, by - 1);
  ctx.lineTo(bx, by - 1);
  ctx.closePath();
  ctx.fill();
}

function drawPark(cx, cy, light, timeSec) {
  drawDiamond(cx, cy, TILE_W, TILE_H, light.park, 'rgba(44,52,61,0.12)');
  // Dos cipreses meciéndose con la brisa
  const sway = Math.sin(timeSec * 2 + cx * 0.05) * 1.5;
  [[cx - 7, cy + 12], [cx + 8, cy + 15]].forEach(([tx, ty]) => {
    ctx.fillStyle = '#5c4632';
    ctx.fillRect(tx - 1, ty - 4, 2, 5);
    ctx.fillStyle = light.windowsOn ? '#2d4a3a' : '#4a6e4a';
    ctx.beginPath();
    ctx.moveTo(tx + sway, ty - 22);
    ctx.lineTo(tx + 6, ty - 4);
    ctx.lineTo(tx - 6, ty - 4);
    ctx.closePath();
    ctx.fill();
  });
}

function render(now) {
  const timeSec = now / 1000;
  const light = getLighting();
  const pal = PALETTES[state.palette];
  elTimeLabel.textContent = light.label;

  // Fondo de lámina
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, light.bgTop);
  grad.addColorStop(1, light.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Marco arquitectónico
  ctx.strokeStyle = light.windowsOn ? 'rgba(255,240,210,0.2)' : 'rgba(44,52,61,0.18)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  // Título de lámina arriba a la izquierda
  ctx.fillStyle = light.windowsOn ? '#f4ead6' : '#2c343d';
  ctx.font = 'bold 16px "SF Mono", monospace';
  ctx.fillText(elCityName.value.toUpperCase() || 'ISÓPOLIS', 32, 44);
  ctx.font = '10px "SF Mono", monospace';
  ctx.fillStyle = light.windowsOn ? 'rgba(244,234,214,0.65)' : '#66707a';
  ctx.fillText(`PLANO ISOMÉTRICO · ${light.label.toUpperCase()}`, 32, 60);

  // Dibujar casillas en orden pintor (back-to-front)
  for (let y = 0; y < GRID_N; y++) {
    for (let x = 0; x < GRID_N; x++) {
      const cell = state.grid[y][x];
      const p = isoToScreen(x, y);

      if (cell.kind === 'water') {
        drawDiamond(p.x, p.y + 4, TILE_W, TILE_H, light.water, 'rgba(255,255,255,0.15)');
        // Brillo de onda suave
        const wave = Math.sin(timeSec * 2.2 + x + y) * 3;
        ctx.strokeStyle = light.waterHi;
        ctx.beginPath();
        ctx.moveTo(p.x - 10 + wave, p.y + 18);
        ctx.lineTo(p.x + 8 + wave, p.y + 18);
        ctx.stroke();
        // Pequeño velero decorativo en algunas casillas de agua abiertas
        if ((x * 7 + y * 13) % 11 === 0) {
          drawSailboat(p.x, p.y, timeSec, x + y);
        }
      } else if (cell.kind === 'bridge') {
        drawBridge(p.x, p.y, light);
      } else {
        // Base de tierra con grosor
        drawDiamond(p.x, p.y, TILE_W, TILE_H, light.ground, light.groundEdge);

        if (cell.kind === 'park') {
          drawPark(p.x, p.y, light, timeSec);
        } else if (cell.kind === 'building' && cell.height > 0) {
          drawBlock(p.x, p.y, cell.height, light, pal, false, false, timeSec);
        } else if (cell.kind === 'windmill') {
          drawBlock(p.x, p.y, Math.max(2, cell.height), light, pal, false, true, timeSec);
        } else if (cell.kind === 'lighthouse') {
          drawBlock(p.x, p.y, Math.max(3, cell.height), light, pal, true, false, timeSec);
        }
      }

      // Resaltado de casilla bajo el cursor
      if (state.hover && state.hover.x === x && state.hover.y === y) {
        drawDiamond(p.x, p.y, TILE_W, TILE_H, 'rgba(201, 100, 66, 0.22)', pal.accent);
      }
    }
  }

  // Gaviotas suaves sobrevolando la ciudad
  ctx.strokeStyle = light.windowsOn ? 'rgba(255,245,220,0.45)' : 'rgba(44,52,61,0.45)';
  ctx.lineWidth = 1.4;
  for (const b of state.birds) {
    b.x = (b.x + b.speed * 0.016) % (canvas.width + 40);
    const bx = b.x - 20;
    const by = b.y + Math.sin(timeSec * 2 + b.phase) * 5;
    const flap = Math.sin(timeSec * 7 + b.phase) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - 6, by + flap);
    ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 3, bx + 6, by + flap);
    ctx.stroke();
  }

  requestAnimationFrame(render);
}

// Interacción con ratón
function applyToolAt(x, y, rightClick = false) {
  const cell = state.grid[y][x];
  if (rightClick || state.tool === 'lower') {
    if (cell.kind === 'building' && cell.height > 1) {
      cell.height--;
      playTone(cell.height, 'build');
    } else {
      state.grid[y][x] = { kind: 'land', height: 0 };
      playTone(0, 'build');
    }
  } else if (state.tool === 'build') {
    if (cell.kind !== 'building') {
      state.grid[y][x] = { kind: 'building', height: 1 };
    } else {
      cell.height = Math.min(5, cell.height + 1);
    }
    playTone(state.grid[y][x].height, 'build');
  } else if (state.tool === 'water') {
    state.grid[y][x] = { kind: 'water', height: 0 };
    playTone(1, 'water');
  } else if (state.tool === 'bridge') {
    state.grid[y][x] = { kind: 'bridge', height: 0 };
    playTone(3, 'build');
  } else if (state.tool === 'park') {
    state.grid[y][x] = { kind: 'park', height: 0 };
    playTone(2, 'build');
  } else if (state.tool === 'windmill') {
    state.grid[y][x] = { kind: 'windmill', height: 3 };
    playTone(4, 'build');
  } else if (state.tool === 'lighthouse') {
    state.grid[y][x] = { kind: 'lighthouse', height: 4 };
    playTone(5, 'build');
  }
  updateStats();
  saveCity();
}

canvas.addEventListener('pointermove', e => {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  state.hover = screenToIso(sx, sy);
});

canvas.addEventListener('pointerleave', () => { state.hover = null; });

canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (state.hover) applyToolAt(state.hover.x, state.hover.y, true);
});

canvas.addEventListener('pointerdown', e => {
  if (e.button === 2) return;
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  const hit = screenToIso(sx, sy);
  if (hit) applyToolAt(hit.x, hit.y, false);
});

// Controles UI
document.querySelectorAll('#tool-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.tool = btn.dataset.tool;
    document.querySelectorAll('#tool-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
  });
});

document.querySelectorAll('[data-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    generatePreset(btn.dataset.preset);
    playTone(3, 'build');
  });
});

document.querySelectorAll('#palette-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.palette = btn.dataset.palette;
    document.querySelectorAll('#palette-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
  });
});

elTimeSlider.addEventListener('input', () => { state.timeVal = Number(elTimeSlider.value); });

document.getElementById('btn-clear').addEventListener('click', () => {
  createEmptyGrid();
  updateStats();
  playTone(0, 'build');
});

document.getElementById('btn-audio').addEventListener('click', e => {
  audioEnabled = !audioEnabled;
  e.target.textContent = audioEnabled ? '🔊 SONIDO: ON' : '🔇 SONIDO: OFF';
});

document.getElementById('btn-export').addEventListener('click', () => {
  const link = document.createElement('a');
  const slug = (elCityName.value || 'isopolis').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.download = `isopolis-${slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});

// Cargar ciudad guardada o arrancar con una mediterránea
if (!loadCity()) {
  generatePreset('mediterranean');
}
elCityName.addEventListener('input', saveCity);
elTimeSlider.addEventListener('change', saveCity);
requestAnimationFrame(render);
