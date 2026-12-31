// DESTRUCCIONES EN PANTALLA · cada una es una tira de dibujos (art/blasts.js) y cuesta UNA orden
//
//  · los dibujos se pintan la primera vez que hacen falta, y las tiras de las piezas que ya están
//    en el anillo se van preparando de a un dibujo por paso: romper algo nuevo no da tirón
//  · entre dibujo y dibujo la imagen sigue creciendo con la ley exacta de la explosión
//  · cada una sale girada y a veces reflejada: no se ven dos iguales
import { BALANCE as B } from '../config/balance.js';
import { baked } from '../core/baked.js';
import { swapRemove } from '../core/pool.js';
import { prep } from '../core/prep.js';
import { G } from '../core/state.js';
import { TAU } from './physics.js';
import { recipe, hasBlast, boxAt, frameBox, paintFrame, POW } from './art/blasts.js';
import { order, studioUp } from './studio.js';

const LIVE = [];
const FREE = [];
let clock = 0; // s de juego, para saber qué tira lleva más tiempo sin usarse
const sheets = baked(new Map());
let held = 0; // píxeles pintados
const MAX_LIVE = () => (G?.touch ? 44 : 72);
const MAX_PX = () => (G?.touch ? 5.5e6 : 14e6); // 22 / 56 MB

function sheetOf(r) {
  // tamaño de dibujo: el de la receta en esta pantalla, en escalones de 16 px
  const px = (r.own ? (r.R > 0.5 ? 0.15 : r.R) : r.R * 1.1 * Math.min(1.25, G.ES ?? 1)) * G.S * G.dpr * 2;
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
  // celular: los pinta el estudio
  const me = s;
  order({ kind: 'blast', key: r.id, color: r.color, w, n: r.f }, (f, bmp) => {
    if (sheets.get(r.key) !== me || me.fr[f]) return bmp.close();
    keep(me, f, bmp);
  }, () => {});
  return s;
}
function drop(s) {
  held -= s.px;
  for (const c of s.fr) if (c?.img.close) c.img.close(); else if (c) c.img.width = c.img.height = 0;
  sheets.delete(s.r.key);
}
// Cada momento va en su propio lienzo, del tamaño justo: se pinta una vez y no se vuelve a tocar
// (retocar una lámina que ya se está mostrando obliga a la gráfica a copiarla entera)
const bake = (s, f) => keep(s, f, paintFrame(s.r, s.w, f));
function keep(s, f, img) {
  const w = img.width;
  const c = (s.fr[f] = { img, b: frameBox(s.r, f) });
  s.n++;
  s.px += w * w;
  held += w * w;
  if (held > MAX_PX()) for (const o of sheets.values()) {
    if (o === s || held <= MAX_PX()) break;
    if (clock - o.at > 2) drop(o);
  }
  return c;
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
  const s = Math.max(0.65, Math.min(B.size.blast[+G.touch], (o.r ?? 0.015 * (G.ES ?? 1) * 0.95) / 0.015));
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
  const id = SPECIAL[type?.id] ?? type?.mat ?? type?.base ?? type?.id;
  return hasBlast(id) ? id : hasBlast(kind) ? kind : 'normal';
};

// Deja hechos los dibujos de una rotura (con la memoria llena no se adelanta nada)
export function prepBlast(id, color) {
  const r = recipe(id, color);
  if (!r) return;
  if (studioUp()) return void (held <= MAX_PX() * 0.92 && sheetOf(r)); // con pedirla basta
  for (let f = 0; f < r.f; f++) prep(`b${r.key}${f}`, () => {
    if (held > MAX_PX() * 0.92) return;
    const s = sheetOf(r);
    if (!s.fr[f]) bake(s, f);
  });
}
export function updateBlasts(dt) {
  clock += dt;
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
let made = 0; // dibujos nuevos en este fotograma: uno como mucho; si falta otro, se usa el más cercano
function frameOf(s, f) {
  if (s.fr[f]) return s.fr[f];
  let c = null;
  let i = 1;
  for (; i < s.fr.length && !c; i++) c = s.fr[f - i] ?? s.fr[f + i];
  // celular: si viene en camino y hay uno parecido, vale ese; si no, se pinta aquí
  if (made < 1 && !(studioUp() && c && i <= 4)) {
    made++;
    return bake(s, f);
  }
  return c ?? null;
}
export function drawBlasts(ctx, M, out) {
  made = 0;
  for (const b of LIVE) {
    const u = b.t / b.d;
    const R = b.R * boxAt(u);
    if (out(b, R)) continue;
    const s = sheetOf(b.r);
    const f = Math.min(b.r.f - 1, (u ** (1 / POW) * b.r.f) | 0);
    const img = frameOf(s, f);
    if (!img) continue;
    const c = b.c * R;
    const n = b.s * R;
    const m = b.m;
    ctx.globalAlpha = b.a;
    // +x: hacia donde apunta · reflejo en y
    ctx.setTransform(M.a * c + M.c * n, M.b * c + M.d * n, (M.c * c - M.a * n) * m, (M.d * c - M.b * n) * m, M.a * b.x + M.c * b.y + M.e, M.b * b.x + M.d * b.y + M.f);
    ctx.drawImage(img.img, -img.b, -img.b, img.b * 2, img.b * 2);
  }
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
}
