// Cielo profundo: nebulosa volumétrica por ruido, banda galáctica, polvo oscuro, estrellas
// realistas y estrellas fugaces.
//
// Las ESTRELLAS (reparto, imágenes, horneado y las vivas) y las FUGACES son código compartido con la
// pantalla de carga: index.html · src-stars (StarField y ShootingStars). Aquí, cómo se colocan en
// el menú, en las secciones y en la partida, y la nebulosa.
import { bakeSun } from './sun.js';
import { baked, onRebake } from '../../core/baked.js';
import { createNoise, smooth } from './noise.js';
import { G as GAME } from '../../core/state.js';
import { pointer } from './pointer.js';

const TAU = Math.PI * 2;

const LAYER_PARALLAX = [0.006, 0.014, 0.03];
const LAYER_DRIFT = [1.2, 2.4, 4.2]; // px/s de deriva en el menú

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

let nebula = null;
const flares = baked(new Map());

// Mota de polvo desenfocada (Ultra)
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

// Sin el código compartido (index.html viejo en caché junto a módulos nuevos) la carga se reintenta
// sola (index.html · __bootRetry)
if (typeof document !== 'undefined' && !globalThis.StarField) throw new Error('index.html anterior');
const stars = globalThis.StarField(() => canvas(1, 1));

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
    g.fillStyle = stars.TEMPS[stars.pick(Math.random())][0];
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
//  Estrellas: reparto y fondos horneados
// ---------------------------------------------------------------------------------
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const DEEP = !TOUCH; // PC: las cercanas más vivas van con su paralaje; en táctil, todas en el fondo
let starVer = 0;
let menuSky = null; // nebulosa del menú + estrellas, horneada a la resolución de la pantalla
let playMask = []; // discos [x, y, r] (px CSS) de los planetas de la partida: nada brilla a través

function buildStars(G) {
  stars.build(G.W, G.H, G.quality === 'low' ? 'low' : G.ultra ? 'ultra' : 'high', TOUCH ? 1 : 0);
  starVer++;
  menuSky = null;
  buildDust(G, (G.W * G.H) / 1e5);
}

// Versión del reparto (los fondos horneados la llevan dentro: se rehacen al cambiar)
export const starVersion = () => starVer;

// Hornea las estrellas del fondo de la partida: (ox, oy) = dónde cae el px CSS (0, 0);
// k = px del lienzo por px CSS. Una vez por fondo; en el juego no cuestan nada.
export function bakeStars(g, ox, oy, k, mask) {
  playMask = mask;
  stars.bake(g, ox, oy, k, mask);
}

// Estrellas para los fondos de las secciones del menú (Hangar, Logros…): el mismo estilo
// realista (punto redondo del color de su temperatura, halo suave en las más brillantes)
// horneado una vez en su base. r = azar con semilla de la sección; d = px por px CSS.
export function bakeSectionStars(g, w, h, d, n, r) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const m = r() ** 3; // muchas tenues, pocas brillantes
    stars.one(g, x, y, (1.1 + m * 2.6) * d, m, stars.pick(r()), m > 0.4);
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
  stars.bake(g, G.W * 0.03 * d, G.H * 0.03 * d, d);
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

// Estrellas que titilan, en su sitio exacto del fondo de la partida (playScene.drawPlayBase)
function playTwinkles(ctx, G, rt, alpha) {
  if (TOUCH && !GAME.gfx.twk) return;
  const d = G.dpr;
  const m = Math.min(G.W, G.H);
  const k = Math.ceil(G.W * 1.08 * d) / (G.W * 1.08);
  const x0 = Math.round((-G.W * 0.04 - G.sat.x * m * 0.2 * 0.035) * d) + G.W * 0.04 * k;
  const y0 = Math.round((-G.H * 0.04 - G.sat.y * m * 0.2 * 0.035) * d) + G.H * 0.04 * k;
  stars.twinkle(ctx, rt, x0, y0, k, alpha, playMask);
}

// PC: cercanas con paralaje (1) y, en todos, las brillantes (2)
function drawMoving(ctx, G, rt, menuMix) {
  const dark = (1 - menuMix) * (G.dark ?? 0); // el eclipse las apaga
  const mask = menuMix < 0.01 ? playMask : undefined;
  layerShift(G, rt, 1, menuMix, P);
  if (DEEP) stars.near(ctx, G.dpr, P.x, P.y, 1 - dark, mask);
  if (dark > 0.6) return;
  layerShift(G, rt, 2, menuMix, P);
  stars.heroes(ctx, rt, G.dpr, P.x, P.y, 1, mask);
}

// Partida: solo lo vivo; el fondo horneado ya lleva la nebulosa y las estrellas quietas.
// gctx: lote WebGL (todas son imágenes de dos lienzos). Las fugaces se quedan en 2D, encima.
export function drawLiveStars(ctx, G, rt, dt, gctx = null) {
  const g = gctx || ctx;
  playTwinkles(g, G, rt, 1 - (G.dark ?? 0));
  drawMoving(g, G, rt, 0);
  drawDust(g, G, rt, 0);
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
  if (key !== starKey) {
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
    if (DEEP || GAME.gfx.twk) stars.twinkle(ctx, rt, Math.round(nx * dpr) + W * 0.03 * dpr, Math.round(ny * dpr) + H * 0.03 * dpr, dpr, playDrawn ? menuMix : 1);
  }
  // transición: las que titilan del fondo de la partida, que va debajo
  if (playDrawn && play > 0.001) playTwinkles(ctx, G, rt, play * (1 - (G.dark ?? 0)));
  // (respaldo: si la partida no tenía su fondo listo, su nebulosa sin estrellas)
  if (play > 0.001 && !playDrawn) {
    ctx.globalAlpha = menuMix > 0.001 ? play : 1;
    ctx.drawImage(skyNebula(G), -W * 0.03 * dpr, -H * 0.03 * dpr, W * 1.06 * dpr, H * 1.06 * dpr);
    ctx.globalAlpha = 1;
  }
  drawMoving(ctx, G, rt, menuMix);
  drawDust(ctx, G, rt, menuMix);
  drawMeteors(ctx, G, dt, menuMix);
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  nebula = menuSky = null;
  stars.reset();
  nebKey = starKey = '';
  shooting?.reset();
});
