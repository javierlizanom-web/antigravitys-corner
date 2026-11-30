// AUTOMATA: TALLER DE ENGRANAJES — Motor de física de transmisión, capas coaxiales y detección de atascos

const MODULE_PX = 3.6; // Radio primitivo R = (z * MODULE_PX) / 2
const TEETH_OPTIONS = [8, 12, 16, 24, 32];

function pitchRadius(teeth) {
  return (teeth * MODULE_PX) / 2;
}

/**
 * Resuelve las velocidades angulares (omega) y fases de engrane de todos los engranajes
 * usando BFS desde los motores. Detecta atascos mecánicos (bucles con conflicto de velocidad).
 */
function solveGearTrain(gears) {
  // Reiniciar estado dinámico
  for (const g of gears) {
    g.omega = null;
    g.jammed = false;
    g.driven = false;
    g.meshPhaseOffset = g.meshPhaseOffset || 0;
  }

  // Construir grafo de conexiones (engrane en misma capa o acoplamiento coaxial)
  const adj = new Map();
  for (const g of gears) adj.set(g.id, []);

  for (let i = 0; i < gears.length; i++) {
    for (let j = i + 1; j < gears.length; j++) {
      const a = gears[i];
      const b = gears[j];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);

      // 1. Acoplamiento coaxial (mismo eje, distinta capa)
      if (dist < 6 && a.layer !== b.layer) {
        adj.get(a.id).push({ to: b, type: 'coaxial' });
        adj.get(b.id).push({ to: a, type: 'coaxial' });
        continue;
      }

      // 2. Engrane por dientes (misma capa, tangencia de círculos primitivos)
      if (a.layer === b.layer) {
        const ideal = pitchRadius(a.teeth) + pitchRadius(b.teeth);
        if (Math.abs(dist - ideal) <= 4.5) {
          adj.get(a.id).push({ to: b, type: 'mesh' });
          adj.get(b.id).push({ to: a, type: 'mesh' });
        }
      }
    }
  }

  // BFS desde cada motor
  const motors = gears.filter(g => g.isMotor);
  const visited = new Set();

  for (const motor of motors) {
    if (visited.has(motor.id)) continue;
    const comp = [];
    const queue = [motor];
    motor.omega = motor.motorSpeed;
    motor.driven = true;
    motor.meshPhaseOffset = 0;
    visited.add(motor.id);
    let compJammed = false;

    while (queue.length > 0) {
      const curr = queue.shift();
      comp.push(curr);

      for (const edge of adj.get(curr.id)) {
        const next = edge.to;
        const expectedOmega = edge.type === 'coaxial'
          ? curr.omega
          : -curr.omega * (curr.teeth / next.teeth);

        if (next.omega === null) {
          next.omega = expectedOmega;
          next.driven = true;

          // Sincronizar fase visual de los dientes para que encajen sin solaparse
          if (edge.type === 'mesh') {
            const angleAB = Math.atan2(next.y - curr.y, next.x - curr.x);
            const pitchAngleB = (Math.PI * 2) / next.teeth;
            // En el punto de contacto, un diente de A encaja en un hueco de B
            const toothPhaseA = (angleAB - curr.meshPhaseOffset) * curr.teeth;
            next.meshPhaseOffset = (angleAB + Math.PI) + (toothPhaseA / next.teeth) + pitchAngleB * 0.5;
          } else {
            next.meshPhaseOffset = curr.meshPhaseOffset;
          }

          visited.add(next.id);
          queue.push(next);
        } else {
          // Comprobar conflicto de velocidad angular (atasco mecánico)
          if (Math.abs(next.omega - expectedOmega) > 0.015) {
            compJammed = true;
          }
        }
      }
    }

    if (compJammed) {
      for (const g of comp) {
        g.jammed = true;
        g.omega = 0;
      }
    }
  }

  // Engranajes no conectados a ningún motor quedan parados
  for (const g of gears) {
    if (g.omega === null) g.omega = 0;
  }

  return {
    anyJammed: gears.some(g => g.jammed),
    connections: adj
  };
}

/**
 * Calcula una posición imantada (coaxial o tangente de engrane) para colocar un engranaje.
 */
function computeSmartSnap(rawX, rawY, teeth, existingGears, preferredLayer = 0) {
  const rNew = pitchRadius(teeth);

  // 1. ¿Imán coaxial sobre el centro de un engranaje existente?
  for (const g of existingGears) {
    const d = Math.hypot(rawX - g.x, rawY - g.y);
    if (d < 16) {
      // Buscar una capa libre en ese eje (0 o 1)
      const layersAtAxle = existingGears
        .filter(o => Math.hypot(o.x - g.x, o.y - g.y) < 6)
        .map(o => o.layer);
      const freeLayer = layersAtAxle.includes(0) ? (layersAtAxle.includes(1) ? null : 1) : 0;
      if (freeLayer !== null) {
        return {
          x: g.x,
          y: g.y,
          layer: freeLayer,
          snapType: 'coaxial',
          anchorId: g.id,
          valid: !hasOverlap(g.x, g.y, rNew, freeLayer, existingGears)
        };
      }
    }
  }

  // 2. ¿Imán tangente al borde de un engranaje existente?
  let bestSnap = null;
  let bestErr = 22;

  for (const g of existingGears) {
    const ideal = pitchRadius(g.teeth) + rNew;
    const d = Math.hypot(rawX - g.x, rawY - g.y);
    const err = Math.abs(d - ideal);
    if (err < bestErr && d > 1) {
      const angle = Math.atan2(rawY - g.y, rawX - g.x);
      const sx = g.x + Math.cos(angle) * ideal;
      const sy = g.y + Math.sin(angle) * ideal;
      if (!hasOverlap(sx, sy, rNew, g.layer, existingGears, g.id)) {
        bestErr = err;
        bestSnap = {
          x: sx,
          y: sy,
          layer: g.layer,
          snapType: 'mesh',
          anchorId: g.id,
          valid: true
        };
      }
    }
  }

  if (bestSnap) return bestSnap;

  // 3. Posición libre en la capa preferida
  return {
    x: rawX,
    y: rawY,
    layer: preferredLayer,
    snapType: 'free',
    anchorId: null,
    valid: !hasOverlap(rawX, rawY, rNew, preferredLayer, existingGears)
  };
}

/**
 * Comprueba si un nuevo engranaje solaparía físicamente con otro de la misma capa.
 */
function hasOverlap(x, y, rNew, layer, gears, ignoreId = null) {
  for (const g of gears) {
    if (g.id === ignoreId) continue;
    if (g.layer !== layer) continue;
    const minDist = pitchRadius(g.teeth) + rNew - 3.5;
    const d = Math.hypot(x - g.x, y - g.y);
    if (d < minDist) return true;
  }
  return false;
}
