// Estado compartido y utilidades de la carga orbital (las usan cargo.js y los módulos
// propios de cada unidad: titan.js, warden.js).
import { BALANCE as B } from '../../config/balance.js';
import { launch } from '../orbital.js';
import { TAU } from '../physics.js';
import { debrisSprite, SPRITE_PAD, glowDot } from '../sprites.js';
import { MODELS } from '../art/ships.js';
import { matOf } from '../entities.js';
import { explode } from '../missile.js';
import { proxOf, proxPath, strike } from '../tangle.js';

export const K = { G: null };
export const C = { charge: null, recoil: 0, items: [], heat: 0, missiles: 0, drones: [], shots: [], bolts: [], fx: [], queue: [], tur: 0, made: 0, boost: 0, spin: 0, form: 0, hexK: 0, wave: 0, claimed: new Set() };

// ALCANCE de lo que cada nave lanza sola, desde la nave (el anillo acaba a 0,32 y el borde de la
// pantalla está a 0,5): nada caza fuera de la zona que la nave defiende. Sube con la categoría; la
// Seraph, mítica, es la que más lejos llega.
//   guard  hasta dónde vigilan los drones · guns torretas · shot hasta dónde buscan y vuelan los
//   proyectiles (al llegar se deshacen) · hop salto de un blanco al siguiente
export const REACH = {
  aurora: { shot: 0.27, hop: 0.13 },
  warden: { guard: 0.25 },
  titan: { shot: 0.28, hop: 0.14, guns: 0.24 },
  seraph: { shot: 0.38, hop: 0.18 },
};
export const alive = (d) => d && d.type && !d.dead && d.state !== 'absorbing';
export const shipU = () => B.sat.r * K.G.SS * 0.9 * (MODELS[K.G.skin.model]?.scale ?? 1);
export function shipPoint(px, py) {
  const u = shipU();
  const r = K.G.sat.rot ?? 0;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: K.G.sat.x + (px * c - py * s) * u, y: K.G.sat.y + (px * s + py * c) * u };
}

export function nearest(x, y, range, skip, any, hazardOnly = false) {
  let best = null;
  let bd = range;
  for (const d of K.G.debris) {
    if (!alive(d) || (skip && skip.has(d))) continue;
    if (hazardOnly && !d.type.hazard && !d.type.heavy && !d.type.fuse) continue;
    if (!any && d.type.absorb) continue;
    const k = Math.hypot(d.x - x, d.y - y);
    if (k < bd) {
      bd = k;
      best = d;
    }
  }
  // La Maraña es un blanco más: el preferente para lo que busca peligros. No cuenta como
  // «ya elegida»: varias armas pueden ir a por ella a la vez
  const m = proxOf(K.G);
  if (m) {
    const k = Math.hypot(m.x - x, m.y - y) - m.r;
    if (k < range && (hazardOnly || !best || k < bd)) return m;
  }
  return best;
}

// Empuja una pieza (en la dirección dada + hacia fuera del planeta) y la cuenta como lanzada
export function push(d, dx, dy, f, chain) {
  if (d.prox) {
    const L = Math.hypot(dx, dy) || 1;
    return strike(K.G, d.x - (dx / L) * d.r, d.y - (dy / L) * d.r, 1, chain);
  }
  const L = Math.hypot(dx, dy) || 1;
  const k = (f * (K.G.touch ? 1.3 : 1)) / (d.mass || 1);
  const v0 = Math.hypot(d.vx, d.vy);
  d.vx += (dx / L) * k;
  d.vy += (dy / L) * k;
  const r = Math.hypot(d.x, d.y) || 1;
  d.vx += (d.x / r) * k * 0.35;
  d.vy += (d.y / r) * k * 0.35;
  tame(d, v0);
  launch(d, chain, 'cargo');
}
// Un golpe tras otro no acumula velocidad sin fin: nada sale a más de TOP de lo que le lanza la carga
// (si el pulso ya la llevaba más rápido, sigue igual), y cuanto más pesa, menos
// celular: algo más de margen, porque se apunta con el dedo y hay menos sitio para esquivar
const TOP = () => (K.G.touch ? 0.64 : 0.5);
export function tame(d, v0) {
  const v = Math.hypot(d.vx, d.vy);
  const top = Math.max(TOP() * Math.min(1.12, Math.max(0.6, (d.mass || 1) ** -0.35)), v0);
  if (v <= top) return;
  d.vx *= top / v;
  d.vy *= top / v;
}

export function shoot(o) {
  C.shots.push({ trail: [], hit: new Set(), life: 1.4, delay: 0, pierce: 0, bounce: 0, turn: 0, acc: 0, ...o, vx: Math.cos(o.a) * o.sp, vy: Math.sin(o.a) * o.sp, rot: Math.random() * TAU, seed: Math.random(), ox: o.x, oy: o.y });
}

export function blast(x, y, R, chain, hit = null) {
  for (const d of K.G.debris) {
    if (!alive(d)) continue;
    const L = Math.hypot(d.x - x, d.y - y);
    if (L > R + d.r) continue;
    push(d, d.x - x, d.y - y, 0.36 * (1 - L / (R + d.r)) + 0.16, chain);
  }
  C.fx.push({ k: 'boom', x, y, R, t: 0 });
  explode(x, y, R * 0.3, hit ? matOf(hit) : 'metal', hit ? hit.type.r / 0.027 : 0.8, K.G.skin.colors.flame);
}

// Rayo en cadena desde la nave: salta hasta 3 piezas (hit: las que ya recibieron uno)
export function zap(hit, chain, col) {
  let from = { x: K.G.sat.x, y: K.G.sat.y };
  const pts = [from];
  for (let j = 0; j < 3; j++) {
    const d = nearest(from.x, from.y, j ? 0.24 : 0.45, hit, true);
    if (!d) break;
    if (d.prox) { // contra la masa, el rayo salta por dentro, de trozo en trozo
      pts.push(...proxPath(K.G, 3));
      strike(K.G, pts[1].x, pts[1].y, 1, chain);
      break;
    }
    hit.add(d);
    push(d, d.x - from.x, d.y - from.y, 0.4, chain);
    pts.push({ x: d.x, y: d.y });
    from = d;
  }
  if (pts.length > 1) C.bolts.push({ pts, t: 0, col, seed: Math.random() * 99 });
}

export function piece(ctx, it, x, y, size, rot, k) {
  const img = debrisSprite(it.type, it.variant, size * k);
  const hs = SPRITE_PAD * size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(img, -hs, -hs, hs * 2, hs * 2);
  ctx.restore();
}
export function glow(ctx, col, x, y, r, a) {
  ctx.globalAlpha = a;
  ctx.drawImage(glowDot(col), x - r, y - r, r * 2, r * 2);
}
