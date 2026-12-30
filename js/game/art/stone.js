// PIEDRA CON RELIEVE REAL
//
// Un mineral se describe con funciones y se pinta píxel a píxel UNA vez, al crear su dibujo: de una
// altura salen las normales, y de ellas la luz de la escena (arriba a la izquierda), el brillo y el
// canto. Así cada roca tiene cráteres, placas o cristales con volumen, sin degradados sueltos.
//   edge(q)   radio de la silueta en la dirección q (o inside(x, y) → 0..1 si no es un contorno)
//   at(x, y, o) rellena o.h (altura) · o.r o.g o.b (color 0..255) · o.e (0..1 cuánto emite) ·
//               o.er o.eg o.eb (color que emite) · o.s (0..1 brillo) · o.t (inclinación x, y)
import { baked } from '../../core/baked.js';
import { TAU } from './kit.js';

// ─── Ruido ───
const h2 = (x, y, s) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y, s = 1) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  let u = x - X;
  let v = y - Y;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  const a = h2(X, Y, s);
  const b = h2(X + 1, Y, s);
  const c = h2(X, Y + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + h2(X + 1, Y + 1, s)) * u * v;
}
export function fbm(x, y, s = 1, n = 4) {
  let v = 0;
  let a = 0.5;
  for (let i = 0; i < n; i++) {
    v += a * noise(x, y, s + i);
    x = x * 2.03 + 7.1;
    y = y * 2.03 + 3.7;
    a *= 0.5;
  }
  return v;
}
// Semillas repartidas por el disco (rejilla con desorden) y su celda: [distancia a la más cercana,
// diferencia con la segunda (0 en la junta), cuál es]
export function seedsOf(rnd, n, R = 0.95) {
  const L = [];
  for (let i = 0; i < n; i++) { // espiral: reparto parejo
    const d = Math.sqrt((i + 0.5) / n) * R;
    const q = i * 2.39996 + rnd() * 0.7;
    L.push([Math.cos(q) * d + (rnd() - 0.5) * 0.12, Math.sin(q) * d + (rnd() - 0.5) * 0.12, rnd(), rnd() * TAU]);
  }
  return L;
}
const C = [0, 0, 0];
export function cell(L, x, y) {
  let a = 9;
  let b = 9;
  let k = 0;
  for (let i = 0; i < L.length; i++) {
    const dx = x - L[i][0];
    const dy = y - L[i][1];
    const d = dx * dx + dy * dy;
    if (d < a) {
      b = a;
      a = d;
      k = i;
    } else if (d < b) b = d;
  }
  C[0] = Math.sqrt(a);
  C[1] = Math.sqrt(b) - C[0];
  C[2] = k;
  return C;
}
// Cráteres: [x, y, radio] → hundimiento con labio
export function craters(rnd, n, r0, r1) {
  const L = Array.from({ length: n }, () => {
    const q = rnd() * TAU;
    const d = Math.sqrt(rnd()) * 0.72;
    return [Math.cos(q) * d, Math.sin(q) * d, r0 + rnd() * (r1 - r0)];
  });
  return (x, y) => {
    let h = 0;
    for (const [cx, cy, r] of L) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d < 1.35) h += d < 1 ? (d * d - 1) * 0.9 * r + 0.24 * r * d * d : 0.24 * r * (1 - (d - 1) / 0.35);
    }
    return h;
  };
}
export const sm = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Color entre dos tonos [r, g, b]
export const mixTo = (o, a, b, k) => {
  o.r = a[0] + (b[0] - a[0]) * k;
  o.g = a[1] + (b[1] - a[1]) * k;
  o.b = a[2] + (b[2] - a[2]) * k;
};

// Cada piedra (diseño y variante) se calcula una sola vez a tamaño fijo; las clases pequeña, mediana
// y grande salen de esa misma imagen
const PX = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 40 : 52; // px por radio
export const stoneStore = baked(new Map()); // `id:variante` → original
const masters = stoneStore;
let key = '';
export const named = (id, paint) => (g, rnd, lw, v) => {
  key = `${id}:${v}`;
  paint(g, rnd, lw, v);
};

const LX = -0.56;
const LY = -0.62;
const LZ = 0.55;
export function stone(g, { edge, inside, at, bump = 1, dome = 1, amb = 0.3, rim = [150, 175, 215], gloss = 18, size = 1.02 }) {
  const old = masters.get(key);
  if (old) return void g.drawImage(old, -size, -size, size * 2, size * 2);
  const N = Math.ceil(size * 2 * PX);
  const k = (size * 2) / N;
  const H = new Float32Array(N * N);
  const F = new Float32Array(N * N); // cuánto hay de roca en cada píxel
  const Z = new Float32Array(N * N); // qué tan cerca del canto (0 borde, 1 centro)
  const col = new Float32Array(N * N * 10);
  const o = { h: 0, r: 0, g: 0, b: 0, e: 0, er: 255, eg: 140, eb: 40, s: 0, tx: 0, ty: 0 };
  for (let j = 0, i = 0; j < N; j++) for (let l = 0; l < N; l++, i++) {
    const x = (l + 0.5) * k - size;
    const y = (j + 0.5) * k - size;
    let f;
    let z;
    if (inside) {
      z = inside(x, y); // distancia al canto, hacia dentro
      f = z / k + 0.5;
      z = Math.min(1, z / 0.4);
    } else {
      const r = Math.hypot(x, y);
      const R = edge(Math.atan2(y, x));
      f = (R - r) / k + 0.5;
      z = 1 - r / R;
    }
    if (f <= 0) continue;
    F[i] = Math.min(1, f);
    Z[i] = z;
    o.e = o.s = o.tx = o.ty = 0;
    at(x, y, o);
    H[i] = o.h * bump + dome * 0.62 * Math.sqrt(Math.max(0, 1 - (1 - z) * (1 - z)));
    col.set([o.r, o.g, o.b, o.e, o.er, o.eg, o.eb, o.s, o.tx, o.ty], i * 10);
  }
  const cv = Object.assign(document.createElement('canvas'), { width: N, height: N });
  const q = cv.getContext('2d');
  const im = q.createImageData(N, N);
  const D = im.data;
  for (let j = 0, i = 0; j < N; j++) for (let l = 0; l < N; l++, i++) {
    if (!F[i]) continue;
    const L = l && F[i - 1] ? H[i - 1] : H[i];
    const Rr = l < N - 1 && F[i + 1] ? H[i + 1] : H[i];
    const U = j && F[i - N] ? H[i - N] : H[i];
    const B = j < N - 1 && F[i + N] ? H[i + N] : H[i];
    const c = i * 10;
    const nx = (L - Rr) / (2 * k) + col[c + 8];
    const ny = (U - B) / (2 * k) + col[c + 9];
    const m = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    const dl = (nx * LX + ny * LY + LZ) * m;
    const lit = amb + Math.max(0, dl) * 1.05 * (1 - amb * 0.4);
    // brillo (medio vector con la cámara de frente) y luz de contorno por el lado del Sol
    const sp = col[c + 7] ? col[c + 7] * Math.max(0, (nx * LX * 0.57 + ny * LY * 0.57 + 0.88) * m) ** gloss * 255 : 0;
    const t = (1 - Math.min(1, Z[i] * 5)) * Math.max(0, dl);
    const ink = 0.35 + 0.65 * Math.min(1, Z[i] * 14); // contorno oscuro
    const e = col[c + 3];
    const p = i * 4;
    for (let n = 0; n < 3; n++) D[p + n] = (col[c + n] * lit + sp + rim[n] * t * 0.5) * ink * (1 - e) + col[c + 4 + n] * e;
    D[p + 3] = F[i] * 255;
  }
  q.putImageData(im, 0, 0);
  masters.set(key, cv);
  g.drawImage(cv, -size, -size, size * 2, size * 2);
}
