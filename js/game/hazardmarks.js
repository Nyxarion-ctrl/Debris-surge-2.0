// INDICADORES DE PELIGRO: la "visión" de la nave marcando lo que puede dañarla.
//
// Tres amenazas, tres colores que no cambian nunca (se leen al instante):
//   meteoro   ámbar  · retícula + trayectoria hasta el punto de impacto en el planeta
//   tóxico    ácido  · retícula + símbolo de riesgo biológico (no tocar)
//   inestable rojo   · mecha segmentada que se consume + radio de explosión (se puede empujar:
//                      su peligro es el estallido, por eso no lleva la retícula de «no tocar»)
//   casco/núcleo que cae · espiral hasta el punto de impacto en el planeta
// La FORMA de la retícula es la de la nave equipada (su sistema de visión): Recon usa
// escuadras, Titan corchetes militares, Chrono un dial… y los puntos de fijación llevan el
// color de la nave. Al acercarse la nave, la retícula se cierra y deja de girar: "fijado".
//
// Sin saturar: solo los 3 peligros más urgentes (cerca de la nave, impacto en < 3 s o mecha
// casi agotada) llevan el aviso completo; el resto, un anillo fino de su color. El símbolo
// aparece al llegar un peligro o al acercarse, y con la habilidad activa todo se atenúa.
//
// Legibilidad sobre cualquier fondo o diseño: cada trazo se dibuja dos veces, primero un
// contorno oscuro ancho y encima el color (igual que la señalética real).
// Fuera de pantalla, un chevrón en el borde avisa por dónde entra un meteoro.
import { BALANCE as B } from '../config/balance.js';
import { TAU } from './physics.js';

const GEO = B.geo;
let PR = GEO.planetR; // radio actual del planeta (G.planetR), se fija en cada dibujado
let RI = GEO.ringIn; // borde interior del anillo (G.ringIn), ídem
const THREAT = {
  meteor: { c: '#fb923c', hi: '#fed7aa' },
  toxic: { c: '#a3e635', hi: '#ecfccb' },
  unstable: { c: '#f43f5e', hi: '#fecdd3' },
};
const INK = 'rgba(2,6,23,.78)'; // contorno oscuro bajo cada trazo

// Visión por modelo de nave: forma de la retícula y velocidad de giro en reposo
const VISION = {
  recon: { kind: 'brackets', spin: 0 },
  phantom: { kind: 'diamond', spin: 0.6 },
  volt: { kind: 'hexjag', spin: 1.2 },
  nova: { kind: 'sun', spin: 0.5 },
  titan: { kind: 'lock', spin: 0 },
  aurora: { kind: 'tri', spin: 0.9 },
  warden: { kind: 'hex', spin: 0.7 },
  chrono: { kind: 'dial', spin: 0 },
  quantum: { kind: 'orbit', spin: 1 },
  seraph: { kind: 'star', spin: 0.4 },
};

export function threatOf(d) {
  if (d.type.fuse) return 'unstable';
  if (d.type.group === 'meteor' || (d.ballistic && !d.type.heavy && !d.spit)) return 'meteor';
  if (d.type.group === 'toxic') return 'toxic';
  return null;
}

// ─── Formas de retícula (en mundo, centro 0,0 tras translate/rotate) ──────────────
function reticle(g, kind, R) {
  g.beginPath();
  switch (kind) {
    case 'brackets': { // cuatro escuadras
      const l = R * 0.42;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        g.moveTo(sx * R, sy * (R - l));
        g.lineTo(sx * R, sy * R);
        g.lineTo(sx * (R - l), sy * R);
      }
      break;
    }
    case 'lock': { // corchetes militares + marcas de mira hacia dentro
      const l = R * 0.5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        g.moveTo(sx * R, sy * (R - l));
        g.lineTo(sx * R, sy * R);
        g.lineTo(sx * (R - l), sy * R);
      }
      for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        g.moveTo(x * R * 1.14, y * R * 1.14);
        g.lineTo(x * R * 0.8, y * R * 0.8);
      }
      break;
    }
    case 'diamond': { // rombo fino con huecos en los vértices
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const b = ((i + 1) / 4) * TAU;
        const ax = Math.cos(a) * R * 1.15;
        const ay = Math.sin(a) * R * 1.15;
        const bx = Math.cos(b) * R * 1.15;
        const by = Math.sin(b) * R * 1.15;
        g.moveTo(ax + (bx - ax) * 0.18, ay + (by - ay) * 0.18);
        g.lineTo(ax + (bx - ax) * 0.82, ay + (by - ay) * 0.82);
      }
      break;
    }
    case 'hex':
    case 'hexjag': { // hexágono en segmentos (hexjag: con púas eléctricas)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const b = ((i + 1) / 6) * TAU;
        const ax = Math.cos(a) * R;
        const ay = Math.sin(a) * R;
        const bx = Math.cos(b) * R;
        const by = Math.sin(b) * R;
        g.moveTo(ax + (bx - ax) * 0.15, ay + (by - ay) * 0.15);
        g.lineTo(ax + (bx - ax) * 0.85, ay + (by - ay) * 0.85);
        if (kind === 'hexjag' && i % 2 === 0) {
          g.moveTo(ax, ay);
          g.lineTo(ax * 1.28, ay * 1.28);
        }
      }
      break;
    }
    case 'sun': { // corona: arcos con 8 rayos cortos
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.25;
        g.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        g.arc(0, 0, R, a, a + 1.0);
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        g.moveTo(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12);
        g.lineTo(Math.cos(a) * R * 1.24, Math.sin(a) * R * 1.24);
      }
      break;
    }
    case 'tri': { // triángulo de prisma con vértices abiertos
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU - Math.PI / 2;
        const b = ((i + 1) / 3) * TAU - Math.PI / 2;
        const ax = Math.cos(a) * R * 1.05;
        const ay = Math.sin(a) * R * 1.05;
        const bx = Math.cos(b) * R * 1.05;
        const by = Math.sin(b) * R * 1.05;
        g.moveTo(ax + (bx - ax) * 0.12, ay + (by - ay) * 0.12);
        g.lineTo(ax + (bx - ax) * 0.88, ay + (by - ay) * 0.88);
      }
      break;
    }
    case 'dial': { // esfera de reloj: cuatro arcos y 12 marcas (4 largas)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.22;
        g.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        g.arc(0, 0, R, a, a + 1.12);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const r0 = i % 3 ? R * 1.08 : R * 1.02;
        const r1 = i % 3 ? R * 1.14 : R * 1.24;
        g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      break;
    }
    case 'orbit': { // dos órbitas inclinadas, cada una con un hueco
      for (const tilt of [0.5, -0.5]) {
        const a0 = tilt > 0 ? 0.2 : Math.PI + 0.2;
        const ex = Math.cos(a0) * R;
        const ey = Math.sin(a0) * R * 0.46;
        g.moveTo(ex * Math.cos(tilt) - ey * Math.sin(tilt), ex * Math.sin(tilt) + ey * Math.cos(tilt));
        g.ellipse(0, 0, R * 1.0, R * 0.46, tilt, a0, a0 + TAU - 0.4);
      }
      break;
    }
    case 'star': { // halo con cuatro puntas de estrella
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.35;
        g.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        g.arc(0, 0, R, a, a + 0.87);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const c = Math.cos(a);
        const s = Math.sin(a);
        g.moveTo(c * R * 1.1 - s * R * 0.09, s * R * 1.1 + c * R * 0.09);
        g.lineTo(c * R * 1.3, s * R * 1.3);
        g.lineTo(c * R * 1.1 + s * R * 0.09, s * R * 1.1 - c * R * 0.09);
      }
      break;
    }
  }
}

// Trazo legible: contorno oscuro + color
function inked(g, col, w, alpha) {
  g.globalAlpha = alpha * 0.85;
  g.strokeStyle = INK;
  g.lineWidth = w * 2.6;
  g.stroke();
  g.globalAlpha = alpha;
  g.strokeStyle = col;
  g.lineWidth = w;
  g.stroke();
}

// ─── Símbolos de amenaza (chip con fondo oscuro, siempre derecho) ─────────────────
function chip(g, kind, x, y, t, col, alpha, lw) {
  g.globalAlpha = alpha;
  g.fillStyle = INK;
  g.beginPath();
  g.arc(x, y, t * 1.18, 0, TAU);
  g.fill();
  g.strokeStyle = col;
  g.lineWidth = lw * 1.1;
  g.stroke();
  g.fillStyle = col;
  g.strokeStyle = col;
  if (kind === 'meteor') {
    // cometa: cabeza y tres colas en diagonal
    g.beginPath();
    g.arc(x + t * 0.32, y + t * 0.32, t * 0.3, 0, TAU);
    g.fill();
    g.lineWidth = lw * 1.2;
    g.lineCap = 'round';
    g.beginPath();
    for (const o of [-0.26, 0, 0.26]) {
      g.moveTo(x + t * (0.08 + o), y + t * (0.08 - o));
      g.lineTo(x - t * (0.62 - o * 0.5), y - t * (0.62 + o * 0.5));
    }
    g.stroke();
    g.lineCap = 'butt';
  } else if (kind === 'toxic') {
    // riesgo biológico simplificado: tres lóbulos alrededor de un anillo
    g.beginPath(); // los tres lóbulos en un solo relleno
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU - Math.PI / 2;
      const lx = x + Math.cos(a) * t * 0.42;
      const ly = y + Math.sin(a) * t * 0.42;
      g.moveTo(lx + t * 0.27, ly);
      g.arc(lx, ly, t * 0.27, 0, TAU);
    }
    g.fill();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(x, y, t * 0.2, 0, TAU);
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, t * 0.1, 0, TAU);
    g.fill();
  } else {
    // inestable: estallido (8 puntas). Su peligro es la explosión, no el contacto
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU - Math.PI / 2;
      const r = i % 2 ? t * 0.3 : t * (i % 4 ? 0.62 : 0.78);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(x, y, t * 0.14, 0, TAU);
    g.fill();
  }
}

// El símbolo se pinta UNA vez por amenaza, a la resolución de pantalla, y luego es una sola
// imagen (antes 4–5 órdenes por símbolo y fotograma). Mismo dibujo.
const CHIPS = new Map();
const CHIP_BOX = 1.4; // media caja, en tamaños de símbolo
function drawChip(g, kind, x, y, t, col, alpha, lw, ppu) {
  const q = Math.ceil(t * ppu * 1.15); // px del símbolo (el latido lo agranda un poco)
  const key = `${kind}${col}`;
  let c = CHIPS.get(key);
  if (!c || Math.abs(c.q - q) > 3) {
    c = document.createElement('canvas');
    c.q = q;
    c.width = c.height = Math.ceil(q * CHIP_BOX * 2);
    const k = c.getContext('2d');
    k.setTransform(q, 0, 0, q, c.width / 2, c.width / 2);
    chip(k, kind, 0, 0, 1, col, 1, lw / t);
    CHIPS.set(key, c);
  }
  g.globalAlpha = alpha;
  const h = (c.width / 2 / c.q) * t;
  g.drawImage(c, x - h, y - h, h * 2, h * 2);
}

// ─── Dibujo principal (llamado desde el renderer, en coordenadas de mundo) ──────────
// view = { G, world, toScreen(x,y) → [px,py] en px de dispositivo, cw, ch }
// Cuántos peligros reciben el aviso completo a la vez (el resto, un anillo fino)
const FOCUS = 3;
const CHIP_NEW = 2.5; // s que el símbolo se muestra al aparecer un peligro
const list = [];
const RINGS = { meteor: 0, toxic: 0, unstable: 0 }; // anillos finos por color (un trazo por color)

// Tiempo hasta el impacto en el planeta (s) o Infinity si no va a chocar
function impactTime(d) {
  if (!d.ballistic) return Infinity;
  const v = Math.hypot(d.vx, d.vy) || 1;
  const ux = d.vx / v;
  const uy = d.vy / v;
  const b = d.x * ux + d.y * uy;
  const disc = b * b - (d.x * d.x + d.y * d.y - PR * PR);
  if (b > 0 || disc < 0) return Infinity;
  return (-b - Math.sqrt(disc)) / v;
}

export function drawHazardMarks(g, view, rt, lw) {
  const { G } = view;
  PR = G.planetR ?? GEO.planetR;
  RI = G.ringIn ?? GEO.ringIn;
  const sk = G.skin;
  const vis = VISION[sk?.model] ?? VISION.recon;
  const acc = sk?.colors?.a ?? '#22d3ee';
  const sx = G.sat.x;
  const sy = G.sat.y;
  const reach = (G.fieldR || 0.1) * 2.6;
  // con la habilidad activa las retículas se atenúan (no se confunden con su efecto)
  const dim = G.ability ? 0.4 : 1;
  const offscreen = [];
  // 1) urgencia de cada peligro visible
  list.length = 0;
  for (const d of G.debris) {
    if (d.dead || d.state === 'expelled' || d.state === 'absorbing') continue;
    const kind = threatOf(d);
    if (!kind) continue;
    if (d.mkSeed !== d.seed) {
      d.mkSeed = d.seed;
      d.mkT = rt;
    }
    const [px, py] = view.toScreen(d.x, d.y);
    if (px < 0 || py < 0 || px > view.cw || py > view.ch) {
      offscreen.push([px, py, THREAT[kind].c, 0.5 + 0.5 * Math.sin(rt * 6 + d.seed * 6)]);
      continue;
    }
    const dist = Math.hypot(d.x - sx, d.y - sy);
    let u = Math.max(0, 1 - dist / 0.4); // cerca de la nave
    if (kind === 'meteor') u = Math.max(u, 1 - impactTime(d) / 3); // impacto en < 3 s
    else if (kind === 'unstable') u = Math.max(u * 0.9, (1 - d.fuse / B.unstable.fuse) * 0.8);
    list.push({ d, kind, dist, u });
  }
  list.sort((p, q) => q.u - p.u);
  view.world();
  // 0) Lo pesado que va a caer al planeta: trayectoria hasta el punto de impacto
  for (const d of G.debris) {
    if (!d.type.heavy || d.dead) continue;
    // casco que viene DIRECTO al planeta: su recta hasta el impacto, en su color
    if (d.ballistic && (d.state === 'orbit' || d.state === 'incoming')) meteorPath(g, d, { c: FALL_COL[d.type.id] ?? FALL_COL.hulk }, rt, lw, 0.6);
    else if (d.state === 'orbit') fallPath(g, d, rt, lw);
  }
  // 2) los no prioritarios primero (debajo): anillo fino del color del peligro.
  //    Todos los anillos de un mismo color van en UN solo trazo (contorno + color): con
  //    decenas de peligros eran dos trazos por pieza, ahora dos por color. Mismo dibujo.
  for (const k in RINGS) RINGS[k] = 0;
  for (let i = list.length - 1; i >= FOCUS; i--) {
    const { d, kind } = list[i];
    const T = THREAT[kind];
    const R = Math.min(d.r * 1.25 + 0.004, 0.026);
    if (kind === 'unstable' && d.state === 'orbit') fuse(g, d, T, rt, lw, sx, sy, R, false);
    else RINGS[kind]++;
  }
  for (const kind in RINGS) {
    if (!RINGS[kind]) continue;
    g.beginPath();
    for (let i = list.length - 1; i >= FOCUS; i--) {
      const { d } = list[i];
      if (list[i].kind !== kind || (kind === 'unstable' && d.state === 'orbit')) continue;
      const R = Math.min(d.r * 1.25 + 0.004, 0.026);
      g.moveTo(d.x + R, d.y);
      g.arc(d.x, d.y, R, 0, TAU);
    }
    inked(g, THREAT[kind].c, lw * 0.9, 0.5 * dim);
  }
  // 3) los prioritarios: aviso completo con la visión de la nave
  for (let i = Math.min(FOCUS, list.length) - 1; i >= 0; i--) {
    const { d, kind, dist } = list[i];
    const T = THREAT[kind];
    const near = Math.max(0, Math.min(1, 1 - dist / reach));
    const lock = near * near * (3 - 2 * near); // suave
    const beat = 0.5 + 0.5 * Math.sin(rt * (2.2 + near * 7) + d.seed * 6);
    view.world();
    // Meteoro: trayectoria hasta el impacto en el planeta
    if (kind === 'meteor' && d.ballistic) meteorPath(g, d, T, rt, lw, near);
    // Retícula compacta con la visión de la nave: se cierra y se detiene al fijar
    const R = Math.min(d.r * 1.3 + 0.005, 0.032) * (1.25 - 0.25 * lock);
    // Inestable: se puede empujar sin daño; lo peligroso es su estallido. Por eso no lleva la
    // retícula de «no tocar»: solo la mecha que se consume, el radio de la explosión cuando la
    // nave está cerca y el símbolo de estallido
    if (kind === 'unstable') {
      if (d.state === 'orbit') fuse(g, d, T, rt, lw, sx, sy, R * 0.86, true);
      view.world();
      const t = 0.0062 * G.ES * (1 + 0.1 * beat + 0.12 * near);
      const fresh = Math.max(0, 1 - (rt - d.mkT) / CHIP_NEW);
      const show = Math.max(fresh, Math.min(1, near * 2.5), 1 - d.fuse / B.unstable.fuse > 0.6 ? 1 : 0);
      const off = R * 1.15 + t * 1.3;
      if (show > 0.02) drawChip(g, kind, d.x + off * 0.74, d.y - off * 0.74, t, T.c, Math.min(1, 0.75 + 0.25 * near) * show * dim, lw, G.S * G.dpr);
      continue;
    }
    const rot = vis.spin ? (rt * vis.spin + d.seed * TAU) * (1 - lock) : 0;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    view.world();
    g.transform(c, s, -s, c, d.x, d.y);
    reticle(g, vis.kind, R);
    inked(g, T.c, lw * (1.1 + lock * 0.8), Math.min(1, 0.6 + 0.2 * beat + 0.3 * near) * dim);
    // puntos de fijación con el color de la nave (aparecen al acercarse)
    if (lock > 0.05) {
      g.globalAlpha = lock * dim;
      g.fillStyle = acc;
      g.beginPath(); // los dos puntos en un solo relleno
      for (let k = 0; k < 2; k++) {
        const a = Math.PI / 4 + k * Math.PI;
        const px = Math.cos(a) * R * 0.62;
        const py = Math.sin(a) * R * 0.62;
        g.moveTo(px + lw * 1.5, py);
        g.arc(px, py, lw * 1.5, 0, TAU);
      }
      g.fill();
    }
    view.world();
    // símbolo: solo al aparecer el peligro o cuando la nave se le acerca
    const fresh = Math.max(0, 1 - (rt - d.mkT) / CHIP_NEW);
    const show = Math.max(fresh, Math.min(1, near * 2.5));
    if (show > 0.02) {
      const t = 0.0062 * G.ES * (1 + 0.1 * beat + 0.12 * near);
      const off = R * 1.25 + t * 1.3;
      drawChip(g, kind, d.x + off * 0.74, d.y - off * 0.74, t, T.c, Math.min(1, 0.75 + 0.25 * near) * show * dim, lw, G.S * G.dpr);
    }
  }
  g.globalAlpha = 1;
  if (offscreen.length) edgeChevrons(g, view, offscreen, rt);
  view.world();
}

// Casco pesado o núcleo que cae: su órbita decae en espiral. Si el impacto llega en menos de
// ~5 s se dibuja el tramo de espiral que le queda y el punto de impacto en el planeta (en el
// color de su familia). Su peligro es para el planeta, no para la nave.
const FALL_COL = { hulk: '#c084fc', unstable: '#fb7185' };
function fallPath(g, d, rt, lw) {
  const r = Math.hypot(d.x, d.y) || 1e-6;
  const vr = (d.x * d.vx + d.y * d.vy) / r;
  if (vr >= -0.002 || r > RI * 1.3) return;
  const rImp = PR + d.r * 0.5;
  const tImp = (r - rImp) / -vr;
  if (tImp > 5 || tImp <= 0) return;
  const w = (d.x * d.vy - d.y * d.vx) / (r * r); // velocidad angular actual
  const th0 = Math.atan2(d.y, d.x);
  // la velocidad angular crece al bajar (órbita más cerrada): se aproxima con la media
  const thImp = th0 + w * tImp * (1 + 0.5 * (r / rImp - 1));
  const col = FALL_COL[d.type.id] ?? FALL_COL.hulk;
  const urg = 1 - tImp / 5;
  const N = 28;
  g.beginPath();
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const rr = r + (rImp - r) * k;
    const th = th0 + (thImp - th0) * k;
    if (i) g.lineTo(Math.cos(th) * rr, Math.sin(th) * rr);
    else g.moveTo(Math.cos(th) * (r - d.r * 0.9), Math.sin(th) * (r - d.r * 0.9));
  }
  g.globalAlpha = 0.6;
  g.strokeStyle = INK;
  g.lineWidth = lw * 3.2;
  g.stroke();
  g.setLineDash([0.009, 0.008]);
  g.lineDashOffset = -rt * 0.04;
  g.globalAlpha = 0.45 + 0.45 * urg;
  g.strokeStyle = col;
  g.lineWidth = lw * 1.4;
  g.stroke();
  g.setLineDash([]);
  // impacto: arco en la superficie y cruz que late más rápido cuanto más cerca
  const ix = Math.cos(thImp) * PR;
  const iy = Math.sin(thImp) * PR;
  const p = 0.5 + 0.5 * Math.sin(rt * (5 + urg * 8));
  g.beginPath();
  g.arc(0, 0, PR * 1.04, thImp - 0.34, thImp + 0.34);
  g.globalAlpha = 0.8;
  g.strokeStyle = INK;
  g.lineWidth = lw * 4;
  g.stroke();
  g.globalAlpha = 0.5 + 0.5 * p;
  g.strokeStyle = col;
  g.lineWidth = lw * 2;
  g.stroke();
  const k = 0.006;
  g.beginPath();
  g.moveTo(ix - k, iy - k);
  g.lineTo(ix + k, iy + k);
  g.moveTo(ix + k, iy - k);
  g.lineTo(ix - k, iy + k);
  inked(g, '#f5f3ff', lw * 1.4, 0.6 + 0.4 * p);
  g.globalAlpha = 1;
}

function meteorPath(g, d, T, rt, lw, near) {
  const v = Math.hypot(d.vx, d.vy) || 1;
  const ux = d.vx / v;
  const uy = d.vy / v;
  // ¿la trayectoria cruza el planeta? (rayo contra círculo)
  const b = d.x * ux + d.y * uy;
  const cc = d.x * d.x + d.y * d.y - PR * PR;
  const disc = b * b - cc;
  if (b > 0) return; // se aleja
  if (disc < 0) {
    // pasa de largo (rasante o cruzado): solo un tramo tenue de su recta, sin punto de
    // impacto, para leer por dónde cruzará el anillo
    const L = Math.min(0.5, -b + 0.15);
    g.beginPath();
    g.moveTo(d.x + ux * d.r * 1.8, d.y + uy * d.r * 1.8);
    g.lineTo(d.x + ux * L, d.y + uy * L);
    g.setLineDash([0.006, 0.012]);
    g.lineDashOffset = -rt * 0.05;
    g.globalAlpha = 0.3 + 0.15 * near;
    g.strokeStyle = T.c;
    g.lineWidth = lw * 1.1;
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
    return;
  }
  const s = -b - Math.sqrt(disc);
  const ix = d.x + ux * s;
  const iy = d.y + uy * s;
  const x0 = d.x + ux * d.r * 1.8;
  const y0 = d.y + uy * d.r * 1.8;
  const a = 0.55 + 0.25 * near;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(ix, iy);
  g.globalAlpha = a * 0.7;
  g.strokeStyle = INK;
  g.lineWidth = lw * 3.4;
  g.stroke();
  // guiones que avanzan hacia el planeta
  g.setLineDash([0.011, 0.009]);
  g.lineDashOffset = -rt * 0.05;
  g.globalAlpha = a;
  g.strokeStyle = T.c;
  g.lineWidth = lw * 1.4;
  g.stroke();
  g.setLineDash([]);
  // punto de impacto: arco sobre la superficie y cruz que late
  const ang = Math.atan2(iy, ix);
  const p = 0.5 + 0.5 * Math.sin(rt * 9);
  g.beginPath();
  g.arc(0, 0, PR * 1.04, ang - 0.32, ang + 0.32);
  g.globalAlpha = 0.8;
  g.strokeStyle = INK;
  g.lineWidth = lw * 4;
  g.stroke();
  g.globalAlpha = 0.55 + 0.45 * p;
  g.strokeStyle = T.c;
  g.lineWidth = lw * 2;
  g.stroke();
  const k = 0.006;
  g.beginPath();
  g.moveTo(ix - k, iy - k);
  g.lineTo(ix + k, iy + k);
  g.moveTo(ix + k, iy - k);
  g.lineTo(ix - k, iy + k);
  inked(g, T.hi, lw * 1.4, 0.6 + 0.4 * p);
}

function fuse(g, d, T, rt, lw, sx, sy, R, focus) {
  const f = Math.max(0, d.fuse / B.unstable.fuse);
  const N = 12;
  const lit = Math.ceil(f * N);
  const crit = f < 0.3;
  const blink = crit ? 0.55 + 0.45 * Math.sin(rt * 22) : 1;
  // mecha: 12 segmentos que se apagan; amarillo → rojo según se consume
  const col = f > 0.6 ? '#facc15' : f > 0.3 ? '#fb923c' : T.c;
  g.lineCap = 'butt';
  // Todos los segmentos encendidos en UN trazado (contorno + color) y los apagados en otro:
  // antes cada segmento era su propio trazo (hasta 24 órdenes por núcleo), ahora 3. Mismo dibujo.
  const seg = (from, to) => {
    g.beginPath();
    for (let i = from; i < to; i++) {
      const a = -Math.PI / 2 + (i / N) * TAU + 0.05;
      g.moveTo(d.x + Math.cos(a) * R, d.y + Math.sin(a) * R);
      g.arc(d.x, d.y, R, a, a + TAU / N - 0.1);
    }
  };
  if (lit > 0) {
    seg(0, lit);
    inked(g, col, lw * 2.2, blink);
  }
  if (lit < N) {
    seg(lit, N);
    g.globalAlpha = 0.35;
    g.strokeStyle = INK;
    g.lineWidth = lw * 2.2;
    g.stroke();
  }
  // radio de explosión: solo si la nave está cerca y queda poca mecha (no llena la órbita)
  const BR = B.unstable.r;
  const ds = Math.hypot(sx - d.x, sy - d.y);
  if (focus && f < 0.4 && ds < BR * 1.3) {
    const inside = ds < BR;
    g.beginPath();
    g.arc(d.x, d.y, BR, 0, TAU);
    g.setLineDash([0.008, 0.012]);
    g.lineDashOffset = rt * 0.03;
    g.globalAlpha = (inside ? 0.7 : 0.3) * blink;
    g.strokeStyle = T.c;
    g.lineWidth = lw * (inside ? 1.8 : 1.1);
    g.stroke();
    g.setLineDash([]);
    if (inside) {
      g.globalAlpha = 0.06 * blink;
      g.fillStyle = T.c;
      g.fill();
    }
  }
}

// Chevrones en el borde de la pantalla hacia lo que viene de fuera
function edgeChevrons(g, view, list, rt) {
  const { cw, ch, G } = view;
  const m = 26 * G.dpr; // margen
  const cx = cw / 2;
  const cy = ch / 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // Todos los contornos van en UN trazado y los rellenos en uno por color: antes eran dos
  // órdenes de dibujo por flecha, y con varios peligros fuera de pantalla se juntaban veinte.
  const byCol = new Map();
  g.beginPath();
  for (const [px, py, col, beat] of list) {
    const dx = px - cx;
    const dy = py - cy;
    const k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
    const x = cx + dx * k;
    const y = cy + dy * k;
    const a = Math.atan2(dy, dx);
    const s = (9 + 2 * beat) * G.dpr;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const pts = [];
    for (const [ux, uy] of [[s, 0], [-s * 0.6, -s * 0.75], [-s * 0.25, 0], [-s * 0.6, s * 0.75]]) {
      pts.push(x + ux * c - uy * sn, y + ux * sn + uy * c);
    }
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < 8; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    let arr = byCol.get(col);
    if (!arr) byCol.set(col, (arr = []));
    arr.push(pts);
  }
  if (!byCol.size) return;
  g.globalAlpha = 0.85;
  g.lineWidth = 4 * G.dpr;
  g.strokeStyle = INK;
  g.stroke();
  g.globalAlpha = 0.7 + 0.3 * Math.sin(rt * 12);
  for (const [col, polys] of byCol) {
    g.beginPath();
    for (const pts of polys) {
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < 8; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.closePath();
    }
    g.fillStyle = col;
    g.fill();
  }
  g.globalAlpha = 1;
}
