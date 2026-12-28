// Escena de PARTIDA: composición propia, distinta de la del menú (otro sector del
// espacio). Nada se comparte con el menú salvo el motor de planetas:
//  · Aurelia, gigante de hielo con anillo fino, y Kora, desierto rojo: planetas que solo
//    existen aquí, lejanos y en los huecos que deja el HUD.
//  · Zéfira, gigante de tormentas coral con huracán, relámpagos y dos lunas que la orbitan.
//  · Una estrella lejana que asoma por un borde con rayos de luz suaves.
//  · Un cinturón de asteroides que cruza el fondo en diagonal: rocas vivas que giran y avanzan.
//  · Una estación orbital con anillo habitable que gira, alas solares, luces de navegación
//    y una lanzadera que sale y vuelve; deriva despacio en una órbita pequeña.
// Todo con parallax leve según la posición del satélite y sin competir con la acción.
// El planeta hogar no está aquí: pertenece al mundo del juego (renderer → drawHomePlanet).
import { baked, onRebake } from '../../core/baked.js';
import { wantPlanet, drawPlanetBody, planetsOffThread } from './planets.js';
import { createNoise } from './noise.js';
import { playNebula, nebulaVersion, drawLiveStars, bakeStars, starVersion } from './starfield.js';

const TAU = Math.PI * 2;

// x, y en fracción de pantalla · r en fracción de min(ancho, alto) · depth: parallax
const LAYOUT = {
  land: {
    aurelia: { x: 0.12, y: 0.57, r: 0.085, depth: 0.4 }, // anillo entero dentro de la pantalla
    kora: { x: 0.91, y: 0.33, r: 0.042, depth: 0.28 },
    zefira: { x: 0.3, y: 0.165, r: 0.048, depth: 0.22 },
    station: { x: 0.875, y: 0.64, s: 0.026, depth: 0.5 },
    sun: { x: 0.985, y: -0.06, s: 0.5 },
    belt: { x0: -0.1, y0: 0.95, x1: 1.1, y1: 0.18 },
  },
  // Vertical: los planetas pequeños fuera del anillo de juego (arriba, entre el HUD y el
  // anillo) y algo más tenues, para que nunca se confundan con piezas
  port: {
    // más pequeña y tenue que antes (r 0,09): en la zona del pulgar competía con las piezas
    aurelia: { x: 0.2, y: 0.865, r: 0.062, depth: 0.4, a: 0.5 },
    kora: { x: 0.85, y: 0.19, r: 0.036, depth: 0.28, a: 0.62 },
    zefira: { x: 0.13, y: 0.2, r: 0.032, depth: 0.22, a: 0.6 },
    station: { x: 0.66, y: 0.83, s: 0.028, depth: 0.5 },
    sun: { x: 1.04, y: 0.06, s: 0.55 },
    belt: { x0: -0.2, y0: 0.78, x1: 1.2, y1: 0.25 },
  },
};
const ALPHA = 0.8;
let orient = 'land';
let belt = null;
let rays = null;
// Fondo de la partida horneado en UNA textura: nebulosa + velo oscuro + cinturón +
// rayos de la estrella. Antes eran 4 capas a pantalla completa por fotograma (lo que más
// cuesta en la GPU de un móvil); ahora es una sola. Se rehace solo al cambiar de tamaño.
let base = null;
let baseVer = -1;

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) });

// Cinturón de asteroides. Antes eran 1.800 puntos horneados en el fondo: se veía como una
// franja de manchas blancas fijas. Ahora:
//  · el polvo difuso de la banda sigue horneado (es luz tenue, no necesita moverse)
//  · las rocas son una capa VIVA: sprites sombreados (cara iluminada hacia la estrella,
//    sombra, cráteres) que giran y avanzan por la banda; las del borde interior van más
//    rápido (cizalla orbital) y las más grandes, más cerca, tienen más parallax
//  · algunas rocas metálicas destellan al girar y captar la luz de la estrella
//  · arena fina: puntos diminutos que derivan con el resto
const ROCK_N = 8; // variantes de sprite
const ROCK_PX = 40; // tamaño del sprite (px) antes de escalar
let rocks = null; // { sprites, items, sand, ax, ay, dx, dy, nx, ny, width }

function rockSprite(N, seed, tone) {
  const c = canvas(ROCK_PX, ROCK_PX);
  const g = c.getContext('2d');
  const h = ROCK_PX / 2;
  const R = h * 0.8;
  // contorno irregular por ruido
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const r = R * (0.68 + 0.32 * N.fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3, seed * 0.7, 3));
    pts.push(h + Math.cos(a) * r, h + Math.sin(a) * r);
  }
  const shape = () => {
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
  };
  // cuerpo: luz desde arriba a la derecha (donde está la estrella)
  shape();
  const gr = g.createRadialGradient(h + R * 0.45, h - R * 0.5, R * 0.1, h, h, R * 1.25);
  gr.addColorStop(0, tone[0]);
  gr.addColorStop(0.45, tone[1]);
  gr.addColorStop(1, tone[2]);
  g.fillStyle = gr;
  g.fill();
  g.save();
  shape();
  g.clip();
  // cráteres: hueco oscuro con borde iluminado del lado de la luz
  for (let k = 0; k < 4; k++) {
    const cx = h + (N.noise3(seed, k, 1) * 1.2) * R * 0.7;
    const cy = h + (N.noise3(k, seed, 2) * 1.2) * R * 0.7;
    const cr = R * (0.1 + Math.abs(N.noise3(seed, k, 3)) * 0.22);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.arc(cx, cy, cr, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.18)';
    g.lineWidth = cr * 0.35;
    g.beginPath();
    g.arc(cx, cy, cr, -2.4, -0.2);
    g.stroke();
  }
  // lado de sombra (terminador)
  const sh = g.createLinearGradient(h + R, h - R, h - R, h + R);
  sh.addColorStop(0, 'rgba(0,0,0,0)');
  sh.addColorStop(0.55, 'rgba(0,0,0,.15)');
  sh.addColorStop(1, 'rgba(0,0,0,.7)');
  g.fillStyle = sh;
  g.fillRect(0, 0, ROCK_PX, ROCK_PX);
  g.restore();
  // borde iluminado
  shape();
  g.strokeStyle = 'rgba(255,240,220,.35)';
  g.lineWidth = 1.2;
  g.save();
  g.clip();
  g.stroke();
  g.restore();
  return c;
}

const TONES = [
  ['#e7e2da', '#8a8378', '#2a2620'], // roca gris
  ['#e6cfb4', '#8f6f52', '#2d2016'], // roca parda
  ['#d9dee6', '#7d8796', '#1c222c'], // hielo sucio
  ['#f1e2c8', '#9a8466', '#30281c'], // silicato claro
];

function buildBelt(G, lay) {
  const low = G.quality === 'low';
  const k = low ? 0.5 : 0.75;
  const w = Math.ceil(G.W * G.dpr * k * 1.08);
  const h = Math.ceil(G.H * G.dpr * k * 1.08);
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const N = createNoise(909);
  const { x0, y0, x1, y1 } = lay.belt;
  const ax = x0 * w;
  const ay = y0 * h;
  const bx = x1 * w;
  const by = y1 * h;
  const width = Math.min(w, h) * 0.07;
  // polvo difuso de la banda (cálido, muy tenue): solo luz, sin puntos
  for (let i = 0; i < 70; i++) {
    const t = i / 70;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    const r = width * (1.3 + N.fbm(t * 4, 0.3, 0.7, 3));
    const gr = g.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, 'rgba(203,180,150,.03)');
    gr.addColorStop(0.5, 'rgba(148,163,184,.015)');
    gr.addColorStop(1, 'rgba(148,163,184,0)');
    g.fillStyle = gr;
    g.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // las rocas solo se reparten de nuevo si cambia el tamaño, la orientación o el detalle
  const rk = `${G.W}x${G.H}:${G.quality}`;
  if (rk !== rocksKey || !rocks) {
    rocksKey = rk;
    buildRocks(G, lay, N);
  }
  return c;
}

// Rocas vivas: coordenadas en px CSS (la banda cubre -4 %..104 % de la pantalla)
let rocksKey = '';
function buildRocks(G, lay, N) {
  const low = G.quality === 'low';
  const W = G.W * 1.08;
  const H = G.H * 1.08;
  const { x0, y0, x1, y1 } = lay.belt;
  const ax = x0 * W - G.W * 0.04;
  const ay = y0 * H - G.H * 0.04;
  const dx = (x1 - x0) * W;
  const dy = (y1 - y0) * H;
  const L = Math.hypot(dx, dy);
  const nx = -dy / L;
  const ny = dx / L;
  const width = Math.min(W, H) * 0.07;
  const sprites = [];
  for (let i = 0; i < ROCK_N; i++) sprites.push(rockSprite(N, i * 3.7 + 1.3, TONES[i % TONES.length]));
  const items = [];
  // cantidad según el área de pantalla (en un teléfono, la mitad que en un monitor)
  const area = Math.min(1, (G.W * G.H) / (1280 * 800));
  const want = Math.round((low ? 110 : 200) * Math.max(0.5, area));
  let guard = 0;
  while (items.length < want && guard++ < want * 6) {
    const t = Math.random();
    // grumos a lo largo de la banda
    if (Math.random() > 0.25 + N.fbm(t * 9, 0.5, 0.5, 3) * 1.1) continue;
    const off = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; // -1..1, denso al centro
    const big = Math.random() ** 4; // casi todas pequeñas, unas pocas grandes
    items.push({
      t,
      off,
      r: 0.9 + big * 3.4, // radio en px CSS
      spr: (Math.random() * ROCK_N) | 0,
      rot: Math.random() * TAU,
      spin: (Math.random() - 0.5) * (1.6 - big),
      // cizalla: el borde interior de la banda avanza más rápido que el exterior
      v: 0.0045 * (1 + off * 0.35) * (0.85 + Math.random() * 0.3),
      depth: 0.16 + big * 0.14,
      a: 0.45 + Math.random() * 0.35,
      glint: Math.random() < 0.12 ? Math.random() * TAU : -1,
    });
  }
  items.sort((p, q) => p.r - q.r); // las grandes, delante
  const sand = new Float32Array(Math.round((low ? 140 : 260) * Math.max(0.5, area)) * 3);
  for (let i = 0; i < sand.length; i += 3) {
    sand[i] = Math.random();
    sand[i + 1] = (Math.random() + Math.random() - 1) / 1.2;
    sand[i + 2] = Math.random();
  }
  rocks = { sprites, items, sand, ax, ay, dx, dy, nx, ny, width };
}

function drawRocks(ctx, G, rt, dt, alpha) {
  if (!rocks) return;
  const { sprites, items, sand, ax, ay, dx, dy, nx, ny, width } = rocks;
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const sx = -G.sat.x * m * 0.035;
  const sy = -G.sat.y * m * 0.035;
  const step = Math.min(dt, 0.1);
  // arena fina y guijarros: en lotes (3 trazados por fotograma, no cientos de llamadas)
  ctx.fillStyle = '#cbd5e1';
  for (let bucket = 0; bucket < 3; bucket++) {
    ctx.beginPath();
    for (let i = 0; i < sand.length; i += 3) {
      const lv = sand[i + 2];
      if (((lv * 3) | 0) !== bucket) continue;
      let t = sand[i] + rt * 0.004 * (1 + sand[i + 1] * 0.35);
      t -= Math.floor(t);
      const x = ax + dx * t + nx * sand[i + 1] * width + sx * 0.15;
      const y = ay + dy * t + ny * sand[i + 1] * width + sy * 0.15;
      const z = (0.5 + lv * 0.8) * d;
      ctx.rect(x * d, y * d, z, z);
    }
    ctx.globalAlpha = alpha * (0.14 + bucket * 0.1);
    ctx.fill();
  }
  if (!G.gfx.rocks) {
    ctx.globalAlpha = 1; // Ligera: solo la banda de polvo y arena
    return;
  }
  // rocas: las diminutas como puntos cálidos en lote; las visibles, como sprite que gira
  ctx.beginPath();
  for (const o of items) {
    o.t += o.v * step;
    if (o.t > 1) o.t -= 1;
    if (o.r >= 1.7) continue;
    const x = ax + dx * o.t + nx * o.off * width + sx * o.depth;
    const y = ay + dy * o.t + ny * o.off * width + sy * o.depth;
    const z = o.r * 1.3 * d;
    ctx.rect(x * d - z / 2, y * d - z / 2, z, z);
  }
  ctx.fillStyle = '#a8977f';
  ctx.globalAlpha = alpha * 0.55;
  ctx.fill();
  // celular: las que miden 3–5 px se facetan en dos trazados (cuerpo y cara iluminada), cada una
  // con su giro; las grandes siguen con su imagen. ~12 órdenes menos en todos los fotogramas
  const small = G.touch ? 3.5 : 0;
  if (small) {
    for (let pass = 0; pass < 3; pass++) { // cuerpo, sombra de abajo y cara iluminada
      ctx.beginPath();
      for (const o of items) {
        if (o.r < 1.7 || o.r >= small) continue;
        if (!pass) o.rot += o.spin * step;
        if (o.t < 0.04 || o.t > 0.96) continue; // extremos de la banda: fuera de la pantalla
        const x = (ax + dx * o.t + nx * o.off * width + sx * o.depth) * d;
        const y = (ay + dy * o.t + ny * o.off * width + sy * o.depth) * d;
        const k = pass === 2 ? 0.46 : pass ? 0.5 : 0.84;
        const ox = pass === 2 ? o.r * d * 0.24 : pass ? -o.r * d * 0.2 : 0; // la luz llega de arriba a la derecha
        for (let i = 0; i < 6; i++) {
          const a = o.rot + (i / 6) * TAU;
          const r = o.r * d * k * (i % 2 ? 0.8 : 1);
          if (i) ctx.lineTo(x + ox + Math.cos(a) * r, y - ox + Math.sin(a) * r);
          else ctx.moveTo(x + ox + Math.cos(a) * r, y - ox + Math.sin(a) * r);
        }
        ctx.closePath();
      }
      ctx.fillStyle = pass === 2 ? '#cfc5b6' : pass ? '#2f2a25' : '#6f665b';
      ctx.globalAlpha = alpha * (pass === 2 ? 0.5 : pass ? 0.4 : 0.66);
      ctx.fill();
    }
  }
  for (const o of items) {
    if (o.r < 1.7 || o.r < small) continue;
    o.rot += o.spin * step;
    // aparecen y se van suavemente en los extremos de la banda
    const edge = Math.min(1, o.t * 12, (1 - o.t) * 12);
    const x = ax + dx * o.t + nx * o.off * width + sx * o.depth;
    const y = ay + dy * o.t + ny * o.off * width + sy * o.depth;
    const r = o.r * d;
    ctx.globalAlpha = alpha * o.a * edge;
    const c = Math.cos(o.rot);
    const s = Math.sin(o.rot);
    ctx.setTransform(c, s, -s, c, x * d, y * d);
    ctx.drawImage(sprites[o.spr], -r, -r, r * 2, r * 2);
    // destello: la cara metálica capta la luz una vez por vuelta
    if (o.glint >= 0) {
      const f = Math.cos(o.rot - o.glint);
      if (f > 0.93) {
        ctx.setTransform(1, 0, 0, 1, x * d, y * d);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * edge * ((f - 0.93) / 0.07);
        ctx.fillStyle = '#fff7e6';
        const L2 = r * 3.2;
        ctx.fillRect(-L2, -0.5 * d, L2 * 2, 1 * d);
        ctx.fillRect(-0.5 * d, -L2, 1 * d, L2 * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}

// Rayos de luz de la estrella lejana (cono suave, horneado)
function buildRays(size) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const h = size / 2;
  g.translate(h, h);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3;
    const len = h * (0.55 + (i % 3) * 0.15);
    const w = 0.05 + (i % 2) * 0.03;
    const gr = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    gr.addColorStop(0, 'rgba(255,237,200,.22)');
    gr.addColorStop(1, 'rgba(255,237,200,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, len, a - w, a + w);
    g.closePath();
    g.fill();
  }
  const core = g.createRadialGradient(0, 0, 0, 0, 0, h);
  core.addColorStop(0, 'rgba(255,255,255,.95)');
  core.addColorStop(0.05, 'rgba(255,244,214,.75)');
  core.addColorStop(0.2, 'rgba(253,186,116,.22)');
  core.addColorStop(0.55, 'rgba(251,146,60,.06)');
  core.addColorStop(1, 'rgba(251,146,60,0)');
  g.fillStyle = core;
  g.fillRect(-h, -h, size, size);
  return c;
}

export function buildPlayScene(G) {
  orient = G.W >= G.H ? 'land' : 'port';
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  for (const id of ['aurelia', 'kora', 'zefira']) wantPlanet(id, lay[id].r * m * 2 * G.dpr);
  // El planeta hogar se ve en el centro del mundo
  wantPlanet('home', G.planetR * G.U * 2 * G.dpr * 1.2);
  belt = buildBelt(G, lay);
  rays = buildRays(Math.round(m * lay.sun.s * 2 * G.dpr));
  base = null;
}

function buildBase(G) {
  const lay = LAYOUT[orient];
  const neb = playNebula(G);
  // El fondo horneado se guarda a la resolución EXACTA de la pantalla: cada fotograma se
  // pega 1:1 en píxeles enteros (una copia directa) en vez de re-escalar una imagen de
  // pantalla completa con filtrado, que era el paso más caro del fondo en celulares.
  const w = Math.ceil(G.W * 1.08 * G.dpr);
  const h = Math.ceil(G.H * 1.08 * G.dpr);
  const sx = w / (G.W * 1.08); // px del fondo por px CSS (cubre -4 %..104 % de la pantalla)
  const c = base ?? canvas(w, h);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  // nebulosa (cubre -3 %..103 %) colocada en el sistema del fondo
  g.drawImage(neb, G.W * 0.01 * sx, G.H * 0.01 * sx, G.W * 1.06 * sx, G.H * 1.06 * sx);
  g.fillStyle = `rgba(3,5,14,${G.gfx.dim})`; // en partida el cielo se atenúa: la acción manda
  g.fillRect(0, 0, w, h);
  // las dos capas de estrellas, horneadas aquí: en partida no cuestan ninguna orden
  bakeStars(g, G, G.W * 0.04 * sx, G.H * 0.04 * sx, sx);
  baseStars = starVersion();
  g.globalAlpha = 0.9;
  g.drawImage(belt, 0, 0, w, h);
  g.globalAlpha = G.gfx.rays;
  g.globalCompositeOperation = 'lighter';
  const S = (rays.width / G.dpr) * sx;
  g.drawImage(rays, (lay.sun.x * G.W + G.W * 0.04) * sx - S / 2, (lay.sun.y * G.H + G.H * 0.04) * sx - S / 2, S, S);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  base = c;
  baseVer = nebulaVersion();
  baseW = w;
  baseH = h;
}
let baseW = 0;
let baseH = 0;
let baseStars = -1;

// Fondo horneado de la partida (nebulosa, estrellas, cinturón y rayos) en una sola copia 1:1.
// También lo usa la transición menú ↔ partida (backdrop.js): debajo del cielo del menú.
export function drawPlayBase(ctx, G) {
  if (!belt) return false;
  if (!base || baseVer !== nebulaVersion() || baseStars !== starVersion() || baseW !== Math.ceil(G.W * 1.08 * G.dpr) || baseH !== Math.ceil(G.H * 1.08 * G.dpr)) buildBase(G);
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const px = -G.sat.x * m * 0.2 * 0.035;
  const py = -G.sat.y * m * 0.2 * 0.035;
  // copia 1:1 en píxeles enteros (el desplazamiento de paralaje es de pocos píxeles)
  ctx.drawImage(base, Math.round((-G.W * 0.04 + px) * d), Math.round((-G.H * 0.04 + py) * d));
  return true;
}

// Fondo de la partida ya horneado (lo usa la muestra de Ajustes → Calidad gráfica)
export function playBackdrop(G) {
  return drawPlayBase(NOP, G) ? base : null;
}
const NOP = { drawImage() {} };

// Partida a pleno (sin fundido con el menú): fondo horneado + estrellas vivas + planetas
export function drawPlayFast(ctx, G, rt, dt, gl = null) {
  if (!drawPlayBase(ctx, G)) return false;
  drawLiveStars(ctx, G, rt, dt, gl?.ctx || null);
  // El lote se pega aquí: las estrellas quedan sobre la nebulosa y DEBAJO de los
  // asteroides y la estación, igual que cuando se dibujaban una a una.
  if (gl) gl.flush();
  drawRocks(ctx, G, rt, dt, 1);
  drawPlayBodies(ctx, G, rt, 1);
  return true;
}

// Estación orbital: núcleo cilíndrico con puerto de atraque, anillo habitable que gira
// (módulos con ventanas encendidas que pasan por delante y por detrás del núcleo), armazón
// con dos alas de paneles solares que siguen a la estrella balanceándose despacio,
// radiadores, antena parabólica y luces de navegación (roja, verde y estroboscópica).
// Toda la estación deriva despacio en una órbita pequeña y una lanzadera sale y vuelve.
// COSTE: antes se dibujaba pieza a pieza en cada fotograma (~190 órdenes de lienzo). Ahora
// el MISMO dibujo se hornea en imágenes y por fotograma solo se colocan:
//   · cuerpo (anillo con módulos y radios, núcleo, radiadores): el anillo gira, pero cada
//     cuarto de vuelta el dibujo se repite (8 módulos iguales, radios cada 2), así que basta
//     con ST_N fotogramas de ese cuarto de vuelta en un atlas → 1 drawImage
//   · ala solar: una imagen que se balancea (misma escala vertical que antes) → 1 por ala
//   · luces y estela de la lanzadera: un destello horneado por color → 1 drawImage cada una
// Total ≈ 25 órdenes. Los fotogramas se hornean al irse necesitando (≤2 por fotograma, sin
// tirón al empezar) y se rehacen solo si cambia el tamaño de la pantalla.
const ST_N = 64; // fotogramas del cuarto de vuelta: el paso es de medio píxel, no se nota
const ST_PERIOD = TAU / 4;
const ST_X = 1.22; // medio ancho del cuerpo (en radios de anillo)
const ST_Y0 = -0.7; // borde superior e inferior del cuerpo
const ST_Y1 = 1.0;
const ST_COLS = 8;
let ST = null;
function stationKit(s) {
  if (ST && Math.abs(ST.s - s) < 0.5) return ST;
  const k = Math.max(1, Math.min(1.5, 40 / s)); // horneado algo mayor: nítido al rotarlo
  const S = s * k;
  const fw = Math.ceil(S * ST_X * 2) + 2;
  const fh = Math.ceil(S * (ST_Y1 - ST_Y0)) + 2;
  const atlas = canvas(fw * ST_COLS, fh * Math.ceil(ST_N / ST_COLS));
  const ww = Math.ceil(S * 0.92) + 2;
  const wh = Math.ceil(S * 1.56) + 2;
  const wing = canvas(ww, wh);
  const wg = wing.getContext('2d');
  wg.translate(ww / 2, wh / 2);
  paintWing(wg, S);
  ST = { s, k, S, fw, fh, atlas, ag: atlas.getContext('2d'), done: new Uint8Array(ST_N), wing, ww, wh };
  return ST;
}
function stationFrame(K, i) {
  if (!K.done[i]) {
    const g = K.ag;
    g.save();
    g.translate((i % ST_COLS) * K.fw + K.fw / 2, Math.floor(i / ST_COLS) * K.fh - ST_Y0 * K.S + 1);
    g.lineCap = 'round';
    paintBody(g, K.S, (i / ST_N) * ST_PERIOD);
    g.restore();
    K.done[i] = 1;
  }
  return i;
}
const LIGHTS = baked(new Map()); // destello horneado por color (mismo degradado que antes)
function lightDot(col, mid) {
  const key = col + mid;
  let c = LIGHTS.get(key);
  if (!c) {
    c = canvas(64, 64);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(mid, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    LIGHTS.set(key, c);
  }
  return c;
}

// Ala solar (dos paneles con rejilla de células y marco dorado), centrada en su anclaje
function paintWing(ctx, s) {
  for (const k of [-1, 1]) {
    const y0 = k * s * 0.12;
    const h = k * s * 0.62;
    const gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
    gr.addColorStop(0, '#1e3a8a');
    gr.addColorStop(0.5, '#2563eb');
    gr.addColorStop(1, '#172554');
    ctx.fillStyle = gr;
    ctx.fillRect(-s * 0.42, Math.min(y0, y0 + h), s * 0.84, Math.abs(h));
    ctx.strokeStyle = 'rgba(147,197,253,.45)';
    ctx.lineWidth = s * 0.015;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(i * s * 0.17, y0);
      ctx.lineTo(i * s * 0.17, y0 + h);
    }
    ctx.moveTo(-s * 0.42, y0 + h * 0.5);
    ctx.lineTo(s * 0.42, y0 + h * 0.5);
    ctx.stroke();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = s * 0.025;
    ctx.strokeRect(-s * 0.42, Math.min(y0, y0 + h), s * 0.84, Math.abs(h));
  }
}

// Cuerpo: radiadores, anillo habitable (mitad trasera, núcleo, mitad delantera) con sus
// 8 módulos y radios, en el giro `spin`
function paintBody(ctx, s, spin) {
  const R = s; // radio del anillo habitable
  const ry = 0.36; // perspectiva del anillo
  const mods = [];
  for (let i = 0; i < 8; i++) {
    const q = spin + (i / 8) * TAU;
    mods.push({ q, x: Math.cos(q) * R, y: Math.sin(q) * R * ry, front: Math.sin(q) > 0 });
  }
  const ringHalf = (front) => {
    ctx.strokeStyle = front ? '#a9b4c2' : '#5b6574';
    ctx.lineWidth = s * 0.13;
    ctx.beginPath();
    ctx.ellipse(0, 0, R, R * ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.stroke();
    ctx.strokeStyle = front ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.12)';
    ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.03, R, R * ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.stroke();
  };
  const module = (m) => {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.q + Math.PI / 2);
    ctx.fillStyle = m.front ? '#cbd5e1' : '#64748b';
    ctx.fillRect(-s * 0.13, -s * 0.07, s * 0.26, s * 0.14);
    // ventanas encendidas (más visibles en los de delante)
    ctx.fillStyle = m.front ? '#fde68a' : 'rgba(253,230,138,.45)';
    ctx.fillRect(-s * 0.09, -s * 0.02, s * 0.05, s * 0.04);
    ctx.fillRect(s * 0.03, -s * 0.02, s * 0.05, s * 0.04);
    ctx.restore();
  };
  const spokes = (front) => {
    ctx.strokeStyle = front ? '#94a3b8' : '#475569';
    ctx.lineWidth = s * 0.045;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 2) {
      const m = mods[i];
      if (m.front !== front) continue;
      ctx.moveTo(0, 0);
      ctx.lineTo(m.x * 0.92, m.y * 0.92);
    }
    ctx.stroke();
  };
  // radiadores blancos
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(-s * 0.95, -s * 0.5, s * 0.16, s * 0.28);
  ctx.fillRect(s * 0.79, s * 0.22, s * 0.16, s * 0.28);
  // mitad trasera del anillo
  ringHalf(false);
  spokes(false);
  for (const m of mods) if (!m.front) module(m);
  // núcleo: cilindro metálico con puerto de atraque y antena
  const hub = ctx.createLinearGradient(-s * 0.2, 0, s * 0.2, 0);
  hub.addColorStop(0, '#475569');
  hub.addColorStop(0.4, '#e2e8f0');
  hub.addColorStop(1, '#334155');
  ctx.fillStyle = hub;
  ctx.fillRect(-s * 0.2, -s * 0.55, s * 0.4, s * 1.1);
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.55, s * 0.2, s * 0.07, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.55, s * 0.09, s * 0.03, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.55);
  ctx.lineTo(0, s * 0.85);
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.88, s * 0.14, s * 0.05, 0.3, 0, TAU);
  ctx.fill();
  // mitad delantera del anillo
  spokes(true);
  ringHalf(true);
  for (const m of mods) if (m.front) module(m);
}

function drawStation(ctx, x, y, s, rt, a) {
  if (!(s > 1)) return;
  const K = stationKit(s);
  // deriva: pequeña órbita elíptica y un leve cabeceo
  x += Math.cos(rt * 0.05) * s * 1.6;
  y += Math.sin(rt * 0.05) * s * 0.7;
  const tilt = -0.32 + Math.sin(rt * 0.07) * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = a;
  // armazón (detrás de las alas)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#7c8796';
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  ctx.moveTo(-s * 2.05, 0);
  ctx.lineTo(s * 2.05, 0);
  ctx.stroke();
  // alas solares: siguen a la estrella balanceándose (la misma escala vertical de antes)
  const sway = Math.sin(rt * 0.22) * 0.12;
  const iw = K.ww / K.k;
  const ih = K.wh / K.k;
  for (const side of [-1, 1]) {
    const sy = Math.cos(sway + side * 0.05) * 0.95;
    ctx.save();
    ctx.translate(side * s * 1.55, 0);
    ctx.scale(1, sy);
    ctx.drawImage(K.wing, -iw / 2, -ih / 2, iw, ih);
    ctx.restore();
    // reflejo del sol que barre el panel
    const g = 0.5 + 0.5 * Math.sin(rt * 0.22 + side);
    if (g > 0.85) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * (g - 0.85) * 4;
      ctx.fillStyle = 'rgba(191,219,254,.8)';
      ctx.fillRect(side * s * 1.55 - s * 0.42, -s * 0.7, s * 0.84, s * 1.4);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a;
    }
  }
  // cuerpo con el anillo en su giro (fotograma horneado)
  const f = (((rt * 0.35) % ST_PERIOD) + ST_PERIOD) % ST_PERIOD;
  const i = stationFrame(K, Math.floor((f / ST_PERIOD) * ST_N) % ST_N);
  ctx.drawImage(K.atlas, (i % ST_COLS) * K.fw, Math.floor(i / ST_COLS) * K.fh, K.fw, K.fh, -K.fw / 2 / K.k, (ST_Y0 * K.S - 1) / K.k, K.fw / K.k, K.fh / K.k);
  // luces de navegación
  ctx.globalCompositeOperation = 'lighter';
  const blink = (t, on) => ((rt + t) % 2 < on ? 1 : 0);
  const light = (lx, ly, col, k, size) => {
    if (!k) return;
    ctx.globalAlpha = a * k;
    ctx.drawImage(lightDot(col, 0.3), lx - size, ly - size, size * 2, size * 2);
  };
  light(-s * 2.05, 0, '#f43f5e', blink(0, 0.5), s * 0.22);
  light(s * 2.05, 0, '#22c55e', blink(1, 0.5), s * 0.22);
  light(0, -s * 0.6, '#ffffff', blink(0.3, 0.08), s * 0.35);
  light(0, -s * 0.55, '#38bdf8', 0.5 + 0.3 * Math.sin(rt * 2), s * 0.12);
  ctx.restore();
  // lanzadera: cada 14 s sale del puerto, se aleja y vuelve (no en calidad Ligera: fondo quieto)
  const T = (rt % 14) / 14;
  if (T < 0.8 && rt !== 8) {
    const k = Math.sin((T / 0.8) * Math.PI);
    const dx = Math.cos(tilt - Math.PI / 2);
    const dy = Math.sin(tilt - Math.PI / 2);
    const px = x + dx * s * (0.6 + k * 2.6) + Math.sin(T * 9) * s * 0.15 * k;
    const py = y + dy * s * (0.6 + k * 2.6);
    ctx.save();
    ctx.globalAlpha = a * Math.min(1, k * 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(px, py, s * 0.07, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const out = T < 0.4 ? 1 : -1; // el motor apunta según vaya o vuelva
    const ex = px - dx * s * 0.12 * out;
    const ey = py - dy * s * 0.12 * out;
    ctx.drawImage(lightDot('#7dd3fc', 0.35), ex - s * 0.18, ey - s * 0.18, s * 0.36, s * 0.36);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// based: el fondo horneado (que ya lleva los rayos y el cinturón) está pintado debajo
export function drawPlayScene(ctx, G, rt, dt, alpha, based = false) {
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const par = (depth) => [-G.sat.x * m * depth * 0.035, -G.sat.y * m * depth * 0.035];

  // Estrella lejana asomando por el borde (detrás de todo)
  if (rays && !based) {
    const [px, py] = par(0.08);
    const S = rays.width;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * (0.62 + 0.05 * Math.sin(rt * 0.4));
    ctx.drawImage(rays, (lay.sun.x * G.W + px) * d - S / 2, (lay.sun.y * G.H + py) * d - S / 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  // Cinturón de asteroides
  if (belt) {
    const [px, py] = par(0.2);
    ctx.globalAlpha = alpha * 0.9;
    if (!based) ctx.drawImage(belt, (-G.W * 0.04 + px) * d, (-G.H * 0.04 + py) * d, G.W * 1.08 * d, G.H * 1.08 * d);
    drawRocks(ctx, G, rt, dt, alpha);
  }
  ctx.globalAlpha = 1;
  drawPlayBodies(ctx, G, rt, alpha);
}

// Planetas exclusivos de la partida (opacos por dentro: sin parpadeo) y la estación
function drawPlayBodies(ctx, G, rt, alpha) {
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const a = alpha * ALPHA;
  // Quietos si el jugador apagó las animaciones de fondo o en calidad Ligera sin hilo de
  // planetas. Los PLANETAS además van quietos siempre en celular y tableta (cada uno en su
  // mejor vista, planets.js · DEFS.view): repintarlos girando ocupaba el hilo de planetas y la
  // GPU del móvil sin parar. La estación y las estrellas siguen animadas.
  const frozen = G.opt?.bgAnim === false || (G.quality === 'low' && !planetsOffThread());
  const still = frozen || (G.touch && 'still'); // táctil: planetas sin girar, con sus animaciones; la estación sigue animada
  const par = (depth) => [-G.sat.x * m * depth * 0.035, -G.sat.y * m * depth * 0.035];
  for (const id of ['zefira', 'kora', 'aurelia']) {
    const p = lay[id];
    const [px, py] = par(p.depth);
    drawPlanetBody(ctx, id, (p.x * G.W + px) * d, (p.y * G.H + py) * d, p.r * m * d, a * (p.a ?? 1), rt, still);
  }
  const st = lay.station;
  const [sx, sy] = par(st.depth);
  drawStation(ctx, (st.x * G.W + sx) * d, (st.y * G.H + sy) * d, st.s * m * d, frozen ? 8 : rt, alpha * 0.9);
  ctx.globalAlpha = 1;
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  belt = rays = base = rocks = ST = null;
  baseVer = -1;
  rocksKey = '';
});
