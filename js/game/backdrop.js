// Fondo: orquesta capas independientes.
//   starfield.js  cielo (nebulosa, estrellas, estrellas fugaces) — compartido
//   menuScene.js  composición del menú (planetas, luna orbitando, debris a la deriva)
//   playScene.js  planetas lejanos de la partida
//   + aquí: zona orbital del juego (anillo de saturación y radio de escape)
// Menú y partida no comparten posiciones ni cámara: al cambiar de fase se funden.
import { BALANCE as B } from '../config/balance.js';
import { rgba, mix as mixColor } from './color.js';
import { TAU } from './physics.js';
import { buildStarfield, drawStarfield, warmStarfield } from './space/starfield.js';
import { buildPlanets, tickPlanets, drawHomePlanet } from './space/planets.js';
import { buildMenuScene, drawMenuScene } from './space/menuScene.js';
import { buildPlayScene, drawPlayScene, drawPlayFast } from './space/playScene.js';
import { tickPointer } from './space/pointer.js';
import { drawSection, SECTION_SCENES, resetSections } from './space/sections.js';

const GEO = B.geo;
let menuMix = 1; // 1 = escena de menú visible · 0 = escena de partida
// Cada sección del menú (hangar, logros, misiones…) tiene su propio fondo; se funden al cambiar
const secMix = Object.fromEntries(SECTION_SCENES.map((k) => [k, 0]));

// Durante la carga: deja listo lo que la partida necesitará (sin tirones después)
export const warmBackdrop = (G) => warmStarfield(G);

export function buildBackdrop(G) {
  buildStarfield(G);
  buildMenuScene(G);
  buildPlayScene(G);
  buildPlanets(G);
  resetSections(G);
}


// Píxeles de dispositivo, transformación identidad.
export function drawSky(ctx, G, rt, dt) {
  tickPointer(rt, dt);
  tickPlanets(G);
  const target = G.phase === 'menu' ? 1 : 0;
  menuMix += (target - menuMix) * (1 - Math.exp(-4 * dt));
  if (Math.abs(target - menuMix) < 0.003) menuMix = target;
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
  if (cover < 1 && menuMix === 0 && drawPlayFast(ctx, G, rt, dt)) {
    // partida a pleno: fondo horneado en una sola capa (ver playScene.drawPlayFast)
  } else if (cover < 1) {
    drawStarfield(ctx, G, rt, dt, menuMix);
    if (menuMix < 1) drawPlayScene(ctx, G, rt, dt, 1 - menuMix);
    if (menuMix > 0) drawMenuScene(ctx, G, rt, dt, menuMix);
  }
  for (const id of SECTION_SCENES) if (secMix[id] > 0) drawSection(ctx, G, rt, id, secMix[id]);
}

// Coordenadas de mundo (la transformación de cámara ya está aplicada).
export function drawOrbitZone(ctx, G, rt) {
  const lw = 1 / G.S;
  const sat = Math.round(Math.min(1, G.saturation) * 20) / 20; // cuantizado: limita colores distintos
  const col = sat < 0.6 ? mixColor('#22d3ee', '#fbbf24', sat / 0.6) : mixColor('#fbbf24', '#f43f5e', (sat - 0.6) / 0.4);
  const alarm = G.overload > 0 ? 0.5 + 0.5 * Math.sin(rt * 14) : 0;

  ctx.beginPath();
  ctx.arc(0, 0, GEO.ringOut, 0, TAU);
  ctx.arc(0, 0, GEO.ringIn, 0, TAU, true);
  ctx.fillStyle = rgba(col, 0.035 + sat * 0.07 + alarm * 0.08);
  ctx.fill();

  ctx.lineWidth = lw * 1.2;
  ctx.strokeStyle = rgba(col, 0.32 + alarm * 0.4);
  ctx.beginPath();
  ctx.arc(0, 0, GEO.ringOut, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rgba(col, 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, GEO.ringIn, 0, TAU);
  ctx.stroke();

  // Radio de escape: anillo punteado giratorio con marcas cada 30°
  ctx.save();
  ctx.rotate(rt * 0.03);
  ctx.setLineDash([0.008, 0.016]);
  ctx.strokeStyle = 'rgba(192,132,252,.32)';
  ctx.beginPath();
  ctx.arc(0, 0, GEO.escape, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(192,132,252,.5)';
  ctx.lineWidth = lw * 1.6;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.moveTo(Math.cos(a) * (GEO.escape - 0.012), Math.sin(a) * (GEO.escape - 0.012));
    ctx.lineTo(Math.cos(a) * (GEO.escape + 0.012), Math.sin(a) * (GEO.escape + 0.012));
  }
  ctx.stroke();
  ctx.restore();
}

export function drawPlanet(ctx, G, rt) {
  drawHomePlanet(ctx, G, rt);
}
