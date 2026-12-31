// MEJORAS ACTIVAS sobre la nave (y la cúpula de la Tierra)
//
//   escudo, pulso infinito, tiempo lento, ×2  una piel de energía ceñida al casco (art/powerfx.js)
//   campo amplio   nada aquí: es el campo de cada nave, que crece y se refuerza (field.js)
//   escudo de la Tierra  su cúpula, la misma siempre
// Cada una es una imagen, y dos franjas finas de ella misma, encendidas, la recorren. Las que
// duran un tiempo llevan bajo la nave su módulo con lo que les queda.
import { BALANCE as B } from '../config/balance.js';
import { POWERUPS } from '../config/powerups.js';
import { on } from '../core/events.js';
import { prep } from '../core/prep.js';
import { DOME, coatImg, coatStep, domeImg, domeStep, warmHull } from './art/powerfx.js';
import { PU_COL } from './art/powerups.js';
import { TYPES } from './entities.js';
import { prepField } from './field.js';
import { burst } from './particles.js';
import { TAU } from './physics.js';
import { modelOf } from './ship.js';
import { debrisSprite, SPRITE_PAD } from './sprites.js';

const KIND = { shield: ['shield'], overcharge: ['over0', 'over1'], slow: ['slow'], double: ['double'] };
const MOD = Object.fromEntries(Object.values(TYPES).filter((t) => t.pu).map((t) => [t.pu, t]));
const DOME_R = 1.13; // radio de la cúpula, en radios del planeta

let G = null;
let ghost = null; // la última que terminó: se abre y se apaga { id, t }
const unit = () => B.sat.r * G.SS * 0.9 * (modelOf(G.skin).scale ?? 1); // unidad del modelo en el mundo
const idOf = (src) => (typeof src === 'string' && src.startsWith('pu:') ? src.slice(3) : '');
const iconR = () => 0.0142 * G.ES;
const coat = (id, f = 0) => coatImg(G.skin, KIND[id][f % KIND[id].length], PU_COL[id], unit() * G.S * G.dpr);

export function initPowerFx(game) {
  G = game;
  on('modEnd', (src) => {
    const id = idOf(src);
    if (!PU_COL[id] || !G.sat) return;
    ghost = { id, t: 0 };
    if (id !== 'planet') burst(G.sat.x, G.sat.y, PU_COL[id], 8, 0.12, 0.005, 0.45);
  });
}
export const prepShip = () => prep(`hull${G.skin.id}${G.skin.colors.a}`, () => warmHull(G.skin, unit() * G.S * G.dpr));
// Al entrar la mejora en escena: lo suyo, antes de que se recoja
export function prepPower(id) {
  const k = `pu${id}${G.skin.id}${G.skin.colors.a}`;
  // de a poco: cada paso pide el siguiente
  const steps = (key, step, i = 0) => prep(`${key}:${i}`, () => { if (!step()) steps(key, step, i + 1); }, true);
  const [skin, ppu] = [G.skin, unit() * G.S * G.dpr];
  for (const n of KIND[id] ?? []) steps(k + n, () => coatStep(skin, n, PU_COL[id], ppu));
  prep(`${k}i`, () => debrisSprite(MOD[id], 0, iconR() * G.S * G.dpr));
  if (id === 'field' && !G.fieldWide) prep(`${k}f`, () => prepField(G, POWERUPS.field.mods.field), true);
  if (id !== 'planet') return;
  const px = G.planetR * DOME_R * G.S * G.dpr;
  steps(`dome${Math.round(px)}`, () => domeStep(px));
}

export function drawPowerFx(ctx, rt, dt) {
  if (!G.mods.length && !ghost) return;
  const s = G.sat;
  const M = ctx.getTransform();
  const nova = G.skin.motion.idle === 'spin'; // su casco gira solo
  // la piel (o la cúpula) entera y, encima, su franja encendida. k: escala · u: por dónde va la franja
  const lay = (id, a, k, u) => {
    let [img, w, h] = [null, 0, 0];
    if (id === 'planet') {
      const R = G.planetR * DOME_R * k;
      img = domeImg(G.planetR * DOME_R * G.S * G.dpr);
      ctx.transform(R, 0, 0, R, 0, 0);
      w = h = DOME;
    } else {
      const I = coat(id, (rt * 12) | 0);
      const R = unit() * k;
      const q = s.rot + (nova ? rt * 0.25 : 0);
      const [c, n] = [Math.cos(q) * R, Math.sin(q) * R];
      ctx.transform(c, n, -n, c, s.x, s.y);
      [img, w, h] = [I.cv, I.w, I.h];
    }
    ctx.globalAlpha = a;
    ctx.drawImage(img, -w, -h, w * 2, h * 2);
    if (u < 1) { // línea de escaneo con su halo: dos franjas, la fina dentro de la ancha
      ctx.globalCompositeOperation = 'lighter';
      for (const [b, o] of [[0.15, 0.22], [0.045, 0.6]]) {
        const y0 = Math.max(0, u - b / 2);
        const y1 = Math.min(1, u + b / 2);
        ctx.globalAlpha = a * o * Math.sin(u * Math.PI);
        ctx.drawImage(img, 0, y0 * img.height, img.width, (y1 - y0) * img.height, -w, -h + y0 * h * 2, w * 2, (y1 - y0) * h * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.setTransform(M);
  };
  let n = 0;
  for (const m of G.mods) if (Number.isFinite(m.dur) && MOD[idOf(m.src)]) n++;
  let i = 0;
  let over = 0; // varias a la vez: cada una, un poco por fuera de la anterior
  for (const m of G.mods) {
    const id = idOf(m.src);
    if (!PU_COL[id]) continue;
    // se cierra sobre el casco al llegar · parpadea en los últimos 2 s
    const q = Math.min(1, m.age / 0.35);
    const a = q * (m.t < 2 ? 0.45 + 0.55 * Math.abs(Math.sin(rt * 9)) : 1);
    const k = 1 + 0.35 * (1 - q) ** 3;
    if (id !== 'field') {
      const slow = id === 'slow' ? 3.2 : id === 'planet' ? 2.6 : 1.7; // s entre pasada y pasada
      lay(id, a * (id === 'planet' ? 0.92 : 0.9), k * (1 + (id === 'planet' ? 0 : over++ * 0.07)), ((rt / slow) % 1) * 1.6);
      if (m.hits > 1) lay(id, a * 0.6, k * (id === 'planet' ? 1.05 : 1.12), 1); // aún le sobra un golpe
    }
    if (Number.isFinite(m.dur)) gauge(ctx, M, id, m, a, i++ - (n - 1) / 2);
  }
  if (ghost) {
    const k = (ghost.t += dt) / 0.35;
    if (k >= 1) ghost = null;
    else if (ghost.id !== 'field') lay(ghost.id, (1 - k) ** 2, 1 + k * 0.4, 1);
  }
  ctx.globalAlpha = 1;
}
// Lo que queda: el módulo en pequeño con su arco, bajo la nave (o encima, si abajo no cabe)
function gauge(ctx, M, id, m, a, slot) {
  const s = G.sat;
  const r = iconR();
  const R = 0.088 * Math.max(1, G.SS);
  const x = s.x + slot * r * 3.6;
  const y = s.y + (s.y + R + r * 2 > G.halfH ? -R : R);
  const img = debrisSprite(MOD[id], 0, r * G.S * G.dpr);
  const h = SPRITE_PAD * r;
  ctx.globalAlpha = a;
  ctx.drawImage(img, x - h, y - h, h * 2, h * 2);
  ctx.strokeStyle = PU_COL[id];
  ctx.lineWidth = 2 / G.S;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.45, -Math.PI / 2, -Math.PI / 2 + Math.max(0, m.t / m.dur) * TAU);
  ctx.stroke();
}
