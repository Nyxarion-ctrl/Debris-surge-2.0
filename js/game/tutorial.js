// ACADEMIA — jugar bien, lección a lección (se entra desde «Cómo jugar»).
//
// Lo básico (mover, recoger, pulso, proteger) lo enseña la primera partida (firstRun.js). Aquí se
// aprende lo que da puntos y salva partidas, con las REACCIONES EN CADENA como centro:
//   CADENAS   1 aim apuntar · 2 rack carambola · 3 timing elegir el momento · 4 core el núcleo ·
//             5 grand la gran cadena (un solo pulso; guarda la mejor marca y se repite)
//   DOMINIO   6 combo multiplicador · 7 sat saturación · 8 cargo la carga de tu nave ·
//             9 special meteoros especiales · 10 tangle La Maraña
//
// Partida especial (modo 'tutorial'): sin oleadas, sin perder vidas y nada cuenta para logros ni
// misiones. Cada lección prepara su escena, pide UNA cosa y espera «Continuar».
//   · Las de puntería (still) tienen EL TIEMPO DETENIDO hasta que sale el pulso; las demás, hasta
//     que el jugador se mueve: nadie pierde por leer despacio.
//   · Un solo pulso por intento en las de cadena (shot). Si no sale, se dice por qué y se repite.
//   · Solo cuentan las piezas de la escena (d.tutId).
// Dos estados separados: ETAPA (A, lo que se está jugando) y TARJETA (V, lo que se está leyendo; puede
// ser una lección anterior, sin tocar la escena).
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { TAU } from './physics.js';
import { TYPES, spawn, pickOf } from './entities.js';
import { setSpecial, clearHazardFx } from './hazardfx.js';
import { launch } from './orbital.js';
import { resetCargo } from './cargo.js';
import { prepTangle, startTangle, tickTangle, tangleLeft, clearTangle } from './tangle.js';

const GEO = B.geo;
const SKIP_AFTER = 40; // s hasta ofrecer «Saltar lección» si se resiste
const ENTER = 450; // ms de la animación de entrada de la tarjeta
const LEAVE = 380; // ms de la animación de salida
const readTime = (str) => Math.min(7, Math.max(3, 1.2 + str.length * 0.045));
const ACT = 0.06; // recorrido de la nave (unidades del mundo) que cuenta como «ya está jugando»
const REDO = 1.7; // s entre el fallo y la escena nueva (da tiempo a ver qué pasó)
export const MEDALS = [10, 20, 30]; // piezas de la gran cadena: bronce, plata y oro
const T = { G: null, A: -1, V: -1, stage: [], c: {}, el: null, cb: null, time: 0, run: 0, note: '', redo: 0, wait: 0, dist: 0, offered: false, busy: false, k: 0, round: 0, fired: -1, last: 0, gain: 0, card: { vis: false, auto: false, t: 0, dur: 5 }, chip: null };

// ─── utilidades de escena ─────────────────────────────────────────────────────────
const tag = () => T.run * 100 + T.A + 1; // etiqueta de la lección activa en esta partida
const rand = (a, b) => a + Math.random() * (b - a);
const RIN = () => T.G.ringIn ?? GEO.ringIn; // borde interior del anillo (se aparta del planeta)
const shipAngle = () => Math.atan2(T.G.sat.y, T.G.sat.x);
const ES = () => T.G.ES;
// Pieza quieta en (x, y)
function put(type, x, y) {
  const d = spawn(T.G, typeof type === 'string' ? TYPES[type] : type, true, true);
  if (!d) return null;
  Object.assign(d, { x, y, vx: 0, vy: 0, state: 'orbit', tutId: tag(), gift: false });
  return d;
}
// Pieza en su órbita
function ringAt(type, a, r) {
  const d = put(type, Math.cos(a) * r, Math.sin(a) * r);
  if (!d) return null;
  const v = B.orbit.speed * Math.sqrt(GEO.ringIn / r);
  d.vx = -Math.sin(a) * v;
  d.vy = Math.cos(a) * v;
  return d;
}
const mid = () => rand(RIN() * 1.25, GEO.ringOut * 0.92);
const scatter = (n, a0 = 0, spread = Math.PI) => {
  for (let i = 0; i < n; i++) ringAt(pickOf(T.G, 'collect'), a0 + rand(-spread, spread), mid());
};
const mine = (d) => d && d.tutId === tag();
const alive = (pred) => T.G.debris.filter((d) => !d.dead && d.state !== 'absorbing' && mine(d) && pred(d));
const isCol = (d) => !!d.type.cat;
const isHaz = (d) => !!d.type.hazard;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Escena de puntería: desde `spot`, la pieza A queda a un palmo de la nave, y lo que hay que darle,
// detrás, en la misma línea. Devuelve los ejes de esa línea
function line(a, dir) {
  const r0 = Math.max(T.G.planetR + 0.075, RIN() * 0.98);
  const spot = { x: Math.cos(a) * r0, y: Math.sin(a) * r0 };
  const u = { x: Math.cos(a + dir), y: Math.sin(a + dir) };
  T.spot = spot;
  T.cue = null;
  // punto de la línea: k a lo largo, s de lado
  return (k, s = 0) => [spot.x + u.x * k - u.y * s, spot.y + u.y * k + u.x * s];
}
const RACK = ['n_tank', 's_battery', 'n_valve', 's_wheel', 'n_tile', 's_board'];
const LIGHT = ['n_cable', 'n_bracket', 'n_shard', 'n_tile', 'n_rail', 's_board']; // ligeras: vuelan lejos
const NEAR = 0.082; // de la nave a la pieza que se empuja
const HIT = 0.225; // … y al blanco: justo fuera del alcance del pulso
// Solo apuntar vale: ¿la pieza empujada va hacia algo de la escena? (para la línea de puntos)
function aimLine(targets) {
  const { G, cue } = T;
  if (!cue || cue.dead || T.fired >= 0) return null;
  const s = G.sat;
  const D = dist(s, cue);
  if (D > B.pulse.r * 0.95) return null; // el pulso no llega a la pieza
  const a = Math.atan2(cue.y - s.y, cue.x - s.x);
  let len = 0.24;
  let ok = false;
  for (const d of targets) {
    const k = (d.x - cue.x) * Math.cos(a) + (d.y - cue.y) * Math.sin(a);
    const off = Math.abs((d.y - cue.y) * Math.cos(a) - (d.x - cue.x) * Math.sin(a));
    if (k > 0 && off < (d.r + cue.r) * 0.75) {
      ok = true;
      len = Math.min(len, k);
    }
  }
  return { x: cue.x, y: cue.y, a, len, ok };
}
// Ángulos de escena: abajo a un lado y a otro (arriba está la tarjeta en el celular)
const SIDE = [0.62, Math.PI - 0.62, 1.45];

// ─── lecciones ────────────────────────────────────────────────────────────────────
// setup: escena · need/cur: meta y progreso · tick: mantiene la escena · still: tiempo detenido hasta el
// pulso · shot: un pulso por intento; judge(s): se mira s segundos después · hold: el campo no recoge ·
// guide: dónde ponerse y línea · target: qué señalar · hud: qué resaltar · goal: progreso propio
const STEPS = [
  {
    // una pieza contra otra. La segunda vez, sin la luz: solo la línea
    id: 'aim', still: true, shot: 1.5, hold: true, need: 2,
    setup() {
      const at = line(SIDE[T.round % 2], T.round % 2 ? 0.75 : 0);
      T.cue = put('n_hull', ...at(NEAR));
      T.goal = put('n_strut', ...at(HIT));
    },
    cur: () => T.round,
    tick() { if (T.goal?.tutId === tag() && T.goal.hitBy === 'carom' && T.fired >= 0) hit(); },
    guide: () => ({ spot: T.round ? null : T.spot, line: aimLine([T.goal]) }),
    target: () => T.goal,
  },
  {
    // el saque: una pieza contra un triángulo de seis
    id: 'rack', still: true, shot: 1.8, hold: true, need: 3,
    setup() {
      const at = line(SIDE[T.tries++ % 2], 0);
      T.cue = put('n_hull', ...at(NEAR));
      const g = 0.036 * ES();
      T.rack = [];
      for (let row = 0, i = 0; row < 3; row++) for (let c = 0; c <= row; c++, i++) T.rack.push(put(RACK[i], ...at(HIT - 0.03 + row * g * 0.9, (c - row / 2) * g)));
    },
    cur: () => (T.fired < 0 ? 0 : T.rack.filter((d) => d.tutId === tag() && d.hitBy === 'carom').length),
    guide: () => ({ spot: T.spot, line: aimLine(T.rack) }),
  },
  {
    // las piezas se juntan y se separan: el pulso solo llega a todas cuando están juntas
    id: 'timing', flow: true, shot: 2.2, hold: true, need: 6,
    setup() {
      T.swarm = [];
      T.phase = 0;
      T.a0 = SIDE[T.tries++ % 2] + 0.25;
      for (let i = 0; i < 10; i++) T.swarm.push(put(RACK[i % 6], 0, 0));
      this.place();
    },
    // f: 1 separadas · 0 juntas
    place() {
      const f = 0.5 + 0.5 * Math.cos(T.phase);
      T.f = f;
      T.swarm.forEach((d, i) => {
        const a = T.a0 + ((i % 5) - 2) * (0.2 + 0.62 * f) + (i > 4 ? 0.09 : 0);
        const r = RIN() * 1.22 + (i > 4 ? 0.055 : 0) * Math.sqrt(ES());
        d.x = Math.cos(a) * r;
        d.y = Math.sin(a) * r;
        d.vx = d.vy = 0;
      });
    },
    tick(dt) {
      if (T.fired >= 0) return;
      T.phase += dt * 1.05;
      this.place();
    },
    cur: () => (T.fired < 0 ? 0 : T.c.chain),
    guide() {
      const r = RIN() * 0.98;
      return { spot: { x: Math.cos(T.a0) * r, y: Math.sin(T.a0) * r }, tap: T.f < 0.2 };
    },
  },
  {
    // una pieza contra el núcleo: tiembla, estalla y lanza todo lo de alrededor
    id: 'core', still: true, shot: 4, hold: true, danger: true, need: 5,
    setup() {
      const at = line(SIDE[T.tries++ % 2], 0);
      T.cue = put('n_shard', ...at(NEAR));
      T.core = put('unstable', ...at(HIT + 0.02));
      T.core.fuse = 99; // la mecha no corre sola: solo la enciende el golpe
      for (let i = 0; i < 9; i++) {
        const a = SIDE[(T.tries - 1) % 2] + ((i - 4) / 4) * 2.15;
        put(RACK[i % 6], T.core.x + Math.cos(a) * 0.088 * Math.sqrt(ES()), T.core.y + Math.sin(a) * 0.088 * Math.sqrt(ES()));
      }
    },
    cur: () => T.c.blast,
    guide: () => ({ spot: T.fired < 0 ? T.spot : null, line: T.core.dead ? null : aimLine([T.core]) }),
    target: () => (T.core?.dead ? null : T.core),
  },
  {
    // el anillo lleno y UN pulso: cuántas piezas salen. Se repite para superar la marca
    id: 'grand', still: true, shot: 16, hold: true, repeat: true, need: 1,
    setup() {
      // núcleos repartidos por el anillo: cada explosión lanza piezas que encienden al siguiente
      const r0 = RIN() * 1.15;
      const m = (r0 + GEO.ringOut) / 2;
      const a0 = rand(0, TAU);
      const N = 8;
      for (let i = 0; i < N; i++) ringAt(TYPES.unstable, a0 + (i / N) * TAU + rand(-0.06, 0.06), m + rand(-0.015, 0.015)).fuse = 99;
      for (let k = 0; k < 3; k++) {
        const n = [13, N * 2, 19][k];
        const r = [r0, m, GEO.ringOut * 1.0][k];
        for (let i = 0; i < n; i++) {
          const a = k === 1 ? a0 + (((i >> 1) + (i % 2 ? 0.34 : 0.66)) / N) * TAU : (i / n) * TAU + rand(-0.06, 0.06);
          ringAt(LIGHT[i % LIGHT.length], a, r + rand(-0.008, 0.008));
        }
      }
    },
    // con el pulso prenden las mechas, de la más cercana a la nave a la más lejana: si el estallido
    // de un núcleo alcanza al siguiente, lo que lance ese también es del jugador
    fire() {
      const a = shipAngle();
      for (const d of alive((x) => x.type.fuse)) {
        const k = Math.abs(Math.atan2(Math.sin(Math.atan2(d.y, d.x) - a), Math.cos(Math.atan2(d.y, d.x) - a))) / Math.PI;
        d.fuse = 1.3 + k * 3.4;
      }
    },
    // termina cuando deja de salir chatarra (o a los 16 s)
    cur: () => (T.fired >= 2.4 && T.fired - T.last > 1.9 && !alive((d) => d.type.fuse && d.fuse < 3).length && T.c.expel ? 1 : 0),
    goal: () => t('aca.pieces', { n: T.c.expel }),
    guide: () => ({ line: null }),
  },
  {
    // que no se corte: ×2 en la placa del combo
    id: 'combo', need: B.combo.step * 2,
    setup() { scatter(16); },
    tick() {
      const n = alive(isCol).length;
      if (n < 15) scatter(15 - n, shipAngle(), 1.1);
    },
    cur: () => (T.G.combo.t > 0 ? T.G.combo.n : 0),
    goal: () => `×${T.G.combo.mult.toLocaleString()} → ×2 · ${Math.min(20, T.G.combo.n)}/20`,
  },
  {
    // el anillo al 75 %: bajarlo al 20 %
    id: 'sat', need: 1, hud: 'meter',
    setup() {
      let m = 0;
      T.G.satK = 0.45; // más piezas para el mismo llenado: que haya algo que vaciar
      while (m < (B.orbit.capacity / T.G.satK) * 0.75) {
        const d = ringAt(pickOf(T.G, 'collect'), rand(0, TAU), mid());
        if (!d) break;
        m += d.mass;
      }
      T.G.saturation = 0.75;
      T.base = alive(isCol).length;
    },
    tick() { // lo que cae solo al planeta se repone: hay que sacarlo
      const out = T.c.absorb + T.c.expel;
      if (out < T.base * 0.6 && alive(isCol).length + out < T.base) scatter(1, shipAngle() + Math.PI, 1);
    },
    cur: () => (T.G.saturation < 0.2 && T.c.absorb + T.c.expel >= T.base * 0.6 ? 1 : 0),
    goal: () => `${Math.round(T.G.saturation * 100)} % → 20 %`,
  },
  {
    // cargar con 8 piezas y soltarlo todo con el pulso (cada nave, a su manera)
    id: 'cargo', need: 1, ship: true,
    setup() { scatter(14); },
    tick(dt) {
      const n = alive(isCol).length;
      if (n < 12) scatter(12 - n);
      if (T.c.fired) T.wait += dt;
    },
    cur: () => (T.wait > 1.6 ? 1 : 0), // un momento para verlo
    goal: () => (T.c.absorb < 8 ? `${T.c.absorb}/8` : t('aca.now')),
  },
  {
    // dos meteoros marcados: el de metralla y el volátil. Romperlos lejos y salir de lo que sueltan
    id: 'special', need: 2, danger: true, hold: true,
    setup() { T.wait = 0.6; T.safe = 0; T.mark = null; },
    tick(dt) {
      if (!T.mark) {
        if ((T.wait -= dt) <= 0) marked(['shrapnel', 'volatile'][T.round % 2]);
        return;
      }
      if (!T.mark.dead && T.mark.tutId === tag() && T.mark.type) return;
      if ((T.safe += dt) < 2.2) return;
      T.round++;
      this.setup();
      T.wait = 0.9;
    },
    cur: () => T.round,
    target: () => (T.mark && !T.mark.dead && T.mark.type ? T.mark : null),
  },
  {
    id: 'tangle', need: 1, long: true, // un combate: sin «Saltar lección»
    setup() {
      prepTangle(T.G, 1);
      scatter(6, 0.8, 1.2);
      T.wait = 1.2; // un instante para situarse
    },
    cur: () => T.c.ok,
    tick(dt) {
      if (T.c.ok || (T.wait -= dt) > 0) return;
      if (!T.G.tangle) startTangle(T.G, 1);
      // si llega a la Tierra no pasa nada: vuelve a empezar
      else if (tickTangle(T.G, dt, () => T.G.debris.filter((d) => !d.dead && d.state === 'orbit' && isCol(d)).length) === 'fall') T.wait = 2;
    },
    goal: () => (T.G.tangle ? t('tut.tangle.g', { n: tangleLeft(T.G) }) : '…'),
  },
];
export const academy = T; // para las pruebas
export const LESSONS = STEPS.map((s) => s.id);
export const CHAINS = 5; // las primeras son el bloque de cadenas

// Meteoro especial, derecho a la Tierra y más lento que en partida
function marked(kind) {
  T.G.spawnTraj = 'direct';
  const m = spawn(T.G, pickOf(T.G, 'meteor'), false, true);
  T.G.spawnTraj = null;
  if (!m) return;
  const a = SIDE[T.round % 2] * 0.7;
  const r = Math.min(Math.hypot(m.x, m.y), Math.hypot(T.G.halfW, T.G.halfH)) + 0.02;
  Object.assign(m, { tutId: tag(), x: Math.cos(a) * r, y: Math.sin(a) * r, vx: -Math.cos(a) * 0.13, vy: -Math.sin(a) * 0.13 });
  setSpecial(m, kind);
  T.mark = m;
  T.safe = 0;
}
// Acierto en una lección por rondas
function hit() {
  T.round++;
  if (T.round >= STEPS[T.A].need) return;
  T.redo = 1.3;
  T.note = '';
}

let course = '';
export const setCourse = (c) => { course = c; };
export const courseOf = () => course;
// el jugador ya hizo algo en esta lección: movió la nave o lanzó un pulso
const acted = () => T.c.pulse > 0 || T.G.stats.dist - T.dist > ACT;

// No salió: se explica el motivo y, tras REDO s, se repite la escena
function fail(why) {
  if (T.redo > 0 || T.stage[T.A].done) return;
  T.redo = REDO;
  T.note = `aca.${why}`;
  T.G.tut.target = T.G.tut.spot = T.G.tut.line = null;
  show(T.A, false);
}
function clean(all) {
  for (const d of T.G.debris) if (!d.dead && d.state !== 'absorbing' && (all || mine(d))) d.dead = true;
}
function redo() {
  clean(false);
  clearHazardFx();
  T.fired = -1;
  T.c = zero();
  T.last = 0;
  T.dist = T.G.stats.dist;
  T.G.sat.cd = 0;
  STEPS[T.A].setup();
  T.k = 0;
}
const zero = () => ({ absorb: 0, expel: 0, pulse: 0, ok: 0, chain: 0, blast: 0, fired: 0 });

// ─── ciclo ────────────────────────────────────────────────────────────────────────
export function initTutorial(G, callbacks) {
  T.G = G;
  T.cb = callbacks;
  // solo cuentan los eventos de piezas de la escena activa
  const live = () => G.mode === 'tutorial' && G.phase === 'playing' && T.A >= 0 && !T.stage[T.A]?.done && !T.redo;
  const of = (k) => (e) => {
    if (!live() || !mine(e.d)) return;
    T.c[k]++;
    T.last = T.fired;
  };
  on('absorb', of('absorb'));
  on('expel', of('expel'));
  on('carom', (e) => { if (live()) T.c.chain = Math.max(T.c.chain, e.n); });
  on('pulse', (e) => {
    if (!live()) return;
    T.c.pulse++;
    if (STEPS[T.A].shot && e.hits && T.fired < 0) {
      T.fired = 0;
      T.k = 1;
      STEPS[T.A].fire?.();
    }
    if (STEPS[T.A].id === 'cargo' && T.c.absorb >= 8) T.c.fired = 1;
  });
  on('explode', (e) => { if (live() && e.d === T.core) T.c.blast = alive((d) => d.hitBy === 'blast').length; });
  on('hit', (e) => {
    if (!live() || !STEPS[T.A].danger) return;
    const id = STEPS[T.A].id;
    fail(id === 'core' ? 'core.no2' : e.planet ? 'planet' : 'ship');
  });
  on('tangleBreak', () => { if (live()) T.c.ok = 1; });
  const el = (T.el = document.querySelector('[data-tut]'));
  if (!el) return;
  const q = (s) => el.querySelector(s);
  q('[data-tut-skip]').addEventListener('click', () => T.cb.menu());
  q('[data-tut-next]').addEventListener('click', onNext);
  q('[data-tut-prev]').addEventListener('click', () => go(T.V - 1));
  q('[data-tut-pass]').addEventListener('click', () => complete(false));
  q('[data-tut-redo]').addEventListener('click', () => { if (!T.busy && T.V === T.A) activate(T.A); });
  // chip de la lección (cuando la tarjeta se ha ocultado): la vuelve a abrir
  T.chip = document.querySelector('[data-tut-chip]');
  T.chip?.addEventListener('click', () => show(T.A, !T.stage[T.A].done));
  q('[data-tut-go]').addEventListener('click', () => { if (!T.busy) activate(LESSONS.indexOf(T.cb.next())); });
  q('[data-tut-play]').addEventListener('click', () => T.cb.play());
  q('[data-tut-menu]').addEventListener('click', () => T.cb.menu());
}

export function startTutorial() {
  T.el.querySelector('[data-tut-dots]').innerHTML = STEPS.map((_, i) => `<i${i === CHAINS ? ' class="is-gap"' : ''}></i>`).join('');
  T.run++;
  T.V = -1;
  T.stage = STEPS.map(() => ({ done: false }));
  T.G.tut = { target: null, hold: false };
  T.el.classList.remove('is-enter', 'is-leave');
  T.el.hidden = true;
  if (T.chip) T.chip.hidden = true;
  T.card.vis = false;
  document.body.classList.add('is-tut');
  activate(Math.max(0, LESSONS.indexOf(course)));
}

export function stopTutorial() {
  if (!T.el) return;
  T.el.hidden = true;
  if (T.chip) T.chip.hidden = true;
  T.card.vis = false;
  document.body.classList.remove('is-tut', 'tut-ab');
  focusHud(null);
  T.A = -1;
  clearTangle();
  if (T.G) T.G.tut = null;
}

// Prepara la lección i y muestra su tarjeta
function activate(i) {
  T.A = i;
  T.stage[i].done = false;
  clean(true);
  clearTangle();
  clearHazardFx();
  resetCargo();
  T.c = zero();
  T.time = T.redo = T.round = T.tries = T.wait = T.last = T.gain = T.k = 0;
  T.fired = -1;
  T.note = '';
  T.offered = false;
  T.dist = T.G.stats.dist;
  const { sat, combo } = T.G;
  sat.energy = 1;
  sat.cd = 0;
  T.G.saturation = 0;
  T.G.satK = 0.25; // la saturación solo importa en su lección
  combo.n = combo.t = 0;
  combo.mult = 1;
  document.body.classList.toggle('tut-ab', STEPS[i].id === 'tangle'); // la habilidad, solo contra La Maraña
  STEPS[i].setup();
  show(i, !STEPS[i].still); // las de puntería dejan la tarjeta a la vista
}

function onNext() {
  if (T.busy) return;
  if (T.V < T.A) return go(T.V + 1);
  if (!T.stage[T.A].done) return;
  if (T.A + 1 >= STEPS.length) return end();
  activate(T.A + 1);
}

// Repaso de una lección anterior: la tarjeta se queda hasta volver (sin tocar la escena)
function go(v) {
  if (T.busy || v < 0 || v > T.A) return;
  show(v, v === T.A && !T.stage[T.A].done && !STEPS[v].still);
}

// Lograda (o saltada: sin premio): espera «Continuar»
function complete(won = true) {
  const st = T.stage[T.A];
  if (st.done) return;
  const S = STEPS[T.A];
  st.done = true;
  st.won = won;
  T.note = '';
  T.redo = 0;
  T.k = 1;
  Object.assign(T.G.tut, { target: null, hold: false, spot: null, line: null });
  if (won) {
    if (S.repeat) st.res = T.cb.record(T.c.expel); // { n, best, isNew }
    T.gain = T.cb.learned(S.id, LESSONS);
  }
  clearTangle(); // vencida (ya estalló) o saltada
  // el peligro ya desviado termina de salir: que no caiga al planeta con la lección hecha
  for (const d of T.G.debris) {
    if (d.dead || !mine(d) || !isHaz(d)) continue;
    const r = Math.hypot(d.x, d.y) || 1;
    d.vx = (d.x / r) * 0.7;
    d.vy = (d.y / r) * 0.7;
    launch(d, 0, 'pulse');
  }
  emit('tutStep', { i: T.A });
  if (T.V === T.A && T.card.vis) {
    T.card.auto = false;
    render();
  } else if (T.V === T.A || !T.card.vis) show(T.A, false);
}

function end() {
  T.G.tut.target = null;
  focusHud(null);
  show(STEPS.length, false);
}

// ─── tarjeta: entrada, permanencia y salida animadas ──────────────────────────────
// auto = se oculta sola cuando el jugador la ha leído y ya está jugando; si no, se queda.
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
    if (T.V === v) { // misma tarjeta (otro estado): cambia sin irse
      T.card.auto = auto;
      T.card.t = 0;
      return render();
    }
    T.busy = true;
    el.classList.add('is-leave');
    setTimeout(() => T.A >= 0 && enter(), LEAVE);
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

// Dibujo animado de cada lección (también en la lista de «Cómo jugar»). viewBox 0 0 64 64
const SHIP = '<path class="ac-ship" d="m18 32-15-9 4 9-4 9z"/>';
const P = (x, y, r = 4.5, c = '') => `<circle class="ac-p ${c}" cx="${x}" cy="${y}" r="${r}"/>`;
export const lessonArt = (id) => `<svg class="ac-art" viewBox="0 0 64 64" aria-hidden="true">${{
  aim: `${SHIP}<path class="ac-line" d="M30 32h18"/>${P(27, 32, 6, 'ac-go')}${P(54, 32, 7.5, 'ac-hit')}`,
  rack: `${SHIP}${P(26, 32, 5.5, 'ac-go')}${P(41, 32, 5, 'ac-b0')}${P(50, 26, 5, 'ac-b1')}${P(50, 38, 5, 'ac-b2')}${P(59, 20, 5, 'ac-b1')}${P(59, 32, 5, 'ac-b0')}${P(59, 44, 5, 'ac-b2')}`,
  timing: `<circle class="ac-wave" cx="32" cy="34" r="20"/>${P(10, 22, 4.5, 'ac-in1')}${P(54, 22, 4.5, 'ac-in2')}${P(10, 48, 4.5, 'ac-in3')}${P(54, 48, 4.5, 'ac-in4')}<path class="ac-ship" d="m32 27 6 12-6-3-6 3z"/>`,
  core: `<circle class="ac-wave ac-hot" cx="32" cy="32" r="24"/><circle class="ac-core" cx="32" cy="32" r="8"/>${P(32, 11, 4, 'ac-o1')}${P(53, 32, 4, 'ac-o2')}${P(32, 53, 4, 'ac-o3')}${P(11, 32, 4, 'ac-o4')}`,
  grand: `<circle class="ac-ring" cx="32" cy="32" r="21"/><g class="ac-spin">${Array.from({ length: 10 }, (_, i) => P((32 + Math.cos(i * 0.628) * 21).toFixed(1), (32 + Math.sin(i * 0.628) * 21).toFixed(1), i % 3 ? 3.4 : 4.6)).join('')}</g><circle class="ac-earth" cx="32" cy="32" r="8"/>`,
  combo: '<text class="ac-num" x="32" y="42">×2</text><path class="ac-bar" d="M10 54h44"/><path class="ac-fill" d="M10 54h44"/>',
  sat: '<path class="ac-arc" d="M12 46a24 24 0 1 1 40 0"/><path class="ac-arc ac-hotarc" d="M12 46a24 24 0 1 1 40 0"/><path class="ac-needle" d="M32 34 32 16"/><circle class="ac-earth" cx="32" cy="34" r="4"/>',
  cargo: `<path class="ac-ship" d="m32 20 9 20-9-5-9 5z"/><g class="ac-spin">${[0, 1.57, 3.14, 4.71].map((a) => P((32 + Math.cos(a) * 21).toFixed(1), (32 + Math.sin(a) * 21).toFixed(1), 4)).join('')}</g>`,
  special: '<path class="ac-rock" d="m32 18 11 5 4 11-6 11-12 2-10-7-1-12z"/><path class="ac-spike" d="M32 12V4M50 22l7-5M52 42l8 4M14 22l-7-5M12 42l-8 4M32 54v7"/>',
  tangle: '<circle class="ac-knot" cx="32" cy="32" r="13"/><path class="ac-knotl" d="M20 26c8 14 16-6 24 10M22 40c4-18 14-4 20-18M32 45c-8-8 12-16 2-26"/><path class="ac-spike ac-mag" d="M45 32c8-2 8 8 15 4M19 32c-8 2-8-8-15-4"/>',
}[id]}</svg>`;

const touch = () => document.body.classList.contains('is-touch');
function txt(key) {
  const k = touch() ? `${key}.touch` : key;
  const s = t(k);
  return s === k ? t(key) : s;
}
export const medalOf = (n) => MEDALS.filter((m) => n >= m).length; // 0 nada · 1 bronce · 2 plata · 3 oro

function render() {
  const el = T.el;
  const q = (s) => el.querySelector(s);
  const last = T.V >= STEPS.length;
  const left = last ? T.cb.left() : 0; // lecciones que faltan (se puede llegar aquí entrando directo a la última)
  const S = STEPS[T.V];
  const st = T.stage[T.V];
  const review = !last && T.V < T.A;
  const done = !last && (review || st.done);
  const note = !last && !done && T.note;
  el.dataset.state = last ? 'end' : review ? 'review' : done ? 'done' : 'step';
  el.classList.toggle('is-retry', !!note);
  q('[data-tut-step]').textContent = last ? '✓' : `${T.V + 1}/${STEPS.length}`;
  const id = S?.id;
  const res = done && !review && st.res;
  const model = T.G.skin.model;
  q('[data-tut-title]').textContent = last ? t(left ? 'aca.part.t' : 'aca.end.t') : note ? t('tut.retry.t') : res ? t('aca.res.t', { n: res.n }) : t(`aca.${id}.t`);
  q('[data-tut-text]').textContent = last ? t(left ? 'aca.part.d' : 'aca.end.d', { n: left })
    : note ? txt(note)
    : res ? `${t(`aca.medal.${medalOf(res.n)}`)} ${t(res.isNew ? 'aca.res.new' : 'aca.res.best', { n: res.best })}`
    : done && !review ? t(`aca.${id}.ok`)
    : S.ship ? `${txt(`aca.${id}.d`)} ${t(`cargo.${model}`)}: ${t(`cargo.${model}.d`)}` : txt(`aca.${id}.d`);
  const ico = q('[data-tut-ico]');
  if (ico.dataset.id !== (id ?? 'end')) {
    ico.dataset.id = id ?? 'end';
    ico.innerHTML = last ? '<svg class="ac-art" viewBox="0 0 64 64"><circle class="ac-ring" cx="32" cy="32" r="24"/><path class="ac-ok" d="m20 33 9 9 16-19"/></svg>' : lessonArt(id);
  }
  ico.dataset.medal = res ? medalOf(res.n) : '';
  q('[data-tut-prev]').hidden = last || T.V === 0 || !T.stage[T.V - 1].done;
  q('[data-tut-pass]').hidden = last || done || S.long || T.time <= SKIP_AFTER;
  q('[data-tut-redo]').hidden = !res;
  q('[data-tut-go]').hidden = !left;
  q('[data-tut-play]').hidden = !!left;
  const next = q('[data-tut-next]');
  next.hidden = last || !done;
  next.textContent = review ? t('tut.back', { n: T.A + 1 }) : T.A + 1 >= STEPS.length ? t('tut.finish') : t('tut.continue');
  const goal = q('[data-tut-goal]');
  goal.textContent = done && (review || st.won) ? (T.gain && !review ? `✓ +${T.gain} ${t('aca.scrap')}` : t('tut.ok')) : '';
  el.querySelectorAll('[data-tut-dots] i').forEach((d, i) => {
    d.classList.toggle('is-done', !!T.stage[i]?.done);
    d.classList.toggle('is-now', !T.stage[i]?.done && i === T.V);
  });
  focusHud(!last && !done ? S.hud ?? null : null);
}

let hudEl = null;
function focusHud(id) {
  hudEl?.classList.remove('tut-focus');
  hudEl = id === 'meter' ? document.querySelector('[data-hud="meter"]') : null;
  hudEl?.classList.add('tut-focus');
}

// ¿corre el tiempo? En las de puntería, desde el pulso; en las demás, desde que el jugador se mueve
const live = (S) => (S.still ? T.fired >= 0 : S.flow || acted());
// Ritmo del mundo (main.js): 0 detenido mientras se lee o se apunta, 1 en cuanto se juega
export function tutPace(raw) {
  if (T.A < 0) return 1;
  const S = STEPS[T.A];
  const go = T.stage[T.A].done || T.redo > 0 || live(S);
  T.k = go ? Math.min(1, T.k + raw / 0.12) : Math.max(0, T.k - raw / 0.3);
  return T.k;
}

// Una vez por fotograma, con el tiempo de la nave (el mundo puede estar detenido)
export function updateTutorial(G, dt) {
  if (T.A < 0 || T.A >= STEPS.length || !T.el) return;
  const S = STEPS[T.A];
  if (T.stage[T.A].done) return;
  T.time += dt;
  if (!S.long) G.sat.surge = 0;
  const on = live(S);
  G.tut.hold = !!S.hold;
  if (S.shot) {
    G.sat.energy = 1;
    if (T.fired >= 0) {
      T.fired += dt;
      G.sat.cd = 0.3; // un solo pulso por intento
    }
  }
  if (T.redo > 0) {
    if ((T.redo -= dt) <= 0) {
      T.redo = 0;
      redo();
    }
  } else if (on) S.tick?.(dt);
  if (!T.redo) guideTick(G, S);
  const cur = Math.min(S.need, S.cur());
  if (cur >= S.need && !(T.redo > 0)) return complete();
  if (S.shot && !T.redo && T.fired > S.shot) fail(`${S.id}.no`);
  const g = S.goal ? S.goal() : `${Math.floor(cur)}/${S.need}`;
  // chip: lección y progreso mientras la tarjeta está oculta
  if (T.chip && !T.chip.hidden) {
    const s = `${T.A + 1}/${STEPS.length} · ${g}`;
    const c = T.chip.querySelector('span');
    if (c.textContent !== s) c.textContent = s;
  }
  // si se resiste, la tarjeta vuelve y se queda, con «Saltar lección» a la vista
  if (T.time > SKIP_AFTER && !S.long && !T.offered && T.V === T.A && !T.busy) {
    T.offered = true;
    return show(T.A, false);
  }
  if (T.card.vis && T.card.auto && T.V === T.A && on && (T.card.t += dt) >= T.card.dur) hide();
  if (T.V !== T.A) return; // repasando otra tarjeta: la escena sigue, la tarjeta no cambia
  const goal = T.el.querySelector('[data-tut-goal]');
  const s = S.still && !on ? `${g} · ${t('fr.still').split(' · ')[0]}` : g;
  if (goal.textContent !== s) goal.textContent = s;
}
function guideTick(G, S) {
  const g = T.fired < 0 ? S.guide?.() : null;
  const p = g?.spot ?? null;
  G.tut.spot = p;
  G.tut.line = g?.line ?? null;
  G.tut.near = !!p && dist(G.sat, p) < (G.tut.near ? 0.075 : 0.045) && g.tap !== false && g.line?.ok !== false;
  G.tut.tap = true;
  const d = T.fired < 0 || S.danger ? S.target?.() : null;
  G.tut.target = d && d.tutId === tag() && !d.dead ? d : null; // (las piezas se reutilizan: solo si sigue siendo la de la escena)
}
