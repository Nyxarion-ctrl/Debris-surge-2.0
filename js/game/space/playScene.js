// Escena de PARTIDA: planetas lejanos y discretos para dar profundidad sin competir con la
// acción. Se mueven con un parallax leve según la posición del satélite.
// El planeta hogar no está aquí: pertenece al mundo del juego (renderer → drawHomePlanet).
import { BALANCE as B } from '../../config/balance.js';
import { wantPlanet, drawPlanetBody } from './planets.js';

const TAU = Math.PI * 2;

const LAYOUT = {
  land: {
    glacia: { x: 0.03, y: 0.13, r: 0.032, depth: 0.3 },
    vex: { x: 0.975, y: 0.87, r: 0.045, depth: 0.25 },
    ignis: { x: 0.03, y: 0.9, r: 0.07, depth: 0.35 },
    nyx: { x: 0.95, y: 0.09, r: 0.12, depth: 0.5 },
  },
  port: {
    glacia: { x: 0.1, y: 0.04, r: 0.03, depth: 0.3 },
    vex: { x: 0.97, y: 0.94, r: 0.04, depth: 0.25 },
    ignis: { x: -0.03, y: 0.9, r: 0.085, depth: 0.35 },
    nyx: { x: 1.05, y: 0.05, r: 0.15, depth: 0.5 },
  },
};
const MOON = { host: 'nyx', id: 'selene', orbit: 1.9, tilt: 0.3, angle: -0.38, period: 40, size: 0.2 };
const ALPHA = 0.55;
let orient = 'land';

export function buildPlayScene(G) {
  orient = G.W >= G.H ? 'land' : 'port';
  const m = Math.min(G.W, G.H);
  for (const [id, p] of Object.entries(LAYOUT[orient])) wantPlanet(id, p.r * m * 2 * G.dpr);
  wantPlanet(MOON.id, LAYOUT[orient].nyx.r * MOON.size * m * 2 * G.dpr);
  // El planeta hogar se ve en el centro del mundo
  wantPlanet('home', B.geo.planetR * G.U * 2 * G.dpr * 1.2);
}

export function drawPlayScene(ctx, G, rt, dt, alpha) {
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const a = alpha * ALPHA;
  const frozen = G.quality === 'low'; // en móvil el fondo de partida no gira: ahorra batería
  for (const [id, p] of Object.entries(lay)) {
    const par = p.depth * 0.035;
    const x = (p.x * G.W - G.sat.x * m * par) * d;
    const y = (p.y * G.H - G.sat.y * m * par) * d;
    const r = p.r * m * d;
    if (id !== MOON.host) {
      drawPlanetBody(ctx, id, x, y, r, a, rt, frozen);
      continue;
    }
    const ang = (rt / MOON.period) * TAU;
    const ex = Math.cos(ang) * r * MOON.orbit;
    const ey = Math.sin(ang) * r * MOON.orbit * MOON.tilt;
    const mx = x + ex * Math.cos(MOON.angle) - ey * Math.sin(MOON.angle);
    const my = y + ex * Math.sin(MOON.angle) + ey * Math.cos(MOON.angle);
    const behind = Math.sin(ang) < 0;
    if (behind) drawPlanetBody(ctx, MOON.id, mx, my, r * MOON.size, a, rt, frozen);
    drawPlanetBody(ctx, id, x, y, r, a, rt, frozen);
    if (!behind) drawPlanetBody(ctx, MOON.id, mx, my, r * MOON.size, a, rt, frozen);
  }
}
