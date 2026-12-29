// HERIDAS · qué se le rompe a cada nave, y dónde, con cada vida que pierde
//
// Son daños de verdad en SU casco (puntas arrancadas, planchas abiertas, cristales partidos), no
// una marca pegada encima. Se graban una sola vez en una copia de la imagen de la nave: al dañarse
// se cambia de imagen y no hay ni una orden más por fotograma. Encima va solo lo vivo: 1 o 2
// imágenes por herida, con la chispa propia de cada nave. Igual en PC y en celular.
//   at    dónde está cada herida (de ahí salen chispas y humo, y ahí se repara)
//   hit   cómo se graba cada una (coordenadas del modelo: proa = −y)
//   live  la chispa que la anima
//   off   luces de posición que se pierden con ella
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';
import { lin, rad, poly, turn, hexes } from './tech.js';

// azar fijo (la misma herida siempre)
const R = (i, s = 1) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
// línea quebrada de (x0, y0) a (x1, y1): el borde por donde se rompió
const rag = (x0, y0, x1, y1, n, amp, s) => {
  const L = [];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  for (let i = 0; i <= n; i++) {
    const j = i % n ? (R(i, s) - 0.5) * amp * 2 : 0;
    L.push(x0 + (dx * i) / n - (dy / d) * j, y0 + (dy * i) / n + (dx / d) * j);
  }
  return L;
};
const line = (g, L) => {
  g.beginPath();
  for (let i = 0; i < L.length; i += 2) (i ? g.lineTo(L[i], L[i + 1]) : g.moveTo(L[i], L[i + 1]));
};
const on = (g) => { g.globalCompositeOperation = 'source-atop'; }; // solo sobre lo que queda de casco
const free = (g) => { g.globalCompositeOperation = 'source-over'; };
// arranca un trozo
const cut = (g, P) => {
  g.globalCompositeOperation = 'destination-out';
  poly(g, P);
  g.fillStyle = '#000';
  g.fill();
  on(g);
};
const stroke = (g, L, col, w, a = 1) => {
  line(g, L);
  g.strokeStyle = a < 1 ? rgba(col, a) : col;
  g.lineWidth = w;
  g.stroke();
};
// borde al rojo / encendido: halo, color e hilo claro
const hot = (g, L, col, w, core = '#ffffff') => {
  stroke(g, L, col, w * 4.5, 0.22);
  stroke(g, L, col, w * 1.8, 0.8);
  stroke(g, L, core, w * 0.7);
};
const soot = (g, x, y, r, a = 0.8, col = '2,4,10') => {
  g.fillStyle = rad(g, x, y, r, [[0, `rgba(${col},${a})`], [0.5, `rgba(${col},${a * 0.55})`], [1, `rgba(${col},0)`]]);
  g.fillRect(x - r, y - r, r * 2, r * 2);
};
// boquete: se ve lo de dentro. inside dibuja el interior ya recortado
const hole = (g, P, fill, inside, lip, w = 0.022) => {
  g.save();
  poly(g, P);
  g.fillStyle = fill;
  g.fill();
  g.clip();
  inside?.();
  g.restore();
  on(g);
  const L = [...P, P[0], P[1]];
  stroke(g, L, '#04060d', w * 2.2, 0.85);
  stroke(g, L, lip, w);
};
// grieta que se ramifica
const crack = (g, x, y, a, len, s, col, w, deep = 2) => {
  const L = [x, y];
  let px = x;
  let py = y;
  let q = a;
  for (let i = 0; i < 5; i++) {
    q += (R(i, s) - 0.5) * 1.1;
    px += Math.cos(q) * (len / 5);
    py += Math.sin(q) * (len / 5);
    L.push(px, py);
    if (deep && i % 2) crack(g, px, py, q + (R(i, s + 3) > 0.5 ? 0.9 : -0.9), len * 0.45, s + i + 1, col, w * 0.7, deep - 1);
  }
  stroke(g, L, col, w);
};
// cables y tubos que asoman: [x, y, ángulo, largo, color]
const cables = (g, L, w = 0.026) => {
  free(g);
  g.lineCap = 'round';
  for (const [x, y, a, len, col] of L) {
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    for (const [k, q] of [[1.9, '#05070e'], [1, col]]) {
      g.strokeStyle = q;
      g.lineWidth = w * k;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + 0.7) * len * 0.6, y + Math.sin(a + 0.7) * len * 0.6, ex, ey);
      g.stroke();
    }
    g.fillStyle = '#fff7d6';
    g.fillRect(ex - w * 0.6, ey - w * 0.6, w * 1.2, w * 1.2);
  }
  g.lineCap = 'butt';
  on(g);
};
const bit = (g, P, fill, rim) => { // trozo suelto que flota junto a la herida
  free(g);
  poly(g, P);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = rim;
  g.lineWidth = 0.014;
  g.stroke();
  on(g);
};

// ─── Chispas vivas ───
const SQ = (r) => [-r, -r, r * 2, r * 2];
const fork = (seed, n, r) => (g, col, core) => { // chasquido eléctrico (n ramas)
  g.globalCompositeOperation = 'lighter';
  g.lineJoin = 'round';
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + R(k, seed) * 1.4;
    const L = [0, 0];
    let q = a;
    let x = 0;
    let y = 0;
    for (let i = 0; i < 4; i++) {
      q += (R(i + k * 7, seed + 2) - 0.5) * 1.9;
      x += Math.cos(q) * r * 0.27;
      y += Math.sin(q) * r * 0.27;
      L.push(x, y);
    }
    stroke(g, L, col, 0.06, 0.28);
    stroke(g, L, core, 0.017);
  }
  g.drawImage(glowDot(col), -r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
};
const F3 = (n, r) => [0, 1, 2].map((s) => fork(s * 5 + n, n, r));
const RECON_F = F3(3, 0.42);
const VOLT_F = F3(4, 0.62);
const beat = (t, i, hz) => R(Math.floor(t * hz) + i * 31, 7); // un valor nuevo hz veces por segundo

export const WOUNDS = {
  // ═══ RECON · cerámica y velas de malla ═══
  recon: {
    at: [[-2.34, 0.28], [0.52, 0.44], [2.12, 0.18]],
    off: [[0], [], []],
    hit: [
      (g, c) => { // la punta de la vela izquierda, arrancada: quedan los hilos
        const E = rag(-2.5, -0.1, -2.2, 0.62, 9, 0.09, 3);
        soot(g, -2.25, 0.25, 0.42, 0.75);
        cut(g, [...E, -3.4, 0.7, -3.4, -0.2]);
        hot(g, E, c.a, 0.016);
        free(g);
        for (let i = 0; i < 9; i++) {
          const k = i / 9;
          const x = -2.48 + k * 0.28;
          const y = 0.02 + k * 0.46;
          const l = 0.14 + R(i, 4) * 0.26;
          stroke(g, [x, y, x - l * 0.6, y + (R(i, 6) - 0.4) * 0.12, x - l, y + (R(i, 8) - 0.2) * 0.3], i % 3 ? '#7dd3fc' : '#e2e8f0', 0.012, 0.85);
        }
        bit(g, [-2.72, 0.42, -2.6, 0.36, -2.58, 0.47], '#1e4fae', '#bae6fd');
      },
      (g, c) => { // placa de cerámica que saltó: costillas y panal a la vista
        soot(g, 0.5, 0.42, 0.62, 0.55);
        hole(g, [0.28, 0.06, 0.52, 0.1, 0.62, 0.02, 0.74, 0.22, 0.66, 0.42, 0.72, 0.6, 0.52, 0.84, 0.44, 0.66, 0.3, 0.7, 0.38, 0.38], '#050a14', () => {
          hexes(g, 0.2, 0, 0.8, 0.9, 0.055, rgba(c.a, 0.6), 0.013);
          for (const y of [0.18, 0.4, 0.62]) {
            stroke(g, [0.2, y + 0.1, 0.8, y - 0.06], '#46566f', 0.05);
            stroke(g, [0.2, y + 0.09, 0.8, y - 0.07], '#a8b6cb', 0.014);
          }
          stroke(g, [0.4, 0, 0.5, 0.35, 0.44, 0.9], '#fb923c', 0.03);
        }, '#ffffff');
        for (const [a, s] of [[-1.1, 2], [0.4, 5], [2.4, 8]]) crack(g, 0.5 + Math.cos(a) * 0.2, 0.4 + Math.sin(a) * 0.34, a, 0.42, s, '#141c2c', 0.018);
        cables(g, [[0.66, 0.42, 0.3, 0.2, '#fb923c'], [0.7, 0.3, -0.5, 0.14, c.a]], 0.02);
      },
      (g, c) => { // la vela derecha, rasgada a tiras
        soot(g, 2.1, 0.2, 0.5, 0.5);
        for (const [x, y, w, h, s] of [[1.92, 0.5, 0.1, -0.52, 2], [2.14, 0.52, 0.13, -0.42, 5], [2.34, 0.54, 0.08, -0.34, 9], [1.72, 0.5, 0.06, -0.3, 11]]) {
          const E = [x - w, y, ...rag(x - w * 0.6, y - 0.03, x + w * 0.2, y + h, 4, 0.03, s), ...rag(x + w * 0.2, y + h, x + w, y, 4, 0.03, s + 1)];
          cut(g, E);
          hot(g, E.slice(2), c.a, 0.012);
        }
        cut(g, [2.02, 0.02, 2.12, -0.02, 2.16, 0.07, 2.05, 0.1]);
        free(g);
        for (const [x, y, a] of [[1.86, 0.46, 1.9], [2.1, 0.44, 1.5], [2.3, 0.46, 1.2]]) stroke(g, [x, y, x + Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, x + Math.cos(a + 0.4) * 0.24, y + Math.sin(a + 0.4) * 0.24], '#7dd3fc', 0.012, 0.8);
        on(g);
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // la malla cortada chisporrotea a ratos
      const v = beat(t, i, 13);
      if (v < 0.42) return;
      g.globalAlpha = 0.5 + v * 0.5;
      const f = Math.floor(v * 60) % 3;
      turn(g, m, v * 40, `wr${f}`, c, ppu, SQ(0.45), (q) => RECON_F[f](q, c.a, '#ffffff'), x, y);
    },
  },

  // ═══ CHRONO · arcos de cerámica y cristal de tiempo ═══
  chrono: {
    at: [[1.0, -0.76], [-0.98, 0.76], [0.02, 1.22]],
    hit: [
      (g, c) => { // al arco derecho le falta un tramo; sus trozos se quedaron parados en el aire
        const a0 = -0.88;
        const a1 = -0.42;
        const P = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
        const A = rag(...P(1.02, a0), ...P(1.44, a0 - 0.06), 5, 0.05, 2);
        const B = rag(...P(1.44, a1 + 0.05), ...P(1.02, a1), 5, 0.05, 5);
        soot(g, ...P(1.22, a0), 0.3, 0.7);
        soot(g, ...P(1.22, a1), 0.3, 0.7);
        cut(g, [...A, ...P(1.5, -0.65), ...B, ...P(0.98, -0.65)]);
        hot(g, A, c.b, 0.014);
        hot(g, B, c.b, 0.014);
        for (let k = 0; k < 7; k++) {
          const [x, y] = P(1.08 + R(k, 3) * 0.32, a0 + 0.07 + (k / 7) * 0.4);
          const r = 0.05 + R(k, 5) * 0.06;
          const q = R(k, 9) * 6;
          const V = [0, 2.2, 3.9].flatMap((z) => [x + Math.cos(q + z) * r, y + Math.sin(q + z) * r]);
          bit(g, V, k % 3 ? '#cfd9e6' : rgba(c.b, 0.75), k % 3 ? '#0f172a' : '#ffffff');
        }
      },
      (g, c) => { // el arco izquierdo, astillado como un vidrio: telaraña y una cuña que se corrió
        const [x, y] = [-0.98, 0.74];
        for (let k = 0; k < 9; k++) crack(g, x, y, (k / 9) * TAU + 0.2, 0.52, k + 2, '#0b1326', 0.017, 1);
        for (const r of [0.12, 0.23, 0.35]) {
          const L = [];
          for (let k = 0; k <= 9; k++) L.push(x + Math.cos((k / 9) * TAU + 0.2) * r * (0.85 + R(k, r * 90) * 0.3), y + Math.sin((k / 9) * TAU + 0.2) * r * (0.85 + R(k, r * 90) * 0.3));
          stroke(g, L, '#e0f2fe', 0.012, 0.9);
        }
        const V = [x - 0.02, y, x - 0.26, y + 0.03, x - 0.2, y + 0.2, x - 0.02, y + 0.26];
        cut(g, V);
        hot(g, [...V, V[0], V[1]], c.b, 0.012);
        bit(g, V.map((v, k) => v + (k % 2 ? 0.1 : -0.13)), '#b8c5d6', '#0f172a');
        g.fillStyle = rad(g, x, y, 0.14, [[0, '#ffffff'], [0.4, rgba(c.b, 0.6)], [1, rgba(c.b, 0)]]);
        g.fillRect(x - 0.14, y - 0.14, 0.28, 0.28);
      },
      (g, c) => { // la quilla de popa, partida en dos y desencajada
        const E = rag(-0.34, 1.02, 0.36, 1.2, 7, 0.06, 4);
        const F = rag(0.36, 1.32, -0.34, 1.13, 7, 0.06, 6);
        soot(g, 0, 1.16, 0.4, 0.75);
        cut(g, [...E, ...F]);
        hot(g, E, c.a, 0.014);
        hot(g, F, c.a, 0.014);
        cables(g, [[-0.1, 1.07, 1.35, 0.17, c.b], [0.06, 1.12, 1.7, 0.17, '#e2e8f0'], [0.16, 1.15, 1.4, 0.14, c.a]], 0.02);
        crack(g, 0.08, 1.05, -1.4, 0.4, 3, '#0b1326', 0.016);
        crack(g, -0.06, 1.24, 1.3, 0.34, 7, '#0b1326', 0.016);
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // las esquirlas intentan volver y el tiempo las devuelve
      const p = (t * 0.55 + i * 0.37) % 1;
      const k = p < 0.7 ? 1 - (p / 0.7) ** 2 * 0.65 : 0.35 + ((p - 0.7) / 0.3) * 0.65; // cierra lento, salta atrás
      g.globalAlpha = 0.55 + 0.45 * (1 - k);
      g.transform(k, 0, 0, k, x, y);
      const q = g.getTransform();
      turn(g, q, -p * 1.4, 'wc', c, ppu, SQ(0.45), (h) => {
        h.globalCompositeOperation = 'lighter';
        for (let j = 0; j < 7; j++) {
          h.save();
          h.rotate((j / 7) * TAU);
          h.translate(0.3 + (j % 2) * 0.08, 0);
          poly(h, [-0.05, 0, 0, -0.022, 0.06, 0, 0, 0.022]);
          h.fillStyle = j % 3 ? c.b : '#ffffff';
          h.fill();
          h.restore();
        }
        h.drawImage(glowDot(c.a), -0.2, -0.2, 0.4, 0.4);
      });
      g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    },
  },

  // ═══ TITAN · blindaje de oro ═══
  titan: {
    at: [[1.27, 0.32], [-1.06, 0.1], [0.34, -0.7]],
    off: [[1], [], []],
    hit: [
      (g, c) => { // mordisco en la góndola derecha: el oro fundido gotea
        const E = [1.75, -0.12, 1.56, -0.08, 1.5, 0.04, 1.34, 0.06, 1.3, 0.2, 1.18, 0.3, 1.26, 0.44, 1.2, 0.56, 1.36, 0.66, 1.42, 0.8, 1.6, 0.86];
        soot(g, 1.35, 0.36, 0.62, 0.85, '14,6,2');
        cut(g, [...E, 1.9, 0.9, 1.9, -0.15]);
        stroke(g, E, c.flame, 0.2, 0.28);
        stroke(g, E, c.flame, 0.1, 0.75);
        stroke(g, E, '#fff3c4', 0.036);
        free(g);
        for (const [x, y, l] of [[1.31, 0.2, 0.18], [1.24, 0.46, 0.24], [1.4, 0.74, 0.2]]) { // goterones
          g.fillStyle = lin(g, 0, y, 0, y + l, [[0, c.flame], [1, '#fff3c4']]);
          g.beginPath();
          g.moveTo(x - 0.03, y);
          g.lineTo(x + 0.03, y);
          g.lineTo(x + 0.014, y + l * 0.7);
          g.arc(x, y + l * 0.85, 0.03, 0, TAU);
          g.fill();
        }
        on(g);
      },
      (g, c) => { // el lanzamisiles izquierdo reventó: tapas dobladas, tubos torcidos y el pozo ardiendo
        soot(g, -1.07, 0.08, 0.66, 0.9, '12,5,2');
        const P = [-1.36, -0.16, -1.24, -0.3, -1.1, -0.24, -0.94, -0.34, -0.82, -0.2, -0.86, -0.02, -0.76, 0.12, -0.86, 0.3, -1.0, 0.34, -1.1, 0.46, -1.24, 0.36, -1.38, 0.4, -1.34, 0.18, -1.42, 0.04];
        hole(g, P, rad(g, -1.06, 0.1, 0.44, [[0, '#ffd98a'], [0.22, c.flame], [0.55, '#5b1f07'], [1, '#0d0402']]), () => {
          for (const x of [-1.27, -1.08, -0.89]) stroke(g, [x + 0.09, -0.4, x + 0.09, 0.5], '#0d0402', 0.05); // tabiques
          stroke(g, [-1.5, 0.02, -0.7, 0.07], '#0d0402', 0.045);
          stroke(g, [-1.5, 0.0, -0.7, 0.05], '#a86a12', 0.012);
          // celdas de acero fuera de su sitio: unas vacías y ardiendo, otras con la ojiva atascada
          for (const [x, y, a, z, full] of [[-1.25, -0.1, -0.3, 0.085, 1], [-1.06, -0.12, 0.2, 0.08, 0], [-0.93, 0.0, 0.55, 0.075, 1], [-1.23, 0.13, 0.35, 0.08, 0], [-1.05, 0.12, -0.15, 0.09, 1], [-0.93, 0.21, -0.4, 0.07, 0], [-1.17, 0.31, 0.7, 0.075, 1]]) {
            g.save();
            g.translate(x, y);
            g.rotate(a);
            g.fillStyle = '#0a0604';
            g.fillRect(-z * 1.18, -z * 1.18, z * 2.36, z * 2.36);
            g.fillStyle = lin(g, -z, -z, z, z, [[0, '#8b94a3'], [0.3, '#4b5563'], [1, '#1f2530']]);
            g.fillRect(-z, -z, z * 2, z * 2);
            g.fillStyle = full ? '#0d0907' : rad(g, 0, 0, z, [[0, '#ffe9a8'], [0.45, c.flame], [1, '#3a1204']]);
            g.fillRect(-z * 0.72, -z * 0.72, z * 1.44, z * 1.44);
            if (full) {
              g.beginPath();
              g.arc(0, 0, z * 0.6, 0, TAU);
              g.fillStyle = rad(g, -z * 0.2, -z * 0.2, z * 0.7, [[0, '#d6a23a'], [0.55, '#7a4a0e'], [1, '#2a1404']]);
              g.fill();
              g.beginPath();
              g.arc(0, 0, z * 0.2, 0, TAU);
              g.fillStyle = c.flame;
              g.fill();
            }
            g.restore();
          }
        }, '#f3c14b', 0.024);
        // tapas arrancadas: una colgando y dos dobladas hacia fuera
        for (const [Q, a, b] of [
          [[-1.36, -0.16, -1.24, -0.3, -1.36, -0.46, -1.52, -0.34], '#ffe9a8', '#8a5210'],
          [[-0.82, -0.2, -0.94, -0.34, -0.84, -0.5, -0.68, -0.36], '#ffe9a8', '#a86a12'],
          [[-1.1, 0.46, -1.24, 0.36, -1.3, 0.54, -1.14, 0.62], '#d9971f', '#5a2c06'],
          [[-0.86, 0.3, -0.76, 0.12, -0.66, 0.2, -0.74, 0.36], '#f0c23c', '#6b3a08'],
        ]) {
          poly(g, Q);
          g.fillStyle = lin(g, Q[4], Q[5], Q[0], Q[1], [[0, a], [1, b]]);
          g.fill();
          stroke(g, [...Q, Q[0], Q[1]], '#1c0c03', 0.018);
          stroke(g, [Q[4], Q[5], Q[6], Q[7]], '#fff7dc', 0.012, 0.9);
        }
        for (const [a, s1] of [[-2.7, 3], [2.5, 6], [-0.5, 9]]) crack(g, -1.07 + Math.cos(a) * 0.34, 0.08 + Math.sin(a) * 0.36, a, 0.28, s1, '#1c0c03', 0.018, 1);
        bit(g, [-1.72, -0.5, -1.62, -0.56, -1.58, -0.44, -1.68, -0.4], '#e9a92c', '#1c0c03');
      },
      (g, c) => { // plancha del lomo levantada: cuadernas y horno
        const P = [0.16, -1.08, 0.36, -1.0, 0.44, -0.72, 0.5, -0.42, 0.3, -0.36, 0.2, -0.56];
        soot(g, 0.34, -0.7, 0.5, 0.7, '14,6,2');
        hole(g, P, rad(g, 0.32, -0.66, 0.4, [[0, '#fff3c4'], [0.25, c.flame], [0.65, '#5b1f07'], [1, '#120603']]), () => {
          for (const y of [-0.94, -0.76, -0.58, -0.42]) {
            stroke(g, [0.1, y, 0.56, y + 0.08], '#120603', 0.07);
            stroke(g, [0.1, y - 0.02, 0.56, y + 0.06], '#c98a1e', 0.016);
          }
        }, '#ffe9a8', 0.026);
        // la plancha, doblada hacia fuera
        bit(g, [0.44, -0.72, 0.5, -0.42, 0.68, -0.5, 0.74, -0.74, 0.58, -0.82], lin(g, 0.44, -0.8, 0.74, -0.44, [[0, '#ffe9a8'], [0.5, '#d9971f'], [1, '#5a2c06']]), '#2a1204');
        stroke(g, [0.46, -0.71, 0.52, -0.44], '#2a1204', 0.03);
        for (const [x, y] of [[0.56, -0.74], [0.66, -0.62], [0.6, -0.52]]) {
          g.fillStyle = '#2a1204';
          g.fillRect(x - 0.015, y - 0.015, 0.03, 0.03);
        }
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // metal al rojo que respira y suelta una gota
      const k = 0.55 + 0.45 * Math.sin(t * 3.1 + i * 2);
      const r = 0.34 + k * 0.1;
      g.globalAlpha = 0.35 + k * 0.4;
      g.drawImage(glowDot(c.flame), x - r, y - r, r * 2, r * 2);
      const p = (t * 0.8 + i * 0.4) % 1;
      if (p > 0.75) return;
      const q = p / 0.75;
      const z = 0.075 * (1 - q * 0.5);
      g.globalAlpha = 1 - q;
      g.drawImage(glowDot('#fde68a'), x - z, y + q * q * 0.7 - z * 1.6, z * 2, z * 3.2);
    },
  },

  // ═══ PHANTOM · camuflaje óptico ═══
  phantom: {
    at: [[1.36, 0.52], [-1.05, 0.22], [0.08, 0.34]],
    off: [[1], [], []],
    hit: [
      (g, c) => { // la guadaña derecha, cortada de un tajo limpio: la punta se deshace en píxeles
        const E = [1.2, -0.3, 1.52, 1.0];
        cut(g, [...E, 2.4, 1.3, 2.4, -0.4]);
        hot(g, E, c.b, 0.014);
        free(g);
        for (let i = 0; i < 26; i++) { // cuadros que se van
          const u = R(i, 3) ** 0.8;
          const x = 1.36 + u * 0.58;
          const y = 0.18 + u * 0.68 + (R(i, 5) - 0.5) * 0.36 * (1 - u * 0.7);
          const z = 0.075 * (1 - u * 0.75);
          g.fillStyle = i % 4 ? rgba(i % 3 ? '#1b2738' : '#334155', 1 - u * 0.55) : rgba(c.b, 0.95 - u * 0.5);
          g.fillRect(x, y, z, z);
        }
        on(g);
      },
      (g, c) => { // faltan teselas del manto: agujeros por los que se ve el espacio
        const H = [[-0.94, 0.02], [-1.14, 0.02], [-1.04, 0.19], [-0.84, 0.19], [-1.24, 0.19], [-1.14, 0.36], [-0.94, 0.36], [-1.36, 0.36]];
        const V = ([x, y], r) => Array.from({ length: 12 }, (_, k) => (k % 2 ? y + Math.cos(((k >> 1) / 6) * TAU) * r : x + Math.sin(((k >> 1) / 6) * TAU) * r));
        soot(g, -1.08, 0.2, 0.5, 0.6);
        H.forEach((p, k) => {
          if (k % 3 !== 1) cut(g, V(p, 0.098));
          else {
            poly(g, V(p, 0.098));
            g.fillStyle = rgba('#0ea5b7', 0.35);
            g.fill();
          }
        });
        H.forEach((p, k) => stroke(g, [...V(p, 0.108), ...V(p, 0.108).slice(0, 2)], k % 3 === 1 ? '#ecfeff' : c.b, 0.016, k % 3 === 1 ? 0.9 : 0.75));
        for (const [x, y] of [[-1.5, 0.14], [-0.74, 0.42], [-1.3, -0.1]]) bit(g, V([x, y], 0.05), '#24344a', c.b);
      },
      (g, c, img) => { // el casco se desfasa: tres rebanadas corridas de su sitio
        for (const [y, h, d] of [[0.1, 0.13, 0.13], [0.27, 0.1, -0.17], [0.42, 0.14, 0.09]]) {
          g.globalCompositeOperation = 'destination-out';
          g.fillRect(-0.62, y, 1.24, h);
          free(g);
          img(-0.62, y, 1.24, h, d); // la misma rebanada, desplazada
          on(g);
          g.fillStyle = rgba(d > 0 ? c.b : '#f0abfc', 0.2);
          g.fillRect(-0.8, y, 1.6, h);
          stroke(g, [-0.8, y, 0.8, y], c.b, 0.012, 0.9);
        }
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // bloques de señal rota que saltan de sitio
      const v = beat(t, i, 11);
      if (v < 0.35) return;
      g.globalAlpha = 0.4 + v * 0.6;
      turn(g, m, 0, 'wp', c, ppu, [-0.42, -0.2, 0.84, 0.4], (h) => {
        h.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 9; k++) {
          h.fillStyle = [rgba(c.b, 0.85), 'rgba(255,255,255,.9)', rgba('#0ea5b7', 0.7)][k % 3];
          h.fillRect(-0.4 + R(k, 2) * 0.6, -0.18 + Math.floor(R(k, 4) * 8) * 0.045, 0.05 + R(k, 6) * 0.2, 0.026);
        }
      }, x + (v - 0.65) * 0.5, y + (beat(t, i + 9, 11) - 0.5) * 0.4);
    },
  },

  // ═══ TEMPEST · conductores ═══
  volt: {
    at: [[1.32, 0.3], [-0.6, -0.3], [0.2, 0.62]],
    hit: [
      (g, c) => { // el panel exterior del ala derecha cuelga de sus cables
        const E = rag(1.2, -0.06, 1.28, 0.74, 7, 0.07, 3);
        const F = rag(1.44, 0.8, 1.37, 0.0, 7, 0.07, 6);
        soot(g, 1.28, 0.34, 0.42, 0.75);
        cut(g, [...E, ...F]);
        stroke(g, E, '#0b1326', 0.05);
        hot(g, E, c.b, 0.012);
        hot(g, F, c.a, 0.012);
        cables(g, [[1.2, 0.14, 0.5, 0.26, '#fbbf24'], [1.23, 0.3, -0.2, 0.24, '#e2e8f0'], [1.24, 0.46, 0.45, 0.25, '#3b82f6'], [1.26, 0.6, 0.0, 0.2, '#fbbf24']], 0.022);
      },
      (g, c) => { // le cayó su propio rayo: quemadura en helecho sobre el hombro izquierdo
        soot(g, -0.58, -0.3, 0.46, 0.92);
        for (let k = 0; k < 6; k++) {
          const a = -2.3 + k * 1.02;
          crack(g, -0.56, -0.32, a, 0.62, k * 3 + 1, rgba('#fbbf24', 0.45), 0.04, 2);
          crack(g, -0.56, -0.32, a, 0.62, k * 3 + 1, '#fffbe0', 0.011, 2);
        }
        hole(g, [-0.66, -0.42, -0.52, -0.46, -0.46, -0.32, -0.52, -0.2, -0.64, -0.22, -0.7, -0.32], '#02040a', () => {
          for (let k = 0; k < 4; k++) stroke(g, [-0.72, -0.44 + k * 0.07, -0.44, -0.4 + k * 0.07], k % 2 ? '#b45309' : '#f59e0b', 0.026); // bobina
        }, c.b, 0.016);
      },
      (g, c) => { // la última celda reventó: carcasa abierta en flor
        soot(g, 0.12, 0.6, 0.5, 0.85);
        const P = Array.from({ length: 16 }, (_, k) => {
          const r = k % 2 ? 0.14 : 0.27;
          return [0.13 + Math.cos((k / 16) * TAU + 0.2) * r, 0.6 + Math.sin((k / 16) * TAU + 0.2) * r];
        });
        hole(g, P.flat(), rad(g, 0.13, 0.6, 0.27, [[0, '#dbeafe'], [0.2, c.a], [0.5, '#0b1a3a'], [1, '#02040a']]), null, '#e2e8f0', 0.018);
        for (let k = 0; k < 16; k += 2) { // pétalos de chapa doblados
          const [x, y] = P[k];
          const a = (k / 16) * TAU + 0.2;
          bit(g, [x, y, x + Math.cos(a + 1.2) * 0.07, y + Math.sin(a + 1.2) * 0.07, x + Math.cos(a) * 0.13, y + Math.sin(a) * 0.13], k % 4 ? '#94a3b8' : '#334b7d', '#0b1326');
        }
        cables(g, [[0.2, 0.68, 0.7, 0.26, '#fbbf24'], [0.06, 0.7, 1.9, 0.22, '#3b82f6']], 0.022);
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // cortocircuito: arco amarillo y azul, casi sin descanso
      const v = beat(t, i, 18);
      if (v < 0.25) return;
      const f = Math.floor(v * 90) % 3;
      g.globalAlpha = 0.55 + v * 0.45;
      turn(g, m, v * 50, `wv${f}`, c, ppu, SQ(0.65), (q) => VOLT_F[f](q, f % 2 ? c.a : c.b, '#ffffff'), x, y);
    },
  },

  // ═══ MATRIARCH · celdas y caparazón ═══
  warden: {
    at: [[1.4, 0.02], [-1.4, 0.62], [0.42, -0.62]],
    hit: [
      (g, c) => { // la celda central derecha, reventada hacia fuera: miel que escurre
        const E = [1.7, -0.34, 1.5, -0.24, 1.44, -0.1, 1.5, 0.04, 1.42, 0.16, 1.5, 0.28, 1.7, 0.36];
        soot(g, 1.42, 0, 0.42, 0.6);
        cut(g, [...E, 1.9, 0.4, 1.9, -0.4]);
        hot(g, E, c.a, 0.014);
        free(g);
        g.fillStyle = lin(g, 0, -0.1, 0, 0.7, [[0, '#ffd27a'], [0.5, c.b], [1, '#a14f06']]);
        for (const [x, y, l, w] of [[1.46, -0.08, 0.34, 0.045], [1.45, 0.16, 0.46, 0.055], [1.54, 0.3, 0.22, 0.035]]) { // miel
          g.beginPath();
          g.moveTo(x - w, y);
          g.quadraticCurveTo(x - w * 0.35, y + l * 0.5, x - w * 0.7, y + l * 0.8);
          g.arc(x, y + l * 0.85, w * 0.75, Math.PI, 0, true);
          g.quadraticCurveTo(x + w * 0.35, y + l * 0.5, x + w, y);
          g.fill();
        }
        for (const [x, y, s] of [[1.66, -0.12, 0.05], [1.72, 0.1, 0.035], [1.62, 0.12, 0.028]]) bit(g, [x, y - s, x + s, y, x + s * 0.3, y + s, x - s, y + s * 0.4], rgba(c.a, 0.7), '#ffffff');
        on(g);
      },
      (g, c) => { // la celda de popa izquierda, arrancada de raíz
        const E = [-1.68, 0.3, -1.5, 0.36, -1.38, 0.28, -1.26, 0.38, -1.12, 0.3, -1.0, 0.34];
        soot(g, -1.32, 0.3, 0.42, 0.8);
        cut(g, [...E, -1.0, 0.92, -1.2, 0.88, -1.34, 0.96, -1.5, 0.88, -1.68, 0.94]);
        hot(g, E, c.a, 0.014);
        hot(g, [-1.68, 0.94, -1.5, 0.88, -1.34, 0.96, -1.2, 0.88, -1.0, 0.92], c.b, 0.014);
        cables(g, [[-1.46, 0.36, 1.5, 0.22, c.b], [-1.3, 0.34, 1.7, 0.3, '#93a08c'], [-1.16, 0.33, 1.2, 0.18, c.a]], 0.024);
        bit(g, [-1.6, 0.56, -1.52, 0.5, -1.46, 0.6, -1.54, 0.68], '#93a08c', '#e6ebe2');
        bit(g, [-1.14, 0.62, -1.06, 0.58, -1.04, 0.7], '#5d6b57', '#e6ebe2');
      },
      (g, c) => { // el caparazón cruje: una escama menos y luz verde por las grietas
        soot(g, 0.42, -0.6, 0.46, 0.5);
        for (const [a, l, s] of [[-2.0, 0.7, 2], [0.5, 0.6, 5], [1.7, 0.8, 9], [3.0, 0.5, 13]]) {
          crack(g, 0.4, -0.58, a, l, s, rgba(c.a, 0.5), 0.06, 1);
          crack(g, 0.4, -0.58, a, l, s, '#0a1006', 0.024, 1);
        }
        hole(g, [0.28, -0.76, 0.44, -0.8, 0.56, -0.6, 0.5, -0.42, 0.34, -0.42, 0.26, -0.58], rad(g, 0.4, -0.6, 0.24, [[0, '#f0ffd0'], [0.3, c.a], [0.75, '#1c3a08'], [1, '#081003']]), () => hexes(g, 0.2, -0.85, 0.6, -0.35, 0.05, 'rgba(8,16,3,.75)', 0.02), '#e6ebe2', 0.02);
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // late verde por dentro y una gota de miel se estira y cae
      const k = 0.5 + 0.5 * Math.sin(t * 2.6 + i * 1.7);
      g.globalAlpha = 0.2 + k * 0.4;
      g.drawImage(glowDot(c.a), x - 0.3, y - 0.3, 0.6, 0.6);
      const p = (t * 0.5 + i * 0.33) % 1;
      const s = p < 0.55 ? p / 0.55 : 1;
      const f = p < 0.55 ? 0 : ((p - 0.55) / 0.45) ** 2 * 0.55;
      g.globalAlpha = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
      g.globalCompositeOperation = 'source-over';
      g.transform(1, 0, 0, 0.4 + s * 0.8, x, y + f);
      const q = g.getTransform();
      turn(g, q, 0, 'ww', c, ppu, [-0.08, 0, 0.16, 0.3], (h) => {
        h.fillStyle = lin(h, 0, 0, 0, 0.28, [[0, rgba(c.b, 0.2)], [0.6, c.b], [1, '#ffd27a']]);
        h.beginPath();
        h.moveTo(0, 0);
        h.quadraticCurveTo(0.012, 0.14, 0.052, 0.2);
        h.arc(0, 0.22, 0.056, -0.35, Math.PI + 0.35);
        h.quadraticCurveTo(-0.012, 0.14, 0, 0);
        h.fill();
      });
      g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      g.globalCompositeOperation = 'lighter';
    },
  },

  // ═══ NOVA · pétalos de vidrio solar ═══
  nova: {
    at: [[0.6, -1.42], [-0.6, 1.4], [0.6, 0.46]],
    hit: [
      (g, c) => { // un pétalo grande, partido por la mitad: el vidrio se fundió en el corte
        const E = rag(0.22, -1.34, 0.98, -1.5, 8, 0.12, 4);
        soot(g, 0.58, -1.35, 0.4, 0.6, '30,10,2');
        cut(g, [...E, 1.4, -2.4, 0.3, -2.4]);
        hot(g, E, c.b, 0.022, '#fff7dc');
        for (const [x, y, s, a] of [[0.66, -1.72, 0.12, 0.4], [0.86, -1.66, 0.07, 2], [0.78, -1.94, 0.09, 1.1], [0.52, -1.62, 0.05, 3]]) {
          const V = [0, 1.9, 3.6, 4.8].flatMap((z) => [x + Math.cos(z + a) * s, y + Math.sin(z + a) * s * 0.7]);
          bit(g, V, lin(g, x - s, y - s, x + s, y + s, [[0, '#fff3c9'], [1, '#a35c10']]), '#fffaf0');
        }
      },
      (g, c) => { // celdas quemadas: el pétalo opuesto se apaga por parches y se raja a lo largo
        const V = (x, y, r) => Array.from({ length: 12 }, (_, k) => (k % 2 ? y + Math.cos(((k >> 1) / 6) * TAU) * r : x + Math.sin(((k >> 1) / 6) * TAU) * r));
        for (let k = 0; k < 26; k++) {
          const u = R(k, 2);
          const v = (R(k, 5) - 0.5) * 0.6;
          const a = 1.96; // eje del pétalo
          const r = 1.02 + u * 0.95;
          poly(g, V(Math.cos(a) * r - Math.sin(a) * v, Math.sin(a) * r + Math.cos(a) * v, 0.066));
          g.fillStyle = k % 5 ? 'rgba(18,7,2,.88)' : rgba(c.b, 0.9);
          g.fill();
        }
        const L = rag(-0.34, 0.9, -0.84, 2.06, 11, 0.1, 7);
        stroke(g, L, '#120702', 0.07);
        hot(g, L, c.a, 0.012);
        cut(g, [-0.94, 1.5, -0.72, 1.44, -0.8, 1.66, -1.02, 1.76]);
        hot(g, [-0.94, 1.5, -0.72, 1.44, -0.8, 1.66, -1.02, 1.76], c.b, 0.014, '#fff7dc');
      },
      (g, c) => { // el aro reventó: la estrella se escapa por el hueco
        const P = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
        const A = rag(...P(0.62, 0.36), ...P(0.96, 0.3), 4, 0.05, 2);
        const B = rag(...P(0.96, 1.0), ...P(0.62, 0.92), 4, 0.05, 5);
        cut(g, [...A, ...P(1.06, 0.65), ...B, ...P(0.63, 0.64)]);
        hot(g, A, c.b, 0.02, '#fff7dc');
        hot(g, B, c.b, 0.02, '#fff7dc');
        for (const [r, a, s] of [[1.0, 0.5, 0.05], [1.06, 0.74, 0.065], [0.94, 0.86, 0.04]]) {
          const [x, y] = P(r, a);
          bit(g, [x - s, y - s * 0.6, x + s, y - s, x + s * 0.8, y + s * 0.7, x - s * 0.5, y + s], '#c08a3a', '#fff6dc');
        }
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // llamarada que se escapa hacia fuera
      const L = 0.75 + 0.3 * Math.sin(t * 9 + i * 2) + 0.2 * Math.sin(t * 23 + i);
      const a = Math.atan2(y, x);
      const co = Math.cos(a);
      const si = Math.sin(a);
      g.globalAlpha = 0.85;
      g.transform(co * L, si * L, -si, co, x, y);
      const q = g.getTransform();
      turn(g, q, 0, 'wn', c, ppu, [-0.12, -0.26, 0.86, 0.52], (h) => {
        h.globalCompositeOperation = 'lighter';
        for (const [l, w, col, al] of [[0.72, 0.22, c.b, 0.5], [0.52, 0.14, c.a, 0.7], [0.32, 0.08, '#fffbeb', 0.95]]) {
          h.beginPath();
          h.moveTo(-0.08, 0);
          h.bezierCurveTo(0, -w, l * 0.5, -w * 0.9, l, w * 0.25);
          h.bezierCurveTo(l * 0.5, w * 0.5, l * 0.2, w, -0.08, 0);
          h.fillStyle = lin(h, -0.08, 0, l, 0, [[0, rgba(col, al)], [1, rgba(col, 0)]]);
          h.fill();
        }
      });
      g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    },
  },

  // ═══ QUANTUM · la contención falla ═══
  quantum: {
    at: [[2.0, -0.34], [-1.3, 0.72], [0.62, 0.7]],
    off: [[1], [], []],
    hit: [
      (g, c) => { // el cristal del extremo derecho, tronchado, y el aro mellado
        const E = rag(1.98, -0.72, 2.12, 0.0, 6, 0.07, 3);
        cut(g, [...E, 2.8, 0.1, 2.8, -0.8]);
        hot(g, E, c.b, 0.02);
        for (const [x, y, s, a] of [[2.26, -0.42, 0.1, 0.3], [2.4, -0.3, 0.06, 1.4], [2.3, -0.2, 0.05, 2.6], [2.46, -0.48, 0.045, 0.9]]) {
          bit(g, [0, 2.1, 3.7].flatMap((z) => [x + Math.cos(z + a) * s, y + Math.sin(z + a) * s]), mix(c.b, '#ffffff', 0.25), '#ffffff');
        }
        crack(g, 1.98, -0.36, 2.6, 0.6, 4, '#0b0418', 0.024);
      },
      (g, c) => { // un tramo del aro, fundido por la marea: hilos de luz lo sostienen
        const E = rag(-1.56, 0.36, -1.44, 0.98, 5, 0.06, 2);
        const F = rag(-1.02, 1.04, -1.12, 0.5, 5, 0.06, 6);
        cut(g, [...E, ...F]);
        hot(g, E, c.a, 0.02);
        hot(g, F, c.a, 0.02);
        free(g);
        for (let k = 0; k < 5; k++) {
          const y = 0.58 + k * 0.08;
          g.strokeStyle = rgba(k % 2 ? c.b : c.a, 0.8);
          g.lineWidth = 0.014;
          g.beginPath();
          g.moveTo(-1.5, y);
          g.quadraticCurveTo(-1.28, y + 0.12 + k * 0.03, -1.06, y + 0.06);
          g.stroke();
        }
        on(g);
      },
      (g, c) => { // la funda del aro, pelada: se ve el conducto por donde corre el campo
        g.save();
        g.translate(0.62, 0.7);
        g.rotate(-0.2);
        hole(g, [-0.42, -0.1, -0.26, -0.17, 0.0, -0.12, 0.2, -0.18, 0.4, -0.08, 0.34, 0.1, 0.12, 0.16, -0.12, 0.1, -0.34, 0.16], '#0b0418', () => {
          stroke(g, [-0.5, 0, 0.5, 0], c.b, 0.12, 0.5);
          stroke(g, [-0.5, 0, 0.5, 0], '#ffe4f5', 0.04);
          for (let k = -5; k <= 5; k++) stroke(g, [k * 0.085 - 0.03, -0.14, k * 0.085 + 0.03, 0.14], '#4c2a86', 0.028);
        }, '#efeaff', 0.018);
        g.restore();
        on(g);
        crack(g, 1.02, 0.6, -0.4, 0.5, 6, '#0b0418', 0.02);
      },
    ],
    live(g, m, i, c, t, ppu, x, y) {
      if (i === 0) { // el cristal tronchado: su luz se descarga hacia el vacío
        const p = (t * 0.9) % 1;
        g.globalAlpha = 0.9 * (1 - p);
        g.drawImage(glowDot('#ffe4f5'), x + 0.1 + p * 0.75 - 0.2, y - 0.06 - p * 0.14 - 0.06, 0.4 * (1 - p * 0.6), 0.12);
        g.globalAlpha = 0.45 + 0.35 * Math.sin(t * 6);
        g.drawImage(glowDot(c.b), x - 0.2, y - 0.26, 0.52, 0.52);
        return;
      }
      if (i === 2) { // el conducto pelado: la corriente pasa a golpes
        const p = (t * 1.3) % 1;
        const u = -0.38 + p * 0.76;
        g.globalAlpha = Math.sin(p * Math.PI);
        g.drawImage(glowDot('#ffffff'), x + u * 0.98 - 0.15, y - u * 0.2 - 0.09, 0.3, 0.18);
        g.drawImage(glowDot(c.b), x + u * 0.98 - 0.3, y - u * 0.2 - 0.2, 0.6, 0.4);
        return;
      }
      // el tramo que falta: ahí se abre una singularidad diminuta
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      const k = 0.85 + 0.15 * Math.sin(t * 2.3 + i);
      g.transform(k, 0, 0, k * 0.72, x, y);
      const q = g.getTransform();
      turn(g, q, t * 3.4 + i * 2, 'wq', c, ppu, SQ(0.44), (h) => {
        h.drawImage(glowDot(c.b), -0.44, -0.44, 0.88, 0.88);
        h.globalCompositeOperation = 'lighter';
        for (let j = 0; j < 3; j++) {
          for (const [w, al, col] of [[0.06, 0.4, c.b], [0.02, 1, '#ffe4f5']]) {
            h.strokeStyle = rgba(col, al);
            h.lineWidth = w;
            h.beginPath();
            for (let n = 0; n <= 16; n++) {
              const a = (j / 3) * TAU + n * 0.17;
              const r = 0.1 + n * 0.018;
              h.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            h.stroke();
          }
        }
        h.globalCompositeOperation = 'source-over';
        h.beginPath();
        h.arc(0, 0, 0.095, 0, TAU);
        h.fillStyle = '#000';
        h.fill();
        h.strokeStyle = '#ffffff';
        h.lineWidth = 0.014;
        h.stroke();
      });
      g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      g.globalCompositeOperation = 'lighter';
    },
  },

  // ═══ AURORA · cristal: se parte por sus planos ═══
  aurora: {
    at: [[1.12, -0.32], [-1.08, 0.14], [0.36, 0.52]],
    hit: [
      (g) => { // la hermana derecha, decapitada: corte limpio y oblicuo
        const E = [0.74, -0.12, 1.02, -0.34, 1.5, -0.42];
        cut(g, [...E, 1.6, -1.1, 0.7, -1.1]);
        poly(g, [0.86, -0.22, 1.02, -0.34, 1.36, -0.4, 1.28, -0.2, 1.0, -0.12]); // la cara del corte brilla
        g.fillStyle = lin(g, 0.86, -0.3, 1.36, -0.2, [[0, '#ffffff'], [0.35, '#a7f3d0'], [0.7, '#7dd3fc'], [1, '#f5d0fe']]);
        g.fill();
        stroke(g, E, '#ffffff', 0.024);
        for (const [x, y, s, a, col] of [[1.2, -0.62, 0.13, 0.3, '#6ee7b7'], [1.34, -0.78, 0.07, 1.2, '#a7f3d0'], [1.08, -0.54, 0.05, 2.2, '#7dd3fc']]) bit(g, [0, 1.8, 3.1, 4.6].flatMap((z) => [x + Math.cos(z + a) * s * 0.6, y + Math.sin(z + a) * s]), col, '#ffffff');
      },
      (g) => { // la hermana izquierda, abierta de arriba abajo: dos mitades que ya no encajan
        const E = [-1.24, -0.86, -1.06, -0.4, -1.16, -0.06, -0.98, 0.3, -1.06, 0.62, -0.9, 1.0];
        const F = E.slice().reduce((o, v, k) => { o[E.length - 2 - (k - (k % 2)) + (k % 2)] = v + (k % 2 ? 0 : 0.085); return o; }, []);
        cut(g, [...E, ...F]);
        stroke(g, E, '#ffffff', 0.022);
        stroke(g, F, '#a5b4fc', 0.022);
        for (const [y, s] of [[-0.3, 1], [0.12, -1], [0.44, 1]]) { // planos de exfoliación
          stroke(g, [-1.1, y, -1.1 - s * 0.22, y + 0.2], '#ffffff', 0.012, 0.8);
          stroke(g, [-1.02, y + 0.08, -1.02 + s * 0.2, y - 0.1], '#0b1030', 0.014, 0.7);
        }
      },
      (g, c) => { // al prisma le falta una esquina: por la mella se ve el espectro
        const E = [0.62, 0.2, 0.42, 0.3, 0.3, 0.52, 0.34, 0.74, 0.48, 0.86];
        cut(g, [...E, 0.8, 0.9, 0.8, 0.15]);
        const C = ['#f87171', '#fbbf24', '#4ade80', '#22d3ee', '#818cf8', '#e879f9'];
        g.save();
        poly(g, [0.56, 0.2, 0.42, 0.3, 0.3, 0.52, 0.34, 0.74, 0.46, 0.88, 0.2, 0.74, 0.12, 0.5, 0.26, 0.22]);
        g.fillStyle = '#0b1030';
        g.fill();
        g.clip();
        C.forEach((col, k) => stroke(g, [0.62 - k * 0.045, 0.14, 0.33 - k * 0.045, 0.52, 0.52 - k * 0.045, 0.96], col, 0.034, 0.9));
        g.restore();
        on(g);
        stroke(g, E, '#ffffff', 0.024);
        for (const [a, l, s] of [[3.5, 0.62, 3], [-2.1, 0.75, 6], [2.5, 0.5, 10]]) crack(g, 0.2, 0.5, a, l, s, '#ffffff', 0.013, 1);
        for (const [x, y, z] of [[0.56, 0.46, 0.06], [0.64, 0.62, 0.045], [0.52, 0.66, 0.03]]) bit(g, [x, y - z, x + z * 0.7, y, x, y + z, x - z * 0.7, y], c.b, '#ffffff');
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // el corte destella en colores, despacio
      const k = Math.max(0, Math.sin(t * 1.9 + i * 2.1)) ** 3;
      if (k < 0.03) return;
      g.globalAlpha = k;
      turn(g, m, t * 0.5 + i, 'wa', c, ppu, SQ(0.5), (h) => {
        h.globalCompositeOperation = 'lighter';
        ['#f87171', '#fbbf24', '#4ade80', '#22d3ee', '#818cf8', '#e879f9'].forEach((col, j) => {
          h.save();
          h.rotate((j / 6) * TAU);
          poly(h, [0.03, -0.022, 0.46, 0, 0.03, 0.022]);
          h.fillStyle = lin(h, 0, 0, 0.46, 0, [[0, '#ffffff'], [0.4, col], [1, rgba(col, 0)]]);
          h.fill();
          h.restore();
        });
      }, x, y);
    },
  },

  // ═══ SERAPH · luz con armadura de oro (además se le hiere un ala: ships.js · seraphWings) ═══
  seraph: {
    at: [[0.5, -0.5], [0.0, 0.7], [-0.06, -1.02]],
    hit: [
      (g, c) => { // hombrera derecha cortada: debajo no hay carne ni metal, hay cielo
        const E = [0.34, -0.86, 0.42, -0.62, 0.36, -0.44, 0.46, -0.26, 0.38, -0.08];
        cut(g, [...E, 0.8, -0.05, 0.8, -0.9]);
        hot(g, E, c.b, 0.016);
        for (const [x, y, s, a] of [[0.58, -0.62, 0.075, 0.4], [0.62, -0.42, 0.05, 1.7], [0.54, -0.24, 0.04, 2.8]]) bit(g, [0, 1.7, 3.3, 4.7].flatMap((z) => [x + Math.cos(z + a) * s, y + Math.sin(z + a) * s * 0.6]), '#e9a92c', '#fff7d6');
      },
      (g, c) => { // faltan láminas del manto: por dentro se ven sus estrellas
        hole(g, [-0.2, 0.44, 0.04, 0.5, 0.2, 0.42, 0.14, 0.72, 0.17, 0.92, 0.0, 0.86, -0.13, 0.96, -0.12, 0.7], rad(g, 0, 0.68, 0.34, [[0, '#7c3aed'], [0.5, '#2e1065'], [1, '#0a0216']]), () => {
          for (let k = 0; k < 22; k++) {
            const r = 0.005 + R(k, 3) ** 3 * 0.016;
            g.fillStyle = k % 4 ? '#ffffff' : c.b;
            g.fillRect(-0.2 + R(k, 5) * 0.4 - r, 0.42 + R(k, 7) * 0.54 - r, r * 2, r * 2);
          }
        }, '#fff3c4', 0.018);
        bit(g, [0.2, 0.62, 0.32, 0.56, 0.36, 0.7, 0.24, 0.76], '#d9971f', '#fff3c4');
        bit(g, [-0.24, 0.82, -0.32, 0.76, -0.34, 0.9], '#b06a10', '#fff3c4');
      },
      (g, c) => { // la corona quebrada y el yelmo rajado hasta el ojo
        cut(g, [-0.02, -1.6, -0.03, -1.2, -0.1, -1.13, -0.18, -1.16, -0.4, -1.0, -0.6, -1.3, -0.3, -1.6]);
        hot(g, [-0.03, -1.2, -0.1, -1.13, -0.18, -1.16], c.b, 0.012);
        const L = [-0.07, -1.14, -0.02, -1.02, -0.07, -0.93, 0.0, -0.84, -0.05, -0.72, 0.02, -0.62];
        stroke(g, L, '#2a1030', 0.045);
        hot(g, L, c.b, 0.01);
        for (const [x, y, a] of [[-0.2, -1.36, -1.9], [-0.32, -1.22, -2.5], [-0.12, -1.46, -1.4]]) bit(g, [x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09, x + Math.cos(a + 1.7) * 0.022, y + Math.sin(a + 1.7) * 0.022, x - Math.cos(a) * 0.05, y - Math.sin(a) * 0.05, x + Math.cos(a - 1.7) * 0.022, y + Math.sin(a - 1.7) * 0.022], '#ffe9a8', '#c47f14');
      },
    ],
    live(g, m, i, c, t, ppu, x, y) { // se le va la luz: una pluma que sube y se apaga
      g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2.4 + i * 2);
      g.drawImage(glowDot(c.b), x - 0.26, y - 0.26, 0.52, 0.52);
      const p = (t * 0.45 + i * 0.35) % 1;
      g.globalAlpha = Math.sin(p * Math.PI);
      turn(g, m, Math.sin(p * 7 + i) * 0.6, 'ws', c, ppu, [-0.08, -0.17, 0.16, 0.34], (h) => {
        h.beginPath();
        h.moveTo(0, 0.16);
        h.bezierCurveTo(-0.1, 0.05, -0.06, -0.12, 0.02, -0.16);
        h.bezierCurveTo(0.08, -0.08, 0.06, 0.06, 0, 0.16);
        h.fillStyle = lin(h, 0, -0.16, 0, 0.16, [[0, '#ffffff'], [0.6, '#fff3c4'], [1, c.a]]);
        h.fill();
        stroke(h, [0, 0.15, 0.015, -0.12], '#e9a92c', 0.01);
      }, x + Math.sin(p * 5 + i * 2) * 0.14, y - p * 0.75);
    },
  },
};

// ─── La nave dañada: copia de su imagen con las heridas de `mask` grabadas (una vez) ───
const HURT = new WeakMap();
export function hurtSprite(spr, skin, M, mask) {
  const W = WOUNDS[skin.model];
  if (!mask || !W) return spr;
  let L = HURT.get(spr);
  if (!L) HURT.set(spr, (L = new Map()));
  let cv = L.get(mask);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: spr.width, height: spr.height });
  const g = cv.getContext('2d');
  g.drawImage(spr, 0, 0);
  const k = spr.width / (M.ext[0] * 2);
  const base = () => g.setTransform(k, 0, 0, k, spr.width / 2, spr.height / 2);
  // rebanada del casco original corrida dx (Phantom)
  const slice = (x, y, w, h, dx) => g.drawImage(spr, (x + M.ext[0]) * k, (y + M.ext[1]) * k, w * k, h * k, x + dx, y, w, h);
  W.hit.forEach((paint, i) => {
    if (!(mask & (1 << i))) return;
    base();
    g.globalAlpha = 1;
    g.lineJoin = 'round';
    on(g);
    paint(g, skin.colors, slice);
  });
  if (L.size >= 4) L.delete(L.keys().next().value);
  L.set(mask, cv);
  return cv;
}
