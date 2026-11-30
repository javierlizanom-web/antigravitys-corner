// ESTACIÓN ECO-7 — Controlador principal (Actos I y II: Noches 1–7, SSTV, Magnetófono y 3 Finales)

const SAVE_KEY = 'estacion-eco7-save-v2';
const LOCK_THRESHOLD = 0.72;
const RECORD_SECONDS = 2.4;

const state = {
  nightIndex: 0,
  dishAz: 65,
  dishEl: 52,
  targetAz: 65,
  targetEl: 52,
  tunedFreq: 1408.20,
  bwKey: 'medium',
  capturedIds: new Set(),
  decodedSstvIds: new Set(),
  selectedSstvId: null,
  selectedTapeId: null,
  slips: [],
  recording: false,
  recordProgress: 0,
  simClockSec: 2 * 3600 + 14 * 60,
  keys: new Set(),
  chosenEnding: null,
  crtMode: 'spectrum'
};

// Elementos DOM
const elNightBadge = document.getElementById('night-badge');
const elDateBadge = document.getElementById('date-badge');
const elUtcClock = document.getElementById('utc-clock');
const elAudioBtn = document.getElementById('btn-audio');
const elVolSlider = document.getElementById('vol-slider');
const elResetBtn = document.getElementById('btn-reset');

const elRadarCanvas = document.getElementById('radar-canvas');
const elScopeCanvas = document.getElementById('scope-canvas');
const elWaterfallCanvas = document.getElementById('waterfall-canvas');
const elSstvCanvas = document.getElementById('sstv-canvas');

const elMotorStatus = document.getElementById('motor-status');
const elAzReadout = document.getElementById('az-readout');
const elElReadout = document.getElementById('el-readout');
const elNightTitle = document.getElementById('night-title');
const elNightBriefing = document.getElementById('night-briefing');
const elProgressCount = document.getElementById('progress-count');
const elSignalChecklist = document.getElementById('signal-checklist');

const elLockIndicator = document.getElementById('lock-indicator');
const elDecoderStream = document.getElementById('decoder-stream');
const elFreqReadout = document.getElementById('freq-readout');
const elFreqSlider = document.getElementById('freq-slider');
const elSnrPercent = document.getElementById('snr-percent');
const elSnrBar = document.getElementById('snr-bar');
const elRecordBtn = document.getElementById('btn-record');
const elRecProgress = document.getElementById('rec-progress');
const elNextNightBtn = document.getElementById('btn-next-night');

const elCrtPanelSpectrum = document.getElementById('crt-panel-spectrum');
const elCrtPanelSstv = document.getElementById('crt-panel-sstv');
const elSstvLed = document.getElementById('sstv-led');
const elSstvTitleTag = document.getElementById('sstv-title-tag');
const elSstvGallery = document.getElementById('sstv-gallery');
const elSstvCaption = document.getElementById('sstv-caption');
const elSstvRescanBtn = document.getElementById('btn-sstv-rescan');
const elSstvPngBtn = document.getElementById('btn-sstv-png');
const elTransmitterPanel = document.getElementById('transmitter-panel');

const elSlipsFeed = document.getElementById('slips-feed');
const elEmptyFeed = document.getElementById('empty-feed');
const elManualHints = document.getElementById('manual-hints');

const elReelLeft = document.getElementById('reel-left');
const elReelRight = document.getElementById('reel-right');
const elTapeReadout = document.getElementById('tape-readout');
const elTapeList = document.getElementById('tape-list');
const elTapeFwdBtn = document.getElementById('btn-tape-fwd');
const elTapeRevBtn = document.getElementById('btn-tape-rev');

const elFinaleModal = document.getElementById('finale-modal');
const elFinaleStamp = document.getElementById('finale-stamp');
const elFinaleTitle = document.getElementById('finale-title');
const elFinaleP1 = document.getElementById('finale-p1');
const elFinaleP2 = document.getElementById('finale-p2');
const elFinaleNote = document.getElementById('finale-note');
const elCloseFinaleBtn = document.getElementById('btn-close-finale');

const audio = new RadioAudioEngine();
const crt = new CRTRenderer(elScopeCanvas, elWaterfallCanvas, elRadarCanvas);
const sstv = new SSTVDecoder(elSstvCanvas);

function getCurrentNight() {
  return NIGHTS[Math.max(0, Math.min(NIGHTS.length - 1, state.nightIndex))];
}

function saveState() {
  try {
    const payload = {
      nightIndex: state.nightIndex,
      dishAz: state.dishAz,
      dishEl: state.dishEl,
      tunedFreq: state.tunedFreq,
      bwKey: state.bwKey,
      capturedIds: Array.from(state.capturedIds),
      decodedSstvIds: Array.from(state.decodedSstvIds),
      slips: state.slips,
      chosenEnding: state.chosenEnding
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch (_) {}
}

function loadState() {
  try {
    // Migrar si existía partida del Acto I (v1)
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('estacion-eco7-save-v1');
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.nightIndex === 'number') state.nightIndex = Math.max(0, Math.min(NIGHTS.length - 1, data.nightIndex));
    if (typeof data.dishAz === 'number') state.dishAz = state.targetAz = data.dishAz;
    if (typeof data.dishEl === 'number') state.dishEl = state.targetEl = data.dishEl;
    if (typeof data.tunedFreq === 'number') state.tunedFreq = data.tunedFreq;
    if (typeof data.bwKey === 'string') state.bwKey = data.bwKey;
    if (Array.isArray(data.capturedIds)) state.capturedIds = new Set(data.capturedIds);
    if (Array.isArray(data.decodedSstvIds)) state.decodedSstvIds = new Set(data.decodedSstvIds);
    if (Array.isArray(data.slips)) state.slips = data.slips;
    if (typeof data.chosenEnding === 'string') state.chosenEnding = data.chosenEnding;
  } catch (_) {}
}

function formatClock(secTotal) {
  const s = Math.floor(secTotal) % 86400;
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function setFreq(val, silent = false) {
  const clamped = Math.max(1400, Math.min(1440, Math.round(val * 100) / 100));
  if (Math.abs(clamped - state.tunedFreq) > 0.001) {
    state.tunedFreq = clamped;
    elFreqSlider.value = clamped.toFixed(2);
    elFreqReadout.innerHTML = `${clamped.toFixed(2)} <small>MHz</small>`;
    if (!silent) audio.playTick();
  }
}

function setBandwidth(bwKey) {
  state.bwKey = bwKey;
  document.querySelectorAll('#bw-buttons .hw-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.bw === bwKey);
  });
  audio.playSwitch(true);
  saveState();
}

function setCrtMode(mode) {
  state.crtMode = mode;
  document.querySelectorAll('[data-crt]').forEach(b => b.classList.toggle('active', b.dataset.crt === mode));
  elCrtPanelSpectrum.classList.toggle('hidden', mode !== 'spectrum');
  elCrtPanelSstv.classList.toggle('hidden', mode !== 'sstv');
  if (mode === 'sstv') {
    elSstvLed.classList.remove('led-amber');
  }
}

function activateTab(tabName) {
  document.querySelectorAll('.tab-bar .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabName}`));
}

function renderNightUI() {
  const night = getCurrentNight();
  elNightBadge.textContent = `NOCHE ${night.number} / ${NIGHTS.length}`;
  elDateBadge.textContent = night.date;
  elNightTitle.textContent = `NOCHE ${night.number} · ${night.title}`;
  elNightBriefing.textContent = night.briefing;

  let doneCount = 0;
  elSignalChecklist.innerHTML = '';
  for (const sig of night.signals) {
    const done = state.capturedIds.has(sig.id);
    if (done) doneCount++;
    const li = document.createElement('li');
    li.className = done ? 'done' : '';
    const displayName = done
      ? `${sig.catalogCode} · ${sig.name}`
      : (sig.catalogCode === 'NO-CAT' ? '??? · SEÑAL NO CATALOGADA' : `${sig.catalogCode} · ${sig.name}`);
    li.innerHTML = `<span>${displayName}</span><span class="sig-status">${done ? 'ARCHIVADA ✓' : 'PENDIENTE'}</span>`;
    elSignalChecklist.appendChild(li);
  }

  elProgressCount.textContent = `${doneCount}/${night.signals.length}`;

  const allDone = doneCount === night.signals.length;
  if (allDone && state.nightIndex < NIGHTS.length - 1) {
    elNextNightBtn.classList.remove('hidden');
  } else {
    elNextNightBtn.classList.add('hidden');
  }

  // Mostrar el Emisor de 50 kW en la Noche 7 al capturar la portadora final (o si ya está en Noche 7)
  const showTx = Boolean(night.isFinaleNight && (allDone || state.chosenEnding));
  elTransmitterPanel.classList.toggle('hidden', !showTx);

  elManualHints.innerHTML = '';
  for (const h of night.hints) {
    const li = document.createElement('li');
    li.textContent = h;
    elManualHints.appendChild(li);
  }

  document.querySelectorAll('#bw-buttons .hw-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.bw === state.bwKey);
  });

  elFreqSlider.value = state.tunedFreq.toFixed(2);
  elFreqReadout.innerHTML = `${state.tunedFreq.toFixed(2)} <small>MHz</small>`;
}

function renderSlips() {
  elSlipsFeed.innerHTML = '';
  if (state.slips.length === 0) {
    elSlipsFeed.appendChild(elEmptyFeed);
    elEmptyFeed.classList.remove('hidden');
    return;
  }

  for (let i = state.slips.length - 1; i >= 0; i--) {
    const s = state.slips[i];
    const div = document.createElement('article');
    div.className = `slip ${s.isAnomaly ? 'slip-anomaly' : ''}`;
    div.innerHTML = `
      <div class="slip-head">
        <span>NOCHE ${s.night} · ${s.catalogCode}</span>
        <span>${s.timeStr} UTC</span>
      </div>
      <div class="slip-title">${s.decodedTitle}</div>
      <div class="slip-meta">${s.name} · ${s.freq.toFixed(2)} MHz · AZ ${s.az}° / EL ${s.el}°</div>
      <div class="slip-body">${s.decodedBody}</div>
      <div class="slip-note">«${s.logNote}»</div>
    `;
    elSlipsFeed.appendChild(div);
  }
}

function renderSstvGallery() {
  elSstvGallery.innerHTML = '';
  const ids = Array.from(state.decodedSstvIds);
  if (ids.length === 0) {
    elSstvGallery.innerHTML = '<span class="sstv-empty">Aún no hay imágenes SSTV decodificadas (Noches 4–6).</span>';
    elSstvRescanBtn.disabled = true;
    elSstvPngBtn.disabled = true;
    return;
  }

  ids.forEach(id => {
    const meta = SSTV_IMAGES[id];
    if (!meta) return;
    const btn = document.createElement('button');
    btn.className = `hw-btn ${state.selectedSstvId === id ? 'active' : ''}`;
    btn.textContent = meta.title.split('·')[0].trim();
    btn.addEventListener('click', () => loadSstvImage(id, 0.94));
    elSstvGallery.appendChild(btn);
  });

  elSstvRescanBtn.disabled = !state.selectedSstvId;
  elSstvPngBtn.disabled = !state.selectedSstvId;
}

function loadSstvImage(imageId, snr = 0.94) {
  const meta = SSTV_IMAGES[imageId];
  if (!meta) return;
  state.selectedSstvId = imageId;
  elSstvTitleTag.textContent = `${meta.title} · ${meta.subtitle}`;
  elSstvCaption.textContent = 'Escaneando subportadora línea a línea...';
  renderSstvGallery();
  sstv.startDecode(imageId, snr, () => {
    elSstvCaption.textContent = meta.caption;
  });
}

function renderTapeList() {
  elTapeList.innerHTML = '';
  if (state.slips.length === 0) {
    elTapeList.innerHTML = '<div class="empty-feed">Todavía no hay cintas magnéticas grabadas.</div>';
    elTapeFwdBtn.disabled = true;
    elTapeRevBtn.disabled = true;
    return;
  }

  for (let i = state.slips.length - 1; i >= 0; i--) {
    const slip = state.slips[i];
    const div = document.createElement('div');
    div.className = `tape-item ${state.selectedTapeId === slip.id ? 'selected' : ''}`;
    div.innerHTML = `
      <span><b>N${slip.night}</b> · ${slip.name}</span>
      <span class="tape-badge">${slip.hasReverseSecret ? 'REV?' : slip.freq.toFixed(2) + ' MHz'}</span>
    `;
    div.addEventListener('click', () => {
      state.selectedTapeId = slip.id;
      elTapeReadout.textContent = `CINTA CARGADA: ${slip.name} (${slip.freq.toFixed(2)} MHz). Pulsa FWD o REV.`;
      elTapeFwdBtn.disabled = false;
      elTapeRevBtn.disabled = false;
      audio.playTick();
      renderTapeList();
    });
    elTapeList.appendChild(div);
  }
}

let tapeStopTimer = null;
function playSelectedTape(reversed) {
  const slip = state.slips.find(s => s.id === state.selectedTapeId);
  if (!slip) return;

  elReelLeft.classList.remove('spin-fwd', 'spin-rev');
  elReelRight.classList.remove('spin-fwd', 'spin-rev');
  const cls = reversed ? 'spin-rev' : 'spin-fwd';
  elReelLeft.classList.add(cls);
  elReelRight.classList.add(cls);

  audio.playTapeSnippet(reversed);

  if (reversed && slip.hasReverseSecret && slip.reversedDecoded) {
    elTapeReadout.textContent = `◀ [INVERSO] ${slip.reversedDecoded}`;
  } else if (reversed) {
    elTapeReadout.textContent = `◀ [INVERSO] Reproduciendo "${slip.name}" hacia atrás... Solo ruido y armónicos invertidos.`;
  } else {
    elTapeReadout.textContent = `▶ [DIRECTO] ${slip.decodedTitle} — ${slip.freq.toFixed(2)} MHz.`;
  }

  if (tapeStopTimer) clearTimeout(tapeStopTimer);
  tapeStopTimer = setTimeout(() => {
    elReelLeft.classList.remove('spin-fwd', 'spin-rev');
    elReelRight.classList.remove('spin-fwd', 'spin-rev');
  }, 1350);
}

function showEnding(endingKey) {
  const end = ENDINGS[endingKey];
  if (!end) return;
  state.chosenEnding = endingKey;
  saveState();

  audio.playTransmitBurst(endingKey);

  elFinaleStamp.textContent = end.stamp;
  elFinaleTitle.textContent = end.title;
  elFinaleP1.textContent = end.p1;
  elFinaleP2.textContent = end.p2;
  elFinaleNote.textContent = end.note;
  elFinaleModal.classList.remove('hidden');
}

function completeCapture(sig, snr) {
  state.recording = false;
  state.recordProgress = 0;
  elRecProgress.style.width = '0%';

  if (!state.capturedIds.has(sig.id)) {
    state.capturedIds.add(sig.id);
    const night = getCurrentNight();
    state.slips.push({
      night: night.number,
      id: sig.id,
      catalogCode: sig.catalogCode,
      name: sig.name,
      freq: sig.freq,
      az: sig.az,
      el: sig.el,
      timeStr: formatClock(state.simClockSec),
      decodedTitle: sig.decodedTitle,
      decodedBody: sig.decodedBody,
      logNote: sig.logNote,
      isAnomaly: sig.catalogCode === 'NO-CAT',
      hasReverseSecret: Boolean(sig.hasReverseSecret),
      reversedDecoded: sig.reversedDecoded || null
    });

    audio.playLockChime();
    setTimeout(() => audio.playPrinterBurst(), 240);

    // Si es una portadora SSTV, desbloquear e iniciar el barrido visual automáticamente
    if (sig.sstvId && SSTV_IMAGES[sig.sstvId]) {
      state.decodedSstvIds.add(sig.sstvId);
      elSstvLed.classList.add('led-amber');
      setCrtMode('sstv');
      loadSstvImage(sig.sstvId, snr);
    }

    activateTab('slips');
    renderSlips();
    renderTapeList();
    renderSstvGallery();
    renderNightUI();
    saveState();
  }
}

// Interacción con el Radar Celeste
let radarDragging = false;
function updateTargetFromRadarEvent(e) {
  const rect = elRadarCanvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (elRadarCanvas.width / rect.width);
  const y = (e.clientY - rect.top) * (elRadarCanvas.height / rect.height);
  const cx = elRadarCanvas.width / 2;
  const cy = elRadarCanvas.height / 2;
  const maxR = Math.min(elRadarCanvas.width, elRadarCanvas.height) * 0.43;

  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.min(maxR, Math.hypot(dx, dy));

  let az = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;
  if (az < 0) az += 360;
  const el = Math.max(5, Math.min(90, 90 - (dist / maxR) * 90));

  state.targetAz = az;
  state.targetEl = el;
}

elRadarCanvas.addEventListener('pointerdown', e => {
  radarDragging = true;
  elRadarCanvas.setPointerCapture(e.pointerId);
  updateTargetFromRadarEvent(e);
  audio.playTick();
});
elRadarCanvas.addEventListener('pointermove', e => {
  if (radarDragging) updateTargetFromRadarEvent(e);
});
elRadarCanvas.addEventListener('pointerup', () => { radarDragging = false; });

// Eventos de botones
elAudioBtn.addEventListener('click', () => {
  const on = audio.toggle();
  elAudioBtn.innerHTML = `<span class="led ${on ? 'led-on' : ''}" id="audio-led"></span> AUDIO: ${on ? 'ON' : 'OFF'}`;
});

elVolSlider.addEventListener('input', () => audio.setVolume(Number(elVolSlider.value) / 100));
elFreqSlider.addEventListener('input', () => setFreq(Number(elFreqSlider.value), true));

document.querySelector('.tuner-deck').addEventListener('wheel', e => {
  e.preventDefault();
  const step = e.shiftKey ? 0.5 : 0.05;
  setFreq(state.tunedFreq + (e.deltaY < 0 ? step : -step));
}, { passive: false });

document.querySelectorAll('[data-freq]').forEach(btn => {
  btn.addEventListener('click', () => {
    setFreq(state.tunedFreq + Number(btn.dataset.freq));
    saveState();
  });
});

document.querySelectorAll('#bw-buttons .hw-btn').forEach(btn => {
  btn.addEventListener('click', () => setBandwidth(btn.dataset.bw));
});

document.querySelectorAll('[data-slew]').forEach(btn => {
  btn.addEventListener('click', () => {
    const dir = btn.dataset.slew;
    if (dir === 'az+') state.targetAz = (state.targetAz + 5) % 360;
    if (dir === 'az-') state.targetAz = (state.targetAz + 355) % 360;
    if (dir === 'el+') state.targetEl = Math.min(90, state.targetEl + 4);
    if (dir === 'el-') state.targetEl = Math.max(5, state.targetEl - 4);
    audio.playTick();
  });
});

document.querySelectorAll('.tab-bar .tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activateTab(btn.dataset.tab);
    audio.playTick();
  });
});

document.querySelectorAll('[data-crt]').forEach(btn => {
  btn.addEventListener('click', () => {
    setCrtMode(btn.dataset.crt);
    audio.playTick();
  });
});

elSstvRescanBtn.addEventListener('click', () => {
  if (state.selectedSstvId) loadSstvImage(state.selectedSstvId, 0.94);
});

elSstvPngBtn.addEventListener('click', () => {
  sstv.exportPNG();
  audio.playTick();
});

elTapeFwdBtn.addEventListener('click', () => playSelectedTape(false));
elTapeRevBtn.addEventListener('click', () => playSelectedTape(true));

document.querySelectorAll('[data-ending]').forEach(btn => {
  btn.addEventListener('click', () => showEnding(btn.dataset.ending));
});

elRecordBtn.addEventListener('click', () => {
  if (!elRecordBtn.disabled && !state.recording) {
    state.recording = true;
    state.recordProgress = 0;
    audio.playSwitch(true);
  }
});

elNextNightBtn.addEventListener('click', () => {
  if (state.nightIndex < NIGHTS.length - 1) {
    state.nightIndex++;
    state.recording = false;
    state.recordProgress = 0;
    setCrtMode('spectrum');
    crt.clearWaterfall();
    audio.playLockChime();
    renderNightUI();
    saveState();
  }
});

elResetBtn.addEventListener('click', () => {
  if (!confirm('¿Reiniciar todas las cintas, imágenes SSTV y volver a la Noche 1?')) return;
  localStorage.removeItem(SAVE_KEY);
  localStorage.removeItem('estacion-eco7-save-v1');
  state.nightIndex = 0;
  state.dishAz = state.targetAz = 65;
  state.dishEl = state.targetEl = 52;
  state.tunedFreq = 1408.20;
  state.bwKey = 'medium';
  state.capturedIds.clear();
  state.decodedSstvIds.clear();
  state.selectedSstvId = null;
  state.selectedTapeId = null;
  state.slips = [];
  state.recording = false;
  state.recordProgress = 0;
  state.chosenEnding = null;
  setCrtMode('spectrum');
  crt.clearWaterfall();
  sstv.drawIdle();
  renderNightUI();
  renderSlips();
  renderTapeList();
  renderSstvGallery();
});

elCloseFinaleBtn.addEventListener('click', () => elFinaleModal.classList.add('hidden'));

// Controles de teclado
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  state.keys.add(k);

  if (k === 'arrowleft') {
    e.preventDefault();
    setFreq(state.tunedFreq - (e.shiftKey ? 0.5 : 0.05));
  } else if (k === 'arrowright') {
    e.preventDefault();
    setFreq(state.tunedFreq + (e.shiftKey ? 0.5 : 0.05));
  } else if (k === '1') {
    setBandwidth('wide');
  } else if (k === '2') {
    setBandwidth('medium');
  } else if (k === '3') {
    setBandwidth('narrow');
  } else if (k === ' ') {
    e.preventDefault();
    if (!elRecordBtn.disabled && !state.recording) {
      state.recording = true;
      state.recordProgress = 0;
      audio.playSwitch(true);
    }
  }
});

window.addEventListener('keyup', e => state.keys.delete(e.key.toLowerCase()));

// Bucle principal de simulación (60 FPS)
let lastTime = performance.now();
let waterfallAccum = 0;
let sstvChirpAccum = 0;

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now / 1000;

  state.simClockSec += dt * 4;
  elUtcClock.textContent = formatClock(state.simClockSec);

  const slewKeySpeed = 42 * dt;
  if (state.keys.has('a')) state.targetAz = (state.targetAz - slewKeySpeed + 360) % 360;
  if (state.keys.has('d')) state.targetAz = (state.targetAz + slewKeySpeed) % 360;
  if (state.keys.has('w')) state.targetEl = Math.min(90, state.targetEl + slewKeySpeed * 0.7);
  if (state.keys.has('s')) state.targetEl = Math.max(5, state.targetEl - slewKeySpeed * 0.7);

  let dAz = ((state.targetAz - state.dishAz + 540) % 360) - 180;
  let dEl = state.targetEl - state.dishEl;
  const motorSpeed = 58 * dt;
  let isSlewing = false;

  if (Math.abs(dAz) > 0.15) {
    const step = Math.sign(dAz) * Math.min(Math.abs(dAz), motorSpeed);
    state.dishAz = (state.dishAz + step + 360) % 360;
    isSlewing = true;
  } else {
    state.dishAz = state.targetAz;
  }

  if (Math.abs(dEl) > 0.15) {
    const step = Math.sign(dEl) * Math.min(Math.abs(dEl), motorSpeed * 0.8);
    state.dishEl += step;
    isSlewing = true;
  } else {
    state.dishEl = state.targetEl;
  }

  elMotorStatus.textContent = isSlewing ? 'GIRANDO MOTOR...' : 'EN POSICIÓN';
  elMotorStatus.classList.toggle('slewing', isSlewing);
  elAzReadout.textContent = `${state.dishAz.toFixed(1).padStart(5, '0')}°`;
  elElReadout.textContent = `${state.dishEl.toFixed(1).padStart(4, '0')}°`;

  const night = getCurrentNight();
  const reception = evaluateReception(night, state.dishAz, state.dishEl, state.tunedFreq, state.bwKey, timeSec);
  const best = reception.strongest;
  const snr = best ? best.snr : 0;
  const snrPct = Math.round(snr * 100);

  elSnrPercent.textContent = `${snrPct}%`;
  elSnrBar.style.width = `${snrPct}%`;

  const locked = best && snr >= LOCK_THRESHOLD;
  const alreadyCaptured = locked && state.capturedIds.has(best.signal.id);

  if (locked) {
    elLockIndicator.textContent = alreadyCaptured
      ? `PORTADORA ARCHIVADA (${best.signal.catalogCode})`
      : '● PORTADORA BLOQUEADA';
    elLockIndicator.classList.add('locked');
  } else if (best && snr > 0.25) {
    elLockIndicator.textContent = 'SEÑAL DÉBIL · AFINAR';
    elLockIndicator.classList.remove('locked');
  } else {
    elLockIndicator.textContent = 'SIN PORTADORA';
    elLockIndicator.classList.remove('locked');
  }

  // Decodificador CW / Telemetría en vivo
  if (best && snr >= 0.48) {
    const s = best.signal;
    const clean = snr >= LOCK_THRESHOLD;
    elDecoderStream.classList.toggle('active', clean);
    if (s.type === 'morse' && s.morseText) {
      const txt = s.morseText + '   ';
      const idx = Math.floor(timeSec * 2.2) % txt.length;
      const windowStr = (txt + txt).slice(idx, idx + 22);
      elDecoderStream.textContent = clean
        ? `CW: ${windowStr}`
        : `CW (RUIDO): ${windowStr.replace(/[AEIOU]/g, '·')}`;
    } else if (s.type === 'primes') {
      const seq = ['2', '3', '5', '7', '11'];
      const activeIdx = Math.floor(timeSec * 1.4) % seq.length;
      const line = seq.map((n, i) => (i === activeIdx ? `[${n}]` : n)).join(' · ');
      elDecoderStream.textContent = clean
        ? `PULSOS PRIMOS: ${line}`
        : `PULSOS PERIÓDICOS · AFINAR PORTADORA`;
    } else if (s.type === 'pulsar') {
      const beat = best.envelope > 0.4 ? '●' : '○';
      elDecoderStream.textContent = `${beat} PÚLSAR DETECTADO · PERÍODO ≈ ${s.period.toFixed(3)} s`;
    } else if (s.type === 'sstv') {
      elDecoderStream.textContent = clean
        ? 'SUBPORTADORA SSTV (1200–2300 Hz) · GRABA PARA VER IMAGEN'
        : 'GORJEO SSTV DÉBIL · REDUCE ANCHO DE BANDA';
    } else if (s.type === 'fsk') {
      const bits = Math.floor(timeSec * 17).toString(2).padStart(12, '0').slice(-12);
      elDecoderStream.textContent = `FSK TELEMETRÍA: ${bits} · ${s.catalogCode}`;
    } else {
      elDecoderStream.textContent = clean
        ? `ARMÓNICO COHERENTE · ${s.freq.toFixed(2)} MHz`
        : 'PORTADORA ARMÓNICA DÉBIL · AFINAR';
    }
  } else {
    elDecoderStream.classList.remove('active');
    elDecoderStream.textContent = '--- ESPERANDO PORTADORA COHERENTE ---';
  }

  elRecordBtn.disabled = !(locked && !alreadyCaptured);

  if (state.recording) {
    if (locked && !alreadyCaptured) {
      state.recordProgress += dt / RECORD_SECONDS;
      elRecProgress.style.width = `${Math.min(100, state.recordProgress * 100)}%`;
      if (state.recordProgress >= 1) {
        completeCapture(best.signal, snr);
      }
    } else {
      state.recording = false;
      state.recordProgress = 0;
      elRecProgress.style.width = '0%';
    }
  }

  audio.update(reception, state.bwKey, isSlewing, timeSec);

  // Actualizar barrido SSTV si está activo
  if (sstv.scanning) {
    sstv.step(dt);
    sstvChirpAccum += dt;
    if (sstvChirpAccum >= 0.22) {
      sstvChirpAccum = 0;
      audio.playSstvChirp();
    }
  }

  crt.drawRadar(night, state.dishAz, state.dishEl, state.targetAz, state.targetEl, state.capturedIds, dt);

  if (state.crtMode === 'spectrum') {
    crt.drawScope(reception, timeSec, true);
    waterfallAccum += dt;
    if (waterfallAccum >= 0.045) {
      waterfallAccum = 0;
      crt.drawWaterfall(reception, state.tunedFreq, state.bwKey, true);
    }
  }

  requestAnimationFrame(tick);
}

// Inicialización
loadState();
renderNightUI();
renderSlips();
renderTapeList();
renderSstvGallery();
if (state.decodedSstvIds.size > 0) {
  const firstId = Array.from(state.decodedSstvIds)[0];
  state.selectedSstvId = firstId;
  renderSstvGallery();
}
requestAnimationFrame(tick);
