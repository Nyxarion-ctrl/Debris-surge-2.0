// TALLER DE 2189 · piezas comunes de las naves rediseñadas (recon, chrono, titan…).
//
// Reglas del lenguaje: cerámica lisa sobre vidrio negro, dos planos de luz por pieza (una sola
// arista), energía en filos de luz, módulos que flotan y cabinas cerradas vistas desde arriba, de
// un solo color. Nada de remaches, rejillas, cables ni toberas. Superficies limpias y el detalle
// junto en pocos sitios.
import { baked } from '../../core/baked.js';
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';

export const lin = (g, x0, y0, x1, y1, stops) => {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  for (const [k, c] of stops) q.addColorStop(k, c);
  return q;
};
export const rad = (g, x, y, r, stops) => {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [k, c] of stops) q.addColorStop(k, c);
  return q;
};
export const poly = (g, p) => {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
};
export const both = (g, f) => {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    f(s);
    g.restore();
  }
};
// filo de luz: halo ancho y suave + hilo claro
export function light(g, col, w, draw) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [k, a, c] of [[4.2, 0.16, col], [2, 0.4, col], [0.8, 1, mix(col, '#ffffff', 0.55)]]) {
    g.strokeStyle = rgba(c, a);
    g.lineWidth = w * k;
    g.beginPath();
    draw(g);
    g.stroke();
  }
  g.restore();
}
export const edge = (g, w = 0.014, a = 0.7) => {
  g.strokeStyle = `rgba(2,6,23,${a})`;
  g.lineWidth = w;
  g.stroke();
};

// Placa de dos planos: contorno en sombra y, encima, el plano interior iluminado hasta la arista.
// lit/dim: [claro, medio, oscuro] de cada plano · s: lado (-1 recibe la luz)
export function plate(g, out, inner, lit, dim, s, y0, y1) {
  const k = s < 0 ? 0 : 0.16; // el lado derecho, un punto más oscuro
  const tone = (c) => mix(c, '#0b1326', k);
  poly(g, out);
  g.fillStyle = lin(g, out[0], y0, out[0] + 0.3, y1, dim.map((c, i) => [i / (dim.length - 1), tone(c)]));
  g.fill();
  g.save();
  poly(g, out);
  g.clip();
  poly(g, inner);
  g.fillStyle = lin(g, inner[0], y0, inner[0] + 0.3, y1, lit.map((c, i) => [i / (lit.length - 1), tone(c)]));
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.lineWidth = 0.01;
  g.stroke();
  g.restore();
  poly(g, out);
  edge(g);
}

// ─── Detalle fijo (va horneado en el casco: no cuesta órdenes) ───
const lines = (g, L) => {
  g.beginPath();
  for (const p of L) for (let i = 0; i < p.length; i += 2) (i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]));
};
// juntas entre planchas: surco oscuro con su canto claro
export function seam(g, L, w = 0.013, a = 0.6, hi = 0.4) {
  g.save();
  g.lineJoin = 'round';
  g.translate(0.007, 0.009);
  lines(g, L);
  g.strokeStyle = `rgba(255,255,255,${hi})`;
  g.lineWidth = w * 0.7;
  g.stroke();
  g.translate(-0.007, -0.009);
  lines(g, L);
  g.strokeStyle = `rgba(2,6,23,${a})`;
  g.lineWidth = w;
  g.stroke();
  g.restore();
}
// dibuja f sin salirse del contorno P
export function within(g, P, f) {
  g.save();
  poly(g, P);
  g.clip();
  f();
  g.restore();
}
// hueco hundido en la plancha, de vidrio negro
export function inset(g, P, top = '#111c33', low = '#03060e') {
  poly(g, P);
  let y0 = 9;
  let y1 = -9;
  for (let i = 1; i < P.length; i += 2) {
    y0 = Math.min(y0, P[i]);
    y1 = Math.max(y1, P[i]);
  }
  g.fillStyle = lin(g, 0, y0, 0, y1, [[0, low], [1, top]]);
  g.fill();
  g.strokeStyle = 'rgba(2,6,23,.8)';
  g.lineWidth = 0.014;
  g.stroke();
}
// rendijas o circuitos de luz fina: un solo trazo
export function wire(g, L, col, w = 0.012, a = 0.8) {
  lines(g, L);
  g.strokeStyle = rgba(col, a);
  g.lineWidth = w;
  g.stroke();
}
// malla de hexágonos (recortar antes)
export function hexes(g, x0, y0, x1, y1, r, col, w = 0.008) {
  g.beginPath();
  const dx = r * 1.732;
  for (let j = 0, y = y0; y < y1; j++, y += r * 1.5) {
    for (let x = x0 + (j % 2 ? dx / 2 : 0); x < x1; x += dx) {
      for (let k = 0; k < 7; k++) {
        const a = (k / 6) * TAU;
        const px = x + Math.sin(a) * r;
        const py = y + Math.cos(a) * r;
        if (k) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
    }
  }
  g.strokeStyle = col;
  g.lineWidth = w;
  g.stroke();
}
// Vidrio de cabina de un solo color. path: contorno propio de cada nave
export function glass(g, col, path, y0, y1, k = 0.4) {
  path(g);
  g.fillStyle = lin(g, 0, y0, 0, y1, [[0, mix(col, '#081226', k)], [0.55, mix(col, '#081226', k + 0.3)], [1, '#050c1a']]);
  g.fill();
}

// ─── LUCES DE POSICIÓN ───
// Lámpara dibujada en el casco (apagada): bisel oscuro, aro claro y lente del color de la luz. Va
// horneada, así se ve de dónde sale el destello aunque esté apagado
export function navLamp(g, x, y, r, col) {
  const dot = (q, fill) => {
    g.beginPath();
    g.arc(x, y, q, 0, TAU);
    g.fillStyle = fill;
    g.fill();
  };
  dot(r * 1.75, 'rgba(2,6,23,.92)');
  dot(r * 1.4, '#cbd5e1');
  dot(r * 1.1, '#0b1220');
  dot(r, rad(g, x - r * 0.3, y - r * 0.3, r * 1.4, [[0, mix(col, '#ffffff', 0.5)], [0.5, mix(col, '#0b1220', 0.25)], [1, mix(col, '#0b1220', 0.6)]]));
}
// Destello: centro blanco nítido, color puro alrededor y halo corto (una imagen por color)
const SPARKS = baked(new Map());
export function navSpark(col) {
  let cv = SPARKS.get(col);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: 96, height: 96 });
  const g = cv.getContext('2d');
  g.fillStyle = rad(g, 48, 48, 48, [[0, '#ffffff'], [0.05, '#ffffff'], [0.13, mix(col, '#ffffff', 0.35)], [0.24, rgba(col, 1)], [0.42, rgba(col, 0.5)], [1, rgba(col, 0)]]);
  g.fillRect(0, 0, 96, 96);
  SPARKS.set(col, cv);
  return cv;
}
// punto (x, y) de un ala suelta, con el giro que lleva este fotograma (ship.js · SAILS)
const WP = [0, 0];
export function wingPoint(sails, split, x, y) {
  const i = x > 0 ? 2 : 0;
  const px = x > 0 ? split : -split;
  const co = Math.cos(sails[i]);
  const si = Math.sin(sails[i]);
  WP[0] = px + co * (x - px) - si * y;
  WP[1] = si * (x - px) + co * y + sails[i + 1];
  return WP;
}
// doble destello, como en los aviones: dos golpes seguidos y una pausa. p: fase 0..1
export const navBlink = (p) => Math.max(0, 1 - Math.abs(p - 0.1) * 11, 1 - Math.abs(p - 0.32) * 11);

// Cabina del RECON: cristal oscuro de un solo color, tallado en cuatro planos, vista desde arriba.
// (x, y): centro de las aristas · w: medio ancho · up/down: largo hacia proa y popa
export function canopy(g, col, x, y, w, up, down, seat = ['#f8fafc', '#9fb0c6', '#46566f']) {
  const P = [0, -up, w * 0.6, -up * 0.6, w, 0.06 * up, w * 0.85, down * 0.8, 0, down, -w * 0.85, down * 0.8, -w, 0.06 * up, -w * 0.6, -up * 0.6];
  g.save();
  g.translate(x, y);
  poly(g, P.map((v, i) => v * (i % 2 ? 1.13 : 1.2)));
  g.fillStyle = lin(g, -w, -up, w, down, seat.map((c, i) => [i / 2, c]));
  g.fill();
  edge(g, 0.014, 0.75);
  poly(g, P);
  g.fillStyle = lin(g, 0, -up, 0, down, [[0, mix(col, '#081226', 0.4)], [0.5, mix(col, '#081226', 0.72)], [1, '#071020']]);
  g.fill();
  poly(g, [0, -up, 0, down, ...P.slice(6, 8), ...P.slice(4, 6), ...P.slice(2, 4)]); // costado en sombra
  g.fillStyle = 'rgba(2,6,23,.42)';
  g.fill();
  poly(g, [0, 0, ...P.slice(12, 14), ...P.slice(10, 12), 0, down, ...P.slice(6, 8), ...P.slice(4, 6)]); // luneta
  g.fillStyle = 'rgba(2,6,23,.24)';
  g.fill();
  poly(g, [-w * 0.15, -up * 0.76, -w * 0.52, -up * 0.54, -w * 0.82, up * 0.03, -w * 0.57, -up * 0.02]); // reflejo
  g.fillStyle = 'rgba(240,250,255,.42)';
  g.fill();
  g.strokeStyle = 'rgba(224,242,254,.38)';
  g.lineWidth = 0.008;
  g.beginPath();
  g.moveTo(0, -up);
  g.lineTo(0, down);
  g.moveTo(-w, 0.06 * up);
  g.lineTo(0, 0);
  g.lineTo(w, 0.06 * up);
  g.stroke();
  light(g, col, 0.011, (q) => { // luz del tablero, bajo el cristal de proa
    q.moveTo(-w * 0.38, -up * 0.53);
    q.lineTo(0, -up * 0.64);
    q.lineTo(w * 0.38, -up * 0.53);
  });
  g.restore();
}

// ─── Piezas vivas horneadas: una imagen por pieza, colores y tamaño ───
const PARTS = baked(new Map());
export function part(name, c, ppu, box, paint) {
  const P = Math.max(24, Math.min(160, Math.ceil(ppu / 8) * 8));
  const key = `${name}${c.a}${c.b}${P}`;
  let cv = PARTS.get(key);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: Math.ceil(box[2] * P), height: Math.ceil(box[3] * P) });
  const g = cv.getContext('2d');
  g.setTransform(P, 0, 0, P, -box[0] * P, -box[1] * P);
  paint(g, c);
  if (PARTS.size > 60) PARTS.clear();
  PARTS.set(key, cv);
  return cv;
}
export const put = (g, name, c, ppu, box, paint) => g.drawImage(part(name, c, ppu, box, paint), box[0], box[1], box[2], box[3]);
// lo mismo, girada: UNA matriz y UNA imagen. m: matriz de partida (se deja puesta al salir)
export function turn(g, m, a, name, c, ppu, box, paint, x = 0, y = 0) {
  const co = Math.cos(a);
  const si = Math.sin(a);
  g.transform(co, si, -si, co, x, y);
  put(g, name, c, ppu, box, paint);
  g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
}

// ─── Motor de campo: ondas de luz en arco que se abren y se apagan ───
const WAKE = [-0.6, -0.5, 1.2, 1.5];
function wake(g, c) {
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.5;
  g.drawImage(glowDot(c.a), -0.6, -0.5, 1.2, 1.5);
  g.globalAlpha = 1;
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const y = 0.06 + i * 0.235;
    const w = 0.17 + i * 0.05;
    for (const [lw, a, col] of [[0.11, 0.16, c.a], [0.045, 0.6, c.a], [0.016, 0.9, '#ffffff']]) {
      g.strokeStyle = rgba(col, a * (1 - i * 0.24));
      g.lineWidth = lw * (1 - i * 0.14);
      g.beginPath();
      g.moveTo(-w, y);
      g.quadraticCurveTo(0, y + 0.13, w, y);
      g.stroke();
    }
  }
}
// engines: [x, y, ancho, largo] · dos copias que bajan una detrás de otra: la corriente no para
const WC = {};
export function drive(g, engines, col, t, thrust, sputter) {
  const m = g.getTransform();
  const img = part('wake', (WC[col] ??= { a: col, b: '' }), Math.hypot(m.a, m.b), WAKE, wake);
  g.globalCompositeOperation = 'lighter';
  const f = (t * (1.6 + thrust * 1.6)) % 1;
  for (let e = 0; e < engines.length; e++) {
    const [x, y, w, len] = engines[e];
    let k = (0.62 + thrust * 0.75) * len;
    if (sputter) {
      const n = Math.sin(t * 17 + e * 5) + Math.sin(t * 7.3 + e);
      if (n < -1.1) continue;
      k *= 0.55 + 0.25 * Math.sin(t * 53 + e);
    }
    const h = k * 1.05;
    for (let i = 0; i < 2; i++) {
      const p = (f + i * 0.5) % 1;
      g.globalAlpha = Math.sin(p * Math.PI) * (0.75 + thrust * 0.25);
      g.drawImage(img, x + WAKE[0] * w, y + p * 0.24 * k + WAKE[1] * h, WAKE[2] * w, WAKE[3] * h);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// ─── Heridas y reparación: cada nave con su material ───
//   hex    malla de energía · celdas de luz sólida que se encajan una a una
//   slab   blindaje fundido · planchas que entran deslizándose y se cierran de golpe
//   pixel  camuflaje óptico · los cuadros vuelven a su sitio
//   arc    conductores · galones de carga que se apilan
//   shard  cristal de tiempo · las esquirlas rebobinan: vuelven volando a su sitio
//   gem    cristal vivo (Aurora) · las facetas brotan otra vez y sellan el arcoíris de dentro
//   plume  luz astral (Seraph) · plumas que bajan girando y cierran la herida
const HEXC = [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87]];
const hexPts = (x, y, r) => Array.from({ length: 12 }, (_, i) => (i % 2 ? y + Math.sin(((i >> 1) / 6) * TAU + Math.PI / 6) * r : x + Math.cos(((i >> 1) / 6) * TAU + Math.PI / 6) * r));
const SHARD_R = [0.3, 0.25, 0.32, 0.26, 0.3, 0.24];
const MESH = {
  hex: HEXC.map(([x, y]) => hexPts(x * 0.185, y * 0.185, 0.105)),
  slab: [-0.2, -0.065, 0.07].map((y, i) => [-0.27 + i * 0.02, y, 0.21 + i * 0.03, y, 0.27 + i * 0.02, y + 0.12, -0.23 + i * 0.02, y + 0.12]),
  // pixel: camuflaje en cuadros · arc: galones de carga
  pixel: Array.from({ length: 9 }, (_, i) => { const x = ((i * 4) % 9 % 3) * 0.17 - 0.25; const y = Math.floor(((i * 4) % 9) / 3) * 0.17 - 0.25; return [x, y, x + 0.155, y, x + 0.155, y + 0.155, x, y + 0.155]; }),
  arc: [0.14, 0.02, -0.1, -0.22].map((y) => [-0.24, y + 0.04, 0, y - 0.05, 0.24, y + 0.04, 0.24, y + 0.13, 0, y + 0.04, -0.24, y + 0.13]),
  shard: SHARD_R.map((r, i) => {
    const a = (i / 6) * TAU + 0.2;
    const b = ((i + 1) / 6) * TAU + 0.2;
    const q = SHARD_R[(i + 1) % 6];
    return [0, 0, Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * q, Math.sin(b) * q];
  }),
};
// facetas: dos por lado, como la talla del prisma
MESH.gem = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * TAU + 0.2;
  const b = a + TAU / 8;
  const p = i % 2 ? 0.3 : 0.27;
  const q = i % 2 ? 0.27 : 0.3;
  return [Math.cos(a + 0.4) * 0.05, Math.sin(a + 0.4) * 0.05, Math.cos(a) * p, Math.sin(a) * p, Math.cos(b) * q, Math.sin(b) * q];
});
// siete plumas en abanico, montadas unas sobre otras
MESH.plume = Array.from({ length: 7 }, (_, i) => {
  const a = Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.42;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [[0.02, 0], [0.12, 0.05], [0.24, 0.042], [0.34, 0], [0.24, -0.042], [0.12, -0.05]].flatMap(([u, v]) => [c * (u - 0.1) - s * v, s * (u - 0.1) + c * v - 0.06]);
});
const trace = (g, P, x, y) => {
  for (let i = 0; i < P.length; i += 2) {
    if (i) g.lineTo(x + P[i], y + P[i + 1]);
    else g.moveTo(x + P[i], y + P[i + 1]);
  }
  g.closePath();
};
// parte fija de la herida (se hornea) · jag(g, r): contorno irregular (ship.js)
export function breachArt(g, c, jag, rot, mesh) {
  g.fillStyle = rad(g, 0, 0, 0.42, [[0, 'rgba(2,6,23,.92)'], [0.45, 'rgba(2,6,23,.6)'], [1, 'rgba(2,6,23,0)']]);
  g.fillRect(-0.45, -0.45, 0.9, 0.9);
  g.save();
  g.rotate(rot);
  g.strokeStyle = 'rgba(2,6,23,.9)';
  g.lineWidth = 0.02;
  g.beginPath();
  for (const [a, l] of [[0.3, 0.42], [2.2, 0.36], [3.7, 0.44], [5.2, 0.33]]) {
    g.moveTo(Math.cos(a) * 0.1, Math.sin(a) * 0.1);
    g.lineTo(Math.cos(a + 0.16) * l * 0.6, Math.sin(a + 0.16) * l * 0.6);
    g.lineTo(Math.cos(a - 0.04) * l, Math.sin(a - 0.04) * l);
  }
  g.stroke();
  g.restore();
  jag(g, 0.17);
  g.fillStyle = mesh === 'slab' ? rad(g, 0, 0, 0.18, [[0, '#fff7ed'], [0.25, c.flame], [0.7, '#5b1f07'], [1, '#0c0605']]) : mesh === 'gem' ? rad(g, 0, 0, 0.19, [[0, '#050818'], [0.42, '#120f3a'], [0.58, '#3b2a8c'], [0.7, '#1d7fa6'], [0.8, '#2fbf8f'], [0.9, '#c9a227'], [1, '#c2417a']]) : mesh === 'plume' ? rad(g, 0, 0, 0.18, [[0, '#ffffff'], [0.35, '#fff3c4'], [0.75, c.b], [1, '#3b0764']]) : '#03060f';
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = mesh === 'slab' || mesh === 'gem' || mesh === 'plume' ? 'rgba(12,6,20,.85)' : rgba(c.a, 0.6);
  g.lineWidth = mesh === 'slab' ? 0.03 : 0.018;
  g.scale(0.56, 0.56);
  g.beginPath();
  for (const P of MESH[mesh]) trace(g, P, 0, 0);
  g.stroke();
  g.restore();
}
const ORBIT = [-0.45, -0.45, 0.9, 0.9];
function orbit(q, c) {
  q.strokeStyle = c.a;
  q.lineWidth = 0.02;
  q.beginPath();
  for (const z of [0, Math.PI]) {
    q.moveTo(Math.cos(z) * 0.41, Math.sin(z) * 0.41);
    q.arc(0, 0, 0.41, z, z + 1.1);
  }
  q.stroke();
}
// (x0, y0): de dónde sale el haz que repara (el núcleo) · tone: color de las piezas nuevas
export function mend(g, c, t, k, wx, wy, mesh, tone, x0 = 0, y0 = 0) {
  const on = Math.min(1, k / 0.12) * (1 - Math.max(0, (k - 0.86) / 0.14));
  if (on <= 0) return;
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  g.globalCompositeOperation = 'lighter';
  const beam = k < 0.72 ? on : on * Math.max(0, 1 - (k - 0.72) / 0.08);
  if (beam > 0 && Math.hypot(wx - x0, wy - y0) > 0.4) {
    g.strokeStyle = c.a;
    for (const [w, a] of [[0.09, 0.22], [0.02, 0.9]]) {
      g.globalAlpha = beam * a * (0.8 + 0.2 * Math.sin(t * 31));
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(wx, wy);
      g.stroke();
    }
  }
  g.globalAlpha = on * 0.8;
  g.drawImage(glowDot(c.a), wx - 0.45, wy - 0.45, 0.9, 0.9);
  // las colocadas, juntas; la que llega, aparte
  g.globalCompositeOperation = 'source-over';
  const M = MESH[mesh];
  const f = Math.max(0, Math.min(M.length - 0.001, ((k - 0.14) / 0.56) * M.length));
  const n = Math.floor(f);
  g.fillStyle = tone;
  g.strokeStyle = c.a;
  g.lineWidth = 0.016;
  g.globalAlpha = on;
  g.beginPath();
  for (let i = 0; i < n + (k > 0.7 ? 1 : 0); i++) trace(g, M[i], wx, wy);
  g.fill();
  g.stroke();
  if (k > 0.14 && k <= 0.7) {
    const p = f - n;
    const far = (1 - p) ** (mesh === 'slab' ? 3 : 2);
    const P = M[n];
    const d = Math.hypot(P[2], P[3]) || 1;
    // hex baja recta hacia su hueco · slab entra de lado · shard vuelve en espiral
    const a = mesh === 'shard' || mesh === 'plume' ? far * 2.6 : 0;
    const ux = mesh === 'slab' ? (wx < 0 ? -1 : 1) : (P[2] * Math.cos(a) - P[3] * Math.sin(a)) / d;
    const uy = mesh === 'slab' ? 0 : (P[2] * Math.sin(a) + P[3] * Math.cos(a)) / d;
    g.globalAlpha = on * Math.min(1, p * 2);
    g.beginPath();
    trace(g, P, wx + ux * far * 0.75, wy + uy * far * 0.75);
    g.fill();
    g.stroke();
  }
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = on * 0.9;
  turn(g, m, t * (mesh === 'shard' ? -2.6 : 1.8), 'orbit', c, ppu, ORBIT, orbit, wx, wy);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
