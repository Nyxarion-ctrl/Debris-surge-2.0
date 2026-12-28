// QUANTUM VOID · el ojo (2189).
//
// Una singularidad con párpados: un aro de obsidiana que la rodea en perspectiva, dos cristales
// que flotan en los polos y dos en los extremos. Lo sostiene su propia gravedad.
//   aro       obsidiana violeta de dos planos con una vena de luz
//   ojo       negro absoluto con el horizonte encendido; el aro pasa por detrás y por delante
//   guías     cristales que recorren el aro (se tapan tras el ojo)
//   filamentos  líneas de campo entre los polos y los extremos (por QFRAME corre la energía)
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, light, part, put, turn, edge, wire, glass } from './tech.js';

const TORUS = [1.9, 0.72, -0.18];
export function torusPoint(t) {
  const [rx, ry, rot] = TORUS;
  const ca = Math.cos(t);
  const sa = Math.sin(t);
  return [ca * rx * Math.cos(rot) - sa * ry * Math.sin(rot), ca * rx * Math.sin(rot) + sa * ry * Math.cos(rot)];
}
export const QFRAME = [
  [0.1, -1.2, 1.15, -1.35, 1.95, -0.5],
  [0.1, 1.2, 1.35, 1.0, 2.0, -0.2],
  [-0.1, 1.2, -1.15, 1.35, -1.95, 0.5],
  [-0.1, -1.2, -1.35, -1.0, -2.0, 0.2],
];
export function torusHalf(g, c, back) {
  const [rx, ry, rot] = TORUS;
  const a0 = back ? Math.PI : 0;
  const arc = (w, col, dy = 0) => {
    g.beginPath();
    g.ellipse(0, dy, rx, ry, rot, a0, a0 + Math.PI);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  };
  g.save();
  if (back) g.globalAlpha = 0.72;
  arc(0.36, '#07030f');
  arc(0.3, mix('#1e1738', c.b, 0.16)); // plano en sombra
  arc(0.15, mix('#8f84b8', c.b, 0.2), -0.06); // plano iluminado, liso
  arc(0.05, mix('#f3eeff', c.a, 0.08), -0.105);
  arc(0.075, rgba(c.a, 0.25), 0.075);
  arc(0.03, mix(c.a, '#ffffff', 0.45), 0.075); // vena de luz
  // facetas talladas y runas en el plano liso
  const F = [];
  const R = [];
  for (let k = 0; k < 16; k++) {
    const a = a0 + ((k + 0.5) / 16) * Math.PI;
    const [x, y] = torusPoint(a);
    const [u, v] = torusPoint(a + 0.045); // en diagonal: talla de gema, no junta de tubo
    const n = 0.095 / (Math.hypot(x, y) || 1);
    F.push([x * (1 - n), y * (1 - n), u * (1 + n), v * (1 + n)]);
    if (k % 2) continue;
    const [p, q] = torusPoint(a + 0.098);
    const w = 0.032 + (k % 4) * 0.004;
    if (k % 4) R.push([p - w, q - 0.05, p + w, q - 0.05], [p, q - 0.085, p, q - 0.015]);
    else R.push([p - w, q - 0.05, p, q - 0.09, p + w, q - 0.05, p, q - 0.015, p - w, q - 0.05]);
  }
  wire(g, F, '#0c0618', 0.014, 0.6);
  wire(g, F.map((f) => f.map((z) => z + 0.01)), '#ffffff', 0.008, 0.3);
  wire(g, R, mix(c.a, '#2a1050', 0.35), 0.013, 0.95);
  if (!back) lid(g, c);
  g.restore();
}
const LID = [-0.45, 0.3, 1.15, 0.8];
// Cabina propia: el PÁRPADO. Una almendra de vidrio bajo una ceja de obsidiana, engastada en el
// tramo del aro que pasa por delante del ojo: desde ahí se mira al vacío
function lid(g, c) {
  const [x, y] = torusPoint(Math.PI / 2);
  g.save();
  g.translate(x, y - 0.02);
  g.rotate(TORUS[2]);
  const eye = (w, h) => (q) => {
    q.beginPath();
    q.moveTo(-w, 0);
    q.quadraticCurveTo(0, -h * 2, w, 0);
    q.quadraticCurveTo(0, h * 2, -w, 0);
    q.closePath();
  };
  // ceja: una segunda hoja asoma por encima
  eye(0.44, 0.27)(g);
  g.fillStyle = lin(g, 0, -0.27, 0, 0, [[0, '#8f7fc4'], [1, '#1e1238']]);
  g.fill();
  edge(g, 0.014, 0.85);
  eye(0.5, 0.2)(g);
  g.fillStyle = lin(g, 0, -0.2, 0, 0.2, [[0, '#d9d0f5'], [0.45, '#5b4b8a'], [1, '#160c2c']]);
  g.fill();
  edge(g, 0.016, 0.85);
  glass(g, c.a, eye(0.38, 0.13), -0.13, 0.13, 0.25);
  edge(g, 0.012, 0.85);
  g.save();
  eye(0.38, 0.13)(g);
  g.clip();
  // iris: montantes en arco que se cierran sobre la pupila en rendija
  g.strokeStyle = 'rgba(237,233,254,.6)';
  g.lineWidth = 0.011;
  for (const r of [0.075, 0.2]) {
    g.beginPath();
    g.ellipse(0, 0, r, 0.2, 0, 0, TAU);
    g.stroke();
  }
  g.fillStyle = 'rgba(250,245,255,.6)';
  g.beginPath();
  g.moveTo(-0.27, -0.03);
  g.quadraticCurveTo(-0.17, -0.1, -0.04, -0.105);
  g.quadraticCurveTo(-0.16, -0.075, -0.27, -0.03);
  g.fill();
  g.restore();
  light(g, c.b, 0.02, (q) => {
    q.moveTo(0, -0.085);
    q.lineTo(0, 0.085);
  });
  g.restore();
}
// cristal alargado de dos caras (vertical, centrado en 0,0)
export function crystal(g, c, w, h, col = c.b) {
  for (const s of [-1, 1]) {
    poly(g, [0, -h, s * w, -h * 0.12, 0, h]);
    g.fillStyle = lin(g, 0, -h, s * w, h, s < 0 ? [[0, '#ffffff'], [0.35, mix(col, '#ffffff', 0.35)], [1, mix(col, '#12062a', 0.45)]] : [[0, mix(col, '#ffffff', 0.2)], [0.5, mix(col, '#12062a', 0.55)], [1, '#12062a']]);
    g.fill();
  }
  poly(g, [0, -h, w, -h * 0.12, 0, h, -w, -h * 0.12]);
  g.strokeStyle = 'rgba(237,233,254,.6)';
  g.lineWidth = 0.012;
  g.stroke();
}
// El ojo: también se repinta en vivo, para tapar lo que pasa por detrás
export function quantumCore(g, c) {
  g.beginPath();
  g.arc(0, 0, 0.9, 0, TAU);
  g.fillStyle = rad(g, 0, 0, 0.9, [[0, '#000'], [0.63, '#05010d'], [0.7, mix(c.b, '#ffffff', 0.35)], [0.78, rgba(c.b, 0.7)], [1, rgba(c.b, 0)]]);
  g.fill();
  g.beginPath();
  g.arc(0, 0, 0.6, 0, TAU);
  g.fillStyle = '#000';
  g.fill();
}
export function quantumDraw(g, c) {
  light(g, c.b, 0.012, (q) => {
    for (const [x0, y0, cx, cy, x1, y1] of QFRAME) {
      q.moveTo(x0, y0);
      q.quadraticCurveTo(cx, cy, x1, y1);
    }
  });
  torusHalf(g, c, true);
  quantumCore(g, c);
  torusHalf(g, c, false);
  // polos: un cristal que apunta hacia fuera
  for (const s of [-1, 1]) {
    g.save();
    g.scale(1, s);
    g.translate(0, 1.3);
    g.scale(1, -1);
    crystal(g, c, 0.14, 0.36);
    // garra de obsidiana y dos esquirlas que la escoltan
    for (const k of [-1, 1]) {
      poly(g, [k * 0.05, 0.3, k * 0.2, 0.12, k * 0.25, -0.12, k * 0.17, 0.02, k * 0.07, 0.17]);
      g.fillStyle = lin(g, -0.25, 0, 0.25, 0.2, [[0, '#c9bdf0'], [0.5, '#4b3b7a'], [1, '#160c2c']]);
      g.fill();
      edge(g, 0.012);
      poly(g, [k * 0.35, 0.04, k * 0.395, 0.13, k * 0.35, 0.26, k * 0.305, 0.13]);
      g.fillStyle = lin(g, k * 0.35 - 0.04, 0, k * 0.35 + 0.04, 0.26, [[0, '#ffffff'], [0.4, c.a], [1, '#1e1238']]);
      g.fill();
      edge(g, 0.01);
    }
    g.restore();
    // extremos: cristal en la dirección del aro
    const [x, y] = torusPoint(s > 0 ? 0 : Math.PI);
    g.save();
    g.translate(x * 1.16, y * 1.16);
    g.rotate(Math.atan2(y, x) + Math.PI / 2);
    crystal(g, c, 0.12, 0.27);
    // corona del extremo: dos puntas que lo sujetan sin tocarlo
    for (const k of [-1, 1]) {
      poly(g, [k * 0.17, 0.2, k * 0.24, 0.02, k * 0.19, -0.2, k * 0.14, 0.02]);
      g.fillStyle = lin(g, -0.24, 0, 0.24, 0, [[0, '#c9bdf0'], [0.5, '#4b3b7a'], [1, '#160c2c']]);
      g.fill();
      edge(g, 0.011);
    }
    g.restore();
  }
}
// guía que recorre el aro (x hacia fuera): cristal sobre una abrazadera de luz
const RUN = [-0.2, -0.3, 0.4, 0.6];
function runner(g, c) {
  light(g, c.a, 0.02, (q) => {
    for (const s of [-1, 1]) {
      q.moveTo(-0.08, s * 0.25);
      q.lineTo(0.08, s * 0.25);
    }
  });
  crystal(g, c, 0.1, 0.24, c.a);
}

// ─── Vivo ───
// Todo lo que gira se dibuja en dos pasadas: lo de DETRÁS, el ojo encima (lo tapa) y lo de DELANTE.
const EYE = [-0.95, -0.95, 1.9, 1.9];
function eye(g, c) { // el ojo y el tramo de aro que lo cruza
  quantumCore(g, c);
  torusHalf(g, c, false);
  g.globalCompositeOperation = 'destination-in'; // borde suave: no se nota el parche
  g.fillStyle = rad(g, 0, 0, 0.95, [[0, '#000'], [0.82, '#000'], [0.98, 'rgba(0,0,0,0)']]);
  g.fillRect(-0.95, -0.95, 1.9, 1.9);
}
const DISK = [-0.92, -0.92, 1.84, 1.84];
function disk(g, c) { // luz que cae en espiral al horizonte
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    // brazo que se afila en las dos puntas
    const wide = (f) => Math.min(1, f * 5) * (1 - f);
    const at = (f, w) => [Math.cos(a + f * 1.7) * (0.62 + f * 0.26 + w), Math.sin(a + f * 1.7) * (0.62 + f * 0.26 + w)];
    const pts = [];
    for (let k = 0; k <= 24; k++) pts.push(...at(k / 24, 0.045 * wide(k / 24)));
    for (let k = 24; k >= 0; k--) pts.push(...at(k / 24, -0.025 * wide(k / 24)));
    poly(g, pts);
    const [x0, y0] = at(0, 0);
    const [x1, y1] = at(1, 0);
    const col = i % 2 ? c.a : '#ffffff';
    g.fillStyle = lin(g, x0, y0, x1, y1, [[0, rgba(col, 0.85)], [1, rgba(col, 0)]]);
    g.fill();
  }
}
// aro de glifos que gira despacio alrededor del ojo (se tapa con el aro grande)
const RUNES = [-1.14, -1.14, 2.28, 2.28];
function runes(g, c) {
  const L = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const p = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r];
    if (i % 3 === 0) L.push([...p(0.98, 0), ...p(1.03, 0.05), ...p(1.08, 0), ...p(1.03, -0.05), ...p(0.98, 0)]);
    else if (i % 3 === 1) L.push([...p(0.99, 0), ...p(1.07, 0)], [...p(1.03, -0.03), ...p(1.03, 0.03)]);
    else L.push([...p(1.0, -0.04), ...p(1.06, 0), ...p(1.0, 0.04)]);
  }
  wire(g, L, mix(c.a, '#ffffff', 0.3), 0.014, 0.85);
  g.strokeStyle = rgba(c.a, 0.3);
  g.lineWidth = 0.01;
  g.beginPath();
  g.arc(0, 0, 0.95, 0, TAU);
  g.moveTo(1.11, 0);
  g.arc(0, 0, 1.11, 0, TAU);
  g.stroke();
}
const JET = [-0.14, 0, 0.28, 1];
function jet(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[0.12, 0.3], [0.045, 0.9]]) {
    g.fillStyle = lin(g, 0, 0, 0, 1, [[0, rgba(c.a, a)], [1, rgba(c.a, 0)]]);
    poly(g, [0, 0, w, 0.16, 0, 1, -w, 0.16]);
    g.fill();
  }
}
const smooth = (v) => v * v * (3 - 2 * v);
export function quantumLive(g, c, t, o) {
  const B = o.boost ? 1 : 0;
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const back = () => g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  const pass = (front) => {
    // cuatro guías de cristal
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + t * (0.33 + B * 0.84) + 0.35;
      if (Math.sin(a) >= 0 !== front) continue;
      const [x, y] = torusPoint(a);
      const z = smooth((Math.sin(a) + 1) / 2); // 0 = al fondo, 1 = al frente
      const q = (0.72 + 0.28 * z) / (Math.hypot(x, y) || 1);
      g.transform(x * q, y * q, -y * q, x * q, x, y);
      g.globalAlpha = 0.55 + 0.45 * z;
      put(g, 'qrun', c, ppu, RUN, runner);
      back();
    }
    // dos cargas de luz con su estela
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      for (let j = 0; j < 2; j++) {
        const a = t * (2.2 + B * 3) + k * Math.PI - j * 0.2;
        if (Math.sin(a) >= 0 !== front) continue;
        const [x, y] = torusPoint(a);
        const z = smooth((Math.sin(a) + 1) / 2);
        const s = (0.36 - j * 0.14) * (0.7 + 0.3 * z);
        g.globalAlpha = (1 - j * 0.45) * (0.45 + 0.5 * z);
        g.drawImage(glowDot(k ? c.b : '#ffffff'), x - s / 2, y - s / 2, s, s);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  };
  // la energía corre por dos filamentos cada vez
  g.globalCompositeOperation = 'lighter';
  const f = t * (0.6 + B * 0.8);
  const p = f % 1;
  const n = Math.floor(f) % 2;
  g.globalAlpha = 0.9 * Math.sin(p * Math.PI);
  for (let k = n; k < 4; k += 2) {
    const [x0, y0, cx, cy, x1, y1] = QFRAME[k];
    const w = 1 - p;
    g.drawImage(glowDot(c.a), w * w * x0 + 2 * w * p * cx + p * p * x1 - 0.12, w * w * y0 + 2 * w * p * cy + p * p * y1 - 0.12, 0.24, 0.24);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.7 + 0.2 * Math.sin(t * 1.4);
  turn(g, m, t * (0.3 + B * 1.2), 'qrunes', c, ppu, RUNES, runes);
  g.globalAlpha = 1;
  pass(false);
  put(g, 'eye', c, ppu, EYE, eye);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.85 + 0.15 * Math.sin(t * 3);
  turn(g, m, -t * 1.9, 'disk', c, ppu, DISK, disk);
  // la cabina, por encima de la luz del disco
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  put(g, 'qlid', c, ppu, LID, lid);
  g.globalCompositeOperation = 'lighter';
  // chorros de los polos
  const j = part('jet', c, ppu, JET, jet);
  for (const s of [-1, 1]) {
    g.globalAlpha = 0.6 + 0.25 * Math.sin(t * 11 + s);
    g.transform(1, 0, 0, s, 0, s * 1.63);
    g.drawImage(j, -0.14, 0, 0.28, 0.5 + 0.18 * Math.sin(t * 7 + s) + B * 0.4);
    back();
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  pass(true);
}
