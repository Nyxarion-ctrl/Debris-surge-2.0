// Tipos de debris, peligros y power-ups (datos) + creación/limpieza con pool.
import { BALANCE as B } from '../config/balance.js';
import { createPool, swapRemove } from '../core/pool.js';
import { emit } from '../core/events.js';
import { rand, pickWeighted, TAU } from './physics.js';
import { CATEGORIES, shareAt, DESIGNS, COLLECTIBLE_WEIGHT, DEBUT_CHANCE, massOf } from '../config/debris.js';
import { HAZARD_GROUPS, HAZARD_DESIGNS, SPECIAL_ROCKS, hazardMass } from '../config/hazards.js';
import { HULK_ANIM, CORE_ANIM, HULKS } from './art/heavy.js';
import { fragAnim, FRAG_N, FRAG_K } from './art/hulkfrag.js';
import { initHazard } from './hazardfx.js';
import { entrySpeed, setSpeed, familyOf } from '../config/speeds.js';

// Debris recolectable: 40 diseños en 6 categorías (js/config/debris.js).
// vs: los diseños finos (cables, varillas, viales…) se agrandan para verse bien; su masa
// (saturación del anillo) sigue saliendo del tamaño base r.
const COLLECTIBLES = {};
for (const d of DESIGNS) {
  COLLECTIBLES[d.id] = {
    id: d.id, cat: d.cat, r: d.r * (d.vs ?? 1), mass: massOf(d), pts: d.pts, w: d.w,
    absorb: true, color: CATEGORIES[d.cat].color, anim: d.anim,
  };
}
const BY_CAT = {};
for (const t of Object.values(COLLECTIBLES)) (BY_CAT[t.cat] ??= []).push(t);

// Peligros con varios diseños: tóxico y meteoro, 8 cada uno (js/config/hazards.js)
const HAZARDS = {};
const BY_GROUP = {};
for (const d of HAZARD_DESIGNS) {
  const grp = HAZARD_GROUPS[d.group];
  const t = {
    id: d.id, group: d.group, r: d.r * (d.vs ?? 1), mass: hazardMass(d), pts: d.pts, w: d.w,
    hazard: grp.hazard, ballistic: grp.ballistic, color: grp.color,
    speed: d.speed ?? 1, tail: d.tail, anim: d.anim,
    // los meteoros grandes (magma, binario, bólido) no crecen tanto en pantallas pequeñas:
    // con el aumento completo tapaban media órbita en un celular
    esMax: d.group === 'meteor' && d.r >= 0.024 ? 1.25 : undefined,
  };
  HAZARDS[d.id] = t;
  (BY_GROUP[d.group] ??= []).push(t);
}

// absorb: el campo lo recoge · heavy: rebota y daña si cae al planeta · hazard: daña al tocar.
export const TYPES = {
  ...COLLECTIBLES,
  ...HAZARDS,
  // designs: cuántos diseños tiene la familia (la variante elige uno) · animV: animación de cada uno
  // esMax: tope del aumento por pantalla pequeña (son piezas grandes: en celular no deben tapar la órbita)
  // Tamaño: el casco se lee claramente más grande que el debris (≈1,5× en PC, ≈1,3× en celular,
  // donde el debris ya crece para tocarse bien) sin tapar el anillo
  // hits: golpes que resiste antes de partirse (embestidas, pulsos cargados, borde del anillo)
  hulk: { id: 'hulk', r: 0.029, esMax: 1.15, mass: 2.2, pts: 90, weight: 13, heavy: true, hits: 3, color: '#a78bfa', minWave: 2, designs: 8, animV: HULK_ANIM },
  // Fragmento de casco (no aparece solo: sale al partir un casco a embestidas). Recolectable;
  // variante = diseño del casco × 3 + pieza (art/hulkfrag.js)
  hulk_frag: { id: 'hulk_frag', r: 0.029 * FRAG_K, esMax: 1.15, mass: 0.7, pts: 20, weight: 0, absorb: true, color: '#a78bfa', minWave: 999,
    designs: HULKS.length * FRAG_N, animV: HULKS.flatMap((_, v) => Array.from({ length: FRAG_N }, (__, k) => fragAnim(v, k))) },
  unstable: { id: 'unstable', r: 0.0205, esMax: 1.15, mass: 1.3, pts: 110, weight: 4, heavy: true, fuse: true, color: '#f43f5e', minWave: 5, designs: 6, animV: CORE_ANIM },
  // Mejoras (6), cada una con forma propia (js/game/art/powerups.js), animación y baliza de
  // recogida (pumarks.js). Peso total 4.8 (antes 4.2 con 4): ~1 mejora por oleada.
  // anim: pulso del núcleo + detalle propio, todo con drawImage 'lighter' (barato en móvil)
  pu_field: { id: 'pu_field', r: 0.017, mass: 0.8, pts: 30, weight: 0.9, absorb: true, pu: 'field', color: '#22d3ee', minWave: 2,
    anim: { pulse: ['#22d3ee', 0.9, 0.35, 0.75], lights: [[0.78, 0, '#a5f3fc', 1.2, 0, 0.14], [-0.78, 0, '#a5f3fc', 1.2, 0.5, 0.14], [0, 0.78, '#a5f3fc', 1.2, 0.25, 0.14], [0, -0.78, '#a5f3fc', 1.2, 0.75, 0.14]] } },
  pu_shield: { id: 'pu_shield', r: 0.017, mass: 0.8, pts: 30, weight: 0.8, absorb: true, pu: 'shield', color: '#34d399', minWave: 2,
    anim: { pulse: ['#34d399', 0.7, 0.3, 0.7], sweep: ['#d1fae5', 0.45] } },
  pu_over: { id: 'pu_over', r: 0.017, mass: 0.8, pts: 30, weight: 0.8, absorb: true, pu: 'overcharge', color: '#fde047', minWave: 3,
    anim: { pulse: ['#fde047', 1.6, 0.4, 0.62], flick: [0, 0, '#fef9c3', 0.38] } },
  pu_slow: { id: 'pu_slow', r: 0.017, mass: 0.8, pts: 30, weight: 0.8, absorb: true, pu: 'slow', color: '#c084fc', minWave: 3,
    anim: { pulse: ['#c084fc', 0.45, 0.3, 0.72], lights: [[0, -0.8, '#f3e8ff', 0.5, 0, 0.13]] } },
  pu_double: { id: 'pu_double', r: 0.017, mass: 0.8, pts: 30, weight: 0.8, absorb: true, pu: 'double', color: '#f59e0b', minWave: 3,
    anim: { pulse: ['#f59e0b', 0.8, 0.3, 0.7], sweep: ['#fef3c7', 0.5] } },
  pu_planet: { id: 'pu_planet', r: 0.017, mass: 0.8, pts: 30, weight: 0.7, absorb: true, pu: 'planet', color: '#60a5fa', minWave: 4,
    anim: { pulse: ['#60a5fa', 0.6, 0.3, 0.74], lights: [[0.9, -0.2, '#dbeafe', 0.7, 0, 0.12]] } },
};

// Roca de un meteoro especial: la de su base con el cuerpo de su habilidad (config/hazards.js).
// sp = null devuelve la roca normal. Se crea una vez por pareja
const ROCKS = new Map();
export function rockOf(type, sp) {
  const base = TYPES[type.base] ?? type;
  const S = SPECIAL_ROCKS[sp];
  if (!S) return base;
  const k = base.id + sp;
  if (!ROCKS.has(k)) ROCKS.set(k, { ...base, id: S.id, base: base.id, tail: S.tail, anim: null });
  return ROCKS.get(k);
}

// Familia de una pieza para efectos y sonido: categoría, grupo de peligro o tipo propio
export const kindOf = (t) => t.cat ?? t.group ?? (t.pu ? 'pu' : t.id);

// Material de una pieza para el sonido y la reacción a los impactos
export const matOf = (d) => {
  const t = d.type;
  if (t.group === 'meteor' || d.ballistic) return 'rock';
  if (t.group === 'toxic') return 'toxic';
  if (t.heavy) return 'heavy';
  if (t.cat === 'special' || t.cat === 'ancient' || t.cat === 'legendary') return 'crystal';
  return 'metal';
};

// Duración de cada mejora según lo que hace: las más fuertes duran menos (pulso infinito,
// crono-lento), la que solo da puntos dura más. Los escudos (nave y planeta) no caducan:
// duran hasta que reciben un golpe (dur: Infinity). Animaciones: js/game/pufx.js
export const POWERUPS = {
  field: { mods: { field: 1.8 }, dur: 12 },
  shield: { mods: { shield: 1 }, dur: Infinity }, // hasta el próximo golpe
  overcharge: { mods: { freePulse: 1 }, dur: 8 },
  slow: { mods: { time: 0.5 }, dur: 7 },
  double: { mods: { score: 2 }, dur: 15 }, // ×2 puntos (como en la V1)
  planet: { mods: { pshield: 1 }, dur: Infinity }, // escudo planetario: hasta el próximo impacto
};

export const VARIANTS = 4;
// Primera tirada: peligros, power-ups o "recolectable" (que luego decide categoría y diseño)
const COLLECT = { collect: true, weight: COLLECTIBLE_WEIGHT };
const GROUPS = Object.entries(HAZARD_GROUPS).map(([group, g]) => ({ ...g, group }));
const FIRST = [COLLECT, ...GROUPS, ...Object.values(TYPES).filter((t) => !t.cat && !t.group)];
const lastRare = {}; // categoría → G.t de la última aparición (enfriamiento)
const lastDesign = {}; // categoría o grupo → último diseño (evita repetir seguido)
const seen = new Set(); // categorías que ya salieron en esta partida (debut)

function reset(d) {
  d.type = null;
  d.x = d.y = d.vx = d.vy = d.r = d.rot = d.vr = 0;
  d.mass = 1;
  d.state = '';
  d.pushT = d.chain = d.dist = d.at = d.sx = d.sy = d.fuse = d.variant = d.seed = 0;
  d.dmg = d.bornT = 0;
  d.ramAt = d.joltT = d.shoveAt = d.hitAt = -9;
  d.tutId = d.torn = 0;
  d.caught = 0; // atrapado por una habilidad hasta este momento (G.t): ni daña ni se activa
  d.gift = false;
  d.crit = d.tickT = d.joltK = d.iceT = d.mudT = d.radT = d.pelHits = 0;
  d.shattered = d.exploded = false;
  d.ballistic = d.held = d.noScore = d.dead = d.frozen = false;
  d.traj = '';
  d.spit = 0; // trozo escupido por La Maraña: 1 hacia el planeta · 2 devuelto (tangle.js)
  return d;
}

const pool = createPool(() => reset({}), reset, 60);

const TJ = B.waves.traj;
// Trayectoria de un meteoro según la oleada: la parte de directos crece con la oleada
export function directShare(n) {
  if (n < TJ.meteorFrom) return TJ.early;
  return Math.min(TJ.directMax, TJ.direct0 + Math.max(0, n - TJ.meteorFrom) * TJ.directGrow);
}
export function meteorTraj(n) {
  if (Math.random() < directShare(n)) return 'direct';
  return Math.random() < TJ.grazeShare ? 'graze' : 'cross';
}

// Ajuste por dispositivo de la velocidad de entrada (config/balance.js → touch / desk):
// más lento con el dedo y nunca tan rápido como para llegar al planeta antes de `reach` s
function fitSpeed(G, d, type) {
  const fam = familyOf(type);
  let v = Math.hypot(d.vx, d.vy);
  if (G.touch) v *= (B.touch.speed[fam] ?? 1) * (d.cls === 'large' ? B.touch.big : 1);
  const reach = (G.touch ? B.touch.reach : B.desk.reach)[fam === 'meteor' ? 'meteor' : 'other'];
  const dist = Math.max(0.1, G.viewR + 0.06 - (G.planetR ?? B.geo.planetR));
  setSpeed(d, Math.min(v, dist / reach));
}

// force: ignora el tope de piezas (fragmentos de un casco: nacen de una pieza que se va)
export function spawn(G, type, inRing = false, force = false) {
  if (!force && G.debris.length >= G.limits.debris) return null;
  const d = pool.acquire();
  const tj = G.spawnTraj; // trayectoria pedida por el plan de la oleada (waves.js)
  G.spawnTraj = null;
  d.type = type;
  d.r = type.r * Math.min(G.ES, type.esMax ?? G.ES);
  d.mass = type.mass;
  d.variant = (Math.random() * (type.designs ?? VARIANTS)) | 0;
  d.seed = Math.random();
  d.rot = rand(0, TAU);
  const spin = type.anim?.spin;
  d.vr = (spin ? rand(spin[0], spin[1]) : rand(0.4, 1.2) / type.mass) * (Math.random() < 0.5 ? -1 : 1);
  // Las mejoras van derechas (no giran como la chatarra): se leen al instante
  if (type.pu) d.rot = d.vr = 0;
  d.fuse = type.fuse ? B.unstable.fuse : 0;

  const a = rand(0, TAU);
  const ca = Math.cos(a);
  const sa = Math.sin(a);

  if (inRing) {
    const r = rand((G.ringIn ?? B.geo.ringIn) * 1.15, B.geo.ringOut * 0.95);
    const v = B.orbit.speed * Math.sqrt(B.geo.ringIn / r);
    d.x = ca * r;
    d.y = sa * r;
    d.vx = -sa * v;
    d.vy = ca * v;
    d.state = 'orbit';
  } else {
    const R = G.viewR + 0.06;
    d.x = ca * R;
    d.y = sa * R;
    d.state = 'incoming';
    const traj = tj ?? (type.ballistic ? meteorTraj(G.wave?.n ?? 1) : type.id === 'hulk' && (G.wave?.n ?? 1) >= TJ.hulkFrom && Math.random() < TJ.hulkCalm ? 'direct' : '');
    if (type.ballistic || traj === 'direct') {
      // Trayectoria recta: directa al planeta (hay que desviarla), rasante o cruzada (pasa
      // de largo si nadie la toca). El desvío es el punto al que apunta, de lado al planeta
      const [lo, hi] = TJ.off[type.ballistic ? traj || 'direct' : 'direct'];
      const off = rand(lo, hi) * (Math.random() < 0.5 ? -1 : 1);
      d.traj = traj || 'direct';
      const dx = -sa * off - d.x;
      const dy = ca * off - d.y;
      const L = Math.hypot(dx, dy);
      const v = B.spawn.meteorSpeed * (type.speed ?? 1);
      d.vx = (dx / L) * v;
      d.vy = (dy / L) * v;
      d.ballistic = true; // un casco directo también va en línea recta hasta que lo empujan
    } else {
      const v = B.spawn.speed + rand(-1, 1) * B.spawn.speedJitter;
      const tv = B.spawn.tangential * rand(0.6, 1.2);
      d.vx = -ca * v - sa * tv;
      d.vy = -sa * v + ca * tv;
    }
  }
  // velocidad de entrada controlada por familia y nivel (config/speeds.js); la dirección
  // (hacia el planeta con algo de giro) se conserva
  // (PC: sube muy poco a poco con la oleada; táctil: no sube · balance.js → waves.pace)
  if (!inRing) setSpeed(d, entrySpeed(d, type, G.wave?.n ?? 1, G.touch ? B.waves.pace.touch : B.waves.pace.desk));
  initHazard(G, d, inRing);
  if (!inRing) fitSpeed(G, d, type);
  emit('born', d);
  G.debris.push(d);
  return d;
}

// Cuántas piezas de cada categoría hay ahora mismo en juego (para los topes).
function countByCat(G) {
  const c = {};
  for (const d of G.debris) if (!d.dead && d.type.cat && d.state !== 'expelled') c[d.type.cat] = (c[d.type.cat] ?? 0) + 1;
  return c;
}

// Elige categoría respetando oleada mínima, tope en pantalla y enfriamiento; luego el diseño.
function pickCollectible(G) {
  const n = G.wave.n;
  // Señal del día (semilla): la categoría depende SOLO de la oleada. Los topes por piezas
  // vivas y el enfriamiento por tiempo dependen de cómo juega cada uno, y con ellos la
  // partida dejaba de ser la misma para todos
  const fixed = !!G.modeCfg?.seed;
  const counts = fixed ? null : countByCat(G);
  const cats = Object.entries(CATEGORIES).filter(([id, c]) =>
    n >= c.minWave && (fixed || ((counts[id] ?? 0) < c.cap && G.t - (lastRare[id] ?? -1e9) >= c.cooldown)));
  // Debut: una categoría recién desbloqueada se adelanta para que se vea pronto
  const debut = cats.find(([id, c]) => c.debut && !seen.has(id));
  const [cat] = debut && Math.random() < DEBUT_CHANCE ? debut : pickWeighted(cats, ([, c]) => shareAt(c, n));
  seen.add(cat);
  if (CATEGORIES[cat].cooldown) lastRare[cat] = G.t;
  return pickVaried(cat, BY_CAT[cat]);
}

// Diseño por peso w, sin repetir el último de ese grupo/categoría
function pickVaried(key, list) {
  let t = pickWeighted(list, (d) => d.w);
  if (t === lastDesign[key] && list.length > 1) t = pickWeighted(list, (d) => (d === t ? 0 : d.w));
  lastDesign[key] = t;
  return t;
}

// heavy = false: sin cascos ni núcleos (salen contados, en el plan de cada oleada: waves.js)
export function pickType(G, surge = false, heavy = true) {
  const n = G.wave.n;
  const hz = G.modeCfg.hazardMul * (surge ? 1.3 : 1);
  const first = pickWeighted(FIRST, (t) => ((t.minWave ?? 1) > n || (t.heavy && !heavy) ? 0 : t.weight * (t.hazard || t.heavy ? hz : 1)));
  if (first.collect) return pickCollectible(G);
  if (first.group) return pickVaried(first.group, BY_GROUP[first.group]);
  return first;
}

// Pieza de una familia concreta (para el plan de cada oleada, waves.js):
// collect · meteor · toxic · hulk · unstable · pu
const PUS = Object.values(TYPES).filter((t) => t.pu);
export function pickOf(G, fam) {
  if (fam === 'collect') return pickCollectible(G);
  if (fam === 'meteor' || fam === 'toxic') return pickVaried(fam, BY_GROUP[fam]);
  if (fam === 'pu') return pickWeighted(PUS, (t) => ((t.minWave ?? 1) > G.wave.n ? 0 : t.weight)) ?? PUS[0];
  return TYPES[fam];
}

// GRUPO de piezas recogibles que llegan juntas (modo Reacción en cadena): la primera entra
// como cualquier pieza y las demás vuelan pegadas a ella en formación de punta de flecha,
// con su MISMA velocidad, así llegan al anillo como un racimo contra el que lanzar otra.
// Separación según el tamaño de cada par: nunca nacen solapadas (no se empujan al aparecer).
const CLUSTER = [[0, 0], [-1, 0.62], [-1, -0.62], [-2, 1.24], [-2, 0], [-2, -1.24], [-3, 0.62], [-3, -0.62]];
export function spawnCluster(G, n) {
  const first = spawn(G, pickOf(G, 'collect'));
  if (!first) return null;
  const sp = Math.hypot(first.vx, first.vy) || 1;
  const ux = first.vx / sp;
  const uy = first.vy / sp;
  for (let i = 1; i < n && G.debris.length < G.limits.debris; i++) {
    const d = spawn(G, pickOf(G, 'collect'));
    if (!d) break;
    const [f, l] = CLUSTER[i % CLUSTER.length];
    const gap = (first.r + d.r) * 1.35;
    d.x = first.x + (ux * f - uy * l) * gap;
    d.y = first.y + (uy * f + ux * l) * gap;
    d.vx = first.vx;
    d.vy = first.vy;
    d.traj = first.traj;
    d.ballistic = first.ballistic;
  }
  return first;
}

export function resetRarity() {
  for (const k in lastRare) delete lastRare[k];
  for (const k in lastDesign) delete lastDesign[k];
  seen.clear();
}

export function sweep(G) {
  const arr = G.debris;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (!arr[i].dead) continue;
    pool.release(arr[i]);
    swapRemove(arr, i);
  }
}

export function clearAll(G) {
  for (const d of G.debris) pool.release(d);
  G.debris.length = 0;
}
