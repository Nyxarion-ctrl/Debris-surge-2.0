// Sprites pre-renderizados: brillo radial y debris figurativo (con su glow ya horneado).
// Cada tipo/variante/tamaño se dibuja una sola vez; en el loop solo hay drawImage.
//
// Debris de la 2.0 (objetos reconocibles, no manchas):
//   scrap    chapa retorcida con remaches y borde rasgado
//   panel    panel solar roto: celdas, grietas, esquina arrancada y cable colgando
//   core     celda de energía: cilindro metálico con ventana ámbar encendida
//   hulk     trozo de casco: costillas, remaches, número de serie y antena parabólica
//   toxic    bidón con fuga: símbolo de peligro y gotas de ácido brillante
//   meteor   roca con cráteres y grietas de magma
//   unstable núcleo de reactor: carcasa hexagonal, franjas de peligro y núcleo rojo
//   pu_*     power-ups: ficha hexagonal con doble anillo e ícono
import { rgba } from './color.js';
import { TAU } from './physics.js';

const PAD = 1.9; // margen alrededor del radio para el glow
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

// ---------------------------------------------------------------------------------
//  Utilidades de dibujo
// ---------------------------------------------------------------------------------
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jag(rnd, n, rough, sx = 1, sy = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.35;
    const r = 1 - rough * rnd();
    pts.push(Math.cos(a) * r * sx, Math.sin(a) * r * sy);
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

// Metal cepillado: degradado en diagonal con brillo en la arista superior izquierda.
function metal(g, base, light = '#e2e8f0', dark = '#0f172a') {
  const gr = g.createLinearGradient(-1, -1, 1, 1);
  gr.addColorStop(0, light);
  gr.addColorStop(0.35, base);
  gr.addColorStop(1, dark);
  return gr;
}

function halo(g, color, a, size = PAD) {
  g.globalAlpha = a;
  g.drawImage(glowDot(color), -size, -size, size * 2, size * 2);
  g.globalAlpha = 1;
}

function rivets(g, pts, r = 0.05, col = 'rgba(226,232,240,.8)') {
  g.fillStyle = col;
  for (let i = 0; i < pts.length; i += 2) {
    g.beginPath();
    g.arc(pts[i], pts[i + 1], r, 0, TAU);
    g.fill();
  }
}

// Sombra propia: oscurece el lado opuesto a la luz (abajo-derecha).
function selfShade(g) {
  const gr = g.createLinearGradient(-0.6, -0.6, 1, 1);
  gr.addColorStop(0.45, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = gr;
  g.fill();
}

// ---------------------------------------------------------------------------------
//  Íconos de power-ups
// ---------------------------------------------------------------------------------
const GLYPHS = {
  field(g) {
    g.beginPath();
    g.arc(0, 0, 0.18, 0, TAU);
    g.fill();
    for (const r of [0.32, 0.48]) {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.stroke();
    }
  },
  shield(g) {
    g.beginPath();
    g.moveTo(0, -0.5);
    g.lineTo(0.42, -0.32);
    g.quadraticCurveTo(0.4, 0.3, 0, 0.52);
    g.quadraticCurveTo(-0.4, 0.3, -0.42, -0.32);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(-0.16, 0.02);
    g.lineTo(-0.02, 0.16);
    g.lineTo(0.2, -0.12);
    g.stroke();
  },
  overcharge(g) {
    poly(g, [0.1, -0.55, -0.3, 0.06, -0.02, 0.06, -0.12, 0.55, 0.3, -0.08, 0.02, -0.08]);
    g.fill();
  },
  slow(g) {
    poly(g, [-0.32, -0.48, 0.32, -0.48, -0.32, 0.48, 0.32, 0.48]);
    g.stroke();
    g.beginPath();
    g.moveTo(-0.34, -0.5);
    g.lineTo(0.34, -0.5);
    g.moveTo(-0.34, 0.5);
    g.lineTo(0.34, 0.5);
    g.stroke();
  },
};

// ---------------------------------------------------------------------------------
//  Formas
// ---------------------------------------------------------------------------------
const SHAPES = {
  scrap(g, rnd, t, lw) {
    const pts = jag(rnd, 8, 0.55, 1, 0.75);
    poly(g, pts);
    g.fillStyle = metal(g, '#64748b', '#f1f5f9', '#1e293b');
    g.fill();
    selfShade(g);
    // Pliegue de la chapa
    g.strokeStyle = 'rgba(255,255,255,.45)';
    g.lineWidth = lw * 1.2;
    g.beginPath();
    g.moveTo(pts[0] * 0.7, pts[1] * 0.7);
    g.lineTo(pts[8] * 0.6, pts[9] * 0.6);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.beginPath();
    g.moveTo(pts[0] * 0.7 + 0.06, pts[1] * 0.7 + 0.06);
    g.lineTo(pts[8] * 0.6 + 0.06, pts[9] * 0.6 + 0.06);
    g.stroke();
    // Borde rasgado
    poly(g, pts);
    g.strokeStyle = 'rgba(241,245,249,.85)';
    g.lineWidth = lw;
    g.stroke();
    rivets(g, [-0.3, -0.15, 0.05, 0.25, 0.35, -0.1], 0.06, 'rgba(15,23,42,.8)');
  },

  panel(g, rnd, t, lw) {
    halo(g, t.color, 0.22);
    g.rotate((rnd() - 0.5) * 0.6);
    // Esquina arrancada
    const cut = 0.35 + rnd() * 0.3;
    const shape = [-1, -0.62, 1 - cut, -0.62, 1, -0.62 + cut, 1, 0.62, -1, 0.62];
    poly(g, shape);
    const gr = g.createLinearGradient(-1, -0.6, 1, 0.6);
    gr.addColorStop(0, '#0e7490');
    gr.addColorStop(0.5, '#082f49');
    gr.addColorStop(1, '#0c4a6e');
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(2,6,23,.9)';
    g.lineWidth = lw * 1.5;
    g.beginPath();
    for (let i = 1; i < 6; i++) {
      g.moveTo(-1 + i / 3, -0.62);
      g.lineTo(-1 + i / 3, 0.62);
    }
    g.moveTo(-1, 0);
    g.lineTo(1, 0);
    g.stroke();
    // Reflejo de vidrio
    const sh = g.createLinearGradient(-1, -0.62, 0.2, 0.62);
    sh.addColorStop(0, 'rgba(255,255,255,.35)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = sh;
    g.fillRect(-1, -0.62, 2, 1.24);
    // Grietas
    g.strokeStyle = 'rgba(224,242,254,.75)';
    g.lineWidth = lw;
    g.beginPath();
    let x = -0.2 + rnd() * 0.4;
    let y = -0.1;
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (rnd() - 0.4) * 0.5;
      y += (rnd() - 0.5) * 0.5;
      g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
    poly(g, shape);
    g.strokeStyle = '#a5f3fc';
    g.lineWidth = lw * 1.4;
    g.stroke();
    // Cable colgando
    g.strokeStyle = '#f97316';
    g.lineWidth = lw * 2;
    g.beginPath();
    g.moveTo(-1, 0.3);
    g.bezierCurveTo(-1.35, 0.4, -1.15, 0.9, -1.45, 1.05);
    g.stroke();
  },

  core(g, rnd, t, lw) {
    halo(g, t.color, 0.75);
    g.rotate(rnd() * TAU);
    // Cilindro
    const body = g.createLinearGradient(-0.5, 0, 0.5, 0);
    body.addColorStop(0, '#334155');
    body.addColorStop(0.35, '#e2e8f0');
    body.addColorStop(0.65, '#94a3b8');
    body.addColorStop(1, '#1e293b');
    g.fillStyle = body;
    g.beginPath();
    if (g.roundRect) g.roundRect(-0.5, -0.92, 1, 1.84, 0.3);
    else g.rect(-0.5, -0.92, 1, 1.84);
    g.fill();
    // Ventana de energía
    const win = g.createLinearGradient(0, -0.45, 0, 0.45);
    win.addColorStop(0, '#fff7d6');
    win.addColorStop(0.5, t.color);
    win.addColorStop(1, '#b45309');
    g.fillStyle = win;
    g.fillRect(-0.36, -0.45, 0.72, 0.9);
    halo(g, '#fff7d6', 0.9, 0.7);
    g.strokeStyle = 'rgba(15,23,42,.8)';
    g.lineWidth = lw * 1.4;
    g.beginPath();
    for (const y of [-0.62, -0.5, 0.5, 0.62]) {
      g.moveTo(-0.5, y);
      g.lineTo(0.5, y);
    }
    g.stroke();
    // Terminales
    g.fillStyle = '#cbd5e1';
    g.fillRect(-0.16, -1.08, 0.32, 0.18);
    g.fillRect(-0.12, 0.9, 0.24, 0.14);
  },

  hulk(g, rnd, t, lw) {
    halo(g, t.color, 0.25);
    const pts = jag(rnd, 12, 0.22);
    poly(g, pts);
    g.fillStyle = metal(g, '#3b2a6b', '#a78bfa', '#0b0620');
    g.fill();
    g.save();
    g.clip();
    // Costillas estructurales
    g.strokeStyle = 'rgba(196,181,253,.35)';
    g.lineWidth = lw * 2.4;
    g.beginPath();
    for (const x of [-0.5, 0, 0.5]) {
      g.moveTo(x, -1);
      g.lineTo(x + 0.15, 1);
    }
    g.stroke();
    // Placa con número de serie
    g.fillStyle = 'rgba(15,10,40,.75)';
    g.fillRect(-0.55, 0.15, 0.6, 0.3);
    g.fillStyle = 'rgba(253,224,71,.85)';
    g.font = '700 0.24px monospace';
    g.fillText(`${(rnd() * 90 + 10) | 0}`, -0.48, 0.38);
    g.restore();
    selfShade(g);
    poly(g, pts);
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.6;
    g.stroke();
    rivets(g, [-0.7, -0.2, -0.7, 0.1, 0.65, -0.4, 0.62, 0.3, -0.1, -0.72, 0.2, 0.7]);
    // Antena parabólica doblada
    g.save();
    g.translate(0.25, -0.35);
    g.rotate(-0.6 + rnd() * 0.4);
    g.fillStyle = metal(g, '#cbd5e1', '#ffffff', '#475569');
    g.beginPath();
    g.ellipse(0, 0, 0.36, 0.14, 0, 0, Math.PI);
    g.fill();
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(0, 0.02);
    g.lineTo(0, -0.22);
    g.stroke();
    g.restore();
  },

  toxic(g, rnd, t, lw) {
    halo(g, t.color, 0.8);
    g.rotate((rnd() - 0.5) * 0.8);
    // Bidón
    const body = g.createLinearGradient(-0.7, 0, 0.7, 0);
    body.addColorStop(0, '#1a2e05');
    body.addColorStop(0.35, '#65a30d');
    body.addColorStop(0.7, '#3f6212');
    body.addColorStop(1, '#0f1a04');
    g.fillStyle = body;
    g.beginPath();
    g.ellipse(0, -0.68, 0.66, 0.2, 0, 0, TAU);
    g.rect(-0.66, -0.68, 1.32, 1.36);
    g.ellipse(0, 0.68, 0.66, 0.2, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(15,26,4,.8)';
    g.lineWidth = lw * 1.6;
    g.beginPath();
    for (const y of [-0.35, 0.35]) {
      g.moveTo(-0.66, y);
      g.lineTo(0.66, y);
    }
    g.stroke();
    // Símbolo de peligro biológico/químico simplificado
    g.fillStyle = '#0b1404';
    g.beginPath();
    g.arc(0, 0, 0.28, 0, TAU);
    g.fill();
    g.fillStyle = '#d9f99d';
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 3;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 0.24, a - 0.45, a + 0.45);
      g.closePath();
      g.fill();
    }
    g.fillStyle = '#0b1404';
    g.beginPath();
    g.arc(0, 0, 0.07, 0, TAU);
    g.fill();
    // Fuga de ácido
    halo(g, '#bef264', 0.9, 0.55);
    g.fillStyle = '#d9f99d';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(0.55 + rnd() * 0.45, -0.2 + i * 0.32, 0.05 + rnd() * 0.08, 0, TAU);
      g.fill();
    }
  },

  meteor(g, rnd, t, lw) {
    halo(g, t.color, 0.65);
    const pts = jag(rnd, 10, 0.3);
    poly(g, pts);
    const gr = g.createRadialGradient(-0.35, -0.35, 0, 0, 0, 1.1);
    gr.addColorStop(0, '#9a4a16');
    gr.addColorStop(0.6, '#3a1606');
    gr.addColorStop(1, '#120500');
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    // Cráteres
    for (let i = 0; i < 4; i++) {
      const x = (rnd() - 0.5) * 1.2;
      const y = (rnd() - 0.5) * 1.2;
      const r = 0.1 + rnd() * 0.16;
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(253,186,116,.35)';
      g.lineWidth = lw;
      g.beginPath();
      g.arc(x, y, r, Math.PI, Math.PI * 1.6);
      g.stroke();
    }
    // Grietas de magma
    g.strokeStyle = '#fdba74';
    g.lineWidth = lw * 1.3;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      let x = (rnd() - 0.5) * 0.5;
      let y = (rnd() - 0.5) * 0.5;
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        x += (rnd() - 0.5) * 0.7;
        y += (rnd() - 0.5) * 0.7;
        g.lineTo(x, y);
      }
    }
    g.stroke();
    g.restore();
    poly(g, pts);
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.3;
    g.stroke();
  },

  unstable(g, rnd, t, lw) {
    halo(g, t.color, 0.7);
    const hex = regular(6, 0.98, Math.PI / 6);
    poly(g, hex);
    g.fillStyle = metal(g, '#3f1219', '#fda4af', '#12040a');
    g.fill();
    // Anillo de franjas de peligro
    g.save();
    g.clip();
    g.beginPath();
    g.arc(0, 0, 0.82, 0, TAU);
    g.arc(0, 0, 0.56, 0, TAU, true);
    g.clip();
    g.fillStyle = '#facc15';
    g.fillRect(-1, -1, 2, 2);
    g.strokeStyle = '#111827';
    g.lineWidth = 0.16;
    g.beginPath();
    for (let x = -2; x < 2; x += 0.36) {
      g.moveTo(x, -1);
      g.lineTo(x + 1, 1);
    }
    g.stroke();
    g.restore();
    poly(g, hex);
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.8;
    g.stroke();
    // Núcleo y rejillas de ventilación
    const core = g.createRadialGradient(0, 0, 0, 0, 0, 0.5);
    core.addColorStop(0, '#fff1f2');
    core.addColorStop(0.4, t.color);
    core.addColorStop(1, '#4c0519');
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, 0.5, 0, TAU);
    g.fill();
    halo(g, '#fecdd3', 1, 0.55);
    rivets(g, regular(6, 0.9, 0), 0.05);
  },

  token(g, rnd, t, lw) {
    halo(g, t.color, 0.85);
    const hex = regular(6, 0.98, Math.PI / 6);
    poly(g, hex);
    g.fillStyle = '#070b1d';
    g.fill();
    g.strokeStyle = t.color;
    g.lineWidth = 0.14;
    g.stroke();
    poly(g, regular(6, 0.78, Math.PI / 6));
    g.strokeStyle = rgba(t.color, 0.4);
    g.lineWidth = 0.05;
    g.stroke();
    g.fillStyle = t.color;
    g.strokeStyle = t.color;
    g.lineWidth = 0.12;
    g.lineJoin = 'round';
    g.lineCap = 'round';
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
