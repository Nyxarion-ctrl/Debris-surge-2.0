// GUÍA EN EL MUNDO (primera partida y Academia): la luz que dice dónde ponerse y la línea que enseña
// hacia dónde saldrá la pieza. Lee G.tut:
//   spot {x, y}      dónde ponerse · near: ya está en su sitio (verde) · tap: toca lanzar el pulso
//   line {x, y, a, len, ok}   camino de la pieza empujada; ok (verde): da en el blanco
// Todo son imágenes horneadas: unas pocas drawImage por fotograma.
import { BALANCE as B } from '../config/balance.js';
import { baked } from '../core/baked.js';
import { TAU } from './physics.js';
import { glowDot } from './sprites.js';
import { mod } from './modifiers.js';

const rings = baked(new Map());
function ringImg(col) {
  let c = rings.get(col);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 });
  const g = c.getContext('2d');
  g.setTransform(78, 0, 0, 78, 80, 80);
  g.globalAlpha = 0.55;
  g.drawImage(glowDot(col), -1, -1, 2, 2);
  g.globalAlpha = 1;
  g.lineCap = 'round';
  for (const [w, s] of [[0.1, 'rgba(3,7,18,.7)'], [0.05, col]]) {
    g.lineWidth = w;
    g.strokeStyle = s;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.moveTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72);
      g.arc(0, 0, 0.72, a, a + 0.62);
    }
    g.stroke();
  }
  rings.set(col, c);
  return c;
}

// n puntos que avanzan de (x, y) en la dirección (ux, uy), separados `gap`
function dots(ctx, x, y, ux, uy, from, n, gap, z, rt, col) {
  const dot = glowDot(col);
  for (let i = 0; i < n; i++) {
    const u = from + (i + ((rt * 1.4) % 1)) * gap;
    ctx.globalAlpha = 0.9 * Math.max(0, Math.min(1, (i + 1) / 2, (n - i) / 2));
    ctx.drawImage(dot, x + ux * u - z, y + uy * u - z, z * 2, z * 2);
  }
  ctx.globalAlpha = 1;
}

export function drawGuide(ctx, G, rt) {
  const T = G.tut;
  if (!T) return;
  const { spot: p, line: l } = T;
  const s = G.sat;
  const z = 0.011 * G.ES;
  if (l) dots(ctx, l.x, l.y, Math.cos(l.a), Math.sin(l.a), 0.02, Math.floor(l.len / 0.026), 0.026, z * 0.85, rt, l.ok ? '#4ade80' : '#f8fafc');
  if (!p) return;
  const col = T.near ? '#4ade80' : '#fde047';
  const L = Math.hypot(p.x - s.x, p.y - s.y) || 1;
  dots(ctx, s.x, s.y, (p.x - s.x) / L, (p.y - s.y) / L, 0.045, Math.min(9, Math.floor((L - 0.06) / 0.045)), 0.045, z, rt, col);
  const h = 0.055 * G.ES * (1 + 0.07 * Math.sin(rt * 5));
  const M = ctx.getTransform();
  ctx.translate(p.x, p.y);
  if (T.near && T.tap) { // hasta dónde llega el pulso
    const k = (rt * 1.1) % 1;
    const r = B.pulse.r * mod(G, 'pulseRadius') * k * 1.35;
    ctx.globalAlpha = 0.6 * (1 - k);
    ctx.drawImage(ringImg(col), -r, -r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  ctx.rotate(rt * 0.9);
  ctx.drawImage(ringImg(col), -h, -h, h * 2, h * 2);
  ctx.setTransform(M);
}
