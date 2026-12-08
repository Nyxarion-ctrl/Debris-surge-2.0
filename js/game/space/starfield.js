// Cielo profundo: nebulosa volumétrica por ruido, banda galáctica, polvo oscuro,
// estrellas por temperatura en 3 capas de parallax con centelleo, destellos de difracción
// y estrellas fugaces. Todo lo estático se hornea en una textura; en el loop solo se dibujan
// las ~300 estrellas vivas y los meteoros.
import { createNoise, smooth } from './noise.js';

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
let stars = null; // Float32Array: x, y, size, phase, speed, layer, color, flare
let order = null; // índices ordenados por color: menos cambios de fillStyle
const flares = new Map();
const meteors = Array.from({ length: 3 }, () => ({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, len: 0, color: '' }));
let nextMeteor = 2;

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
      let r = 3 + teal * 6 + violet * 44 + magenta * 62 + band * 22;
      let g = 6 + teal * 46 + violet * 12 + magenta * 10 + band * 20;
      let b = 16 + teal * 72 + violet * 92 + magenta * 62 + band * 40;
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
  const scale = low ? 0.45 : 0.6;
  const nw = Math.ceil(G.W * G.dpr * scale * 1.06);
  const nh = Math.ceil(G.H * G.dpr * scale * 1.06);
  const c = canvas(nw, nh);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, nw, nh);

  const count = Math.round((nw * nh) / (low ? 420 : 260));
  const sx = nw / gw;
  const sy = nh / gh;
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
    g.globalAlpha = 0.12 + Math.random() ** 2 * 0.6;
    g.fillStyle = STAR_TEMPS[pickTemp()][0];
    const s = Math.random() < 0.92 ? 1 : 1.6;
    g.fillRect(x, y, s, s);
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
// ---------------------------------------------------------------------------------
function buildStars(G) {
  const low = G.quality === 'low';
  const count = Math.round(Math.min(low ? 170 : 320, (G.W * G.H) / (low ? 4200 : 2600)));
  stars = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const o = i * 8;
    const layer = i % 3;
    stars[o] = Math.random();
    stars[o + 1] = Math.random();
    stars[o + 2] = LAYER_SIZE[layer] * (0.7 + Math.random() * 0.7);
    stars[o + 3] = Math.random() * TAU;
    stars[o + 4] = 0.6 + Math.random() * 2.6;
    stars[o + 5] = layer;
    stars[o + 6] = pickTemp();
    stars[o + 7] = layer === 2 && Math.random() < 0.16 ? 1 : 0; // destello de difracción
  }
  order = Array.from({ length: count }, (_, i) => i).sort((a, b) => stars[a * 8 + 6] - stars[b * 8 + 6]);
}

export function buildStarfield(G) {
  nebula = buildNebula(G);
  buildStars(G);
}

function spawnMeteor(G) {
  const m = meteors.find((s) => s.life <= 0);
  if (!m) return;
  const fromLeft = Math.random() < 0.5;
  const speed = 520 + Math.random() * 420;
  const ang = (fromLeft ? 0.35 : Math.PI - 0.35) + (Math.random() - 0.5) * 0.4;
  m.x = Math.random() * G.W;
  m.y = Math.random() * G.H * 0.45;
  m.vx = Math.cos(ang) * speed;
  m.vy = Math.sin(ang) * speed;
  m.len = 0.14 + Math.random() * 0.12; // segundos de estela
  m.life = m.max = 0.8 + Math.random() * 0.6;
  m.color = ['#cffafe', '#e9d5ff', '#ffffff', '#bae6fd'][(Math.random() * 4) | 0];
}

// Dibujo en píxeles de dispositivo con transformación identidad.
export function drawStarfield(ctx, G, rt, dt) {
  const { W, H, dpr } = G;
  const menu = G.phase === 'menu';
  const m = Math.min(W, H);
  const px = G.sat.x * m;
  const py = G.sat.y * m;

  // Nebulosa con parallax muy leve
  const nw = W * 1.06 * dpr;
  const nh = H * 1.06 * dpr;
  const par = menu ? 0 : 0.012;
  ctx.drawImage(nebula, (-W * 0.03 - px * par) * dpr, (-H * 0.03 - py * par) * dpr, nw, nh);
  // En partida el cielo se atenúa (sigue al zoom de cámara): la acción manda
  const dim = Math.min(1, Math.max(0, (2.4 - G.cam.z) / 1.4)) * 0.4;
  if (dim > 0.01) {
    ctx.fillStyle = `rgba(3,5,14,${dim.toFixed(2)})`;
    ctx.fillRect(0, 0, W * dpr, H * dpr);
  }

  // Estrellas: pequeñas con fillRect agrupadas por color; las brillantes con sprite
  let lastColor = -1;
  for (let j = 0; j < order.length; j++) {
    const o = order[j] * 8;
    const layer = stars[o + 5];
    const drift = rt * LAYER_DRIFT[layer] * (menu ? 1 : 0.35);
    const pp = menu ? 0 : LAYER_PARALLAX[layer];
    const x = ((((stars[o] * W - drift - px * pp) % W) + W) % W) * dpr;
    const y = ((((stars[o + 1] * H - py * pp) % H) + H) % H) * dpr;
    // Centelleo: onda lenta + parpadeo rápido sutil
    const ph = stars[o + 3];
    const sp = stars[o + 4];
    const tw = 0.55 + 0.35 * Math.sin(rt * sp + ph) + 0.1 * Math.sin(rt * sp * 5.3 + ph * 2);
    const s = stars[o + 2] * dpr;
    const ci = stars[o + 6];
    if (stars[o + 7]) {
      const fs = s * (7 + 2 * tw);
      ctx.globalAlpha = 0.45 + tw * 0.55;
      ctx.drawImage(flareSprite(STAR_TEMPS[ci][0]), x - fs, y - fs, fs * 2, fs * 2);
      lastColor = -1;
      continue;
    }
    if (ci !== lastColor) {
      ctx.fillStyle = STAR_TEMPS[ci][0];
      lastColor = ci;
    }
    ctx.globalAlpha = tw;
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;

  // Estrellas fugaces
  if ((nextMeteor -= dt) <= 0) {
    spawnMeteor(G);
    nextMeteor = (menu ? 3.5 : 7) + Math.random() * (menu ? 5 : 8);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const s of meteors) {
    if (s.life <= 0) continue;
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const k = s.life / s.max;
    const a = Math.min(1, k * 3) * Math.min(1, (1 - k) * 6);
    const hx = s.x * dpr;
    const hy = s.y * dpr;
    const tx = (s.x - s.vx * s.len) * dpr;
    const ty = (s.y - s.vy * s.len) * dpr;
    const gr = ctx.createLinearGradient(hx, hy, tx, ty);
    gr.addColorStop(0, s.color);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a;
    ctx.strokeStyle = gr;
    ctx.lineWidth = 1.8 * dpr;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    const hs = 7 * dpr;
    ctx.drawImage(glowSprite(s.color), hx - hs, hy - hs, hs * 2, hs * 2);
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
  ctx.globalCompositeOperation = 'source-over';
}
