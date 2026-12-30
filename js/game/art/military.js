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

const art = (id, seed, paint, burn) => [id, relief(id, seed, paint, { rim: [84, 146, 255], edge: 1.25, burn })];

const along = (p, t) => { // punto a lo largo de un trazo
  const n = p.length / 2 - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const k = t * n - i;
  return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k];
};
// Conducto de energía hundido en la coraza
function duct(a, q, w = 0.022) {
  a.cut(q, w * 2.2, 0.55, 0.85);
  const p = (g) => {
    g.beginPath();
    for (let i = 0; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]);
  };
  a.raw((H, C, L) => {
    L.globalCompositeOperation = 'lighter';
    for (const [c, k, u] of [['60,130,255', 0.25, 3], ['90,165,255', 0.8, 1], ['225,242,255', 0.8, 0.4]]) {
      p(L);
      L.strokeStyle = `rgba(${c},${k})`;
      L.lineWidth = w * u;
      L.stroke();
    }
  });
}

// Panel del inhibidor: hexágonos en tresbolillo
const NODES = [];
for (let r = -8; r < 6; r++) for (let c = -5; c < 6; c++) {
  const [x, y] = [c * 0.086 + (r % 2 ? 0.043 : 0), r * 0.078 + 0.02];
  if (Math.abs(x) < 0.38 - Math.max(0, -y - 0.05) * 0.42 && y < 0.5 && y > -0.62) NODES.push([x, y, r + c]);
}
const EYE = [0.02, -0.08, 0.3];
const WINGD = [-0.24, 0.02, -0.86, 0.37]; // conducto del dron
const PIPE = [-0.62, 0.42, -0.24, 0.06, 0.04, 0.0, 0.4, -0.4, 0.62, -0.52]; // y el del ala
const HEX = [[0, 0], [0, -0.6], [0.52, -0.3], [0.52, 0.3], [0, 0.6], [-0.52, 0.3], [-0.52, -0.3]];

export const MILITARY = Object.fromEntries([
  // Dardo de riel: aguja de tungsteno con sus dos zapatas abriéndose
  art('m_slug', 307, (a) => {
    a.at(0, 0, 0.75, () => {
      for (const s of [-1, 1]) a.at(s * 0.14, 0.3, s * 0.2, () => {
        const Z = P(0, -0.86, s * 0.11, -0.62, s * 0.19, 0.1, s * 0.2, 0.44, s * 0.03, 0.52, 0, 0.3);
        a.add(Z, { h: 0.6, c: s < 0 ? LIT : SKIN, b: 0.025, m: 0.6, s: 0.55 });
        a.clip(Z, () => {
          for (let y = -0.5; y < 0.5; y += 0.085) a.cut([-0.3, y, 0.3, y + s * 0.02], 0.012, 0.35, 0.45);
          a.dye(B(-0.3, 0.16, 0.6, 0.05, 0), '#3f7fd0', 0.7);
        });
        a.rivet(s * 0.1, 0.32, 0.014);
      });
      a.lathe(0, -1.08, 0.94, (t) => (t < 0.28 ? 0.012 + (t / 0.28) * 0.078 : 0.09), { c: ALLOY, m: 0.95, s: 0.85, h: 0.96, lo: 0.3 });
      a.tint(0, -1.08, 0, -0.5, [[0, 'rgba(80,60,140,.0)'], [0.01, 'rgba(120,80,60,.6)'], [0.5, 'rgba(70,70,140,.45)'], [1, 'rgba(0,0,0,0)']]);
      for (const y of [-0.42, -0.2, 0.02, 0.24, 0.46]) { a.lathe(0, y, y + 0.05, 0.1, { c: DARK, m: 0.5, s: 0.4, h: 0.96, lo: 0.3 }); a.lamp(B(-0.05, y + 0.02, 0.1, 0.01, 0), BLUE, 0.8); }
      for (const s of [-1, 1]) a.add(P(s * 0.08, 0.6, s * 0.24, 0.9, s * 0.24, 1.02, s * 0.08, 0.92), { h: 0.6, c: SKIN, b: 0.015, m: 0.6 }); // aletas
    });
  }, [[-0.6, 0.62, 0.4]]),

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
  }, [[0.05, 0.7, 0.45]]),

  // Dron interceptor: ala volante furtiva con una punta arrancada
  art('m_drone', 317, (a) => {
    const { R } = a;
    const wingR = [0.3, -0.36, 0.52, -0.12, ...tear(R, 0.52, -0.12, 0.44, 0.28, 0.13)];
    const F = [0, -0.92, 0.1, -0.7, ...wingR, 0.24, 0.4, 0.1, 0.62, 0, 0.5, -0.1, 0.62, -0.24, 0.4, -0.4, 0.5, -0.94, 0.5, -1, 0.36, -0.3, -0.36, -0.1, -0.7];
    for (const y of [-0.02, 0.1, 0.2]) a.tube([0.36, y, 0.66 + R() * 0.12, y + 0.06], 0.028, { c: GUN, h: 0.35 }); // largueros a la vista
    a.add(P(0.74, 0.06, ...tear(R, 0.74, 0.06, 0.72, 0.42, 0.08, 4), 0.95, 0.5, 1, 0.36), { h: 0.4, c: SKIN, b: 0.018, m: 0.45, s: 0.4 }); // punta suelta
    const S = P(...F);
    a.add(S, { h: 0.44, c: SKIN, b: 0.022, m: 0.45, s: 0.42, sh: 2 });
    a.clip(S, () => {
      a.add(P(0, -0.92, -0.1, -0.7, -0.3, -0.36, -1, 0.36, -0.86, 0.36, -0.26, -0.2, -0.08, -0.6), { h: 0.52, c: LIT, b: 0.012, m: 0.5, s: 0.45, sh: 0 }); // borde de ataque
      a.add(P(0, -0.92, 0.1, -0.7, 0.3, -0.36, 0.6, -0.04, 0.5, 0, 0.24, -0.22, 0.07, -0.6), { h: 0.52, c: SKIN, b: 0.012, m: 0.5, s: 0.45, sh: 0 });
      for (const q of [[-0.3, -0.3, -0.42, 0.5], [-0.6, -0.04, -0.66, 0.5], [0.28, -0.3, 0.3, 0.5], [-0.8, 0.44, -0.36, 0.38, -0.3, 0.46], [-0.9, 0.36, -0.7, 0.4]]) a.cut(q, 0.01, 0.3, 0.5);
      a.dye(P(-0.72, 0.18, -0.62, 0.1, -0.6, 0.2), '#c9d2de', 0.6);
    });
    const body = P(0, -0.86, 0.13, -0.5, 0.2, -0.1, 0.17, 0.42, 0, 0.5, -0.17, 0.42, -0.2, -0.1, -0.13, -0.5);
    a.add(body, { h: 0.66, c: SKIN, b: 0.07, m: 0.45, s: 0.45 });
    a.add(P(0, -0.72, 0.07, -0.48, 0.055, -0.26, -0.055, -0.26, -0.07, -0.48), { h: 0.78, c: '#0b1220', b: 0.02, m: 0.1, s: 1 }); // visor
    for (const s of [-1, 1]) { a.pit(P(s * 0.08, -0.14, s * 0.17, -0.1, s * 0.16, 0.04, s * 0.08, 0)); a.add(B(s * 0.075 - 0.045, 0.4, 0.09, 0.14, 0.01), { h: 0.5, c: '#1a1c22', b: 0.015 }); }
    a.cut([0, -0.22, 0, 0.42], 0.01, 0.3, 0.5);
    a.text('07', 0.035, 0.24, 0.1, '#c7d2e2', 0.6);
    duct(a, WINGD, 0.014);
  }, [[0.52, 0.08, 0.42]]),

  // Interceptor hipersónico: cuerpo en cuña y la cola reventada
  art('m_missile', 37, (a) => {
    const { R } = a;
    a.at(0, 0, 0.62, () => {
      for (const s of [-1, 1]) {
        a.add(P(s * 0.14, 0.18, s * 0.48, 0.66, s * 0.48, 0.86, s * 0.14, 0.72), { h: 0.36, c: s < 0 ? LIT : SKIN, b: 0.025, m: 0.55, s: 0.4 });
        a.cut([s * 0.2, 0.36, s * 0.46, 0.76], 0.01, 0.3);
      }
      const tail = tear(R, 0.21, 0.76, -0.21, 0.76, 0.12, 5);
      a.add(P(0, -1.12, 0.08, -0.78, 0.18, -0.1, 0.23, 0.5, 0.21, 0.76, ...tail, -0.23, 0.5, -0.18, -0.1, -0.08, -0.78), { h: 0.6, c: SKIN, b: 0.03, m: 0.6, s: 0.5 });
      a.add(P(0, -1.12, -0.08, -0.78, -0.18, -0.1, -0.21, 0.6, -0.03, 0.6), { h: 0.72, c: LIT, b: 0.05, m: 0.6, s: 0.55 }); // cara iluminada
      a.add(P(0, -1.12, -0.05, -0.8, 0, -0.7, 0.05, -0.8), { h: 0.8, c: '#10141b', b: 0.02, m: 0.2, s: 1 });
      a.add(P(-0.055, -0.52, 0.055, -0.52, 0.08, 0.3, -0.08, 0.3), { h: 0.84, c: GUN, b: 0.025, m: 0.7, s: 0.6 });
      for (const y of [-0.32, -0.02, 0.44]) a.cut([-0.24, y + 0.03, 0, y, 0.24, y + 0.03], 0.013, 0.4, 0.5);
      for (const y of [-0.42, -0.18, 0.1, 0.24]) for (const s of [-1, 1]) a.rivet(s * 0.045, y, 0.009);
      a.dye(P(-0.16, 0.2, -0.09, 0.2, -0.09, 0.32, -0.17, 0.32), '#c8ccd2', 0.7);
      a.pit(P(-0.13, 0.7, 0.13, 0.68, 0.1, 0.84, -0.09, 0.86));
      for (const s of [-1, 1]) duct(a, [s * 0.115, -0.3, s * 0.145, 0.4], 0.013);
    });
  }, [[-0.45, 0.62, 0.42]]),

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
  }, [[0.55, 0.32, 0.34]]),
]);

const ICE = '#cfe8ff';
const BL = '#3f8fff';
const HOT = '#ff7a2c';
export const MIL_LIFE = {
  m_slug: { box: [-0.47, -0.47, 0.46, 0.5], T: 0.9, draw(g, u) { // restos de carga entre las zapatas
    g.rotate(0.75);
    for (let i = 0; i < 3; i++) {
      const p = fr(u + i / 3);
      glow(g, BL, 0, 0.56 - p * 1.1, 0.16, 0.8 * Math.min(1, p * 5, (1 - p) * 5));
      glow(g, ICE, 0, 0.56 - p * 1.1, 0.06, Math.min(1, p * 5, (1 - p) * 5));
    }
    for (const s of [-1, 1]) if (hash(Math.floor(u * 30), s + 3) > 0.55) {
      g.beginPath();
      g.moveTo(s * 0.09, 0.1);
      g.lineTo(s * 0.14, 0.04 + hash(Math.floor(u * 30), 5) * 0.14);
      g.lineTo(s * 0.2, 0.12);
      wire(g, ICE, 0.012);
    }
  } },
  m_jammer: { box: [-1.16, -0.68, 1.1, 0.53], T: 2, draw(g, u) { // el haz recorre el panel, elemento a elemento
    g.rotate(0.12);
    for (const [x, y] of NODES) {
      const k = Math.max(0, sin(u, 2, -(x + 0.4) * 0.9 - y * 0.5)) ** 6;
      if (k > 0.05) glow(g, '#5aa8ff', x, y, 0.062, k);
    }
    for (const s of [-1, 1]) glow(g, ICE, s * 0.99, 0.2, 0.13, 0.25 + 0.6 * Math.max(0, sin(u, 3, s / 4)));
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
  m_drone: { box: [-0.92, -0.71, 0.76, 0.61], T: 2, draw(g, u) {
    clipTo(g, (c) => { c.beginPath(); c.moveTo(0, -0.7); c.lineTo(0.06, -0.48); c.lineTo(0.045, -0.28); c.lineTo(-0.045, -0.28); c.lineTo(-0.06, -0.48); c.closePath(); }, () => {
      glow(g, BL, 0, -0.48 + sin(u) * 0.16, 0.13, 0.95); // visor que barre
      glow(g, ICE, 0, -0.48 + sin(u) * 0.16, 0.05, 1);
    });
    const p = fr(u * 2);
    glow(g, ICE, ...along(WINGD, p), 0.08, edgeK(p));
    const n = Math.floor(u * 30);
    glow(g, HOT, 0.48, 0.08, 0.16, 0.3 + 0.4 * hash(n, 4)); // raíz del ala arrancada
    if (hash(n >> 1, 7) > 0.55) {
      g.beginPath();
      g.moveTo(0.5, 0.06);
      g.lineTo(0.58, 0.02 + hash(n, 5) * 0.14);
      g.lineTo(0.66, 0.1 + hash(n, 6) * 0.1);
      g.lineTo(0.74, 0.16);
      wire(g, '#cfe4ff', 0.012);
    }
    for (const x of [-0.075, 0.075]) glow(g, BL, x, 0.54, 0.08, 0.4 + 0.25 * sin(u, 4, x));
  } },
  m_missile: { box: [-0.77, -0.79, 0.61, 0.95], T: 1.2, draw(g, u) {
    g.rotate(0.62);
    vent(g, u, 0, 0.76, Math.PI / 2, { c: '#75757f', n: 4, len: 0.4, r: 0.13, k: 0.4, spread: 0.3 });
    const n = Math.floor(u * 30);
    glow(g, '#e0561a', 0, 0.78, 0.2, 0.55 + 0.35 * hash(n, 1));
    glow(g, '#ffc98a', (hash(n, 2) - 0.5) * 0.08, 0.77, 0.08, 0.6 + 0.4 * hash(n, 6));
    for (let i = 0; i < 6; i++) { // chispas de la cola
      const p = fr(u * 2 + i / 6);
      disc(g, '#ffce94', (hash(i, 9) - 0.5) * 0.6 * p, 0.78 + p * 0.3, 0.013, 1 - p);
    }
    glow(g, '#6cb4ff', 0, -0.86, 0.1, 0.35 + 0.45 * Math.max(0, sin(u, 2)));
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
