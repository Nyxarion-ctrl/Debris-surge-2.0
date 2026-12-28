// CHRONO BASTION · fortaleza de tiempo (2189).
//
// Un GIROSCOPIO: una quilla fija con proa y popa y, a su alrededor, anillos que viven cada uno a
// su propio ritmo. El tiempo se lee en cómo se mueven, no en una esfera de reloj:
//   bastión   cuatro escudos de cerámica que avanzan A SALTOS (el pulso del tiempo local)
//   cuna      aro fijo en dos mitades: lo que aguanta la nave
//   doce      anillo de 12 cristales que gira al revés, sin parar
//   instante  aro fino y rápido alrededor del núcleo
//   núcleo    una gota de tiempo detenido: dos lóbulos de luz que se persiguen
// Coste: cada anillo es UNA imagen que solo se gira.
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, both, light, edge, plate, turn, seam, inset, wire, glass } from './tech.js';

const LIT = ['#f8fafc', '#cfdbe8', '#7f94ae'];
const DIM = ['#9fb2c8', '#5b708c', '#26354c'];

// tramo de anillo: de r0 a r1 entre dos ángulos
const arcBand = (g, r0, r1, a0, a1) => {
  g.moveTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
  g.arc(0, 0, r1, a0, a1);
  g.arc(0, 0, r0, a1, a0, true);
  g.closePath();
};

const ray = (a, r0, r1) => [Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1];

// Cabina propia: una ESFERA ARMILAR. Cúpula redonda con sus meridianos y un bisel de doce marcas
function dome(g, c, x, y) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, 0.225, 0, TAU);
  g.fillStyle = lin(g, -0.2, -0.2, 0.2, 0.2, [[0, '#ffffff'], [0.5, '#b4c3d6'], [1, '#46566f']]);
  g.fill();
  edge(g, 0.014, 0.8);
  wire(g, Array.from({ length: 12 }, (_, i) => ray((i / 12) * TAU, 0.183, i % 3 ? 0.2 : 0.215)), '#0b1a33', 0.013, 0.85);
  const ball = (q) => {
    q.beginPath();
    q.arc(0, 0, 0.17, 0, TAU);
  };
  glass(g, c.a, ball, -0.17, 0.17, 0.35);
  edge(g, 0.012, 0.8);
  g.save();
  ball(g);
  g.clip();
  g.strokeStyle = 'rgba(224,242,254,.55)';
  g.lineWidth = 0.009;
  for (const k of [0.045, 0.115]) {
    g.beginPath();
    g.ellipse(0, 0, k, 0.17, 0, 0, TAU);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(0, 0.02, 0.17, 0.055, 0, 0, TAU);
  g.stroke();
  g.restore();
  // brillo en media luna, el de una bola de vidrio
  g.beginPath();
  g.arc(0, 0, 0.15, Math.PI * 1.02, Math.PI * 1.62);
  g.arc(0.035, 0.035, 0.145, Math.PI * 1.56, Math.PI * 1.08, true);
  g.closePath();
  g.fillStyle = 'rgba(240,250,255,.6)';
  g.fill();
  light(g, c.a, 0.011, (q) => q.arc(0, 0, 0.1, -2.2, -0.94));
  g.restore();
}

// ─── Fijo: quilla, cuna y pozo del núcleo ───
export function chronoDraw(g, c) {
  // cuna: dos mitades de cerámica con dos planos
  both(g, (s) => {
    const a0 = -1.12;
    const a1 = 1.12;
    g.beginPath();
    arcBand(g, 1.1, 1.36, a0, a1);
    g.fillStyle = lin(g, 0.6, -1.2, 1.2, 1.2, s < 0 ? [[0, LIT[0]], [0.5, LIT[1]], [1, LIT[2]]] : [[0, '#dfe8f2'], [0.5, '#a3b5ca'], [1, '#5d7089']]);
    g.fill();
    g.beginPath();
    arcBand(g, 1.25, 1.36, a0, a1);
    g.fillStyle = lin(g, 0.6, -1.2, 1.2, 1.2, [[0, DIM[0]], [0.5, DIM[1]], [1, DIM[2]]]);
    g.fill();
    g.beginPath();
    arcBand(g, 1.1, 1.36, a0, a1);
    edge(g);
    // escala grabada, juntas y dos testigos por brazo
    const T = [];
    for (let k = -12; k <= 12; k++) if (Math.abs(k) > 2) T.push(ray(k * 0.085, 1.265, k % 4 ? 1.29 : 1.32));
    wire(g, T, '#e0f2fe', 0.012, 0.6);
    seam(g, [ray(0.5, 1.1, 1.36), ray(-0.5, 1.1, 1.36), ray(0.93, 1.1, 1.36), ray(-0.93, 1.1, 1.36)]);
    for (const a of [-0.72, 0.72]) {
      g.save();
      g.rotate(a);
      inset(g, [1.14, -0.09, 1.225, -0.07, 1.225, 0.07, 1.14, 0.09]);
      wire(g, [[1.165, -0.045, 1.2, 0], [1.2, 0, 1.165, 0.045]], c.b, 0.014, 0.95);
      g.restore();
    }
    // costado: ancla de campo que sujeta los escudos
    poly(g, [1.22, -0.2, 1.46, -0.11, 1.46, 0.11, 1.22, 0.2]);
    g.fillStyle = lin(g, 1.2, -0.2, 1.46, 0.2, [[0, '#1b2a4d'], [1, '#050b1c']]);
    g.fill();
    edge(g);
    light(g, c.b, 0.02, (q) => {
      q.moveTo(1.44, -0.07);
      q.lineTo(1.44, 0.07);
    });
    light(g, c.a, 0.014, (q) => q.arc(0, 0, 1.115, a0 + 0.08, a1 - 0.08));
  });

  // quilla: proa larga y popa corta, un solo eje, con el alma de vidrio en la junta
  g.fillStyle = '#050b1c';
  g.fillRect(-0.04, -1.8, 0.08, 3.3);
  both(g, (s) => {
    plate(g, [0.02, -2.0, 0.13, -1.72, 0.27, -1.24, 0.2, -0.66, 0.02, -0.6], [0.02, -2.0, 0.055, -1.68, 0.14, -1.2, 0.1, -0.66, 0.02, -0.6], LIT, DIM, s, -2, -0.6);
    plate(g, [0.02, 0.6, 0.2, 0.66, 0.29, 1.2, 0.16, 1.62, 0.02, 1.5], [0.02, 0.6, 0.1, 0.66, 0.15, 1.2, 0.08, 1.52, 0.02, 1.5], LIT, DIM, s, 0.6, 1.6);
    // marca de la unidad
    g.fillStyle = c.b;
    poly(g, [0.262, -1.21, 0.24, -1.05, 0.13, -1.0, 0.145, -1.16]);
    g.fill();
    light(g, c.b, 0.014, (q) => {
      q.moveTo(0.09, 0.78);
      q.lineTo(0.12, 1.22);
      q.lineTo(0.07, 1.42);
    });
  });
  both(g, (s) => {
    seam(g, [[0.02, -1.62, 0.15, -1.56], [0.02, -0.82, 0.21, -0.78], [0.11, 0.86, 0.23, 0.84], [0.14, 1.12, 0.28, 1.1]]);
    wire(g, [[0.17, 0.92, 0.23, 0.9], [0.18, 0.97, 0.24, 0.95], [0.19, 1.02, 0.25, 1.0]], '#0b1a33', 0.018, 0.85);
    // timón suelto de popa
    plate(g, [0.32, 1.2, 0.42, 1.32, 0.39, 1.5, 0.25, 1.44], [0.32, 1.2, 0.36, 1.32, 0.33, 1.47, 0.25, 1.44], LIT, DIM, s, 1.2, 1.5);
    light(g, c.a, 0.014, (q) => {
      q.moveTo(0.27, 1.475);
      q.lineTo(0.375, 1.515);
    });
  });
  dome(g, c, 0, -1.2);
  light(g, c.a, 0.024, (q) => {
    q.moveTo(-0.12, 1.56);
    q.lineTo(0, 1.48);
    q.lineTo(0.12, 1.56);
  });

  // hombros que abrazan el núcleo: cuatro garras de cristal negro
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i / 4) * TAU + TAU / 8);
    poly(g, [0.6, -0.13, 0.72, -0.07, 0.72, 0.07, 0.6, 0.13]);
    g.fillStyle = lin(g, 0.6, -0.1, 0.72, 0.1, [[0, '#dfe8f2'], [1, '#46566f']]);
    g.fill();
    edge(g);
    g.restore();
  }
  // pozo del núcleo
  g.beginPath();
  g.arc(0, 0, 0.66, 0, TAU);
  g.fillStyle = lin(g, -0.45, -0.5, 0.45, 0.5, [[0, '#475569'], [0.5, '#aebccd'], [1, '#f8fafc']]);
  g.fill();
  edge(g);
  wire(g, Array.from({ length: 48 }, (_, i) => ray((i / 48) * TAU, 0.612, i % 4 ? 0.63 : 0.648)), '#0b1a33', 0.012, 0.8);
  g.beginPath();
  g.arc(0, 0, 0.6, 0, TAU);
  g.fillStyle = rad(g, 0, 0, 0.6, [[0, mix(c.a, '#020617', 0.62)], [0.6, '#061022'], [1, '#02040b']]);
  g.fill();
}

// ─── Anillos horneados ───
const SHIELD = [-1.98, -1.98, 3.96, 3.96];
function shields(g, c) {
  for (let i = 0; i < 4; i++) {
    const m = (i / 4) * TAU + TAU / 8;
    const h = 0.56;
    g.beginPath();
    arcBand(g, 1.56, 1.86, m - h, m + h);
    g.fillStyle = lin(g, -1.2, -1.6, 1.2, 1.6, [[0, '#dfe8f2'], [0.5, '#8299b5'], [1, '#33455f']]);
    g.fill();
    g.beginPath();
    arcBand(g, 1.56, 1.68, m - h, m + h);
    g.fillStyle = lin(g, -1.2, -1.6, 1.2, 1.6, [[0, '#ffffff'], [0.5, '#cfdbe8'], [1, '#7f94ae']]);
    g.fill();
    g.beginPath();
    arcBand(g, 1.56, 1.86, m - h, m + h);
    edge(g, 0.018);
    // ventana de vidrio en el centro de cada escudo
    g.beginPath();
    arcBand(g, 1.7, 1.79, m - 0.2, m + 0.2);
    g.fillStyle = '#071022';
    g.fill();
    // tres glifos en la ventana (antes, tres luces en una caja)
    for (const k of [-0.12, 0, 0.12]) {
      const x = Math.cos(m + k) * 1.745;
      const y = Math.sin(m + k) * 1.745;
      poly(g, [x, y - 0.034, x + 0.034, y, x, y + 0.034, x - 0.034, y]);
      g.fillStyle = k ? c.b : '#f0fdfa';
      g.fill();
    }
    // juntas, escala fina y dientes de cristal en el canto
    seam(g, [ray(m - 0.3, 1.56, 1.86), ray(m + 0.3, 1.56, 1.86)], 0.016);
    const T = [];
    for (let k = -13; k <= 13; k++) if (Math.abs(k) > 6) T.push(ray(m + k * 0.04, 1.7, k % 3 ? 1.725 : 1.76));
    wire(g, T, '#e0f2fe', 0.012, 0.55);
    for (const k of [-0.43, -0.15, 0.15, 0.43]) {
      const p = ray(m + k - 0.05, 1.875, 1.95);
      const q = ray(m + k + 0.05, 1.875, 1.95);
      poly(g, [p[0], p[1], ...ray(m + k - 0.025, 1.95, 0).slice(0, 2), ...ray(m + k + 0.025, 1.95, 0).slice(0, 2), q[0], q[1]]);
      g.fillStyle = mix(c.a, '#0b2036', 0.25);
      g.fill();
      edge(g, 0.01);
    }
    light(g, c.a, 0.018, (q) => q.arc(0, 0, 1.575, m - h + 0.06, m + h - 0.06));
  }
}
const TWELVE = [-1.06, -1.06, 2.12, 2.12];
function twelve(g, c) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.save();
    g.rotate(a);
    const big = i % 3 === 0;
    const w = big ? 0.085 : 0.055;
    poly(g, [0, -1.03, w, -0.93, w * 0.7, -0.79, 0, big ? -0.73 : -0.76, -w * 0.7, -0.79, -w, -0.93]);
    g.fillStyle = lin(g, -w, -1, w, -0.75, big ? [[0, '#f0fdfa'], [0.4, c.b], [1, mix(c.b, '#031018', 0.6)]] : [[0, '#e0f2fe'], [0.4, c.a], [1, mix(c.a, '#031018', 0.65)]]);
    g.fill();
    g.strokeStyle = 'rgba(240,249,255,.55)';
    g.lineWidth = 0.01;
    g.stroke();
    g.restore();
  }
}
const NOW = [-0.76, -0.76, 1.52, 1.52];
function instant(g, c) {
  light(g, c.a, 0.022, (q) => q.arc(0, 0, 0.705, 0.35, TAU - 0.35));
  g.globalCompositeOperation = 'lighter';
  g.drawImage(glowDot('#ffffff'), 0.705 * Math.cos(0.35) - 0.05, 0.705 * Math.sin(0.35) - 0.05, 0.1, 0.1);
}
const DROP = [-0.56, -0.56, 1.12, 1.12];
function drop(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (const [z, col] of [[0, c.a], [Math.PI, c.b]]) {
    g.save();
    g.rotate(z);
    // lóbulo: media gota que se afina hacia el centro
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(0.06, -0.3, 0.34, -0.44, 0.47, -0.12);
    g.bezierCurveTo(0.48, 0.12, 0.2, 0.1, 0, 0);
    g.closePath();
    g.fillStyle = lin(g, 0, 0, 0.45, -0.25, [[0, '#ffffff'], [0.35, rgba(col, 0.85)], [1, rgba(col, 0.12)]]);
    g.fill();
    g.strokeStyle = rgba(mix(col, '#ffffff', 0.5), 0.9);
    g.lineWidth = 0.014;
    g.stroke();
    g.restore();
  }
}

// péndulo: una pesa de cristal que corre por la cuna
const BOB = [1.12, -0.1, 0.24, 0.2];
function bob(g, c) {
  poly(g, [1.16, 0, 1.235, -0.075, 1.31, 0, 1.235, 0.075]);
  g.fillStyle = lin(g, 1.16, -0.07, 1.31, 0.07, [[0, '#ffffff'], [0.45, c.b], [1, mix(c.b, '#031018', 0.6)]]);
  g.fill();
  edge(g, 0.012);
  light(g, c.b, 0.01, (q) => {
    q.moveTo(1.2, 0);
    q.lineTo(1.27, 0);
  });
}

// El bastión avanza a saltos: un octavo de vuelta cada 1,5 s, con frenada elástica
const tick = (t) => {
  const s = t / 1.5;
  const f = Math.min(1, (s % 1) / 0.3);
  const e = 1 - (1 - f) ** 3 * Math.cos(f * 7);
  return ((Math.floor(s) + e) * TAU) / 8;
};
// debajo del casco: los escudos. t null: pose fija (siluetas y miniaturas)
export function chronoUnder(g, c, t, boost = 0, dmg = 0) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  let a = t == null ? 0 : tick(t);
  if (dmg >= 2) a += Math.sin(t * 9) * 0.025; // dañado: el mecanismo vacila
  turn(g, m, a, 'cshield', c, ppu, SHIELD, shields);
  if (boost > 0.05) { // estasis: el bastión entero se enciende
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = boost * 0.5;
    turn(g, m, a, 'cshield', c, ppu, SHIELD, shields);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}
export function chronoLive(g, c, t, o) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const boost = o.boost ?? 0;
  turn(g, m, -t * 0.32, 'c12', c, ppu, TWELVE, twelve);
  const sw = Math.sin(t * 2.09) * 0.42; // un vaivén por cada dos saltos del bastión
  turn(g, m, 0.62 + sw * 0.9, 'cbob', c, ppu, BOB, bob);
  turn(g, m, Math.PI + 0.62 + sw * 0.9, 'cbob', c, ppu, BOB, bob);
  g.globalCompositeOperation = 'lighter';
  turn(g, m, t * 2.1, 'cnow', c, ppu, NOW, instant);
  // onda de tiempo: nace en el núcleo con cada salto del bastión y muere en la cuna
  const k = Math.min(1, ((t / 1.5) % 1) / 0.75);
  if (k < 1) {
    g.globalAlpha = (1 - k) * 0.7;
    g.strokeStyle = c.a;
    g.lineWidth = 0.05 * (1 - k) + 0.012;
    g.beginPath();
    g.arc(0, 0, 0.2 + k * 0.95, 0, TAU);
    g.stroke();
  }
  const b = 0.75 + 0.2 * Math.sin(t * 2.4) + boost * 0.4;
  g.globalAlpha = Math.min(1, b);
  g.drawImage(glowDot(boost > 0.05 ? '#ffffff' : c.a), -0.42, -0.42, 0.84, 0.84);
  g.globalAlpha = 1;
  turn(g, m, t * 0.9, 'cdrop', c, ppu, DROP, drop);
  // emisor de popa
  g.globalAlpha = 0.6 + 0.3 * Math.sin(t * 5);
  g.drawImage(glowDot(c.a), -0.26, 1.42, 0.52, 0.4);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
