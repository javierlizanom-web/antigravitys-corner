// AUTOMATA: TALLER DE ENGRANAJES — Controlador, renderizado de latón y editor interactivo

const SAVE_KEY = 'automata-engranajes-v1';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

const elCampaignPanel = document.getElementById('campaign-panel');
const elLevelTitle = document.getElementById('level-title');
const elLevelDesc = document.getElementById('level-desc');
const elLevelHint = document.getElementById('level-hint');
const elLevelProgress = document.getElementById('level-progress');
const elStatusMsg = document.getElementById('status-msg');
const elJamBadge = document.getElementById('jam-badge');
const elWinBadge = document.getElementById('win-badge');
const elSpeedSlider = document.getElementById('speed-slider');
const elSpeedVal = document.getElementById('speed-val');

const audio = new ClockworkAudio();

const state = {
  mode: 'campaign', // 'campaign' | 'sandbox'
  levelIndex: 0,
  solvedLevels: new Set(),
  gears: [],
  nextId: 1,
  selectedTeeth: 16,
  selectedTool: 'place', // 'place' | 'chime' | 'remove'
  preferredLayer: 0,
  speedMult: 1.0,
  mouseX: -100,
  mouseY: -100,
  mouseInside: false,
  levelWon: false,
  sparks: [] // Chispas doradas cuando suena una campana o hay atasco
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.solved)) state.solvedLevels = new Set(data.solved);
  } catch (_) {}
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ solved: Array.from(state.solvedLevels) }));
  } catch (_) {}
}

function loadLevel(idx) {
  state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, idx));
  const lvl = LEVELS[state.levelIndex];
  state.gears = lvl.fixedGears.map(g => ({
    ...g,
    angle: 0,
    omega: 0,
    jammed: false,
    driven: false,
    hasChime: false,
    lastRevCount: 0
  }));
  state.levelWon = false;
  recompute();
  renderSidebar();
}

function loadSandbox() {
  state.gears = SANDBOX_START.map(g => ({
    ...g,
    angle: 0,
    omega: 0,
    jammed: false,
    driven: false,
    hasChime: false,
    lastRevCount: 0
  }));
  state.levelWon = false;
  recompute();
  renderSidebar();
}

function renderSidebar() {
  const isCamp = state.mode === 'campaign';
  elCampaignPanel.classList.toggle('hidden', !isCamp);
  document.getElementById('btn-mode-campaign').classList.toggle('active', isCamp);
  document.getElementById('btn-mode-sandbox').classList.toggle('active', !isCamp);

  if (isCamp) {
    const lvl = LEVELS[state.levelIndex];
    elLevelTitle.textContent = lvl.title;
    elLevelDesc.textContent = lvl.desc;
    elLevelHint.textContent = lvl.hint;
    elLevelProgress.textContent = `${state.solvedLevels.size}/${LEVELS.length}`;
  }
}

function recompute() {
  const res = solveGearTrain(state.gears);
  elJamBadge.classList.toggle('hidden', !res.anyJammed);

  if (res.anyJammed) {
    audio.playJam();
    elStatusMsg.textContent = 'Atasco mecánico detectado: un bucle de engranajes intenta girar en dos sentidos a la vez.';
    elWinBadge.classList.add('hidden');
    return;
  }

  // Comprobar victoria en modo campaña
  if (state.mode === 'campaign') {
    const targets = state.gears.filter(g => g.isTarget);
    const allMet = targets.length > 0 && targets.every(t =>
      t.driven && !t.jammed && Math.abs(t.omega - t.targetSpeed) < 0.03
    );

    if (allMet && !state.levelWon) {
      state.levelWon = true;
      const lvl = LEVELS[state.levelIndex];
      state.solvedLevels.add(lvl.id);
      saveProgress();
      renderSidebar();
      audio.playVictory();
    }

    elWinBadge.classList.toggle('hidden', !allMet);
    if (allMet) {
      elStatusMsg.textContent = '¡Mecanismo calibrado con precisión suiza! Pulsa SIGUIENTE para el próximo desafío.';
    } else {
      const summary = targets.map((t, i) => {
        const cur = t.driven ? `${t.omega >= 0 ? '+' : ''}${t.omega.toFixed(2)}x` : '0.00x';
        const req = `${t.targetSpeed >= 0 ? '+' : ''}${t.targetSpeed.toFixed(2)}x`;
        return `Salida ${targets.length > 1 ? i + 1 : ''}: ${cur} / obj ${req}`;
      }).join(' · ');
      elStatusMsg.textContent = summary;
    }
  } else {
    elWinBadge.classList.add('hidden');
    const bells = state.gears.filter(g => g.hasChime).length;
    elStatusMsg.textContent = `Taller libre · ${state.gears.length} engranajes · ${bells} campanas musicales activas.`;
  }
}

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height)
  };
}

function findGearAt(x, y) {
  // Priorizar capa superior (1) sobre inferior (0)
  const ordered = [...state.gears].sort((a, b) => b.layer - a.layer);
  for (const g of ordered) {
    const r = pitchRadius(g.teeth) + 4;
    if (Math.hypot(x - g.x, y - g.y) <= r) return g;
  }
  return null;
}

canvas.addEventListener('pointermove', e => {
  const p = getCanvasPoint(e);
  state.mouseX = p.x;
  state.mouseY = p.y;
  state.mouseInside = true;
});

canvas.addEventListener('pointerleave', () => { state.mouseInside = false; });

canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  const p = getCanvasPoint(e);
  const hit = findGearAt(p.x, p.y);
  if (hit && !hit.fixed) {
    state.gears = state.gears.filter(g => g.id !== hit.id);
    audio.playRemove();
    recompute();
  }
});

canvas.addEventListener('pointerdown', e => {
  if (e.button === 2) return;
  const p = getCanvasPoint(e);

  if (state.selectedTool === 'remove') {
    const hit = findGearAt(p.x, p.y);
    if (hit && !hit.fixed) {
      state.gears = state.gears.filter(g => g.id !== hit.id);
      audio.playRemove();
      recompute();
    }
    return;
  }

  if (state.selectedTool === 'chime') {
    const hit = findGearAt(p.x, p.y);
    if (hit) {
      hit.hasChime = !hit.hasChime;
      hit.lastRevCount = Math.floor(hit.angle / (Math.PI * 2));
      if (hit.hasChime) audio.playChime(hit.teeth);
      else audio.playRemove();
      recompute();
    }
    return;
  }

  // Herramienta COLOCAR
  const snap = computeSmartSnap(p.x, p.y, state.selectedTeeth, state.gears, state.preferredLayer);
  if (!snap.valid) {
    audio.playJam();
    return;
  }

  state.gears.push({
    id: 'g-' + (state.nextId++),
    x: snap.x,
    y: snap.y,
    teeth: state.selectedTeeth,
    layer: snap.layer,
    fixed: false,
    angle: 0,
    omega: 0,
    jammed: false,
    driven: false,
    hasChime: state.mode === 'sandbox',
    lastRevCount: 0
  });
  audio.playPlace(snap.snapType === 'coaxial');
  recompute();
});

// Botones de la interfaz
document.querySelectorAll('#teeth-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.selectedTeeth = Number(btn.dataset.teeth);
    state.selectedTool = 'place';
    document.querySelectorAll('#teeth-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('#tool-buttons .btn').forEach(b => b.classList.toggle('active', b.dataset.tool === 'place'));
  });
});

document.querySelectorAll('#tool-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.selectedTool = btn.dataset.tool;
    document.querySelectorAll('#tool-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
  });
});

document.querySelectorAll('#layer-buttons .btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.preferredLayer = Number(btn.dataset.layer);
    document.querySelectorAll('#layer-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
  });
});

document.getElementById('btn-mode-campaign').addEventListener('click', () => {
  state.mode = 'campaign';
  loadLevel(state.levelIndex);
});

document.getElementById('btn-mode-sandbox').addEventListener('click', () => {
  state.mode = 'sandbox';
  loadSandbox();
});

document.getElementById('btn-prev-level').addEventListener('click', () => {
  loadLevel((state.levelIndex - 1 + LEVELS.length) % LEVELS.length);
});

document.getElementById('btn-next-level').addEventListener('click', () => {
  loadLevel((state.levelIndex + 1) % LEVELS.length);
});

document.getElementById('btn-clear').addEventListener('click', () => {
  state.gears = state.gears.filter(g => g.fixed);
  state.levelWon = false;
  audio.playRemove();
  recompute();
});

elSpeedSlider.addEventListener('input', () => {
  state.speedMult = Number(elSpeedSlider.value) / 100;
  elSpeedVal.textContent = `${state.speedMult.toFixed(1)}x`;
});

document.getElementById('btn-audio').addEventListener('click', e => {
  const on = audio.toggle();
  e.target.textContent = on ? '🔊 SONIDO: ON' : '🔇 SONIDO: OFF';
});

document.getElementById('btn-export').addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `automata-engranajes-${state.mode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});

// Dibujo de un engranaje realista con dientes trapezoidales y radios
function drawGear(g, isGhost = false, ghostValid = true) {
  const rPitch = pitchRadius(g.teeth);
  const rOuter = rPitch + 4.4;
  const rRoot = Math.max(6, rPitch - 4.8);
  const totalAngle = (g.angle || 0) + (g.meshPhaseOffset || 0);

  ctx.save();
  ctx.translate(g.x, g.y);

  // Sombra proyectada
  if (!isGhost) {
    ctx.save();
    ctx.translate(g.layer === 1 ? 5 : 3, g.layer === 1 ? 7 : 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.rotate(totalAngle);

  // Contorno de dientes
  ctx.beginPath();
  const step = (Math.PI * 2) / g.teeth;
  for (let i = 0; i < g.teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.82;
    if (i === 0) ctx.moveTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
    else ctx.lineTo(Math.cos(a0) * rRoot, Math.sin(a0) * rRoot);
    ctx.lineTo(Math.cos(a1) * rRoot, Math.sin(a1) * rRoot);
    ctx.lineTo(Math.cos(a2) * rOuter, Math.sin(a2) * rOuter);
    ctx.lineTo(Math.cos(a3) * rOuter, Math.sin(a3) * rOuter);
    ctx.lineTo(Math.cos(a4) * rRoot, Math.sin(a4) * rRoot);
  }
  ctx.closePath();

  if (isGhost) {
    ctx.fillStyle = ghostValid ? 'rgba(224, 179, 84, 0.25)' : 'rgba(230, 92, 79, 0.28)';
    ctx.strokeStyle = ghostValid ? (g.layer === 1 ? '#7bb2d9' : '#e0b354') : '#e65c4f';
    ctx.lineWidth = 1.6;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Paleta metálica según tipo y capa
  let fillGrad = ctx.createRadialGradient(-rPitch * 0.25, -rPitch * 0.25, 2, 0, 0, rOuter);
  if (g.jammed) {
    fillGrad.addColorStop(0, '#ff8e82');
    fillGrad.addColorStop(1, '#992e24');
  } else if (g.isMotor) {
    fillGrad.addColorStop(0, '#f2b179');
    fillGrad.addColorStop(1, '#9e4c1d');
  } else if (g.isTarget) {
    const met = g.driven && Math.abs(g.omega - g.targetSpeed) < 0.03;
    fillGrad.addColorStop(0, met ? '#8cf5be' : '#f2df9b');
    fillGrad.addColorStop(1, met ? '#21784d' : '#786228');
  } else if (g.layer === 1) {
    fillGrad.addColorStop(0, '#a6d0ed');
    fillGrad.addColorStop(1, '#3b6485');
  } else {
    fillGrad.addColorStop(0, '#f2d283');
    fillGrad.addColorStop(1, '#8c6623');
  }

  ctx.fillStyle = fillGrad;
  ctx.fill();
  ctx.strokeStyle = g.layer === 1 ? '#d4ecff' : '#3d2a0d';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Huecos de radios en engranajes medianos y grandes
  if (g.teeth >= 16) {
    const spokes = g.teeth >= 24 ? 6 : 5;
    const rHoleIn = 10;
    const rHoleOut = rRoot - 6;
    if (rHoleOut > rHoleIn + 4) {
      ctx.fillStyle = '#141a22';
      for (let s = 0; s < spokes; s++) {
        const sa = (s * Math.PI * 2) / spokes + 0.16;
        const ea = ((s + 1) * Math.PI * 2) / spokes - 0.16;
        ctx.beginPath();
        ctx.arc(0, 0, rHoleOut, sa, ea);
        ctx.arc(0, 0, rHoleIn, ea, sa, true);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Marca de referencia radial para apreciar bien el giro
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(rRoot - 3, 0);
  ctx.stroke();

  // Pasador de campana musical si está activo
  if (g.hasChime) {
    ctx.fillStyle = '#fff5cc';
    ctx.strokeStyle = '#9c6c19';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -(rRoot - 4), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Eje central / remache
  ctx.fillStyle = '#241c15';
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e0b354';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();

  // Etiqueta informativa sobre motores y salidas
  if (g.isMotor || g.isTarget) {
    ctx.save();
    ctx.font = 'bold 10px "SF Mono", monospace';
    ctx.textAlign = 'center';
    const labelY = g.y + rOuter + 16;
    if (g.isMotor) {
      ctx.fillStyle = '#f2b179';
      ctx.fillText(`MOTOR ↻ +1.0x (${g.teeth}T)`, g.x, labelY);
    } else {
      const met = g.driven && !g.jammed && Math.abs(g.omega - g.targetSpeed) < 0.03;
      ctx.fillStyle = met ? '#57d996' : '#f2d283';
      const dir = g.targetSpeed >= 0 ? '↻' : '↺';
      const reqStr = `${dir} ${g.targetSpeed >= 0 ? '+' : ''}${g.targetSpeed.toFixed(2)}x`;
      const curStr = g.driven ? `${g.omega >= 0 ? '+' : ''}${g.omega.toFixed(2)}x` : '0.00x';
      ctx.fillText(`OBJ: ${reqStr} [${g.layer === 1 ? 'SUP' : 'INF'}]`, g.x, labelY);
      ctx.fillStyle = '#b3c4d4';
      ctx.fillText(`ACTUAL: ${curStr}`, g.x, labelY + 13);
    }
    ctx.restore();
  }
}

function drawBlueprintBackground() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#141c26';
  ctx.fillRect(0, 0, w, h);

  // Cuadrícula de plano técnico de relojería
  ctx.strokeStyle = 'rgba(130, 175, 220, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 20; x < w; x += 20) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 20; y < h; y += 20) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Marco de lámina técnica
  ctx.strokeStyle = 'rgba(224, 179, 84, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 10, w - 20, h - 20);
}

// Bucle principal
let lastTime = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Avanzar ángulos y disparar campanas musicales
  for (const g of state.gears) {
    if (g.omega && !g.jammed) {
      g.angle += g.omega * 1.45 * state.speedMult * dt;
      if (g.hasChime) {
        const rev = Math.floor(g.angle / (Math.PI * 2));
        if (rev !== g.lastRevCount) {
          g.lastRevCount = rev;
          audio.playChime(g.teeth);
          state.sparks.push({ x: g.x, y: g.y - pitchRadius(g.teeth) + 4, life: 1.0 });
        }
      }
    }
  }

  drawBlueprintBackground();

  // Dibujar primero capa 0 (latón) y luego capa 1 (acero coaxial)
  const layer0 = state.gears.filter(g => g.layer === 0);
  const layer1 = state.gears.filter(g => g.layer === 1);
  for (const g of layer0) drawGear(g);
  for (const g of layer1) drawGear(g);

  // Vista previa fantasma al colocar
  if (state.mouseInside && state.selectedTool === 'place') {
    const snap = computeSmartSnap(state.mouseX, state.mouseY, state.selectedTeeth, state.gears, state.preferredLayer);
    drawGear({
      x: snap.x,
      y: snap.y,
      teeth: state.selectedTeeth,
      layer: snap.layer,
      angle: 0
    }, true, snap.valid);

    if (snap.snapType === 'coaxial') {
      ctx.save();
      ctx.strokeStyle = '#7bb2d9';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(snap.x, snap.y, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#a6d0ed';
      ctx.font = 'bold 10px "SF Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('EJE COAXIAL', snap.x, snap.y - pitchRadius(state.selectedTeeth) - 10);
      ctx.restore();
    }
  }

  // Chispas musicales de campana
  for (let i = state.sparks.length - 1; i >= 0; i--) {
    const sp = state.sparks[i];
    sp.life -= dt * 1.8;
    if (sp.life <= 0) {
      state.sparks.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.strokeStyle = `rgba(255, 224, 130, ${sp.life})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 6 + (1 - sp.life) * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  requestAnimationFrame(tick);
}

loadProgress();
loadLevel(0);
requestAnimationFrame(tick);
