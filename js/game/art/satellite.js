// Categoría SATÉLITE — restos de satélites modernos (lámina MLI dorada, acentos ámbar). 10 diseños.
// 2.0: volumen (grosor y sombra de contacto), biseles, tornillería, componentes electrónicos,
// rotulación y desgaste; mismas siluetas y mismos puntos de luz animados que antes.
import {
  TAU, poly, rr, circle, metal, cyl, radial, line, stroke,
  torn, scorch, cracks, wires,
  slab, bevel, ao, scratches, bolt, hole, freshEdge, stencil, spec, stripes,
} from './kit.js';

// Lámina térmica dorada (MLI) con arrugas y facetas
function foil(g, x, y, w, h, rnd) {
  rr(g, x, y, w, h, Math.min(w, h) * 0.1);
  g.fillStyle = metal(g, '#d97706', '#fef3c7', '#78350f', x, y, x + w, y + h);
  g.fill();
  g.save();
  g.clip();
  // facetas de la arruga
  for (let i = 0; i < 5; i++) {
    const fx = x + w * (rnd ? rnd() : (i * 0.37) % 1);
    const fy = y + h * (rnd ? rnd() : (i * 0.61) % 1);
    poly(g, [fx, fy, fx + w * 0.35, fy + h * 0.1, fx + w * 0.1, fy + h * 0.35]);
    g.fillStyle = i % 2 ? 'rgba(255,251,235,.22)' : 'rgba(69,26,3,.25)';
    g.fill();
  }
  g.strokeStyle = 'rgba(255,251,235,.4)';
  g.lineWidth = Math.min(w, h) * 0.05;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const yy = y + (h * (i + 0.5)) / 6;
    g.moveTo(x, yy + h * 0.06);
    g.lineTo(x + w * 0.4, yy - h * 0.07);
    g.lineTo(x + w, yy + h * 0.04);
  }
  g.stroke();
  g.restore();
}

// Celdas de perovskita (negro azulado, buses plateados y vidrio protector)
function cells(g, pts, cols, rows, lw) {
  poly(g, pts);
  const gr = g.createLinearGradient(-1, -1, 1, 1);
  gr.addColorStop(0, '#24357a');
  gr.addColorStop(0.5, '#070b1f');
  gr.addColorStop(1, '#2a3a85');
  g.fillStyle = gr;
  g.fill();
  g.save();
  poly(g, pts);
  g.clip();
  // dedos conductores finísimos dentro de cada celda
  g.strokeStyle = 'rgba(165,180,252,.16)';
  g.lineWidth = lw * 0.5;
  g.beginPath();
  for (let i = 0; i < cols * 6; i++) {
    const x = -1 + (2 * i) / (cols * 6);
    g.moveTo(x, -1);
    g.lineTo(x, 1);
  }
  g.stroke();
  // separación entre celdas (oscura) y buses (plata)
  g.lineWidth = lw * 1.4;
  g.strokeStyle = 'rgba(2,6,23,.8)';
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
  g.strokeStyle = 'rgba(203,213,225,.45)';
  g.lineWidth = lw * 0.7;
  g.beginPath();
  for (let j = 0; j < rows; j++) {
    const y = -1 + (2 * (j + 0.5)) / rows;
    g.moveTo(-1, y);
    g.lineTo(1, y);
  }
  g.stroke();
  // vidrio protector: reflejo amplio y destello
  const sh = g.createLinearGradient(-1, -1, 0.3, 1);
  sh.addColorStop(0, 'rgba(255,255,255,.32)');
  sh.addColorStop(0.45, 'rgba(255,255,255,0)');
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
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.07, '#1c1305');
    cells(g, pts, 7, 4, lw);
    // Celdas desprendidas: sustrato de kapton a la vista
    g.save();
    P(g);
    g.clip();
    poly(g, [0.45, -0.62, 0.95, -0.62, 0.95, 0.05, 0.6, -0.05]);
    g.fillStyle = metal(g, '#b45309', '#fcd34d', '#451a03', 0.45, -0.62, 0.95, 0.05);
    g.fill();
    g.restore();
    cracks(g, rnd, 0.1, -0.05, 1.3, 5, 'rgba(224,231,255,.8)', lw * 1.1, P);
    // Esquirlas de vidrio que brillan
    for (let i = 0; i < 4; i++) spec(g, -0.1 + rnd() * 0.6, -0.4 + rnd() * 0.8, 0.07, 0.03, 0.7);
    scorch(g, 0.75, 0, 0.5, 0.6);
    ao(g, P, 0.14, 0.3);
    // Marco de aluminio anodizado (ámbar) con bisel
    P(g);
    stroke(g, '#78350f', lw * 3.2);
    P(g);
    stroke(g, '#fbbf24', lw * 1.6);
    g.save();
    g.translate(-lw * 0.6, -lw * 0.6);
    P(g);
    stroke(g, 'rgba(254,243,199,.6)', lw * 0.6);
    g.restore();
    stencil(g, 'PV-07', -0.62, 0.48, 0.11, '#fde68a', 0, 0.6);
    // Bisagra arrancada con cable de potencia
    rr(g, -1.04, -0.22, 0.16, 0.44, 0.04);
    g.fillStyle = cyl(g, -1.04, -0.88, '#a1a1aa', '#ffffff', '#27272a');
    g.fill();
    bolt(g, -0.96, -0.12, 0.035);
    bolt(g, -0.96, 0.12, 0.035);
    wires(g, rnd, -1, 0.1, Math.PI * 0.85, 2, 0.35, 0.05);
  },

  // Reflector de malla desplegable roto: costillas dobladas y malla rasgada
  s_mesh(g, rnd, lw) {
    g.rotate(0.3);
    const ribs = 9;
    const R = 0.95;
    const cy = 0.35;
    const P = (a) => [Math.cos(a) * R, Math.sin(a) * R * 0.8 + cy];
    // Sombra de la parábola
    g.save();
    g.translate(0.05, 0.07);
    g.beginPath();
    g.ellipse(0, cy, R, R * 0.8, 0, Math.PI, TAU);
    g.closePath();
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fill();
    g.restore();
    // Malla dorada: cada sector con su degradado (concavidad) y tejido fino
    for (let i = 0; i < ribs; i++) {
      const a0 = -Math.PI + (i / ribs) * Math.PI;
      const a1 = -Math.PI + ((i + 1) / ribs) * Math.PI;
      const [x0, y0] = P(a0);
      const [x1, y1] = P(a1);
      if (i === 6) {
        // sector arrancado: jirones colgando
        poly(g, [0, cy, x0 * 0.45, y0 * 0.45 + cy * 0.55, x0 * 0.5 + 0.05, y0 * 0.55 + cy * 0.45 + 0.08]);
        g.fillStyle = 'rgba(217,119,6,.45)';
        g.fill();
        continue;
      }
      const tri = [0, cy, x0, y0, x1, y1];
      poly(g, tri);
      const gr = g.createLinearGradient(0, cy, (x0 + x1) / 2, (y0 + y1) / 2);
      gr.addColorStop(0, i % 2 ? 'rgba(146,64,14,.55)' : 'rgba(120,53,15,.55)');
      gr.addColorStop(1, i % 2 ? 'rgba(253,230,138,.5)' : 'rgba(251,191,36,.45)');
      g.fillStyle = gr;
      g.fill();
      g.save();
      poly(g, tri);
      g.clip();
      g.strokeStyle = 'rgba(254,243,199,.18)';
      g.lineWidth = lw * 0.5;
      g.beginPath();
      for (let k = -1; k <= 1; k += 0.08) {
        g.moveTo(k, -1);
        g.lineTo(k + 0.6, 1);
        g.moveTo(k, -1);
        g.lineTo(k - 0.6, 1);
      }
      g.stroke();
      g.restore();
    }
    // Retícula de tensores
    g.strokeStyle = 'rgba(254,243,199,.4)';
    g.lineWidth = lw * 0.8;
    for (const k of [0.35, 0.6, 0.85]) {
      g.beginPath();
      g.ellipse(0, cy, R * k, R * k * 0.8, 0, Math.PI, Math.PI * 1.65);
      g.stroke();
    }
    // Costillas de grafito (una doblada): canto oscuro, cuerpo claro y reflejo
    for (let i = 0; i <= ribs; i++) {
      const a = -Math.PI + (i / ribs) * Math.PI;
      const bend = i === 6 ? 0.35 : 0;
      const [x, y] = P(a + bend);
      const mx = x * 0.55;
      const my = (y - cy) * 0.55 + cy + (i === 6 ? -0.05 : 0);
      g.lineCap = 'round';
      for (const [w, c] of [[0.07, '#1f2937'], [0.045, '#e5e7eb'], [0.015, '#ffffff']]) {
        g.beginPath();
        g.moveTo(0, cy);
        g.quadraticCurveTo(mx, my, x, y);
        g.strokeStyle = c;
        g.lineWidth = w;
        g.stroke();
      }
      circle(g, x, y, 0.035);
      g.fillStyle = '#fb923c';
      g.fill();
    }
    // Bocina de alimentación y puntales del subreflector
    line(g, [0, cy, -0.25, -0.15], '#9ca3af', 0.03);
    line(g, [0, cy, 0.25, -0.15], '#9ca3af', 0.03);
    g.beginPath();
    g.ellipse(0, -0.16, 0.14, 0.05, 0, 0, TAU);
    g.fillStyle = metal(g, '#78716c', '#d6d3d1', '#1c1917', -0.14, -0.21, 0.14, -0.11);
    g.fill();
    // Cubo central con motor de despliegue
    circle(g, 0.03, cy + 0.04, 0.18);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    circle(g, 0, cy, 0.17);
    g.fillStyle = metal(g, '#9ca3af', '#ffffff', '#374151', -0.17, cy - 0.17, 0.17, cy + 0.17);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      bolt(g, Math.cos(a) * 0.11, cy + Math.sin(a) * 0.11, 0.022, a);
    }
    circle(g, 0, cy, 0.17);
    stroke(g, '#fb923c', lw * 1.4);
  },

  // CubeSat 3U fuera de servicio: abollado, un panel arrancado, antena de cinta doblada
  s_cubesat(g, rnd, lw) {
    g.rotate(-0.25);
    const body = (c) => rr(c, -0.42, -0.95, 0.84, 1.9, 0.06);
    // Panel desplegado que queda (el otro fue arrancado)
    const wing = [0.42, -0.5, 1.0, -0.5, 1.0, 0.5, 0.42, 0.5];
    slab(g, wing, 0.05, '#1c1305');
    cells(g, wing, 2, 4, lw);
    poly(g, wing);
    stroke(g, '#fbbf24', lw * 1.3);
    // Sombra del cuerpo
    g.save();
    g.translate(0.07, 0.09);
    body(g);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    // Cuerpo 3U de aluminio
    body(g);
    g.fillStyle = metal(g, '#c7ced8', '#ffffff', '#2b3442');
    g.fill();
    // Tres caras: lámina dorada en dos, celdas en la del medio
    foil(g, -0.34, -0.87, 0.68, 0.5, rnd);
    cells(g, [-0.34, -0.27, 0.34, -0.27, 0.34, 0.23, -0.34, 0.23], 2, 2, lw);
    foil(g, -0.34, 0.33, 0.68, 0.5, rnd);
    // Abolladura con su luz y su sombra
    circle(g, -0.05, 0.55, 0.22);
    g.fillStyle = radial(g, 0.03, 0.62, 0.24, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]);
    g.fill();
    g.beginPath();
    g.arc(-0.05, 0.55, 0.2, Math.PI * 0.1, Math.PI * 0.8);
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = lw;
    g.stroke();
    // Rieles de esquina anodizados y tornillos de las tapas
    for (const x of [-0.42, 0.34]) {
      rr(g, x, -0.95, 0.08, 1.9, 0.02);
      g.fillStyle = cyl(g, x, x + 0.08, '#64748b', '#e2e8f0', '#0f172a');
      g.fill();
    }
    for (const y of [-0.9, -0.3, 0.3, 0.9]) {
      bolt(g, -0.38, y, 0.025);
      bolt(g, 0.38, y, 0.025);
    }
    // Sensor solar y conector de servicio
    rr(g, -0.12, -0.99, 0.24, 0.08, 0.02);
    g.fillStyle = '#111827';
    g.fill();
    circle(g, 0, -0.95, 0.025);
    g.fillStyle = '#60a5fa';
    g.fill();
    stencil(g, 'CUBE-3U', 0, 0.27, 0.08, '#1e293b', 0, 0.7);
    // Antena de cinta doblada y muñón del panel perdido
    line(g, [-0.42, -0.6, -0.75, -0.7, -0.95, -0.4], '#9ca3af', 0.05);
    line(g, [-0.42, -0.6, -0.75, -0.7, -0.95, -0.4], '#f8fafc', 0.02);
    rr(g, -0.52, -0.12, 0.12, 0.32, 0.02);
    g.fillStyle = cyl(g, -0.52, -0.4, '#52525b', '#a1a1aa', '#18181b');
    g.fill();
    wires(g, rnd, -0.5, 0.1, Math.PI * 0.9, 2, 0.25, 0.04);
    scorch(g, -0.42, 0.05, 0.4, 0.6);
    bevel(g, body, 0.05, 'rgba(255,255,255,.3)');
    scratches(g, rnd, 6, body, lw, 0.25);
  },

  // Rueda de reacción desprendida: carcasa partida y rotor a la vista
  s_wheel(g, rnd, lw) {
    const shell = (c) => {
      c.beginPath();
      c.arc(0, 0, 0.96, 0.9, TAU - 0.3);
      c.lineTo(Math.cos(0.9) * 0.6, Math.sin(0.9) * 0.6);
      c.closePath();
    };
    // Sombra y grosor de la carcasa
    g.save();
    g.translate(0.06, 0.08);
    shell(g);
    g.fillStyle = '#0a0d14';
    g.fill();
    g.restore();
    shell(g);
    g.fillStyle = metal(g, '#4b5563', '#d1d5db', '#111827');
    g.fill();
    // Mecanizado concéntrico de la tapa
    g.save();
    shell(g);
    g.clip();
    for (let r = 0.7; r < 0.96; r += 0.05) {
      circle(g, 0, 0, r);
      g.strokeStyle = `rgba(255,255,255,${0.05 + (r * 10 % 2) * 0.04})`;
      g.lineWidth = lw * 0.7;
      g.stroke();
    }
    g.restore();
    ao(g, shell, 0.12, 0.35);
    bevel(g, shell, 0.06);
    // Tornillos perimetrales (los de la zona rota faltan)
    for (let i = 0; i < 12; i++) {
      const a = 0.9 + 0.25 + (i / 12) * (TAU - 1.45);
      if (i === 4) {
        hole(g, Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0.03, lw);
        continue;
      }
      bolt(g, Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0.035, a);
    }
    freshEdge(g, [Math.cos(0.9) * 0.96, Math.sin(0.9) * 0.96, Math.cos(0.9) * 0.6, Math.sin(0.9) * 0.6, Math.cos(-0.3) * 0.96, Math.sin(-0.3) * 0.96], 0, 2, lw, 'rgba(255,237,213,.75)');
    shell(g);
    stroke(g, '#fb923c', lw * 1.4);
    // Rotor de volante con radios
    circle(g, 0.03, 0.04, 0.68);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    circle(g, 0, 0, 0.66);
    g.fillStyle = metal(g, '#9ca3af', '#f9fafb', '#1f2937', -0.66, -0.66, 0.66, 0.66);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.2;
      g.save();
      g.rotate(a);
      rr(g, 0.16, -0.06, 0.3, 0.12, 0.04);
      g.fillStyle = 'rgba(15,23,42,.75)';
      g.fill();
      g.restore();
    }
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
    spec(g, -0.28, -0.3, 0.25, 0.08, 0.45);
    // Etiqueta de serie
    rr(g, -0.62, 0.35, 0.36, 0.14, 0.02);
    g.fillStyle = 'rgba(254,243,199,.85)';
    g.fill();
    stencil(g, 'RW-250', -0.44, 0.42, 0.075, '#78350f', 0, 0.9);
    // Cables del motor arrancados por la rotura
    wires(g, rnd, 0.62, 0.5, 0.75, 3, 0.4, 0.05);
  },

  // Motor iónico desprendido: rejilla de extracción y tuberías de xenón cortadas
  s_ion(g, rnd, lw) {
    g.rotate(0.35);
    const body = (c) => rr(c, -0.62, -0.25, 1.24, 1.1, 0.12);
    g.save();
    g.translate(0.06, 0.08);
    body(g);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    // Cuerpo cilíndrico con anillos de imanes
    body(g);
    g.fillStyle = cyl(g, -0.62, 0.62, '#6b7280', '#f3f4f6', '#111827');
    g.fill();
    g.save();
    body(g);
    g.clip();
    for (const y of [0.25, 0.5]) {
      g.fillStyle = cyl(g, -0.62, 0.62, '#374151', '#9ca3af', '#030712');
      g.fillRect(-0.62, y, 1.24, 0.08);
    }
    g.restore();
    bevel(g, body, 0.05, 'rgba(255,255,255,.3)');
    // Lámina térmica alrededor de la base
    foil(g, -0.6, 0.15, 0.5, 0.55, rnd);
    // Rejilla de extracción (vista frontal) con anillo de montaje atornillado
    g.beginPath();
    g.ellipse(0, -0.25, 0.68, 0.47, 0, 0, TAU);
    g.fillStyle = metal(g, '#9ca3af', '#f8fafc', '#1f2937', -0.68, -0.72, 0.68, 0.22);
    g.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      bolt(g, Math.cos(a) * 0.645, -0.25 + Math.sin(a) * 0.445, 0.022, a);
    }
    g.beginPath();
    g.ellipse(0, -0.25, 0.6, 0.41, 0, 0, TAU);
    g.fillStyle = '#0b0f1a';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = radial(g, 0, -0.25, 0.6, [[0, 'rgba(125,211,252,.6)'], [0.7, 'rgba(37,99,235,.25)'], [1, 'rgba(30,64,175,.1)']]);
    g.fillRect(-0.7, -0.7, 1.4, 0.9);
    g.fillStyle = 'rgba(2,6,23,.85)';
    for (let y = -0.6; y < 0.15; y += 0.09) {
      for (let x = -0.6 + (Math.round(y * 11) % 2 ? 0.045 : 0); x < 0.62; x += 0.09) {
        circle(g, x, y, 0.026);
        g.fill();
      }
    }
    // erosión de la rejilla por el uso (zona más brillante)
    spec(g, -0.18, -0.38, 0.22, 0.1, 0.35);
    g.restore();
    g.beginPath();
    g.ellipse(0, -0.25, 0.68, 0.47, 0, 0, TAU);
    stroke(g, '#fb923c', lw * 1.5);
    // Neutralizador (cátodo) al costado
    rr(g, 0.5, 0.05, 0.16, 0.3, 0.05);
    g.fillStyle = cyl(g, 0.5, 0.66, '#78716c', '#e7e5e4', '#1c1917');
    g.fill();
    circle(g, 0.58, 0.05, 0.04);
    g.fillStyle = '#7dd3fc';
    g.fill();
    // Tuberías de propelente cortadas, con racores
    for (const pts of [[0.45, 0.6, 0.85, 0.75, 0.95, 0.95], [-0.3, 0.85, -0.45, 1.0]]) {
      line(g, pts, '#3f3f46', 0.09);
      line(g, pts, '#d4d4d8', 0.06);
      line(g, pts, 'rgba(255,255,255,.7)', 0.018);
      const n = pts.length;
      circle(g, pts[n - 2], pts[n - 1], 0.05);
      g.fillStyle = '#05070c';
      g.fill();
    }
    rr(g, 0.4, 0.55, 0.12, 0.1, 0.02);
    g.fillStyle = '#fbbf24';
    g.fill();
    stencil(g, 'Xe', -0.35, 0.6, 0.12, '#fef3c7', 0, 0.7);
  },

  // Paquete de baterías de estado sólido reventado: celdas sueltas y una hinchada
  s_battery(g, rnd, lw) {
    g.rotate(-0.25);
    let pts = [-0.85, -0.65, 0.85, -0.65, 0.85, 0.65, -0.85, 0.65];
    pts = torn(rnd, pts, 1, 5, 0.18);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.1, '#050506');
    P(g);
    g.fillStyle = metal(g, '#27272a', '#71717a', '#09090b');
    g.fill();
    ao(g, P, 0.16, 0.45);
    // Celdas tipo bolsa con su brillo de laminado
    for (let i = 0; i < 4; i++) {
      const x = -0.75 + i * 0.36;
      const swollen = i === 2;
      const cell = (c) => rr(c, x, -0.5 - (swollen ? 0.06 : 0), 0.3, 1.0 + (swollen ? 0.12 : 0), swollen ? 0.14 : 0.05);
      g.save();
      g.translate(0.025, 0.035);
      cell(g);
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.fill();
      g.restore();
      cell(g);
      g.fillStyle = cyl(g, x, x + 0.3, '#8b8b94', '#f4f4f5', '#2c2c31');
      g.fill();
      if (swollen) {
        spec(g, x + 0.12, -0.05, 0.08, 0.35, 0.5, 0);
        cracks(g, rnd, x + 0.15, 0.2, 0.4, 2, 'rgba(24,24,27,.7)', lw, cell);
      }
      // pestañas y bus de cobre
      g.fillStyle = metal(g, '#ea580c', '#fdba74', '#7c2d12', x, -0.46, x + 0.3, -0.38);
      g.fillRect(x + 0.05, -0.44, 0.2, 0.06);
      stencil(g, `${i + 1}`, x + 0.15, 0.3, 0.1, '#3f3f46', 0, 0.7);
    }
    line(g, [-0.7, -0.41, 0.55, -0.41], '#c2410c', 0.035);
    // Etiqueta de aviso y LED de estado
    rr(g, -0.72, 0.4, 0.62, 0.16, 0.03);
    g.fillStyle = '#111827';
    g.fill();
    stripes(g, -0.7, 0.42, 0.16, 0.12, '#fbbf24', '#111827', 0.05);
    stencil(g, 'Li-SS 48V', -0.3, 0.48, 0.075, '#fde68a', 0, 0.85);
    rr(g, 0.4, 0.45, 0.12, 0.08, 0.02);
    g.fillStyle = '#fbbf24';
    g.fill();
    scorch(g, 0.65, -0.1, 0.55, 0.75);
    wires(g, rnd, 0.82, 0.2, 0.2, 2, 0.35, 0.05);
    bevel(g, P, 0.05, 'rgba(255,255,255,.25)');
    freshEdge(g, pts, 1, 6, lw, 'rgba(253,186,116,.7)');
    P(g);
    stroke(g, '#fb923c', lw * 1.3);
  },

  // Tarjeta de aviónica rota: chips, componentes, pistas doradas, esquina quemada
  s_board(g, rnd, lw) {
    g.rotate(0.15);
    let pts = [-0.92, -0.7, 0.92, -0.7, 0.92, 0.7, -0.92, 0.7];
    pts = torn(rnd, pts, 2, 6, 0.2);
    const P = (c) => poly(c, pts);
    // Canto de fibra de vidrio (capas)
    slab(g, pts, 0.06, '#a3a368');
    P(g);
    g.fillStyle = metal(g, '#166534', '#22c55e', '#052e16');
    g.fill();
    g.save();
    P(g);
    g.clip();
    // Pistas con sus vías
    g.strokeStyle = 'rgba(253,224,71,.6)';
    g.lineWidth = lw;
    g.beginPath();
    const vias = [];
    for (let i = 0; i < 9; i++) {
      const y = -0.62 + i * 0.15;
      const xa = -0.3 + rnd() * 0.3;
      g.moveTo(-0.92, y);
      g.lineTo(xa, y);
      g.lineTo(xa + 0.08, y + 0.08);
      g.lineTo(0.92, y + 0.08);
      vias.push(xa + 0.3 + rnd() * 0.3, y + 0.08);
    }
    g.stroke();
    for (let i = 0; i < vias.length; i += 2) {
      circle(g, vias[i], vias[i + 1], 0.03);
      g.fillStyle = '#facc15';
      g.fill();
      circle(g, vias[i], vias[i + 1], 0.012);
      g.fillStyle = '#052e16';
      g.fill();
    }
    // Chips con patillas, marcas y punto de orientación
    for (const [x, y, w, h, t] of [[-0.6, -0.45, 0.5, 0.4, 'FPGA'], [0.1, -0.5, 0.35, 0.35, 'RAD'], [0.15, 0.1, 0.55, 0.4, 'CPU'], [-0.65, 0.15, 0.3, 0.3, 'IMU']]) {
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(x + 0.03, y + 0.04, w, h);
      g.fillStyle = '#d1d5db';
      for (let k = 0; k < 5; k++) {
        const yy = y + 0.04 + (k * (h - 0.08)) / 4;
        g.fillRect(x - 0.045, yy, 0.05, 0.025);
        g.fillRect(x + w - 0.005, yy, 0.05, 0.025);
      }
      rr(g, x, y, w, h, 0.03);
      g.fillStyle = metal(g, '#1f2937', '#4b5563', '#030712', x, y, x + w, y + h);
      g.fill();
      line(g, [x + 0.02, y + h - 0.02, x + 0.02, y + 0.02, x + w - 0.02, y + 0.02], 'rgba(255,255,255,.22)', lw * 0.8);
      circle(g, x + 0.06, y + 0.06, 0.02);
      g.fillStyle = 'rgba(255,255,255,.4)';
      g.fill();
      stencil(g, t, x + w / 2, y + h / 2, Math.min(w, h) * 0.28, '#9ca3af', 0, 0.8);
    }
    // Componentes pequeños (resistencias y condensadores)
    for (let i = 0; i < 10; i++) {
      const x = -0.85 + rnd() * 1.6;
      const y = -0.65 + rnd() * 1.25;
      g.fillStyle = i % 3 ? '#1c1917' : '#a16207';
      g.fillRect(x, y, 0.08, 0.04);
      g.fillStyle = '#e5e7eb';
      g.fillRect(x, y, 0.015, 0.04);
      g.fillRect(x + 0.065, y, 0.015, 0.04);
    }
    // Conector de borde con pines dorados
    g.fillStyle = '#111827';
    g.fillRect(-0.92, 0.5, 0.75, 0.2);
    for (let i = 0; i < 10; i++) {
      g.fillStyle = metal(g, '#ca8a04', '#fef08a', '#713f12', -0.9 + i * 0.07, 0.52, -0.87 + i * 0.07, 0.68);
      g.fillRect(-0.89 + i * 0.07, 0.53, 0.035, 0.14);
    }
    // Barniz de la máscara: reflejo
    const sh = g.createLinearGradient(-0.9, -0.7, 0.2, 0.4);
    sh.addColorStop(0, 'rgba(255,255,255,.18)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = sh;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
    stencil(g, 'AVX-12 REV C', -0.05, -0.04, 0.075, '#f0fdf4', 0, 0.55);
    // Esquina quemada y quebrada (fibra carbonizada)
    scorch(g, 0.8, 0.55, 0.6, 0.9);
    cracks(g, rnd, 0.75, 0.5, 0.6, 3, 'rgba(0,0,0,.6)', lw, P);
    ao(g, P, 0.12, 0.3);
    freshEdge(g, pts, 2, 7, lw, 'rgba(254,240,138,.6)');
    P(g);
    stroke(g, '#fbbf24', lw * 1.3);
  },

  // Mástil de magnetómetro desplegable doblado, con el sensor en la punta
  s_boom(g, rnd, lw) {
    g.rotate(-0.7);
    const path = (c) => {
      c.beginPath();
      c.moveTo(-0.95, 0.15);
      c.lineTo(0, 0.15);
      c.lineTo(0.55, -0.35);
    };
    // Sombra del mástil
    g.save();
    g.translate(0.05, 0.07);
    path(g);
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 0.13;
    g.lineCap = 'round';
    g.stroke();
    g.restore();
    // Mástil tubular de fibra de vidrio con franjas de sección
    g.lineCap = 'round';
    for (const [w, c] of [[0.14, '#1f2937'], [0.1, '#e5e7eb'], [0.03, 'rgba(255,255,255,.85)']]) {
      path(g);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
    for (const x of [-0.8, -0.65, -0.3, -0.15]) {
      line(g, [x, 0.1, x, 0.2], '#fb923c', 0.035);
    }
    // Cable del sensor enrollado en espiral a lo largo del mástil
    g.strokeStyle = 'rgba(30,41,59,.85)';
    g.lineWidth = lw * 1.2;
    g.beginPath();
    for (let t = 0; t <= 1; t += 0.02) {
      const x = -0.9 + t * 0.9;
      g.lineTo(x, 0.15 + Math.sin(t * 40) * 0.05);
    }
    g.stroke();
    // Bisagras con resorte (una arrancada a medias)
    for (const [x, y] of [[-0.45, 0.15], [0, 0.15]]) {
      circle(g, x + 0.02, y + 0.025, 0.1);
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fill();
      circle(g, x, y, 0.09);
      g.fillStyle = metal(g, '#f97316', '#fed7aa', '#7c2d12', x - 0.09, y - 0.09, x + 0.09, y + 0.09);
      g.fill();
      bolt(g, x, y, 0.035);
    }
    // Sensor en la punta: caja con aletas de disipación y lámina dorada
    g.save();
    g.translate(0.03, 0.04);
    rr(g, 0.48, -0.62, 0.38, 0.32, 0.06);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    rr(g, 0.48, -0.62, 0.38, 0.32, 0.06);
    g.fillStyle = metal(g, '#e5e7eb', '#ffffff', '#4b5563', 0.48, -0.62, 0.86, -0.3);
    g.fill();
    foil(g, 0.52, -0.58, 0.3, 0.24, rnd);
    for (let i = 0; i < 4; i++) line(g, [0.5 + i * 0.1, -0.62, 0.5 + i * 0.1, -0.7], '#9ca3af', 0.025);
    // Base arrancada
    rr(g, -1.04, -0.07, 0.18, 0.44, 0.04);
    g.fillStyle = cyl(g, -1.04, -0.86, '#3f3f46', '#a1a1aa', '#18181b');
    g.fill();
    bolt(g, -0.95, 0.02, 0.03);
    wires(g, rnd, -0.98, 0.3, Math.PI * 0.6, 2, 0.3, 0.045);
  },
  // Antena parabólica de banda Ka arrancada con su cardán (luz en la bocina)
  s_dish(g, rnd, lw) {
    // Brazo del cardán partido
    for (const [w, c] of [[0.13, '#1f2937'], [0.09, '#cbd5e1'], [0.025, 'rgba(255,255,255,.8)']]) line(g, [-0.2, 0.35, -0.55, 0.75, -0.85, 0.72], c, w);
    circle(g, -0.2, 0.35, 0.09);
    g.fillStyle = metal(g, '#f97316', '#fed7aa', '#7c2d12', -0.29, 0.26, -0.11, 0.44);
    g.fill();
    bolt(g, -0.2, 0.35, 0.035);
    rr(g, -0.98, 0.62, 0.16, 0.2, 0.03);
    g.fillStyle = cyl(g, -0.98, -0.82, '#3f3f46', '#a1a1aa', '#18181b');
    g.fill();
    wires(g, rnd, -0.9, 0.8, Math.PI * 0.6, 2, 0.25, 0.04);
    // Reflector visto en escorzo: sombra, dorso y cara cóncava
    const rim = (c) => {
      c.beginPath();
      c.ellipse(0.05, -0.1, 0.78, 0.55, -0.55, 0, TAU);
    };
    g.save();
    g.translate(0.07, 0.09);
    rim(g);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    rim(g);
    g.fillStyle = radial(g, 0.25, 0.1, 0.9, [[0, '#f8fafc'], [0.55, '#cbd5e1'], [1, '#64748b']]);
    g.fill();
    g.save();
    rim(g);
    g.clip();
    // concavidad: sombra en el lado de la luz, brillo en el contrario
    g.fillStyle = radial(g, -0.35, -0.4, 0.7, [[0, 'rgba(15,23,42,.35)'], [1, 'rgba(15,23,42,0)']]);
    g.fillRect(-1, -1, 2, 2);
    // paneles del reflector
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      line(g, [0.05, -0.1, 0.05 + Math.cos(a) * 0.9, -0.1 + Math.sin(a) * 0.9], 'rgba(100,116,139,.45)', lw * 0.8);
    }
    for (const k of [0.35, 0.65]) {
      g.beginPath();
      g.ellipse(0.05, -0.1, 0.78 * k, 0.55 * k, -0.55, 0, TAU);
      g.strokeStyle = 'rgba(100,116,139,.45)';
      g.lineWidth = lw * 0.8;
      g.stroke();
    }
    // abolladura de micrometeorito
    circle(g, 0.4, 0.15, 0.08);
    g.fillStyle = 'rgba(15,23,42,.45)';
    g.fill();
    cracks(g, rnd, 0.4, 0.15, 0.4, 3, 'rgba(15,23,42,.5)', lw);
    g.restore();
    // Aro del reflector (ámbar) con bisel
    rim(g);
    g.strokeStyle = '#78350f';
    g.lineWidth = lw * 3.4;
    g.stroke();
    rim(g);
    g.strokeStyle = '#fbbf24';
    g.lineWidth = lw * 1.6;
    g.stroke();
    // Puntales del subreflector y bocina de alimentación
    for (const a of [0.3, 2.4, 4.4]) {
      const x = 0.05 + Math.cos(a) * 0.55;
      const y = -0.1 + Math.sin(a) * 0.38;
      line(g, [x, y, 0.35, -0.55], '#334155', 0.04);
      line(g, [x, y, 0.35, -0.55], '#e5e7eb', 0.022);
    }
    circle(g, 0.37, -0.53, 0.11);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fill();
    circle(g, 0.35, -0.55, 0.1);
    g.fillStyle = metal(g, '#d4d4d8', '#ffffff', '#3f3f46', 0.25, -0.65, 0.45, -0.45);
    g.fill();
    circle(g, 0.35, -0.55, 0.045);
    g.fillStyle = '#fbbf24';
    g.fill();
    stencil(g, 'Ka-BAND', -0.15, 0.25, 0.08, '#475569', -0.55, 0.7);
    spec(g, 0.2, 0.0, 0.25, 0.1, 0.35);
  },

  // Rastreador estelar: parasol con anillos deflectores, óptica encendida y su electrónica
  s_tracker(g, rnd, lw) {
    // Caja de electrónica (detrás)
    rr(g, -0.92, 0.12, 0.62, 0.62, 0.06);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.translate(0.05, 0.06);
    g.fill();
    g.translate(-0.05, -0.06);
    rr(g, -0.92, 0.12, 0.62, 0.62, 0.06);
    g.fillStyle = metal(g, '#3f3f46', '#a1a1aa', '#09090b', -0.92, 0.12, -0.3, 0.74);
    g.fill();
    foil(g, -0.86, 0.18, 0.5, 0.3, rnd);
    for (const [x, y] of [[-0.86, 0.66], [-0.38, 0.66]]) bolt(g, x, y, 0.03);
    rr(g, -0.84, 0.52, 0.2, 0.08, 0.02);
    g.fillStyle = '#111827';
    g.fill();
    circle(g, -0.8, 0.56, 0.02);
    g.fillStyle = '#22c55e';
    g.fill();
    // Parasol: tubo cónico en perspectiva (boca grande arriba-derecha)
    const shade = (c) => {
      c.beginPath();
      c.moveTo(-0.25, 0.35);
      c.lineTo(0.18, -0.95);
      c.quadraticCurveTo(0.65, -0.95, 0.98, -0.5);
      c.lineTo(0.35, 0.55);
      c.quadraticCurveTo(0.0, 0.6, -0.25, 0.35);
      c.closePath();
    };
    g.save();
    g.translate(0.06, 0.08);
    shade(g);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    shade(g);
    g.fillStyle = metal(g, '#1f2937', '#6b7280', '#030712', -0.25, -0.95, 0.98, 0.55);
    g.fill();
    // Boca del parasol con los anillos deflectores interiores (de grande a chico)
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const cx = 0.58 - t * 0.5;
      const cy = -0.72 + t * 0.82;
      const rx = 0.42 - t * 0.27;
      const ry = 0.22 - t * 0.14;
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0.62, 0, TAU);
      g.fillStyle = k === 0 ? '#020617' : `rgba(2,6,23,${0.5 + t * 0.3})`;
      g.fill();
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0.62, Math.PI * 0.1, Math.PI * 1.1);
      g.strokeStyle = `rgba(148,163,184,${0.55 - t * 0.35})`;
      g.lineWidth = lw;
      g.stroke();
    }
    // Óptica al fondo (centro de la pieza): lente que aún brilla
    circle(g, 0.08, 0.1, 0.1);
    g.fillStyle = radial(g, 0.05, 0.07, 0.1, [[0, '#ffffff'], [0.4, '#7dd3fc'], [1, '#0c4a6e']]);
    g.fill();
    spec(g, 0.05, 0.07, 0.03, 0.02, 0.9);
    // Aro de la boca en ámbar y lámina en el exterior
    g.beginPath();
    g.ellipse(0.58, -0.72, 0.42, 0.22, 0.62, 0, TAU);
    g.strokeStyle = '#78350f';
    g.lineWidth = lw * 3.2;
    g.stroke();
    g.beginPath();
    g.ellipse(0.58, -0.72, 0.42, 0.22, 0.62, 0, TAU);
    g.strokeStyle = '#fbbf24';
    g.lineWidth = lw * 1.5;
    g.stroke();
    // Bandas del tubo y soporte
    for (const t of [0.35, 0.7]) {
      line(g, [-0.25 + t * 0.43, 0.35 - t * 1.3, 0.35 + t * 0.63, 0.55 - t * 1.05], 'rgba(148,163,184,.4)', lw * 1.4);
    }
    rr(g, -0.42, 0.25, 0.3, 0.14, 0.03);
    g.fillStyle = cyl(g, -0.42, -0.12, '#f97316', '#fed7aa', '#7c2d12');
    g.fill();
    bolt(g, -0.27, 0.32, 0.03);
    stencil(g, 'STR-1', 0.42, 0.05, 0.08, '#94a3b8', -0.95, 0.7);
    wires(g, rnd, -0.6, 0.74, Math.PI * 0.55, 2, 0.25, 0.04);
    bevel(g, shade, 0.05, 'rgba(255,255,255,.25)');
  },
};
