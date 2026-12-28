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
import { baked, onRebake } from '../../core/baked.js';
import { BALANCE as B } from '../../config/balance.js';
import { createNoise, ramp, smooth } from './noise.js';
import { texGet, texKey, texSaved, texMark } from '../../core/texcache.js';

const TAU = Math.PI * 2;

// Luz única para toda la escena: arriba-izquierda y hacia el espectador.
const L = norm3(-0.55, -0.5, 0.67);
const HV = norm3(L[0], L[1], L[2] + 1); // vector medio para el especular
const GLOW_PAD = 1.34; // tamaño del halo respecto al radio

// ─── Giro de TODOS los planetas (menú, secciones y partida) ─────────────────────────
// Misma velocidad para todos: lenta, apenas perceptible, como un planeta de verdad visto
// desde lejos. Una vuelta completa cada 5 min; las nubes algo más rápidas (vientos).
// El movimiento sale del reloj (no se acumula por fotograma): es idéntico con cualquier
// calidad gráfica o tasa de refresco y nunca da saltos.
const SPIN = 1 / 300; // vueltas por segundo de la superficie (y de las luces nocturnas)
const CLOUD_SPIN = 1 / 240; // vueltas por segundo de la capa de nubes
// Anillos: sus partículas orbitan al ritmo del planeta (~3,5 min por vuelta a media
// anchura) y, como en un anillo real, el borde interior va algo más rápido que el exterior
// (3.ª ley de Kepler: ω ∝ r^-1,5).
const RING_W = TAU / 210; // rad/s a media anchura del anillo
const ringW = (rr, inner, outer) => RING_W * (((inner + outer) / 2) / rr) ** 1.5;

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

// Lienzo en el hilo principal o en un Worker (las texturas se generan fuera del hilo principal)
const canvas = (w, h = w) => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));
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
  sea: ramp([[0, '#020d1f'], [0.45, '#05305a'], [0.78, '#0a6a8a'], [0.93, '#1aa8b8'], [1, '#5fe0dc']]),
  land: ramp([[0, '#1d5a45'], [0.25, '#2f7044'], [0.5, '#6f8a4a'], [0.7, '#a3846a'], [0.86, '#8a7b70'], [1, '#f4f1ea']]),
  desert: ramp([[0, '#7a5a36'], [0.55, '#c39d66'], [1, '#ecd7a6']]),
  gas: ramp([[0, '#12061f'], [0.16, '#2a0f4f'], [0.33, '#4c1d95'], [0.5, '#7c3aed'], [0.64, '#a78bfa'], [0.78, '#e9b8f0'], [0.9, '#fbd5c8'], [1, '#fff1d6']]),
  ringGas: ramp([[0, '#3b1272'], [0.25, '#a78bfa'], [0.5, '#fbcfe8'], [0.7, '#fde68a'], [0.88, '#c4b5fd'], [1, '#7c3aed']]),
  crust: ramp([[0, '#060202'], [0.45, '#1c0b07'], [0.8, '#3a1a12'], [1, '#5b2b1a']]),
  magma: ramp([[0, '#7c2d12'], [0.4, '#dc2626'], [0.62, '#f97316'], [0.85, '#fdba74'], [1, '#fff7d6']]),
  ash: ramp([[0, '#1c1917'], [0.6, '#44403c'], [1, '#78716c']]),
  ice: ramp([[0, '#0b2f57'], [0.22, '#1d5f96'], [0.45, '#4f9cd0'], [0.68, '#a8d8f0'], [0.86, '#e2f4fc'], [1, '#ffffff']]),
  ringFrost: ramp([[0, '#a9dcfa'], [0.25, '#e6f6ff'], [0.5, '#d4efff'], [0.8, '#b7e3fb'], [1, '#8ccff2']]),
  mars: ramp([[0, '#2a0f08'], [0.18, '#5a2214'], [0.38, '#8f3a1f'], [0.56, '#b8572c'], [0.74, '#d27d45'], [0.9, '#e9a96f'], [1, '#f6d3a4']]),
  swamp: ramp([[0, '#030b07'], [0.5, '#0d2615'], [1, '#2a4a1c']]),
  acid: ramp([[0, '#365314'], [0.55, '#84cc16'], [1, '#f0fdc4']]),
  basalt: ramp([[0, '#0a0706'], [0.3, '#1c1310'], [0.55, '#342520'], [0.75, '#53403a'], [0.9, '#6e5a4e'], [1, '#8a7563']]),
  acidSea: ramp([[0, '#06201a'], [0.45, '#0f3a28'], [0.75, '#235e2a'], [0.92, '#4f8a2c'], [1, '#8fbf3c']]),
  toxicLand: ramp([[0, '#1d2a19'], [0.3, '#2f3f1e'], [0.55, '#485225'], [0.75, '#636530'], [0.9, '#7e7842'], [1, '#9c9462']]),
  rock: ramp([[0, '#1f1f24'], [0.35, '#45454d'], [0.7, '#8e8e98'], [1, '#e7e7ea']]),
  dune: ramp([[0, '#3b120a'], [0.3, '#7c2d12'], [0.55, '#b45309'], [0.78, '#d97706'], [1, '#fcd9a8']]),
  icegiant: ramp([[0, '#03142b'], [0.16, '#082f57'], [0.32, '#0d4f7e'], [0.48, '#1477a3'], [0.62, '#1f9cbf'], [0.76, '#4cc3d9'], [0.88, '#9fe6ef'], [1, '#effdff']]),
  ringIce: ramp([[0, '#7dd3fc'], [0.4, '#e0f2fe'], [0.7, '#bae6fd'], [1, '#38bdf8']]),
  tempest: ramp([[0, '#3a1430'], [0.2, '#7a2e4f'], [0.4, '#c25a6b'], [0.58, '#ec9b7a'], [0.74, '#f8c99b'], [0.88, '#fde7c4'], [1, '#fffaf0']]),
};

// Óvalo de tormenta con remolino (sobre la textura, sin costura)
function storm(g, W, H, x, y, rx, ry, cols, swirl = 3) {
  wrapDraw(W, x, (xx) => {
    g.save();
    g.translate(xx, y);
    g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    cols.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, rx, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.lineWidth = rx * 0.05;
    for (let k = 0; k < swirl; k++) {
      g.beginPath();
      g.arc(0, 0, rx * (0.3 + k * 0.18), k * 1.3, k * 1.3 + Math.PI * 1.25);
      g.stroke();
    }
    g.restore();
  });
}

// Cráteres con borde iluminado arriba-izquierda (coherente con la luz de la escena)
function craters(g, W, H, rnd, n, maxR, rays = 0) {
  for (let k = 0; k < n; k++) {
    const y = H * (0.12 + rnd() * 0.76);
    const lat = (y / H - 0.5) * Math.PI;
    const big = k < rays;
    const r = H * (big ? 0.03 + rnd() * 0.025 : 0.006 + rnd() ** 3 * maxR);
    const sx = 1 / Math.max(0.3, Math.cos(lat));
    wrapDraw(W, rnd() * W, (x) => {
      g.save();
      g.translate(x, y);
      g.scale(sx, 1);
      if (big) {
        // sistema de rayos de eyección (cráter joven)
        g.strokeStyle = 'rgba(255,255,255,.16)';
        g.lineWidth = r * 0.12;
        for (let i = 0; i < 14; i++) {
          const a = rnd() * TAU;
          const L = r * (2.2 + rnd() * 3.5);
          g.beginPath();
          g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          g.lineTo(Math.cos(a) * L, Math.sin(a) * L);
          g.stroke();
        }
      }
      const gr = g.createRadialGradient(r * 0.15, r * 0.15, 0, 0, 0, r);
      gr.addColorStop(0, 'rgba(0,0,0,.42)');
      gr.addColorStop(0.8, 'rgba(0,0,0,.2)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.fill();
      g.lineWidth = Math.max(1, r * 0.14);
      g.strokeStyle = 'rgba(255,255,255,.3)';
      g.beginPath();
      g.arc(0, 0, r * 0.92, Math.PI * 0.9, Math.PI * 1.65);
      g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.beginPath();
      g.arc(0, 0, r * 0.92, Math.PI * 1.9, Math.PI * 2.65);
      g.stroke();
      if (big) {
        g.fillStyle = 'rgba(255,255,255,.18)';
        g.beginPath();
        g.arc(-r * 0.05, -r * 0.05, r * 0.16, 0, TAU);
        g.fill();
      }
      g.restore();
    });
  }
}

// Líneas largas que cruzan la superficie (grietas de hielo, cañones)
function lineae(g, W, H, rnd, n, col, w) {
  g.strokeStyle = col;
  g.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    let x = rnd() * W;
    let y = H * (0.2 + rnd() * 0.6);
    let a = rnd() * TAU;
    const steps = 18 + ((rnd() * 20) | 0);
    g.lineWidth = H * w * (0.5 + rnd());
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i < steps; i++) {
      a += (rnd() - 0.5) * 0.16;
      x += Math.cos(a) * H * 0.025;
      y += Math.sin(a) * H * 0.008;
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

// =====================================================================================
//  Animaciones de superficie (se dibujan cada frame encima del planeta, baratas)
// =====================================================================================
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const glowCache = baked(new Map());
const RING_PTS = [[], [], []]; // cristales del anillo por brillo (x, y, radio)
const TOUCH_P = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
function flushRing(ctx, alpha, col) {
  ctx.fillStyle = col;
  for (let b = 0; b < 3; b++) {
    const l = RING_PTS[b];
    if (!l.length) continue;
    ctx.globalAlpha = alpha * (0.15 + b * 0.3);
    ctx.beginPath();
    for (let i = 0; i < l.length; i += 3) {
      ctx.moveTo(l[i] + l[i + 2], l[i + 1]);
      ctx.arc(l[i], l[i + 1], l[i + 2], 0, TAU);
    }
    ctx.fill();
    l.length = 0;
  }
}
function glowDisc(col) {
  let c = glowCache.get(col);
  if (c) return c;
  c = canvas(64);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, col);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowCache.set(col, c);
  return c;
}
// Estrella de 4 puntas (destellos de hielo) y cruz de luz fina, horneadas en blanco
let SP4 = null;
function sparkle4() {
  if (SP4) return SP4;
  SP4 = canvas(64);
  const g = SP4.getContext('2d');
  const s = 32;
  g.fillStyle = '#ffffff';
  g.translate(32, 32);
  g.beginPath();
  g.moveTo(-s, 0);
  g.lineTo(0, -s * 0.12);
  g.lineTo(s, 0);
  g.lineTo(0, s * 0.12);
  g.moveTo(0, -s);
  g.lineTo(s * 0.12, 0);
  g.lineTo(0, s);
  g.lineTo(-s * 0.12, 0);
  g.fill();
  return SP4;
}
let CROSS = null;
function crossFlare() {
  if (CROSS) return CROSS;
  CROSS = canvas(64);
  const g = CROSS.getContext('2d');
  g.strokeStyle = 'rgba(240,250,255,.9)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(64, 32);
  g.moveTo(32, 0);
  g.lineTo(32, 64);
  g.stroke();
  return CROSS;
}
const clipDisc = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r * 0.995, 0, TAU);
  ctx.clip();
};
// Punto aleatorio pero estable en el disco (k = índice del evento)
function discPoint(k, seed, x, y, r, side = 0) {
  const a = hash(k * 3.1 + seed) * TAU;
  const d = Math.sqrt(hash(k * 7.7 + seed)) * 0.85;
  let px = Math.cos(a) * d;
  let py = Math.sin(a) * d;
  // side > 0: lado nocturno (abajo-derecha) · side < 0: lado iluminado (arriba-izquierda)
  if (side && (px + py) * side < 0) {
    px = -px;
    py = -py;
  }
  return [x + px * r, y + py * r];
}
// Destello breve que aparece cada `every` s en un punto distinto
function flashes(ctx, x, y, r, rt, seed, alpha, every, col, size, side, n = 1) {
  ctx.globalCompositeOperation = 'lighter';
  for (let j = 0; j < n; j++) {
    const t = rt / every + j * 0.37 + hash(seed + j);
    const k = Math.floor(t);
    const p = t - k;
    if (p > 0.22) continue;
    const [fx, fy] = discPoint(k * 13 + j, seed, x, y, r, side);
    const a = p < 0.04 ? p / 0.04 : 1 - (p - 0.04) / 0.18;
    const flick = 0.6 + 0.4 * Math.sin(rt * 90 + j);
    const s = r * size;
    ctx.globalAlpha = alpha * a * flick;
    ctx.drawImage(glowDisc(col), fx - s, fy - s, s * 2, s * 2);
  }
}
// Aurora: cortina de luz junto al borde del disco, ondulando
function aurora(ctx, x, y, r, rt, alpha, a0, a1, cols) {
  ctx.globalCompositeOperation = 'lighter';
  if (TOUCH_P) {
    // celular: los tres velos, con su mismo vaivén, en un solo trazo
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const wob = Math.sin(rt * 0.9 + i * 1.7);
      const R = r * (0.9 - i * 0.04 + wob * 0.01);
      ctx.moveTo(x + Math.cos(a0 + wob * 0.05) * R, y + Math.sin(a0 + wob * 0.05) * R);
      ctx.arc(x, y, R, a0 + wob * 0.05, a1 + wob * 0.05);
    }
    ctx.globalAlpha = alpha * (0.24 + 0.1 * Math.sin(rt * 1.3));
    ctx.strokeStyle = cols[0];
    ctx.lineWidth = r * 0.036;
    ctx.stroke();
    return;
  }
  for (let i = 0; i < 3; i++) {
    const wob = Math.sin(rt * 0.9 + i * 1.7);
    ctx.globalAlpha = alpha * (0.22 + 0.12 * Math.sin(rt * 1.3 + i * 2.1));
    ctx.strokeStyle = cols[i % cols.length];
    ctx.lineWidth = r * (0.05 - i * 0.012);
    ctx.beginPath();
    ctx.arc(x, y, r * (0.9 - i * 0.04 + wob * 0.01), a0 + wob * 0.05, a1 + wob * 0.05);
    ctx.stroke();
  }
}

// =====================================================================================
//  Tipos de planeta (datos). gen() devuelve las capas en baja resolución;
//  decorate() añade detalles nítidos sobre la superficie; decorateClouds() sobre las nubes.
// =====================================================================================
// Ríos de lava de Ignis: cauces que serpentean entre las mesetas, nítidos a resolución
// completa. Nacen anchos y se afinan; tres pasadas (costra rojo oscuro, lava naranja e hilo
// amarillo). Semilla fija: la superficie y la capa de luces dibujan exactamente los mismos.
function lavaRivers(g, W, H, glow) {
  const rnd = rng(2323);
  const rivers = [];
  for (let k = 0; k < 28; k++) {
    let x = rnd() * W;
    let y = H * (0.18 + rnd() * 0.64);
    let a = rnd() * TAU;
    const pts = [[x, y]];
    const n = 14 + ((rnd() * 22) | 0);
    for (let i = 0; i < n; i++) {
      a += (rnd() - 0.5) * 0.9;
      x += Math.cos(a) * H * 0.012;
      y += Math.sin(a) * H * 0.008;
      pts.push([x, y]);
    }
    rivers.push([pts, 0.8 + rnd() * 1]);
  }
  const passes = glow
    ? [['rgba(234,88,12,.55)', 0.01], ['rgba(253,186,116,.9)', 0.004]]
    : [['rgba(60,10,6,.7)', 0.011], ['rgba(185,40,16,.9)', 0.0065], ['rgba(249,115,22,.95)', 0.0038], ['rgba(254,215,140,.9)', 0.0014]];
  g.lineCap = 'round';
  for (const [col, wd] of passes) {
    g.strokeStyle = col;
    for (const [pts, k] of rivers) {
      for (let i = 1; i < pts.length; i++) {
        g.lineWidth = Math.max(0.7, H * wd * k * (1 - (i / pts.length) * 0.75));
        for (const off of [0, W, -W]) {
          g.beginPath();
          g.moveTo(pts[i - 1][0] + off, pts[i - 1][1]);
          g.lineTo(pts[i][0] + off, pts[i][1]);
          g.stroke();
        }
      }
    }
  }
}

const TYPES = {
  // Planeta hogar: océanos, continentes con desiertos y montañas, casquetes, nubes con un
  // ciclón y luces de ciudades en el lado nocturno
  // Tierra: el MISMO planeta que el emblema de la pantalla de carga (index.html → src-emblem):
  // mismo ruido, mismas coordenadas y misma paleta, así los continentes, océanos, casquetes
  // y nubes son idénticos en la carga, el menú y la partida. Estilo limpio: sin auroras ni
  // ciclón dibujado; solo superficie, nubes, luces de ciudades, brillo del sol y atmósfera.
  terra: {
    atm: '#46aaff', shadow: 0.93, spec: 0.5, tilt: 0.4,
    lights: { color: '#ffd27a', pulse: 0 },
    gen(N, w, h) {
      const E = emblemNoise();
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const DEEP = [8, 30, 92];
      const SHALLOW = [26, 150, 205];
      const SAND = [178, 176, 128]; // arena apagada: costa limpia también a tamaño grande
      const GREEN = [58, 140, 76];
      const FOREST = [28, 92, 56];
      const ROCK = [118, 102, 82];
      const ICE = [236, 246, 255];
      const elev = new Float32Array(w * h);
      const pole = new Float32Array(w * h);
      const pts = new Float32Array(w * h * 3);
      for (let y = 0, i = 0; y < h; y++) {
        const lat = ((y + 0.5) / h - 0.5) * Math.PI;
        const cl = Math.cos(lat);
        const sl = Math.sin(lat);
        for (let x = 0; x < w; x++, i++) {
          const lon = ((x + 0.5) / w) * TAU;
          const px = Math.cos(lon) * cl * 2.2;
          const pz = Math.sin(lon) * cl * 2.2;
          const py = sl * 2.2;
          pts[i * 3] = px;
          pts[i * 3 + 1] = py;
          pts[i * 3 + 2] = pz;
          elev[i] = E.fbm(px + 7, py + 3, pz + 11, 6);
          pole[i] = Math.abs(sl) + (E.fbm(px * 2, py * 2, pz * 2 + 5, 3) - 0.5) * 0.25;
        }
      }
      const SEA = 0.53;
      const surface = paint(w, h, (i) => {
        const e = elev[i];
        const px = pts[i * 3];
        const py = pts[i * 3 + 1];
        const pz = pts[i * 3 + 2];
        let c;
        if (e <= SEA) {
          const k = Math.min(1, Math.max(0, (e - 0.3) / 0.23));
          c = mix(DEEP, SHALLOW, k * k);
          // costa: franja turquesa muy fina (plataforma continental)
          c = mix(c, [60, 186, 214], smooth(SEA - 0.025, SEA, e) * 0.4);
        } else {
          const k = (e - SEA) / 0.2;
          c = k < 0.05 ? mix(SAND, GREEN, k / 0.05) : k < 0.55 ? mix(GREEN, FOREST, (k - 0.05) / 0.5) : mix(FOREST, ROCK, Math.min(1, (k - 0.55) / 0.45));
          const dry = E.fbm(px * 3 + 40, py * 3, pz * 3, 3);
          if (dry > 0.62 && Math.abs(py / 2.2) < 0.5) c = mix(c, [196, 170, 110], Math.min(0.8, (dry - 0.62) * 3));
        }
        const pol = pole[i];
        if (pol > 0.84) c = mix(c, ICE, Math.min(1, (pol - 0.84) * 8));
        return pack(c[0] | 0, c[1] | 0, c[2] | 0);
      });
      const clouds = paint(w, h, (i) => {
        const cn = E.fbm(pts[i * 3] * 1.6 + 30, pts[i * 3 + 1] * 3.2, pts[i * 3 + 2] * 1.6, 5);
        const k = Math.max(0, Math.min(1, (cn - 0.5) * 3.2));
        return pack(250, 252, 255, (k * 0.92 * 255) | 0);
      });
      const lights = paint(w, h, (i) => {
        if (elev[i] <= SEA || pole[i] >= 0.8) return 0;
        const k = smooth(0.56, 0.62, E.fbm(pts[i * 3] * 9, pts[i * 3 + 1] * 9, pts[i * 3 + 2] * 9, 2));
        return pack(255, 205, 120, (k * 255) | 0);
      });
      return { surface, clouds, lights };
    },
  },

  // Nyx: gigante gaseoso con bandas finas y turbulentas, festones, una gran tormenta,
  // óvalos blancos y una capa de bruma alta que gira más rápido que las bandas
  gas: {
    atm: '#d8b4fe', shadow: 0.8, nightRim: 0.5, spec: 0.05, tilt: 0.2,
    ring: { inner: 1.38, outer: 2.35, tilt: 0.3, angle: -0.38, pal: 'ringGas' },
    // relámpagos dentro de las bandas
    fx(ctx, x, y, r, rt, seed, alpha) {
      clipDisc(ctx, x, y, r);
      flashes(ctx, x, y, r, rt, seed, alpha, 1.7, 'rgba(244,214,255,.95)', 0.09, 1, 3);
    },
    // destellos de hielo que recorren el anillo (partículas brillando al sol)
    ringFx(ctx, x, y, r, rt, body, alpha) {
      const { inner, outer, tilt, angle } = body.cfg.ring;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const rr = r * (inner + (outer - inner) * hash(i + 3));
        const a = rt * ringW(rr / r, inner, outer) + hash(i * 5) * TAU;
        const sy = Math.sin(a);
        if (sy < 0 && Math.abs(Math.cos(a) * rr) < r) continue; // detrás del planeta
        const tw = 0.5 + 0.5 * Math.sin(rt * 3 + i * 2.3);
        const s = r * 0.045 * (0.6 + tw);
        ctx.globalAlpha = alpha * tw * 0.9;
        ctx.drawImage(glowDisc('rgba(253,230,138,.9)'), Math.cos(a) * rr - s, sy * rr * tilt - s, s * 2, s * 2);
      }
    },
    gen(N, w, h) {
      const surface = paint(w, h, (i, u, v) => {
        const turb = N.cyl(N.fbm, u, v, 3, 5);
        const fine = N.cyl(N.fbm, u, v, 11, 4);
        const shear = N.cyl(N.fbm, u * 1, v, 6, 3);
        const t1 = 0.5 + 0.5 * Math.sin(v * 46 + turb * 9 + fine * 2.2);
        const t2 = 0.5 + 0.5 * Math.sin(v * 13 + turb * 3 + shear * 2);
        const t3 = 0.5 + 0.5 * Math.sin(v * 90 + fine * 5);
        const k = (t1 * 0.3 + t2 * 0.45 + t3 * 0.1 + fine * 0.15) * (0.45 + 0.55 * Math.sin(v * Math.PI));
        return at(PAL.gas, k);
      });
      const clouds = paint(w, h, (i, u, v) => {
        const c = N.cyl(N.fbm, u * 1, v, 7, 4);
        const streak = 0.5 + 0.5 * Math.sin(v * 70 + c * 6);
        const a = smooth(0.55, 0.8, c) * streak * 0.55;
        return pack(250, 232, 255, (a * 255) | 0);
      });
      return { surface, clouds };
    },
    decorate(g, W, H, rnd) {
      storm(g, W, H, W * 0.32, H * 0.64, W * 0.05, H * 0.055, [[0, 'rgba(255,247,237,.95)'], [0.35, 'rgba(251,191,36,.85)'], [0.7, 'rgba(194,65,12,.6)'], [1, 'rgba(124,45,18,0)']]);
      for (let k = 0; k < 7; k++) {
        const r = W * (0.008 + rnd() * 0.01);
        storm(g, W, H, rnd() * W, H * (0.3 + rnd() * 0.45), r, r * 0.7, [[0, 'rgba(255,255,255,.9)'], [0.6, 'rgba(237,233,254,.5)'], [1, 'rgba(237,233,254,0)']], 1);
      }
    },
  },

  // Ignis: mundo volcánico tipo Ío. Corteza de basalto con relieve real (placas, mesetas y
  // valles sombreados), depósitos de azufre y ceniza clara, costras enfriadas alrededor de
  // la lava, una red FINA de fisuras incandescentes y pocos lagos de lava con placas de
  // costra flotando. La lava ocupa una parte pequeña del disco: de día se lee como un
  // planeta rocoso; el brillo fuerte queda para la cara nocturna (capa de luces).
  // Animación: erupciones que saltan desde el borde y columnas de ceniza que giran.
  lava: {
    atm: '#b4532a', halo: 0.55, shadow: 0.88, nightRim: 0.3, spec: 0.08, tilt: 0.15,
    lights: { color: '#fb923c', pulse: 1 },
    // erupciones: chorros de magma que saltan desde el borde y vuelven a caer
    fx(ctx, x, y, r, rt, seed, alpha) {
      ctx.globalCompositeOperation = 'lighter';
      for (let v = 0; v < 4; v++) {
        const per = 2.6 + hash(v + seed) * 1.6;
        const t = (rt / per + hash(v * 9 + seed)) % 1;
        if (t > 0.6) continue;
        const ang = hash(v * 4.3 + seed) * TAU;
        const bx = x + Math.cos(ang) * r * 0.97;
        const by = y + Math.sin(ang) * r * 0.97;
        for (let k = 0; k < 7; k++) {
          const tt = t - k * 0.025;
          if (tt < 0) continue;
          const h = Math.sin((tt / 0.6) * Math.PI) * r * (0.22 + hash(v + k) * 0.1);
          const side = (hash(v * 7 + k) - 0.5) * r * 0.12 * (tt / 0.6);
          const px = bx + Math.cos(ang) * h - Math.sin(ang) * side;
          const py = by + Math.sin(ang) * h + Math.cos(ang) * side;
          const s = r * (0.05 - k * 0.005);
          ctx.globalAlpha = alpha * (1 - k / 7) * (1 - tt / 0.6) * 0.95;
          ctx.drawImage(glowDisc(k < 2 ? 'rgba(255,237,180,.95)' : 'rgba(249,115,22,.9)'), px - s, py - s, s * 2, s * 2);
        }
      }
    },
    gen(N, w, h) {
      const elev = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 3, 6));
      const crack = field(w, h, (u, v) => N.cyl(N.ridged, u + 0.21, v, 6, 5));
      const fine = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 20, 3));
      const sulf = field(w, h, (u, v) => N.cyl(N.fbm, u + 0.47, v, 5, 4));
      const shade = relief(elev, w, h, 26);
      // cantidad de lava en cada texel (0..1): lagos en las zonas más bajas + fisuras finas
      const lava = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const lake = smooth(0.345, 0.322, elev[i]);
        const fis = smooth(0.8, 0.845, crack[i]) * smooth(0.36, 0.44, elev[i]);
        lava[i] = Math.max(lake, fis);
      }
      const surface = paint(w, h, (i, u, v) => {
        const lat = Math.abs(v - 0.5) * 2;
        const e = elev[i];
        // roca: basalto oscuro en los valles, tonos más claros y pardos en las mesetas
        let c = at(PAL.basalt, Math.max(0, Math.min(1, 0.02 + (e - 0.34) * 1.9 + (fine[i] - 0.5) * 0.4)));
        // depósitos de azufre (ocre) y ceniza clara, sobre todo en latitudes medias
        c = mix32(c, pack(168, 128, 52), smooth(0.66, 0.78, sulf[i]) * 0.4 * (0.5 + lat * 0.5));
        c = mix32(c, pack(150, 132, 118), smooth(0.66, 0.8, fine[i]) * smooth(0.5, 0.7, e) * 0.35);
        // relieve: luz de arriba-izquierda sobre las pendientes
        const s = shade[i];
        c = s > 0 ? mix32(c, pack(196, 160, 132), s * 0.38) : mix32(c, pack(6, 3, 2), -s * 0.8);
        // costra enfriada y ennegrecida alrededor de la lava
        const halo = Math.max(smooth(0.39, 0.345, e), smooth(0.69, 0.765, crack[i]) * smooth(0.36, 0.44, e));
        c = mix32(c, pack(14, 6, 4), halo * 0.7);
        // lava: borde rojo oscuro, cuerpo naranja, núcleo amarillo; en los lagos, placas de
        // costra que flotan (más oscuras) partidas por la red fina
        const k = lava[i];
        if (k > 0) {
          const plate = smooth(0.55, 0.7, fine[i]) * smooth(0.335, 0.315, e) * 0.85;
          const heat = k * (1 - plate);
          c = mix32(c, at(PAL.magma, 0.06 + heat * 0.5 + smooth(0.9, 1, k) * heat * 0.14), Math.min(1, k * 1.15) * (1 - plate * 0.75));
        }
        return c;
      });
      const lights = paint(w, h, (i) => {
        const k = lava[i];
        const g = Math.max(k, Math.max(smooth(0.39, 0.345, elev[i]), smooth(0.69, 0.765, crack[i]) * smooth(0.36, 0.44, elev[i])) * 0.28);
        const c = at(PAL.magma, 0.2 + k * 0.75);
        return ((((g * 255) | 0) << 24) | (c & 0xffffff)) >>> 0;
      });
      const clouds = paint(w, h, (i, u, v) => {
        const c = N.cyl(N.fbm, u + 0.5, v, 6, 5);
        const a = smooth(0.56, 0.7, c) * 0.38;
        const col = at(PAL.ash, c);
        return ((((a * 255) | 0) << 24) | (col & 0xffffff)) >>> 0;
      });
      return { surface, lights, clouds };
    },
    decorate(g, W, H, rnd) {
      // Volcanes en escudo: cono con ladera iluminada, sombra al otro lado y caldera
      // incandescente pequeña en la cima (la luz de la escena viene de arriba-izquierda)
      for (let k = 0; k < 7; k++) {
        const r = H * (k < 2 ? 0.05 + rnd() * 0.02 : 0.018 + rnd() * 0.018);
        const x = rnd() * W;
        const y = H * (0.22 + rnd() * 0.56);
        wrapDraw(W, x, (xx) => {
          const cone = g.createRadialGradient(xx - r * 0.3, y - r * 0.3, 0, xx, y, r);
          cone.addColorStop(0, 'rgba(150,118,96,.55)');
          cone.addColorStop(0.55, 'rgba(70,46,34,.45)');
          cone.addColorStop(1, 'rgba(20,10,6,0)');
          g.fillStyle = cone;
          g.beginPath();
          g.arc(xx, y, r, 0, TAU);
          g.fill();
          // flujos de lava que bajan por la ladera
          g.lineCap = 'round';
          for (let f = 0; f < 3; f++) {
            const a = rnd() * TAU;
            const len = r * (0.6 + rnd() * 0.5);
            g.strokeStyle = 'rgba(127,29,29,.75)';
            g.lineWidth = Math.max(1, r * 0.09);
            g.beginPath();
            g.moveTo(xx, y);
            g.quadraticCurveTo(xx + Math.cos(a + 0.4) * len * 0.5, y + Math.sin(a + 0.4) * len * 0.5, xx + Math.cos(a) * len, y + Math.sin(a) * len);
            g.stroke();
            g.strokeStyle = 'rgba(251,146,60,.85)';
            g.lineWidth = Math.max(0.6, r * 0.035);
            g.stroke();
          }
          const cal = g.createRadialGradient(xx, y, 0, xx, y, r * 0.22);
          cal.addColorStop(0, 'rgba(255,240,200,1)');
          cal.addColorStop(0.45, 'rgba(249,115,22,.95)');
          cal.addColorStop(1, 'rgba(60,12,6,.9)');
          g.fillStyle = cal;
          g.beginPath();
          g.arc(xx, y, r * 0.22, 0, TAU);
          g.fill();
          g.strokeStyle = 'rgba(214,180,150,.45)';
          g.lineWidth = Math.max(1, r * 0.04);
          g.beginPath();
          g.arc(xx, y, r * 0.25, Math.PI * 0.95, Math.PI * 1.7);
          g.stroke();
        });
      }
      lavaRivers(g, W, H, false);
      // cráteres viejos medio cubiertos de ceniza
      craters(g, W, H, rnd, 22, 0.022, 0);
    },
    // los mismos ríos brillan en la cara nocturna
    decorateLights(g, W, H) {
      lavaRivers(g, W, H, true);
    },
  },

  // Glacia: luna helada tipo Europa con anillo propio. Corteza de placas de hielo azul con
  // relieve sombreado, zonas turquesa y cuencas de hielo viejo más oscuras, crestas dobles
  // (surco azul profundo con borde blanco), grietas curvas en arcos encadenados, terreno
  // caótico de bloques, casquetes polares de escarcha, depósitos cian de criovulcanismo
  // (brillan en la cara nocturna) y una bruma muy fina. Animación: destellos de cristales al sol, géiseres de hielo que brotan
  // del borde y un anillo de hielo que gira (barrido de luz, grumos brillantes y una lunita
  // pastora que pasa por delante y por detrás).
  ice: {
    atm: '#9fdcff', shadow: 0.9, nightRim: 0.35, spec: 0.45, tilt: 0.45,
    lights: { color: '#7dd3fc', pulse: 0.5 },
    // anillo de escarcha fino y tenue (tipo anillo E de Saturno): lo alimentan los géiseres.
    // Fino a propósito: el anillo grande y macizo es la seña de Nyx
    ring: { inner: 1.5, outer: 2.15, tilt: 0.3, angle: 0.34, pal: 'ringFrost', shadow: 0.55, frost: true, alpha: 0.6 },
    moons: [{ orbit: 2.55, tilt: 0.3, angle: 0.34, period: 26, size: 0.09, col: ['#f1f5f9', '#64748b'], ph: 1.2 }],
    ext: 2.65,
    fx(ctx, x, y, r, rt, seed, alpha) {
      ctx.globalCompositeOperation = 'lighter';
      // géiseres: penachos de cristales que salen del borde, suben y se dispersan
      for (let v = 0; v < 3; v++) {
        const per = 3.4 + hash(v + seed) * 1.8;
        const t = (rt / per + hash(v * 9 + seed)) % 1;
        if (t > 0.7) continue;
        const ang = -2.2 + hash(v * 4.3 + seed) * 2.6; // lado iluminado / arriba
        const bx = x + Math.cos(ang) * r * 0.98;
        const by = y + Math.sin(ang) * r * 0.98;
        for (let k = 0; k < 9; k++) {
          const tt = t - k * 0.03;
          if (tt < 0) continue;
          const h = (tt / 0.7) ** 0.6 * r * (0.32 + hash(v + k) * 0.12);
          const side = (hash(v * 7 + k) - 0.5) * r * 0.2 * (tt / 0.7);
          const px = bx + Math.cos(ang) * h - Math.sin(ang) * side;
          const py = by + Math.sin(ang) * h + Math.cos(ang) * side;
          const s = r * (0.045 + (tt / 0.7) * 0.05);
          ctx.globalAlpha = alpha * (1 - tt / 0.7) * 0.75;
          ctx.drawImage(glowDisc(k < 2 ? 'rgba(255,255,255,.95)' : 'rgba(186,230,253,.85)'), px - s, py - s, s * 2, s * 2);
        }
      }
      // destellos de cristales de hielo en el lado iluminado
      // (la estrella de 4 puntas va horneada: 1 drawImage en vez de 10 órdenes de trazo)
      const sp = sparkle4();
      for (let i = 0; i < 7; i++) {
        const tw = Math.max(0, Math.sin(rt * (1.4 + hash(i) * 1.2) + i * 2.4));
        if (tw < 0.05) continue;
        const [px, py] = discPoint(i + 40, seed, x, y, r * 0.85, -1);
        const s = r * 0.09 * tw;
        ctx.globalAlpha = alpha * tw;
        ctx.drawImage(sp, px - s, py - s, s * 2, s * 2);
      }
    },
    // anillo de escarcha vivo: un barrido de luz suave que da la vuelta, cristales que lo
    // recorren centelleando (el borde interior más rápido, 3.ª ley de Kepler) y partículas de
    // los géiseres que nacen en el borde interior y derivan hacia fuera mientras orbitan.
    // Detrás del planeta, el disco las tapa.
    ringFx(ctx, x, y, r, rt, body, alpha) {
      const { inner, outer, tilt, angle } = body.cfg.ring;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      // barrido de luz sobre el anillito brillante
      const core = inner + (outer - inner) * 0.21;
      for (let k = 0; k < 2; k++) {
        const a0 = rt * ringW(core, inner, outer) + k * Math.PI;
        const front = Math.sin(a0 + 0.2) > 0;
        ctx.save();
        if (!front) {
          ctx.beginPath();
          ctx.rect(-r * 3, -r * 3, r * 6, r * 6);
          ctx.arc(0, 0, r * 0.99, 0, TAU, true);
          ctx.clip();
        }
        ctx.scale(1, tilt);
        ctx.globalAlpha = alpha * (front ? 0.3 : 0.14);
        ctx.strokeStyle = 'rgba(230,246,255,.7)';
        ctx.lineWidth = r * (outer - inner) * 0.22;
        ctx.beginPath();
        ctx.arc(0, 0, r * core, a0, a0 + 0.5);
        ctx.stroke();
        ctx.restore();
      }
      // cristales que orbitan y centellean (más en el anillito brillante)
      for (let i = 0; i < 16; i++) {
        const h = hash(i * 2.3 + 9);
        const tt = i % 3 ? 0.1 + h * 0.25 : 0.1 + h * 0.85;
        const rr = r * (inner + (outer - inner) * tt);
        const a = rt * ringW(rr / r, inner, outer) + hash(i * 4.1) * TAU;
        const sx = Math.cos(a) * rr;
        const sa = Math.sin(a);
        if (sa < 0 && Math.abs(sx) < r) continue;
        const tw = Math.max(0, Math.sin(rt * (1.6 + hash(i) * 1.4) + i * 1.7));
        if (tw < 0.05) continue;
        const s = r * 0.032 * (0.5 + tw * 0.8);
        const al = tw * (sa < 0 ? 0.45 : 0.9);
        // celular: puntos de 1–3 px, agrupados por brillo (3 rellenos en vez de una orden cada uno)
        if (TOUCH_HOME && s < 4) RING_PTS[Math.min(2, (al * 3.3) | 0)].push(sx, sa * rr * tilt, s * 0.55);
        else {
          ctx.globalAlpha = alpha * al;
          ctx.drawImage(glowDisc('rgba(230,246,255,.95)'), sx - s, sa * rr * tilt - s, s * 2, s * 2);
        }
        // los más brillantes dan un destello en cruz
        if (tw > 0.9 && i % 4 === 0) {
          const L2 = s * 2.4 * (tw - 0.9) * 10;
          ctx.globalAlpha = alpha * (tw - 0.9) * 8 * (sa < 0 ? 0.4 : 0.8);
          ctx.drawImage(crossFlare(), sx - L2, sa * rr * tilt - L2 * 0.6, L2 * 2, L2 * 1.2);
        }
      }
      // hielo de los géiseres: nace junto al borde interior y deriva hacia fuera orbitando
      for (let i = 0; i < 10; i++) {
        const per = 16 + hash(i * 3.7) * 10;
        const ph = (rt / per + hash(i * 1.9 + 4)) % 1;
        const rr = r * (inner + 0.04 + (outer - inner - 0.08) * ph ** 0.8);
        const a = hash(i * 6.1) * TAU + rt * ringW(rr / r, inner, outer) * 1.1;
        const sx = Math.cos(a) * rr;
        const sa = Math.sin(a);
        if (sa < 0 && Math.abs(sx) < r) continue;
        const s = r * 0.022 * (1 - ph * 0.5);
        const al = Math.sin(ph * Math.PI) * (sa < 0 ? 0.35 : 0.7);
        if (TOUCH_HOME && s < 4) {
          RING_PTS[Math.min(2, (al * 3.3) | 0)].push(sx, sa * rr * tilt, s * 0.55);
          continue;
        }
        ctx.globalAlpha = alpha * al;
        ctx.drawImage(glowDisc('rgba(186,230,253,.9)'), sx - s, sa * rr * tilt - s, s * 2, s * 2);
      }
      flushRing(ctx, alpha, 'rgb(236,248,255)');
    },
    gen(N, w, h) {
      const plates = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 3, 6));
      const ridges = field(w, h, (u, v) => N.cyl(N.ridged, u, v, 7, 5));
      const chaos = field(w, h, (u, v) => N.cyl(N.fbm, u + 0.37, v, 14, 3));
      const tint = field(w, h, (u, v) => N.cyl(N.fbm, u + 0.55, v, 4, 4));
      const shade = relief(plates, w, h, 24);
      const surface = paint(w, h, (i, u, v) => {
        const lat = Math.abs(v - 0.5) * 2;
        const p = plates[i];
        let k = 0.12 + (p - 0.35) * 2.1 + lat * 0.16;
        // cuencas de hielo viejo, liso y denso: más oscuras
        k -= smooth(0.42, 0.37, p) * 0.18;
        // terreno caótico (zonas altas): bloques claros y oscuros mezclados
        const ch = smooth(0.55, 0.6, p);
        k += (chaos[i] - 0.5) * 0.55 * ch;
        let c = at(PAL.ice, Math.max(0, Math.min(1, k)));
        // regiones turquesa (hielo con sales) y azul marino en las cuencas
        c = mix32(c, pack(92, 200, 214), smooth(0.56, 0.68, tint[i]) * 0.3);
        c = mix32(c, pack(14, 40, 92), smooth(0.4, 0.36, p) * 0.25);
        // relieve de las placas: luz de arriba-izquierda
        const sh = shade[i];
        c = sh > 0 ? mix32(c, pack(245, 252, 255), sh * 0.4) : mix32(c, pack(8, 26, 64), -sh * 0.55);
        // crestas dobles: borde blanco a los lados y surco azul profundo en el centro
        const rg = ridges[i];
        c = mix32(c, pack(240, 250, 255), smooth(0.79, 0.825, rg) * smooth(0.87, 0.84, rg) * 0.55);
        c = mix32(c, pack(26, 84, 150), smooth(0.84, 0.87, rg) * 0.5);
        // casquetes de escarcha
        if (lat > 0.8) c = mix32(c, pack(250, 253, 255), smooth(0.8, 0.93, lat + (chaos[i] - 0.5) * 0.1));
        return c;
      });
      const clouds = paint(w, h, (i, u, v) => {
        const c = N.cyl(N.fbm, u, v, 6, 5);
        const streak = 0.5 + 0.5 * Math.sin(v * 40 + c * 8);
        return pack(236, 248, 255, (smooth(0.62, 0.86, c) * streak * 110) | 0);
      });
      // depósitos de criovulcanismo en las crestas: brillo cian tenue en la cara nocturna
      const lights = paint(w, h, (i) => {
        const k = smooth(0.79, 0.85, ridges[i]) * smooth(0.45, 0.62, chaos[i]);
        return pack(120, 220, 255, (k * 170) | 0);
      });
      return { surface, clouds, lights };
    },
    decorate(g, W, H, rnd) {
      // grietas curvas en arcos encadenados (como las cicloides de Europa): halo azul suave,
      // borde blanco y surco azul profundo
      const cracks = [];
      for (let k = 0; k < 14; k++) {
        let x = rnd() * W;
        let y = H * (0.18 + rnd() * 0.64);
        let a = (rnd() - 0.5) * 2.2 + (rnd() < 0.5 ? 0 : Math.PI);
        const segs = [];
        const n = 2 + ((rnd() * 4) | 0);
        let bend = rnd() < 0.5 ? -1 : 1;
        for (let i = 0; i < n; i++) {
          const len = H * (0.11 + rnd() * 0.08);
          const ex = x + Math.cos(a) * len;
          const ey = y + Math.sin(a) * len * 0.55;
          const mx = (x + ex) / 2 - Math.sin(a) * len * 0.22 * bend;
          const my = (y + ey) / 2 + Math.cos(a) * len * 0.12 * bend;
          segs.push([x, y, mx, my, ex, ey]);
          x = ex;
          y = ey;
          a += (rnd() - 0.5) * 0.7;
          bend = -bend; // cúspide: el siguiente arco curva al otro lado
        }
        cracks.push([segs, 0.9 + rnd() * 0.8]);
      }
      g.lineCap = 'round';
      for (const [col, wd] of [['rgba(30,90,160,.3)', 0.011], ['rgba(240,250,255,.7)', 0.005], ['rgba(16,62,128,.8)', 0.0021]]) {
        g.strokeStyle = col;
        for (const [segs, k] of cracks) {
          g.lineWidth = Math.max(0.7, H * wd * k);
          for (const off of [0, W, -W]) {
            g.beginPath();
            for (const [x0, y0, mx, my, ex, ey] of segs) {
              g.moveTo(x0 + off, y0);
              g.quadraticCurveTo(mx + off, my, ex + off, ey);
            }
            g.stroke();
          }
        }
      }
      // fracturas finas muy tenues
      lineae(g, W, H, rnd, 8, 'rgba(255,255,255,.22)', 0.0016);
      craters(g, W, H, rnd, 8, 0.018, 1);
      // manchas de depósitos cian alrededor de algunas grietas
      for (let k = 0; k < 7; k++) {
        const x = rnd() * W;
        const y = H * (0.25 + rnd() * 0.5);
        const r = H * (0.02 + rnd() * 0.03);
        wrapDraw(W, x, (xx) => {
          const gr = g.createRadialGradient(xx, y, 0, xx, y, r);
          gr.addColorStop(0, 'rgba(165,243,252,.45)');
          gr.addColorStop(1, 'rgba(165,243,252,0)');
          g.fillStyle = gr;
          g.fillRect(xx - r, y - r, r * 2, r * 2);
        });
      }
    },
  },

  // Vex: mundo tóxico con relieve. Continentes de lodo oliva y roca mostaza con sierras
  // sombreadas, manchas oscuras de líquenes, mares ácidos con profundidad (verde botella
  // en el fondo, lima en las orillas) y costras de azufre en la costa. Nubes amarillentas en
  // bandas con remolinos y un ciclón. Los mares solo resplandecen en la cara nocturna
  // (capa de luces): de día se lee como un planeta, no como una bola brillante.
  // Animación: rayos verdosos dentro de las nubes.
  toxic: {
    atm: '#8fbf45', halo: 0.55, shadow: 0.9, nightRim: 0.35, spec: 0.3, tilt: 0.25,
    lights: { color: '#bef264', pulse: 0.6 },
    // rayos verdosos dentro de las nubes tóxicas
    fx(ctx, x, y, r, rt, seed, alpha) {
      clipDisc(ctx, x, y, r);
      flashes(ctx, x, y, r, rt, seed, alpha, 1.4, 'rgba(217,249,157,.95)', 0.11, 0, 2);
    },
    gen(N, w, h) {
      const SEA = 0.47;
      const elev = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 3, 6));
      const ridge = field(w, h, (u, v) => N.cyl(N.ridged, u + 0.13, v, 5, 5));
      const moss = field(w, h, (u, v) => N.cyl(N.fbm, u + 0.71, v, 7, 4));
      const fine = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 18, 3));
      // relieve: suelo + sierras (las crestas solo levantan tierra firme)
      const height = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) height[i] = elev[i] + smooth(0.7, 0.86, ridge[i]) * 0.05 * smooth(SEA, SEA + 0.03, elev[i]);
      const shade = relief(height, w, h, 30);
      const surface = paint(w, h, (i, u, v) => {
        const e = elev[i];
        const lat = Math.abs(v - 0.5) * 2;
        let c;
        if (e < SEA) {
          // mar ácido: más oscuro y verdoso cuanto más hondo, lima cerca de la orilla
          const depth = smooth(SEA, SEA - 0.075, e);
          c = at(PAL.acidSea, 1 - depth);
          c = mix32(c, pack(12, 40, 26), smooth(0.5, 0.68, fine[i]) * depth * 0.3);
        } else {
          const k = (e - SEA) / 0.14 + (fine[i] - 0.5) * 0.3;
          c = at(PAL.toxicLand, Math.max(0, Math.min(1, k)));
          // líquenes y fango oscuros en las tierras bajas y húmedas
          c = mix32(c, pack(22, 48, 32), smooth(0.48, 0.62, moss[i]) * smooth(SEA + 0.1, SEA + 0.01, e) * 0.75);
          // sierras de roca clara
          c = mix32(c, pack(150, 142, 104), smooth(0.72, 0.84, ridge[i]) * 0.45);
          // costra de azufre en la costa
          c = mix32(c, pack(214, 204, 96), smooth(SEA + 0.012, SEA, e) * 0.7);
          const s = shade[i];
          c = s > 0 ? mix32(c, pack(232, 230, 180), s * 0.45) : mix32(c, pack(4, 8, 4), -s * 0.7);
        }
        // bruma polar pálida
        c = mix32(c, pack(206, 214, 150), smooth(0.8, 0.95, lat) * 0.55);
        return c;
      });
      const lights = paint(w, h, (i) => {
        const e = elev[i];
        const sea = smooth(SEA + 0.005, SEA - 0.02, e);
        const shore = smooth(SEA - 0.02, SEA, e) * smooth(SEA + 0.01, SEA, e);
        const vents = smooth(0.8, 0.88, ridge[i]) * smooth(SEA, SEA + 0.03, e);
        const k = Math.min(1, sea * 0.35 + shore * 0.7 + vents * 0.8);
        return pack(190, 242, 100, (k * 255) | 0);
      });
      const clouds = paint(w, h, (i, u, v) => {
        const c = N.cyl(N.fbm, u + 0.2, v, 5, 5);
        const swirl = 0.5 + 0.5 * Math.sin(v * 22 + c * 9);
        const a = smooth(0.5, 0.63, c) * (0.4 + 0.6 * swirl) * 0.5;
        return pack(222, 226, 150, (a * 255) | 0);
      });
      return { surface, lights, clouds };
    },
    decorate(g, W, H, rnd) {
      // lagos ácidos en cráteres: anillo de roca clara, agua verde con brillo en el centro
      for (let k = 0; k < 6; k++) {
        const r = H * (0.012 + rnd() * 0.016);
        const x = rnd() * W;
        const y = H * (0.28 + rnd() * 0.44);
        wrapDraw(W, x, (xx) => {
          const gr = g.createRadialGradient(xx, y, 0, xx, y, r);
          gr.addColorStop(0, 'rgba(210,245,120,.9)');
          gr.addColorStop(0.55, 'rgba(70,140,40,.9)');
          gr.addColorStop(0.85, 'rgba(24,60,30,.9)');
          gr.addColorStop(1, 'rgba(24,60,30,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(xx, y, r, 0, TAU);
          g.fill();
          g.lineWidth = Math.max(1, r * 0.18);
          g.strokeStyle = 'rgba(200,190,130,.45)';
          g.beginPath();
          g.arc(xx, y, r * 1.05, Math.PI * 0.9, Math.PI * 1.7);
          g.stroke();
          g.strokeStyle = 'rgba(0,0,0,.35)';
          g.beginPath();
          g.arc(xx, y, r * 1.05, Math.PI * 1.9, Math.PI * 2.7);
          g.stroke();
        });
      }
      craters(g, W, H, rnd, 14, 0.018, 0);
    },
    decorateClouds(g, W, H) {
      // ciclón tóxico: brazos en espiral alrededor de un ojo oscuro
      storm(g, W, H, W * 0.62, H * 0.4, W * 0.045, H * 0.06, [[0, 'rgba(40,60,20,.55)'], [0.25, 'rgba(236,240,170,.85)'], [0.6, 'rgba(210,220,130,.5)'], [1, 'rgba(210,220,130,0)']], 3);
    },
  },

  // Selene: luna gris con mares oscuros, cráteres grandes con rayos y muchos pequeños
  moon: {
    atm: null, shadow: 0.96, spec: 0.04, tilt: 0.1,
    // impactos de micrometeoritos: destello con onda en el lado oscuro
    fx(ctx, x, y, r, rt, seed, alpha) {
      const t = rt / 3.6;
      const k = Math.floor(t);
      const p = t - k;
      if (p > 0.3) return;
      const [px, py] = discPoint(k, seed, x, y, r * 0.8, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * (1 - p / 0.3);
      const s = r * 0.12 * (1 - p / 0.3);
      ctx.drawImage(glowDisc('rgba(255,237,213,.9)'), px - s, py - s, s * 2, s * 2);
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = r * 0.012;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.04 + (p / 0.3) * r * 0.12, 0, TAU);
      ctx.stroke();
    },
    gen(N, w, h) {
      const surface = paint(w, h, (i, u, v) => {
        const b = N.cyl(N.fbm, u, v, 4, 7);
        const maria = smooth(0.46, 0.36, N.cyl(N.fbm, u + 0.2, v, 1.6, 3));
        return at(PAL.rock, b * (1 - maria * 0.45));
      });
      return { surface };
    },
    decorate(g, W, H, rnd) {
      craters(g, W, H, rnd, 130, 0.06, 4);
    },
  },

  // Kora (solo en partida): desierto rojo con dunas, cañones, casquete polar y
  // tormentas de polvo que recorren el ecuador
  desert: {
    // Kora: mundo desértico rojo tipo Marte, con relieve real. Regiones oscuras de basalto
    // y llanuras de polvo claro, un gran sistema de cañones, volcanes en escudo con su
    // caldera, campos de cráteres con eyecta, dunas, un casquete polar con surcos en
    // espiral y bruma de polvo. Animación: tormentas de polvo que avanzan por el lado
    // iluminado, rayos secos dentro de ellas y Fobia, una lunita que lo orbita.
    atm: '#f5a66a', shadow: 0.9, nightRim: 0.3, spec: 0.06, tilt: 0.3,
    moons: [{ orbit: 1.75, tilt: 0.28, angle: -0.3, period: 30, size: 0.13, col: ['#d6c3b0', '#5b4636'], ph: 0.8 }],
    ext: 1.9,
    fx(ctx, x, y, r, rt, seed, alpha) {
      ctx.save();
      clipDisc(ctx, x, y, r);
      // frente de tormenta de polvo que cruza el disco despacio
      ctx.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 2; k++) {
        const t = (rt * 0.018 + k * 0.5 + hash(seed + k)) % 1;
        const fx = x + (t * 2.6 - 1.3) * r;
        const fy = y + (hash(seed * 3 + k) - 0.5) * r * 0.9;
        const s = r * (0.45 + 0.15 * Math.sin(rt * 0.4 + k));
        ctx.globalAlpha = alpha * 0.35 * Math.sin(t * Math.PI);
        ctx.drawImage(glowDisc('rgba(236,170,110,.75)'), fx - s * 1.4, fy - s * 0.55, s * 2.8, s * 1.1);
      }
      flashes(ctx, x, y, r, rt, seed, alpha, 2.6, 'rgba(254,215,170,.9)', 0.07, 1, 2);
      ctx.restore();
    },
    gen(N, w, h) {
      const e = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 3, 6));
      const dark = field(w, h, (u, v) => N.cyl(N.fbm, u + 0.6, v, 5, 5));
      const can = field(w, h, (u, v) => N.cyl(N.ridged, u + 0.3, v, 5, 5));
      const fine = field(w, h, (u, v) => N.cyl(N.fbm, u, v, 22, 3));
      const surface = paint(w, h, (i, u, v) => {
        const lat = Math.abs(v - 0.5) * 2;
        // casquete polar con surcos en espiral
        const cap = 0.86 + (e[i] - 0.5) * 0.08;
        if (lat > cap) {
          const sp = 0.5 + 0.5 * Math.sin(u * TAU * 3 + lat * 40);
          return mix32(pack(250, 240, 232), pack(196, 150, 120), smooth(0.75, 1, sp) * 0.5 * smooth(cap, cap + 0.06, lat));
        }
        let k = 0.55 + (e[i] - 0.5) * 2 + (fine[i] - 0.5) * 0.45;
        // regiones oscuras de basalto (albedo bajo) y llanuras de polvo claras
        k -= smooth(0.5, 0.6, dark[i]) * 0.38;
        k += smooth(0.45, 0.36, dark[i]) * 0.14;
        let c = at(PAL.mars, Math.max(0, Math.min(1, k)));
        // dunas finas en las zonas oscuras
        const dunes = 0.5 + 0.5 * Math.sin(u * 220 + v * 70 + e[i] * 50);
        c = mix32(c, pack(60, 22, 12), dunes * smooth(0.55, 0.65, dark[i]) * 0.2);
        // cañones: grietas profundas con borde claro
        c = mix32(c, pack(255, 214, 170), smooth(0.74, 0.8, can[i]) * smooth(0.9, 0.82, can[i]) * 0.25);
        c = mix32(c, pack(42, 14, 8), smooth(0.82, 0.95, can[i]) * 0.85);
        // escarcha en latitudes altas
        c = mix32(c, pack(240, 228, 220), smooth(0.7, 0.86, lat) * smooth(0.55, 0.75, fine[i]) * 0.5);
        return c;
      });
      const clouds = paint(w, h, (i, u, v) => {
        const c = N.cyl(N.fbm, u, v, 4, 4);
        const eq = 1 - Math.abs(v - 0.5) * 2.2;
        return pack(240, 176, 120, (smooth(0.58, 0.82, c) * Math.max(0, eq) * 120) | 0);
      });
      return { surface, clouds };
    },
    decorate(g, W, H, rnd) {
      // gran sistema de cañones (Valles): cauce ancho y oscuro con borde iluminado y
      // ramales; termina en una zona de caos al este
      const r2 = rng(77);
      const pts = [];
      let x = W * 0.08;
      let y = H * 0.55;
      for (let k = 0; k < 34; k++) {
        pts.push([x, y]);
        x += W * 0.011;
        y += (r2() - 0.55) * H * 0.016;
      }
      const branches = [];
      for (let b = 0; b < 5; b++) {
        const [bx, by] = pts[4 + ((r2() * 26) | 0)];
        const br = [[bx, by]];
        let xx = bx;
        let yy = by;
        const dir = r2() < 0.5 ? -1 : 1;
        for (let k = 0; k < 6; k++) {
          xx += W * 0.006;
          yy += dir * H * (0.008 + r2() * 0.008);
          br.push([xx, yy]);
        }
        branches.push(br);
      }
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const [col, wd] of [['rgba(255,215,170,.28)', 0.05], ['rgba(70,22,10,.85)', 0.034], ['rgba(26,8,4,.9)', 0.016]]) {
        g.strokeStyle = col;
        for (const [line, k] of [[pts, 1], ...branches.map((b) => [b, 0.5])]) {
          g.lineWidth = H * wd * k;
          g.beginPath();
          line.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
          g.stroke();
        }
      }
      // zona de caos al final del cañón
      const [ex, ey] = pts[pts.length - 1];
      for (let k = 0; k < 14; k++) {
        g.fillStyle = k % 2 ? 'rgba(40,12,6,.6)' : 'rgba(230,170,120,.3)';
        g.beginPath();
        g.arc(ex + (r2() - 0.3) * H * 0.08, ey + (r2() - 0.5) * H * 0.06, H * (0.004 + r2() * 0.008), 0, TAU);
        g.fill();
      }
      // volcanes en escudo: cono suave con caldera y sombra
      for (let k = 0; k < 4; k++) {
        const x = W * (0.55 + rnd() * 0.35);
        const y = H * (0.32 + rnd() * 0.3);
        const r = H * (k === 0 ? 0.075 : 0.03 + rnd() * 0.02);
        wrapDraw(W, x, (xx) => {
          const gr = g.createRadialGradient(xx - r * 0.25, y - r * 0.25, 0, xx, y, r);
          gr.addColorStop(0, 'rgba(240,190,140,.55)');
          gr.addColorStop(0.6, 'rgba(160,80,40,.35)');
          gr.addColorStop(1, 'rgba(60,20,10,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(xx, y, r, 0, TAU);
          g.fill();
          g.fillStyle = 'rgba(40,14,8,.7)';
          g.beginPath();
          g.arc(xx, y, r * 0.18, 0, TAU);
          g.fill();
          g.strokeStyle = 'rgba(255,220,180,.35)';
          g.lineWidth = Math.max(1, r * 0.05);
          g.beginPath();
          g.arc(xx, y, r * 0.2, Math.PI * 0.9, Math.PI * 1.7);
          g.stroke();
        });
      }
      craters(g, W, H, rnd, 40, 0.032, 4);
    },
  },

  // Aurelia (solo en partida): gigante de hielo turquesa con bandas suaves, una mancha
  // oscura y un anillo fino de hielo
  icegiant: {
    atm: '#67e8f9', shadow: 0.82, nightRim: 0.4, spec: 0.035, tilt: 0.45,
    // aurora polar turquesa
    fx(ctx, x, y, r, rt, seed, alpha) {
      // la aurora va a ≤ 0,935 r del centro: dentro del disco, sin recorte
      aurora(ctx, x, y, r, rt, alpha, -2.4, -1.4, ['rgba(103,232,249,.9)', 'rgba(167,243,208,.8)']);
    },
    ring: { inner: 1.5, outer: 2.05, tilt: 0.26, angle: 0.42, pal: 'ringIce', thin: true, shadow: 0.35 },
    // el anillo gira: grumos de hielo que lo recorren (se esconden tras el planeta) y
    // un brillo que barre las bandas
    ringFx(ctx, x, y, r, rt, body, alpha) {
      const { inner, outer, tilt, angle } = body.cfg.ring;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      // barrido de luz que da la vuelta al anillo
      const sw = rt * RING_W;
      ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) {
        const a0 = sw + k * Math.PI;
        const front = Math.sin(a0 + 0.19) > 0;
        ctx.save();
        if (!front) {
          // por detrás: el planeta lo tapa
          ctx.beginPath();
          ctx.rect(-r * 3, -r * 3, r * 6, r * 6);
          ctx.arc(0, 0, r * 0.99, 0, TAU, true);
          ctx.clip();
        }
        ctx.scale(1, tilt);
        ctx.globalAlpha = alpha * (front ? 0.5 : 0.25);
        ctx.strokeStyle = 'rgba(224,242,254,.55)';
        ctx.lineWidth = r * (outer - inner) * 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, r * (inner + outer) / 2, a0, a0 + 0.38);
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < 16; i++) {
        const rr = r * (inner + 0.05 + (outer - inner - 0.1) * hash(i * 1.7 + 4));
        const a = rt * ringW(rr / r, inner, outer) + hash(i * 5.3) * TAU; // interior más rápido (Kepler)
        const sx = Math.cos(a) * rr;
        const sy = Math.sin(a) * rr * tilt;
        if (Math.sin(a) < 0 && Math.abs(sx) < r) continue; // detrás del planeta
        const tw = 0.55 + 0.45 * Math.sin(rt * 2.4 + i * 1.9);
        const s = r * 0.04 * (0.6 + tw * 0.7);
        const al = tw * (Math.sin(a) < 0 ? 0.55 : 0.95);
        if (TOUCH_HOME && s < 4) {
          RING_PTS[Math.min(2, (al * 3.3) | 0)].push(sx, sy, s * 0.55);
          continue;
        }
        ctx.globalAlpha = alpha * al;
        ctx.drawImage(glowDisc('rgba(186,230,253,.95)'), sx - s, sy - s, s * 2, s * 2);
      }
      flushRing(ctx, alpha, 'rgb(214,240,254)');
    },
    // Atmósfera tipo Neptuno: zonas y cinturones de anchos distintos con festones en sus
    // bordes, corrientes en chorro con cizalla, vetas finas estiradas por el viento, collar
    // oscuro en latitudes medias y bruma polar clara. Nubes altas de metano: cirros blancos
    // largos y finos. Encima, la Gran Mancha Oscura con su nube compañera y óvalos menores.
    gen(N, w, h) {
      const surface = paint(w, h, (i, u, v) => {
        const lat = Math.abs(v - 0.5) * 2;
        const turb = N.cyl(N.fbm, u, v, 3, 5);
        const shear = N.cyl(N.fbm, u, v * 2.2, 5, 3);
        const fine = N.cyl(N.fbm, u, v * 4, 9, 4); // vetas estiradas en longitud
        // festones: el límite de cada banda ondula con la longitud
        const vw = v + Math.sin(u * TAU * 7 + v * 31) * 0.006 * (0.5 + turb) + (shear - 0.5) * 0.02;
        const zones = 0.5 + 0.24 * Math.sin(vw * 15 + turb * 1.8) + 0.15 * Math.sin(vw * 38 + shear * 2.6) + 0.08 * Math.sin(vw * 91 + fine * 4);
        const collar = smooth(0.08, 0, Math.abs(lat - 0.58)) * 0.18; // collar oscuro
        const haze = smooth(0.66, 0.95, lat) * 0.3; // bruma polar clara
        const equ = smooth(0.18, 0, lat) * 0.08; // cinturón ecuatorial algo más claro
        const k = zones * 0.62 + fine * 0.26 + equ + haze - collar + 0.06;
        return at(PAL.icegiant, Math.max(0, Math.min(1, k)));
      });
      const clouds = paint(w, h, (i, u, v) => {
        const lat = (v - 0.5) * 2;
        const c = N.cyl(N.fbm, u, v * 5, 6, 4); // cirros muy estirados
        const lane = smooth(0.14, 0, Math.abs(Math.abs(lat) - 0.34)) + smooth(0.08, 0, Math.abs(lat + 0.12)) * 0.6;
        const a = smooth(0.58, 0.8, c) * Math.min(1, lane) * 0.85;
        return pack(244, 253, 255, (a * 255) | 0);
      });
      return { surface, clouds };
    },
    decorate(g, W, H, rnd) {
      // Gran Mancha Oscura: óvalo azul noche con borde algo más claro
      storm(g, W, H, W * 0.68, H * 0.62, W * 0.045, H * 0.05, [[0, 'rgba(2,12,34,.92)'], [0.55, 'rgba(6,30,70,.75)'], [0.82, 'rgba(40,120,170,.45)'], [1, 'rgba(40,120,170,0)']], 2);
      // nube compañera brillante junto a la mancha (orográfica, estirada)
      wrapDraw(W, W * 0.705, (x) => {
        g.save();
        g.translate(x, H * 0.585);
        g.scale(1, 0.22);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.04);
        gr.addColorStop(0, 'rgba(255,255,255,.95)');
        gr.addColorStop(0.5, 'rgba(225,250,255,.55)');
        gr.addColorStop(1, 'rgba(225,250,255,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, W * 0.04, 0, TAU);
        g.fill();
        g.restore();
      });
      // mancha oscura menor en el sur y óvalos blancos («scooter»)
      storm(g, W, H, W * 0.24, H * 0.78, W * 0.022, H * 0.022, [[0, 'rgba(3,18,44,.85)'], [0.7, 'rgba(10,50,90,.4)'], [1, 'rgba(10,50,90,0)']], 1);
      for (let k = 0; k < 5; k++) {
        const rx = W * (0.006 + rnd() * 0.008);
        storm(g, W, H, rnd() * W, H * (0.25 + rnd() * 0.5), rx, rx * 0.5, [[0, 'rgba(255,255,255,.85)'], [0.6, 'rgba(220,248,255,.4)'], [1, 'rgba(220,248,255,0)']], 0);
      }
    },
  },

  // Zéfira (solo en partida): gigante de tormentas en tonos coral y crema. Bandas
  // anchas, un huracán enorme que gira con el planeta, relámpagos dentro de las nubes y
  // dos lunas pastoreras que lo orbitan (pasan por delante y se esconden detrás).
  tempest: {
    atm: '#fdba74', shadow: 0.84, nightRim: 0.45, spec: 0.1, tilt: -0.28, ext: 2.1,
    moons: [
      { orbit: 1.62, tilt: 0.3, angle: -0.28, period: 34, size: 0.12, col: ['#f5f5f4', '#78716c'], ph: 0.4 },
      { orbit: 1.95, tilt: 0.24, angle: -0.22, period: 52, size: 0.08, col: ['#fde68a', '#92400e'], ph: 2.6 },
    ],
    fx(ctx, x, y, r, rt, seed, alpha) {
      // los relámpagos (0,1 r) nacen a ≤ 0,85 r del centro: nunca salen del disco, no hace
      // falta recortarlos
      flashes(ctx, x, y, r, rt, seed, alpha, 1.3, 'rgba(255,228,196,.95)', 0.1, 1, 3);
    },
    gen(N, w, h) {
      const surface = paint(w, h, (i, u, v) => {
        const turb = N.cyl(N.fbm, u, v, 4, 5);
        const fine = N.cyl(N.fbm, u, v, 12, 3);
        const b1 = 0.5 + 0.5 * Math.sin(v * 24 + turb * 5);
        const b2 = 0.5 + 0.5 * Math.sin(v * 62 + fine * 4 + turb * 2);
        const k = (b1 * 0.62 + b2 * 0.22 + fine * 0.16) * (0.55 + 0.45 * Math.sin(v * Math.PI));
        return at(PAL.tempest, k * 1.05 + 0.05);
      });
      const clouds = paint(w, h, (i, u, v) => {
        const c = N.cyl(N.fbm, u, v, 9, 4);
        const streak = 0.5 + 0.5 * Math.sin(v * 52 + c * 7);
        return pack(255, 244, 230, (smooth(0.56, 0.82, c) * streak * 150) | 0);
      });
      return { surface, clouds };
    },
    decorate(g, W, H, rnd) {
      // huracán principal: ojo claro, paredes coral y brazos en espiral
      storm(g, W, H, W * 0.42, H * 0.58, W * 0.06, H * 0.075, [[0, 'rgba(255,250,240,1)'], [0.18, 'rgba(253,230,200,.95)'], [0.45, 'rgba(236,155,122,.85)'], [0.75, 'rgba(194,90,107,.5)'], [1, 'rgba(122,46,79,0)']], 5);
      for (let k = 0; k < 5; k++) {
        const r = W * (0.007 + rnd() * 0.009);
        storm(g, W, H, rnd() * W, H * (0.28 + rnd() * 0.44), r, r * 0.65, [[0, 'rgba(255,247,237,.9)'], [0.6, 'rgba(253,230,200,.45)'], [1, 'rgba(253,230,200,0)']], 1);
      }
    },
  },
};

// Lunitas que orbitan un planeta: delante del disco se ven enteras; detrás, solo fuera de él.
// La esfera (mismo degradado de luz que antes) va horneada: 1 drawImage por luna; el recorte
// contra el planeta solo se hace cuando la luna está pasando por su borde
const moonCache = baked(new Map());
function moonSprite(col) {
  const key = col[0] + col[1];
  let c = moonCache.get(key);
  if (c) return c;
  c = canvas(64);
  const g = c.getContext('2d');
  const mr = 31;
  const gr = g.createRadialGradient(32 - mr * 0.45, 32 - mr * 0.45, mr * 0.1, 32, 32, mr);
  gr.addColorStop(0, col[0]);
  gr.addColorStop(0.65, col[1]);
  gr.addColorStop(1, '#0c0a09');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(32, 32, mr, 0, TAU);
  g.fill();
  moonCache.set(key, c);
  return c;
}
function drawMoons(ctx, moons, x, y, r, rt, alpha) {
  ctx.globalCompositeOperation = 'source-over';
  for (const m of moons) {
    const a = (rt / m.period) * TAU + m.ph;
    const ex = Math.cos(a) * r * m.orbit;
    const ey = Math.sin(a) * r * m.orbit * m.tilt;
    const ca = Math.cos(m.angle);
    const sa = Math.sin(m.angle);
    const mx = x + ex * ca - ey * sa;
    const my = y + ex * sa + ey * ca;
    const mr = r * m.size * (1 + Math.sin(a) * 0.08);
    const behind = Math.sin(a) < 0;
    const dd = Math.hypot(mx - x, my - y);
    if (behind && dd < r - mr) continue; // tapada del todo
    const s = mr * (64 / 62); // la esfera ocupa 62 de los 64 px del dibujo
    ctx.globalAlpha = alpha * (behind ? 0.85 : 1);
    if (behind && dd < r + mr) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - r * 4, y - r * 4, r * 8, r * 8);
      ctx.arc(x, y, r * 0.995, 0, TAU, true);
      ctx.clip();
      ctx.drawImage(moonSprite(m.col), mx - s, my - s, s * 2, s * 2);
      ctx.restore();
    } else ctx.drawImage(moonSprite(m.col), mx - s, my - s, s * 2, s * 2);
  }
}

// =====================================================================================
//  Catálogo de planetas. Las ESCENAS (menú y partida) deciden dónde y a qué tamaño
//  se dibujan; este módulo solo genera, guarda y pinta cuerpos celestes.
// =====================================================================================
// view: el giro (s) en que se muestra quieto (celular y tableta), elegido a mano entre 8
// vistas para enseñar lo mejor de cada diseño: continentes y océano, la tormenta naranja,
// los cráteres a la luz, los ríos de lava, las grietas del hielo, las orillas tóxicas, la
// tormenta oscura, el gran cañón y la mancha de la tempestad.
const DEFS = {
  home: { type: 'terra', seed: 7, view: 37 },
  nyx: { type: 'gas', seed: 11, view: 262 },
  selene: { type: 'moon', seed: 5, view: 225 },
  ignis: { type: 'lava', seed: 23, view: 187 },
  glacia: { type: 'ice', seed: 41, view: 75 },
  vex: { type: 'toxic', seed: 77, view: 112 },
  // Exclusivos de la partida (no aparecen en el menú)
  aurelia: { type: 'icegiant', seed: 13, view: 37 },
  kora: { type: 'desert', seed: 31, view: 225 },
  zefira: { type: 'tempest', seed: 57, view: 0 },
};

const textures = new Map(); // tipo+semilla+calidad → capas (se conservan al redimensionar)
const bodies = new Map(); // id → planeta listo para dibujar
const wanted = new Map(); // id → diámetro en px pedido por las escenas
const queue = [];

// =====================================================================================
//  Generación de texturas
// =====================================================================================
// Ruido de valor 3D del emblema de la pantalla de carga (index.html → src-emblem). Es una
// copia exacta: la Tierra del menú y de la partida sale del mismo mapa que la de la carga.
function emblemNoise() {
  const h3 = (x, y, z) => {
    let n = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
    n = ((n ^ (n >>> 13)) * 1274126177) | 0; // igual que el emblema (no Math.imul)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const sm = (t) => t * t * (3 - 2 * t);
  const l = (a, b, t) => a + (b - a) * t;
  const vn = (x, y, z) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const xf = sm(x - xi);
    const yf = sm(y - yi);
    const zf = sm(z - zi);
    return l(
      l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), xf), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), xf), yf),
      l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), xf), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), xf), yf),
      zf,
    );
  };
  const fbm = (x, y, z, o) => {
    let a = 0.5;
    let s = 0;
    let f = 1;
    for (let i = 0; i < o; i++) {
      s += a * vn(x * f, y * f, z * f);
      f *= 2.03;
      a *= 0.5;
    }
    return s;
  };
  return { fbm };
}

function field(w, h, fn) {
  const out = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++, i++) out[i] = fn((x + 0.5) / w, v);
  }
  return out;
}

// Sombreado de relieve de un campo de altura: + = pendiente que mira a la luz de la escena
// (arriba-izquierda), − = pendiente en sombra. Sin costura en X; recortado a −1..1.
function relief(e, w, h, gain) {
  const out = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    const up = Math.max(0, y - 1) * w;
    const dn = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++, i++) {
      const l = x ? x - 1 : w - 1;
      const r = x < w - 1 ? x + 1 : 0;
      const s = (e[y * w + r] - e[y * w + l] + e[dn + x] - e[up + x]) * gain;
      out[i] = s < -1 ? -1 : s > 1 ? 1 : s;
    }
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

// La textura de cada planeta se genera una sola vez por partida (la calidad solo decide su
// resolución la primera vez): cambiar de calidad nunca obliga a regenerarla.
function buildTexture(type, seed, quality) {
  const key = `${type}:${seed}`;
  if (!textures.has(key)) textures.set(key, genTexture(type, seed, quality));
  return textures.get(key);
}

// Generación pura (sin caché ni DOM): la usan el hilo principal y texWorker.js
export function genTexture(type, seed, quality) {
  const cfg = TYPES[type];
  const low = quality === 'low';
  const gw = low ? 224 : 384; // resolución de generación (ruido)
  const TW = low ? 640 : 1024; // resolución final de la textura
  const TH = TW / 2;
  const layers = cfg.gen(createNoise(seed), gw, gw / 2);
  const out = { w: TW, h: TH };
  for (const [name, src] of Object.entries(layers)) {
    const c = canvas(TW, TH);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, TW, TH);
    if (name === 'surface') cfg.decorate?.(g, TW, TH, rng(seed * 31));
    if (name === 'clouds') cfg.decorateClouds?.(g, TW, TH, rng(seed * 17));
    if (name === 'lights') cfg.decorateLights?.(g, TW, TH, rng(seed * 13));
    out[name] = new Uint32Array(g.getImageData(0, 0, TW, TH).data.buffer);
  }
  return out;
}

// ─── Generación en segundo plano ────────────────────────────────────────────────────
// Varios Workers generan las texturas en paralelo mientras la pantalla de carga sigue
// fluida. Si el navegador no puede (sin Workers de módulo u OffscreenCanvas), se generan
// aquí como antes.
let pool = null;
function workers() {
  if (pool !== null) return pool;
  pool = [];
  try {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !new OffscreenCanvas(1, 1).getContext('2d')) return pool;
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./texWorker.js', import.meta.url), { type: 'module' });
      w.addEventListener('message', (e) => e.data?.stored && texMark(e.data.stored)); // ya en la caché
      pool.push(w);
    }
  } catch {
    pool = [];
  }
  return pool;
}
const pending = new Map(); // clave → promesa de textura
// persist: el planeta hogar se guarda entre visitas (core/texcache.js): la segunda vez la
// pantalla de carga no espera a generarlo
function requestTexture(type, seed, quality, slot, persist = false) {
  const key = `${type}:${seed}`;
  if (textures.has(key)) return Promise.resolve(textures.get(key));
  if (pending.has(key)) return pending.get(key);
  const store = persist ? texKey(type, seed, quality) : null;
  const p = (store && texSaved(store) ? texGet(store) : Promise.resolve(null)).then((hit) => hit ?? fromWorkers(key, type, seed, quality, slot, store));
  const done = p.then((out) => {
    pending.delete(key);
    if (out) textures.set(key, out);
    return out; // null → se generará en el hilo principal al montar el planeta
  });
  pending.set(key, done);
  return done;
}
function fromWorkers(key, type, seed, quality, slot, store) {
  const list = workers();
  return !list.length
    ? Promise.resolve(null)
    : new Promise((res) => {
        const w = list[slot % list.length];
        const onMsg = (e) => {
          if (e.data?.key !== key) return;
          w.removeEventListener('message', onMsg);
          res(e.data.out ?? null);
        };
        w.addEventListener('message', onMsg);
        w.addEventListener('error', () => res(null), { once: true });
        w.postMessage({ key, type, seed, quality, store });
      });
}
// Cierra los Workers cuando ya no hacen falta (tras la carga)
// (cada uno se cierra solo al terminar de guardar en la caché entre visitas, si guardaba algo)
function closeWorkers() {
  if (!pool?.length || pending.size) return;
  for (const w of pool) w.postMessage({ close: true });
  pool = null;
}

// =====================================================================================
//  Esfera: LUT de proyección + capas de luz pre-renderizadas para un tamaño S (px)
// =====================================================================================
function buildSphere(body, S) {
  const { cfg, tex } = body;
  body.compKey = ''; // el compuesto con alpha se rehace con la nueva esfera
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
  // ¿Se nota el salto de un texel? (desplazamiento en el centro del disco, en px). Si es
  // sub-píxel no hace falta interpolar dos fotogramas: la mitad de repintados y ninguna
  // mezcla por frame (lo que más pesa en móviles).
  body.interp = (S * Math.PI) / tex.w > 1.15;
  body.shadowC = shadowC;
  body.nightC = nightC;
  body.glowC = buildGlow(cfg, S);
  // El anillo se dibuja escalado: se reutiliza si ya existe uno de resolución parecida
  const ringNeed = cfg.ring ? Math.min(900, Math.round(S * cfg.ring.outer)) : 0;
  body.ringC = !cfg.ring ? null : body.ringC && body.ringC.width >= ringNeed * 0.8 ? body.ringC : buildRing(cfg, S, body.seed);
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
        const rim = atm ? (1 - nz) ** 3 * (smooth(-0.35, 0.6, lam) * 0.95 + (1 - smooth(-0.35, 0.6, lam)) * (cfg.nightRim ?? 0)) : 0;
        a = Math.min(1, rim + spec);
        if (a > 0.003) {
          r = atm ? (atm[0] * rim + 255 * spec) / a : 255;
          gg = atm ? (atm[1] * rim + 255 * spec) / a : 255;
          b = atm ? (atm[2] * rim + 250 * spec) / a : 250;
        }
      } else if (atm && dist < GLOW_PAD) {
        const lam = (nx / dist) * L[0] + (ny / dist) * L[1];
        a = (1 - (dist - 1) / halo) ** 2.4 * 0.55 * (cfg.halo ?? 1) * Math.max(smooth(-0.7, 0.5, lam), (cfg.nightRim ?? 0) * 0.5);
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
  // Sombra del planeta sobre el anillo con un rayo real hacia la luz (en 3D): la luz viene
  // de arriba-izquierda y hacia el espectador, así que la sombra cae en la parte trasera del
  // anillo, con borde suave. (Antes era una franja recta en el lado frontal.)
  const ca = Math.cos(-angle);
  const sa = Math.sin(-angle);
  const lx = L[0] * ca - L[1] * sa;
  const ly = L[0] * sa + L[1] * ca;
  const lz = L[2];
  const depth = Math.sqrt(1 - tilt * tilt);
  for (let y = 0; y < RS; y++) {
    for (let x = 0; x < RS; x++) {
      const px = (x + 0.5 - C) / unit;
      const py = (y + 0.5 - C) / unit;
      const rho = Math.hypot(px, py);
      if (rho < inner || rho > outer) continue;
      const t = (rho - inner) / (outer - inner);
      // Bandas a tres escalas (anillos y anillitos finos) + división de Cassini
      const band = N.noise3(t * 46, 0.5, 0.5) * 0.5 + N.noise3(t * 11, 3.5, 0.5) * 0.3 + N.noise3(t * 140, 7.5, 0.5) * 0.2;
      const gap = 1 - smooth(0.035, 0, Math.abs(t - 0.62)) * 0.9;
      const lets = cfg.ring.thin ? 0.7 + 0.3 * Math.sin(t * 24) : 1;
      let a = (0.3 + 0.7 * smooth(0.25, 0.6, band)) * smooth(0, 0.06, t) * smooth(1, 0.9, t) * gap * 0.88 * lets;
      if (cfg.ring.frost) {
        // escarcha: anillito brillante junto al borde interior (donde llega el hielo de los
        // géiseres) + banda difusa que se desvanece hacia fuera, con anillitos muy finos
        const core = smooth(0.06, 0.18, t) * smooth(0.4, 0.24, t);
        const diff = smooth(0, 0.12, t) * (1 - t) ** 1.3;
        const fine = 0.6 + 0.4 * N.noise3(t * 120, 7.5, 0.5);
        a = (core * 0.72 + diff * 0.5) * fine * (0.85 + 0.15 * band);
      }
      a *= cfg.ring.alpha ?? 1;
      // punto del anillo en 3D (py > 0 = mitad delantera, más cerca del espectador)
      const X = px;
      const Y = py * tilt;
      const Z = py * depth;
      const s0 = -(X * lx + Y * ly + Z * lz); // avance del rayo hasta el punto más cercano al planeta
      if (s0 > 0) {
        const dist = Math.sqrt(Math.max(0, X * X + Y * Y + Z * Z - s0 * s0));
        a *= 1 - (cfg.ring.shadow ?? 0.8) * smooth(1.08, 0.9, dist) * smooth(0, 0.25, s0);
      }
      // cara iluminada un poco más brillante hacia la luz, la opuesta más apagada
      a *= 0.82 + 0.18 * smooth(-2.4, 2.4, px * lx + py * ly);
      if (a < 0.01) continue;
      const col = PAL[cfg.ring.pal ?? 'ringGas'][(t * 255) | 0];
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

// Presupuesto de repintados por frame entre todos los planetas: los re-pintados (subir un
// disco entero a la GPU) se reparten en vez de coincidir en el mismo frame.
let budget = 0;
let budgetRt = -1;
const BUDGET = 3;

function advance(body, layer, pos) {
  const L2 = body[layer];
  const W = body.tex.w;
  const base = Math.floor(pos) % W;
  const next = (base + 1) % W;
  if (!body.interp) {
    // un solo fotograma: se actualiza al cruzar un texel (si queda presupuesto)
    L2.frac = 0;
    if (L2.a.off !== base && (budget > 0 || L2.a.off < 0)) {
      budget--;
      paintFrame(body, layer, L2.a, base);
    }
    return;
  }
  L2.frac = pos - Math.floor(pos);
  if (L2.a.off === base && L2.b.off === next) return;
  if (budget <= 0 && L2.a.off >= 0 && L2.b.off >= 0) {
    L2.frac = 0; // sin presupuesto este frame: se queda quieto un instante
    return;
  }
  budget -= 1;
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
  if (rt !== budgetRt) {
    budgetRt = rt;
    budget = BUDGET;
  }
  const W = body.tex.w;
  const t = frozen ? (DEFS[body.id]?.view ?? 0) : rt;
  advance(body, 'surface', (t * SPIN * W) % W);
  if (body.clouds) advance(body, 'clouds', (t * CLOUD_SPIN * W + W * 0.3) % W);
  if (body.lights) advance(body, 'lights', (t * SPIN * W) % W);
}

// Dibuja una capa interpolando sus dos fotogramas.
// Lienzo auxiliar para mezclar los dos fotogramas de una capa
const MIX = baked(new Map());
function mixCanvas(S) {
  let c = MIX.get(S);
  if (!c) {
    if (MIX.size > 12) MIX.clear();
    c = canvas(S);
    MIX.set(S, c);
  }
  return c;
}
// Las capas con transparencia (nubes, bruma, ceniza) se mezclan EXACTAS: (1-f)·A + f·B en un
// lienzo aparte. Pintar B encima de A con alpha f sumaba opacidad y, al saltar de texel,
// volvía de golpe: ese era el parpadeo de las nubes y brumas.
function drawLayer(ctx, L2, x, y, d, alpha, additive) {
  const f = L2.frac;
  if (f < 0.01) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(L2.a.c, x, y, d, d);
  } else if (additive) {
    ctx.globalAlpha = alpha * (1 - f);
    ctx.drawImage(L2.a.c, x, y, d, d);
    ctx.globalAlpha = alpha * f;
    ctx.drawImage(L2.b.c, x, y, d, d);
  } else if (f > 0.99) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(L2.b.c, x, y, d, d);
  } else {
    const S = L2.a.c.width;
    const m = mixCanvas(S);
    const g = m.getContext('2d');
    g.globalCompositeOperation = 'copy';
    g.globalAlpha = 1 - f;
    g.drawImage(L2.a.c, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = f;
    g.drawImage(L2.b.c, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    ctx.globalAlpha = alpha;
    ctx.drawImage(m, x, y, d, d);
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

// Con transparencia, el planeta se compone primero opaco en un lienzo propio y luego se
// dibuja con su alpha. Dibujar sus capas una sobre otra ya transparentes hacía que la
// opacidad oscilara con el giro (el "parpadeo" de los planetas en la partida).
// SIEMPRE se compone en su lienzo (también opaco): así cada planeta cuesta UN drawImage por
// fotograma en vez de 6-9 capas del tamaño del disco (superficie, nubes, sombra, luces,
// brillo, anillo…). En móviles esa superposición era lo que más pesaba en la GPU.
// El compuesto se rehace a ~20 Hz, escalonado entre planetas para no coincidir en el mismo
// fotograma (la rotación es lentísima: no se nota).
let compFrame = 0;
let compRt = -1;
function drawBody(ctx, body, x, y, r, alpha, rt, frozen = false) {
  if (rt !== compRt) {
    compRt = rt;
    compFrame++;
  }
  if (RW) {
    drawBodyAsync(ctx, body, x, y, r, alpha, rt, frozen);
    return;
  }
  // El compuesto se pinta en píxeles reales: la escala sale de la transformación actual
  // (el planeta hogar se dibuja en unidades de mundo; los del fondo, en píxeles)
  const m = ctx.getTransform();
  const px = Math.hypot(m.a, m.b) || 1;
  const rp = r * px;
  const ext = rp * Math.max(GLOW_PAD, body.cfg.ring?.outer ?? 0, body.cfg.ext ?? 0);
  const size = Math.ceil(ext * 2) + 4;
  let C = body.comp;
  if (!C || C.width < size || C.width > size * 1.6) {
    C = body.comp = canvas(Math.ceil(size * 1.15));
    body.compKey = '';
  }
  // El lienzo compuesto solo se rehace cuando cambia: congelado (calidad baja) se pinta una
  // vez; girando, a ~20 Hz (la rotación de fondo es lentísima: no se nota y ahorra 2/3)
  const key = `${size}:${Math.round(rp * 4)}:${frozen ? 1 : 0}`;
  body.phase ??= [...body.id].reduce((h, c) => h + c.charCodeAt(0), 0) % 3;
  if (frozen) {
    // quieto: capas fijas compuestas una vez (base, luces que laten, anillo delantero)
    const parts = (body.stillC ??= {});
    if (body.compKey !== key || parts.size !== C.width) {
      parts.size = C.width;
      for (const pt of ['base', 'lights', 'front']) {
        const need = pt === 'base' || (pt === 'lights' ? lightPulse(body) && body.lights : body.ringC);
        if (!need) {
          parts[pt] = null;
          continue;
        }
        const P = pt === 'base' ? C : parts[pt]?.width === C.width ? parts[pt] : canvas(C.width);
        const g = P.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, P.width, P.height);
        drawBodyRaw(g, body, size / 2, size / 2, rp, 1, rt, true, pt);
        parts[pt] = P;
      }
      body.compKey = key;
    }
    drawStill(ctx, body, x, y, r, alpha, rt, size / px, size, parts.base, parts.lights, parts.front, frozen === true);
    return;
  }
  const reuse = body.compKey === key && (compFrame + body.phase) % 3 !== 0;
  if (!reuse) {
    const g = C.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, size);
    drawBodyRaw(g, body, size / 2, size / 2, rp, 1, rt, frozen);
    body.compKey = key;
  }
  const S = size / px;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(C, 0, 0, size, size, x - S / 2, y - S / 2, S, S);
  ctx.globalAlpha = 1;
}

// part (planeta QUIETO): las capas fijas se componen UNA vez y lo animado se dibuja vivo
// encima (liveFx), en el orden de siempre:
//   'base'   anillo trasero, superficie, nubes, sombra, luces sin pulso y halo
//   'lights' luces de ciudad/lava que laten (su pulso se aplica al pegarlas)
//   'front'  mitad delantera del anillo
// sin part: el planeta entero girando (PC), como siempre.
function drawBodyRaw(ctx, body, x, y, r, alpha, rt, frozen = false, part = null) {
  refresh(body, rt, frozen);
  const d = r * 2;
  ctx.globalAlpha = alpha;
  if (part === 'front') {
    if (body.ringC) drawRing(ctx, body, x, y, r, true);
    ctx.globalAlpha = 1;
    return;
  }
  if (part === 'lights') {
    ctx.globalCompositeOperation = 'lighter';
    if (body.lights) drawLayer(ctx, body.lights, x - r, y - r, d, alpha, true);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    return;
  }
  if (body.ringC) drawRing(ctx, body, x, y, r, false);
  drawLayer(ctx, body.surface, x - r, y - r, d, alpha, false);
  if (body.clouds) drawLayer(ctx, body.clouds, x - r, y - r, d, alpha, false);
  ctx.drawImage(body.shadowC, x - r, y - r, d, d);
  ctx.globalCompositeOperation = 'lighter';
  if (body.lights && !(part === 'base' && lightPulse(body))) drawLayer(ctx, body.lights, x - r, y - r, d, alpha * lightK(body, rt), true);
  const gr = r * GLOW_PAD;
  ctx.drawImage(body.glowC, x - gr, y - gr, gr * 2, gr * 2);
  ctx.globalCompositeOperation = 'source-over';
  if (part === 'base') {
    ctx.globalAlpha = 1;
    return;
  }
  liveFx(ctx, body, x, y, r, alpha, rt, () => body.ringC && drawRing(ctx, body, x, y, r, true));
  ctx.globalAlpha = 1;
}
const lightPulse = (body) => !!body.cfg.lights?.pulse;
const lightK = (body, rt) => {
  const p = body.cfg.lights?.pulse;
  return p ? 0.72 + 0.28 * p * Math.sin(rt * 0.9 + body.seed) : 1;
};
// Lo que se mueve en cada planeta: su animación propia (erupciones, rayos, auroras,
// destellos…), las lunas en su órbita, la mitad delantera del anillo y sus motas
function liveFx(ctx, body, x, y, r, alpha, rt, front, dead = false) {
  // dead: fondo quieto del todo (animaciones de fondo apagadas o calidad Ligera sin hilo):
  // lunas y motas en su vista fija y sin rayos ni erupciones, como antes
  if (dead) rt = DEFS[body.id]?.view ?? 20;
  if (body.cfg.fx && !dead) {
    ctx.save();
    body.cfg.fx(ctx, x, y, r, rt, body.seed, alpha);
    ctx.restore();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'source-over';
  }
  if (body.cfg.moons) drawMoons(ctx, body.cfg.moons, x, y, r, rt, alpha); // solo toca alpha y mezcla
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'source-over';
  front();
  if (body.cfg.ringFx) {
    ctx.save();
    body.cfg.ringFx(ctx, x, y, r, rt, body, alpha);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
// Pega las capas fijas ya compuestas (S: lado en unidades del lienzo) y anima lo demás
// (src: lado en píxeles del compuesto dentro de cada imagen; S: lado en el lienzo de destino)
function drawStill(ctx, body, x, y, r, alpha, rt, S, src, base, lights, front, dead) {
  if (dead) rt = DEFS[body.id]?.view ?? 20;
  const a = Math.min(1, alpha);
  const x0 = x - S / 2;
  const y0 = y - S / 2;
  ctx.globalAlpha = a;
  ctx.drawImage(base, 0, 0, src, src, x0, y0, S, S);
  if (lights) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * lightK(body, rt);
    ctx.drawImage(lights, 0, 0, src, src, x0, y0, S, S);
    ctx.globalCompositeOperation = 'source-over';
  }
  liveFx(ctx, body, x, y, r, a, rt, () => front && ctx.drawImage(front, 0, 0, src, src, x0, y0, S, S), dead);
}

// =====================================================================================
//  API
// =====================================================================================
function makeBody(id, S, quality) {
  const def = DEFS[id];
  const body = bodies.get(id) ?? { id, ...def, cfg: TYPES[def.type] };
  body.tex = buildTexture(def.type, def.seed, quality);
  body.quality = quality;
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
    // En el arranque (G.lazyPlanets) todo va a la cola: la pantalla de carga la vacía
    // por partes con drainPlanets, sin congelar la animación
    // Si el planeta ya existe (cambio de resolución), se sigue dibujando el actual y el nuevo
    // tamaño se monta en la cola, uno por fotograma: antes el hogar se rehacía en el acto
    // (tabla de proyección + halo de cientos de miles de píxeles) y daba un tirón
    if (!G.lazyPlanets && !bodies.has(id)) {
      if (renderWorker()) queue.push({ id, S });
      else makeBody(id, S, G.quality);
    } else if (bodies.get(id)?.S !== S) queue.push({ id, S });
  }
  wanted.clear();
}

// ¿Ya se puede dibujar este planeta? (el arranque espera solo al planeta hogar; el resto
// de los planetas del fondo terminan de montarse mientras se ve la pantalla de inicio)
export function planetReady(id, maxMs = 6000) {
  const t0 = performance.now();
  return new Promise((res) => {
    const chk = () => {
      const b = bodies.get(id);
      if (b?.lut || b?.remote || performance.now() - t0 > maxMs) res();
      else setTimeout(chk, 40);
    };
    chk();
  });
}

// Arranque: genera la cola de planetas cediendo un frame entre textura y esfera
export async function drainPlanets(G, onProgress) {
  const total = queue.length || 1;
  let done = 0;
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  // Todas las texturas se piden a la vez a los Workers; mientras tanto el hilo principal
  // solo monta cada esfera cuando su textura llega
  const jobs = queue.map(({ id }, i) => requestTexture(DEFS[id].type, DEFS[id].seed, G.quality, i, id === 'home'));
  let k = 0;
  if (renderWorker()) {
    // Hilo de planetas: recibe cada textura y monta la esfera allí (el principal no espera)
    const all = queue.splice(0).map(async ({ id, S }, i) => {
      const tex = await jobs[i];
      await remoteBuild(id, S, G.quality, tex);
      onProgress?.(++done / total);
    });
    await Promise.all(all);
    textures.clear(); // las texturas viven en el hilo de planetas
    closeWorkers();
    return;
  }
  while (queue.length) {
    const { id, S } = queue.shift();
    const def = DEFS[id];
    const body = bodies.get(id) ?? { id, ...def, cfg: TYPES[def.type] };
    await jobs[k++];
    body.tex = buildTexture(def.type, def.seed, G.quality);
    await frame();
    buildSphere(body, S);
    bodies.set(id, body);
    onProgress?.(++done / total);
    await frame();
  }
  closeWorkers();
}

export function tickPlanets(G) {
  if (!queue.length) return;
  const { id, S } = queue.shift();
  // con hilo de planetas, se reconstruye allí sin pausar el juego (sigue el dibujo anterior)
  if (RW) remoteBuild(id, S, G.quality, null);
  else makeBody(id, S, G.quality);
}

// =====================================================================================
//  HILO DE PLANETAS (planetWorker.js)
//  Componer cada planeta (giro de la esfera texel a texel, nubes, sombra, luces, halo,
//  anillos, lunas y sus animaciones) es lo que más ocupaba al hilo principal en celulares.
//  Ahora se hace en otro núcleo del procesador con OffscreenCanvas y llega como una imagen
//  lista (ImageBitmap): el hilo principal solo la pega. Mismo código de dibujo, mismo
//  aspecto, mismo ritmo de ~20 Hz por planeta; si el navegador no lo admite, todo sigue
//  como antes en el hilo principal.
// =====================================================================================
let RW = null;
let rwTried = false;
const builds = new Map(); // id → resolver de la construcción pedida
function renderWorker() {
  if (rwTried) return RW;
  rwTried = true;
  try {
    if (typeof document === 'undefined' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
    const oc = new OffscreenCanvas(1, 1);
    if (!oc.getContext('2d') || typeof oc.transferToImageBitmap !== 'function') return null;
    if (/[?&]pw=0\b/.test(location.search)) return null;
    RW = new Worker(new URL('./planetWorker.js', import.meta.url), { type: 'module' });
    RW.onmessage = onRemote;
    RW.onerror = () => fallback();
  } catch {
    RW = null;
  }
  return RW;
}
function onRemote(e) {
  const m = e.data;
  if (m.t === 'built') {
    const body = bodies.get(m.id) ?? { id: m.id, ...DEFS[m.id], cfg: TYPES[DEFS[m.id].type] };
    body.remote = true;
    body.S = m.S;
    body.quality = builds.get(m.id)?.quality ?? body.quality;
    bodies.set(m.id, body);
    builds.get(m.id)?.res();
    builds.delete(m.id);
  } else if (m.t === 'frames') {
    for (const f of m.list) gotFrame(f);
  } else if (m.t === 'error') fallback();
}
function gotFrame(m) {
  const body = bodies.get(m.id);
  if (!body?.rs) {
    m.bmp?.close();
    return;
  }
  const s = body.rs;
  if (m.part) {
    // capa de un planeta quieto
    const st = s.still;
    if (!m.bmp || !st || m.gen !== s.gen) {
      m.bmp?.close();
      return;
    }
    st[m.part]?.close();
    st[m.part] = m.bmp;
    if (m.part === 'base') {
      st.size = m.size;
      st.rp = m.rp;
    }
    return;
  }
  s.busy = false;
  if (!m.bmp || m.gen !== s.gen) {
    m.bmp?.close(); // pedido viejo (cambió el tamaño mientras se pintaba) o planeta sin montar
    return;
  }
  s.bmp?.close();
  s.bmp = m.bmp;
  s.size = m.size;
  s.rp = m.rp;
}
// Los pedidos de un fotograma viajan juntos en UN mensaje (y vuelven juntos)
const outbox = [];
function request(job) {
  if (!outbox.length) queueMicrotask(flushOutbox);
  outbox.push(job);
}
function flushOutbox() {
  if (!RW || !outbox.length) {
    outbox.length = 0;
    return;
  }
  RW.postMessage({ t: 'draw', list: outbox.splice(0) });
}
function remoteBuild(id, S, quality, tex) {
  return new Promise((res) => {
    if (!RW) {
      // el hilo falló: se monta aquí, como antes
      makeBody(id, S, quality);
      res();
      return;
    }
    builds.set(id, { res, S, quality });
    const bufs = tex ? Object.values(tex).filter((v) => v?.buffer).map((v) => v.buffer) : [];
    // la textura se TRANSFIERE (sin copia): aquí deja de ser válida, se olvida
    if (tex) textures.delete(`${DEFS[id].type}:${DEFS[id].seed}`);
    RW.postMessage({ t: 'build', id, S, quality, tex }, bufs);
  });
}
// Si el hilo falla, se vuelve al dibujo en el hilo principal (como antes)
function fallback() {
  if (!RW) return;
  try {
    RW.terminate();
  } catch {
    // ya cerrado
  }
  RW = null;
  for (const body of bodies.values()) {
    if (!body.remote) continue;
    body.remote = false;
    body.rs?.bmp?.close();
    for (const pt of ['base', 'lights', 'front']) body.rs?.still?.[pt]?.close();
    body.rs = null;
    if (!builds.has(body.id)) makeBody(body.id, body.S || body.S0, body.quality ?? 'high');
  }
  for (const [id, b] of builds) {
    makeBody(id, b.S || b.S0, b.quality);
    b.res();
  }
  builds.clear();
}
// Dibujo con el hilo: pide un compuesto nuevo al ritmo de siempre y pega el último recibido
// (escalado si el tamaño cambió). Cada planeta tiene a lo sumo un pedido en curso.
function drawBodyAsync(ctx, body, x, y, r, alpha, rt, frozen) {
  const m = ctx.getTransform();
  const px = Math.hypot(m.a, m.b) || 1;
  const rp = r * px;
  const ext = rp * Math.max(GLOW_PAD, body.cfg.ring?.outer ?? 0, body.cfg.ext ?? 0);
  const size = Math.ceil(ext * 2) + 4;
  const key = `${size}:${Math.round(rp * 4)}:${frozen ? 1 : 0}`;
  body.phase ??= [...body.id].reduce((h, c) => h + c.charCodeAt(0), 0) % 3;
  const s = (body.rs ??= { bmp: null, busy: false, key: '', gen: 0, size: 0, rp: 1 });
  const fresh = s.key !== key;
  if (fresh) {
    s.key = key;
    s.gen++;
    s.busy = false; // lo que llegue del tamaño anterior se descarta
  }
  // Ritmo del compuesto: uno de cada 2 fotogramas (~30 por segundo) en PC, celular y tablet;
  // en Ligera, uno de cada 3. El planeta gira 1,2° por segundo: a 30 Hz cada paso es 0,04°,
  // menos de una décima de píxel en un planeta de 250 px, así que se ve igual de continuo.
  // Pedirlo en cada fotograma subía a la GPU una imagen nueva por planeta y fotograma
  // (en PC, 12,6 M píxeles/s en Alta y 30 M en Ultra). Todos los planetas del fotograma
  // viajan en un solo mensaje.
  if (frozen) {
    // quieto: el hilo compone UNA vez las capas fijas (base, luces que laten, anillo
    // delantero) y aquí se anima lo demás en cada fotograma (liveFx): rayos, erupciones,
    // auroras, lunas y motas del anillo siguen vivos sin repintar el planeta entero
    const st = (s.still ??= { gen: -1, base: null, lights: null, front: null, size: 0, rp: 1 });
    if (st.gen !== s.gen) {
      st.gen = s.gen;
      for (const pt of ['base', 'lights', 'front']) {
        if (pt === 'base' || (pt === 'lights' ? lightPulse(body) : body.cfg.ring)) request({ id: body.id, size, rp, rt, frozen: true, gen: s.gen, part: pt });
        else {
          st[pt]?.close();
          st[pt] = null;
        }
      }
    }
    if (!st.base) return;
    drawStill(ctx, body, x, y, r, alpha, rt, (st.size * (rp / st.rp)) / px, st.size, st.base, st.lights, st.front, frozen === true);
    return;
  }
  const every = body.quality === 'low' ? 3 : 2;
  if (!s.busy && (fresh || compFrame % every === 0)) {
    s.busy = true;
    request({ id: body.id, size, rp, rt, frozen, gen: s.gen });
  }
  if (!s.bmp) return;
  const k = rp / s.rp; // el último compuesto puede ser de otro tamaño: se ajusta
  const S = (s.size * k) / px;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(s.bmp, x - S / 2, y - S / 2, S, S);
  ctx.globalAlpha = 1;
}

// ─── Lado del hilo (lo usa planetWorker.js) ───────────────────────────────────────
// ¿Los planetas se componen en otro hilo? (entonces pueden girar también en calidad Ligera)
export const planetsOffThread = () => !!RW;

export function workerBuild(id, S, quality, tex) {
  const def = DEFS[id];
  const key = `${def.type}:${def.seed}`;
  if (tex) textures.set(key, tex);
  makeBody(id, S, quality);
  const body = bodies.get(id);
  body.quality = quality;
  // en el hilo siempre se interpolan dos fotogramas de la textura (giro continuo, sin el
  // pequeño salto de 1 px al cruzar cada texel que se notaba en los planetas chicos)
  body.interp = true;
}
export function workerDraw({ id, size, rp, rt, frozen, part = null }) {
  const body = bodies.get(id);
  if (!body?.lut) return null;
  let C = body.comp;
  if (!C) C = body.comp = canvas(size);
  if (C.width !== size || C.height !== size) {
    C.width = size;
    C.height = size;
  }
  const g = C.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, size, size);
  // En el hilo cada planeta tiene su propio presupuesto de repintado: aquí no frena a nadie.
  // (Compartido entre todos los planetas del lote, algunos se quedaban quietos un instante
  // y el giro se veía a tirones)
  budgetRt = -1;
  drawBodyRaw(g, body, size / 2, size / 2, rp, 1, rt, frozen, part);
  return C.transferToImageBitmap();
}

// Dibuja un planeta en (x, y) con radio r en las unidades de la transformación actual.
// frozen: false = gira (PC) · 'still' = sin girar pero con sus animaciones vivas (táctil)
//         · true = fondo quieto del todo (animaciones de fondo apagadas / Ligera sin hilo)
export function drawPlanetBody(ctx, id, x, y, r, alpha, rt, frozen = false) {
  const body = bodies.get(id);
  if ((body?.lut || body?.remote) && r > 0 && alpha > 0.01) drawBody(ctx, body, x, y, r, alpha, rt, frozen);
}

// Planeta hogar en coordenadas de mundo (la transformación de cámara ya está aplicada).
// En celular y tableta, quieto durante la partida (como todos los planetas en táctil),
// mostrando su mejor vista (DEFS.view): repintarlo en movimiento ocupaba el hilo de
// planetas y la GPU del móvil todo el tiempo. Quieto no cuesta nada ni parpadea. En PC gira.
const TOUCH_HOME = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export function drawHomePlanet(ctx, G, rt) {
  drawPlanetBody(ctx, 'home', 0, 0, G.planetR ?? B.geo.planetR, 1, rt, TOUCH_HOME && 'still');
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  SP4 = CROSS = null;
  // las esferas se vuelven a montar de una en una (tickPlanets); hasta entonces siguen las de antes
  for (const b of bodies.values()) {
    b.S0 = b.S || b.S0;
  b.S = 0;
    b.comp = null;
    b.compKey = '';
  }
  RW?.postMessage({ t: 'rebake' }); // el hilo de planetas tiene sus propias imágenes
});
