// QUANTUM VOID · singularidad contenida (2189).
//
// Un vacío abierto por la humanidad y encerrado en un aro. Lo de fuera es ingeniería (segmentos
// numerados, escala, anclas, medidor); lo de dentro no lo controla nadie. Nada de glifos ni runas:
// eso es de los Precursores.
//   aro       contención en segmentos numerados, con escala, testigos y una vena de luz
//   ojo       negro absoluto con el horizonte encendido; el aro pasa por detrás y por delante
//   anclas    cuatro abrazaderas que patrullan el aro y lo sujetan; cada herida apaga una
//   medidor   vigila el horizonte y se altera con la habilidad y con el daño
//   filamentos  líneas de campo entre los emisores (por QFRAME corre la energía)
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, light, part, put, turn, edge, wire } from './tech.js';

const TORUS = [1.9, 0.72, -0.18];
export function torusPoint(t) {
  const [rx, ry, rot] = TORUS;
  const ca = Math.cos(t);
  const sa = Math.sin(t);
  return [ca * rx * Math.cos(rot) - sa * ry * Math.sin(rot), ca * rx * Math.sin(rot) + sa * ry * Math.cos(rot)];
}
// normal hacia fuera del aro en ese punto (para lo que lo cruza de lado a lado)
function torusNormal(t) {
  const [x0, y0] = torusPoint(t - 0.01);
  const [x1, y1] = torusPoint(t + 0.01);
  const L = Math.hypot(x1 - x0, y1 - y0);
  return [(y1 - y0) / L, (x0 - x1) / L];
}
export const QFRAME = [
  [0.1, -1.2, 1.15, -1.35, 1.95, -0.5],
  [0.1, 1.2, 1.35, 1.0, 2.0, -0.2],
  [-0.1, 1.2, -1.15, 1.35, -1.95, 0.5],
  [-0.1, -1.2, -1.35, -1.0, -2.0, 0.2],
];
export function torusHalf(g, c, back) {
  const [rx, ry, rot] = TORUS;
  const a0 = back ? Math.PI : 0;
  const arc = (w, col, dy = 0) => {
    g.beginPath();
    g.ellipse(0, dy, rx, ry, rot, a0, a0 + Math.PI);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  };
  g.save();
  if (back) g.globalAlpha = 0.72;
  arc(0.36, '#07030f');
  arc(0.3, mix('#1e1738', c.b, 0.16)); // plano en sombra
  arc(0.15, mix('#8f84b8', c.b, 0.2), -0.06); // plano iluminado, liso
  arc(0.05, mix('#f3eeff', c.a, 0.08), -0.105);
  arc(0.075, rgba(c.a, 0.25), 0.075);
  arc(0.03, mix(c.a, '#ffffff', 0.45), 0.075); // vena de luz
  // segmentos: junta recta, escala fina, testigo y número grabado
  const J = [];
  const S = [];
  for (let k = 0; k <= 64; k++) {
    const a = a0 + (k / 64) * Math.PI;
    const [x, y] = torusPoint(a);
    const [nx, ny] = torusNormal(a);
    const cut = k % 8 === 0;
    if (cut) J.push([x - nx * 0.145, y - ny * 0.145, x + nx * 0.145, y + ny * 0.145]);
    else if (Math.abs(Math.cos(a)) < 0.95) S.push([x, y - 0.085, x, y - 0.085 + (k % 4 ? 0.028 : 0.05)]);
  }
  wire(g, J.map((f) => f.map((z) => z + 0.012)), '#ffffff', 0.01, 0.45);
  wire(g, J, '#0c0618', 0.018, 0.85);
  wire(g, S, '#1a0f33', 0.011, 0.75);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 20px monospace';
  for (let k = 0; k < 8; k++) {
    const a = a0 + ((k + 0.5) / 8) * Math.PI;
    const [x, y] = torusPoint(a);
    const [nx, ny] = torusNormal(a);
    const w = Math.atan2(ny, nx) - Math.PI / 2; // a lo largo del aro, siempre al derecho
    if (Math.abs(Math.cos(a)) > 0.9) continue; // en los extremos, de canto, no cabe nada legible
    g.save();
    g.translate(x, y - 0.005);
    g.rotate(Math.cos(w) < 0 ? w + Math.PI : w);
    g.scale(0.0045, 0.0045);
    g.fillStyle = 'rgba(26,15,51,.9)';
    g.fillText(`0${(back ? 5 : 1) + (k >> 1)}${k % 2 ? 'B' : 'A'}`, 0, 0);
    g.restore();
    g.fillStyle = k % 3 ? mix(c.a, '#ffffff', 0.4) : c.b;
    const [u, v] = torusPoint(a + 0.12);
    g.fillRect(u - 0.022, v - 0.022, 0.044, 0.03);
  }
  g.restore();
}
// cristal alargado de dos caras (vertical, centrado en 0,0)
export function crystal(g, c, w, h, col = c.b) {
  for (const s of [-1, 1]) {
    poly(g, [0, -h, s * w, -h * 0.12, 0, h]);
    g.fillStyle = lin(g, 0, -h, s * w, h, s < 0 ? [[0, '#ffffff'], [0.35, mix(col, '#ffffff', 0.35)], [1, mix(col, '#12062a', 0.45)]] : [[0, mix(col, '#ffffff', 0.2)], [0.5, mix(col, '#12062a', 0.55)], [1, '#12062a']]);
    g.fill();
  }
  poly(g, [0, -h, w, -h * 0.12, 0, h, -w, -h * 0.12]);
  g.strokeStyle = 'rgba(237,233,254,.6)';
  g.lineWidth = 0.012;
  g.stroke();
}
// El ojo: también se repinta en vivo, para tapar lo que pasa por detrás
export function quantumCore(g, c) {
  g.beginPath();
  g.arc(0, 0, 0.9, 0, TAU);
  g.fillStyle = rad(g, 0, 0, 0.9, [[0, '#000'], [0.63, '#05010d'], [0.7, mix(c.b, '#ffffff', 0.35)], [0.78, rgba(c.b, 0.7)], [1, rgba(c.b, 0)]]);
  g.fill();
  g.beginPath();
  g.arc(0, 0, 0.6, 0, TAU);
  g.fillStyle = '#000';
  g.fill();
}
export function quantumDraw(g, c) {
  light(g, c.b, 0.012, (q) => {
    for (const [x0, y0, cx, cy, x1, y1] of QFRAME) {
      q.moveTo(x0, y0);
      q.quadraticCurveTo(cx, cy, x1, y1);
    }
  });
  torusHalf(g, c, true);
  quantumCore(g, c);
  torusHalf(g, c, false);
  // polos: un cristal que apunta hacia fuera
  for (const s of [-1, 1]) {
    g.save();
    g.scale(1, s);
    g.translate(0, 1.3);
    g.scale(1, -1);
    crystal(g, c, 0.14, 0.36);
    // garra de obsidiana y dos esquirlas que la escoltan
    for (const k of [-1, 1]) {
      poly(g, [k * 0.05, 0.3, k * 0.2, 0.12, k * 0.25, -0.12, k * 0.17, 0.02, k * 0.07, 0.17]);
      g.fillStyle = lin(g, -0.25, 0, 0.25, 0.2, [[0, '#c9bdf0'], [0.5, '#4b3b7a'], [1, '#160c2c']]);
      g.fill();
      edge(g, 0.012);
      poly(g, [k * 0.35, 0.04, k * 0.395, 0.13, k * 0.35, 0.26, k * 0.305, 0.13]);
      g.fillStyle = lin(g, k * 0.35 - 0.04, 0, k * 0.35 + 0.04, 0.26, [[0, '#ffffff'], [0.4, c.a], [1, '#1e1238']]);
      g.fill();
      edge(g, 0.01);
    }
    g.restore();
    // extremos: cristal en la dirección del aro
    const [x, y] = torusPoint(s > 0 ? 0 : Math.PI);
    g.save();
    g.translate(x * 1.16, y * 1.16);
    g.rotate(Math.atan2(y, x) + Math.PI / 2);
    crystal(g, c, 0.12, 0.27);
    // corona del extremo: dos puntas que lo sujetan sin tocarlo
    for (const k of [-1, 1]) {
      poly(g, [k * 0.17, 0.2, k * 0.24, 0.02, k * 0.19, -0.2, k * 0.14, 0.02]);
      g.fillStyle = lin(g, -0.24, 0, 0.24, 0, [[0, '#c9bdf0'], [0.5, '#4b3b7a'], [1, '#160c2c']]);
      g.fill();
      edge(g, 0.011);
    }
    g.restore();
  }
}
// Ancla: abrazadera cerámica que cruza el aro (x hacia fuera). Encendida o apagada
const RUN = [-0.32, -0.24, 0.64, 0.48];
const anchor = (on) => (g, c) => {
  for (const s of [-1, 1]) { // mordazas
    poly(g, [s * 0.13, -0.17, s * 0.25, -0.12, s * 0.285, 0, s * 0.25, 0.12, s * 0.13, 0.17]);
    g.fillStyle = lin(g, 0, -0.17, 0, 0.17, [[0, '#ffffff'], [0.45, '#b9aee0'], [1, '#40306e']]);
    g.fill();
    edge(g, 0.014, 0.85);
    wire(g, [[s * 0.17, -0.1, s * 0.225, -0.075], [s * 0.17, 0.1, s * 0.225, 0.075]], '#1a0f33', 0.014, 0.9);
  }
  poly(g, [-0.17, -0.1, -0.12, -0.14, 0.12, -0.14, 0.17, -0.1, 0.17, 0.1, 0.12, 0.14, -0.12, 0.14, -0.17, 0.1]); // puente
  g.fillStyle = lin(g, 0, -0.14, 0, 0.14, [[0, '#efeaff'], [0.5, '#8f82bd'], [1, '#2a1c4e']]);
  g.fill();
  edge(g, 0.014, 0.85);
  poly(g, [-0.11, -0.055, 0.11, -0.055, 0.11, 0.055, -0.11, 0.055]); // ventana
  g.fillStyle = '#07030f';
  g.fill();
  edge(g, 0.01);
  if (on) {
    light(g, c.b, 0.042, (q) => {
      q.moveTo(-0.065, 0);
      q.lineTo(0.065, 0);
    });
    light(g, c.a, 0.016, (q) => {
      for (const s of [-1, 1]) {
        q.moveTo(s * 0.262, -0.04);
        q.lineTo(s * 0.262, 0.04);
      }
    });
  } else wire(g, [[-0.08, -0.03, -0.01, 0.012, 0.03, -0.02, 0.08, 0.03]], '#6b5a8e', 0.014, 0.9); // rota
};
const LIVE_ANCHOR = anchor(true);
const DEAD_ANCHOR = anchor(false);

// ─── Vivo ───
// Todo lo que gira se dibuja en dos pasadas: lo de DETRÁS, el ojo encima (lo tapa) y lo de DELANTE.
const EYE = [-0.95, -0.95, 1.9, 1.9];
function eye(g, c) { // el ojo y el tramo de aro que lo cruza
  quantumCore(g, c);
  torusHalf(g, c, false);
  g.globalCompositeOperation = 'destination-in'; // borde suave: no se nota el parche
  g.fillStyle = rad(g, 0, 0, 0.95, [[0, '#000'], [0.82, '#000'], [0.98, 'rgba(0,0,0,0)']]);
  g.fillRect(-0.95, -0.95, 1.9, 1.9);
}
const DISK = [-0.92, -0.92, 1.84, 1.84];
function disk(g, c) { // luz que cae en espiral al horizonte
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    // brazo que se afila en las dos puntas
    const wide = (f) => Math.min(1, f * 5) * (1 - f);
    const at = (f, w) => [Math.cos(a + f * 1.7) * (0.62 + f * 0.26 + w), Math.sin(a + f * 1.7) * (0.62 + f * 0.26 + w)];
    const pts = [];
    for (let k = 0; k <= 24; k++) pts.push(...at(k / 24, 0.045 * wide(k / 24)));
    for (let k = 24; k >= 0; k--) pts.push(...at(k / 24, -0.025 * wide(k / 24)));
    poly(g, pts);
    const [x0, y0] = at(0, 0);
    const [x1, y1] = at(1, 0);
    const col = i % 2 ? c.a : '#ffffff';
    g.fillStyle = lin(g, x0, y0, x1, y1, [[0, rgba(col, 0.85)], [1, rgba(col, 0)]]);
    g.fill();
  }
}
// medidor del horizonte: escala de 72 marcas y tres sectores (se tapa con el aro grande)
const GAUGE = [-1.14, -1.14, 2.28, 2.28];
function gauge(g, c) {
  const L = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const r = i % 6 ? 1.05 : 1.0;
    L.push([Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 1.085, Math.sin(a) * 1.085]);
  }
  wire(g, L, mix(c.a, '#ffffff', 0.3), 0.012, 0.75);
  for (const [w, r, al, h] of [[0.01, 1.11, 0.4, TAU / 3], [0.035, 1.105, 0.85, 0.5]]) {
    g.strokeStyle = rgba(mix(c.a, '#ffffff', 0.25), al);
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.arc(0, 0, r, a, a + h);
    }
    g.stroke();
  }
  poly(g, [0, -0.93, 0.05, -1.02, -0.05, -1.02]); // aguja
  g.fillStyle = c.b;
  g.fill();
}
const JET = [-0.14, 0, 0.28, 1];
function jet(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (const [w, a] of [[0.12, 0.3], [0.045, 0.9]]) {
    g.fillStyle = lin(g, 0, 0, 0, 1, [[0, rgba(c.a, a)], [1, rgba(c.a, 0)]]);
    poly(g, [0, 0, w, 0.16, 0, 1, -w, 0.16]);
    g.fill();
  }
}
const smooth = (v) => v * v * (3 - 2 * v);
export function quantumLive(g, c, t, o) {
  const B = o.boost ? 1 : 0;
  const dmg = Math.min(4, o.dmg ?? 0);
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const back = () => g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  const pass = (front) => {
    // cuatro anclas: las heridas las apagan una a una
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + t * (0.33 + B * 0.84) + 0.35;
      if (Math.sin(a) >= 0 !== front) continue;
      const [x, y] = torusPoint(a);
      const z = smooth((Math.sin(a) + 1) / 2); // 0 = al fondo, 1 = al frente
      const [nx, ny] = torusNormal(a);
      const q = 0.82 + 0.18 * z;
      const on = i >= dmg;
      g.transform(nx * q, ny * q, -ny * q, nx * q, x, y);
      g.globalAlpha = 0.9 + 0.1 * z;
      put(g, on ? 'qanc' : 'qancx', c, ppu, RUN, on ? LIVE_ANCHOR : DEAD_ANCHOR);
      back();
    }
    // dos cargas de luz con su estela
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      for (let j = 0; j < 2; j++) {
        const a = t * (2.2 + B * 3) + k * Math.PI - j * 0.2;
        if (Math.sin(a) >= 0 !== front) continue;
        const [x, y] = torusPoint(a);
        const z = smooth((Math.sin(a) + 1) / 2);
        const s = (0.36 - j * 0.14) * (0.7 + 0.3 * z);
        g.globalAlpha = (1 - j * 0.45) * (0.45 + 0.5 * z);
        g.drawImage(glowDot(k ? c.b : '#ffffff'), x - s / 2, y - s / 2, s, s);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  };
  // la energía corre por dos filamentos cada vez
  g.globalCompositeOperation = 'lighter';
  const f = t * (0.6 + B * 0.8);
  const p = f % 1;
  const n = Math.floor(f) % 2;
  g.globalAlpha = 0.9 * Math.sin(p * Math.PI);
  for (let k = n; k < 4; k += 2) {
    const [x0, y0, cx, cy, x1, y1] = QFRAME[k];
    const w = 1 - p;
    g.drawImage(glowDot(c.a), w * w * x0 + 2 * w * p * cx + p * p * x1 - 0.12, w * w * y0 + 2 * w * p * cy + p * p * y1 - 0.12, 0.24, 0.24);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.7 + 0.2 * Math.sin(t * 1.4);
  // tranquilo, el medidor deriva; con daño o con la habilidad, da tirones
  const fret = B * 0.3 + dmg * 0.06;
  turn(g, m, t * 0.25 + fret * (Math.sin(t * 7.3) + 0.6 * Math.sin(t * 17.1)), 'qgauge', c, ppu, GAUGE, gauge);
  g.globalAlpha = 1;
  pass(false);
  put(g, 'eye', c, ppu, EYE, eye);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.85 + 0.15 * Math.sin(t * 3);
  turn(g, m, -t * 1.9, 'disk', c, ppu, DISK, disk);
  // chorros de los polos
  const j = part('jet', c, ppu, JET, jet);
  for (const s of [-1, 1]) {
    g.globalAlpha = 0.6 + 0.25 * Math.sin(t * 11 + s);
    g.transform(1, 0, 0, s, 0, s * 1.63);
    g.drawImage(j, -0.14, 0, 0.28, 0.5 + 0.18 * Math.sin(t * 7 + s) + B * 0.4);
    back();
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  pass(true);
}
