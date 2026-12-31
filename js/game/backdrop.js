// Fondo: orquesta capas independientes.
//   starfield.js  cielo (nebulosa, estrellas, estrellas fugaces) — compartido
//   menuScene.js  composición del menú (planetas, luna orbitando, debris a la deriva)
//   playScene.js  planetas lejanos de la partida
//   + aquí: zona orbital del juego (anillo de saturación y radio de escape)
// Menú y partida no comparten posiciones ni cámara: al cambiar de fase se funden.
import { baked, onRebake } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { rgba, mix as mixColor } from './color.js';
import { TAU } from './physics.js';
import { buildStarfield, drawStarfield, dropMenuSky } from './space/starfield.js';
import { buildPlanets, tickPlanets, drawHomePlanet } from './space/planets.js';
import { buildMenuScene, drawMenuScene } from './space/menuScene.js';
import { buildPlayScene, drawPlayScene, drawPlayFast, drawPlayBase, playBackdrop, tickDusk } from './space/playScene.js';
import { drawColossus } from './space/colossus.js';
import { tangleShare } from './tangle.js';
import { tickPointer } from './space/pointer.js';
import { drawSection, SECTION_SCENES, resetSections } from './space/sections.js';

const GEO = B.geo;
let menuMix = 1; // 1 = escena de menú visible · 0 = escena de partida
// Cada sección del menú (hangar, logros, misiones…) tiene su propio fondo; se funden al cambiar
const secMix = Object.fromEntries(SECTION_SCENES.map((k) => [k, 0]));

// Durante la carga: deja listo lo que la partida necesitará (sin tirones después)
export function warmBackdrop(G) {
  playBackdrop(G); // el fondo de la partida, con la pantalla de carga delante: «Jugar» no da tirón
}

export function buildBackdrop(G) {
  buildStarfield(G);
  buildMenuScene(G);
  buildPlayScene(G);
  buildPlanets(G);
  resetSections(G);
}


// Píxeles de dispositivo, transformación identidad.
// gl: { ctx, flush } del lote WebGL para el fondo de la partida (estrellas y polvo)
export function drawSky(ctx, G, rt, dt, gl = null) {
  tickPointer(rt, dt);
  tickDusk(G, rt);
  tickPlanets(G);
  const target = G.phase === 'menu' ? 1 : 0;
  menuMix += (target - menuMix) * (1 - Math.exp(-4 * dt));
  if (menuMix !== target && Math.abs(target - menuMix) < 0.003) {
    menuMix = target;
    if (!target) dropMenuSky();
  }
  const screen = G.phase === 'menu' ? document.body.dataset.screen : '';
  let cover = 0; // cuánto tapa el fondo de sección (1 = opaco)
  const k = 1 - Math.exp(-6 * dt);
  for (const id of SECTION_SCENES) {
    const tgt = id === screen ? 1 : 0;
    secMix[id] += (tgt - secMix[id]) * k;
    if (Math.abs(tgt - secMix[id]) < 0.003) secMix[id] = tgt;
    cover = Math.max(cover, secMix[id]);
  }
  // Con una sección del todo visible no se pinta el cielo del menú (ahorra trabajo)
  if (cover < 1 && menuMix === 0 && drawPlayFast(ctx, G, rt, dt, gl)) {
    // partida a pleno: fondo horneado en una sola capa (ver playScene.drawPlayFast)
  } else if (cover < 1) {
    // transición menú ↔ partida: el fondo horneado de la partida debajo y el del menú
    // fundiéndose encima (los dos llevan ya sus estrellas)
    if (menuMix < 1) drawPlayBase(ctx, G);
    drawStarfield(ctx, G, rt, dt, menuMix, menuMix < 1);
    if (menuMix < 1) drawPlayScene(ctx, G, rt, dt, 1 - menuMix);
    if (menuMix > 0) drawMenuScene(ctx, G, rt, dt, menuMix);
  }
  for (const id of SECTION_SCENES) if (secMix[id] > 0) drawSection(ctx, G, rt, id, secMix[id]);
}

const ZONE = 384;
let band = null;
const bands = baked(new Map()); // celular: se guardan todos los tonos (crear uno por cambio daba un respingo)
onRebake(() => { band = null; });
function zoneBand(col, k, touch) {
  if (band?.col === col && Math.abs(band.k - k) < 0.002) return band;
  const old = touch && bands.get(col);
  if (old && Math.abs(old.k - k) < 0.002) return (band = old);
  band = Object.assign(document.createElement('canvas'), { width: ZONE, height: ZONE, col, k });
  if (touch) bands.set(col, band);
  const g = band.getContext('2d');
  const r = ZONE / 2 - 1;
  g.fillStyle = col;
  g.beginPath();
  g.arc(ZONE / 2, ZONE / 2, r, 0, TAU);
  g.arc(ZONE / 2, ZONE / 2, r * k, 0, TAU, true);
  g.fill();
  return band;
}

// Coordenadas de mundo (la transformación de cámara ya está aplicada).
export function drawOrbitZone(ctx, G, rt) {
  const lw = 1 / G.S;
  const sat = Math.round(Math.min(1, G.saturation) * 20) / 20; // cuantizado: limita colores distintos
  const col = sat < 0.6 ? mixColor('#22d3ee', '#fbbf24', sat / 0.6) : mixColor('#fbbf24', '#f43f5e', (sat - 0.6) / 0.4);
  const alarm = G.overload > 0 ? 0.5 + 0.5 * Math.sin(rt * 14) : 0;

  // la banda es de un solo color muy tenue: una imagen pequeña estirada (sus bordes quedan bajo las dos
  // líneas). Como trazado, la gráfica tenía que recortar un aro del tamaño de la pantalla cada fotograma
  const rIn = G.ringIn ?? GEO.ringIn;
  const Z = GEO.ringOut * (ZONE / (ZONE - 2));
  ctx.globalAlpha = 0.035 + sat * 0.07 + alarm * 0.08;
  ctx.drawImage(zoneBand(col, rIn / GEO.ringOut, G.touch), -Z, -Z, Z * 2, Z * 2);
  ctx.globalAlpha = 1;
  ctx.lineWidth = lw * 1.2;
  ctx.strokeStyle = rgba(col, 0.32 + alarm * 0.4);
  ctx.beginPath();
  ctx.arc(0, 0, GEO.ringOut, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(col, 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, rIn, 0, TAU);
  ctx.stroke();

  // (el anillo punteado del radio de escape se quitó: no aportaba al diseño)
}

export function drawPlanet(ctx, G, rt) {
  if (G.dark) drawColossus(ctx, G, rt, tangleShare(G));
  drawHomePlanet(ctx, G, rt);
}
