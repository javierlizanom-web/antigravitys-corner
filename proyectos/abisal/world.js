// Generación determinista de la Fosa de Vésper (0 m → 2.400 m)
window.AbisalWorld = (() => {
  const WORLD_W = 2200;
  const WORLD_H = 4800; // 2 px = 1 metro (0 m a 2.400 m)
  const CENTER_X = WORLD_W / 2;

  const BIOMES = [
    {
      name: 'Zona Crepuscular',
      minM: 0,
      maxM: 520,
      topColor: [10, 56, 86],
      botColor: [6, 26, 48],
      ambientLight: 0.72
    },
    {
      name: 'Bosque de Medusas',
      minM: 520,
      maxM: 1120,
      topColor: [6, 26, 48],
      botColor: [7, 13, 34],
      ambientLight: 0.22
    },
    {
      name: 'Fosa Hidrotermal',
      minM: 1120,
      maxM: 1780,
      topColor: [10, 12, 24],
      botColor: [18, 8, 12],
      ambientLight: 0.11
    },
    {
      name: 'Santuario Abisal',
      minM: 1780,
      maxM: 2500,
      topColor: [4, 7, 18],
      botColor: [2, 4, 12],
      ambientLight: 0.06
    }
  ];

  const CODEX = [
    {
      id: 'cardumen',
      icon: '🐟',
      name: 'Cardumen Plateado',
      zone: 'Zona Crepuscular (80–480 m)',
      reward: 35,
      desc: 'Peces reflectantes que siguen los haces de luz solar filtrados desde la superficie.'
    },
    {
      id: 'medusa',
      icon: '🪼',
      name: 'Medusa Lunar',
      zone: 'Bosque de Medusas (500–1.100 m)',
      reward: 65,
      desc: 'Campana translúcida con bioluminiscencia cian y violeta; pulsa en sincronía con las corrientes.'
    },
    {
      id: 'linterna',
      icon: '🐡',
      name: 'Pez Linterna Abisal',
      zone: 'Bosque / Fosa (750–1.550 m)',
      reward: 90,
      desc: 'Lleva un señuelo ámbar suspendido frente al rostro que parpadea como una pequeña brasa.'
    },
    {
      id: 'calamar',
      icon: '🦑',
      name: 'Calamar Espectral',
      zone: 'Fosa Hidrotermal (1.150–1.800 m)',
      reward: 130,
      desc: 'Se desliza entre las chimeneas volcánicas trazando estelas de tinta fosforescente.'
    },
    {
      id: 'leviatan',
      icon: '🐋',
      name: 'Leviatán de Vésper',
      zone: 'Santuario Abisal (1.800–2.300 m)',
      reward: 220,
      desc: 'Coloso pacífico de placas luminosas que rodea los monolitos cantando en infrasonidos.'
    },
    {
      id: 'boya',
      icon: '🛰',
      name: 'Boya Nautilus-I',
      zone: 'Zona Crepuscular (~290 m)',
      reward: 50,
      desc: 'Sonda perdida de la primera expedición. Su registro menciona «ecos demasiado ordenados para ser roca».'
    },
    {
      id: 'monolito1',
      icon: '🗿',
      name: 'Monolito del Umbral',
      zone: 'Bosque de Medusas (~920 m)',
      reward: 100,
      desc: 'Columna hexagonal cubierta de inscripciones resonantes. Vibra suavemente al recibir un pulso de sonar.'
    },
    {
      id: 'monolito2',
      icon: '🌋',
      name: 'Monolito de Basalto',
      zone: 'Fosa Hidrotermal (~1.540 m)',
      reward: 160,
      desc: 'Forjado junto a las chimeneas volcánicas; canaliza el calor geotérmico hacia la sima.'
    },
    {
      id: 'nucleo',
      icon: '💠',
      name: 'El Núcleo de Vésper',
      zone: 'Santuario Abisal (2.320 m)',
      reward: 500,
      desc: 'Antiguo faro acústico sumergido que equilibra las corrientes y canta para toda la vida de la fosa.'
    }
  ];

  const UPGRADES = [
    {
      id: 'hull',
      name: 'Casco de Titanio',
      desc: 'Aumenta la profundidad máxima segura antes de sufrir presión extrema.',
      levels: [650, 1200, 1880, 2600],
      unit: 'm límite',
      costs: [90, 210, 420]
    },
    {
      id: 'light',
      name: 'Foco Halógeno',
      desc: 'Amplía el alcance y la apertura del haz de luz en la oscuridad abisal.',
      levels: [270, 370, 480, 610],
      unit: 'px haz',
      costs: [75, 175, 340]
    },
    {
      id: 'engine',
      name: 'Propulsores de Flujo',
      desc: 'Mejora la velocidad de desplazamiento y la agilidad contra corrientes.',
      levels: [1.0, 1.24, 1.48, 1.72],
      unit: '× empuje',
      costs: [70, 165, 310]
    },
    {
      id: 'tanks',
      name: 'Tanques O₂ y Batería',
      desc: 'Duplica progresivamente la autonomía para inmersiones largas.',
      levels: [100, 150, 210, 290],
      unit: 'capacidad',
      costs: [80, 185, 350]
    },
    {
      id: 'cargo',
      name: 'Bodega de Muestras',
      desc: 'Permite transportar más minerales y cristales por inmersión.',
      levels: [8, 14, 22, 32],
      unit: 'ranuras',
      costs: [60, 140, 280]
    },
    {
      id: 'sonar',
      name: 'Sonar de Largo Alcance',
      desc: 'Expande el radio del pulso acústico y revela minerales y ruinas más lejos.',
      levels: [460, 650, 860, 1120],
      unit: 'px radio',
      costs: [65, 150, 300]
    }
  ];

  // PRNG determinista (Mulberry32)
  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Paredes izquierda y derecha de la fosa en función de y
  function getTrenchBounds(y) {
    if (y < 140) {
      return { left: 80, right: WORLD_W - 80 };
    }
    const t = y / WORLD_H;
    // La fosa serpentea suavemente y se estrecha en cañones intermedios
    const centerShift =
      Math.sin(t * Math.PI * 5.0) * 260 +
      Math.sin(t * Math.PI * 11.0 + 1.2) * 90;
    const halfWidth =
      520 -
      Math.sin(t * Math.PI * 4.0) * 140 +
      (t > 0.88 ? 190 : 0); // Gran cámara final en el Santuario Abisal

    const cx = CENTER_X + centerShift;
    const left = Math.max(90, cx - halfWidth);
    const right = Math.min(WORLD_W - 90, cx + halfWidth);
    return { left, right };
  }

  function getBiomeAtDepth(meters) {
    for (const b of BIOMES) {
      if (meters < b.maxM) return b;
    }
    return BIOMES[BIOMES.length - 1];
  }

  function generate() {
    const rng = makeRng(20261130);
    const rocks = [];
    const minerals = [];
    const fauna = [];
    const vents = [];
    const artifacts = [];
    const flora = [];

    // 0. Flora de paredes (bosque de kelp en zonas altas y corales luminosos en profundidades)
    for (let y = 200; y < WORLD_H - 180; y += 88) {
      const { left, right } = getTrenchBounds(y);
      const isDeep = y > 2200;
      const onLeft = rng() < 0.5;
      const x = onLeft ? left + 8 : right - 8;
      flora.push({
        x,
        y,
        side: onLeft ? 1 : -1,
        kind: isDeep ? 'coral' : 'kelp',
        height: isDeep ? (18 + rng() * 22) : (34 + rng() * 44),
        phase: rng() * Math.PI * 2,
        color: isDeep
          ? (y > 3560 ? '#a98bff' : '#ff8a5b')
          : (y > 1040 ? '#4ae3d4' : '#2f9e8c')
      });
    }

    // 1. Afloramientos rocosos suaves dentro de la fosa (nunca bloquean el centro)
    for (let y = 380; y < WORLD_H - 360; y += 165) {
      const { left, right } = getTrenchBounds(y);
      const span = right - left;
      if (span < 480) continue;
      const onLeft = rng() < 0.5;
      const r = 34 + rng() * 44;
      const x = onLeft ? left + r * 0.65 + rng() * 55 : right - r * 0.65 - rng() * 55;
      rocks.push({ x, y, r });
    }

    // 2. Minerales coleccionables por profundidad
    const mineralTiers = [
      { id: 'cuarzo', name: 'Cuarzo Marino', value: 30, color: '#7bf2e8', minY: 220, maxY: 1200, count: 18 },
      { id: 'titanio', name: 'Nódulo de Titanio', value: 65, color: '#8ab4ff', minY: 1050, maxY: 2450, count: 16 },
      { id: 'opalo', name: 'Ópalo Hidrotermal', value: 125, color: '#ff9b6a', minY: 2250, maxY: 3650, count: 14 },
      { id: 'vesper', name: 'Cristal de Vésper', value: 220, color: '#d49bff', minY: 3550, maxY: 4620, count: 10 }
    ];

    let mId = 0;
    for (const tier of mineralTiers) {
      for (let i = 0; i < tier.count; i++) {
        const y = tier.minY + rng() * (tier.maxY - tier.minY);
        const { left, right } = getTrenchBounds(y);
        const nearLeft = rng() < 0.5;
        let x = nearLeft
          ? left + 26 + rng() * 90
          : right - 26 - rng() * 90;

        // Empujar hacia el canal libre si coincide dentro de un afloramiento rocoso
        const centerX = (left + right) / 2;
        for (const rock of rocks) {
          const dist = Math.hypot(x - rock.x, y - rock.y);
          const safeDist = rock.r + 22;
          if (dist < safeDist) {
            const dir = rock.x < centerX ? 1 : -1;
            x = rock.x + dir * safeDist;
          }
        }
        x = Math.max(left + 22, Math.min(right - 22, x));

        minerals.push({
          uid: 'm_' + (mId++),
          type: tier.id,
          name: tier.name,
          value: tier.value,
          color: tier.color,
          x,
          y,
          collected: false,
          scanProgress: 0,
          sonarGlow: 0
        });
      }
    }

    // 3. Chimeneas hidrotermales (1120 m – 1800 m)
    for (let i = 0; i < 9; i++) {
      const y = 2320 + i * 145 + rng() * 40;
      const { left, right } = getTrenchBounds(y);
      const x = left + 120 + rng() * (right - left - 240);
      vents.push({ x, y, phase: rng() * Math.PI * 2 });
    }

    // 4. Fauna bioluminiscente escaneable
    const faunaSpecs = [
      { codexId: 'cardumen', count: 7, minY: 220, maxY: 980, color: '#9ee8ff', size: 12, speed: 1.15 },
      { codexId: 'medusa', count: 10, minY: 1020, maxY: 2220, color: '#78f5e8', size: 18, speed: 0.45 },
      { codexId: 'linterna', count: 7, minY: 1550, maxY: 3150, color: '#ffcf6b', size: 15, speed: 0.85 },
      { codexId: 'calamar', count: 6, minY: 2350, maxY: 3650, color: '#ff7eb6', size: 22, speed: 1.05 },
      { codexId: 'leviatan', count: 2, minY: 3720, maxY: 4460, color: '#70e4ff', size: 54, speed: 0.65 }
    ];

    let fId = 0;
    for (const sp of faunaSpecs) {
      for (let i = 0; i < sp.count; i++) {
        const y = sp.minY + rng() * (sp.maxY - sp.minY);
        const { left, right } = getTrenchBounds(y);
        const x = left + 110 + rng() * Math.max(80, right - left - 220);
        fauna.push({
          uid: 'f_' + (fId++),
          codexId: sp.codexId,
          x,
          y,
          homeX: x,
          homeY: y,
          dir: rng() < 0.5 ? 1 : -1,
          phase: rng() * Math.PI * 2,
          color: sp.color,
          size: sp.size,
          speed: sp.speed,
          scanProgress: 0,
          sonarGlow: 0
        });
      }
    }

    // 5. Artefactos y Monolitos clave de la historia
    const placeCenter = (y, offset) => {
      const { left, right } = getTrenchBounds(y);
      return (left + right) / 2 + offset;
    };

    artifacts.push(
      {
        uid: 'a_boya',
        codexId: 'boya',
        name: 'Boya Nautilus-I',
        x: placeCenter(580, 130),
        y: 580,
        color: '#ffd479',
        radius: 24,
        scanProgress: 0,
        sonarGlow: 0
      },
      {
        uid: 'a_mon1',
        codexId: 'monolito1',
        name: 'Monolito del Umbral',
        x: placeCenter(1840, -140),
        y: 1840,
        color: '#6ff0e4',
        radius: 34,
        scanProgress: 0,
        sonarGlow: 0
      },
      {
        uid: 'a_mon2',
        codexId: 'monolito2',
        name: 'Monolito de Basalto',
        x: placeCenter(3080, 120),
        y: 3080,
        color: '#ff9666',
        radius: 36,
        scanProgress: 0,
        sonarGlow: 0
      },
      {
        uid: 'a_nucleo',
        codexId: 'nucleo',
        name: 'El Núcleo de Vésper',
        x: placeCenter(4640, 0),
        y: 4640,
        color: '#b88cff',
        radius: 52,
        scanProgress: 0,
        sonarGlow: 0,
        isCore: true
      }
    );

    return {
      WORLD_W,
      WORLD_H,
      CENTER_X,
      rocks,
      minerals,
      fauna,
      vents,
      artifacts,
      flora
    };
  }

  return {
    WORLD_W,
    WORLD_H,
    CENTER_X,
    BIOMES,
    CODEX,
    UPGRADES,
    getTrenchBounds,
    getBiomeAtDepth,
    generate
  };
})();
