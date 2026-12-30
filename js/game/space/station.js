// ESTACIÓN UMBRAL (2189) · la base del piloto, al fondo de la partida
// Una aguja blindada con el reactor a la vista, un anillo habitable de 24 módulos que gira y
// el Umbral: un gran arco solar vertical que la rodea. Se construye en 3D con caras planas
// (cada una con su normal y la luz de la estrella) y se hornea:
//  · el anillo se repite cada octavo de vuelta: bastan N fotogramas de ese octavo
//  · aguja y arco no cambian: se pintan una vez y se copian en cada fotograma
// En partida es UN drawImage para toda la estación más unos pocos destellos (reactor, pulso
// que sube por la aguja, balizas y la lanzadera).
import { baked, onRebake } from '../../core/baked.js';
import { prep } from '../../core/prep.js';

const TAU = Math.PI * 2;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });

// ─── Destellos horneados por color ──────────────────────────────────────────────────
const LIGHTS = baked(new Map());
export function lightDot(col, mid) {
  const key = col + mid;
  let c = LIGHTS.get(key);
  if (!c) {
    c = canvas(64, 64);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(mid, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    LIGHTS.set(key, c);
  }
  return c;
}

// ─── Mini 3D ────────────────────────────────────────────────────────────────────────
// Unidad = radio del anillo · x derecha, y arriba (la aguja), z hacia el espectador
const SE = 0.4; // seno de la elevación de la cámara
const CE = Math.sqrt(1 - SE * SE);
const LX = 0.62; // la estrella: arriba a la derecha
const LY = 0.58;
const LZ = 0.53;
const px = (p) => p[0];
const py = (p) => -p[1] * CE + p[2] * SE;
// Cara plana. col: [r,g,b] · glow: luz propia (0..1)
function face(g, S, pts, col, glow = 0) {
  const [a, b, c] = pts;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1;
  const s = ny * SE + nz * CE < 0 ? -1 / l : 1 / l; // siempre la cara que se ve
  nx *= s;
  ny *= s;
  nz *= s;
  const d = Math.max(0, nx * LX + ny * LY + nz * LZ);
  const k = glow + (1 - glow) * (0.2 + d * 0.95);
  const h = (1 - glow) * d ** 14 * 90;
  const q = (i) => Math.min(255, col[i] * k + h) | 0;
  g.fillStyle = g.strokeStyle = `rgb(${q(0)},${q(1)},${Math.min(255, q(2) + 6)})`;
  g.lineWidth = Math.max(0.5, S * 0.008); // tapa la junta entre caras
  g.beginPath();
  for (let i = 0; i < pts.length; i++) g.lineTo(px(pts[i]) * S, py(pts[i]) * S);
  g.closePath();
  g.fill();
  g.stroke();
}
const at = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
function line(g, S, a, b, w, col) {
  g.strokeStyle = col;
  g.lineWidth = Math.max(0.6, w * S);
  g.beginPath();
  g.moveTo(px(a) * S, py(a) * S);
  g.lineTo(px(b) * S, py(b) * S);
  g.stroke();
}

const HULL = [214, 224, 238];
const DARK = [52, 62, 86];
const DECK = [30, 40, 66];
const SEG = 24;
const R1 = 1;
const R0 = 0.8;
const HH = 0.088;
// Medio anillo (trasero o delantero) en el giro t. Se repite cada tres módulos: dos de
// viviendas con ventanas y un muelle con su franja de energía
function ringHalf(g, S, t, front) {
  const da = TAU / SEG;
  const order = [];
  for (let i = 0; i < SEG; i++) {
    const m = i * da + t + da / 2;
    if (Math.sin(m) > 0 === front) order.push([Math.sin(m), i]);
  }
  order.sort((a, b) => a[0] - b[0]);
  // tirantes al eje, uno por muelle
  for (let i = 1; i < SEG; i += 3) {
    const m = i * da + t + da / 2;
    if (Math.sin(m) > 0 !== front) continue;
    line(g, S, at(m, 0.2, 0), at(m, R0, 0), 0.042, front ? '#8492ab' : '#3f4b66');
    line(g, S, at(m, 0.2, 0.012), at(m, R0, 0.012), 0.012, front ? '#7debff' : '#2b7f9c');
  }
  for (const [, i] of order) {
    const a = i * da + t + da * 0.045;
    const b = a + da * 0.91;
    const dock = i % 3 === 1;
    const y1 = dock ? HH * 0.74 : HH;
    const r1 = dock ? R1 - 0.03 : R1;
    const body = dock ? DARK : HULL;
    // pared interior (se ve en la mitad del fondo) o exterior (en la de delante)
    const rw = front ? r1 : R0;
    const wall = [at(a, rw, -y1), at(b, rw, -y1), at(b, rw, y1), at(a, rw, y1)];
    face(g, S, wall, front ? body : dock ? DARK : [120, 134, 160]);
    // cubierta: borde claro y pista oscura con celdas solares
    face(g, S, [at(a, R0, y1), at(b, R0, y1), at(b, r1, y1), at(a, r1, y1)], body);
    face(g, S, [at(a + 0.02, R0 + 0.045, y1), at(b - 0.02, R0 + 0.045, y1), at(b - 0.02, r1 - 0.04, y1), at(a + 0.02, r1 - 0.04, y1)], dock ? [70, 214, 240] : DECK, dock ? 0.75 : 0);
    const ww = b - a;
    if (dock) {
      // boca del muelle encendida
      if (front) face(g, S, [at(a + ww * 0.2, r1, -y1 * 0.5), at(b - ww * 0.2, r1, -y1 * 0.5), at(b - ww * 0.2, r1, y1 * 0.45), at(a + ww * 0.2, r1, y1 * 0.45)], [120, 236, 255], 0.9);
    } else {
      // dos filas de ventanas
      for (let k = 0; k < 4; k++) {
        for (const yy of [0.34, -0.28]) {
          if ((i * 7 + k * 5 + (yy > 0 ? 1 : 0)) % 4 === 0) continue; // luces apagadas
          const w0 = a + ww * (0.12 + k * 0.205);
          face(g, S, [at(w0, rw, HH * (yy - 0.16)), at(w0 + ww * 0.13, rw, HH * (yy - 0.16)), at(w0 + ww * 0.13, rw, HH * (yy + 0.16)), at(w0, rw, HH * (yy + 0.16))], (i + k) % 5 ? [255, 214, 138] : [150, 238, 255], front ? 1 : 0.7);
        }
      }
      // quilla
      if (front) line(g, S, at(a, R1, -HH), at(b, R1, -HH), 0.014, 'rgba(12,18,34,.8)');
    }
  }
}

// Aguja: perfil torneado de 14 caras (altura, radio, color, luz propia)
const PROFILE = [
  [-1.3, 0.012, HULL], [-0.98, 0.03, HULL], [-0.94, 0.07, DARK], [-0.72, 0.1, HULL], [-0.5, 0.2, HULL],
  [-0.46, 0.25, DARK], [-0.36, 0.27, HULL], [-0.24, 0.24, DARK], [-0.17, 0.15, [70, 220, 250], 0.95],
  [0.17, 0.15, DARK], [0.24, 0.25, HULL], [0.36, 0.29, DARK], [0.42, 0.24, HULL], [0.62, 0.17, DARK],
  [0.68, 0.13, HULL], [0.92, 0.07, DARK], [0.97, 0.035, HULL], [1.5, 0.008, HULL],
];
function spire(g, S) {
  const n = 14;
  for (let j = 0; j < PROFILE.length - 1; j++) {
    const [y0, r0, col, glow = 0] = PROFILE[j];
    const [y1, r1] = PROFILE[j + 1];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const b = ((i + 1) / n) * TAU;
      if (Math.sin((a + b) / 2) < -0.35 && y1 < 0.9) continue; // espalda
      // el reactor va enjaulado: barras oscuras entre ventanas de plasma
      face(g, S, [at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)], glow && i % 2 ? [26, 58, 92] : col, i % 2 ? glow * 0.3 : glow);
    }
    if (r1 < r0) face(g, S, Array.from({ length: n }, (_, i) => at((i / n) * TAU, r1, y1)), [150, 164, 190]);
  }
  // cubiertas habitadas: filas de ventanas en las dos coronas
  for (const [y, r, m] of [[0.3, 0.272, 9], [-0.41, 0.262, 9], [0.5, 0.215, 6], [-0.6, 0.156, 5]]) {
    for (let i = 0; i < m; i++) {
      if (i % 4 === 2) continue;
      const a = ((i + 0.5) / m) * Math.PI;
      face(g, S, [at(a - 0.07, r, y - 0.016), at(a + 0.07, r, y - 0.016), at(a + 0.07, r, y + 0.016), at(a - 0.07, r, y + 0.016)], i % 3 ? [255, 214, 138] : [150, 238, 255], 1);
    }
  }
}

// EL UMBRAL: gran arco vertical abierto por abajo, ancho en lo alto y afilado en las puntas.
// Por fuera, placas solares tornasoladas con filo de oro; por dentro, un riel de energía
const PHI = 0.42; // giro del arco respecto al frente: se le ve el canto
const GAP = 0.6; // medio ángulo abierto por abajo
const arc = (t, r, z = 0) => { // t −1..1 de punta a punta
  const a = Math.PI / 2 + t * (Math.PI - GAP);
  const x = Math.cos(a) * r;
  return [x * Math.cos(PHI) - z * Math.sin(PHI), Math.sin(a) * r, x * Math.sin(PHI) + z * Math.cos(PHI)];
};
const TIP = [arc(-1, 1.17), arc(1, 1.17)];
const wide = (t) => 0.05 + 0.2 * (1 - t * t) ** 0.8;
function gate(g, S) {
  const M = 40;
  const RI = 1.15;
  for (let i = 0; i < M; i++) {
    const t0 = (i / M) * 2 - 1;
    const t1 = t0 + 2 / M;
    const g1 = t1 - 0.012;
    const o0 = RI + wide(t0);
    const o1 = RI + wide(t1);
    const f = 1 - Math.abs(t0 + t1) / 2; // 0 en las puntas, 1 en lo alto
    // canto y cuerpo
    face(g, S, [arc(t0, RI, -0.09), arc(t1, RI, -0.09), arc(t1, RI, 0), arc(t0, RI, 0)], [96, 110, 140]);
    face(g, S, [arc(t0, RI, 0), arc(t1, RI, 0), arc(t1, o1, 0), arc(t0, o0, 0)], i % 5 ? HULL : [150, 164, 190]);
    // dos filas de celdas: violeta en las puntas, cian en lo alto
    for (let k = 0; k < 2; k++) {
      const lo = (t) => RI + 0.05 + (wide(t) - 0.075) * k * 0.52;
      const hi = (t) => RI + 0.05 + (wide(t) - 0.075) * (k * 0.52 + 0.47);
      if (wide(t0) < 0.1 || wide(t1) < 0.1) continue;
      const c = [118 - f * 80, 84 + f * 128, 236 + f * 14].map((v) => v * ((i + k) % 2 ? 1 : 0.76));
      face(g, S, [arc(t0 + 0.012, lo(t0), 0), arc(g1, lo(t1), 0), arc(g1, hi(t1), 0), arc(t0 + 0.012, hi(t0), 0)], c, 0.42);
    }
    line(g, S, arc(t0, o0), arc(t1, o1), 0.016, '#e9c46a');
    line(g, S, arc(t0, RI + 0.018), arc(t1, RI + 0.018), 0.022, i % 5 ? '#7debff' : '#1c3a5c');
  }
  // brazos que lo sujetan a la aguja
  for (const t of [-0.52, 0.52]) line(g, S, [0, 0.3, 0], arc(t, RI), 0.05, '#7a88a3');
  for (const t of [-0.52, 0.52]) line(g, S, [0, 0.31, 0], arc(t, RI), 0.016, '#dfe7f4');
}

// ─── Horneado ───────────────────────────────────────────────────────────────────────
const N = 32; // fotogramas de un octavo de vuelta
const COLS = 8;
const X = 1.31; // medio ancho del dibujo
const Y0 = -1.4; // arriba y abajo
const Y1 = 1.22;
let ST = null;
function kit(s) {
  if (ST && Math.abs(ST.s - s) < 0.5) return ST;
  const k = Math.max(1, Math.min(1.6, 56 / s)); // horneada algo mayor: nítida al inclinarla
  const S = s * k;
  const w = Math.ceil(S * X * 2) + 2;
  const h = Math.ceil(S * (Y1 - Y0)) + 2;
  // lo que no gira, una sola vez
  const still = canvas(w, h);
  const g = still.getContext('2d');
  g.translate(w / 2, 1 - Y0 * S);
  g.lineJoin = g.lineCap = 'round';
  gate(g, S);
  spire(g, S);
  const atlas = canvas(w * COLS, h * Math.ceil(N / COLS));
  const me = (ST = { s, k, S, w, h, still, atlas, ag: atlas.getContext('2d'), done: new Uint8Array(N) });
  for (let i = 0; i < N; i++) prep(`umbral${Math.round(s * 10)}:${i}`, () => ST === me && bake(me, i));
  return ST;
}
function bake(K, i) {
  if (K.done[i]) return;
  K.done[i] = 1;
  const g = K.ag;
  const x = (i % COLS) * K.w;
  const y = Math.floor(i / COLS) * K.h;
  const t = ((i / N) * TAU) / 8;
  g.save();
  g.translate(x + K.w / 2, y + 1 - Y0 * K.S);
  g.lineJoin = g.lineCap = 'round';
  ringHalf(g, K.S, t, false);
  g.drawImage(K.still, -K.w / 2, Y0 * K.S - 1);
  ringHalf(g, K.S, t, true);
  g.restore();
}
// Media onda de luz que sube por la aguja (solo la mitad que da la cara)
let WAVE = null;
function wave() {
  if (WAVE) return WAVE;
  WAVE = canvas(128, 64);
  const g = WAVE.getContext('2d');
  g.scale(1, SE);
  for (const [w, a] of [[20, 0.3], [10, 0.6], [4, 1]]) {
    const gr = g.createLinearGradient(8, 0, 120, 0);
    gr.addColorStop(0, 'rgba(125,235,255,0)');
    gr.addColorStop(0.5, `rgba(190,248,255,${a})`);
    gr.addColorStop(1, 'rgba(125,235,255,0)');
    g.strokeStyle = gr;
    g.lineWidth = w;
    g.beginPath();
    g.ellipse(64, 40, 52, 52, 0, 0, Math.PI);
    g.stroke();
  }
  return WAVE;
}
// Lanzadera vista desde arriba: flecha blindada con cabina cian (morro hacia +x)
let SHUTTLE = null;
function shuttle() {
  if (SHUTTLE) return SHUTTLE;
  SHUTTLE = canvas(64, 32);
  const g = SHUTTLE.getContext('2d');
  g.translate(32, 16);
  const poly = (col, ...p) => {
    g.fillStyle = col;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.fill();
  };
  poly('#5b6a88', 14, 0, -10, -13, -17, -13, -12, 0, -17, 13, -10, 13);
  poly('#dfe7f4', 28, 0, 8, -5, -14, -6, -14, 6, 8, 5);
  poly('#aab8d0', 28, 0, 8, 5, -14, 6, -14, 0);
  poly('#67e8f9', 17, 0, 8, -2.6, 2, 0, 8, 2.6);
  return SHUTTLE;
}

// ─── En partida ─────────────────────────────────────────────────────────────────────
const TRIP = 16; // s de cada viaje de la lanzadera
export function drawStation(ctx, x, y, s, rt, a, calm = false) {
  if (!(s > 1)) return;
  const K = kit(s);
  x += Math.cos(rt * 0.05) * s * 1.1; // deriva lenta
  y += Math.sin(rt * 0.05) * s * 0.5;
  const tilt = 0.2 + Math.sin(rt * 0.07) * 0.05;
  const cs = Math.cos(tilt);
  const sn = Math.sin(tilt);
  const i = Math.floor((((rt * 0.3 * 8) / TAU) % 1) * N) % N;
  bake(K, i);
  const u = 1 / K.k;
  ctx.save();
  ctx.transform(cs, sn, -sn, cs, x, y);
  ctx.globalAlpha = a;
  ctx.drawImage(K.atlas, (i % COLS) * K.w, Math.floor(i / COLS) * K.h, K.w, K.h, (-K.w / 2) * u, (Y0 * K.S - 1) * u, K.w * u, K.h * u);
  ctx.globalCompositeOperation = 'lighter';
  const dot = (col, lx, ly, r, k) => {
    ctx.globalAlpha = a * k;
    ctx.drawImage(lightDot(col, 0.3), lx - r, ly - r, r * 2, r * 2);
  };
  // reactor
  dot('#22d3ee', 0, 0, s * 0.42, 0.5 + 0.22 * Math.sin(rt * 1.7));
  // pulso: nace en el reactor, sube por la aguja y sale por la punta
  const p = (rt % 3.4) / 1.7;
  if (p < 1) {
    const yy = 0.1 + p * 1.25;
    const r = (0.34 - p * 0.24) * s * 1.23;
    ctx.globalAlpha = a * Math.sin(p * Math.PI) * 0.95;
    ctx.drawImage(wave(), -r, -yy * CE * s - r * 0.25, r * 2, r);
  } else if (p < 1.25) dot('#a5f3fc', 0, -1.5 * CE * s, s * 0.34, 1 - (p - 1) * 4);
  // chispa que recorre el riel del arco de punta a punta
  const e = ((rt * 0.16) % 1) * 2 - 1;
  const q = arc(e, 1.17);
  dot('#67e8f9', px(q) * s, py(q) * s, s * 0.2, Math.min(1, (1 - Math.abs(e)) * 5) * 0.9);
  // balizas en las dos puntas del arco
  if (rt % 2 < 0.35) dot('#38bdf8', px(TIP[1]) * s, py(TIP[1]) * s, s * 0.18, 0.95);
  else if ((rt + 1) % 2 < 0.35) dot('#fbbf24', px(TIP[0]) * s, py(TIP[0]) * s, s * 0.18, 0.95);
  ctx.restore();

  // lanzadera: sale de un muelle, da una curva amplia y vuelve a entrar
  const t = (rt % TRIP) / TRIP;
  if (!calm && t < 0.8) {
    const h = (t / 0.8) * TAU;
    const w = -2.3;
    const pos = (v) => [Math.sin(v / 2) * Math.cos(w + v * 0.16) * 3.1, 0.2 + Math.sin(v / 2) * Math.sin(w + v * 0.16) * 2.4 + Math.sin(v) * 0.7];
    const [ax, ay] = pos(h);
    const [bx, by] = pos(h + 0.05);
    const ang = Math.atan2(by - ay, bx - ax);
    const near = Math.sin(h / 2);
    const z = s * (0.09 + near * 0.05);
    ctx.save();
    ctx.translate(x + ax * s, y + ay * s);
    ctx.rotate(ang);
    ctx.globalAlpha = a * Math.min(1, near * 5);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(lightDot('#38bdf8', 0.25), -z * 5, -z * 0.55, z * 5.4, z * 1.1); // estela
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(shuttle(), -z * 1.5, -z * 0.75, z * 3, z * 1.5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
onRebake(() => { ST = WAVE = SHUTTLE = null; });
