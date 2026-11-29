// levels.js — Campaña de 8 sectores gravitatorios para Órbita Cero
// Coordenadas normalizadas en un espacio lógico de 1200 x 760
window.ORBITA_LEVELS = [
  {
    id: 1,
    name: 'Sector 01 · Primer Impulso',
    hint: 'Usa W/↑ para propulsarte y A/D para girar. Aterriza despacio (velocidad verde) sobre la plataforma dorada.',
    fuel: 100,
    ship: { x: 220, y: 380, vx: 0.7, vy: -0.25, angle: 0 },
    planets: [
      { x: 860, y: 410, r: 78, mass: 1250, color: '#3b6ea8', glow: '#7ce8d6', padAngle: -Math.PI * 0.78 },
    ],
    beacons: [
      { x: 540, y: 340, fuelBonus: 12 },
    ],
    asteroids: [],
  },
  {
    id: 2,
    name: 'Sector 02 · Honda Gravitatoria',
    hint: 'Deja que la gravedad del planeta azul curve tu trayectoria para rodearlo y recoger ambas balizas.',
    fuel: 110,
    ship: { x: 160, y: 540, vx: 1.55, vy: -1.15, angle: -0.6 },
    planets: [
      { x: 560, y: 390, r: 86, mass: 2100, color: '#2f5d9f', glow: '#66d9ef' },
      { x: 980, y: 240, r: 58, mass: 980, color: '#7a5299', glow: '#c8a6ff', padAngle: Math.PI * 0.78 },
    ],
    beacons: [
      { x: 560, y: 210, fuelBonus: 16 },
      { x: 770, y: 430, fuelBonus: 16 },
    ],
    asteroids: [],
  },
  {
    id: 3,
    name: 'Sector 03 · Sistema Binario',
    hint: 'Dos cuerpos pesados tiran en direcciones opuestas. Fíjate en la línea predictiva para cruzar el punto de equilibrio.',
    fuel: 125,
    ship: { x: 150, y: 380, vx: 1.2, vy: -0.9, angle: -0.4 },
    planets: [
      { x: 480, y: 230, r: 66, mass: 1850, color: '#c46f4e', glow: '#ffbe85' },
      { x: 540, y: 560, r: 72, mass: 1950, color: '#3b8291', glow: '#7ce8d6' },
      { x: 1010, y: 380, r: 60, mass: 1100, color: '#4f62a8', glow: '#a9c4ff', padAngle: Math.PI },
    ],
    beacons: [
      { x: 510, y: 395, fuelBonus: 18 },
      { x: 790, y: 245, fuelBonus: 18 },
    ],
    asteroids: [],
  },
  {
    id: 4,
    name: 'Sector 04 · Cinturón de Deriva',
    hint: 'Asteroides errantes cruzan el paso. Usa pequeños toques de motor para ahorrar combustible y deslízate entre ellos.',
    fuel: 120,
    ship: { x: 145, y: 200, vx: 1.35, vy: 0.35, angle: 0.2 },
    planets: [
      { x: 960, y: 520, r: 74, mass: 1600, color: '#396f78', glow: '#84f2dc', padAngle: -Math.PI * 0.72 },
    ],
    beacons: [
      { x: 430, y: 340, fuelBonus: 20 },
      { x: 720, y: 240, fuelBonus: 20 },
    ],
    asteroids: [
      { x: 460, y: 150, vx: 0.0, vy: 1.05, r: 22 },
      { x: 640, y: 580, vx: -0.25, vy: -1.15, r: 26 },
      { x: 790, y: 160, vx: -0.15, vy: 0.95, r: 20 },
    ],
  },
  {
    id: 5,
    name: 'Sector 05 · La Luna Errante',
    hint: 'La plataforma de aterrizaje está en una luna que orbita en tiempo real. Igualar su velocidad hará el descenso suave.',
    fuel: 135,
    ship: { x: 160, y: 610, vx: 1.45, vy: -1.0, angle: -0.55 },
    planets: [
      { x: 600, y: 380, r: 92, mass: 2650, color: '#324d85', glow: '#8ab8ff' },
      {
        x: 870, y: 380, r: 42, mass: 680, color: '#8f7d68', glow: '#ffd485',
        padAngle: 0,
        orbit: { parentIdx: 0, radius: 265, angle: -0.4, speed: 0.0042 },
      },
    ],
    beacons: [
      { x: 380, y: 230, fuelBonus: 18 },
      { x: 600, y: 145, fuelBonus: 18 },
    ],
    asteroids: [],
  },
  {
    id: 6,
    name: 'Sector 06 · El Faro del Silencio',
    hint: 'Última entrega: recoge las 3 cápsulas de lluvia de este sistema y posa la sonda en el faro orbital.',
    fuel: 150,
    ship: { x: 130, y: 380, vx: 1.5, vy: -1.2, angle: -0.6 },
    planets: [
      { x: 440, y: 380, r: 74, mass: 2150, color: '#395a96', glow: '#7ce8d6' },
      { x: 820, y: 250, r: 62, mass: 1750, color: '#784e94', glow: '#cfa8ff' },
      { x: 960, y: 560, r: 64, mass: 1350, color: '#46736c', glow: '#ffd485', padAngle: -Math.PI * 0.72 },
    ],
    beacons: [
      { x: 440, y: 205, fuelBonus: 18 },
      { x: 650, y: 470, fuelBonus: 18 },
      { x: 950, y: 150, fuelBonus: 20 },
    ],
    asteroids: [
      { x: 640, y: 150, vx: 0.1, vy: 1.1, r: 22 },
      { x: 750, y: 610, vx: -0.2, vy: -1.0, r: 20 },
    ],
  },
  {
    id: 7,
    name: 'Sector 07 · Las Lunas Gemelas',
    hint: 'Dos lunas orbitan en sentidos opuestos alrededor del gigante azul. Aprovecha el ritmo de sus órbitas para recoger las 3 balizas.',
    fuel: 155,
    ship: { x: 140, y: 590, vx: 1.45, vy: -1.1, angle: -0.6 },
    planets: [
      { x: 600, y: 380, r: 84, mass: 2550, color: '#26467a', glow: '#7ce8d6' },
      {
        x: 820, y: 380, r: 34, mass: 520, color: '#b56e5c', glow: '#ffbe85',
        orbit: { parentIdx: 0, radius: 205, angle: 0.8, speed: -0.0052 },
      },
      {
        x: 910, y: 380, r: 44, mass: 740, color: '#647996', glow: '#ffd485',
        padAngle: 0,
        orbit: { parentIdx: 0, radius: 305, angle: -0.5, speed: 0.0036 },
      },
    ],
    beacons: [
      { x: 350, y: 210, fuelBonus: 18 },
      { x: 600, y: 120, fuelBonus: 18 },
      { x: 860, y: 580, fuelBonus: 18 },
    ],
    asteroids: [],
  },
  {
    id: 8,
    name: 'Sector 08 · Horizonte de Sucesos',
    hint: 'Una singularidad compacta curva todo el espacio en el centro. Usa su honda gravitatoria sin caer al horizonte de sucesos.',
    fuel: 165,
    ship: { x: 135, y: 575, vx: 1.65, vy: -1.35, angle: -0.68 },
    planets: [
      { x: 580, y: 385, r: 36, mass: 3450, color: '#05060d', glow: '#c89bff', isBlackHole: true },
      { x: 1020, y: 260, r: 58, mass: 1180, color: '#3b7375', glow: '#ffd485', padAngle: Math.PI * 0.85 },
    ],
    beacons: [
      { x: 430, y: 185, fuelBonus: 20 },
      { x: 690, y: 585, fuelBonus: 20 },
      { x: 820, y: 175, fuelBonus: 20 },
    ],
    asteroids: [
      { x: 360, y: 420, vx: 0.08, vy: -0.95, r: 20 },
      { x: 840, y: 480, vx: -0.12, vy: 1.0, r: 22 },
    ],
  },
];
