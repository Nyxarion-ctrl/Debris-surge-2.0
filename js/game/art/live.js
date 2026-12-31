// VIDA DE CADA PIEZA · tiras horneadas
//
// Lo que se mueve dentro de una pieza (líquido, enjambre, plasma, gas que escapa) se pinta UNA vez
// como un ciclo de dibujos y en partida es UNA sola copia por pieza y fotograma, igual en PC y en
// celular, tenga dentro lo que tenga. Cada dibujo se hornea al preparar la pieza (o al primer uso).
//   LIFE[id] = { box: [x0, y0, x1, y1] lo que ocupa (en radios de la pieza), T: segundos, draw(g, u) }
//   u va de 0 a 1 y vuelve: todo lo que se mueva debe usar vueltas enteras de u
import { baked, onRebake } from '../../core/baked.js';
import { prep } from '../../core/prep.js';
import { order } from '../studio.js';
import { TOX_LIFE } from './toxic.js';
import { CORE_LIFE } from './cores.js';
import { METEOR_LIFE } from './meteor.js';
import { HULK_LIFE } from './heavy.js';
import { SAT_LIFE } from './satellite.js';
import { MIL_LIFE } from './military.js';
import { RARE_LIFE } from './relics.js';
import { POWER_LIFE } from './powerups.js';

const TAU = Math.PI * 2;
export const LIFE = { ...TOX_LIFE, ...CORE_LIFE, ...METEOR_LIFE, ...HULK_LIFE, ...SAT_LIFE, ...MIL_LIFE, ...RARE_LIFE, ...POWER_LIFE };
const PPU = 34; // px por radio de pieza
const COLS = 6;
const N = 30; // dibujos por ciclo
const strips = baked(new Map());
const S0 = { studio: false }; // hubo encargos al estudio (celular)

function strip(id) {
  let S = strips.get(id);
  const now = performance.now();
  if (S) {
    S.at = now;
    return S;
  }
  // con muchas a la vez se sueltan las que ya nadie usa (nunca una que esté en pantalla)
  if (strips.size >= (S0.studio ? 24 : 12)) for (const [k, o] of strips) if (now - o.at > 4000) strips.delete(k);
  const L = LIFE[id];
  const w = Math.ceil((L.box[2] - L.box[0]) * PPU);
  const h = Math.ceil((L.box[3] - L.box[1]) * PPU);
  // celular: la pinta el estudio, fila a fila; mientras llega, la pieza se ve quieta
  const T = { cv: [], w, h, at: now, done: new Uint8Array(N).fill(1), left: 0, wait: N / COLS, on: 0 };
  if (order({ kind: 'life', key: id, n: N / COLS }, (r, bmp) => {
    T.cv[r] = bmp;
    if (!--T.wait) T.on = performance.now();
  }, () => { if (T.wait && strips.get(id) === T) strips.delete(id); })) {
    S0.studio = true;
    strips.set(id, T);
    return T;
  }
  // una lámina por fila: hornear un dibujo no obliga a mandar otra vez a la gráfica los otros 29
  const cv = Array.from({ length: N / COLS }, () => Object.assign(document.createElement('canvas'), { width: w * COLS, height: h }));
  S = { cv, w, h, at: now, done: new Uint8Array(N), left: N };
  strips.set(id, S);
  return S;
}
function bake(S, id, f) {
  S.done[f] = 1;
  S.left--;
  const { box: [x0, y0], draw } = LIFE[id];
  const g = S.cv[(f / COLS) | 0].getContext('2d');
  g.save();
  g.setTransform(PPU, 0, 0, PPU, (f % COLS) * S.w - x0 * PPU, -y0 * PPU);
  g.beginPath();
  g.rect(x0, y0, S.w / PPU, S.h / PPU);
  g.clip();
  g.lineCap = g.lineJoin = 'round';
  draw(g, f / N);
  g.restore();
}
// El estudio: una fila entera
export function paintRow(id, r) {
  const { box } = LIFE[id];
  const w = Math.ceil((box[2] - box[0]) * PPU);
  const h = Math.ceil((box[3] - box[1]) * PPU);
  const cv = Object.assign(document.createElement('canvas'), { width: w * COLS, height: h });
  const S = { cv: { [r]: cv }, w, h, done: [], left: N };
  for (let f = r * COLS; f < (r + 1) * COLS; f++) bake(S, id, f);
  return cv;
}
export function prepLive(id) {
  if (strip(id).wait !== undefined) return; // encargada
  for (let n = 0; n < N; n += 3) prep(`v${id}:${n}`, () => {
    if (n && !strips.has(id)) return;
    const S = strip(id);
    for (let f = n; f < n + 3; f++) if (!S.done[f]) bake(S, id, f);
  }, true);
}
// en coordenadas de la pieza (1 = su radio)
// at: [x, y] dónde va su centro · turn: giro propio (la misma vida en sitios distintos)
export function drawLive(ctx, id, t, seed, alpha, at, turn = 0) {
  const L = LIFE[id];
  const S = strip(id);
  const f = Math.floor((((t / L.T + seed * 7.3) % 1) + 1) * N) % N;
  // WebGL (PC): la tira se copia al atlas UNA vez, así que solo se dibuja ya completa. Copiarla a
  // medias dejaba para siempre dibujos vacíos y la vida de la pieza se veía a saltos
  if (S.left && ctx.quad) return bake(S, id, S.done.indexOf(0));
  if (S.wait) return; // aún la están pintando
  if (S.on) alpha *= Math.min(1, (S.at - S.on) / 250); // aparece sin salto
  if (!S.done[f]) bake(S, id, f);
  ctx.globalAlpha = alpha;
  if (at) ctx.translate(at[0], at[1]);
  if (turn) ctx.rotate(turn);
  ctx.drawImage(S.cv[(f / COLS) | 0], (f % COLS) * S.w, 0, S.w, S.h, L.box[0], L.box[1], S.w / PPU, S.h / PPU);
  if (turn) ctx.rotate(-turn);
  if (at) ctx.translate(-at[0], -at[1]);
}

// Para el manual y las demostraciones: lo vivo de una pieza de radio r, si lo tiene
export function alive(g, type, variant, r, t, a = 1) {
  const id = (type.animV?.[variant] ?? type.anim)?.live;
  if (!id) return;
  g.save();
  g.scale(r, r);
  if (strip(id).wait) { // en las pantallas no se espera: se pinta directo
    const L = LIFE[id];
    g.beginPath();
    g.rect(L.box[0], L.box[1], L.box[2] - L.box[0], L.box[3] - L.box[1]);
    g.clip();
    g.globalAlpha = a;
    g.lineCap = g.lineJoin = 'round';
    L.draw(g, (((t / L.T) % 1) + 1) % 1);
  } else drawLive(g, id, t, 0, a);
  g.restore();
}

// ─── Núcleo en cuenta crítica ─── arcos de energía: 12 dibujos al azar, uno por fotograma
const ARC_N = 12;
const ARC_Z = 110;
let arcs = null;
onRebake(() => { arcs = null; });
export function critArcs(ctx, x, y, r, frame, a) {
  if (!arcs) {
    arcs = Object.assign(document.createElement('canvas'), { width: ARC_Z * ARC_N, height: ARC_Z });
    const g = arcs.getContext('2d');
    g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < ARC_N; i++) {
      g.save();
      g.setTransform(ARC_Z / 2, 0, 0, ARC_Z / 2, (i + 0.5) * ARC_Z, ARC_Z / 2);
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        let q = Math.random() * TAU;
        g.moveTo(Math.cos(q) * 0.26, Math.sin(q) * 0.26);
        for (let s = 1; s <= 5; s++) {
          q += (Math.random() - 0.5) * 0.8;
          const e = 0.26 + s * 0.135;
          g.lineTo(Math.cos(q) * e, Math.sin(q) * e);
        }
      }
      for (const [w, c] of [[0.12, 'rgba(244,63,94,.28)'], [0.045, '#fda4af'], [0.018, '#ffffff']]) {
        g.lineWidth = w;
        g.strokeStyle = c;
        g.stroke();
      }
      g.restore();
    }
  }
  ctx.globalAlpha = a;
  ctx.drawImage(arcs, (((frame % ARC_N) + ARC_N) % ARC_N) * ARC_Z, 0, ARC_Z, ARC_Z, x - r, y - r, r * 2, r * 2);
}
