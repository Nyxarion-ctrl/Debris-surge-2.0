// Reglas de puntaje, combo, carambolas, daño y fin de partida.
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { mod, hasMod, dropMod, addMod } from './modifiers.js';
import { POWERUPS } from './entities.js';

const C = B.combo;

function setMult(G, mult) {
  if (mult === G.combo.mult) return;
  G.combo.mult = mult;
  emit('comboMult', mult);
}

function bump(G, k) {
  const c = G.combo;
  c.n += k;
  c.t = C.window;
  if (c.n > c.max) c.max = c.n;
  setMult(G, Math.min(C.multMax, 1 + Math.floor(c.n / C.step) * C.multStep));
  emit('combo', c.n);
}

function award(G, base) {
  const pts = Math.round(base * G.combo.mult * mod(G, 'score'));
  G.score += pts;
  return pts;
}

export function newChain(G) {
  const id = ++G.chainSeq;
  G.chains.set(id, { n: 0, t: 3 });
  return id;
}

export function onAbsorb(G, d) {
  if (G.phase !== 'playing') return;
  bump(G, 1);
  G.stats.absorbed++;
  const pts = award(G, d.type.pts);
  const pu = d.type.pu;
  if (pu) {
    addMod(G, `pu:${pu}`, POWERUPS[pu].mods, POWERUPS[pu].dur);
    emit('powerup', { id: pu, x: d.x, y: d.y, color: d.type.color });
  }
  emit('absorb', { x: d.x, y: d.y, pts, color: d.type.color, combo: G.combo.n });
}

export function onExpel(G, d) {
  if (G.phase !== 'playing' || d.noScore) return;
  bump(G, C.expelGain);
  G.stats.expelled++;
  const ch = G.chains.get(d.chain);
  const n = ch ? ++ch.n : 1;
  if (ch) ch.t = 3;
  const pts = award(G, d.type.pts * B.score.expelMul * (1 + B.score.chainBonus * (n - 1)));
  if (n >= 2) {
    G.stats.caroms++;
    emit('carom', { x: d.x, y: d.y, n });
  }
  emit('expel', { x: d.x, y: d.y, vx: d.vx, vy: d.vy, pts, color: d.type.color });
}

export function onClean(G) {
  const pts = award(G, B.score.cleanBonus * G.wave.n);
  emit('clean', { pts });
}

export function endRun(G) {
  if (G.phase !== 'playing') return;
  G.phase = 'over';
  emit('gameover');
}

// planet = impacto en el planeta: ignora la invulnerabilidad del satélite.
export function damage(G, x, y, planet = false) {
  if (G.phase !== 'playing') return false;
  const s = G.sat;
  if (!planet && (s.invuln > 0 || hasMod(G, 'invuln'))) return false;
  if (hasMod(G, 'shield')) {
    dropMod(G, 'shield');
    s.invuln = 0.6;
    emit('shieldBreak', { x: s.x, y: s.y });
    return true;
  }
  s.invuln = B.sat.invuln;
  G.combo.n = 0;
  G.combo.t = 0;
  setMult(G, 1);
  emit('comboEnd');
  if (G.modeCfg.time) G.timeLeft = Math.max(0, G.timeLeft - G.modeCfg.hitPenalty);
  else G.lives--;
  emit('hit', { x, y, planet });
  if (!G.modeCfg.time && G.lives <= 0) endRun(G);
  return true;
}

export function tickScoring(G, dt) {
  const c = G.combo;
  if (c.n > 0 && (c.t -= dt) <= 0) {
    c.n = 0;
    setMult(G, 1);
    emit('comboEnd');
  }
  for (const [id, ch] of G.chains) if ((ch.t -= dt) <= 0) G.chains.delete(id);
  if (G.modeCfg.time && (G.timeLeft -= dt) <= 0) {
    G.timeLeft = 0;
    endRun(G);
  }
}
