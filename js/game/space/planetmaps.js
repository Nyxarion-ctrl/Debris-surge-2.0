// MAPAS DE PLANETAS · superficie, nubes y luces de cada mundo
// Todo se calcula por píxel a la resolución final (nada de mapas chicos estirados ni trazos
// dibujados encima): el relieve sale de una altura de verdad, los cráteres y volcanes la
// modifican y la luz se calcula al final. El ruido va por octavas y por filas, con las esquinas
// de cada celda recordadas: cuesta unas 8 veces menos por punto que el anterior.
// Módulo sin DOM: corre en los Workers y, si no los hay, en el hilo principal.
//
// Salida: { w, h, surface, clouds?, lights? } en Uint32 (ABGR)
//   surface: el alfa es cuánto brilla al sol (mar = 255, tierra = 0)
//   clouds:  color y opacidad · lights: color e intensidad en la cara nocturna
import { ramp, smooth } from './noise.js';

const TAU = Math.PI * 2;
const PAL = {
  gas: ramp([[0, '#12061f'], [0.16, '#2a0f4f'], [0.33, '#4c1d95'], [0.5, '#7c3aed'], [0.64, '#a78bfa'], [0.78, '#e9b8f0'], [0.9, '#fbd5c8'], [1, '#fff1d6']]),
  magma: ramp([[0, '#7c2d12'], [0.4, '#dc2626'], [0.62, '#f97316'], [0.85, '#fdba74'], [1, '#fff7d6']]),
  ice: ramp([[0, '#0b2f57'], [0.22, '#1d5f96'], [0.45, '#4f9cd0'], [0.68, '#a8d8f0'], [0.86, '#e2f4fc'], [1, '#ffffff']]),
  mars: ramp([[0, '#2a0f08'], [0.18, '#5a2214'], [0.38, '#8f3a1f'], [0.56, '#b8572c'], [0.74, '#d27d45'], [0.9, '#e9a96f'], [1, '#f6d3a4']]),
  basalt: ramp([[0, '#0a0706'], [0.3, '#1c1310'], [0.55, '#342520'], [0.75, '#53403a'], [0.9, '#6e5a4e'], [1, '#8a7563']]),
  acidSea: ramp([[0, '#06201a'], [0.45, '#0f3a28'], [0.75, '#235e2a'], [0.92, '#4f8a2c'], [1, '#8fbf3c']]),
  toxicLand: ramp([[0, '#1d2a19'], [0.3, '#2f3f1e'], [0.55, '#485225'], [0.75, '#636530'], [0.9, '#7e7842'], [1, '#9c9462']]),
  rock: ramp([[0, '#2b2b32'], [0.35, '#5a5a64'], [0.7, '#a2a2ad'], [1, '#f0f0f4']]),
  icegiant: ramp([[0, '#03142b'], [0.16, '#082f57'], [0.32, '#0d4f7e'], [0.48, '#1477a3'], [0.62, '#1f9cbf'], [0.76, '#4cc3d9'], [0.88, '#9fe6ef'], [1, '#effdff']]),
  tempest: ramp([[0, '#3a1430'], [0.2, '#7a2e4f'], [0.4, '#c25a6b'], [0.58, '#ec9b7a'], [0.74, '#f8c99b'], [0.88, '#fde7c4'], [1, '#fffaf0']]),
};
const lim = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ─── Ruido por octavas ──────────────────────────────────────────────────────────────
// Azar de las esquinas. ih: el de siempre (los mundos conservan su geografía) · eh: el de la
// Tierra de la pantalla de carga (mismos continentes)
const ih = (seed) => (x, y, z) => {
  let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const eh = (x, z, y) => {
  let n = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  n = ((n ^ (n >>> 13)) * 1274126177) | 0; // igual que el emblema (no Math.imul)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
// Azar de tabla para las octavas finas (no deciden la forma: basta con que sea parejo)
const TAB = new Float32Array(8192);
for (let i = 0, q = 77; i < 8192; i++) {
  q = Math.imul(q ^ (q >>> 15), 0x2c1b3c6d) + 0x9e3779b9;
  TAB[i] = ((q ^ (q >>> 13)) >>> 0) / 4294967296;
}

const rings = new Map(); // coseno y seno de cada columna
function columns(w, du) {
  const key = w + ':' + du;
  let r = rings.get(key);
  if (r) return r;
  if (rings.size > 24) rings.clear();
  r = [new Float64Array(w), new Float64Array(w)];
  for (let x = 0; x < w; x++) {
    const a = ((x + 0.5) / w + du) * TAU;
    r[0][x] = Math.cos(a);
    r[1][x] = Math.sin(a);
  }
  rings.set(key, r);
  return r;
}
// Suma una octava. Por filas: la altura z es fija en cada una y las cuatro esquinas de la celda
// se recuerdan hasta cambiar de celda. H null: azar de tabla
function octave(out, w, h, H, o, R, q, am, mid) {
  const [c, s] = columns(w, o.du);
  const [ox, oy, oz] = o.ball ? o.ball.o : [17.3, -9.1, 0];
  const { ridge, ball } = o;
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    let rr = R;
    let z = v * o.vs * o.f * 0.5;
    if (ball) {
      const lat = (v - 0.5) * Math.PI;
      rr = Math.cos(lat) * ball.r;
      z = Math.sin(lat) * ball.r + oz;
    }
    z *= q;
    const zi = Math.floor(z);
    let fz = z - zi;
    fz = fz * fz * (3 - 2 * fz);
    const z0 = Math.imul(zi, 1299709);
    const z1 = z0 + 1299709;
    let lx = 1e9;
    let ly = 1e9;
    let a = 0;
    let b = 0;
    let d = 0;
    let e = 0;
    for (let x = 0; x < w; x++, i++) {
      const px = (c[x] * rr + ox) * q + 4096; // siempre positivo: |0 redondea hacia abajo
      const py = (s[x] * rr + oy) * q + 4096;
      const xi = px | 0;
      const yi = py | 0;
      if (xi !== lx || yi !== ly) {
        lx = xi;
        ly = yi;
        if (!H) {
          const x0 = Math.imul(xi, 7919);
          const x1 = x0 + 7919;
          const y0 = Math.imul(yi, 104729);
          const y1 = y0 + 104729;
          a = TAB[(x0 ^ y0 ^ z0) & 8191];
          b = TAB[(x1 ^ y0 ^ z0) & 8191];
          d = TAB[(x0 ^ y1 ^ z0) & 8191];
          e = TAB[(x1 ^ y1 ^ z0) & 8191];
          a += (TAB[(x0 ^ y0 ^ z1) & 8191] - a) * fz;
          b += (TAB[(x1 ^ y0 ^ z1) & 8191] - b) * fz - a;
          d += (TAB[(x0 ^ y1 ^ z1) & 8191] - d) * fz;
          e += (TAB[(x1 ^ y1 ^ z1) & 8191] - e) * fz - d;
        } else {
          const X = xi - 4096;
          const Y = yi - 4096;
          a = H(X, Y, zi);
          b = H(X + 1, Y, zi);
          d = H(X, Y + 1, zi);
          e = H(X + 1, Y + 1, zi);
          a += (H(X, Y, zi + 1) - a) * fz;
          b += (H(X + 1, Y, zi + 1) - b) * fz - a;
          d += (H(X, Y + 1, zi + 1) - d) * fz;
          e += (H(X + 1, Y + 1, zi + 1) - e) * fz - d;
        }
      }
      let u = px - xi;
      let t = py - yi;
      u = u * u * (3 - 2 * u);
      t = t * t * (3 - 2 * t);
      const m = a + b * u;
      let g = m + (d + e * u - m) * t;
      if (ridge) {
        g = 1 - Math.abs(g * 2 - 1);
        g *= g;
      }
      out[i] += (g - mid) * am;
    }
  }
}
// Suma de octavas sobre un cilindro (o una esfera): sin costura en X.
//   f: frecuencia · n: octavas que dan la forma · more: octavas finas (media cero: añaden
//   detalle sin mover costas ni bandas) · ridge: crestas · vs: estirar en latitud
//   ball: { r, o } puntos de una esfera de radio r desplazada o (Tierra)
// Las octavas anchas (celdas de 14 puntos o más) se calculan a mitad de resolución: es la
// misma curva suave y cuesta la cuarta parte.
function noise(w, h, H, { f = 4, n = 5, more = 0, ridge = false, du = 0, vs = 1, ball = null, lac = 2, norm = true }) {
  const o = { f, du, vs, ball, ridge };
  const R = f / TAU;
  const wide = w / TAU / (ball?.r ?? R); // puntos por celda en la primera octava
  const hw = w / 2;
  const hh = h / 2;
  const low = new Float32Array(hw * hh);
  const sum = norm ? 1 - 0.5 ** n : 1;
  let k = 0;
  let q = 1;
  let amp = 0.5 / sum;
  const mid = (i) => (i < n ? 0 : ridge ? 0.33 : 0.5);
  const step = () => {
    k++;
    q *= lac;
    amp *= 0.5;
  };
  for (; k < n + more && wide / q >= (ridge ? 28 : 14); step()) octave(low, hw, hh, k < n ? H : null, o, R, q, amp, mid(k));
  const out = new Float32Array(w * h);
  if (k) {
    for (let y = 0, i = 0; y < h; y++) {
      const yy = Math.max(0, (y - 0.5) / 2);
      const y0 = Math.min(hh - 1, yy | 0);
      const fy = Math.min(1, yy - y0);
      const r0 = y0 * hw;
      const r1 = Math.min(hh - 1, y0 + 1) * hw;
      for (let x = 0; x < w; x++, i++) {
        // la columna x cae a 1/4 entre dos de las anchas
        const x0 = ((x + 1) >> 1) - 1;
        const xa = x0 < 0 ? hw - 1 : x0;
        const xb = x0 + 1 === hw ? 0 : x0 + 1;
        const fx = x & 1 ? 0.25 : 0.75;
        const p = low[r0 + xa] + (low[r0 + xb] - low[r0 + xa]) * fx;
        out[i] = p + (low[r1 + xa] + (low[r1 + xb] - low[r1 + xa]) * fx - p) * fy;
      }
    }
  }
  for (; k < n + more; step()) octave(out, w, h, k < n ? H : null, o, R, q, amp, mid(k));
  return out;
}

// Pendiente hacia la luz de la escena (arriba-izquierda), −1..1 con caída suave
function relief(e, w, h, gain) {
  const out = new Float32Array(w * h);
  const g = (gain * w) / 1024;
  for (let y = 0, i = 0; y < h; y++) {
    const up = y ? -w : 0;
    const dn = y < h - 1 ? w : 0;
    for (let x = 0; x < w; x++, i++) {
      const s = (e[x < w - 1 ? i + 1 : i + 1 - w] - e[x ? i - 1 : i - 1 + w] + e[i + dn] - e[i + up]) * g;
      out[i] = s / (1 + Math.abs(s));
    }
  }
  return out;
}

// Grietas largas y curvas: la línea donde un ruido suave vale 0,5, a la misma anchura siempre.
// Devuelve la distancia a la línea en texeles (tope 40)
function lines(e, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const up = y ? -w : 0;
    const dn = y < h - 1 ? w : 0;
    for (let x = 0; x < w; x++, i++) {
      const gx = e[x < w - 1 ? i + 1 : i + 1 - w] - e[x ? i - 1 : i - 1 + w];
      const gy = e[i + dn] - e[i + up];
      out[i] = Math.min(40, (2 * Math.abs(e[i] - 0.5)) / (Math.sqrt(gx * gx + gy * gy) + 1e-4));
    }
  }
  return out;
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

// Recorre un círculo del planeta (redondo también cerca de los polos).
// fn(i, t, a): texel, distancia 0..reach en radios, ángulo · u, v 0..1 · r en alto del mapa
function disc(w, h, u, v, r, reach, fn) {
  const cy = v * h;
  const cx = u * w;
  const R = r * h * reach;
  const sx = 1 / Math.max(0.25, Math.cos((v - 0.5) * Math.PI));
  const X = Math.min(w / 2 - 1, Math.ceil(R * sx));
  for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(h - 1, cy + R); y++) {
    const dy = (y + 0.5 - cy) / (r * h);
    for (let k = -X; k <= X; k++) {
      const xx = Math.floor(cx) + k;
      const dx = (xx + 0.5 - cx) / (r * h * sx);
      const t = Math.sqrt(dx * dx + dy * dy);
      if (t < reach) fn(y * w + (((xx % w) + w) % w), t, dx, dy);
    }
  }
}
// Cráteres de impacto: suelo hundido, borde levantado y manto de eyecta que se apaga fuera.
// alb: manchas claras de los más jóvenes, con rayos
function craters(e, alb, w, h, rnd, n, max, deep, young = 0) {
  for (let k = 0; k < n; k++) {
    const r = k < young ? max * (0.6 + rnd() * 0.4) : 0.0035 + rnd() ** 4 * max;
    const v = 0.08 + rnd() * 0.84;
    const u = rnd();
    const dz = deep * Math.min(1, 0.25 + r * 14);
    const ph = rnd() * TAU;
    disc(w, h, u, v, r, k < young ? 6 : 1.9, (i, t, dx, dy) => {
      if (t < 1.9) {
        const bowl = t < 1 ? -1 + smooth(0.45, 1, t) * 1.5 : 0.5 * (1 - smooth(1, 1.9, t));
        e[i] += bowl * dz + (r > 0.03 && t < 0.2 ? (0.2 - t) * dz * 4 : 0); // pico central
        if (alb && t < 1) alb[i] -= 0.05 * (1 - t);
      }
      if (alb && k < young && t > 0.9) {
        const a = Math.atan2(dy, dx) + ph;
        const ray = (0.5 + 0.5 * Math.sin(a * 9 + Math.sin(a * 4) * 2)) ** 3 + 0.35 * (0.5 + 0.5 * Math.sin(a * 23)) ** 4;
        alb[i] += (1 - t / 6) ** 2 * (ray * 0.42 + (t < 2 ? 0.16 : 0));
      }
    });
  }
}
// Volcán en escudo: ladera suave, caldera hundida
function shield(e, w, h, u, v, r, high) {
  disc(w, h, u, v, r, 1, (i, t) => {
    e[i] += high * ((1 - t) ** 1.4 * (t < 0.16 ? 0.72 : 1));
  });
}

// ─── Color ──────────────────────────────────────────────────────────────────────────
const C = new Float64Array(3); // color en curso
const tone = (lut, t) => {
  const c = lut[t <= 0 ? 0 : t >= 1 ? 255 : (t * 255) | 0];
  C[0] = c & 255;
  C[1] = (c >>> 8) & 255;
  C[2] = (c >>> 16) & 255;
};
const rgb = (r, g, b) => {
  C[0] = r;
  C[1] = g;
  C[2] = b;
};
const mixTo = (r, g, b, k) => {
  if (k <= 0) return;
  if (k > 1) k = 1;
  C[0] += (r - C[0]) * k;
  C[1] += (g - C[1]) * k;
  C[2] += (b - C[2]) * k;
};
const mixLut = (lut, t, k) => {
  if (k <= 0) return;
  const c = lut[t <= 0 ? 0 : t >= 1 ? 255 : (t * 255) | 0];
  mixTo(c & 255, (c >>> 8) & 255, (c >>> 16) & 255, k);
};
const lit = (k) => {
  C[0] *= k;
  C[1] *= k;
  C[2] *= k;
};
const byte = (v) => (v <= 0 ? 0 : v >= 255 ? 255 : v | 0);
const out = (a) => ((byte(a) << 24) | (byte(C[2]) << 16) | (byte(C[1]) << 8) | byte(C[0])) >>> 0;
const pack = (r, g, b, a) => ((byte(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
function paint(w, h, fn) {
  const d = new Uint32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++, i++) d[i] = fn(i, v, x / w);
  }
  return d;
}

// Lectura suave con vuelta en X
function pick(e, w, h, x, y) {
  y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
  x = ((x % w) + w) % w;
  const xi = x | 0;
  const yi = y | 0;
  const fx = x - xi;
  const fy = y - yi;
  const x1 = xi + 1 === w ? 0 : xi + 1;
  const a = e[yi * w + xi];
  const c = e[yi * w + w + xi];
  const p = a + (e[yi * w + x1] - a) * fx;
  return p + (c + (e[yi * w + w + x1] - c) * fx - p) * fy;
}

// GIGANTES: el color de las bandas se ARRASTRA con un viento de remolinos (rotacional de un
// ruido) y cada tormenta lo enrosca a su alrededor. De ahí salen festones, volutas y vetas
// que siguen a los óvalos, sin dibujar ni una espiral.
//   storms: [u, v, rx, ry, giro, brillo del centro (−1 oscuro .. 1 claro), borde]
function giant(w, h, H, { bands, wind = 1, storms }) {
  const psi = noise(w, h, H, { f: 9, n: 4, du: 0.13, vs: 1.8 });
  let k = bands;
  const A = wind * 26 * (w / 1024) ** 2;
  for (let pass = 0; pass < 3; pass++) {
    const to = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) {
      const up = y ? -w : 0;
      const dn = y < h - 1 ? w : 0;
      for (let x = 0; x < w; x++, i++) {
        const gx = psi[x < w - 1 ? i + 1 : i + 1 - w] - psi[x ? i - 1 : i - 1 + w];
        to[i] = pick(k, w, h, x - (psi[i + dn] - psi[i + up]) * A * 7, y + gx * A * 4);
      }
    }
    k = to;
  }
  const eye = new Float32Array(w * h);
  const halo = new Float32Array(w * h);
  for (const [u, v, rx, ry, turn, core, edge] of storms) {
    const cx = u * w;
    const cy = v * h;
    const old = k.slice();
    const X = rx * w * 2.1;
    const Y = ry * h * 2.1;
    for (let y = Math.max(0, (cy - Y) | 0); y < Math.min(h, cy + Y); y++) {
      for (let q = -X | 0; q < X; q++) {
        const x = (cx | 0) + q;
        const dx = (x + 0.5 - cx) / (rx * w);
        const dy = (y + 0.5 - cy) / (ry * h);
        const t = Math.sqrt(dx * dx + dy * dy);
        if (t >= 2.1) continue;
        const i = y * w + (((x % w) + w) % w);
        const a = turn * (1 - t / 2.1) ** 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        k[i] = pick(old, w, h, cx + (dx * c - dy * s) * rx * w, cy + (dx * s + dy * c) * ry * h);
        if (t < 1.15) {
          // el ojo gira también por dentro: anillos finos deformados
          const swirl = 0.5 + 0.5 * Math.sin(t * 13 - Math.atan2(dy, dx) * 2 + turn);
          eye[i] = core * (1 - smooth(0.62, 1.08, t)) * (0.78 + 0.22 * swirl);
        }
        halo[i] = Math.max(halo[i], edge * smooth(0.8, 1.08, t) * (1 - smooth(1.08, 1.5, t)));
      }
    }
  }
  return { k, eye, halo };
}

// =====================================================================================
//  Mundos
// =====================================================================================
const MAPS = {
  // Tierra de 2189: los mismos continentes que la pantalla de carga. Mar con plataforma y
  // brillo de sol propio, biomas por latitud y humedad, sierras con nieve, banquisa
  // agrietada, nubes con frentes que se enroscan y ciudades ámbar y cian unidas por líneas
  terra(w, h) {
    const ball = { r: 2.2, o: [7, 11, 3] };
    const SEA = 0.53;
    const e = noise(w, h, eh, { ball, n: 6, more: 3, lac: 2.03, norm: false });
    const wet = noise(w, h, eh, { ball: { r: 6.6, o: [40, 0, 0] }, n: 4, more: 1, lac: 2.03 });
    const pol = noise(w, h, eh, { ball: { r: 4.4, o: [0, 5, 0] }, n: 3, more: 2, lac: 2.03, norm: false });
    const shade = relief(e, w, h, 34);
    const surface = paint(w, h, (i, v) => {
      const lat = Math.abs(Math.sin((v - 0.5) * Math.PI));
      const q = e[i];
      const cap = smooth(0.84, 0.9, lat + (pol[i] - 0.44) * 0.3);
      if (q <= SEA) {
        const k = lim((q - 0.3) / 0.23);
        rgb(8 + 18 * k * k, 30 + 112 * k * k, 92 + 108 * k * k);
        mixTo(64, 196, 214, smooth(SEA - 0.03, SEA, q) * 0.5); // plataforma
        lit(0.94 + (wet[i] - 0.5) * 0.3);
        if (cap > 0) mixTo(222, 238, 250, cap * (0.55 + 0.45 * smooth(0.4, 0.52, wet[i])));
        return out(255 * (1 - cap));
      }
      const k = (q - SEA) / 0.2;
      const m = wet[i];
      rgb(74, 146, 74);
      mixTo(26, 88, 52, smooth(0.42, 0.6, m)); // selva y bosque
      mixTo(196, 164, 104, smooth(0.5, 0.38, m) * smooth(0.62, 0.3, Math.abs(lat - 0.36) * 2.2)); // desiertos en los trópicos
      mixTo(124, 128, 96, smooth(0.62, 0.8, lat) * 0.8); // tundra
      mixTo(206, 194, 146, smooth(0.045, 0, k) * 0.75); // playa
      mixTo(122, 104, 84, smooth(0.42, 0.72, k)); // roca
      const s = shade[i];
      if (s > 0) mixTo(255, 246, 214, s * 0.42);
      else lit(1 + s * 0.72);
      mixTo(240 + s * 20, 246 + s * 14, 255, smooth(0.92, 1.12, k + lat * 0.25 + (m - 0.5) * 0.5) * 0.9); // nieve en las cumbres
      if (cap > 0) mixTo(236 + s * 22, 246 + s * 14, 255, cap);
      return out(0);
    });
    // nubes: el campo se retuerce con su propio viento → frentes y borrascas
    const cn = noise(w, h, eh, { ball: { r: 3.52, o: [30, 0, 0] }, n: 5, more: 2, lac: 2.03, norm: false });
    const wx = noise(w, h, ih(71), { f: 7, n: 3 });
    const clouds = paint(w, h, (i, v, u) => {
      const gx = (wx[u < 0.99 ? i + 9 : i + 9 - w] - wx[i]) * w * 0.55;
      const gy = (wx[v < 0.98 ? i + 9 * w : i] - wx[i]) * w * 0.55;
      const c = pick(cn, w, h, u * w + gy, v * h - gx);
      const k = smooth(0.49, 0.72, c + Math.cos((v - 0.5) * TAU * 3) * 0.012);
      return pack(250, 252, 255, k ** 0.8 * 0.95);
    });
    // ciudades: focos donde hay costa y tierra baja, racimos alrededor y líneas de tránsito
    const L = new Float32Array(w * h * 2); // ámbar, cian
    const rnd = rng(2189);
    const land = (x, y) => e[((y | 0) * w) + ((((x | 0) % w) + w) % w)];
    const z = w / 1024;
    const dot = (x, y, r, a, cy) => {
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) {
        if (yy < 0 || yy >= h) continue;
        for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
          const t = Math.hypot(xx + 0.5 - x, yy + 0.5 - y) / r;
          if (t < 1) L[(yy * w + (((xx % w) + w) % w)) * 2 + cy] += a * (1 - t) ** 2;
        }
      }
    };
    const hubs = [];
    for (let tries = 0; tries < 9000 && hubs.length < 230; tries++) {
      const x = rnd() * w;
      const y = h * (0.14 + rnd() * 0.72);
      const q = land(x, y);
      if (q <= SEA + 0.002 || q > SEA + 0.1 || rnd() > smooth(SEA + 0.1, SEA, q) + 0.12) continue;
      if (Math.abs(Math.sin((y / h - 0.5) * Math.PI)) > 0.78) continue;
      const big = rnd() ** 2.2;
      const cy = rnd() < 0.3 ? 1 : 0;
      hubs.push([x, y, big]);
      dot(x, y, (5 + big * 11) * z, 0.16 + big * 0.3, cy);
      dot(x, y, (1.6 + big * 1.8) * z, 1.5, cy);
      const n = 14 + big * 60;
      for (let k = 0; k < n; k++) {
        const a = rnd() * TAU;
        const d = rnd() ** 1.7 * (7 + big * 20) * z;
        const px = x + Math.cos(a) * d;
        const py = y + Math.sin(a) * d;
        if (py > 1 && py < h - 2 && land(px, py) > SEA) dot(px, py, (0.9 + rnd() * 0.7) * z, 0.5 + rnd() * 0.7, rnd() < 0.16 ? 1 - cy : cy);
      }
    }
    for (const [x, y, big] of hubs) {
      // cada ciudad se une a sus dos vecinas (también por mar: cables de luz tenues)
      const near = hubs.map(([a, b]) => [Math.hypot(a - x, b - y), a, b]).sort((p, q) => p[0] - q[0]);
      for (let k = 1; k <= (big > 0.4 ? 3 : 2); k++) {
        const [d, a, b] = near[k] ?? [1e9];
        if (d > 90 * z) continue;
        for (let t = 0; t < d; t += 0.8) dot(x + ((a - x) * t) / d, y + ((b - y) * t) / d, 1.05 * z, land(x + ((a - x) * t) / d, y + ((b - y) * t) / d) > SEA ? 0.2 : 0.07, 1);
      }
    }
    const lights = paint(w, h, (i) => {
      const a = L[i * 2];
      const c = L[i * 2 + 1];
      const t = a + c;
      if (t < 0.02) return 0;
      const hot = smooth(0.9, 1.8, t) * 0.7;
      const k = c / t;
      rgb(255 - 170 * k, 190 + 32 * k, 96 + 159 * k);
      mixTo(255, 250, 238, hot);
      return out(Math.min(1, t * 1.15) * 255);
    });
    return { surface, clouds, lights };
  },

  // Nyx: bandas violeta arrastradas por el viento, una gran tormenta dorada y óvalos blancos
  gas(w, h, H) {
    const turb = noise(w, h, H, { f: 3, n: 5, more: 3 });
    const fine = noise(w, h, H, { f: 10, n: 4, more: 2, vs: 3.4 });
    const bands = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const mid = 0.45 + 0.55 * Math.sin(v * Math.PI);
      for (let x = 0; x < w; x++, i++) {
        const t = turb[i] - 0.5;
        const t1 = 0.5 + 0.5 * Math.sin(v * 46 + 4.5 + t * 4.4);
        const t2 = 0.5 + 0.5 * Math.sin(v * 13 + 2.5 + t * 2.6);
        const t3 = 0.5 + 0.5 * Math.sin(v * 92 + fine[i] * 5);
        bands[i] = (t1 * 0.3 + t2 * 0.45 + t3 * 0.1 + fine[i] * 0.15) * mid;
      }
    }
    const storms = [[0.32, 0.62, 0.052, 0.062, 7, 1, 0.9]];
    const rnd = rng(341);
    for (let k = 0; k < 11; k++) {
      const r = 0.006 + rnd() * 0.009;
      storms.push([rnd(), 0.24 + rnd() * 0.54, r, r * 1.35, 5, -0.75, 0.4]);
    }
    const { k, eye, halo } = giant(w, h, H, { bands, storms });
    const sh = relief(k, w, h, 11);
    const surface = paint(w, h, (i) => {
      tone(PAL.gas, k[i] * 0.98 + (fine[i] - 0.5) * 0.2);
      const s = sh[i];
      if (s > 0) mixTo(255, 238, 255, s * 0.3);
      else lit(1 + s * 0.42);
      mixTo(30, 8, 62, halo[i] * 0.55);
      const o = eye[i];
      if (o > 0) {
        mixTo(196, 78, 30, smooth(0, 0.35, o));
        mixTo(255, 206, 120, smooth(0.45, 0.98, o + (fine[i] - 0.5) * 0.4));
      } else mixTo(250, 244, 255, -o * 1.15);
      return out(255);
    });
    const hz = noise(w, h, H, { f: 7, n: 4, more: 2, vs: 4, du: 0.4 });
    const clouds = paint(w, h, (i) => pack(250, 232, 255, smooth(0.54, 0.8, hz[i]) * 0.5));
    return { surface, clouds };
  },

  // Ignis: placas de basalto con relieve, lagos de lava con costra flotando, una red de
  // fisuras de dos tamaños que nace en las zonas calientes y volcanes en escudo
  lava(w, h, H, seed) {
    const e = noise(w, h, H, { f: 3, n: 6, more: 3 });
    const heat = noise(w, h, H, { f: 4, n: 3, du: 0.62 });
    const crk = lines(noise(w, h, H, { f: 9, n: 4, more: 2, du: 0.21 }), w, h);
    const hair = lines(noise(w, h, H, { f: 26, n: 3, more: 1, du: 0.37 }), w, h);
    const fine = noise(w, h, H, { f: 20, n: 3, more: 2 });
    const sulf = noise(w, h, H, { f: 5, n: 4, more: 3, du: 0.47 });
    const rnd = rng(seed * 31);
    const cald = [];
    for (let k = 0; k < 9; k++) {
      const r = k < 3 ? 0.075 + rnd() * 0.03 : 0.025 + rnd() * 0.03;
      const u = rnd();
      const v = 0.2 + rnd() * 0.6;
      shield(e, w, h, u, v, r, 0.05 + r * 0.7);
      cald.push([u, v, r]);
    }
    craters(e, null, w, h, rnd, 90, 0.026, 0.016);
    const z = w / 1024;
    const hot = new Float32Array(w * h); // 0..1: lava
    const near = new Float32Array(w * h); // calor que tiñe la roca de alrededor
    for (let i = 0; i < w * h; i++) {
      const zone = smooth(0.42, 0.62, heat[i]);
      const a = crk[i] / z;
      const b = hair[i] / z;
      const wd = 0.5 + zone * 2.6;
      hot[i] = Math.max(smooth(0.35, 0.318, e[i]), smooth(wd + 0.9, wd * 0.35, a) * smooth(0.08, 0.5, zone), smooth(1.3, 0.2, b) * smooth(0.55, 1, zone) * 0.8);
      near[i] = Math.max(smooth(0.4, 0.34, e[i]), smooth(wd * 5, 0, a) * smooth(0.05, 0.5, zone), smooth(6, 0, b) * smooth(0.5, 1, zone) * 0.6);
    }
    for (const [u, v, r] of cald) {
      disc(w, h, u, v, r, 1, (i, t, dx, dy) => {
        const a = Math.atan2(dy, dx);
        const flow = smooth(0.8, 0.97, Math.sin(a * 3 + r * 90 + Math.sin(t * 9 + a) * 0.6)) * smooth(0.95, 0.2, t);
        hot[i] = Math.max(hot[i], smooth(0.17, 0.12, t), flow * 0.75);
        near[i] = Math.max(near[i], smooth(0.32, 0.12, t), flow * 0.6);
      });
    }
    const shade = relief(e, w, h, 30);
    const surface = paint(w, h, (i, v) => {
      const lat = Math.abs(v - 0.5) * 2;
      tone(PAL.basalt, 0.1 + (e[i] - 0.34) * 1.9 + (fine[i] - 0.5) * 0.5);
      mixTo(176, 132, 52, smooth(0.6, 0.74, sulf[i]) * 0.5 * (0.5 + lat * 0.5)); // azufre
      mixTo(158, 142, 130, smooth(0.42, 0.3, sulf[i]) * 0.4); // ceniza
      const s = shade[i];
      if (s > 0) mixTo(226, 188, 158, s * 0.52);
      else lit(1 + s * 0.9);
      const n = near[i];
      lit(1 - n * 0.45);
      C[0] += n * n * 92; // resplandor sobre la roca
      C[1] += n * n * 20;
      const k = hot[i];
      if (k > 0) {
        const crust = smooth(0.52, 0.66, fine[i]) * smooth(0.345, 0.32, e[i]) * 0.8; // costra flotante
        mixLut(PAL.magma, 0.2 + k * (1 - crust) * 0.62, Math.min(1, k * 1.3) * (1 - crust * 0.7));
      }
      return out(0);
    });
    const lights = paint(w, h, (i) => {
      const g = Math.max(hot[i], near[i] * near[i] * 0.42);
      if (g < 0.01) return 0;
      tone(PAL.magma, 0.22 + hot[i] * 0.6);
      return out(g * 255);
    });
    const ash = noise(w, h, H, { f: 6, n: 5, more: 2, du: 0.5 });
    const clouds = paint(w, h, (i) => pack(92, 80, 74, smooth(0.58, 0.74, ash[i]) * 0.42));
    return { surface, clouds, lights };
  },

  // Glacia: corteza helada tipo Europa. Placas en relieve, crestas dobles que cruzan medio
  // planeta, terreno caótico de bloques, cráteres con eyecta blanca y casquetes de escarcha
  ice(w, h, H, seed) {
    const p = noise(w, h, H, { f: 3, n: 6, more: 3 });
    const chaos = noise(w, h, H, { f: 14, n: 3, more: 3, du: 0.37 });
    const tint = noise(w, h, H, { f: 4, n: 4, more: 2, du: 0.55 });
    const z = w / 1024;
    const A = lines(noise(w, h, H, { f: 6, n: 2, du: 0.11 }), w, h);
    const B = lines(noise(w, h, H, { f: 9, n: 3, du: 0.71 }), w, h);
    const D = lines(noise(w, h, H, { f: 21, n: 3, du: 0.29 }), w, h);
    const e = p.slice();
    const alb = new Float32Array(w * h);
    craters(e, alb, w, h, rng(seed * 31), 60, 0.024, 0.014, 4);
    const E = lines(noise(w, h, H, { f: 34, n: 2, du: 0.83 }), w, h);
    for (let i = 0; i < w * h; i++) {
      const wd = 0.35 + tint[i] * 1.1; // la cresta doble engorda y adelgaza
      const a = A[i] / z / wd;
      const b = (B[i] / z / wd) * 1.4;
      e[i] += (smooth(6, 2.6, a) - smooth(2.2, 0.4, a) * 1.5) * 0.014 + (smooth(5, 2.2, b) - smooth(2, 0.4, b) * 1.5) * 0.009;
      e[i] += (chaos[i] - 0.5) * (0.03 + 0.09 * smooth(0.5, 0.6, p[i]));
      e[i] -= smooth(1.4, 0.2, D[i] / z) * 0.006 * smooth(0.4, 0.5, tint[i]);
    }
    const shade = relief(e, w, h, 30);
    const surface = paint(w, h, (i, v) => {
      const lat = Math.abs(v - 0.5) * 2;
      const q = p[i];
      tone(PAL.ice, 0.3 + (q - 0.4) * 2.3 + lat * 0.14 + (chaos[i] - 0.5) * 0.42 - smooth(0.42, 0.36, q) * 0.16 + alb[i]);
      mixTo(84, 214, 226, smooth(0.52, 0.66, tint[i]) * 0.42); // hielo con sales
      mixTo(12, 40, 104, smooth(0.42, 0.35, q) * 0.45);
      const wd = 0.35 + tint[i] * 1.1;
      const a = A[i] / z / wd;
      const b = (B[i] / z / wd) * 1.4;
      mixTo(236, 250, 255, Math.max(smooth(7, 2.6, a) * 0.55, smooth(6, 2.4, b) * 0.4)); // hombros de hielo limpio
      mixTo(26, 96, 172, Math.max(smooth(2, 0.5, a), smooth(1.8, 0.4, b) * 0.8) * 0.8); // surco
      mixTo(238, 250, 255, smooth(1.3, 0.2, D[i] / z) * 0.42 * smooth(0.38, 0.55, tint[i]));
      mixTo(30, 92, 160, smooth(1, 0.2, E[i] / z) * 0.26 * smooth(0.5, 0.6, q));
      const s = shade[i];
      if (s > 0) mixTo(252, 254, 255, s * 0.75);
      else {
        lit(1 + s * 0.62);
        C[2] += -s * 18;
      }
      mixTo(247, 252, 255, smooth(0.74, 0.9, lat + (chaos[i] - 0.5) * 0.3) * (0.85 + s * 0.3));
      return out(150);
    });
    const cl = noise(w, h, H, { f: 6, n: 5, more: 2, vs: 2.6 });
    const clouds = paint(w, h, (i) => pack(236, 248, 255, smooth(0.6, 0.84, cl[i]) * 0.42));
    const lights = paint(w, h, (i) => {
      const k = Math.max(smooth(2.6, 0.2, A[i] / z), smooth(2, 0.2, B[i] / z) * 0.7) * smooth(0.4, 0.62, tint[i]);
      return k < 0.01 ? 0 : pack(120, 220, 255, k * 0.75);
    });
    return { surface, clouds, lights };
  },

  // Vex: lodo oliva y roca mostaza con sierras, mares de ácido con fondo y orilla encendida,
  // lagos dentro de los cráteres
  toxic(w, h, H, seed) {
    const SEA = 0.47;
    const e = noise(w, h, H, { f: 3, n: 6, more: 3 });
    const rg = noise(w, h, H, { f: 5, n: 5, more: 2, ridge: true, du: 0.13 });
    const moss = noise(w, h, H, { f: 7, n: 4, more: 3, du: 0.71 });
    const fine = noise(w, h, H, { f: 18, n: 3, more: 2 });
    for (let i = 0; i < w * h; i++) e[i] += smooth(0.5, 0.85, rg[i]) * 0.07 * smooth(SEA, SEA + 0.03, e[i]);
    craters(e, null, w, h, rng(seed * 31), 120, 0.04, 0.05);
    const shade = relief(e, w, h, 30);
    const surface = paint(w, h, (i, v) => {
      const q = e[i];
      const lat = Math.abs(v - 0.5) * 2;
      let shine = 0;
      if (q < SEA) {
        const depth = smooth(SEA, SEA - 0.085, q);
        tone(PAL.acidSea, 1 - depth);
        lit(0.86 + (fine[i] - 0.5) * 0.7 * depth + (moss[i] - 0.4) * 0.5);
        mixTo(214, 255, 110, smooth(SEA - 0.012, SEA, q) * 0.7); // espuma ácida
        shine = 190;
      } else {
        tone(PAL.toxicLand, (q - SEA) / 0.15 + (fine[i] - 0.5) * 0.5);
        mixTo(20, 46, 30, smooth(0.47, 0.62, moss[i]) * smooth(SEA + 0.12, SEA + 0.01, q) * 0.8);
        mixTo(170, 156, 104, smooth(0.6, 0.82, rg[i]) * 0.5);
        mixTo(222, 206, 92, smooth(SEA + 0.014, SEA + 0.002, q) * 0.8); // azufre en la costa
        const s = shade[i];
        if (s > 0) mixTo(244, 238, 184, s * 0.5);
        else lit(1 + s * 0.85);
      }
      mixTo(206, 214, 150, smooth(0.8, 0.95, lat + (moss[i] - 0.5) * 0.2) * 0.55);
      return out(shine);
    });
    const lights = paint(w, h, (i) => {
      const q = e[i];
      const k = smooth(SEA + 0.005, SEA - 0.02, q) * 0.3 + smooth(SEA - 0.02, SEA, q) * smooth(SEA + 0.01, SEA, q) * 0.8 + smooth(0.74, 0.86, rg[i]) * smooth(SEA, SEA + 0.03, q) * 0.5;
      return k < 0.01 ? 0 : pack(190, 242, 100, lim(k));
    });
    const cl = noise(w, h, H, { f: 5, n: 5, more: 3, du: 0.2, vs: 1.7 });
    const clouds = paint(w, h, (i, v) => {
      const swirl = 0.5 + 0.5 * Math.sin(v * 22 + cl[i] * 9);
      return pack(224, 226, 150, smooth(0.5, 0.66, cl[i]) * (0.4 + 0.6 * swirl) * 0.55);
    });
    return { surface, lights, clouds };
  },

  // Selene: tierras altas claras saturadas de cráteres, mares oscuros de basalto y tres
  // impactos jóvenes con sus rayos
  moon(w, h, H, seed) {
    const e = noise(w, h, H, { f: 4, n: 5, more: 4 });
    const m = noise(w, h, H, { f: 3, n: 4, more: 3, du: 0.33 });
    const alb = new Float32Array(w * h);
    const flat = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      flat[i] = smooth(0.5, 0.57, m[i]); // mar: llano
      e[i] = 0.5 + (e[i] - 0.5) * (1 - flat[i] * 0.72) - flat[i] * 0.03;
    }
    craters(e, alb, w, h, rng(seed * 31), 620, 0.05, 0.042, 3);
    const shade = relief(e, w, h, 30);
    const surface = paint(w, h, (i) => {
      tone(PAL.rock, 0.62 - flat[i] * 0.34 + (e[i] - 0.5) * 0.7 + alb[i]);
      mixTo(120, 128, 150, flat[i] * 0.16);
      const s = shade[i];
      if (s > 0) mixTo(255, 253, 246, s * 0.6);
      else lit(1 + s * 0.88);
      return out(0);
    });
    return { surface };
  },

  // Kora: desierto rojo. Llanuras de polvo y basalto, el gran cañón con paredes y ramales,
  // volcanes en escudo, cráteres, dunas y casquete en espiral
  desert(w, h, H, seed) {
    const e = noise(w, h, H, { f: 3, n: 6, more: 3 });
    const dark = noise(w, h, H, { f: 5, n: 5, more: 3, du: 0.6 });
    const can = noise(w, h, H, { f: 8, n: 4, more: 2, ridge: true, du: 0.3 });
    const fine = noise(w, h, H, { f: 22, n: 3, more: 2 });
    const rnd = rng(seed * 31);
    craters(e, null, w, h, rnd, 260, 0.045, 0.03);
    shield(e, w, h, 0.69, 0.4, 0.13, 0.17);
    shield(e, w, h, 0.79, 0.52, 0.06, 0.09);
    shield(e, w, h, 0.83, 0.45, 0.055, 0.08);
    shield(e, w, h, 0.6, 0.6, 0.05, 0.07);
    // cañón: cauce que serpentea; el ruido ensancha las paredes y abre ramales
    const cut = new Float32Array(w * h);
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const t = (u - 0.06) / 0.4;
      if (t < 0 || t > 1) continue;
      const yc = 0.53 + Math.sin(t * 7) * 0.016 - t * 0.03;
      const wd = 0.034 * smooth(0, 0.35, t) * smooth(1, 0.6, t) + 0.0025;
      for (let y = (h * 0.38) | 0; y < h * 0.64; y++) {
        const i = y * w + x;
        const d = Math.abs((y + 0.5) / h - yc) / wd + (fine[i] - 0.5) * 1.5 + (e[i] - 0.5) * 3;
        const arm = smooth(0.42, 0.66, can[i]) * smooth(3.6, 1, d) * 0.85;
        cut[i] = Math.max(smooth(1.15, 0.85, d) * 0.55 + smooth(0.62, 0.4, d) * 0.45, arm); // dos escalones
      }
    }
    for (let i = 0; i < w * h; i++) e[i] -= cut[i] * 0.11;
    const shade = relief(e, w, h, 30);
    const surface = paint(w, h, (i, v, u) => {
      const lat = Math.abs(v - 0.5) * 2;
      let k = 0.58 + (e[i] - 0.5) * 1.3 + (fine[i] - 0.5) * 0.4;
      k -= smooth(0.5, 0.6, dark[i]) * 0.36;
      k += smooth(0.45, 0.36, dark[i]) * 0.16;
      tone(PAL.mars, k);
      const dunes = 0.5 + 0.5 * Math.sin(u * 420 + v * 130 + e[i] * 60);
      mixTo(60, 22, 12, dunes * smooth(0.55, 0.65, dark[i]) * 0.22);
      mixTo(52, 17, 10, cut[i] * 0.8);
      const s = shade[i];
      if (s > 0) mixTo(255, 222, 180, s * 0.55);
      else lit(1 + s * 0.88);
      mixTo(244, 230, 222, smooth(0.7, 0.86, lat) * smooth(0.52, 0.7, fine[i]) * 0.5);
      const cap = smooth(0, 0.03, lat - 0.86 - (e[i] - 0.5) * 0.12);
      if (cap > 0) {
        const sp = smooth(0.7, 1, 0.5 + 0.5 * Math.sin(u * TAU * 3 + lat * 46));
        mixTo(250 - sp * 40, 242 - sp * 66, 236 - sp * 84, cap * (0.92 + s * 0.3));
      }
      return out(0);
    });
    const cl = noise(w, h, H, { f: 4, n: 4, more: 3, vs: 1.6 });
    const clouds = paint(w, h, (i, v) => pack(240, 180, 126, smooth(0.56, 0.8, cl[i]) * Math.max(0, 1 - Math.abs(v - 0.5) * 2.2) * 0.45));
    return { surface, clouds };
  },

  // Aurelia: gigante de hielo. Bandas turquesa con cizalla, la Gran Mancha Oscura y cirros
  icegiant(w, h, H) {
    const turb = noise(w, h, H, { f: 3, n: 5, more: 2 });
    const fine = noise(w, h, H, { f: 9, n: 4, more: 3, vs: 4 });
    const bands = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const lat = Math.abs(v - 0.5) * 2;
      const fix = smooth(0.66, 0.95, lat) * 0.3 - smooth(0.08, 0, Math.abs(lat - 0.58)) * 0.18 + smooth(0.18, 0, lat) * 0.08 + 0.06;
      for (let x = 0; x < w; x++, i++) {
        const t = turb[i];
        const z = 0.5 + 0.24 * Math.sin(v * 15 + t * 1.8) + 0.15 * Math.sin(v * 38 + t * 2.6) + 0.08 * Math.sin(v * 91 + fine[i] * 4);
        bands[i] = z * 0.62 + fine[i] * 0.26 + fix;
      }
    }
    const storms = [[0.68, 0.62, 0.05, 0.056, 6, -1, 0.9], [0.24, 0.76, 0.022, 0.026, 5, -0.8, 0.6]];
    const rnd = rng(403);
    for (let k = 0; k < 7; k++) {
      const r = 0.005 + rnd() * 0.007;
      storms.push([rnd(), 0.25 + rnd() * 0.5, r, r, 4, 0.8, 0.2]);
    }
    const { k, eye, halo } = giant(w, h, H, { bands, wind: 0.75, storms });
    const sh = relief(k, w, h, 12);
    const surface = paint(w, h, (i) => {
      tone(PAL.icegiant, k[i] + (fine[i] - 0.5) * 0.18);
      const s = sh[i];
      if (s > 0) mixTo(232, 254, 255, s * 0.3);
      else lit(1 + s * 0.4);
      const o = eye[i];
      if (o < 0) mixTo(4, 18, 48, -o * 0.92);
      else mixTo(240, 253, 255, o);
      mixTo(160, 232, 246, halo[i] * 0.4);
      return out(255);
    });
    const cl = noise(w, h, H, { f: 6, n: 4, more: 3, vs: 5 });
    const clouds = paint(w, h, (i, v, u) => {
      const lat = (v - 0.5) * 2;
      const lane = smooth(0.14, 0, Math.abs(Math.abs(lat) - 0.34)) + smooth(0.08, 0, Math.abs(lat + 0.12)) * 0.6;
      // nube compañera de la mancha
      const mate = smooth(1, 0.1, Math.hypot((u - 0.7) / 0.05, (v - 0.565) / 0.016)) * smooth(0.36, 0.6, cl[i]);
      return pack(244, 253, 255, Math.max(smooth(0.56, 0.78, cl[i]) * Math.min(1, lane), mate) * 0.88);
    });
    return { surface, clouds };
  },

  // Zéfira: bandas coral y crema con un huracán enorme que enrosca todo a su alrededor
  tempest(w, h, H) {
    const turb = noise(w, h, H, { f: 4, n: 5, more: 3 });
    const fine = noise(w, h, H, { f: 12, n: 3, more: 3, vs: 3 });
    const bands = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const mid = 0.55 + 0.45 * Math.sin(v * Math.PI);
      for (let x = 0; x < w; x++, i++) {
        const b1 = 0.5 + 0.5 * Math.sin(v * 24 + 2.5 + (turb[i] - 0.5) * 3);
        const b2 = 0.5 + 0.5 * Math.sin(v * 62 + fine[i] * 4 + turb[i] * 2);
        bands[i] = (b1 * 0.62 + b2 * 0.22 + fine[i] * 0.16) * mid * 1.05 + 0.05;
      }
    }
    const storms = [[0.42, 0.58, 0.07, 0.088, 9, 1, 1]];
    const rnd = rng(571);
    for (let k = 0; k < 12; k++) {
      const r = 0.006 + rnd() * 0.01;
      storms.push([rnd(), 0.24 + rnd() * 0.52, r, r * 1.3, 5, rnd() < 0.3 ? 0.55 : -0.8, 0.4]);
    }
    const { k, eye, halo } = giant(w, h, H, { bands, wind: 1.15, storms });
    const sh = relief(k, w, h, 11);
    const surface = paint(w, h, (i) => {
      tone(PAL.tempest, k[i] + (fine[i] - 0.5) * 0.2);
      const s = sh[i];
      if (s > 0) mixTo(255, 250, 236, s * 0.34);
      else lit(1 + s * 0.42);
      mixTo(255, 236, 208, halo[i] * 0.5);
      const o = eye[i];
      if (o > 0) {
        mixTo(164, 46, 58, smooth(0, 0.4, o) * 0.9);
        mixTo(238, 132, 92, smooth(0.6, 1, o + (fine[i] - 0.5) * 0.5) * 0.85);
      } else mixTo(255, 248, 238, -o * 1.1);
      return out(255);
    });
    const cl = noise(w, h, H, { f: 9, n: 4, more: 2, vs: 3 });
    const clouds = paint(w, h, (i) => pack(255, 244, 230, smooth(0.55, 0.8, cl[i]) * 0.5));
    return { surface, clouds };
  },
};

// La Tierra se ve de cerca durante toda la partida: su mapa lleva más puntos
export function genTexture(type, seed, quality) {
  const w = quality === 'low' ? 640 : type === 'terra' ? 1280 : 1024;
  const h = w / 2;
  return { w, h, ...MAPS[type](w, h, ih(seed), seed) };
}
