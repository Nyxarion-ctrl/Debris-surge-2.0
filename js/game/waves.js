// Oleadas: ESTABLE (goteo) → SURGE (ráfaga con presupuesto) → BARRIDO (limpia para el bonus).
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { spawn, pickType } from './entities.js';
import { onClean } from './scoring.js';

const W = B.waves;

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
      if (spawn(G, pickType(G, true))) w.budget--;
      w.spawnT = interval(G, W.surgeInterval, ramp);
    }
    if (w.budget <= 0) setPhase(G, 'clear');
  } else if (!orbitBusy(G)) {
    onClean(G);
    nextWave(G);
  } else if (w.t <= 0) {
    nextWave(G);
  }
}

function interval(G, base, ramp) {
  const v = Math.max(W.intervalFloor, base / ramp / G.modeCfg.spawnMul);
  return v * (0.7 + Math.random() * 0.6);
}

function setPhase(G, phase) {
  const w = G.wave;
  w.phase = phase;
  if (phase === 'surge') {
    w.budget = Math.round((W.surgeBase + w.n * W.surgeGrow) * G.modeCfg.spawnMul);
    w.spawnT = 0;
  } else if (phase === 'clear') {
    w.t = W.clearTimeout;
  }
  emit('wave', { n: w.n, phase });
}

function nextWave(G) {
  const w = G.wave;
  w.n++;
  w.phase = 'calm';
  w.t = W.calmDur;
  w.spawnT = 1;
  emit('wave', { n: w.n, phase: 'calm' });
}

function orbitBusy(G) {
  for (const d of G.debris) {
    if (!d.dead && !d.type.pu && (d.state === 'orbit' || d.state === 'incoming')) return true;
  }
  return false;
}
