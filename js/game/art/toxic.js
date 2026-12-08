// Peligro TÓXICO — residuos químicos, biológicos y radiactivos de 2041 (verde ácido).
// Tocarlos daña la nave: todos muestran una fuga, una rotura o un núcleo activo. 8 diseños.
import {
  TAU, poly, rr, circle, jag, regular, metal, cyl, radial, halo, stroke, rivets, shade, gloss, line,
  text, torn, scorch, cracks,
} from './kit.js';

const ACID = '#a3e635';

// Rombo de peligro (fondo, borde y glifo opcional)
function diamond(g, x, y, s, fill, edge) {
  poly(g, [x, y - s, x + s, y, x, y + s, x - s, y]);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = edge;
  g.lineWidth = s * 0.14;
  g.stroke();
}

// Trébol de radiación
function trefoil(g, x, y, r, col) {
  g.fillStyle = col;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    g.beginPath();
    g.arc(x, y, r, a - 0.52, a + 0.52);
    g.arc(x, y, r * 0.3, a + 0.52, a - 0.52, true);
    g.closePath();
    g.fill();
  }
  circle(g, x, y, r * 0.18);
  g.fill();
}

// Símbolo de riesgo biológico (simplificado para tamaños pequeños)
function biohazard(g, x, y, r, col, bg) {
  g.fillStyle = col;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    circle(g, x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.5);
    g.fill();
  }
  g.fillStyle = bg;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    circle(g, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.33);
    g.fill();
  }
  circle(g, x, y, r * 0.16);
  g.fill();
}

// Gotas flotando que salen de una fuga
function droplets(g, rnd, x, y, ang, n, col) {
  for (let i = 0; i < n; i++) {
    const d = 0.12 + i * 0.13 + rnd() * 0.06;
    const a = ang + (rnd() - 0.5) * 0.6;
    circle(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.035 + rnd() * 0.035 * (1 - i / n));
    g.fillStyle = col;
    g.fill();
  }
}

export const TOXIC = {
  // Bolsa de residuos biológicos de estación, hinchada y rasgada
  t_biobag(g, rnd, lw) {
    halo(g, ACID, 0.35, 1.35);
    g.rotate(-0.25);
    const bag = (c) => {
      c.beginPath();
      c.moveTo(-0.3, -0.72);
      c.bezierCurveTo(-0.95, -0.55, -0.98, 0.6, -0.35, 0.85);
      c.bezierCurveTo(0.1, 1.0, 0.85, 0.82, 0.88, 0.2);
      c.bezierCurveTo(0.92, -0.4, 0.6, -0.62, 0.3, -0.72);
      c.closePath();
    };
    bag(g);
    g.fillStyle = radial(g, -0.2, -0.1, 1.1, [[0, 'rgba(236,252,203,.95)'], [0.45, 'rgba(163,230,53,.8)'], [1, 'rgba(54,83,20,.95)']]);
    g.fill();
    // Contenido turbio visto a través del plástico
    g.save();
    bag(g);
    g.clip();
    for (let i = 0; i < 7; i++) {
      circle(g, (rnd() - 0.5) * 1.2, 0.1 + rnd() * 0.7, 0.12 + rnd() * 0.16);
      g.fillStyle = `rgba(63,98,18,${0.35 + rnd() * 0.3})`;
      g.fill();
    }
    g.restore();
    bag(g);
    gloss(g, -0.8, -0.6, 0.2, 0.4, 0.45);
    // Cierre con abrazadera
    rr(g, -0.38, -0.92, 0.76, 0.24, 0.08);
    g.fillStyle = metal(g, '#52525b', '#e4e4e7', '#18181b', -0.38, -0.92, 0.38, -0.68);
    g.fill();
    line(g, [-0.3, -0.8, 0.3, -0.8], 'rgba(24,24,27,.6)', lw);
    // Etiqueta amarilla con riesgo biológico
    rr(g, -0.42, -0.35, 0.62, 0.55, 0.06);
    g.fillStyle = '#facc15';
    g.fill();
    biohazard(g, -0.11, -0.07, 0.2, '#111827', '#facc15');
    // Desgarro con lodo saliendo
    poly(g, [0.5, 0.45, 0.72, 0.4, 0.62, 0.6, 0.78, 0.66, 0.55, 0.7]);
    g.fillStyle = '#1a2e05';
    g.fill();
    droplets(g, rnd, 0.68, 0.62, 0.7, 4, '#d9f99d');
    bag(g);
    stroke(g, 'rgba(217,249,157,.85)', lw * 1.3);
  },

  // Cartucho presurizado de propelente (MMH) con fibra enrollada y válvula rota
  t_canister(g, rnd, lw) {
    halo(g, ACID, 0.3, 1.3);
    g.rotate(0.35);
    const body = (c) => rr(c, -0.92, -0.42, 1.78, 0.84, 0.42);
    body(g);
    const gr = g.createLinearGradient(0, -0.42, 0, 0.42);
    gr.addColorStop(0, '#f1f5f9');
    gr.addColorStop(0.3, '#cbd5e1');
    gr.addColorStop(0.75, '#64748b');
    gr.addColorStop(1, '#1e293b');
    g.fillStyle = gr;
    g.fill();
    // Fibra enrollada en hélice
    g.save();
    body(g);
    g.clip();
    g.strokeStyle = 'rgba(30,41,59,.28)';
    g.lineWidth = lw * 0.8;
    g.beginPath();
    for (let x = -1.4; x < 1.2; x += 0.09) {
      g.moveTo(x, -0.45);
      g.lineTo(x + 0.35, 0.45);
    }
    g.stroke();
    // Franja verde de contenido tóxico
    g.fillStyle = 'rgba(101,163,13,.9)';
    g.fillRect(-0.92, 0.05, 1.8, 0.14);
    g.restore();
    scorch(g, 0.6, -0.2, 0.45, 0.6);
    // Rombo NFPA de cuatro cuadrantes
    const D = [-0.35, -0.05, 0.2];
    for (const [ox, oy, c] of [[0, -1, '#ef4444'], [-1, 0, '#3b82f6'], [1, 0, '#facc15'], [0, 1, '#f8fafc']]) {
      const cx = D[0] + ox * D[2] * 0.5;
      const cy = D[1] + oy * D[2] * 0.5;
      poly(g, [cx, cy - D[2] * 0.5, cx + D[2] * 0.5, cy, cx, cy + D[2] * 0.5, cx - D[2] * 0.5, cy]);
      g.fillStyle = c;
      g.fill();
    }
    poly(g, [D[0], D[1] - D[2], D[0] + D[2], D[1], D[0], D[1] + D[2], D[0] - D[2], D[1]]);
    stroke(g, '#0f172a', lw);
    // Válvula de cabeza (con LED de alarma) y tubería partida
    rr(g, -0.78, -0.42, 0.28, 0.2, 0.04);
    g.fillStyle = '#334155';
    g.fill();
    rr(g, 0.84, -0.12, 0.14, 0.24, 0.03);
    g.fillStyle = metal(g, '#a16207', '#fde68a', '#422006', 0.84, -0.12, 0.98, 0.12);
    g.fill();
    poly(g, [0.98, -0.07, 1.08, -0.1, 1.04, 0.02, 1.1, 0.08, 0.98, 0.07]);
    g.fillStyle = '#78350f';
    g.fill();
    body(g);
    stroke(g, 'rgba(163,230,53,.8)', lw * 1.2);
  },

  // Bidón de hidracina abollado con fuga lateral
  t_drum(g, rnd, lw) {
    halo(g, ACID, 0.3, 1.35);
    g.rotate(-0.3);
    const body = (c) => rr(c, -0.6, -0.82, 1.2, 1.64, 0.14);
    body(g);
    g.fillStyle = cyl(g, -0.6, 0.6, '#3f6212', '#bef264', '#0f1a04');
    g.fill();
    g.save();
    body(g);
    g.clip();
    // Banda de peligro amarilla y negra
    g.fillStyle = '#facc15';
    g.fillRect(-0.6, -0.2, 1.2, 0.26);
    g.strokeStyle = '#111827';
    g.lineWidth = 0.08;
    g.beginPath();
    for (let x = -0.9; x < 0.8; x += 0.2) {
      g.moveTo(x, 0.06);
      g.lineTo(x + 0.26, -0.2);
    }
    g.stroke();
    // Abolladura: sombra y pliegues
    g.fillStyle = radial(g, 0.32, 0.42, 0.42, [[0, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(-0.2, -0.1, 1, 1);
    g.restore();
    line(g, [0.1, 0.3, 0.3, 0.42, 0.18, 0.6], 'rgba(236,252,203,.5)', lw);
    // Costillas del bidón
    for (const y of [-0.5, 0.42]) {
      line(g, [-0.6, y, 0.6, y], 'rgba(15,26,4,.85)', 0.06);
      line(g, [-0.6, y - 0.04, 0.6, y - 0.04], 'rgba(217,249,157,.35)', lw);
    }
    // Tapa y tapón
    g.beginPath();
    g.ellipse(0, -0.82, 0.6, 0.12, 0, 0, TAU);
    g.fillStyle = '#4d7c0f';
    g.fill();
    rr(g, 0.18, -0.92, 0.18, 0.1, 0.03);
    g.fillStyle = '#d4d4d8';
    g.fill();
    text(g, 'N₂H₄', -0.1, -0.32, 0.18, '#ecfccb');
    scorch(g, -0.45, 0.65, 0.5, 0.6);
    // Fuga: grieta con chorro de líquido
    poly(g, [0.52, 0.3, 0.6, 0.36, 0.56, 0.44]);
    g.fillStyle = '#0f1a04';
    g.fill();
    halo(g, '#bef264', 0.7, 0.35, 0.62, 0.38);
    droplets(g, rnd, 0.62, 0.38, 0.25, 5, '#d9f99d');
    body(g);
    stroke(g, 'rgba(190,242,100,.8)', lw * 1.2);
  },

  // Contenedor de nanoenjambre roto: la ventana estalló y el enjambre se escapa
  t_nano(g, rnd, lw) {
    halo(g, '#a3b18a', 0.3, 1.35);
    const hex = regular(6, 0.82, Math.PI / 6);
    poly(g, hex);
    g.fillStyle = metal(g, '#3f3f46', '#a1a1aa', '#09090b');
    g.fill();
    poly(g, hex);
    shade(g, 0.4);
    poly(g, regular(6, 0.66, Math.PI / 6));
    stroke(g, 'rgba(0,0,0,.45)', lw * 1.2);
    rivets(g, regular(6, 0.74, 0), 0.035);
    // Ventana de cristal reventada (arriba-derecha)
    circle(g, 0.12, -0.08, 0.4);
    g.fillStyle = radial(g, 0.12, -0.08, 0.4, [[0, '#365314'], [0.7, '#1a2e05'], [1, '#0b1404']]);
    g.fill();
    cracks(g, rnd, 0.3, -0.25, 0.9, 5, 'rgba(236,252,203,.7)', lw * 0.8, (c) => circle(c, 0.12, -0.08, 0.4));
    poly(g, [0.28, -0.42, 0.52, -0.28, 0.4, -0.12, 0.22, -0.2]);
    g.fillStyle = '#020617';
    g.fill();
    circle(g, 0.12, -0.08, 0.4);
    stroke(g, '#71717a', lw * 1.6);
    // Enjambre: nube de micro-robots que sale en abanico
    for (let i = 0; i < 46; i++) {
      const d = 0.35 + rnd() * 0.75;
      const a = -0.65 + (rnd() - 0.5) * (0.5 + d * 0.5);
      const x = 0.32 + Math.cos(a) * d;
      const y = -0.25 + Math.sin(a) * d;
      circle(g, x, y, 0.012 + rnd() * 0.022 * (1.2 - d * 0.6));
      g.fillStyle = rnd() < 0.25 ? '#ecfccb' : rnd() < 0.5 ? '#a3e635' : '#a1a1aa';
      g.fill();
    }
    // Indicadores de estado (en fallo)
    for (let i = 0; i < 3; i++) {
      rr(g, -0.55 + i * 0.13, 0.42, 0.08, 0.05, 0.015);
      g.fillStyle = i === 2 ? '#ef4444' : '#365314';
      g.fill();
    }
    text(g, 'NX', -0.42, 0.25, 0.14, '#d4d4d8');
    poly(g, hex);
    stroke(g, 'rgba(163,230,53,.75)', lw * 1.2);
  },

  // Tanque esférico de refrigerante (amoníaco) agrietado y escarchado
  t_coolant(g, rnd, lw) {
    halo(g, '#5eead4', 0.3, 1.35);
    // Orejetas de anclaje
    for (let i = 0; i < 3; i++) {
      g.save();
      g.rotate(i * (TAU / 3) + 0.4);
      rr(g, 0.7, -0.1, 0.26, 0.2, 0.04);
      g.fillStyle = metal(g, '#475569', '#cbd5e1', '#0f172a', 0.7, -0.1, 0.96, 0.1);
      g.fill();
      circle(g, 0.88, 0, 0.04);
      g.fillStyle = '#0f172a';
      g.fill();
      g.restore();
    }
    circle(g, 0, 0, 0.8);
    g.fillStyle = radial(g, -0.3, -0.3, 1.1, [[0, '#f0fdfa'], [0.3, '#94a3b8'], [0.75, '#334155'], [1, '#0f172a']]);
    g.fill();
    // Cordón de soldadura ecuatorial
    g.beginPath();
    g.ellipse(0, 0, 0.8, 0.22, 0.4, 0, Math.PI);
    stroke(g, 'rgba(15,23,42,.6)', 0.05);
    g.beginPath();
    g.ellipse(0, 0, 0.8, 0.22, 0.4, 0, Math.PI);
    stroke(g, 'rgba(226,232,240,.35)', lw);
    // Franja verde-azulada del circuito de amoníaco
    g.save();
    circle(g, 0, 0, 0.8);
    g.clip();
    g.fillStyle = 'rgba(20,184,166,.55)';
    g.fillRect(-1, 0.32, 2, 0.12);
    g.restore();
    text(g, 'NH₃', -0.18, 0.12, 0.2, '#e2e8f0');
    // Grieta escarchada de la que sale el gas
    g.save();
    circle(g, 0, 0, 0.8);
    g.clip();
    g.fillStyle = radial(g, 0.4, -0.52, 0.5, [[0, 'rgba(240,253,250,.95)'], [0.4, 'rgba(153,246,228,.6)'], [1, 'rgba(153,246,228,0)']]);
    g.fillRect(-0.2, -1, 1.2, 1);
    g.restore();
    cracks(g, rnd, 0.42, -0.56, 0.8, 4, 'rgba(15,118,110,.85)', lw * 1.1, (c) => circle(c, 0, 0, 0.8));
    // Cristales de hielo
    g.strokeStyle = 'rgba(240,253,250,.9)';
    g.lineWidth = lw * 0.8;
    for (let i = 0; i < 6; i++) {
      const x = 0.25 + rnd() * 0.4;
      const y = -0.7 + rnd() * 0.35;
      const s = 0.04 + rnd() * 0.04;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s);
        g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      }
      g.stroke();
    }
    circle(g, 0, 0, 0.8);
    stroke(g, 'rgba(94,234,212,.75)', lw * 1.2);
  },

  // Aglomerado de lodo tóxico congelado con chatarra atrapada
  t_sludge(g, rnd, lw) {
    halo(g, ACID, 0.3, 1.35);
    const pts = jag(rnd, 13, 0.28);
    poly(g, pts);
    g.fillStyle = radial(g, -0.3, -0.3, 1.2, [[0, '#65a30d'], [0.45, '#3f4f12'], [1, '#141a05']]);
    g.fill();
    g.save();
    poly(g, pts);
    g.clip();
    // Chatarra atrapada: tornillo, trozo de panel y cable
    g.save();
    g.translate(0.4, -0.45);
    g.rotate(0.7);
    rr(g, -0.04, -0.2, 0.08, 0.4, 0.02);
    g.fillStyle = metal(g, '#71717a', '#e4e4e7', '#18181b', -0.04, -0.2, 0.04, 0.2);
    g.fill();
    poly(g, regular(6, 0.08, 0).map((v, i) => v + (i % 2 ? -0.2 : 0)));
    g.fill();
    g.restore();
    poly(g, [-0.75, 0.25, -0.4, 0.15, -0.35, 0.45, -0.7, 0.55]);
    g.fillStyle = '#1e3a8a';
    g.fill();
    line(g, [-0.62, 0.2, -0.55, 0.52], 'rgba(147,197,253,.6)', lw);
    line(g, [0.1, 0.85, 0.3, 0.55, 0.55, 0.6], '#ef4444', 0.045);
    // Bolsas de ácido brillante
    for (const [x, y, r] of [[-0.3, -0.25, 0.22], [0.35, 0.2, 0.18], [-0.1, 0.45, 0.13]]) {
      circle(g, x, y, r);
      g.fillStyle = radial(g, x - r * 0.3, y - r * 0.3, r * 1.2, [[0, '#ecfccb'], [0.4, ACID], [1, '#365314']]);
      g.fill();
      circle(g, x - r * 0.35, y - r * 0.35, r * 0.25);
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.fill();
    }
    // Burbujas en la superficie
    g.strokeStyle = 'rgba(217,249,157,.55)';
    g.lineWidth = lw * 0.9;
    for (let i = 0; i < 8; i++) {
      circle(g, (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 1.4, 0.03 + rnd() * 0.05);
      g.stroke();
    }
    g.restore();
    poly(g, pts);
    shade(g, 0.35);
    poly(g, pts);
    stroke(g, 'rgba(163,230,53,.75)', lw * 1.3);
  },

  // Generador radioisotópico (RTG) partido: aletas radiales y pastillas expuestas
  t_rtg(g, rnd, lw) {
    halo(g, '#facc15', 0.35, 1.4);
    // 8 aletas de disipación (una arrancada)
    for (let i = 0; i < 8; i++) {
      g.save();
      g.rotate((i / 8) * TAU + 0.2);
      if (i === 3) {
        let stub = [0.42, -0.09, 0.6, -0.07, 0.6, 0.07, 0.42, 0.09];
        stub = torn(rnd, stub, 1, 4, 0.06);
        poly(g, stub);
      } else {
        poly(g, [0.42, -0.09, 0.97, -0.05, 0.97, 0.05, 0.42, 0.09]);
      }
      g.fillStyle = metal(g, '#3f3f46', '#d4d4d8', '#09090b', 0.42, -0.09, 0.97, 0.09);
      g.fill();
      g.restore();
    }
    // Cuerpo central
    circle(g, 0, 0, 0.5);
    g.fillStyle = metal(g, '#52525b', '#e4e4e7', '#18181b');
    g.fill();
    circle(g, 0, 0, 0.5);
    shade(g, 0.45);
    rivets(g, regular(8, 0.44, 0.2), 0.03, 'rgba(24,24,27,.8)');
    // Tapa reventada: pastillas de combustible incandescentes
    circle(g, 0, 0, 0.32);
    g.fillStyle = '#0c0a04';
    g.fill();
    for (const [x, y] of [[0, 0], [0.15, 0.08], [-0.14, 0.09], [0.02, -0.16], [-0.12, -0.08], [0.14, -0.09], [0, 0.17]]) {
      circle(g, x, y, 0.075);
      g.fillStyle = radial(g, x - 0.02, y - 0.02, 0.09, [[0, '#fefce8'], [0.4, '#facc15'], [1, '#a16207']]);
      g.fill();
    }
    cracks(g, rnd, 0.2, -0.2, 0.6, 3, 'rgba(250,204,21,.7)', lw, (c) => circle(c, 0, 0, 0.5));
    // Placa con trébol de radiación
    circle(g, -0.34, 0.33, 0.13);
    g.fillStyle = '#facc15';
    g.fill();
    trefoil(g, -0.34, 0.33, 0.1, '#111827');
    scorch(g, 0.4, 0.35, 0.45, 0.7);
    circle(g, 0, 0, 0.5);
    stroke(g, 'rgba(250,204,21,.75)', lw * 1.3);
  },

  // Haz de barras de combustible gastado, partido: brillo Cherenkov en los cortes
  t_rod(g, rnd, lw) {
    halo(g, '#2dd4bf', 0.35, 1.4);
    g.rotate(-0.55);
    const rods = [-0.36, -0.18, 0, 0.18, 0.36];
    for (const [i, y] of rods.entries()) {
      const x0 = -0.92 + rnd() * 0.12 + (i % 2) * 0.06;
      const x1 = 0.92 - rnd() * 0.12 - ((i + 1) % 2) * 0.06;
      rr(g, x0, y - 0.075, x1 - x0, 0.15, 0.05);
      const gr = g.createLinearGradient(0, y - 0.075, 0, y + 0.075);
      gr.addColorStop(0, '#e2e8f0');
      gr.addColorStop(0.35, '#94a3b8');
      gr.addColorStop(1, '#1e293b');
      g.fillStyle = gr;
      g.fill();
      // Extremos partidos con pastillas expuestas
      for (const x of [x0, x1]) {
        circle(g, x, y, 0.07);
        g.fillStyle = radial(g, x, y, 0.09, [[0, '#f0fdfa'], [0.45, '#2dd4bf'], [1, '#134e4a']]);
        g.fill();
      }
    }
    // Rejillas espaciadoras
    for (const x of [-0.35, 0.3]) {
      rr(g, x - 0.06, -0.48, 0.12, 0.96, 0.03);
      g.fillStyle = metal(g, '#52525b', '#d4d4d8', '#18181b', x - 0.06, -0.48, x + 0.06, 0.48);
      g.fill();
      for (const y of rods) line(g, [x - 0.06, y, x + 0.06, y], 'rgba(24,24,27,.6)', lw * 0.8);
    }
    scorch(g, 0.1, 0.1, 0.55, 0.55);
    // Etiqueta de radiación en la rejilla
    circle(g, -0.35, -0.6, 0.12);
    g.fillStyle = '#facc15';
    g.fill();
    trefoil(g, -0.35, -0.6, 0.09, '#111827');
    halo(g, '#5eead4', 0.6, 0.45, 0.85, 0);
    halo(g, '#5eead4', 0.6, 0.45, -0.85, 0);
  },
};
