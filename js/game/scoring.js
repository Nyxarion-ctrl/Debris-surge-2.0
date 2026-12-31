// Reglas de puntaje, combo, carambolas, daño y fin de partida.
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { mod, hasMod } from './modifiers.js';
import { givePower, spendShield } from './power.js';
import { kindOf } from './entities.js';
import { shatterHulk } from './shatter.js';
import { detonate } from './orbital.js';

const C = B.combo;
const SG = B.surge;
const MS = B.milestones;

// Llena el medidor SURGE y avisa al completarlo.
export function addSurge(G, amount) {
  const s = G.sat;
  if (s.surge >= 1) return;
  // Cada unidad carga su habilidad a su ritmo (las más poderosas tardan más)
  s.surge = Math.min(1, s.surge + amount * (G.skin?.charge ?? 1));
  if (s.surge >= 1) emit('surgeReady');
}

function setMult(G, mult) {
  if (mult === G.combo.mult) return;
  G.combo.mult = mult;
  emit('comboMult', mult);
}

function bump(G, k) {
  const c = G.combo;
  const prev = c.n;
  c.n += k;
  // Hitos: x5, x10, x15, x20, x25 y luego cada 25 (nivel máximo)
  const last = MS[MS.length - 1];
  for (let i = 0; i < MS.length; i++) {
    if (prev < MS[i] && c.n >= MS[i]) emit('milestone', { tier: i, n: MS[i] });
  }
  if (c.n > last && Math.floor(c.n / last) > Math.floor(prev / last)) {
    emit('milestone', { tier: MS.length - 1, n: Math.floor(c.n / last) * last });
  }
  if (prev < last && c.n >= last) addSurge(G, 1);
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

// Premio directo (p. ej. partir un casco a embestidas): suma al combo y puntúa
export function bonus(G, base) {
  if (G.phase !== 'playing') return 0;
  bump(G, 1);
  return award(G, base);
}

// cap: tope de piezas que multiplican (habilidades: actúan solas varios segundos y sin tope
// una sola cadena crecía sin fin; con el dedo o el pulso no hay tope)
export function newChain(G, cap = Infinity) {
  const id = ++G.chainSeq;
  G.chains.set(id, { n: 0, t: 3, cap });
  return id;
}

// fromAbility: recogido por una habilidad (no recarga el medidor SURGE, evita bucles)
export function onAbsorb(G, d, fromAbility = false) {
  if (G.phase !== 'playing') return;
  bump(G, 1);
  if (!fromAbility) addSurge(G, SG.absorb);
  G.stats.absorbed++;
  // Reacción en cadena (modo): recoger no puntúa (solo las cadenas); el combo sí sube
  const pts = G.modeCfg.chainOnly ? 0 : award(G, d.type.pts);
  const pu = d.type.pu;
  if (pu) {
    givePower(G, pu);
    emit('powerup', { id: pu, x: d.x, y: d.y, color: d.type.color, d });
  }
  emit('absorb', { x: d.x, y: d.y, r: d.r, kind: kindOf(d.type), id: d.type.id, pts, color: d.type.color, combo: G.combo.n, d });
}

// Devuelve true si la expulsión puntuó (la pieza se destruye en el borde de la órbita).
export function onExpel(G, d) {
  // (d.mine: la sacó el jugador; empujada por un choque cualquiera sigue de largo sin puntos)
  if (G.phase !== 'playing' || d.noScore || !d.mine) return false;
  bump(G, C.expelGain);
  // lo que lanza la propia habilidad no la recarga (misma regla que al recoger): si no, las
  // que actúan solas varios segundos se encadenaban una detrás de otra
  const own = d.hitBy === 'ability';
  if (!own) addSurge(G, SG.expel);
  G.stats.expelled++;
  const ch = G.chains.get(d.chain);
  const n = ch ? ++ch.n : 1;
  if (ch) ch.t = 3;
  const cfg = G.modeCfg;
  // Reacción en cadena (modo): la 1.ª pieza de una cadena no puntúa; desde la 2.ª, la
  // cadena vale más (chainMul). En los demás modos, como siempre.
  const pts = cfg.chainOnly && n < 2 ? 0 : award(G, d.type.pts * B.score.expelMul * (1 + B.score.chainBonus * (Math.min(n, ch?.cap ?? Infinity) - 1)) * (cfg.chainOnly ? cfg.chainMul : 1));
  if (n >= 2) {
    G.stats.caroms++;
    if (!own) addSurge(G, SG.carom * (n - 1));
    emit('carom', { x: d.x, y: d.y, n, d });
    // pulsos devueltos: al llegar a `refundAt` piezas y luego cada `refundEvery` más
    if (cfg.pulses && n >= cfg.refundAt && (n - cfg.refundAt) % cfg.refundEvery === 0) givePulses(G, 1, d.x, d.y);
  }
  emit('expel', { x: d.x, y: d.y, vx: d.vx, vy: d.vy, r: d.r, rot: d.rot, kind: kindOf(d.type), id: d.type.id, cls: d.cls, pts, color: d.type.color, d });
  return true;
}

// Destruido en el sitio: puntúa como una expulsión (sin carambola ni SURGE).
// gone: desintegrado del todo por una habilidad (corte de luz, plasma, singularidad…): no queda
// materia que soltar, así que ni suelta lo suyo un peligro ni estalla un núcleo
export function onDestroy(G, d, gone = false) {
  d.dead = true;
  d.mine = d.lit = true;
  if (gone) d.gone = d.spent = true;
  if (G.phase !== 'playing') return;
  bump(G, 1);
  G.stats.expelled++;
  const pts = G.modeCfg.chainOnly ? 0 : award(G, d.type.pts * B.score.expelMul);
  emit('expel', { x: d.x, y: d.y, vx: d.vx * 0.3, vy: d.vy * 0.3, r: d.r, rot: d.rot, kind: kindOf(d.type), id: d.type.id, cls: d.cls, pts, color: d.type.color, d });
  if (d.type.id === 'hulk') shatterHulk(G, d, 'ability');
  else if (d.type.fuse && !gone) detonate(G, d);
}

// Órbita limpia: premio FIJO por oleada (el multiplicador de combo no lo infla)
export function onClean(G) {
  const pts = Math.round(B.score.cleanBonus * G.wave.n * mod(G, 'score'));
  G.score += pts;
  emit('clean', { pts });
  if (G.modeCfg.cleanPulses) givePulses(G, G.modeCfg.cleanPulses);
}

// Pulsos limitados (Reacción en cadena): devolver pulsos, con tope
export function givePulses(G, k, x, y) {
  const cfg = G.modeCfg;
  if (!cfg.pulses || G.phase !== 'playing') return;
  const before = G.pulses;
  G.pulses = Math.min(cfg.pulsesMax ?? Infinity, G.pulses + k);
  if (G.pulses > before) emit('pulsesGain', { n: G.pulses - before, x, y });
}

// final = true: cierre definitivo tras rechazar el rescate (game/revive.js)
export function endRun(G, final = false) {
  if (G.phase !== 'playing' && !(final && G.phase === 'revive')) return;
  // Rescate: sin vidas, antes de que la nave estalle, se ofrece seguir con un anuncio
  if (!final && G.canRevive?.()) {
    G.phase = 'revive';
    emit('reviveOffer');
    return;
  }
  G.phase = 'over';
  emit('gameover');
}

// planet = impacto en el planeta: ignora la invulnerabilidad del satélite.
// src: 'overload' cuando la vida se pierde por saturación (no es un impacto)
export function damage(G, x, y, planet = false, src = '') {
  if (G.phase !== 'playing') return false;
  const s = G.sat;
  if (!planet && (s.invuln > 0 || hasMod(G, 'invuln'))) return false;
  // lecciones de la primera partida: el golpe se ve y se explica, pero no cuesta nada
  if (G.lesson) {
    s.invuln = Math.max(s.invuln, 1);
    emit('hit', { x, y, planet, dmg: 0 });
    return true;
  }
  // Escudo planetario: el planeta aguanta el próximo impacto (no la sobrecarga del anillo)
  if (planet && src !== 'overload' && spendShield(G, 'pshield', 'planetShield', x, y)) return true;
  // PRIMERA PARTIDA de la vida del jugador: el primer meteoro que golpea el planeta no quita
  // vida; la guía (coach.js) explica en ese momento que cada impacto cuesta una
  if (planet && src !== 'overload' && G.firstRun && !G.graceUsed && !G.modeCfg.time) {
    G.graceUsed = true;
    emit('planetGrace', { x, y });
    return true;
  }
  // El escudo de la nave protege a la nave (el planeta tiene su propia mejora)
  if (!planet && spendShield(G, 'shield', 'shieldBreak', s.x, s.y)) {
    s.invuln = Math.max(s.invuln, 0.6);
    return true;
  }
  s.invuln = B.sat.invuln * mod(G, 'armor'); // mejora «Blindaje» (upgrades.js)
  G.combo.n = 0;
  G.combo.t = 0;
  setMult(G, 1);
  emit('comboEnd');
  // tutorial: el golpe se ve y se siente, pero no cuesta vidas
  if (G.modeCfg.tutorial) {
    emit('hit', { x, y, planet, dmg: s.dmg });
    return true;
  }
  if (G.modeCfg.time) G.timeLeft = Math.max(0, G.timeLeft - G.modeCfg.hitPenalty);
  else G.lives--;
  // por qué se pierden las vidas (el informe final lo explica y da un consejo)
  const why = src === 'overload' ? 'overload' : planet ? 'planet' : 'ship';
  G.hits[why] = (G.hits[why] ?? 0) + 1;
  // Daño acumulativo de la nave: cada vida perdida deja una herida visible y audible
  s.dmg = Math.min(3, s.dmg + 1);
  emit('hit', { x, y, planet, dmg: s.dmg });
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
  // Sin combo activo el medidor se descarga despacio (nunca si ya está lleno)
  if (c.n === 0 && G.sat.surge > 0 && G.sat.surge < 1) G.sat.surge = Math.max(0, G.sat.surge - SG.decay * dt);
  // Sin pulsos (Reacción en cadena): la partida acaba cuando ya no queda ninguna cadena en
  // curso (cada cadena sigue viva 3 s tras su última pieza: da tiempo a que termine)
  if (G.modeCfg.pulses && G.pulses <= 0 && G.chains.size === 0) {
    emit('pulsesOut');
    endRun(G);
    return;
  }
  // (con tiempo límite, el reloj se detiene durante la recuperación tras un jefe)
  if (G.modeCfg.time && G.wave.phase !== 'rest' && (G.timeLeft -= dt) <= 0) {
    G.timeLeft = 0;
    endRun(G);
  }
}
