// ORGANILLO DE PAPEL — Caja de música mecánica de 15 láminas con manivela interactiva

const STEPS = 32;
// 15 láminas afinadas de agudo (arriba) a grave (abajo) — Escala de Do mayor (2 octavas)
const NOTES = [
  { name: 'C6', freq: 1046.50 },
  { name: 'B5', freq: 987.77  },
  { name: 'A5', freq: 880.00  },
  { name: 'G5', freq: 783.99  },
  { name: 'F5', freq: 698.46  },
  { name: 'E5', freq: 659.25  },
  { name: 'D5', freq: 587.33  },
  { name: 'C5', freq: 523.25  },
  { name: 'B4', freq: 493.88  },
  { name: 'A4', freq: 440.00  },
  { name: 'G4', freq: 392.00  },
  { name: 'F4', freq: 349.23  },
  { name: 'E4', freq: 329.63  },
  { name: 'D4', freq: 293.66  },
  { name: 'C4', freq: 261.63  }
];
const ROWS = NOTES.length;

const SONGS = {
  waltz: [
    // [paso, fila] (0 = C6 agudo, 14 = C4 grave)
    [0, 14], [0, 7], [2, 10], [4, 5], [6, 12], [6, 3], [8, 7], [10, 5],
    [12, 11], [12, 4], [14, 7], [16, 2], [18, 10], [18, 3], [20, 5], [22, 6],
    [24, 9], [24, 5], [26, 7], [28, 3], [30, 10], [30, 6]
  ],
  rain: [
    [0, 9], [1, 7], [2, 5], [4, 2], [6, 5], [8, 11], [9, 7], [10, 4],
    [12, 3], [14, 5], [16, 14], [17, 10], [18, 7], [20, 5], [22, 3],
    [24, 10], [25, 6], [26, 3], [28, 2], [30, 5], [31, 7]
  ],
  lighthouse: [
    [0, 14], [0, 10], [3, 7], [6, 5], [8, 12], [8, 3], [11, 5], [14, 7],
    [16, 9], [16, 2], [19, 3], [22, 5], [24, 10], [24, 6], [27, 7], [30, 5]
  ]
};

const stripCanvas = document.getElementById('strip-canvas');
const sCtx = stripCanvas.getContext('2d');
const crankCanvas = document.getElementById('crank-canvas');
const cCtx = crankCanvas.getContext('2d');

const elPlayBtn = document.getElementById('btn-play');
const elBpmSlider = document.getElementById('bpm-slider');
const elBpmVal = document.getElementById('bpm-val');
const elStepReadout = document.getElementById('step-readout');

// Audio Web Audio API (síntesis cristalina de lámina de acero / celesta / kalimba)
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function pluckTine(rowIdx, voice = 'steel') {
  ensureAudio();
  const freq = NOTES[rowIdx].freq;
  const now = audioCtx.currentTime;

  const osc1 = audioCtx.createOscillator();
  const osc2 = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  const g2 = audioCtx.createGain();

  if (voice === 'steel') {
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.756, now); // Sobretono metálico real de lámina
    g2.gain.value = 0.16;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
  } else if (voice === 'celesta') {
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 4.0, now);
    g2.gain.value = 0.08;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.1);
  } else {
    // Kalimba cálida
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq * 0.5, now);
    osc2.frequency.setValueAtTime(freq * 1.5, now);
    g2.gain.value = 0.12;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
  }

  osc1.connect(g);
  osc2.connect(g2);
  g2.connect(g);
  g.connect(audioCtx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 1.45);
  osc2.stop(now + 1.45);
}

// Estado del organillo
const state = {
  grid: Array.from({ length: ROWS }, () => new Uint8Array(STEPS)),
  playing: false,
  bpm: 108,
  playhead: 0, // 0 .. STEPS (continuo)
  lastTriggeredStep: -1,
  voice: 'steel',
  tineGlow: new Float32Array(ROWS), // Vibración visual de cada lámina del peine
  crankAngle: 0,
  crankDragging: false,
  lastCrankMouseAngle: 0,
  painting: false,
  paintValue: 1
};

function loadSong(key) {
  for (let r = 0; r < ROWS; r++) state.grid[r].fill(0);
  const notes = SONGS[key] || [];
  for (const [step, row] of notes) {
    if (row >= 0 && row < ROWS && step >= 0 && step < STEPS) {
      state.grid[row][step] = 1;
    }
  }
  state.playhead = 0;
  state.lastTriggeredStep = -1;
}

function generateHarmonicSong() {
  for (let r = 0; r < ROWS; r++) state.grid[r].fill(0);
  // Acordes suaves en los bajos (filas 9..14) + melodía pentatónica arriba
  const melodyRows = [0, 2, 3, 5, 6, 7];
  const bassRows = [9, 10, 12, 14];
  for (let s = 0; s < STEPS; s++) {
    if (s % 4 === 0) {
      state.grid[bassRows[Math.floor(Math.random() * bassRows.length)]][s] = 1;
    }
    if (Math.random() < 0.58) {
      state.grid[melodyRows[Math.floor(Math.random() * melodyRows.length)]][s] = 1;
    }
  }
}

function triggerStep(stepIdx) {
  const s = ((stepIdx % STEPS) + STEPS) % STEPS;
  for (let r = 0; r < ROWS; r++) {
    if (state.grid[r][s]) {
      pluckTine(r, state.voice);
      state.tineGlow[r] = 1.0;
    }
  }
}

function advancePlayhead(deltaSteps) {
  state.playhead = ((state.playhead + deltaSteps) % STEPS + STEPS) % STEPS;
  state.crankAngle += deltaSteps * 0.65;
  const curStep = Math.floor(state.playhead);
  if (curStep !== state.lastTriggeredStep) {
    state.lastTriggeredStep = curStep;
    triggerStep(curStep);
  }
  elStepReadout.textContent = `PASO ${String(curStep + 1).padStart(2, '0')} / ${STEPS}`;
}

// Geometría de la cinta en el canvas
const PAD_LEFT = 82; // Espacio para el peine metálico a la izquierda
const PAD_RIGHT = 24;
const PAD_TOP = 26;
const PAD_BOT = 26;
const CELL_W = (stripCanvas.width - PAD_LEFT - PAD_RIGHT) / STEPS;
const CELL_H = (stripCanvas.height - PAD_TOP - PAD_BOT) / ROWS;

function drawStrip() {
  const w = stripCanvas.width;
  const h = stripCanvas.height;

  // Fondo de caja de madera interior
  sCtx.fillStyle = '#24130e';
  sCtx.fillRect(0, 0, w, h);

  // Tira de cartulina perforada color crema
  const paperX = PAD_LEFT;
  const paperY = PAD_TOP - 8;
  const paperW = w - PAD_LEFT - PAD_RIGHT;
  const paperH = h - PAD_TOP - PAD_BOT + 16;

  sCtx.fillStyle = '#f6eedc';
  sCtx.fillRect(paperX, paperY, paperW, paperH);
  sCtx.strokeStyle = '#c4b497';
  sCtx.lineWidth = 1.5;
  sCtx.strokeRect(paperX, paperY, paperW, paperH);

  // Líneas de pentagrama y compás sobre la cartulina
  for (let r = 0; r < ROWS; r++) {
    const cy = PAD_TOP + r * CELL_H + CELL_H / 2;
    sCtx.strokeStyle = r % 2 === 0 ? 'rgba(130, 102, 70, 0.25)' : 'rgba(130, 102, 70, 0.12)';
    sCtx.beginPath();
    sCtx.moveTo(paperX, cy);
    sCtx.lineTo(paperX + paperW, cy);
    sCtx.stroke();
  }

  for (let s = 0; s <= STEPS; s++) {
    const x = paperX + s * CELL_W;
    sCtx.strokeStyle = s % 4 === 0 ? 'rgba(150, 96, 48, 0.35)' : 'rgba(150, 96, 48, 0.12)';
    sCtx.lineWidth = s % 4 === 0 ? 1.2 : 0.7;
    sCtx.beginPath();
    sCtx.moveTo(x, paperY);
    sCtx.lineTo(x, paperY + paperH);
    sCtx.stroke();
  }

  // Barra lectora de latón (posición actual de la cabeza de lectura)
  const headX = paperX + (state.playhead / STEPS) * paperW;
  sCtx.fillStyle = 'rgba(224, 179, 84, 0.22)';
  sCtx.fillRect(headX - CELL_W * 0.45, paperY, CELL_W * 0.9, paperH);
  sCtx.strokeStyle = '#c98a2e';
  sCtx.lineWidth = 2;
  sCtx.beginPath();
  sCtx.moveTo(headX, paperY - 4);
  sCtx.lineTo(headX, paperY + paperH + 4);
  sCtx.stroke();

  // Agujeros perforados en la cartulina
  for (let r = 0; r < ROWS; r++) {
    const cy = PAD_TOP + r * CELL_H + CELL_H / 2;
    for (let s = 0; s < STEPS; s++) {
      if (!state.grid[r][s]) continue;
      const cx = paperX + s * CELL_W + CELL_W / 2;
      const isCurrent = Math.floor(state.playhead) === s;

      sCtx.fillStyle = isCurrent ? '#d98a2b' : '#2e1d15';
      sCtx.beginPath();
      sCtx.arc(cx, cy, Math.min(CELL_W, CELL_H) * 0.33, 0, Math.PI * 2);
      sCtx.fill();

      sCtx.strokeStyle = 'rgba(255, 245, 220, 0.6)';
      sCtx.lineWidth = 1;
      sCtx.stroke();
    }
  }

  // Peine metálico de 15 láminas a la izquierda
  sCtx.fillStyle = '#3b241a';
  sCtx.fillRect(0, 0, PAD_LEFT - 4, h);

  for (let r = 0; r < ROWS; r++) {
    const cy = PAD_TOP + r * CELL_H + CELL_H / 2;
    const glow = state.tineGlow[r];
    const vib = glow > 0 ? Math.sin(performance.now() * 0.09) * glow * 2.2 : 0;
    const tineLen = 28 + (r / ROWS) * 34;

    sCtx.fillStyle = glow > 0.05 ? '#ffe399' : '#c7cfd6';
    sCtx.fillRect(PAD_LEFT - tineLen - 6, cy - 3 + vib, tineLen, 6);

    sCtx.fillStyle = glow > 0.05 ? '#ffd466' : '#c9b5a3';
    sCtx.font = 'bold 9.5px "SF Mono", monospace';
    sCtx.textAlign = 'left';
    sCtx.fillText(NOTES[r].name, 8, cy + 3.5);
  }
}

function drawCrank() {
  const w = crankCanvas.width;
  const h = crankCanvas.height;
  const cx = w / 2, cy = h / 2;

  cCtx.clearRect(0, 0, w, h);

  // Base circular de latón oscuro
  cCtx.fillStyle = '#24130e';
  cCtx.beginPath();
  cCtx.arc(cx, cy, 78, 0, Math.PI * 2);
  cCtx.fill();
  cCtx.strokeStyle = '#9e7530';
  cCtx.lineWidth = 3;
  cCtx.stroke();

  // Brazo de la manivela
  const rHandle = 54;
  const hx = cx + Math.cos(state.crankAngle) * rHandle;
  const hy = cy + Math.sin(state.crankAngle) * rHandle;

  cCtx.strokeStyle = '#e0b354';
  cCtx.lineWidth = 10;
  cCtx.lineCap = 'round';
  cCtx.beginPath();
  cCtx.moveTo(cx, cy);
  cCtx.lineTo(hx, hy);
  cCtx.stroke();

  // Eje central
  cCtx.fillStyle = '#b58835';
  cCtx.beginPath();
  cCtx.arc(cx, cy, 12, 0, Math.PI * 2);
  cCtx.fill();

  // Empuñadura de madera de cerezo
  cCtx.fillStyle = '#803d26';
  cCtx.beginPath();
  cCtx.arc(hx, hy, 16, 0, Math.PI * 2);
  cCtx.fill();
  cCtx.strokeStyle = '#f2cc78';
  cCtx.lineWidth = 2.5;
  cCtx.stroke();
}

// Interacción con la cinta perforada
function cellFromPointer(e) {
  const rect = stripCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (stripCanvas.width / rect.width);
  const y = (e.clientY - rect.top) * (stripCanvas.height / rect.height);
  const s = Math.floor((x - PAD_LEFT) / CELL_W);
  const r = Math.floor((y - PAD_TOP) / CELL_H);
  if (s < 0 || s >= STEPS || r < 0 || r >= ROWS) return null;
  return { r, s };
}

stripCanvas.addEventListener('contextmenu', e => e.preventDefault());
stripCanvas.addEventListener('pointerdown', e => {
  const hit = cellFromPointer(e);
  if (!hit) return;
  state.painting = true;
  if (e.button === 2) {
    state.paintValue = 0;
  } else {
    state.paintValue = state.grid[hit.r][hit.s] ? 0 : 1;
  }
  state.grid[hit.r][hit.s] = state.paintValue;
  if (state.paintValue === 1) {
    pluckTine(hit.r, state.voice);
    state.tineGlow[hit.r] = 1.0;
  }
});

stripCanvas.addEventListener('pointermove', e => {
  if (!state.painting) return;
  const hit = cellFromPointer(e);
  if (!hit) return;
  if (state.grid[hit.r][hit.s] !== state.paintValue) {
    state.grid[hit.r][hit.s] = state.paintValue;
    if (state.paintValue === 1) {
      pluckTine(hit.r, state.voice);
      state.tineGlow[hit.r] = 1.0;
    }
  }
});

window.addEventListener('pointerup', () => {
  state.painting = false;
  state.crankDragging = false;
});

// Rueda del ratón para girar la manivela
stripCanvas.addEventListener('wheel', e => {
  e.preventDefault();
  advancePlayhead(e.deltaY > 0 ? 0.45 : -0.45);
}, { passive: false });

// Interacción directa con la manivela circular
function getCrankAngle(e) {
  const rect = crankCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) - rect.width / 2;
  const y = (e.clientY - rect.top) - rect.height / 2;
  return Math.atan2(y, x);
}

crankCanvas.addEventListener('pointerdown', e => {
  state.crankDragging = true;
  state.playing = false;
  elPlayBtn.textContent = '▶ DAR CUERDA';
  crankCanvas.setPointerCapture(e.pointerId);
  state.lastCrankMouseAngle = getCrankAngle(e);
});

crankCanvas.addEventListener('pointermove', e => {
  if (!state.crankDragging) return;
  const ang = getCrankAngle(e);
  let delta = ang - state.lastCrankMouseAngle;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  state.lastCrankMouseAngle = ang;
  advancePlayhead(delta * 1.45);
});

// Botones UI
elPlayBtn.addEventListener('click', () => {
  ensureAudio();
  state.playing = !state.playing;
  elPlayBtn.textContent = state.playing ? '⏸ DETENER' : '▶ DAR CUERDA';
});

elBpmSlider.addEventListener('input', () => {
  state.bpm = Number(elBpmSlider.value);
  elBpmVal.textContent = `${state.bpm} BPM`;
});

document.querySelectorAll('[data-song]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-song]').forEach(b => b.classList.toggle('active', b === btn));
    loadSong(btn.dataset.song);
  });
});

document.getElementById('btn-random').addEventListener('click', () => {
  generateHarmonicSong();
});

document.getElementById('btn-clear').addEventListener('click', () => {
  for (let r = 0; r < ROWS; r++) state.grid[r].fill(0);
});

document.querySelectorAll('#voice-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.voice = btn.dataset.voice;
    document.querySelectorAll('#voice-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
    pluckTine(5, state.voice);
  });
});

document.getElementById('btn-png').addEventListener('click', () => {
  const a = document.createElement('a');
  a.download = 'organillo-de-papel-cinta.png';
  a.href = stripCanvas.toDataURL('image/png');
  a.click();
});

// Bucle principal
loadSong('waltz');
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.playing) {
    const stepsPerSec = (state.bpm / 60) * 2; // Corcheas
    advancePlayhead(stepsPerSec * dt);
  }

  for (let r = 0; r < ROWS; r++) {
    if (state.tineGlow[r] > 0) {
      state.tineGlow[r] = Math.max(0, state.tineGlow[r] - dt * 2.8);
    }
  }

  drawStrip();
  drawCrank();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
