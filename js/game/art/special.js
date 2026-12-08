// Categoría ESPECIAL — tecnología punta de 2041, rota pero aún con energía (titanio
// oscuro + brillo cian). 8 diseños.
import {
  TAU, poly, rr, circle, regular, metal, cyl, radial, gloss, rivets, line, stroke, halo,
  torn, scorch, cracks, wires,
} from './kit.js';

const TI = (g, x0 = -1, y0 = -1, x1 = 1, y1 = 1) => metal(g, '#1e293b', '#64748b', '#020617', x0, y0, x1, y1);

export const SPECIAL = {
  // Chip de procesador cuántico partido, con hilos de oro y núcleo aún encendido
  x_qchip(g, rnd, lw) {
    g.rotate(0.3);
    let pts = [-0.85, -0.85, 0.85, -0.85, 0.85, 0.85, -0.85, 0.85];
    pts = torn(rnd, pts, 1, 6, 0.2);
    poly(g, pts);
    g.fillStyle = TI(g);
    g.fill();
    // Hilos de oro desde el borde al núcleo
    g.strokeStyle = 'rgba(253,224,71,.75)';
    g.lineWidth = lw * 0.9;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      g.moveTo(Math.cos(a) * 0.32, Math.sin(a) * 0.32);
      g.quadraticCurveTo(Math.cos(a + 0.3) * 0.6, Math.sin(a + 0.3) * 0.6, Math.cos(a) * 0.75, Math.sin(a) * 0.75);
    }
    g.stroke();
    // Matriz de qubits
    rr(g, -0.3, -0.3, 0.6, 0.6, 0.05);
    g.fillStyle = radial(g, 0, 0, 0.45, [[0, '#ecfeff'], [0.35, '#22d3ee'], [1, '#083344']]);
    g.fill();
    g.fillStyle = 'rgba(8,51,68,.75)';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) g.fillRect(-0.24 + c * 0.13, -0.24 + r * 0.13, 0.06, 0.06);
    cracks(g, rnd, 0.6, -0.2, 0.9, 2, 'rgba(165,243,252,.55)', lw, (c) => poly(c, pts));
    poly(g, pts);
    stroke(g, '#22d3ee', lw * 1.3);
  },

  // Esquirla de cristal de memoria holográfica con capas grabadas por láser
  x_crystal(g, rnd, lw) {
    const outline = [0, -1, 0.55, -0.3, 0.38, 0.75, -0.1, 0.95, -0.5, 0.35, -0.45, -0.45];
    poly(g, outline);
    g.fillStyle = radial(g, -0.15, -0.3, 1.1, [[0, '#ecfeff'], [0.3, '#67e8f9'], [0.75, '#0e7490'], [1, '#083344']]);
    g.fill();
    // Capas de datos grabadas
    g.save();
    poly(g, outline);
    g.clip();
    g.strokeStyle = 'rgba(236,254,255,.4)';
    g.lineWidth = lw * 0.7;
    for (let y = -0.9; y < 1; y += 0.1) {
      g.beginPath();
      g.moveTo(-0.6, y);
      g.lineTo(0.6, y - 0.2);
      g.stroke();
    }
    g.restore();
    // Cara astillada
    poly(g, [0.55, -0.3, 0.2, -0.05, 0.38, 0.75]);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fill();
    poly(g, outline);
    stroke(g, '#a5f3fc', lw * 1.3);
  },

  // Terminal de comunicación láser con óptica agrietada y cardán torcido
  x_optic(g, rnd, lw) {
    // Cardán (arco) torcido
    g.beginPath();
    g.arc(0, 0.1, 0.92, Math.PI * 0.15, Math.PI * 0.95);
    stroke(g, '#94a3b8', 0.1);
    g.beginPath();
    g.arc(0, 0.1, 0.92, Math.PI * 1.05, Math.PI * 1.55);
    stroke(g, '#94a3b8', 0.1);
    // Cuerpo del telescopio
    circle(g, 0, 0, 0.68);
    g.fillStyle = TI(g);
    g.fill();
    for (const [r, c] of [[0.6, '#0e7490'], [0.5, '#155e75']]) {
      circle(g, 0, 0, r);
      stroke(g, c, 0.06);
    }
    circle(g, 0, 0, 0.42);
    g.fillStyle = radial(g, -0.12, -0.14, 0.48, [[0, '#ffffff'], [0.2, '#a5f3fc'], [0.65, '#0891b2'], [1, '#042f2e']]);
    g.fill();
    cracks(g, rnd, 0.1, -0.05, 0.75, 3, 'rgba(236,254,255,.85)', lw * 0.9, (c) => circle(c, 0, 0, 0.42));
    circle(g, 0, 0, 0.68);
    stroke(g, '#22d3ee', lw * 1.4);
    wires(g, rnd, -0.5, 0.5, Math.PI * 0.75, 2, 0.35, 0.045);
  },

  // Célula de fusión compacta: toroide partido con fuga de plasma
  x_fusion(g, rnd, lw) {
    halo(g, '#22d3ee', 0.35, 1.3);
    // Toroide (le falta un sector)
    g.lineCap = 'butt';
    for (const [w, c] of [[0.42, '#0b1220'], [0.34, '#475569']]) {
      g.beginPath();
      g.arc(0, 0, 0.62, 0.5, TAU - 0.35);
      g.strokeStyle = c;
      g.lineWidth = w;
      g.stroke();
    }
    // Bobinas de confinamiento
    g.strokeStyle = '#d97706';
    g.lineWidth = 0.07;
    for (let i = 0; i < 9; i++) {
      const a = 0.65 + (i / 9) * (TAU - 1.1);
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.42, Math.sin(a) * 0.42);
      g.lineTo(Math.cos(a) * 0.82, Math.sin(a) * 0.82);
      g.stroke();
    }
    // Plasma visible en la rotura
    g.beginPath();
    g.arc(0, 0, 0.62, -0.35, 0.5);
    g.strokeStyle = '#67e8f9';
    g.lineWidth = 0.22;
    g.stroke();
    halo(g, '#a5f3fc', 0.9, 0.5, Math.cos(0.08) * 0.62, Math.sin(0.08) * 0.62);
    // Núcleo de control central
    circle(g, 0, 0, 0.2);
    g.fillStyle = TI(g, -0.2, -0.2, 0.2, 0.2);
    g.fill();
    circle(g, 0, 0, 0.08);
    g.fillStyle = '#22d3ee';
    g.fill();
  },

  // Bobina superconductora rota con escarcha y línea criogénica cortada
  x_coil(g, rnd, lw) {
    g.rotate(-0.35);
    // Carcasa criostato
    rr(g, -0.42, -0.85, 0.84, 1.7, 0.18);
    g.fillStyle = TI(g, -0.42, -0.85, 0.42, 0.85);
    g.fill();
    // Ventana con bobinado de cinta superconductora
    rr(g, -0.3, -0.6, 0.6, 1.2, 0.1);
    g.fillStyle = cyl(g, -0.3, 0.3, '#b45309', '#fde68a', '#451a03');
    g.fill();
    g.strokeStyle = 'rgba(69,26,3,.65)';
    g.lineWidth = lw;
    g.beginPath();
    for (let y = -0.57; y < 0.6; y += 0.06) {
      g.moveTo(-0.3, y);
      g.lineTo(0.3, y + 0.02);
    }
    g.stroke();
    // Escarcha
    g.fillStyle = 'rgba(236,254,255,.75)';
    for (let i = 0; i < 16; i++) {
      circle(g, (rnd() - 0.5) * 0.8, -0.85 + rnd() * 0.35, 0.02 + rnd() * 0.04);
      g.fill();
    }
    rr(g, -0.42, -0.85, 0.84, 1.7, 0.18);
    stroke(g, '#22d3ee', lw * 1.3);
    // Línea criogénica cortada con vapor
    line(g, [0.42, 0.5, 0.75, 0.55, 0.9, 0.8], '#cbd5e1', 0.08);
    halo(g, '#e0f2fe', 0.6, 0.35, 0.92, 0.85);
  },

  // Vial de muestras de laboratorio orbital roto, con líquido bioluminiscente
  x_vial(g, rnd, lw) {
    g.rotate(-0.55);
    // Tapón metálico
    rr(g, -0.3, -0.98, 0.6, 0.28, 0.06);
    g.fillStyle = metal(g, '#cbd5e1', '#ffffff', '#334155', -0.3, -0.98, 0.3, -0.7);
    g.fill();
    // Vidrio partido (la mitad inferior se rompió)
    let glass = [-0.3, -0.7, 0.3, -0.7, 0.3, 0.55, -0.3, 0.55];
    glass = torn(rnd, glass, 2, 6, 0.2);
    poly(g, glass);
    g.fillStyle = 'rgba(207,250,254,.22)';
    g.fill();
    // Líquido que queda
    g.save();
    poly(g, glass);
    g.clip();
    g.fillStyle = radial(g, 0, 0.2, 0.7, [[0, '#a7f3d0'], [0.5, '#22d3ee'], [1, '#0e7490']]);
    g.fillRect(-0.3, -0.05, 0.6, 0.7);
    g.restore();
    poly(g, glass);
    gloss(g, -0.3, -0.7, 0.2, 0.5, 0.45);
    poly(g, glass);
    stroke(g, '#a5f3fc', lw * 1.2);
    // Gotas flotando en ingravidez
    for (let i = 0; i < 5; i++) {
      circle(g, (rnd() - 0.5) * 0.7, 0.65 + rnd() * 0.35, 0.04 + rnd() * 0.05);
      g.fillStyle = '#67e8f9';
      g.fill();
    }
  },

  // Panel de metamaterial iridiscente agrietado (superficie que desvía la luz)
  x_meta(g, rnd, lw) {
    g.rotate(0.25);
    let pts = [-0.9, -0.7, 0.9, -0.7, 0.9, 0.7, -0.9, 0.7];
    pts = torn(rnd, pts, 2, 6, 0.2);
    poly(g, pts);
    const gr = g.createLinearGradient(-0.9, -0.7, 0.9, 0.7);
    ['#0e7490', '#22d3ee', '#a78bfa', '#f0abfc', '#22d3ee', '#0e7490'].forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
    g.fillStyle = gr;
    g.fill();
    // Nanopatrón de resonadores
    g.save();
    poly(g, pts);
    g.clip();
    g.strokeStyle = 'rgba(2,6,23,.45)';
    g.lineWidth = lw * 0.9;
    for (let y = -0.6; y < 0.7; y += 0.2) {
      for (let x = -0.8; x < 0.9; x += 0.2) {
        g.beginPath();
        g.arc(x, y, 0.06, 0.3, TAU - 0.3);
        g.stroke();
      }
    }
    g.restore();
    cracks(g, rnd, 0.2, 0.1, 1.2, 4, 'rgba(255,255,255,.7)', lw, (c) => poly(c, pts));
    poly(g, pts);
    stroke(g, '#cffafe', lw * 1.3);
  },

  // Nodo de red de microsatélites (enjambre) con antenas de fase y núcleo latente
  x_node(g, rnd, lw) {
    const hex = regular(6, 0.78, 0);
    // Brazos de antena (uno arrancado)
    for (let i = 0; i < 6; i++) {
      if (i === 4) continue;
      const a = (i / 6) * TAU;
      line(g, [Math.cos(a) * 0.78, Math.sin(a) * 0.78, Math.cos(a) * 1.0, Math.sin(a) * 1.0], '#94a3b8', 0.05);
      circle(g, Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0.05);
      g.fillStyle = '#22d3ee';
      g.fill();
    }
    poly(g, hex);
    g.fillStyle = TI(g);
    g.fill();
    // Celdas de fase
    g.fillStyle = 'rgba(34,211,238,.3)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6;
      circle(g, Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.12);
      g.fill();
    }
    circle(g, 0, 0, 0.25);
    g.fillStyle = radial(g, -0.05, -0.05, 0.28, [[0, '#ecfeff'], [0.4, '#22d3ee'], [1, '#083344']]);
    g.fill();
    scorch(g, Math.cos((4 / 6) * TAU) * 0.7, Math.sin((4 / 6) * TAU) * 0.7, 0.5, 0.75);
    poly(g, hex);
    stroke(g, '#22d3ee', lw * 1.3);
  },
};
