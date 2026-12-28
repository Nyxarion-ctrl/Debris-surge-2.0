// Modelos de las 10 unidades del hangar (arte estático, pre-renderizado una vez por tamaño).
// Unidad: 1 = radio de colisión de la nave (igual para todas: el juego es justo), pero cada
// modelo tiene su propia silueta, proporciones, motores, luces y puntos de daño.
// Las partes animadas (llamas, luces, auras, rotores…) se dibujan en js/game/ship.js.
import { baked } from '../../core/baked.js';
import { rgba, mix, tintCanvas } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';

// =====================================================================================
//  ORBITAL RECON · satélite clásico (bus con lámina térmica y paneles solares)
// =====================================================================================
// -------------------------------------------------------------------------------------
//  Geometría de paneles por estilo (también se usa para recortar el destello)
// -------------------------------------------------------------------------------------
const mirror = (pts) => pts.map((v, i) => (i % 2 === 0 ? -v : v));
const PANEL_SHAPES = {
  wide: [[-1.28, -0.52, -2.88, -0.52, -2.88, 0.52, -1.28, 0.52]],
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

// Ala solar realista (Recon): tres segmentos plegables con marco de aluminio, celdas
// fotovoltaicas azul oscuro con colectores finos, bisagras y un reflejo del color de la
// skin. side: -1 izquierda · 1 derecha
function solarWing(g, color, side) {
  const xa = side * 1.28;
  const xb = side * 2.88;
  const y0 = -0.52;
  const y1 = 0.52;
  const gap = 0.06;
  const W = (Math.abs(xb - xa) - gap * 2) / 3;
  for (let k = 0; k < 3; k++) {
    const x0 = Math.min(xa, xb) + k * (W + gap);
    // marco
    roundRect(g, x0, y0, W, y1 - y0, 0.03);
    g.fillStyle = metalGrad(g, '#94a3b8', x0, y0, x0 + W, y1);
    g.fill();
    // celdas: 4 × 4 con borde fino y degradado propio
    const pad = 0.04;
    const cw = (W - pad * 2) / 4;
    const ch = (y1 - y0 - pad * 2) / 4;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const cx = x0 + pad + i * cw;
        const cy = y0 + pad + j * ch;
        const cg = g.createLinearGradient(cx, cy, cx + cw, cy + ch);
        cg.addColorStop(0, '#1e3a8a');
        cg.addColorStop(0.55, '#0b1a45');
        cg.addColorStop(1, '#060d26');
        g.fillStyle = cg;
        g.fillRect(cx + 0.008, cy + 0.008, cw - 0.016, ch - 0.016);
        // colectores (líneas finas plateadas)
        g.fillStyle = 'rgba(203,213,225,.28)';
        g.fillRect(cx + cw * 0.33, cy + 0.01, 0.008, ch - 0.02);
        g.fillRect(cx + cw * 0.66, cy + 0.01, 0.008, ch - 0.02);
      }
    }
    // reflejo del cielo con el color de la skin
    g.save();
    g.beginPath();
    g.rect(x0 + pad, y0 + pad, W - pad * 2, y1 - y0 - pad * 2);
    g.clip();
    const sh = g.createLinearGradient(x0, y0, x0 + W, y1);
    sh.addColorStop(0, rgba(color, 0.5));
    sh.addColorStop(0.35, rgba(color, 0.08));
    sh.addColorStop(0.62, 'rgba(255,255,255,0)');
    sh.addColorStop(0.78, rgba(color, 0.22));
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh;
    g.fillRect(x0, y0, W, y1 - y0);
    g.restore();
    roundRect(g, x0, y0, W, y1 - y0, 0.03);
    g.strokeStyle = 'rgba(15,23,42,.9)';
    g.lineWidth = 0.02;
    g.stroke();
    // bisagra hacia el siguiente segmento
    if (k < 2) {
      for (const hy of [-0.3, 0.3]) {
        g.fillStyle = '#cbd5e1';
        g.fillRect(x0 + W - 0.01, hy - 0.05, gap + 0.02, 0.1);
        g.fillStyle = '#475569';
        g.fillRect(x0 + W + gap / 2 - 0.008, hy - 0.05, 0.016, 0.1);
      }
    }
  }
  // listón exterior con luz de estado del color de la skin
  const xe = side > 0 ? xb : xb;
  g.fillStyle = rgba(color, 0.95);
  g.fillRect(xe - (side > 0 ? 0.035 : 0), y0 + 0.08, 0.035, y1 - y0 - 0.16);
  // raíz del ala (mecanismo de giro)
  roundRect(g, xa - (side > 0 ? 0 : 0.1), -0.14, 0.1, 0.28, 0.03);
  g.fillStyle = metalGrad(g, '#64748b', xa - 0.1, -0.14, xa + 0.1, 0.14);
  g.fill();
}

// Brazo de los paneles del Recon: del costado del bus sale el MOTOR DE ORIENTACIÓN (el giro
// que apunta los paneles al Sol), luego una viga de caja con arriostrado en X, el arnés de
// cables dorado y, en la raíz del panel, una horquilla con dos bisagras. Encima de la viga, a
// media luz, el soporte donde van las antenas.
function reconBoom(g, s, c) {
  const xa = s * 0.62;
  const xm = s * 0.76;
  const xe = s * 1.23; // brazo largo: deja aire a las antenas entre el bus y el panel
  const lo = Math.min(xm, xe);
  const W = Math.abs(xe - xm);
  // placa de fondo de la viga (sombra del interior)
  g.fillStyle = 'rgba(15,23,42,.55)';
  g.fillRect(lo, -0.1, W, 0.2);
  // arriostrado en X (cuatro vanos)
  g.strokeStyle = '#64748b';
  g.lineWidth = 0.022;
  g.beginPath();
  for (let k = 0; k < 4; k++) {
    const x0 = lo + (W * k) / 4;
    const x1 = lo + (W * (k + 1)) / 4;
    g.moveTo(x0, -0.08);
    g.lineTo(x1, 0.08);
    g.moveTo(x0, 0.08);
    g.lineTo(x1, -0.08);
  }
  g.stroke();
  // largueros superior e inferior
  for (const y of [-0.1, 0.07]) {
    g.fillStyle = metalGrad(g, '#cbd5e1', lo, y, lo, y + 0.035);
    g.fillRect(lo, y, W, 0.035);
  }
  // montantes
  g.fillStyle = '#94a3b8';
  for (let k = 0; k <= 4; k++) g.fillRect(lo + (W * k) / 4 - 0.012, -0.1, 0.024, 0.2);
  // arnés de cables dorado con dos abrazaderas
  g.strokeStyle = '#d4a017';
  g.lineWidth = 0.018;
  g.beginPath();
  g.moveTo(xm, 0.045);
  g.lineTo(xe, 0.045);
  g.stroke();
  g.fillStyle = '#475569';
  for (const k of [0.2, 0.5, 0.8]) g.fillRect(lo + W * k - 0.012, 0.03, 0.024, 0.03);
  // horquilla de la raíz del panel: dos brazos a las bisagras (±0,3)
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(xe, -0.06);
  g.lineTo(s * 1.29, -0.3);
  g.moveTo(xe, 0.06);
  g.lineTo(s * 1.29, 0.3);
  g.strokeStyle = 'rgba(15,23,42,.8)';
  g.lineWidth = 0.06;
  g.stroke();
  g.strokeStyle = '#a8b5c6';
  g.lineWidth = 0.04;
  g.stroke();
  g.lineCap = 'butt';
  for (const y of [-0.3, 0.3]) {
    g.fillStyle = '#e2e8f0';
    g.beginPath();
    g.arc(s * 1.29, y, 0.03, 0, TAU);
    g.fill();
    g.fillStyle = '#475569';
    g.beginPath();
    g.arc(s * 1.29, y, 0.012, 0, TAU);
    g.fill();
  }
  // nudo de la horquilla
  roundRect(g, xe - 0.04, -0.09, 0.08, 0.18, 0.025);
  g.fillStyle = metalGrad(g, '#64748b', xe - 0.04, 0, xe + 0.04, 0);
  g.fill();
  // motor de orientación junto al bus: tambor con estrías y anillo del color de la unidad
  const dl = Math.min(xa, xm);
  roundRect(g, dl, -0.17, 0.14, 0.34, 0.05);
  g.fillStyle = metalGrad(g, '#94a3b8', dl, -0.17, dl + 0.14, 0.17);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.8)';
  g.lineWidth = 0.014;
  g.stroke();
  g.strokeStyle = 'rgba(15,23,42,.4)';
  g.lineWidth = 0.01;
  g.beginPath();
  for (const k of [0.3, 0.55, 0.8]) {
    g.moveTo(dl + 0.14 * k, -0.15);
    g.lineTo(dl + 0.14 * k, 0.15);
  }
  g.stroke();
  g.fillStyle = rgba(c.a, 0.9);
  g.fillRect(s > 0 ? xm - 0.02 : xm, -0.13, 0.02, 0.26);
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

// Antenas del Recon: centro del hexágono, eje del plato y su ángulo de reposo
export const RECON_ANT = { hx: -0.95, hy: -0.47, dx: 0.945, dy: -0.52, rest: 0.5, rx: 0, ry: -0.0414 };
// Plato de alta ganancia visto de tres cuartos, centrado en su eje (se hornea y gira en vivo)
export function reconDish(g, c) {
  g.save();
  g.scale(0.92, 0.92);
  g.fillStyle = '#0f172a'; // canto y espesor del plato
  g.beginPath();
  g.ellipse(0, 0.022, 0.217, 0.163, 0, 0, TAU);
  g.fill();
  g.fillStyle = metalGrad(g, '#e2e8f0', -0.2, -0.15, 0.2, 0.15);
  g.beginPath();
  g.ellipse(0, 0, 0.205, 0.15, 0, 0, TAU);
  g.fill();
  const bowl = g.createRadialGradient(0.03, 0.03, 0.01, 0, 0, 0.19);
  bowl.addColorStop(0, '#334155');
  bowl.addColorStop(0.55, '#94a3b8');
  bowl.addColorStop(1, '#e8eef5');
  g.fillStyle = bowl;
  g.beginPath();
  g.ellipse(0, 0, 0.183, 0.13, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.35)'; // gajos y aro interior
  g.lineWidth = 0.008;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    g.moveTo(Math.cos(a) * 0.05, Math.sin(a) * 0.036);
    g.lineTo(Math.cos(a) * 0.183, Math.sin(a) * 0.13);
  }
  g.moveTo(0.115, 0);
  g.ellipse(0, 0, 0.115, 0.082, 0, 0, TAU);
  g.stroke();
  // trípode y receptor, adelantados hacia arriba
  g.strokeStyle = '#1e293b';
  g.lineWidth = 0.018;
  g.beginPath();
  for (const [x, y] of [[-0.15, 0.05], [0.15, 0.05], [0, -0.12]]) {
    g.moveTo(x, y);
    g.lineTo(0, -0.045);
  }
  g.stroke();
  g.fillStyle = '#f1f5f9';
  g.beginPath();
  g.arc(0, -0.045, 0.042, 0, TAU);
  g.fill();
  g.strokeStyle = '#0f172a';
  g.lineWidth = 0.01;
  g.stroke();
  g.fillStyle = rgba(c.a, 0.95);
  g.beginPath();
  g.arc(0, -0.045, 0.021, 0, TAU);
  g.fill();
  g.restore();
}

// Barrido del hexágono: la celda encendida y las dos que se van apagando detrás (se hornea y
// gira de celda en celda)
export function reconSweep(g, c) {
  g.globalCompositeOperation = 'lighter';
  [1, 0.45, 0.18].forEach((k, n) => {
    const a = Math.PI / 6 - (n * TAU) / 6;
    const x = Math.cos(a) * 0.093;
    const y = Math.sin(a) * 0.093;
    g.globalAlpha = k;
    g.fillStyle = rgba(c.a, 0.85);
    g.beginPath();
    for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos((i / 6) * TAU) * 0.045, y + Math.sin((i / 6) * TAU) * 0.045);
    g.closePath();
    g.fill();
    g.globalAlpha = k * 0.7;
    g.drawImage(glowDot(c.a), x - 0.09, y - 0.09, 0.18, 0.18);
  });
  g.globalAlpha = 1;
}

function reconDraw(g, c0, skin, full = false) {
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
  const shapes = PANEL_SHAPES[style];
  if (shapes) {
    const cols = style === 'heavy' ? 7 : style === 'split' ? 5 : 6;
    const rows = style === 'split' ? 2 : 3;
    if (style === 'wide') {
      // un solo color fijo en las dos alas (antes una de cada color)
      solarWing(g, c.a, -1);
      solarWing(g, c.a, 1);
    } else {
      for (const s of shapes) {
        cells(g, s, c.a, cols, rows);
        cells(g, mirror(s), c.b, cols, rows);
      }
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

  // Brazos de los paneles (encima de las raíces de las alas)
  reconBoom(g, -1, c);
  reconBoom(g, 1, c);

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

  // ── Bus principal (centro): NÚCLEO RESONADOR de la Onda de choque ──
  // Diseño propio del Recon (2.0), tomando como referencia los detalles de la v1 (pantallas
  // de misión, franja de servicio y lámina dorada) pero reinterpretados: en el centro, el
  // emisor resonador que lanza la onda de choque y el pulso; a su alrededor, el anillo de
  // 12 celdas que se encienden con la chatarra que lleva la red de arrastre (capacidad 12).
  // Lo animado (lente, celdas, pantallas, destellos) va en ship.js · LIVE.recon.
  const BUS = (gg) => roundRect(gg, -0.66, -0.5, 1.32, 1.06, 0.18);
  BUS(g);
  const body = g.createLinearGradient(-0.66, -0.5, 0.66, 0.56);
  body.addColorStop(0, '#e2e8f0');
  body.addColorStop(0.3, '#94a3b8');
  body.addColorStop(0.7, '#475569');
  body.addColorStop(1, '#1e293b');
  g.fillStyle = body;
  g.fill();
  g.save();
  BUS(g);
  g.clip();
  // Placas del casco: cuatro cuadrantes con junta en cruz y bisel
  g.strokeStyle = 'rgba(15,23,42,.55)';
  g.lineWidth = 0.022;
  g.beginPath();
  g.moveTo(-0.66, 0.0);
  g.lineTo(0.66, 0.0);
  g.moveTo(0, -0.5);
  g.lineTo(0, 0.56);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.18)';
  g.lineWidth = 0.01;
  g.beginPath();
  g.moveTo(-0.66, 0.02);
  g.lineTo(0.66, 0.02);
  g.moveTo(0.02, -0.5);
  g.lineTo(0.02, 0.56);
  g.stroke();
  // Rejillas de ventilación laterales (como en la v1, más finas)
  for (const sx of [-1, 1]) {
    roundRect(g, sx > 0 ? 0.56 : -0.64, -0.2, 0.08, 0.5, 0.03);
    g.fillStyle = '#273244';
    g.fill();
    for (let k = 0; k < 7; k++) {
      g.fillStyle = '#0b1220';
      g.fillRect(sx > 0 ? 0.575 : -0.625, -0.16 + k * 0.064, 0.05, 0.026);
      g.fillStyle = 'rgba(255,255,255,.15)';
      g.fillRect(sx > 0 ? 0.575 : -0.625, -0.134 + k * 0.064, 0.05, 0.006);
    }
  }
  // Instrumentos de misión (sustituyen a las dos pantallas planas de la v1):
  //  · izquierda: RADAR DE ARRASTRE, visor redondo que localiza la chatarra (la de la red
  //    aparece como ecos) — heredero de la pantalla verde de telemetría
  //  · derecha: CONDENSADOR DE PULSO, cápsula de vidrio con plasma que sube con la energía
  //    — heredero de las barras moradas de energía
  // (lo vivo de ambos se dibuja en ship.js · LIVE.recon)
  // radar: bisel torneado y pantalla de fósforo
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.beginPath();
  g.arc(-0.455, -0.315, 0.145, 0, TAU);
  g.fill();
  g.fillStyle = metalGrad(g, '#94a3b8', -0.6, -0.46, -0.31, -0.17);
  g.beginPath();
  g.arc(-0.47, -0.33, 0.14, 0, TAU);
  g.fill();
  g.fillStyle = '#021208';
  g.beginPath();
  g.arc(-0.47, -0.33, 0.11, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(52,211,153,.3)';
  g.lineWidth = 0.008;
  for (const r of [0.04, 0.075]) {
    g.beginPath();
    g.arc(-0.47, -0.33, r, 0, TAU);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-0.58, -0.33);
  g.lineTo(-0.36, -0.33);
  g.moveTo(-0.47, -0.44);
  g.lineTo(-0.47, -0.22);
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.strokeStyle = 'rgba(226,232,240,.5)';
    g.lineWidth = 0.008;
    g.beginPath();
    g.moveTo(-0.47 + Math.cos(a) * 0.115, -0.33 + Math.sin(a) * 0.115);
    g.lineTo(-0.47 + Math.cos(a) * 0.132, -0.33 + Math.sin(a) * 0.132);
    g.stroke();
  }
  // condensador: soportes, tapas metálicas y tubo de vidrio vacío
  for (const x of [0.29, 0.61]) {
    roundRect(g, x - 0.035, -0.41, 0.07, 0.16, 0.02);
    g.fillStyle = metalGrad(g, '#64748b', x - 0.035, -0.41, x + 0.035, -0.25);
    g.fill();
  }
  roundRect(g, 0.31, -0.385, 0.28, 0.11, 0.055);
  g.fillStyle = '#0d0620';
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.7)';
  g.lineWidth = 0.014;
  g.stroke();
  // marcas de nivel grabadas en el tubo
  g.strokeStyle = 'rgba(226,232,240,.35)';
  g.lineWidth = 0.006;
  for (let i = 1; i < 5; i++) {
    const x = 0.31 + (i / 5) * 0.28;
    g.beginPath();
    g.moveTo(x, -0.285);
    g.lineTo(x, -0.305);
    g.stroke();
  }
  // electrodos en las puntas
  for (const x of [0.32, 0.58]) {
    g.fillStyle = '#cbd5e1';
    g.beginPath();
    g.arc(x, -0.33, 0.016, 0, TAU);
    g.fill();
  }
  // Lámina térmica dorada (MLI) en franja baja, con remates de aviso (la franja de la v1)
  roundRect(g, -0.56, 0.37, 1.12, 0.13, 0.04);
  const mli = g.createLinearGradient(-0.56, 0.37, 0.56, 0.5);
  mli.addColorStop(0, '#fde68a');
  mli.addColorStop(0.3, '#b45309');
  mli.addColorStop(0.55, '#fbbf24');
  mli.addColorStop(0.8, '#92400e');
  mli.addColorStop(1, '#fcd34d');
  g.fillStyle = mli;
  g.fill();
  g.strokeStyle = 'rgba(69,26,3,.55)';
  g.lineWidth = 0.012;
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const x = -0.5 + i * 0.17;
    g.moveTo(x, 0.38);
    g.lineTo(x + 0.08, 0.49);
  }
  g.stroke();
  for (const sx of [-1, 1]) {
    g.save();
    roundRect(g, sx < 0 ? -0.56 : 0.4, 0.37, 0.16, 0.13, 0.03);
    g.clip();
    g.fillStyle = '#facc15';
    g.fillRect(-0.6, 0.36, 1.2, 0.16);
    g.fillStyle = '#111827';
    for (let x = -0.6; x < 0.6; x += 0.08) {
      g.beginPath();
      g.moveTo(x, 0.5);
      g.lineTo(x + 0.04, 0.37);
      g.lineTo(x + 0.065, 0.37);
      g.lineTo(x + 0.025, 0.5);
      g.fill();
    }
    g.restore();
  }
  g.restore();
  // Marco del bus: aluminio con un filo fino del color de la unidad
  BUS(g);
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 0.06;
  g.stroke();
  roundRect(g, -0.61, -0.45, 1.22, 0.96, 0.14);
  g.strokeStyle = rgba(c.a, 0.7);
  g.lineWidth = 0.018;
  g.stroke();

  // ── Núcleo resonador ──
  const ER = 0.35;
  // sombra y carcasa del emisor (corona de aluminio torneado)
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.beginPath();
  g.arc(0.025, 0.035, ER + 0.02, 0, TAU);
  g.fill();
  const bez = g.createLinearGradient(-ER, -ER, ER, ER);
  bez.addColorStop(0, '#f1f5f9');
  bez.addColorStop(0.4, '#94a3b8');
  bez.addColorStop(1, '#1e293b');
  g.fillStyle = bez;
  g.beginPath();
  g.arc(0, 0, ER, 0, TAU);
  g.fill();
  // estrías de torneado
  g.strokeStyle = 'rgba(15,23,42,.35)';
  g.lineWidth = 0.006;
  for (let r = ER - 0.012; r > ER - 0.06; r -= 0.012) {
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  }
  // anillo de 12 celdas de la red (apagadas: se encienden en LIVE.recon)
  for (let i = 0; i < 12; i++) {
    const a0 = -Math.PI / 2 + (i / 12) * TAU + 0.05;
    const a1 = -Math.PI / 2 + ((i + 1) / 12) * TAU - 0.05;
    g.beginPath();
    g.arc(0, 0, ER - 0.07, a0, a1);
    g.arc(0, 0, ER - 0.13, a1, a0, true);
    g.closePath();
    g.fillStyle = '#0b1220';
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.35)';
    g.lineWidth = 0.008;
    g.stroke();
  }
  // cuatro tornillos de la corona
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const bx = Math.cos(a) * (ER - 0.035);
    const by = Math.sin(a) * (ER - 0.035);
    g.fillStyle = '#1e293b';
    g.beginPath();
    g.arc(bx, by, 0.022, 0, TAU);
    g.fill();
    g.fillStyle = '#e2e8f0';
    g.beginPath();
    g.arc(bx - 0.005, by - 0.005, 0.012, 0, TAU);
    g.fill();
  }
  // pozo de la lente (fondo oscuro; la lente viva se dibuja encima)
  const well = g.createRadialGradient(0, 0, 0.02, 0, 0, ER - 0.14);
  well.addColorStop(0, rgba(c.a, 0.35));
  well.addColorStop(0.6, '#06101f');
  well.addColorStop(1, '#02040a');
  g.fillStyle = well;
  g.beginPath();
  g.arc(0, 0, ER - 0.14, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(226,232,240,.55)';
  g.lineWidth = 0.014;
  g.stroke();
  // brillo de la corona arriba a la izquierda
  g.strokeStyle = 'rgba(255,255,255,.6)';
  g.lineWidth = 0.016;
  g.beginPath();
  g.arc(0, 0, ER - 0.008, Math.PI * 1.05, Math.PI * 1.45);
  g.stroke();

  // Remaches del bus
  g.fillStyle = 'rgba(15,23,42,.7)';
  for (const [x, y] of [[-0.47, 0.53], [-0.2, 0.53], [0.2, 0.53], [0.47, 0.53], [-0.47, -0.48], [0.47, -0.48]]) {
    g.beginPath();
    g.arc(x, y, 0.025, 0, TAU);
    g.fill();
  }

  // ── Proa: cabina del piloto + HORQUILLA COLECTORA ──
  // Todo de frente y plano, como el resto del satélite. Sobre el bus, la cabina compacta del
  // piloto que limpia la órbita, con su cúpula. Desde los hombros del bus suben las dos púas
  // de la horquilla colectora; en sus puntas, dos emisores enfrentados crean entre ellos el haz
  // tractor (absorb.js · recon [0, −1,46]). El hueco entre las púas deja libre la vista del
  // piloto. Lo atrapado baja por el canal de cada púa hasta el núcleo.
  // Las antenas van en las raíces de los brazos de los paneles, como en un satélite real.
  // Lo animado (emisores, campo, pulsos, luces) va en ship.js · LIVE.recon y en las luces del
  // modelo: en el sprite todo es estático, sin coste por cuadro.
  const steel = (x0, y0, x1, y1) => metalGrad(g, '#94a3b8', x0, y0, x1, y1);
  const rod = (pts, w, chan) => {
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.strokeStyle = 'rgba(15,23,42,.8)';
    g.lineWidth = w + 0.022;
    g.stroke();
    g.strokeStyle = '#a8b5c6';
    g.lineWidth = w;
    g.stroke();
    if (chan) {
      g.strokeStyle = '#0b1220';
      g.lineWidth = chan;
      g.stroke();
    }
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // · Antenas sobre los brazos de los paneles, cada una con su zapata y su soporte
  g.lineCap = 'butt';
  for (const s of [-1, 1]) {
    // zapata atornillada a la viga
    roundRect(g, s * 0.95 - 0.09, -0.17, 0.18, 0.075, 0.02);
    g.fillStyle = steel(s * 0.95 - 0.09, 0, s * 0.95 + 0.09, 0);
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.75)';
    g.lineWidth = 0.012;
    g.stroke();
    g.fillStyle = '#1e293b';
    for (const k of [-0.06, 0.06]) g.fillRect(s * 0.95 + k - 0.01, -0.143, 0.02, 0.02);
  }
  // izquierda: antena plana de haz electrónico (hexágono de celdas) sobre una horquilla corta
  const hex = (x, y, r) => {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
  };
  rod([-1.01, -0.17, -1.05, -0.33], 0.034);
  rod([-0.89, -0.17, -0.85, -0.33], 0.034);
  const HX = -0.95;
  const HY = -0.47;
  hex(HX, HY, 0.215); // canto oscuro
  g.fillStyle = '#0f172a';
  g.fill();
  hex(HX, HY, 0.2); // marco metálico
  g.fillStyle = metalGrad(g, '#cbd5e1', HX - 0.2, HY - 0.2, HX + 0.2, HY + 0.2);
  g.fill();
  hex(HX, HY, 0.163); // cara hundida
  g.fillStyle = '#071425';
  g.fill();
  // siete celdas: la del centro, encendida con el color de la nave
  for (let i = -1; i < 6; i++) {
    const a = Math.PI / 6 + (i / 6) * TAU;
    const x = i < 0 ? HX : HX + Math.cos(a) * 0.093;
    const y = i < 0 ? HY : HY + Math.sin(a) * 0.093;
    hex(x, y, 0.047);
    g.fillStyle = i < 0 ? rgba(c.a, 0.95) : lin(g, x - 0.04, y - 0.04, x + 0.04, y + 0.04, [[0, mix('#1e3a5f', c.a, 0.45)], [1, mix('#0b1f3a', c.a, 0.12)]]);
    g.fill();
    g.strokeStyle = rgba(c.a, 0.45);
    g.lineWidth = 0.008;
    g.stroke();
  }
  // filo de luz arriba a la izquierda del marco
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 0.014;
  g.beginPath();
  for (let i = 3; i <= 5; i++) g.lineTo(HX + Math.cos((i / 6) * TAU) * 0.192, HY + Math.sin((i / 6) * TAU) * 0.192);
  g.stroke();

  // derecha: plato de alta ganancia sobre brazo articulado, con trípode y receptor
  rod([0.95, -0.17, 0.89, -0.27, 0.945, -0.48], 0.05);
  g.fillStyle = '#e2e8f0'; // articulación
  g.beginPath();
  g.arc(0.89, -0.27, 0.036, 0, TAU);
  g.fill();
  g.fillStyle = '#d97706';
  g.beginPath();
  g.arc(0.89, -0.27, 0.018, 0, TAU);
  g.fill();
  // el plato gira en vivo (ship.js · LIVE.recon); aquí solo para siluetas y restos
  if (full) {
    g.save();
    g.translate(RECON_ANT.dx, RECON_ANT.dy);
    g.rotate(RECON_ANT.rest);
    reconDish(g, c);
    g.restore();
  }

  // · Horquilla colectora: púas desde los hombros del bus, emisores enfrentados en las puntas
  for (const s of [-1, 1]) {
    // zapata en el hombro del bus
    roundRect(g, s * 0.57 - 0.09, -0.6, 0.18, 0.12, 0.04);
    g.fillStyle = steel(s * 0.57 - 0.09, -0.6, s * 0.57 + 0.09, -0.48);
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.75)';
    g.lineWidth = 0.012;
    g.stroke();
    // púa con su canal de transferencia
    rod([s * 0.57, -0.56, s * 0.6, -1.12, s * 0.43, -1.4], 0.075, 0.022);
    // bobina de captura en el tramo recto
    for (let k = 0; k < 3; k++) {
      g.fillStyle = k % 2 ? '#b45309' : '#f59e0b';
      g.fillRect(s * 0.585 - 0.055, -0.92 + k * 0.034, 0.11, 0.022);
    }
    // codo con la luz de navegación (la luz viva del modelo va encima)
    g.fillStyle = steel(s * 0.6 - 0.05, -1.12, s * 0.6 + 0.05, -1.12);
    g.beginPath();
    g.arc(s * 0.6, -1.12, 0.05, 0, TAU);
    g.fill();
    g.fillStyle = s < 0 ? '#f43f5e' : '#34d399';
    g.beginPath();
    g.arc(s * 0.6, -1.12, 0.024, 0, TAU);
    g.fill();
    // emisor de la punta: cabezal cerámico con la lente mirando al centro
    g.save();
    g.translate(s * 0.4, -1.43);
    roundRect(g, -0.075, -0.055, 0.15, 0.11, 0.04);
    g.fillStyle = metalGrad(g, '#f1f5f9', -0.075, 0, 0.075, 0);
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.6)';
    g.lineWidth = 0.01;
    g.stroke();
    g.fillStyle = '#06101f';
    g.beginPath();
    g.arc(-s * 0.035, 0, 0.034, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(c.a, 0.95);
    g.lineWidth = 0.012;
    g.stroke();
    g.restore();
  }
  // traza tenue del campo entre los emisores (el campo vivo late encima)
  g.strokeStyle = rgba(c.a, 0.28);
  g.lineWidth = 0.012;
  g.setLineDash([0.035, 0.03]);
  g.beginPath();
  g.moveTo(-0.33, -1.43);
  g.quadraticCurveTo(0, -1.52, 0.33, -1.43);
  g.stroke();
  g.setLineDash([]);

  // · Cabina del piloto: módulo presurizado de mando, apoyado sobre el bus
  // collar de acoplamiento con sus pernos
  roundRect(g, -0.3, -0.61, 0.6, 0.12, 0.03);
  g.fillStyle = metalGrad(g, '#475569', -0.3, -0.61, 0.3, -0.49);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.8)';
  g.lineWidth = 0.012;
  g.stroke();
  g.fillStyle = '#cbd5e1';
  for (const x of [-0.22, -0.08, 0.08, 0.22]) {
    g.beginPath();
    g.arc(x, -0.55, 0.014, 0, TAU);
    g.fill();
  }
  // propulsores de maniobra (RCS) a los lados: bloque con dos toberas hacia fuera
  for (const sx of [-1, 1]) {
    roundRect(g, sx * 0.44 - (sx > 0 ? 0 : 0.06), -0.76, 0.06, 0.12, 0.02);
    g.fillStyle = metalGrad(g, '#64748b', sx * 0.44, -0.76, sx * 0.5, -0.64);
    g.fill();
    g.fillStyle = '#334155';
    for (const y of [-0.735, -0.685]) {
      g.beginPath();
      g.moveTo(sx * 0.5, y - 0.012);
      g.lineTo(sx * 0.535, y - 0.022);
      g.lineTo(sx * 0.535, y + 0.022);
      g.lineTo(sx * 0.5, y + 0.012);
      g.closePath();
      g.fill();
    }
  }
  // casco del módulo: chaflanado hacia la cúpula
  const hull = () => {
    g.beginPath();
    g.moveTo(-0.44, -0.58);
    g.lineTo(0.44, -0.58);
    g.lineTo(0.44, -0.8);
    g.lineTo(0.33, -0.95);
    g.lineTo(-0.33, -0.95);
    g.lineTo(-0.44, -0.8);
    g.closePath();
  };
  hull();
  g.fillStyle = metalGrad(g, '#a3b1c2', -0.44, -0.95, 0.44, -0.58);
  g.fill();
  g.save();
  hull();
  g.clip();
  // placas del casco: costura horizontal, dos verticales y sombra inferior
  g.strokeStyle = 'rgba(15,23,42,.35)';
  g.lineWidth = 0.01;
  g.beginPath();
  g.moveTo(-0.44, -0.79);
  g.lineTo(0.44, -0.79);
  g.moveTo(-0.3, -0.79);
  g.lineTo(-0.3, -0.58);
  g.moveTo(0.3, -0.79);
  g.lineTo(0.3, -0.58);
  g.stroke();
  g.fillStyle = 'rgba(15,23,42,.22)';
  g.fillRect(-0.44, -0.62, 0.88, 0.04);
  // franja de identificación con el color de la unidad
  g.fillStyle = rgba(c.a, 0.85);
  g.fillRect(-0.44, -0.83, 0.1, 0.025);
  g.fillRect(0.34, -0.83, 0.1, 0.025);
  g.restore();
  hull();
  g.strokeStyle = 'rgba(15,23,42,.8)';
  g.lineWidth = 0.026;
  g.stroke();
  // remaches de las placas laterales
  g.fillStyle = '#e2e8f0';
  for (const x of [-0.37, 0.37]) {
    for (const y of [-0.74, -0.65]) {
      g.beginPath();
      g.arc(x, y, 0.012, 0, TAU);
      g.fill();
    }
  }
  // bahía de instrumentos: barras de sistemas, dial y testigos (los vivos parpadean encima)
  roundRect(g, -0.25, -0.76, 0.5, 0.14, 0.035);
  g.fillStyle = '#061226';
  g.fill();
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.018;
  g.stroke();
  g.fillStyle = rgba(c.a, 0.85);
  for (const [x, h] of [[-0.2, 0.07], [-0.165, 0.1], [-0.13, 0.05], [-0.095, 0.085]]) g.fillRect(x, -0.64 - h, 0.022, h);
  g.strokeStyle = rgba(c.a, 0.8);
  g.lineWidth = 0.01;
  g.beginPath();
  g.arc(0.02, -0.69, 0.038, Math.PI * 0.8, Math.PI * 2.2);
  g.moveTo(0.02, -0.69);
  g.lineTo(0.045, -0.715);
  g.stroke();
  for (const [x, col] of [[0.12, '#facc15'], [0.165, '#34d399'], [0.21, '#f43f5e']]) {
    g.fillStyle = mix(col, '#061226', 0.45);
    g.beginPath();
    g.arc(x, -0.69, 0.016, 0, TAU);
    g.fill();
  }
  // escotilla de acceso sobre la bahía con su asa
  g.strokeStyle = 'rgba(15,23,42,.45)';
  g.lineWidth = 0.01;
  roundRect(g, -0.16, -0.925, 0.32, 0.11, 0.03);
  g.stroke();
  g.strokeStyle = '#e2e8f0';
  g.lineWidth = 0.014;
  g.beginPath();
  g.moveTo(-0.05, -0.87);
  g.lineTo(0.05, -0.87);
  g.stroke();

  // anillo de sellado de la cúpula, con pernos
  roundRect(g, -0.31, -0.985, 0.62, 0.05, 0.02);
  g.fillStyle = metalGrad(g, '#cbd5e1', -0.31, -0.985, 0.31, -0.935);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.7)';
  g.lineWidth = 0.01;
  g.stroke();
  g.fillStyle = '#475569';
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.arc(-0.27 + i * 0.09, -0.96, 0.01, 0, TAU);
    g.fill();
  }
  // cúpula de vidrio con el piloto
  const DY0 = -0.985;
  const DR = 0.26;
  g.save();
  g.beginPath();
  g.arc(0, DY0, DR, Math.PI, 0);
  g.closePath();
  const dome = g.createRadialGradient(-0.08, DY0 - 0.15, 0.02, 0, DY0, DR + 0.02);
  dome.addColorStop(0, 'rgba(224,242,254,.7)');
  dome.addColorStop(0.5, rgba(c.a, 0.3));
  dome.addColorStop(1, 'rgba(8,47,73,.9)');
  g.fillStyle = dome;
  g.fill();
  g.clip();
  // asiento: respaldo y reposacabezas
  g.fillStyle = '#1e293b';
  roundRect(g, -0.13, DY0 - 0.15, 0.26, 0.17, 0.04);
  g.fill();
  // traje: hombros blancos con franja del color de la unidad
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.ellipse(0, DY0, 0.12, 0.06, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = rgba(c.a, 0.9);
  g.fillRect(-0.12, DY0 - 0.025, 0.24, 0.016);
  // casco con visor
  g.fillStyle = '#f1f5f9';
  g.beginPath();
  g.arc(0, DY0 - 0.1, 0.075, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.5)';
  g.lineWidth = 0.008;
  g.stroke();
  const vis = g.createLinearGradient(0, DY0 - 0.13, 0, DY0 - 0.08);
  vis.addColorStop(0, mix(c.a, '#ffffff', 0.35));
  vis.addColorStop(1, mix(c.a, '#061226', 0.5));
  g.fillStyle = vis;
  roundRect(g, -0.055, DY0 - 0.13, 0.11, 0.045, 0.02);
  g.fill();
  // costillas del marco de la cúpula (meridianos) y reflejo
  g.strokeStyle = 'rgba(203,213,225,.55)';
  g.lineWidth = 0.012;
  g.beginPath();
  g.ellipse(0, DY0, DR * 0.5, DR, 0, Math.PI, 0);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 0.028;
  g.beginPath();
  g.arc(0, DY0, DR - 0.06, Math.PI * 1.15, Math.PI * 1.42);
  g.stroke();
  g.restore();
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 0.032;
  g.beginPath();
  g.arc(0, DY0, DR, Math.PI, 0);
  g.stroke();
  // sensor de proa en lo alto de la cúpula
  g.fillStyle = '#e2e8f0';
  roundRect(g, -0.03, DY0 - DR - 0.035, 0.06, 0.04, 0.012);
  g.fill();
  g.fillStyle = rgba(c.a, 0.95);
  g.fillRect(-0.015, DY0 - DR - 0.025, 0.03, 0.014);
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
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
// Casco de metal anodizado: aluminio teñido con el color de la skin, con brillo
// especular en la arista iluminada, banda de reflejo y caída a sombra (como metal real)
const hull = (g, c, x0 = -1, y0 = -1, x1 = 1, y1 = 1) => {
  const t = c.hullTint ?? c.body;
  return lin(g, x0, y0, x1, y1, [
    [0, '#f1f5f9'], [0.1, mix('#94a3b8', t, 0.35)], [0.3, mix('#64748b', t, 0.5)],
    [0.42, mix('#94a3b8', t, 0.4)], [0.5, mix('#475569', t, 0.6)], [0.78, mix('#1e293b', t, 0.7)], [1, '#02040a'],
  ]);
};
// Metales con nombre (oro pulido, latón, cobre, acero, titanio, metal de cañón)
const METAL = {
  gold: [[0, '#fffbeb'], [0.18, '#fde68a'], [0.38, '#ca8a04'], [0.5, '#fef08a'], [0.62, '#a16207'], [0.85, '#713f12'], [1, '#1c1005']],
  brass: [[0, '#fef3c7'], [0.25, '#d4a24c'], [0.5, '#8a5a1c'], [0.62, '#e5b86a'], [1, '#2b1a07']],
  copper: [[0, '#fed7aa'], [0.3, '#c2410c'], [0.5, '#fdba74'], [0.7, '#7c2d12'], [1, '#2a0e04']],
  steel: [[0, '#f8fafc'], [0.25, '#cbd5e1'], [0.45, '#64748b'], [0.55, '#e2e8f0'], [0.8, '#334155'], [1, '#0f172a']],
  titanium: [[0, '#e5e7eb'], [0.3, '#9ca3af'], [0.5, '#4b5563'], [0.6, '#d1d5db'], [1, '#111827']],
  gun: [[0, '#94a3b8'], [0.25, '#334155'], [0.5, '#1e293b'], [0.6, '#475569'], [1, '#020617']],
};
const metal = (g, kind, x0, y0, x1, y1) => lin(g, x0, y0, x1, y1, METAL[kind]);
// Metal torneado (piezas redondas): reflejos en abanico alrededor del centro, como el
// acero mecanizado real. tint tiñe el metal con el color de la skin.
function turned(g, x, y, kind = 'steel', tint = null, k = 0.3) {
  if (!g.createConicGradient) return metal(g, kind, x - 1, y - 1, x + 1, y + 1);
  const st = METAL[kind];
  const gr = g.createConicGradient(-0.6, x, y);
  const seq = [st[0][1], st[2][1], st[4][1], st[1][1], st[5]?.[1] ?? st[3][1], st[0][1], st[3][1], st[2][1], st[0][1]];
  seq.forEach((col, i) => gr.addColorStop(i / (seq.length - 1), tint ? mix(col, tint, k) : col));
  return gr;
}
// Detalle de nave real sobre la forma actual (ya trazada con path): líneas de panel finas,
// cepillado del metal y remaches en las juntas. Se recorta a la forma.
function plating(g, x0, y0, x1, y1, { rows = 4, cols = 3, rivet = true, brush = 0.05, line = 'rgba(2,6,23,.45)' } = {}) {
  g.save();
  g.clip();
  // cepillado: rayas finísimas alternas
  g.fillStyle = `rgba(255,255,255,${brush})`;
  for (let y = y0; y < y1; y += 0.035) g.fillRect(x0, y, x1 - x0, 0.008);
  // líneas de panel
  g.strokeStyle = line;
  g.lineWidth = 0.014;
  g.beginPath();
  for (let i = 1; i < rows; i++) {
    const y = y0 + ((y1 - y0) * i) / rows;
    g.moveTo(x0, y);
    g.lineTo(x1, y);
  }
  for (let j = 1; j < cols; j++) {
    const x = x0 + ((x1 - x0) * j) / cols;
    g.moveTo(x, y0);
    g.lineTo(x, y1);
  }
  g.stroke();
  // luz en el borde superior de cada junta (relieve)
  g.strokeStyle = 'rgba(255,255,255,.12)';
  g.beginPath();
  for (let i = 1; i < rows; i++) {
    const y = y0 + ((y1 - y0) * i) / rows + 0.014;
    g.moveTo(x0, y);
    g.lineTo(x1, y);
  }
  g.stroke();
  if (rivet) {
    g.fillStyle = 'rgba(2,6,23,.55)';
    for (let i = 1; i < rows; i++) {
      const y = y0 + ((y1 - y0) * i) / rows;
      for (let x = x0 + 0.05; x < x1; x += 0.11) {
        g.beginPath();
        g.arc(x, y - 0.03, 0.011, 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();
}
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
// HUD encendido y reflejo. La usan las unidades tripuladas (Phantom, Volt, Titan; el Recon
// lleva la suya propia). Nova, Chrono y Quantum no son naves tripuladas y Aurora y Seraph
// son entidades: no llevan cabina.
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
// Módulo del cañón: [y de la base, compresión vertical]; pod(y) pasa del diseño original
export const PHANTOM_POD = [-1.45, 0.82];
export const phantomPodY = (y) => PHANTOM_POD[0] + (y + 1.26) * PHANTOM_POD[1];
export const PHANTOM_MUZZLE = [0, phantomPodY(-2.16)]; // boca del cañón de riel
export const PHANTOM_HULL = mirrorX([0, -1.7, 0.42, -0.55, 1.95, 0.75, 1.05, 0.62, 0.55, 1.02, 0, 0.72]);
function phantom(g, c) {
  path(g, PHANTOM_HULL);
  g.fillStyle = lin(g, -1.5, -1.5, 1.5, 1.2, [[0, '#94a3b8'], [0.16, '#334155'], [0.34, '#1e293b'], [0.42, '#3b4a60'], [0.52, '#172032'], [0.75, '#0b1220'], [1, '#020409']]);
  g.fill();
  // Recubrimiento absorbente: textura cepillada y paneles con juntas en sierra
  path(g, PHANTOM_HULL);
  plating(g, -2, -1.7, 2, 1.05, { rows: 7, cols: 8, rivet: false, brush: 0.03, line: 'rgba(2,6,23,.5)' });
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
  // Compuertas de la bodega de armas (bajo las alas) con bisagras
  for (const s of [-1, 1]) {
    const bay = [s * 0.62, 0.12, s * 1.08, 0.36, s * 1.02, 0.46, s * 0.58, 0.24];
    path(g, bay);
    g.fillStyle = 'rgba(2,6,23,.65)';
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.45)';
    g.lineWidth = 0.018;
    g.stroke();
    seam(g, [s * 0.6, 0.18, s * 1.05, 0.41], 'rgba(148,163,184,.3)', 0.012);
    // Aletas estabilizadoras (derivas) inclinadas
    path(g, [s * 0.5, 0.55, s * 0.82, 0.38, s * 0.86, 0.46, s * 0.56, 0.68]);
    g.fillStyle = lin(g, s * 0.5, 0.4, s * 0.86, 0.68, [[0, '#475569'], [1, '#0f172a']]);
    g.fill();
    seam(g, [s * 0.5, 0.55, s * 0.82, 0.38], rgba(c.b, 0.7), 0.018);
    // Galones de escuadrón y LEDs del borde de salida
    for (let k = 0; k < 3; k++) seam(g, [s * (1.25 + k * 0.1), 0.5 + k * 0.03, s * (1.33 + k * 0.1), 0.42 + k * 0.03], rgba(c.b, 0.5), 0.02);
    leds(g, [s * 0.8, 0.66, s * 1.2, 0.68, s * 1.6, 0.72], c.b, 0.016);
  }
  // Tira de sensores de la proa y sello de la unidad
  seam(g, [0, -1.62, 0, -1.36], rgba(c.b, 0.8), 0.03);
  leds(g, [0, -1.55, 0, -1.45], '#ffffff', 0.012);
  path(g, [-0.1, 0.4, 0.1, 0.4, 0.06, 0.5, -0.06, 0.5]);
  g.fillStyle = rgba(c.b, 0.5);
  g.fill();
  // Tomas de aire junto a las raíces alares
  for (const s of [-1, 1]) {
    path(g, [s * 0.22, -0.25, s * 0.5, -0.05, s * 0.48, 0.12, s * 0.2, -0.05]);
    g.fillStyle = '#000';
    g.fill();
    seam(g, [s * 0.22, -0.25, s * 0.5, -0.05], rgba(c.b, 0.6), 0.02);
  }
  // Superficies de control: alerones y flaps con línea de bisagra y carenados de actuador
  for (const s of [-1, 1]) {
    for (const [a0, a1] of [[0.62, 1.02], [1.08, 1.6]]) {
      const ya = 0.62 + (a0 - 0.6) * 0.12;
      const yb = 0.62 + (a1 - 0.6) * 0.12;
      path(g, [s * a0, ya - 0.13, s * a1, yb - 0.13, s * a1, yb, s * a0, ya]);
      g.fillStyle = 'rgba(148,163,184,.08)';
      g.fill();
      seam(g, [s * a0, ya - 0.13, s * a1, yb - 0.13], 'rgba(2,6,23,.8)', 0.02);
      seam(g, [s * a0, ya - 0.115, s * a1, yb - 0.115], 'rgba(203,213,225,.18)', 0.01);
      for (const k of [0.3, 0.7]) {
        const x = a0 + (a1 - a0) * k;
        roundRect(g, s * x - 0.025, 0.62 + (x - 0.6) * 0.12 - 0.17, 0.05, 0.12, 0.02);
        g.fillStyle = metal(g, 'gun', s * x - 0.03, 0, s * x + 0.03, 0);
        g.fill();
      }
    }
  }
  // Bordes de ataque: listón de titanio con el filo iluminado de la skin
  seam(g, [-1.95, 0.75, -0.42, -0.55, 0, -1.7, 0.42, -0.55, 1.95, 0.75], '#94a3b8', 0.075);
  seam(g, [-1.95, 0.75, -0.42, -0.55, 0, -1.7, 0.42, -0.55, 1.95, 0.75], c.b, 0.03);
  // Cabina tripulada con tratamiento dorado furtivo (el vidrio refleja oro)
  cockpit(g, c, 0, -0.85, 0.21, 0.5, 1);
  g.save();
  g.beginPath();
  g.ellipse(0, -0.85, 0.21, 0.5, 0, 0, TAU);
  g.clip();
  g.globalCompositeOperation = 'overlay';
  g.fillStyle = lin(g, -0.2, -1.3, 0.2, -0.4, [[0, 'rgba(253,230,138,.85)'], [0.5, 'rgba(202,138,4,.35)'], [1, 'rgba(120,53,15,.6)']]);
  g.fillRect(-0.25, -1.4, 0.5, 1.1);
  g.restore();
  // Marco del cristal en titanio con remaches
  g.beginPath();
  g.ellipse(0, -0.85, 0.24, 0.54, 0, 0, TAU);
  g.strokeStyle = metal(g, 'titanium', -0.24, -1.4, 0.24, -0.3);
  g.lineWidth = 0.045;
  g.stroke();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    disc(g, Math.cos(a) * 0.24, -0.85 + Math.sin(a) * 0.54, 0.012, 'rgba(15,23,42,.9)');
  }
  // Toberas planas con anillos de refrigeración
  for (const s of [-1, 1]) {
    path(g, [s * 0.14, 0.76, s * 0.48, 0.9, s * 0.46, 1.04, s * 0.14, 0.94]);
    g.fillStyle = lin(g, 0, 0.76, 0, 1.04, [[0, '#9ca3af'], [0.35, '#6b7280'], [0.6, '#7c6aa8'], [0.8, '#3b5b8a'], [1, '#a16207']]);
    g.fill();
    for (let k = 0; k < 3; k++) seam(g, [s * (0.2 + k * 0.09), 0.8 + k * 0.03, s * (0.2 + k * 0.09), 0.96 + k * 0.02], 'rgba(0,0,0,.6)', 0.02);
  }
  // Franjas de luz en las alas
  for (const s of [-1, 1]) seam(g, [s * 1.1, 0.45, s * 1.75, 0.66], rgba(c.b, 0.55), 0.03);
  path(g, PHANTOM_HULL);
  g.strokeStyle = rgba(c.a, 0.55);
  g.lineWidth = 0.05;
  g.stroke();
  // Cañón de riel de francotirador integrado en la proa: carenado furtivo facetado que
  // nace bajo la cabina, dos raíles gruesos con línea de carga cian, 4 bobinas de
  // aceleración, cañón corto y ancho, freno de boca hexagonal con lumbreras y telémetro.
  // El módulo empieza por delante del marco de la cabina (tope del marco en y≈-1.41):
  // se dibuja con su diseño original comprimido en y para no pisar el cristal.
  g.save();
  g.translate(0, PHANTOM_POD[0]);
  g.scale(1, PHANTOM_POD[1]);
  g.translate(0, 1.26);
  const HS = [-0.2, -1.26, 0.2, -1.26, 0.17, -1.6, 0.12, -1.92, -0.12, -1.92, -0.17, -1.6];
  // sombra del carenado sobre el morro
  path(g, HS.map((v, i) => (i % 2 ? v + 0.03 : v * 1.08)));
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.fill();
  path(g, HS);
  g.fillStyle = lin(g, -0.2, 0, 0.2, 0, [[0, '#020617'], [0.3, '#1e293b'], [0.48, '#64748b'], [0.56, '#334155'], [1, '#020617']]);
  g.fill();
  g.strokeStyle = rgba(c.b, 0.75);
  g.lineWidth = 0.016;
  g.stroke();
  // facetas del carenado (dos tonos, se lee el volumen)
  path(g, [0, -1.26, 0.2, -1.26, 0.17, -1.6, 0, -1.6]);
  g.fillStyle = 'rgba(255,255,255,.06)';
  g.fill();
  seam(g, [-0.17, -1.6, 0.17, -1.6], 'rgba(2,6,23,.7)', 0.014);
  // raíles laterales: acero oscuro con línea de carga cian marcada
  for (const s of [-1, 1]) {
    const x = s * 0.1;
    g.fillStyle = metal(g, 'titanium', x - 0.03, 0, x + 0.03, 0);
    g.fillRect(x - 0.03, -2.0, 0.06, 0.72);
    g.fillStyle = '#020617';
    g.fillRect(x - 0.03, -2.0, 0.06, 0.012);
    g.fillStyle = rgba(c.b, 0.95);
    g.fillRect(x + s * 0.012 - 0.006, -1.98, 0.012, 0.66);
  }
  // ánima entre raíles
  g.fillStyle = '#01030a';
  g.fillRect(-0.07, -2.0, 0.14, 0.7);
  g.fillStyle = rgba(c.b, 0.25);
  g.fillRect(-0.02, -1.98, 0.04, 0.66);
  // bobinas de aceleración: anillos de metal con núcleo cian
  for (let k = 0; k < 4; k++) {
    const y = -1.46 - k * 0.15;
    roundRect(g, -0.16, y - 0.035, 0.32, 0.07, 0.03);
    g.fillStyle = metal(g, 'gun', -0.16, y, 0.16, y);
    g.fill();
    g.strokeStyle = 'rgba(2,6,23,.8)';
    g.lineWidth = 0.01;
    g.stroke();
    g.fillStyle = rgba(c.b, 0.55);
    g.fillRect(-0.12, y - 0.01, 0.24, 0.02);
  }
  // cañón corto y ancho
  roundRect(g, -0.085, -2.06, 0.17, 0.16, 0.025);
  g.fillStyle = metal(g, 'steel', -0.085, -2.0, 0.085, -2.0);
  g.fill();
  // freno de boca hexagonal con lumbreras y boca cian
  path(g, [-0.07, -2.16, 0.07, -2.16, 0.11, -2.12, 0.11, -2.06, -0.11, -2.06, -0.11, -2.12]);
  g.fillStyle = metal(g, 'gun', -0.11, -2.1, 0.11, -2.1);
  g.fill();
  g.strokeStyle = rgba(c.b, 0.7);
  g.lineWidth = 0.01;
  g.stroke();
  g.fillStyle = '#020617';
  for (const s of [-1, 1]) g.fillRect(s * 0.075 - 0.018, -2.125, 0.036, 0.04);
  disc(g, 0, -2.14, 0.03, rgba(c.b, 0.9));
  // telémetro lateral con lente
  roundRect(g, 0.17, -1.52, 0.07, 0.16, 0.02);
  g.fillStyle = metal(g, 'gun', 0.17, -1.44, 0.24, -1.44);
  g.fill();
  disc(g, 0.205, -1.5, 0.018, '#f43f5e');
  g.restore();
  // collar de anclaje: une el módulo al morro justo delante del marco de la cabina
  path(g, [-0.17, -1.42, 0.17, -1.42, 0.13, -1.47, -0.13, -1.47]);
  g.fillStyle = metal(g, 'titanium', -0.17, -1.44, 0.17, -1.44);
  g.fill();
  g.strokeStyle = 'rgba(2,6,23,.7)';
  g.lineWidth = 0.01;
  g.stroke();
}

// Esquema interno que revela el escáner (largueros, costillas, motores, cabina, depósitos)
export function phantomSchematic(g) {
  g.beginPath();
  g.moveTo(0, -1.6);
  g.lineTo(0, 0.7);
  for (const s of [-1, 1]) {
    g.moveTo(s * 0.12, -1.2);
    g.lineTo(s * 1.7, 0.66);
    g.moveTo(s * 0.2, 0.1);
    g.lineTo(s * 1.2, 0.55);
    for (let k = 0; k < 6; k++) {
      const y = -0.9 + k * 0.28;
      g.moveTo(s * 0.05, y);
      g.lineTo(s * Math.min(1.6, 0.4 + (y + 0.9) * 0.9), y + 0.25);
    }
    g.rect(s > 0 ? 0.16 : -0.44, 0.55, 0.28, 0.38); // motor
    g.moveTo(s * 0.3 + 0.08, 0.74);
    g.arc(s * 0.3, 0.74, 0.08, 0, TAU);
    g.moveTo(s * 0.55 + 0.12, 0.1);
    g.ellipse(s * 0.55, 0.1, 0.12, 0.22, s * 0.5, 0, TAU); // depósito
  }
  g.moveTo(0.09, -0.85);
  g.arc(0, -0.85, 0.09, 0, TAU); // piloto
  g.rect(-0.07, -0.78, 0.14, 0.18);
}

// =====================================================================================
//  ARC TEMPEST · interceptor de tormenta: fuselaje-lanza con lomo conductor, dos electrodos
//  montados en pilones blindados que cargan un arco delante de la proa, alas en rayo con
//  rieles superconductores y emisores de punta, banco de condensadores y toberas iónicas
// =====================================================================================
export const VOLT_HULL = mirrorX([0, -1.54, 0.12, -1.36, 0.22, -0.96, 0.3, -0.5, 0.38, -0.12, 0.46, 0.4, 0.5, 0.86, 0.42, 1.16, 0.2, 1.1, 0, 1.06]);
// Ala derecha con el borde de salida quebrado como un relámpago
const VOLT_WING = [0.26, -0.3, 0.92, 0.02, 1.72, 0.58, 1.64, 0.8, 1.2, 0.6, 1.06, 0.9, 0.72, 0.6, 0.6, 0.94, 0.36, 0.74];
// Electrodos: punta de cada horquilla (donde salta el arco)
export const VOLT_TIPS = [[-0.62, -1.8], [0.62, -1.8]];
// Celdas del banco de condensadores sobre el lomo
export const VOLT_CELLS = [-0.22, 0.14, 0.5];
function volt(g, c) {
  const STEEL = (x0, x1) => lin(g, x0, 0, x1, 0, [[0, '#0f172a'], [0.4, '#94a3b8'], [0.55, '#e2e8f0'], [1, '#1e293b']]);
  // ── Alas en rayo ──
  for (const s of [-1, 1]) {
    const w = VOLT_WING.map((v, i) => (i % 2 ? v : v * s));
    path(g, w);
    g.fillStyle = lin(g, 0, -0.3, s * 1.7, 0.8, [[0, '#cbd5e1'], [0.15, '#6b83a8'], [0.32, '#24385c'], [0.42, '#7f9bc4'], [0.55, '#17263f'], [0.8, '#0b1428'], [1, '#020617']]);
    g.fill();
    path(g, w);
    plating(g, s > 0 ? 0.2 : -1.75, -0.35, s > 0 ? 1.75 : -0.2, 0.95, { rows: 5, cols: 6, brush: 0.04 });
    g.save();
    path(g, w);
    g.clip();
    // borde de ataque blindado (acero claro) con remaches
    path(g, [s * 0.26, -0.3, s * 0.92, 0.02, s * 1.72, 0.58, s * 1.66, 0.66, s * 0.9, 0.12, s * 0.26, -0.18]);
    g.fillStyle = STEEL(s * 0.26, s * 1.72);
    g.fill();
    for (let k = 0; k < 6; k++) {
      const f = k / 5;
      disc(g, s * (0.4 + f * 1.18), -0.17 + f * 0.75, 0.014, 'rgba(15,23,42,.85)');
    }
    // aletas disipadoras en el borde de salida
    for (let k = 0; k < 5; k++) {
      const x = s * (0.48 + k * 0.1);
      path(g, [x, 0.58, x + s * 0.05, 0.58, x + s * 0.05, 0.86, x, 0.86]);
      g.fillStyle = k % 2 ? '#1e293b' : '#334155';
      g.fill();
    }
    g.restore();
    // largueros (nervaduras estructurales)
    for (const k of [0.62, 1.02]) seam(g, [s * k, 0.02 + (k - 0.45) * 0.38, s * (k + 0.1), 0.66], 'rgba(2,6,23,.55)', 0.026);
    // riel superconductor: del fuselaje al emisor de punta, con nodos de acople
    seam(g, [s * 0.4, 0.2, s * 0.95, 0.4, s * 1.5, 0.62], '#020617', 0.07);
    seam(g, [s * 0.4, 0.2, s * 0.95, 0.4, s * 1.5, 0.62], rgba(c.a, 0.85), 0.022);
    for (const [x, y] of [[0.68, 0.3], [0.95, 0.4], [1.22, 0.51]]) {
      roundRect(g, s * x - 0.045, y - 0.035, 0.09, 0.07, 0.015);
      g.fillStyle = metal(g, 'steel', s * x - 0.045, y, s * x + 0.045, y);
      g.fill();
      disc(g, s * x, y, 0.016, c.b);
    }
    // franja de rayo (marca de unidad)
    path(g, [s * 0.5, -0.02, s * 0.98, 0.18, s * 0.88, 0.23, s * 1.22, 0.36, s * 0.82, 0.29, s * 0.9, 0.25, s * 0.46, 0.08]);
    g.fillStyle = rgba(c.b, 0.9);
    g.fill();
    // filo del ala
    path(g, w);
    g.strokeStyle = rgba(c.a, 0.85);
    g.lineWidth = 0.032;
    g.stroke();
    // emisor de punta: horquilla de tres púas con esfera de descarga
    const ex = s * 1.68;
    // aguja de descarga hacia atrás y aleta estabilizadora
    seam(g, [ex, 0.74, ex + s * 0.02, 1.0], '#94a3b8', 0.022);
    disc(g, ex + s * 0.02, 1.0, 0.018, c.a);
    path(g, [ex - s * 0.05, 0.72, ex - s * 0.16, 0.9, ex - s * 0.04, 0.82]);
    g.fillStyle = '#334155';
    g.fill();
    roundRect(g, ex - 0.07, 0.6, 0.14, 0.16, 0.04);
    g.fillStyle = STEEL(ex - 0.07, ex + 0.07);
    g.fill();
    disc(g, ex, 0.69, 0.065, rad(g, ex - 0.02, 0.67, 0.08, [[0, '#ffffff'], [0.5, c.a], [1, '#0c1630']]));
  }
  // ── Pilones blindados que sostienen los electrodos (nacen de los hombros del fuselaje) ──
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    const pyl = [s * 0.26, -0.82, x - s * 0.08, -0.74, x + s * 0.13, -0.6, x + s * 0.12, -0.36, s * 0.38, -0.1, s * 0.32, -0.42];
    path(g, pyl);
    g.fillStyle = lin(g, s * 0.26, -0.8, x + s * 0.13, -0.1, [[0, '#cbd5e1'], [0.35, '#475569'], [0.7, '#1e293b'], [1, '#020617']]);
    g.fill();
    path(g, pyl);
    g.strokeStyle = rgba(c.a, 0.6);
    g.lineWidth = 0.018;
    g.stroke();
    grille(g, x - 0.06, -0.52, 0.12, 0.12, 3, 'rgba(2,6,23,.75)');
    disc(g, s * 0.42, -0.48, 0.02, 'rgba(15,23,42,.9)');
    // conducto de potencia: del banco de condensadores al electrodo
    seam(g, [s * 0.1, -0.22, s * 0.34, -0.5, x, -0.66], '#020617', 0.05);
    seam(g, [s * 0.1, -0.22, s * 0.34, -0.5, x, -0.66], rgba(c.a, 0.9), 0.016);
  }
  // ── Electrodos: aislador cerámico apilado, bobinas de cobre y cabezal de descarga ──
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    path(g, [x - 0.085, -0.62, x - 0.07, -1.58, x, -1.74, x + 0.07, -1.58, x + 0.085, -0.62]);
    g.fillStyle = STEEL(x - 0.085, x + 0.085);
    g.fill();
    g.strokeStyle = rgba(c.a, 0.75);
    g.lineWidth = 0.02;
    g.stroke();
    // discos aislantes (porcelana) en la base
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(x, -0.7 - k * 0.07, 0.13 - k * 0.012, 0.03, 0, 0, TAU);
      g.fillStyle = lin(g, x - 0.13, 0, x + 0.13, 0, [[0, '#64748b'], [0.5, '#f1f5f9'], [1, '#475569']]);
      g.fill();
      g.strokeStyle = 'rgba(15,23,42,.6)';
      g.lineWidth = 0.01;
      g.stroke();
    }
    // bobinas de cobre (espiras finas con separadores)
    for (let k = 0; k < 4; k++) {
      const y = -0.98 - k * 0.15;
      g.fillStyle = lin(g, x - 0.115, 0, x + 0.115, 0, [[0, '#7c2d12'], [0.5, '#fdba74'], [1, '#7c2d12']]);
      g.fillRect(x - 0.115, y - 0.05, 0.23, 0.1);
      g.strokeStyle = 'rgba(67,20,7,.7)';
      g.lineWidth = 0.008;
      g.beginPath();
      for (let j = 1; j < 4; j++) {
        g.moveTo(x - 0.115, y - 0.05 + j * 0.025);
        g.lineTo(x + 0.115, y - 0.05 + j * 0.025);
      }
      g.stroke();
    }
    // collar del cabezal y esfera de descarga
    g.beginPath();
    g.ellipse(x, -1.66, 0.12, 0.035, 0, 0, TAU);
    g.fillStyle = '#334155';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.9);
    g.lineWidth = 0.014;
    g.stroke();
    disc(g, x, -1.8, 0.09, rad(g, x - 0.03, -1.83, 0.11, [[0, '#ffffff'], [0.45, '#bfdbfe'], [1, c.a]]));
    g.strokeStyle = 'rgba(255,255,255,.6)';
    g.lineWidth = 0.01;
    g.beginPath();
    g.arc(x, -1.8, 0.12, -2.6, -0.5);
    g.stroke();
  }
  // ── Fuselaje-lanza ──
  path(g, VOLT_HULL);
  g.fillStyle = hull(g, c, -0.5, -0.2, 0.5, 0.2);
  g.fill();
  path(g, VOLT_HULL);
  g.fillStyle = lin(g, 0, -1.5, 0, 1.1, [[0, 'rgba(255,255,255,.12)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']]);
  g.fill();
  path(g, VOLT_HULL);
  bevel(g, 0.05);
  path(g, VOLT_HULL);
  plating(g, -0.5, -1.54, 0.5, 1.16, { rows: 10, cols: 2, brush: 0.05 });
  g.save();
  path(g, VOLT_HULL);
  g.clip();
  // losetas cerámicas del morro (escudo térmico)
  for (let k = 0; k < 5; k++) {
    const y = -1.46 + k * 0.09;
    for (let i = -2; i <= 2; i++) rr2(g, i * 0.07 - 0.03, y, 0.06, 0.075, 0.01, k % 2 ? '#111827' : '#1f2937');
  }
  // carenados laterales de acero (hombros donde se apoyan los pilones)
  for (const sg of [-1, 1]) {
    path(g, [sg * 0.2, -0.86, sg * 0.32, -0.5, sg * 0.42, 0.1, sg * 0.5, 0.8, sg * 0.36, 0.8, sg * 0.28, 0.1, sg * 0.16, -0.5]);
    g.fillStyle = lin(g, sg * 0.16, 0, sg * 0.5, 0, [[0, '#1e293b'], [0.5, '#94a3b8'], [1, '#0f172a']]);
    g.fill();
    for (let k = 0; k < 5; k++) disc(g, sg * (0.26 + k * 0.035), -0.5 + k * 0.28, 0.013, 'rgba(15,23,42,.9)');
  }
  g.restore();
  // sensor de proa: varilla y anillos de radar
  seam(g, [0, -1.54, 0, -1.7], '#94a3b8', 0.022);
  disc(g, 0, -1.7, 0.025, c.b);
  seam(g, [0, -1.48, 0, -1.2], 'rgba(191,219,254,.5)', 0.018);
  // lomo conductor: espina central con líneas de energía que unen cabina, celdas y toberas
  path(g, [-0.1, -0.7, 0.1, -0.7, 0.13, 0.78, -0.13, 0.78]);
  g.fillStyle = lin(g, -0.13, 0, 0.13, 0, [[0, '#020617'], [0.5, '#1e293b'], [1, '#020617']]);
  g.fill();
  for (const dx of [-0.06, 0.06]) seam(g, [dx, -0.68, dx, 0.76], rgba(c.a, 0.55), 0.01);
  // tomas de aire laterales con rejilla
  for (const sg of [-1, 1]) {
    path(g, [sg * 0.28, 0.02, sg * 0.4, 0.16, sg * 0.42, 0.44, sg * 0.3, 0.34]);
    g.fillStyle = '#020617';
    g.fill();
    g.strokeStyle = 'rgba(2,6,23,.9)';
    g.strokeStyle = rgba(c.a, 0.45);
    g.lineWidth = 0.012;
    g.stroke();
    for (let k = 0; k < 3; k++) seam(g, [sg * 0.3, 0.12 + k * 0.09, sg * 0.4, 0.18 + k * 0.09], 'rgba(148,163,184,.4)', 0.01);
    leds(g, [sg * 0.7, 0.13, sg * 1.0, 0.31, sg * 1.3, 0.48], c.a, 0.022);
  }
  // filo del fuselaje
  path(g, VOLT_HULL);
  g.strokeStyle = c.a;
  g.lineWidth = 0.045;
  g.stroke();
  // ── Banco de condensadores (las celdas se cargan en vivo) ──
  for (const [i, y] of VOLT_CELLS.entries()) {
    roundRect(g, -0.18, y - 0.155, 0.36, 0.31, 0.06);
    g.fillStyle = metal(g, 'steel', -0.18, y, 0.18, y);
    g.fill();
    roundRect(g, -0.14, y - 0.12, 0.28, 0.24, 0.05);
    g.fillStyle = '#020617';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.85);
    g.lineWidth = 0.02;
    g.stroke();
    for (const sx of [-1, 1]) {
      disc(g, sx * 0.15, y - 0.13, 0.012, 'rgba(15,23,42,.9)');
      // bornes laterales de conexión
      g.fillStyle = '#fdba74';
      g.fillRect(sx * 0.18 - (sx > 0 ? 0 : 0.035), y - 0.025, 0.035, 0.05);
    }
    // marcas de nivel
    g.fillStyle = 'rgba(191,219,254,.45)';
    for (let k = 1; k < 4; k++) g.fillRect(0.1, y - 0.12 + k * 0.06, 0.03, 0.008);
    if (i < VOLT_CELLS.length - 1) seam(g, [0, y + 0.155, 0, VOLT_CELLS[i + 1] - 0.155], rgba(c.b, 0.8), 0.02);
  }
  // ── Toberas iónicas gemelas con anillos de confinamiento ──
  for (const s of [-1, 1]) {
    path(g, [s * 0.18, 0.86, s * 0.44, 0.86, s * 0.47, 1.16, s * 0.15, 1.16]);
    g.fillStyle = lin(g, s * 0.15, 0, s * 0.47, 0, [[0, '#1e293b'], [0.35, '#cbd5e1'], [0.55, '#8b7bb5'], [0.8, '#3b5b8a'], [1, '#0f172a']]);
    g.fill();
    for (let k = 0; k < 3; k++) seam(g, [s * 0.17, 0.92 + k * 0.08, s * 0.46, 0.92 + k * 0.08], 'rgba(2,6,23,.6)', 0.015);
    g.fillStyle = rgba(c.a, 0.8);
    g.fillRect(s > 0 ? 0.17 : -0.46, 0.885, 0.29, 0.014);
    g.beginPath();
    g.ellipse(s * 0.31, 1.16, 0.15, 0.035, 0, 0, TAU);
    g.fillStyle = '#dbeafe';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.9);
    g.lineWidth = 0.012;
    g.stroke();
  }
  // respiradero central de plasma entre las toberas
  path(g, [-0.08, 0.9, 0.08, 0.9, 0.06, 1.08, -0.06, 1.08]);
  g.fillStyle = '#020617';
  g.fill();
  for (let k = 0; k < 3; k++) {
    g.fillStyle = rgba(c.b, 0.75 - k * 0.2);
    g.fillRect(-0.055, 0.93 + k * 0.05, 0.11, 0.018);
  }
  cockpit(g, c, 0, -1.0, 0.13, 0.26, 1);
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
    g.fillStyle = metal(g, 'steel', -0.07, 0, 0.07, 0);
    g.fill();
    g.fillStyle = metal(g, 'titanium', -0.12, 0, 0.12, 0);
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
    const col = i % 2 ? c.b : c.a;
    // marco de latón pulido
    path(g, pet);
    g.fillStyle = metal(g, 'brass', -0.36, -1.5, 0.36, -1.5);
    g.fill();
    // espejo interior: celdas hexagonales de vidrio solar con reflejo cálido
    const inner = [0, -0.88, 0.29, -1.18, 0.19, -2.0, 0, -2.15, -0.19, -2.0, -0.29, -1.18];
    path(g, inner);
    g.fillStyle = lin(g, -0.3, -0.9, 0.3, -2.1, [[0, '#2a1505'], [0.4, rgba(col, 0.55)], [0.6, '#120803'], [1, rgba(col, 0.75)]]);
    g.fill();
    g.save();
    path(g, inner);
    g.clip();
    g.strokeStyle = 'rgba(254,243,199,.32)';
    g.lineWidth = 0.012;
    const hr = 0.075;
    for (let row = 0; row < 18; row++) {
      for (let q = -3; q <= 3; q++) {
        const hx = q * hr * 1.73 + (row % 2) * hr * 0.865;
        const hy = -0.85 - row * hr * 1.5 * 0.5 * 1.2;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + Math.PI / 6;
          g.lineTo(hx + Math.cos(a) * hr * 0.92, hy + Math.sin(a) * hr * 0.92);
        }
        g.closePath();
        g.stroke();
      }
    }
    g.fillStyle = lin(g, -0.3, -1.1, 0.25, -1.9, [[0, 'rgba(255,255,255,.4)'], [0.35, 'rgba(255,255,255,0)'], [0.7, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(-0.4, -2.3, 0.8, 1.5);
    g.restore();
    path(g, pet);
    g.strokeStyle = rgba(col, 0.9);
    g.lineWidth = 0.03;
    g.stroke();
    seam(g, [0, -0.88, 0, -2.15], 'rgba(120,53,15,.8)', 0.03);
    disc(g, 0, -2.2, 0.04, '#fef3c7');
    g.restore();
  }
  // Anillo mecánico de montaje con pernos
  g.beginPath();
  g.arc(0, 0, 0.8, 0, TAU);
  g.strokeStyle = turned(g, 0, 0, 'brass');
  g.lineWidth = 0.2;
  g.stroke();
  // ranuras del anillo de montaje
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * TAU;
    seam(g, [Math.cos(a) * 0.72, Math.sin(a) * 0.72, Math.cos(a) * 0.76, Math.sin(a) * 0.76], 'rgba(43,26,7,.7)', 0.014);
  }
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
//  GOLDEN TITAN · acorazado de línea: proa blindada en cuña, superestructura con puente,
//  torretas dobles, barbetas laterales con lanzamisiles y bloque de motores de fusión
// =====================================================================================
const TITAN_HULL = mirrorX([0, -1.82, 0.26, -1.66, 0.48, -1.18, 0.62, -0.62, 0.72, 0.15, 0.72, 0.9, 0.3, 1.1, 0, 1.06]);
// Torretas del Titan: [x, y, escala, arco mín, arco máx] en unidades del modelo.
// Dos en los espolones de las alas (delante de las celdas de misiles) y dos dorsales.
export const TITAN_GUNS = [
  [0, 0.45, 0.78, -2.3, 2.3], // dorsal trasera (se dibuja primero: queda debajo)
  [0, -0.1, 0.86, -2.6, 2.6], // dorsal delantera
  [-1.34, -0.66, 0.82, -1.95, 0.6], // espolón izquierdo
  [1.34, -0.66, 0.82, -0.6, 1.95], // espolón derecho
];
// Barbeta: anillo blindado de giro con pernos, anillo de rodadura y conductos de energía
function titanBarbette(g, c, x, y, k = 1) {
  const r = 0.19 * k;
  disc(g, x, y, r, rad(g, x - r * 0.3, y - r * 0.4, r * 1.4, [[0, '#e7e5e4'], [0.4, '#78716c'], [1, '#1c1917']]));
  g.strokeStyle = rgba(c.a, 0.85);
  g.lineWidth = 0.022;
  g.stroke();
  disc(g, x, y, r * 0.78, '#0c0a09');
  g.strokeStyle = 'rgba(214,211,209,.35)';
  g.lineWidth = 0.01;
  g.beginPath();
  g.arc(x, y, r * 0.7, 0, TAU);
  g.stroke();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    disc(g, x + Math.cos(a) * r * 0.89, y + Math.sin(a) * r * 0.89, 0.012, 'rgba(41,37,36,.9)');
  }
  // conductos de energía hacia el casco
  const sg = Math.sign(x);
  if (!sg) return;
  seam(g, [x - sg * r * 0.8, y + r * 0.4, x - sg * 0.5, y + 0.1], '#44403c', 0.05);
  seam(g, [x - sg * r * 0.8, y + r * 0.4, x - sg * 0.5, y + 0.1], rgba(c.flame, 0.55), 0.015);
}
// Nodos de control de la colmena del Warden: plataforma hexagonal con bobinas de enlace
export const WARDEN_NODES = [[-0.36, 0.5], [0.36, 0.5]];
function wardenNode(g, c, x, y) {
  const r = 0.13;
  g.beginPath();
  for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos((i / 6) * TAU + Math.PI / 6) * r, y + Math.sin((i / 6) * TAU + Math.PI / 6) * r);
  g.closePath();
  g.fillStyle = rad(g, x - r * 0.3, y - r * 0.4, r * 1.4, [[0, '#d1d5db'], [0.5, '#4b5563'], [1, '#111827']]);
  g.fill();
  g.strokeStyle = rgba(c.a, 0.8);
  g.lineWidth = 0.018;
  g.stroke();
  // tres bobinas de enlace alrededor del emisor
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU - Math.PI / 2;
    disc(g, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, 0.022, '#78350f');
    disc(g, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, 0.012, '#f59e0b');
  }
  disc(g, x, y, r * 0.42, '#05080a');
}
function titan(g, c) {
  // ── Barbetas laterales (alas blindadas) con lanzamisiles ──
  for (const s of [-1, 1]) {
    // ala con espolón delantero: plataforma blindada para el cañón, separada de las celdas
    const sp = [s * 0.6, -0.62, s * 1.06, -0.6, s * 1.12, -0.9, s * 1.56, -0.9, s * 1.66, -0.62, s * 1.58, -0.3, s * 1.5, -0.04, s * 1.48, 0.5, s * 1.08, 0.72, s * 0.6, 0.62];
    path(g, sp);
    g.fillStyle = lin(g, s * 0.6, -0.6, s * 1.5, 0.7, [[0, '#d6d3d1'], [0.2, '#78716c'], [0.42, '#44403c'], [0.5, '#a8a29e'], [0.62, '#292524'], [1, '#0c0a09']]);
    g.fill();
    path(g, sp);
    plating(g, s > 0 ? 0.6 : -1.66, -0.9, s > 0 ? 1.66 : -0.6, 0.72, { rows: 6, cols: 4, brush: 0.05 });
    // espolón: placa de oro con borde de acero y ranuras de refrigeración laterales
    path(g, [s * 1.12, -0.9, s * 1.56, -0.9, s * 1.66, -0.62, s * 1.58, -0.36, s * 1.1, -0.36, s * 1.06, -0.6]);
    g.fillStyle = metal(g, 'gold', s * 1.06, -0.9, s * 1.66, -0.36);
    g.fill();
    g.strokeStyle = 'rgba(28,25,23,.75)';
    g.lineWidth = 0.016;
    g.stroke();
    for (let k = 0; k < 3; k++) {
      g.fillStyle = 'rgba(28,25,23,.85)';
      g.fillRect(s > 0 ? 1.57 : -1.62, -0.72 + k * 0.08, 0.05, 0.035);
    }
    // placa de oro del borde de ataque, entre el casco y el espolón
    path(g, [s * 0.6, -0.62, s * 1.06, -0.6, s * 1.1, -0.48, s * 0.6, -0.5]);
    g.fillStyle = metal(g, 'gold', s * 0.6, -0.62, s * 1.1, -0.48);
    g.fill();
    // costura entre espolón y lanzamisiles
    seam(g, [s * 1.1, -0.3, s * 1.56, -0.3], 'rgba(0,0,0,.45)', 0.02);
    // Celdas de misiles (rejilla de compuertas)
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < 3; k++) {
        const x = s * (0.92 + k * 0.15);
        const y = -0.18 + r * 0.16;
        g.fillStyle = '#0c0a09';
        g.fillRect(x - 0.055, y, 0.11, 0.11);
        g.strokeStyle = rgba(c.a, 0.45);
        g.lineWidth = 0.012;
        g.strokeRect(x - 0.055, y, 0.11, 0.11);
      }
    }
    // Rejilla de ventilación DEBAJO de los lanzamisiles (antes tapaba la última celda):
    // marco de acero hundido con ranuras que brillan desde dentro
    const vx = s * 1.07;
    roundRect(g, vx - 0.17, 0.315, 0.34, 0.235, 0.03);
    g.fillStyle = '#0c0a09';
    g.fill();
    g.strokeStyle = 'rgba(168,162,158,.55)';
    g.lineWidth = 0.014;
    g.stroke();
    for (let k = 0; k < 4; k++) {
      g.fillStyle = 'rgba(249,115,22,.8)';
      g.fillRect(vx - 0.13, 0.345 + k * 0.05, 0.26, 0.02);
    }
    // Ribete dorado del ala
    path(g, sp);
    g.strokeStyle = rgba(c.a, 0.9);
    g.lineWidth = 0.035;
    g.stroke();
  }
  // ── Casco principal ──
  // blindaje de oro pulido (sombreado de cilindro: brillo central y bordes en sombra)
  path(g, TITAN_HULL);
  g.fillStyle = metal(g, 'gold', -0.72, 0, 0.72, 0);
  g.fill();
  path(g, TITAN_HULL);
  g.fillStyle = lin(g, 0, -1.8, 0, 1.1, [[0, 'rgba(255,255,255,.18)'], [0.4, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']]);
  g.fill();
  path(g, TITAN_HULL);
  plating(g, -0.75, -1.82, 0.75, 1.1, { rows: 10, cols: 4, brush: 0.06, line: 'rgba(66,32,6,.55)' });
  g.save();
  path(g, TITAN_HULL);
  g.clip();
  // Placas de blindaje de la proa en cuña (galones dorados)
  for (let k = 0; k < 4; k++) {
    const y = -1.55 + k * 0.22;
    path(g, [0, y, 0.44, y + 0.3, 0.44, y + 0.38, 0, y + 0.1, -0.44, y + 0.38, -0.44, y + 0.3]);
    g.fillStyle = k % 2 ? 'rgba(68,64,60,.55)' : 'rgba(255,255,255,.16)';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 0.014;
    g.stroke();
  }
  // Placas de quilla a ambos lados del eje de la proa
  for (let k = 0; k < 3; k++) rr2(g, -0.05, -1.42 + k * 0.12, 0.1, 0.08, 0.015, 'rgba(41,37,36,.85)');
  // Paneles del casco y remaches
  g.strokeStyle = 'rgba(250,204,21,.25)';
  g.lineWidth = 0.018;
  g.beginPath();
  for (const y of [-0.55, -0.2, 0.25, 0.6, 0.95]) {
    g.moveTo(-0.7, y);
    g.lineTo(0.7, y);
  }
  g.stroke();
  for (let k = 0; k < 8; k++) {
    disc(g, -0.5 + (k % 4) * 0.33, -0.48 + Math.floor(k / 4) * 1.15, 0.018, 'rgba(254,243,199,.6)');
  }
  g.restore();
  path(g, TITAN_HULL);
  bevel(g, 0.07);
  // Ariete con sensor de proa y luces de navegación
  disc(g, 0, -1.58, 0.07, rad(g, -0.02, -1.6, 0.08, [[0, '#ecfeff'], [0.5, rgba(c.b, 0.9)], [1, '#0c0a09']]));
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.018;
  g.stroke();
  for (const s of [-1, 1]) {
    seam(g, [s * 0.12, -1.42, s * 0.36, -1.06], rgba(c.a, 0.7), 0.02);
    leds(g, [s * 0.2, -1.3, s * 0.28, -1.18], '#fde68a', 0.02);
  }
  // ── Superestructura (cubiertas escalonadas) ──
  const deck = [-0.32, -1.02, 0.32, -1.02, 0.4, -0.5, 0.36, 0.9, -0.36, 0.9, -0.4, -0.5];
  path(g, deck);
  g.fillStyle = lin(g, -0.4, -1, 0.4, 0.9, [[0, '#a8a29e'], [0.4, '#3f3a33'], [1, '#141009']]);
  g.fill();
  path(g, deck);
  g.strokeStyle = rgba(c.a, 0.8);
  g.lineWidth = 0.03;
  g.stroke();
  seam(g, [-0.36, -0.3, 0.36, -0.3], 'rgba(0,0,0,.5)', 0.025);
  seam(g, [-0.34, 0.75, 0.34, 0.75], 'rgba(0,0,0,.5)', 0.025);
  // Ventanillas de las cubiertas
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) disc(g, s * 0.3, -0.18 + k * 0.17, 0.02, '#fef3c7');
  // ── Puente de mando (torre de 3 niveles con ventanal envolvente) ──
  // Alerones del puente con luces de posición
  for (const s of [-1, 1]) {
    path(g, [s * 0.3, -0.94, s * 0.6, -0.88, s * 0.62, -0.74, s * 0.3, -0.7]);
    g.fillStyle = lin(g, s * 0.3, -0.9, s * 0.62, -0.72, [[0, '#a8a29e'], [1, '#1c1917']]);
    g.fill();
    g.strokeStyle = rgba(c.a, 0.75);
    g.lineWidth = 0.018;
    g.stroke();
    grille(g, s * 0.46 - 0.06, -0.86, 0.12, 0.08, 3, 'rgba(0,0,0,.55)');
    disc(g, s * 0.59, -0.81, 0.03, s < 0 ? '#f43f5e' : '#34d399');
  }
  // Base de la torre (nivel 1)
  const tower = [-0.2, -1.08, 0.2, -1.08, 0.34, -0.96, 0.34, -0.56, 0.24, -0.48, -0.24, -0.48, -0.34, -0.56, -0.34, -0.96];
  path(g, tower);
  g.fillStyle = lin(g, -0.34, -1.08, 0.34, -0.48, [[0, '#e7e5e4'], [0.3, '#78716c'], [0.7, '#292524'], [1, '#0c0a09']]);
  g.fill();
  path(g, tower);
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.026;
  g.stroke();
  // Ventanal envolvente (nivel 2) con tripulación y consolas
  const glass = [0, -1.04, 0.17, -1.01, 0.29, -0.93, 0.29, -0.82, 0.2, -0.78, -0.2, -0.78, -0.29, -0.82, -0.29, -0.93, -0.17, -1.01];
  path(g, glass);
  g.fillStyle = lin(g, 0, -1.04, 0, -0.78, [[0, '#cffafe'], [0.35, rgba(c.a, 0.35)], [1, '#0a0806']]);
  g.fill();
  g.save();
  path(g, glass);
  g.clip();
  // Consolas: fila de pantallas encendidas
  for (let k = 0; k < 7; k++) {
    const x = -0.24 + k * 0.08;
    g.fillStyle = k % 3 === 1 ? 'rgba(56,189,248,.85)' : 'rgba(253,224,71,.75)';
    g.fillRect(x - 0.025, -0.85, 0.05, 0.022);
  }
  g.fillStyle = 'rgba(0,0,0,.55)';
  g.fillRect(-0.29, -0.828, 0.58, 0.05);
  // Oficiales (cabeza + hombreras) y capitán al centro
  for (const [x, cap] of [[-0.18, 0], [-0.09, 0], [0, 1], [0.09, 0], [0.18, 0]]) {
    const y = cap ? -0.925 : -0.9;
    g.fillStyle = '#1c1917';
    g.beginPath();
    g.ellipse(x, y + 0.035, 0.042, 0.022, 0, 0, TAU);
    g.fill();
    disc(g, x, y, cap ? 0.03 : 0.024, '#e7e5e4');
    g.fillStyle = cap ? rgba(c.a, 1) : rgba(c.b, 0.9);
    g.fillRect(x - 0.022, y - 0.012, 0.044, 0.011);
  }
  // HUD proyectado en el cristal
  g.strokeStyle = 'rgba(103,232,249,.55)';
  g.lineWidth = 0.008;
  g.beginPath();
  g.arc(0, -0.97, 0.05, 0, TAU);
  g.moveTo(-0.08, -0.97);
  g.lineTo(-0.06, -0.97);
  g.moveTo(0.06, -0.97);
  g.lineTo(0.08, -0.97);
  g.stroke();
  // Reflejos
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 0.018;
  g.beginPath();
  g.moveTo(-0.22, -0.95);
  g.lineTo(-0.08, -1.01);
  g.moveTo(0.12, -1.0);
  g.lineTo(0.17, -0.985);
  g.stroke();
  g.restore();
  path(g, glass);
  g.strokeStyle = '#e7e5e4';
  g.lineWidth = 0.022;
  g.stroke();
  // Parteluces del ventanal
  for (const [x0, y0] of [[-0.17, -1.01], [-0.07, -1.035], [0.07, -1.035], [0.17, -1.01]]) {
    seam(g, [x0, y0, x0 * 1.1, -0.78], '#d6d3d1', 0.014);
  }
  // Techo del puente (nivel 3): cúpula de sensores, telémetro y radar
  rr2(g, -0.22, -0.76, 0.44, 0.22, 0.04, lin(g, 0, -0.76, 0, -0.54, [[0, '#a8a29e'], [1, '#292524']]));
  g.strokeStyle = rgba(c.a, 0.6);
  g.lineWidth = 0.014;
  roundRect(g, -0.22, -0.76, 0.44, 0.22, 0.04);
  g.stroke();
  g.fillStyle = lin(g, -0.3, 0, 0.3, 0, [[0, '#292524'], [0.5, '#d6d3d1'], [1, '#292524']]);
  g.fillRect(-0.3, -0.735, 0.6, 0.035);
  for (const s of [-1, 1]) disc(g, s * 0.3, -0.718, 0.03, '#1c1917'), disc(g, s * 0.3, -0.718, 0.014, rgba(c.b, 0.95));
  disc(g, 0, -0.63, 0.075, rad(g, -0.03, -0.66, 0.1, [[0, '#fafaf9'], [0.5, '#a8a29e'], [1, '#1c1917']]));
  g.strokeStyle = rgba(c.a, 0.85);
  g.lineWidth = 0.012;
  g.stroke();
  disc(g, 0.022, -0.65, 0.015, 'rgba(255,255,255,.9)');
  // Mástil de comunicaciones con antenas
  for (const s of [-1, 1]) {
    seam(g, [s * 0.14, -0.6, s * 0.2, -0.5], '#a8a29e', 0.014);
    seam(g, [s * 0.4, -0.94, s * 0.46, -1.12], '#a8a29e', 0.016);
    disc(g, s * 0.46, -1.12, 0.024, '#f43f5e');
  }
  // Emblema dorado de la flota (alas + estrella), dibujado: se lee a cualquier tamaño
  for (const s of [-1, 1]) {
    path(g, [s * 0.03, -0.52, s * 0.2, -0.56, s * 0.17, -0.5, s * 0.03, -0.47]);
    g.fillStyle = 'rgba(250,204,21,.9)';
    g.fill();
  }
  path(g, [0, -0.57, 0.035, -0.5, 0, -0.44, -0.035, -0.5]);
  g.fillStyle = '#fef3c7';
  g.fill();
  // ── Barbetas de las 4 torretas (la parte giratoria se dibuja en vivo en ship.js) ──
  for (const [x, y, k] of TITAN_GUNS) titanBarbette(g, c, x, y, k);
  // ── Reactor (ventana de contención) ──
  disc(g, 0, 0.72, 0.13, '#0c0a09');
  g.strokeStyle = rgba(c.b, 0.9);
  g.lineWidth = 0.03;
  g.stroke();
  path(g, TITAN_HULL);
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.042;
  g.stroke();
  // ── Bloque de motores de fusión (vista cenital: góndola + tobera hacia atrás) ──
  for (const s of [-1, 1]) {
    const x = s * 0.55;
    // Aletas disipadoras en el lado exterior
    for (let k = 0; k < 4; k++) {
      const y = 0.76 + k * 0.08;
      path(g, [x + s * 0.24, y, x + s * 0.34, y + 0.025, x + s * 0.24, y + 0.05]);
      g.fillStyle = '#44403c';
      g.fill();
    }
    // Góndola blindada
    rr2(g, x - 0.25, 0.68, 0.5, 0.46, 0.09, lin(g, x - 0.25, 0, x + 0.25, 0, [[0, '#1c1917'], [0.3, '#a8a29e'], [0.5, '#e7e5e4'], [0.75, '#57534e'], [1, '#0c0a09']]));
    roundRect(g, x - 0.25, 0.68, 0.5, 0.46, 0.09);
    g.strokeStyle = rgba(c.a, 0.9);
    g.lineWidth = 0.026;
    g.stroke();
    // Toma de admisión frontal y rejilla
    rr2(g, x - 0.15, 0.71, 0.3, 0.07, 0.03, '#0c0a09');
    grille(g, x - 0.13, 0.72, 0.26, 0.05, 5, 'rgba(250,204,21,.35)');
    // Costillas de refuerzo
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 0.014;
    g.beginPath();
    for (const y of [0.86, 0.94, 1.02]) {
      g.moveTo(x - 0.23, y);
      g.lineTo(x + 0.23, y);
    }
    g.stroke();
    disc(g, x, 0.9, 0.035, '#1c1917');
    disc(g, x, 0.9, 0.018, rgba(c.b, 0.9));
    // Anillo de cardán incandescente
    g.fillStyle = 'rgba(251,146,60,.85)';
    g.fillRect(x - 0.2, 1.1, 0.4, 0.03);
    // Tobera acampanada que se abre hacia atrás
    const bell = [x - 0.17, 1.13, x + 0.17, 1.13, x + 0.26, 1.29, x - 0.26, 1.29];
    path(g, bell);
    g.fillStyle = lin(g, x - 0.26, 0, x + 0.26, 0, [[0, '#0c0a09'], [0.35, '#78716c'], [0.55, '#d6d3d1'], [1, '#0c0a09']]);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = 0.01;
    g.beginPath();
    for (let k = 1; k < 4; k++) {
      const f = k / 4;
      const w = 0.17 + 0.09 * f;
      g.moveTo(x - w, 1.13 + 0.16 * f);
      g.lineTo(x + w, 1.13 + 0.16 * f);
    }
    g.stroke();
    // Actuadores de vectorización
    for (const d of [-1, 1]) seam(g, [x + d * 0.12, 1.08, x + d * 0.22, 1.24], '#a8a29e', 0.016);
    // Boca de la tobera (borde trasero) con brillo interior
    g.beginPath();
    g.ellipse(x, 1.29, 0.26, 0.035, 0, 0, TAU);
    g.fillStyle = '#ffedd5';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.9);
    g.lineWidth = 0.016;
    g.stroke();
  }
  // Tobera central auxiliar
  rr2(g, -0.12, 1.02, 0.24, 0.1, 0.03, lin(g, -0.12, 0, 0.12, 0, [[0, '#292524'], [0.5, '#a8a29e'], [1, '#1c1917']]));
  path(g, [-0.08, 1.12, 0.08, 1.12, 0.12, 1.2, -0.12, 1.2]);
  g.fillStyle = lin(g, -0.12, 0, 0.12, 0, [[0, '#0c0a09'], [0.5, '#a8a29e'], [1, '#0c0a09']]);
  g.fill();
  g.beginPath();
  g.ellipse(0, 1.2, 0.12, 0.02, 0, 0, TAU);
  g.fillStyle = 'rgba(253,186,116,.9)';
  g.fill();
}
function rr2(g, x, y, w, h, r, fill) {
  roundRect(g, x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
}

// =====================================================================================
//  AURORA PRISM · entidad de cristal vivo: prisma central facetado y dos esquirlas gemelas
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
  // Tallado: aristas de las facetas desde la punta y la base (como una gema real)
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.lineWidth = 0.014;
  g.beginPath();
  for (const [px, py] of [[x + w, y - h * 0.15], [x - w, y - h * 0.15], [x + w * 0.6, y + h * 0.75], [x - w * 0.6, y + h * 0.75]]) {
    g.moveTo(x, y - h * 0.35);
    g.lineTo(px, py);
  }
  g.moveTo(x - w * 0.45, y - h * 0.62);
  g.lineTo(x, y - h * 0.35);
  g.lineTo(x + w * 0.45, y - h * 0.62);
  g.stroke();
  path(g, pts);
  g.strokeStyle = 'rgba(240,253,250,.9)';
  g.lineWidth = 0.04;
  g.stroke();
  seam(g, [x, y - h, x, y + h], 'rgba(255,255,255,.35)', 0.02);
  // Cintura de luz (no hay metal: es una entidad): una arista brillante que ciñe el cristal
  // y tres focos de luz donde se concentra su energía
  const bw = w * 0.96;
  const by = y - h * 0.15;
  g.lineCap = 'round';
  g.strokeStyle = rgba(c.a, 0.35);
  g.lineWidth = 0.06;
  g.beginPath();
  g.moveTo(x - bw, by);
  g.lineTo(x + bw, by);
  g.stroke();
  g.strokeStyle = 'rgba(240,253,250,.9)';
  g.lineWidth = 0.016;
  g.stroke();
  g.lineCap = 'butt';
  for (let k = -1; k <= 1; k++) {
    disc(g, x + k * bw * 0.55, by, 0.034, rgba(k ? c.b : c.a, 0.55));
    disc(g, x + k * bw * 0.55, by, 0.014, '#ffffff');
  }
}
// AURORA PRISM: una ENTIDAD de cristal vivo, sin nada fabricado. El prisma central crece de
// un racimo de cristales (su raíz, que acaba en una espina hacia abajo); las dos esquirlas
// laterales flotan sueltas, unidas al prisma solo por hilos de luz. Lo vivo (la luz que
// corre por los hilos y sube por el prisma, el latido del corazón y la respiración de las
// esquirlas) va en ship.js · LIVE.aurora; aquí todo es estático y se hornea una vez.
export const AURORA_LINK = [
  [0.4, -0.24, 0.66, -0.5, 0.98, -0.22], // hilo superior: cintura del prisma → esquirla (×s en x)
  [0.36, 0.5, 0.66, 0.66, 0.96, 0.5], // hilo inferior: base del prisma → pie de la esquirla
];
// Cristal pequeño del racimo (hexagonal alargado, con su faceta de luz y arista blanca)
function auroraGem(g, c, x, y, w, h, rot, col) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  const pts = [0, -h, w, -h * 0.35, w * 0.7, h * 0.6, 0, h, -w * 0.7, h * 0.6, -w, -h * 0.35];
  path(g, pts);
  g.fillStyle = lin(g, -w, -h, w, h, [[0, '#f0fdfa'], [0.35, rgba(col, 0.9)], [1, '#1e1b4b']]);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.22)';
  path(g, [0, -h, w, -h * 0.35, 0, h * 0.05]);
  g.fill();
  path(g, pts);
  g.strokeStyle = 'rgba(240,253,250,.85)';
  g.lineWidth = 0.02;
  g.stroke();
  seam(g, [0, -h, 0, h], 'rgba(255,255,255,.3)', 0.012);
  g.restore();
}
function auroraLink(g, col, l, sx) {
  const [x0, y0, cx, cy, x1, y1] = l;
  g.beginPath();
  g.moveTo(sx * x0, y0);
  g.quadraticCurveTo(sx * cx, cy, sx * x1, y1);
  g.strokeStyle = rgba(col, 0.22);
  g.lineWidth = 0.1;
  g.stroke();
  g.strokeStyle = rgba(col, 0.6);
  g.lineWidth = 0.034;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 0.011;
  g.stroke();
  // motas de luz quietas a lo largo del hilo
  for (const k of [0.3, 0.62]) {
    const q = 1 - k;
    disc(g, sx * (q * q * x0 + 2 * q * k * cx + k * k * x1), q * q * y0 + 2 * q * k * cy + k * k * y1, 0.026, '#ffffff');
  }
}
function aurora(g, c) {
  g.lineCap = 'round';
  // hilos de luz (detrás de todo): el prisma sostiene a sus esquirlas sin tocarlas
  for (const sx of [-1, 1]) for (const l of AURORA_LINK) auroraLink(g, sx > 0 ? c.b : c.a, l, sx);
  g.lineCap = 'butt';
  auroraShard(g, c, -1.05, 0.15, 0.32, 0.75, 0.7);
  auroraShard(g, c, 1.05, 0.15, 0.32, 0.75, 0.7);
  // raíz: espina de cristal hacia abajo (donde antes iba la quilla) y el racimo del que
  // nace el prisma, con cristales que brotan hacia fuera
  auroraGem(g, c, 0, 1.42, 0.09, 0.25, 0, '#f9a8d4');
  for (const [x, y, w, h, r, k] of [[-0.46, 1.1, 0.1, 0.24, -0.8, 0], [0.46, 1.1, 0.1, 0.24, 0.8, 1], [-0.25, 1.3, 0.085, 0.22, -0.4, 1], [0.25, 1.3, 0.085, 0.22, 0.4, 0]]) {
    auroraGem(g, c, x, y, w, h, r, k ? c.b : c.a);
  }
  auroraShard(g, c, 0, -0.05, 0.62, 1.45, 1);
  // foco de luz donde el prisma nace del racimo
  disc(g, 0, 1.2, 0.05, rgba('#f9a8d4', 0.6));
  disc(g, 0, 1.2, 0.022, '#ffffff');
  // Núcleo de luz dentro del prisma (contenido: deja ver las facetas)
  disc(g, 0, 0, 0.24, rad(g, 0, 0, 0.26, [[0, '#ffffff'], [0.45, rgba(c.a, 0.6)], [1, 'rgba(52,211,153,0)']]));
}

// =====================================================================================
//  SWARM MATRIARCH (id interno «warden») · portadrones de alas-cubierta: casco con núcleo de
//  mando del enjambre y dos alas en flecha con pistas de lanzamiento y drones acoplados
// =====================================================================================
// Ranuras de los drones acoplados: [x, y, rumbo] (en las dos cubiertas, mirando a proa)
export const WARDEN_BAYS = [];
export const WARDEN_PX = 1.32; // centro de las cubiertas laterales
for (const s of [-1, 1]) for (const y of [-0.62, -0.02, 0.58]) WARDEN_BAYS.push([s * WARDEN_PX, y, -Math.PI / 2]);

function warden(g, c) {
  // SWARM MATRIARCH · portadrones de alas-cubierta. Un solo cuerpo: casco de proa afilada
  // que se ensancha hacia popa, y dos alas en flecha que llevan dentro las pistas de
  // lanzamiento (antes eran góndolas sueltas unidas por varillas). Lima solo en los filos
  // principales; el resto es metal oscuro con paneles para que se lea el volumen.
  const PX = WARDEN_PX;
  const HULL = mirrorX([0, -1.72, 0.2, -1.52, 0.4, -1.08, 0.54, -0.42, 0.6, 0.4, 0.52, 1.02, 0.28, 1.3, 0, 1.34]);
  const WING = (s) => [s * 0.42, -1.26, s * 1.0, -1.12, s * 1.58, -0.98, s * 1.72, -0.66, s * 1.7, 0.84, s * 1.54, 1.1, s * 1.1, 1.1, s * 0.96, 0.84, s * 0.56, 0.96];
  // ── Alas-cubierta ──
  for (const s of [-1, 1]) {
    const x = s * PX;
    const W = WING(s);
    path(g, W);
    g.fillStyle = lin(g, s * 0.4, -1.1, s * 1.7, 1.1, [[0, '#4b5563'], [0.3, '#1f2937'], [0.62, '#111827'], [1, '#05080a']]);
    g.fill();
    path(g, W);
    plating(g, s > 0 ? 0.42 : -1.72, -1.26, s > 0 ? 1.72 : -0.42, 1.1, { rows: 7, cols: 5, brush: 0.04, line: 'rgba(0,0,0,.45)' });
    // tinte del casco (color de la unidad) en la raíz del ala
    path(g, [s * 0.42, -1.26, s * 1.0, -1.12, s * 0.96, 0.84, s * 0.56, 0.96]);
    g.fillStyle = hull(g, c, s * 0.4, -0.4, s * 1.0, 0.4);
    g.globalAlpha = 0.55;
    g.fill();
    g.globalAlpha = 1;
    // borde de ataque blindado (acero claro) con remaches
    path(g, [s * 0.42, -1.26, s * 1.0, -1.12, s * 1.58, -0.98, s * 1.6, -0.88, s * 1.0, -1.01, s * 0.44, -1.14]);
    g.fillStyle = metal(g, 'steel', s * 0.42, -1.1, s * 1.6, -0.84);
    g.fill();
    for (let k = 0; k < 6; k++) disc(g, s * (0.56 + k * 0.19), -1.15 + k * 0.03, 0.014, 'rgba(15,23,42,.85)');
    // borde exterior: placa lateral gruesa
    path(g, [s * 1.58, -0.98, s * 1.72, -0.66, s * 1.7, 0.84, s * 1.54, 1.1, s * 1.52, 0.86, s * 1.55, -0.64]);
    g.fillStyle = lin(g, s * 1.52, 0, s * 1.7, 0, [[0, '#1f2937'], [0.5, '#9ca3af'], [1, '#374151']]);
    g.fill();
    // compartimentos de fabricación de drones entre casco y pista (rendijas que brillan)
    for (let k = 0; k < 4; k++) {
      const y = -0.62 + k * 0.42;
      roundRect(g, s * 0.78 - 0.1, y, 0.2, 0.26, 0.04);
      g.fillStyle = '#05080a';
      g.fill();
      g.strokeStyle = 'rgba(148,163,184,.35)';
      g.lineWidth = 0.012;
      g.stroke();
      for (let r = 0; r < 3; r++) {
        g.fillStyle = rgba(c.b, 0.55 - r * 0.12);
        g.fillRect(s * 0.78 - 0.07, y + 0.05 + r * 0.07, 0.14, 0.025);
      }
    }
    // ── Pista de lanzamiento hundida en el ala ──
    roundRect(g, x - 0.21, -0.88, 0.42, 1.74, 0.07);
    g.fillStyle = lin(g, x - 0.21, 0, x + 0.21, 0, [[0, '#020406'], [0.5, '#0b1117'], [1, '#020406']]);
    g.fill();
    g.strokeStyle = rgba(c.a, 0.55);
    g.lineWidth = 0.018;
    g.stroke();
    // raíles y marcas de guiado
    g.strokeStyle = 'rgba(148,163,184,.4)';
    g.lineWidth = 0.016;
    g.beginPath();
    for (const dx of [-0.13, 0.13]) {
      g.moveTo(x + dx, -0.84);
      g.lineTo(x + dx, 0.82);
    }
    g.stroke();
    for (let k = 0; k < 8; k++) {
      g.fillStyle = 'rgba(250,204,21,.6)';
      g.fillRect(x - 0.03, -0.8 + k * 0.22, 0.06, 0.05);
    }
    // compuerta de lanzamiento de proa con franjas de peligro
    g.save();
    roundRect(g, x - 0.24, -1.04, 0.48, 0.13, 0.04);
    g.clip();
    g.fillStyle = '#facc15';
    g.fillRect(x - 0.24, -1.04, 0.48, 0.13);
    g.strokeStyle = '#111827';
    g.lineWidth = 0.05;
    g.beginPath();
    for (let k = -0.36; k < 0.36; k += 0.1) {
      g.moveTo(x + k, -0.91);
      g.lineTo(x + k + 0.1, -1.04);
    }
    g.stroke();
    g.restore();
    // brazos de acople junto a cada ranura
    for (const [bx, by] of WARDEN_BAYS.filter((b) => Math.sign(b[0]) === s)) {
      seam(g, [bx - s * 0.2, by - 0.11, bx - s * 0.3, by, bx - s * 0.2, by + 0.11], '#64748b', 0.026);
    }
    // motor de la cubierta (popa del ala)
    roundRect(g, x - 0.2, 0.9, 0.4, 0.18, 0.06);
    g.fillStyle = lin(g, x - 0.2, 0, x + 0.2, 0, [[0, '#111827'], [0.5, '#9ca3af'], [1, '#0b0f17']]);
    g.fill();
    g.fillStyle = rgba(c.b, 0.85);
    g.fillRect(x - 0.15, 1.05, 0.3, 0.025);
    // filo lima del ala (solo el contorno exterior)
    path(g, W);
    g.strokeStyle = rgba(c.a, 0.8);
    g.lineWidth = 0.032;
    g.stroke();
  }
  // ── Casco ──
  path(g, HULL);
  g.fillStyle = hull(g, c, -0.62, -0.25, 0.62, 0.25);
  g.fill();
  path(g, HULL);
  g.fillStyle = lin(g, 0, -1.7, 0, 1.3, [[0, 'rgba(255,255,255,.14)'], [0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]);
  g.fill();
  path(g, HULL);
  plating(g, -0.6, -1.72, 0.6, 1.34, { rows: 9, cols: 3, brush: 0.05, line: 'rgba(0,0,0,.4)' });
  path(g, HULL);
  bevel(g, 0.06);
  // lomo de mando: espina central elevada de la proa al núcleo
  path(g, [0, -1.6, 0.13, -1.42, 0.17, -0.72, -0.17, -0.72, -0.13, -1.42]);
  g.fillStyle = metal(g, 'steel', -0.17, -1.6, 0.17, -0.72);
  g.fill();
  seam(g, [0, -1.58, 0, -0.74], 'rgba(15,23,42,.6)', 0.014);
  // placas laterales del casco (gris oscuro) con ventanillas de tripulación
  for (const sg of [-1, 1]) {
    path(g, [sg * 0.42, -0.92, sg * 0.56, -0.42, sg * 0.6, 0.3, sg * 0.46, 0.3, sg * 0.44, -0.84]);
    g.fillStyle = lin(g, sg * 0.42, 0, sg * 0.6, 0, [[0, '#1f2937'], [0.5, '#6b7280'], [1, '#111827']]);
    g.fill();
    for (let k = 0; k < 6; k++) disc(g, sg * 0.5, -0.66 + k * 0.17, 0.016, k % 3 ? '#fef3c7' : c.a);
  }
  // cabina de mando
  cockpit(g, c, 0, -1.12, 0.17, 0.26, 1);
  // mástil de sensores de proa
  seam(g, [0, -1.72, 0, -1.9], '#9ca3af', 0.026);
  seam(g, [-0.1, -1.8, 0.1, -1.8], '#9ca3af', 0.022);
  // ── Núcleo de mando del enjambre: anillo con marcas, iris y ojo ──
  const CY = -0.2;
  disc(g, 0, CY, 0.44, '#05080a');
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.035;
  g.stroke();
  g.strokeStyle = rgba(c.b, 0.6);
  g.lineWidth = 0.018;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const r0 = i % 6 ? 0.38 : 0.34;
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, CY + Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * 0.41, CY + Math.sin(a) * 0.41);
    g.stroke();
  }
  // el iris de álabes y el ojo del núcleo giran y laten en vivo (ship.js · LIVE.warden)
  // conductos de mando: del núcleo a cada ala (así se lee que el núcleo dirige las pistas)
  for (const sg of [-1, 1]) {
    seam(g, [sg * 0.42, CY, sg * 0.62, CY - 0.06, sg * 1.04, CY - 0.06], '#111827', 0.06);
    seam(g, [sg * 0.42, CY, sg * 0.62, CY - 0.06, sg * 1.04, CY - 0.06], rgba(c.a, 0.75), 0.018);
  }
  // nodos de enlace con los drones (la parte giratoria va en vivo)
  for (const [x, y] of WARDEN_NODES) wardenNode(g, c, x, y);
  // base del radar (la antena gira en ship.js)
  disc(g, 0, 0.62, 0.16, lin(g, -0.16, 0.45, 0.16, 0.8, [[0, '#d1d5db'], [1, '#1f2937']]));
  disc(g, 0, 0.62, 0.05, '#111827');
  // motor principal de popa
  roundRect(g, -0.22, 1.02, 0.44, 0.24, 0.06);
  g.fillStyle = lin(g, -0.22, 0, 0.22, 0, [[0, '#111827'], [0.5, '#d1d5db'], [1, '#0b0f17']]);
  g.fill();
  grille(g, -0.17, 0.86, 0.34, 0.12, 4, 'rgba(132,204,22,.5)');
  g.beginPath();
  g.ellipse(0, 1.26, 0.2, 0.03, 0, 0, TAU);
  g.fillStyle = rgba(c.b, 0.9);
  g.fill();
  // filo lima del casco
  path(g, HULL);
  g.strokeStyle = rgba(c.a, 0.85);
  g.lineWidth = 0.038;
  g.stroke();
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
  g.fillStyle = col === 'brass' || col === 'steel' ? turned(g, x, y, col) : col;
  g.fill();
  g.strokeStyle = 'rgba(2,6,23,.6)';
  g.lineWidth = 0.015;
  g.stroke();
  disc(g, x, y, r * 0.55, 'rgba(2,6,23,.35)');
  disc(g, x, y, r * 0.3, '#031018');
  disc(g, x, y, r * 0.12, turned(g, x, y, 'steel'));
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
  g.fillStyle = turned(g, 0, 0, 'steel', '#0e7490', 0.35);
  g.fill('evenodd');
  // bisel interior, canal con incrustación de energía y pernos
  g.beginPath();
  g.arc(0, 0, 1.25, 0, TAU);
  g.strokeStyle = 'rgba(2,6,23,.7)';
  g.lineWidth = 0.05;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 1.4, 0, TAU);
  g.strokeStyle = 'rgba(2,6,23,.6)';
  g.lineWidth = 0.06;
  g.stroke();
  g.strokeStyle = rgba(c.a, 0.75);
  g.lineWidth = 0.02;
  g.stroke();
  bolts(g, 24, 1.32, 0.022, TAU / 48, 'rgba(15,23,42,.85)');
  // Radios
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate(i * (TAU / 4) + TAU / 8);
    g.fillStyle = metal(g, 'steel', -0.08, 0, 0.08, 0);
    g.fillRect(-0.07, -1.24, 0.14, 0.62);
    g.fillStyle = rgba(c.a, 0.7);
    g.fillRect(-0.012, -1.2, 0.024, 0.54);
    g.restore();
  }
  // Engranajes interiores encajados (visibles tras la esfera)
  gear(g, -0.62, 0.55, 0.32, 10, 'brass', 0.2);
  gear(g, 0.7, -0.5, 0.26, 8, 'steel', 0.5);
  gear(g, 0.55, 0.68, 0.2, 7, 'brass', 0.1);
  // Esfera horaria con números romanos simplificados (marcas)
  // bisel de acero pulido de la esfera
  disc(g, 0, 0, 0.76, turned(g, 0, 0, 'steel'));
  disc(g, 0, 0, 0.66, rad(g, -0.2, -0.2, 0.8, [[0, '#f0f9ff'], [0.25, c.body], [1, '#020617']]));
  g.strokeStyle = c.a;
  g.lineWidth = 0.04;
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
    roundRect(g, -0.24, -1.54, 0.48, 0.36, 0.05);
    g.fillStyle = metal(g, 'steel', -0.24, -1.5, 0.24, -1.2);
    g.fill();
    roundRect(g, -0.18, -1.48, 0.36, 0.22, 0.03);
    g.fillStyle = '#020617';
    g.fill();
    g.strokeStyle = c.b;
    g.lineWidth = 0.025;
    g.stroke();
    leds(g, [-0.1, -1.37, 0, -1.37, 0.1, -1.37], '#e0f2fe', 0.02);
    for (const sx of [-1, 1]) disc(g, sx * 0.2, -1.5, 0.014, 'rgba(15,23,42,.9)');
    g.restore();
  }
}

// =====================================================================================
//  QUANTUM VOID · toroide de confinamiento con emisores alrededor de un núcleo de vacío
// =====================================================================================
const TORUS = [1.9, 0.72, -0.18];
export function torusHalf(g, c, back) {
  const [rx, ry, rot] = TORUS;
  const a0 = back ? Math.PI : 0;
  const arc = (w, col, dy = 0) => {
    g.beginPath();
    g.ellipse(0, dy, rx, ry, rot, a0, a0 + Math.PI);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  };
  // Tubo de confinamiento de titanio anodizado: sombreado cilíndrico en capas
  g.save();
  if (back) g.globalAlpha = 0.6;
  arc(0.38, '#120a24');
  arc(0.32, mix('#475569', c.b, 0.45));
  arc(0.22, mix('#94a3b8', c.b, 0.35), -0.02);
  arc(0.1, mix('#e2e8f0', c.a, 0.25), -0.05);
  arc(0.035, 'rgba(255,255,255,.75)', -0.07);
  // ranura de energía y juntas segmentadas del tubo
  arc(0.05, rgba(c.a, back ? 0.5 : 0.95), 0.06);
  g.restore();
  g.strokeStyle = back ? 'rgba(2,2,10,.45)' : 'rgba(2,2,10,.75)';
  g.lineWidth = 0.025;
  g.beginPath();
  for (let k = 0; k < 24; k++) {
    const t = a0 + ((k + 0.5) / 24) * Math.PI;
    const [x, y] = torusPoint(t);
    const L = Math.hypot(x, y) || 1;
    g.moveTo(x - (x / L) * 0.17, y - (y / L) * 0.17);
    g.lineTo(x + (x / L) * 0.17, y + (y / L) * 0.17);
  }
  g.stroke();
}
export function torusPoint(t) {
  const [rx, ry, rot] = TORUS;
  const ca = Math.cos(t);
  const sa = Math.sin(t);
  return [ca * rx * Math.cos(rot) - sa * ry * Math.sin(rot), ca * rx * Math.sin(rot) + sa * ry * Math.cos(rot)];
}
// Jaula de confinamiento: cuatro vigas curvas unen las barras de los polos con las dos
// abrazaderas magnéticas de los extremos del toroide (lo vivo recorre estas vigas: QFRAME)
export const QFRAME = [
  [0.3, -1.03, 1.15, -1.25, 1.78, -0.66],
  [0.3, 1.03, 1.35, 0.92, 1.95, -0.02],
  [-0.3, 1.03, -1.15, 1.25, -1.78, 0.66],
  [-0.3, -1.03, -1.35, -0.92, -1.95, 0.02],
];
function quantumFrame(g, c) {
  g.lineCap = 'round';
  for (const [w, col] of [[0.1, '#0b0618'], [0.065, mix('#475569', c.b, 0.35)], [0.022, rgba(c.a, 0.55)]]) {
    g.beginPath();
    for (const [x0, y0, cx, cy, x1, y1] of QFRAME) {
      g.moveTo(x0, y0);
      g.quadraticCurveTo(cx, cy, x1, y1);
    }
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  }
  // nudos de la jaula a mitad de cada viga
  for (const [x0, y0, cx, cy, x1, y1] of QFRAME) {
    const x = 0.25 * x0 + 0.5 * cx + 0.25 * x1;
    const y = 0.25 * y0 + 0.5 * cy + 0.25 * y1;
    disc(g, x, y, 0.06, metal(g, 'titanium', x - 0.06, y, x + 0.06, y));
    disc(g, x, y, 0.025, rgba(c.b, 0.9));
  }
  g.lineCap = 'butt';
}
// Abrazadera magnética en un extremo del toroide: un bobinado de cobre que abraza el tubo
// entre dos collares de titanio y, hacia fuera, una bocina emisora con su cristal y dos
// aletas disipadoras
function quantumClamp(g, c, s) {
  const [rx, , rot] = TORUS;
  g.save();
  g.translate(s * rx * Math.cos(rot), s * rx * Math.sin(rot));
  g.rotate(rot);
  g.scale(s, 1);
  // aletas disipadoras en flecha
  for (const sy of [-1, 1]) {
    path(g, [0.16, sy * 0.12, 0.42, sy * 0.3, 0.38, sy * 0.34, 0.12, sy * 0.2]);
    g.fillStyle = metal(g, 'titanium', 0.12, 0, 0.42, 0);
    g.fill();
    g.strokeStyle = 'rgba(10,4,24,.75)';
    g.lineWidth = 0.012;
    g.stroke();
  }
  // bocina emisora y cristal en la punta
  path(g, [0.16, -0.1, 0.46, -0.06, 0.46, 0.06, 0.16, 0.1]);
  g.fillStyle = lin(g, 0, -0.1, 0, 0.1, [[0, '#1e1035'], [0.45, mix('#cbd5e1', c.b, 0.3)], [0.6, '#f8fafc'], [1, '#2e1065']]);
  g.fill();
  g.strokeStyle = 'rgba(10,4,24,.8)';
  g.lineWidth = 0.014;
  g.stroke();
  seam(g, [0.2, 0, 0.44, 0], rgba(c.a, 0.8), 0.016);
  path(g, [0.44, 0, 0.54, -0.08, 0.68, 0, 0.54, 0.08]);
  g.fillStyle = lin(g, 0.44, 0, 0.68, 0, [[0, '#2e1065'], [0.4, c.b], [0.8, '#f5d0fe'], [1, '#ffffff']]);
  g.fill();
  g.strokeStyle = 'rgba(46,16,101,.85)';
  g.lineWidth = 0.012;
  g.stroke();
  // bobinado de cobre que abraza el tubo
  roundRect(g, -0.23, -0.24, 0.46, 0.48, 0.1);
  g.fillStyle = lin(g, -0.23, 0, 0.23, 0, [[0, '#451a03'], [0.3, '#b45309'], [0.5, '#fcd34d'], [0.72, '#d97706'], [1, '#451a03']]);
  g.fill();
  g.save();
  roundRect(g, -0.23, -0.24, 0.46, 0.48, 0.1);
  g.clip();
  g.strokeStyle = 'rgba(69,26,3,.6)';
  g.lineWidth = 0.008;
  g.beginPath();
  for (let k = 0; k < 13; k++) {
    const y = -0.22 + k * 0.037;
    g.moveTo(-0.23, y);
    g.lineTo(0.23, y + 0.012);
  }
  g.stroke();
  g.restore();
  // collares de titanio arriba y abajo, con pernos y testigo de estado
  for (const sy of [-1, 1]) {
    roundRect(g, -0.27, sy * 0.27 - 0.06, 0.54, 0.12, 0.05);
    g.fillStyle = lin(g, -0.27, 0, 0.27, 0, [[0, '#1e1035'], [0.35, mix('#cbd5e1', c.b, 0.3)], [0.55, '#f1f5f9'], [1, '#2e1065']]);
    g.fill();
    g.strokeStyle = 'rgba(10,4,24,.85)';
    g.lineWidth = 0.016;
    g.stroke();
    for (const x of [-0.17, 0, 0.17]) disc(g, x, sy * 0.27, 0.016, 'rgba(15,23,42,.9)');
  }
  disc(g, 0.13, -0.27, 0.022, c.a);
  g.restore();
}
function quantum(g, c) {
  quantumFrame(g, c);
  torusHalf(g, c, true);
  quantumCore(g, c);
  torusHalf(g, c, false);
  quantumClamp(g, c, 1);
  quantumClamp(g, c, -1);
}
// Núcleo de vacío con lente y polos: se redibuja en vivo para tapar lo que pasa por detrás
export function quantumCore(g, c) {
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
    g.fillStyle = lin(g, -0.2, 0, 0.2, 0, [[0, '#1e1035'], [0.4, mix('#cbd5e1', c.b, 0.3)], [0.55, '#f8fafc'], [1, '#2e1065']]);
    g.fill();
    seam(g, [0, s * 0.66, 0, s * 1.3], rgba(c.a, 0.9), 0.025);
    path(g, [-0.32, s * 0.97, 0.32, s * 0.97, 0.28, s * 1.05, -0.28, s * 1.05]);
    g.fillStyle = metal(g, 'titanium', -0.32, 0, 0.32, 0);
    g.fill();
    leds(g, [-0.2, s * 1.01, 0.2, s * 1.01], c.a, 0.02);
    // aletas estabilizadoras en flecha desde la barra
    for (const sx of [-1, 1]) {
      path(g, [sx * 0.26, s * 0.98, sx * 0.5, s * 1.2, sx * 0.44, s * 1.25, sx * 0.2, s * 1.06]);
      g.fillStyle = metal(g, 'titanium', 0, s * 1.0, 0, s * 1.25);
      g.fill();
      g.strokeStyle = 'rgba(10,4,24,.7)';
      g.lineWidth = 0.012;
      g.stroke();
    }
    // condensador de antimateria: cristal en la punta del polo
    path(g, [0, s * 1.3, 0.11, s * 1.46, 0, s * 1.64, -0.11, s * 1.46]);
    g.fillStyle = lin(g, 0, s * 1.3, 0, s * 1.64, [[0, '#2e1065'], [0.4, c.b], [0.75, '#f5d0fe'], [1, '#ffffff']]);
    g.fill();
    g.strokeStyle = 'rgba(46,16,101,.85)';
    g.lineWidth = 0.014;
    g.stroke();
    seam(g, [0, s * 1.32, 0, s * 1.62], 'rgba(255,255,255,.55)', 0.01);
  }
}

// =====================================================================================
//  SERAPH ASCENDANT · entidad astral: núcleo-gema, armadura, seis alas de plumas y halo
// =====================================================================================
// Ala de serafín: un hueso-arco dorado fino (borde de ataque), doce plumas largas y
// anchas que se solapan en abanico (pálidas en la base, doradas y con la punta teñida de
// rosa), dos filas de coberteras que cubren sus raíces y un ojo de luz (ofanim) junto al
// hombro. torn: ala herida (tres plumas arrancadas y la punta chamuscada al rojo).
// Todo se hornea una vez por ala (wingSprite): el detalle no cuesta nada en vivo.
const edgeAt = (L, u) => [(1 - u) ** 2 * 0.18 + 2 * (1 - u) * u * L * 0.5 + u * u * L, (1 - u) ** 2 * 0.06 + 2 * (1 - u) * u * -0.34 + u * u * -0.08];
function feather(g, x, y, ang, len, w, c, tip = 1) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const px = -sa; // perpendicular
  const py = ca;
  const tx = x + ca * len;
  const ty = y + sa * len;
  g.beginPath();
  g.moveTo(x - px * w * 0.35, y - py * w * 0.35);
  g.bezierCurveTo(x + ca * len * 0.35 - px * w * 0.55, y + sa * len * 0.35 - py * w * 0.55, tx - ca * w * 0.6 - px * w * 0.5, ty - sa * w * 0.6 - py * w * 0.5, tx, ty);
  g.bezierCurveTo(tx - ca * w * 0.5 + px * w * 0.55, ty - sa * w * 0.5 + py * w * 0.55, x + ca * len * 0.4 + px * w * 0.6, y + sa * len * 0.4 + py * w * 0.6, x + px * w * 0.35, y + py * w * 0.35);
  g.closePath();
  const gr = g.createLinearGradient(x, y, tx, ty);
  gr.addColorStop(0, '#fffdf5');
  gr.addColorStop(0.45, '#fef3c7');
  gr.addColorStop(0.78, '#fcd34d');
  gr.addColorStop(1, tip ? rgba(c.b, 0.9) : '#f59e0b');
  g.fillStyle = gr;
  g.fill();
  g.strokeStyle = 'rgba(161,98,7,.38)';
  g.lineWidth = 0.012;
  g.stroke();
  // raquis: fino, claro, hasta casi la punta
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + ca * len * 0.5 - px * w * 0.08, y + sa * len * 0.5 - py * w * 0.08, tx - ca * len * 0.08, ty - sa * len * 0.08);
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = 0.011;
  g.stroke();
}
// Pluma suelta de Seraph horneada (estela, habilidad): mismo dibujo que las del ala.
// Unidad: la pluma va de x=0 (cañón) a x=1 (punta); caja [-0.08, -0.22, 1.16, 0.44].
const FEATHER = baked(new Map());
export const FEATHER_BOX = [-0.08, -0.22, 1.16, 0.44];
export function featherSprite(c, px) {
  const u = Math.max(16, Math.min(160, Math.ceil(px / 16) * 16));
  const key = `${c.a}${c.b}:${u}`;
  let cv = FEATHER.get(key);
  if (cv) return cv;
  const [x0, y0, w, h] = FEATHER_BOX;
  cv = document.createElement('canvas');
  cv.width = Math.ceil(w * u);
  cv.height = Math.ceil(h * u);
  const g = cv.getContext('2d');
  g.setTransform(u, 0, 0, u, -x0 * u, -y0 * u);
  feather(g, 0, 0, 0, 1, 0.34, c, 1);
  if (FEATHER.size > 24) FEATHER.clear();
  FEATHER.set(key, cv);
  return cv;
}
function wingBody(g, c, L, torn = 0) {
  // primarias y secundarias: de la punta hacia el hombro (las de dentro quedan encima)
  const n = 12;
  for (let k = n - 1; k >= 0; k--) {
    if (torn && (k === 8 || k === 9 || k === 6)) continue; // plumas arrancadas
    const u = k / (n - 1);
    const [ex, ey] = edgeAt(L, 0.06 + u * 0.92);
    const ang = Math.PI / 2 - u * 1.25; // de colgar hacia abajo a apuntar hacia fuera
    const len = (0.55 + 0.5 * Math.sin(u * 2.6)) * (0.75 + L * 0.12);
    const w = 0.2 - u * 0.05;
    feather(g, ex - 0.02, ey + 0.05, ang, len, w, c, 1);
  }
  // coberteras: dos filas de plumitas que tapan las raíces
  for (const [row, n2, l0, off] of [[1, 9, 0.36, 0.1], [0, 10, 0.24, 0.03]]) {
    for (let k = n2 - 1; k >= 0; k--) {
      const u = k / (n2 - 1);
      const [ex, ey] = edgeAt(L, 0.05 + u * 0.78);
      const ang = Math.PI / 2 - u * 0.9;
      feather(g, ex, ey + off, ang, l0 * (1 - u * 0.25), 0.13 - row * 0.01, c, 0);
    }
  }
  // hueso-arco del ala: dorado, fino, se estrecha hacia la punta, con su brillo
  g.beginPath();
  for (let k = 0; k <= 12; k++) {
    const [x, y] = edgeAt(L, k / 12);
    if (k) g.lineTo(x, y - 0.045 * (1 - k / 12) - 0.012);
    else g.moveTo(x, y - 0.057);
  }
  for (let k = 12; k >= 0; k--) {
    const [x, y] = edgeAt(L, k / 12);
    g.lineTo(x, y + 0.045 * (1 - k / 12) + 0.012);
  }
  g.closePath();
  g.fillStyle = lin(g, 0.2, 0, L, 0, [[0, '#fef3c7'], [0.4, '#f59e0b'], [0.85, '#b45309'], [1, rgba(c.b, 0.95)]]);
  g.fill();
  g.beginPath();
  for (let k = 0; k <= 12; k++) {
    const [x, y] = edgeAt(L, k / 12);
    if (k) g.lineTo(x, y - 0.03 * (1 - k / 12) - 0.006);
    else g.moveTo(x, y - 0.035);
  }
  g.strokeStyle = 'rgba(255,255,255,.85)';
  g.lineWidth = 0.014;
  g.stroke();
  // ojo de luz junto al hombro (los serafines están cubiertos de ojos)
  const [ox, oy0] = edgeAt(L, 0.16);
  const oy = oy0 + 0.13;
  g.beginPath();
  g.moveTo(ox - 0.1, oy);
  g.quadraticCurveTo(ox, oy - 0.075, ox + 0.1, oy);
  g.quadraticCurveTo(ox, oy + 0.075, ox - 0.1, oy);
  g.fillStyle = '#fffbeb';
  g.fill();
  g.strokeStyle = '#b45309';
  g.lineWidth = 0.014;
  g.stroke();
  disc(g, ox, oy, 0.042, c.b);
  disc(g, ox, oy, 0.018, '#ffffff');
  if (torn) {
    // punta chamuscada: la luz se apaga hacia el extremo (solo sobre el ala)
    const [tx, ty] = edgeAt(L, 0.85);
    g.globalCompositeOperation = 'source-atop';
    const gr = g.createRadialGradient(tx, ty + 0.35, 0.05, tx, ty + 0.35, 0.85);
    gr.addColorStop(0, 'rgba(28,14,4,.85)');
    gr.addColorStop(0.55, 'rgba(60,24,6,.45)');
    gr.addColorStop(1, 'rgba(60,24,6,0)');
    g.fillStyle = gr;
    g.fillRect(tx - 0.9, ty - 0.55, 1.8, 1.8);
    g.globalCompositeOperation = 'source-over';
    // borde quemado al rojo donde faltan las plumas
    g.strokeStyle = 'rgba(251,146,60,.75)';
    g.lineWidth = 0.018;
    g.beginPath();
    for (let k = 0; k <= 5; k++) {
      const [x, y] = edgeAt(L, 0.55 + k * 0.07);
      const d = 0.22 + (k % 2) * 0.12;
      if (k) g.lineTo(x + 0.05, y + d);
      else g.moveTo(x + 0.05, y + d);
    }
    g.stroke();
  }
}
// Alas en vivo horneadas: cada ala (forma fija) se dibuja UNA vez por tamaño en pantalla y
// se pega girada con el aleteo: 1 orden por ala, y el destello que recorre su borde es un
// punto de luz ya horneado (antes un degradado nuevo por ala y fotograma).
const WING = baked(new Map());
const WX0 = 0;
const WY0 = -0.6;
const WY1 = 1.45;
function wingSprite(c, i, L, u, torn) {
  const key = `${c.a}${c.b}${i}:${u}:${torn}`;
  let cv = WING.get(key);
  if (cv) return cv;
  const x1 = L + 1.05;
  cv = document.createElement('canvas');
  cv.width = Math.ceil((x1 - WX0) * u) + 2;
  cv.height = Math.ceil((WY1 - WY0) * u) + 2;
  const g = cv.getContext('2d');
  g.setTransform(u, 0, 0, u, -WX0 * u + 1, -WY0 * u + 1);
  wingBody(g, c, L, torn);
  tintCanvas(cv, c.tint);
  if (WING.size > 48) WING.clear();
  WING.set(key, cv);
  return cv;
}
// SEIS ALAS como el serafín clásico: un par alzado sobre la cabeza, el par grande abierto
// para volar y un par bajo que cubre los pies. [hombro x, hombro y, ángulo, largo]
const WINGS = [
  [0.22, -0.48, -1.02, 1.75], // superior
  [0.3, -0.26, -0.2, 2.5], // mayor
  [0.16, 0.32, 0.58, 1.5], // inferior
];
function wing(g, c, s, i, flap = 0, shine = -1, live = false, torn = 0) {
  const [ax, ay, a0, L] = WINGS[i];
  g.save();
  g.scale(s, 1);
  g.translate(ax, ay);
  g.rotate(a0 + flap);
  if (live) {
    const m = g.getTransform();
    const u = Math.max(8, Math.round(Math.hypot(m.a, m.b) / 4) * 4); // px por unidad
    const img = wingSprite(c, i, L, u, torn);
    const k = 1 / u;
    g.drawImage(img, WX0 - k, WY0 - k, img.width * k, img.height * k);
  } else wingBody(g, c, L, torn);
  // Destello que recorre el arco del ala (solo en vivo)
  if (shine >= 0 && shine <= 1) {
    const u = shine;
    const [x, y] = edgeAt(L, u);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.sin(u * Math.PI) * (torn ? 0.45 : 0.95);
    g.drawImage(glowDot('#fff7ed'), x - 0.26, y - 0.26, 0.52, 0.52);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}
// Alas de Seraph en vivo: aletean despacio en ola (la grande es la que más bate) y un
// destello de luz recorre el arco de cada una. Con daño, un ala por vida perdida queda
// herida (plumas arrancadas, punta chamuscada, tiembla). t = null → pose estática.
const DRAW_ORDER = [2, 0, 1]; // las de arriba y abajo quedan detrás del par grande
const TORN = [[-1, 2], [1, 1], [-1, 0]]; // [lado, ala] que se hiere en cada vida perdida
export function seraphWings(g, c, t = null, boost = 0, dmg = 0) {
  for (const i of DRAW_ORDER) {
    for (const s of [-1, 1]) {
      let torn = 0;
      for (let d = 0; d < Math.min(3, dmg); d++) if (TORN[d][0] === s && TORN[d][1] === i) torn = 1;
      if (t === null) {
        wing(g, c, s, i, 0, -1, false, torn);
        continue;
      }
      const amp = [0.08, 0.13, 0.06][i] * (1 + boost);
      let flap = Math.sin(t * (1.5 + boost * 2) - i * 0.7) * amp;
      if (torn) flap = flap * 0.6 + Math.sin(t * 23 + i) * 0.015; // el ala herida tiembla
      const sh = ((t * 0.45 + i * 0.3 + (s > 0 ? 0.15 : 0)) % 1.6) - 0.1;
      wing(g, c, s, i, flap, sh, true, torn);
    }
  }
}
function seraph(g, c) {
  // Las alas se dibujan en vivo por debajo del cuerpo (seraphWings, desde ship.js)
  // Gloria: rayos de luz dorada que salen de detrás del pecho
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    const L = k % 2 ? 0.62 : 0.86;
    const w = k % 2 ? 0.05 : 0.08;
    g.beginPath();
    g.moveTo(Math.cos(a - w) * 0.2, -0.12 + Math.sin(a - w) * 0.2);
    g.lineTo(Math.cos(a) * L, -0.12 + Math.sin(a) * L);
    g.lineTo(Math.cos(a + w) * 0.2, -0.12 + Math.sin(a + w) * 0.2);
    g.closePath();
    g.fillStyle = k % 2 ? rgba(c.b, 0.35) : 'rgba(253,230,138,.5)';
    g.fill();
  }
  // Hombreras de cristal donde nacen las alas (más grandes, con filo)
  for (const s of [-1, 1]) {
    path(g, [s * 0.16, -0.62, s * 0.58, -0.5, s * 0.52, -0.16, s * 0.26, -0.02, s * 0.18, -0.2]);
    g.fillStyle = lin(g, s * 0.2, -0.62, s * 0.55, -0.05, [[0, '#fffbeb'], [0.45, '#fcd34d'], [1, '#92400e']]);
    g.fill();
    g.strokeStyle = 'rgba(255,251,235,.85)';
    g.lineWidth = 0.022;
    g.stroke();
    seam(g, [s * 0.22, -0.5, s * 0.48, -0.36], 'rgba(255,255,255,.55)', 0.018);
    // caderas: donde nace el par bajo
    path(g, [s * 0.1, 0.2, s * 0.32, 0.28, s * 0.26, 0.5, s * 0.1, 0.46]);
    g.fillStyle = lin(g, s * 0.1, 0.2, s * 0.3, 0.5, [[0, '#fde68a'], [1, '#78350f']]);
    g.fill();
  }
  // Cuerpo: lanza con placas de armadura dorada
  path(g, [0, -1.25, 0.3, -0.2, 0.12, 0.6, 0, 1.25, -0.12, 0.6, -0.3, -0.2]);
  g.fillStyle = lin(g, -0.3, -1.25, 0.3, 1.25, [[0, '#fffbeb'], [0.35, '#d97706'], [0.7, '#78350f'], [1, rgba(c.b, 0.7)]]);
  g.fill();
  g.strokeStyle = 'rgba(254,243,199,.6)';
  g.lineWidth = 0.02;
  g.stroke();
  for (const y of [-0.72, 0.25, 0.48]) seam(g, [-0.2, y, 0, y + 0.1, 0.2, y], 'rgba(254,243,199,.75)', 0.03);
  seam(g, [0, -1.25, 0, 1.25], 'rgba(255,251,235,.4)', 0.02);
  // Corona de siete púas
  for (let k = -3; k <= 3; k++) {
    g.save();
    g.translate(0, -1.0);
    g.rotate(k * 0.25);
    path(g, [-0.05, 0, 0.05, 0, 0, -0.42 + Math.abs(k) * 0.08]);
    g.fillStyle = k ? '#fde68a' : '#fff7ed';
    g.fill();
    g.restore();
  }
  // Gema-corazón (ojo astral): más grande, tallada en facetas
  const G0 = [0, -0.56, 0.28, -0.13, 0, 0.3, -0.28, -0.13];
  path(g, G0);
  g.fillStyle = lin(g, 0, -0.56, 0, 0.3, [[0, '#fdf4ff'], [0.45, c.b], [1, '#701a75']]);
  g.fill();
  g.beginPath();
  g.moveTo(-0.28, -0.13);
  g.lineTo(0, -0.02);
  g.lineTo(0.28, -0.13);
  g.moveTo(0, -0.56);
  g.lineTo(0, 0.3);
  g.strokeStyle = 'rgba(253,244,255,.55)';
  g.lineWidth = 0.016;
  g.stroke();
  path(g, G0);
  g.strokeStyle = '#fef3c7';
  g.lineWidth = 0.04;
  g.stroke();
  disc(g, 0, -0.13, 0.07, '#ffffff');
  // Filigrana a ambos lados del cuerpo y gemas menores sobre la espina
  for (const s of [-1, 1]) {
    g.strokeStyle = 'rgba(254,243,199,.65)';
    g.lineWidth = 0.018;
    g.beginPath();
    g.moveTo(s * 0.06, 0.32);
    g.bezierCurveTo(s * 0.26, 0.38, s * 0.22, 0.58, s * 0.06, 0.68);
    g.moveTo(s * 0.04, 0.76);
    g.quadraticCurveTo(s * 0.14, 0.9, s * 0.03, 1.04);
    g.stroke();
  }
  for (const [y, r] of [[0.62, 0.06], [0.88, 0.045]]) {
    path(g, [0, y - r * 1.4, r, y, 0, y + r * 1.4, -r, y]);
    g.fillStyle = lin(g, 0, y - r, 0, y + r, [[0, '#fdf4ff'], [1, c.b]]);
    g.fill();
  }
}

// =====================================================================================
//  CATÁLOGO DE MODELOS
//  ext: medio tamaño del sprite (radios) · engines: [x, y, ancho, largo] llamas hacia +y
//  lights: [x, y, color ('a'|'b'|#hex), hz, fase, tamaño] · core: [x, y, r] brillo central
//  dmg: tres puntos donde aparecen los daños (uno por vida perdida, en orden)
//  dmgStyle: herida propia de cada unidad (ship.js · WOUNDS: una por modelo)
// =====================================================================================
export const MODELS = {
  recon: {
    ext: [3.26, 1.9], dmgStyle: 'recon', scale: 1, glowA: 1, draw: reconDraw, loose: true, glint: (skin) => panelPath(skin.style.panels),
    engines: [[0, 1.08, 0.27, 1]],
    lights: [[-2.92, 0, '#f43f5e', 1.25, 0, 0.8], [2.92, 0, '#34d399', 1.25, 0.5, 0.8],
      [-0.6, -1.12, '#f43f5e', 1.6, 0, 0.3], [0.6, -1.12, '#34d399', 1.6, 0.5, 0.3],
      [0.12, -0.69, '#facc15', 0.9, 0.1, 0.07], [0.165, -0.69, '#34d399', 1.4, 0.6, 0.07], [0.21, -0.69, '#f43f5e', 0.7, 0.35, 0.07]],
    core: [0, 0.72, 0.5],
    dmg: [[-2.06, 0.2], [0.35, -0.35], [1.96, -0.25]],
  },
  phantom: {
    ext: [2.1, 2.25], dmgStyle: 'phantom', dmgScale: 1.3, draw: phantom, scale: 1.08, glowA: 0.9,
    engines: [[-0.3, 0.98, 0.18, 0.8], [0.3, 0.98, 0.18, 0.8]],
    lights: [[-1.95, 0.75, '#ffffff', 1.6, 0, 0.6], [1.95, 0.75, '#ffffff', 1.6, 0.5, 0.6],
      [-1.1, 0.45, 'b', 2.4, 0.1, 0.3], [-1.45, 0.56, 'b', 2.4, 0.2, 0.3], [1.1, 0.45, 'b', 2.4, 0.6, 0.3], [1.45, 0.56, 'b', 2.4, 0.7, 0.3]],
    core: [0, -0.35, 0.4],
    dmg: [[1.1, 0.45], [-0.7, 0.25], [0.22, 0.42]],
  },
  volt: {
    // épica: antes era la más pequeña y apagada del juego (1,05 · 0,6); ahora con presencia
    ext: [1.85, 1.95], dmgStyle: 'volt', draw: volt, scale: 1.25, glowA: 1,
    engines: [[-0.31, 1.17, 0.11, 0.75], [0.31, 1.17, 0.11, 0.75]],
    lights: [[-1.68, 0.69, 'a', 2.2, 0, 0.5], [1.68, 0.69, 'a', 2.2, 0.5, 0.5], [0, -1.5, 'b', 1.4, 0.2, 0.35]],
    core: [0, 0.14, 0.45],
    dmg: [[0.95, 0.4], [-0.62, -1.0], [0.05, 0.35]],
  },
  nova: {
    ext: [2.35, 2.35], dmgStyle: 'nova', draw: nova, scale: 0.92, glowA: 1.1,
    engines: [[0, 0.72, 0.16, 0.55]],
    lights: [[0, -2.25, 'a', 0.8, 0, 0.5], [0, 2.25, 'b', 0.8, 0.5, 0.5], [-2.25, 0, 'a', 0.8, 0.25, 0.5], [2.25, 0, 'b', 0.8, 0.75, 0.5]],
    core: [0, 0, 1.3],
    dmg: [[0.57, -1.39], [-1.39, 0.57], [0.2, 0.15]], // sobre dos pétalos y la esfera
  },
  titan: {
    ext: [1.75, 1.95], dmgStyle: 'titan', dmgScale: 1.2, draw: titan, scale: 1.15, glowA: 1,
    engines: [[-0.55, 1.29, 0.21, 1.4], [0.55, 1.29, 0.21, 1.4]],
    lights: [[-1.5, -0.05, '#f43f5e', 1, 0, 0.55], [1.5, -0.05, '#34d399', 1, 0.5, 0.55], [0, -1.8, 'a', 0.7, 0, 0.45],
      [-0.56, -0.95, '#f43f5e', 1.4, 0.2, 0.3], [0.56, -0.95, '#f43f5e', 1.4, 0.7, 0.3],
      [-1.07, 0.43, '#fb923c', 0.45, 0, 0.4], [1.07, 0.43, '#fb923c', 0.45, 0.5, 0.4]],
    core: [0, 0.72, 0.45],
    dmg: [[1.2, 0.25], [-1.05, 0.4], [0.05, -1.25]],
  },
  aurora: {
    ext: [1.55, 1.68], dmgStyle: 'aurora', draw: aurora, scale: 1.12, glowA: 1.1,
    engines: [], // entidad: flota sin propulsores
    lights: [[-1.05, -0.6, 'a', 1.1, 0, 0.5], [1.05, -0.6, 'b', 1.1, 0.5, 0.5], [0, 1.2, '#f9a8d4', 0.8, 0.3, 0.26]],
    core: [0, -0.05, 0.6],
    dmg: [[0.95, 0.3], [-1.0, 0.42], [0.15, 0.55]], // esquirla derecha · esquirla izquierda · prisma
  },
  warden: {
    ext: [1.8, 1.96], dmgStyle: 'warden', draw: warden, scale: 1.12, glowA: 1.1,
    engines: [[-WARDEN_PX, 1.1, 0.17, 0.75], [WARDEN_PX, 1.1, 0.17, 0.75], [0, 1.28, 0.2, 0.85]],
    lights: [[-WARDEN_PX, -1.0, '#f43f5e', 1.2, 0, 0.45], [WARDEN_PX, -1.0, '#34d399', 1.2, 0.5, 0.45], [0, -1.84, 'b', 0.8, 0, 0.45],
      ...WARDEN_BAYS.map(([x, y], i) => [x + Math.sign(x) * 0.26, y, 'b', 0.9, i / 6, 0.3])],
    core: [0, -0.2, 0.85],
    dmg: [[1.35, 0.25], [-1.3, -0.35], [0.32, 0.12]],
  },
  chrono: {
    ext: [2.15, 2.15], dmgStyle: 'chrono', draw: chrono, scale: 1.05, glowA: 1.1,
    engines: [], // estación: se reposiciona sin tobera visible
    lights: [[0, -1.35, 'b', 1, 0, 0.45], [1.35, 0, 'b', 1, 0.25, 0.45], [0, 1.35, 'b', 1, 0.5, 0.45], [-1.35, 0, 'b', 1, 0.75, 0.45]],
    core: [0, 0, 0.9],
    dmg: [[1.05, -0.95], [-1.2, 0.7], [0.35, 0.25]],
  },
  quantum: {
    noGlint: true,
    ext: [2.6, 1.7], dmgStyle: 'quantum', draw: quantum, scale: 1.05, glowA: 1.1,
    engines: [], // entidad: se desplaza por el vacío
    // cristales de las abrazaderas (extremos del toroide) y condensadores de los polos
    lights: [[-2.42, 0.44, 'b', 1.3, 0, 0.5], [2.42, -0.44, 'b', 1.3, 0.5, 0.5],
      [0, -1.47, '#f5d0fe', 0.9, 0.25, 0.36], [0, 1.47, '#f5d0fe', 0.9, 0.75, 0.36]],
    core: [0, 0, 1.1],
    dmg: [[1.87, -0.34], [-1.29, 0.73], [0.45, 0.64]], // abrazadera derecha · mitad frontal del toroide
  },
  seraph: {
    // ext: solo el cuerpo (las alas van en vivo por debajo) · extFull: con las seis alas
    ext: [0.95, 1.5], extFull: [3.7, 2.9], dmgStyle: 'seraph', draw: seraph, under: seraphWings, scale: 1.05, glowA: 0.6,
    engines: [], // entidad astral: vuela sin propulsión
    lights: [[-2.9, -0.95, 'a', 0.7, 0, 0.6], [2.9, -0.95, 'a', 0.7, 0.5, 0.6], [-1.15, -2.05, 'b', 1.1, 0.25, 0.5], [1.15, -2.05, 'b', 1.1, 0.75, 0.5], [0, -1.5, '#ffffff', 1.4, 0, 0.5]],
    core: [0, -0.13, 0.75],
    dmg: [[0.12, -0.78], [-0.1, 0.42], [0.05, 0.95]], // armadura de la lanza (las alas se hieren aparte)
  },
};
