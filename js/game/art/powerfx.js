// MEJORAS ACTIVAS · el dibujo de cada una en cada nave (diez cascos × seis mejoras)
//
// El COLOR dice qué mejora es (igual en todas: verde escudo, amarillo pulso infinito, violeta
// tiempo lento, naranja ×2, azul planeta); la FORMA dice en qué nave está montada: el escudo del
// Titan son planchas remachadas; el de la Seraph, plumas; el de la Matriarch, celdas.
// Cada pieza se dibuja UNA vez con su resplandor incluido, en radio 1, y en partida es una sola
// imagen que gira (game/pufx.js). Igual en PC y en celular.
//   shell  escudo de la nave y cúpula del planeta (k = 2: el doble de piezas, más pequeñas)
//   run    lo que corre por encima del escudo, al revés
//   over   corona del pulso infinito (f = 0 | 1: dos tomas que se alternan, chisporrotea)
//   slow   anillo del tiempo lento, con su reloj de arena engastado
//   coin   insignia ×2 (no gira) · glint: las piezas sueltas que la acompañan
//   wide   borde del campo amplio
import { baked } from '../../core/baked.js';
import { mix, rgba } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { light, poly } from './tech.js';

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const BOX = 1.16; // media caja: el resplandor sobresale del radio 1
const IMG = baked(new Map());
const MAX = 26; // imágenes guardadas (cada nave usa ~10)

// px: radio en pantalla (en escalones del 25 %)
export function powerImg(id, piece, col, sk, px, k = 1) {
  const P = Math.min(TOUCH ? 210 : 300, Math.ceil(24 * 1.25 ** Math.ceil(Math.log(Math.max(24, px) / 24) / Math.log(1.25) - 1e-6)));
  const key = `${id}${piece}${col}${sk.a}${P}${k}`;
  let cv = IMG.get(key);
  if (cv) {
    if (IMG.size >= MAX) { IMG.delete(key); IMG.set(key, cv); } // la más usada, al final
    return cv;
  }
  const n = Math.ceil(P * BOX * 2);
  cv = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = cv.getContext('2d');
  g.setTransform(P, 0, 0, P, n / 2, n / 2);
  g.lineCap = g.lineJoin = 'round';
  (PIECE[piece] ?? PIECE.over)(g, SHIP[id] ?? SHIP.recon, col, sk, k, piece === 'over1' ? 1 : 0);
  if (IMG.size >= MAX) IMG.delete(IMG.keys().next().value);
  IMG.set(key, cv);
  return cv;
}

// ─── Trazos de apoyo ───
const X = (r, a) => Math.cos(a) * r;
const Y = (r, a) => Math.sin(a) * r;
const R1 = (i, s = 1) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
// f dibuja la pieza arriba (la nave en el centro, hacia fuera = −y)
const spin = (g, n, f, a0 = 0) => {
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate(a0 + (i / n) * TAU);
    f(i);
    g.restore();
  }
};
const arc = (q, r, a0, a1) => { q.moveTo(X(r, a0), Y(r, a0)); q.arc(0, 0, r, a0, a1); };
const up = -Math.PI / 2;
const arcs = (g, c, w, r, n, len, a0 = 0) => light(g, c, w, (q) => {
  for (let i = 0; i < n; i++) arc(q, r, up + a0 + ((i - len / 2) / n) * TAU, up + a0 + ((i + len / 2) / n) * TAU);
});
const hoop = (g, c, w, r) => light(g, c, w, (q) => arc(q, r, 0, TAU));
const wash = (g, c, r0, al) => { // cristal: lleno en el borde, limpio en el centro
  const q = g.createRadialGradient(0, 0, r0, 0, 0, 1);
  q.addColorStop(0, rgba(c, 0));
  q.addColorStop(1, rgba(c, al));
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.fillStyle = q;
  g.fill();
};
const fill = (g, P, c, a) => {
  poly(g, P);
  g.fillStyle = rgba(c, a);
  g.fill();
};
const line = (g, c, w, P, shut = true) => light(g, c, w, (q) => {
  for (let i = 0; i < P.length; i += 2) i ? q.lineTo(P[i], P[i + 1]) : q.moveTo(P[i], P[i + 1]);
  if (shut) q.closePath();
});
// pieza tallada: relleno, filo de luz
const gem = (g, P, body, a, c, w) => { fill(g, P, body, a); line(g, c, w, P); };
const spark = (g, x, y, r, c) => g.drawImage(glowDot(c), x - r, y - r, r * 2, r * 2);
const hex = (x, y, r, a = 0) => Array.from({ length: 12 }, (_, i) => (i % 2 ? y + Y(r, a + ((i >> 1) / 6) * TAU) : x + X(r, a + ((i >> 1) / 6) * TAU)));
const zig = (g, c, w, r, a0, a1, amp, s) => light(g, c, w, (q) => {
  for (let i = 0; i <= 9; i++) {
    const a = a0 + ((a1 - a0) * i) / 9;
    const d = r + (R1(i, s) - 0.5) * amp * (i % 9 ? 1 : 0);
    i ? q.lineTo(X(d, a), Y(d, a)) : q.moveTo(X(d, a), Y(d, a));
  }
});
const plume = (q, y0, y1, w) => {
  q.moveTo(0, y0);
  q.bezierCurveTo(-w, y0 + (y1 - y0) * 0.35, -w * 0.9, y1 + w, 0, y1);
  q.bezierCurveTo(w * 0.7, y1 + w * 1.4, w * 0.8, y0 + (y1 - y0) * 0.4, 0, y0);
};
const feather = (g, y0, y1, w, body, a, c, lw) => {
  g.beginPath();
  plume(g, y0, y1, w);
  g.fillStyle = rgba(body, a);
  g.fill();
  light(g, c, lw, (q) => { plume(q, y0, y1, w); q.moveTo(0, y0); q.lineTo(0, y1 + w); });
};
const DARK = '#04101c';

// ─── Las diez formas ───
// p: color de la mejora · s: colores de la nave · k: detalle · f: toma
//   unit  la pieza que la identifica, centrada en (0, 0) y de radio ~1 (insignia y destellos)
const SHIP = {
  // Recon · radar: paneles hexagonales y arcos de barrido
  recon: {
    shell(g, p, s, k) {
      wash(g, p, 0.55, 0.3);
      spin(g, 14 * k, () => gem(g, hex(0, -0.9, 0.155 / k, Math.PI / 6), p, 0.13, p, 0.011));
      arcs(g, s.a, 0.012, 0.72, 4 * k, 0.55);
      hoop(g, p, 0.017, 1.04);
    },
    run(g, p) {
      for (let i = 0; i < 9; i++) { g.globalAlpha = (i + 1) / 9; arcs(g, p, 0.026, 1.04, 1, 0.024, i * 0.13); }
      g.globalAlpha = 1;
      spark(g, 0.9, -0.52, 0.15, '#ffffff');
    },
    over(g, p, s, f) {
      hoop(g, p, 0.016, 0.82);
      spin(g, 8, (i) => { g.translate(0, -0.84); light(g, i % 2 ? s.a : p, 0.017, (q) => { for (const r of [0.06, 0.115, 0.17]) arc(q, r + f * 0.022, up - 0.7, up + 0.7); }); });
    },
    slow(g, p) { arcs(g, p, 0.016, 0.94, 12, 0.62); spin(g, 12, () => spark(g, 0, -0.8, 0.045, p), 0.13); },
    wide(g, p, s) { arcs(g, p, 0.018, 0.96, 6, 0.66); spin(g, 6, () => gem(g, hex(0, -0.96, 0.05), DARK, 0.7, s.b, 0.011), Math.PI / 6); },
    unit: (g, p) => gem(g, hex(0, 0, 0.92, Math.PI / 6), DARK, 0.86, p, 0.09),
  },
  // Nova · sol: corona de llamas
  nova: {
    shell(g, p, s, k) {
      wash(g, p, 0.6, 0.42);
      hoop(g, p, 0.024, 0.9);
      spin(g, 18 * k, (i) => {
        const h = (0.13 + (i % 3) * 0.035) / (k > 1 ? 1.3 : 1);
        g.beginPath();
        g.moveTo(-0.1 / k, -0.89);
        g.quadraticCurveTo(-0.02, -0.94, 0.07 / k, -0.89 - h);
        g.quadraticCurveTo(0.075 / k, -0.95, 0.1 / k, -0.89);
        g.fillStyle = rgba(i % 3 ? p : s.b, 0.42);
        g.fill();
        light(g, i % 3 ? p : s.a, 0.009, (q) => { q.moveTo(-0.1 / k, -0.89); q.quadraticCurveTo(-0.02, -0.94, 0.07 / k, -0.89 - h); q.quadraticCurveTo(0.075 / k, -0.95, 0.1 / k, -0.89); });
      });
    },
    run(g, p) { spin(g, 3, () => light(g, p, 0.018, (q) => { q.moveTo(-0.16, -0.89); q.bezierCurveTo(-0.13, -1.13, 0.13, -1.13, 0.16, -0.89); }), 0.2); arcs(g, '#ffffff', 0.012, 0.9, 3, 0.22, 0.7); },
    over(g, p, s, f) {
      hoop(g, p, 0.03, 0.76);
      spin(g, 16, (i) => { const L = 0.1 + R1(i, 3 + f) * 0.2; fill(g, [-0.036, -0.79, 0, -0.79 - L, 0.036, -0.79], i % 2 ? s.a : p, 0.85); spark(g, 0, -0.8 - L, 0.05, p); });
    },
    slow(g, p) { hoop(g, p, 0.012, 0.86); spin(g, 24, (i) => light(g, p, 0.012, (q) => { q.moveTo(0, -0.89); q.lineTo(0, i % 2 ? -0.94 : -1.02); })); },
    wide(g, p, s) { hoop(g, p, 0.012, 0.93); spin(g, 12, (i) => light(g, i % 2 ? p : s.b, 0.015, (q) => { q.moveTo(-0.14, -0.93); q.quadraticCurveTo(0, -1.07, 0.14, -0.93); })); },
    unit(g, p) { spin(g, 10, () => fill(g, [-0.2, -0.7, 0, -1.06, 0.2, -0.7], p, 0.95)); g.beginPath(); g.arc(0, 0, 0.76, 0, TAU); g.fillStyle = rgba('#3b1403', 0.95); g.fill(); hoop(g, p, 0.08, 0.74); },
  },
  // Phantom · esquirlas de obsidiana sueltas, solo se ve el filo
  phantom: {
    shell(g, p, s, k) {
      wash(g, p, 0.72, 0.16);
      spin(g, 11 * k, (i) => {
        const w = (0.17 + R1(i) * 0.08) / k;
        const h = 0.09 + R1(i, 4) * 0.07;
        const y = -0.93 - R1(i, 7) * 0.05;
        g.rotate((R1(i, 9) - 0.5) * 0.12);
        const P = [-w, y + h * 0.3, -w * 0.3, y - h * 0.8, w, y - h * 0.1, w * 0.35, y + h];
        fill(g, P, '#060912', 0.78);
        line(g, p, 0.01, P);
        light(g, s.a, 0.006, (q) => { q.moveTo(-w * 0.3, y - h * 0.8); q.lineTo(w * 0.35, y + h); });
      });
    },
    run(g, p) { spin(g, 5, () => light(g, p, 0.012, (q) => { q.moveTo(-0.24, -0.98); q.lineTo(0.24, -1.04); q.moveTo(-0.08, -0.92); q.lineTo(0.18, -0.95); })); },
    over(g, p, s, f) { spin(g, 9, (i) => { const L = 0.2 + R1(i, f + 1) * 0.14; gem(g, [0, -0.76, 0.06, -0.85, 0, -0.76 - L, -0.025, -0.85], '#0b0a04', 0.8, i % 3 ? p : s.a, 0.011); }); arcs(g, p, 0.011, 0.76, 9, 0.5, 0.35); },
    slow(g, p) { spin(g, 8, (i) => line(g, p, 0.012, [-0.22, -0.93 + (i % 2) * 0.05, 0, -0.98 + (i % 2) * 0.05, 0.22, -0.93 + (i % 2) * 0.05], false)); },
    wide(g, p, s) { spin(g, 7, (i) => line(g, i % 2 ? s.b : p, 0.013, [-0.3, -0.89, -0.05, -1.0, 0.02, -0.95, 0.3, -0.92], false)); },
    unit: (g, p) => gem(g, [-0.62, -0.82, 0.34, -1, 0.98, -0.16, 0.6, 0.86, -0.42, 0.98, -1, 0.14], '#07070d', 0.93, p, 0.085),
  },
  // Aurora · cristal tallado: facetas que se cruzan
  aurora: {
    shell(g, p, s, k) {
      wash(g, p, 0.5, 0.26);
      const n = 12 * k;
      const v = (i, r) => [X(r, (i / n) * TAU), Y(r, (i / n) * TAU)];
      for (let i = 0; i < n; i++) fill(g, [...v(i, 1.03), ...v(i + 1, 1.03), ...v(i + 0.5, k > 1 ? 0.85 : 0.76)], i % 2 ? p : s.b, i % 3 ? 0.16 : 0.3);
      light(g, p, 0.009, (q) => { for (let i = 0; i < n; i++) { q.moveTo(...v(i, 1.03)); q.lineTo(...v(i + 0.5, k > 1 ? 0.85 : 0.76)); q.lineTo(...v(i + 1, 1.03)); } });
      light(g, p, 0.017, (q) => { for (let i = 0; i <= n; i++) i ? q.lineTo(...v(i, 1.03)) : q.moveTo(...v(0, 1.03)); });
    },
    run(g, p, s) { spin(g, 6, (i) => { gem(g, [0, -1.1, 0.045, -1.02, 0, -0.93, -0.045, -1.02], i % 2 ? s.a : '#ffffff', 0.5, p, 0.009); }); },
    over(g, p, s, f) { spin(g, 6, (i) => { const L = 0.27 + (i % 2 === f ? 0.05 : 0); gem(g, [0, -0.76, 0.055, -0.86, 0, -0.76 - L, -0.055, -0.86], p, 0.35, i % 2 ? s.b : p, 0.011); light(g, p, 0.007, (q) => { q.moveTo(0, -0.76); q.lineTo(0, -0.76 - L); }); }); light(g, p, 0.013, (q) => { for (let i = 0; i <= 6; i++) { const a = up + (i / 6) * TAU; i ? q.lineTo(X(0.76, a), Y(0.76, a)) : q.moveTo(X(0.76, a), Y(0.76, a)); } }); },
    slow(g, p) { for (const a of [0, Math.PI / 6]) light(g, p, 0.012, (q) => { for (let i = 0; i <= 6; i++) { const b = a + (i / 6) * TAU; i ? q.lineTo(X(1, b), Y(1, b)) : q.moveTo(X(1, b), Y(1, b)); } }); },
    wide(g, p, s) { light(g, p, 0.013, (q) => { for (let i = 0; i <= 18; i++) { const r = i % 3 ? 0.93 : 1.02; const a = (i / 18) * TAU; i ? q.lineTo(X(r, a), Y(r, a)) : q.moveTo(X(r, a), Y(r, a)); } }); spin(g, 6, () => gem(g, [0, -1.09, 0.035, -1.02, 0, -0.95, -0.035, -1.02], s.b, 0.5, p, 0.008), Math.PI / 2); },
    unit(g, p) { const P = [-0.5, -0.86, 0.5, -0.86, 1, -0.2, 0, 1.06, -1, -0.2]; gem(g, P, '#231403', 0.9, p, 0.08); light(g, p, 0.03, (q) => { q.moveTo(-1, -0.2); q.lineTo(1, -0.2); q.moveTo(-0.5, -0.86); q.lineTo(-0.42, -0.2); q.moveTo(0.5, -0.86); q.lineTo(0.42, -0.2); }); },
  },
  // Chrono · engranaje y marcas de hora
  chrono: {
    shell(g, p, s, k) {
      wash(g, p, 0.6, 0.28);
      const n = 20 * k;
      const tooth = (q) => { for (let i = 0; i < n; i++) for (const [d, r] of [[0, 0.95], [0.22, 1.05], [0.5, 1.05], [0.72, 0.95]]) { const a = ((i + d) / n) * TAU; i || d ? q.lineTo(X(r, a), Y(r, a)) : q.moveTo(X(r, a), Y(r, a)); } q.closePath(); };
      g.beginPath();
      tooth(g);
      g.arc(0, 0, 0.86, 0, TAU, true);
      g.fillStyle = rgba(p, 0.2);
      g.fill();
      light(g, p, 0.011, tooth);
      hoop(g, p, 0.01, 0.86);
      spin(g, 12, (i) => light(g, i % 3 ? p : s.a, i % 3 ? 0.009 : 0.016, (q) => { q.moveTo(0, -0.84); q.lineTo(0, i % 3 ? -0.79 : k > 1 ? -0.82 : -0.72); }));
    },
    run(g, p) { arcs(g, '#ffffff', 0.02, 0.905, 1, 0.16); arcs(g, p, 0.026, 0.905, 1, 0.07, Math.PI * 0.8); spark(g, X(0.905, up + 0.5), Y(0.905, up + 0.5), 0.13, p); },
    over(g, p, s, f) { hoop(g, p, 0.012, 0.8); spin(g, 24, (i) => light(g, i % 6 ? p : s.a, i % 6 ? 0.012 : 0.024, (q) => { q.moveTo(0, -0.8); q.lineTo(0, i % 6 ? (i + f) % 2 ? -0.88 : -0.93 : -1.02); })); },
    slow(g, p, s) { hoop(g, p, 0.012, 1); hoop(g, p, 0.008, 0.88); spin(g, 60, (i) => i % 5 && fill(g, [-0.006, -0.98, 0.006, -0.98, 0.006, -0.94, -0.006, -0.94], p, 0.8)); spin(g, 12, () => fill(g, [-0.014, -0.98, 0.014, -0.98, 0.014, -0.9, -0.014, -0.9], s.a, 0.95)); },
    wide(g, p, s) { hoop(g, p, 0.011, 0.95); spin(g, 24, (i) => light(g, i % 6 ? p : s.b, i % 6 ? 0.01 : 0.022, (q) => { q.moveTo(0, -0.95); q.lineTo(0, i % 6 ? -1 : -1.05); })); },
    unit(g, p) { spin(g, 10, () => fill(g, [-0.17, -0.8, -0.13, -1.05, 0.13, -1.05, 0.17, -0.8], p, 0.95)); g.beginPath(); g.arc(0, 0, 0.84, 0, TAU); g.fillStyle = rgba('#1c1002', 0.95); g.fill(); hoop(g, p, 0.07, 0.82); },
  },
  // Matriarch · panal
  warden: {
    shell(g, p, s, k) {
      wash(g, p, 0.62, 0.2);
      const h = 0.125 / (k > 1 ? 1.5 : 1);
      for (let q = -12; q <= 12; q++) for (let r = -12; r <= 12; r++) {
        const x = h * Math.sqrt(3) * (q + r / 2);
        const y = h * 1.5 * r;
        const d = Math.hypot(x, y);
        if (d > 0.99 || d < (k > 1 ? 0.84 : 0.7)) continue;
        const v = R1(q * 7 + r * 13);
        gem(g, hex(x, y, h * 0.86, Math.PI / 6), v > 0.75 ? s.a : p, 0.08 + v * 0.22, v > 0.75 ? s.a : p, 0.008);
      }
    },
    run(g, p) { spin(g, 6, () => { fill(g, [0, -1.12, 0.07, -0.99, 0, -1.02, -0.07, -0.99], '#ffffff', 0.9); spark(g, 0, -0.99, 0.09, p); }); },
    over(g, p, s, f) { spin(g, 10, (i) => { gem(g, hex(0, -0.86, 0.1), (i + f) % 2 ? p : DARK, 0.6, p, 0.012); if ((i + f) % 2) fill(g, [-0.02, -0.98, 0, -1.09, 0.02, -0.98], s.a, 0.95); }); },
    slow(g, p) { spin(g, 16, (i) => gem(g, hex(0, -0.95, i % 4 ? 0.045 : 0.075), p, i % 4 ? 0.1 : 0.4, p, 0.009)); },
    wide(g, p, s) { spin(g, 12, (i) => light(g, i % 3 ? p : s.b, 0.013, (q) => { const b = (TAU / 24) * 0.96; q.moveTo(-0.98 * Math.sin(b), -0.98 * Math.cos(b)); q.lineTo(-0.1, -0.9); q.lineTo(0.1, -0.9); q.lineTo(0.98 * Math.sin(b), -0.98 * Math.cos(b)); })); },
    unit(g, p) { for (const a of [0, 1, 2, 3, 4, 5]) gem(g, hex(X(0.68, (a / 6) * TAU), Y(0.68, (a / 6) * TAU), 0.36, Math.PI / 6), '#1f1202', 0.95, p, 0.05); g.beginPath(); g.arc(0, 0, 0.62, 0, TAU); g.fillStyle = rgba('#1f1202', 0.9); g.fill(); },
  },
  // Tempest · jaula de corriente
  volt: {
    shell(g, p, s, k) {
      wash(g, p, 0.55, 0.24);
      if (k < 2) for (let i = 0; i < 4; i++) { g.save(); g.rotate((i / 4) * Math.PI); light(g, p, 0.007, (q) => { q.moveTo(1, 0); q.ellipse(0, 0, 1, 0.68, 0, 0, TAU); }); g.restore(); }
      hoop(g, p, 0.018, 1);
      zig(g, s.a, 0.011, 0.95, 0, Math.PI, 0.09, 3);
      zig(g, p, 0.011, 0.95, Math.PI, TAU, 0.09, 5);
      spin(g, 8 * k, () => { gem(g, [-0.05 / k, -0.96, 0.05 / k, -0.96, 0.03 / k, -1.07, -0.03 / k, -1.07], DARK, 0.85, p, 0.01); spark(g, 0, -1.07, 0.07 / k, '#ffffff'); });
    },
    run(g, p) { for (let i = 0; i < 3; i++) zig(g, i ? p : '#ffffff', 0.015, 1.01, i * 2.1, i * 2.1 + 0.95, 0.15, i + 11); },
    over(g, p, s, f) { for (let i = 0; i < 5; i++) zig(g, i % 2 ? s.a : p, 0.016, 0.86, (i / 5) * TAU + f * 0.5, (i / 5) * TAU + f * 0.5 + 1, 0.26, i + 20 + f * 9); hoop(g, p, 0.01, 0.75); },
    slow(g, p) { light(g, p, 0.013, (q) => { for (let i = 0; i <= 144; i++) { const a = (i / 144) * TAU; const r = 0.95 + Math.sin(i / 144 * TAU * 12) * 0.045; i ? q.lineTo(X(r, a), Y(r, a)) : q.moveTo(X(r, a), Y(r, a)); } }); },
    wide(g, p, s) { for (let i = 0; i < 4; i++) zig(g, i % 2 ? s.b : p, 0.013, 0.97, (i / 4) * TAU, (i / 4) * TAU + 1.4, 0.075, i + 31); },
    unit(g, p) { gem(g, [-0.98, -0.42, -0.4, -0.98, 0.5, -0.98, 0.98, -0.42, 0.98, 0.42, 0.4, 0.98, -0.5, 0.98, -0.98, 0.42], '#1b1002', 0.92, p, 0.08); for (const m of [-1, 1]) fill(g, [m * 1.0, -0.5, m * 0.76, 0.06, m * 0.94, 0.06, m * 0.82, 0.56, m * 1.12, -0.12, m * 0.94, -0.12], p, 1); },
  },
  // Quantum · anillos de fotones inclinados
  quantum: {
    shell(g, p, s, k) {
      wash(g, p, 0.76, 0.5);
      for (let i = 0; i < 3 * k; i++) { g.save(); g.rotate((i / (3 * k)) * Math.PI); light(g, i % 2 ? s.a : p, 0.009, (q) => { q.moveTo(1.06, 0); q.ellipse(0, 0, 1.06, k > 1 ? 0.95 : 0.84, 0, 0, TAU); }); g.restore(); }
      for (let i = 0; i < 24; i++) arcs(g, p, 0.012 + 0.02 * (0.5 + 0.5 * Math.cos((i / 24) * TAU)), 0.97, 1, 1 / 24, (i / 24) * TAU);
    },
    run(g, p) { for (const a of [0, Math.PI]) { arcs(g, '#ffffff', 0.011, 1.02, 1, 0.14, a); arcs(g, p, 0.022, 0.92, 1, 0.09, a + 0.5); } },
    over(g, p, s, f) { for (let i = 0; i < 4; i++) light(g, i % 2 ? s.a : p, 0.016, (q) => { for (let j = 0; j <= 20; j++) { const u = j / 20; const a = (i / 4) * TAU + f * 0.4 + u * 1.9; const r = 0.72 + u * 0.33; j ? q.lineTo(X(r, a), Y(r, a)) : q.moveTo(X(r, a), Y(r, a)); } }); },
    slow(g, p, s) { for (let i = 0; i < 4; i++) { g.globalAlpha = 1 - i * 0.2; arcs(g, i % 2 ? s.a : p, 0.011, 1 - i * 0.06, 2, 0.72 - i * 0.08, i * 0.4); } g.globalAlpha = 1; },
    wide(g, p, s) { for (let i = 0; i < 3; i++) arcs(g, i ? s.b : p, 0.012, 0.9 + i * 0.06, 3, 0.7, i * 0.6); },
    unit(g, p) { g.beginPath(); g.arc(0, 0, 0.8, 0, TAU); g.fillStyle = 'rgba(3,2,8,.97)'; g.fill(); hoop(g, p, 0.07, 0.8); g.save(); g.rotate(-0.45); light(g, p, 0.035, (q) => { q.moveTo(1.12, 0); q.ellipse(0, 0, 1.12, 0.94, 0, 0, TAU); }); g.restore(); },
  },
  // Titan · planchas remachadas
  titan: {
    shell(g, p, s, k) {
      wash(g, p, 0.7, 0.2);
      const n = 6 * k;
      const h = Math.PI / n - 0.035;
      spin(g, n, () => {
        const y = k > 1 ? 0.86 : 0.8;
        const plate = (q) => { q.arc(0, 0, 1.05, up - h, up + h); q.arc(0, 0, y, up + h - 0.05, up - h + 0.05, true); q.closePath(); };
        const m = g.createLinearGradient(0, -1.05, 0, -y);
        m.addColorStop(0, rgba(mix(p, s.a, 0.35), 0.75));
        m.addColorStop(0.5, rgba(mix(p, DARK, 0.45), 0.55));
        m.addColorStop(1, rgba(DARK, 0.6));
        g.beginPath();
        plate(g);
        g.fillStyle = m;
        g.fill();
        light(g, p, 0.012, (q) => { q.moveTo(X(1.05, up - h), Y(1.05, up - h)); plate(q); });
        light(g, s.a, 0.008, (q) => arc(q, (1.05 + y) / 2, up - h * 0.55, up + h * 0.55));
        for (const a of [-h * 0.78, h * 0.78]) { g.beginPath(); g.arc(X(0.95, up + a), Y(0.95, up + a), 0.02 / Math.sqrt(k), 0, TAU); g.fillStyle = mix(s.a, '#ffffff', 0.5); g.fill(); }
      });
    },
    run(g, p) { spin(g, 4, () => line(g, p, 0.018, [-0.16, -1.02, -0.13, -1.09, 0.13, -1.09, 0.16, -1.02], false), 0.3); },
    over(g, p, s, f) { spin(g, 8, (i) => { const y = -0.76 - ((i + f) % 2) * 0.04; gem(g, [-0.09, y, -0.09, y - 0.12, 0, y - 0.21, 0.09, y - 0.12, 0.09, y], mix(p, DARK, 0.5), 0.75, i % 2 ? s.a : p, 0.013); }); },
    slow(g, p, s) { spin(g, 8, () => { gem(g, [-0.3, -0.9, -0.28, -0.99, 0.28, -0.99, 0.3, -0.9], p, 0.16, p, 0.011); fill(g, [-0.05, -0.93, 0.05, -0.93, 0.05, -0.96, -0.05, -0.96], s.a, 0.9); }); },
    wide(g, p, s) { spin(g, 8, (i) => line(g, i % 2 ? p : s.b, 0.016, [-0.27, -0.9, -0.24, -0.98, 0.24, -0.98, 0.27, -0.9], false)); },
    unit(g, p, s) { const P = [-0.8, -0.92, 0.8, -0.92, 0.96, -0.62, 0.86, 0.42, 0, 1.06, -0.86, 0.42, -0.96, -0.62]; gem(g, P, '#231503', 0.95, p, 0.085); for (const x of [-0.72, 0.72]) spark(g, x, -0.66, 0.16, s.a); },
  },
  // Seraph · corona de plumas
  seraph: {
    shell(g, p, s, k) {
      wash(g, p, 0.62, 0.3);
      const n = 18 * k;
      spin(g, n, (i) => { g.rotate(0.1); feather(g, k > 1 ? -0.84 : -0.72, -1.09, 0.1 / k, i % 3 ? p : s.a, 0.3, i % 3 ? p : s.a, 0.007); });
      hoop(g, p, 0.012, k > 1 ? 0.84 : 0.74);
    },
    run(g, p) { spin(g, 7, () => { light(g, '#ffffff', 0.009, (q) => { q.moveTo(0, -1.12); q.lineTo(0, -0.94); q.moveTo(-0.055, -1.03); q.lineTo(0.055, -1.03); }); spark(g, 0, -1.03, 0.1, p); }); },
    over(g, p, s, f) { spin(g, 12, (i) => { g.rotate(((i + f) % 2) * 0.09); feather(g, -0.74, (i + f) % 2 ? -1.04 : -0.95, 0.055, p, 0.5, i % 3 ? p : s.a, 0.01); }); hoop(g, p, 0.012, 0.73); },
    slow(g, p) { hoop(g, p, 0.009, 0.9); spin(g, 14, () => { g.rotate(0.12); feather(g, -0.9, -1.04, 0.04, p, 0.35, p, 0.008); }); },
    wide(g, p, s) { spin(g, 16, (i) => light(g, i % 4 ? p : s.b, 0.012, (q) => { q.moveTo(-0.18, -0.92); q.quadraticCurveTo(0.02, -1.05, 0.2, -0.95); })); },
    unit(g, p) { for (const m of [-1, 1]) for (const a of [0.55, 0.95, 1.35]) { g.save(); g.rotate(m * a); feather(g, -0.4, -1.12, 0.17, p, 0.75, p, 0.03); g.restore(); } g.beginPath(); g.arc(0, 0.08, 0.7, 0, TAU); g.fillStyle = 'rgba(32,20,2,.95)'; g.fill(); light(g, p, 0.07, (q) => { q.moveTo(0.7, 0.08); q.arc(0, 0.08, 0.7, 0, TAU); }); },
  },
};

// ─── Las piezas ───
// reloj de arena (la señal común del tiempo lento)
function hourglass(g, p, y, r) {
  g.save();
  g.translate(0, y);
  g.scale(r, r);
  fill(g, [-0.9, -1.25, 0.9, -1.25, 0.9, 1.25, -0.9, 1.25], '#12061f', 0.85);
  line(g, p, 0.13, [-0.62, -1, 0.62, -1, 0.1, 0, 0.62, 1, -0.62, 1, -0.1, 0]);
  fill(g, [-0.36, -0.55, 0.36, -0.55, 0, -0.08], p, 0.95);
  fill(g, [-0.5, 0.92, 0.5, 0.92, 0, 0.4], p, 0.95);
  g.restore();
}
const PIECE = {
  shell(g, S, p, s, k) {
    if (k > 1) { // cúpula del planeta: que la Tierra se vea limpia
      g.beginPath();
      g.arc(0, 0, BOX, 0, TAU);
      g.arc(0, 0, 0.83, 0, TAU, true);
      g.clip();
    }
    S.shell(g, p, s, k);
  },
  run: (g, S, p, s) => S.run(g, p, s),
  over: (g, S, p, s, k, f) => S.over(g, p, s, f),
  slow(g, S, p, s) {
    S.slow(g, p, s);
    spin(g, 2, () => hourglass(g, p, -0.95, 0.1));
  },
  wide: (g, S, p, s) => S.wide(g, p, s),
  coin(g, S, p, s) {
    spark(g, 0, 0, 1.15, p);
    g.save();
    g.scale(0.92, 0.92);
    S.unit(g, p, s);
    g.restore();
    g.save();
    g.scale(0.05, 0.05); // las fuentes no admiten tamaños por debajo de 1 px
    g.font = '800 17px "Space Grotesk", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3.4;
    g.strokeStyle = 'rgba(20,8,0,.95)';
    g.strokeText('×2', 0, 0.8);
    g.fillStyle = '#fff3c4';
    g.fillText('×2', 0, 0.8);
    g.restore();
  },
  // destellos sueltos: su pieza en pequeño, a distintas distancias
  glint(g, S, p, s) {
    spin(g, 7, (i) => {
      const y = -0.55 - R1(i, 5) * 0.45;
      spark(g, 0, y, 0.09, p);
      g.translate(0, y);
      g.scale(0.045 + R1(i, 2) * 0.02, 0.045 + R1(i, 2) * 0.02);
      S.unit(g, i % 2 ? p : '#fde68a', s);
    });
  },
  // motas que caen hacia la toma (campo amplio)
  motes(g, S, p) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + R1(i) * 0.5;
      const r = 0.72 + R1(i, 3) * 0.26;
      light(g, p, 0.007, (q) => { q.moveTo(X(r, a), Y(r, a)); q.lineTo(X(r + 0.07, a - 0.05), Y(r + 0.07, a - 0.05)); });
      spark(g, X(r, a), Y(r, a), 0.05, p);
    }
  },
};
export const PIECES = { shield: ['shell', 'run'], overcharge: ['over', 'over1'], slow: ['slow'], double: ['coin', 'glint'], field: ['wide', 'motes'], planet: ['shell', 'run'] };
