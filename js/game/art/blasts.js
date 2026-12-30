// DESTRUCCIONES HORNEADAS · recetas
//
// Cada pieza se rompe según su material y cada rotura es UNA animación pintada (tira de dibujos):
// en partida cuesta un solo drawImage, haya lo que haya dentro. Una receta es una lista de capas
// que se pintan en un círculo de radio 1; el tiempo u va de 0 a 1. Igual en PC y en celular.
//   flash destello · halo luz que se apaga · wave onda · implode onda que se cierra · ray haces
//   fire llama · smoke humo · spark chispas con estela · arc rayos · rock trozos sólidos
//   drop gotas · mote polvo y brasas · frost escarcha · rune símbolos · cell esporas · blade trébol
import { baked } from '../../core/baked.js';
import { glowDot } from '../sprites.js';
import { TAU } from '../physics.js';
import { rgba, mix } from '../color.js';

// ─── Azar fijo ───
export const rnd = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
let R = rnd(7);
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// reparto en abanico: n partes con dirección, empuje, tamaño y giro propios. cone: semiabertura (rad)
const fan = (n, cone) => list(n, (i) => ({
  a: cone ? (R() * 2 - 1) * cone : ((i + R() * 0.85) / n) * TAU,
  v: 0.35 + 0.65 * Math.sqrt(R()), s: 0.6 + R() * 0.75, q: R() * TAU, w: (R() - 0.5) * 11, l: 0.65 + R() * 0.35, i,
}));
// avance con rozamiento: sale rápido y se frena
export const ease = (u, k = 3) => (1 - Math.exp(-k * Math.max(0, Math.min(1, u)))) / (1 - Math.exp(-k));
// media caja de cada momento: el dibujo crece con la explosión, así ningún cuadro va medio vacío
export const boxAt = (u) => 0.45 + 0.55 * ease(u, 7);

// ─── Bocanada con relieve (lóbulos iluminados desde arriba): una imagen por color ───
const puffs = baked(new Map());
export function puff(lit, mid, dark) {
  const k = lit + mid + dark;
  let c = puffs.get(k);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 });
  const g = c.getContext('2d');
  g.translate(48, 48);
  const r = rnd(4242);
  const blob = (x, y, B, col, a) => {
    const gr = g.createRadialGradient(x, y - B * 0.25, 0, x, y, B);
    gr.addColorStop(0, rgba(col, a));
    gr.addColorStop(0.6, rgba(col, a * 0.7));
    gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    g.fillRect(x - B, y - B * 1.3, B * 2, B * 2.4);
  };
  for (let i = 0; i < 11; i++) {
    const q = (i / 11) * TAU + r();
    blob(Math.cos(q) * 21, Math.sin(q) * 21, 15 + r() * 7, Math.sin(q) > 0.1 ? dark : mid, 0.7);
  }
  blob(0, 2, 27, mid, 0.85);
  for (let i = 0; i < 7; i++) blob((r() - 0.5) * 36, -6 - r() * 16, 8 + r() * 6, lit, 0.62);
  puffs.set(k, c);
  return c;
}

// ─── Trazos ───
const dot = (g, c, x, y, r, a) => {
  if (a < 0.01) return;
  g.globalAlpha = Math.min(1, a);
  g.drawImage(glowDot(c), x - r, y - r, r * 2, r * 2);
};
const ink = (g, c, w, a) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.globalAlpha = Math.max(0, Math.min(1, a));
  g.stroke();
};
const fill = (g, c, a = 1) => {
  g.fillStyle = c;
  g.globalAlpha = Math.max(0, Math.min(1, a));
  g.fill();
};
const add = (g) => { g.globalCompositeOperation = 'lighter'; };
const over = (g) => { g.globalCompositeOperation = 'source-over'; };
const trace = (g, P, n = P.length) => {
  g.beginPath();
  for (let i = 0; i < n; i += 2) g.lineTo(P[i], P[i + 1]);
  g.closePath();
};
const circle = (g, r, x = 0, y = 0) => {
  g.beginPath();
  g.arc(x, y, Math.max(0.001, r), 0, TAU);
};
// tramo de vida de una capa: empieza en at y dura d (partes de la animación)
const span = (u, at = 0, d = 1) => (u - at) / d;

// ─── Trozos: silueta de cada material y su acabado ───
const SHAPE = {
  rock: [1, -0.1, 0.62, 0.62, 0.05, 0.72, -0.35, 0.95, -0.98, 0.3, -0.7, -0.35, -0.75, -0.72, 0.1, -0.95, 0.5, -0.6],
  rock2: [0.8, 0.2, 0.3, 0.95, -0.6, 0.62, -1.05, -0.15, -0.45, -0.6, -0.1, -1, 0.7, -0.75],
  rock3: [1.15, 0.05, 0.45, 0.55, -0.55, 0.7, -0.9, 0.1, -0.85, -0.5, 0, -0.62, 0.6, -0.85],
  block: [0.9, -0.3, 0.6, 0.7, -0.5, 0.8, -0.95, -0.2, -0.2, -0.85],
  plate: [-1, -0.5, 0.3, -0.66, 0.5, -0.2, 1, -0.32, 0.8, 0.55, -0.7, 0.66],
  panel: [-0.95, -0.62, 0.95, -0.62, 0.95, 0.35, 0.45, 0.62, -0.95, 0.62],
  shard: [0, -1.5, 0.34, -0.2, 0.12, 1.2, -0.3, 0.3],
  gem: [0, -1.35, 0.55, -0.4, 0.42, 0.6, 0, 1.15, -0.42, 0.6, -0.55, -0.4],
  rib: [-1.5, -0.2, 1.5, -0.3, 1.4, 0.16, 0.2, 0.28, -1.4, 0.24],
  nut: [1, 0, 0.5, 0.87, -0.5, 0.87, -1, 0, -0.5, -0.87, 0.5, -0.87],
  rod: [-1.7, -0.22, 1.7, -0.22, 1.7, 0.22, -1.7, 0.22],
  nodule: Array.from({ length: 20 }, (_, i) => (i % 2 ? Math.sin : Math.cos)(((i >> 1) / 10) * TAU)),
  deck: [-1.1, -0.6, -0.3, -0.72, 0.5, -0.62, 0.9, -0.8, 1.15, -0.1, 0.85, 0.2, 1.05, 0.62, 0.1, 0.5, -0.4, 0.7, -0.95, 0.55, -0.8, 0],
  cube: [-0.86, -0.86, 0.86, -0.86, 0.86, 0.86, -0.86, 0.86],
  // Envases de los tóxicos: cada uno deja trozos SUYOS
  shell: [-1.15, -0.45, -0.5, -0.72, 0.25, -0.6, 0.6, -0.78, 1.15, -0.4, 0.95, 0.1, 1.1, 0.42, 0.3, 0.55, -0.1, 0.4, -0.75, 0.62, -0.95, 0.15], // pared curva desgarrada
  band: [-0.95, -0.55, 0.85, -0.62, 1.05, -0.1, 0.8, 0.5, -0.85, 0.58, -0.7, 0], // pared con franjas de peligro
  cap: [-0.95, 0.42, -0.9, -0.15, -0.6, -0.62, 0, -0.82, 0.6, -0.62, 0.9, -0.15, 0.95, 0.42, 0.4, 0.28, 0, 0.5, -0.45, 0.3], // culote o tapa abombada
  valve: [-0.3, 1, -0.34, 0.2, -0.95, 0.12, -0.95, -0.2, -0.3, -0.26, -0.3, -0.62, -0.62, -0.66, -0.62, -0.95, 0.62, -0.95, 0.62, -0.66, 0.3, -0.62, 0.3, -0.26, 0.58, -0.1, 0.34, 0.2, 0.3, 1],
  film: [-1.1, -0.2, -0.7, -0.75, -0.1, -0.5, 0.45, -0.85, 1.1, -0.35, 0.75, 0.1, 1, 0.6, 0.25, 0.5, -0.2, 0.9, -0.55, 0.45, -1, 0.5], // plástico rasgado
  glass: [-0.8, 0.5, 0.1, -1, 0.75, 0.35, 0.1, 0.62],
  armor: [-1, 0.1, -0.5, -0.8, 0.5, -0.8, 1, 0.1, 0.45, 0.25, 0.1, 0.6, -0.35, 0.3], // media placa hexagonal
  fin: [-1.35, -0.34, 1.35, -0.16, 1.2, 0.02, 1.35, 0.16, -1.35, 0.34, -1.1, 0],
  clod: [0.95, 0.1, 0.7, 0.6, 0.1, 0.55, -0.35, 0.85, -0.95, 0.35, -0.8, -0.3, -0.35, -0.75, 0.3, -0.6, 0.75, -0.55],
};
const stripes = (g, y0, y1) => { // franjas negras de peligro
  g.beginPath();
  for (let x = -0.7; x < 0.7; x += 0.42) { g.moveTo(x, y1); g.lineTo(x + 0.3, y0); g.lineTo(x + 0.5, y0); g.lineTo(x + 0.2, y1); g.closePath(); }
  fill(g, '#14120c', 0.9);
};
const DECO = {
  nodule(g, c) { // esfera mineral: luz y contraluz
    circle(g, 0.62, -0.18, -0.2);
    fill(g, mix(c, '#ffffff', 0.35), 0.8);
    circle(g, 0.2, -0.38, -0.42);
    fill(g, '#ffffff', 0.85);
  },
  deck(g, c) { // coraza con junta y ventanas encendidas
    g.beginPath();
    g.moveTo(-0.9, 0.06); g.lineTo(0.95, 0);
    ink(g, mix(c, '#000000', 0.7), 0.09, 0.85);
    g.beginPath();
    for (const x of [-0.62, -0.3, 0.02, 0.34]) g.rect(x, -0.38, 0.17, 0.17);
    fill(g, '#ffd98a', 1);
    trace(g, [-1, -0.56, -0.3, -0.68, 0.45, -0.6, 0.4, -0.5, -0.3, -0.56, -0.95, -0.44]);
    fill(g, '#ffffff', 0.5);
  },
  cube(g, c) { // terrazas
    for (const [k, w] of [[0.62, 0.45], [0.38, -0.35], [0.18, 0.7]]) {
      g.beginPath();
      g.rect(-k, -k, k * 2, k * 2);
      fill(g, w > 0 ? mix(c, '#ffffff', w) : mix(c, '#000000', -w), 0.95);
    }
  },
  panel(g, c) { // celdas solares
    g.beginPath();
    for (const x of [-0.45, 0, 0.45]) { g.moveTo(x, -0.62); g.lineTo(x, 0.62); }
    g.moveTo(-0.95, 0); g.lineTo(0.95, 0);
    ink(g, mix(c, '#ffffff', 0.55), 0.07, 0.8);
  },
  nut(g) {
    circle(g, 0.42);
    fill(g, '#0b1020', 0.9);
  },
  plate(g, c) { // remaches y junta
    g.beginPath();
    g.moveTo(-0.85, 0.1); g.lineTo(0.75, 0.05);
    ink(g, '#0b1020', 0.08, 0.55);
    for (const [x, y] of [[-0.7, -0.25], [-0.5, 0.4], [0.55, 0.3]]) { circle(g, 0.09, x, y); fill(g, mix(c, '#ffffff', 0.7), 0.9); }
  },
  gem(g, c) {
    trace(g, [0, -1.35, 0.55, -0.4, 0, 0.1]);
    fill(g, mix(c, '#ffffff', 0.75), 0.75);
  },
  rock(g, c) { // cráteres
    circle(g, 0.2, 0.15, 0.2);
    fill(g, mix(c, '#000000', 0.5), 0.8);
    circle(g, 0.11, -0.45, -0.05);
    fill(g, mix(c, '#000000', 0.5), 0.8);
  },
  shell(g, c) { // brillo del cilindro, junta y desconchones
    g.beginPath();
    g.moveTo(-1, -0.28); g.quadraticCurveTo(0, -0.52, 1, -0.26);
    ink(g, mix(c, '#ffffff', 0.6), 0.13, 0.85);
    g.beginPath();
    g.moveTo(-0.85, 0.22); g.quadraticCurveTo(0, 0.02, 0.92, 0.2);
    ink(g, '#0b0f08', 0.07, 0.6);
    trace(g, [-0.35, -0.12, -0.1, -0.2, 0.02, -0.04, -0.2, 0.06]);
    fill(g, '#c3c8cc', 0.8);
  },
  band(g) { stripes(g, -0.5, 0.5); },
  cap(g, c) {
    g.beginPath();
    g.moveTo(-0.72, -0.12); g.quadraticCurveTo(-0.45, -0.6, 0.12, -0.64);
    ink(g, mix(c, '#ffffff', 0.7), 0.13, 0.85);
    g.beginPath();
    g.moveTo(-0.9, 0.12); g.quadraticCurveTo(0, -0.06, 0.9, 0.12);
    ink(g, '#0b0f08', 0.08, 0.6);
  },
  valve(g) { // caña con rosca y volante
    g.beginPath();
    for (const y of [0.42, 0.62, 0.82]) { g.moveTo(-0.3, y); g.lineTo(0.3, y - 0.07); }
    ink(g, '#0b1020', 0.07, 0.75);
    g.beginPath();
    g.moveTo(-0.5, -0.82); g.lineTo(0.5, -0.82);
    ink(g, '#dc2626', 0.17, 0.95);
  },
  film(g, c) { // pliegues del plástico
    g.beginPath();
    g.moveTo(-0.75, -0.3); g.quadraticCurveTo(-0.2, -0.05, 0.6, -0.45);
    g.moveTo(-0.5, 0.25); g.quadraticCurveTo(0, 0, 0.65, 0.3);
    ink(g, mix(c, '#ffffff', 0.7), 0.08, 0.8);
  },
  glass(g) {
    trace(g, [-0.35, 0.3, 0.05, -0.65, 0.2, -0.1]);
    fill(g, '#ffffff', 0.75);
  },
  armor(g, c) { // filo de peligro y pernos hundidos
    trace(g, [-0.5, -0.78, 0.5, -0.78, 0.62, -0.5, -0.62, -0.5]);
    fill(g, '#eab308', 0.95);
    g.beginPath();
    for (const x of [-0.42, -0.08, 0.26]) { g.moveTo(x, -0.5); g.lineTo(x + 0.16, -0.78); }
    ink(g, '#14120c', 0.11, 0.95);
    g.beginPath();
    g.moveTo(-0.7, -0.2); g.lineTo(0.75, -0.2);
    ink(g, mix(c, '#ffffff', 0.5), 0.07, 0.7);
  },
  fin(g, c) { // aleta: canto pulido y la raíz aún caliente
    g.beginPath();
    g.moveTo(-1.2, -0.2); g.lineTo(1.25, -0.08);
    ink(g, mix(c, '#ffffff', 0.7), 0.1, 0.9);
    trace(g, [-1.35, -0.34, -0.85, -0.3, -0.9, 0.3, -1.35, 0.34, -1.1, 0]);
    fill(g, '#fb923c', 0.9);
  },
  clod(g) { // brillo húmedo y burbuja
    g.beginPath();
    g.moveTo(-0.55, -0.22); g.quadraticCurveTo(-0.3, -0.55, 0.12, -0.42);
    ink(g, '#eaf59a', 0.14, 0.85);
    circle(g, 0.12, 0.2, 0.25);
    fill(g, '#c9dd3c', 0.95);
  },
  rod(g, c) {
    g.beginPath();
    for (const x of [-0.9, 0, 0.9]) { g.moveTo(x, -0.22); g.lineTo(x, 0.22); }
    ink(g, mix(c, '#000000', 0.6), 0.12, 0.8);
  },
};

// ─── CAPAS: cada una devuelve su pintor (g, u) ───
const L = {
  flash: ({ c = '#ffffff', r = 0.7, d = 0.16, at = 0, star = 0 }) => (g, u) => {
    const k = span(u, at, d);
    if (k < 0 || k >= 1) return;
    const q = r * boxAt(u);
    add(g);
    dot(g, c, 0, 0, q * (0.7 + 0.3 * k), 1 - k);
    dot(g, '#ffffff', 0, 0, q * 0.45 * (1 - k * 0.5), 1 - k);
    for (let i = 0; i < star; i++) {
      g.save();
      g.rotate((i / star) * Math.PI + 0.35);
      g.globalAlpha = 1 - k;
      g.drawImage(glowDot(c), -q * 1.2, -q * 0.055, q * 2.4, q * 0.11);
      g.restore();
    }
  },
  halo: ({ c, r = 0.8, a = 0.4, d = 1 }) => (g, u) => {
    if (u >= d) return;
    add(g);
    dot(g, c, 0, 0, r * boxAt(u), a * (1 - u / d) ** 1.5);
  },
  // frente nítido, aire empujado por detrás y un filo claro
  wave: ({ c, v = 0.92, w = 0.2, d = 0.45, at = 0, hi = '#ffffff', a = 1, cut = 0 }) => (g, u) => {
    const k = span(u, at, d);
    if (k <= 0 || k >= 1) return;
    const r = v * ease(k, 2.6);
    const f = (1 - k) ** 0.8 * a;
    const b = Math.max(0.001, r - w * (0.4 + 0.6 * k));
    add(g);
    const q = g.createRadialGradient(0, 0, b, 0, 0, r);
    q.addColorStop(0, rgba(c, 0));
    q.addColorStop(0.75, rgba(c, 0.35));
    q.addColorStop(1, rgba(c, 0.95));
    circle(g, r);
    g.arc(0, 0, b, TAU, 0, true);
    g.fillStyle = q;
    g.globalAlpha = f;
    g.fill();
    if (cut) g.setLineDash([(r * TAU) / cut * 0.7, (r * TAU) / cut * 0.3]);
    circle(g, r);
    ink(g, hi, 0.022 * (1 - k * 0.6), f);
    g.setLineDash([]);
  },
  implode: ({ c, r = 0.42, d = 0.2, n = 9 }) => (g, u) => {
    const k = u / d;
    if (k >= 1) return;
    add(g);
    circle(g, r * (1 - k));
    ink(g, c, 0.03, k);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const q = (i / n) * TAU + k;
      const r0 = r * (1.02 - k);
      g.moveTo(Math.cos(q) * r0, Math.sin(q) * r0);
      g.lineTo(Math.cos(q) * r0 * 0.5, Math.sin(q) * r0 * 0.5);
    }
    ink(g, c, 0.018, 0.9);
  },
  ray: ({ c, n = 8, v = 0.95, w = 0.05, d = 0.45 }) => {
    const P = fan(n);
    return (g, u) => {
      const k = u / d;
      if (k >= 1) return;
      add(g);
      for (const [col, m] of [[c, 1], ['#ffffff', 0.4]]) {
        g.beginPath();
        for (const p of P) {
          const r = v * (0.6 + 0.4 * p.v) * ease(k, 3);
          const h = w * m * p.s * (1 - k * 0.7);
          const b = r * Math.max(0, k * 1.3 - 0.35);
          const C = Math.cos(p.a);
          const S = Math.sin(p.a);
          g.moveTo(C * r, S * r);
          g.lineTo(C * b - S * h, S * b + C * h);
          g.lineTo(C * b + S * h, S * b - C * h);
          g.closePath();
        }
        fill(g, col, (1 - k) * (m === 1 ? 0.75 : 1));
      }
    };
  },
  fire: ({ c = ['#fff7d6', '#fb923c', '#9a2a0c'], n = 7, r = 0.3, v = 0.42, d = 0.55 }) => {
    const P = fan(n);
    return (g, u) => {
      const k = u / d;
      if (k >= 1) return;
      const img = puff(...c);
      add(g);
      for (const p of P) {
        const q = k / p.l;
        if (q >= 1) continue;
        const e = p.v * v * ease(q, 3) * (p.i % 3 ? 1 : 0.35);
        const s = r * p.s * (0.45 + 0.75 * ease(q, 4));
        g.save();
        g.translate(Math.cos(p.a) * e, Math.sin(p.a) * e);
        g.rotate(p.q + p.w * 0.08 * q);
        g.globalAlpha = Math.min(1, (1 - q) * 1.6);
        g.drawImage(img, -s, -s, s * 2, s * 2);
        g.restore();
      }
      dot(g, c[0], 0, 0, r * 0.9 * (1 - k * 0.5), (1 - k) ** 2);
    };
  },
  smoke: ({ c, n = 5, r = 0.3, v = 0.45, a = 0.7, d = 1, at = 0, cone }) => {
    const P = fan(n, cone);
    const C = Array.isArray(c) ? c : [mix(c, '#ffffff', 0.35), c, mix(c, '#000000', 0.55)];
    return (g, u) => {
      const k = span(u, at, d);
      if (k <= 0 || k >= 1) return;
      const img = puff(...C);
      over(g);
      for (const p of P) {
        const e = p.v * v * ease(k, 2.4) * (p.i % 3 ? 1 : 0.3);
        const s = r * p.s * (0.4 + 0.8 * ease(k, 2.4));
        g.save();
        g.translate(Math.cos(p.a) * e, Math.sin(p.a) * e);
        g.rotate(p.q * 0.2 + p.w * 0.12 * k);
        g.globalAlpha = a * 0.85 * Math.min(1, k * 9) * (1 - k) ** 1.5;
        g.drawImage(img, -s, -s, s * 2, s * 2);
        g.restore();
      }
    };
  },
  // chispas: aguja que sale disparada, con la cola que se afina y el corazón blanco
  spark: ({ c = '#fbbf24', h = '#ffffff', n = 12, v = 0.92, w = 0.02, len = 0.2, d = 0.6, at = 0, cone }) => {
    const P = fan(n, cone);
    return (g, u) => {
      const k0 = span(u, at, d);
      if (k0 <= 0 || k0 >= 1) return;
      add(g);
      for (const [col, m, al, ln] of [[c, 2.6, 0.22, 1], [c, 1, 0.95, 1], [h, 0.5, 1, 0.5]]) {
        g.beginPath();
        for (const p of P) {
          const k = k0 / p.l;
          if (k >= 1) continue;
          const r1 = v * p.v * ease(k, 2.4);
          const r0 = v * p.v * ease(Math.max(0, k - len * ln), 2.4);
          const q = w * m * p.s * (1 - k) ** 0.6;
          const C = Math.cos(p.a);
          const S = Math.sin(p.a);
          g.moveTo(C * r0, S * r0);
          g.lineTo(C * r1 - S * q, S * r1 + C * q);
          g.arc(C * r1, S * r1, q, p.a + Math.PI / 2, p.a - Math.PI / 2, true);
          g.closePath();
        }
        fill(g, col, al);
      }
    };
  },
  arc: ({ c, n = 5, r = 0.85, d = 0.5, w = 0.026 }) => (g, u) => {
    const k = u / d;
    if (k >= 1) return;
    const z = rnd(37 + Math.floor(u * 40) * 101);
    const e = r * (0.35 + 0.65 * ease(k, 4));
    add(g);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      let a = ((i + z()) / n) * TAU;
      g.moveTo(0, 0);
      for (let s = 1; s <= 6; s++) {
        a += (z() - 0.5) * 0.65;
        g.lineTo(Math.cos(a) * e * (s / 6), Math.sin(a) * e * (s / 6));
        if (s === 4) { // rama
          const b = a + (z() - 0.5) * 1.8;
          g.lineTo(Math.cos(a) * e * 0.66 + Math.cos(b) * e * 0.2, Math.sin(a) * e * 0.66 + Math.sin(b) * e * 0.2);
          g.moveTo(Math.cos(a) * e * 0.66, Math.sin(a) * e * 0.66);
        }
      }
    }
    ink(g, c, w * 3.2, 0.28 * (1 - k));
    ink(g, c, w, 1 - k);
    ink(g, '#ffffff', w * 0.4, 1 - k);
  },
  // sólidos con cara en luz, cara en sombra, canto y, si salen calientes, borde al rojo
  rock: ({ c, sh = 'rock', n = 7, s = 0.11, v = 0.8, hot = null, glow = 0, d = 1, cone, k: K = 2.6 }) => {
    const P = fan(n, cone);
    const cs = Array.isArray(c) ? c : [c];
    const shs = Array.isArray(sh) ? sh : [sh];
    return (g, u) => {
      const k = u / d;
      if (k >= 1) return;
      const f = Math.min(1, (1 - k) * 2.8);
      for (const p of P) {
        const e = v * p.v * ease(k, K);
        const z = s * p.s * (1 - 0.35 * k * k);
        const name = shs[p.i % shs.length];
        const S = SHAPE[name === 'rock' && p.i % 3 ? `rock${(p.i % 3) + 1}` : name];
        const col = cs[p.i % cs.length];
        const fl = Math.cos(p.q + p.w * u * 1.3);
        g.save();
        g.translate(Math.cos(p.a) * e, Math.sin(p.a) * e);
        if (glow) {
          add(g);
          dot(g, col, 0, 0, z * 2, glow * f);
        }
        over(g);
        g.rotate(p.q + p.w * ease(k, 1.6) * 0.8);
        g.scale(z, z * (0.4 + 0.6 * Math.abs(fl)));
        trace(g, S);
        fill(g, col, f);
        DECO[name]?.(g, col);
        g.globalAlpha = f;
        trace(g, S, Math.ceil(S.length / 4) * 2);
        fill(g, fl > 0 ? '#ffffff' : '#000000', f * (fl > 0 ? 0.3 : 0.4));
        trace(g, S);
        ink(g, mix(col, '#000000', 0.7), 0.13, f * 0.85);
        if (hot && k < 0.75) {
          add(g);
          g.beginPath();
          for (let i = Math.ceil(S.length / 4) * 2 - 2; i <= S.length; i += 2) g.lineTo(S[i % S.length], S[(i + 1) % S.length]);
          ink(g, hot, 0.26, (1 - k / 0.75) * 0.9);
        }
        g.restore();
      }
    };
  },
  drop: ({ c, n = 10, s = 0.055, v = 0.82, d = 0.85, cone, thick = 0 }) => {
    const P = fan(n, cone);
    const cols = [[mix(c, '#000000', 0.6), 1.3], [c, 1], [mix(c, '#ffffff', 0.75), 0.3]];
    return (g, u) => {
      const k0 = u / d;
      if (k0 >= 1) return;
      over(g);
      cols.forEach(([col, m], j) => {
        g.beginPath();
        for (const p of P) {
          const k = k0 / p.l;
          if (k >= 1) continue;
          const e = v * p.v * ease(k, 2.6);
          const z = s * p.s * (1 - k * k * 0.75) * m;
          const st = 1 + (1 - k) * (thick ? 0.7 : 1.7); // se estira al volar
          const C = Math.cos(p.a);
          const S = Math.sin(p.a);
          const o = j === 2 ? -z * 0.9 : 0;
          g.moveTo(C * (e + o) + C * z * st, S * (e + o) + S * z * st);
          g.ellipse(C * (e + o), S * (e + o), z * st, z / Math.sqrt(st), p.a, 0, TAU);
          if (j < 2 && thick) { // hilo de baba hasta la gota de atrás
            g.moveTo(C * e * 0.72 + z * 0.55, S * e * 0.72);
            g.arc(C * e * 0.72, S * e * 0.72, z * 0.55, 0, TAU);
          }
        }
        fill(g, col, Math.min(1, (1 - k0) * 3));
      });
    };
  },
  // chorros: lenguas de líquido que salen del reventón, engordan en la punta y se cortan
  jet: ({ c, hi = '#ffffff', n = 7, v = 0.8, w = 0.07, d = 0.6, cone }) => {
    const P = fan(n, cone);
    const cols = [[mix(c, '#000000', 0.78), 1.5], [c, 1], [hi, 0.32]];
    return (g, u) => {
      const k0 = u / d;
      if (k0 >= 1) return;
      over(g);
      cols.forEach(([col, m], j) => {
        g.beginPath();
        for (const p of P) {
          const k = k0 / p.l;
          if (k >= 1) continue;
          const r1 = v * p.v * ease(k, 2.8);
          const r0 = r1 * Math.max(0, k * 1.35 - 0.3); // la raíz se despega y alcanza a la punta
          const z = w * p.s * (1 - k * k * 0.7) * m;
          const bend = (p.q % 1 - 0.5) * 0.35 * r1;
          const C = Math.cos(p.a);
          const S = Math.sin(p.a);
          const mx = (r0 + r1) / 2;
          const o = j === 2 ? -z * 0.9 : 0;
          g.moveTo(C * r0, S * r0);
          g.quadraticCurveTo(C * mx - S * (bend + z * 0.45 + o), S * mx + C * (bend + z * 0.45 + o), C * r1 - S * (z + o), S * r1 + C * (z + o));
          g.arc(C * r1 - S * o, S * r1 + C * o, z, p.a + Math.PI / 2, p.a - Math.PI / 2, true);
          g.quadraticCurveTo(C * mx - S * (bend - z * 0.45 + o), S * mx + C * (bend - z * 0.45 + o), C * r0, S * r0);
        }
        fill(g, col, Math.min(1, (1 - k0) * 3.2));
      });
    };
  },
  mote: ({ c, n = 16, s = 0.016, v = 0.9, d = 1, turn = 0, sq = 0, dark = 0 }) => {
    const P = fan(n);
    return (g, u) => {
      const k = u / d;
      if (k >= 1) return;
      if (dark) over(g);
      else add(g);
      for (let lv = 0; lv < 3; lv++) { // tres brillos: titilan sin ir una a una
        g.beginPath();
        for (const p of P) {
          if ((p.i + Math.floor(u * 14)) % 3 !== lv) continue;
          const q = p.a + turn * ease(k, 2) * (p.i % 2 ? 1 : 0.6);
          const e = v * p.v * ease(k, 2.2);
          const z = s * p.s * (1 - k * 0.7);
          const x = Math.cos(q) * e;
          const y = Math.sin(q) * e;
          if (sq) g.rect(x - z, y - z, z * 2, z * 2);
          else { g.moveTo(x + z, y); g.arc(x, y, z, 0, TAU); }
        }
        fill(g, c, (1 - k) ** 0.7 * (0.45 + lv * 0.28));
      }
    };
  },
  // escarcha: grietas de hielo que corren desde el centro, se ramifican y se deshacen
  frost: ({ c = '#e0f2fe', n = 6, r = 0.8, d = 0.9 }) => {
    const T = list(n, (i) => {
      let a = ((i + R() * 0.7) / n) * TAU;
      let x = 0;
      let y = 0;
      const S = [];
      const l = r * (0.6 + R() * 0.4);
      for (let k = 0; k < 5; k++) {
        a += (R() - 0.5) * 0.55;
        const X = x + Math.cos(a) * l * 0.2;
        const Y = y + Math.sin(a) * l * 0.2;
        S.push([x, y, X, Y]);
        if (k > 0) {
          const b = a + (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.5);
          const m = l * (0.1 + R() * 0.16);
          S.push([X, Y, X + Math.cos(b) * m, Y + Math.sin(b) * m]);
        }
        x = X;
        y = Y;
      }
      return S;
    });
    return (g, u) => {
      const k = u / d;
      if (k >= 1) return;
      const e = ease(Math.min(1, k * 2), 3);
      const f = Math.min(1, (1 - k) * 1.8);
      add(g);
      g.beginPath();
      for (const S of T) for (const q of S) {
        g.moveTo(q[0] * e, q[1] * e);
        g.lineTo(q[2] * e, q[3] * e);
      }
      ink(g, '#7dd3fc', 0.07, f * 0.25);
      ink(g, c, 0.02, f * 0.9);
    };
  },
  // símbolos de la reliquia girando en un aro
  rune: ({ c, n = 7, r = 0.72, s = 0.1, d = 1 }) => (g, u) => {
    const k = u / d;
    if (k >= 1) return;
    const e = r * ease(k, 2.4);
    const f = Math.min(1, k * 8) * Math.min(1, (1 - k) * 2);
    add(g);
    circle(g, e * 1.16);
    ink(g, c, 0.012, f * 0.7);
    circle(g, e * 0.84);
    ink(g, c, 0.012, f * 0.5);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.9;
      const x = Math.cos(a) * e;
      const y = Math.sin(a) * e;
      const G = [[0, -1, 0.7, 0, 0, 1, -0.7, 0, 0, -1], [-0.6, -0.9, 0.6, -0.9, 0, 0, 0, 1], [-0.6, 0.9, 0, -0.9, 0.6, 0.9, -0.3, 0.2]][i % 3];
      const C = Math.cos(a + 1.57) * s;
      const S = Math.sin(a + 1.57) * s;
      for (let j = 0; j < G.length; j += 2) {
        const X = x + G[j] * C - G[j + 1] * S;
        const Y = y + G[j] * S + G[j + 1] * C;
        if (j) g.lineTo(X, Y);
        else g.moveTo(X, Y);
      }
    }
    ink(g, c, 0.06, f * 0.35);
    ink(g, '#faf5ff', 0.022, f);
  },
  // esporas: célula con membrana y núcleo
  cell: ({ c, n = 11, s = 0.075, v = 0.78, d = 1 }) => {
    const P = fan(n);
    return (g, u) => {
      const k = u / d;
      if (k >= 1) return;
      const f = Math.min(1, (1 - k) * 2.2);
      over(g);
      for (const m of [0, 1]) {
        g.beginPath();
        for (const p of P) {
          const q = p.a + Math.sin(u * 5 + p.q) * 0.12;
          const e = v * p.v * ease(k, 2.2);
          const z = s * p.s * (m ? 0.36 : 1) * (0.7 + 0.3 * ease(k, 5));
          g.moveTo(Math.cos(q) * e + z, Math.sin(q) * e);
          g.arc(Math.cos(q) * e, Math.sin(q) * e, z, 0, TAU);
        }
        fill(g, m ? mix(c, '#ffffff', 0.6) : c, f * (m ? 0.95 : 0.3));
        if (!m) ink(g, mix(c, '#ffffff', 0.35), 0.014, f * 0.9);
      }
    };
  },
  // trébol radiactivo que se abre girando
  blade: ({ c, r = 0.7, d = 0.7 }) => (g, u) => {
    const k = u / d;
    if (k >= 1) return;
    const e = r * ease(k, 3);
    add(g);
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + k * 0.8;
      g.moveTo(Math.cos(a - 0.5) * e * 0.3, Math.sin(a - 0.5) * e * 0.3);
      g.arc(0, 0, e, a - 0.5, a + 0.5);
      g.arc(0, 0, e * 0.3, a + 0.5, a - 0.5, true);
      g.closePath();
    }
    fill(g, c, 0.42 * (1 - k));
    ink(g, mix(c, '#ffffff', 0.5), 0.018, 0.9 * (1 - k));
  },
};

// ─── RECETAS ─── R: radio en el mundo (para una pieza de radio 0,015) · t: segundos · f: dibujos
const DUST = ['#d6cfc4', '#8a8178', '#3b352f'];

const BLAST = {
  // ── Chatarra y tesoros ──
  // (config/debris.js elige material: cada pieza deja trozos de lo que está hecha)
  normal: { R: 0.07, t: 0.8, of: [['smoke', { c: '#64748b', n: 4, r: 0.24, v: 0.3, a: 0.45 }], ['wave', { c: '#cbd5e1', w: 0.1, d: 0.32, a: 0.6 }], ['rock', { c: ['#dbe4ef', '#93a0b3', '#566274', '#c23a2e'], sh: ['plate', 'nut', 'rib', 'plate', 'shard'], n: 10, s: 0.12, hot: '#fdba74' }], ['spark', { c: '#fbbf24', n: 12, d: 0.5 }], ['flash', { c: '#fef3c7', r: 0.55, d: 0.14 }]] },
  tile: { R: 0.07, t: 0.85, of: [['smoke', { c: DUST, n: 6, r: 0.27, v: 0.38, a: 0.6 }], ['rock', { c: ['#2b303a', '#3d4450', '#1c2027'], sh: ['cube', 'glass', 'block'], n: 9, s: 0.115 }], ['rock', { c: ['#e8e2d6', '#ea6a2a'], sh: 'film', n: 4, s: 0.1, v: 0.6 }], ['mote', { c: '#ffffff', n: 12, s: 0.02 }], ['flash', { c: '#fed7aa', r: 0.5 }]] },
  fiber: { R: 0.07, t: 0.85, of: [['smoke', { c: ['#6b7280', '#2b303a', '#0b0e14'], n: 5, r: 0.26, v: 0.34, a: 0.65 }], ['rock', { c: ['#3d4450', '#23272f', '#5b6472'], sh: ['shard', 'shard', 'panel'], n: 9, s: 0.12 }], ['rock', { c: '#aab6c6', sh: 'rod', n: 9, s: 0.045, v: 0.94 }], ['flash', { c: '#dbeafe', r: 0.5, star: 1 }]] },
  foil: { R: 0.072, t: 1.05, of: [['halo', { c: '#f0a02c', a: 0.3, d: 0.5 }], ['rock', { c: ['#eef3f9', '#ffd166', '#a4b0c0', '#f0a02c'], sh: 'film', n: 13, s: 0.12, v: 0.78, k: 1.8 }], ['mote', { c: '#fff3c4', n: 18, s: 0.02, turn: 0.7 }], ['flash', { c: '#fff8dc', r: 0.6, star: 3 }]] },
  tank: { R: 0.082, t: 0.95, of: [['implode', { c: '#e2e8f0', d: 0.12, n: 10 }], ['smoke', { c: ['#ffffff', '#cfe0f0', '#8296ae'], n: 9, r: 0.28, v: 0.58, a: 0.7 }], ['ray', { c: '#f1f7ff', n: 5, w: 0.1, d: 0.28 }], ['wave', { c: '#e2eefc', d: 0.3, w: 0.16 }], ['rock', { c: ['#cdd7e4', '#7d8ba0', '#c23a2e'], sh: ['shell', 'cap', 'shell', 'nut'], n: 8, s: 0.13, v: 0.86 }], ['flash', { c: '#ffffff', r: 0.7, star: 1 }]] },
  satellite: { R: 0.078, t: 0.85, of: [['smoke', { c: '#475569', n: 4, r: 0.24, v: 0.3, a: 0.45 }], ['wave', { c: '#ff9d3c', w: 0.12, d: 0.34, a: 0.7 }], ['rock', { c: ['#2647b8', '#3f66e0', '#e8a02e'], sh: ['panel', 'panel', 'film'], n: 7, s: 0.13 }], ['rock', { c: ['#86adff', '#dbe7ff'], sh: 'glass', n: 11, s: 0.06, v: 0.94, glow: 0.25 }], ['arc', { c: '#67e8f9', n: 3, r: 0.55, d: 0.4 }], ['flash', { c: '#fdba74', r: 0.6, star: 2 }]] },
  circuit: { R: 0.075, t: 0.85, of: [['smoke', { c: '#3f4a44', n: 4, r: 0.23, v: 0.3, a: 0.5 }], ['arc', { c: '#7dffc0', n: 6, r: 0.8, d: 0.45 }], ['rock', { c: ['#168a4c', '#2a303b', '#0f6b39'], sh: ['panel', 'cube', 'shard'], n: 9, s: 0.115 }], ['rock', { c: '#ffd86b', sh: 'rod', n: 8, s: 0.04, v: 0.94, glow: 0.3 }], ['spark', { c: '#fde047', n: 12, d: 0.45 }], ['flash', { c: '#d9ffe8', r: 0.6, star: 2 }]] },
  battery: { R: 0.085, t: 1, of: [['smoke', { c: ['#a8968a', '#4b423c', '#14100e'], n: 6, r: 0.27, v: 0.42, a: 0.65 }], ['fire', { c: ['#fff3c4', '#ff8a2c', '#8a1d06'], n: 7, r: 0.24, v: 0.4, d: 0.45 }], ['rock', { c: ['#e8a02e', '#c97a1e', '#566274'], sh: ['rod', 'cap', 'plate'], n: 8, s: 0.11, hot: '#ff8a2c' }], ['arc', { c: '#ffd08a', n: 5, r: 0.75, d: 0.4 }], ['drop', { c: '#ffb35c', n: 10, s: 0.035, v: 0.92 }], ['flash', { c: '#fff0d0', r: 0.75, star: 2 }]] },
  brass: { R: 0.076, t: 0.85, of: [['smoke', { c: '#5a4a3c', n: 4, r: 0.23, v: 0.3, a: 0.45 }], ['wave', { c: '#ffb35c', w: 0.11, d: 0.34, a: 0.7 }], ['rock', { c: ['#e8a02e', '#dfe7f1', '#cf7a3c', '#8b98aa'], sh: ['rib', 'shell', 'nut', 'plate'], n: 10, s: 0.115, hot: '#fdba74' }], ['spark', { c: '#ffd08a', n: 14, d: 0.5 }], ['flash', { c: '#ffedd5', r: 0.6, star: 2 }]] },
  ion: { R: 0.088, t: 0.95, of: [['implode', { c: '#a5e4ff', d: 0.15 }], ['halo', { c: '#1f8fe0', a: 0.65 }], ['jet', { c: '#4db8ff', hi: '#eafaff', n: 7, v: 0.8, w: 0.05 }], ['wave', { c: '#7fd4ff', at: 0.06, d: 0.36, w: 0.14 }], ['rock', { c: ['#e8a02e', '#dfe7f1', '#566274'], sh: ['shell', 'film', 'rib'], n: 8, s: 0.115 }], ['flash', { c: '#e4f6ff', r: 0.75, star: 2 }]] },
  military: { R: 0.09, t: 0.95, of: [['smoke', { c: ['#7f8ba3', '#333d52', '#0b1120'], n: 6, r: 0.29, v: 0.42, a: 0.7 }], ['fire', { n: 6, r: 0.24, v: 0.36, d: 0.42 }], ['wave', { c: '#4f9dff', w: 0.16, d: 0.34 }], ['rock', { c: ['#3a4a6b', '#6f88ba', '#212d47'], sh: ['nut', 'armor', 'nut', 'shard'], n: 10, s: 0.12, hot: '#4f9dff' }], ['arc', { c: '#8fd0ff', n: 5, r: 0.7, d: 0.4 }], ['spark', { c: '#fb923c', n: 12 }], ['flash', { c: '#eaf4ff', r: 0.85, star: 2 }]] },
  beam: { R: 0.095, t: 0.95, of: [['implode', { c: '#8fd0ff', d: 0.14, n: 12 }], ['halo', { c: '#1f6fe0', a: 0.7 }], ['ray', { c: '#7fc4ff', n: 8, w: 0.05, d: 0.36 }], ['wave', { c: '#4f9dff', at: 0.05, d: 0.34, w: 0.18 }], ['arc', { c: '#a8dcff', n: 6, r: 0.88, d: 0.5 }], ['rock', { c: ['#3a4a6b', '#6f88ba', '#7fd0ff'], sh: ['shard', 'rib', 'gem'], n: 10, s: 0.11, glow: 0.2 }], ['mote', { c: '#d4edff', n: 14 }], ['flash', { c: '#eaf4ff', r: 0.8, star: 4 }]] },
  ordnance: { R: 0.11, t: 1.15, of: [['smoke', { c: ['#a8968a', '#4b423c', '#14100e'], n: 8, r: 0.29, v: 0.48, a: 0.7 }], ['fire', { c: ['#fff7d6', '#ff8a2c', '#8a1d06'], n: 11, r: 0.27, v: 0.5, d: 0.5 }], ['ray', { c: '#ffb35c', n: 8, w: 0.045, d: 0.3 }], ['wave', { c: '#fb923c', d: 0.3 }], ['rock', { c: ['#3a4a6b', '#6f88ba', '#212d47'], sh: ['fin', 'shell', 'cap'], n: 9, s: 0.1, v: 0.88, hot: '#ff8a2c' }], ['spark', { c: '#ffd08a', n: 22 }], ['flash', { c: '#fff7ed', r: 0.95, d: 0.18, star: 4 }]] },
  special: { R: 0.085, t: 0.85, of: [['implode', { c: '#a5f3fc' }], ['halo', { c: '#0891b2', a: 0.6 }], ['wave', { c: '#22d3ee', at: 0.12, d: 0.45 }], ['ray', { c: '#22d3ee', n: 7, w: 0.04, d: 0.5 }], ['rock', { c: ['#22d3ee', '#a5f3fc', '#0e7490'], sh: ['gem', 'shard'], n: 11, s: 0.095, glow: 0.45 }], ['mote', { c: '#ecfeff', n: 16 }], ['flash', { c: '#a5f3fc', r: 0.6, at: 0.1, star: 3 }]] },
  vial: { R: 0.085, t: 1.15, of: [['halo', { c: '#14b8a6', a: 0.6 }], ['rock', { c: ['#d6fbff', '#8ff0f5'], sh: 'glass', n: 14, s: 0.075, v: 0.92, glow: 0.3 }], ['drop', { c: '#4ff0dc', n: 16, s: 0.055, v: 0.8 }], ['cell', { c: '#a7fff0', n: 10 }], ['wave', { c: '#5eead4', d: 0.34, w: 0.12 }], ['flash', { c: '#d9fffa', r: 0.65, star: 2 }]] },
  quantum: { R: 0.088, t: 1.1, of: [['implode', { c: '#a5f3fc', d: 0.2 }], ['halo', { c: '#0891b2', a: 0.6 }], ['arc', { c: '#5eeaff', n: 5, r: 0.75, d: 0.4 }], ['rock', { c: ['#334155', '#22d3ee', '#1e293b'], sh: ['cube', 'panel', 'shard'], n: 8, s: 0.105, hot: '#22d3ee' }], ['rock', { c: '#ffd86b', sh: 'rod', n: 8, s: 0.04, v: 0.95, glow: 0.3 }], ['mote', { c: '#cffafe', n: 34, sq: 1, turn: 1.2, s: 0.02 }], ['flash', { c: '#a5f3fc', r: 0.65, at: 0.08, star: 3 }]] },
  amethyst: { R: 0.095, t: 1.3, of: [['halo', { c: '#a855f7', a: 0.7 }], ['ray', { c: '#e879f9', n: 7, w: 0.05, d: 0.45 }], ['wave', { c: '#d8b4fe', d: 0.38, w: 0.14 }], ['rock', { c: ['#c06bff', '#f0b8ff', '#7e22ce'], sh: ['gem', 'gem', 'shard'], n: 14, s: 0.1, v: 0.86, glow: 0.4, k: 2.2 }], ['mote', { c: '#f5e1ff', n: 20, turn: -1.2, s: 0.018 }], ['flash', { c: '#fbeaff', r: 0.7, star: 4 }]] },
  ancient: { R: 0.09, t: 1.35, of: [['smoke', { c: ['#c4b5fd', '#6b21a8', '#1e0b36'], n: 6, r: 0.3, v: 0.36, a: 0.5 }], ['halo', { c: '#a855f7', a: 0.55 }], ['rune', { c: '#c084fc' }], ['rock', { c: ['#7c5cab', '#c8b88a', '#4c2a85'], sh: ['block', 'shard'], n: 8, s: 0.1, v: 0.6, hot: '#e9d5ff', k: 1.8 }], ['mote', { c: '#e9d5ff', n: 20, turn: 1.6, s: 0.018 }], ['flash', { c: '#c084fc', r: 0.55 }]] },
  legendary: { R: 0.12, t: 1.2, of: [['halo', { c: '#f59e0b', a: 0.7 }], ['ray', { c: '#fbbf24', n: 14, w: 0.05, d: 0.6 }], ['wave', { c: '#fbbf24', d: 0.4 }], ['wave', { c: '#fde68a', v: 0.62, at: 0.14, d: 0.5, w: 0.08 }], ['rock', { c: ['#fbbf24', '#fde68a', '#b45309'], sh: ['gem', 'plate', 'shard'], n: 10, s: 0.08, glow: 0.4 }], ['mote', { c: '#fef3c7', n: 26, turn: 0.5 }], ['flash', { c: '#fef3c7', r: 0.95, d: 0.22, star: 4 }]] },
  cosmic: { R: 0.13, t: 1.4, of: [['implode', { c: '#ffffff', r: 0.6, d: 0.16, n: 16 }], ['smoke', { c: ['#f0abfc', '#7c3aed', '#1e0b36'], n: 8, r: 0.32, v: 0.5, a: 0.55 }], ['halo', { c: '#8b5cf6', a: 0.8 }], ['wave', { c: '#7dd3fc', at: 0.1, d: 0.42, w: 0.2 }], ['wave', { c: '#fbbf24', v: 0.62, at: 0.2, d: 0.5, w: 0.08 }], ['arc', { c: '#c4d8ff', n: 6, r: 0.85, d: 0.5 }], ['rock', { c: ['#fbbf24', '#fde68a', '#b45309'], sh: ['rib', 'plate', 'gem'], n: 10, s: 0.085, glow: 0.3 }], ['mote', { c: '#ffffff', n: 34, turn: 1.8, s: 0.018 }], ['flash', { c: '#ffffff', r: 1, at: 0.08, d: 0.2, star: 5 }]] },
  hulk_frag: { R: 0.07, t: 0.8, of: [['flash', { c: '#fdba74', r: 0.5 }], ['smoke', { c: '#4c3b78', n: 4, r: 0.24, v: 0.3, a: 0.5 }], ['wave', { c: '#a78bfa', w: 0.1, d: 0.35, a: 0.7 }], ['rock', { c: ['#9680e6', '#564792', '#c9c4dc'], sh: ['deck', 'rib', 'plate'], n: 8, s: 0.12, hot: '#fb923c' }], ['spark', { c: '#fb923c', n: 9, d: 0.5 }]] },

  // ── Meteoros: cada roca a su manera ──
  h_pebble: { R: 0.09, t: 1, of: [['smoke', { c: DUST, n: 6, r: 0.27, v: 0.42, a: 0.55 }], ['rock', { c: ['#d6c8b2', '#80909e', '#b0683f', '#e8dccc'], sh: 'nodule', n: 13, s: 0.085, v: 0.86 }], ['rock', { c: '#ffb03c', sh: 'nodule', n: 4, s: 0.07, v: 0.7, glow: 0.5 }], ['spark', { c: '#fb923c', n: 10, d: 0.45 }], ['flash', { c: '#fed7aa', r: 0.55 }]] },
  h_iron: { R: 0.095, t: 0.95, of: [['implode', { c: '#9cc4ff', d: 0.14, n: 12 }], ['wave', { c: '#9cc4ff', d: 0.34, w: 0.14 }], ['wave', { c: '#e8f0ff', v: 0.66, at: 0.12, d: 0.4, w: 0.06, cut: 14 }], ['rock', { c: ['#6b7690', '#96763e', '#7e465c', '#3a568e', '#aab4c8'], sh: 'cube', n: 11, s: 0.115, v: 0.84 }], ['spark', { c: '#cfe0ff', n: 18, d: 0.5 }], ['flash', { c: '#e8f0ff', r: 0.65, star: 3 }]] },
  h_pallasite: { R: 0.095, t: 1.05, of: [['halo', { c: '#ffb52e', a: 0.5 }], ['ray', { c: '#ffd468', n: 7, w: 0.045, d: 0.45 }], ['wave', { c: '#ffd468', d: 0.38, w: 0.12 }], ['rock', { c: ['#a8a6aa', '#54525a'], sh: 'block', n: 5, s: 0.1, v: 0.6 }], ['rock', { c: ['#f0a01c', '#ffd468', '#8a9a1c'], sh: 'gem', n: 12, s: 0.085, v: 0.92, glow: 0.4 }], ['flash', { c: '#fff2c4', r: 0.65, star: 3 }]] },
  h_carbon: { R: 0.105, t: 1.45, of: [['fire', { c: ['#ffe0b0', '#f2621c', '#5c1608'], n: 5, r: 0.18, v: 0.24, d: 0.34 }], ['rock', { c: ['#6a6478', '#474253', '#8a8398'], sh: ['shard', 'rock', 'block'], n: 10, s: 0.11, v: 0.76, hot: '#ff6a2a' }], ['smoke', { c: ['#8a8398', '#474253', '#16131c'], n: 10, r: 0.34, v: 0.58, a: 0.85 }], ['mote', { c: '#ff8a3c', n: 22, turn: 0.8, s: 0.018 }]] },
  h_comet: { R: 0.105, t: 1.25, of: [['smoke', { c: ['#ffffff', '#bfe3f7', '#5b9ac4'], n: 9, r: 0.32, v: 0.54, a: 0.55 }], ['frost', { r: 0.82, n: 9, d: 0.75 }], ['wave', { c: '#8fdcff', d: 0.36, w: 0.14 }], ['rock', { c: ['#e8f6ff', '#a8d4f0', '#5cc8ff'], sh: ['gem', 'shard', 'block'], n: 13, s: 0.095, v: 0.86, glow: 0.25 }], ['flash', { c: '#e4f6ff', r: 0.75, star: 3 }]] },
  h_magma: { R: 0.105, t: 1.25, of: [['smoke', { c: ['#7a6157', '#3b2a22', '#120b08'], n: 6, r: 0.3, v: 0.45, a: 0.7 }], ['halo', { c: '#ff6a1c', a: 0.7, d: 0.8 }], ['fire', { c: ['#fff3c4', '#ff8a1c', '#8a1d06'], n: 9, r: 0.26, v: 0.42, d: 0.5 }], ['jet', { c: '#ff8a1c', hi: '#fff3c4', n: 7, v: 0.78, w: 0.065 }], ['rock', { c: ['#4e423e', '#2a2022'], sh: ['block', 'glass', 'rock'], n: 9, s: 0.12, v: 0.76, hot: '#ff9a2c' }], ['drop', { c: '#ff9a2c', n: 16, s: 0.05, v: 0.94 }], ['flash', { c: '#fff3c4', r: 0.7 }]] },
  h_binary: { R: 0.1, t: 1.1, of: [['ray', { c: '#ffb35c', n: 2, w: 0.14, d: 0.32 }], ['smoke', { c: DUST, n: 7, r: 0.3, v: 0.46, a: 0.6 }], ['rock', { c: ['#bea484', '#7e92b0', '#604e42', '#363e54'], n: 10, s: 0.1, hot: '#ff9a3c' }], ['rock', { c: ['#a88f72', '#5c6c8c'], n: 2, s: 0.26, v: 0.42, hot: '#ffd08a' }], ['arc', { c: '#ffb35c', n: 4, r: 0.6, d: 0.35 }], ['flash', { c: '#fff0d0', r: 0.7, star: 1 }]] },
  h_bolide: { R: 0.135, t: 1.4, of: [['implode', { c: '#ffd08a', r: 0.5, d: 0.08, n: 12 }], ['smoke', { c: ['#a8968a', '#4b423c', '#14100e'], n: 9, r: 0.31, v: 0.52, a: 0.7 }], ['fire', { c: ['#fff7d6', '#ff8a2c', '#8a1d06'], n: 13, r: 0.29, v: 0.55, d: 0.55 }], ['ray', { c: '#ffb35c', n: 9, w: 0.05, d: 0.35 }], ['wave', { c: '#fb923c', d: 0.32 }], ['wave', { c: '#fff7ed', v: 0.66, d: 0.24, w: 0.08 }], ['rock', { c: ['#604e4a', '#2c242a', '#7a5a4e'], sh: ['rock', 'block', 'glass'], n: 13, s: 0.1, v: 0.86, hot: '#ff9a3c' }], ['drop', { c: '#ff9a2c', n: 12, s: 0.04, v: 0.95 }], ['flash', { c: '#fff7ed', r: 1, d: 0.2, star: 4 }]] },

  // ── Meteoros especiales: su habilidad se ve en la rotura ──
  volatile: { R: 0.17, t: 1.15, own: 1, of: [['smoke', { c: ['#b45353', '#5b1a1a', '#1c0707'], n: 9, r: 0.3, v: 0.55, a: 0.7 }], ['fire', { c: ['#fff1e0', '#ef4444', '#7f1d1d'], n: 13, r: 0.28, v: 0.58, d: 0.55 }], ['ray', { c: '#f97316', n: 10, w: 0.045, d: 0.35 }], ['wave', { c: '#ef4444', d: 0.34 }], ['wave', { c: '#fdba74', v: 0.6, at: 0.08, d: 0.4, w: 0.08 }], ['rock', { c: ['#3b2623', '#57534e'], n: 9, s: 0.08, hot: '#ef4444' }], ['spark', { c: '#fdba74', n: 20 }], ['flash', { c: '#fee2e2', r: 1, d: 0.2, star: 4 }]] },
  shrapnel: { R: 0.1, t: 0.7, of: [['smoke', { c: '#6b7280', n: 5, r: 0.25, v: 0.36, a: 0.55 }], ['wave', { c: '#e2e8f0', d: 0.28, w: 0.1 }], ['rock', { c: ['#e2e8f0', '#94a3b8', '#57534e'], sh: ['shard', 'glass', 'block'], n: 16, s: 0.1, v: 0.9, hot: '#fb923c' }], ['spark', { c: '#fdba74', n: 18, len: 0.3 }], ['flash', { c: '#ffffff', r: 0.8, d: 0.14, star: 3 }]] },
  splitter: { R: 0.09, t: 1, of: [['halo', { c: '#ea580c', a: 0.5, d: 0.6 }], ['smoke', { c: ['#d8b8a0', '#8a6250', '#3a241c'], n: 6, r: 0.27, v: 0.42, a: 0.55 }], ['ray', { c: '#fb923c', n: 3, w: 0.13, d: 0.3 }], ['rock', { c: ['#e2aa8c', '#b08078', '#f0cca8'], n: 9, s: 0.12, v: 0.8, hot: '#ffb03c' }], ['spark', { c: '#fdba74', n: 14 }], ['flash', { c: '#ffedd5', r: 0.75 }]] },
  pulverize: { R: 0.1, t: 1.3, of: [['smoke', { c: DUST, n: 11, r: 0.33, v: 0.55, a: 0.75 }], ['mote', { c: '#fde68a', n: 26, s: 0.018 }], ['flash', { c: '#fed7aa', r: 0.7 }]] },
  energy: { R: 0.12, t: 0.85, of: [['implode', { c: '#a5f3fc', d: 0.18 }], ['halo', { c: '#0891b2', a: 0.7 }], ['wave', { c: '#22d3ee', at: 0.1, d: 0.42 }], ['arc', { c: '#22d3ee', n: 8, r: 0.92, d: 0.75 }], ['rock', { c: ['#155e75', '#67e8f9', '#334155'], sh: ['gem', 'block'], n: 9, s: 0.085, glow: 0.3 }], ['mote', { c: '#cffafe', n: 16 }], ['flash', { c: '#cffafe', r: 0.85, star: 4 }]] },

  // ── Tóxicos: envase y producto ──
  t_biobag: { R: 0.1, t: 1.45, of: [['smoke', { c: ['#eef7a0', '#a8c42a', '#3a4c0c'], n: 8, r: 0.31, v: 0.48, a: 0.6 }], ['jet', { c: '#b8e02a', n: 6, v: 0.68, w: 0.055 }], ['rock', { c: ['#cfe07a', '#dfe6da', '#a9c24a'], sh: ['film', 'shard', 'film'], n: 9, s: 0.13, v: 0.68 }], ['rock', { c: '#ffb020', sh: 'band', n: 1, s: 0.12, v: 0.8 }], ['drop', { c: '#b8e02a', n: 9, thick: 1, s: 0.045 }], ['cell', { c: '#dff56a', n: 15 }], ['flash', { c: '#f4ffc0', r: 0.6 }]] },
  t_canister: { R: 0.12, t: 0.95, of: [['implode', { c: '#e4f59a', d: 0.12 }], ['wave', { c: '#e9f7b8', at: 0.06, d: 0.28, w: 0.2 }], ['smoke', { c: ['#ffffff', '#dcefa0', '#86985a'], n: 10, r: 0.27, v: 0.62, a: 0.7 }], ['ray', { c: '#f4ffd0', n: 6, w: 0.11, d: 0.3 }], ['rock', { c: ['#c9d3c9', '#ffb020', '#aab6ac', '#39434a'], sh: ['shell', 'band', 'cap', 'valve'], n: 8, s: 0.125, v: 0.88 }], ['rock', { c: ['#e6f5d8', '#c3e08a'], sh: 'glass', n: 10, s: 0.055, v: 0.94, glow: 0.2 }], ['flash', { c: '#ffffff', r: 0.8, star: 2 }]] },
  t_drum: { R: 0.105, t: 1.15, of: [['smoke', { c: ['#e2f58a', '#8aa81c', '#2f3d08'], n: 6, r: 0.28, v: 0.42, a: 0.6 }], ['fire', { c: ['#ffffe0', '#c8f520', '#4d7a00'], n: 6, r: 0.22, v: 0.35, d: 0.4 }], ['wave', { c: '#d9ff3a', d: 0.34, w: 0.14 }], ['jet', { c: '#c8f520', hi: '#fbffd8', n: 9, v: 0.86, w: 0.062 }], ['rock', { c: ['#c9d3c9', '#ffb020', '#9aa89c', '#39434a'], sh: ['armor', 'band', 'shell', 'plate'], n: 8, s: 0.12, v: 0.76, hot: '#d9ff3a' }], ['drop', { c: '#d2fa2a', n: 18, s: 0.05, v: 0.92 }], ['flash', { c: '#f7ffc4', r: 0.7 }]] },
  t_nano: { R: 0.105, t: 1.5, of: [['implode', { c: '#c8f54a', d: 0.14, n: 12 }], ['halo', { c: '#65a30d', a: 0.5 }], ['rock', { c: ['#7d8b93', '#c9d3c9', '#39434a'], sh: 'armor', n: 6, s: 0.12, v: 0.62, hot: '#b8f12e' }], ['rock', { c: ['#d9f99d', '#a3c94a'], sh: 'glass', n: 7, s: 0.06, v: 0.78 }], ['mote', { c: '#1f2f0a', n: 26, sq: 1, turn: 2.2, s: 0.024, dark: 1 }], ['mote', { c: '#c8f54a', n: 44, sq: 1, turn: -2.4, s: 0.018 }], ['flash', { c: '#ecfccb', r: 0.55 }]] },
  t_coolant: { R: 0.115, t: 1.35, of: [['smoke', { c: ['#ffffff', '#c4f5e4', '#5fb8a4'], n: 10, r: 0.33, v: 0.55, a: 0.6 }], ['frost', { c: '#d9fff2', r: 0.88, n: 10 }], ['wave', { c: '#7fe3d6', d: 0.32, w: 0.12 }], ['rock', { c: ['#5fae98', '#ffb020', '#c9d3c9'], sh: ['shell', 'band', 'shell'], n: 6, s: 0.115, v: 0.66 }], ['rock', { c: ['#e9fff9', '#7fe3d6'], sh: ['shard', 'gem'], n: 12, s: 0.078, glow: 0.3 }], ['flash', { c: '#dcfff4', r: 0.8, star: 3 }]] },
  t_sludge: { R: 0.095, t: 1.4, of: [['smoke', { c: ['#b9c94a', '#6a7418', '#2a2a08'], n: 5, r: 0.27, v: 0.34, a: 0.6 }], ['jet', { c: '#98a81e', hi: '#f0ff9a', n: 7, v: 0.7, w: 0.095, d: 0.75 }], ['rock', { c: ['#98a626', '#5f6a18', '#1f7a4c', '#c9d3c9'], sh: ['clod', 'clod', 'panel', 'band'], n: 8, s: 0.115, v: 0.64 }], ['drop', { c: '#8f9c1e', n: 12, thick: 1, s: 0.08, v: 0.78, d: 1 }], ['drop', { c: '#dcff3c', n: 12, s: 0.036, v: 0.9 }]] },
  t_rtg: { R: 0.11, t: 1.15, of: [['halo', { c: '#ff7a1c', a: 0.65 }], ['smoke', { c: '#6b4a24', n: 5, r: 0.27, v: 0.36, a: 0.5 }], ['blade', { c: '#ffb020', r: 0.78 }], ['wave', { c: '#ffb020', d: 0.4, w: 0.14 }], ['wave', { c: '#ff7a1c', v: 0.7, at: 0.22, d: 0.5, w: 0.1 }], ['rock', { c: ['#55626a', '#39434a', '#c9d3c9'], sh: ['fin', 'fin', 'armor'], n: 9, s: 0.115, v: 0.84, hot: '#ff9d2e' }], ['spark', { c: '#ffb020', n: 14, d: 0.5 }], ['flash', { c: '#fff0c4', r: 0.75, star: 3 }]] },
  t_rod: { R: 0.11, t: 1.1, of: [['halo', { c: '#0ea5e9', a: 0.8, d: 0.9 }], ['blade', { c: '#38c8ff', r: 0.8 }], ['wave', { c: '#38c8ff', d: 0.42, w: 0.18 }], ['arc', { c: '#7fdcff', n: 6, r: 0.85, d: 0.5 }], ['rock', { c: ['#a9bcc8', '#38c8ff', '#c9d3c9'], sh: ['rod', 'rod', 'band'], n: 8, s: 0.11, glow: 0.35 }], ['mote', { c: '#c4f0ff', n: 20 }], ['flash', { c: '#e4f9ff', r: 0.8, star: 2 }]] },

  // ── Casco pesado y núcleo inestable ── (cone: abanico hacia +x, el lado del golpe)
  hulkCrack: { R: 0.075, t: 0.6, of: [['rock', { c: ['#a78bfa', '#4c1d95', '#475569'], sh: ['plate', 'shard'], n: 6, s: 0.12, v: 0.8, cone: 1.2, hot: '#fde68a' }], ['spark', { c: '#fde68a', n: 20, cone: 1.25, len: 0.3 }], ['wave', { c: '#c4b5fd', v: 0.5, d: 0.4, w: 0.1 }], ['flash', { c: '#fff7ed', r: 0.55, star: 2 }]] },
  hulkCrack2: { R: 0.09, t: 0.85, of: [['smoke', { c: '#5b5478', n: 5, r: 0.25, v: 0.5, a: 0.6, cone: 1 }], ['fire', { n: 4, r: 0.17, v: 0.2, d: 0.45 }], ['rock', { c: ['#a893ee', '#564792', '#c9c4dc'], sh: ['deck', 'rib', 'shard'], n: 9, s: 0.12, v: 0.85, cone: 1.4, hot: '#fb923c' }], ['spark', { c: '#fdba74', n: 26, cone: 1.4, len: 0.3 }], ['wave', { c: '#a78bfa', v: 0.6, d: 0.35, w: 0.12 }], ['flash', { c: '#fff7ed', r: 0.7, star: 3 }]] },
  hulkBreak: { R: 0.155, t: 1.6, of: [['implode', { c: '#e4dbff', r: 0.45, d: 0.07, n: 12 }], ['smoke', { c: ['#8b7bb8', '#3b2a6b', '#120b26'], n: 9, r: 0.3, v: 0.5, a: 0.7 }], ['fire', { c: ['#fff7ed', '#fb923c', '#7c2d12'], n: 10, r: 0.22, v: 0.44, d: 0.42 }], ['ray', { c: '#c4b5fd', n: 8, w: 0.045, d: 0.32 }], ['wave', { c: '#a78bfa', d: 0.3 }], ['wave', { c: '#ffd9a0', v: 0.55, d: 0.24, w: 0.08 }], ['rock', { c: ['#9680e6', '#564792', '#a893ee', '#6d6a80', '#ffc14a'], sh: ['deck', 'rib', 'deck', 'plate', 'band'], n: 18, s: 0.1, v: 0.92, hot: '#fb923c' }], ['rock', { c: ['#c8f4ff', '#8fe3ff'], sh: 'glass', n: 10, s: 0.04, v: 0.98, glow: 0.3 }], ['arc', { c: '#c4b5fd', n: 5, r: 0.6, d: 0.32 }], ['spark', { c: '#fdba74', n: 30, len: 0.24 }], ['flash', { c: '#f5f3ff', r: 1, d: 0.16, star: 4 }]] },
  coreJolt: { R: 0.075, t: 0.55, of: [['halo', { c: '#e01f34', a: 0.6 }], ['wave', { c: '#ff2f45', d: 0.6, w: 0.14 }], ['arc', { c: '#ff5a5a', n: 7, r: 0.92, d: 0.9 }], ['spark', { c: '#ffd0c4', n: 12 }], ['flash', { c: '#fff0ea', r: 0.6, d: 0.25, star: 2 }]] },
  // la onda llega a su radio (el del estallido real) en ~0,3 s
  coreBlast: { R: 1, t: 1.6, f: 22, own: 1, of: [['implode', { c: '#ffb3a8', r: 0.5, d: 0.07, n: 14 }], ['smoke', { c: ['#a8706c', '#4c0a10', '#14020a'], n: 12, r: 0.3, v: 0.58, a: 0.75 }], ['fire', { c: ['#fff4ee', '#ff2f45', '#8a0f1a'], n: 15, r: 0.28, v: 0.58, d: 0.5 }], ['fire', { c: ['#fff7ed', '#fb923c', '#9a3412'], n: 8, r: 0.2, v: 0.36, d: 0.4 }], ['ray', { c: '#ff5a5a', n: 16, w: 0.04, d: 0.3 }], ['wave', { c: '#ff2f45', v: 0.96, d: 0.24, w: 0.26 }], ['wave', { c: '#ffd0c4', v: 0.7, at: 0.05, d: 0.32, w: 0.1 }], ['rock', { c: ['#4a2a33', '#ffb020', '#c9d3c9', '#39434a', '#ff5a5a'], sh: ['armor', 'band', 'plate', 'rib', 'gem'], n: 15, s: 0.075, v: 0.92, hot: '#ff5a5a' }], ['arc', { c: '#ff9a8a', n: 9, r: 0.94, d: 0.42, w: 0.018 }], ['spark', { c: '#ffd0c4', n: 34, len: 0.24, w: 0.014 }], ['mote', { c: '#ff9a8a', n: 26 }], ['flash', { c: '#fff0ea', r: 1, d: 0.14, star: 5 }]] },

  // ── Reacciones entre peligros ──
  clash: { R: 0.06, t: 0.45, f: 14, of: [['wave', { c: '#fdba74', w: 0.12, d: 0.5, a: 0.7 }], ['spark', { c: '#fbbf24', n: 18, d: 0.9 }], ['flash', { c: '#ffedd5', r: 0.6, d: 0.3, star: 2 }]] },
  steam: { R: 0.13, t: 1.5, of: [['smoke', { c: ['#ffffff', '#e2e8f0', '#94a3b8'], n: 13, r: 0.32, v: 0.6, a: 0.75 }], ['wave', { c: '#f1f5f9', d: 0.3, w: 0.14 }], ['mote', { c: '#bae6fd', n: 18 }], ['flash', { c: '#ffffff', r: 0.8 }]] },
  flare: { R: 0.095, t: 0.95, of: [['smoke', { c: ['#7a5a48', '#3b2016', '#120805'], n: 6, r: 0.3, v: 0.45, a: 0.7 }], ['fire', { c: ['#f7fee7', '#fb923c', '#4d7c0f'], n: 12, r: 0.27, v: 0.52, d: 0.7 }], ['spark', { c: '#bef264', n: 12 }], ['flash', { c: '#fff7ed', r: 0.8 }]] },
  acidBoom: { R: 0.125, t: 1.15, of: [['smoke', { c: ['#d9f99d', '#65a30d', '#1a2e05'], n: 9, r: 0.3, v: 0.52, a: 0.65 }], ['fire', { c: ['#fefce8', '#bef264', '#4d7c0f'], n: 10, r: 0.24, v: 0.45, d: 0.42 }], ['wave', { c: '#bef264', d: 0.3 }], ['wave', { c: '#facc15', v: 0.6, at: 0.08, d: 0.35, w: 0.08 }], ['drop', { c: '#a3e635', n: 18, v: 0.9 }], ['spark', { c: '#fde047', n: 14 }], ['flash', { c: '#f7fee7', r: 0.9, star: 3 }]] },
};

// Golpe corto de cada proyectil contra algo: chispas de su material hacia atrás (+x)
const chip = (c, k, sh, extra = []) => ({ R: 0.042, t: 0.42, f: 12, of: [...extra, ['rock', { c: k, sh, n: 5, s: 0.13, v: 0.8, cone: 1.3 }], ['spark', { c, n: 9, cone: 1.35, d: 0.85, w: 0.028 }], ['flash', { c, r: 0.7, d: 0.35 }]] });
Object.assign(BLAST, {
  i_pebble: chip('#fdba74', ['#a8a29e', '#78716c'], 'rock'),
  i_crystal: chip('#d9f99d', ['#ecfccb', '#bef264'], 'gem'),
  i_lava: chip('#fb923c', ['#7c2d12', '#292524'], 'rock', [['drop', { c: '#fb7a1e', n: 6, s: 0.08, cone: 1.4 }]]),
  i_lobe: chip('#d6d3d1', ['#a8a29e', '#57534e'], 'block', [['smoke', { c: DUST, n: 4, r: 0.32, v: 0.4, a: 0.6, cone: 1.4 }]]),
  i_spike: chip('#fdba74', ['#cbd5e1', '#94a3b8'], 'shard'),
  i_acid: { R: 0.045, t: 0.6, f: 14, of: [['smoke', { c: '#a8c92a', n: 4, r: 0.3, v: 0.35, a: 0.55 }], ['jet', { c: '#c8f520', n: 5, v: 0.75, w: 0.1, cone: 1.5 }], ['drop', { c: '#e4ff4d', n: 8, s: 0.08, cone: 1.7 }], ['flash', { c: '#f7ffc4', r: 0.6, d: 0.3 }]] },
  i_sludge: { R: 0.045, t: 0.7, f: 14, of: [['jet', { c: '#98a81e', hi: '#f0ff9a', n: 5, v: 0.65, w: 0.13, cone: 1.6 }], ['drop', { c: '#8f9c1e', n: 7, s: 0.12, thick: 1, cone: 1.8, d: 1 }], ['drop', { c: '#dcff3c', n: 6, s: 0.055, cone: 1.7 }]] },
  fizz: { R: 0.05, t: 0.95, f: 14, of: [['smoke', { c: ['#c6d58a', '#4d5a24', '#1f250c'], n: 6, r: 0.33, v: 0.45, a: 0.65 }], ['mote', { c: '#d9f99d', n: 12, s: 0.035 }]] },
  melt: { R: 0.05, t: 0.95, f: 14, of: [['smoke', { c: ['#7a6157', '#3f2a20', '#120b08'], n: 5, r: 0.33, v: 0.42, a: 0.65 }], ['drop', { c: '#fb7a1e', n: 9, s: 0.08 }], ['flash', { c: '#fdba74', r: 0.8, d: 0.3 }]] },
  dust: { R: 0.045, t: 0.65, f: 12, of: [['smoke', { c: DUST, n: 6, r: 0.33, v: 0.45, a: 0.6 }], ['mote', { c: '#e7e5e4', n: 9, s: 0.03 }]] },
  charge: { R: 0.075, t: 0.6, f: 14, of: [['wave', { c: '#22d3ee', d: 0.7, w: 0.2 }], ['arc', { c: '#67e8f9', n: 6, r: 0.8, d: 0.9, w: 0.03 }], ['mote', { c: '#ecfeff', n: 14, s: 0.028 }], ['flash', { c: '#a5f3fc', r: 0.8, d: 0.35 }]] },
  hit: { R: 0.13, t: 0.75, of: [['halo', { c: '#e11d48', a: 0.6, d: 0.7 }], ['wave', { c: '#f43f5e', d: 0.6, w: 0.2 }], ['ray', { c: '#fb7185', n: 9, w: 0.045, d: 0.4 }], ['rock', { c: ['#cbd5e1', '#475569', '#f43f5e'], sh: ['plate', 'shard', 'nut'], n: 9, s: 0.07, hot: '#fb7185' }], ['spark', { c: '#fda4af', n: 24, len: 0.26 }], ['flash', { c: '#ffe4e6', r: 0.7, d: 0.22, star: 3 }]] },
  hitPlanet: { R: 0.11, t: 0.45, f: 12, of: [['wave', { c: '#f43f5e', d: 1, w: 0.14 }]] },
  clank: { R: 0.035, t: 0.3, f: 10, of: [['spark', { c: '#e2e8f0', n: 10, d: 1, w: 0.035 }], ['flash', { c: '#ffffff', r: 0.6, d: 0.4, star: 2 }]] },
  hzero: { R: 0.05, t: 0.5, f: 12, of: [['smoke', { c: '#78716c', n: 5, r: 0.32, v: 0.4, a: 0.5 }], ['spark', { c: '#fdba74', n: 7, d: 0.8, w: 0.028 }]] },
});

// Los que toman el color de la pieza
const TINT = {
  // recogida: el envoltorio se rompe y su luz se cierra en espiral
  absorb: (c) => ({ R: 0.036, t: 0.42, f: 12, of: [['halo', { c, a: 0.8, r: 0.9 }], ['implode', { c: mix(c, '#ffffff', 0.4), r: 0.6, d: 0.55, n: 8 }], ['mote', { c: mix(c, '#ffffff', 0.4), n: 10, s: 0.05, turn: 2 }], ['flash', { c, r: 0.7, d: 0.4 }]] }),
  gain: (c) => ({ R: 0.075, t: 0.65, f: 14, of: [['halo', { c, a: 0.6 }], ['wave', { c, d: 0.75, w: 0.18 }], ['ray', { c, n: 8, w: 0.045, d: 0.55 }], ['mote', { c: mix(c, '#ffffff', 0.55), n: 16, turn: 1.4, s: 0.026 }], ['flash', { c, r: 0.7, d: 0.3, star: 3 }]] }),
  // desintegrado por una habilidad: ceniza de luz, no suelta nada
  ash: (c) => ({ R: 0.062, t: 0.7, f: 16, of: [['halo', { c, a: 0.6, d: 0.7 }], ['implode', { c, r: 0.4, d: 0.3 }], ['mote', { c, n: 24, turn: 0.9, sq: 1, s: 0.024 }], ['mote', { c: '#ffffff', n: 12, turn: -0.7, s: 0.016 }], ['flash', { c, r: 0.8, d: 0.25 }]] }),
  leak: (c) => ({ R: 0.045, t: 0.9, f: 14, of: [['smoke', { c, n: 6, r: 0.33, v: 0.5, a: 0.6 }], ['drop', { c: mix(c, '#ffffff', 0.35), n: 7, s: 0.07, d: 0.7 }]] }),
};

// Hasta dónde llega cada capa en el momento u: la imagen se recorta a lo que de verdad tiene dibujo
// (los píxeles vacíos también cuestan)
const far = (v, s, K) => (o, k) => (o[v] ?? D0[v]) * ease(k, K) + s(o);
const D0 = { v: 0.92, r: 0.85 };
const REACH = {
  flash: (o, k, u) => (o.r ?? 0.7) * boxAt(u) * (o.star ? 1.05 : 0.9),
  halo: (o, k, u) => (o.r ?? 0.8) * boxAt(u) * 0.85,
  wave: (o, k) => (k > 0.88 ? 0 : (o.v ?? 0.92) * ease(k, 2.6) + 0.03),
  implode: (o) => (o.r ?? 0.42) * 1.05,
  ray: far('v', () => 0.02, 3),
  arc: far('r', () => 0.12, 4),
  spark: far('v', () => 0.03, 2.4),
  fire: (o, k) => (o.v ?? 0.42) * ease(k, 3) + (o.r ?? 0.3) * (0.4 + 0.7 * ease(k, 4)),
  smoke: (o, k) => (k > 0.9 ? 0 : (o.v ?? 0.45) * ease(k, 2.4) + (o.r ?? 0.3) * (0.4 + 0.6 * ease(k, 2.4))),
  rock: (o, k) => (o.v ?? 0.8) * ease(k, o.k ?? 2.6) + (o.s ?? 0.11) * 1.4,
  drop: (o, k) => (o.v ?? 0.82) * ease(k, 2.6) + (o.s ?? 0.055) * 1.35 * (1 + (1 - k) * 1.7),
  jet: (o, k) => (o.v ?? 0.8) * ease(k, 2.8) + (o.w ?? 0.07) * 2.2,
  mote: (o, k) => (o.v ?? 0.9) * ease(k, 2.2) + 0.03,
  cell: (o, k) => (o.v ?? 0.78) * ease(k, 2.2) + (o.s ?? 0.075) * 1.3,
  frost: (o) => (o.r ?? 0.8) + 0.03,
  rune: (o, k) => (o.r ?? 0.72) * ease(k, 2.4) * 1.17 + 0.03,
  blade: (o, k) => (o.r ?? 0.7) * ease(k, 3) + 0.03,
};
const LIFE = { flash: 0.16, wave: 0.45, implode: 0.2, ray: 0.45, fire: 0.55, spark: 0.6, arc: 0.5, jet: 0.6, drop: 0.85, frost: 0.9, blade: 0.7 };
function extent(of, u) {
  let e = 0.1;
  for (const [n, o] of of) {
    const k = span(u, o.at, o.d ?? LIFE[n] ?? 1);
    if (k >= 0 && k < 1) e = Math.max(e, REACH[n](o, k, u));
  }
  return Math.min(boxAt(u), e + 0.02);
}

const built = new Map();
// receta lista para pintar: { R, t, f, own, paint(g, u) }
export function recipe(id, color) {
  const key = color ? id + color : id;
  let r = built.get(key);
  if (r) return r;
  const D = color && TINT[id] ? TINT[id](color) : BLAST[id];
  if (!D) return null;
  let h = 11;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 99991;
  R = rnd(h + 1);
  const P = D.of.map(([k, o]) => L[k](o));
  r = {
    key, R: D.R, t: D.t, f: D.f ?? 16, own: !!D.own, ext: (u) => extent(D.of, u),
    paint(g, u) {
      g.lineCap = g.lineJoin = 'round';
      for (const p of P) p(g, u);
    },
  };
  built.set(key, r);
  return r;
}
export const hasBlast = (id) => id in BLAST;
export const BLAST_IDS = Object.keys(BLAST);
