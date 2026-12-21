// PRIMERA PARTIDA GUIADA — se juega desde el primer toque.
//
// La primera vez que alguien abre el juego no pasa por el manual ni por el menú: entra
// directo a una partida Normal. Aquí, unos avisos cortos aparecen SOLO cuando hacen falta
// (y una sola vez cada uno): moverse, el pulso junto al grupo de chatarra, recoger, el
// primer peligro y la habilidad lista. No para el juego ni bloquea nada.
//
// El «¡wow!» del principio: al empezar esa primera partida aparece un grupo apretado de
// chatarra cerca de la nave. Un pulso junto a él desata una reacción en cadena grande en
// los primeros segundos (es lo que hace especial al juego: todo choca con todo).
//
// El tutorial interactivo completo (10 pasos) sigue disponible en «Cómo jugar».
import { BALANCE as B } from '../config/balance.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { spawn, pickOf } from './entities.js';

const GEO = B.geo;
const C = { G: null, on: false, step: -1, t: 0, shown: 0, el: null, start: null, done: new Set() };

// Orden y condición de cada aviso. show: cuándo aparece · done: cuándo se da por aprendido
const STEPS = [
  { id: 'move', show: () => C.t > 0.6, max: 7 },
  { id: 'pulse', show: () => C.done.has('move'), max: 14 },
  { id: 'absorb', show: () => C.done.has('pulse'), max: 10 },
  { id: 'hazard', show: () => C.G.debris.some((d) => !d.dead && (d.type.group === 'meteor' || d.type.group === 'toxic') && d.state === 'orbit'), max: 7 },
  { id: 'ability', show: () => C.ready, max: 8 },
];

export function initCoach(G, root) {
  C.G = G;
  C.el = root.querySelector('[data-coach]');
  on('pulse', (e) => e.hits > 0 && learn('pulse'));
  on('absorb', () => learn('absorb'));
  on('expel', (e) => (e.kind === 'meteor' || e.kind === 'toxic') && learn('hazard'));
  on('surgeReady', () => { C.ready = true; });
  on('ability', () => learn('ability'));
  on('gameover', stopCoach);
}

function learn(id) {
  if (!C.on) return;
  C.done.add(id);
  if (STEPS[C.step]?.id === id) hide();
}

// El grupo de chatarra del «¡wow!»: apretado, por delante de la nave y al alcance de un
// pulso desde muy cerca, para que lo expulsado choque con el resto y salga en cadena
const CLUMP = 16;
function clump() {
  const G = C.G;
  const a0 = Math.atan2(G.sat.y, G.sat.x) + 0.42;
  const rin = G.ringIn ?? GEO.ringIn;
  for (let i = 0; i < CLUMP; i++) {
    const d = spawn(G, pickOf(G, 'collect'), true, true);
    if (!d) continue;
    const a = a0 + (Math.random() - 0.5) * 0.22;
    const r = rin * 1.2 + Math.random() * (GEO.ringOut * 0.88 - rin * 1.2);
    const v = B.orbit.speed * Math.sqrt(GEO.ringIn / r);
    d.x = Math.cos(a) * r;
    d.y = Math.sin(a) * r;
    d.vx = -Math.sin(a) * v;
    d.vy = Math.cos(a) * v;
    d.state = 'orbit';
    d.gift = true; // no cuenta para la saturación (orbital.js)
  }
}

export function startCoach() {
  const G = C.G;
  C.on = true;
  C.step = -1;
  C.t = 0;
  C.ready = false;
  C.done.clear();
  C.start = { x: G.sat.x, y: G.sat.y };
  clump();
}

export function stopCoach() {
  C.on = false;
  hide();
}

function show(i) {
  C.step = i;
  C.shown = 0;
  const id = STEPS[i].id;
  const touch = C.G.touch;
  const key = touch && t(`coach.${id}.touch`) !== `coach.${id}.touch` ? `coach.${id}.touch` : `coach.${id}`;
  C.el.querySelector('[data-coach-text]').textContent = t(key);
  C.el.dataset.step = id;
  C.el.hidden = false;
  C.el.classList.remove('is-on');
  void C.el.offsetWidth;
  C.el.classList.add('is-on');
}

function hide() {
  if (!C.el) return;
  C.el.classList.remove('is-on');
  C.el.hidden = true;
  if (C.step >= 0) C.done.add(STEPS[C.step].id);
  C.step = -1;
}

export function tickCoach(dt) {
  if (!C.on || C.G.phase !== 'playing') return;
  C.t += dt;
  const s = C.G.sat;
  if (!C.done.has('move') && Math.hypot(s.x - C.start.x, s.y - C.start.y) > 0.12) learn('move');
  if (C.step >= 0) {
    C.shown += dt;
    if (C.shown > STEPS[C.step].max) hide();
    return;
  }
  for (let i = 0; i < STEPS.length; i++) {
    if (!C.done.has(STEPS[i].id) && STEPS[i].show()) return show(i);
  }
  if (C.done.size >= STEPS.length) C.on = false; // todo aprendido
}
