// CASCO PESADO · restos de las grandes naves de 2189 que la Costura arrancó de su época
//
// Ocho pedazos demasiado grandes para el campo. Se leen como algo ENORME por la escala de lo que
// llevan: paneles, registros, hileras de ventanas diminutas y, donde se rompieron, las cubiertas
// interiores a la vista. El violeta de su familia es el de su blindaje y su contraluz; la luz es de
// art/relief.js y lo que aún funciona a bordo, su tira viva (HULK_LIFE, art/live.js).
//   0 proa de crucero · 1 bloque de motores · 2 bodega abierta · 3 puente de mando
//   4 anillo con jardín · 5 torreta de riel · 6 vela de sensores · 7 coraza perforada
// Coordenadas en radios: la pieza cabe en r = 1. Se parten por art/hulkfrag.js.
import { TAU, circle, line, halo } from './kit.js';
import { sin, fr, hash, glow, disc, wire, vent } from './lifekit.js';
import { relief, P, E, B, holed, ring, tear } from './relief.js';

const PLATE = '#746d94'; // coraza
const PALE = '#9a94b8';
const DEEP = '#47415f'; // capa de debajo
const DARK = '#2c2939';
const STEEL = '#8d8c98';
const GUN = '#5b5a66';
const WARM = 'rgb(255,214,140)';
const COLD = 'rgb(140,215,255)';

const art = (id, seed, paint, burn) => {
  const f = relief(`hulk${id}`, seed, paint, { rim: [168, 138, 255], burn, px: 1.55, edge: 1.15 });
  const draw = (g) => {
    halo(g, '#a78bfa', 0.2, 1.5);
    f(g);
  };
  draw.warm = f.warm;
  return draw;
};

// ─── Posiciones que comparten el dibujo y su vida ───
// Hileras de ventanas: [x, y, cuántas, dx, dy]
const ROWS0 = [[-0.6, -0.17, 15, 0.052, -0.0125], [-0.5, -0.075, 13, 0.052, -0.0095], [-0.56, 0.19, 14, 0.052, 0.0125]];
const BELLS = [[-0.52, 0.52, 0.31], [0.08, 0.6, 0.37], [0.64, 0.48, 0.27]];
const CY = 0.88; // centro del anillo
const HEXES = [[-0.56, -0.42], [-0.02, -0.62], [0.52, -0.4], [-0.56, 0.2], [-0.02, -0.01], [0.52, 0.22], [-0.02, 0.6]];
const WOUND = [-0.12, -0.34, 0.44, -0.36, 0.52, 0.24, -0.02, 0.34];

const ports = (a, [x, y, n, dx, dy], lit, c = WARM) => {
  for (let i = 0; i < n; i++) {
    const p = B(x + i * dx, y + i * dy, 0.026, 0.016, 0.003);
    a.dye(p, '#07060c', 0.9);
    if (hash(i, n + x) < lit) a.lamp(p, c, 0.45 + 0.5 * hash(i, 3));
  }
};
const shift = (p, x, y) => p.map((v, i) => v + (i % 2 ? y : x));

export const HULKS = [
  // 0 · Proa de crucero: dos cascos superpuestos, arrancada por detrás
  art(0, 211, (a) => {
    const { R } = a;
    const rear = tear(R, 0.62, -0.68, 0.7, 0.62, 0.2);
    a.decks(P(0, -0.6, 0.78, -0.7, ...tear(R, 0.78, -0.7, 0.86, 0.6, 0.16), 0, 0.56), { n: 11, m: 9, lit: 0.34 });
    const low = [-1, 0.03, -0.72, -0.2, -0.3, -0.46, 0.2, -0.62, 0.62, -0.68, ...rear, 0.2, 0.56, -0.3, 0.42, -0.74, 0.22];
    a.add(P(...low), { h: 0.44, c: DEEP, b: 0.035, m: 0.55, s: 0.45, sh: 2 });
    a.plating(P(...low), 0.12, { n: 26 });
    const top = [-0.95, 0.01, -0.68, -0.14, -0.26, -0.36, 0.2, -0.5, ...tear(R, 0.2, -0.5, 0.42, -0.06, 0.14), ...tear(R, 0.42, -0.06, 0.24, 0.42, 0.14), -0.28, 0.3, -0.7, 0.14];
    a.add(P(...top), { h: 0.72, c: PLATE, b: 0.035, m: 0.55, s: 0.5, sh: 2 });
    a.plating(P(...top), 0.1, { n: 22 });
    a.clip(P(...top), () => {
      a.add(P(-0.96, 0.01, -0.5, -0.045, 0.5, -0.07, 0.5, 0.05, -0.5, 0.045), { h: 0.86, c: PALE, b: 0.025, m: 0.55, s: 0.5 }); // quilla
      for (let x = -0.4; x < 0.4; x += 0.11) a.add(B(x, -0.03, 0.06, 0.05, 0.008), { h: 0.94, c: GUN, b: 0.01 });
      a.text('HVD 204', -0.12, 0.24, 0.1, '#d9d4ea', 0.6, 0.1);
      a.dye(P(-0.2, -0.4, -0.12, -0.42, -0.08, -0.1, -0.16, -0.1), '#b48a34', 0.6);
    });
    a.add(P(-0.3, -0.36, -0.06, -0.43, 0, -0.62, -0.1, -0.66, -0.2, -0.58), { h: 0.8, c: STEEL, b: 0.02, s: 0.5, sh: 2 }); // torre
    a.lamp(B(-0.17, -0.55, 0.1, 0.014, 0), COLD, 0.9);
    a.tube([-0.1, -0.64, -0.12, -0.9], 0.02, { c: STEEL });
    a.tube([-0.17, -0.8, -0.06, -0.8], 0.012, { c: STEEL });
    for (const r of ROWS0) ports(a, r, 0.62);
    for (const y of [-0.075, 0.095]) a.pit(E(-0.78, y, 0.028, 0.018)); // tubos
    a.add(P(-1, 0.03, -0.86, -0.06, -0.8, 0.02, -0.86, 0.1), { h: 0.8, c: DARK, b: 0.015, m: 0.4, s: 0.8 });
    for (let i = 0; i < 7; i++) a.tube([0.5 + R() * 0.2, -0.5 + i * 0.16, 0.86 + R() * 0.12, -0.52 + i * 0.17 + R() * 0.06], 0.022, { c: GUN, h: 0.5 }); // vigas arrancadas
    a.wound(-0.42, 0.22, 0.13, 0.07, 0.25, { hot: '255,140,60' });
    a.shot(-0.2, -0.24, 0.026, PALE);
  }, [[0.5, 0, 0.6]]),

  // 1 · Bloque de motores: tres toberas de fusión, una reventada
  art(1, 223, (a) => {
    const { R } = a;
    const block = [-0.84, -0.3, -0.62, -0.7, -0.2, -0.62, ...tear(R, -0.2, -0.62, 0.52, -0.62, 0.18), 0.86, -0.44, 0.9, 0.14, -0.88, 0.2];
    a.decks(P(-0.3, -0.7, 0.1, -0.92, 0.42, -0.82, 0.6, -0.4, -0.2, -0.3), { n: 9, m: 8, lit: 0.2 });
    a.add(P(...block), { h: 0.42, c: DEEP, b: 0.03, m: 0.55, s: 0.4 });
    a.plating(P(...block), 0.11, { n: 24 });
    for (const [x, , r] of BELLS) { // cámaras con sus serpentines
      a.lathe(x, -0.4, 0.06, (t) => r * (0.62 + 0.08 * Math.sin(t * 9)), { c: PLATE, m: 0.55, s: 0.5, h: 0.84, lo: 0.3 });
      for (let k = -0.36; k < 0.04; k += 0.065) a.cut([x - r * 0.7, k, x + r * 0.7, k], 0.014, 0.4, 0.45);
      a.lathe(x, -0.46, -0.38, r * 0.74, { c: STEEL, s: 0.55, h: 0.88 });
      for (let i = -3; i < 4; i++) a.rivet(x + Math.sin(i * 0.42) * r * 0.68, -0.42, 0.012);
      a.dye(B(x - r * 0.4, -0.2, r * 0.8, 0.05, 0), '#b48a34', 0.55);
    }
    for (const [x0, x1, y] of [[-0.44, 0, -0.52], [0.16, 0.56, -0.5], [-0.7, -0.3, 0.12], [0.24, 0.5, 0.1]]) a.tube((g) => { g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(x0 + 0.1, y - 0.12, x1 - 0.1, y - 0.12, x1, y); }, 0.045, { c: '#8a7a62', s: 0.6 });
    for (const [i, [x, y, r]] of BELLS.entries()) {
      const body = a.lathe(x, 0.04, y, (t) => r * (0.4 + 0.6 * Math.sin((t * Math.PI) / 2) ** 1.2), { c: GUN, m: 0.75, s: 0.5, h: 0.92, lo: 0.14, sh: 2 });
      a.clip(body, () => {
        a.tint(x, 0.04, x, y, [[0, 'rgba(0,0,0,0)'], [0.45, 'rgba(140,96,60,.35)'], [0.7, 'rgba(90,60,130,.45)'], [1, 'rgba(50,50,90,.4)']]);
        for (let k = 0.12; k < y; k += 0.085) a.cut([x - r, k, x + r, k], 0.01, 0.3, 0.4);
      });
      a.add(E(x, y, r, r * 0.34), { h: 0.78, c: STEEL, b: 0.018, s: 0.6 });
      a.add(E(x, y, r * 0.92, r * 0.29), { h: 0.12, c: '#17131f', b: 0.03, m: 0.3, s: 0.2, sh: 0 });
      for (let k = 0; k < 14; k++) a.cut([x, y, x + Math.cos((k / 14) * TAU) * r * 0.9, y + Math.sin((k / 14) * TAU) * r * 0.28], 0.008, 0.2, 0.4);
      if (i === 2) { // faldón abierto
        a.pit(P(x + r * 0.2, y - r * 1.3, ...tear(R, x + r * 0.2, y - r * 1.3, x + r * 1.05, y - r * 0.5, 0.08, 4), x + r * 1.1, y + r * 0.4, ...tear(R, x + r * 1.1, y + r * 0.4, x + r * 0.2, y - r * 1.3, 0.09, 4)));
        a.add(P(x + r * 0.9, y - r * 0.7, x + r * 1.35, y - r * 0.4, x + r * 1.2, y + r * 0.4, x + r * 0.95, y), { h: 0.6, c: GUN, b: 0.02 });
      }
    }
    for (const x of [-0.8, 0.8]) a.bolt(x, -0.14, 0.03);
    a.wound(-0.6, -0.5, 0.17, 0.12, -0.3, { hot: '255,140,60' });
    a.bite(-0.82, 0.5, 0.16, 0.18, 0, { bars: 0 });
    a.crack(-0.68, 0.36, -1.0, 5, 0.07);
    a.bite(0.92, -0.36, 0.14, 0.18, 0);
  }, [[0.75, 0.35, 0.5], [0.2, -0.7, 0.4]]),

  // 2 · Bodega: módulo de carga reventado, con los contenedores sellados aún dentro
  art(2, 227, (a) => {
    const { R } = a;
    a.add(P(-0.92, -0.62, 0.84, -0.72, ...tear(R, 0.84, -0.72, 0.92, 0.56, 0.1), -0.8, 0.72), { h: 0.3, c: DEEP, b: 0.03, m: 0.5, s: 0.35 });
    const bay = P(-0.3, -0.55, 0.78, -0.6, 0.86, 0.46, -0.2, 0.52);
    a.decks(bay, { n: 5, m: 7, lit: 0.12, r: -0.05 });
    a.clip(bay, () => a.at(0, 0, -0.05, () => {
      for (const [x, y, w, h, c] of [[0.05, -0.12, 0.34, 0.24, '#6b6457'], [0.42, -0.1, 0.36, 0.22, '#4f5a66'], [0.02, 0.18, 0.4, 0.24, '#5a4a58'], [0.46, 0.18, 0.34, 0.24, '#6b6457'], [0.16, -0.5, 0.36, 0.26, '#4f5a66'], [0.56, -0.46, 0.26, 0.24, '#7a5a3a']]) {
        a.add(B(x, y, w, h, 0.015), { h: 0.56, c, b: 0.02, m: 0.4, s: 0.4, sh: 2 });
        for (let u = x + 0.03; u < x + w - 0.02; u += 0.034) a.cut([u, y + 0.02, u, y + h - 0.02], 0.012, 0.35, 0.35);
        a.add(B(x + w * 0.42, y, 0.05, h, 0), { h: 0.62, c: GUN, b: 0.008 });
        a.lamp(B(x + w * 0.44, y + 0.03, 0.022, 0.012, 0), hash(x, y) > 0.4 ? 'rgb(120,220,160)' : 'rgb(255,120,90)', 0.9);
        a.text(String(Math.round(1000 + R() * 8999)), x + 0.03, y + h * 0.6, 0.07, '#d6d2c4', 0.55);
      }
    }));
    const front = [-0.96, -0.66, -0.02, -0.72, ...tear(R, -0.02, -0.72, -0.06, 0.1, 0.17), ...tear(R, -0.06, 0.1, 0.3, 0.54, 0.13), 0.92, 0.46, 0.93, 0.62, -0.82, 0.78];
    const F = P(...front);
    a.add(F, { h: 0.7, c: PLATE, b: 0.03, m: 0.5, s: 0.45, sh: 3 });
    a.plating(F, 0.17, { n: 10 });
    a.clip(F, () => {
      for (let x = -0.9; x < 0; x += 0.075) { a.add(B(x, -0.46, 0.036, 0.86, 0.01), { h: 0.8, c: PLATE, b: 0.012, m: 0.5, sh: 0.6 }); } // nervaduras
      a.add(B(-0.82, -0.32, 0.5, 0.4, 0.02), { h: 0.86, c: PALE, b: 0.02, m: 0.45, s: 0.45 });
      a.cut([-0.57, -0.32, -0.57, 0.08], 0.014);
      a.text('BAY 12', -0.78, -0.08, 0.15, '#25222f', 0.75);
      a.text('CARGO / HELION-VEIL', -0.78, 0.02, 0.042, '#25222f', 0.7);
      a.dye(P(-1, 0.56, 1, 0.47, 1, 0.54, -1, 0.64), '#b48a34', 0.75);
      for (let i = 0; i < 22; i++) a.dye(P(-0.98 + i * 0.1, 0.66, -0.93 + i * 0.1, 0.44, -0.89 + i * 0.1, 0.44, -0.94 + i * 0.1, 0.66), '#17151e', 0.7);
    });
    for (const x of [-0.72, 0.34]) { a.add(B(x, -0.84, 0.3, 0.16, 0.02), { h: 0.6, c: GUN, b: 0.025 }); a.pit(B(x + 0.05, -0.8, 0.2, 0.06, 0.01)); } // enganches
    for (const [x, y] of [[-0.88, -0.58], [-0.8, 0.7], [0.86, 0.54]]) a.bolt(x, y, 0.034);
    a.bite(-0.94, -0.6, 0.2, 0.22, 0.5);
    a.wound(-0.6, 0.3, 0.17, 0.1, 0.3, { hot: '255,140,60' });
    a.crack(-0.44, 0.24, -0.6, 5, 0.08);
  }, [[0.02, -0.1, 0.5]]),

  // 3 · Puente de mando: superestructura escalonada, ventanal rajado
  art(3, 229, (a) => {
    const { R } = a;
    a.decks(P(-0.76, 0.3, 0.86, 0.3, ...tear(R, 0.86, 0.3, 0.3, 0.86, 0.14), ...tear(R, 0.3, 0.86, -0.76, 0.6, 0.16)), { n: 11, m: 8, lit: 0.36 });
    const base = [-0.98, 0.34, -0.92, 0, -0.66, -0.3, 0.7, -0.34, 0.92, -0.04, 0.97, 0.36, ...tear(R, 0.97, 0.36, -0.98, 0.42, 0.06)];
    a.add(P(...base), { h: 0.5, c: DEEP, b: 0.03, m: 0.5, s: 0.4, sh: 2 });
    a.plating(P(...base), 0.12, { n: 22 });
    const hood = P(-0.82, 0.14, -0.62, -0.42, -0.22, -0.78, 0.34, -0.8, 0.68, -0.44, 0.84, 0.12, 0.3, 0.24, -0.34, 0.24);
    a.add(hood, { h: 0.7, c: PLATE, b: 0.04, m: 0.5, s: 0.5, sh: 2 });
    a.plating(hood, 0.13, { n: 12 });
    const frame = P(-0.72, 0.05, -0.52, -0.36, -0.16, -0.56, 0.28, -0.57, 0.6, -0.36, 0.75, 0.04, 0.28, 0.13, -0.3, 0.13);
    a.add(frame, { h: 0.82, c: PALE, b: 0.025, m: 0.55, s: 0.5 });
    const top = [-0.48, -0.31, -0.15, -0.49, 0.27, -0.5, 0.56, -0.31];
    const bot = [-0.65, 0.02, -0.28, 0.08, 0.27, 0.08, 0.68, 0.01];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { // paños de cristal
      const L = (u, v) => { const k = u * 2; const [q, t] = [top, bot]; const [x0, y0, x1, y1] = [q[i * 2] + (q[i * 2 + 2] - q[i * 2]) * (k / 2), q[i * 2 + 1] + (q[i * 2 + 3] - q[i * 2 + 1]) * (k / 2), t[i * 2] + (t[i * 2 + 2] - t[i * 2]) * (k / 2), t[i * 2 + 1] + (t[i * 2 + 3] - t[i * 2 + 1]) * (k / 2)]; return [x0 + (x1 - x0) * v, y0 + (y1 - y0) * v]; };
      const [u0, u1] = [j * 0.5 + 0.03, j * 0.5 + 0.47];
      a.add(P(...L(u0, 0.04), ...L(u1, 0.04), ...L(u1, 0.96), ...L(u0, 0.96)), { h: 0.6 + R() * 0.08, c: ['#16283c', '#1b3148', '#132234'][(i + j) % 3], b: 0.012, m: 0.15, s: 1, sh: 0 });
    }
    for (let k = 0; k < 9; k++) { // cristal astillado
      const q = [0.42, -0.2];
      let t = (k / 9) * TAU;
      for (let s = 0; s < 4; s++) { t += (R() - 0.5) * 0.8; q.push(q[q.length - 2] + Math.cos(t) * 0.09, q[q.length - 1] + Math.sin(t) * 0.09); }
      a.clip(frame, () => a.cut(q, 0.007, 0.3, 0));
      a.ink(q, 'rgba(206,226,244,.7)', 0.007);
    }
    a.pit(P(0.38, -0.24, 0.45, -0.26, 0.48, -0.19, 0.42, -0.15));
    a.add(P(-0.2, -0.72, 0.3, -0.74, 0.36, -0.88, 0.2, -0.95, -0.12, -0.92), { h: 0.8, c: GUN, b: 0.025, sh: 2 }); // director
    a.lamp(B(-0.06, -0.83, 0.3, 0.016, 0), COLD, 0.9);
    for (const [x, h] of [[0.5, 0.42], [0.58, 0.3]]) a.tube([x, -0.56, x + 0.08, -0.56 - h], 0.018, { c: STEEL });
    a.add(P(0.44, -0.86, 0.7, -0.9, 0.7, -0.86, 0.44, -0.82), { h: 0.7, c: STEEL, b: 0.008 });
    ports(a, [-0.88, 0.28, 8, 0.045, 0.002], 0.6);
    ports(a, [0.5, 0.29, 9, 0.045, -0.002], 0.6);
    a.text('CMD-01', -0.24, 0.32, 0.09, '#dcd8ea', 0.65);
    a.bite(-0.9, 0.04, 0.2, 0.2, 0.6, { hot: '255,140,60' });
    a.wound(0.02, -0.66, 0.14, 0.06, 0, { bars: 1 });
    a.crack(-0.7, 0.1, 0.5, 4, 0.08);
  }, [[0.44, -0.2, 0.32], [0, 0.7, 0.5]]),

  // 4 · Segmento del anillo habitable: el jardín sigue vivo bajo un cristal roto
  art(4, 233, (a) => {
    const { R } = a;
    const [A0, A1] = [-2.7, -0.44];
    const band = (r0, r1, u0 = A0, u1 = A1) => (c) => {
      c.beginPath();
      c.arc(-0.02, CY, r1, u0, u1);
      c.arc(-0.02, CY, r0, u1, u0, true);
      c.closePath();
    };
    const at = (q, r) => [-0.02 + Math.cos(q) * r, CY + Math.sin(q) * r];
    for (const q of [A0, A1]) for (let k = 0; k < 6; k++) { // vigas de los extremos
      const s = q < -1.5 ? -1 : 1;
      a.tube([...at(q - s * 0.1, 0.56 + k * 0.15), ...at(q + s * (0.05 + R() * 0.09), 0.56 + k * 0.15)], 0.03, { c: GUN, h: 0.45 });
    }
    a.decks(band(0.5, 1.33, A0 - 0.02, A1 + 0.02), { n: 9, m: 12, lit: 0.3 });
    const shell = (r0, r1, h, c) => {
      const p = band(r0, r1, A0 + 0.04, A1 - 0.05);
      a.add(p, { h, c, b: 0.035, m: 0.5, s: 0.5, sh: 1.5 });
      a.plating(p, 0.11, { n: 26, rows: false });
      return p;
    };
    shell(1.09, 1.34, 0.66, PLATE);
    shell(0.5, 0.79, 0.6, DEEP);
    const G = band(0.8, 1.08, A0 + 0.05, A1 - 0.06);
    a.add(G, { h: 0.24, c: '#26301f', b: 0.02, m: 0, s: 0.1, sh: 0 });
    a.clip(G, () => {
      a.tube((g) => { g.beginPath(); g.arc(-0.02, CY, 0.89, A0, A1); }, 0.03, { c: '#2f5f7a', m: 0.2, s: 1, h: 0.3 }); // canal
      for (let i = 0; i < 130; i++) { // copas de los árboles
        const r = 0.82 + R() * 0.24;
        if (Math.abs(r - 0.89) < 0.022) continue;
        a.ball(...at(A0 + R() * (A1 - A0), r), 0.014 + R() * 0.026, { c: ['#4d7a35', '#38602c', '#6a8a3a', '#2f5230'][i % 4], m: 0, s: 0.15, h: 0.5, lo: 0.26 });
      }
    });
    for (let i = 0; i <= 22; i++) { // costillas de la bóveda
      const q = A0 + 0.05 + (i / 22) * (A1 - A0 - 0.11);
      if (i > 14 && i < 18) continue; // tramo roto
      a.tube([...at(q, 0.78), ...at(q, 1.1)], i % 4 ? 0.013 : 0.026, { c: PALE, h: 0.8, m: 0.5 });
    }
    for (const [i, r] of [0.79, 1.09].entries()) a.tube((g) => { g.beginPath(); g.arc(-0.02, CY, r, A0 + 0.04, A1 - 0.05); }, 0.026, { c: PALE, h: 0.84 + i * 0.02 });
    for (let i = 0; i < 46; i++) {
      const q = A0 + 0.09 + i * 0.046;
      for (const [r, k] of [[0.66, 1], [1.19, 2], [1.25, 3]]) if (hash(i, k) > 0.35 && q < A1 - 0.08) {
        const [x, y] = at(q, r);
        a.dye(E(x, y, 0.011, 0.009), '#07060c', 0.9);
        a.lamp(E(x, y, 0.011, 0.009), WARM, 0.4 + 0.5 * hash(i, k + 5));
      }
    }
    a.bite(-0.62, -0.34, 0.2, 0.13, -0.6, { hot: '255,140,60' });
    a.wound(0.42, 0.34, 0.11, 0.08, 0.9, { bars: 1 });
    a.bite(0.98, 0.16, 0.12, 0.14, 0);
  }, [[0.62, 0.05, 0.36], [-0.95, 0.4, 0.3]]),

  // 5 · Torreta de riel: cañón doble doblado sobre su barbeta
  art(5, 239, (a) => {
    const { R } = a;
    const base = [...ring(0.22, 0.3, 0.68, 18)].map((v, i) => v + (R() - 0.5) * (i > 20 ? 0.09 : 0.01));
    a.add(P(...base), { h: 0.3, c: DEEP, b: 0.03, m: 0.5, s: 0.4 });
    a.plating(P(...base), 0.12, { n: 18 });
    a.add(holed(ring(0.22, 0.3, 0.54, 36), ring(0.22, 0.3, 0.44, 36)), { h: 0.46, c: STEEL, b: 0.015, s: 0.55 }); // corona dentada
    for (let i = 0; i < 44; i++) { const q = (i / 44) * TAU; a.cut([0.22 + Math.cos(q) * 0.5, 0.3 + Math.sin(q) * 0.5, 0.22 + Math.cos(q) * 0.54, 0.3 + Math.sin(q) * 0.54], 0.016, 0.6, 0.6); }
    for (const [y, bend] of [[-0.2, 0], [0.08, 0.16]]) { // rieles
      const up = [0.3, y - 0.13, -0.4, y - 0.27 - bend * 0.3, -1.02, y - 0.43 + bend];
      const dn = [-1.03, y - 0.35 + bend, -0.4, y - 0.19 - bend * 0.2, 0.3, y - 0.04];
      a.add(P(...up, ...dn), { h: 0.72, c: GUN, b: 0.02, s: 0.55, sh: 2 });
      a.add(P(...shift(up, 0, 0.13), ...shift(dn, 0, 0.13)), { h: 0.66, c: GUN, b: 0.02, s: 0.55, sh: 2 });
      a.cut([0.2, y - 0.03, -0.4, y - 0.165, -1, y - 0.325 + bend], 0.03, 0.6, 0.8);
      for (let k = 0; k < 8; k++) { // abrazaderas
        const x = 0.16 - k * 0.145;
        const yy = x > -0.4 ? y - 0.03 - ((0.2 - x) / 0.6) * 0.135 : y - 0.165 + ((-0.4 - x) / 0.6) * (bend - 0.16);
        a.at(x, yy, 0.22, () => { a.add(B(-0.03, -0.125, 0.06, 0.25, 0.01), { h: 0.86, c: k % 3 ? DEEP : PLATE, b: 0.015, m: 0.5, sh: 1.4 }); a.rivet(0, -0.09, 0.012); a.rivet(0, 0.09, 0.012); });
      }
    }
    const house = P(-0.14, -0.22, 0.12, -0.42, 0.6, -0.36, 0.86, -0.02, 0.8, 0.42, 0.42, 0.66, 0.02, 0.56, -0.16, 0.26);
    a.add(house, { h: 0.82, c: PLATE, b: 0.05, m: 0.5, s: 0.5, sh: 3 });
    a.plating(house, 0.12, { n: 14 });
    a.add(P(0.12, -0.26, 0.52, -0.22, 0.66, 0.02, 0.6, 0.32, 0.3, 0.46, 0.06, 0.34), { h: 0.94, c: PALE, b: 0.035, m: 0.5, s: 0.5 });
    a.cut([0.12, -0.26, 0.3, 0.1, 0.06, 0.34], 0.012);
    a.cut([0.66, 0.02, 0.3, 0.1], 0.012);
    a.add(E(0.14, 0.08, 0.1), { h: 0.98, c: DARK, b: 0.025, s: 0.6 }); // visor
    a.add(E(0.14, 0.08, 0.062), { h: 0.7, c: '#2a0d0d', b: 0.02, m: 0.1, s: 1, sh: 0 });
    a.text('T-2', 0.36, 0.3, 0.12, '#25222f', 0.75, 0.05);
    a.dye(P(0.7, -0.24, 0.76, -0.16, 0.7, 0.5, 0.63, 0.54), '#b48a34', 0.6);
    a.pit(P(0.68, 0.16, ...tear(R, 0.68, 0.16, 0.84, 0.3, 0.05, 3), ...tear(R, 0.84, 0.3, 0.68, 0.16, 0.08, 3)));
    a.bite(0.8, 0.74, 0.26, 0.2, -0.7);
    a.wound(0.44, -0.3, 0.12, 0.07, 0.1, { bars: 1, hot: '255,140,60' });
    a.bite(-0.12, 0.72, 0.16, 0.16, 0);
    a.crack(0.5, 0.1, 1.2, 4, 0.07);
  }, [[0.76, 0.24, 0.34], [-0.95, -0.4, 0.3]]),

  // 6 · Vela de sensores: siete espejos hexagonales, uno perdido y otro roto
  art(6, 241, (a) => {
    const { R } = a;
    const pts = (x, y, r) => ring(x, y, r, 6);
    a.tube([0.02, 0.1, 0.62, 0.86], 0.1, { c: GUN, h: 0.5 });
    for (const [u, v] of [[-0.6, -0.8], [0.5, -0.76], [-0.6, 0.6], [0.3, 0.9]]) a.tube([0, 0, u * 0.9, v * 0.8], 0.035, { c: GUN, h: 0.36 });
    a.add(B(0.46, 0.7, 0.36, 0.26, 0.03), { h: 0.62, c: DEEP, b: 0.03, m: 0.5 });
    for (let i = 0; i < 5; i++) a.cut([0.5, 0.75 + i * 0.04, 0.68, 0.75 + i * 0.04], 0.014);
    a.rivet(0.76, 0.88, 0.02);
    for (const [i, [x, y]] of HEXES.entries()) {
      a.add(holed(pts(x, y, 0.345), pts(x, y, 0.29)), { h: 0.44, c: GUN, b: 0.012, s: 0.5 });
      if (i === 5) { // solo queda el bastidor
        for (let k = 0; k < 3; k++) a.tube([x + Math.cos((k / 3) * Math.PI) * 0.3, y + Math.sin((k / 3) * Math.PI) * 0.3, x - Math.cos((k / 3) * Math.PI) * 0.3, y - Math.sin((k / 3) * Math.PI) * 0.3], 0.028, { c: GUN, h: 0.4 });
        a.add(E(x, y, 0.07), { h: 0.55, c: STEEL, b: 0.02 });
        continue;
      }
      const q = pts(x, y, 0.315);
      const M = i === 3 ? P(...q.slice(0, 4), ...tear(R, q[2], q[3], x, y + 0.02, 0.09, 4), ...tear(R, x, y + 0.02, q[8], q[9], 0.09, 4), ...q.slice(8)) : P(...q);
      a.add(M, { h: 0.7, c: '#b3a6c9', b: 0.018, m: 1, s: 1, sh: 1.5 });
      a.clip(M, () => { // espejo pulido: reflejo del cielo, partido por la inclinación de cada uno
        const t = (hash(i, 4) - 0.5) * 0.5;
        a.tint(x - 0.3, y - 0.3 + t, x + 0.3, y + 0.3 + t, [[0, 'rgba(255,240,214,.75)'], [0.36, 'rgba(150,130,200,.35)'], [0.5, 'rgba(30,22,60,.75)'], [0.56, 'rgba(214,190,255,.6)'], [1, 'rgba(70,52,120,.7)']]);
        a.cut([x - 0.32, y, x + 0.32, y], 0.005, 0.12, 0.2);
        if (i === 3) for (let k = 0; k < 7; k++) { const u = R() * TAU; a.cut([x - 0.05, y, x + Math.cos(u) * 0.17, y + Math.sin(u) * 0.15, x + Math.cos(u + 0.3) * 0.34, y + Math.sin(u + 0.3) * 0.32], 0.008, 0.4, 0.5); }
      });
      a.add(E(x, y, 0.036), { h: 0.9, c: STEEL, b: 0.012, s: 0.6 });
    }
    a.at(-0.02, -0.01, 0, () => { // receptor en su trípode
      for (let k = 0; k < 3; k++) a.tube([0, 0, Math.cos(k * 2.1 + 0.5) * 0.3, Math.sin(k * 2.1 + 0.5) * 0.3], 0.018, { c: GUN, h: 0.95, sh: 2 });
      a.add(E(0, 0, 0.085), { h: 0.98, c: DARK, b: 0.025, s: 0.6, sh: 3 });
    });
    a.bite(0.72, -0.58, 0.19, 0.2, 0.7, { bars: 0 });
    a.bite(-0.14, 0.86, 0.17, 0.12, 0.5, { bars: 0 });
    for (const q of [2.2, 3.4, 4.4]) a.crack(0.54, -0.42, q, 4, 0.08, 'rgba(240,232,255,.8)');
    for (const q of [[-0.6, -0.5, 0.026], [0.06, -0.74, 0.02]]) a.shot(...q, STEEL);
  }, [[-0.6, 0.3, 0.32], [0.55, 0.25, 0.4]]),

  // 7 · Coraza perforada: blindaje por capas y las cubiertas de detrás
  art(7, 53, (a) => {
    const { R } = a;
    const out = [-0.92, -0.3, -0.62, -0.82, 0.1, -0.98, 0.66, -0.8, 0.96, -0.24, ...tear(R, 0.96, -0.24, 0.7, 0.62, 0.16), ...tear(R, 0.7, 0.62, -0.1, 0.8, 0.18), ...tear(R, -0.1, 0.8, -0.9, 0.42, 0.16)];
    a.add(P(...out.map((v, i) => v * 1.01 + (i % 2 ? 0.08 : 0.045))), { h: 0.16, c: DARK, b: 0.02, m: 0.5, s: 0.25 });
    a.decks(P(-0.4, -0.6, 0.8, -0.62, 0.8, 0.6, -0.4, 0.62), { n: 11, m: 11, lit: 0.26 });
    const W = [];
    for (let i = 0; i < 4; i++) W.push(...tear(R, WOUND[i * 2], WOUND[i * 2 + 1], WOUND[(i * 2 + 2) % 8], WOUND[(i * 2 + 3) % 8], 0.15, 4));
    const wide = (k) => W.map((v, i) => { const c = i % 2 ? 0 : 0.18; return c + (v - c) * k; });
    a.add(holed(out, W), { h: 0.42, c: DEEP, b: 0.02, m: 0.55, s: 0.35, sh: 3 });
    a.add(holed(out.map((v) => v * 0.98), wide(1.1)), { h: 0.54, c: GUN, b: 0.015, m: 0.6, s: 0.4, sh: 1 });
    const top = holed(out.map((v) => v * 0.955), wide(1.22));
    a.add(top, { h: 0.74, c: PLATE, b: 0.035, m: 0.5, s: 0.45, sh: 2 });
    a.plating(top, 0.17, { n: 24 });
    a.clip(top, () => {
      a.text('HX-7', -0.82, 0.12, 0.24, '#ded9ee', 0.55);
      a.dye(P(-0.9, -0.14, -0.36, -0.18, -0.36, -0.14, -0.9, -0.1), '#b48a34', 0.7);
      ports(a, [-0.74, -0.52, 12, 0.05, -0.004], 0.7);
      ports(a, [0.3, -0.66, 7, 0.05, 0.02], 0.6);
    });
  }, [[0.18, 0, 0.6]]),
];

// ─── LO QUE AÚN FUNCIONA A BORDO ───
const spark = (g, x, y, f, c = '#ffe9c4') => { // chispazo de un cable suelto
  if (hash(f, 1) < 0.6) return;
  glow(g, '#ffa04a', x, y, 0.16, 0.7);
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    const q = hash(f, k + 2) * TAU;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(q) * 0.18 * hash(f, k + 7), y + Math.sin(q) * 0.18 * hash(f, k + 7));
  }
  wire(g, c, 0.012);
};
const F = (u, n = 16) => Math.floor(u * n);
const ICE = '#8fd8ff';
const winking = (g, [x, y, n, dx, dy], f) => { // ventanas que fallan
  for (let i = 0; i < n; i++) if (hash(i, n + 3) > 0.72 && hash(i, f) > 0.45) glow(g, '#ffd08a', x + i * dx + 0.013, y + i * dy + 0.008, 0.045, 0.9);
};
export const HULK_LIFE = {
  hulk0: { box: [-1.06, -0.41, 1.16, 0.55], T: 2.4, draw(g, u) { // la corriente va y viene por cubiertas
    for (const r of ROWS0) winking(g, r, F(u, 10));
    glow(g, ICE, -0.92, 0.02, 0.13, Math.max(0, sin(u, 2)));
    spark(g, 0.72, -0.24, F(u));
    vent(g, u, 0.78, 0.36, 0.3, { c: '#8a7fb5', n: 3, len: 0.5, r: 0.16, k: 0.28 });
  } },
  hulk1: { box: [-0.88, 0.17, 1.21, 1.03], T: 1.6, draw(g, u) { // dos motores que se niegan a morir
    for (const [i, [x, y, r]] of BELLS.slice(0, 2).entries()) {
      const k = 0.4 + 0.18 * sin(u, 3, i / 2) + (hash(F(u, 20), i) > 0.8 ? -0.28 : 0);
      glow(g, '#7a4dff', x, y, r * 1.25, k);
      g.save();
      g.translate(x, y);
      g.scale(1, 0.34);
      glow(g, '#cdb8ff', 0, 0, r * 0.85, k + 0.35);
      g.restore();
    }
    vent(g, u, 0.86, 0.42, 0.9, { c: '#8d86a4', n: 4, len: 0.6, r: 0.18, k: 0.32 });
    spark(g, 0.84, 0.34, F(u));
  } },
  hulk2: { box: [-0.23, -0.53, 1.01, 0.38], T: 2, draw(g, u) { // luces de emergencia dentro de la bodega
    for (const [i, [x, y]] of [[0.02, -0.3], [0.78, 0.14], [0.5, -0.02]].entries()) glow(g, i === 2 ? ICE : '#ff8a4a', x, y, i === 2 ? 0.1 : 0.24, Math.max(0, sin(u, 1 + (i % 2), i / 3)) * 0.8);
    spark(g, 0.0, 0.02, F(u) + 5);
  } },
  hulk3: { box: [-0.23, -1.06, 0.68, 0.82], T: 3, draw(g, u) { // tras el cristal, el globo de navegación que gira y falla
    const on = hash(F(u, 24), 3) > 0.12 ? 0.7 : 0.15;
    const [x, y] = [0.06, -0.2];
    glow(g, '#4fb8f0', x, y, 0.34, 0.4 * on);
    circle(g, x, y, 0.16);
    wire(g, '#c8f0ff', 0.009, on);
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.ellipse(x, y, Math.max(0.004, 0.16 * Math.abs(sin(u, 1, i / 8))), 0.16, 0, 0, TAU);
      wire(g, '#8fdcff', 0.007, on);
    }
    for (const k of [-0.5, 0, 0.5]) line(g, [x - 0.16 * Math.cos(k), y + k * 0.16, x + 0.16 * Math.cos(k), y + k * 0.16], `rgba(143,220,255,${on})`, 0.006);
    glow(g, '#ff5a4a', 0.58, -0.96, 0.09, Math.max(0, sin(u, 3)));
    spark(g, 0.24, 0.62, F(u) + 9);
  } },
  hulk4: { box: [-0.79, -0.28, 1.01, 0.31], T: 3, draw(g, u) { // luz de cultivo que recorre el jardín y aire que se escapa
    for (let i = 0; i < 3; i++) {
      const a = -2.55 + fr(u + i / 3) * 1.95;
      glow(g, '#ffe9a8', -0.02 + Math.cos(a) * 0.95, CY + Math.sin(a) * 0.95, 0.18, 0.42 * Math.sin(fr(u + i / 3) * Math.PI));
    }
    for (let i = 0; i < 8; i++) { // hojas
      const p = fr(u + i / 8);
      disc(g, i % 2 ? '#7da04a' : '#4a7a3c', 0.6 + p * 0.42, 0.06 - p * 0.3 + 0.06 * sin(p, 2, i / 3), 0.013, 1 - p);
    }
    vent(g, u, 0.58, 0.1, -0.5, { c: '#cfe6ee', n: 4, len: 0.5, r: 0.13, k: 0.3 });
  } },
  hulk5: { box: [-1.16, -0.61, 0.31, 0.2], T: 1.8, draw(g, u) { // la carga recorre los rieles y se pierde en la punta
    for (const [i, [y, bend]] of [[-0.2, 0], [0.08, 0.16]].entries()) for (let k = 0; k < 5; k++) {
      const p = fr(u * 2 + i / 2) - k * 0.03;
      if (p < 0) continue;
      const x = 0.2 - p * 1.2;
      const yy = x > -0.4 ? y - 0.03 - ((0.2 - x) / 0.6) * 0.135 : y - 0.165 + ((-0.4 - x) / 0.6) * (bend - 0.16);
      glow(g, k ? '#8a6bff' : '#ece4ff', x, yy, 0.11 - k * 0.012, 1 - k / 5);
      if (!k && p > 0.88) spark(g, -1, y - 0.325 + bend, F(u, 30) + i * 7, '#e8dcff');
    }
    glow(g, '#ff4a3a', 0.14, 0.08, 0.12, 0.5 + 0.4 * sin(u, 2));
  } },
  hulk6: { box: [-0.85, -0.94, 0.86, 0.98], T: 2.6, draw(g, u) { // un reflejo barre los espejos y el receptor sigue llamando
    for (const [i, [x, y]] of HEXES.entries()) {
      if (i === 5) continue;
      const k = Math.max(0, sin(u, 1, -(x + y) * 0.22)) ** 6;
      glow(g, '#fff2dc', x - 0.06, y - 0.08, 0.26, 0.6 * k);
    }
    const p = fr(u * 2);
    circle(g, -0.02, -0.01, 0.06 + p * 0.22);
    wire(g, ICE, 0.012, (1 - p) * 0.8);
    glow(g, '#ff5a4a', 0.76, 0.88, 0.09, Math.max(0, sin(u, 2)));
  } },
  hulk7: { box: [-0.23, -0.47, 0.58, 0.41], T: 2, draw(g, u) { // brasas en el borde del impacto
    for (let i = 0; i < 12; i++) {
      const j = i % 4;
      const t = hash(i, 5);
      const x = WOUND[j * 2] + (WOUND[(j * 2 + 2) % 8] - WOUND[j * 2]) * t;
      const y = WOUND[j * 2 + 1] + (WOUND[(j * 2 + 3) % 8] - WOUND[j * 2 + 1]) * t;
      glow(g, i % 3 ? '#ff6a24' : '#ffc27a', x, y, 0.07 + 0.05 * hash(i, 2), 0.4 + 0.4 * sin(u, 1 + (i % 2), i / 12));
    }
    for (let i = 0; i < 4; i++) {
      const p = fr(u + i / 4);
      glow(g, '#ffb35c', 0.1 + (hash(i) - 0.5) * 0.7, 0.2 - 0.6 * p, 0.035, 1 - p);
    }
    spark(g, 0.3, 0.1, F(u) + 3);
  } },
  // Daño: chispas y humo desde donde se cruzan las grietas (girado según el diseño, hulkfrag.js)
  dmg1: { box: [-0.41, -0.13, 0.61, 0.55], T: 1.4, draw(g, u) {
    spark(g, 0.42, 0.02, F(u));
    spark(g, -0.2, 0.36, F(u) + 11);
  } },
  dmg2: { box: [-0.49, -0.61, 1.03, 0.65], T: 1.6, draw(g, u) {
    glow(g, '#f0641c', 0, 0, 0.34, 0.45 + 0.2 * sin(u, 3));
    vent(g, u, 0.3, 0, 0.1, { c: '#5e586e', n: 5, len: 0.8, r: 0.22, k: 0.45 });
    for (const [i, [x, y]] of [[0.5, 0.02], [-0.24, 0.44], [-0.28, -0.42]].entries()) spark(g, x, y, F(u) + i * 9);
  } },
  // Brasa de la rotura en los fragmentos
  ember: { box: [-0.41, -0.43, 0.35, 0.31], T: 1.2, draw(g, u) {
    glow(g, '#f0641c', 0, 0, 0.32, 0.45 + 0.15 * sin(u, 3) + 0.12 * sin(u, 5));
    for (let i = 0; i < 6; i++) {
      const p = fr(u + i / 6);
      const q = hash(i) * TAU;
      glow(g, '#ffc98a', Math.cos(q) * 0.45 * p, Math.sin(q) * 0.45 * p, 0.045, 1 - p);
    }
  } },
};
