// SOLAR NOVA · una estrella con dueño (2189).
//
// Una FLOR de luz: ocho pétalos de vidrio solar que flotan alrededor de una estrella en miniatura,
// cuatro grandes y cuatro pequeños. Nada los sujeta: los mantiene abiertos la propia estrella.
//   pétalos   dos planos de vidrio ámbar con canto cerámico; la luz los recorre hacia fuera
//   aro       cerámica lisa partida en cuatro, con la luz entre los tramos
//   estrella  plasma que gira en dos capas
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, both, light, edge, turn, seam, inset, wire, hexes, glass, within } from './tech.js';

const BIG = [0, -0.92, 0.31, -1.2, 0.22, -1.94, 0, -2.26];
const SMALL = [0, -0.92, 0.21, -1.12, 0.14, -1.56, 0, -1.76];

function petal(g, c, P, col) {
  const top = P[7];
  both(g, (s) => {
    // media hoja: la izquierda recibe la luz
    poly(g, P);
    g.fillStyle = lin(g, 0, P[1], 0.1, top, s < 0 ? [[0, '#fff3c9'], [0.3, col], [0.75, mix(col, '#4a1703', 0.5)], [1, '#fff0bd']] : [[0, mix(col, '#ffffff', 0.25)], [0.35, mix(col, '#4a1703', 0.45)], [0.8, mix(col, '#2a0c02', 0.72)], [1, col]]);
    g.fill();
    // canto cerámico
    g.strokeStyle = s < 0 ? '#fffaf0' : '#d9c7a6';
    g.lineWidth = 0.035;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(P[0], P[1]);
    g.lineTo(P[2], P[3]);
    g.lineTo(P[4], P[5]);
    g.lineTo(P[6], P[7]);
    g.stroke();
  });
  poly(g, [...P, -P[4], P[5], -P[2], P[3]]);
  g.save();
  g.strokeStyle = 'rgba(26,10,2,.6)';
  g.lineWidth = 0.012;
  g.stroke();
  g.restore();
  // celdas que beben la luz, marco interior y tres cortes
  within(g, [...P, -P[4], P[5], -P[2], P[3]], () => {
    hexes(g, -0.35, top, 0.35, P[1], 0.055, 'rgba(255,240,200,.34)', 0.008);
    const k = P === BIG ? [0.3, 0.5, 0.7] : [0.42];
    seam(g, k.map((f) => {
      const y = P[1] + (top - P[1]) * f;
      return [-0.35, y + 0.1, 0, y, 0.35, y + 0.1];
    }), 0.012, 0.55, 0.35);
    // pestaña de luz en la raíz
    poly(g, [0, P[1], 0.12, P[1] - 0.1, 0, P[1] - 0.17, -0.12, P[1] - 0.1]);
    g.fillStyle = 'rgba(255,250,230,.8)';
    g.fill();
  });
  // nervio de luz: el único dibujo
  light(g, '#fde68a', 0.014, (q) => {
    q.moveTo(0, P[1] - 0.1);
    q.lineTo(0, top + 0.14);
  });
  // faceta de la punta, tallada como una gema
  poly(g, [0, top, P[4], P[5], 0, P[5] + 0.16, -P[4], P[5]]);
  g.fillStyle = 'rgba(255,250,230,.38)';
  g.fill();
}

// Cabina propia: un SOL NACIENTE. Abanico de vidrio dorado engastado en el aro, con sus rayos por
// montantes; gira con la nave
function sunrise(g, c) {
  const fan = (r) => (q) => {
    q.beginPath();
    q.arc(0, -0.8, r, Math.PI, 0);
    q.lineTo(r * 0.72, -0.72);
    q.quadraticCurveTo(0, -0.82, -r * 0.72, -0.72);
    q.closePath();
  };
  fan(0.27)(g);
  g.fillStyle = lin(g, -0.25, -1.05, 0.25, -0.75, [[0, '#ffffff'], [0.45, '#f3d48c'], [1, '#7a4a12']]);
  g.fill();
  edge(g, 0.014, 0.8);
  glass(g, c.b, fan(0.215), -1.02, -0.72, 0.25);
  edge(g, 0.011, 0.8);
  g.save();
  fan(0.215)(g);
  g.clip();
  const L = [];
  for (let i = 1; i < 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    L.push([Math.cos(a) * 0.085, -0.8 + Math.sin(a) * 0.085, Math.cos(a) * 0.23, -0.8 + Math.sin(a) * 0.23]);
  }
  wire(g, L, '#fff3c9', 0.013, 0.9);
  g.beginPath();
  g.arc(0, -0.8, 0.085, 0, TAU);
  g.fillStyle = rad(g, 0, -0.8, 0.085, [[0, '#fffbeb'], [0.5, c.a], [1, c.b]]);
  g.fill();
  // reflejo en la primera mitad del abanico
  g.beginPath();
  g.arc(0, -0.8, 0.2, Math.PI * 1.1, Math.PI * 1.42);
  g.arc(0, -0.8, 0.15, Math.PI * 1.42, Math.PI * 1.1, true);
  g.closePath();
  g.fillStyle = 'rgba(255,253,240,.6)';
  g.fill();
  g.restore();
}
// los otros tres puntos del aro: disipadores de luz
function vane(g, c) {
  poly(g, [-0.13, -0.82, -0.09, -1.02, 0, -1.08, 0.09, -1.02, 0.13, -0.82]);
  g.fillStyle = lin(g, -0.13, -1.05, 0.13, -0.82, [[0, '#fff6dc'], [0.5, '#c99542'], [1, '#54290a']]);
  g.fill();
  edge(g, 0.012, 0.8);
  inset(g, [-0.075, -0.85, -0.055, -0.99, 0.055, -0.99, 0.075, -0.85], '#5a2608', '#1c0a02');
  wire(g, [[-0.055, -0.88, 0.055, -0.88], [-0.05, -0.92, 0.05, -0.92], [-0.045, -0.96, 0.045, -0.96]], c.a, 0.016, 1);
}

export function novaDraw(g, c) {
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU + TAU / 16);
    petal(g, c, i % 2 ? SMALL : BIG, i % 2 ? c.b : c.a);
    g.restore();
  }
  // aro: cuatro tramos lisos de dos planos
  for (let i = 0; i < 4; i++) {
    const m = (i / 4) * TAU + TAU / 16;
    const h = 0.68;
    const band = (r0, r1) => {
      g.beginPath();
      g.arc(0, 0, r1, m - h, m + h);
      g.arc(0, 0, r0, m + h, m - h, true);
      g.closePath();
    };
    band(0.68, 0.85);
    g.fillStyle = lin(g, -0.6, -0.7, 0.6, 0.7, [[0, '#e3c07a'], [0.5, '#9a6420'], [1, '#4a2408']]);
    g.fill();
    band(0.68, 0.76);
    g.fillStyle = lin(g, -0.6, -0.7, 0.6, 0.7, [[0, '#ffffff'], [0.5, '#fbe6b4'], [1, '#c08a3a']]);
    g.fill();
    band(0.68, 0.85);
    edge(g, 0.014, 0.6);
  }
  // escala del aro y remaches de luz (cristales, no tornillos)
  const T = [];
  for (let k = 0; k < 64; k++) {
    const a = ((k + 0.5) / 64) * TAU;
    const r = k % 4 ? 0.815 : 0.785;
    T.push([Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 0.838, Math.sin(a) * 0.838]);
  }
  wire(g, T, '#3b1704', 0.012, 0.65);
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i / 4) * TAU);
    if (i) vane(g, c);
    else sunrise(g, c);
    g.restore();
  }
  // estrella
  g.beginPath();
  g.arc(0, 0, 0.61, 0, TAU);
  g.fillStyle = rad(g, 0, 0, 0.61, [[0, '#fff7dc'], [0.3, '#ffe08a'], [0.6, c.a], [0.88, c.b], [1, '#7c2d12']]);
  g.fill();
}

// ─── Vivo: dos capas de plasma que giran al revés, la luz que sale por los nervios y la corona ───
const STAR = [-0.6, -0.6, 1.2, 1.2];
function plasma(g, c) {
  g.beginPath();
  g.arc(0, 0, 0.59, 0, TAU);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    for (const [w, al] of [[0.1, 0.12], [0.04, 0.35]]) {
      g.strokeStyle = rgba(i % 2 ? '#fffbeb' : c.b, al);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.12, Math.sin(a) * 0.12);
      g.quadraticCurveTo(Math.cos(a + 0.7) * 0.34, Math.sin(a + 0.7) * 0.34, Math.cos(a + 1.7) * 0.58, Math.sin(a + 1.7) * 0.58);
      g.stroke();
    }
  }
}
const FLARE = [-1.05, -1.05, 2.1, 2.1];
function flares(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    for (const [w, al, col] of [[0.09, 0.18, c.b], [0.03, 0.8, '#fff3c4']]) {
      g.strokeStyle = rgba(col, al);
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6);
      g.bezierCurveTo(Math.cos(a + 0.1) * 1.05, Math.sin(a + 0.1) * 1.05, Math.cos(a + 0.6) * 1.05, Math.sin(a + 0.6) * 1.05, Math.cos(a + 0.75) * 0.6, Math.sin(a + 0.75) * 0.6);
      g.stroke();
    }
  }
}
export function novaLive(g, c, t, o) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const boost = o.boost ?? 0;
  g.globalCompositeOperation = 'lighter';
  turn(g, m, t * 0.7, 'plasma', c, ppu, STAR, plasma);
  turn(g, m, -t * 1.1, 'plasma', c, ppu, STAR, plasma);
  g.globalAlpha = 0.55 + 0.3 * Math.sin(t * 1.9);
  turn(g, m, -t * 0.5, 'flares', c, ppu, FLARE, flares);
  // la luz viaja del aro a la punta de los pétalos grandes (gira con la nave: t × 0,25)
  const f = (t * 0.6) % 1;
  const r = 1 + f * 1.1;
  g.globalAlpha = Math.sin(f * Math.PI);
  for (let i = 0; i < 4; i++) {
    const a = t * 0.25 + ((i * 2 + 0.5) / 8) * TAU;
    g.drawImage(glowDot('#fff3c4'), Math.sin(a) * r - 0.2, -Math.cos(a) * r - 0.2, 0.4, 0.4);
  }
  const z = 0.5 + boost * 0.35 + 0.04 * Math.sin(t * 3);
  g.globalAlpha = 0.55;
  g.drawImage(glowDot('#fffbeb'), -z, -z, z * 2, z * 2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// Heliostatos: doce espejos sueltos que giran al revés, por debajo de los pétalos
const MIRROR = [-1.5, -1.5, 3, 3];
function mirrors(g, c) {
  for (let i = 0; i < 12; i++) {
    g.save();
    g.rotate((i / 12) * TAU);
    poly(g, [0, -1.46, 0.075, -1.36, 0, -1.29, -0.075, -1.36]);
    g.fillStyle = lin(g, -0.07, -1.45, 0.07, -1.3, [[0, '#ffffff'], [0.4, c.a], [1, mix(c.b, '#2a0c02', 0.5)]]);
    g.fill();
    edge(g, 0.01, 0.7);
    g.restore();
  }
  g.strokeStyle = rgba(c.a, 0.28);
  g.lineWidth = 0.012;
  g.beginPath();
  g.arc(0, 0, 1.375, 0, TAU);
  g.stroke();
}

// Corona: rayos finos que salen entre los pétalos (una imagen girada)
const CORONA = [-2.75, -2.75, 5.5, 5.5];
function corona(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * TAU);
    const L = i % 2 ? 2.4 : 2.75;
    g.fillStyle = lin(g, 0, -1.4, 0, -L, [[0, rgba(c.b, 0)], [0.3, rgba(c.a, 0.3)], [1, rgba(c.b, 0)]]);
    poly(g, [-0.035, -1.4, 0, -L, 0.035, -1.4]);
    g.fill();
    g.restore();
  }
}
export function novaCorona(g, c, t) {
  const m = g.getTransform();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.75 + 0.2 * Math.sin(t * 2.2);
  turn(g, m, t * 0.12, 'corona', c, Math.min(40, Math.hypot(m.a, m.b)), CORONA, corona);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  turn(g, m, -t * 0.35, 'nmirror', c, Math.hypot(m.a, m.b), MIRROR, mirrors);
}
