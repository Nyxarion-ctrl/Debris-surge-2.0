// Entrada unificada.
//   PC     mantener CLIC IZQUIERDO = mover (acelerador: la nave va hacia el puntero
//          mientras lo sostienes; suelta y se queda) · CLIC DERECHO = pulso · E = habilidad
//          · Esc/P = pausa. Antes la nave seguía al puntero sin pulsar nada, y eso
//          obligaba a tener el ratón siempre colocado: no se podía soltar ni un segundo.
//   Táctil arrastre relativo para mover · toque = pulso · botones en pantalla.
// La simulación lee una instantánea por frame con poll().
import { emit } from './events.js';
import { BALANCE as B } from '../config/balance.js';

const TAP_MS = 220;
const TAP_PX = 12;
// Se siguen bloqueando por si acaso: ya no hacen nada en el juego, pero evitan que la
// página se desplace si alguien las pulsa.
const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const keys = new Set();
const touches = new Map();
let primary = null;
let gameCanvas = null;

// held: el clic izquierdo está sostenido (el "acelerador" del ratón)
const state = { x: 0, y: 0, hasPointer: false, held: false, mode: 'mouse', dragX: 0, dragY: 0, pulse: false, ability: false };
const snap = { ...state };

function setMouse(e) {
  state.mode = 'mouse';
  state.hasPointer = true;
  state.x = e.clientX;
  state.y = e.clientY;
}

function down(e) {
  if (e.pointerType === 'mouse') {
    setMouse(e);
    if (e.button === 0) state.held = true; // acelerador: mueve mientras se sostiene
    else if (e.button === 2) state.pulse = true;
    return;
  }
  state.mode = 'touch';
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, x0: e.clientX, y0: e.clientY, path: [[e.timeStamp, 0]] });
  if (primary === null) primary = e.pointerId;
}

// BOTONES ENCADENADOS. Con un botón del ratón ya abajo, pulsar o soltar OTRO no dispara
// pointerdown/pointerup: el navegador manda un pointermove con e.button = el botón que
// cambió y e.buttons = los que quedan abajo (norma de Pointer Events). Por eso, con el
// izquierdo sostenido, el derecho nunca llegaba como pointerdown y el pulso no salía; y al
// soltar el izquierdo con el derecho abajo, el acelerador se quedaba pegado.
function chord(e) {
  if (e.button === 2 && e.buttons & 2) state.pulse = true; // derecho pulsado con el izquierdo abajo
  if (e.button === 0) {
    if (!(e.buttons & 1)) state.held = false; // izquierdo soltado con el derecho abajo
    else if (e.target === gameCanvas) state.held = true; // izquierdo pulsado (sobre el juego) con el derecho abajo
  }
}

function move(e) {
  if (e.pointerType === 'mouse') {
    if (e.button >= 0) chord(e);
    return setMouse(e);
  }
  const t = touches.get(e.pointerId);
  if (!t) return;
  const dx = e.clientX - t.x;
  const dy = e.clientY - t.y;
  t.x = e.clientX;
  t.y = e.clientY;
  t.moved += Math.abs(dx) + Math.abs(dy);
  // rastro de los últimos 160 ms (y un punto anterior, para saber desde cuándo estaba quieto)
  t.len = (t.len ?? 0) + Math.hypot(dx, dy); // recorrido, no línea recta: un zigzag rápido también es ir rápido
  t.path.push([e.timeStamp, t.len]);
  while (t.path.length > 2 && e.timeStamp - t.path[1][0] > 160) t.path.shift();
  if (e.pointerId === primary) {
    state.dragX += dx;
    state.dragY += dy;
  }
}

// relPulse: al soltar el dedo que movía la nave A MEDIA O MÁXIMA VELOCIDAD sale el pulso solo: se
// juega con un solo pulgar (lanzarse, soltar = disparar). Colocarla despacio, moverla un poco o
// pararla antes de levantar el dedo no dispara
const opts = { relPulse: false };
export function setInputOpts(o) {
  Object.assign(opts, o);
}

// ¿Iba rápido el dedo al levantarlo? Se mira su mejor tramo de los últimos `recent` ms (al despegarse
// siempre frena un poco), con la hora de cada evento: un fotograma lento no lo falsea
function flung({ path }, now) {
  const R = B.sat.release;
  const need = R.v * Math.min(1.6, Math.max(1, Math.min(innerWidth, innerHeight) / 390));
  for (let i = path.length - 1; i > 0 && now - path[i][0] <= R.recent; i--) {
    const [t, len] = path[i];
    if (len - path[0][1] < R.min) continue;
    let j = i - 1;
    while (j > 0 && t - path[j][0] < R.span) j--;
    if ((len - path[j][1]) / Math.max(R.span, t - path[j][0]) >= need / 1000) return true;
  }
  return false;
}

function up(e) {
  if (e.pointerType === 'mouse') {
    if (e.button === 0 || e.type === 'pointercancel') state.held = false;
    return;
  }
  const t = touches.get(e.pointerId);
  if (!t) return;
  // con el pulso al soltar activado, un toque es un toque: un empujoncito corto ya no cuenta como tal.
  // (los navegadores se callan los primeros ~15 px del dedo: se mira también dónde acabó)
  const far = opts.relPulse ? Math.max(t.moved, Math.hypot(e.clientX - t.x0, e.clientY - t.y0)) * 1.5 : t.moved;
  if (performance.now() - t.t < TAP_MS && far < TAP_PX) state.pulse = true;
  else if (opts.relPulse && e.pointerId === primary && e.type === 'pointerup' && flung(t, e.timeStamp)) state.pulse = true;
  touches.delete(e.pointerId);
  if (e.pointerId === primary) primary = touches.size ? touches.keys().next().value : null;
}

function keydown(e) {
  if (PREVENT.has(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyE' || e.code.startsWith('Shift')) state.ability = true;
  else if (e.code === 'Escape' || e.code === 'KeyP') emit('input:pause');
}

export function initInput(canvas) {
  gameCanvas = canvas;
  canvas.addEventListener('pointerdown', down);
  // EL PULSO TIENE QUE SALIR SIN SOLTAR EL ACELERADOR. Mientras arrastras con el izquierdo
  // el puntero acaba a menudo sobre un botón del HUD o fuera del lienzo, y ahí el lienzo ya
  // no recibe el evento: el clic derecho se perdía y había que soltar, pulsar y volver a
  // agarrar — justo cuando el pulso vale más, porque su empuje sube con tu velocidad.
  // Se escucha en la ventana y SOLO el botón derecho, así un clic izquierdo en la interfaz
  // sigue sin mover la nave.
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 2 || e.target === canvas) return;
    setMouse(e);
    state.pulse = true;
  }, true);
  // Sin menú contextual en ninguna parte: si se abre a media maniobra, el navegador corta
  // el arrastre y la nave se queda clavada.
  addEventListener('contextmenu', (e) => e.preventDefault(), true);
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('keydown', keydown);
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    touches.clear();
    primary = null;
    state.held = false; // al perder el foco se suelta el acelerador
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

// Al reanudar o empezar partida: el acelerador parte suelto aunque el botón siguiera abajo
export function releaseHold() {
  state.held = false;
}

export function poll() {
  Object.assign(snap, state);
  flush();
  return snap;
}
