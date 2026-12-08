// Categoría SATÉLITE — restos de satélites modernos (lámina MLI dorada, acentos ámbar). 8 diseños.
import {
  TAU, poly, rr, circle, jag, metal, cyl, radial, shade, gloss, rivets, line, stroke,
  torn, scorch, cracks, wires,
} from './kit.js';

// Lámina térmica dorada (MLI) con arrugas
function foil(g, x, y, w, h) {
  rr(g, x, y, w, h, Math.min(w, h) * 0.1);
  g.fillStyle = metal(g, '#d97706', '#fef3c7', '#78350f', x, y, x + w, y + h);
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(255,251,235,.35)';
  g.lineWidth = 0.03;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const yy = y + (h * (i + 0.5)) / 6;
    g.moveTo(x, yy + 0.04);
    g.lineTo(x + w * 0.4, yy - 0.05);
    g.lineTo(x + w, yy + 0.03);
  }
  g.stroke();
  g.restore();
}

// Celdas de perovskita (negro azulado, conductores finísimos)
function cells(g, pts, cols, rows, lw) {
  poly(g, pts);
  const gr = g.createLinearGradient(-1, -1, 1, 1);
  gr.addColorStop(0, '#1e2a5a');
  gr.addColorStop(0.5, '#070b1f');
  gr.addColorStop(1, '#22306b');
  g.fillStyle = gr;
  g.fill();
  g.save();
  poly(g, pts);
  g.clip();
  g.strokeStyle = 'rgba(165,180,252,.35)';
  g.lineWidth = lw * 0.8;
  g.beginPath();
  for (let i = 1; i < cols; i++) {
    const x = -1 + (2 * i) / cols;
    g.moveTo(x, -1);
    g.lineTo(x, 1);
  }
  for (let j = 1; j < rows; j++) {
    const y = -1 + (2 * j) / rows;
    g.moveTo(-1, y);
    g.lineTo(1, y);
  }
  g.stroke();
  const sh = g.createLinearGradient(-1, -1, 0.3, 1);
  sh.addColorStop(0, 'rgba(255,255,255,.28)');
  sh.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.fillStyle = sh;
  g.fillRect(-1, -1, 2, 2);
  g.restore();
}

export const SATELLITE = {
  // Panel solar de perovskita destrozado, marco doblado y vidrio astillado
  s_panel(g, rnd, lw) {
    g.rotate(-0.2);
    let pts = [-0.95, -0.62, 0.7, -0.62, 0.95, 0.62, -0.95, 0.62];
    pts = torn(rnd, pts, 1, 7, 0.22);
    cells(g, pts, 7, 4, lw);
    cracks(g, rnd, 0.1, -0.05, 1.3, 4, 'rgba(224,231,255,.75)', lw * 1.1, (c) => poly(c, pts));
    scorch(g, 0.75, 0, 0.5, 0.6);
    poly(g, pts);
    stroke(g, '#fbbf24', lw * 1.5);
    // Bisagra arrancada con cable de potencia
    rr(g, -1.02, -0.2, 0.14, 0.4, 0.04);
    g.fillStyle = metal(g, '#d4d4d8', '#ffffff', '#3f3f46', -1.02, -0.2, -0.88, 0.2);
    g.fill();
    wires(g, rnd, -1, 0.1, Math.PI * 0.85, 2, 0.35, 0.05);
  },

  // Reflector de malla desplegable roto: costillas dobladas y malla rasgada
  s_mesh(g, rnd, lw) {
    g.rotate(0.3);
    const ribs = 9;
    const R = 0.95;
    // Malla dorada (con un sector arrancado)
    for (let i = 0; i < ribs; i++) {
      if (i === 6) continue;
      const a0 = -Math.PI + (i / ribs) * Math.PI;
      const a1 = -Math.PI + ((i + 1) / ribs) * Math.PI;
      poly(g, [0, 0.35, Math.cos(a0) * R, Math.sin(a0) * R * 0.8 + 0.35, Math.cos(a1) * R, Math.sin(a1) * R * 0.8 + 0.35]);
      g.fillStyle = i % 2 ? 'rgba(251,191,36,.28)' : 'rgba(217,119,6,.32)';
      g.fill();
    }
    // Retícula de la malla
    g.strokeStyle = 'rgba(254,243,199,.35)';
    g.lineWidth = lw * 0.7;
    for (const k of [0.35, 0.6, 0.85]) {
      g.beginPath();
      g.ellipse(0, 0.35, R * k, R * k * 0.8, 0, Math.PI, Math.PI * 1.65);
      g.stroke();
    }
    // Costillas (una doblada)
    for (let i = 0; i <= ribs; i++) {
      const a = -Math.PI + (i / ribs) * Math.PI;
      const bend = i === 6 ? 0.35 : 0;
      line(g, [0, 0.35, Math.cos(a + bend) * R, Math.sin(a + bend) * R * 0.8 + 0.35], '#e5e7eb', 0.045);
    }
    // Cubo central
    circle(g, 0, 0.35, 0.16);
    g.fillStyle = metal(g, '#9ca3af', '#ffffff', '#374151', -0.16, 0.2, 0.16, 0.5);
    g.fill();
    circle(g, 0, 0.35, 0.16);
    stroke(g, '#fb923c', lw * 1.3);
  },

  // CubeSat 3U fuera de servicio: abollado, un panel arrancado, antena de cinta doblada
  s_cubesat(g, rnd, lw) {
    g.rotate(-0.25);
    // Panel desplegado que queda (el otro fue arrancado)
    cells(g, [0.42, -0.5, 1.0, -0.5, 1.0, 0.5, 0.42, 0.5], 2, 4, lw);
    poly(g, [0.42, -0.5, 1.0, -0.5, 1.0, 0.5, 0.42, 0.5]);
    stroke(g, '#fbbf24', lw * 1.2);
    // Cuerpo 3U (alto)
    rr(g, -0.42, -0.95, 0.84, 1.9, 0.06);
    g.fillStyle = metal(g, '#c7ced8', '#ffffff', '#2b3442');
    g.fill();
    // Tres caras con lámina y una abolladura
    for (let i = 0; i < 3; i++) foil(g, -0.34, -0.87 + i * 0.6, 0.68, 0.5);
    circle(g, -0.05, 0.4, 0.2);
    g.fillStyle = radial(g, 0.02, 0.45, 0.22, [[0, 'rgba(0,0,0,.45)'], [1, 'rgba(0,0,0,0)']]);
    g.fill();
    // Rieles
    g.strokeStyle = '#64748b';
    g.lineWidth = lw * 1.6;
    g.strokeRect(-0.42, -0.95, 0.84, 1.9);
    // Antena de cinta doblada y muñón del panel perdido
    line(g, [-0.42, -0.6, -0.75, -0.7, -0.95, -0.4], '#e5e7eb', 0.035);
    rr(g, -0.5, -0.1, 0.1, 0.3, 0.02);
    g.fillStyle = '#71717a';
    g.fill();
    scorch(g, -0.42, 0.05, 0.4, 0.6);
  },

  // Rueda de reacción desprendida: carcasa partida y rotor a la vista
  s_wheel(g, rnd, lw) {
    // Carcasa (le falta un trozo)
    g.beginPath();
    g.arc(0, 0, 0.96, 0.9, TAU - 0.3);
    g.lineTo(Math.cos(0.9) * 0.6, Math.sin(0.9) * 0.6);
    g.closePath();
    g.fillStyle = metal(g, '#4b5563', '#d1d5db', '#111827');
    g.fill();
    stroke(g, '#fb923c', lw * 1.4);
    // Rotor de volante
    circle(g, 0, 0, 0.66);
    g.fillStyle = metal(g, '#9ca3af', '#f9fafb', '#1f2937', -0.66, -0.66, 0.66, 0.66);
    g.fill();
    g.strokeStyle = 'rgba(17,24,39,.6)';
    g.lineWidth = lw * 1.2;
    for (const r of [0.5, 0.3]) {
      circle(g, 0, 0, r);
      g.stroke();
    }
    // Marcas de equilibrado y eje
    g.fillStyle = '#fbbf24';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      circle(g, Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.03);
      g.fill();
    }
    circle(g, 0, 0, 0.14);
    g.fillStyle = radial(g, -0.03, -0.03, 0.14, [[0, '#fff7ed'], [0.6, '#fb923c'], [1, '#7c2d12']]);
    g.fill();
    // Cables del motor arrancados por la rotura
    wires(g, rnd, 0.62, 0.5, 0.75, 3, 0.4, 0.05);
  },

  // Motor iónico desprendido: rejilla de extracción y tuberías de xenón cortadas
  s_ion(g, rnd, lw) {
    g.rotate(0.35);
    // Cuerpo cilíndrico
    rr(g, -0.62, -0.25, 1.24, 1.1, 0.12);
    g.fillStyle = cyl(g, -0.62, 0.62, '#6b7280', '#f3f4f6', '#111827');
    g.fill();
    // Rejilla de extracción (vista frontal)
    g.beginPath();
    g.ellipse(0, -0.25, 0.62, 0.42, 0, 0, TAU);
    g.fillStyle = '#0b0f1a';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = radial(g, 0, -0.25, 0.6, [[0, 'rgba(125,211,252,.55)'], [1, 'rgba(30,64,175,.15)']]);
    g.fillRect(-0.7, -0.7, 1.4, 0.9);
    g.fillStyle = 'rgba(2,6,23,.85)';
    for (let y = -0.6; y < 0.15; y += 0.1) {
      for (let x = -0.6 + ((y * 10) % 2 ? 0.05 : 0); x < 0.62; x += 0.1) {
        circle(g, x, y, 0.028);
        g.fill();
      }
    }
    g.restore();
    g.beginPath();
    g.ellipse(0, -0.25, 0.62, 0.42, 0, 0, TAU);
    stroke(g, '#fb923c', lw * 1.5);
    // Tuberías de propelente cortadas
    line(g, [0.45, 0.6, 0.85, 0.75, 0.95, 0.95], '#d4d4d8', 0.07);
    line(g, [-0.3, 0.85, -0.45, 1.0], '#d4d4d8', 0.07);
    foil(g, -0.6, 0.15, 0.5, 0.55);
  },

  // Paquete de baterías de estado sólido reventado: celdas sueltas y una hinchada
  s_battery(g, rnd, lw) {
    g.rotate(-0.25);
    let pts = [-0.85, -0.65, 0.85, -0.65, 0.85, 0.65, -0.85, 0.65];
    pts = torn(rnd, pts, 1, 5, 0.18);
    poly(g, pts);
    g.fillStyle = metal(g, '#27272a', '#71717a', '#09090b');
    g.fill();
    // Celdas tipo bolsa
    for (let i = 0; i < 4; i++) {
      const x = -0.75 + i * 0.36;
      const swollen = i === 2;
      rr(g, x, -0.5 - (swollen ? 0.06 : 0), 0.3, 1.0 + (swollen ? 0.12 : 0), swollen ? 0.14 : 0.05);
      g.fillStyle = metal(g, '#a1a1aa', '#f4f4f5', '#3f3f46', x, -0.5, x + 0.3, 0.5);
      g.fill();
      g.fillStyle = 'rgba(251,146,60,.85)';
      g.fillRect(x + 0.05, -0.42, 0.2, 0.05);
    }
    // Indicador de estado
    rr(g, -0.7, 0.42, 0.5, 0.12, 0.03);
    g.fillStyle = '#111827';
    g.fill();
    rr(g, -0.68, 0.44, 0.12, 0.08, 0.02);
    g.fillStyle = '#fbbf24';
    g.fill();
    scorch(g, 0.65, -0.1, 0.55, 0.7);
    wires(g, rnd, 0.82, 0.2, 0.2, 2, 0.35, 0.05);
    poly(g, pts);
    stroke(g, '#fb923c', lw * 1.2);
  },

  // Tarjeta de aviónica rota: chips, pistas doradas, esquina quemada
  s_board(g, rnd, lw) {
    g.rotate(0.15);
    let pts = [-0.92, -0.7, 0.92, -0.7, 0.92, 0.7, -0.92, 0.7];
    pts = torn(rnd, pts, 2, 6, 0.2);
    poly(g, pts);
    g.fillStyle = metal(g, '#14532d', '#22c55e', '#052e16');
    g.fill();
    g.save();
    poly(g, pts);
    g.clip();
    // Pistas
    g.strokeStyle = 'rgba(253,224,71,.6)';
    g.lineWidth = lw;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const y = -0.6 + i * 0.16;
      g.moveTo(-0.92, y);
      g.lineTo(-0.3 + rnd() * 0.3, y);
      g.lineTo(-0.2 + rnd() * 0.3, y + 0.08);
      g.lineTo(0.92, y + 0.08);
    }
    g.stroke();
    // Chips
    for (const [x, y, w, h] of [[-0.6, -0.45, 0.5, 0.4], [0.1, -0.5, 0.35, 0.35], [0.15, 0.1, 0.55, 0.4], [-0.65, 0.15, 0.3, 0.3]]) {
      rr(g, x, y, w, h, 0.03);
      g.fillStyle = metal(g, '#1f2937', '#4b5563', '#030712', x, y, x + w, y + h);
      g.fill();
      g.fillStyle = '#d1d5db';
      for (let k = 0; k < 4; k++) {
        g.fillRect(x - 0.04, y + 0.05 + (k * (h - 0.1)) / 3, 0.04, 0.03);
        g.fillRect(x + w, y + 0.05 + (k * (h - 0.1)) / 3, 0.04, 0.03);
      }
    }
    g.restore();
    scorch(g, 0.8, 0.55, 0.6, 0.85);
    poly(g, pts);
    stroke(g, '#fbbf24', lw * 1.2);
  },

  // Mástil de magnetómetro desplegable doblado, con el sensor en la punta
  s_boom(g, rnd, lw) {
    g.rotate(-0.7);
    // Mástil articulado con una bisagra doblada
    g.lineCap = 'round';
    for (const [w, c] of [[0.13, '#1f2937'], [0.08, '#e5e7eb']]) {
      g.beginPath();
      g.moveTo(-0.95, 0.15);
      g.lineTo(0, 0.15);
      g.lineTo(0.55, -0.35);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
    // Bisagras
    for (const [x, y] of [[-0.45, 0.15], [0, 0.15]]) {
      circle(g, x, y, 0.08);
      g.fillStyle = '#fb923c';
      g.fill();
    }
    // Sensor en la punta
    rr(g, 0.48, -0.62, 0.38, 0.32, 0.06);
    g.fillStyle = metal(g, '#e5e7eb', '#ffffff', '#4b5563', 0.48, -0.62, 0.86, -0.3);
    g.fill();
    foil(g, 0.52, -0.58, 0.3, 0.24);
    // Base arrancada
    rr(g, -1.02, -0.05, 0.16, 0.4, 0.04);
    g.fillStyle = '#52525b';
    g.fill();
    wires(g, rnd, -0.98, 0.3, Math.PI * 0.6, 2, 0.3, 0.045);
  },
};
