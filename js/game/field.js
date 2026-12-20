// CAMPO DE ABSORCIÓN CON LA FORMA DE LA TOMA DE CADA NAVE
//
// Antes el campo era el mismo círculo para las diez unidades y la identidad de cada una
// vivía solo en la animación de los últimos 0,3 s (absorb.js). Ahora la zona por la que
// recoge tiene la forma de su toma real, así que orientar la nave importa y cada unidad se
// JUEGA distinto, no solo se ve distinta.
//
// La división sale del propio juego: solo las unidades con propulsores (motion.steer)
// giran la proa. Un campo direccional en un satélite o una entidad que nunca rota sería
// injugable —tendrías una zona muerta fija— así que:
//   · NAVES QUE GIRAN  → campo direccional: apuntas la toma.
//   · SATÉLITES Y ENTIDADES → campo parejo alrededor, con carácter propio en el dibujo
//     y, en el Quantum, latiendo (su alcance respira).
//
// MISMO RENDIMIENTO DE RECOGIDA. Cada forma se normaliza para que el ÁREA del campo sea
// la misma que la del círculo de antes (media de m² = 1). Un cono llega mucho más lejos
// al frente justo porque renuncia a los lados: no recoge ni más ni menos en total, recoge
// en otro sitio. Así el cambio es de carácter, no de potencia, y el balance se mantiene.
import { TAU } from './physics.js';
import { rgba } from './color.js';
import { BALANCE as B } from '../config/balance.js';
import { glowDot } from './sprites.js';

// lobes: [ángulo° desde la proa, alcance, cierre] — cuanto mayor el cierre, más estrecho
// base: alcance mínimo en cualquier dirección (nunca hay un punto ciego total)
// petals / breathe: modulaciones propias de las unidades que no giran
// motif: cómo se dibuja (cada una con su animación)
export const FIELD = {
  // ── Naves con propulsores: la toma apunta a donde mira la proa ──────────────
  // Plato de antena en la proa: cono largo, el mayor alcance del juego al frente
  recon: { lobes: [[0, 1.95, 2.2]], base: 0.44, motif: 'scan' },
  // Dos raíles dorados a la bahía de proa: cono aún más cerrado y largo
  titan: { lobes: [[0, 2.1, 3]], base: 0.4, motif: 'rails' },
  // Se lo traga por debajo del casco, por una toma algo por detrás del centro
  // (absorb.js · pts [0, +0,15]): falda pareja en todas direcciones, con un punto más de
  // alcance hacia atrás. Lo corto viene de su stats.field 0,9, no de la forma.
  phantom: { lobes: [[180, 1.14, 1.1]], base: 0.92, motif: 'veil' },
  // Dos arcos desde las PUNTAS DE ALA, que en el Volt van en flecha hacia atrás: las luces
  // de punta están en [±1,68, +0,69], o sea a 112° de la proa. El campo recoge por los
  // costados y algo por detrás, no por delante. Es la única que caza hacia atrás.
  volt: { lobes: [[-112, 1.62, 2.4], [112, 1.62, 2.4]], base: 0.5, motif: 'arcs' },
  // Dos puertas de cubierta, a 51° de la proa (absorb.js · pts ±1,32/−1,08)
  warden: { lobes: [[-51, 1.62, 2.6], [51, 1.62, 2.6]], base: 0.48, motif: 'hive' },

  // ── Satélites y entidades: no giran, el campo es parejo ─────────────────────
  // Horno solar en el núcleo: anillo ancho y regular
  nova: { lobes: [], base: 1, motif: 'forge' },
  // Cristalización: seis caras prismáticas, apenas marcadas (sigue siendo parejo)
  aurora: { lobes: [], base: 1, petals: [6, 0.1], motif: 'prism' },
  // Retroceso temporal: parejo, con la manecilla barriendo el borde
  chrono: { lobes: [], base: 1, motif: 'clock' },
  // Singularidad: el horizonte RESPIRA. Alcanza más y menos cada 2,4 s, así que hay
  // momento bueno y momento malo para meterse: es la única con ritmo propio.
  quantum: { lobes: [], base: 1, breathe: [0.42, 0.34], motif: 'void' },
  // Ascensión: halo suave y parejo
  seraph: { lobes: [], base: 1, motif: 'halo' },
};

const RAD = Math.PI / 180;
// Recon: el barrido nace en el campo de la horquilla colectora (absorb.js · recon [0, −1,46]),
// no en el centro del casco
const reconTip = (G) => B.sat.r * G.ES * 0.9 * 1.46;

// Forma cruda antes de normalizar
function raw(f, a, t) {
  let m = f.base;
  if (f.lobes) {
    for (const [deg, reach, pow] of f.lobes) {
      const c = (1 + Math.cos(a - deg * RAD)) / 2;
      const v = f.base + (reach - f.base) * c ** pow;
      if (v > m) m = v;
    }
  }
  if (f.petals) m *= 1 + f.petals[1] * Math.cos(f.petals[0] * a);
  if (f.breathe) m *= 1 + f.breathe[1] * Math.sin(t * TAU * f.breathe[0]);
  return m;
}

// Normalización: media de m² = 1 → misma área que el círculo original.
// El latido del Quantum se normaliza sobre su ciclo completo, no sobre un instante.
const N = 192;
for (const f of Object.values(FIELD)) {
  let s = 0;
  let n = 0;
  const steps = f.breathe ? 16 : 1;
  for (let j = 0; j < steps; j++) {
    const t = f.breathe ? (j / steps) / f.breathe[0] : 0;
    for (let i = 0; i < N; i++) {
      const v = raw(f, (i / N) * TAU, t);
      s += v * v;
      n++;
    }
  }
  f.k = 1 / Math.sqrt(s / n);
  // media de m (ya normalizado): hace falta para reabrir la forma sin cambiar el área
  let sm = 0;
  let nm = 0;
  for (let j = 0; j < steps; j++) {
    const t = f.breathe ? (j / steps) / f.breathe[0] : 0;
    for (let i = 0; i < N; i++) {
      sm += raw(f, (i / N) * TAU, t) * f.k;
      nm++;
    }
  }
  f.mean = sm / nm;
  // alcance máximo (para marcas y avisos de peligro)
  let mx = 0;
  for (let j = 0; j < steps; j++) {
    const t = f.breathe ? (j / steps) / f.breathe[0] : 0;
    for (let i = 0; i < N; i++) mx = Math.max(mx, raw(f, (i / N) * TAU, t) * f.k);
  }
  f.max = mx;
}

// CAMPO AMPLIO (power-up): `w` de 0 a 1 ABRE la forma hasta volverla redonda. Para una
// nave de cono eso significa perder su punto ciego durante los 12 s del power-up, que es
// lo que de verdad quiere decir "amplio" — antes solo alargaba el cono y el hueco de
// detrás seguía igual de ciego. En las unidades que ya recogen de forma pareja no hay nada
// que abrir y se comporta como siempre.
// El área se recalcula al abrir, así que la ganancia del power-up sigue siendo
// exactamente la de antes (radio ×1,8): abre la forma, no regala alcance extra.
const norm = (f, w) => 1 / Math.sqrt((1 - w) ** 2 + 2 * w * (1 - w) * f.mean + w * w);

// Multiplicador del radio en una dirección. `a` = ángulo respecto a la PROA de la nave.
export function fieldShape(id, a, t, w = 0) {
  const f = FIELD[id];
  if (!f) return 1;
  const m = raw(f, a, t) * f.k;
  if (w <= 0.001) return m;
  return ((1 - w) * m + w) * norm(f, w);
}
export function fieldMaxK(id, w = 0) {
  const f = FIELD[id];
  if (!f) return 1;
  if (w <= 0.001) return f.max;
  return ((1 - w) * f.max + w) * norm(f, w);
}
export const fieldMotif = (id) => FIELD[id]?.motif ?? 'forge';

// Dirección de la proa en el mundo (el modelo apunta a −y)
export const noseOf = (s) => s.rot - Math.PI / 2;

// ─── DIBUJO ───────────────────────────────────────────────────────────────────
// Presupuesto: el campo se dibuja entero con 2 o 3 órdenes (un relleno con degradado, un
// trazo de borde y el motivo). Nada de un trazado por pétalo: el coste por fotograma en
// celular está medido y no se puede regalar.
const STEPS = 48;
// Celular: el Campo amplio lleva el MISMO dibujo con menos órdenes (el borde de energía
// reutiliza el trazado del campo, menos motas y contornos secundarios con menos puntos)
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const DASH = [0.01, 0.014];
const EMPTY = [];
let grad = null;
let gradKey = '';

function shapePath(ctx, id, nose, r, t, k = 1, w = 0, steps = STEPS) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const m = fieldShape(id, a, t, w) * r * k;
    const ang = a + nose;
    const x = Math.cos(ang) * m;
    const y = Math.sin(ang) * m;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

// ctx ya está trasladado al centro de la nave y en coordenadas de mundo.
export function drawField(ctx, G, rt, col, lw) {
  const id = G.skin.id;
  const r = G.fieldR;
  const w = G.fieldWide ?? 0;
  const mx = fieldMaxK(id, w) * r;
  const key = `${col}:${G.danger}:${mx.toFixed(4)}`;
  if (key !== gradKey) {
    gradKey = key;
    grad = ctx.createRadialGradient(0, 0, mx * 0.18, 0, 0, mx);
    grad.addColorStop(0, rgba(col, 0));
    grad.addColorStop(0.55, rgba(col, (G.danger ? 0.2 : 0.13) * 0.42));
    grad.addColorStop(0.86, rgba(col, (G.danger ? 0.22 : 0.15) * 0.8));
    grad.addColorStop(1, rgba(col, G.danger ? 0.26 : 0.175));
  }
  shapePath(ctx, id, noseOf(G.sat), r, rt, 1, w);
  ctx.fillStyle = grad;
  ctx.fill();
  // Borde a trazos como el de siempre: es lo que lee como "campo activo" y no como
  // una forma dibujada encima. Mismo gasto de dibujo que una línea continua.
  ctx.setLineDash(DASH);
  ctx.lineDashOffset = -rt * 0.012;
  ctx.strokeStyle = rgba(col, G.danger ? 0.72 : 0.56);
  ctx.lineWidth = lw * 1.15;
  ctx.stroke();
  ctx.setLineDash(EMPTY);
  if (TOUCH && w > 0.01) {
    // celular: el borde de energía del Campo amplio usa este mismo trazado (0 puntos extra)
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(col, (0.3 + 0.12 * Math.sin(rt * 4)) * Math.min(1, w / 0.5));
    ctx.lineWidth = lw * 2.2;
    ctx.stroke();
    ctx.globalCompositeOperation = prev;
  }
  motif(ctx, G, rt, col, lw, r, id);
  if (w > 0.01) boost(ctx, G, rt, col, lw, r, id, Math.min(1, w / 0.5));
}

// ─── CAMPO AMPLIO (power-up) ─────────────────────────────────────────────────
// Sobre el campo de cada nave, en SU color y siguiendo SU forma exacta: un borde de energía
// pegado al contorno, tres nodos que lo recorren, motas que caen hacia la toma desde el
// borde y su animación propia reforzada (más barridos, más raíles, más hexágonos…).
// `d` = cuánto está desplegado (entra y sale con la apertura de la forma).
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function boost(ctx, G, rt, col, lw, r, id, d) {
  const nose = noseOf(G.sat);
  const w = G.fieldWide ?? 0;
  const at = (a, k = 1) => {
    const m = fieldShape(id, a, rt, w) * r * k;
    return [Math.cos(a + nose) * m, Math.sin(a + nose) * m];
  };
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  // borde de energía pegado al contorno (late suave; en celular ya se trazó sobre el campo)
  if (!TOUCH) {
    ctx.strokeStyle = rgba(col, (0.3 + 0.12 * Math.sin(rt * 4)) * d);
    ctx.lineWidth = lw * 1.6;
    shapePath(ctx, id, nose, r, rt, 1.035, w);
    ctx.stroke();
  }
  // su animación propia, reforzada
  ctx.strokeStyle = rgba(col, 0.42 * d);
  ctx.lineWidth = lw;
  motifBoost(ctx, G, rt, r, id, nose, w, at);
  // tres nodos que recorren el contorno
  const dot = glowDot(col);
  for (let i = 0; i < 3; i++) {
    const [x, y] = at(rt * 0.9 + (i * TAU) / 3);
    const g = lw * 6;
    ctx.globalAlpha = 0.85 * d;
    ctx.drawImage(dot, x - g, y - g, g * 2, g * 2);
  }
  // motas atraídas: salen del borde (de su forma) y caen hacia la nave
  const motes = TOUCH ? 6 : 10;
  for (let i = 0; i < motes; i++) {
    const p = (rt * 0.55 + hash(i)) % 1;
    const a = hash(i * 3.7) * TAU + p * 1.6;
    const [x, y] = at(a, 1 - p * 0.8);
    const g = lw * (2.5 + 3 * (1 - p));
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.75 * d;
    ctx.drawImage(dot, x - g, y - g, g * 2, g * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prevOp;
}

// La animación de cada nave, ampliada (un solo trazo)
function motifBoost(ctx, G, rt, r, id, nose, w, at) {
  const m = fieldMotif(id);
  ctx.beginPath();
  if (m === 'scan') {
    // Recon: un segundo barrido, más abierto, que cubre los lados recién abiertos
    const a = Math.sin(rt * 0.9 + 1.7) * 1.35;
    const [x, y] = at(a);
    const [x2, y2] = at(a + 0.07, 0.97);
    const o = reconTip(G);
    ctx.moveTo(Math.cos(nose) * o, Math.sin(nose) * o);
    ctx.lineTo(x, y);
    ctx.lineTo(x2, y2);
  } else if (m === 'rails') {
    // Titan: un par de raíles exteriores con su galón corriendo a la bahía
    const p = (rt * 0.5 + 0.5) % 1;
    for (const sgn of [-1, 1]) {
      const a = sgn * 0.8;
      const [fx, fy] = at(a);
      ctx.moveTo(fx * 0.3, fy * 0.3);
      ctx.lineTo(fx, fy);
      const [qx, qy] = at(a, 1 - p);
      const [nx, ny] = at(sgn * 0.34, (1 - p) * 0.85);
      ctx.moveTo(qx, qy);
      ctx.lineTo(nx, ny);
    }
  } else if (m === 'veil') {
    // Phantom: un segundo velo que gira al revés
    ctx.stroke();
    shapePath(ctx, id, nose - rt * 0.4, r, rt, 0.88, w, TOUCH ? 32 : STEPS);
  } else if (m === 'arcs') {
    // Volt: chispazos también hacia los costados delanteros
    for (const sgn of [-1, 1]) {
      const a = sgn * 60 * RAD;
      for (let i = 0; i <= 4; i++) {
        const u = i / 4;
        const j = Math.sin(rt * 19 + i * 2.1 - sgn) * 0.12 * (1 - u);
        const [x, y] = at(a + j, 0.3 + u * 0.7);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
    }
  } else if (m === 'hive') {
    // Warden: dos hexágonos más, en las puertas traseras
    const pulse = 0.82 + 0.1 * Math.sin(rt * 2.4 + 1.2);
    for (const sgn of [-1, 1]) {
      const a = sgn * 129 * RAD;
      const [cx, cy] = at(a, 0.62 * pulse);
      const hr = fieldShape(id, a, rt, w) * r * pulse * 0.26;
      for (let i = 0; i <= 6; i++) {
        const h = a + nose + (i / 6) * TAU;
        const x = cx + Math.cos(h) * hr;
        const y = cy + Math.sin(h) * hr;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
    }
  } else if (m === 'forge') {
    // Nova: el doble de radios de calor, intercalados
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU + rt * 0.22;
      const far = r * (0.6 + 0.1 * Math.sin(rt * 3.4 + i));
      ctx.moveTo(Math.cos(a) * far, Math.sin(a) * far);
      ctx.lineTo(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97);
    }
  } else if (m === 'prism') {
    // Aurora: un segundo prisma que gira al revés
    ctx.stroke();
    shapePath(ctx, id, nose - rt * 0.24, r, rt, 0.9, w, TOUCH ? 32 : STEPS);
  } else if (m === 'clock') {
    // Chrono: el minutero (rápido) y los 60 minutos marcados en el borde
    const a = -Math.PI / 2 + ((rt % 1.5) / 1.5) * TAU;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
    ctx.stroke();
    // las 60 marcas son un anillo a trazos (cada trazo = una marca): 1 orden en vez de 120
    const R = r * 0.95;
    const per = (TAU * R) / 60;
    const lw0 = ctx.lineWidth;
    ctx.setLineDash([lw0, per - lw0]);
    ctx.lineDashOffset = lw0 / 2;
    ctx.lineWidth = r * 0.04;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.stroke();
    ctx.setLineDash(EMPTY);
    ctx.lineWidth = lw0;
    ctx.beginPath();
  } else if (m === 'void') {
    // Quantum: otras cinco espirales de materia, intercaladas
    const br = fieldShape(id, 0, rt, w) * r;
    for (let i = 0; i < 5; i++) {
      const a0 = ((i + 0.5) / 5) * TAU - rt * 0.65;
      for (let j = 0; j <= 6; j++) {
        const u = j / 6;
        const a = a0 + u * 1.5;
        const rr = br * (1 - u * 0.78);
        if (j) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
    }
  } else {
    // Seraph: otras seis plumas, intercaladas
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU + rt * 0.12 + Math.sin(rt * 1.6 + i + 2) * 0.08;
      featherPath(ctx, a, r * 0.9, r * 0.5, r * 0.075);
    }
  }
  ctx.stroke();
}

// Contorno de una pluma (para el campo de Seraph): de la punta (radio r0) al cañón
// (radio r1) en el ángulo a, con su raquis. Solo añade trazados al camino actual.
function featherPath(ctx, a, r0, r1, w) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const px = -sa * w;
  const py = ca * w;
  const tx = ca * r0;
  const ty = sa * r0;
  const bx = ca * r1;
  const by = sa * r1;
  const mx = ca * (r0 * 0.4 + r1 * 0.6);
  const my = sa * (r0 * 0.4 + r1 * 0.6);
  ctx.moveTo(bx, by);
  ctx.quadraticCurveTo(mx + px * 1.6, my + py * 1.6, tx, ty);
  ctx.quadraticCurveTo(mx - px * 1.6, my - py * 1.6, bx, by);
  ctx.moveTo(bx - ca * w * 0.6, by - sa * w * 0.6);
  ctx.lineTo(tx - ca * w * 0.4, ty - sa * w * 0.4);
}

// Una animación propia por unidad, siempre en una sola orden de dibujo.
function motif(ctx, G, rt, col, lw, r, id) {
  const nose = noseOf(G.sat);
  const w = G.fieldWide ?? 0; // las animaciones siguen la forma abierta por el Campo amplio
  const m = fieldMotif(id);
  ctx.strokeStyle = rgba(col, 0.52);
  ctx.lineWidth = lw;

  if (m === 'scan') {
    // Recon: el campo de la horquilla barre el cono de lado a lado, como un radar
    const a = Math.sin(rt * 1.15) * 0.62;
    const far = fieldShape(id, a, rt, w) * r;
    const o = reconTip(G);
    ctx.beginPath();
    ctx.moveTo(Math.cos(nose) * o, Math.sin(nose) * o);
    ctx.lineTo(Math.cos(a + nose) * far, Math.sin(a + nose) * far);
    const a2 = a + 0.09;
    ctx.lineTo(Math.cos(a2 + nose) * far * 0.97, Math.sin(a2 + nose) * far * 0.97);
    ctx.stroke();
    return;
  }
  if (m === 'rails') {
    // Titan: dos raíles con un galón que corre hacia la bahía de proa
    const p = (rt * 0.5) % 1;
    ctx.beginPath();
    for (const sgn of [-1, 1]) {
      const a = sgn * 0.34;
      const far = fieldShape(id, a, rt, w) * r;
      ctx.moveTo(Math.cos(a + nose) * far * 0.25, Math.sin(a + nose) * far * 0.25);
      ctx.lineTo(Math.cos(a + nose) * far, Math.sin(a + nose) * far);
      const q = (1 - p) * far;
      ctx.moveTo(Math.cos(a + nose) * q, Math.sin(a + nose) * q);
      ctx.lineTo(Math.cos(nose) * q * 0.8, Math.sin(nose) * q * 0.8);
    }
    ctx.stroke();
    return;
  }
  if (m === 'veil') {
    // Phantom: el velo gira despacio bajo el casco, en el sentido de su remolino
    shapePath(ctx, id, nose + rt * 0.55, r, rt, 0.72, w);
    ctx.stroke();
    return;
  }
  if (m === 'arcs') {
    // Volt: chispazos que saltan entre las dos puntas de ala
    ctx.beginPath();
    for (const sgn of [-1, 1]) {
      const a = sgn * 112 * RAD;
      const far = fieldShape(id, a, rt, w) * r;
      let px = Math.cos(a + nose) * far * 0.3;
      let py = Math.sin(a + nose) * far * 0.3;
      ctx.moveTo(px, py);
      for (let i = 1; i <= 4; i++) {
        const u = i / 4;
        const j = (Math.sin(rt * 21 + i * 2.3 + sgn) * 0.13) * (1 - u);
        const aa = a + j + nose;
        px = Math.cos(aa) * far * (0.3 + u * 0.7);
        py = Math.sin(aa) * far * (0.3 + u * 0.7);
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    return;
  }
  if (m === 'hive') {
    // Warden: un hexágono en cada puerta de cubierta, latiendo
    const pulse = 0.82 + 0.1 * Math.sin(rt * 2.4);
    ctx.beginPath();
    for (const sgn of [-1, 1]) {
      const a = sgn * 51 * RAD + nose;
      const far = fieldShape(id, sgn * 51 * RAD, rt, w) * r * pulse;
      const cx = Math.cos(a) * far * 0.62;
      const cy = Math.sin(a) * far * 0.62;
      const hr = far * 0.3;
      for (let i = 0; i <= 6; i++) {
        const h = a + (i / 6) * TAU;
        const x = cx + Math.cos(h) * hr;
        const y = cy + Math.sin(h) * hr;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
    return;
  }
  if (m === 'forge') {
    // Nova: radios de calor que entran al horno
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rt * 0.22;
      const far = r * (0.55 + 0.1 * Math.sin(rt * 3 + i));
      ctx.moveTo(Math.cos(a) * far, Math.sin(a) * far);
      ctx.lineTo(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97);
    }
    ctx.stroke();
    return;
  }
  if (m === 'prism') {
    // Aurora: el prisma gira muy despacio y marca sus seis caras
    shapePath(ctx, id, nose + rt * 0.18, r, rt, 0.8, w);
    ctx.stroke();
    return;
  }
  if (m === 'clock') {
    // Chrono: manecilla que da la vuelta al borde y marcas de hora
    const a = -Math.PI / 2 + (rt % 6) / 6 * TAU;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
    for (let i = 0; i < 12; i++) {
      const h = (i / 12) * TAU;
      ctx.moveTo(Math.cos(h) * r * 0.88, Math.sin(h) * r * 0.88);
      ctx.lineTo(Math.cos(h) * r * 0.97, Math.sin(h) * r * 0.97);
    }
    ctx.stroke();
    return;
  }
  if (m === 'void') {
    // Quantum: el horizonte late y la materia cae en espiral hacia dentro
    const br = fieldShape(id, 0, rt, w) * r;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * TAU - rt * 0.5;
      for (let j = 0; j <= 6; j++) {
        const u = j / 6;
        const a = a0 + u * 1.5;
        const rr = br * (1 - u * 0.78);
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        if (j) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
    return;
  }
  // Seraph: seis plumas (contorno con su cañón, como las de sus alas) que apuntan al
  // corazón y se mecen; todas en un solo trazo
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rt * 0.12 + Math.sin(rt * 1.6 + i) * 0.08;
    featherPath(ctx, a, r * 0.95, r * 0.45, r * 0.09);
  }
  ctx.stroke();
}
