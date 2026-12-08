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

// =====================================================================================
//  PHANTOM WRAITH · caza furtivo en delta (facetas de material absorbente de radar)
// =====================================================================================
const PHANTOM_HULL = mirrorX([0, -1.7, 0.42, -0.55, 1.95, 0.75, 1.05, 0.62, 0.55, 1.02, 0, 0.72]);
function phantom(g, c) {
  path(g, PHANTOM_HULL);
  g.fillStyle = lin(g, -1.5, -1.5, 1.5, 1.2, [[0, '#475569'], [0.25, c.body], [0.8, '#05070d'], [1, '#000']]);
  g.fill();
  // Facetas: triángulos con tonos distintos (lectura de superficies angulosas)
  const facets = [
    [[0, -1.7, 0.42, -0.55, 0, -0.2], 'rgba(255,255,255,.08)'],
    [[0.42, -0.55, 1.95, 0.75, 0.6, 0.3], 'rgba(255,255,255,.05)'],
    [[0, -0.2, 0.6, 0.3, 0.55, 1.02, 0, 0.72], 'rgba(0,0,0,.35)'],
    [[-0.42, -0.55, -1.95, 0.75, -0.6, 0.3], 'rgba(0,0,0,.25)'],
  ];
  for (const [pts, col] of facets) {
    path(g, pts);
    g.fillStyle = col;
    g.fill();
  }
  seam(g, [0, -1.7, 0, 0.72], 'rgba(148,163,184,.25)', 0.03);
  seam(g, [-0.6, 0.3, 0, -0.2, 0.6, 0.3], 'rgba(148,163,184,.3)', 0.03);
  // Bordes de ataque iluminados
  seam(g, [-1.95, 0.75, -0.42, -0.55, 0, -1.7, 0.42, -0.55, 1.95, 0.75], c.b, 0.06);
  // Cabina (rendija)
  path(g, [0, -1.25, 0.16, -0.75, 0, -0.55, -0.16, -0.75]);
  g.fillStyle = lin(g, 0, -1.25, 0, -0.55, [[0, '#ecfeff'], [0.5, c.b], [1, '#083344']]);
  g.fill();
  // Toberas planas
  for (const s of [-1, 1]) {
    path(g, [s * 0.14, 0.78, s * 0.46, 0.92, s * 0.44, 1.02, s * 0.14, 0.92]);
    g.fillStyle = '#1e293b';
    g.fill();
  }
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
  // Brazos
  for (const [x, y] of VOLT_PODS) {
    g.save();
    g.rotate(Math.atan2(y, x));
    const L = Math.hypot(x, y);
    g.fillStyle = lin(g, 0, -0.12, 0, 0.12, [[0, '#94a3b8'], [0.5, '#334155'], [1, '#0f172a']]);
    g.fillRect(0.45, -0.11, L - 0.6, 0.22);
    g.strokeStyle = rgba(c.a, 0.6);
    g.lineWidth = 0.03;
    g.strokeRect(0.45, -0.11, L - 0.6, 0.22);
    g.restore();
  }
  // Góndolas con bobinas apiladas
  for (const [x, y] of VOLT_PODS) {
    disc(g, x, y, 0.42, rad(g, x - 0.12, y - 0.12, 0.5, [[0, '#64748b'], [0.6, '#1e293b'], [1, '#020617']]));
    g.strokeStyle = c.a;
    g.lineWidth = 0.05;
    g.stroke();
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(x, y - 0.05 * k, 0.26 - k * 0.06, 0.1 - k * 0.02, 0, 0, TAU);
      g.strokeStyle = k % 2 ? '#b45309' : '#f59e0b';
      g.lineWidth = 0.06;
      g.stroke();
    }
    disc(g, x, y - 0.18, 0.07, '#fde68a');
  }
  // Núcleo hexagonal
  const hex = [];
  for (let i = 0; i < 6; i++) hex.push(Math.cos(i * (TAU / 6) + TAU / 12) * 0.72, Math.sin(i * (TAU / 6) + TAU / 12) * 0.72);
  path(g, hex);
  g.fillStyle = hull(g, c, -0.7, -0.7, 0.7, 0.7);
  g.fill();
  g.strokeStyle = c.a;
  g.lineWidth = 0.07;
  g.stroke();
  // Condensadores alrededor del núcleo
  for (let i = 0; i < 6; i++) {
    const a = i * (TAU / 6);
    g.save();
    g.rotate(a);
    g.fillStyle = i % 2 ? '#1d4ed8' : '#334155';
    g.fillRect(-0.07, -0.62, 0.14, 0.2);
    g.restore();
  }
  disc(g, 0, 0, 0.32, '#050816');
  g.strokeStyle = rgba(c.b, 0.9);
  g.lineWidth = 0.05;
  g.stroke();
}

// =====================================================================================
//  SOLAR NOVA · colector solar: esfera de fusión y 8 pétalos-espejo desplegados
// =====================================================================================
function nova(g, c) {
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i / 8) * TAU + TAU / 16);
    // Puntal
    g.strokeStyle = '#78716c';
    g.lineWidth = 0.06;
    g.beginPath();
    g.moveTo(0, -0.5);
    g.lineTo(0, -0.85);
    g.stroke();
    // Pétalo-espejo
    path(g, [0, -0.78, 0.36, -1.15, 0.24, -2.05, 0, -2.25, -0.24, -2.05, -0.36, -1.15]);
    const col = i % 2 ? c.b : c.a;
    g.fillStyle = lin(g, -0.3, -0.8, 0.3, -2.2, [[0, rgba(col, 0.55)], [0.5, '#1a0f05'], [1, rgba(col, 0.75)]]);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 0.05;
    g.stroke();
    // Celdas del pétalo
    g.strokeStyle = 'rgba(0,0,0,.55)';
    g.lineWidth = 0.025;
    g.beginPath();
    for (const y of [-1.2, -1.5, -1.8]) {
      g.moveTo(-0.3, y);
      g.lineTo(0.3, y);
    }
    g.moveTo(0, -0.8);
    g.lineTo(0, -2.2);
    g.stroke();
    g.restore();
  }
  // Anillo de montaje
  g.beginPath();
  g.arc(0, 0, 0.78, 0, TAU);
  g.strokeStyle = lin(g, -0.8, -0.8, 0.8, 0.8, [[0, '#fef3c7'], [0.5, '#b45309'], [1, '#451a03']]);
  g.lineWidth = 0.14;
  g.stroke();
  // Esfera de fusión
  disc(g, 0, 0, 0.58, rad(g, -0.18, -0.2, 0.7, [[0, '#fffbeb'], [0.35, c.a], [0.75, c.b], [1, '#431407']]));
  g.strokeStyle = 'rgba(69,26,3,.6)';
  g.lineWidth = 0.03;
  g.beginPath();
  g.ellipse(0, 0, 0.58, 0.2, 0, 0, TAU);
  g.stroke();
}

// =====================================================================================
//  GOLDEN TITAN · crucero pesado acorazado con dos motores de fusión
// =====================================================================================
const TITAN_HULL = mirrorX([0, -1.45, 0.55, -1.25, 0.85, -0.7, 1.55, -0.45, 1.65, 0.25, 1.15, 0.6, 0.95, 1.05, 0.3, 1.05, 0, 0.8]);
function titan(g, c) {
  // Cañones laterales
  for (const s of [-1, 1]) {
    g.fillStyle = lin(g, s * 1.5, 0, s * 1.8, 0, [[0, '#57534e'], [0.5, '#d6d3d1'], [1, '#292524']]);
    g.fillRect(s > 0 ? 1.45 : -1.75, -1.15, 0.3, 0.8);
  }
  path(g, TITAN_HULL);
  g.fillStyle = hull(g, c, -1.6, -1.4, 1.6, 1.1);
  g.fill();
  // Placas de blindaje con ribete dorado
  const plates = [
    mirrorX([0, -1.2, 0.45, -1.05, 0.62, -0.6, 0, -0.45]),
    [0.75, -0.6, 1.45, -0.38, 1.5, 0.2, 0.85, 0.1],
    [-0.75, -0.6, -1.45, -0.38, -1.5, 0.2, -0.85, 0.1],
  ];
  for (const p of plates) {
    path(g, p);
    g.fillStyle = 'rgba(255,255,255,.06)';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.75);
    g.lineWidth = 0.05;
    g.stroke();
  }
  seam(g, [-1.1, 0.45, 1.1, 0.45], 'rgba(250,204,21,.35)', 0.04);
  // Puente de mando
  path(g, [0, -1.0, 0.22, -0.82, 0, -0.68, -0.22, -0.82]);
  g.fillStyle = '#fef3c7';
  g.fill();
  // Góndolas de motor
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 0.6, 0.95, 0.36, 0.26, 0, 0, TAU);
    g.fillStyle = lin(g, s * 0.6 - 0.36, 0, s * 0.6 + 0.36, 0, [[0, '#292524'], [0.5, '#a8a29e'], [1, '#1c1917']]);
    g.fill();
    disc(g, s * 0.6, 1.0, 0.2, '#0c0a09');
  }
  path(g, TITAN_HULL);
  g.strokeStyle = c.a;
  g.lineWidth = 0.08;
  g.stroke();
  // Reactor central (ventana)
  disc(g, 0, 0.1, 0.3, '#0c0a09');
  g.strokeStyle = rgba(c.b, 0.9);
  g.lineWidth = 0.05;
  g.stroke();
}

// =====================================================================================
//  AURORA PRISM · entidad cristalina: prisma central facetado y dos esquirlas gemelas
// =====================================================================================
function aurora(g, c) {
  const shard = (x, y, w, h, t) => {
    const pts = [x, y - h, x + w, y - h * 0.15, x + w * 0.6, y + h * 0.75, x, y + h, x - w * 0.6, y + h * 0.75, x - w, y - h * 0.15];
    path(g, pts);
    g.fillStyle = lin(g, x - w, y - h, x + w, y + h, [[0, '#f0fdfa'], [0.3, rgba(c.a, 0.9)], [0.65, rgba(c.b, 0.85)], [1, '#1e1b4b']]);
    g.fill();
    // Caras del cristal
    g.fillStyle = `rgba(255,255,255,${0.18 * t})`;
    path(g, [x, y - h, x + w, y - h * 0.15, x, y + h * 0.1]);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)';
    path(g, [x, y + h * 0.1, x + w * 0.6, y + h * 0.75, x, y + h]);
    g.fill();
    path(g, pts);
    g.strokeStyle = 'rgba(240,253,250,.85)';
    g.lineWidth = 0.04;
    g.stroke();
  };
  shard(-1.05, 0.15, 0.32, 0.75, 0.7);
  shard(1.05, 0.15, 0.32, 0.75, 0.7);
  // Arcos de energía que unen las esquirlas
  g.strokeStyle = rgba(c.a, 0.45);
  g.lineWidth = 0.05;
  g.beginPath();
  g.moveTo(-0.75, 0.15);
  g.quadraticCurveTo(0, 0.75, 0.75, 0.15);
  g.stroke();
  shard(0, -0.05, 0.62, 1.45, 1);
}

// =====================================================================================
//  WARDEN HIVE · nodriza hexagonal con panal y seis bahías de drones
// =====================================================================================
export const WARDEN_BAYS = [];
for (let i = 0; i < 6; i++) {
  const a = -Math.PI / 2 + (i / 6) * TAU;
  WARDEN_BAYS.push([Math.cos(a) * 1.18, Math.sin(a) * 1.18, a]);
}
function warden(g, c) {
  const hex = [];
  for (let i = 0; i < 6; i++) hex.push(Math.cos(i * (TAU / 6)) * 1.3, Math.sin(i * (TAU / 6)) * 1.3);
  path(g, hex);
  g.fillStyle = hull(g, c, -1.3, -1.3, 1.3, 1.3);
  g.fill();
  g.save();
  path(g, hex);
  g.clip();
  // Panal
  g.strokeStyle = rgba(c.a, 0.25);
  g.lineWidth = 0.03;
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
  g.strokeStyle = c.a;
  g.lineWidth = 0.08;
  g.stroke();
  // Bahías (huecos oscuros con marco ámbar)
  for (const [x, y, a] of WARDEN_BAYS) {
    g.save();
    g.translate(x * 0.86, y * 0.86);
    g.rotate(a + Math.PI / 2);
    g.fillStyle = '#05070a';
    g.fillRect(-0.22, -0.16, 0.44, 0.32);
    g.strokeStyle = c.b;
    g.lineWidth = 0.04;
    g.strokeRect(-0.22, -0.16, 0.44, 0.32);
    g.restore();
  }
  // Núcleo de control
  disc(g, 0, 0, 0.42, rad(g, -0.1, -0.1, 0.5, [[0, '#ecfccb'], [0.4, c.a], [1, '#1a2e05']]));
  disc(g, 0, 0, 0.22, '#0b1404');
}

// =====================================================================================
//  CHRONO BASTION · estación-reloj: anillo dentado, radios y esfera horaria
// =====================================================================================
function chrono(g, c) {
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
  // Radios
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate(i * (TAU / 4) + TAU / 8);
    g.fillStyle = lin(g, -0.08, 0, 0.08, 0, [[0, '#164e63'], [0.5, '#a5f3fc'], [1, '#083344']]);
    g.fillRect(-0.07, -1.24, 0.14, 0.62);
    g.restore();
  }
  // Esfera horaria
  disc(g, 0, 0, 0.66, rad(g, -0.2, -0.2, 0.8, [[0, '#f0f9ff'], [0.25, c.body], [1, '#020617']]));
  g.strokeStyle = c.a;
  g.lineWidth = 0.07;
  g.stroke();
  g.strokeStyle = rgba(c.b, 0.85);
  g.lineWidth = 0.035;
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r0 = i % 3 ? 0.5 : 0.42;
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * 0.6, Math.sin(a) * 0.6);
  }
  g.stroke();
  // Módulos en el anillo
  for (let i = 0; i < 4; i++) {
    const a = i * (TAU / 4);
    g.save();
    g.rotate(a);
    g.fillStyle = '#0f172a';
    g.fillRect(-0.18, -1.48, 0.36, 0.26);
    g.strokeStyle = c.b;
    g.lineWidth = 0.035;
    g.strokeRect(-0.18, -1.48, 0.36, 0.26);
    g.restore();
  }
}

// =====================================================================================
//  QUANTUM VOID · toroide de confinamiento alrededor de un núcleo de vacío
// =====================================================================================
function torusHalf(g, c, back) {
  g.beginPath();
  g.ellipse(0, 0, 1.9, 0.72, -0.18, back ? Math.PI : 0, back ? TAU : Math.PI);
  g.strokeStyle = back ? rgba(c.a, 0.45) : c.a;
  g.lineWidth = 0.32;
  g.stroke();
  g.beginPath();
  g.ellipse(0, 0, 1.9, 0.72, -0.18, back ? Math.PI : 0, back ? TAU : Math.PI);
  g.strokeStyle = back ? 'rgba(2,2,10,.6)' : 'rgba(255,255,255,.35)';
  g.lineWidth = 0.05;
  g.stroke();
}
function quantum(g, c) {
  torusHalf(g, c, true);
  // Núcleo de vacío con borde de luz deformada
  disc(g, 0, 0, 0.82, rad(g, 0, 0, 0.82, [[0, '#000'], [0.7, '#05010d'], [0.9, rgba(c.b, 0.9)], [1, 'rgba(0,0,0,0)']]));
  disc(g, 0, 0, 0.56, '#000');
  // Polos del confinamiento
  for (const s of [-1, 1]) {
    path(g, [0, s * 0.62, 0.18, s * 1.02, 0, s * 1.32, -0.18, s * 1.02]);
    g.fillStyle = lin(g, 0, s * 0.6, 0, s * 1.3, [[0, '#4c1d95'], [1, c.a]]);
    g.fill();
  }
  torusHalf(g, c, false);
}

// =====================================================================================
//  SERAPH ASCENDANT · entidad astral: estrella núcleo, seis alas-hoja y halo
// =====================================================================================
function wing(g, c, s, i) {
  const a = -0.55 + i * 0.5;
  g.save();
  g.scale(s, 1);
  g.rotate(a);
  const L = 2.15 - i * 0.35;
  path(g, [0.35, -0.05, L * 0.55, -0.32, L, -0.12, L * 0.6, 0.12, 0.35, 0.12]);
  g.fillStyle = lin(g, 0.3, 0, L, 0, [[0, '#fffbeb'], [0.4, rgba(c.a, 0.95)], [0.85, rgba(c.b, 0.85)], [1, rgba(c.b, 0.2)]]);
  g.fill();
  seam(g, [0.4, 0.02, L * 0.92, -0.1], 'rgba(255,255,255,.7)', 0.03);
  g.restore();
}
function seraph(g, c) {
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) wing(g, c, s, i);
  // Cuerpo: lanza de luz vertical
  path(g, [0, -1.25, 0.28, -0.2, 0, 1.25, -0.28, -0.2]);
  g.fillStyle = lin(g, 0, -1.25, 0, 1.25, [[0, '#fffbeb'], [0.5, c.a], [1, rgba(c.b, 0.6)]]);
  g.fill();
  // Corona
  for (let k = -2; k <= 2; k++) {
    g.save();
    g.translate(0, -1.0);
    g.rotate(k * 0.28);
    path(g, [-0.05, 0, 0.05, 0, 0, -0.34 + Math.abs(k) * 0.08]);
    g.fillStyle = '#fef3c7';
    g.fill();
    g.restore();
  }
  // Estrella núcleo
  disc(g, 0, -0.1, 0.4, rad(g, 0, -0.1, 0.4, [[0, '#ffffff'], [0.45, c.a], [1, 'rgba(254,243,199,0)']]));
}

// =====================================================================================
//  CATÁLOGO DE MODELOS
//  ext: medio tamaño del sprite (radios) · engines: [x, y, ancho, largo] llamas hacia +y
//  lights: [x, y, color ('a'|'b'|#hex), hz, fase, tamaño] · core: [x, y, r] brillo central
//  dmg: tres puntos donde aparecen los daños (uno por vida perdida, en orden)
// =====================================================================================
export const MODELS = {
  recon: {
    ext: [3, 1.9], draw: reconDraw, glint: (skin) => panelPath(skin.style.panels),
    engines: [[0, 0.95, 0.27, 1]],
    lights: [[-2.66, 0, '#f43f5e', 1.25, 0, 0.8], [2.66, 0, '#34d399', 1.25, 0.5, 0.8], [-0.3, -1.36, 'a', 0.64, 0, 0.64]],
    core: [0, 0.06, 0.6],
    dmg: [[-1.8, 0.2], [0.35, -0.35], [1.7, -0.25]],
  },
  phantom: {
    ext: [2.1, 1.85], draw: phantom,
    engines: [[-0.3, 0.98, 0.18, 0.8], [0.3, 0.98, 0.18, 0.8]],
    lights: [[-1.95, 0.75, '#ffffff', 1.6, 0, 0.6], [1.95, 0.75, '#ffffff', 1.6, 0.5, 0.6]],
    core: [0, -0.85, 0.45],
    dmg: [[1.1, 0.45], [-0.7, 0.25], [0.1, -0.6]],
  },
  volt: {
    ext: [2, 1.65], draw: volt,
    engines: VOLT_PODS.map(([x, y]) => [x, y + 0.35, 0.12, 0.35]),
    lights: VOLT_PODS.map(([x, y], i) => [x, y - 0.18, 'b', 2.2, i * 0.25, 0.5]),
    core: [0, 0, 0.7],
    dmg: [[1.45, 1.05], [-1.45, -1.05], [0.3, 0.3]],
  },
  nova: {
    ext: [2.35, 2.35], draw: nova,
    engines: [[0, 0.72, 0.16, 0.55]],
    lights: [[0, -2.25, 'a', 0.8, 0, 0.5], [0, 2.25, 'b', 0.8, 0.5, 0.5], [-2.25, 0, 'a', 0.8, 0.25, 0.5], [2.25, 0, 'b', 0.8, 0.75, 0.5]],
    core: [0, 0, 1.3],
    dmg: [[1.2, -1.1], [-1.3, 0.9], [0.25, 0.2]],
  },
  titan: {
    ext: [1.9, 1.55], draw: titan,
    engines: [[-0.6, 1.12, 0.3, 1.4], [0.6, 1.12, 0.3, 1.4]],
    lights: [[-1.55, -0.45, 'a', 1, 0, 0.6], [1.55, -0.45, 'a', 1, 0.5, 0.6], [0, -1.45, '#f43f5e', 0.7, 0, 0.5]],
    core: [0, 0.1, 0.65],
    dmg: [[1.15, -0.2], [-0.9, 0.35], [0.05, -0.85]],
  },
  aurora: {
    ext: [1.55, 1.65], draw: aurora,
    engines: [[0, 1.4, 0.2, 0.6]],
    lights: [[-1.05, -0.6, 'a', 1.1, 0, 0.5], [1.05, -0.6, 'b', 1.1, 0.5, 0.5]],
    core: [0, -0.05, 0.9],
    dmg: [[0.95, 0.3], [-1.0, -0.1], [0.15, 0.55]],
  },
  warden: {
    ext: [1.55, 1.55], draw: warden,
    engines: [[-0.45, 1.15, 0.2, 0.75], [0.45, 1.15, 0.2, 0.75]],
    lights: WARDEN_BAYS.map(([x, y], i) => [x * 0.86, y * 0.86, 'b', 0.9, i / 6, 0.4]),
    core: [0, 0, 0.75],
    dmg: [[0.9, -0.6], [-0.95, 0.45], [0.2, 0.75]],
  },
  chrono: {
    ext: [1.7, 1.7], draw: chrono,
    engines: [[0, 1.62, 0.18, 0.6]],
    lights: [[0, -1.35, 'b', 1, 0, 0.45], [1.35, 0, 'b', 1, 0.25, 0.45], [0, 1.35, 'b', 1, 0.5, 0.45], [-1.35, 0, 'b', 1, 0.75, 0.45]],
    core: [0, 0, 0.9],
    dmg: [[1.05, -0.95], [-1.2, 0.7], [0.35, 0.25]],
  },
  quantum: {
    ext: [2.15, 1.45], draw: quantum,
    engines: [[0, 1.3, 0.14, 0.5]],
    lights: [[-1.9, 0.2, 'b', 1.3, 0, 0.55], [1.9, -0.2, 'b', 1.3, 0.5, 0.55]],
    core: [0, 0, 1.1],
    dmg: [[1.5, 0.25], [-1.4, -0.4], [0.4, -0.75]],
  },
  seraph: {
    ext: [2.25, 1.75], draw: seraph,
    engines: [[0, 1.2, 0.18, 1]],
    lights: [[-1.9, -0.75, 'a', 0.7, 0, 0.6], [1.9, -0.75, 'a', 0.7, 0.5, 0.6], [0, -1.4, 'b', 1.4, 0, 0.5]],
    core: [0, -0.1, 1.2],
    dmg: [[1.3, -0.5], [-1.25, -0.2], [0.05, 0.55]],
  },
};
