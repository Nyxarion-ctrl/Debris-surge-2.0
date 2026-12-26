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
// Dibujo: la masa va HORNEADA en dos capas (núcleo y corteza) que giran a distinto ritmo; se
// rehornean solo al perder o ganar un trozo. Por fotograma, 3 imágenes y ningún trazo.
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
const GOLD = Math.PI * (3 - Math.sqrt(5));
let G = null;
let cv = null; // capas horneadas: [núcleo, corteza]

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
    spin: [0, 0], hit: 0, stickT: 0, feedT: 1.2, abT: 0, dirty: true, fall: 0, done: '',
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
    const q = Math.sqrt(i + 0.35) * T.pack * g.ES;
    items.push({ type: d.type, variant: d.variant, r: d.r, ox: Math.cos(i * GOLD) * q, oy: Math.sin(i * GOLD) * q, rot: d.rot, sx: d.x, sy: d.y, d: own ? 0 : i * 0.02 });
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
  for (const p of K.items) {
    const d = spawn(G, p.type, true, true);
    if (!d) break;
    const a = Math.random() * TAU;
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
    burst(x, y, '#fbbf24', 26, 0.55, 0.012, 0.7);
    popup(x, y - 0.05, '✦', '#fde68a', 24);
    emit('tangleBreak', { x, y });
  } else {
    const r = Math.hypot(x, y) || 1;
    const px = (x / r) * (G.planetR ?? GEO.planetR);
    const py = (y / r) * (G.planetR ?? GEO.planetR);
    cloud(px, py, 0, 0, 0.02, 0.14, '#7c2d12', 1.4, 0.5);
    burst(px, py, '#fb923c', 24, 0.45, 0.012, 0.7);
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
function bake(K, px) {
  cv ??= [document.createElement('canvas'), document.createElement('canvas')];
  K.half = K.R * 1.25;
  const n = Math.max(8, Math.ceil(K.half * 2 * px));
  for (let l = 0; l < 2; l++) {
    const c = cv[l];
    c.width = c.height = n; // también lo limpia
    const g = c.getContext('2d');
    g.translate(n / 2, n / 2);
    g.scale(px, px);
    // cables tensos entre los trozos y el núcleo
    g.lineCap = 'round';
    for (const [w, col] of [[0.0042, 'rgba(8,10,20,.85)'], [0.0016, l ? 'rgba(251,191,36,.6)' : 'rgba(34,211,238,.6)']]) {
      g.lineWidth = w;
      g.strokeStyle = col;
      g.beginPath();
      for (let i = l ? T.inner : 1; i < (l ? K.items.length : Math.min(T.inner, K.items.length)); i++) {
        const p = K.items[i];
        const q = K.items[Math.max(0, i - 3)];
        g.moveTo(p.ox, p.oy);
        g.quadraticCurveTo((p.ox + q.ox) * 0.62, (p.oy + q.oy) * 0.62, q.ox, q.oy);
      }
      g.stroke();
    }
    for (let i = l ? T.inner : 0; i < (l ? K.items.length : Math.min(T.inner, K.items.length)); i++) {
      const p = K.items[i];
      const R = p.r * DV;
      const img = debrisSprite(p.type, p.variant, R * px);
      const q = R * SPRITE_PAD;
      g.save();
      g.translate(p.ox, p.oy);
      g.rotate(p.rot);
      g.drawImage(img, -q, -q, q * 2, q * 2);
      g.restore();
    }
  }
  K.dirty = false;
}

// Coordenadas de mundo ya puestas en ctx
export function drawTangle(ctx, g, rt) {
  const K = g.tangle;
  if (!K || !K.items.length) return;
  const px = g.S * g.dpr;
  if (K.form < 1) {
    // se está formando: cada trozo vuela a su sitio (1,3 s; aún sin hornear)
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
    bake(K, px);
  }
  // el resplandor avisa: ámbar arriba, rojo y más rápido al acercarse al planeta
  const low = 1 - Math.max(0, Math.min(1, (K.r - K.end) / (K.r0 - K.end)));
  const beat = 0.5 + 0.5 * Math.sin(rt * (3 + low * 7));
  const q = K.R * (1.75 + 0.15 * beat + K.hit * 0.3);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.3 + 0.25 * beat * (0.4 + low) + K.hit * 0.35;
  ctx.drawImage(glowDot(K.hit > 0.5 ? '#ffffff' : low > 0.6 ? '#f43f5e' : '#f59e0b'), K.x - q, K.y - q, q * 2, q * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const z = K.half * (1 + K.hit * 0.07 + 0.012 * beat);
  for (let l = 1; l >= 0; l--) {
    ctx.save();
    ctx.translate(K.x, K.y);
    ctx.rotate(K.spin[l]);
    ctx.drawImage(cv[l], -z, -z, z * 2, z * 2);
    ctx.restore();
  }
}
