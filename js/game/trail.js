// Estela de la nave: búfer circular de posiciones recientes. Cada unidad la dibuja con su
// propio estilo (js/config/skins.js → trail), acorde a su diseño. Sin objetos nuevos por frame.
import { glowDot } from './sprites.js';
import { rgba } from './color.js';

const N = 28; // puntos guardados
const STEP = 1 / 60; // muestreo fijo: la estela no depende de los FPS
const xs = new Float32Array(N);
const ys = new Float32Array(N);
const sp = new Float32Array(N); // velocidad en ese punto (para el grosor/brillo)
// Orientación de la nave al soltar cada punto: eje lateral (para separar los motores
// gemelos) y dirección de escape (hacia atrás). hd = 0 → entidad sin motores.
const lx = new Float32Array(N);
const ly = new Float32Array(N);
const hd = new Uint8Array(N);
// El escape sale despedido hacia atrás desde la tobera: la estela nace alineada con el
// eje de la nave y se curva al ritmo real de su giro (lento en el Titan, ágil en el Phantom).
const EJECT = 0.16; // unidades de mundo por segundo
let head = 0;
let count = 0;
let acc = 0;
// Punto de salida actual (las toberas de la nave) y separación entre motores gemelos
let AX = 0;
let AY = 0;
let SPREAD = 0;
let CLX = 0; // eje lateral actual de la nave
let CLY = 0;
let CHD = 0;
let LOCK = 0; // largo del tramo recto detrás de la cola (unidades de mundo)

export function resetTrail(x, y) {
  xs.fill(x);
  ys.fill(y);
  sp.fill(0);
  hd.fill(0);
  count = 0;
  head = 0;
}

// rot: rumbo de la nave (null en entidades sin motores, cuya estela sigue su trayectoria)
export function pushTrail(x, y, speed, dt, rot = null) {
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    head = (head + 1) % N;
    xs[head] = x;
    ys[head] = y;
    sp[head] = speed;
    if (rot === null) hd[head] = 0;
    else {
      lx[head] = Math.cos(rot);
      ly[head] = Math.sin(rot);
      hd[head] = 1;
    }
    if (count < N) count++;
  }
}

// ─── Estilos de estela por unidad (acordes a su diseño y a cómo se mueve) ───────────
// Antes de dibujar se arma una polilínea: punto 0 = tobera actual, luego el búfer hacia atrás,
// con su normal PROMEDIADA en cada punto. Las cintas se rellenan como polígonos contiguos:
// sin uniones que se solapen (cuentas brillantes) ni huecos en las curvas.
const PX = new Float32Array(N + 1);
const PY = new Float32Array(N + 1);
const NX = new Float32Array(N + 1);
const NY = new Float32Array(N + 1);
const LX = new Float32Array(N + 1); // dirección en la que se separan los motores gemelos
const LY = new Float32Array(N + 1);
const T = new Float32Array(N + 1); // 1 en la nave → 0 al final
const F = new Float32Array(N + 1); // 0..1 según la velocidad
let M = 0; // puntos usados

function build() {
  PX[0] = AX;
  PY[0] = AY;
  LX[0] = CLX;
  LY[0] = CLY;
  F[0] = Math.min(1, sp[head] * 2.2);
  M = 1;
  for (let i = 1; i < count; i++) {
    const k = (head - i + N) % N;
    // Cada punto se aleja hacia atrás según el rumbo que tenía la nave al soltarlo
    const e = hd[k] ? EJECT * i * STEP : 0;
    PX[M] = xs[k] - ly[k] * e;
    PY[M] = ys[k] + lx[k] * e;
    LX[M] = hd[k] ? lx[k] : 0;
    LY[M] = hd[k] ? ly[k] : 0;
    F[M] = Math.min(1, sp[k] * 2.2);
    M++;
  }
  // Naves que giran (con motores): el primer tramo de la estela sale RECTO desde la cola,
  // alineado con la nave, y se funde poco a poco con el recorrido real. Así la estela gira
  // exactamente al ritmo de la nave (lento en Titan/Warden, ágil en Phantom) y nunca se
  // desvía hacia un lado mientras la proa todavía está girando.
  if (CHD && LOCK > 0) {
    const bx = -CLY;
    const by = CLX;
    let d = 0;
    for (let i = 1; i < M; i++) {
      d += Math.hypot(PX[i] - PX[i - 1], PY[i] - PY[i - 1]);
      const w = Math.max(0, 1 - d / LOCK);
      if (w <= 0) break;
      const k = w * w * (3 - 2 * w); // suave
      PX[i] += (AX + bx * d - PX[i]) * k;
      PY[i] += (AY + by * d - PY[i]) * k;
      LX[i] += (CLX - LX[i]) * k;
      LY[i] += (CLY - LY[i]) * k;
    }
  }
  for (let i = 0; i < M; i++) {
    T[i] = 1 - i / M;
    const a = Math.max(0, i - 1);
    const b = Math.min(M - 1, i + 1);
    const dx = PX[b] - PX[a];
    const dy = PY[b] - PY[a];
    const L = Math.hypot(dx, dy) || 1;
    NX[i] = -dy / L;
    NY[i] = dx / L;
    // Entidades (o puntos sin rumbo): los motores gemelos se separan sobre la normal
    if (!CHD || (!LX[i] && !LY[i])) {
      LX[i] = NX[i];
      LY[i] = NY[i];
    } else if (LX[i] * NX[i] + LY[i] * NY[i] < 0) {
      // misma orientación que la normal para que el ancho no se cruce
      LX[i] = -LX[i];
      LY[i] = -LY[i];
    }
  }
}
// CAMINO WEBGL: la estela era lo más caro de cada nave (una orden por tramo de cinta: 28
// tramos × 1–5 cintas ≈ 30–110 órdenes por fotograma solo por volar). Con el lote WebGL
// (gl/batch.js · quad con color por esquina) cada cinta entera va en el mismo envío y el
// degradado entre tramos sale continuo. Los trazos (arcos de Volt, bordes del panal de
// Warden) siguen en 2D: L2 es el lienzo 2D cuando la estela va por lotes.
let L2 = null;
const ARR = new Map(); // 'rgba(r,g,b,a)' → [r, g, b, a] 0..1 (las cadenas ya están cuantizadas)
function arr(col) {
  let v = ARR.get(col);
  if (v) return v;
  const m = col.slice(col.indexOf('(') + 1, -1).split(',');
  v = [+m[0] / 255, +m[1] / 255, +m[2] / 255, m[3] === undefined ? 1 : +m[3]];
  ARR.set(col, v);
  return v;
}
// Tramo de cinta entre el punto i-1 e i, desplazado `off` sobre la normal, con anchos w0 → w1
function band(ctx, i, off, w0, w1, col, col0 = col) {
  const j = i - 1;
  const ax = PX[j] + LX[j] * off;
  const ay = PY[j] + LY[j] * off;
  const bx = PX[i] + LX[i] * off;
  const by = PY[i] + LY[i] * off;
  if (ctx.quad) {
    const c1 = arr(col);
    const c0 = arr(col0);
    ctx.quad(ax + NX[j] * w0, ay + NY[j] * w0, bx + NX[i] * w1, by + NY[i] * w1, bx - NX[i] * w1, by - NY[i] * w1, ax - NX[j] * w0, ay - NY[j] * w0, c0, c1, c1, c0);
    return;
  }
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(ax + NX[j] * w0, ay + NY[j] * w0);
  ctx.lineTo(bx + NX[i] * w1, by + NY[i] * w1);
  ctx.lineTo(bx - NX[i] * w1, by - NY[i] * w1);
  ctx.lineTo(ax - NX[j] * w0, ay - NY[j] * w0);
  ctx.closePath();
  ctx.fill();
}
// Cinta completa: width(i) → semiancho, color(i) → color del tramo que termina en i
function ribbon(ctx, off, width, color, from = 1, to = M) {
  if (ctx.quad) {
    // lotes: color por esquina (continuo entre tramos); el primer tramo empieza con su color
    let prev = null;
    for (let i = Math.max(1, from); i < to; i++) {
      const col = color(i);
      band(ctx, i, off(i), width(i - 1), width(i), col, prev ?? col);
      prev = col;
    }
    return;
  }
  for (let i = Math.max(1, from); i < to; i++) band(ctx, i, off(i), width(i - 1), width(i), color(i));
}
function dot(ctx, col, x, y, r, a) {
  if (a <= 0.01) return;
  ctx.globalAlpha = a;
  ctx.drawImage(glowDot(col), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}
const hash = (i) => {
  const v = Math.sin(i * 127.1) * 43758.5453;
  return v - Math.floor(v);
};
const ZERO = () => 0;

const STYLES = {
  // Recon: cinta de iones con núcleo blanco y chispas en los tramos rápidos
  ion(ctx, c, w) {
    ribbon(ctx, ZERO, (i) => w * 0.5 * T[i] * (0.6 + F[i] * 0.8), (i) => rgba(i < 4 ? c.flame : c.glow, T[i] * (0.25 + F[i] * 0.55)));
    ribbon(ctx, ZERO, (i) => w * 0.15 * T[i], (i) => rgba('#ffffff', T[i] * 0.35 * F[i]), 1, M * 0.5);
    for (let i = 5; i < M; i += 5) if (F[i] > 0.45) dot(ctx, c.a, PX[i], PY[i], w * 1.4 * T[i], T[i]);
  },
  // Phantom: dos estelas de condensación finas y nítidas, una por tobera
  contrail(ctx, c, w) {
    for (const s of [-1, 1]) {
      const o = (SPREAD || w * 0.9) * s;
      ribbon(ctx, () => o, (i) => w * 0.2 * (0.4 + T[i] * 0.6), (i) => rgba(i < 3 ? '#ffffff' : c.b, T[i] * (0.2 + F[i] * 0.7)));
    }
  },
  // Arc Tempest: descarga eléctrica que zigzaguea y chisporrotea
  arc(ctx, c, w, rt) {
    const f = Math.floor(rt * 24);
    const jit = (i) => (i < 2 ? 0 : (hash(i + f) - 0.5) * w * 3 * F[i]);
    ribbon(ctx, jit, (i) => w * 0.16 * (0.5 + T[i] * 0.5), (i) => rgba(i % 3 ? c.a : '#ffffff', T[i] * (0.35 + F[i] * 0.6)));
    for (let i = 2; i < M; i++) if (F[i] > 0.35 && hash(i * 7 + f) > 0.82) dot(ctx, c.b, PX[i], PY[i], w * 1.3, T[i]);
  },
  // Arc Tempest: dos chorros iónicos (uno por tobera) y arcos eléctricos que saltan entre
  // ellos a ratos, con chispas que se apagan al final
  storm(ctx, c, w, rt) {
    const o = SPREAD || w * 0.8;
    for (const s of [-1, 1]) {
      ribbon(ctx, () => o * s, (i) => w * (0.32 * T[i] + 0.05), (i) => rgba(i < 3 ? '#ffffff' : c.a, T[i] * (0.3 + F[i] * 0.6)));
      ribbon(ctx, () => o * s, (i) => w * 0.08 * T[i], (i) => rgba('#e0f2fe', T[i] * 0.7 * F[i]), 1, M * 0.55);
    }
    const f = Math.floor(rt * 18);
    (L2 ?? ctx).lineCap = 'round';
    for (let i = 3; i < M - 2; i += 3) {
      if (F[i] < 0.3 || hash(i * 3 + f) < 0.55) continue;
      // arco entre los dos chorros (en zigzag de 4 tramos)
      const ax = PX[i] - LX[i] * o;
      const ay = PY[i] - LY[i] * o;
      const bx = PX[i] + LX[i] * o;
      const by = PY[i] + LY[i] * o;
      const g2 = L2 ?? ctx; // trazo: siempre en 2D
      g2.globalAlpha = T[i] * 0.9;
      g2.strokeStyle = i % 2 ? c.b : '#e0f2fe';
      g2.lineWidth = w * 0.12;
      g2.beginPath();
      g2.moveTo(ax, ay);
      for (let k = 1; k < 4; k++) {
        const j = (hash(i * 13 + k + f) - 0.5) * w * 1.4;
        g2.lineTo(ax + ((bx - ax) * k) / 4 + NX[i] * j, ay + ((by - ay) * k) / 4 + NY[i] * j);
      }
      g2.lineTo(bx, by);
      g2.stroke();
      g2.globalAlpha = 1;
    }
    for (let i = 4; i < M; i += 4) if (F[i] > 0.4 && hash(i + f * 7) > 0.7) dot(ctx, c.b, PX[i] + LX[i] * o * (hash(i + f) * 2 - 1), PY[i] + LY[i] * o * (hash(i + f) * 2 - 1), w * 1.1, T[i]);
  },
  // Solar Nova: llamarada de plasma ancha con núcleo blanco y brasas que titilan
  flare(ctx, c, w, rt) {
    ribbon(ctx, ZERO, (i) => w * 0.7 * T[i] * (1 + F[i] * 0.9), (i) => rgba(c.b, T[i] * (0.2 + F[i] * 0.4)));
    ribbon(ctx, ZERO, (i) => w * 0.22 * T[i], (i) => rgba('#fff7ed', T[i] * 0.55 * F[i]));
    const f = Math.floor(rt * 12);
    for (let i = 4; i < M; i += 4) if (F[i] > 0.25) dot(ctx, c.a, PX[i], PY[i], w * (0.8 + 0.6 * hash(i + f)) * T[i], T[i] * 0.9);
  },
  // Golden Titan: dos chorros de escape gruesos (uno por motor) que se vuelven humo
  exhaust(ctx, c, w) {
    const hot = Math.ceil(M * 0.6);
    for (const s of [-1, 1]) {
      const o = (SPREAD || w * 1.3) * s;
      ribbon(ctx, () => o, (i) => w * (0.7 * T[i] + 0.1), (i) => rgba(i < 4 ? '#fff7ed' : c.flame, T[i] * (0.35 + F[i] * 0.55)), 1, hot);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = hot; i < M; i += 2) dot(ctx, '#57534e', PX[i] + LX[i] * o, PY[i] + LY[i] * o, w * (2.2 - T[i] * 2), T[i] * 0.8 * F[i] + 0.04);
      ctx.globalCompositeOperation = 'lighter';
    }
  },
  // Aurora Prism: la luz se descompone en tres haces que se separan hacia atrás
  prism(ctx, c, w) {
    const cols = [c.a, c.b, '#a5b4fc'];
    for (let b = 0; b < 3; b++) {
      ribbon(ctx, (i) => (b - 1) * w * (1 - T[i]) * 2.4, (i) => w * (0.2 * T[i] + 0.05), (i) => rgba(cols[b], T[i] * (0.3 + F[i] * 0.5)));
    }
  },
  // Swarm Matriarch: los TRES motores (dos de las cubiertas + el principal) dejan chorros
  // de iones lima; detrás queda una estela de celdas de panal (el motivo hexagonal de la
  // nave) que se abren y se apagan, y luces de guiado ámbar que corren hacia atrás por los
  // chorros laterales, como las luces de pista de sus cubiertas
  hive(ctx, c, w, rt) {
    const o = SPREAD || w * 1.1;
    for (const s of [-1, 1]) {
      ribbon(ctx, () => o * s, (i) => w * (0.34 * T[i] + 0.05), (i) => rgba(i < 3 ? '#f7fee7' : c.glow, T[i] * (0.22 + F[i] * 0.5)));
    }
    ribbon(ctx, ZERO, (i) => w * (0.5 * T[i] + 0.06), (i) => rgba(i < 4 ? '#f7fee7' : c.a, T[i] * (0.25 + F[i] * 0.5)));
    ribbon(ctx, ZERO, (i) => w * 0.14 * T[i], (i) => rgba('#ffffff', T[i] * 0.5 * F[i]), 1, M * 0.45);
    // estela de panal: celdas alineadas con la trayectoria, en filas alternas
    (L2 ?? ctx).lineJoin = 'round';
    for (let i = 7, row = 0; i < M; i += 4, row++) {
      const age = 1 - T[i];
      const a = T[i] * (0.35 + F[i] * 0.6);
      if (a < 0.03) continue;
      const r = w * (0.45 + age * 0.55);
      const ang = Math.atan2(NY[i], NX[i]);
      for (const k of row % 2 ? [-0.5, 0.5] : [0]) {
        const off = k * r * 1.8 * (1 + age * 0.6);
        const x = PX[i] + NX[i] * off;
        const y = PY[i] + NY[i] * off;
        if (ctx.quad) {
          // relleno en el lote (abanico de 4 triángulos) y borde en 2D
          const fc = arr(rgba(c.a, a * 0.18));
          const hx = (q) => x + Math.cos(ang + (q / 6) * Math.PI * 2) * r;
          const hy = (q) => y + Math.sin(ang + (q / 6) * Math.PI * 2) * r;
          for (let q = 1; q < 5; q++) ctx.tri(hx(0), hy(0), hx(q), hy(q), hx(q + 1), hy(q + 1), fc);
          const g2 = L2;
          g2.beginPath();
          for (let q = 0; q < 6; q++) g2.lineTo(hx(q), hy(q));
          g2.closePath();
          g2.strokeStyle = rgba(row % 3 ? c.a : c.glow, a);
          g2.lineWidth = w * 0.09;
          g2.stroke();
          continue;
        }
        ctx.beginPath();
        for (let q = 0; q < 6; q++) {
          const qa = ang + (q / 6) * Math.PI * 2;
          ctx.lineTo(x + Math.cos(qa) * r, y + Math.sin(qa) * r);
        }
        ctx.closePath();
        ctx.fillStyle = rgba(c.a, a * 0.18);
        ctx.fill();
        ctx.strokeStyle = rgba(row % 3 ? c.a : c.glow, a);
        ctx.lineWidth = w * 0.09;
        ctx.stroke();
      }
    }
    // luces de guiado que recorren los chorros laterales hacia atrás
    for (let i = 2; i < M; i += 3) {
      const on = (rt * 2.2 - i / M + 4) % 0.5;
      if (on > 0.12 || F[i] < 0.2) continue;
      const a = T[i] * (1 - on / 0.12);
      for (const s of [-1, 1]) dot(ctx, c.b, PX[i] + LX[i] * o * s, PY[i] + LY[i] * o * s, w * 0.55, a);
    }
  },
  // Seraph Ascendant: estela de luz dorada suave con plumas de luz que flotan
  feathers(ctx, c, w, rt) {
    ribbon(ctx, ZERO, (i) => w * T[i], (i) => rgba(c.glow, T[i] * (0.15 + F[i] * 0.35)));
    for (let i = 4; i < M; i += 4) {
      if (F[i] < 0.2) continue;
      const drift = (1 - T[i]) * w * 3;
      const o = Math.sin(rt * 2 + i) * w * 1.5;
      dot(ctx, i % 8 ? '#fffbeb' : c.b, PX[i] + NX[i] * o, PY[i] + NY[i] * o - drift, w * 0.9 * T[i] + w * 0.3, T[i]);
    }
  },
};

// ax, ay: punto de salida actual · spread: separación de los motores gemelos (0 = uno solo)
// gctx: lienzo del lote WebGL (con la misma transformación) o null para dibujar todo en 2D.
// Con lotes, la estela va a gctx y los trazos a ctx (2D); el renderer pega el lote debajo.
// Devuelve true si dibujó algo.
export function drawTrail(ctx, skin, width, rt = 0, ax = xs[head], ay = ys[head], spread = 0, rot = null, gctx = null) {
  if (count < 3) return false;
  AX = ax;
  AY = ay;
  SPREAD = spread;
  CHD = rot === null ? 0 : 1;
  LOCK = width * (skin.motion?.turn ? 14 / Math.sqrt(skin.motion.turn) : 0);
  CLX = CHD ? Math.cos(rot) : 0;
  CLY = CHD ? Math.sin(rot) : 0;
  build();
  const g = gctx ?? ctx;
  L2 = gctx ? ctx : null;
  ctx.globalCompositeOperation = 'lighter';
  g.globalCompositeOperation = 'lighter';
  (STYLES[skin.trail] ?? STYLES.ion)(g, skin.colors, width, rt);
  L2 = null;
  ctx.lineCap = 'butt';
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  return true;
}

// Caja (mundo) que ocupa la estela, para pegar del lote solo ese recuadro
export function trailBox(width) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < M; i++) {
    if (PX[i] < x0) x0 = PX[i];
    if (PX[i] > x1) x1 = PX[i];
    if (PY[i] < y0) y0 = PY[i];
    if (PY[i] > y1) y1 = PY[i];
  }
  const p = width * 4 + (SPREAD || 0) * 2; // ancho de la cinta, panal, chispas y humo
  return [x0 - p, y0 - p, x1 + p, y1 + p];
}
