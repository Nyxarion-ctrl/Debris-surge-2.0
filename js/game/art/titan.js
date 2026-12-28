// GOLDEN TITAN · acorazado de 2189.
//
// Un MONOLITO: pocas masas, enormes y lisas. Blindaje dorado de una pieza sobre un alma de
// grafito que brilla por las juntas, como metal que nunca termina de enfriarse.
//   casco     dos medias corazas que se cierran sobre la espina, donde van dos torretas
//   alas      bloques sueltos, con el espolón adelantado que lleva las otras dos
//   celdas    nueve puertas de misil por ala, a ras del blindaje (se encienden en la andanada)
//   torretas  dos raíles con la carga entre ellos; giran y retroceden (ship.js · titanCannon)
//   motores   dos emisores de campo
// Posiciones que usa el juego (no mover): TITAN_GUNS, celdas y bahía de proa.
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { lin, rad, poly, both, light, edge, plate, seam, within, inset, wire, glass, put } from './tech.js';

const LIT = ['#fff7d6', '#f2c238', '#9c6a10'];
const DIM = ['#c8901c', '#7a4d0c', '#2f1c05'];
const GRAPH = [[0, '#3b3732'], [0.5, '#1c1a18'], [1, '#0a0908']];

const WING = [0.8, -0.42, 1.05, -0.5, 1.14, -1.02, 1.3, -1.2, 1.5, -1.12, 1.67, -0.55, 1.62, 0.42, 1.38, 0.84, 0.86, 0.78, 0.79, 0.3];
const WING_IN = [0.8, -0.42, 1.05, -0.5, 1.14, -1.02, 1.3, -1.2, 1.38, -1.08, 1.45, -0.5, 1.42, 0.36, 1.24, 0.66, 0.86, 0.7, 0.79, 0.3];
const HULL = [0.05, -1.88, 0.22, -1.72, 0.42, -1.2, 0.56, -0.55, 0.68, 0.1, 0.64, 0.72, 0.36, 1.12, 0.17, 1.08, 0.2, 0.55, 0.2, -0.75, 0.13, -1.0, 0.05, -1.1];
const HULL_IN = [0.05, -1.88, 0.13, -1.7, 0.27, -1.18, 0.38, -0.52, 0.46, 0.1, 0.43, 0.66, 0.27, 1.02, 0.17, 1.08, 0.2, 0.55, 0.2, -0.75, 0.13, -1.0, 0.05, -1.1];

// asiento de una torreta: aro de grafito con una guía de luz
function socket(g, c, x, y, k) {
  g.beginPath();
  g.arc(x, y, 0.235 * k, 0, TAU);
  g.fillStyle = rad(g, x, y, 0.24 * k, [[0, '#0a0908'], [0.75, '#2a2724'], [1, '#57504a']]);
  g.fill();
  edge(g, 0.012);
  light(g, c.b, 0.01, (q) => {
    for (const a of [0.5, 3.64]) {
      q.moveTo(x + Math.cos(a) * 0.2 * k, y + Math.sin(a) * 0.2 * k);
      q.arc(x, y, 0.2 * k, a, a + 2.14);
    }
  });
}

// Cabina propia: el PUENTE. Una torre acorazada con visera de cinco ventanas bajo una ceja de oro
function bridge(g, c) {
  both(g, (s) => plate(g, [0, -1.36, 0.17, -1.25, 0.31, -1.0, 0.27, -0.74, 0.12, -0.63, 0, -0.63], [0, -1.36, 0.1, -1.24, 0.18, -1.0, 0.16, -0.78, 0.08, -0.68, 0, -0.68], LIT, DIM, s, -1.36, -0.63));
  // hueco de la visera y sus cinco vidrios
  const X = [-0.25, -0.155, -0.055, 0.055, 0.155, 0.25];
  const Y = (x) => -1.2 + x * x * 3.1;
  inset(g, [-0.275, Y(0.265), -0.16, Y(0.16) - 0.02, 0, -1.225, 0.16, Y(0.16) - 0.02, 0.275, Y(0.265), 0.26, Y(0.265) + 0.15, 0.13, Y(0.13) + 0.15, 0, -1.045, -0.13, Y(0.13) + 0.15, -0.26, Y(0.265) + 0.15], '#1c1a18', '#0a0908');
  for (let i = 0; i < 5; i++) {
    const a = X[i] + 0.009;
    const b = X[i + 1] - 0.009;
    const pane = (q) => poly(q, [a, Y(a) + 0.012, b, Y(b) + 0.012, b * 0.95, Y(b) + 0.125, a * 0.95, Y(a) + 0.125]);
    glass(g, c.a, pane, Y(a), Y(a) + 0.13, 0.18);
    pane(g);
    g.strokeStyle = 'rgba(255,247,214,.55)';
    g.lineWidth = 0.007;
    g.stroke();
    g.fillStyle = 'rgba(255,251,235,.5)'; // el mismo reflejo cruza las cinco
    poly(g, [a, Y(a) + 0.02, a + 0.035, Y(a) + 0.02, a + 0.015, Y(a) + 0.09, a, Y(a) + 0.09]);
    g.fill();
  }
  // techo: lente de mando, dos rejillas de luz y antenas a ras
  g.beginPath();
  g.arc(0, -0.86, 0.062, 0, TAU);
  g.fillStyle = rad(g, 0, -0.86, 0.062, [[0, '#fff7ed'], [0.35, c.b], [1, '#1c0d03']]);
  g.fill();
  edge(g, 0.014, 0.85);
  both(g, () => {
    wire(g, [[0.1, -0.93, 0.17, -0.95], [0.1, -0.89, 0.18, -0.91], [0.1, -0.85, 0.18, -0.87]], '#2f1c05', 0.016, 0.95);
    seam(g, [[0.0, -0.76, 0.16, -0.78]]);
  });
}

export function titanDraw(g, c, guns) {
  both(g, (s) => {
    // motor: bloque de grafito con su emisor
    poly(g, [0.36, 0.85, 0.74, 0.8, 0.78, 1.12, 0.7, 1.26, 0.4, 1.26, 0.32, 1.12]);
    g.fillStyle = lin(g, 0.32, 0.8, 0.78, 1.26, GRAPH);
    g.fill();
    edge(g);
    light(g, c.flame, 0.03, (q) => {
      q.moveTo(0.41, 1.21);
      q.quadraticCurveTo(0.55, 1.25, 0.69, 1.21);
    });
    wire(g, [[0.43, 1.12, 0.67, 1.12], [0.42, 1.06, 0.68, 1.06], [0.42, 1.0, 0.68, 1.0]], c.flame, 0.012, 0.55);
    // unión de campo entre casco y ala: el brillo sale de dentro
    poly(g, [0.55, -0.34, 0.84, -0.3, 0.84, 0.6, 0.6, 0.58]);
    g.fillStyle = '#0a0908';
    g.fill();
    light(g, c.flame, 0.026, (q) => {
      q.moveTo(0.735, -0.24);
      q.lineTo(0.745, 0.52);
    });
    // ala: un solo bloque
    plate(g, WING, WING_IN, LIT, DIM, s, -1.2, 0.85);
    // celdas de misil: 3 × 3 puertas a ras, en un hueco de grafito
    poly(g, [0.84, -0.24, 1.3, -0.24, 1.3, 0.25, 1.24, 0.31, 0.9, 0.31, 0.84, 0.25]);
    g.fillStyle = lin(g, 0.84, -0.24, 1.3, 0.31, GRAPH);
    g.fill();
    edge(g, 0.012);
    g.beginPath();
    for (let i = 0; i < 9; i++) g.roundRect(0.92 + (i % 3) * 0.15 - 0.055, -0.125 + Math.floor(i / 3) * 0.16 - 0.058, 0.11, 0.116, 0.025);
    g.fillStyle = lin(g, 0.86, -0.2, 1.28, 0.28, [[0, '#7a5414'], [0.5, '#4a3110'], [1, '#2b1c08']]);
    g.fill();
    g.strokeStyle = rgba(c.flame, 0.5);
    g.lineWidth = 0.009;
    g.stroke();
    // planchas del ala, cinchas del espolón y escalera de blindaje en el costado
    within(g, WING, () => seam(g, [[1.05, -0.5, 1.46, -0.52, 1.66, -0.55], [1.14, -0.98, 1.42, -0.84, 1.6, -0.82], [0.8, 0.36, 1.42, 0.36, 1.61, 0.42], [1.38, -0.5, 1.4, 0.36]], 0.016));
    g.fillStyle = '#241505';
    for (const y of [-0.42, -0.24, -0.06, 0.12]) {
      poly(g, [1.485, y, 1.635, y - 0.012, 1.63, y + 0.09, 1.482, y + 0.1]);
      g.fill();
    }
    wire(g, [-0.42, -0.24, -0.06, 0.12].map((y) => [1.5, y + 0.05, 1.61, y + 0.04]), c.b, 0.014, 0.8);
    g.fillStyle = mix(c.b, '#3b1d04', 0.45);
    poly(g, [1.17, -1.0, 1.3, -1.12, 1.36, -1.09, 1.18, -0.93]);
    g.fill();
    // radiador: el calor del reactor sale por cuatro bocas
    inset(g, [0.88, 0.42, 1.36, 0.42, 1.22, 0.63, 0.88, 0.66], '#1c1a18', '#0a0908');
    wire(g, [0, 1, 2, 3].map((k) => [0.93, 0.468 + k * 0.047, 1.3 - k * 0.028, 0.462 + k * 0.045]), c.flame, 0.02, 0.75);
    // borde de salida
    light(g, c.a, 0.018, (q) => {
      q.moveTo(0.92, 0.75);
      q.lineTo(1.35, 0.8);
      q.lineTo(1.57, 0.43);
    });
  });

  // alma de grafito: espina con las juntas encendidas
  poly(g, [0, -1.5, 0.16, -1.05, 0.3, -0.7, 0.34, 0.6, 0.24, 1.1, -0.24, 1.1, -0.34, 0.6, -0.3, -0.7, -0.16, -1.05]);
  g.fillStyle = lin(g, 0, -1.5, 0, 1.1, GRAPH);
  g.fill();
  both(g, (s) => {
    plate(g, HULL, HULL_IN, LIT, DIM, s, -1.88, 1.1);
    light(g, c.flame, 0.016, (q) => {
      q.moveTo(0.195, -0.66);
      q.lineTo(0.195, 0.52);
      q.lineTo(0.17, 1.0);
    });
    // planchas del casco, hombrera sobrepuesta y agallas
    within(g, HULL, () => seam(g, [[0.2, -0.36, 0.59, -0.38], [0.2, 0.3, 0.67, 0.28], [0.2, 0.74, 0.62, 0.74], [0.32, 0.3, 0.31, 0.74]], 0.016));
    plate(g, [0.4, -0.66, 0.555, -0.5, 0.65, -0.02, 0.61, 0.12, 0.46, 0.02, 0.36, -0.5], [0.4, -0.66, 0.47, -0.5, 0.54, -0.04, 0.55, 0.08, 0.46, 0.02, 0.36, -0.5], LIT, DIM, s, -0.66, 0.12);
    wire(g, [[0.45, -0.46, 0.53, -0.08]], '#2f1c05', 0.02, 0.8);
    wire(g, [0, 1, 2, 3].map((k) => [0.5, 0.38 + k * 0.075, 0.63 - k * 0.004, 0.36 + k * 0.075]), '#1c1106', 0.03, 0.95);
    wire(g, [0, 1, 2, 3].map((k) => [0.51, 0.385 + k * 0.075, 0.62 - k * 0.004, 0.367 + k * 0.075]), c.flame, 0.011, 0.9);
    // roda: tres galones grabados
    for (const [y, w] of [[-1.62, 0.13], [-1.5, 0.18], [-1.38, 0.2]]) inset(g, [0.07, y, 0.07 + w, y + 0.1, 0.07 + w * 1.02, y + 0.145, 0.07, y + 0.045], '#4a2d08', '#1c1106');
    // corte de unidad en el hombro
    g.fillStyle = mix(c.b, '#3b1d04', 0.35);
    poly(g, [0.45, -1.02, 0.5, -0.8, 0.36, -0.72, 0.32, -0.94]);
    g.fill();
  });
  // bahía de proa: por aquí entra la chatarra
  poly(g, [0, -1.93, 0.075, -1.82, 0.05, -1.66, -0.05, -1.66, -0.075, -1.82]);
  g.fillStyle = '#0a0908';
  g.fill();
  light(g, c.a, 0.014, (q) => {
    q.moveTo(-0.05, -1.8);
    q.lineTo(0, -1.89);
    q.lineTo(0.05, -1.8);
  });
  bridge(g, c);
  for (const [x, y, k] of guns) socket(g, c, x, y, k);
  // reactor de popa
  g.beginPath();
  g.arc(0, 0.86, 0.13, 0, TAU);
  g.fillStyle = rad(g, 0, 0.86, 0.13, [[0, '#fff7ed'], [0.35, c.flame], [0.8, '#4a1d05'], [1, '#0a0908']]);
  g.fill();
  edge(g, 0.012);
}

// ─── Vivo: el calor respira por radiadores y agallas, y la luz sube por los galones de la roda ───
const HEAT = [-1.45, -0.1, 2.9, 0.85];
function heat(g, c) {
  both(g, () => {
    light(g, c.flame, 0.02, (q) => {
      for (let k = 0; k < 4; k++) {
        q.moveTo(0.93, 0.468 + k * 0.047);
        q.lineTo(1.3 - k * 0.028, 0.462 + k * 0.045);
        q.moveTo(0.51, 0.385 + k * 0.075);
        q.lineTo(0.62 - k * 0.004, 0.367 + k * 0.075);
      }
    });
  });
}
const GALON = [-0.35, -0.08, 0.7, 0.3];
function galon(g, c) {
  both(g, () => light(g, c.a, 0.024, (q) => {
    q.moveTo(0.085, 0.03);
    q.lineTo(0.25, 0.122);
  }));
}
export function titanLive(g, c, t, boost) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.min(1, 0.5 + 0.35 * Math.sin(t * 1.7) + boost * 0.4);
  put(g, 'theat', c, ppu, HEAT, heat);
  const f = (t * (0.9 + boost * 2)) % 1.5; // de popa a proa, y una pausa
  if (f < 1) {
    const i = Math.floor(f * 3);
    g.globalAlpha = Math.sin(((f * 3) % 1) * Math.PI);
    g.translate(0, -1.38 - i * 0.12);
    put(g, 'tgalon', c, ppu, GALON, galon);
    g.translate(0, 1.38 + i * 0.12);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// ─── Torreta de raíles (se hornea por partes: ship.js) ───
export function titanRail(g) {
  // un raíl: barra lisa de dos planos con el borde interior caliente
  g.fillStyle = lin(g, -0.03, 0, 0.03, 0, [[0, '#57504a'], [0.45, '#e7e0d6'], [0.55, '#8a8178'], [1, '#1c1a18']]);
  poly(g, [-0.03, -0.1, -0.03, -0.44, -0.012, -0.51, 0.03, -0.51, 0.03, -0.1]);
  g.fill();
  g.strokeStyle = 'rgba(10,9,8,.8)';
  g.lineWidth = 0.008;
  g.stroke();
}
export function titanMount(g) {
  // coraza lisa en rombo alargado, dos planos, y la lente de puntería
  poly(g, [0, -0.165, 0.1, -0.12, 0.145, 0, 0.09, 0.13, 0, 0.165, -0.09, 0.13, -0.145, 0, -0.1, -0.12]);
  g.fillStyle = lin(g, -0.14, -0.15, 0.14, 0.15, [[0, '#fff3c4'], [0.4, '#e0a92a'], [1, '#6b430b']]);
  g.fill();
  g.strokeStyle = '#1c1408';
  g.lineWidth = 0.012;
  g.stroke();
  poly(g, [0, -0.165, 0.1, -0.12, 0.145, 0, 0.09, 0.13, 0, 0.165]);
  g.fillStyle = 'rgba(47,28,5,.45)';
  g.fill();
  seam(g, [[-0.12, -0.03, 0, -0.07, 0.12, -0.03]], 0.01);
  wire(g, [[-0.075, 0.03, -0.055, 0.1], [0.075, 0.03, 0.055, 0.1]], '#2f1c05', 0.014, 0.9);
  g.beginPath();
  g.arc(0, 0.06, 0.036, 0, TAU);
  g.fillStyle = '#0a0908';
  g.fill();
}
