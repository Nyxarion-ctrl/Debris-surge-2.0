// AURORA PRISM · una entidad de luz que vive dentro de un cristal.
//
// Nadie la fabricó. Lo que se mueve dentro del prisma es ella; el cristal es su cuerpo y la cortina
// boreal que la rodea, su aliento.
//   prisma     talla real: mesa, estrella y corona, cada faceta con su plano de luz
//   espectro   la luz entra blanca y sale partida en colores hacia abajo
//   hermanas   dos esquirlas grandes y dos menores, sin nada que las sujete
//   velo       dos coronas de aurora que giran al revés (sustituyen a cualquier aro)
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, light, turn, wire, within } from './tech.js';

const spectrum = (c) => [mix(c.a, '#ffffff', 0.45), c.a, c.a, '#38bdf8', '#8b7cf6', c.b, c.b];
// color del espectro en k (0 punta → 1 raíz)
function hue(c, k) {
  const S = spectrum(c);
  const f = Math.max(0, Math.min(0.9999, k)) * (S.length - 1);
  const i = Math.floor(f);
  return mix(S[i], S[i + 1], f - i);
}
const LX = -0.55; // de dónde viene la luz
const LY = -0.83;

// Gema tallada. O: contorno · in: tamaño de la mesa · (mx, my): su centro · y0, y1: tramo del espectro
function gem(g, c, O, inn, mx, my, y0, y1, w = 0.03) {
  const n = O.length / 2;
  const at = (i) => [O[(i % n) * 2], O[(i % n) * 2 + 1]];
  // la mesa va girada medio paso: entre las dos salen triángulos, como en una talla real
  const T = Array.from({ length: n }, (_, i) => {
    const [ax, ay] = at(i);
    const [bx, by] = at(i + 1);
    return [mx + ((ax + bx) / 2 - mx) * inn, my + ((ay + by) / 2 - my) * inn];
  });
  poly(g, O);
  g.fillStyle = '#0b1030';
  g.fill();
  const facet = (p, dark) => {
    const x = (p[0] + p[2] + p[4]) / 3;
    const y = (p[1] + p[3] + p[5]) / 3;
    const d = Math.hypot(x - mx, y - my) || 1;
    const lit = ((x - mx) * LX + (y - my) * LY) / d; // −1 en sombra → 1 de cara a la luz
    const h = hue(c, (y - y0) / (y1 - y0));
    const base = lit > 0 ? mix(h, '#ffffff', lit * 0.42) : mix(h, '#0b1030', -lit * 0.55);
    poly(g, p);
    g.fillStyle = lin(g, p[0], p[1], x, y + 0.02, [[0, mix(base, '#ffffff', 0.18)], [1, mix(base, '#0b1030', dark)]]);
    g.fill();
  };
  for (let i = 0; i < n; i++) {
    facet([...at(i), ...at(i + 1), ...T[i]], 0.16);
    facet([...at(i + 1), ...T[i], ...T[(i + 1) % n]], 0.36);
  }
  // mesa: ventana honda hacia dentro
  poly(g, T.flat());
  g.fillStyle = rad(g, mx, my, inn * Math.abs(y1 - y0) * 0.62, [[0, mix(hue(c, 0.45), '#0b1030', 0.45)], [0.55, mix(hue(c, 0.6), '#0b1030', 0.72)], [1, '#0a0d2b']]);
  g.fill();
  // aristas: hilo claro en las que miran a la luz
  const L = [];
  for (let i = 0; i < n; i++) L.push([...at(i), ...T[i], ...at(i + 1)], [...T[i], ...T[(i + 1) % n]]);
  g.lineJoin = 'round';
  wire(g, L, '#ffffff', w * 0.32, 0.6);
  poly(g, O);
  g.strokeStyle = lin(g, -0.5, y0, 0.5, y1, [[0, '#ffffff'], [0.45, rgba('#e0fbff', 0.9)], [1, mix(c.b, '#ffffff', 0.5)]]);
  g.lineWidth = w;
  g.stroke();
  return T;
}

const BODY = [0, -1.6, 0.36, -0.98, 0.6, -0.3, 0.55, 0.36, 0.3, 0.96, 0, 1.36, -0.3, 0.96, -0.55, 0.36, -0.6, -0.3, -0.36, -0.98];
const SIDE = [0, -0.86, 0.2, -0.42, 0.26, 0.04, 0.16, 0.5, 0, 0.78, -0.16, 0.5, -0.24, 0.04, -0.17, -0.42];
const MINI = [0, -0.4, 0.11, -0.14, 0.1, 0.16, 0, 0.38, -0.1, 0.16, -0.11, -0.14];
const place = (g, x, y, r, k, f) => {
  g.save();
  g.translate(x, y);
  g.rotate(r);
  g.scale(k, k);
  f();
  g.restore();
};

export function auroraDraw(g, c) {
  // brotes de la raíz, por detrás del prisma
  for (const [x, y, r, k] of [[-0.34, 1.08, 0.62, 0.92], [0.34, 1.08, -0.62, 0.92], [-0.52, 0.72, 0.95, 0.72], [0.52, 0.72, -0.95, 0.72], [-0.42, -0.98, -0.55, 0.62], [0.42, -0.98, 0.55, 0.62]]) {
    place(g, x, y, r + (y > 0 ? Math.PI : 0), k, () => gem(g, c, MINI, 0.42, -0.015, -0.03, y > 0 ? 1.4 : -0.5, y > 0 ? -0.5 : 1.6, 0.03));
  }
  // hermanas mayores (abiertas como alas) y menores
  for (const s of [-1, 1]) {
    place(g, s * 1.08, 0.12, s * 0.2, 1, () => {
      gem(g, c, SIDE.map((v, i) => (i % 2 ? v : v * s)), 0.4, 0, -0.06, -0.95, 0.95, 0.028);
      light(g, s < 0 ? c.a : c.b, 0.014, (q) => {
        q.moveTo(0, -0.34);
        q.lineTo(0, 0.24);
      });
    });
  }
  const T = gem(g, c, BODY, 0.52, 0, -0.1, -1.6, 1.36, 0.034);
  within(g, T.flat(), () => {
    // la luz entra blanca por la punta y se parte: seis hojas de color que se abren hacia la raíz
    g.globalCompositeOperation = 'lighter';
    const C = ['#f87171', '#fbbf24', '#4ade80', '#22d3ee', '#818cf8', '#e879f9'];
    C.forEach((col, i) => {
      const a = -0.3 + i * 0.1;
      const b = a + 0.1;
      poly(g, [0, -0.62, a * 1.5, 0.9, b * 1.5, 0.9]);
      g.fillStyle = lin(g, 0, -0.5, 0, 0.72, [[0, rgba(col, 0)], [0.45, rgba(col, 0.2)], [1, rgba(col, 0.62)]]);
      g.fill();
    });
    g.globalCompositeOperation = 'source-over';
  });
  light(g, '#ccfbf1', 0.012, (q) => { // el rayo que entra
    q.moveTo(0, -1.42);
    q.lineTo(0, -0.62);
  });
  // brillos de talla: dos reflejos nítidos sobre las facetas de la luz
  poly(g, [-0.3, -0.92, -0.1, -1.2, -0.07, -1.02, -0.3, -0.62]);
  g.fillStyle = 'rgba(255,255,255,.5)';
  g.fill();
  poly(g, [-0.5, -0.22, -0.4, -0.44, -0.39, 0.02, -0.47, 0.2]);
  g.fillStyle = 'rgba(255,255,255,.34)';
  g.fill();
}

// ─── Velo: corona de aurora boreal (una imagen girada; dos copias al revés se entrelazan) ───
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const VEIL = [-2.62, -2.62, 5.24, 5.24];
function veil(g, c) {
  g.globalCompositeOperation = 'lighter';
  const N = 132;
  const wave = (a) => 1.88 + 0.14 * Math.sin(a * 3 + 0.4) + 0.08 * Math.sin(a * 7 + 1.7);
  for (let i = 0; i < N; i++) { // rayos: nacen nítidos en la cinta y se deshacen hacia fuera
    const a = (i / N) * TAU;
    const b = ((i + 1) / N) * TAU;
    const n = 0.5 + 0.28 * Math.sin(i * 1.9) + 0.22 * Math.sin(i * 0.83 + 2);
    const gate = Math.max(0, 0.55 + 0.45 * Math.sin(a * 2 + 0.6) + 0.35 * Math.sin(a * 5));
    if (gate < 0.12) continue;
    const r0 = wave(a);
    const r1 = Math.min(2.6, r0 + (0.3 + n * 0.45) * gate);
    const k = 0.5 + 0.5 * Math.sin(a - 0.7);
    const col = k < 0.5 ? mix(c.a, '#38bdf8', k * 1.2) : mix('#8b8cf5', c.b, (k - 0.5) * 2.4);
    const al = gate * (0.65 + 0.35 * n);
    const co = Math.cos((a + b) / 2);
    const si = Math.sin((a + b) / 2);
    g.fillStyle = lin(g, co * r0, si * r0, co * r1, si * r1, [[0, rgba(col, 0.62 * al)], [0.3, rgba(col, 0.3 * al)], [1, rgba(col, 0)]]);
    // cuñas pegadas unas a otras: sin huecos ni rayas
    const q = wave(b);
    poly(g, [Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(b) * q, Math.sin(b) * q, Math.cos(b) * r1, Math.sin(b) * r1, Math.cos(a) * r1, Math.sin(a) * r1]);
    g.fill();
  }
  // la cinta: el borde de abajo de la cortina, brillante
  for (const [w, al] of [[0.09, 0.14], [0.022, 0.6]]) {
    g.lineWidth = w;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const b = ((i + 1.15) / N) * TAU;
      const gate = Math.max(0, 0.55 + 0.45 * Math.sin(a * 2 + 0.6) + 0.35 * Math.sin(a * 5));
      const k = 0.5 + 0.5 * Math.sin(a - 0.7);
      g.strokeStyle = rgba(mix(mix(c.a, c.b, k), '#ffffff', w < 0.05 ? 0.4 : 0), Math.min(1, al * gate));
      g.beginPath();
      g.moveTo(Math.cos(a) * wave(a), Math.sin(a) * wave(a));
      g.lineTo(Math.cos(b) * wave(b), Math.sin(b) * wave(b));
      g.stroke();
    }
  }
}
// celular: las dos coronas cruzadas van en una sola imagen (mismo dibujo, la mitad de pintura)
function veil2(g, c) {
  veil(g, c);
  g.rotate(2.1);
  g.globalAlpha = 0.6;
  veil(g, c);
}
export function auroraVeil(g, c, t) {
  const m = g.getTransform();
  const ppu = Math.min(40, Math.hypot(m.a, m.b)); // es luz difusa: no necesita más píxeles
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.85 + 0.15 * Math.sin(t * 0.9);
  if (TOUCH) turn(g, m, t * 0.16, 'aveil2', c, ppu, VEIL, veil2);
  else {
    turn(g, m, t * 0.16, 'aveil', c, ppu, VEIL, veil);
    g.globalAlpha = 0.5 + 0.2 * Math.sin(t * 0.7 + 2);
    turn(g, m, 2.1 - t * 0.11, 'aveil', c, ppu, VEIL, veil);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// ─── Viva: la entidad se enrosca dentro del prisma, late y sus esquirlas la orbitan ───
const SPIRIT = [-0.5, -0.5, 1, 1];
function spirit(g, c) { // tres hebras de luz que se persiguen
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  [c.a, '#7dd3fc', c.b].forEach((col, i) => {
    const a = (i / 3) * TAU;
    for (const [w, al, q] of [[0.13, 0.14, col], [0.055, 0.5, col], [0.018, 0.95, mix(col, '#ffffff', 0.7)]]) {
      g.strokeStyle = rgba(q, al);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.05, Math.sin(a) * 0.05);
      g.bezierCurveTo(Math.cos(a + 0.5) * 0.22, Math.sin(a + 0.5) * 0.22, Math.cos(a + 1.5) * 0.36, Math.sin(a + 1.5) * 0.36, Math.cos(a + 2.5) * 0.4, Math.sin(a + 2.5) * 0.4);
      g.stroke();
    }
  });
  g.fillStyle = rad(g, 0, 0, 0.2, [[0, '#ffffff'], [0.35, 'rgba(236,254,255,.85)'], [1, 'rgba(236,254,255,0)']]);
  g.fillRect(-0.2, -0.2, 0.4, 0.4);
}
const CHIP = [-0.13, -0.24, 0.26, 0.48];
const chip = (g, c) => gem(g, c, [0, -0.22, 0.11, -0.03, 0, 0.22, -0.11, -0.03], 0.45, 0, -0.02, -0.22, 0.22, 0.022);

export function auroraLive(g, c, t, o) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const boost = o.boost ?? 0;
  const beat = Math.max(0, Math.sin(t * 2.6)) ** 6; // un latido, una pausa
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.35 + 0.4 * beat + boost * 0.2;
  g.drawImage(glowDot(beat > 0.5 ? '#e0fbff' : c.a), -0.62, -0.72, 1.24, 1.24);
  // la entidad (con dos heridas se apaga a ratos)
  g.globalAlpha = (o.dmg ?? 0) >= 2 && Math.sin(t * 11) + Math.sin(t * 27) < -0.6 ? 0.3 : 0.95;
  g.transform(0.72, 0, 0, 1.12, 0, -0.1);
  const q = g.getTransform();
  turn(g, q, t * (0.9 + boost * 2.2), 'aspirit', c, ppu, SPIRIT, spirit);
  g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  // la luz baja por el prisma, de la punta a la raíz
  const p = (t * 0.42) % 1;
  g.globalAlpha = 0.85 * Math.sin(p * Math.PI);
  g.drawImage(glowDot('#f0fdfa'), -0.17, -1.6 + p * 2.8 - 0.17, 0.34, 0.34);
  // cuatro esquirlas en órbita; con la habilidad se alinean y apuntan hacia fuera
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 4; i++) {
    const a = t * (0.75 + boost * 0.9) + (i / 4) * TAU;
    const s = Math.sin(a);
    g.globalAlpha = 0.7 + 0.3 * s;
    const x = Math.cos(a) * 1.62;
    const y = s * (0.62 + boost * 0.95) + 0.08;
    turn(g, m, boost > 0.3 ? Math.atan2(y, x) + Math.PI / 2 : Math.cos(a) * 0.5, 'achip', c, ppu, CHIP, chip, x, y);
  }
  g.globalAlpha = 1;
}
