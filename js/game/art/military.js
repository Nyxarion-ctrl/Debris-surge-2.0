// MILITAR · restos de la defensa orbital de 2189: coraza furtiva de caras planas, tolerancias de
// micras y una energía azul que aún corre por dentro. 8 piezas; la luz es de art/relief.js y lo que
// sigue encendido, MIL_LIFE (art/live.js).
import { TAU, circle } from './kit.js';
import { sin, fr, hash, glow, disc, wire, clipTo, vent } from './lifekit.js';
import { relief, P, E, B, ring, tear } from './relief.js';

const SKIN = '#4c5566'; // recubrimiento furtivo
const LIT = '#6a7588';
const DARK = '#272c36';
const GUN = '#7b828d';
const ALLOY = '#a9b0ba';
const BLUE = 'rgb(70,150,255)';

const art = (id, seed, paint, burn, edge = 1.25) => [id, relief(id, seed, paint, { rim: [84, 146, 255], edge, burn })];

const along = (p, t) => { // punto a lo largo de un trazo
  const n = p.length / 2 - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const k = t * n - i;
  return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k];
};
// Conducto de energía hundido en la coraza
const duct = (a, q, w = 0.022) => a.vein(q, w, ['60,130,255', '90,165,255', '225,242,255']);

// Panel del inhibidor: hexágonos en tresbolillo
const NODES = [];
for (let r = -8; r < 6; r++) for (let c = -5; c < 6; c++) {
  const [x, y] = [c * 0.086 + (r % 2 ? 0.043 : 0), r * 0.078 + 0.02];
  if (Math.abs(x) < 0.38 - Math.max(0, -y - 0.05) * 0.42 && y < 0.5 && y > -0.62) NODES.push([x, y, r + c]);
}
const EYE = [0.02, -0.08, 0.3];
const WINGD = [-0.6, 0.223, -0.86, 0.37]; // conducto del dron
const PIPE = [-0.62, 0.42, -0.24, 0.06, 0.04, 0.0, 0.4, -0.4, 0.62, -0.52]; // y el del ala
const HEX = [[0, 0], [0, -0.6], [0.52, -0.3], [0.52, 0.3], [0, 0.6], [-0.52, 0.3], [-0.52, -0.3]];

export const MILITARY = Object.fromEntries([
  // Dardo de riel que ya impactó: la aguja partida y torcida, una zapata quebrada y la otra mordida
  art('m_slug', 307, (a) => {
    const { R } = a;
    const shoe = (s, Z, y0) => {
      a.add(Z, { h: 0.6, c: s < 0 ? LIT : SKIN, b: 0.025, m: 0.6, s: 0.5 });
      a.clip(Z, () => {
        for (let y = -0.5; y < 0.5; y += 0.085) a.cut([-0.3, y, 0.3, y + s * 0.02], 0.012, 0.35, 0.45);
        a.dye(B(-0.3, 0.16, 0.6, 0.05, 0), '#3f7fd0', 0.55);
        for (let i = 0; i < 4; i++) a.dent(s * (0.04 + R() * 0.13), y0 + R() * (0.45 - y0), 0.05 + R() * 0.05, 0.12);
        for (let i = 0; i < 9; i++) { const y = y0 + R() * 0.8; a.ink([s * R() * 0.2, y, s * R() * 0.2, y + 0.1 + R() * 0.16], 'rgba(196,204,214,.4)', 0.006); }
      });
    };
    a.at(0, 0, 0.75, () => {
      a.at(-0.15, 0.3, -0.24, () => shoe(-1, P(0, -0.86, -0.11, -0.62, -0.135, -0.42, ...tear(R, -0.135, -0.42, -0.06, -0.24, 0.07, 4), ...tear(R, -0.06, -0.24, -0.18, -0.02, 0.07, 4), -0.2, 0.44, -0.03, 0.52, 0, 0.3), -0.6)); // mordida
      a.at(0.16, 0.3, 0.34, () => { // quebrada por la mitad, con las fibras fuera
        for (let i = 0; i < 7; i++) a.tube([0.03 + i * 0.022, 0, 0.02 + i * 0.026 + (R() - 0.5) * 0.05, -0.17 - R() * 0.16], 0.013, { c: i % 3 ? '#3a3d44' : GUN, m: 0.4, h: 0.42 });
        shoe(1, P(0, -0.08, ...tear(R, 0, -0.08, 0.185, 0, 0.12, 5), 0.19, 0.1, 0.2, 0.44, 0.12, 0.5, 0.03, 0.4, 0, 0.3), -0.05);
      });
      a.at(0.6, -0.5, 0.95, () => { // y su otra mitad, que se va
        const Z = P(0, -0.24, 0.1, -0.02, 0.15, 0.2, ...tear(R, 0.15, 0.2, 0, 0.18, 0.09, 4));
        a.add(Z, { h: 0.5, c: SKIN, b: 0.022, m: 0.6, s: 0.5 });
        a.clip(Z, () => { for (let y = -0.1; y < 0.2; y += 0.085) a.cut([-0.1, y, 0.3, y], 0.012, 0.35, 0.45); });
      });
      // punta doblada, aplastada en el extremo
      a.tube([0.0, -0.22, 0.02, -0.36, 0.0, -0.46], 0.03, { c: '#8a5a34', h: 0.5 });
      a.at(0.02, -0.38, -0.3, () => {
        const N = P(-0.13, 0.04, -0.12, -0.3, -0.05, -0.5, ...tear(R, -0.05, -0.5, 0.05, -0.46, 0.05, 4), 0.12, -0.3, 0.13, -0.02, ...tear(R, 0.13, -0.02, -0.13, 0.04, 0.12, 5));
        a.clip(N, () => {
          a.lathe(0, -0.7, 0.14, (t) => 0.012 + Math.min(1, t * 1.5) * 0.078, { c: ALLOY, m: 0.95, s: 0.8, h: 0.96, lo: 0.3 });
          a.dye(B(-0.1, -0.6, 0.2, 0.2, 0), '#5a3a4a', 0.6); // temple del choque
          a.dye(B(-0.1, -0.42, 0.2, 0.1, 0), '#3d4a78', 0.45);
          for (const [x, y, r] of [[0.03, -0.2, 0.05], [-0.04, -0.05, 0.05], [0.0, -0.34, 0.04]]) a.dent(x, y, r, 0.2);
          a.cut([-0.02, 0.1, 0.02, -0.06, -0.03, -0.16, 0.0, -0.3], 0.013, 0.6, 0.8);
        });
      });
      // cuerpo: abierto por arriba y con un tramo de chapa arrancado
      const T = P(-0.14, -0.2, ...tear(R, -0.14, -0.2, 0.14, -0.28, 0.14, 5), 0.14, 0.7, 0.1, 0.94, ...tear(R, 0.1, 0.94, -0.1, 0.86, 0.08, 4), -0.14, 0.7);
      a.clip(T, () => {
        a.lathe(0, -0.4, 0.96, 0.09, { c: ALLOY, m: 0.95, s: 0.75, h: 0.96, lo: 0.3 });
        for (const y of [-0.12, 0.44, 0.62]) { a.lathe(0, y, y + 0.05, 0.1, { c: DARK, m: 0.5, s: 0.4, h: 0.96, lo: 0.3 }); }
        a.lamp(B(-0.05, 0.46, 0.1, 0.01, 0), BLUE, 0.6);
        a.pit(P(-0.02, 0.0, ...tear(R, -0.02, 0.0, 0.1, 0.04, 0.05, 3), 0.1, 0.32, ...tear(R, 0.1, 0.32, -0.03, 0.36, 0.05, 3), ...tear(R, -0.03, 0.36, -0.02, 0, 0.05, 4)), '#0c0d12');
        for (const x of [0.012, 0.05]) a.tube([x, 0, x + 0.008, 0.36], 0.018, { c: x > 0.03 ? '#8a5a34' : '#2f5f86', m: 0.4, h: 0.5 }); // bobinado
        for (let i = 0; i < 5; i++) a.dent(-0.07 + R() * 0.12, 0.4 + R() * 0.45, 0.04, 0.16);
      });
      a.add(P(-0.08, 0.6, -0.24, 0.9, -0.24, 1.02, -0.08, 0.92), { h: 0.6, c: SKIN, b: 0.015, m: 0.6 }); // la aleta que queda
      a.add(P(0.08, 0.62, ...tear(R, 0.08, 0.62, 0.15, 0.82, 0.05, 4), 0.08, 0.9), { h: 0.55, c: SKIN, b: 0.015, m: 0.6 });
    });
  }, [[-0.6, 0.62, 0.42], [0.22, -0.22, 0.42], [0.05, 0.14, 0.3], [-0.35, -0.12, 0.26]], 0.8),

  // Inhibidor: cuña furtiva con un panel de antenas en fase y un costado arrancado
  art('m_jammer', 311, (a) => {
    const { R } = a;
    a.at(0, 0, 0.12, () => {
      for (const s of [-1, 1]) { // aletas emisoras en flecha
        const Z = P(s * 0.4, -0.44, s * 0.98, 0.1, s * 1.02, 0.34, s * 0.4, 0.2);
        a.add(Z, { h: 0.38, c: s < 0 ? LIT : SKIN, b: 0.02, m: 0.5, s: 0.45 });
        a.cut([s * 0.5, -0.2, s * 0.96, 0.24], 0.011);
        a.lamp(P(s * 0.955, 0.1, s * 0.985, 0.13, s * 1.015, 0.3, s * 0.99, 0.29), BLUE, 0.9);
      }
      const body = [0, -1.02, 0.36, -0.66, 0.56, 0.1, 0.44, 0.6, ...tear(R, 0.44, 0.6, -0.4, 0.74, 0.19), -0.56, 0.1, -0.36, -0.66];
      a.add(P(...body), { h: 0.56, c: SKIN, b: 0.05, m: 0.45, s: 0.42, sh: 2 });
      a.add(P(0, -1.02, -0.36, -0.66, -0.56, 0.1, -0.44, 0.08, -0.27, -0.58, 0, -0.84), { h: 0.68, c: LIT, b: 0.02, m: 0.5, s: 0.5 });
      a.clip(P(...body), () => {
        const face = P(0, -0.74, 0.26, -0.5, 0.42, 0.1, 0.34, 0.52, -0.34, 0.52, -0.42, 0.1, -0.26, -0.5);
        a.add(face, { h: 0.36, c: DARK, b: 0.02, m: 0.3, s: 0.4, sh: 0 });
        a.clip(face, () => { for (const [x, y, i] of NODES) { // elementos radiantes
          a.add(P(...ring(x, y, 0.042, 6)), { h: 0.52, c: i % 2 ? '#8a7a56' : '#75694c', b: 0.008, m: 0.7, s: 0.6, sh: 0 });
          a.pit(E(x, y, 0.011), '#15171c');
        } });
        a.text('EW-9', -0.13, 0.64, 0.1, '#c7d2e2', 0.65);
      });
      for (const [x, y] of [[-0.44, 0.44], [0.44, 0.44], [0.47, 0.02], [0.31, -0.6]]) a.rivet(x, y, 0.017);
      for (let i = 0; i < 4; i++) a.tube([-0.12 + i * 0.09, 0.62, -0.16 + i * 0.13, 0.86 + R() * 0.12], 0.028, { c: ['#b9b6ac', '#2f5f86', '#8f3226', '#3b3d40'][i], m: 0, s: 0.5, h: 0.4 });
      a.bite(1.0, 0.24, 0.25, 0.22, 0.4, { hot: '255,120,50' }); // aleta derecha partida
      a.wound(0.14, -0.26, 0.19, 0.14, 0.5, { bars: 1 });
      a.bite(0.26, -0.84, 0.15, 0.17, 0.4, { bars: 0 });
      a.crack(-0.02, -0.18, 2.3, 6, 0.09);
      for (const q of [[-0.7, -0.04, 0.03], [-0.42, -0.2, 0.026], [-0.1, 0.3, 0.03]]) a.shot(...q);
      a.scrape(16);
    });
  }, [[0.05, 0.75, 0.42]]),

  // Ojo espía: torreta óptica en su horquilla, con varias aperturas
  art('m_pod', 313, (a) => {
    const { R } = a;
    const [x, y] = [0.02, -0.08];
    a.add(P(-0.5, 0.34, 0.52, 0.34, 0.6, 0.6, ...tear(R, 0.6, 0.6, -0.56, 0.66, 0.18)), { h: 0.36, c: SKIN, b: 0.03, m: 0.45, s: 0.4 }); // base rota
    a.rivets(-0.44, 0.42, 0.46, 0.42, 0.075, 0.011);
    for (let i = 0; i < 5; i++) a.tube([-0.3 + i * 0.14, 0.62, -0.34 + i * 0.17 + (R() - 0.5) * 0.1, 0.84 + R() * 0.16], 0.03, { c: ['#8f3226', '#b9b6ac', '#2f5f86', '#3b3d40', '#c08a2b'][i], m: 0, s: 0.5 });
    a.ball(x, y, 0.7, { c: SKIN, m: 0.45, s: 0.5, h: 0.95, lo: 0.06 });
    a.cut(E(x, y, 0.2, 0.7), 0.012, 0.25, 0.4);
    a.cut(E(x, y, 0.56, 0.7), 0.012, 0.25, 0.4);
    a.cut([x - 0.7, y + 0.3, x + 0.7, y + 0.3], 0.012, 0.25, 0.4);
    for (const s of [-1, 1]) { // horquilla
      a.add(P(x + s * 0.6, y - 0.34, x + s * 0.8, y - 0.24, x + s * 0.86, y + 0.3, x + s * 0.6, y + 0.6, x + s * 0.52, y + 0.44, x + s * 0.68, y + 0.2, x + s * 0.66, y - 0.1), { h: 0.8, c: LIT, b: 0.03, m: 0.5, s: 0.5, sh: 2 });
      a.bolt(x + s * 0.73, y + 0.02, 0.055, ALLOY);
    }
    a.add(E(x, y, 0.42), { h: 0.92, c: GUN, b: 0.04, s: 0.55 });
    for (let i = 0; i < 16; i++) a.rivet(x + Math.cos((i / 16) * TAU) * 0.375, y + Math.sin((i / 16) * TAU) * 0.375, 0.011);
    a.add(E(x, y, 0.33), { h: 0.5, c: '#0d1016', b: 0.03, m: 0.2, s: 0.5, sh: 0 });
    a.add(E(x, y, 0.29), { h: 0.58, c: '#0b1a30', b: 0.05, m: 0.1, s: 1, sh: 0 }); // objetivo mayor
    for (const [u, v, r] of [[-0.34, -0.42, 0.1], [0.36, -0.42, 0.075], [-0.4, 0.36, 0.06]]) { a.add(E(x + u, y + v, r * 1.25), { h: 0.86, c: GUN, b: 0.02 }); a.add(E(x + u, y + v, r), { h: 0.56, c: '#1c1226', b: 0.02, m: 0.1, s: 1, sh: 0 }); }
    a.dye(B(x - 0.1, y + 0.5, 0.2, 0.03, 0), '#3f7fd0', 0.8);
    a.bite(0.56, -0.56, 0.25, 0.22, 0.6, { hot: '255,120,50' });
    a.wound(-0.42, 0.3, 0.17, 0.12, 0.8, { bars: 1 });
    a.bite(-0.86, -0.1, 0.13, 0.17, 0, { bars: 0 });
    for (const q of [2.6, 3.8, 5.2, 0.6]) a.crack(0.12, -0.2, q, 3, 0.08, 'rgba(200,226,255,.8)'); // objetivo astillado
    a.shot(-0.14, -0.62, 0.03);
  }, [[0.05, 0.7, 0.45]]),

  // Dron interceptor derribado: un ala arrancada de cuajo, la otra acribillada y el lomo abierto
  art('m_drone', 317, (a) => {
    const { R } = a;
    const mord = [-0.5, 0.5, ...tear(R, -0.5, 0.5, -0.56, 0.24, 0.09, 4), ...tear(R, -0.56, 0.24, -0.76, 0.5, 0.1, 4)]; // mordisco del borde de salida
    const F = [0, -0.92, 0.1, -0.7, 0.24, -0.42, ...tear(R, 0.24, -0.42, 0.38, -0.02, 0.12), ...tear(R, 0.38, -0.02, 0.2, 0.34, 0.12), 0.17, 0.5, ...tear(R, 0.17, 0.5, 0.02, 0.5, 0.08, 4), -0.1, 0.62, -0.24, 0.4, -0.4, 0.5, ...mord, -0.9, 0.5, ...tear(R, -0.9, 0.5, -0.94, 0.3, 0.07, 4), -0.3, -0.36, -0.1, -0.7];
    for (const [y, l] of [[-0.16, 0.24], [-0.04, 0.42], [0.08, 0.3], [0.19, 0.17]]) a.tube([0.26, y, 0.32 + l * 0.6, y + 0.03, 0.32 + l, y + 0.05 + (R() - 0.3) * 0.16], 0.03, { c: GUN, h: 0.35 }); // largueros doblados
    for (let i = 0; i < 4; i++) a.tube((g) => { const y = -0.1 + i * 0.09; g.beginPath(); g.moveTo(0.28, y); g.bezierCurveTo(0.5, y - 0.06, 0.44, y + 0.16, 0.56 + i * 0.03, y + 0.12 + (i % 2) * 0.1); }, 0.018, { c: ['#8f3226', '#b9b6ac', '#2f5f86', '#c08a2b'][i], m: 0, s: 0.5, h: 0.42, cap: 'round' });
    for (const [x, y, q, k] of [[0.84, 0.32, 0.5, 1], [0.72, -0.2, 1.9, 0.5], [0.56, 0.5, 2.6, 0.42]]) a.at(x, y, q, () => { // lo que queda del ala
      const Z = P(-0.18 * k, -0.14 * k, ...tear(R, -0.18 * k, -0.14 * k, -0.12 * k, 0.16 * k, 0.12 * k, 4), 0.14 * k, 0.18 * k, 0.24 * k, 0.04 * k, ...tear(R, 0.24 * k, 0.04 * k, -0.18 * k, -0.14 * k, 0.08 * k, 4));
      a.add(Z, { h: 0.42, c: k > 0.9 ? LIT : SKIN, b: 0.018, m: 0.45, s: 0.4 });
      if (k > 0.9) a.clip(Z, () => { a.cut([-0.1, -0.2, 0.02, 0.2], 0.01, 0.3, 0.5); a.dent(0.06, 0.06, 0.08, 0.2); });
    });
    const S = P(...F);
    a.add(S, { h: 0.44, c: SKIN, b: 0.022, m: 0.45, s: 0.42, sh: 2 });
    a.clip(S, () => {
      a.add(P(0, -0.92, -0.1, -0.7, -0.3, -0.36, -1, 0.36, -0.86, 0.36, -0.26, -0.2, -0.08, -0.6), { h: 0.52, c: LIT, b: 0.012, m: 0.5, s: 0.45, sh: 0 }); // borde de ataque
      for (const q of [[-0.3, -0.3, -0.42, 0.5], [-0.6, -0.04, -0.66, 0.5], [0.28, -0.3, 0.3, 0.5], [-0.8, 0.44, -0.36, 0.38, -0.3, 0.46], [-0.9, 0.36, -0.7, 0.4]]) a.cut(q, 0.01, 0.3, 0.5);
      a.pit(P(-0.52, -0.02, ...tear(R, -0.52, -0.02, -0.34, 0.02, 0.05, 4), ...tear(R, -0.34, 0.02, -0.37, 0.27, 0.05, 4), ...tear(R, -0.37, 0.27, -0.56, 0.2, 0.05, 4), ...tear(R, -0.56, 0.2, -0.52, -0.02, 0.05, 4)), '#0c0e13'); // panel que falta: costillas
      a.clip(P(-0.53, 0, -0.35, 0.03, -0.38, 0.25, -0.55, 0.18), () => { for (const y of [0.06, 0.13, 0.2]) a.tube([-0.6, y, -0.3, y + 0.03], 0.022, { c: GUN, h: 0.36 }); a.tube([-0.47, -0.05, -0.45, 0.3], 0.016, { c: '#8f3226', m: 0, h: 0.4 }); });
      for (const q of [[-0.68, 0.1, 0.034], [-0.76, 0.24, 0.026], [-0.64, 0.25, 0.02], [-0.27, 0.22, 0.032], [-0.26, -0.24, 0.026]]) a.shot(...q);
      for (let i = 0; i < 9; i++) { const [x, y] = [-0.8 + R() * 0.7, R() * 0.45]; a.ink([x, y, x + 0.05 + R() * 0.12, y - 0.06 - R() * 0.1], 'rgba(200,210,222,.35)', 0.006); }
    });
    const body = P(0, -0.86, 0.13, -0.5, 0.2, -0.1, 0.17, 0.42, ...tear(R, 0.17, 0.42, 0.02, 0.4, 0.09, 4), 0, 0.5, -0.17, 0.42, -0.2, -0.1, -0.13, -0.5);
    a.add(body, { h: 0.66, c: SKIN, b: 0.07, m: 0.45, s: 0.45 });
    a.clip(body, () => {
      a.dent(-0.08, 0.3, 0.12, 0.2);
      a.cut([0, -0.22, 0.02, 0.0, -0.03, 0.2, 0, 0.42], 0.01, 0.3, 0.5);
      a.pit(P(0.02, -0.12, ...tear(R, 0.02, -0.12, 0.22, -0.16, 0.05, 4), 0.24, 0.24, ...tear(R, 0.24, 0.24, 0.05, 0.22, 0.06, 4), ...tear(R, 0.05, 0.22, 0.02, -0.12, 0.05, 4)), '#0b0c10'); // lomo abierto
      for (const y of [-0.05, 0.06, 0.16]) a.tube([0.04, y, 0.2, y + 0.02], 0.024, { c: GUN, h: 0.45 });
      a.tube([0.08, -0.14, 0.12, 0.05, 0.09, 0.24], 0.03, { c: '#8a5a34', h: 0.5 });
    });
    a.add(P(0, -0.72, 0.07, -0.48, 0.055, -0.26, -0.055, -0.26, -0.07, -0.48), { h: 0.78, c: '#0b1220', b: 0.02, m: 0.1, s: 1 }); // visor, astillado
    for (const q of [[0.03, -0.4, -0.05, -0.5], [0.03, -0.4, 0.055, -0.5, 0.03, -0.58], [0.03, -0.4, -0.04, -0.33], [0.03, -0.4, 0.05, -0.3]]) a.ink(q, 'rgba(200,222,250,.8)', 0.008);
    a.pit(P(-0.08, -0.14, -0.17, -0.1, -0.16, 0.04, -0.08, 0));
    a.add(B(-0.12, 0.4, 0.09, 0.14, 0.01), { h: 0.5, c: '#1a1c22', b: 0.015 });
    a.text('07', -0.14, 0.2, 0.1, '#c7d2e2', 0.5);
    duct(a, WINGD, 0.012);
  }, [[0.36, 0.06, 0.56], [-0.6, 0.44, 0.36], [0.12, 0.5, 0.32], [-0.45, 0.1, 0.24], [0.8, 0.2, 0.26]], 0.8),

  // Interceptor hipersónico alcanzado: morro reventado, costado abierto, un alerón menos y la cola fuera
  art('m_missile', 37, (a) => {
    const { R } = a;
    a.at(0, 0, 0.62, () => {
      a.add(P(-0.14, 0.18, -0.48, 0.66, -0.48, 0.78, ...tear(R, -0.48, 0.78, -0.3, 0.7, 0.06, 4), ...tear(R, -0.3, 0.7, -0.14, 0.72, 0.06, 4)), { h: 0.36, c: LIT, b: 0.025, m: 0.55, s: 0.4 });
      a.cut([-0.2, 0.36, -0.44, 0.72], 0.01, 0.3);
      a.add(P(0.14, 0.2, 0.25, 0.36, ...tear(R, 0.25, 0.36, 0.22, 0.68, 0.09, 5), 0.14, 0.7), { h: 0.36, c: SKIN, b: 0.02, m: 0.55, s: 0.4 }); // muñón del alerón
      for (const y of [0.42, 0.54]) a.tube([0.18, y, 0.34, y + 0.07], 0.024, { c: GUN, h: 0.34 });
      a.at(0.5, 0.6, 0.6, () => a.add(P(-0.1, -0.16, ...tear(R, -0.1, -0.16, -0.08, 0.14, 0.07, 4), 0.12, 0.16, 0.1, 0.02), { h: 0.36, c: SKIN, b: 0.018, m: 0.55 }));
      // buscador al aire, donde estaba el morro
      a.lathe(0.01, -0.94, -0.62, (t) => 0.035 + t * 0.045, { c: GUN, m: 0.8, s: 0.6, h: 0.6 });
      for (const y of [-0.86, -0.78, -0.7]) a.lathe(0.01, y, y + 0.025, 0.075, { c: '#75694c', s: 0.6, h: 0.64 });
      a.ball(0.01, -0.95, 0.055, { c: '#16243c', m: 0.2, s: 1, h: 0.7 });
      for (const s of [-1, 1]) a.tube((g) => { g.beginPath(); g.moveTo(s * 0.05, -0.66); g.quadraticCurveTo(s * 0.16, -0.82, s * 0.13, -0.98 + s * 0.05); }, 0.016, { c: s < 0 ? '#8f3226' : '#b9b6ac', m: 0, h: 0.5 });
      const tail = tear(R, 0.21, 0.7, -0.21, 0.78, 0.17, 5);
      const nose = tear(R, -0.085, -0.72, 0.09, -0.58, 0.13, 5);
      const S = P(-0.085, -0.72, ...nose, 0.18, -0.1, 0.23, 0.5, 0.21, 0.7, ...tail, -0.23, 0.5, -0.18, -0.1);
      a.add(S, { h: 0.6, c: SKIN, b: 0.03, m: 0.6, s: 0.5 });
      a.clip(S, () => {
        a.add(P(-0.05, -1, -0.08, -0.78, -0.18, -0.1, -0.21, 0.6, -0.03, 0.6), { h: 0.72, c: LIT, b: 0.05, m: 0.6, s: 0.55, sh: 0 }); // cara iluminada
        a.add(P(-0.055, -0.52, 0.055, -0.52, 0.08, 0.3, -0.08, 0.3), { h: 0.84, c: GUN, b: 0.025, m: 0.7, s: 0.55 });
        for (const y of [-0.32, 0.44]) a.cut([-0.24, y + 0.03, 0, y, 0.24, y + 0.03], 0.013, 0.4, 0.5);
        for (const y of [-0.42, -0.18]) for (const s of [-1, 1]) a.rivet(s * 0.045, y, 0.009);
        const G = P(-0.02, -0.2, ...tear(R, -0.02, -0.2, 0.2, -0.16, 0.07, 4), 0.26, 0.28, ...tear(R, 0.26, 0.28, 0.03, 0.34, 0.08, 4), ...tear(R, 0.03, 0.34, -0.02, -0.2, 0.09, 5));
        a.add((g) => { g.save(); g.translate(-0.012, -0.012); G(g); g.restore(); }, { h: 0.95, c: ALLOY, b: 0, m: 0.95, s: 0.7, sh: 0 }); // labio de chapa
        a.pit(G, '#0c0d11');
        a.clip(G, () => { // depósito, cuadernas y cableado
          a.lathe(0.13, -0.12, 0.26, 0.055, { c: '#8a7a56', m: 0.8, s: 0.6, h: 0.5, lo: 0.12 });
          for (const y of [-0.1, 0.06, 0.2]) a.tube([-0.05, y, 0.28, y + 0.02], 0.024, { c: GUN, h: 0.55 });
          a.tube([0.03, -0.2, 0.05, 0.05, 0.04, 0.34], 0.016, { c: '#8f3226', m: 0, h: 0.5 });
          a.tube([0.055, -0.2, 0.075, 0.08, 0.07, 0.34], 0.014, { c: '#2f5f86', m: 0, h: 0.5 });
        });
        for (const q of [[-0.1, -0.02, 0.03], [-0.13, 0.2, 0.024], [-0.06, 0.52, 0.032]]) a.shot(...q);
        for (let i = 0; i < 6; i++) a.dent(-0.15 + R() * 0.2, -0.5 + R() * 1.1, 0.07, 0.16);
        for (let i = 0; i < 9; i++) { const [x, y] = [-0.18 + R() * 0.3, -0.5 + R()]; a.ink([x, y, x + (R() - 0.5) * 0.06, y + 0.08 + R() * 0.14], 'rgba(205,213,224,.4)', 0.006); }
        a.pit(P(-0.13, 0.66, ...tear(R, -0.13, 0.66, 0.14, 0.6, 0.06, 4), 0.12, 0.86, -0.1, 0.9));
      });
      for (let i = 0; i < 4; i++) a.tube([-0.1 + i * 0.06, 0.68, -0.14 + i * 0.08 + (R() - 0.5) * 0.08, 0.88 + R() * 0.12], 0.022, { c: [GUN, '#8f3226', '#b9b6ac', '#3b3d40'][i], m: 0.2, h: 0.42 });
      duct(a, [-0.12, -0.42, -0.135, -0.1], 0.012);
    });
  }, [[-0.42, 0.58, 0.5], [0.42, -0.58, 0.42], [0.14, 0.06, 0.34], [0.34, 0.66, 0.24]], 0.8),

  // Director de haz: cañón refrigerado y espejo de salida
  art('m_laser', 331, (a) => {
    const { R } = a;
    a.at(0, 0, 0.75, () => {
      const back = [-0.4, 0.26, 0.4, 0.26, 0.44, 0.62, ...tear(R, 0.44, 0.62, -0.44, 0.7, 0.2)];
      a.add(P(...back), { h: 0.4, c: SKIN, b: 0.035, m: 0.45, s: 0.4 });
      a.rivets(-0.36, 0.34, 0.36, 0.34, 0.08, 0.011);
      for (let i = 0; i < 4; i++) a.tube([-0.18 + i * 0.12, 0.5, -0.22 + i * 0.15, 0.84 + R() * 0.12], 0.034, { c: ['#b9b6ac', '#2f5f86', '#8f3226', '#3b3d40'][i], m: 0, s: 0.5 });
      for (const s of [-1, 1]) { // condensadores
        a.lathe(s * 0.45, -0.1, 0.5, 0.115, { c: LIT, m: 0.5, s: 0.55, h: 0.8 });
        for (const y of [0.02, 0.36]) a.lathe(s * 0.45, y, y + 0.05, 0.128, { c: DARK, m: 0.5, h: 0.84 });
        a.tube((g) => { g.beginPath(); g.moveTo(s * 0.45, -0.1); g.quadraticCurveTo(s * 0.44, -0.3, s * 0.22, -0.3); }, 0.045, { c: '#8a7a62' });
      }
      a.lathe(0, -0.7, 0.32, 0.25, { c: DARK, m: 0.5, s: 0.45, h: 0.8 });
      for (let i = 0; i < 11; i++) a.lathe(0, -0.56 + i * 0.078, -0.52 + i * 0.078, 0.32, { c: i % 5 === 4 ? '#3c5f94' : GUN, s: 0.6, h: 0.94, sh: 1.4 }); // aletas
      a.lathe(0, -0.84, -0.6, (t) => 0.4 - t * 0.09, { c: LIT, m: 0.55, s: 0.5, h: 0.95 });
      a.add(E(0, -0.84, 0.41, 0.2), { h: 0.86, c: ALLOY, b: 0.022, s: 0.7 });
      a.add(E(0, -0.84, 0.35, 0.165), { h: 0.4, c: '#10131a', b: 0.02, m: 0.2, s: 0.4, sh: 0 });
      a.add(E(0, -0.83, 0.3, 0.135), { h: 0.52, c: '#22406e', b: 0.05, m: 0.4, s: 1, sh: 0 }); // espejo segmentado
      for (let k = 0; k < 3; k++) { const q = (k / 3) * Math.PI + 0.3; a.cut([Math.cos(q) * 0.3, -0.83 + Math.sin(q) * 0.135, -Math.cos(q) * 0.3, -0.83 - Math.sin(q) * 0.135], 0.008, 0.3, 0.5); }
      a.bite(0.36, -0.94, 0.17, 0.15, 0.3, { bars: 0 });
      a.bite(0.54, 0.0, 0.17, 0.16, 0, { hot: '255,120,50' });
      a.wound(-0.2, -0.2, 0.12, 0.13, 0, { bars: 1 });
      a.crack(0.2, -0.86, 3.0, 5, 0.09, 'rgba(210,230,255,.85)');
      a.shot(-0.44, 0.24, 0.03);
    });
  }, [[-0.45, 0.6, 0.42]]),

  // Trozo de ala de caza: piel de metamaterial y un conducto que aún late
  art('m_wing', 337, (a) => {
    const { R } = a;
    for (let i = 0; i < 5; i++) { const [x, y] = [0.62 - i * 0.17, -0.36 + i * 0.26]; a.tube([x - 0.1, y - 0.1, x + 0.2 + R() * 0.06, y + 0.08 + R() * 0.06], 0.036, { c: GUN, h: 0.34 }); } // largueros
    const W = [-1, 0.56, -0.16, -0.46, 0.46, -0.9, 1, -0.86, ...tear(R, 1, -0.86, 0.62, 0.14, 0.17), ...tear(R, 0.62, 0.14, -0.22, 0.72, 0.17)];
    const S = P(...W);
    a.add(P(...W.map((v, i) => v * 0.99 + (i % 2 ? 0.05 : 0.03))), { h: 0.3, c: DARK, b: 0.02, m: 0.4 });
    a.add(S, { h: 0.6, c: SKIN, b: 0.03, m: 0.45, s: 0.5 });
    a.clip(S, () => {
      for (let r = -11; r < 12; r++) for (let c = -9; c < 10; c++) { // piel hexagonal, apenas un relieve
        const [x, y] = [c * 0.125, r * 0.144 + (c % 2 ? 0.072 : 0)];
        if (hash(r + 20, c + 20) > 0.55) a.dye(P(...ring(x, y, 0.08, 6)), hash(r, c + 40) > 0.5 ? '#dfe8f6' : '#04060c', 0.1);
        a.cut((g) => P(...ring(x, y, 0.08, 6))(g), 0.005, 0.09, 0.16);
      }
      a.add(P(-1, 0.56, -0.16, -0.46, 0.46, -0.9, 1, -0.86, 0.98, -0.78, 0.5, -0.8, -0.08, -0.38, -0.84, 0.56), { h: 0.7, c: LIT, b: 0.018, m: 0.55, s: 0.5 }); // borde de ataque
      a.cut([0.2, -0.62, 0.42, 0.4], 0.013);
      a.cut([-0.3, -0.16, 0.0, 0.7], 0.013);
      a.rivets(0.17, -0.6, 0.38, 0.38, 0.06, 0.009);
      a.text('VX-7', -0.42, 0.42, 0.18, '#c7d2e2', 0.6, -0.86);
      a.dye(P(0.6, -0.72, 0.78, -0.75, 0.72, -0.6), '#c9d2de', 0.75);
      a.dye(P(0.56, -0.64, 0.6, -0.72, 0.72, -0.6, 0.62, -0.54), '#3f7fd0', 0.8);
      duct(a, PIPE, 0.02);
    });
    a.wound(-0.12, 0.3, 0.17, 0.11, -0.8, { bars: 2 });
    a.bite(-0.52, 0.02, 0.15, 0.12, -0.8, { bars: 0 });
    for (const q of [[0.42, -0.2, 0.034], [0.24, -0.42, 0.028], [0.62, -0.36, 0.024]]) a.shot(...q);
  }, [[0.5, 0.35, 0.5]]),

  // Coraza reactiva: celdas de cerámica con su emisor de escudo; una falta y otra recibió el golpe
  art('m_armor', 347, (a) => {
    const { R } = a;
    a.add(P(...ring(0, 0, 0.9, 12).map((v) => v * (0.92 + R() * 0.1))), { h: 0.2, c: DARK, b: 0.03, m: 0.5, s: 0.3 }); // respaldo
    for (let i = 0; i < 12; i++) a.rivet(Math.cos((i / 12) * TAU + 0.26) * 0.82, Math.sin((i / 12) * TAU + 0.26) * 0.82, 0.016);
    for (const [i, [x, y]] of HEX.entries()) {
      if (i === 6) { // hueco: soportes y conector
        a.add(P(...ring(x, y, 0.28, 6)), { h: 0.12, c: '#16181e', b: 0.02, sh: 0 });
        for (let k = 0; k < 3; k++) a.bolt(x + Math.cos(k * 2.09) * 0.16, y + Math.sin(k * 2.09) * 0.16, 0.03);
        a.tube([x, y, x - 0.1, y - 0.1, x - 0.24, y - 0.04], 0.03, { c: '#8f3226', m: 0 });
        continue;
      }
      const H = P(...ring(x, y, 0.325, 6));
      a.add(H, { h: 0.62, c: i % 2 ? SKIN : LIT, b: 0.05, m: 0.4, s: 0.45, sh: 1.5 });
      a.add(P(...ring(x, y, 0.22, 6)), { h: 0.72, c: i % 2 ? LIT : SKIN, b: 0.02, m: 0.45, s: 0.5 });
      for (let k = 0; k < 6; k++) a.cut([x + Math.cos((k / 6) * TAU) * 0.22, y + Math.sin((k / 6) * TAU) * 0.22, x + Math.cos((k / 6) * TAU) * 0.32, y + Math.sin((k / 6) * TAU) * 0.32], 0.01, 0.3, 0.5);
      a.add(P(...ring(x, y, 0.085, 6)), { h: 0.5, c: '#0c1a30', b: 0.02, m: 0.2, s: 1, sh: 0 }); // emisor
      if (i !== 3) for (let k = 0; k < 6; k++) { // rendijas de luz
        const [q, w] = [(k / 6) * TAU + 0.12, (k / 6) * TAU + 0.92];
        duct(a, [x + Math.cos(q) * 0.255, y + Math.sin(q) * 0.255, x + Math.cos(w) * 0.255, y + Math.sin(w) * 0.255], 0.009);
      } else { // impacto
        a.pit(P(...tear(R, x - 0.1, y - 0.08, x + 0.13, y - 0.06, 0.06, 3), ...tear(R, x + 0.13, y - 0.06, x + 0.05, y + 0.14, 0.06, 3), ...tear(R, x + 0.05, y + 0.14, x - 0.1, y - 0.08, 0.06, 3)));
        for (let k = 0; k < 9; k++) { const q = R() * TAU; a.clip(H, () => a.cut([x + Math.cos(q) * 0.1, y + Math.sin(q) * 0.1, x + Math.cos(q + 0.2) * 0.2, y + Math.sin(q + 0.2) * 0.2, x + Math.cos(q) * 0.33, y + Math.sin(q) * 0.33], 0.009, 0.5, 0.6)); }
      }
    }
    a.bite(0.1, 0.9, 0.3, 0.18, 0, { bars: 0 });
    a.bite(0.76, -0.56, 0.2, 0.17, 0.8, { bars: 0 });
    a.crack(0.1, 0.12, 1.0, 6, 0.09);
    a.crack(-0.1, -0.7, 2.6, 4, 0.08);
    a.shot(-0.42, 0.14, 0.032);
  }, [[0.55, 0.32, 0.34]]),
]);

const ICE = '#cfe8ff';
const BL = '#3f8fff';
const HOT = '#ff7a2c';
export const MIL_LIFE = {
  m_slug: { box: [-0.26, -0.38, 0.58, 0.31], T: 1.2, draw(g, u) { // la carga se escapa por la aguja partida
    g.rotate(0.75);
    const n = Math.floor(u * 30);
    glow(g, HOT, 0, -0.27, 0.15, 0.4 + 0.35 * hash(n, 4));
    glow(g, BL, 0.05, 0.18, 0.16, hash(n >> 1, 2) > 0.45 ? 0.35 + 0.5 * hash(n, 1) : 0.1);
    if (hash(n >> 1, 7) > 0.4) {
      g.beginPath();
      g.moveTo(0, -0.2);
      for (let k = 1; k < 5; k++) g.lineTo((hash(n, k) - 0.5) * 0.14, -0.2 - k * 0.055);
      wire(g, ICE, 0.012);
    }
    for (let i = 0; i < 5; i++) { // esquirlas al rojo
      const p = fr(u + i / 5);
      disc(g, '#ffc48a', 0.06 + p * (0.2 + hash(i) * 0.2), -0.28 + (hash(i, 3) - 0.6) * 0.4 * p, 0.011, 1 - p);
    }
  } },
  m_jammer: { box: [-1.16, -0.68, 0.89, 0.53], T: 2, draw(g, u) { // el haz recorre el panel, elemento a elemento
    g.rotate(0.12);
    for (const [x, y] of NODES) {
      if (Math.hypot(x - 0.14, y + 0.26) < 0.22) continue; // ahí está el agujero
      const k = Math.max(0, sin(u, 2, -(x + 0.4) * 0.9 - y * 0.5)) ** 6;
      if (k > 0.05) glow(g, '#5aa8ff', x, y, 0.062, k);
    }
    glow(g, ICE, -0.99, 0.2, 0.13, 0.25 + 0.6 * Math.max(0, sin(u, 3, -0.25)));
    glow(g, HOT, 0.76, 0.14, 0.15, 0.25 + 0.5 * hash(Math.floor(u * 24), 3));
  } },
  m_pod: { box: [-0.41, -0.58, 0.31, 0.86], T: 3, draw(g, u) { // enfoca, se detiene y vuelve
    const [x, y, r] = EYE;
    const q = Math.max(-1, Math.min(1, sin(u) * 1.7));
    clipTo(g, (c) => circle(c, x, y, r - 0.02), () => {
      glow(g, '#1f6fe0', x + q * 0.07, y, 0.3, 0.75);
      for (const [k, w] of [[0.23, 0.01], [0.16, 0.014], [0.1, 0.01]]) { circle(g, x + q * 0.05, y, k + 0.012 * sin(u, 2)); wire(g, '#7fb8f5', w, 0.7); }
      glow(g, ICE, x + q * 0.09, y, 0.12, 0.95);
      g.beginPath(); // reflejo del cristal
      g.arc(x, y, r - 0.06, -2.7, -1.5);
      wire(g, '#dcecff', 0.022, 0.55);
    });
    glow(g, '#ff4a4a', x - 0.34, y - 0.42, 0.09, 0.3 + 0.6 * Math.max(0, sin(u, 3)));
    if (hash(Math.floor(u * 30), 2) > 0.6) glow(g, HOT, 0.1, 0.72, 0.13, 0.7);
  } },
  m_drone: { box: [-0.92, -0.71, 0.8, 0.61], T: 2, draw(g, u) {
    clipTo(g, (c) => { c.beginPath(); c.moveTo(0, -0.7); c.lineTo(0.06, -0.48); c.lineTo(0.045, -0.28); c.lineTo(-0.045, -0.28); c.lineTo(-0.06, -0.48); c.closePath(); }, () => {
      glow(g, BL, 0, -0.48 + sin(u) * 0.16, 0.13, 0.95); // visor que barre
      glow(g, ICE, 0, -0.48 + sin(u) * 0.16, 0.05, 1);
    });
    const n = Math.floor(u * 30);
    const p = fr(u * 2);
    if (hash(n >> 2, 11) > 0.35) glow(g, ICE, ...along(WINGD, p), 0.08, edgeK(p)); // el conducto falla
    vent(g, u, 0.36, 0.02, 0.2, { c: '#5e5e68', n: 4, len: 0.5, r: 0.14, k: 0.36, spread: 0.4 });
    glow(g, HOT, 0.36, 0.0, 0.2, 0.4 + 0.4 * hash(n, 4)); // raíz del ala arrancada
    glow(g, HOT, 0.13, 0.05, 0.12, 0.25 + 0.35 * hash(n, 8));
    if (hash(n >> 1, 7) > 0.55) {
      g.beginPath();
      g.moveTo(0.44, 0.02);
      g.lineTo(0.52, -0.02 + hash(n, 5) * 0.14);
      g.lineTo(0.6, 0.08 + hash(n, 6) * 0.1);
      g.lineTo(0.7, 0.2);
      wire(g, '#cfe4ff', 0.012);
    }
    glow(g, BL, -0.075, 0.54, 0.08, hash(n >> 1, 12) > 0.4 ? 0.6 : 0.12); // el motor que queda, tosiendo
  } },
  m_missile: { box: [-0.77, -0.85, 0.65, 0.95], T: 1.2, draw(g, u) {
    g.rotate(0.62);
    vent(g, u, 0, 0.76, Math.PI / 2, { c: '#75757f', n: 4, len: 0.4, r: 0.13, k: 0.4, spread: 0.3 });
    const n = Math.floor(u * 30);
    glow(g, '#e0561a', 0, 0.78, 0.2, 0.55 + 0.35 * hash(n, 1));
    glow(g, '#ffc98a', (hash(n, 2) - 0.5) * 0.08, 0.77, 0.08, 0.6 + 0.4 * hash(n, 6));
    for (let i = 0; i < 6; i++) { // chispas de la cola
      const p = fr(u * 2 + i / 6);
      disc(g, '#ffce94', (hash(i, 9) - 0.5) * 0.6 * p, 0.78 + p * 0.3, 0.013, 1 - p);
    }
    glow(g, HOT, 0.13, 0.08, 0.17, 0.3 + 0.4 * hash(n, 3)); // arde el costado
    vent(g, u, 0.17, 0.02, -0.5, { c: '#6a6a74', n: 4, len: 0.45, r: 0.12, k: 0.34, spread: 0.4 });
    if (hash(n >> 1, 5) > 0.5) { // cortocircuito en el buscador
      glow(g, '#6cb4ff', 0, -0.88, 0.13, 0.8);
      g.beginPath();
      g.moveTo(-0.09, -0.74);
      for (let k = 1; k < 4; k++) g.lineTo(-0.09 + k * 0.045, -0.78 - hash(n, k) * 0.14);
      wire(g, ICE, 0.011);
    }
  } },
  m_laser: { box: [-0.41, -0.94, 0.91, 0.43], T: 1.5, draw(g, u) { // la carga sube por las aletas hasta el espejo
    g.rotate(0.75);
    for (let i = 0; i < 11; i++) {
      const k = Math.max(0, sin(u, 1, (i - 10) * 0.05)) ** 4;
      if (k < 0.04) continue;
      g.globalAlpha = k;
      g.fillStyle = '#9fd0ff';
      g.fillRect(-0.2, -0.517 + i * 0.078, 0.4, 0.028);
      g.globalAlpha = 1;
      glow(g, BL, 0, -0.5 + i * 0.078, 0.24, k * 0.45);
    }
    const c = Math.max(0, sin(u, 1, -0.6)) ** 2;
    g.save();
    g.translate(0, -0.83);
    g.scale(1, 0.46);
    glow(g, '#4f9dff', 0, 0, 0.3 + c * 0.14, 0.35 + 0.6 * c);
    glow(g, '#eaf5ff', 0, 0, 0.14, 0.3 + 0.7 * c);
    g.restore();
  } },
  m_wing: { box: [-0.71, -0.61, 0.74, 0.53], T: 1.6, draw(g, u) {
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) {
      const p = fr(u + k / 2) - i * 0.03;
      if (p <= 0) continue;
      glow(g, i ? BL : ICE, ...along(PIPE, p), 0.1 - i * 0.01, (1 - i / 6) * Math.min(1, (1 - p) * 7));
    }
    if (hash(Math.floor(u * 30), 3) > 0.7) glow(g, '#9fd0ff', 0.6, -0.5, 0.12, 0.8);
  } },
  m_armor: { box: [-0.79, -0.85, 0.82, 0.86], T: 2.6, draw(g, u) { // el escudo recorre las celdas
    for (const [i, [x, y]] of HEX.slice(0, 6).entries()) {
      if (i === 3) continue;
      const k = Math.max(0, sin(u, 1, -i / 6)) ** 2;
      glow(g, '#2f86ff', x, y, 0.26, 0.12 + 0.4 * k);
      glow(g, ICE, x, y, 0.09, 0.25 + 0.7 * k);
      g.beginPath();
      for (let q = 0; q < 6; q++) g.lineTo(x + Math.cos((q / 6) * TAU) * 0.255, y + Math.sin((q / 6) * TAU) * 0.255);
      g.closePath();
      wire(g, '#a8d2ff', 0.012, k * 0.9);
    }
    if (hash(Math.floor(u * 24), 4) > 0.5) glow(g, HOT, 0.54, 0.32, 0.13, 0.6);
  } },
};
function edgeK(p) {
  return Math.min(1, p * 6, (1 - p) * 6);
}
