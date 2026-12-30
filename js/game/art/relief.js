// RELIEVE DE LAS PIEZAS FABRICADAS
//
// Una pieza no se «dibuja»: se describe por capas de ALTURA, COLOR y MATERIAL (cuánto metal, cuánto
// pulido) y aquí se ilumina punto a punto: luz arriba a la izquierda, sombra en los rincones, cantos
// pelados por los años, hollín, reflejo del horizonte en el metal y, por el canto contrario, un
// contraluz del color de su familia. Sin contornos dibujados.
// Se calcula UNA vez por pieza (en un hilo aparte, game/workshop.js) y en partida es una imagen más.
//
//   relief(id, seed, pintar, { rim, burn }) → función de dibujo para sprites.js
//   pintar(a): a.add · a.lathe · a.tube … en radios de la pieza (cabe en 1,18)
import { baked, onRebake } from '../../core/baked.js';
import { TAU, rr, halo, noHalo } from './kit.js';

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const PX = TOUCH ? 44 : 56; // px por radio del original que se guarda
const SPAN = 1.18;

const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 69069);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y, s) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const p = hash(i, j, s);
  const q = hash(i + 1, j, s);
  const r = hash(i, j + 1, s);
  return p + (q - p) * a + (r - p) * b + (p - q - r + hash(i + 1, j + 1, s)) * a * b;
}
function fbm(x, y, s, n) {
  let v = 0;
  let a = 0.5;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    v += a * noise(x, y, s + i);
    sum += a;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return v / sum;
}

// ─── Trazados ───
export const P = (...p) => (g) => {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
};
export const E = (x, y, rx, ry = rx, a = 0) => (g) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, TAU);
};
export const B = (x, y, w, h, r = 0.015) => (g) => rr(g, x, y, w, h, Math.min(r, w / 2, h / 2));
// Contorno con agujeros (se rellena por pares)
export const holed = (outer, ...inner) => {
  const f = (g) => {
    g.beginPath();
    for (const p of [outer, ...inner]) {
      g.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.closePath();
    }
  };
  f.rule = 'evenodd';
  return f;
};
export const ring = (x, y, r, n = 24, k = 1, a = 0) => Array.from({ length: n * 2 }, (_, i) => (i % 2 ? y + Math.sin(((i >> 1) / n) * TAU + a) * r * k : x + Math.cos(((i >> 1) / n) * TAU + a) * r));
// Borde desgarrado de A a B: quiebros a varias escalas, nunca dientes iguales. No repite A
export function tear(R, x0, y0, x1, y1, amp = 0.12, n = 5) {
  let L = [[x0, y0], [x1, y1]];
  for (let k = 0; k < n; k++) {
    const M = [];
    for (let i = 0; i < L.length - 1; i++) {
      const [a, b] = L[i];
      const [c, d] = L[i + 1];
      const l = Math.hypot(c - a, d - b) || 1;
      const o = (R() - 0.5) * 2 * amp;
      const t = 0.35 + R() * 0.3;
      M.push([a, b], [a + (c - a) * t - ((d - b) / l) * o, b + (d - b) * t + ((c - a) / l) * o]);
    }
    M.push(L[L.length - 1]);
    L = M;
    amp *= 0.52;
  }
  return L.slice(1).flat();
}

// ─── Lienzos de trabajo ───
const pool = [];
function layer(i, n) {
  const c = (pool[i] ??= document.createElement('canvas'));
  c.width = c.height = n;
  return c.getContext('2d', { willReadFrequently: true });
}
const lum = (h) => {
  const v = Math.round(Math.max(0, Math.min(1, h)) * 255);
  return `rgb(${v},${v},${v})`;
};
// Perfil redondo (medio cilindro) de lo a h en una fila de 64 px opacos: las rebanadas de un torneado
// pueden solaparse sin dejar anillos
let prof = null;
onRebake(() => { prof = null; });
function round(lo, h) {
  prof ??= Object.assign(document.createElement('canvas'), { width: 64, height: 1 });
  const g = prof.getContext('2d');
  for (let i = 0; i < 64; i++) {
    g.fillStyle = lum(lo + (h - lo) * Math.sqrt(1 - ((i - 31.5) / 32) ** 2));
    g.fillRect(i, 0, 1, 1);
  }
  return prof;
}

function pen(N, S, seed) {
  const [H, C, M, L] = [0, 1, 2, 3].map((i) => layer(i, N));
  const all = [H, C, M, L];
  for (const g of all) {
    g.setTransform(S, 0, 0, S, N / 2, N / 2);
    g.lineJoin = 'round';
    g.lineCap = 'butt';
  }
  const stroke = (g, p, c, w) => {
    p(g);
    g.strokeStyle = c;
    g.lineWidth = w;
    g.stroke();
  };
  const back = () => { for (const g of all) g.restore(); };
  const path = (q) => (typeof q === 'function' ? q : (g) => {
    g.beginPath();
    for (let i = 0; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]);
  });
  const skin = (p, c, m, s, sh) => {
    if (sh) { // sombra que deja sobre lo que tiene debajo
      C.save();
      C.globalCompositeOperation = 'source-atop';
      C.translate(0.018 * sh, 0.026 * sh);
      p(C);
      C.fillStyle = 'rgba(0,0,0,.5)';
      C.fill(p.rule);
      C.restore();
    }
    p(C);
    C.fillStyle = c;
    C.fill(p.rule);
    p(M);
    M.fillStyle = `rgb(${Math.round(m * 255)},${Math.round(s * 255)},0)`;
    M.fill(p.rule);
  };
  // Lo que se pide se apunta en ops y se pinta luego, de a poco (steps, abajo)
  const ops = [];
  const a = {
    R: rng(seed), ops,
    raw(fn) { ops.push(() => fn(H, C, L)); },
    // Chapa: h altura · c color · b bisel · m metal · s pulido · sh sombra
    add(p, { h = 0.5, c = '#8b939e', b = 0.02, m = 0.8, s = 0.5, sh = 1 } = {}) {
      H.save();
      p(H);
      H.clip(p.rule);
      H.fillStyle = lum(h);
      H.fillRect(-2, -2, 4, 4);
      if (b) for (let i = 0; i < 5; i++) stroke(H, p, lum(h - 0.16 * Math.min(1, b / 0.04) * (1 - i / 5) ** 1.5), b * 2 * (1 - i / 5));
      H.restore();
      skin(p, c, m, s, sh);
    },
    // Cuerpo torneado con el eje en vertical: r(y) da su radio. lo y h: altura del borde y del centro
    lathe(x, y0, y1, r, { h = 0.85, lo = 0.2, c = '#9aa3ad', m = 0.85, s = 0.6, sh = 1 } = {}) {
      const f = typeof r === 'number' ? () => r : r;
      const n = typeof r === 'number' ? 1 : Math.max(2, Math.ceil((y1 - y0) / 0.02));
      const d = (y1 - y0) / n;
      const p = (g) => {
        g.beginPath();
        for (let i = 0; i <= n; i++) g.lineTo(x - f(i / n), y0 + i * d);
        for (let i = n; i >= 0; i--) g.lineTo(x + f(i / n), y0 + i * d);
        g.closePath();
      };
      ops.push(() => {
        H.save();
        p(H);
        H.clip();
        H.fillStyle = lum(lo);
        H.fillRect(-2, -2, 4, 4);
        const pr = round(lo, h);
        for (let i = 0; i < n; i++) {
          const q = Math.max(f(i / n), f((i + 1) / n));
          H.drawImage(pr, x - q, y0 + i * d - (i ? 0.004 : 0), q * 2, d + 0.008);
        }
        H.restore();
        skin(p, c, m, s, sh);
      });
      return p;
    },
    ball(x, y, r, { h = 0.9, lo = 0.2, c = '#9aa3ad', m = 0.8, s = 0.6, sh = 1 } = {}) {
      const p = E(x, y, r);
      const gr = H.createRadialGradient(x, y, 0, x, y, r);
      for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, lum(lo + (h - lo) * Math.sqrt(1 - (i / 12) ** 2)));
      p(H);
      H.fillStyle = gr;
      H.fill();
      skin(p, c, m, s, sh);
    },
    // Tubo o cable por unos puntos (o un trazado abierto)
    tube(q, w, { h = 0.7, lo = 0.25, c = '#9aa3ad', m = 0.8, s = 0.6, sh = 0.7, cap = 'butt' } = {}) {
      const p = path(q);
      for (const g of all) g.lineCap = cap;
      const n = w > 0.09 ? 6 : w > 0.03 ? 4 : 2; // los hilos finos no necesitan más
      for (let i = 0; i < n; i++) {
        const t = 1 - i / n;
        stroke(H, p, lum(lo + (h - lo) * Math.sqrt(1 - t * t * 0.98)), w * t);
      }
      if (sh) {
        C.save();
        C.globalCompositeOperation = 'source-atop';
        C.translate(0.02 * sh, 0.03 * sh);
        stroke(C, p, 'rgba(0,0,0,.45)', w);
        C.restore();
      }
      stroke(C, p, c, w);
      stroke(M, p, `rgb(${Math.round(m * 255)},${Math.round(s * 255)},0)`, w);
      for (const g of all) g.lineCap = 'butt';
    },
    // Junta: surco fino. ink: cuánto oscurece el color
    cut(q, w = 0.012, d = 0.4, ink = 0.5) {
      stroke(H, path(q), `rgba(0,0,0,${d})`, w);
      C.globalCompositeOperation = 'source-atop';
      stroke(C, path(q), `rgba(8,10,14,${ink})`, w * 0.85);
      C.globalCompositeOperation = 'source-over';
    },
    ink(q, c, w = 0.009) { // trazo solo de color
      stroke(C, path(q), c, w);
    },
    rivet(x, y, r = 0.011) {
      E(x, y, r)(H);
      H.fillStyle = 'rgba(255,255,255,.5)';
      H.fill();
      E(x + r * 0.4, y + r * 0.5, r * 1.5)(C);
      C.fillStyle = 'rgba(0,0,0,.28)';
      C.fill();
    },
    rivets(x0, y0, x1, y1, step = 0.06, r = 0.0105) {
      const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / step);
      for (let i = 0; i <= n; i++) a.rivet(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r);
    },
    bolt(x, y, r = 0.03, c = '#8d959f') {
      a.add(E(x, y, r * 1.35), { h: 0.72, c: '#6d747d', b: r * 0.4, m: 0.9, s: 0.5 });
      a.add(P(...ring(x, y, r, 6)), { h: 0.88, c, b: r * 0.4, m: 0.95, s: 0.7 });
    },
    // Agujero: pozo oscuro
    pit(p, c = '#090a0d') {
      a.add(p, { h: 0.06, c, b: 0, m: 0, s: 0, sh: 0 });
    },
    // Solo color (pintura, etiquetas) y color con otra textura
    dye(p, c, k = 1) {
      C.save();
      C.globalCompositeOperation = 'source-atop';
      C.globalAlpha = k;
      p(C);
      C.fillStyle = c;
      C.fill(p.rule);
      C.restore();
    },
    tint(x0, y0, x1, y1, stops) { // degradado de color (temple del metal por calor)
      const gr = C.createLinearGradient(x0, y0, x1, y1);
      for (const [t, c] of stops) gr.addColorStop(t, c);
      C.save();
      C.globalCompositeOperation = 'source-atop';
      C.fillStyle = gr;
      C.fillRect(-2, -2, 4, 4);
      C.restore();
    },
    text(t, x, y, z, c = '#23262b', k = 0.7, r = 0) {
      C.save();
      C.globalCompositeOperation = 'source-atop';
      C.translate(x, y);
      C.rotate(r);
      C.globalAlpha = k;
      C.fillStyle = c;
      C.font = `700 ${z}px "Arial Narrow", Arial, sans-serif`;
      C.textAlign = 'left';
      C.textBaseline = 'alphabetic';
      C.fillText(t, 0, 0);
      C.restore();
    },
    // Arrugas de manta térmica: planos de n pliegues repartidos, con su cresta. k: hondura
    crumple(p, n, k = 0.3) {
      const z = [];
      for (let i = 0; i < n; i++) z.push([(a.R() - 0.5) * 2.2, (a.R() - 0.5) * 2.2, a.R() * TAU, 0.35 + a.R() * 0.65]);
      ops.push(() => {
        const w = 64; // mapa de alturas pequeño: cada punto toma el plano del pliegue más cercano
        const g = layer(4, w);
        const D = g.createImageData(w, w);
        for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
          const x = (i / w - 0.5) * 2.4 + Math.sin(j * 0.31) * 0.03;
          const y = (j / w - 0.5) * 2.4 + Math.sin(i * 0.25) * 0.03;
          let [b1, b2, q] = [9, 9, null];
          for (const s of z) {
            const d = (x - s[0]) ** 2 + (y - s[1]) ** 2;
            if (d < b1) { b2 = b1; b1 = d; q = s; } else if (d < b2) b2 = d;
          }
          const v = ((x - q[0]) * Math.cos(q[2]) + (y - q[1]) * Math.sin(q[2])) * q[3] * 1.6 - Math.max(0, 0.05 - (Math.sqrt(b2) - Math.sqrt(b1))) * 5;
          const e = (j * w + i) * 4;
          D.data[e] = D.data[e + 1] = D.data[e + 2] = v > 0 ? 255 : 0;
          D.data[e + 3] = Math.min(1, Math.abs(v) * k * 2) * 255;
        }
        g.putImageData(D, 0, 0);
        H.save();
        p(H);
        H.clip(p.rule);
        H.imageSmoothingQuality = 'high';
        H.drawImage(pool[4], -1.2, -1.2, 2.4, 2.4);
        H.restore();
      });
    },
    // Curva toda la superficie de p en vertical (y0–y1): centro alto, bordes bajos
    bow(p, y0, y1, lo, h) {
      const gr = H.createLinearGradient(0, y0, 0, y1);
      for (let i = 0; i <= 20; i++) gr.addColorStop(i / 20, lum(lo + (h - lo) * Math.sqrt(1 - ((i - 10) / 10.4) ** 2)));
      p(H);
      H.fillStyle = gr;
      H.fill(p.rule);
    },
    // Cuenco elíptico: del borde (h) al fondo (lo)
    bowl(x, y, rx, ry, h, lo) {
      H.save();
      H.translate(x, y);
      H.scale(1, ry / rx);
      const gr = H.createRadialGradient(0, 0, 0, 0, 0, rx);
      for (let i = 0; i <= 20; i++) gr.addColorStop(i / 20, lum(lo + (h - lo) * (i / 20) ** 2));
      H.fillStyle = gr;
      H.beginPath();
      H.arc(0, 0, rx, 0, TAU);
      H.fill();
      H.restore();
    },
    dent(x, y, r, d = 0.2) {
      const gr = H.createRadialGradient(x, y, 0, x, y, r);
      for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, `rgba(0,0,0,${d * (0.5 + 0.5 * Math.cos((i / 6) * Math.PI))})`);
      H.save();
      H.globalCompositeOperation = 'source-atop';
      H.fillStyle = gr;
      H.fillRect(x - r, y - r, r * 2, r * 2);
      H.restore();
    },
    clip(p, fn) {
      ops.push(() => {
          for (const g of all) {
            g.save();
            p(g);
            g.clip(p.rule);
          }
      });
      fn();
      ops.push(back);
    },
    at(x, y, r, fn) {
      ops.push(() => {
          for (const g of all) {
            g.save();
            g.translate(x, y);
            g.rotate(r);
          }
      });
      fn();
      ops.push(back);
    },
    erase(p) {
      for (const g of [H, C, M]) {
        g.save();
        g.globalCompositeOperation = 'destination-out';
        p(g);
        g.fill(p.rule);
        g.restore();
      }
    },
    lamp(p, c, k = 1) { // piloto, ventana o rendija encendida
      L.globalCompositeOperation = 'lighter';
      L.globalAlpha = k;
      p(L);
      L.fillStyle = c;
      L.fill(p.rule);
      L.globalAlpha = 1;
    },
    // Grieta o conducto encendido: surco hundido y luz de fuera adentro. cols: tres 'r,g,b'
    vein(q, w, [far, mid, core], k = 1) {
      a.cut(q, w * 2.2, 0.55, 0.85);
      a.raw((h, c, l) => {
        l.globalCompositeOperation = 'lighter';
        for (const [col, o, u] of [[far, 0.25, 3], [mid, 0.8, 1], [core, 0.8, 0.4]]) stroke(l, path(q), `rgba(${col},${o * k})`, w * u);
      });
    },
    // Franja de aviso pintada y gastada, dentro de p
    warn(p, x, y, w, h, s = 0.07) {
      a.clip(p, () => {
        a.dye(B(x, y, w, h, 0), '#b8862a', 0.85);
        for (let t = -h; t < w; t += s * 2) a.dye(P(x + t, y + h, x + t + h, y, x + t + h + s, y, x + t + s, y + h), '#14130f', 0.85);
      });
    },
    // Coraza de nave: paneles de tonos parecidos, juntas quebradas y registros. s: tamaño de panel
    plating(p, s = 0.2, { k = 0.14, rows = true, n = 12 } = {}) {
      const { R } = a;
      a.clip(p, () => {
        for (let i = 0; i < n * 2; i++) {
          const [x, y] = [-1.1 + R() * 2.1, -1.1 + Math.floor((R() * 2.2) / s) * s];
          a.dye(B(x, y, s * (0.6 + R() * 1.6), s * 0.98, 0), i % 2 ? '#ffffff' : '#05030c', R() * k);
        }
        for (let y = -1.1; y < 1.1; y += s) {
          const [x, d] = [-0.6 + R() * 1.2, (R() - 0.5) * s * 0.7];
          a.cut([-1.2, y, x, y, x + Math.abs(d), y + d, 1.2, y + d], 0.011, 0.26, 0.45);
          for (let j = 0; j < 4; j++) { const u = -1.1 + R() * 2.2; a.cut([u, y, u, y + s], 0.01, 0.3, 0.45); }
          if (rows && R() > 0.4) a.rivets(-1.1, y + 0.025, x, y + 0.025, 0.045, 0.006);
        }
        for (let i = 0; i < n; i++) { // registros, rejillas y tomas
          const [x, y, w, h] = [-1 + R() * 2, -1 + R() * 2, 0.04 + R() * 0.09, 0.025 + R() * 0.05];
          const up = R() > 0.45;
          a.add(B(x, y, w, h, 0.006), { h: up ? 0.84 : 0.4, c: up ? '#8b889c' : '#2b2936', b: 0.01, m: 0.6, s: 0.4, sh: up ? 0.8 : 0 });
          if (!up) for (let q = 0.012; q < h; q += 0.014) a.cut([x, y + q, x + w, y + q], 0.005, 0.4, 0.4);
        }
      });
    },
    // Interior abierto: cubiertas, mamparos y compartimentos, algunos con luz
    decks(p, { n = 7, m = 6, r = 0, c = 'rgb(255,186,110)', lit = 0.3 } = {}) {
      const { R } = a;
      a.pit(p, '#0b0911');
      a.clip(p, () => a.at(0, 0, r, () => {
        for (let i = 0; i < m; i++) { const x = -1.1 + (i / m) * 2.2 + R() * 0.1; a.add(B(x, -1.2, 0.035, 2.4, 0), { h: 0.24, c: '#4b4656', b: 0.01, m: 0.6, s: 0.3, sh: 0 }); }
        for (let i = 0; i <= n; i++) {
          const y = -1.1 + (i / n) * 2.2;
          a.add(B(-1.2, y, 2.4, 0.03, 0), { h: 0.36, c: '#6d677c', b: 0.01, m: 0.7, s: 0.35 });
          for (let x = -1.1; x < 1.1; x += 0.05) {
            const q = R();
            if (q < lit) a.lamp(B(x, y + 0.05 + R() * 0.03, 0.022, 0.03, 0.003), c, 0.35 + R() * 0.6);
            else if (q > 0.8) a.add(B(x, y + 0.06, 0.03 + R() * 0.03, 1.6 / n - 0.08, 0.005), { h: 0.2 + R() * 0.1, c: '#3a3644', b: 0.006, m: 0.5, s: 0.3, sh: 0 });
          }
          if (R() < 0.6) a.glow(-0.9 + R() * 1.8, y + 0.1, 0.16, '255,150,70', 0.3);
        }
      }));
    },
    glow(x, y, r, c, k = 1) { // luz propia fija (c: 'r,g,b')
      const gr = L.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${c},${k})`);
      gr.addColorStop(0.3, `rgba(${c},${k * 0.4})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      L.globalCompositeOperation = 'lighter';
      L.fillStyle = gr;
      L.fillRect(x - r, y - r, r * 2, r * 2);
    },
  };
  // ─── Daño ─── con su propio azar (D): romper una pieza no mueve el resto de su dibujo
  const D = rng(seed + 4099);
  const tube = a.tube;
  const rag = (x, y, rx, ry, q = 0, n = 8, j = 0.34) => { // contorno irregular alrededor de un punto
    const o = D() * TAU;
    const c = Array.from({ length: n }, (_, i) => {
      const [t, k] = [o + ((i + D() * 0.5) / n) * TAU, 1 - j + D() * j * 1.3];
      const [u, v] = [Math.cos(t) * rx * k, Math.sin(t) * ry * k];
      return [x + u * Math.cos(q) - v * Math.sin(q), y + u * Math.sin(q) + v * Math.cos(q)];
    });
    return c.flatMap((p, i) => tear(D, ...p, ...c[(i + 1) % n], Math.min(rx, ry) * 0.16, 3));
  };
  const grow = (p, x, y, k) => P(...p.map((v, i) => (i % 2 ? y + (v - y) * k : x + (v - x) * k)));
  const atop = (g, p, c, op = 'source-atop') => { // solo sobre la pieza
    g.save();
    g.globalCompositeOperation = op;
    p(g);
    g.fillStyle = c;
    g.fill();
    g.restore();
  };
  // Herida: hollín, labio de chapa doblada, la capa de debajo y el hueco. open: arranca el trozo ·
  // bars: costillas partidas · hot: canto al rojo ('r,g,b') · c: capa de debajo · k: cuánta se ve
  a.wound = (x, y, rx, ry = rx, q = 0, { open = 0, bars = 2, hot, c = '#3a3b40', k = 1.28, lip = 'rgba(205,210,216,.55)' } = {}) => {
    const w = rag(x, y, rx, ry, q);
    const [p, o, e] = [P(...w), grow(w, x, y, k), grow(w, x, y, k * 1.09)];
    ops.push(() => {
      atop(C, grow(w, x, y, k * 1.7), 'rgba(9,7,6,.22)');
      atop(C, grow(w, x, y, k * 1.32), 'rgba(9,7,6,.32)');
      atop(H, e, 'rgba(255,255,255,.3)');
      atop(C, e, lip);
      atop(H, o, lum(0.2));
      atop(C, o, c);
      atop(M, o, 'rgb(130,70,0)');
      atop(L, o, '#000', 'destination-out');
      if (open) for (const g of all) atop(g, p, '#000', 'destination-out');
      else {
        atop(H, p, lum(0.05));
        atop(C, p, '#0b0a0c');
        atop(M, p, '#000');
      }
    });
    const thin = Math.min(0.034, Math.min(rx, ry) * 0.2);
    if (open) for (let i = 0; i < bars; i++) { // costillas partidas que salen del canto hacia el hueco
      const t = q + (i % 2 ? Math.PI : 0) + (D() - 0.5) * 1.3;
      const [u, v] = [Math.cos(t) * Math.cos(q) * rx - Math.sin(t) * Math.sin(q) * ry, Math.cos(t) * Math.sin(q) * rx + Math.sin(t) * Math.cos(q) * ry];
      const l = 0.25 + D() * 0.4;
      const [X, Y] = [x + u * 1.16, y + v * 1.16];
      const e2 = [x + u * l + (D() - 0.5) * rx * 0.3, y + v * l + (D() - 0.5) * ry * 0.4];
      ops.push(() => {
        const z = C.getTransform().transformPoint({ x: X, y: Y });
        if (C.getImageData(z.x | 0, z.y | 0, 1, 1).data[3] > 128) tube([X, Y, ...e2], thin, { c: '#767b82', h: 0.42 }); // solo si ahí queda pieza que la sujete
      });
    } else if (bars) a.clip(p, () => a.at(x, y, q, () => { // por el hueco se ven sus costillas y un cable
      for (let i = -bars; i <= bars; i++) a.tube([i * rx * 0.52 + rx * 0.2, -ry * 1.4, i * rx * 0.52 + rx * 0.1, ry * 1.4], thin * 0.8, { c: '#5d626a', h: 0.3 });
      a.tube([-rx * 1.4, -ry * 0.1, rx * 1.4, ry * 0.25], thin, { c: '#7d828a', h: 0.4 });
      a.tube((g) => { g.beginPath(); g.moveTo(-rx * 1.4, ry * 0.5); g.bezierCurveTo(-rx * 0.3, -ry * 0.9, rx * 0.2, ry * 1.1, rx * 1.4, -ry * 0.5); }, thin * 0.7, { c: ['#8f3226', '#c08a2b', '#2f5f86'][(D() * 3) | 0], m: 0, h: 0.46 });
    }));
    if (hot) ops.push(() => { // canto al rojo, solo donde queda pieza
      const g = layer(4, N);
      g.setTransform(C.getTransform());
      g.globalCompositeOperation = 'lighter';
      for (const [z, t] of [[0.15, 0.12], [0.08, 0.2], [0.04, 0.35], [0.014, 0.5]]) stroke(g, p, `rgba(${hot},${open ? t : t * 0.4})`, z);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(pool[1], 0, 0);
      L.save();
      L.setTransform(1, 0, 0, 1, 0, 0);
      L.globalCompositeOperation = 'lighter';
      L.drawImage(pool[4], 0, 0);
      L.restore();
    });
  };
  a.bite = (x, y, rx, ry, q, o) => a.wound(x, y, rx, ry, q, { open: 1, ...o });
  // Impacto pequeño: quemadura, chapa hundida, borde levantado y pozo
  a.shot = (x, y, z, c = '#6a7588') => {
    a.dye(E(x, y, z * 2.6), '#0b0c10', 0.35);
    a.dye(E(x, y, z * 1.8), '#0b0c10', 0.45);
    a.dent(x, y, z * 2.4, 0.3);
    a.add(P(...rag(x, y, z * 1.35, z * 1.35, 0, 7)), { h: 0.62, c, b: 0.008, m: 0.9, s: 0.5, sh: 0 });
    a.pit(P(...rag(x, y, z, z, 0, 6)));
  };
  // Grieta fina que serpentea: n tramos de largo l. c: brillo del canto
  a.crack = (x, y, q, n = 5, l = 0.09, c = 'rgba(225,230,238,.4)') => {
    const p = [x, y];
    for (let i = 0; i < n; i++) {
      q += (D() - 0.5) * 1.2;
      p.push(p[p.length - 2] + Math.cos(q) * l, p[p.length - 1] + Math.sin(q) * l);
    }
    a.raw((h, u) => {
      u.save();
      u.globalCompositeOperation = 'source-atop';
      stroke(u, path(p.map((v) => v + 0.009)), c, 0.008);
      u.restore();
    });
    a.cut(p, 0.013, 0.5, 0.85);
  };
  // Rozaduras de siglo y medio de choques
  a.scrape = (n, c = 'rgba(214,220,228,.4)') => {
    const q = Array.from({ length: n }, () => { const [x, y, t, l] = [D() * 1.8 - 0.9, D() * 1.8 - 0.9, D() * TAU, 0.05 + D() * 0.14]; return [x, y, x + Math.cos(t) * l, y + Math.sin(t) * l]; });
    a.raw((h, u) => {
      u.save();
      u.globalCompositeOperation = 'source-atop';
      for (const p of q) stroke(u, path(p), c, 0.006);
      u.restore();
    });
  };
  // Trozos que se soltaron y viajan al lado: [x, y, radio, color]
  a.bits = (...v) => {
    for (const [x, y, z, c] of v) a.add(P(...rag(x, y, z, z * (0.5 + D() * 0.3), D() * TAU, 6, 0.4)), { h: 0.4, c, b: 0.014, m: 0.6, s: 0.45 });
  };
  // Mazo de cables cortados que asoma
  a.frays = (x, y, q, len = 0.3, n = 5, w = 0.03) => {
    for (let i = 0; i < n; i++) {
      const t = q + (i - (n - 1) / 2) * 0.26 + (D() - 0.5) * 0.3;
      const l = len * (0.6 + D() * 0.6);
      a.tube((g) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(q) * l * 0.6, y + Math.sin(q) * l * 0.6, x + Math.cos(t) * l, y + Math.sin(t) * l); }, w, { c: ['#8f3226', '#b9b6ac', '#c08a2b', '#2f5f86', '#3b3d40'][i % 5], m: 0, s: 0.5, h: 0.5 });
    }
  };
  for (const k of ['add', 'ball', 'tube', 'cut', 'ink', 'rivet', 'dye', 'tint', 'text', 'bow', 'bowl', 'dent', 'erase', 'lamp', 'glow']) {
    const fn = a[k];
    a[k] = (...v) => { ops.push(() => fn(...v)); };
  }
  return a;
}

// ─── Iluminación ───
function blur(a, n, r) {
  if (r < 1) return a;
  const t = new Float32Array(a.length);
  const o = new Float32Array(a.length);
  const w = 1 / (2 * r + 1);
  const cl = (v) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  for (let y = 0; y < n; y++) {
    let s = 0;
    for (let x = -r; x <= r; x++) s += a[y * n + cl(x)];
    for (let x = 0; x < n; x++) {
      t[y * n + x] = s * w;
      s += a[y * n + cl(x + r + 1)] - a[y * n + cl(x - r)];
    }
  }
  for (let x = 0; x < n; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[cl(y) * n + x];
    for (let y = 0; y < n; y++) {
      o[y * n + x] = s * w;
      s += t[cl(y + r + 1) * n + x] - t[cl(y - r) * n + x];
    }
  }
  return o;
}
const ROWS = 18; // filas por paso
const [LX, LY, LZ] = [-0.52, -0.62, 0.59];
const HL = 1 / Math.hypot(LX, LY, LZ + 1);

// En tramos: el primer paso toma las capas ya pintadas; cada uno de los demás ilumina unas filas
// y el último devuelve la imagen. Así un celular lento la prepara sin que el menú se trabe
function* light(N, S, seed, { rim, edge = 1, burn = [] }) {
  const [H, C, M, L] = pool.slice(0, 4).map((c) => c.getContext('2d'));
  const out = C.getImageData(0, 0, N, N);
  const D = out.data;
  const h8 = H.getImageData(0, 0, N, N).data;
  const mt = M.getImageData(0, 0, N, N).data;
  const n = N * N;
  const k = N / 256;
  let h = new Float32Array(n);
  let al = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    al[i] = D[i * 4 + 3] / 255;
    h[i] = (h8[i * 4] / 255) * al[i];
  }
  h = blur(h, N, 1); // quita los escalones de los 8 bits
  const near = blur(h, N, Math.max(1, Math.round(3 * k)));
  const wide = Math.max(2, Math.round(7 * k));
  const soft = blur(blur(h, N, wide), N, wide);
  const rimR = Math.max(1, Math.round(5 * k));
  al = blur(blur(al, N, rimR), N, rimR);
  const rc = rim.map((v) => (v / 255) ** 2);
  const glows = L.getImageData(0, 0, N, N);
  yield null;
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    if (x === 1 && y % ROWS === 0) yield null;
    const i = y * N + x;
    const j = i * 4;
    if (!D[j + 3]) continue;
    const X = (x - N / 2) / S;
    const Y = (y - N / 2) / S;
    const g1 = fbm(X * 5 + 9, Y * 5 + 9, seed, 4); // manchas
    const g2 = noise(X * 30 + 70, Y * 30 + 70, seed + 9); // grano
    let nx = (h[i - 1] - h[i + 1]) * N * 0.42 + (g2 - 0.5) * 0.16;
    let ny = (h[i - N] - h[i + N]) * N * 0.42 + (g2 - 0.5) * 0.12;
    const nz = 1 / Math.hypot(nx, ny, 1);
    nx *= nz;
    ny *= nz;
    const met = mt[j] / 255;
    const pol = mt[j + 1] / 255;
    const dif = Math.max(0, nx * LX + ny * LY + nz * LZ);
    const sp = Math.max(0, (nx * LX + ny * LY + nz * (LZ + 1)) * HL) ** (8 + pol * 70) * (0.25 + pol * 1.1);
    const ao = Math.max(0.26, Math.min(1.15, 1 + (h[i] - soft[i]) * 2.6));
    const wear = Math.max(0, Math.min(1, (h[i] - near[i]) * 16 - 0.25 + (g1 - 0.5) * 0.9));
    let br = 0;
    for (const [bx, by, r] of burn) br = Math.max(br, 1 - Math.hypot(X - bx, Y - by) / r + (g1 - 0.5) * 0.8);
    br = Math.max(0, Math.min(1, br * 1.25));
    const env = met * (0.1 + 0.34 * Math.max(0, 1 - Math.abs(ny * 1.3 + 0.42) * 2.4) + 0.12 * Math.max(0, -ny));
    const form = Math.max(0.35, Math.min(1.25, 0.95 - X * 0.24 - Y * 0.32)); // el lado de la luz, más claro
    const back = Math.max(0, nx * 0.62 + ny * 0.7 + 0.3) * Math.max(0, Math.min(0.28, 1 - al[i] * 1.22)) * 4.2 * edge; // tope: un cable fino no se tiñe entero
    const dirt = (0.74 + 0.48 * g1) * (1 - br * 0.86);
    for (let q = 0; q < 3; q++) {
      let c = (D[j + q] / 255) ** 2;
      c = (c + (0.5 - c) * wear * met * 0.7) * dirt;
      if (!q) c += br * 0.012;
      let v = c * (0.1 + q * 0.012 + dif * 1.62 * (1 - met * 0.32) * form) * ao + c * env * 2.1;
      v += sp * (met ? 0.35 + c * 1.1 : 0.3) * (1 - br * 0.8) * ao * 0.8 + back * rc[q];
      D[j + q] = 255 * Math.sqrt(Math.min(1, (v / (1 + v * 0.3)) * 1.14));
    }
  }
  const G = glows.data;
  for (let i = 0; i < G.length; i += 4) if (G[i + 3]) { // las luces propias se suman
    const k = G[i + 3] / 255;
    for (let q = 0; q < 3; q++) D[i + q] = Math.min(255, D[i + q] + G[i + q] * k);
    D[i + 3] = Math.max(D[i + 3], G[i + 3]);
  }
  const cv = Object.assign(document.createElement('canvas'), { width: N, height: N });
  cv.getContext('2d').putImageData(out, 0, 0);
  yield cv;
}

// Piezas ya dibujadas (art/special.js, ancient.js, legendary.js): su dibujo da el color; de su silueta
// y sus claros sale la altura, y se iluminan como las demás. Lo muy claro sigue siendo luz propia
function* recast(N, S, seed, paint, look, id) {
  const me = (owner = {});
  const a = pen(N, S, seed);
  const [H, C, M, L] = pool.slice(0, 4).map((c) => c.getContext('2d'));
  noHalo(true);
  paint(C, rng(seed), 0.026, 0);
  noHalo(false);
  const D = C.getImageData(0, 0, N, N).data;
  yield null;
  if (owner !== me) return;
  const n = N * N;
  let al = new Float32Array(n);
  let lu = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    al[i] = D[i * 4 + 3] / 255;
    lu[i] = ((D[i * 4] * 0.3 + D[i * 4 + 1] * 0.55 + D[i * 4 + 2] * 0.15) / 255) * al[i];
  }
  const r = Math.max(1, Math.round(N * 0.022));
  al = blur(blur(al, N, r), N, r);
  lu = blur(lu, N, 1);
  const [met, pol, relief] = look.art;
  const h = H.createImageData(N, N);
  const m = H.createImageData(N, N);
  const l = H.createImageData(N, N);
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    const o = D[j + 3];
    const v = 255 * Math.min(1, 0.3 + 0.42 * al[i] + relief * lu[i]);
    h.data[j] = h.data[j + 1] = h.data[j + 2] = v;
    h.data[j + 3] = m.data[j + 3] = o;
    m.data[j] = met * 255;
    m.data[j + 1] = pol * 255;
    const e = Math.max(0, lu[i] - 0.52) * 1.5;
    for (let q = 0; q < 3; q++) l.data[j + q] = D[j + q];
    l.data[j + 3] = Math.min(1, e) * o;
  }
  const flat = (g, im) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.putImageData(im, 0, 0);
  };
  flat(H, h);
  flat(M, m);
  flat(L, l);
  for (const g of [H, C, M, L]) g.setTransform(S, 0, 0, S, N / 2, N / 2);
  look.hurt?.[id]?.(a); // lo que se le rompió
  for (const f of a.ops) f();
  yield* light(N, S, seed, look);
}

export const reliefStore = baked(new Map()); // id → original
const masters = reliefStore;
let owner = null;
// look: rim color del contraluz (edge: cuánto) · burn hollín [x, y, radio] · px original más fino
export function relief(id, seed, paint, look) {
  const own = Math.round(PX * (look.px ?? 1));
  function* steps(px) {
    const N = Math.ceil(px * SPAN * 2);
    if (look.art) {
      yield* recast(N, px, seed, paint, look, id);
      return;
    }
    const me = (owner = {}); // los lienzos de trabajo son de todas: si otra pieza los toma, se empieza de nuevo
    const a = pen(N, px, seed);
    paint(a);
    let t = performance.now();
    for (let i = 0; i < a.ops.length; i++) {
      a.ops[i]();
      // el navegador deja el trazado para el final: leer un punto lo obliga a hacer lo pedido hasta aquí
      if (i % 36 < 35) continue;
      for (let k = 0; k < 4; k++) pool[k].getContext('2d').getImageData(0, 0, 1, 1);
      if (performance.now() - t < 4) continue;
      yield null;
      if (owner !== me) return;
      t = performance.now();
    }
    yield* light(N, px, seed, look);
  }
  const make = (px) => {
    let cv = null;
    for (const s of steps(px)) cv = s;
    return cv;
  };
  const draw = (g) => {
    const px = g.getTransform().a;
    let cv = px > own * 1.3 ? make(px) : masters.get(id); // enorme (el manual): a su tamaño
    if (!cv) masters.set(id, (cv = make(own)));
    g.imageSmoothingQuality = 'high';
    g.drawImage(cv, -SPAN, -SPAN, SPAN * 2, SPAN * 2);
  };
  // Por adelantado: cada llamada hace un paso; true mientras falte
  let job = null;
  draw.warm = () => {
    if (masters.has(id)) return false;
    job ??= steps(own);
    const { value, done } = job.next();
    if (value) masters.set(id, value);
    if (value || done) job = null;
    return !value;
  };
  return draw;
}
// Una familia de piezas ya dibujadas, con su aura (un color, o uno por pieza)
export const recastAll = (arts, seed, look, aura, k) => Object.fromEntries(Object.entries(arts).map(([id, paint], i) => {
  const f = relief(id, seed + i * 7, paint, look);
  const draw = (g) => {
    halo(g, aura[id] ?? aura, k, 1.5);
    f(g);
  };
  draw.warm = f.warm;
  return [id, draw];
}));
