// NORMAL · restos estructurales de los satélites y estaciones de 2041 tras siglo y medio en órbita.
// 12 piezas descritas como ingeniería real (materiales, tornillería y roturas a escala); de la luz
// se encarga art/relief.js. Medidas en radios.
import { TAU } from './kit.js';
import { relief, P, E, B, ring, tear } from './relief.js';

const RIM = [225, 238, 255];
const TI = '#8f979f';
const STEEL = '#6f767e';
const ALU = '#b4b9bd';
const WHITE = '#c9cac5';

const art = (id, seed, paint, burn) => [id, relief(id, seed, paint, { rim: RIM, burn })];

export const NORMAL = Object.fromEntries([
  // Conector circular de umbilical con el mazo de cables cortado
  art('n_cable', 7, (a) => {
    const { R } = a;
    const cols = ['#b9b6ac', '#8f3226', '#b9b6ac', '#c08a2b', '#2f5f86', '#b9b6ac', '#3b3d40', '#8f3226', '#c9c6bc', '#4f6b3c', '#c08a2b', '#3b3d40', '#b9b6ac', '#2f5f86'];
    a.at(0, 0, 0.62, () => {
      for (const [i, c] of cols.entries()) { // cada conductor sale por su sitio y se abre
        const t = (i * 5) % 14 / 13 - 0.5;
        const [x1, y1] = [t * 1.15 + (R() - 0.5) * 0.14, 0.62 + R() * 0.42 - Math.abs(t) * 0.3];
        const mid = [t * 0.5, 0.14, t * 0.42 + (R() - 0.5) * 0.24, 0.42];
        a.tube((g) => {
          g.beginPath();
          g.moveTo(t * 0.5, -0.1);
          g.bezierCurveTo(...mid, x1, y1);
        }, 0.072, { c, m: 0.05, s: 0.55, h: 0.5 + (i % 4) * 0.08 });
        const q = Math.atan2(y1 - mid[3], x1 - mid[2]);
        for (let k = -1; k < 2; k++) a.tube([x1, y1, x1 + Math.cos(q + k * 0.3) * 0.08, y1 + Math.sin(q + k * 0.3) * 0.08], 0.017, { c: '#c8743a', m: 1, s: 0.7, h: 0.7 });
      }
      a.lathe(0, -0.12, 0.1, (t) => 0.31 - t * 0.02, { c: '#33363a', m: 0.05, s: 0.2, h: 0.8 }); // bota de goma
      for (const y of [-0.07, -0.01, 0.05]) a.cut([-0.35, y, 0.35, y], 0.02, 0.5);
      a.lathe(0, -0.34, -0.12, 0.4, { c: STEEL, s: 0.6, h: 0.92 }); // tuerca moleteada
      for (let i = -9; i <= 9; i++) { const x = Math.sin((i / 10) * 1.57) * 0.4; a.cut([x, -0.33, x, -0.13], 0.014, 0.6, 0.35); }
      a.lathe(0, -0.95, -0.34, (t) => (t < 0.08 ? 0.27 : 0.3), { c: TI, s: 0.75, h: 0.88 });
      for (const y of [-0.88, -0.82, -0.76, -0.7]) a.cut([-0.32, y, 0.32, y], 0.018, 0.5, 0.3);
      a.dye(B(-0.32, -0.6, 0.64, 0.08, 0), '#a3392b', 0.9);
      a.text('J14-P2', -0.17, -0.42, 0.11, '#1d2024', 0.75);
      a.wound(0.12, -0.72, 0.15, 0.1, 0.2, { bars: 0, c: '#54585e' });
      a.bite(-0.28, -0.93, 0.13, 0.11, 0, { bars: 0 });
      a.crack(0.0, -0.66, 2.2, 4, 0.08);
    });
  }, [[-0.5, 0.5, 0.5]]),

  // Escuadra fresada con cajeados de aligeramiento, arrancada por un brazo
  art('n_bracket', 12, (a) => {
    a.at(0, 0, -0.3, () => {
      const out = [-0.94, -0.92, -0.42, -0.96, -0.4, -0.12, -0.12, 0.3, 0.66, 0.34, ...tear(a.R, 0.66, 0.34, 0.86, 0.9, 0.13), -0.9, 0.92];
      const body = P(...out);
      a.add(body, { h: 0.62, c: TI, b: 0.035, s: 0.5 });
      a.clip(body, () => {
        const pocket = (...p) => {
          a.add(P(...p), { h: 0.3, c: '#6e757d', b: 0, s: 0.3, sh: 0 });
        };
        for (const y of [-0.62, -0.24]) { pocket(-0.82, y - 0.12, -0.56, y - 0.14, -0.82, y + 0.14); pocket(-0.51, y - 0.1, -0.52, y + 0.17, -0.77, y + 0.17); }
        pocket(-0.36, 0.44, -0.08, 0.44, -0.36, 0.76);
        pocket(0, 0.44, 0.02, 0.77, -0.28, 0.79);
        pocket(0.1, 0.45, 0.4, 0.46, 0.12, 0.76);
        pocket(0.48, 0.46, 0.5, 0.78, 0.2, 0.78);
        a.cut([-0.47, -0.96, -0.46, -0.1, -0.16, 0.38, 0.8, 0.41], 0.012, 0.25, 0.25);
        a.text('AL7075-T6', -0.86, 0.36, 0.085, '#23272c', 0.6, 0);
        for (let i = 0; i < 26; i++) a.cut([-0.95 + a.R() * 0.4, -0.95 + i * 0.07, -0.5, -0.95 + i * 0.07], 0.006, 0.1, 0.08); // marcas de fresa
      });
      for (const [x, y] of [[-0.68, -0.8], [-0.66, 0.66]]) { a.add(E(x, y, 0.105), { h: 0.74, c: ALU, b: 0.02, s: 0.7 }); a.pit(E(x, y, 0.062)); }
      a.bolt(-0.66, 0.1, 0.06);
      a.bolt(0.62, 0.62, 0.05, '#5e6268');
      a.bite(-0.44, -0.86, 0.22, 0.2, 0.3, { bars: 0, c: '#5a6068' });
      a.bite(-0.95, 0.24, 0.12, 0.2, 0, { bars: 0, c: '#5a6068' });
      a.wound(-0.06, 0.62, 0.17, 0.12, -0.6, { bars: 0, c: '#5a6068' });
      a.crack(-0.4, -0.1, 2.4, 6, 0.1);
      a.crack(0.16, 0.5, -0.9, 3, 0.07);
      for (const q of [[-0.66, -0.4, 0.14], [0.36, 0.7, 0.16], [-0.6, 0.4, 0.13]]) a.dent(...q, 0.26);
      a.scrape(26);
    });
  }, [[0.82, 0.3, 0.55]]),

  // Esquirla de fuselaje: piel de titanio templada por el calor sobre panal de aluminio
  art('n_shard', 5, (a) => {
    const { R } = a;
    const core = [-0.9, -0.3, -0.42, -0.72, 0.36, -0.82, ...tear(R, 0.36, -0.82, 0.94, 0.12, 0.17), ...tear(R, 0.94, 0.12, 0.18, 0.72, 0.17), ...tear(R, 0.18, 0.72, -0.72, 0.46, 0.13), -0.98, 0.1];
    const C = P(...core);
    a.add(C, { h: 0.34, c: '#8a8778', b: 0.02, s: 0.4 });
    a.clip(C, () => {
      for (let r = 0; r < 19; r++) for (let i = 0; i < 17; i++) { // celdillas
        const [x, y] = [-0.98 + i * 0.122 + (r % 2) * 0.061, -0.9 + r * 0.106];
        a.add(P(...ring(x, y, 0.053, 6, 1, 0.52)), { h: 0.12, c: '#3f3a2c', b: 0, m: 0.4, s: 0.2, sh: 0 });
      }
    });
    const S = P(-0.9, -0.3, -0.42, -0.72, 0.36, -0.82, ...tear(R, 0.36, -0.82, 0.3, -0.1, 0.2), ...tear(R, 0.3, -0.1, -0.12, 0.3, 0.16), ...tear(R, -0.12, 0.3, -0.72, 0.46, 0.12), -0.98, 0.1);
    a.add(S, { h: 0.72, c: '#9aa2a9', b: 0.022, s: 0.72 });
    a.clip(S, () => {
      a.tint(-0.8, -0.5, 0.36, 0.2, [[0, 'rgba(0,0,0,0)'], [0.4, 'rgba(170,130,60,.35)'], [0.62, 'rgba(110,60,120,.55)'], [0.8, 'rgba(40,80,140,.6)'], [1, 'rgba(90,110,120,.4)']]);
      a.cut([-1, -0.04, 0.4, -0.3]);
      a.cut([-0.36, -0.8, -0.2, 0.5]);
      a.rivets(-0.92, -0.09, 0.3, -0.33, 0.055);
      a.rivets(-0.4, -0.66, -0.26, 0.4, 0.055);
      a.dent(-0.62, 0.2, 0.26, 0.05);
    });
  }, [[0.2, -0.3, 0.45], [0.7, 0.2, 0.5]]),

  // Escudo térmico: losetas de sílice negra desportilladas, una perdida
  art('n_tile', 31, (a) => {
    const { R } = a;
    const base = P(-0.92, -0.86, 0.72, -0.94, ...tear(R, 0.72, -0.94, 0.9, 0.78, 0.17), ...tear(R, 0.9, 0.78, -0.86, 0.9, 0.08));
    a.add(base, { h: 0.2, c: '#9c978a', b: 0.02, m: 0, s: 0.1 });
    a.clip(base, () => {
      for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
        const [x, y] = [-1 + c * 0.4 + (r % 2) * 0.2 - 0.1, -0.94 + r * 0.385];
        if (r === 2 && c === 2) { // la que falta: fieltro y restos de adhesivo
          a.add(B(x + 0.02, y + 0.02, 0.35, 0.34), { h: 0.13, c: '#7d6a52', b: 0, m: 0, s: 0.05, sh: 0 });
          for (let i = 0; i < 9; i++) a.dye(E(x + 0.06 + R() * 0.28, y + 0.05 + R() * 0.27, 0.02 + R() * 0.04, 0.015 + R() * 0.02, R() * 3), '#8a3a22', 0.75);
          continue;
        }
        const k = 50 + Math.round(R() * 18);
        const j = () => (R() - 0.5) * 0.012;
        a.add(P(x + j(), y + j(), x + 0.375 + j(), y + j(), x + 0.375 + j(), y + 0.36 + j(), x + j(), y + 0.36 + j()), { h: 0.58 + R() * 0.12, c: `rgb(${k + 8},${k + 9},${k + 13})`, b: 0.028, m: 0.1, s: 0.75 });
        if (R() > 0.45) { // esquina saltada: se ve la sílice blanca
          const [ex, ey] = [x + (R() > 0.5 ? 0.36 : 0.01), y + (R() > 0.5 ? 0.35 : 0.01)];
          const q = 0.05 + R() * 0.07;
          a.add(P(ex - q, ey, ex - q * 0.3, ey - q * 0.8, ex + q * 0.8, ey - q * 0.5, ex + q, ey + q * 0.6, ex, ey + q), { h: 0.42, c: '#d9d6cc', b: 0.012, m: 0, s: 0.08, sh: 0 });
        }
        a.text(`${391 + r * 17 + c}-${10 + c * 7}`, x + 0.07, y + 0.32, 0.055, '#b8bcc2', 0.5);
      }
    });
  }, [[-0.7, -0.6, 0.6], [0.9, 0.3, 0.4]]),

  // Larguero de fibra de carbono deslaminado
  art('n_carbon', 44, (a) => {
    const { R } = a;
    a.at(0, 0, 0.42, () => {
      for (let i = 0; i < 30; i++) { // fibras sueltas
        const y = -0.5 + R() * 0.96;
        const l = 0.16 + R() * 0.34;
        a.tube((g) => {
          g.beginPath();
          g.moveTo(0.4, y);
          g.quadraticCurveTo(0.6, y + (R() - 0.5) * 0.1, 0.58 + l, y + (R() - 0.5) * 0.36);
        }, 0.014, { c: R() > 0.5 ? '#43474d' : '#24262a', m: 0.2, s: 0.8, h: 0.4, sh: 0 });
      }
      for (const [i, o] of [0.3, 0.16, 0].entries()) { // capas que se separan
        const x = 0.86 - i * 0.2;
        const S = P(-0.98, -0.55 + o * 0.12, x, -0.56 + o * 0.12, ...tear(R, x, -0.56, x - 0.06, 0.56, 0.19), -0.98, 0.56 + o * 0.12);
        a.add(S, { h: 0.34 + i * 0.17, c: '#2a2d33', b: 0.012, m: 0.2, s: 0.8 });
        a.clip(S, () => {
          const t = 0.072;
          for (let r = 0; r < 17; r++) for (let c = 0; c < 28; c++) { // sarga 2×2
            const [u, v] = [-1 + c * t, -0.62 + r * t];
            const up = ((c + r) % 4) < 2;
            a.raw((H, C) => {
              C.fillStyle = up ? '#5d626b' : '#2f3239';
              C.fillRect(u, v, t * 0.92, t * 0.92);
              H.fillStyle = 'rgba(0,0,0,.2)';
              H.fillRect(u, v, up ? 0.014 : t, up ? t : 0.014);
            });
          }
        });
      }
      for (const y of [-0.4, 0.4]) { a.add(E(-0.8, y, 0.12), { h: 0.86, c: ALU, b: 0.03, s: 0.7 }); a.pit(E(-0.8, y, 0.062)); }
      a.text('CFRP M55J', -0.56, 0.44, 0.1, '#c3c7cd', 0.55);
      a.dye(B(-0.62, -0.5, 0.42, 0.13), '#c9c5b8', 0.75);
      a.text('LOT 0417', -0.6, -0.4, 0.09, '#26282c', 0.8);
    });
  }, [[0.7, 0.35, 0.5]]),

  // Manta térmica multicapa arrugada: aluminio por fuera, kapton por dentro
  art('n_foil', 58, (a) => {
    const { R } = a;
    const e = [-0.9, -0.36];
    const c = [[-0.9, -0.36], [-0.3, -0.84], [0.5, -0.7], [0.94, -0.1], [0.62, 0.62], [-0.06, 0.84], [-0.78, 0.5]];
    for (let i = 0; i < 7; i++) e.push(...tear(R, ...c[i], ...c[(i + 1) % 7], 0.13));
    const F = P(...e);
    a.add(P(...e.map((v, i) => v * 0.98 + (i % 2 ? 0.07 : 0.05))), { h: 0.3, c: '#a8701f', b: 0.02, m: 0.7, s: 0.7 });
    a.add(F, { h: 0.6, c: '#bcc1c6', b: 0.02, m: 1, s: 1 });
    a.crumple(F, 70, 0.17);
    const flap = P(0.94, -0.1, ...tear(R, 0.94, -0.1, 0.1, 0.16, 0.12), ...tear(R, 0.1, 0.16, 0.3, 0.76, 0.12), 0.62, 0.62); // esquina vuelta
    a.add(flap, { h: 0.78, c: '#c08327', b: 0.03, m: 0.85, s: 0.85, sh: 2 });
    a.crumple(flap, 60, 0.17);
    for (const q of [[-0.82, -0.2, -0.22, -0.7], [-0.7, 0.4, 0.08, 0.2]]) { // costura
      a.cut(q, 0.014, 0.4, 0.3);
      const n = 16;
      for (let i = 0; i < n; i++) a.rivet(q[0] + ((q[2] - q[0]) * i) / n, q[1] + ((q[3] - q[1]) * i) / n, 0.009);
    }
    for (const [x, y] of [[-0.6, -0.12], [-0.1, -0.52], [-0.36, 0.42]]) { a.add(E(x, y, 0.055), { h: 0.86, c: '#d5d6d2', b: 0.015, m: 0.1, s: 0.4 }); a.pit(E(x, y, 0.014)); }
    a.bite(0.14, -0.84, 0.17, 0.26, 0.4, { bars: 0, c: '#a8701f', k: 1.4 });
    a.wound(-0.36, 0.04, 0.24, 0.12, -0.5, { bars: 0, c: '#b97a22', k: 1.45 });
    a.bite(-0.86, 0.12, 0.16, 0.12, 0, { bars: 0, c: '#a8701f', k: 1.4 });
    a.shot(0.4, -0.38, 0.035, '#c9ccd0');
  }, [[-0.8, 0.5, 0.45]]),

  // Tramo de celosía: tubos de carbono y nudos de titanio, doblado y roto
  art('n_strut', 63, (a) => {
    a.at(0, 0.04, -0.55, () => {
      const T = (x) => -0.33 - Math.max(0, x - 0.36) ** 2 * 0.9;
      const Bo = (x) => 0.33 - Math.max(0, x - 0.46) ** 2 * 1.5;
      const rail = (f, x1) => { const q = []; for (let x = -1.02; x <= x1; x += 0.06) q.push(x, f(x)); return q; };
      const X = [-0.86, -0.44, -0.02, 0.4, 0.78];
      const thin = { c: '#50555c', m: 0.35, s: 0.6, h: 0.44 };
      a.tube([-1, 0.02, 0.62, -0.02], 0.075, { ...thin, h: 0.36, c: '#3a3e44' }); // larguero del fondo
      for (let i = 0; i < 4; i++) {
        a.tube([X[i], T(X[i]), X[i], Bo(X[i])], 0.05, thin);
        if (i === 2) { a.tube([X[i], Bo(X[i]), X[i] + 0.13, 0.12], 0.05, thin); a.tube([X[i + 1], T(X[i + 1]), X[i + 1] - 0.12, -0.1], 0.05, thin); } // diagonal partida
        else a.tube(i % 2 ? [X[i], T(X[i]), X[i + 1], Bo(X[i + 1])] : [X[i], Bo(X[i]), X[i + 1], T(X[i + 1])], 0.05, thin);
      }
      const main = { c: '#74797f', m: 0.45, s: 0.65, h: 0.74 };
      a.tube(rail(T, 1.02), 0.125, main);
      a.tube(rail(Bo, 0.86), 0.125, main);
      for (const x of X) for (const f of [T, Bo]) if (x < 0.7 || f === T) a.at(x, f(x), x > 0.6 ? -0.5 : 0, () => {
        a.add(B(-0.105, -0.1, 0.21, 0.2, 0.04), { h: 0.86, c: '#a2a8ae', b: 0.035, s: 0.6 });
        for (const s of [-0.06, 0.06]) a.rivet(s, 0, 0.018);
      });
      a.pit(E(-1.02, T(-1), 0.02, 0.045));
      a.pit(E(-1.02, Bo(-1), 0.02, 0.045));
      a.dye(B(-0.34, -0.42, 0.2, 0.2, 0), '#b08a2a', 0.55);
    });
  }, [[0.75, -0.75, 0.5], [0.8, -0.15, 0.4]]),

  // Trozo de fuselaje presurizado: piel remachada, costillas a la vista donde se abrió
  art('n_hull', 11, (a) => {
    const { R } = a;
    a.add(P(-0.7, -0.68, 0.95, -0.62, 0.99, -0.2, 0.96, 0.55, -0.6, 0.66), { h: 0.16, c: '#2b3036', b: 0.02, m: 0.5, s: 0.2 });
    for (const y of [-0.52, -0.2, 0.12, 0.44]) a.add(B(-0.3, y, 1.23, 0.06), { h: 0.38, c: '#8f9a88', s: 0.4 });
    for (const x of [0.42, 0.76]) {
      a.add(B(x, -0.68, 0.085, 1.26), { h: 0.46, c: '#84907e', s: 0.4 });
      for (let y = -0.6; y < 0.5; y += 0.13) a.pit(E(x + 0.042, y, 0.02));
    }
    const S = P(-0.98, -0.7, 0.2, -0.78, 0.46, -0.76, ...tear(R, 0.46, -0.76, 0.3, -0.1, 0.18), ...tear(R, 0.3, -0.1, 0.5, 0.42, 0.15), ...tear(R, 0.5, 0.42, 0.1, 0.74, 0.12), -0.5, 0.76, -1, 0.7, -0.94, 0.1);
    a.add(S, { h: 0.74, c: WHITE, b: 0.02, m: 0.3, s: 0.45, sh: 2 });
    a.clip(S, () => {
      a.bow(B(-1.1, -0.9, 2, 1.8, 0), -0.98, 0.98, 0.4, 0.86);
      a.dye(B(-1.1, -0.5, 2, 0.1, 0), '#8e2f22', 0.88);
      a.dye(B(-1.1, -0.37, 2, 0.024, 0), '#8e2f22', 0.85);
      for (const x of [-0.62, -0.22, 0.16]) {
        a.cut([x, -1, x + 0.02, 1]);
        a.rivets(x - 0.032, -0.72, x - 0.012, 0.72, 0.062, 0.0095);
        a.rivets(x + 0.044, -0.72, x + 0.064, 0.72, 0.062, 0.0095);
      }
      for (const y of [-0.24, 0.3]) {
        a.cut([-1.1, y, 0.6, y]);
        a.rivets(-0.96, y - 0.034, 0.44, y - 0.034, 0.062, 0.0095);
      }
      a.text('ORB-07', -0.9, 0.18, 0.24, '#1f2328', 0.72);
      a.text('NO STEP', -0.56, 0.5, 0.07, '#8e2f22', 0.75);
    });
    a.pit(P(0.02, -0.02, ...tear(R, 0.02, -0.02, 0.18, -0.1, 0.05, 3), ...tear(R, 0.18, -0.1, 0.22, 0.08, 0.05, 3), ...tear(R, 0.22, 0.08, 0.04, 0.12, 0.05, 3)));
    for (let i = 0; i < 9; i++) a.pit(E(-0.9 + R() * 1.1, -0.62 + R() * 1.2, 0.012 + R() * 0.012));
  }, [[0.36, 0.05, 0.5], [0.12, 0.02, 0.26]]),

  // Tobera de maniobra de niobio, templada por el fuego, con su cabezal de inyectores
  art('n_valve', 70, (a) => {
    a.at(-0.03, 0.02, -0.52, () => {
      for (const s of [-1, 1]) a.tube((g) => { // líneas de combustible
        g.beginPath();
        g.moveTo(s * 0.12, -0.6);
        g.bezierCurveTo(s * 0.5, -0.62, s * 0.42, -0.98, s * 0.2, -1.04);
      }, 0.08, { c: '#a08a6a', s: 0.7 });
      const bell = (t) => 0.17 + 0.5 * Math.sin((t * Math.PI) / 2) ** 1.35;
      const body = a.lathe(0, -0.3, 0.84, bell, { c: '#6d6f74', m: 0.75, s: 0.6, h: 0.95, lo: 0.12 });
      a.clip(body, () => {
        a.tint(0, -0.3, 0, 0.84, [[0, 'rgba(120,124,132,.2)'], [0.18, 'rgba(150,110,50,.55)'], [0.34, 'rgba(110,50,110,.6)'], [0.5, 'rgba(40,70,140,.6)'], [0.66, 'rgba(70,100,120,.4)'], [1, 'rgba(60,52,46,.6)']]);
        for (const y of [-0.12, 0.12, 0.4, 0.66]) a.cut([-0.8, y, 0.8, y], 0.012, 0.28, 0.35);
      });
      a.add(E(0, 0.84, 0.67, 0.17), { h: 0.8, c: '#8b8078', b: 0.02, s: 0.5 }); // boca
      a.add(E(0, 0.845, 0.61, 0.135), { h: 0.1, c: '#1c1411', b: 0.03, m: 0.3, s: 0.2, sh: 0 });
      a.lathe(0, -0.4, -0.27, 0.27, { c: TI, s: 0.6, h: 0.92 });
      for (let i = -3; i < 4; i++) a.rivet(Math.sin(i * 0.4) * 0.25, -0.33, 0.022);
      a.lathe(0, -0.72, -0.4, 0.21, { c: '#878d94', s: 0.65, h: 0.86 });
      a.lathe(0, -0.9, -0.72, 0.15, { c: '#54585e', s: 0.5, h: 0.8 });
      for (const s of [-1, 1]) { a.add(B(s * 0.26 - 0.09, -0.66, 0.18, 0.2, 0.03), { h: 0.74, c: '#3a3d42', b: 0.03, m: 0.3 }); a.rivet(s * 0.26, -0.56, 0.02); }
      a.text('R-4D', -0.1, -0.5, 0.1, '#1d2024', 0.65);
      a.bite(0.5, 0.72, 0.3, 0.36, 0.3, { c: '#4a3a34', bars: 0 });
      a.wound(-0.2, 0.36, 0.17, 0.12, 0.7, { bars: 0, c: '#4a3a34' });
      a.bite(0.3, -0.98, 0.17, 0.16, 0, { bars: 0 });
      a.crack(0.28, 0.36, -1.9, 6, 0.09);
      a.crack(-0.1, 0.5, 1.2, 4, 0.08);
      a.dent(-0.42, 0.6, 0.2, 0.3);
      a.shot(0.06, -0.55, 0.035);
    });
  }, [[0.45, 0.75, 0.4]]),

  // Actuador lineal: motor, husillo y horquilla
  art('n_rail', 81, (a) => {
    a.at(0, 0, 0.55, () => {
      a.at(0, 0, -Math.PI / 2, () => {
        const th = a.lathe(0, 0.02, 0.86, 0.1, { c: '#a9afb4', s: 0.85, h: 0.8 }); // husillo
        a.clip(th, () => { for (let y = 0; y < 0.9; y += 0.045) a.cut([-0.14, y, 0.14, y + 0.03], 0.02, 0.6, 0.45); });
        a.lathe(0, 0.38, 0.6, 0.24, { c: '#8a7a58', s: 0.65, h: 0.9 }); // tuerca de bronce
        for (const y of [0.43, 0.55]) a.cut([-0.26, y, 0.26, y], 0.016);
        const ca = a.lathe(0, -0.96, 0.06, 0.3, { c: '#5b6067', s: 0.5, h: 0.92 }); // motor
        a.clip(ca, () => {
          for (let y = -0.86; y < -0.4; y += 0.055) a.cut([-0.34, y, 0.34, y], 0.024, 0.55, 0.45); // aletas
          a.dye(B(-0.4, -0.3, 0.8, 0.2, 0), '#c2c0b6', 0.8);
        });
        a.lathe(0, -1, -0.92, 0.33, { c: TI, s: 0.6 });
        a.lathe(0, -0.02, 0.09, 0.34, { c: TI, s: 0.6, h: 0.95 });
      });
      a.text('LSA-90 28V', -0.28, 0.03, 0.09, '#23262a', 0.8, -Math.PI / 2);
      for (const y of [-0.24, 0.24]) a.bolt(0.035, y, 0.035);
      for (const y of [-0.13, 0.1]) a.add(P(0.84, y - 0.07, 1.04, y - 0.05, ...tear(a.R, 1.04, y - 0.05, 1, y + 0.09, 0.03, 3), 0.84, y + 0.1), { h: 0.72, c: ALU, b: 0.02 });
      a.add(B(0.8, -0.24, 0.09, 0.48, 0.03), { h: 0.86, c: ALU, b: 0.03 });
      a.add(B(-0.72, 0.28, 0.4, 0.12, 0.02), { h: 0.6, c: '#33363a', b: 0.02, m: 0.2 }); // caja del encoder
      for (let i = 0; i < 4; i++) a.tube([-0.6 + i * 0.06, 0.38, -0.62 + i * 0.09, 0.6 + (i % 2) * 0.08], 0.032, { c: ['#8f3226', '#b9b6ac', '#c08a2b', '#2f5f86'][i], m: 0, s: 0.5 });
      a.wound(-0.68, -0.08, 0.17, 0.2, 0, { bars: 0, c: '#8a5a34' }); // bobinado de cobre a la vista
      for (let y = -0.24; y < 0.1; y += 0.045) a.cut([-0.84, y, -0.52, y], 0.012, 0.3, 0.4);
      a.bite(-0.98, 0.24, 0.16, 0.18, 0, { bars: 0 });
      a.bite(0.5, -0.24, 0.13, 0.12, 0, { bars: 0, c: '#5a4a30' });
      a.crack(-0.5, -0.02, 0.2, 5, 0.09);
      a.shot(-0.2, -0.17, 0.035);
    });
  }, [[0.75, 0.55, 0.4]]),

  // Tanque de helio bobinado en fibra, rajado: por la herida aún escapa gas
  art('n_tank', 23, (a) => {
    const { R } = a;
    for (const s of [-1, 1]) {
      a.lathe(0, s > 0 ? 0.74 : -1.02, s > 0 ? 1.02 : -0.74, 0.13, { c: ALU, s: 0.75 });
      a.lathe(0, s > 0 ? 0.7 : -0.8, s > 0 ? 0.8 : -0.7, 0.22, { c: '#878e95', s: 0.6 });
    }
    a.cut([-0.14, -0.94, 0.14, -0.94], 0.018);
    a.cut([-0.14, -0.88, 0.14, -0.88], 0.018);
    const f = (t) => 0.74 * Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 1) ** 2.7)) + 0.01;
    const body = a.lathe(0, -0.76, 0.76, f, { c: '#7a5320', m: 0.3, s: 0.85, h: 0.96, lo: 0.08, sh: 0 });
    a.clip(body, () => {
      for (let k = -14; k < 15; k++) { // hilos cruzados del bobinado
        const y = k * 0.075;
        a.cut((g) => { g.beginPath(); g.moveTo(-0.8, y - 0.1); g.quadraticCurveTo(0, y + 0.2, 0.8, y - 0.1); }, 0.015, 0.1, 0.4);
        a.cut((g) => { g.beginPath(); g.moveTo(-0.8, y + 0.1); g.quadraticCurveTo(0, y - 0.2, 0.8, y + 0.1); }, 0.012, 0.07, 0.3);
      }
      a.lathe(0, -0.24, 0.1, 0.735, { c: '#c6c3b7', m: 0.05, s: 0.4, h: 0.98, lo: 0.08, sh: 0 }); // etiqueta
      a.dye(B(-0.8, -0.3, 1.6, 0.035, 0), '#b07a1c', 0.95);
      a.text('He 31 MPa', -0.5, 0.0, 0.21, '#1c1e22', 0.85);
    });
    a.pit(P(0.12, 0.24, ...tear(R, 0.12, 0.24, 0.46, 0.5, 0.09, 4), ...tear(R, 0.46, 0.5, 0.28, 0.56, 0.03, 3), ...tear(R, 0.28, 0.56, 0.02, 0.34, 0.08, 4)));
    for (let i = 0; i < 16; i++) { // hilos rotos sobre la herida
      const t = R();
      const [x, y] = [0.08 + t * 0.34, 0.28 + t * 0.26];
      a.tube([x, y, x + 0.05 + R() * 0.08, y - 0.1 + R() * 0.12], 0.014, { c: '#a37a3c', m: 0, s: 0.4, h: 0.9 });
    }
    a.bite(0.66, -0.42, 0.24, 0.3, 0.3, { bars: 0, c: '#8c8f94', k: 1.35 });
    a.wound(-0.42, -0.42, 0.18, 0.1, 0.4, { bars: 0, c: '#8c8f94' });
    a.bite(-0.1, -1, 0.13, 0.12, 0, { bars: 0 });
    a.crack(0.46, -0.24, 2.5, 5, 0.1);
    for (let i = 0; i < 14; i++) { const [y, l] = [-0.62 + i * 0.035, 0.1 + ((i * 7) % 5) * 0.03]; a.tube([0.4, y, 0.42 + l, y - 0.04 + ((i * 3) % 4) * 0.03], 0.012, { c: '#a37a3c', m: 0, s: 0.4, h: 0.9 }); }
  }, [[0.28, 0.42, 0.42]]),

  // Escotilla de atraque arrancada con un trozo de mamparo
  art('n_hatch', 92, (a) => {
    const { R } = a;
    const F = [-0.9, -0.66, -0.2, -0.95, 0.66, -0.86, ...tear(R, 0.66, -0.86, 0.9, 0.5, 0.14), ...tear(R, 0.9, 0.5, 0.1, 0.96, 0.12), ...tear(R, 0.1, 0.96, -0.86, 0.56, 0.14)];
    const M = P(...F);
    a.add(M, { h: 0.4, c: '#868c90', b: 0.025, s: 0.4 });
    a.clip(M, () => {
      for (const q of [[-1, -0.5, 1, -0.62], [-0.6, -1, -0.66, 1], [0.7, -1, 0.66, 1]]) a.cut(q);
      a.rivets(-0.72, -0.64, -0.76, 0.5, 0.06);
      a.rivets(-0.5, -0.72, 0.6, -0.78, 0.06);
    });
    a.add(E(0, 0, 0.78), { h: 0.56, c: '#5f656b', b: 0.03, s: 0.5 }); // marco
    for (let i = 0; i < 28; i++) a.rivet(Math.cos((i / 28) * TAU) * 0.735, Math.sin((i / 28) * TAU) * 0.735, 0.014);
    a.add(E(0, 0, 0.685), { h: 0.2, c: '#17181b', b: 0.02, m: 0, s: 0.2, sh: 0 }); // junta de goma
    a.add(E(0, 0, 0.64), { h: 0.72, c: WHITE, b: 0.05, m: 0.35, s: 0.5 });
    a.add(E(0, 0, 0.5), { h: 0.6, c: '#b9bab4', b: 0.03, m: 0.35, s: 0.5, sh: 0 });
    for (let i = 0; i < 12; i++) a.at(0, 0, (i / 12) * TAU, () => { // pestillos
      a.add(B(0.56, -0.045, 0.19, 0.09, 0.02), { h: 0.86, c: i === 4 ? '#8e2f22' : '#a7864a', b: 0.02, s: 0.6 });
      a.tube([0.2, 0, 0.57, 0], 0.028, { c: '#7c8288', h: 0.8 });
    });
    a.add(E(0, 0, 0.23), { h: 0.86, c: '#7f858b', b: 0.04, s: 0.6 });
    a.add(E(0, 0, 0.16), { h: 0.5, c: '#0d1720', b: 0.02, m: 0.1, s: 0.98, sh: 0 }); // mirilla
    a.tube([-0.3, 0.3, 0.3, 0.3], 0.07, { c: '#a3392b', m: 0.2, s: 0.5, h: 0.98, sh: 1.6 }); // manija
    for (const x of [-0.3, 0.3]) a.bolt(x, 0.3, 0.035);
    a.text('E-2', -0.56, -0.7, 0.13, '#22262b', 0.7, -0.05);
    a.dye(P(-0.2, -0.46, 0.2, -0.46, 0.16, -0.39, -0.16, -0.39), '#b08a2a', 0.85);
    a.bite(-0.66, 0.5, 0.34, 0.26, 0.7, { bars: 3 });
    a.wound(0.3, -0.3, 0.17, 0.12, 0.6, { bars: 1 });
    a.bite(0.7, -0.86, 0.22, 0.2, 0);
    a.crack(-0.06, 0.05, -0.6, 3, 0.07, 'rgba(210,230,250,.8)');
    a.crack(0.42, 0.1, 0.4, 5, 0.09);
    a.dent(-0.3, -0.42, 0.18, 0.26);
    a.shot(0.5, 0.34, 0.03);
    a.scrape(18);
  }, [[0.75, 0.6, 0.5]]),
]);
