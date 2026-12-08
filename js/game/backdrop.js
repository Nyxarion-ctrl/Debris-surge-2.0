// Fondo: nebulosa pre-renderizada, estrellas en 3 capas con parallax y destellos, cometas,
// planeta con rotación de superficie y la zona orbital (anillo + radio de escape).
import { BALANCE as B } from '../config/balance.js';
import { MENU_ZOOM } from '../core/state.js';
import { glowDot } from './sprites.js';
import { rgba, mix } from './color.js';
import { rand, TAU } from './physics.js';

const STAR_COLORS = ['#ffffff', '#cffafe', '#e9d5ff', '#fde68a', '#a5f3fc'];
const LAYERS = [0.004, 0.01, 0.022]; // parallax por capa
const GEO = B.geo;

let stars = null; // [x, y, size, phase, speed, layer, color] por estrella
let nebula = null;
let surface = null;
let shade = null;
let comet = { t: 0, life: 0, x: 0, y: 0, vx: 0, vy: 0 };

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export function buildBackdrop(G) {
  const low = G.quality === 'low';
  const count = Math.round(Math.min(low ? 220 : 380, (G.W * G.H) / (low ? 4200 : 2600)));
  stars = new Float32Array(count * 7);
  for (let i = 0; i < count; i++) {
    const o = i * 7;
    const layer = i % 3;
    stars[o] = Math.random();
    stars[o + 1] = Math.random();
    stars[o + 2] = [0.55, 0.9, 1.4][layer] * rand(0.7, 1.35);
    stars[o + 3] = rand(0, TAU);
    stars[o + 4] = rand(0.6, 2.2);
    stars[o + 5] = layer;
    stars[o + 6] = Math.random() < 0.7 ? 0 : 1 + ((Math.random() * 4) | 0);
  }
  nebula = buildNebula(G, low);
  buildPlanet(G);
}

function buildNebula(G, low) {
  const s = low ? 0.35 : 0.5;
  const w = Math.ceil(G.W * s * 1.1);
  const h = Math.ceil(G.H * s * 1.1);
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, '#071229');
  base.addColorStop(0.55, '#0b0d26');
  base.addColorStop(1, '#150a2b');
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const m = Math.max(w, h);
  const blobs = [
    [0.12, 0.2, 0.55, '#0e7490', 0.22], [0.85, 0.15, 0.5, '#6d28d9', 0.2],
    [0.72, 0.9, 0.6, '#a21caf', 0.13], [0.2, 0.85, 0.5, '#1d4ed8', 0.14],
    [0.5, 0.45, 0.35, '#312e81', 0.12],
  ];
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, r, col, a] of blobs) {
    const gr = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * m);
    gr.addColorStop(0, rgba(col, a));
    gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }
  // Polvo fino horneado en la textura (coste cero en el loop)
  g.fillStyle = 'rgba(200,220,255,.05)';
  for (let i = 0; i < w * h * 0.004; i++) g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
  g.globalCompositeOperation = 'source-over';
  const vig = g.createRadialGradient(w / 2, h / 2, m * 0.25, w / 2, h / 2, m * 0.75);
  vig.addColorStop(0, 'rgba(2,4,12,0)');
  vig.addColorStop(1, 'rgba(2,4,12,.7)');
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);
  return c;
}

function buildPlanet(G) {
  // Textura al tamaño del zoom del menú para que se vea nítida en ambos encuadres.
  const D = Math.ceil(GEO.planetR * 2 * G.U * G.dpr * (G.quality === 'low' ? MENU_ZOOM * 0.7 : MENU_ZOOM));
  // Franja de superficie repetible horizontalmente: se desplaza para simular rotación.
  surface = canvas(D * 2, D);
  const g = surface.getContext('2d');
  const sea = g.createLinearGradient(0, 0, 0, D);
  sea.addColorStop(0, '#0c4a6e');
  sea.addColorStop(0.5, '#0e3b62');
  sea.addColorStop(1, '#082040');
  g.fillStyle = sea;
  g.fillRect(0, 0, D * 2, D);
  const land = ['#0f766e', '#15803d', '#0d9488'];
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * D * 2;
    const y = D * rand(0.15, 0.85);
    const r = D * rand(0.06, 0.18);
    g.fillStyle = rgba(land[i % 3], 0.85);
    for (const dx of [0, -D * 2, D * 2]) {
      g.beginPath();
      g.ellipse(x + dx, y, r * 1.6, r, rand(-0.4, 0.4), 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = 'rgba(255,255,255,.22)';
  for (let i = 0; i < 9; i++) g.fillRect(0, D * rand(0.1, 0.9), D * 2, D * rand(0.012, 0.035));

  // Sombra, terminador y atmósfera
  const S = Math.ceil(D * 1.5);
  shade = canvas(S, S);
  const h = shade.getContext('2d');
  const c = S / 2;
  const r = D / 2;
  const term = h.createRadialGradient(c - r * 0.45, c - r * 0.45, r * 0.1, c, c, r * 1.05);
  term.addColorStop(0, 'rgba(255,255,255,.18)');
  term.addColorStop(0.5, 'rgba(0,0,0,0)');
  term.addColorStop(1, 'rgba(1,3,12,.85)');
  h.fillStyle = term;
  h.beginPath();
  h.arc(c, c, r, 0, TAU);
  h.fill();
  const atm = h.createRadialGradient(c, c, r * 0.92, c, c, r * 1.45);
  atm.addColorStop(0, 'rgba(103,232,249,.55)');
  atm.addColorStop(0.25, 'rgba(56,189,248,.22)');
  atm.addColorStop(1, 'rgba(56,189,248,0)');
  h.fillStyle = atm;
  h.fillRect(0, 0, S, S);
}

// Coordenadas de pantalla en píxeles de dispositivo.
export function drawSky(ctx, G, rt, dt) {
  const { W, H, dpr } = G;
  const px = G.sat.x * G.U;
  const py = G.sat.y * G.U;
  const nw = W * 1.1 * dpr;
  const nh = H * 1.1 * dpr;
  ctx.drawImage(nebula, -W * 0.05 * dpr - px * 0.02 * dpr, -H * 0.05 * dpr - py * 0.02 * dpr, nw, nh);

  const n = stars.length / 7;
  for (let i = 0; i < n; i++) {
    const o = i * 7;
    const layer = stars[o + 5];
    const par = LAYERS[layer];
    const x = ((((stars[o] * W - px * par + rt * (layer + 1) * 1.5) % W) + W) % W) * dpr;
    const y = ((((stars[o + 1] * H - py * par) % H) + H) % H) * dpr;
    const tw = 0.55 + 0.45 * Math.sin(rt * stars[o + 4] + stars[o + 3]);
    const s = stars[o + 2] * dpr;
    const col = STAR_COLORS[stars[o + 6]];
    ctx.globalAlpha = tw;
    if (layer === 2 && i % 9 === 0) {
      // Destello con cruz (estrellas brillantes)
      ctx.drawImage(glowDot(col), x - s * 3, y - s * 3, s * 6, s * 6);
      ctx.fillStyle = col;
      ctx.globalAlpha = tw * 0.6;
      ctx.fillRect(x - s * 5, y - 0.5 * dpr, s * 10, dpr);
      ctx.fillRect(x - 0.5 * dpr, y - s * 5, dpr, s * 10);
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;
  drawComet(ctx, G, rt, dt);
}

function drawComet(ctx, G, rt, dt) {
  const c = comet;
  if (c.life <= 0) {
    if (rt < c.t) return;
    const fromLeft = Math.random() < 0.5;
    Object.assign(c, {
      x: fromLeft ? -40 : G.W + 40, y: rand(0, G.H * 0.5),
      vx: (fromLeft ? 1 : -1) * rand(380, 560), vy: rand(90, 200),
      life: 2.2, t: rt + rand(7, 14),
    });
  }
  c.life -= dt;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  const d = G.dpr;
  const tx = c.x - c.vx * 0.22;
  const ty = c.y - c.vy * 0.22;
  const gr = ctx.createLinearGradient(c.x * d, c.y * d, tx * d, ty * d);
  gr.addColorStop(0, 'rgba(224,250,255,.9)');
  gr.addColorStop(1, 'rgba(165,243,252,0)');
  ctx.strokeStyle = gr;
  ctx.lineWidth = 1.6 * d;
  ctx.beginPath();
  ctx.moveTo(c.x * d, c.y * d);
  ctx.lineTo(tx * d, ty * d);
  ctx.stroke();
}

// Coordenadas de mundo (la transformación ya está aplicada).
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
  const r = GEO.planetR;
  const D = surface.height;
  const k = (2 * r) / D; // px de textura → u
  const off = ((rt * 0.035 * D) % (D * 2)) * k;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  ctx.drawImage(surface, -r - off, -r, D * 2 * k, 2 * r);
  ctx.drawImage(surface, -r - off + D * 2 * k, -r, D * 2 * k, 2 * r);
  ctx.restore();
  const S = shade.width * k;
  ctx.drawImage(shade, -S / 2, -S / 2, S, S);
}
