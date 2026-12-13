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
//   1 moverse · 2 absorber (2 piezas) · 3 pulso (5 piezas) · 4 carambola (hasta 80 piezas, por
//   tandas) · 5 saturación · 6 peligros · 7 casco pesado · 8 núcleo · 9 mejoras · 10 habilidad
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { spawn, pickOf, TYPES } from './entities.js';

const GEO = B.geo;
const CAROM_N = 80; // piezas que puede traer el paso 4 (carambola), en tandas
const SKIP_AFTER = 25; // s hasta ofrecer «Saltar paso» si un paso se resiste
const ENTER = 450; // ms de la animación de entrada de la tarjeta
const LEAVE = 380; // ms de la animación de salida
// Permanencia de las tarjetas informativas: ~5 s, algo más si el texto es largo (máx. 8 s)
const readTime = (str) => Math.min(8, 5 + Math.max(0, str.length - 110) * 0.03);
const T = { G: null, A: -1, V: -1, stage: [], c: {}, el: null, cb: null, time: 0, run: 0, spawned: 0, peak: false, spawnT: 0, busy: false, card: { vis: false, auto: false, t: 0, dur: 5 }, chip: null };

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
  T.spawned++;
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
const STEPS = [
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
    tick() {
      const missing = 2 - T.c.absorb - alive(isCol).length;
      if (missing > 0) collectibles(missing, 0.15, away(0.9, 1.3));
    },
    target: () => mark(nearest(alive(isCol))),
  },
  {
    // exactamente 5 piezas que hay que expulsar con el pulso
    id: 'pulse',
    setup() { collectibles(5, 0.3, away(0.8, 1.1)); },
    need: 5,
    cur: () => T.c.expel,
    tick() {
      const missing = 5 - T.c.expel - alive(isCol).length;
      if (missing > 0) collectibles(missing, 0.3, away(0.8, 1.1));
    },
    target: () => mark(nearest(alive(isCol))),
    hud: 'energy',
  },
  {
    // hasta 80 piezas en tandas de 5, agrupadas para que choquen entre sí
    id: 'carom',
    setup() { T.spawned = 0; cluster(); },
    need: 2,
    cur: () => T.c.carom,
    tick() { if (alive(isCol).length < 3 && T.spawned < CAROM_N) cluster(); },
    target: () => mark(nearest(alive(isCol))),
    goal: () => `${Math.min(2, T.c.carom)}/2 · ${Math.min(CAROM_N, T.spawned)}/${CAROM_N}`,
  },
  {
    id: 'sat',
    setup() { T.peak = false; T.spawnT = 0; },
    need: 1,
    cur: () => (T.peak && T.G.saturation < 0.25 ? 1 : 0),
    // llena el anillo hasta ~55 % por el lado opuesto a la nave y luego hay que vaciarlo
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
      T.G.spawnTraj = 'direct'; // en el tutorial el meteoro siempre va al planeta
      const m = spawn(T.G, pickOf(T.G, 'meteor'), false, true);
      if (m) m.tutId = tag();
      const x = put(pickOf(T.G, 'toxic'), shipAngle() - 0.7, GEO.ringOut * 0.85);
      T.haz = [m, x].filter(Boolean).map((d) => ({ d, seed: d.seed }));
    },
    need: 2,
    cur: () => T.haz.filter(gone).length,
    target: () => mark(nearest(T.haz.filter((h) => !gone(h)).map((h) => h.d))),
  },
  {
    id: 'hulk',
    setup() { put(TYPES.hulk, shipAngle() - 0.45, RIN() * 1.6); },
    need: 1,
    cur: () => T.c.hulk,
    tick() { if (!T.c.hulk && !alive((d) => d.type.id === 'hulk').length) put(TYPES.hulk, shipAngle() + 1.2, RIN() * 1.6); },
    target: () => mark(alive((d) => d.type.id === 'hulk' || d.type.id === 'hulk_frag')[0]),
  },
  {
    id: 'core',
    setup() {
      const d = put(TYPES.unstable, shipAngle() + 0.9, RIN() * 1.7);
      if (d) d.fuse = 9;
    },
    need: 1,
    cur: () => T.c.boom,
    tick() { if (!T.c.boom && !alive((d) => d.type.fuse).length) put(TYPES.unstable, shipAngle() + 1.4, RIN() * 1.7); },
    target: () => mark(alive((d) => d.type.fuse)[0]),
  },
  {
    id: 'pu',
    setup() { put(TYPES.pu_field, shipAngle() + 0.5, RIN() * 1.9); },
    need: 1,
    cur: () => T.c.pu,
    tick() { if (!T.c.pu && !alive((d) => d.type.pu).length) put(TYPES.pu_shield, shipAngle() - 0.6, RIN() * 1.9); },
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
    tick() { if (!T.c.ability && T.G.sat.surge < 1 && !T.G.ability) T.G.sat.surge = 1; },
    hud: 'ability',
  },
];
const gone = (h) => h.d.dead || h.d.seed !== h.seed || h.d.state === 'expelled';
function cluster() {
  const a = away(0.8, 1.4);
  const r = rand(RIN() * 1.3, GEO.ringOut * 0.75);
  for (let i = 0; i < 5; i++) putCol(a + (i - 2) * 0.05, r + (i % 2 ? 0.018 : -0.018));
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
  on('carom', of('carom'));
  on('hulkBreak', of('hulk'));
  on('explode', of('boom'));
  on('powerup', of('pu'));
  on('ability', () => live() && T.c.ability++);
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
  q('[data-tut-dots]').innerHTML = STEPS.map(() => '<i></i>').join('');
}

export function startTutorial() {
  T.run++;
  T.A = -1;
  T.V = -1;
  T.stage = STEPS.map(() => ({ done: false }));
  T.G.tut = { target: null };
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
  if (T.G) T.G.tut = null;
}

// Activa la etapa i: retira la escena anterior (lo ya recogido se queda en la carga),
// prepara la nueva y muestra su tarjeta
function activate(i) {
  for (const d of T.G.debris) if (d.tutId && d.tutId !== T.run * 100 + i + 1 && !d.dead && d.state !== 'absorbing') d.dead = true;
  T.A = i;
  T.c = { absorb: 0, expel: 0, carom: 0, hulk: 0, boom: 0, pu: 0, ability: 0 };
  T.time = 0;
  STEPS[i].setup();
  show(i, true); // tarjeta informativa: entra, se queda ~5 s y sale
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
  T.G.tut.target = null;
  emit('tutStep', { i: T.A });
  // tarjeta PERSISTENTE: vuelve a entrar (si estaba oculta) y espera «Continuar»
  if (T.V === T.A && T.card.vis) {
    T.card.auto = false;
    render();
  } else if (T.V === T.A || !T.card.vis) show(T.A, false);
}

function finish(ok) {
  T.cb.done(ok);
  if (!ok) return T.cb.menu();
  T.G.tut.target = null;
  focusHud(null);
  show(STEPS.length, false);
}

// ─── tarjeta: entrada, permanencia y salida animadas ──────────────────────────────
// Entrada: aparece desde arriba, algo más pequeña y transparente, y llega a su tamaño y
// posición finales con una transición suave. Salida: se desvanece subiendo y encogiendo un
// poco. Si ya había otra tarjeta, primero sale y luego entra la nueva.
// auto = informativa (se oculta sola tras ~5 s); si no, persistente (espera al jugador).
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
  el.dataset.state = end ? 'end' : review ? 'review' : done ? 'done' : 'step';
  q('[data-tut-step]').textContent = end ? '✓' : `${T.V + 1}/${STEPS.length}`;
  q('[data-tut-title]').textContent = end ? t('tut.end.t') : t(`tut.${STEPS[T.V].id}.t`);
  q('[data-tut-text]').textContent = end ? t('tut.end.d') : txt(`tut.${STEPS[T.V].id}.d`);
  q('[data-tut-prev]').hidden = end || T.V === 0;
  q('[data-tut-pass]').hidden = true;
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
  const sel = { meter: '[data-hud="meter"]', energy: '.energy', ability: '.ctrl--ability' }[id];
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
    return;
  }
  T.time += dt;
  S.tick?.(dt);
  const cur = Math.min(S.need, S.cur());
  G.tut.target = S.target ? S.target() : null;
  if (cur >= S.need) return complete();
  // chip: paso y progreso mientras la tarjeta está oculta
  if (T.chip && !T.chip.hidden) {
    const g = S.goal ? S.goal() : S.pct ? `${Math.round((cur / S.need) * 100)}%` : `${Math.floor(cur)}/${S.need}`;
    const txt2 = `${T.A + 1}/${STEPS.length} · ${g}`;
    const c = T.chip.querySelector('span');
    if (c.textContent !== txt2) c.textContent = txt2;
  }
  if (T.card.vis && T.card.auto && T.V === T.A && (T.card.t += dt) >= T.card.dur) hide();
  if (T.V !== T.A) return; // repasando otra tarjeta: la etapa sigue, la tarjeta no cambia
  const goal = T.el.querySelector('[data-tut-goal]');
  const g = S.goal ? S.goal() : S.pct ? `${Math.round((cur / S.need) * 100)}%` : `${Math.floor(cur)}/${S.need}`;
  if (goal.textContent !== g) goal.textContent = g;
  const pass = T.el.querySelector('[data-tut-pass]');
  if (T.time > SKIP_AFTER && pass.hidden) pass.hidden = false;
}
