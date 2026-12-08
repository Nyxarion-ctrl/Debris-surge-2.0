// Modelos de las 10 unidades del hangar (arte estático, pre-renderizado una vez por tamaño).
// Unidad: 1 = radio de colisión de la nave (igual para todas: el juego es justo), pero cada
// modelo tiene su propia silueta, proporciones, motores, luces y puntos de daño.
// Las partes animadas (llamas, luces, auras, rotores…) se dibujan en js/game/ship.js.
import { rgba } from '../color.js';
import { TAU } from '../physics.js';

// =====================================================================================
//  ORBITAL RECON · satélite clásico (bus con lámina térmica y paneles solares)
// =====================================================================================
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

export function panelPath(style) {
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

function metalGrad(g, base, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#e2e8f0');
  gr.addColorStop(0.35, base);
  gr.addColorStop(1, '#0f172a');
  return gr;
}

function reconDraw(g, c0, skin) {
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

  // ── Módulo de propulsión (abajo): rejillas, toberas y patines ──
  const nz = g.createLinearGradient(-0.26, 0, 0.26, 0);
  nz.addColorStop(0, '#475569');
  nz.addColorStop(0.5, '#e2e8f0');
  nz.addColorStop(1, '#334155');
  g.fillStyle = nz;
  g.beginPath();
  g.moveTo(-0.16, 0.86);
  g.lineTo(0.16, 0.86);
  g.lineTo(0.27, 1.08);
  g.lineTo(-0.27, 1.08);
  g.closePath();
  g.fill();
  roundRect(g, -0.56, 0.52, 1.12, 0.36, 0.1);
  g.fillStyle = metalGrad(g, '#64748b', -0.56, 0.52, 0.56, 0.88);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.8)';
  g.lineWidth = 0.03;
  g.stroke();
  g.fillStyle = '#0b1020';
  for (let i = 0; i < 6; i++) g.fillRect(-0.36 + i * 0.13, 0.6, 0.07, 0.18);
  for (const s of [-1, 1]) {
    g.fillStyle = '#1e293b';
    g.fillRect(s * 0.42 - 0.07, 0.86, 0.14, 0.08);
  }

  // ── Bus principal (centro): lámina térmica, pantallas de misión y franja de servicio ──
  roundRect(g, -0.66, -0.5, 1.32, 1.06, 0.18);
  const body = g.createLinearGradient(-0.66, -0.5, 0.66, 0.56);
  body.addColorStop(0, '#cbd5e1');
  body.addColorStop(0.12, c.body);
  body.addColorStop(0.72, c.body);
  body.addColorStop(1, '#03050c');
  g.fillStyle = body;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = 'rgba(255,255,255,.07)';
  for (const f of [[-0.6, -0.4, -0.1, -0.5, 0.05, -0.1], [0.1, 0.1, 0.6, -0.1, 0.5, 0.4]]) {
    g.beginPath();
    g.moveTo(f[0], f[1]);
    g.lineTo(f[2], f[3]);
    g.lineTo(f[4], f[5]);
    g.fill();
  }
  // Pantallas de misión (verde: telemetría, violeta: barras de energía)
  g.fillStyle = '#04140c';
  g.fillRect(-0.52, -0.38, 0.44, 0.26);
  g.strokeStyle = '#34d399';
  g.lineWidth = 0.025;
  g.strokeRect(-0.52, -0.38, 0.44, 0.26);
  g.beginPath();
  g.moveTo(-0.48, -0.2);
  for (let i = 1; i <= 8; i++) g.lineTo(-0.48 + i * 0.045, -0.25 + Math.sin(i * 1.7) * 0.06);
  g.stroke();
  g.fillStyle = '#12052a';
  g.fillRect(0.08, -0.38, 0.44, 0.26);
  g.strokeStyle = c.b;
  g.strokeRect(0.08, -0.38, 0.44, 0.26);
  g.fillStyle = c.b;
  for (let i = 0; i < 5; i++) g.fillRect(0.13 + i * 0.075, -0.16 - (0.05 + ((i * 37) % 11) / 70), 0.045, 0.05 + ((i * 37) % 11) / 70);
  // Franja de servicio con avisos
  g.fillStyle = 'rgba(250,204,21,.85)';
  g.fillRect(-0.66, 0.0, 1.32, 0.07);
  g.fillStyle = '#111827';
  for (let x = -0.66; x < 0.66; x += 0.14) {
    g.beginPath();
    g.moveTo(x, 0.07);
    g.lineTo(x + 0.07, 0.0);
    g.lineTo(x + 0.11, 0.0);
    g.lineTo(x + 0.04, 0.07);
    g.fill();
  }
  // Escotilla central (lente de la cámara de limpieza)
  g.restore();
  g.strokeStyle = c.a;
  g.lineWidth = 0.07;
  g.stroke();

  // Lámina térmica dorada (MLI) en la parte baja del bus
  g.save();
  roundRect(g, -0.5, 0.16, 1.0, 0.3, 0.05);
  g.clip();
  const mli = g.createLinearGradient(-0.5, 0.16, 0.5, 0.46);
  mli.addColorStop(0, '#fde68a');
  mli.addColorStop(0.35, '#b45309');
  mli.addColorStop(0.6, '#fbbf24');
  mli.addColorStop(1, '#78350f');
  g.fillStyle = mli;
  g.fillRect(-0.5, 0.16, 1.0, 0.3);
  g.strokeStyle = 'rgba(69,26,3,.5)';
  g.lineWidth = 0.02;
  g.beginPath();
  for (const [x0, y0, x1, y1] of [[-0.45, 0.2, -0.15, 0.42], [-0.15, 0.18, 0.2, 0.44], [0.12, 0.22, 0.45, 0.4]]) {
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
  }
  g.stroke();
  g.restore();
  // Remaches del bus
  g.fillStyle = 'rgba(226,232,240,.75)';
  for (const [x, y] of [[-0.56, -0.42], [0.56, -0.42], [-0.56, 0.48], [0.56, 0.48]]) {
    g.beginPath();
    g.arc(x, y, 0.03, 0, TAU);
    g.fill();
  }

  // ── Módulo de mando tripulado (arriba): cabina con cúpula de vidrio ──
  // Cuello de acoplamiento
  g.fillStyle = '#475569';
  g.fillRect(-0.3, -0.62, 0.6, 0.14);
  roundRect(g, -0.5, -1.0, 1.0, 0.42, 0.14);
  g.fillStyle = metalGrad(g, '#94a3b8', -0.5, -1.0, 0.5, -0.58);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.75)';
  g.lineWidth = 0.03;
  g.stroke();
  // Ventanal frontal con consola encendida
  roundRect(g, -0.3, -0.88, 0.6, 0.18, 0.05);
  g.fillStyle = '#061226';
  g.fill();
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.025;
  g.stroke();
  g.fillStyle = rgba(c.a, 0.8);
  g.fillRect(-0.24, -0.8, 0.22, 0.04);
  g.fillStyle = '#facc15';
  g.fillRect(0.04, -0.8, 0.08, 0.04);
  g.fillStyle = '#34d399';
  g.fillRect(0.15, -0.8, 0.08, 0.04);
  // Luces de posición del módulo
  for (const s of [-1, 1]) {
    g.fillStyle = s < 0 ? '#f43f5e' : '#34d399';
    g.beginPath();
    g.arc(s * 0.42, -0.79, 0.035, 0, TAU);
    g.fill();
  }
  // Cúpula de vidrio con el piloto y su asiento
  g.save();
  g.beginPath();
  g.arc(0, -1.0, 0.34, Math.PI, 0);
  g.closePath();
  const dome = g.createRadialGradient(-0.1, -1.18, 0.02, 0, -1.0, 0.36);
  dome.addColorStop(0, 'rgba(224,242,254,.75)');
  dome.addColorStop(0.5, rgba(c.a, 0.35));
  dome.addColorStop(1, 'rgba(8,47,73,.85)');
  g.fillStyle = dome;
  g.fill();
  g.clip();
  // Respaldo del asiento y casco del piloto
  g.fillStyle = '#1e293b';
  g.fillRect(-0.13, -1.18, 0.26, 0.2);
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.arc(0, -1.13, 0.085, 0, TAU);
  g.fill();
  g.fillStyle = rgba(c.a, 0.95);
  g.fillRect(-0.065, -1.15, 0.13, 0.04); // visor
  // Reflejo de la cúpula
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 0.035;
  g.beginPath();
  g.arc(0, -1.0, 0.26, Math.PI * 1.15, Math.PI * 1.45);
  g.stroke();
  g.restore();
  // Marco de la cúpula
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 0.04;
  g.beginPath();
  g.arc(0, -1.0, 0.34, Math.PI, 0);
  g.stroke();
  g.beginPath();
  g.moveTo(0, -1.34);
  g.lineTo(0, -1.0);
  g.strokeStyle = 'rgba(203,213,225,.55)';
  g.lineWidth = 0.025;
  g.stroke();

  // Antena parabólica y mástil de comunicaciones
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(0.42, -0.95);
  g.lineTo(0.6, -1.2);
  g.stroke();
  g.save();
  g.translate(0.64, -1.28);
  g.rotate(-0.5);
  const dish = g.createLinearGradient(-0.26, 0, 0.26, 0);
  dish.addColorStop(0, '#64748b');
  dish.addColorStop(0.5, '#f1f5f9');
  dish.addColorStop(1, '#475569');
  g.fillStyle = dish;
  g.beginPath();
  g.ellipse(0, 0, 0.27, 0.1, 0, 0, Math.PI);
  g.fill();
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 0.025;
  g.beginPath();
  g.moveTo(0, 0.02);
  g.lineTo(0, -0.17);
  g.stroke();
  g.restore();
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.04;
  g.beginPath();
  g.moveTo(-0.42, -0.98);
  g.lineTo(-0.42, -1.5);
  g.moveTo(-0.52, -1.3);
  g.lineTo(-0.32, -1.3);
  g.moveTo(-0.5, -1.42);
  g.lineTo(-0.34, -1.42);
  g.stroke();
}


// =====================================================================================
//  Utilidades compartidas por los modelos nuevos
// =====================================================================================
function path(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}
const mirrorX = (pts) => {
  // Contorno simétrico: puntos del lado derecho (x ≥ 0, de arriba a abajo) + espejo
  const out = [...pts];
  for (let i = pts.length - 2; i >= 0; i -= 2) if (pts[i] !== 0) out.push(-pts[i], pts[i + 1]);
  return out;
};
function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
function rad(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
const hull = (g, c, x0 = -1, y0 = -1, x1 = 1, y1 = 1) =>
  lin(g, x0, y0, x1, y1, [[0, '#94a3b8'], [0.14, c.body], [0.72, c.body], [1, '#02040a']]);
function seam(g, pts, color, w) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}
function disc(g, x, y, r, fill) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = fill;
  g.fill();
}

// Detalles finos compartidos: micro-luces fijas, rejillas, pernos, bisel de volumen
function leds(g, pts, col, r = 0.035) {
  for (let i = 0; i < pts.length; i += 2) {
    disc(g, pts[i], pts[i + 1], r * 1.9, rgba(col, 0.25));
    disc(g, pts[i], pts[i + 1], r, col);
  }
}
function grille(g, x, y, w, h, n, col = 'rgba(0,0,0,.6)') {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) g.fillRect(x, y + (h / n) * i, w, (h / n) * 0.5);
}
function bolts(g, n, r, size = 0.035, rot = 0, col = 'rgba(226,232,240,.8)') {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    disc(g, Math.cos(a) * r, Math.sin(a) * r, size, col);
  }
}
// Cabina tripulada: cúpula de vidrio (rx, ry) con marco, asiento, piloto con casco y visor,
// HUD encendido y reflejo. La usan las unidades con tripulación (Recon, Phantom, Titan).
function cockpit(g, c, x, y, rx, ry, crew = 1) {
  g.save();
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fillStyle = rad(g, x - rx * 0.3, y - ry * 0.4, Math.max(rx, ry) * 1.2, [[0, 'rgba(224,242,254,.85)'], [0.45, rgba(c.b, 0.45)], [1, 'rgba(4,20,40,.95)']]);
  g.fill();
  g.clip();
  // Consola (HUD) que ilumina el interior
  g.fillStyle = rgba(c.a, 0.55);
  g.fillRect(x - rx * 0.7, y - ry * 0.95, rx * 1.4, ry * 0.18);
  if (crew) {
    g.fillStyle = '#1e293b';
    g.fillRect(x - rx * 0.55, y + ry * 0.05, rx * 1.1, ry * 0.7);
    disc(g, x, y + ry * 0.12, rx * 0.45, '#e2e8f0');
    g.fillStyle = rgba(c.a, 0.95);
    g.fillRect(x - rx * 0.32, y, rx * 0.64, ry * 0.12);
  }
  g.strokeStyle = 'rgba(255,255,255,.8)';
  g.lineWidth = Math.min(rx, ry) * 0.16;
  g.beginPath();
  g.ellipse(x, y, rx * 0.72, ry * 0.78, 0, Math.PI * 1.1, Math.PI * 1.45);
  g.stroke();
  g.restore();
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = Math.min(rx, ry) * 0.18;
  g.stroke();
  g.beginPath();
  g.moveTo(x, y - ry);
  g.lineTo(x, y + ry * 0.2);
  g.strokeStyle = 'rgba(203,213,225,.6)';
  g.lineWidth = Math.min(rx, ry) * 0.1;
  g.stroke();
}

// Borde iluminado arriba-izquierda y sombra abajo-derecha sobre el contorno actual
function bevel(g, w = 0.06) {
  g.save();
  g.clip();
  g.lineWidth = w * 2;
  g.strokeStyle = 'rgba(255,255,255,.16)';
  g.translate(-w * 0.6, -w * 0.6);
  g.stroke();
  g.translate(w * 1.2, w * 1.2);
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.stroke();
  g.restore();
}
function gloss(g, x0, y0, x1, y1, a = 0.35) {
  g.fillStyle = lin(g, x0, y0, x1, y1, [[0, `rgba(255,255,255,${a})`], [0.5, 'rgba(255,255,255,0)']]);
  g.fill();
}

// =====================================================================================
//  PHANTOM WRAITH · caza furtivo en delta (facetas de material absorbente de radar)
// =====================================================================================
const PHANTOM_HULL = mirrorX([0, -1.7, 0.42, -0.55, 1.95, 0.75, 1.05, 0.62, 0.55, 1.02, 0, 0.72]);
function phantom(g, c) {
  path(g, PHANTOM_HULL);
  g.fillStyle = lin(g, -1.5, -1.5, 1.5, 1.2, [[0, '#64748b'], [0.22, '#1e293b'], [0.7, '#0b1220'], [1, '#020409']]);
  g.fill();
  // Facetas con tonos distintos (lectura de superficies angulosas)
  const facets = [
    [[0, -1.7, 0.42, -0.55, 0, -0.2], 'rgba(255,255,255,.1)'],
    [[0.42, -0.55, 1.95, 0.75, 0.6, 0.3], 'rgba(255,255,255,.06)'],
    [[0, -0.2, 0.6, 0.3, 0.55, 1.02, 0, 0.72], 'rgba(0,0,0,.35)'],
    [[-0.42, -0.55, -1.95, 0.75, -0.6, 0.3], 'rgba(0,0,0,.22)'],
    [[-0.6, 0.3, -0.55, 1.02, 0, 0.72, 0, -0.2], 'rgba(255,255,255,.04)'],
  ];
  for (const [pts, col] of facets) {
    path(g, pts);
    g.fillStyle = col;
    g.fill();
  }
  // Líneas de paneles en diente de sierra (furtivas)
  g.strokeStyle = 'rgba(148,163,184,.3)';
  g.lineWidth = 0.025;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 0.35, -0.3);
    for (let i = 0; i < 5; i++) g.lineTo(s * (0.55 + i * 0.25), -0.05 + i * 0.16 + (i % 2) * 0.08);
    g.stroke();
    seam(g, [s * 0.75, 0.6, s * 1.6, 0.7], 'rgba(148,163,184,.25)', 0.025);
  }
  seam(g, [0, -1.7, 0, 0.72], 'rgba(148,163,184,.25)', 0.03);
  seam(g, [-0.6, 0.3, 0, -0.2, 0.6, 0.3], 'rgba(148,163,184,.3)', 0.03);
  // Tomas de aire junto a las raíces alares
  for (const s of [-1, 1]) {
    path(g, [s * 0.22, -0.25, s * 0.5, -0.05, s * 0.48, 0.12, s * 0.2, -0.05]);
    g.fillStyle = '#000';
    g.fill();
    seam(g, [s * 0.22, -0.25, s * 0.5, -0.05], rgba(c.b, 0.6), 0.02);
  }
  // Bordes de ataque iluminados
  seam(g, [-1.95, 0.75, -0.42, -0.55, 0, -1.7, 0.42, -0.55, 1.95, 0.75], c.b, 0.06);
  // Cabina tripulada: cúpula de burbuja con marco, piloto y HUD encendido
  cockpit(g, c, 0, -0.85, 0.21, 0.5, 1);
  // Toberas planas con anillos de refrigeración
  for (const s of [-1, 1]) {
    path(g, [s * 0.14, 0.76, s * 0.48, 0.9, s * 0.46, 1.04, s * 0.14, 0.94]);
    g.fillStyle = lin(g, 0, 0.76, 0, 1.04, [[0, '#475569'], [1, '#0f172a']]);
    g.fill();
    for (let k = 0; k < 3; k++) seam(g, [s * (0.2 + k * 0.09), 0.8 + k * 0.03, s * (0.2 + k * 0.09), 0.96 + k * 0.02], 'rgba(0,0,0,.6)', 0.02);
  }
  // Franjas de luz en las alas
  for (const s of [-1, 1]) seam(g, [s * 1.1, 0.45, s * 1.75, 0.66], rgba(c.b, 0.55), 0.03);
  path(g, PHANTOM_HULL);
  g.strokeStyle = rgba(c.a, 0.55);
  g.lineWidth = 0.05;
  g.stroke();
}

// =====================================================================================
//  ARC TEMPEST · dron de cuatro bobinas Tesla alrededor de un núcleo de condensadores
// =====================================================================================
const VOLT_PODS = [[-1.45, -1.05], [1.45, -1.05], [-1.45, 1.05], [1.45, 1.05]];
function volt(g, c) {
  // Brazos estructurales con cableado
  for (const [x, y] of VOLT_PODS) {
    g.save();
    g.rotate(Math.atan2(y, x));
    const L = Math.hypot(x, y);
    g.fillStyle = lin(g, 0, -0.13, 0, 0.13, [[0, '#cbd5e1'], [0.45, '#334155'], [1, '#0f172a']]);
    g.fillRect(0.45, -0.12, L - 0.6, 0.24);
    // Aligeramientos (agujeros del brazo)
    for (let k = 0; k < 3; k++) disc(g, 0.75 + k * 0.28, 0, 0.055, '#050816');
    // Cables por encima del brazo
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 0.03;
    g.beginPath();
    g.moveTo(0.5, -0.16);
    g.quadraticCurveTo(L * 0.6, -0.28, L - 0.3, -0.14);
    g.stroke();
    g.strokeStyle = '#38bdf8';
    g.beginPath();
    g.moveTo(0.5, 0.16);
    g.quadraticCurveTo(L * 0.6, 0.28, L - 0.3, 0.14);
    g.stroke();
    g.restore();
  }
  // Góndolas con bobinas Tesla de cobre (espiras visibles) y toroide superior
  for (const [x, y] of VOLT_PODS) {
    disc(g, x, y, 0.44, rad(g, x - 0.14, y - 0.14, 0.55, [[0, '#94a3b8'], [0.55, '#1e293b'], [1, '#020617']]));
    g.strokeStyle = c.a;
    g.lineWidth = 0.05;
    g.stroke();
    g.fillStyle = lin(g, x - 0.16, 0, x + 0.16, 0, [[0, '#7c2d12'], [0.5, '#fb923c'], [1, '#7c2d12']]);
    g.fillRect(x - 0.15, y - 0.3, 0.3, 0.36);
    g.strokeStyle = 'rgba(67,20,7,.9)';
    g.lineWidth = 0.018;
    g.beginPath();
    for (let k = 0; k < 9; k++) {
      g.moveTo(x - 0.15, y - 0.28 + k * 0.04);
      g.lineTo(x + 0.15, y - 0.26 + k * 0.04);
    }
    g.stroke();
    g.beginPath();
    g.ellipse(x, y - 0.32, 0.24, 0.09, 0, 0, TAU);
    g.strokeStyle = lin(g, x - 0.24, 0, x + 0.24, 0, [[0, '#64748b'], [0.5, '#f1f5f9'], [1, '#475569']]);
    g.lineWidth = 0.08;
    g.stroke();
  }
  // Núcleo hexagonal con bisel
  const hex = [];
  for (let i = 0; i < 6; i++) hex.push(Math.cos(i * (TAU / 6) + TAU / 12) * 0.74, Math.sin(i * (TAU / 6) + TAU / 12) * 0.74);
  path(g, hex);
  g.fillStyle = hull(g, c, -0.7, -0.7, 0.7, 0.7);
  g.fill();
  path(g, hex);
  bevel(g, 0.05);
  path(g, hex);
  g.strokeStyle = c.a;
  g.lineWidth = 0.07;
  g.stroke();
  // Banco de condensadores (con indicadores)
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate(i * (TAU / 6));
    g.fillStyle = lin(g, -0.08, 0, 0.08, 0, [[0, '#1e3a8a'], [0.5, '#60a5fa'], [1, '#1e3a8a']]);
    g.fillRect(-0.08, -0.64, 0.16, 0.22);
    disc(g, 0, -0.6, 0.025, i % 2 ? '#facc15' : '#22d3ee');
    g.restore();
  }
  // Ojo-sensor central
  disc(g, 0, 0, 0.34, '#050816');
  g.strokeStyle = rgba(c.b, 0.9);
  g.lineWidth = 0.05;
  g.stroke();
  disc(g, 0, 0, 0.2, rad(g, -0.05, -0.05, 0.22, [[0, '#ffffff'], [0.35, c.a], [1, '#0c1630']]));
  g.beginPath();
  g.arc(0, 0, 0.2, 0, TAU);
  gloss(g, -0.2, -0.2, 0.1, 0.1, 0.6);
}

// =====================================================================================
//  SOLAR NOVA · colector solar: esfera de fusión y 8 pétalos-espejo desplegados
// =====================================================================================
function nova(g, c) {
  // Radiadores térmicos entre pétalos
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU);
    path(g, [-0.07, -0.8, 0.07, -0.8, 0.05, -1.35, -0.05, -1.35]);
    g.fillStyle = '#57534e';
    g.fill();
    for (let k = 0; k < 4; k++) g.fillRect(-0.12, -0.9 - k * 0.12, 0.24, 0.03);
    g.restore();
  }
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU + TAU / 16);
    g.strokeStyle = '#a8a29e';
    g.lineWidth = 0.06;
    g.beginPath();
    g.moveTo(0, -0.5);
    g.lineTo(0, -0.85);
    g.stroke();
    // Pétalo-espejo con celdas y reflejo
    const pet = [0, -0.78, 0.36, -1.15, 0.24, -2.05, 0, -2.25, -0.24, -2.05, -0.36, -1.15];
    path(g, pet);
    const col = i % 2 ? c.b : c.a;
    g.fillStyle = lin(g, -0.3, -0.8, 0.3, -2.2, [[0, rgba(col, 0.6)], [0.5, '#1a0f05'], [1, rgba(col, 0.8)]]);
    g.fill();
    path(g, pet);
    gloss(g, -0.3, -1.2, 0.2, -1.8, 0.3);
    path(g, pet);
    g.strokeStyle = col;
    g.lineWidth = 0.05;
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.55)';
    g.lineWidth = 0.025;
    g.beginPath();
    for (const y of [-1.2, -1.45, -1.7, -1.95]) {
      g.moveTo(-0.3, y);
      g.lineTo(0.3, y);
    }
    g.moveTo(0, -0.8);
    g.lineTo(0, -2.2);
    g.stroke();
    disc(g, 0, -2.2, 0.04, '#fef3c7');
    g.restore();
  }
  // Anillo mecánico de montaje con pernos
  g.beginPath();
  g.arc(0, 0, 0.8, 0, TAU);
  g.strokeStyle = lin(g, -0.8, -0.8, 0.8, 0.8, [[0, '#fef3c7'], [0.5, '#b45309'], [1, '#451a03']]);
  g.lineWidth = 0.18;
  g.stroke();
  bolts(g, 16, 0.8, 0.028, 0, 'rgba(69,26,3,.9)');
  // Esfera de fusión con bandas de plasma
  disc(g, 0, 0, 0.6, rad(g, -0.18, -0.2, 0.72, [[0, '#fffbeb'], [0.3, c.a], [0.75, c.b], [1, '#431407']]));
  g.save();
  g.beginPath();
  g.arc(0, 0, 0.6, 0, TAU);
  g.clip();
  g.strokeStyle = 'rgba(124,45,18,.45)';
  g.lineWidth = 0.03;
  for (const k of [-0.35, -0.12, 0.12, 0.35]) {
    g.beginPath();
    g.ellipse(0, k, 0.6, 0.12, 0, 0, TAU);
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,251,235,.5)';
  g.beginPath();
  g.moveTo(-0.4, -0.2);
  g.bezierCurveTo(-0.1, -0.45, 0.2, 0.1, 0.45, -0.1);
  g.stroke();
  g.restore();
}

// =====================================================================================
//  GOLDEN TITAN · crucero pesado acorazado con dos motores de fusión
// =====================================================================================
const TITAN_HULL = mirrorX([0, -1.45, 0.55, -1.25, 0.85, -0.7, 1.55, -0.45, 1.65, 0.25, 1.15, 0.6, 0.95, 1.05, 0.3, 1.05, 0, 0.8]);
function titan(g, c) {
  // Cañones laterales con bocachas
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 1.45 : -1.75;
    g.fillStyle = lin(g, x0, 0, x0 + 0.3, 0, [[0, '#57534e'], [0.5, '#e7e5e4'], [1, '#292524']]);
    g.fillRect(x0, -1.25, 0.3, 0.9);
    g.fillStyle = '#0c0a09';
    g.fillRect(x0 + 0.08, -1.3, 0.14, 0.1);
    for (let k = 0; k < 3; k++) g.fillRect(x0, -1.05 + k * 0.2, 0.3, 0.03);
  }
  path(g, TITAN_HULL);
  g.fillStyle = hull(g, c, -1.6, -1.4, 1.6, 1.1);
  g.fill();
  path(g, TITAN_HULL);
  bevel(g, 0.07);
  // Placas de blindaje con ribete dorado y remaches
  const plates = [
    mirrorX([0, -1.2, 0.45, -1.05, 0.62, -0.6, 0, -0.45]),
    [0.75, -0.6, 1.45, -0.38, 1.5, 0.2, 0.85, 0.1],
    [-0.75, -0.6, -1.45, -0.38, -1.5, 0.2, -0.85, 0.1],
    mirrorX([0, 0.5, 0.85, 0.5, 0.8, 0.75, 0, 0.72]),
  ];
  for (const p of plates) {
    path(g, p);
    g.fillStyle = 'rgba(255,255,255,.06)';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.75);
    g.lineWidth = 0.05;
    g.stroke();
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) disc(g, s * (0.92 + k * 0.15), -0.46 + k * 0.05, 0.022, 'rgba(254,243,199,.8)');
    // Rejillas de ventilación que brillan desde dentro
    grille(g, s * 1.2 - 0.12, -0.15, 0.24, 0.26, 4, 'rgba(249,115,22,.75)');
  }
  seam(g, [-1.1, 0.45, 1.1, 0.45], 'rgba(250,204,21,.35)', 0.04);
  // Torretas dorsales
  for (const s of [-1, 1]) {
    disc(g, s * 0.42, -0.2, 0.16, lin(g, s * 0.42 - 0.16, -0.36, s * 0.42 + 0.16, -0.04, [[0, '#fef3c7'], [0.5, '#a16207'], [1, '#422006']]));
    g.fillStyle = '#292524';
    g.fillRect(s * 0.42 - 0.03, -0.56, 0.06, 0.36);
  }
  // Puente de mando tripulado: cabina panorámica con dos tripulantes y antena
  path(g, [0, -1.18, 0.4, -1.0, 0.36, -0.64, -0.36, -0.64, -0.4, -1.0]);
  g.fillStyle = '#1c1408';
  g.fill();
  g.strokeStyle = rgba(c.a, 0.85);
  g.lineWidth = 0.035;
  g.stroke();
  // Ventanal panorámico (vidrio blindado en tres paneles) con dos tripulantes
  const glass = [0, -1.08, 0.3, -0.96, 0.27, -0.74, -0.27, -0.74, -0.3, -0.96];
  path(g, glass);
  g.fillStyle = lin(g, 0, -1.08, 0, -0.74, [[0, '#e0f2fe'], [0.35, rgba(c.a, 0.45)], [1, '#0c0a09']]);
  g.fill();
  g.save();
  path(g, glass);
  g.clip();
  g.fillStyle = 'rgba(253,224,71,.5)'; // consola
  g.fillRect(-0.27, -0.8, 0.54, 0.05);
  for (const x of [-0.12, 0.12]) {
    g.fillStyle = '#1c1917';
    g.fillRect(x - 0.07, -0.88, 0.14, 0.1);
    disc(g, x, -0.9, 0.05, '#e7e5e4');
    g.fillStyle = rgba(c.b, 0.95);
    g.fillRect(x - 0.035, -0.915, 0.07, 0.02);
  }
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = 0.025;
  g.beginPath();
  g.moveTo(-0.22, -0.99);
  g.lineTo(-0.05, -1.04);
  g.stroke();
  g.restore();
  path(g, glass);
  g.strokeStyle = '#d6d3d1';
  g.lineWidth = 0.035;
  g.stroke();
  seam(g, [-0.1, -1.05, -0.09, -0.74], '#d6d3d1', 0.03);
  seam(g, [0.1, -1.05, 0.09, -0.74], '#d6d3d1', 0.03);
  seam(g, [0, -1.18, 0, -1.44], '#a8a29e', 0.03);
  disc(g, 0, -1.44, 0.04, '#f43f5e');
  // Góndolas de motor con anillos
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 0.6, 0.95, 0.38, 0.27, 0, 0, TAU);
    g.fillStyle = lin(g, s * 0.6 - 0.38, 0, s * 0.6 + 0.38, 0, [[0, '#292524'], [0.5, '#d6d3d1'], [1, '#1c1917']]);
    g.fill();
    g.strokeStyle = rgba(c.a, 0.8);
    g.lineWidth = 0.03;
    g.stroke();
    disc(g, s * 0.6, 1.0, 0.21, '#0c0a09');
    g.beginPath();
    g.arc(s * 0.6, 1.0, 0.16, 0, TAU);
    g.strokeStyle = 'rgba(251,146,60,.6)';
    g.stroke();
  }
  path(g, TITAN_HULL);
  g.strokeStyle = c.a;
  g.lineWidth = 0.08;
  g.stroke();
  // Reactor central visible
  disc(g, 0, 0.12, 0.32, '#0c0a09');
  g.strokeStyle = rgba(c.b, 0.9);
  g.lineWidth = 0.05;
  g.stroke();
  g.save();
  g.translate(0, 0.12);
  bolts(g, 8, 0.32, 0.025, 0.2, 'rgba(250,204,21,.85)');
  g.restore();
}

// =====================================================================================
//  AURORA PRISM · entidad cristalina: prisma central facetado y dos esquirlas gemelas
// =====================================================================================
function auroraShard(g, c, x, y, w, h, t) {
  const pts = [x, y - h, x + w, y - h * 0.15, x + w * 0.6, y + h * 0.75, x, y + h, x - w * 0.6, y + h * 0.75, x - w, y - h * 0.15];
  path(g, pts);
  g.fillStyle = lin(g, x - w, y - h, x + w, y + h, [[0, '#f0fdfa'], [0.3, rgba(c.a, 0.9)], [0.65, rgba(c.b, 0.85)], [1, '#1e1b4b']]);
  g.fill();
  // Refracción interna: líneas de luz que cruzan el cristal
  g.save();
  path(g, pts);
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 0.02;
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    g.moveTo(x - w, y - h * 0.6 + k * h * 0.35);
    g.lineTo(x + w, y - h * 0.9 + k * h * 0.4);
  }
  g.stroke();
  const cols = ['#fde68a', '#a5b4fc', '#f9a8d4'];
  cols.forEach((col, k) => {
    g.strokeStyle = rgba(col, 0.45);
    g.lineWidth = 0.04;
    g.beginPath();
    g.moveTo(x - w * 0.2 + k * 0.08, y - h);
    g.lineTo(x + w * 0.5 - k * 0.1, y + h);
    g.stroke();
  });
  g.restore();
  g.fillStyle = `rgba(255,255,255,${0.2 * t})`;
  path(g, [x, y - h, x + w, y - h * 0.15, x, y + h * 0.1]);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,.25)';
  path(g, [x, y + h * 0.1, x + w * 0.6, y + h * 0.75, x, y + h]);
  g.fill();
  path(g, pts);
  g.strokeStyle = 'rgba(240,253,250,.9)';
  g.lineWidth = 0.04;
  g.stroke();
  seam(g, [x, y - h, x, y + h], 'rgba(255,255,255,.35)', 0.02);
}
function aurora(g, c) {
  auroraShard(g, c, -1.05, 0.15, 0.32, 0.75, 0.7);
  auroraShard(g, c, 1.05, 0.15, 0.32, 0.75, 0.7);
  // Puentes de energía con nodos
  for (const s of [-1, 1]) {
    g.strokeStyle = rgba(s > 0 ? c.b : c.a, 0.6);
    g.lineWidth = 0.05;
    g.beginPath();
    g.moveTo(s * 0.75, 0.1);
    g.quadraticCurveTo(s * 0.45, 0.6, 0, 0.75);
    g.stroke();
    leds(g, [s * 0.75, 0.1, s * 0.42, 0.52], s > 0 ? c.b : c.a, 0.03);
  }
  auroraShard(g, c, 0, -0.05, 0.62, 1.45, 1);
  // Núcleo de luz dentro del prisma
  disc(g, 0, 0, 0.28, rad(g, 0, 0, 0.3, [[0, '#ffffff'], [0.5, rgba(c.a, 0.8)], [1, 'rgba(52,211,153,0)']]));
}

// =====================================================================================
//  WARDEN HIVE · nodriza hexagonal con panal, torre de mando y seis bahías de drones
// =====================================================================================
export const WARDEN_BAYS = [];
for (let i = 0; i < 6; i++) {
  const a = -Math.PI / 2 + (i / 6) * TAU;
  WARDEN_BAYS.push([Math.cos(a) * 1.18, Math.sin(a) * 1.18, a]);
}
function warden(g, c) {
  const hexAt = (r, rot = 0) => {
    const h = [];
    for (let i = 0; i < 6; i++) h.push(Math.cos(rot + i * (TAU / 6)) * r, Math.sin(rot + i * (TAU / 6)) * r);
    return h;
  };
  // Casco inferior (da volumen: se ve el canto bajo la cubierta)
  path(g, hexAt(1.36).map((v, i) => (i % 2 ? v + 0.1 : v)));
  g.fillStyle = '#05080a';
  g.fill();
  const hex = hexAt(1.3);
  path(g, hex);
  g.fillStyle = hull(g, c, -1.3, -1.3, 1.3, 1.3);
  g.fill();
  g.save();
  path(g, hex);
  g.clip();
  // Panal
  g.strokeStyle = rgba(c.a, 0.22);
  g.lineWidth = 0.025;
  for (let y = -1.4, r = 0; y < 1.5; y += 0.34, r++) {
    for (let x = -1.5 + (r % 2) * 0.2; x < 1.5; x += 0.4) {
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * (TAU / 6)) * 0.19, y + Math.sin(k * (TAU / 6)) * 0.19);
      g.closePath();
      g.stroke();
    }
  }
  g.restore();
  path(g, hex);
  bevel(g, 0.08);
  path(g, hex);
  g.strokeStyle = c.a;
  g.lineWidth = 0.08;
  g.stroke();
  // Bahías: hangar con puertas abiertas y luces de pista
  for (const [x, y, a] of WARDEN_BAYS) {
    g.save();
    g.translate(x * 0.86, y * 0.86);
    g.rotate(a + Math.PI / 2);
    g.fillStyle = '#020305';
    g.fillRect(-0.24, -0.18, 0.48, 0.36);
    g.fillStyle = lin(g, -0.24, 0, 0.24, 0, [[0, '#334155'], [0.5, '#64748b'], [1, '#334155']]);
    g.fillRect(-0.3, -0.24, 0.1, 0.48);
    g.fillRect(0.2, -0.24, 0.1, 0.48);
    g.strokeStyle = c.b;
    g.lineWidth = 0.035;
    g.strokeRect(-0.24, -0.18, 0.48, 0.36);
    leds(g, [-0.15, 0.22, 0, 0.22, 0.15, 0.22], c.b, 0.018);
    g.restore();
  }
  // Torre de mando elevada (hexágono pequeño con ventanas)
  const tower = hexAt(0.5, Math.PI / 6);
  path(g, tower.map((v, i) => (i % 2 ? v + 0.06 : v)));
  g.fillStyle = '#05080a';
  g.fill();
  path(g, tower);
  g.fillStyle = lin(g, -0.5, -0.5, 0.5, 0.5, [[0, '#a3a3a3'], [0.3, '#1f2a1a'], [1, '#050805']]);
  g.fill();
  path(g, tower);
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.04;
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i / 6) * TAU;
    disc(g, Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.03, '#fef3c7');
  }
  // Núcleo de control (la cúpula del radar gira en ship.js)
  disc(g, 0, 0, 0.26, rad(g, -0.06, -0.06, 0.3, [[0, '#ecfccb'], [0.45, c.a], [1, '#1a2e05']]));
}

// =====================================================================================
//  CHRONO BASTION · estación-reloj: anillo dentado, engranajes, cúpula y esfera horaria
// =====================================================================================
function gear(g, x, y, r, teeth, col, rot = 0) {
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = rot + (i / (teeth * 2)) * TAU;
    const rr = i % 2 ? r : r * 0.82;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = col;
  g.fill();
  disc(g, x, y, r * 0.3, '#031018');
}
function chrono(g, c) {
  // Líneas de energía radiales (como en la v1)
  g.strokeStyle = rgba(c.a, 0.25);
  g.lineWidth = 0.02;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    g.moveTo(Math.cos(a) * 1.62, Math.sin(a) * 1.62);
    g.lineTo(Math.cos(a) * 2.1, Math.sin(a) * 2.1);
  }
  g.stroke();
  // Anillo dentado (engranaje)
  g.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const r = i % 2 ? 1.62 : 1.48;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.arc(0, 0, 1.22, 0, TAU, true);
  g.fillStyle = lin(g, -1.6, -1.6, 1.6, 1.6, [[0, '#e0f2fe'], [0.35, '#0e7490'], [1, '#031018']]);
  g.fill('evenodd');
  bolts(g, 24, 1.35, 0.025, 0, 'rgba(224,242,254,.6)');
  // Radios
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate(i * (TAU / 4) + TAU / 8);
    g.fillStyle = lin(g, -0.08, 0, 0.08, 0, [[0, '#164e63'], [0.5, '#a5f3fc'], [1, '#083344']]);
    g.fillRect(-0.07, -1.24, 0.14, 0.62);
    g.restore();
  }
  // Engranajes interiores encajados (visibles tras la esfera)
  gear(g, -0.62, 0.55, 0.32, 10, '#0e7490', 0.2);
  gear(g, 0.7, -0.5, 0.26, 8, '#155e75', 0.5);
  gear(g, 0.55, 0.68, 0.2, 7, '#0891b2', 0.1);
  // Esfera horaria con números romanos simplificados (marcas)
  disc(g, 0, 0, 0.66, rad(g, -0.2, -0.2, 0.8, [[0, '#f0f9ff'], [0.25, c.body], [1, '#020617']]));
  g.strokeStyle = c.a;
  g.lineWidth = 0.07;
  g.stroke();
  g.strokeStyle = rgba(c.b, 0.85);
  g.lineWidth = 0.035;
  g.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const r0 = i % 15 === 0 ? 0.42 : i % 5 === 0 ? 0.5 : 0.57;
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6);
  }
  g.stroke();
  // Cúpula de vidrio con reflejo
  g.beginPath();
  g.arc(0, 0, 0.64, 0, TAU);
  gloss(g, -0.6, -0.6, 0.2, 0.2, 0.28);
  // Módulos en el anillo con ventanas
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate(i * (TAU / 4));
    g.fillStyle = '#0f172a';
    g.fillRect(-0.2, -1.5, 0.4, 0.28);
    g.strokeStyle = c.b;
    g.lineWidth = 0.035;
    g.strokeRect(-0.2, -1.5, 0.4, 0.28);
    leds(g, [-0.1, -1.36, 0, -1.36, 0.1, -1.36], '#e0f2fe', 0.02);
    g.restore();
  }
}

// =====================================================================================
//  QUANTUM VOID · toroide de confinamiento con emisores alrededor de un núcleo de vacío
// =====================================================================================
const TORUS = [1.9, 0.72, -0.18];
function torusHalf(g, c, back) {
  const [rx, ry, rot] = TORUS;
  const a0 = back ? Math.PI : 0;
  g.beginPath();
  g.ellipse(0, 0, rx, ry, rot, a0, a0 + Math.PI);
  g.strokeStyle = back ? rgba(c.a, 0.45) : c.a;
  g.lineWidth = 0.34;
  g.stroke();
  // Segmentos del anillo (bobinas)
  g.strokeStyle = back ? 'rgba(2,2,10,.5)' : 'rgba(13,4,32,.7)';
  g.lineWidth = 0.025;
  for (let i = 0; i < 14; i++) {
    const t = a0 + (i / 14) * Math.PI;
    const ca = Math.cos(t);
    const sa = Math.sin(t);
    const x = ca * rx * Math.cos(rot) - sa * ry * Math.sin(rot);
    const y = ca * rx * Math.sin(rot) + sa * ry * Math.cos(rot);
    g.beginPath();
    g.moveTo(x * 0.92, y * 0.85);
    g.lineTo(x * 1.08, y * 1.15);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(0, 0, rx, ry, rot, a0, a0 + Math.PI);
  g.strokeStyle = back ? 'rgba(2,2,10,.6)' : 'rgba(255,255,255,.35)';
  g.lineWidth = 0.05;
  g.stroke();
}
function torusPoint(t) {
  const [rx, ry, rot] = TORUS;
  const ca = Math.cos(t);
  const sa = Math.sin(t);
  return [ca * rx * Math.cos(rot) - sa * ry * Math.sin(rot), ca * rx * Math.sin(rot) + sa * ry * Math.cos(rot)];
}
function quantum(g, c) {
  torusHalf(g, c, true);
  // Distorsión de luz alrededor del núcleo (anillos de lente)
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.arc(0, 0, 0.9 + k * 0.12, 0, TAU);
    g.strokeStyle = rgba(c.b, 0.18 - k * 0.05);
    g.lineWidth = 0.03;
    g.stroke();
  }
  disc(g, 0, 0, 0.84, rad(g, 0, 0, 0.84, [[0, '#000'], [0.68, '#05010d'], [0.88, rgba(c.b, 0.95)], [1, 'rgba(0,0,0,0)']]));
  disc(g, 0, 0, 0.56, '#000');
  // Polos del confinamiento con estabilizadores
  for (const s of [-1, 1]) {
    path(g, [0, s * 0.62, 0.2, s * 1.0, 0, s * 1.34, -0.2, s * 1.0]);
    g.fillStyle = lin(g, 0, s * 0.6, 0, s * 1.3, [[0, '#4c1d95'], [1, c.a]]);
    g.fill();
    seam(g, [-0.3, s * 1.0, 0.3, s * 1.0], rgba(c.a, 0.8), 0.04);
  }
  torusHalf(g, c, false);
  // Emisores (abrazaderas magnéticas) sobre el toroide
  for (const t of [0.35, 1.25, 2.0, 2.8]) {
    const [x, y] = torusPoint(t);
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(y, x));
    g.fillStyle = lin(g, -0.12, 0, 0.12, 0, [[0, '#1e1b4b'], [0.5, '#c4b5fd'], [1, '#1e1b4b']]);
    g.fillRect(-0.12, -0.26, 0.24, 0.52);
    g.restore();
    disc(g, x, y, 0.06, '#f5d0fe');
  }
}

// =====================================================================================
//  SERAPH ASCENDANT · entidad astral: núcleo-gema, armadura, seis alas de plumas y halo
// =====================================================================================
// Ala: hoja curva de luz con plumas primarias en abanico que caen desde su borde
function wing(g, c, s, i) {
  const a = -0.6 + i * 0.48;
  const L = 2.2 - i * 0.38;
  g.save();
  g.scale(s, 1);
  g.rotate(a);
  // Plumas (de la punta hacia dentro, para que las interiores queden encima)
  const n = 6;
  for (let k = n - 1; k >= 0; k--) {
    const x = 0.45 + (L - 0.5) * (k / (n - 1));
    const len = 0.42 * (1 - k / (n + 2)) + 0.12;
    const ang = 0.35 + k * 0.08;
    const ex = x + Math.cos(ang) * len;
    const ey = 0.05 + Math.sin(ang) * len;
    g.beginPath();
    g.moveTo(x - 0.1, 0.02);
    g.quadraticCurveTo(x - 0.06 + Math.cos(ang) * len * 0.5, ey * 0.6 + 0.08, ex, ey);
    g.quadraticCurveTo(x + 0.1 + Math.cos(ang) * len * 0.4, ey * 0.4, x + 0.1, 0.0);
    g.closePath();
    g.fillStyle = lin(g, x, 0, ex, ey, [[0, '#fef3c7'], [0.6, rgba(c.a, 0.85)], [1, rgba(c.b, 0.75)]]);
    g.fill();
    g.strokeStyle = 'rgba(146,64,14,.35)';
    g.lineWidth = 0.015;
    g.stroke();
  }
  // Hoja principal del ala (borde de ataque curvo)
  g.beginPath();
  g.moveTo(0.3, 0.06);
  g.quadraticCurveTo(L * 0.5, -0.42, L, -0.1);
  g.quadraticCurveTo(L * 0.55, -0.05, 0.3, 0.12);
  g.closePath();
  g.fillStyle = lin(g, 0.3, 0, L, 0, [[0, '#fffbeb'], [0.5, '#fcd34d'], [1, rgba(c.b, 0.9)]]);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = 0.02;
  g.beginPath();
  g.moveTo(0.35, 0.04);
  g.quadraticCurveTo(L * 0.5, -0.34, L * 0.97, -0.1);
  g.stroke();
  g.restore();
}
function seraph(g, c) {
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) wing(g, c, s, i);
  // Cuerpo: lanza con placas de armadura dorada
  path(g, [0, -1.25, 0.3, -0.2, 0.12, 0.6, 0, 1.25, -0.12, 0.6, -0.3, -0.2]);
  g.fillStyle = lin(g, -0.3, -1.25, 0.3, 1.25, [[0, '#fffbeb'], [0.35, '#d97706'], [0.7, '#78350f'], [1, rgba(c.b, 0.7)]]);
  g.fill();
  for (const y of [-0.7, -0.35, 0.25]) seam(g, [-0.22, y, 0, y + 0.1, 0.22, y], 'rgba(254,243,199,.75)', 0.03);
  seam(g, [0, -1.25, 0, 1.25], 'rgba(255,251,235,.4)', 0.02);
  // Corona de púas
  for (let k = -2; k <= 2; k++) {
    g.save();
    g.translate(0, -1.0);
    g.rotate(k * 0.28);
    path(g, [-0.05, 0, 0.05, 0, 0, -0.36 + Math.abs(k) * 0.08]);
    g.fillStyle = k ? '#fde68a' : '#fff7ed';
    g.fill();
    g.restore();
  }
  // Gema-núcleo (ojo astral)
  path(g, [0, -0.42, 0.2, -0.12, 0, 0.18, -0.2, -0.12]);
  g.fillStyle = lin(g, 0, -0.42, 0, 0.18, [[0, '#fdf4ff'], [0.5, c.b], [1, '#701a75']]);
  g.fill();
  path(g, [0, -0.42, 0.2, -0.12, 0, 0.18, -0.2, -0.12]);
  g.strokeStyle = '#fef3c7';
  g.lineWidth = 0.035;
  g.stroke();
  disc(g, 0, -0.12, 0.05, '#ffffff');
}

// =====================================================================================
//  CATÁLOGO DE MODELOS
//  ext: medio tamaño del sprite (radios) · engines: [x, y, ancho, largo] llamas hacia +y
//  lights: [x, y, color ('a'|'b'|#hex), hz, fase, tamaño] · core: [x, y, r] brillo central
//  dmg: tres puntos donde aparecen los daños (uno por vida perdida, en orden)
// =====================================================================================
export const MODELS = {
  recon: {
    ext: [3, 1.9], scale: 1, glowA: 1, draw: reconDraw, glint: (skin) => panelPath(skin.style.panels),
    engines: [[0, 1.08, 0.27, 1]],
    lights: [[-2.66, 0, '#f43f5e', 1.25, 0, 0.8], [2.66, 0, '#34d399', 1.25, 0.5, 0.8], [-0.42, -1.52, 'a', 0.64, 0, 0.6],
      [-0.42, -0.79, '#f43f5e', 1.6, 0, 0.3], [0.42, -0.79, '#34d399', 1.6, 0.5, 0.3]],
    core: [0, 0.72, 0.5],
    dmg: [[-1.8, 0.2], [0.35, -0.35], [1.7, -0.25]],
  },
  phantom: {
    ext: [2.1, 1.85], draw: phantom, scale: 1.08, glowA: 0.9,
    engines: [[-0.3, 0.98, 0.18, 0.8], [0.3, 0.98, 0.18, 0.8]],
    lights: [[-1.95, 0.75, '#ffffff', 1.6, 0, 0.6], [1.95, 0.75, '#ffffff', 1.6, 0.5, 0.6],
      [-1.1, 0.45, 'b', 2.4, 0.1, 0.3], [-1.45, 0.56, 'b', 2.4, 0.2, 0.3], [1.1, 0.45, 'b', 2.4, 0.6, 0.3], [1.45, 0.56, 'b', 2.4, 0.7, 0.3]],
    core: [0, -0.35, 0.4],
    dmg: [[1.1, 0.45], [-0.7, 0.25], [0.1, -0.6]],
  },
  volt: {
    ext: [2, 1.75], draw: volt, scale: 1, glowA: 1,
    engines: VOLT_PODS.map(([x, y]) => [x, y + 0.35, 0.12, 0.35]),
    lights: VOLT_PODS.map(([x, y], i) => [x, y - 0.18, 'b', 2.2, i * 0.25, 0.5]),
    core: [0, 0, 0.7],
    dmg: [[1.45, 1.05], [-1.45, -1.05], [0.3, 0.3]],
  },
  nova: {
    ext: [2.35, 2.35], draw: nova, scale: 0.92, glowA: 1.1,
    engines: [[0, 0.72, 0.16, 0.55]],
    lights: [[0, -2.25, 'a', 0.8, 0, 0.5], [0, 2.25, 'b', 0.8, 0.5, 0.5], [-2.25, 0, 'a', 0.8, 0.25, 0.5], [2.25, 0, 'b', 0.8, 0.75, 0.5]],
    core: [0, 0, 1.3],
    dmg: [[1.2, -1.1], [-1.3, 0.9], [0.25, 0.2]],
  },
  titan: {
    ext: [1.9, 1.6], draw: titan, scale: 1.12, glowA: 1,
    engines: [[-0.6, 1.12, 0.3, 1.4], [0.6, 1.12, 0.3, 1.4]],
    lights: [[-1.55, -0.45, 'a', 1, 0, 0.6], [1.55, -0.45, 'a', 1, 0.5, 0.6], [0, -1.42, '#f43f5e', 0.7, 0, 0.5],
      [-1.2, -0.02, '#fb923c', 0.5, 0, 0.5], [1.2, -0.02, '#fb923c', 0.5, 0.5, 0.5]],
    core: [0, 0.1, 0.65],
    dmg: [[1.15, -0.2], [-0.9, 0.35], [0.05, -0.85]],
  },
  aurora: {
    ext: [1.55, 1.65], draw: aurora, scale: 1.12, glowA: 1.1,
    engines: [[0, 1.4, 0.2, 0.6]],
    lights: [[-1.05, -0.6, 'a', 1.1, 0, 0.5], [1.05, -0.6, 'b', 1.1, 0.5, 0.5]],
    core: [0, -0.05, 0.9],
    dmg: [[0.95, 0.3], [-1.0, -0.1], [0.15, 0.55]],
  },
  warden: {
    ext: [1.55, 1.6], draw: warden, scale: 1.3, glowA: 1.1,
    engines: [[-0.45, 1.15, 0.2, 0.75], [0.45, 1.15, 0.2, 0.75]],
    lights: WARDEN_BAYS.map(([x, y], i) => [x * 0.86, y * 0.86, 'b', 0.9, i / 6, 0.4]),
    core: [0, 0, 0.75],
    dmg: [[0.9, -0.6], [-0.95, 0.45], [0.2, 0.75]],
  },
  chrono: {
    ext: [2.15, 2.15], draw: chrono, scale: 1.12, glowA: 1.1,
    engines: [[0, 1.62, 0.18, 0.6]],
    lights: [[0, -1.35, 'b', 1, 0, 0.45], [1.35, 0, 'b', 1, 0.25, 0.45], [0, 1.35, 'b', 1, 0.5, 0.45], [-1.35, 0, 'b', 1, 0.75, 0.45]],
    core: [0, 0, 0.9],
    dmg: [[1.05, -0.95], [-1.2, 0.7], [0.35, 0.25]],
  },
  quantum: {
    ext: [2.15, 1.45], draw: quantum, scale: 1.05, glowA: 1.1,
    engines: [[0, 1.3, 0.14, 0.5]],
    lights: [[-1.9, 0.2, 'b', 1.3, 0, 0.55], [1.9, -0.2, 'b', 1.3, 0.5, 0.55]],
    core: [0, 0, 1.1],
    dmg: [[1.5, 0.25], [-1.4, -0.4], [0.4, -0.75]],
  },
  seraph: {
    ext: [2.25, 1.75], draw: seraph, scale: 1, glowA: 0.45,
    engines: [[0, 1.2, 0.18, 1]],
    lights: [[-1.9, -0.75, 'a', 0.7, 0, 0.6], [1.9, -0.75, 'a', 0.7, 0.5, 0.6], [0, -1.4, 'b', 1.4, 0, 0.5]],
    core: [0, -0.1, 1.2],
    dmg: [[1.3, -0.5], [-1.25, -0.2], [0.05, 0.55]],
  },
};
