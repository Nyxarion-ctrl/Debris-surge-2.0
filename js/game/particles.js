// Partículas, ondas, esquirlas, nubes y textos flotantes desde pools.
import { createPool, swapRemove } from '../core/pool.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { G } from '../core/state.js';
import { glowDot } from './sprites.js';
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
const shardPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, size: 0, life: 0, max: 1, color: '', shape: null, glow: false }), null, 120);
const cloudPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, r0: 0, r1: 0, life: 0, max: 1, color: '', a: 0.5 }), null, 24);
let cap = 400;
const FONTS = {}; // tamaño → cadena de fuente ya construida
// Destellos del escudo de proa al empujar algo pesado (pocos a la vez: no hace falta pool)
const shoves = [];

export const setParticleCap = (n) => { cap = n; };
// Más chispas por explosión en Ultra y menos en Ligera (solo lo visual)
let fxMul = 1;
export const setParticleDensity = (k) => { fxMul = k; };

// Formas de esquirla en radio 1 (x, y alternados)
export const SHAPES = {
  tri: [0, -1, 0.9, 0.7, -0.8, 0.6],
  quad: [-0.8, -0.6, 0.9, -0.4, 0.7, 0.7, -0.6, 0.8],
  sliver: [0, -1.4, 0.22, 0, 0, 1.1, -0.18, 0],
  rock: [0.9, 0, 0.5, 0.8, -0.4, 0.9, -1, 0.1, -0.5, -0.8, 0.4, -0.9],
  rune: [0, -1, 0.55, 0, 0, 1, -0.55, 0],
  ray: [0, -2.6, 0.12, 0, 0, 0.6, -0.12, 0],
  // chapa de casco doblada (con muesca de rotura), costilla y placa de contención hexagonal
  plate: [-1, -0.55, 0.35, -0.7, 0.55, -0.2, 1, -0.35, 0.8, 0.6, -0.7, 0.75],
  rib: [-1.5, -0.16, 1.5, -0.24, 1.45, 0.16, -1.4, 0.22],
  hexp: [1, 0, 0.5, 0.87, -0.5, 0.87, -1, 0, -0.5, -0.87, 0.5, -0.87],
};

export function shard(x, y, vx, vy, size, color, shape, life = 0.8, glow = false) {
  if (shards.length >= cap * 0.4) return;
  const p = shardPool.acquire();
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.rot = rand(0, TAU); p.vr = rand(-9, 9);
  p.size = size; p.color = color; p.shape = SHAPES[shape] ?? SHAPES.tri;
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
  tick(shards, shardPool, dt, (p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= fs; p.vy *= fs; p.rot += p.vr * dt; });
  const fc = Math.exp(-1.6 * dt);
  tick(clouds, cloudPool, dt, (c) => { c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= fc; c.vy *= fc; });
}

function drawShard(ctx, p) {
  const k = p.life / p.max;
  const s = p.size * (0.55 + 0.45 * k);
  const c = Math.cos(p.rot) * s;
  const n = Math.sin(p.rot) * s;
  const pts = p.shape;
  ctx.globalAlpha = Math.min(1, k * 1.6);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const x = p.x + pts[i] * c - pts[i + 1] * n;
    const y = p.y + pts[i] * n + pts[i + 1] * c;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.fill();
}

export function clearParticles() {
  shoves.length = 0;
  for (const [list, pool] of [[parts, partPool], [rings, ringPool], [pops, popPool], [shards, shardPool], [clouds, cloudPool]]) {
    for (const o of list) pool.release(o);
    list.length = 0;
  }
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
  for (const p of shards) if (!p.glow) drawShard(ctx, p);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of shards) if (p.glow) drawShard(ctx, p);
  for (const p of parts) {
    const a = p.life / p.max;
    const s = p.size * (0.4 + a * 0.6);
    ctx.globalAlpha = a;
    ctx.drawImage(glowDot(p.color), p.x - s, p.y - s, s * 2, s * 2);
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
  on('absorb', (e) => pts() && popup(e.x, e.y - 0.03, `+${e.pts}`, e.color, 13));
  on('expel', (e) => pts() && popup(e.x * 0.94, e.y * 0.94, `+${e.pts}`, '#fde68a', 16));
  on('hulkBreak', (e) => pts() && e.pts && popup(e.x, e.y - 0.04, `+${e.pts}`, '#c4b5fd', 16));
  on('carom', (e) => popup(e.x * 0.9, e.y * 0.9 + 0.04, t('toast.carom', { n: e.n }), '#f0abfc', 15));
  on('pulse', (e) => {
    ring(e.x, e.y, e.color, 0.02, e.r * 2.6, 0.38, 0.01);
    ring(e.x, e.y, '#ffffff', 0.01, e.r * 1.8, 0.25, 0.004);
    burst(e.x, e.y, e.color, 10, e.r * 2.4, 0.01, 0.35);
  });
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
