// METEOROS · rocas de otros mundos que la Costura deja caer sobre la Tierra
//
// Cada una es un mineral distinto con relieve de verdad (art/stone.js) y silueta propia; lo que en
// ella arde, gotea o chispea va en su tira viva (METEOR_LIFE, art/live.js). Todas comparten la estela
// de entrada (renderer.js), que es lo que avisa: va recta hacia el planeta.
//   pebble    condrita: matriz oscura llena de esferitas minerales, algunas aún incandescentes
//   iron      hierro-níquel: huellas de ablación y su red de cristales donde se partió; está imantado
//   pallasite gemas de ámbar y olivino encajadas en una red de metal
//   carbon    carbón de estrella: negro, se deshace en láminas y humea
//   comet     hielo tallado con luz azul en el fondo de las grietas y chorros de vapor
//   magma     costra de basalto en placas con la lava asomando por las juntas
//   binary    dos cuerpos atados por un puente de plasma
//   bolide    el gigante: costra de vidrio negro agrietada con el interior al blanco
// Los tamaños (pequeño · mediano · grande) los da hazardfx.js por clase sobre cada diseño.
import { TAU } from './kit.js';
import { stone, named, fbm, noise, cell, seedsOf, craters, sm, mixTo } from './stone.js';
import { sin, fr, hash, glow, disc, wire, vent, drip } from './lifekit.js';

// Silueta: lóbulos de baja frecuencia + rugosidad fina (cada diseño con su forma)
function shape(rnd, n, lobes, rough, sx = 1, sy = 1, ph = 0) {
  const pts = [];
  const lo = Array.from({ length: lobes.length }, () => rnd() * TAU);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + ph;
    let r = 1;
    lobes.forEach((amp, k) => (r += amp * Math.sin(a * (k + 2) + lo[k])));
    r *= 1 - rough * rnd();
    pts.push(Math.cos(a) * r * sx, Math.sin(a) * r * sy);
  }
  // normaliza para que la roca llene su radio (0,96)
  let m = 0;
  for (let i = 0; i < pts.length; i += 2) m = Math.max(m, Math.hypot(pts[i], pts[i + 1]));
  return pts.map((v) => (v / m) * 0.96);
}

const polar = (pts) => pts.length / 2;
// Radio de una silueta en la dirección q (los puntos van repartidos por igual desde 0)
function reach(pts, q) {
  const n = polar(pts);
  const f = ((((q / TAU) * n) % n) + n) % n;
  const i = Math.floor(f);
  const at = (k) => Math.hypot(pts[(k % n) * 2], pts[(k % n) * 2 + 1]);
  return at(i) + (at(i + 1) - at(i)) * (f - i);
}
// Silueta de cada roca como función de la dirección
const outline = (rnd, lobes, rough, sx = 1, sy = 1, n = 30) => {
  const p = shape(rnd, n, lobes, rough, sx, sy);
  return (q) => reach(p, q);
};
const fire = (o, k) => { // lo que emite: rojo → naranja → amarillo → blanco
  o.er = 255;
  o.eg = 60 + 185 * k;
  o.eb = 10 + 200 * Math.max(0, k - 0.55) * 1.6;
};
// lagos de lava del magma y grietas del bólido: los comparten el dibujo y su tira viva
const LAKES = [[-0.3, 0.26, 0.2], [0.36, -0.3, 0.16], [0.28, 0.42, 0.12]];

export const METEOR = {
  h_pebble(g, rnd) {
    // condrita partida: matriz oscura llena de cóndrulos de todos los tamaños
    const sd = 1 + ((rnd() * 900) | 0);
    const S = seedsOf(rnd, 74, 0.98);
    for (const s of S) s[4] = 0.035 + s[2] ** 2 * 0.095;
    const T = [[186, 176, 158], [112, 116, 122], [142, 92, 62], [206, 198, 182], [84, 78, 74], [158, 138, 108]];
    const pit = craters(rnd, 3, 0.14, 0.24);
    stone(g, {
      edge: outline(rnd, [0.1, 0.08, 0.06], 0.1, 1, 0.92, 38), dome: 0.85, bump: 1.5, gloss: 20, amb: 0.34, rim: [255, 214, 170],
      at(x, y, o) {
        const n = fbm(x * 9, y * 9, sd);
        const w = fbm(x * 2.6, y * 2.6, sd + 5);
        o.h = pit(x, y) + n * 0.09 + w * 0.12;
        mixTo(o, [92, 82, 74], [48, 42, 40], n * 0.8 + w * 0.3);
        o.s = 0.12;
        let b = 0;
        for (let i = 0; i < S.length; i++) { // el cóndrulo que más asoma aquí
          const d = Math.hypot(x - S[i][0], y - S[i][1]) / S[i][4];
          if (d < 1.12 && 1.12 - d > b) {
            b = 1.12 - d;
            const k = sm(1.12, 0.9, d);
            const c = T[i % 6];
            const v = 0.7 + 0.45 * noise(x * 40, y * 40, i);
            o.r += (c[0] * v - o.r) * k;
            o.g += (c[1] * v - o.g) * k;
            o.b += (c[2] * v - o.b) * k;
            o.h += Math.sqrt(Math.max(0, 1.02 - d * d)) * S[i][4] * 0.5 * k;
            o.s = 0.5;
            o.e = 0;
            if (i % 11 === 3) { // aún incandescente
              o.e = sm(1, 0.3, d) * 0.85;
              fire(o, 0.75 - d * 0.6);
            }
          }
        }
        const rg = Math.abs(fbm(x * 2.2, y * 2.2, sd + 9) - 0.47); // grietas calientes de la entrada
        const c = sm(0.016, 0.003, rg) * sm(0.4, 0.8, Math.hypot(x, y));
        if (c > o.e) {
          o.e = c * 0.8;
          fire(o, 0.3);
        }
      },
    });
  },

  h_iron(g, rnd) {
    // hierro-níquel: huellas de la ablación por fuera y, donde se partió, su red de cristales
    const sd = 1 + ((rnd() * 900) | 0);
    const S = seedsOf(rnd, 15, 0.98);
    const q0 = rnd() * TAU;
    const face = (x, y) => (x - 0.1) * Math.cos(q0) + (y - 0.05) * Math.sin(q0) + (fbm(x * 3, y * 3, sd + 3) - 0.5) * 0.2;
    stone(g, {
      edge: outline(rnd, [0.13, 0.1, 0.06], 0.1, 1, 0.86, 26), dome: 0.6, bump: 1.3, gloss: 22, amb: 0.3, rim: [220, 232, 255],
      at(x, y, o) {
        const f = sm(0.02, 0.1, face(x, y));
        const [d, j, i] = cell(S, x + (fbm(x * 4, y * 4, sd) - 0.5) * 0.12, y);
        const n = fbm(x * 12, y * 12, sd + 1);
        o.h = (1 - f) * (Math.min(d, 0.3) * 0.62 + sm(0.05, 0, j) * 0.05 + n * 0.04); // pulgares con cresta viva
        mixTo(o, [108, 104, 106], [48, 46, 52], n * 0.9 + S[i][2] * 0.25);
        const rust = sm(0.5, 0.68, fbm(x * 3.2, y * 3.2, sd + 7)) * (1 - f);
        o.r += (118 - o.r) * rust * 0.6;
        o.g += (70 - o.g) * rust * 0.6;
        o.b += (42 - o.b) * rust * 0.6;
        o.s = 0.55 * (1 - rust);
        if (f > 0) { // figuras de Widmanstätten: láminas a 60°
          let l = 0;
          let v = 0;
          for (let k = 0; k < 3; k++) {
            const a = q0 + 0.4 + (k * TAU) / 6;
            const t = (x * Math.cos(a) + y * Math.sin(a)) * 13;
            const c = Math.floor(t);
            const w = hash(c, k + sd % 7);
            const u = (y * Math.cos(a) - x * Math.sin(a)) * 1.6 + w * 5;
            if (hash(Math.floor(u), c + k * 31) > 0.42 && w > l) {
              l = w;
              v = Math.min(t - c, 1 - t + c);
              o.tx = Math.cos(a) * (w - 0.5) * 0.34 * f;
              o.ty = Math.sin(a) * (w - 0.5) * 0.34 * f;
            }
          }
          const m = 88 + l * 74 - sm(0.12, 0, v) * 52;
          o.r += (m - o.r) * f;
          o.g += (m * 1.02 - o.g) * f;
          o.b += (m * 1.1 - o.b) * f;
          o.s += 0.12 * f;
          o.h += f * 0.05;
        }
      },
    });
  },

  h_pallasite(g, rnd) {
    const S = seedsOf(rnd, 17, 0.84);
    stone(g, {
      edge: outline(rnd, [0.08, 0.07], 0.04, 0.96, 1), dome: 0.7, bump: 1, gloss: 22, amb: 0.34,
      at(x, y, o) {
        const [d, j, i] = cell(S, x, y);
        const gem = sm(0.07, 0.11, j);
        const q = S[i][3];
        o.h = gem * 0.07 - (1 - gem) * 0.01 + fbm(x * 9, y * 9, 2) * 0.02;
        o.tx = Math.cos(q) * 0.75 * gem; // cada gema es una cara plana con su inclinación
        o.ty = Math.sin(q) * 0.75 * gem;
        if (gem > 0.5) {
          mixTo(o, i % 3 ? [168, 96, 12] : [92, 104, 18], [255, 214, 96], sm(0.24, 0, d) * 0.6);
          // la luz atraviesa la gema: se enciende del lado contrario al Sol
          const t = sm(-0.2, 0.3, (x - S[i][0]) * 0.67 + (y - S[i][1]) * 0.74);
          o.e = 0.72 * t * t;
          o.er = i % 3 ? 255 : 206;
          o.eg = i % 3 ? 188 : 214;
          o.eb = 58;
          o.s = 0.95;
        } else {
          mixTo(o, [172, 170, 172], [84, 82, 88], noise(x * 14, y * 14, 4));
          o.s = 0.7;
        }
      },
    });
  },

  h_carbon(g, rnd) {
    const sd = 1 + ((rnd() * 900) | 0);
    const pit = craters(rnd, 3, 0.12, 0.2);
    stone(g, {
      edge: outline(rnd, [0.1, 0.09, 0.07], 0.13, 1, 0.92, 40), dome: 0.75, bump: 1.5, gloss: 40, amb: 0.42, rim: [170, 150, 190],
      at(x, y, o) {
        const u = x * 0.8 + y * 0.6;
        const w = fbm(x * 3, y * 3, sd);
        const f = fr(u * 4.5 + w * 2.4); // láminas inclinadas que se levantan
        const rg = Math.abs(fbm(x * 2.6, y * 2.6, sd + 9) - 0.47);
        o.h = f * 0.07 + w * 0.2 + pit(x, y);
        mixTo(o, [44, 40, 50], [104, 96, 112], f * 0.55 + w * 0.3);
        o.s = 0.35;
        o.e = sm(0.035, 0.005, rg) * 0.95; // brasa en el fondo de las grietas
        fire(o, sm(0.03, 0, rg) * 0.55);
      },
    });
  },

  h_comet(g, rnd) {
    const S = seedsOf(rnd, 16, 0.9);
    const sd = 1 + ((rnd() * 900) | 0);
    stone(g, {
      edge: outline(rnd, [0.12, 0.08], 0.09, 1.05, 0.88, 22), dome: 0.8, bump: 1, gloss: 14, amb: 0.4, rim: [215, 240, 255],
      at(x, y, o) {
        const [, j, i] = cell(S, x, y);
        const q = S[i][3];
        const face = sm(0, 0.07, j);
        const dust = sm(0.5, 0.62, fbm(x * 2.4, y * 2.4, sd));
        o.h = face * 0.05 + S[i][2] * 0.05 + fbm(x * 8, y * 8, sd + 4) * 0.03;
        o.tx = Math.cos(q) * 0.62 * face; // tallado
        o.ty = Math.sin(q) * 0.62 * face;
        mixTo(o, i % 4 ? [168, 212, 240] : [226, 244, 255], [112, 104, 104], dust * 0.75);
        o.s = 0.9 * (1 - dust);
        o.e = (1 - face) * 0.9 * (1 - dust * 0.6); // luz en el fondo de las grietas
        o.er = 70;
        o.eg = 190;
        o.eb = 255;
      },
    });
  },

  h_magma(g, rnd) {
    glow(g, '#f97316', 0, 0, 1.45, 0.42);
    const S = seedsOf(rnd, 34, 1);
    const sd = 1 + ((rnd() * 900) | 0);
    stone(g, {
      edge: outline(rnd, [0.09, 0.08, 0.05], 0.1, 1, 0.94, 38), dome: 0.8, bump: 1.7, gloss: 34, amb: 0.3, rim: [255, 150, 90],
      at(x, y, o) {
        const w = fbm(x * 3.6, y * 3.6, sd);
        const w2 = fbm(x * 3.6, y * 3.6, sd + 11);
        const [, j, i] = cell(S, x + (w - 0.5) * 0.3, y + (w2 - 0.5) * 0.3);
        let lake = 0;
        for (const [lx, ly, r] of LAKES) lake = Math.max(lake, sm(r * 1.1, r * 0.55, Math.hypot(x - lx, y - ly) + (w - 0.5) * 0.24));
        const open = 0.02 + 0.045 * sm(0.35, 0.7, w2); // unas juntas abiertas, otras casi cerradas
        const crust = sm(open * 0.5, open + 0.035, j) * (1 - lake);
        const v = fbm(x * 13, y * 13, sd + 3);
        o.h = crust * (0.07 + S[i][2] * 0.09) + v * 0.08 * crust;
        o.tx = (S[i][2] - 0.5) * 0.36 * crust;
        o.ty = (noise(i * 3.1, 1.7, sd) - 0.5) * 0.36 * crust;
        mixTo(o, [84, 74, 72], [26, 22, 24], v * 0.95 + S[i][2] * 0.2);
        o.s = 0.2;
        o.e = (1 - crust) * 0.97;
        const skin = noise(x * 20 + w * 6, y * 20, sd + 5); // piel que se forma sobre la lava
        fire(o, Math.max(0.05, sm(open + 0.02, 0, j) * 0.5 + lake * 0.5 - skin * 0.35));
        if (crust > 0.85 && j < 0.13) { // el canto de la placa aún se enfría
          o.e = sm(0.13, 0.06, j) * 0.34;
          fire(o, 0.02);
        }
      },
    });
  },

  h_binary(g, rnd) {
    const a = outline(rnd, [0.09, 0.06], 0.07, 1, 0.94, 24);
    const b = outline(rnd, [0.1, 0.06], 0.08, 1, 0.92, 22);
    const sd = 1 + ((rnd() * 900) | 0);
    const pit = craters(rnd, 7, 0.08, 0.17);
    const body = (x, y) => [0.56 * a(Math.atan2(y - 0.06, x + 0.42)) - Math.hypot(x + 0.42, y - 0.06), 0.4 * b(Math.atan2(y + 0.1, x - 0.58)) - Math.hypot(x - 0.58, y + 0.1)];
    stone(g, {
      inside: (x, y) => Math.max(...body(x, y)), dome: 1, bump: 1.2, gloss: 30, amb: 0.32,
      at(x, y, o) {
        const [p, q] = body(x, y);
        const big = p > q;
        const n = fbm(x * 5, y * 5, sd);
        o.h = pit(x, y) + n * 0.14;
        if (big) mixTo(o, [190, 164, 132], [96, 78, 66], n);
        else mixTo(o, [126, 146, 176], [54, 62, 84], n); // dos mundos: arenisca y basalto azul
        o.s = 0.25;
        o.e = sm(0.3, 0.04, Math.hypot((x - 0.16) * 1.1, y + 0.02)) * 0.95; // las caras que se miran, al rojo
        fire(o, sm(0.24, 0, Math.hypot(x - 0.16, y + 0.02)));
      },
    });
  },

  h_bolide(g, rnd) {
    glow(g, '#fb923c', 0, 0, 1.5, 0.5);
    const sd = 1 + ((rnd() * 900) | 0);
    const S = seedsOf(rnd, 9, 0.9);
    const pit = craters(rnd, 5, 0.13, 0.26);
    stone(g, {
      edge: outline(rnd, [0.09, 0.07, 0.05], 0.05, 1, 0.95, 34), dome: 0.95, bump: 1.25, gloss: 12, amb: 0.32, rim: [255, 190, 130],
      at(x, y, o) {
        const w = fbm(x * 2.7, y * 2.7, sd);
        const [, j] = cell(S, x + (w - 0.5) * 0.5, y + (fbm(x * 2.7, y * 2.7, sd + 7) - 0.5) * 0.5);
        const v = fbm(x * 9, y * 9, sd + 2);
        o.h = pit(x, y) * 1.1 + w * 0.22 + v * 0.05 - sm(0.05, 0, j) * 0.05;
        mixTo(o, [96, 78, 74], [34, 28, 34], w * 0.7 + v * 0.4);
        o.s = 0.8; // costra de vidrio
        const heart = sm(0.95, 0.1, Math.hypot(x, y));
        o.e = Math.min(1, sm(0.028 + heart * 0.03, 0.004, j) * 1.1);
        fire(o, sm(0.05, 0, j) * (0.45 + heart * 0.55));
      },
    });
  },
};

// ─── METEOROS ESPECIALES: roca propia de cada habilidad ─────────────────────────────
// Se reconocen por su cuerpo, no por un detalle encima de otra roca (antes el volátil era un
// magma con un brillo). Lo que late o chispea en vivo lo pone hazardfx.drawMeteorFx.
// Las TRES grietas del divisor: giro propio por diseño, centro y quiebros. Las comparten el
// dibujo (sus tres trozos) y la lava en vivo (hazardfx.profileOf): siempre coinciden
export const seamTurn = (v) => ((v * 0.37) % 1) * (TAU / 5);
export function seams(v) {
  const off = seamTurn(v);
  const dirs = [];
  for (let i = 0; i < 3; i++) {
    const q0 = off + 0.4 + i * (TAU / 3) + (i === 1 ? 0.25 : 0);
    const a = [];
    for (let k = 1; k <= 4; k++) a.push(q0 + Math.sin((v + 1) * 12.9898 * (i + 1) + k * 78.233) * 0.18 * (1 - k / 8));
    dirs.push(a);
  }
  return { dirs, c0: [Math.cos(off) * 0.12, Math.sin(off) * 0.12] };
}
// distancia de un punto al segmento a–b
const seg = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};
// distancia a los lados from..to de un polígono y, con signo, a todo su contorno (+ dentro)
const sides = (P, x, y, from, to) => {
  let d = 9;
  for (let k = from; k < to; k++) d = Math.min(d, seg(x, y, ...P[k % P.length], ...P[(k + 1) % P.length]));
  return d;
};
const polygon = (P) => (x, y) => {
  let inn = false;
  for (let a = 0, b = P.length - 1; a < P.length; b = a++) if (P[a][1] > y !== P[b][1] > y && x < ((P[b][0] - P[a][0]) * (y - P[a][1])) / (P[b][1] - P[a][1]) + P[a][0]) inn = !inn;
  return sides(P, x, y, 0, P.length) * (inn ? 1 : -1);
};
// Arenisca del divisor: cada trozo con su tono y sus estratos
const SAND = [[[226, 170, 140], [128, 74, 58]], [[176, 128, 120], [88, 52, 54]], [[240, 204, 168], [160, 106, 78]]];
function sand(o, x, y, i, sd) {
  const n = fbm(x * 5, y * 5, sd);
  const v = fr((x * Math.sin(0.7 + i * 1.3) + y * Math.cos(0.7 + i * 1.3)) * 3.4 + n * 0.7);
  o.h = n * 0.14 + sm(0, 0.25, v) * sm(1, 0.7, v) * 0.05;
  mixTo(o, SAND[i][0], SAND[i][1], n * 0.7 + (v > 0.5 ? 0.22 : 0));
  o.s = 0.15;
}

Object.assign(METEOR, {
  // VOLÁTIL: cáscara de escoria reventada en gajos por un núcleo carmesí a punto de estallar
  h_volatile(g, rnd) {
    glow(g, '#ef4444', 0, 0, 1.5, 0.6);
    const sd = 1 + ((rnd() * 900) | 0);
    const S = Array.from({ length: 6 }, (_, i) => ((i + rnd() * 0.55) / 6) * TAU);
    const edge = outline(rnd, [0.09, 0.07, 0.05], 0.08);
    stone(g, {
      edge, dome: 0.7, bump: 1.5, gloss: 28, amb: 0.32, rim: [255, 160, 150],
      at(x, y, o) {
        const w = fbm(x * 4, y * 4, sd);
        const r = Math.hypot(x, y);
        const q = Math.atan2(y, x) + (w - 0.5) * 0.9;
        let j = 9;
        for (const c of S) j = Math.min(j, Math.abs(Math.atan2(Math.sin(q - c), Math.cos(q - c))) * r);
        const shell = sm(0.035, 0.09, j) * sm(0.34, 0.42, r + (w - 0.5) * 0.2);
        o.h = shell * 0.15 + w * 0.13;
        mixTo(o, [128, 120, 128], [56, 48, 58], w * 1.1);
        o.s = 0.4;
        o.e = 1 - shell * (1 - sm(0.13, 0.08, j) * 0.4);
        o.er = 255;
        o.eg = 40 + 215 * sm(0.5, 0.05, r);
        o.eb = 40 + 205 * sm(0.42, 0, r);
      },
    });
  },

  // METRALLA: bloque de acero roto en caras planas, con láminas incrustadas y óxido. Las púas las
  // clava hazardfx sobre esta silueta
  h_shrapnel(g, rnd) {
    const S = seedsOf(rnd, 13, 0.9);
    const sd = 1 + ((rnd() * 900) | 0);
    const P = Array.from({ length: 10 }, (_, i) => {
      const q = ((i + rnd() * 0.6) / 10) * TAU;
      const r = i % 2 ? 0.96 - rnd() * 0.08 : 0.74 + rnd() * 0.1;
      return [Math.cos(q) * r, Math.sin(q) * r];
    });
    stone(g, {
      inside: polygon(P), dome: 0.45, bump: 1, gloss: 34, amb: 0.3, rim: [210, 225, 255],
      at(x, y, o) {
        const [, j, i] = cell(S, x, y);
        const rust = sm(0.5, 0.64, fbm(x * 3, y * 3, sd));
        const plate = i % 5 === 0;
        o.h = S[i][2] * 0.16 * sm(0, 0.03, j);
        o.tx = Math.cos(S[i][3]) * 0.5 - 0.1;
        o.ty = Math.sin(S[i][3]) * 0.5 - 0.1;
        mixTo(o, plate ? [138, 150, 172] : [78, 88, 108], [150, 74, 30], rust * (plate ? 0.2 : 0.85));
        const br = noise(x * 40, y * 6, sd) * 22; // cepillado
        o.r += br;
        o.g += br;
        o.b += br;
        o.s = 0.5 * (1 - rust * 0.7);
      },
    });
  },

  // DIVISOR: arenisca que ya viene en tres trozos encajados. La lava de las juntas la enciende hazardfx
  h_splitter(g, rnd, lw, v) {
    const edge = outline(rnd, [0.05, 0.06], 0.05, 1, 1, 32);
    const { dirs, c0 } = seams(v);
    const sd = 1 + ((rnd() * 900) | 0);
    const pit = craters(rnd, 6, 0.07, 0.15);
    const L = dirs.map((d) => [c0, ...d.map((q, k) => [Math.cos(q) * edge(q) * (0.18 + 0.205 * (k + 1)), Math.sin(q) * edge(q) * (0.18 + 0.205 * (k + 1))])]);
    stone(g, {
      edge, dome: 0.9, bump: 1.4, gloss: 30, amb: 0.34, rim: [255, 220, 180],
      at(x, y, o) {
        let j = 9;
        for (const P of L) for (let k = 0; k < 4; k++) j = Math.min(j, seg(x, y, ...P[k], ...P[k + 1]));
        const q = Math.atan2(y - c0[1], x - c0[0]);
        let i = 0;
        for (let k = 0; k < 3; k++) { // en qué cuña cae
          const a = dirs[k][3];
          const w = (dirs[(k + 1) % 3][3] - a + TAU * 2) % TAU;
          if ((q - a + TAU * 2) % TAU < w) i = k;
        }
        sand(o, x, y, i, sd);
        o.h += pit(x, y) + sm(0, 0.13, j) * 0.13;
        const cut = sm(0.045, 0.02, j);
        o.r *= 1 - cut * 0.88;
        o.g *= 1 - cut * 0.92;
        o.b *= 1 - cut * 0.92;
      },
    });
  },

  // Trozo del divisor: una de sus tres cuñas, con las dos caras de rotura todavía al rojo
  h_chunk(g, rnd, lw, v) {
    const P = [[-0.95, 0.1], [-0.6, -0.55], [-0.05, -0.86], [0.55, -0.7], [0.92, -0.18], [0.42, 0.3], [0.08, 0.86], [-0.36, 0.42]];
    for (const q of P) for (let k = 0; k < 2; k++) q[k] += (rnd() - 0.5) * 0.12;
    const sd = 1 + ((rnd() * 900) | 0);
    const inside = polygon(P);
    stone(g, {
      inside, dome: 0.6, bump: 1.4, gloss: 30, amb: 0.36, rim: [255, 220, 180],
      at(x, y, o) {
        sand(o, x, y, v % 3, sd);
        const d = sides(P, x, y, 4, 8) + (fbm(x * 7, y * 7, sd) - 0.5) * 0.12;
        o.e = sm(0.24, 0.05, d);
        fire(o, sm(0.16, 0, d));
      },
    });
  },

  // ENERGÍA: geoda partida. Roca oscura con una bolsa de cristales cian encendidos y grietas por las
  // que la carga llega hasta el borde
  h_energy(g, rnd) {
    const sd = 1 + ((rnd() * 900) | 0);
    const S = seedsOf(rnd, 40, 0.62);
    const V = Array.from({ length: 5 }, (_, i) => ((i + rnd() * 0.6) / 5) * TAU);
    const pit = craters(rnd, 5, 0.07, 0.16);
    const mouth = outline(rnd, [0.16, 0.12, 0.08], 0.1, 1, 0.84, 26);
    stone(g, {
      edge: outline(rnd, [0.09, 0.08, 0.05], 0.09, 1, 0.95, 36), dome: 0.9, bump: 1.4, gloss: 16, amb: 0.32, rim: [170, 226, 255],
      at(x, y, o) {
        const n = fbm(x * 8, y * 8, sd);
        const w = fbm(x * 3, y * 3, sd + 4);
        const r = Math.hypot(x, y);
        const q = Math.atan2(y, x);
        const m = mouth(q) * 0.56 + (w - 0.5) * 0.12 - r; // + dentro de la bolsa
        o.h = pit(x, y) + n * 0.12 + w * 0.12;
        mixTo(o, [98, 104, 122], [38, 42, 56], n * 0.8 + w * 0.3);
        o.s = 0.15;
        const rim = sm(-0.1, -0.02, m) * sm(0.05, 0, m); // costra de ágata en bandas
        if (rim > 0) {
          const b = 0.5 + 0.5 * Math.sin(m * 190);
          o.r += (150 + b * 70 - o.r) * rim;
          o.g += (178 + b * 60 - o.g) * rim;
          o.b += (192 + b * 50 - o.b) * rim;
          o.h -= rim * 0.02;
        }
        if (m > 0) { // cristales: cada celda, una punta con su cara
          const [d, j, i] = cell(S, x, y);
          const a = Math.atan2(y - S[i][1], x - S[i][0]);
          const f = Math.floor(((a + S[i][3]) / TAU) * 6 + 12);
          const t = ((f + 0.5) / 6) * TAU - S[i][3];
          const k = sm(0, 0.06, m);
          o.h = o.h * (1 - k) - sm(0, 0.3, m) * 0.12 + k * Math.max(0, 0.1 - d) * 0.9;
          o.tx = Math.cos(t) * 0.75 * k;
          o.ty = Math.sin(t) * 0.75 * k;
          mixTo(o, [58, 176, 204], [14, 66, 96], hash(f, i));
          o.s = 0.95;
          o.e = Math.min(0.8, 0.12 + sm(0.02, 0.45, m) * 0.55 + sm(0.02, 0, j) * 0.2);
          const l = hash(f, i + 3);
          o.er = 40 + 150 * l;
          o.eg = 170 + 80 * l;
          o.eb = 225 + 30 * l;
          return;
        }
        for (const c of V) { // grietas cargadas
          const e = Math.abs(Math.sin(q - c + (fbm(r * 6, c * 3, sd) - 0.5) * 0.7)) * r;
          if (Math.cos(q - c) < 0) continue;
          const z = sm(0.028, 0.004, e) * sm(1, 0.7, r);
          if (z > o.e) {
            o.e = z;
            o.er = 90 + 130 * z;
            o.eg = 210 + 40 * z;
            o.eb = 255;
          }
          o.h -= sm(0.05, 0, e) * 0.05;
        }
      },
    });
  },
});

for (const id in METEOR) METEOR[id] = named(id, METEOR[id]);

// ─── LO QUE SIGUE VIVO ─── (igual para todas las variantes: va por el centro o por fuera)
const embers = (g, u, n, { c = '#ffb35c', r = 0.045, from = 0.7, len = 0.75, t = 1 } = {}) => {
  for (let i = 0; i < n; i++) { // pavesas que se desprenden girando
    const p = fr(u * t + hash(i, 3));
    const q = hash(i) * TAU + p * 0.8;
    const d = from + p * len * (0.5 + hash(i, 5) * 0.5);
    glow(g, c, Math.cos(q) * d, Math.sin(q) * d, r * 2.2 * (1 - p * 0.6), (1 - p) * Math.min(1, p * 8));
  }
};
export const METEOR_LIFE = {
  h_pebble: { box: [-0.71, -1.13, 1.1, 1.03], T: 1.8, draw(g, u) {
    glow(g, '#ff8a3c', 0, 0, 0.8, 0.14 + 0.08 * sin(u, 2));
    embers(g, u, 12, { r: 0.026, len: 0.6 });
  } },
  h_iron: { box: [-1.27, -1.24, 1.28, 1.25], T: 2.4, draw(g, u) {
    for (let i = 0; i < 46; i++) { // limaduras que siguen el campo de polo a polo
      const p = fr(u + hash(i, 3));
      const q = 0.3 + p * (Math.PI - 0.6);
      const k = 0.78 + hash(i) * 0.3;
      const s = i % 2 ? 1 : -1;
      g.save();
      g.rotate(0.5);
      disc(g, i % 3 ? '#aab6cc' : '#eef3ff', Math.cos(q) * 1.04 * k, s * (0.46 * k + Math.sin(q) * 0.6 * k), 0.008 + 0.011 * hash(i, 5), Math.sin(p * Math.PI));
      g.restore();
    }
    const p = fr(u);
    glow(g, '#ffffff', -0.5 + p, -0.4 + p * 0.7, 0.2, 0.35 * Math.sin(p * Math.PI));
  } },
  h_pallasite: { box: [-0.85, -0.88, 0.91, 0.82], T: 2.4, draw(g, u) {
    glow(g, '#ffb52e', 0, 0, 1.05, 0.14 + 0.12 * sin(u, 1));
    for (let i = 0; i < 6; i++) { // destellos de gema en gema
      const k = Math.max(0, sin(u, 1, i / 6)) ** 8;
      if (k < 0.03) continue;
      const q = i * 2.4;
      const d = 0.2 + hash(i) * 0.5;
      const x = Math.cos(q) * d;
      const y = Math.sin(q) * d;
      glow(g, '#fff6b0', x, y, 0.3 * k, k);
      g.beginPath();
      g.moveTo(x - 0.22 * k, y); g.lineTo(x + 0.22 * k, y);
      g.moveTo(x, y - 0.22 * k); g.lineTo(x, y + 0.22 * k);
      wire(g, '#ffffff', 0.025, k);
    }
  } },
  h_carbon: { box: [-1, -1.3, 1.36, 1.25], T: 2.4, draw(g, u) {
    for (let i = 0; i < 10; i++) { // hollín
      const p = fr(u + i / 10);
      const q = hash(i) * TAU;
      const d = 0.75 + p * 0.42;
      disc(g, i % 2 ? '#2c2834' : '#443e50', Math.cos(q + p * 0.5) * d, Math.sin(q + p * 0.5) * d, 0.1 + 0.16 * p, 0.5 * (1 - p) * Math.min(1, p * 5));
    }
    glow(g, '#ff6a2a', 0, 0, 0.95, 0.24 + 0.2 * sin(u, 2));
    embers(g, u, 6, { c: '#ff7a2e', r: 0.035, len: 0.45 });
  } },
  h_comet: { box: [-1.13, -1.18, 1.21, 1.43], T: 2, draw(g, u) {
    for (const [q, s] of [[-2.3, 1], [-0.55, 0.8], [1.7, 0.9]]) vent(g, u, Math.cos(q) * 0.75, Math.sin(q) * 0.72, q, { c: '#bfe9ff', n: 5, len: 0.85 * s, r: 0.2 * s, spread: 0.25, k: 0.6 });
    glow(g, '#5cc8ff', 0, 0, 0.8, 0.2 + 0.14 * sin(u, 1));
    for (let i = 0; i < 5; i++) {
      const k = Math.max(0, sin(u, 1, i / 5)) ** 8;
      glow(g, '#ffffff', Math.cos(i * 2.4) * 0.5, Math.sin(i * 2.4) * 0.45, 0.22 * k, k);
    }
  } },
  h_magma: { box: [-0.98, -1.27, 1.25, 0.98], T: 2, draw(g, u) {
    LAKES.forEach(([x, y, r], i) => { // la lava se aviva en los lagos y revienta en salpicaduras
      glow(g, '#ff8a2c', x, y, r * 1.8, 0.4 + 0.25 * sin(u, 2, i / 3));
      glow(g, '#fff0c4', x + (hash(i) - 0.5) * r * 0.6, y, r * 0.5, 0.35 + 0.35 * sin(u, 3, i / 3));
      for (let k = 0; k < 4; k++) {
        const p = fr(u * 2 + i / 3 + k * 0.02);
        const q = -1.6 + (hash(i, k) - 0.5) * 2;
        disc(g, '#ffc06a', x + Math.cos(q) * p * 0.3, y + Math.sin(q) * p * 0.3 + p * p * 0.2, 0.016 * (1 - p), 1 - p);
      }
    });
    for (let i = 0; i < 3; i++) drip(g, u, Math.cos(i * 2.1 + 0.3) * 0.84, Math.sin(i * 2.1 + 0.3) * 0.84, i * 2.1 + 0.3, { c: '#ff7a1c', hi: '#ffe0a0', n: 3, len: 0.42, r: 0.042 });
    embers(g, u, 9, { len: 0.5, r: 0.028 });
  } },
  h_binary: { box: [-1.13, -0.83, 1.18, 0.82], T: 1.4, draw(g, u) {
    const k = 0.5 + 0.5 * sin(u, 2);
    glow(g, '#ff8a2c', 0.16, -0.02, 0.5 + 0.12 * k, 0.75);
    glow(g, '#fff3d0', 0.16, -0.02, 0.2, 0.95);
    for (let i = 0; i < 3; i++) { // filamentos del puente
      g.beginPath();
      for (let j = 0; j <= 8; j++) g.lineTo(-0.08 + j * 0.06, -0.02 + 0.15 * Math.sin((j / 8) * Math.PI) * sin(u, 1 + i, j * 0.12 + i / 3));
      wire(g, i ? '#ffc27a' : '#ffffff', 0.03, 0.9);
    }
    for (let i = 0; i < 8; i++) { // escombros en ocho alrededor de los dos
      const p = (u + i / 8) * TAU;
      const x = 1.08 * Math.sin(p) + 0.03;
      const y = 0.72 * Math.sin(p) * Math.cos(p);
      if (Math.abs(x) < 0.2) continue;
      disc(g, '#c9b8a4', x, y + 0.5 * Math.cos(p), 0.035 + 0.02 * hash(i));
    }
  } },
  h_bolide: { box: [-1.18, -1.24, 1.21, 1.18], T: 1.5, draw(g, u) {
    glow(g, '#ff7a1c', 0, 0, 1.15, 0.3 + 0.2 * sin(u, 2));
    for (let i = 0; i < 22; i++) { // corona de fuego que lame el contorno
      const q = (i / 22) * TAU;
      const p = fr(u * 2 + hash(i));
      const d = 0.88 + p * 0.3;
      glow(g, p < 0.25 ? '#ffb45a' : '#ff5a14', Math.cos(q + p * 0.35) * d, Math.sin(q + p * 0.35) * d, 0.17 * (1 - p * 0.4), 0.7 * (1 - p) * Math.min(1, p * 6));
    }
    embers(g, u, 10, { from: 0.85, len: 0.5, r: 0.05 });
  } },
};
