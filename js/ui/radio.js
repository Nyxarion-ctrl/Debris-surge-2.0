// RADIO DE O.R.B.I.T. — la historia, durante la partida: una frase corta con el retrato de
// quien habla. No para el juego ni recibe toques. Una a la vez; si la guía (game/coach.js)
// está avisando de algo, espera su turno: lo que ayuda a no perder va primero.
//
// Coste: HTML y CSS. La tarjeta entra y sale con transform y opacity, y las tres barras de
// la voz solo cambian de escala: nada se vuelve a pintar mientras está en pantalla.
import { CHARACTERS } from '../config/lore.js';
import { getLang } from '../core/i18n.js';
import { portrait } from './portraits.js';

const R = { el: null, coach: null, queue: [], left: 0, wait: 0 };
const CHAR = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
const FACE = {}; // retrato de cada uno, montado una sola vez
const tx = (o) => o[getLang()] ?? o.en;
// tiempo de lectura (el japonés dice lo mismo con menos letras)
const life = (s) => Math.min(6, 2 + s.length * (getLang() === 'ja' ? 0.11 : 0.052));

export function initRadio(root) {
  R.coach = root.querySelector('[data-coach]');
  R.el = document.createElement('div');
  R.el.className = 'radio';
  R.el.hidden = true;
  R.el.setAttribute('aria-live', 'polite');
  R.el.innerHTML = '<span class="radio__face"></span><span class="radio__txt"><b class="mono"></b><p></p><small></small></span><span class="radio__sig"><i></i><i></i><i></i></span>';
  R.coach.after(R.el);
}

// line: { who, es, en, pt, ja } · vars: { ship, n, name } · hint: ayuda corta (solo la primera vez)
export function say(line, vars = {}, hint = '') {
  if (R.queue.length > 2) R.queue.shift();
  R.queue.push({ line, vars, hint });
}

function show({ line, vars, hint }) {
  const c = CHAR[line.who];
  const text = tx(line).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  R.el.style.setProperty('--rc', c.col);
  R.el.querySelector('.radio__face').innerHTML = FACE[c.id] ??= portrait(c.id);
  R.el.querySelector('b').textContent = tx(c.name);
  R.el.querySelector('p').textContent = text;
  R.el.querySelector('small').textContent = hint;
  R.el.querySelector('small').hidden = !hint;
  R.el.hidden = false;
  R.el.classList.remove('is-on', 'is-out');
  void R.el.offsetWidth;
  R.el.classList.add('is-on');
  R.left = life(text + hint);
}

function hide() {
  R.el.classList.remove('is-on');
  R.el.classList.add('is-out');
  R.wait = 0.5; // un respiro antes de la siguiente (y lo que dura la salida)
}

// ¿Hay alguien hablando? (la guía espera a que termine: un texto a la vez)
export const radioOn = () => R.left > 0;

export function tickRadio(dt) {
  if (R.left > 0) {
    if ((R.left -= dt) <= 0) hide();
    return;
  }
  if (R.wait > 0) {
    if ((R.wait -= dt) <= 0) R.el.hidden = true;
    return;
  }
  if (R.queue.length && !R.coach.classList.contains('is-on')) show(R.queue.shift());
}

// La frase en pantalla termina ya: lo que acaba de pasar importa más
export function cutRadio() {
  R.queue.length = 0;
  if (R.left > 0) R.left = 0.01;
}

export function resetRadio() {
  R.queue.length = 0;
  R.left = R.wait = 0;
  R.el.hidden = true;
  R.el.classList.remove('is-on', 'is-out');
}
