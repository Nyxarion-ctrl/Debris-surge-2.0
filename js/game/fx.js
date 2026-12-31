// Quién se rompe y cómo se ve. Cada rotura es una animación horneada propia de su material
// (art/blasts.js) más los trozos de su PROPIO dibujo que salen despedidos (particles.chunkify).
//   (los tóxicos revientan tras su aviso: evento toxicBurst de hazardfx.js)
import { on } from '../core/events.js';
import { chunkify } from './particles.js';
import { blast, blastOf } from './blasts.js';
import { toxicLook } from './hazardfx.js';

// Borde de rotura de los trozos: al rojo, helado o con energía según el material. Las mejoras
// no se trocean (son señales, no chatarra)
const HOT = {
  military: '#fb923c', special: '#67e8f9', ancient: '#c084fc', legendary: '#fde68a',
  h_magma: '#f97316', h_bolide: '#fb923c', h_comet: '#e0f2fe', h_pallasite: '#d9e29a', h_iron: '#fde68a',
  h_volatile: '#ef4444', h_shrapnel: '#e2e8f0', h_splitter: '#fb923c', h_chunk: '#fb923c', h_energy: '#67e8f9',
};
const hotOf = (e) => HOT[e.id] ?? HOT[e.kind] ?? (e.kind === 'toxic' ? toxicLook(e.id)?.drop : null);
function breakApart(e) {
  if (e.kind === 'pu' || e.kind === 'hulk' || e.kind === 'unstable') return;
  chunkify(e, { hot: hotOf(e), speed: e.kind === 'meteor' ? 0.27 : 0.2 });
}
const at = (id, e, o) => blast(id, e.x, e.y, { r: e.r, vx: e.vx, vy: e.vy, ...o });
function shatter(e) {
  if (e.kind === 'pu') return at('gain', e, { color: e.color, k: 0.8 });
  // el casco se parte (hulkBreak) y el núcleo estalla (explode): su efecto llega aparte
  if (e.kind === 'hulk' || e.kind === 'unstable') return;
  if (e.id !== 'h_binary') breakApart(e); // el binario no se trocea: se separa en sus dos cuerpos (hazardfx.js)
  at(blastOf(e.d?.type ?? e.type ?? { id: e.id }, e.kind), e);
}

export function initFx() {
  // golpe al casco: el abanico sale hacia atrás, por donde vino
  on('hulkCrack', (e) => blast(e.stage >= 2 ? 'hulkCrack2' : 'hulkCrack', e.x, e.y, { rot: e.a + Math.PI }));
  // (contra el planeta, la columna es de planethit.js)
  on('hulkBreak', (e) => blast(e.mode === 'impact' ? 'hulk_frag' : 'hulkBreak', e.x, e.y, { r: (e.r / 0.029) * 0.015, vx: e.vx, vy: e.vy }));
  on('coreJolt', (e) => blast('coreJolt', e.x, e.y));
  // núcleo: el dibujo mide lo mismo que el alcance real del estallido
  // y su blindaje sale despedido al rojo: son trozos sólidos, golpean lo que encuentran
  on('explode', (e) => {
    blast('coreBlast', e.x, e.y, { R: e.r, a: e.ground ? 0.6 : 1 });
    if (e.d) chunkify({ x: e.x, y: e.y, vx: e.d.vx, vy: e.d.vy, r: e.d.r, rot: e.d.rot, d: e.d }, { hot: '#fb7185', speed: 0.42 });
  });
  // Un tóxico termina su aviso y revienta (contra el planeta solo saltan sus trozos: nube,
  // salpicadura y huella son de planethit.js)
  on('toxicBurst', (e) => (e.ground ? breakApart(e) : shatter(e)));
  // roto por un choque contra otra pieza sin puntos (chemistry.js)
  on('shatter', shatter);
  on('absorb', (e) => {
    const rare = e.kind === 'legendary' || e.kind === 'ancient' || e.kind === 'oddity';
    blast(rare ? 'gain' : 'absorb', e.x, e.y, { color: e.color });
  });
  // Expulsar: se destruye al cruzar el borde. Un meteoro especial se queda un instante activando
  // su habilidad (hazardfx.js) y el tóxico hasta soltar su peligro: su rotura llega entonces.
  // Desintegrado por una habilidad: sus trozos se consumen en ceniza de luz
  on('expel', (e) => {
    if (e.d?.gone && (e.kind === 'meteor' || e.kind === 'toxic' || e.kind === 'unstable')) {
      breakApart(e);
      return at('ash', e, { color: hotOf(e) ?? e.color });
    }
    if (e.kind === 'meteor' && e.d?.special) return;
    if (e.kind === 'toxic' && e.d) return;
    shatter(e);
  });
  // Barrida por el propio juego (sobrecarga, llegada del jefe): se rompe en el borde sin soltar nada
  on('edge', (e) => {
    if (e.kind === 'pu') return;
    breakApart(e);
    at(e.kind === 'hulk' || e.kind === 'unstable' ? 'ash' : blastOf(e.d.type, e.kind), e, { color: hotOf(e) ?? e.color });
  });
  // Choca contra el planeta: la pieza se rompe EN la superficie; la reacción (destello, onda,
  // chorros, humo y huella) la dibuja planethit.js
  on('impact', (e) => {
    if (e.kind === 'meteor' && e.special) return; // su habilidad es la reacción
    if (e.kind === 'toxic' && e.d) return; // también suelta su peligro (toxicBurst)
    const r0 = Math.hypot(e.x, e.y) || 1;
    const nx = e.x / r0;
    const ny = e.y / r0;
    const R = (e.d?.r ?? 0) * 0.6 + r0;
    breakApart({ ...e, x: nx * R, y: ny * R, vx: nx * 0.3, vy: ny * 0.3 });
  });
}
