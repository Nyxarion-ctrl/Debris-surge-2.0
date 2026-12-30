// MEJORAS ACTIVAS alrededor de la nave (y la cúpula del planeta)
// Los dibujos, distintos en cada nave, están horneados (art/powerfx.js): aquí solo se giran, laten y
// se despliegan. 1–3 imágenes por mejora y un arco de cuenta atrás en las que duran un tiempo.
import { BALANCE as B } from '../config/balance.js';
import { POWERUPS } from '../config/powerups.js';
import { on } from '../core/events.js';
import { prep } from '../core/prep.js';
import { BOX, PIECES, powerImg } from './art/powerfx.js';
import { burst } from './particles.js';
import { TAU } from './physics.js';

const COL = { field: '#22d3ee', shield: '#34d399', overcharge: '#fde047', slow: '#c084fc', double: '#f59e0b', planet: '#60a5fa' };
const TIMED = Object.keys(POWERUPS).filter((id) => Number.isFinite(POWERUPS[id].dur));
// Radio del escudo a la medida de cada nave (en radios de nave): lo más lejano de su dibujo + 6 %
const SHIELD_U = { recon: 3.4, nova: 3.26, phantom: 3.2, aurora: 3.62, chrono: 3.17, warden: 3.33, volt: 3.2, quantum: 3.73, titan: 4.26, seraph: 4.0 };
const SHIP_U = 0.9;
// la cuenta atrás, partida a la manera de cada nave: [tramos de la vuelta, parte llena]
const GAUGE = { recon: [24, 0.6], nova: [36, 0.35], phantom: [9, 0.82], aurora: [12, 0.9], chrono: [60, 0.45], warden: [18, 0.7], volt: [16, 0.85], quantum: [1, 1], titan: [8, 0.88], seraph: [28, 0.55] };

let G = null;
let ghost = null; // la última que terminó: se abre y se apaga { id, t0 }
const colOf = (id) => (id === 'field' ? G.skin.colors.a : COL[id]);
const Rs = () => B.sat.r * G.SS;
const shieldR = () => Rs() * SHIP_U * (SHIELD_U[G.skin.model] ?? 3.3);
const domeR = () => (G.planetR ?? B.geo.planetR) * 1.22;
// tamaño con que se hornean, siempre el mismo: el campo y la onda cambian de radio a cada instante y
// pedir la imagen a la medida la rehacía en plena partida
const BAKE = { field: () => B.field.r * G.skin.stats.field * 1.8 };
const sizeOf = (id) => (BAKE[id] ?? RAD[id])() * G.S * G.dpr;
const RAD = { shield: shieldR, overcharge: () => Rs() * 3.5, slow: () => Rs() * 3.05, double: () => Rs() * 3.5, planet: domeR };

export function initPowerFx(game) {
  G = game;
  on('modEnd', (src) => {
    const id = typeof src === 'string' && src.startsWith('pu:') ? src.slice(3) : null;
    if (!COL[id] || !G.sat) return;
    ghost = { id, t: 0 };
    if (id !== 'planet') burst(G.sat.x, G.sat.y, colOf(id), 8, 0.12, 0.005, 0.45);
  });
}
// Al entrar la mejora en escena: sus piezas, antes de que se recoja
export function prepPower(id) {
  const px = sizeOf(id);
  const sk = G.skin;
  for (const p of PIECES[id]) prep(`pu${sk.model}${sk.colors.a}${p}${id}${Math.round(px)}`, () => img(id, p), true);
}
const small = { coin: 0.3 }; // la insignia es pequeña: no necesita la imagen grande
const img = (id, piece) => powerImg(G.skin.model, piece, colOf(id), G.skin.colors, sizeOf(id) * (small[piece] ?? 1), id === 'planet' ? 2 : 1);

export function drawPowerFx(ctx, rt, dt) {
  if (!G.mods.length && !ghost) return;
  const s = G.sat;
  const M = ctx.getTransform();
  const lw = 1 / G.S;
  const put = (id, piece, x, y, R, rot, a, k = 1) => {
    if (a <= 0.01) return;
    const h = R * k;
    const c = Math.cos(rot) * h;
    const n = Math.sin(rot) * h;
    ctx.globalAlpha = Math.min(1, a);
    ctx.transform(c, n, -n, c, x, y);
    ctx.drawImage(img(id, piece), -BOX, -BOX, BOX * 2, BOX * 2);
    ctx.setTransform(M);
  };
  ctx.globalCompositeOperation = 'lighter';
  const face = G.skin.motion.steer ? s.rot : 0; // las naves llevan el escudo orientado con la proa
  let ring = 0;
  for (const m of G.mods) {
    const id = m.src.startsWith('pu:') ? m.src.slice(3) : '';
    if (!COL[id]) continue;
    // despliegue con un pequeño rebote · parpadeo en los últimos 2 s
    const q = Math.min(1, m.age / 0.4);
    const d = q < 1 ? 1 - (1 - q) ** 2 * Math.cos(q * 6) : 1;
    const a = q * (m.t < 2 ? 0.5 + 0.5 * Math.abs(Math.sin(rt * 9)) : 1);
    if (id === 'shield' || id === 'planet') {
      const pl = id === 'planet';
      const x = pl ? 0 : s.x;
      const y = pl ? 0 : s.y;
      const R = RAD[id]();
      put(id, 'shell', x, y, R, pl ? rt * 0.06 : G.skin.motion.steer ? face : rt * 0.14, a * (0.86 + 0.14 * Math.sin(rt * 3)), d);
      put(id, 'run', x, y, R, -rt * (pl ? 0.5 : 1.3), a * (m.hits > 1 ? 1 : 0.8), d);
      if (m.hits > 1) put(id, 'run', x, y, R, -rt * (pl ? 0.5 : 1.3) + 0.8, a, d * 1.05); // aún le sobra un golpe
    } else if (id === 'overcharge') {
      put(id, ((rt * 11) | 0) % 2 ? 'over' : 'over1', s.x, s.y, RAD[id](), rt * 1.1, a * (0.8 + 0.2 * Math.sin(rt * 17)), d * (1 + 0.025 * Math.sin(rt * 10)));
    } else if (id === 'slow') {
      put(id, 'slow', s.x, s.y, RAD[id](), -rt * 0.35, a * 0.9, d);
      // el tiempo se frena desde el planeta: su anillo se abre despacio hasta el borde
      const k = (rt * 0.2) % 1;
      const r0 = G.ringIn ?? B.geo.ringIn;
      put(id, 'slow', 0, 0, r0 + (B.geo.escape - r0) * k, rt * 0.1, a * Math.sin(k * Math.PI) * 0.28);
    } else if (id === 'double') {
      const R = RAD[id]();
      put(id, 'glint', s.x, s.y, R, -rt * 0.5, a * (0.7 + 0.3 * Math.sin(rt * 5)), d * (0.95 + 0.08 * Math.sin(rt * 2)));
      const w = rt * 1.1;
      ctx.globalCompositeOperation = 'source-over';
      put(id, 'coin', s.x + Math.cos(w) * R * 0.9, s.y + Math.sin(w) * R * 0.9, R * 0.29, Math.sin(rt * 2) * 0.12, a, d * (1 + 0.05 * Math.sin(rt * 6)));
      ctx.globalCompositeOperation = 'lighter';
    } else if (id === 'field') {
      const w = Math.min(1, (G.fieldWide ?? 0) * 2);
      const R = G.fieldR ?? 0.1;
      put(id, 'wide', s.x, s.y, R, rt * 0.3, a * w * 0.7);
      // motas que caen hacia la toma, en dos tandas
      for (const o of [0, 0.5]) {
        const k = (rt * 0.6 + o) % 1;
        put(id, 'motes', s.x, s.y, R, -k * 0.9 - o * 4, a * w * Math.sin(k * Math.PI), 1 - k * 0.72);
      }
    }
    if (!TIMED.includes(id)) continue;
    // cuenta atrás: un solo trazo
    const R = Rs() * (4.2 + ring++ * 0.42);
    const [n, f] = GAUGE[G.skin.model] ?? GAUGE.recon;
    const seg = (R * TAU) / n;
    ctx.globalAlpha = a * 0.72;
    ctx.strokeStyle = colOf(id);
    ctx.lineWidth = lw * 1.7;
    if (n > 1) ctx.setLineDash([seg * f, seg * (1 - f)]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, R, -Math.PI / 2, -Math.PI / 2 + Math.max(0, m.t / m.dur) * TAU);
    ctx.stroke();
    if (n > 1) ctx.setLineDash([]);
  }
  if (ghost) {
    const k = (ghost.t += dt) / 0.4;
    const pl = ghost.id === 'planet';
    if (k >= 1) ghost = null;
    else if (ghost.id !== 'field') put(ghost.id, PIECES[ghost.id][0], pl ? 0 : s.x, pl ? 0 : s.y, RAD[ghost.id](), pl ? rt * 0.06 : face, (1 - k) ** 2 * (ghost.id === 'double' ? 0.4 : 1), 1 + k * 0.45);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
