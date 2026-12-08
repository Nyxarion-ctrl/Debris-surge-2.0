// Categoría NORMAL — chatarra estructural común de 2041 (gris titanio).
// Todo son restos: arrancados, partidos, quemados o perforados. 8 diseños.
import {
  TAU, poly, rr, circle, jag, metal, radial, shade, rivets, line, stroke,
  torn, scorch, heatTint, carbon, cracks, wires, tiles,
} from './kit.js';

export const NORMAL = {
  // Escuadra de aluminio aeroespacial doblada y partida, con agujeros de aligeramiento
  n_bracket(g, rnd, lw) {
    g.rotate(-0.3);
    let pts = [-0.85, -0.85, -0.45, -0.85, -0.45, 0.4, 0.9, 0.4, 0.9, 0.8, -0.85, 0.8];
    pts = torn(rnd, pts, 2, 5, 0.12); // extremo arrancado
    poly(g, pts);
    g.fillStyle = metal(g, '#8b95a5', '#eef2f7', '#1f2733');
    g.fill();
    poly(g, pts);
    shade(g, 0.35);
    // Pliegue a 90°
    line(g, [-0.45, 0.4, -0.85, 0.8], 'rgba(255,255,255,.35)', lw * 1.6);
    // Agujeros de aligeramiento
    g.fillStyle = '#050816';
    for (const [x, y] of [[-0.65, -0.55], [-0.65, -0.1], [0.05, 0.6], [0.5, 0.6]]) {
      circle(g, x, y, 0.1);
      g.fill();
    }
    scorch(g, 0.85, 0.5, 0.45);
    poly(g, pts);
    stroke(g, 'rgba(226,232,240,.8)', lw);
  },

  // Esquirla de casco de titanio con quemadura de reentrada y capas expuestas
  n_shard(g, rnd, lw) {
    let pts = jag(rnd, 7, 0.4, 1, 0.75);
    pts = torn(rnd, pts, 2, 6, 0.16);
    poly(g, pts);
    g.fillStyle = metal(g, '#6b7686', '#f1f5f9', '#1b2230');
    g.fill();
    heatTint(g, -1, -0.8, 1, 0.8, 0.45);
    poly(g, pts);
    shade(g);
    // Capa interior de panal de abeja asomando en el borde roto
    g.save();
    poly(g, pts);
    g.clip();
    g.strokeStyle = 'rgba(250,204,21,.45)';
    g.lineWidth = lw;
    for (let i = 0; i < 6; i++) {
      const x = 0.2 + i * 0.12;
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos((k / 6) * TAU) * 0.06, 0.35 + Math.sin((k / 6) * TAU) * 0.06);
      g.closePath();
      g.stroke();
    }
    g.restore();
    scorch(g, 0.5, 0.4, 0.55);
    poly(g, pts);
    stroke(g, 'rgba(241,245,249,.8)', lw);
  },

  // Trozo de panel de fibra de carbono astillado, con fibras sueltas
  n_carbon(g, rnd, lw) {
    g.rotate(0.4);
    let pts = [-0.95, -0.55, 0.75, -0.6, 0.95, 0.5, -0.9, 0.62];
    pts = torn(rnd, pts, 1, 7, 0.2);
    poly(g, pts);
    carbon(g, -1, -1, 1, 1, 0.14);
    poly(g, pts);
    shade(g, 0.4);
    // Reflejo de la resina
    poly(g, pts);
    g.save();
    g.clip();
    const gr = g.createLinearGradient(-1, -0.6, 0.4, 0.6);
    gr.addColorStop(0, 'rgba(255,255,255,.22)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
    // Fibras deshilachadas en la rotura
    for (let i = 0; i < 9; i++) {
      const y = -0.5 + i * 0.12;
      line(g, [0.82, y, 0.95 + rnd() * 0.22, y + (rnd() - 0.5) * 0.12], 'rgba(156,163,175,.75)', lw * 0.8);
    }
    poly(g, pts);
    stroke(g, 'rgba(148,163,184,.7)', lw);
  },

  // Loseta cerámica de protección térmica rota, con restos de adhesivo
  n_tile(g, rnd, lw) {
    g.rotate(-0.15);
    let pts = [-0.85, -0.85, 0.85, -0.85, 0.85, 0.85, -0.85, 0.85];
    pts = torn(rnd, pts, 1, 6, 0.22);
    poly(g, pts);
    tiles(g, -0.9, -0.9, 0.95, 0.95, 0.42);
    // Cara de fieltro blanco donde se partió (capa SIP)
    poly(g, [0.85, -0.85, 0.95, -0.7, 0.95, 0.75, 0.85, 0.85]);
    g.fillStyle = '#e5e7eb';
    g.fill();
    cracks(g, rnd, -0.2, 0.1, 1.2, 3, 'rgba(148,163,184,.55)', lw, (c) => poly(c, pts));
    scorch(g, -0.7, -0.7, 0.6, 0.5);
    poly(g, pts);
    stroke(g, 'rgba(203,213,225,.55)', lw);
  },

  // Mazo de cables cortado: funda trenzada, conductores de cobre y fibra óptica encendida
  n_cable(g, rnd, lw) {
    g.rotate(0.6);
    // Funda trenzada
    rr(g, -0.3, -0.95, 0.6, 1.2, 0.28);
    g.fillStyle = metal(g, '#3f4652', '#9aa3b2', '#0e1116', -0.3, -0.95, 0.3, 0.25);
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.6)';
    g.lineWidth = lw;
    g.beginPath();
    for (let y = -0.9; y < 0.25; y += 0.1) {
      g.moveTo(-0.3, y);
      g.lineTo(0.3, y + 0.1);
      g.moveTo(0.3, y);
      g.lineTo(-0.3, y + 0.1);
    }
    g.stroke();
    // Abrazadera
    rr(g, -0.34, 0.05, 0.68, 0.16, 0.04);
    g.fillStyle = metal(g, '#cbd5e1', '#ffffff', '#475569', -0.34, 0.05, 0.34, 0.21);
    g.fill();
    // Conductores cortados
    wires(g, rnd, 0, 0.25, Math.PI / 2, 5, 0.6, 0.07);
    // Fibra óptica con luz residual
    line(g, [0.05, 0.25, 0.12, 0.9], '#a5f3fc', 0.04);
    circle(g, 0.12, 0.92, 0.05);
    g.fillStyle = '#ecfeff';
    g.fill();
  },

  // Tramo de viga de celosía partido y doblado
  n_strut(g, rnd, lw) {
    g.rotate(-0.55);
    const x0 = -0.95;
    const x1 = 0.75;
    const top = -0.28;
    const bot = 0.28;
    // Largueros (el superior doblado al final)
    g.lineCap = 'round';
    for (const [y, c] of [[top, '#cbd5e1'], [bot, '#94a3b8']]) {
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x1 - 0.2, y);
      g.quadraticCurveTo(x1, y, x1 + 0.15, y + (y < 0 ? -0.35 : 0.1));
      g.strokeStyle = '#1e293b';
      g.lineWidth = 0.16;
      g.stroke();
      g.strokeStyle = c;
      g.lineWidth = 0.1;
      g.stroke();
    }
    // Celosía en zigzag (una diagonal rota)
    g.strokeStyle = '#a1a9b8';
    g.lineWidth = 0.06;
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const xa = x0 + i * 0.32;
      const xb = xa + 0.32;
      if (i === 3) {
        g.moveTo(xa, i % 2 ? bot : top);
        g.lineTo(xa + 0.12, 0);
        continue;
      }
      g.moveTo(xa, i % 2 ? bot : top);
      g.lineTo(xb, i % 2 ? top : bot);
    }
    g.stroke();
    // Nudos de unión
    rivets(g, [x0, top, x0, bot, -0.31, top, -0.31, bot, 0.33, top, 0.33, bot], 0.06, '#e2e8f0');
    scorch(g, 0.75, 0, 0.45);
  },

  // Jirón de manta térmica multicapa (MLI plateada) arrugada y rasgada
  n_foil(g, rnd, lw) {
    let pts = jag(rnd, 9, 0.35, 1, 0.8);
    pts = torn(rnd, pts, 4, 8, 0.18);
    poly(g, pts);
    g.fillStyle = metal(g, '#a8b0bc', '#ffffff', '#3b4250');
    g.fill();
    // Arrugas: facetas claras y oscuras
    g.save();
    poly(g, pts);
    g.clip();
    for (let i = 0; i < 10; i++) {
      const x = (rnd() - 0.5) * 1.6;
      const y = (rnd() - 0.5) * 1.4;
      poly(g, [x, y, x + (rnd() - 0.3) * 0.6, y + (rnd() - 0.5) * 0.5, x + (rnd() - 0.5) * 0.5, y + (rnd() - 0.2) * 0.6]);
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(15,23,42,.28)';
      g.fill();
    }
    // Capa interior dorada asomando
    circle(g, 0.45, 0.3, 0.28);
    g.fillStyle = 'rgba(217,119,6,.55)';
    g.fill();
    g.restore();
    // Costura de la manta
    line(g, [-0.8, -0.2, 0.7, -0.35], 'rgba(15,23,42,.35)', lw);
    poly(g, pts);
    stroke(g, 'rgba(241,245,249,.75)', lw);
  },

  // Placa de casco curva perforada por un micrometeorito (pétalos hacia fuera)
  n_hull(g, rnd, lw) {
    let pts = [-0.95, -0.7, 0.85, -0.8, 0.95, 0.65, -0.9, 0.78];
    pts = torn(rnd, pts, 3, 6, 0.15);
    poly(g, pts);
    g.fillStyle = metal(g, '#596372', '#e6ebf2', '#141a24');
    g.fill();
    // Curvatura: franja de brillo
    poly(g, pts);
    g.save();
    g.clip();
    const gr = g.createLinearGradient(-1, 0, 1, 0);
    gr.addColorStop(0.2, 'rgba(255,255,255,0)');
    gr.addColorStop(0.38, 'rgba(255,255,255,.22)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(-1, -1, 2, 2);
    // Paneles y remaches
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = lw * 1.5;
    g.beginPath();
    g.moveTo(-0.2, -0.85);
    g.lineTo(-0.15, 0.85);
    g.stroke();
    g.restore();
    rivets(g, [-0.28, -0.55, -0.26, -0.15, -0.24, 0.25, -0.22, 0.62]);
    // Perforación con pétalos
    const cx = 0.35;
    const cy = 0.05;
    g.fillStyle = '#c9d1dc';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + rnd() * 0.3;
      poly(g, [cx + Math.cos(a - 0.25) * 0.16, cy + Math.sin(a - 0.25) * 0.16, cx + Math.cos(a) * 0.38, cy + Math.sin(a) * 0.38, cx + Math.cos(a + 0.25) * 0.16, cy + Math.sin(a + 0.25) * 0.16]);
      g.fill();
    }
    circle(g, cx, cy, 0.17);
    g.fillStyle = '#020409';
    g.fill();
    scorch(g, cx, cy, 0.55, 0.55);
    cracks(g, rnd, cx, cy, 0.9, 3, 'rgba(15,23,42,.6)', lw, (c) => poly(c, pts));
    poly(g, pts);
    stroke(g, 'rgba(226,232,240,.75)', lw);
  },
};
