// SATÉLITE · equipos de los satélites de 2041, con el contraluz ámbar de su familia. 10 piezas
// descritas como ingeniería real; la luz es de art/relief.js y lo que aún se mueve, SAT_LIFE.
import { TAU, circle } from './kit.js';
import { sin, cos, fr, glow, disc, wire, clipTo } from './lifekit.js';
import { relief, P, E, B, holed, ring, tear } from './relief.js';

const RIM = [255, 158, 62];
const GOLD = '#a86f1f';
const ALU = '#b4b9bd';
const WHITE = '#c9cac5';
const GREY = '#7f868d';

const art = (id, seed, paint, burn) => [id, relief(id, seed, paint, { rim: RIM, burn })];

// Rejilla de células solares en un paralelogramo: q(x, y) coloca cada punto
function cells(a, q, x0, y0, nx, ny, w, h, gone = () => false) {
  const R4 = (x, y, u, v) => P(...q(x, y), ...q(x + u, y), ...q(x + u, y + v), ...q(x, y + v));
  for (let c = 0; c < nx; c++) for (let r = 0; r < ny; r++) {
    const [x, y] = [x0 + c * w, y0 + r * h];
    const k = gone(c, r);
    if (k === 1) continue; // arrancada
    a.add(R4(x + w * 0.04, y + h * 0.04, w * 0.92, h * 0.92), { h: 0.56 + a.R() * 0.03, c: k === 2 ? '#15171d' : ['#1c2f68', '#213a7c', '#192a5c'][(a.R() * 3) | 0], b: 0.008, m: 0.12, s: k === 2 ? 0.3 : 1, sh: 0 });
    for (const t of [0.33, 0.66]) a.dye(R4(x + w * t - 0.005, y + h * 0.04, 0.012, h * 0.92), '#aeb7c6', 0.75);
  }
}

const WHEEL = 0.56;
const ION = [0.06, -0.28, 0.6, 0.4];
const LENS = [0.36, -0.58, 0.3, 0.17];

export const SATELLITE = Object.fromEntries([
  // Tarjeta de aviónica en su marco, partida
  art('s_board', 101, (a) => {
    const { R } = a;
    a.at(0, 0, 0.1, () => {
      const e = tear(R, 0.92, 0.56, -0.3, 0.84, 0.15);
      const S = P(-0.94, -0.8, 0.92, -0.8, 0.92, 0.56, ...e, -0.94, 0.82);
      a.add(S, { h: 0.36, c: '#1f4a34', b: 0.015, m: 0.05, s: 0.6 });
      a.clip(S, () => {
        for (let i = 0; i < 34; i++) { // pistas
          let [x, y] = [-0.9 + R() * 1.8, -0.75 + R() * 1.5];
          const q = [x, y];
          for (let k = 0; k < 3; k++) { if (k % 2) y += (R() - 0.5) * 0.5; else x += (R() - 0.5) * 0.7; q.push(x, y); }
          a.ink(q, 'rgba(79,138,98,.55)', 0.013);
        }
        const chip = (x, y, w, h, t) => {
          for (let i = 0.02; i < w - 0.01; i += 0.036) a.add(B(x + i, y - 0.028, 0.017, h + 0.056, 0), { h: 0.42, c: '#c2bda8', b: 0, sh: 0 });
          a.add(B(x, y, w, h, 0.01), { h: 0.62, c: '#212327', b: 0.012, m: 0.05, s: 0.45 });
          a.dye(E(x + 0.03, y + 0.03, 0.01), '#8b9097', 0.8);
          if (t) a.text(t, x + 0.035, y + h * 0.66, 0.07, '#a9aeb5', 0.7);
        };
        a.add(B(-0.4, -0.5, 0.6, 0.52, 0.02), { h: 0.52, c: '#9a7a38', b: 0.02, s: 0.7 }); // procesador con tapa dorada
        a.add(B(-0.31, -0.42, 0.42, 0.36, 0.02), { h: 0.72, c: '#b8bcc0', b: 0.025, s: 0.7 });
        a.text('RAD5545', -0.28, -0.2, 0.095, '#26292d', 0.75);
        chip(0.34, -0.62, 0.36, 0.2, 'FPGA');
        chip(0.4, -0.22, 0.26, 0.24, 'MRAM');
        chip(-0.82, 0.18, 0.3, 0.2, 'IMU');
        chip(-0.3, 0.24, 0.24, 0.2);
        chip(0.2, 0.2, 0.3, 0.18);
        for (let i = 0; i < 34; i++) { const [x, y] = [-0.88 + R() * 1.7, -0.74 + R() * 1.4]; a.add(B(x, y, 0.045, 0.024, 0), { h: 0.48, c: ['#b8a184', '#3a3d42', '#c7c3b4'][i % 3], b: 0.004, m: 0.1, sh: 0.5 }); }
        for (const [x, y] of [[-0.62, -0.4], [-0.62, -0.18], [-0.78, -0.29]]) { a.add(E(x, y, 0.07), { h: 0.7, c: '#a9adb1', b: 0.02, s: 0.7 }); a.cut([x - 0.05, y, x + 0.05, y], 0.012); }
        for (let i = 0; i < 9; i++) a.add(B(-0.88 + i * 0.075, 0.6, 0.045, 0.2, 0), { h: 0.44, c: '#c0963c', b: 0, m: 1, s: 0.8, sh: 0 });
      });
      a.add(B(-0.98, -0.88, 1.94, 0.11, 0.02), { h: 0.72, c: ALU, b: 0.025, s: 0.6 }); // marco
      for (const x of [-0.88, -0.3, 0.3, 0.86]) a.bolt(x, -0.825, 0.03);
      a.bite(0.92, -0.42, 0.3, 0.26, 0.4, { bars: 0, c: '#5a4a2a' });
      a.bite(-0.96, 0.02, 0.17, 0.22, 0, { bars: 0, c: '#5a4a2a' });
      a.wound(0.34, 0.3, 0.17, 0.12, 0.2, { bars: 0, c: '#2a2018', hot: '255,110,40' });
      a.crack(0.66, -0.3, 2.7, 9, 0.1);
      a.crack(-0.8, 0.1, 0.6, 6, 0.09);
    });
  }, [[0.4, 0.6, 0.5]]),

  // Módulo de batería visto de frente: celdas en su bastidor, unas reventadas
  art('s_battery', 113, (a) => {
    const { R } = a;
    a.at(0, 0, -0.2, () => {
      const F = [-0.96, -0.7, 0.7, -0.72, ...tear(R, 0.7, -0.72, 0.84, 0.68, 0.17), -0.96, 0.72];
      const S = P(...F);
      a.add(S, { h: 0.5, c: '#8d9399', b: 0.03, s: 0.5 });
      a.clip(S, () => {
        a.add(B(-0.86, -0.6, 2, 1.2, 0.04), { h: 0.16, c: '#1a1c1f', b: 0.02, m: 0.1, s: 0.2, sh: 0 });
        for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
          const [x, y] = [-0.71 + c * 0.265 + (r % 2) * 0.13, -0.45 + r * 0.3];
          const bad = x > 0.42 || (r === 2 && c === 3);
          if (bad) { // quemada: hueco con la bobina deshecha
            a.add(E(x, y, 0.122), { h: 0.3, c: '#3a2e27', b: 0.02, m: 0.3, s: 0.2 });
            a.pit(P(...ring(x, y, 0.085, 7, 0.9, R()).map((v) => v + (R() - 0.5) * 0.04)), '#120a07');
            for (const q of [0.06, 0.035]) a.cut(E(x, y, q), 0.012, 0.3, 0.3);
            continue;
          }
          a.add(E(x, y, 0.125), { h: 0.66, c: '#3c5a46', b: 0.02, m: 0.1, s: 0.55 }); // funda
          a.add(E(x, y, 0.105), { h: 0.72, c: ALU, b: 0.014, s: 0.7, sh: 0 });
          a.cut(E(x, y, 0.062), 0.012, 0.4);
          a.add(E(x, y, 0.045), { h: 0.8, c: '#c6c9cb', b: 0.012, s: 0.8, sh: 0 });
        }
        for (const y of [-0.3, 0.3]) for (let c = 0; c < 5; c++) a.add(B(-0.72 + c * 0.265, y - 0.045, 0.23, 0.09, 0.02), { h: 0.86, c: '#a9a08c', b: 0.012, s: 0.7 }); // pletinas de níquel
      });
      a.dye(B(-0.96, 0.61, 1.1, 0.1, 0), '#b08a2a', 0.8);
      for (let i = 0; i < 8; i++) a.dye(P(-0.94 + i * 0.14, 0.71, -0.88 + i * 0.14, 0.61, -0.81 + i * 0.14, 0.61, -0.87 + i * 0.14, 0.71), '#1b1c1f', 0.85);
      a.text('Li-SS 48V', -0.86, -0.625, 0.075, '#23262a', 0.75);
      for (const [x, y] of [[-0.91, -0.65], [-0.91, 0.55], [0.5, -0.66]]) a.bolt(x, y, 0.026);
    });
  }, [[0.68, 0, 0.55]]),

  // Rueda de reacción con la carcasa mordida; el rotor sigue girando (SAT_LIFE)
  art('s_wheel', 127, (a) => {
    const { R } = a;
    const out = [];
    for (let i = 0; i <= 40; i++) { const q = 0.62 + (i / 40) * (TAU - 0.95); out.push(Math.cos(q) * 0.96, Math.sin(q) * 0.96); }
    const [xa, ya] = [out[out.length - 2], out[out.length - 1]];
    out.push(...tear(R, xa, ya, 0.64, 0.1, 0.07, 4), ...tear(R, 0.64, 0.1, out[0], out[1], 0.07, 4));
    a.at(0, 0, 0, () => a.frays(0.72, 0.22, 0.35, 0.4, 5, 0.04));
    const S = P(...out);
    a.add(S, { h: 0.5, c: '#8a9097', b: 0.06, s: 0.5 });
    a.clip(S, () => {
      a.add(holed(ring(0, 0, 0.86, 40), ring(0, 0, 0.7, 40)), { h: 0.62, c: WHITE, b: 0.025, m: 0.3, s: 0.45 });
      for (let i = 0; i < 20; i++) a.rivet(Math.cos((i / 20) * TAU) * 0.78, Math.sin((i / 20) * TAU) * 0.78, 0.016);
      for (const q of [1.2, 2.4, 3.9, 5.1]) a.cut([Math.cos(q) * 0.7, Math.sin(q) * 0.7, Math.cos(q) * 1, Math.sin(q) * 1], 0.02);
      a.at(0, 0, -2.2, () => { a.dye(B(0.74, -0.17, 0.08, 0.34), '#b08a2a', 0.85); });
    });
    a.add(E(0, 0, 0.67), { h: 0.72, c: ALU, b: 0.03, s: 0.7 });
    a.add(E(0, 0, WHEEL + 0.03), { h: 0.08, c: '#101114', b: 0.02, m: 0, s: 0.2, sh: 0 });
    a.add(B(-0.72, -0.98, 0.34, 0.2, 0.03), { h: 0.72, c: '#3a3d42', b: 0.03, m: 0.2 });
    a.text('RW-250', -0.7, -0.85, 0.085, '#c6c9cc', 0.7);
    a.bite(-0.62, 0.74, 0.3, 0.17, 0.75, { bars: 0 });
    a.wound(0.22, -0.79, 0.15, 0.07, 0.25, { bars: 0 });
    a.crack(-0.74, -0.24, 1.2, 4, 0.08);
    a.shot(-0.8, 0.12, 0.034);
  }, [[0.8, 0.2, 0.5]]),

  // Brazo robótico: tramos blancos con funda, articulaciones y garra
  art('s_boom', 131, (a) => {
    const J = [[-0.52, 0.66], [-0.6, 0.02], [0.14, -0.24], [0.3, -0.62]];
    a.frays(-0.52, 0.74, 1.5, 0.3, 5, 0.04);
    const seg = (i, w) => {
      const [[x0, y0], [x1, y1]] = [J[i], J[i + 1]];
      const q = Math.atan2(y1 - y0, x1 - x0);
      const l = Math.hypot(x1 - x0, y1 - y0);
      a.at(x0, y0, q - Math.PI / 2, () => {
        a.lathe(0, 0.05, l - 0.05, w, { c: WHITE, m: 0.1, s: 0.35, h: 0.8 });
        for (let y = 0.16; y < l - 0.12; y += 0.075) a.cut((g) => { g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + 0.03, w, y); }, 0.014, 0.25, 0.25);
        for (const y of [0.12, l - 0.16]) a.lathe(0, y, y + 0.05, w * 1.12, { c: GREY, s: 0.6, h: 0.88 });
      });
    };
    seg(0, 0.115);
    seg(1, 0.105);
    seg(2, 0.085);
    a.at(0.3, -0.62, 0.42, () => { // garra
      for (const s of [-1, 1]) {
        a.add(P(s * 0.05, -0.02, s * 0.2, -0.1, s * 0.23, -0.27, s * 0.13, -0.41, s * 0.1, -0.38, s * 0.15, -0.26, s * 0.11, -0.15, s * 0.02, -0.1), { h: 0.7, c: GREY, b: 0.02, s: 0.6 });
        a.rivet(s * 0.15, -0.13, 0.02);
      }
    });
    for (const [i, [x, y]] of J.entries()) {
      if (!i) continue;
      const r = [0, 0.185, 0.175, 0.14][i];
      a.add(E(x, y, r), { h: 0.86, c: '#a7864a', b: 0.04, s: 0.55 });
      a.add(E(x, y, r * 0.72), { h: 0.92, c: ALU, b: 0.03, s: 0.7 });
      for (let k = 0; k < 8; k++) a.rivet(x + Math.cos((k / 8) * TAU) * r * 0.86, y + Math.sin((k / 8) * TAU) * r * 0.86, 0.012);
      a.add(E(x, y, r * 0.3), { h: 0.7, c: '#4b4f55', b: 0.02, sh: 0 });
    }
    a.lathe(-0.52, 0.6, 0.8, 0.2, { c: '#6f767d', s: 0.55 });
    for (const x of [-0.66, -0.58, -0.48, -0.4]) a.rivet(x, 0.7, 0.017);
    a.bite(0.62, -0.92, 0.15, 0.14, 0, { bars: 0 }); // un dedo menos
    a.bite(-0.24, 0.0, 0.15, 0.09, -0.34, { bars: 0, c: '#8a5a34' });
    a.wound(-0.52, 0.36, 0.08, 0.12, 0, { bars: 0, c: '#8a5a34' });
    a.crack(-0.2, -0.1, -1.9, 3, 0.05);
    a.bite(-0.78, 0.0, 0.1, 0.09, 0, { bars: 0 });
    a.shot(0.0, -0.18, 0.026);
  }, [[-0.5, 0.75, 0.35]]),

  // Propulsor iónico: rejillas perforadas y un resto de plasma (SAT_LIFE)
  art('s_ion', 149, (a) => {
    const [x, y, rx, ry] = ION;
    a.at(0, 0, 0.35, () => {
      a.frays(0.34, 0.56, 1.3, 0.34, 5, 0.026);
      for (const s of [-1, 1]) a.tube([x + s * 0.44, 0.4, x + s * 0.62, 0.82], 0.07, { c: ALU });
      const body = a.lathe(x, y, 0.72, (t) => rx * (1 - t * 0.12 - Math.max(0, t - 0.8) * 1.2), { c: GOLD, m: 0.85, s: 0.75, h: 0.9, lo: 0.12 });
      a.crumple(body, 90, 0.17); // manta dorada
      a.clip(body, () => {
        a.lathe(x, 0.32, 0.4, rx, { c: '#8d9399', s: 0.6, h: 0.94 });
        for (let i = -4; i < 5; i++) a.rivet(x + Math.sin(i * 0.33) * 0.54, 0.36, 0.014);
      });
      a.add(E(x, y, rx + 0.07, ry + 0.06), { h: 0.74, c: '#9ba1a7', b: 0.04, s: 0.65 });
      for (let i = 0; i < 26; i++) a.rivet(x + Math.cos((i / 26) * TAU) * (rx + 0.022), y + Math.sin((i / 26) * TAU) * (ry + 0.018), 0.013);
      a.add(E(x, y, rx - 0.03, ry - 0.03), { h: 0.44, c: '#4a5058', b: 0.02, m: 0.7, s: 0.5, sh: 0 });
      for (let r = -9; r < 10; r++) for (let c = -9; c < 10; c++) { // agujeros de la rejilla
        const [u, v] = [(c + (r % 2) / 2) * 0.066, r * 0.057];
        if (u * u + v * v < 0.28) a.pit(E(x + u, y + (v * ry) / rx, 0.021, 0.0145), '#0a1420');
      }
      a.lathe(x + 0.5, y + 0.1, y + 0.44, 0.075, { c: WHITE, m: 0.2, s: 0.5, h: 0.96 }); // neutralizador
      a.lathe(x + 0.5, y + 0.03, y + 0.11, 0.05, { c: '#8a5a36', s: 0.6, h: 0.9 });
      a.dye(B(x - 0.3, 0.46, 0.3, 0.13), '#c6c3b7', 0.85);
      a.text('Xe', x - 0.24, 0.56, 0.12, '#23262a', 0.8);
      a.bite(0.66, -0.52, 0.2, 0.18, 0.4, { bars: 0 });
      a.wound(-0.24, 0.32, 0.17, 0.15, 0.3, { bars: 1 });
      a.bite(0.36, 0.7, 0.22, 0.17, 0);
      a.crack(0.44, -0.42, 2.8, 5, 0.08);
      a.shot(-0.4, 0.12, 0.03, '#b98a3c');
    });
  }, [[-0.1, 0.75, 0.4]]),

  // CubeSat de tres unidades con un ala desplegada y rota
  art('s_cubesat', 151, (a) => {
    const { R } = a;
    a.at(0, 0, -0.2, () => {
      for (const [q, l] of [[-2.7, 0.52], [2.5, 0.44]]) a.tube([-0.46, 0.1, -0.46 + Math.cos(q) * l, 0.1 + Math.sin(q) * l], 0.026, { c: '#b7a36a', s: 0.8 }); // antenas de cinta
      const W = P(0.24, -0.62, 0.95, -0.62, ...tear(R, 0.95, -0.62, 0.86, 0.6, 0.17), 0.24, 0.62);
      a.add(W, { h: 0.4, c: '#8a6a34', b: 0.015, m: 0.4, s: 0.4 });
      a.clip(W, () => cells(a, (x, y) => [x, y], 0.27, -0.59, 4, 5, 0.19, 0.236, (c, r) => (c === 3 && r > 1 ? 1 : c === 2 && r === 3 ? 2 : 0)));
      for (const y of [-0.4, 0.36]) a.add(B(0.12, y, 0.2, 0.09, 0.02), { h: 0.7, c: ALU, b: 0.02 });
      const body = B(-0.52, -0.96, 0.7, 1.92, 0.02);
      a.add(body, { h: 0.66, c: '#5a5f65', b: 0.02, s: 0.5, sh: 2 });
      cells(a, (x, y) => [x, y], -0.42, -0.3, 2, 3, 0.25, 0.2);
      a.add(B(-0.43, 0.38, 0.52, 0.46, 0.01), { h: 0.72, c: GOLD, b: 0.015, s: 0.7 });
      a.crumple(B(-0.43, 0.38, 0.52, 0.46, 0.01), 150, 0.2);
      a.add(B(-0.43, -0.86, 0.52, 0.48, 0.01), { h: 0.72, c: '#9ca2a8', b: 0.015, s: 0.6 });
      a.add(E(-0.17, -0.62, 0.19), { h: 0.84, c: '#3b3f45', b: 0.03, s: 0.6 }); // cámara
      a.add(E(-0.17, -0.62, 0.135), { h: 0.46, c: '#0b1420', b: 0.03, m: 0.1, s: 1, sh: 0 });
      a.cut(E(-0.17, -0.62, 0.085), 0.012, 0.3, 0.4);
      for (const x of [-0.54, 0.1]) { // raíles
        a.add(B(x, -0.98, 0.09, 1.96, 0.01), { h: 0.84, c: ALU, b: 0.018, s: 0.65 });
        for (const y of [-0.9, -0.34, 0.33, 0.9]) a.rivet(x + 0.045, y, 0.018);
      }
      a.text('ORBIT-3U', -0.41, 0.95, 0.085, '#dfe1e2', 0.7);
      a.bite(-0.5, -0.94, 0.24, 0.17, 0.5, { bars: 0 });
      a.wound(-0.2, 0.6, 0.2, 0.13, 0.5, { bars: 1 });
      a.bite(0.14, 0.94, 0.2, 0.15, 0.3);
      a.wound(-0.3, 0.0, 0.13, 0.1, 0.3, { bars: 0, c: '#6a5a3a' });
      a.crack(-0.1, -0.7, 2.2, 3, 0.06, 'rgba(200,220,245,.8)');
      a.shot(0.42, -0.2, 0.03);
    });
  }, [[0.85, 0.35, 0.5]]),

  // Ala solar partida: células sobre panal, con el marco de aluminio
  art('s_panel', 71, (a) => {
    const { R } = a;
    const sk = (x, y) => [x * 0.98 + y * 0.12, y * 0.9 - x * 0.16];
    const Q = (...p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push(...sk(p[i], p[i + 1])); return P(...o); };
    a.tube([...sk(-1.13, 0), ...sk(-0.9, 0)], 0.12, { c: ALU });
    const e = tear(R, 0.88, -0.62, 0.72, 0.62, 0.24);
    a.add(Q(-0.95, -0.65, 0.88, -0.62, ...e, -0.95, 0.65), { h: 0.4, c: '#94702f', b: 0.02, m: 0.5, s: 0.4 });
    const F = Q(-0.95, -0.65, 0.84, -0.62, ...e.map((v, i) => (i % 2 ? v : v - 0.04)), -0.95, 0.65);
    a.clip(F, () => {
      cells(a, sk, -0.9, -0.59, 8, 4, 0.222, 0.295, (c, r) => (c === 7 || (c === 6 && r !== 1) ? 1 : (c === 5 && r === 2) || (c === 3 && r === 0) ? 2 : 0));
      for (const [x, y] of [[0.12, -0.12], [-0.3, 0.3]]) for (let k = 0; k < 6; k++) { // vidrio astillado
        const q = [...sk(x, y)];
        let t = R() * TAU;
        for (let s = 0; s < 4; s++) { t += (R() - 0.5) * 0.9; q.push(q[q.length - 2] + Math.cos(t) * 0.09, q[q.length - 1] + Math.sin(t) * 0.09); }
        a.ink(q, 'rgba(200,214,235,.6)');
      }
    });
    for (const y of [-0.68, 0.62]) a.add(Q(-0.96, y, 0.7, y, 0.7, y + 0.06, -0.96, y + 0.06), { h: 0.72, c: ALU, b: 0.02, s: 0.6 });
    a.add(Q(-0.99, -0.68, -0.92, -0.68, -0.92, 0.68, -0.99, 0.68), { h: 0.76, c: ALU, b: 0.02, s: 0.6 });
    for (const y of [-0.45, -0.15, 0.15, 0.45]) a.rivet(...sk(-0.955, y), 0.015);
    a.bite(-0.36, 0.72, 0.2, 0.16, 0, { c: '#94702f', bars: 0, k: 1.45 });
    a.wound(-0.42, -0.26, 0.11, 0.09, 0, { bars: 0, c: '#94702f', k: 1.5 });
    a.shot(0.36, 0.1, 0.03);
  }, [[0.75, -0.1, 0.45]]),

  // Reflector desplegable: varillas de carbono y malla de molibdeno dorado, medio abanico
  art('s_mesh', 163, (a) => {
    const { R } = a;
    const [cx, cy] = [0, 0.66];
    const N = 11;
    const at = (i, r) => { const q = Math.PI * (1.05 + (i / N) * 0.9); return [cx + Math.cos(q) * r, cy + Math.sin(q) * r * 1.42]; };
    for (let i = 0; i < N; i++) {
      const torn = i === 7;
      const [A, D] = [at(i, 0.99), at(i + 1, torn ? 0.6 : 0.99)];
      const m = at(i + 0.5, 0.9);
      const G = torn ? P(cx, cy, ...A, ...tear(R, ...A, ...D, 0.14)) : (g) => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(...A); g.quadraticCurveTo(...m, ...D); g.closePath(); };
      a.add(G, { h: 0.4 + (i % 2) * 0.05, c: ['#9a6f2a', '#a87a30'][i % 2], b: 0.02, m: 0.75, s: 0.6, sh: 0 });
      a.clip(G, () => {
        for (let r = 0.14; r < 1; r += 0.05) a.cut([...at(i, r), ...at(i + 1, r)], 0.009, 0.25, 0.45); // tejido
        for (const t of [0.2, 0.4, 0.6, 0.8]) a.cut([cx, cy, ...at(i + t, 1)], 0.007, 0.2, 0.4);
        const s = at(i + 0.5, 0.75);
        a.dent(s[0], s[1], 0.24, 0.05); // la malla cede entre varillas
      });
    }
    for (let i = 0; i <= N; i++) {
      const bent = i === 8;
      const e = at(i + (bent ? 0.4 : 0), bent ? 0.86 : 1.02);
      a.tube(bent ? [cx, cy, ...at(i, 0.6), ...e] : [cx, cy, ...e], 0.036, { c: '#5d6269', m: 0.4, s: 0.7, h: 0.8 });
      a.add(E(...e, 0.034), { h: 0.86, c: ALU, b: 0.012, s: 0.7 });
    }
    a.add(E(cx, cy, 0.23), { h: 0.8, c: '#73797f', b: 0.04, s: 0.55 });
    for (let i = 0; i < 10; i++) a.rivet(cx + Math.cos((i / 10) * TAU) * 0.18, cy + Math.sin((i / 10) * TAU) * 0.18, 0.015);
    a.add(E(cx, cy, 0.12), { h: 0.92, c: ALU, b: 0.03, s: 0.7 });
    a.pit(E(cx, cy, 0.045));
    a.lathe(cx, cy + 0.2, cy + 0.4, 0.09, { c: GREY });
    a.bite(-0.66, 0.0, 0.2, 0.17, 0.6, { bars: 0, c: '#5a4420' });
    a.wound(0.1, -0.28, 0.12, 0.16, 0, { bars: 0, c: '#5a4420' });
  }, [[0.55, -0.1, 0.4]]),

  // Seguidor de estrellas: parasol cónico, caja electrónica; su objetivo aún busca (SAT_LIFE)
  art('s_tracker', 179, (a) => {
    const [x, y, rx, ry] = LENS;
    a.frays(-0.62, 0.72, 1.6, 0.34, 5, 0.04);
    a.at(0, 0, 0.1, () => {
      a.at(-0.06, 0.36, 0.42, () => {
        const body = a.lathe(0, -1.02, 0.12, (t) => 0.37 - t * 0.17, { c: WHITE, m: 0.15, s: 0.4, h: 0.92, lo: 0.1 });
        a.clip(body, () => {
          for (const k of [-0.78, -0.52, -0.26]) a.cut([-0.5, k, 0.5, k], 0.014, 0.3, 0.35);
          a.dye(B(-0.5, -0.44, 1, 0.1, 0), '#b0651c', 0.85);
          a.text('ST-5', -0.13, -0.58, 0.13, '#23262a', 0.75);
        });
        a.lathe(0, 0.02, 0.2, 0.25, { c: '#7d848b', s: 0.55 });
        for (const u of [-0.17, -0.06, 0.06, 0.17]) a.rivet(u, 0.11, 0.018);
      });
      a.add(B(-0.94, 0.16, 0.68, 0.58, 0.03), { h: 0.72, c: '#8f959b', b: 0.03, s: 0.5 });
      a.add(B(-0.86, 0.24, 0.52, 0.42, 0.02), { h: 0.78, c: GOLD, b: 0.015, s: 0.7 });
      a.crumple(B(-0.86, 0.24, 0.52, 0.42, 0.02), 150, 0.2);
      for (const [u, v] of [[-0.9, 0.2], [-0.3, 0.2], [-0.9, 0.7], [-0.3, 0.7]]) a.rivet(u, v, 0.018);
      a.at(x, y, 0.42, () => {
        a.add(E(0, 0, rx + 0.07, ry + 0.05), { h: 0.86, c: ALU, b: 0.025, s: 0.7 });
        for (const [k, h] of [[1, 0.5], [0.82, 0.36], [0.64, 0.22]]) a.add(E(0, 0.02 * (1 - k), rx * k, ry * k), { h, c: '#17191d', b: 0.012, m: 0.1, s: 0.3, sh: 0 }); // pantallas antirreflejo
        a.add(E(0, 0.01, rx * 0.46, ry * 0.46), { h: 0.34, c: '#0c1c33', b: 0.02, m: 0.1, s: 1, sh: 0 });
      });
      a.bite(0.7, -0.6, 0.17, 0.2, 0.4, { bars: 0 }); // parasol roto
      a.wound(0.16, -0.1, 0.15, 0.11, 0.6, { bars: 1 });
      a.bite(-0.92, 0.2, 0.17, 0.15, 0, { bars: 0 });
      a.wound(-0.5, 0.52, 0.12, 0.08, 0.2, { bars: 0 });
      a.crack(0.06, -0.24, -1.2, 5, 0.08);
    });
  }, [[-0.6, 0.75, 0.35]]),

  // Antena parabólica de fibra con su subreflector, el borde roto
  art('s_dish', 191, (a) => {
    const { R } = a;
    a.at(0, 0, -0.35, () => {
      a.frays(-0.42, 0.82, 2.7, 0.3, 4, 0.04);
      a.tube([-0.04, 0.36, -0.12, 0.7, -0.42, 0.82], 0.13, { c: GREY });
      a.add(B(-0.2, 0.46, 0.3, 0.2, 0.03), { h: 0.6, c: '#8d9399', b: 0.03 });
      const [cx, cy, rx, ry] = [0, -0.12, 0.96, 0.72];
      const o = [];
      for (let i = 0; i <= 44; i++) { const q = 0.62 + (i / 44) * (TAU - 0.82); o.push(cx + Math.cos(q) * rx, cy + Math.sin(q) * ry); }
      o.push(...tear(R, o[o.length - 2], o[o.length - 1], o[0], o[1], 0.16, 5));
      const D = P(...o);
      a.add(D, { h: 0.86, c: WHITE, b: 0.02, m: 0.15, s: 0.5, sh: 2 });
      a.clip(D, () => {
        a.bowl(cx, cy, rx * 0.965, ry * 0.965, 0.86, 0.3);
        for (let i = 0; i < 12; i++) a.cut([cx, cy, cx + Math.cos((i / 12) * TAU) * rx, cy + Math.sin((i / 12) * TAU) * ry], 0.01, 0.12, 0.3);
        for (const k of [0.36, 0.68]) a.cut(E(cx, cy, rx * k, ry * k), 0.01, 0.12, 0.3);
        for (let i = 0; i < 8; i++) a.pit(E(cx + (R() - 0.5) * 1.4, cy + (R() - 0.5) * 0.9, 0.012 + R() * 0.012));
        a.dye(E(cx, cy, 0.13, 0.1), '#33363a', 0.9);
      });
      const f = [0.16, -0.36];
      for (const [x, y] of [[-0.72, -0.4], [0.02, 0.46], [0.6, -0.56]]) a.tube([x, y, ...f], 0.034, { c: '#5d6269', m: 0.4, s: 0.6, h: 0.98, sh: 2 });
      a.add(E(...f, 0.15, 0.13), { h: 0.9, c: ALU, b: 0.04, s: 0.65, sh: 3 }); // subreflector
      a.add(E(f[0], f[1], 0.07, 0.06), { h: 0.98, c: '#a7864a', b: 0.02, s: 0.7, sh: 0 });
      a.bite(-0.72, -0.56, 0.24, 0.18, -0.6, { bars: 0, c: '#54585e' });
      a.wound(0.3, 0.2, 0.15, 0.1, 0.2, { bars: 1 });
      a.crack(-0.52, -0.42, 0.6, 5, 0.09);
      a.crack(0.4, 0.12, -0.4, 4, 0.08);
    });
  }, [[0.75, 0.1, 0.45]]),
]);

export const SAT_LIFE = {
  s_wheel: { box: [-0.58, -0.58, 0.58, 0.58], T: 0.9, draw(g, u) { // a esa velocidad los radios se funden: queda el brillo quieto del disco
    clipTo(g, (c) => circle(c, 0, 0, WHEEL), () => {
      const gr = g.createRadialGradient(0, 0, 0.05, 0, 0, WHEEL);
      for (const [t, c] of [[0, '#8d9399'], [0.24, '#5b6067'], [0.26, '#24262a'], [0.7, '#33363b'], [0.74, '#7a6238'], [0.92, '#a88850'], [1, '#4a3a20']]) gr.addColorStop(t, c);
      g.fillStyle = gr;
      g.fillRect(-1, -1, 2, 2);
      for (let i = 0; i < 6; i++) { // sombra de los radios, corrida por el giro
        const a = ((i + u * 2) / 6) * TAU;
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.moveTo(Math.cos(a - k * 0.07) * 0.14, Math.sin(a - k * 0.07) * 0.14);
          g.lineTo(Math.cos(a - k * 0.07) * 0.42, Math.sin(a - k * 0.07) * 0.42);
          wire(g, '#a4aab0', 0.05, 0.34 * (1 - k / 5));
        }
      }
      for (const [a, k] of [[-2.27, 0.5], [0.87, 0.24]]) for (let i = -5; i <= 5; i++) { // reflejo en abanico del metal torneado
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, WHEEL, a + i * 0.07 - 0.04, a + i * 0.07 + 0.04);
        g.closePath();
        g.fillStyle = `rgba(255,240,214,${k * (1 - Math.abs(i) / 6)})`;
        g.fill();
      }
    });
    disc(g, '#6f757c', 0, 0, 0.13);
    disc(g, '#c9ced2', -0.03, -0.035, 0.07);
    disc(g, '#ffffff', -0.045, -0.05, 0.025, 0.7 + 0.3 * sin(u, 2));
  } },
  s_ion: { box: [-0.41, -0.88, 0.76, 0.28], T: 1.5, draw(g, u) {
    const [x, y, rx, ry] = ION;
    g.rotate(0.35);
    glow(g, '#3f9fe8', x, y - 0.05, 0.66, 0.34 + 0.1 * sin(u, 2));
    clipTo(g, (c) => { c.beginPath(); c.ellipse(x, y, rx - 0.05, ry - 0.05, 0, 0, TAU); }, () => {
      glow(g, '#7fcdf5', x, y, 0.42, 0.5 + 0.12 * sin(u, 3));
      for (let r = 0; r < 5; r++) for (let i = 0, n = r ? r * 6 : 1; i < n; i++) { // agujeros encendidos en oleadas
        const k = r / 5.4;
        const a = (i / n) * TAU + r;
        disc(g, '#d9f3ff', x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, 0.017, 0.35 + 0.5 * cos(u, 2, -k));
      }
    });
    for (let i = 0; i < 5; i++) {
      const p = fr(u * 2 + i / 5);
      glow(g, '#5fb8f0', x + (i - 2) * 0.16, y - 0.1 - p * 0.5, 0.16 * (1 - p * 0.4), 0.42 * (1 - p) * Math.min(1, p * 6));
    }
  } },
  s_tracker: { box: [-0.77, -0.77, 0.65, 0.74], T: 2.6, draw(g, u) {
    const [x, y, rx, ry] = LENS;
    g.rotate(0.1);
    g.save();
    g.translate(x, y);
    g.rotate(0.42);
    const ex = sin(u) * 0.05;
    glow(g, '#3b9be0', ex, 0, 0.2, 0.75);
    disc(g, '#dff4ff', ex, 0, 0.024);
    g.beginPath();
    g.ellipse(0, 0, rx * 0.46, ry * 0.46, 0, -2.6, -1.2);
    wire(g, '#bfe4ff', 0.014, 0.6);
    g.restore();
    glow(g, '#4ade80', -0.6, 0.7, 0.1, Math.max(0, sin(u, 2)) ** 3); // piloto
  } },
};
