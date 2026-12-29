// DESTRUCCIONES EN PANTALLA · cada una es una tira de dibujos (art/blasts.js) y cuesta UNA orden
//
//  · los dibujos se pintan la primera vez que hacen falta, y las tiras de las piezas que ya están
//    en el anillo se van preparando de a un dibujo por paso: romper algo nuevo no da tirón
//  · entre dibujo y dibujo la imagen sigue creciendo con la ley exacta de la explosión
//  · cada una sale girada y a veces reflejada: no se ven dos iguales
import { baked } from '../core/baked.js';
import { swapRemove } from '../core/pool.js';
import { G } from '../core/state.js';
import { TAU } from './physics.js';
import { recipe, hasBlast, boxAt } from './art/blasts.js';

const LIVE = [];
const FREE = [];
let clock = 0; // s de juego, para saber qué tira lleva más tiempo sin usarse
const POW = 1.5; // los primeros instantes llevan más dibujos: es cuando todo va rápido
const sheets = baked(new Map());
let held = 0; // píxeles pintados
const MAX_LIVE = () => (G?.touch ? 44 : 72);
const MAX_PX = () => (G?.touch ? 5.5e6 : 14e6); // 22 / 56 MB

function sheetOf(r) {
  // tamaño de dibujo: el de la receta en esta pantalla, en escalones de 16 px
  const px = (r.own ? (r.R > 0.5 ? 0.15 : r.R) : r.R * 1.1 * Math.min(1.25, Math.max(1, G.ES ?? 1))) * G.S * G.dpr * 2;
  const w = Math.max(48, Math.min(G.touch ? 128 : 192, Math.ceil(px / 16) * 16));
  let s = sheets.get(r.key);
  if (s?.w === w) {
    if (s.at === clock) return s;
    s.at = clock;
    sheets.delete(r.key);
    sheets.set(r.key, s); // la última usada, al final
    return s;
  }
  if (!sheets.size) held = 0;
  if (s) drop(s);
  s = { r, w, n: 0, at: clock, fr: new Array(r.f).fill(null), px: 0 };
  sheets.set(r.key, s);
  return s;
}
function drop(s) {
  held -= s.px;
  for (const c of s.fr) if (c) c.width = c.height = 0;
  sheets.delete(s.r.key);
}
const uOf = (f, n) => ((f + 0.5) / n) ** POW;
// Cada momento va en su propio lienzo, del tamaño justo: se pinta una vez y no se vuelve a tocar
// (retocar una lámina que ya se está mostrando obliga a la gráfica a copiarla entera)
function bake(s, f) {
  const { r } = s;
  const u = uOf(f, r.f);
  const b = r.ext(u);
  const w = Math.ceil(s.w * b);
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: w });
  const g = cv.getContext('2d');
  const k = (w / 2 - 1) / b;
  g.setTransform(k, 0, 0, k, w / 2, w / 2);
  r.paint(g, u);
  cv.b = b / boxAt(u); // qué parte de la caja ocupa
  s.fr[f] = cv;
  s.n++;
  s.px += w * w;
  held += w * w;
  if (held > MAX_PX()) for (const o of sheets.values()) {
    if (o === s || held <= MAX_PX()) break;
    if (clock - o.at > 2) drop(o);
  }
  return cv;
}

// Suelta una destrucción. o: { r radio de la pieza · R radio directo · color · rot giro fijo (las
// que salen hacia un lado) · vx, vy lo que arrastra · a opacidad · k tamaño }
export function blast(id, x, y, o = {}) {
  if (!G) return;
  const r = recipe(id, o.color);
  if (!r) return;
  if (LIVE.length >= MAX_LIVE()) {
    // lleno: deja sitio la que está más cerca de apagarse
    let j = 0;
    for (let i = 1; i < LIVE.length; i++) if (LIVE[i].t / LIVE[i].d > LIVE[j].t / LIVE[j].d) j = i;
    FREE.push(LIVE[j]);
    swapRemove(LIVE, j);
  }
  const b = FREE.pop() ?? {};
  const s = Math.max(0.75, Math.min(G.touch ? 1.35 : 1.65, (o.r ?? 0.015 * Math.max(1, (G.ES ?? 1) * 0.9)) / 0.015));
  b.r = r;
  b.x = x;
  b.y = y;
  b.vx = (o.vx ?? 0) * 0.35;
  b.vy = (o.vy ?? 0) * 0.35;
  b.t = 0;
  b.d = r.t * (0.92 + Math.random() * 0.16);
  b.R = (o.R ?? r.R * s * 0.94) * (o.k ?? 1);
  b.a = o.a ?? 1;
  const q = o.rot ?? Math.random() * TAU;
  b.c = Math.cos(q);
  b.s = Math.sin(q);
  b.m = Math.random() < 0.5 ? -1 : 1;
  LIVE.push(b);
}
export const blastCount = () => LIVE.length;

// Qué rotura le toca a una pieza
const SPECIAL = { h_volatile: 'volatile', h_shrapnel: 'shrapnel', h_splitter: 'splitter', h_energy: 'energy', h_chunk: 'splitter' };
export const blastOf = (type, kind) => {
  const id = SPECIAL[type?.id] ?? type?.base ?? type?.id;
  return hasBlast(id) ? id : hasBlast(kind) ? kind : 'normal';
};

let scan = 0;
let next = 0;
// lo que ya flota en el anillo, preparado antes de que se rompa: un dibujo por paso
function warm() {
  const L = G.debris;
  if (!L.length) return;
  for (let i = 0; i < 6; i++) {
    const d = L[(scan = (scan + 1) % L.length)];
    if (!d?.type || d.dead || d.type.pu) continue;
    const id = d.type.id === 'hulk' ? 'hulkBreak' : d.type.fuse ? 'coreBlast' : d.special || blastOf(d.type, d.type.cat ?? d.type.group);
    const r = recipe(id);
    if (!r) continue;
    const s = sheetOf(r);
    if (s.n >= r.f) continue;
    for (let f = 0; f < r.f; f++) if (!s.fr[f]) return bake(s, f);
  }
}
export function updateBlasts(dt) {
  clock += dt;
  // (con la memoria llena no se adelanta nada: lo que falte se pinta al romperse)
  if (G?.debris && LIVE.length < 14 && (next ^= 1) && held < MAX_PX() * 0.92) warm();
  const q = Math.exp(-1.8 * dt);
  for (let i = LIVE.length - 1; i >= 0; i--) {
    const b = LIVE[i];
    if ((b.t += dt) >= b.d * 0.93) { // el último tramo ya no se ve
      FREE.push(b);
      swapRemove(LIVE, i);
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= q;
    b.vy *= q;
  }
}
export function clearBlasts() {
  while (LIVE.length) FREE.push(LIVE.pop());
}
// M: matriz del mundo · out: fuera de pantalla
export function drawBlasts(ctx, M, out) {
  for (const b of LIVE) {
    const u = b.t / b.d;
    const R = b.R * boxAt(u);
    if (out(b, R)) continue;
    const s = sheetOf(b.r);
    const f = Math.min(b.r.f - 1, (u ** (1 / POW) * b.r.f) | 0);
    const img = s.fr[f] ?? bake(s, f);
    const c = b.c * R;
    const n = b.s * R;
    const m = b.m;
    ctx.globalAlpha = b.a;
    // +x: hacia donde apunta · reflejo en y
    ctx.setTransform(M.a * c + M.c * n, M.b * c + M.d * n, (M.c * c - M.a * n) * m, (M.d * c - M.b * n) * m, M.a * b.x + M.c * b.y + M.e, M.b * b.x + M.d * b.y + M.f);
    ctx.drawImage(img, -img.b, -img.b, img.b * 2, img.b * 2);
  }
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
}
