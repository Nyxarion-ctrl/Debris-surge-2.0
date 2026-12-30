// CHATARRA RECOLECTABLE · materiales y piezas comunes de normal.js, satellite.js y military.js
//
// Todo se construye con lo mismo: chapa (hull), tubo (tube), cilindro (barrel) y esfera (knob),
// con la luz arriba a la izquierda, contorno de tinta y un filo exterior del color de su familia
// (rim), que es lo que la separa del fondo cuando mide 12 píxeles.
import { TAU, poly, rr, circle, radial, scratches, scorch } from './kit.js';
import { hull, clipTo } from './lifekit.js';

// [luz, medio, sombra]
export const TI = ['#f6f9fd', '#93a0b3', '#29323f']; // titanio
export const STEEL = ['#c3ccda', '#566274', '#121821'];
export const WHITE = ['#ffffff', '#c9d2dc', '#4d5968']; // pintura blanca de satélite
export const GOLD = ['#fff0b8', '#e8a02e', '#6b3407']; // kapton dorado
export const COPPER = ['#ffd9b4', '#cf7a3c', '#47200d'];
export const CELL = ['#86adff', '#2647b8', '#0a1450']; // célula solar
export const RED = ['#ffb1a6', '#d3392f', '#54100e'];
export const STEALTH = ['#c3d4f7', '#4d6393', '#141d36']; // coraza furtiva
export const NAVY = ['#8ba6dc', '#2f4069', '#0a1020'];

export const N_RIM = '#dbe4ef';
export const S_RIM = '#ff9d3c';
export const M_RIM = '#4f9dff';

export const P = (...p) => (g) => poly(g, p);
export const oval = (x, y, rx, ry, a = 0) => (g) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, TAU);
};
export const box = (x, y, w, h, r = 0.04) => (g) => rr(g, x, y, w, h, r);
export const INK = 'rgba(4,7,12,.92)';
export const ink = (g, w = 0.045, c = INK) => {
  g.lineJoin = 'round';
  g.strokeStyle = c;
  g.lineWidth = w;
  g.stroke();
};
export const fill = (g, path, c, a = 1) => {
  path(g);
  g.globalAlpha = a;
  g.fillStyle = c;
  g.fill();
  g.globalAlpha = 1;
};

// Filo del color de la familia: detrás de todo, asoma por fuera del contorno
export function rim(g, c, ...paths) {
  for (const p of paths) {
    p(g);
    ink(g, 0.115, c);
  }
}
// Sombra que una pieza deja sobre lo que tiene debajo
export function drop(g, path, d = 0.05, a = 0.45) {
  g.save();
  g.translate(d * 0.7, d);
  fill(g, path, '#000', a);
  g.restore();
}

const track = (g, p, dx = 0, dy = 0, soft = false) => {
  g.beginPath();
  g.moveTo(p[0] + dx, p[1] + dy);
  const n = p.length;
  if (!soft) for (let i = 2; i < n; i += 2) g.lineTo(p[i] + dx, p[i + 1] + dy);
  else {
    for (let i = 2; i < n - 2; i += 2) {
      const end = i === n - 4;
      g.quadraticCurveTo(p[i] + dx, p[i + 1] + dy, (end ? p[i + 2] : (p[i] + p[i + 2]) / 2) + dx, (end ? p[i + 3] : (p[i + 1] + p[i + 3]) / 2) + dy);
    }
  }
};
// Tubo o cable a lo largo de unos puntos. soft: curva · c: filo de familia
export function tube(g, p, w, [lit, mid, dark], { c, soft = false, cap = 'butt' } = {}) {
  g.lineCap = cap;
  g.lineJoin = 'round';
  const pass = (col, lw, o = 0) => {
    track(g, p, -o, -o, soft);
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.stroke();
  };
  if (c) pass(c, w + 0.125);
  pass(INK, w + 0.06);
  pass(dark, w);
  pass(mid, w * 0.66, w * 0.12);
  pass(lit, w * 0.22, w * 0.2);
}
// Cilindro visto de lado. across: el eje va en horizontal
export function barrel(g, x, y, w, h, r, [lit, mid, dark], { across = false } = {}) {
  const gr = across ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0);
  for (const [t, c] of [[0, dark], [0.16, mid], [0.32, lit], [0.52, mid], [0.86, dark], [1, mid]]) gr.addColorStop(t, c);
  rr(g, x, y, w, h, r);
  g.fillStyle = gr;
  g.fill();
  ink(g);
}
export function knob(g, x, y, r, [lit, mid, dark], w = 0.04) {
  circle(g, x, y, r);
  g.fillStyle = radial(g, x - r * 0.35, y - r * 0.4, r * 1.45, [[0, lit], [0.45, mid], [1, dark]]);
  g.fill();
  ink(g, w);
}
export function pit(g, x, y, r) { // agujero con el labio de abajo iluminado
  circle(g, x + 0.012, y + 0.016, r * 1.18);
  g.fillStyle = 'rgba(255,255,255,.6)';
  g.fill();
  circle(g, x, y, r * 1.08);
  g.fillStyle = '#05080f';
  g.fill();
}
// Junta grabada: surco oscuro con su canto de luz
export function groove(g, p, w = 0.026) {
  g.lineCap = 'butt';
  track(g, p, 0.014, 0.018);
  ink(g, w * 0.8, 'rgba(255,255,255,.4)');
  track(g, p);
  ink(g, w, 'rgba(5,9,16,.72)');
}
// Años en órbita: desconchones, arañazos y una quemadura
export function worn(g, path, rnd, { burn, n = 6 } = {}) {
  clipTo(g, path, () => {
    for (let i = 0; i < n; i++) {
      const x = -0.8 + rnd() * 1.6;
      const y = -0.8 + rnd() * 1.6;
      const s = 0.04 + rnd() * 0.07;
      poly(g, [x - s, y, x - s * 0.2, y - s * 0.8, x + s, y - s * 0.2, x + s * 0.5, y + s * 0.7, x - s * 0.6, y + s * 0.5]);
      g.fillStyle = i % 2 ? 'rgba(6,10,18,.3)' : 'rgba(255,255,255,.26)';
      g.fill();
    }
    if (burn) scorch(g, burn[0], burn[1], burn[2], 0.85);
  });
  scratches(g, rnd, 7, path, 0.026, 0.34);
}
// Borde recién arrancado, todavía claro
export function raw(g, p, c = '#fff1dc') {
  g.lineCap = 'round';
  track(g, p);
  ink(g, 0.03, c);
}
export { hull, clipTo };
