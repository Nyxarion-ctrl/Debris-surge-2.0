// Guardado seguro en localStorage con valores por defecto y validación de tipos.
const KEY = 'ds2:save';

const DEFAULTS = {
  lang: '',
  skin: 'recon',
  sound: true,
  music: true,
  quality: 'auto',
  perfLevel: -1, // (escala antigua de 4 niveles; ya no se usa)
  perfLv2: -1, // (nivel medido con el motor anterior; ya no se usa)
  perfPc: -1, // lo mismo en PC (clave propia: se vuelve a medir)
  noUltra: false, // este PC no sostuvo ULTRA en «Automática»
  perfLv3: -1, // nivel elegido por el gobernador de rendimiento (-1 = aún sin medir; perf.js).
  //           Nueva clave: con el motor aligerado cada equipo se vuelve a medir desde cero
  tutorial: false,
  tutorialDone: false, // completó el tutorial interactivo
  academy: { done: [], best: 0 }, // lecciones aprendidas y mejor «gran cadena» (game/tutorial.js)
  best: { normal: 0, hunt: 0, kessler: 0, chain: 0, daily: 0, caos: 0, blitz: 0 }, // caos y blitz: modos retirados (se siguen viendo)
  marks: { hunt: 0, kessler: 0 }, // La Cacería: Marañas vencidas · Kessler: segundos (config/modes.js)
  daily: { key: '', best: 0, tries: 0, wave: 0, tier: -1 }, // Señal del día: mejor puntaje, su oleada, intentos y rango de la señal `key` (día UTC)
  table: { key: '', rows: [] }, // marcas de amigos de esa señal: "id|nombre|puntos|oleada" (game/signal.js)
  medals: { bronze: 0, silver: 0, gold: 0, legend: 0 }, // rangos ganados en la Señal del día (uno por señal, el mejor)
  stats: { games: 0, expelled: 0, absorbed: 0, bestCombo: 0, bestWave: 0, caosWave: 0, distance: 0 },
  unlocked: [], // unidades del hangar ganadas (persistente)
  owned: [], // compras y ediciones: 'founder' (Pack Fundador)
  fins: [], // acabados elegidos: 'unidad:acabado'
  finsOwn: [], // acabados comprados en el taller: 'unidad:acabado'
  pulses: [], // colores de pulso comprados y el elegido
  pulse: '',
  seen: [], // novedades ya presentadas (avisos de una sola vez: game/coach.js)
  modesAll: false, // todos los modos abiertos (jugadores de antes de los modos progresivos)
  modesV1: false, // migración de modos progresivos ya aplicada
  modesKeep: [], // modos que ya tenía abiertos cuando los requisitos subieron
  modesV2: false,
  skinsV2: false, // migración de desbloqueos de la versión anterior ya aplicada
  skinsV3: false, // revisión única de desbloqueos con los requisitos del juego completo
  skinsV4: false, // reinicio único: todas las unidades bloqueadas salvo Recon
  // progreso de desbloqueo desde ese reinicio (config/skins.js · reqValue)
  lockBase: { expelled: 0, absorbed: 0, games: 0, distance: 0, bosses: 0, dailyDays: 0, clean: 0, xp: 0, achievements: 0, abilities: 0, hulk: 0 },
  lockBest: { score: 0, blitz: 0, wave: 0, caosWave: 0, combo: 0, chain: 0, hitless: 0, hunt: 0, kessler: 0 },
  ach: { done: [], s: {} }, // logros: ids conseguidos + medidas acumuladas (s: libre, solo números)
  mis: { xp: 0, s: {}, v2: 0 }, // v2: XP ya convertida a la escala nueva · misiones: XP de piloto + progreso del día/semana (s: libre, solo números)
  // perfil: indicativo, fecha de alta, título mostrado (índice de rango; -1 = el actual) y
  // racha de días seguidos abriendo el juego (como la racha diaria de la V1)
  pilot: { id: '', name: '', since: 0, title: -1, day: '', streak: 0, bestStreak: 0, gift: '', grace: '' }, // gift: último día con premio de racha recogido · grace: último día perdonado
  // chatarra (game/economy.js): saldo, niveles del taller, estelas propias y elegida, y rangos ya premiados
  scrap: 0,
  shop: { field: 0, regen: 0, armor: 0, surge: 0, scrap: 0, cut: 0 },
  mods: { recon: 0, nova: 0, phantom: 0, aurora: 0, chrono: 0, warden: 0, volt: 0, quantum: 0, titan: 0, seraph: 0 }, // nivel del módulo de cada nave
  flown: { recon: 0, nova: 0, phantom: 0, aurora: 0, chrono: 0, warden: 0, volt: 0, quantum: 0, titan: 0, seraph: 0 }, // partidas voladas con cada una
  trails: [],
  trail: '',
  rankPaid: 0,
  runs: [], // mejores partidas por modo: "modo|puntaje|oleada|combo|skin|fecha"
  // El Eco (game/echo.js): ¿rescatada la nave de Okafor?, naves propias rescatadas, y la nave
  // perdida que espera en la Costura con la oleada en la que cayó
  // Rescates entre amigos (game/sos.js): id de esa nave, auxilios enviados y aún sin respuesta,
  // el auxilio recibido, el rescate que falta avisar, los ya hechos y el tope diario del premio
  eco: {
    first: false, n: 0, ship: '', wave: 0, id: '', sent: [], done: [], day: '', paid: 0,
    sos: { id: '', name: '', ship: '', wave: 0 }, tell: { id: '', name: '', ship: '', wave: 0 },
  },
  // Ajustes
  musicVol: 0.8,
  sfxVol: 0.9,
  engine: true, // sonido del motor de la nave
  shake: 'normal', // sacudida de cámara: off · soft · normal
  flashes: true, // destellos de pantalla
  popups: true, // números de puntos flotantes
  bgAnim: true, // planetas del fondo animados
  fps: false, // contador de FPS
  vibrate: true, // vibración en móvil
  hand: 'right', // lado del botón de habilidad en móvil
  smart: true, // arrastre inteligente (táctil): mover el dedo rápido lleva la nave más lejos
  sens: 'normal', // sensibilidad del arrastre táctil: low · normal · high
  aim: true, // ayuda de puntería táctil (Phantom y futuras armas que apuntan)
  relPulse: false, // pulso automático al soltar el dedo tras arrastrar
  view: 'full', // celular vertical: full (anillo completo) · near (cámara cercana que sigue a la nave)
};

let data = structuredClone(DEFAULTS);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Copia solo claves conocidas y del mismo tipo: un guardado corrupto no rompe el juego.
function merge(base, src) {
  if (!isObj(src)) return base;
  for (const k of Object.keys(base)) {
    if (!(k in src)) continue;
    if (isObj(base[k])) merge(base[k], src[k]);
    else if (Array.isArray(base[k])) {
      if (Array.isArray(src[k])) base[k] = src[k].filter((v) => typeof v === 'string');
    } else if (typeof src[k] === typeof base[k]) base[k] = src[k];
  }
  return base;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const src = JSON.parse(raw);
      data = merge(structuredClone(DEFAULTS), src);
      // Medidas de logros: claves libres, solo valores numéricos válidos
      const s = src?.ach?.s;
      if (isObj(s)) for (const [k, v] of Object.entries(s)) if (typeof v === 'number' && Number.isFinite(v)) data.ach.s[k] = v;
      const ms = src?.mis?.s;
      if (isObj(ms)) for (const [k, v] of Object.entries(ms)) if (typeof v === 'number' && Number.isFinite(v)) data.mis.s[k] = v;
    }
  } catch { /* almacenamiento bloqueado o JSON inválido: se usan los valores por defecto */ }
  return data;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* cuota llena o modo privado */ }
}

export function set(key, value) {
  data[key] = value;
  save();
}

// Borra todo el progreso (ajustes incluidos)
export function wipe() {
  try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
}
