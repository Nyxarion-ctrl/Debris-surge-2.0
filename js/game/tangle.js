// LA MARAÑA — el jefe hecho con la basura que quedó en el anillo.
//
// Al llegar su oleada, los restos sueltos se juntan en una masa que orbita y va CAYENDO hacia
// el planeta: si llega abajo, −1 vida.
//   1. CORTEZA  cada pieza LANZADA que choca le arranca trozos (que quedan en el anillo y sirven
//      para seguir golpeándola), y la carga y la habilidad de cada nave, a SU manera
//      (config/tangleShips.js). El pulso por sí solo únicamente la aleja del planeta. Lo que la roza
//      sin haber sido lanzado se le pega.
//   2. REBOBINA  a la mitad hace retroceder el tiempo: los trozos sueltos le vuelven. El ojo queda
//      abierto; golpearla fuerte antes de que acabe lo interrumpe y la deja aturdida.
//   3. GOLPE FINAL  con el núcleo destapado hacen falta 4 impactos o más: tras cada uno sus cables
//      se cierran un momento. Se agrieta y estalla, con un remate propio de cada nave.
//
// Es la mano de KRONOS: el eclipse, el reloj y sus garras están en space/colossus.js.
//
// ATAQUES: game/tangleAtk.js (latigazo, ráfaga, barrido, gancho-escudo y tu sombra). Se enfurece al perder
// media corteza y al quedar el núcleo al aire.
//
// CADA APARICIÓN ES MÁS DURA (j = las anteriores): aguanta más por golpe (tough), su núcleo pide más
// impactos (hp) y ataca más seguido, con más trozos y sectores más anchos. Todo se acerca a un
// límite que siempre deja tiempo de reaccionar.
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
// (7 con los bordes al rojo) y ningún trazo, igual en PC y en celular. Los
// ataques se dibujan aparte y solo mientras duran.
import { onRebake } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { prep } from '../core/prep.js';
import { DV } from '../core/state.js';
import { spawn, pickOf, matOf } from './entities.js';
import { launch } from './orbital.js';
import { newChain, damage, bonus } from './scoring.js';
import { tangleShip } from '../config/tangleShips.js';
import { TAU, attract } from './physics.js';
import { debrisSprite, SPRITE_PAD, glowDot } from './sprites.js';
import { burst, ring, cloud, popup, shard } from './particles.js';
import { mod } from './modifiers.js';
import { prepDusk } from './space/playScene.js';
import { HOT, PREP, blockPiece, coilOf, dispel, drawAtk, dropShots, guarded, hitShield, newAtk, prepClaw, provoke, tickAtk } from './tangleAtk.js';

const T = B.waves.tangle;
const HUNT = { ...T.atk, ...T.hunt.atk }; // ataques en La Cacería
const grow = ([a, b, max], j) => Math.min(max, a + b * j);
const GEO = B.geo;
const EYE = 0.039; // radio del ojo
const LID = 4; // piezas que rodean el ojo al empezar
const GOLD = Math.PI * (3 - Math.sqrt(5));
// segundo color de los cables: ninguno es de un peligro ni del jugador (verde, naranja, cian)
const WIRE = ['#f59e0b', '#e2e8f0', '#8b5cf6', '#ef4444', '#fde047', '#3b82f6'];
const LIGHT = ['#ffffff', '#fde68a', '#fecdd3']; // luz que sale por las grietas del último núcleo
const CAGE = [['#64748b', '#cbd5e1'], ['#b91c1c', '#fca5a5'], ['#a16207', '#fde68a'], ['#27272a', '#fb7185']];
let last = { wire: 0, n: 0 }; // aspecto anterior: nunca sale igual dos veces seguidas
let G = null;
let cv = []; // capas horneadas: [dentro, corteza, cables, bordes al rojo]
let core = null; // núcleo: { px, ES, look, img: [entero, agrietado, a punto de romperse, jaula] }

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
  if (guarded(K, x, y)) return hitShield(g, K, w / K.tough, chain || newChain(g));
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
  const hit = (w / K.tough) * mod(G, 'cut'); // cut: «Cortacables» (taller)
  if (K.wake > 0) { // rebobinando: todo va al ojo
    K.hit = 1;
    if ((K.eye -= hit) <= 0) jolt(K);
    return;
  }
  K.sum += hit * (K.stun > 0 ? T.rewind.open : 1);
  const n = Math.floor(K.sum);
  if (n < 1) return void (K.hit = Math.max(K.hit, 0.5));
  K.sum -= n;
  const { how } = tangleShip(G.skin);
  tear(n, x, y, chain || newChain(G), how === 'melt' || how === 'eat' ? how : '');
}

export function initTangle(g) {
  G = g;
  on('pulse', (e) => {
    const k = G.tangle;
    if (!k || k.form < 1) return;
    dispel(k, e);
    const d = Math.hypot(k.x - e.x, k.y - e.y);
    if (d > e.r * 0.62 + k.R * 0.5) return;
    k.r = Math.min(k.r0, k.r + T.lift); // la aleja un poco del planeta (romperla, no)
    k.hit = Math.max(k.hit, 0.35);
  });
}

// El ojo no aguantó: se corta el rebobinado y queda aturdida
function jolt(K) {
  K.wake = 0;
  K.stun = T.rewind.stun;
  K.at.wait = Math.max(K.at.wait, 1);
  ring(K.x, K.y, '#ffffff', 0.02, 0.9, 0.5, 0.012);
  ring(K.x, K.y, G.skin.colors.a, 0.02, 0.6, 0.6, 0.008);
  burst(K.x, K.y, '#ffe4ef', G.touch ? 8 : 18, 0.5, 0.01, 0.6);
  bonus(G, T.pts * 5);
  emit('tangleStun', { x: K.x, y: K.y });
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

// En la calma anterior ya se decide su aspecto y se hornean su núcleo y sus cables, de a poco:
// hacerlo al aparecer, junto con sus ~30 piezas, daba un tirón
let plan = null; // { j, look }
let planN = 0;
const rankOf = (k) => Math.floor((k - 1) / 2);
export function prepTangle(g, k) {
  const j = rankOf(k);
  plan = { j, look: lookOf(j) };
  const id = `tg${++planN}:`;
  const { look } = plan;
  for (let i = 0; i < 4; i++) prep(id + i, () => { if (plan?.look === look) coreOf(g, look, i); });
  for (const [i, f] of PREP.entries()) prep(`${id}a${i}`, f);
  prep(`${id}c`, () => prepClaw(look.wire));
  prepDusk(g);
}

// k: número de jefe (1.º, 2.º…): crece con cada uno y con lo sucio que esté el anillo
// hunt: La Cacería (cada una es la siguiente aparición y pesa más lo sucio que esté el anillo)
export function startTangle(g, k, hunt = false) {
  const items = [];
  // aparece por un lado (nunca arriba, donde la taparían los avisos)
  const a = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7;
  const j = rankOf(k);
  const lv = hunt ? j * T.hunt.step : j;
  const look = plan?.j === j ? plan.look : lookOf(j);
  plan = null;
  const loose = g.debris.filter((d) => !d.dead && d.type.cat && (d.state === 'orbit' || d.state === 'incoming'));
  const H = T.hunt;
  const fat = loose.length;
  const n = (hunt ? Math.min(H.top, H.base + H.grow * j) + Math.min(H.dirt, fat) : Math.min(T.max, T.base + T.grow * (k - 1) + Math.min(T.dirt, loose.length)));
  const r0 = Math.min(GEO.ringOut * 0.98, g.halfW - 0.1);
  const K = (g.tangle = {
    x: Math.cos(a) * r0, y: Math.sin(a) * r0, a, r: r0, r0, R: 0.05, items, n0: n, form: 0,
    spin: [0, 0], hit: 0, stickT: 0, grab: 0, emberT: 0, feedT: 1.2, stale: [true, true, true, true], fall: 0, done: '',
    prox: { type: { id: 'tangle', heavy: true, r: 0.03, color: HOT }, state: 'orbit', dead: false, mass: 9, prox: true },
    sum: 0, quill: 0, quillT: 0, jam: 0, ab: null, // daño acumulado y estado de armas
    hp0: 0, wakes: j ? 2 : 1, wake: 0, room: 0, eye: 0, eye0: 1, stun: 0, look2: [0, 0], hp: Math.floor(grow(T.hp, lv)), hpT: 0, tough: grow(T.tough, lv),
    // j: apariciones anteriores (en La Cacería, las que valen) · rules: ritmo de sus ataques · at: su estado (tangleAtk.js)
    j: lv, look, rules: hunt ? HUNT : T.atk, rage: 0, at: newAtk(hunt ? HUNT.first : T.atk.first),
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
    // (hueco al centro para el ojo; las últimas lo rodean, como párpados, y son las primeras en saltar)
    const lid = i >= n - LID;
    let u = lid ? (i / LID) * TAU : i * GOLD;
    // silueta: la corteza sale en `n` puntas, más marcadas cuanto más afuera. Se compensa para
    // ocupar lo mismo que la redonda (mismo tamaño de golpe y cabe igual en el celular)
    const f = Math.sqrt(i / n);
    if (look.n && !lid) { // y las piezas se juntan hacia la punta que tengan más cerca
      const e = Math.round((look.n * u + look.ph) / TAU) * TAU;
      u += ((e - look.ph) / look.n - u) * 0.62 * f;
    }
    const q = lid ? 0.049 * g.ES : (Math.sqrt(i + 3.2) * T.pack * g.ES * (1 + look.amp * f * Math.cos(look.n * u + look.ph))) / (1 + look.amp * 0.8);
    items.push({ type: d.type, variant: d.variant, r: d.r, ox: Math.cos(u) * q, oy: Math.sin(u) * q, rot: d.rot, l: i < T.inner ? 0 : 1, sx: d.x, sy: d.y, d: own ? 0 : i * 0.02 }); // l: capa (0 dentro, 1 corteza)
    d.dead = true;
  }
  K.hp0 = K.hp;
  measure();
  // cae hasta tocar el planeta en T.time segundos (sin contar lo que la alejen los pulsos);
  // cada aparición algo antes, sin bajar nunca de T.timeMin
  K.end = (g.planetR ?? GEO.planetR) + K.R * 0.55;
  K.fall = (r0 - K.end) / (T.timeMin + (T.time - T.timeMin) * 0.7 ** K.j);
  emit('tangleForm', { x: K.x, y: K.y, r: K.R, fat });
}

export function clearTangle() {
  plan = null;
  if (G) G.tangle = null;
}
// segundos que faltan para que llegue al planeta (para el HUD)
export const tangleTime = (g) => (g.tangle ? Math.max(0, (g.tangle.r - g.tangle.end) / g.tangle.fall) : 0);

// 1 recién formada · 0 a punto de caer (las agujas de KRONOS)
export const tangleShare = (g) => (g.tangle ? Math.max(0, Math.min(1, (g.tangle.r - g.tangle.end) / (g.tangle.r0 - g.tangle.end))) : 1);

function measure() {
  const K = G.tangle;
  K.R = 0.02;
  for (const p of K.items) K.R = Math.max(K.R, Math.hypot(p.ox, p.oy) + p.r);
}
// Borde de la masa en la dirección (nx, ny): sigue su silueta mientras le queda corteza, así los
// golpes chocan donde se ve basura
function rim(K, nx, ny) {
  const L = K.look;
  if (!L.n) return K.R;
  const k = Math.min(1, Math.max(0, (K.items.length / K.n0 - 0.4) * 2.5));
  return K.R * (1 - ((k * L.amp) / (1 + L.amp)) * (1 - Math.cos(L.n * (Math.atan2(ny, nx) - K.spin[1]) + L.ph)) * 0.8);
}
const OUT = [0, 0];
function at(K, i) {
  const p = K.items[i];
  const a = K.spin[p.l];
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
    K.stale[p.l] = true;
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
    K.wake = K.stun = 0;
    K.hpT = 0.7;
    ring(K.x, K.y, '#ff8ab8', 0.02, 0.6, 0.5, 0.008);
    emit('tangleBare', { x: K.x, y: K.y });
  } else if (K.wakes > 0 && share <= (K.wakes === 2 ? 0.66 : 0.42)) {
    K.wakes--;
    K.wake = T.rewind.t;
    K.room = T.rewind.regain;
    K.eye = K.eye0 = grow(T.rewind.eye, K.j);
    K.wakeT = 0;
    K.stun = 0;
    emit('tangleWake', { x: K.x, y: K.y });
  }
}

// Impacto en el núcleo destapado
function crack(x, y) {
  const K = G.tangle;
  if (K.hpT > 0) { // cables cerrados: rebota
    emit('clank', { x, y });
    return;
  }
  K.hpT = T.hpGap;
  K.hit = 1;
  K.r = Math.min(K.r0, K.r + 0.012);
  bonus(G, T.pts * 3);
  ring(K.x, K.y, '#ffe4ef', 0.02, 0.5, 0.35, 0.007);
  burst(x, y, '#ff9ec4', G.touch ? 5 : 10, 0.4, 0.009, 0.5);
  emit('tangleHit', { x, y, n: 3, left: K.hp - 1, core: true });
  if (--K.hp <= 0) finish('down');
  else provoke(K);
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
  dropShots(K);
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
      K.hit = 1;
      ring(K.x, K.y, '#f59e0b', 0.02, 0.5, 0.45, 0.007);
    }
    return '';
  }
  K.hpT -= dt;
  K.jam = Math.max(0, K.jam - dt);
  K.stun = Math.max(0, K.stun - dt);
  const hold = abilityTick(g, dt);
  if (K.done) return '';
  if (K.quillT > 0 && (K.quillT -= dt) <= 0) {
    ring(K.x, K.y, g.skin.colors.a, 0.02, 0.5, 0.35, 0.006);
    const w = K.quill;
    K.quill = 0;
    wound(w, g.sat.x, g.sat.y, 0);
    if (K.done) return '';
  }
  // REBOBINA: el tiempo retrocede y los trozos sueltos vuelven a su sitio
  if (K.wake > 0) {
    const W = T.rewind;
    K.wake -= dt;
    if ((K.wakeT -= dt) <= 0) {
      K.wakeT = 0.45;
      ring(K.x, K.y, HOT, W.reach * 0.8, -W.reach * 1.4, 0.5, 0.006); // onda hacia dentro
    }
    if (K.wake < W.t - W.wait) for (const d of g.debris) {
      if (d.dead || d.state !== 'orbit' || !d.type.cat || d.pushT > 0 || d.spit === 1) continue;
      if (Math.hypot(d.x - K.x, d.y - K.y) < W.reach) attract(d, K.x, K.y, W.pull, dt);
    }
  }
  if (!hold && !(K.stun > 0)) K.r -= K.fall * ts;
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
  if (K.at.wait < Infinity) fury(K);
  tickAtk(g, K, ts, hold || K.stun > 0);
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
    if (D > K.R * 0.88 + d.r + (K.at.hook ? 0.05 * g.ES : 0)) continue;
    const nx = dx / D;
    const ny = dy / D;
    if (K.at.hook && blockPiece(g, K, d, D, nx, ny)) continue;
    const edge = rim(K, nx, ny);
    if (D > edge * 0.88 + d.r) continue;
    const vn = -(d.vx * nx + d.vy * ny); // velocidad de choque
    if (d.pushT > 0 && d.chain && vn > T.hitV) {
      // pieza lanzada por el jugador: arranca más cuanto más rápida y pesada
      const n = 1 + (vn > T.hardV ? 1 : 0) + (matOf(d) !== 'metal' ? 1 : 0) + (d.spit ? T.atk.spit.back : 0);
      if (d.spit) {
        d.spit = 0;
        emit('tangleBack', { x: d.x, y: d.y }); // su propio trozo, devuelto
        ring(d.x, d.y, HOT, 0.02, 0.6, 0.4, 0.008);
      }
      d.vx += nx * vn * 1.5;
      d.vy += ny * vn * 1.5;
      d.torn = g.t;
      wound(n, d.x, d.y, d.chain);
      if (K.done) return '';
    } else if (d.type.cat && d.pushT <= 0 && K.items.length > T.core && !(K.stun > 0) && (K.wake > 0 ? K.room-- > 0 : K.stickT <= 0) && K.items.length < K.n0) {
      // suelta y lenta: se le pega
      K.stickT = T.stick;
      const c = Math.cos(-K.spin[1]);
      const s = Math.sin(-K.spin[1]);
      const q = edge * 0.9;
      // el cable que la atrapa se tensa y chispea
      burst(d.x, d.y, '#ff8ab8', 6, 0.2, 0.007, 0.35);
      burst(d.x, d.y, '#ffffff', 2, 0.1, 0.01, 0.18);
      K.grab = 1;
      K.items.push({ type: d.type, variant: d.variant, r: d.r, ox: (nx * c - ny * s) * q, oy: (nx * s + ny * c) * q, rot: d.rot, l: 1 });
      d.dead = true;
      K.stale[1] = true;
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

// Se enfurece al perder media corteza (1) y con el núcleo destapado (2). No se calma
function fury(K) {
  const now = K.items.length <= T.core ? 2 : K.items.length - T.core <= (K.n0 - T.core) / 2 ? 1 : 0;
  if (now <= K.rage) return;
  K.rage = now;
  ring(K.x, K.y, HOT, K.R, 0.7, 0.45, 0.009);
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
  burst(g.tangle.x, g.tangle.y, g.skin.colors.a, 5, 0.3, 0.009, 0.4);
  wound(n, g.sat.x, g.sat.y, newChain(g, B.score.abilityCap));
}

// ─── dibujo ───
// 0 arriba · 1 a punto de tocar el planeta
const lowOf = (K) => 1 - Math.max(0, Math.min(1, (K.r - K.end) / (K.r0 - K.end)));
const heat = (K) => Math.max(0, (lowOf(K) - 0.45) / 0.55);
const layer = (n) => Object.assign(document.createElement('canvas'), { width: n, height: n });

// NÚCLEO: esfera de energía (ball) y anillo de contención roto (cage), que gira aparte
function coreOf(g0, look, i) {
  const px = g0.S * g0.dpr;
  const { ES } = g0;
  if (core?.px !== px || core.ES !== ES || core.look !== look) core = { px, ES, look, half: EYE * ES * 1.55, img: [] };
  return (core.img[i] ??= bakeCore(px, ES, look, i));
}
function bakeCore(px, ES, look, part) {
  const R = EYE * ES;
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
    // el iris: abismo en el centro, corona encendida y borde negro
    const dark = look.core > 1;
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [p, c] of dark
      ? [[0, '#050003'], [0.5, '#22020f'], [0.68, '#c01a5e'], [0.8, '#ffe4ef'], [0.86, HOT], [1, '#1c0210']]
      : look.core
        ? [[0, '#1a0208'], [0.3, '#7c1d12'], [0.52, '#f59e0b'], [0.62, '#fde68a'], [0.76, HOT], [0.9, '#7a0f3e'], [1, '#1c0210']]
        : [[0, '#1a0210'], [0.3, '#7a0f3e'], [0.56, HOT], [0.64, '#ffc2da'], [0.76, HOT], [0.9, '#7a0f3e'], [1, '#1c0210']]) gr.addColorStop(p, c);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 0.96, 0, TAU);
    g.fill();
    // fibras del iris: oscuras desde fuera, claras desde dentro
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * TAU + ((i * 7) % 5) * 0.012;
      const k = ((i * 37) % 11) / 11;
      const lit = i % 3 === 0;
      const r0 = lit ? 0.3 + k * 0.14 : 0.92;
      const r1 = lit ? 0.66 + k * 0.2 : 0.5 + k * 0.28;
      g.strokeStyle = lit ? (look.core === 1 ? 'rgba(255,247,200,.6)' : 'rgba(255,214,230,.55)') : 'rgba(30,2,16,.6)';
      g.lineWidth = lit ? 0.018 : 0.03;
      g.beginPath();
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a + 0.05) * r1, Math.sin(a + 0.05) * r1);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,228,239,.8)';
    g.lineWidth = 0.025;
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
  if (part < 3) return orb(part);
  return make((g) => {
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
}

// LA PUPILA: un agujero negro con su anillo de luz, casi una ranura. Sigue a la nave; se afila al cargar
// un ataque, se abre redonda al rebobinar y va perdida si está aturdida
let pupil = null;
function pupilOf() {
  if (pupil) return pupil;
  pupil = layer(160);
  const g = pupil.getContext('2d');
  g.setTransform(78, 0, 0, 78, 80, 80);
  const gr = g.createRadialGradient(0, 0, 0.3, 0, 0, 1);
  gr.addColorStop(0, 'rgba(10,0,6,.95)');
  gr.addColorStop(0.55, 'rgba(40,2,24,.6)');
  gr.addColorStop(1, 'rgba(60,4,34,0)');
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  const lens = (rx, ry, lw, c) => {
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, TAU);
    g.stroke();
  };
  lens(0.62, 0.62, 0.07, 'rgba(255,46,126,.9)');
  lens(0.55, 0.55, 0.05, '#ffe4ef');
  g.fillStyle = '#000';
  g.beginPath();
  g.arc(0, 0, 0.52, 0, TAU);
  g.fill();
  return pupil;
}
function drawPupil(ctx, g, K, rt, c, bare) {
  const R = EYE * g.ES * c;
  const p = K.look2;
  if (K.stun > 0) {
    p[0] = Math.cos(rt * 9) * 0.42;
    p[1] = Math.sin(rt * 9) * 0.42;
  } else {
    const dx = g.sat.x - K.x;
    const dy = g.sat.y - K.y;
    const L = Math.hypot(dx, dy) || 1;
    p[0] += ((dx / L) * 0.3 - p[0]) * 0.12; // la mirada llega con un poco de retraso
    p[1] += ((dy / L) * 0.3 - p[1]) * 0.12;
  }
  const q = R * (1.05 + 0.05 * bare + 0.02 * Math.sin(rt * 5));
  const slit = K.wake > 0 ? 0.95 : K.stun > 0 ? 0.3 : 0.5 - 0.26 * coilOf(K);
  ctx.save();
  ctx.translate(K.x + p[0] * R, K.y + p[1] * R);
  ctx.rotate(0.22 + p[0] * 0.5);
  ctx.drawImage(pupilOf(), -q * slit, -q, q * 2 * slit, q * 2);
  ctx.restore();
}
// Rebobinando: dos aros de reloj que giran hacia atrás y lo que le queda al ojo por aguantar
function drawRewind(ctx, g, K, rt) {
  const q = K.R * 1.28 + 0.02 * g.ES;
  const M = ctx.getTransform();
  ctx.translate(K.x, K.y);
  ctx.globalAlpha = Math.min(1, K.wake * 3, (T.rewind.t - K.wake) * 4);
  ctx.rotate(-rt * 4);
  ctx.drawImage(dial(), -q, -q, q * 2, q * 2);
  ctx.setTransform(M);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 0.006 * g.ES;
  ctx.beginPath();
  ctx.arc(K.x, K.y, q * 1.06, -TAU / 4, -TAU / 4 + TAU * Math.max(0, K.eye / K.eye0));
  ctx.stroke();
  ctx.globalAlpha = 1;
}
let dialImg = null;
function dial() {
  if (dialImg) return dialImg;
  dialImg = layer(320);
  const g = dialImg.getContext('2d');
  g.setTransform(158, 0, 0, 158, 160, 160);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const h = i % 5 === 0;
    g.strokeStyle = h ? '#ff8ab8' : 'rgba(255,46,126,.75)';
    g.lineWidth = h ? 0.03 : 0.013;
    g.beginPath();
    g.moveTo(Math.cos(a) * (h ? 0.84 : 0.9), Math.sin(a) * (h ? 0.84 : 0.9));
    g.lineTo(Math.cos(a) * 0.97, Math.sin(a) * 0.97);
    g.stroke();
  }
  g.fillStyle = '#ffd0e2'; // tres flechas en sentido contrario al reloj
  for (let i = 0; i < 3; i++) {
    g.save();
    g.rotate((i / 3) * TAU + 0.26);
    g.beginPath();
    for (const o of [0, 0.09]) {
      g.moveTo(0.78 - 0.055, o);
      g.lineTo(0.78, o - 0.1);
      g.lineTo(0.78 + 0.055, o);
      g.closePath();
    }
    g.fill();
    g.restore();
  }
  return dialImg;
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

// Las cuatro capas. Cada una se rehace solo si cambió lo suyo, en un lienzo que se reutiliza: su
// media caja va por escalones, así perder un trozo no obliga a pedir otro lienzo
const step = (r) => 1.15 ** Math.ceil(Math.log(r) / Math.log(1.15) - 1e-6);
function open(l, half, px) {
  const n = Math.max(8, Math.ceil(half * 2 * px));
  const c = (cv[l] ??= layer(n));
  if (c.width !== n) c.width = c.height = n; // también lo limpia
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, n, n);
  g.setTransform(px, 0, 0, px, n / 2, n / 2);
  g.lineCap = 'round';
  return g;
}
// 0: piezas de dentro · 1: corteza, con los cables que la sujetan por encima
function bakeItems(K, l, px, ES) {
  const g = open(l, K.half, px);
  const list = K.items.filter((p) => p.l === l);
  for (const p of list) {
    const R = p.r * DV;
    const q = R * SPRITE_PAD;
    g.save();
    g.translate(p.ox, p.oy);
    g.rotate(p.rot);
    g.drawImage(debrisSprite(p.type, p.variant, R * px), -q, -q, q * 2, q * 2);
    g.restore();
  }
  for (let i = 1; l && i < list.length - 5; i += 3) {
    const p = list[i];
    const q = list[i + 5];
    const mx = (p.ox + q.ox) / 2;
    const my = (p.oy + q.oy) / 2;
    const b = 1 + (0.016 * ES) / (Math.hypot(mx, my) || 1); // comba hacia fuera
    cable(g, [p.ox, p.oy, mx * b, my * b, mx * b, my * b, q.ox, q.oy], 0.0016 * ES, i % 2 ? '#db2777' : K.look.wire);
  }
}
// 2: cables sueltos que asoman por fuera, con su punta encendida; quedan menos al deshacerla
const armsOf = (K) => Math.ceil(K.look.arms * Math.min(1, K.items.length / K.n0));
function bakeArms(K, px, ES) {
  const { arms, turn, wire } = K.look;
  K.reach = K.R + 0.055 * ES * Math.max(1, K.look.len); // hasta dónde llegan
  K.armR = K.R;
  K.armN = armsOf(K);
  const g = open(2, K.reach, px);
  for (let i = 0; i < K.armN; i++) {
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
}
// 3: bordes al rojo: la silueta de la corteza, teñida solo hacia fuera
function bakeHot(K, px) {
  const h = open(3, K.half, px);
  h.drawImage(cv[1], -K.half, -K.half, K.half * 2, K.half * 2);
  h.globalCompositeOperation = 'source-in';
  const gr = h.createRadialGradient(0, 0, K.R * 0.35, 0, 0, K.R);
  gr.addColorStop(0, 'rgba(127,29,29,0)');
  gr.addColorStop(0.5, 'rgba(185,28,28,.55)');
  gr.addColorStop(0.82, 'rgba(234,88,12,.95)');
  gr.addColorStop(1, '#fde047');
  h.fillStyle = gr;
  h.fillRect(-K.half, -K.half, K.half * 2, K.half * 2);
}
function refresh(K, px, ES, hot) {
  const S = K.stale;
  const half = step(K.R * 1.25);
  if (K.px !== px || K.half !== half) {
    if (K.px !== px) S[2] = true;
    S[0] = S[1] = true;
    K.px = px;
    K.half = half;
  }
  if (S[1]) S[3] = true;
  for (const l of [0, 1]) {
    if (S[l]) bakeItems(K, l, px, ES);
    S[l] = false;
  }
  // los cables aguantan un cambio pequeño de tamaño estirándose
  if (S[2] || K.armN !== armsOf(K) || Math.abs(K.R / K.armR - 1) > 0.08) bakeArms(K, px, ES);
  S[2] = false;
  if (hot > 0 && S[3]) { // solo cuando ya se ven
    bakeHot(K, px);
    S[3] = false;
  }
}

// Coordenadas de mundo ya puestas en ctx
export function drawTangle(ctx, g, rt) {
  const K = g.tangle;
  if (!K || !K.items.length) return;
  const px = g.S * g.dpr;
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
    put(coreOf(g, K.look, 0), core.half, rt, 0.4 + 0.6 * K.form);
    ctx.globalAlpha = 1;
    for (let i = 0; i < K.items.length; i++) {
      const p = K.items[i];
      const t = Math.max(0, Math.min(1, (K.form - (p.d ?? 0) * 0.5) / 0.75));
      if (!t && p.d) continue; // las nuevas esperan fuera de la pantalla: se preparan según entran
      const k = t * t * (3 - 2 * t);
      const [x, y] = at(K, i);
      const R = p.r * DV;
      const q = R * SPRITE_PAD;
      ctx.drawImage(debrisSprite(p.type, p.variant, R * px), p.sx + (x - p.sx) * k - q, p.sy + (y - p.sy) * k - q, q * 2, q * 2);
    }
    return;
  }
  const hot = heat(K);
  refresh(K, px, g.ES, hot);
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
  const coil = coilOf(K);
  put(cv[2], K.reach, K.spin[1] + Math.sin(rt * 1.7) * 0.09, z * (1 + 0.025 * Math.sin(rt * 2.3) - 0.09 * K.grab - 0.13 * coil) * (K.R / K.armR));
  put(cv[0], K.half, K.spin[0], z);
  // núcleo: crece y late más fuerte cuanto más destapado queda
  const bare = 1 - (K.items.length - T.core) / Math.max(1, K.n0 - T.core);
  // rebobinando: se abre de par en par y tiembla · aturdido o paralizado (Volt): parpadea
  const wake = K.wake > 0 ? 0.28 + 0.1 * Math.sin(rt * 26) : 0;
  const c = (0.86 + 0.42 * bare + wake) * (1 + (0.05 + 0.06 * bare) * beat + K.hit * 0.12);
  if ((K.jam > 0 || K.stun > 0) && Math.sin(rt * 60) > 0) ctx.globalAlpha = 0.55;
  put(coreOf(g, K.look, Math.min(2, Math.floor(((K.hp0 - K.hp) / K.hp0) * 3.2))), core.half, rt * 0.8, c);
  ctx.globalAlpha = 1;
  put(coreOf(g, K.look, 3), core.half, -rt * (0.55 + (K.wake > 0 ? 3 : 0)), c);
  drawPupil(ctx, g, K, rt, c, bare);
  put(cv[1], K.half, K.spin[1], z);
  if (hot > 0) {
    ctx.globalAlpha = hot * (0.62 + 0.2 * beat);
    put(cv[3], K.half, K.spin[1], z);
    ctx.globalAlpha = 1;
  }
  if (K.wake > 0) drawRewind(ctx, g, K, rt);
  if (K.hpT > 0 && K.items.length <= T.core) { // tras un impacto, los cables se cierran sobre el núcleo
    const q = Math.min(1, K.hpT / 0.2, (T.hpGap - K.hpT) / 0.15 + 0.3);
    ctx.globalAlpha = q;
    put(cv[2], K.reach, rt * 5, (0.62 + 0.25 * (1 - q)) * (K.R / K.armR));
    put(cv[2], K.reach, -rt * 4, (0.55 + 0.25 * (1 - q)) * (K.R / K.armR));
    ctx.globalAlpha = 1;
  }
  drawAtk(ctx, g, K, rt);
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  core = pupil = dialImg = null;
  cv = [];
  G?.tangle?.stale.fill(true);
});
