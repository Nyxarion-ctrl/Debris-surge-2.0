// SWARM MATRIARCH · la reina (2189).
//
// Todo nace del HEXÁGONO: un casco de caparazón segmentado con el ojo de la colmena en el pecho y,
// a cada lado, un panal suelto de tres celdas donde duermen los drones.
//   ojo       iris de ocho pétalos que respira (se abre más cuando la colmena está fuera)
//   abdomen   tres placas en flecha con la luz entre ellas
//   panales   celdas unidas al casco por un campo; se vacían al desplegar
// Posiciones que usa el juego: WARDEN_BAYS (celdas), WARDEN_NODES (mandos) y el ojo (0, −0,2).
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { navLamp, lin, rad, poly, both, light, edge, plate, put, seam, within, inset, wire, hexes } from './tech.js';

export const WARDEN_PX = 1.32; // centro de los panales
export const WARDEN_BAYS = [];
for (const s of [-1, 1]) for (const y of [-0.62, -0.02, 0.58]) WARDEN_BAYS.push([s * WARDEN_PX, y, -Math.PI / 2]);
export const WARDEN_NODES = [[-0.36, 0.5], [0.36, 0.5]];
const EYE = -0.2;
const LIT = ['#e6ebe2', '#93a08c', '#3c4a38'];
const DIM = ['#5d6c56', '#2a3627', '#0c130b'];
const HULL = [0.02, -1.9, 0.17, -1.62, 0.42, -1.12, 0.66, -0.5, 0.7, 0.02, 0.6, 0.42, 0.02, 0.42];
const HULL_IN = [0.02, -1.9, 0.08, -1.58, 0.24, -1.08, 0.46, -0.46, 0.5, 0.02, 0.42, 0.42, 0.02, 0.42];
const hex = (x, y, r, k = 0) => Array.from({ length: 12 }, (_, i) => (i % 2 ? y + Math.cos(((i >> 1) / 6) * TAU + k) * r : x + Math.sin(((i >> 1) / 6) * TAU + k) * r));

// Cabina propia: PUENTE DE MANDO. Una sola cúpula cerrada de vidrio ahumado: parabrisas largo a
// proa, costados y luneta, con el techo blindado y montantes del mismo metal que el casco
const COCKPIT = [0, -1.6, 0.125, -1.4, 0.18, -1.03, 0.08, -0.87, -0.08, -0.87, -0.18, -1.03, -0.125, -1.4];
const ROOF = [0, -1.3, 0.066, -1.235, 0.096, -1.05, 0.05, -0.965, -0.05, -0.965, -0.096, -1.05, -0.066, -1.235];
const grow = (P, k) => P.map((v, i) => (i % 2 ? -1.18 + (v + 1.18) * (1 + (k - 1) * 0.55) : v * k));
function cockpit(g, c) {
  // marco: cerámica clara por la izquierda, en sombra por la derecha
  poly(g, grow(COCKPIT, 1.28));
  g.fillStyle = lin(g, -0.22, -1.5, 0.22, -0.85, [[0, '#f2f5ef'], [0.5, '#93a08c'], [1, '#2f3b2c']]);
  g.fill();
  edge(g, 0.015, 0.85);
  // bisel: cada vidrio, el mismo verde con la luz que le toca
  const shade = [0.66, 0.78, 0.86, 0.88, 0.82, 0.7, 0.54]; // desde proa, en el sentido del reloj
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7;
    poly(g, [COCKPIT[i * 2], COCKPIT[i * 2 + 1], COCKPIT[j * 2], COCKPIT[j * 2 + 1], ROOF[j * 2], ROOF[j * 2 + 1], ROOF[i * 2], ROOF[i * 2 + 1]]);
    g.fillStyle = mix(c.a, '#06120a', shade[i]);
    g.fill();
  }
  poly(g, ROOF); // techo
  g.fillStyle = lin(g, -0.09, -1.3, 0.09, -0.96, [[0, '#aab6a3'], [0.5, '#5d6c56'], [1, '#1f2a1c']]);
  g.fill();
  // montantes
  const L = [[...ROOF, ROOF[0], ROOF[1]]];
  for (let i = 0; i < 7; i++) L.push([COCKPIT[i * 2], COCKPIT[i * 2 + 1], ROOF[i * 2], ROOF[i * 2 + 1]]);
  wire(g, L, '#0a1408', 0.03, 0.95);
  wire(g, L, '#a9b5a2', 0.014, 1);
  poly(g, COCKPIT);
  edge(g, 0.013, 0.9);
  // reflejo que cruza el lado de la luz, y la luz de mando en el techo
  poly(g, [-0.022, -1.5, -0.095, -1.385, -0.066, -1.285, -0.022, -1.33]);
  g.fillStyle = 'rgba(236,255,214,.5)';
  g.fill();
  light(g, c.b, 0.01, (q) => {
    q.moveTo(0, -1.2);
    q.lineTo(0, -1.05);
  });
}

export function wardenDraw(g, c) {
  both(g, (s) => {
    // panal: tres celdas con el mismo borde
    for (const y of [-0.62, -0.02, 0.58]) {
      poly(g, hex(WARDEN_PX, y, 0.345));
      g.fillStyle = lin(g, 1.05, y - 0.3, 1.6, y + 0.3, s < 0 ? [[0, LIT[0]], [0.5, LIT[1]], [1, LIT[2]]] : [[0, '#b3beac'], [0.5, '#66735f'], [1, '#253022']]);
      g.fill();
      edge(g);
      poly(g, hex(WARDEN_PX, y, 0.265));
      g.fillStyle = rad(g, WARDEN_PX, y, 0.28, [[0, mix(c.a, '#040803', 0.72)], [0.7, '#0a1207'], [1, '#040803']]);
      g.fill();
      light(g, c.a, 0.012, (q) => {
        const H = hex(WARDEN_PX, y, 0.268);
        for (let i = 0; i < 12; i += 2) (i ? q.lineTo(H[i], H[i + 1]) : q.moveTo(H[i], H[i + 1]));
        q.closePath();
      });
    }
    // celdas: juntas en las esquinas, remate claro y baliza de aterrizaje
    for (const y of [-0.62, -0.02, 0.58]) {
      const A = hex(WARDEN_PX, y, 0.27);
      const B = hex(WARDEN_PX, y, 0.342);
      const L = [];
      for (let i = 0; i < 12; i += 2) L.push([A[i], A[i + 1], B[i], B[i + 1]]);
      seam(g, L);
      wire(g, [[1.24, y + 0.165, 1.32, y + 0.125, 1.4, y + 0.165], [1.24, y + 0.205, 1.32, y + 0.165, 1.4, y + 0.205]], c.a, 0.011, 0.6);
    }
    // gotas de miel entre celda y celda
    for (const y of [-0.32, 0.28]) {
      for (const x of [1.06, 1.58]) {
        poly(g, [x, y - 0.085, x + 0.045, y, x, y + 0.085, x - 0.045, y]);
        g.fillStyle = lin(g, x - 0.04, y - 0.08, x + 0.04, y + 0.08, [[0, '#fff3c4'], [0.4, c.b], [1, mix(c.b, '#2a1402', 0.55)]]);
        g.fill();
        edge(g, 0.011);
      }
    }
    // proa y popa del panal: puntas de caparazón
    plate(g, [1.05, -0.84, 1.32, -1.0, 1.6, -0.84, 1.46, -1.2, 1.3, -1.34], [1.05, -0.84, 1.32, -1.0, 1.34, -1.18, 1.3, -1.34], LIT, DIM, s, -1.34, -0.84);
    poly(g, [1.1, 0.84, 1.32, 0.96, 1.54, 0.84, 1.46, 1.1, 1.18, 1.1]);
    g.fillStyle = lin(g, 1.1, 0.84, 1.5, 1.1, [[0, DIM[0]], [1, DIM[2]]]);
    g.fill();
    edge(g);
    g.fillStyle = c.b;
    for (const k of [0, 1, 2]) {
      const x = 1.14 + k * 0.075;
      poly(g, [x, -0.93 - k * 0.03, x + 0.04, -0.95 - k * 0.03, x + 0.075, -1.06 - k * 0.035, x + 0.035, -1.04 - k * 0.035]);
      g.fill();
    }
    wire(g, [[1.2, 0.98, 1.44, 0.98], [1.21, 1.025, 1.43, 1.025]], c.a, 0.012, 0.6);
    light(g, c.a, 0.024, (q) => {
      q.moveTo(1.22, 1.075);
      q.lineTo(1.42, 1.075);
    });
    // campo que une panal y casco
    light(g, c.a, 0.016, (q) => {
      q.moveTo(0.99, -0.16);
      q.lineTo(0.96, -0.02);
      q.lineTo(0.99, 0.12);
      q.moveTo(0.78, -0.2);
      q.lineTo(0.81, -0.02);
      q.lineTo(0.78, 0.16);
    });
  });

  // élitros de popa: dos hojas sueltas que cubren el abdomen
  both(g, (s) => {
    plate(g, [0.62, 0.56, 0.8, 0.86, 0.74, 1.3, 0.56, 1.02], [0.62, 0.56, 0.68, 0.86, 0.64, 1.14, 0.56, 1.02], LIT, DIM, s, 0.56, 1.3);
    seam(g, [[0.6, 0.8, 0.78, 0.86]]);
    light(g, c.a, 0.016, (q) => {
      q.moveTo(0.59, 1.09);
      q.lineTo(0.72, 1.28);
    });
  });
  // abdomen: tres placas en flecha, de popa a pecho, con la luz entre ellas
  for (const [y, w, h] of [[1.02, 0.24, 0.3], [0.74, 0.38, 0.3], [0.44, 0.54, 0.32]]) {
    both(g, (s) => plate(g, [0, y - 0.1, w, y - 0.18, w * 0.96, y + h * 0.45, 0.02, y + h], [0, y - 0.1, w * 0.62, y - 0.15, w * 0.58, y + h * 0.62, 0, y + h], LIT, DIM, s, y - 0.18, y + h));
    both(g, () => {
      g.fillStyle = mix(c.b, '#2a1402', 0.2);
      poly(g, [w * 0.68, y - 0.05, w * 0.88, y - 0.075, w * 0.86, y + 0.04, w * 0.66, y + 0.07]);
      g.fill();
    });
    light(g, c.a, 0.018, (q) => {
      q.moveTo(-w * 0.86, y + h * 0.5);
      q.lineTo(0, y + h - 0.02);
      q.lineTo(w * 0.86, y + h * 0.5);
    });
  }
  // tórax y cabeza
  poly(g, [0, -1.8, 0.2, -1.2, 0.3, 0.4, -0.3, 0.4, -0.2, -1.2]);
  g.fillStyle = '#050a04';
  g.fill();
  both(g, (s) => {
    plate(g, HULL, HULL_IN, LIT, DIM, s, -1.9, 0.42);
    // panal grabado en el costado, con tres celdas de miel; juntas y branquias
    g.save();
    poly(g, HULL);
    g.clip();
    g.beginPath();
    g.rect(0.3, -0.62, 0.5, 0.75);
    g.clip();
    hexes(g, 0.36, -0.6, 0.8, 0.2, 0.062, 'rgba(6,12,5,.42)', 0.012);
    g.fillStyle = c.b;
    for (const [x, y] of [[0.575, -0.321], [0.628, -0.228], [0.575, -0.135]]) {
      poly(g, hex(x, y, 0.045));
      g.fill();
    }
    g.restore();
    within(g, HULL, () => seam(g, [[0.1, -1.6, 0.2, -1.56], [0.24, -0.86, 0.5, -0.94], [0.44, 0.14, 0.68, 0.16], [0.1, 0.32, 0.4, 0.34]]));
    inset(g, [0.5, 0.2, 0.65, 0.2, 0.6, 0.38, 0.48, 0.38], '#1a2a14', '#030602');
    wire(g, [[0.52, 0.24, 0.625, 0.24], [0.515, 0.285, 0.615, 0.285], [0.51, 0.33, 0.6, 0.33]], c.a, 0.014, 0.85);
    g.fillStyle = c.b;
    poly(g, [0.47, -0.93, 0.55, -0.74, 0.42, -0.62, 0.36, -0.82]);
    g.fill();
    // proa de nave: cuña blindada, toma del sensor y su filo de luz
    plate(g, [0.02, -1.9, 0.105, -1.75, 0.185, -1.52, 0.1, -1.56, 0.05, -1.7], [0.02, -1.9, 0.07, -1.74, 0.12, -1.56, 0.1, -1.56, 0.05, -1.7], LIT, DIM, s, -1.9, -1.5);
    wire(g, [[0.225, -1.4, 0.29, -1.26], [0.25, -1.43, 0.315, -1.29]], c.a, 0.014, 0.85);
    light(g, c.b, 0.014, (q) => {
      q.moveTo(0.055, -1.86);
      q.lineTo(0.13, -1.66);
    });
  });
  // mandos de la colmena
  for (const [x, y] of WARDEN_NODES) {
    poly(g, hex(x, y, 0.105));
    g.fillStyle = '#060c05';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.8);
    g.lineWidth = 0.014;
    g.stroke();
  }
  // cuenca del ojo
  poly(g, hex(0, EYE, 0.48));
  g.fillStyle = lin(g, -0.4, EYE - 0.4, 0.4, EYE + 0.4, [[0, '#39463a'], [0.5, '#a9b5a2'], [1, '#f2f5ef']]);
  g.fill();
  edge(g);
  poly(g, hex(0, EYE, 0.42));
  g.fillStyle = rad(g, 0, EYE, 0.42, [[0, mix(c.a, '#040803', 0.55)], [1, '#030602']]);
  g.fill();
  // seis testigos en los vértices de la cuenca
  const V = hex(0, EYE, 0.45);
  for (let i = 0; i < 12; i += 2) {
    g.beginPath();
    g.arc(V[i], V[i + 1], 0.022, 0, TAU);
    g.fillStyle = i % 4 ? c.a : c.b;
    g.fill();
    edge(g, 0.01);
  }
  cockpit(g, c);
}

// iris: ocho pétalos de vidrio (se hornea y se gira; el tamaño lo da la respiración)
const IRIS = [-0.36, -0.36, 0.72, 0.72];
function iris(g, c) {
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU);
    poly(g, [0.13, 0, 0.3, 0.1, 0.35, 0.21, 0.2, 0.17]);
    g.fillStyle = lin(g, 0.13, 0, 0.34, 0.2, [[0, mix(c.a, '#ffffff', 0.35)], [0.45, mix(c.a, '#0a1405', 0.35)], [1, mix(c.a, '#0a1405', 0.8)]]);
    g.fill();
    g.strokeStyle = rgba(c.glow ?? c.a, 0.5);
    g.lineWidth = 0.008;
    g.stroke();
    g.restore();
  }
}
export function wardenLive(g, c, t, o) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const out = !!o.deployed;
  const breath = 0.5 + 0.5 * Math.sin(t * (out ? 5 : 1.6));
  const k = 1 + breath * 0.12 + (out ? 0.06 : 0);
  const a = t * (out ? 2.6 : 0.7);
  const co = Math.cos(a) * k;
  const si = Math.sin(a) * k;
  g.transform(co, si, -si, co, 0, EYE);
  put(g, 'iris', c, ppu, IRIS, iris);
  g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  // pupila: mira alrededor
  g.globalCompositeOperation = 'lighter';
  const ex = Math.cos(t * 0.9) * 0.03;
  const ey = EYE + Math.sin(t * 1.3) * 0.025;
  const eye = out ? c.b : c.a;
  g.globalAlpha = 0.7 + 0.3 * breath;
  g.drawImage(glowDot(eye), ex - 0.27, ey - 0.27, 0.54, 0.54);
  g.globalAlpha = 1;
  g.drawImage(glowDot('#ffffff'), ex - 0.09, ey - 0.09, 0.18, 0.18);
  // órdenes: un pulso del ojo a cada panal, y los mandos que laten
  const f = (t * (out ? 1.8 : 0.7)) % 1;
  const x = 0.5 + f * 0.55;
  g.globalAlpha = Math.sin(f * Math.PI);
  g.drawImage(glowDot(eye), x - 0.12, -0.1, 0.24, 0.16);
  g.drawImage(glowDot(eye), -x - 0.12, -0.1, 0.24, 0.16);
  // la ronda: una luz pasa de celda en celda
  const n = Math.floor(t * (out ? 6 : 1.6)) % 3;
  const by = -0.62 + n * 0.6;
  g.globalAlpha = 0.55 * Math.sin(((t * (out ? 6 : 1.6)) % 1) * Math.PI);
  g.drawImage(glowDot(eye), WARDEN_PX - 0.36, by - 0.36, 0.72, 0.72);
  g.drawImage(glowDot(eye), -WARDEN_PX - 0.36, by - 0.36, 0.72, 0.72);
  // sensor de proa: late en la punta, y más rápido con la colmena fuera
  g.globalAlpha = 0.45 + 0.4 * Math.sin(t * (out ? 8 : 2.2));
  g.drawImage(glowDot(c.b), -0.17, -1.98, 0.34, 0.4);
  g.globalAlpha = 0.5 + 0.5 * Math.sin(t * (out ? 9 : 3));
  for (const [nx, ny] of WARDEN_NODES) g.drawImage(glowDot(eye), nx - 0.11, ny - 0.11, 0.22, 0.22);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// ─── INTERCEPTOR: la nodriza en pequeño ───
// Misma proa partida con filo ámbar (blindada: embiste con ella), mismo núcleo hexagonal, dos alas
// sueltas y cola por segmentos. No lleva cabina: es un dron. (unidades del dron; ship.js lo hornea)
// open: 0 alas plegadas (dormido en su celda) … 1 desplegadas (en vuelo)
const WROOT = [0.25, 0.02];
const WTIP = [0.845, 0.44];
const fold = (open) => (1 - open) * 0.42;
export function droneTip(open) { // punta del ala derecha: ahí va la luz de navegación
  const a = fold(open);
  const x = WTIP[0] - WROOT[0];
  const y = WTIP[1] - WROOT[1];
  return [WROOT[0] + x * Math.cos(a) - y * Math.sin(a), WROOT[1] + x * Math.sin(a) + y * Math.cos(a)];
}
export function droneArt(g, c, open = 1) {
  const D2 = ['#6b7a63', '#38462f', '#182014']; // sombra algo más clara: a 15 px tiene que leerse
  both(g, (s) => {
    g.save();
    g.translate(WROOT[0], WROOT[1]);
    g.rotate(fold(open));
    g.translate(-WROOT[0], -WROOT[1]);
    plate(g, [0.29, -0.24, 0.52, -0.06, 0.95, 0.42, 0.88, 0.64, 0.56, 0.4, 0.3, 0.34], [0.29, -0.24, 0.52, -0.06, 0.95, 0.42, 0.6, 0.26, 0.3, 0.1], LIT, D2, s, -0.24, 0.62);
    g.fillStyle = c.b;
    poly(g, [0.42, -0.06, 0.53, 0.03, 0.47, 0.13, 0.36, 0.04]);
    g.fill();
    wire(g, [[0.62, 0.11, 0.56, 0.24]], '#0c130b', 0.02, 0.6);
    light(g, c.a, 0.04, (q) => {
      q.moveTo(0.35, 0.335);
      q.lineTo(0.56, 0.38);
      q.lineTo(0.78, 0.535);
    });
    navLamp(g, WTIP[0], WTIP[1], 0.05, s < 0 ? '#f43f5e' : '#34d399');
    g.restore();
    // timón de cola
    plate(g, [0.13, 0.44, 0.3, 0.64, 0.27, 0.88, 0.12, 0.68], [0.13, 0.44, 0.2, 0.62, 0.19, 0.76, 0.12, 0.68], LIT, D2, s, 0.44, 0.88);
  });
  // alma y casco partido, como el de la nodriza
  poly(g, [0, -0.95, 0.09, -0.5, 0.12, 0.6, -0.12, 0.6, -0.09, -0.5]);
  g.fillStyle = '#050a04';
  g.fill();
  both(g, (s) => {
    plate(g, [0.02, -1.04, 0.1, -0.84, 0.22, -0.4, 0.25, 0.06, 0.18, 0.5, 0.02, 0.6], [0.02, -1.04, 0.05, -0.82, 0.13, -0.4, 0.15, 0.06, 0.1, 0.46, 0.02, 0.6], LIT, D2, s, -1.04, 0.6);
    light(g, c.b, 0.034, (q) => {
      q.moveTo(0.065, -0.97);
      q.lineTo(0.15, -0.7);
    });
  });
  // cola por segmentos, con la luz entre placas
  light(g, c.a, 0.026, (q) => {
    for (const [y, w] of [[0.16, 0.2], [0.34, 0.17]]) {
      q.moveTo(-w, y);
      q.lineTo(0, y + 0.08);
      q.lineTo(w, y);
    }
  });
  // núcleo hexagonal: el ojo de la colmena en miniatura
  poly(g, hex(0, -0.2, 0.2));
  g.fillStyle = lin(g, -0.15, -0.36, 0.15, -0.04, [[0, '#f2f5ef'], [0.5, '#93a08c'], [1, '#39463a']]);
  g.fill();
  edge(g, 0.022, 0.85);
  poly(g, hex(0, -0.2, 0.145));
  g.fillStyle = rad(g, 0, -0.2, 0.15, [[0, c.a], [0.6, mix(c.a, '#040803', 0.6)], [1, '#040803']]);
  g.fill();
}
