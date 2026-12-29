// Catálogo de unidades del hangar: FUENTE ÚNICA de datos para el juego, el hangar, el
// catálogo (Archivo), la demo de habilidades y el audio. Los textos (descripción, nombre de
// habilidad, requisitos) están en js/config/lang/* con la clave del id.
//
//  cls      satellite | ship | drone | entity          (categoría tecnológica)
//  rarity   common | rare | epic | legendary | mythic
//  model    modelo de js/game/art/ships.js             (silueta, motores, luces, daños)
//  motion   follow (seguimiento del puntero) · speed (teclado) · bank (alabeo) · idle (animación
//           en reposo: bob | hover | sway | spin | pulse | drift | tick | float)
//           steer + turn: naves con propulsores que giran la proa hacia donde van (rad/s)
//  stats    field · pulse · energy (multiplicadores, 1 = base: Orbital Recon)
//           field  → radio del campo de absorción (player.js) · pulse → fuerza del pulso
//           energy → recarga de la energía del pulso · motion.follow/speed → movilidad
//           Presupuesto por rareza (suma de desvíos sobre 1, con movilidad incluida):
//           común 0 · rara ≈ +0.05 · épica ≈ +0.08 · legendaria ≈ +0.1 · mítica ≈ +0.15.
//           Toda unidad, salvo Recon, tiene al menos un punto débil (< 1); las de habilidad
//           más fuerte (Titan) gastan menos presupuesto en atributos.
//  charge   velocidad de carga del medidor SURGE (la "recarga" de la habilidad)
//  ability  id de js/game/abilities.js + parámetros (dur s, radius u, …)
//  death    secuencia de destrucción (js/game/shipfx.js)
//  trail    estilo de la estela al desplazarse (js/game/trail.js)
//  voice    identidad sonora (js/audio/shipsfx.js)
//  req      lista de condiciones (todas) — null = desbloqueada desde el inicio
import { hasMark } from './modes.js';

export const RARITY = {
  common: { color: '#94a3b8', rank: 0 },
  rare: { color: '#38bdf8', rank: 1 },
  epic: { color: '#a855f7', rank: 2 },
  legendary: { color: '#f59e0b', rank: 3 },
  mythic: { color: '#f43f5e', rank: 4 },
};

// DESBLOQUEO (juego completo, 5 modos). Todo cuenta desde el reinicio de desbloqueos
// (reqValue). Cada unidad se gana haciendo lo que ELLA hace mejor, y la dificultad sube con
// la rareza (los números se cruzan con los logros: raras ≈ plata, épicas ≈ oro, legendarias
// ≈ órbita):
//   Ritmo medido con partidas simuladas (≈ 35 absorciones y 13–30 expulsiones por minuto):
//   la primera nave llega en 10–15 min de vuelo; las raras, el primer o segundo día; las
//   épicas, en 1–2 semanas; las legendarias, en un mes; Seraph, al dominarlo todo.
//   nova     colector solar: 800 absorciones y oleada 6 (la primera: se gana el primer día)
//   phantom  caza furtivo: 15 000 pts en Normal y oleada 5 sin perder ninguna vida
//   aurora   cristal que ordena la órbita: 2 000 expulsiones y 25 órbitas limpias
//   chrono   estación-reloj: Señal del día en 7 días y 1 jefe
//   warden   matriarca del enjambre: 6 jefes y 8 000 absorciones
//   volt     interceptor de tormenta: 12 000 pts en Reacción en cadena y combo x60
//   quantum  singularidad contenida: 15 000 pts en Blitz, 300 habilidades y 8 000 XP
//   titan    crucero pesado: oleada 15 en Caos, 15 jefes y 30 cascos (salen desde la oleada 6, waves.heavy)
//   seraph   las otras 9, 120 logros y oleada 30
// REQUISITOS en orden estricto: `skins` impide saltarse una categoría (una épica no llega antes que
// las raras). Horas de juego aproximadas: Nova 1 · Phantom 3 · Aurora 7 · Chrono 10 (y 7 días) ·
// Matriarch 15 · Tempest 20 · Quantum 28 · Titan 40 · Seraph 80 o más.
// Orden del hangar: por rareza y, dentro de cada rareza, de menor a mayor poder (medido en
// partida: piezas despejadas y puntos con la habilidad y con la carga).
export const SKINS = [
  {
    id: 'recon', name: 'Orbital Recon', cls: 'ship', rarity: 'common', model: 'recon',
    colors: { body: '#241044', a: '#22d3ee', b: '#a855f7', glow: '#22d3ee', flame: '#fb923c', leak: '#fb923c' },
    style: { panels: 'wide', aura: 'none' },
    motion: { follow: 1, speed: 1, bank: 1, idle: 'bob', steer: true, turn: 7 },
    stats: { field: 1, pulse: 1, energy: 1 },
    charge: 1,
    ability: { id: 'shockwave', dur: 0.6, radius: 0.34, force: 1.05 },
    death: 'breakup', voice: 'recon', trail: 'ion',
    req: null,
  },
  {
    id: 'nova', name: 'Solar Nova', cls: 'auto', rarity: 'rare', model: 'nova',
    colors: { body: '#2a1205', a: '#fbbf24', b: '#f97316', glow: '#f59e0b', flame: '#fde68a', leak: '#fb923c' },
    style: { aura: 'sun' },
    motion: { follow: 0.95, speed: 0.95, bank: 0.5, idle: 'spin' },
    stats: { field: 1.18, pulse: 0.92, energy: 1 },
    charge: 1.15,
    ability: { id: 'plasma', dur: 5, radius: 0.165, burn: 0.18 },
    death: 'solarflare', voice: 'nova', trail: 'flare',
    req: [{ kind: 'absorbed', n: 2000 }, { kind: 'wave', n: 7 }],
  },
  {
    id: 'phantom', name: 'Phantom Wraith', cls: 'ship', rarity: 'rare', model: 'phantom',
    colors: { body: '#0b1220', a: '#e2e8f0', b: '#67e8f9', glow: '#a5f3fc', flame: '#67e8f9', leak: '#67e8f9' },
    style: { aura: 'ghost' },
    // touchTurn: con el dedo gira algo más suave (11 → 8): la proa temblaba ~8° con el arrastre
    motion: { follow: 1.3, speed: 1.14, bank: 1.4, idle: 'sway', steer: true, turn: 11, touchTurn: 8 },
    stats: { field: 0.9, pulse: 1.05, energy: 1.13 }, // rara: 3,08 (campo corto, su estilo furtivo)
    charge: 0.95,
    ability: { id: 'phase', dur: 4.5, radius: 0.055 },
    death: 'glitch', voice: 'phantom', trail: 'contrail',
    req: [{ kind: 'score', n: 20000 }, { kind: 'hitless', n: 6 }],
  },
  {
    id: 'aurora', name: 'Aurora Prism', cls: 'entity', rarity: 'rare', model: 'aurora',
    colors: { body: '#062a27', a: '#34d399', b: '#f472b6', glow: '#5eead4', flame: '#a7f3d0', leak: '#f472b6' },
    style: { aura: 'prism' },
    motion: { follow: 0.95, speed: 0.9, bank: 0.3, idle: 'float' },
    stats: { field: 1.08, pulse: 0.95, energy: 1.1 },
    charge: 0.92,
    ability: { id: 'contain', dur: 4, radius: 0.3 },
    death: 'shatter', voice: 'aurora', trail: 'prism',
    req: [{ kind: 'expelled', n: 9000 }, { kind: 'clean', n: 250 }],
  },
  {
    id: 'chrono', name: 'Chrono Bastion', cls: 'station', rarity: 'epic', model: 'chrono',
    colors: { body: '#0a1a30', a: '#38bdf8', b: '#2dd4bf', glow: '#7dd3fc', flame: '#bae6fd', leak: '#7dd3fc' },
    style: { aura: 'clock' },
    motion: { follow: 0.88, speed: 0.88, bank: 0.4, idle: 'tick' },
    stats: { field: 1.06, pulse: 1.16, energy: 1.22 },
    charge: 1.6,
    ability: { id: 'stasis', dur: 4.2, radius: 0.4, time: 0.45 },
    death: 'rewind', voice: 'chrono', trail: 'ticks',
    req: [{ kind: 'skins', n: 3 }, { kind: 'dailyDays', n: 7 }, { kind: 'bosses', n: 3 }],
  },
  {
    id: 'warden', name: 'Swarm Matriarch', cls: 'drone', rarity: 'epic', model: 'warden',
    colors: { body: '#111a14', a: '#84cc16', b: '#f59e0b', glow: '#bef264', flame: '#d9f99d', leak: '#f59e0b' },
    style: { aura: 'none' },
    motion: { follow: 0.9, speed: 0.9, bank: 0.5, idle: 'drift', steer: true, turn: 7 },
    stats: { field: 0.95, pulse: 1, energy: 1.08 }, // campo contenido: su fuerte son los drones
    charge: 0.82,
    ability: { id: 'drones', dur: 6, count: 6, speed: 1.15, range: 0.34 },
    death: 'scatter', voice: 'warden', trail: 'hive',
    req: [{ kind: 'skins', n: 4 }, { kind: 'bosses', n: 10 }, { kind: 'absorbed', n: 35000 }],
  },
  {
    id: 'volt', name: 'Arc Tempest', cls: 'ship', rarity: 'epic', model: 'volt',
    colors: { body: '#0c1630', a: '#60a5fa', b: '#facc15', glow: '#93c5fd', flame: '#bfdbfe', leak: '#facc15' },
    style: { aura: 'storm' },
    motion: { follow: 1.2, speed: 1.08, bank: 1.2, idle: 'sway', steer: true, turn: 9.5 },
    stats: { field: 0.9, pulse: 1.2, energy: 1.08 }, // épica: 3,18 (el pulso es su fuerte)
    charge: 0.88,
    ability: { id: 'emp', dur: 1.1, radius: 0.5, targets: 8, hop: 0.085 },
    death: 'overload', voice: 'volt', trail: 'storm',
    req: [{ kind: 'skins', n: 5 }, { kind: 'chain', n: 25000 }, { kind: 'combo', n: 120 }],
  },
  {
    id: 'quantum', name: 'Quantum Void', cls: 'singularity', rarity: 'legendary', model: 'quantum',
    colors: { body: '#0d0420', a: '#a78bfa', b: '#ec4899', glow: '#8b5cf6', flame: '#c4b5fd', leak: '#ec4899' },
    style: { aura: 'orbitals' },
    motion: { follow: 0.98, speed: 0.92, bank: 0.2, idle: 'pulse' },
    stats: { field: 1.22, pulse: 1.2, energy: 1.12 }, // legendaria: reina del campo
    charge: 1.5,
    ability: { id: 'singularity', dur: 3.5, radius: 0.54, pull: 2.6, eat: 0.05 },
    death: 'collapse', voice: 'quantum', trail: 'warp',
    req: [{ kind: 'skins', n: 6 }, { kind: 'kessler', n: 150 }, { kind: 'abilities', n: 2000 }, { kind: 'xp', n: 12000 }],
  },
  {
    id: 'titan', name: 'Golden Titan', cls: 'ship', rarity: 'legendary', model: 'titan',
    colors: { body: '#1c1408', a: '#facc15', b: '#d97706', glow: '#fde047', flame: '#fb923c', leak: '#f97316' },
    style: { aura: 'ring' },
    motion: { follow: 0.78, speed: 0.86, bank: 0.7, idle: 'pulse', steer: true, turn: 6.2 },
    stats: { field: 0.9, pulse: 1.32, energy: 1.06 }, // legendaria: 3,28 (rey del pulso)
    charge: 0.72,
    ability: { id: 'barrage', dur: 2.2, count: 18, gap: 0.085, speed: 1.55, accel: 5, agility: 7, range: 0.36, life: 1.6, blast: 0.075, force: 0.85 },
    death: 'reactor', voice: 'titan', trail: 'exhaust',
    req: [{ kind: 'skins', n: 7 }, { kind: 'hunt', n: 6 }, { kind: 'bosses', n: 25 }, { kind: 'hulk', n: 60 }],
  },
  {
    id: 'seraph', name: 'Seraph Ascendant', cls: 'entity', rarity: 'mythic', model: 'seraph',
    colors: { body: '#1a1206', a: '#fde68a', b: '#f0abfc', glow: '#fbbf24', flame: '#fffbeb', leak: '#f0abfc' },
    style: { aura: 'halo' },
    motion: { follow: 1, speed: 0.92, bank: 0.35, idle: 'float' },
    // mítica: la más completa (todo por encima de lo normal), sin ser la mejor en nada suelto
    // (Quantum manda en campo, Titan en pulso, Chrono en energía)
    stats: { field: 1.15, pulse: 1.1, energy: 1.14 },
    charge: 0.7,
    ability: { id: 'constellation', dur: 6.5, nodes: 7, ring: 0.26, spin: 0.42, rise: 0.6, lift: 1.05 },
    death: 'ascend', voice: 'seraph', trail: 'feathers',
    req: [{ kind: 'skins', n: 9 }, { kind: 'achievements', n: 110 }, { kind: 'wave', n: 30 }],
  },
];

export const getSkin = (id) => SKINS.find((s) => s.id === id) ?? SKINS[0];

// Valor actual del jugador para una condición de desbloqueo
// PROGRESO PARA DESBLOQUEAR: cuenta solo lo hecho desde el reinicio de desbloqueos (v4):
// los totales restan lo que había en ese momento (save.lockBase) y las marcas usan las
// conseguidas desde entonces (save.lockBest, ver noteRun). Así, tras bloquear todas las
// unidades, ninguna vuelve a abrirse sola con las estadísticas viejas: hay que ganarlas.
const BEST_KINDS = ['score', 'hunt', 'kessler', 'wave', 'combo', 'chain', 'hitless'];
// Quien ya había cumplido la condición con el modo retirado la conserva: [marca vieja, meta vieja]
const OLD_REQ = { hunt: ['caosWave', 15], kessler: ['blitz', 15000] };
const SUM_KINDS = ['expelled', 'absorbed', 'games', 'distance', 'bosses', 'dailyDays', 'clean', 'xp', 'achievements', 'abilities', 'hulk'];
export function reqValue(kind, save) {
  const old = OLD_REQ[kind];
  if (old && (save.lockBest?.[old[0]] ?? 0) >= old[1]) return Infinity;
  if (BEST_KINDS.includes(kind)) return save.lockBest?.[kind] ?? 0;
  const raw = rawValue(kind, save);
  return SUM_KINDS.includes(kind) ? Math.max(0, raw - (save.lockBase?.[kind] ?? 0)) : raw;
}
// Marcas de una partida terminada (main.js finalize), para el progreso de desbloqueo
export function noteRun(save, mode, score, wave, combo, hitless = 0, mark = 0) {
  const b = save.lockBest;
  const up = (k, v) => {
    b[k] = Math.max(b[k] ?? 0, v);
  };
  if (mode === 'normal') {
    up('score', score);
    up('hitless', hitless);
  }
  if (hasMark(mode)) up(mode, mark);
  else up('wave', wave);
  if (mode === 'chain') up('chain', score);
  up('combo', combo);
}
function rawValue(kind, save) {
  const s = save.stats;
  switch (kind) {
    case 'score': return save.best.normal;
    case 'expelled': return s.expelled;
    case 'absorbed': return s.absorbed;
    case 'wave': return s.bestWave;
    case 'combo': return s.bestCombo;
    case 'games': return s.games;
    case 'distance': return Math.floor(s.distance);
    // juego completo: modos nuevos, jefes, días de Señal, rango de piloto y logros
    case 'chain': return save.best.chain ?? 0;
    case 'bosses': return save.ach?.s?.bosses ?? 0;
    case 'dailyDays': return save.ach?.s?.dailyDays ?? 0;
    case 'clean': return save.ach?.s?.clean ?? 0;
    case 'xp': return save.mis?.xp ?? 0;
    case 'achievements': return save.ach?.done?.length ?? 0;
    case 'abilities': return save.ach?.s?.abilities ?? 0;
    case 'hulk': return save.ach?.s?.hulk ?? 0;
    // unidades ya ganadas (contando la inicial): pone las categorías en orden
    case 'skins': return SKINS.filter((q) => !q.req || save.unlocked.includes(q.id)).length;
    default: return 0;
  }
}

const meets = (skin, save) => !skin.req || skin.req.every((r) => reqValue(r.kind, save) >= r.n);

// Desbloqueo PERSISTENTE: una vez ganada, la unidad queda en save.unlocked para siempre
// (aunque en el futuro cambien los requisitos). No hay estados duplicados.
// MODO PRUEBA: true = todas las unidades disponibles para probarlas (no toca el guardado).
// Ponerlo en false para publicar el juego con los requisitos de desbloqueo.
export const TEST_UNLOCK_ALL = false;

// Pack Fundador (compra en CrazyGames o «Edición de apoyo» de itch.io): adelanta la Seraph
// (también se puede ganar jugando) y da el acabado Fundador a todas las unidades
export const hasFounder = (save) => !!save.owned?.includes('founder');
export const isUnlocked = (skin, save) => TEST_UNLOCK_ALL || !skin.req || save.unlocked.includes(skin.id) || (skin.id === 'seraph' && hasFounder(save));

// ─── Acabados (solo color: no cambian características) ───
// Fundador: oro y platino sobre un casco más oscuro. La Seraph, que ya es dorada, invierte
// el orden (platino de acento y oro de apoyo) para que el cambio se note.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (v) => `#${v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}`;
const mixHex = (a, b, k) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * k));
export const FINISHES = {
  fundador: (sk) => ({
    body: mixHex(sk.colors.body, '#05060a', 0.45),
    a: sk.id === 'seraph' ? '#f1f5f9' : '#fcd34d',
    b: sk.id === 'seraph' ? '#fbbf24' : '#e5e7eb',
    glow: '#f59e0b',
    flame: '#fde68a',
    leak: '#fbbf24',
    tint: sk.id === 'seraph' ? { c: '#cbd5e1', k: 0.85, op: 'multiply', s: '#e2e8f0', a: 0.3 } : { c: '#e0a72c', k: 0.8, op: 'multiply', s: '#b59a68', a: 0.35 },
  }),
  // Se compran en el taller con chatarra (config/economy.js · FINISH_SHOP)
  grafito: (sk) => ({
    body: mixHex(sk.colors.body, '#101318', 0.7), a: '#cbd5e1', b: '#8ea0b8', glow: '#94a3b8', flame: '#e2e8f0', leak: '#fdba74',
    tint: { c: '#8b95a7', k: 0.92, op: 'multiply', s: '#7d8798', a: 0.6 },
  }),
  cobre: (sk) => ({
    body: mixHex(sk.colors.body, '#3a1d10', 0.7), a: '#e8ab7c', b: '#f7dcc0', glow: '#d08a58', flame: '#fcd9a8', leak: '#fcd34d',
    tint: { c: '#d2743c', k: 0.85, op: 'multiply', s: '#e8bd9c', a: 0.45 },
  }),
  hielo: (sk) => ({
    body: mixHex(sk.colors.body, '#0b3350', 0.7), a: '#a5e8ff', b: '#ffffff', glow: '#7dd3fc', flame: '#e0f7ff', leak: '#bae6fd',
    tint: { c: '#4fc3ff', k: 0.82, op: 'screen', s: '#1f5f8f', a: 0.45 },
  }),
};
const FIN_CACHE = new Map();
export const ownsFinish = (save, id, fin) => (fin === 'fundador' ? hasFounder(save) : !!save.finsOwn?.includes(`${id}:${fin}`));
export const finishOf = (id, save) => {
  const fin = save.fins?.find((f) => f.startsWith(`${id}:`))?.slice(id.length + 1) ?? '';
  return fin in FINISHES && ownsFinish(save, id, fin) ? fin : '';
};
// La unidad con un acabado concreto (para verlo antes de comprarlo)
export const withFinish = (sk, fin) => (fin ? { ...sk, fin, colors: FINISHES[fin](sk) } : sk);
// La unidad tal como se ve (con su acabado). Misma id: el juego la trata igual.
export function dressed(sk, save) {
  const fin = finishOf(sk.id, save);
  if (!fin) return sk;
  const key = `${sk.id}:${fin}`;
  let d = FIN_CACHE.get(key);
  if (!d) FIN_CACHE.set(key, (d = { ...sk, fin, colors: FINISHES[fin](sk) }));
  return d;
}
// Cambia el acabado de una unidad ('' = original)
export function setFinish(save, id, fin) {
  save.fins = save.fins.filter((f) => !f.startsWith(`${id}:`));
  if (fin) save.fins.push(`${id}:${fin}`);
}

// Revisa todas las condiciones y guarda las nuevas unidades. Devuelve las recién ganadas.
// Varias pasadas: desbloquear una puede cumplir la condición "skins" de otra.
export function refreshUnlocks(save) {
  const fresh = [];
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const sk of SKINS) {
      if (!sk.req || save.unlocked.includes(sk.id) || !meets(sk, save)) continue;
      save.unlocked.push(sk.id);
      fresh.push(sk);
      changed = true;
    }
    if (!changed) break;
  }
  return fresh;
}

// Partidas guardadas de la versión anterior: se respetan las naves que ya se habían ganado
// con las reglas antiguas, para no quitarle nada al jugador.
const LEGACY = { phantom: ['score', 5000], nova: ['score', 15000], titan: ['expelled', 300], quantum: ['wave', 8], aurora: ['combo', 40], chrono: ['games', 25] };
export function migrateUnlocks(save) {
  if (save.skinsV2) return;
  for (const [id, [kind, n]] of Object.entries(LEGACY)) {
    if (!save.unlocked.includes(id) && reqValue(kind, save) >= n) save.unlocked.push(id);
  }
  save.skinsV2 = true;
}
// Reinicio de desbloqueos (juego completo): todas bloqueadas salvo Recon, una sola vez.
export function relockUnlocks(save) {
  // v4: TODAS las unidades vuelven a bloquearse (solo Recon queda) y el progreso para
  // desbloquearlas empieza de cero desde aquí. Una sola vez.
  if (save.skinsV4) return false;
  save.skinsV2 = true;
  save.skinsV3 = true;
  save.unlocked = [];
  for (const k of SUM_KINDS) save.lockBase[k] = rawValue(k, save);
  for (const k of BEST_KINDS) save.lockBest[k] = 0;
  save.skinsV4 = true;
  return true;
}
