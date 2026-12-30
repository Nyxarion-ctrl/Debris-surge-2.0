// SATÉLITE · restos de los satélites de 2041: kapton dorado, celdas azules y pintura blanca, con el
// filo ámbar de su familia. 10 diseños. Lo que aún se mueve va en SAT_LIFE (art/live.js).
import { TAU, bolt, circle, cracks, radial, stencil } from './kit.js';
import { sin, cos, fr, glow, disc, wire, chevrons } from './lifekit.js';
import {
  P, oval, box, INK, ink, fill, rim, drop, tube, barrel, knob, groove, worn, raw, hull, clipTo,
  TI, STEEL, WHITE, GOLD, COPPER, CELL, S_RIM,
} from './scrap.js';

const AMBER = '#ffb020';
const PCB = ['#8ff0b0', '#168a4c', '#053019'];
const WIRES = [['#ffb1a6', '#e23b30', '#5c0f0d'], ['#ffeeb0', '#eaa21c', '#6b3c05'], ['#c4f1ff', '#1f9fd6', '#0a3a5c']];

// Cables que asoman de una rotura, abiertos en abanico
function loom(g, x, y, a, len = 0.5, w = 0.1) {
  for (const [i, c] of WIRES.entries()) {
    const q = a + (i - 1) * 0.75;
    const l = len * (0.8 + i * 0.14);
    const p = [x, y, x + Math.cos(a) * l * 0.35, y + Math.sin(a) * l * 0.35, x + Math.cos(q) * l, y + Math.sin(q) * l, x + Math.cos(q) * l, y + Math.sin(q) * l];
    tube(g, p, w, c, { soft: true });
    knob(g, p[4], p[5], w * 0.5, COPPER, 0.025);
  }
}
// Manta dorada: reflejos en diagonal, como papel arrugado
const crinkle = (g, path, rnd) => clipTo(g, path, () => {
  for (let i = 0; i < 9; i++) {
    const x = -1 + rnd() * 2;
    const y = -1 + rnd() * 2;
    const s = 0.12 + rnd() * 0.22;
    fill(g, P(x, y, x + s, y - s * 0.7, x + s * 1.4, y + s * 0.3, x + s * 0.4, y + s * 0.8), i % 2 ? '#fff6cf' : '#7a3c06', i % 2 ? 0.5 : 0.32);
  }
});
// Rejilla de celdas solares: n × m dentro de una caja
function cells(g, x, y, w, h, n, m, dead = () => false) {
  const cw = w / n;
  const ch = h / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const c = box(x + i * cw + 0.018, y + j * ch + 0.018, cw - 0.036, ch - 0.036, 0.03);
    c(g);
    const gr = g.createLinearGradient(x + i * cw, y + j * ch, x + (i + 1) * cw, y + (j + 1) * ch);
    if (dead(i, j)) gr.addColorStop(0, '#26304a'), gr.addColorStop(1, '#090d18');
    else for (const [t, q] of [[0, CELL[0]], [0.45, CELL[1]], [1, CELL[2]]]) gr.addColorStop(t, q);
    g.fillStyle = gr;
    g.fill();
    fill(g, box(x + (i + 0.5) * cw - 0.01, y + j * ch + 0.02, 0.02, ch - 0.04, 0), '#cfe0ff', 0.4);
  }
}

const WHEEL = 0.58; // rotor de la rueda de reacción
const ION = [0.06, -0.3, 0.62, 0.4]; // boca del propulsor
const LENS = [0.31, -0.62, 0.36, 0.2]; // objetivo del seguidor de estrellas

export const SATELLITE = {
  // Tarjeta de a bordo partida
  s_board(g, rnd) {
    g.rotate(0.1);
    const B = P(-0.92, -0.8, 0.92, -0.8, 0.92, 0.5, 0.62, 0.42, 0.44, 0.72, 0.14, 0.5, -0.12, 0.8, -0.92, 0.8);
    rim(g, S_RIM, B);
    hull(g, B, PCB);
    clipTo(g, B, () => {
      for (const p of [[-0.92, -0.62, -0.5, -0.62, -0.3, -0.42], [0, 0, 0.3, 0.3, 0.3, 0.8], [0.1, 0, 0.5, 0.36, 0.92, 0.36], [-0.3, 0.1, -0.62, 0.42, -0.62, 0.8], [0.3, -0.2, 0.6, -0.2, 0.6, 0.1], [-0.1, -0.5, -0.1, -0.8], [0.12, -0.5, 0.12, -0.8]]) {
        g.beginPath();
        for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
        ink(g, 0.045, '#e9c45a');
      }
      for (let i = 0; i < 5; i++) fill(g, box(-0.86 + i * 0.15, 0.58, 0.1, 0.3, 0.02), '#ffd86b');
    });
    drop(g, box(-0.42, -0.52, 0.74, 0.62, 0.06));
    hull(g, box(-0.42, -0.52, 0.74, 0.62, 0.06), GOLD);
    hull(g, box(-0.3, -0.4, 0.5, 0.38, 0.04), ['#8b93a3', '#2a303b', '#0b0e14'], { w: 0.05 });
    for (const [x, y, w, h] of [[0.52, -0.62, 0.28, 0.24], [0.5, 0.04, 0.32, 0.2], [-0.8, 0.02, 0.24, 0.3]]) hull(g, box(x, y, w, h, 0.03), ['#8b93a3', '#2a303b', '#0b0e14'], { w: 0.05, ink: 0.03 });
    for (const [x, y] of [[-0.74, -0.36], [-0.74, -0.18]]) barrel(g, x - 0.09, y - 0.07, 0.18, 0.13, 0.05, COPPER, { across: true });
    worn(g, B, rnd, { n: 2, burn: [0.4, 0.6, 0.42] });
    raw(g, [0.92, 0.5, 0.62, 0.42, 0.44, 0.72, 0.14, 0.5, -0.12, 0.8], '#eaffd8');
  },

  // Batería: cuatro celdas en su bastidor, una hinchada y rota
  s_battery(g, rnd) {
    g.rotate(-0.22);
    const B = P(-0.94, -0.66, 0.72, -0.66, 0.68, -0.34, 0.9, -0.2, 0.7, 0.08, 0.92, 0.3, 0.74, 0.7, -0.94, 0.7);
    loom(g, 0.72, 0.08, 0, 0.44);
    rim(g, S_RIM, B);
    hull(g, B, STEEL);
    for (let i = 0; i < 4; i++) {
      const x = -0.82 + i * 0.38;
      const bad = i === 3;
      barrel(g, x, bad ? -0.44 : -0.56, 0.33, bad ? 0.82 : 0.94, 0.1, bad ? ['#b08a78', '#4a342c', '#140b08'] : GOLD);
      barrel(g, x + 0.08, bad ? -0.52 : -0.63, 0.17, 0.12, 0.03, TI);
      if (!bad) fill(g, box(x + 0.02, -0.12, 0.29, 0.12, 0), '#1b2230', 0.75);
    }
    fill(g, P(0.42, -0.1, 0.52, -0.24, 0.6, -0.06, 0.55, 0.16, 0.46, 0.1), '#ff7a2c');
    fill(g, P(0.47, -0.06, 0.52, -0.16, 0.56, -0.04, 0.52, 0.08), '#fff0b8');
    chevrons(g, B, -0.94, 0.46, 1.7, 0.16, { s: 0.11 });
    worn(g, B, rnd, { n: 3, burn: [0.6, 0, 0.42] });
    raw(g, [0.72, -0.66, 0.68, -0.34, 0.9, -0.2, 0.7, 0.08, 0.92, 0.3, 0.74, 0.7]);
  },

  // Rueda de reacción: la carcasa está mordida y el rotor sigue girando (SAT_LIFE)
  s_wheel(g, rnd) {
    const C = (c) => {
      c.beginPath();
      c.arc(0, 0, 0.95, 0.62, TAU - 0.18);
      c.lineTo(0.72, 0.02);
      c.lineTo(0.84, 0.2);
      c.lineTo(0.62, 0.3);
      c.closePath();
    };
    loom(g, 0.64, 0.3, 0.45, 0.52);
    rim(g, S_RIM, C);
    hull(g, C, WHITE, { w: 0.1 });
    worn(g, C, rnd, { burn: [0.8, 0.2, 0.5] });
    for (let i = 0; i < 9; i++) {
      const a = 0.95 + i * 0.58;
      bolt(g, Math.cos(a) * 0.79, Math.sin(a) * 0.79, 0.055, a);
    }
    circle(g, 0, 0, WHEEL + 0.06);
    g.fillStyle = '#0a0d14';
    g.fill();
    ink(g, 0.05, '#ff9d3c');
    raw(g, [0.93, -0.17, 0.72, 0.02, 0.84, 0.2, 0.62, 0.3, 0.77, 0.55]);
  },

  // Brazo articulado con la pinza abierta
  s_boom(g) {
    g.rotate(-0.1);
    const arm = [-0.5, 0.72, -0.62, 0.1, 0.1, -0.12, 0.26, -0.5];
    const claw = [P(0.12, -0.5, -0.06, -0.72, 0.02, -0.98, 0.12, -0.94, 0.1, -0.74, 0.28, -0.56), P(0.4, -0.5, 0.62, -0.66, 0.6, -0.94, 0.5, -0.94, 0.48, -0.74, 0.26, -0.58)];
    loom(g, -0.48, 0.74, 1.4, 0.42);
    rim(g, S_RIM, ...claw, box(-0.74, 0.56, 0.5, 0.26, 0.06));
    tube(g, arm, 0.22, WHITE, { c: S_RIM });
    for (const c of claw) hull(g, c, STEEL);
    clipTo(g, (c) => { c.beginPath(); c.rect(-0.8, -0.2, 0.96, 0.34); }, () => {
      for (const t of [0.3, 0.55]) tube(g, [-0.62 + t * 0.72, 0.1 - t * 0.22 - 0.13, -0.62 + t * 0.72, 0.1 - t * 0.22 + 0.13], 0.09, COPPER);
    });
    for (const [x, y, r] of [[-0.62, 0.1, 0.19], [0.1, -0.12, 0.19], [0.26, -0.5, 0.16]]) {
      knob(g, x, y, r, GOLD);
      bolt(g, x, y, r * 0.4, 0.3);
    }
    barrel(g, -0.74, 0.56, 0.5, 0.26, 0.06, STEEL, { across: true });
  },

  // Propulsor iónico: la rejilla todavía escupe plasma (SAT_LIFE)
  s_ion(g, rnd) {
    g.rotate(0.35);
    const [x, y, rx, ry] = ION;
    const body = (c) => {
      c.beginPath();
      c.moveTo(x - rx, y);
      c.lineTo(x - rx * 0.86, 0.62);
      c.quadraticCurveTo(x, 0.9, x + rx * 0.86, 0.62);
      c.lineTo(x + rx, y);
      c.closePath();
    };
    const lip = oval(x, y, rx + 0.08, ry + 0.07);
    for (const s of [-1, 1]) tube(g, [x + s * 0.4, 0.56, x + s * 0.62, 0.88, x + s * 0.5, 1.02], 0.12, STEEL, { c: S_RIM });
    rim(g, S_RIM, body, lip);
    hull(g, body, GOLD);
    crinkle(g, body, rnd);
    clipTo(g, body, () => {
      for (const [dy, w, c] of [[0.62, 0.13, INK], [0.62, 0.08, '#dfe7f1'], [0.86, 0.05, INK]]) {
        g.beginPath();
        g.ellipse(x, y + dy - 0.12, rx, ry * 0.7, 0, 0, Math.PI);
        ink(g, w, c);
      }
    });
    body(g);
    ink(g);
    lip(g);
    g.fillStyle = '#c9d4e2';
    g.fill();
    ink(g);
    oval(x - 0.02, y - 0.02, rx + 0.04, ry + 0.03)(g);
    ink(g, 0.03, '#ffffff');
    oval(x, y, rx - 0.03, ry - 0.03)(g);
    g.fillStyle = radial(g, x, y, rx, [[0, '#2f8fd6'], [0.6, '#123a78'], [1, '#050b1c']]);
    g.fill();
    ink(g);
    barrel(g, x + 0.42, y + 0.22, 0.2, 0.36, 0.05, WHITE);
  },

  // Cubesat con un ala solar todavía desplegada
  s_cubesat(g, rnd) {
    g.rotate(-0.2);
    const B = box(-0.5, -0.92, 0.66, 1.84, 0.06);
    const W = P(0.26, -0.56, 0.98, -0.62, 0.9, -0.3, 1, -0.06, 0.84, 0.2, 0.94, 0.5, 0.26, 0.56);
    tube(g, [-0.46, -0.3, -0.86, -0.42, -0.92, 0.08], 0.09, TI, { c: S_RIM });
    rim(g, S_RIM, B, W);
    hull(g, W, STEEL);
    clipTo(g, W, () => cells(g, 0.3, -0.56, 0.72, 1.12, 2, 3, (i, j) => i && j === 1));
    raw(g, [0.98, -0.62, 0.9, -0.3, 1, -0.06, 0.84, 0.2, 0.94, 0.5]);
    for (const y of [-0.38, 0.38]) barrel(g, 0.1, y - 0.08, 0.22, 0.16, 0.04, TI, { across: true });
    hull(g, B, GOLD);
    crinkle(g, box(-0.5, -0.92, 0.66, 0.6, 0.06), rnd);
    crinkle(g, box(-0.5, 0.32, 0.66, 0.6, 0.06), rnd);
    for (const y of [-0.3, 0.24]) barrel(g, -0.54, y, 0.74, 0.1, 0.02, WHITE, { across: true });
    cells(g, -0.48, -0.2, 0.62, 0.44, 2, 1);
    knob(g, -0.17, -0.62, 0.2, STEEL); // cámara
    fill(g, oval(-0.17, -0.62, 0.13, 0.13), '#123a78');
    fill(g, oval(-0.21, -0.67, 0.05, 0.05), '#d8f0ff');
    stencil(g, '3U', -0.17, 0.6, 0.26, '#4a2506', 0, 0.85);
    B(g);
    ink(g);
  },

  // Panel solar partido
  s_panel(g, rnd) {
    g.rotate(-0.2);
    const S = P(-0.92, -0.62, 0.72, -0.62, 0.6, -0.36, 0.86, -0.18, 0.7, 0.08, 0.98, 0.26, 0.86, 0.62, -0.92, 0.62);
    tube(g, [-0.9, 0, -1.12, 0], 0.16, TI, { c: S_RIM });
    rim(g, S_RIM, S);
    hull(g, S, GOLD);
    clipTo(g, S, () => {
      cells(g, -0.87, -0.57, 1.8, 1.14, 5, 3, (i, j) => i === 4 || (i === 3 && j === 1));
      const gr = g.createLinearGradient(-0.9, -0.6, 0.6, 0.7);
      for (const [t, a] of [[0, 0.1], [0.26, 0.42], [0.34, 0.04], [0.4, 0.26], [0.47, 0]]) gr.addColorStop(t, `rgba(230,240,255,${a})`);
      g.fillStyle = gr;
      g.fillRect(-1, -1, 2, 2);
    });
    cracks(g, rnd, 0.3, -0.02, 0.9, 4, '#e8f0ff', 0.03, S);
    S(g);
    ink(g);
    barrel(g, -1.02, -0.2, 0.17, 0.4, 0.04, STEEL);
    raw(g, [0.72, -0.62, 0.6, -0.36, 0.86, -0.18, 0.7, 0.08, 0.98, 0.26, 0.86, 0.62]);
  },

  // Antena desplegable de malla dorada, medio abanico
  s_mesh(g) {
    const [cx, cy] = [0, 0.62];
    const N = 8;
    const at = (i, r) => { const a = Math.PI * (1.04 + (i / N) * 0.92); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.32]; };
    const gore = (i) => (c) => {
      const [ax, ay] = at(i, 0.98);
      const [bx, by] = at(i + 1, 0.98);
      const [mx, my] = at(i + 0.5, 0.88);
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(ax, ay);
      if (i === 5) c.lineTo(...at(5.3, 0.6)), c.lineTo(...at(5.6, 0.78)), c.lineTo(...at(5.8, 0.42)), c.lineTo(...at(6, 0.6)); // rasgada
      else c.quadraticCurveTo(mx, my, bx, by);
      c.closePath();
    };
    const all = Array.from({ length: N }, (_, i) => i);
    rim(g, S_RIM, ...all.map(gore));
    for (const i of all) {
      gore(i)(g);
      const [ax, ay] = at(i, 1);
      const [bx, by] = at(i + 1, 1);
      const gr = g.createLinearGradient(ax, ay, bx, by);
      const lit = 1 - i / N;
      for (const [t, c] of [[0, GOLD[lit > 0.3 ? 0 : 1]], [0.5, GOLD[1]], [1, GOLD[2]]]) gr.addColorStop(t, c);
      g.fillStyle = gr;
      g.fill();
      clipTo(g, gore(i), () => {
        for (const r of [0.36, 0.54, 0.72, 0.88]) {
          g.beginPath();
          g.moveTo(...at(i, r));
          g.lineTo(...at(i + 1, r));
          ink(g, 0.022, 'rgba(66,30,4,.6)');
        }
      });
    }
    for (let i = 0; i <= N; i++) {
      const [x, y] = at(i, 1.02);
      tube(g, [cx, cy, x, y], 0.06, WHITE);
      knob(g, x, y, 0.06, COPPER, 0.025);
    }
    knob(g, cx, cy, 0.2, STEEL);
    bolt(g, cx, cy, 0.08, 0.3);
  },

  // Seguidor de estrellas: su objetivo aún busca (SAT_LIFE)
  s_tracker(g, rnd) {
    g.rotate(0.1);
    const [x, y, rx, ry] = LENS;
    const T = (c) => {
      c.beginPath();
      c.moveTo(x - rx - 0.08, y);
      c.lineTo(-0.3, 0.36);
      c.lineTo(0.26, 0.56);
      c.lineTo(x + rx + 0.08, y);
      c.closePath();
    };
    const E = box(-0.92, 0.16, 0.7, 0.6, 0.07);
    loom(g, -0.6, 0.72, 1.5, 0.44);
    rim(g, S_RIM, T, E, oval(x, y, rx + 0.08, ry + 0.07));
    hull(g, T, WHITE);
    clipTo(g, T, () => {
      for (const t of [0.34, 0.62]) {
        const px = x + (0 - x) * t;
        const py = y + (0.46 - y) * t;
        groove(g, [px - 0.52, py - 0.03, px + 0.42, py + 0.16], 0.04);
      }
      fill(g, P(-0.4, 0.06, 0.6, 0.38, 0.5, 0.6, -0.5, 0.24), '#e0872a');
    });
    T(g);
    ink(g);
    hull(g, E, GOLD);
    crinkle(g, E, rnd);
    for (const [bx, by] of [[-0.82, 0.26], [-0.32, 0.26], [-0.82, 0.66], [-0.32, 0.66]]) bolt(g, bx, by, 0.045, 0.2);
    knob(g, -0.14, 0.36, 0.16, COPPER);
    oval(x, y, rx + 0.08, ry + 0.07)(g);
    g.fillStyle = '#dfe7f1';
    g.fill();
    ink(g);
    oval(x, y, rx, ry)(g);
    g.fillStyle = radial(g, x, y, rx, [[0, '#1b5fa8'], [0.7, '#0a2148'], [1, '#040a18']]);
    g.fill();
    ink(g, 0.04);
  },

  // Antena parabólica de alta ganancia
  s_dish(g, rnd) {
    g.rotate(-0.35);
    const D = oval(0, -0.12, 0.92, 0.7);
    tube(g, [-0.1, 0.4, -0.16, 0.74, -0.52, 0.86], 0.2, STEEL, { c: S_RIM });
    loom(g, -0.52, 0.86, 2.9, 0.42);
    rim(g, S_RIM, D);
    D(g);
    g.fillStyle = radial(g, 0.34, 0.2, 1.4, [[0, '#ffffff'], [0.45, '#ccd6e2'], [1, '#46536a']]); // cóncava: luz al fondo
    g.fill();
    clipTo(g, D, () => {
      for (const k of [0.3, 0.62]) {
        oval(0.03, -0.09, 0.92 * k, 0.7 * k)(g);
        ink(g, 0.022, 'rgba(20,30,48,.45)');
      }
      for (let i = 0; i < 8; i++) groove(g, [0.03, -0.09, Math.cos((i / 8) * TAU) * 0.95, -0.12 + Math.sin((i / 8) * TAU) * 0.72], 0.018);
      fill(g, P(0.55, 0.62, 0.42, 0.28, 0.62, 0.3, 0.58, 0.06, 0.8, 0.14, 1, 0.1, 1, 0.7), '#05080f');
      g.beginPath();
      g.ellipse(0.05, -0.05, 0.92, 0.7, 0, Math.PI * 0.95, Math.PI * 1.6);
      ink(g, 0.13, 'rgba(10,18,34,.4)');
    });
    worn(g, D, rnd, { n: 3 });
    D(g);
    ink(g, 0.05);
    raw(g, [0.5, 0.46, 0.42, 0.28, 0.62, 0.3, 0.58, 0.06, 0.8, 0.14, 0.88, 0.1]);
    for (const [x, y] of [[-0.62, -0.3], [0.1, 0.42], [0.42, -0.62]]) tube(g, [x, y, 0.2, -0.32], 0.065, TI);
    knob(g, 0.2, -0.32, 0.16, GOLD);
    fill(g, oval(0.2, -0.32, 0.06, 0.06), '#7a2a06');
  },
};

export const SAT_LIFE = {
  s_wheel: { box: [-0.61, -0.61, 0.61, 0.61], T: 0.9, draw(g, u) { // rotor de cinco radios
    g.save();
    g.rotate((u * TAU) / 5 * 2);
    circle(g, 0, 0, WHEEL);
    g.fillStyle = '#4a2a12';
    g.fill();
    for (let i = 0; i < 5; i++) {
      g.rotate(TAU / 5);
      tube(g, [0, 0, WHEEL - 0.08, 0], 0.15, COPPER);
    }
    g.restore();
    for (const [w, c, o] of [[0.18, INK, 0], [0.12, '#e8902e', 0], [0.04, '#ffeab8', -0.02]]) {
      circle(g, o, o, WHEEL - 0.09);
      ink(g, w, c);
    }
    knob(g, 0, 0, 0.17, TI);
    glow(g, AMBER, 0, 0, 0.3, 0.5 + 0.3 * sin(u, 2));
    g.beginPath(); // barrido de luz sobre el aro
    g.arc(0, 0, WHEEL - 0.09, u * TAU, u * TAU + 0.9);
    wire(g, '#fff6dc', 0.07, 0.75);
  } },
  s_ion: { box: [-0.47, -0.98, 0.82, 0.35], T: 1.5, draw(g, u) {
    const [x, y, rx, ry] = ION;
    g.rotate(0.35);
    glow(g, '#4db8ff', x, y - 0.06, 0.72, 0.42 + 0.14 * sin(u, 2));
    clipTo(g, oval(x, y, rx - 0.06, ry - 0.06), () => {
      glow(g, '#a5e4ff', x, y, 0.5, 0.75 + 0.2 * sin(u, 3));
      for (let r = 0; r < 4; r++) for (let i = 0, n = r ? r * 6 : 1; i < n; i++) { // rejilla encendida en oleadas
        const k = r / 3.6;
        const a = (i / n) * TAU;
        disc(g, '#eafaff', x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, 0.034, 0.45 + 0.55 * cos(u, 2, -k));
      }
    });
    for (let i = 0; i < 5; i++) { // chorros que suben
      const p = fr(u * 2 + i / 5);
      glow(g, '#7fd4ff', x + (i - 2) * 0.17, y - 0.1 - p * 0.55, 0.16 * (1 - p * 0.5), 0.7 * (1 - p) * Math.min(1, p * 6));
    }
  } },
  s_tracker: { box: [-0.79, -0.79, 0.74, 0.58], T: 2.6, draw(g, u) {
    const [x, y, rx, ry] = LENS;
    g.rotate(0.1);
    clipTo(g, oval(x, y, rx - 0.02, ry - 0.02), () => {
      const ex = x + sin(u) * 0.15;
      const ey = y + sin(u, 2) * 0.05;
      glow(g, '#38bdf8', ex, ey, 0.32, 0.95);
      oval(ex, ey, 0.13, 0.08)(g);
      wire(g, '#bdeaff', 0.026, 0.9);
      disc(g, '#ffffff', ex, ey, 0.045);
    });
    glow(g, '#4ade80', -0.57, 0.46, 0.17, Math.max(0, sin(u, 2)) ** 3); // piloto
  } },
};
