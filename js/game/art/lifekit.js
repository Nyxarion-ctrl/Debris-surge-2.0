// Utensilios de lo que se mueve (art/live.js) y de los materiales de 2189
import { glowDot } from '../sprites.js';
import { TAU, bevel, ao } from './kit.js';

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

// ─── Materiales ───
// Coraza: cerámica o metal con volumen, canto iluminado y contorno oscuro. path(g) traza la pieza
export const CERAMIC = ['#eef4ea', '#9aa89c', '#2b352e'];
export const GRAPHITE = ['#8d99a0', '#39434a', '#0b0f12'];
export function hull(g, path, [lit, mid, dark] = CERAMIC, { w = 0.08, ink = 0.045 } = {}) {
  const gr = g.createLinearGradient(-0.75, -0.75, 0.75, 0.8);
  gr.addColorStop(0, lit);
  gr.addColorStop(0.42, mid);
  gr.addColorStop(1, dark);
  path(g);
  g.fillStyle = gr;
  g.fill();
  ao(g, path, 0.2, 0.22);
  bevel(g, path, w, 'rgba(255,255,255,.5)', 'rgba(0,0,0,.45)');
  path(g);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(4,7,6,.9)';
  g.lineWidth = ink;
  g.stroke();
}
// Franja de aviso ámbar con galones, dentro de path
export function chevrons(g, path, x, y, w, h, { c = '#ffb020', s = 0.13, dir = 1 } = {}) {
  clipTo(g, path, () => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#12140f';
    for (let t = -h; t < w + h; t += s * 2) {
      g.beginPath();
      g.moveTo(x + t, y);
      g.lineTo(x + t + s, y);
      g.lineTo(x + t + s + (dir * h) / 2, y + h / 2);
      g.lineTo(x + t + s, y + h);
      g.lineTo(x + t, y + h);
      g.lineTo(x + t + (dir * h) / 2, y + h / 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.25)';
    g.fillRect(x, y, w, h * 0.18);
  });
}
// Rotura: hueco oscuro de bordes dentados con el filo encendido por lo que hay dentro
export function breach(g, pts, inside, edge, w = 0.024) {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillStyle = inside;
  g.fill();
  g.strokeStyle = 'rgba(3,5,4,.9)';
  g.lineWidth = w * 3.4;
  g.lineJoin = 'round';
  g.stroke();
  g.strokeStyle = edge;
  g.lineWidth = w;
  g.stroke();
}
