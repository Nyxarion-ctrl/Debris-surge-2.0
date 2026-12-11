// Oleadas: ESTABLE (goteo) → SURGE (el plan de la oleada) → BARRIDO (limpia para el bonus).
//
// Cada oleada tiene un PLAN: una lista con cuántas piezas trae y de qué tipo, que crece
// oleada a oleada (más debris que limpiar y más peligros que sobrevivir). El orden es
// aleatorio pero ordenado:
//   · nunca más de 2 peligros seguidos
//   · los pesados (casco y núcleo) separados entre sí al menos 4 piezas
//   · las mejoras, repartidas por el medio de la oleada
// Cada modo ajusta el plan (config/balance.js → modes.*.plan):
//   normal  equilibrado · caos  más piezas y muchos más peligros, pesados desde el inicio
//   blitz   contrarreloj: muchas piezas y pocos peligros, barridos cortos y +s por limpiar
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { spawn, pickType, pickOf, directShare } from './entities.js';
import { onClean } from './scoring.js';

const W = B.waves;
const P = W.plan;
const HAZ = new Set(['meteor', 'toxic', 'hulk', 'unstable']);
const HEAVY = new Set(['hulk', 'unstable']);
const famOf = (tok) => tok.split(':')[0];
const TJ = W.traj;

const mp = (G) => G.modeCfg.plan ?? {};

export function updateWaves(G, dt) {
  const w = G.wave;
  w.t -= dt;
  w.spawnT -= dt;
  const ramp = 1 + (w.n - 1) * W.ramp;

  if (w.phase === 'calm') {
    if (w.spawnT <= 0) {
      spawn(G, pickType(G));
      w.spawnT = interval(G, W.calmInterval, ramp);
    }
    if (w.t <= 0) setPhase(G, 'surge');
  } else if (w.phase === 'surge') {
    if (w.spawnT <= 0) {
      // cada entrada del plan es «familia» o «familia:trayectoria» (p. ej. meteor:graze)
      const tok = w.plan[w.planI];
      const [fam, traj] = tok ? tok.split(':') : [];
      if (fam) G.spawnTraj = traj ?? null;
      if (fam && spawn(G, pickOf(G, fam))) w.planI++;
      G.spawnTraj = null;
      // los pesados dejan un respiro un poco mayor detrás
      w.spawnT = interval(G, W.surgeInterval, ramp) * (HEAVY.has(fam) ? 1.5 : 1);
    }
    w.budget = w.plan.length - w.planI;
    if (w.budget <= 0) setPhase(G, 'clear');
  } else if (!orbitBusy(G)) {
    onClean(G);
    const bonus = mp(G).cleanTime ?? 0;
    if (bonus && G.modeCfg.time) G.timeLeft += bonus;
    nextWave(G);
  } else if (w.t <= 0) {
    nextWave(G);
  }
}

function interval(G, base, ramp) {
  const v = Math.max(W.intervalFloor, base / ramp / G.modeCfg.spawnMul);
  return v * (0.7 + Math.random() * 0.6);
}

// Plan de la oleada n según el modo
export function buildPlan(n, mode = {}) {
  const total = Math.min(P.max, Math.round((P.base + n * P.grow) * (mode.count ?? 1)));
  const hz = Math.max(0.06, Math.min(mode.hzMax ?? P.hzMax, P.hz0 + n * P.hzGrow + (mode.hz ?? 0)));
  let nHaz = Math.round(total * hz);
  // pesados garantizados según la oleada (y el modo)
  const hulkFrom = mode.hulkFrom ?? 2;
  const coreFrom = mode.coreFrom ?? 5;
  const nHulk = n >= hulkFrom ? 1 + Math.floor((n - hulkFrom) / (mode.heavyEvery ?? 4)) : 0;
  const nCore = n >= coreFrom ? 1 + Math.floor((n - coreFrom) / (mode.heavyEvery ?? 4)) : 0;
  nHaz = Math.max(nHaz, nHulk + nCore + 1);
  const rest = nHaz - nHulk - nCore;
  const nMet = Math.round(rest * 0.56);
  const nTox = rest - nMet;
  const nPu = n >= 2 ? 1 + (n % 3 === 0 ? 1 : 0) : 0;
  const nCol = Math.max(0, total - nHaz - nPu);

  const list = [];
  const add = (f, k) => {
    for (let i = 0; i < k; i++) list.push(f);
  };
  // meteoros: los directos crecen con la oleada; el resto, rasantes y cruzados
  const nDirect = Math.round(nMet * directShare(n));
  const nGraze = Math.round((nMet - nDirect) * TJ.grazeShare);
  // cascos directos al planeta: de vez en cuando, más con las oleadas (máx. la mitad)
  const hFrom = mode.hulkDirectFrom ?? TJ.hulkFrom;
  // cada casco tiene una probabilidad de venir directo que crece con la oleada (25 % en la
  // oleada `hulkFrom`, +3 % por oleada, tope 50 %): de vez en cuando al principio, más tarde
  // uno de cada dos
  const pH = n >= hFrom ? Math.min(TJ.hulkMax, TJ.hulk0 + (n - hFrom) * TJ.hulkGrow) : 0;
  let nHulkDirect = 0;
  for (let i = 0; i < nHulk; i++) if (Math.random() < pH) nHulkDirect++;
  add('collect', nCol);
  add('meteor:direct', nDirect);
  add('meteor:graze', nGraze);
  add('meteor:cross', nMet - nDirect - nGraze);
  add('toxic', nTox);
  add('hulk', nHulk - nHulkDirect);
  add('hulk:direct', nHulkDirect);
  add('unstable', nCore);
  shuffle(list);
  space(list);
  // mejoras repartidas por el medio de la oleada
  for (let i = 0; i < nPu; i++) list.splice(Math.floor(list.length * (0.3 + (0.4 * (i + 1)) / (nPu + 1))), 0, 'pu');
  return list;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
}

// Ordena sin perder lo aleatorio: como mucho 2 peligros seguidos y pesados separados ≥4
function space(a) {
  for (let pass = 0; pass < 3; pass++) {
    let run = 0;
    let lastHeavy = -9;
    for (let i = 0; i < a.length; i++) {
      const haz = HAZ.has(famOf(a[i]));
      const bad = (haz && run >= 2) || (HEAVY.has(famOf(a[i])) && i - lastHeavy < 4);
      if (bad) {
        // intercambia con el siguiente recolectable
        const j = a.indexOf('collect', i + 1);
        if (j > 0) [a[i], a[j]] = [a[j], a[i]];
      }
      run = HAZ.has(famOf(a[i])) ? run + 1 : 0;
      if (HEAVY.has(famOf(a[i]))) lastHeavy = i;
    }
  }
}

function setPhase(G, phase) {
  const w = G.wave;
  w.phase = phase;
  if (phase === 'surge') {
    w.plan = buildPlan(w.n, mp(G));
    w.planI = 0;
    w.budget = w.plan.length;
    w.spawnT = 0;
  } else if (phase === 'clear') {
    w.t = (mp(G).clear ?? W.clearTimeout) + (mp(G).clear ? 0 : Math.min(8, w.n * 0.6));
  }
  emit('wave', { n: w.n, phase });
}

function nextWave(G) {
  const w = G.wave;
  w.n++;
  w.phase = 'calm';
  w.t = W.calmDur;
  w.spawnT = 1;
  w.plan = [];
  w.planI = 0;
  emit('wave', { n: w.n, phase: 'calm' });
}

function orbitBusy(G) {
  for (const d of G.debris) {
    if (!d.dead && !d.type.pu && (d.state === 'orbit' || d.state === 'incoming')) return true;
  }
  return false;
}

// Lo que queda por limpiar en la oleada (por aparecer + en el anillo), para el HUD
export function waveLeft(G) {
  const w = G.wave;
  if (w.phase === 'calm') return 0;
  let n = Math.max(0, (w.plan?.length ?? 0) - (w.planI ?? 0));
  for (const d of G.debris) if (!d.dead && !d.type.pu && (d.state === 'orbit' || d.state === 'incoming')) n++;
  return n;
}
