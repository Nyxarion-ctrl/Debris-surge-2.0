// Categoría RAREZA — basura espacial insólita (muchas inspiradas en objetos que de verdad se
// perdieron en órbita): un guante de astronauta, una bolsa de herramientas, un inodoro de
// estación, un patito de goma con casco y un descapotable rojo. Salen muy poco y dan puntos
// extra con su propio rótulo: son el «¡mira lo que salió!» de la partida.
// Sin marcas ni personajes reales. Se dibujan una vez (sprites.js): no cuestan por fotograma.
import { TAU, poly, rr, circle, radial, metal, stroke, halo, line, gloss, rivets } from './kit.js';

export const ODDITY = {
  // Guante de astronauta (blanco, con anillo de muñeca azul y palma gris)
  o_glove(g, rnd, lw) {
    halo(g, '#f472b6', 0.35, 1.5);
    const hand = () => {
      g.beginPath();
      g.moveTo(-0.42, 0.55);
      g.quadraticCurveTo(-0.62, 0.05, -0.5, -0.3);
      // dedos
      for (const [x, h] of [[-0.42, -0.78], [-0.16, -0.92], [0.1, -0.88], [0.34, -0.7]]) {
        g.quadraticCurveTo(x - 0.02, h - 0.05, x + 0.12, h);
        g.quadraticCurveTo(x + 0.25, h + 0.06, x + 0.22, -0.3);
      }
      g.quadraticCurveTo(0.72, -0.28, 0.82, 0.02); // pulgar
      g.quadraticCurveTo(0.8, 0.22, 0.5, 0.2);
      g.quadraticCurveTo(0.48, 0.45, 0.42, 0.55);
      g.closePath();
    };
    hand();
    g.fillStyle = metal(g, '#e5e7eb', '#ffffff', '#64748b', -0.6, -0.9, 0.8, 0.6);
    g.fill();
    stroke(g, 'rgba(15,23,42,.65)', lw * 1.4);
    // palma de goma gris y costuras de los dedos
    g.save();
    hand();
    g.clip();
    g.fillStyle = 'rgba(71,85,105,.55)';
    g.fillRect(-0.6, 0.05, 1.5, 0.5);
    for (const x of [-0.2, 0.05, 0.3]) line(g, [x, -0.3, x + 0.02, -0.75], 'rgba(100,116,139,.7)', lw);
    g.restore();
    // anillo de muñeca (conector del traje)
    rr(g, -0.5, 0.52, 1.0, 0.3, 0.08);
    g.fillStyle = metal(g, '#2563eb', '#93c5fd', '#1e3a8a', -0.5, 0.52, 0.5, 0.82);
    g.fill();
    stroke(g, 'rgba(15,23,42,.7)', lw);
    rivets(g, [-0.36, 0.67, 0, 0.67, 0.36, 0.67], 0.045);
    gloss(g, -0.5, -0.8, 0.2, 0.2, 0.3);
  },

  // Bolsa de herramientas (lona naranja con cierre, asa y una llave asomando)
  o_toolbag(g, rnd, lw) {
    halo(g, '#fb923c', 0.35, 1.5);
    // llave inglesa asomando
    g.save();
    g.rotate(-0.5);
    rr(g, -0.06, -1.0, 0.12, 0.7, 0.04);
    g.fillStyle = metal(g, '#94a3b8', '#f8fafc', '#334155', -0.1, -1, 0.1, -0.3);
    g.fill();
    circle(g, 0, -1.0, 0.13);
    g.fill();
    circle(g, 0, -1.05, 0.06);
    g.fillStyle = '#0b1220';
    g.fill();
    g.restore();
    // cuerpo de la bolsa
    rr(g, -0.78, -0.35, 1.56, 0.95, 0.22);
    g.fillStyle = radial(g, -0.3, -0.2, 1.3, [[0, '#fdba74'], [0.55, '#ea580c'], [1, '#7c2d12']]);
    g.fill();
    stroke(g, 'rgba(67,20,7,.8)', lw * 1.4);
    // cierre y bolsillo
    line(g, [-0.7, -0.2, 0.7, -0.2], 'rgba(30,41,59,.85)', lw * 2.2);
    for (let i = -6; i <= 6; i++) line(g, [i * 0.1, -0.24, i * 0.1, -0.16], 'rgba(203,213,225,.8)', lw * 0.8);
    rr(g, -0.45, 0.08, 0.9, 0.38, 0.08);
    stroke(g, 'rgba(67,20,7,.65)', lw);
    // asa
    g.beginPath();
    g.arc(0, -0.35, 0.34, Math.PI, 0);
    stroke(g, '#1e293b', lw * 3.5);
    // etiqueta reflectante
    rr(g, 0.42, 0.18, 0.22, 0.14, 0.03);
    g.fillStyle = '#e2e8f0';
    g.fill();
    gloss(g, -0.78, -0.35, 0.3, 0.2, 0.25);
  },

  // Inodoro de estación espacial (con barras para sujetarse y tubo de succión)
  o_toilet(g, rnd, lw) {
    halo(g, '#7dd3fc', 0.35, 1.5);
    // tanque trasero
    rr(g, -0.5, -0.92, 1.0, 0.5, 0.1);
    g.fillStyle = metal(g, '#e2e8f0', '#ffffff', '#64748b', -0.5, -0.92, 0.5, -0.42);
    g.fill();
    stroke(g, 'rgba(15,23,42,.6)', lw);
    // taza vista de lado
    g.beginPath();
    g.moveTo(-0.62, -0.38);
    g.lineTo(0.66, -0.38);
    g.quadraticCurveTo(0.6, 0.35, 0.22, 0.42);
    g.lineTo(0.22, 0.78);
    g.lineTo(-0.3, 0.78);
    g.lineTo(-0.3, 0.42);
    g.quadraticCurveTo(-0.62, 0.3, -0.62, -0.38);
    g.closePath();
    g.fillStyle = radial(g, -0.2, -0.2, 1.1, [[0, '#ffffff'], [0.6, '#e2e8f0'], [1, '#94a3b8']]);
    g.fill();
    stroke(g, 'rgba(15,23,42,.6)', lw * 1.2);
    // asiento (aro) y tapa abierta
    rr(g, -0.7, -0.48, 1.42, 0.12, 0.06);
    g.fillStyle = '#cbd5e1';
    g.fill();
    stroke(g, 'rgba(15,23,42,.5)', lw);
    // barras para los pies y tubo de succión amarillo
    line(g, [-0.75, 0.25, -0.95, 0.75], '#94a3b8', lw * 3);
    line(g, [0.78, 0.2, 0.98, 0.72], '#94a3b8', lw * 3);
    g.beginPath();
    g.moveTo(0.55, -0.3);
    g.bezierCurveTo(0.95, -0.4, 1.0, 0.1, 0.78, 0.3);
    stroke(g, '#facc15', lw * 3.2);
    stroke(g, 'rgba(120,53,15,.5)', lw);
    // luz de servicio
    circle(g, -0.28, -0.68, 0.07);
    g.fillStyle = '#22d3ee';
    g.fill();
    gloss(g, -0.6, -0.9, 0.1, 0.0, 0.3);
  },

  // Patito de goma con casco de astronauta
  o_duck(g, rnd, lw) {
    halo(g, '#fde047', 0.4, 1.55);
    // cuerpo
    g.beginPath();
    g.ellipse(0.05, 0.3, 0.75, 0.48, 0, 0, TAU);
    g.fillStyle = radial(g, -0.2, 0.1, 0.9, [[0, '#fef08a'], [0.6, '#facc15'], [1, '#a16207']]);
    g.fill();
    stroke(g, 'rgba(113,63,18,.7)', lw * 1.3);
    // cola
    poly(g, [0.68, 0.12, 0.95, -0.12, 0.78, 0.32]);
    g.fillStyle = '#eab308';
    g.fill();
    // cabeza
    circle(g, -0.25, -0.32, 0.38);
    g.fillStyle = radial(g, -0.35, -0.45, 0.45, [[0, '#fef9c3'], [0.6, '#facc15'], [1, '#ca8a04']]);
    g.fill();
    stroke(g, 'rgba(113,63,18,.7)', lw * 1.2);
    // pico y ojo
    g.beginPath();
    g.ellipse(-0.68, -0.25, 0.2, 0.09, -0.1, 0, TAU);
    g.fillStyle = '#f97316';
    g.fill();
    circle(g, -0.36, -0.42, 0.06);
    g.fillStyle = '#0f172a';
    g.fill();
    circle(g, -0.38, -0.44, 0.02);
    g.fillStyle = '#ffffff';
    g.fill();
    // casco de cristal con aro metálico
    circle(g, -0.25, -0.32, 0.55);
    g.fillStyle = 'rgba(186,230,253,.22)';
    g.fill();
    stroke(g, 'rgba(224,242,254,.85)', lw * 1.4);
    g.beginPath();
    g.arc(-0.25, -0.32, 0.47, Math.PI * 1.1, Math.PI * 1.45);
    stroke(g, 'rgba(255,255,255,.85)', lw * 2.2);
    g.beginPath();
    g.ellipse(-0.25, 0.2, 0.42, 0.1, 0, 0, TAU);
    g.fillStyle = metal(g, '#94a3b8', '#f8fafc', '#334155', -0.67, 0.1, 0.17, 0.3);
    g.fill();
  },

  // Descapotable rojo flotando (genérico: sin marca), con los faros encendidos
  o_car(g, rnd, lw) {
    halo(g, '#f43f5e', 0.4, 1.55);
    // carrocería
    g.beginPath();
    g.moveTo(-0.95, 0.15);
    g.quadraticCurveTo(-0.95, -0.12, -0.7, -0.18);
    g.lineTo(-0.25, -0.22);
    g.quadraticCurveTo(-0.1, -0.42, 0.18, -0.42);
    g.lineTo(0.3, -0.24);
    g.lineTo(0.82, -0.18);
    g.quadraticCurveTo(0.98, -0.12, 0.98, 0.12);
    g.lineTo(0.9, 0.3);
    g.lineTo(-0.88, 0.3);
    g.closePath();
    g.fillStyle = metal(g, '#dc2626', '#fecaca', '#7f1d1d', -0.9, -0.4, 0.9, 0.3);
    g.fill();
    stroke(g, 'rgba(69,10,10,.85)', lw * 1.3);
    // parabrisas y asientos
    poly(g, [-0.22, -0.22, -0.06, -0.4, 0.04, -0.4, -0.08, -0.22]);
    g.fillStyle = 'rgba(186,230,253,.6)';
    g.fill();
    stroke(g, 'rgba(15,23,42,.5)', lw);
    rr(g, 0.1, -0.36, 0.14, 0.14, 0.03);
    rr(g, 0.32, -0.34, 0.14, 0.12, 0.03);
    g.fillStyle = '#1f2937';
    g.fill();
    // línea de puertas y brillo
    line(g, [-0.1, -0.15, -0.1, 0.22], 'rgba(69,10,10,.6)', lw);
    gloss(g, -0.9, -0.3, 0.6, -0.05, 0.35);
    // ruedas
    for (const x of [-0.55, 0.55]) {
      circle(g, x, 0.32, 0.2);
      g.fillStyle = '#111827';
      g.fill();
      circle(g, x, 0.32, 0.09);
      g.fillStyle = metal(g, '#94a3b8', '#f8fafc', '#334155', x - 0.1, 0.22, x + 0.1, 0.42);
      g.fill();
    }
    // faros
    circle(g, 0.9, -0.02, 0.06);
    g.fillStyle = '#fef9c3';
    g.fill();
  },
};
