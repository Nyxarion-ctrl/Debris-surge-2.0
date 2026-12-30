// Escena del MENÚ: composición propia, independiente de la partida.
//  · Planetas colocados para lucirse (no tapados por la interfaz), con flotación suave
//    y parallax según el puntero.
//  · El Sol a la izquierda, entero, bajo la insignia del piloto, de donde viene la luz de todos.
//  · Selene, la luna, del lado del Sol: queda fija junto a la Tierra.
//  · Debris a la deriva en varias profundidades (lejos: pequeño y en penumbra; cerca: grande,
//    rápido y nítido) y, de vez en cuando, un fragmento que cruza muy cerca de la cámara.
import { wantPlanet, drawPlanetBody } from './planets.js';
import { drawSunRays, menuScale } from './sun.js';
import { debrisSprite, SPRITE_PAD, glowDot } from '../sprites.js';
import { TYPES } from '../entities.js';
import { pointer } from './pointer.js';
import { DESIGNS } from '../../config/debris.js';
import { HAZARD_DESIGNS } from '../../config/hazards.js';
import { drawAnim } from '../art/anim.js';

const TAU = Math.PI * 2;

// x, y en fracción de pantalla · r en fracción de min(ancho, alto)
// depth: cuánto se mueve con el parallax · bob: amplitud de flotación
// Cada planeta va en un hueco libre de la interfaz (título, holograma y consola), entero
// o casi entero a la vista para que se luzca su diseño. Selene es la luna de la Tierra:
// queda fija a su lado (solo flota levemente), siempre entera a la vista.
const LAYOUT = {
  land: {
    glacia: { x: 0.2, y: 0.83, r: 0.06, depth: 0.7, bob: 0.005 },
    vex: { x: 0.525, y: 0.43, r: 0.042, depth: 0.8, bob: 0.01 },
    nyx: { x: 0.425, y: 0.165, r: 0.115, depth: 0.35, bob: 0.005 },
    ignis: { x: 0.53, y: 0.915, r: 0.085, depth: 0.5, bob: 0.006 },
    selene: { x: 0.098, y: 0.325, r: 0.028, depth: 0.32, bob: 0.003 },
    zefira: { x: 0.968, y: 0.56, r: 0.036, depth: 0.6, bob: 0.006 },
    home: { x: 0.18, y: 0.2, r: 0.115, depth: 0.3, bob: 0.004 },
  },
  // En vertical la consola ocupa desde ~40 % de la altura: todo va en la franja superior
  port: {
    glacia: { x: 0.5, y: 0.085, r: 0.036, depth: 0.7, bob: 0.004 },
    vex: { x: 0.94, y: 0.288, r: 0.032, depth: 0.8, bob: 0.006 },
    nyx: { x: 0.86, y: 0.2, r: 0.09, depth: 0.35, bob: 0.004 },
    ignis: { x: 0.075, y: 0.282, r: 0.056, depth: 0.5, bob: 0.005 },
    selene: { x: 0.202, y: 0.121, r: 0.024, depth: 0.27, bob: 0.003 },
    zefira: { x: 0.9, y: 0.112, r: 0.026, depth: 0.6, bob: 0.004 },
    home: { x: 0.13, y: 0.2, r: 0.1, depth: 0.25, bob: 0.004 },
  },
};
const ORDER = ['zefira', 'glacia', 'vex', 'nyx', 'ignis', 'selene', 'home']; // de lejos a cerca
const PARALLAX = { x: 22, y: 14 }; // px CSS máximos

// Debris que flota en el menú
// Muestra variada del catálogo (sin legendarios: esos se ganan jugando) + peligros.
// El debris va doble para que los peligros sean ~1 de cada 6 piezas.
const SCRAP = DESIGNS.filter((d) => d.cat !== 'legendary').map((d) => d.id);
const FLOAT_TYPES = [...SCRAP, ...SCRAP, ...HAZARD_DESIGNS.map((d) => d.id), 'hulk', 'unstable'];
const items = [];
// Zonas de calma: detrás del título y la consola el debris queda en sombra (sólido, pero deja leer)
const QUIET = ['.title', '.tagline', '.console'];
const zones = [];
let zonesT = 0;

function readZones() {
  zones.length = 0;
  for (const sel of QUIET) {
    const el = document.querySelector(sel);
    const r = el?.getBoundingClientRect();
    if (r && r.width) zones.push(r);
  }
}

// 0 dentro de una zona, 1 lejos; transición suave en los bordes (feather px)
function quietAt(x, y, feather = 36) {
  let k = 1;
  for (const r of zones) {
    const dx = Math.max(r.left - x, 0, x - r.right);
    const dy = Math.max(r.top - y, 0, y - r.bottom);
    k = Math.min(k, Math.min(1, Math.hypot(dx, dy) / feather));
  }
  return k;
}
const flyby = { on: false, t: 0, next: 6 };
let orient = 'land';

const rand = (a, b) => a + Math.random() * (b - a);

function respawn(it, G, edge) {
  const m = Math.min(G.W, G.H);
  it.type = TYPES[FLOAT_TYPES[(Math.random() * FLOAT_TYPES.length) | 0]];
  it.variant = (Math.random() * 4) | 0;
  it.seed = Math.random();
  it.depth = rand(0.35, 1.25);
  it.size = Math.min(it.type.r * m * 1.4 * it.depth, m * 0.03); // el cercano no tapa la escena
  it.fade = 1;
  // Deriva general hacia la izquierda y un poco hacia abajo, con variación
  const sp = rand(5, 16) * it.depth;
  const ang = Math.PI + rand(-0.55, 0.35);
  it.vx = Math.cos(ang) * sp;
  it.vy = -Math.sin(ang) * sp * 0.6 + rand(-3, 3);
  it.rot = rand(0, TAU);
  const spin = it.type.anim?.spin;
  it.lit = Math.min(1, 0.3 + it.depth * 0.62); // 1 cerca · penumbra lejos
  it.vr = (spin ? rand(spin[0], spin[1]) * 0.6 : rand(0.2, 0.5)) * (Math.random() < 0.5 ? -1 : 1);
  it.shade = null;
  const pad = it.size * 3;
  if (edge) {
    // Entra por el borde derecho (o por arriba/abajo) para no "aparecer" a la vista
    if (Math.random() < 0.7) {
      it.x = G.W + pad;
      it.y = rand(0, G.H);
    } else {
      it.x = rand(G.W * 0.3, G.W + pad);
      it.y = Math.random() < 0.5 ? -pad : G.H + pad;
    }
  } else {
    it.x = rand(0, G.W);
    it.y = rand(0, G.H);
  }
}

let itemsKey = '';
export function buildMenuScene(G) {
  orient = G.W >= G.H ? 'land' : 'port';
  const m = Math.min(G.W, G.H);
  for (const [id, p] of Object.entries(LAYOUT[orient])) wantPlanet(id, p.r * m * 2 * G.dpr * 1.05 * menuScale(G));

  const n = G.quality === 'low' ? 9 : 16;
  // Mismo tamaño y detalle (solo cambió la resolución interna): el debris sigue donde está
  const key = `${G.W}x${G.H}:${G.quality}`;
  if (key === itemsKey && items.length === n) return;
  itemsKey = key;
  items.length = 0;
  for (let i = 0; i < n; i++) {
    const it = {};
    respawn(it, G, false);
    items.push(it);
  }
  items.sort((a, b) => a.depth - b.depth);
}

// Todo es sólido: lo lejano y lo que pasa tras el texto se oscurece, no se transparenta. Cada tono se
// tiñe UNA vez (dos imágenes por pieza como mucho). lit: 1 a plena luz · 0 en sombra
function toned(it, d, key, lit) {
  const src = debrisSprite(it.type, it.variant, it.size * d);
  if (lit >= 1) return src;
  if (it[key]?.src === src) return it[key];
  const c = Object.assign(document.createElement('canvas'), { width: src.width, height: src.height });
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = `rgba(7,9,26,${(0.8 * (1 - lit)).toFixed(2)})`;
  g.fillRect(0, 0, c.width, c.height);
  c.trim = src.trim;
  c.src = src;
  return (it[key] = c);
}
function drawDebrisItem(ctx, it, G, alpha, px, py, dt) {
  const d = G.dpr;
  const sx = it.x + px * it.depth;
  const sy = it.y + py * it.depth;
  const target = quietAt(sx, sy);
  it.fade += (target - it.fade) * Math.min(1, dt * 6);
  const img = toned(it, d, 'shade', it.lit);
  const hs = it.size * SPRITE_PAD * d;
  const c = Math.cos(it.rot);
  const s = Math.sin(it.rot);
  ctx.setTransform(c, s, -s, c, sx * d, sy * d);
  // solo la parte visible del sprite (ver sprites.trimBox)
  const [tx, ty, tw] = img.trim;
  const u = (hs * 2) / img.width;
  const bright = it.fade > 0.98 ? 1 : it.fade;
  if (bright < 1) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(toned(it, d, 'dark', 0), tx, ty, tw, tw, -hs + tx * u, -hs + ty * u, tw * u, tw * u);
  }
  ctx.globalAlpha = alpha * bright;
  if (bright > 0.02) ctx.drawImage(img, tx, ty, tw, tw, -hs + tx * u, -hs + ty * u, tw * u, tw * u);
  if (it.type.anim) {
    // Las animaciones van en unidades de radio de la pieza
    const k = it.size * d;
    ctx.setTransform(c * k, s * k, -s * k, c * k, sx * d, sy * d);
    drawAnim(ctx, it.type.anim, performance.now() / 1000, it.seed, ctx.globalAlpha * it.lit);
  }
}

function updateDebris(G, dt) {
  for (const it of items) {
    it.x += it.vx * dt;
    it.y += it.vy * dt;
    it.rot += it.vr * dt;
    const pad = it.size * 4;
    if (it.x < -pad || it.x > G.W + pad * 2 || it.y < -pad * 2 || it.y > G.H + pad * 2) respawn(it, G, true);
  }
  // Paso cercano: un fragmento grande cruza rápido delante de todo
  if (!flyby.on && (flyby.next -= dt) <= 0) {
    respawn(flyby, G, true);
    flyby.depth = 2.6;
    flyby.size = flyby.type.r * Math.min(G.W, G.H) * 3.2;
    flyby.x = G.W + flyby.size * 3;
    flyby.y = rand(G.H * 0.15, G.H * 0.85);
    const sp = rand(140, 210);
    flyby.vx = -sp;
    flyby.vy = rand(-0.25, 0.25) * sp;
    flyby.vr = rand(-1.6, 1.6);
    flyby.lit = 1;
    flyby.fade = 1;
    flyby.on = true;
  }
  if (flyby.on) {
    flyby.x += flyby.vx * dt;
    flyby.y += flyby.vy * dt;
    flyby.rot += flyby.vr * dt;
    if (flyby.x < -flyby.size * 4) {
      flyby.on = false;
      flyby.next = rand(9, 16);
    }
  }
}

// Píxeles de dispositivo. alpha: visibilidad de la escena (fundido con la partida).
export function drawMenuScene(ctx, G, rt, dt, alpha) {
  // fondo quieto: por ajuste, y siempre en celular y tableta (cada planeta en su mejor vista,
  // ver planets.js · DEFS.view; flotan igual, pero no se repintan girando)
  const fz = G.opt?.bgAnim === false || (G.touch && 'still');
  const lay = LAYOUT[orient];
  const m = Math.min(G.W, G.H);
  const d = G.dpr;
  const px = -pointer.x * PARALLAX.x;
  const py = -pointer.y * PARALLAX.y;
  updateDebris(G, dt);
  if ((zonesT -= dt) <= 0) {
    readZones();
    zonesT = 0.5;
  }

  // El Sol va en el cielo horneado (starfield.js); aquí, sus rayos vivos
  drawSunRays(ctx, G, px * 0.1, py * 0.1, rt, alpha);

  // Debris lejano (detrás de los planetas)
  for (const it of items) if (it.depth < 0.8) drawDebrisItem(ctx, it, G, alpha, px, py, dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;

  // Planetas
  const fit = menuScale(G);
  const pos = {};
  ORDER.forEach((id, i) => {
    const p = lay[id];
    const x = (p.x * G.W + px * p.depth) * d;
    const y = (p.y * G.H + py * p.depth + Math.sin(rt * 0.3 + i * 1.7) * p.bob * G.H) * d;
    const r = p.r * m * d * fit;
    pos[id] = { x, y, r };
    drawPlanetBody(ctx, id, x, y, r, alpha, rt, fz);
  });

  // Debris cercano (delante de los planetas)
  for (const it of items) if (it.depth >= 0.8) drawDebrisItem(ctx, it, G, alpha, px, py, dt);
  if (flyby.on) {
    flyby.fade = 1; // el paso cercano es un evento: siempre visible
    drawDebrisItem(ctx, flyby, G, alpha, px, py, 0);
    // Brillo de estela del paso cercano
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.35;
    const gs = flyby.size * 3 * d;
    ctx.drawImage(glowDot(flyby.type.color), (flyby.x + px * 2.6) * d - gs, (flyby.y + py * 2.6) * d - gs, gs * 2, gs * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}
