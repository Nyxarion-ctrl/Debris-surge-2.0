// METEOROS · rocas de otros mundos que la Costura deja caer sobre la Tierra
//
// Cada una es un mineral distinto con relieve de verdad (art/stone.js) y silueta propia; lo que en
// ella arde, gotea o chispea va en su tira viva (METEOR_LIFE, art/live.js). Todas comparten la estela
// de entrada (renderer.js), que es lo que avisa: va recta hacia el planeta.
//   pebble    condrita: racimo de esferas minerales, algunas aún incandescentes
//   iron      hierro cristalizado en terrazas cúbicas con reflejos de color; está imantado
//   pallasite gemas de ámbar y olivino encajadas en una red de metal
//   carbon    carbón de estrella: negro, se deshace en láminas y humea
//   comet     hielo tallado con luz azul en el fondo de las grietas y chorros de vapor
//   magma     placas de basalto flotando sobre lava viva
//   binary    dos cuerpos atados por un puente de plasma
//   bolide    el gigante: costra de vidrio negro agrietada con el interior al blanco
// Los tamaños (pequeño · mediano · grande) los da hazardfx.js por clase sobre cada diseño.
import { TAU, circle, radial } from './kit.js';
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

function path(g, pts) {
  const n = pts.length / 2;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = i % n;
    const b = (i + 1) % n;
    const mx = (pts[a * 2] + pts[b * 2]) / 2;
    const my = (pts[a * 2 + 1] + pts[b * 2 + 1]) / 2;
    if (i === 0) g.moveTo(mx, my);
    else g.quadraticCurveTo(pts[a * 2], pts[a * 2 + 1], mx, my);
  }
  g.closePath();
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
    const S = seedsOf(rnd, 15, 0.8);
    const R = S.map((s) => 0.2 + s[2] * 0.12);
    const T = [[214, 200, 178], [128, 140, 158], [176, 104, 66], [232, 222, 204], [96, 88, 84]];
    const far = (x, y) => {
      let m = -1;
      for (let i = 0; i < S.length; i++) m = Math.max(m, R[i] - Math.hypot(x - S[i][0], y - S[i][1]));
      return m;
    };
    stone(g, {
      inside: far, dome: 0.35, bump: 1.7, gloss: 26,
      at(x, y, o) {
        const [d, , i] = cell(S, x, y);
        const k = d / R[i];
        const n = fbm(x * 7, y * 7, i + 3);
        o.h = R[i] * Math.sqrt(Math.max(0, 1 - k * k)) + n * 0.03;
        mixTo(o, T[i % 5], [40, 34, 32], sm(0.75, 1.1, k) * 0.7 + n * 0.25);
        o.s = 0.55;
        if (i % 5 === 1) { // cóndrulo aún fundido
          o.e = sm(0.95, 0.2, k) * 0.92;
          fire(o, 1 - k * 0.8);
        }
      },
    });
  },

  h_iron(g, rnd) {
    // cubos encajados que crecieron en terrazas, girados apenas entre sí
    const B = Array.from({ length: 7 }, (_, i) => {
      const q = i ? (i / 6) * TAU + rnd() * 0.5 : 0;
      const d = i ? 0.42 + rnd() * 0.12 : 0;
      return [Math.cos(q) * d, Math.sin(q) * d, i ? 0.24 + rnd() * 0.12 : 0.5, 0.35 + rnd() * 0.25 + (i % 2) * 0.785, rnd()];
    });
    const pick = [0, 0, 0];
    const box = (x, y) => {
      pick[0] = -1;
      B.forEach(([bx, by, s, a, h], i) => {
        const u = Math.abs((x - bx) * Math.cos(a) + (y - by) * Math.sin(a));
        const v = Math.abs((y - by) * Math.cos(a) - (x - bx) * Math.sin(a));
        const e = s - Math.max(u, v);
        if (e > 0 && (pick[0] < 0 || h + e * 0.6 > pick[2])) {
          pick[0] = e;
          pick[1] = i;
          pick[2] = h + e * 0.6;
        }
      });
      return pick[0];
    };
    const TINT = [[92, 104, 128], [150, 118, 62], [126, 70, 92], [58, 86, 142], [112, 122, 140]];
    stone(g, {
      inside: box, dome: 0, bump: 1, gloss: 26, amb: 0.46, rim: [230, 240, 255],
      at(x, y, o) {
        const e = box(x, y);
        const i = pick[1];
        const st = e * 8.5;
        const f = st - Math.floor(st);
        o.h = Math.floor(st) * 0.045 + sm(0.62, 1, f) * 0.045 + pick[2] * 0.16; // escalones
        const a = TINT[(Math.floor(st) + i) % 5];
        mixTo(o, a, [190, 200, 220], noise(x * 26, y * 5, 5) * 0.3);
        o.s = 0.6;
        o.tx = (B[i][4] - 0.35) * 0.7;
        o.ty = (hash(i, 5) - 0.35) * 0.7;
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
    glow(g, '#f97316', 0, 0, 1.5, 0.5);
    const S = seedsOf(rnd, 13, 0.95);
    const sd = 1 + ((rnd() * 900) | 0);
    stone(g, {
      edge: outline(rnd, [0.09, 0.07, 0.04], 0.07, 1, 0.95), dome: 0.7, bump: 1.4, gloss: 30, amb: 0.34, rim: [255, 170, 110],
      at(x, y, o) {
        const w = fbm(x * 3.2, y * 3.2, sd);
        const [, j, i] = cell(S, x + (w - 0.5) * 0.24, y + (w - 0.5) * 0.2);
        let lake = 0;
        for (const [lx, ly, r] of LAKES) lake = Math.max(lake, sm(r * 1.15, r * 0.8, Math.hypot(x - lx, y - ly)));
        const crust = sm(0.05, 0.12, j) * (1 - lake);
        const v = fbm(x * 10, y * 10, sd + 3);
        o.h = crust * (0.09 + S[i][2] * 0.05) + v * 0.05 * crust;
        mixTo(o, [78, 66, 62], [34, 26, 28], v * 0.7 + S[i][2] * 0.3);
        o.s = 0.25;
        o.e = 1 - crust;
        fire(o, sm(0.1, 0, j) * 0.75 + lake * 0.55 * (0.5 + w));
        if (crust > 0.9 && j < 0.2) { // el canto de la placa aún se enfría
          o.e = sm(0.2, 0.12, j) * 0.5;
          fire(o, 0.05);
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

// Pizarra azul de la geoda (meteoro de energía)
function slate(g, rnd, edge) {
  const sd = 1 + ((rnd() * 900) | 0);
  const pit = craters(rnd, 3, 0.08, 0.14);
  stone(g, {
    edge, dome: 0.85, bump: 1.3, gloss: 24, amb: 0.34, rim: [180, 220, 255],
    at(x, y, o) {
      const n = fbm(x * 4, y * 4, sd);
      o.h = n * 0.2 + pit(x, y);
      mixTo(o, [126, 150, 196], [44, 58, 92], n);
      o.s = 0.35;
    },
  });
}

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

  // ENERGÍA: geoda. Roca azul noche partida que deja ver una bolsa de cristales cian, con vetas
  // que llevan la carga hasta el borde y puntas de cristal que asoman fuera
  h_energy(g, rnd) {
    const p = shape(rnd, 30, [0.07, 0.06], 0.06, 1, 1);
    const crystal = (x, y, q, L, w) => {
      g.save();
      g.translate(x, y);
      g.rotate(q);
      for (const [k, c] of [[-1, '#e6fdff'], [1, '#22b8d6']]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, k * w);
        g.lineTo(L * 0.68, k * w);
        g.lineTo(L, 0);
        g.closePath();
        g.fillStyle = c;
        g.fill();
      }
      g.strokeStyle = 'rgba(8,47,73,.75)';
      g.lineWidth = 0.025;
      g.strokeRect(0, -w, L * 0.68, w * 2);
      g.restore();
    };
    // puntas que asoman por fuera (tapadas en la base por la roca)
    for (let i = 0; i < 3; i++) {
      const q = 0.4 + i * 2.09;
      const e = reach(p, q);
      for (const j of [-0.17, 0.15]) crystal(Math.cos(q + j) * (e - 0.12), Math.sin(q + j) * (e - 0.12), q + j * 1.8, j < 0 ? 0.36 : 0.27, 0.08);
    }
    slate(g, rnd, (q) => reach(p, q));
    g.lineCap = g.lineJoin = 'round';
    // vetas: surco oscuro, cian y corazón claro
    for (const [c, w] of [['rgba(4,12,26,.8)', 0.15], ['#0891b2', 0.085], ['#a5f3fc', 0.035]]) {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const q = 0.4 + i * 2.09;
        g.moveTo(Math.cos(q) * 0.3, Math.sin(q) * 0.3);
        g.lineTo(Math.cos(q + 0.17) * 0.55, Math.sin(q + 0.17) * 0.55);
        g.lineTo(Math.cos(q - 0.08) * 0.7, Math.sin(q - 0.08) * 0.7);
        g.lineTo(Math.cos(q) * reach(p, q) * 0.95, Math.sin(q) * reach(p, q) * 0.95);
      }
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
    // boca de la geoda: costra de ágata en bandas y el hueco
    const m = shape(rnd, 12, [0.13, 0.1], 0.16, 1, 0.84);
    for (const [k, c] of [[0.58, '#0a1322'], [0.53, '#e0f2fe'], [0.48, '#38a3bd'], [0.44, '#062b3d']]) {
      path(g, m.map((u) => u * k));
      g.fillStyle = c;
      g.fill();
    }
    const n = 7;
    for (let i = 0; i < n; i++) {
      const q = (i / n) * TAU + rnd() * 0.3;
      crystal(Math.cos(q) * 0.4, Math.sin(q) * 0.38, q + Math.PI + (rnd() - 0.5) * 0.5, 0.27 + rnd() * 0.12, 0.075);
    }
    circle(g, 0, 0, 0.3);
    g.fillStyle = radial(g, 0, 0, 0.3, [[0, 'rgba(236,254,255,.95)'], [0.4, 'rgba(103,232,249,.5)'], [1, 'rgba(34,211,238,0)']]);
    g.fill();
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
  h_pebble: { box: [-0.73, -1.16, 1.13, 1.03], T: 1.8, draw(g, u) {
    glow(g, '#ff9a3c', 0, 0, 0.7, 0.16 + 0.12 * sin(u, 2));
    embers(g, u, 9, { r: 0.04, len: 0.6 });
  } },
  h_iron: { box: [-1.24, -1.24, 1.25, 1.25], T: 2, draw(g, u) {
    for (const s of [1, -1]) for (const [k, w] of [[1, 0.05], [0.72, 0.035]]) { // líneas de campo
      g.save();
      g.rotate(0.5);
      g.scale(1, s);
      g.setLineDash([0.16, 0.12]);
      g.lineDashOffset = -u * 0.28 * 3;
      g.beginPath();
      g.ellipse(0, 0.5 * k, 1.04 * k, 0.6 * k, 0, 0.35, Math.PI - 0.35);
      wire(g, '#9cc4ff', w, 0.55 + 0.25 * sin(u, 1, k));
      g.restore();
    }
    for (let i = 0; i < 7; i++) { // limaduras que siguen el campo
      const p = fr(u + i / 7);
      const q = 0.35 + p * (Math.PI - 0.7);
      const s = i % 2 ? 1 : -1;
      g.save();
      g.rotate(0.5);
      disc(g, '#e8f0ff', Math.cos(q) * 1.04, s * (0.5 + Math.sin(q) * 0.6), 0.045, Math.sin(p * Math.PI));
      g.restore();
    }
    const p = fr(u);
    glow(g, '#ffffff', -0.5 + p, -0.4 + p * 0.7, 0.3, 0.55 * Math.sin(p * Math.PI));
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
    LAKES.forEach(([x, y, r], i) => { // la lava hierve en los lagos
      glow(g, '#ffb03c', x, y, r * 2, 0.55 + 0.35 * sin(u, 2, i / 3));
      const p = fr(u * 2 + i / 3);
      disc(g, '#fff3c4', x + (hash(i) - 0.5) * r, y, r * 0.5 * p, (1 - p) * 0.95);
      circle(g, x + (hash(i) - 0.5) * r, y, r * 0.5 * p);
      wire(g, '#ff7a1c', 0.03, 1 - p);
    });
    for (let i = 0; i < 3; i++) drip(g, u, Math.cos(i * 2.1 + 0.3) * 0.82, Math.sin(i * 2.1 + 0.3) * 0.82, i * 2.1 + 0.3, { c: '#ff8a1c', hi: '#fff0b0', n: 2, len: 0.42, r: 0.1 });
    embers(g, u, 5, { len: 0.5 });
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
