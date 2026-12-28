// Modelos de las 10 unidades del hangar (arte estático, pre-renderizado una vez por tamaño).
// Unidad: 1 = radio de colisión de la nave (igual para todas: el juego es justo), pero cada
// modelo tiene su propia silueta, proporciones, motores, luces y puntos de daño.
// Las partes animadas (llamas, luces, auras, rotores…) se dibujan en js/game/ship.js.
import { reconDraw, SPLIT } from './recon.js';
import { chronoDraw, chronoUnder } from './chrono.js';
import { titanDraw } from './titan.js';
import { phantomDraw } from './phantom.js';
import { voltDraw } from './volt.js';
import { wardenDraw, WARDEN_PX } from './warden.js';
import { novaDraw } from './nova.js';
import { quantumDraw } from './quantum.js';
import { baked } from '../../core/baked.js';
import { rgba, tintCanvas } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';

// =====================================================================================
//  Utilidades compartidas por los modelos nuevos
// =====================================================================================
function path(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}
function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
function rad(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
function seam(g, pts, color, w) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}
function disc(g, x, y, r, fill) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = fill;
  g.fill();
}

// =====================================================================================
//  GOLDEN TITAN · torretas (el dibujo está en art/titan.js): x, y, tamaño, topes de giro
// =====================================================================================
export const TITAN_GUNS = [
  [0, 0.45, 0.78, -2.3, 2.3], // dorsal trasera (se dibuja primero: queda debajo)
  [0, -0.1, 0.86, -2.6, 2.6], // dorsal delantera
  [-1.34, -0.66, 0.82, -1.95, 0.6], // espolón izquierdo
  [1.34, -0.66, 0.82, -0.6, 1.95], // espolón derecho
];

// =====================================================================================
//  AURORA PRISM · entidad de cristal vivo: prisma central facetado y dos esquirlas gemelas
// =====================================================================================
function auroraShard(g, c, x, y, w, h, t) {
  const pts = [x, y - h, x + w, y - h * 0.15, x + w * 0.6, y + h * 0.75, x, y + h, x - w * 0.6, y + h * 0.75, x - w, y - h * 0.15];
  path(g, pts);
  g.fillStyle = lin(g, x - w, y - h, x + w, y + h, [[0, '#f0fdfa'], [0.3, rgba(c.a, 0.9)], [0.65, rgba(c.b, 0.85)], [1, '#1e1b4b']]);
  g.fill();
  // Refracción interna: líneas de luz que cruzan el cristal
  g.save();
  path(g, pts);
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 0.02;
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    g.moveTo(x - w, y - h * 0.6 + k * h * 0.35);
    g.lineTo(x + w, y - h * 0.9 + k * h * 0.4);
  }
  g.stroke();
  const cols = ['#fde68a', '#a5b4fc', '#f9a8d4'];
  cols.forEach((col, k) => {
    g.strokeStyle = rgba(col, 0.45);
    g.lineWidth = 0.04;
    g.beginPath();
    g.moveTo(x - w * 0.2 + k * 0.08, y - h);
    g.lineTo(x + w * 0.5 - k * 0.1, y + h);
    g.stroke();
  });
  g.restore();
  g.fillStyle = `rgba(255,255,255,${0.2 * t})`;
  path(g, [x, y - h, x + w, y - h * 0.15, x, y + h * 0.1]);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)';
  path(g, [x, y + h * 0.1, x + w * 0.6, y + h * 0.75, x, y + h]);
  g.fill();
  // Tallado: aristas de las facetas desde la punta y la base (como una gema real)
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.lineWidth = 0.014;
  g.beginPath();
  for (const [px, py] of [[x + w, y - h * 0.15], [x - w, y - h * 0.15], [x + w * 0.6, y + h * 0.75], [x - w * 0.6, y + h * 0.75]]) {
    g.moveTo(x, y - h * 0.35);
    g.lineTo(px, py);
  }
  g.moveTo(x - w * 0.45, y - h * 0.62);
  g.lineTo(x, y - h * 0.35);
  g.lineTo(x + w * 0.45, y - h * 0.62);
  g.stroke();
  path(g, pts);
  g.strokeStyle = 'rgba(240,253,250,.9)';
  g.lineWidth = 0.04;
  g.stroke();
  seam(g, [x, y - h, x, y + h], 'rgba(255,255,255,.35)', 0.02);
  // Cintura de luz (no hay metal: es una entidad): una arista brillante que ciñe el cristal
  // y tres focos de luz donde se concentra su energía
  const bw = w * 0.96;
  const by = y - h * 0.15;
  g.lineCap = 'round';
  g.strokeStyle = rgba(c.a, 0.35);
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(x - bw, by);
  g.lineTo(x + bw, by);
  g.stroke();
  g.strokeStyle = 'rgba(240,253,250,.9)';
  g.lineWidth = 0.016;
  g.stroke();
  g.lineCap = 'butt';
  for (let k = -1; k <= 1; k++) {
    disc(g, x + k * bw * 0.55, by, 0.034, rgba(k ? c.b : c.a, 0.55));
    disc(g, x + k * bw * 0.55, by, 0.014, '#ffffff');
  }
}
// AURORA PRISM: una ENTIDAD de cristal vivo, sin nada fabricado. El prisma central crece de
// un racimo de cristales (su raíz, que acaba en una espina hacia abajo); las dos esquirlas
// laterales flotan sueltas, unidas al prisma solo por hilos de luz. Lo vivo (la luz que
// corre por los hilos y sube por el prisma, el latido del corazón y la respiración de las
// esquirlas) va en ship.js · LIVE.aurora; aquí todo es estático y se hornea una vez.
export const AURORA_LINK = [
  [0.4, -0.24, 0.66, -0.5, 0.98, -0.22], // hilo superior: cintura del prisma → esquirla (×s en x)
  [0.36, 0.5, 0.66, 0.66, 0.96, 0.5], // hilo inferior: base del prisma → pie de la esquirla
];
// Cristal pequeño del racimo (hexagonal alargado, con su faceta de luz y arista blanca)
function auroraGem(g, c, x, y, w, h, rot, col) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  const pts = [0, -h, w, -h * 0.35, w * 0.7, h * 0.6, 0, h, -w * 0.7, h * 0.6, -w, -h * 0.35];
  path(g, pts);
  g.fillStyle = lin(g, -w, -h, w, h, [[0, '#f0fdfa'], [0.35, rgba(col, 0.9)], [1, '#1e1b4b']]);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)';
  path(g, [0, -h, w, -h * 0.35, 0, h * 0.05]);
  g.fill();
  path(g, pts);
  g.strokeStyle = 'rgba(240,253,250,.85)';
  g.lineWidth = 0.02;
  g.stroke();
  seam(g, [0, -h, 0, h], 'rgba(255,255,255,.3)', 0.012);
  g.restore();
}
function auroraLink(g, col, l, sx) {
  const [x0, y0, cx, cy, x1, y1] = l;
  g.beginPath();
  g.moveTo(sx * x0, y0);
  g.quadraticCurveTo(sx * cx, cy, sx * x1, y1);
  g.strokeStyle = rgba(col, 0.22);
  g.lineWidth = 0.1;
  g.stroke();
  g.strokeStyle = rgba(col, 0.6);
  g.lineWidth = 0.034;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 0.011;
  g.stroke();
  // motas de luz quietas a lo largo del hilo
  for (const k of [0.3, 0.62]) {
    const q = 1 - k;
    disc(g, sx * (q * q * x0 + 2 * q * k * cx + k * k * x1), q * q * y0 + 2 * q * k * cy + k * k * y1, 0.026, '#ffffff');
  }
}
function aurora(g, c) {
  g.lineCap = 'round';
  // hilos de luz (detrás de todo): el prisma sostiene a sus esquirlas sin tocarlas
  for (const sx of [-1, 1]) for (const l of AURORA_LINK) auroraLink(g, sx > 0 ? c.b : c.a, l, sx);
  g.lineCap = 'butt';
  auroraShard(g, c, -1.05, 0.15, 0.32, 0.75, 0.7);
  auroraShard(g, c, 1.05, 0.15, 0.32, 0.75, 0.7);
  // raíz: espina de cristal hacia abajo (donde antes iba la quilla) y el racimo del que
  // nace el prisma, con cristales que brotan hacia fuera
  auroraGem(g, c, 0, 1.42, 0.09, 0.25, 0, '#f9a8d4');
  for (const [x, y, w, h, r, k] of [[-0.46, 1.1, 0.1, 0.24, -0.8, 0], [0.46, 1.1, 0.1, 0.24, 0.8, 1], [-0.25, 1.3, 0.085, 0.22, -0.4, 1], [0.25, 1.3, 0.085, 0.22, 0.4, 0]]) {
    auroraGem(g, c, x, y, w, h, r, k ? c.b : c.a);
  }
  auroraShard(g, c, 0, -0.05, 0.62, 1.45, 1);
  // foco de luz donde el prisma nace del racimo
  disc(g, 0, 1.2, 0.05, rgba('#f9a8d4', 0.6));
  disc(g, 0, 1.2, 0.022, '#ffffff');
  // Núcleo de luz dentro del prisma (contenido: deja ver las facetas)
  disc(g, 0, 0, 0.24, rad(g, 0, 0, 0.26, [[0, '#ffffff'], [0.45, rgba(c.a, 0.6)], [1, 'rgba(52,211,153,0)']]));
}

// =====================================================================================
//  SERAPH ASCENDANT · entidad astral: núcleo-gema, armadura, seis alas de plumas y halo
// =====================================================================================
// Ala de serafín: un hueso-arco dorado fino (borde de ataque), doce plumas largas y
// anchas que se solapan en abanico (pálidas en la base, doradas y con la punta teñida de
// rosa), dos filas de coberteras que cubren sus raíces y un ojo de luz (ofanim) junto al
// hombro. torn: ala herida (tres plumas arrancadas y la punta chamuscada al rojo).
// Todo se hornea una vez por ala (wingSprite): el detalle no cuesta nada en vivo.
const edgeAt = (L, u) => [(1 - u) ** 2 * 0.18 + 2 * (1 - u) * u * L * 0.5 + u * u * L, (1 - u) ** 2 * 0.06 + 2 * (1 - u) * u * -0.34 + u * u * -0.08];
function feather(g, x, y, ang, len, w, c, tip = 1) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const px = -sa; // perpendicular
  const py = ca;
  const tx = x + ca * len;
  const ty = y + sa * len;
  g.beginPath();
  g.moveTo(x - px * w * 0.35, y - py * w * 0.35);
  g.bezierCurveTo(x + ca * len * 0.35 - px * w * 0.55, y + sa * len * 0.35 - py * w * 0.55, tx - ca * w * 0.6 - px * w * 0.5, ty - sa * w * 0.6 - py * w * 0.5, tx, ty);
  g.bezierCurveTo(tx - ca * w * 0.5 + px * w * 0.55, ty - sa * w * 0.5 + py * w * 0.55, x + ca * len * 0.4 + px * w * 0.6, y + sa * len * 0.4 + py * w * 0.6, x + px * w * 0.35, y + py * w * 0.35);
  g.closePath();
  const gr = g.createLinearGradient(x, y, tx, ty);
  gr.addColorStop(0, '#fffdf5');
  gr.addColorStop(0.45, '#fef3c7');
  gr.addColorStop(0.78, '#fcd34d');
  gr.addColorStop(1, tip ? rgba(c.b, 0.9) : '#f59e0b');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(161,98,7,.38)';
  g.lineWidth = 0.012;
  g.stroke();
  // raquis: fino, claro, hasta casi la punta
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + ca * len * 0.5 - px * w * 0.08, y + sa * len * 0.5 - py * w * 0.08, tx - ca * len * 0.08, ty - sa * len * 0.08);
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = 0.011;
  g.stroke();
}
// Pluma suelta de Seraph horneada (estela, habilidad): mismo dibujo que las del ala.
// Unidad: la pluma va de x=0 (cañón) a x=1 (punta); caja [-0.08, -0.22, 1.16, 0.44].
const FEATHER = baked(new Map());
export const FEATHER_BOX = [-0.08, -0.22, 1.16, 0.44];
export function featherSprite(c, px) {
  const u = Math.max(16, Math.min(160, Math.ceil(px / 16) * 16));
  const key = `${c.a}${c.b}:${u}`;
  let cv = FEATHER.get(key);
  if (cv) return cv;
  const [x0, y0, w, h] = FEATHER_BOX;
  cv = document.createElement('canvas');
  cv.width = Math.ceil(w * u);
  cv.height = Math.ceil(h * u);
  const g = cv.getContext('2d');
  g.setTransform(u, 0, 0, u, -x0 * u, -y0 * u);
  feather(g, 0, 0, 0, 1, 0.34, c, 1);
  if (FEATHER.size > 24) FEATHER.clear();
  FEATHER.set(key, cv);
  return cv;
}
function wingBody(g, c, L, torn = 0) {
  // primarias y secundarias: de la punta hacia el hombro (las de dentro quedan encima)
  const n = 12;
  for (let k = n - 1; k >= 0; k--) {
    if (torn && (k === 8 || k === 9 || k === 6)) continue; // plumas arrancadas
    const u = k / (n - 1);
    const [ex, ey] = edgeAt(L, 0.06 + u * 0.92);
    const ang = Math.PI / 2 - u * 1.25; // de colgar hacia abajo a apuntar hacia fuera
    const len = (0.55 + 0.5 * Math.sin(u * 2.6)) * (0.75 + L * 0.12);
    const w = 0.2 - u * 0.05;
    feather(g, ex - 0.02, ey + 0.05, ang, len, w, c, 1);
  }
  // coberteras: dos filas de plumitas que tapan las raíces
  for (const [row, n2, l0, off] of [[1, 9, 0.36, 0.1], [0, 10, 0.24, 0.03]]) {
    for (let k = n2 - 1; k >= 0; k--) {
      const u = k / (n2 - 1);
      const [ex, ey] = edgeAt(L, 0.05 + u * 0.78);
      const ang = Math.PI / 2 - u * 0.9;
      feather(g, ex, ey + off, ang, l0 * (1 - u * 0.25), 0.13 - row * 0.01, c, 0);
    }
  }
  // hueso-arco del ala: dorado, fino, se estrecha hacia la punta, con su brillo
  g.beginPath();
  for (let k = 0; k <= 12; k++) {
    const [x, y] = edgeAt(L, k / 12);
    if (k) g.lineTo(x, y - 0.045 * (1 - k / 12) - 0.012);
    else g.moveTo(x, y - 0.057);
  }
  for (let k = 12; k >= 0; k--) {
    const [x, y] = edgeAt(L, k / 12);
    g.lineTo(x, y + 0.045 * (1 - k / 12) + 0.012);
  }
  g.closePath();
  g.fillStyle = lin(g, 0.2, 0, L, 0, [[0, '#fef3c7'], [0.4, '#f59e0b'], [0.85, '#b45309'], [1, rgba(c.b, 0.95)]]);
  g.fill();
  g.beginPath();
  for (let k = 0; k <= 12; k++) {
    const [x, y] = edgeAt(L, k / 12);
    if (k) g.lineTo(x, y - 0.03 * (1 - k / 12) - 0.006);
    else g.moveTo(x, y - 0.035);
  }
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 0.014;
  g.stroke();
  // ojo de luz junto al hombro (los serafines están cubiertos de ojos)
  const [ox, oy0] = edgeAt(L, 0.16);
  const oy = oy0 + 0.13;
  g.beginPath();
  g.moveTo(ox - 0.1, oy);
  g.quadraticCurveTo(ox, oy - 0.075, ox + 0.1, oy);
  g.quadraticCurveTo(ox, oy + 0.075, ox - 0.1, oy);
  g.fillStyle = '#fffbeb';
  g.fill();
  g.strokeStyle = '#b45309';
  g.lineWidth = 0.014;
  g.stroke();
  disc(g, ox, oy, 0.042, c.b);
  disc(g, ox, oy, 0.018, '#ffffff');
  if (torn) {
    // punta chamuscada: la luz se apaga hacia el extremo (solo sobre el ala)
    const [tx, ty] = edgeAt(L, 0.85);
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createRadialGradient(tx, ty + 0.35, 0.05, tx, ty + 0.35, 0.85);
    gr.addColorStop(0, 'rgba(28,14,4,.85)');
    gr.addColorStop(0.55, 'rgba(60,24,6,.45)');
    gr.addColorStop(1, 'rgba(60,24,6,0)');
    g.fillStyle = gr;
    g.fillRect(tx - 0.9, ty - 0.55, 1.8, 1.8);
    g.globalCompositeOperation = 'source-over';
    // borde quemado al rojo donde faltan las plumas
    g.strokeStyle = 'rgba(251,146,60,.75)';
    g.lineWidth = 0.018;
    g.beginPath();
    for (let k = 0; k <= 5; k++) {
      const [x, y] = edgeAt(L, 0.55 + k * 0.07);
      const d = 0.22 + (k % 2) * 0.12;
      if (k) g.lineTo(x + 0.05, y + d);
      else g.moveTo(x + 0.05, y + d);
    }
    g.stroke();
  }
}
// Alas en vivo horneadas: cada ala (forma fija) se dibuja UNA vez por tamaño en pantalla y
// se pega girada con el aleteo: 1 orden por ala, y el destello que recorre su borde es un
// punto de luz ya horneado (antes un degradado nuevo por ala y fotograma).
const WING = baked(new Map());
const WX0 = 0;
const WY0 = -0.6;
const WY1 = 1.45;
function wingSprite(c, i, L, u, torn) {
  const key = `${c.a}${c.b}${i}:${u}:${torn}`;
  let cv = WING.get(key);
  if (cv) return cv;
  const x1 = L + 1.05;
  cv = document.createElement('canvas');
  cv.width = Math.ceil((x1 - WX0) * u) + 2;
  cv.height = Math.ceil((WY1 - WY0) * u) + 2;
  const g = cv.getContext('2d');
  g.setTransform(u, 0, 0, u, -WX0 * u + 1, -WY0 * u + 1);
  wingBody(g, c, L, torn);
  tintCanvas(cv, c.tint);
  if (WING.size > 48) WING.clear();
  WING.set(key, cv);
  return cv;
}
// SEIS ALAS como el serafín clásico: un par alzado sobre la cabeza, el par grande abierto
// para volar y un par bajo que cubre los pies. [hombro x, hombro y, ángulo, largo]
const WINGS = [
  [0.22, -0.48, -1.02, 1.75], // superior
  [0.3, -0.26, -0.2, 2.5], // mayor
  [0.16, 0.32, 0.58, 1.5], // inferior
];
function wing(g, c, s, i, flap = 0, shine = -1, live = false, torn = 0) {
  const [ax, ay, a0, L] = WINGS[i];
  g.save();
  g.scale(s, 1);
  g.translate(ax, ay);
  g.rotate(a0 + flap);
  if (live) {
    const m = g.getTransform();
    const u = Math.max(8, Math.round(Math.hypot(m.a, m.b) / 4) * 4); // px por unidad
    const img = wingSprite(c, i, L, u, torn);
    const k = 1 / u;
    g.drawImage(img, WX0 - k, WY0 - k, img.width * k, img.height * k);
  } else wingBody(g, c, L, torn);
  // Destello que recorre el arco del ala (solo en vivo)
  if (shine >= 0 && shine <= 1) {
    const u = shine;
    const [x, y] = edgeAt(L, u);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.sin(u * Math.PI) * (torn ? 0.45 : 0.95);
    g.drawImage(glowDot('#fff7ed'), x - 0.26, y - 0.26, 0.52, 0.52);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}
// Alas de Seraph en vivo: aletean despacio en ola (la grande es la que más bate) y un
// destello de luz recorre el arco de cada una. Con daño, un ala por vida perdida queda
// herida (plumas arrancadas, punta chamuscada, tiembla). t = null → pose estática.
const DRAW_ORDER = [2, 0, 1]; // las de arriba y abajo quedan detrás del par grande
const TORN = [[-1, 2], [1, 1], [-1, 0]]; // [lado, ala] que se hiere en cada vida perdida
// luces de Seraph: van en la punta de su ala y aletean con ella (x0: lado · y0 < -1,5: par superior)
const SL = [0, 0];
function seraphLight(x0, y0, t, boost) {
  if (!x0) return null;
  const s = Math.sign(x0);
  const i = y0 < -1.5 ? 0 : 1;
  const [ax, ay, a0, L] = WINGS[i];
  const a = a0 + Math.sin(t * (1.5 + boost * 2) - i * 0.7) * [0.08, 0.13][i] * (1 + boost);
  const [x, y] = edgeAt(L, 0.92);
  SL[0] = s * (ax + x * Math.cos(a) - y * Math.sin(a));
  SL[1] = ay + x * Math.sin(a) + y * Math.cos(a);
  return SL;
}
export function seraphWings(g, c, t = null, boost = 0, dmg = 0) {
  for (const i of DRAW_ORDER) {
    for (const s of [-1, 1]) {
      let torn = 0;
      for (let d = 0; d < Math.min(3, dmg); d++) if (TORN[d][0] === s && TORN[d][1] === i) torn = 1;
      if (t === null) {
        wing(g, c, s, i, 0, -1, false, torn);
        continue;
      }
      const amp = [0.08, 0.13, 0.06][i] * (1 + boost);
      let flap = Math.sin(t * (1.5 + boost * 2) - i * 0.7) * amp;
      if (torn) flap = flap * 0.6 + Math.sin(t * 23 + i) * 0.015; // el ala herida tiembla
      const sh = ((t * 0.45 + i * 0.3 + (s > 0 ? 0.15 : 0)) % 1.6) - 0.1;
      wing(g, c, s, i, flap, sh, true, torn);
    }
  }
}
function seraph(g, c) {
  // Las alas se dibujan en vivo por debajo del cuerpo (seraphWings, desde ship.js)
  // Gloria: rayos de luz dorada que salen de detrás del pecho
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    const L = k % 2 ? 0.62 : 0.86;
    const w = k % 2 ? 0.05 : 0.08;
    g.beginPath();
    g.moveTo(Math.cos(a - w) * 0.2, -0.12 + Math.sin(a - w) * 0.2);
    g.lineTo(Math.cos(a) * L, -0.12 + Math.sin(a) * L);
    g.lineTo(Math.cos(a + w) * 0.2, -0.12 + Math.sin(a + w) * 0.2);
    g.closePath();
    g.fillStyle = k % 2 ? rgba(c.b, 0.35) : 'rgba(253,230,138,.5)';
    g.fill();
  }
  // Hombreras de cristal donde nacen las alas (más grandes, con filo)
  for (const s of [-1, 1]) {
    path(g, [s * 0.16, -0.62, s * 0.58, -0.5, s * 0.52, -0.16, s * 0.26, -0.02, s * 0.18, -0.2]);
    g.fillStyle = lin(g, s * 0.2, -0.62, s * 0.55, -0.05, [[0, '#fffbeb'], [0.45, '#fcd34d'], [1, '#92400e']]);
    g.fill();
    g.strokeStyle = 'rgba(255,251,235,.85)';
    g.lineWidth = 0.022;
    g.stroke();
    seam(g, [s * 0.22, -0.5, s * 0.48, -0.36], 'rgba(255,255,255,.55)', 0.018);
    // caderas: donde nace el par bajo
    path(g, [s * 0.1, 0.2, s * 0.32, 0.28, s * 0.26, 0.5, s * 0.1, 0.46]);
    g.fillStyle = lin(g, s * 0.1, 0.2, s * 0.3, 0.5, [[0, '#fde68a'], [1, '#78350f']]);
    g.fill();
  }
  // Cuerpo: lanza con placas de armadura dorada
  path(g, [0, -1.25, 0.3, -0.2, 0.12, 0.6, 0, 1.25, -0.12, 0.6, -0.3, -0.2]);
  g.fillStyle = lin(g, -0.3, -1.25, 0.3, 1.25, [[0, '#fffbeb'], [0.35, '#d97706'], [0.7, '#78350f'], [1, rgba(c.b, 0.7)]]);
  g.fill();
  g.strokeStyle = 'rgba(254,243,199,.6)';
  g.lineWidth = 0.02;
  g.stroke();
  for (const y of [-0.72, 0.25, 0.48]) seam(g, [-0.2, y, 0, y + 0.1, 0.2, y], 'rgba(254,243,199,.75)', 0.03);
  seam(g, [0, -1.25, 0, 1.25], 'rgba(255,251,235,.4)', 0.02);
  // Corona de siete púas
  for (let k = -3; k <= 3; k++) {
    g.save();
    g.translate(0, -1.0);
    g.rotate(k * 0.25);
    path(g, [-0.05, 0, 0.05, 0, 0, -0.42 + Math.abs(k) * 0.08]);
    g.fillStyle = k ? '#fde68a' : '#fff7ed';
    g.fill();
    g.restore();
  }
  // Gema-corazón (ojo astral): más grande, tallada en facetas
  const G0 = [0, -0.56, 0.28, -0.13, 0, 0.3, -0.28, -0.13];
  path(g, G0);
  g.fillStyle = lin(g, 0, -0.56, 0, 0.3, [[0, '#fdf4ff'], [0.45, c.b], [1, '#701a75']]);
  g.fill();
  g.beginPath();
  g.moveTo(-0.28, -0.13);
  g.lineTo(0, -0.02);
  g.lineTo(0.28, -0.13);
  g.moveTo(0, -0.56);
  g.lineTo(0, 0.3);
  g.strokeStyle = 'rgba(253,244,255,.55)';
  g.lineWidth = 0.016;
  g.stroke();
  path(g, G0);
  g.strokeStyle = '#fef3c7';
  g.lineWidth = 0.04;
  g.stroke();
  disc(g, 0, -0.13, 0.07, '#ffffff');
  // Filigrana a ambos lados del cuerpo y gemas menores sobre la espina
  for (const s of [-1, 1]) {
    g.strokeStyle = 'rgba(254,243,199,.65)';
    g.lineWidth = 0.018;
    g.beginPath();
    g.moveTo(s * 0.06, 0.32);
    g.bezierCurveTo(s * 0.26, 0.38, s * 0.22, 0.58, s * 0.06, 0.68);
    g.moveTo(s * 0.04, 0.76);
    g.quadraticCurveTo(s * 0.14, 0.9, s * 0.03, 1.04);
    g.stroke();
  }
  for (const [y, r] of [[0.62, 0.06], [0.88, 0.045]]) {
    path(g, [0, y - r * 1.4, r, y, 0, y + r * 1.4, -r, y]);
    g.fillStyle = lin(g, 0, y - r, 0, y + r, [[0, '#fdf4ff'], [1, c.b]]);
    g.fill();
  }
}

// =====================================================================================
//  CATÁLOGO DE MODELOS
//  ext: medio tamaño del sprite (radios) · engines: [x, y, ancho, largo] llamas hacia +y
//  lights: [x, y, color ('a'|'b'|#hex), hz, fase, tamaño] · core: [x, y, r] brillo central
//  dmg: tres puntos donde aparecen los daños (uno por vida perdida, en orden)
//  dmgStyle: herida propia de cada unidad (ship.js · WOUNDS: una por modelo)
// =====================================================================================
// (se reexportan: el resto del juego las importa de aquí)
export { PHANTOM_MUZZLE } from './phantom.js';
export { VOLT_TIPS, VOLT_CELLS } from './volt.js';
export { WARDEN_BAYS, WARDEN_NODES, WARDEN_PX } from './warden.js';
export const MODELS = {
  recon: {
    // split: las dos velas se pegan aparte (flotan y se pliegan) · drive: motor de campo, sin llama
    ext: [3.26, 1.9], dmgStyle: 'recon', scale: 1, glowA: 1, draw: reconDraw, split: SPLIT, splitY: 0.62, hurt: [0, 2], drive: true,
    engines: [[0, 1.0, 1, 1]], // x, y, ancho, largo
    // luces: x, y, color, ritmo, fase, tamaño y, si lleva lámpara dibujada, su radio (las de las alas las siguen)
    lights: [[-2.88, 0.26, '#f43f5e', 0.8, 0, 0.5, 0.042], [2.88, 0.26, '#34d399', 0.8, 0.5, 0.5, 0.042]],
    core: [0, 0, 0.5],
    dmg: [[-1.5, 0.06], [0.52, 0.44], [2.05, 0.16]],
  },
  phantom: {
    ext: [2.1, 2.25], dmgStyle: 'phantom', dmgScale: 1.4, draw: phantomDraw, scale: 1.08, glowA: 0.9,
    split: 0.565, splitY: 1.15, hurt: [1, 0], wraith: true, drive: 'flame', // guadañas sueltas y estela fantasma
    engines: [[-0.25, 0.98, 0.62, 0.8], [0.25, 0.98, 0.62, 0.8]],
    lights: [[-1.8, 0.74, '#ffffff', 0.9, 0, 0.4, 0.03], [1.8, 0.74, '#ffffff', 0.9, 0.5, 0.4, 0.03]],
    core: [0, 0.35, 0.4],
    dmg: [[1.2, 0.26], [-0.98, 0.2], [0.24, 0.3]],
  },
  volt: {
    // épica: antes era la más pequeña y apagada del juego (1,05 · 0,6); ahora con presencia
    ext: [1.88, 1.98], dmgStyle: 'volt', dmgScale: 1.4, draw: voltDraw, scale: 1.25, glowA: 1,
    split: 0.8, splitY: 1.2, hurt: [9, 0], drive: true,
    engines: [[-0.22, 1.1, 0.6, 0.85], [0.22, 1.1, 0.6, 0.85]],
    lights: [[-1.8, 0.98, 'a', 2.2, 0, 0.42], [1.8, 0.98, 'a', 2.2, 0.5, 0.42]], // en los pararrayos
    core: [0, 0.14, 0.45],
    dmg: [[1.12, 0.12], [-0.56, -0.36], [0.3, 0.62]],
  },
  nova: {
    ext: [2.35, 2.35], dmgStyle: 'nova', draw: novaDraw, scale: 0.92, glowA: 1.1,
    engines: [], // la empuja su propia luz: la estrella crece al acelerar
    lights: [], // la que sale por los pétalos va en novaLive
    core: [0, 0, 1.3],
    dmg: [[0.57, -1.39], [-0.57, 1.39], [0.2, 0.15]], // sobre dos pétalos grandes y la esfera
  },
  titan: {
    ext: [1.75, 1.98], dmgStyle: 'titan', dmgScale: 1.4, draw: (g, c) => titanDraw(g, c, TITAN_GUNS), scale: 1.15, glowA: 1, drive: 'flame',
    engines: [[-0.55, 1.26, 1, 0.95], [0.55, 1.26, 1, 0.95]],
    lights: [[-1.545, 0.32, '#f43f5e', 0.7, 0, 0.5, 0.042], [1.545, 0.32, '#34d399', 0.7, 0.5, 0.5, 0.042], [0, -1.86, 'a', 0.7, 0, 0.4]],
    core: [0, 0.86, 0.42],
    dmg: [[1.45, 0.3], [-1.4, 0.42], [0.36, -0.42]],
  },
  aurora: {
    ext: [1.55, 1.68], dmgStyle: 'aurora', draw: aurora, scale: 1.12, glowA: 1.1,
    engines: [], // entidad: flota sin propulsores
    lights: [[-1.05, -0.6, 'a', 1.1, 0, 0.5], [1.05, -0.6, 'b', 1.1, 0.5, 0.5], [0, 1.2, '#f9a8d4', 0.8, 0.3, 0.26]],
    core: [0, -0.05, 0.6],
    dmg: [[0.95, 0.3], [-1.0, 0.42], [0.15, 0.55]], // esquirla derecha · esquirla izquierda · prisma
  },
  warden: {
    ext: [1.8, 1.96], dmgStyle: 'warden', dmgScale: 1.4, draw: wardenDraw, scale: 1.12, glowA: 1.1, drive: 'flame',
    engines: [[-WARDEN_PX, 1.08, 0.6, 0.7], [WARDEN_PX, 1.08, 0.6, 0.7], [0, 1.3, 0.8, 0.8]],
    lights: [[-1.33, -1.19, '#f43f5e', 0.8, 0, 0.48, 0.036], [1.33, -1.19, '#34d399', 0.8, 0.5, 0.48, 0.036]],
    core: [0, -0.2, 0.7],
    dmg: [[1.32, 0.3], [-1.32, -0.34], [0.42, -0.62]],
  },
  chrono: {
    // under: los escudos del bastión giran a saltos por debajo del casco (art/chrono.js)
    ext: [1.6, 2.1], extFull: [2.02, 2.1], dmgStyle: 'chrono', draw: chronoDraw, under: chronoUnder, scale: 1.05, glowA: 1.1,
    engines: [], // fortaleza: se reposiciona sin tobera visible
    lights: [[0, -1.76, 'b', 0.8, 0, 0.4, 0.032], [1.44, 0, 'b', 1, 0.25, 0.4], [-1.44, 0, 'b', 1, 0.75, 0.4]],
    core: [0, 0, 0.8],
    dmg: [[1.0, -0.76], [-0.94, 0.82], [0.14, 1.12]], // cuna derecha · cuna izquierda · popa
  },
  quantum: {
    noGlint: true,
    ext: [2.6, 1.7], dmgStyle: 'quantum', draw: quantumDraw, scale: 1.05, glowA: 1.1,
    engines: [], // entidad: se desplaza por el vacío
    lights: [[-2.17, 0.39, 'b', 1.1, 0, 0.42], [2.17, -0.39, 'b', 1.1, 0.5, 0.42]], // cristales de los extremos
    core: [0, 0, 1.1],
    dmg: [[1.87, -0.34], [-1.29, 0.73], [0.45, 0.64]], // extremo derecho · mitad frontal del aro
  },
  seraph: {
    // ext: solo el cuerpo (las alas van en vivo por debajo) · extFull: con las seis alas
    ext: [0.95, 1.5], extFull: [3.7, 2.9], dmgStyle: 'seraph', draw: seraph, under: seraphWings, lightAt: seraphLight, scale: 1.05, glowA: 0.6,
    engines: [], // entidad astral: vuela sin propulsión
    lights: [[-2.9, -0.95, 'a', 0.7, 0, 0.6], [2.9, -0.95, 'a', 0.7, 0.5, 0.6], [-1.15, -2.05, 'b', 1.1, 0.25, 0.5], [1.15, -2.05, 'b', 1.1, 0.75, 0.5], [0, -1.5, '#ffffff', 1.4, 0, 0.5]],
    core: [0, -0.13, 0.75],
    dmg: [[0.12, -0.78], [-0.1, 0.42], [0.05, 0.95]], // armadura de la lanza (las alas se hieren aparte)
  },
};
