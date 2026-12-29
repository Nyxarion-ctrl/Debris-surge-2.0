// EFECTOS DE CADA NAVE · piezas horneadas (2189)
//
// El pulso, la habilidad, el campo, la captura de chatarra y la destrucción de una nave salen del
// mismo juego de piezas, dibujadas con el lenguaje de su casco: si el Titan es de planchas de oro,
// su onda también. Cada pieza se dibuja UNA vez con todo su detalle, en un círculo de radio 1, y
// en partida es una sola imagen girada y escalada. Igual en PC y en celular.
//   wave   frente de la onda (de fuera)      core   capa interior, gira al revés
//   mark   marco de captura alrededor de una pieza
//   beam   haz de la toma a la pieza (x: 0 toma → 1 pieza)
import { baked } from '../../core/baked.js';
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, light, edge, wire, hexes } from './tech.js';

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const IMG = baked(new Map());
const UNIT = [-1, -1, 2, 2];
// px: tamaño en pantalla de una unidad (en escalones del 25 %, siempre hacia arriba)
export function fxImg(name, c, px, paint, box = UNIT) {
  const P = Math.min(TOUCH ? 200 : 300, Math.ceil(24 * 1.25 ** Math.ceil(Math.log(Math.max(24, px) / 24) / Math.log(1.25) - 1e-6)));
  const key = `${name}${c.a}${c.b}${P}`;
  let cv = IMG.get(key);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: Math.ceil(box[2] * P), height: Math.ceil(box[3] * P) });
  const g = cv.getContext('2d');
  g.setTransform(P, 0, 0, P, -box[0] * P, -box[1] * P);
  g.lineJoin = 'round';
  paint(g, c);
  if (IMG.size > 48) IMG.clear();
  IMG.set(key, cv);
  return cv;
}
// pega la pieza en (x, y) con radio R y giro rot. M: matriz del mundo (queda puesta al salir)
export function stamp(ctx, M, img, x, y, R, rot = 0, sy = 1) {
  const co = Math.cos(rot) * R;
  const si = Math.sin(rot) * R;
  ctx.transform(co, si, -si * sy, co * sy, x, y);
  ctx.drawImage(img, -1, -1, 2, 2);
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
}
export const scaleOf = (M) => Math.hypot(M.a, M.b);

// ─── Trazos de apoyo ───
const at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
const ray = (a, r0, r1) => [...at(r0, a), ...at(r1, a)];
const spin = (g, n, f, a0 = 0) => {
  for (let i = 0; i < n; i++) {
    g.save();
    g.rotate(a0 + (i / n) * TAU);
    f(i);
    g.restore();
  }
};
const band = (g, r0, r1, a0, a1) => {
  g.beginPath();
  g.arc(0, 0, r1, a0, a1);
  g.arc(0, 0, r0, a1, a0, true);
  g.closePath();
};
const hexP = (x, y, r, k = 0) => Array.from({ length: 12 }, (_, i) => (i % 2 ? y + Math.cos(((i >> 1) / 6) * TAU + k) * r : x + Math.sin(((i >> 1) / 6) * TAU + k) * r));
const white = (c, k = 0.5) => mix(c, '#ffffff', k);
// aro de energía que se difumina hacia dentro (el «aire» empujado por la onda)
const wash = (g, col, r0, r1, al) => {
  g.beginPath();
  g.arc(0, 0, r1, 0, TAU);
  const q = g.createRadialGradient(0, 0, r0, 0, 0, r1);
  q.addColorStop(0, rgba(col, 0));
  q.addColorStop(1, rgba(col, al));
  g.fillStyle = q;
  g.fill();
};
// azar fijo (el mismo dibujo siempre)
const R1 = (i, s = 1) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const zig = (g, r, n, amp, seed) => {
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const k = i % n;
    const rr = r + ((k % 2 ? 1 : -1) * 0.5 + (R1(k, seed) - 0.5)) * amp;
    const [x, y] = at(rr, (i / n) * TAU);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
};
const barbs = (g, n, r0, len, seed) => {
  g.beginPath();
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + R1(i, seed) * 0.3;
    let r = r0;
    g.moveTo(...at(r, a));
    for (let k = 0; k < 3; k++) {
      r += len / 3;
      a += (R1(i * 3 + k, seed) - 0.5) * 0.22;
      g.lineTo(...at(r, a));
    }
  }
};
const cut = (g, col, w, a) => {
  g.strokeStyle = rgba(col, a);
  g.lineWidth = w;
  g.stroke();
};

// Aurora: el espectro, de fuera adentro · Seraph: pluma (raíz en r0, punta en r1, sobre el eje x)
const RAIN = ['#f87171', '#fbbf24', '#4ade80', '#22d3ee', '#818cf8', '#e879f9'];
const plume = (g, r0, r1, w, col, lean = 0) => {
  g.beginPath();
  g.moveTo(r0, 0);
  g.bezierCurveTo(r0 + (r1 - r0) * 0.3, -w, r1 - (r1 - r0) * 0.2, -w + lean, r1, lean);
  g.bezierCurveTo(r1 - (r1 - r0) * 0.25, w * 0.9 + lean, r0 + (r1 - r0) * 0.35, w * 0.9, r0, 0);
  g.fillStyle = col;
  g.fill();
};
// ═══ ONDA: frente ═══
const WAVE = {
  // RECON · el diapasón: tres frentes de sonido, regla de medida y cuatro horquillas
  recon(g, c) {
    wash(g, c.b, 0.45, 0.88, 0.3);
    light(g, c.b, 0.02, (q) => q.arc(0, 0, 0.88, 0, TAU));
    for (const [r, a] of [[0.8, 0.6], [0.71, 0.34], [0.61, 0.16]]) {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      cut(g, white(c.b, 0.3), 0.012, a);
    }
    wire(g, Array.from({ length: 72 }, (_, i) => ray((i / 72) * TAU, 0.9, i % 6 ? 0.92 : 0.955)), white(c.a, 0.3), 0.008, 0.9);
    spin(g, 4, () => {
      for (const s of [-1, 1]) {
        poly(g, [0.83, s * 0.05, 0.97, s * 0.06, 0.985, s * 0.1, 0.84, s * 0.115]);
        g.fillStyle = lin(g, 0.83, 0, 0.98, 0, [[0, rgba(c.a, 0.15)], [1, '#f8fafc']]);
        g.fill();
      }
    }, TAU / 8);
  },
  // CHRONO · el bastión: cuatro escudos de cristal con sus glifos y dientes
  chrono(g, c) {
    wash(g, c.b, 0.5, 0.92, 0.22);
    spin(g, 4, () => {
      const h = 0.62;
      band(g, 0.79, 0.93, -h, h);
      g.fillStyle = lin(g, 0.79, 0, 0.93, 0, [[0, rgba(c.a, 0.1)], [1, rgba(white(c.b, 0.4), 0.5)]]);
      g.fill();
      light(g, c.b, 0.014, (q) => q.arc(0, 0, 0.93, -h, h));
      light(g, c.a, 0.008, (q) => q.arc(0, 0, 0.79, -h, h));
      wire(g, [ray(-h, 0.79, 0.93), ray(h, 0.79, 0.93), ray(-0.33, 0.79, 0.93), ray(0.33, 0.79, 0.93)], white(c.b, 0.5), 0.01, 0.8);
      for (const k of [-0.16, 0, 0.16]) {
        const [x, y] = at(0.86, k);
        poly(g, [x - 0.03, y, x, y - 0.03, x + 0.03, y, x, y + 0.03]);
        g.fillStyle = k ? c.b : '#ffffff';
        g.fill();
      }
      for (const k of [-0.48, -0.16, 0.16, 0.48]) {
        poly(g, [...at(0.945, k - 0.035), ...at(0.985, k - 0.018), ...at(0.985, k + 0.018), ...at(0.945, k + 0.035)]);
        g.fillStyle = rgba(c.a, 0.8);
        g.fill();
      }
    });
  },
  // TITAN · blindaje: dieciocho planchas de oro empujadas por el calor del reactor
  titan(g, c) {
    wash(g, c.b, 0.42, 0.84, 0.45);
    spin(g, 18, (i) => {
      const h = 0.162;
      poly(g, [...at(0.8, -h), ...at(0.93, -h), ...at(0.955, -h * 0.8), ...at(0.955, h * 0.8), ...at(0.93, h), ...at(0.8, h)]);
      g.fillStyle = lin(g, 0.8, 0, 0.95, 0, [[0, mix(c.b, '#3b1d04', 0.55)], [0.5, c.a], [1, '#fff7d6']]);
      g.fill();
      edge(g, 0.008, 0.7);
      wire(g, [[...at(0.845, -h * 0.5), ...at(0.89, 0), ...at(0.845, h * 0.5)]], i % 3 ? '#4a2d08' : '#ffffff', 0.014, 0.85);
    });
    light(g, c.flame ?? c.b, 0.02, (q) => q.arc(0, 0, 0.785, 0, TAU));
  },
  // PHANTOM · el camuflaje: teselas que se encienden y dejan huecos, con un filo limpio
  phantom(g, c) {
    g.save();
    band(g, 0.6, 0.93, 0, TAU);
    g.clip();
    const r = 0.062;
    for (let j = 0, y = -1; y < 1; j++, y += r * 1.5) {
      for (let x = -1 + (j % 2 ? r * 0.866 : 0), i = 0; x < 1; x += r * 1.732, i++) {
        const d = Math.hypot(x, y);
        const k = (d - 0.58) / 0.34;
        if (k < 0 || k > 1.1 || R1(i * 31 + j, 3) > 0.35 + k * 0.6) continue;
        poly(g, hexP(x, y, r * 0.86));
        g.fillStyle = rgba(R1(i + j * 17, 5) > 0.8 ? c.a : c.b, 0.08 + 0.3 * k);
        g.fill();
        cut(g, c.b, 0.006, 0.2 + 0.6 * k);
      }
    }
    g.restore();
    light(g, c.b, 0.01, (q) => q.arc(0, 0, 0.93, 0, TAU));
    wire(g, Array.from({ length: 12 }, (_, i) => [...at(0.95, (i / 12) * TAU), ...at(0.985, (i / 12) * TAU + 0.05), ...at(0.95, (i / 12) * TAU + 0.1)]), c.a, 0.01, 0.8);
  },
  // TEMPEST · frente de rayo con raíces hacia fuera (tres dibujos: crepita al alternarlos)
  volt: [1, 2, 3].map((s) => (g, c) => {
    wash(g, c.a, 0.5, 0.86, 0.3);
    zig(g, 0.84, 58, 0.07, s);
    cut(g, c.a, 0.05, 0.22);
    cut(g, c.b, 0.02, 0.75);
    cut(g, '#ffffff', 0.008, 1);
    barbs(g, 14, 0.85, 0.14, s + 7);
    cut(g, c.a, 0.02, 0.4);
    cut(g, '#ffffff', 0.007, 0.95);
    spin(g, 6, () => {
      poly(g, [0.76, 0, 0.8, -0.03, 0.86, 0, 0.8, 0.03]);
      g.fillStyle = c.b;
      g.fill();
    });
  }),
  // MATRIARCH · panal que se abre: dos filas de celdas de vidrio, algunas de miel
  warden(g, c) {
    wash(g, c.a, 0.4, 0.86, 0.22);
    for (const [r, n, s, o] of [[0.86, 24, 0.105, 0], [0.685, 18, 0.1, 0.5]]) {
      for (let i = 0; i < n; i++) {
        const a = ((i + o) / n) * TAU;
        const [x, y] = at(r, a);
        const honey = R1(i, r) > 0.76;
        poly(g, hexP(x, y, s, -a));
        g.fillStyle = rad(g, x, y, s, [[0, rgba(honey ? c.b : c.a, honey ? 0.75 : 0.06)], [1, rgba(honey ? c.b : c.a, 0.38)]]);
        g.fill();
        cut(g, c.a, 0.03, 0.18);
        cut(g, white(honey ? c.b : c.a, 0.35), 0.009, r > 0.8 ? 0.95 : 0.55);
      }
    }
  },
  // NOVA · la flor: pétalos de vidrio solar que salen de la corona
  nova(g, c) {
    wash(g, c.b, 0.3, 0.66, 0.5);
    light(g, c.a, 0.018, (q) => q.arc(0, 0, 0.62, 0, TAU));
    spin(g, 16, (i) => {
      const big = !(i % 2);
      const [t, w] = big ? [0.985, 0.1] : [0.84, 0.065];
      for (const s of [-1, 1]) {
        poly(g, [0.65, 0, 0.72, s * w, t - 0.1, s * w * 0.7, t, 0]);
        g.fillStyle = lin(g, 0.65, 0, t, 0, s < 0 ? [[0, '#fff7dc'], [0.5, rgba(big ? c.a : c.b, 0.9)], [1, '#fffbeb']] : [[0, rgba(c.a, 0.8)], [0.6, rgba(c.b, 0.65)], [1, c.a]]);
        g.fill();
      }
      wire(g, [[0.67, 0, t - 0.02, 0]], '#ffffff', 0.008, 0.9);
    });
    wire(g, Array.from({ length: 48 }, (_, i) => ray((i / 48) * TAU, 0.565, i % 4 ? 0.585 : 0.6)), c.a, 0.008, 0.8);
  },
  // QUANTUM · la contención que cede: segmentos, juntas y cuatro anclas
  quantum(g, c) {
    wash(g, c.b, 0.45, 0.86, 0.32);
    spin(g, 16, () => {
      const h = 0.18;
      band(g, 0.82, 0.92, -h, h);
      g.fillStyle = lin(g, 0.82, 0, 0.92, 0, [[0, rgba(mix(c.a, '#1e1238', 0.4), 0.75)], [1, rgba(white(c.a, 0.6), 0.85)]]);
      g.fill();
      wire(g, [ray(-0.1, 0.9, 0.918), ray(-0.05, 0.9, 0.918), ray(0, 0.885, 0.918), ray(0.05, 0.9, 0.918), ray(0.1, 0.9, 0.918)], '#1a0f33', 0.007, 0.9);
    });
    light(g, c.b, 0.012, (q) => q.arc(0, 0, 0.81, 0, TAU));
    spin(g, 4, () => {
      poly(g, [0.785, -0.05, 0.81, -0.085, 0.93, -0.085, 0.965, -0.05, 0.965, 0.05, 0.93, 0.085, 0.81, 0.085, 0.785, 0.05]);
      g.fillStyle = lin(g, 0, -0.08, 0, 0.08, [[0, '#ffffff'], [0.5, '#a99bd6'], [1, '#2a1c4e']]);
      g.fill();
      edge(g, 0.01, 0.8);
      light(g, c.b, 0.022, (q) => {
        q.moveTo(0.84, 0);
        q.lineTo(0.91, 0);
      });
    });
  },
  // AURORA · refracción: la onda es un espectro que se abre y lo empuja un cerco de prismas tallados
  aurora(g, c) {
    RAIN.forEach((col, i) => {
      g.beginPath();
      g.arc(0, 0, 0.86 - i * 0.032, 0, TAU);
      cut(g, col, 0.034, 0.3 - i * 0.03);
    });
    wash(g, c.b, 0.3, 0.7, 0.14);
    spin(g, 18, (i) => {
      const w = i % 3 ? 0.055 : 0.085;
      const L = i % 3 ? 0.94 : 0.995;
      const q = i % 2 ? c.a : c.b;
      poly(g, [0.8, 0, 0.88, -w, L, 0]); // cara de la luz
      g.fillStyle = white(q, 0.55);
      g.fill();
      poly(g, [0.8, 0, L, 0, 0.88, w]); // cara en sombra
      g.fillStyle = mix(q, '#0b1030', 0.35);
      g.fill();
      wire(g, [[0.8, 0, 0.88, -w, L, 0, 0.88, w, 0.8, 0]], '#ffffff', 0.007, 0.85);
    });
    light(g, c.b, 0.011, (q) => q.arc(0, 0, 0.875, 0, TAU));
  },
  // SERAPH · alas que se abren: dos filas de plumas montadas sobre un aro con los siete sellos
  seraph(g, c) {
    wash(g, c.b, 0.35, 0.82, 0.2);
    spin(g, 42, (i) => plume(g, 0.76, i % 2 ? 0.94 : 0.985, 0.05, lin(g, 0.76, 0, 0.98, 0, [[0, '#fffbeb'], [0.55, rgba(c.a, 0.9)], [1, rgba(c.b, 0.75)]]), 0.03));
    spin(g, 42, () => plume(g, 0.72, 0.85, 0.036, rgba('#fffdf3', 0.85), 0.02), TAU / 84);
    light(g, c.a, 0.012, (q) => q.arc(0, 0, 0.745, 0, TAU));
    spin(g, 7, () => {
      poly(g, [0.68, 0, 0.745, -0.04, 0.81, 0, 0.745, 0.04]);
      g.fillStyle = c.b;
      g.fill();
      cut(g, '#ffffff', 0.011, 1);
    });
  },
};

// ═══ CAPA INTERIOR: gira al revés que el frente ═══
const CORE = {
  // barrido del sensor: cuña que se apaga y su filo
  recon(g, c) {
    for (let k = 0; k < 18; k++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 0.96, -(k + 1) * 0.062, -k * 0.062);
      g.fillStyle = rgba(c.a, 0.42 * (1 - k / 18) ** 1.7);
      g.fill();
    }
    light(g, c.a, 0.012, (q) => {
      q.moveTo(0.08, 0);
      q.lineTo(0.95, 0);
    });
    wire(g, [0.3, 0.5, 0.7, 0.9].map((r) => [...at(r, -0.05), ...at(r, 0.05)]), '#ffffff', 0.01, 0.9);
  },
  // los doce cristales de tiempo sobre dos aros partidos
  chrono(g, c) {
    light(g, c.a, 0.008, (q) => {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        q.moveTo(...at(0.93, a));
        q.arc(0, 0, 0.93, a, a + 1.6);
        q.moveTo(...at(0.7, a + 1));
        q.arc(0, 0, 0.7, a + 1, a + 2.4);
      }
    });
    spin(g, 12, (i) => {
      const w = i % 3 ? 0.032 : 0.052;
      poly(g, [0.72, 0, 0.81, -w, 0.91, 0, 0.81, w]);
      g.fillStyle = lin(g, 0.72, -w, 0.91, w, [[0, '#ffffff'], [0.5, i % 3 ? c.a : c.b], [1, rgba(i % 3 ? c.a : c.b, 0.3)]]);
      g.fill();
    });
  },
  // galones de carga que empujan hacia fuera por ocho raíles
  titan(g, c) {
    spin(g, 8, () => {
      wire(g, [[0.3, -0.07, 0.9, -0.07], [0.3, 0.07, 0.9, 0.07]], c.a, 0.01, 0.45);
      for (const [x, a] of [[0.42, 0.35], [0.6, 0.65], [0.78, 1]]) {
        poly(g, [x, -0.055, x + 0.05, 0, x, 0.055, x + 0.05, 0.055, x + 0.1, 0, x + 0.05, -0.055]);
        g.fillStyle = rgba(white(c.a, 0.35), a);
        g.fill();
      }
    });
  },
  // cuchillas en sierra que dejan una línea de fallo
  phantom(g, c) {
    spin(g, 3, () => {
      wire(g, [[...at(0.93, 0), ...at(0.93, 0.35), ...at(0.86, 0.4), ...at(0.92, 0.52), ...at(0.84, 0.6), ...at(0.92, 0.72), ...at(0.92, 1.25)]], c.b, 0.03, 0.16);
      wire(g, [[...at(0.93, 0), ...at(0.93, 0.35), ...at(0.86, 0.4), ...at(0.92, 0.52), ...at(0.84, 0.6), ...at(0.92, 0.72), ...at(0.92, 1.25)]], white(c.b, 0.4), 0.01, 0.95);
      g.beginPath();
      g.arc(0, 0, 0.76, 1.3, 1.95);
      cut(g, c.a, 0.008, 0.5);
    });
  },
  // seis rayos de la unidad, tallados
  volt(g, c) {
    spin(g, 6, () => {
      poly(g, [0.62, -0.02, 0.8, -0.1, 0.77, -0.02, 0.92, -0.04, 0.7, 0.1, 0.75, 0.02]);
      g.fillStyle = lin(g, 0.62, 0, 0.92, 0, [[0, rgba(c.b, 0.2)], [1, c.b]]);
      g.fill();
      cut(g, '#ffffff', 0.007, 0.8);
    });
    g.beginPath();
    g.arc(0, 0, 0.95, 0, TAU);
    cut(g, c.a, 0.008, 0.55);
  },
  // seis puntas de ataque en formación, unidas en hexágono
  warden(g, c) {
    const V = hexP(0, 0, 0.88);
    light(g, c.a, 0.009, (q) => {
      for (let i = 0; i < 12; i += 2) (i ? q.lineTo(V[i], V[i + 1]) : q.moveTo(V[i], V[i + 1]));
      q.closePath();
    });
    spin(g, 6, () => {
      poly(g, [0.985, 0, 0.84, -0.075, 0.87, 0, 0.84, 0.075]);
      g.fillStyle = lin(g, 0.84, -0.05, 0.98, 0.05, [[0, c.a], [1, '#ffffff']]);
      g.fill();
      edge(g, 0.008, 0.6);
    }, TAU / 12 + TAU / 6 / 2 - TAU / 12);
  },
  // heliostatos: doce espejos y los hilos de luz que cruzan
  nova(g, c) {
    const P = Array.from({ length: 12 }, (_, i) => at(0.9, (i / 12) * TAU));
    wire(g, P.map((p, i) => [...p, ...P[(i + 5) % 12]]), c.a, 0.007, 0.3);
    spin(g, 12, () => {
      poly(g, [0.83, 0, 0.9, -0.05, 0.97, 0, 0.9, 0.05]);
      g.fillStyle = lin(g, 0.83, -0.05, 0.97, 0.05, [[0, '#ffffff'], [0.5, c.a], [1, rgba(c.b, 0.6)]]);
      g.fill();
    });
  },
  // materia que cae: cinco brazos afilados
  quantum(g, c) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const p = (f, w) => at(0.18 + f * 0.76 + w, a - f * 2.1);
      const L = [];
      for (let k = 0; k <= 22; k++) L.push(...p(k / 22, 0.05 * Math.sin((k / 22) * Math.PI)));
      for (let k = 22; k >= 0; k--) L.push(...p(k / 22, -0.012));
      poly(g, L);
      g.fillStyle = rad(g, 0, 0, 0.95, [[0.15, rgba('#ffffff', 0.9)], [0.45, rgba(i % 2 ? c.a : c.b, 0.6)], [1, rgba(c.b, 0)]]);
      g.fill();
    }
  },
  // tres hojas de luz que salen blancas del centro y se parten en colores
  aurora(g) {
    spin(g, 3, () => {
      RAIN.forEach((col, i) => {
        const a = -0.27 + i * 0.09;
        poly(g, [0.08, 0, ...at(0.95, a), ...at(0.95, a + 0.09)]);
        g.fillStyle = rad(g, 0, 0, 0.95, [[0, 'rgba(255,255,255,.55)'], [0.4, rgba(col, 0.3)], [0.85, rgba(col, 0.55)], [1, rgba(col, 0)]]);
        g.fill();
      });
      wire(g, [[0.08, 0, ...at(0.93, -0.27)], [0.08, 0, ...at(0.93, 0.27)]], '#ffffff', 0.007, 0.5);
    });
  },
  // corona menor: rayos finos y siete estrellas enlazadas
  seraph(g, c) {
    const P = Array.from({ length: 7 }, (_, i) => at(0.8, (i / 7) * TAU));
    wire(g, P.map((p, i) => [...p, ...P[(i + 3) % 7]]), c.b, 0.007, 0.4);
    wire(g, Array.from({ length: 28 }, (_, i) => ray((i / 28) * TAU, 0.84, i % 2 ? 0.9 : 0.97)), c.a, 0.01, 0.7);
    light(g, c.a, 0.007, (q) => q.arc(0, 0, 0.8, 0, TAU));
    spin(g, 7, () => {
      poly(g, [0.7, 0, 0.785, -0.016, 0.8, -0.1, 0.815, -0.016, 0.9, 0, 0.815, 0.016, 0.8, 0.1, 0.785, 0.016]);
      g.fillStyle = '#fffbeb';
      g.fill();
    });
  },
};

// ═══ MARCO DE CAPTURA (radio 1 ≈ 2 veces la pieza) ═══
const corner = (g, c, n, r, h, w = 0.05) => light(g, c, w, (q) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    q.moveTo(...at(r, a - h));
    q.arc(0, 0, r, a - h, a + h);
  }
});
const MARK = {
  recon(g, c) { // mira de cuatro esquinas con su regla
    corner(g, c.a, 4, 0.82, 0.38);
    wire(g, Array.from({ length: 24 }, (_, i) => ray((i / 24) * TAU, 0.62, 0.68)), c.a, 0.03, 0.6);
  },
  chrono(g, c) { // doce cristales: el instante de la pieza
    spin(g, 12, (i) => {
      poly(g, [0.68, 0, 0.8, -0.06, 0.94, 0, 0.8, 0.06]);
      g.fillStyle = i % 3 ? rgba(c.a, 0.85) : c.b;
      g.fill();
    });
    g.beginPath();
    g.arc(0, 0, 0.6, 0.3, TAU - 0.3);
    cut(g, '#ffffff', 0.03, 0.7);
  },
  titan(g, c) { // cuatro mordazas de oro
    spin(g, 4, () => {
      poly(g, [0.6, -0.16, 0.92, -0.32, 0.98, -0.1, 0.8, 0, 0.98, 0.1, 0.92, 0.32, 0.6, 0.16, 0.7, 0]);
      g.fillStyle = lin(g, 0.6, -0.3, 0.98, 0.3, [[0, '#fff7d6'], [0.5, c.a], [1, mix(c.b, '#3b1d04', 0.5)]]);
      g.fill();
      edge(g, 0.035, 0.75);
    }, TAU / 8);
  },
  phantom(g, c) { // manto de teselas que la va cubriendo
    g.save();
    g.beginPath();
    g.arc(0, 0, 0.95, 0, TAU);
    g.clip();
    g.fillStyle = rad(g, 0, 0, 0.95, [[0, 'rgba(4,10,20,.75)'], [0.7, 'rgba(4,10,20,.45)'], [1, 'rgba(4,10,20,0)']]);
    g.fillRect(-1, -1, 2, 2);
    hexes(g, -1, -1, 1.1, 1.1, 0.2, rgba(c.b, 0.9), 0.035);
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = rad(g, 0, 0, 0.95, [[0, '#000'], [0.6, 'rgba(0,0,0,.8)'], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  },
  volt(g, c) { // jaula magnética: dos arcos y dos polos
    corner(g, c.a, 2, 0.8, 1.05, 0.045);
    spin(g, 2, () => {
      poly(g, [0.68, 0, 0.82, -0.12, 0.98, 0, 0.82, 0.12]);
      g.fillStyle = c.b;
      g.fill();
    }, TAU / 4);
  },
  warden(g, c) { // celda de vidrio con miel en dos vértices
    const V = hexP(0, 0, 0.86);
    poly(g, V);
    g.fillStyle = rad(g, 0, 0, 0.9, [[0, rgba(c.a, 0.05)], [1, rgba(c.a, 0.4)]]);
    g.fill();
    cut(g, c.a, 0.14, 0.25);
    cut(g, white(c.a, 0.4), 0.05, 1);
    for (const i of [0, 6]) {
      g.beginPath();
      g.arc(V[i], V[i + 1], 0.09, 0, TAU);
      g.fillStyle = c.b;
      g.fill();
    }
  },
  nova(g, c) { // cuatro espejos que concentran la luz en la pieza
    spin(g, 4, () => {
      poly(g, [0.14, 0, 0.72, -0.16, 0.72, 0.16]);
      g.fillStyle = lin(g, 0.14, 0, 0.72, 0, [[0, rgba('#fff7dc', 0.8)], [1, rgba(c.a, 0.12)]]);
      g.fill();
      poly(g, [0.72, -0.2, 0.84, -0.26, 0.96, 0, 0.84, 0.26, 0.72, 0.2, 0.8, 0]);
      g.fillStyle = lin(g, 0.72, -0.2, 0.96, 0.2, [[0, '#ffffff'], [0.5, c.a], [1, c.b]]);
      g.fill();
    });
  },
  quantum(g, c) { // lente: el espacio que se cierra sobre ella
    for (const [r, w, al] of [[0.9, 0.03, 0.6], [0.74, 0.05, 0.9]]) {
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.5, 0, 0, TAU);
      cut(g, c.b, w * 2.4, al * 0.3);
      cut(g, white(c.b, 0.4), w, al);
    }
    spin(g, 2, () => {
      poly(g, [0.6, 0, 0.72, -0.05, 0.98, 0, 0.72, 0.05]);
      g.fillStyle = '#ffffff';
      g.fill();
    });
  },
  aurora(g, c) { // la pieza queda dentro de una gema tallada
    const V = Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * 0.78, -Math.cos((i / 6) * TAU) * 0.94]);
    const T = V.map(([x, y]) => [x * 0.5, y * 0.5 - 0.04]);
    V.forEach((v, i) => {
      const n = V[(i + 1) % 6];
      poly(g, [...v, ...n, ...T[(i + 1) % 6], ...T[i]]);
      g.fillStyle = rgba([white(c.a, 0.6), c.a, '#38bdf8', c.b, white(c.b, 0.3), white(c.a, 0.8)][i], i % 5 ? 0.3 : 0.5);
      g.fill();
    });
    wire(g, [...V.map((v, i) => [...v, ...T[i]]), T.concat([T[0]]).flat()], '#ffffff', 0.03, 0.55);
    light(g, white(c.a, 0.4), 0.035, (q) => {
      V.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
      q.closePath();
    });
  },
  seraph(g, c) { // dos alas la abrazan bajo un halo
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      for (let i = 0; i < 6; i++) {
        g.save();
        g.translate(0.4, 0.12);
        g.rotate(-1.25 + i * 0.36);
        plume(g, 0.05, 0.6 - i * 0.035, 0.09, lin(g, 0, 0, 0.6, 0, [[0, '#fffbeb'], [0.6, c.a], [1, rgba(c.b, 0.8)]]));
        g.restore();
      }
      g.restore();
    }
    light(g, c.a, 0.03, (q) => q.ellipse(0, -0.74, 0.34, 0.11, 0, 0, TAU));
  },
};

// ═══ HAZ: de la toma (x = 0) a la pieza (x = 1), ancho 1 ═══
const BOX = [0, -0.5, 1, 1];
const fill = (g, col, a0, a1, w0, w1) => {
  poly(g, [0, -w0, 1, -w1, 1, w1, 0, w0]);
  g.fillStyle = lin(g, 0, 0, 1, 0, [[0, rgba(col, a0)], [1, rgba(col, a1)]]);
  g.fill();
};
const BEAM = {
  recon(g, c) { // haz del diapasón con las crestas de la onda
    fill(g, c.a, 0.55, 0.12, 0.05, 0.42);
    for (let i = 1; i < 9; i++) {
      const x = i / 9;
      const h = 0.05 + x * 0.35;
      g.beginPath();
      g.moveTo(x, -h);
      g.quadraticCurveTo(x + 0.03, 0, x, h);
      cut(g, white(c.a, 0.5), 0.012, 0.75 - x * 0.4);
    }
    wire(g, [[0, 0, 1, 0]], '#ffffff', 0.05, 0.75);
  },
  // galones que corren por dos raíles (cuatro dibujos: avanzan al alternarlos)
  titan: [0, 1, 2, 3].map((k) => (g, c) => {
    fill(g, c.b, 0.4, 0.08, 0.3, 0.36);
    for (const s of [-1, 1]) wire(g, [[0, s * 0.36, 1, s * 0.4]], white(c.a, 0.3), 0.07, 0.95);
    for (let i = 0; i < 5; i++) {
      const x = 1 - ((i + k / 4) / 5);
      poly(g, [x, -0.26, x - 0.07, 0, x, 0.26, x + 0.045, 0.26, x - 0.025, 0, x + 0.045, -0.26]);
      g.fillStyle = rgba(c.a, 0.35 + 0.6 * (1 - x));
      g.fill();
    }
  }),
  phantom(g, c) { // sombra que la arrastra, con el borde en sierra
    const T = [0, 0];
    for (let i = 0; i <= 10; i++) T.push(i / 10, -0.1 - (i / 10) * 0.28 - (i % 2 ? 0.08 : 0));
    for (let i = 10; i >= 0; i--) T.push(i / 10, 0.1 + (i / 10) * 0.28 + (i % 2 ? 0.08 : 0));
    poly(g, T);
    g.fillStyle = lin(g, 0, 0, 1, 0, [[0, 'rgba(2,6,16,.85)'], [1, 'rgba(2,6,16,0)']]);
    g.fill();
    cut(g, c.b, 0.03, 0.55);
  },
  warden(g, c) { // cadena de celdas
    fill(g, c.a, 0.3, 0.05, 0.12, 0.2);
    for (let i = 0; i < 6; i++) {
      poly(g, [i / 6 + 0.01, 0, i / 6 + 0.05, -0.2, i / 6 + 0.116, -0.2, i / 6 + 0.156, 0, i / 6 + 0.116, 0.2, i / 6 + 0.05, 0.2]);
      g.fillStyle = rgba(i % 3 ? c.a : c.b, 0.25);
      g.fill();
      cut(g, white(i % 3 ? c.a : c.b, 0.3), 0.018, 0.9 - i * 0.11);
    }
  },
  nova(g, c) { // estela de plasma: cabeza blanca en la pieza, cola que se apaga
    poly(g, [1, -0.34, 0.7, -0.3, 0, 0, 0.7, 0.3, 1, 0.34]);
    g.fillStyle = lin(g, 0, 0, 1, 0, [[0, rgba(c.b, 0)], [0.6, rgba(c.b, 0.6)], [1, '#fff3c4']]);
    g.fill();
    wire(g, [[0.15, 0, 1, 0], [0.4, -0.12, 1, -0.2], [0.4, 0.12, 1, 0.2]], '#fff7dc', 0.03, 0.7);
  },
  aurora(g) { // rayo blanco que se parte en colores al llegar a la pieza
    RAIN.forEach((col, i) => {
      const y = -0.42 + i * 0.14;
      poly(g, [0, 0, 1, y, 1, y + 0.14]);
      g.fillStyle = lin(g, 0, 0, 1, 0, [[0, '#ffffff'], [0.35, rgba(col, 0.5)], [1, rgba(col, 0.75)]]);
      g.fill();
    });
    wire(g, [[0, 0, 1, -0.42], [0, 0, 1, 0.42]], '#ffffff', 0.022, 0.7);
  },
  seraph(g, c) { // cinta de plumas de luz que se afina hacia la cola
    poly(g, [0, 0, 1, -0.14, 1, 0.14]);
    g.fillStyle = lin(g, 0, 0, 1, 0, [[0, rgba(c.a, 0)], [1, '#fffbeb']]);
    g.fill();
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const x = 0.16 + i * 0.1;
      g.save();
      g.translate(x, 0);
      g.scale(1, s);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-0.02, 0.13 * x + 0.06, -0.1, 0.4 * x + 0.05);
      g.quadraticCurveTo(-0.075, 0.1 * x, 0, 0);
      g.fillStyle = rgba(i % 3 ? c.a : c.b, 0.35 + 0.5 * x);
      g.fill();
      g.restore();
    }
  },
};
const pick = (T, id, f) => (Array.isArray(T[id]) ? T[id][f % T[id].length] : T[id]);
// ondas y capas: solo dos tamaños por aparato (cerca de la nave y a lo grande). Se reutilizan en el
// pulso, la habilidad y la destrucción sin volver a dibujarse
const two = (px) => (px <= 72 ? 72 : TOUCH ? 180 : 240);
export const waveImg = (id, c, px, f = 0) => fxImg(`w:${id}${Array.isArray(WAVE[id]) ? f % WAVE[id].length : ''}`, c, two(px), pick(WAVE, id, f));
export const coreImg = (id, c, px) => fxImg(`c:${id}`, c, two(px), CORE[id]);
// Al empezar la partida: se dibujan las piezas de la nave para que el primer pulso no dé un tirón
export function warmFx(id, c, pulse) {
  if (!hasFx(id)) return;
  const P = { a: c.a, b: pulse };
  const n = Array.isArray(WAVE[id]) ? WAVE[id].length : 1;
  for (const px of [60, 200]) {
    for (let f = 0; f < n; f++) waveImg(id, P, px, f);
    coreImg(id, P, px);
  }
  if (id === 'recon') waveImg(id, { a: c.b, b: c.a }, 200);
}
// ─── Piezas grandes de Aurora y Seraph (radio 1) ───
// Prisión de cristal: triángulo equilátero de vértices a radio 1 (el primero, en +x)
export function prison(g, c) {
  const V = [0, 1, 2].map((i) => at(0.985, (i / 3) * TAU));
  const T = V.map(([x, y]) => [-x * 0.36, -y * 0.36]); // mesa invertida: talla de triángulo
  const tone = [c.a, '#38bdf8', c.b];
  V.forEach((v, i) => {
    const n = V[(i + 1) % 3];
    const m = T[(i + 2) % 3];
    poly(g, [...v, ...n, ...m]);
    g.fillStyle = lin(g, ...v, ...n, [[0, rgba(tone[i], 0.34)], [0.5, rgba(tone[i], 0.12)], [1, rgba(tone[(i + 1) % 3], 0.34)]]);
    g.fill();
    poly(g, [...v, ...T[(i + 2) % 3], ...T[(i + 1) % 3]]);
    g.fillStyle = rgba(white(tone[i], 0.5), 0.16);
    g.fill();
  });
  wire(g, [...V.flatMap((v, i) => [[...v, ...T[(i + 1) % 3]], [...v, ...T[(i + 2) % 3]]]), [...T[0], ...T[1], ...T[2], ...T[0]]], '#ffffff', 0.004, 0.4);
  V.forEach((v, i) => { // canto: cada lado, del color de un vértice al del otro
    const n = V[(i + 1) % 3];
    for (const [w, a, k] of [[0.05, 0.16, 0], [0.024, 0.45, 0], [0.008, 1, 0.65]]) {
      g.strokeStyle = lin(g, ...v, ...n, [[0, rgba(white(tone[i], k), a)], [1, rgba(white(tone[(i + 1) % 3], k), a)]]);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(...v);
      g.lineTo(...n);
      g.stroke();
    }
  });
  spin(g, 3, (i) => { // un cristal clavado en cada vértice
    g.translate(0.93, 0);
    for (const [p, q] of [[[-0.12, 0, 0, -0.055, 0.065, 0], white(tone[i], 0.7)], [[-0.12, 0, 0.065, 0, 0, 0.055], mix(tone[i], '#0b1030', 0.3)]]) {
      poly(g, p);
      g.fillStyle = q;
      g.fill();
    }
    wire(g, [[-0.12, 0, 0, -0.055, 0.065, 0, 0, 0.055, -0.12, 0]], '#ffffff', 0.007, 0.9);
  });
}
// Constelación: siete estrellas-ojo a radio 0,8 y el hilo que las une (el que corta)
export const STARS = 0.8;
export function heptagon(g, c) {
  const P = Array.from({ length: 7 }, (_, i) => at(STARS, (i / 7) * TAU));
  const L = P.map((p, i) => [...p, ...P[(i + 1) % 7]]);
  wire(g, P.map((p, i) => [...p, ...P[(i + 2) % 7]]), c.b, 0.004, 0.3); // figuras del cielo
  wire(g, L, c.b, 0.045, 0.2);
  wire(g, L, c.a, 0.02, 0.55);
  wire(g, L, '#fffdf3', 0.007, 1);
  P.forEach(([x, y], i) => {
    g.globalAlpha = 0.75;
    g.drawImage(glowDot(c.a), x - 0.17, y - 0.17, 0.34, 0.34);
    g.globalAlpha = 1;
    g.save();
    g.translate(x, y);
    g.rotate((i / 7) * TAU);
    for (const [k, len, w, col] of [[4, 0.075, 0.013, c.b], [4, 0.155, 0.016, '#fffbeb']]) spin(g, k, () => {
      poly(g, [0, -w, len, 0, 0, w]);
      g.fillStyle = col;
      g.fill();
    }, len < 0.1 ? TAU / 8 : 0);
    g.beginPath();
    g.arc(0, 0, 0.052, 0, TAU);
    cut(g, c.a, 0.01, 1);
    poly(g, [0, -0.03, 0.02, 0, 0, 0.03, -0.02, 0]);
    g.fillStyle = c.b;
    g.fill();
    g.restore();
  });
}
// EL CIELO (solo Seraph): un tramo de Vía Láctea en corona, con sus estrellas. Es luz: no tapa nada
export function sky(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) { // nubes
    const a = R1(i, 3) * TAU;
    const [x, y] = at(0.55 + R1(i, 5) * 0.26, a);
    const r = 0.12 + R1(i, 7) * 0.13;
    g.globalAlpha = 0.09 + 0.1 * (0.5 + 0.5 * Math.sin(a * 2 + 1));
    g.drawImage(glowDot(['#7c3aed', c.b, '#4338ca', c.a][i % 4]), x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 150; i++) { // estrellas
    const [x, y] = at(0.42 + R1(i, 11) * 0.54, R1(i, 13) * TAU);
    const r = 0.0025 + R1(i, 17) ** 4 * 0.008;
    g.globalAlpha = 0.4 + 0.6 * R1(i, 19);
    g.fillStyle = i % 5 ? '#ffffff' : i % 2 ? c.a : c.b;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    if (r > 0.0065) wire(g, [[x - r * 4, y, x + r * 4, y], [x, y - r * 4, x, y + r * 4]], '#ffffff', 0.002, 0.8);
  }
}
// Pilar de la Ascensión: baja del cielo (y = −1) y se abre a los pies (y = 1), sin bordes
export function pillar(g, c) {
  g.fillStyle = lin(g, 0, -1, 0, 1, [[0, rgba(c.a, 0)], [0.25, rgba(c.a, 0.4)], [0.8, rgba(mix(c.a, '#ffffff', 0.45), 0.95)], [0.92, rgba('#fffdf3', 0.8)], [1, rgba(c.a, 0)]]);
  g.fillRect(-1, -1, 2, 2);
  // a lo ancho: un centro lleno, dos velos más suaves y nada en los bordes
  g.globalCompositeOperation = 'destination-in';
  const S = [[0, 0], [0.14, 0.1], [0.24, 0.32], [0.3, 0.24], [0.42, 0.75], [0.5, 1]];
  g.fillStyle = lin(g, -0.75, 0, 0.75, 0, [...S, ...S.slice(0, -1).reverse().map(([k, a]) => [1 - k, a])].map(([k, a]) => [k, `rgba(0,0,0,${a})`]));
  g.fillRect(-1, -1, 2, 2);
}
export const markImg = (id, c, px) => fxImg(`m:${id}`, c, px, MARK[id]);
export const hasFx = (id) => id in WAVE;
// haz entre dos puntos: una matriz y una imagen
export function drawBeam(ctx, M, id, c, x0, y0, x1, y1, w, f = 0) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy) || 1e-6;
  const img = fxImg(`b:${id}${Array.isArray(BEAM[id]) ? f % BEAM[id].length : ''}`, c, TOUCH ? 64 : 110, pick(BEAM, id, f), BOX);
  ctx.transform(dx, dy, (-dy / L) * w, (dx / L) * w, x0, y0);
  ctx.drawImage(img, 0, -0.5, 1, 1);
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
}
export function glowAt(ctx, col, x, y, r, a) {
  ctx.globalAlpha = a;
  ctx.drawImage(glowDot(col), x - r, y - r, r * 2, r * 2);
}
