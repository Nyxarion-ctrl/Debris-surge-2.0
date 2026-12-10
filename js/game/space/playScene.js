// Escena de PARTIDA: composición propia, distinta de la del menú (otro sector del
// espacio). Nada se comparte con el menú salvo el motor de planetas:
//  · Aurelia, gigante de hielo con anillo fino, y Kora, desierto rojo: planetas que solo
//    existen aquí, lejanos y en los huecos que deja el HUD.
//  · Zéfira, gigante de tormentas coral con huracán, relámpagos y dos lunas que la orbitan.
//  · Una estrella lejana que asoma por un borde con rayos de luz suaves.
//  · Un cinturón de asteroides tenue que cruza el fondo en diagonal.
//  · Una estación orbital diminuta que gira despacio con su baliza.
// Todo con parallax leve según la posición del satélite y sin competir con la acción.
// El planeta hogar no está aquí: pertenece al mundo del juego (renderer → drawHomePlanet).
import { BALANCE as B } from '../../config/balance.js';
import { wantPlanet, drawPlanetBody } from './planets.js';
import { createNoise } from './noise.js';
import { playNebula, nebulaVersion, drawLiveStars } from './starfield.js';

const TAU = Math.PI * 2;

// x, y en fracción de pantalla · r en fracción de min(ancho, alto) · depth: parallax
const LAYOUT = {
  land: {
    aurelia: { x: 0.12, y: 0.57, r: 0.085, depth: 0.4 }, // anillo entero dentro de la pantalla
    kora: { x: 0.91, y: 0.33, r: 0.042, depth: 0.28 },
    zefira: { x: 0.3, y: 0.165, r: 0.048, depth: 0.22 },
    station: { x: 0.885, y: 0.64, s: 0.022, depth: 0.5 },
    sun: { x: 0.985, y: -0.06, s: 0.5 },
    belt: { x0: -0.1, y0: 0.95, x1: 1.1, y1: 0.18 },
  },
  // Vertical: los planetas pequeños fuera del anillo de juego (arriba, entre el HUD y el
  // anillo) y algo más tenues, para que nunca se confundan con piezas
  port: {
    aurelia: { x: 0.25, y: 0.84, r: 0.09, depth: 0.4 },
    kora: { x: 0.85, y: 0.19, r: 0.036, depth: 0.28, a: 0.62 },
    zefira: { x: 0.13, y: 0.2, r: 0.032, depth: 0.22, a: 0.6 },
    station: { x: 0.66, y: 0.83, s: 0.026, depth: 0.5 },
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

// Cinturón de asteroides horneado: miles de rocas diminutas en una banda difusa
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
  const L = Math.hypot(bx - ax, by - ay);
  const nx = -(by - ay) / L;
  const ny = (bx - ax) / L;
  const width = Math.min(w, h) * 0.07;
  // polvo difuso de la banda
  for (let i = 0; i < 60; i++) {
    const t = i / 60;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    const r = width * (1.2 + N.fbm(t * 4, 0.3, 0.7, 3));
    const gr = g.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, 'rgba(148,163,184,.035)');
    gr.addColorStop(1, 'rgba(148,163,184,0)');
    g.fillStyle = gr;
    g.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // rocas: más densas en el centro de la banda, con grumos
  const n = low ? 900 : 1800;
  for (let i = 0; i < n; i++) {
    const t = Math.random();
    const clump = N.fbm(t * 9, 0.5, 0.5, 3);
    if (Math.random() > clump * 1.3) continue;
    const off = (Math.random() + Math.random() + Math.random() - 1.5) * width;
    const px = ax + (bx - ax) * t + nx * off;
    const py = ay + (by - ay) * t + ny * off;
    const s = (Math.random() ** 3 * 2.2 + 0.5) * G.dpr * k;
    const lit = Math.random();
    g.globalAlpha = 0.25 + lit * 0.45;
    g.fillStyle = lit > 0.85 ? '#e2e8f0' : lit > 0.5 ? '#94a3b8' : '#64748b';
    g.beginPath();
    g.ellipse(px, py, s, s * (0.6 + Math.random() * 0.4), Math.random() * TAU, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  return c;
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
  wantPlanet('home', B.geo.planetR * G.U * 2 * G.dpr * 1.2);
  belt = buildBelt(G, lay);
  rays = buildRays(Math.round(m * lay.sun.s * 2 * G.dpr));
  base = null;
}

function buildBase(G) {
  const lay = LAYOUT[orient];
  const neb = playNebula(G);
  const w = belt.width;
  const h = belt.height;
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
  g.fillStyle = 'rgba(3,5,14,.25)'; // en partida el cielo se atenúa: la acción manda
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.9;
  g.drawImage(belt, 0, 0);
  g.globalAlpha = 0.64;
  g.globalCompositeOperation = 'lighter';
  const S = (rays.width / G.dpr) * sx;
  g.drawImage(rays, (lay.sun.x * G.W + G.W * 0.04) * sx - S / 2, (lay.sun.y * G.H + G.H * 0.04) * sx - S / 2, S, S);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  base = c;
  baseVer = nebulaVersion();
}

// Partida a pleno (sin fundido con el menú): fondo horneado + estrellas vivas + planetas
export function drawPlayFast(ctx, G, rt, dt) {
  if (!belt) return false;
  if (!base || baseVer !== nebulaVersion()) buildBase(G);
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const px = -G.sat.x * m * 0.2 * 0.035;
  const py = -G.sat.y * m * 0.2 * 0.035;
  ctx.drawImage(base, (-G.W * 0.04 + px) * d, (-G.H * 0.04 + py) * d, G.W * 1.08 * d, G.H * 1.08 * d);
  drawLiveStars(ctx, G, rt, dt);
  drawPlayBodies(ctx, G, rt, 1);
  return true;
}

// Estación orbital diminuta: anillo con radios que gira y una baliza roja que parpadea
function drawStation(ctx, x, y, s, rt, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = a;
  ctx.rotate(rt * 0.12);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = s * 0.14;
  ctx.beginPath();
  ctx.ellipse(0, 0, s, s * 0.42, 0, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * TAU;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(t) * s, Math.sin(t) * s * 0.42);
  }
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-s * 0.18, -s * 0.18, s * 0.36, s * 0.36);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-s * 0.55, -s * 0.05, s * 0.3, s * 0.1);
  ctx.fillRect(s * 0.25, -s * 0.05, s * 0.3, s * 0.1);
  ctx.restore();
  // baliza (sin rotar): destello corto cada 2 s
  const blink = (rt % 2) < 0.12 ? 1 : 0.15;
  ctx.globalAlpha = a * blink;
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.3, s * 0.12, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawPlayScene(ctx, G, rt, dt, alpha) {
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const par = (depth) => [-G.sat.x * m * depth * 0.035, -G.sat.y * m * depth * 0.035];

  // Estrella lejana asomando por el borde (detrás de todo)
  if (rays) {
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
    ctx.drawImage(belt, (-G.W * 0.04 + px) * d, (-G.H * 0.04 + py) * d, G.W * 1.08 * d, G.H * 1.08 * d);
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
  const frozen = G.quality === 'low' || G.opt?.bgAnim === false; // en móvil los planetas de fondo no giran: ahorra batería
  const par = (depth) => [-G.sat.x * m * depth * 0.035, -G.sat.y * m * depth * 0.035];
  for (const id of ['zefira', 'kora', 'aurelia']) {
    const p = lay[id];
    const [px, py] = par(p.depth);
    drawPlanetBody(ctx, id, (p.x * G.W + px) * d, (p.y * G.H + py) * d, p.r * m * d, a * (p.a ?? 1), rt, frozen);
  }
  const st = lay.station;
  const [sx, sy] = par(st.depth);
  drawStation(ctx, (st.x * G.W + sx) * d, (st.y * G.H + sy) * d, st.s * m * d, rt, alpha * 0.75);
  ctx.globalAlpha = 1;
}
