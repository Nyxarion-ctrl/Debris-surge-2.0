// MODO KESSLER — el enemigo es la propia basura.
//
// Sin meteoros, jefes ni oleadas: el anillo empieza casi lleno y no para de llegar chatarra.
// Al 100 % se acaba (orbital.js · cascade, con una sola vida). El récord es el tiempo.
//   · GOTEO: cada vez más seguido, sin tope (config: balance.modes.kessler.kess)
//   · FRAGILIDAD: con el tiempo cada pieza satura más (G.satK): aprieta sin más piezas en pantalla
//   · AVALANCHA: cada pocos segundos entran grupos juntos, con aviso
//   · RESPIRO: vaciar el anillo por debajo de `relief.at` da puntos y unos segundos sin goteo
// Los topes de piezas en pantalla son los de siempre: el anillo está lleno con unas 14 piezas,
// así que pesa menos que una oleada normal avanzada, en PC y en celular.
import { emit } from '../core/events.js';
import { spawn, spawnCluster, pickOf } from './entities.js';
import { popup, ring } from './particles.js';
import { afk } from '../core/state.js';

const K = { t: 0, drop: 0, warned: false, quiet: 0, relief: 0, pu: 0 };

export function startKessler(G) {
  const C = G.modeCfg.kess;
  Object.assign(K, { t: 0, drop: C.drop.first, warned: false, quiet: C.start, relief: C.relief.every, pu: C.pu });
  G.wave.phase = 'surge';
  G.wave.t = Infinity;
  for (let i = 0; i < C.fill; i++) spawn(G, pickOf(G, 'collect'), true, true);
}

// Nivel (cada `level` s): sube el goteo, el tamaño de la avalancha y lo raro de las piezas
export const kessRate = (C, t, touch) => (C.rate + (t / 60) * C.grow) * (touch ? C.touch : 1);

export function tickKesslerMode(G, dt) {
  const C = G.modeCfg.kess;
  const w = G.wave;
  const n = 1 + Math.floor(G.t / C.level);
  if (n > w.n) {
    w.n = n;
    emit('kessLevel', { n });
  }
  G.satK = 1 + (G.t / 60) * C.frail * (G.touch ? C.frailTouch : 1); // la órbita aguanta cada vez menos
  K.relief -= dt;
  K.quiet -= dt;
  // respiro: solo si se vació jugando
  if (K.relief <= 0 && G.saturation < C.relief.at && !afk(G)) {
    K.relief = C.relief.every;
    K.quiet = C.relief.quiet;
    const pts = C.relief.pts * n;
    G.score += pts;
    ring(0, 0, '#34d399', G.planetR, 0.9, 0.6, 0.008);
    popup(G.sat.x, G.sat.y - 0.07, `+${pts.toLocaleString()}`, '#34d399', 18);
    emit('kessRelief', { n, pts });
  }
  // avalancha: aviso 2 s antes; entra aunque haya respiro
  K.drop -= dt;
  if (K.drop < 2 && !K.warned) {
    K.warned = true;
    emit('kessWarn', { n });
  }
  if (K.drop <= 0) {
    K.drop = C.drop.every;
    K.warned = false;
    const k = C.drop.groups + Math.floor(n / C.drop.more);
    for (let i = 0; i < k; i++) spawnCluster(G, G.touch ? C.drop.touch : C.drop.size);
    emit('kessDrop', { n });
  }
  if (K.quiet > 0) return;
  if ((K.pu -= dt) <= 0) {
    K.pu = C.pu;
    spawn(G, pickOf(G, 'pu'));
  }
  if ((K.t -= dt) <= 0) {
    K.t = (0.7 + Math.random() * 0.6) / kessRate(C, G.t, G.touch);
    spawn(G, pickOf(G, 'collect'));
  }
}
