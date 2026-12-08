// Satélite del jugador. Unidad local: 1 = radio de colisión.
//
// Las piezas estáticas (bus con lámina térmica, celdas solares, armazón, antena parabólica,
// radiadores, tobera) se pre-renderizan UNA vez por skin y tamaño en un sprite. En cada frame
// solo se dibuja lo vivo: aura de la skin, llama principal, propulsores laterales, luces de
// navegación, pulso del núcleo y el destello que recorre los paneles.
import { glowDot } from './sprites.js';
import { rgba } from './color.js';
import { TAU } from './physics.js';

const EXT_X = 3.0; // extensión del sprite estático (en radios)
const EXT_Y = 1.9;
const cache = new Map();

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// -------------------------------------------------------------------------------------
//  Geometría de paneles por estilo (también se usa para recortar el destello)
// -------------------------------------------------------------------------------------
const mirror = (pts) => pts.map((v, i) => (i % 2 === 0 ? -v : v));
const PANEL_SHAPES = {
  wide: [[-1.02, -0.52, -2.62, -0.52, -2.62, 0.52, -1.02, 0.52]],
  split: [[-1.02, -0.92, -2.4, -0.92, -2.4, -0.14, -1.02, -0.14], [-1.02, 0.14, -2.4, 0.14, -2.4, 0.92, -1.02, 0.92]],
  delta: [[-1.0, -0.38, -2.8, 0.82, -1.0, 0.62]],
  heavy: [[-1.02, -0.74, -2.66, -0.44, -2.66, 0.44, -1.02, 0.74]],
  prism: [[-1.02, 0, -1.88, -0.82, -2.78, 0, -1.88, 0.82]],
  ring: null, // paneles circulares: se tratan aparte
};
const paths = new Map();

function panelPath(style) {
  if (paths.has(style)) return paths.get(style);
  const p = new Path2D();
  const shapes = PANEL_SHAPES[style];
  if (shapes) {
    for (const s of shapes) {
      for (const pts of [s, mirror(s)]) {
        p.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
        p.closePath();
      }
    }
  } else {
    p.arc(-1.85, 0, 0.82, 0, TAU);
    p.moveTo(2.67, 0);
    p.arc(1.85, 0, 0.82, 0, TAU);
  }
  paths.set(style, p);
  return p;
}

// -------------------------------------------------------------------------------------
//  Pre-render de las piezas estáticas
// -------------------------------------------------------------------------------------
function cells(g, pts, color, cols, rows) {
  const xs = pts.filter((_, i) => i % 2 === 0);
  const ys = pts.filter((_, i) => i % 2 === 1);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  g.save();
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  // Base oscura de la celda con un degradado del color de la skin
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, rgba(color, 0.55));
  gr.addColorStop(0.5, '#0a1430');
  gr.addColorStop(1, rgba(color, 0.4));
  g.fillStyle = gr;
  g.fill();
  g.clip();
  // Rejilla de celdas
  g.strokeStyle = 'rgba(2,6,20,.85)';
  g.lineWidth = 0.05;
  g.beginPath();
  for (let i = 1; i < cols; i++) {
    const x = x0 + ((x1 - x0) * i) / cols;
    g.moveTo(x, y0);
    g.lineTo(x, y1);
  }
  for (let j = 1; j < rows; j++) {
    const y = y0 + ((y1 - y0) * j) / rows;
    g.moveTo(x0, y);
    g.lineTo(x1, y);
  }
  g.stroke();
  // Reflejo fijo diagonal (superficie de vidrio)
  const sh = g.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.6, y1);
  sh.addColorStop(0, 'rgba(255,255,255,.22)');
  sh.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.fillStyle = sh;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.restore();
  // Marco
  g.strokeStyle = color;
  g.lineWidth = 0.08;
  g.stroke();
}

function truss(g, xa, xb) {
  // Brazo de armazón: dos largueros con arriostrado en zigzag
  g.strokeStyle = '#7b8798';
  g.lineWidth = 0.07;
  g.beginPath();
  g.moveTo(xa, -0.09);
  g.lineTo(xb, -0.09);
  g.moveTo(xa, 0.09);
  g.lineTo(xb, 0.09);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = xa + ((xb - xa) * i) / n;
    const b = xa + ((xb - xa) * (i + 1)) / n;
    g.moveTo(a, i % 2 ? 0.09 : -0.09);
    g.lineTo(b, i % 2 ? -0.09 : 0.09);
  }
  g.stroke();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawStatic(g, skin) {
  const c = skin.colors;
  const style = skin.style.panels;

  // Radiadores (aletas inferiores)
  g.fillStyle = '#c7d0dc';
  g.strokeStyle = '#64748b';
  g.lineWidth = 0.04;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 0.28, 0.7);
    g.lineTo(s * 0.62, 0.98);
    g.lineTo(s * 0.62, 1.12);
    g.lineTo(s * 0.28, 0.86);
    g.closePath();
    g.fill();
    g.stroke();
  }

  // Brazos y paneles
  truss(g, -0.62, -1.04);
  truss(g, 0.62, 1.04);
  const shapes = PANEL_SHAPES[style];
  if (shapes) {
    const cols = style === 'heavy' ? 7 : style === 'split' ? 5 : 6;
    const rows = style === 'split' ? 2 : 3;
    for (const s of shapes) {
      cells(g, s, c.a, cols, rows);
      cells(g, mirror(s), c.b, cols, rows);
    }
  } else {
    // Paneles anulares (Quantum)
    for (const [x, col] of [[-1.85, c.a], [1.85, c.b]]) {
      g.save();
      g.translate(x, 0);
      g.strokeStyle = col;
      g.lineWidth = 0.3;
      g.beginPath();
      g.arc(0, 0, 0.66, 0, TAU);
      g.stroke();
      g.strokeStyle = 'rgba(2,6,20,.8)';
      g.lineWidth = 0.04;
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        g.moveTo(Math.cos(a) * 0.51, Math.sin(a) * 0.51);
        g.lineTo(Math.cos(a) * 0.81, Math.sin(a) * 0.81);
      }
      g.stroke();
      g.fillStyle = rgba(col, 0.18);
      g.beginPath();
      g.arc(0, 0, 0.5, 0, TAU);
      g.fill();
      g.restore();
    }
  }

  // Tobera principal
  const nz = g.createLinearGradient(-0.26, 0, 0.26, 0);
  nz.addColorStop(0, '#475569');
  nz.addColorStop(0.5, '#e2e8f0');
  nz.addColorStop(1, '#334155');
  g.fillStyle = nz;
  g.beginPath();
  g.moveTo(-0.16, 0.7);
  g.lineTo(0.16, 0.7);
  g.lineTo(0.27, 0.95);
  g.lineTo(-0.27, 0.95);
  g.closePath();
  g.fill();

  // Bus: cuerpo principal con lámina térmica
  roundRect(g, -0.64, -0.74, 1.28, 1.48, 0.2);
  const body = g.createLinearGradient(-0.64, -0.74, 0.64, 0.74);
  body.addColorStop(0, '#94a3b8');
  body.addColorStop(0.12, c.body);
  body.addColorStop(0.7, c.body);
  body.addColorStop(1, '#03050c');
  g.fillStyle = body;
  g.fill();
  g.save();
  g.clip();
  // Arrugas de la lámina (polígonos tenues fijos)
  g.fillStyle = 'rgba(255,255,255,.07)';
  const folds = [[-0.6, -0.5, -0.1, -0.7, 0.05, -0.3], [0.1, 0.1, 0.6, -0.2, 0.5, 0.4], [-0.5, 0.2, -0.1, 0.6, -0.6, 0.7]];
  for (const f of folds) {
    g.beginPath();
    g.moveTo(f[0], f[1]);
    g.lineTo(f[2], f[3]);
    g.lineTo(f[4], f[5]);
    g.fill();
  }
  // Paneles de servicio y costuras
  g.strokeStyle = rgba(c.b, 0.55);
  g.lineWidth = 0.035;
  g.strokeRect(-0.44, -0.56, 0.88, 0.3);
  g.strokeRect(-0.44, 0.3, 0.88, 0.28);
  g.beginPath();
  g.moveTo(-0.64, -0.14);
  g.lineTo(0.64, -0.14);
  g.stroke();
  g.restore();
  g.strokeStyle = c.a;
  g.lineWidth = 0.08;
  g.stroke();
  // Remaches
  g.fillStyle = 'rgba(226,232,240,.75)';
  for (const [x, y] of [[-0.5, -0.6], [0.5, -0.6], [-0.5, 0.6], [0.5, 0.6]]) {
    g.beginPath();
    g.arc(x, y, 0.035, 0, TAU);
    g.fill();
  }

  // Antena parabólica en el techo
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(0.22, -0.74);
  g.lineTo(0.38, -1.02);
  g.stroke();
  g.save();
  g.translate(0.42, -1.12);
  g.rotate(-0.5);
  const dish = g.createLinearGradient(-0.3, 0, 0.3, 0);
  dish.addColorStop(0, '#64748b');
  dish.addColorStop(0.5, '#f1f5f9');
  dish.addColorStop(1, '#475569');
  g.fillStyle = dish;
  g.beginPath();
  g.ellipse(0, 0, 0.32, 0.12, 0, 0, Math.PI);
  g.fill();
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(0, 0.02);
  g.lineTo(0, -0.2);
  g.stroke();
  g.restore();

  // Mástil de antena izquierdo
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(-0.3, -0.74);
  g.lineTo(-0.3, -1.32);
  g.stroke();

  // Marco del lente central
  g.fillStyle = '#050816';
  g.beginPath();
  g.arc(0, 0.06, 0.32, 0, TAU);
  g.fill();
  g.strokeStyle = rgba(c.a, 0.8);
  g.lineWidth = 0.05;
  g.stroke();
}

function staticSprite(skin, ppu) {
  const bucket = Math.max(6, Math.ceil(ppu / 4) * 4);
  const key = `${skin.id}:${bucket}`;
  let spr = cache.get(key);
  if (spr) return spr;
  const w = Math.ceil(EXT_X * 2 * bucket);
  const h = Math.ceil(EXT_Y * 2 * bucket);
  spr = canvas(w, h);
  const g = spr.getContext('2d');
  g.translate(w / 2, h / 2);
  g.scale(bucket, bucket);
  drawStatic(g, skin);
  if (cache.size > 40) cache.clear();
  cache.set(key, spr);
  return spr;
}

// -------------------------------------------------------------------------------------
//  Auras animadas por skin
// -------------------------------------------------------------------------------------
const AURAS = {
  ghost(g, c, t) {
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.6 + i * 0.5) % 1;
      g.strokeStyle = rgba(c.b, 0.45 * (1 - k));
      g.lineWidth = 0.08;
      g.beginPath();
      g.arc(0, 0, 1.9 + k * 1.7, 0, TAU);
      g.stroke();
    }
  },
  sun(g, c, t) {
    g.save();
    g.rotate(t * 0.5);
    g.fillStyle = rgba(c.b, 0.42);
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.beginPath();
      g.moveTo(-0.16, -2.15);
      g.lineTo(0, -2.85 - (i % 2) * 0.45 - Math.sin(t * 4 + i) * 0.12);
      g.lineTo(0.16, -2.15);
      g.fill();
    }
    g.restore();
  },
  ring(g, c, t) {
    g.save();
    g.rotate(-t * 0.35);
    g.strokeStyle = rgba(c.a, 0.5);
    g.lineWidth = 0.1;
    g.beginPath();
    g.arc(0, 0, 2.75, 0, TAU);
    g.stroke();
    g.fillStyle = c.a;
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6);
      g.fillRect(-0.13, -2.94, 0.26, 0.38);
    }
    g.restore();
  },
  orbitals(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.25);
    g.lineWidth = 0.06;
    g.beginPath();
    g.ellipse(0, 0, 2.9, 1.2, 0, 0, TAU);
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = t * 1.6 + (i * TAU) / 3;
      g.drawImage(glowDot(i ? c.a : c.b), Math.cos(a) * 2.9 - 0.5, Math.sin(a) * 1.2 - 0.5, 1, 1);
    }
    g.globalCompositeOperation = 'source-over';
  },
  prism(g, c, t) {
    for (const [col, dir, r] of [[c.a, 1, 2.95], [c.b, -1, 2.5]]) {
      g.save();
      g.rotate(t * 0.4 * dir);
      g.strokeStyle = rgba(col, 0.5);
      g.lineWidth = 0.08;
      g.beginPath();
      for (let i = 0; i < 3; i++) g.lineTo(Math.cos((i / 3) * TAU) * r, Math.sin((i / 3) * TAU) * r);
      g.closePath();
      g.stroke();
      g.restore();
    }
  },
  clock(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.35);
    g.lineWidth = 0.07;
    g.beginPath();
    g.arc(0, 0, 2.8, 0, TAU);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const r0 = i % 3 ? 2.62 : 2.4;
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a) * 2.8, Math.sin(a) * 2.8);
    }
    g.stroke();
    const a = t * 1.2 - Math.PI / 2;
    g.strokeStyle = c.b;
    g.lineWidth = 0.1;
    g.beginPath();
    g.moveTo(Math.cos(a) * 1.5, Math.sin(a) * 1.5);
    g.lineTo(Math.cos(a) * 2.55, Math.sin(a) * 2.55);
    g.stroke();
  },
};

// -------------------------------------------------------------------------------------
//  Piezas vivas
// -------------------------------------------------------------------------------------
function flame(g, c, t, thrust) {
  const f = 0.75 + 0.2 * Math.sin(t * 41) + 0.12 * Math.sin(t * 23) + thrust * 0.9;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.85;
  g.drawImage(glowDot(c.flame), -0.75, 0.62, 1.5, 1.1 + f * 1.4);
  g.globalAlpha = 1;
  // Núcleo blanco + envoltura del color de la skin
  for (const [w, col, k] of [[0.26, c.flame, 1.25], [0.13, '#ffffff', 0.8]]) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-w, 0.95);
    g.quadraticCurveTo(0, 0.95 + f * k * 1.3, w, 0.95);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

// Propulsores laterales: soplidos cortos cuando la nave cambia de dirección.
function rcs(g, c, side, t) {
  if (Math.abs(side) < 0.15) return;
  const s = Math.sign(side);
  const k = Math.min(1, Math.abs(side));
  const flick = 0.7 + 0.3 * Math.sin(t * 60);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = k * flick;
  // Los chorros salen del lado contrario al movimiento
  for (const y of [-0.55, 0.55]) g.drawImage(glowDot(c.flame), -s * 1.05 - 0.45, y - 0.2, 0.9, 0.4);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

function lights(g, c, t, style) {
  // Luces de navegación: roja a babor, verde a estribor, alternadas
  const tip = style === 'ring' ? 2.7 : style === 'delta' || style === 'prism' ? 2.8 : 2.66;
  const on = (t * 1.25) % 1;
  g.globalCompositeOperation = 'lighter';
  for (const [x, col, phase] of [[-tip, '#f43f5e', 0], [tip, '#34d399', 0.5]]) {
    const v = Math.max(0, 1 - Math.abs(on - phase) * 6);
    if (v <= 0) continue;
    g.globalAlpha = v;
    g.drawImage(glowDot(col), x - 0.4, -0.4, 0.8, 0.8);
  }
  // Baliza superior y lente central
  g.globalAlpha = Math.sin(t * 4) > 0.3 ? 1 : 0.2;
  g.drawImage(glowDot(c.a), -0.62, -1.68, 0.64, 0.64);
  g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3);
  g.drawImage(glowDot(c.glow), -0.6, -0.54, 1.2, 1.2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0.06, 0.1, 0, TAU);
  g.fill();
}

// Destello que barre los paneles cada pocos segundos.
function glint(g, style, t) {
  const p = (t * 0.35) % 1;
  if (p > 0.35) return;
  const x = -3 + (p / 0.35) * 6;
  g.save();
  g.clip(panelPath(style));
  const gr = g.createLinearGradient(x - 0.5, -1, x + 0.5, 1);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = gr;
  g.fillRect(-3, -1.2, 6, 2.4);
  g.restore();
}

// -------------------------------------------------------------------------------------
//  API: el contexto ya viene trasladado/rotado/escalado (1 unidad = radio de la nave)
//  boost: 0..1 habilidad activa · thrust: 0..1 velocidad · side: -1..1 giro lateral
// -------------------------------------------------------------------------------------
export function drawSatellite(g, skin, t, boost = 0, thrust = 0, side = 0) {
  const c = skin.colors;
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);

  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.28 + boost * 0.5;
  g.drawImage(glowDot(c.glow), -4.4, -4.4, 8.8, 8.8);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  AURAS[skin.style.aura]?.(g, c, t);

  flame(g, c, t, thrust);
  rcs(g, c, side, t);
  g.drawImage(staticSprite(skin, ppu), -EXT_X, -EXT_Y, EXT_X * 2, EXT_Y * 2);
  glint(g, skin.style.panels, t + skin.id.length);
  lights(g, c, t, skin.style.panels);
}
