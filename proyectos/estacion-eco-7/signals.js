// ESTACIÓN ECO-7 — Datos astronómicos, narrativa (Noches 1-3) y física de señales
// Observatorio Radioastronómico del Desierto de Atacama, 1978

const MORSE_TABLE = {
  'A': '.-',   'B': '-...', 'C': '-.-.', 'D': '-..',  'E': '.',
  'F': '..-.', 'G': '--.',  'H': '....', 'I': '..',   'J': '.---',
  'K': '-.-',  'L': '.-..', 'M': '--',   'N': '-.',   'O': '---',
  'P': '.--.', 'Q': '--.-', 'R': '.-.',  'S': '...',  'T': '-',
  'U': '..-',  'V': '...-', 'W': '.--',  'X': '-..-', 'Y': '-.--',
  'Z': '--..',
  '0': '-----','1': '.----','2': '..---','3': '...--','4': '....-',
  '5': '.....','6': '-....','7': '--...','8': '---..','9': '----.',
  '.': '.-.-.-', '-': '-....-', '/': '-..-.'
};

/**
 * Convierte texto a una secuencia de unidades de tiempo (1 = señal encendida, 0 = silencio).
 */
function buildMorsePattern(text) {
  const units = [];
  const clean = text.toUpperCase().replace(/[^A-Z0-9 .-]/g, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === ' ') {
      units.push(0, 0, 0, 0);
      continue;
    }
    const code = MORSE_TABLE[ch];
    if (!code) continue;
    for (let j = 0; j < code.length; j++) {
      if (code[j] === '.') {
        units.push(1);
      } else {
        units.push(1, 1, 1);
      }
      if (j < code.length - 1) units.push(0);
    }
    units.push(0, 0, 0);
  }
  // Pausa final antes de repetir
  units.push(0, 0, 0, 0, 0, 0, 0, 0);
  return units;
}

/**
 * Convierte una lista de números (ej. primos) en pulsos limpios.
 */
function buildPulsePattern(numbers) {
  const units = [];
  for (const n of numbers) {
    for (let i = 0; i < n; i++) {
      units.push(1, 1, 0, 0);
    }
    units.push(0, 0, 0, 0, 0, 0);
  }
  units.push(0, 0, 0, 0, 0, 0, 0, 0);
  return units;
}

const BANDWIDTHS = {
  wide:   { id: 'wide',   label: 'ANCHO',    mhz: 2.4,  noiseGain: 1.0,  selectivity: 0.72 },
  medium: { id: 'medium', label: 'MEDIO',    mhz: 0.9,  noiseGain: 0.62, selectivity: 1.0 },
  narrow: { id: 'narrow', label: 'ESTRECHO', mhz: 0.25, noiseGain: 0.34, selectivity: 1.28 }
};

const NIGHTS = [
  {
    number: 1,
    date: '14 NOV 1978',
    title: 'Calibración de Rutina',
    briefing: 'Turno nocturno en solitario en la meseta de Atacama. Calibra el radiotelescopio con el púlsar PSR B1919+21, archiva la pasada del satélite meteorológico y revisa un leve reporte de interferencia cerca de la Línea del Hidrógeno (1420.4 MHz).',
    solarNoise: 0.08,
    hints: [
      'PSR B1919+21 está catalogado en el Manual Técnico (Az 65°, El 52°, ~1408.2 MHz).',
      'Usa el filtro ANCHO para barrer el espectro en la cascada y cambia a ESTRECHO para fijar la señal.',
      'La Línea del Hidrógeno Neutro vibra exactamente en 1420.405 MHz.'
    ],
    signals: [
      {
        id: 'n1-pulsar',
        name: 'PSR B1919+21',
        catalogCode: 'CAL-01',
        type: 'pulsar',
        az: 65,
        el: 52,
        freq: 1408.20,
        beamWidth: 26,
        bandwidth: 0.55,
        strength: 0.95,
        period: 1.337,
        mode: 'AM',
        classification: 'Púlsar de referencia',
        decodedTitle: 'SINCRONÍA DE RELOJ CONFIRMADA',
        decodedBody: 'Período medido: 1.3373 s · Deriva: 0.000 ms.\nEl receptor criogénico responde dentro de parámetros nominales.',
        logNote: 'Calibración perfecta. La noche está extraordinariamente seca sobre el altiplano.'
      },
      {
        id: 'n1-meteo',
        name: 'SAT-METEO 4',
        catalogCode: 'ORB-04',
        type: 'fsk',
        az: 215,
        el: 34,
        freq: 1414.65,
        beamWidth: 30,
        bandwidth: 0.65,
        strength: 0.9,
        mode: 'AM',
        classification: 'Satélite meteorológico',
        decodedTitle: 'TELEMETRÍA METEO · SECTOR ATACAMA',
        decodedBody: 'TEMP: -4.2°C · HUMEDAD: 6% · VIENTO: 12 KT NNE.\nCIELO DESPEJADO · VISIBILIDAD ELECTROMAGNÉTICA ÓPTIMA.',
        logNote: 'Pasada rutinaria archivada. Sin nubes ni tormentas eléctricas en 400 km.'
      },
      {
        id: 'n1-anomaly',
        name: 'ANOMALÍA HI-01',
        catalogCode: 'NO-CAT',
        type: 'primes',
        az: 312,
        el: 68,
        freq: 1420.40,
        beamWidth: 20,
        bandwidth: 0.30,
        strength: 0.86,
        pattern: buildPulsePattern([2, 3, 5, 7, 11]),
        unitMs: 165,
        mode: 'CW',
        classification: 'Anomalía no catalogada',
        decodedTitle: 'SECUENCIA ARITMÉTICA EN 1420.40 MHz',
        decodedBody: 'Pulsos coherentes detectados: [2] [3] [5] [7] [11] · Repetición exacta.\nPolarización circular perfecta. Ningún satélite conocido opera en la banda protegida del hidrógeno.',
        logNote: '¿Broma del turno de día o prueba militar? He guardado la cinta en la caja fuerte.'
      }
    ]
  },
  {
    number: 2,
    date: '15 NOV 1978',
    title: 'Eco en la Línea del Hidrógeno',
    briefing: 'Una tormenta geomagnética moderada (K-4) eleva el ruido de fondo esta noche. Verifica la baliza de pruebas de espacio profundo, mide el pico solar y comprueba si la anomalía de anoche sigue en el cielo.',
    solarNoise: 0.22,
    hints: [
      'Con ruido solar alto, el filtro ESTRECHO aumenta mucho la relación señal/ruido (SNR).',
      'La baliza de pruebas emite en CW-Morse alrededor de 1426.5 MHz (Az 140°, El 45°).',
      'La anomalía se ha desplazado ligeramente en frecuencia desde anoche (cerca de 1420.4 – 1420.6 MHz).'
    ],
    signals: [
      {
        id: 'n2-beacon',
        name: 'BALIZA DSN-TEST',
        catalogCode: 'DSN-09',
        type: 'morse',
        az: 140,
        el: 45,
        freq: 1426.50,
        beamWidth: 25,
        bandwidth: 0.40,
        strength: 0.92,
        morseText: 'ECO7 OK',
        pattern: buildMorsePattern('ECO7 OK'),
        unitMs: 115,
        mode: 'CW',
        classification: 'Baliza de enlace',
        decodedTitle: 'ENLACE DE PRUEBA RECIBIDO (CW)',
        decodedBody: 'MORSE DECODIFICADO: "ECO7 OK"\nEstación de control confirma recepción del parte de la Noche 1. Descartan pruebas militares en 1420 MHz.',
        logNote: 'Central confirma que no hay ningún satélite ni ejercicio militar en la banda del hidrógeno.'
      },
      {
        id: 'n2-solar',
        name: 'ERUPCIÓN SOLAR K-4',
        catalogCode: 'SOL-K4',
        type: 'harmonic',
        az: 278,
        el: 18,
        freq: 1404.80,
        beamWidth: 38,
        bandwidth: 1.40,
        strength: 0.88,
        mode: 'ESPECTRO',
        classification: 'Actividad solar',
        decodedTitle: 'PERFIL DE TORMENTA GEOMAGNÉTICA',
        decodedBody: 'Flujo en banda L: 184 SFU · Índice K-4.\nEl ruido de banda ancha disminuirá hacia el amanecer.',
        logNote: 'Registrado para compensar el suelo de ruido en los informes.'
      },
      {
        id: 'n2-echo',
        name: 'ECO-B (DESFASE)',
        catalogCode: 'NO-CAT',
        type: 'harmonic',
        az: 318,
        el: 64,
        freq: 1420.55,
        beamWidth: 18,
        bandwidth: 0.28,
        strength: 0.84,
        mode: 'CW',
        classification: 'Anomalía no catalogada',
        decodedTitle: 'RESPUESTA CON DERIVA DOPPLER IMPOSIBLE',
        decodedBody: 'La señal reproduce el tono de calibración que nuestra antena emitió hace 4 horas, desplazado +150 kHz.\nDistancia estimada por retardo: ~2.160 millones de km (más allá de Saturno).',
        logNote: 'Imposible que sea un rebote lunar. Algo ahí fuera nos ha escuchado... y ha contestado.'
      }
    ]
  },
  {
    number: 3,
    date: '16 NOV 1978',
    title: 'La Voz en la Portadora',
    briefing: 'Último turno antes del relevo semanal. El viento sopla fuerte en la cordillera. Sincroniza con el púlsar Vela, descarta interferencias del paso fronterizo y vuelve a apuntar hacia el sector de Cygnus.',
    solarNoise: 0.13,
    hints: [
      'El Púlsar Vela late muy rápido (~11 pulsos por segundo) en Az 185°, El 60°, ~1432.1 MHz.',
      'Hay una transmisión terrestre muy cerca del horizonte (El ~14°) en 1402.3 MHz.',
      'La anomalía ha cambiado de patrón: busca una portadora limpia en CW cerca de 1420.88 MHz (Az 322°, El 61°).'
    ],
    signals: [
      {
        id: 'n3-vela',
        name: 'PÚLSAR VELA (PSR 0833)',
        catalogCode: 'CAL-02',
        type: 'pulsar',
        az: 185,
        el: 60,
        freq: 1432.10,
        beamWidth: 24,
        bandwidth: 0.45,
        strength: 0.94,
        period: 0.089,
        mode: 'AM',
        classification: 'Púlsar rápido',
        decodedTitle: 'SINCRONÍA DE FASE · VELA',
        decodedBody: 'Período: 89.3 ms (11.2 Hz) · Estabilidad de fase excelente.\nAlineación del interferómetro validada.',
        logNote: 'El zumbido rápido de Vela siempre suena como un motor lejano en la oscuridad.'
      },
      {
        id: 'n3-jama',
        name: 'RADIOFARO PASO JAMA',
        catalogCode: 'TER-02',
        type: 'morse',
        az: 92,
        el: 14,
        freq: 1402.30,
        beamWidth: 32,
        bandwidth: 0.50,
        strength: 0.88,
        morseText: 'NIEVE PASO JAMA',
        pattern: buildMorsePattern('NIEVE PASO JAMA'),
        unitMs: 110,
        mode: 'CW',
        classification: 'Interferencia terrestre',
        decodedTitle: 'FUGA TERRESTRE · CORDILLERA',
        decodedBody: 'MORSE DECODIFICADO: "NIEVE PASO JAMA"\nArmónico espurio del radiofaro de montaña. El relevo podría retrasarse 24 horas.',
        logNote: 'Parece que voy a pasar una noche más solo en la estación.'
      },
      {
        id: 'n3-voice',
        name: 'TRANSMISIÓN ECO-7',
        catalogCode: 'NO-CAT',
        type: 'morse',
        az: 322,
        el: 61,
        freq: 1420.88,
        beamWidth: 16,
        bandwidth: 0.25,
        strength: 0.85,
        morseText: 'NO ESTAMOS LEJOS',
        pattern: buildMorsePattern('NO ESTAMOS LEJOS'),
        unitMs: 130,
        mode: 'CW',
        classification: 'Contacto no catalogado',
        decodedTitle: 'MENSAJE DECODIFICADO EN 1420.88 MHz',
        decodedBody: 'MORSE DECODIFICADO: "NO ESTAMOS LEJOS"\nCadencia irregular, como si alguien estuviera aprendiendo nuestro código sobre la marcha.\nAl final de la portadora aparece una subportadora de imagen lenta (SSTV).',
        logNote: 'Me tiemblan las manos al arrancar el papel térmico. Saben nuestro código.'
      }
    ]
  },
  {
    number: 4,
    date: '17 NOV 1978',
    title: 'Barrido Lento (SSTV)',
    briefing: 'El paso fronterizo sigue cerrado por nieve; sigues solo en la meseta. He acoplado el decodificador SSTV de laboratorio al CRT central. Registra la sonda Pioneer-11, mide la deriva ionosférica y captura la primera portadora visual en 1420.92 MHz.',
    solarNoise: 0.14,
    hints: [
      'Pioneer-11 transmite telemetría FSK débil en Az 250°, El 38°, ~1411.4 MHz.',
      'La nueva señal SSTV emite un gorjeo rápido en 1420.92 MHz (Az 325°, El 58°). Al grabarla podrás verla en la pestaña VISOR SSTV.',
      'Recuerda usar filtro ESTRECHO si el ruido ionosférico baja el SNR.'
    ],
    signals: [
      {
        id: 'n4-pioneer',
        name: 'SONDA PIONEER-11',
        catalogCode: 'DSN-11',
        type: 'fsk',
        az: 250,
        el: 38,
        freq: 1411.40,
        beamWidth: 22,
        bandwidth: 0.35,
        strength: 0.87,
        mode: 'AM',
        classification: 'Sonda interplanetaria',
        decodedTitle: 'TELEMETRÍA PIONEER-11 · RUMBO SATURNO',
        decodedBody: 'DISTANCIA: 7.4 UA · GENERADOR RTG NOMINAL.\nSin anomalías reportadas en los magnetómetros de a bordo.',
        logNote: 'Qué vértigo pensar que Pioneer-11 está camino de ese mismo sector.'
      },
      {
        id: 'n4-iono',
        name: 'DERIVA IONOSFÉRICA',
        catalogCode: 'ATM-04',
        type: 'harmonic',
        az: 35,
        el: 26,
        freq: 1435.80,
        beamWidth: 34,
        bandwidth: 0.90,
        strength: 0.89,
        mode: 'ESPECTRO',
        classification: 'Fenómeno atmosférico',
        decodedTitle: 'REFLEXIÓN IONOSFÉRICA · CAPA F2',
        decodedBody: 'Centelleo medido: +1.4 dB · Desfase de fase moderado.\nCompensación aplicada al amplificador paramétrico.',
        logNote: 'Calibración atmosférica en orden.'
      },
      {
        id: 'n4-sstv1',
        name: 'PORTADORA SSTV-01',
        catalogCode: 'NO-CAT',
        type: 'sstv',
        sstvId: 'sstv-origin',
        az: 325,
        el: 58,
        freq: 1420.92,
        beamWidth: 16,
        bandwidth: 0.30,
        strength: 0.88,
        mode: 'ESPECTRO',
        classification: 'Imagen SSTV no catalogada',
        decodedTitle: 'IMAGEN SSTV-01 CAPTURADA · «ORIGEN»',
        decodedBody: 'Subportadora de barrido lento grabada con éxito.\nAbre la pestaña [VISOR SSTV] sobre el CRT para ver la reconstrucción línea a línea.',
        logNote: 'Es un mapa... como la placa de Pioneer, pero dibujado al revés: nos señalan a nosotros.'
      }
    ]
  },
  {
    number: 5,
    date: '18 NOV 1978',
    title: 'El Eco Invertido',
    briefing: 'Alguien en banda L está emitiendo una portadora invertida en el tiempo. Archiva la pasada de Cosmos-954, graba la cinta anómala en 1421.15 MHz (reprodúcela en modo INVERTIDO en el Magnetófono) y busca la segunda imagen SSTV.',
    solarNoise: 0.16,
    hints: [
      'Cosmos-954 pasa por Az 110°, El 42° en 1406.5 MHz.',
      'La cinta invertida está en 1421.15 MHz (Az 295°, El 54°). Tras grabarla, ve a la pestaña CINTAS y pulsa REV (INVERTIR).',
      'La segunda imagen SSTV (SSTV-02) está cerca de 1420.96 MHz (Az 328°, El 56°).'
    ],
    signals: [
      {
        id: 'n5-cosmos',
        name: 'BALIZA ORBITAL C-954',
        catalogCode: 'ORB-95',
        type: 'morse',
        az: 110,
        el: 42,
        freq: 1406.50,
        beamWidth: 26,
        bandwidth: 0.45,
        strength: 0.91,
        morseText: 'C954 TRACK',
        pattern: buildMorsePattern('C954 TRACK'),
        unitMs: 105,
        mode: 'CW',
        classification: 'Satélite en órbita baja',
        decodedTitle: 'SEGUIMIENTO ORBITAL ARCHIVADO',
        decodedBody: 'MORSE DECODIFICADO: "C954 TRACK"\nÓrbita estable registrada en el parte diario.',
        logNote: 'Rutina despejada.'
      },
      {
        id: 'n5-reversed',
        name: 'CINTA INVERTIDA #05',
        catalogCode: 'NO-CAT',
        type: 'morse',
        az: 295,
        el: 54,
        freq: 1421.15,
        beamWidth: 18,
        bandwidth: 0.28,
        strength: 0.86,
        morseText: 'ALONIS ARAP',
        pattern: buildMorsePattern('ALONIS ARAP').reverse(),
        unitMs: 120,
        mode: 'CW',
        classification: 'Transmisión invertida',
        hasReverseSecret: true,
        reversedDecoded: 'MENSAJE AL REPRODUCIR EN INVERSO (REV): "ESCUCHA EL ESPEJO · MAÑANA 1420.405"',
        decodedTitle: 'SEÑAL EN BANDA LATERAL INVERTIDA',
        decodedBody: 'Texto ilegible en reproducción directa: "ALONIS ARAP...".\nNota: Carga esta cinta en el MAGNETÓFONO (pestaña CINTAS) y actívalo en modo REV.',
        logNote: '¿Por qué enviaron esto al revés? Como un filtro para comprobar si de verdad analizamos sus cintas.'
      },
      {
        id: 'n5-sstv2',
        name: 'PORTADORA SSTV-02',
        catalogCode: 'NO-CAT',
        type: 'sstv',
        sstvId: 'sstv-orbiter',
        az: 328,
        el: 56,
        freq: 1420.96,
        beamWidth: 16,
        bandwidth: 0.28,
        strength: 0.87,
        mode: 'ESPECTRO',
        classification: 'Imagen SSTV no catalogada',
        decodedTitle: 'IMAGEN SSTV-02 CAPTURADA · «SILUETA»',
        decodedBody: 'Segunda transmisión visual recibida.\nAbre [VISOR SSTV] para inspeccionar el objeto en órbita.',
        logNote: 'Un octaedro limpio sobre una luna helada. No es una nave tripulada: es una sonda escucha.'
      }
    ]
  },
  {
    number: 6,
    date: '19 NOV 1978',
    title: 'Espejo de Atacama',
    briefing: 'Santiago ha interceptado tu informe preliminar y emite una directiva urgente. Recibe las órdenes de Central, captura la tercera imagen SSTV y escucha la baliza abierta en la frecuencia exacta del hidrógeno (1420.405 MHz).',
    solarNoise: 0.12,
    hints: [
      'Central Santiago transmite en 1403.40 MHz desde el horizonte sur-oeste (Az 205°, El 16°).',
      'La tercera imagen SSTV (SSTV-03) está en 1421.02 MHz (Az 330°, El 54°).',
      'La Baliza de Respuesta vibra exactamente en la Línea del Hidrógeno: 1420.40 MHz (Az 331°, El 53°).'
    ],
    signals: [
      {
        id: 'n6-santiago',
        name: 'CENTRAL SANTIAGO',
        catalogCode: 'DIR-01',
        type: 'morse',
        az: 205,
        el: 16,
        freq: 1403.40,
        beamWidth: 30,
        bandwidth: 0.50,
        strength: 0.93,
        morseText: 'PROTOCOLO SILENCIO',
        pattern: buildMorsePattern('PROTOCOLO SILENCIO'),
        unitMs: 110,
        mode: 'CW',
        classification: 'Directiva oficial',
        decodedTitle: 'ORDEN URGENTE · DIRECCIÓN DEL OBSERVATORIO',
        decodedBody: 'MORSE DECODIFICADO: "PROTOCOLO SILENCIO"\nPROHIBIDO TRANSMITIR EN BANDA L HASTA LLEGADA DE COMITÉ INTERNACIONAL. MANTENER ESCUCHA PASIVA.',
        logNote: 'Tienen miedo. Y quizá tengan razón... pero la ventana orbital se cierra mañana.'
      },
      {
        id: 'n6-sstv3',
        name: 'PORTADORA SSTV-03',
        catalogCode: 'NO-CAT',
        type: 'sstv',
        sstvId: 'sstv-atacama',
        az: 330,
        el: 54,
        freq: 1421.02,
        beamWidth: 16,
        bandwidth: 0.28,
        strength: 0.88,
        mode: 'ESPECTRO',
        classification: 'Imagen SSTV no catalogada',
        decodedTitle: 'IMAGEN SSTV-03 CAPTURADA · «ESPEJO»',
        decodedBody: 'Tercera imagen recibida.\nAbre [VISOR SSTV]: han reconstruido el perfil de nuestra propia antena.',
        logNote: 'Saben exactamente dónde está esta meseta. Nos han mirado de vuelta.'
      },
      {
        id: 'n6-window',
        name: 'BALIZA DE VENTANA',
        catalogCode: 'NO-CAT',
        type: 'morse',
        az: 331,
        el: 53,
        freq: 1420.40,
        beamWidth: 16,
        bandwidth: 0.25,
        strength: 0.90,
        morseText: 'RESPONDE',
        pattern: buildMorsePattern('RESPONDE'),
        unitMs: 135,
        mode: 'CW',
        classification: 'Ventana de respuesta',
        decodedTitle: 'VENTANA DE RESPUESTA ABIERTA (24 HORAS)',
        decodedBody: 'MORSE DECODIFICADO: "RESPONDE"\nLa sonda entrará en ocultación tras el planeta mañana al amanecer.\nMañana (Noche 7) deberás decidir si enciendes el emisor de la Estación ECO-7.',
        logNote: 'Una sola noche para decidir.'
      }
    ]
  },
  {
    number: 7,
    date: '20 NOV 1978',
    title: 'El Protocolo de la Meseta',
    briefing: 'Última noche antes del amanecer y del relevo. La sonda OCTA-01 está en su punto más cercano de enlace (Az 332°, El 52°, 1420.40 MHz). Sintonízala y utiliza el TRANSMISOR DE RESPUESTA para decidir cómo termina la historia de la Estación ECO-7.',
    solarNoise: 0.09,
    isFinaleNight: true,
    hints: [
      'Apunta la parábola a Az 332°, El 52° y sintoniza 1420.40 MHz.',
      'En cuanto grabes la portadora final, se desbloqueará el panel de TRANSMISIÓN DE RESPUESTA con 3 decisiones.',
      'También puedes elegir el Protocolo de Silencio sin emitir ninguna señal.'
    ],
    signals: [
      {
        id: 'n7-final-carrier',
        name: 'OCTA-01 · ENLACE FINAL',
        catalogCode: 'NO-CAT',
        type: 'harmonic',
        az: 332,
        el: 52,
        freq: 1420.40,
        beamWidth: 18,
        bandwidth: 0.26,
        strength: 0.94,
        mode: 'CW',
        classification: 'Enlace abierto',
        decodedTitle: 'PORTADORA ABIERTA · ESPERANDO DECISIÓN',
        decodedBody: 'La sonda mantiene un canal limpio en la Línea del Hidrógeno (1420.405 MHz).\nEl interruptor del EMISOR DE 50 KW está listo en la consola central.',
        logNote: 'El cielo de Atacama nunca había estado tan quieto. Todo depende de qué botón pulse ahora.'
      }
    ]
  }
];

const ENDINGS = {
  bridge: {
    stamp: 'FINAL A · PUENTE ABIERTO',
    title: '«SECUENCIA ARMÓNICA ENVIADA»',
    p1: 'Desobedeces el Protocolo de Silencio. Giras la llave de seguridad del emisor de 50 kW y lanzas hacia el cielo nocturno una secuencia de números primos seguida de un saludo en Morse: «AQUÍ ATACAMA · HOLA».',
    p2: 'Durante cuatro horas no ocurre nada. Justo cuando el horizonte andino empieza a teñirse de violeta, el osciloscopio estalla en un acorde limpio de tres armónicos. La impresora térmica escupe una sola línea: «GRACIAS POR RESPONDER · VOLVEREMOS EN 76 AÑOS».',
    note: 'Cuando llega el comité de Santiago al mediodía, las cintas están sobre la mesa. El cielo ya no volverá a parecer vacío.'
  },
  neutral: {
    stamp: 'FINAL B · OBSERVADOR SILENCIOSO',
    title: '«PULSO DE CALIBRACIÓN ENVIADO»',
    p1: 'Optas por un término medio: sin palabras humanas, sin firmar el origen. Envías únicamente un pulso de referencia astronómico con la constante del hidrógeno, confirmando recepción sin revelar nada más.',
    p2: 'Dos horas después, la portadora de OCTA-01 repite exactamente tu pulso, añade un último destello breve en la cascada y se apaga suavemente al entrar en ocultación tras los anillos de Saturno.',
    note: 'Has cumplido con la ciencia sin cruzar del todo la frontera. En tu cuaderno queda la certeza de que nos escucharon... y respetaron nuestra cautela.'
  },
  silence: {
    stamp: 'FINAL C · LA NOCHE SECA',
    title: '«PROTOCOLO DE SILENCIO CUMPLIDO»',
    p1: 'Bajas la palanca del emisor a OFF y mantienes la escucha pasiva, tal como ordenó Central Santiago. A través del auricular oyes la portadora de 1420.405 MHz debilitarse grado a grado mientras gira la Tierra.',
    p2: 'A las 05:42 UTC la línea en el espectrograma se disuelve en estática blanca. La ventana se ha cerrado. Cuando el sol ilumina las cumbres de Atacama, el observatorio vuelve a registrar solo el rumor eterno del cosmos.',
    note: 'Protegiste a la Tierra de lo desconocido. Pero cada noche despejada, al mirar hacia Cygnus, te preguntarás qué habría pasado si hubieras pulsado transmitir.'
  }
};

const CATALOG_STARS = [
  { name: 'CYGNUS X', az: 315, el: 65 },
  { name: 'VELA',     az: 185, el: 60 },
  { name: 'ORIÓN',    az: 245, el: 42 },
  { name: 'CRUZ SUR', az: 170, el: 28 },
  { name: 'LIRA',     az: 58,  el: 50 },
  { name: 'ACUARIO',  az: 120, el: 35 }
];

/**
 * Distancia angular aproximada en grados entre dos direcciones (azimut, elevación).
 */
function angularDistance(az1, el1, az2, el2) {
  let dAz = Math.abs(az1 - az2) % 360;
  if (dAz > 180) dAz = 360 - dAz;
  const cosEl = Math.cos(((el1 + el2) * 0.5) * Math.PI / 180);
  const dEl = el1 - el2;
  return Math.sqrt((dAz * cosEl) ** 2 + dEl ** 2);
}

/**
 * Evalúa la recepción actual para todas las señales de la noche.
 */
function evaluateReception(night, dishAz, dishEl, tunedFreq, bwKey, timeSec) {
  const bw = BANDWIDTHS[bwKey] || BANDWIDTHS.medium;
  const results = [];
  let strongest = null;

  for (const sig of night.signals) {
    const angDist = angularDistance(dishAz, dishEl, sig.az, sig.el);
    // Ganancia direccional de la parábola (gaussiana)
    const dishGain = Math.exp(-0.5 * (angDist / (sig.beamWidth * 0.55)) ** 2);

    // Sintonía en frecuencia
    const freqDelta = tunedFreq - sig.freq;
    const effectiveBw = Math.max(sig.bandwidth, bw.mhz * 0.42);
    const freqGain = Math.exp(-0.5 * (freqDelta / effectiveBw) ** 2);

    // Centelleo atmosférico suave
    const scint = 0.94 + 0.06 * Math.sin(timeSec * 1.7 + sig.az);

    // Relación señal/ruido efectiva (0 a 1)
    const rawPower = sig.strength * dishGain * freqGain * scint;
    const noiseFloor = (0.14 + night.solarNoise) * bw.noiseGain;
    const snr = Math.max(0, Math.min(1, (rawPower * bw.selectivity) / (rawPower + noiseFloor * 0.65)));

    // Envolvente instantánea (pulsos, morse, fsk...)
    const envelope = computeSignalEnvelope(sig, timeSec);

    const item = {
      signal: sig,
      angDist,
      freqDelta,
      dishGain,
      freqGain,
      rawPower,
      snr,
      envelope
    };
    results.push(item);

    if (!strongest || item.snr > strongest.snr) {
      strongest = item;
    }
  }

  return {
    items: results,
    strongest,
    noiseLevel: (0.18 + night.solarNoise) * bw.noiseGain
  };
}

/**
 * Calcula la envolvente instantánea (0..1) de una señal según su tipo.
 */
function computeSignalEnvelope(sig, timeSec) {
  if (sig.type === 'pulsar') {
    const phase = (timeSec % sig.period) / sig.period;
    // Pulso estrecho y limpio
    return phase < 0.14 ? Math.sin((phase / 0.14) * Math.PI) : 0.04;
  }
  if (sig.type === 'morse' || sig.type === 'primes') {
    const pat = sig.pattern || [1, 0];
    const idx = Math.floor((timeSec * 1000) / (sig.unitMs || 120)) % pat.length;
    return pat[idx] ? 1.0 : 0.02;
  }
  if (sig.type === 'fsk') {
    // Alterna rápido entre dos niveles de modulación
    const bit = Math.floor(timeSec * 9.5) % 7;
    return (bit === 0 || bit === 2 || bit === 5) ? 1.0 : 0.55;
  }
  if (sig.type === 'harmonic') {
    return 0.62 + 0.38 * Math.sin(timeSec * 2.4) * Math.cos(timeSec * 0.7);
  }
  if (sig.type === 'sstv') {
    // Barrido rítmico de líneas de sincronía SSTV (~8 líneas/s)
    const linePhase = (timeSec * 7.5) % 1;
    return linePhase < 0.12 ? 1.0 : 0.45 + 0.42 * Math.sin(timeSec * 31.4);
  }
  return 0.8;
}
