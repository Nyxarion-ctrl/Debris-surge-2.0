// NÚCLEO INESTABLE · seis reactores de nave de 2189 que perdieron el control
//
// Coraza de grafito partida, descrita como equipo real (art/relief.js) y con las grietas al rojo;
// dentro, la reacción VIVA (CORE_LIFE, art/live.js). Todos comparten el rojo y el corazón blanco:
// lo que late así, estalla.
//   0 iris       reactor hexagonal: las hojas del obturador ya no consiguen cerrarse
//   1 giroscopio estrella de plasma con sus aros de contención girando desacompasados
//   2 trampa     antimateria en vacío: el orbe choca contra los electroimanes
//   3 toro       tokamak: el plasma corre por el anillo cada vez más rápido
//   4 vasija     recipiente a presión deformado: el calor sube por las juntas hasta reventarlas
//   5 matriz     cristal de energía fracturado entre tres emisores que ya no lo sujetan
import { TAU, poly, circle, halo } from './kit.js';
import { sin, cos, fr, hash, glow, disc, wire, clipTo } from './lifekit.js';
import { relief, P, E, B, holed, ring, tear } from './relief.js';

const RED = '#ff2f45';
const IRON = '#5a5256';
const LITE = '#8a8084';
const DARK = '#2b2629';
const STEEL = '#97908f';
const EMBER = ['190,14,20', '255,60,50', '255,214,190'];

const art = (id, seed, paint, burn, k = 0.5) => {
  const f = relief(`core${id}`, seed, paint, { rim: [255, 70, 80], edge: 0.8, burn, px: 1.2 });
  const draw = (g) => {
    halo(g, RED, k, 1.6);
    f(g);
  };
  draw.warm = f.warm;
  return draw;
};
// corazón: blanco dentro, rojo fuera
const heart = (g, x, y, r, k = 1) => {
  glow(g, '#e01f34', x, y, r * 2, 0.75 * k);
  glow(g, '#ff8a6b', x, y, r * 1.1, k);
  glow(g, '#ffffff', x, y, r * 0.6, k);
};
const zap = (g, x, y, X, Y, f, j = 0.1) => {
  g.beginPath();
  g.moveTo(x, y);
  for (let k = 1; k < 7; k++) g.lineTo(x + ((X - x) * k) / 7 + (hash(f, k) - 0.5) * j * 2, y + ((Y - y) * k) / 7 + (hash(f, k + 9) - 0.5) * j * 2);
  g.lineTo(X, Y);
  wire(g, RED, 0.05, 0.4);
  wire(g, '#ffe4e0', 0.013);
};
// Grieta que serpentea desde (x, y), al rojo
const crack = (a, x, y, q, n, l = 0.1, w = 0.012) => {
  const p = [x, y];
  for (let i = 0; i < n; i++) {
    q += (a.R() - 0.5) * 1.1;
    p.push(p[p.length - 2] + Math.cos(q) * l, p[p.length - 1] + Math.sin(q) * l);
  }
  a.vein(p, w, EMBER);
};

const TRI = [0, 1, 2].map((i) => [Math.cos((i / 3) * TAU - TAU / 4) * 0.86, Math.sin((i / 3) * TAU - TAU / 4) * 0.86]);
const VES = (t) => (0.6 + 0.07 * Math.sin(t * Math.PI)) * Math.sqrt(1 - (Math.max(0, Math.abs(t * 2 - 1) - 0.6) / 0.44) ** 2); // vasija de fondos curvos, hinchada
const SHARDS = [[0, 0.02, 0.2, 0.46, 0.1], [-0.24, 0.12, 0.12, 0.3, -0.7], [0.25, 0.1, 0.13, 0.33, 0.65], [-0.1, 0.34, 0.1, 0.22, -2.6], [0.16, 0.36, 0.09, 0.2, 2.4]]; // [x, y, ancho, alto, giro]
const COILS = 12;
const TOR = [0.69, 0.465];

export const CORES = [
  art(0, 601, (a) => {
    const hex = P(...ring(0, 0, 0.98, 6, 1, 0.52));
    a.add(hex, { h: 0.4, c: IRON, b: 0.05, m: 0.6, s: 0.45 });
    a.plating(hex, 0.16, { n: 12, k: 0.1 });
    for (let i = 0; i < 6; i++) a.at(0, 0, (i / 6) * TAU, () => { // corazas atornilladas, tres más gruesas
      const big = i % 2 === 0;
      const S = P(0.58, -0.27, 0.81, -0.4, 0.81, 0.4, 0.58, 0.27);
      if (big) a.add(S, { h: 0.68, c: LITE, b: 0.035, m: 0.5, s: 0.5, sh: 2 });
      if (big) { a.warn(S, 0.74, -0.42, 0.06, 0.84, 0.05); for (const y of [-0.24, 0, 0.24]) a.bolt(0.68, y, 0.026); } else for (let k = 0; k < 5; k++) a.cut([0.64 + k * 0.03, -0.24, 0.64 + k * 0.03, 0.24], 0.012, 0.5, 0.6);
    });
    a.clip(hex, () => { for (let i = 0; i < 6; i++) crack(a, Math.cos(i * 1.05 + 0.5) * 0.52, Math.sin(i * 1.05 + 0.5) * 0.52, i * 1.05 + 0.5, 5); });
    a.add(E(0, 0, 0.6), { h: 0.78, c: STEEL, b: 0.035, s: 0.55, sh: 2 });
    for (let i = 0; i < 24; i++) a.rivet(Math.cos((i / 24) * TAU) * 0.545, Math.sin((i / 24) * TAU) * 0.545, 0.015);
    a.add(E(0, 0, 0.49), { h: 0.2, c: '#1b0709', b: 0.05, m: 0.2, sh: 0 });
    a.bite(0.56, -0.66, 0.24, 0.2, 0.5, { bars: 0, hot: '255,70,50' }); // la coraza ya reventó por aquí
    a.wound(-0.66, 0.3, 0.13, 0.1, 1.0, { bars: 0, hot: '255,70,50' });
    a.crack(0.3, -0.5, 2.6, 3, 0.07);
  }, [[0.5, 0.5, 0.45]]),

  art(1, 607, (a) => {
    a.add(holed(ring(0, 0, 0.99, 40), ring(0, 0, 0.87, 40)), { h: 0.5, c: IRON, b: 0.025, m: 0.65, s: 0.5 });
    for (let i = 0; i < 48; i++) { const q = (i / 48) * TAU; a.cut([Math.cos(q) * 0.94, Math.sin(q) * 0.94, Math.cos(q) * 0.99, Math.sin(q) * 0.99], 0.012, 0.5, 0.5); }
    a.erase(P(0.6, 0.6, ...tear(a.R, 0.6, 0.6, 0.84, 0.24, 0.05, 4), 1.2, 0.3, 0.9, 1.1)); // tramo que falta
    for (let i = 0; i < 4; i++) a.at(0, 0, (i / 4) * TAU + 0.4, () => {
      a.add(P(0.72, -0.1, 0.84, -0.19, 1.02, -0.14, 1.02, 0.14, 0.84, 0.19, 0.72, 0.1), { h: 0.74, c: LITE, b: 0.03, m: 0.5, sh: 1.5 });
      a.bolt(0.93, 0, 0.035);
      a.lamp(B(0.75, -0.05, 0.018, 0.1, 0), 'rgb(255,110,80)', 0.9);
    });
    a.add(E(0, 0, 0.5), { h: 0.16, c: '#2a080c', b: 0.02, m: 0.1, sh: 0 });
    a.bite(-0.6, -0.76, 0.17, 0.13, -0.6, { bars: 0, hot: '255,70,50' });
    a.shot(0.42, -0.86, 0.03, LITE);
  }, [[0.7, 0.5, 0.35]]),

  art(2, 613, (a) => {
    a.at(0, 0, 0.4, () => {
      a.add(B(-0.48, -0.66, 0.96, 1.32, 0.05), { h: 0.12, c: '#1f0a0d', b: 0.03, m: 0.2, s: 0.3 });
      for (let i = 0; i < 7; i++) a.add(B(-0.46, -0.5 + i * 0.155, 0.92, 0.055, 0.01), { h: 0.24, c: DARK, b: 0.012, sh: 0 });
      a.glow(0, 0, 0.6, '190,20,30', 0.4);
      for (const s of [-1, 1]) {
        a.lathe(0, s > 0 ? 0.58 : -0.86, s > 0 ? 0.86 : -0.58, 0.64, { c: LITE, m: 0.5, s: 0.5, h: 0.9, lo: 0.14, sh: 2 }); // tapas
        a.lathe(0, s > 0 ? 0.84 : -0.98, s > 0 ? 0.98 : -0.84, 0.44, { c: IRON, m: 0.6, h: 0.86, lo: 0.16 });
        a.warn(B(-0.64, s * 0.72 - 0.05, 1.28, 0.1, 0), -0.64, s * 0.72 - 0.05, 1.28, 0.1, 0.06);
        for (let i = -3; i < 4; i++) a.rivet(Math.sin(i * 0.42) * 0.6, s * 0.62, 0.018);
        for (let k = 0; k < 3; k++) a.cut([-0.46, s * (0.87 + k * 0.035), 0.46, s * (0.87 + k * 0.035)], 0.011);
      }
      a.clip(B(-0.62, -0.96, 1.24, 1.92, 0), () => {
        crack(a, 0.3, -0.62, -0.9, 4, 0.08);
        crack(a, -0.34, 0.62, 2, 4, 0.08);
      });
      a.bite(0.58, -0.84, 0.22, 0.17, 0.4, { bars: 0, hot: '255,70,50' });
      a.bite(-0.56, 0.9, 0.2, 0.15, 0.4, { bars: 0 });
      a.dent(-0.3, -0.74, 0.16, 0.3);
    });
  }, [[0.5, -0.6, 0.4]]),

  art(3, 617, (a) => {
    a.at(0, 0, -0.3, () => {
      const el = (k) => { const o = []; for (let i = 0; i < 48; i++) o.push(Math.cos((i / 48) * TAU) * (TOR[0] + k), Math.sin((i / 48) * TAU) * (TOR[1] + k * 0.78)); return o; };
      for (let i = 0; i < 9; i++) { // tubo del anillo, por capas
        const k = 0.28 * (1 - i / 9);
        a.add(holed(el(k), el(-k)), { h: 0.24 + 0.5 * Math.sqrt(1 - (1 - i / 9) ** 2), c: IRON, b: 0, m: 0.6, s: 0.5, sh: i ? 0 : 1 });
      }
      a.add(holed(el(0.085), el(-0.085)), { h: 0.4, c: '#2a080c', b: 0.015, m: 0.2, sh: 0 }); // ranura del plasma
      for (let i = 0; i < COILS; i++) { // bobinas toroidales
        const q = ((i + 0.5) / COILS) * TAU;
        a.at(Math.cos(q) * TOR[0], Math.sin(q) * TOR[1], Math.atan2(Math.sin(q) * TOR[0], Math.cos(q) * TOR[1]), () => {
          a.add(B(-0.26, -0.055, 0.52, 0.11, 0.02), { h: 0.94, c: i % 4 ? '#8a5a34' : LITE, b: 0.025, m: 0.8, s: 0.6, sh: 1.6 });
          for (const k of [-0.022, 0.022]) a.cut([-0.25, k, 0.25, k], 0.008, 0.3, 0.4);
          for (const x of [-0.22, 0.22]) a.rivet(x, 0, 0.015);
        });
      }
      a.lathe(0, -0.13, 0.13, 0.12, { c: STEEL, s: 0.6, h: 0.8 });
      for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; a.tube([Math.cos(q) * 0.1, Math.sin(q) * 0.08, Math.cos(q) * 0.42, Math.sin(q) * 0.27], 0.03, { c: STEEL, h: 0.5 }); }
      a.clip(P(...el(0.26)), () => {
        crack(a, -0.86, 0.2, 0.9, 4, 0.08);
        crack(a, 0.62, 0.36, 0.2, 4, 0.08);
      });
      a.bite(0.3, 0.68, 0.17, 0.11, -0.3, { bars: 0, hot: '255,70,50' });
      a.bite(-0.95, -0.14, 0.12, 0.13, 0, { bars: 0 });
    });
  }, [[0.6, 0.45, 0.4]]),

  art(4, 619, (a) => {
    a.at(0, 0, 0.25, () => {
      for (const x of [-0.3, 0.02, 0.32]) a.tube([x, -0.7, x * 1.1, -0.98 - Math.abs(x) * 0.1], 0.08, { c: STEEL, h: 0.7 }); // conexiones
      const body = a.lathe(0, -0.84, 0.84, VES, { c: IRON, m: 0.6, s: 0.5, h: 0.95, lo: 0.06 });
      a.clip(body, () => {
        for (const x of [-0.42, -0.1, 0.3]) a.cut((g) => { g.beginPath(); g.moveTo(x, -0.84); g.quadraticCurveTo(x * 1.25, 0, x, 0.84); }, 0.011, 0.3); // soldaduras
        a.text('PV-3', 0.14, 0.38, 0.13, '#d8cfd0', 0.6);
        a.add(B(-0.42, 0.24, 0.24, 0.2, 0.02), { h: 0.99, c: DARK, b: 0.02, m: 0.3 });
        for (let k = 0; k < 5; k++) a.cut([-0.39, 0.275 + k * 0.032, -0.21, 0.275 + k * 0.032], 0.01, 0.5);
        for (let i = 0; i < 6; i++) a.dent(-0.5 + a.R(), -0.6 + a.R() * 1.2, 0.18, 0.07);
      });
      for (const y of [-0.5, 0.56]) { // zunchos que aún aguantan
        const r = VES((y + 0.84) / 1.68) + 0.035;
        a.lathe(0, y - 0.045, y + 0.045, r, { c: LITE, m: 0.55, s: 0.5, h: 0.99, sh: 1.6 });
        for (let i = -3; i < 4; i++) a.rivet(Math.sin(i * 0.42) * r * 0.94, y, 0.017);
      }
      a.warn(body, -0.8, -0.42, 1.6, 0.09, 0.06);
      for (const s of [-1, 1]) a.add(P(s * 0.5, 0.5, s * 0.66, 0.5, s * 0.78, 0.98, s * 0.6, 0.98), { h: 0.6, c: STEEL, b: 0.025 }); // patas
      a.clip(body, () => {
        for (const [x, y, q] of [[-0.2, -0.5, 1.9], [0.24, -0.46, 1.2], [0.1, 0.02, 0.4], [-0.34, 0.06, 2.6], [0.02, 0.34, 1.4], [0.36, 0.4, 0.8]]) crack(a, x, y, q, 5, 0.09, 0.016);
      });
      a.add(E(0, 0.02, 0.17), { h: 1, c: STEEL, b: 0.025, s: 0.6, sh: 2 }); // manómetro
      a.add(E(0, 0.02, 0.13), { h: 0.92, c: '#c9c2b4', b: 0.01, m: 0, s: 0.6, sh: 0 });
      for (let i = 0; i < 9; i++) { const q = 2.4 + i * 0.57; a.ink([Math.cos(q) * 0.1, 0.02 + Math.sin(q) * 0.1, Math.cos(q) * 0.125, 0.02 + Math.sin(q) * 0.125], i > 6 ? '#b01c1c' : '#1c1a18', 0.012); }
      a.wound(0.34, -0.12, 0.16, 0.19, 0.2, { bars: 2, hot: '255,70,50' });
      a.bite(-0.42, -0.74, 0.2, 0.16, -0.5, { bars: 0, hot: '255,70,50' });
      a.bite(0.74, 0.9, 0.1, 0.12, 0, { bars: 0 });
    });
  }, [[-0.3, 0.5, 0.4]]),

  art(5, 631, (a) => {
    for (let i = 0; i < 3; i++) { // bastidor
      const [p, q] = [TRI[i], TRI[(i + 1) % 3]];
      const [mx, my] = [(p[0] + q[0]) * 0.36, (p[1] + q[1]) * 0.36];
      if (i !== 1) a.tube((g) => { g.beginPath(); g.moveTo(...p); g.quadraticCurveTo(mx * 1.9, my * 1.9, ...q); }, 0.075, { c: IRON, h: 0.6 });
      else for (const [s, t] of [[p, q], [q, p]]) a.tube([...s, s[0] + (t[0] - s[0]) * 0.34, s[1] + (t[1] - s[1]) * 0.34 + 0.07], 0.075, { c: IRON, h: 0.6 }); // barra partida
    }
    for (const [i, [x, y]] of TRI.entries()) a.at(x, y, (i / 3) * TAU, () => { // emisores
      a.add(P(-0.2, -0.12, 0.2, -0.12, 0.16, 0.12, 0.07, 0.24, -0.07, 0.24, -0.16, 0.12), { h: 0.78, c: LITE, b: 0.035, m: 0.55, sh: 1.5 });
      a.lathe(0, 0.12, 0.3, (t) => 0.075 - t * 0.04, { c: STEEL, s: 0.7, h: 0.9 });
      for (const u of [-0.13, 0.13]) a.bolt(u, -0.04, 0.026);
      a.lamp(B(-0.06, -0.03, 0.12, 0.02, 0), 'rgb(255,110,80)', 0.9);
    });
    for (const [i, [x, y, w, h, q]] of [...SHARDS].reverse().entries()) a.at(x, y, q, () => { // cristal roto, cara a cara
      const top = [0, -h];
      const k = [-w, -h * 0.4, -w * 0.4, -h * 0.28, w * 0.35, -h * 0.34, w, -h * 0.42];
      const m = [-w * 0.8, h * 0.55, -w * 0.3, h * 0.8, w * 0.3, h * 0.72, w * 0.75, h * 0.5];
      const face = (c, z, ...p) => a.add(P(...p), { h: z, c, b: 0.012, m: 0.1, s: 1, sh: 0 });
      a.add(P(...top, k[6], k[7], m[6], m[7], m[4], m[5], m[2], m[3], m[0], m[1], k[0], k[1]), { h: 0.6 + i * 0.05, c: '#6a1018', b: 0.02, m: 0.1, s: 1, sh: 2 });
      for (let j = 0; j < 3; j++) {
        const c = ['#c2343c', '#8a1a24', '#5a0c14'][j];
        face(c, 0.7 + i * 0.05 - j * 0.03, ...top, k[j * 2], k[j * 2 + 1], k[j * 2 + 2], k[j * 2 + 3]);
        face(['#a3242e', '#74141d', '#4a0a11'][j], 0.68 + i * 0.05 - j * 0.03, k[j * 2], k[j * 2 + 1], k[j * 2 + 2], k[j * 2 + 3], m[j * 2 + 2], m[j * 2 + 3], m[j * 2], m[j * 2 + 1]);
      }
      a.ink([...top, k[2], k[3], m[2], m[3]], 'rgba(255,190,180,.55)', 0.008);
    });
    a.bite(0.2, -0.98, 0.13, 0.13, 0, { bars: 0 });
    a.bite(-0.9, 0.5, 0.13, 0.1, 0.4, { bars: 0, hot: '255,70,50' });
  }, [], 0.44),
];

// ─── LA REACCIÓN ───
export const CORE_LIFE = {
  core0: { box: [-0.83, -0.73, 0.7, 0.74], T: 1.6, draw(g, u) {
    const k = 0.5 + 0.5 * sin(u, 2);
    heart(g, 0, 0, 0.3 + 0.08 * k);
    clipTo(g, (c) => circle(c, 0, 0, 0.47), () => {
      for (let i = 0; i < 9; i++) { // hojas del obturador
        g.save();
        g.rotate((i / 9) * TAU + 0.4 * k);
        poly(g, [0.15 + 0.12 * k, 0.02, 0.58, -0.36, 0.62, 0.16]);
        const gr = g.createLinearGradient(0.2, -0.2, 0.5, 0.15);
        gr.addColorStop(0, '#7a686b');
        gr.addColorStop(0.5, '#3d3134');
        gr.addColorStop(1, '#1a1214');
        g.fillStyle = gr;
        g.fill();
        g.beginPath();
        g.moveTo(0.15 + 0.12 * k, 0.02);
        g.lineTo(0.62, 0.16);
        wire(g, '#ff7a5a', 0.012, 0.9);
        g.restore();
      }
    });
    for (let i = 0; i < 3; i++) glow(g, '#ff8a5a', Math.cos((i / 3) * TAU + TAU / 6) * 0.72, Math.sin((i / 3) * TAU + TAU / 6) * 0.72, 0.1, Math.max(0, sin(u, 3, i / 3)));
  } },
  core1: { box: [-0.85, -0.85, 0.86, 0.86], T: 2, draw(g, u) {
    const rings = [[1, 0.8, 0], [-1, 0.68, 0.33], [2, 0.57, 0.6]];
    const half = (front) => rings.forEach(([n, r, p], i) => { // aros que giran en 3D: media vuelta detrás, media delante
      const t = cos(u, n, p);
      g.save();
      g.rotate(i * 1.05 + 0.3);
      g.beginPath();
      g.ellipse(0, 0, r, Math.max(0.02, r * Math.abs(t)), 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      wire(g, '#0d0708', 0.062);
      wire(g, front ? '#6d6063' : '#3a2f31', 0.046);
      wire(g, front ? '#d8ccce' : '#6d5b5e', 0.012);
      g.restore();
    });
    half(false);
    heart(g, 0, 0, 0.36 + 0.04 * sin(u, 3));
    for (let i = 0; i < 14; i++) { // protuberancias de la estrella
      const a = (u * (i % 2 ? 1 : -1) + i / 14) * TAU;
      const d = 0.3 + 0.07 * sin(u, 3, hash(i));
      glow(g, i % 3 ? '#ff4a38' : '#ffb08a', Math.cos(a) * d, Math.sin(a) * d, 0.12, 0.7);
    }
    half(true);
  } },
  core2: { box: [-0.85, -0.88, 0.82, 0.82], T: 1.4, draw(g, u) {
    g.rotate(0.4);
    const x = 0.24 * sin(u, 2) + 0.04 * sin(u, 7);
    const y = 0.32 * sin(u, 3, 0.15);
    for (let i = 4; i > 0; i--) glow(g, '#ff3a3a', 0.24 * sin(u - i * 0.022, 2), 0.32 * sin(u - i * 0.022, 3, 0.15), 0.2 - i * 0.02, 0.3);
    heart(g, x, y, 0.26);
    disc(g, '#120305', x, y, 0.065); // antimateria: el centro es negro
    circle(g, x, y, 0.07);
    wire(g, '#ffd8cc', 0.012);
    for (const [q, p] of [[0.2, 0], [-0.2, 0.5]]) { // campo que lo sujeta
      g.beginPath();
      g.ellipse(x, y, 0.28, 0.09 + 0.04 * sin(u, 2, p), q, 0, TAU);
      wire(g, '#ff9a8a', 0.009, 0.7);
    }
    if (Math.abs(x) > 0.17) zap(g, x, y, Math.sign(x) * 0.44, y + 0.1, Math.floor(u * 20), 0.06);
    for (const bx of [-0.45, -0.15, 0.15, 0.45]) { // electroimanes por delante
      const gr = g.createLinearGradient(bx - 0.042, 0, bx + 0.042, 0);
      for (const [t, c] of [[0, '#241c1e'], [0.3, '#b3a8aa'], [0.5, '#746a6c'], [1, '#171012']]) gr.addColorStop(t, c);
      g.fillStyle = gr;
      g.fillRect(bx - 0.042, -0.6, 0.084, 1.2);
      g.fillStyle = '#6a452b';
      for (let k = -0.42; k < 0.45; k += 0.28) g.fillRect(bx - 0.055, k - 0.05, 0.11, 0.1);
      g.fillStyle = 'rgba(0,0,0,.45)';
      for (let k = -0.42; k < 0.45; k += 0.28) for (let j = -2; j < 3; j++) g.fillRect(bx - 0.055, k + j * 0.02, 0.11, 0.006);
    }
  } },
  core3: { box: [-0.79, -0.61, 0.8, 0.61], T: 1.2, draw(g, u) {
    g.rotate(-0.3);
    g.beginPath(); // solo entre bobina y bobina
    for (let i = 0; i < COILS; i++) {
      const q = (i / COILS) * TAU;
      const d = (TAU / COILS) * 0.5 - 0.095;
      g.ellipse(0, 0, 0.8, 0.565, 0, q - d, q + d);
      g.ellipse(0, 0, 0.58, 0.365, 0, q + d, q - d, true);
      g.closePath();
    }
    g.save();
    g.clip();
    for (let i = 0; i < 24; i++) glow(g, '#e01f28', Math.cos((i / 24) * TAU) * TOR[0], Math.sin((i / 24) * TAU) * TOR[1], 0.15, 0.55);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 8; k++) { // tres paquetes de plasma con cola
      const a = (u + i / 3 - k * 0.018) * TAU;
      glow(g, k ? '#ff6a4a' : '#ffffff', Math.cos(a) * TOR[0], Math.sin(a) * TOR[1], 0.17 - k * 0.012, 1 - k / 8);
    }
    g.restore();
    heart(g, 0, 0, 0.09 + 0.03 * sin(u, 3), 0.8);
  } },
  core4: { box: [-0.73, -1.24, 0.74, 0.76], T: 1.8, draw(g, u) {
    g.rotate(0.25);
    const k = u * u; // la presión sube y descarga
    for (const [i, y] of [-0.41, 0.01, 0.42].entries()) { // el metal entre zunchos se pone al rojo
      const r = VES((y + 0.84) / 1.68);
      for (const x of [-0.6, -0.2, 0.2, 0.6]) glow(g, k > 0.6 ? '#ff6a3a' : '#e01f28', x * r, y, 0.28, 0.14 + 0.5 * k * (0.7 + 0.3 * sin(u, 4, x + i / 3)));
    }
    glow(g, RED, 0, 0, 0.8, 0.12 + 0.3 * k);
    for (let i = 0; i < 3; i++) if (u > 0.55) { // vapor por las conexiones
      const p = fr(u * 6 + i / 3);
      glow(g, '#d8b0a8', [-0.33, 0.02, 0.35][i], -1 - p * 0.16, 0.08 + p * 0.06, 0.6 * (1 - p));
    }
    const q = 2.4 + 4.4 * Math.min(1, u * 1.08) + 0.06 * sin(u, 12) * u; // aguja del manómetro
    g.beginPath();
    g.moveTo(0, 0.02);
    g.lineTo(Math.cos(q) * 0.105, 0.02 + Math.sin(q) * 0.105);
    wire(g, '#a01414', 0.018);
    disc(g, '#1c1a18', 0, 0.02, 0.022);
  } },
  core5: { box: [-0.61, -0.71, 0.61, 0.68], T: 2, draw(g, u) {
    const f = Math.floor(u * 16);
    for (let i = 0; i < 3; i++) {
      const [x, y] = [TRI[i][0] * 0.66, TRI[i][1] * 0.66];
      glow(g, '#ff6a4a', x, y, 0.12, 0.7);
      if (hash(f, i) > 0.4) zap(g, 0, 0.08, x, y, f + i * 5, 0.08);
    }
    glow(g, '#e01f34', 0, 0.1, 0.62, 0.35 + 0.2 * sin(u, 2));
    glow(g, '#ffd0c0', 0, 0.12, 0.2, 0.55 + 0.35 * sin(u, 2));
    for (const [i, [x, y, , h, q]] of SHARDS.entries()) { // brillo que recorre cada arista
      const p = fr(u + i / 5);
      const t = (p - 0.5) * 1.7 * h;
      glow(g, '#fff0ea', x - Math.sin(q) * -t, y + Math.cos(q) * t, 0.07, Math.sin(p * Math.PI) ** 3);
    }
  } },
};
