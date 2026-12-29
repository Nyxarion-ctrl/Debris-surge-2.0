// ABSORCIÓN PROPIA DE CADA NAVE
// Cada unidad recoge el debris a su manera, por su propia toma y con su propio efecto:
//   recon   Pinza sónica     las dos hojas del diapasón le lanzan su haz y la comprimen
//   phantom Manto furtivo    la cubre el camuflaje, tesela a tesela, y una sombra la arrastra
//   volt    Jaula magnética  dos arcos desde los pararrayos la sujetan entre sus polos
//   nova    Foco solar       cuatro espejos la ponen al rojo y cae en espiral a la estrella
//   titan   Amarre de proa   cuatro mordazas de oro y dos raíles la llevan recta a la bahía
//   aurora  Cristalización   haces prismáticos la convierten en cristal antes de entrar
//   warden  Celda            la encierra una celda del panal y la cadena la mete por una puerta
//   chrono  Retroceso        da una vuelta y cuarto con ecos de sí misma, entre doce cristales
//   quantum Espaguetización  se estira y gira cada vez más rápido hacia la singularidad
//   seraph  Ascensión        se vuelve luz y deja una estela de plumas al entrar al corazón
// El marco y el haz de cada nave van horneados (art/skinfx.js): 1 imagen cada uno.
// Las que entran por debajo (under) rodean el casco: nunca atraviesan cañones ni alas.
import { BALANCE as B } from '../config/balance.js';
import { TAU } from './physics.js';
import { DV } from '../core/state.js';
import { debrisSprite, SPRITE_PAD, glowDot } from './sprites.js';
import { MODELS } from './art/ships.js';
import { hasFx, drawBeam, markImg, stamp, scaleOf } from './art/skinfx.js';

// pt: toma en unidades del modelo (proa = -y) · clear: radio que rodea sin tocar el casco
// trig: a qué distancia (unidades del modelo) empieza a absorber · T: duración
const STYLE = {
  recon: { pts: [[0, -1.46]], layer: 'under', clear: 1.2, trig: 1.35, T: 0.34 },
  phantom: { pts: [[0, 0.15]], layer: 'under', direct: true, trig: 1.3, T: 0.3 },
  volt: { pts: [[0, -0.1]], layer: 'under', direct: true, trig: 1.35, T: 0.3, jitter: true },
  nova: { pts: [[0, 0]], layer: 'over', turns: 0.6, trig: 1.4, T: 0.4 },
  titan: { pts: [[0, -1.78]], layer: 'under', clear: 1.5, trig: 1.6, T: 0.4 },
  aurora: { pts: [[0, -0.25]], layer: 'over', turns: 0.3, trig: 1.35, T: 0.36 },
  warden: { pts: [[-1.32, -1.08], [1.32, -1.08]], layer: 'under', clear: 1.62, trig: 1.7, T: 0.42 },
  chrono: { pts: [[0, 0]], layer: 'over', turns: 1.25, trig: 1.45, T: 0.48 },
  quantum: { pts: [[0, 0]], layer: 'over', turns: 1.6, trig: 1.35, T: 0.5, stretch: true },
  seraph: { pts: [[0, -0.1]], layer: 'over', turns: 0.55, trig: 1.4, T: 0.42 },
};

let G = null;
export function initAbsorb(game) {
  G = game;
}
const style = () => STYLE[G.skin.model] ?? STYLE.recon;
const unit = () => B.sat.r * G.ES * 0.9 * (MODELS[G.skin.model]?.scale ?? 1);
const smooth = (t) => t * t * (3 - 2 * t);

// Distancia (mundo) a la que empieza la absorción: fuera del casco, para que se vea entrar
export const absorbReach = () => unit() * style().trig;

// Toma (local, en mundo) más cercana a la pieza
function intake(d) {
  const st = style();
  const u = unit();
  if (d.ip == null) {
    let best = 0;
    let bd = Infinity;
    st.pts.forEach((p, i) => {
      const w = toWorld(p[0] * u, p[1] * u);
      const k = Math.hypot(w.x - d.sx, w.y - d.sy);
      if (k < bd) {
        bd = k;
        best = i;
      }
    });
    d.ip = best;
  }
  const p = st.pts[d.ip];
  return [p[0] * u, p[1] * u];
}
function toWorld(lx, ly) {
  const s = G.sat;
  const c = Math.cos(s.rot ?? 0);
  const n = Math.sin(s.rot ?? 0);
  return { x: s.x + lx * c - ly * n, y: s.y + lx * n + ly * c };
}
function toLocal(x, y) {
  const s = G.sat;
  const c = Math.cos(s.rot ?? 0);
  const n = Math.sin(s.rot ?? 0);
  const dx = x - s.x;
  const dy = y - s.y;
  return [dx * c + dy * n, -dx * n + dy * c];
}

// Empieza: guarda la posición de partida en coordenadas de la nave
export function absorbStart(d) {
  const [lx, ly] = toLocal(d.x, d.y);
  d.la = Math.atan2(ly, lx);
  d.lr = Math.hypot(lx, ly);
  d.ip = null;
  d.wob = Math.random() * TAU;
  d.hist = [d.x, d.y];
}

// Avanza la animación; devuelve true al llegar a la toma
export function absorbStep(d, dt) {
  const st = style();
  d.at += dt / st.T;
  const k = Math.min(1, d.at);
  const [ix, iy] = intake(d);
  let lx;
  let ly;
  if (st.layer === 'over') {
    // espiral hacia el centro (las vueltas aceleran al final)
    const a = d.la + (st.turns ?? 0) * TAU * k * k * (d.spin ?? 1);
    const r = d.lr * (1 - smooth(k)) ** 1.15;
    lx = ix + Math.cos(a) * r;
    ly = iy + Math.sin(a) * r;
  } else if (st.direct) {
    const e = k * k;
    lx = Math.cos(d.la) * d.lr * (1 - e) + ix * e;
    ly = Math.sin(d.la) * d.lr * (1 - e) + iy * e;
  } else {
    // rodea el casco por el lado más corto y entra por la toma
    const ai = Math.atan2(iy, ix);
    const ri = Math.hypot(ix, iy);
    let da = ai - d.la;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    const ka = smooth(Math.min(1, k / 0.85));
    const a = d.la + da * ka;
    const clearR = st.clear * unit();
    const kr = smooth(Math.max(0, (k - 0.6) / 0.4));
    const r = Math.max(d.lr + (ri - d.lr) * kr, clearR * (1 - kr) + ri * kr);
    // tramo final: de la órbita de rodeo a la toma exacta
    lx = Math.cos(a) * r;
    ly = Math.sin(a) * r;
    if (k > 0.85) {
      const f = smooth((k - 0.85) / 0.15);
      lx += (ix - lx) * f;
      ly += (iy - ly) * f;
    }
  }
  if (st.jitter) {
    const j = (1 - k) * unit() * 0.12;
    lx += Math.sin(d.at * 90 + d.wob) * j;
    ly += Math.cos(d.at * 70 + d.wob) * j;
  }
  const w = toWorld(lx, ly);
  d.px = d.x;
  d.py = d.y;
  d.x = w.x;
  d.y = w.y;
  (d.hist ??= []).unshift(d.x, d.y);
  if (d.hist.length > 16) d.hist.length = 16;
  return d.at >= 1;
}

// ─── Dibujo ────────────────────────────────────────────────────────────────────────
function sprite(ctx, d, k, scale, rot, sx = 1, sy = 1, alpha = 1) {
  const img = debrisSprite(d.type, d.variant, d.r * DV * k);
  const hs = SPRITE_PAD * d.r * 1.15 * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(d.x, d.y);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.drawImage(img, -hs, -hs, hs * 2, hs * 2);
  ctx.restore();
}
function glow(ctx, col, x, y, r, a) {
  ctx.globalAlpha = a;
  ctx.drawImage(glowDot(col), x - r, y - r, r * 2, r * 2);
}

// Marco que se cierra sobre la pieza
function mark(ctx, M, m, c, d, R, rot, a) {
  ctx.globalAlpha = a;
  stamp(ctx, M, markImg(m, c, scaleOf(M) * d.r * 2.6), d.x, d.y, R, rot);
}
// Dos arcos en un mismo trazado
function bolts(ctx, u, d, seed) {
  ctx.beginPath();
  for (const sx of [-1.8, 1.8]) {
    const p = toWorld(sx * u, 0.98 * u);
    const dx = d.x - p.x;
    const dy = d.y - p.y;
    ctx.moveTo(p.x, p.y);
    for (let i = 1; i < 6; i++) {
      const j = Math.sin(seed * 12.9 + i * 78.2 + sx) * 0.13;
      ctx.lineTo(p.x + (dx * i) / 6 - dy * j, p.y + (dy * i) / 6 + dx * j);
    }
    ctx.lineTo(d.x, d.y);
  }
}
// Efecto de captura de las naves de 2189 (la capa ya está elegida)
function capture(ctx, M, d, t, m, c, I, u, rt, lw, k) {
  ctx.globalCompositeOperation = 'lighter';
  if (m === 'recon') {
    ctx.globalAlpha = 0.55 + t * 0.35;
    const w = d.r * (2.4 - t * 1.1);
    for (const sx of [-0.365, 0.365]) {
      const E = toWorld(sx * u, -1.43 * u);
      drawBeam(ctx, M, m, c, E.x, E.y, d.x, d.y, w);
    }
    mark(ctx, M, m, c, d, d.r * (2.5 - t * 1.2), rt * 3, 1 - t * 0.5);
    if (t > 0.8) glow(ctx, '#e0f2fe', I.x, I.y, u * (0.18 + (t - 0.8) * 1.2), (t - 0.8) * 4);
  } else if (m === 'phantom') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.85;
    drawBeam(ctx, M, m, c, I.x, I.y, d.x, d.y, d.r * 2.6);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, c.b, I.x, I.y, u * (0.5 + t * 0.4), 0.3 + t * 0.4);
  } else if (m === 'volt') {
    bolts(ctx, u, d, Math.floor(rt * 28));
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = c.a;
    ctx.lineWidth = lw * 4;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = lw * 1.1;
    ctx.stroke();
    mark(ctx, M, m, c, d, d.r * (2.3 - t), rt * 9, 0.95);
  } else if (m === 'titan') {
    ctx.globalAlpha = 0.9;
    drawBeam(ctx, M, m, c, I.x, I.y, d.x, d.y, Math.max(d.r * 2.2, u * 0.4), (rt * 14) | 0);
    glow(ctx, c.flame, I.x, I.y, u * 0.45, 0.85);
  } else if (m === 'warden') {
    ctx.globalAlpha = 0.9;
    drawBeam(ctx, M, m, c, I.x, I.y, d.x, d.y, u * 0.3);
    glow(ctx, c.b, I.x, I.y, u * 0.4, 0.8);
  } else if (m === 'nova') {
    const h = d.hist;
    const n = h.length;
    ctx.globalAlpha = 0.9;
    if (n >= 8) drawBeam(ctx, M, m, c, h[n - 2], h[n - 1], d.x, d.y, d.r * 2.6 * (1 - t * 0.5));
    mark(ctx, M, m, c, d, d.r * (3.2 - t * 1.6), -rt * 2.2, 1 - t * 0.6);
  } else if (m === 'chrono') {
    ctx.globalCompositeOperation = 'source-over';
    const h = d.hist;
    const s = d.r * SPRITE_PAD * (1 - t * 0.6);
    const img = debrisSprite(d.type, d.variant, d.r * DV * k);
    for (let i = 6; i < h.length; i += 6) {
      ctx.globalAlpha = 0.34 * (1 - i / h.length);
      ctx.drawImage(img, h[i] - s, h[i + 1] - s, s * 2, s * 2);
    }
    ctx.globalCompositeOperation = 'lighter';
    mark(ctx, M, m, c, d, d.r * (2.6 - t), -t * TAU * 1.5, 0.95 - t * 0.3);
  } else {
    // quantum: la lente se cierra en el núcleo y la estela de la caída, en un trazo
    ctx.globalAlpha = 0.85;
    stamp(ctx, M, markImg(m, c, scaleOf(M) * u), I.x, I.y, u * (1.35 - t * 0.5), -0.18 + t * 2);
    const h = d.hist;
    if (h.length > 3) {
      ctx.beginPath();
      ctx.moveTo(h[0], h[1]);
      for (let i = 2; i < h.length; i += 2) ctx.lineTo(h[i], h[i + 1]);
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 2;
      ctx.stroke();
    }
  }
}

// layer: 'under' antes de la nave · 'over' después
export function drawAbsorb(ctx, layer, rt, lw, k) {
  if (!G) return;
  const st = style();
  const c = G.skin.colors;
  const m = G.skin.model;
  const u = unit();
  let M = null;
  for (const d of G.debris) {
    if (d.dead || d.state !== 'absorbing' || d.lr == null) continue;
    const t = Math.min(1, d.at);
    const [ix, iy] = intake(d);
    const I = toWorld(ix, iy);
    M ??= ctx.getTransform();
    ctx.save();
    if (hasFx(m)) {
      if (layer === st.layer) capture(ctx, M, d, t, m, c, I, u, rt, lw, k);
    } else if (layer === 'over') {
      if (m === 'aurora') {
        ctx.globalCompositeOperation = 'lighter';
        const cols = ['#67e8f9', '#f0abfc', '#fde68a'];
        cols.forEach((col, i) => {
          const o = (i - 1) * u * 0.25;
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = col;
          ctx.lineWidth = lw * 1.1;
          ctx.beginPath();
          ctx.moveTo(I.x + o, I.y);
          ctx.lineTo(d.x, d.y);
          ctx.stroke();
        });
      } else if (m === 'seraph') {
        // cinta de luz dorada y plumas que se desprenden
        ctx.globalCompositeOperation = 'lighter';
        const h = d.hist;
        ctx.strokeStyle = '#fde68a';
        ctx.lineCap = 'round';
        for (let i = 2; i < h.length; i += 2) {
          const f = 1 - i / h.length;
          ctx.globalAlpha = 0.7 * f;
          ctx.lineWidth = lw * (0.6 + f * 3);
          ctx.beginPath();
          ctx.moveTo(h[i - 2], h[i - 1]);
          ctx.lineTo(h[i], h[i + 1]);
          ctx.stroke();
          if (i % 6 === 0) {
            ctx.save();
            ctx.translate(h[i] + Math.sin(i * 3 + rt * 4) * d.r, h[i + 1] + Math.cos(i * 5) * d.r);
            ctx.rotate(i + rt * 3);
            ctx.globalAlpha = 0.6 * f;
            ctx.fillStyle = '#fffbeb';
            ctx.beginPath();
            ctx.ellipse(0, 0, d.r * 0.55, d.r * 0.16, 0, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }
    ctx.restore();

    // La pieza en sí, en su capa
    if (layer !== st.layer) continue;
    const scale = st.layer === 'over' ? 1 - t * 0.85 : 1 - t * 0.55;
    if (m === 'quantum') {
      // estirada en la dirección del movimiento
      const a = Math.atan2(d.y - (d.py ?? d.y), d.x - (d.px ?? d.x));
      sprite(ctx, d, k, scale, a, 1 + t * 2.2, Math.max(0.2, 1 - t * 0.8), 1);
    } else if (m === 'phantom') {
      // parpadeo de fase: se desvanece al pasar bajo el casco
      sprite(ctx, d, k, scale, d.rot + t * 4, 1, 1, (0.6 + 0.4 * Math.sin(rt * 50)) * (1 - t * 0.5));
    } else if (m === 'seraph') {
      sprite(ctx, d, k, scale, d.rot, 1, 1, 1 - t * 0.8);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, '#fde68a', d.x, d.y, d.r * (1 + t * 2.5), t);
      ctx.restore();
    } else if (m === 'recon') {
      // se comprime entre las puntas de la horquilla antes de bajar al núcleo
      const q = t * t;
      sprite(ctx, d, k, 1 - q * 0.85, d.rot + t * 3, 1, 1, t > 0.85 ? (1 - t) / 0.15 : 1);
    } else {
      sprite(ctx, d, k, scale, d.rot + t * (m === 'chrono' ? -6 : 3), 1, 1, 1);
    }
    // capas de color sobre la pieza
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (m === 'phantom') mark(ctx, M, m, c, d, d.r * 1.7, 0, Math.min(1, t * 2.2) * (1 - t * 0.4));
    else if (m === 'warden') mark(ctx, M, m, c, d, d.r * (2.2 - t * 0.9), rt * 1.5, 0.9);
    else if (m === 'titan') mark(ctx, M, m, c, d, d.r * (2.4 - Math.min(1, t * 3) * 0.9), 0, 1);
    else if (m === 'nova') glow(ctx, t > 0.6 ? '#fff7ed' : '#fb923c', d.x, d.y, d.r * 1.3 * scale, 0.35 + t * 0.6);
    else if (m === 'aurora') {
      // se cristaliza: faceta de diamante que la envuelve
      ctx.globalAlpha = 0.85 * t + 0.15;
      ctx.strokeStyle = t > 0.5 ? '#f0abfc' : '#67e8f9';
      ctx.lineWidth = lw * 1.1;
      const r = d.r * 1.3 * scale + d.r * 0.2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - r * 1.3);
      ctx.lineTo(d.x + r, d.y);
      ctx.lineTo(d.x, d.y + r * 1.3);
      ctx.lineTo(d.x - r, d.y);
      ctx.closePath();
      ctx.stroke();
      glow(ctx, '#e0f2fe', d.x, d.y, r, 0.3 * t);
    }
    ctx.restore();
  }
}
