// FORJA DE PLANETAS — Renderizador de esfera 3D con ruido FBM 3D sin costuras,
// atmósfera, brillo especular oceánico, nubes, luces nocturnas y anillos planetarios.

(function () {
  const canvas = document.getElementById('space-canvas');
  const ctx = canvas.getContext('2d');

  // Buffer de la esfera renderizado a 230x230 y escalado suavemente para 60 FPS constantes
  const SPHERE_RES = 230;
  const sphereCanvas = document.createElement('canvas');
  sphereCanvas.width = SPHERE_RES;
  sphereCanvas.height = SPHERE_RES;
  const spCtx = sphereCanvas.getContext('2d');
  const spImg = spCtx.createImageData(SPHERE_RES, SPHERE_RES);

  // Estrellas de fondo deterministas
  const STARS = Array.from({ length: 180 }, (_, i) => ({
    x: ((i * 197 + 31) % canvas.width),
    y: ((i * 131 + 53) % canvas.height),
    r: (i % 7 === 0) ? 1.6 : 0.9,
    a: 0.35 + (i % 5) * 0.14
  }));

  const SYLLABLES = ['KEP', 'VES', 'AUR', 'CYG', 'LYR', 'VEL', 'SOL', 'NYX', 'CAL', 'ORX', 'THU', 'ZEN'];

  const PRESETS = {
    earth:  { sea: 52, temp: 15,  clouds: 48, rings: false, cities: true,  mode: 'earth',  atmo: [90, 175, 255] },
    mars:   { sea: 8,  temp: -25, clouds: 14, rings: false, cities: false, mode: 'mars',   atmo: [235, 130, 88] },
    europa: { sea: 20, temp: -58, clouds: 22, rings: false, cities: false, mode: 'ice',    atmo: [155, 220, 255] },
    saturn: { sea: 40, temp: -10, clouds: 65, rings: true,  cities: false, mode: 'earth',  atmo: [238, 200, 132] },
    lava:   { sea: 34, temp: 72,  clouds: 28, rings: false, cities: false, mode: 'lava',   atmo: [255, 110, 58] }
  };

  const state = {
    seed: 42,
    mode: 'earth',
    sea: 52,
    temp: 15,
    clouds: 48,
    sunDeg: 35,
    rings: false,
    cities: true,
    autoSpin: true,
    rotY: 0,
    rotX: 0.22,
    cloudOffset: 0,
    atmo: [90, 175, 255],
    dragging: false,
    lastX: 0,
    lastY: 0
  };

  // Ruido Value 3D rápido y sin costuras para la esfera
  function hash3(x, y, z, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(seed, 1274126177);
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function smoothstep(t) { return t * t * (3 - 2 * t); }

  function noise3(x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = smoothstep(x - xi), yf = smoothstep(y - yi), zf = smoothstep(z - zi);

    const n000 = hash3(xi, yi, zi, seed);
    const n100 = hash3(xi + 1, yi, zi, seed);
    const n010 = hash3(xi, yi + 1, zi, seed);
    const n110 = hash3(xi + 1, yi + 1, zi, seed);
    const n001 = hash3(xi, yi, zi + 1, seed);
    const n101 = hash3(xi + 1, yi, zi + 1, seed);
    const n011 = hash3(xi, yi + 1, zi + 1, seed);
    const n111 = hash3(xi + 1, yi + 1, zi + 1, seed);

    const x00 = n000 + (n100 - n000) * xf;
    const x10 = n010 + (n110 - n010) * xf;
    const x01 = n001 + (n101 - n001) * xf;
    const x11 = n011 + (n111 - n011) * xf;

    const y0 = x00 + (x10 - x00) * yf;
    const y1 = x01 + (x11 - x01) * yf;
    return y0 + (y1 - y0) * zf;
  }

  function fbm3(x, y, z, seed, octaves) {
    let val = 0, amp = 0.52, freq = 1.0;
    for (let i = 0; i < octaves; i++) {
      val += noise3(x * freq, y * freq, z * freq, seed + i * 31) * amp;
      freq *= 2.05;
      amp *= 0.5;
    }
    return val;
  }

  function updatePlanetCard() {
    const s = state.seed;
    const pre = SYLLABLES[s % SYLLABLES.length];
    const num = 100 + ((s * 73) % 890);
    const letter = ['b', 'c', 'd', 'e'][s % 4];
    document.getElementById('planet-name').textContent = `${pre}-${num} ${letter.toUpperCase()}`;

    const grav = (0.65 + ((s * 19) % 110) / 100).toFixed(2);
    const dayH = 14 + ((s * 11) % 26);
    const hab = state.mode === 'earth' && state.temp > -5 && state.temp < 38 && state.sea > 25 ? 'Óptima' :
                state.mode === 'lava' ? 'Extrema' : 'Hostil';
    document.getElementById('planet-meta').innerHTML = `
      <div>GRAVEDAD: <b>${grav} g</b></div>
      <div>DÍA: <b>${dayH} h</b></div>
      <div>TEMP: <b>${state.temp} °C</b></div>
      <div>VIDA: <b>${hab}</b></div>
    `;
  }

  function renderSphere() {
    const data = spImg.data;
    const R = SPHERE_RES / 2;
    const rMax = R - 2;

    const sunRad = (state.sunDeg * Math.PI) / 180;
    const lx = Math.sin(sunRad);
    const ly = -0.26;
    const lz = Math.cos(sunRad);
    const lLen = Math.hypot(lx, ly, lz);
    const Lx = lx / lLen, Ly = ly / lLen, Lz = lz / lLen;

    const cosY = Math.cos(state.rotY), sinY = Math.sin(state.rotY);
    const cosX = Math.cos(state.rotX), sinX = Math.sin(state.rotX);
    const cosC = Math.cos(state.rotY + state.cloudOffset), sinC = Math.sin(state.rotY + state.cloudOffset);

    const seaLevel = 0.25 + (state.sea / 100) * 0.52;
    const iceLat = Math.max(0.18, Math.min(0.98, 0.78 + (state.temp - 15) * 0.008));
    const cloudThresh = 1.05 - (state.clouds / 100) * 0.62;

    for (let py = 0; py < SPHERE_RES; py++) {
      const ny = (py - R) / rMax;
      for (let px = 0; px < SPHERE_RES; px++) {
        const nx = (px - R) / rMax;
        const d2 = nx * nx + ny * ny;
        const idx = (py * SPHERE_RES + px) * 4;

        if (d2 > 1.0) {
          data[idx + 3] = 0;
          continue;
        }

        const nz = Math.sqrt(1.0 - d2);

        // Coordenadas rotadas del planeta
        const rx1 = nx * cosY + nz * sinY;
        const rz1 = -nx * sinY + nz * cosY;
        const ry2 = ny * cosX - rz1 * sinX;
        const rz2 = ny * sinX + rz1 * cosX;

        const h = fbm3(rx1 * 2.1 + 5, ry2 * 2.1 + 5, rz2 * 2.1 + 5, state.seed, 4);
        const absLat = Math.abs(ry2);

        let r = 40, g = 90, b = 170;
        let isOcean = false;
        let isLavaGlow = false;

        if (state.mode === 'lava') {
          if (h < seaLevel) {
            r = 255; g = 92 + Math.floor((h / seaLevel) * 90); b = 22;
            isLavaGlow = true;
          } else {
            const k = (h - seaLevel) / (1 - seaLevel);
            r = 46 + k * 42; g = 34 + k * 28; b = 32 + k * 22;
          }
        } else if (state.mode === 'mars') {
          if (absLat > iceLat + 0.08) {
            r = 235; g = 230; b = 225;
          } else if (h < seaLevel) {
            r = 128; g = 62; b = 42;
          } else {
            const k = (h - seaLevel) / (1 - seaLevel);
            r = 188 + k * 46; g = 94 + k * 40; b = 56 + k * 24;
          }
        } else if (state.mode === 'ice') {
          const crack = Math.abs(h - 0.5);
          if (crack < 0.04) {
            r = 115; g = 165; b = 205;
          } else {
            r = 212 + h * 35; g = 228 + h * 24; b = 242 + h * 12;
          }
        } else {
          // Tierra viva
          if (absLat > iceLat - (h - 0.5) * 0.14) {
            r = 238; g = 244; b = 250;
          } else if (h < seaLevel) {
            isOcean = true;
            const depth = h / seaLevel;
            r = 18 + depth * 24;
            g = 58 + depth * 72;
            b = 125 + depth * 82;
          } else {
            const elev = (h - seaLevel) / Math.max(0.01, 1 - seaLevel);
            if (elev < 0.06) {
              r = 214; g = 198; b = 148; // Playa
            } else if (elev > 0.65) {
              r = 145 + elev * 75; g = 140 + elev * 72; b = 138 + elev * 75; // Montaña
            } else if (state.temp > 34) {
              r = 208; g = 166; b = 104; // Desierto
            } else {
              r = 56 + elev * 45; g = 128 - elev * 22; b = 64 + elev * 15; // Bosque / pradera
            }
          }
        }

        // Iluminación difusa + brillo especular oceánico
        const ndotl = nx * Lx + ny * Ly + nz * Lz;
        const diffuse = isLavaGlow ? 1.0 : Math.max(0.05, Math.min(1.0, ndotl * 1.15 + 0.08));

        let spec = 0;
        if (isOcean && ndotl > 0) {
          const hx = Lx, hy = Ly, hz = Lz + 1;
          const hLen = Math.hypot(hx, hy, hz);
          const ndoth = Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen);
          spec = Math.pow(ndoth, 28) * 145;
        }

        r = r * diffuse + spec;
        g = g * diffuse + spec;
        b = b * diffuse + spec;

        // Nubes suaves
        if (state.clouds > 0) {
          const cx1 = nx * cosC + nz * sinC;
          const cz1 = -nx * sinC + nz * cosC;
          const cy2 = ny * cosX - cz1 * sinX;
          const cz2 = ny * sinX + cz1 * cosX;
          const cl = fbm3(cx1 * 3.1 + 12, cy2 * 3.1 + 12, cz2 * 3.1 + 12, state.seed + 99, 3);
          if (cl > cloudThresh) {
            const ca = Math.min(0.88, (cl - cloudThresh) * 3.2);
            const cLit = Math.max(0.08, ndotl * 1.1 + 0.12);
            r = r * (1 - ca) + 245 * cLit * ca;
            g = g * (1 - ca) + 248 * cLit * ca;
            b = b * (1 - ca) + 255 * cLit * ca;
          }
        }

        // Luces nocturnas de civilización en la cara oscura de continentes habitables
        if (state.cities && !isOcean && !isLavaGlow && ndotl < 0.04 && absLat < iceLat - 0.1) {
          const cityN = noise3(rx1 * 18, ry2 * 18, rz2 * 18, state.seed + 555);
          if (cityN > 0.78) {
            const nightMask = Math.min(1, (-ndotl + 0.04) * 4.5);
            const glow = (cityN - 0.78) * 4.5 * nightMask;
            r += 255 * glow;
            g += 196 * glow;
            b += 95 * glow;
          }
        }

        // Dispersión atmosférica en el borde (efecto Fresnel)
        const rim = Math.pow(1 - nz, 3.0) * Math.max(0.15, ndotl + 0.35);
        r += state.atmo[0] * rim * 0.95;
        g += state.atmo[1] * rim * 0.95;
        b += state.atmo[2] * rim * 0.95;

        data[idx]     = Math.min(255, Math.max(0, r));
        data[idx + 1] = Math.min(255, Math.max(0, g));
        data[idx + 2] = Math.min(255, Math.max(0, b));
        data[idx + 3] = 255;
      }
    }

    spCtx.putImageData(spImg, 0, 0);
  }

  function drawRings(cx, cy, radius, backHalf) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.26);
    const startA = backHalf ? Math.PI : 0;
    const endA = backHalf ? Math.PI * 2 : Math.PI;
    const bands = [
      [1.36, 1.54, 'rgba(218, 198, 162, 0.42)'],
      [1.56, 1.82, 'rgba(186, 164, 130, 0.56)'],
      [1.86, 2.02, 'rgba(150, 135, 112, 0.32)']
    ];
    for (const [rIn, rOut, col] of bands) {
      ctx.strokeStyle = col;
      ctx.lineWidth = (rOut - rIn) * radius;
      const rMid = ((rIn + rOut) * 0.5) * radius;
      ctx.beginPath();
      ctx.ellipse(0, 0, rMid, rMid * 0.28, 0, startA, endA);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScene() {
    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2;
    const drawR = 178;

    ctx.fillStyle = '#06080d';
    ctx.fillRect(0, 0, w, h);

    // Estrellas
    for (const s of STARS) {
      ctx.fillStyle = `rgba(225, 236, 255, ${s.a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Halo exterior suave
    const halo = ctx.createRadialGradient(cx, cy, drawR * 0.85, cx, cy, drawR * 1.28);
    halo.addColorStop(0, `rgba(${state.atmo[0]}, ${state.atmo[1]}, ${state.atmo[2]}, 0.32)`);
    halo.addColorStop(1, 'rgba(6, 8, 13, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, drawR * 1.28, 0, Math.PI * 2); ctx.fill();

    if (state.rings) drawRings(cx, cy, drawR, true);

    renderSphere();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sphereCanvas, cx - drawR, cy - drawR, drawR * 2, drawR * 2);

    if (state.rings) drawRings(cx, cy, drawR, false);
  }

  // Arrastrar planeta
  canvas.addEventListener('pointerdown', e => {
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.rotY -= dx * 0.01;
    state.rotX = Math.max(-1.1, Math.min(1.1, state.rotX + dy * 0.008));
  });
  canvas.addEventListener('pointerup', () => { state.dragging = false; });

  // Controles UI
  const slSea = document.getElementById('sl-sea');
  const slTemp = document.getElementById('sl-temp');
  const slClouds = document.getElementById('sl-clouds');
  const slSun = document.getElementById('sl-sun');
  const chkRings = document.getElementById('chk-rings');
  const chkCities = document.getElementById('chk-cities');
  const chkSpin = document.getElementById('chk-spin');

  function syncUI() {
    slSea.value = state.sea; document.getElementById('val-sea').textContent = `${state.sea}%`;
    slTemp.value = state.temp; document.getElementById('val-temp').textContent = `${state.temp} °C`;
    slClouds.value = state.clouds; document.getElementById('val-clouds').textContent = `${state.clouds}%`;
    slSun.value = state.sunDeg; document.getElementById('val-sun').textContent = `${state.sunDeg}°`;
    chkRings.checked = state.rings;
    chkCities.checked = state.cities;
    updatePlanetCard();
  }

  slSea.addEventListener('input', () => { state.sea = Number(slSea.value); syncUI(); });
  slTemp.addEventListener('input', () => { state.temp = Number(slTemp.value); syncUI(); });
  slClouds.addEventListener('input', () => { state.clouds = Number(slClouds.value); syncUI(); });
  slSun.addEventListener('input', () => { state.sunDeg = Number(slSun.value); syncUI(); });
  chkRings.addEventListener('change', () => { state.rings = chkRings.checked; });
  chkCities.addEventListener('change', () => { state.cities = chkCities.checked; });
  chkSpin.addEventListener('change', () => { state.autoSpin = chkSpin.checked; });

  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      Object.assign(state, p);
      document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('active', b === btn));
      syncUI();
    });
  });

  document.getElementById('btn-seed').addEventListener('click', () => {
    state.seed = Math.floor(Math.random() * 99999);
    syncUI();
  });

  document.getElementById('btn-png').addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = `planeta-${document.getElementById('planet-name').textContent.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  });

  syncUI();

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.autoSpin && !state.dragging) {
      state.rotY += dt * 0.24;
    }
    state.cloudOffset += dt * 0.06;
    drawScene();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
