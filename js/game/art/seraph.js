// SERAPH ASCENDANT · entidad astral (2241). La única mítica.
//
// Las seis alas van aparte (art/ships.js · seraphWings) y no han cambiado. Aquí están el cuerpo,
// el corazón y el halo:
//   coraza    oro en dos planos sobre un fondo violeta de cielo, con láminas que se montan
//   yelmo     sin rostro: un solo ojo de luz y una corona de siete puntas
//   corazón   una estrella viva engastada en cuatro garras
//   halo      dos coronas que giran al revés: la de los siete sellos y la de plumas
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, both, light, edge, turn, seam, wire, within } from './tech.js';

const LIT = ['#fffdf3', '#ffe9a8', '#e9a92c'];
const DIM = ['#f2b93d', '#b06a10', '#5a2c06'];
// placa de oro de dos planos con su canto claro
function gold(g, out, inner, s, y0, y1) {
  const dark = s < 0 ? 0 : 0.14;
  const T = (L) => L.map((q, i) => [i / 2, mix(q, '#2a1030', dark)]);
  poly(g, out);
  g.fillStyle = lin(g, 0, y0, 0.12, y1, T(DIM));
  g.fill();
  within(g, out, () => {
    poly(g, inner);
    g.fillStyle = lin(g, 0, y0, 0.12, y1, T(LIT));
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = 0.011;
    g.stroke();
  });
  poly(g, out);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(66,28,6,.85)';
  g.lineWidth = 0.016;
  g.stroke();
}

export function seraphDraw(g, c) {
  // gloria: láminas de luz finas que salen de detrás del pecho
  for (let k = 0; k < 24; k++) {
    g.save();
    g.translate(0, -0.13);
    g.rotate((k / 24) * TAU);
    const L = k % 3 ? 0.68 : 0.92;
    poly(g, [-0.03, -0.3, 0, -L, 0.03, -0.3]);
    g.fillStyle = lin(g, 0, -0.3, 0, -L, [[0, rgba(k % 3 ? c.b : '#fff3c4', 0.75)], [1, rgba(k % 3 ? c.b : c.a, 0)]]);
    g.fill();
    g.restore();
  }
  // manto: cuatro láminas que se montan hacia la punta de la lanza
  for (let k = 3; k >= 0; k--) {
    const y = 0.3 + k * 0.19;
    const w = 0.24 - k * 0.045;
    both(g, (s) => gold(g, [0, y - 0.16, w * 0.85, y - 0.12, w, y + 0.05, w * 0.42, y + 0.2, 0, y + 0.36], [0, y - 0.16, w * 0.5, y - 0.13, w * 0.52, y + 0.05, 0, y + 0.28], s, y - 0.16, y + 0.34));
    light(g, k % 2 ? c.b : c.a, 0.007, (q) => {
      q.moveTo(-w * 0.42, y + 0.2);
      q.lineTo(0, y + 0.36);
      q.lineTo(w * 0.42, y + 0.2);
    });
  }
  poly(g, [0, 0.98, 0.045, 1.14, 0, 1.44, -0.045, 1.14]); // punta de la lanza: luz sólida
  g.fillStyle = lin(g, -0.04, 1, 0.04, 1.44, [[0, '#ffffff'], [0.5, c.b], [1, rgba(c.b, 0.3)]]);
  g.fill();
  // hombreras: tres láminas en abanico donde nacen las alas
  both(g, (s) => {
    for (let k = 2; k >= 0; k--) {
      const y = -0.52 + k * 0.17;
      const x = 0.6 - k * 0.06;
      gold(g, [0.14, y - 0.06, x - 0.18, y - 0.16, x + 0.08, y - 0.2, x - 0.03, y + 0.02, x - 0.16, y + 0.17, 0.16, y + 0.2], [0.14, y - 0.06, x - 0.18, y - 0.16, x + 0.08, y - 0.2, x - 0.13, y - 0.02, 0.16, y + 0.06], s, y - 0.2, y + 0.2);
    }
    g.beginPath();
    g.arc(0.43, -0.53, 0.032, 0, TAU);
    g.fillStyle = c.b;
    g.fill();
    edge(g, 0.012, 0.6);
  });
  // coraza: fondo de cielo violeta y dos placas que lo dejan ver por el centro
  const C = [0, -0.78, 0.2, -0.62, 0.32, -0.2, 0.25, 0.16, 0.1, 0.44, 0, 0.52, -0.1, 0.44, -0.25, 0.16, -0.32, -0.2, -0.2, -0.62];
  poly(g, C);
  g.fillStyle = rad(g, 0, -0.13, 0.6, [[0, '#6b21a8'], [0.45, '#2e1065'], [1, '#12041f']]);
  g.fill();
  edge(g, 0.03, 0.7);
  both(g, (s) => {
    gold(g, [0.05, -0.74, 0.19, -0.6, 0.31, -0.2, 0.24, 0.15, 0.1, 0.42, 0.05, 0.3, 0.2, 0.02, 0.24, -0.14, 0.14, -0.4, 0.05, -0.52], [0.05, -0.74, 0.19, -0.6, 0.31, -0.2, 0.27, -0.16, 0.165, -0.44, 0.05, -0.6], s, -0.74, 0.42);
    seam(g, [[0.235, -0.36, 0.17, -0.3], [0.29, -0.06, 0.225, -0.08], [0.2, 0.2, 0.15, 0.13]], 0.01, 0.6, 0.6);
    // filigrana grabada
    wire(g, [[0.12, -0.6, 0.18, -0.48, 0.2, -0.38], [0.27, 0.0, 0.23, 0.1, 0.16, 0.24]], '#7a3d08', 0.01, 0.8);
  });
  // yelmo: dos planos, cresta y un solo ojo de luz
  both(g, (s) => gold(g, [0, -1.24, 0.075, -1.12, 0.15, -0.92, 0.13, -0.72, 0, -0.62], [0, -1.24, 0.045, -1.1, 0.07, -0.9, 0, -0.66], s, -1.24, -0.62));
  // corona: siete puntas con su gema
  for (let k = -3; k <= 3; k++) {
    g.save();
    g.translate(0, -0.96);
    g.rotate(k * 0.27);
    const L = 0.5 - Math.abs(k) * 0.065;
    poly(g, [-0.032, -0.14, 0, -L, 0, -0.14]);
    g.fillStyle = '#fffbeb';
    g.fill();
    poly(g, [0.032, -0.14, 0, -L, 0, -0.14]);
    g.fillStyle = '#c47f14';
    g.fill();
    g.beginPath();
    g.arc(0, -L * 0.62, k ? 0.018 : 0.026, 0, TAU);
    g.fillStyle = k % 2 ? c.b : '#ffffff';
    g.fill();
    g.restore();
  }
  poly(g, [0, -1.0, 0.045, -0.9, 0, -0.78, -0.045, -0.9]);
  g.fillStyle = '#1a0830';
  g.fill();
  light(g, c.b, 0.014, (q) => {
    q.moveTo(0, -0.96);
    q.lineTo(0, -0.82);
  });
  // engaste del corazón: marco en rombo biselado y cuatro garras
  const S = [0, -0.5, 0.25, -0.13, 0, 0.26, -0.25, -0.13];
  poly(g, S);
  g.fillStyle = rad(g, 0, -0.13, 0.34, [[0, mix(c.b, '#ffffff', 0.55)], [0.45, c.b], [0.8, '#7e22ce'], [1, '#2e0a4a']]);
  g.fill();
  // tallado: la gema parte la luz en ocho planos
  for (const [p, a] of [[[0, -0.5, 0, -0.13, -0.25, -0.13], 0.34], [[0, -0.5, 0.25, -0.13, 0, -0.13], 0.1], [[0, 0.26, 0, -0.13, 0.25, -0.13], -0.34], [[0, 0.26, -0.25, -0.13, 0, -0.13], -0.12]]) {
    poly(g, p);
    g.fillStyle = a > 0 ? `rgba(255,255,255,${a})` : `rgba(30,6,60,${-a})`;
    g.fill();
  }
  poly(g, S);
  g.lineJoin = 'miter';
  g.strokeStyle = '#5a2c06';
  g.lineWidth = 0.075;
  g.stroke();
  g.strokeStyle = lin(g, -0.25, -0.5, 0.25, 0.26, [[0, '#fffdf3'], [0.5, '#f5c542'], [1, '#9a5a0c']]);
  g.lineWidth = 0.045;
  g.stroke();
  for (const [x, y] of [[0, -0.5], [0.25, -0.13], [0, 0.26], [-0.25, -0.13]]) {
    poly(g, [x, y - 0.055, x + 0.04, y, x, y + 0.055, x - 0.04, y]);
    g.fillStyle = '#fffbeb';
    g.fill();
    edge(g, 0.01, 0.6);
  }
}

// ─── Halo: visto en perspectiva, dos coronas que giran al revés ───
const RING = [-1.2, -1.2, 2.4, 2.4];
function seals(g, c) { // corona mayor: aro doble grabado con los siete sellos (las siete estrellas)
  for (const [r, w, col, a] of [[1.02, 0.2, c.a, 0.14], [1.08, 0.05, '#fff3c4', 0.95], [0.9, 0.028, c.a, 0.9]]) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.strokeStyle = rgba(col, a);
    g.lineWidth = w;
    g.stroke();
  }
  const L = [];
  for (let i = 0; i < 84; i++) {
    if (i % 12 < 2 || i % 12 > 10) continue;
    const a = (i / 84) * TAU;
    const r = i % 2 ? 0.96 : 0.93;
    L.push([Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 1.05, Math.sin(a) * 1.05]);
  }
  wire(g, L, '#fffbeb', 0.02, 0.85);
  for (let i = 0; i < 7; i++) {
    g.save();
    g.rotate((i / 7) * TAU);
    g.translate(0.99, 0);
    poly(g, [-0.17, 0, 0, -0.1, 0.17, 0, 0, 0.1]);
    g.fillStyle = rgba(c.b, 0.95);
    g.fill();
    g.strokeStyle = '#fffbeb';
    g.lineWidth = 0.022;
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 0.045, 0, TAU);
    g.fillStyle = '#ffffff';
    g.fill();
    g.restore();
  }
}
function plumes(g, c) { // corona menor: veintiuna plumas de luz tumbadas en el sentido del giro
  for (let i = 0; i < 21; i++) {
    g.save();
    g.rotate((i / 21) * TAU);
    g.beginPath();
    g.moveTo(0.62, -0.02);
    g.quadraticCurveTo(0.86, 0.02, 0.98, 0.3);
    g.quadraticCurveTo(0.74, 0.22, 0.62, -0.02);
    g.fillStyle = lin(g, 0.62, 0, 0.96, 0.28, [[0, '#fffbeb'], [1, rgba(i % 3 ? c.a : c.b, 0.15)]]);
    g.fill();
    g.restore();
  }
}
const M2 = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
export function seraphHalo(g, c, t) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  // matriz aplastada: el halo se ve tumbado sobre la cabeza
  const flat = (y, k) => {
    M2.a = m.a;
    M2.b = m.b;
    M2.c = m.c * k;
    M2.d = m.d * k;
    M2.e = m.c * y + m.e;
    M2.f = m.d * y + m.f;
    g.setTransform(M2.a, M2.b, M2.c, M2.d, M2.e, M2.f);
  };
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.6;
  g.drawImage(glowDot(c.a), -1.2, -2.38, 2.4, 0.86);
  // gloria: gira despacio por detrás de las alas
  g.globalAlpha = 0.6 + 0.2 * Math.sin(t * 1.3);
  turn(g, m, t * 0.12, 'sglory', c, Math.min(60, ppu), GLORY, glory, 0, -0.13);
  const bob = Math.sin(t * 1.4) * 0.03;
  flat(-2.12 - bob, 0.24);
  g.globalAlpha = 0.85;
  turn(g, M2, -t * 0.5, 'splume', c, ppu, RING, plumes);
  g.globalCompositeOperation = 'source-over';
  flat(-1.95 + bob, 0.27);
  g.globalAlpha = 1;
  turn(g, M2, t * 0.35, 'sseal', c, ppu, RING, seals);
  g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
}

// ─── Vivo: la estrella del corazón, la gloria que gira y el ojo que mira ───
const STAR = [-0.42, -0.42, 0.84, 0.84];
function star(g, c) {
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.35;
  g.drawImage(glowDot('#ffffff'), -0.2, -0.2, 0.4, 0.4);
  g.globalAlpha = 1;
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU);
    const L = i % 2 ? 0.12 : 0.27;
    poly(g, [0, -L, 0.022, -0.045, 0, 0, -0.022, -0.045]);
    g.fillStyle = i % 2 ? c.a : '#ffffff';
    g.fill();
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, 0.045, 0, TAU);
  g.fillStyle = '#ffffff';
  g.fill();
}
const GLORY = [-1.85, -1.85, 3.7, 3.7];
function glory(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 14; k++) {
    g.save();
    g.rotate((k / 14) * TAU);
    const L = k % 2 ? 1.3 : 1.82;
    poly(g, [-0.13, -0.2, 0, -L, 0.13, -0.2]);
    g.fillStyle = lin(g, 0, -0.2, 0, -L, [[0, rgba(k % 2 ? c.b : c.a, 0.55)], [1, rgba(c.a, 0)]]);
    g.fill();
    g.restore();
  }
}
export function seraphLive(g, c, t, o) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const boost = o.boost ?? 0;
  const weak = (o.dmg ?? 0) >= 2 && Math.sin(t * 13) + Math.sin(t * 29) < -0.7;
  const beat = Math.max(0, Math.sin(t * 2.4)) ** 5 + 0.6 * Math.max(0, Math.sin(t * 2.4 - 0.9)) ** 5; // dos golpes, como un corazón
  g.globalCompositeOperation = 'lighter';
  const z = 0.3 + beat * 0.16 + boost * 0.14;
  g.globalAlpha = weak ? 0.1 : 0.22 + beat * 0.4;
  g.drawImage(glowDot(c.b), -z, -0.13 - z, z * 2, z * 2);
  g.globalAlpha = weak ? 0.35 : 1;
  turn(g, m, Math.sin(t * 0.6) * 0.5 + t * boost * 2, 'sstar', c, ppu, STAR, star, 0, -0.13);
  // polvo de estrellas que asciende
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.25 + i * 0.25) % 1;
    g.globalAlpha = 0.8 * Math.sin(p * Math.PI);
    g.drawImage(glowDot(i % 2 ? c.b : '#fffbeb'), Math.sin(i * 2.4 + 0.6) * (0.6 + p * 1.4) - 0.08, 0.7 - p * 2.4 - 0.08, 0.16, 0.16);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
