// TÚNEL DE VIENTO — Solver Euleriano Navier-Stokes 2D (Stable Fluids + obstáculos sólidos)
// Cuadrícula compacta con Float32Array para 60 FPS en Canvas puro.

class WindTunnelFluid {
  constructor(nx = 132, ny = 68) {
    this.nx = nx;
    this.ny = ny;
    this.size = nx * ny;

    this.u = new Float32Array(this.size);
    this.v = new Float32Array(this.size);
    this.uPrev = new Float32Array(this.size);
    this.vPrev = new Float32Array(this.size);

    this.dye = new Float32Array(this.size);
    this.dyePrev = new Float32Array(this.size);

    this.p = new Float32Array(this.size);
    this.div = new Float32Array(this.size);

    // 1 = sólido (obstáculo), 0 = fluido libre
    this.solid = new Uint8Array(this.size);

    this.windSpeed = 1.65;
    this.smokeBands = 9;
    this.resetBorders();
  }

  idx(x, y) {
    return y * this.nx + x;
  }

  resetBorders() {
    this.solid.fill(0);
    for (let x = 0; x < this.nx; x++) {
      this.solid[this.idx(x, 0)] = 1;
      this.solid[this.idx(x, this.ny - 1)] = 1;
    }
  }

  clearFluid() {
    this.u.fill(0);
    this.v.fill(0);
    this.dye.fill(0);
    this.p.fill(0);
  }

  clearObstacles() {
    this.resetBorders();
  }

  paintObstacle(cx, cy, radius, erase = false) {
    const r2 = radius * radius;
    const x0 = Math.max(3, Math.floor(cx - radius));
    const x1 = Math.min(this.nx - 3, Math.ceil(cx + radius));
    const y0 = Math.max(2, Math.floor(cy - radius));
    const y1 = Math.min(this.ny - 3, Math.ceil(cy + radius));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
          const i = this.idx(x, y);
          this.solid[i] = erase ? 0 : 1;
          if (!erase) {
            this.u[i] = 0;
            this.v[i] = 0;
            this.dye[i] = 0;
          }
        }
      }
    }
  }

  /** Coloca perfiles aerodinámicos clásicos en el túnel */
  loadPreset(name, angleDeg = 8) {
    this.resetBorders();
    this.clearFluid();

    const cx = Math.floor(this.nx * 0.30);
    const cy = Math.floor(this.ny * 0.50);

    if (name === 'cylinder') {
      this.paintObstacle(cx, cy, 7.5, false);
    } else if (name === 'airfoil') {
      // Perfil alar NACA simétrico/arqueado rotado angleDeg
      const chord = 34;
      const rad = (angleDeg * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);
      for (let y = 2; y < this.ny - 2; y++) {
        for (let x = 3; x < this.nx - 3; x++) {
          const dx = x - cx;
          const dy = y - cy;
          // Rotar hacia coordenadas locales del ala
          const lx = dx * cosA + dy * sinA + chord * 0.4;
          const ly = -dx * sinA + dy * cosA;
          const t = lx / chord;
          if (t >= 0 && t <= 1) {
            // Espesor NACA 0018 + ligera curvatura
            const halfThick = 0.20 * chord * (
              0.2969 * Math.sqrt(t) - 0.1260 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1015 * t ** 4
            );
            const camber = -0.06 * chord * Math.sin(Math.PI * t);
            if (Math.abs(ly - camber) <= halfThick) {
              this.solid[this.idx(x, y)] = 1;
            }
          }
        }
      }
    } else if (name === 'venturi') {
      // Tobera Venturi (estrechamiento arriba y abajo para acelerar el flujo)
      for (let x = 22; x < 72; x++) {
        const s = Math.sin(((x - 22) / 50) * Math.PI);
        const h = Math.floor(s * 16);
        for (let y = 1; y <= 1 + h; y++) this.solid[this.idx(x, y)] = 1;
        for (let y = this.ny - 2 - h; y < this.ny - 1; y++) this.solid[this.idx(x, y)] = 1;
      }
    } else if (name === 'double') {
      // Dos cilindros desfasados (interacción de estelas)
      this.paintObstacle(cx - 4, cy - 10, 6.2, false);
      this.paintObstacle(cx + 16, cy + 9, 6.2, false);
    } else if (name === 'car') {
      // Silueta aerodinámica sencilla de coche deportivo
      for (let y = 2; y < this.ny - 2; y++) {
        for (let x = 18; x < 64; x++) {
          const dx = (x - 18) / 46; // 0..1
          const roof = cy + 10 - (
            dx < 0.28 ? dx * 32 :
            dx < 0.55 ? 9 + Math.sin(((dx - 0.28) / 0.27) * Math.PI) * 8 :
            dx < 0.85 ? 11 - (dx - 0.55) * 14 : 7
          );
          if (y >= roof && y <= cy + 12) {
            this.solid[this.idx(x, y)] = 1;
          }
        }
      }
    }
  }

  step(dt = 0.22) {
    const nx = this.nx;
    const ny = this.ny;

    // 1. Inyección de aire laminar y bandas de humo en la entrada izquierda
    for (let y = 2; y < ny - 2; y++) {
      const i1 = this.idx(1, y);
      const i2 = this.idx(2, y);
      if (!this.solid[i1]) {
        this.u[i1] = this.windSpeed;
        this.v[i1] = 0;
        const band = Math.floor(((y - 2) / (ny - 4)) * (this.smokeBands * 2));
        this.dye[i1] = band % 2 === 0 ? 1.0 : 0.04;
      }
      if (!this.solid[i2]) {
        this.u[i2] = this.windSpeed;
      }
    }

    // 2. Proyección inicial (incompresibilidad)
    this.project(16);

    // 3. Advección de velocidad
    this.uPrev.set(this.u);
    this.vPrev.set(this.v);
    this.advect(this.u, this.uPrev, this.uPrev, this.vPrev, dt, 0.998);
    this.advect(this.v, this.vPrev, this.uPrev, this.vPrev, dt, 0.998);

    // 4. Proyección tras advección
    this.project(14);

    // 5. Advección del humo (tinte)
    this.dyePrev.set(this.dye);
    this.advect(this.dye, this.dyePrev, this.u, this.v, dt, 0.996);

    // Salida abierta a la derecha (condición de gradiente nulo)
    for (let y = 1; y < ny - 1; y++) {
      const iLast = this.idx(nx - 1, y);
      const iPrev = this.idx(nx - 2, y);
      this.u[iLast] = this.u[iPrev];
      this.v[iLast] = this.v[iPrev];
      this.dye[iLast] = this.dye[iPrev];
    }
  }

  project(iterations) {
    const nx = this.nx;
    const ny = this.ny;
    const u = this.u;
    const v = this.v;
    const p = this.p;
    const div = this.div;
    const solid = this.solid;

    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x;
        if (solid[i]) {
          u[i] = 0;
          v[i] = 0;
          div[i] = 0;
          p[i] = 0;
          continue;
        }
        div[i] = -0.5 * (u[i + 1] - u[i - 1] + v[i + nx] - v[i - nx]);
        p[i] = 0;
      }
    }

    for (let it = 0; it < iterations; it++) {
      for (let y = 1; y < ny - 1; y++) {
        for (let x = 1; x < nx - 1; x++) {
          const i = y * nx + x;
          if (solid[i]) continue;
          const sL = solid[i - 1] ? 0 : 1;
          const sR = solid[i + 1] ? 0 : 1;
          const sT = solid[i - nx] ? 0 : 1;
          const sB = solid[i + nx] ? 0 : 1;
          const denom = sL + sR + sT + sB;
          if (denom === 0) continue;
          p[i] = (div[i] + sL * p[i - 1] + sR * p[i + 1] + sT * p[i - nx] + sB * p[i + nx]) / denom;
        }
      }
    }

    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x;
        if (solid[i]) {
          u[i] = 0;
          v[i] = 0;
          continue;
        }
        const pL = solid[i - 1] ? p[i] : p[i - 1];
        const pR = solid[i + 1] ? p[i] : p[i + 1];
        const pT = solid[i - nx] ? p[i] : p[i - nx];
        const pB = solid[i + nx] ? p[i] : p[i + nx];
        u[i] -= 0.5 * (pR - pL);
        v[i] -= 0.5 * (pB - pT);
      }
    }
  }

  advect(dst, src, velU, velV, dt, decay) {
    const nx = this.nx;
    const ny = this.ny;
    const solid = this.solid;

    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const i = y * nx + x;
        if (solid[i]) {
          dst[i] = 0;
          continue;
        }
        let px = x - dt * velU[i] * 2.2;
        let py = y - dt * velV[i] * 2.2;

        if (px < 0.5) px = 0.5;
        if (px > nx - 1.5) px = nx - 1.5;
        if (py < 0.5) py = 0.5;
        if (py > ny - 1.5) py = ny - 1.5;

        const x0 = Math.floor(px);
        const y0 = Math.floor(py);
        const x1 = x0 + 1;
        const y1 = y0 + 1;
        const sx = px - x0;
        const sy = py - y0;

        const v00 = src[y0 * nx + x0];
        const v10 = src[y0 * nx + x1];
        const v01 = src[y1 * nx + x0];
        const v11 = src[y1 * nx + x1];

        const top = v00 * (1 - sx) + v10 * sx;
        const bot = v01 * (1 - sx) + v11 * sx;
        dst[i] = (top * (1 - sy) + bot * sy) * decay;
      }
    }
  }

  /** Estima velocidad máxima y turbulencia (vorticidad media) para telemetría */
  getTelemetry() {
    let maxSpeed = 0;
    let vortSum = 0;
    let count = 0;
    const nx = this.nx;
    for (let y = 2; y < this.ny - 2; y++) {
      for (let x = 4; x < nx - 2; x++) {
        const i = y * nx + x;
        if (this.solid[i]) continue;
        const spd = Math.hypot(this.u[i], this.v[i]);
        if (spd > maxSpeed) maxSpeed = spd;
        const curl = (this.v[i + 1] - this.v[i - 1]) - (this.u[i + nx] - this.u[i - nx]);
        vortSum += Math.abs(curl);
        count++;
      }
    }
    return {
      maxSpeed,
      turbulence: count > 0 ? vortSum / count : 0
    };
  }
}
