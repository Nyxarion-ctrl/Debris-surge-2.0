// Categoría NORMAL — chatarra estructural común de 2041 (gris titanio).
// Todo son restos: arrancados, partidos, quemados o perforados. 12 diseños.
// 2.0: cada pieza tiene grosor (canto visible), bisel de luz, oclusión en los bordes,
// arañazos, tornillería y rotulación; misma silueta que antes (las animaciones no cambian).
import {
  TAU, poly, rr, circle, jag, metal, cyl, shade, line, stroke,
  torn, scorch, heatTint, carbon, cracks, wires, tiles, radial,
  slab, bevel, ao, scratches, grime, bolt, hole, freshEdge, stencil, spec,
} from './kit.js';

export const NORMAL = {
  // Escuadra de aluminio aeroespacial doblada y partida, con agujeros de aligeramiento
  n_bracket(g, rnd, lw) {
    g.rotate(-0.3);
    let pts = [-0.85, -0.85, -0.45, -0.85, -0.45, 0.4, 0.9, 0.4, 0.9, 0.8, -0.85, 0.8];
    pts = torn(rnd, pts, 2, 5, 0.12); // extremo arrancado
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.09, '#1a212c');
    P(g);
    g.fillStyle = metal(g, '#8b95a5', '#eef2f7', '#1f2733');
    g.fill();
    // Aluminio cepillado: vetas finas en el sentido de cada ala
    g.save();
    P(g);
    g.clip();
    g.lineWidth = lw * 0.6;
    for (let i = 0; i < 16; i++) {
      const y = 0.42 + rnd() * 0.36;
      line(g, [-0.85, y, 0.9, y], `rgba(255,255,255,${0.06 + rnd() * 0.1})`, lw * 0.6);
      const x = -0.84 + rnd() * 0.38;
      line(g, [x, -0.85, x, 0.8], `rgba(0,0,0,${0.05 + rnd() * 0.08})`, lw * 0.6);
    }
    g.restore();
    P(g);
    shade(g, 0.35);
    ao(g, P, 0.2, 0.25);
    bevel(g, P, 0.07);
    // Pliegue a 90°: arista viva clara con sombra al lado
    line(g, [-0.45, 0.4, -0.85, 0.8], 'rgba(255,255,255,.55)', lw * 1.8);
    line(g, [-0.42, 0.44, -0.8, 0.82], 'rgba(0,0,0,.35)', lw * 1.4);
    // Agujeros de aligeramiento (uno conserva su tornillo)
    for (const [x, y] of [[-0.65, -0.55], [-0.65, -0.1], [0.5, 0.6]]) hole(g, x, y, 0.11, lw);
    bolt(g, 0.05, 0.6, 0.085, 0.3);
    // Rotulación de pieza
    stencil(g, 'AL-7075', -0.64, 0.24, 0.13, '#1e293b', -Math.PI / 2, 0.55);
    scratches(g, rnd, 9, P, lw, 0.3, 0.1);
    scorch(g, 0.85, 0.5, 0.45);
    grime(g, rnd, 3, 0.25, 0.18);
    freshEdge(g, pts, 2, 7, lw, 'rgba(255,240,220,.8)');
    P(g);
    stroke(g, 'rgba(226,232,240,.8)', lw);
  },

  // Esquirla de casco de titanio con quemadura de reentrada y capas expuestas
  n_shard(g, rnd, lw) {
    let pts = jag(rnd, 7, 0.4, 1, 0.75);
    pts = torn(rnd, pts, 2, 6, 0.16);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.11, '#141a24');
    // Capas del sándwich en el canto: aluminio, panal dorado y titanio
    g.save();
    g.translate(0.04, 0.055);
    P(g);
    g.strokeStyle = 'rgba(202,138,4,.5)';
    g.lineWidth = lw * 1.2;
    g.stroke();
    g.restore();
    P(g);
    g.fillStyle = metal(g, '#6b7686', '#f1f5f9', '#1b2230');
    g.fill();
    heatTint(g, -1, -0.8, 1, 0.8, 0.5);
    P(g);
    shade(g);
    // Capa interior de panal de abeja asomando por la rotura
    g.save();
    P(g);
    g.clip();
    poly(g, [0.1, 0.15, 0.95, 0.05, 0.95, 0.8, 0.15, 0.7]);
    g.fillStyle = 'rgba(66,32,6,.55)';
    g.fill();
    g.strokeStyle = 'rgba(250,204,21,.6)';
    g.lineWidth = lw;
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 6; i++) {
        const x = 0.22 + i * 0.12 + (r % 2) * 0.06;
        const y = 0.24 + r * 0.11;
        g.beginPath();
        for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos((k / 6) * TAU) * 0.06, y + Math.sin((k / 6) * TAU) * 0.06);
        g.closePath();
        g.stroke();
      }
    }
    g.restore();
    // Fila de remaches avellanados que sobrevivieron
    g.save();
    P(g);
    g.clip();
    for (let i = 0; i < 4; i++) {
      const x = -0.6 + i * 0.22;
      const y = -0.28 + i * 0.03;
      circle(g, x, y, 0.05);
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fill();
      circle(g, x - 0.012, y - 0.012, 0.038);
      g.fillStyle = '#d6dde8';
      g.fill();
    }
    g.restore();
    ao(g, P, 0.22, 0.28);
    bevel(g, P, 0.07);
    scratches(g, rnd, 10, P, lw, 0.3);
    scorch(g, 0.5, 0.4, 0.55);
    spec(g, -0.35, -0.35, 0.35, 0.12, 0.35);
    freshEdge(g, pts, 2, 8, lw, 'rgba(255,237,213,.85)');
    P(g);
    stroke(g, 'rgba(241,245,249,.8)', lw);
  },

  // Trozo de panel de fibra de carbono astillado, con fibras sueltas
  n_carbon(g, rnd, lw) {
    g.rotate(0.4);
    let pts = [-0.95, -0.55, 0.75, -0.6, 0.95, 0.5, -0.9, 0.62];
    pts = torn(rnd, pts, 1, 7, 0.2);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.07, '#07080b');
    P(g);
    carbon(g, -1, -1, 1, 1, 0.14);
    P(g);
    shade(g, 0.4);
    // Laca transparente: reflejo amplio y otro fino
    g.save();
    P(g);
    g.clip();
    const gr = g.createLinearGradient(-1, -0.6, 0.4, 0.6);
    gr.addColorStop(0, 'rgba(255,255,255,.26)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(-1, -1, 2, 2);
    line(g, [-0.95, 0.15, 0.9, -0.45], 'rgba(255,255,255,.18)', lw * 2.5);
    // Delaminación: una capa levantada en la rotura
    poly(g, [0.45, -0.6, 0.95, -0.4, 0.9, 0.1, 0.55, -0.1]);
    g.fillStyle = 'rgba(148,163,184,.18)';
    g.fill();
    g.restore();
    // Insertos metálicos de anclaje
    for (const [x, y] of [[-0.75, -0.38], [-0.72, 0.42]]) {
      circle(g, x, y, 0.1);
      g.fillStyle = metal(g, '#9aa3b2', '#f8fafc', '#334155', x - 0.1, y - 0.1, x + 0.1, y + 0.1);
      g.fill();
      hole(g, x, y, 0.045, lw);
    }
    ao(g, P, 0.18, 0.3);
    bevel(g, P, 0.05, 'rgba(255,255,255,.35)');
    // Fibras deshilachadas en la rotura
    for (let i = 0; i < 11; i++) {
      const y = -0.52 + i * 0.1;
      line(g, [0.82, y, 0.95 + rnd() * 0.24, y + (rnd() - 0.5) * 0.14], i % 2 ? 'rgba(156,163,175,.8)' : 'rgba(226,232,240,.7)', lw * 0.8);
    }
    stencil(g, 'CFRP', -0.15, 0.32, 0.16, '#e5e7eb', 0, 0.35);
    P(g);
    stroke(g, 'rgba(148,163,184,.75)', lw);
  },

  // Loseta cerámica de protección térmica rota, con restos de adhesivo
  n_tile(g, rnd, lw) {
    g.rotate(-0.15);
    let pts = [-0.85, -0.85, 0.85, -0.85, 0.85, 0.85, -0.85, 0.85];
    pts = torn(rnd, pts, 1, 6, 0.22);
    const P = (c) => poly(c, pts);
    // Fieltro blanco de la base (SIP) asomando por debajo
    slab(g, pts, 0.07, '#b9bec6');
    P(g);
    tiles(g, -0.9, -0.9, 0.95, 0.95, 0.42);
    // Cada loseta con su brillo vidriado arriba a la izquierda
    g.save();
    P(g);
    g.clip();
    for (let y = -0.9, r = 0; y < 0.95; y += 0.42, r++) {
      for (let x = -0.9 - (r % 2) * 0.21; x < 0.95; x += 0.42) {
        line(g, [x + 0.05, y + 0.24, x + 0.05, y + 0.05, x + 0.24, y + 0.05], 'rgba(255,255,255,.13)', lw);
      }
    }
    // Una loseta perdida: hueco con adhesivo rojo (RTV) y fieltro
    rr(g, 0.1, 0.1, 0.38, 0.38, 0.03);
    g.fillStyle = '#e7e2d8';
    g.fill();
    for (let i = 0; i < 5; i++) {
      circle(g, 0.17 + rnd() * 0.24, 0.17 + rnd() * 0.24, 0.03 + rnd() * 0.03);
      g.fillStyle = 'rgba(185,28,28,.55)';
      g.fill();
    }
    g.restore();
    // Cara de fieltro donde se partió (capa SIP)
    poly(g, [0.85, -0.85, 0.95, -0.7, 0.95, 0.75, 0.85, 0.85]);
    g.fillStyle = '#e5e7eb';
    g.fill();
    cracks(g, rnd, -0.2, 0.1, 1.2, 3, 'rgba(148,163,184,.6)', lw, P);
    // Número de loseta (como en los transbordadores)
    stencil(g, 'V070-391', -0.42, -0.5, 0.11, '#e2e8f0', 0, 0.45);
    ao(g, P, 0.16, 0.35);
    bevel(g, P, 0.05, 'rgba(255,255,255,.3)');
    scorch(g, -0.7, -0.7, 0.6, 0.55);
    P(g);
    stroke(g, 'rgba(203,213,225,.6)', lw);
  },

  // Mazo de cables cortado: funda trenzada, conductores de cobre y fibra óptica encendida
  n_cable(g, rnd, lw) {
    g.rotate(0.6);
    const sheath = (c) => rr(c, -0.3, -0.95, 0.6, 1.2, 0.28);
    // Sombra de contacto
    g.save();
    g.translate(0.05, 0.06);
    sheath(g);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    // Funda trenzada con volumen cilíndrico
    sheath(g);
    g.fillStyle = cyl(g, -0.3, 0.3, '#4b5363', '#b4bccb', '#0a0d12');
    g.fill();
    g.save();
    sheath(g);
    g.clip();
    g.lineWidth = lw * 1.1;
    for (let y = -0.98; y < 0.3; y += 0.085) {
      line(g, [-0.3, y, 0.3, y + 0.085], 'rgba(10,13,18,.55)', lw);
      line(g, [0.3, y, -0.3, y + 0.085], 'rgba(10,13,18,.55)', lw);
      line(g, [-0.12, y + 0.03, -0.02, y + 0.05], 'rgba(255,255,255,.35)', lw * 0.8);
    }
    g.restore();
    // Funda termorretráctil con etiqueta de colores
    rr(g, -0.32, -0.55, 0.64, 0.2, 0.06);
    g.fillStyle = cyl(g, -0.32, 0.32, '#b91c1c', '#fca5a5', '#450a0a');
    g.fill();
    stencil(g, 'J-14', 0, -0.45, 0.1, '#fef2f2', 0, 0.8);
    // Abrazadera con tornillo
    rr(g, -0.36, 0.05, 0.72, 0.17, 0.04);
    g.fillStyle = cyl(g, -0.36, 0.36, '#94a3b8', '#ffffff', '#334155');
    g.fill();
    bolt(g, 0.3, 0.135, 0.06, 0.4);
    // Conductores cortados con aislante y cobre
    wires(g, rnd, 0, 0.25, Math.PI / 2, 5, 0.6, 0.075);
    // Fibra óptica con luz residual
    line(g, [0.05, 0.25, 0.12, 0.9], '#67e8f9', 0.05);
    line(g, [0.05, 0.25, 0.12, 0.9], '#ecfeff', 0.018);
    circle(g, 0.12, 0.92, 0.06);
    g.fillStyle = '#ecfeff';
    g.fill();
    spec(g, -0.1, -0.75, 0.08, 0.18, 0.45, 0);
  },

  // Tramo de viga de celosía tubular partido y doblado
  n_strut(g, rnd, lw) {
    g.rotate(-0.55);
    const x0 = -0.95;
    const x1 = 0.75;
    const top = -0.28;
    const bot = 0.28;
    const chord = (c, y) => {
      c.beginPath();
      c.moveTo(x0, y);
      c.lineTo(x1 - 0.2, y);
      c.quadraticCurveTo(x1, y, x1 + 0.15, y + (y < 0 ? -0.35 : 0.1));
    };
    g.lineCap = 'round';
    // Sombra proyectada de toda la viga
    g.save();
    g.translate(0.05, 0.07);
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = 0.16;
    for (const y of [top, bot]) {
      chord(g, y);
      g.stroke();
    }
    g.restore();
    // Celosía en zigzag (una diagonal rota con el extremo afilado)
    const diag = (w, col) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const xa = x0 + i * 0.32;
        const xb = xa + 0.32;
        g.moveTo(xa, i % 2 ? bot : top);
        if (i === 3) g.lineTo(xa + 0.12, 0);
        else g.lineTo(xb, i % 2 ? top : bot);
      }
      g.stroke();
    };
    diag(0.085, '#1e293b');
    diag(0.06, '#8a93a3');
    diag(0.02, 'rgba(255,255,255,.55)');
    // Largueros tubulares: tres pasadas (canto oscuro, cuerpo, reflejo)
    for (const [y, c] of [[top, '#c3cbd8'], [bot, '#8d97a7']]) {
      chord(g, y);
      g.strokeStyle = '#111827';
      g.lineWidth = 0.17;
      g.stroke();
      chord(g, y);
      g.strokeStyle = c;
      g.lineWidth = 0.12;
      g.stroke();
      g.save();
      g.translate(-0.012, -0.022);
      chord(g, y);
      g.strokeStyle = 'rgba(255,255,255,.75)';
      g.lineWidth = 0.03;
      g.stroke();
      g.restore();
    }
    // Boca abierta del tubo partido
    for (const [x, y] of [[x0, top], [x0, bot]]) {
      g.save();
      g.translate(x, y);
      g.scale(0.045, 0.075);
      circle(g, 0, 0, 1);
      g.fillStyle = '#05070c';
      g.fill();
      g.restore();
    }
    // Nudos de unión con cartelas y tornillos
    for (const x of [-0.63, -0.31, 0.01, 0.33]) {
      for (const y of [top, bot]) {
        rr(g, x - 0.08, y - 0.07, 0.16, 0.14, 0.03);
        g.fillStyle = metal(g, '#7c8696', '#e2e8f0', '#1e293b', x - 0.08, y - 0.07, x + 0.08, y + 0.07);
        g.fill();
        bolt(g, x, y, 0.035, 0.2);
      }
    }
    // Punta del larguero doblado al rojo vivo apagándose
    scorch(g, 0.75, 0, 0.45);
    circle(g, x1 + 0.15, top - 0.35, 0.05);
    g.fillStyle = 'rgba(251,146,60,.65)';
    g.fill();
  },

  // Jirón de manta térmica multicapa (MLI plateada) arrugada y rasgada
  n_foil(g, rnd, lw) {
    let pts = jag(rnd, 9, 0.35, 1, 0.8);
    pts = torn(rnd, pts, 4, 8, 0.18);
    const P = (c) => poly(c, pts);
    // Capa interior de kapton dorado asomando por detrás
    g.save();
    g.translate(0.07, 0.06);
    P(g);
    g.fillStyle = metal(g, '#b45309', '#fcd34d', '#451a03');
    g.fill();
    g.restore();
    P(g);
    g.fillStyle = metal(g, '#a8b0bc', '#ffffff', '#3b4250');
    g.fill();
    // Arrugas: facetas claras y oscuras con aristas brillantes
    g.save();
    P(g);
    g.clip();
    for (let i = 0; i < 16; i++) {
      const x = (rnd() - 0.5) * 1.7;
      const y = (rnd() - 0.5) * 1.5;
      const f = [x, y, x + (rnd() - 0.3) * 0.6, y + (rnd() - 0.5) * 0.5, x + (rnd() - 0.5) * 0.5, y + (rnd() - 0.2) * 0.6];
      poly(g, f);
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(15,23,42,.3)';
      g.fill();
      line(g, [f[0], f[1], f[2], f[3]], 'rgba(255,255,255,.45)', lw * 0.7);
    }
    // Capa interior dorada asomando por un desgarro
    circle(g, 0.45, 0.3, 0.28);
    g.fillStyle = metal(g, '#d97706', '#fde68a', '#78350f', 0.17, 0.02, 0.73, 0.58);
    g.fill();
    g.restore();
    // Costura de la manta (puntadas) y cinta de aluminio
    g.setLineDash([0.06, 0.05]);
    line(g, [-0.8, -0.2, 0.7, -0.35], 'rgba(15,23,42,.5)', lw);
    g.setLineDash([]);
    g.save();
    g.translate(-0.3, 0.35);
    g.rotate(-0.2);
    rr(g, -0.32, -0.08, 0.64, 0.16, 0.02);
    g.fillStyle = 'rgba(226,232,240,.85)';
    g.fill();
    g.restore();
    // Ojal de sujeción
    circle(g, -0.62, 0.05, 0.08);
    g.fillStyle = metal(g, '#94a3b8', '#ffffff', '#334155', -0.7, -0.03, -0.54, 0.13);
    g.fill();
    hole(g, -0.62, 0.05, 0.04, lw);
    ao(g, P, 0.18, 0.2);
    spec(g, -0.25, -0.3, 0.3, 0.12, 0.5);
    P(g);
    stroke(g, 'rgba(241,245,249,.8)', lw);
  },

  // Placa de casco curva perforada por un micrometeorito (pétalos hacia fuera)
  n_hull(g, rnd, lw) {
    let pts = [-0.95, -0.7, 0.85, -0.8, 0.95, 0.65, -0.9, 0.78];
    pts = torn(rnd, pts, 3, 6, 0.15);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.1, '#10151e');
    P(g);
    g.fillStyle = metal(g, '#596372', '#e6ebf2', '#141a24');
    g.fill();
    // Curvatura: franja de brillo + paneles, juntas y remaches
    g.save();
    P(g);
    g.clip();
    const gr = g.createLinearGradient(-1, 0, 1, 0);
    gr.addColorStop(0.15, 'rgba(255,255,255,0)');
    gr.addColorStop(0.36, 'rgba(255,255,255,.26)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    gr.addColorStop(0.9, 'rgba(0,0,0,.18)');
    g.fillStyle = gr;
    g.fillRect(-1, -1, 2, 2);
    for (const [a, b] of [[[-0.2, -0.85], [-0.15, 0.85]], [[-0.95, 0.38], [0.95, 0.3]]]) {
      line(g, [a[0], a[1], b[0], b[1]], 'rgba(0,0,0,.45)', lw * 1.6);
      line(g, [a[0] + 0.02, a[1], b[0] + 0.02, b[1]], 'rgba(255,255,255,.25)', lw * 0.8);
    }
    // Banda de pintura de la agencia, gastada
    poly(g, [-0.95, -0.55, 0.95, -0.62, 0.95, -0.47, -0.95, -0.4]);
    g.fillStyle = 'rgba(30,64,175,.55)';
    g.fill();
    g.restore();
    stencil(g, 'ISS-M4', -0.6, 0.58, 0.13, '#0f172a', 0, 0.5);
    for (let i = 0; i < 5; i++) {
      const y = -0.62 + i * 0.32;
      circle(g, -0.25 + i * 0.02, y, 0.045);
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fill();
      circle(g, -0.262 + i * 0.02, y - 0.012, 0.034);
      g.fillStyle = '#e2e8f0';
      g.fill();
    }
    // Perforación con pétalos hacia fuera (canto brillante, cara interior oscura)
    const cx = 0.35;
    const cy = 0.05;
    scorch(g, cx, cy, 0.6, 0.6);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + rnd() * 0.3;
      const pet = [cx + Math.cos(a - 0.25) * 0.16, cy + Math.sin(a - 0.25) * 0.16, cx + Math.cos(a) * 0.4, cy + Math.sin(a) * 0.4, cx + Math.cos(a + 0.25) * 0.16, cy + Math.sin(a + 0.25) * 0.16];
      poly(g, pet);
      g.fillStyle = metal(g, '#8f99a8', '#f1f5f9', '#1e2530', cx - 0.4, cy - 0.4, cx + 0.4, cy + 0.4);
      g.fill();
      line(g, [pet[0], pet[1], pet[2], pet[3]], 'rgba(255,237,213,.8)', lw * 0.9);
    }
    circle(g, cx, cy, 0.17);
    g.fillStyle = '#020409';
    g.fill();
    circle(g, cx, cy, 0.17);
    g.strokeStyle = 'rgba(251,146,60,.5)';
    g.lineWidth = lw * 1.4;
    g.stroke();
    cracks(g, rnd, cx, cy, 0.9, 4, 'rgba(15,23,42,.65)', lw, P);
    ao(g, P, 0.2, 0.3);
    bevel(g, P, 0.07);
    scratches(g, rnd, 8, P, lw, 0.28);
    grime(g, rnd, 3, 0.3, 0.16);
    freshEdge(g, pts, 3, 9, lw, 'rgba(255,240,220,.8)');
    P(g);
    stroke(g, 'rgba(226,232,240,.8)', lw);
  },
  // Tobera de motor cohete arrancada: campana con tubos de refrigeración y labio abollado
  n_valve(g, rnd, lw) {
    g.rotate(-0.55);
    const bell = (c) => {
      c.beginPath();
      c.moveTo(-0.13, -0.32);
      c.quadraticCurveTo(-0.2, 0.35, -0.68, 0.92);
      c.lineTo(0.68, 0.92);
      c.quadraticCurveTo(0.2, 0.35, 0.13, -0.32);
      c.closePath();
    };
    // Sombra
    g.save();
    g.translate(0.06, 0.08);
    bell(g);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    // Campana de niobio con decoloración térmica hacia la salida
    bell(g);
    g.fillStyle = cyl(g, -0.68, 0.68, '#5b6472', '#e2e8f0', '#0b0f16');
    g.fill();
    g.save();
    bell(g);
    g.clip();
    heatTint(g, 0, -0.3, 0, 0.95, 0.55);
    // Tubos de refrigeración regenerativa
    for (let i = -7; i <= 7; i++) {
      const t = i / 7;
      g.beginPath();
      g.moveTo(t * 0.12, -0.32);
      g.quadraticCurveTo(t * 0.2, 0.35, t * 0.68, 0.92);
      g.strokeStyle = 'rgba(15,23,42,.45)';
      g.lineWidth = lw;
      g.stroke();
      g.beginPath();
      g.moveTo(t * 0.12 - 0.01, -0.32);
      g.quadraticCurveTo(t * 0.2 - 0.01, 0.35, t * 0.68 - 0.015, 0.92);
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = lw * 0.6;
      g.stroke();
    }
    // Abolladura en el faldón
    g.fillStyle = radial(g, 0.32, 0.62, 0.22, [[0, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(0.05, 0.35, 0.6, 0.6);
    g.restore();
    // Boca de salida: interior oscuro con hollín y labio brillante
    g.beginPath();
    g.ellipse(0, 0.92, 0.68, 0.17, 0, 0, TAU);
    g.fillStyle = radial(g, 0, 0.9, 0.6, [[0, '#020409'], [0.7, '#1c1917'], [1, '#44403c']]);
    g.fill();
    g.beginPath();
    g.ellipse(0, 0.92, 0.68, 0.17, 0, 0, TAU);
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = lw * 1.6;
    g.stroke();
    g.beginPath();
    g.ellipse(0, 0.92, 0.68, 0.17, 0, Math.PI * 0.05, Math.PI * 0.95);
    g.strokeStyle = 'rgba(251,146,60,.6)';
    g.lineWidth = lw * 1.2;
    g.stroke();
    // Cámara de combustión con brida atornillada
    rr(g, -0.26, -0.92, 0.52, 0.62, 0.06);
    g.fillStyle = cyl(g, -0.26, 0.26, '#64748b', '#f1f5f9', '#111827');
    g.fill();
    rr(g, -0.33, -0.4, 0.66, 0.1, 0.03);
    g.fillStyle = cyl(g, -0.33, 0.33, '#94a3b8', '#ffffff', '#1e293b');
    g.fill();
    for (let i = 0; i < 5; i++) bolt(g, -0.24 + i * 0.12, -0.35, 0.025, i);
    // Inyector: tuberías cortadas
    for (const [x, ang] of [[-0.14, -Math.PI * 0.62], [0.14, -Math.PI * 0.38]]) {
      line(g, [x, -0.92, x + Math.cos(ang) * 0.12, -0.92 + Math.sin(ang) * 0.12], '#334155', 0.08);
      line(g, [x, -0.92, x + Math.cos(ang) * 0.12, -0.92 + Math.sin(ang) * 0.12], '#cbd5e1', 0.05);
    }
    stencil(g, 'RS-9', 0, -0.62, 0.11, '#0f172a', 0, 0.55);
    scorch(g, 0, 0.75, 0.5, 0.45);
    bevel(g, bell, 0.05, 'rgba(255,255,255,.3)');
    spec(g, -0.08, -0.7, 0.04, 0.16, 0.5, 0);
  },

  // Escotilla de acceso arrancada con su marco: volante de cierre y pestillos
  n_hatch(g, rnd, lw) {
    // Trozo de casco alrededor del marco
    let plate = [-0.92, -0.75, -0.2, -0.98, 0.75, -0.85, 0.98, 0.1, 0.7, 0.9, -0.3, 0.95, -0.95, 0.3];
    plate = torn(rnd, plate, 5, 5, 0.12);
    const P = (c) => poly(c, plate);
    slab(g, plate, 0.09, '#10151e');
    P(g);
    g.fillStyle = metal(g, '#596372', '#e6ebf2', '#141a24');
    g.fill();
    scratches(g, rnd, 8, P, lw, 0.25);
    ao(g, P, 0.18, 0.3);
    bevel(g, P, 0.06);
    freshEdge(g, plate, 5, 9, lw, 'rgba(255,240,220,.8)');
    // Marco de la escotilla (anillo) con tornillos
    circle(g, 0.04, 0.05, 0.74);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    circle(g, 0, 0, 0.72);
    g.fillStyle = metal(g, '#7c8696', '#f1f5f9', '#1e293b', -0.72, -0.72, 0.72, 0.72);
    g.fill();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      bolt(g, Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0.025, a);
    }
    // Puerta: disco con nervios radiales
    circle(g, 0, 0, 0.56);
    g.fillStyle = metal(g, '#4b5563', '#cbd5e1', '#0f172a', -0.56, -0.56, 0.56, 0.56);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.2;
      g.save();
      g.rotate(a);
      rr(g, 0.17, -0.03, 0.36, 0.06, 0.02);
      g.fillStyle = 'rgba(15,23,42,.45)';
      g.fill();
      rr(g, 0.17, -0.04, 0.36, 0.03, 0.01);
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fill();
      g.restore();
    }
    // Pestillos (uno partido)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      g.save();
      g.rotate(a);
      rr(g, 0.5, -0.06, i === 2 ? 0.1 : 0.2, 0.12, 0.03);
      g.fillStyle = metal(g, '#ca8a04', '#fde68a', '#422006', 0.5, -0.06, 0.7, 0.06);
      g.fill();
      g.restore();
    }
    // Volante de cierre: aro, radios y cubo
    circle(g, 0.03, 0.04, 0.3);
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = 0.08;
    g.stroke();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      line(g, [0, 0, Math.cos(a) * 0.3, Math.sin(a) * 0.3], '#1e293b', 0.07);
      line(g, [0, 0, Math.cos(a) * 0.3, Math.sin(a) * 0.3], '#cbd5e1', 0.045);
    }
    circle(g, 0, 0, 0.3);
    g.strokeStyle = '#1e293b';
    g.lineWidth = 0.09;
    g.stroke();
    circle(g, 0, 0, 0.3);
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 0.055;
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 0.3, Math.PI * 1.05, Math.PI * 1.6);
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 0.02;
    g.stroke();
    circle(g, 0, 0, 0.08);
    g.fillStyle = metal(g, '#94a3b8', '#ffffff', '#1e293b', -0.08, -0.08, 0.08, 0.08);
    g.fill();
    // Rotulación y franja de aviso
    stencil(g, 'EVA-2', 0, 0.42, 0.09, '#0f172a', 0, 0.6);
    scorch(g, 0.6, 0.55, 0.5, 0.55);
    P(g);
    stroke(g, 'rgba(226,232,240,.75)', lw);
  },

  // Tanque esférico de helio abollado, con su válvula y una fuga
  n_tank(g, rnd, lw) {
    const R = 0.72;
    // Sombra
    circle(g, 0.06, 0.08, R);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    // Patas de montaje (una arrancada)
    for (const a of [Math.PI * 0.65, Math.PI * 0.35]) {
      const x = Math.cos(a) * R;
      const y = Math.sin(a) * R;
      line(g, [x * 0.8, y * 0.8, x * 1.25, y * 1.25], '#1e293b', 0.1);
      line(g, [x * 0.8, y * 0.8, x * 1.25, y * 1.25], '#94a3b8', 0.06);
      rr(g, x * 1.25 - 0.08, y * 1.25 - 0.03, 0.16, 0.06, 0.02);
      g.fillStyle = metal(g, '#64748b', '#e2e8f0', '#0f172a', x * 1.25 - 0.08, y * 1.25 - 0.03, x * 1.25 + 0.08, y * 1.25 + 0.03);
      g.fill();
    }
    // Esfera de titanio pulido
    circle(g, 0, 0, R);
    g.fillStyle = radial(g, -0.25, -0.28, R * 1.3, [[0, '#ffffff'], [0.2, '#cbd5e1'], [0.6, '#64748b'], [1, '#0b0f16']]);
    g.fill();
    g.save();
    circle(g, 0, 0, R);
    g.clip();
    // Soldadura ecuatorial y banda de sujeción
    g.beginPath();
    g.ellipse(0, 0.05, R, 0.16, 0, 0, Math.PI);
    g.strokeStyle = 'rgba(15,23,42,.6)';
    g.lineWidth = lw * 1.6;
    g.stroke();
    g.beginPath();
    g.ellipse(0, 0.05, R, 0.16, 0, 0, Math.PI);
    g.strokeStyle = 'rgba(255,255,255,.25)';
    g.lineWidth = lw * 0.6;
    g.stroke();
    // Abolladura: sombra y su borde iluminado
    g.fillStyle = radial(g, 0.28, 0.3, 0.3, [[0, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(-0.1, -0.1, 0.8, 0.8);
    g.beginPath();
    g.arc(0.24, 0.26, 0.24, Math.PI * 0.05, Math.PI * 0.85);
    g.strokeStyle = 'rgba(255,255,255,.4)';
    g.lineWidth = lw * 1.2;
    g.stroke();
    cracks(g, rnd, 0.3, 0.3, 0.5, 2, 'rgba(15,23,42,.7)', lw);
    // Etiqueta pintada
    g.save();
    g.translate(-0.28, 0.32);
    g.rotate(-0.25);
    rr(g, -0.18, -0.08, 0.36, 0.16, 0.02);
    g.fillStyle = 'rgba(30,64,175,.75)';
    g.fill();
    stencil(g, 'He 30MPa', 0, 0, 0.065, '#eff6ff', 0, 0.9);
    g.restore();
    g.restore();
    spec(g, -0.28, -0.32, 0.22, 0.12, 0.6);
    // Puerto superior con válvula y tubería cortada (de donde escapa el gas)
    rr(g, 0.3, -0.8, 0.22, 0.2, 0.04);
    g.fillStyle = cyl(g, 0.3, 0.52, '#64748b', '#f1f5f9', '#111827');
    g.fill();
    line(g, [0.41, -0.8, 0.5, -0.92, 0.62, -0.95], '#334155', 0.08);
    line(g, [0.41, -0.8, 0.5, -0.92, 0.62, -0.95], '#cbd5e1', 0.05);
    circle(g, 0.62, -0.95, 0.035);
    g.fillStyle = '#05070c';
    g.fill();
    rr(g, 0.28, -0.72, 0.26, 0.05, 0.02);
    g.fillStyle = '#dc2626';
    g.fill();
    circle(g, 0, 0, R);
    stroke(g, 'rgba(226,232,240,.7)', lw);
  },

  // Tramo de riel de acople con cremallera y su piñón, partido por un extremo
  n_rail(g, rnd, lw) {
    g.rotate(0.6);
    let rail = [-0.95, -0.2, 0.82, -0.2, 0.95, 0.02, 0.85, 0.2, -0.95, 0.2];
    rail = torn(rnd, rail, 1, 4, 0.08);
    const P = (c) => poly(c, rail);
    slab(g, rail, 0.08, '#0b1018');
    P(g);
    g.fillStyle = metal(g, '#6b7686', '#eef2f7', '#141a24', -0.95, -0.2, -0.95, 0.2);
    g.fill();
    // Ala superior del perfil y alma
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(-0.95, -0.2, 1.75, 0.06);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-0.95, 0.12, 1.8, 0.08);
    // Cremallera: dientes con cara iluminada
    for (let i = 0; i < 14; i++) {
      const x = -0.92 + i * 0.125;
      poly(g, [x, -0.2, x + 0.03, -0.32, x + 0.08, -0.32, x + 0.11, -0.2]);
      g.fillStyle = metal(g, '#94a3b8', '#ffffff', '#1e293b', x, -0.32, x + 0.11, -0.2);
      g.fill();
    }
    // Agujeros de anclaje
    for (let i = 0; i < 4; i++) hole(g, -0.75 + i * 0.42, 0.02, 0.045, lw);
    // Piñón engranado (un diente partido)
    const cx = -0.35;
    const cy = -0.55;
    const teeth = 12;
    const gear = [];
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * TAU;
      const r = i % 2 ? 0.25 : i === 6 ? 0.25 : 0.32;
      gear.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.save();
    g.translate(0.04, 0.05);
    poly(g, gear);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    poly(g, gear);
    g.fillStyle = metal(g, '#8b95a5', '#f8fafc', '#1f2733', cx - 0.32, cy - 0.32, cx + 0.32, cy + 0.32);
    g.fill();
    bevel(g, (c) => poly(c, gear), 0.04, 'rgba(255,255,255,.35)');
    circle(g, cx, cy, 0.14);
    g.fillStyle = 'rgba(15,23,42,.5)';
    g.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      hole(g, cx + Math.cos(a) * 0.19, cy + Math.sin(a) * 0.19, 0.025, lw);
    }
    bolt(g, cx, cy, 0.06, 0.2);
    stencil(g, 'DK-RAIL', 0.25, 0.05, 0.09, '#0f172a', 0, 0.5);
    scratches(g, rnd, 8, P, lw, 0.28, 0);
    scorch(g, 0.85, 0, 0.4, 0.6);
    ao(g, P, 0.12, 0.3);
    bevel(g, P, 0.05);
    freshEdge(g, rail, 1, 5, lw, 'rgba(255,240,220,.85)');
    P(g);
    stroke(g, 'rgba(226,232,240,.75)', lw);
  },
};
