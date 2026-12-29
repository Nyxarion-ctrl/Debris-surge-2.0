// ONDA DEL PULSO, PROPIA DE CADA NAVE
//
// Antes el disparo era igual en las diez (dos anillos y diez chispas, solo cambiaba el
// color). Ahora cada unidad suelta la onda a su manera, acorde a su diseño, a su carga
// orbital y a su habilidad:
//   recon    el diapasón: frente de sonido con su regla y un barrido de sensor
//   nova     la flor: corona de pétalos de vidrio solar y sus espejos al revés
//   phantom  el camuflaje: teselas que se encienden y una línea de fallo en sierra
//   aurora   refracción: dos hexágonos de cristal girando en sentidos opuestos
//   chrono   el bastión: cuatro escudos de cristal y los doce cristales de tiempo
//   warden   el panal: dos filas de celdas y seis puntas de ataque en hexágono
//   volt     tormenta: frente de rayo que crepita y rayos tallados
//   quantum  la contención que cede: segmentos con anclas mientras la materia cae hacia dentro
//   titan    blindaje: dieciocho planchas de oro empujadas por galones de carga
//   seraph   plumas: alas de luz que se abren en abanico con un halo
// El color es el MISMO que el del indicador de carga (pulsering.js: colors.b): lo que se
// carga es lo que sale. El acento (colors.a) es el color del campo de la nave.
//
// Coste: 2 imágenes por onda y un fogonazo breve (el dibujo está horneado: art/skinfx.js).
// Aurora y Seraph siguen con sus trazos. Como mucho 4 ondas a la vez.
import { on } from '../core/events.js';
import { G } from '../core/state.js';
import { glowDot } from './sprites.js';
import { TAU } from './physics.js';
import { warmFx, waveImg, coreImg, stamp, scaleOf, hasFx } from './art/skinfx.js';

const LIFE = 0.42; // s
const MAX = 4;
const waves = [];
const easeOut = (t) => 1 - (1 - t) ** 3;

// color de la energía del pulso: el del indicador de carga (unificado)
// (o el comprado en el taller, para todas las naves)
let tint = '';
export const setPulseTint = (c) => { tint = c; };
export const pulseColor = (skin) => tint || skin.colors.b;

export function initPulseWave() {
  on('pulse', (e) => {
    const sk = G.skin;
    if (!sk) return;
    if (waves.length >= MAX) waves.shift();
    waves.push({
      x: e.x, y: e.y, R: e.r, t: 0, id: sk.id, c: pulseColor(sk), a: sk.colors.a,
      k: Math.max(0.55, Math.min(1.5, e.charge ?? 1)), hits: e.hits ?? 0, rot: Math.random() * TAU,
      seed: (Math.random() * 1e6) | 0,
    });
  });
}

// Onda grande con el dibujo de la nave (la destrucción: shipfx.js). R: radio final · life: s
export function bigWave(skin, x, y, R, life = 0.7) {
  if (waves.length >= MAX) waves.shift();
  waves.push({ x, y, R, t: 0, life, id: skin.id, c: skin.colors.b, a: skin.colors.a, k: 1.3, hits: 0, rot: Math.random() * TAU, seed: 1 });
}

export function clearPulseWave() {
  waves.length = 0;
  if (G.skin) warmFx(G.skin.id, G.skin.colors, pulseColor(G.skin));
}

export function updatePulseWave(dt) {
  for (let i = waves.length - 1; i >= 0; i--) {
    if ((waves[i].t += dt) >= (waves[i].life ?? LIFE)) waves.splice(i, 1);
  }
}

// ctx con la transformación de mundo; lw = 1 px de pantalla en unidades de mundo
export function drawPulseWave(ctx, lw) {
  if (!waves.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const M = ctx.getTransform();
  for (const w of waves) {
    const p = w.t / (w.life ?? LIFE);
    const e = easeOut(p);
    const r = w.R * (0.08 + 0.92 * e);
    const fade = (1 - p) ** 1.25;
    const A = Math.min(1, fade * (0.7 + 0.3 * w.k));
    // fogonazo en el centro (todas): breve
    if (p < 0.35) {
      const f = 1 - p / 0.35;
      const g = w.R * (0.18 + 0.1 * w.k) * (0.6 + 0.4 * f);
      ctx.globalAlpha = f * 0.8;
      ctx.drawImage(glowDot(w.c), w.x - g, w.y - g, g * 2, g * 2);
    }
    if (hasFx(w.id)) front(ctx, M, w, r, p, A);
    else (STYLE[w.id] ?? STYLE.aurora)(ctx, w, r, p, A, lw);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Frente y capa interior horneados. Cada nave los mueve a su manera:
//   f: radio del filo en el dibujo (lo que de verdad alcanza la onda) · a/b: giro de cada capa
//   r: tamaño de la capa interior respecto al frente (según p)
const MOVE = {
  recon: { f: 0.88, a: (p) => p * 0.5, b: (p) => p * 4.4, r: () => 0.95 },
  chrono: { f: 0.93, a: (p) => (Math.floor(p * 3) + Math.min(1, ((p * 3) % 1) * 2.5)) * 0.39, b: (p) => -p * 1.6, r: () => 0.8 },
  titan: { f: 0.95, a: () => 0, b: () => 0, r: () => 0.86 },
  phantom: { f: 0.93, a: (p) => p * 0.7, b: (p) => -p * 2.4, r: (p) => 1.04 - p * 0.1 },
  volt: { f: 0.86, a: (p) => p * 0.6, b: (p) => -p * 1.8, r: () => 0.8 },
  warden: { f: 0.95, a: (p) => p * 0.45, b: (p) => -p * 1.05, r: (p) => 0.7 + p * 0.45 },
  nova: { f: 0.9, a: (p) => p * 0.8, b: (p) => -p * 1.5, r: () => 0.66 },
  // el vacío aspira mientras empuja: la materia cae al centro a la vez que el frente sale
  quantum: { f: 0.92, a: (p) => p * 0.6, b: (p) => p * 5, r: (p, e) => Math.max(0.05, 0.9 - p * 1.15) / Math.max(0.08, e) },
};
const FC = { a: '', b: '' };
function front(ctx, M, w, r, p, A) {
  const m = MOVE[w.id];
  const px = scaleOf(M) * w.R;
  FC.a = w.a;
  FC.b = w.c;
  const rot = w.rot * (w.id === 'titan' ? 0.2 : 1);
  ctx.globalAlpha = Math.min(1, A * 1.25);
  stamp(ctx, M, waveImg(w.id, FC, px, (p * 26) | 0), w.x, w.y, r / m.f, rot + m.a(p));
  const k = m.r(p, r / w.R);
  if (k <= 0.06) return;
  ctx.globalAlpha = A * 0.9;
  stamp(ctx, M, coreImg(w.id, FC, px), w.x, w.y, r * k, m.b(p) - rot);
}

function circle(ctx, x, y, r) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, TAU);
}
function stroke(ctx, col, a, width) {
  ctx.globalAlpha = a;
  ctx.strokeStyle = col;
  ctx.lineWidth = width;
  ctx.stroke();
}
const STYLE = {
  // ── AURORA · refracción (dos hexágonos que giran opuestos) ──
  aurora(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const poly = (rad, rot) => {
      for (let i = 0; i <= 6; i++) {
        const a = rot + (i / 6) * TAU;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    };
    ctx.beginPath();
    poly(r, w.rot + p * 0.9);
    stroke(ctx, w.c, A, lw * 2.4);
    ctx.beginPath();
    poly(r * 0.94, w.rot + Math.PI / 6 - p * 0.9);
    stroke(ctx, w.a, A * 0.75, lw * 1.8);
    // destellos en los vértices: puntas de cristal
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = w.rot + p * 0.9 + (i / 6) * TAU;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      const s = r * 0.06;
      ctx.moveTo(px - s, py);
      ctx.lineTo(px + s, py);
      ctx.moveTo(px, py - s);
      ctx.lineTo(px, py + s);
    }
    stroke(ctx, '#ffffff', A * 0.7, lw * 1.2);
  },

  // ── SERAPH · alas de luz ──
  seraph(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const n = 8;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = w.rot + (i / n) * TAU + p * 0.4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r0 = r * 0.72;
      const r1 = r * 1.06;
      const wd = r * 0.15;
      // pluma: hoja curva de r0 a r1
      ctx.moveTo(x + c * r0, y + s * r0);
      ctx.quadraticCurveTo(x + c * (r0 + r1) / 2 - s * wd, y + s * (r0 + r1) / 2 + c * wd, x + c * r1, y + s * r1);
      ctx.quadraticCurveTo(x + c * (r0 + r1) / 2 + s * wd * 0.4, y + s * (r0 + r1) / 2 - c * wd * 0.4, x + c * r0, y + s * r0);
    }
    ctx.globalAlpha = A * 0.8;
    ctx.fillStyle = w.c;
    ctx.fill();
    stroke(ctx, w.a, A * 0.9, lw * 1.4);
    ctx.beginPath();
    circle(ctx, x, y, r * 0.6);
    stroke(ctx, w.a, A * 0.7, lw * 2);
  },
};
