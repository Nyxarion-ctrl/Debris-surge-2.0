// Utensilios de lo que se mueve (art/live.js)
import { glowDot } from '../sprites.js';
import { TAU } from './kit.js';

export const sin = (u, n = 1, p = 0) => Math.sin((u * n + p) * TAU);
export const cos = (u, n = 1, p = 0) => Math.cos((u * n + p) * TAU);
export const fr = (x) => x - Math.floor(x);
// azar fijo
export const hash = (i, s = 1) => fr(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);

export const glow = (g, c, x, y, r, a = 1) => {
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.max(0, Math.min(1, a));
  g.drawImage(glowDot(c), x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
};
export const disc = (g, c, x, y, r, a = 1) => {
  if (r <= 0) return;
  g.globalAlpha = Math.max(0, Math.min(1, a));
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
};
export const wire = (g, c, w, a = 1) => {
  g.globalAlpha = a;
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke();
  g.globalAlpha = 1;
};
export const clipTo = (g, path, fn) => {
  g.save();
  path(g);
  g.clip();
  fn();
  g.restore();
};
// Bocanadas que salen de (x, y) hacia a: crecen, se abren y se disipan (n seguidas)
export function vent(g, u, x, y, a, { c, n = 5, len = 0.9, r = 0.2, spread = 0.35, k = 0.5, turns = 1 }) {
  for (let i = 0; i < n; i++) {
    const p = fr(u * turns + i / n);
    const q = a + (hash(i, 3) - 0.5) * spread * 2 * p;
    const s = r * (0.35 + p * 1.3);
    glow(g, c, x + Math.cos(q) * len * p, y + Math.sin(q) * len * p, s, k * (1 - p) ** 1.3 * Math.min(1, p * 7));
  }
}
// Gotas espesas: se estiran al salir, se sueltan y se encogen
export function drip(g, u, x, y, a, { c, hi = '#f7ffd0', n = 3, len = 0.6, r = 0.09, turns = 1 }) {
  for (let i = 0; i < n; i++) {
    const p = fr(u * turns + i / n);
    const s = r * (1 - p * 0.7) * Math.min(1, p * 5);
    const d = len * p * p * 1.1;
    g.save();
    g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d);
    g.rotate(a);
    g.scale(1 + (1 - p) * 0.7, 1);
    disc(g, c, 0, 0, s);
    disc(g, hi, -s * 0.25, -s * 0.3, s * 0.32, 0.9);
    g.restore();
  }
}
