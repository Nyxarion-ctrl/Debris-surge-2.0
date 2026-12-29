// ONDA DEL PULSO, PROPIA DE CADA NAVE
//
// Antes el disparo era igual en las diez (dos anillos y diez chispas, solo cambiaba el
// color). Ahora cada unidad suelta la onda a su manera, acorde a su diseño, a su carga
// orbital y a su habilidad:
//   recon    el diapasón: frente de sonido con su regla y un barrido de sensor
//   nova     la flor: corona de pétalos de vidrio solar y sus espejos al revés
//   phantom  el camuflaje: teselas que se encienden y una línea de fallo en sierra
//   aurora   refracción: cerco de prismas y un espectro que se abre
//   chrono   el bastión: cuatro escudos de cristal y los doce cristales de tiempo
//   warden   el panal: dos filas de celdas y seis puntas de ataque en hexágono
//   volt     tormenta: frente de rayo que crepita y rayos tallados
//   quantum  la contención que cede: segmentos con anclas mientras la materia cae hacia dentro
//   titan    blindaje: dieciocho planchas de oro empujadas por galones de carga
//   seraph   dos filas de plumas que se abren, siete sellos y su constelación
// El color es el MISMO que el del indicador de carga (pulsering.js: colors.b): lo que se
// carga es lo que sale. El acento (colors.a) es el color del campo de la nave.
//
// Coste: 2 imágenes por onda y un fogonazo breve (el dibujo está horneado: art/skinfx.js).
// Como mucho 4 ondas a la vez.
import { on } from '../core/events.js';
import { G } from '../core/state.js';
import { glowDot } from './sprites.js';
import { TAU } from './physics.js';
import { warmFx, waveImg, coreImg, stamp, scaleOf } from './art/skinfx.js';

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

// ctx con la transformación de mundo
export function drawPulseWave(ctx) {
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
    front(ctx, M, w, r, p, A);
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
  // la refracción se abre: las tres hojas giran al revés y se ensanchan
  aurora: { f: 0.875, a: (p) => p * 0.8, b: (p) => -p * 2.6, r: (p) => 0.75 + p * 0.3 },
  // las alas se abren: la corona interior sube hasta el aro
  seraph: { f: 0.94, a: (p) => p * 0.35, b: (p) => -p * 0.9, r: (p) => 0.55 + p * 0.4 },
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
