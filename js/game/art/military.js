// MILITAR · restos de la defensa orbital de 2189: coraza furtiva facetada y energía azul que aún
// corre por dentro. 8 diseños; lo que sigue encendido va en MIL_LIFE (art/live.js).
import { TAU, bolt, circle, cracks, radial, scorch } from './kit.js';
import { sin, fr, hash, glow, disc, wire, vent } from './lifekit.js';
import {
  P, oval, box, ink, fill, rim, tube, barrel, knob, pit, worn, raw, hull, clipTo,
  TI, STEEL, STEALTH, NAVY, M_RIM,
} from './scrap.js';

const BLUE = '#3fa2ff';
const ICE = '#d4edff';
const HOT = '#ff8a2c';

// Facetas de la coraza: cada cara con su luz (k: −1 sombra · 1 luz)
const face = (g, k, ...p) => fill(g, P(...p), k > 0 ? '#dfeaff' : '#02050d', Math.abs(k) * 0.55);
// Conducto de energía: canal hundido con su filo azul
function duct(g, p, w = 0.06) {
  for (const [lw, c] of [[w + 0.05, '#04070f'], [w, '#1656b8'], [w * 0.4, '#8fd0ff']]) {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.lineCap = 'butt';
    ink(g, lw, c);
  }
}
const along = (p, t) => { // punto a lo largo de un trazo
  const n = p.length / 2 - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const k = t * n - i;
  return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k];
};
const hexa = (x, y, r) => P(...Array.from({ length: 12 }, (_, i) => (i % 2 ? y + Math.sin(((i - 1) / 12) * TAU) * r : x + Math.cos((i / 12) * TAU) * r)));

const EYE = [0, -0.06, 0.4];
const PIPE = [-0.6, 0.42, -0.2, 0.08, 0.02, 0.12, 0.4, -0.34, 0.66, -0.4]; // conducto del ala
const HEX = [[0, 0], [0, -0.6], [0.52, -0.3], [0.52, 0.3], [0, 0.6], [-0.52, 0.3], [-0.52, -0.3]];

export const MILITARY = {
  // Dardo de riel: dos medias agujas abiertas y el núcleo de plasma entre ellas
  m_slug(g) {
    g.rotate(0.75);
    const S = [-1, 1].map((s) => P(s * 0.09, -0.98, s * 0.24, -0.5, s * 0.44, 0.34, s * 0.62, 0.9, s * 0.26, 0.72, s * 0.13, 0.86, s * 0.13, -0.4));
    rim(g, M_RIM, ...S);
    fill(g, box(-0.12, -0.72, 0.24, 1.5, 0.08), '#0a2a66');
    for (const [i, p] of S.entries()) {
      hull(g, p, i ? NAVY : STEALTH);
      const s = i ? 1 : -1;
      face(g, i ? 0.3 : 0.75, s * 0.09, -0.98, s * 0.24, -0.5, s * 0.44, 0.34, s * 0.3, 0.3, s * 0.18, -0.4);
      for (const y of [-0.1, 0.12, 0.34]) fill(g, box(s * 0.2 - 0.06, y, 0.12, 0.07, 0.01), BLUE);
    }
  },

  // Inhibidor: aún emite su ruido
  m_jammer(g, rnd) {
    g.rotate(0.12);
    const B = P(-0.66, -0.06, -0.4, -0.3, 0.44, -0.3, 0.68, -0.06, 0.6, 0.56, 0.34, 0.5, 0.2, 0.84, -0.06, 0.6, -0.3, 0.88, -0.6, 0.64);
    const F = [[-0.42, -0.24, -0.72, -0.86], [0, -0.28, 0, -0.98], [0.42, -0.24, 0.72, -0.86]].map(([x, y, tx, ty]) => P(x - 0.13, y, tx - 0.03, ty, tx + 0.05, ty + 0.02, x + 0.13, y));
    rim(g, M_RIM, B, ...F);
    for (const [i, f] of F.entries()) hull(g, f, i ? NAVY : STEALTH, { w: 0.05 });
    for (const [x, y] of [[-0.71, -0.85], [0.01, -0.97], [0.73, -0.85]]) knob(g, x, y, 0.075, ['#ffffff', '#5ab4ff', '#0f3f94'], 0.03);
    hull(g, B, STEALTH);
    face(g, 0.6, -0.66, -0.06, -0.4, -0.3, 0.44, -0.3, 0.2, -0.08);
    face(g, -0.5, 0.68, -0.06, 0.44, -0.3, 0.2, -0.08, 0.34, 0.5, 0.6, 0.56);
    hull(g, box(-0.42, 0.02, 0.62, 0.34, 0.05), ['#27406e', '#0a1630', '#03060f'], { w: 0.05, ink: 0.035 });
    worn(g, B, rnd, { n: 3, burn: [0, 0.8, 0.5] });
    for (const [x, y] of [[-0.52, 0.5], [0.46, 0.4], [0.42, 0.02]]) bolt(g, x, y, 0.045, 0.3, '#8fa6cf');
    raw(g, [0.6, 0.56, 0.34, 0.5, 0.2, 0.84, -0.06, 0.6, -0.3, 0.88, -0.6, 0.64], '#cfe2ff');
  },

  // Ojo espía: tres pétalos de coraza sobre un objetivo que aún vigila
  m_pod(g, rnd) {
    const petal = (a, r1) => (c) => {
      c.beginPath();
      c.arc(0, -0.06, 0.92, a, a + 1.75);
      c.lineTo(Math.cos(a + 1.62) * r1, -0.06 + Math.sin(a + 1.62) * r1);
      c.arc(0, -0.06, r1, a + 1.62, a + 0.13, true);
      c.closePath();
    };
    const A = [petal(-2.9, 0.5), petal(-0.82, 0.5)];
    const broken = P(-0.5, 0.36, -0.3, 0.44, 0.1, 0.46, 0.46, 0.4, 0.62, 0.62, 0.38, 0.8, 0.24, 0.72, 0.12, 1, -0.06, 0.74, -0.28, 0.92, -0.36, 0.7);
    rim(g, M_RIM, ...A, broken, oval(0, -0.06, 0.52, 0.52));
    knob(g, 0, -0.06, 0.6, NAVY);
    hull(g, broken, NAVY);
    hull(g, A[0], STEALTH);
    hull(g, A[1], NAVY);
    clipTo(g, A[0], () => face(g, 0.7, -1, -0.5, -0.4, -1, 0, -1, -0.2, -0.5, -0.5, -0.3));
    for (const a of [-2.3, -1.6, -0.2, 0.42]) fill(g, box(Math.cos(a) * 0.71 - 0.05, -0.06 + Math.sin(a) * 0.71 - 0.05, 0.1, 0.1, 0.02), BLUE);
    worn(g, broken, rnd, { n: 2, burn: [0.1, 0.8, 0.5] });
    raw(g, [0.62, 0.62, 0.38, 0.8, 0.24, 0.72, 0.12, 1, -0.06, 0.74, -0.28, 0.92, -0.36, 0.7], '#ffc58f');
    const [x, y, r] = EYE;
    knob(g, x, y, r + 0.08, STEEL);
    circle(g, x, y, r);
    g.fillStyle = radial(g, x, y, r, [[0, '#0d3a86'], [0.65, '#071a42'], [1, '#02060f']]);
    g.fill();
    ink(g, 0.05);
  },

  // Dron interceptor: manta furtiva con un ala arrancada
  m_drone(g, rnd) {
    const F = P(0, -0.98, 0.2, -0.36, 0.58, -0.04, 0.46, 0.08, 0.6, 0.18, 0.36, 0.28, 0.2, 0.7, 0, 0.56, -0.2, 0.7, -0.34, 0.28, -0.86, 0.56, -0.98, 0.3, -0.2, -0.36);
    const tip = P(0.72, 0.02, 0.98, 0.26, 0.9, 0.56, 0.68, 0.42, 0.78, 0.26);
    rim(g, M_RIM, F, tip);
    hull(g, tip, NAVY, { w: 0.05 });
    hull(g, F, STEALTH);
    face(g, 0.75, 0, -0.98, -0.2, -0.36, -0.98, 0.3, -0.3, 0.04, -0.08, -0.3);
    face(g, -0.55, 0, -0.98, 0.2, -0.36, 0.58, -0.04, 0.46, 0.08, 0.2, 0.04, 0.08, -0.3);
    face(g, -0.35, 0.36, 0.28, 0.2, 0.7, 0, 0.56, 0, 0.1, 0.2, 0.04);
    duct(g, [-0.24, 0.06, -0.86, 0.38]);
    fill(g, P(-0.12, -0.42, 0, -0.62, 0.12, -0.42, 0.08, -0.14, -0.08, -0.14), '#04102a');
    F(g);
    ink(g, 0.04);
    for (const x of [-0.16, 0.06]) barrel(g, x, 0.42, 0.1, 0.2, 0.02, TI);
    clipTo(g, F, () => scorch(g, 0.56, 0.08, 0.42, 0.9));
    raw(g, [0.58, -0.04, 0.46, 0.08, 0.6, 0.18, 0.36, 0.28], '#ffb877');
    raw(g, [0.72, 0.02, 0.78, 0.26, 0.68, 0.42], '#ffb877');
    worn(g, F, rnd, { n: 2 });
  },

  // Misil de caza: cabeza buscadora viva y cola reventada
  m_missile(g, rnd) {
    g.rotate(0.6);
    const nose = (c) => {
      c.beginPath();
      c.moveTo(-0.24, -0.5);
      c.quadraticCurveTo(-0.2, -0.88, 0, -0.99);
      c.quadraticCurveTo(0.2, -0.88, 0.24, -0.5);
      c.closePath();
    };
    const B = P(-0.24, -0.52, 0.24, -0.52, 0.26, 0.56, 0.1, 0.46, 0.04, 0.74, -0.1, 0.52, -0.26, 0.7);
    const fins = [P(-0.24, 0.06, -0.62, 0.3, -0.62, 0.72, -0.24, 0.5), P(0.24, 0.06, 0.62, 0.3, 0.62, 0.72, 0.24, 0.5), P(-0.24, -0.4, -0.46, -0.22, -0.24, -0.12), P(0.24, -0.4, 0.46, -0.22, 0.24, -0.12)];
    rim(g, M_RIM, nose, B, ...fins);
    for (const [i, f] of fins.entries()) hull(g, f, i % 2 ? NAVY : STEALTH, { w: 0.05 });
    barrel(g, -0.24, -0.52, 0.48, 0.98, 0.02, STEALTH);
    hull(g, P(-0.24, 0.36, 0.24, 0.36, 0.26, 0.56, 0.1, 0.46, 0.04, 0.74, -0.1, 0.52, -0.26, 0.7), NAVY, { w: 0.05 });
    fill(g, box(-0.24, -0.3, 0.48, 0.09, 0), '#f1f6ff');
    fill(g, box(-0.24, -0.18, 0.48, 0.05, 0), BLUE);
    fill(g, box(-0.24, 0.2, 0.48, 0.09, 0), BLUE);
    nose(g);
    g.fillStyle = radial(g, -0.08, -0.76, 0.42, [[0, '#d8f1ff'], [0.35, '#2f86e6'], [1, '#071a42']]);
    g.fill();
    ink(g);
    clipTo(g, B, () => scorch(g, 0, 0.66, 0.42, 0.9));
    raw(g, [0.26, 0.56, 0.1, 0.46, 0.04, 0.74, -0.1, 0.52, -0.26, 0.7], '#ffb877');
    cracks(g, rnd, 0.1, 0.1, 0.5, 2, '#050912', 0.03, B);
  },

  // Cañón de haz: anillos de enfriado y la lente a media carga
  m_laser(g, rnd) {
    g.rotate(0.75);
    const back = P(-0.36, 0.3, 0.36, 0.3, 0.44, 0.66, 0.24, 0.6, 0.18, 0.94, -0.04, 0.7, -0.22, 0.98, -0.42, 0.72);
    const pods = [box(-0.58, -0.02, 0.22, 0.56, 0.06), box(0.36, -0.02, 0.22, 0.56, 0.06)];
    rim(g, M_RIM, back, ...pods, box(-0.25, -0.7, 0.5, 1.1, 0.04), oval(0, -0.74, 0.36, 0.24));
    hull(g, back, NAVY);
    barrel(g, -0.58, -0.02, 0.22, 0.56, 0.06, STEALTH);
    barrel(g, 0.36, -0.02, 0.22, 0.56, 0.06, STEALTH);
    barrel(g, -0.22, -0.7, 0.44, 1.1, 0.03, ['#4f7fd0', '#12306e', '#050c20']);
    for (let i = 0; i < 4; i++) barrel(g, -0.34, -0.44 + i * 0.22, 0.68, 0.12, 0.04, STEALTH);
    worn(g, back, rnd, { n: 2, burn: [0, 0.9, 0.5] });
    raw(g, [0.44, 0.66, 0.24, 0.6, 0.18, 0.94, -0.04, 0.7, -0.22, 0.98, -0.42, 0.72], '#ffb877');
    oval(0, -0.74, 0.36, 0.24)(g);
    g.fillStyle = '#b9ccf0';
    g.fill();
    ink(g);
    oval(0, -0.74, 0.27, 0.16)(g);
    g.fillStyle = '#082058';
    g.fill();
    ink(g, 0.04);
  },

  // Trozo de ala de caza: piel hexagonal y un conducto que aún late
  m_wing(g, rnd) {
    const W = P(-0.98, 0.56, -0.1, -0.5, 0.52, -0.92, 0.98, -0.84, 0.74, -0.42, 0.82, -0.12, 0.58, -0.04, 0.66, 0.28, 0.34, 0.24, 0.3, 0.6, 0.04, 0.42, -0.2, 0.72);
    rim(g, M_RIM, W);
    hull(g, W, STEALTH, { w: 0.09 });
    clipTo(g, W, () => {
      for (let r = -4; r < 5; r++) for (let c = -4; c < 5; c++) { // piel de hexágonos
        const k = hash(r + 9, c + 9);
        const h = hexa(c * 0.33, r * 0.38 + (c % 2) * 0.19, 0.205);
        fill(g, h, k > 0.5 ? '#e4eeff' : '#02050d', Math.abs(k - 0.5) * 0.42);
        h(g);
        ink(g, 0.022, 'rgba(4,8,18,.5)');
      }
      face(g, 0.55, -0.98, 0.56, -0.1, -0.5, 0.52, -0.92, 0.98, -0.84, 0.54, -0.76, -0.02, -0.36);
    });
    duct(g, PIPE, 0.07);
    fill(g, P(0.42, -0.72, 0.7, -0.76, 0.52, -0.56), '#ffffff', 0.9); // emblema
    fill(g, P(0.34, -0.62, 0.42, -0.72, 0.52, -0.56, 0.4, -0.48), BLUE);
    W(g);
    ink(g);
    worn(g, W, rnd, { n: 3, burn: [0.5, 0.3, 0.45] });
    raw(g, [0.98, -0.84, 0.74, -0.42, 0.82, -0.12, 0.58, -0.04, 0.66, 0.28, 0.34, 0.24, 0.3, 0.6, 0.04, 0.42, -0.2, 0.72], '#ffc58f');
  },

  // Coraza reactiva: siete celdas de escudo; una falta y otra está hundida
  m_armor(g, rnd) {
    const H = HEX.slice(0, 6).map(([x, y]) => hexa(x, y, 0.36));
    rim(g, M_RIM, ...H);
    for (const h of H) {
      h(g);
      ink(g, 0.09, '#0a1226');
    }
    for (const [i, [x, y]] of HEX.slice(0, 6).entries()) {
      hull(g, hexa(x, y, 0.32), i === 3 ? NAVY : STEALTH, { w: 0.06 });
      hexa(x, y, 0.19)(g);
      g.fillStyle = '#0b2a66';
      g.fill();
      ink(g, 0.035);
      if (i !== 3) fill(g, P(x - 0.24, y - 0.14, x - 0.14, y - 0.25, x + 0.1, y - 0.25, x - 0.1, y - 0.15), '#ffffff', 0.4);
    }
    pit(g, 0.52, 0.3, 0.14); // impacto
    cracks(g, rnd, 0.52, 0.3, 0.7, 5, '#04070f', 0.035, H[3]);
    clipTo(g, H[3], () => scorch(g, 0.52, 0.3, 0.36, 0.7));
    tube(g, [-0.26, -0.18, -0.42, -0.24, -0.5, -0.38], 0.07, TI); // anclajes de la que falta
    tube(g, [-0.28, 0, -0.52, -0.06], 0.07, TI);
  },
};

export const MIL_LIFE = {
  m_slug: { box: [-0.58, -0.88, 0.86, 0.61], T: 0.8, draw(g, u) {
    g.rotate(0.75);
    glow(g, BLUE, 0, 0.1, 0.5, 0.35 + 0.15 * sin(u, 2));
    fill(g, box(-0.05, -0.8, 0.1, 1.5, 0.05), '#7fd0ff');
    fill(g, box(-0.02, -0.78, 0.04, 1.44, 0.02), '#ffffff');
    for (let i = 0; i < 4; i++) { // pulsos hacia la punta
      const p = fr(u + i / 4);
      glow(g, ICE, 0, 0.72 - p * 1.6, 0.19, Math.min(1, p * 5, (1 - p) * 5));
    }
    glow(g, '#9fdcff', 0, -0.9, 0.24, 0.6 + 0.3 * sin(u, 3));
  } },
  m_jammer: { box: [-0.77, -1.43, 1.01, 0.38], T: 1.8, draw(g, u) {
    g.rotate(0.12);
    for (let i = 0; i < 3; i++) { // ondas que suben de las antenas
      const p = fr(u + i / 3);
      g.beginPath();
      g.arc(0, -0.62, 0.34 + p * 0.5, -Math.PI * 0.82, -Math.PI * 0.18);
      wire(g, '#8fd0ff', 0.05 * (1 - p * 0.5), 0.9 * (1 - p) * Math.min(1, p * 5));
    }
    for (const [i, x] of [-0.71, 0.01, 0.73].entries()) glow(g, ICE, x, i === 1 ? -0.97 : -0.85, 0.17, 0.4 + 0.5 * Math.max(0, sin(u, 3, i / 3)));
    const f = Math.floor(u * 15); // pantalla de ruido
    for (let i = 0; i < 9; i++) {
      const h = 0.05 + hash(i, f + 1) * 0.2;
      fill(g, box(-0.38 + i * 0.062, 0.32 - h, 0.042, h, 0), i === f % 9 ? '#ff6a5a' : '#5ab4ff');
    }
  } },
  m_pod: { box: [-0.41, -0.43, 0.41, 1.01], T: 3, draw(g, u) {
    const [x, y, r] = EYE;
    const ex = x + Math.max(-1, Math.min(1, sin(u) * 1.7)) * 0.14; // mira a un lado, se detiene y vuelve
    const ey = y + sin(u, 2) * 0.05;
    clipTo(g, oval(x, y, r - 0.03, r - 0.03), () => {
      glow(g, BLUE, ex, ey, 0.46, 0.95);
      circle(g, ex, ey, 0.2);
      wire(g, '#8fd0ff', 0.045);
      g.save();
      g.translate(ex, ey);
      g.rotate(u * TAU);
      for (let i = 0; i < 4; i++) {
        g.rotate(TAU / 4);
        fill(g, box(0.25, -0.025, 0.09, 0.05, 0.01), '#bfe4ff');
      }
      g.restore();
      disc(g, '#ffffff', ex, ey, 0.085 + 0.02 * sin(u, 3));
    });
    disc(g, '#ffffff', x - 0.17, y - 0.2, 0.05, 0.75);
    glow(g, HOT, 0.12, 0.84, 0.18, 0.35 + 0.35 * hash(Math.floor(u * 30), 2)); // rotura
  } },
  m_drone: { box: [-0.94, -0.58, 0.8, 0.8], T: 2, draw(g, u) {
    clipTo(g, P(-0.1, -0.42, 0, -0.58, 0.1, -0.42, 0.07, -0.16, -0.07, -0.16), () => {
      glow(g, BLUE, 0, -0.38, 0.3, 0.8);
      const y = -0.37 + sin(u) * 0.2; // visor que barre
      fill(g, box(-0.15, y - 0.025, 0.3, 0.05, 0), '#e8f6ff');
    });
    const q = fr(u * 2);
    const [px, py] = along([-0.24, 0.06, -0.86, 0.38], q);
    glow(g, ICE, px, py, 0.15, Math.min(1, q * 6, (1 - q) * 6));
    const n = Math.floor(u * 30);
    glow(g, HOT, 0.5, 0.12, 0.24, 0.4 + 0.5 * hash(n, 4)); // raíz del ala arrancada
    g.beginPath(); // chispazos hacia el trozo suelto
    if (hash(Math.floor(n / 2), 7) > 0.5) {
      g.moveTo(0.54, 0.1);
      g.lineTo(0.61, 0.04 + hash(n, 5) * 0.14);
      g.lineTo(0.67, 0.12 + hash(n, 6) * 0.1);
      g.lineTo(0.74, 0.2);
    }
    wire(g, '#bfe4ff', 0.035);
    for (const x of [-0.11, 0.11]) glow(g, BLUE, x, 0.66, 0.13, 0.5 + 0.3 * sin(u, 4, x));
  } },
  m_missile: { box: [-0.71, -0.85, 0.61, 0.91], T: 1.2, draw(g, u) {
    g.rotate(0.6);
    vent(g, u, 0, 0.6, Math.PI / 2, { c: '#8d8f9c', n: 4, len: 0.5, r: 0.17, k: 0.4, spread: 0.3 });
    const n = Math.floor(u * 30);
    for (let i = 0; i < 3; i++) glow(g, [HOT, HOT, '#fff0c4'][i], (hash(n, i) - 0.5) * 0.16, 0.6 + i * 0.03, [0.3, 0.24, 0.13][i], 0.6 + 0.4 * hash(n, i + 5));
    for (let i = 0; i < 5; i++) { // chispas de la cola
      const p = fr(u * 2 + i / 5);
      disc(g, '#ffd08a', (hash(i, 9) - 0.5) * 0.8 * p, 0.6 + p * 0.5, 0.032 * (1 - p), 1 - p);
    }
    glow(g, '#9fdcff', -0.04, -0.74, 0.24, 0.35 + 0.4 * Math.max(0, sin(u, 2)));
  } },
  m_laser: { box: [-0.49, -1.13, 1.06, 0.53], T: 1.4, draw(g, u) {
    g.rotate(0.75);
    for (let i = 0; i < 5; i++) { // la carga sube de anillo en anillo
      const k = Math.max(0, sin(u, 1, -i * 0.12)) ** 2;
      fill(g, box(-0.18, 0.33 - i * 0.22, 0.36, 0.055, 0.02), '#a8dcff', 0.25 + 0.75 * k);
      glow(g, BLUE, 0, 0.36 - i * 0.22, 0.26, k * 0.8);
    }
    const c = Math.max(0, sin(u, 1, -0.55)) ** 2;
    glow(g, '#6cc0ff', 0, -0.76, 0.34 + c * 0.24, 0.5 + 0.5 * c);
    fill(g, oval(0, -0.74, 0.2, 0.11), '#c4e8ff', 0.6 + 0.4 * c);
    fill(g, oval(0, -0.74, 0.11, 0.06), '#ffffff');
  } },
  m_wing: { box: [-0.73, -0.85, 0.76, 0.55], T: 1.6, draw(g, u) {
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 5; i++) {
        const p = fr(u + k / 2) - i * 0.045;
        if (p <= 0) continue;
        const [x, y] = along(PIPE, p);
        glow(g, i ? BLUE : ICE, x, y, 0.17 - i * 0.02, (1 - i / 5) * Math.min(1, (1 - p) * 7));
      }
    }
    glow(g, '#ffffff', 0.55, -0.68, 0.16, Math.max(0, sin(u)) ** 6);
  } },
  m_armor: { box: [-0.88, -0.92, 0.89, 0.91], T: 2.4, draw(g, u) {
    for (const [i, [x, y]] of HEX.slice(0, 6).entries()) { // el escudo recorre las celdas
      if (i === 3) continue;
      const k = Math.max(0, sin(u, 1, -i / 6)) ** 2;
      fill(g, hexa(x, y, 0.165), '#4db0ff', 0.35 + 0.65 * k);
      hexa(x, y, 0.33)(g);
      wire(g, '#bfe6ff', 0.035, k);
      glow(g, BLUE, x, y, 0.3, 0.25 + 0.55 * k);
    }
    glow(g, HOT, 0.52, 0.3, 0.22, 0.4 + 0.4 * hash(Math.floor(u * 15), 3));
  } },
};
