// engine.js — Motor de física orbital, predicción de trayectorias y renderizado para Órbita Cero
(() => {
  const WORLD_W = 1200;
  const WORLD_H = 760;
  const G = 0.085;
  const SAFE_LAND_SPEED = 2.35;
  const STORAGE_KEY = 'orbita_cero_progress_v1';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const ui = {
    sectorName: document.getElementById('hud-sector'),
    hint: document.getElementById('hud-hint'),
    fuelBar: document.getElementById('fuel-fill'),
    fuelTxt: document.getElementById('fuel-txt'),
    speedTxt: document.getElementById('speed-txt'),
    beaconsTxt: document.getElementById('beacons-txt'),
    overlay: document.getElementById('overlay'),
    ovBadge: document.getElementById('ov-badge'),
    ovTitle: document.getElementById('ov-title'),
    ovBody: document.getElementById('ov-body'),
    ovPrimary: document.getElementById('ov-primary'),
    ovSecondary: document.getElementById('ov-secondary'),
    levelBar: document.getElementById('level-bar'),
    btnSound: document.getElementById('btn-sound'),
    btnReset: document.getElementById('btn-reset'),
    btnPause: document.getElementById('btn-pause'),
  };

  let progress = {};
  try {
    progress = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    progress = {};
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Sin almacenamiento disponible
    }
  }

  // Estrellas fijas del fondo
  const bgStars = Array.from({ length: 140 }, () => ({
    x: Math.random() * WORLD_W,
    y: Math.random() * WORLD_H,
    r: Math.random() * 1.4 + 0.35,
    phase: Math.random() * Math.PI * 2,
    speed: 0.015 + Math.random() * 0.02,
  }));

  const keys = { up: false, down: false, left: false, right: false };

  let levelIdx = 0;
  let state = null;
  let paused = false;
  let frame = 0;

  let viewScale = 1;
  let viewOffX = 0;
  let viewOffY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    viewScale = Math.min(w / WORLD_W, h / WORLD_H);
    viewOffX = (w - WORLD_W * viewScale) * 0.5;
    viewOffY = (h - WORLD_H * viewScale) * 0.5;
  }
  window.addEventListener('resize', resize);
  resize();

  function cloneLevel(idx) {
    const def = window.ORBITA_LEVELS[idx];
    const planets = def.planets.map((p) => ({
      ...p,
      vx: 0,
      vy: 0,
      orbit: p.orbit ? { ...p.orbit } : null,
    }));
    const beacons = def.beacons.map((b, i) => ({ ...b, collected: false, idx: i }));
    const asteroids = def.asteroids.map((a) => ({
      ...a,
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.04,
      verts: Array.from({ length: 8 }, (_, k) => {
        const ang = (k / 8) * Math.PI * 2;
        const rad = a.r * (0.78 + Math.random() * 0.34);
        return { x: Math.cos(ang) * rad, y: Math.sin(ang) * rad };
      }),
    }));

    return {
      def,
      ship: {
        x: def.ship.x,
        y: def.ship.y,
        vx: def.ship.vx,
        vy: def.ship.vy,
        angle: def.ship.angle,
        fuel: def.fuel,
        maxFuel: def.fuel,
        alive: true,
        landed: false,
        thrusting: 0,
        trail: [],
      },
      planets,
      beacons,
      asteroids,
      particles: [],
      status: 'playing', // 'playing' | 'won' | 'lost'
      startMs: performance.now(),
    };
  }

  function renderLevelButtons() {
    ui.levelBar.innerHTML = '';
    window.ORBITA_LEVELS.forEach((lv, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-btn' + (i === levelIdx ? ' current' : '');
      const medal = progress[lv.id]?.medal || '';
      const medalIcon = medal === 'gold' ? ' ★' : medal === 'silver' ? ' ◆' : medal === 'bronze' ? ' ●' : '';
      btn.textContent = `0${lv.id}${medalIcon}`;
      if (medal) btn.classList.add('done');
      btn.title = lv.name;
      btn.onclick = () => loadLevel(i);
      ui.levelBar.appendChild(btn);
    });
  }

  function hideOverlay() {
    ui.overlay.classList.add('hidden');
  }

  function showOverlay({ badge, title, body, primaryLabel, onPrimary, secondaryLabel, onSecondary }) {
    ui.ovBadge.textContent = badge;
    ui.ovTitle.textContent = title;
    ui.ovBody.textContent = body;
    ui.ovPrimary.textContent = primaryLabel;
    ui.ovPrimary.onclick = onPrimary;
    if (secondaryLabel) {
      ui.ovSecondary.style.display = 'inline-flex';
      ui.ovSecondary.textContent = secondaryLabel;
      ui.ovSecondary.onclick = onSecondary;
    } else {
      ui.ovSecondary.style.display = 'none';
    }
    ui.overlay.classList.remove('hidden');
  }

  function loadLevel(idx) {
    levelIdx = (idx + window.ORBITA_LEVELS.length) % window.ORBITA_LEVELS.length;
    state = cloneLevel(levelIdx);
    paused = false;
    ui.btnPause.textContent = '⏸';
    ui.sectorName.textContent = state.def.name;
    ui.hint.textContent = state.def.hint;
    hideOverlay();
    renderLevelButtons();
    window.OrbitaAudio.setThrust(0);
  }

  function spawnParticles(x, y, count, color, speed = 2.2, life = 34) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life,
        maxLife: life,
        color,
        r: 1.4 + Math.random() * 2.2,
      });
    }
  }

  function gravityAt(x, y, planets) {
    let ax = 0;
    let ay = 0;
    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      const dx = p.x - x;
      const dy = p.y - y;
      const distSq = dx * dx + dy * dy + 220;
      const dist = Math.sqrt(distSq);
      const accel = (G * p.mass) / distSq;
      ax += (dx / dist) * accel;
      ay += (dy / dist) * accel;
    }
    return { ax, ay };
  }

  function computePrediction() {
    const pts = [];
    let x = state.ship.x;
    let y = state.ship.y;
    let vx = state.ship.vx;
    let vy = state.ship.vy;

    for (let step = 0; step < 120; step++) {
      const { ax, ay } = gravityAt(x, y, state.planets);
      vx += ax;
      vy += ay;
      x += vx;
      y += vy;

      if (step % 3 === 0) pts.push({ x, y });

      // Parar si choca con un planeta o sale muy lejos
      let hit = false;
      for (let i = 0; i < state.planets.length; i++) {
        const p = state.planets[i];
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < p.r + 6) { hit = true; break; }
      }
      if (hit || x < -140 || x > WORLD_W + 140 || y < -140 || y > WORLD_H + 140) break;
    }
    return pts;
  }

  function angleDiff(a, b) {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }

  function triggerLoss(reason) {
    if (state.status !== 'playing') return;
    state.status = 'lost';
    state.ship.alive = false;
    window.OrbitaAudio.setThrust(0);
    window.OrbitaAudio.playCrash();
    spawnParticles(state.ship.x, state.ship.y, 34, '#ff9c75', 3.4, 48);
    spawnParticles(state.ship.x, state.ship.y, 18, '#ffd485', 2.0, 36);

    setTimeout(() => {
      if (state.status !== 'lost') return;
      showOverlay({
        badge: 'Misión interrumpida',
        title: reason,
        body: 'Pulsa R o el botón inferior para reintentar el sector. Consejo: usa toques cortos y deja que la gravedad haga el trabajo.',
        primaryLabel: '↻ Reintentar sector (R)',
        onPrimary: () => loadLevel(levelIdx),
      });
    }, 520);
  }

  function triggerWin() {
    if (state.status !== 'playing') return;
    state.status = 'won';
    state.ship.landed = true;
    window.OrbitaAudio.setThrust(0);
    window.OrbitaAudio.playLandSuccess();
    spawnParticles(state.ship.x, state.ship.y, 28, '#7ce8d6', 2.6, 44);

    const fuelRatio = state.ship.fuel / state.ship.maxFuel;
    const medal = fuelRatio >= 0.58 ? 'gold' : fuelRatio >= 0.32 ? 'silver' : 'bronze';
    const medalLabel = medal === 'gold' ? '★ Oro' : medal === 'silver' ? '◆ Plata' : '● Bronce';
    const elapsed = ((performance.now() - state.startMs) / 1000).toFixed(1);

    const prev = progress[state.def.id];
    const rank = { bronze: 1, silver: 2, gold: 3 };
    if (!prev || rank[medal] >= rank[prev.medal]) {
      progress[state.def.id] = { medal, bestTime: elapsed };
      saveProgress();
    }
    renderLevelButtons();

    const isLast = levelIdx === window.ORBITA_LEVELS.length - 1;
    setTimeout(() => {
      if (state.status !== 'won') return;
      showOverlay({
        badge: `Aterrizaje impecable · ${medalLabel}`,
        title: isLast ? '¡Campaña completada!' : 'Sector completado',
        body: `Tiempo: ${elapsed}s · Combustible restante: ${Math.round(fuelRatio * 100)}%. ${
          isLast ? 'Has entregado todas las cápsulas del Faro del Silencio.' : 'Siguiente sistema listo para el salto.'
        }`,
        primaryLabel: isLast ? '↺ Jugar desde el Sector 01' : 'Siguiente sector →',
        onPrimary: () => loadLevel(isLast ? 0 : levelIdx + 1),
        secondaryLabel: '↻ Repetir sector',
        onSecondary: () => loadLevel(levelIdx),
      });
    }, 450);
  }

  function updatePhysics() {
    const ship = state.ship;

    // 1) Actualizar planetas en órbita (ej. Sector 05)
    for (let i = 0; i < state.planets.length; i++) {
      const p = state.planets[i];
      if (p.orbit) {
        const parent = state.planets[p.orbit.parentIdx];
        const prevX = p.x;
        const prevY = p.y;
        p.orbit.angle += p.orbit.speed;
        p.x = parent.x + Math.cos(p.orbit.angle) * p.orbit.radius;
        p.y = parent.y + Math.sin(p.orbit.angle) * p.orbit.radius;
        p.vx = p.x - prevX;
        p.vy = p.y - prevY;
      }
    }

    // 2) Actualizar asteroides con rebote envolvente en el borde del sector
    for (let i = 0; i < state.asteroids.length; i++) {
      const a = state.asteroids[i];
      a.x += a.vx;
      a.y += a.vy;
      a.rot += a.rotSpd;
      if (a.x < -40) a.x = WORLD_W + 40;
      if (a.x > WORLD_W + 40) a.x = -40;
      if (a.y < -40) a.y = WORLD_H + 40;
      if (a.y > WORLD_H + 40) a.y = -40;
    }

    // 3) Partículas
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life -= 1;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    if (state.status !== 'playing') return;

    // 4) Controles de la nave
    if (keys.left) ship.angle -= 0.055;
    if (keys.right) ship.angle += 0.055;

    let thrustPower = 0;
    if (keys.up && ship.fuel > 0) {
      const force = 0.088;
      ship.vx += Math.cos(ship.angle) * force;
      ship.vy += Math.sin(ship.angle) * force;
      ship.fuel = Math.max(0, ship.fuel - 0.24);
      thrustPower = 1;

      // Chispas de escape
      const backX = ship.x - Math.cos(ship.angle) * 14;
      const backY = ship.y - Math.sin(ship.angle) * 14;
      state.particles.push({
        x: backX + (Math.random() - 0.5) * 3,
        y: backY + (Math.random() - 0.5) * 3,
        vx: ship.vx - Math.cos(ship.angle) * (2.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.6,
        vy: ship.vy - Math.sin(ship.angle) * (2.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.6,
        life: 16,
        maxLife: 16,
        color: '#ffd485',
        r: 2.2,
      });
    } else if (keys.down && ship.fuel > 0) {
      // Retro-estabilizador suave (frena la velocidad actual)
      ship.vx *= 0.965;
      ship.vy *= 0.965;
      ship.fuel = Math.max(0, ship.fuel - 0.14);
      thrustPower = 0.45;
    }

    ship.thrusting = thrustPower;
    window.OrbitaAudio.setThrust(thrustPower);

    // 5) Gravedad e integración
    const { ax, ay } = gravityAt(ship.x, ship.y, state.planets);
    ship.vx += ax;
    ship.vy += ay;
    ship.x += ship.vx;
    ship.y += ship.vy;

    if (frame % 2 === 0) {
      ship.trail.push({ x: ship.x, y: ship.y });
      if (ship.trail.length > 75) ship.trail.shift();
    }

    // 6) Recoger balizas
    for (let i = 0; i < state.beacons.length; i++) {
      const b = state.beacons[i];
      if (b.collected) continue;
      if (Math.hypot(ship.x - b.x, ship.y - b.y) < 26) {
        b.collected = true;
        ship.fuel = Math.min(ship.maxFuel, ship.fuel + b.fuelBonus);
        window.OrbitaAudio.playBeacon(b.idx);
        spawnParticles(b.x, b.y, 18, '#7ce8d6', 2.4, 30);
      }
    }

    // 7) Colisiones con asteroides
    for (let i = 0; i < state.asteroids.length; i++) {
      const a = state.asteroids[i];
      if (Math.hypot(ship.x - a.x, ship.y - a.y) < a.r + 9) {
        triggerLoss('Impacto con asteroide');
        return;
      }
    }

    // 8) Colisiones / Aterrizaje en planetas
    const allBeacons = state.beacons.every((b) => b.collected);
    for (let i = 0; i < state.planets.length; i++) {
      const p = state.planets[i];
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= p.r + 11) {
        const contactAngle = Math.atan2(dy, dx);
        const relVx = ship.vx - p.vx;
        const relVy = ship.vy - p.vy;
        const relSpeed = Math.hypot(relVx, relVy);

        const onPad = p.padAngle !== undefined && angleDiff(contactAngle, p.padAngle) < 0.44;
        if (onPad && relSpeed <= SAFE_LAND_SPEED && allBeacons) {
          // Acoplar suavemente sobre la superficie
          ship.x = p.x + Math.cos(contactAngle) * (p.r + 11);
          ship.y = p.y + Math.sin(contactAngle) * (p.r + 11);
          ship.vx = p.vx;
          ship.vy = p.vy;
          triggerWin();
          return;
        } else if (onPad && !allBeacons) {
          triggerLoss('Faltaban balizas por recoger');
          return;
        } else if (onPad && relSpeed > SAFE_LAND_SPEED) {
          triggerLoss('Aterrizaje demasiado rápido');
          return;
        } else {
          triggerLoss('Impacto contra la superficie');
          return;
        }
      }
    }

    // 9) Deriva fuera del sector
    if (ship.x < -120 || ship.x > WORLD_W + 120 || ship.y < -120 || ship.y > WORLD_H + 120) {
      triggerLoss('Sonda perdida en el espacio profundo');
    }
  }

  function updateHUD() {
    const ship = state.ship;
    const fuelPct = Math.round((ship.fuel / ship.maxFuel) * 100);
    ui.fuelBar.style.width = `${fuelPct}%`;
    ui.fuelBar.style.background = fuelPct < 20 ? '#ff7c7c' : fuelPct < 45 ? '#ffd485' : '#7ce8d6';
    ui.fuelTxt.textContent = `${fuelPct}%`;

    const speed = Math.hypot(ship.vx, ship.vy);
    ui.speedTxt.textContent = speed.toFixed(2);
    ui.speedTxt.style.color = speed <= SAFE_LAND_SPEED ? '#7ce8d6' : speed <= 3.5 ? '#ffd485' : '#ff8a8a';

    const got = state.beacons.filter((b) => b.collected).length;
    ui.beaconsTxt.textContent = `${got}/${state.beacons.length}`;
  }

  function draw() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(viewOffX, viewOffY);
    ctx.scale(viewScale, viewScale);

    // Marco sutil del sector
    ctx.strokeStyle = 'rgba(186, 210, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, 12, WORLD_W - 24, WORLD_H - 24);

    // Estrellas
    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      const a = 0.2 + 0.36 * (0.5 + 0.5 * Math.sin(frame * s.speed + s.phase));
      ctx.fillStyle = `rgba(218, 228, 255, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Órbitas de lunas
    for (let i = 0; i < state.planets.length; i++) {
      const p = state.planets[i];
      if (p.orbit) {
        const parent = state.planets[p.orbit.parentIdx];
        ctx.strokeStyle = 'rgba(255, 212, 133, 0.14)';
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(parent.x, parent.y, p.orbit.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Predicción de trayectoria
    if (state.status === 'playing') {
      const pred = computePrediction();
      for (let i = 0; i < pred.length; i++) {
        const alpha = (1 - i / pred.length) * 0.55;
        ctx.fillStyle = `rgba(124, 232, 214, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pred[i].x, pred[i].y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Planetas
    const allBeacons = state.beacons.every((b) => b.collected);
    for (let i = 0; i < state.planets.length; i++) {
      const p = state.planets[i];

      // Atmósfera / pozo gravitatorio
      const atmo = ctx.createRadialGradient(p.x, p.y, p.r * 0.8, p.x, p.y, p.r * 2.15);
      atmo.addColorStop(0, p.glow + '33');
      atmo.addColorStop(0.55, p.glow + '0d');
      atmo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.15, 0, Math.PI * 2);
      ctx.fill();

      // Cuerpo del planeta con iluminación suave (o singularidad con disco de acreción)
      if (p.isBlackHole) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(frame * 0.015);
        ctx.strokeStyle = 'rgba(255, 196, 112, 0.55)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 2.1, p.r * 0.62, 0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(182, 136, 255, 0.42)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.65, p.r * 0.48, -0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#03040a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ffd485';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 1.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const bodyGrad = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.1, p.x, p.y, p.r);
        bodyGrad.addColorStop(0, p.glow);
        bodyGrad.addColorStop(0.42, p.color);
        bodyGrad.addColorStop(1, '#0b1020');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Plataforma de aterrizaje (arco dorado iluminado)
      if (p.padAngle !== undefined) {
        const pulse = 0.72 + 0.28 * Math.sin(frame * 0.08);
        ctx.strokeStyle = allBeacons
          ? `rgba(255, 212, 133, ${pulse.toFixed(3)})`
          : 'rgba(190, 205, 235, 0.35)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + 3, p.padAngle - 0.36, p.padAngle + 0.36);
        ctx.stroke();

        // Pequeño faro sobre la plataforma
        const lx = p.x + Math.cos(p.padAngle) * (p.r + 12);
        const ly = p.y + Math.sin(p.padAngle) * (p.r + 12);
        ctx.fillStyle = allBeacons ? '#ffe6a3' : 'rgba(200,215,240,0.4)';
        ctx.beginPath();
        ctx.arc(lx, ly, allBeacons ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Balizas de datos / combustible
    for (let i = 0; i < state.beacons.length; i++) {
      const b = state.beacons[i];
      if (b.collected) continue;
      const pulse = 1 + 0.18 * Math.sin(frame * 0.09 + i);
      const halo = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 26 * pulse);
      halo.addColorStop(0, 'rgba(124, 232, 214, 0.65)');
      halo.addColorStop(1, 'rgba(124, 232, 214, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#7ce8d6';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 10 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#e8fffb';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Asteroides
    for (let i = 0; i < state.asteroids.length; i++) {
      const a = state.asteroids[i];
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.fillStyle = '#3d455c';
      ctx.strokeStyle = '#7e8aa8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      a.verts.forEach((v, idx) => {
        if (idx === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Estela de la nave
    const ship = state.ship;
    if (ship.trail.length > 2) {
      ctx.beginPath();
      ship.trail.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = 'rgba(255, 212, 133, 0.25)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Partículas
    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      const alpha = pt.life / pt.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Nave (sonda espacial elegante)
    if (ship.alive) {
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(ship.angle);

      // Llama del motor
      if (ship.thrusting > 0.5) {
        const fl = 12 + Math.random() * 9;
        ctx.fillStyle = '#ffd485';
        ctx.beginPath();
        ctx.moveTo(-10, -4.5);
        ctx.lineTo(-10 - fl, 0);
        ctx.lineTo(-10, 4.5);
        ctx.closePath();
        ctx.fill();
      }

      // Casco
      ctx.fillStyle = '#eef4ff';
      ctx.strokeStyle = '#7ce8d6';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, 8.5);
      ctx.lineTo(-5.5, 0);
      ctx.lineTo(-9, -8.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cabina
      ctx.fillStyle = '#7ce8d6';
      ctx.beginPath();
      ctx.arc(2.5, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  // --- Eventos de teclado y botones ---
  window.addEventListener('keydown', (e) => {
    window.OrbitaAudio.ensure();
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = true; e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = true; e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
    if (e.key === 'r' || e.key === 'R') loadLevel(levelIdx);
    if (e.key === 'p' || e.key === 'P') ui.btnPause.click();
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  });

  ui.btnReset.addEventListener('click', () => loadLevel(levelIdx));
  ui.btnPause.addEventListener('click', () => {
    if (state.status !== 'playing') return;
    paused = !paused;
    ui.btnPause.textContent = paused ? '▶' : '⏸';
    if (paused) window.OrbitaAudio.setThrust(0);
  });

  ui.btnSound.addEventListener('click', () => {
    const next = !window.OrbitaAudio.isEnabled();
    window.OrbitaAudio.setEnabled(next);
    ui.btnSound.textContent = next ? '♪' : '✕';
    ui.btnSound.title = next ? 'Silenciar sonido' : 'Activar sonido';
  });

  let startLevelIdx = 0;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('custom') === '1') {
      const customRaw = localStorage.getItem('orbita_custom_level');
      if (customRaw) {
        const customLvl = JSON.parse(customRaw);
        window.ORBITA_LEVELS.push(customLvl);
        startLevelIdx = window.ORBITA_LEVELS.length - 1;
      }
    }
  } catch (_) {}

  loadLevel(startLevelIdx);

  function loop() {
    frame += 1;
    if (!paused) {
      updatePhysics();
    }
    updateHUD();
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
