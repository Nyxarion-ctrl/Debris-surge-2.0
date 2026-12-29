// NUBES, CAMPOS Y AVISOS DE LOS PELIGROS · imágenes horneadas (radio 1)
// Cada zona son dos imágenes que giran al revés una de otra (el volumen y su remolino); cuando ya
// hace daño, la de arriba lleva el borde peligroso. Igual en PC y en celular.
import { baked } from '../../core/baked.js';
import { glowDot } from '../sprites.js';
import { TAU } from '../physics.js';
import { rgba, mix } from '../color.js';
import { puff, rnd } from './blasts.js';

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const IMG = baked(new Map());
export const ZB = 1.06; // media caja
function image(key, n, paint) {
  let c = IMG.get(key);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = c.getContext('2d');
  g.setTransform(n / 2 / ZB, 0, 0, n / 2 / ZB, n / 2, n / 2);
  g.lineCap = g.lineJoin = 'round';
  paint(g, rnd(key.length * 97 + key.charCodeAt(0) * 13 + key.charCodeAt(key.length - 1)));
  IMG.set(key, c);
  return c;
}
const line = (g, c, w, a) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.globalAlpha = a;
  g.stroke();
};
const ringOf = (g, r, c, w, a) => {
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  line(g, c, w, a);
};
// banco de bocanadas repartidas, con la parte de atrás en sombra
function bank(g, r, cols, n, a, s0 = 0.42) {
  const img = puff(...cols);
  for (let i = 0; i < n; i++) {
    const q = (i / n) * TAU + r() * 0.5;
    const d = i % 3 ? 0.5 + r() * 0.12 : r() * 0.25;
    const s = s0 * (0.8 + r() * 0.35);
    g.save();
    g.translate(Math.cos(q) * d, Math.sin(q) * d);
    g.rotate(r() * TAU);
    g.globalAlpha = a;
    g.drawImage(img, -s, -s, s * 2, s * 2);
    g.restore();
  }
}
const scatter = (r, n, rad, f) => {
  for (let i = 0; i < n; i++) {
    const q = i * 2.39996 + r() * 0.4;
    const d = rad * Math.sqrt((i + 0.6) / n);
    f(Math.cos(q) * d, Math.sin(q) * d, q, i);
  }
};
const soft = (g, c, a, R = 1.05) => {
  g.globalAlpha = a;
  g.drawImage(glowDot(c), -R, -R, R * 2, R * 2);
};

const FOG = {
  // esporas: moho con hifas y células que flotan
  spore(g, r, k) {
    if (!k) {
      soft(g, '#7d8f2a', 0.55);
      bank(g, r, ['#d6de9a', '#7d8f2a', '#2f3612'], 9, 0.55);
      return;
    }
    scatter(r, 22, 0.86, (x, y) => {
      const z = 0.035 + r() * 0.05;
      g.beginPath();
      g.arc(x, y, z, 0, TAU);
      g.globalAlpha = 0.35;
      g.fillStyle = '#c4cf66';
      g.fill();
      line(g, '#e6ef9f', 0.016, 0.95);
      g.beginPath();
      g.arc(x + z * 0.2, y, z * 0.38, 0, TAU);
      g.fillStyle = '#f7fbd8';
      g.globalAlpha = 0.95;
      g.fill();
    });
  },
  // niebla helada con cristales
  cryo(g, r, k) {
    if (!k) {
      soft(g, '#7dd3fc', 0.6);
      bank(g, r, ['#ffffff', '#a9d8f2', '#3f7ea6'], 9, 0.5);
      return;
    }
    bank(g, r, ['#ffffff', '#cfeaf8', '#7dd3fc'], 4, 0.3, 0.34);
    scatter(r, 20, 0.85, (x, y, q) => {
      const z = 0.05 + r() * 0.06;
      g.beginPath();
      for (let j = 0; j < 3; j++) {
        const w = q + (j / 3) * Math.PI;
        g.moveTo(x - Math.cos(w) * z, y - Math.sin(w) * z);
        g.lineTo(x + Math.cos(w) * z, y + Math.sin(w) * z);
      }
      line(g, '#f0f9ff', 0.014, 0.9);
    });
  },
  // nanitos: polvo de cuadros con sus enlaces
  nano(g, r, k) {
    if (!k) {
      soft(g, '#84cc16', 0.45);
      bank(g, r, ['#a8a29e', '#57534e', '#1c1917'], 6, 0.3);
    }
    let px = 0;
    let py = 0;
    g.beginPath();
    scatter(r, 26, 0.9, (x, y, q, i) => {
      if (i % 3 === 1) {
        g.moveTo(px, py);
        g.lineTo(px, y);
        g.lineTo(x, y);
      }
      px = x;
      py = y;
    });
    line(g, '#84cc16', 0.01, 0.35);
    scatter(r, k ? 60 : 44, 0.95, (x, y, q, i) => {
      const z = 0.012 + r() * 0.018;
      g.globalAlpha = 0.55 + r() * 0.45;
      g.fillStyle = i % 3 ? '#ecfccb' : '#a8a29e';
      g.fillRect(x - z, y - z, z * 2, z * 2);
    });
  },
  // campo radiactivo: luz azul y aspas
  field(g, r, k) {
    if (!k) {
      soft(g, '#38bdf8', 0.85, 1.12);
      soft(g, '#e0f2fe', 0.4, 0.5);
      scatter(r, 30, 0.9, (x, y) => {
        g.globalAlpha = 0.5 + r() * 0.5;
        g.fillStyle = '#e0f2fe';
        const z = 0.01 + r() * 0.014;
        g.fillRect(x - z, y - z, z * 2, z * 2);
      });
      return;
    }
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      g.moveTo(Math.cos(a - 0.48) * 0.22, Math.sin(a - 0.48) * 0.22);
      g.arc(0, 0, 0.76, a - 0.48, a + 0.48);
      g.arc(0, 0, 0.22, a + 0.48, a - 0.48, true);
      g.closePath();
    }
    const q = g.createRadialGradient(0, 0, 0.2, 0, 0, 0.78);
    q.addColorStop(0, 'rgba(224,242,254,.55)');
    q.addColorStop(1, 'rgba(56,189,248,.22)');
    g.fillStyle = q;
    g.globalAlpha = 1;
    g.fill();
    line(g, '#bae6fd', 0.018, 0.7);
    g.beginPath();
    g.arc(0, 0, 0.12, 0, TAU);
    g.fillStyle = '#e0f2fe';
    g.globalAlpha = 0.7;
    g.fill();
  },
  // hollín: tapa la luz
  soot(g, r, k) {
    bank(g, r, ['#57504a', '#221e1b', '#0a0908'], k ? 6 : 9, k ? 0.6 : 0.8, k ? 0.36 : 0.46);
    scatter(r, 24, 0.9, (x, y) => {
      g.beginPath();
      g.arc(x, y, 0.009 + r() * 0.012, 0, TAU);
      g.fillStyle = r() < 0.25 ? '#fb923c' : '#d6d3d1';
      g.globalAlpha = 0.6;
      g.fill();
    });
  },
};
const EDGE = {
  spore(g, r) {
    g.setLineDash([0.11, 0.07]);
    ringOf(g, 1, '#c4cf6a', 0.022, 0.8);
    g.setLineDash([]);
    g.beginPath();
    for (let i = 0; i < 26; i++) { // hifas
      const q = (i / 26) * TAU + r() * 0.15;
      const l = 0.06 + r() * 0.13;
      g.moveTo(Math.cos(q), Math.sin(q));
      g.quadraticCurveTo(Math.cos(q + 0.07) * (1 - l * 0.6), Math.sin(q + 0.07) * (1 - l * 0.6), Math.cos(q + 0.02) * (1 - l), Math.sin(q + 0.02) * (1 - l));
    }
    line(g, '#e6ef9f', 0.012, 0.7);
  },
  cryo(g, r) {
    ringOf(g, 1, '#7dd3fc', 0.06, 0.25);
    ringOf(g, 1, '#e0f2fe', 0.02, 0.9);
    g.beginPath();
    for (let i = 0; i < 24; i++) { // carámbanos
      const q = (i / 24) * TAU;
      const l = i % 2 ? 0.1 : 0.16 + r() * 0.1;
      g.moveTo(Math.cos(q - 0.05), Math.sin(q - 0.05));
      g.lineTo(Math.cos(q) * (1 - l), Math.sin(q) * (1 - l));
      g.lineTo(Math.cos(q + 0.05), Math.sin(q + 0.05));
    }
    g.fillStyle = 'rgba(224,242,254,.45)';
    g.globalAlpha = 1;
    g.fill();
    line(g, '#f0f9ff', 0.012, 0.8);
  },
  nano(g) {
    for (let i = 0; i < 12; i++) {
      const q = (i / 12) * TAU;
      g.beginPath();
      g.arc(0, 0, 1, q + 0.06, q + 0.42);
      line(g, '#bef264', 0.022, 0.85);
      g.fillStyle = '#ecfccb';
      g.fillRect(Math.cos(q) - 0.022, Math.sin(q) - 0.022, 0.044, 0.044);
    }
  },
  field(g) {
    ringOf(g, 1, '#38bdf8', 0.08, 0.25);
    ringOf(g, 1, '#bae6fd', 0.024, 0.95);
    ringOf(g, 0.9, '#7dd3fc', 0.01, 0.6);
    g.beginPath();
    for (let i = 0; i < 48; i++) {
      const q = (i / 48) * TAU;
      const l = i % 4 ? 0.035 : 0.08;
      g.moveTo(Math.cos(q) * 0.98, Math.sin(q) * 0.98);
      g.lineTo(Math.cos(q) * (0.98 - l), Math.sin(q) * (0.98 - l));
    }
    line(g, '#e0f2fe', 0.012, 0.8);
  },
};
const px = TOUCH ? 192 : 256;
// layer 2: la de arriba con el borde peligroso puesto
export const fog = (k, layer) => image(`${k}${layer}`, px, (g, r) => {
  FOG[k](g, r, layer);
  if (layer !== 2) return;
  g.globalCompositeOperation = 'lighter';
  EDGE[k](g, r);
});

// Frente de radiación: cresta nítida, cola que se apaga y marcas que barren
export const front = (c) => image(`front${c}`, px, (g) => {
  const q = g.createRadialGradient(0, 0, 0.62, 0, 0, 1);
  q.addColorStop(0, rgba(c, 0));
  q.addColorStop(0.8, rgba(c, 0.3));
  q.addColorStop(1, rgba(c, 0.75));
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.fillStyle = q;
  g.fill();
  ringOf(g, 0.985, c, 0.06, 0.9);
  ringOf(g, 0.985, '#fffbeb', 0.02, 1);
  g.beginPath();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    g.moveTo(Math.cos(a) * 0.93, Math.sin(a) * 0.93);
    g.lineTo(Math.cos(a + 0.05) * (i % 3 ? 0.84 : 0.72), Math.sin(a + 0.05) * (i % 3 ? 0.84 : 0.72));
  }
  line(g, mix(c, '#ffffff', 0.4), 0.014, 0.7);
});

// AVISO de que va a soltar lo suyo. in: el aro se cierra sobre la pieza · out: crece con ella
const closing = (c, more) => ({ from: 3.6, to: 1.15, paint(g, r) {
  ringOf(g, 0.96, c, 0.09, 0.3);
  ringOf(g, 0.96, mix(c, '#ffffff', 0.6), 0.028, 1);
  g.beginPath();
  for (let i = 0; i < 12; i++) { // flechas que empujan hacia dentro
    const q = (i / 12) * TAU;
    g.moveTo(Math.cos(q - 0.09) * 0.9, Math.sin(q - 0.09) * 0.9);
    g.lineTo(Math.cos(q) * 0.76, Math.sin(q) * 0.76);
    g.lineTo(Math.cos(q + 0.09) * 0.9, Math.sin(q + 0.09) * 0.9);
  }
  line(g, c, 0.03, 0.9);
  more?.(g, r);
} });
const spikes = (c, n, r0, r1, w = 0.05) => ({ from: 1.1, to: 2.1, paint(g, r) {
  for (const [col, m, a] of [[c, 1, 0.8], ['#ffffff', 0.4, 0.95]]) {
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const q = (i / n) * TAU + r() * 0.12;
      const l = r1 * (0.8 + 0.2 * r());
      g.moveTo(Math.cos(q - w * m) * r0, Math.sin(q - w * m) * r0);
      g.lineTo(Math.cos(q) * l, Math.sin(q) * l);
      g.lineTo(Math.cos(q + w * m) * r0, Math.sin(q + w * m) * r0);
    }
    g.fillStyle = col;
    g.globalAlpha = a;
    g.fill();
  }
} });
const bolts = (g, r, c, n, r0, r1) => {
  g.beginPath();
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU;
    for (let k = 0; k <= 4; k++) {
      a += (r() - 0.5) * 0.5;
      const e = r0 + ((r1 - r0) * k) / 4;
      if (k) g.lineTo(Math.cos(a) * e, Math.sin(a) * e);
      else g.moveTo(Math.cos(a) * e, Math.sin(a) * e);
    }
  }
  line(g, c, 0.07, 0.35);
  line(g, '#ffffff', 0.022, 0.95);
};
const AURA = {
  volatile: closing('#ef4444'),
  energy: closing('#22d3ee', (g, r) => bolts(g, r, '#67e8f9', 6, 0.95, 0.4)),
  splitter: { from: 1, to: 1.25, paint: (g, r) => bolts(g, r, '#fb923c', 3, 0, 0.95) },
  // metralla: abanico hacia donde saldrán las púas (+x)
  shrapnel: { from: 1, to: 2.4, aim: true, paint(g) {
    for (const [c, w, a] of [['#fb923c', 0.07, 0.5], ['#ffffff', 0.024, 1]]) {
      g.beginPath();
      for (let i = -2; i <= 2; i++) {
        g.moveTo(Math.cos(i * 0.32) * 0.25, Math.sin(i * 0.32) * 0.25);
        g.lineTo(Math.cos(i * 0.32), Math.sin(i * 0.32));
      }
      line(g, c, w, a);
    }
  } },
  t_biobag: closing('#a3b13a'),
  t_canister: spikes('#e2e8f0', 3, 0.45, 1.05, 0.22),
  t_drum: closing('#a3e635'),
  t_nano: closing('#bef264', (g, r) => scatter(r, 26, 0.7, (x, y) => {
    g.globalAlpha = 0.9;
    g.fillStyle = '#ecfccb';
    g.fillRect(x - 0.03, y - 0.03, 0.06, 0.06);
  })),
  t_coolant: spikes('#7dd3fc', 12, 0.5, 1.05, 0.08),
  t_sludge: closing('#84cc16'),
  t_rtg: closing('#f59e0b'),
  t_rod: closing('#38bdf8'),
};
export function aura(k) {
  const A = AURA[k];
  return A && { A, img: image(`aura${k}`, TOUCH ? 128 : 160, A.paint) };
}

// Escarcha pegada a una pieza congelada
export const ice = () => image('ice', TOUCH ? 96 : 128, (g, r) => {
  soft(g, '#bae6fd', 0.6, 1.1);
  g.beginPath();
  const P = [];
  for (let i = 0; i < 9; i++) P.push([(i / 9) * TAU, 0.62 + r() * 0.2]);
  for (const [a, d] of P) g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  g.closePath();
  g.fillStyle = 'rgba(224,242,254,.28)';
  g.globalAlpha = 1;
  g.fill();
  line(g, '#f0f9ff', 0.035, 0.9);
  g.beginPath();
  for (const [a, d] of P) {
    g.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    g.lineTo(Math.cos(a) * (d + 0.26), Math.sin(a) * (d + 0.26));
    g.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    g.lineTo(Math.cos(a + 0.9) * d * 0.45, Math.sin(a + 0.9) * d * 0.45);
  }
  line(g, '#e0f2fe', 0.03, 0.8);
});

// Todo lo de este archivo es fijo: se puede dejar hecho en el menú
export const ZONE_JOBS = [...Object.keys(FOG).flatMap((k) => [0, 1, ...(EDGE[k] ? [2] : [])].map((l) => [k, l])), ...Object.keys(AURA), 'ice'];
export const warmZone = (j) => (Array.isArray(j) ? fog(j[0], j[1]) : j === 'ice' ? ice() : aura(j));
