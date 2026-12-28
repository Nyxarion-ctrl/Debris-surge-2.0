// ARC TEMPEST · interceptor de tormenta (2189).
//
// Una LANZA con el rayo suelto: dos conductores flotan delante de los hombros y sostienen entre
// sus puntas un arco que nunca se apaga; las alas son un relámpago partido en dos placas.
//   lomo         tres celdas que se llenan y se vacían de golpe
//   conductores  hojas de vidrio con un cristal de carga en la punta
//   alas         dos placas por lado que no se tocan; se pliegan con la velocidad (M.split)
// Posiciones que usa el juego: VOLT_TIPS (cristales) y VOLT_CELLS (celdas del lomo).
import { mix } from '../color.js';
import { lin, poly, both, light, edge, plate, seam, within, inset, wire, glass, put } from './tech.js';

export const VOLT_TIPS = [[-0.62, -1.8], [0.62, -1.8]];
export const VOLT_CELLS = [-0.22, 0.14, 0.5];
const LIT = ['#ffffff', '#c7d7ee', '#6f88ad'];
const DIM = ['#6d8fc4', '#31508a', '#121f42'];
const HULL = [0.02, -1.72, 0.1, -1.42, 0.24, -0.72, 0.38, -0.1, 0.43, 0.5, 0.32, 1.06, 0.13, 1.2, 0.02, 1.04];
const HULL_IN = [0.02, -1.72, 0.045, -1.38, 0.14, -0.7, 0.25, -0.08, 0.28, 0.46, 0.2, 1.0, 0.13, 1.2, 0.02, 1.04];

const BOLT = (x, y, k, s = 1) => [0.02, -0.16, 0.12, -0.16, 0.05, -0.03, 0.14, -0.03, -0.08, 0.18, -0.01, 0.03, -0.09, 0.03].map((v, i) => (i % 2 ? y + v * k : x + v * k * s));

// Cabina propia: una GOTA. Burbuja curva y larga, la única sin aristas, cruzada por un rayo
function drop(g, c) {
  const P = (k) => (q) => {
    q.beginPath();
    q.moveTo(0, -0.52 * k);
    q.bezierCurveTo(0.1 * k, -0.4, 0.165 * k, -0.12, 0.15 * k, 0.06);
    q.bezierCurveTo(0.13 * k, 0.24, 0.05 * k, 0.33 * k, 0, 0.36 * k);
    q.bezierCurveTo(-0.05 * k, 0.33 * k, -0.13 * k, 0.24, -0.15 * k, 0.06);
    q.bezierCurveTo(-0.165 * k, -0.12, -0.1 * k, -0.4, 0, -0.52 * k);
  };
  g.save();
  g.translate(0, -0.88);
  P(1.2)(g);
  g.fillStyle = lin(g, -0.16, -0.5, 0.16, 0.35, [[0, '#ffffff'], [0.45, '#b7cdf0'], [1, '#2c4a86']]);
  g.fill();
  edge(g, 0.014, 0.8);
  glass(g, c.a, P(1), -0.52, 0.36, 0.22);
  edge(g, 0.01, 0.8);
  g.save();
  P(1)(g);
  g.clip();
  // montante en rayo
  wire(g, [[0.045, -0.42, -0.045, -0.1, 0.045, -0.14, -0.02, 0.17]], '#dbeafe', 0.022, 1);
  wire(g, [[-0.2, 0.17, 0.2, 0.17]], '#dbeafe', 0.016, 0.8);
  g.restore();
  // brillo curvo a lo largo de la burbuja
  g.beginPath();
  g.moveTo(-0.022, -0.4);
  g.bezierCurveTo(-0.09, -0.26, -0.13, -0.1, -0.115, 0.1);
  g.bezierCurveTo(-0.09, -0.04, -0.07, -0.2, -0.022, -0.4);
  g.fillStyle = 'rgba(240,250,255,.75)';
  g.fill();
  light(g, c.b, 0.009, (q) => {
    q.moveTo(-0.05, 0.25);
    q.lineTo(0.05, 0.25);
  });
  g.restore();
}

export function voltDraw(g, c) {
  both(g, (s) => {
    // alas: el relámpago, en dos placas
    plate(g, [0.86, -0.3, 1.34, -0.04, 1.2, 0.5, 0.88, 0.42], [0.86, -0.3, 1.34, -0.04, 1.24, 0.2, 0.87, 0.02], LIT, DIM, s, -0.3, 0.5);
    plate(g, [1.44, 0.03, 1.6, 0.22, 1.83, 0.86, 1.3, 0.56], [1.44, 0.03, 1.6, 0.22, 1.83, 0.86, 1.44, 0.3], LIT, DIM, s, 0, 0.86);
    seam(g, [[1.02, -0.2, 1.0, 0.44], [0.87, 0.24, 1.22, 0.34], [1.6, 0.24, 1.52, 0.66], [1.42, 0.42, 1.7, 0.56]]);
    // rayo de la unidad, y bobina de superficie en la punta
    poly(g, BOLT(1.13, 0.06, 0.95));
    g.fillStyle = c.b;
    g.fill();
    edge(g, 0.012);
    wire(g, [[1.56, 0.34, 1.64, 0.36], [1.55, 0.42, 1.68, 0.46], [1.55, 0.5, 1.72, 0.56]], c.a, 0.014, 0.85);
    // dientes sueltos en el borde de salida: por aquí se descarga
    for (const [x, y, k] of [[0.93, 0.5, 1], [1.06, 0.535, 1.15], [1.38, 0.66, 1], [1.52, 0.75, 1.15]]) {
      poly(g, [x, y, x + 0.09 * k, y + 0.03, x + 0.05 * k, y + 0.19 * k]);
      g.fillStyle = lin(g, x, y, x + 0.05, y + 0.18, [[0, '#dbeafe'], [1, '#31508a']]);
      g.fill();
      edge(g, 0.01);
    }
    // pararrayos de punta de ala
    poly(g, [1.8, 0.86, 1.86, 0.97, 1.79, 1.13, 1.74, 0.95]);
    g.fillStyle = lin(g, 1.74, 0.86, 1.86, 1.13, [[0, '#ffffff'], [0.4, c.a], [1, '#121f42']]);
    g.fill();
    edge(g, 0.01);
    // timón de popa
    plate(g, [0.37, 0.92, 0.54, 1.1, 0.5, 1.38, 0.34, 1.2], [0.37, 0.92, 0.44, 1.1, 0.42, 1.28, 0.34, 1.2], LIT, DIM, s, 0.92, 1.38);
    light(g, c.b, 0.02, (q) => {
      q.moveTo(0.92, 0.405);
      q.lineTo(1.18, 0.47);
      q.moveTo(1.34, 0.555);
      q.lineTo(1.79, 0.81);
    });
    light(g, c.a, 0.014, (q) => {
      q.moveTo(1.38, -0.0);
      q.lineTo(1.25, 0.5);
      q.moveTo(0.83, -0.16);
      q.lineTo(0.845, 0.32);
    });
    // hombro que sujeta el conductor
    plate(g, [0.28, -0.42, 0.56, -0.66, 0.76, -0.56, 0.74, -0.1, 0.42, 0.24, 0.36, -0.05], [0.28, -0.42, 0.56, -0.66, 0.62, -0.5, 0.58, -0.16, 0.42, 0.24, 0.36, -0.05], LIT, DIM, s, -0.66, 0.24);
    // toma de iones del hombro: tres rendijas
    inset(g, [0.6, -0.42, 0.72, -0.45, 0.71, -0.12, 0.6, -0.06], '#16284f', '#040814');
    wire(g, [[0.625, -0.34, 0.7, -0.37], [0.625, -0.26, 0.7, -0.29], [0.625, -0.18, 0.695, -0.21]], c.a, 0.016, 0.9);
    within(g, [0.28, -0.42, 0.56, -0.66, 0.76, -0.56, 0.74, -0.1, 0.42, 0.24, 0.36, -0.05], () => seam(g, [[0.37, -0.2, 0.58, -0.3], [0.42, 0.02, 0.56, -0.1]]));
    // conductor: hoja de vidrio con el alma encendida
    poly(g, [0.53, -0.74, 0.545, -1.35, 0.6, -1.68, 0.65, -1.68, 0.72, -1.35, 0.71, -0.68, 0.6, -0.78]);
    g.fillStyle = lin(g, 0.53, -1.6, 0.72, -0.7, [[0, '#8fb4ea'], [0.5, '#1c3468'], [1, '#081226']]);
    g.fill();
    edge(g);
    light(g, c.a, 0.02, (q) => {
      q.moveTo(0.625, -1.6);
      q.lineTo(0.62, -0.88);
    });
    wire(g, [[0.56, -1.0, 0.6, -0.94], [0.65, -0.94, 0.69, -1.0], [0.56, -1.3, 0.6, -1.24], [0.65, -1.24, 0.69, -1.3]], '#dbeafe', 0.012, 0.7);
    // cristal de carga
    poly(g, [0.62, -1.93, 0.695, -1.8, 0.62, -1.7, 0.545, -1.8]);
    g.fillStyle = lin(g, 0.55, -1.92, 0.69, -1.7, [[0, '#ffffff'], [0.4, c.b], [1, mix(c.b, '#3b2a02', 0.5)]]);
    g.fill();
    edge(g, 0.01);
  });
  // lomo de vidrio negro con sus tres celdas
  poly(g, [0, -0.62, 0.2, -0.4, 0.26, 0.5, 0.16, 1.1, -0.16, 1.1, -0.26, 0.5, -0.2, -0.4]);
  g.fillStyle = lin(g, 0, -0.6, 0, 1.1, [[0, '#132347'], [1, '#040814']]);
  g.fill();
  both(g, (s) => {
    // media lanza (el lomo queda a la vista entre las dos)
    g.save();
    g.beginPath();
    g.moveTo(0, -2);
    g.lineTo(0.5, -2);
    g.lineTo(0.5, 1.3);
    g.lineTo(0, 1.3);
    g.lineTo(0, 0.8);
    g.lineTo(0.16, 0.72);
    g.lineTo(0.16, -0.38);
    g.lineTo(0, -0.46);
    g.closePath();
    g.clip();
    plate(g, HULL, HULL_IN, LIT, DIM, s, -1.72, 1.2);
    within(g, HULL, () => seam(g, [[0.0, -1.44, 0.1, -1.4], [0.16, -0.28, 0.36, -0.2], [0.16, 0.34, 0.43, 0.36], [0.16, 0.76, 0.4, 0.74], [0.3, 0.36, 0.27, 0.74], [0.0, 0.98, 0.2, 0.98]]));
    wire(g, [[0.32, 0.46, 0.41, 0.45], [0.315, 0.54, 0.4, 0.53], [0.31, 0.62, 0.39, 0.61]], '#0b1733', 0.024, 0.95);
    g.restore();
    // bornes: cada celda del lomo va conectada a los dos costados
    for (const y of VOLT_CELLS) {
      poly(g, [0.135, y - 0.06, 0.225, y - 0.035, 0.225, y + 0.035, 0.135, y + 0.06]);
      g.fillStyle = lin(g, 0.13, y - 0.06, 0.22, y + 0.06, [[0, '#ffffff'], [1, '#6f88ad']]);
      g.fill();
      edge(g, 0.01);
      wire(g, [[0.16, y, 0.2, y]], c.b, 0.016, 1);
    }
    g.fillStyle = c.b;
    poly(g, [0.335, -0.1, 0.375, 0.1, 0.285, 0.24, 0.255, 0.02]);
    g.fill();
    light(g, c.a, 0.024, (q) => {
      q.moveTo(0.15, 1.15);
      q.lineTo(0.3, 1.02);
    });
  });
  for (const y of VOLT_CELLS) {
    g.beginPath();
    g.roundRect(-0.13, y - 0.12, 0.26, 0.24, 0.04);
    g.fillStyle = '#02050e';
    g.fill();
    g.strokeStyle = 'rgba(147,197,253,.55)';
    g.lineWidth = 0.012;
    g.stroke();
  }
  drop(g, c);
}

// ─── Anillos aisladores: tres por conductor, sueltos (los mueve ship.js) ───
const RINGS = [-0.86, -1.6, 1.72, 0.86];
function rings(g, c) {
  both(g, (s) => {
    for (const y of [-1.42, -1.18, -0.94]) {
      poly(g, [0.5, y - 0.02, 0.62, y - 0.05, 0.74, y - 0.02, 0.74, y + 0.02, 0.62, y + 0.05, 0.5, y + 0.02]);
      g.fillStyle = lin(g, 0.5, y, 0.74, y, s < 0 ? [[0, '#6f88ad'], [0.5, '#ffffff'], [1, '#8fa8d0']] : [[0, '#46629a'], [0.5, '#dbe7fb'], [1, '#5d78ab']]);
      g.fill();
      edge(g, 0.011);
      wire(g, [[0.5, y, 0.525, y], [0.715, y, 0.74, y]], c.b, 0.034, 1);
    }
  });
}
// suben y bajan flotando; con la habilidad vibran
export function voltRings(g, c, t, B) {
  const m = g.getTransform();
  g.translate(B * Math.sin(t * 60) * 0.012, Math.sin(t * 2.2) * 0.05);
  put(g, 'vrings', c, Math.hypot(m.a, m.b), RINGS, rings);
  g.setTransform(m);
}
