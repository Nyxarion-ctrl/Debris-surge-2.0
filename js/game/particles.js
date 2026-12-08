// Partículas, ondas y textos flotantes desde pools. Reaccionan a eventos del juego.
import { createPool, swapRemove } from '../core/pool.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { glowDot } from './sprites.js';
import { rand, TAU } from './physics.js';

const parts = [];
const rings = [];
const pops = [];
const partPool = createPool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 0, color: '' }), null, 200);
const ringPool = createPool(() => ({ x: 0, y: 0, r: 0, vr: 0, life: 0, max: 1, color: '', w: 0 }), null, 16);
const popPool = createPool(() => ({ x: 0, y: 0, text: '', life: 0, max: 1, color: '', size: 14 }), null, 24);
let cap = 400;

export const setParticleCap = (n) => { cap = n; };

export function burst(x, y, color, n, speed = 0.25, size = 0.012, life = 0.6, dirX = 0, dirY = 0) {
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
}

export function clearParticles() {
  for (const [list, pool] of [[parts, partPool], [rings, ringPool], [pops, popPool]]) {
    for (const o of list) pool.release(o);
    list.length = 0;
  }
}

// ctx con transformación de mundo aplicada; los textos se dibujan en píxeles de pantalla.
export function drawParticles(ctx, G) {
  ctx.globalCompositeOperation = 'lighter';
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
  ctx.globalCompositeOperation = 'source-over';

  if (pops.length) {
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of pops) {
      const a = p.life / p.max;
      ctx.globalAlpha = Math.min(1, a * 2);
      ctx.font = `700 ${p.size}px "JetBrains Mono", monospace`;
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, G.ox + p.x * G.S, G.oy + p.y * G.S);
    }
  }
  ctx.globalAlpha = 1;
}

export function initParticles() {
  on('absorb', (e) => {
    burst(e.x, e.y, e.color, 7, 0.16, 0.012, 0.45);
    popup(e.x, e.y - 0.03, `+${e.pts}`, e.color, 13);
  });
  on('expel', (e) => {
    burst(e.x, e.y, e.color, 14, 0.2, 0.016, 0.7, e.vx * 0.5, e.vy * 0.5);
    ring(e.x, e.y, e.color, 0.01, 0.25, 0.45, 0.005);
    popup(e.x * 0.94, e.y * 0.94, `+${e.pts}`, '#fde68a', 16);
  });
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
  on('hit', (e) => {
    burst(e.x, e.y, '#f43f5e', 20, 0.45, 0.018, 0.7);
    ring(e.x, e.y, '#f43f5e', 0.02, 0.6, 0.5, 0.012);
  });
  on('shieldBreak', (e) => ring(e.x, e.y, '#34d399', 0.03, 0.5, 0.5, 0.012));
  on('burn', (e) => burst(e.x, e.y, '#fb923c', 6, 0.08, 0.01, 0.4));
  on('impact', (e) => {
    burst(e.x, e.y, '#fb7185', 22, 0.3, 0.02, 0.8);
    ring(e.x, e.y, '#fb7185', 0.01, 0.3, 0.6, 0.01);
  });
  on('explode', (e) => {
    burst(e.x, e.y, '#fb923c', 26, 0.5, 0.02, 0.8);
    ring(e.x, e.y, '#f43f5e', 0.01, e.r * 3, 0.45, 0.012);
  });
  on('clean', () => ring(0, 0, '#22d3ee', 0.08, 1.4, 1, 0.012));
  on('overload', () => ring(0, 0, '#f43f5e', 0.08, 1.2, 0.9, 0.016));
}
