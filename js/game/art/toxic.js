// BASURA TÓXICA · residuos industriales de 2189
//
// Contenciones que fallaron, descritas como equipo real (art/relief.js): coraza cerámica gastada,
// herrajes de grafito y pintura de aviso; lo que contienen sigue VIVO en su tira (TOX_LIFE,
// art/live.js). Se leen de un golpe por su producto encendido y su resplandor.
//   biobag    biorreactor: tejido vivo en una jaula de costillas, suelta esporas
//   canister  bombona de gas a presión con la válvula arrancada: el chorro la empuja
//   drum      tanque de ácido con visor: el líquido se mece y sale por la chapa comida
//   nano      celda de nanoplaga: el enjambre sale por la brecha y vuelve a entrar
//   coolant   esfera criogénica en su cuna: niebla helada y hielo que crece
//   sludge    lodo reactivo: se traga la chatarra y revienta en burbujas
//   rtg       generador de isótopos: el calor corre por las aletas del radiador
//   rod       haz de combustible gastado, con luz Cherenkov entre las varillas
import { TAU, circle, halo } from './kit.js';
import { sin, cos, fr, hash, glow, disc, wire, clipTo, vent, drip } from './lifekit.js';
import { relief, P, E, B, ring, tear } from './relief.js';

const CASE = '#b3b6ac'; // cerámica de contención
const GRAPH = '#4a5052';
const DARK = '#26292a';
const STEEL = '#8b9293';

const art = (id, seed, rim, aura, paint, burn, k = 0.24) => {
  const f = relief(id, seed, paint, { rim, burn, edge: 0.7, px: 1.15 });
  const draw = (g) => {
    halo(g, aura, k, 1.5);
    f(g);
  };
  draw.warm = f.warm;
  return [id, draw];
};
const GREEN = [160, 226, 60];

// Símbolos de peligro
const trefoil = (x, y, r) => (g) => {
  g.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = -TAU / 4 + (i * TAU) / 3;
    g.moveTo(x + Math.cos(a - 0.52) * r * 0.3, y + Math.sin(a - 0.52) * r * 0.3);
    g.arc(x, y, r, a - 0.52, a + 0.52);
    g.arc(x, y, r * 0.3, a + 0.52, a - 0.52, true);
  }
  g.moveTo(x + r * 0.17, y);
  g.arc(x, y, r * 0.17, 0, TAU);
};
const biohazard = (a, x, y, r, c) => {
  for (let i = 0; i < 3; i++) {
    const q = -TAU / 4 + (i * TAU) / 3;
    a.ink((g) => {
      g.beginPath();
      g.arc(x + Math.cos(q) * r * 0.55, y + Math.sin(q) * r * 0.55, r * 0.42, q + 0.65, q - 0.65 + TAU);
    }, c, r * 0.2);
  }
  a.ink(E(x, y, r * 0.34), c, r * 0.12);
};

// ─── Lo que comparten la carcasa y su vida ───
const SAC = (g) => {
  g.beginPath();
  g.moveTo(-0.2, -0.6);
  g.bezierCurveTo(-0.78, -0.5, -0.8, 0.46, -0.36, 0.74);
  g.bezierCurveTo(0.02, 0.95, 0.66, 0.78, 0.7, 0.16);
  g.bezierCurveTo(0.72, -0.38, 0.46, -0.54, 0.2, -0.6);
  g.closePath();
};
const GAUGE = [-0.42, -0.1, 0.62, 0.2]; // mirilla de la bombona
const VISOR = [-0.17, -0.46, 0.34, 0.86]; // visor del tanque
const WELL = [0.04, -0.02, 0.4];
const RODS = [[-0.36, -0.9, 0.86, 0.02], [-0.18, -0.98, 0.7, -0.01], [0, -0.92, 0.98, 0.01], [0.18, -0.96, 0.82, -0.02], [0.36, -0.86, 0.66, 0.07]];
const ACID = '#a4d626';

export const TOXIC = Object.fromEntries([
  art('t_biobag', 503, GREEN, '#9fd12a', (a) => {
    const { R } = a;
    a.at(0, 0, -0.25, () => {
      a.add(SAC, { h: 0.5, c: '#8a9a4a', b: 0.16, m: 0, s: 0.95 }); // tejido húmedo
      a.crumple(SAC, 60, 0.14);
      a.clip(SAC, () => {
        for (let i = 0; i < 26; i++) { const [x, y, r] = [-0.7 + R() * 1.4, -0.5 + R() * 1.3, 0.04 + R() * 0.09]; a.ball(x, y, r, { c: ['#a9b85e', '#76853a', '#94a24e'][i % 3], m: 0, s: 0.95, h: 0.62 + R() * 0.16, lo: 0.46, sh: 0.6 }); }
        for (let i = 0; i < 11; i++) { // vasos
          const q = [-0.1 + R() * 0.3, -0.6];
          let t = 1.57 + (i - 5) * 0.26;
          for (let k = 0; k < 8; k++) { t += (R() - 0.5) * 0.8; q.push(q[q.length - 2] + Math.cos(t) * 0.17, q[q.length - 1] + Math.sin(t) * 0.17); }
          a.tube(q, 0.022 + R() * 0.014, { c: i % 3 ? '#5c4a2a' : '#6f2f2a', m: 0, s: 0.8, h: 0.7, lo: 0.55 });
        }
      });
      for (const [x, b] of [[-0.88, 0.05], [-0.44, 0.02], [0.02, 0], [0.46, 0.04], [0.84, 0.1]]) { // costillas
        a.tube((g) => {
          g.beginPath();
          g.moveTo(x * 0.24, -0.66);
          g.bezierCurveTo(x * 1.15, -0.56, x * 1.12, 0.5 + b, x * 0.36, 0.86);
        }, Math.abs(x) > 0.7 ? 0.1 : 0.07, { c: Math.abs(x) > 0.7 ? CASE : STEEL, m: 0.6, s: 0.5, h: 0.92, sh: 1.6 });
      }
      a.tube((g) => { g.beginPath(); g.ellipse(0, 0.2, 0.86, 0.13, 0, 0.1, Math.PI - 0.1); }, 0.06, { c: STEEL, h: 0.95, sh: 1.5 });
      a.lathe(0, -0.96, -0.6, (t) => 0.26 + 0.06 * Math.sin(t * Math.PI), { c: CASE, m: 0.35, s: 0.45, h: 0.94 }); // collar
      a.warn(B(-0.34, -0.8, 0.68, 0.09, 0), -0.34, -0.8, 0.68, 0.09, 0.05);
      for (const x of [-0.18, 0, 0.18]) a.rivet(x, -0.67, 0.017);
      a.lathe(0.02, 0.8, 0.96, 0.17, { c: GRAPH, s: 0.5 });
      a.add(B(-0.2, 0.13, 0.42, 0.3, 0.03), { h: 0.98, c: '#b8862a', b: 0.015, m: 0.3, s: 0.35, sh: 2 }); // placa
      biohazard(a, 0.01, 0.285, 0.12, '#17170f');
      a.pit(P(0.56, 0.36, ...tear(R, 0.56, 0.36, 0.74, 0.5, 0.06, 3), ...tear(R, 0.74, 0.5, 0.56, 0.6, 0.06, 3), ...tear(R, 0.56, 0.6, 0.56, 0.36, 0.05, 3)), '#1a2408');
      a.bite(-0.62, 0.02, 0.14, 0.1, 0, { bars: 0, c: '#5c6430' });
      a.bite(0.3, -0.92, 0.13, 0.13, 0, { bars: 0 });
      a.crack(-0.1, 0.18, 0.7, 3, 0.05);
    });
  }, [[-0.5, 0.7, 0.4]]),

  art('t_canister', 509, GREEN, '#cfe87a', (a) => {
    const { R } = a;
    a.at(0, 0, 0.35 - Math.PI / 2, () => { // de pie: la válvula, hacia +y
      const f = (t) => 0.36 * Math.sqrt(Math.max(0, 1 - Math.max(0, 0.16 - t) ** 2 * 36)) * (t > 0.86 ? 1 - (t - 0.86) * 3.4 : 1);
      const body = a.lathe(0, -0.94, 0.78, f, { c: CASE, m: 0.4, s: 0.55, h: 0.92, lo: 0.1 });
      a.clip(body, () => {
        a.dye(B(-0.5, -0.94, 1, 0.3, 0), '#6d7f2c', 0.9); // color del producto
        a.warn(body, -0.5, -0.62, 1, 0.11, 0.06);
        for (const y of [-0.64, -0.5, 0.6]) a.cut([-0.5, y, 0.5, y], 0.014);
        for (let i = 0; i < 9; i++) a.dent(-0.3 + R() * 0.6, -0.8 + R() * 1.4, 0.07 + R() * 0.08, 0.05);
        a.at(-0.27, -0.42, Math.PI / 2, () => { a.text('CL-7 GAS', 0.06, 0, 0.13, '#22261c', 0.75); a.text('220 BAR', 0.62, -0.02, 0.075, '#22261c', 0.7); });
      });
      for (const y of [-0.42, 0.62]) a.lathe(0, y, y + 0.055, 0.385, { c: GRAPH, s: 0.5, h: 0.95 }); // cinchas
      a.add(B(-GAUGE[1] - GAUGE[3] - 0.035, GAUGE[0] + 0.05, GAUGE[3] + 0.07, GAUGE[2] + 0.04, 0.05), { h: 0.98, c: STEEL, b: 0.02, s: 0.6 }); // mirilla
      a.pit(B(-GAUGE[1] - GAUGE[3], GAUGE[0] + 0.08, GAUGE[3], GAUGE[2] - 0.02, 0.05), '#10170a');
      a.lathe(0, 0.74, 0.9, 0.16, { c: '#8a7a52', s: 0.65, h: 0.86 });
      for (const y of [0.79, 0.84]) a.cut([-0.2, y, 0.2, y], 0.015);
      a.add(P(-0.12, 0.88, 0.12, 0.88, ...tear(R, 0.12, 0.88, -0.12, 0.96, 0.08, 4)), { h: 0.6, c: '#8a7a52', b: 0.015 });
      a.pit(E(0, 0.92, 0.055, 0.03));
      a.tube([0.17, 0.82, 0.36, 0.9, 0.42, 1.02], 0.05, { c: GRAPH });
      a.wound(0.22, 0.46, 0.13, 0.17, 0, { bars: 0, hot: '150,210,40' });
      a.bite(0.3, -0.8, 0.15, 0.2, 0.4, { bars: 0, c: '#4a5052' });
      a.crack(0.18, 0.28, -1.9, 7, 0.09);
      a.dent(-0.2, -0.76, 0.18, 0.3);
    });
  }, [[0.85, 0.3, 0.45], [-0.7, 0.3, 0.3]]),

  art('t_drum', 521, GREEN, '#a9e01e', (a) => {
    const { R } = a;
    a.at(0, 0, -0.3, () => {
      for (const x of [-0.5, 0.5]) a.add(B(x - 0.07, 0.74, 0.14, 0.24, 0.02), { h: 0.4, c: GRAPH, b: 0.02 });
      const body = a.lathe(0, -0.86, 0.86, (t) => 0.62 * Math.sqrt(1 - Math.max(0, Math.abs(t * 2 - 1) - 0.72) ** 2 * 5), { c: CASE, m: 0.4, s: 0.5, h: 0.92, lo: 0.08 });
      a.clip(body, () => {
        for (const y of [-0.62, -0.3, 0.26, 0.58]) { a.lathe(0, y, y + 0.06, 0.63, { c: CASE, m: 0.4, s: 0.5, h: 0.98, lo: 0.1, sh: 0.8 }); }
        a.warn(body, -0.7, -0.5, 1.4, 0.13, 0.08);
        for (let i = 0; i < 24; i++) { const [x, y] = [-0.6 + R() * 1.2, -0.2 + R()]; a.dye(E(x, y, 0.02 + R() * 0.03, 0.08 + R() * 0.2), '#5a4320', 0.16 + R() * 0.16); } // chorretes de óxido
        a.text('H2SO4', 0.24, -0.02, 0.12, '#22261c', 0.7);
        a.text('98%', 0.26, 0.1, 0.1, '#22261c', 0.7);
      });
      a.lathe(0, -1, -0.84, 0.2, { c: GRAPH, s: 0.5 }); // boca de carga
      a.add(B(-0.3, -1.03, 0.6, 0.06, 0.02), { h: 0.9, c: STEEL, b: 0.015 });
      a.tube((g) => { g.beginPath(); g.moveTo(-0.44, -0.78); g.bezierCurveTo(-0.76, -0.9, -0.78, -0.3, -0.58, -0.2); }, 0.065, { c: '#8a7a52', h: 0.8 });
      const [x, y, w, h] = VISOR;
      a.add(B(x - 0.06, y - 0.06, w + 0.12, h + 0.12, 0.09), { h: 0.99, c: STEEL, b: 0.03, s: 0.6 });
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 0.5], [1, 0.5]]) a.rivet(x - 0.03 + u * (w + 0.06), y - 0.03 + v * (h + 0.06), 0.017);
      a.pit(B(x, y, w, h, 0.07), '#0f1608');
      a.pit(P(0.36, 0.4, ...tear(R, 0.36, 0.4, 0.66, 0.34, 0.08, 4), 0.68, 0.62, ...tear(R, 0.68, 0.62, 0.38, 0.66, 0.08, 4), ...tear(R, 0.38, 0.66, 0.36, 0.4, 0.06, 4)), '#131c08'); // chapa comida
      for (let k = 0; k < 40; k++) { const [q, d] = [R() * TAU, 0.16 + R() * 0.22]; a.pit(E(0.5 + Math.cos(q) * d, 0.5 + Math.sin(q) * d * 0.9, 0.008 + R() * 0.018, 0.008 + R() * 0.014), '#1c2408'); } // picaduras
      a.erase(P(0.66, -0.4, 0.9, -0.4, 0.9, 0.7, 0.66, 0.7));
      a.glow(0.52, 0.5, 0.22, '150,220,40', 0.5);
      a.bite(-0.58, 0.72, 0.17, 0.2, 0.3, { bars: 0 });
      a.bite(0.2, -0.98, 0.15, 0.1, 0, { bars: 0 });
      a.crack(-0.44, 0.5, -1.2, 5, 0.08);
    });
  }, [[0.3, 0.72, 0.35]]),

  art('t_nano', 523, GREEN, '#9ed32a', (a) => {
    const { R } = a;
    const hex = ring(0, 0, 0.96, 6, 1, 0.52);
    const bite = [0.36, -0.3, ...tear(R, 0.36, -0.3, 0.52, -0.94, 0.12, 5), 1.2, -0.9, 1.1, 0.1, ...tear(R, 0.86, 0.04, 0.36, -0.3, 0.14, 5)];
    const H = P(...hex);
    a.add(H, { h: 0.42, c: GRAPH, b: 0.06, m: 0.6, s: 0.5 });
    for (let i = 0; i < 6; i++) a.at(0, 0, (i / 6) * TAU, () => { // seis losas de coraza
      const S = P(0.53, -0.26, 0.76, -0.37, 0.76, 0.37, 0.53, 0.26);
      a.add(S, { h: 0.62, c: i % 2 ? CASE : '#9a9e95', b: 0.025, m: 0.35, s: 0.45, sh: 1.5 });
      a.cut([0.64, -0.36, 0.64, 0.36], 0.011, 0.3);
      for (const y of [-0.22, 0.22]) a.bolt(0.7, y, 0.022);
      if (i === 3) a.warn(S, 0.53, -0.4, 0.09, 0.8, 0.05);
    });
    const [x, y, r] = WELL;
    a.add(E(x, y, r + 0.12), { h: 0.72, c: STEEL, b: 0.035, s: 0.6, sh: 2 });
    for (let i = 0; i < 18; i++) a.rivet(x + Math.cos((i / 18) * TAU) * (r + 0.065), y + Math.sin((i / 18) * TAU) * (r + 0.065), 0.014);
    a.add(E(x, y, r), { h: 0.3, c: '#141b0a', b: 0.04, m: 0.2, s: 0.9, sh: 0 });
    a.clip(H, () => a.pit(P(...bite), '#0f1508'));
    a.erase(P(0.7, -0.62, ...tear(R, 0.7, -0.62, 0.92, -0.22, 0.1, 5), 1.3, -0.2, 1.2, -1.1, 0.5, -1.2)); // la esquina que ya no está
    for (let i = 0; i < 160; i++) { // metal digerido, a granos
      const [q, d] = [-0.5 + (R() - 0.5) * 1.6, 0.5 + R() * 0.42];
      a.dye(B(Math.cos(q) * d, Math.sin(q) * d, 0.012 + R() * 0.02, 0.012 + R() * 0.02, 0), i % 4 ? '#0c1006' : '#8fb83a', 0.8);
    }
    a.text('NX', -0.42, 0.72, 0.13, '#22261c', 0.6);
  }, [[0.6, -0.4, 0.5]]),

  art('t_coolant', 541, [120, 235, 214], '#8ff0e0', (a) => {
    const { R } = a;
    for (const s of [-1, 1]) { // cuna
      a.at(0, 0, s * 2.35, () => {
        a.add(P(-0.42, -0.6, -0.56, -0.9, -0.4, -1.02, 0.4, -1.02, 0.56, -0.9, 0.42, -0.6), { h: 0.46, c: GRAPH, b: 0.03, s: 0.45 });
        a.add(P(-0.36, -0.86, 0.36, -0.86, 0.36, -0.98, -0.36, -0.98), { h: 0.6, c: CASE, b: 0.02, m: 0.35 });
        a.warn(B(-0.36, -0.98, 0.72, 0.12, 0), -0.36, -0.98, 0.72, 0.12, 0.06);
        for (const x of [-0.44, 0.44]) a.bolt(x, -0.86, 0.035);
      });
    }
    a.ball(0, 0, 0.76, { c: '#9fb8b4', m: 0.75, s: 0.7, h: 0.98, lo: 0.04, sh: 2 });
    a.clip(E(0, 0, 0.76), () => {
      for (const k of [0.24, 0.52, 0.72]) a.cut(E(0, 0, k, 0.76, 0.5), 0.013, 0.28, 0.4); // gajos soldados
      for (const y of [-0.34, 0.3]) a.cut((g) => { g.beginPath(); g.ellipse(0, y, 0.72, 0.16, 0.5, 0, Math.PI); }, 0.013, 0.28, 0.4);
      a.add(B(-0.52, -0.1, 0.4, 0.2, 0.02), { h: 0.96, c: CASE, b: 0.015, m: 0.3, sh: 0 });
      a.text('N2 -196C', -0.5, 0.03, 0.095, '#1d2a2a', 0.8);
      for (let i = 0; i < 260; i++) { // escarcha, más hacia la rotura
        const [q, d] = [-0.8 + (R() - 0.5) * 3.6, 0.1 + Math.sqrt(R()) * 0.66];
        a.add(E(Math.cos(q) * d, Math.sin(q) * d, 0.012 + R() * 0.03), { h: 0.8 + R() * 0.2, c: '#dcebea', b: 0.006, m: 0, s: 0.6, sh: 0 });
      }
    });
    const hole = P(0.08, -0.56, ...tear(R, 0.08, -0.56, 0.5, -0.5, 0.1, 4), ...tear(R, 0.5, -0.5, 0.52, -0.08, 0.1, 4), ...tear(R, 0.52, -0.08, 0.08, -0.56, 0.16, 4));
    a.pit(hole, '#0c2526');
    a.glow(0.36, -0.36, 0.34, '90,220,210', 0.35);
    for (let i = 0; i < 24; i++) { // agujas de hielo que crecen por la herida
      const q = -0.8 + (R() - 0.5) * 1.9;
      const [x, y] = [0.33 + (R() - 0.5) * 0.24, -0.33 + (R() - 0.5) * 0.24];
      const [L, w, c, s] = [0.14 + R() * 0.32, 0.016 + R() * 0.024, Math.cos(q), Math.sin(q)];
      const tip = [x + c * L, y + s * L];
      a.add(P(x - s * w, y + c * w, x + c * L * 0.7 - s * w * 0.8, y + s * L * 0.7 + c * w * 0.8, ...tip, x + c * L * 0.62 + s * w, y + s * L * 0.62 - c * w, x + s * w, y - c * w), { h: 0.62 + R() * 0.3, c: ['#8fc4c4', '#a9d6d4', '#6fa9ac'][i % 3], b: 0.012, m: 0.05, s: 1, sh: 1 });
      a.ink([x, y, ...tip], 'rgba(230,250,248,.45)', 0.006);
    }
    a.bite(-0.86, 0.5, 0.17, 0.15, 0.4, { bars: 0 });
    a.wound(-0.26, 0.42, 0.14, 0.08, -0.4, { bars: 0 });
    a.crack(-0.1, 0.0, 2.2, 5, 0.09);
  }, []),

  art('t_sludge', 547, [190, 214, 60], '#a4b91e', (a) => {
    const { R } = a;
    const out = [];
    for (let i = 0; i < 60; i++) {
      const q = (i / 60) * TAU;
      const r = 0.82 + 0.09 * Math.sin(q * 3 + 1) + 0.07 * Math.sin(q * 5 + 2.4) + 0.05 * Math.sin(q * 8 + 0.6);
      out.push(Math.cos(q) * r, Math.sin(q) * r * 0.95);
    }
    const S = P(...out);
    a.at(-0.5, 0.5, 0.7, () => a.tube([-0.5, 0, 0.3, 0], 0.13, { c: STEEL, h: 0.7 })); // tubo a medio tragar
    a.add(S, { h: 0.46, c: '#5d6620', b: 0.2, m: 0, s: 1 });
    a.clip(S, () => {
      a.at(0.2, -0.36, 0.35, () => { // chapa de aviso, placa y perfil hundidos
        a.add(B(-0.32, -0.17, 0.64, 0.34, 0.02), { h: 0.66, c: CASE, b: 0.015, m: 0.4 });
        a.warn(B(-0.32, -0.17, 0.64, 0.34, 0), -0.32, -0.09, 0.64, 0.18, 0.07);
        for (const x of [-0.27, 0.27]) a.rivet(x, -0.13, 0.017);
      });
      a.at(-0.3, 0.12, -0.45, () => {
        a.add(B(-0.27, -0.2, 0.54, 0.4, 0.01), { h: 0.62, c: '#23452f', b: 0.012, m: 0.05 });
        for (let i = 0; i < 9; i++) a.add(B(-0.23 + R() * 0.38, -0.16 + R() * 0.26, 0.05 + R() * 0.08, 0.04 + R() * 0.05, 0), { h: 0.7, c: '#1c1d1c', b: 0.006, m: 0.05 });
      });
      a.add(P(0.36, 0.1, 0.48, 0.04, 0.7, 0.5, 0.58, 0.56), { h: 0.66, c: GRAPH, b: 0.02 });
      for (let i = 0; i < 26; i++) { // el lodo vuelve a cubrirlas en lenguas espesas
        const [q, d] = [R() * TAU, 0.3 + Math.sqrt(R()) * 0.5];
        const [x, y, t] = [Math.cos(q) * d, Math.sin(q) * d, q + 1.6 + (R() - 0.5) * 0.7];
        const l = 0.12 + R() * 0.2;
        a.tube((g) => {
          g.beginPath();
          g.moveTo(x - Math.cos(t) * l, y - Math.sin(t) * l);
          g.quadraticCurveTo(x, y, x + Math.cos(t + 0.5) * l, y + Math.sin(t + 0.5) * l);
        }, 0.1 + R() * 0.12, { c: ['#525a1c', '#646d22', '#434a17'][i % 3], m: 0, s: 1, h: 0.62 + R() * 0.08, lo: 0.46, sh: 0.2, cap: 'round' });
      }
      a.crumple(S, 26, 0.12);
      for (let i = 0; i < 7; i++) a.glow(-0.6 + R() * 1.2, -0.6 + R() * 1.2, 0.2, '150,180,30', 0.22);
    });
  }, []),

  art('t_rtg', 557, [255, 160, 60], '#ff9d2e', (a) => {
    for (let i = 0; i < 6; i++) a.at(0, 0, (i / 6) * TAU, () => { // aletas del radiador
      const F = P(0.36, -0.2, 0.84, -0.17, 1.02, -0.09, 1.02, 0.09, 0.84, 0.17, 0.36, 0.2);
      a.add(F, { h: 0.44, c: DARK, b: 0.02, m: 0.5, s: 0.4 });
      a.clip(F, () => {
        for (let x = 0.42; x < 1; x += 0.056) a.add(B(x, -0.19, 0.022, 0.38, 0), { h: 0.72, c: GRAPH, b: 0.006, m: 0.6, s: 0.45, sh: 0.6 });
        a.add(B(0.3, -0.035, 0.7, 0.07, 0.01), { h: 0.8, c: STEEL, b: 0.015, sh: 1 });
        for (const [x, k] of [[0.46, 0.75], [0.56, 0.5], [0.66, 0.3], [0.76, 0.14]]) a.glow(x, 0, 0.17, '255,96,20', k);
      });
      a.bolt(0.95, 0, 0.026);
    });
    a.add(P(...ring(0, 0, 0.52, 6, 1, 0.52)), { h: 0.72, c: CASE, b: 0.045, m: 0.35, s: 0.5, sh: 2.5 });
    for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU + 0.52; a.bolt(Math.cos(q) * 0.42, Math.sin(q) * 0.42, 0.028); a.cut([Math.cos(q + 0.52) * 0.3, Math.sin(q + 0.52) * 0.3, Math.cos(q + 0.52) * 0.46, Math.sin(q + 0.52) * 0.46], 0.012); }
    a.add(E(0, 0, 0.33), { h: 0.84, c: STEEL, b: 0.03, s: 0.55 });
    a.add(E(0, 0, 0.27), { h: 0.78, c: '#b8862a', b: 0.015, m: 0.2, s: 0.35, sh: 0 });
    a.dye(trefoil(0, 0, 0.22), '#15130d', 0.92);
    a.vein([0.16, 0.42, 0.24, 0.32, 0.2, 0.24, 0.3, 0.14, 0.34, 0.02], 0.012, ['255,90,20', '255,150,50', '255,230,180']);
    a.bite(-0.52, -0.84, 0.24, 0.2, 0.9, { hot: '255,110,30' }); // aleta arrancada
    a.bite(0.58, 0.8, 0.13, 0.13, 0, { bars: 0 });
    a.wound(-0.34, 0.16, 0.12, 0.08, 1.2, { bars: 0, hot: '255,110,30' });
    a.bite(1.02, 0.08, 0.1, 0.1, 0, { bars: 0 });
    a.crack(-0.2, 0.06, -0.4, 5, 0.08);
  }, [[0.3, 0.3, 0.3]]),

  art('t_rod', 563, [70, 180, 255], '#38c8ff', (a) => {
    const { R } = a;
    a.at(0, 0, -0.55, () => {
      a.add(B(-0.84, -0.42, 1.5, 0.84, 0.02), { h: 0.14, c: '#0b2233', b: 0.02, m: 0.2, sh: 0 });
      for (const y of [-0.27, -0.09, 0.09, 0.27]) { a.glow(-0.4, y, 0.34, '30,140,255', 0.4); a.glow(0.2, y, 0.34, '30,140,255', 0.4); }
      for (const [y, x0, x1, q] of RODS) a.at(0, 0, q, () => a.at(0, y, -Math.PI / 2, () => { // varillas
        a.lathe(0, x0, x1, 0.07, { c: '#93a3ab', s: 0.75, h: 0.84 });
        a.lathe(0, x0 - 0.02, x0 + 0.08, 0.058, { c: STEEL, s: 0.6, h: 0.88 });
        for (let k = x0 + 0.2; k < x1 - 0.1; k += 0.23) a.cut([-0.08, k, 0.08, k], 0.01, 0.3, 0.4);
        a.pit(E(0, x1, 0.045, 0.02));
        a.lamp(E(0, x1, 0.035, 0.015), 'rgb(120,210,255)', 0.9);
      }));
      for (const [x, cut] of [[-0.56, 0], [0.3, 1]]) { // rejillas espaciadoras
        const G = cut ? P(x - 0.11, -0.56, x + 0.11, -0.56, x + 0.11, 0.16, ...tear(R, x + 0.11, 0.16, x - 0.11, 0.2, 0.1, 4)) : B(x - 0.11, -0.56, 0.22, 1.12, 0.02);
        a.add(G, { h: 0.94, c: CASE, b: 0.025, m: 0.4, s: 0.45, sh: 2.5 });
        a.clip(G, () => {
          for (const [y] of RODS) { a.add(B(x - 0.075, y - 0.05, 0.15, 0.1, 0.02), { h: 0.72, c: GRAPH, b: 0.012, sh: 0 }); }
          a.warn(G, x - 0.12, -0.56, 0.24, 0.09, 0.05);
        });
      }
      a.lathe(0, 0, 0, 0.01, {});
      a.at(-0.86, 0, 0, () => { a.add(P(-0.08, -0.5, 0.06, -0.48, 0.06, 0.48, -0.08, 0.5, -0.12, 0.2, -0.12, -0.2), { h: 0.8, c: STEEL, b: 0.03, s: 0.55, sh: 1.5 }); for (const y of [-0.38, 0, 0.38]) a.bolt(-0.02, y, 0.03); });
      a.bite(-0.92, 0.34, 0.15, 0.17, 0, { bars: 0 });
      a.bite(-0.56, -0.56, 0.12, 0.09, 0, { bars: 0 });
    });
  }, [[0.7, -0.1, 0.35]], 0.3),
]);

// ─── LO QUE SIGUE VIVO ───
const bubble = (g, x, y, r, a = 1, c = '#c3da4a') => { // burbuja con volumen
  if (r <= 0.004) return;
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x, y, r);
  gr.addColorStop(0, 'rgba(250,255,220,.85)');
  gr.addColorStop(0.25, `${c}66`);
  gr.addColorStop(0.8, `${c}33`);
  gr.addColorStop(1, `${c}cc`);
  g.globalAlpha = a;
  g.fillStyle = gr;
  circle(g, x, y, r);
  g.fill();
  g.globalAlpha = 1;
};
export const TOX_LIFE = {
  t_biobag: { box: [-0.53, -0.49, 1.4, 0.76], T: 3, draw(g, u) { // el tejido late y suelta esporas
    g.rotate(-0.25);
    clipTo(g, SAC, () => {
      for (let i = 0; i < 6; i++) glow(g, i % 2 ? '#a6d62a' : '#d6f07a', -0.45 + hash(i) * 0.9, -0.3 + hash(i, 2) * 0.9, 0.22, 0.12 + 0.34 * Math.max(0, sin(u, 2, -hash(i, 2) * 0.5)));
    });
    glow(g, '#b8e62a', 0.62, 0.48, 0.17, 0.55 + 0.25 * sin(u, 2));
    for (let i = 0; i < 12; i++) {
      const p = fr(u + i / 12);
      const q = 0.5 + (hash(i, 7) - 0.5) * 1.2;
      disc(g, '#cfe07a', 0.64 + Math.cos(q) * 0.72 * p, 0.46 + Math.sin(q) * 0.72 * p + 0.04 * sin(p, 2), 0.02 * (1 - p * 0.4), 1 - p);
    }
    vent(g, u, 0.64, 0.45, 0.55, { c: '#93ad3a', len: 0.75, r: 0.18, k: 0.34, n: 5 });
  } },

  t_canister: { box: [-0.38, -0.23, 1.7, 0.74], T: 1.6, draw(g, u) {
    g.rotate(0.35);
    const [x, y, w, h] = GAUGE;
    clipTo(g, (c) => { c.beginPath(); c.rect(x + 0.08, y, w - 0.02, h); }, () => {
      for (let i = 0; i < 8; i++) { // el gas corre tras la mirilla
        const p = fr(u + i / 8);
        glow(g, i % 2 ? '#e2f59a' : '#a4d02e', x + p * (w + 0.1), y + h / 2 + 0.05 * sin(p, 2, i / 3), 0.13, 0.75);
      }
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillRect(x, y + 0.025, w + 0.1, 0.018);
    });
    vent(g, u, 0.95, 0, 0, { c: '#dcecA0', n: 9, len: 0.85, r: 0.15, spread: 0.2, k: 0.75, turns: 2 });
    glow(g, '#f4ffd0', 0.96, 0, 0.1, 0.7);
  } },

  t_drum: { box: [-0.28, -0.41, 1.3, 0.86], T: 2.2, draw(g, u) {
    g.rotate(-0.3);
    const [x, y, w, h] = VISOR;
    clipTo(g, (c) => { c.beginPath(); c.rect(x + 0.015, y + 0.02, w - 0.03, h - 0.04); }, () => {
      const top = (k, o) => y + h * 0.36 + 0.035 * sin(u, 1, k * 0.8 + o) + (k - 0.5) * 0.09 * sin(u, 1);
      for (const [o, c] of [[0.3, '#4e6a12'], [0, null]]) {
        g.beginPath();
        g.moveTo(x, y + h);
        for (let k = 0; k <= 8; k++) g.lineTo(x + (w * k) / 8, top(k / 8, o) - o * 0.05);
        g.lineTo(x + w, y + h);
        g.closePath();
        if (!c) {
          const gr = g.createLinearGradient(x, 0, x + w, 0);
          for (const [t, q] of [[0, '#4f6d10'], [0.3, '#a9d92c'], [0.55, '#7fae1a'], [1, '#334a08']]) gr.addColorStop(t, q);
          g.fillStyle = gr;
        } else g.fillStyle = c;
        g.fill();
      }
      g.beginPath();
      for (let k = 0; k <= 8; k++) g.lineTo(x + (w * k) / 8, top(k / 8, 0));
      wire(g, '#eaffb0', 0.014, 0.8);
      for (let i = 0; i < 7; i++) {
        const p = fr(u * (i % 2 ? 1 : 2) + i / 7);
        bubble(g, x + 0.05 + hash(i) * (w - 0.1), y + h * (0.97 - p * 0.56), 0.012 + 0.012 * p, 1 - p * 0.4);
      }
      g.fillStyle = 'rgba(255,255,255,.2)'; // reflejo del vidrio
      g.fillRect(x + 0.04, y, 0.035, h);
    });
    glow(g, ACID, 0.52, 0.5, 0.2, 0.35 + 0.2 * sin(u, 2));
    drip(g, u, 0.54, 0.56, 0.95, { c: ACID, n: 4, len: 0.7, r: 0.045 });
    vent(g, u, 0.52, 0.42, 0.2, { c: '#8a9a52', n: 4, len: 0.6, r: 0.17, k: 0.3 });
  } },

  t_nano: { box: [-0.34, -1.03, 1.28, 0.38], T: 2.6, draw(g, u) {
    const [x, y, r] = WELL;
    clipTo(g, (c) => circle(c, x, y, r - 0.02), () => {
      glow(g, '#9ed32a', x, y, 0.42, 0.4 + 0.15 * sin(u, 2));
      for (let i = 0; i < 90; i++) { // remolino de polvo vivo
        const d = 0.04 + Math.sqrt(hash(i)) * 0.33;
        const a = (u * (1 + (i % 2)) + hash(i, 5)) * TAU;
        g.fillStyle = i % 4 ? '#d9f59a' : '#1c2809';
        g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.013, 0.013);
      }
    });
    for (let i = 0; i < 130; i++) { // sale por la brecha, se abre en lazo y regresa
      const p = fr(u + hash(i, 9));
      const q = -0.6 + (p - 0.5) * (1.4 + hash(i, 2)) * (i % 2 ? 1 : -1);
      const d = 0.42 + Math.sin(p * Math.PI) * (0.5 + hash(i, 6) * 0.42) + 0.03 * sin(p, 5, hash(i));
      g.globalAlpha = 0.5 + 0.5 * hash(i, 4);
      g.fillStyle = i % 5 ? '#b4e04a' : '#f0ffc8';
      const s = 0.009 + 0.011 * hash(i, 3);
      g.fillRect(Math.cos(q) * d, Math.sin(q) * d, s, s);
    }
    g.globalAlpha = 1;
    glow(g, '#a4d62a', 0.62, -0.42, 0.34, 0.28 + 0.12 * sin(u, 1));
  } },

  t_coolant: { box: [-0.49, -1.22, 1.1, 0.61], T: 3, draw(g, u) {
    vent(g, u, 0.34, -0.36, -0.9, { c: '#c4efe8', n: 8, len: 1, r: 0.24, spread: 0.55, k: 0.34 });
    vent(g, u, 0.45, -0.2, 0.1, { c: '#9fd6d0', n: 5, len: 0.8, r: 0.2, spread: 0.5, k: 0.28 });
    for (const [x, y, p] of [[0.6, -0.74, 0], [0.76, -0.44, 0.33], [0.2, -0.76, 0.6]]) glow(g, '#ffffff', x, y, 0.09, Math.max(0, sin(u, 1, p)) ** 6);
    for (let i = 0; i < 8; i++) { // el aire frío baja por la esfera
      const p = fr(u + i / 8);
      glow(g, '#d6f2ee', -0.5 + hash(i) * 1, -0.2 + p * 0.85, 0.16, 0.16 * Math.sin(p * Math.PI));
    }
  } },

  t_sludge: { box: [-0.71, -0.68, 0.76, 0.86], T: 3.2, draw(g, u) {
    for (let i = 0; i < 5; i++) glow(g, '#b4cc3a', Math.cos(i * 1.7) * 0.5, Math.sin(i * 1.7) * 0.46, 0.3, 0.06 + 0.16 * Math.max(0, sin(u, 1, i / 5)));
    for (let i = 0; i < 9; i++) { // burbujas que crecen y revientan
      const p = fr(u + i / 9);
      const x = Math.cos(i * 2.4) * (0.15 + hash(i) * 0.5);
      const y = Math.sin(i * 2.4) * (0.15 + hash(i) * 0.46);
      const R = 0.07 + 0.08 * hash(i, 4);
      if (p < 0.75) bubble(g, x, y, R * Math.sqrt(p / 0.75), 0.95, '#a9ba3a');
      else {
        const k = (p - 0.75) / 0.25;
        circle(g, x, y, R * (1 + 0.5 * k));
        wire(g, '#dcea9a', 0.016 * (1 - k), 1 - k);
        for (let j = 0; j < 4; j++) disc(g, '#c3d45a', x + Math.cos(j * 1.6 + i) * R * (1 + k), y + Math.sin(j * 1.6 + i) * R * (1 + k), 0.012, 1 - k);
      }
    }
  } },

  t_rtg: { box: [-1.3, -1.13, 1.3, 1.13], T: 1.8, draw(g, u) {
    for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { // calor que corre por las aletas
      const p = fr(u + k / 2 + (i % 2) * 0.25);
      const d = 0.42 + p * 0.55;
      glow(g, p < 0.3 ? '#ffb45a' : '#ff6a1c', Math.cos((i / 6) * TAU) * d, Math.sin((i / 6) * TAU) * d, 0.17 * (1 - p * 0.4), 0.9 * (1 - p));
    }
    for (let i = 0; i < 6; i++) { // aire que tiembla sobre cada punta
      const p = fr(u + i / 6);
      const q = (i / 6) * TAU;
      glow(g, '#c25a1c', Math.cos(q) * (1.02 + p * 0.3), Math.sin(q) * (1.02 + p * 0.3), 0.16, 0.3 * (1 - p) * Math.min(1, p * 5));
    }
    const p = fr(u);
    circle(g, 0, 0, 0.55 + p * 0.75);
    wire(g, '#ffb45a', 0.012, 0.45 * (1 - p) * Math.min(1, p * 5));
    glow(g, '#ff9a3c', 0, 0, 0.42, 0.22 + 0.16 * sin(u, 2));
  } },

  t_rod: { box: [-0.92, -0.88, 0.98, 0.76], T: 1.8, draw(g, u) {
    g.rotate(-0.55);
    for (const [i, y] of [-0.27, -0.09, 0.09, 0.27].entries()) { // luz Cherenkov entre las varillas
      for (let k = 0; k < 5; k++) glow(g, '#2f9dff', -0.7 + k * 0.32, y, 0.17, 0.3 + 0.22 * sin(u, 2, i / 4 + k / 5));
      const p = fr(u * (i % 2 ? 1 : 2) + i * 0.3);
      glow(g, '#bfe8ff', -0.76 + 1.4 * p, y, 0.1, 0.8 * Math.sin(p * Math.PI));
    }
    for (const [y, , x1, q] of RODS) glow(g, '#5cc0ff', x1 * Math.cos(q) - y * Math.sin(q), y * Math.cos(q) + x1 * Math.sin(q), 0.13, 0.6 + 0.25 * cos(u, 3, y));
    const f = Math.floor(u * 18);
    if (hash(f, 1) > 0.4) {
      g.beginPath();
      g.moveTo(0.3, 0.18);
      for (let k = 1; k < 6; k++) g.lineTo(0.3 + (hash(f, k) - 0.5) * 0.2, 0.18 + k * 0.07);
      wire(g, '#d9f2ff', 0.012);
      glow(g, '#5cc0ff', 0.3, 0.34, 0.2, 0.6);
    }
  } },
};
