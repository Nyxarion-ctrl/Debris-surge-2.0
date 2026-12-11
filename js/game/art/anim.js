// Animaciones del debris, descritas como datos en js/config/debris.js (anim).
// Se dibujan encima del sprite, en coordenadas locales de la pieza (1 = su radio),
// así giran y escalan con ella. Solo drawImage con 'lighter': barato aunque haya muchas.
import { glowDot } from '../sprites.js';

const TAU = Math.PI * 2;

// t: tiempo en s · seed: desfase por pieza para que no parpadeen todas a la vez
export function drawAnim(ctx, anim, t, seed, alpha = 1) {
  if (!anim) return;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';

  if (anim.pulse) {
    const [c, hz, amp, size] = anim.pulse;
    const k = 0.5 + 0.5 * Math.sin((t * hz + seed) * TAU);
    const s = size * (1 + amp * k);
    ctx.globalAlpha = alpha * (0.3 + 0.45 * k);
    ctx.drawImage(glowDot(c), -s, -s, s * 2, s * 2);
  }

  if (anim.lights) {
    for (const [x, y, c, hz, ph, size] of anim.lights) {
      // Parpadeo nítido: encendida un tercio del ciclo, apagado suave
      const v = Math.max(0, Math.sin((t * hz + ph + seed) * TAU));
      const k = v * v * v;
      if (k < 0.02) continue;
      ctx.globalAlpha = alpha * k;
      ctx.drawImage(glowDot(c), x - size, y - size, size * 2, size * 2);
    }
  }

  if (anim.flick) {
    const [x, y, c, size] = anim.flick;
    const k = 0.55 + 0.25 * Math.sin(t * 31 + seed * 7) + 0.2 * Math.sin(t * 17.3 + seed);
    const s = size * (0.85 + k * 0.3);
    ctx.globalAlpha = alpha * k;
    ctx.drawImage(glowDot(c), x - s, y - s, s * 2, s * 2);
  }

  if (anim.sweep) {
    // Destello que cruza la pieza cada ~1/hz segundos (solo 30% del ciclo)
    const [c, hz] = anim.sweep;
    const p = (t * hz + seed) % 1;
    if (p < 0.3) {
      const x = -1.1 + (p / 0.3) * 2.2;
      ctx.globalAlpha = alpha * 0.4 * Math.sin((p / 0.3) * Math.PI);
      ctx.drawImage(glowDot(c), x - 0.22, -0.8, 0.44, 1.6);
    }
  }

  if (anim.puff) {
    // Fuga de gas: dos bocanadas desfasadas que salen, crecen y se disipan
    for (const [x, y, ang, c, hz, size] of anim.puff) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let k = 0; k < 2; k++) {
        const p = (t * hz + seed + k * 0.5) % 1;
        const d = p * 0.85;
        const s = size * (0.45 + p * 1.5);
        ctx.globalAlpha = alpha * 0.55 * (1 - p) * Math.min(1, p * 6);
        ctx.drawImage(glowDot(c), x + ca * d - s, y + sa * d - s, s * 2, s * 2);
      }
    }
  }

  if (anim.drip) {
    // Gotas que se desprenden: salen del punto, se alejan y se apagan encogiéndose
    for (const [x, y, ang, c, hz, size] of anim.drip) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let k = 0; k < 3; k++) {
        const p = (t * hz + seed + k / 3) % 1;
        const d = p * 0.7;
        const s = size * (1 - p * 0.75);
        ctx.globalAlpha = alpha * (1 - p) * Math.min(1, p * 8);
        ctx.drawImage(glowDot(c), x + ca * d - s, y + sa * d - s, s * 2, s * 2);
      }
    }
  }

  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = prevOp;
}
