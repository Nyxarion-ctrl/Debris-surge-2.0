// Sprites pre-renderizados: brillo radial y formas de debris (con el glow ya horneado).
// Se dibujan una vez por tipo/variante/tamaño; en el loop solo hay drawImage.
import { rgba } from './color.js';
import { TAU } from './physics.js';

const PAD = 1.8; // margen alrededor del radio para el glow
const glows = new Map();
const cache = new Map();

const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export function clearSpriteCache() {
  cache.clear();
}

export function glowDot(color) {
  let c = glows.get(color);
  if (c) return c;
  c = canvas(64);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(color, 1));
  gr.addColorStop(0.25, rgba(color, 0.55));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glows.set(color, c);
  return c;
}

// Generador pseudoaleatorio con semilla: cada variante siempre tiene la misma forma.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jag(rnd, n, rough) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.3;
    const r = 1 - rough * rnd();
    pts.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  return pts;
}

function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}

const regular = (n, r, rot = 0) => {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(Math.cos(rot + (i / n) * TAU) * r, Math.sin(rot + (i / n) * TAU) * r);
  return pts;
};

function lin(g, c1, c2) {
  const gr = g.createLinearGradient(-1, -1, 1, 1);
  gr.addColorStop(0, c1);
  gr.addColorStop(1, c2);
  return gr;
}

function halo(g, color, a, size = PAD) {
  g.globalAlpha = a;
  g.drawImage(glowDot(color), -size, -size, size * 2, size * 2);
  g.globalAlpha = 1;
}

const GLYPHS = {
  field(g) { g.beginPath(); g.arc(0, 0, 0.25, 0, TAU); g.moveTo(0.48, 0); g.arc(0, 0, 0.48, 0, TAU); g.stroke(); },
  shield(g) { g.beginPath(); g.moveTo(0, -0.5); g.lineTo(0.42, -0.32); g.quadraticCurveTo(0.4, 0.3, 0, 0.52); g.quadraticCurveTo(-0.4, 0.3, -0.42, -0.32); g.closePath(); g.stroke(); },
  overcharge(g) { poly(g, [0.1, -0.55, -0.3, 0.06, -0.02, 0.06, -0.12, 0.55, 0.3, -0.08, 0.02, -0.08]); g.fill(); },
  slow(g) { poly(g, [-0.35, -0.5, 0.35, -0.5, -0.35, 0.5, 0.35, 0.5]); g.stroke(); },
};

const SHAPES = {
  scrap(g, rnd, t, lw) {
    poly(g, jag(rnd, 7, 0.5));
    g.fillStyle = lin(g, '#e2e8f0', '#334155');
    g.fill();
    g.strokeStyle = 'rgba(241,245,249,.8)';
    g.lineWidth = lw;
    g.stroke();
  },
  panel(g, rnd, t, lw) {
    halo(g, t.color, 0.25);
    g.rotate(rnd() * 0.8);
    g.fillStyle = lin(g, '#0e7490', '#082f49');
    g.fillRect(-0.95, -0.6, 1.9, 1.2);
    g.strokeStyle = t.color;
    g.lineWidth = lw;
    g.strokeRect(-0.95, -0.6, 1.9, 1.2);
    g.globalAlpha = 0.55;
    g.beginPath();
    for (let i = 1; i < 4; i++) { g.moveTo(-0.95 + i * 0.475, -0.6); g.lineTo(-0.95 + i * 0.475, 0.6); }
    g.moveTo(-0.95, 0); g.lineTo(0.95, 0);
    g.stroke();
  },
  core(g, rnd, t, lw) {
    halo(g, t.color, 0.7);
    poly(g, regular(6, 0.92, rnd()));
    g.fillStyle = '#1c1206';
    g.fill();
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.4;
    g.stroke();
    halo(g, '#fff7d6', 1, 0.6);
  },
  hulk(g, rnd, t, lw) {
    halo(g, t.color, 0.3);
    const pts = jag(rnd, 11, 0.25);
    poly(g, pts);
    g.fillStyle = lin(g, '#5b21b6', '#140c33');
    g.fill();
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.3;
    g.stroke();
    g.globalAlpha = 0.45;
    g.beginPath();
    for (let i = 0; i < 3; i++) { const k = (rnd() * 10) | 0; g.moveTo(pts[k * 2] * 0.8, pts[k * 2 + 1] * 0.8); g.lineTo(-pts[k * 2] * 0.3, pts[k * 2 + 1] * 0.5); }
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = '#ddd6fe';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((rnd() - 0.5) * 1.1, (rnd() - 0.5) * 1.1, 0.06, 0, TAU); g.fill(); }
  },
  toxic(g, rnd, t) {
    halo(g, t.color, 0.75);
    const pts = jag(rnd, 9, 0.22);
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      const j = (i + 2) % pts.length;
      const mx = (pts[i] + pts[j]) / 2;
      const my = (pts[i + 1] + pts[j + 1]) / 2;
      i === 0 ? g.moveTo(mx, my) : g.quadraticCurveTo(pts[i], pts[i + 1], mx, my);
    }
    g.quadraticCurveTo(pts[0], pts[1], (pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2);
    const gr = g.createRadialGradient(-0.3, -0.3, 0, 0, 0, 1);
    gr.addColorStop(0, '#f7fee7');
    gr.addColorStop(0.45, '#84cc16');
    gr.addColorStop(1, '#1a2e05');
    g.fillStyle = gr;
    g.fill();
    g.fillStyle = 'rgba(236,252,203,.55)';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, 0.08 + rnd() * 0.1, 0, TAU); g.fill(); }
  },
  meteor(g, rnd, t, lw) {
    halo(g, t.color, 0.65);
    poly(g, jag(rnd, 9, 0.3));
    const gr = g.createRadialGradient(-0.35, -0.35, 0, 0, 0, 1.1);
    gr.addColorStop(0, '#92400e');
    gr.addColorStop(1, '#170800');
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.2;
    g.stroke();
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      let x = (rnd() - 0.5) * 0.4;
      let y = (rnd() - 0.5) * 0.4;
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) { x += (rnd() - 0.5) * 0.6; y += (rnd() - 0.5) * 0.6; g.lineTo(x, y); }
    }
    g.strokeStyle = '#fdba74';
    g.lineWidth = lw;
    g.stroke();
  },
  unstable(g, rnd, t, lw) {
    halo(g, t.color, 0.65);
    const oct = regular(8, 0.95, Math.PI / 8);
    poly(g, oct);
    g.fillStyle = '#1f0609';
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = rgba(t.color, 0.55);
    g.lineWidth = 0.18;
    g.beginPath();
    for (let x = -2; x < 2; x += 0.42) { g.moveTo(x, -1); g.lineTo(x + 1, 1); }
    g.stroke();
    g.restore();
    poly(g, oct);
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.5;
    g.stroke();
    halo(g, '#fecdd3', 1, 0.45);
  },
  token(g, rnd, t, lw) {
    halo(g, t.color, 0.8);
    g.beginPath();
    g.arc(0, 0, 0.95, 0, TAU);
    g.fillStyle = '#070b1d';
    g.fill();
    g.strokeStyle = t.color;
    g.lineWidth = 0.14;
    g.stroke();
    g.fillStyle = g.strokeStyle;
    g.lineWidth = 0.12;
    g.lineJoin = 'round';
    GLYPHS[t.pu](g);
  },
};

// pxR: radio en píxeles de dispositivo. Se agrupa por tamaños para limitar la caché.
export function debrisSprite(type, variant, pxR) {
  const bucket = Math.max(4, Math.ceil(pxR / 3) * 3);
  const key = `${type.id}:${variant}:${bucket}`;
  let c = cache.get(key);
  if (c) return c;
  const size = Math.ceil(bucket * PAD * 2);
  c = canvas(size);
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  g.scale(bucket, bucket);
  const seed = [...type.id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) + variant * 977;
  (SHAPES[type.pu ? 'token' : type.id] ?? SHAPES.scrap)(g, rng(seed), type, 1.6 / bucket);
  cache.set(key, c);
  return c;
}

export const SPRITE_PAD = PAD;
