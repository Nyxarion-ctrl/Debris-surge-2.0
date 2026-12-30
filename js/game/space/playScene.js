// Escena de PARTIDA: el mismo Sector 7 del menú, visto desde el puesto del piloto.
//  · La misma nebulosa (más oscura), las mismas estrellas y el mismo Sol.
//  · La Luna junto a la Tierra y Nyx a lo lejos: se reconocen del menú.
//  · Aurelia, gigante de hielo con anillo fino, y Kora, desierto rojo, en los huecos que deja
//    el HUD: solo se ven desde aquí.
//  · El Sol a la izquierda, bajo el marcador (sun.js).
//  · Un cinturón de asteroides que cruza el fondo en diagonal: rocas vivas que giran y avanzan.
//  · La Estación Umbral (station.js): aguja, anillo habitable que gira y una lanzadera.
// Todo con parallax leve según la posición del satélite y sin competir con la acción.
// El planeta hogar no está aquí: pertenece al mundo del juego (renderer → drawHomePlanet).
import { BALANCE as B } from '../../config/balance.js';
import { onRebake } from '../../core/baked.js';
import { bakeSun, sunAngle } from './sun.js';
import { duskStep, DUSK_STEPS } from './colossus.js';
import { prep } from '../../core/prep.js';
import { drawStation, lightDot } from './station.js';
import { wantPlanet, drawPlanetBody, planetsOffThread } from './planets.js';
import { createNoise } from './noise.js';
import { skyNebula, nebulaVersion, drawLiveStars, bakeStars, starVersion } from './starfield.js';

const TAU = Math.PI * 2;

// x, y en fracción de pantalla · r en fracción de min(ancho, alto) · depth: parallax
const LAYOUT = {
  land: {
    aurelia: { x: 0.12, y: 0.57, r: 0.085, depth: 0.4 }, // anillo entero dentro de la pantalla
    kora: { x: 0.91, y: 0.33, r: 0.042, depth: 0.28 },
    nyx: { x: 0.29, y: 0.17, r: 0.052, depth: 0.22 },
    station: { x: 0.875, y: 0.65, s: 0.041, depth: 0.5 },
    belt: { x0: -0.1, y0: 0.95, x1: 1.1, y1: 0.18 },
  },
  // Vertical: los planetas pequeños fuera del anillo de juego (arriba, entre el HUD y el
  // anillo) y algo más tenues, para que nunca se confundan con piezas
  port: {
    // más pequeña y tenue que antes (r 0,09): en la zona del pulgar competía con las piezas
    aurelia: { x: 0.2, y: 0.865, r: 0.062, depth: 0.4, a: 0.5 },
    kora: { x: 0.85, y: 0.19, r: 0.036, depth: 0.28, a: 0.62 },
    nyx: { x: 0.2, y: 0.245, r: 0.036, depth: 0.22, a: 0.7 },
    station: { x: 0.66, y: 0.83, s: 0.043, depth: 0.5 },
    belt: { x0: -0.2, y0: 0.78, x1: 1.2, y1: 0.25 },
  },
};
// La Luna acompaña a la Tierra: pegada por fuera al anillo de juego (no tapa piezas ni se
// confunde con ellas) y siempre del lado del Sol, sea cual sea la pantalla
const MOON = { r: 0.25, gap: 0.014 }; // r en radios de la Tierra · gap en unidades de mundo
const ALPHA = 0.8;
let orient = 'land';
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
  g.translate(ROCK_PX, 0); // (dibujada con la luz a la derecha; se refleja hacia el Sol)
  g.scale(-1, 1);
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

// gc: lote WebGL (PC). Las rocas son solo imágenes: van en él con las estrellas, 60 órdenes menos
function drawRocks(ctx, G, rt, dt, alpha, gc = ctx) {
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
        const ox = pass === 2 ? o.r * d * 0.24 : pass ? -o.r * d * 0.2 : 0; // la luz llega de arriba a la izquierda
        for (let i = 0; i < 6; i++) {
          const a = o.rot + (i / 6) * TAU;
          const r = o.r * d * k * (i % 2 ? 0.8 : 1);
          if (i) ctx.lineTo(x - ox + Math.cos(a) * r, y - ox + Math.sin(a) * r);
          else ctx.moveTo(x - ox + Math.cos(a) * r, y - ox + Math.sin(a) * r);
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
    gc.globalAlpha = alpha * o.a * edge;
    const c = Math.cos(o.rot);
    const s = Math.sin(o.rot);
    gc.setTransform(c, s, -s, c, x * d, y * d);
    gc.drawImage(sprites[o.spr], -r, -r, r * 2, r * 2);
    // destello: la cara metálica capta la luz una vez por vuelta
    const f = o.glint >= 0 ? Math.cos(o.rot - o.glint) : 0;
    if (f > 0.93) {
      gc.setTransform(1, 0, 0, 1, x * d, y * d);
      gc.globalCompositeOperation = 'lighter';
      gc.globalAlpha = alpha * edge * ((f - 0.93) / 0.07);
      const L2 = r * 3.6;
      gc.drawImage(lightDot('#fff7e6', 0.4), -L2, -d, L2 * 2, d * 2);
      gc.drawImage(lightDot('#fff7e6', 0.4), -d, -L2, d * 2, L2 * 2);
      gc.globalCompositeOperation = 'source-over';
    }
  }
  gc.setTransform(1, 0, 0, 1, 0, 0);
  gc.globalAlpha = 1;
  ctx.globalAlpha = 1;
}

export function buildPlayScene(G) {
  orient = G.W >= G.H ? 'land' : 'port';
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  for (const id of ['aurelia', 'kora', 'nyx']) wantPlanet(id, lay[id].r * m * 2 * G.dpr);
  wantPlanet('selene', MOON.r * G.planetR * G.U * 2 * G.dpr);
  // El planeta hogar se ve en el centro del mundo
  wantPlanet('home', G.planetR * G.U * 2 * G.dpr * 1.2);
  base = null;
}

function buildBase(G) {
  const lay = LAYOUT[orient];
  const neb = skyNebula(G);
  // Cinturón: solo hace falta para hornearlos aquí; después se sueltan
  const belt = buildBelt(G, lay);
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
  bakeSun(g, G, 'play', G.W * 0.04 * sx, G.H * 0.04 * sx, sx, G.gfx.rays);
  g.globalAlpha = 1;
  base = c;
  dusk = null; // el del eclipse sale de este: se rehace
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
  if (!base || baseVer !== nebulaVersion() || baseStars !== starVersion() || baseW !== Math.ceil(G.W * 1.08 * G.dpr) || baseH !== Math.ceil(G.H * 1.08 * G.dpr)) buildBase(G);
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const px = -G.sat.x * m * 0.2 * 0.035;
  const py = -G.sat.y * m * 0.2 * 0.035;
  // copia 1:1 en píxeles enteros (el desplazamiento de paralaje es de pocos píxeles)
  const x = Math.round((-G.W * 0.04 + px) * d);
  const y = Math.round((-G.H * 0.04 + py) * d);
  const k = G.phase === 'menu' ? 0 : G.dark ?? 0;
  if (k > 0) finishDusk(G);
  if (k < 0.995) ctx.drawImage(base, x, y);
  if (k > 0) {
    ctx.globalAlpha = k;
    ctx.drawImage(dusk.c, x, y);
    ctx.globalAlpha = 1;
  }
  return true;
}

// ─── El eclipse de KRONOS (colossus.js): segundo fondo, solo mientras hay jefe ───
let dusk = null; // { c, n: pasos hechos }
function duskPaint(G) {
  dusk ??= { c: canvas(baseW, baseH), n: 0 };
  const sx = baseW / (G.W * 1.08);
  duskStep(dusk.c.getContext('2d'), G, base, G.W * 0.04 * sx, G.H * 0.04 * sx, sx, dusk.n++);
}
function finishDusk(G) {
  while (!dusk || dusk.n < DUSK_STEPS) duskPaint(G);
}
// En la calma anterior al jefe se prepara de a poco
let duskN = 0;
export function prepDusk(G) {
  if (!base) return;
  duskN++;
  for (let i = 0; i < DUSK_STEPS; i++) prep(`dusk${duskN}:${i}`, () => { if (base && (!dusk || dusk.n < DUSK_STEPS)) duskPaint(G); });
}
// Se apaga al formarse La Maraña y vuelve la luz al terminar
let duskT = 0;
export function tickDusk(G, rt) {
  const dt = Math.max(0, Math.min(0.1, rt - duskT)); // reloj del dibujo: igual a 30 o a 120 por segundo
  duskT = rt;
  const on = G.tangle && !G.tangle.done && G.phase !== 'menu';
  const was = G.dark ?? 0;
  G.dark = on ? Math.min(1, was + dt / 1.5) : Math.max(0, was - dt / 1.1);
  if (was && !G.dark && !G.modeCfg?.hunt) dusk = null; // se suelta la memoria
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
  // el lote (estrellas y, encima, asteroides) se pega sobre la nebulosa y debajo de la estación
  drawRocks(ctx, G, rt, dt, 1, gl?.ctx);
  if (gl) gl.flush();
  drawPlayBodies(ctx, G, rt, 1);
  return true;
}

// El fondo horneado (que ya lleva los rayos y el cinturón) está pintado debajo
export function drawPlayScene(ctx, G, rt, dt, alpha) {
  drawRocks(ctx, G, rt, dt, alpha);
  ctx.globalAlpha = 1;
  drawPlayBodies(ctx, G, rt, alpha);
}

// Planetas lejanos (opacos por dentro: sin parpadeo) y la estación
function drawPlayBodies(ctx, G, rt, alpha) {
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const dark = G.dark ?? 0; // el eclipse se los traga
  if (dark >= 0.98) return;
  const a = alpha * ALPHA * (1 - dark);
  // Quietos si el jugador apagó las animaciones de fondo o en calidad Ligera sin hilo de
  // planetas. Los PLANETAS además van quietos siempre en celular y tableta (cada uno en su
  // mejor vista, planets.js · DEFS.view): repintarlos girando ocupaba el hilo de planetas y la
  // GPU del móvil sin parar. La estación y las estrellas siguen animadas.
  const frozen = G.opt?.bgAnim === false || (G.quality === 'low' && !planetsOffThread());
  const still = frozen || (G.touch && 'still'); // táctil: planetas sin girar, con sus animaciones; la estación sigue animada
  const par = (depth) => [-G.sat.x * m * depth * 0.035, -G.sat.y * m * depth * 0.035];
  const mr = MOON.r * G.planetR * G.U;
  const md = (B.geo.ringOut + MOON.gap) * G.U + mr;
  const ma = sunAngle(G, 'play', G.ox, G.oy);
  drawPlanetBody(ctx, 'selene', (G.ox + Math.cos(ma) * md) * d, (G.oy + Math.sin(ma) * md) * d, mr * d, a, rt, still);
  for (const id of ['nyx', 'kora', 'aurelia']) {
    const p = lay[id];
    const [px, py] = par(p.depth);
    drawPlanetBody(ctx, id, (p.x * G.W + px) * d, (p.y * G.H + py) * d, p.r * m * d, a * (p.a ?? 1), rt, still);
  }
  const st = lay.station;
  const [sx, sy] = par(st.depth);
  drawStation(ctx, (st.x * G.W + sx) * d, (st.y * G.H + sy) * d, st.s * m * d, frozen ? 8 : rt, alpha * 0.95 * (1 - dark), frozen);
  ctx.globalAlpha = 1;
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  base = rocks = dusk = null;
  baseVer = -1;
  rocksKey = '';
});
