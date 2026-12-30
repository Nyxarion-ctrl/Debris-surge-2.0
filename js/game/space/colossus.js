// KRONOS, EL COLOSO · lo que hay detrás de La Maraña (lore: expediente KRONOS)
//
// Un reloj muerto del tamaño del cielo, con la Tierra en su eje. Cuando se forma La Maraña eclipsa
// al Sol y el sector se apaga: solo quedan sus bordes encendidos. La chatarra es su mano; de ella
// lo sujetan dos cables. Sus agujas marcan de verdad el tiempo que queda: cuando el minutero llegue
// a las 22:47 (la hora de la Cascada de 2041), La Maraña caerá sobre la Tierra.
//
// COSTE: el eclipse, el velo y todo el coloso van pintados UNA vez en un segundo fondo de la
// partida (`dusk`), que SUSTITUYE al normal mientras dura el combate: una sola copia por fotograma,
// como siempre (dos solo durante el fundido). En vivo quedan tres imágenes: el minutero y los dos
// cables. Se prepara en la calma anterior y se suelta al terminar.
import { onRebake } from '../../core/baked.js';
import { glowDot } from '../sprites.js';
import { sunSpot } from './sun.js';

const TAU = Math.PI * 2;
const HOT = '#ff2e7e';
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
const STRIKE = (47 / 60) * TAU - TAU / 4; // minutero a las 22:47
const HOUR = ((10 + 47 / 60) / 12) * TAU - TAU / 4;

// azar fijo: el coloso es siempre el mismo
const rnd = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// ─── Pintura del coloso (unidades de mundo, centro en la Tierra) ────────────────────
// Tramos que le quedan a cada aro: [desde, hasta] en vueltas. Lo que falta está roto
const RINGS = [
  { r0: 0.4, r1: 0.462, arcs: [[0.03, 0.31], [0.35, 0.58], [0.61, 0.9]] },
  { r0: 0.535, r1: 0.64, arcs: [[-0.04, 0.2], [0.23, 0.47], [0.515, 0.71], [0.76, 0.915]] },
];
function plate(g, r0, r1, a0, a1, seed) {
  // extremos rotos: dientes irregulares, no un corte limpio
  const jag = (a, s, back) => {
    const n = 5;
    for (let i = 0; i <= n; i++) {
      const k = back ? 1 - i / n : i / n;
      const r = r0 + (r1 - r0) * k;
      const o = a + s * (i % 2 ? 0.02 + 0.03 * rnd(seed + i) : 0.004);
      g.lineTo(Math.cos(o) * r, Math.sin(o) * r);
    }
  };
  g.beginPath();
  jag(a1, -1, false);
  g.arc(0, 0, r1, a1, a0, true);
  jag(a0, 1, true);
  g.arc(0, 0, r0, a0, a1);
  g.closePath();
}
function rings(g, px) {
  const W = (n) => Math.max(1 / px, n);
  for (const [q, R] of RINGS.entries()) {
    const mid = (R.r0 + R.r1) / 2;
    const w = R.r1 - R.r0;
    for (const [i, [t0, t1]] of R.arcs.entries()) {
      const a0 = t0 * TAU;
      const a1 = t1 * TAU;
      plate(g, R.r0, R.r1, a0, a1, q * 40 + i * 9);
      const gr = g.createRadialGradient(0, 0, R.r0, 0, 0, R.r1);
      gr.addColorStop(0, '#1b0a18');
      gr.addColorStop(0.35, '#0b0712');
      gr.addColorStop(1, '#050409');
      g.fillStyle = gr;
      g.fill();
      // filo encendido por dentro (la luz sale del centro) y filo frío del eclipse por fuera
      g.save();
      g.clip();
      g.strokeStyle = 'rgba(232,52,122,.8)';
      g.lineWidth = W(0.005);
      g.beginPath();
      g.arc(0, 0, R.r0 + 0.0015, a0, a1);
      g.stroke();
      g.strokeStyle = 'rgba(255,190,214,.28)';
      g.lineWidth = W(0.003);
      g.beginPath();
      g.arc(0, 0, R.r1 - 0.001, a0, a1);
      g.stroke();
      // surco central y placas atornilladas
      g.strokeStyle = 'rgba(150,120,160,.3)';
      g.lineWidth = W(0.0018);
      g.beginPath();
      g.arc(0, 0, mid + w * 0.18, a0, a1);
      g.stroke();
      for (let a = Math.ceil(a0 / 0.131) * 0.131; a < a1; a += 0.131) {
        g.beginPath();
        g.moveTo(Math.cos(a) * R.r0, Math.sin(a) * R.r0);
        g.lineTo(Math.cos(a) * R.r1, Math.sin(a) * R.r1);
        g.stroke();
      }
      g.restore();
    }
  }
  const has = (R, a) => R.arcs.some(([t0, t1]) => [0, TAU].some((o) => a + o > t0 * TAU + 0.05 && a + o < t1 * TAU - 0.05));
  // esfera: 60 marcas y 12 horas talladas en el aro grande; algunas siguen encendidas
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const hour = i % 5 === 0;
    if (has(RINGS[0], a)) {
      g.strokeStyle = hour ? 'rgba(255,120,175,.85)' : 'rgba(190,150,185,.34)';
      g.lineWidth = W(hour ? 0.006 : 0.0022);
      g.beginPath();
      g.moveTo(c * 0.425, s * 0.425);
      g.lineTo(c * (hour ? 0.452 : 0.438), s * (hour ? 0.452 : 0.438));
      g.stroke();
    }
    if (!hour || !has(RINGS[1], a)) continue;
    // numeral: una, dos o tres hendiduras
    const live = rnd(i + 3) > 0.45;
    for (let k = 0; k <= (i / 5) % 3; k++) {
      const o = a + (k - ((i / 5) % 3) / 2) * 0.034;
      g.strokeStyle = live ? 'rgba(255,60,135,.9)' : 'rgba(120,90,125,.55)';
      g.lineWidth = W(0.009);
      g.beginPath();
      g.moveTo(Math.cos(o) * 0.562, Math.sin(o) * 0.562);
      g.lineTo(Math.cos(o) * 0.612, Math.sin(o) * 0.612);
      g.stroke();
    }
  }
  // engranaje por fuera: dientes, faltan algunos
  for (let i = 0; i < 48; i++) {
    const a = ((i + 0.5) / 48) * TAU;
    if (!has(RINGS[1], a) || rnd(i + 70) < 0.16) continue;
    g.save();
    g.rotate(a);
    g.fillStyle = '#07050c';
    g.beginPath();
    g.moveTo(0.632, -0.026);
    g.lineTo(0.672, -0.016);
    g.lineTo(0.672, 0.016);
    g.lineTo(0.632, 0.026);
    g.fill();
    g.strokeStyle = 'rgba(255,170,200,.22)';
    g.lineWidth = W(0.002);
    g.stroke();
    g.restore();
  }
  // costillas que unen los dos aros y cables que cuelgan
  g.lineCap = 'round';
  for (const [i, t] of [0.09, 0.27, 0.4, 0.55, 0.66, 0.83].entries()) {
    const a = t * TAU;
    const b = a + (i % 2 ? 0.16 : -0.14);
    const p = [Math.cos(a) * 0.455, Math.sin(a) * 0.455, Math.cos((a + b) / 2) * 0.52, Math.sin((a + b) / 2) * 0.52, Math.cos(b) * 0.545, Math.sin(b) * 0.545];
    for (const [w, col] of [[0.03, '#06040a'], [0.004, 'rgba(255,90,155,.5)']]) {
      g.strokeStyle = col;
      g.lineWidth = W(w);
      g.beginPath();
      g.moveTo(p[0], p[1]);
      g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
      g.stroke();
    }
  }
  for (let i = 0; i < 11; i++) {
    const a = 0.12 + i * 0.29 + rnd(i) * 0.1; // solo por la mitad de abajo
    if (a > 3.05) break;
    const x = Math.cos(a) * 0.6;
    const y = Math.sin(a) * 0.6;
    const L = 0.12 + rnd(i + 20) * 0.22;
    const o = (rnd(i + 40) - 0.5) * 0.16;
    for (const [w, col] of [[0.009, '#06040a'], [0.0022, i % 3 ? 'rgba(140,100,140,.4)' : 'rgba(255,60,135,.6)']]) {
      g.strokeStyle = col;
      g.lineWidth = W(w);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + o * 0.2, y + L * 0.7, x + o, y + L);
      g.stroke();
    }
  }
  // esquirlas donde está roto
  for (let i = 0; i < 26; i++) {
    const a = [-0.075, 0.33, 0.595, 0.735, 0.49, 0.94][i % 6] * TAU + (rnd(i + 90) - 0.5) * 0.22;
    const r = (i % 2 ? 0.43 : 0.59) + (rnd(i + 120) - 0.5) * 0.12;
    const s = 0.006 + rnd(i + 150) * 0.014;
    g.save();
    g.translate(Math.cos(a) * r, Math.sin(a) * r);
    g.rotate(rnd(i) * TAU);
    g.fillStyle = '#0a0711';
    g.strokeStyle = 'rgba(255,110,165,.5)';
    g.lineWidth = W(0.0016);
    g.beginPath();
    g.moveTo(-s, s * 0.4);
    g.lineTo(-s * 0.2, -s * 0.6);
    g.lineTo(s, -s * 0.1);
    g.lineTo(s * 0.3, s * 0.6);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}
// Garra: brazo, palma acorazada y cuatro dedos que se cierran sobre el aro pequeño desde fuera
const bez = (P, t) => {
  const u = 1 - t;
  const q = (i) => u * u * u * P[0][i] + 3 * u * u * t * P[1][i] + 3 * u * t * t * P[2][i] + t * t * t * P[3][i];
  return [q(0), q(1)];
};
// Miembro que se afila siguiendo una curva, en placas; lado: por dónde le da la luz
function limb(g, px, P, w0, w1, n, side) {
  const N = n * 8;
  const at = (i, s) => {
    const t = i / N;
    const [x, y] = bez(P, t);
    const [x2, y2] = bez(P, Math.min(1, t + 0.01));
    const [x1, y1] = bez(P, Math.max(0, t - 0.01));
    const L = Math.hypot(x2 - x1, y2 - y1) || 1;
    const f = (i % 8) / 8; // cada placa se abomba y se estrecha en el nudillo
    const w = (w0 + (w1 - w0) * t) * (0.8 + 0.28 * Math.sin(Math.PI * Math.min(1, f * 1.15 + 0.08)));
    return [x - ((y2 - y1) / L) * w * s, y + ((x2 - x1) / L) * w * s];
  };
  for (let p = 0; p < n; p++) {
    g.beginPath();
    for (let i = p * 8; i <= (p + 1) * 8; i++) g.lineTo(...at(i === (p + 1) * 8 ? i - 0.4 : i, 1));
    for (let i = (p + 1) * 8; i >= p * 8; i--) g.lineTo(...at(i === (p + 1) * 8 ? i - 0.4 : i, -1));
    g.closePath();
    const A = at(p * 8 + 4, side);
    const B = at(p * 8 + 4, -side);
    const gr = g.createLinearGradient(A[0], A[1], B[0], B[1]);
    gr.addColorStop(0, '#8d2a55');
    gr.addColorStop(0.16, '#33132a');
    gr.addColorStop(0.5, '#140a18');
    gr.addColorStop(1, '#050308');
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = 'rgba(3,2,6,.95)';
    g.lineWidth = Math.max(1 / px, 0.004);
    g.stroke();
    // filo de luz en un solo lado
    g.strokeStyle = 'rgba(255,150,192,.8)';
    g.lineWidth = Math.max(1 / px, 0.0026);
    g.beginPath();
    for (let i = p * 8 + 1; i < (p + 1) * 8; i++) g.lineTo(...at(i, side * 0.94));
    g.stroke();
    // luz en el nudillo
    if (p) {
      const [x, y] = bez(P, p / n);
      g.fillStyle = '#ff5b98';
      g.beginPath();
      g.arc(x, y, Math.max(1 / px, (w0 + ((w1 - w0) * p) / n) * 0.2), 0, TAU);
      g.fill();
    }
  }
}
function claw(g, px, a, flip) {
  g.save();
  g.rotate(a);
  g.scale(1, flip);
  g.lineJoin = g.lineCap = 'round';
  limb(g, px, [[1.5, 0.62], [1.2, 0.34], [1.0, 0.04], [0.7, 0]], 0.085, 0.07, 4, -1);
  for (const i of [0, 3, 1, 2]) {
    const o = i - 1.5;
    limb(g, px, [[0.735, o * 0.05], [0.66, o * 0.135], [0.52, o * 0.15], [0.385 + Math.abs(o) * 0.016, o * 0.088]], 0.034, 0.002, 3, -1);
  }
  // palma
  g.beginPath();
  for (const [x, y] of [[0.8, -0.075], [0.72, -0.112], [0.655, -0.085], [0.645, 0], [0.655, 0.085], [0.72, 0.112], [0.8, 0.075], [0.84, 0]]) g.lineTo(x, y);
  g.closePath();
  const gr = g.createLinearGradient(0, -0.11, 0, 0.11);
  gr.addColorStop(0, '#5e1e3e');
  gr.addColorStop(0.3, '#1d0d1d');
  gr.addColorStop(1, '#060409');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(255,140,185,.6)';
  g.lineWidth = Math.max(1 / px, 0.0026);
  g.stroke();
  g.fillStyle = HOT;
  g.fillRect(0.69, -0.035, 0.012, 0.07);
  g.fillRect(0.72, -0.05, 0.006, 0.1);
  g.restore();
}

// Hornea el fondo del eclipse sobre una copia del normal (base). k: px por px CSS; (ox, oy): dónde
// cae el px CSS (0, 0). Son tres pasos, para repartirlos en varios fotogramas
export const DUSK_STEPS = 3;
export function duskStep(g, G, base, ox, oy, k, step) {
  const { width: w, height: h } = g.canvas;
  const cx = ox + G.cx * k;
  const cy = oy + G.cy * k;
  const px = G.U * k;
  g.save();
  if (!step) {
    g.drawImage(base, 0, 0);
    // se apaga la luz: velo frío y, detrás del coloso, el resplandor de la grieta
    g.fillStyle = 'rgba(3,1,8,.74)';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(cx, cy, px * 0.1, cx, cy, px * 0.95);
    gr.addColorStop(0, 'rgba(96,14,92,.6)');
    gr.addColorStop(0.32, 'rgba(62,12,72,.46)');
    gr.addColorStop(0.62, 'rgba(34,10,52,.32)');
    gr.addColorStop(1, 'rgba(12,2,20,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  } else if (step === 1) {
    g.translate(cx, cy);
    g.scale(px, px);
    rings(g, px);
  } else {
    g.save();
    g.translate(cx, cy);
    g.scale(px, px);
    if (w > h) {
      claw(g, px, 0.18, 1);
      claw(g, px, Math.PI - 0.16, -1);
    } else {
      claw(g, px, -0.95, 1);
      claw(g, px, Math.PI + 0.98, -1);
    }
    // manecilla corta, quieta en las 22:47
    g.rotate(HOUR);
    g.fillStyle = 'rgba(28,14,28,.95)';
    g.strokeStyle = 'rgba(255,130,180,.45)';
    g.lineWidth = 0.0022;
    g.beginPath();
    g.moveTo(0.14, -0.011);
    g.lineTo(0.27, -0.017);
    g.lineTo(0.335, 0);
    g.lineTo(0.27, 0.017);
    g.lineTo(0.14, 0.011);
    g.fill();
    g.stroke();
    g.restore();
    // EL ECLIPSE: disco negro y corona partida
    const [sx, sy, sr] = sunSpot(G, 'play');
    const x = ox + sx * k;
    const y = oy + sy * k;
    const r = sr * k * 1.12;
    g.globalCompositeOperation = 'lighter';
    let c = g.createRadialGradient(x, y, r * 0.9, x, y, r * 4.6);
    c.addColorStop(0, 'rgba(255,238,244,1)');
    c.addColorStop(0.045, 'rgba(255,170,200,.85)');
    c.addColorStop(0.14, 'rgba(255,60,135,.42)');
    c.addColorStop(0.42, 'rgba(140,20,90,.16)');
    c.addColorStop(1, 'rgba(60,0,40,0)');
    g.fillStyle = c;
    g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    for (let i = 0; i < 46; i++) { // penachos finos de la corona
      const a = (i / 46) * TAU + rnd(i) * 0.12;
      const L = r * (1.5 + rnd(i + 9) ** 2 * 2.6);
      const o = 0.05 + rnd(i + 31) * 0.09;
      c = g.createRadialGradient(x, y, r * 0.95, x, y, L);
      c.addColorStop(0, 'rgba(255,214,228,.3)');
      c.addColorStop(1, 'rgba(255,90,150,0)');
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x + Math.cos(a - o) * r * 0.95, y + Math.sin(a - o) * r * 0.95);
      g.lineTo(x + Math.cos(a + 0.03) * L, y + Math.sin(a + 0.03) * L);
      g.lineTo(x + Math.cos(a + o) * r * 0.95, y + Math.sin(a + o) * r * 0.95);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#020005';
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.restore();
}

// ─── En vivo ────────────────────────────────────────────────────────────────────────
let HAND = null; // minutero (mira hacia +x, de 0,12 a 0,47)
function hand() {
  if (HAND) return HAND;
  HAND = canvas(420, 60);
  const g = HAND.getContext('2d');
  g.translate(0, 30);
  g.lineJoin = 'round';
  g.beginPath();
  for (const [x, y] of [[14, -7], [250, -12], [278, -20], [306, -11], [408, 0], [306, 11], [278, 20], [250, 12], [14, 7]]) g.lineTo(x, y);
  g.closePath();
  const gr = g.createLinearGradient(0, 0, 420, 0);
  gr.addColorStop(0, 'rgba(34,14,34,.35)');
  gr.addColorStop(0.55, '#3a1a34');
  gr.addColorStop(1, '#e8b4cb');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(255,150,192,.8)';
  g.lineWidth = 2;
  g.stroke();
  g.globalCompositeOperation = 'destination-out'; // ventana calada
  g.beginPath();
  g.ellipse(278, 0, 13, 8, 0, 0, TAU);
  g.fill();
  return HAND;
}
let CABLE = null; // cable trenzado (0 a 1 a lo largo)
function cable() {
  if (CABLE) return CABLE;
  CABLE = canvas(256, 24);
  const g = CABLE.getContext('2d');
  for (const [w, c] of [[20, 'rgba(6,3,10,.95)'], [12, '#4a1230'], [4, HOT]]) {
    g.fillStyle = c;
    g.fillRect(0, 12 - w / 2, 256, w);
  }
  g.strokeStyle = 'rgba(8,3,10,.85)';
  g.lineWidth = 5;
  for (let x = -20; x < 270; x += 14) {
    g.beginPath();
    g.moveTo(x, 24);
    g.lineTo(x + 14, 0);
    g.stroke();
  }
  return CABLE;
}
const H = { a: STRIKE, v: 0 };
// Mundo ya puesto en ctx; va DETRÁS de la Tierra. left: parte del tiempo que queda (0–1)
export function drawColossus(ctx, G, rt, left) {
  const k = G.dark ?? 0;
  if (k < 0.02 || G.phase === 'menu') return;
  const T = G.tangle;
  // el minutero persigue la hora; al rebobinar gira hacia atrás a toda velocidad
  const goal = STRIKE - left * TAU * 0.8;
  if (T?.wake > 0) H.a = goal - rt * 5;
  else {
    const d = Math.atan2(Math.sin(goal - H.a), Math.cos(goal - H.a));
    H.a += d * 0.08;
  }
  const M = ctx.getTransform();
  const last = left < 0.25 ? 0.5 + 0.5 * Math.sin(rt * 9) : 0;
  ctx.globalAlpha = k * (0.7 + 0.3 * last);
  ctx.rotate(H.a);
  ctx.drawImage(hand(), 0.12, -0.025, 0.35, 0.05);
  ctx.setTransform(M);
  if (T && T.form >= 1 && !T.done) {
    // dos cables lo unen al aro: se tensan al rebobinar
    const w = 0.011 * (1 + 0.2 * Math.sin(rt * 3) + (T.wake > 0 ? 0.6 : 0));
    ctx.globalAlpha = k * (T.stun > 0 ? 0.35 : 0.95);
    for (const s of [-1, 1]) {
      const a = T.a + s * (0.3 + 0.03 * Math.sin(rt * 0.9 + s));
      const dx = Math.cos(a) * 0.43 - T.x;
      const dy = Math.sin(a) * 0.43 - T.y;
      ctx.transform(dx, dy, -dy, dx, T.x, T.y); // 1 = largo del cable
      const L = Math.hypot(dx, dy) || 1;
      ctx.drawImage(cable(), 0, -w / L, 1, (w * 2) / L);
      ctx.setTransform(M);
    }
    if (T.wake > 0) { // destello en el aro, donde tiran
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = k * (0.6 + 0.4 * Math.sin(rt * 20));
      ctx.drawImage(glowDot(HOT), Math.cos(T.a) * 0.43 - 0.09, Math.sin(T.a) * 0.43 - 0.09, 0.18, 0.18);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.globalAlpha = 1;
}
onRebake(() => { HAND = CABLE = null; });
