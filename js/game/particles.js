// Partículas, ondas, esquirlas, nubes y textos flotantes desde pools.
import { BALANCE as B } from '../config/balance.js';
import { baked, onRebake } from '../core/baked.js';
import { createPool, swapRemove } from '../core/pool.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { G, DV } from '../core/state.js';
import { glowDot, debrisSprite, SPRITE_PAD } from './sprites.js';
import { rand, TAU } from './physics.js';
import { mix, rgba } from './color.js';
import { blast, blastCount, updateBlasts, drawBlasts, clearBlasts } from './blasts.js';

const parts = [];
const rings = [];
const pops = [];
const partPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 0, color: '' }), null, 200);
const ringPool = createPool(() => ({ x: 0, y: 0, r: 0, vr: 0, life: 0, max: 1, color: '', w: 0 }), null, 16);
const popPool = createPool(() => ({ x: 0, y: 0, life: 0, max: 1, tex: null, tag: '' }), (p) => { if (p.tex) p.tex.home.push(p.tex); p.tex = null; }, 24);
// Esquirlas (trozos sólidos que giran) y nubes (gas, polvo) para las destrucciones
const shards = [];
const clouds = [];
const shardPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, size: 0, life: 0, max: 1, color: '', shape: null, glow: false, fl: 0, fs: 0 }), null, 120);
// Trozos del dibujo real de una pieza al romperse (ver chunkify)
export const chunks = []; // son sólidos: chocan con las piezas (hazardfx.js · updateChunks)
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
// Tamaño de lo que sueltan los meteoros y tóxicos al romperse (esquirlas, chispas, perdigones,
// gotas): en táctil la pantalla es pequeña y se perdían; en PC algo más grandes también.
// Solo cambia el dibujo, no el alcance de daño. setFxSize lo activa mientras se crean.
let fxSize = 1;
export const hzVis = () => (G?.touch ? 1.5 : 1.15);
export function setFxSize(k) {
  fxSize = k;
}
export const setParticleDensity = (k) => { fxMul = k; };
// SATURACIÓN: cuando ya hay mucho en pantalla (chispas, esquirlas y también piezas en
// órbita por encima de 35), las explosiones SIGUIENTES sueltan menos. Una rotura suelta sale
// siempre completa; en una cadena con la órbita llena los destellos ya se tapan unos a otros
let skip = 0;
let skipOne = 0;
const crowd = () => {
  if (!G) return 1;
  const load = parts.length + bursts.length * 4 + shards.length + blastCount() * 3 + Math.max(0, G.debris.length - 35) * 2;
  return Math.max(0.35, Math.min(1, 1.35 - load / (G.touch ? 230 : 420)));
};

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
  // pluma (Seraph): hoja larga con la punta redondeada y el cañón fino
  feather: [0, -1.45, 0.2, -1.2, 0.3, -0.6, 0.28, 0.1, 0.18, 0.7, 0.05, 1.05, 0, 1.35, -0.05, 1.05, -0.18, 0.7, -0.28, 0.1, -0.3, -0.6, -0.2, -1.2],
};

export function shard(x, y, vx, vy, size, color, shape, life = 0.8, glow = false) {
  if (shards.length >= cap * 0.4) return;
  if ((skip += 1 - crowd()) >= 1) {
    skip -= 1;
    return;
  }
  const p = shardPool.acquire();
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.rot = rand(0, TAU); p.vr = rand(-9, 9);
  // volteo 3D: la esquirla se aplana y vuelve al girar sobre sí misma (destella al encararse)
  p.fl = rand(0, TAU); p.fs = rand(4, 11);
  // las rocas usan una de tres siluetas para que no se repitan
  const sh = shape === 'rock' ? ['rock', 'rock2', 'rock3'][(Math.random() * 3) | 0] : shape;
  p.size = size * fxSize; p.color = color; p.shape = SHAPES[sh] ?? SHAPES.tri;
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

// ─── RÁFAGAS HORNEADAS ─────────────────────────────────────────────────────
// Una explosión son 10–30 chispas que salen del mismo punto, frenan igual y se apagan. Eran 10–30
// órdenes por explosión y fotograma: los picos de una partida (más de 200) venían casi enteros de
// aquí. Todas siguen la misma ley, así que la ráfaga completa se dibuja como UNA imagen que crece:
//  · cada fotograma de la tira se hornea la primera vez que hace falta (sin tirón al explotar) y
//    queda guardado para las siguientes del mismo color y proporción
//  · el crecimiento es continuo (la imagen se escala con la ley exacta de avance), no a saltos
//  · cada ráfaga lleva su propio giro y puede ir reflejada: no se ven dos iguales
const bursts = [];
const burstPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, v: 0, life: 0, max: 1, c: 1, s: 0, m: 1, tex: null }), null, 40);
const BF = 14; // fotogramas de la tira
const BZ = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 96 : 128; // px por fotograma
const strips = baked(new Map());
const FR = 2.2; // rozamiento de las chispas (el mismo de updateParticles)
const reach = (t) => (1 - Math.exp(-FR * t)) / FR;
const BN = [5, 7, 10, 14, 19, 26];
const near = (L, v) => L.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b));
function burstStrip(color, n, q, life) {
  // q: tamaño de la chispa respecto al alcance (en pasos de √2) · life: en tres clases
  const qi = Math.max(-12, Math.min(3, Math.round(Math.log2(q) * 2)));
  const N = near(BN, n);
  const lc = life < 0.45 ? 0.35 : life < 0.8 ? 0.6 : 1;
  const key = `${color}${N}:${qi}:${lc}`;
  let S = strips.get(key);
  if (S) {
    strips.delete(key); // la usada más reciente, al final
    strips.set(key, S);
    return S;
  }
  if (strips.size >= 16) strips.delete(strips.keys().next().value);
  const L = [];
  for (let i = 0; i < N; i++) L.push(rand(0, TAU), rand(0.3, 1), rand(0.6, 1), rand(0.6, 1.4) * 2 ** (qi / 2));
  // media caja: el alcance y el radio de la chispa más grande
  const box = 1 + 1.4 * 2 ** (qi / 2);
  S = { fr: new Array(BF), L, lc, box, wide: box * box > 3 * N * 4 ** (qi / 2) };
  strips.set(key, S);
  return S;
}
function bakeBurst(S, f, color) {
  // cada momento en su lienzo: retocar una lámina que ya se está mostrando obliga a mandarla entera
  // otra vez a la gráfica
  const cv = (S.fr[f] = Object.assign(document.createElement('canvas'), { width: BZ, height: BZ }));
  const g = cv.getContext('2d');
  const k = BZ / 2 / S.box;
  const u = (f + 0.5) / BF;
  const e = reach(u * S.lc) / reach(S.lc);
  g.setTransform(k, 0, 0, k, BZ / 2, BZ / 2);
  g.globalCompositeOperation = 'lighter';
  const img = glowDot(color);
  for (let i = 0; i < S.L.length; i += 4) {
    const a = 1 - u / S.L[i + 2]; // las de vida corta se apagan antes
    if (a < 0.05) continue;
    const s = S.L[i + 3] * (0.4 + a * 0.6);
    g.globalAlpha = a;
    g.drawImage(img, Math.cos(S.L[i]) * S.L[i + 1] * e - s, Math.sin(S.L[i]) * S.L[i + 1] * e - s, s * 2, s * 2);
  }
}
// chispa suelta: núcleo casi blanco y halo de su color
const dots = baked(new Map());
function sparkDot(color) {
  let c = dots.get(color);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 48, height: 48 });
  const g = c.getContext('2d');
  const q = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  const hot = mix(color, '#ffffff', 0.35);
  for (const [k, col, a] of [[0, hot, 1], [0.22, hot, 0.95], [0.34, color, 0.6], [0.55, color, 0.36], [0.8, color, 0.14], [1, color, 0]]) q.addColorStop(k, rgba(col, a));
  g.fillStyle = q;
  g.fillRect(0, 0, 48, 48);
  dots.set(color, c);
  return c;
}
function sparks(ctx, b, S, u, E, M) {
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  const img = sparkDot(b.color);
  ctx.globalAlpha = Math.min(1, (1 - u) * 1.8);
  const e = (reach(u * S.lc) / reach(S.lc)) * E;
  for (let i = 0; i < S.L.length; i += 4) {
    const a = 1 - u / S.L[i + 2];
    if (a < 0.05) continue;
    const X = Math.cos(S.L[i]) * S.L[i + 1] * e * b.m;
    const Y = Math.sin(S.L[i]) * S.L[i + 1] * e;
    const r = S.L[i + 3] * E * (0.4 + a * 0.6) * (0.6 + 0.4 * a) * 1.05;
    ctx.drawImage(img, b.x + X * b.c - Y * b.s - r, b.y + X * b.s + Y * b.c - r, r * 2, r * 2);
  }
}
function drawBursts(ctx, out) {
  const M = MT;
  for (const b of bursts) {
    const t = b.max - b.life;
    const u = t / b.max;
    const f = Math.min(BF - 1, (u * BF) | 0);
    const S = b.tex;
    const E = b.v * reach(b.max); // alcance total
    // ajuste continuo dentro del fotograma: entre su avance horneado y el avance exacto de ahora
    const z = reach(u * S.lc) / reach(((f + 0.5) / BF) * S.lc);
    const R = E * Math.max(0.75, Math.min(1.25, z)) * S.box;
    if (out(b, R)) continue;
    // Una ráfaga ancha de chispas pequeñas es casi toda vacío: pegarla como una imagen haría mezclar
    // cientos de miles de píxeles transparentes. Esas van chispa a chispa (la misma imagen: la
    // gráfica las pinta juntas); la tira queda para las compactas, donde casi todo el cuadro es luz.
    if (S.wide && R * G.S * G.dpr > BZ * 0.36) {
      sparks(ctx, b, S, u, E, M);
      continue;
    }
    if (!S.fr[f]) bakeBurst(S, f, b.color);
    const c = b.c * R;
    const s = b.s * R;
    const m = b.m;
    ctx.globalAlpha = 1;
    ctx.setTransform(M.a * c * m + M.c * s * m, M.b * c * m + M.d * s * m, -M.a * s + M.c * c, -M.b * s + M.d * c, M.a * b.x + M.c * b.y + M.e, M.b * b.x + M.d * b.y + M.f);
    ctx.drawImage(S.fr[f], -1, -1, 2, 2);
  }
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
}

// Deja hecha la ráfaga que se va a ver (mismos datos que burst)
export function prepBurst(color, n, speed, size, life) {
  const S = burstStrip(color, Math.round(n * fxMul), (size * (1 + (fxSize - 1) * 0.5)) / (speed * reach(life)), life);
  if (!S.wide) for (let f = 0; f < BF; f++) if (!S.fr[f]) bakeBurst(S, f, color);
}
export function burst(x, y, color, n, speed = 0.25, size = 0.012, life = 0.6, dirX = 0, dirY = 0) {
  const cr = crowd();
  if (G && n * fxMul >= 4.5 && speed > 0.02) {
    if (bursts.length >= 48) return;
    const s = size * (1 + (fxSize - 1) * 0.5);
    const b = burstPool.acquire();
    const a = rand(0, TAU);
    b.x = x; b.y = y; b.vx = dirX; b.vy = dirY; b.v = speed; b.color = color;
    b.life = b.max = life;
    b.c = Math.cos(a); b.s = Math.sin(a); b.m = Math.random() < 0.5 ? -1 : 1;
    b.tex = burstStrip(color, Math.round(n * fxMul * cr), s / (speed * reach(life)), life);
    bursts.push(b);
    return;
  }
  if (n > 1) n = Math.max(1, Math.round(n * fxMul * cr));
  else if (cr < 0.75 && size < 0.012 && (skipOne += 1 - cr) >= 1) {
    skipOne -= 1; // goteo continuo de brasas y motas sueltas: también se aclara
    return;
  }
  for (let i = 0; i < n && parts.length < cap; i++) {
    const p = partPool.acquire();
    const a = rand(0, TAU);
    const v = speed * rand(0.3, 1);
    p.x = x;
    p.y = y;
    p.vx = Math.cos(a) * v + dirX;
    p.vy = Math.sin(a) * v + dirY;
    p.life = p.max = life * rand(0.6, 1);
    p.size = size * rand(0.6, 1.4) * (1 + (fxSize - 1) * 0.5); // chispas: la mitad (se suman en brillo)
    p.color = color;
    parts.push(p);
  }
}

export function ring(x, y, color, r0, vr, life, w = 0.006) {
  const r = ringPool.acquire();
  r.x = x; r.y = y; r.r = r0; r.vr = vr; r.life = r.max = life; r.color = color; r.w = w;
  rings.push(r);
}

// NÚMEROS Y RÓTULOS FLOTANTES: el texto (contorno oscuro, relleno con luz arriba) se pinta una vez al
// nacer en su propio lienzo (se reutilizan); después es una imagen que entra con rebote y sube
let POPH = 0;
const POPN = 20;
const popFree = [[], []]; // cortos («+120») · largos: la gráfica recibe solo el lienzo que hace falta
const popLate = []; // celular: como mucho 2 rótulos nuevos pintados por fotograma; los demás, en el siguiente
let popN = 0;
// tag: rótulo que se va actualizando (la cadena): el nuevo sustituye al anterior
export function popup(x, y, text, color, size = 14, tag = '') {
  if (tag) for (const p of pops) if (p.tag === tag) p.life = Math.min(p.life, 0.08);
  if (pops.length + popLate.length >= POPN || !G) return;
  if (G.touch && popN >= 2) return void popLate.push([x, y, text, color, size, tag]);
  size = Math.round(size * B.size.popup[+G.touch]);
  const h = Math.ceil(30 * G.dpr);
  if (h !== POPH) {
    if (pops.length) return; // cambió la resolución con rótulos en pantalla: espera al siguiente
    POPH = h;
    for (const [k, w] of [[0, 104], [1, 300]]) {
      popFree[k].length = 0;
      for (let i = 0; i < POPN; i++) popFree[k].push({ cv: Object.assign(document.createElement('canvas'), { width: Math.ceil(w * G.dpr), height: h }), w: 0, key: '', home: popFree[k] });
    }
  }
  const free = popFree[text.length > 6 ? 1 : 0];
  const key = `${text}|${color}|${size}`;
  const same = free.findIndex((f) => f.key === key); // ya pintado hace poco: se usa tal cual
  const s = free.splice(Math.max(0, same), 1)[0]; // si no, el que lleva más rato libre
  if (!s) return;
  if (same < 0) {
    popN++;
    s.key = key;
    paintPop(s, text, color, size, h);
  }
  const p = popPool.acquire();
  p.x = x; p.y = y; p.life = p.max = 0.9; p.tex = s; p.tag = tag;
  pops.push(p);
}
function paintPop(s, text, color, size, h) {
  const W = s.cv.width;
  const g = s.cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, h);
  g.font = FONTS[size * G.dpr] ??= `800 ${size * G.dpr}px "JetBrains Mono", monospace`;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  s.w = Math.min(W, Math.ceil(g.measureText(text).width + 12 * G.dpr));
  const cx = s.w / 2;
  const cy = h / 2;
  const max = s.w - 8 * G.dpr;
  g.strokeStyle = 'rgba(3,7,18,.8)';
  g.lineWidth = 4 * G.dpr;
  g.strokeText(text, cx, cy, max);
  const q = g.createLinearGradient(0, cy - size * G.dpr * 0.5, 0, cy + size * G.dpr * 0.5);
  q.addColorStop(0, mix(color, '#ffffff', 0.7));
  q.addColorStop(0.55, color);
  g.fillStyle = q;
  g.fillText(text, cx, cy, max);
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
  // con mucha chispa viva, las que ya salieron se apagan antes (no salen menos de golpe)
  const fast = Math.min(2, 1 + Math.max(0, parts.length - 90) / 130);
  if (fast > 1) for (const p of parts) p.life -= dt * (fast - 1);
  tick(parts, partPool, dt, (p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f; });
  tick(bursts, burstPool, dt, (p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f; });
  tick(rings, ringPool, dt, (r) => { r.r += r.vr * dt; });
  tick(pops, popPool, dt, (p) => { p.y -= 0.06 * dt; });
  popN = 0;
  for (let i = Math.min(2, popLate.length); i > 0; i--) popup(...popLate.shift());
  for (let i = shoves.length - 1; i >= 0; i--) if ((shoves[i].life -= dt) <= 0) swapRemove(shoves, i);
  const fs = Math.exp(-1.3 * dt);
  tick(shards, shardPool, dt, (p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= fs; p.vy *= fs; p.rot += p.vr * dt; p.fl += p.fs * dt; });
  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    if ((c.life -= dt) <= 0) {
      freeChunk(c.tex);
      swapRemove(chunks, i);
      continue;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= fs;
    c.vy *= fs;
    c.rot += c.vr * dt;
    // cada trozo al rojo deja su rastro en un trazo común (drawChunks) y alguna chispa
    if (c.hot && fxMul >= 1 && Math.random() < dt * 3) burst(c.x, c.y, c.hot, 1, 0.03, c.r * 0.35, 0.35);
  }
  const fc = Math.exp(-1.6 * dt);
  updateBlasts(dt);
  tick(clouds, cloudPool, dt, (c) => { c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= fc; c.vy *= fc; });
}

// Esquirla con volumen: cara clara hacia la luz (arriba-izquierda), cara oscura en sombra,
// arista iluminada y volteo 3D (se aplana al girar y destella cuando se encara a la luz)
// ─── ESQUIRLAS HORNEADAS ─────────────────────────────────────────────────────────────
// Cada esquirla era un polígono trazado tres veces por fotograma (relleno, sombra y borde:
// ~30 llamadas). Su forma en pantalla es SIEMPRE la de su figura unidad estirada, girada y
// aplastada (el «volteo»): una transformación afín. Así que la figura con su relleno, su
// mitad en sombra (o con brillo) y su borde se dibuja UNA vez por figura y color, y cada
// esquirla se pega con su matriz: 2 llamadas (setTransform + drawImage). Misma geometría.
const SK = BZ > 96 ? 34 : 22; // px del dibujo por unidad de la figura (las esquirlas miden 4–20 px)
// Todas las figuras van en un lienzo compartido (páginas de 16): crear un lienzo por figura
// en plena explosión daba tirones, y con una sola imagen de origen la GPU las pinta juntas
const SLOT = BZ > 96 ? 112 : 78;
const PER = 4;
const PAGE = SLOT * PER; // pequeñas: al añadir una figura hay que volver a mandar la página a la gráfica
let page = null;
let slot = 0;
const shardTex = baked(new Map());
function shardSprite(shape, color, mode, flat = 1) {
  // flat: aplastado del volteo en esa banda (el núcleo se hornea ya compensado: sale redondo)
  // mode: 0 cara en sombra · 1 cara iluminada · 2 plana (Ligera) · 3 brillante (solo relleno)
  let byShape = shardTex.get(shape);
  if (!byShape) shardTex.set(shape, (byShape = new Map()));
  const key = color + mode + (mode === 3 ? flat : '');
  let t = byShape.get(key);
  if (t) return t;
  let x0 = 0;
  let y0 = 0;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < shape.length; i += 2) {
    x0 = Math.min(x0, shape[i]);
    x1 = Math.max(x1, shape[i]);
    y0 = Math.min(y0, shape[i + 1]);
    y1 = Math.max(y1, shape[i + 1]);
  }
  const core = mode === 3 ? 0.45 : 0; // el núcleo brillante también cabe en la imagen
  x0 = Math.min(x0, -core);
  x1 = Math.max(x1, core);
  y0 = Math.min(y0, -core / flat);
  y1 = Math.max(y1, core / flat);
  const pad = 0.12;
  const w = x1 - x0 + pad * 2;
  const h = y1 - y0 + pad * 2;
  const u = Math.min(SK, (SLOT - 2) / Math.max(w, h));
  if (!page || slot >= PER * PER) {
    page = document.createElement('canvas');
    page.width = page.height = PAGE;
    slot = 0;
  }
  const sx = (slot % PER) * SLOT;
  const sy = Math.floor(slot / PER) * SLOT;
  slot++;
  const g = page.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.setTransform(u, 0, 0, u, sx + 1 + (pad - x0) * u, sy + 1 + (pad - y0) * u);
  const path = (n = shape.length / 2) => {
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const j = (i * 2) % shape.length;
      if (i) g.lineTo(shape[j], shape[j + 1]);
      else g.moveTo(shape[j], shape[j + 1]);
    }
    g.closePath();
  };
  path();
  g.fillStyle = color;
  g.fill();
  if (mode < 2) {
    // sombra en la mitad opuesta a la luz (o brillo si está encarada), y borde oscuro
    g.fillStyle = mode ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.32)';
    path(Math.floor(shape.length / 4) + 1);
    g.fill();
    path();
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 0.1;
    g.stroke();
  }
  if (core) {
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowDot('#ffffff'), -core, -core / flat, core * 2, (core * 2) / flat);
  }
  t = { c: page, sx: sx + 1, sy: sy + 1, sw: w * u, sh: h * u, ox: x0 - pad, oy: y0 - pad, w, h };
  byShape.set(key, t);
  return t;
}
let MT = null; // transformación del mundo durante drawParticles

function drawShard(ctx, p) {
  const k = p.life / p.max;
  const s = p.size * (0.55 + 0.45 * k);
  const flip = Math.cos(p.fl);
  const sy = 0.3 + 0.7 * Math.abs(flip);
  const c = Math.cos(p.rot);
  const n = Math.sin(p.rot);
  ctx.globalAlpha = Math.min(1, k * 1.6);
  const t = shardSprite(p.shape, p.color, p.glow ? 3 : fxMul < 1 ? 2 : flip > 0 ? 1 : 0, p.glow ? (sy < 0.45 ? 0.38 : sy < 0.7 ? 0.57 : 0.86) : 1);
  // matriz de la esquirla (figura unidad → mundo) compuesta con la del mundo
  const a = c * s;
  const b = n * s;
  const cc = -n * s * sy;
  const d = c * s * sy;
  const M = MT;
  ctx.setTransform(M.a * a + M.c * b, M.b * a + M.d * b, M.a * cc + M.c * d, M.b * cc + M.d * d, M.a * p.x + M.c * p.y + M.e, M.b * p.x + M.d * p.y + M.f);
  ctx.drawImage(t.c, t.sx, t.sy, t.sw, t.sh, t.ox, t.oy, t.w, t.h);
  if (p.glow) return; // el núcleo brillante ya va en su imagen (1 orden en vez de 2)
  if (fxMul < 1) return; // calidad Ligera: esquirla plana (sin sombra ni destello)
  // destello breve cuando la cara se encara a la luz
  if (flip > 0.9) GL.push(p.x, p.y, s * 0.8 * (flip - 0.9) * 10, ctx.globalAlpha); // se pintan juntos al final
}
const GL = []; // destellos de las esquirlas de este fotograma (x, y, tamaño, brillo)

// La pieza se parte en trozos DE SU PROPIO DIBUJO: cuñas con bordes de rotura dentados que
// salen despedidas girando y se apagan. e: { x, y, vx, vy, r, rot, d | type+variant }
// o: { n, speed, hot (color del borde al rojo / brillante), inherit, life }
export function chunkify(e, o = {}) {
  const type = e.d?.type ?? e.type;
  // Los de un peligro golpean las piezas: son parte de la partida y salen siempre, haya o no hueco
  const must = !!(type?.hazard || type?.heavy);
  const max = must ? 72 : CHUNK_MAX;
  if (!type || !G || chunks.length >= max) return;
  // presupuesto por fotograma: en una cadena de roturas, las que no caben se quedan con sus
  // esquirlas y su polvo (sin trozos) en vez de frenar el fotograma
  const now = performance.now();
  if (now - bakeAt > 12) {
    bakeAt = now;
    bakeN = 0;
  }
  if (!must && bakeN >= (crowd() < 0.7 ? 5 : BAKE_FRAME)) return;
  const img = debrisSprite(type, e.d?.variant ?? e.variant ?? 0, (e.r ?? 0.015) * DV * G.S * G.dpr); // el mismo tamaño que se ve: no se genera otra imagen al romperse
  if (!img) return;
  const r = e.r ?? 0.015;
  const pxU = img.width / (SPRITE_PAD * 2); // px del sprite por radio
  const cls = e.d?.cls ?? e.cls; // un meteoro grande se parte en más trozos; uno pequeño, en tres
  const n = o.n ?? (must ? (cls === 'large' ? 5 : cls === 'small' ? 3 : 4) : G.quality === 'low' ? 3 : crowd() < 0.8 ? 3 : Math.max(3, Math.min(5, Math.round(2 + r / 0.007))));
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
  // cada trozo pesa su parte de la pieza (type.mass; en un meteoro, la de su tamaño)
  const m = ((e.d?.mass ?? e.mass ?? type.mass ?? 1) * 1.5) / n;
  const vx0 = (e.vx ?? 0) * (o.inherit ?? 0.35);
  const vy0 = (e.vy ?? 0) * (o.inherit ?? 0.35);
  const sp = o.speed ?? 0.16;
  const sheet = takeSheet();
  for (let i = 0; i < n && chunks.length < max; i++) {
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
    const life = (o.life ?? 1.5) * (0.8 + Math.random() * 0.4);
    // bordes de rotura visibles: solo los tramos interiores de las dos líneas (el contorno
    // exterior es el del propio dibujo)
    const cut = [A.slice(0, 6), B.slice(0, 6)];
    const tex = bake(sheet, i, img, poly, cut, pxU, o.hot);
    if (!tex) continue;
    bakeN++;
    chunks.push({
      tex, cx: lx, cy: ly, r,
      x: e.x + wx * r, y: e.y + wy * r,
      vx: vx0 + ux * v, vy: vy0 + uy * v,
      rot, vr: (Math.random() - 0.5) * 9,
      life, max: life, hot: o.hot ?? null,
      m, rad: r * 0.45, hits: 0, last: e.d ?? null, // para sus choques
    });
  }
}

// Cada trozo se hornea UNA vez (recorte + bordes de rotura): por fotograma solo cuesta un drawImage.
// Los trozos de una misma rotura van juntos en una lámina pequeña, que se reutiliza cuando ya se
// apagaron todos. Con una sola lámina para todas las roturas, cada una obligaba a mandar de nuevo a la
// gráfica 1,2 MB que se estaban mostrando: era un tirón por explosión.
const TEX = 64; // px de cada hueco
const CUTS = 5; // trozos por rotura, como mucho
const freeSheets = [];
const takeSheet = () => freeSheets.shift() ?? { cv: Object.assign(document.createElement('canvas'), { width: TEX * CUTS, height: TEX }), used: 0 };
function freeChunk(t) {
  if (--t.sheet.used <= 0) freeSheets.push(t.sheet);
}
function bake(sheet, slot, img, poly, cut, pxU, hot) {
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
  sheet.used++;
  const c = { sheet, img: sheet.cv, sx: slot * TEX };
  const g = sheet.cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(c.sx, 0, TEX, TEX);
  g.globalCompositeOperation = 'source-over';
  g.setTransform(u, 0, 0, u, c.sx - x0 * u + 1, 1 - y0 * u);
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
  return c;
}

// Rastro de un trozo al rojo: una estela horneada por color, de la punta (derecha) a la cola
const tails = baked(new Map());
function tail(color) {
  let c = tails.get(color);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 64, height: 16 });
  const g = c.getContext('2d');
  const q = g.createLinearGradient(0, 0, 64, 0);
  q.addColorStop(0, rgba(color, 0));
  q.addColorStop(0.85, color);
  q.addColorStop(1, color);
  g.strokeStyle = q;
  g.lineCap = 'round';
  for (const [w, a] of [[14, 0.3], [10, 0.5], [6, 1]]) {
    g.globalAlpha = a;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(8, 8);
    g.lineTo(56, 8);
    g.stroke();
  }
  tails.set(color, c);
  return c;
}
function drawChunks(ctx) {
  const M = MT;
  if (fxMul >= 1) {
    ctx.globalCompositeOperation = 'lighter';
    for (const c of chunks) {
      const f = c.life / c.max;
      if (!c.hot || f < 0.3) continue;
      const v = Math.hypot(c.vx, c.vy);
      const L = 0.16 * f * v; // largo
      const w = c.r * 0.29; // semiancho
      if (L < w * 0.4) continue; // casi parado: lo tapa el propio trozo
      const a = c.vx / v;
      const b = c.vy / v;
      ctx.globalAlpha = 0.45;
      ctx.setTransform(M.a * a + M.c * b, M.b * a + M.d * b, -M.a * b + M.c * a, -M.b * b + M.d * a, M.a * c.x + M.c * c.y + M.e, M.b * c.x + M.d * c.y + M.f);
      ctx.drawImage(tail(c.hot), -L - w, -w, L + w * 2, w * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const c of chunks) {
    const k = c.life / c.max;
    const sc = c.r * (0.7 + 0.3 * Math.min(1, k * 2));
    const t = c.tex;
    ctx.globalAlpha = Math.min(1, k * 2.5);
    // trasladar · girar · escalar en una sola matriz (2 llamadas en vez de 6)
    const a = Math.cos(c.rot) * sc;
    const b = Math.sin(c.rot) * sc;
    ctx.setTransform(M.a * a + M.c * b, M.b * a + M.d * b, -M.a * b + M.c * a, -M.b * b + M.d * a, M.a * c.x + M.c * c.y + M.e, M.b * c.x + M.d * c.y + M.f);
    ctx.drawImage(t.img, t.sx, 0, TEX, TEX, t.ox - c.cx - 1 / t.u, t.oy - c.cy - 1 / t.u, TEX / t.u, TEX / t.u);
  }
  ctx.setTransform(MT.a, MT.b, MT.c, MT.d, MT.e, MT.f);
}

export function clearParticles() {
  clearBlasts();
  shoves.length = 0;
  for (const c of chunks) freeChunk(c.tex);
  chunks.length = 0;
  popLate.length = 0;
  for (const [list, pool] of [[parts, partPool], [bursts, burstPool], [rings, ringPool], [pops, popPool], [shards, shardPool], [clouds, cloudPool]]) {
    for (const o of list) pool.release(o);
    list.length = 0;
  }
}

const byCol = new Map(); // chispas por color (listas reutilizadas)
// ctx con transformación de mundo aplicada; los textos se dibujan en píxeles de pantalla.
export function drawParticles(ctx, G) {
  MT = ctx.getTransform(); // una vez por fotograma
  // Lo que cae fuera de la pantalla no se manda a dibujar (en vertical, el anillo casi toca los
  // lados y muchas chispas salen), y las chispas casi apagadas tampoco: no se ven
  const vx0 = -G.ox / G.S;
  const vy0 = -G.oy / G.S;
  const vx1 = (G.W - G.ox) / G.S;
  const vy1 = (G.H - G.oy) / G.S;
  const out = (p, r) => p.x + r < vx0 || p.x - r > vx1 || p.y + r < vy0 || p.y - r > vy1;
  // Nubes de gas/polvo (mezcla normal) y esquirlas sólidas
  for (const c of clouds) {
    const k = c.life / c.max;
    const r = c.r1 + (c.r0 - c.r1) * k * k;
    ctx.globalAlpha = c.a * Math.min(1, k * 1.8) * Math.min(1, (1 - k) * 8 + 0.2);
    ctx.drawImage(glowDot(c.color), c.x - r, c.y - r, r * 2, r * 2);
  }
  if (blastCount()) drawBlasts(ctx, MT, out);
  if (chunks.length) drawChunks(ctx);
  GL.length = 0;
  for (const p of shards) if (!p.glow && !out(p, p.size * 2.6)) drawShard(ctx, p);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of shards) if (p.glow && !out(p, p.size * 2.6)) drawShard(ctx, p);
  ctx.setTransform(MT.a, MT.b, MT.c, MT.d, MT.e, MT.f);
  for (let i = 0; i < GL.length; i += 4) {
    ctx.globalAlpha = GL[i + 3];
    ctx.drawImage(glowDot('#ffffff'), GL[i] - GL[i + 2], GL[i + 1] - GL[i + 2], GL[i + 2] * 2, GL[i + 2] * 2);
  }
  if (bursts.length) drawBursts(ctx, out);
  // Las chispas suman luz: el orden no cambia el resultado. Agrupadas por color, las del mismo
  // color salen seguidas de la misma imagen y la GPU las pinta en una sola tanda
  for (const l of byCol.values()) l.length = 0;
  for (const p of parts) {
    if (p.life / p.max < 0.05 || out(p, p.size)) continue;
    let l = byCol.get(p.color);
    if (!l) byCol.set(p.color, (l = []));
    l.push(p);
  }
  for (const [col, l] of byCol) {
    if (!l.length) continue;
    const img = glowDot(col);
    for (const p of l) {
      const a = p.life / p.max;
      const s = p.size * (0.4 + a * 0.6);
      ctx.globalAlpha = a;
      ctx.drawImage(img, p.x - s, p.y - s, s * 2, s * 2);
    }
  }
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
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const p of pops) {
      if (!p.tex) continue;
      const a = p.life / p.max;
      const t = (1 - a) * p.max;
      // entra de golpe (crece de más y se asienta), sube y se apaga
      const k = (t < 0.07 ? 0.5 + (t / 0.07) * 0.75 : t < 0.18 ? 1.25 - ((t - 0.07) / 0.11) * 0.25 : 1);
      const w = p.tex.w * k;
      const h = POPH * k;
      ctx.globalAlpha = Math.min(1, a * 2.4);
      // siempre entero dentro de la pantalla
      const X = Math.max(w / 2, Math.min(G.W * G.dpr - w / 2, (G.ox + p.x * G.S) * G.dpr));
      const Y = Math.max(h / 2, Math.min(G.H * G.dpr - h / 2, (G.oy + p.y * G.S) * G.dpr));
      ctx.drawImage(p.tex.cv, 0, 0, p.tex.w, POPH, X - w / 2, Y - h / 2, w, h);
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
  // (desde ×3 la cuenta va en grande: combo.js)
  on('carom', (e) => e.n < 3 && popup(e.x * 0.9, e.y * 0.9 + 0.04, t('toast.carom', { n: e.n }), '#f0abfc', 15, 'cadena'));
  // Reacción en cadena (modo): pulso devuelto por una cadena larga
  on('pulsesGain', (e) => e.x != null && popup(e.x * 0.86, e.y * 0.86 - 0.05, t('toast.pulses', { n: e.n }), '#5eead4', 15));
  // pulso: la onda propia de cada nave vive en pulsewave.js
  on('ability', (e) => {
    ring(e.x, e.y, e.color, 0.02, 0.9, 0.6, 0.014);
    burst(e.x, e.y, e.color, 24, 0.5, 0.016, 0.7);
  });
  on('powerup', (e) => blast('gain', e.x, e.y, { color: e.color, k: 1.4 }));
  on('clank', (e) => blast('clank', e.x, e.y));
  on('shove', (e) => {
    if (shoves.length < 6) {
      shoves.push({ x: e.x, y: e.y, sx: e.sx, sy: e.sy, a: e.a, k: e.k, R: Math.hypot(e.x - e.sx, e.y - e.sy) * 1.45, color: G.skin?.colors?.a ?? '#67e8f9', life: 0.45, max: 0.45 });
    }
    blast('clank', e.x, e.y, { k: 0.8 + e.k * 0.6 });
  });
  on('hit', (e) => {
    // contra el planeta basta la onda roja: el golpe lo cuenta planethit.js
    blast(e.planet ? 'hitPlanet' : 'hit', e.x, e.y);
  });
  on('shieldBreak', (e) => ring(e.x, e.y, '#34d399', 0.03, 0.5, 0.5, 0.012));
  on('planetShield', (e) => {
    blast('gain', e.x, e.y, { color: '#60a5fa', k: 1.3 });
    ring(0, 0, '#60a5fa', (G.planetR ?? 0.08) * 1.2, 0.25, 0.6, 0.008);
  });
  on('clean', () => ring(0, 0, '#22d3ee', 0.08, 1.4, 1, 0.012));
  on('overload', () => {
    // colapso de Kessler: tres ondas desde el planeta (roja, naranja y blanca)
    ring(0, 0, '#f43f5e', 0.08, 1.2, 0.9, 0.016);
    ring(0, 0, '#fb923c', 0.06, 0.85, 1.1, 0.01);
    ring(0, 0, '#ffffff', 0.05, 1.6, 0.6, 0.006);
  });
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  POPH = 0;
  pops.length = popLate.length = 0;
  page = null;
  slot = 0;
  freeSheets.length = 0;
  chunks.length = 0;
});
