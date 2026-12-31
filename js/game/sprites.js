// Sprites pre-renderizados: brillo radial y debris figurativo (con su glow ya horneado).
// Cada tipo/variante/tamaño se dibuja una sola vez; en el loop solo hay drawImage.
//
// Debris de la 2.0 (objetos reconocibles, no manchas):
//   recolectables: 51 diseños en js/game/art/ (normal, satélite, militar, especial,
//                  ancestral, legendario) — catálogo en js/config/debris.js
//   hulk     trozo de casco: costillas, remaches, número de serie y antena parabólica
//   peligros: 8 tóxicos y 8 meteoros en js/game/art/ (toxic, meteor) — catálogo en
//             js/config/hazards.js
//   unstable núcleo de reactor: carcasa hexagonal, franjas de peligro y núcleo rojo
//   pu_*     mejoras: 6 módulos con silueta propia (js/game/art/powerups.js)
import { baked } from '../core/baked.js';
import { rgba } from './color.js';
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
import { POWER } from './art/powerups.js';
import { drawDamaged, drawFragment, FRAG_N } from './art/hulkfrag.js';

const ART = { ...NORMAL, ...SATELLITE, ...MILITARY, ...SPECIAL, ...ANCIENT, ...LEGENDARY, ...ODDITY, ...TOXIC, ...METEOR, ...POWER };

const PAD = 1.9; // margen alrededor del radio para el glow
const glows = baked(new Map());
const cache = baked(new Map());

const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// El último sprite de cada pieza queda como reserva (ver debrisSprite): así no se regeneran
// decenas de golpe en un fotograma.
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
// Ya no se vacía al cambiar de resolución: cada dibujo lleva su tamaño en la clave, así que los que
// sirven se siguen usando y el resto se suelta solo (trimCache). Vaciarla rehacía todo de golpe
export function sizeSpriteCache(screen = 0) {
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
  else art(g, rng(seed), lw, variant);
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
// Todo lo que se calcula por adelantado (game/originals.js), por su clave: relieves por familia, y las
// cuatro variantes de cada piedra
const byN = (n, L) => Object.fromEntries(L.map((f, i) => [n + i, f]));
export const RELIEFS = () => [NORMAL, SATELLITE, TOXIC, MILITARY, byN('core', CORES), byN('hulk', HULKS), SPECIAL, ANCIENT, LEGENDARY, POWER];
export const STONES = Object.fromEntries(Object.keys(METEOR).flatMap((id) => [0, 1, 2, 3].map((v) => [`${id}:${v}`, (g) => METEOR[id](g, rng(seedOf(id, v)), 0.1, v)])));
// Clave del original de una pieza
export const originalOf = ({ id }, v) => (id === 'hulk' ? `hulk${v % HULKS.length}` : id === 'hulk_frag' ? `hulk${Math.floor(v / FRAG_N) % HULKS.length}` : id === 'unstable' ? `core${v % CORES.length}` : METEOR[id] ? `${id}:${v}` : id);

// Recorte del sprite a su contenido visible (alfa > ~2 %), centrado para que el giro siga
// siendo alrededor del centro. El margen del halo (PAD) dejaba hasta 4-5× de píxeles
// transparentes que la GPU igualmente procesaba por cada pieza y fotograma.
// Devuelve [x0, y0, lado] en px del sprite.
const TRIM = new Map(); // diseño → qué parte del sprite ocupa
function trimOf(k, n) {
  const half = Math.min(n / 2, Math.ceil((n * k) / 2) + 2);
  return [n / 2 - half, n / 2 - half, half * 2];
}
const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
function trimBox(c) {
  const n = c.width;
  try {
    const d = c.getContext('2d').getImageData(0, 0, n, n).data;
    const h = n / 2;
    let m = 0;
    const e = COARSE ? 4 : 2; // celular: mira uno de cada 16 px y deja 2 px más de margen
    for (let y = 0; y < n; y += e) {
      for (let x = 0; x < n; x += e) {
        if (d[(y * n + x) * 4 + 3] > 5) m = Math.max(m, Math.abs(x + 0.5 - h), Math.abs(y + 0.5 - h));
      }
    }
    const half = Math.min(h, Math.ceil(m + 1 + e));
    return [h - half, h - half, half * 2];
  } catch {
    return [0, 0, n];
  }
}

export const SPRITE_PAD = PAD;
