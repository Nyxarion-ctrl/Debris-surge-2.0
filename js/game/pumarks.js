// BALIZA DE MEJORAS: distingue un power-up de la chatarra y de los peligros de un vistazo.
//
// Lenguaje visual opuesto al de los peligros (hazardmarks.js), para que nunca se confundan:
//   peligro → retícula con la forma de la visión de la nave, contorno oscuro, colores de alerta
//   mejora  → señal de "recógeme": un pulso de sonar que se expande, tres satélites que
//             orbitan la pieza y una chincheta con «+» encima, todo en el color de la mejora
// La chincheta sale al aparecer la mejora y cuando la nave se acerca (no satura la pantalla).
// Fuera de pantalla, un círculo con «+» en el borde indica por dónde llega.
// Coste: 1–2 mejoras en pantalla a la vez, unos pocos arcos por cada una.
import { baked } from '../core/baked.js';
import { TAU } from './physics.js';

const INK = 'rgba(2,6,23,.7)';
const PIN_NEW = 3; // s que la chincheta se muestra al aparecer una mejora
const PING = 1.5; // s por pulso de sonar
const off = [];

function plus(g, x, y, s, w) {
  g.beginPath();
  g.moveTo(x - s, y);
  g.lineTo(x + s, y);
  g.moveTo(x, y - s);
  g.lineTo(x, y + s);
  g.lineWidth = w;
  g.stroke();
}

// view = { G, world, toScreen, cw, ch } (el mismo que usa hazardmarks)
export function drawPowerupMarks(g, view, rt, lw) {
  const { G } = view;
  const sx = G.sat.x;
  const sy = G.sat.y;
  const reach = (G.fieldR || 0.1) * 2.6;
  off.length = 0;
  view.world();
  g.lineCap = 'round';
  for (const d of G.debris) {
    const col = d.type.pu && d.type.color;
    if (!col || d.dead || d.state === 'absorbing' || d.state === 'expelled') continue;
    if (d.pmSeed !== d.seed) {
      d.pmSeed = d.seed;
      d.pmT = rt;
    }
    const [px, py] = view.toScreen(d.x, d.y);
    if (px < 0 || py < 0 || px > view.cw || py > view.ch) {
      off.push(px, py, col);
      continue;
    }
    const near = Math.max(0, Math.min(1, 1 - Math.hypot(d.x - sx, d.y - sy) / reach));
    const R = Math.min(d.r * 1.45 + 0.004, 0.034);
    const ph = (rt + d.seed * PING) / PING;

    // 1) pulso de sonar: un anillo que se expande y se apaga (aditivo, sin contorno)
    const p = ph % 1;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.55 * (1 - p) * (1 - p);
    g.strokeStyle = col;
    g.lineWidth = lw * (1.6 - p);
    g.beginPath();
    g.arc(d.x, d.y, R * (1 + p * 1.1), 0, TAU);
    g.stroke();
    g.globalCompositeOperation = 'source-over';

    // 2) órbita de tres arcos con un satélite en la punta de cada uno (gira despacio)
    const rot = rt * 0.9 + d.seed * TAU;
    if (G.touch) touchMark(g, d, col, R, rot, lw, rt, near, G.ES);
    if (G.touch) continue;
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = rot + (k * TAU) / 3;
      g.moveTo(d.x + Math.cos(a) * R, d.y + Math.sin(a) * R);
      g.arc(d.x, d.y, R, a, a + 1.25);
    }
    g.globalAlpha = 0.75;
    g.strokeStyle = INK;
    g.lineWidth = lw * 2.6;
    g.stroke();
    g.globalAlpha = 0.85 + 0.15 * near;
    g.strokeStyle = col;
    g.lineWidth = lw * (1 + near * 0.5);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); // los tres satélites en un solo relleno
    for (let k = 0; k < 3; k++) {
      const a = rot + (k * TAU) / 3 + 1.25;
      const px = d.x + Math.cos(a) * R;
      const py = d.y + Math.sin(a) * R;
      g.moveTo(px + lw * 1.5, py);
      g.arc(px, py, lw * 1.5, 0, TAU);
    }
    g.fill();

    // 3) chincheta con «+» encima (siempre derecha): al aparecer o al acercarse la nave
    const fresh = Math.max(0, 1 - (rt - d.pmT) / PIN_NEW);
    const show = Math.max(fresh, Math.min(1, near * 2.5));
    if (show > 0.02) {
      const t = 0.0058 * G.ES;
      const bob = Math.sin(rt * 3 + d.seed * 6) * t * 0.18;
      const x = d.x;
      const y = d.y - R - t * 1.9 + bob;
      g.globalAlpha = show;
      // gota invertida: círculo con punta hacia la mejora
      g.beginPath();
      g.arc(x, y, t, Math.PI * 0.8, Math.PI * 2.2);
      g.lineTo(x, y + t * 1.7);
      g.closePath();
      g.fillStyle = INK;
      g.strokeStyle = INK;
      g.lineWidth = lw * 2.4;
      g.stroke();
      g.fillStyle = col;
      g.fill();
      g.strokeStyle = '#ffffff';
      plus(g, x, y, t * 0.5, lw * 1.5);
    }
  }
  g.globalAlpha = 1;
  g.lineCap = 'butt';
  if (off.length) edgeMarks(g, view, rt);
  view.world();
}

// CELULAR: la órbita con sus satélites, la chincheta y el aviso de borde son imágenes horneadas
// (una por color): 3 órdenes por mejora en pantalla en vez de 7, y 2 en el borde en vez de 5
const SPR = baked(new Map());
function spr(kind, col, n, paint) {
  const key = kind + col;
  let cv = SPR.get(key);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = cv.getContext('2d');
  g.setTransform(n / 2, 0, 0, n / 2, n / 2, n / 2);
  g.lineCap = 'round';
  paint(g);
  SPR.set(key, cv);
  return cv;
}
function touchMark(g, d, col, R, rot, lw, rt, near, ES) {
  const q = Math.max(2, Math.round((lw / R) * 40)); // grosor de línea respecto al radio, en pasos
  const w = q / 40;
  const B = 1.25;
  const orb = spr(`o${q}`, col, 128, (h) => {
    h.scale(1 / B, 1 / B);
    h.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * TAU) / 3;
      h.moveTo(Math.cos(a), Math.sin(a));
      h.arc(0, 0, 1, a, a + 1.25);
    }
    h.globalAlpha = 0.75;
    h.strokeStyle = INK;
    h.lineWidth = w * 2.6;
    h.stroke();
    h.globalAlpha = 0.95;
    h.strokeStyle = col;
    h.lineWidth = w * 1.2;
    h.stroke();
    h.fillStyle = '#ffffff';
    h.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * TAU) / 3 + 1.25;
      h.moveTo(Math.cos(a) + w * 1.5, Math.sin(a));
      h.arc(Math.cos(a), Math.sin(a), w * 1.5, 0, TAU);
    }
    h.fill();
  });
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  g.globalAlpha = 0.9 + 0.1 * near;
  g.transform(c, s, -s, c, d.x, d.y);
  g.drawImage(orb, -R * B, -R * B, R * B * 2, R * B * 2);
  g.transform(c, -s, s, c, -(c * d.x + s * d.y), s * d.x - c * d.y);
  const show = Math.max(Math.max(0, 1 - (rt - d.pmT) / PIN_NEW), Math.min(1, near * 2.5));
  if (show <= 0.02) return;
  const t = 0.0058 * ES;
  const y = d.y - R - t * 1.9 + Math.sin(rt * 3 + d.seed * 6) * t * 0.18;
  const pq = Math.round((lw / t) * 20) / 20;
  const pin = spr(`p${pq}`, col, 96, (h) => {
    h.scale(0.5, 0.5); // caja de ±2 radios de la chincheta
    h.beginPath();
    h.arc(0, 0, 1, Math.PI * 0.8, Math.PI * 2.2);
    h.lineTo(0, 1.7);
    h.closePath();
    h.strokeStyle = INK;
    h.lineWidth = pq * 2.4;
    h.stroke();
    h.fillStyle = col;
    h.fill();
    h.strokeStyle = '#ffffff';
    plus(h, 0, 0, 0.5, pq * 1.5);
  });
  g.globalAlpha = show;
  g.drawImage(pin, d.x - t * 2, y - t * 2, t * 4, t * 4);
}

// Fuera de pantalla: un círculo con «+» en el borde, en la dirección de la mejora
function edgeMarks(g, view, rt) {
  const { cw, ch, G } = view;
  const m = 26 * G.dpr;
  const cx = cw / 2;
  const cy = ch / 2;
  const s = 8 * G.dpr;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < off.length; i += 3) {
    const dx = off[i] - cx;
    const dy = off[i + 1] - cy;
    const k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
    const x = cx + dx * k;
    const y = cy + dy * k;
    const a = Math.atan2(dy, dx);
    if (G.touch) {
      const col = off[i + 2];
      const disc = spr('e', col, 96, (h) => {
        h.scale(1 / 1.35, 1 / 1.35);
        h.globalAlpha = 0.9;
        h.beginPath();
        h.arc(0, 0, 1.25, 0, TAU);
        h.fillStyle = INK;
        h.fill();
        h.beginPath();
        h.arc(0, 0, 1, 0, TAU);
        h.fillStyle = col;
        h.fill();
        h.globalAlpha = 1;
        h.strokeStyle = '#ffffff';
        plus(h, 0, 0, 0.5, 0.25);
      });
      g.globalAlpha = 0.85 + 0.15 * Math.sin(rt * 6);
      g.drawImage(disc, x - s * 1.35, y - s * 1.35, s * 2.7, s * 2.7);
      g.beginPath();
      g.moveTo(x + Math.cos(a) * s * 2, y + Math.sin(a) * s * 2);
      g.lineTo(x + Math.cos(a + 0.5) * s * 1.3, y + Math.sin(a + 0.5) * s * 1.3);
      g.lineTo(x + Math.cos(a - 0.5) * s * 1.3, y + Math.sin(a - 0.5) * s * 1.3);
      g.closePath();
      g.fillStyle = col;
      g.fill();
      continue;
    }
    g.globalAlpha = 0.9;
    g.beginPath();
    g.arc(x, y, s * 1.25, 0, TAU);
    g.fillStyle = INK;
    g.fill();
    // flecha pequeña hacia fuera
    g.beginPath();
    g.moveTo(x + Math.cos(a) * s * 2, y + Math.sin(a) * s * 2);
    g.lineTo(x + Math.cos(a + 0.5) * s * 1.3, y + Math.sin(a + 0.5) * s * 1.3);
    g.lineTo(x + Math.cos(a - 0.5) * s * 1.3, y + Math.sin(a - 0.5) * s * 1.3);
    g.closePath();
    g.fillStyle = off[i + 2];
    g.fill();
    g.beginPath();
    g.arc(x, y, s, 0, TAU);
    g.globalAlpha = 0.75 + 0.25 * Math.sin(rt * 6);
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = '#ffffff';
    plus(g, x, y, s * 0.5, 2 * G.dpr);
  }
  g.lineCap = 'butt';
}
