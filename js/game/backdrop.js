// Fondo: conecta el cielo (starfield.js), los planetas (planets.js) y la zona orbital
// del juego (anillo de saturación + radio de escape), que se dibuja aquí.
import { BALANCE as B } from '../config/balance.js';
import { rgba, mix } from './color.js';
import { TAU } from './physics.js';
import { buildStarfield, drawStarfield } from './space/starfield.js';
import { buildPlanets, drawScenery, drawHomePlanet } from './space/planets.js';

const GEO = B.geo;

export function buildBackdrop(G) {
  buildStarfield(G);
  buildPlanets(G);
}

// Píxeles de dispositivo, transformación identidad.
export function drawSky(ctx, G, rt, dt) {
  drawStarfield(ctx, G, rt, dt);
  drawScenery(ctx, G, rt, dt);
}

// Coordenadas de mundo (la transformación de cámara ya está aplicada).
export function drawOrbitZone(ctx, G, rt) {
  const lw = 1 / G.S;
  const sat = Math.round(Math.min(1, G.saturation) * 20) / 20; // cuantizado: limita colores distintos
  const col = sat < 0.6 ? mix('#22d3ee', '#fbbf24', sat / 0.6) : mix('#fbbf24', '#f43f5e', (sat - 0.6) / 0.4);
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
