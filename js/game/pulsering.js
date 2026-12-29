// INDICADOR DE CARGA DEL PULSO, PROPIO DE CADA NAVE
//
// Antes era el mismo arco para las diez y estaba SIEMPRE encendido, aunque tuvieras el
// pulso lleno y no hiciera falta decirte nada. Ahora:
//   · Solo aparece cuando importa: mientras recarga. Al completarse se apaga solo, así que
//     en el estado normal no hay nada alrededor de la nave y el campo de absorción —que es
//     lo que de verdad hay que leer— se queda con todo el espacio.
//   · Si no te alcanza para disparar se ve gris y más marcado: es justo cuando necesitas
//     saberlo. En cuanto llegas al mínimo pasa al color de la nave.
//   · Cada unidad lo muestra a su manera, igual que su campo y su absorción.
//
// Coste: 2 órdenes de dibujo (pista + carga), las mismas que el arco de antes.
import { BALANCE as B } from '../config/balance.js';
import { mod } from './modifiers.js';
import { TAU } from './physics.js';
import { rgba } from './color.js';
import { pulseColor } from './pulsewave.js';

const TOP = -Math.PI / 2; // la carga arranca arriba y gira como un reloj
const smooth = (t) => t * t * (3 - 2 * t);
const cl01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Punto del anillo
const px = (cx, r, a) => cx + Math.cos(a) * r;
const py = (cy, r, a) => cy + Math.sin(a) * r;

export function drawPulseRing(ctx, G, rt, cx, cy, r, lw) {
  const s = G.sat;
  const e = Math.min(1, s.energy);
  // Se desvanece en el último 10 % de la carga: termina de llenarse y se va solo
  const fade = 1 - smooth(cl01((e - 0.9) / 0.1));
  if (fade <= 0.012) return;

  const ready = s.energy >= B.pulse.cost * mod(G, 'cost');
  const col = ready ? pulseColor(G.skin) : '#64748b';
  // Cuando no te alcanza para disparar se marca más: es cuando hace falta mirarlo
  const aMain = fade * (ready ? 0.85 : 1);
  const end = TOP + e * TAU;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (CELLS[G.skin.id]) {
    ctx.fillStyle = rgba(col, aMain);
    cells(ctx, CELLS[G.skin.id], cx, cy, r, e, lw, col, aMain, G.skin.id === 'quantum' ? rt * 0.3 : 0);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    return;
  }
  // Pista de fondo, común: sitúa el recorrido sin robar atención
  ctx.lineWidth = lw * 2.2;
  ctx.strokeStyle = rgba('#94a3b8', fade * 0.15);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = rgba(col, aMain);
  ctx.fillStyle = rgba(col, aMain);
  style(ctx, G.skin.id, cx, cy, r, e, end, rt, lw, col, aMain, fade);
  ctx.lineCap = 'butt';
}

// CELDAS: la carga se llena pieza a pieza, con la pieza de cada casco. [cuántas, contorno] en
// (hacia fuera, a lo largo) y en radios del anillo. Un trazo para las vacías y un relleno para
// las cargadas; la que se está cargando crece.
const CELLS = {
  recon: [24, [-0.055, -0.06, 0.055, -0.02, 0.055, 0.07, -0.055, 0.03]], // muescas del resonador
  chrono: [12, [-0.1, 0, 0, -0.065, 0.1, 0, 0, 0.065]], // los doce cristales
  titan: [18, [-0.06, -0.14, 0.04, -0.14, 0.07, -0.1, 0.07, 0.1, 0.04, 0.14, -0.06, 0.14]], // planchas (las 18 celdas)
  phantom: [30, [-0.022, -0.085, 0.022, -0.065, 0.022, 0.085, -0.022, 0.065]], // rendijas
  volt: [12, [-0.11, -0.02, 0.03, -0.12, 0.01, -0.02, 0.12, -0.05, -0.03, 0.12, 0.0, 0.03]], // rayos tallados
  warden: [12, Array.from({ length: 12 }, (_, i) => (i % 2 ? Math.sin : Math.cos)((i >> 1) * (TAU / 6)) * 0.15)], // celdas
  nova: [16, [-0.08, 0, -0.02, -0.08, 0.13, 0, -0.02, 0.08]], // pétalos
  quantum: [16, [-0.045, -0.16, 0.045, -0.175, 0.045, 0.175, -0.045, 0.16]], // segmentos de contención
};
function cell(ctx, P, cx, cy, r, a, k) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (let i = 0; i < P.length; i += 2) {
    const u = r * (1 + P[i] * k);
    const v = r * P[i + 1] * k;
    if (i) ctx.lineTo(cx + c * u - s * v, cy + s * u + c * v);
    else ctx.moveTo(cx + c * u - s * v, cy + s * u + c * v);
  }
  ctx.closePath();
}
function cells(ctx, [n, P], cx, cy, r, e, lw, col, a, rot) {
  const lit = e * n;
  ctx.beginPath();
  for (let i = Math.floor(lit); i < n; i++) cell(ctx, P, cx, cy, r, TOP + rot + ((i + 0.5) / n) * TAU, 1);
  ctx.lineWidth = lw;
  ctx.strokeStyle = rgba(col, a * 0.3);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < lit; i++) cell(ctx, P, cx, cy, r, TOP + rot + ((i + 0.5) / n) * TAU, Math.min(1, lit - i));
  ctx.fill();
}

function style(ctx, id, cx, cy, r, e, end, rt, lw, col, a, fade) {

  // ── AURORA · cristal: el arco crece a facetas rectas, no curvo ──
  if (id === 'aurora') {
    const F = 14;
    const n = Math.max(1, Math.round(e * F));
    ctx.lineWidth = lw * 2.8;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const ang = TOP + (i / F) * TAU;
      const rr = r * (i % 2 ? 0.93 : 1.04); // dientes de prisma
      const x = px(cx, rr, ang);
      const y = py(cy, rr, ang);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    return;
  }
  // ── SERAPH · halo: dos arcos suaves y plumas cortas en la punta ──
  if (id === 'seraph') {
    ctx.lineWidth = lw * 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.04, TOP, end);
    ctx.stroke();
    ctx.lineWidth = lw * 2.6;
    ctx.strokeStyle = rgba(col, a * 0.55);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.94, TOP, end);
    for (let i = 0; i < 3; i++) {
      const ang = end - i * 0.12;
      const sw = 0.1 + 0.04 * Math.sin(rt * 2 + i);
      ctx.moveTo(px(cx, r * 0.94, ang), py(cy, r * 0.94, ang));
      ctx.lineTo(px(cx, r * (1.14 - i * 0.03), ang + sw), py(cy, r * (1.14 - i * 0.03), ang + sw));
    }
    ctx.stroke();
    return;
  }
  // Por defecto (y cualquier unidad nueva): arco limpio
  ctx.lineWidth = lw * 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, TOP, end);
  ctx.stroke();
  void fade;
}
