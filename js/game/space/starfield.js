// Cielo profundo: nebulosa volumétrica por ruido, banda galáctica, polvo oscuro,
// estrellas por temperatura en 3 capas de parallax con centelleo, destellos de difracción
// y estrellas fugaces. Todo lo estático se hornea en una textura; en el loop solo se dibujan
// las ~300 estrellas vivas y los meteoros.
import { createNoise, smooth } from './noise.js';
import { pointer } from './pointer.js';

const TAU = Math.PI * 2;

// Colores por temperatura estelar (azul caliente → naranja frío) y peso de aparición.
const STAR_TEMPS = [
  ['#cfe3ff', 0.22], ['#ffffff', 0.38], ['#e0f2fe', 0.14], ['#fff4d6', 0.13], ['#ffd8a8', 0.08], ['#f5c2ff', 0.05],
];
const LAYER_SIZE = [0.6, 0.95, 1.45];
const LAYER_PARALLAX = [0.006, 0.014, 0.03];
const LAYER_DRIFT = [1.2, 2.4, 4.2]; // px/s de deriva en el menú

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

let nebula = null;
let nebulaPlay = null;
const flares = new Map();

// ---------------------------------------------------------------------------------
//  Sprites
// ---------------------------------------------------------------------------------
// Estrella brillante con picos de difracción (4 largos + 4 cortos en diagonal).
function flareSprite(color) {
  let c = flares.get(color);
  if (c) return c;
  const S = 64;
  const h = S / 2;
  c = canvas(S, S);
  const g = c.getContext('2d');
  const core = g.createRadialGradient(h, h, 0, h, h, h * 0.45);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.18, color);
  core.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';
  const spike = (len, w, rot, a) => {
    g.save();
    g.translate(h, h);
    g.rotate(rot);
    const gr = g.createLinearGradient(-len, 0, len, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-len, 0);
    g.lineTo(0, -w);
    g.lineTo(len, 0);
    g.lineTo(0, w);
    g.closePath();
    g.fill();
    g.restore();
  };
  spike(h, 1.3, 0, 0.95);
  spike(h, 1.3, Math.PI / 2, 0.95);
  spike(h * 0.45, 0.8, Math.PI / 4, 0.5);
  spike(h * 0.45, 0.8, -Math.PI / 4, 0.5);
  flares.set(color, c);
  return c;
}

function glowSprite(color) {
  const key = `g${color}`;
  let c = flares.get(key);
  if (c) return c;
  c = canvas(32, 32);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  flares.set(key, c);
  return c;
}

// Estrella pequeña: punto redondo con núcleo nítido casi blanco, color de su temperatura
// y caída suave (no un cuadrado). Una por color, 16 px: se dibuja escalada.
function dotSprite(ci) {
  const key = `d${ci}`;
  let c = flares.get(key);
  if (c) return c;
  c = canvas(16, 16);
  const g = c.getContext('2d');
  const col = STAR_TEMPS[ci][0];
  const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.16, 'rgba(255,255,255,.95)');
  gr.addColorStop(0.3, col);
  gr.addColorStop(0.55, col + '55');
  gr.addColorStop(1, col + '00');
  g.fillStyle = gr;
  g.fillRect(0, 0, 16, 16);
  flares.set(key, c);
  return c;
}

// Atlas: todos los sprites de estrella (destello 64 px, halo 32 px, punto 16 px por cada
// temperatura) en UNA textura. Cada drawImage cambiaba de imagen en las estrellas con halo
// (halo → punto → destello): la GPU no podía agruparlos. Con una sola fuente se agrupan.
let ATLAS = null;
const AT = { flare: [], glow: [], dot: [] }; // [sx, sy, lado] por temperatura
function atlas() {
  if (ATLAS) return ATLAS;
  const n = STAR_TEMPS.length;
  ATLAS = canvas(64 * n, 64 + 32 + 16);
  const g = ATLAS.getContext('2d');
  for (let i = 0; i < n; i++) {
    const col = STAR_TEMPS[i][0];
    g.drawImage(flareSprite(col), i * 64, 0);
    g.drawImage(glowSprite(col), i * 32, 64);
    g.drawImage(dotSprite(i), i * 16, 96);
    AT.flare[i] = [i * 64, 0, 64];
    AT.glow[i] = [i * 32, 64, 32];
    AT.dot[i] = [i * 16, 96, 16];
  }
  return ATLAS;
}
function blit(ctx, A, r, x, y, w) {
  ctx.drawImage(A, r[0], r[1], r[2], r[2], x, y, w, w);
}

function pickTemp() {
  let r = Math.random();
  for (let i = 0; i < STAR_TEMPS.length; i++) {
    r -= STAR_TEMPS[i][1];
    if (r <= 0) return i;
  }
  return 1;
}

// ---------------------------------------------------------------------------------
//  Nebulosa horneada (una vez por tamaño de pantalla)
// ---------------------------------------------------------------------------------
// play = true: cielo propio de la partida (otro sector): gas azul profundo y verde azulado
// con polvo ámbar y la banda galáctica en la otra diagonal. El menú usa el violeta/magenta.
function buildNebula(G, play = false) {
  const low = G.quality === 'low';
  const N = createNoise(play ? 7331 : 2041);
  // 1) Campo de ruido a baja resolución
  const gw = Math.ceil(G.W / (low ? 7 : 5));
  const gh = Math.ceil(G.H / (low ? 7 : 5));
  const small = canvas(gw, gh);
  const sg = small.getContext('2d');
  const img = sg.createImageData(gw, gh);
  const d = img.data;
  const f = 3.2 / Math.max(gw, gh);
  // Banda galáctica: diagonal de abajo-izquierda a arriba-derecha
  const bx0 = 0;
  const by0 = play ? gh * 0.12 : gh * 0.78;
  const bx1 = gw;
  const by1 = play ? gh * 0.9 : gh * 0.18;
  const blen = Math.hypot(bx1 - bx0, by1 - by0);
  const bnx = -(by1 - by0) / blen;
  const bny = (bx1 - bx0) / blen;
  const bandW = gh * 0.2;

  for (let y = 0, i = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++, i += 4) {
      const fx = x * f;
      const fy = y * f;
      // Distorsión de dominio en dos ejes: el gas forma volutas en vez de manchas
      const wx = (N.fbm(fx * 0.8, fy * 0.8, 3.1, 4) - 0.5) * 2.4;
      const wy = (N.fbm(fx * 0.8 + 5.2, fy * 0.8, 9.7, 4) - 0.5) * 2.4;
      const n1 = N.fbm(fx + wx, fy + wy, 0.5, 6);
      const n2 = N.fbm(fx * 1.3 - wy, fy * 1.3 + wx, 7.7, 5);
      const dust = N.fbm(fx * 2.4 + wx, fy * 2.4 + wy, 11.4, 4);
      const band = Math.exp(-((((x - bx0) * bnx + (y - by0) * bny) / bandW) ** 2));

      const teal = smooth(0.56, 0.86, n1) ** 1.4;
      const violet = smooth(0.56, 0.86, n2) ** 1.3;
      const magenta = smooth(0.66, 0.92, n1 * 0.5 + n2 * 0.5);
      const lane = smooth(0.5, 0.7, dust) * 0.55;
      const k = 1 - lane;
      // Fondo profundo + capas de gas coloreado (contenidas: el juego debe leerse encima)
      let r;
      let g;
      let b;
      if (play) {
        // azul profundo + verde azulado + polvo ámbar (más apagado: el juego se lee encima)
        r = 2 + teal * 4 + violet * 10 + magenta * 46 + band * 16;
        g = 5 + teal * 40 + violet * 26 + magenta * 26 + band * 18;
        b = 14 + teal * 50 + violet * 78 + magenta * 10 + band * 30;
      } else {
        r = 3 + teal * 6 + violet * 44 + magenta * 62 + band * 22;
        g = 6 + teal * 46 + violet * 12 + magenta * 10 + band * 20;
        b = 16 + teal * 72 + violet * 92 + magenta * 62 + band * 40;
      }
      r *= k;
      g *= k;
      b *= k;
      d[i] = Math.min(255, r);
      d[i + 1] = Math.min(255, g);
      d[i + 2] = Math.min(255, b);
      d[i + 3] = 255;
    }
  }
  sg.putImageData(img, 0, 0);

  // 2) Escalado suave a la resolución final + estrellas tenues horneadas
  // ULTRA: nebulosa horneada casi a resolución completa (gas y estrellas tenues nítidos)
  const scale = low ? 0.45 : G.ultra ? 0.85 : 0.6;
  const nw = Math.ceil(G.W * G.dpr * scale * 1.06);
  const nh = Math.ceil(G.H * G.dpr * scale * 1.06);
  const c = canvas(nw, nh);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, nw, nh);

  // Fondo de campo profundo: pocas y muy tenues (las estrellas visibles son las vivas)
  // Por área CSS (no por píxeles físicos: antes un móvil de alta densidad horneaba 7 veces
  // más puntitos, tan diminutos que apenas se veían) y del mismo tamaño visual en todos
  const count = Math.round((G.W * G.H * 1.1236) / (low ? 4450 : G.ultra ? 1150 : 1720));
  const sx = nw / gw;
  const sy = nh / gh;
  const dotPx = Math.max(1, 1.4 * G.dpr * scale); // ≈1,4 px CSS en cualquier pantalla
  for (let n = 0; n < count; n++) {
    let x = Math.random() * nw;
    let y = Math.random() * nh;
    // Un tercio de las estrellas se concentra en la banda galáctica
    if (n % 3 === 0) {
      const t = Math.random();
      const off = (Math.random() + Math.random() + Math.random() - 1.5) * bandW * 0.9;
      x = (bx0 + (bx1 - bx0) * t + bnx * off) * sx;
      y = (by0 + (by1 - by0) * t + bny * off) * sy;
    }
    g.globalAlpha = 0.08 + Math.random() ** 3 * 0.32;
    g.fillStyle = STAR_TEMPS[pickTemp()][0];
    g.fillRect(x, y, dotPx, dotPx);
  }
  g.globalAlpha = 1;

  // 3) Viñeta: centra la mirada
  const vig = g.createRadialGradient(nw / 2, nh / 2, Math.min(nw, nh) * 0.3, nw / 2, nh / 2, Math.max(nw, nh) * 0.72);
  vig.addColorStop(0, 'rgba(2,3,10,0)');
  vig.addColorStop(1, 'rgba(2,3,10,.62)');
  g.fillStyle = vig;
  g.fillRect(0, 0, nw, nh);
  return c;
}

// ---------------------------------------------------------------------------------
//  Estrellas vivas
//  Cada estrella: x, y (0..1) · tamaño · fase · velocidad de centelleo · capa · color ·
//  tipo (0 punto, 1 halo, 2 destello de difracción) · brillo base
// ---------------------------------------------------------------------------------
const F = 9;
let stars = null;
let order = null; // puntos ordenados por color: menos cambios de fillStyle
let glowIdx = null;
let flareIdx = null;

// DENSIDAD EQUILIBRADA (PC, móvil y tablet): misma cantidad de estrellas por área de
// pantalla en px CSS. Un px CSS ocupa casi el mismo ángulo a la vista en todos los
// dispositivos (el móvil tiene píxeles más pequeños pero se mira más cerca), así que con
// la misma densidad el cielo se ve igual de poblado en un monitor grande, un portátil,
// un móvil o una tablet. Antes un tope fijo dejaba los monitores grandes con la mitad de
// estrellas que un portátil, y los destellos grandes eran fijos: en móvil había 5 veces más.
const DENSITY = { ultra: 64, high: 44, low: 26 }; // estrellas vivas por cada 100 000 px CSS²
const FLARES = { ultra: 1.1, high: 0.75, low: 0.4 }; // destellos de difracción por cada 100 000 px CSS²
// Tope de dibujo según la gama del dispositivo (solo afecta a pantallas enormes)
const CAP = { high: 1000, mid: 920, low: 520 };

function buildStars(G) {
  const low = G.quality === 'low';
  const lv = low ? 'low' : G.ultra ? 'ultra' : 'high';
  const area = (G.W * G.H) / 1e5;
  const cap = Math.min((CAP[G.tier] ?? CAP.mid) * (G.ultra ? 1.4 : 1), low ? 420 : Infinity);
  const count = Math.round(Math.max(60, Math.min(cap, area * DENSITY[lv])));
  // si el tope recorta la cantidad, los destellos se recortan en la misma proporción
  const kept = count / Math.max(1, area * DENSITY[lv]);
  stars = new Float32Array(count * F);
  const dots = [];
  const glows = [];
  const fl = [];
  const maxFlares = Math.max(2, Math.round(area * FLARES[lv] * Math.min(1, kept)));
  buildDust(G, area);
  for (let i = 0; i < count; i++) {
    const o = i * F;
    const layer = i % 3;
    const mag = Math.random() ** 2.6; // muchas tenues, pocas brillantes
    stars[o] = Math.random();
    stars[o + 1] = Math.random();
    stars[o + 2] = LAYER_SIZE[layer] * (0.65 + mag * 1.3);
    stars[o + 3] = Math.random() * TAU;
    stars[o + 4] = 0.5 + Math.random() * 2.4;
    stars[o + 5] = layer;
    stars[o + 6] = pickTemp();
    let kind = 0;
    if (layer === 2 && mag > 0.55 && fl.length < maxFlares) kind = 2;
    else if (layer >= 1 && mag > 0.35) kind = 1;
    stars[o + 7] = kind;
    stars[o + 8] = 0.35 + mag * 0.65;
    (kind === 2 ? fl : kind === 1 ? glows : dots).push(i);
  }
  order = dots.sort((a, b) => stars[a * F + 6] - stars[b * F + 6]);
  glowIdx = glows;
  flareIdx = fl;
}

// Cielo de la partida ya generado (para hornearlo con el resto del fondo) y su versión:
// cambia cada vez que se regenera, así quien lo hornea sabe cuándo rehacerlo
let nebVer = 0;
export function playNebula(G) {
  if (!nebulaPlay) {
    nebulaPlay = buildNebula(G, true);
    nebVer++;
  }
  return nebulaPlay;
}
export const nebulaVersion = () => nebVer;

// Solo estrellas vivas y fugaces (el fondo horneado de la partida ya lleva la nebulosa)
// gctx: lienzo WebGL por lotes. Las estrellas, el polvo y las chispas son solo imágenes
// del atlas: van al lote y salen en 2 o 3 envíos en vez de 200 órdenes de dibujo. La cola
// de los meteoros fugaces lleva degradado y se queda en 2D, encima, como siempre.
export function drawLiveStars(ctx, G, rt, dt, gctx = null) {
  drawStars(gctx || ctx, G, rt, 0);
  drawDust(gctx || ctx, G, rt, 0);
  drawMeteors(ctx, G, dt, 0, gctx);
}

// Genera ya el cielo de la partida (se llama durante la pantalla de carga)
export function warmStarfield(G) {
  playNebula(G);
}

// La nebulosa solo depende del tamaño en px CSS y de la calidad: si solo cambia la
// resolución interna (gobernador de rendimiento) se reutiliza y no hay tirón.
let nebKey = '';
export function buildStarfield(G) {
  const key = `${G.W}x${G.H}:${G.quality}:${G.tier}:${G.ultra ? 'u' : ''}`;
  if (key !== nebKey || !nebula) {
    nebKey = key;
    nebula = buildNebula(G);
    // El cielo de la partida se genera después, en un momento libre (no en la carga)
    nebulaPlay = null;
    nebVer++;
    const idle = typeof requestIdleCallback === 'function' ? requestIdleCallback : (f) => setTimeout(f, 400);
    idle(() => {
      if (nebKey === key) playNebula(G);
    }, { timeout: 2500 });
  }
  // Las estrellas solo se reparten de nuevo si cambia el tamaño o el detalle: al cambiar
  // únicamente la resolución interna (gobernador) no «saltan» de sitio
  if (key !== starKey || !stars) {
    starKey = key;
    buildStars(G);
  }
}
let starKey = '';

// Posición en pantalla con deriva (menú) y parallax (puntero en menú / satélite en partida).
function starPos(o, G, rt, menuMix, out) {
  const { W, H } = G;
  const layer = stars[o + 5];
  const depth = LAYER_PARALLAX[layer] / LAYER_PARALLAX[2];
  const m = Math.min(W, H);
  // Menú: deriva diagonal lenta + puntero · Partida: deriva mínima + satélite
  const drift = rt * LAYER_DRIFT[layer] * (0.3 + menuMix * 0.7);
  const dx = -drift - pointer.x * 26 * depth * menuMix - G.sat.x * m * LAYER_PARALLAX[layer] * (1 - menuMix);
  const dy = drift * 0.35 - pointer.y * 16 * depth * menuMix - G.sat.y * m * LAYER_PARALLAX[layer] * (1 - menuMix);
  out.x = ((((stars[o] * W + dx) % W) + W) % W) * G.dpr;
  out.y = ((((stars[o + 1] * H + dy) % H) + H) % H) * G.dpr;
}

const P = { x: 0, y: 0 };

function drawStars(ctx, G, rt, menuMix) {
  const d = G.dpr;
  const A = atlas();
  // 1) Puntos redondos con centelleo realista: respiración lenta + titileo fino (la
  //    turbulencia del aire) y, de vez en cuando, un destello breve en el que la estrella
  //    crece y se aclara. Solo drawImage de un sprite de 16 px por estrella.
  ctx.globalCompositeOperation = 'lighter';
  // Todas las estrellas se dibujan también en partida (antes en táctiles solo la mitad de
  // los puntos: el cielo de móvil y tablet quedaba con la mitad de densidad que en PC).
  // El coste lo controla la densidad por área y el tope por gama de buildStars.
  for (let j = 0; j < order.length; j++) {
    const o = order[j] * F;
    starPos(o, G, rt, menuMix, P);
    const ph = stars[o + 3];
    const sp = stars[o + 4];
    const flash = Math.max(0, Math.sin(rt * sp * 0.23 + ph * 1.7) - 0.965) * 28; // 0..~1, breve
    const tw = stars[o + 8] * (0.6 + 0.26 * Math.sin(rt * sp + ph) + 0.1 * Math.sin(rt * sp * 6.3 + ph * 3) + flash * 0.35);
    const s = stars[o + 2] * d * (2.6 + flash * 1.6);
    ctx.globalAlpha = tw > 1 ? 1 : tw;
    blit(ctx, A, AT.dot[stars[o + 6]], P.x - s / 2, P.y - s / 2, s);
  }

  // 2) Estrellas con halo: núcleo nítido + resplandor que respira
  ctx.globalCompositeOperation = 'lighter';
  for (const i of glowIdx) {
    const o = i * F;
    starPos(o, G, rt, menuMix, P);
    const ph = stars[o + 3];
    const sp = stars[o + 4];
    const tw = 0.55 + 0.45 * Math.sin(rt * sp * 0.8 + ph);
    const ci = stars[o + 6];
    const s = stars[o + 2] * d;
    const gs = s * (3.2 + tw * 1.6);
    ctx.globalAlpha = stars[o + 8] * (0.35 + tw * 0.45);
    blit(ctx, A, AT.glow[ci], P.x - gs, P.y - gs, gs * 2);
    ctx.globalAlpha = stars[o + 8] * (0.7 + tw * 0.3);
    const cs = s * 2.2;
    blit(ctx, A, AT.dot[ci], P.x - cs / 2, P.y - cs / 2, cs);
    // las más brillantes muestran una cruz de difracción tenue que respira
    if (stars[o + 8] > 0.82) {
      const fs = s * (3.4 + tw * 1.2);
      ctx.globalAlpha = 0.25 + tw * 0.3;
      blit(ctx, A, AT.flare[ci], P.x - fs, P.y - fs, fs * 2);
    }
  }

  // 3) Destellos de difracción: pulso de tamaño, giro muy lento y "chispazo" ocasional
  for (const i of flareIdx) {
    const o = i * F;
    starPos(o, G, rt, menuMix, P);
    const ph = stars[o + 3];
    const sp = stars[o + 4] * 0.6;
    const wave = Math.sin(rt * sp + ph);
    const spark = Math.max(0, wave - 0.92) / 0.08; // pico breve: la estrella "estalla"
    const ci = stars[o + 6];
    const fs = stars[o + 2] * d * (6.5 + wave * 1.5 + spark * 6);
    const rot = Math.sin(rt * 0.05 + ph) * 0.35;
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    ctx.globalAlpha = 0.55 + 0.3 * wave + spark * 0.15;
    ctx.setTransform(c, sn, -sn, c, P.x, P.y);
    blit(ctx, A, AT.flare[ci], -fs, -fs, fs * 2);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------------
//  Estrellas fugaces: cola cónica con degradado, cabeza incandescente, chispas que
//  se desprenden y entran/salen con suavidad. A veces un bólido (más lento, cálido y largo)
//  o una pareja paralela.
// ---------------------------------------------------------------------------------
const SPARKS = 14;
const meteors = Array.from({ length: 4 }, () => ({
  life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, len: 0, w: 0, color: '', head: '', fire: false, emit: 0,
  sx: new Float32Array(SPARKS), sy: new Float32Array(SPARKS), sl: new Float32Array(SPARKS), si: 0,
}));
let nextMeteor = 1.5;

function launch(G, from) {
  const m = meteors.find((s) => s.life <= 0);
  if (!m) return null;
  const fire = !from && Math.random() < 0.16;
  const leftToRight = from ? from.vx > 0 : Math.random() < 0.5;
  const ang = (leftToRight ? 0.42 : Math.PI - 0.42) + (Math.random() - 0.5) * 0.35;
  const speed = fire ? 380 + Math.random() * 140 : 640 + Math.random() * 420;
  m.fire = fire;
  m.x = from ? from.x - 40 + Math.random() * 30 : Math.random() * G.W;
  m.y = from ? from.y + 26 + Math.random() * 20 : Math.random() * G.H * 0.42;
  m.vx = Math.cos(ang) * speed;
  m.vy = Math.sin(ang) * speed;
  m.len = fire ? 320 : 150 + Math.random() * 130;
  m.w = fire ? 3.4 : 1.7 + Math.random() * 0.8;
  m.life = m.max = fire ? 1.9 : 0.75 + Math.random() * 0.5;
  m.color = fire ? '#fdba74' : ['#a5f3fc', '#e9d5ff', '#bae6fd', '#c7d2fe'][(Math.random() * 4) | 0];
  m.head = fire ? '#fff7ed' : '#ffffff';
  m.sl.fill(0);
  m.si = 0;
  m.emit = 0;
  return m;
}

function drawMeteors(ctx, G, dt, menuMix, gctx = null) {
  if ((nextMeteor -= dt) <= 0) {
    const m = launch(G);
    if (m && !m.fire && Math.random() < 0.22) launch(G, m); // pareja
    nextMeteor = menuMix > 0.5 ? 2.5 + Math.random() * 4 : 7 + Math.random() * 7;
  }
  const d = G.dpr;
  const gc = gctx || ctx; // chispas: al lote si lo hay
  ctx.globalCompositeOperation = 'lighter';
  if (gctx) gctx.globalCompositeOperation = 'lighter';
  for (const s of meteors) {
    // Chispas (siguen visibles aunque el meteoro ya se haya ido)
    for (let i = 0; i < SPARKS; i++) {
      if (s.sl[i] <= 0) continue;
      s.sl[i] -= dt;
      const a = Math.max(0, s.sl[i] / 0.55);
      const ss = (s.fire ? 3.2 : 2) * d * a;
      gc.globalAlpha = a * 0.8;
      gc.drawImage(glowSprite(s.color), s.sx[i] * d - ss, s.sy[i] * d - ss, ss * 2, ss * 2);
    }
    if (s.life <= 0) continue;
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if ((s.emit -= dt) <= 0) {
      s.emit = s.fire ? 0.02 : 0.035;
      const i = s.si++ % SPARKS;
      s.sx[i] = s.x + (Math.random() - 0.5) * 6;
      s.sy[i] = s.y + (Math.random() - 0.5) * 6;
      s.sl[i] = 0.55;
    }
    const k = s.life / s.max;
    const env = Math.min(1, (1 - k) / 0.12) * Math.min(1, k / 0.3); // entra y sale suave
    const sp = Math.hypot(s.vx, s.vy);
    const ux = s.vx / sp;
    const uy = s.vy / sp;
    const nx = -uy;
    const ny = ux;
    const hx = s.x * d;
    const hy = s.y * d;
    const L = s.len * d * (0.5 + env * 0.5);
    const tx = hx - ux * L;
    const ty = hy - uy * L;
    const w = s.w * d;
    // Cola cónica: ancha en la cabeza, se afina hasta desaparecer
    const gr = ctx.createLinearGradient(hx, hy, tx, ty);
    gr.addColorStop(0, s.head);
    gr.addColorStop(0.15, s.color);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = env;
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(hx + nx * w, hy + ny * w);
    ctx.lineTo(tx, ty);
    ctx.lineTo(hx - nx * w, hy - ny * w);
    ctx.arc(hx, hy, w, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
    ctx.fill();
    // Cabeza incandescente (el bólido parpadea)
    const flick = s.fire ? 0.8 + 0.2 * Math.sin(s.life * 60) : 1;
    const hs = (s.fire ? 16 : 9) * d * flick;
    ctx.drawImage(glowSprite(s.color), hx - hs, hy - hs, hs * 2, hs * 2);
    const cs = (s.fire ? 5 : 3) * d;
    ctx.drawImage(glowSprite(s.head), hx - cs, hy - cs, cs * 2, cs * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (gctx) { gctx.globalAlpha = 1; gctx.globalCompositeOperation = 'source-over'; }
}

// ---------------------------------------------------------------------------------
//  Dibujo (píxeles de dispositivo, transformación identidad)
//  menuMix: 1 = menú (deriva + parallax del puntero) · 0 = partida (parallax del satélite)
// ---------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------
//  ULTRA: polvo cósmico desenfocado en primer plano del cielo (bokeh). Motas grandes y
//  tenues que derivan y se mueven con más parallax que las estrellas: da profundidad.
//  Misma cantidad por área en PC, móvil y tablet. Solo en Ultra.
// ---------------------------------------------------------------------------------
let dust = [];
const DUST_COLS = ['#a5b4fc', '#c4b5fd', '#7dd3fc', '#f0abfc', '#e0e7ff'];
function buildDust(G, area) {
  dust = [];
  if (!G.ultra) return;
  const n = Math.round(Math.min(46, Math.max(8, area * 2.2)));
  for (let i = 0; i < n; i++) {
    dust.push({
      x: Math.random(), y: Math.random(), r: 10 + Math.random() ** 2 * 34, a: 0.05 + Math.random() * 0.09,
      ph: Math.random() * TAU, sp: 0.15 + Math.random() * 0.35, dx: (Math.random() - 0.5) * 0.006, dy: 0.002 + Math.random() * 0.004,
      c: (Math.random() * DUST_COLS.length) | 0, depth: 0.6 + Math.random() * 0.8,
    });
  }
}
function drawDust(ctx, G, rt, menuMix) {
  if (!dust.length) return;
  const { W, H, dpr } = G;
  const m = Math.min(W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of dust) {
    const par = p.depth * (pointer.x * 40 * menuMix);
    const pary = p.depth * (pointer.y * 26 * menuMix);
    const sx = -G.sat.x * m * 0.06 * p.depth * (1 - menuMix);
    const sy = -G.sat.y * m * 0.06 * p.depth * (1 - menuMix);
    let x = ((p.x + rt * p.dx) % 1 + 1) % 1;
    let y = ((p.y + rt * p.dy) % 1 + 1) % 1;
    x = (((x * (W + 80) + par + sx) % (W + 80)) + W + 80) % (W + 80) - 40;
    y = (((y * (H + 80) + pary + sy) % (H + 80)) + H + 80) % (H + 80) - 40;
    const k = 0.7 + 0.3 * Math.sin(rt * p.sp + p.ph);
    const r = p.r * dpr;
    ctx.globalAlpha = p.a * k;
    ctx.drawImage(glowSprite(DUST_COLS[p.c]), x * dpr - r, y * dpr - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

export function drawStarfield(ctx, G, rt, dt, menuMix = 1) {
  const { W, H, dpr } = G;
  const m = Math.min(W, H);
  const play = 1 - menuMix;

  // Nebulosa: parallax mínimo
  const nx = -pointer.x * 8 * menuMix - G.sat.x * m * 0.012 * play;
  const ny = -pointer.y * 5 * menuMix - G.sat.y * m * 0.012 * play;
  // Cada fase tiene su propio cielo; al cambiar de fase se funden
  if (menuMix > 0.001) ctx.drawImage(nebula, (-W * 0.03 + nx) * dpr, (-H * 0.03 + ny) * dpr, W * 1.06 * dpr, H * 1.06 * dpr);
  if (play > 0.001) {
    playNebula(G); // por si se juega antes de tenerlo
    ctx.globalAlpha = menuMix > 0.001 ? play : 1;
    ctx.drawImage(nebulaPlay, (-W * 0.03 + nx) * dpr, (-H * 0.03 + ny) * dpr, W * 1.06 * dpr, H * 1.06 * dpr);
    ctx.globalAlpha = 1;
  }

  // En partida el cielo se atenúa: la acción manda
  const dim = play * 0.25;
  if (dim > 0.01) {
    ctx.fillStyle = `rgba(3,5,14,${dim.toFixed(2)})`;
    ctx.fillRect(0, 0, W * dpr, H * dpr);
  }

  drawStars(ctx, G, rt, menuMix);
  drawDust(ctx, G, rt, menuMix);
  drawMeteors(ctx, G, dt, menuMix);
}
