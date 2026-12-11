// TUTORIAL INTERACTIVO — se aprende jugando, un paso cada vez.
//
// Es una partida especial (modo 'tutorial'): no hay oleadas, no se pierden vidas y nada
// cuenta para logros ni misiones. Cada paso prepara su escena (coloca justo las piezas que
// hacen falta), explica UNA idea en una línea, marca en pantalla qué mirar y avanza solo
// cuando el jugador lo consigue. Si un paso se resiste, a los 20 s aparece «Siguiente».
//
//   1 moverse · 2 absorber · 3 pulso y expulsar · 4 carambola · 5 saturación
//   6 peligros · 7 casco pesado · 8 núcleo inestable · 9 mejoras · 10 habilidad
//
// Reutiliza los sistemas del juego (spawn, eventos, HUD): no duplica física ni reglas.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { spawn, pickOf, TYPES } from './entities.js';

const GEO = B.geo;
const SKIP_AFTER = 20; // s hasta ofrecer «Siguiente» en un paso que se resiste
const T = { G: null, i: -1, k: 0, done: 0, time: 0, c: {}, el: null, cb: null, peak: false, spawnT: 0, list: [] };

// ─── utilidades de escena ─────────────────────────────────────────────────────────
// Coloca una pieza en el anillo, en el ángulo a y radio r, girando con la órbita
function ringAt(d, a, r) {
  const v = B.orbit.speed * Math.sqrt(GEO.ringIn / r);
  d.x = Math.cos(a) * r;
  d.y = Math.sin(a) * r;
  d.vx = -Math.sin(a) * v;
  d.vy = Math.cos(a) * v;
  d.state = 'orbit';
  return d;
}
const shipAngle = () => Math.atan2(T.G.sat.y, T.G.sat.x);
const rand = (a, b) => a + Math.random() * (b - a);
function put(type, a, r) {
  const d = spawn(T.G, type, true, true);
  if (!d) return null;
  T.list.push(d);
  return ringAt(d, a, r);
}
const collectibles = (n, spread = 0.6, a0 = shipAngle()) => {
  for (let i = 0; i < n; i++) put(pickOf(T.G, 'collect'), a0 + rand(-spread, spread), rand(GEO.ringIn * 1.3, GEO.ringOut * 0.9));
};
const alive = (pred) => T.G.debris.filter((d) => !d.dead && d.state !== 'absorbing' && pred(d));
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
const isCol = (d) => !!d.type.cat;
const gone = (h) => h.d.dead || h.d.seed !== h.seed || h.d.state === 'expelled';
const mark = (d) => (d ? { x: d.x, y: d.y, r: d.r } : null);

// ─── pasos ────────────────────────────────────────────────────────────────────────
// setup: prepara la escena · need: cuánto hay que lograr · cur: progreso · tick: mantiene la
// escena (repone piezas) · target: qué señalar en el mundo · hud: qué resaltar del HUD
const STEPS = [
  {
    id: 'move',
    setup() { T.d0 = T.G.stats.dist; },
    need: 1,
    cur: () => Math.min(1, (T.G.stats.dist - T.d0) / 0.9),
    pct: true,
  },
  {
    id: 'absorb',
    setup() { collectibles(4, 0.5); },
    need: 3,
    cur: () => T.c.absorb,
    tick() { if (alive(isCol).length < 2) collectibles(2, 0.5); },
    target: () => mark(nearest(alive(isCol))),
  },
  {
    id: 'pulse',
    setup() { collectibles(3, 0.35); },
    need: 2,
    cur: () => T.c.expel,
    tick() { if (alive(isCol).length < 2) collectibles(2, 0.35); },
    target: () => mark(nearest(alive(isCol))),
    hud: 'energy',
  },
  {
    id: 'carom',
    setup() {
      const a = shipAngle() + 0.15;
      for (let i = 0; i < 5; i++) put(pickOf(T.G, 'collect'), a + (i % 2 ? 0.05 : -0.05) + i * 0.035, GEO.ringIn * 1.25 + i * 0.022);
    },
    need: 1,
    cur: () => T.c.carom,
    tick() { if (alive(isCol).length < 3) collectibles(4, 0.12); },
    target: () => mark(nearest(alive(isCol))),
  },
  {
    id: 'sat',
    setup() { T.peak = false; T.spawnT = 0; },
    need: 1,
    cur: () => (T.peak && T.G.saturation < 0.25 ? 1 : 0),
    // llena el anillo hasta ~55 % (por el lado opuesto a la nave, para que no lo recoja
    // todo su campo) y luego hay que vaciarlo
    tick(dt) {
      if (T.G.saturation >= 0.55) T.peak = true;
      if (!T.peak && (T.spawnT -= dt) <= 0) {
        T.spawnT = 0.16;
        collectibles(1, 1.2, shipAngle() + Math.PI);
      }
    },
    goal: () => `${t('hud.orbit')} ${Math.round(T.G.saturation * 100)}%${T.peak ? ' ↓' : ' ↑'}`,
    hud: 'meter',
  },
  {
    id: 'hazard',
    setup() {
      const m = spawn(T.G, pickOf(T.G, 'meteor'), false, true);
      const x = spawn(T.G, pickOf(T.G, 'toxic'), true, true);
      if (x) ringAt(x, shipAngle() - 0.7, GEO.ringOut * 0.85);
      // (se guarda la semilla: las piezas se reciclan del pool y la referencia sola no basta)
      T.haz = [m, x].filter(Boolean).map((d) => ({ d, seed: d.seed }));
    },
    need: 2,
    cur: () => T.haz.filter(gone).length,
    target: () => mark(nearest(T.haz.filter((h) => !gone(h)).map((h) => h.d))),
  },
  {
    id: 'hulk',
    setup() { T.h = put(TYPES.hulk, shipAngle() - 0.45, GEO.ringIn * 1.6); },
    need: 1,
    cur: () => T.c.hulk,
    tick() { if (!alive((d) => d.type.id === 'hulk').length && !T.c.hulk) T.h = put(TYPES.hulk, shipAngle() + 1.2, GEO.ringIn * 1.6); },
    target: () => mark(alive((d) => d.type.id === 'hulk')[0]),
  },
  {
    id: 'core',
    setup() {
      const d = put(TYPES.unstable, shipAngle() + 0.9, GEO.ringIn * 1.7);
      if (d) d.fuse = 9;
    },
    need: 1,
    cur: () => T.c.boom,
    tick() { if (!alive((d) => d.type.fuse).length && !T.c.boom) put(TYPES.unstable, shipAngle() + 1.4, GEO.ringIn * 1.7); },
    target: () => mark(alive((d) => d.type.fuse)[0]),
  },
  {
    id: 'pu',
    setup() { put(TYPES.pu_field, shipAngle() + 0.5, GEO.ringIn * 1.9); },
    need: 1,
    cur: () => T.c.pu,
    tick() { if (!alive((d) => d.type.pu).length && !T.c.pu) put(TYPES.pu_shield, shipAngle() - 0.6, GEO.ringIn * 1.9); },
    target: () => mark(alive((d) => d.type.pu)[0]),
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
    tick() { if (T.G.sat.surge < 1 && !T.G.ability && !T.c.ability) T.G.sat.surge = 1; },
    hud: 'ability',
  },
];

// ─── ciclo ────────────────────────────────────────────────────────────────────────
export function initTutorial(G, callbacks) {
  T.G = G;
  T.cb = callbacks;
  const tut = (fn) => (e) => G.mode === 'tutorial' && G.phase === 'playing' && fn(e);
  on('absorb', tut(() => T.c.absorb++));
  on('expel', tut(() => T.c.expel++));
  on('carom', tut(() => T.c.carom++));
  on('hulkBreak', tut(() => T.c.hulk++));
  on('explode', tut(() => T.c.boom++));
  on('powerup', tut(() => T.c.pu++));
  on('ability', tut(() => T.c.ability++));
  const el = (T.el = document.querySelector('[data-tut]'));
  if (!el) return;
  el.querySelector('[data-tut-skip]').addEventListener('click', () => finish(false));
  el.querySelector('[data-tut-next]').addEventListener('click', () => advance());
  el.querySelector('[data-tut-play]').addEventListener('click', () => T.cb.play());
  el.querySelector('[data-tut-menu]').addEventListener('click', () => T.cb.menu());
  const dots = el.querySelector('[data-tut-dots]');
  dots.innerHTML = STEPS.map(() => '<i></i>').join('');
}

export function startTutorial() {
  T.i = -1;
  T.k = 0;
  T.list.length = 0;
  T.G.tut = { target: null };
  document.body.classList.add('is-tut');
  T.el.hidden = false;
  T.el.dataset.state = 'step';
  advance();
}

export function stopTutorial() {
  if (!T.el) return;
  T.el.hidden = true;
  document.body.classList.remove('is-tut');
  focusHud(null);
  if (T.G) T.G.tut = null;
}

function advance() {
  T.i++;
  if (T.i >= STEPS.length) return finish(true);
  T.c = { absorb: 0, expel: 0, carom: 0, hulk: 0, boom: 0, pu: 0, ability: 0 };
  T.time = 0;
  T.done = 0;
  // la escena anterior se retira (salvo lo que el jugador ya lleva en su carga)
  for (const d of T.list) if (d.type && !d.dead && d.state !== 'absorbing') d.dead = true;
  T.list.length = 0;
  const S = STEPS[T.i];
  S.setup();
  render(S);
}

function finish(ok) {
  T.cb.done(ok);
  if (!ok) return T.cb.menu();
  T.G.tut.target = null;
  focusHud(null);
  T.el.dataset.state = 'end';
  T.el.querySelector('[data-tut-step]').textContent = '✓';
  T.el.querySelector('[data-tut-title]').textContent = t('tut.end.t');
  T.el.querySelector('[data-tut-text]').textContent = t('tut.end.d');
  T.el.querySelector('[data-tut-goal]').textContent = '';
  T.el.querySelectorAll('[data-tut-dots] i').forEach((d) => (d.className = 'is-done'));
}

const touch = () => document.body.classList.contains('is-touch');
function txt(key) {
  const k = touch() ? `${key}.touch` : key;
  const s = t(k);
  return s === k ? t(key) : s;
}

function render(S) {
  const el = T.el;
  el.dataset.state = 'step';
  el.querySelector('[data-tut-step]').textContent = `${T.i + 1}/${STEPS.length}`;
  el.querySelector('[data-tut-title]').textContent = t(`tut.${S.id}.t`);
  el.querySelector('[data-tut-text]').textContent = txt(`tut.${S.id}.d`);
  el.querySelector('[data-tut-next]').hidden = true;
  el.querySelectorAll('[data-tut-dots] i').forEach((d, i) => (d.className = i < T.i ? 'is-done' : i === T.i ? 'is-now' : ''));
  el.classList.remove('is-ok');
  focusHud(S.hud ?? null);
}

let hudEl = null;
function focusHud(id) {
  hudEl?.classList.remove('tut-focus');
  hudEl = null;
  if (!id) return;
  const sel = { meter: '[data-hud="meter"]', energy: '.energy', ability: '.ctrl--ability' }[id];
  hudEl = sel ? document.querySelector(sel) : null;
  hudEl?.classList.add('tut-focus');
}

// Una vez por fotograma de juego (en lugar de las oleadas)
export function updateTutorial(G, dt) {
  if (T.i < 0 || T.i >= STEPS.length || !T.el || T.el.dataset.state === 'end') return;
  const S = STEPS[T.i];
  T.time += dt;
  if (T.done) {
    // paso logrado: un instante de «¡Bien!» y al siguiente
    if ((T.done -= dt) <= 0) advance();
    return;
  }
  S.tick?.(dt);
  const cur = Math.min(S.need, S.cur());
  const goal = T.el.querySelector('[data-tut-goal]');
  const g = S.goal ? S.goal() : S.pct ? `${Math.round((cur / S.need) * 100)}%` : `${Math.floor(cur)}/${S.need}`;
  if (goal.textContent !== g) goal.textContent = g;
  G.tut.target = S.target ? S.target() : null;
  if (cur >= S.need) {
    T.done = 1.1;
    G.tut.target = null;
    T.el.classList.add('is-ok');
    goal.textContent = t('tut.ok');
    emit('tutStep', { i: T.i });
    return;
  }
  if (T.time > SKIP_AFTER) T.el.querySelector('[data-tut-next]').hidden = false;
}
