// Animaciones del debris, descritas como datos en js/config/debris.js (anim).
// Se dibujan encima del sprite, en coordenadas locales de la pieza (1 = su radio),
// así giran y escalan con ella. Solo drawImage con 'lighter': barato aunque haya muchas.
import { baked, bakedWeak } from '../../core/baked.js';
import { prep } from '../../core/prep.js';
import { glowDot } from '../sprites.js';
import { drawLive, prepLive } from './live.js';

const TAU = Math.PI * 2;
const GLINT = 0.42;
// Destello de cuatro puntas del metal pulido
const stars = baked(new Map());
function star(c) {
  let cv = stars.get(c);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = cv.getContext('2d');
  g.translate(32, 32);
  g.globalAlpha = 0.6;
  g.drawImage(glowDot(c), -16, -16, 32, 32);
  g.globalAlpha = 1;
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 3 : i % 4 ? 18 : 31;
    g.lineTo(Math.sin((i / 8) * TAU) * r, -Math.cos((i / 8) * TAU) * r);
  }
  g.fill();
  stars.set(c, cv);
  return cv;
}
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// CELULAR: las bocanadas de una fuga (2) y las gotas de un goteo (3) van siempre juntas y se
// repiten en ciclo. El ciclo se hornea UNA vez en una tira de 32 dibujos y cada fuga o goteo es
// una sola orden por fotograma, con el mismo movimiento (>25 dibujos por segundo).
const LOOP_N = 32;
const COLS = 8;
const PPU = 22; // px por radio de pieza
const loops = bakedWeak();
function loopStrip(spec, kind) {
  let L = loops.get(spec);
  if (L) return L;
  const [x, y, ang, c, , size] = spec;
  const puff = kind === 'puff';
  const n = puff ? 2 : 3;
  const ca = Math.cos(ang) * (puff ? 0.85 : 0.7);
  const sa = Math.sin(ang) * (puff ? 0.85 : 0.7);
  const m = size * (puff ? 1.95 : 1) + 0.05;
  const x0 = x + Math.min(0, ca) - m;
  const y0 = y + Math.min(0, sa) - m;
  const w = Math.abs(ca) + m * 2;
  const h = Math.abs(sa) + m * 2;
  const pw = Math.ceil(w * PPU);
  const ph = Math.ceil(h * PPU);
  const cv = document.createElement('canvas');
  cv.width = pw * COLS;
  cv.height = ph * (LOOP_N / COLS);
  const g = cv.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  for (let f = 0; f < LOOP_N; f++) {
    g.setTransform(pw / w, 0, 0, ph / h, (f % COLS) * pw - (x0 * pw) / w, ((f / COLS) | 0) * ph - (y0 * ph) / h);
    for (let k = 0; k < n; k++) {
      const p = (f + 0.5) / LOOP_N / n + k / n;
      const s = puff ? size * (0.45 + p * 1.5) : size * (1 - p * 0.75);
      g.globalAlpha = (puff ? 0.55 : 1) * (1 - p) * Math.min(1, p * (puff ? 6 : 8));
      g.drawImage(glowDot(c), x + ca * p - s, y + sa * p - s, s * 2, s * 2);
    }
  }
  L = { cv, x0, y0, w, h, pw, ph, n };
  loops.set(spec, L);
  return L;
}
function drawLoop(ctx, spec, kind, t, seed, alpha) {
  const L = loopStrip(spec, kind);
  const f = Math.floor((((t * spec[4] + seed) * L.n) % 1) * LOOP_N) % LOOP_N;
  ctx.globalAlpha = alpha;
  ctx.drawImage(L.cv, (f % COLS) * L.pw, ((f / COLS) | 0) * L.ph, L.pw, L.ph, L.x0, L.y0, L.w, L.h);
}

// t: tiempo en s · seed: desfase por pieza para que no parpadeen todas a la vez
// ─── LUCES EN UNA SOLA IMAGEN (celular) ──────────────────────────────────────────────
// Un meteoro, un tóxico o una pieza rara llevan 3–6 luces, fugas y pulsos: eran otras tantas
// órdenes por pieza y fotograma. Todas se repiten, así que el conjunto se hornea en una tira de
// 3 s a 20 dibujos por segundo (cada ritmo, ajustado al múltiplo de ⅓ Hz más cercano para que la
// vuelta cierre sin salto). Cada dibujo se hornea la primera vez que se necesita, y cada pieza
// empieza en un punto distinto: no parpadean a la vez. Coste: 1 orden por pieza.
const PER = 3;
const SN = 60;
const SCOL = 8;
const strips = baked(new Map());
const COUNT = new WeakMap();
const parts = (a) => {
  let n = COUNT.get(a);
  if (n === undefined) COUNT.set(a, (n = (a.pulse ? 1 : 0) + (a.lights?.length ?? 0) * 0.45 + (a.flick ? 1 : 0) + (a.sweep ? 0.3 : 0) + (a.glint ? 0.14 : 0) + (a.puff?.length ?? 0) + (a.drip?.length ?? 0)));
  return n;
};
function strip(anim) {
  let S = strips.get(anim);
  if (S) return S;
  let R = 1;
  const far = (x, y, m) => { R = Math.max(R, Math.abs(x) + m, Math.abs(y) + m); };
  if (anim.pulse) far(0, 0, anim.pulse[3] * (1 + anim.pulse[2]));
  for (const [x, y, , , , z] of anim.lights ?? []) far(x, y, z);
  if (anim.flick) far(anim.flick[0], anim.flick[1], anim.flick[3] * 1.2);
  if (anim.sweep) far(1.1, 0, 0.22);
  if (anim.glint) far(anim.glint[0], anim.glint[1], GLINT);
  for (const [x, y, a, , , z] of anim.puff ?? []) far(x + Math.cos(a) * 0.85, y + Math.sin(a) * 0.85, z * 1.95);
  for (const [x, y, a, , , z] of anim.drip ?? []) far(x + Math.cos(a) * 0.7, y + Math.sin(a) * 0.7, z);
  const Z = Math.min(84, Math.ceil(R * 2 * PPU));
  if (strips.size >= 16) strips.delete(strips.keys().next().value); // las más antiguas
  const cv = Object.assign(document.createElement('canvas'), { width: Z * SCOL, height: Z * Math.ceil(SN / SCOL) });
  S = { cv, R, Z, done: new Uint8Array(SN) };
  strips.set(anim, S);
  return S;
}
let LOOPED = false; // horneando: los ritmos se ajustan para que la tira cierre
const hzOf = (hz) => (LOOPED ? Math.max(1, Math.round(hz * PER)) / PER : hz);
const radOf = (w) => (LOOPED ? (Math.round((w * PER) / TAU) * TAU) / PER : w);

function bakeStrip(S, anim, f) {
  S.done[f] = 1;
  const g = S.cv.getContext('2d');
  const k = S.Z / 2 / S.R;
  g.setTransform(k, 0, 0, k, (f % SCOL) * S.Z + S.Z / 2, ((f / SCOL) | 0) * S.Z + S.Z / 2);
  g.save();
  g.beginPath();
  g.rect(-S.R, -S.R, S.R * 2, S.R * 2);
  g.clip();
  LOOPED = true;
  rawAnim(g, anim, (f / SN) * PER, 0, 1, 99);
  LOOPED = false;
  g.restore();
}
// Antes de que la pieza se vea: la tira entera (celular) o sus destellos (PC)
let serial = 0;
const ID = new WeakMap();
export function prepAnim(anim) {
  if (!anim) return;
  if (anim.live) return prepLive(anim.live);
  let id = ID.get(anim);
  if (!id) ID.set(anim, (id = ++serial));
  if (!TOUCH || parts(anim) < 1.4) {
    prep(`a${id}`, () => {
      for (const c of [anim.pulse?.[0], anim.flick?.[2], anim.sweep?.[0], ...(anim.lights ?? []).map((l) => l[2]), ...(anim.puff ?? []).map((l) => l[3]), ...(anim.drip ?? []).map((l) => l[3])]) if (c) glowDot(c);
      if (TOUCH) for (const kind of ['puff', 'drip']) for (const p of anim[kind] ?? []) loopStrip(p, kind);
    }, true);
    return;
  }
  for (let n = 0; n < SN; n += 6) prep(`a${id}:${n}`, () => {
    if (n && !strips.has(anim)) return; // ya se soltó por memoria: no se rehace por adelantado
    const S = strip(anim);
    for (let f = n; f < n + 6; f++) if (!S.done[f]) bakeStrip(S, anim, f);
  }, true);
}

// px: tamaño real en pantalla (px por radio). En celular, una luz que no llega a 2 px no se manda.
export function drawAnim(ctx, anim, t, seed, alpha = 1, px = 99) {
  if (!anim) return;
  if (anim.live) return drawLive(ctx, anim.live, t, seed, alpha, anim.at, anim.turn);
  if (!TOUCH || parts(anim) < 1.4) return rawAnim(ctx, anim, t, seed, alpha, px);
  const S = strip(anim);
  const f = Math.floor((((t + seed * 7.3) % PER) / PER) * SN + SN) % SN;
  const cx = (f % SCOL) * S.Z;
  const cy = ((f / SCOL) | 0) * S.Z;
  if (!S.done[f]) bakeStrip(S, anim, f);
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.drawImage(S.cv, cx, cy, S.Z, S.Z, -S.R, -S.R, S.R * 2, S.R * 2);
  ctx.globalCompositeOperation = op;
}

function rawAnim(ctx, anim, t, seed, alpha, px) {
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';

  if (anim.pulse) {
    const [c, hz, amp, size] = anim.pulse;
    const k = 0.5 + 0.5 * Math.sin((t * hzOf(hz) + seed) * TAU);
    const s = size * (1 + amp * k);
    ctx.globalAlpha = alpha * (0.3 + 0.45 * k);
    ctx.drawImage(glowDot(c), -s, -s, s * 2, s * 2);
  }

  if (anim.lights) {
    for (const [x, y, c, hz, ph, size] of anim.lights) {
      // Parpadeo nítido: encendida un tercio del ciclo, apagado suave
      const v = Math.max(0, Math.sin((t * hzOf(hz) + ph + seed) * TAU));
      const k = v * v * v;
      if (k < (TOUCH ? 0.06 : 0.02) || (TOUCH && size * px < 1.1)) continue; // casi apagada o menor que un píxel
      ctx.globalAlpha = alpha * k;
      ctx.drawImage(glowDot(c), x - size, y - size, size * 2, size * 2);
    }
  }

  if (anim.flick) {
    const [x, y, c, size] = anim.flick;
    const k = 0.55 + 0.25 * Math.sin(t * radOf(31) + seed * 7) + 0.2 * Math.sin(t * radOf(17.3) + seed);
    const s = size * (0.85 + k * 0.3);
    ctx.globalAlpha = alpha * k;
    ctx.drawImage(glowDot(c), x - s, y - s, s * 2, s * 2);
  }

  if (anim.sweep) {
    // Destello que cruza la pieza cada ~1/hz segundos (solo 30% del ciclo)
    const [c, hz] = anim.sweep;
    const p = (t * hzOf(hz) + seed) % 1;
    if (p < 0.3) {
      const x = -1.1 + (p / 0.3) * 2.2;
      ctx.globalAlpha = alpha * 0.4 * Math.sin((p / 0.3) * Math.PI);
      ctx.drawImage(glowDot(c), x - 0.22, -0.8, 0.44, 1.6);
    }
  }

  if (anim.glint) {
    const [x, y, c, hz] = anim.glint;
    const p = ((t * hzOf(hz) + seed) % 1) / 0.14; // encendido un séptimo del ciclo
    if (p < 1) {
      const s = GLINT * Math.sin(p * Math.PI);
      ctx.globalAlpha = alpha;
      ctx.drawImage(star(c), x - s, y - s, s * 2, s * 2);
    }
  }

  if (anim.puff && TOUCH && !LOOPED) for (const p of anim.puff) drawLoop(ctx, p, 'puff', t, seed, alpha);
  else if (anim.puff) {
    // Fuga de gas: dos bocanadas desfasadas que salen, crecen y se disipan
    for (const [x, y, ang, c, hz, size] of anim.puff) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let k = 0; k < 2; k++) {
        const p = (t * hzOf(hz) + seed + k * 0.5) % 1;
        const d = p * 0.85;
        const s = size * (0.45 + p * 1.5);
        ctx.globalAlpha = alpha * 0.55 * (1 - p) * Math.min(1, p * 6);
        ctx.drawImage(glowDot(c), x + ca * d - s, y + sa * d - s, s * 2, s * 2);
      }
    }
  }

  if (anim.drip && TOUCH && !LOOPED) for (const p of anim.drip) drawLoop(ctx, p, 'drip', t, seed, alpha);
  else if (anim.drip) {
    // Gotas que se desprenden: salen del punto, se alejan y se apagan encogiéndose
    for (const [x, y, ang, c, hz, size] of anim.drip) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let k = 0; k < 3; k++) {
        const p = (t * hzOf(hz) + seed + k / 3) % 1;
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
