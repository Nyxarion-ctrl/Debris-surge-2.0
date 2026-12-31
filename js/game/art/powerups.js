// MEJORAS (power-ups) · seis módulos de 2189, nuevos y encendidos
//
// Mismo relieve que las piezas (relief.js), pero impecables: titanio oscuro, cerámica blanca y un
// emisor de su color. Siempre derechos, cada uno con su silueta:
//   campo   bobina toroidal · escudo  blasón blindado · pulso  célula de energía
//   tiempo  cronómetro · ×2  ficha de oro doble · planeta  la Tierra en su jaula emisora
// Lo que se mueve va en su tira (POWER_LIFE, live.js): una sola imagen por fotograma.
import { TAU, circle, halo, poly } from './kit.js';
import { relief, P, E, B, holed, ring } from './relief.js';
import { sin, fr, hash, glow, disc, wire, clipTo } from './lifekit.js';

export const PU_COL = { field: '#22d3ee', shield: '#34d399', overcharge: '#fde047', slow: '#c084fc', double: '#f59e0b', planet: '#60a5fa' };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lit = (h) => rgb(h).join(',');
const TI = '#4b5563';
const DARK = '#262d38';
const WHITE = '#e8ecf1';
const GOLD = '#d59a32';
const CREST = [0, -1.02, 0.44, -0.86, 0.86, -0.8, 0.84, 0.02, 0.62, 0.52, 0, 1.06, -0.62, 0.52, -0.84, 0.02, -0.86, -0.8, -0.44, -0.86];
const k = (p, q, y = 0) => p.map((v, i) => (i % 2 ? (v - y) * q + y : v * q));
const BOLT = [0.14, -0.52, -0.27, 0.08, -0.03, 0.08, -0.14, 0.54, 0.28, -0.1, 0.04, -0.1];
const GLASS = [-0.34, -0.46, 0.34, -0.46, 0.05, 0, 0.34, 0.46, -0.34, 0.46, -0.05, 0]; // reloj de arena
const CHIP = ring(0, 0, 0.8, 6, 1, Math.PI / 6);
const TWO = (g) => { // ×2
  g.beginPath();
  g.moveTo(-0.5, -0.1); g.lineTo(-0.22, 0.2);
  g.moveTo(-0.22, -0.1); g.lineTo(-0.5, 0.2);
  g.moveTo(0.05, -0.12); g.quadraticCurveTo(0.09, -0.32, 0.26, -0.31); g.quadraticCurveTo(0.45, -0.28, 0.4, -0.08);
  g.quadraticCurveTo(0.34, 0.08, 0.06, 0.24); g.lineTo(0.44, 0.24);
};
const blob = (L) => (g) => { // contorno suave por unos puntos
  g.beginPath();
  for (let i = 0; i <= L.length; i += 2) {
    const [x, y, X, Y] = [0, 1, 2, 3].map((j) => L[(i + j) % L.length]);
    g.quadraticCurveTo(x, y, (x + X) / 2, (y + Y) / 2);
  }
};
const LAND = [[-0.52, -0.2, -0.28, -0.46, 0.02, -0.4, 0.06, -0.18, -0.12, -0.06, -0.16, 0.16, -0.4, 0.06], [0.1, 0.1, 0.34, -0.02, 0.54, 0.12, 0.42, 0.42, 0.18, 0.4], [-0.16, 0.34, 0.02, 0.3, 0.02, 0.5, -0.14, 0.52]];

const ART = {
  pu_field(a, c) {
    a.add(holed(ring(0, 0, 0.9, 44), ring(0, 0, 0.6, 44)), { h: 0.55, c: TI, b: 0.09, s: 0.7 });
    for (let i = 0; i < 8; i++) a.at(0, 0, (i / 8) * TAU, () => { // devanados de cobre entre zapatas de cerámica
      if (i % 2) for (let j = -3; j <= 3; j++) a.tube([j * 0.062, -0.97, j * 0.05, -0.54], 0.052, { c: j % 2 ? '#c9793a' : '#e09a55', h: 0.8, lo: 0.4, s: 0.8, sh: 0.3 });
      else {
        a.add(P(-0.17, -1.06, 0.17, -1.06, 0.2, -0.74, 0.11, -0.5, -0.11, -0.5, -0.2, -0.74), { h: 0.92, c: WHITE, b: 0.05, m: 0.15, s: 0.75 });
        a.lamp(B(-0.09, -0.92, 0.18, 0.07, 0.03), c, 1);
        a.cut([-0.15, -0.76, 0.15, -0.76], 0.02);
        a.tube([0, -0.52, 0, -0.26], 0.09, { c: DARK, h: 0.5 });
      }
    });
    a.add(E(0, 0, 0.34), { h: 0.7, c: DARK, b: 0.07, s: 0.7 });
    a.pit(E(0, 0, 0.24));
    a.lamp(E(0, 0, 0.21), c, 0.9);
    a.glow(0, 0, 0.5, lit(PU_COL.field), 0.7);
  },
  pu_shield(a, c) {
    a.add(P(...CREST), { h: 0.5, c: TI, b: 0.09, s: 0.65 });
    a.add(P(...k(CREST, 0.86)), { h: 0.78, c: WHITE, b: 0.05, m: 0.15, s: 0.7 });
    a.add(P(...k(CREST, 0.6, 0.02)), { h: 0.62, c: DARK, b: 0.06, s: 0.7 });
    for (const s of [-1, 1]) { // costillas de la coraza
      a.cut([s * 0.5, -0.34, s * 0.73, -0.42], 0.022);
      a.cut([s * 0.42, 0.3, s * 0.62, 0.36], 0.022);
      a.bolt(s * 0.66, -0.64, 0.045);
    }
    for (const [y, q] of [[-0.3, 1], [0, 0.75], [0.27, 0.5]]) a.lamp(P(0, y + 0.2 * q, 0.38 * q, y - 0.06 * q, 0.38 * q, y - 0.2 * q, 0, y + 0.03 * q, -0.38 * q, y - 0.2 * q, -0.38 * q, y - 0.06 * q), c, 1);
    a.glow(0, -0.1, 0.6, lit(PU_COL.shield), 0.5);
  },
  pu_over(a, c) {
    a.lathe(0, -0.72, 0.72, 0.5, { c: DARK, h: 0.7 });
    a.pit(B(-0.37, -0.64, 0.74, 1.28, 0.12));
    a.lamp(B(-0.34, -0.61, 0.68, 1.22, 0.1), '#8a5a06', 0.75);
    a.glow(0, 0, 0.7, lit(PU_COL.overcharge), 0.75);
    a.lamp(P(...BOLT), '#fffbe0', 1);
    for (const x of [-0.5, 0.5]) a.tube([x, -0.8, x, 0.8], 0.15, { c: WHITE, h: 0.9, lo: 0.3, m: 0.15, s: 0.7 });
    for (const s of [-1, 1]) {
      a.lathe(0, s > 0 ? 0.62 : -0.94, s > 0 ? 0.94 : -0.62, 0.62, { c: TI, h: 0.85, s: 0.7 });
      for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) a.cut([x, s * 0.66, x, s * 0.9], 0.03);
      a.lathe(0, s > 0 ? 0.94 : -1.1, s > 0 ? 1.1 : -0.94, 0.24, { c: GOLD, h: 0.8, s: 0.85 });
    }
    a.lamp(B(-0.3, -0.83, 0.6, 0.05, 0.02), c, 1);
  },
  pu_slow(a, c) {
    for (const s of [-1, 1]) a.add(B(-0.2, s > 0 ? 0.82 : -1.12, 0.4, 0.3, 0.06), { h: 0.6, c: TI, b: 0.05 });
    a.add(E(0, 0, 0.96), { h: 0.62, c: TI, b: 0.09, s: 0.7 });
    a.add(holed(ring(0, 0, 0.88, 44), ring(0, 0, 0.66, 44)), { h: 0.85, c: WHITE, b: 0.05, m: 0.15, s: 0.7 });
    for (let i = 0; i < 12; i++) a.at(0, 0, (i / 12) * TAU, () => (i % 3 ? a.cut([0, -0.84, 0, -0.75], 0.03, 0.5, 0.8) : a.lamp(B(-0.045, -0.86, 0.09, 0.16, 0.02), c, 1)));
    a.pit(E(0, 0, 0.64), '#0d0817');
    a.add(P(...GLASS.map((v) => v * 1.18)), { h: 0.6, c: DARK, b: 0.05, s: 0.8 });
    a.lamp(P(...GLASS.map((v) => v * 0.86)), c, 0.55);
    a.lamp(P(-0.2, 0.37, 0.2, 0.37, 0, 0.14), '#ffffff', 1);
    a.lamp(P(-0.17, -0.27, 0.17, -0.27, 0, -0.05), '#ffffff', 1);
    for (const y of [-0.55, 0.49]) a.add(B(-0.42, y, 0.84, 0.07, 0.03), { h: 0.9, c: GOLD, b: 0.02, s: 0.85 });
    a.glow(0, 0, 0.6, lit(PU_COL.slow), 0.45);
  },
  pu_double(a) {
    for (const [x, y, h] of [[0.2, -0.2, 0.45], [-0.12, 0.13, 0.85]]) a.at(x, y, 0, () => { // dos fichas, una sobre otra
      a.add(P(...CHIP), { h: h * 0.75, c: '#8a5a17', b: 0.06, s: 0.8 });
      a.add(P(...k(CHIP, 0.9)), { h, c: GOLD, b: 0.05, m: 0.95, s: 0.85 });
      a.add(P(...k(CHIP, 0.7)), { h: h * 0.8, c: '#5c3a0e', b: 0.04, s: 0.7 });
      for (let i = 0; i < 6; i++) a.at(0, 0, (i / 6) * TAU, () => a.lamp(B(-0.07, -0.66, 0.14, 0.045, 0.02), '#ffd27a', 0.9));
    });
    a.at(-0.12, 0.15, 0, () => {
      a.tube(TWO, 0.13, { c: '#fff3cf', h: 1, lo: 0.6, s: 0.8, cap: 'round' });
      a.raw((h, u, l) => { TWO(l); l.globalCompositeOperation = 'lighter'; l.strokeStyle = 'rgba(255,214,130,.75)'; l.lineWidth = 0.09; l.stroke(); });
    });
    a.glow(-0.12, 0.13, 0.7, lit(PU_COL.double), 0.4);
  },
  pu_planet(a, c) {
    const orbit = (from, to) => (g) => { g.beginPath(); g.ellipse(0, 0.06, 1.04, 0.34, -0.32, from, to); };
    a.tube(orbit(Math.PI, TAU), 0.12, { c: TI, h: 0.5 });
    a.ball(0, 0, 0.7, { c: '#1f5fd0', h: 0.95, lo: 0.25, m: 0.1, s: 0.8, sh: 0 });
    a.clip(E(0, 0, 0.7), () => {
      for (const L of LAND) a.dye(blob(L), '#4c9a50', 1);
      a.dye(E(0, -0.66, 0.34, 0.12), '#f4f8fb', 0.95);
      for (const [x, y, w, q] of [[-0.2, -0.02, 0.32, 0.2], [0.24, 0.5, 0.26, -0.2], [0.26, -0.36, 0.24, 0.3]]) a.dye(E(x, y, w, 0.045, q), '#ffffff', 0.65);
    });
    for (let i = 0; i < 5; i++) a.at(0, 0, -Math.PI / 2 + (i - 2) * 0.62 + Math.PI / 2, () => { // jaula: cinco emisores en arco
      a.add(P(-0.1, -0.98, 0.1, -0.98, 0.14, -0.8, -0.14, -0.8), { h: 0.92, c: WHITE, b: 0.04, m: 0.15, s: 0.7 });
      a.lamp(B(-0.05, -0.85, 0.1, 0.06, 0.02), c, 1);
    });
    a.raw((h, u, l) => { l.globalCompositeOperation = 'lighter'; for (const [w, o] of [[0.1, 0.35], [0.035, 1]]) { l.beginPath(); l.arc(0, 0, 0.79, Math.PI * 1.04, Math.PI * 1.96); l.strokeStyle = `rgba(150,205,255,${o})`; l.lineWidth = w; l.stroke(); } });
    a.tube(orbit(0, Math.PI), 0.13, { c: WHITE, h: 0.95, lo: 0.4, m: 0.15, s: 0.7 });
    a.raw((h, u, l) => { orbit(0.25, Math.PI - 0.25)(l); l.globalCompositeOperation = 'lighter'; l.strokeStyle = c; l.lineWidth = 0.04; l.stroke(); });
  },
};
export const POWER = Object.fromEntries(Object.entries(ART).map(([id, paint], i) => {
  const col = PU_COL[id === 'pu_over' ? 'overcharge' : id.slice(3)];
  const f = relief(id, 911 + i * 13, (a) => paint(a, col), { rim: rgb(col), edge: 0.5 });
  const draw = (g) => {
    halo(g, col, 0.4, 1.7);
    f(g);
  };
  draw.warm = f.warm;
  return [id, draw];
}));

// ─── Lo que se mueve ───
export const POWER_LIFE = {
  // ondas que salen del emisor y corriente que recorre la bobina
  pu_field: { box: [-1.15, -1.15, 1.15, 1.15], T: 1.6, draw(g, u) {
    const c = PU_COL.field;
    glow(g, c, 0, 0, 0.55, 0.45 + 0.25 * sin(u, 2));
    for (const o of [0, 0.5]) {
      const p = fr(u + o);
      circle(g, 0, 0, 0.22 + p * 0.36);
      wire(g, '#d8fbff', 0.045 * (1 - p) + 0.01, Math.sin(p * Math.PI));
    }
    for (let i = 0; i < 3; i++) { const a = (u + i / 3) * TAU; glow(g, '#ffffff', Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.24, 0.9); }
  } },
  // los galones se encienden en cascada
  pu_shield: { box: [-0.9, -1.08, 0.9, 1.1], T: 1.5, draw(g, u) {
    [[-0.3, 1], [0, 0.75], [0.27, 0.5]].forEach(([y, q], i) => glow(g, '#b7ffe1', 0, y, 0.5 * q, 0.75 * Math.max(0, Math.sin((u - i * 0.13) * TAU)) ** 3));
    clipTo(g, (h) => poly(h, k(CREST, 0.86)), () => { // reflejo que barre la cerámica
      g.rotate(0.45);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.34;
      g.fillStyle = '#ffffff';
      g.fillRect(-1.7 + u * 3.4, -1.6, 0.2, 3.2);
    });
  } },
  // la carga sube por el tubo y salta
  pu_over: { box: [-0.7, -1.1, 0.7, 1.1], T: 1, draw(g, u) {
    clipTo(g, B(-0.35, -0.62, 0.7, 1.24, 0.1), () => {
      for (let i = 0; i < 9; i++) { const p = fr(u + hash(i, 2)); glow(g, '#fff3a0', -0.28 + hash(i, 5) * 0.56, 0.62 - p * 1.24, 0.13, 0.9 * Math.sin(p * Math.PI)); }
    });
    glow(g, PU_COL.overcharge, 0, 0, 0.62, 0.35 + 0.3 * (hash(Math.floor(u * 10), 7) > 0.5));
    poly(g, BOLT);
    wire(g, '#ffffff', 0.035, 0.5 + 0.5 * (hash(Math.floor(u * 10), 9) > 0.4));
  } },
  // cae la arena y la aguja da su vuelta
  pu_slow: { box: [-0.95, -0.95, 0.95, 0.95], T: 3, draw(g, u) {
    glow(g, PU_COL.slow, 0, 0, 0.6, 0.35 + 0.15 * sin(u));
    for (let i = 0; i < 4; i++) disc(g, '#ffffff', 0, -0.04 + fr(u * 3 + i / 4) * 0.3, 0.026);
    const a = u * TAU - Math.PI / 2;
    for (let i = 0; i < 6; i++) glow(g, '#efdcff', Math.cos(a - i * 0.11) * 0.77, Math.sin(a - i * 0.11) * 0.77, 0.16 - i * 0.015, 1 - i / 6);
  } },
  // un brillo cruza el oro
  pu_double: { box: [-0.95, -0.95, 1.05, 1], T: 2, draw(g, u) {
    glow(g, PU_COL.double, -0.12, 0.13, 0.7, 0.3 + 0.2 * sin(u));
    g.translate(-0.12, 0.13);
    clipTo(g, (h) => poly(h, k(CHIP, 0.94)), () => {
      g.rotate(0.5);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.55;
      g.fillStyle = '#fff4c8';
      g.fillRect(-1.9 + u * 3.8, -1.4, 0.16, 2.8);
      g.fillRect(-1.6 + u * 3.8, -1.4, 0.05, 2.8);
    });
  } },
  // el pulso recorre la cúpula y un satélite sigue la órbita
  pu_planet: { box: [-1.2, -1.02, 1.2, 0.75], T: 2.4, draw(g, u) {
    const a = Math.PI * (1.04 + 0.92 * u);
    glow(g, '#dcefff', Math.cos(a) * 0.79, Math.sin(a) * 0.79, 0.3, Math.sin(u * Math.PI));
    glow(g, PU_COL.planet, 0, -0.1, 0.95, 0.22 + 0.12 * sin(u));
    const q = u * Math.PI;
    const [x, y] = [Math.cos(q) * 1.04, 0.06 + Math.sin(q) * 0.34];
    glow(g, '#ffffff', x * Math.cos(-0.32) - (y - 0.06) * Math.sin(-0.32), 0.06 + x * Math.sin(-0.32) + (y - 0.06) * Math.cos(-0.32), 0.18, Math.sin(u * Math.PI));
  } },
};
