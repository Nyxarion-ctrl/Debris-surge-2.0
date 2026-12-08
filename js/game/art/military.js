// Categoría MILITAR — restos de defensa orbital de 2041 (recubrimiento furtivo gris
// oscuro, acentos azules). Todo destruido o arrancado. 8 diseños.
import {
  TAU, poly, rr, circle, regular, metal, cyl, radial, shade, rivets, line, stroke,
  torn, scorch, heatTint, carbon, cracks, wires,
} from './kit.js';

// Recubrimiento absorbente de radar: gris muy oscuro con facetas
const RAM = (g, x0 = -1, y0 = -1, x1 = 1, y1 = 1) => metal(g, '#2a3140', '#566174', '#07090d', x0, y0, x1, y1);

function stencil(g, txt, x, y, s) {
  g.fillStyle = 'rgba(191,219,254,.65)';
  g.font = `700 ${s}px monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(txt, x, y);
}

export const MILITARY = {
  // Proyectil de cañón de riel: núcleo de tungsteno y pétalos del sabot separándose
  m_slug(g, rnd, lw) {
    g.rotate(0.75);
    // Pétalos del sabot abriéndose
    for (const s of [-1, 1]) {
      g.save();
      g.rotate(s * 0.35);
      poly(g, [s * 0.12, -0.55, s * 0.42, -0.45, s * 0.42, 0.55, s * 0.14, 0.62]);
      g.fillStyle = metal(g, '#64748b', '#cbd5e1', '#1e293b');
      g.fill();
      stroke(g, 'rgba(147,197,253,.6)', lw);
      g.restore();
    }
    // Penetrador de tungsteno con punta fundida
    rr(g, -0.11, -0.98, 0.22, 1.9, 0.08);
    g.fillStyle = cyl(g, -0.11, 0.11, '#52525b', '#e4e4e7', '#18181b');
    g.fill();
    poly(g, [-0.11, -0.9, 0, -1.08, 0.11, -0.9]);
    g.fillStyle = radial(g, 0, -0.98, 0.2, [[0, '#fff7ed'], [0.5, '#fb923c'], [1, '#7c2d12']]);
    g.fill();
    heatTint(g, 0, 0.8, 0, -1, 0.5);
  },

  // Cápsula de sensores de un satélite espía, partida, con la lente agrietada
  m_pod(g, rnd, lw) {
    g.rotate(-0.4);
    let pts = [-0.55, -0.9, 0.55, -0.9, 0.62, 0.55, 0, 0.95, -0.62, 0.55];
    pts = torn(rnd, pts, 3, 5, 0.18);
    poly(g, pts);
    g.fillStyle = RAM(g);
    g.fill();
    poly(g, pts);
    shade(g, 0.4);
    // Facetas furtivas
    line(g, [-0.55, -0.9, 0, -0.3, 0.55, -0.9], 'rgba(148,163,184,.35)', lw);
    line(g, [0, -0.3, 0, 0.6], 'rgba(148,163,184,.25)', lw);
    // Lente agrietada
    circle(g, 0, -0.35, 0.3);
    g.fillStyle = radial(g, -0.08, -0.43, 0.32, [[0, '#dbeafe'], [0.3, '#3b82f6'], [1, '#0b1336']]);
    g.fill();
    cracks(g, rnd, 0.05, -0.32, 0.6, 3, 'rgba(219,234,254,.85)', lw * 0.9, (c) => circle(c, 0, -0.35, 0.3));
    circle(g, 0, -0.35, 0.3);
    stroke(g, '#60a5fa', lw * 1.5);
    wires(g, rnd, -0.1, 0.75, Math.PI / 2, 3, 0.35, 0.05);
    poly(g, pts);
    stroke(g, 'rgba(96,165,250,.7)', lw * 1.2);
  },

  // Dron orbital de vigilancia destrozado (casco facetado, un propulsor arrancado)
  m_drone(g, rnd, lw) {
    // Alas facetadas (la derecha rota)
    let wing = [0.3, -0.15, 1.0, 0.1, 0.95, 0.35, 0.3, 0.3];
    wing = torn(rnd, wing, 1, 4, 0.12);
    poly(g, [-0.3, -0.15, -1.0, 0.1, -0.95, 0.35, -0.3, 0.3]);
    g.fillStyle = RAM(g);
    g.fill();
    poly(g, wing);
    g.fill();
    // Fuselaje en diamante
    poly(g, [0, -0.95, 0.38, -0.1, 0.25, 0.8, -0.25, 0.8, -0.38, -0.1]);
    g.fillStyle = RAM(g);
    g.fill();
    line(g, [0, -0.95, 0, 0.8], 'rgba(148,163,184,.35)', lw);
    line(g, [-0.38, -0.1, 0.38, -0.1], 'rgba(148,163,184,.25)', lw);
    // Visor de sensores
    poly(g, [-0.15, -0.45, 0.15, -0.45, 0.08, -0.2, -0.08, -0.2]);
    g.fillStyle = '#1d4ed8';
    g.fill();
    // Propulsor izquierdo sano, el derecho arrancado (cables)
    rr(g, -0.7, 0.3, 0.2, 0.22, 0.04);
    g.fillStyle = metal(g, '#64748b', '#e2e8f0', '#0f172a', -0.7, 0.3, -0.5, 0.52);
    g.fill();
    wires(g, rnd, 0.62, 0.38, 0.9, 3, 0.35, 0.045);
    scorch(g, 0.65, 0.25, 0.5, 0.8);
    poly(g, [0, -0.95, 0.38, -0.1, 0.25, 0.8, -0.25, 0.8, -0.38, -0.1]);
    stroke(g, '#60a5fa', lw * 1.3);
  },

  // Fragmento de ala de caza orbital con borde furtivo y marcas de escuadrón
  m_wing(g, rnd, lw) {
    g.rotate(0.2);
    let pts = [-0.95, 0.5, 0.2, -0.95, 0.95, -0.85, 0.55, 0.6];
    pts = torn(rnd, pts, 3, 7, 0.2);
    poly(g, pts);
    g.fillStyle = RAM(g);
    g.fill();
    poly(g, pts);
    shade(g, 0.35);
    // Líneas de paneles en diente de sierra (furtivas)
    g.strokeStyle = 'rgba(148,163,184,.35)';
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(-0.6, 0.35);
    for (let i = 0; i < 5; i++) g.lineTo(-0.45 + i * 0.22, (i % 2 ? 0.12 : 0.25) - i * 0.18);
    g.stroke();
    // Marca de escuadrón
    poly(g, [0.25, -0.55, 0.45, -0.45, 0.35, -0.25]);
    g.fillStyle = '#3b82f6';
    g.fill();
    stencil(g, 'VX-7', 0.0, 0.05, 0.2);
    scorch(g, 0.55, 0.45, 0.6, 0.8);
    poly(g, pts);
    stroke(g, 'rgba(96,165,250,.75)', lw * 1.3);
  },

  // Placa de blindaje compuesto con impactos (capas de cerámica y aramida a la vista)
  m_armor(g, rnd, lw) {
    g.rotate(-0.1);
    let pts = [-0.9, -0.75, 0.9, -0.75, 0.9, 0.75, -0.9, 0.75];
    pts = torn(rnd, pts, 0, 6, 0.16);
    // Capas vistas de canto
    for (const [o, c] of [[0.12, '#facc15'], [0.06, '#e5e7eb']]) {
      poly(g, pts.map((v) => v + o));
      g.fillStyle = c;
      g.fill();
    }
    poly(g, pts);
    g.fillStyle = metal(g, '#3b4252', '#8892a6', '#0b0f17');
    g.fill();
    // Celdas cerámicas hexagonales
    g.strokeStyle = 'rgba(191,219,254,.25)';
    g.lineWidth = lw * 1.2;
    for (let r = -1; r <= 1; r++) {
      for (let c = -2; c <= 2; c++) {
        poly(g, regular(6, 0.22, 0).map((v, i) => v + (i % 2 ? r * 0.38 : c * 0.36 + (r % 2 ? 0.18 : 0))));
        g.stroke();
      }
    }
    // Impactos con cráter y grietas radiales
    for (const [x, y, s] of [[-0.35, 0.1, 0.16], [0.4, -0.3, 0.11]]) {
      circle(g, x, y, s);
      g.fillStyle = radial(g, x, y, s, [[0, '#020409'], [0.7, '#1f2937'], [1, 'rgba(0,0,0,0)']]);
      g.fill();
      cracks(g, rnd, x, y, s * 5, 4, 'rgba(2,6,23,.65)', lw, (c) => poly(c, pts));
      scorch(g, x, y, s * 2.8, 0.55);
    }
    poly(g, pts);
    stroke(g, '#60a5fa', lw * 1.3);
  },

  // Emisor láser de defensa arrancado de su base (disipadores y óptica)
  m_laser(g, rnd, lw) {
    g.rotate(-0.6);
    // Disipadores de calor
    for (let i = 0; i < 6; i++) {
      const x = -0.55 + i * 0.13;
      rr(g, x, -0.5, 0.07, 1.0, 0.02);
      g.fillStyle = metal(g, '#9ca3af', '#f3f4f6', '#374151', x, -0.5, x + 0.07, 0.5);
      g.fill();
    }
    // Tubo emisor
    rr(g, -0.2, -0.22, 1.12, 0.44, 0.08);
    g.fillStyle = metal(g, '#3b4456', '#c7d2fe', '#0b0f1a', -0.2, -0.22, -0.2, 0.22);
    g.fill();
    // Óptica de salida
    circle(g, 0.92, 0, 0.2);
    g.fillStyle = radial(g, 0.88, -0.04, 0.2, [[0, '#e0e7ff'], [0.4, '#60a5fa'], [1, '#1e1b4b']]);
    g.fill();
    circle(g, 0.92, 0, 0.2);
    stroke(g, '#93c5fd', lw * 1.3);
    // Base arrancada
    let base = [-0.95, -0.35, -0.6, -0.35, -0.6, 0.35, -0.95, 0.35];
    base = torn(rnd, base, 3, 4, 0.12);
    poly(g, base);
    g.fillStyle = RAM(g);
    g.fill();
    wires(g, rnd, -0.95, 0, Math.PI, 3, 0.3, 0.05);
    scorch(g, -0.8, 0, 0.45, 0.7);
  },

  // Módulo de guerra electrónica con antenas de látigo partidas
  m_jammer(g, rnd, lw) {
    g.rotate(0.25);
    // Antenas (dos rotas)
    const ants = [[-0.45, -0.98, false], [-0.15, -0.95, true], [0.15, -1.0, false], [0.45, -0.8, true]];
    for (const [x, y, broken] of ants) {
      line(g, broken ? [x, -0.35, x + 0.1, y, x + 0.28, y + 0.15] : [x, -0.35, x, y], '#cbd5e1', 0.045);
      circle(g, broken ? x + 0.28 : x, broken ? y + 0.15 : y, 0.04);
      g.fillStyle = '#60a5fa';
      g.fill();
    }
    // Caja
    let pts = [-0.75, -0.38, 0.75, -0.38, 0.75, 0.82, -0.75, 0.82];
    pts = torn(rnd, pts, 2, 5, 0.12);
    poly(g, pts);
    g.fillStyle = RAM(g);
    g.fill();
    // Rejillas de ventilación y LEDs
    g.fillStyle = 'rgba(2,6,23,.85)';
    for (let i = 0; i < 5; i++) g.fillRect(-0.55, -0.15 + i * 0.12, 0.6, 0.05);
    for (let i = 0; i < 3; i++) {
      circle(g, 0.3 + i * 0.13, -0.2, 0.035);
      g.fillStyle = i === 1 ? '#ef4444' : '#1e3a8a';
      g.fill();
    }
    stencil(g, 'EW', 0.43, 0.45, 0.26);
    poly(g, pts);
    stroke(g, '#60a5fa', lw * 1.2);
  },

  // Misil interceptor partido por la mitad: interior a la vista
  m_missile(g, rnd, lw) {
    g.rotate(-0.8);
    // Aletas de cola
    for (const s of [-1, 1]) {
      poly(g, [s * 0.18, 0.45, s * 0.55, 0.98, s * 0.18, 0.88]);
      g.fillStyle = RAM(g);
      g.fill();
    }
    // Cuerpo (termina en corte irregular arriba)
    let body = [-0.18, 0.95, -0.18, -0.55, 0.18, -0.55, 0.18, 0.95];
    body = torn(rnd, body, 1, 5, 0.1);
    poly(g, body);
    g.fillStyle = cyl(g, -0.18, 0.18, '#94a3b8', '#f1f5f9', '#1e293b');
    g.fill();
    // Sección interior expuesta en el corte
    rr(g, -0.14, -0.6, 0.28, 0.2, 0.03);
    g.fillStyle = '#111827';
    g.fill();
    wires(g, rnd, 0, -0.6, -Math.PI / 2, 4, 0.4, 0.04);
    // Bandas
    g.fillStyle = '#2563eb';
    g.fillRect(-0.18, -0.15, 0.36, 0.08);
    g.fillStyle = '#facc15';
    g.fillRect(-0.18, 0.05, 0.36, 0.04);
    scorch(g, 0, -0.5, 0.45, 0.8);
    rr(g, -0.12, 0.88, 0.24, 0.1, 0.03);
    g.fillStyle = '#0b0f17';
    g.fill();
  },
};
