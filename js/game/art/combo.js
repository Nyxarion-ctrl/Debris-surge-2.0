// COMBO, MULTIPLICADOR Y CELEBRACIONES · imágenes horneadas
// Cada nivel tiene su placa: empieza en acero y va ganando color, aletas y corona. Todo se pinta
// una vez (por nivel e idioma) y en partida solo se copia: ni una sombra ni un texto por fotograma.
import { baked } from '../../core/baked.js';
import { getLang, t } from '../../core/i18n.js';
import { glowDot } from '../sprites.js';
import { mix, rgba } from '../color.js';
import { TAU } from '../physics.js';
import { puff, rnd } from './blasts.js';

const MONO = '"JetBrains Mono", ui-monospace, monospace';
const UI = '"Space Grotesk", "Hiragino Sans", "Noto Sans JP", system-ui, sans-serif';
// acero · x5 cian · x10 violeta · x15 fuego · x20 rojo · x25 oro
export const COL = ['#a8b8cc', '#22d3ee', '#c084fc', '#fb923c', '#f43f5e', '#fde047'];
const IMG = baked(new Map());
// lienzo de w×h (px de pantalla) con el origen en el centro
function image(key, w, h, d, paint) {
  key += `|${d}|${getLang()}`;
  let c = IMG.get(key);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * d), height: Math.ceil(h * d) });
  const g = c.getContext('2d');
  g.setTransform(d, 0, 0, d, c.width / 2, c.height / 2);
  g.lineCap = g.lineJoin = 'round';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  paint(g);
  c.w = c.width / d; // medida exacta: en reposo se copia píxel a píxel, sin reescalar
  c.h = c.height / d;
  IMG.set(key, c);
  settle(c);
  return c;
}
// El navegador apunta lo pintado y lo hace de verdad al copiarlo por primera vez: las letras con
// resplandor salían a mitad de la cadena. Copiarlo ya a un lienzo mínimo lo obliga a hacerlo aquí
let sink = null;
const settle = (c) => (sink ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })).drawImage(c, 0, 0, 1, 1);
const poly = (g, P) => {
  g.beginPath();
  for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]);
  g.closePath();
};
const grad = (g, y0, y1, ...S) => {
  const q = g.createLinearGradient(0, y0, 0, y1);
  S.forEach(([k, c]) => q.addColorStop(k, c));
  return q;
};
const metal = (g, c, y0, y1) => grad(g, y0, y1, [0, '#ffffff'], [0.3, mix(c, '#ffffff', 0.55)], [0.52, c], [0.56, mix(c, '#000000', 0.35)], [1, mix(c, '#ffffff', 0.25)]);
const glow = (g, c, x, y, rx, ry, a) => {
  g.globalAlpha = a;
  g.drawImage(glowDot(c), x - rx, y - ry, rx * 2, ry * 2);
  g.globalAlpha = 1;
};
// letra de metal: contorno oscuro, filo de color y luz partida al medio
function metalText(g, s, x, y, size, c, font = MONO, fit = 0) {
  g.font = `800 ${size}px ${font}`;
  const k = fit ? Math.min(1, fit / g.measureText(s).width) : 1;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.shadowColor = c;
  g.shadowBlur = size * 0.36;
  g.strokeStyle = '#050816';
  g.lineWidth = size * 0.2;
  g.strokeText(s, 0, 0);
  g.shadowBlur = 0;
  g.strokeStyle = mix(c, '#000000', 0.25);
  g.lineWidth = size * 0.08;
  g.strokeText(s, 0, 0);
  g.fillStyle = metal(g, c, -size * 0.38, size * 0.38);
  g.fillText(s, 0, 0);
  g.restore();
}

// ─── Cifras: una lámina por color y tamaño ───
const GLYPHS = '0123456789×';
export function digits(c, size, d) {
  const cw = size * 0.64;
  const m = size * 0.27; // sitio para el brillo
  const img = image(`dg${c}${size}`, GLYPHS.length * (cw + m * 2), size * 1.36, d, (g) => {
    const W = GLYPHS.length * (cw + m * 2);
    [...GLYPHS].forEach((s, i) => metalText(g, s, -W / 2 + (i + 0.5) * (cw + m * 2), 0, s === '×' ? size * 0.72 : size, c));
  });
  img.cw = cw;
  img.cell = cw + m * 2;
  return img;
}
export function drawNumber(ctx, img, n, x, y, k) {
  const s = `×${n}`;
  const w = img.cw * k;
  const W = img.cell * k;
  const H = img.h * k;
  const sw = img.width / GLYPHS.length;
  x -= ((s.length - 1) * w) / 2;
  for (let i = 0; i < s.length; i++) ctx.drawImage(img, GLYPHS.indexOf(s[i]) * sw, 0, sw, img.height, x + i * w - W / 2, y - H / 2, W, H);
}

// ─── Placa ───
export const PLATE = { bar: 124, pip: 124 };
// hueco del multiplicador: sigue el corte del separador y las esquinas de la placa
const SLOT = [47, -13, 74, -13, 80, -7, 80, 6, 74, 12, 40.5, 12];
export function plate(tier, d) {
  const c = COL[tier];
  return image(`pl${tier}`, 180 + tier * 15, tier === 5 ? 68 : 54, d, (g) => {
    const w = 86;
    const h = 22;
    const body = [-w + 13, -h, w - 13, -h, w, -h + 13, w, h - 13, w - 13, h, -w + 13, h, -w, h - 13, -w, -h + 13];
    // aletas: una más a cada lado por nivel, cada vez más cortas y hacia atrás
    for (const s of [-1, 1]) for (let i = 0; i < tier; i++) {
      const x = w + 5 + i * 7;
      const y = 19 - i * 2.6;
      poly(g, [s * x, -y + 5, s * (x + 5), -y - 1, s * (x + 5 + (i === tier - 1 ? 3 : 0)), y - 10, s * x, y - 3]);
      g.fillStyle = metal(g, c, -y, y);
      g.fill();
      g.strokeStyle = '#050816';
      g.lineWidth = 0.8;
      g.stroke();
    }
    // corona de oro en el nivel máximo; galón en los demás
    const crown = tier === 5 ? [-24, -21, -30, -31, -15, -26, -8, -33, 0, -26, 8, -33, 15, -26, 30, -31, 24, -21] : tier ? [-16 - tier * 3, -21, -10, -26, 10, -26, 16 + tier * 3, -21] : null;
    if (crown) {
      poly(g, crown);
      g.fillStyle = metal(g, c, -33, -20);
      g.fill();
      g.strokeStyle = '#050816';
      g.lineWidth = 1;
      g.stroke();
    }
    poly(g, body);
    g.fillStyle = grad(g, -h, h, [0, 'rgba(22,30,58,.88)'], [0.5, 'rgba(7,11,28,.86)'], [1, rgba(mix(c, '#050816', 0.72), 0.9)]);
    g.fill();
    g.save();
    g.clip();
    // trama de placa y reflejo
    g.strokeStyle = rgba(c, 0.09);
    g.lineWidth = 1;
    g.beginPath();
    for (let x = -w - 40; x < w; x += 7) { g.moveTo(x, h); g.lineTo(x + 44, -h); }
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.07)';
    g.fillRect(-w, -h, w * 2, h * 0.75);
    g.restore();
    poly(g, body);
    g.strokeStyle = '#050816';
    g.lineWidth = 4;
    g.stroke();
    g.strokeStyle = metal(g, c, -h, h);
    g.lineWidth = 1.8;
    g.stroke();
    // separadores y remaches
    g.strokeStyle = rgba(c, 0.5);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-40, -11);
    g.lineTo(-46, 10);
    g.stroke();
    // compartimento del multiplicador: hundido en la placa, con su mismo metal
    poly(g, SLOT);
    g.fillStyle = grad(g, -13, 12, [0, 'rgba(3,5,14,.92)'], [1, rgba(mix(c, '#050816', 0.6), 0.92)]);
    g.fill();
    g.save();
    g.clip();
    glow(g, c, MULT.x, 12, 26, 12, 0.35);
    g.restore();
    poly(g, SLOT);
    g.strokeStyle = metal(g, c, -13, 12);
    g.lineWidth = 1.1;
    g.stroke();
    g.fillStyle = mix(c, '#ffffff', 0.5);
    for (const s of [-1, 1]) for (const y of [-h + 9, h - 9]) g.fillRect(s * (w - 7) - 1, y - 1, 2, 2);
    // carriles vacíos: tiempo (abajo) y camino al siguiente multiplicador (arriba)
    g.fillStyle = 'rgba(148,163,184,.2)';
    g.fillRect(-PLATE.bar / 2, h - 6, PLATE.bar, 3);
    for (let i = 0; i < 10; i++) g.fillRect(-PLATE.pip / 2 + i * 12.4 + 1, -h + 3.5, 10.4, 2);
    g.font = `700 9px ${MONO}`;
    g.fillStyle = mix(c, '#ffffff', 0.45);
    g.fillText(t('hud.combo').toUpperCase(), -62, 0, 34);
  });
}
// carriles encendidos (se copian recortados): fila de arriba, camino; fila de abajo, tiempo
export const rails = (tier, d) => image(`rl${tier}`, 124, 8, d, (g) => {
  const c = COL[tier];
  g.fillStyle = mix(c, '#ffffff', 0.35);
  for (let i = 0; i < 10; i++) g.fillRect(-62 + i * 12.4 + 1, -3, 10.4, 2);
  const q = g.createLinearGradient(-62, 0, 62, 0);
  q.addColorStop(0, c);
  q.addColorStop(0.5, '#ffffff');
  q.addColorStop(1, c);
  g.fillStyle = q;
  g.fillRect(-62, 0.5, 124, 3);
});
// multiplicador: la cifra, del metal de su placa, para el compartimento de la derecha (plate → SLOT)
export const MULT = { x: 61.5, y: -0.5 };
export const multNum = (m, tier, d) => image(`mu${m}:${tier}`, 42, 28, d, (g) => {
  g.globalAlpha = m > 1 ? 1 : 0.6;
  metalText(g, `×${m}`, 0, 0.5, 17, COL[tier], MONO, 30);
});

// ─── CELEBRACIONES (x5 … x25) ───
const WORD = [44, 48, 52, 54, 74];
// ancho justo de la palabra en este idioma
const ruler = document.createElement('canvas').getContext('2d');
function wordW(tier, W) {
  ruler.font = `800 ${WORD[tier]}px ${UI}`;
  return Math.min(W, ruler.measureText(t(`ms.${tier}`).toUpperCase()).width + WORD[tier] * 0.8);
}
// (el número ya lo dice la placa: aquí solo la palabra, tapa menos)
export const word = (tier, d, W) => image(`wd${tier}`, wordW(tier, W), WORD[tier] * 1.7, d, (g) => metalText(g, t(`ms.${tier}`).toUpperCase(), 0, 0, WORD[tier], COL[tier + 1], UI, W - 40));
// emblema detrás del rótulo: cada nivel el suyo
const MOTIF = [
  (g, c) => { // impulso: flechas que se abren desde el centro
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = 96 + i * 26;
      const h = 34 - i * 5;
      poly(g, [s * x, -h, s * (x + 13), -h, s * (x + 32), 0, s * (x + 13), h, s * x, h, s * (x + 19), 0]);
      g.globalAlpha = 0.85 - i * 0.18;
      g.fillStyle = metal(g, c, -h, h);
      g.fill();
    }
  },
  (g, c) => { // alas de cuchillas
    for (const s of [-1, 1]) for (let i = 5; i >= 0; i--) {
      const a = -0.75 + i * 0.27;
      const l = 168 - i * 15;
      const C = Math.cos(a);
      const S = Math.sin(a);
      const x = 38;
      poly(g, [s * x, 6, s * (x + C * l * 0.55 - S * -9), S * l * 0.55 - C * 9, s * (x + C * l), S * l, s * (x + C * l * 0.5 + S * -7), S * l * 0.5 + C * 8]);
      g.fillStyle = metal(g, i % 2 ? c : mix(c, '#7c3aed', 0.4), S * l - 10, S * l * 0.4 + 14);
      g.fill();
      g.strokeStyle = '#12062a';
      g.lineWidth = 1.5;
      g.stroke();
    }
  },
  (g) => { // hoguera: lenguas de fuego detrás de la palabra
    const r = rnd(77);
    const img = puff('#fff1c2', '#fb923c', '#9a2a0c');
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 13; i++) {
      const x = -168 + i * 28;
      g.globalAlpha = 0.28 * (1 - (Math.abs(x) / 190) ** 2);
      g.drawImage(img, x - 34, -42 + r() * 14, 68, 60);
    }
    for (const [n, tall, wide, al] of [[13, 72, 17, 0.55], [16, 54, 11, 0.9]]) for (let i = 0; i < n; i++) {
      const x = -165 + (i * 330) / (n - 1);
      const h = (tall * (0.7 + r() * 0.45)) * (1 - (Math.abs(x) / 175) ** 2 * 0.6);
      const w = wide * (0.8 + r() * 0.5);
      const q = (r() - 0.5) * 22;
      const b = 16;
      g.beginPath();
      g.moveTo(x, b + 8);
      g.bezierCurveTo(x - w * 1.7, b, x - w * 1.1, b - h * 0.5, x - w * 0.25 + q * 0.3, b - h * 0.62);
      g.quadraticCurveTo(x + q * 0.5, b - h * 0.8, x + q, b - h);
      g.quadraticCurveTo(x + w * 0.9 + q * 0.4, b - h * 0.62, x + w * 0.8, b - h * 0.4);
      g.bezierCurveTo(x + w * 1.6, b - h * 0.1, x + w, b + 2, x, b + 8);
      g.closePath();
      g.fillStyle = grad(g, b + 8, b - h, [0, 'rgba(154,42,12,0)'], [0.3, '#c2410c'], [0.65, '#fb923c'], [1, '#fef08a']);
      g.globalAlpha = al * 0.75;
      g.fill();
    }
  },
  (g, c) => { // cristal roto con descarga
    const r = rnd(191);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + r() * 0.2;
      const e = 1 + r() * 0.5;
      const x = Math.cos(a) * 118 * e;
      const y = Math.sin(a) * 46 * e;
      const z = 7 + r() * 13;
      poly(g, [x + Math.cos(a) * z * 1.8, y + Math.sin(a) * z, x + Math.cos(a + 2) * z * 0.6, y + Math.sin(a + 2) * z * 0.6, x + Math.cos(a - 2.3) * z * 0.7, y + Math.sin(a - 2.3) * z * 0.7]);
      g.globalAlpha = 0.85;
      g.fillStyle = metal(g, i % 4 ? c : '#22d3ee', y - z, y + z);
      g.fill();
    }
    g.globalCompositeOperation = 'lighter';
    g.beginPath();
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * TAU + r();
      g.moveTo(Math.cos(a) * 30, Math.sin(a) * 12);
      for (let k = 1; k < 6; k++) {
        a += (r() - 0.5) * 0.5;
        g.lineTo(Math.cos(a) * (30 + k * 32), Math.sin(a) * (12 + k * 14));
      }
    }
    for (const [w, a, q] of [[7, 0.25, c], [2.4, 0.9, c], [0.9, 1, '#ffffff']]) {
      g.lineWidth = w;
      g.globalAlpha = a;
      g.strokeStyle = q;
      g.stroke();
    }
  },
  (g, c) => { // laurel de oro con estrella
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      const a = 1.35 - i * 0.24;
      const x = s * Math.cos(a) * 176;
      const y = Math.sin(a) * 74 + 4;
      const q = s > 0 ? -a * 0.7 + 1.1 : Math.PI + a * 0.7 - 1.1;
      for (const [w, l] of [[-0.5, 24], [0.5, 19]]) {
        g.save();
        g.translate(x, y);
        g.rotate(q + w * s - 1.2 * s);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(l * 0.5, -8, l, 0);
        g.quadraticCurveTo(l * 0.5, 8, 0, 0);
        g.fillStyle = metal(g, w < 0 ? c : '#f59e0b', -8, 8);
        g.fill();
        g.strokeStyle = '#4a2a04';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      }
    }
    const P = [];
    for (let i = 0; i < 10; i++) P.push(Math.sin((i / 10) * TAU) * (i % 2 ? 8 : 19), -74 - Math.cos((i / 10) * TAU) * (i % 2 ? 8 : 19));
    poly(g, P);
    g.fillStyle = metal(g, c, -93, -55);
    g.fill();
    g.strokeStyle = '#4a2a04';
    g.lineWidth = 1.5;
    g.stroke();
  },
];
const BOX = [[424, 72], [352, 172], [376, 142], [424, 196], [390, 192]];
export const motif = (tier, d) => image(`mo${tier}`, ...BOX[tier], d, (g) => MOTIF[tier](g, COL[tier + 1]));
// rueda de rayos (x25)
export const rays = (d) => image('rays', 220, 220, Math.min(d, 1.25), (g) => {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const l = i % 2 ? 78 : 108;
    const q = g.createRadialGradient(0, 0, 20, 0, 0, l);
    q.addColorStop(0, rgba(COL[5], 0));
    q.addColorStop(0.3, rgba(COL[5], 0.55));
    q.addColorStop(1, rgba(COL[5], 0));
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, l, a - 0.085, a + 0.085);
    g.closePath();
    g.fillStyle = q;
    g.fill();
  }
});

// ─── CADENA: eslabones forjados a los lados del número; más larga, más eslabones ───
export const CHAIN_COL = ['#fde68a', '#fb923c', '#f43f5e', '#e879f9'];
export const chain = (tier, d) => image(`ch${tier}`, 204 + tier * 43, 104, d, (g) => {
  const c = CHAIN_COL[tier];
  for (const s of [-1, 1]) for (let i = tier + 1; i >= 0; i--) {
    const x = s * (62 + i * 21);
    const flat = i % 2;
    for (const [w, q] of [[9, '#050816'], [6, metal(g, c, -21, 5)], [1.4, 'rgba(255,255,255,.75)']]) {
      g.beginPath();
      if (flat) g.ellipse(x, -8, 15, 4.5, 0, 0, TAU);
      else g.ellipse(x, -8, 15, 10, 0, 0, TAU);
      g.lineWidth = w;
      g.strokeStyle = q;
      g.stroke();
    }
  }
  metalText(g, t('chain.word').toUpperCase(), 0, 40, 17, c, MONO, 220);
});
