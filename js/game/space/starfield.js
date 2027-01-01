// Cielo profundo: nebulosa volumétrica por ruido, banda galáctica, polvo oscuro, estrellas
// realistas y estrellas fugaces.
//
// ESTRELLAS COMO EN LA REALIDAD (y casi gratis):
//  · Color por tipo espectral (O/B azuladas → A blancas → F/G blanco-amarillas → K naranjas
//    → M naranja-rojizas), con los tonos que percibe el ojo (tabla de Mitchell Charity,
//    «What color is a star?»): tintes suaves, nunca colores saturados ni rosas.
//  · Brillo: muchísimas tenues y muy pocas brillantes (distribución de magnitudes).
//  · En el espacio NO titilan (el titileo lo produce la atmósfera): el fondo estrellado es
//    quieto y se HORNEA, junto con la nebulosa, en el fondo del menú y en el de la partida
//    (dos capas: lejana muy poblada y cercana con halo suave). Cada fondo se pega 1:1 en
//    píxeles enteros: las estrellas no cuestan ninguna orden ni ningún píxel extra.
//    (Probado y descartado: pintarlas como patrones a pantalla completa ahorraba órdenes
//    pero rellenaba la pantalla dos veces por fotograma.)
//  · Las estrellas salen de una semilla: el menú y la partida tienen el mismo cielo y no se
//    guardan lienzos aparte, solo la lista.
//  · Solo unas pocas estrellas brillantes siguen vivas: núcleo, resplandor y picos de
//    difracción, con una respiración muy sutil; algunas son VARIABLES (cambian de brillo
//    en ciclos lentos de decenas de segundos, como las cefeidas).
// Antes: 214 órdenes/fotograma y 6,5 ms en el menú del móvil (541 y 6,5 ms en PC).
import { bakeSun } from './sun.js';
import { baked, onRebake } from '../../core/baked.js';
import { createNoise, smooth } from './noise.js';
import { G as GAME } from '../../core/state.js';
import { pointer } from './pointer.js';
import { mulberry32, hash } from '../../core/rng.js';

const TAU = Math.PI * 2;

// Colores por temperatura estelar (azul caliente → naranja frío) y peso de aparición.
// [color percibido, peso] por tipo espectral: O/B · B/A · A · F · G · K · M
const STAR_TEMPS = [
  ['#9bb0ff', 0.07], ['#aabfff', 0.11], ['#cad7ff', 0.16], ['#f8f7ff', 0.24], ['#fff4ea', 0.18], ['#ffd2a1', 0.16], ['#ffbe7a', 0.08],
];
const LAYER_PARALLAX = [0.006, 0.014, 0.03];
const LAYER_DRIFT = [1.2, 2.4, 4.2]; // px/s de deriva en el menú

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

let nebula = null;
const flares = baked(new Map());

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
  spike(h, 0.9, 0, 0.62);
  spike(h, 0.9, Math.PI / 2, 0.62);
  spike(h * 0.4, 0.6, Math.PI / 4, 0.16);
  spike(h * 0.4, 0.6, -Math.PI / 4, 0.16);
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
// Es UNA para todo el juego: el menú y la partida son el mismo Sector 7. La partida la usa con
// un velo oscuro encima (balance.gfx.dim) para que la acción se lea.
function buildNebula(G) {
  const low = G.quality === 'low';
  const N = createNoise(2041);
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
  const by0 = gh * 0.78;
  const bx1 = gw;
  const by1 = gh * 0.18;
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
      const r = (3 + teal * 6 + violet * 44 + magenta * 62 + band * 22) * k;
      const g = (6 + teal * 46 + violet * 12 + magenta * 10 + band * 20) * k;
      const b = (16 + teal * 72 + violet * 92 + magenta * 62 + band * 40) * k;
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
//  Estrellas: lista con semilla (horneada en los fondos) + unas pocas brillantes vivas
// ---------------------------------------------------------------------------------
// DENSIDAD EQUILIBRADA (PC, móvil y tablet): misma cantidad por área de pantalla en px CSS
// (un px CSS ocupa casi el mismo ángulo a la vista en todos los dispositivos), así el cielo
// se ve igual de poblado en un monitor, un portátil, un móvil o una tablet.
// Por cada 100 000 px CSS²: estrellas lejanas · cercanas · brillantes vivas
const DENSITY = {
  low: { far: 95, near: 24, hero: 0.8 },
  high: { far: 160, near: 36, hero: 1.1 },
  ultra: { far: 230, near: 50, hero: 1.5 },
};
// En PC (más potencia, pantallas grandes) caben más brillantes vivas que en el móvil
const HERO_MAX = { low: 6, high: 12, ultra: 18 };
const HERO_MAX_PC = { low: 10, high: 20, ultra: 28 };
// ESTRELLAS QUE TITILAN: una parte de las cercanas no se hornea y se dibuja viva (1 orden
// cada una, del atlas: en PC con WebGL van todas en el mismo lote). Por cada 100 000 px CSS²
// y con tope: el móvil unas pocas más (las órdenes ahorradas en planetas las pagan); el PC,
// muchas, porque le sobra rendimiento.
const TWINKLE = { touch: { low: [2, 8], high: [4, 18], ultra: [5, 24] }, pc: { low: [2, 30], high: [4, 70], ultra: [6, 110] } };
const TW = 7; // x, y, tamaño (px CSS) · brillo · color · fase · frecuencia
let twList = new Float32Array(0);
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const SF = 6; // x, y (px CSS) · tamaño (px CSS) · brillo · color · capa (0 lejana, 1 cercana viva en PC, 2 titila, 3 cercana del fondo)
let starList = null;
let heroes = []; // estrellas brillantes vivas
let starVer = 0;
let menuSky = null; // nebulosa del menú + estrellas, horneada a la resolución de la pantalla

function buildStars(G) {
  const lv = G.quality === 'low' ? 'low' : G.ultra ? 'ultra' : 'high';
  const D = DENSITY[lv];
  // se cubre un poco más que la pantalla (los fondos se desplazan con el paralaje)
  const W = G.W * 1.1;
  const H = G.H * 1.1;
  const area = (W * H) / 1e5;
  const R = mulberry32(hash(Math.round(G.W), Math.round(G.H), 0x57a7));
  const pick = () => {
    let r = R();
    for (let i = 0; i < STAR_TEMPS.length; i++) {
      r -= STAR_TEMPS[i][1];
      if (r <= 0) return i;
    }
    return 3;
  };
  // PC: un 30 % más de estrellas horneadas (van en el fondo: no cuestan nada por fotograma)
  const PCK = TOUCH ? 1 : 1.3;
  const nFar = Math.round(area * D.far * PCK);
  const nNear = Math.round(area * D.near * PCK);
  starList = new Float32Array((nFar + nNear) * SF);
  // las que titilan: elegidas con su PROPIO azar (la lista de siempre no cambia de sitio)
  const [twK, twMax] = TWINKLE[TOUCH ? 'touch' : 'pc'][lv];
  const nTw = Math.min(twMax, Math.round(((G.W * G.H) / 1e5) * twK), nNear);
  const T = mulberry32(hash(Math.round(G.W), Math.round(G.H), 0x7a11));
  twList = new Float32Array(nTw * TW);
  let tw = 0;
  let live = 0;
  for (let i = 0; i < nFar + nNear; i++) {
    const o = i * SF;
    const near = i >= nFar;
    const m = R() ** (near ? 2.4 : 3.2); // muchas tenues, pocas brillantes
    starList[o] = R() * W - G.W * 0.05;
    starList[o + 1] = R() * H - G.H * 0.05;
    starList[o + 2] = near ? 1.8 + m * 2.9 : 0.95 + m * 1.7;
    starList[o + 3] = m;
    starList[o + 4] = pick();
    starList[o + 5] = !near ? 0 : DEEP && (m < LIVE.m || live++ >= LIVE.max) ? 3 : 1;
    // cercana elegida para titilar (no las de picos, que ya son las brillantes vivas del fondo)
    if (near && tw < nTw && m < 0.8 && T() < (nTw - tw) / (nFar + nNear - i)) {
      starList[o + 5] = 2;
      const t = tw++ * TW;
      twList[t] = starList[o];
      twList[t + 1] = starList[o + 1];
      twList[t + 2] = starList[o + 2];
      twList[t + 3] = m;
      twList[t + 4] = starList[o + 4];
      twList[t + 5] = T() * TAU;
      twList[t + 6] = 0.35 + T() * 0.9; // 0,35–1,25 Hz: cada una a su ritmo
    }
  }
  if (tw < nTw) twList = twList.subarray(0, tw * TW);
  // estrellas brillantes vivas: pocas, repartidas, del tipo espectral que toque
  heroes = [];
  const nh = Math.max(3, Math.min((TOUCH ? HERO_MAX : HERO_MAX_PC)[lv], Math.round(((G.W * G.H) / 1e5) * D.hero * (TOUCH ? 1 : 1.4))));
  for (let i = 0; i < nh; i++) {
    const m = 0.55 + R() * 0.45;
    heroes.push({
      x: R(), y: R(), ci: pick(), m, size: 7.5 + m * 6.5, ph: R() * TAU,
      // 1 de cada 3 es variable: ciclo lento de 18–40 s y ±22 % de brillo
      varP: i % 3 === 0 ? 18 + R() * 22 : 0,
    });
  }
  starVer++;
  menuSky = null;
  buildDust(G, (G.W * G.H) / 1e5);
}

// Versión de la lista (los fondos horneados la llevan dentro: se rehacen al cambiar)
export const starVersion = () => starVer;

// Una estrella horneada (lejana: punto; cercana: núcleo, halo y, en poquísimas, picos)
function bakeOne(g, A, x, y, s, m, ci, near) {
  if (!near) {
    // lejanas: puntitos muy tenues casi todas
    g.globalAlpha = 0.16 + m * 0.62;
    blit(g, A, AT.dot[ci], x - s / 2, y - s / 2, s);
    return;
  }
  if (m > 0.35) {
    const gs = s * (1.6 + m);
    g.globalAlpha = 0.12 + m * 0.22;
    blit(g, A, AT.glow[ci], x - gs, y - gs, gs * 2);
  }
  g.globalAlpha = 0.55 + m * 0.45;
  blit(g, A, AT.dot[ci], x - s / 2, y - s / 2, s);
  if (m > 0.8) {
    const fs = s * 2.6;
    g.globalAlpha = 0.22;
    blit(g, A, AT.flare[ci], x - fs, y - fs, fs * 2);
  }
}

// Hornea las estrellas en un lienzo `g`: (ox, oy) = dónde cae el px CSS (0, 0); k = px del
// lienzo por px CSS. Una vez por fondo; en el juego no cuestan nada.
// En PC, todas menos las brillantes, que van vivas con su paralaje (drawStarLayers).
export function bakeStars(g, G, ox, oy, k) {
  if (!starList) return;
  const A = atlas();
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let o = 0; o < starList.length; o += SF) {
    if (starList[o + 5] === 2) continue; // titila: se dibuja viva (drawTwinkles)
    if (DEEP && starList[o + 5] === 1) continue; // PC: las brillantes van vivas, con paralaje
    bakeOne(g, A, ox + starList[o] * k, oy + starList[o + 1] * k, starList[o + 2] * k, starList[o + 3], starList[o + 4], starList[o + 5] !== 0);
  }
  g.restore();
}

// ─── PC: PROFUNDIDAD ──────────────────────────────────────────────────────────────────
// En PC las estrellas CERCANAS más brillantes van vivas: derivan y se desplazan con su
// paralaje (las lejanas y las tenues, casi quietas, siguen en el fondo; las de delante van más
// rápido). Cada una es UNA imagen de pocos píxeles con su punto, halo y picos ya sumados.
// Antes era un mosaico de pantalla completa con mezcla de luz en cada fotograma: en un PC con
// gráfica integrada costaba más que todo lo demás junto.
// En celular y tableta todas siguen horneadas en el fondo (cero órdenes por fotograma).
const DEEP = !TOUCH;
const LIVE = { m: 0.72, max: 120 }; // desde qué brillo va viva, y cuántas como mucho
let deep = null;
const wrapMod = (v, m) => ((v % m) + m) % m;
function starLayers(G) {
  const d = G.dpr;
  if (deep && deep.ver === starVer && deep.d === d) return deep;
  const A = atlas();
  const at = [];
  for (let o = 0; o < starList.length; o += SF) if (starList[o + 5] === 1) at.push(o);
  const s = Math.ceil(26 * d);
  const c = canvas(s * Math.max(1, at.length), s);
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  at.forEach((o, i) => bakeOne(g, A, (i + 0.5) * s, s / 2, starList[o + 2] * d, starList[o + 3], starList[o + 4], true));
  return (deep = { c, at, s, d, ver: starVer });
}
// gctx: lote WebGL de la partida, si está activo
function drawStarLayers(ctx, G, rt, menuMix, gctx = null) {
  if (!starList) return;
  const d = G.dpr;
  layerShift(G, rt, 1, menuMix, P);
  ctx = gctx || ctx;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1 - (1 - menuMix) * (G.dark ?? 0); // el eclipse las apaga
  const { c, at, s } = starLayers(G);
  const M = 13; // se dan la vuelta fuera de la pantalla: nunca aparecen de golpe
  for (let i = 0; i < at.length; i++) {
    const x = wrapMod(starList[at[i]] + P.x + M, G.W + M * 2) - M;
    const y = wrapMod(starList[at[i] + 1] + P.y + M, G.H + M * 2) - M;
    ctx.drawImage(c, i * s, 0, s, s, x * d - s / 2, y * d - s / 2, s, s);
  }
  // las que titilan van con la capa cercana
  if (twList.length) {
    const A = atlas();
    for (let t = 0; t < twList.length; t += TW) {
      const m = twList[t + 3];
      const ph = twList[t + 5];
      const b = 0.62 + 0.28 * Math.sin(rt * twList[t + 6] * TAU + ph) + 0.1 * Math.sin(rt * 6.3 + ph * 4);
      const sz = twList[t + 2] * d * (1.7 + m) * (0.85 + 0.25 * b);
      ctx.globalAlpha = Math.max(0, Math.min(1, (0.45 + m * 0.55) * b)) * (1 - (1 - menuMix) * (G.dark ?? 0));
      const x = wrapMod(twList[t] + P.x, G.W) * d;
      const y = wrapMod(twList[t + 1] + P.y, G.H) * d;
      blit(ctx, A, AT.glow[twList[t + 4]], x - sz / 2, y - sz / 2, sz);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// Estrellas para los fondos de las secciones del menú (Hangar, Logros…): el mismo estilo
// realista (punto redondo del color de su temperatura, halo suave en las más brillantes)
// horneado una vez en su base. r = azar con semilla de la sección; d = px por px CSS.
export function bakeSectionStars(g, w, h, d, n, r) {
  const A = atlas();
  const pick = () => {
    let v = r();
    for (let i = 0; i < STAR_TEMPS.length; i++) {
      v -= STAR_TEMPS[i][1];
      if (v <= 0) return i;
    }
    return 3;
  };
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const m = r() ** 3; // muchas tenues, pocas brillantes
    const ci = pick();
    const s = (1.1 + m * 2.6) * d;
    if (m > 0.4) {
      const gs = s * (1.5 + m);
      g.globalAlpha = 0.1 + m * 0.2;
      blit(g, A, AT.glow[ci], x - gs, y - gs, gs * 2);
    }
    g.globalAlpha = 0.2 + m * 0.75;
    blit(g, A, AT.dot[ci], x - s / 2, y - s / 2, s);
  }
  g.restore();
}

// Fondo del menú: nebulosa + estrellas a la resolución EXACTA de la pantalla (cubre
// -3 %..103 %): cada fotograma se pega 1:1 en píxeles enteros, sin re-escalar
function getMenuSky(G) {
  const d = G.dpr;
  const w = Math.ceil(G.W * 1.06 * d);
  const h = Math.ceil(G.H * 1.06 * d);
  if (menuSky && menuSky.width === w && menuSky.height === h && menuSky.ver === starVer) return menuSky;
  const c = menuSky && menuSky.width === w && menuSky.height === h ? menuSky : canvas(w, h);
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'copy';
  g.imageSmoothingQuality = 'high';
  g.drawImage(nebula, 0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  bakeStars(g, G, G.W * 0.03 * d, G.H * 0.03 * d, d);
  bakeSun(g, G, 'menu', G.W * 0.03 * d, G.H * 0.03 * d, d);
  c.ver = starVer;
  menuSky = c;
  return c;
}

// La nebulosa (la partida la hornea con el resto de su fondo) y su versión:
// cambia cada vez que se regenera, así quien lo hornea sabe cuándo rehacerlo
let nebVer = 0;
export const skyNebula = (G) => (nebula ??= buildNebula(G));
export const nebulaVersion = () => nebVer;
// Partida a pleno: el cielo del menú (pantalla completa) no se ve. Se suelta y se vuelve a
// hornear al regresar al menú
export function dropMenuSky() {
  menuSky = null;
}

// Partida: solo las estrellas brillantes vivas, el polvo (Ultra) y las fugaces; el fondo
// horneado ya lleva la nebulosa y las dos capas de estrellas (bakeStars).
// gctx: lienzo WebGL por lotes (estrellas y polvo son imágenes del atlas). Lo
// de las estrellas fugaces se queda en 2D, encima.
// Estrellas que titilan, en su sitio exacto del fondo horneado: (x0, y0) = dónde cae el
// px CSS (0, 0) de la capa de estrellas en la pantalla; k = px por px CSS. Titileo como el
// de la atmósfera: cada una a su ritmo, con un temblor rápido encima; su núcleo y su halo
// en una sola imagen del atlas
function drawTwinkles(ctx, rt, x0, y0, k, alpha) {
  if (!twList.length || alpha < 0.01 || !GAME.gfx.twk) return;
  const A = atlas();
  ctx.globalCompositeOperation = 'lighter';
  for (let t = 0; t < twList.length; t += TW) {
    const m = twList[t + 3];
    const ph = twList[t + 5];
    const b = 0.62 + 0.28 * Math.sin(rt * twList[t + 6] * TAU + ph) + 0.1 * Math.sin(rt * 6.3 + ph * 4);
    const s = twList[t + 2] * k * (1.7 + m) * (0.85 + 0.25 * b);
    ctx.globalAlpha = alpha * Math.max(0, Math.min(1, (0.45 + m * 0.55) * b));
    blit(ctx, A, AT.glow[twList[t + 4]], x0 + twList[t] * k - s / 2, y0 + twList[t + 1] * k - s / 2, s);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}
// Origen de la capa de estrellas en el fondo de la partida (playScene.drawPlayBase)
function playTwinkles(ctx, G, rt, alpha) {
  const d = G.dpr;
  const m = Math.min(G.W, G.H);
  const k = Math.ceil(G.W * 1.08 * d) / (G.W * 1.08);
  const x0 = Math.round((-G.W * 0.04 - G.sat.x * m * 0.2 * 0.035) * d) + G.W * 0.04 * k;
  const y0 = Math.round((-G.H * 0.04 - G.sat.y * m * 0.2 * 0.035) * d) + G.H * 0.04 * k;
  drawTwinkles(ctx, rt, x0, y0, k, alpha);
}

export function drawLiveStars(ctx, G, rt, dt, gctx = null) {
  if (DEEP) drawStarLayers(ctx, G, rt, 0, gctx); // PC: capa cercana con paralaje
  else playTwinkles(gctx || ctx, G, rt, 1);
  drawHeroes(gctx || ctx, G, rt, 0); // el resto de estrellas ya va horneado en el fondo
  drawDust(gctx || ctx, G, rt, 0);
  drawMeteors(ctx, G, dt, 0);
}

// La nebulosa solo depende del tamaño en px CSS y de la calidad: si solo cambia la
// resolución interna (gobernador de rendimiento) se reutiliza y no hay tirón.
let nebKey = '';
export function buildStarfield(G) {
  const key = `${G.W}x${G.H}:${G.quality}:${G.tier}:${G.ultra ? 'u' : ''}`;
  if (key !== nebKey || !nebula) {
    nebKey = key;
    nebula = buildNebula(G);
    nebVer++;
  }
  // Las estrellas solo se reparten de nuevo si cambia el tamaño o el detalle: al cambiar
  // únicamente la resolución interna (gobernador) no «saltan» de sitio
  if (key !== starKey || !starList) {
    starKey = key;
    buildStars(G);
  }
}
let starKey = '';

// Deriva y paralaje de una capa: 2 = estrellas brillantes vivas (las de delante)
// Menú: deriva diagonal lenta + puntero · Partida: deriva mínima + satélite
function layerShift(G, rt, layer, menuMix, out) {
  const depth = LAYER_PARALLAX[layer] / LAYER_PARALLAX[2];
  const m = Math.min(G.W, G.H);
  // en partida la deriva sigue, más lenta que en el menú (PC: algo más viva, se nota que se mueve)
  const drift = rt * LAYER_DRIFT[layer] * ((DEEP ? 0.45 : 0.3) + menuMix * (DEEP ? 0.55 : 0.7));
  out.x = -drift - pointer.x * 26 * depth * menuMix - G.sat.x * m * LAYER_PARALLAX[layer] * (1 - menuMix);
  out.y = drift * 0.35 - pointer.y * 16 * depth * menuMix - G.sat.y * m * LAYER_PARALLAX[layer] * (1 - menuMix);
}

const P = { x: 0, y: 0 };

// Estrellas brillantes vivas: una orden cada una (o un quad del lote WebGL). Respiración muy
// sutil (±6 %) y, las variables, un ciclo lento de brillo. Sin giro ni titileo: en el
// espacio la luz de una estrella es estable.
function drawHeroes(ctx, G, rt, menuMix) {
  const A = atlas();
  const d = G.dpr;
  const { W, H } = G;
  layerShift(G, rt, 2, menuMix, P);
  ctx.globalCompositeOperation = 'lighter';
  for (const s of heroes) {
    const x = ((((s.x * W + P.x) % W) + W) % W) * d;
    const y = ((((s.y * H + P.y) % H) + H) % H) * d;
    // Titileo (centelleo atmosférico): cada estrella a su ritmo (0,5–1,4 Hz según su fase),
    // con un temblor rápido encima y, de vez en cuando, un destello más fuerte. Solo cambia el
    // brillo: cuesta lo mismo que antes y el cielo se ve vivo.
    const f = 0.5 + ((s.ph * 7.3) % 0.9);
    let b = 0.8 + 0.14 * Math.sin(rt * f * TAU + s.ph) + 0.06 * Math.sin(rt * 7.1 + s.ph * 3);
    const g = Math.sin(rt * 0.23 + s.ph * 5.1);
    if (g > 0.96) b += (g - 0.96) * 6; // destello ocasional
    if (s.varP) b *= 0.78 + 0.22 * Math.sin((rt / s.varP) * TAU + s.ph);
    const fs = s.size * d * (0.92 + 0.08 * b);
    ctx.globalAlpha = Math.min(1, (0.7 + 0.3 * s.m) * b);
    blit(ctx, A, AT.flare[s.ci], x - fs, y - fs, fs * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// Estrellas fugaces: el mismo código que la pantalla de carga (index.html · src-stars).
// En partida salen menos, más pequeñas y más tenues, para no confundirse con los meteoros.
let shooting = null;
const PAUSE = [[7, 7], [2.5, 4]]; // s entre una y otra: partida · menú
function drawMeteors(ctx, G, dt, menuMix) {
  shooting ??= globalThis.ShootingStars?.(() => canvas(1, 1));
  if (shooting?.tick(dt, G.W, G.H, PAUSE[menuMix > 0.5 ? 1 : 0], menuMix > 0.5 ? 1 : 0.68)) shooting.draw(ctx, G.dpr, 0.78 + 0.22 * menuMix);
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

// menuMix: 1 = menú · 0 = partida. playDrawn: el fondo horneado de la partida ya está pintado
// debajo (backdrop.js, durante la transición): el del menú se funde encima con menuMix.
export function drawStarfield(ctx, G, rt, dt, menuMix = 1, playDrawn = false) {
  const { W, H, dpr } = G;
  const play = 1 - menuMix;
  // Nebulosa + estrellas del menú, con un paralaje mínimo del puntero (1:1, píxeles enteros)
  if (menuMix > 0.001) {
    const nx = -pointer.x * 8 * menuMix - W * 0.03;
    const ny = -pointer.y * 5 * menuMix - H * 0.03;
    ctx.globalAlpha = playDrawn ? menuMix : 1;
    ctx.drawImage(getMenuSky(G), Math.round(nx * dpr), Math.round(ny * dpr));
    ctx.globalAlpha = 1;
    if (!DEEP) drawTwinkles(ctx, rt, Math.round(nx * dpr) + G.W * 0.03 * dpr, Math.round(ny * dpr) + G.H * 0.03 * dpr, dpr, playDrawn ? menuMix : 1);
  }
  // transición: las que titilan del fondo de la partida, que va debajo
  if (!DEEP && playDrawn && play > 0.001) playTwinkles(ctx, G, rt, play);
  // PC: las estrellas cercanas vivas con su deriva y paralaje (menú, partida y transición)
  if (DEEP && !(G.dark > 0.98 && menuMix < 0.01)) drawStarLayers(ctx, G, rt, menuMix);
  // (respaldo: si la partida no tenía su fondo listo, su nebulosa sin estrellas)
  if (play > 0.001 && !playDrawn) {
    ctx.globalAlpha = menuMix > 0.001 ? play : 1;
    ctx.drawImage(skyNebula(G), -W * 0.03 * dpr, -H * 0.03 * dpr, W * 1.06 * dpr, H * 1.06 * dpr);
    ctx.globalAlpha = 1;
  }
  if (!(G.dark > 0.6 && menuMix < 0.01)) drawHeroes(ctx, G, rt, menuMix);
  drawDust(ctx, G, rt, menuMix);
  drawMeteors(ctx, G, dt, menuMix);
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  nebula = ATLAS = menuSky = deep = null;
  AT.flare.length = AT.glow.length = AT.dot.length = 0;
  nebKey = starKey = '';
  shooting?.reset();
});
