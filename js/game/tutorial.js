// TUTORIAL INTERACTIVO — se aprende jugando, un paso cada vez.
//
// Partida especial (modo 'tutorial'): sin oleadas, sin perder vidas y nada cuenta para
// logros ni misiones. Cada paso prepara su escena, explica UNA idea y se completa cuando el
// jugador lo consigue. Después, la tarjeta SE QUEDA (marcada como completada) hasta que el
// jugador pulsa «Continuar»: cada cual avanza a su ritmo.
//
// Dos estados separados (así volver a leer nunca reinicia nada):
//   ETAPA  (A = paso activo, stage[i].done) — lo que el juego está pidiendo y su progreso
//   TARJETA (V = paso que se está leyendo)  — puede ser un paso anterior (repaso) sin tocar
//          la escena ni los contadores de la etapa activa
//
// Contabilidad exacta: cada pieza que coloca un paso lleva su etiqueta (d.tutId). Solo esas
// cuentan: nada generado por otros sistemas, duplicado o ajeno a la etapa altera el progreso.
//
//   1 moverse · 2 absorber (2 piezas) · 3 pulso (5 piezas) · 4 proteger el planeta (meteoro)
//   5 saturación · 6 tóxico · 7 habilidad
//
// PRÁCTICA (aparte, desde el Manual): La Maraña de verdad, con sus ataques, sin perder vidas. No va
// en el tutorial: sale en la oleada 10 y allí la presentan coach.js y los avisos de cada ataque.
//
// Solo cuenta lo que hace el JUGADOR: si el meteoro cae o el peligro te toca, el paso no se
// da por logrado: sale «Inténtalo otra vez» con el motivo y la escena se repite. La cadena,
// el casco, el núcleo y las mejoras los presenta coach.js la primera vez que salen en partida.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { spawn, pickOf } from './entities.js';
import { setSpecial } from './hazardfx.js';
import { launch } from './orbital.js';
import { prepTangle, startTangle, tickTangle, tangleLeft, clearTangle } from './tangle.js';

const GEO = B.geo;
const SKIP_AFTER = 25; // s hasta ofrecer «Saltar paso» si un paso se resiste
const ENTER = 450; // ms de la animación de entrada de la tarjeta
const LEAVE = 380; // ms de la animación de salida
// Tiempo mínimo de lectura (2,6–5 s). La tarjeta no se va hasta que además el jugador actúa
const readTime = (str) => Math.min(5, Math.max(2.6, 1.2 + str.length * 0.04));
const ACT = 0.1; // recorrido de la nave (unidades del mundo) que cuenta como «ya está jugando»
const REDO = 1.5; // s entre el fallo y la escena nueva (da tiempo a ver qué pasó)
const SAT_CLEAR = 6; // piezas que el jugador tiene que quitar en el paso de saturación
const T = { G: null, A: -1, V: -1, stage: [], c: {}, el: null, cb: null, time: 0, run: 0, peak: false, spawnT: 0, note: '', redo: 0, push: 0, wait: 0, dist: 0, pulses: 0, offered: false, busy: false, card: { vis: false, auto: false, t: 0, dur: 5 }, chip: null };

// ─── utilidades de escena ─────────────────────────────────────────────────────────
function ringAt(d, a, r) {
  const v = B.orbit.speed * Math.sqrt(GEO.ringIn / r);
  d.x = Math.cos(a) * r;
  d.y = Math.sin(a) * r;
  d.vx = -Math.sin(a) * v;
  d.vy = Math.cos(a) * v;
  d.state = 'orbit';
  return d;
}
const tag = () => T.run * 100 + T.A + 1; // etiqueta de la etapa activa en esta partida
const shipAngle = () => Math.atan2(T.G.sat.y, T.G.sat.x);
const RIN = () => T.G.ringIn ?? GEO.ringIn; // borde interior del anillo (se aparta del planeta)
const rand = (a, b) => a + Math.random() * (b - a);
function put(type, a, r) {
  const d = spawn(T.G, type, true, true);
  if (!d) return null;
  d.tutId = tag();
  return ringAt(d, a, r);
}
const putCol = (a, r) => put(pickOf(T.G, 'collect'), a, r);
// ángulo a un lado de la nave (fuera del alcance de su campo: que haya que ir a por ellas)
const away = (min, max) => shipAngle() + (Math.random() < 0.5 ? -1 : 1) * rand(min, max);
const collectibles = (n, spread = 0.6, a0 = shipAngle()) => {
  for (let i = 0; i < n; i++) putCol(a0 + rand(-spread, spread), rand(RIN() * 1.3, GEO.ringOut * 0.9));
};
const mine = (d) => d && d.tutId === tag();
const alive = (pred) => T.G.debris.filter((d) => !d.dead && d.state !== 'absorbing' && d.state !== 'expelled' && mine(d) && pred(d));
const isCol = (d) => !!d.type.cat;
const nearest = (list) => {
  const s = T.G.sat;
  let best = null;
  let bd = 1e9;
  for (const d of list) {
    const k = Math.hypot(d.x - s.x, d.y - s.y);
    if (k < bd) {
      bd = k;
      best = d;
    }
  }
  return best;
};
const mark = (d) => (d ? { x: d.x, y: d.y, r: d.r } : null);

// ─── pasos ────────────────────────────────────────────────────────────────────────
// setup: escena · need: meta · cur: progreso · tick: mantiene la escena · target: qué
// señalar en el mundo · hud: qué resaltar del HUD · goal: texto de progreso propio
const BASE = [
  {
    id: 'move',
    setup() { T.d0 = T.G.stats.dist; },
    need: 1,
    cur: () => Math.min(1, (T.G.stats.dist - T.d0) / 0.9),
    pct: true,
  },
  {
    // exactamente 2 piezas; si una se pierde sin absorber (cae al planeta, sale), se repone
    id: 'absorb',
    setup() { collectibles(2, 0.15, away(0.9, 1.3)); },
    need: 2,
    cur: () => T.c.absorb,
    hold: () => !acted(), // el campo espera a que el jugador se mueva
    tick() {
      const missing = 2 - T.c.absorb - alive(isCol).length;
      if (missing > 0) collectibles(missing, 0.15, away(0.9, 1.3));
    },
    target: () => mark(nearest(alive(isCol))),
  },
  {
    // 5 piezas que hay que expulsar con el pulso. El campo no recoge en este paso: antes se
    // las tragaba al acercarse y el jugador no entendía por qué no avanzaba
    id: 'pulse',
    setup() { collectibles(5, 0.3, away(0.8, 1.1)); },
    need: 5,
    cur: () => T.c.expel,
    hold: () => true,
    tick() {
      const missing = 5 - T.c.expel - alive(isCol).length;
      if (missing > 0) collectibles(missing, 0.3, away(0.8, 1.1));
    },
    target: () => mark(nearest(alive(isCol))),
    hud: 'pulse',
  },
  {
    // un meteoro derecho al planeta, por el lado de la nave: hay que desviarlo con el pulso
    id: 'planet',
    setup() { T.wait = T.note ? 0.3 : 2.2; },
    need: 1,
    cur: () => T.c.ok,
    danger: true,
    tick(dt) {
      const m = alive(isHaz)[0];
      if (!m) {
        T.push = 0;
        if ((T.wait -= dt) <= 0) {
          meteor();
          T.wait = 1;
        }
        return;
      }
      // empujado por el pulso y alejándose (o ya sin rumbo al planeta): está desviado
      if (m.hitBy === 'pulse') {
        T.push += dt;
        if (T.push > 3 || (T.push > 0.5 && m.x * m.vx + m.y * m.vy > 0)) T.c.ok = 1;
      }
    },
    target: () => mark(alive(isHaz)[0]),
    hud: 'pulse',
  },
  {
    id: 'sat',
    setup() { T.peak = false; T.spawnT = 0; },
    need: 1,
    cur: () => (T.peak && cleared() >= SAT_CLEAR && T.G.saturation < 0.25 ? 1 : 0),
    hold: () => !acted(),
    // llena el anillo hasta ~50 % por el lado opuesto a la nave; mientras el jugador no haya
    // quitado SAT_CLEAR piezas se repone lo que cae solo al planeta
    tick(dt) {
      if (T.G.saturation >= 0.5) T.peak = true;
      if ((!T.peak || (cleared() < SAT_CLEAR && T.G.saturation < 0.45)) && (T.spawnT -= dt) <= 0) {
        T.spawnT = 0.12;
        collectibles(1, 1.2, shipAngle() + Math.PI);
      }
    },
    goal: () => `${Math.round(T.G.saturation * 100)}% → 25%`,
    hud: 'meter',
  },
  {
    // un tóxico en el anillo: expulsarlo sin tocarlo
    id: 'hazard',
    setup() { put(pickOf(T.G, 'toxic'), away(0.7, 0.9), GEO.ringOut * 0.85); },
    need: 1,
    cur: () => T.c.ok,
    danger: true,
    tick() { if (!T.c.ok && !alive(isHaz).length) STEPS[T.A].setup(); },
    target: () => mark(alive(isHaz)[0]),
    hud: 'pulse',
  },
  {
    id: 'ability',
    setup() {
      T.G.sat.surge = 1;
      emit('surgeReady');
      collectibles(6, Math.PI);
    },
    need: 1,
    cur: () => T.c.ability,
    tick() { if (!T.c.ability && T.G.sat.surge < 1 && !T.G.ability) T.G.sat.surge = 1; },
    hud: 'ability',
  },
];
const PRACTICE = [
  {
    id: 'tangle',
    setup() {
      prepTangle(T.G, 1);
      collectibles(6, 1.2);
      T.c.wait = 1.2; // un instante para situarse
    },
    need: 1,
    cur: () => T.c.ok,
    tick(dt) {
      if (T.c.ok || (T.c.wait -= dt) > 0) return;
      if (!T.G.tangle) startTangle(T.G, 1);
      // si llega a la Tierra no pasa nada: vuelve a empezar
      else if (tickTangle(T.G, dt, () => T.G.debris.filter((d) => !d.dead && d.state === 'orbit' && isCol(d)).length) === 'fall') T.c.wait = 2;
    },
    goal: () => (T.G.tangle ? t('tut.tangle.g', { n: tangleLeft(T.G) }) : '…'),
    long: true, // un combate: sin «Saltar paso»
  },
];
let STEPS = BASE;
let course = 'base'; // 'base' | 'tangle'
export const setCourse = (c) => { course = c; };
const isHaz = (d) => !!d.type.hazard;
const cleared = () => T.c.absorb + T.c.expel;
// el jugador ya hizo algo en este paso: movió la nave o lanzó un pulso
const acted = () => T.c.pulse > 0 || T.G.stats.dist - T.dist > ACT;
// Meteoro normal (sin efecto especial) que llega por el lado de la nave, derecho al planeta
function meteor() {
  T.G.spawnTraj = 'direct';
  const m = spawn(T.G, pickOf(T.G, 'meteor'), false, true);
  if (!m) return;
  m.tutId = tag();
  setSpecial(m, null);
  const k = shipAngle() + rand(-0.4, 0.4) - Math.atan2(m.y, m.x);
  const c = Math.cos(k);
  const n = Math.sin(k);
  [m.x, m.y, m.vx, m.vy] = [m.x * c - m.y * n, m.x * n + m.y * c, m.vx * c - m.vy * n, m.vx * n + m.vy * c];
}

// Fallo en un paso de peligro: se explica el motivo y, tras REDO s, se repite la escena
function fail(why) {
  if (!STEPS[T.A].danger || T.redo > 0 || T.c.ok) return;
  T.redo = REDO;
  T.push = 0;
  T.note = `tut.retry.${why}`;
  T.dist = T.G.stats.dist;
  T.c.pulse = 0;
  T.G.tut.target = null;
  show(T.A, true);
}
function redo() {
  for (const d of T.G.debris) if (mine(d) && !d.dead) d.dead = true;
  STEPS[T.A].setup();
}

// ─── ciclo ────────────────────────────────────────────────────────────────────────
export function initTutorial(G, callbacks) {
  T.G = G;
  T.cb = callbacks;
  // solo cuentan los eventos de piezas de la etapa activa (y en partida de tutorial)
  const live = () => G.mode === 'tutorial' && G.phase === 'playing' && T.A >= 0 && !T.stage[T.A]?.done;
  const of = (k) => (e) => live() && mine(e.d) && T.c[k]++;
  on('absorb', of('absorb'));
  on('expel', of('expel'));
  on('expel', (e) => { if (live() && STEPS[T.A].danger && mine(e.d) && isHaz(e.d) && !T.redo) T.c.ok = 1; });
  on('pulse', () => live() && T.c.pulse++);
  on('hit', (e) => live() && fail(e.planet ? 'planet' : 'ship'));
  on('ability', () => live() && T.c.ability++);
  on('tangleBreak', () => { if (live()) T.c.ok = 1; });
  const el = (T.el = document.querySelector('[data-tut]'));
  if (!el) return;
  const q = (s) => el.querySelector(s);
  q('[data-tut-skip]').addEventListener('click', () => finish(false));
  q('[data-tut-next]').addEventListener('click', onNext);
  q('[data-tut-prev]').addEventListener('click', () => go(T.V - 1));
  q('[data-tut-pass]').addEventListener('click', () => complete());
  // chip del paso (visible cuando la tarjeta informativa se ha ocultado): la vuelve a abrir
  T.chip = document.querySelector('[data-tut-chip]');
  T.chip?.addEventListener('click', () => show(T.A, !T.stage[T.A].done));
  q('[data-tut-play]').addEventListener('click', () => T.cb.play());
  q('[data-tut-menu]').addEventListener('click', () => T.cb.menu());
  q('[data-tut-again]').addEventListener('click', () => T.cb.restart());
}

export function startTutorial() {
  STEPS = course === 'tangle' ? PRACTICE : BASE;
  T.el.querySelector('[data-tut-dots]').innerHTML = STEPS.map(() => '<i></i>').join('');
  T.run++;
  T.A = -1;
  T.V = -1;
  T.stage = STEPS.map(() => ({ done: false }));
  T.G.tut = { target: null, hold: false };
  T.el.classList.remove('is-enter', 'is-leave');
  T.el.hidden = true;
  if (T.chip) T.chip.hidden = true;
  document.body.classList.add('is-tut');
  activate(0);
}

export function stopTutorial() {
  if (!T.el) return;
  T.el.hidden = true;
  if (T.chip) T.chip.hidden = true;
  T.card.vis = false;
  document.body.classList.remove('is-tut');
  focusHud(null);
  T.A = -1;
  clearTangle();
  if (T.G) T.G.tut = null;
}

// Activa la etapa i: retira la escena anterior (lo ya recogido se queda en la carga),
// prepara la nueva y muestra su tarjeta
function activate(i) {
  for (const d of T.G.debris) if (d.tutId && d.tutId !== T.run * 100 + i + 1 && !d.dead && d.state !== 'absorbing') d.dead = true;
  clearTangle();
  T.A = i;
  T.c = { absorb: 0, expel: 0, pulse: 0, ok: 0, ability: 0 };
  T.time = T.redo = T.push = 0;
  T.note = '';
  T.offered = false;
  T.dist = T.G.stats.dist;
  STEPS[i].setup();
  show(i, true); // tarjeta informativa: se queda hasta que el jugador la lee y actúa
}

// Botón principal: en repaso vuelve hacia la etapa activa; en una etapa completada, avanza
function onNext() {
  if (T.busy) return;
  if (T.V < T.A) return go(T.V + 1);
  if (!T.stage[T.A].done) return;
  if (T.A + 1 >= STEPS.length) return finish(true);
  activate(T.A + 1);
}

// Repaso de un paso anterior: la tarjeta se queda hasta volver (sin tocar la etapa activa)
function go(v) {
  if (T.busy || v < 0 || v > T.A) return;
  show(v, v === T.A && !T.stage[T.A].done);
}

// La etapa activa se da por lograda (o se salta): queda registrada y espera «Continuar»
function complete() {
  const st = T.stage[T.A];
  if (st.done) return;
  st.done = true;
  T.note = '';
  T.G.tut.target = null;
  T.G.tut.hold = false;
  clearTangle(); // vencida (ya estalló) o paso saltado
  // el peligro ya desviado termina de salir: que no caiga al planeta con el paso completado
  for (const d of T.G.debris) {
    if (d.dead || !mine(d) || !isHaz(d) || d.state === 'expelled') continue;
    const r = Math.hypot(d.x, d.y) || 1;
    d.vx = (d.x / r) * 0.7;
    d.vy = (d.y / r) * 0.7;
    launch(d, 0, 'pulse');
  }
  emit('tutStep', { i: T.A });
  // tarjeta PERSISTENTE: vuelve a entrar (si estaba oculta) y espera «Continuar»
  if (T.V === T.A && T.card.vis) {
    T.card.auto = false;
    render();
  } else if (T.V === T.A || !T.card.vis) show(T.A, false);
}

function finish(ok) {
  if (STEPS === BASE) T.cb.done(ok);
  if (!ok) return T.cb.menu();
  T.G.tut.target = null;
  focusHud(null);
  show(STEPS.length, false);
}

// ─── tarjeta: entrada, permanencia y salida animadas ──────────────────────────────
// Entrada: aparece desde arriba, algo más pequeña y transparente, y llega a su tamaño y
// posición finales con una transición suave. Salida: se desvanece subiendo y encogiendo un
// poco. Si ya había otra tarjeta, primero sale y luego entra la nueva.
// auto = informativa (se oculta sola cuando el jugador la ha leído y ya está jugando); si no, persistente (espera al jugador).
function show(v, auto) {
  const el = T.el;
  const enter = () => {
    T.V = v;
    render();
    T.card = { vis: true, auto, t: 0, dur: readTime(el.querySelector('[data-tut-text]').textContent) };
    if (T.chip) T.chip.hidden = true;
    el.hidden = false;
    el.classList.remove('is-leave');
    el.classList.add('is-enter');
    void el.offsetWidth; // aplica el estado inicial antes de animar
    el.classList.remove('is-enter');
    T.busy = true;
    setTimeout(() => { T.busy = false; }, ENTER);
  };
  if (!el.hidden && T.card.vis) {
    T.busy = true;
    el.classList.add('is-leave');
    setTimeout(enter, LEAVE);
  } else enter();
}

function hide() {
  const el = T.el;
  if (!T.card.vis) return;
  T.card.vis = false;
  focusHud(null);
  el.classList.add('is-leave');
  setTimeout(() => {
    if (T.card.vis) return; // se volvió a abrir mientras salía
    el.hidden = true;
    el.classList.remove('is-leave');
    if (T.chip && T.A >= 0 && T.A < STEPS.length) {
      T.chip.hidden = false;
      T.chip.classList.remove('is-pop');
      void T.chip.offsetWidth;
      T.chip.classList.add('is-pop');
    }
  }, LEAVE);
}

const touch = () => document.body.classList.contains('is-touch');
function txt(key) {
  const k = touch() ? `${key}.touch` : key;
  const s = t(k);
  return s === k ? t(key) : s;
}

function render() {
  const el = T.el;
  const q = (s) => el.querySelector(s);
  const end = T.V >= STEPS.length;
  const review = !end && T.V < T.A;
  const done = !end && (review || T.stage[T.V].done);
  const note = !end && !review && !done && T.note;
  el.dataset.state = end ? 'end' : review ? 'review' : done ? 'done' : 'step';
  el.classList.toggle('is-retry', !!note);
  q('[data-tut-step]').textContent = end ? '✓' : `${T.V + 1}/${STEPS.length}`;
  q('[data-tut-title]').textContent = end ? t(STEPS === BASE ? 'tut.end.t' : 'tut.won.t') : t(note ? 'tut.retry.t' : `tut.${STEPS[T.V].id}.t`);
  q('[data-tut-text]').textContent = end ? t(STEPS === BASE ? 'tut.end.d' : 'tut.won.d') : txt(note || `tut.${STEPS[T.V].id}.d`);
  q('[data-tut-prev]').hidden = end || T.V === 0;
  q('[data-tut-pass]').hidden = end || review || done || STEPS[T.V].long || T.time <= SKIP_AFTER;
  const next = q('[data-tut-next]');
  next.hidden = end || !(done || review);
  next.textContent = review ? t('tut.back', { n: T.A + 1 }) : T.A + 1 >= STEPS.length ? t('tut.finish') : t('tut.continue');
  q('[data-tut-goal]').textContent = done ? t('tut.ok') : '';
  el.querySelectorAll('[data-tut-dots] i').forEach((d, i) => (d.className = end || T.stage[i]?.done ? 'is-done' : i === T.V ? 'is-now' : ''));
  focusHud(!end && !review && !done ? STEPS[T.V].hud ?? null : null);
}

let hudEl = null;
function focusHud(id) {
  hudEl?.classList.remove('tut-focus');
  hudEl = null;
  if (!id) return;
  const sel = { meter: '[data-hud="meter"]', pulse: touch() ? '.ctrl--pulse' : '.energy', ability: '.ctrl--ability' }[id];
  hudEl = sel ? document.querySelector(sel) : null;
  hudEl?.classList.add('tut-focus');
}

// Una vez por fotograma de juego (en lugar de las oleadas)
export function updateTutorial(G, dt) {
  if (T.A < 0 || T.A >= STEPS.length || !T.el) return;
  const S = STEPS[T.A];
  const st = T.stage[T.A];
  if (st.done) {
    G.tut.target = null;
    G.tut.hold = false;
    return;
  }
  T.time += dt;
  G.tut.hold = !!S.hold?.();
  if (T.redo > 0) {
    if ((T.redo -= dt) <= 0) {
      T.redo = 0;
      redo();
    }
  } else S.tick?.(dt);
  const cur = Math.min(S.need, S.cur());
  G.tut.target = S.target && !T.redo ? S.target() : null;
  if (cur >= S.need) return complete();
  // chip: paso y progreso mientras la tarjeta está oculta
  if (T.chip && !T.chip.hidden) {
    const g = S.goal ? S.goal() : S.pct ? `${Math.round((cur / S.need) * 100)}%` : `${Math.floor(cur)}/${S.need}`;
    const txt2 = `${T.A + 1}/${STEPS.length} · ${g}`;
    const c = T.chip.querySelector('span');
    if (c.textContent !== txt2) c.textContent = txt2;
  }
  // a los 25 s sin lograrlo la tarjeta vuelve y se queda, con «Saltar paso» a la vista
  if (T.time > SKIP_AFTER && !S.long && !T.offered && T.V === T.A && !T.busy) {
    T.offered = true;
    return show(T.A, false);
  }
  if (T.card.vis && T.card.auto && T.V === T.A && (T.card.t += dt) >= T.card.dur && acted()) hide();
  if (T.V !== T.A) return; // repasando otra tarjeta: la etapa sigue, la tarjeta no cambia
  const goal = T.el.querySelector('[data-tut-goal]');
  const g = S.goal ? S.goal() : S.pct ? `${Math.round((cur / S.need) * 100)}%` : `${Math.floor(cur)}/${S.need}`;
  if (goal.textContent !== g) goal.textContent = g;
}
