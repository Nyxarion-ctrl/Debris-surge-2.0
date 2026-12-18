// Partículas, ondas, esquirlas, nubes y textos flotantes desde pools.
import { createPool, swapRemove } from '../core/pool.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { G } from '../core/state.js';
import { glowDot, debrisSprite, SPRITE_PAD } from './sprites.js';
import { rand, TAU } from './physics.js';

const parts = [];
const rings = [];
const pops = [];
const partPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 0, color: '' }), null, 200);
const ringPool = createPool(() => ({ x: 0, y: 0, r: 0, vr: 0, life: 0, max: 1, color: '', w: 0 }), null, 16);
const popPool = createPool(() => ({ x: 0, y: 0, text: '', life: 0, max: 1, color: '', size: 14 }), null, 24);
// Esquirlas (trozos sólidos que giran) y nubes (gas, polvo) para las destrucciones
const shards = [];
const clouds = [];
const shardPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, size: 0, life: 0, max: 1, color: '', shape: null, glow: false, fl: 0, fs: 0 }), null, 120);
// Trozos del dibujo real de una pieza al romperse (ver chunkify)
const chunks = [];
let CHUNK_MAX = 48; // trozos a la vez: sigue a la calidad (setParticleCap)
const BAKE_FRAME = 10; // trozos nuevos horneados como máximo por fotograma
let bakeAt = 0;
let bakeN = 0;
const cloudPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, r0: 0, r1: 0, life: 0, max: 1, color: '', a: 0.5 }), null, 24);
let cap = 400;
const FONTS = {}; // tamaño → cadena de fuente ya construida
// Destellos del escudo de proa al empujar algo pesado (pocos a la vez: no hace falta pool)
const shoves = [];

export const setParticleCap = (n) => {
  cap = n;
  CHUNK_MAX = Math.max(12, Math.round(n * 0.11)); // Ligera 18 · Alta 46 · Ultra 62
};
// Más chispas por explosión en Ultra y menos en Ligera (solo lo visual)
let fxMul = 1;
export const setParticleDensity = (k) => { fxMul = k; };

// Formas de esquirla en radio 1 (x, y alternados)
export const SHAPES = {
  tri: [0, -1, 0.9, 0.7, -0.8, 0.6],
  quad: [-0.8, -0.6, 0.9, -0.4, 0.7, 0.7, -0.6, 0.8],
  sliver: [0, -1.4, 0.22, 0, 0, 1.1, -0.18, 0],
  rock: [0.9, 0, 0.5, 0.8, -0.4, 0.9, -1, 0.1, -0.5, -0.8, 0.4, -0.9],
  rock2: [1, -0.2, 0.7, 0.6, 0.1, 0.95, -0.7, 0.55, -0.95, -0.2, -0.35, -0.85, 0.45, -0.75],
  rock3: [0.85, 0.15, 0.3, 0.75, -0.6, 0.7, -0.9, -0.1, -0.3, -0.95, 0.6, -0.6],
  chip: [1, 0, -0.3, 0.55, -0.7, -0.1, -0.1, -0.6],
  rune: [0, -1, 0.55, 0, 0, 1, -0.55, 0],
  ray: [0, -2.6, 0.12, 0, 0, 0.6, -0.12, 0],
  // chapa de casco doblada (con muesca de rotura), costilla y placa de contención hexagonal
  plate: [-1, -0.55, 0.35, -0.7, 0.55, -0.2, 1, -0.35, 0.8, 0.6, -0.7, 0.75],
  rib: [-1.5, -0.16, 1.5, -0.24, 1.45, 0.16, -1.4, 0.22],
  hexp: [1, 0, 0.5, 0.87, -0.5, 0.87, -1, 0, -0.5, -0.87, 0.5, -0.87],
  // gota de fluido / plasma (daño de naves)
  drop: [0, -1.3, 0.55, -0.1, 0.6, 0.5, 0, 0.95, -0.6, 0.5, -0.55, -0.1],
};

export function shard(x, y, vx, vy, size, color, shape, life = 0.8, glow = false) {
  if (shards.length >= cap * 0.4) return;
  const p = shardPool.acquire();
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.rot = rand(0, TAU); p.vr = rand(-9, 9);
  // volteo 3D: la esquirla se aplana y vuelve al girar sobre sí misma (destella al encararse)
  p.fl = rand(0, TAU); p.fs = rand(4, 11);
  // las rocas usan una de tres siluetas para que no se repitan
  const sh = shape === 'rock' ? ['rock', 'rock2', 'rock3'][(Math.random() * 3) | 0] : shape;
  p.size = size; p.color = color; p.shape = SHAPES[sh] ?? SHAPES.tri;
  p.life = p.max = life * rand(0.75, 1.15); p.glow = glow;
  shards.push(p);
}

export function cloud(x, y, vx, vy, r0, r1, color, life = 1, a = 0.45) {
  if (clouds.length >= cap * 0.06) return;
  const c = cloudPool.acquire();
  c.x = x; c.y = y; c.vx = vx; c.vy = vy; c.r0 = r0; c.r1 = r1; c.color = color; c.a = a;
  c.life = c.max = life * rand(0.8, 1.2);
  clouds.push(c);
}

export function burst(x, y, color, n, speed = 0.25, size = 0.012, life = 0.6, dirX = 0, dirY = 0) {
  if (n > 1) n = Math.max(1, Math.round(n * fxMul));
  for (let i = 0; i < n && parts.length < cap; i++) {
    const p = partPool.acquire();
    const a = rand(0, TAU);
    const v = speed * rand(0.3, 1);
    p.x = x;
    p.y = y;
    p.vx = Math.cos(a) * v + dirX;
    p.vy = Math.sin(a) * v + dirY;
    p.life = p.max = life * rand(0.6, 1);
    p.size = size * rand(0.6, 1.4);
    p.color = color;
    parts.push(p);
  }
}

export function ring(x, y, color, r0, vr, life, w = 0.006) {
  const r = ringPool.acquire();
  r.x = x; r.y = y; r.r = r0; r.vr = vr; r.life = r.max = life; r.color = color; r.w = w;
  rings.push(r);
}

export function popup(x, y, text, color, size = 14) {
  if (pops.length > 18) return;
  const p = popPool.acquire();
  p.x = x; p.y = y; p.text = text; p.color = color; p.size = size; p.life = p.max = 0.9;
  pops.push(p);
}

function tick(list, pool, dt, fn) {
  for (let i = list.length - 1; i >= 0; i--) {
    const o = list[i];
    if ((o.life -= dt) <= 0) {
      pool.release(o);
      swapRemove(list, i);
    } else fn(o);
  }
}

export function updateParticles(dt) {
  const f = Math.exp(-2.2 * dt);
  tick(parts, partPool, dt, (p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f; });
  tick(rings, ringPool, dt, (r) => { r.r += r.vr * dt; });
  tick(pops, popPool, dt, (p) => { p.y -= 0.06 * dt; });
  for (let i = shoves.length - 1; i >= 0; i--) if ((shoves[i].life -= dt) <= 0) swapRemove(shoves, i);
  const fs = Math.exp(-1.3 * dt);
  tick(shards, shardPool, dt, (p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= fs; p.vy *= fs; p.rot += p.vr * dt; p.fl += p.fs * dt; });
  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    if ((c.life -= dt) <= 0) {
      if (freeTex.length < 48) freeTex.push(c.tex);
      swapRemove(chunks, i);
      continue;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= fs;
    c.vy *= fs;
    c.rot += c.vr * dt;
    if (c.hot && fxMul >= 1 && Math.random() < dt * 14) burst(c.x, c.y, c.hot, 1, 0.03, c.r * 0.35, 0.35);
  }
  const fc = Math.exp(-1.6 * dt);
  tick(clouds, cloudPool, dt, (c) => { c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= fc; c.vy *= fc; });
}

// Esquirla con volumen: cara clara hacia la luz (arriba-izquierda), cara oscura en sombra,
// arista iluminada y volteo 3D (se aplana al girar y destella cuando se encara a la luz)
function drawShard(ctx, p) {
  const k = p.life / p.max;
  const s = p.size * (0.55 + 0.45 * k);
  const flip = Math.cos(p.fl);
  const sy = 0.3 + 0.7 * Math.abs(flip);
  const c = Math.cos(p.rot);
  const n = Math.sin(p.rot);
  const pts = p.shape;
  ctx.globalAlpha = Math.min(1, k * 1.6);
  const path = () => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      const lx = pts[i] * s;
      const ly = pts[i + 1] * s * sy;
      const x = p.x + lx * c - ly * n;
      const y = p.y + lx * n + ly * c;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
  };
  path();
  ctx.fillStyle = p.color;
  ctx.fill();
  if (fxMul < 1 && !p.glow) return; // calidad Ligera: esquirla plana (sin sombra ni destello)
  if (p.glow) {
    // núcleo caliente/brillante
    const g = s * 0.9;
    ctx.drawImage(glowDot('#ffffff'), p.x - g * 0.5, p.y - g * 0.5, g, g);
    return;
  }
  // sombra en la mitad opuesta a la luz y destello al encararse
  const lit = flip > 0 ? 1 : 0;
  ctx.fillStyle = lit ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.32)';
  ctx.beginPath();
  const m = pts.length / 2;
  for (let i = 0; i <= m / 2; i++) {
    const j = (i * 2) % pts.length;
    const lx = pts[j] * s;
    const ly = pts[j + 1] * s * sy;
    const x = p.x + lx * c - ly * n;
    const y = p.y + lx * n + ly * c;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  path();
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = s * 0.1;
  ctx.stroke();
  // destello breve cuando la cara se encara a la luz
  if (flip > 0.9) {
    const g = s * 0.8 * (flip - 0.9) * 10;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowDot('#ffffff'), p.x - g, p.y - g, g * 2, g * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
}

// La pieza se parte en trozos DE SU PROPIO DIBUJO: cuñas con bordes de rotura dentados que
// salen despedidas girando y se apagan. e: { x, y, vx, vy, r, rot, d | type+variant }
// o: { n, speed, hot (color del borde al rojo / brillante), inherit, life }
export function chunkify(e, o = {}) {
  const type = e.d?.type ?? e.type;
  if (!type || !G || chunks.length >= CHUNK_MAX) return;
  // presupuesto por fotograma: en una cadena de roturas, las que no caben se quedan con sus
  // esquirlas y su polvo (sin trozos) en vez de frenar el fotograma
  const now = performance.now();
  if (now - bakeAt > 12) {
    bakeAt = now;
    bakeN = 0;
  }
  if (bakeN >= BAKE_FRAME) return;
  const img = debrisSprite(type, e.d?.variant ?? e.variant ?? 0, (e.r ?? 0.015) * G.S * G.dpr);
  if (!img) return;
  const r = e.r ?? 0.015;
  const pxU = img.width / (SPRITE_PAD * 2); // px del sprite por radio
  const n = o.n ?? (G.quality === 'low' ? 3 : Math.max(4, Math.min(6, Math.round(3 + r / 0.007))));
  const rot = e.rot ?? 0;
  const base = Math.random() * TAU;
  const cx0 = (Math.random() - 0.5) * 0.25;
  const cy0 = (Math.random() - 0.5) * 0.25;
  // líneas de rotura: del centro hacia fuera, quebradas
  const lines = [];
  const angs = [];
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * TAU + (Math.random() - 0.5) * (TAU / n) * 0.5;
    angs.push(a);
    const L = [cx0, cy0];
    for (const R of [0.35, 0.7, 1.05]) {
      const j = (Math.random() - 0.5) * 0.22;
      L.push(Math.cos(a) * R - Math.sin(a) * j, Math.sin(a) * R + Math.cos(a) * j);
    }
    L.push(Math.cos(a) * 1.08, Math.sin(a) * 1.08);
    lines.push(L);
  }
  const vx0 = (e.vx ?? 0) * (o.inherit ?? 0.35);
  const vy0 = (e.vy ?? 0) * (o.inherit ?? 0.35);
  const sp = o.speed ?? 0.16;
  for (let i = 0; i < n && chunks.length < CHUNK_MAX; i++) {
    const A = lines[i];
    const B = lines[(i + 1) % n];
    const a0 = angs[i];
    let a1 = angs[(i + 1) % n];
    if (a1 < a0) a1 += TAU;
    const poly = [...A];
    for (const t of [0.25, 0.5, 0.75]) poly.push(Math.cos(a0 + (a1 - a0) * t) * 1.08, Math.sin(a0 + (a1 - a0) * t) * 1.08);
    for (let k = B.length - 2; k >= 0; k -= 2) poly.push(B[k], B[k + 1]);
    const am = (a0 + a1) / 2;
    const lx = cx0 + Math.cos(am) * 0.5;
    const ly = cy0 + Math.sin(am) * 0.5;
    const wx = lx * Math.cos(rot) - ly * Math.sin(rot);
    const wy = lx * Math.sin(rot) + ly * Math.cos(rot);
    const v = sp * (0.6 + Math.random() * 0.7);
    const ux = Math.cos(am + rot);
    const uy = Math.sin(am + rot);
    const life = (o.life ?? 1.1) * (0.8 + Math.random() * 0.4);
    // bordes de rotura visibles: solo los tramos interiores de las dos líneas (el contorno
    // exterior es el del propio dibujo)
    const cut = [A.slice(0, 6), B.slice(0, 6)];
    const tex = bake(img, poly, cut, pxU, o.hot);
    if (!tex) continue;
    bakeN++;
    chunks.push({
      tex, cx: lx, cy: ly, r,
      x: e.x + wx * r, y: e.y + wy * r,
      vx: vx0 + ux * v, vy: vy0 + uy * v,
      rot, vr: (Math.random() - 0.5) * 9,
      life, max: life, hot: o.hot ?? null,
    });
  }
}

// Cada trozo se hornea UNA vez en su propio lienzo pequeño (recorte + bordes de rotura):
// por fotograma solo cuesta un drawImage, sin recortes. Los lienzos se reutilizan.
const freeTex = [];
const TEX = 64; // px de cada lienzo de trozo
function bake(img, poly, cut, pxU, hot) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < poly.length; i += 2) {
    x0 = Math.min(x0, poly[i]);
    x1 = Math.max(x1, poly[i]);
    y0 = Math.min(y0, poly[i + 1]);
    y1 = Math.max(y1, poly[i + 1]);
  }
  // lienzos de tamaño fijo (sin realojar memoria); si el trozo es grande se hornea a menos
  // resolución (se ve igual: el trozo se encoge y se aleja enseguida)
  const u = Math.min(pxU, (TEX - 2) / Math.max(x1 - x0, y1 - y0));
  if (!(u > 0)) return null;
  const c = freeTex.pop() ?? Object.assign(document.createElement('canvas'), { width: TEX, height: TEX });
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, TEX, TEX);
  g.globalCompositeOperation = 'source-over';
  g.setTransform(u, 0, 0, u, -x0 * u + 1, -y0 * u + 1);
  g.beginPath();
  for (let i = 0; i < poly.length; i += 2) g.lineTo(poly[i], poly[i + 1]);
  g.closePath();
  g.save();
  g.clip();
  const P = SPRITE_PAD;
  g.drawImage(img, -P, -P, P * 2, P * 2);
  // bordes de rotura dentro del trozo (solo donde hay dibujo: source-atop)
  g.globalCompositeOperation = 'source-atop';
  g.beginPath();
  for (const L of cut) {
    g.moveTo(L[0], L[1]);
    for (let i = 2; i < L.length; i += 2) g.lineTo(L[i], L[i + 1]);
  }
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = hot ?? 'rgba(0,0,0,.45)';
  g.lineWidth = hot ? 0.08 : 0.05;
  g.stroke();
  g.restore();
  c.ox = x0;
  c.oy = y0;
  c.u = u;
  c.glv = (c.glv ?? 0) + 1; // el lienzo se reutiliza: el atlas WebGL debe volver a subirlo
  return c;
}

function drawChunks(ctx) {
  for (const c of chunks) {
    const k = c.life / c.max;
    const sc = c.r * (0.7 + 0.3 * Math.min(1, k * 2));
    const t = c.tex;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.5);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.scale(sc, sc);
    ctx.drawImage(t, t.ox - c.cx - 1 / t.u, t.oy - c.cy - 1 / t.u, TEX / t.u, TEX / t.u);
    ctx.restore();
  }
}

export function clearParticles() {
  shoves.length = 0;
  for (const c of chunks) if (freeTex.length < 48) freeTex.push(c.tex);
  chunks.length = 0;
  for (const [list, pool] of [[parts, partPool], [rings, ringPool], [pops, popPool], [shards, shardPool], [clouds, cloudPool]]) {
    for (const o of list) pool.release(o);
    list.length = 0;
  }
}

// ── CAMINO WEBGL ─────────────────────────────────────────────────────────────────────
// Las partículas eran lo más caro de los momentos de acción: cada chispa, nube, esquirla y
// trozo era una orden de dibujo suelta (con 420 chispas permitidas, una cadena de roturas
// llegaba a ~670 órdenes en un fotograma). Todas son imágenes del atlas o polígonos macizos,
// así que van al lote WebGL (gl/batch.js) en unos pocos envíos; el renderer pega solo el
// recuadro donde hay partículas, encima de la nave, como antes. Mismo orden de capas:
// nubes → trozos → esquirlas → (aditivo) esquirlas brillantes → chispas.
// Los anillos, los destellos del escudo de proa y los números (pocos, vectoriales o texto)
// siguen en 2D encima: drawParticlesTop.
const RGBA = new Map(); // color CSS → [r, g, b, a] (0..1), una vez por color
const probe = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
function rgbaOf(col) {
  let v = RGBA.get(col);
  if (v) return v;
  probe.fillStyle = '#000';
  probe.fillStyle = col;
  const f = probe.fillStyle; // normalizado: '#rrggbb' o 'rgba(r, g, b, a)'
  if (f[0] === '#') v = [parseInt(f.slice(1, 3), 16) / 255, parseInt(f.slice(3, 5), 16) / 255, parseInt(f.slice(5, 7), 16) / 255, 1];
  else {
    const m = f.match(/[\d.]+/g).map(Number);
    v = [m[0] / 255, m[1] / 255, m[2] / 255, m[3] ?? 1];
  }
  RGBA.set(col, v);
  return v;
}
const SHADE_LIT = [1, 1, 1, 0.16];
const SHADE_DARK = [0, 0, 0, 0.32];
const EDGE = [0, 0, 0, 0.35];
const SP = new Float32Array(32); // puntos del polígono de la esquirla ya transformados
// Abanico de triángulos sobre los puntos SP[0..m) (m puntos), escalados `k` desde el centro
function fan(g, m, col, k = 1, cx = 0, cy = 0) {
  const X = (i) => cx + (SP[i * 2] - cx) * k;
  const Y = (i) => cy + (SP[i * 2 + 1] - cy) * k;
  for (let i = 1; i < m - 1; i++) g.tri(X(0), Y(0), X(i), Y(i), X(i + 1), Y(i + 1), col);
}
function shardGL(g, p, B) {
  const k = p.life / p.max;
  const s = p.size * (0.55 + 0.45 * k);
  const flip = Math.cos(p.fl);
  const sy = 0.3 + 0.7 * Math.abs(flip);
  const c = Math.cos(p.rot);
  const n = Math.sin(p.rot);
  const pts = p.shape;
  const m = Math.min(16, pts.length / 2);
  for (let i = 0; i < m; i++) {
    const lx = pts[i * 2] * s;
    const ly = pts[i * 2 + 1] * s * sy;
    SP[i * 2] = p.x + lx * c - ly * n;
    SP[i * 2 + 1] = p.y + lx * n + ly * c;
  }
  grow(B, p.x, p.y, s * 1.6);
  g.globalAlpha = Math.min(1, k * 1.6);
  const flat = fxMul < 1 && !p.glow;
  // contorno oscuro (en 2D era un trazo de s·0,1): el mismo polígono un poco mayor debajo
  if (!p.glow && !flat) fan(g, m, EDGE, 1.1, p.x, p.y);
  fan(g, m, rgbaOf(p.color));
  if (flat) return;
  if (p.glow) {
    const gg = s * 0.9;
    g.drawImage(glowDot('#ffffff'), p.x - gg * 0.5, p.y - gg * 0.5, gg, gg);
    return;
  }
  // sombra / luz en la mitad del polígono (como en 2D: puntos 0..m/2)
  const half = Math.floor(m / 2) + 1;
  fan(g, Math.min(m, half), flip > 0 ? SHADE_LIT : SHADE_DARK);
  if (flip > 0.9) {
    const gg = s * 0.8 * (flip - 0.9) * 10;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowDot('#ffffff'), p.x - gg, p.y - gg, gg * 2, gg * 2);
    g.globalCompositeOperation = 'source-over';
  }
}
function grow(B, x, y, r) {
  if (x - r < B[0]) B[0] = x - r;
  if (y - r < B[1]) B[1] = y - r;
  if (x + r > B[2]) B[2] = x + r;
  if (y + r > B[3]) B[3] = y + r;
}
const BOX = [0, 0, 0, 0];
// g: contexto del lote WebGL con la transformación del mundo. Devuelve la caja (mundo) que
// ocupan las partículas, o null si no hay ninguna.
export function drawParticlesGL(g) {
  if (!clouds.length && !chunks.length && !shards.length && !parts.length) return null;
  const B = BOX;
  B[0] = B[1] = Infinity;
  B[2] = B[3] = -Infinity;
  g.globalCompositeOperation = 'source-over';
  for (const c of clouds) {
    const k = c.life / c.max;
    const r = c.r1 + (c.r0 - c.r1) * k * k;
    g.globalAlpha = c.a * Math.min(1, k * 1.8) * Math.min(1, (1 - k) * 8 + 0.2);
    g.drawImage(glowDot(c.color), c.x - r, c.y - r, r * 2, r * 2);
    grow(B, c.x, c.y, r);
  }
  for (const c of chunks) grow(B, c.x, c.y, c.r * 1.5);
  if (chunks.length) drawChunks(g);
  for (const p of shards) if (!p.glow) shardGL(g, p, B);
  g.globalCompositeOperation = 'lighter';
  for (const p of shards) if (p.glow) shardGL(g, p, B);
  for (const p of parts) {
    const a = p.life / p.max;
    const s = p.size * (0.4 + a * 0.6);
    g.globalAlpha = a;
    g.drawImage(glowDot(p.color), p.x - s, p.y - s, s * 2, s * 2);
    grow(B, p.x, p.y, s);
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  return B[2] >= B[0] ? B : null;
}

// ctx con transformación de mundo aplicada; los textos se dibujan en píxeles de pantalla.
export function drawParticles(ctx, G) {
  // Nubes de gas/polvo (mezcla normal) y esquirlas sólidas
  for (const c of clouds) {
    const k = c.life / c.max;
    const r = c.r1 + (c.r0 - c.r1) * k * k;
    ctx.globalAlpha = c.a * Math.min(1, k * 1.8) * Math.min(1, (1 - k) * 8 + 0.2);
    ctx.drawImage(glowDot(c.color), c.x - r, c.y - r, r * 2, r * 2);
  }
  if (chunks.length) drawChunks(ctx);
  for (const p of shards) if (!p.glow) drawShard(ctx, p);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of shards) if (p.glow) drawShard(ctx, p);
  for (const p of parts) {
    const a = p.life / p.max;
    const s = p.size * (0.4 + a * 0.6);
    ctx.globalAlpha = a;
    ctx.drawImage(glowDot(p.color), p.x - s, p.y - s, s * 2, s * 2);
  }
  drawParticlesTop(ctx, G, true);
}

// Lo vectorial y el texto (anillos, escudo de proa, números): siempre en 2D, encima
export function drawParticlesTop(ctx, G, additive = false) {
  if (!additive) ctx.globalCompositeOperation = 'lighter';
  for (const r of rings) {
    const a = r.life / r.max;
    ctx.globalAlpha = a;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.w * (0.3 + a * 0.7);
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, TAU);
    ctx.stroke();
  }
  // Escudo de proa: arco de energía del color de la nave en el punto de contacto
  for (const w of shoves) {
    const k = w.life / w.max;
    const R = w.R * (1 + (1 - k) * 0.25);
    const spread = 0.55 + (1 - k) * 0.5;
    ctx.globalAlpha = k * (0.55 + 0.45 * w.k);
    ctx.strokeStyle = w.color;
    ctx.lineWidth = w.R * (0.2 + 0.12 * w.k) * k;
    ctx.beginPath();
    ctx.arc(w.sx, w.sy, R, w.a - spread, w.a + spread);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = w.R * 0.05 * k;
    ctx.beginPath();
    ctx.arc(w.sx, w.sy, R, w.a - spread * 0.6, w.a + spread * 0.6);
    ctx.stroke();
    const g = w.R * (0.9 + 0.6 * w.k) * (0.6 + k * 0.4);
    ctx.drawImage(glowDot(w.color), w.x - g, w.y - g, g * 2, g * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  if (pops.length) {
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 0;
    for (const p of pops) {
      const a = p.life / p.max;
      ctx.globalAlpha = Math.min(1, a * 2);
      // la fuente solo se asigna si cambia de tamaño (asignar ctx.font obliga a analizar la
      // cadena y buscar la fuente: era lo más caro de los números flotantes)
      if (p.size !== size) {
        size = p.size;
        ctx.font = FONTS[size] ??= `700 ${size}px "JetBrains Mono", monospace`;
      }
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, G.ox + p.x * G.S, G.oy + p.y * G.S);
    }
  }
  ctx.globalAlpha = 1;
}

export function initParticles() {
  // Las destrucciones (absorber, expulsar, quemarse, impactar) viven en fx.js
  const pts = () => !G.opt || G.opt.popups; // ajuste: números de puntos flotantes
  on('absorb', (e) => pts() && e.pts > 0 && popup(e.x, e.y - 0.03, `+${e.pts}`, e.color, 13));
  on('expel', (e) => pts() && e.pts > 0 && popup(e.x * 0.94, e.y * 0.94, `+${e.pts}`, '#fde68a', 16));
  on('hulkBreak', (e) => pts() && e.pts && popup(e.x, e.y - 0.04, `+${e.pts}`, '#c4b5fd', 16));
  on('carom', (e) => popup(e.x * 0.9, e.y * 0.9 + 0.04, t('toast.carom', { n: e.n }), '#f0abfc', 15));
  // Reacción en cadena (modo): pulso devuelto por una cadena larga
  on('pulsesGain', (e) => e.x != null && popup(e.x * 0.86, e.y * 0.86 - 0.05, t('toast.pulses', { n: e.n }), '#5eead4', 15));
  // pulso: la onda propia de cada nave vive en pulsewave.js
  on('ability', (e) => {
    ring(e.x, e.y, e.color, 0.02, 0.9, 0.6, 0.014);
    burst(e.x, e.y, e.color, 24, 0.5, 0.016, 0.7);
  });
  on('powerup', (e) => ring(e.x, e.y, e.color, 0.01, 0.4, 0.5, 0.008));
  on('clank', (e) => burst(e.x, e.y, '#e2e8f0', 4, 0.3, 0.008, 0.25));
  on('shove', (e) => {
    if (shoves.length < 6) {
      shoves.push({ x: e.x, y: e.y, sx: e.sx, sy: e.sy, a: e.a, k: e.k, R: Math.hypot(e.x - e.sx, e.y - e.sy) * 1.45, color: G.skin?.colors?.a ?? '#67e8f9', life: 0.45, max: 0.45 });
    }
    burst(e.x, e.y, '#e2e8f0', 3 + Math.round(e.k * 4), 0.22, 0.007, 0.3, Math.cos(e.a) * 0.08, Math.sin(e.a) * 0.08);
  });
  on('hit', (e) => {
    burst(e.x, e.y, '#f43f5e', 20, 0.45, 0.018, 0.7);
    ring(e.x, e.y, '#f43f5e', 0.02, 0.6, 0.5, 0.012);
  });
  on('shieldBreak', (e) => ring(e.x, e.y, '#34d399', 0.03, 0.5, 0.5, 0.012));
  on('planetShield', (e) => {
    burst(e.x, e.y, '#bfdbfe', 14, 0.4, 0.012, 0.55);
    ring(e.x, e.y, '#60a5fa', 0.01, 0.35, 0.45, 0.01);
    ring(0, 0, '#60a5fa', (G.planetR ?? 0.08) * 1.2, 0.25, 0.6, 0.008);
  });
  on('clean', () => ring(0, 0, '#22d3ee', 0.08, 1.4, 1, 0.012));
  on('overload', () => ring(0, 0, '#f43f5e', 0.08, 1.2, 0.9, 0.016));
}
