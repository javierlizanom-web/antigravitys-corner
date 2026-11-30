// BITÁCORA DEL ARCHIPIÉLAGO — Motor de navegación a vela, niebla cartográfica y UI de puertos

const SAVE_KEY = 'bitacora-archipielago-v1';

// Precalcular contornos y muelles de las 9 islas
const islandData = ISLANDS.map(isl => ({
  ...isl,
  outline: getIslandOutline(isl, 32),
  dock: getDockPosition(isl)
}));

const canvas = document.getElementById('sea-canvas');
const ctx = canvas.getContext('2d');
const windCanvas = document.getElementById('wind-rose');
const wCtx = windCanvas.getContext('2d');
const fullMapCanvas = document.getElementById('fullmap-canvas');
const fmCtx = fullMapCanvas.getContext('2d');

const elCoins = document.getElementById('hud-coins');
const elLighthouses = document.getElementById('hud-lighthouses');
const elBottles = document.getElementById('hud-bottles');
const elExplored = document.getElementById('hud-explored');
const elSail = document.getElementById('hud-sail');
const elSpeed = document.getElementById('hud-speed');
const elContractText = document.getElementById('hud-contract-text');
const elDockPrompt = document.getElementById('dock-prompt');
const elDockPromptText = document.getElementById('dock-prompt-text');
const elDockActionBtn = document.getElementById('btn-dock-action');
const elToast = document.getElementById('toast');

const elPortModal = document.getElementById('port-modal');
const elPortName = document.getElementById('port-name');
const elPortSubtitle = document.getElementById('port-subtitle');
const elPortLore = document.getElementById('port-lore');
const elPortLhBox = document.getElementById('port-lighthouse-box');
const elPortLhStatus = document.getElementById('port-lh-status');
const elLightLhBtn = document.getElementById('btn-light-lh');
const elPortContracts = document.getElementById('port-contracts');
const elPortShipyardBox = document.getElementById('port-shipyard-box');
const elPortUpgrades = document.getElementById('port-upgrades');

const elMapModal = document.getElementById('map-modal');
const elMapPctTitle = document.getElementById('map-pct-title');
const elLogbookModal = document.getElementById('logbook-modal');
const elLogbookSummary = document.getElementById('logbook-summary');
const elBottlesList = document.getElementById('bottles-list');

const audio = new NauticalAudio();

const SAIL_LABELS = ['VELAS RECOGIDAS', 'MEDIO TRAPO', 'TODO TRAPO'];
const SAIL_FACTORS = [0.0, 0.62, 1.0];

const state = {
  ship: {
    x: 785,
    y: 1735,
    angle: -0.6,
    speed: 0,
    sailLevel: 1 // 0, 1, 2
  },
  wind: {
    angle: -0.45,
    targetAngle: -0.45,
    strength: 1.0,
    changeTimer: 16
  },
  coins: 25,
  upgrades: { sails: 0, keel: 0, spyglass: 0, rudder: 0 },
  litLighthouses: new Set(),
  foundBottles: new Set(),
  visitedIslands: new Set(['albor']),
  activeContract: null,
  portOffers: {},
  deliveries: 0,
  fog: new Uint8Array(FOG_COLS * FOG_ROWS), // 0 = niebla, 1 = cartografiado
  wake: [],
  windStreaks: Array.from({ length: 42 }, () => ({
    x: Math.random() * 1180,
    y: Math.random() * 660,
    len: 22 + Math.random() * 28,
    alpha: 0.14 + Math.random() * 0.22
  })),
  whaleAngle: 0,
  whaleSongCooldown: 0,
  nearIsland: null,
  openPortId: null,
  keys: new Set(),
  modalOpen: false
};

let toastTimer = null;
function showToast(msg) {
  elToast.textContent = msg;
  elToast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.add('hidden'), 3600);
}

function revealFog(wx, wy, radiusWorld) {
  const cellW = WORLD_W / FOG_COLS;
  const cellH = WORLD_H / FOG_ROWS;
  const c0 = Math.max(0, Math.floor((wx - radiusWorld) / cellW));
  const c1 = Math.min(FOG_COLS - 1, Math.ceil((wx + radiusWorld) / cellW));
  const r0 = Math.max(0, Math.floor((wy - radiusWorld) / cellH));
  const r1 = Math.min(FOG_ROWS - 1, Math.ceil((wy + radiusWorld) / cellH));
  const r2 = radiusWorld * radiusWorld;

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cx = (c + 0.5) * cellW;
      const cy = (r + 0.5) * cellH;
      if ((cx - wx) ** 2 + (cy - wy) ** 2 <= r2) {
        state.fog[r * FOG_COLS + c] = 1;
      }
    }
  }
}

function getExploredPercent() {
  let sum = 0;
  for (let i = 0; i < state.fog.length; i++) sum += state.fog[i];
  return Math.round((sum / state.fog.length) * 100);
}

function saveState() {
  try {
    // Empaquetar niebla en string compacta
    let fogStr = '';
    for (let i = 0; i < state.fog.length; i++) fogStr += state.fog[i] ? '1' : '0';
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      ship: state.ship,
      coins: state.coins,
      upgrades: state.upgrades,
      litLighthouses: Array.from(state.litLighthouses),
      foundBottles: Array.from(state.foundBottles),
      visitedIslands: Array.from(state.visitedIslands),
      activeContract: state.activeContract,
      deliveries: state.deliveries,
      fogStr
    }));
  } catch (_) {}
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (d.ship) Object.assign(state.ship, d.ship);
    if (typeof d.coins === 'number') state.coins = d.coins;
    if (d.upgrades) Object.assign(state.upgrades, d.upgrades);
    if (Array.isArray(d.litLighthouses)) state.litLighthouses = new Set(d.litLighthouses);
    if (Array.isArray(d.foundBottles)) state.foundBottles = new Set(d.foundBottles);
    if (Array.isArray(d.visitedIslands)) state.visitedIslands = new Set(d.visitedIslands);
    state.activeContract = d.activeContract || null;
    state.deliveries = d.deliveries || 0;
    if (typeof d.fogStr === 'string' && d.fogStr.length === state.fog.length) {
      for (let i = 0; i < state.fog.length; i++) state.fog[i] = d.fogStr[i] === '1' ? 1 : 0;
    }
    return true;
  } catch (_) {
    return false;
  }
}

function updateHUD() {
  const totalLh = islandData.filter(i => i.hasLighthouse).length;
  elCoins.textContent = `${state.coins} 🪙`;
  elLighthouses.textContent = `${state.litLighthouses.size} / ${totalLh}`;
  elBottles.textContent = `${state.foundBottles.size} / ${BOTTLES.length}`;
  elExplored.textContent = `${getExploredPercent()}%`;
  elSail.textContent = SAIL_LABELS[state.ship.sailLevel];

  if (state.activeContract) {
    const c = state.activeContract;
    elContractText.textContent = `Llevar ${c.cargo} → ${c.toName} (+${c.reward} 🪙)`;
  } else {
    elContractText.textContent = 'Sin encargo · Atraca en cualquier puerto para recoger correo';
  }
}

function ensurePortOffers(islandId) {
  if (!state.portOffers[islandId] || state.portOffers[islandId].length === 0) {
    state.portOffers[islandId] = [createContract(islandId), createContract(islandId)];
  }
}

function openPort(island) {
  state.openPortId = island.id;
  state.modalOpen = true;
  state.ship.speed = 0;
  state.visitedIslands.add(island.id);
  audio.playBell();

  // Comprobar si entregamos el encargo activo en este puerto
  if (state.activeContract && state.activeContract.toId === island.id) {
    const earned = state.activeContract.reward;
    state.coins += earned;
    state.deliveries++;
    state.activeContract = null;
    audio.playCoin();
    showToast(`¡Encargo entregado en ${island.name}! +${earned} doblones.`);
  }

  ensurePortOffers(island.id);
  renderPortModal(island);
  elPortModal.classList.remove('hidden');
  updateHUD();
  saveState();
}

function renderPortModal(island) {
  elPortName.textContent = island.name;
  elPortSubtitle.textContent = island.subtitle.toUpperCase();
  elPortLore.textContent = `«${island.lore}» — Especialidad local: ${island.goods}.`;

  // Sección de faro
  if (island.hasLighthouse) {
    elPortLhBox.classList.remove('hidden');
    const lit = state.litLighthouses.has(island.id);
    if (lit) {
      elPortLhStatus.textContent = '✓ El faro arde con fuerza y mantiene despejada esta región.';
      elLightLhBtn.disabled = true;
      elLightLhBtn.textContent = 'FARO ENCENDIDO';
    } else {
      elPortLhStatus.textContent = 'Faro apagado. Enciéndelo para despejar un gran radio de niebla (+30 🪙).';
      elLightLhBtn.disabled = false;
      elLightLhBtn.textContent = 'ENCENDER FARO';
    }
  } else {
    elPortLhBox.classList.add('hidden');
  }

  // Encargos disponibles
  elPortContracts.innerHTML = '';
  const offers = state.portOffers[island.id] || [];
  offers.forEach((c, idx) => {
    const row = document.createElement('div');
    row.className = 'item-row';
    const isTaken = state.activeContract && state.activeContract.id === c.id;
    row.innerHTML = `
      <div>
        <strong>${c.cargo} → ${c.toName}</strong>
        <small>Recompensa: +${c.reward} doblones</small>
      </div>
      <button class="btn ${isTaken ? '' : 'btn-gold'}" ${state.activeContract ? 'disabled' : ''}>
        ${isTaken ? 'EN BODEGA' : 'ACEPTAR'}
      </button>
    `;
    const btn = row.querySelector('button');
    btn.addEventListener('click', () => {
      if (state.activeContract) return;
      state.activeContract = c;
      state.portOffers[island.id].splice(idx, 1);
      audio.playCoin();
      showToast(`Encargo aceptado: destino ${c.toName}.`);
      renderPortModal(island);
      updateHUD();
      saveState();
    });
    elPortContracts.appendChild(row);
  });

  // Astillero (en Puerto Albor)
  if (island.hasShipyard) {
    elPortShipyardBox.classList.remove('hidden');
    elPortUpgrades.innerHTML = '';
    for (const up of UPGRADES) {
      const lvl = state.upgrades[up.id] || 0;
      const maxed = lvl >= up.maxLevel;
      const cost = maxed ? 0 : up.costs[lvl];
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div>
          <strong>${up.name} (Nv. ${lvl}/${up.maxLevel})</strong>
          <small>${up.desc}</small>
        </div>
        <button class="btn ${!maxed && state.coins >= cost ? 'btn-gold' : ''}" ${maxed || state.coins < cost ? 'disabled' : ''}>
          ${maxed ? 'MÁXIMO ✓' : `${cost} 🪙`}
        </button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        if (maxed || state.coins < cost) return;
        state.coins -= cost;
        state.upgrades[up.id] = lvl + 1;
        audio.playCoin();
        showToast(`Mejora instalada: ${up.name} Nv. ${lvl + 1}.`);
        renderPortModal(island);
        updateHUD();
        saveState();
      });
      elPortUpgrades.appendChild(row);
    }
  } else {
    elPortShipyardBox.classList.add('hidden');
  }
}

elLightLhBtn.addEventListener('click', () => {
  const isl = islandData.find(i => i.id === state.openPortId);
  if (!isl || !isl.hasLighthouse || state.litLighthouses.has(isl.id)) return;
  state.litLighthouses.add(isl.id);
  state.coins += 30;
  revealFog(isl.x, isl.y, 560);
  audio.playLighthouse();
  showToast(`🗼 ¡Faro de ${isl.name} encendido! (+30 🪙 y gran zona cartografiada)`);
  renderPortModal(isl);
  updateHUD();
  saveState();
});

function closeAllModals() {
  elPortModal.classList.add('hidden');
  elMapModal.classList.add('hidden');
  elLogbookModal.classList.add('hidden');
  state.openPortId = null;
  state.modalOpen = false;
}

function openFullMap() {
  state.modalOpen = true;
  elMapPctTitle.textContent = `${getExploredPercent()}%`;
  drawFullMap();
  elMapModal.classList.remove('hidden');
}

function openLogbook() {
  state.modalOpen = true;
  elLogbookSummary.textContent = `Islas visitadas: ${state.visitedIslands.size}/${islandData.length} · Entregas completadas: ${state.deliveries} · Carta descubierta: ${getExploredPercent()}%`;
  elBottlesList.innerHTML = '';
  for (const b of BOTTLES) {
    const found = state.foundBottles.has(b.id);
    const div = document.createElement('div');
    div.className = `bottle-card ${found ? '' : 'locked'}`;
    div.innerHTML = found
      ? `<strong>🍾 ${b.title}</strong><p style="margin:4px 0 0;">${b.text}</p>`
      : `<strong>🍾 ${b.title}</strong><p style="margin:4px 0 0;"><em>Botella aún a la deriva en el archipiélago...</em></p>`;
    elBottlesList.appendChild(div);
  }
  elLogbookModal.classList.remove('hidden');
}

/** Calcula la eficiencia de la vela según el ángulo entre proa y viento */
function computeWindEfficiency(shipAngle, windAngle, keelLevel = 0) {
  // Ángulo relativo entre la dirección hacia la que navega el barco y de dónde viene el viento
  let diff = Math.abs(((shipAngle - windAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  // diff = 0 -> viento de popa (a favor); diff = PI -> viento de proa (en contra)
  const upwindMin = 0.34 + keelLevel * 0.11; // Con Quilla Nv.3 alcanza 0.67 incluso en contra
  if (diff > 2.45) {
    // Ceñida dura (contra el viento)
    return upwindMin;
  }
  if (diff > 1.0 && diff <= 2.45) {
    // Navegación al través / largo (punto óptimo de una vela)
    return 1.18;
  }
  // Viento en popa
  return 0.96;
}

// Dibujo de la rosa de los vientos pequeña en el HUD
function drawWindRose() {
  const w = windCanvas.width, h = windCanvas.height;
  const cx = w / 2, cy = h / 2, r = 34;
  wCtx.clearRect(0, 0, w, h);

  wCtx.fillStyle = '#f8f2e4';
  wCtx.beginPath(); wCtx.arc(cx, cy, r, 0, Math.PI * 2); wCtx.fill();
  wCtx.strokeStyle = '#9e8863';
  wCtx.lineWidth = 1.5;
  wCtx.stroke();

  wCtx.fillStyle = '#665845';
  wCtx.font = 'bold 9px "SF Mono", monospace';
  wCtx.textAlign = 'center';
  wCtx.textBaseline = 'middle';
  wCtx.fillText('N', cx, cy - r + 8);
  wCtx.fillText('S', cx, cy + r - 8);
  wCtx.fillText('E', cx + r - 8, cy);
  wCtx.fillText('O', cx - r + 8, cy);

  // Flecha azulada del viento
  wCtx.save();
  wCtx.translate(cx, cy);
  wCtx.rotate(state.wind.angle);
  wCtx.strokeStyle = '#2d7a8c';
  wCtx.lineWidth = 2.4;
  wCtx.beginPath();
  wCtx.moveTo(-18, 0); wCtx.lineTo(18, 0);
  wCtx.lineTo(11, -6); wCtx.moveTo(18, 0); wCtx.lineTo(11, 6);
  wCtx.stroke();
  wCtx.restore();

  // Pequeña flecha sepia de rumbo del barco
  wCtx.save();
  wCtx.translate(cx, cy);
  wCtx.rotate(state.ship.angle);
  wCtx.fillStyle = '#a83c2d';
  wCtx.beginPath();
  wCtx.moveTo(12, 0); wCtx.lineTo(-7, -4.5); wCtx.lineTo(-4, 0); wCtx.lineTo(-7, 4.5);
  wCtx.closePath();
  wCtx.fill();
  wCtx.restore();
}

// Dibujo de la Carta Completa (modal y PNG descargable)
function drawFullMap() {
  const w = fullMapCanvas.width;
  const h = fullMapCanvas.height;
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;

  fmCtx.fillStyle = '#d3e1da';
  fmCtx.fillRect(0, 0, w, h);

  // Líneas de rumbo (loxodromas)
  fmCtx.strokeStyle = 'rgba(44, 36, 27, 0.08)';
  fmCtx.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    fmCtx.beginPath();
    fmCtx.moveTo(w / 2, h / 2);
    fmCtx.lineTo(w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * w);
    fmCtx.stroke();
  }

  // Islas
  for (const isl of islandData) {
    fmCtx.beginPath();
    isl.outline.forEach((p, idx) => {
      if (idx === 0) fmCtx.moveTo(p.x * sx, p.y * sy);
      else fmCtx.lineTo(p.x * sx, p.y * sy);
    });
    fmCtx.closePath();
    fmCtx.fillStyle = '#d9cfa9';
    fmCtx.fill();
    fmCtx.strokeStyle = '#6e5c42';
    fmCtx.lineWidth = 1.2;
    fmCtx.stroke();

    if (isl.hasLighthouse && state.litLighthouses.has(isl.id)) {
      fmCtx.fillStyle = '#e09a2b';
      fmCtx.beginPath();
      fmCtx.arc(isl.x * sx, isl.y * sy, 5, 0, Math.PI * 2);
      fmCtx.fill();
    }

    fmCtx.fillStyle = '#2c241b';
    fmCtx.font = 'bold 10px Georgia, serif';
    fmCtx.textAlign = 'center';
    fmCtx.fillText(isl.name, isl.x * sx, isl.y * sy + isl.r * sy + 11);
  }

  // Niebla cartográfica en celdas no descubiertas
  const cw = w / FOG_COLS;
  const ch = h / FOG_ROWS;
  fmCtx.fillStyle = '#e8dec6';
  for (let r = 0; r < FOG_ROWS; r++) {
    for (let c = 0; c < FOG_COLS; c++) {
      if (!state.fog[r * FOG_COLS + c]) {
        fmCtx.fillRect(c * cw - 0.5, r * ch - 0.5, cw + 1, ch + 1);
      }
    }
  }

  // Marcador de destino del encargo activo
  if (state.activeContract) {
    const dest = islandData.find(i => i.id === state.activeContract.toId);
    if (dest) {
      fmCtx.strokeStyle = '#a83c2d';
      fmCtx.lineWidth = 2;
      fmCtx.beginPath();
      fmCtx.arc(dest.x * sx, dest.y * sy, 14, 0, Math.PI * 2);
      fmCtx.stroke();
    }
  }

  // Posición actual del bergantín
  fmCtx.fillStyle = '#a83c2d';
  fmCtx.beginPath();
  fmCtx.arc(state.ship.x * sx, state.ship.y * sy, 5, 0, Math.PI * 2);
  fmCtx.fill();
  fmCtx.strokeStyle = '#fff';
  fmCtx.lineWidth = 1.5;
  fmCtx.stroke();

  // Marco y cartela de título
  fmCtx.strokeStyle = '#6e583b';
  fmCtx.lineWidth = 2;
  fmCtx.strokeRect(8, 8, w - 16, h - 16);
  fmCtx.fillStyle = 'rgba(244, 236, 218, 0.9)';
  fmCtx.fillRect(16, 16, 250, 42);
  fmCtx.strokeStyle = '#9e845c';
  fmCtx.lineWidth = 1;
  fmCtx.strokeRect(16, 16, 250, 42);
  fmCtx.fillStyle = '#2c241b';
  fmCtx.font = 'bold 12px Georgia, serif';
  fmCtx.textAlign = 'left';
  fmCtx.fillText('CARTA DEL ARCHIPIÉLAGO', 26, 34);
  fmCtx.font = '10px "SF Mono", monospace';
  fmCtx.fillStyle = '#665845';
  fmCtx.fillText(`EXPLORADO: ${getExploredPercent()}% · FAROS: ${state.litLighthouses.size}/6`, 26, 49);
}

// Renderizado principal en tiempo real
function drawWorld(timeSec) {
  const vw = canvas.width;
  const vh = canvas.height;
  const camX = Math.max(0, Math.min(WORLD_W - vw, state.ship.x - vw / 2));
  const camY = Math.max(0, Math.min(WORLD_H - vh, state.ship.y - vh / 2));

  // Mar en pergamino aguamarina
  ctx.fillStyle = '#d2e2da';
  ctx.fillRect(0, 0, vw, vh);

  ctx.save();
  ctx.translate(-camX, -camY);

  // Cuadrícula cartográfica y líneas de latitud/longitud
  ctx.strokeStyle = 'rgba(44, 58, 56, 0.09)';
  ctx.lineWidth = 1;
  const gridStep = 240;
  for (let x = Math.floor(camX / gridStep) * gridStep; x <= camX + vw; x += gridStep) {
    ctx.beginPath(); ctx.moveTo(x, camY); ctx.lineTo(x, camY + vh); ctx.stroke();
  }
  for (let y = Math.floor(camY / gridStep) * gridStep; y <= camY + vh; y += gridStep) {
    ctx.beginPath(); ctx.moveTo(camX, y); ctx.lineTo(camX + vw, y); ctx.stroke();
  }

  // Estela de espuma del barco
  for (const w of state.wake) {
    ctx.fillStyle = `rgba(255, 252, 244, ${w.life * 0.65})`;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 2 + (1 - w.life) * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ballena cartográfica rodeando el Santuario de las Ballenas
  const whaleIsl = islandData.find(i => i.id === 'ballenas');
  if (whaleIsl) {
    const wx = whaleIsl.x + Math.cos(state.whaleAngle) * 235;
    const wy = whaleIsl.y + Math.sin(state.whaleAngle) * 235;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(state.whaleAngle + Math.PI / 2);
    ctx.fillStyle = 'rgba(54, 88, 102, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cola
    ctx.beginPath();
    ctx.moveTo(-22, 0); ctx.lineTo(-34, -9); ctx.lineTo(-30, 0); ctx.lineTo(-34, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Botellas con mensaje flotando
  for (const b of BOTTLES) {
    if (state.foundBottles.has(b.id)) continue;
    if (b.x < camX - 40 || b.x > camX + vw + 40 || b.y < camY - 40 || b.y > camY + vh + 40) continue;
    const bob = Math.sin(timeSec * 2.5 + b.x) * 3;
    ctx.strokeStyle = 'rgba(255, 250, 235, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(b.x, b.y + bob, 11 + Math.sin(timeSec * 3) * 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3c806c';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + bob, 6, 3.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c27a';
    ctx.fillRect(b.x + 3, b.y + bob - 4, 3, 3);
  }

  // Islas
  for (const isl of islandData) {
    if (isl.x + isl.r + 140 < camX || isl.x - isl.r - 140 > camX + vw ||
        isl.y + isl.r + 140 < camY || isl.y - isl.r - 140 > camY + vh) continue;

    // Halo de aguas someras turquesa
    ctx.beginPath();
    isl.outline.forEach((p, idx) => {
      const px = isl.x + (p.x - isl.x) * 1.15;
      const py = isl.y + (p.y - isl.y) * 1.15;
      if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(138, 198, 190, 0.42)';
    ctx.fill();

    // Tierra de la isla
    ctx.beginPath();
    isl.outline.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = '#e6d8b3';
    ctx.fill();
    ctx.strokeStyle = '#6e583b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Curva de nivel interior (relieve verde pergamino)
    ctx.beginPath();
    isl.outline.forEach((p, idx) => {
      const px = isl.x + (p.x - isl.x) * 0.68;
      const py = isl.y + (p.y - isl.y) * 0.68;
      if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = '#c8cfa1';
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 88, 59, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Muelle de atraque
    ctx.fillStyle = '#7c5636';
    ctx.beginPath();
    ctx.arc(isl.dock.x, isl.dock.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8f2e4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Faro si la isla tiene uno
    if (isl.hasLighthouse) {
      const lit = state.litLighthouses.has(isl.id);
      if (lit) {
        // Haz luminoso giratorio cálido
        ctx.save();
        ctx.translate(isl.x, isl.y - 12);
        ctx.rotate(timeSec * 0.9 + isl.seed);
        ctx.fillStyle = 'rgba(245, 200, 90, 0.24)';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(175, -28); ctx.lineTo(175, 28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = lit ? '#c74b36' : '#7a7266';
      ctx.fillRect(isl.x - 6, isl.y - 18, 12, 22);
      ctx.fillStyle = lit ? '#ffe594' : '#b8b0a2';
      ctx.beginPath();
      ctx.arc(isl.x, isl.y - 20, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nombre caligráfico de la isla
    ctx.fillStyle = '#2c241b';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(isl.name, isl.x, isl.y + isl.r + 22);
  }

  // Velero del jugador (bergantín en vista cenital con vela hinchada por el viento)
  ctx.save();
  ctx.translate(state.ship.x, state.ship.y);
  ctx.rotate(state.ship.angle);

  // Casco de madera
  ctx.fillStyle = '#6e4226';
  ctx.strokeStyle = '#2c1a0e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.quadraticCurveTo(8, 9, -15, 7);
  ctx.lineTo(-17, 0);
  ctx.lineTo(-15, -7);
  ctx.quadraticCurveTo(8, -9, 20, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cubierta
  ctx.fillStyle = '#c9a675';
  ctx.beginPath();
  ctx.ellipse(-1, 0, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vela desplegada según sailLevel
  if (state.ship.sailLevel > 0) {
    const belly = state.ship.sailLevel === 2 ? 12 : 7;
    ctx.fillStyle = '#fffbf0';
    ctx.strokeStyle = '#8c7858';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4, -14);
    ctx.quadraticCurveTo(4 + belly, 0, 4, 14);
    ctx.quadraticCurveTo(4 + belly * 0.35, 0, 4, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Niebla cartográfica en pergamino sobre las celdas aún no exploradas
  const cellW = WORLD_W / FOG_COLS;
  const cellH = WORLD_H / FOG_ROWS;
  const c0 = Math.max(0, Math.floor(camX / cellW));
  const c1 = Math.min(FOG_COLS - 1, Math.ceil((camX + vw) / cellW));
  const r0 = Math.max(0, Math.floor(camY / cellH));
  const r1 = Math.min(FOG_ROWS - 1, Math.ceil((camY + vh) / cellH));

  ctx.fillStyle = '#e8dec6';
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (!state.fog[r * FOG_COLS + c]) {
        ctx.fillRect(c * cellW - 1, r * cellH - 1, cellW + 2, cellH + 2);
      }
    }
  }

  ctx.restore();

  // Líneas suaves de viento en coordenadas de pantalla
  ctx.strokeStyle = 'rgba(45, 110, 122, 0.28)';
  ctx.lineWidth = 1.2;
  const wx = Math.cos(state.wind.angle);
  const wy = Math.sin(state.wind.angle);
  for (const st of state.windStreaks) {
    ctx.beginPath();
    ctx.moveTo(st.x, st.y);
    ctx.lineTo(st.x + wx * st.len, st.y + wy * st.len);
    ctx.stroke();
  }

  // Flecha brújula hacia el destino del encargo activo si está fuera de pantalla
  if (state.activeContract) {
    const dest = islandData.find(i => i.id === state.activeContract.toId);
    if (dest) {
      const dx = dest.x - state.ship.x;
      const dy = dest.y - state.ship.y;
      if (Math.hypot(dx, dy) > 360) {
        const ang = Math.atan2(dy, dx);
        const ix = vw / 2 + Math.cos(ang) * Math.min(vw * 0.42, 280);
        const iy = vh / 2 + Math.sin(ang) * Math.min(vh * 0.40, 210);
        ctx.save();
        ctx.translate(ix, iy);
        ctx.rotate(ang);
        ctx.fillStyle = '#a83c2d';
        ctx.beginPath();
        ctx.moveTo(11, 0); ctx.lineTo(-7, -6); ctx.lineTo(-4, 0); ctx.lineTo(-7, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

// Eventos de botones y teclado
document.getElementById('btn-audio').addEventListener('click', e => {
  const on = audio.toggle();
  e.target.textContent = on ? '🔊 AUDIO: ON' : '🔇 AUDIO: OFF';
});

document.getElementById('btn-map').addEventListener('click', openFullMap);
document.getElementById('btn-close-map').addEventListener('click', closeAllModals);
document.getElementById('btn-logbook').addEventListener('click', openLogbook);
document.getElementById('btn-close-logbook').addEventListener('click', closeAllModals);
document.getElementById('btn-close-port').addEventListener('click', closeAllModals);

document.getElementById('btn-export-map').addEventListener('click', () => {
  drawFullMap();
  const a = document.createElement('a');
  a.download = `carta-archipielago-${getExploredPercent()}pct.png`;
  a.href = fullMapCanvas.toDataURL('image/png');
  a.click();
});

document.getElementById('btn-sail-up').addEventListener('click', () => {
  state.ship.sailLevel = Math.min(2, state.ship.sailLevel + 1);
  updateHUD();
});
document.getElementById('btn-sail-down').addEventListener('click', () => {
  state.ship.sailLevel = Math.max(0, state.ship.sailLevel - 1);
  updateHUD();
});

elDockActionBtn.addEventListener('click', () => {
  if (state.nearIsland && !state.modalOpen) openPort(state.nearIsland);
});

document.getElementById('btn-reset').addEventListener('click', () => {
  if (!confirm('¿Empezar una nueva travesía desde Puerto Albor?')) return;
  localStorage.removeItem(SAVE_KEY);
  location.reload();
});

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    closeAllModals();
    return;
  }
  if (k === 'm') {
    if (!elMapModal.classList.contains('hidden')) closeAllModals();
    else if (!state.modalOpen) openFullMap();
    return;
  }
  if (k === 'b') {
    if (!elLogbookModal.classList.contains('hidden')) closeAllModals();
    else if (!state.modalOpen) openLogbook();
    return;
  }
  if (state.modalOpen) return;

  state.keys.add(k);
  if (k === 'w' || k === 'arrowup') {
    state.ship.sailLevel = Math.min(2, state.ship.sailLevel + 1);
    updateHUD();
  } else if (k === 's' || k === 'arrowdown') {
    state.ship.sailLevel = Math.max(0, state.ship.sailLevel - 1);
    updateHUD();
  } else if (k === 'e' || k === ' ') {
    e.preventDefault();
    if (state.nearIsland) openPort(state.nearIsland);
  }
});

window.addEventListener('keyup', e => state.keys.delete(e.key.toLowerCase()));

// Bucle principal
let lastTime = performance.now();
let saveAccum = 0;

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now / 1000;

  if (!state.modalOpen) {
    // Giro suave del viento
    state.wind.changeTimer -= dt;
    if (state.wind.changeTimer <= 0) {
      state.wind.changeTimer = 14 + Math.random() * 14;
      state.wind.targetAngle += (Math.random() - 0.5) * 1.1;
    }
    state.wind.angle += (state.wind.targetAngle - state.wind.angle) * dt * 0.25;

    // Timón
    const turnRate = (1.65 + state.upgrades.rudder * 0.32) * dt;
    if (state.keys.has('a') || state.keys.has('arrowleft')) state.ship.angle -= turnRate;
    if (state.keys.has('d') || state.keys.has('arrowright')) state.ship.angle += turnRate;

    // Velocidad de vela según viento y mejoras
    const windEff = computeWindEfficiency(state.ship.angle, state.wind.angle, state.upgrades.keel);
    const maxSpeed = 138 * (1 + state.upgrades.sails * 0.18);
    const targetSpeed = maxSpeed * SAIL_FACTORS[state.ship.sailLevel] * windEff;
    state.ship.speed += (targetSpeed - state.ship.speed) * Math.min(1, dt * 2.4);

    // Avanzar posición y evitar entrar en tierra firme de las islas
    const nextX = Math.max(40, Math.min(WORLD_W - 40, state.ship.x + Math.cos(state.ship.angle) * state.ship.speed * dt));
    const nextY = Math.max(40, Math.min(WORLD_H - 40, state.ship.y + Math.sin(state.ship.angle) * state.ship.speed * dt));

    let blocked = false;
    for (const isl of islandData) {
      const d = Math.hypot(nextX - isl.x, nextY - isl.y);
      if (d < isl.r * 1.04) {
        blocked = true;
        // Empuje suave hacia fuera de la costa
        const pushAng = Math.atan2(state.ship.y - isl.y, state.ship.x - isl.x);
        state.ship.x = isl.x + Math.cos(pushAng) * (isl.r * 1.06);
        state.ship.y = isl.y + Math.sin(pushAng) * (isl.r * 1.06);
        state.ship.speed *= 0.35;
        break;
      }
    }
    if (!blocked) {
      state.ship.x = nextX;
      state.ship.y = nextY;
    }

    // Despejar niebla cartográfica alrededor del barco
    const spyRadius = 250 + state.upgrades.spyglass * 65;
    revealFog(state.ship.x, state.ship.y, spyRadius);

    // Estela
    if (state.ship.speed > 18 && Math.random() < 0.45) {
      state.wake.push({
        x: state.ship.x - Math.cos(state.ship.angle) * 16,
        y: state.ship.y - Math.sin(state.ship.angle) * 16,
        life: 1.0
      });
    }
    for (let i = state.wake.length - 1; i >= 0; i--) {
      state.wake[i].life -= dt * 0.7;
      if (state.wake[i].life <= 0) state.wake.splice(i, 1);
    }

    // Mover líneas de viento
    const wx = Math.cos(state.wind.angle) * 68 * dt;
    const wy = Math.sin(state.wind.angle) * 68 * dt;
    for (const st of state.windStreaks) {
      st.x = (st.x + wx + canvas.width) % canvas.width;
      st.y = (st.y + wy + canvas.height) % canvas.height;
    }

    // Ballena y canto
    state.whaleAngle = (state.whaleAngle + dt * 0.14) % (Math.PI * 2);
    if (state.whaleSongCooldown > 0) state.whaleSongCooldown -= dt;
    const whaleIsl = islandData.find(i => i.id === 'ballenas');
    if (whaleIsl && state.whaleSongCooldown <= 0 && Math.hypot(state.ship.x - whaleIsl.x, state.ship.y - whaleIsl.y) < 380) {
      audio.playWhale();
      state.whaleSongCooldown = 14;
    }

    // Recoger botellas cercanas
    for (const b of BOTTLES) {
      if (state.foundBottles.has(b.id)) continue;
      if (Math.hypot(state.ship.x - b.x, state.ship.y - b.y) < 34) {
        state.foundBottles.add(b.id);
        state.coins += 15;
        audio.playBottle();
        showToast(`🍾 ${b.title} encontrada (+15 🪙). Léela en Bitácora (B).`);
        updateHUD();
        saveState();
      }
    }

    // Comprobar proximidad a muelles
    let nearest = null;
    for (const isl of islandData) {
      if (Math.hypot(state.ship.x - isl.dock.x, state.ship.y - isl.dock.y) < 88) {
        nearest = isl;
        break;
      }
    }
    state.nearIsland = nearest;
    if (nearest) {
      elDockPromptText.textContent = `Muelle de ${nearest.name}`;
      elDockPrompt.classList.remove('hidden');
    } else {
      elDockPrompt.classList.add('hidden');
    }

    // Actualizar lecturas de velocidad y audio
    const knots = (state.ship.speed / 16).toFixed(1);
    const effPct = Math.round(windEff * 100);
    elSpeed.textContent = `${knots} nudos · Viento ${effPct}%`;
    audio.updateSailing(state.ship.speed / 160, SAIL_FACTORS[state.ship.sailLevel]);

    saveAccum += dt;
    if (saveAccum >= 4) {
      saveAccum = 0;
      elExplored.textContent = `${getExploredPercent()}%`;
      saveState();
    }
  }

  drawWorld(timeSec);
  drawWindRose();
  requestAnimationFrame(tick);
}

// Arranque
if (!loadState()) {
  revealFog(state.ship.x, state.ship.y, 340);
}
updateHUD();
requestAnimationFrame(tick);
