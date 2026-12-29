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
import { glowDot } from './sprites.js';
import { baked } from '../core/baked.js';
import { hexes, light, wire } from './art/tech.js';
import { hasFx, stamp, scaleOf, coreImg, markImg, drawBeam, fxImg } from './art/skinfx.js';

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
// Las naves de 2189 llevan el campo HORNEADO: su forma exacta con el relleno, el filo y la trama
// propia es UNA imagen que gira con la proa, y encima va una sola pieza viva (2 o 3 órdenes en
// total, antes 4 y un trazado de 48 puntos por fotograma). Aurora y Seraph siguen con sus trazos.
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

// ─── Campo horneado ───
// Trama de cada nave, recortada a su forma (radio 1 = radio del campo · proa hacia +x)
const at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
const WEAVE = {
  // sectores del sensor, con su regla
  recon(g, col, mx, e) {
    for (let r = 0.35; r < mx; r += 0.3) {
      g.beginPath();
      g.arc(0, 0, r, -1.1, 1.1);
      g.strokeStyle = rgba(col, 0.26);
      g.lineWidth = e;
      g.stroke();
    }
    wire(g, [-0.5, -0.25, 0, 0.25, 0.5].map((a) => [...at(0.35, a), ...at(mx, a)]), col, e * 0.8, 0.16);
  },
  // calles de carga hacia la bahía
  titan(g, col, mx, e) {
    wire(g, [-0.24, 0.24].map((y) => [0.3, y, mx, y]), col, e * 1.4, 0.5);
    wire(g, Array.from({ length: 14 }, (_, i) => [0.4 + i * 0.13, -0.24, 0.4 + i * 0.13, i % 3 ? -0.2 : -0.14]).concat(Array.from({ length: 14 }, (_, i) => [0.4 + i * 0.13, 0.24, 0.4 + i * 0.13, i % 3 ? 0.2 : 0.14])), col, e, 0.5);
  },
  phantom(g, col, mx) {
    hexes(g, -mx, -mx, mx, mx, 0.13, rgba(col, 0.13), 0.012);
  },
  // líneas de fuerza que salen de cada punta de ala
  volt(g, col, mx, e) {
    g.beginPath();
    for (const s of [-1, 1]) for (const k of [0.45, 0.75, 1.05]) {
      const a = s * 112 * RAD;
      const [x, y] = at(k * 0.72, a);
      g.moveTo(x + Math.cos(a) * k * 0.55, y + Math.sin(a) * k * 0.55);
      g.ellipse(x, y, k * 0.55, k * 0.34, a, 0, TAU);
    }
    g.strokeStyle = rgba(col, 0.3);
    g.lineWidth = e;
    g.stroke();
  },
  warden(g, col, mx) {
    hexes(g, -mx, -mx, mx, mx, 0.17, rgba(col, 0.2), 0.013);
  },
  // corona: dieciséis rayos entre los pétalos y su aro
  nova(g, col, mx, e) {
    wire(g, Array.from({ length: 16 }, (_, i) => [...at(i % 2 ? 0.8 : 0.66, (i / 16) * TAU), ...at(0.97, (i / 16) * TAU)]), col, e * 1.6, 0.35);
    wire(g, [Array.from({ length: 49 }, (_, i) => at(0.62, (i / 48) * TAU)).flat()], col, e, 0.2);
  },
  // aros del giroscopio
  chrono(g, col, mx, e) {
    g.beginPath();
    for (const [r, n, h] of [[0.86, 4, 0.6], [0.72, 2, 1.15]]) {
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * TAU;
        g.moveTo(...at(r, a - h));
        g.arc(0, 0, r, a - h, a + h);
      }
    }
    g.strokeStyle = rgba(col, 0.32);
    g.lineWidth = e * 1.3;
    g.stroke();
  },
  // escala del medidor
  quantum(g, col, mx, e) {
    wire(g, Array.from({ length: 72 }, (_, i) => [...at(i % 6 ? 0.93 : 0.88, (i / 72) * TAU), ...at(0.97, (i / 72) * TAU)]), col, e, 0.5);
  },
};
// tramos encendidos del filo: [largo, hueco] en radios del campo
const RIM = { recon: [0.34, 0.12], chrono: [0.95, 0.31], titan: [0.2, 0.05], phantom: [0.1, 0.1], volt: [0.42, 0.2], warden: [0.17, 0.09], nova: [0.12, 0.27], quantum: [0.3, 0.09] };
const FIELDS = baked(new Map());
function fieldImg(id, col, danger, wide, px) {
  const P = Math.ceil(24 * 1.2 ** Math.ceil(Math.log(Math.max(24, px) / 24) / Math.log(1.2) - 1e-6));
  const key = `${id}${col}${danger ? 1 : 0}${wide}:${P}`;
  let F = FIELDS.get(key);
  if (F) return F;
  const mx = fieldMaxK(id, wide) / (FIELD[id].breathe && !wide ? 1 + FIELD[id].breathe[1] : 1);
  const h = mx + 6 / P;
  const cv = Object.assign(document.createElement('canvas'), { width: Math.ceil(h * 2 * P), height: Math.ceil(h * 2 * P) });
  const g = cv.getContext('2d');
  g.setTransform(P, 0, 0, P, h * P, h * P);
  g.lineJoin = 'round';
  const e = 1 / P; // un píxel
  const D = danger ? 1.4 : 1;
  const fd = g.createRadialGradient(0, 0, mx * 0.15, 0, 0, mx);
  fd.addColorStop(0, rgba(col, 0));
  fd.addColorStop(0.55, rgba(col, 0.05 * D));
  fd.addColorStop(0.86, rgba(col, 0.13 * D));
  fd.addColorStop(1, rgba(col, 0.2 * D));
  shapePath(g, id, 0, 1, 0, 1, wide, 96);
  g.fillStyle = fd;
  g.fill();
  g.save();
  g.clip();
  WEAVE[id](g, col, mx, e);
  // la trama se apaga cerca de la nave: allí se lee el casco
  g.globalCompositeOperation = 'destination-out';
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 0.62);
  q.addColorStop(0, '#000');
  q.addColorStop(0.45, 'rgba(0,0,0,.85)');
  q.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = q;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
  // filo: hilo continuo, tramos encendidos con su halo y un segundo contorno por dentro
  shapePath(g, id, 0, 1, 0, 0.93, wide, 96);
  g.strokeStyle = rgba(col, 0.16);
  g.lineWidth = e;
  g.stroke();
  shapePath(g, id, 0, 1, 0, 1, wide, 96);
  g.strokeStyle = rgba(col, 0.34 * D);
  g.lineWidth = e * 1.2;
  g.stroke();
  g.setLineDash(RIM[id]);
  g.strokeStyle = rgba(col, 0.16);
  g.lineWidth = e * 5;
  g.stroke();
  g.strokeStyle = rgba(col, Math.min(1, 0.72 * D));
  g.lineWidth = e * 1.9;
  g.stroke();
  F = { cv, h };
  if (FIELDS.size > 14) FIELDS.clear();
  FIELDS.set(key, F);
  return F;
}
// La pieza viva de cada campo
function alive(ctx, M, G, rt, col, lw, r, id, nose, w) {
  const c = G.danger ? (DC.a = DC.b = col, DC) : G.skin.colors;
  const px = scaleOf(M) * r;
  const core = (R, rot, a, k = 1) => {
    ctx.globalAlpha = a;
    stamp(ctx, M, coreImg(id, c, px * k), 0, 0, R, rot);
  };
  if (id === 'recon') { // el sensor barre el cono de lado a lado
    const a = Math.sin(rt * 1.15) * 0.62;
    const back = Math.cos(rt * 1.15) < 0; // la cola va siempre detrás del barrido
    ctx.globalAlpha = 0.6;
    stamp(ctx, M, coreImg(id, c, px * 1.4), 0, 0, fieldShape(id, a, rt, w) * r, a + nose, back ? -1 : 1);
  } else if (id === 'titan') { // galones que corren hacia la bahía
    const f = fieldShape(id, 0, rt, w) * r * 0.97;
    const o = r * 0.55;
    ctx.globalAlpha = 0.42;
    drawBeam(ctx, M, id, c, Math.cos(nose) * o, Math.sin(nose) * o, Math.cos(nose) * f, Math.sin(nose) * f, r * 0.6, (rt * 9) | 0);
  } else if (id === 'phantom') core(r * 0.86, rt * 0.55, 0.5);
  else if (id === 'chrono') { // avanza a saltos, como el bastión
    const s = rt / 1.5;
    const q = Math.min(1, (s % 1) / 0.3);
    core(r * 0.94, -((Math.floor(s) + 1 - (1 - q) ** 3) * TAU) / 12, 0.55);
  } else if (id === 'nova') core(r * 0.95, -rt * 0.22, 0.6);
  else if (id === 'quantum') core(fieldShape(id, 0, rt, w) * r, rt * 0.9, 0.5);
  else if (id === 'warden') { // una celda se enciende en cada puerta
    for (const s of [-1, 1]) {
      const a = s * 51 * RAD;
      const m = fieldShape(id, a, rt, w) * r * 0.62;
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(rt * 2.4 + s);
      stamp(ctx, M, markImg(id, c, px * 0.4), Math.cos(a + nose) * m, Math.sin(a + nose) * m, m * 0.42, a + nose);
    }
  } else { // tempestad: el rayo salta por el eje de cada lóbulo (un solo trazo)
    ctx.beginPath();
    for (const s of [-1, 1]) {
      const a = s * 112 * RAD + nose;
      const m = fieldShape(id, s * 112 * RAD, rt, w) * r;
      for (let i = 0; i <= 5; i++) {
        const u = i / 5;
        const j = i % 5 ? Math.sin(Math.floor(rt * 18) * 7.3 + i * 2.3 + s) * 0.16 : 0;
        const q = m * (0.3 + u * 0.68);
        if (i) ctx.lineTo(Math.cos(a + j) * q, Math.sin(a + j) * q);
        else ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q);
      }
    }
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = col;
    ctx.lineWidth = lw * 1.2;
    ctx.stroke();
  }
}
const DC = { a: '', b: '' };
function bakedField(ctx, G, rt, col, lw, id, r, w) {
  const M = ctx.getTransform();
  const nose = noseOf(G.sat);
  const b = FIELD[id].breathe ? 1 + FIELD[id].breathe[1] * Math.sin(rt * TAU * FIELD[id].breathe[0]) : 1;
  const px = scaleOf(M) * r;
  // Campo amplio: la forma cerrada y la abierta se funden mientras se despliega
  for (const [q, a] of [[0, 1 - w], [1, w]]) {
    if (a <= 0.01) continue;
    const F = fieldImg(id, col, G.danger, q, px);
    const R = r * (q ? 1 : b);
    ctx.globalAlpha = a;
    const co = Math.cos(nose) * R;
    const si = Math.sin(nose) * R;
    ctx.transform(co, si, -si, co, 0, 0);
    ctx.drawImage(F.cv, -F.h, -F.h, F.h * 2, F.h * 2);
    ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  }
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  alive(ctx, M, G, rt, col, lw, r, id, nose, w);
  ctx.globalCompositeOperation = op;
  ctx.globalAlpha = 1;
}

// ctx ya está trasladado al centro de la nave y en coordenadas de mundo.
export function drawField(ctx, G, rt, col, lw) {
  const id = G.skin.id;
  const r = G.fieldR;
  const w = G.fieldWide ?? 0;
  if (hasFx(id)) {
    bakedField(ctx, G, rt, col, lw, id, r, w);
    if (w > 0.01) boost(ctx, G, rt, col, lw, r, id, Math.min(1, w / 0.5));
    return;
  }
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
  if (!TOUCH && !hasFx(id)) {
    ctx.strokeStyle = rgba(col, (0.3 + 0.12 * Math.sin(rt * 4)) * d);
    ctx.lineWidth = lw * 1.6;
    shapePath(ctx, id, nose, r, rt, 1.035, w);
    ctx.stroke();
  }
  // su animación propia, reforzada
  ctx.strokeStyle = rgba(col, 0.42 * d);
  ctx.lineWidth = lw;
  if (hasFx(id)) { // su marco, abierto del todo y girando
    const M = ctx.getTransform();
    ctx.globalAlpha = (0.4 + 0.12 * Math.sin(rt * 4)) * d;
    stamp(ctx, M, fxImg('fieldwide', { a: col, b: col }, scaleOf(M) * r, wideRim), 0, 0, r * 1.05, rt * 0.3);
  } else motifBoost(ctx, rt, r, id, nose, w);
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

// aro del Campo amplio: tres tramos de energía
function wideRim(g, c) {
  light(g, c.a, 0.02, (q) => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      q.moveTo(Math.cos(a) * 0.94, Math.sin(a) * 0.94);
      q.arc(0, 0, 0.94, a, a + 1.5);
    }
  });
}

// La animación de Aurora y Seraph, ampliada (un solo trazo)
function motifBoost(ctx, rt, r, id, nose, w) {
  const m = fieldMotif(id);
  ctx.beginPath();
  if (m === 'prism') {
    // Aurora: un segundo prisma que gira al revés
    ctx.stroke();
    shapePath(ctx, id, nose - rt * 0.24, r, rt, 0.9, w, TOUCH ? 32 : STEPS);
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

  if (m === 'prism') {
    // Aurora: el prisma gira muy despacio y marca sus seis caras
    shapePath(ctx, id, nose + rt * 0.18, r, rt, 0.8, w);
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
