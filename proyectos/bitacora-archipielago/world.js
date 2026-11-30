// BITÁCORA DEL ARCHIPIÉLAGO — Mundo cartográfico, 9 islas, 6 faros, botellas y economía

const WORLD_W = 3600;
const WORLD_H = 2600;
const FOG_COLS = 90;
const FOG_ROWS = 65;

const ISLANDS = [
  {
    id: 'albor',
    name: 'Puerto Albor',
    subtitle: 'Capital del Cartógrafo · Astillero',
    x: 680, y: 1860, r: 135,
    seed: 11,
    hasShipyard: true,
    hasLighthouse: false,
    dockAngle: -0.5,
    goods: 'Cartas náuticas y café tostado',
    lore: 'Muelle de piedra tibia desde donde zarpan todos los mapas nuevos del archipiélago.'
  },
  {
    id: 'faro-rojo',
    name: 'Isla del Faro Rojo',
    subtitle: 'Vigía del Canal Sur',
    x: 1340, y: 2040, r: 105,
    seed: 23,
    hasShipyard: false,
    hasLighthouse: true,
    dockAngle: 2.8,
    goods: 'Lentes de cristal y aceite de lámpara',
    lore: 'Su torre rayada en bermellón guía a los veleros que regresan al anochecer.'
  },
  {
    id: 'molinos',
    name: 'Cabo de los Molinos',
    subtitle: 'Laderas de Brisa Constante',
    x: 920, y: 1120, r: 122,
    seed: 37,
    hasShipyard: false,
    hasLighthouse: true,
    dockAngle: 0.7,
    goods: 'Harina de cebada y especias secas',
    lore: 'Cuatro molinos blancos giran sin descanso frente al alisio del oeste.'
  },
  {
    id: 'coral',
    name: 'Atolón de Coral',
    subtitle: 'Laguna Turquesa',
    x: 2080, y: 1820, r: 115,
    seed: 51,
    hasShipyard: false,
    hasLighthouse: true,
    dockAngle: -2.2,
    goods: 'Nácar y sal marina fina',
    lore: 'Un anillo de arena clara donde el agua deja ver los bancos de peces plateados.'
  },
  {
    id: 'observatorio',
    name: 'Peñón del Observatorio',
    subtitle: 'Cúpula de Latón y Estrellas',
    x: 1740, y: 1180, r: 118,
    seed: 67,
    hasShipyard: false,
    hasLighthouse: true,
    dockAngle: 1.4,
    goods: 'Sextantes y almanaques astronómicos',
    lore: 'Los astrónomos de la cima miden cada noche la deriva de las constelaciones australes.'
  },
  {
    id: 'bruma',
    name: 'Bahía de la Bruma',
    subtitle: 'Caleta de los Relojeros',
    x: 2560, y: 1240, r: 125,
    seed: 83,
    hasShipyard: false,
    hasLighthouse: true,
    dockAngle: 2.5,
    goods: 'Cronómetros marinos y té ahumado',
    lore: 'Envuelta en neblina hasta que su faro despierta y devuelve el color al acantilado.'
  },
  {
    id: 'astillero-viejo',
    name: 'Islote del Roble',
    subtitle: 'Bosque de Mástiles',
    x: 640, y: 540, r: 112,
    seed: 97,
    hasShipyard: false,
    hasLighthouse: false,
    dockAngle: 0.9,
    goods: 'Madera curada y brea aromática',
    lore: 'Aquí crecieron los cedros con los que se talló la quilla de tu propio bergantín.'
  },
  {
    id: 'ballenas',
    name: 'Santuario de las Ballenas',
    subtitle: 'Aguas Profundas del Norte',
    x: 1880, y: 520, r: 102,
    seed: 113,
    hasShipyard: false,
    hasLighthouse: false,
    dockAngle: 1.8,
    goods: 'Cantos grabados en cera y ámbar',
    lore: 'Cada temporada las grandes ballenas rodean este islote cantando bajo el casco.'
  },
  {
    id: 'confin',
    name: 'Cabo del Confín',
    subtitle: 'Última Frontera de la Carta',
    x: 3060, y: 560, r: 132,
    seed: 131,
    hasShipyard: false,
    hasLighthouse: true,
    dockAngle: 2.4,
    goods: 'El Sextante de Oro y pergaminos antiguos',
    lore: 'Más allá de este cabo los mapas antiguos solo dibujaban serpientes marinas y silencio.'
  }
];

const BOTTLES = [
  { id: 'b1', x: 1020, y: 1620, title: 'Carta I · El Alisio', text: '«Quien aprende a navegar de través descubre que el viento nunca es enemigo, solo un compañero testarudo.»' },
  { id: 'b2', x: 1520, y: 1600, title: 'Carta II · Tinta Sepia', text: '«Un mapa no sirve para saber dónde estás, sino para recordar dónde estuviste cuando vuelva la niebla.»' },
  { id: 'b3', x: 1260, y: 820,  title: 'Carta III · Los Seis Faros', text: '«Cuando los seis faros del archipiélago arden a la vez, se dice que los barcos ven la costa desde treinta leguas.»' },
  { id: 'b4', x: 2240, y: 1460, title: 'Carta IV · El Relojero', text: '«En Bahía de la Bruma fabrican cronómetros que no atrasan ni un segundo en tres meses de oleaje.»' },
  { id: 'b5', x: 2740, y: 1820, title: 'Carta V · Atolón', text: '«Al sur del Atolón de Coral el agua es tan clara que la sombra del velero parece volar sobre la arena.»' },
  { id: 'b6', x: 1160, y: 420,  title: 'Carta VI · Mástiles del Norte', text: '«Si hueles a resina en mitad del mar abierto, es que el viento viene del Islote del Roble.»' },
  { id: 'b7', x: 2360, y: 660,  title: 'Carta VII · El Canto', text: '«Apaga el velamen junto al Santuario de las Ballenas y escucha cómo vibra la madera del casco.»' },
  { id: 'b8', x: 3220, y: 1040, title: 'Carta VIII · El Confín', text: '«Dejé mi sextante en el Cabo del Confín para quien tenga paciencia de cartografiar hasta el último horizonte.»' }
];

const UPGRADES = [
  {
    id: 'sails',
    name: 'Velamen de Lino Fino',
    desc: 'Aumenta la velocidad punta del bergantín (+18% por nivel).',
    maxLevel: 3,
    costs: [45, 95, 160]
  },
  {
    id: 'keel',
    name: 'Quilla de Ceñida',
    desc: 'Permite avanzar mucho mejor incluso navegando contra el viento.',
    maxLevel: 3,
    costs: [50, 100, 165]
  },
  {
    id: 'spyglass',
    name: 'Catalejo de Latón',
    desc: 'Amplía el radio con el que despejas la niebla cartográfica.',
    maxLevel: 3,
    costs: [40, 85, 150]
  },
  {
    id: 'rudder',
    name: 'Timón Compensado',
    desc: 'Giros más precisos y ágiles al maniobrar entre islas.',
    maxLevel: 3,
    costs: [35, 80, 140]
  }
];

const CARGO_ITEMS = [
  'Saca de correo sellado',
  'Caja de lentes de faro',
  'Barril de café de altura',
  'Rollos de pergamino virgen',
  'Cronómetro de latón',
  'Especias de molino',
  'Frascos de tinta sepia',
  'Almanaque de mareas'
];

/**
 * Genera el contorno orgánico determinista de una isla (polígono suave en coordenadas locales).
 */
function getIslandOutline(island, segments = 32) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const wave =
      1.0 +
      0.14 * Math.sin(a * 3 + island.seed) +
      0.08 * Math.cos(a * 5 - island.seed * 0.7) +
      0.05 * Math.sin(a * 7 + island.seed * 1.3);
    const rad = island.r * wave;
    pts.push({
      x: island.x + Math.cos(a) * rad,
      y: island.y + Math.sin(a) * rad,
      a,
      rad
    });
  }
  return pts;
}

/**
 * Posición exacta del muelle de atraque de una isla (justo fuera de su costa).
 */
function getDockPosition(island) {
  const a = island.dockAngle;
  const dist = island.r * 1.24;
  return {
    x: island.x + Math.cos(a) * dist,
    y: island.y + Math.sin(a) * dist
  };
}

/**
 * Crea un encargo marítimo aleatorio desde `fromId` hacia otra isla distinta,
 * recompensando proporcionalmente a la distancia navegada.
 */
function createContract(fromId, rng = Math.random) {
  const origin = ISLANDS.find(i => i.id === fromId) || ISLANDS[0];
  const others = ISLANDS.filter(i => i.id !== origin.id);
  const dest = others[Math.floor(rng() * others.length)];
  const dist = Math.hypot(dest.x - origin.x, dest.y - origin.y);
  const reward = Math.round(28 + (dist / 2400) * 68);
  const cargo = CARGO_ITEMS[Math.floor(rng() * CARGO_ITEMS.length)];
  return {
    id: `${origin.id}-${dest.id}-${Math.floor(rng() * 9999)}`,
    fromId: origin.id,
    fromName: origin.name,
    toId: dest.id,
    toName: dest.name,
    cargo,
    reward
  };
}
