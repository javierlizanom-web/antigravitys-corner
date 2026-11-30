// AUTOMATA: TALLER DE ENGRANAJES — 8 Desafíos de Relojero + Modo Taller Libre

const LEVELS = [
  {
    id: 1,
    title: '01 · Puente de Inversión',
    desc: 'Conecta el eje motor (izquierda) con el eje de salida para que gire a la misma velocidad y en sentido horario (↻ +1.0x).',
    hint: 'Un solo engranaje intermedio invierte el giro dos veces. Prueba con 16 dientes justo en el centro.',
    fixedGears: [
      { id: 'm1', x: 260, y: 260, teeth: 16, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 375.2, y: 260, teeth: 16, layer: 0, isTarget: true, targetSpeed: 1.0, fixed: true }
    ]
  },
  {
    id: 2,
    title: '02 · Doble Velocidad (2:1)',
    desc: 'Lleva el movimiento del motor de 24 dientes hasta la salida de 12 dientes para alcanzar ↻ +2.0x.',
    hint: 'Un engranaje intermedio de 16 dientes transmite la relación exacta 24/12 = 2x sin cambiar el sentido final.',
    fixedGears: [
      { id: 'm1', x: 250, y: 260, teeth: 24, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 372.4, y: 260, teeth: 12, layer: 0, isTarget: true, targetSpeed: 2.0, fixed: true }
    ]
  },
  {
    id: 3,
    title: '03 · Reductor Lento (1:3)',
    desc: 'Reduce la velocidad del piñón motor (8 dientes) hasta un tercio (↻ +0.33x) en la corona de 24 dientes.',
    hint: 'Coloca un engranaje puente de 16 dientes entre el piñón motor y la corona de salida.',
    fixedGears: [
      { id: 'm1', x: 260, y: 260, teeth: 8, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 375.2, y: 260, teeth: 24, layer: 0, isTarget: true, targetSpeed: 1 / 3, fixed: true }
    ]
  },
  {
    id: 4,
    title: '04 · Contramarcha (3:2 ↺)',
    desc: 'La salida debe girar en sentido ANTIHORARIO a ↺ -1.5x. Un solo puente no basta: necesitarás un número par de pasos.',
    hint: 'Coloca dos engranajes de 12 dientes en fila entre el motor y la salida.',
    fixedGears: [
      { id: 'm1', x: 230, y: 260, teeth: 24, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 388.4, y: 260, teeth: 16, layer: 0, isTarget: true, targetSpeed: -1.5, fixed: true }
    ]
  },
  {
    id: 5,
    title: '05 · Eje Coaxial (4:1)',
    desc: 'La salida está en la CAPA SUPERIOR (borde azulado) y exige ↻ +4.0x. Apila un engranaje sobre el centro de otro para crear un eje coaxial compuesto.',
    hint: 'Conecta un 12T al motor (capa inferior), luego haz clic sobre su CENTRO con un 24T para apilarlo en la capa superior y llegar a la salida.',
    fixedGears: [
      { id: 'm1', x: 220, y: 260, teeth: 24, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 349.6, y: 260, teeth: 12, layer: 1, isTarget: true, targetSpeed: 4.0, fixed: true }
    ]
  },
  {
    id: 6,
    title: '06 · Doble Salida Opuesta',
    desc: 'Un único motor central debe mover DOS salidas a la vez: la izquierda a ↻ +1.0x y la derecha en sentido contrario a ↺ -2.0x.',
    hint: 'Izquierda: un puente de 16T. Derecha: dos puentes de 12T en serie para invertir el sentido.',
    fixedGears: [
      { id: 'm1', x: 320, y: 260, teeth: 16, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 204.8, y: 260, teeth: 16, layer: 0, isTarget: true, targetSpeed: 1.0, fixed: true },
      { id: 't2', x: 449.6, y: 260, teeth: 8,  layer: 0, isTarget: true, targetSpeed: -2.0, fixed: true }
    ]
  },
  {
    id: 7,
    title: '07 · Multiplicador Relojero (6:1)',
    desc: 'Alcanza una multiplicación de ↻ +6.0x en la capa superior combinando dos etapas de transmisión coaxial.',
    hint: '12T en capa inferior unido al motor (da -2x), y sobre su mismo eje un 24T en capa superior que engrana con el 8T de salida (-2x · -3 = +6x).',
    fixedGears: [
      { id: 'm1', x: 210, y: 260, teeth: 24, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 332.4, y: 260, teeth: 8,  layer: 1, isTarget: true, targetSpeed: 6.0, fixed: true }
    ]
  },
  {
    id: 8,
    title: '08 · Obra Maestra (1:8)',
    desc: 'Construye un tren reductor compuesto para frenar el motor hasta exactamente ↻ +0.125x (una octava parte).',
    hint: 'Conecta un 32T al motor de 8T (da -0.25x), apila un 16T coaxial en la capa superior y engránalo con el 32T final.',
    fixedGears: [
      { id: 'm1', x: 200, y: 260, teeth: 8,  layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true },
      { id: 't1', x: 358.4, y: 260, teeth: 32, layer: 1, isTarget: true, targetSpeed: 0.125, fixed: true }
    ]
  }
];

const SANDBOX_START = [
  { id: 'm-free', x: 260, y: 260, teeth: 16, layer: 0, isMotor: true, motorSpeed: 1.0, fixed: true, chimeNote: null }
];
