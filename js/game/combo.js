// COMBO, MULTIPLICADOR, HITOS Y CADENAS EN PANTALLA
// Se dibujan en el mismo lienzo del juego con imágenes ya pintadas (art/combo.js): el navegador no
// vuelve a maquetar ni a pintar texto con cada pieza, y además salen en los clips que se comparten.
// En el HTML solo quedan tres anclas invisibles: css/hud.css decide dónde va cada cosa.
import { on } from '../core/events.js';
import { BALANCE as B } from '../config/balance.js';
import { prep } from '../core/prep.js';
import { glowDot } from './sprites.js';
import { COL, CHAIN_COL, PLATE, plate, rails, digits, drawNumber, MULT, multNum, word, motif, rays, chain } from './art/combo.js';

const C = B.combo;
const MS = B.milestones;
const S = { on: false, x: 0, y: 0, tier: 0, mult: 1, shown: 0, hit: -9, up: -9, multT: -9, gone: -9, ready: 0 };
const M = { t: -9, tier: 0, x: 0, y: 0 };
const H = { t: -9, tier: 0, n: 0, x: 0, y: 0, first: -9 };
const WIDE = 430; // ancho del rótulo (lo que cabe en un celular)
const SHOW = [1.1, 1.2, 1.3, 1.4, 1.9];
let anchor = {};
let GG = null;
const now = () => performance.now() / 1000;
const tierOf = (n) => {
  let k = 0;
  while (k < MS.length && n >= MS[k]) k++;
  return k;
};
// dónde va: el centro de su ancla (false si está oculta, como los hitos en el tutorial)
function place(o, el) {
  if (!el?.getClientRects().length) return false;
  const r = el.getBoundingClientRect();
  o.x = Math.round(r.left + r.width / 2);
  o.y = Math.round(r.top + r.height / 2);
  return true;
}

export function initCombo(root) {
  anchor = { combo: root.querySelector('[data-hud="combo"]'), ms: root.querySelector('[data-ms]'), chain: root.querySelector('[data-chain]') };
  on('combo', (n) => {
    if (n < 2) return;
    const t = now();
    if (!S.on) {
      if (!place(S, anchor.combo)) return;
      S.on = true;
      S.shown = t;
      S.tier = tierOf(n);
    }
    const k = tierOf(n);
    if (k > S.tier) S.up = t;
    S.tier = k;
    S.hit = t;
  });
  on('comboMult', (m) => {
    if (m > S.mult) S.multT = now();
    S.mult = m;
  });
  on('comboEnd', () => {
    if (S.on) S.gone = now();
    S.on = false;
  });
  on('milestone', ({ tier }) => {
    if (!place(M, anchor.ms)) return;
    M.t = now();
    M.tier = tier;
  });
  on('carom', ({ n }) => {
    if (n < 3) return;
    const t = now();
    // su sitio se mide al empezar la cadena: medirlo en cada golpe obligaba a recolocar la página
    if (t - H.t > 1.1 && !place(H, anchor.chain)) return;
    if (t - H.t > 1.1) H.first = t;
    H.t = t;
    H.n = n;
    H.tier = n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0;
  });
  on('hit', () => { M.t = H.t = -9; });
  on('gameover', () => resetCombo());
}
// con G (al empezar): deja lista la placa de acero
export function resetCombo(G) {
  S.on = false;
  S.mult = 1;
  M.t = H.t = S.gone = -9;
  if (!G?.dpr) return;
  GG = G;
  S.ready = 0;
  // celular: todos los niveles desde el principio (una cadena grande salta varios de golpe)
  for (let k = 0; k < (G.touch ? 5 : 3); k++) prepTier(k, G.dpr);
}

const out3 = (k) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
// golpe: crece de más y se asienta
const punch = (dt, d, a) => (dt < d ? 1 + a * (1 - dt / d) ** 2 : 1);
const put = (ctx, img, x, y, k = 1, ky = k) => ctx.drawImage(img, x - (img.w * k) / 2, y - (img.h * ky) / 2, img.w * k, img.h * ky);

function drawPlate(ctx, G, t, d) {
  const { tier } = S;
  const z0 = d * plateK(G);
  ctx.setTransform(z0, 0, 0, z0, S.x * d, S.y * d); // desde aquí, el centro de la placa es (0, 0)
  const x = 0;
  const y = 0;
  const c = G.combo;
  const k = punch(t - S.up, 0.35, 0.22);
  const open = out3((t - S.shown) / 0.2);
  ctx.globalAlpha = open;
  const P = plate(tier, d);
  put(ctx, P, x, y, k * (0.4 + 0.6 * open), k);
  // subió de nivel: fogonazo de su color sobre la placa
  const up = 1 - (t - S.up) / 0.45;
  if (up > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = up;
    ctx.drawImage(glowDot(COL[tier]), x - 150 * (1.4 - up * 0.4), y - 46, 300 * (1.4 - up * 0.4), 92);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (open < 0.9) return ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.globalAlpha = 1;
  // carriles: tiempo que queda (se cierra hacia el centro; al final parpadea) y camino al
  // siguiente multiplicador
  const R = rails(tier, d);
  const f = Math.max(0, Math.min(1, c.t / C.window));
  const w = PLATE.bar * f;
  if (f > 0.3 || Math.floor(t * 12) % 2) ctx.drawImage(R, (R.width * (1 - f)) / 2, R.height / 2, Math.max(1, R.width * f), R.height / 2, x - w / 2, y + 15.5, w, 4);
  const p = c.mult >= C.multMax ? 10 : c.n % C.step;
  if (p) ctx.drawImage(R, 0, 0, (R.width * p) / 10, R.height / 2, x - PLATE.pip / 2, y - 19.5, (PLATE.pip * p) / 10, 4);
  const D = digits(COL[tier], 28, d);
  const L = String(c.n).length;
  drawNumber(ctx, D, c.n, x - 2, y - 1, (L > 3 ? 0.72 : L > 2 ? 0.92 : 1) * punch(t - S.hit, 0.16, 0.32));
  // multiplicador: al subir, la cifra da la vuelta dentro de su hueco, que se enciende
  const q = t - S.multT;
  const mx = x + MULT.x;
  const my = y + MULT.y;
  if (q < 0.5) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1 - q / 0.5;
    ctx.drawImage(glowDot(COL[tier]), mx - 26, my - 15, 52, 30);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  const z = punch(q, 0.4, 0.18);
  put(ctx, multNum(S.mult, tier, d), mx, my, z, z * (q < 0.4 ? Math.abs(Math.cos((q / 0.4) * Math.PI * 2)) : 1));
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
// se acabó: la placa se parte en dos y cae
function drawBroken(ctx, t, d) {
  const k = (t - S.gone) / 0.42;
  if (k >= 1 || k < 0) return;
  const P = plate(S.tier, d);
  const z = plateK(GG);
  ctx.globalAlpha = (1 - k) * 0.9;
  for (const s of [-1, 1]) {
    ctx.setTransform(d * z, 0, 0, d * z, (S.x + s * k * 16) * d, (S.y + k * k * 30) * d);
    ctx.rotate(s * k * 0.3);
    ctx.drawImage(P, s < 0 ? 0 : P.width / 2, 0, P.width / 2, P.height, s < 0 ? -P.w / 2 : 0, -P.h / 2, P.w / 2, P.h);
  }
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

// tamaño de los rótulos: que tapen lo justo
const scaleOf = (G) => (G.touch ? Math.min(0.74, G.W / 590, G.H / 600) : Math.max(0.62, Math.min(0.92, G.H / 1120)));
// la placa y la cadena, igual: del tamaño justo para leerse de reojo
const plateK = (G) => (G.touch ? Math.min(0.88, Math.max(0.74, G.W / 500)) : Math.max(0.78, Math.min(1, G.H / 940)));
function drawMilestone(ctx, G, t, d) {
  const T = SHOW[M.tier];
  const s = t - M.t;
  if (s >= T) return;
  const { tier } = M;
  const sc = scaleOf(G);
  const a = Math.min(1, s / 0.1) * Math.min(1, (T - s) / 0.25);
  const e = out3(s / 0.28);
  let k = 1;
  let dx = 0;
  let dy = 0;
  let skew = 0;
  let mk = 0.55 + 0.45 * e;
  let mx = 1;
  if (tier === 0) k = s < 0.12 ? 0.4 + (s / 0.12) * 0.8 : 1 + 0.2 * Math.exp(-(s - 0.12) * 14) * Math.cos((s - 0.12) * 26);
  else if (tier === 1) { // entra de lado y las alas se abren
    dx = -(1 - e) * 150;
    skew = -(1 - e) * 0.5;
    mx = out3((s - 0.08) / 0.35);
    mk = 1;
  } else if (tier === 2) { // sube con el fuego
    dy = (1 - e) * 46;
    mx = Math.floor(t * 14) % 2 ? 1 : -1;
    mk = (0.7 + 0.3 * e) * (1 + 0.04 * Math.sin(t * 31));
  } else if (tier === 3) { // interferencia: salta de sitio al entrar y al salir
    k = 1 + (1 - e) * 0.6;
    if (s < 0.32 || s > T - 0.3) {
      const j = Math.floor(t * 24);
      dx = ((j * 7919) % 13) - 6;
      dy = ((j * 104729) % 7) - 3;
    }
    mk = 0.75 + 0.3 * e + 0.03 * s;
  } else k = 1 + (1 - e) * 1.1;
  const ds = Math.round(d * sc * 50) / 50; // las imágenes se pintan ya a su tamaño final
  const x = Math.round(M.x);
  const y = Math.round(M.y) - (s > T - 0.25 ? (0.25 - (T - s)) * 60 : 0);
  if (tier === 4) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * 0.85;
    const r = 1.3 * sc * (0.6 + 0.4 * e);
    ctx.setTransform(d * r, 0, 0, d * r, x * d, y * d);
    ctx.rotate(t * 0.7);
    put(ctx, rays(d), 0, 0);
  } else if (s < 0.5) { // onda: dos trazos
    const q = s / 0.5;
    const r = sc * (40 + out3(q) * 150);
    ctx.setTransform(d, 0, 0, d * 0.55, x * d, y * d);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = COL[tier + 1];
    ctx.globalAlpha = (1 - q) * 0.4;
    ctx.lineWidth = 12 * (1 - q) + 2;
    ctx.stroke();
    ctx.globalAlpha = 1 - q;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = tier === 2 ? 'lighter' : 'source-over';
  ctx.globalAlpha = a * (tier === 3 && Math.floor(t * 18) % 5 === 0 ? 0.45 : 1);
  ctx.setTransform(d * mx * mk * sc, 0, 0, d * mk * sc, x * d, y * d);
  put(ctx, motif(tier, ds), 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = a;
  k *= sc;
  ctx.setTransform(d * k, 0, d * skew, d * k, (x + dx) * d, (y + dy) * d);
  put(ctx, word(tier, ds, WIDE), 0, 0);
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
function drawChain(ctx, t, d) {
  const s = t - H.t;
  if (s >= 1.1) return;
  const a = Math.min(1, (1.1 - s) / 0.27);
  const open = out3((t - H.first) / 0.22);
  const k = punch(s, 0.2, 0.22);
  ctx.globalAlpha = a * open;
  const z = d * plateK(GG);
  ctx.setTransform(z, 0, 0, z, H.x * d, H.y * d);
  // los eslabones se tensan con cada golpe
  put(ctx, chain(H.tier, d), 0, 0, (0.6 + 0.4 * open) * (1 + (k - 1) * 0.5), k);
  drawNumber(ctx, digits(CHAIN_COL[H.tier], 46, d), H.n, 0, -8, punch(s, 0.18, 0.4) * (H.n > 99 ? 0.75 : 1));
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

// Lo de cada nivel, hecho antes de alcanzarlo (core/prep.js): al empezar los dos primeros y, al
// subir, el siguiente
function prepTier(k, d) {
  if (k > MS.length) return;
  const q = `cb${k}`;
  prep(`${q}p`, () => { plate(k, d); rails(k, d); });
  prep(`${q}d`, () => digits(COL[k], 28, d));
  prep(`${q}b`, () => multNum(1 + k * C.multStep, k, d));
  if (k < 5) {
    const ds = Math.round(d * scaleOf(GG) * 50) / 50;
    prep(`${q}m`, () => motif(k, ds));
    prep(`${q}w`, () => word(k, ds, WIDE));
    if (k === 4) prep(`${q}r`, () => rays(d));
  }
  if (k < 4) prep(`${q}c`, () => { chain(k, d); digits(CHAIN_COL[k], 46, d); });
}

export function drawCombo(ctx, G) {
  const t = now();
  if (S.on && !G.combo.n) S.on = false; // partida nueva
  const m = t - M.t < 2;
  const h = t - H.t < 1.1;
  const b = t - S.gone < 0.42;
  if (!S.on && !m && !h && !b) return;
  const d = G.dpr;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  if (G.lesson || G.told) { // hay una tarjeta en su sitio (firstRun.js)
    if (h) drawChain(ctx, t, d);
  } else if (S.on) {
    drawPlate(ctx, G, t, d);
    if (S.tier !== S.ready) prepTier((S.ready = S.tier) + 2, d);
  } else if (b) drawBroken(ctx, t, d);
  if (h && !G.lesson && !G.told) drawChain(ctx, t, d);
  if (m && !G.lesson) drawMilestone(ctx, G, t, d);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
