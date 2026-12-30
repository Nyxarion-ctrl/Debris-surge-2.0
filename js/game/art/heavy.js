// CASCO PESADO · restos de las grandes naves de 2189 que la Costura arrancó de su época
//
// Ocho pedazos demasiado grandes para el campo. Se leen como algo ENORME por la escala de sus
// detalles: coraza por capas, juntas, hileras de ventanas diminutas y, donde se rompieron, las
// cubiertas interiores a la vista. Violeta siempre (es el color de lo que se embiste); lo que aún
// funciona a bordo va en su tira viva (HULK_LIFE, art/live.js).
//   0 proa de crucero · 1 bloque de motores · 2 bodega abierta · 3 puente de mando
//   4 anillo con jardín · 5 torreta de riel · 6 vela de sensores · 7 coraza perforada
// Coordenadas en radios: la pieza cabe en r = 1. Se parten por art/hulkfrag.js.
import { TAU, poly, rr, circle, radial, regular, bolt, cracks, line, halo } from './kit.js';
import { sin, fr, hash, glow, disc, wire, clipTo, vent, hull, chevrons } from './lifekit.js';

const VIO = '#a78bfa';
const PLATE = ['#f3edff', '#9680e6', '#2f1f6e']; // coraza
const DEEP = ['#bfb1ee', '#564792', '#17103a']; // capa de debajo
const STEEL = ['#d8d6e6', '#6d6a80', '#17151f']; // mecanismos
const WARM = '#ffd36b';
const ICE = '#8fe3ff';
const P = (pts) => (g) => poly(g, pts);

// Juntas y registros: rejilla irregular de placas que da la escala
function seams(g, path, rnd, s = 0.2, a = 0.42) {
  clipTo(g, path, () => {
    g.strokeStyle = `rgba(10,5,30,${a})`;
    g.lineWidth = 0.016;
    g.beginPath();
    for (let y = -1 + rnd() * s; y < 1; y += s * (0.9 + rnd() * 0.9)) { // juntas largas, con un quiebro
      const x = -0.7 + rnd() * 1.4;
      const d = (rnd() - 0.5) * s;
      g.moveTo(-1, y);
      g.lineTo(x, y);
      g.lineTo(x + Math.abs(d), y + d);
      g.lineTo(1, y + d);
    }
    for (let x = -1 + rnd() * s; x < 1; x += s * (1.4 + rnd() * 1.6)) { // y tramos cortos entre ellas
      const y = -0.9 + rnd() * 1.4;
      g.moveTo(x, y);
      g.lineTo(x, y + s * (1 + rnd() * 2));
    }
    g.stroke();
    for (let i = 0; i < 18; i++) { // registros claros y oscuros
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(8,4,26,.3)';
      g.fillRect(-1 + rnd() * 2, -1 + Math.floor((rnd() * 2) / s) * s + 0.03, 0.05 + rnd() * 0.12, s * 0.4);
    }
  });
}
// Hilera de ventanas: [x, y, columnas, paso]. Unas siguen encendidas
const ports = (g, [x, y, n, dx, dy = 0], lit, w = 0.045, h = 0.03) => {
  for (let i = 0; i < n; i++) {
    const on = lit(i);
    g.fillStyle = on ? WARM : '#120a2c';
    g.globalAlpha = on === true || !on ? 1 : on;
    g.fillRect(x + i * dx, y + i * dy, w, h);
  }
  g.globalAlpha = 1;
};
// Interior a la vista: cubiertas con luz entre ellas, tras el borde roto
function decks(g, path, rnd, { a = 0, n = 5, c = '#ff9d4a' } = {}) {
  path(g);
  g.fillStyle = '#0a0518';
  g.fill();
  clipTo(g, path, () => {
    glow(g, c, 0, 0, 1.2, 0.16);
    g.rotate(a);
    for (let i = -n; i <= n; i++) {
      const y = (i / n) * 0.95;
      g.fillStyle = '#4b3f78';
      g.fillRect(-1.2, y, 2.4, 0.03);
      g.fillStyle = '#8d7cc4';
      g.fillRect(-1.2, y, 2.4, 0.009);
      for (let k = 0; k < 7; k++) {
        g.fillStyle = hash(i, k) > 0.72 ? c : '#221846';
        g.fillRect(-1 + rnd() * 2, y + 0.05, 0.03 + rnd() * 0.09, 0.95 / n - 0.07);
      }
    }
  });
  path(g);
  wire(g, 'rgba(4,2,14,.9)', 0.05);
}
const aura = (g) => halo(g, VIO, 0.26, 1.5);
const DARK = { w: 0.04, ink: 0.035 };

// ─── Posiciones que comparten el dibujo y su vida ───
const ROWS0 = [[-0.52, -0.2, 9, 0.085, -0.012], [-0.44, -0.08, 8, 0.085, -0.012], [-0.5, 0.2, 8, 0.085, 0.012]];
const BELLS = [[-0.52, 0.5, 0.33], [0.08, 0.56, 0.4], [0.64, 0.46, 0.27]];
const CY = 0.88; // centro del anillo
const RING = (r, a0, a1) => (g) => {
  g.beginPath();
  g.arc(-0.02, CY, r, a0, a1);
};
const HEXES = [[-0.56, -0.42], [-0.02, -0.62], [0.52, -0.4], [-0.56, 0.2], [-0.02, -0.01], [0.52, 0.22], [-0.02, 0.6]];
const WOUND = [-0.02, -0.3, 0.1, -0.24, 0.24, -0.42, 0.28, -0.24, 0.44, -0.26, 0.4, -0.08, 0.56, 0.06, 0.38, 0.1, 0.4, 0.28, 0.22, 0.2, 0.1, 0.34, 0.04, 0.2, -0.16, 0.22, -0.06, 0.04, -0.22, -0.08, -0.06, -0.14];

export const HULKS = [
  // 0 · Proa de crucero: cuña de dos capas de coraza, arrancada por detrás
  (g, rnd) => {
    aura(g);
    decks(g, P([0.2, -0.62, 0.74, -0.7, 0.86, -0.42, 0.74, -0.2, 0.92, 0.06, 0.76, 0.3, 0.88, 0.52, 0.62, 0.66, 0.2, 0.58]), rnd);
    const under = P([-0.98, 0.02, -0.5, -0.4, 0.42, -0.66, 0.34, -0.42, 0.56, -0.2, 0.4, 0.04, 0.6, 0.26, 0.42, 0.62, -0.46, 0.4]);
    hull(g, under, DEEP);
    seams(g, under, rnd, 0.16);
    const top = P([-0.9, 0.0, -0.46, -0.32, 0.3, -0.52, 0.24, -0.34, 0.4, -0.16, 0.1, -0.08, -0.3, -0.03]);
    hull(g, top, PLATE);
    seams(g, top, rnd, 0.13);
    const low = P([-0.9, 0.04, -0.3, 0.07, 0.24, 0.12, 0.42, 0.28, 0.24, 0.5, -0.44, 0.33]);
    hull(g, low, PLATE);
    seams(g, low, rnd, 0.13);
    chevrons(g, P([0.02, -0.46, 0.12, -0.49, 0.14, -0.1, 0.04, -0.08]), 0, -0.5, 0.16, 0.5, { s: 0.1, dir: 0.1, c: '#ffc14a' });
    for (const r of ROWS0) ports(g, r, (i) => hash(i, r[2]) > 0.4);
    hull(g, P([-0.3, -0.38, -0.02, -0.46, 0.02, -0.68, -0.12, -0.72]), STEEL, DARK); // torre
    line(g, [-0.1, -0.72, -0.12, -0.92], '#d8d6e6', 0.03);
    disc(g, ICE, -0.8, 0.02, 0.05);
    cracks(g, rnd, 0.3, 0, 0.7, 4, 'rgba(8,3,24,.8)', 0.026, under);
  },

  // 1 · Bloque de motores: tres toberas de fusión, una reventada
  (g, rnd) => {
    aura(g);
    const block = P([-0.84, -0.28, -0.6, -0.72, -0.2, -0.62, 0.04, -0.94, 0.4, -0.8, 0.52, -0.56, 0.86, -0.46, 0.92, 0.12, -0.88, 0.2]);
    hull(g, block, DEEP);
    seams(g, block, rnd, 0.15);
    for (const [x, w] of [[-0.62, 0.34], [-0.12, 0.42], [0.46, 0.3]]) { // corazas de cada cámara
      const c = P([x, -0.42, x + w, -0.46, x + w + 0.03, 0.08, x - 0.03, 0.1]);
      hull(g, c, PLATE);
      seams(g, c, rnd, 0.12);
      chevrons(g, c, x - 0.05, -0.34, w + 0.1, 0.08, { s: 0.07 });
    }
    for (const [i, [x, y, r]] of BELLS.entries()) {
      const bell = P([x - r * 0.55, y - r * 1.25, x + r * 0.55, y - r * 1.25, x + r, y, x - r, y]);
      hull(g, bell, STEEL);
      clipTo(g, bell, () => {
        for (let k = 0; k < 4; k++) line(g, [x - r, y - r * (0.25 + k * 0.28), x + r, y - r * (0.25 + k * 0.28)], 'rgba(10,6,24,.6)', 0.028);
      });
      g.beginPath();
      g.ellipse(x, y, r, r * 0.42, 0, 0, TAU);
      g.fillStyle = radial(g, x, y, r, [[0, i === 2 ? '#0a0518' : '#7a4bff'], [0.5, '#1c0f45'], [1, '#07030f']]);
      g.fill();
      wire(g, '#e4dbff', 0.045);
      if (i === 2) hull(g, P([x + r * 0.3, y - r * 0.5, x + r * 1.3, y - r * 0.2, x + r, y + r * 0.7, x + r * 0.55, y + 0.05]), STEEL, DARK); // faldón desgarrado
    }
    for (let i = 0; i < 4; i++) bolt(g, -0.42 + i * 0.32, -0.52 - (i % 2) * 0.1, 0.045);
    line(g, [-0.72, -0.3, -0.92, -0.5, -0.86, -0.7], '#ffc14a', 0.035);
  },

  // 2 · Bodega: contenedor de carga reventado, con las cajas selladas aún dentro
  (g, rnd) => {
    aura(g);
    const back = P([-0.92, -0.6, 0.8, -0.72, 0.94, 0.5, -0.8, 0.7]);
    hull(g, back, DEEP);
    const bay = P([-0.1, -0.52, 0.74, -0.58, 0.84, 0.42, 0.3, 0.46, 0.18, 0.28, 0.02, 0.36, -0.12, 0.12, 0.02, -0.08, -0.16, -0.3]);
    decks(g, bay, rnd, { a: -0.06, n: 3 });
    clipTo(g, bay, () => {
      for (const [x, y, w, c] of [[0.12, 0.02, 0.3, '#ffc14a'], [0.46, 0.04, 0.3, '#8fe3ff'], [0.26, -0.34, 0.32, '#ffc14a'], [0.6, -0.36, 0.2, '#ff8a6b']]) {
        const box = (k) => rr(k, x, y, w, 0.32, 0.03);
        hull(g, box, STEEL, DARK);
        g.fillStyle = c;
        g.fillRect(x + 0.03, y + 0.12, w - 0.06, 0.06);
        disc(g, '#ffffff', x + w - 0.06, y + 0.06, 0.018);
      }
    });
    const front = P([-0.94, -0.62, -0.06, -0.68, -0.2, -0.32, 0.0, -0.08, -0.16, 0.12, 0.0, 0.4, 0.2, 0.32, 0.32, 0.52, 0.9, 0.44, 0.92, 0.6, -0.8, 0.78]);
    hull(g, front, PLATE);
    clipTo(g, front, () => {
      for (let x = -0.9; x < 0.1; x += 0.12) { // chapa corrugada
        g.fillStyle = 'rgba(12,6,36,.34)';
        g.fillRect(x, -0.62, 0.045, 1.4);
        g.fillStyle = 'rgba(255,255,255,.18)';
        g.fillRect(x + 0.045, -0.62, 0.02, 1.4);
      }
    });
    chevrons(g, front, -1, 0.5, 2, 0.13, { c: '#ffc14a' });
    hull(g, P([-0.86, -0.34, -0.36, -0.37, -0.34, 0.0, -0.84, 0.04]), DEEP, DARK);
    line(g, [-0.76, -0.24, -0.6, -0.1, -0.44, -0.27], ICE, 0.045); // emblema
    for (const [x, y] of [[-0.86, -0.54], [-0.86, 0.64], [0.84, 0.5]]) bolt(g, x, y, 0.055);
    for (const [x, y] of [[-0.7, -0.76], [0.4, -0.8]]) hull(g, (c) => rr(c, x, y, 0.28, 0.16, 0.04), STEEL, DARK);
  },

  // 3 · Puente de mando: cúpula panorámica rajada con el holograma de navegación aún encendido
  (g, rnd) => {
    aura(g);
    decks(g, P([-0.7, 0.3, 0.72, 0.3, 0.84, 0.56, 0.6, 0.62, 0.5, 0.9, 0.24, 0.72, -0.06, 0.94, -0.3, 0.7, -0.62, 0.84]), rnd, { n: 6 });
    const hood = P([-0.96, 0.36, -0.9, -0.06, -0.56, -0.62, -0.1, -0.88, 0.42, -0.78, 0.82, -0.34, 0.96, 0.14, 0.9, 0.42, 0.4, 0.5, -0.4, 0.54]);
    hull(g, hood, PLATE);
    seams(g, hood, rnd, 0.17);
    const glass = P([-0.74, 0.1, -0.44, -0.46, -0.06, -0.64, 0.34, -0.56, 0.66, -0.2, 0.76, 0.14, 0.3, 0.2, -0.36, 0.22]);
    glass(g);
    const gr = g.createLinearGradient(-0.5, -0.6, 0.4, 0.3);
    gr.addColorStop(0, '#7fdcff');
    gr.addColorStop(0.35, '#1d4a78');
    gr.addColorStop(1, '#0a1030');
    g.fillStyle = gr;
    g.fill();
    clipTo(g, glass, () => {
      g.fillStyle = 'rgba(255,255,255,.28)';
      poly(g, [-0.5, -0.6, -0.26, -0.7, -0.52, 0.3, -0.76, 0.3]);
      g.fill();
      cracks(g, rnd, 0.42, -0.26, 0.8, 6, 'rgba(235,250,255,.95)', 0.024);
    });
    for (const [a, b] of [[-0.44, -0.36], [-0.06, 0.0], [0.34, 0.3]]) line(g, [a, a === -0.44 ? -0.46 : a === -0.06 ? -0.64 : -0.56, b, 0.21], '#cfc4f5', 0.055);
    glass(g);
    wire(g, '#1b1140', 0.06);
    wire(g, '#e4dbff', 0.025);
    chevrons(g, hood, -0.5, 0.32, 1, 0.1, { c: '#ffc14a', s: 0.09 });
    ports(g, [-0.84, 0.3, 4, 0.08], (i) => i % 2 > 0);
    ports(g, [0.58, 0.28, 4, 0.08], (i) => i % 3 > 0);
    line(g, [0.5, -0.7, 0.66, -0.96], '#d8d6e6', 0.035);
    line(g, [0.58, -0.86, 0.74, -0.84], '#d8d6e6', 0.025);
  },

  // 4 · Segmento del anillo habitable: el jardín sigue vivo bajo un cristal roto
  (g, rnd) => {
    aura(g);
    g.lineCap = 'butt';
    const arc = (r, w, c) => { RING(r, -2.68, -0.46)(g); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
    const band = (r0, r1, a0 = -2.68, a1 = -0.46) => (c) => {
      c.beginPath();
      c.arc(-0.02, CY, r1, a0, a1);
      c.arc(-0.02, CY, r0, a1, a0, true);
      c.closePath();
    };
    decks(g, band(0.5, 1.28, -2.8, -0.36), rnd, { n: 4 });
    const outer = band(1.06, 1.34);
    hull(g, outer, PLATE);
    const dome = band(0.8, 1.06);
    dome(g);
    g.fillStyle = '#0d2b2c';
    g.fill();
    clipTo(g, dome, () => { // árboles, agua y luz de cultivo
      arc(0.83, 0.1, '#2f7a3e');
      for (let i = 0; i < 26; i++) {
        const a = -2.62 + i * 0.083;
        const r = 0.87 + rnd() * 0.05;
        disc(g, ['#3fae58', '#7ed957', '#2b8a55'][i % 3], -0.02 + Math.cos(a) * r, CY + Math.sin(a) * r, 0.045 + rnd() * 0.035);
      }
      arc(1.03, 0.03, '#fff2c0');
    });
    dome(g);
    wire(g, 'rgba(200,245,255,.8)', 0.03);
    const inner = band(0.5, 0.8);
    hull(g, inner, DEEP);
    for (let i = 0; i < 11; i++) { // costillas
      const a = -2.6 + i * 0.205;
      line(g, [-0.02 + Math.cos(a) * 0.52, CY + Math.sin(a) * 0.52, -0.02 + Math.cos(a) * 1.32, CY + Math.sin(a) * 1.32], i % 5 === 2 ? '#e4dbff' : 'rgba(12,6,36,.55)', i % 5 === 2 ? 0.05 : 0.02);
    }
    for (let i = 0; i < 24; i++) {
      const a = -2.58 + i * 0.087;
      for (const [r, k] of [[0.66, 1], [1.2, 2]]) {
        g.fillStyle = hash(i, k) > 0.42 ? WARM : '#120a2c';
        g.save();
        g.translate(-0.02 + Math.cos(a) * r, CY + Math.sin(a) * r);
        g.rotate(a);
        g.fillRect(-0.02, -0.022, 0.04, 0.044);
        g.restore();
      }
    }
    for (const a of [-2.68, -0.46]) for (let k = 0; k < 3; k++) { // vigas arrancadas en los extremos
      const r = 0.6 + k * 0.28;
      const s = a < -1.5 ? -1 : 1;
      line(g, [-0.02 + Math.cos(a) * r, CY + Math.sin(a) * r, -0.02 + Math.cos(a + s * 0.1) * (r + 0.03 * k), CY + Math.sin(a + s * (0.1 + 0.05 * k)) * r], '#d8d6e6', 0.045);
    }
  },

  // 5 · Torreta de riel: cañón doble doblado sobre su barbeta
  (g, rnd) => {
    aura(g);
    const base = P(regular(8, 0.62, TAU / 16).map((v, i) => v + (i % 2 ? 0.3 : 0.22)));
    hull(g, base, DEEP);
    seams(g, base, rnd, 0.15);
    circle(g, 0.22, 0.3, 0.5);
    wire(g, '#e4dbff', 0.04);
    for (let i = 0; i < 12; i++) disc(g, '#120a2c', 0.22 + Math.cos((i / 12) * TAU) * 0.5, 0.3 + Math.sin((i / 12) * TAU) * 0.5, 0.03);
    for (const [y, bend] of [[-0.2, 0.0], [0.08, 0.16]]) { // rieles
      const rail = P([0.3, y - 0.12, -0.4, y - 0.28 - bend * 0.3, -0.96, y - 0.42 + bend, -0.98, y - 0.24 + bend, -0.4, y - 0.08, 0.3, y + 0.08]);
      hull(g, rail, STEEL, { w: 0.045, ink: 0.04 });
      line(g, [0.2, y - 0.03, -0.4, y - 0.18, -0.92, y - 0.33 + bend], '#1c0f45', 0.05);
      line(g, [0.2, y - 0.03, -0.4, y - 0.18, -0.92, y - 0.33 + bend], '#8a6bff', 0.02);
    }
    for (const x of [-0.7, -0.42, -0.14]) hull(g, P([x, -0.62 - x * 0.25 + 0.02, x + 0.1, -0.6 - x * 0.25 + 0.02, x + 0.12, 0.1 + x * 0.2, x + 0.02, 0.08 + x * 0.2]), DEEP, DARK); // zunchos
    const house = P([-0.12, -0.24, 0.24, -0.4, 0.68, -0.22, 0.82, 0.16, 0.66, 0.5, 0.2, 0.62, -0.06, 0.4]);
    hull(g, house, PLATE);
    seams(g, house, rnd, 0.14);
    chevrons(g, P([0.38, -0.33, 0.5, -0.29, 0.52, 0.5, 0.4, 0.54]), 0.36, -0.4, 0.18, 1, { c: '#ffc14a', s: 0.1, dir: 0.08 });
    disc(g, '#120a2c', 0.14, 0.08, 0.14);
    disc(g, '#ff5a4a', 0.14, 0.08, 0.08);
    cracks(g, rnd, 0.6, 0.3, 0.6, 4, 'rgba(8,3,24,.85)', 0.026, house);
  },

  // 6 · Vela de sensores: siete espejos hexagonales en su bastidor, uno perdido y otro roto
  (g, rnd) => {
    aura(g);
    line(g, [-0.02, -0.01, 0.62, 0.86], '#0a0518', 0.17);
    line(g, [-0.02, -0.01, 0.62, 0.86], '#8b83a6', 0.1);
    line(g, [0.02, 0.0, 0.64, 0.82], '#e9e5f7', 0.025);
    hull(g, P([0.44, 0.66, 0.78, 0.7, 0.84, 0.94, 0.52, 0.96]), DEEP, DARK);
    for (const [i, [x, y]] of HEXES.entries()) {
      const pts = regular(6, 0.335, 0).map((v, k) => v + (k % 2 ? y : x));
      if (i === 5) { // solo queda el bastidor
        poly(g, pts);
        wire(g, '#0a0518', 0.09);
        poly(g, pts);
        wire(g, '#8b83a6', 0.045);
        line(g, [pts[0], pts[1], pts[6], pts[7]], '#8b83a6', 0.03);
        continue;
      }
      const mir = i === 3 ? P([...pts.slice(0, 6), x - 0.06, y + 0.06, x - 0.2, y - 0.02, ...pts.slice(8)]) : P(pts);
      hull(g, mir, ['#ffffff', '#a893ee', '#2f1f6e'], { w: 0.05 });
      clipTo(g, mir, () => {
        g.fillStyle = radial(g, x - 0.1, y - 0.12, 0.45, [[0, 'rgba(255,255,255,.65)'], [0.45, 'rgba(255,214,140,.3)'], [1, 'rgba(90,50,200,.4)']]);
        g.fillRect(-1, -1, 2, 2);
        for (let k = -3; k < 4; k++) line(g, [x + k * 0.11, y - 0.4, x + k * 0.11, y + 0.4], 'rgba(60,30,80,.35)', 0.012);
        if (i === 3) cracks(g, rnd, x, y, 0.5, 5, 'rgba(255,255,255,.9)', 0.02);
      });
    }
    for (const [x, y] of HEXES) {
      disc(g, '#1b1140', x, y, 0.065);
      disc(g, '#ffc14a', x, y, 0.035);
    }
  },

  // 7 · Coraza perforada: tres capas curvas y un agujero que las atraviesa
  (g, rnd) => {
    aura(g);
    const shell = (k, dx = 0, dy = 0) => {
      const O = [-0.94, 0.18, -0.8, -0.36, -0.42, -0.76, 0.12, -0.9, 0.62, -0.68, 0.9, -0.2, 0.92, 0.34, 0.66, 0.6, 0.3, 0.5, 0.08, 0.76, -0.3, 0.6, -0.62, 0.72];
      return (c) => {
        const m = O.map((v, i) => v * k + (i % 2 ? dy : dx));
        poly(c, m);
        // el agujero
        const w = WOUND.map((v, i) => (v - (i % 2 ? 0 : 0.14)) * (1.35 - (1 - k) * 0.4) + (i % 2 ? 0 : 0.14));
        c.moveTo(w[0], w[1]);
        for (let i = w.length - 2; i > 0; i -= 2) c.lineTo(w[i], w[i + 1]);
        c.closePath();
      };
    };
    const lay = [[1, 0, 0.05, DEEP], [0.93, -0.02, -0.02, STEEL], [0.84, -0.04, -0.07, PLATE]];
    for (const [k, dx, dy, m] of lay) hull(g, shell(k, dx, dy), m, { w: 0.05 });
    const top = shell(0.84, -0.04, -0.07);
    seams(g, top, rnd, 0.16);
    clipTo(g, top, () => { // emblema de AstroVeil a medio borrar
      g.globalAlpha = 0.75;
      line(g, [-0.62, 0.1, -0.44, -0.44, -0.26, 0.1], ICE, 0.055);
      line(g, [-0.44, 0.1, -0.44, -0.1], ICE, 0.04);
      g.globalAlpha = 1;
    });
    // borde fundido del impacto
    g.lineJoin = 'round';
    poly(g, WOUND.map((v, i) => (v - (i % 2 ? 0 : 0.14)) * 1.32 + (i % 2 ? 0 : 0.14)));
    wire(g, '#ff7a2e', 0.05, 0.9);
    wire(g, '#ffe0a0', 0.02);
    for (const [x, y] of [[-0.68, -0.28], [-0.3, -0.64], [0.44, -0.62], [0.7, -0.14], [0.66, 0.34], [-0.62, 0.4]]) bolt(g, x, y, 0.05);
  },
];

// ─── LO QUE AÚN FUNCIONA A BORDO ───
const spark = (g, x, y, f, c = '#ffe9a8') => { // chispazo de un cable suelto
  if (hash(f, 1) < 0.55) return;
  glow(g, '#ffb35c', x, y, 0.22, 0.9);
  g.beginPath();
  for (let k = 0; k < 4; k++) {
    const q = hash(f, k + 2) * TAU;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(q) * 0.2 * hash(f, k + 7), y + Math.sin(q) * 0.2 * hash(f, k + 7));
  }
  wire(g, c, 0.025);
};
const F = (u, n = 16) => Math.floor(u * n);
export const HULK_LIFE = {
  hulk0: { box: [-1.06, -0.47, 1.18, 0.58], T: 2.4, draw(g, u) { // la corriente va y viene por cubiertas
    for (const [k, r] of ROWS0.entries()) ports(g, r, (i) => (hash(i, r[2]) > 0.4 ? Math.max(0.05, sin(u, k + 1, i * 0.13) > -0.5 ? 1 : 0.25) : false));
    glow(g, ICE, -0.8, 0.02, 0.26, Math.max(0, sin(u, 2)));
    spark(g, 0.72, -0.24, F(u));
    vent(g, u, 0.78, 0.36, 0.3, { c: '#8a7fb5', n: 3, len: 0.5, r: 0.16, k: 0.35 });
  } },
  hulk1: { box: [-1.06, -0.07, 1.21, 1.21], T: 1.6, draw(g, u) { // dos motores que se niegan a morir
    for (const [i, [x, y, r]] of BELLS.slice(0, 2).entries()) {
      const k = 0.55 + 0.25 * sin(u, 3, i / 2) + (hash(F(u, 20), i) > 0.8 ? -0.35 : 0);
      glow(g, '#8a5cff', x, y, r * 1.7, k);
      glow(g, '#e8dcff', x, y, r * 0.7, k + 0.2);
    }
    vent(g, u, 0.82, 0.5, 0.9, { c: '#9a90b8', n: 4, len: 0.6, r: 0.18, k: 0.4 });
    spark(g, 0.82, 0.32, F(u));
  } },
  hulk2: { box: [-0.92, -0.49, 0.91, 0.26], T: 2, draw(g, u) {
    for (const [i, [x, y]] of [[0.36, 0.08], [0.7, 0.1], [0.52, -0.28], [0.74, -0.3]].entries()) glow(g, i % 2 ? ICE : WARM, x, y, 0.16, Math.max(0, sin(u, 1 + (i % 2), i / 4)));
    const k = 0.4 + 0.6 * (hash(F(u, 12), 4) > 0.3);
    line(g, [-0.76, -0.24, -0.6, -0.1, -0.44, -0.27], ICE, 0.03);
    glow(g, ICE, -0.6, -0.18, 0.34, 0.5 * k);
    spark(g, 0.06, -0.08, F(u) + 5);
  } },
  hulk3: { box: [-0.26, -1.16, 0.86, 0.95], T: 3, draw(g, u) { // holograma: globo que gira y parpadea
    const on = hash(F(u, 24), 3) > 0.12 ? 0.95 : 0.25;
    glow(g, ICE, 0.12, -0.14, 0.42, 0.45 * on);
    circle(g, 0.12, -0.14, 0.22);
    wire(g, '#c8f4ff', 0.022, on);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(0.12, -0.14, Math.max(0.005, 0.22 * Math.abs(sin(u, 1, i / 6))), 0.22, 0, 0, TAU);
      wire(g, '#8fe3ff', 0.018, on);
    }
    line(g, [-0.1, -0.14, 0.34, -0.14], '#8fe3ff', 0.016);
    glow(g, '#ff5a4a', 0.66, -0.96, 0.18, Math.max(0, sin(u, 3)));
    spark(g, 0.24, 0.72, F(u) + 9);
  } },
  hulk4: { box: [-0.85, -0.32, 1.06, 0.38], T: 3, draw(g, u) { // luz de cultivo que recorre el jardín y aire que se escapa
    for (let i = 0; i < 3; i++) {
      const a = -2.55 + fr(u + i / 3) * 1.95;
      glow(g, '#fff2b0', -0.02 + Math.cos(a) * 0.96, CY + Math.sin(a) * 0.96, 0.24, 0.55 * Math.sin(fr(u + i / 3) * Math.PI));
    }
    for (let i = 0; i < 6; i++) { // hojas
      const p = fr(u + i / 6);
      disc(g, i % 2 ? '#7ed957' : '#3fae58', 0.68 + p * 0.36, 0.08 - p * 0.3 + 0.06 * sin(p, 2, i / 3), 0.032, 1 - p);
    }
    vent(g, u, 0.66, 0.12, -0.5, { c: '#d8f6ff', n: 4, len: 0.5, r: 0.13, k: 0.35 });
  } },
  hulk5: { box: [-1.16, -0.77, 0.46, 0.35], T: 1.8, draw(g, u) { // la carga recorre los rieles y se pierde en la punta
    for (const [i, [y, bend]] of [[-0.2, 0], [0.08, 0.16]].entries()) {
      const p = fr(u * 2 + i / 2);
      const x = 0.2 - p * 1.12;
      const yy = x > -0.4 ? y - 0.03 - ((0.2 - x) / 0.6) * 0.15 : y - 0.18 + ((-0.4 - x) / 0.52) * (bend - 0.15);
      glow(g, '#9a7bff', x, yy, 0.26, 0.9);
      glow(g, '#ffffff', x, yy, 0.1, 1);
      if (p > 0.85) spark(g, -0.94, y - 0.33 + bend, F(u, 30) + i * 7, '#e8dcff');
    }
    glow(g, '#ff5a4a', 0.14, 0.08, 0.26, 0.45 + 0.4 * sin(u, 2));
  } },
  hulk6: { box: [-0.92, -0.98, 0.86, 0.98], T: 2.6, draw(g, u) { // un reflejo barre los espejos y el receptor sigue llamando
    for (const [i, [x, y]] of HEXES.entries()) {
      if (i === 5) continue;
      const k = Math.max(0, sin(u, 1, -(x + y) * 0.22)) ** 5;
      glow(g, '#fff6dc', x, y, 0.36, 0.75 * k);
    }
    const p = fr(u * 2);
    circle(g, -0.02, -0.01, 0.06 + p * 0.3);
    wire(g, ICE, 0.03 * (1 - p) + 0.006, 1 - p);
    glow(g, '#ff5a4a', 0.68, 0.8, 0.16, Math.max(0, sin(u, 2)));
  } },
  hulk7: { box: [-0.43, -0.73, 0.86, 0.53], T: 2, draw(g, u) { // el borde del impacto respira al rojo
    poly(g, WOUND.map((v, i) => (v - (i % 2 ? 0 : 0.14)) * 1.32 + (i % 2 ? 0 : 0.14)));
    g.lineJoin = 'round';
    wire(g, '#ff5a1c', 0.12, 0.3 + 0.2 * sin(u, 1));
    wire(g, '#ffd08a', 0.03, 0.75 + 0.25 * sin(u, 1));
    for (let i = 0; i < 4; i++) {
      const p = fr(u + i / 4);
      const j = (i * 6) % WOUND.length;
      glow(g, '#ffb35c', WOUND[j] * 1.2 + (hash(i) - 0.5) * 0.5 * p, WOUND[j + 1] * 1.2 - 0.4 * p, 0.09 * (1 - p * 0.5), 1 - p);
    }
  } },
  // Daño: chispas y humo desde donde se cruzan las grietas (girado según el diseño, hulkfrag.js)
  dmg1: { box: [-0.43, -0.2, 0.65, 0.58], T: 1.4, draw(g, u) {
    spark(g, 0.42, 0.02, F(u));
    spark(g, -0.2, 0.36, F(u) + 11);
  } },
  dmg2: { box: [-0.49, -0.65, 1.03, 0.68], T: 1.6, draw(g, u) {
    glow(g, '#ff7a1c', 0, 0, 0.42, 0.6 + 0.25 * sin(u, 3));
    vent(g, u, 0.3, 0, 0.1, { c: '#6b6488', n: 5, len: 0.8, r: 0.22, k: 0.45 });
    for (const [i, [x, y]] of [[0.5, 0.02], [-0.24, 0.44], [-0.28, -0.42]].entries()) spark(g, x, y, F(u) + i * 9);
  } },
  // Brasa de la rotura en los fragmentos
  ember: { box: [-0.38, -0.43, 0.38, 0.38], T: 1.2, draw(g, u) {
    glow(g, '#ff8a2e', 0, 0, 0.38, 0.6 + 0.2 * sin(u, 3) + 0.15 * sin(u, 5));
    for (let i = 0; i < 4; i++) {
      const p = fr(u + i / 4);
      const q = hash(i) * TAU;
      glow(g, '#ffd98a', Math.cos(q) * 0.45 * p, Math.sin(q) * 0.45 * p, 0.09, 1 - p);
    }
  } },
};
