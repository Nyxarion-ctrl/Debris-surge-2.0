// Oleadas. Ciclo de 10 (config/balance.js → waves.boss.every):
//
//   oleadas 1–9 NORMALES · 10 JEFE · RECUPERACIÓN · 11–19 normales · 20 jefe · …
//   (en 10, 30, 50… el jefe es LA MARAÑA, tangle.js; en 20, 40…, amenazas pesadas)
//
// Estados (G.wave.phase, uno solo a la vez; G.wave.boss dice si la oleada es de jefe):
//   calm   PREPARACIÓN: aviso y goteo suave (en la de jefe, solo el aviso, sin piezas)
//   surge  OLEADA: se lanza el PLAN de la oleada, pieza a pieza
//   clear  BARRIDO: ya no sale nada; se espera a que se limpie el anillo
//   rest   RECUPERACIÓN (solo tras un jefe): cuenta atrás sin NINGUNA aparición nueva
//
// Las transiciones solo ocurren aquí (setPhase / nextWave / startRest): el plan se crea
// una vez al entrar en `surge`, el número de oleada solo sube en nextWave y nada de una
// oleada terminada puede seguir saliendo (el plan se vacía al cambiar de fase).
//
// PLAN de una oleada normal: piezas recogibles, mejoras, meteoros y tóxicos, y uno o pocos
// pesados (cascos y núcleos, por turnos: balance.js → waves.heavy), en cantidades fijas que
// crecen con la oleada (con tope). Orden aleatorio pero ordenado:
//   · los peligros, intercalados de forma pareja entre las piezas · las mejoras, por el medio
// PLAN de un jefe: muchos más cascos pesados y núcleos inestables, lanzados por tramos: piezas y peligros, un pesado, más piezas, otro pesado…
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { spawn, spawnCluster, spawnPile, pickType, pickOf, directShare } from './entities.js';
import { onClean } from './scoring.js';
import { hash, withSeed } from '../core/rng.js';
import { afk } from '../core/state.js';
import { prepTangle, startTangle, tickTangle, tangleLeft, tangleTime } from './tangle.js';
import { startKessler, tickKesslerMode } from './kesslerMode.js';

const W = B.waves;
const P = W.plan;
const BOSS = W.boss;
const HEAVY = new Set(['hulk', 'unstable']);
const TJ = W.traj;
const LATE = W.late;
const TN = W.tension;
// Tensión de la oleada n: 0 mientras se estrena todo y después sube siempre, sin tope
export const tension = (n) => Math.max(0, n - TN.from) / TN.per;
const restOf = (n, s, min) => Math.max(Math.min(s, min), s / (1 + TN.rest * tension(n)));

// PRIMERA PARTIDA: sus primeras oleadas llegan con menos piezas, menos peligros, sin pesados y más
// espaciadas; cada una se parece un poco más a las de siempre
const GENTLE = [null, { count: 0.6, haz: 0.45, heavy: false, pace: 1.6 }, { count: 0.7, haz: 0.6, heavy: false, pace: 1.45 }, { count: 0.8, haz: 0.75, heavy: false, pace: 1.3 }, { count: 0.9, haz: 0.9, heavy: false, pace: 1.15 }];
// … y cada una de las 3 primeras empieza con un montón apretado, como el de la guía: que la gran
// cadena se repita jugando. Son piezas de más, sin peligros, y no saturan el anillo
const PILE = [0, 18, 18, 18];
const mp = (G) => (G.firstRun && GENTLE[G.wave.n]) || (G.modeCfg.plan ?? {});
// Señal del día: semilla de cada decisión de la oleada (plan, cada aparición, cada goteo).
// 0 en los demás modos → withSeed no cambia nada.
const seedOf = (G, ...k) => (G.modeCfg.seed ? hash(G.modeCfg.seed, ...k) : 0);
// tamaño del racimo (Reacción en cadena): algo menor en pantallas táctiles (menos piezas a la vez)
const clusterSize = (G) => (G.touch ? mp(G).clusterTouch : 0) || mp(G).cluster;
const every = () => BOSS.every;
// La Maraña: jefes 1.º, 3.º, 5.º… en los modos de supervivencia
const TANGLE_MODES = new Set(['normal', 'daily']);
// número de aparición de La Maraña en esta oleada
const rankNow = (G) => (G.modeCfg.hunt ? G.wave.n * 2 - 1 : Math.round(G.wave.n / every()));
const readyTangle = (G) => withSeed(seedOf(G, G.wave.n, 0x7aa), () => prepTangle(G, rankNow(G)));
export const isTangleWave = (G, n) => G.modeCfg.hunt || isBossWave(n) && TANGLE_MODES.has(G.mode) && Math.round(n / every()) % 2 === 1;
export const isBossWave = (n) => every() > 0 && n > 0 && n % every() === 0;
// Ajustes de jefe/recuperación del modo (La Cacería: menos descanso y una reparación de cada dos)
export const bossOpt = (G, k) => mp(G)[k] ?? BOSS[k];

export function updateWaves(G, dt) {
  const w = G.wave;
  G.bossMark = null;
  if (G.modeCfg.kess) return tickKesslerMode(G, dt);
  w.t -= dt;
  w.spawnT -= dt;
  if (G.firstRun && PILE[w.n] && w.piled !== w.n) {
    w.piled = w.n;
    spawnPile(G, PILE[w.n]);
  }

  if (w.phase === 'rest') {
    // RECUPERACIÓN: reposo total. Ni goteo, ni plan, ni temporizadores de aparición
    // (La Cacería: sigue llegando basura que limpiar antes de la siguiente)
    if (G.modeCfg.hunt && (w.drip -= dt) <= 0) {
      w.drip = G.modeCfg.drip;
      spawn(G, pickOf(G, 'collect'));
    }
    if (w.t <= 0) nextWave(G);
    return;
  }
  const ramp = spawnRamp(G, w.n);
  if (w.phase === 'calm') {
    // el aviso de un jefe es limpio: no gotea ninguna pieza antes de que empiece
    if (!w.boss && w.spawnT <= 0) {
      // goteo de la calma: nunca cascos ni núcleos (solo existen en los jefes)
      w.drip = (w.drip ?? 0) + 1;
      // (Señal del día: el tipo y la geometría con semillas separadas: nunca se arrastran)
      const type = withSeed(seedOf(G, w.n, 0xca1, w.drip, 1), () => pickType(G, false, false));
      withSeed(seedOf(G, w.n, 0xca1, w.drip), () => {
        spawn(G, type);
        w.spawnT = interval(G, W.calmInterval, ramp);
      });
    }
    if (w.t <= 0) setPhase(G, 'surge');
  } else if (w.phase === 'surge') {
    // aforo: con el anillo lleno, la siguiente aparición espera su turno
    const wait = W.crowd.wait / (1 + (G.touch ? W.crowd.push * tension(w.n) : 0));
    if (w.spawnT <= 0 && (w.held ?? 0) < wait && ringLeft(G) >= (G.touch ? W.crowd.touch : W.crowd.n)) {
      // táctil: con munición de sobra, otra pieza común no hace falta (la Señal no se salta nada)
      if (G.touch && w.n > TN.from && w.plan[w.planI] === 'collect' && !G.modeCfg.seed) w.planI++;
      w.held = (w.held ?? 0) + dt;
      return;
    }
    if (w.spawnT <= 0) withSeed(seedOf(G, w.n, w.planI), () => {
      w.held = 0;
      // cada entrada del plan es «familia» o «familia:trayectoria» (p. ej. meteor:graze)
      const tok = w.plan[w.planI];
      const [fam, traj] = tok ? tok.split(':') : [];
      if (fam) G.spawnTraj = traj ?? null;
      // «cluster»: un racimo de piezas que llegan juntas (modo Reacción en cadena)
      const type = fam && fam !== 'cluster' ? withSeed(seedOf(G, w.n, w.planI, 1), () => pickOf(G, fam)) : null;
      if (fam === 'cluster' ? spawnCluster(G, clusterSize(G)) : fam && spawn(G, type)) w.planI++;
      G.spawnTraj = null;
      // los pesados dejan un respiro un poco mayor detrás; un racimo trae varias piezas a la
      // vez, así que deja más hueco (nunca coinciden dos racimos: sin picos de piezas en pantalla)
      w.spawnT = interval(G, W.surgeInterval, ramp) * (HEAVY.has(fam) ? 1.5 : fam === 'cluster' ? mp(G).clusterGap ?? 1 : 1) * (LATE[w.theme]?.pace ?? 1);
    });
    w.budget = w.plan.length - w.planI;
    if (w.budget <= 0) setPhase(G, 'clear');
  } else if (G.tangle || w.tangle) {
    // LA MARAÑA: vencida, premio; si llega al planeta, ya costó una vida y no lo hay
    const end = tickTangle(G, dt, () => ringLeft(G));
    w.t = tangleTime(G);
    if (end === 'down' && !afk(G)) bossDown(G, !orbitBusy(G));
    else if (end) bossEscape(G);
  } else if (w.boss) {
    // JEFE: se vence al no quedar ninguna amenaza (las piezas recogibles no cuentan). Si se
    // acaba el tiempo, o si nadie está jugando, escapa y no da premio
    const left = threatsLeft(G);
    if (!left && !afk(G)) bossDown(G, !orbitBusy(G));
    else if (!left || (w.t <= 0 && (w.last || left > BOSS.last.left || afk(G)))) bossEscape(G);
    else {
      // REMATE: queda muy poco. Se señala la amenaza más cercana y, si se acaba el tiempo, hay
      // una última prórroga (antes el jefe escapaba por una sola pieza rebelde)
      if (left <= BOSS.last.left) G.bossMark = nearestThreat(G);
      if (w.t <= 0) {
        w.last = true;
        w.t = BOSS.last.t;
        emit('bossLast', { n: left, t: BOSS.last.t });
      }
    }
  } else if (!orbitBusy(G)) {
    onClean(G);
    nextWave(G);
  } else {
    const rest = ringLeft(G);
    // remate: queda poco, la espera se acorta
    if (w.n >= W.finish.from && rest <= W.finish.left && w.t > W.finish.t) w.t = W.finish.t;
    if (w.t <= 0) nextWave(G);
  }
}

// Ritmo de aparición: sube poco a poco con la oleada (waves.pace) y luego con la tensión
function spawnRamp(G, n) {
  const p = G.touch ? W.pace.touch : W.pace.desk;
  return (1 + Math.min(p.spawnMax, Math.max(0, n - 1) * p.spawn)) * (1 + TN.pace * tension(n));
}

function interval(G, base, ramp) {
  const v = Math.max(W.intervalFloor, base / ramp / G.modeCfg.spawnMul) * (mp(G).pace ?? 1);
  return v * (0.7 + Math.random() * 0.6);
}

// Trayectorias de los meteoros de un plan: los directos crecen con la oleada
function meteors(n, k) {
  const nDirect = Math.round(k * Math.min(0.85, directShare(n) + TN.direct * tension(n)));
  const nGraze = Math.round((k - nDirect) * TJ.grazeShare);
  return [...rep('meteor:direct', nDirect), ...rep('meteor:graze', nGraze), ...rep('meteor:cross', k - nDirect - nGraze)];
}
const rep = (tok, k) => Array.from({ length: Math.max(0, k) }, () => tok);

// Cantidad de peligros (meteoros + tóxicos) de una oleada normal
export function normalHazards(n, mode = {}) {
  const raw = (P.haz0 + Math.min(n - 1, P.hazKnee - 1) * P.hazGrow + Math.max(0, n - P.hazKnee) * P.hazGrow2) * (mode.haz ?? 1);
  const cap = (mode.hazMax ?? Infinity) * (1 + TN.cap * tension(n)); // solo los modos con tope propio
  return Math.max(1, Math.round(Math.min(cap, raw)));
}

// Carácter de una oleada avanzada: 'meteors' · 'toxic' · 'rush' · null (mezcla de siempre).
// Depende solo del número de oleada (en la Señal del día, igual para todos). Los modos que
// ya fijan su reparto de peligros (anomalías de meteoros o tóxicos) no lo cambian.
export function waveTheme(n, mode = {}) {
  if (n <= LATE.from || isBossWave(n) || mode.meteorShare) return null;
  return LATE.themes[n % LATE.themes.length];
}

// Cascos o núcleos de la oleada normal n (0 si no le toca o el modo no los usa)
export function heavyCount(id, n, mode = {}) {
  const H = W.heavy[id];
  if (mode.heavy === false || n < H.from || n % H.every !== H.at) return 0;
  return 1 + Math.floor((n - H.from) / H.more);
}
// Parte de meteoros: solo ellos hasta `toxicFrom`; los tóxicos entran poco a poco
const meteorShare = (n) => 1 - (1 - P.meteorShare) * Math.min(1, Math.max(0, n - P.toxicFrom + 1) / (P.toxicFull - P.toxicFrom + 1));

// Plan de la oleada normal n según el modo
export function buildPlan(n, mode = {}) {
  const th = LATE[waveTheme(n, mode)] ?? {};
  const total = Math.round(Math.min(P.max, Math.round((P.base + Math.min(n, P.knee) * P.grow + Math.max(0, n - P.knee) * P.grow2) * (mode.count ?? 1))) * (th.count ?? 1));
  const nHulk = heavyCount('hulk', n, mode);
  const nCore = heavyCount('unstable', n, mode);
  // los pesados sustituyen a otros peligros: la oleada cambia de forma, no de tamaño
  const nHaz = Math.max(1, normalHazards(n, mode) - nHulk * W.heavy.hulk.cost - nCore * W.heavy.unstable.cost);
  const nMet = Math.round(nHaz * (mode.meteorShare ?? th.share ?? meteorShare(n)));
  const nTox = nHaz - nMet;
  const nPu = n >= 2 ? 1 + (n % 3 === 0 ? 1 : 0) + Math.floor(nHaz / TN.pu) : 0;
  const nCol = Math.max(Math.min(TN.ammo, total), n > TN.from ? Math.round(nHaz * TN.ammoK) : 0, total - nHaz - nPu - nHulk - nCore);
  // en grupos: las mismas piezas, repartidas en racimos de `cluster` (menos entradas, cada
  // una trae varias piezas juntas)
  const col = mode.cluster ? rep('cluster', Math.max(1, Math.round(nCol / mode.cluster))) : rep('collect', nCol);
  const list = weave([...meteors(n, nMet), ...rep('toxic', nTox)], col);
  // pesados, separados entre sí y nunca al principio ni al final. Los primeros cascos entran
  // siempre al anillo; desde la 12 alguno puede venir directo al planeta (entities.spawn)
  const heavies = [...rep(n < 12 ? 'hulk:ring' : 'hulk', nHulk), ...rep('unstable', nCore)];
  heavies.forEach((h, i) => list.splice(Math.round(list.length * (0.25 + (0.55 * (i + 0.5)) / heavies.length)), 0, h));
  // mejoras repartidas por el medio de la oleada
  for (let i = 0; i < nPu; i++) list.splice(Math.floor(list.length * (0.3 + (0.4 * (i + 1)) / (nPu + 1))), 0, 'pu');
  return list;
}

// Composición del jefe k (1.º, 2.º…): cantidades fijas que crecen por jefe, siempre
export function bossComp(k, mode = {}) {
  const m = mode.bossCount ?? 1;
  const q = (key, mul = 1) => {
    const [b, g, knee] = BOSS.comp[key];
    const v = b + g * (k - 1);
    return Math.round((v <= knee ? v : knee + (key === 'pu' || key === 'collect' ? 0 : (v - knee) / 2)) * mul);
  };
  return { meteor: q('meteor', m), toxic: q('toxic', m), hulk: q('hulk'), unstable: q('unstable'), collect: q('collect'), pu: q('pu') };
}

// Plan del jefe de la oleada n: tramo · pesado · tramo · pesado · … · tramo final
export function buildBossPlan(n, mode = {}) {
  const k = Math.max(1, Math.round(n / every()));
  const c = bossComp(k, mode);
  // pesados alternos (casco, núcleo, casco…); algunos cascos vienen directos al planeta
  const heavies = [];
  const hFrom = mode.hulkDirectFrom ?? TJ.hulkFrom;
  const pH = n >= hFrom ? Math.min(TJ.hulkMax, TJ.hulk0 + (n - hFrom) * TJ.hulkGrow) : 0;
  for (let h = 0, u = 0; h < c.hulk || u < c.unstable;) {
    if (h < c.hulk && (h <= u || u >= c.unstable)) {
      heavies.push(Math.random() < pH ? 'hulk:direct' : 'hulk');
      h++;
    } else {
      heavies.push('unstable');
      u++;
    }
  }
  const haz = [...meteors(n, c.meteor), ...rep('toxic', c.toxic)];
  const col = rep('collect', c.collect);
  shuffle(haz);
  const segs = heavies.length + 1;
  const part = (a, s) => a.slice(Math.round((s * a.length) / segs), Math.round(((s + 1) * a.length) / segs));
  const out = [];
  for (let s = 0; s < segs; s++) {
    const chunk = weave(part(haz, s), part(col, s));
    // la mejora llega en el primer tramo, antes del primer pesado
    if (s === 0) for (let i = 0; i < c.pu; i++) chunk.splice(Math.floor(chunk.length * 0.6), 0, 'pu');
    out.push(...chunk);
    if (s < heavies.length) out.push(heavies[s]);
  }
  return out;
}

// Intercala peligros y piezas de forma PAREJA (orden aleatorio dentro de cada grupo): las
// piezas recogibles quedan repartidas entre los peligros, sin rachas largas de peligros
function weave(haz, col) {
  shuffle(haz);
  shuffle(col);
  const out = [];
  let h = 0;
  let c = 0;
  while (h < haz.length || c < col.length) {
    const takeHaz = c >= col.length || (h < haz.length && (h + 0.5) / haz.length <= (c + 0.5) / col.length);
    out.push(takeHaz ? haz[h++] : col[c++]);
  }
  return out;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
}

function setPhase(G, phase) {
  const w = G.wave;
  w.phase = phase;
  if (phase === 'surge' && w.tangle) {
    w.plan = [];
    w.planI = 0;
    w.budget = 0;
    withSeed(seedOf(G, w.n, 0x7a9), () => startTangle(G, rankNow(G), !!G.modeCfg.hunt));
    emit('wave', { n: w.n, phase, boss: true, tangle: true });
    w.phase = 'clear'; // no hay plan que lanzar: directo a vencerla
    w.t = tangleTime(G);
    return;
  }
  if (phase === 'surge') {
    w.plan = withSeed(seedOf(G, w.n, 0x91a), () => (w.boss ? buildBossPlan(w.n, mp(G)) : buildPlan(w.n, mp(G))));
    w.planI = 0;
    w.budget = w.plan.length;
    w.spawnT = 0;
  } else if (phase === 'clear') {
    w.plan = [];
    w.planI = 0;
    w.t = w.boss ? BOSS.clear : mp(G).clear ?? restOf(w.n, W.clearTimeout + Math.min(8, w.n * 0.6), TN.clearMin);
  }
  emit('wave', { n: w.n, phase, boss: w.boss });
}

// Jefe superado: bonus de órbita limpia (si lo está) y empieza la RECUPERACIÓN
function bossDown(G, clean) {
  const w = G.wave;
  if (w.phase !== 'clear') return; // nunca dos veces
  if (clean) onClean(G);
  w.bosses = (w.bosses ?? 0) + 1;
  w.phase = 'rest';
  w.t = bossOpt(G, 'rest');
  w.restDur = w.t;
  w.plan = [];
  w.planI = 0;
  w.budget = 0;
  w.spawnT = Infinity;
  G.spawnTraj = null;
  emit('bossDown', { n: w.n, k: w.bosses });
  emit('wave', { n: w.n, phase: 'rest', boss: true, tangle: w.tangle });
  w.tangle = false;
}

// El jefe ESCAPA: sin premio. Un respiro corto y sigue la partida; lo que quede en el anillo
// se queda ahí
function bossEscape(G) {
  const w = G.wave;
  if (w.phase !== 'clear') return;
  w.phase = 'rest';
  w.t = BOSS.escapeRest;
  w.again = !!G.modeCfg.hunt;
  w.restDur = w.t;
  w.plan = [];
  w.planI = 0;
  w.budget = 0;
  w.spawnT = Infinity;
  G.spawnTraj = null;
  emit('bossEscape', { n: w.n });
  emit('wave', { n: w.n, phase: 'rest', boss: true, escaped: true, tangle: w.tangle });
  w.tangle = false;
}

// Empieza la partida en los modos con reglas propias (main.js · startRun)
export function startMode(G) {
  if (G.modeCfg.kess) return startKessler(G);
  if (!G.modeCfg.hunt) return;
  const w = G.wave;
  w.boss = w.tangle = true;
  readyTangle(G);
  w.t = G.modeCfg.start;
  for (let i = 0; i < 6; i++) spawn(G, pickOf(G, 'collect'), true, true); // primera munición
  emit('wave', { n: 1, phase: 'calm', boss: true, tangle: true });
}
// La Cacería: piezas que engordarán a la siguiente si no se limpian (HUD)
export const huntFat = (G) => Math.min(W.tangle.hunt.dirt, G.debris.reduce((a, d) => a + (!d.dead && d.type.cat && (d.state === 'orbit' || d.state === 'incoming') ? 1 : 0), 0));

function nextWave(G) {
  const w = G.wave;
  const again = w.again; // La Cacería: la que cayó a la Tierra vuelve a salir
  w.again = false;
  if (!again) w.n++;
  w.last = false;
  w.drip = 0;
  w.boss = isBossWave(w.n) || !!G.modeCfg.hunt;
  w.tangle = isTangleWave(G, w.n);
  if (w.tangle) readyTangle(G);
  w.theme = G.modeCfg.hunt ? null : waveTheme(w.n, mp(G));
  w.phase = 'calm';
  w.t = w.boss ? BOSS.warn : restOf(w.n, W.calmDur, TN.calmMin);
  w.spawnT = 1;
  w.plan = [];
  w.planI = 0;
  emit('wave', { n: w.n, phase: 'calm', boss: w.boss, tangle: w.tangle, theme: w.theme, again });
}

const inRing = (d) => !d.dead && !d.past && !d.type.pu && (d.state === 'orbit' || d.state === 'incoming');
function orbitBusy(G) {
  for (const d of G.debris) if (inRing(d)) return true;
  return false;
}
function ringLeft(G) {
  let n = 0;
  for (const d of G.debris) if (inRing(d)) n++;
  return n;
}

// Amenazas vivas (meteoro, tóxico, casco o núcleo) entrando o en el anillo
const isThreat = (d) => inRing(d) && (d.type.group === 'meteor' || d.type.group === 'toxic' || d.type.heavy);
function threatsLeft(G) {
  let n = 0;
  for (const d of G.debris) if (isThreat(d)) n++;
  return n;
}
function nearestThreat(G) {
  let best = null;
  let bd = Infinity;
  for (const d of G.debris) {
    if (!isThreat(d)) continue;
    const k = Math.hypot(d.x - G.sat.x, d.y - G.sat.y);
    if (k < bd) {
      bd = k;
      best = d;
    }
  }
  return best;
}

// Lo que queda por limpiar en la oleada (por aparecer + en el anillo), para el HUD
export function waveLeft(G) {
  const w = G.wave;
  if (w.phase === 'calm' || w.phase === 'rest') return 0;
  if (G.tangle) return tangleLeft(G);
  if (w.boss && w.phase === 'clear') return threatsLeft(G); // jefe: solo cuentan sus amenazas
  let n = 0;
  const k = mp(G).cluster ? clusterSize(G) : 1; // un racimo trae varias piezas
  for (let i = w.planI ?? 0; i < (w.plan?.length ?? 0); i++) n += w.plan[i] === 'cluster' ? k : 1;
  for (const d of G.debris) if (inRing(d)) n++;
  return n;
}
