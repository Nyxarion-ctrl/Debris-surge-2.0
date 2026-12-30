// Sprites pre-renderizados: brillo radial y debris figurativo (con su glow ya horneado).
// Cada tipo/variante/tamaño se dibuja una sola vez; en el loop solo hay drawImage.
//
// Debris de la 2.0 (objetos reconocibles, no manchas):
//   recolectables: 40 diseños en js/game/art/ (normal, satélite, militar, especial,
//                  ancestral, legendario) — catálogo en js/config/debris.js
//   hulk     trozo de casco: costillas, remaches, número de serie y antena parabólica
//   peligros: 8 tóxicos y 8 meteoros en js/game/art/ (toxic, meteor) — catálogo en
//             js/config/hazards.js
//   unstable núcleo de reactor: carcasa hexagonal, franjas de peligro y núcleo rojo
//   pu_*     mejoras: 6 módulos con silueta propia (js/game/art/powerups.js)
import { baked } from '../core/baked.js';
import { rgba } from './color.js';
import { TAU } from './physics.js';
import { NORMAL } from './art/normal.js';
import { SATELLITE } from './art/satellite.js';
import { MILITARY } from './art/military.js';
import { SPECIAL } from './art/special.js';
import { ANCIENT } from './art/ancient.js';
import { LEGENDARY } from './art/legendary.js';
import { ODDITY } from './art/oddity.js';
import { TOXIC } from './art/toxic.js';
import { METEOR } from './art/meteor.js';
import { HULKS } from './art/heavy.js';
import { CORES } from './art/cores.js';
import { PU_ART } from './art/powerups.js';
import { drawDamaged, drawFragment, FRAG_N } from './art/hulkfrag.js';

const ART = { ...NORMAL, ...SATELLITE, ...MILITARY, ...SPECIAL, ...ANCIENT, ...LEGENDARY, ...ODDITY, ...TOXIC, ...METEOR };

const PAD = 1.9; // margen alrededor del radio para el glow
const glows = baked(new Map());
const cache = baked(new Map());

const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Al cambiar de resolución se vacía la caché, pero el último sprite de cada pieza queda
// como reserva (ver debrisSprite): así no se regeneran decenas de golpe en un fotograma.
const last = baked(new Map()); // tipo:variante → último sprite generado (cualquier tamaño)
let budget = 0;
let budgetAt = 0;
let spent = 0;
const BUDGET = 3; // sprites nuevos como mucho por fotograma
// ...y como mucho ~4 ms de dibujo de sprites por fotograma (los diseños 2.0 son más
// detallados: así generar varios a la vez nunca provoca un tirón en móvil)
const BUDGET_MS = 4;
// Memoria de los sprites: con tope. Al pasarlo se sueltan los que llevan más tiempo sin usarse
// (tamaños de otra cámara, tipos de hace varias oleadas)
let maxPx = 5e6;
let px = 0;
let tick = 0;
function trimCache() {
  if (px <= maxPx) return;
  px = 0;
  for (const c of cache.values()) px += c.width * c.height;
  const L = [...cache].sort((a, b) => a[1].use - b[1].use);
  for (const [k, c] of L) {
    if (px < maxPx * 0.75 || c.use > tick - 600) break; // las de los últimos fotogramas, nunca
    cache.delete(k);
    if (last.get(c.lk) === c) last.delete(c.lk);
    px -= c.width * c.height;
  }
}
// screen: píxeles del lienzo (a más resolución, sprites más grandes)
export function clearSpriteCache(screen = 0) {
  cache.clear();
  px = 0;
  maxPx = Math.max(3.6e6, screen * 1.6); // ≥ 14 MB
}

export function glowDot(color) {
  let c = glows.get(color);
  if (c) return c;
  c = canvas(64);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(color, 1));
  gr.addColorStop(0.25, rgba(color, 0.55));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glows.set(color, c);
  return c;
}

// ---------------------------------------------------------------------------------
//  Utilidades de dibujo
// ---------------------------------------------------------------------------------
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function jag(rnd, n, rough, sx = 1, sy = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.35;
    const r = 1 - rough * rnd();
    pts.push(Math.cos(a) * r * sx, Math.sin(a) * r * sy);
  }
  return pts;
}

function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}

const regular = (n, r, rot = 0) => {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(Math.cos(rot + (i / n) * TAU) * r, Math.sin(rot + (i / n) * TAU) * r);
  return pts;
};

// Metal cepillado: degradado en diagonal con brillo en la arista superior izquierda.
function metal(g, base, light = '#e2e8f0', dark = '#0f172a') {
  const gr = g.createLinearGradient(-1, -1, 1, 1);
  gr.addColorStop(0, light);
  gr.addColorStop(0.35, base);
  gr.addColorStop(1, dark);
  return gr;
}

function halo(g, color, a, size = PAD) {
  g.globalAlpha = a;
  g.drawImage(glowDot(color), -size, -size, size * 2, size * 2);
  g.globalAlpha = 1;
}

function rivets(g, pts, r = 0.05, col = 'rgba(226,232,240,.8)') {
  g.fillStyle = col;
  for (let i = 0; i < pts.length; i += 2) {
    g.beginPath();
    g.arc(pts[i], pts[i + 1], r, 0, TAU);
    g.fill();
  }
}

// Sombra propia: oscurece el lado opuesto a la luz (abajo-derecha).
function selfShade(g) {
  const gr = g.createLinearGradient(-0.6, -0.6, 1, 1);
  gr.addColorStop(0.45, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = gr;
  g.fill();
}

// ---------------------------------------------------------------------------------
//  Formas
// ---------------------------------------------------------------------------------
const SHAPES = {
  hulk(g, rnd, t, lw) {
    halo(g, t.color, 0.25);
    const pts = jag(rnd, 12, 0.22);
    poly(g, pts);
    g.fillStyle = metal(g, '#3b2a6b', '#a78bfa', '#0b0620');
    g.fill();
    g.save();
    g.clip();
    // Costillas estructurales
    g.strokeStyle = 'rgba(196,181,253,.35)';
    g.lineWidth = lw * 2.4;
    g.beginPath();
    for (const x of [-0.5, 0, 0.5]) {
      g.moveTo(x, -1);
      g.lineTo(x + 0.15, 1);
    }
    g.stroke();
    // Placa con número de serie
    g.fillStyle = 'rgba(15,10,40,.75)';
    g.fillRect(-0.55, 0.15, 0.6, 0.3);
    g.fillStyle = 'rgba(253,224,71,.85)';
    g.font = '700 0.24px monospace';
    g.fillText(`${(rnd() * 90 + 10) | 0}`, -0.48, 0.38);
    g.restore();
    selfShade(g);
    poly(g, pts);
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.6;
    g.stroke();
    rivets(g, [-0.7, -0.2, -0.7, 0.1, 0.65, -0.4, 0.62, 0.3, -0.1, -0.72, 0.2, 0.7]);
    // Antena parabólica doblada
    g.save();
    g.translate(0.25, -0.35);
    g.rotate(-0.6 + rnd() * 0.4);
    g.fillStyle = metal(g, '#cbd5e1', '#ffffff', '#475569');
    g.beginPath();
    g.ellipse(0, 0, 0.36, 0.14, 0, 0, Math.PI);
    g.fill();
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(0, 0.02);
    g.lineTo(0, -0.22);
    g.stroke();
    g.restore();
  },

  unstable(g, rnd, t, lw) {
    halo(g, t.color, 0.7);
    const hex = regular(6, 0.98, Math.PI / 6);
    poly(g, hex);
    g.fillStyle = metal(g, '#3f1219', '#fda4af', '#12040a');
    g.fill();
    // Anillo de franjas de peligro
    g.save();
    g.clip();
    g.beginPath();
    g.arc(0, 0, 0.82, 0, TAU);
    g.arc(0, 0, 0.56, 0, TAU, true);
    g.clip();
    g.fillStyle = '#facc15';
    g.fillRect(-1, -1, 2, 2);
    g.strokeStyle = '#111827';
    g.lineWidth = 0.16;
    g.beginPath();
    for (let x = -2; x < 2; x += 0.36) {
      g.moveTo(x, -1);
      g.lineTo(x + 1, 1);
    }
    g.stroke();
    g.restore();
    poly(g, hex);
    g.strokeStyle = t.color;
    g.lineWidth = lw * 1.8;
    g.stroke();
    // Núcleo y rejillas de ventilación
    const core = g.createRadialGradient(0, 0, 0, 0, 0, 0.5);
    core.addColorStop(0, '#fff1f2');
    core.addColorStop(0.4, t.color);
    core.addColorStop(1, '#4c0519');
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, 0.5, 0, TAU);
    g.fill();
    halo(g, '#fecdd3', 1, 0.55);
    rivets(g, regular(6, 0.9, 0), 0.05);
  },

  // Mejoras: arte propio por tipo (js/game/art/powerups.js)
  token(g, rnd, t) {
    PU_ART[t.pu](g, t.color);
  },
};

// pxR: radio en píxeles de dispositivo. Se agrupa por tamaños para limitar la caché.
// dmg: grietas del casco pesado por embestidas (0 intacto · 1 · 2)
// exact: para lo que se pinta UNA sola vez (el manual): siempre del tamaño
// pedido, nunca el provisional de otro tamaño (se quedaba borroso para siempre)
export function debrisSprite(type, variant, pxR, dmg = 0, exact = false) {
  // escalones del 20 % (siempre hacia arriba: nunca pierde nitidez). Con pasos de 3 px cada pieza
  // de tamaño algo distinto pedía su propio dibujo a mitad de partida
  const bucket = Math.ceil(4 * 1.2 ** Math.ceil(Math.log(Math.max(4, pxR) / 4) / Math.log(1.2) - 1e-6));
  const key = `${type.id}:${variant}:${dmg}:${bucket}`;
  let c = cache.get(key);
  if (c) {
    c.use = ++tick;
    return c;
  }
  // Presupuesto por fotograma: si ya se generaron varios en este fotograma y hay una versión
  // de otro tamaño, se usa esa (el dibujo la escala) y se genera en un fotograma siguiente
  const now = performance.now();
  if (now - budgetAt > 6) {
    budgetAt = now;
    budget = BUDGET;
    spent = 0;
  }
  const lk = `${type.id}:${variant}:${dmg}`;
  const old = last.get(lk);
  if (!exact && (budget <= 0 || spent >= BUDGET_MS) && old) return old;
  budget--;
  const size = Math.ceil(bucket * PAD * 2);
  c = canvas(size);
  // el recorte se mide leyendo los píxeles UNA vez por diseño (en memoria, sin frenar la tarjeta
  // gráfica); los demás tamaños del mismo diseño ya lo conocen
  const known = TRIM.get(lk);
  const g = c.getContext('2d', known ? undefined : { willReadFrequently: true });
  g.translate(size / 2, size / 2);
  g.scale(bucket, bucket);
  const seed = seedOf(type.id, variant);
  const lw = 1.6 / bucket;
  // Cascos y núcleos: 6 diseños por familia (la variante elige el diseño)
  const fam = type.id === 'hulk' ? HULKS : type.id === 'unstable' ? CORES : null;
  const art = fam ? fam[variant % fam.length] : ART[type.id];
  if (type.id === 'hulk_frag') {
    // trozo de un casco: su parte del dibujo original con el borde de rotura al rojo
    const v = Math.floor(variant / FRAG_N) % HULKS.length;
    drawFragment(g, v, variant % FRAG_N, lw, (gg, L) => HULKS[v](gg, rng(hulkSeed(v)), L));
  } else if (type.id === 'hulk' && dmg > 0) drawDamaged(g, variant % HULKS.length, dmg, lw, (gg, L) => art(gg, rng(seed), L));
  else if (art) art(g, rng(seed), lw, variant);
  else (SHAPES[type.pu ? 'token' : type.id] ?? SHAPES.token)(g, rng(seed), type, lw);
  c.trim = known ? trimOf(known, size) : trimBox(c);
  if (!known) TRIM.set(lk, c.trim[2] / size);
  c.use = ++tick;
  c.lk = lk;
  px += size * size;
  cache.set(key, c);
  last.set(lk, c);
  trimCache();
  spent += performance.now() - now;
  return c;
}

const seedOf = (id, v) => [...id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) + v * 977;
const hulkSeed = (v) => seedOf('hulk', v);
// Las piedras de los meteoros (lo más caro de calcular), una por tarea: hechas antes de jugar
export const STONES = Object.keys(METEOR).flatMap((id) => [0, 1, 2, 3].map((v) => (g) => METEOR[id](g, rng(seedOf(id, v)), 0.1, v)));

// Recorte del sprite a su contenido visible (alfa > ~2 %), centrado para que el giro siga
// siendo alrededor del centro. El margen del halo (PAD) dejaba hasta 4-5× de píxeles
// transparentes que la GPU igualmente procesaba por cada pieza y fotograma.
// Devuelve [x0, y0, lado] en px del sprite.
const TRIM = new Map(); // diseño → qué parte del sprite ocupa
function trimOf(k, n) {
  const half = Math.min(n / 2, Math.ceil((n * k) / 2) + 2);
  return [n / 2 - half, n / 2 - half, half * 2];
}
function trimBox(c) {
  const n = c.width;
  try {
    const d = c.getContext('2d').getImageData(0, 0, n, n).data;
    const h = n / 2;
    let m = 0;
    for (let y = 0; y < n; y += 2) {
      for (let x = 0; x < n; x += 2) {
        if (d[(y * n + x) * 4 + 3] > 5) m = Math.max(m, Math.abs(x + 0.5 - h), Math.abs(y + 0.5 - h));
      }
    }
    const half = Math.min(h, Math.ceil(m + 3));
    return [h - half, h - half, half * 2];
  } catch {
    return [0, 0, n];
  }
}

export const SPRITE_PAD = PAD;
