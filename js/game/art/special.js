// Categoría ESPECIAL — tecnología punta de 2041, rota pero aún con energía (titanio
// oscuro + brillo cian). 8 diseños.
// 2.0: volumen, biseles, circuitería luminosa, reflejos de vidrio y cristal, tornillería
// de precisión y daños; mismas siluetas y mismos puntos de luz animados.
import {
  TAU, poly, rr, circle, regular, metal, cyl, radial, gloss, line, stroke, halo,
  torn, scorch, cracks, wires,
  slab, bevel, ao, bolt, stencil, spec,
} from './kit.js';
import { recastAll } from './relief.js';

const TI = (g, x0 = -1, y0 = -1, x1 = 1, y1 = 1) => metal(g, '#1e293b', '#64748b', '#020617', x0, y0, x1, y1);

// Pistas de circuito luminosas (cian) recortadas a un trazado
function traces(g, rnd, path, lw, n = 8, a = 0.55) {
  g.save();
  path(g);
  g.clip();
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = (rnd() - 0.5) * 1.8;
    let y = (rnd() - 0.5) * 1.8;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      if (k % 2) x += (rnd() - 0.5) * 0.7;
      else y += (rnd() - 0.5) * 0.7;
      g.lineTo(x, y);
    }
    g.strokeStyle = `rgba(34,211,238,${a * 0.5})`;
    g.lineWidth = lw * 2.4;
    g.stroke();
    g.strokeStyle = `rgba(165,243,252,${a})`;
    g.lineWidth = lw * 0.8;
    g.stroke();
    circle(g, x, y, 0.025);
    g.fillStyle = '#cffafe';
    g.fill();
  }
  g.restore();
}

const ART = {
  // Chip de procesador cuántico partido, con hilos de oro y núcleo aún encendido
  x_qchip(g, rnd, lw) {
    g.rotate(0.3);
    let pts = [-0.85, -0.85, 0.85, -0.85, 0.85, 0.85, -0.85, 0.85];
    pts = torn(rnd, pts, 1, 6, 0.2);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.08, '#01030a');
    P(g);
    g.fillStyle = TI(g);
    g.fill();
    // Sustrato con almohadillas de oro en el perímetro
    g.save();
    P(g);
    g.clip();
    for (let i = 0; i < 12; i++) {
      const t = -0.72 + i * 0.13;
      for (const [x, y] of [[t, -0.78], [-0.78, t], [t, 0.74]]) {
        g.fillStyle = metal(g, '#ca8a04', '#fef08a', '#713f12', x, y, x + 0.06, y + 0.04);
        g.fillRect(x, y, 0.07, 0.04);
      }
    }
    g.restore();
    traces(g, rnd, P, lw, 6, 0.45);
    // Hilos de oro desde el borde al núcleo
    g.strokeStyle = 'rgba(253,224,71,.85)';
    g.lineWidth = lw * 0.9;
    g.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      g.moveTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34);
      g.quadraticCurveTo(Math.cos(a + 0.3) * 0.6, Math.sin(a + 0.3) * 0.6, Math.cos(a) * 0.75, Math.sin(a) * 0.75);
    }
    g.stroke();
    // Criostato del núcleo: anillo pulido
    circle(g, 0, 0, 0.44);
    g.fillStyle = metal(g, '#94a3b8', '#f8fafc', '#1e293b', -0.44, -0.44, 0.44, 0.44);
    g.fill();
    // Matriz de qubits
    rr(g, -0.3, -0.3, 0.6, 0.6, 0.05);
    g.fillStyle = radial(g, 0, 0, 0.45, [[0, '#ecfeff'], [0.35, '#22d3ee'], [1, '#083344']]);
    g.fill();
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const x = -0.24 + c * 0.13;
        const y = -0.24 + r * 0.13;
        g.fillStyle = 'rgba(8,51,68,.8)';
        g.fillRect(x, y, 0.06, 0.06);
        g.fillStyle = 'rgba(236,254,255,.5)';
        g.fillRect(x, y, 0.06, 0.012);
      }
    }
    spec(g, -0.12, -0.15, 0.14, 0.05, 0.6);
    stencil(g, 'Q-128', 0, 0.58, 0.11, '#a5f3fc', 0, 0.6);
    cracks(g, rnd, 0.6, -0.2, 0.9, 3, 'rgba(165,243,252,.65)', lw, P);
    ao(g, P, 0.14, 0.35);
    bevel(g, P, 0.05, 'rgba(165,243,252,.3)');
  },

  // Esquirla de cristal de memoria holográfica con capas grabadas por láser
  x_crystal(g, rnd, lw) {
    const outline = [0, -1, 0.55, -0.3, 0.38, 0.75, -0.1, 0.95, -0.5, 0.35, -0.45, -0.45];
    const O = (c) => poly(c, outline);
    halo(g, '#22d3ee', 0.22, 1.25);
    O(g);
    g.fillStyle = radial(g, -0.15, -0.3, 1.1, [[0, '#ecfeff'], [0.3, '#67e8f9'], [0.75, '#0e7490'], [1, '#083344']]);
    g.fill();
    // Facetas del tallado (cada una con su luz)
    const c0 = [0.02, 0.05];
    const tones = [0.35, 0.05, -0.25, -0.35, 0.1, 0.4];
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      poly(g, [c0[0], c0[1], outline[i * 2], outline[i * 2 + 1], outline[j * 2], outline[j * 2 + 1]]);
      const t = tones[i];
      g.fillStyle = t > 0 ? `rgba(255,255,255,${t * 0.45})` : `rgba(8,51,68,${-t * 0.8})`;
      g.fill();
      line(g, [c0[0], c0[1], outline[i * 2], outline[i * 2 + 1]], 'rgba(236,254,255,.45)', lw * 0.8);
    }
    // Capas de datos grabadas (vóxeles holográficos)
    g.save();
    O(g);
    g.clip();
    g.strokeStyle = 'rgba(236,254,255,.35)';
    g.lineWidth = lw * 0.6;
    for (let y = -0.9; y < 1; y += 0.09) {
      g.beginPath();
      g.moveTo(-0.6, y);
      g.lineTo(0.6, y - 0.2);
      g.stroke();
    }
    g.fillStyle = 'rgba(236,254,255,.7)';
    for (let i = 0; i < 18; i++) {
      circle(g, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 1.6, 0.012 + rnd() * 0.014);
      g.fill();
    }
    g.restore();
    // Cara astillada y destellos
    poly(g, [0.55, -0.3, 0.2, -0.05, 0.38, 0.75]);
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.fill();
    spec(g, -0.2, -0.45, 0.12, 0.3, 0.7, 0.4);
    spec(g, 0.25, 0.3, 0.05, 0.15, 0.5, 0.4);
  },

  // Terminal de comunicación láser con óptica agrietada y cardán torcido
  x_optic(g, rnd, lw) {
    // Cardán (arco) torcido: tubo con canto y reflejo
    for (const [a0, a1] of [[Math.PI * 0.15, Math.PI * 0.95], [Math.PI * 1.05, Math.PI * 1.55]]) {
      for (const [w, c] of [[0.13, '#0f172a'], [0.09, '#94a3b8'], [0.025, 'rgba(255,255,255,.7)']]) {
        g.beginPath();
        g.arc(0, 0.1, 0.92, a0, a1);
        stroke(g, c, w);
      }
    }
    // Pivotes del cardán
    for (const a of [Math.PI * 0.15, Math.PI * 1.55]) bolt(g, Math.cos(a) * 0.92, 0.1 + Math.sin(a) * 0.92, 0.05);
    // Cuerpo del telescopio
    circle(g, 0.05, 0.07, 0.7);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    circle(g, 0, 0, 0.68);
    g.fillStyle = TI(g);
    g.fill();
    // Anillo de enfoque estriado
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      line(g, [Math.cos(a) * 0.6, Math.sin(a) * 0.6, Math.cos(a) * 0.67, Math.sin(a) * 0.67], 'rgba(2,6,23,.7)', lw);
    }
    for (const [r, c] of [[0.55, '#0e7490'], [0.47, '#155e75']]) {
      circle(g, 0, 0, r);
      stroke(g, c, 0.06);
    }
    circle(g, 0, 0, 0.42);
    g.fillStyle = radial(g, -0.12, -0.14, 0.48, [[0, '#ffffff'], [0.2, '#a5f3fc'], [0.65, '#0891b2'], [1, '#042f2e']]);
    g.fill();
    // Reflejos del objetivo (doble arco) y diafragma
    g.save();
    circle(g, 0, 0, 0.42);
    g.clip();
    g.beginPath();
    g.arc(0, 0, 0.3, Math.PI * 1.1, Math.PI * 1.6);
    stroke(g, 'rgba(255,255,255,.55)', lw * 2);
    circle(g, 0.05, 0.05, 0.1);
    g.fillStyle = 'rgba(4,47,46,.6)';
    g.fill();
    g.restore();
    spec(g, -0.18, -0.2, 0.12, 0.06, 0.8);
    cracks(g, rnd, 0.1, -0.05, 0.75, 3, 'rgba(236,254,255,.85)', lw * 0.9, (c) => circle(c, 0, 0, 0.42));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      bolt(g, Math.cos(a) * 0.635, Math.sin(a) * 0.635, 0.022, a);
    }
    bevel(g, (c) => circle(c, 0, 0, 0.68), 0.05, 'rgba(165,243,252,.3)');
    wires(g, rnd, -0.5, 0.5, Math.PI * 0.75, 2, 0.35, 0.045);
  },

  // Célula de fusión compacta: toroide partido con fuga de plasma
  x_fusion(g, rnd, lw) {
    halo(g, '#22d3ee', 0.35, 1.3);
    // Toroide (le falta un sector): sombra, cuerpo y volumen
    g.lineCap = 'butt';
    for (const [w, c] of [[0.46, '#05080f'], [0.38, '#334155']]) {
      g.beginPath();
      g.arc(0, 0, 0.62, 0.5, TAU - 0.35);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, 0.62, 0.5, TAU - 0.35);
    g.strokeStyle = 'rgba(203,213,225,.45)';
    g.lineWidth = 0.1;
    g.stroke();
    g.beginPath();
    g.arc(-0.02, -0.03, 0.6, Math.PI * 0.9, Math.PI * 1.5);
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 0.03;
    g.stroke();
    // Bobinas de confinamiento (cobre con canto)
    for (let i = 0; i < 9; i++) {
      const a = 0.65 + (i / 9) * (TAU - 1.1);
      const pts = [Math.cos(a) * 0.4, Math.sin(a) * 0.4, Math.cos(a) * 0.84, Math.sin(a) * 0.84];
      line(g, pts, '#451a03', 0.1);
      line(g, pts, '#d97706', 0.07);
      line(g, pts, 'rgba(254,243,199,.7)', 0.02);
    }
    // Plasma visible en la rotura (capas de color)
    for (const [w, c] of [[0.3, 'rgba(34,211,238,.45)'], [0.22, '#67e8f9'], [0.08, '#ecfeff']]) {
      g.beginPath();
      g.arc(0, 0, 0.62, -0.35, 0.5);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
    // Filamentos de plasma escapando
    g.strokeStyle = 'rgba(165,243,252,.8)';
    g.lineWidth = lw * 1.2;
    for (let i = 0; i < 4; i++) {
      const a = -0.25 + i * 0.2;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72);
      g.quadraticCurveTo(Math.cos(a + 0.2) * 0.95, Math.sin(a + 0.2) * 0.95, Math.cos(a - 0.1) * 1.05, Math.sin(a - 0.1) * 1.05);
      g.stroke();
    }
    halo(g, '#a5f3fc', 0.9, 0.5, Math.cos(0.08) * 0.62, Math.sin(0.08) * 0.62);
    // Núcleo de control central con tornillos
    circle(g, 0, 0, 0.22);
    g.fillStyle = TI(g, -0.22, -0.22, 0.22, 0.22);
    g.fill();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78;
      bolt(g, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.02, a);
    }
    circle(g, 0, 0, 0.08);
    g.fillStyle = radial(g, -0.02, -0.02, 0.08, [[0, '#ecfeff'], [0.6, '#22d3ee'], [1, '#0e7490']]);
    g.fill();
  },

  // Bobina superconductora rota con escarcha y línea criogénica cortada
  x_coil(g, rnd, lw) {
    g.rotate(-0.35);
    const shell = (c) => rr(c, -0.42, -0.85, 0.84, 1.7, 0.18);
    g.save();
    g.translate(0.06, 0.08);
    shell(g);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    g.restore();
    // Carcasa criostato con aros de refuerzo
    shell(g);
    g.fillStyle = cyl(g, -0.42, 0.42, '#334155', '#94a3b8', '#020617');
    g.fill();
    for (const y of [-0.75, 0.7]) {
      g.fillStyle = cyl(g, -0.42, 0.42, '#475569', '#e2e8f0', '#0f172a');
      g.fillRect(-0.42, y, 0.84, 0.07);
    }
    // Ventana con bobinado de cinta superconductora
    rr(g, -0.3, -0.6, 0.6, 1.2, 0.1);
    g.fillStyle = cyl(g, -0.3, 0.3, '#b45309', '#fde68a', '#451a03');
    g.fill();
    g.strokeStyle = 'rgba(69,26,3,.65)';
    g.lineWidth = lw;
    g.beginPath();
    for (let y = -0.57; y < 0.6; y += 0.05) {
      g.moveTo(-0.3, y);
      g.lineTo(0.3, y + 0.02);
    }
    g.stroke();
    // Vidrio de la ventana con reflejo
    rr(g, -0.3, -0.6, 0.6, 1.2, 0.1);
    gloss(g, -0.3, -0.6, 0.3, 0.3, 0.4);
    rr(g, -0.3, -0.6, 0.6, 1.2, 0.1);
    stroke(g, '#0f172a', lw * 2);
    // Escarcha (cristales y vaho)
    g.fillStyle = 'rgba(236,254,255,.8)';
    for (let i = 0; i < 22; i++) {
      circle(g, (rnd() - 0.5) * 0.8, -0.85 + rnd() * 0.4, 0.015 + rnd() * 0.04);
      g.fill();
    }
    g.strokeStyle = 'rgba(236,254,255,.7)';
    g.lineWidth = lw;
    for (let i = 0; i < 5; i++) {
      const x = -0.3 + rnd() * 0.6;
      const y = -0.8 + rnd() * 0.25;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI;
        g.moveTo(x - Math.cos(a) * 0.05, y - Math.sin(a) * 0.05);
        g.lineTo(x + Math.cos(a) * 0.05, y + Math.sin(a) * 0.05);
      }
      g.stroke();
    }
    stencil(g, '4 K', 0, 0.78, 0.09, '#0f172a', 0, 0.8);
    bevel(g, shell, 0.05, 'rgba(165,243,252,.3)');
    // Línea criogénica cortada con vapor
    for (const [w, c] of [[0.11, '#0f172a'], [0.08, '#cbd5e1'], [0.02, '#ffffff']]) line(g, [0.42, 0.5, 0.75, 0.55, 0.9, 0.8], c, w);
    rr(g, 0.38, 0.44, 0.1, 0.12, 0.02);
    g.fillStyle = '#22d3ee';
    g.fill();
    halo(g, '#e0f2fe', 0.6, 0.35, 0.92, 0.85);
  },

  // Vial de muestras de laboratorio orbital roto, con líquido bioluminiscente
  x_vial(g, rnd, lw) {
    g.rotate(-0.55);
    // Gotas flotando en ingravidez (detrás)
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - 0.5) * 0.7;
      const y = 0.65 + rnd() * 0.35;
      const r = 0.04 + rnd() * 0.05;
      halo(g, '#22d3ee', 0.35, r * 2.6, x, y);
      circle(g, x, y, r);
      g.fillStyle = radial(g, x - r * 0.3, y - r * 0.3, r, [[0, '#ecfeff'], [0.5, '#67e8f9'], [1, '#0e7490']]);
      g.fill();
    }
    // Tapón metálico estriado con etiqueta
    rr(g, -0.32, -0.98, 0.64, 0.3, 0.06);
    g.fillStyle = cyl(g, -0.32, 0.32, '#94a3b8', '#ffffff', '#1e293b');
    g.fill();
    for (let i = 0; i < 9; i++) line(g, [-0.28 + i * 0.07, -0.96, -0.28 + i * 0.07, -0.7], 'rgba(15,23,42,.35)', lw);
    // Vidrio partido (la mitad inferior se rompió)
    let glass = [-0.3, -0.7, 0.3, -0.7, 0.3, 0.55, -0.3, 0.55];
    glass = torn(rnd, glass, 2, 6, 0.2);
    const Gl = (c) => poly(c, glass);
    Gl(g);
    g.fillStyle = 'rgba(207,250,254,.2)';
    g.fill();
    // Líquido que queda, con menisco y burbujas
    g.save();
    Gl(g);
    g.clip();
    g.fillStyle = radial(g, 0, 0.2, 0.7, [[0, '#a7f3d0'], [0.5, '#22d3ee'], [1, '#0e7490']]);
    g.fillRect(-0.3, -0.05, 0.6, 0.7);
    g.beginPath();
    g.ellipse(0, -0.05, 0.3, 0.05, 0, 0, TAU);
    g.fillStyle = 'rgba(236,254,255,.5)';
    g.fill();
    g.fillStyle = 'rgba(236,254,255,.6)';
    for (let i = 0; i < 7; i++) {
      circle(g, (rnd() - 0.5) * 0.45, 0.05 + rnd() * 0.45, 0.012 + rnd() * 0.02);
      g.fill();
    }
    // Etiqueta con código de muestra
    rr(g, -0.3, -0.6, 0.6, 0.35, 0.02);
    g.fillStyle = 'rgba(241,245,249,.85)';
    g.fill();
    g.fillStyle = '#0f172a';
    for (let i = 0; i < 10; i++) g.fillRect(-0.24 + i * 0.045, -0.55, 0.012 + (i % 3) * 0.008, 0.12);
    stencil(g, 'BIO-7', 0, -0.33, 0.08, '#0e7490', 0, 0.9);
    g.restore();
    Gl(g);
    gloss(g, -0.3, -0.7, 0.2, 0.5, 0.5);
    line(g, [-0.22, -0.65, -0.22, 0.4], 'rgba(255,255,255,.55)', lw * 1.4);
  },

  // Panel de metamaterial iridiscente agrietado (superficie que desvía la luz)
  x_meta(g, rnd, lw) {
    g.rotate(0.25);
    let pts = [-0.9, -0.7, 0.9, -0.7, 0.9, 0.7, -0.9, 0.7];
    pts = torn(rnd, pts, 2, 6, 0.2);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.07, '#0b1020');
    P(g);
    const gr = g.createLinearGradient(-0.9, -0.7, 0.9, 0.7);
    ['#0e7490', '#22d3ee', '#a78bfa', '#f0abfc', '#22d3ee', '#0e7490'].forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
    g.fillStyle = gr;
    g.fill();
    // Segunda capa de iridiscencia cruzada
    g.save();
    P(g);
    g.clip();
    const g2 = g.createLinearGradient(0.9, -0.7, -0.9, 0.7);
    ['rgba(250,204,21,0)', 'rgba(250,204,21,.25)', 'rgba(52,211,153,.2)', 'rgba(250,204,21,0)'].forEach((c, i, a) => g2.addColorStop(i / (a.length - 1), c));
    g.fillStyle = g2;
    g.fillRect(-1, -1, 2, 2);
    // Nanopatrón de resonadores en anillo partido
    g.lineWidth = lw * 0.9;
    for (let y = -0.6; y < 0.7; y += 0.2) {
      for (let x = -0.8; x < 0.9; x += 0.2) {
        g.beginPath();
        g.arc(x, y, 0.06, 0.3, TAU - 0.3);
        g.strokeStyle = 'rgba(2,6,23,.5)';
        g.stroke();
        g.beginPath();
        g.arc(x - 0.01, y - 0.01, 0.06, Math.PI, Math.PI * 1.5);
        g.strokeStyle = 'rgba(255,255,255,.35)';
        g.stroke();
      }
    }
    g.restore();
    // Marco de titanio en dos esquinas
    for (const [x, y, sx, sy] of [[-0.9, -0.7, 1, 1], [-0.9, 0.7, 1, -1]]) {
      poly(g, [x, y, x + 0.4 * sx, y, x + 0.4 * sx, y + 0.08 * sy, x + 0.08 * sx, y + 0.08 * sy, x + 0.08 * sx, y + 0.4 * sy, x, y + 0.4 * sy]);
      g.fillStyle = TI(g);
      g.fill();
      bolt(g, x + 0.04 * sx, y + 0.04 * sy, 0.025);
    }
    cracks(g, rnd, 0.2, 0.1, 1.2, 5, 'rgba(255,255,255,.75)', lw, P);
    spec(g, -0.35, -0.3, 0.4, 0.1, 0.45);
    ao(g, P, 0.14, 0.25);
    bevel(g, P, 0.05, 'rgba(255,255,255,.35)');
  },

  // Nodo de red de microsatélites (enjambre) con antenas de fase y núcleo latente
  x_node(g, rnd, lw) {
    const hex = regular(6, 0.78, 0);
    const H = (c) => poly(c, hex);
    // Brazos de antena (uno arrancado) con sus emisores
    for (let i = 0; i < 6; i++) {
      if (i === 4) continue;
      const a = (i / 6) * TAU;
      const pts = [Math.cos(a) * 0.78, Math.sin(a) * 0.78, Math.cos(a) * 1.0, Math.sin(a) * 1.0];
      line(g, pts, '#0f172a', 0.08);
      line(g, pts, '#94a3b8', 0.05);
      line(g, pts, 'rgba(255,255,255,.6)', 0.015);
      halo(g, '#22d3ee', 0.4, 0.14, Math.cos(a), Math.sin(a));
      circle(g, Math.cos(a), Math.sin(a), 0.055);
      g.fillStyle = radial(g, Math.cos(a) - 0.015, Math.sin(a) - 0.015, 0.055, [[0, '#ecfeff'], [0.6, '#22d3ee'], [1, '#0e7490']]);
      g.fill();
    }
    // Muñón del brazo arrancado
    const a4 = (4 / 6) * TAU;
    wires(g, rnd, Math.cos(a4) * 0.78, Math.sin(a4) * 0.78, a4, 2, 0.25, 0.04);
    slab(g, hex, 0.09, '#01030a');
    H(g);
    g.fillStyle = TI(g);
    g.fill();
    // Seis placas biseladas alrededor del núcleo
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * TAU;
      const a1 = ((i + 1) / 6) * TAU;
      const tri = [Math.cos(a0) * 0.7, Math.sin(a0) * 0.7, Math.cos(a1) * 0.7, Math.sin(a1) * 0.7, Math.cos(a1) * 0.32, Math.sin(a1) * 0.32, Math.cos(a0) * 0.32, Math.sin(a0) * 0.32];
      const am = (a0 + a1) / 2;
      const k = 0.5 - 0.5 * Math.cos(am + Math.PI * 0.75);
      poly(g, tri);
      g.fillStyle = `rgba(${Math.round(60 + k * 90)},${Math.round(75 + k * 100)},${Math.round(95 + k * 110)},.45)`;
      g.fill();
      poly(g, tri);
      g.strokeStyle = 'rgba(2,6,23,.7)';
      g.lineWidth = lw * 1.2;
      g.stroke();
    }
    // Celdas de fase (antenas planas) con brillo
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6;
      const x = Math.cos(a) * 0.5;
      const y = Math.sin(a) * 0.5;
      circle(g, x, y, 0.12);
      g.fillStyle = radial(g, x - 0.03, y - 0.03, 0.13, [[0, 'rgba(165,243,252,.7)'], [0.6, 'rgba(34,211,238,.35)'], [1, 'rgba(8,51,68,.6)']]);
      g.fill();
      for (const r of [0.08, 0.04]) {
        circle(g, x, y, r);
        g.strokeStyle = 'rgba(8,51,68,.7)';
        g.lineWidth = lw * 0.7;
        g.stroke();
      }
    }
    // Núcleo
    circle(g, 0, 0, 0.29);
    g.fillStyle = metal(g, '#94a3b8', '#f8fafc', '#1e293b', -0.29, -0.29, 0.29, 0.29);
    g.fill();
    circle(g, 0, 0, 0.24);
    g.fillStyle = radial(g, -0.05, -0.05, 0.28, [[0, '#ecfeff'], [0.4, '#22d3ee'], [1, '#083344']]);
    g.fill();
    spec(g, -0.08, -0.09, 0.08, 0.04, 0.7);
    scorch(g, Math.cos(a4) * 0.7, Math.sin(a4) * 0.7, 0.5, 0.8);
    bevel(g, H, 0.05, 'rgba(165,243,252,.3)');
  },
};

// Lo que se les rompió (relief.js: wound, bite, crack…)
const GLASS = 'rgba(214,250,255,.6)';
const HURT = {
  x_qchip(a) { a.bite(-0.72, 0.62, 0.24, 0.2, 0.4, { bars: 0 }); a.wound(0.46, -0.4, 0.14, 0.1, 0.5, { bars: 0 }); a.crack(-0.5, 0.44, -0.9, 6, 0.09); },
  x_crystal(a) { a.bite(0.5, -0.24, 0.17, 0.24, 0, { bars: 0, c: '#0b5566', lip: GLASS }); a.bite(-0.36, 0.72, 0.17, 0.18, 0, { bars: 0, c: '#0b5566', lip: GLASS }); a.crack(0.3, -0.1, 2.4, 6, 0.1, GLASS); a.crack(-0.1, -0.4, 1.3, 5, 0.1, GLASS); a.bits([0.8, -0.3, 0.09, '#2aa5b8'], [-0.6, 0.86, 0.07, '#2aa5b8']); },
  x_optic(a) { a.bite(0.46, -0.58, 0.2, 0.17, 0.7, { bars: 0 }); a.crack(0.3, -0.4, 2.2, 5, 0.09, GLASS); a.shot(-0.5, 0.36, 0.034); },
  x_fusion(a) { a.bite(-0.56, 0.6, 0.24, 0.17, 0.8, { bars: 0, hot: '90,210,240' }); a.wound(-0.3, -0.66, 0.14, 0.08, 2.7, { bars: 0 }); a.crack(-0.4, 0.4, -1, 4, 0.08); },
  x_coil(a) { a.bite(0.36, -0.7, 0.16, 0.16, 0, { bars: 0 }); a.wound(-0.02, 0.24, 0.17, 0.11, 0.3, { bars: 0, c: '#5a3a1c' }); a.crack(-0.3, 0.5, -1.2, 5, 0.09); },
  x_vial(a) { a.bite(-0.32, -0.2, 0.12, 0.14, 0, { bars: 0, c: '#14606a', lip: GLASS }); a.crack(-0.2, -0.1, 0.9, 5, 0.08, GLASS); a.crack(0.1, 0.1, 2.4, 4, 0.08, GLASS); },
  x_meta(a) { a.bite(-0.8, 0.5, 0.2, 0.2, 0, { bars: 0, k: 1.5 }); a.wound(0.05, -0.12, 0.17, 0.12, 0.6, { bars: 0, k: 1.5 }); a.crack(-0.1, -0.2, 3.4, 5, 0.09, GLASS); },
  x_node(a) { a.bite(0.5, 0.5, 0.24, 0.2, 0.7, { hot: '90,210,240' }); a.wound(-0.42, -0.3, 0.13, 0.09, 0.4, { bars: 1 }); a.crack(0.3, 0.36, -2.4, 4, 0.08); },
};
export const SPECIAL = recastAll(ART, 401, { art: [0.45, 0.8, 0.16], hurt: HURT, rim: [60, 214, 238], edge: 0.42 }, '#22d3ee', 0.16); // art: metal, pulido y relieve del dibujo
