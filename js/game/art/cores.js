// NÚCLEO INESTABLE · seis reactores de nave de 2189 que perdieron el control
//
// Coraza de grafito partida con el filo rojo y, dentro, la reacción VIVA (art/live.js): gira, salta
// y empuja desde dentro. Todos comparten el rojo y el corazón blanco: lo que late así, estalla.
//   0 iris       reactor hexagonal: las hojas del obturador ya no consiguen cerrarse
//   1 giroscopio estrella de plasma con sus aros de contención girando desacompasados
//   2 jaula      antimateria en vacío: el orbe choca contra los barrotes
//   3 toro       fusión: el plasma corre por el anillo cada vez más rápido
//   4 célula     batería hinchada: la presión sube hasta reventar las juntas
//   5 cristal    matriz de energía fracturada: los trozos flotan y se descargan entre sí
import { TAU, poly, rr, circle, radial, regular, bolt, cracks, line } from './kit.js';
import { sin, cos, fr, hash, glow, disc, wire, clipTo, hull, chevrons, GRAPHITE, CERAMIC } from './lifekit.js';

const RED = '#ff2f45';
const PINK = '#ffd3dc';
const P = (pts) => (g) => poly(g, pts);
const IRON = ['#c9a3ac', '#4a2a33', '#12060a']; // grafito teñido por la luz del núcleo
const aura = (g, r = 1.6) => glow(g, RED, 0, 0, r, 0.62);
const pit = (g, x, y, r) => {
  circle(g, x, y, r);
  g.fillStyle = radial(g, x, y, r, [[0, '#ff7a6b'], [0.35, '#b00f1c'], [1, '#1d0308']]);
  g.fill();
};
// corazón: blanco dentro, rojo fuera
const heart = (g, x, y, r, k = 1) => {
  glow(g, RED, x, y, r * 2, 0.75 * k);
  glow(g, '#ffc2b8', x, y, r * 1.15, k);
  disc(g, '#ffffff', x, y, r * 0.45, k);
};
const zap = (g, x, y, X, Y, f, j = 0.14) => {
  g.beginPath();
  g.moveTo(x, y);
  for (let k = 1; k < 5; k++) g.lineTo(x + ((X - x) * k) / 5 + (hash(f, k) - 0.5) * j * 2, y + ((Y - y) * k) / 5 + (hash(f, k + 9) - 0.5) * j * 2);
  g.lineTo(X, Y);
  wire(g, RED, 0.09, 0.45);
  wire(g, '#fff1f3', 0.03);
};

const HEX = regular(6, 0.98, TAU / 12);
const TRI = regular(3, 0.98, -TAU / 4);
const cell = (g) => {
  g.beginPath();
  g.moveTo(-0.6, -0.84);
  g.lineTo(0.6, -0.84);
  g.quadraticCurveTo(0.98, 0, 0.6, 0.84);
  g.lineTo(-0.6, 0.84);
  g.quadraticCurveTo(-0.98, 0, -0.6, -0.84);
  g.closePath();
};
const pane = (g) => rr(g, -0.4, -0.46, 0.8, 0.92, 0.16);

export const CORES = [
  (g, rnd) => {
    aura(g);
    const hex = P(HEX);
    hull(g, hex, IRON);
    for (let i = 0; i < 6; i += 2) { // tres corazas atornilladas
      g.save();
      g.rotate((i / 6) * TAU);
      const pl = P([0.56, -0.32, 0.8, -0.44, 0.8, 0.44, 0.56, 0.32]);
      hull(g, pl, CERAMIC, { w: 0.045, ink: 0.035 });
      chevrons(g, pl, 0.66, -0.5, 0.1, 1, { s: 0.1, dir: 0.6 });
      g.restore();
    }
    cracks(g, rnd, 0.3, 0.3, 1.1, 4, '#ff7a6b', 0.028, hex);
    hull(g, (c) => circle(c, 0, 0, 0.56), GRAPHITE, { w: 0.05, ink: 0.04 });
    pit(g, 0, 0, 0.47);
  },
  (g) => {
    aura(g, 1.75);
    pit(g, 0, 0, 0.56);
    for (let i = 0; i < 4; i++) { // anclajes del aro exterior
      g.save();
      g.rotate((i / 4) * TAU + 0.4);
      hull(g, P([0.78, -0.16, 0.99, -0.1, 0.99, 0.1, 0.78, 0.16, 0.7, 0]), CERAMIC, { w: 0.04, ink: 0.035 });
      disc(g, '#ffb020', 0.88, 0, 0.045);
      g.restore();
    }
  },
  (g) => {
    aura(g);
    g.rotate(0.4);
    rr(g, -0.5, -0.66, 1, 1.32, 0.1);
    g.fillStyle = radial(g, 0, 0, 0.8, [[0, '#5c0f20'], [1, '#12030a']]);
    g.fill();
    for (const s of [-1, 1]) { // tapas con hombros
      const cap = P([-0.7, s * 0.66, -0.52, s * 0.98, 0.52, s * 0.98, 0.7, s * 0.66, 0.5, s * 0.58, -0.5, s * 0.58]);
      hull(g, cap, CERAMIC, { w: 0.05 });
      chevrons(g, cap, -0.6, s * 0.78 - 0.07, 1.2, 0.14, { s: 0.1, dir: s });
    }
  },
  (g, rnd) => {
    aura(g, 1.7);
    g.rotate(-0.3);
    const torus = (c) => {
      c.beginPath();
      c.ellipse(0, 0, 0.97, 0.68, 0, 0, TAU);
      c.ellipse(0, 0, 0.4, 0.25, 0, 0, TAU, true);
    };
    hull(g, torus, IRON, { w: 0.06 });
    g.beginPath();
    g.ellipse(0, 0, 0.69, 0.465, 0, 0, TAU);
    wire(g, '#1d0308', 0.2);
    cracks(g, rnd, -0.6, 0.3, 0.6, 3, '#ff7a6b', 0.025, torus);
  },
  (g, rnd) => {
    aura(g);
    g.rotate(0.25);
    hull(g, cell, IRON);
    chevrons(g, cell, -1, -0.74, 2, 0.14, { s: 0.1 });
    chevrons(g, cell, -1, 0.6, 2, 0.14, { s: 0.1, dir: -1 });
    hull(g, (c) => rr(c, -0.5, -0.55, 1, 1.1, 0.2), GRAPHITE, { w: 0.05, ink: 0.035 });
    pane(g);
    g.fillStyle = '#1d0308';
    g.fill();
    for (const x of [-0.32, 0.32]) hull(g, (c) => rr(c, x - 0.14, -1.02, 0.28, 0.2, 0.05), x < 0 ? GRAPHITE : ['#ffc2b8', '#d41a2a', '#3d0410'], { w: 0.03, ink: 0.03 });
    for (const y of [-0.3, 0, 0.3]) for (const x of [-0.66, 0.66]) bolt(g, x, y, 0.045);
    cracks(g, rnd, 0.6, -0.1, 0.6, 3, '#ff7a6b', 0.028, cell);
  },
  (g) => {
    aura(g, 1.75);
    poly(g, TRI);
    g.lineJoin = 'round';
    wire(g, '#0a0406', 0.22);
    wire(g, '#7d6a70', 0.14);
    wire(g, '#e8dadd', 0.04);
    for (let i = 0; i < 3; i++) {
      g.save();
      g.translate(TRI[i * 2], TRI[i * 2 + 1]);
      g.rotate((i / 3) * TAU);
      hull(g, P([-0.2, 0.12, 0, -0.18, 0.2, 0.12, 0.1, 0.26, -0.1, 0.26]), CERAMIC, { w: 0.04, ink: 0.035 });
      disc(g, '#ffb020', 0, 0.06, 0.05);
      g.restore();
    }
  },
];

// ─── LA REACCIÓN ───
const gem = (g, x, y, w, h, a) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const pts = [0, -h, w, -h * 0.35, w * 0.6, h * 0.75, -w * 0.6, h * 0.75, -w, -h * 0.35];
  poly(g, pts);
  g.fillStyle = '#e01f34';
  g.fill();
  poly(g, [0, -h, w, -h * 0.35, 0, 0]);
  g.fillStyle = '#ffc2b8';
  g.fill();
  poly(g, [0, -h, -w, -h * 0.35, 0, 0]);
  g.fillStyle = '#ffffff';
  g.fill();
  poly(g, pts);
  wire(g, '#3d0410', 0.03);
  line(g, [0, 0, 0, h * 0.7], 'rgba(255,255,255,.6)', 0.02);
  g.restore();
};
export const CORE_LIFE = {
  core0: { box: [-0.88, -0.79, 0.8, 0.8], T: 1.6, draw(g, u) {
    const k = 0.5 + 0.5 * sin(u, 2);
    heart(g, 0, 0, 0.34 + 0.08 * k);
    clipTo(g, (c) => circle(c, 0, 0, 0.47), () => {
      for (let i = 0; i < 6; i++) { // hojas del obturador
        g.save();
        g.rotate((i / 6) * TAU + 0.35 * k);
        poly(g, [0.17 + 0.13 * k, 0.02, 0.6, -0.42, 0.66, 0.3]);
        g.fillStyle = i % 2 ? '#3a2228' : '#55343c';
        g.fill();
        wire(g, '#ff7a6b', 0.028);
        g.restore();
      }
    });
    for (let i = 0; i < 3; i++) glow(g, '#ffb020', Math.cos((i / 3) * TAU + TAU / 6) * 0.72, Math.sin((i / 3) * TAU + TAU / 6) * 0.72, 0.16, Math.max(0, sin(u, 3, i / 3)));
  } },
  core1: { box: [-1.03, -1.03, 1.03, 1.03], T: 2, draw(g, u) {
    const rings = [[1, 0.94, 0], [-1, 0.8, 0.33], [2, 0.66, 0.6]];
    const half = (front) => rings.forEach(([n, r, p], i) => { // aros que giran en 3D: media vuelta detrás, media delante
      const t = cos(u, n, p);
      g.save();
      g.rotate(i * 1.05 + 0.3);
      g.beginPath();
      g.ellipse(0, 0, r, Math.max(0.02, r * Math.abs(t)), 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
      wire(g, '#12060a', 0.13);
      wire(g, front ? '#e6d6da' : '#7a5d65', 0.075);
      wire(g, front ? '#ffffff' : '#a88992', 0.02);
      g.restore();
    });
    half(false);
    heart(g, 0, 0, 0.42 + 0.05 * sin(u, 3));
    for (let i = 0; i < 5; i++) { // llamaradas de la estrella
      const a = (u + i / 5) * TAU;
      const d = 0.4 + 0.07 * sin(u, 3, i / 5);
      glow(g, '#ff5a48', Math.cos(a) * d, Math.sin(a) * d, 0.2, 0.8);
    }
    half(true);
  } },
  core2: { box: [-1.03, -1.03, 1.01, 1.01], T: 1.4, draw(g, u) {
    g.rotate(0.4);
    const x = 0.26 * sin(u, 2) + 0.05 * sin(u, 7);
    const y = 0.34 * sin(u, 3, 0.15);
    for (let i = 3; i > 0; i--) disc(g, RED, 0.26 * sin(u - i * 0.025, 2), 0.34 * sin(u - i * 0.025, 3, 0.15), 0.16 - i * 0.02, 0.3);
    for (const [q, p] of [[0.2, 0], [-0.2, 0.5]]) { // campo que lo sujeta
      g.beginPath();
      g.ellipse(x, y, 0.36, 0.12 + 0.05 * sin(u, 2, p), q, 0, TAU);
      wire(g, PINK, 0.025, 0.85);
    }
    heart(g, x, y, 0.34);
    disc(g, '#1d0308', x, y, 0.09); // antimateria: el centro es negro
    if (Math.abs(x) > 0.2) zap(g, x, y, Math.sign(x) * 0.48, y + 0.1, Math.floor(u * 20), 0.08);
    for (const bx of [-0.46, -0.16, 0.16, 0.46]) { // barrotes por delante
      g.fillStyle = '#0f0709';
      g.fillRect(bx - 0.06, -0.62, 0.12, 1.24);
      g.fillStyle = '#a58d94';
      g.fillRect(bx - 0.035, -0.62, 0.07, 1.24);
      g.fillStyle = '#ffffff';
      g.fillRect(bx - 0.025, -0.62, 0.02, 1.24);
    }
  } },
  core3: { box: [-0.92, -0.73, 0.91, 0.74], T: 1.2, draw(g, u) {
    g.rotate(-0.3);
    g.beginPath();
    g.ellipse(0, 0, 0.69, 0.465, 0, 0, TAU);
    wire(g, '#d41a2a', 0.12);
    wire(g, '#ff7a6b', 0.05);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { // tres paquetes de plasma con cola
      const a = (u + i / 3 - k * 0.022) * TAU;
      glow(g, k ? RED : '#ffffff', Math.cos(a) * 0.69, Math.sin(a) * 0.465, 0.24 - k * 0.025, 1 - k / 6);
    }
    for (let i = 0; i < 10; i++) { // bobinas por encima
      const a = ((i + 0.5) / 10) * TAU;
      g.save();
      g.translate(Math.cos(a) * 0.69, Math.sin(a) * 0.465);
      g.rotate(Math.atan2(Math.sin(a) * 0.69, Math.cos(a) * 0.465));
      const hot = Math.max(0, cos(u, 3, -(i + 0.5) / 10 * 3));
      rr(g, -0.19, -0.055, 0.38, 0.11, 0.03);
      g.fillStyle = '#0f0709';
      g.fill();
      rr(g, -0.165, -0.035, 0.33, 0.07, 0.02);
      g.fillStyle = hot > 0.5 ? '#ffe0b0' : '#c98a3c';
      g.fill();
      g.restore();
    }
    heart(g, 0, 0, 0.13 + 0.04 * sin(u, 3), 0.9);
  } },
  core4: { box: [-0.83, -1.18, 0.82, 0.82], T: 1.8, draw(g, u) {
    g.rotate(0.25);
    clipTo(g, pane, () => {
      const lv = 0.32 - fr(u) * 0.62; // la presión sube y descarga
      const gr = g.createLinearGradient(0, lv, 0, 0.5);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.2, '#ff7a6b');
      gr.addColorStop(1, '#c01222');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-0.5, 0.5);
      for (let x = -0.45; x <= 0.46; x += 0.09) g.lineTo(x, lv + 0.035 * sin(u, 4, x));
      g.lineTo(0.5, 0.5);
      g.fill();
      for (let i = 0; i < 5; i++) { // marcas del indicador
        g.fillStyle = 0.3 - i * 0.15 > lv ? '#3d0410' : 'rgba(255,122,107,.55)';
        g.fillRect(-0.3, 0.3 - i * 0.15, 0.16, 0.05);
      }
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(0.2, -0.5, 0.09, 1);
    });
    glow(g, RED, 0, 0, 0.9, 0.2 + 0.5 * u * u);
    zap(g, -0.32, -1, 0.32, -1, Math.floor(u * 18), 0.12);
  } },
  core5: { box: [-0.79, -0.92, 0.8, 0.76], T: 2, draw(g, u) {
    const y = 0.14;
    const f = Math.floor(u * 16);
    for (let i = 0; i < 3; i++) if (hash(f, i) > 0.45) zap(g, 0, y, TRI[i * 2] * 0.86, TRI[i * 2 + 1] * 0.86, f + i * 5);
    heart(g, 0, y, 0.34, 0.75 + 0.25 * sin(u, 2));
    for (const [i, [a, d, w, h]] of [[-2.2, 0.34, 0.12, 0.3], [-0.9, 0.36, 0.13, 0.32], [0.35, 0.34, 0.1, 0.24], [2.6, 0.32, 0.1, 0.26], [-1.55, 0.12, 0.19, 0.46]].entries()) { // trozos que se separan y vuelven
      const k = d + 0.06 * sin(u, i % 2 ? 1 : 2, i / 5);
      gem(g, Math.cos(a) * k, y + Math.sin(a) * k, w, h, a + TAU / 4 + 0.08 * sin(u, 1, i / 5));
    }
  } },
};
