// MEJORAS ACTIVAS · sus dibujos
//
// PIEL (coatImg): una lámina de energía con la SILUETA de la nave que la lleva, ceñida a su casco y
// llena de punta a punta; no hay aros. Sale de la propia imagen de la nave, así que cada una tiene la
// suya sin dibujarla: se engorda su contorno, se ilumina como un cristal y se le graba la trama de su
// campo (field.js · WEAVE). Una imagen por mejora.
//   shield  cristal blindado · over  descargas por el casco (dos tomas) · slow  líneas de tiempo
//   double  baño de oro
// CÚPULA (domeImg): el escudo de la Tierra, uno solo para todo el juego: malla geodésica sobre una
// esfera de cristal, con seis emisores en el borde.
import { baked, onRebake } from '../../core/baked.js';
import { TAU } from '../physics.js';
import { rgba } from '../color.js';
import { WEAVE } from '../field.js';
import { modelOf, wreckSprite } from '../ship.js';

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const PAD = 0.62; // aire alrededor del casco (unidades del modelo)
const IMG = baked(new Map());
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// Desenfoque de caja, en horizontal y en vertical
function blur(t, w, h, r) {
  const o = new Float32Array(t.length);
  for (const [src, dst, n, m, a, b] of [[t, o, h, w, w, 1], [o, t, w, h, 1, w]]) {
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let i = -r; i < m; i++) {
        if (i + r < m) s += src[j * a + (i + r) * b];
        if (i - r - 1 >= 0) s -= src[j * a + (i - r - 1) * b];
        if (i >= 0) dst[j * a + i * b] = s / (2 * r + 1);
      }
    }
  }
}
// ruido suave para las descargas
const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function noise(x, y, s) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [step(0, 1, x - i), step(0, 1, y - j)];
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
}

// kind: shield | over0 | over1 | slow | double · ppu: px por unidad del modelo
// → { cv, w, h }: imagen y su media caja en unidades del modelo
// Se fabrica por pasos de SLICE ms (coatStep, mientras la mejora llega); si hiciera falta antes, entera
const SLICE = 3;
const JOBS = baked(new Map());
const sizeS = (ppu) => Math.min(TOUCH ? 28 : 40, Math.max(8, Math.ceil(ppu / 4) * 4));
const keyOf = (skin, kind, S) => `${skin.id}${skin.colors.a}${kind}${S}`;
// Al empezar la partida: la imagen del casco de la que salen todas, que es lo que más tarda
export const warmHull = (skin, ppu) => { wreckSprite(skin, sizeS(ppu) / (modelOf(skin).scale ?? 1)); };
export function coatStep(skin, kind, col, ppu) { // true cuando está lista
  const S = sizeS(ppu);
  const key = keyOf(skin, kind, S);
  if (IMG.has(key)) return true;
  let J = JOBS.get(key);
  if (!J) JOBS.set(key, (J = paintCoat(skin, kind, col, S)));
  const { value, done } = J.next();
  if (!done) return false;
  JOBS.delete(key);
  if (IMG.size >= 14) IMG.delete(IMG.keys().next().value);
  IMG.set(key, value);
  return true;
}
export function coatImg(skin, kind, col, ppu) {
  while (!coatStep(skin, kind, col, ppu));
  return IMG.get(keyOf(skin, kind, sizeS(ppu)));
}
function* paintCoat(skin, kind, col, S) {
  const M = modelOf(skin);
  const [ex, ey] = M.extFull ?? M.ext;
  const [w, h] = [ex + PAD, ey + PAD];
  const [W, H] = [Math.ceil(w * 2 * S), Math.ceil(h * 2 * S)];
  const cv = canvas(W, H);
  const g = cv.getContext('2d', { willReadFrequently: true });
  const hull = wreckSprite(skin, S / (M.scale ?? 1));
  yield;
  g.drawImage(hull, PAD * S, PAD * S, ex * 2 * S, ey * 2 * S);
  yield;
  const src = g.getImageData(0, 0, W, H).data;
  const f = new Float32Array(W * H);
  for (let i = 0; i < f.length; i++) f[i] = src[i * 4 + 3] > 110 ? 1 : 0;
  // engorda el contorno y lo redondea: f va de 1 (dentro) a 0 (fuera)
  const r = Math.max(1, Math.round(S * 0.11));
  for (let i = 0; i < 2; i++) blur(f, W, H, r);
  yield;
  for (let i = 0; i < f.length; i++) f[i] = step(0.02, 0.34, f[i]);
  for (let i = 0; i < 2; i++) blur(f, W, H, r);
  // la trama de su campo, grabada en el cristal
  let mesh = null;
  if (kind === 'shield') {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    const R = Math.max(w, h) * S * 0.62;
    g.setTransform(0, -R, R, 0, W / 2, H / 2); // la trama mira hacia la proa
    WEAVE[skin.id]?.(g, '#ffffff', 1.9, 1.5 / R);
    yield;
    g.setTransform(1, 0, 0, 1, 0, 0);
    mesh = g.getImageData(0, 0, W, H).data;
  }
  yield;
  const out = g.createImageData(W, H);
  const D = out.data;
  const c = rgb(col);
  const fr = kind === 'over1' ? 9 : 4;
  let t0 = performance.now();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (x === 1 && performance.now() - t0 > SLICE) {
      yield;
      t0 = performance.now();
    }
    const i = y * W + x;
    const v = f[i];
    if (v < 0.06) continue;
    const [X, Y] = [x / S, y / S];
    const body = step(0.3, 0.42, v);
    const edge = Math.exp(-(((v - 0.4) / 0.13) ** 2)); // el canto del cristal
    const near = 1 - step(0.42, 1, v); // más denso hacia el borde, nunca vacío en el centro
    const nx = (f[i - 1] - f[i + 1]) * S * 0.3;
    const ny = (f[i - W] - f[i + W]) * S * 0.3;
    const lit = clamp(-nx * 0.62 - ny * 0.72); // luz de arriba a la izquierda
    let a = 0;
    let white = 0;
    if (kind === 'shield') {
      const q = mesh[i * 4 + 3] / 255;
      a = body * (0.17 + 0.34 * near + q * (0.5 + 0.5 * near)) + edge * 0.85 + body * lit * 0.5;
      white = edge * 0.35 + body * lit * 0.75 + q * 0.25;
    } else if (kind === 'slow') {
      const l = Math.abs(((Y * 4.2) % 1) - 0.5) * 2; // cada línea, un instante detenido
      a = body * (0.12 + 0.22 * near + 0.42 * step(0.72, 0.95, l)) + edge * 0.7 * (0.45 + 0.55 * step(0.3, 0.5, l));
      white = edge * 0.25 + lit * 0.4;
    } else if (kind === 'double') {
      const b = step(0.55, 1, Math.sin((X + Y * 0.6) * 3.1) * 0.5 + 0.5); // vetas de oro pulido
      a = body * (0.16 + 0.2 * near + 0.26 * b) + edge * 0.9 + body * lit * 0.5;
      white = edge * 0.4 + b * 0.2 + lit * 0.7;
    } else { // descargas: crestas finas de ruido, dentro y por el canto
      const n = noise(X * 2.3, Y * 2.3, fr) * 0.65 + noise(X * 5.1, Y * 5.1, fr + 3) * 0.35;
      const z = Math.exp(-(((n - 0.5) / 0.022) ** 2));
      const e = step(0.35, 0.62, noise(X * 3, Y * 3, fr + 7));
      a = body * (0.07 + 0.16 * near + z * 0.95) + edge * (0.3 + 0.7 * e);
      white = z * 0.8 + edge * e * 0.6;
    }
    const j = i * 4;
    white = clamp(white);
    for (let k = 0; k < 3; k++) D[j + k] = c[k] + (255 - c[k]) * white;
    D[j + 3] = 255 * clamp(a);
  }
  g.putImageData(out, 0, 0);
  return { cv, w, h };
}

// ─── Cúpula de la Tierra ───
export const DOME = 1.09; // media caja, en radios de la cúpula
const CELLS = (() => { // centros de las celdas, repartidos por igual en la esfera (solo la cara visible)
  const L = [];
  const n = 230;
  for (let i = 0; i < n; i++) {
    const z = 1 - ((i + 0.5) * 2) / n;
    const q = Math.sqrt(1 - z * z);
    const a = i * 2.399963;
    if (z > -0.25) L.push([Math.cos(a) * q, Math.sin(a) * q, z, hash(i, 3, 1)]);
  }
  return L;
})();
const BLUE = '#60a5fa';
const sizeP = (px) => Math.min(TOUCH ? 120 : 200, Math.max(48, Math.ceil(px / 24) * 24));
let dome = null; // { P, cv, y } lo pintado hasta la fila y
onRebake(() => { dome = null; });
export function domeStep(px, rows = TOUCH ? 4 : 10) { // una franja más; true cuando está entera
  const P = sizeP(px);
  if (dome?.P !== P || !dome) {
    const n = Math.ceil(P * DOME * 2);
    dome = { P, n, cv: canvas(n, n), y: 0 };
  }
  const { n, cv } = dome;
  if (dome.y >= n) return true;
  const g = cv.getContext('2d');
  const h = Math.min(rows, n - dome.y);
  const out = g.createImageData(n, h);
  const D = out.data;
  const c = rgb(BLUE);
  const near = []; // solo las celdas a la altura de esta franja
  for (const p of CELLS) if (Math.abs(p[1] - (dome.y + h / 2 - n / 2) / P) < 0.2 + h / P / 2) near.push(p);
  for (let r = 0; r < h; r++) for (let x = 0; x < n; x++) {
    const X = (x + 0.5 - n / 2) / P;
    const Y = (dome.y + r + 0.5 - n / 2) / P;
    const q = Math.hypot(X, Y);
    if (q > DOME) continue;
    const j = (r * n + x) * 4;
    let a;
    let white;
    if (q < 1) {
      const z = Math.sqrt(1 - q * q);
      let d1 = 9;
      let d2 = 9;
      let t = 0;
      for (const p of near) {
        const d = (p[0] - X) ** 2 + (p[1] - Y) ** 2 + (p[2] - z) ** 2;
        if (d < d1) { d2 = d1; d1 = d; t = p[3]; } else if (d < d2) d2 = d;
      }
      const fres = (1 - z) ** 2; // de frente se ve la Tierra; hacia el borde, el cristal
      const seam = 1 - step(0.006, 0.03, Math.sqrt(d2) - Math.sqrt(d1));
      const spec = Math.max(0, -X * 0.5 - Y * 0.58 + z * 0.64) ** 26; // reflejo del Sol
      const rim = step(0.965, 0.99, q);
      a = 0.05 + fres * 0.62 + seam * (0.2 + fres * 0.6) + t * t * 0.13 + spec * 0.5 + rim * 0.5;
      white = seam * 0.35 + spec * 0.9 + rim * 0.65;
    } else {
      a = 0.55 * (1 - (q - 1) / (DOME - 1)) ** 2.2; // halo corto
      white = 0.2;
    }
    white = clamp(white);
    for (let k = 0; k < 3; k++) D[j + k] = c[k] + (255 - c[k]) * white;
    D[j + 3] = 255 * clamp(a);
  }
  g.putImageData(out, 0, dome.y);
  dome.y += h;
  if (dome.y < n) return false;
  // seis emisores en el borde: carcasa, cerámica y su luz
  for (let i = 0; i < 6; i++) {
    g.setTransform(P, 0, 0, P, n / 2, n / 2);
    g.rotate(((i + 0.5) / 6) * TAU);
    for (const [L, fill] of [[[-0.1, -0.965, 0.1, -0.965, 0.07, -1.065, -0.07, -1.065], '#1f2937'], [[-0.075, -0.98, 0.075, -0.98, 0.05, -1.05, -0.05, -1.05], '#dfe6ee'], [[-0.045, -0.985, 0.045, -0.985, 0.045, -1.004, -0.045, -1.004], BLUE]]) {
      g.beginPath();
      for (let k = 0; k < 8; k += 2) g.lineTo(L[k], L[k + 1]);
      g.fillStyle = fill;
      g.fill();
    }
    const q = g.createRadialGradient(0, -0.98, 0, 0, -0.98, 0.09);
    q.addColorStop(0, rgba('#dbeafe', 0.9));
    q.addColorStop(1, rgba(BLUE, 0));
    g.fillStyle = q;
    g.fillRect(-0.09, -1.07, 0.18, 0.18);
  }
  return true;
}
export function domeImg(px) {
  while (!domeStep(px, 999));
  return dome.cv;
}
