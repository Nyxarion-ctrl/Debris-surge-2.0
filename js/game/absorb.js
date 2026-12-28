// ABSORCIÓN PROPIA DE CADA NAVE
// Cada unidad recoge el debris a su manera, por su propia toma y con su propio efecto:
//   recon   Pinza de luz     los dos emisores de la horquilla lo atrapan y lo comprimen
//   phantom Succión furtiva  se lo traga por debajo del casco, en un remolino violeta oscuro
//   volt    Arco magnético   dos arcos desde las puntas de las alas lo sujetan y lo arrastran
//   nova    Horno solar      la pieza se pone al rojo y cae en espiral al núcleo
//   titan   Grúa de proa     dos raíles dorados la llevan recta a la bahía de proa
//   aurora  Cristalización   haces prismáticos la convierten en cristal antes de entrar
//   warden  Colmena          la envuelve una celda hexagonal y entra por la puerta de una cubierta
//   chrono  Retroceso        da una vuelta y cuarto con ecos de sí misma, marcada por un reloj
//   quantum Espaguetización  se estira y gira cada vez más rápido hacia la singularidad
//   seraph  Ascensión        se vuelve luz y deja una estela de plumas al entrar al corazón
// Las que entran por debajo (under) rodean el casco: nunca atraviesan cañones ni alas.
import { BALANCE as B } from '../config/balance.js';
import { TAU } from './physics.js';
import { DV } from '../core/state.js';
import { debrisSprite, SPRITE_PAD, glowDot } from './sprites.js';
import { zigzag } from './ship.js';
import { MODELS } from './art/ships.js';

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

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

// layer: 'under' antes de la nave · 'over' después
export function drawAbsorb(ctx, layer, rt, lw, k) {
  if (!G) return;
  const st = style();
  const c = G.skin.colors;
  const m = G.skin.model;
  const u = unit();
  for (const d of G.debris) {
    if (d.dead || d.state !== 'absorbing' || d.lr == null) continue;
    const t = Math.min(1, d.at);
    const [ix, iy] = intake(d);
    const I = toWorld(ix, iy);
    ctx.save();
    // efectos que van por debajo de la nave aunque la pieza vaya por encima
    if (layer === 'under') {
      if (m === 'recon') {
        // pinza de luz: cada emisor de la horquilla lanza su haz y los dos se cierran sobre la
        // pieza. Un relleno para los dos haces, un trazo para sus núcleos (una sola ruta cada uno)
        ctx.globalCompositeOperation = 'lighter';
        const w = d.r * (1.25 - t * 0.6);
        ctx.beginPath();
        for (const sx of [-1, 1]) {
          const E = toWorld(sx * 0.365 * u, -1.43 * u);
          const L = Math.hypot(d.x - E.x, d.y - E.y) || 1;
          const nx = (-(d.y - E.y) / L) * w;
          const ny = ((d.x - E.x) / L) * w;
          ctx.moveTo(E.x - nx * 0.15, E.y - ny * 0.15);
          ctx.lineTo(d.x + nx, d.y + ny);
          ctx.lineTo(d.x - nx, d.y - ny);
          ctx.lineTo(E.x + nx * 0.15, E.y + ny * 0.15);
          ctx.closePath();
        }
        ctx.globalAlpha = 0.2 + t * 0.15;
        ctx.fillStyle = c.a;
        ctx.fill();
        ctx.beginPath();
        for (const sx of [-1, 1]) {
          const E = toWorld(sx * 0.365 * u, -1.43 * u);
          ctx.moveTo(E.x, E.y);
          ctx.lineTo(d.x, d.y);
        }
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * 0.8;
        ctx.stroke();
        // anillo de captura que gira y se cierra sobre la pieza
        ctx.globalAlpha = 0.9 * (1 - t);
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * (1.8 - t * 0.6), rt * 6, rt * 6 + 4.2);
        ctx.stroke();
        // emisores encendidos y, al final, la compresión entre las puntas
        const E1 = toWorld(-0.365 * u, -1.43 * u);
        const E2 = toWorld(0.365 * u, -1.43 * u);
        glow(ctx, c.a, E1.x, E1.y, u * 0.2, 0.85);
        glow(ctx, c.a, E2.x, E2.y, u * 0.2, 0.85);
        if (t > 0.8) glow(ctx, '#e0f2fe', I.x, I.y, u * (0.18 + (t - 0.8) * 1.2), (t - 0.8) * 4);
      } else if (m === 'phantom') {
        // remolino oscuro: estela de humo violeta y borde del casco que se ilumina
        const h = d.hist;
        for (let i = 2; i < h.length; i += 2) {
          const f = 1 - i / h.length;
          ctx.globalAlpha = 0.5 * f;
          ctx.fillStyle = i % 4 ? '#1e1035' : c.b;
          ctx.beginPath();
          ctx.arc(h[i] + Math.sin(i + rt * 9) * d.r * 0.3, h[i + 1] + Math.cos(i + rt * 7) * d.r * 0.3, d.r * 0.5 * f, 0, TAU);
          ctx.fill();
        }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, c.b, I.x, I.y, u * (0.5 + t * 0.4), 0.35 + t * 0.4);
      } else if (m === 'volt') {
        // dos arcos desde las puntas de las alas
        for (const sx of [-1.55, 1.55]) {
          const p = toWorld(sx * u, 0.55 * u);
          ctx.globalAlpha = 0.9;
          zigzag(ctx, p.x, p.y, d.x, d.y, c.a, lw * 1.4, rt * 30 + sx, 6, 0.25);
          zigzag(ctx, p.x, p.y, d.x, d.y, '#ffffff', lw * 0.6, rt * 40 + sx * 3, 6, 0.15);
        }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, c.a, d.x, d.y, d.r * 2.6, 0.6);
      } else if (m === 'titan') {
        // dos raíles dorados con chevrones que avanzan hacia la bahía
        const L = Math.hypot(d.x - I.x, d.y - I.y) || 1;
        const ux = (d.x - I.x) / L;
        const uy = (d.y - I.y) / L;
        const w = Math.max(d.r * 0.9, u * 0.14);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * 1.2;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        for (const sgn of [-1, 1]) {
          ctx.moveTo(I.x - uy * w * sgn, I.y + ux * w * sgn);
          ctx.lineTo(d.x - uy * w * sgn, d.y + ux * w * sgn);
        }
        ctx.stroke();
        ctx.lineWidth = lw;
        for (let s = (rt * 2.2) % 1; s < 1; s += 0.25) {
          const px = d.x - ux * L * s;
          const py = d.y - uy * L * s;
          ctx.globalAlpha = 0.6 * (1 - s);
          ctx.beginPath();
          ctx.moveTo(px - uy * w * 0.8 + ux * w * 0.5, py + ux * w * 0.8 + uy * w * 0.5);
          ctx.lineTo(px, py);
          ctx.lineTo(px + uy * w * 0.8 + ux * w * 0.5, py - ux * w * 0.8 + uy * w * 0.5);
          ctx.stroke();
        }
        glow(ctx, c.flame, I.x, I.y, u * 0.45, 0.85);
      } else if (m === 'warden') {
        // celda hexagonal girando alrededor de la pieza + amarre a la cubierta
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * 1.1;
        ctx.globalAlpha = 0.85;
        const r = d.r * (1.9 - t * 0.7);
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = rt * 2 + (i / 6) * TAU;
          ctx.lineTo(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r);
        }
        ctx.stroke();
        ctx.globalAlpha = 0.45;
        ctx.setLineDash([lw * 2, lw * 2]);
        ctx.beginPath();
        ctx.moveTo(I.x, I.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, c.b, I.x, I.y, u * 0.4, 0.8);
      }
    } else {
      if (m === 'nova') {
        ctx.globalCompositeOperation = 'lighter';
        const h = d.hist;
        for (let i = 2; i < h.length; i += 2) glow(ctx, i < 6 ? '#fde68a' : '#fb923c', h[i], h[i + 1], d.r * (1.4 - i / h.length), 0.5 * (1 - i / h.length));
        glow(ctx, '#fb923c', d.x, d.y, d.r * (2 + t * 2), 0.4 + t * 0.5);
      } else if (m === 'aurora') {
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
      } else if (m === 'chrono') {
        // ecos del pasado y esfera de reloj con su aguja
        const h = d.hist;
        for (let i = 4; i < h.length; i += 4) {
          const f = 1 - i / h.length;
          ctx.globalAlpha = 0.3 * f;
          ctx.drawImage(debrisSprite(d.type, d.variant, d.r * DV * k), h[i] - d.r * SPRITE_PAD * (1 - t * 0.6), h[i + 1] - d.r * SPRITE_PAD * (1 - t * 0.6), 2 * d.r * SPRITE_PAD * (1 - t * 0.6), 2 * d.r * SPRITE_PAD * (1 - t * 0.6));
        }
        ctx.globalAlpha = 0.8 * (1 - t);
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw;
        const r = d.r * 2;
        ctx.beginPath();
        ctx.arc(d.x, d.y, r, 0, TAU);
        ctx.stroke();
        ctx.beginPath(); // las 12 marcas en un solo trazo
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          ctx.moveTo(d.x + Math.cos(a) * r * 0.82, d.y + Math.sin(a) * r * 0.82);
          ctx.lineTo(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r);
        }
        ctx.stroke();
        const ha = -Math.PI / 2 - t * TAU * 1.5;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + Math.cos(ha) * r * 0.8, d.y + Math.sin(ha) * r * 0.8);
        ctx.stroke();
      } else if (m === 'quantum') {
        // anillo de lente gravitatoria en la singularidad
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * (1 - t) + 0.2;
        ctx.strokeStyle = c.b;
        ctx.lineWidth = lw * 1.4;
        ctx.beginPath();
        ctx.arc(I.x, I.y, u * (0.55 + t * 0.2), 0, TAU);
        ctx.stroke();
        const h = d.hist;
        ctx.strokeStyle = c.a;
        const st2 = TOUCH ? 6 : 2; // celular: tramos de 3 puntos (misma línea, menos trazos)
        for (let i = 2; i < h.length; i += st2) {
          ctx.globalAlpha = 0.5 * (1 - i / h.length);
          ctx.lineWidth = lw * (2.4 - (i / h.length) * 2);
          ctx.beginPath();
          ctx.moveTo(h[i - 2], h[i - 1]);
          for (let j = i; j < Math.min(h.length, i + st2); j += 2) ctx.lineTo(h[j], h[j + 1]);
          ctx.stroke();
        }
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
    if (m === 'nova') glow(ctx, t > 0.6 ? '#fff7ed' : '#fb923c', d.x, d.y, d.r * 1.3 * scale, 0.35 + t * 0.6);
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
