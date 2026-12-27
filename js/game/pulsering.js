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

function style(ctx, id, cx, cy, r, e, end, rt, lw, col, a, fade) {
  // ── RECON · escala de radar: el arco con marcas de medida y un testigo en la punta ──
  if (id === 'recon') {
    ctx.lineWidth = lw * 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, TOP, end);
    for (let i = 0; i <= 8; i++) {
      const ang = TOP + (i / 8) * TAU;
      const k = i / 8 <= e ? 1.16 : 1.08;
      ctx.moveTo(px(cx, r * 1.0, ang), py(cy, r * 1.0, ang));
      ctx.lineTo(px(cx, r * k, ang), py(cy, r * k, ang));
    }
    ctx.stroke();
    return;
  }
  // ── NOVA · horno: banda gruesa con una segunda llama por dentro, palpitando ──
  if (id === 'nova') {
    const puls = 0.88 + 0.12 * Math.sin(rt * 7);
    ctx.lineWidth = lw * 3.6 * puls;
    ctx.beginPath();
    ctx.arc(cx, cy, r, TOP, end);
    ctx.stroke();
    ctx.lineWidth = lw * 1.3;
    ctx.strokeStyle = rgba('#fff7ed', a * 0.5);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, TOP, end);
    ctx.stroke();
    return;
  }
  // ── PHANTOM · mira de francotirador: línea finísima y una cruz en la punta ──
  if (id === 'phantom') {
    ctx.lineWidth = lw * 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, TOP, end);
    ctx.moveTo(px(cx, r * 0.82, end), py(cy, r * 0.82, end));
    ctx.lineTo(px(cx, r * 1.18, end), py(cy, r * 1.18, end));
    const t = end + 0.1;
    ctx.moveTo(px(cx, r, end - 0.1), py(cy, r, end - 0.1));
    ctx.lineTo(px(cx, r, t), py(cy, r, t));
    ctx.stroke();
    return;
  }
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
  // ── CHRONO · esfera de reloj: doce marcas horarias y la manecilla en la punta ──
  if (id === 'chrono') {
    ctx.lineWidth = lw * 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, TOP, end);
    for (let i = 0; i < 12; i++) {
      const ang = TOP + (i / 12) * TAU;
      const k = i % 3 === 0 ? 1.15 : 1.08;
      ctx.moveTo(px(cx, r * 0.98, ang), py(cy, r * 0.98, ang));
      ctx.lineTo(px(cx, r * k, ang), py(cy, r * k, ang));
    }
    ctx.moveTo(cx, cy);
    ctx.lineTo(px(cx, r * 0.72, end), py(cy, r * 0.72, end));
    ctx.stroke();
    return;
  }
  // ── WARDEN · panal: la carga se llena celda a celda ──
  if (id === 'warden') {
    const C = 10;
    const n = Math.floor(e * C + 0.001);
    const part = e * C - n;
    ctx.lineWidth = lw * 1.8;
    ctx.beginPath();
    for (let i = 0; i < C; i++) {
      const on = i < n;
      if (!on && !(i === n && part > 0.15)) continue;
      const ang = TOP + ((i + 0.5) / C) * TAU;
      const hx = px(cx, r, ang);
      const hy = py(cy, r, ang);
      const hr = r * 0.17 * (on ? 1 : 0.55 + part * 0.45);
      for (let k = 0; k <= 6; k++) {
        const h = ang + (k / 6) * TAU;
        const x = hx + Math.cos(h) * hr;
        const y = hy + Math.sin(h) * hr;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
    return;
  }
  // ── VOLT · descarga: el arco va dentado y chisporrotea en la punta ──
  if (id === 'volt') {
    const N = Math.max(2, Math.round(e * 26));
    ctx.lineWidth = lw * 2.2;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const ang = TOP + u * e * TAU;
      const j = (i % 2 ? 0.065 : -0.065) * (0.55 + 0.45 * Math.sin(rt * 26 + i));
      const x = px(cx, r * (1 + j), ang);
      const y = py(cy, r * (1 + j), ang);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    return;
  }
  // ── QUANTUM · disco de acreción: la carga cae en espiral hacia dentro ──
  if (id === 'quantum') {
    const N = Math.max(2, Math.round(e * 40));
    ctx.lineWidth = lw * 2;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const ang = TOP + u * e * TAU + rt * 0.6;
      const rr = r * (1.1 - u * e * 0.26);
      const x = px(cx, rr, ang);
      const y = py(cy, rr, ang);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    return;
  }
  // ── TITAN · cinta de munición: bloques macizos que se van cargando ──
  if (id === 'titan') {
    const C = 12;
    const n = e * C;
    ctx.lineWidth = lw * 4.2;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    for (let i = 0; i < C; i++) {
      if (i >= n) break;
      const f = Math.min(1, n - i);
      const a0 = TOP + (i / C) * TAU + 0.035;
      const a1 = a0 + ((TAU / C) - 0.07) * f;
      ctx.moveTo(px(cx, r, a0), py(cy, r, a0));
      ctx.arc(cx, cy, r, a0, a1);
    }
    ctx.stroke();
    ctx.lineCap = 'round';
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
