// Entrada unificada: ratón (sigue al puntero), táctil (arrastre relativo + toque = pulso)
// y teclado. La simulación lee una instantánea por frame con poll().
import { emit } from './events.js';

const TAP_MS = 220;
const TAP_PX = 12;
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const AXIS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
};

const keys = new Set();
const touches = new Map();
let primary = null;

const state = { x: 0, y: 0, hasPointer: false, mode: 'mouse', dragX: 0, dragY: 0, pulse: false, ability: false };
const snap = { ...state, axisX: 0, axisY: 0 };

const held = (list) => list.some((k) => keys.has(k));

function setMouse(e) {
  state.mode = 'mouse';
  state.hasPointer = true;
  state.x = e.clientX;
  state.y = e.clientY;
}

function down(e) {
  if (e.pointerType === 'mouse') {
    setMouse(e);
    if (e.button === 0) state.pulse = true;
    else if (e.button === 2) state.ability = true;
    return;
  }
  state.mode = 'touch';
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 });
  if (primary === null) primary = e.pointerId;
}

function move(e) {
  if (e.pointerType === 'mouse') return setMouse(e);
  const t = touches.get(e.pointerId);
  if (!t) return;
  const dx = e.clientX - t.x;
  const dy = e.clientY - t.y;
  t.x = e.clientX;
  t.y = e.clientY;
  t.moved += Math.abs(dx) + Math.abs(dy);
  if (e.pointerId === primary) {
    state.dragX += dx;
    state.dragY += dy;
  }
}

// relPulse: al soltar el dedo que movía la nave (tras arrastrar) sale el pulso solo:
// se juega con un solo pulgar (mover, soltar = disparar)
const opts = { relPulse: false };
export function setInputOpts(o) {
  Object.assign(opts, o);
}

function up(e) {
  const t = touches.get(e.pointerId);
  if (!t) return;
  if (performance.now() - t.t < TAP_MS && t.moved < TAP_PX) state.pulse = true;
  else if (opts.relPulse && e.pointerId === primary && e.type === 'pointerup' && t.moved >= TAP_PX) state.pulse = true;
  touches.delete(e.pointerId);
  if (e.pointerId === primary) primary = touches.size ? touches.keys().next().value : null;
}

function keydown(e) {
  if (PREVENT.has(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') state.pulse = true;
  else if (e.code === 'KeyE' || e.code.startsWith('Shift')) state.ability = true;
  else if (e.code === 'Escape' || e.code === 'KeyP') emit('input:pause');
  if (Object.values(AXIS).some((l) => l.includes(e.code))) state.mode = 'keys';
}

export function initInput(canvas) {
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('keydown', keydown);
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    touches.clear();
    primary = null;
  });
}

// Disparo desde botones en pantalla (pulso / habilidad).
export function press(action) {
  if (action === 'pulse' || action === 'ability') state[action] = true;
}

// Descarta acciones acumuladas (al reanudar o empezar partida).
export function flush() {
  state.pulse = state.ability = false;
  state.dragX = state.dragY = 0;
}

export function poll() {
  let ax = held(AXIS.right) - held(AXIS.left);
  let ay = held(AXIS.down) - held(AXIS.up);
  if (ax && ay) { ax *= Math.SQRT1_2; ay *= Math.SQRT1_2; }
  Object.assign(snap, state);
  snap.axisX = ax;
  snap.axisY = ay;
  flush();
  return snap;
}
