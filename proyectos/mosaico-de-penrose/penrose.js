// MOSAICO DE PENROSE (P3) — Subdivisión de triángulos de Robinson, fusión en rombos,
// Arcos de Ammann, pintura con simetría 5x y exportación PNG + SVG vectorial.

const PHI = (1 + Math.sqrt(5)) / 2;

const PALETTES = {
  lisbon: {
    bg: '#f5efe2',
    thick: '#2c5b8c',
    thin: '#e8dcc3',
    edge: '#1d3552',
    arc1: '#d99a3b',
    arc2: '#73b3c7',
    swatches: ['#2c5b8c', '#d99a3b', '#c75c3e', '#508c7a', '#e8dcc3', '#1f2b3d']
  },
  cathedral: {
    bg: '#101218',
    thick: '#8c233a',
    thin: '#244b85',
    edge: '#0a0b0e',
    arc1: '#f0c45d',
    arc2: '#63d9c8',
    swatches: ['#8c233a', '#244b85', '#e3a73b', '#2b8a6b', '#7b3fa1', '#d95b38']
  },
  jade: {
    bg: '#141a18',
    thick: '#2e6e60',
    thin: '#c27b48',
    edge: '#0f1412',
    arc1: '#f2d398',
    arc2: '#74d1b8',
    swatches: ['#2e6e60', '#c27b48', '#e6c27a', '#1d453d', '#9e4736', '#d8e3dc']
  },
  ink: {
    bg: '#f4f0e6',
    thick: '#e4dfd2',
    thin: '#faf8f2',
    edge: '#2b2d30',
    arc1: '#b84b39',
    arc2: '#2c5473',
    swatches: ['#b84b39', '#2c5473', '#2b2d30', '#d4a348', '#e4dfd2', '#faf8f2']
  }
};

function lerpPt(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Genera los triángulos de Robinson para un teselado Penrose P3 tras `generations` subdivisiones
 * y los empareja por su hipotenusa/base compartida en rombos completos (thick / thin).
 */
function generatePenroseRhombi(generations = 4, radius = 320) {
  // Estrella pentagonal inicial de 10 triángulos áureos agudos (type = 0 -> thick)
  let triangles = [];
  for (let i = 0; i < 10; i++) {
    const a1 = ((2 * i - 1) * Math.PI) / 10;
    const a2 = ((2 * i + 1) * Math.PI) / 10;
    const b = { x: radius * Math.cos(a1), y: radius * Math.sin(a1) };
    const c = { x: radius * Math.cos(a2), y: radius * Math.sin(a2) };
    const o = { x: 0, y: 0 };
    if (i % 2 === 0) {
      triangles.push({ type: 0, a: o, b, c });
    } else {
      triangles.push({ type: 0, a: o, b: c, c: b });
    }
  }

  for (let g = 0; g < generations; g++) {
    const next = [];
    for (const tri of triangles) {
      const { type, a, b, c } = tri;
      if (type === 0) {
        // Mitad de rombo FINO (36°-72°-72°, vértice a, base b-c) -> 1 fino + 1 grueso
        const p = lerpPt(a, b, 1 / PHI);
        next.push({ type: 0, a: c, b: p, c: b });
        next.push({ type: 1, a: p, b: c, c: a });
      } else {
        // Mitad de rombo GRUESO (108°-36°-36°, vértice a, base b-c) -> 2 gruesos + 1 fino
        const q = lerpPt(b, a, 1 / PHI);
        const r = lerpPt(b, c, 1 / PHI);
        next.push({ type: 1, a: r, b: c, c: a });
        next.push({ type: 1, a: q, b: r, c: b });
        next.push({ type: 0, a: r, b: q, c: a });
      }
    }
    triangles = next;
  }

  // Emparejar mitades de rombo que comparten la base (b, c)
  const edgeMap = new Map();
  const keyOf = (p1, p2) => {
    const k1 = `${Math.round(p1.x * 10)},${Math.round(p1.y * 10)}`;
    const k2 = `${Math.round(p2.x * 10)},${Math.round(p2.y * 10)}`;
    return k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
  };

  const rhombi = [];
  for (const tri of triangles) {
    const k = keyOf(tri.b, tri.c);
    if (edgeMap.has(k)) {
      const other = edgeMap.get(k);
      edgeMap.delete(k);
      const pts = [tri.a, tri.b, other.a, tri.c];
      const cx = (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4;
      const cy = (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4;
      rhombi.push({
        id: rhombi.length,
        kind: tri.type === 1 ? 'thick' : 'thin',
        pts,
        cx,
        cy,
        customColor: null
      });
    } else {
      edgeMap.set(k, tri);
    }
  }

  return rhombi;
}

// Solo inicializar UI si estamos en el navegador (permite importar generatePenroseRhombi desde Node para tests)
if (typeof document !== 'undefined') {
  const canvas = document.getElementById('penrose-canvas');
  const ctx = canvas.getContext('2d');
  const elGenLabel = document.getElementById('gen-label');
  const elTileStats = document.getElementById('tile-stats');
  const elPhiReadout = document.getElementById('phi-readout');
  const elSwatches = document.getElementById('swatches');

  const state = {
    gen: 4,
    palKey: 'lisbon',
    showAmmann: true,
    showEdges: true,
    spin: false,
    sym5: true,
    angle: 0,
    activeSwatch: '#d99a3b',
    rhombi: []
  };

  function rebuild() {
    state.rhombi = generatePenroseRhombi(state.gen, 315);
    const thick = state.rhombi.filter(r => r.kind === 'thick').length;
    const thin = state.rhombi.filter(r => r.kind === 'thin').length;
    const ratio = thin > 0 ? (thick / thin).toFixed(4) : '—';
    elGenLabel.textContent = `GEN ${state.gen}`;
    elTileStats.textContent = `${state.rhombi.length} rombos (${thick} gruesos · ${thin} finos)`;
    elPhiReadout.textContent = `${ratio} (φ ≈ 1.6180)`;
  }

  function renderSwatches() {
    const pal = PALETTES[state.palKey];
    elSwatches.innerHTML = '';
    if (!pal.swatches.includes(state.activeSwatch)) {
      state.activeSwatch = pal.swatches[0];
    }
    for (const col of pal.swatches) {
      const b = document.createElement('button');
      b.className = `swatch ${state.activeSwatch === col ? 'active' : ''}`;
      b.style.background = col;
      b.title = col;
      b.addEventListener('click', () => {
        state.activeSwatch = col;
        renderSwatches();
      });
      elSwatches.appendChild(b);
    }
  }

  function pointInQuad(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y;
      const xj = pts[j].x, yj = pts[j].y;
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function drawScene() {
    const pal = PALETTES[state.palKey];
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(state.angle);

    for (const r of state.rhombi) {
      const [p0, p1, p2, p3] = r.pts;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();

      ctx.fillStyle = r.customColor || (r.kind === 'thick' ? pal.thick : pal.thin);
      ctx.fill();

      if (state.showEdges) {
        ctx.strokeStyle = pal.edge;
        ctx.lineWidth = state.gen >= 5 ? 0.75 : 1.25;
        ctx.stroke();
      }

      if (state.showAmmann) {
        // Arcos de Ammann estilizados uniendo puntos medios de lados adyacentes
        const m01 = lerpPt(p0, p1, 0.5);
        const m12 = lerpPt(p1, p2, 0.5);
        const m23 = lerpPt(p2, p3, 0.5);
        const m30 = lerpPt(p3, p0, 0.5);

        ctx.lineWidth = state.gen >= 5 ? 1.1 : 1.7;
        ctx.strokeStyle = pal.arc1;
        ctx.beginPath();
        ctx.moveTo(m01.x, m01.y);
        ctx.quadraticCurveTo(r.cx, r.cy, m30.x, m30.y);
        ctx.stroke();

        ctx.strokeStyle = pal.arc2;
        ctx.beginPath();
        ctx.moveTo(m12.x, m12.y);
        ctx.quadraticCurveTo(r.cx, r.cy, m23.x, m23.y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function exportSVG() {
    const pal = PALETTES[state.palKey];
    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2;
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`,
      `<rect width="100%" height="100%" fill="${pal.bg}"/>`,
      `<g transform="translate(${cx},${cy})">`
    ];
    for (const r of state.rhombi) {
      const ptsStr = r.pts.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
      const fill = r.customColor || (r.kind === 'thick' ? pal.thick : pal.thin);
      const stroke = state.showEdges ? pal.edge : 'none';
      parts.push(`<polygon points="${ptsStr}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`);
    }
    parts.push('</g></svg>');
    const blob = new Blob([parts.join('\n')], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = `penrose-p3-gen${state.gen}.svg`;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Pintura interactiva con simetría pentagonal opcional (5x)
  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / rect.width) - canvas.width / 2;
    const sy = (e.clientY - rect.top) * (canvas.height / rect.height) - canvas.height / 2;
    // Deshacer rotación actual
    const cosA = Math.cos(-state.angle);
    const sinA = Math.sin(-state.angle);
    const mx = sx * cosA - sy * sinA;
    const my = sx * sinA + sy * cosA;

    const reps = state.sym5 ? 5 : 1;
    for (let k = 0; k < reps; k++) {
      const a = (k * Math.PI * 2) / 5;
      const rx = mx * Math.cos(a) - my * Math.sin(a);
      const ry = mx * Math.sin(a) + my * Math.cos(a);
      for (const r of state.rhombi) {
        if (pointInQuad(rx, ry, r.pts)) {
          r.customColor = state.activeSwatch;
          break;
        }
      }
    }
  });

  // Eventos UI
  document.getElementById('btn-gen-down').addEventListener('click', () => {
    if (state.gen > 1) { state.gen--; rebuild(); }
  });
  document.getElementById('btn-gen-up').addEventListener('click', () => {
    if (state.gen < 6) { state.gen++; rebuild(); }
  });
  document.getElementById('chk-ammann').addEventListener('change', e => { state.showAmmann = e.target.checked; });
  document.getElementById('chk-edges').addEventListener('change', e => { state.showEdges = e.target.checked; });
  document.getElementById('chk-spin').addEventListener('change', e => { state.spin = e.target.checked; });
  document.getElementById('chk-sym5').addEventListener('change', e => { state.sym5 = e.target.checked; });
  document.getElementById('btn-reset-paint').addEventListener('click', () => {
    for (const r of state.rhombi) r.customColor = null;
  });

  document.querySelectorAll('#palette-buttons .btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.palKey = btn.dataset.pal;
      document.querySelectorAll('#palette-buttons .btn').forEach(b => b.classList.toggle('active', b === btn));
      renderSwatches();
    });
  });

  document.getElementById('btn-svg').addEventListener('click', exportSVG);
  document.getElementById('btn-png').addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = `penrose-p3-gen${state.gen}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  });

  rebuild();
  renderSwatches();

  function loop() {
    if (state.spin) state.angle += 0.0025;
    drawScene();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
