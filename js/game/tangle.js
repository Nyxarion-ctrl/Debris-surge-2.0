// LA MARAÑA — el jefe hecho con la basura que quedó en el anillo.
//
// Al llegar su oleada, los restos sueltos se juntan en una masa que orbita y va CAYENDO hacia
// el planeta. No dispara ni persigue a la nave: su único peligro es llegar abajo (−1 vida).
// Se deshace a golpes: cada pieza LANZADA que choca con ella le arranca trozos (que quedan en
// el anillo y sirven para seguir golpeándola); el pulso de cerca le arranca uno y la aleja.
// Lo que la roza sin haber sido lanzado se le pega. Con la masa casi deshecha, estalla.
//
// Mientras dura no hay meteoros ni tóxicos: una sola cosa que vigilar (waves.js la lanza y
// decide el final: 'bossDown' o 'bossEscape').
//
// Dibujo, de abajo arriba: resplandor · cables sueltos que se mecen · piezas de dentro · NÚCLEO
// VIVO (una esfera de energía con su anillo de contención roto, que se va destapando al
// romperla) · corteza · bordes al rojo cuando cae. Todo va HORNEADO en capas que giran a
// distinto ritmo y solo se rehacen al perder o ganar un trozo: por fotograma son 6 imágenes
// (7 con los bordes al rojo) y ningún trazo, igual en PC y en celular.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { DV } from '../core/state.js';
import { spawn, pickOf, matOf } from './entities.js';
import { launch } from './orbital.js';
import { newChain, damage, bonus } from './scoring.js';
import { TAU } from './physics.js';
import { debrisSprite, SPRITE_PAD, glowDot } from './sprites.js';
import { burst, ring, cloud, popup } from './particles.js';
import { mod } from './modifiers.js';

const T = B.waves.tangle;
const GEO = B.geo;
const LID = 4; // piezas que tapan el núcleo al empezar
const GOLD = Math.PI * (3 - Math.sqrt(5));
let G = null;
let cv = null; // capas horneadas: [dentro, corteza, cables, bordes al rojo]
let core = null; // núcleo: { px, ball, cage } (una vez por tamaño de pantalla)

export const tangleLeft = (g) => (g.tangle ? Math.max(0, g.tangle.items.length - T.core) : 0);

export function initTangle(g) {
  G = g;
  on('pulse', (e) => {
    const k = G.tangle;
    if (!k || k.form < 1) return;
    const d = Math.hypot(k.x - e.x, k.y - e.y);
    if (d > e.r * 0.62 + k.R * 0.5) return;
    k.r = Math.min(k.r0, k.r + T.lift); // la aleja un poco del planeta
    tear(1, e.x, e.y, newChain(G));
  });
  // las habilidades actúan sobre piezas sueltas; a la masa le arrancan trozos si la alcanzan
  on('ability', (e) => {
    const k = G.tangle;
    if (k && k.form >= 1 && Math.hypot(k.x - e.x, k.y - e.y) < T.abilityR) tear(T.abilityHit, e.x, e.y, newChain(G, B.score.abilityCap));
  });
}

// k: número de jefe (1.º, 2.º…): crece con cada uno y con lo sucio que esté el anillo
export function startTangle(g, k) {
  const items = [];
  // aparece por un lado (nunca arriba, donde la taparían los avisos)
  const a = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7;
  const loose = g.debris.filter((d) => !d.dead && d.type.cat && (d.state === 'orbit' || d.state === 'incoming'));
  const n = Math.min(T.max, T.base + T.grow * (k - 1) + Math.min(T.dirt, loose.length));
  const r0 = Math.min(GEO.ringOut * 0.98, g.halfW - 0.1);
  const K = (g.tangle = {
    x: Math.cos(a) * r0, y: Math.sin(a) * r0, a, r: r0, r0, R: 0.05, items, n0: n, form: 0,
    spin: [0, 0], hit: 0, stickT: 0, grab: 0, emberT: 0, feedT: 1.2, abT: 0, dirty: true, fall: 0, done: '',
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
    const q = lid ? 0.0135 * g.ES : Math.sqrt(i + 3.2) * T.pack * g.ES;
    const u = lid ? (i / LID) * TAU : i * GOLD;
    items.push({ type: d.type, variant: d.variant, r: d.r, ox: Math.cos(u) * q, oy: Math.sin(u) * q, rot: d.rot, sx: d.x, sy: d.y, d: own ? 0 : i * 0.02 });
    d.dead = true;
  }
  measure();
  // cae hasta tocar el planeta en T.time segundos (sin contar lo que la alejen los pulsos)
  K.end = (g.planetR ?? GEO.planetR) + K.R * 0.55;
  K.fall = (r0 - K.end) / T.time;
  emit('tangleForm', { x: K.x, y: K.y, r: K.R });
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

// Arranca n trozos por el lado del golpe (fx, fy)
function tear(n, fx, fy, chain) {
  const K = G.tangle;
  if (!K || K.done) return;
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
    burst(x, y, p.type.color, 5, 0.22, 0.008, 0.4);
  }
  K.hit = 1;
  bonus(G, T.pts * n);
  measure();
  emit('clank', { x: K.x, y: K.y });
  emit('tangleHit', { x: fx, y: fy, n, left: tangleLeft(G) });
  if (K.items.length <= T.core) finish('down');
}

function finish(how) {
  const K = G.tangle;
  if (K.done) return;
  K.done = how;
  const { x, y } = K;
  const chain = newChain(G);
  // al caer entera, casi todo se consume en el impacto: soltar sus ~30 piezas juntas las hacía
  // chocar unas con otras y triplicaba el dibujo durante medio segundo
  const keep = K.items.slice(-T.debris);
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
    const v = how === 'down' ? 0.45 : 0.3;
    d.vx = Math.cos(a) * v * 0.6 + (d.x / r) * v;
    d.vy = Math.sin(a) * v * 0.6 + (d.y / r) * v;
    d.bornT = G.t;
    launch(d, how === 'down' ? chain : 0, 'tangle');
  }
  if (how === 'down') {
    ring(x, y, '#fde68a', 0.02, 0.9, 0.55, 0.01);
    ring(x, y, '#22d3ee', 0.01, 0.6, 0.45, 0.006);
    burst(x, y, '#ffffff', 1, 0.001, 0.12, 0.16);
    burst(x, y, '#fbbf24', G.touch ? 16 : 26, 0.55, 0.012, 0.7);
    popup(x, y - 0.05, '✦', '#fde68a', 24);
    emit('tangleBreak', { x, y });
  } else {
    const r = Math.hypot(x, y) || 1;
    const px = (x / r) * (G.planetR ?? GEO.planetR);
    const py = (y / r) * (G.planetR ?? GEO.planetR);
    cloud(px, py, 0, 0, 0.02, 0.14, '#7c2d12', 1.4, 0.5);
    burst(px, py, '#fb923c', G.touch ? 14 : 24, 0.45, 0.012, 0.7);
    ring(px, py, '#fb923c', 0.02, 0.7, 0.5, 0.01);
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
  K.r -= K.fall * ts;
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
  // munición: chatarra que sigue llegando, con aforo
  if ((K.feedT -= dt) <= 0) {
    K.feedT = T.feed;
    if (feed() < T.ring) spawn(g, pickOf(g, 'collect'));
  }
  K.stickT -= dt;
  for (const d of g.debris) {
    if (d.dead || d.state !== 'orbit' || (d.torn && g.t - d.torn < 0.7)) continue;
    const dx = d.x - K.x;
    const dy = d.y - K.y;
    const D = Math.hypot(dx, dy) || 1e-6;
    if (D > K.R * 0.88 + d.r) continue;
    const nx = dx / D;
    const ny = dy / D;
    const vn = -(d.vx * nx + d.vy * ny); // velocidad de choque
    if (d.pushT > 0 && d.chain && vn > T.hitV) {
      // pieza lanzada por el jugador: arranca más cuanto más rápida y pesada
      const n = 1 + (vn > T.hardV ? 1 : 0) + (matOf(d) !== 'metal' ? 1 : 0);
      d.vx += nx * vn * 1.5;
      d.vy += ny * vn * 1.5;
      d.torn = g.t;
      tear(n, d.x, d.y, d.chain);
      if (K.done) return '';
    } else if (d.type.cat && d.pushT <= 0 && K.stickT <= 0 && K.items.length < K.n0) {
      // suelta y lenta: se le pega
      K.stickT = T.stick;
      const c = Math.cos(-K.spin[1]);
      const s = Math.sin(-K.spin[1]);
      const q = K.R * 0.9;
      // el cable que la atrapa se tensa y chispea
      burst(d.x, d.y, '#67e8f9', 6, 0.2, 0.007, 0.35);
      burst(d.x, d.y, '#ffffff', 2, 0.1, 0.01, 0.18);
      K.grab = 1;
      K.items.push({ type: d.type, variant: d.variant, r: d.r, ox: (nx * c - ny * s) * q, oy: (nx * s + ny * c) * q, rot: d.rot });
      d.dead = true;
      measure();
    } else {
      // rebota sin más
      d.x = K.x + nx * (K.R * 0.88 + d.r);
      d.y = K.y + ny * (K.R * 0.88 + d.r);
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
  const min = K.R * 0.8 + B.sat.r * g.ES;
  if (D < min) {
    s.x = K.x + (sx / D) * min;
    s.y = K.y + (sy / D) * min;
  }
  // habilidad en curso cerca de la masa
  if (g.ability && (K.abT -= dt) <= 0 && D < T.abilityR * 0.75) {
    K.abT = 0.8;
    tear(1, s.x, s.y, newChain(g, B.score.abilityCap));
  }
  return '';
}

// ─── dibujo ───
// 0 arriba · 1 a punto de tocar el planeta
const lowOf = (K) => 1 - Math.max(0, Math.min(1, (K.r - K.end) / (K.r0 - K.end)));
const heat = (K) => Math.max(0, (lowOf(K) - 0.45) / 0.55);
const layer = (n) => Object.assign(document.createElement('canvas'), { width: n, height: n });

// NÚCLEO: esfera de energía (ball) y anillo de contención roto (cage), que gira aparte
function bakeCore(px, ES) {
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
  const ball = make((g) => {
    let gr = g.createRadialGradient(0, 0, 0.6, 0, 0, 1.5); // halo pegado a la esfera
    gr.addColorStop(0, 'rgba(34,211,238,.75)');
    gr.addColorStop(1, 'rgba(34,211,238,0)');
    g.fillStyle = gr;
    g.fillRect(-1.55, -1.55, 3.1, 3.1);
    gr = g.createRadialGradient(-0.12, -0.14, 0, 0, 0, 1);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.22, '#cffafe');
    gr.addColorStop(0.5, '#22d3ee');
    gr.addColorStop(0.8, '#0e7490');
    gr.addColorStop(1, '#062a3d');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 0.96, 0, TAU);
    g.fill();
    // vetas de plasma que se enroscan hacia el centro
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = i * GOLD;
      g.strokeStyle = i % 3 ? 'rgba(165,243,252,.5)' : 'rgba(255,255,255,.75)';
      g.lineWidth = i % 3 ? 0.035 : 0.055;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86);
      g.bezierCurveTo(Math.cos(a + 0.7) * 0.72, Math.sin(a + 0.7) * 0.72, Math.cos(a + 1.5) * 0.45, Math.sin(a + 1.5) * 0.45, Math.cos(a + 2.3) * 0.18, Math.sin(a + 2.3) * 0.18);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(207,250,254,.8)';
    g.lineWidth = 0.04;
    g.beginPath();
    g.arc(0, 0, 0.95, 0, TAU);
    g.stroke();
  });
  const cage = make((g) => {
    // tres arcos de acero (uno partido) con luces ámbar: lo que queda de su contención
    for (const [a, w] of [[0.1, 1.5], [2.25, 1.35], [4.2, 0.8], [5.25, 0.55]]) {
      for (const [lw, col] of [[0.3, '#0b1020'], [0.22, '#64748b'], [0.08, '#cbd5e1']]) {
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
  core = { px, ES, half: R * 1.55, ball, cage };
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
  K.reach = K.R + 0.055 * ES; // hasta dónde llegan los cables sueltos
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
        cable(g, [p.ox, p.oy, mx * b, my * b, mx * b, my * b, q.ox, q.oy], 0.0016 * ES, i % 2 ? '#f59e0b' : '#0891b2');
      }
    }
  }
  // cables sueltos que asoman por fuera, con su punta encendida; quedan menos al deshacerla
  const g = open(2, K.reach);
  const n = Math.ceil(9 * Math.min(1, N / K.n0));
  for (let i = 0; i < n; i++) {
    const a = (i / 9) * TAU + (i % 3) * 0.17;
    const L = (0.03 + 0.018 * ((i * 7) % 5) / 4) * ES;
    const w = i % 2 ? 0.5 : -0.55; // hacia qué lado se curva
    const at2 = (r, o) => [Math.cos(a + o) * r, Math.sin(a + o) * r];
    const e = at2(K.R + L * 0.9, w * 0.55);
    cable(g, [...at2(K.R * 0.55, 0), ...at2(K.R, 0), ...at2(K.R + L, w * 0.15), ...e], 0.0018 * ES, i % 2 ? '#f59e0b' : '#22d3ee');
    const z = 0.011 * ES;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowDot(i % 2 ? '#fbbf24' : '#67e8f9'), e[0] - z, e[1] - z, z * 2, z * 2);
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

// Coordenadas de mundo ya puestas en ctx
export function drawTangle(ctx, g, rt) {
  const K = g.tangle;
  if (!K || !K.items.length) return;
  const px = g.S * g.dpr;
  if (core?.px !== px || core.ES !== g.ES) bakeCore(px, g.ES);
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
    put(core.ball, core.half, rt, 0.4 + 0.6 * K.form);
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
  put(cv[2], K.reach, K.spin[1] + Math.sin(rt * 1.7) * 0.09, z * (1 + 0.025 * Math.sin(rt * 2.3) - 0.09 * K.grab));
  put(cv[0], K.half, K.spin[0], z);
  // núcleo: crece y late más fuerte cuanto más destapado queda
  const bare = 1 - (K.items.length - T.core) / Math.max(1, K.n0 - T.core);
  const c = (0.86 + 0.42 * bare) * (1 + (0.05 + 0.06 * bare) * beat + K.hit * 0.12);
  put(core.ball, core.half, rt * 0.8, c);
  put(core.cage, core.half, -rt * 0.55, c);
  put(cv[1], K.half, K.spin[1], z);
  const hot = heat(K);
  if (hot > 0) {
    ctx.globalAlpha = hot * (0.62 + 0.2 * beat);
    put(cv[3], K.half, K.spin[1], z);
    ctx.globalAlpha = 1;
  }
}
