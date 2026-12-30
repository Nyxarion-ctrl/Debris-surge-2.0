// NORMAL · chatarra estructural de los satélites y estaciones de 2041: titanio, cerámica y carbono
// que lleva siglo y medio dando vueltas. 12 diseños, todos arrancados, partidos o perforados.
import { TAU, bolt, carbon, circle, cracks, heatTint, poly, radial, spec, stencil } from './kit.js';
import { chevrons } from './lifekit.js';
import {
  P, oval, box, INK, ink, fill, rim, drop, tube, barrel, knob, pit, groove, worn, raw, hull, clipTo,
  TI, STEEL, WHITE, GOLD, COPPER, RED, N_RIM,
} from './scrap.js';

const GLOSS = ['#8b93a3', '#23272f', '#07080b']; // cerámica negra vidriada

export const NORMAL = {
  // Conector arrancado con sus tres cables
  n_cable(g) {
    g.rotate(0.6);
    const body = box(-0.33, -0.96, 0.66, 0.8, 0.14);
    const ring = box(-0.42, -0.24, 0.84, 0.3, 0.07);
    rim(g, N_RIM, body, ring);
    for (const [c, p] of [
      [['#ffb1a6', '#e23b30', '#5c0f0d'], [-0.18, 0, -0.24, 0.34, -0.62, 0.42, -0.6, 0.86]],
      [['#ffeeb0', '#eaa21c', '#6b3c05'], [0, 0, -0.06, 0.44, 0.1, 0.6, -0.08, 0.97]],
      [['#c4f1ff', '#1f9fd6', '#0a3a5c'], [0.18, 0, 0.2, 0.36, 0.56, 0.44, 0.46, 0.84]],
    ]) {
      tube(g, p, 0.17, c, { soft: true });
      knob(g, p[6], p[7], 0.08, COPPER, 0.035);
    }
    barrel(g, -0.33, -0.96, 0.66, 0.8, 0.14, STEEL);
    clipTo(g, body, () => { for (let y = -0.84; y < -0.62; y += 0.1) groove(g, [-0.33, y, 0.33, y], 0.034); });
    barrel(g, -0.35, -0.56, 0.7, 0.2, 0.03, RED);
    barrel(g, -0.42, -0.24, 0.84, 0.3, 0.07, TI);
    for (const x of [-0.26, 0, 0.26]) bolt(g, x, -0.09, 0.055, x);
  },

  // Escuadra mecanizada con nervio, partida por una punta
  n_bracket(g, rnd) {
    g.rotate(-0.3);
    const L = P(-0.9, -0.9, -0.36, -0.9, -0.36, 0.02, -0.02, 0.36, 0.6, 0.36, 0.72, 0.24, 0.8, 0.46, 0.96, 0.4, 0.88, 0.66, 0.96, 0.9, -0.9, 0.9);
    rim(g, N_RIM, L);
    hull(g, L, TI, { w: 0.1 });
    const web = P(-0.36, 0.02, -0.02, 0.36, -0.36, 0.36);
    fill(g, web, '#4a5666');
    groove(g, [-0.36, -0.86, -0.36, 0.36, 0.7, 0.36]);
    groove(g, [-0.36, 0.36, -0.86, 0.86]);
    for (const [x, y, r] of [[-0.63, -0.62, 0.13], [-0.63, -0.18, 0.13], [0.56, 0.63, 0.12]]) pit(g, x, y, r);
    bolt(g, 0.04, 0.63, 0.12, 0.3);
    worn(g, L, rnd, { burn: [0.95, 0.6, 0.5] });
    raw(g, [0.6, 0.36, 0.72, 0.24, 0.8, 0.46, 0.96, 0.4, 0.88, 0.66, 0.96, 0.9]);
  },

  // Esquirla de fuselaje: titanio azulado por el calor, con el panal del interior a la vista
  n_shard(g, rnd) {
    const S = P(-0.98, -0.16, -0.5, -0.74, 0.22, -0.8, 0.62, -0.46, 0.98, -0.42, 0.7, -0.06, 0.92, 0.3, 0.44, 0.3, 0.3, 0.76, -0.06, 0.5, -0.5, 0.78, -0.6, 0.34);
    rim(g, N_RIM, S);
    hull(g, S, ['#f1d9a8', '#b07a3c', '#3a1d08']); // canto del panal
    clipTo(g, S, () => {
      g.strokeStyle = 'rgba(58,26,6,.8)';
      g.lineWidth = 0.035;
      for (let r = 0; r < 9; r++) for (let i = 0; i < 9; i++) {
        const x = -0.95 + i * 0.24 + (r % 2) * 0.12;
        g.beginPath();
        for (let k = 0; k < 7; k++) g.lineTo(x + Math.sin((k / 6) * TAU) * 0.13, -0.8 + r * 0.21 + Math.cos((k / 6) * TAU) * 0.13);
        g.stroke();
      }
    });
    const skin = P(-0.98, -0.16, -0.5, -0.74, 0.22, -0.8, 0.62, -0.46, 0.36, -0.3, 0.42, -0.04, 0.1, 0.02, 0.06, 0.3, -0.28, 0.24, -0.42, 0.5, -0.6, 0.34);
    drop(g, skin);
    clipTo(g, S, () => {
      hull(g, skin, TI);
      clipTo(g, skin, () => heatTint(g, -0.9, -0.7, 0.5, 0.4, 0.75));
    });
    for (let i = 0; i < 4; i++) knob(g, -0.62 + i * 0.27, -0.42 - i * 0.07, 0.055, TI, 0.02);
    worn(g, skin, rnd, { n: 4 });
    raw(g, [0.62, -0.46, 0.36, -0.3, 0.42, -0.04, 0.1, 0.02, 0.06, 0.3, -0.28, 0.24, -0.42, 0.5, -0.6, 0.34]);
    spec(g, -0.45, -0.45, 0.4, 0.12, 0.4);
  },

  // Escudo térmico: losetas negras vidriadas, una perdida
  n_tile(g, rnd) {
    g.rotate(-0.15);
    const B = P(-0.9, -0.88, 0.62, -0.9, 0.56, -0.5, 0.84, -0.34, 0.74, 0.06, 0.94, 0.3, 0.86, 0.9, -0.88, 0.88);
    rim(g, N_RIM, B);
    hull(g, B, ['#ffffff', '#d6cfc2', '#7d7263']); // fieltro
    clipTo(g, B, () => {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const x = -0.84 + c * 0.6;
        const y = -0.83 + r * 0.575;
        if (r === 1 && c === 1) { // hueco: adhesivo
          for (let i = 0; i < 7; i++) {
            circle(g, x + 0.09 + rnd() * 0.34, y + 0.09 + rnd() * 0.32, 0.05 + rnd() * 0.05);
            g.fillStyle = i % 2 ? '#c2410c' : '#ea6a2a';
            g.fill();
          }
          continue;
        }
        const t = box(x, y, 0.55, 0.52, 0.06);
        hull(g, t, GLOSS, { w: 0.07, ink: 0.03 });
        fill(g, P(x + 0.08, y + 0.3, x + 0.08, y + 0.08, x + 0.34, y + 0.08), '#cfe0f5', 0.3);
      }
    });
    cracks(g, rnd, -0.5, 0.55, 0.9, 3, 'rgba(226,232,240,.8)', 0.028, B);
    raw(g, [0.62, -0.9, 0.56, -0.5, 0.84, -0.34, 0.74, 0.06, 0.94, 0.3]);
  },

  // Panel de fibra de carbono astillado
  n_carbon(g, rnd) {
    g.rotate(0.4);
    const C = P(-0.96, -0.6, 0.5, -0.66, 0.74, -0.44, 0.56, -0.26, 0.96, -0.12, 0.62, 0.1, 0.86, 0.34, 0.5, 0.42, 0.66, 0.64, -0.92, 0.66);
    for (let i = 0; i < 9; i++) { // fibras sueltas
      const y = -0.5 + i * 0.13;
      tube(g, [0.4, y, 0.84 + rnd() * 0.2, y + (rnd() - 0.5) * 0.26], 0.028, ['#ffffff', '#9aa5b5', '#3b4350']);
    }
    rim(g, N_RIM, C);
    hull(g, C, STEEL);
    C(g);
    carbon(g, -1, -1, 1, 1, 0.2);
    clipTo(g, C, () => {
      const gr = g.createLinearGradient(-0.9, -0.7, 0.5, 0.7);
      for (const [t, a] of [[0, 0.5], [0.3, 0.08], [0.44, 0.34], [0.52, 0.05], [1, 0]]) gr.addColorStop(t, `rgba(214,230,255,${a})`);
      g.fillStyle = gr;
      g.fillRect(-1, -1, 2, 2);
    });
    for (const y of [-0.38, 0.42]) {
      knob(g, -0.72, y, 0.14, TI);
      pit(g, -0.72, y, 0.06);
    }
    C(g);
    ink(g, 0.05);
    raw(g, [0.5, -0.66, 0.74, -0.44, 0.56, -0.26, 0.96, -0.12, 0.62, 0.1, 0.86, 0.34, 0.5, 0.42, 0.66, 0.64], '#c9d4e2');
  },

  // Manta térmica arrugada: plata por fuera, oro por dentro
  n_foil(g) {
    const e = [-0.98, -0.12, -0.8, -0.52, -0.42, -0.6, -0.1, -0.84, 0.3, -0.68, 0.74, -0.72, 0.7, -0.36, 0.98, -0.04, 0.8, 0.4, 0.46, 0.44, 0.3, 0.78, -0.16, 0.7, -0.46, 0.82, -0.84, 0.36];
    const F = P(...e);
    const c = [[-0.44, -0.1], [0.34, -0.26], [0.06, 0.34]]; // cumbres de los pliegues
    const near = [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 0];
    const S = ['#ffffff', '#8b98aa', '#d5dde8', '#5a6678', '#f0f4f9', '#a4b0c0', '#75829a'];
    rim(g, N_RIM, F);
    hull(g, F, TI);
    for (let i = 0; i < 14; i++) {
      const j = (i + 1) % 14;
      const [a, b] = [c[near[i]], c[near[j]]];
      const gold = i > 5 && i < 9;
      fill(g, P(e[i * 2], e[i * 2 + 1], e[j * 2], e[j * 2 + 1], b[0], b[1], a[0], a[1]), gold ? ['#ffd166', '#c9771a', '#f0a02c'][i - 6] : S[(i * 3) % 7]);
    }
    fill(g, P(...c.flat()), '#eef3f9');
    g.beginPath();
    for (const [i, j] of [[0, 0], [1, 0], [2, 0], [4, 1], [5, 1], [6, 1], [8, 1], [9, 2], [10, 2], [12, 2], [13, 0]]) {
      g.moveTo(...c[j]);
      g.lineTo(e[i * 2], e[i * 2 + 1]);
    }
    poly(g, c.flat());
    ink(g, 0.022, 'rgba(255,255,255,.75)');
    F(g);
    ink(g, 0.045);
    pit(g, -0.74, -0.22, 0.07);
  },

  // Tramo de celosía doblado
  n_strut(g) {
    g.rotate(-0.55);
    const A = [-0.95, -0.34, 0.3, -0.34, 0.66, -0.4, 0.88, -0.78];
    const B = [-0.95, 0.34, 0.4, 0.34, 0.74, 0.34, 0.98, 0.12];
    const zig = [[-0.8, 0.34, -0.42, -0.34], [-0.42, -0.34, -0.04, 0.34], [-0.04, 0.34, 0.34, -0.34], [0.34, -0.34, 0.42, 0.02]];
    for (const z of zig) tube(g, z, 0.1, STEEL, { c: N_RIM });
    for (const t of [A, B]) tube(g, t, 0.2, TI, { c: N_RIM, soft: true });
    for (const z of zig) tube(g, z, 0.1, STEEL);
    for (const t of [A, B]) tube(g, t, 0.2, TI, { soft: true });
    for (const [x, y] of [[-0.8, 0.34], [-0.42, -0.34], [-0.04, 0.34], [0.34, -0.34]]) {
      barrel(g, x - 0.13, y - 0.14, 0.26, 0.28, 0.05, STEEL, { across: true });
      bolt(g, x, y, 0.055, 0.2);
    }
    for (const [x, y] of [[-0.95, -0.34], [-0.95, 0.34]]) {
      oval(x, y, 0.05, 0.1)(g);
      g.fillStyle = '#05080f';
      g.fill();
      ink(g, 0.03, '#fff1dc');
    }
  },

  // Chapa de casco con ventanilla rota e impacto de metralla
  n_hull(g, rnd) {
    g.rotate(-0.05);
    const H = P(-0.96, -0.72, 0.94, -0.8, 0.96, 0.62, 0.5, 0.8, 0.34, 0.6, 0.06, 0.82, -0.2, 0.62, -0.5, 0.78, -0.94, 0.66, -0.78, 0.3, -0.98, 0.02, -0.8, -0.3);
    rim(g, N_RIM, H);
    hull(g, H, WHITE, { w: 0.1 });
    clipTo(g, H, () => {
      fill(g, box(-1, -0.6, 2, 0.17, 0), '#c23a2e');
      fill(g, box(-1, -0.4, 2, 0.05, 0), '#c23a2e');
      groove(g, [0.02, -1, 0.02, 1]);
      groove(g, [-1, 0.42, 1, 0.38]);
    });
    knob(g, -0.42, 0.04, 0.32, TI); // ventanilla
    fill(g, oval(-0.42, 0.04, 0.22, 0.22), '#0b1a30');
    fill(g, P(-0.62, 0.1, -0.5, -0.16, -0.36, -0.06, -0.46, 0.14), '#9fd4f5', 0.85);
    fill(g, P(-0.3, 0.2, -0.24, -0.06, -0.21, 0.08), '#9fd4f5', 0.6);
    for (let i = 0; i < 8; i++) knob(g, -0.42 + Math.cos((i / 8) * TAU) * 0.27, 0.04 + Math.sin((i / 8) * TAU) * 0.27, 0.026, TI, 0.014);
    worn(g, H, rnd, { burn: [0.5, 0.02, 0.6], n: 8 });
    const s = []; // impacto con los pétalos abiertos
    for (let i = 0; i < 14; i++) s.push(0.5 + Math.cos((i / 14) * TAU) * (i % 2 ? 0.16 : 0.33), 0.02 + Math.sin((i / 14) * TAU) * (i % 2 ? 0.16 : 0.33));
    hull(g, P(...s), TI, { w: 0.05, ink: 0.03 });
    pit(g, 0.5, 0.02, 0.15);
    raw(g, [0.5, 0.8, 0.34, 0.6, 0.06, 0.82, -0.2, 0.62, -0.5, 0.78]);
  },

  // Tobera de maniobra templada por el fuego
  n_valve(g) {
    g.rotate(-0.5);
    const bell = (c) => {
      c.beginPath();
      c.moveTo(-0.22, -0.32);
      c.quadraticCurveTo(-0.26, 0.26, -0.66, 0.7);
      c.lineTo(0.66, 0.7);
      c.quadraticCurveTo(0.26, 0.26, 0.22, -0.32);
      c.closePath();
    };
    const lip = oval(0, 0.7, 0.66, 0.22);
    rim(g, N_RIM, bell, lip, box(-0.3, -0.9, 0.6, 0.5, 0.06), box(-0.4, -0.46, 0.8, 0.18, 0.04));
    for (const x of [-0.2, 0.2]) tube(g, [x, -0.8, x * 1.2, -0.97, x * 2.2, -1], 0.1, COPPER);
    const gr = g.createLinearGradient(-0.6, 0, 0.6, 0);
    for (const [t, c] of [[0, '#131a26'], [0.2, '#6f7f96'], [0.36, '#f3f7fc'], [0.55, '#7e8ca0'], [1, '#141b28']]) gr.addColorStop(t, c);
    bell(g);
    g.fillStyle = gr;
    g.fill();
    clipTo(g, bell, () => {
      const h = g.createLinearGradient(0, -0.3, 0, 0.8);
      for (const [t, c] of [[0, 'rgba(0,0,0,0)'], [0.4, 'rgba(56,130,246,.55)'], [0.62, 'rgba(168,85,247,.5)'], [0.82, 'rgba(245,158,11,.7)'], [1, 'rgba(120,53,15,.7)']]) h.addColorStop(t, c);
      g.fillStyle = h;
      g.fillRect(-1, -1, 2, 2);
      for (let i = -4; i <= 4; i++) {
        g.beginPath();
        g.moveTo(i * 0.05, -0.32);
        g.quadraticCurveTo(i * 0.06, 0.3, i * 0.15, 0.8);
        ink(g, 0.02, 'rgba(8,12,22,.5)');
      }
    });
    bell(g);
    ink(g);
    lip(g);
    g.fillStyle = radial(g, 0, 0.66, 0.6, [[0, '#040509'], [0.6, '#22110a'], [1, '#7c3a12']]);
    g.fill();
    ink(g, 0.09);
    ink(g, 0.05, '#ffcf8a');
    barrel(g, -0.3, -0.9, 0.6, 0.5, 0.06, TI);
    barrel(g, -0.4, -0.46, 0.8, 0.18, 0.04, STEEL);
    for (const x of [-0.27, 0, 0.27]) bolt(g, x, -0.37, 0.05, 0);
  },

  // Cremallera con su piñón
  n_rail(g, rnd) {
    g.rotate(0.55);
    const teeth = [-0.96, 0.52, -0.96, 0];
    for (let i = 0; i < 8; i++) {
      const x = -0.9 + i * 0.23;
      teeth.push(x, 0, x + 0.03, -0.16, x + 0.12, -0.16, x + 0.15, 0);
    }
    const R = P(...teeth, 0.98, 0, 0.84, 0.2, 0.98, 0.36, 0.8, 0.52);
    const G = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const r = i % 4 < 2 ? 0.46 : 0.35;
      G.push(0.1 + Math.cos(a) * r, -0.5 + Math.sin(a) * r);
    }
    const gear = P(...G);
    rim(g, N_RIM, R, gear);
    hull(g, R, TI);
    groove(g, [-0.92, 0.1, 0.9, 0.1]);
    worn(g, R, rnd, { burn: [0.95, 0.4, 0.4] });
    for (const x of [-0.7, -0.24, 0.22]) pit(g, x, 0.3, 0.085);
    bolt(g, 0.62, 0.3, 0.07, 0.2);
    drop(g, gear, 0.06);
    hull(g, gear, COPPER);
    knob(g, 0.1, -0.5, 0.2, STEEL);
    pit(g, 0.1, -0.5, 0.075);
    raw(g, [0.98, 0, 0.84, 0.2, 0.98, 0.36, 0.8, 0.52]);
  },

  // Tanque de presión con cinchas; aún pierde gas por la válvula
  n_tank(g, rnd) {
    const ball = oval(0, 0.1, 0.8, 0.8);
    rim(g, N_RIM, ball);
    for (const x of [-0.5, 0.5]) tube(g, [x * 0.8, 0.7, x * 1.1, 1.02], 0.14, STEEL, { c: N_RIM });
    tube(g, [0.38, -0.5, 0.5, -0.78, 0.66, -0.9], 0.16, STEEL, { c: N_RIM });
    ball(g);
    g.fillStyle = radial(g, -0.3, -0.24, 1.25, [[0, '#ffffff'], [0.25, '#cdd7e4'], [0.6, '#7d8ba0'], [1, '#161d29']]);
    g.fill();
    ink(g);
    clipTo(g, ball, () => {
      for (const y of [-0.24, 0.46]) { // cinchas
        for (const [w, c] of [[0.2, INK], [0.14, '#c23a2e'], [0.04, '#ffb1a6']]) {
          g.beginPath();
          g.ellipse(0, y - 0.1, 0.86, 0.2, 0, 0.1, Math.PI - 0.1);
          ink(g, w, c);
        }
      }
      g.beginPath();
      g.arc(0, 0.1, 0.76, 0.15, 1.5);
      ink(g, 0.07, 'rgba(190,220,255,.45)'); // contraluz
    });
    cracks(g, rnd, 0.4, 0.2, 0.7, 3, 'rgba(6,10,18,.85)', 0.036, ball);
    worn(g, ball, rnd, { n: 4 });
    spec(g, -0.32, -0.28, 0.3, 0.16, 0.95);
    knob(g, 0.36, -0.46, 0.17, RED);
    bolt(g, 0.36, -0.46, 0.06, 0.4);
  },

  // Escotilla arrancada con su volante
  n_hatch(g, rnd) {
    const F = P(-0.9, -0.62, -0.2, -0.94, 0.72, -0.8, 0.94, -0.1, 0.72, 0.4, 0.78, 0.8, 0.1, 0.92, -0.3, 0.86, -0.42, 0.62, -0.86, 0.5);
    rim(g, N_RIM, F);
    hull(g, F, STEEL, { w: 0.1 });
    worn(g, F, rnd, { burn: [-0.8, 0.6, 0.5] });
    drop(g, oval(0, 0, 0.7, 0.7));
    knob(g, 0, 0, 0.7, WHITE);
    clipTo(g, oval(0, 0, 0.7, 0.7), () => chevrons(g, box(-0.7, 0.36, 1.4, 0.16, 0), -0.7, 0.36, 1.4, 0.16, { s: 0.1 }));
    circle(g, 0, 0, 0.58);
    ink(g, 0.03, 'rgba(5,9,16,.6)');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.26;
      g.save();
      g.rotate(a);
      barrel(g, 0.5, -0.1, 0.32, 0.2, 0.04, GOLD, { across: true });
      g.restore();
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU - 0.5;
      tube(g, [0, 0, Math.cos(a) * 0.32, Math.sin(a) * 0.32], 0.09, RED);
    }
    for (const [w, c, o] of [[0.17, INK, 0], [0.11, '#c9382c', 0], [0.035, '#ffc2b8', -0.018]]) {
      circle(g, o, o, 0.34);
      ink(g, w, c);
    }
    knob(g, 0, 0, 0.11, TI);
    stencil(g, 'E-2', 0.5, -0.68, 0.17, '#e2e8f0', 0.12, 0.8);
  },
};
