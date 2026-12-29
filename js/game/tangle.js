// LA MARAÑA — el jefe hecho con la basura que quedó en el anillo.
//
// Al llegar su oleada, los restos sueltos se juntan en una masa que orbita y va CAYENDO hacia
// el planeta: si llega abajo, −1 vida.
//   1. CORTEZA  cada pieza LANZADA que choca le arranca trozos (que quedan en el anillo y sirven
//      para seguir golpeándola), y la carga y la habilidad de cada nave, a SU manera
//      (config/tangleShips.js). El pulso por sí solo únicamente la aleja del planeta. Lo que la roza
//      sin haber sido lanzado se le pega.
//   2. EL NÚCLEO DESPIERTA  a la mitad atrae la chatarra suelta para rehacerse.
//   3. GOLPE FINAL  con el núcleo destapado hacen falta 3 impactos: se agrieta y estalla, con
//      un remate propio de cada nave.
//
// ATAQUES (config: waves.tangle.atk). Todo lo MAGENTA es suyo y hace daño:
//   LATIGAZO  marca una línea hacia la nave y la cruza con un cable: quien siga en ella, −1 vida.
//   TROZO     desde la 2.ª aparición (en La Cacería, desde la 1.ª): escupe una pieza que rodea el anillo y cae al planeta. El
//             pulso (o cualquier pieza lanzada) la desvía; devuelta a la masa hace más daño.
// Cada aparición ataca más seguido y avisa menos, hasta un límite que siempre deja reaccionar.
// Además se enfurece al ir perdiendo y, desde la 3.ª, el latigazo es doble uno sí y uno no. En
// La Cacería ataca aún más seguido (waves.tangle.hunt.atk).
//
// Mientras dura no hay meteoros ni tóxicos: una sola cosa que vigilar (waves.js la lanza y
// decide el final: 'bossDown' o 'bossEscape').
//
// ASPECTO (lookOf): la primera es siempre la misma; después cada aparición es distinta. El núcleo
// EVOLUCIONA (blanco → dorado → eclipse → eclipse agrietado) y la forma de la basura y el segundo
// color de los cables se sortean con una fórmula, así que no se acaban. El magenta no cambia:
// es su seña y la de sus ataques. Todo se hornea al formarse: no añade nada por fotograma.
//
// Dibujo, de abajo arriba: resplandor · cables sueltos que se mecen · piezas de dentro · NÚCLEO
// VIVO (una esfera de energía con su anillo de contención roto, que se va destapando al
// romperla) · corteza · bordes al rojo cuando cae. Todo va HORNEADO en capas que giran a
// distinto ritmo y solo se rehacen al perder o ganar un trozo: por fotograma son 6 imágenes
// (7 con los bordes al rojo) y ningún trazo, igual en PC y en celular. Un ataque añade 2 o 3
// imágenes mientras dura (la línea y el cable son una tira horneada una vez por combate).
import { onRebake } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { DV } from '../core/state.js';
import { spawn, pickOf, matOf } from './entities.js';
import { launch } from './orbital.js';
import { newChain, damage, bonus } from './scoring.js';
import { tangleShip } from '../config/tangleShips.js';
import { TAU, attract } from './physics.js';
import { debrisSprite, SPRITE_PAD, glowDot } from './sprites.js';
import { burst, ring, cloud, popup, shard } from './particles.js';
import { mod } from './modifiers.js';

const T = B.waves.tangle;
const HUNT = { ...T.atk, ...T.hunt.atk }; // ataques en La Cacería
const GEO = B.geo;
const LID = 4; // piezas que tapan el núcleo al empezar
const GOLD = Math.PI * (3 - Math.sqrt(5));
// segundo color de los cables: ninguno es de un peligro ni del jugador (verde, naranja, cian)
const WIRE = ['#f59e0b', '#e2e8f0', '#8b5cf6', '#ef4444', '#fde047', '#3b82f6'];
const LIGHT = ['#ffffff', '#fde68a', '#fecdd3']; // luz que sale por las grietas del último núcleo
const CAGE = [['#64748b', '#cbd5e1'], ['#b91c1c', '#fca5a5'], ['#a16207', '#fde68a'], ['#27272a', '#fb7185']];
let last = { wire: 0, n: 0 }; // aspecto anterior: nunca sale igual dos veces seguidas
let G = null;
let cv = null; // capas horneadas: [dentro, corteza, cables, bordes al rojo]
const HOT = '#ff2e7e'; // el color de La Maraña
let strip = null; // tiras horneadas del latigazo: [aviso, cable]
let core = null; // núcleo: { px, ball, cage } (una vez por tamaño de pantalla)

export const tangleLeft = (g) => (g.tangle ? Math.max(0, g.tangle.items.length - T.core) + g.tangle.hp : 0);

// BLANCO para las armas de las naves (cargo/, abilities.js): se comporta como una pieza más a
// la que apuntar. null si no hay masa que golpear
export function proxOf(g) {
  const K = g?.tangle;
  if (!K || K.form < 1 || K.done) return null;
  const p = K.prox;
  p.x = K.x;
  p.y = K.y;
  p.r = K.R * 0.86;
  p.vx = p.vy = p.pushT = 0;
  return p;
}
// Puntos dentro de la masa (rayos y luz que saltan de trozo en trozo)
export function proxPath(g, n) {
  const K = g.tangle;
  const out = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = at(K, (Math.random() * K.items.length) | 0);
    out.push({ x, y });
  }
  return out;
}

// Impacto del arma de la nave en (x, y). k: potencia de ese impacto (1 = la normal de su carga)
export function strike(g, x, y, k = 1, chain = 0) {
  const K = g.tangle;
  if (!K || K.done || K.form < 1) return;
  const S = tangleShip(g.skin);
  const c = g.skin.colors;
  const w = ((g.touch && S.wTouch) || S.w) * k;
  K.hit = Math.max(K.hit, 0.6);
  burst(x, y, c.a, g.touch ? 2 : 4, 0.24, 0.008, 0.35);
  if (S.how === 'jam') {
    K.stickT = 3; // paralizada: no atrapa piezas
    K.jam = 0.5;
  } else if (S.how === 'rewind') K.r = Math.min(K.r0, K.r + 0.0022);
  if (S.how === 'quill') {
    // las plumas se clavan y estallan juntas medio segundo después
    K.quill += w;
    if (K.quillT <= 0) K.quillT = 0.5;
    return;
  }
  wound(w, x, y, chain);
}
// Suma daño; cada unidad entera arranca un trozo (o agrieta el núcleo si ya está destapado)
function wound(w, x, y, chain) {
  const K = G.tangle;
  K.sum += w * mod(G, 'cut') * (K.wake > 0 ? T.shell : 1); // cut: «Cortacables» (taller)
  const n = Math.floor(K.sum);
  if (n < 1) return;
  K.sum -= n;
  const S = tangleShip(G.skin);
  tear(n, x, y, chain || newChain(G), S.how === 'melt' || S.how === 'eat' ? S.how : '');
}

export function initTangle(g) {
  G = g;
  on('pulse', (e) => {
    const k = G.tangle;
    if (!k || k.form < 1) return;
    const d = Math.hypot(k.x - e.x, k.y - e.y);
    if (d > e.r * 0.62 + k.R * 0.5) return;
    k.r = Math.min(k.r0, k.r + T.lift); // la aleja un poco del planeta (romperla, no)
    k.hit = Math.max(k.hit, 0.35);
  });
}

const roll = (n, not) => { // al azar entre 0 y n − 1, distinto de `not`
  const i = Math.floor(Math.random() * (n - 1));
  return i >= not ? i + 1 : i;
};
// Aspecto de la aparición j (0 = la primera). n: puntas de la silueta · amp: cuánto salen ·
// ph: hacia dónde apuntan · len, arms, turn: largo, número y sitio de los cables
function lookOf(j) {
  if (!j) {
    last = { wire: 0, n: 0 };
    return { core: 0, wire: WIRE[0], light: LIGHT[0], cage: 0, n: 0, amp: 0, ph: 0, len: 1, arms: 9, turn: 0 };
  }
  const wire = roll(WIRE.length, last.wire);
  const n = 2 + roll(4, last.n - 2); // de 2 (alargada) a 5 (estrella)
  last = { wire, n };
  const core = Math.min(3, j);
  return {
    core, wire: WIRE[wire], n,
    light: LIGHT[Math.floor(Math.random() * LIGHT.length)],
    cage: core < 3 ? 0 : j === 3 ? 1 : 1 + Math.floor(Math.random() * 3),
    amp: 0.56 - n * 0.04 + Math.random() * 0.1, ph: Math.random() * TAU,
    len: 0.8 + Math.random() * 0.4,
    arms: 6 + Math.floor(Math.random() * 6), turn: Math.random() * TAU, // cables sueltos: cuántos y desde dónde
  };
}

// k: número de jefe (1.º, 2.º…): crece con cada uno y con lo sucio que esté el anillo
// hunt: La Cacería (cada una es la siguiente aparición y pesa más lo sucio que esté el anillo)
// size: tamaño fijo y mansa: no cae, no ataca, no se rehace (la de práctica del tutorial)
export function startTangle(g, k, hunt = false, size = 0) {
  const items = [];
  // aparece por un lado (nunca arriba, donde la taparían los avisos)
  const a = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7;
  const j = Math.floor((k - 1) / 2);
  const look = lookOf(j);
  const loose = g.debris.filter((d) => !d.dead && d.type.cat && (d.state === 'orbit' || d.state === 'incoming'));
  const H = T.hunt;
  const fat = loose.length;
  const n = size || (hunt ? Math.min(H.top, H.base + H.grow * j) + Math.min(H.dirt, fat) : Math.min(T.max, T.base + T.grow * (k - 1) + Math.min(T.dirt, loose.length)));
  const r0 = Math.min(GEO.ringOut * 0.98, g.halfW - 0.1);
  const K = (g.tangle = {
    x: Math.cos(a) * r0, y: Math.sin(a) * r0, a, r: r0, r0, R: 0.05, items, n0: n, form: 0,
    spin: [0, 0], hit: 0, stickT: 0, grab: 0, emberT: 0, feedT: 1.2, dirty: true, fall: 0, done: '',
    prox: { type: { id: 'tangle', heavy: true, r: 0.03, color: HOT }, state: 'orbit', dead: false, mass: 9, prox: true },
    sum: 0, quill: 0, quillT: 0, jam: 0, ab: null, // daño acumulado y estado de armas
    wakes: k > 1 ? 2 : 1, wake: 0, room: 0, hp: T.hp, hpT: 0,
    // ataques: j apariciones anteriores · whip/aim: s desde que empezó el aviso (−1 = nada)
    j, look, atk: hunt ? HUNT : T.atk, rage: 0, twice: false, lashN: 1, atkT: hunt ? HUNT.first : T.atk.first, atkN: 0, whip: -1, wa: 0, wl: 0, struck: false, aim: -1, shot: null, sa: 0, sd: 1, sr: 0, su: 0, told: 0,
  });
  // los peligros que quedaran de la oleada anterior salen del anillo (sin puntos): durante el
  // combate solo hay que vigilar la masa
  for (const d of g.debris) {
    if (d.dead || d.type.cat || d.type.pu || (d.state !== 'orbit' && d.state !== 'incoming')) continue;
    const r = Math.hypot(d.x, d.y) || 1;
    d.vx = (d.x / r) * 0.9;
    d.vy = (d.y / r) * 0.9;
    d.noScore = true;
    launch(d, 0, 'overload');
  }
  for (let i = 0; i < n; i++) {
    let d = loose.pop();
    const own = !!d;
    d ??= spawn(g, pickOf(g, 'collect'), false, true);
    if (!d) break;
    // disposición en espiral: compacta y sin huecos con cualquier cantidad
    // (hueco al centro para el núcleo; las últimas lo tapan y son las primeras en saltar)
    const lid = i >= n - LID;
    let u = lid ? (i / LID) * TAU : i * GOLD;
    // silueta: la corteza sale en `n` puntas, más marcadas cuanto más afuera. Se compensa para
    // ocupar lo mismo que la redonda (mismo tamaño de golpe y cabe igual en el celular)
    const f = Math.sqrt(i / n);
    if (look.n && !lid) { // y las piezas se juntan hacia la punta que tengan más cerca
      const e = Math.round((look.n * u + look.ph) / TAU) * TAU;
      u += ((e - look.ph) / look.n - u) * 0.62 * f;
    }
    const q = lid ? 0.0135 * g.ES : (Math.sqrt(i + 3.2) * T.pack * g.ES * (1 + look.amp * f * Math.cos(look.n * u + look.ph))) / (1 + look.amp * 0.8);
    items.push({ type: d.type, variant: d.variant, r: d.r, ox: Math.cos(u) * q, oy: Math.sin(u) * q, rot: d.rot, sx: d.x, sy: d.y, d: own ? 0 : i * 0.02 });
    d.dead = true;
  }
  measure();
  // cae hasta tocar el planeta en T.time segundos (sin contar lo que la alejen los pulsos);
  // cada aparición algo antes, sin bajar nunca de T.timeMin
  K.end = (g.planetR ?? GEO.planetR) + K.R * 0.55;
  K.fall = (r0 - K.end) / (T.timeMin + (T.time - T.timeMin) * 0.7 ** K.j);
  if (size) {
    K.fall = K.wakes = 0;
    K.atkT = K.stickT = Infinity;
  }
  emit('tangleForm', { x: K.x, y: K.y, r: K.R, fat });
}

export function clearTangle() {
  if (G) G.tangle = null;
}
// segundos que faltan para que llegue al planeta (para el HUD)
export const tangleTime = (g) => (g.tangle ? Math.max(0, (g.tangle.r - g.tangle.end) / g.tangle.fall) : 0);

function measure() {
  const K = G.tangle;
  K.R = 0.02;
  for (const p of K.items) K.R = Math.max(K.R, Math.hypot(p.ox, p.oy) + p.r);
  K.dirty = true;
}
// Borde de la masa en la dirección (nx, ny): sigue su silueta mientras le queda corteza, así los
// golpes chocan donde se ve basura
function rim(K, nx, ny) {
  const L = K.look;
  if (!L.n) return K.R;
  const k = Math.min(1, Math.max(0, (K.items.length / K.n0 - 0.4) * 2.5));
  return K.R * (1 - ((k * L.amp) / (1 + L.amp)) * (1 - Math.cos(L.n * (Math.atan2(ny, nx) - K.spin[1]) + L.ph)) * 0.8);
}
const layerOf = (i) => (i < T.inner ? 0 : 1);
const OUT = [0, 0];
function at(K, i) {
  const p = K.items[i];
  const a = K.spin[layerOf(i)];
  const c = Math.cos(a);
  const s = Math.sin(a);
  OUT[0] = K.x + p.ox * c - p.oy * s;
  OUT[1] = K.y + p.ox * s + p.oy * c;
  return OUT;
}

// Arranca n trozos por el lado del golpe (fx, fy). gone: 'melt' o 'eat' = no vuelven al anillo
function tear(n, fx, fy, chain, gone = '') {
  const K = G.tangle;
  if (!K || K.done) return;
  if (K.items.length <= T.core) return crack(fx, fy);
  for (let q = 0; q < n && K.items.length > T.core; q++) {
    let best = -1;
    let bd = Infinity;
    // solo la capa de fuera (los últimos en pegarse), la más cercana al golpe
    for (let i = Math.max(0, K.items.length - 9); i < K.items.length; i++) {
      const [x, y] = at(K, i);
      const d = Math.hypot(x - fx, y - fy);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    const [x, y] = at(K, best);
    const [p] = K.items.splice(best, 1);
    if (gone) {
      // fundida (ascuas que caen) o tragada (chispas hacia la nave)
      const s = G.sat;
      const q2 = G.touch ? 3 : 7;
      if (gone === 'melt') burst(x, y, '#fb923c', q2, 0.16, 0.011, 0.6);
      else burst(x, y, '#c084fc', q2, 0.05, 0.01, 0.4, (s.x - x) * 1.8, (s.y - y) * 1.8);
      continue;
    }
    const d = spawn(G, p.type, true, true);
    if (!d) continue;
    d.variant = p.variant;
    d.r = p.r;
    d.x = x;
    d.y = y;
    const L = Math.hypot(x - K.x, y - K.y) || 1;
    const r = Math.hypot(x, y) || 1;
    // salta hacia fuera de la masa y del planeta: queda en el anillo, a mano para lanzarla
    d.vx = ((x - K.x) / L) * 0.16 + (x / r) * 0.1;
    d.vy = ((y - K.y) / L) * 0.16 + (y / r) * 0.1;
    d.bornT = G.t;
    d.torn = G.t;
    launch(d, chain, 'tangle');
    d.pushT = 0.5;
    burst(x, y, p.type.color, G.touch ? 2 : 5, 0.22, 0.008, 0.4);
  }
  K.hit = 1;
  bonus(G, T.pts * n);
  measure();
  emit('clank', { x: K.x, y: K.y });
  emit('tangleHit', { x: fx, y: fy, n, left: tangleLeft(G) });
  const share = (K.items.length - T.core) / (K.n0 - T.core);
  if (K.items.length <= T.core) {
    // corteza deshecha: queda el núcleo al aire
    K.wake = 0;
    K.hpT = 0.7;
    ring(K.x, K.y, '#ff8ab8', 0.02, 0.6, 0.5, 0.008);
    emit('tangleBare', { x: K.x, y: K.y });
  } else if (K.wakes > 0 && share <= (K.wakes === 2 ? 0.66 : 0.42)) {
    K.wakes--;
    K.wake = T.wakeT;
    K.room = T.regain;
    K.wakeT = 0;
    emit('tangleWake', { x: K.x, y: K.y });
  }
}

// Impacto en el núcleo destapado
function crack(x, y) {
  const K = G.tangle;
  if (K.hpT > 0) return;
  K.hpT = T.hpGap;
  K.hit = 1;
  K.r = Math.min(K.r0, K.r + 0.012);
  bonus(G, T.pts * 3);
  ring(K.x, K.y, '#ffe4ef', 0.02, 0.5, 0.35, 0.007);
  burst(x, y, '#ff9ec4', G.touch ? 5 : 10, 0.4, 0.009, 0.5);
  emit('tangleHit', { x, y, n: 3, left: K.hp - 1, core: true });
  if (--K.hp <= 0) finish('down');
}

// REMATE de cada nave: cómo estalla el núcleo según quién lo vence
function finale(x, y) {
  const c = G.skin.colors;
  const lite = G.touch ? 0.6 : 1; // celular: mismas formas con menos chispas
  const n = (k) => Math.round(k * lite);
  const fan = (k, size, col, shape, v, life = 1) => {
    for (let i = 0; i < n(k); i++) {
      const a = (i / n(k)) * TAU + Math.random() * 0.2;
      shard(x + Math.cos(a) * 0.02, y + Math.sin(a) * 0.02, Math.cos(a) * v, Math.sin(a) * v, size, i % 3 ? col : c.b, shape, life, false);
    }
  };
  ring(x, y, c.a, 0.02, 0.95, 0.55, 0.011);
  burst(x, y, '#ffffff', 1, 0.001, 0.12, 0.16);
  switch (tangleShip(G.skin).how) {
    case 'melt': // se derrite: llamarada y humo
      burst(x, y, '#fb923c', n(30), 0.5, 0.016, 0.8);
      cloud(x, y, 0, 0, 0.03, 0.16, '#7c2d12', 1.3, 0.45);
      ring(x, y, '#fde68a', 0.02, 0.6, 0.6, 0.02);
      break;
    case 'pierce': { // partido en dos por la línea del disparo
      const a = Math.atan2(y - G.sat.y, x - G.sat.x);
      for (const s of [-1, 1]) {
        const vx = -Math.sin(a) * s * 0.28;
        const vy = Math.cos(a) * s * 0.28;
        burst(x, y, c.b, n(14), 0.12, 0.012, 0.8, vx, vy);
      }
      for (let i = -6; i <= 6; i++) burst(x + Math.cos(a) * i * 0.035, y + Math.sin(a) * i * 0.035, '#ecfeff', 1, 0.01, 0.02, 0.35);
      break;
    }
    case 'refract': // se vuelve cristal y se rompe en esquirlas
      fan(22, 0.014, c.a, 'tri', 0.42, 1.2);
      ring(x, y, c.b, 0.02, 0.6, 0.5, 0.005);
      break;
    case 'rewind': // tres ondas, como el tictac, que se cierran a destiempo
      for (let i = 0; i < 3; i++) ring(x, y, i % 2 ? c.b : '#e0f2fe', 0.03 + i * 0.05, 0.35 + i * 0.2, 0.5 + i * 0.15, 0.006);
      for (let i = 0; i < 12; i++) burst(x + Math.cos((i / 12) * TAU) * 0.12, y + Math.sin((i / 12) * TAU) * 0.12, c.a, 1, 0.02, 0.018, 0.4 + i * 0.05);
      break;
    case 'bite': // el enjambre lo despedaza: seis tajos
      for (let i = 0; i < 6; i++) burst(x, y, i % 2 ? c.a : c.b, n(6), 0.08, 0.011, 0.6, Math.cos((i / 6) * TAU) * 0.35, Math.sin((i / 6) * TAU) * 0.35);
      break;
    case 'jam': // sobrecarga eléctrica: descargas hacia fuera
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + Math.random();
        emit('tangleArc', { pts: [{ x, y }, { x: x + Math.cos(a) * 0.12, y: y + Math.sin(a) * 0.12 }, { x: x + Math.cos(a + 0.4) * 0.24, y: y + Math.sin(a + 0.4) * 0.24 }] });
      }
      burst(x, y, c.b, n(18), 0.6, 0.009, 0.45);
      break;
    case 'eat': // implosión: todo cae hacia el centro y desaparece
      for (let i = 0; i < n(18); i++) {
        const a = (i / n(18)) * TAU;
        burst(x + Math.cos(a) * 0.17, y + Math.sin(a) * 0.17, i % 2 ? c.a : c.b, 1, 0.01, 0.014, 0.42, -Math.cos(a) * 0.38, -Math.sin(a) * 0.38);
      }
      break;
    case 'quill': // lluvia de plumas de luz
      fan(18, 0.012, c.a, 'feather', 0.26, 1.7);
      break;
    case 'scatter': // tres explosiones encadenadas
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        burst(x + Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, i ? '#fb923c' : '#fde047', n(12), 0.45, 0.014, 0.6);
        ring(x + Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, c.flame, 0.01, 0.5, 0.35, 0.007);
      }
      break;
    default: // red: sale disparado en abanico
      burst(x, y, c.a, n(16), 0.6, 0.012, 0.6);
      burst(x, y, c.b, n(12), 0.4, 0.012, 0.7);
  }
}

function finish(how) {
  const K = G.tangle;
  if (K.done) return;
  K.done = how;
  dropShot(K);
  const { x, y } = K;
  const chain = newChain(G);
  // al caer entera, casi todo se consume en el impacto: soltar sus ~30 piezas juntas las hacía
  // chocar unas con otras y triplicaba el dibujo durante medio segundo
  const hunt = !!G.modeCfg.hunt && how === 'down';
  const keep = K.items.slice(-(hunt ? T.hunt.debris : T.debris));
  for (const [i, p] of keep.entries()) {
    const d = spawn(G, p.type, true, true);
    if (!d) break;
    const a = (i / keep.length) * TAU + Math.random() * 0.4; // repartidas: no salen amontonadas
    d.variant = p.variant;
    d.r = p.r;
    d.x = x + p.ox;
    d.y = y + p.oy;
    // al caer, los restos rebotan hacia fuera; al vencerla, salen en todas direcciones
    const r = Math.hypot(d.x, d.y) || 1;
    const v = hunt ? T.hunt.out : how === 'down' ? 0.45 : 0.3;
    d.vx = Math.cos(a) * v * 0.6 + (d.x / r) * v;
    d.vy = Math.sin(a) * v * 0.6 + (d.y / r) * v;
    d.bornT = G.t;
    launch(d, how === 'down' ? chain : 0, 'tangle');
  }
  if (how === 'down') {
    finale(x, y);
    popup(x, y - 0.05, '✦', '#fde68a', 24);
    emit('tangleBreak', { x, y });
  } else {
    const r = Math.hypot(x, y) || 1;
    const px = (x / r) * (G.planetR ?? GEO.planetR);
    const py = (y / r) * (G.planetR ?? GEO.planetR);
    // columna, onda y cráter: planethit.js
    burst(px, py, '#fb923c', G.touch ? 14 : 24, 0.45, 0.012, 0.7);
    emit('tangleFall', { x: px, y: py });
    damage(G, px, py, true);
  }
}

// Devuelve '' mientras sigue · 'down' vencida · 'fall' llegó al planeta
export function tickTangle(g, dt, feed) {
  const K = g.tangle;
  if (!K) return 'down';
  if (K.done) {
    g.tangle = null;
    return K.done;
  }
  const ts = dt * Math.max(0.35, mod(g, 'time'));
  K.spin[0] -= ts * 0.5;
  K.spin[1] += ts * 0.32;
  K.hit = Math.max(0, K.hit - dt * 3.5);
  K.grab = Math.max(0, K.grab - dt * 2.2);
  if (K.form < 1) {
    K.form = Math.min(1, K.form + dt / T.formT);
    if (K.form === 1) {
      K.dirty = true;
      K.hit = 1;
      ring(K.x, K.y, '#f59e0b', 0.02, 0.5, 0.45, 0.007);
    }
    return '';
  }
  K.hpT -= dt;
  K.jam = Math.max(0, K.jam - dt);
  const hold = abilityTick(g, dt);
  if (K.done) return '';
  if (K.quillT > 0 && (K.quillT -= dt) <= 0) {
    ring(K.x, K.y, g.skin.colors.a, 0.02, 0.5, 0.35, 0.006);
    const w = K.quill;
    K.quill = 0;
    wound(w, g.sat.x, g.sat.y, 0);
    if (K.done) return '';
  }
  // EL NÚCLEO DESPIERTA: tira de toda la chatarra suelta que tenga cerca
  if (K.wake > 0) {
    K.wake -= dt;
    if ((K.wakeT -= dt) <= 0) {
      K.wakeT = 0.45;
      ring(K.x, K.y, HOT, T.wakeR * 0.8, -T.wakeR * 1.4, 0.5, 0.006); // onda hacia dentro
    }
    for (const d of g.debris) {
      if (d.dead || d.state !== 'orbit' || !d.type.cat || d.pushT > 0 || d.spit === 1) continue;
      if (Math.hypot(d.x - K.x, d.y - K.y) < T.wakeR) attract(d, K.x, K.y, T.pull, dt);
    }
  }
  if (!hold) K.r -= K.fall * ts;
  K.a += (T.spin * GEO.ringOut * ts) / Math.max(0.16, K.r);
  K.x = Math.cos(K.a) * K.r;
  K.y = Math.sin(K.a) * K.r;
  if (K.r <= K.end) {
    finish('fall');
    return '';
  }
  // al entrar en la zona baja se desprenden ascuas por detrás de la caída
  if (heat(K) > 0.15 && (K.emberT -= dt) <= 0) {
    K.emberT = 0.16;
    const a = K.a + (Math.random() - 0.5) * 1.5;
    burst(K.x + Math.cos(a) * K.R * 0.85, K.y + Math.sin(a) * K.R * 0.85, Math.random() < 0.5 ? '#fb923c' : '#fde047', 1, 0.12, 0.009, 0.55, Math.cos(K.a) * 0.1, Math.sin(K.a) * 0.1);
  }
  attacks(g, K, ts, hold);
  if (K.done || g.phase !== 'playing') return '';
  // munición: chatarra que sigue llegando, con aforo
  if ((K.feedT -= dt) <= 0) {
    // en celular vertical las piezas entran desde más lejos: llegan más seguidas para que no
    // falte munición
    K.feedT = g.portrait ? T.feedTouch : T.feed;
    if (feed() < T.ring + (g.portrait ? 4 : 0)) spawn(g, pickOf(g, 'collect'));
  }
  K.stickT -= dt;
  for (const d of g.debris) {
    if (d.dead || d.state !== 'orbit' || d.spit === 1 || (d.torn && g.t - d.torn < 0.7)) continue;
    const dx = d.x - K.x;
    const dy = d.y - K.y;
    const D = Math.hypot(dx, dy) || 1e-6;
    if (D > K.R * 0.88 + d.r) continue;
    const nx = dx / D;
    const ny = dy / D;
    const edge = rim(K, nx, ny);
    if (D > edge * 0.88 + d.r) continue;
    const vn = -(d.vx * nx + d.vy * ny); // velocidad de choque
    if (d.pushT > 0 && d.chain && vn > T.hitV) {
      // pieza lanzada por el jugador: arranca más cuanto más rápida y pesada
      const n = 1 + (vn > T.hardV ? 1 : 0) + (matOf(d) !== 'metal' ? 1 : 0) + (d.spit ? T.atk.back : 0);
      if (d.spit) {
        d.spit = 0;
        emit('tangleBack', { x: d.x, y: d.y }); // su propio trozo, devuelto
        ring(d.x, d.y, HOT, 0.02, 0.6, 0.4, 0.008);
      }
      d.vx += nx * vn * 1.5;
      d.vy += ny * vn * 1.5;
      d.torn = g.t;
      // «Cortacables»: la fracción de más se acumula hasta valer un trozo
      K.sum += n * (mod(g, 'cut') - 1);
      const more = Math.floor(K.sum);
      K.sum -= more;
      tear(n + more, d.x, d.y, d.chain);
      if (K.done) return '';
    } else if (d.type.cat && d.pushT <= 0 && K.items.length > T.core && (K.wake > 0 ? K.room-- > 0 : K.stickT <= 0) && K.items.length < K.n0) {
      // suelta y lenta: se le pega
      K.stickT = T.stick;
      const c = Math.cos(-K.spin[1]);
      const s = Math.sin(-K.spin[1]);
      const q = edge * 0.9;
      // el cable que la atrapa se tensa y chispea
      burst(d.x, d.y, '#ff8ab8', 6, 0.2, 0.007, 0.35);
      burst(d.x, d.y, '#ffffff', 2, 0.1, 0.01, 0.18);
      K.grab = 1;
      K.items.push({ type: d.type, variant: d.variant, r: d.r, ox: (nx * c - ny * s) * q, oy: (nx * s + ny * c) * q, rot: d.rot });
      d.dead = true;
      measure();
    } else {
      // rebota sin más
      d.x = K.x + nx * (edge * 0.88 + d.r);
      d.y = K.y + ny * (edge * 0.88 + d.r);
      if (vn > 0) {
        d.vx += nx * vn * 1.3;
        d.vy += ny * vn * 1.3;
      }
    }
  }
  // la nave no se daña: la masa la aparta
  const s = g.sat;
  const sx = s.x - K.x;
  const sy = s.y - K.y;
  const D = Math.hypot(sx, sy) || 1e-6;
  const min = rim(K, sx / D, sy / D) * 0.8 + B.sat.r * g.ES;
  if (D < min && !(g.ability && tangleShip(g.skin).ab.through)) {
    s.x = K.x + (sx / D) * min;
    s.y = K.y + (sy / D) * min;
  }
  return '';
}

// ─── ataques ───
const lim = ([a, b], j) => a + b * T.atk.ease ** j;
// El trozo en vuelo deja de ser una amenaza (la masa cayó o se rompió)
function dropShot(K) {
  const d = K.shot;
  K.shot = null;
  if (d && !d.dead && d.spit === 1) {
    d.spit = 0;
    d.ballistic = false;
  }
}
// Se enfurece al perder media corteza (1) y con el núcleo destapado (2). No se calma
function fury(K) {
  const now = K.items.length <= T.core ? 2 : K.items.length - T.core <= (K.n0 - T.core) / 2 ? 1 : 0;
  if (now <= K.rage) return;
  K.rage = now;
  ring(K.x, K.y, HOT, K.R, 0.7, 0.45, 0.009);
}
function attacks(g, K, ts, hold) {
  const A = K.atk;
  const m = g.touch ? A.touch : A.desk;
  if (K.shot && (K.shot.dead || K.shot.spit !== 1)) K.shot = null;
  if (K.shot && !K.shot.frozen) fly(K, ts, lim(m.fly, K.j));
  if (K.atkT < Infinity) fury(K);
  if (hold) return; // tiempo detenido o prisma: no puede atacar
  if (K.jam > 0) ts *= 0.4; // paralizada por los rayos de Volt: ataca más lento
  const warn = lim(m.warn, K.j);
  if (K.whip >= 0) lash(g, K, ts, warn);
  if (K.done || g.phase !== 'playing') return;
  if (K.aim >= 0 && (K.aim += ts) >= warn) spit(g, K);
  // al despertar tira de la chatarra: la primera vez (y siempre en táctil) no ataca a la vez.
  // En La Cacería no hay pausa
  if (A.rest && K.wake > 0 && (g.touch || !K.j)) return;
  K.atkT -= ts * (K.rage ? A.rage[K.rage - 1] : 1);
  if (K.whip >= 0 || K.aim >= 0 || (K.shot && g.touch)) {
    K.atkT = Math.max(K.atkT, A.calm); // siempre queda un respiro al terminar
    return;
  }
  if (K.atkT > 0) return;
  K.atkT = lim(g.touch ? A.gap.touch : A.gap.desk, K.j);
  const n = K.atkN++;
  // (nunca gasta el último trozo de corteza: el núcleo solo lo destapa el jugador)
  const can = K.j >= A.spitFrom && K.items.length > T.core + 1 && !K.shot;
  const throws = can && n % 2 === 1;
  if (throws) {
    K.aim = 0;
    K.sd = Math.random() < 0.5 ? -1 : 1;
    if (!(K.told & 2)) emit('tangleSpit', { x: K.x, y: K.y });
    K.told |= 2;
  }
  if (!throws || (K.j >= m.both && n % 4 === 3)) {
    K.twice = K.j >= A.twice && !throws && (++K.lashN) % 2 === 0; // uno sí, uno no
    takeAim(g, K);
    if (!(K.told & 1)) emit('tangleAim', { x: K.x, y: K.y });
    K.told |= 1;
  }
  emit('tangleWarn', { x: K.x, y: K.y });
}
// la línea se fija al empezar el aviso: basta con salirse de ella
function takeAim(g, K) {
  K.whip = 0;
  K.struck = false;
  K.wa = Math.atan2(g.sat.y - K.y, g.sat.x - K.x);
  K.wl = Math.hypot(g.sat.x - K.x, g.sat.y - K.y) + T.atk.reach;
}
// Latigazo: aviso y, al acabar, el cable cruza la línea durante A.lash s
function lash(g, K, ts, warn) {
  const A = T.atk;
  const before = K.whip < warn;
  K.whip += ts;
  if (K.whip < warn) return;
  if (before) emit('tangleWhip', { x: K.x, y: K.y });
  if (K.whip > warn + A.lash) {
    K.whip = -1;
    if (!K.struck) emit('tangleMiss', { x: K.x, y: K.y }); // latigazo esquivado
    if (K.twice && !K.struck) { // doble: el segundo, a donde te moviste (si ya acertó, perdona)
      K.twice = false;
      takeAim(g, K);
      emit('tangleWarn', { x: K.x, y: K.y });
    }
    return;
  }
  if (K.struck) return;
  const s = g.sat;
  const c = Math.cos(K.wa);
  const n = Math.sin(K.wa);
  const along = (s.x - K.x) * c + (s.y - K.y) * n;
  const off = Math.abs((s.y - K.y) * c - (s.x - K.x) * n);
  if (along < 0 || along > K.wl || off > A.w * g.ES + B.sat.r * g.ES * 0.8) return;
  K.struck = true;
  burst(s.x, s.y, HOT, g.touch ? 6 : 12, 0.4, 0.01, 0.45);
  damage(g, s.x, s.y);
}
// Escupe el trozo de fuera más cercano a la salida: rodea el anillo y cae al otro lado
function spit(g, K) {
  K.aim = -1;
  if (K.items.length <= T.core) return;
  const [p] = K.items.splice(K.items.length - 1, 1);
  measure();
  const d = spawn(g, p.type, true, true);
  if (!d) return;
  d.variant = p.variant;
  d.r = p.r;
  d.x = K.x;
  d.y = K.y;
  d.vx = d.vy = 0;
  d.spit = 1;
  d.ballistic = true; // sin gravedad ni órbita: lo lleva fly()
  d.pushT = 0;
  K.shot = d;
  K.sa = K.a;
  K.sr = K.r;
  K.su = 0;
  K.hit = Math.max(K.hit, 0.5);
  emit('tangleShot', { x: K.x, y: K.y });
}
// Recorrido del trozo: su sitio en el tramo u (0 en la masa, 1 en el planeta)
function fly(K, ts, T0) {
  const d = K.shot;
  const u = Math.min(1, (K.su += ts / T0));
  const rp = G.planetR;
  const top = Math.min(GEO.ringOut, G.halfW - 0.05); // sin salirse de la pantalla
  const r = Math.min(top, K.sr + (rp - K.sr) * u ** 2.2 + 0.06 * Math.sin(Math.PI * u));
  const a = K.sa + K.sd * T.atk.turn * u;
  const x = Math.cos(a) * r;
  const y = Math.sin(a) * r;
  if (ts > 0) {
    d.vx = (x - d.x) / ts;
    d.vy = (y - d.y) / ts;
    const v = Math.hypot(d.vx, d.vy);
    if (v > 0.6) {
      d.vx *= 0.6 / v;
      d.vy *= 0.6 / v;
    }
  }
  d.x = x;
  d.y = y;
}

// La habilidad de la nave contra la masa (config/tangleShips.js · ab). Los drones de Warden y los
// misiles de Titan ya la eligen como blanco solos (abilities.js) y llegan por strike().
// Devuelve true mientras le detiene la caída
function abilityTick(g, dt) {
  const K = g.tangle;
  const A = tangleShip(g.skin).ab;
  const D = Math.hypot(g.sat.x - K.x, g.sat.y - K.y) - K.R;
  if (!g.ability) {
    if (K.ab && A.end && K.ab.held) {
      // al reanudarse el tiempo o cerrarse el prisma, lo retenido se suelta de golpe
      ring(K.x, K.y, g.skin.colors.a, 0.02, 0.7, 0.45, 0.008);
      hurt(g, A.end);
    }
    K.ab = null;
    return false;
  }
  K.ab ??= { t: 0, n: 0, held: false };
  const s = K.ab;
  s.t += dt;
  if (D > (A.range ?? 0)) return false;
  if (A.hold) {
    s.held = true;
    return true;
  }
  if (A.start && !s.n && s.t > 0.12) {
    s.n = 1;
    hurt(g, A.start);
  } else if (A.every && s.n < (A.max ?? Infinity) && s.t >= (s.n + 1) * A.every) {
    s.n++;
    if (tangleShip(g.skin).how === 'jam') emit('tangleArc', { pts: [{ x: g.sat.x, y: g.sat.y }, ...proxPath(g, 2)] });
    hurt(g, A.n);
  }
  return false;
}
function hurt(g, n) {
  const how = tangleShip(g.skin).how;
  burst(g.tangle.x, g.tangle.y, g.skin.colors.a, 5, 0.3, 0.009, 0.4);
  g.tangle.sum += n * mod(g, 'cut') * (g.tangle.wake > 0 ? T.shell : 1);
  const k = Math.floor(g.tangle.sum);
  if (k < 1) return;
  g.tangle.sum -= k;
  tear(k, g.sat.x, g.sat.y, newChain(g, B.score.abilityCap), how === 'melt' || how === 'eat' ? how : '');
}

// ─── dibujo ───
// 0 arriba · 1 a punto de tocar el planeta
const lowOf = (K) => 1 - Math.max(0, Math.min(1, (K.r - K.end) / (K.r0 - K.end)));
const heat = (K) => Math.max(0, (lowOf(K) - 0.45) / 0.55);
const layer = (n) => Object.assign(document.createElement('canvas'), { width: n, height: n });

// NÚCLEO: esfera de energía (ball) y anillo de contención roto (cage), que gira aparte
function bakeCore(px, ES, look) {
  const R = 0.03 * ES;
  const n = Math.max(16, Math.ceil(R * 1.55 * 2 * px));
  const make = (draw) => {
    const c = layer(n);
    const g = c.getContext('2d');
    g.translate(n / 2, n / 2);
    g.scale(n / 3.1, n / 3.1); // 1 = radio de la esfera
    g.lineCap = 'round';
    draw(g);
    return c;
  };
  const orb = (crk) => make((g) => {
    let gr = g.createRadialGradient(0, 0, 0.6, 0, 0, 1.5); // halo pegado a la esfera
    gr.addColorStop(0, 'rgba(255,46,126,.75)');
    gr.addColorStop(1, 'rgba(255,46,126,0)');
    g.fillStyle = gr;
    g.fillRect(-1.55, -1.55, 3.1, 3.1);
    const dark = look.core > 1;
    gr = dark ? g.createRadialGradient(0, 0, 0, 0, 0, 1) : g.createRadialGradient(-0.12, -0.14, 0, 0, 0, 1);
    for (const [p, c] of dark
      // eclipse: centro negro y corona encendida
      ? [[0, '#050003'], [0.52, '#14010b'], [0.66, '#9d174d'], [0.78, HOT], [0.88, '#ffe4ef'], [1, HOT]]
      : look.core
        ? [[0, '#fffbeb'], [0.2, '#fde047'], [0.36, '#f59e0b'], [0.58, HOT], [0.84, '#9d174d'], [1, '#3b0620']]
        : [[0, '#ffffff'], [0.22, '#ffe4ef'], [0.5, HOT], [0.8, '#9d174d'], [1, '#3b0620']]) gr.addColorStop(p, c);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 0.96, 0, TAU);
    g.fill();
    // vetas de plasma que se enroscan hacia el centro
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = i * GOLD;
      g.strokeStyle = dark ? (i % 3 ? 'rgba(255,46,126,.4)' : 'rgba(255,138,184,.55)') : i % 3 ? 'rgba(255,190,215,.5)' : look.core ? 'rgba(255,247,200,.95)' : 'rgba(255,255,255,.75)';
      g.lineWidth = (i % 3 ? 0.035 : 0.055) * (look.core === 1 ? 1.5 : 1);
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86);
      g.bezierCurveTo(Math.cos(a + 0.7) * 0.72, Math.sin(a + 0.7) * 0.72, Math.cos(a + 1.5) * 0.45, Math.sin(a + 1.5) * 0.45, Math.cos(a + 2.3) * 0.18, Math.sin(a + 2.3) * 0.18);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(255,228,239,.8)';
    g.lineWidth = 0.04;
    g.beginPath();
    g.arc(0, 0, 0.95, 0, TAU);
    g.stroke();
    // grietas: una por cada impacto recibido, con la luz escapando
    // (el último núcleo ya llega agrietado)
    for (let i = 0; i < crk * 3 + (look.core > 2 ? 4 : 0); i++) {
      const a0 = i * 2.1 + 0.5;
      const pts = [];
      for (let k = 0; k <= 4; k++) pts.push([Math.cos(a0 + (k % 2 ? 0.16 : -0.1)) * (0.98 - k * 0.2), Math.sin(a0 + (k % 2 ? 0.16 : -0.1)) * (0.98 - k * 0.2)]);
      for (const [w, col] of [[0.12, '#3b0620'], [look.core > 2 ? 0.075 : 0.05, look.core > 2 ? look.light : '#fef9c3']]) {
        g.lineWidth = w;
        g.strokeStyle = col;
        g.lineJoin = 'round';
        g.beginPath();
        pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      }
    }
  });
  const ball = [0, 1, 2].map(orb); // entero · agrietado · a punto de romperse
  const cage = make((g) => {
    // tres arcos de acero (uno partido) con luces ámbar: lo que queda de su contención
    for (const [a, w] of [[0.1, 1.5], [2.25, 1.35], [4.2, 0.8], [5.25, 0.55]]) {
      for (const [lw, col] of [[0.3, '#0b1020'], [0.22, CAGE[look.cage][0]], [0.08, CAGE[look.cage][1]]]) {
        g.lineWidth = lw;
        g.strokeStyle = col;
        g.beginPath();
        g.arc(0, 0, 1.16 + (lw === 0.08 ? 0.04 : 0), a, a + w);
        g.stroke();
      }
      const m = a + w / 2;
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(Math.cos(m) * 1.16, Math.sin(m) * 1.16, 0.075, 0, TAU);
      g.fill();
    }
  });
  core = { px, ES, look, half: R * 1.55, ball, cage };
}

// Cable: funda oscura, alma de color y brillo
function cable(g, pts, w, col) {
  for (const [lw, c] of [[w * 2.6, 'rgba(4,7,16,.95)'], [w * 1.5, col], [w * 0.5, 'rgba(255,255,255,.6)']]) {
    g.lineWidth = lw;
    g.strokeStyle = c;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    g.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
    g.stroke();
  }
}

function bake(K, px, ES) {
  cv ??= [layer(8), layer(8), layer(8), layer(8)];
  K.half = K.R * 1.25;
  const wire = K.look.wire;
  K.reach = K.R + 0.055 * ES * Math.max(1, K.look.len); // hasta dónde llegan los cables sueltos
  const N = K.items.length;
  const open = (l, half) => {
    const c = cv[l];
    c.width = c.height = Math.max(8, Math.ceil(half * 2 * px)); // también lo limpia
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    g.scale(px, px);
    g.lineCap = 'round';
    return g;
  };
  for (let l = 0; l < 2; l++) {
    const g = open(l, K.half);
    const i0 = l ? T.inner : 0;
    const i1 = l ? N : Math.min(T.inner, N);
    for (let i = i0; i < i1; i++) {
      const p = K.items[i];
      const R = p.r * DV;
      const q = R * SPRITE_PAD;
      g.save();
      g.translate(p.ox, p.oy);
      g.rotate(p.rot);
      g.drawImage(debrisSprite(p.type, p.variant, R * px), -q, -q, q * 2, q * 2);
      g.restore();
    }
    // cables por ENCIMA de las piezas: se ve qué las sujeta
    if (l) {
      for (let i = i0 + 1; i < i1 - 5; i += 3) {
        const p = K.items[i];
        const q = K.items[i + 5];
        const mx = (p.ox + q.ox) / 2;
        const my = (p.oy + q.oy) / 2;
        const L = Math.hypot(mx, my) || 1;
        const b = 1 + (0.016 * ES) / L; // comba hacia fuera
        cable(g, [p.ox, p.oy, mx * b, my * b, mx * b, my * b, q.ox, q.oy], 0.0016 * ES, i % 2 ? wire : '#db2777');
      }
    }
  }
  // cables sueltos que asoman por fuera, con su punta encendida; quedan menos al deshacerla
  const g = open(2, K.reach);
  const { arms, turn } = K.look;
  const n = Math.ceil(arms * Math.min(1, N / K.n0));
  for (let i = 0; i < n; i++) {
    const a = turn + (i / arms) * TAU + (i % 3) * 0.17;
    const L = (0.03 + 0.018 * ((i * 7) % 5) / 4) * ES * K.look.len;
    const w = i % 2 ? 0.5 : -0.55; // hacia qué lado se curva
    const at2 = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r];
    const rr = Math.max(K.R * 0.75, rim(K, Math.cos(a + K.spin[1]), Math.sin(a + K.spin[1]))); // salen del borde de su silueta
    const e = at2(rr + L * 0.9, w * 0.55);
    cable(g, [...at2(rr * 0.55, 0), ...at2(rr, 0), ...at2(rr + L, w * 0.15), ...e], 0.0018 * ES, i % 2 ? wire : HOT);
    const z = 0.011 * ES;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowDot(i % 2 ? wire : '#ff8ab8'), e[0] - z, e[1] - z, z * 2, z * 2);
    g.globalCompositeOperation = 'source-over';
  }
  // bordes al rojo: la silueta de la corteza, teñida solo hacia fuera
  const h = open(3, K.half);
  h.drawImage(cv[1], -K.half, -K.half, K.half * 2, K.half * 2);
  h.globalCompositeOperation = 'source-in';
  const gr = h.createRadialGradient(0, 0, K.R * 0.35, 0, 0, K.R);
  gr.addColorStop(0, 'rgba(127,29,29,0)');
  gr.addColorStop(0.5, 'rgba(185,28,28,.55)');
  gr.addColorStop(0.82, 'rgba(234,88,12,.95)');
  gr.addColorStop(1, '#fde047');
  h.fillStyle = gr;
  h.fillRect(-K.half, -K.half, K.half * 2, K.half * 2);
  K.dirty = false;
}

// Tiras del latigazo, a lo largo de x (una vez por combate): el AVISO, una franja con sus bordes marcados,
// y el CABLE ya tenso, trenzado y con su alma encendida
function bakeStrip(wire) {
  const make = (draw) => {
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 48 });
    draw(c.getContext('2d'));
    return c;
  };
  strip = [
    make((g) => {
      const gr = g.createLinearGradient(0, 0, 256, 0);
      gr.addColorStop(0, 'rgba(255,46,126,.3)');
      gr.addColorStop(1, 'rgba(255,46,126,.75)');
      g.fillStyle = gr;
      g.fillRect(0, 8, 256, 32);
      g.fillStyle = '#ff8ab8';
      g.fillRect(0, 6, 256, 3);
      g.fillRect(0, 39, 256, 3);
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (let x = 14; x < 250; x += 30) { // puntas de flecha: hacia dónde va
        g.beginPath();
        g.moveTo(x, 15);
        g.lineTo(x + 11, 24);
        g.lineTo(x, 33);
        g.lineTo(x + 4, 24);
        g.fill();
      }
    }),
    make((g) => {
      const wave = (w, col, amp, ph) => {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        for (let x = 0; x <= 256; x += 4) g.lineTo(x, 24 + Math.sin(x * 0.075 + ph) * amp * (1 - x / 400));
        g.stroke();
      };
      g.lineJoin = 'round';
      wave(26, 'rgba(255,46,126,.28)', 5, 0);
      wave(15, '#1a0410', 6, 0);
      wave(9, HOT, 6, 0);
      wave(5, wire, 6, Math.PI);
      wave(3, '#ffffff', 6, 0);
    }),
  ];
  strip.wire = wire;
}
// Ataques en curso: 2 imágenes el latigazo (tira y punta) y 2 el trozo (halo y dónde cae)
function drawAttacks(ctx, g, K, rt) {
  const m = g.touch ? T.atk.touch : T.atk.desk;
  const dot = glowDot(HOT);
  const spot = (x, y, r, k) => {
    ctx.globalAlpha = k;
    ctx.drawImage(dot, x - r, y - r, r * 2, r * 2);
  };
  if (K.whip >= 0) {
    if (strip?.wire !== K.look.wire) bakeStrip(K.look.wire);
    const warn = lim(m.warn, K.j);
    const p = Math.min(1, K.whip / warn);
    const on = K.whip >= warn;
    const q = on ? Math.min(1, (K.whip - warn) / 0.07) : 1 - (1 - p) ** 3; // la franja se extiende y el cable la recorre
    const x0 = K.R * 0.7;
    const len = Math.max(0.01, (K.wl - x0) * q);
    const w = (T.atk.w + (on ? 0.012 : 0.004)) * g.ES;
    ctx.save();
    ctx.translate(K.x, K.y);
    ctx.rotate(K.wa);
    ctx.globalAlpha = on ? 1 - Math.max(0, (K.whip - warn) / T.atk.lash - 0.55) * 2 : 0.6 + 0.4 * p * (0.6 + 0.4 * Math.sin(rt * 28));
    ctx.drawImage(strip[on ? 1 : 0], x0, -w, len, w * 2);
    const tip = (on ? 0.045 : 0.02 + 0.012 * p) * g.ES;
    spot(x0 + len, 0, tip, on ? 1 : 0.5 + 0.5 * p);
    ctx.restore();
  }
  const d = K.shot;
  const rp = g.planetR * 0.98;
  const beat = 0.6 + 0.4 * Math.sin(rt * 14);
  if (K.aim >= 0) {
    // va a escupir: el planeta marca dónde caerá
    const a = K.a + K.sd * T.atk.turn;
    spot(Math.cos(a) * rp, Math.sin(a) * rp, 0.075 * g.ES * beat, 1);
  } else if (d && !d.dead && d.spit === 1) {
    const a = K.sa + K.sd * T.atk.turn;
    spot(Math.cos(a) * rp, Math.sin(a) * rp, 0.075 * g.ES * beat, 1);
    // halo con cola, en el sentido contrario a su marcha
    const v = Math.atan2(d.vy, d.vx);
    const h = d.r * 3.2 + 0.012;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(v);
    ctx.globalAlpha = 0.95;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(dot, -h * 2, -h, h * 3.2, h * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Coordenadas de mundo ya puestas en ctx
export function drawTangle(ctx, g, rt) {
  const K = g.tangle;
  if (!K || !K.items.length) return;
  const px = g.S * g.dpr;
  if (core?.px !== px || core.ES !== g.ES || core.look !== K.look) bakeCore(px, g.ES, K.look);
  const put = (img, half, rot, k = 1) => {
    ctx.save();
    ctx.translate(K.x, K.y);
    ctx.rotate(rot);
    ctx.drawImage(img, -half * k, -half * k, half * 2 * k, half * 2 * k);
    ctx.restore();
  };
  if (K.form < 1) {
    // se está formando: el núcleo se enciende y cada trozo vuela a su sitio (1,3 s)
    ctx.globalAlpha = Math.min(1, K.form * 2);
    put(core.ball[0], core.half, rt, 0.4 + 0.6 * K.form);
    ctx.globalAlpha = 1;
    for (let i = 0; i < K.items.length; i++) {
      const p = K.items[i];
      const t = Math.max(0, Math.min(1, (K.form - (p.d ?? 0) * 0.5) / 0.75));
      const k = t * t * (3 - 2 * t);
      const [x, y] = at(K, i);
      const R = p.r * DV;
      const q = R * SPRITE_PAD;
      ctx.drawImage(debrisSprite(p.type, p.variant, R * px), p.sx + (x - p.sx) * k - q, p.sy + (y - p.sy) * k - q, q * 2, q * 2);
    }
    return;
  }
  if (K.dirty || K.px !== px) {
    K.px = px;
    bake(K, px, g.ES);
  }
  // el resplandor avisa: ámbar arriba, rojo y más rápido al acercarse al planeta
  const low = lowOf(K);
  const beat = 0.5 + 0.5 * Math.sin(rt * (3 + low * 7));
  const q = K.R * (1.75 + 0.15 * beat + K.hit * 0.3);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.3 + 0.25 * beat * (0.4 + low) + K.hit * 0.35;
  ctx.drawImage(glowDot(K.hit > 0.5 ? '#ffffff' : low > 0.6 ? '#f43f5e' : '#f59e0b'), K.x - q, K.y - q, q * 2, q * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const z = 1 + K.hit * 0.07 + 0.012 * beat;
  // cables: se mecen, y se encogen de golpe al atrapar una pieza
  // (y se recogen mientras prepara un ataque)
  const coil = Math.max(0, Math.min(1, Math.max(K.whip < 0 ? 0 : K.whip, K.aim) * 1.4));
  put(cv[2], K.reach, K.spin[1] + Math.sin(rt * 1.7) * 0.09, z * (1 + 0.025 * Math.sin(rt * 2.3) - 0.09 * K.grab - 0.13 * coil));
  put(cv[0], K.half, K.spin[0], z);
  // núcleo: crece y late más fuerte cuanto más destapado queda
  const bare = 1 - (K.items.length - T.core) / Math.max(1, K.n0 - T.core);
  // despierta: se hincha y tiembla · paralizado (Volt): parpadea
  const wake = K.wake > 0 ? 0.28 + 0.1 * Math.sin(rt * 26) : 0;
  const c = (0.86 + 0.42 * bare + wake) * (1 + (0.05 + 0.06 * bare) * beat + K.hit * 0.12);
  if (K.jam > 0 && Math.sin(rt * 60) > 0) ctx.globalAlpha = 0.55;
  put(core.ball[Math.min(2, T.hp - K.hp)], core.half, rt * 0.8, c);
  ctx.globalAlpha = 1;
  put(core.cage, core.half, -rt * (0.55 + (K.wake > 0 ? 3 : 0)), c);
  put(cv[1], K.half, K.spin[1], z);
  const hot = heat(K);
  if (hot > 0) {
    ctx.globalAlpha = hot * (0.62 + 0.2 * beat);
    put(cv[3], K.half, K.spin[1], z);
    ctx.globalAlpha = 1;
  }
  drawAttacks(ctx, g, K, rt);
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  strip = null;
  core = null;
  cv = null;
  if (G?.tangle) G.tangle.dirty = true;
});
