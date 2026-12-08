// Planetas procedurales con rotación esférica real.
//
// Cómo funciona (y por qué es rápido):
//  1. Cada tipo de planeta genera UNA vez una textura equirectangular (mapa del mundo) con ruido.
//  2. Para el tamaño en pantalla se calcula una tabla (LUT) que dice, para cada píxel del disco,
//     qué texel del mapa le corresponde en una esfera. Girar = desplazar la columna del mapa.
//  3. El disco solo se re-pinta cuando la rotación avanza un texel (≈8 veces por segundo),
//     no en cada frame. Luz, sombra, atmósfera y anillos son capas pre-renderizadas.
//
// Este módulo solo sabe construir y dibujar planetas; dónde aparece cada uno lo decide scenes.js.
//
// Capas por planeta: superficie · nubes (giran a otra velocidad) · sombra/terminador ·
// luces nocturnas o emisivas (ciudades, lava, ácido) · brillo de borde + especular + halo · anillo.
import { BALANCE as B } from '../../config/balance.js';
import { createNoise, ramp, smooth } from './noise.js';

const TAU = Math.PI * 2;

// Luz única para toda la escena: arriba-izquierda y hacia el espectador.
const L = norm3(-0.55, -0.5, 0.67);
const HV = norm3(L[0], L[1], L[2] + 1); // vector medio para el especular
const GLOW_PAD = 1.34; // tamaño del halo respecto al radio

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const at = (lut, t) => lut[Math.max(0, Math.min(255, (t * 255) | 0))];

// Mezcla dos colores empaquetados.
function mix32(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const m = (s) => (((a >>> s) & 255) + ((((b >>> s) & 255) - ((a >>> s) & 255)) * k)) & 255;
  return ((m(24) << 24) | (m(16) << 16) | (m(8) << 8) | m(0)) >>> 0;
}

// =====================================================================================
//  Paletas (rampas de color)
// =====================================================================================
const PAL = {
  sea: ramp([[0, '#031326'], [0.55, '#063a63'], [0.85, '#0b7490'], [1, '#2cc5cf']]),
  land: ramp([[0, '#1d5a45'], [0.3, '#3a7a49'], [0.55, '#7f8a4f'], [0.78, '#a3846a'], [1, '#f1ece0']]),
  desert: ramp([[0, '#7a5a36'], [0.55, '#c39d66'], [1, '#ecd7a6']]),
  gas: ramp([[0, '#140828'], [0.22, '#2e1257'], [0.42, '#5b21b6'], [0.6, '#8b5cf6'], [0.76, '#c4a1f5'], [0.9, '#f0c6e8'], [1, '#fbe3c4']]),
  ringGas: ramp([[0, '#4c1d95'], [0.35, '#c4b5fd'], [0.6, '#fbcfe8'], [0.85, '#fde68a'], [1, '#a78bfa']]),
  crust: ramp([[0, '#090403'], [0.5, '#24100b'], [1, '#452017']]),
  magma: ramp([[0, '#7c2d12'], [0.45, '#ea580c'], [0.78, '#fb923c'], [1, '#fff3c4']]),
  ice: ramp([[0, '#3f78a6'], [0.4, '#86c0de'], [0.75, '#d4edf8'], [1, '#ffffff']]),
  swamp: ramp([[0, '#04100a'], [0.5, '#0f2b18'], [1, '#294a1e']]),
  acid: ramp([[0, '#3f6212'], [0.6, '#84cc16'], [1, '#ecfccb']]),
  rock: ramp([[0, '#232327'], [0.4, '#4d4d55'], [0.75, '#9b9ba5'], [1, '#e4e4e7']]),
};

// =====================================================================================
//  Tipos de planeta (datos). gen() devuelve las capas en baja resolución;
//  decorate() añade detalles nítidos sobre la textura final (cráteres, tormentas).
// =====================================================================================
const TYPES = {
  terra: {
    atm: '#67e8f9', shadow: 0.93, spec: 0.55, spin: 0.0055, cloudSpin: 0.0085, tilt: 0.38,
    lights: { color: '#ffd27a', pulse: 0 },
    gen(N, w, h) {
      const elev = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 3.4, 6));
      const moist = field(w, h, (u, v) => N.cyl(N.fbm, u + 0.37, v, 2.2, 3));
      const sea = 0.5;
      const surface = paint(w, h, (i, u, v) => {
        const e = elev[i];
        const lat = Math.abs(v - 0.5) * 2;
        if (lat > 0.84 + (moist[i] - 0.5) * 0.14) return mix32(pack(220, 238, 248), pack(255, 255, 255), e);
        if (e < sea) return at(PAL.sea, e / sea);
        const t = Math.min(1, ((e - sea) / (1 - sea)) * 1.9);
        const dry = smooth(0.48, 0.36, moist[i]) * smooth(0.75, 0.3, lat);
        return mix32(at(PAL.land, t), at(PAL.desert, t), dry);
      });
      const clouds = paint(w, h, (i, u, v) => {
        const c = N.cyl(N.fbm, u, v, 5, 5) * 0.82 + (0.5 + 0.5 * Math.sin(v * TAU * 3)) * 0.18;
        return pack(244, 250, 255, (smooth(0.47, 0.7, c) * 235) | 0);
      });
      const lights = paint(w, h, (i, u, v) => {
        const e = elev[i];
        const lat = Math.abs(v - 0.5) * 2;
        if (e < sea + 0.01 || lat > 0.72) return 0;
        const k = smooth(0.58, 0.76, N.cyl(N.fbm, u, v, 22, 3)) * smooth(sea, sea + 0.08, e);
        return pack(255, 205, 120, (k * 255) | 0);
      });
      return { surface, clouds, lights };
    },
  },

  gas: {
    atm: '#d8b4fe', shadow: 0.95, spec: 0.08, spin: 0.011, tilt: 0.2,
    ring: { inner: 1.38, outer: 2.3, tilt: 0.3, angle: -0.38 },
    gen(N, w, h) {
      const surface = paint(w, h, (i, u, v) => {
        const turb = N.cyl(N.fbm, u, v, 3, 4);
        const fine = N.cyl(N.fbm, u, v, 9, 3);
        const t1 = 0.5 + 0.5 * Math.sin(v * 34 + turb * 8 + fine * 2.5);
        const t2 = 0.5 + 0.5 * Math.sin(v * 9 + turb * 3);
        const k = (t1 * 0.35 + t2 * 0.45 + fine * 0.2) * (0.5 + 0.5 * Math.sin(v * Math.PI));
        return at(PAL.gas, k);
      });
      return { surface };
    },
    // Gran tormenta ovalada con remolino
    decorate(g, W, H) {
      wrapDraw(W, W * 0.32, (x) => {
        const y = H * 0.64;
        const rx = W * 0.05;
        const ry = H * 0.055;
        g.save();
        g.translate(x, y);
        g.scale(1, ry / rx);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        gr.addColorStop(0, 'rgba(255,247,237,.95)');
        gr.addColorStop(0.35, 'rgba(251,191,36,.85)');
        gr.addColorStop(0.7, 'rgba(194,65,12,.6)');
        gr.addColorStop(1, 'rgba(124,45,18,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, rx, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(255,237,213,.45)';
        g.lineWidth = rx * 0.06;
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.arc(0, 0, rx * (0.35 + k * 0.2), k, k + Math.PI * 1.2);
          g.stroke();
        }
        g.restore();
      });
    },
  },

  lava: {
    atm: '#fb923c', shadow: 0.86, spec: 0.05, spin: 0.0045, tilt: 0.15,
    lights: { color: '#fb923c', pulse: 1 },
    gen(N, w, h) {
      const cracks = field(w, h, (u, v) => N.cyl(N.ridged, u, v, 5, 5));
      const base = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 4, 4));
      const surface = paint(w, h, (i) => {
        const g = smooth(0.62, 0.9, cracks[i]);
        return mix32(at(PAL.crust, base[i]), at(PAL.magma, g), g * 0.9);
      });
      const lights = paint(w, h, (i) => {
        const g = smooth(0.6, 0.92, cracks[i]);
        const c = at(PAL.magma, g);
        return ((((g * 255) | 0) << 24) | (c & 0xffffff)) >>> 0;
      });
      return { surface, lights };
    },
  },

  ice: {
    atm: '#bae6fd', shadow: 0.92, spec: 0.75, spin: 0.006, tilt: 0.5,
    gen(N, w, h) {
      const surface = paint(w, h, (i, u, v) => {
        const lat = Math.abs(v - 0.5) * 2;
        const b = N.cyl(N.fbm, u, v, 3, 5);
        const cre = N.cyl(N.ridged, u, v, 7, 4);
        const c = at(PAL.ice, b * 0.8 + lat * 0.35);
        return mix32(c, pack(30, 79, 122), smooth(0.8, 0.96, cre) * 0.7);
      });
      return { surface };
    },
  },

  toxic: {
    atm: '#a3e635', shadow: 0.9, spec: 0.2, spin: 0.0055, tilt: 0.25,
    lights: { color: '#bef264', pulse: 0.6 },
    gen(N, w, h) {
      const base = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 3, 5));
      const vein = field(w, h, (u, v) => N.cyl(N.ridged, u, v, 6, 4));
      const surface = paint(w, h, (i) => {
        const b = base[i];
        const acid = 1 - smooth(0.3, 0.44, b);
        const c = mix32(at(PAL.swamp, b), at(PAL.acid, 1 - b), acid * 0.9);
        return mix32(c, pack(190, 242, 100), smooth(0.82, 0.96, vein[i]) * 0.8);
      });
      const lights = paint(w, h, (i) => {
        const acid = 1 - smooth(0.3, 0.44, base[i]);
        const k = Math.min(1, acid * 0.45 + smooth(0.82, 0.96, vein[i]) * 0.9);
        return pack(190, 242, 100, (k * 255) | 0);
      });
      return { surface, lights };
    },
  },

  moon: {
    atm: null, shadow: 0.96, spec: 0.04, spin: 0.0035, tilt: 0.1,
    gen(N, w, h) {
      const surface = paint(w, h, (i, u, v) => {
        const b = N.cyl(N.fbm, u, v, 4, 6);
        const maria = smooth(0.46, 0.36, N.cyl(N.fbm, u + 0.2, v, 1.6, 3));
        return at(PAL.rock, b * (1 - maria * 0.45));
      });
      return { surface };
    },
    // Cráteres con borde iluminado arriba-izquierda (coherente con la luz de la escena)
    decorate(g, W, H, rnd) {
      for (let n = 0; n < 70; n++) {
        const y = H * (0.15 + rnd() * 0.7);
        const lat = (y / H - 0.5) * Math.PI;
        const r = H * (0.008 + rnd() ** 3 * 0.06);
        const rx = r / Math.max(0.3, Math.cos(lat));
        wrapDraw(W, rnd() * W, (x) => {
          g.save();
          g.translate(x, y);
          g.scale(rx / r, 1);
          const gr = g.createRadialGradient(r * 0.15, r * 0.15, 0, 0, 0, r);
          gr.addColorStop(0, 'rgba(0,0,0,.42)');
          gr.addColorStop(0.8, 'rgba(0,0,0,.18)');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(0, 0, r, 0, TAU);
          g.fill();
          g.lineWidth = Math.max(1, r * 0.14);
          g.strokeStyle = 'rgba(255,255,255,.28)';
          g.beginPath();
          g.arc(0, 0, r * 0.92, Math.PI * 0.9, Math.PI * 1.65);
          g.stroke();
          g.strokeStyle = 'rgba(0,0,0,.35)';
          g.beginPath();
          g.arc(0, 0, r * 0.92, Math.PI * 1.9, Math.PI * 2.65);
          g.stroke();
          g.restore();
        });
      }
    },
  },
};

// =====================================================================================
//  Catálogo de planetas. Las ESCENAS (menú y partida) deciden dónde y a qué tamaño
//  se dibujan; este módulo solo genera, guarda y pinta cuerpos celestes.
// =====================================================================================
const DEFS = {
  home: { type: 'terra', seed: 7 },
  nyx: { type: 'gas', seed: 11 },
  selene: { type: 'moon', seed: 5 },
  ignis: { type: 'lava', seed: 23 },
  glacia: { type: 'ice', seed: 41 },
  vex: { type: 'toxic', seed: 77 },
};

const textures = new Map(); // tipo+semilla+calidad → capas (se conservan al redimensionar)
const bodies = new Map(); // id → planeta listo para dibujar
const wanted = new Map(); // id → diámetro en px pedido por las escenas
const queue = [];

// =====================================================================================
//  Generación de texturas
// =====================================================================================
function field(w, h, fn) {
  const out = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++, i++) out[i] = fn((x + 0.5) / w, v);
  }
  return out;
}

function paint(w, h, fn) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const d = new Uint32Array(img.data.buffer);
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++, i++) d[i] = fn(i, (x + 0.5) / w, v);
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Dibuja algo cerca del borde también al otro lado: la textura queda sin costura.
function wrapDraw(W, x, fn) {
  fn(x);
  if (x < W * 0.25) fn(x + W);
  if (x > W * 0.75) fn(x - W);
}

function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildTexture(type, seed, quality) {
  const key = `${type}:${seed}:${quality}`;
  if (textures.has(key)) return textures.get(key);
  const cfg = TYPES[type];
  const low = quality === 'low';
  const gw = low ? 192 : 288; // resolución de generación (ruido)
  const TW = low ? 512 : 768; // resolución final de la textura
  const TH = TW / 2;
  const layers = cfg.gen(createNoise(seed), gw, gw / 2);
  const out = { w: TW, h: TH };
  for (const [name, src] of Object.entries(layers)) {
    const c = canvas(TW, TH);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, TW, TH);
    if (name === 'surface') cfg.decorate?.(g, TW, TH, rng(seed * 31));
    out[name] = new Uint32Array(g.getImageData(0, 0, TW, TH).data.buffer);
  }
  textures.set(key, out);
  return out;
}

// =====================================================================================
//  Esfera: LUT de proyección + capas de luz pre-renderizadas para un tamaño S (px)
// =====================================================================================
function buildSphere(body, S) {
  const { cfg, tex } = body;
  const R = S / 2;
  const n0 = S * S;
  const idx = new Int32Array(n0);
  const row = new Int32Array(n0);
  const col = new Int32Array(n0);
  const ct = Math.cos(cfg.tilt);
  const st = Math.sin(cfg.tilt);

  const shadowC = canvas(S);
  const nightC = canvas(S);
  const shImg = shadowC.getContext('2d').createImageData(S, S);
  const ntImg = nightC.getContext('2d').createImageData(S, S);
  const sh = new Uint32Array(shImg.data.buffer);
  const nt = new Uint32Array(ntImg.data.buffer);

  let n = 0;
  for (let y = 0; y < S; y++) {
    const ny = (y + 0.5 - R) / R;
    for (let x = 0; x < S; x++) {
      const nx = (x + 0.5 - R) / R;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      // Inclinación del eje: rotamos la normal antes de pasar a longitud/latitud
      const tx = nx * ct - ny * st;
      const ty = nx * st + ny * ct;
      const lon = Math.atan2(tx, nz);
      const lat = Math.asin(Math.max(-1, Math.min(1, ty)));
      const p = y * S + x;
      idx[n] = p;
      col[n] = Math.min(tex.w - 1, ((lon / TAU + 0.5) * tex.w) | 0);
      row[n] = Math.min(tex.h - 1, ((lat / Math.PI + 0.5) * tex.h) | 0) * tex.w;
      n++;

      const lam = nx * L[0] + ny * L[1] + nz * L[2];
      const edge = smooth(0.985, 1, Math.sqrt(d2)); // suaviza el borde del disco
      const dark = Math.min(0.97, (1 - smooth(-0.18, 0.55, lam)) * cfg.shadow + (1 - nz) ** 2 * 0.16);
      sh[p] = pack(2, 4, 12, (Math.max(dark, edge * 0.6) * 255) | 0);
      nt[p] = pack(255, 255, 255, ((1 - smooth(-0.25, 0.12, lam)) * 255) | 0);
    }
  }
  shadowC.getContext('2d').putImageData(shImg, 0, 0);
  nightC.getContext('2d').putImageData(ntImg, 0, 0);

  body.S = S;
  body.lut = { idx: idx.subarray(0, n), row: row.subarray(0, n), col: col.subarray(0, n), n };
  body.shadowC = shadowC;
  body.nightC = nightC;
  body.glowC = buildGlow(cfg, S);
  body.ringC = cfg.ring ? buildRing(cfg, S, body.seed) : null;
  for (const layer of ['surface', 'clouds', 'lights']) {
    if (!tex[layer]) continue;
    // Doble búfer: A = posición actual, B = un texel más adelante. Se funden según la
    // fracción de rotación, así el giro es continuo y no avanza "a saltos" de texel.
    const frame = () => {
      const c = canvas(S);
      const g = c.getContext('2d');
      const img = g.createImageData(S, S);
      return { c, g, img, out: new Uint32Array(img.data.buffer), off: -1 };
    };
    body[layer] = { a: frame(), b: frame(), frac: 0, mask: layer === 'lights' };
  }
}

// Brillo de borde (dispersión atmosférica), especular y halo exterior. Se dibuja con 'lighter'.
function buildGlow(cfg, S) {
  const G = Math.round(S * GLOW_PAD);
  const c = canvas(G);
  const g = c.getContext('2d');
  const img = g.createImageData(G, G);
  const d = new Uint32Array(img.data.buffer);
  const R = S / 2;
  const C = G / 2;
  const atm = cfg.atm ? rgbOf(cfg.atm) : null;
  const halo = GLOW_PAD - 1;
  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      const nx = (x + 0.5 - C) / R;
      const ny = (y + 0.5 - C) / R;
      const dist = Math.hypot(nx, ny);
      let r = 0;
      let gg = 0;
      let b = 0;
      let a = 0;
      if (dist <= 1) {
        const nz = Math.sqrt(1 - dist * dist);
        const lam = nx * L[0] + ny * L[1] + nz * L[2];
        const spec = Math.max(0, nx * HV[0] + ny * HV[1] + nz * HV[2]) ** 48 * cfg.spec;
        const rim = atm ? (1 - nz) ** 3 * smooth(-0.35, 0.6, lam) * 0.95 : 0;
        a = Math.min(1, rim + spec);
        if (a > 0.003) {
          r = atm ? (atm[0] * rim + 255 * spec) / a : 255;
          gg = atm ? (atm[1] * rim + 255 * spec) / a : 255;
          b = atm ? (atm[2] * rim + 250 * spec) / a : 250;
        }
      } else if (atm && dist < GLOW_PAD) {
        const lam = (nx / dist) * L[0] + (ny / dist) * L[1];
        a = (1 - (dist - 1) / halo) ** 2.4 * 0.55 * smooth(-0.7, 0.5, lam);
        [r, gg, b] = atm;
      }
      if (a > 0.003) d[y * G + x] = pack(Math.min(255, r) | 0, Math.min(255, gg) | 0, Math.min(255, b) | 0, (a * 255) | 0);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Anillo plano con bandas, huecos (división tipo Cassini) y sombra del planeta.
function buildRing(cfg, S, seed) {
  const { inner, outer, tilt, angle } = cfg.ring;
  const RS = Math.min(900, Math.round(S * outer));
  const c = canvas(RS);
  const g = c.getContext('2d');
  const img = g.createImageData(RS, RS);
  const d = new Uint32Array(img.data.buffer);
  const N = createNoise(seed + 99);
  const C = RS / 2;
  const unit = C / outer; // px por radio de planeta
  // Dirección de la sombra (opuesta a la luz) llevada al plano del anillo
  const ca = Math.cos(-angle);
  const sa = Math.sin(-angle);
  let sx = -(L[0] * ca - L[1] * sa);
  let sy = -(L[0] * sa + L[1] * ca) / tilt;
  const sl = Math.hypot(sx, sy);
  sx /= sl;
  sy /= sl;
  for (let y = 0; y < RS; y++) {
    for (let x = 0; x < RS; x++) {
      const px = (x + 0.5 - C) / unit;
      const py = (y + 0.5 - C) / unit;
      const rho = Math.hypot(px, py);
      if (rho < inner || rho > outer) continue;
      const t = (rho - inner) / (outer - inner);
      const band = N.noise3(t * 46, 0.5, 0.5) * 0.6 + N.noise3(t * 11, 3.5, 0.5) * 0.4;
      const gap = 1 - smooth(0.035, 0, Math.abs(t - 0.62)) * 0.9;
      let a = smooth(0.22, 0.62, band) * smooth(0, 0.06, t) * smooth(1, 0.9, t) * gap * 0.92;
      const along = px * sx + py * sy;
      if (along > 0 && Math.abs(px * sy - py * sx) < 1) a *= 0.22;
      if (a < 0.01) continue;
      const col = PAL.ringGas[(t * 255) | 0];
      d[y * RS + x] = ((((a * 255) | 0) << 24) | (col & 0xffffff)) >>> 0;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// =====================================================================================
//  Rotación suave: cada capa guarda dos fotogramas (texel n y n+1) y se interpolan.
//  Solo se re-pinta un fotograma cuando la rotación cruza un texel entero.
// =====================================================================================
function paintFrame(body, layer, f, offset) {
  const src = body.tex[layer];
  const W = body.tex.w;
  const { idx, row, col, n } = body.lut;
  const out = f.out;
  for (let i = 0; i < n; i++) {
    let u = col[i] + offset;
    if (u >= W) u -= W;
    out[idx[i]] = src[row[i] + u];
  }
  f.g.putImageData(f.img, 0, 0);
  if (body[layer].mask) {
    // Luces: solo en el lado nocturno (o más intensas ahí si son emisivas)
    f.g.globalCompositeOperation = 'destination-in';
    f.g.drawImage(body.nightC, 0, 0);
    f.g.globalCompositeOperation = 'source-over';
  }
  f.off = offset;
}

function advance(body, layer, pos) {
  const L2 = body[layer];
  const W = body.tex.w;
  const base = Math.floor(pos) % W;
  const next = (base + 1) % W;
  L2.frac = pos - Math.floor(pos);
  if (L2.a.off === base && L2.b.off === next) return;
  if (L2.b.off === base) {
    // Avanzó un texel: B pasa a ser A y solo se pinta el nuevo B
    const t = L2.a;
    L2.a = L2.b;
    L2.b = t;
  } else if (L2.a.off !== base) {
    paintFrame(body, layer, L2.a, base);
  }
  paintFrame(body, layer, L2.b, next);
}

function refresh(body, rt, frozen) {
  const W = body.tex.w;
  const t = frozen ? 0 : rt;
  advance(body, 'surface', (t * body.cfg.spin * W) % W);
  if (body.clouds) advance(body, 'clouds', (t * body.cfg.cloudSpin * W + W * 0.3) % W);
  if (body.lights) advance(body, 'lights', (t * body.cfg.spin * W) % W);
}

// Dibuja una capa interpolando sus dos fotogramas.
function drawLayer(ctx, L2, x, y, d, alpha, additive) {
  const f = L2.frac;
  if (additive) {
    ctx.globalAlpha = alpha * (1 - f);
    ctx.drawImage(L2.a.c, x, y, d, d);
    ctx.globalAlpha = alpha * f;
    ctx.drawImage(L2.b.c, x, y, d, d);
  } else {
    ctx.globalAlpha = alpha;
    ctx.drawImage(L2.a.c, x, y, d, d);
    if (f > 0.02) {
      ctx.globalAlpha = alpha * f;
      ctx.drawImage(L2.b.c, x, y, d, d);
    }
  }
  ctx.globalAlpha = alpha;
}

// =====================================================================================
//  Dibujo de un planeta en (x, y) con radio r (en las unidades de la transformación actual)
// =====================================================================================
function drawRing(ctx, body, x, y, r, front) {
  const { outer, tilt, angle } = body.cfg.ring;
  const R = r * outer;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, tilt);
  ctx.beginPath();
  if (front) ctx.rect(-R, 0, R * 2, R);
  else ctx.rect(-R, -R, R * 2, R);
  ctx.clip();
  ctx.drawImage(body.ringC, -R, -R, R * 2, R * 2);
  ctx.restore();
}

function drawBody(ctx, body, x, y, r, alpha, rt, frozen = false) {
  refresh(body, rt, frozen);
  const d = r * 2;
  ctx.globalAlpha = alpha;
  if (body.ringC) drawRing(ctx, body, x, y, r, false);
  drawLayer(ctx, body.surface, x - r, y - r, d, alpha, false);
  if (body.clouds) drawLayer(ctx, body.clouds, x - r, y - r, d, alpha, false);
  ctx.drawImage(body.shadowC, x - r, y - r, d, d);
  ctx.globalCompositeOperation = 'lighter';
  if (body.lights) {
    const p = body.cfg.lights.pulse;
    drawLayer(ctx, body.lights, x - r, y - r, d, alpha * (p ? 0.72 + 0.28 * p * Math.sin(rt * 0.9 + body.seed) : 1), true);
  }
  const gr = r * GLOW_PAD;
  ctx.drawImage(body.glowC, x - gr, y - gr, gr * 2, gr * 2);
  ctx.globalCompositeOperation = 'source-over';
  if (body.ringC) drawRing(ctx, body, x, y, r, true);
  ctx.globalAlpha = 1;
}

// =====================================================================================
//  API
// =====================================================================================
function makeBody(id, S, quality) {
  const def = DEFS[id];
  const body = bodies.get(id) ?? { id, ...def, cfg: TYPES[def.type] };
  body.tex = buildTexture(def.type, def.seed, quality);
  buildSphere(body, S);
  bodies.set(id, body);
}

const capFor = (G, home) => (G.quality === 'low' ? (home ? 360 : 240) : home ? 600 : 400);

// Cada escena pide los planetas que usa con el diámetro máximo (px de dispositivo).
export function wantPlanet(id, diameter) {
  wanted.set(id, Math.max(wanted.get(id) ?? 0, diameter));
}

// Construye lo pedido: lo que aún no existe se genera al momento (primera carga);
// los que ya existen y cambian de tamaño se reconstruyen de a uno por frame (tickPlanets).
export function buildPlanets(G) {
  queue.length = 0;
  for (const [id, d] of wanted) {
    const S = Math.min(capFor(G, id === 'home'), Math.max(24, Math.round(d)));
    if (id === 'home' || !bodies.has(id)) makeBody(id, S, G.quality);
    else queue.push({ id, S });
  }
  wanted.clear();
}

export function tickPlanets(G) {
  if (!queue.length) return;
  const { id, S } = queue.shift();
  makeBody(id, S, G.quality);
}

// Dibuja un planeta en (x, y) con radio r en las unidades de la transformación actual.
export function drawPlanetBody(ctx, id, x, y, r, alpha, rt, frozen = false) {
  const body = bodies.get(id);
  if (body?.lut && r > 0 && alpha > 0.01) drawBody(ctx, body, x, y, r, alpha, rt, frozen);
}

// Planeta hogar en coordenadas de mundo (la transformación de cámara ya está aplicada).
export function drawHomePlanet(ctx, G, rt) {
  drawPlanetBody(ctx, 'home', 0, 0, B.geo.planetR, 1, rt, false);
}
