// Dibujo vectorial del satélite. Unidad local: 1 = radio de colisión del satélite.
// Lo usan el juego, el emblema del menú y el hangar (una sola fuente de verdad visual).
import { glowDot } from './sprites.js';
import { rgba } from './color.js';
import { TAU } from './physics.js';

export function drawSatellite(g, skin, t, boost = 0) {
  const c = skin.colors;
  aura(g, skin, t, boost);
  flame(g, c, t);
  g.strokeStyle = '#64748b';
  g.lineWidth = 0.12;
  g.beginPath();
  g.moveTo(-0.62, 0); g.lineTo(-0.98, 0);
  g.moveTo(0.62, 0); g.lineTo(0.98, 0);
  g.stroke();
  PANELS[skin.style.panels](g, c);
  body(g, c, t);
}

function aura(g, skin, t, boost) {
  const c = skin.colors;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.3 + boost * 0.45;
  g.drawImage(glowDot(c.glow), -4.2, -4.2, 8.4, 8.4);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  AURAS[skin.style.aura]?.(g, c, t);
}

const AURAS = {
  ghost(g, c, t) {
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.6 + i * 0.5) % 1;
      g.strokeStyle = rgba(c.b, 0.45 * (1 - k));
      g.lineWidth = 0.08;
      g.beginPath();
      g.arc(0, 0, 1.8 + k * 1.6, 0, TAU);
      g.stroke();
    }
  },
  sun(g, c, t) {
    g.save();
    g.rotate(t * 0.5);
    g.fillStyle = rgba(c.b, 0.45);
    for (let i = 0; i < 10; i++) {
      g.rotate(TAU / 10);
      g.beginPath();
      g.moveTo(-0.18, -2.05);
      g.lineTo(0, -2.85 - (i % 2) * 0.4);
      g.lineTo(0.18, -2.05);
      g.fill();
    }
    g.restore();
  },
  ring(g, c, t) {
    g.save();
    g.rotate(-t * 0.35);
    g.strokeStyle = rgba(c.a, 0.5);
    g.lineWidth = 0.1;
    g.beginPath();
    g.arc(0, 0, 2.6, 0, TAU);
    g.stroke();
    g.fillStyle = c.a;
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6);
      g.fillRect(-0.12, -2.78, 0.24, 0.36);
    }
    g.restore();
  },
  orbitals(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.25);
    g.lineWidth = 0.06;
    g.beginPath();
    g.ellipse(0, 0, 2.7, 1.15, 0, 0, TAU);
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = t * 1.6 + (i * TAU) / 3;
      g.drawImage(glowDot(i ? c.a : c.b), Math.cos(a) * 2.7 - 0.5, Math.sin(a) * 1.15 - 0.5, 1, 1);
    }
    g.globalCompositeOperation = 'source-over';
  },
  prism(g, c, t) {
    for (const [col, dir, r] of [[c.a, 1, 2.8], [c.b, -1, 2.4]]) {
      g.save();
      g.rotate(t * 0.4 * dir);
      g.strokeStyle = rgba(col, 0.5);
      g.lineWidth = 0.08;
      g.beginPath();
      for (let i = 0; i < 3; i++) g.lineTo(Math.cos((i / 3) * TAU) * r, Math.sin((i / 3) * TAU) * r);
      g.closePath();
      g.stroke();
      g.restore();
    }
  },
  clock(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.35);
    g.lineWidth = 0.07;
    g.beginPath();
    g.arc(0, 0, 2.6, 0, TAU);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const r0 = i % 3 ? 2.45 : 2.25;
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a) * 2.6, Math.sin(a) * 2.6);
    }
    g.stroke();
    const a = t * 1.2 - Math.PI / 2;
    g.strokeStyle = c.b;
    g.lineWidth = 0.1;
    g.beginPath();
    g.moveTo(Math.cos(a) * 1.4, Math.sin(a) * 1.4);
    g.lineTo(Math.cos(a) * 2.4, Math.sin(a) * 2.4);
    g.stroke();
  },
};

function flame(g, c, t) {
  const f = 0.8 + 0.22 * Math.sin(t * 38) + 0.14 * Math.sin(t * 23);
  g.globalCompositeOperation = 'lighter';
  g.drawImage(glowDot(c.flame), -0.7, 0.45, 1.4, 1.2 + f * 1.3);
  g.fillStyle = rgba(c.flame, 0.95);
  g.beginPath();
  g.moveTo(-0.24, 0.72);
  g.quadraticCurveTo(0, 0.85 + f * 1.2, 0.24, 0.72);
  g.fill();
  g.globalCompositeOperation = 'source-over';
}

function panel(g, pts, col, ribs = 3) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillStyle = rgba(col, 0.26);
  g.fill();
  g.strokeStyle = col;
  g.lineWidth = 0.09;
  g.stroke();
  // Nervaduras: líneas entre los bordes superior e inferior del panel
  g.save();
  g.clip();
  g.globalAlpha = 0.5;
  g.lineWidth = 0.05;
  const xs = pts.filter((_, i) => i % 2 === 0);
  const x0 = Math.min(...xs);
  const w = Math.max(...xs) - x0;
  g.beginPath();
  for (let i = 1; i <= ribs; i++) { g.moveTo(x0 + (w * i) / (ribs + 1), -3); g.lineTo(x0 + (w * i) / (ribs + 1), 3); }
  g.moveTo(x0, 0); g.lineTo(x0 + w, 0);
  g.stroke();
  g.restore();
}

const mirror = (pts) => pts.map((v, i) => (i % 2 === 0 ? -v : v));
const pair = (g, c, left, ribs) => { panel(g, left, c.a, ribs); panel(g, mirror(left), c.b, ribs); };

const PANELS = {
  wide: (g, c) => pair(g, c, [-0.98, -0.5, -2.5, -0.5, -2.5, 0.5, -0.98, 0.5]),
  split(g, c) {
    pair(g, c, [-0.98, -0.88, -2.25, -0.88, -2.25, -0.16, -0.98, -0.16], 2);
    pair(g, c, [-0.98, 0.16, -2.25, 0.16, -2.25, 0.88, -0.98, 0.88], 2);
  },
  delta: (g, c) => pair(g, c, [-0.95, -0.35, -2.7, 0.85, -0.95, 0.6], 2),
  heavy: (g, c) => pair(g, c, [-0.98, -0.7, -2.55, -0.42, -2.55, 0.42, -0.98, 0.7], 4),
  prism: (g, c) => pair(g, c, [-0.98, 0, -1.82, -0.78, -2.7, 0, -1.82, 0.78], 2),
  ring(g, c) {
    for (const [x, col] of [[-1.8, c.a], [1.8, c.b]]) {
      g.strokeStyle = col;
      g.lineWidth = 0.26;
      g.beginPath();
      g.arc(x, 0, 0.72, 0, TAU);
      g.stroke();
      g.fillStyle = rgba(col, 0.25);
      g.fill();
    }
  },
};

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function body(g, c, t) {
  // Antena con baliza intermitente
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.08;
  g.beginPath();
  g.moveTo(0, -0.72);
  g.lineTo(0, -1.25);
  g.stroke();
  const blink = Math.sin(t * 4) > 0.2 ? 1 : 0.25;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = blink;
  g.drawImage(glowDot(c.a), -0.35, -1.65, 0.7, 0.7);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';

  roundRect(g, -0.62, -0.72, 1.24, 1.44, 0.24);
  const gr = g.createLinearGradient(0, -0.72, 0, 0.72);
  gr.addColorStop(0, '#475569');
  gr.addColorStop(0.18, c.body);
  gr.addColorStop(1, '#05070f');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = c.a;
  g.lineWidth = 0.09;
  g.stroke();

  g.strokeStyle = rgba(c.b, 0.6);
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(-0.38, -0.44); g.lineTo(0.38, -0.44);
  g.moveTo(-0.38, 0.48); g.lineTo(0.38, 0.48);
  g.stroke();

  // Lente central
  g.fillStyle = '#060918';
  g.beginPath();
  g.arc(0, 0.02, 0.3, 0, TAU);
  g.fill();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3);
  g.drawImage(glowDot(c.glow), -0.55, -0.53, 1.1, 1.1);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0.02, 0.1, 0, TAU);
  g.fill();
}
