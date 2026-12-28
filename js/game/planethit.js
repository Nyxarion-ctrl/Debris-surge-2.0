// IMPACTOS SOBRE EL PLANETA — la reacción del planeta cuando algo lo alcanza de verdad.
//
// Se dispara solo con la colisión real (eventos 'impact' y 'burn' de orbital.js, uno por
// pieza): la aproximación (trayectoria y aviso) es cosa de hazardmarks.js.
// Todo se dibuja en el PUNTO DE CONTACTO, visto de canto: el suelo se aleja en perspectiva
// (recortado al disco del planeta) y lo que sale despedido sube según la normal del punto.
//   suelo      luz del fuego sobre el terreno · onda aplastada que corre por la superficie
//   atmósfera  la onda corre por el borde del planeta hacia los dos lados
//   columna    destello · chorros en parábola que vuelven a caer · fuego que se apaga en humo ·
//              cascotes · brasas que suben
//   huella     cráter con grietas encendidas que se enfría y queda unos segundos
// Cada materia golpea a su manera (LOOK): roca, magma, hielo, metal, energía, volátil, tóxico,
// casco y núcleo; lo que solo se quema al entrar deja una estela corta.
//
// CELULAR (y PC en Ligera): el impacto entero —suelo, onda, columna, fuego y humo— se hornea en
// una tira de dibujos la primera vez que se ve y después es UNA imagen por fotograma. En PC se
// dibuja en vivo con la misma receta.
import { on } from '../core/events.js';
import { burst } from './particles.js';
import { glowDot } from './sprites.js';
import { TAU } from './physics.js';
import { rgba, mix } from './color.js';

const HITS = []; // impactos activos (se liberan al terminar)
const SCARS = []; // huellas en la superficie
const MAX = 10;
let G = null;

// hot/core/deep: fuego (medio, corazón, apagándose) · smoke: humo · chip: cascotes
// jets: chorros · up: altura · fire/fog: cuánto fuego y humo · dur: s · dome: cúpula · arc: rayos
const ROCK = { hot: '#fb923c', core: '#fff7ed', deep: '#b91c1c', smoke: '#6b625c', chip: '#3a332e', jets: 11, up: 1, fire: 1, fog: 0.75, dur: 1.5, scar: '#fb923c' };
const LAVA = { ...ROCK, hot: '#f97316', core: '#fef3c7', smoke: '#4a3b34', chip: '#fdba74', jets: 15, up: 1.15, fire: 1.35, dur: 1.7, scar: '#f97316' };
const ICE = { ...ROCK, hot: '#7dd3fc', core: '#ffffff', deep: '#38bdf8', smoke: '#cfe4f2', chip: '#f0f9ff', jets: 13, up: 1.25, fire: 0.5, fog: 0.9, dur: 1.8, scar: '#bae6fd', frost: true };
const METAL = { ...ROCK, hot: '#fcd34d', core: '#ffffff', deep: '#f97316', smoke: '#64748b', chip: '#cbd5e1', jets: 20, up: 1.35, fire: 0.65, fog: 0.5, dur: 1.4, scar: '#fcd34d' };
const LOOK = {
  meteor: ROCK, h_magma: LAVA, h_bolide: LAVA, h_comet: ICE, h_iron: METAL, h_pallasite: METAL, h_shrapnel: METAL,
  h_volatile: { ...LAVA, hot: '#ef4444', core: '#fee2e2', deep: '#7f1d1d', chip: '#575258', scar: '#ef4444' },
  h_energy: { ...ICE, hot: '#22d3ee', core: '#ecfeff', deep: '#0891b2', smoke: '#475569', fog: 0.5, up: 1.1, dur: 1.4, scar: '#22d3ee', frost: false, arc: true },
  toxic: { ...ROCK, hot: '#a3b552', core: '#f4f8d8', deep: '#4d5a1e', smoke: '#5d6d2c', chip: '#c4cf86', jets: 14, up: 0.7, fire: 0.7, fog: 1, dur: 1.8, scar: '#a3b552' },
  hulk: { ...METAL, hot: '#fb923c', core: '#f5f3ff', deep: '#7c3aed', smoke: '#4b5163', chip: '#a78bfa', jets: 16, up: 1.2, fire: 1, fog: 0.8, dur: 1.6, scar: '#fb923c' },
  unstable: { ...LAVA, hot: '#fb7185', core: '#fff1f2', deep: '#9f1239', chip: '#52525b', jets: 9, fire: 0.6, scar: '#fb7185', dome: true },
  burn: { ...ROCK, hot: '#fdba74', core: '#ffffff', jets: 4, up: 0.8, fire: 0, fog: 0, dur: 0.6, scar: null },
};

// ─── Azar fijo ───────────────────────────────────────────────────────────────────────
// Cada receta tiene su reparto; en vivo (PC) hay cuatro y además se refleja al azar
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const casts = new Map();
function castOf(L, v) {
  let c = casts.get(L);
  if (!c) casts.set(L, (c = []));
  if (c[v]) return c[v];
  const r = rnd(991 + v * 7919);
  const n = L.jets;
  c[v] = {
    // abanico: los del centro suben más, los de los lados salen rasantes
    jets: Array.from({ length: n }, (_, i) => {
      const a = ((i + r() * 0.8) / n - 0.5) * 2.3;
      return { a, v: (0.75 + r() * 0.65) * L.up * (1.15 - Math.abs(a) * 0.35), l: 0.55 + r() * 0.45, w: r() < 0.35 };
    }),
    chips: Array.from({ length: L.fire || L.fog ? 9 : 0 }, () => ({ a: (r() - 0.5) * 2.1, v: (0.5 + r() * 0.75) * L.up, s: 0.014 + r() * 0.02, q: r() * TAU, w: (r() - 0.5) * 16 })),
    puffs: Array.from({ length: L.fire || L.fog ? 9 : 0 }, (_, i) => ({
      x: (r() - 0.5) * (i < 4 ? 0.16 : 0.5), y: (i < 4 ? 0.22 + i * 0.13 : 0.06 + r() * 0.16) * L.up,
      d: r() * 0.09, s: 0.125 + r() * 0.075 + (i === 3 ? 0.07 : 0), q: r() * TAU, w: (r() - 0.5) * 1.4,
    })),
    dots: Array.from({ length: L.fire ? 11 : 0 }, () => ({ x: (r() - 0.5) * 0.7, y: 0.3 + r() * 0.6, s: 0.006 + r() * 0.008, d: r() * 0.35, w: r() * TAU })),
  };
  return c[v];
}

// Bocanada con relieve (lóbulos iluminados desde arriba): una imagen por color
const puffs = new Map();
function puff(lit, mid, dark) {
  const k = lit + mid + dark;
  let c = puffs.get(k);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 });
  const g = c.getContext('2d');
  g.translate(48, 48);
  const r = rnd(4242);
  const blob = (x, y, R, col, a) => {
    const gr = g.createRadialGradient(x, y - R * 0.25, 0, x, y, R);
    gr.addColorStop(0, rgba(col, a));
    gr.addColorStop(0.6, rgba(col, a * 0.7));
    gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    g.fillRect(x - R, y - R * 1.3, R * 2, R * 2.4);
  };
  for (let i = 0; i < 11; i++) {
    const q = (i / 11) * TAU + r();
    blob(Math.cos(q) * 21, Math.sin(q) * 21, 15 + r() * 7, Math.sin(q) > 0.1 ? dark : mid, 0.7);
  }
  blob(0, 2, 27, mid, 0.85);
  for (let i = 0; i < 7; i++) blob((r() - 0.5) * 36, -6 - r() * 16, 8 + r() * 6, lit, 0.62);
  puffs.set(k, c);
  return c;
}

// ─── El impacto, en su propio espacio ─────────────────────────────────────────────────
// Origen: punto de contacto. −y: hacia fuera (normal). Unidad: radio del planeta × tamaño, así
// que el planeta es un disco de radio Rd con centro en (0, Rd). C: reparto (castOf)
const GRAV = 1.7;
const jx = (j, t) => Math.sin(j.a) * j.v * t;
const jy = (j, t) => -(Math.cos(j.a) * j.v * t - GRAV * 0.5 * t * t);
// lum: brillo del destello (en vivo se suma sobre el planeta: algo menos que en la tira)
function blast(g, L, C, Rd, t, lum = 1) {
  const D = L.dur;
  const k = Math.min(1, t / D);
  const inside = (x, y) => x * x + (y - Rd) * (y - Rd) < Rd * Rd * 0.94;
  // 1) SUELO
  if (t < 0.85) {
    g.save();
    g.beginPath();
    g.arc(0, Rd, Rd, 0, TAU);
    g.clip();
    g.globalCompositeOperation = 'lighter';
    const f = 1 - t / 0.85;
    const R = 0.5 + 0.3 * Math.min(1, t / 0.12);
    g.globalAlpha = 0.85 * f * f * lum;
    g.drawImage(glowDot(L.hot), -R, -R * 0.55, R * 2, R * 1.25);
    if (L.fire || L.fog) {
      const q = 1 - (1 - t / 0.85) ** 2;
      g.beginPath();
      g.ellipse(0, 0.04 + 0.16 * q, 0.1 + 0.85 * q, 0.04 + 0.42 * q, 0, 0, TAU);
      g.strokeStyle = L.hot;
      g.globalAlpha = 0.34 * f;
      g.lineWidth = 0.12 * (1 - q * 0.6);
      g.stroke();
      g.strokeStyle = L.core;
      g.globalAlpha = 0.85 * f;
      g.lineWidth = 0.02;
      g.stroke();
    }
    if (L.arc && t < 0.6) {
      // descarga: rayos que corren por el terreno
      const n = Math.floor(t * 22);
      g.strokeStyle = L.core;
      g.lineWidth = 0.018;
      g.globalAlpha = 0.95 * f;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = 0.25 + i * 0.66;
        g.moveTo(0, 0.02);
        for (let s = 1; s <= 5; s++) {
          const r = s * 0.13 * Math.min(1, t * 6);
          const w = a + Math.sin(n * 5.3 + s * 2.9 + i * 1.7) * 0.3;
          g.lineTo(Math.cos(w) * r, 0.02 + Math.sin(w) * r * 0.62);
        }
      }
      g.stroke();
    }
    g.restore();
  }
  g.lineCap = g.lineJoin = 'round';
  g.globalCompositeOperation = 'lighter';
  // 2) ATMÓSFERA: la onda corre por el borde del planeta
  if (t < 0.6 && (L.fire || L.fog)) {
    const q = 1 - (1 - t / 0.6) ** 2;
    const f = 1 - t / 0.6;
    const e = (0.12 + q * 1.05) / Rd;
    const b = Math.max(0, e - 0.34 / Rd);
    const up = -Math.PI / 2;
    for (const [w, col, a, lift] of [[0.075, L.hot, 0.3, 0.03], [0.03, '#e0f2fe', 0.3, 0.022], [0.012, '#ffffff', 0.6, 0.02]]) {
      const R = Rd + lift + q * 0.02;
      g.beginPath();
      g.arc(0, Rd, R, up + b, up + e);
      g.moveTo(Math.cos(up - e) * R, Rd + Math.sin(up - e) * R);
      g.arc(0, Rd, R, up - e, up - b);
      g.strokeStyle = col;
      g.globalAlpha = a * f;
      g.lineWidth = w;
      g.stroke();
    }
  }
  // 3) CÚPULA del núcleo: esfera de choque que se infla sobre el horizonte
  if (L.dome && t < 0.7) {
    const q = 1 - (1 - t / 0.7) ** 3;
    const f = 1 - t / 0.7;
    const R = 0.1 + 0.62 * q;
    g.beginPath();
    g.arc(0, 0.02, R, Math.PI, 0);
    for (const [w, col, a] of [[0.13, L.hot, 0.35], [0.03, L.core, 0.9]]) {
      g.strokeStyle = col;
      g.globalAlpha = a * f;
      g.lineWidth = w;
      g.stroke();
    }
  }
  // 4) HUMO y, encima, el FUEGO en la misma bocanada mientras está caliente
  const S = puff(mix(L.smoke, '#ffffff', 0.35), L.smoke, mix(L.smoke, '#000000', 0.6));
  const F = puff(L.core, L.hot, L.deep);
  for (const layer of [0, 1]) {
    g.globalCompositeOperation = layer ? 'lighter' : 'source-over';
    for (const p of C.puffs) {
      const u = (t - p.d) / (D - p.d);
      if (u <= 0 || u >= 1) continue;
      const out = 1 - Math.exp(-4.5 * u);
      const a = layer ? L.fire * Math.max(0, 1 - u * 2.6) : L.fog * Math.min(1, u * 5) * (1 - u) ** 1.3;
      if (a < 0.02) continue;
      const s = p.s * (0.55 + out * 1.25) * (layer ? 0.9 : 1.1);
      g.globalAlpha = Math.min(1, a);
      g.save();
      g.translate(p.x * (0.4 + out), -p.y * out - 0.03 - u * 0.07);
      g.rotate(p.q * 0.15 + p.w * u);
      g.drawImage(layer ? F : S, -s, -s, s * 2, s * 2);
      g.restore();
    }
  }
  // 5) CASCOTES: caen girando
  if (C.chips.length && t < 1) {
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = Math.min(1, (1 - t) * 3);
    g.fillStyle = L.chip;
    g.beginPath();
    for (const c of C.chips) {
      const x = jx(c, t);
      const y = jy(c, t);
      if (inside(x, y)) continue;
      const q = c.q + c.w * t;
      for (let i = 0; i < 4; i++) {
        const w = q + i * 1.57 + (i & 1) * 0.4;
        const r = c.s * (i & 1 ? 0.8 : 1.25);
        if (i) g.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
        else g.moveTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
      }
      g.closePath();
    }
    g.fill();
  }
  // 6) CHORROS: estelas en parábola, gruesas en el color del fuego y con el corazón claro
  g.globalCompositeOperation = 'lighter';
  if (t < 0.95) {
    for (const [col, w, a, tail] of [[L.hot, 0.036, 0.6, 0.13], [L.core, 0.014, 1, 0.07]]) {
      g.beginPath();
      for (const j of C.jets) {
        const tt = t * (L === LOOK.burn ? 1.4 : 1);
        if (tt > j.l) continue;
        const x = jx(j, tt);
        const y = jy(j, tt);
        if (inside(x, y)) continue;
        const b = Math.max(0, tt - tail * (j.w ? 1.5 : 1));
        const m = (tt + b) / 2;
        g.moveTo(jx(j, b), jy(j, b));
        g.quadraticCurveTo(jx(j, m), jy(j, m), x, y);
      }
      g.strokeStyle = col;
      g.lineWidth = w * (1 - t * 0.55);
      g.globalAlpha = a * (1 - t / 0.95) ** 0.7;
      g.stroke();
    }
  }
  // 7) DESTELLO: corazón blanco, columna de luz y filo a lo largo del horizonte
  if (t < 0.22) {
    const f = 1 - t / 0.22;
    const K = L.fire || L.fog ? 1 : 0.55;
    const R = (0.3 + 0.22 * (1 - f)) * K;
    g.globalAlpha = f * lum;
    g.drawImage(glowDot(L.core), -R, -R, R * 2, R * 2);
    g.globalAlpha = f * 0.8 * lum;
    g.drawImage(glowDot(L.hot), -R * 1.7, -R * 1.7, R * 3.4, R * 3.4);
    g.globalAlpha = f;
    g.drawImage(glowDot(L.core), -0.05 * K, -0.95 * K, 0.1 * K, 1.15 * K);
    g.drawImage(glowDot(L.core), -0.7 * K, -0.035, 1.4 * K, 0.07);
  }
  // 8) BRASAS que suben meciéndose
  if (C.dots.length && t > 0.2) {
    g.fillStyle = L.hot;
    g.globalAlpha = (1 - k) ** 0.8;
    g.beginPath();
    for (const p of C.dots) {
      const u = (t - 0.2 - p.d) / (D - 0.2 - p.d);
      if (u <= 0) continue;
      const x = p.x * (0.4 + 0.6 * u) + Math.sin(p.w + t * 5) * 0.025;
      const y = -p.y * L.up * u - 0.04;
      const s = p.s * (1 - u * 0.6);
      g.moveTo(x + s, y);
      g.arc(x, y, s, 0, TAU);
    }
    g.fill();
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// ─── HUELLA: cráter visto de canto, con grietas que se enfrían ───────────────────────
// [frío, caliente], recortado al disco. Una vez por materia y tamaño
const BX = 0.44; // medio ancho de la imagen
const BY = 0.42; // alto
const scars = new Map();
function scarOf(L, sk, px) {
  const key = `${L.scar}${L.smoke}:${sk}:${px}`;
  let S = scars.get(key);
  if (S) return S;
  const Rd = 1 / sk;
  const r = rnd(77);
  const rim = Array.from({ length: 38 }, (_, i) => [((i + r() * 0.6) / 38) * TAU, 0.15 + r() ** 2.2 * 0.17]);
  // red de grietas: nacen en el borde del pozo, cortas y desiguales, y algunas se bifurcan
  const crack = [];
  for (let i = 0; i < 9; i++) {
    let a = ((i + r() * 1.3) / 9) * TAU;
    let R = 0.07 + r() * 0.03;
    const n = 2 + ((r() * 3) | 0);
    const line = [[Math.cos(a) * R, Math.sin(a) * R]];
    for (let s = 0; s < n; s++) {
      a += (r() - 0.5) * 0.7;
      R += 0.018 + r() * 0.034;
      line.push([Math.cos(a) * R, Math.sin(a) * R]);
    }
    crack.push(line);
    if (r() < 0.45) crack.push([line[1], [Math.cos(a + 0.5) * (R * 0.95), Math.sin(a + 0.5) * (R * 0.95)]]);
  }
  S = [0, 1].map((hot) => {
    const cv = Object.assign(document.createElement('canvas'), { width: Math.ceil(BX * 2 * px), height: Math.ceil(BY * px) });
    const g = cv.getContext('2d');
    g.scale(px, px);
    g.translate(BX, 0.02);
    g.beginPath();
    g.arc(0, Rd, Rd * 0.995, 0, TAU);
    g.clip();
    g.translate(0, 0.13);
    g.scale(1, 0.56);
    g.lineJoin = g.lineCap = 'round';
    if (!hot) {
      const c = L.frost ? '#e0f2fe' : '#0c0706';
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 0.36);
      gr.addColorStop(0, rgba(c, 0.92));
      gr.addColorStop(0.5, rgba(c, 0.66));
      gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr;
      g.beginPath();
      for (const [a, R] of rim) g.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      g.closePath();
      g.fill();
      // cuenco hundido y borde levantado, quebrado: luz en el lado lejano, sombra en el cercano
      g.beginPath();
      rim.forEach(([a, R], i) => { const u = 0.085 + (R - 0.15) * 0.3; if (i) g.lineTo(Math.cos(a) * u, Math.sin(a) * u); else g.moveTo(Math.cos(a) * u, Math.sin(a) * u); });
      g.closePath();
      g.fillStyle = L.frost ? 'rgba(56,120,170,.5)' : 'rgba(0,0,0,.6)';
      g.fill();
      const lr = g.createLinearGradient(0, -0.12, 0, 0.12);
      lr.addColorStop(0, rgba(L.frost ? '#ffffff' : '#d6c4b0', 0.6));
      lr.addColorStop(0.55, rgba(L.frost ? '#ffffff' : '#d6c4b0', 0.08));
      lr.addColorStop(1, 'rgba(0,0,0,.45)');
      g.strokeStyle = lr;
      g.lineWidth = 0.02;
      g.stroke();
    } else {
      g.globalCompositeOperation = 'lighter';
      g.drawImage(glowDot(L.scar), -0.34, -0.34, 0.68, 0.68);
      // pozo fundido de borde irregular
      for (const [col, m, a] of [[L.deep, 0.52, 0.9], [L.scar, 0.4, 0.9], [mix(L.scar, L.core, 0.18), 0.24, 0.9]]) {
        g.fillStyle = rgba(col, a);
        g.beginPath();
        rim.forEach(([q, R], i) => { const u = (0.13 + (R - 0.13) * 0.35) * m * 1.7; if (i) g.lineTo(Math.cos(q) * u, Math.sin(q) * u); else g.moveTo(Math.cos(q) * u, Math.sin(q) * u); });
        g.closePath();
        g.fill();
      }
      for (const [col, w, a] of [[L.deep, 0.024, 0.75], [L.scar, 0.01, 0.8]]) {
        g.strokeStyle = rgba(col, a);
        g.lineWidth = w;
        g.beginPath();
        for (const c of crack) c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      }
    }
    return cv;
  });
  if (scars.size >= 12) scars.delete(scars.keys().next().value);
  scars.set(key, S);
  return S;
}

// ─── TIRA HORNEADA (celular) ──────────────────────────────────────────────────────────
// Los primeros instantes llevan más dibujos (es cuando todo va rápido): t = dur·(f/N)^P.
// Cada dibujo se hornea la primera vez que toca, así que ni el primer impacto da un tirón.
const N = 32;
const COLS = 8;
const P = 1.7;
const W = 0.95; // medio ancho de la caja
const H0 = 1.3; // alto hacia fuera
const H1 = 0.5; // hacia el suelo
const SHEETS = 6; // recetas a la vez en memoria
const sheets = new Map();
function sheetOf(L, sk, px) {
  const key = `${L.hot}${L.smoke}${L.dur}:${sk}:${px}`;
  let S = sheets.get(key);
  if (S) {
    sheets.delete(key);
    sheets.set(key, S); // la última usada, al final
    return S;
  }
  const w = Math.ceil(W * 2 * px);
  const h = Math.ceil((H0 + H1) * px);
  const cv = sheets.size >= SHEETS ? sheets.get(sheets.keys().next().value).cv : document.createElement('canvas');
  if (sheets.size >= SHEETS) sheets.delete(sheets.keys().next().value);
  cv.width = w * COLS; // (dar tamaño también lo limpia)
  cv.height = h * (N / COLS);
  S = { cv, w, h, px, done: new Uint8Array(N) };
  sheets.set(key, S);
  return S;
}
function cell(ctx, S, L, sk, f, a) {
  const x = (f % COLS) * S.w;
  const y = ((f / COLS) | 0) * S.h;
  if (!S.done[f]) {
    S.done[f] = 1;
    const g = S.cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.rect(x, y, S.w, S.h);
    g.clip();
    g.setTransform(S.px, 0, 0, S.px, x + S.w / 2, y + H0 * S.px);
    blast(g, L, castOf(L, 0), 1 / sk, L.dur * ((f + 0.5) / N) ** P);
    g.restore();
  }
  ctx.globalAlpha = a;
  ctx.drawImage(S.cv, x, y, S.w, S.h, -W, -H0, W * 2, H0 + H1);
}

// ─── Vida ────────────────────────────────────────────────────────────────────────────
export function initPlanetHits(game) {
  G = game;
  on('impact', (e) => add(e, LOOK[e.id] ?? LOOK[e.kind] ?? ROCK, e.kind));
  on('burn', (e) => add(e, LOOK.burn, 'burn'));
  on('tangleFall', (e) => add({ ...e, r: 0.06, cls: 'large' }, LAVA, 'tangle'));
  // el escudo del planeta paró el golpe: sin huella en el suelo
  on('planetShield', () => HITS.at(-1)?.t === 0 && SCARS.pop());
}

export function clearPlanetHits() {
  HITS.length = SCARS.length = 0;
}

// Tres tamaños (así las tiras se comparten): pequeño · mediano · grande
function sizeOf(e, kind) {
  if (kind === 'burn') return 0.55;
  if (kind === 'tangle') return 1.45;
  const k = ((e.r ?? 0.015) / 0.02 / Math.max(1, (G.ES ?? 1) * 0.85)) * (e.cls === 'large' ? 1.15 : 1);
  return k < 0.8 ? 0.8 : k < 1.35 ? 1 : 1.3;
}

function add(e, L, kind) {
  if (!G) return;
  const r0 = Math.hypot(e.x, e.y) || 1;
  const nx = e.x / r0;
  const ny = e.y / r0;
  const sk = sizeOf(e, kind);
  const side = Math.random() < 0.5 ? -1 : 1;
  if (HITS.length >= MAX) HITS.shift();
  const h = { nx, ny, sk, L, t: 0, side, v: (Math.random() * 4) | 0 };
  HITS.push(h);
  if (L.scar) {
    if (SCARS.length >= (G.touch ? 5 : 8)) SCARS.shift();
    SCARS.push({ nx, ny, sk, L, t: 0, side });
    // chispas sueltas que salen con el golpe (lo demás ya va en la columna)
    burst(nx * G.planetR, ny * G.planetR, L.hot, Math.round(4 + sk * 5), 0.24 + sk * 0.1, 0.007 * sk, 0.5, nx * 0.14, ny * 0.14);
  }
}

const SCAR_S = 7; // s que dura la huella
export function tickPlanetHits(dt) {
  for (let i = HITS.length - 1; i >= 0; i--) if ((HITS[i].t += dt) >= HITS[i].L.dur) HITS.splice(i, 1);
  for (let i = SCARS.length - 1; i >= 0; i--) if ((SCARS[i].t += dt) >= SCAR_S) SCARS.splice(i, 1);
}

// Coloca el lienzo en el punto de contacto con la normal hacia arriba (matriz directa)
function stand(ctx, M, h) {
  const k = G.planetR * h.sk;
  const m = h.side;
  // eje x local = tangente · eje −y local = normal
  const ax = -h.ny * k * m;
  const ay = h.nx * k * m;
  const bx = -h.nx * k;
  const by = -h.ny * k;
  const x = h.nx * G.planetR;
  const y = h.ny * G.planetR;
  ctx.setTransform(
    M.a * ax + M.c * ay, M.b * ax + M.d * ay,
    M.a * bx + M.c * by, M.b * bx + M.d * by,
    M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f,
  );
}

// Coordenadas del mundo (planeta en 0,0). Después de dibujar el planeta.
export function drawPlanetHits(ctx) {
  if ((!HITS.length && !SCARS.length) || !G) return;
  const M = ctx.getTransform();
  const PX = G.planetR * Math.hypot(M.a, M.b); // px reales del radio del planeta
  const strips = G.touch || G.quality === 'low';
  for (const s of SCARS) {
    const [cold, hot] = scarOf(s.L, s.sk, Math.min(160, Math.ceil((PX * s.sk) / 20) * 20));
    const t = s.t;
    stand(ctx, M, s);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.9 * Math.min(1, t * 6, (SCAR_S - t) / 2.5);
    ctx.drawImage(cold, -BX, -0.02, BX * 2, BY);
    if (t < 3.6) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - t / 3.6) ** 1.5 * (0.88 + 0.12 * Math.sin(t * 9));
      ctx.drawImage(hot, -BX, -0.02, BX * 2, BY);
    }
  }
  for (const h of HITS) {
    stand(ctx, M, h);
    if (!strips) {
      blast(ctx, h.L, castOf(h.L, h.v), 1 / h.sk, h.t, 0.7);
      continue;
    }
    const S = sheetOf(h.L, h.sk, Math.min(108, Math.ceil((PX * h.sk * 0.62) / 12) * 12));
    const q = Math.min(N - 1.001, Math.max(0, (h.t / h.L.dur) ** (1 / P) * N - 0.5));
    const f = q | 0;
    ctx.globalCompositeOperation = 'source-over';
    // el final va lento: ahí se funde un dibujo con el siguiente para que no vaya a saltos
    if (f < N * 0.55) cell(ctx, S, h.L, h.sk, Math.round(q), 1);
    else {
      cell(ctx, S, h.L, h.sk, f, 1 - (q - f));
      cell(ctx, S, h.L, h.sk, f + 1, q - f);
    }
  }
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
