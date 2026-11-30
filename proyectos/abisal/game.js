(() => {
  const AudioSys = window.AbisalAudio;
  const WorldGen = window.AbisalWorld;
  const SAVE_KEY = 'abisal_vesper_save_v1';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // Capa offscreen para la iluminación dinámica abisal
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    lightCanvas.width = Math.max(1, Math.round(viewW * 0.5));
    lightCanvas.height = Math.max(1, Math.round(viewH * 0.5));
  }
  window.addEventListener('resize', resize);
  resize();

  // Estado del mundo y jugador
  let world = WorldGen.generate();
  let running = false;
  let modalOpen = false;
  let time = 0;

  const keys = new Set();
  const mouse = { x: viewW / 2, y: viewH / 2, down: false, active: false };

  function defaultSave() {
    return {
      credits: 40,
      flares: 5,
      upgrades: { hull: 0, light: 0, engine: 0, tanks: 0, cargo: 0, sonar: 0 },
      discovered: {},
      collectedIds: {},
      logsHeard: {},
      maxDepthReached: 0,
      coreAwakened: false
    };
  }

  let progress = defaultSave();

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      progress = { ...defaultSave(), ...parsed, upgrades: { ...defaultSave().upgrades, ...(parsed.upgrades || {}) } };
      return true;
    } catch {
      return false;
    }
  }

  function writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
    } catch {}
  }

  // Aplicar minerales ya recogidos al mundo
  function syncWorldFromSave() {
    for (const m of world.minerals) {
      m.collected = Boolean(progress.collectedIds[m.uid]);
    }
  }

  // Helpers de mejoras
  function getStat(id) {
    const def = WorldGen.UPGRADES.find((u) => u.id === id);
    const lvl = Math.min(def.levels.length - 1, progress.upgrades[id] || 0);
    return def.levels[lvl];
  }

  // Submarino Nautilus-IV
  const sub = {
    x: WorldGen.CENTER_X,
    y: 78,
    vx: 0,
    vy: 0,
    facing: 1,
    aimAngle: 0,
    hull: 100,
    o2: 100,
    bat: 100,
    lightOn: true,
    cargo: [],
    docked: false,
    creakTimer: 0
  };

  const cam = { x: sub.x, y: sub.y, shake: 0 };
  let bubbles = [];
  let flares = [];
  let sonarRings = [];
  let popups = [];
  let snow = [];
  let bannerTimer = 0;
  let radioTimer = 0;
  let compassTimer = 0;
  let leviathanTimer = 6;
  let photoFlash = 0;
  let activeScanTarget = null;
  let corePulse = 0;

  const RADIO_LOGS = [
    {
      id: 'start',
      minDepth: 15,
      sender: 'CAPITANA VERA · BUQUE AURORA',
      text: 'Aquí Aurora. Telemetría estable, Nautilus-IV. Busca la boya perdida de la primera expedición hacia los 290 m y tráenos muestras de cuarzo.'
    },
    {
      id: 'medusas',
      minDepth: 520,
      sender: 'CAPITANA VERA · BUQUE AURORA',
      text: 'Has cruzado al Bosque de Medusas. La luz solar ya casi no llega ahí abajo: usa el foco [L] o lanza bengalas [F] si necesitas marcar un paso.'
    },
    {
      id: 'hidrotermal',
      minDepth: 1120,
      sender: 'CAPITANA VERA · BUQUE AURORA',
      text: 'Atención: sensores térmicos disparados. Entras en la Fosa Hidrotermal. Aprovecha las corrientes calientes para ahorrar batería, pero vigila la presión.'
    },
    {
      id: 'santuario',
      minDepth: 1780,
      sender: 'CAPITANA VERA · BUQUE AURORA',
      text: 'La señal de radio apenas penetra hasta el Santuario Abisal… nuestros hidrófonos captan un acorde perfecto viniendo del fondo. Sigue el eco del sonar.'
    },
    {
      id: 'art_boya',
      minDepth: 99999,
      sender: 'REGISTRO RECUPERADO · NAUTILUS-I',
      text: '«Día 14. La fosa no está vacía. Cada vez que lanzamos el sonar, algo a dos kilómetros de profundidad devuelve exactamente la misma nota en quinta justa.»'
    },
    {
      id: 'art_mon1',
      minDepth: 99999,
      sender: 'CAPITANA VERA · BUQUE AURORA',
      text: '¿Un monolito hexagonal resonante? Nuestros espectrogramas se acaban de iluminar en cubierta. Sigue bajando cuando refuerces el casco.'
    },
    {
      id: 'art_mon2',
      minDepth: 99999,
      sender: 'CAPITANA VERA · BUQUE AURORA',
      text: 'Increíble: el Monolito de Basalto está canalizando calor geotérmico hacia la sima como si alimentara un instrumento gigante.'
    }
  ];

  for (let i = 0; i < 90; i++) {
    snow.push({
      x: Math.random() * 2000,
      y: Math.random() * 1400,
      r: 0.7 + Math.random() * 1.6,
      s: 0.15 + Math.random() * 0.45
    });
  }

  // Referencias UI
  const titleScreen = document.getElementById('title-screen');
  const btnContinue = document.getElementById('btn-continue');
  const hud = document.getElementById('hud');
  const hudDepth = document.getElementById('hud-depth');
  const hudBiome = document.getElementById('hud-biome');
  const hudMaxDepth = document.getElementById('hud-max-depth');
  const valHull = document.getElementById('val-hull');
  const valO2 = document.getElementById('val-o2');
  const valBat = document.getElementById('val-bat');
  const barHull = document.getElementById('bar-hull');
  const barO2 = document.getElementById('bar-o2');
  const barBat = document.getElementById('bar-bat');
  const hudCredits = document.getElementById('hud-credits');
  const hudCargo = document.getElementById('hud-cargo');
  const hudFlares = document.getElementById('hud-flares');
  const hudCodexCount = document.getElementById('hud-codex-count');
  const hudBanner = document.getElementById('hud-banner');
  const hudObjective = document.getElementById('hud-objective');
  const dockPrompt = document.getElementById('dock-prompt');

  const dockModal = document.getElementById('dock-modal');
  const codexModal = document.getElementById('codex-modal');
  const pauseModal = document.getElementById('pause-modal');
  const endingModal = document.getElementById('ending-modal');
  const radioBox = document.getElementById('radio-box');
  const radioSender = document.getElementById('radio-sender');
  const radioText = document.getElementById('radio-text');
  const actLightBtn = document.getElementById('act-light');

  function showRadio(sender, text, duration = 7.5) {
    radioSender.textContent = sender;
    radioText.textContent = text;
    radioBox.classList.remove('hidden');
    radioTimer = duration;
    AudioSys.playRadio();
  }

  function addPopup(x, y, text, color = '#5ef2df') {
    popups.push({ x, y, text, color, life: 1.6 });
  }

  function toggleHeadlight() {
    sub.lightOn = !sub.lightOn;
    if (actLightBtn) {
      actLightBtn.textContent = sub.lightOn ? '🔦 Foco: On [L]' : '🔦 Foco: Off [L]';
    }
  }

  function captureExpeditionPhoto() {
    if (!running || modalOpen) return;
    const depthM = Math.max(0, Math.round((sub.y - 64) / 2));
    const link = document.createElement('a');
    link.download = `abisal-${depthM}m.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    photoFlash = 0.7;
    AudioSys.playFlare();
    showBanner(`📷 Fotografía submarina guardada (${depthM} m)`, false, 2.4);
  }

  function showBanner(text, isDanger = false, duration = 3.2) {
    hudBanner.textContent = text;
    hudBanner.classList.toggle('danger', isDanger);
    hudBanner.classList.remove('hidden');
    bannerTimer = duration;
  }

  function resetSubToSurface() {
    const cap = getStat('tanks');
    sub.x = WorldGen.CENTER_X;
    sub.y = 78;
    sub.vx = 0;
    sub.vy = 0;
    sub.hull = 100;
    sub.o2 = cap;
    sub.bat = cap;
    cam.x = sub.x;
    cam.y = sub.y;
  }

  // Acciones: Sonar y Bengala
  function triggerSonar() {
    if (!running || modalOpen) return;
    if (sub.bat < 6) {
      showBanner('Batería baja para el sonar. Regresa al Buque Aurora.', true, 2.4);
      return;
    }
    sub.bat = Math.max(0, sub.bat - 6);
    const maxR = getStat('sonar');
    sonarRings.push({ x: sub.x, y: sub.y, r: 16, maxR, alpha: 1 });
    compassTimer = 4.5;
    AudioSys.playSonar();

    // Iluminar minerales, fauna y artefactos dentro del radio
    for (const m of world.minerals) {
      if (!m.collected && Math.hypot(m.x - sub.x, m.y - sub.y) < maxR) {
        m.sonarGlow = 1.0;
      }
    }
    for (const f of world.fauna) {
      if (Math.hypot(f.x - sub.x, f.y - sub.y) < maxR) {
        f.sonarGlow = 1.0;
      }
    }
    for (const a of world.artifacts) {
      if (Math.hypot(a.x - sub.x, a.y - sub.y) < maxR * 1.15) {
        a.sonarGlow = 1.0;
      }
    }
  }

  function dropFlare() {
    if (!running || modalOpen) return;
    if (progress.flares <= 0) {
      showBanner('Sin bengalas. Compra más en el Buque Aurora.', true, 2.2);
      return;
    }
    progress.flares -= 1;
    flares.push({
      x: sub.x,
      y: sub.y + 12,
      vx: sub.vx * 0.35 + (Math.random() - 0.5) * 0.4,
      vy: 0.45,
      life: 32 // segundos de luz cálida
    });
    AudioSys.playFlare();
    writeSave();
  }

  // Render de modales (Taller y Códice)
  function renderDockModal(soldText = '') {
    document.getElementById('dock-credits').textContent = progress.credits + ' ⚡';
    document.getElementById('dock-sold-msg').textContent = soldText;
    const grid = document.getElementById('upgrades-grid');
    grid.innerHTML = '';

    for (const u of WorldGen.UPGRADES) {
      const lvl = progress.upgrades[u.id] || 0;
      const isMax = lvl >= u.levels.length - 1;
      const cost = isMax ? 0 : u.costs[lvl];
      const currVal = u.levels[lvl];
      const nextVal = isMax ? currVal : u.levels[lvl + 1];

      const card = document.createElement('div');
      card.className = 'upg-card';
      card.innerHTML = `
        <div>
          <div class="upg-lvl">NIVEL ${lvl + 1} / ${u.levels.length} · ${currVal} ${u.unit}</div>
          <h3>${u.name}</h3>
          <p>${u.desc}</p>
        </div>
        <button class="btn ${isMax ? '' : 'primary'} small" ${isMax || progress.credits < cost ? 'disabled' : ''}>
          ${isMax ? 'Nivel Máximo ✓' : `Mejorar a ${nextVal} (${cost}⚡)`}
        </button>
      `;

      const btn = card.querySelector('button');
      if (!isMax) {
        btn.addEventListener('click', () => {
          if (progress.credits < cost) return;
          progress.credits -= cost;
          progress.upgrades[u.id] = lvl + 1;
          const cap = getStat('tanks');
          sub.o2 = cap;
          sub.bat = cap;
          AudioSys.playCollect();
          writeSave();
          renderDockModal(`✓ ${u.name} mejorado al nivel ${lvl + 2}`);
        });
      }
      grid.appendChild(card);
    }

    const buyFlaresBtn = document.getElementById('btn-buy-flares');
    buyFlaresBtn.disabled = progress.credits < 35;
  }

  function renderCodexModal() {
    const grid = document.getElementById('codex-grid');
    const logsEl = document.getElementById('logs-list');
    grid.innerHTML = '';
    for (const entry of WorldGen.CODEX) {
      const unlocked = Boolean(progress.discovered[entry.id]);
      const card = document.createElement('div');
      card.className = 'codex-item' + (unlocked ? '' : ' locked');
      card.innerHTML = unlocked
        ? `<div class="codex-icon">${entry.icon}</div><h3>${entry.name}</h3><small>${entry.zone}</small><p>${entry.desc}</p>`
        : `<div class="codex-icon">❓</div><h3>Registro Desconocido</h3><small>${entry.zone}</small><p>Acércate y mantén [E] o clic para escanear en la fosa.</p>`;
      grid.appendChild(card);
    }

    logsEl.innerHTML = '';
    const heard = RADIO_LOGS.filter((l) => progress.logsHeard[l.id]);
    if (heard.length === 0) {
      logsEl.innerHTML = '<div class="log-card"><small>SIN TRANSMISIONES</small><p>Inicia tu inmersión para recibir comunicaciones del Buque Aurora.</p></div>';
    } else {
      for (const l of heard) {
        const card = document.createElement('div');
        card.className = 'log-card';
        card.innerHTML = `<small>${l.sender}</small><p>${l.text}</p>`;
        logsEl.appendChild(card);
      }
    }
  }

  const tabCodex = document.getElementById('tab-codex');
  const tabLogs = document.getElementById('tab-logs');
  tabCodex.addEventListener('click', () => {
    tabCodex.classList.add('primary');
    tabLogs.classList.remove('primary');
    document.getElementById('codex-grid').classList.remove('hidden');
    document.getElementById('logs-list').classList.add('hidden');
  });
  tabLogs.addEventListener('click', () => {
    tabLogs.classList.add('primary');
    tabCodex.classList.remove('primary');
    document.getElementById('codex-grid').classList.add('hidden');
    document.getElementById('logs-list').classList.remove('hidden');
  });

  function openDock() {
    let soldMsg = '';
    if (sub.cargo.length > 0) {
      const total = sub.cargo.reduce((acc, item) => acc + item.value, 0);
      progress.credits += total;
      soldMsg = `+${total} ⚡ por ${sub.cargo.length} muestra(s) entregada(s)`;
      sub.cargo = [];
      AudioSys.playCollect();
      writeSave();
    }
    modalOpen = true;
    renderDockModal(soldMsg);
    dockModal.classList.remove('hidden');
  }

  function openPause() {
    closeModals();
    modalOpen = true;
    const discCount = Object.keys(progress.discovered).length;
    document.getElementById('pause-stats').textContent =
      `Profundidad récord: ${progress.maxDepthReached} m · Créditos: ${progress.credits}⚡ · Códice: ${discCount}/${WorldGen.CODEX.length}`;
    pauseModal.classList.remove('hidden');
  }

  function closeModals() {
    modalOpen = false;
    dockModal.classList.add('hidden');
    codexModal.classList.add('hidden');
    pauseModal.classList.add('hidden');
    endingModal.classList.add('hidden');
  }

  // Eventos de entrada
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (!running) return;

    if (k === 'escape') {
      if (modalOpen) closeModals();
      else openPause();
      return;
    }
    if (k === 'c') {
      if (codexModal.classList.contains('hidden')) {
        closeModals();
        modalOpen = true;
        renderCodexModal();
        codexModal.classList.remove('hidden');
      } else {
        closeModals();
      }
      return;
    }
    if (k === 'b' && sub.docked) {
      if (dockModal.classList.contains('hidden')) openDock();
      else closeModals();
      return;
    }
    if (modalOpen) return;

    if (e.code === 'Space') {
      e.preventDefault();
      triggerSonar();
    } else if (k === 'f') {
      dropFlare();
    } else if (k === 'l') {
      toggleHeadlight();
    } else if (k === 'p') {
      captureExpeditionPhoto();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
  });

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouse.down = true;
  });

  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  // Botones UI
  document.getElementById('btn-new').addEventListener('click', () => {
    AudioSys.init();
    progress = defaultSave();
    writeSave();
    world = WorldGen.generate();
    syncWorldFromSave();
    sub.cargo = [];
    flares = [];
    sonarRings = [];
    resetSubToSurface();
    startGame();
  });

  btnContinue.addEventListener('click', () => {
    AudioSys.init();
    syncWorldFromSave();
    resetSubToSurface();
    startGame();
  });

  function startGame() {
    running = true;
    titleScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    showBanner('Inmersión iniciada. Pulsa [Espacio] para emitir un pulso de sonar.', false, 4.2);
  }

  document.getElementById('btn-open-dock').addEventListener('click', openDock);
  document.getElementById('btn-close-dock').addEventListener('click', closeModals);
  document.getElementById('btn-dive-again').addEventListener('click', closeModals);

  document.getElementById('btn-buy-flares').addEventListener('click', () => {
    if (progress.credits < 35) return;
    progress.credits -= 35;
    progress.flares += 3;
    AudioSys.playCollect();
    writeSave();
    renderDockModal('✓ +3 bengalas añadidas al lanzador');
  });

  document.getElementById('btn-codex').addEventListener('click', () => {
    closeModals();
    modalOpen = true;
    renderCodexModal();
    codexModal.classList.remove('hidden');
  });
  document.getElementById('btn-close-codex').addEventListener('click', closeModals);

  document.getElementById('btn-photo').addEventListener('click', captureExpeditionPhoto);
  document.getElementById('btn-pause').addEventListener('click', () => {
    if (pauseModal.classList.contains('hidden')) openPause();
    else closeModals();
  });
  document.getElementById('btn-resume').addEventListener('click', closeModals);
  document.getElementById('btn-audio').addEventListener('click', (e) => {
    AudioSys.init();
    const next = !AudioSys.isEnabled();
    AudioSys.setEnabled(next);
    e.currentTarget.textContent = next ? '🔊 Audio: On' : '🔇 Audio: Off';
  });

  document.getElementById('act-light').addEventListener('click', toggleHeadlight);
  document.getElementById('act-sonar').addEventListener('click', triggerSonar);
  document.getElementById('act-flare').addEventListener('click', dropFlare);

  document.getElementById('btn-keep-exploring').addEventListener('click', closeModals);
  document.getElementById('btn-reset-run').addEventListener('click', () => {
    closeModals();
    progress = defaultSave();
    writeSave();
    world = WorldGen.generate();
    syncWorldFromSave();
    sub.cargo = [];
    flares = [];
    resetSubToSurface();
  });

  // Lógica de simulación (60 fps)
  function update(dt) {
    time += dt;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) hudBanner.classList.add('hidden');
    }
    if (radioTimer > 0) {
      radioTimer -= dt;
      if (radioTimer <= 0) radioBox.classList.add('hidden');
    }
    if (compassTimer > 0) compassTimer = Math.max(0, compassTimer - dt);
    if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - dt * 18);
    if (photoFlash > 0) photoFlash = Math.max(0, photoFlash - dt * 2.4);
    if (corePulse > 0) corePulse = Math.max(0, corePulse - dt * 0.45);
    if (!running || modalOpen) return;

    // 1. Entrada y empuje del batiscafo
    let ax = 0;
    let ay = 0;
    if (keys.has('a') || keys.has('arrowleft')) ax -= 1;
    if (keys.has('d') || keys.has('arrowright')) ax += 1;
    if (keys.has('w') || keys.has('arrowup')) ay -= 1;
    if (keys.has('s') || keys.has('arrowdown')) ay += 1;

    const thrustMag = Math.hypot(ax, ay);
    const turbo = keys.has('shift') && sub.bat > 2 && thrustMag > 0;
    const engineMult = getStat('engine');
    const accel = 0.24 * engineMult * (turbo ? 1.48 : 1.0);

    if (thrustMag > 0) {
      ax /= thrustMag;
      ay /= thrustMag;
      sub.vx += ax * accel;
      sub.vy += ay * accel;
      if (ax < -0.1) sub.facing = -1;
      if (ax > 0.1) sub.facing = 1;

      if (Math.random() < (turbo ? 0.85 : 0.45)) {
        bubbles.push({
          x: sub.x - sub.facing * 22 + (Math.random() - 0.5) * 6,
          y: sub.y + (Math.random() - 0.5) * 6,
          r: (turbo ? 2.1 : 1.5) + Math.random() * 2.5,
          vy: -0.6 - Math.random() * 0.9,
          life: 1.0
        });
      }
    }

    // Corrientes ascendentes de chimeneas hidrotermales + calor directo en la boca
    for (const v of world.vents) {
      const dx = Math.abs(sub.x - v.x);
      const dy = v.y - sub.y;
      if (dx < 48 && dy > 0 && dy < 220) {
        sub.vy -= 0.085 * (1 - dy / 220);
      }
      if (dx < 26 && dy > -10 && dy < 38) {
        sub.hull = Math.max(0, sub.hull - dt * 6.5);
        cam.shake = Math.max(cam.shake, 2.5);
      }
    }

    // Resistencia hidrodinámica
    sub.vx *= 0.92;
    sub.vy *= 0.92;
    sub.x += sub.vx;
    sub.y += sub.vy;

    // Límites superficie y fondo
    if (sub.y < 64) {
      sub.y = 64;
      if (sub.vy < 0) sub.vy = 0;
    }
    if (sub.y > world.WORLD_H - 60) {
      sub.y = world.WORLD_H - 60;
      if (sub.vy > 0) sub.vy = 0;
    }

    // Colisión suave con paredes de la fosa
    const bounds = WorldGen.getTrenchBounds(sub.y);
    const margin = 28;
    if (sub.x < bounds.left + margin) {
      sub.x = bounds.left + margin;
      if (Math.abs(sub.vx) > 2.2) {
        sub.hull = Math.max(0, sub.hull - 3);
        cam.shake = 5;
      }
      sub.vx = Math.abs(sub.vx) * 0.35;
    }
    if (sub.x > bounds.right - margin) {
      sub.x = bounds.right - margin;
      if (Math.abs(sub.vx) > 2.2) {
        sub.hull = Math.max(0, sub.hull - 3);
        cam.shake = 5;
      }
      sub.vx = -Math.abs(sub.vx) * 0.35;
    }

    // Colisión suave con afloramientos rocosos
    for (const r of world.rocks) {
      const dx = sub.x - r.x;
      const dy = sub.y - r.y;
      const dist = Math.hypot(dx, dy);
      const minD = r.r + 22;
      if (dist > 0 && dist < minD) {
        const nx = dx / dist;
        const ny = dy / dist;
        sub.x = r.x + nx * minD;
        sub.y = r.y + ny * minD;
        sub.vx += nx * 0.8;
        sub.vy += ny * 0.8;
      }
    }

    // Ángulo del foco hacia el puntero
    if (mouse.active) {
      const worldMouseX = cam.x - viewW / 2 + mouse.x;
      const worldMouseY = cam.y - viewH / 2 + mouse.y;
      sub.aimAngle = Math.atan2(worldMouseY - sub.y, worldMouseX - sub.x);
    } else {
      sub.aimAngle = sub.facing > 0 ? 0 : Math.PI;
    }

    // Profundidad, presión y recursos
    const depthM = Math.max(0, Math.round((sub.y - 64) / 2));
    if (depthM > progress.maxDepthReached) {
      progress.maxDepthReached = depthM;
    }

    // Disparar transmisiones de radio por hitos de profundidad
    for (const log of RADIO_LOGS) {
      if (depthM >= log.minDepth && !progress.logsHeard[log.id]) {
        progress.logsHeard[log.id] = true;
        showRadio(log.sender, log.text);
        writeSave();
        break;
      }
    }

    const cap = getStat('tanks');
    const maxSafeDepth = getStat('hull');
    const nearVessel = depthM < 25 && Math.abs(sub.x - WorldGen.CENTER_X) < 160;
    sub.docked = nearVessel;
    dockPrompt.classList.toggle('hidden', !nearVessel);

    if (nearVessel) {
      sub.o2 = Math.min(cap, sub.o2 + dt * 55);
      sub.bat = Math.min(cap, sub.bat + dt * 55);
      sub.hull = Math.min(100, sub.hull + dt * 35);
      if (sub.cargo.length > 0) {
        const total = sub.cargo.reduce((acc, c) => acc + c.value, 0);
        progress.credits += total;
        showBanner(`Buque Aurora: +${total} ⚡ por ${sub.cargo.length} muestra(s). Pulsa [B] para mejoras.`, false, 3.8);
        sub.cargo = [];
        AudioSys.playCollect();
        writeSave();
      }
    } else {
      // Consumo suave de O₂ y batería (apagar el foco ahorra batería; turbo consume un poco más)
      sub.o2 = Math.max(0, sub.o2 - dt * (1.1 + depthM * 0.00055));
      sub.bat = Math.max(0, sub.bat - dt * ((sub.lightOn ? 0.45 : 0.14) + thrustMag * (turbo ? 1.45 : 0.55)));
    }

    // Presión extrema si superas el límite del casco
    if (depthM > maxSafeDepth) {
      const excess = (depthM - maxSafeDepth) / 160;
      sub.hull = Math.max(0, sub.hull - dt * (4.2 + excess * 7.5));
      sub.creakTimer -= dt;
      if (sub.creakTimer <= 0) {
        AudioSys.playCreak();
        cam.shake = 6;
        showBanner(`⚠ PRESIÓN EXTREMA (>${maxSafeDepth} m) — Asciende y mejora el casco`, true, 1.8);
        sub.creakTimer = 2.0;
      }
    }

    // Rescate automático si falla el casco o el oxígeno
    if (sub.hull <= 0 || sub.o2 <= 0) {
      const lostCount = sub.cargo.length;
      sub.cargo = [];
      resetSubToSurface();
      showBanner(
        lostCount > 0
          ? `Rescate de emergencia al Buque Aurora (se perdieron ${lostCount} muestras sin entregar).`
          : 'Rescate de emergencia completado. Sistemas restablecidos en superficie.',
        true,
        4.5
      );
    }

    // 2. Escáner / Extracción ([E] o clic izquierdo)
    const scanning = keys.has('e') || mouse.down;
    activeScanTarget = null;
    if (scanning) {
      let best = null;
      let bestDist = 175;

      // Priorizar artefactos no escaneados, luego fauna, luego minerales
      for (const a of world.artifacts) {
        if (progress.discovered[a.codexId]) continue;
        const d = Math.hypot(a.x - sub.x, a.y - sub.y);
        if (d < bestDist + 30) {
          best = { kind: 'artifact', obj: a };
          bestDist = d;
        }
      }
      if (!best) {
        for (const f of world.fauna) {
          if (progress.discovered[f.codexId]) continue;
          const d = Math.hypot(f.x - sub.x, f.y - sub.y);
          if (d < bestDist) {
            best = { kind: 'fauna', obj: f };
            bestDist = d;
          }
        }
      }
      if (!best) {
        const cargoCap = getStat('cargo');
        for (const m of world.minerals) {
          if (m.collected) continue;
          const d = Math.hypot(m.x - sub.x, m.y - sub.y);
          if (d < bestDist) {
            if (sub.cargo.length >= cargoCap) {
              showBanner('Bodega llena. Sube al Buque Aurora para descargar.', true, 2.0);
              break;
            }
            best = { kind: 'mineral', obj: m };
            bestDist = d;
          }
        }
      }

      if (best) {
        activeScanTarget = best;
        best.obj.scanProgress += dt * (best.kind === 'mineral' ? 1.15 : 0.72);
        if (best.obj.scanProgress >= 1) {
          best.obj.scanProgress = 1;
          if (best.kind === 'mineral') {
            best.obj.collected = true;
            progress.collectedIds[best.obj.uid] = true;
            sub.cargo.push({ name: best.obj.name, value: best.obj.value });
            AudioSys.playCollect();
            addPopup(best.obj.x, best.obj.y - 12, `+1 ${best.obj.name}`, best.obj.color);
            showBanner(`+1 ${best.obj.name} (${best.obj.value}⚡ al entregar)`, false, 2.4);
          } else {
            const entry = WorldGen.CODEX.find((c) => c.id === best.obj.codexId);
            progress.discovered[best.obj.codexId] = true;
            progress.credits += entry.reward;
            addPopup(best.obj.x, best.obj.y - 18, `📖 ${entry.name} (+${entry.reward}⚡)`, '#ffd479');
            if (best.obj.isCore) {
              progress.coreAwakened = true;
              corePulse = 1.0;
              AudioSys.playMonolithChord();
              const discCount = Object.keys(progress.discovered).length;
              document.getElementById('ending-stats').textContent =
                `Profundidad máxima: ${progress.maxDepthReached} m · Códice: ${discCount}/${WorldGen.CODEX.length} registros · Créditos acumulados: ${progress.credits}⚡`;
              modalOpen = true;
              endingModal.classList.remove('hidden');
            } else {
              AudioSys.playDiscovery();
              showBanner(`📖 Nuevo registro en Códice: ${entry.name} (+${entry.reward}⚡)`, false, 3.6);
              const artLogMap = { boya: 'art_boya', monolito1: 'art_mon1', monolito2: 'art_mon2' };
              const logId = artLogMap[best.obj.codexId];
              if (logId && !progress.logsHeard[logId]) {
                const logObj = RADIO_LOGS.find((l) => l.id === logId);
                if (logObj) {
                  progress.logsHeard[logId] = true;
                  showRadio(logObj.sender, logObj.text, 8.5);
                }
              }
            }
          }
          writeSave();
        }
      }
    }

    // 3. Animar fauna, bengalas, burbujas y ondas de sonar
    for (const f of world.fauna) {
      f.phase += dt * 2.1;
      f.x += f.dir * f.speed;
      f.y = f.homeY + Math.sin(f.phase * 0.7) * 16;
      const b = WorldGen.getTrenchBounds(f.y);
      if (f.x < b.left + 80) f.dir = 1;
      if (f.x > b.right - 80) f.dir = -1;
      if (f.sonarGlow > 0) f.sonarGlow = Math.max(0, f.sonarGlow - dt * 0.25);
    }

    for (const m of world.minerals) {
      if (m.sonarGlow > 0) m.sonarGlow = Math.max(0, m.sonarGlow - dt * 0.22);
    }
    for (const a of world.artifacts) {
      if (a.sonarGlow > 0) a.sonarGlow = Math.max(0, a.sonarGlow - dt * 0.2);
    }

    for (let i = sonarRings.length - 1; i >= 0; i--) {
      const s = sonarRings[i];
      s.r += dt * 430;
      s.alpha = Math.max(0, 1 - s.r / s.maxR);
      if (s.r >= s.maxR) sonarRings.splice(i, 1);
    }

    for (let i = flares.length - 1; i >= 0; i--) {
      const fl = flares[i];
      fl.life -= dt;
      fl.x += fl.vx;
      fl.vx *= 0.97;
      fl.y = Math.min(world.WORLD_H - 35, fl.y + fl.vy);
      fl.vy *= 0.992;
      if (fl.life <= 0) flares.splice(i, 1);
    }

    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y += b.vy;
      b.x += Math.sin(time * 4 + i) * 0.25;
      b.life -= dt * 0.55;
      if (b.life <= 0) bubbles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.y -= dt * 26;
      p.life -= dt;
      if (p.life <= 0) popups.splice(i, 1);
    }

    // Cámara suave
    const targetCamX = Math.max(viewW / 2, Math.min(world.WORLD_W - viewW / 2, sub.x + sub.vx * 14));
    const targetCamY = Math.max(viewH / 2 - 40, Math.min(world.WORLD_H - viewH / 2 + 40, sub.y + sub.vy * 14));
    cam.x += (targetCamX - cam.x) * 0.08;
    cam.y += (targetCamY - cam.y) * 0.08;

    // Audio continuo + canto del Leviatán en el Santuario Abisal
    AudioSys.updateContinuous(Math.min(1, depthM / 2400), thrustMag);
    if (depthM > 1700) {
      leviathanTimer -= dt;
      if (leviathanTimer <= 0) {
        AudioSys.playLeviathanSong();
        leviathanTimer = 14 + Math.random() * 10;
      }
    }

    // Actualizar HUD
    const biome = WorldGen.getBiomeAtDepth(depthM);
    hudDepth.textContent = `${depthM} m`;
    hudBiome.textContent = biome.name;
    hudMaxDepth.textContent = `Límite: ${maxSafeDepth} m`;
    hudMaxDepth.style.color = depthM > maxSafeDepth ? '#ff6b7a' : '';

    const hullPct = Math.round(sub.hull);
    const o2Pct = Math.round((sub.o2 / cap) * 100);
    const batPct = Math.round((sub.bat / cap) * 100);
    valHull.textContent = hullPct + '%';
    valO2.textContent = o2Pct + '%';
    valBat.textContent = batPct + '%';
    barHull.style.width = hullPct + '%';
    barO2.style.width = o2Pct + '%';
    barBat.style.width = batPct + '%';

    hudCredits.textContent = progress.credits;
    hudCargo.textContent = `${sub.cargo.length} / ${getStat('cargo')}`;
    hudFlares.textContent = progress.flares;
    const discCount = Object.keys(progress.discovered).length;
    hudCodexCount.textContent = `${discCount}/${WorldGen.CODEX.length}`;

    if (progress.coreAwakened) {
      hudObjective.textContent = `Núcleo de Vésper despierto · Códice ${discCount}/${WorldGen.CODEX.length} registros.`;
    } else if (maxSafeDepth < 1200) {
      hudObjective.textContent = 'Objetivo: Recolecta minerales y mejora el Casco en el Buque Aurora para bajar de 650 m.';
    } else if (maxSafeDepth < 1880) {
      hudObjective.textContent = 'Objetivo: Explora el Bosque de Medusas y busca el Monolito del Umbral (~920 m).';
    } else if (maxSafeDepth < 2600) {
      hudObjective.textContent = 'Objetivo: Atraviesa la Fosa Hidrotermal y refuerza tu casco para alcanzar el Santuario Abisal.';
    } else {
      hudObjective.textContent = 'Objetivo: Desciende hasta los 2.320 m y sincroniza tu escáner con el Núcleo de Vésper.';
    }
  }

  // Renderizado completo
  function draw() {
    const depthM = Math.max(0, (sub.y - 64) / 2);
    const biome = WorldGen.getBiomeAtDepth(depthM);

    // 1. Fondo oceánico según bioma
    const bg = ctx.createLinearGradient(0, 0, 0, viewH);
    bg.addColorStop(0, `rgb(${biome.topColor.join(',')})`);
    bg.addColorStop(1, `rgb(${biome.botColor.join(',')})`);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, viewW, viewH);

    const shakeX = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
    const shakeY = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
    const ox = cam.x - viewW / 2 + shakeX;
    const oy = cam.y - viewH / 2 + shakeY;

    ctx.save();
    ctx.translate(-ox, -oy);

    // 2. Superficie del mar y haces de luz solar (0–450 m)
    if (oy < 900) {
      // Cielo nocturno/crepuscular sobre el agua
      ctx.fillStyle = '#07172a';
      ctx.fillRect(0, -300, world.WORLD_W, 342);

      // Rayos solares en el agua
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 8; i++) {
        const rx = 260 + i * 240 + Math.sin(time * 0.4 + i) * 35;
        const rg = ctx.createLinearGradient(rx, 40, rx + 70, 760);
        rg.addColorStop(0, 'rgba(120, 232, 240, 0.12)');
        rg.addColorStop(1, 'rgba(120, 232, 240, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(rx - 30, 40);
        ctx.lineTo(rx + 45, 40);
        ctx.lineTo(rx + 140, 760);
        ctx.lineTo(rx - 10, 760);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Buque nodriza Aurora
      const vx = WorldGen.CENTER_X;
      const vy = 42 + Math.sin(time * 1.4) * 2.5;
      ctx.fillStyle = '#1d334a';
      ctx.beginPath();
      ctx.moveTo(vx - 110, vy - 18);
      ctx.lineTo(vx + 115, vy - 18);
      ctx.lineTo(vx + 92, vy + 14);
      ctx.lineTo(vx - 95, vy + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8f5ff';
      ctx.fillRect(vx - 46, vy - 40, 68, 22);
      ctx.fillStyle = '#ffd479';
      ctx.fillRect(vx - 36, vy - 33, 14, 7);
      ctx.fillRect(vx - 14, vy - 33, 14, 7);
      ctx.fillStyle = '#5ef2df';
      ctx.fillRect(vx + 6, vy - 54, 4, 16);

      // Línea de olas
      ctx.strokeStyle = 'rgba(134, 245, 240, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= world.WORLD_W; x += 30) {
        const wy = 42 + Math.sin(x * 0.02 + time * 1.8) * 3;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // 3. Paredes de la fosa (solo franja visible)
    const startY = Math.max(120, Math.floor((oy - 60) / 40) * 40);
    const endY = Math.min(world.WORLD_H, Math.ceil((oy + viewH + 80) / 40) * 40);

    ctx.fillStyle = '#050c17';
    ctx.strokeStyle = 'rgba(72, 168, 184, 0.22)';
    ctx.lineWidth = 2;

    // Pared izquierda
    ctx.beginPath();
    ctx.moveTo(0, startY);
    for (let y = startY; y <= endY; y += 40) {
      ctx.lineTo(WorldGen.getTrenchBounds(y).left, y);
    }
    ctx.lineTo(0, endY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pared derecha
    ctx.beginPath();
    ctx.moveTo(world.WORLD_W, startY);
    for (let y = startY; y <= endY; y += 40) {
      ctx.lineTo(WorldGen.getTrenchBounds(y).right, y);
    }
    ctx.lineTo(world.WORLD_W, endY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Afloramientos rocosos
    ctx.fillStyle = '#081322';
    for (const r of world.rocks) {
      if (r.y < oy - 120 || r.y > oy + viewH + 120) continue;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3b. Flora abisal ondeante en las paredes de la fosa
    for (const fl of world.flora) {
      if (fl.y < oy - 100 || fl.y > oy + viewH + 100) continue;
      ctx.save();
      ctx.translate(fl.x, fl.y);
      const sway = Math.sin(time * 1.6 + fl.phase) * 9;
      ctx.strokeStyle = fl.color;
      ctx.lineCap = 'round';
      if (fl.kind === 'kelp') {
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(fl.side * 16 + sway * 0.5, -fl.height * 0.5, fl.side * 22 + sway, -fl.height);
        ctx.stroke();
      } else {
        // Coral cristalino bioluminiscente
        ctx.lineWidth = 2.2;
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(fl.side * (fl.height * 0.85), b * 11 + sway * 0.25);
          ctx.stroke();
        }
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.arc(fl.side * (fl.height * 0.85), sway * 0.25, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Chimeneas hidrotermales
    for (const v of world.vents) {
      if (v.y < oy - 240 || v.y > oy + viewH + 120) continue;
      ctx.fillStyle = '#241416';
      ctx.beginPath();
      ctx.moveTo(v.x - 24, v.y + 30);
      ctx.lineTo(v.x - 10, v.y - 16);
      ctx.lineTo(v.x + 10, v.y - 16);
      ctx.lineTo(v.x + 24, v.y + 30);
      ctx.closePath();
      ctx.fill();

      const glow = 0.55 + 0.45 * Math.sin(time * 3 + v.phase);
      ctx.fillStyle = `rgba(255, 118, 52, ${(0.75 * glow).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(v.x, v.y - 14, 9, 0, Math.PI * 2);
      ctx.fill();

      // Columna de brasas ascendentes
      for (let k = 0; k < 5; k++) {
        const py = v.y - 20 - ((time * 48 + k * 34 + v.phase * 20) % 165);
        const px = v.x + Math.sin(py * 0.06 + v.phase) * 10;
        ctx.fillStyle = 'rgba(255, 164, 92, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Minerales
    for (const m of world.minerals) {
      if (m.collected || m.y < oy - 60 || m.y > oy + viewH + 60) continue;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, -2);
      ctx.lineTo(5, 10);
      ctx.lineTo(-6, 9);
      ctx.lineTo(-9, -3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6. Artefactos y Monolitos
    for (const a of world.artifacts) {
      if (a.y < oy - 140 || a.y > oy + viewH + 140) continue;
      ctx.save();
      ctx.translate(a.x, a.y);
      const pulse = 0.7 + 0.3 * Math.sin(time * 2.2);
      if (a.isCore) {
        // Núcleo de Vésper: anillos giratorios luminosos
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, a.radius * (0.95 + 0.08 * pulse), 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(time * 0.4);
        ctx.strokeRect(-26, -26, 52, 52);
        ctx.fillStyle = '#e5ccff';
        ctx.beginPath();
        ctx.arc(0, 0, 14 * pulse, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#152438';
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -a.radius);
        ctx.lineTo(a.radius * 0.58, -a.radius * 0.3);
        ctx.lineTo(a.radius * 0.48, a.radius * 0.85);
        ctx.lineTo(-a.radius * 0.48, a.radius * 0.85);
        ctx.lineTo(-a.radius * 0.58, -a.radius * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.arc(0, -4, 5 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. Fauna bioluminiscente
    for (const f of world.fauna) {
      if (f.y < oy - 120 || f.y > oy + viewH + 120) continue;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(f.dir, 1);
      ctx.fillStyle = f.color;

      if (f.codexId === 'medusa') {
        const stretch = 1 + 0.14 * Math.sin(f.phase * 1.5);
        ctx.beginPath();
        ctx.arc(0, 0, f.size * stretch, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 245, 255, 0.55)';
        ctx.lineWidth = 1.5;
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(t * 5, 0);
          ctx.quadraticCurveTo(t * 6 + Math.sin(f.phase + t) * 5, 14, t * 4, 26);
          ctx.stroke();
        }
      } else if (f.codexId === 'leviatan') {
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size * 1.5, f.size * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-f.size * 1.4, 0);
        ctx.lineTo(-f.size * 2.0, -22 + Math.sin(f.phase) * 8);
        ctx.lineTo(-f.size * 2.0, 22 + Math.sin(f.phase) * 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(f.size * 0.9, -4, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.codexId === 'linterna') {
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size, f.size * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        // Antena y señuelo luminoso ámbar
        ctx.strokeStyle = 'rgba(255, 220, 140, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(f.size * 0.5, -f.size * 0.45);
        ctx.quadraticCurveTo(f.size * 1.2, -f.size * 0.9, f.size * 1.4, -f.size * 0.2);
        ctx.stroke();
        ctx.fillStyle = '#fff1a8';
        ctx.beginPath();
        ctx.arc(f.size * 1.4, -f.size * 0.2, 3.5 + Math.sin(f.phase * 2) * 1, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.codexId === 'calamar') {
        ctx.beginPath();
        ctx.ellipse(4, 0, f.size * 0.95, f.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 162, 210, 0.72)';
        ctx.lineWidth = 1.6;
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(-f.size * 0.6, t * 3.5);
          ctx.quadraticCurveTo(-f.size * 1.3, t * 5 + Math.sin(f.phase + t) * 6, -f.size * 1.9, t * 4);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size, f.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-f.size * 0.9, 0);
        ctx.lineTo(-f.size * 1.45, -f.size * 0.45);
        ctx.lineTo(-f.size * 1.45, f.size * 0.45);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Bengalas y burbujas
    for (const fl of flares) {
      ctx.fillStyle = '#ffbf69';
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(180, 240, 255, 0.55)';
    ctx.lineWidth = 1;
    for (const b of bubbles) {
      ctx.globalAlpha = Math.max(0, b.life);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 9. Haz del escáner activo
    if (activeScanTarget) {
      const t = activeScanTarget.obj;
      ctx.save();
      ctx.strokeStyle = 'rgba(94, 242, 223, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sub.x, sub.y);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Anillo de progreso sobre el objetivo
      ctx.strokeStyle = '#5ef2df';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t.scanProgress);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Batiscafo Nautilus-IV
    ctx.save();
    ctx.translate(sub.x, sub.y);
    const tilt = Math.max(-0.25, Math.min(0.25, sub.vy * 0.045));
    ctx.rotate(tilt);
    ctx.scale(sub.facing, 1);

    // Casco amarillo-ocre submarino clásico
    ctx.fillStyle = '#e8b948';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torreta superior
    ctx.fillStyle = '#d19e34';
    ctx.fillRect(-8, -21, 14, 9);

    // Cúpula panorámica delantera
    ctx.fillStyle = '#8ef7ff';
    ctx.beginPath();
    ctx.arc(13, -1, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Hélice trasera
    ctx.fillStyle = '#8aa2b8';
    const propH = 5 + Math.abs(Math.sin(time * 24)) * 7;
    ctx.fillRect(-29, -propH, 4, propH * 2);
    ctx.restore();

    ctx.restore();

    // 11. Capa de oscuridad e iluminación dinámica abisal
    const darkness = Math.min(0.95, Math.max(0.08, 1 - biome.ambientLight - corePulse * 0.55));
    const lw = lightCanvas.width;
    const lh = lightCanvas.height;
    const sx = lw / viewW;
    const sy = lh / viewH;

    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, lw, lh);
    lightCtx.fillStyle = `rgba(1, 5, 13, ${darkness.toFixed(3)})`;
    lightCtx.fillRect(0, 0, lw, lh);

    lightCtx.globalCompositeOperation = 'destination-out';

    function punchCircle(wx, wy, radius, strength = 1.0) {
      const px = (wx - ox) * sx;
      const py = (wy - oy) * sy;
      const r = radius * sx;
      if (px < -r || px > lw + r || py < -r || py > lh + r) return;
      const g = lightCtx.createRadialGradient(px, py, r * 0.08, px, py, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(px, py, r, 0, Math.PI * 2);
      lightCtx.fill();
    }

    // Halo de cabina + cono del foco halógeno (si está encendido)
    punchCircle(sub.x, sub.y, 125, 0.92);
    const beamRange = getStat('light');
    if (sub.lightOn && sub.bat > 0) {
      const subPx = (sub.x - ox) * sx;
      const subPy = (sub.y - oy) * sy;
      const bR = beamRange * sx;
      const coneSpread = 0.42;

      const cg = lightCtx.createRadialGradient(subPx, subPy, 6, subPx, subPy, bR);
      cg.addColorStop(0, 'rgba(0,0,0,0.96)');
      cg.addColorStop(0.65, 'rgba(0,0,0,0.72)');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = cg;
      lightCtx.beginPath();
      lightCtx.moveTo(subPx, subPy);
      lightCtx.arc(subPx, subPy, bR, sub.aimAngle - coneSpread, sub.aimAngle + coneSpread);
      lightCtx.closePath();
      lightCtx.fill();
    }

    // Luces de bengalas, fauna, chimeneas y monolitos
    for (const fl of flares) punchCircle(fl.x, fl.y, 210 * Math.min(1, fl.life / 4), 0.92);
    for (const v of world.vents) punchCircle(v.x, v.y - 10, 145, 0.72);
    for (const a of world.artifacts) punchCircle(a.x, a.y, a.isCore ? 260 : 145, 0.85);
    for (const f of world.fauna) punchCircle(f.x, f.y, f.size * 3.8, 0.62);
    for (const fl of world.flora) {
      if (fl.kind === 'coral') punchCircle(fl.x + fl.side * 14, fl.y, 48, 0.42);
    }
    for (const m of world.minerals) {
      if (!m.collected) punchCircle(m.x, m.y, 44 + m.sonarGlow * 80, 0.52 + m.sonarGlow * 0.4);
    }

    ctx.drawImage(lightCanvas, 0, 0, viewW, viewH);

    // 11b. Haz volumétrico sutil del foco halógeno en modo screen
    if (sub.lightOn && sub.bat > 0) {
      ctx.save();
      ctx.translate(-ox, -oy);
      ctx.globalCompositeOperation = 'screen';
      const vg = ctx.createRadialGradient(sub.x, sub.y, 12, sub.x, sub.y, beamRange * 0.92);
      vg.addColorStop(0, 'rgba(130, 245, 240, 0.14)');
      vg.addColorStop(1, 'rgba(130, 245, 240, 0)');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.moveTo(sub.x, sub.y);
      ctx.arc(sub.x, sub.y, beamRange * 0.92, sub.aimAngle - 0.36, sub.aimAngle + 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 12. Ondas de sonar y marcadores luminosos POR ENCIMA de la oscuridad
    ctx.save();
    ctx.translate(-ox, -oy);
    for (const s of sonarRings) {
      ctx.strokeStyle = `rgba(94, 242, 223, ${(s.alpha * 0.78).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Blips de sonar sobre minerales, fauna y artefactos detectados
    for (const m of world.minerals) {
      if (!m.collected && m.sonarGlow > 0.05) {
        ctx.strokeStyle = `rgba(123, 242, 232, ${m.sonarGlow.toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (const a of world.artifacts) {
      if (a.sonarGlow > 0.05) {
        ctx.strokeStyle = `rgba(255, 212, 121, ${a.sonarGlow.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Brújula de sonar hacia el siguiente artefacto sin descubrir
    if (compassTimer > 0) {
      const nextArt = world.artifacts.find((a) => !progress.discovered[a.codexId]);
      if (nextArt) {
        const ang = Math.atan2(nextArt.y - sub.y, nextArt.x - sub.x);
        const alpha = Math.min(1, compassTimer / 1.5) * 0.85;
        ctx.save();
        ctx.translate(sub.x + Math.cos(ang) * 58, sub.y + Math.sin(ang) * 58);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(255, 212, 121, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-5, -5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Textos flotantes de recolección y descubrimiento
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 13. Nieve marina sutil en primer plano
    ctx.fillStyle = 'rgba(180, 230, 245, 0.22)';
    for (const p of snow) {
      const sx2 = ((p.x - ox * p.s) % viewW + viewW) % viewW;
      const sy2 = ((p.y - oy * p.s) % viewH + viewH) % viewH;
      ctx.fillRect(sx2, sy2, p.r, p.r);
    }

    // 14. Viñeta de alerta si O₂ o Casco están críticos
    const cap = getStat('tanks');
    if (running && (sub.hull < 26 || sub.o2 / cap < 0.22)) {
      const pulse = 0.22 + 0.14 * Math.sin(time * 6);
      const vg = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.28, viewW / 2, viewH / 2, viewW * 0.72);
      vg.addColorStop(0, 'rgba(255, 50, 70, 0)');
      vg.addColorStop(1, `rgba(255, 45, 70, ${pulse.toFixed(2)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // 15. Minimapa batimétrico lateral derecho (perfil completo 0–2.400 m)
    if (running && viewW > 640) {
      const mw = 54;
      const mh = Math.min(310, viewH - 210);
      const mx = viewW - mw - 18;
      const my = Math.round((viewH - mh) / 2) + 12;

      ctx.save();
      ctx.fillStyle = 'rgba(5, 14, 28, 0.76)';
      ctx.strokeStyle = 'rgba(96, 224, 214, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 10);
      ctx.fill();
      ctx.stroke();

      // Silueta de la fosa en el minimapa
      ctx.fillStyle = 'rgba(56, 150, 178, 0.2)';
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const wy = (i / 32) * world.WORLD_H;
        const b = WorldGen.getTrenchBounds(wy);
        const px = mx + 5 + (b.left / world.WORLD_W) * (mw - 10);
        const py = my + 6 + (i / 32) * (mh - 12);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = 32; i >= 0; i--) {
        const wy = (i / 32) * world.WORLD_H;
        const b = WorldGen.getTrenchBounds(wy);
        const px = mx + 5 + (b.right / world.WORLD_W) * (mw - 10);
        const py = my + 6 + (i / 32) * (mh - 12);
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Línea roja de profundidad segura del casco
      const safeY = my + 6 + Math.min(1, (getStat('hull') * 2) / world.WORLD_H) * (mh - 12);
      ctx.strokeStyle = 'rgba(255, 107, 122, 0.7)';
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(mx + 4, safeY);
      ctx.lineTo(mx + mw - 4, safeY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Marcadores de monolitos / Núcleo de Vésper
      for (const a of world.artifacts) {
        const ax = mx + 5 + (a.x / world.WORLD_W) * (mw - 10);
        const ay = my + 6 + (a.y / world.WORLD_H) * (mh - 12);
        ctx.fillStyle = progress.discovered[a.codexId] ? '#5ef2a8' : '#ffd479';
        ctx.beginPath();
        ctx.arc(ax, ay, a.isCore ? 3.2 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Posición en vivo del Nautilus-IV
      const subMx = mx + 5 + (sub.x / world.WORLD_W) * (mw - 10);
      const subMy = my + 6 + (sub.y / world.WORLD_H) * (mh - 12);
      ctx.fillStyle = '#5ef2df';
      ctx.beginPath();
      ctx.arc(subMx, subMy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 16. Destello breve al capturar fotografía submarina
    if (photoFlash > 0) {
      ctx.fillStyle = `rgba(225, 250, 255, ${(photoFlash * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // 17. Baliza de retorno al Buque Aurora si la bodega está llena o el O₂ baja del 32%
    if (running && depthM > 60 && (sub.cargo.length >= getStat('cargo') || sub.o2 / cap < 0.32)) {
      const ang = Math.atan2(42 - sub.y, WorldGen.CENTER_X - sub.x);
      const bx = viewW / 2 + Math.cos(ang) * 95;
      const by = 112;
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = 'rgba(94, 242, 168, 0.9)';
      ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`▲ BUQUE AURORA (${Math.round(depthM)} m)`, 0, 0);
      ctx.restore();
    }
  }

  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // Comprobar si existe partida guardada
  if (loadSave()) {
    btnContinue.classList.remove('hidden');
  }
  syncWorldFromSave();
  requestAnimationFrame(frame);
})();
