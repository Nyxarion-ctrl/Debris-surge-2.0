// Categoría MILITAR — restos de defensa orbital de 2041 (recubrimiento furtivo gris
// oscuro, acentos azules). Todo destruido o arrancado. 8 diseños.
// 2.0: facetas furtivas con luz propia por cara, grosor, biseles, tornillería, marcas
// de escuadrón y daños más ricos; mismas siluetas y puntos de luz animados.
import {
  poly, rr, circle, regular, metal, cyl, radial, shade, line, stroke,
  torn, scorch, heatTint, cracks, wires,
  slab, bevel, ao, scratches, bolt, freshEdge, spec, stripes,
} from './kit.js';

// Recubrimiento absorbente de radar: gris muy oscuro con facetas
const RAM = (g, x0 = -1, y0 = -1, x1 = 1, y1 = 1) => metal(g, '#2a3140', '#566174', '#07090d', x0, y0, x1, y1);

function stencil(g, txt, x, y, s, color = 'rgba(191,219,254,.65)') {
  g.fillStyle = color;
  g.font = `700 ${s}px monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(txt, x, y);
}

// Cara facetada: cada triángulo recibe una luz distinta según hacia dónde mira
function facet(g, pts, k) {
  poly(g, pts);
  const v = Math.round(40 + k * 60);
  g.fillStyle = `rgba(${v},${v + 8},${v + 22},.55)`;
  g.fill();
}

// Línea de panel furtiva: surco oscuro con canto claro
function seam(g, pts, lw) {
  line(g, pts, 'rgba(2,6,23,.7)', lw * 1.3);
  line(g, pts.map((v, i) => v + (i % 2 ? 0.012 : 0.012)), 'rgba(148,163,184,.3)', lw * 0.6);
}

export const MILITARY = {
  // Proyectil de cañón de riel: núcleo de tungsteno y pétalos del sabot separándose
  m_slug(g, rnd, lw) {
    g.rotate(0.75);
    // Pétalos del sabot abriéndose (cara interior ranurada)
    for (const s of [-1, 1]) {
      g.save();
      g.rotate(s * 0.35);
      const pet = [s * 0.12, -0.55, s * 0.42, -0.45, s * 0.42, 0.55, s * 0.14, 0.62];
      g.save();
      g.translate(0.04, 0.05);
      poly(g, pet);
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fill();
      g.restore();
      poly(g, pet);
      g.fillStyle = metal(g, '#64748b', '#cbd5e1', '#1e293b');
      g.fill();
      for (let i = 0; i < 5; i++) {
        const y = -0.38 + i * 0.2;
        line(g, [s * 0.15, y, s * 0.4, y + 0.02], 'rgba(15,23,42,.6)', lw);
      }
      bevel(g, (c) => poly(c, pet), 0.04, 'rgba(255,255,255,.35)');
      poly(g, pet);
      stroke(g, 'rgba(147,197,253,.65)', lw);
      g.restore();
    }
    // Penetrador de tungsteno con bandas de guía y punta fundida
    rr(g, -0.08, -0.94, 0.22, 1.9, 0.08);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    rr(g, -0.11, -0.98, 0.22, 1.9, 0.08);
    g.fillStyle = cyl(g, -0.11, 0.11, '#52525b', '#e4e4e7', '#18181b');
    g.fill();
    for (let i = 0; i < 6; i++) {
      const y = -0.3 + i * 0.18;
      g.fillStyle = cyl(g, -0.11, 0.11, '#3f3f46', '#a1a1aa', '#09090b');
      g.fillRect(-0.11, y, 0.22, 0.05);
    }
    // Estabilizadores traseros
    for (const s of [-1, 1]) {
      poly(g, [s * 0.11, 0.6, s * 0.24, 0.92, s * 0.11, 0.9]);
      g.fillStyle = metal(g, '#52525b', '#d4d4d8', '#18181b');
      g.fill();
    }
    poly(g, [-0.11, -0.9, 0, -1.08, 0.11, -0.9]);
    g.fillStyle = radial(g, 0, -0.98, 0.2, [[0, '#fff7ed'], [0.5, '#fb923c'], [1, '#7c2d12']]);
    g.fill();
    heatTint(g, 0, 0.8, 0, -1, 0.55);
    // Gotas de metal fundido desprendiéndose de la punta
    for (let i = 0; i < 3; i++) {
      circle(g, (rnd() - 0.5) * 0.2, -0.85 + rnd() * 0.15, 0.02 + rnd() * 0.015);
      g.fillStyle = '#fdba74';
      g.fill();
    }
    spec(g, -0.04, -0.4, 0.03, 0.35, 0.5, 0);
  },

  // Cápsula de sensores de un satélite espía, partida, con la lente agrietada
  m_pod(g, rnd, lw) {
    g.rotate(-0.4);
    let pts = [-0.55, -0.9, 0.55, -0.9, 0.62, 0.55, 0, 0.95, -0.62, 0.55];
    pts = torn(rnd, pts, 3, 5, 0.18);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.1, '#04060a');
    P(g);
    g.fillStyle = RAM(g);
    g.fill();
    // Facetas furtivas con luz por cara
    g.save();
    P(g);
    g.clip();
    facet(g, [-0.55, -0.9, 0, -0.3, -0.62, 0.55], 0.55);
    facet(g, [0.55, -0.9, 0, -0.3, 0.62, 0.55], 0.15);
    facet(g, [-0.55, -0.9, 0.55, -0.9, 0, -0.3], 0.75);
    facet(g, [-0.62, 0.55, 0, -0.3, 0, 0.95], 0.35);
    facet(g, [0.62, 0.55, 0, -0.3, 0, 0.95], 0.05);
    g.restore();
    P(g);
    shade(g, 0.4);
    seam(g, [-0.55, -0.9, 0, -0.3, 0.55, -0.9], lw);
    seam(g, [0, -0.3, 0, 0.6], lw);
    seam(g, [-0.62, 0.55, 0, -0.3, 0.62, 0.55], lw);
    // Banda de estado azul y tornillos
    poly(g, [-0.5, 0.25, 0.5, 0.25, 0.47, 0.32, -0.47, 0.32]);
    g.fillStyle = '#1d4ed8';
    g.fill();
    for (const [x, y] of [[-0.42, -0.75], [0.42, -0.75], [-0.5, 0.45], [0.5, 0.45]]) bolt(g, x, y, 0.03, 0.3, '#64748b');
    // Lente agrietada con anillos del objetivo
    circle(g, 0, -0.35, 0.36);
    g.fillStyle = metal(g, '#1e293b', '#94a3b8', '#020617', -0.36, -0.71, 0.36, 0.01);
    g.fill();
    circle(g, 0, -0.35, 0.3);
    g.fillStyle = radial(g, -0.08, -0.43, 0.32, [[0, '#dbeafe'], [0.3, '#3b82f6'], [1, '#0b1336']]);
    g.fill();
    for (const r of [0.22, 0.14]) {
      circle(g, 0, -0.35, r);
      g.strokeStyle = 'rgba(147,197,253,.35)';
      g.lineWidth = lw;
      g.stroke();
    }
    circle(g, 0, -0.35, 0.07);
    g.fillStyle = '#020617';
    g.fill();
    spec(g, -0.1, -0.46, 0.1, 0.05, 0.8);
    cracks(g, rnd, 0.05, -0.32, 0.6, 3, 'rgba(219,234,254,.85)', lw * 0.9, (c) => circle(c, 0, -0.35, 0.3));
    circle(g, 0, -0.35, 0.3);
    stroke(g, '#60a5fa', lw * 1.5);
    stencil(g, 'SIG-4', 0, 0.05, 0.12);
    wires(g, rnd, -0.1, 0.75, Math.PI / 2, 3, 0.35, 0.05);
    bevel(g, P, 0.05, 'rgba(191,219,254,.3)');
    freshEdge(g, pts, 3, 8, lw, 'rgba(191,219,254,.6)');
    P(g);
    stroke(g, 'rgba(96,165,250,.75)', lw * 1.2);
  },

  // Dron orbital de vigilancia destrozado (casco facetado, un propulsor arrancado)
  m_drone(g, rnd, lw) {
    // Alas facetadas (la derecha rota)
    let wing = [0.3, -0.15, 1.0, 0.1, 0.95, 0.35, 0.3, 0.3];
    wing = torn(rnd, wing, 1, 4, 0.12);
    const wingL = [-0.3, -0.15, -1.0, 0.1, -0.95, 0.35, -0.3, 0.3];
    const fus = [0, -0.95, 0.38, -0.1, 0.25, 0.8, -0.25, 0.8, -0.38, -0.1];
    for (const w of [wingL, wing]) {
      slab(g, w, 0.06, '#04060a');
      poly(g, w);
      g.fillStyle = RAM(g);
      g.fill();
      g.save();
      poly(g, w);
      g.clip();
      // borde de ataque más claro
      poly(g, [w[0], w[1], w[2], w[3], w[2], w[3] + 0.08, w[0], w[1] + 0.08]);
      g.fillStyle = 'rgba(148,163,184,.3)';
      g.fill();
      g.restore();
      seam(g, [w[0] + (w[2] - w[0]) * 0.5, w[1] + 0.05, w[0] + (w[2] - w[0]) * 0.5, w[7] - 0.02], lw);
    }
    // Marca de escuadrón en el ala sana
    poly(g, [-0.78, 0.15, -0.6, 0.1, -0.66, 0.25]);
    g.fillStyle = '#3b82f6';
    g.fill();
    // Fuselaje en diamante con facetas
    slab(g, fus, 0.08, '#04060a');
    poly(g, fus);
    g.fillStyle = RAM(g);
    g.fill();
    facet(g, [0, -0.95, -0.38, -0.1, 0, -0.1], 0.7);
    facet(g, [0, -0.95, 0.38, -0.1, 0, -0.1], 0.3);
    facet(g, [-0.38, -0.1, -0.25, 0.8, 0, 0.8, 0, -0.1], 0.45);
    facet(g, [0.38, -0.1, 0.25, 0.8, 0, 0.8, 0, -0.1], 0.08);
    seam(g, [0, -0.95, 0, 0.8], lw);
    seam(g, [-0.38, -0.1, 0.38, -0.1], lw);
    // Visor de sensores con reflejo
    poly(g, [-0.15, -0.45, 0.15, -0.45, 0.08, -0.2, -0.08, -0.2]);
    g.fillStyle = metal(g, '#1d4ed8', '#93c5fd', '#0b1336', -0.15, -0.45, 0.15, -0.2);
    g.fill();
    spec(g, -0.05, -0.4, 0.06, 0.025, 0.7);
    // Chevrons de la nariz
    for (let i = 0; i < 2; i++) line(g, [-0.12, 0.2 + i * 0.1, 0, 0.28 + i * 0.1, 0.12, 0.2 + i * 0.1], '#60a5fa', lw * 1.4);
    // Propulsor izquierdo sano con tobera; el derecho arrancado (cables)
    rr(g, -0.72, 0.28, 0.24, 0.26, 0.05);
    g.fillStyle = cyl(g, -0.72, -0.48, '#475569', '#e2e8f0', '#0f172a');
    g.fill();
    g.beginPath();
    g.ellipse(-0.6, 0.55, 0.1, 0.04, 0, 0, Math.PI * 2);
    g.fillStyle = '#020617';
    g.fill();
    g.strokeStyle = 'rgba(96,165,250,.7)';
    g.lineWidth = lw;
    g.stroke();
    wires(g, rnd, 0.62, 0.38, 0.9, 3, 0.35, 0.045);
    scorch(g, 0.65, 0.25, 0.5, 0.8);
    for (const [x, y] of [[-0.18, 0.55], [0.18, 0.55], [-0.2, -0.05], [0.2, -0.05]]) bolt(g, x, y, 0.025, 0, '#64748b');
    scratches(g, rnd, 6, (c) => poly(c, fus), lw, 0.25);
    poly(g, fus);
    stroke(g, '#60a5fa', lw * 1.3);
  },

  // Fragmento de ala de caza orbital con borde furtivo y marcas de escuadrón
  m_wing(g, rnd, lw) {
    g.rotate(0.2);
    let pts = [-0.95, 0.5, 0.2, -0.95, 0.95, -0.85, 0.55, 0.6];
    pts = torn(rnd, pts, 3, 7, 0.2);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.09, '#04060a');
    P(g);
    g.fillStyle = RAM(g);
    g.fill();
    g.save();
    P(g);
    g.clip();
    // Dos planos del ala con luz distinta (quiebro furtivo)
    facet(g, [-0.95, 0.5, 0.2, -0.95, 0.4, -0.2, -0.2, 0.55], 0.6);
    facet(g, [0.2, -0.95, 0.95, -0.85, 0.55, 0.6, 0.4, -0.2], 0.2);
    // Borde de ataque de carbono-carbono
    poly(g, [-0.95, 0.5, 0.2, -0.95, 0.27, -0.88, -0.86, 0.55]);
    g.fillStyle = 'rgba(226,232,240,.35)';
    g.fill();
    // Largueros internos asomando por la rotura
    for (let i = 0; i < 4; i++) {
      const x = 0.1 + i * 0.15;
      line(g, [x, 0.25 - i * 0.18, x + 0.08, 0.7], 'rgba(148,163,184,.55)', lw * 2.2);
    }
    g.restore();
    P(g);
    shade(g, 0.35);
    // Líneas de paneles en diente de sierra (furtivas)
    const zig = [-0.6, 0.35];
    for (let i = 0; i < 5; i++) zig.push(-0.45 + i * 0.22, (i % 2 ? 0.12 : 0.25) - i * 0.18);
    seam(g, zig, lw);
    seam(g, [-0.3, 0.42, 0.55, -0.6], lw);
    // Punto de anclaje de armamento
    rr(g, -0.42, 0.05, 0.3, 0.1, 0.02);
    g.fillStyle = '#111827';
    g.fill();
    bolt(g, -0.38, 0.1, 0.025, 0, '#64748b');
    bolt(g, -0.16, 0.1, 0.025, 0, '#64748b');
    // Marca de escuadrón y número de serie
    poly(g, [0.25, -0.55, 0.45, -0.45, 0.35, -0.25]);
    g.fillStyle = '#3b82f6';
    g.fill();
    circle(g, 0.6, -0.55, 0.11);
    g.strokeStyle = '#3b82f6';
    g.lineWidth = lw * 1.6;
    g.stroke();
    circle(g, 0.6, -0.55, 0.05);
    g.fillStyle = '#93c5fd';
    g.fill();
    stencil(g, 'VX-7', 0.0, 0.05, 0.2);
    stencil(g, 'NO STEP', 0.25, 0.25, 0.08, 'rgba(191,219,254,.45)');
    scorch(g, 0.55, 0.45, 0.6, 0.8);
    scratches(g, rnd, 8, P, lw, 0.22);
    ao(g, P, 0.16, 0.35);
    bevel(g, P, 0.05, 'rgba(191,219,254,.3)');
    freshEdge(g, pts, 3, 10, lw, 'rgba(191,219,254,.55)');
    P(g);
    stroke(g, 'rgba(96,165,250,.8)', lw * 1.3);
  },

  // Placa de blindaje compuesto con impactos (capas de cerámica y aramida a la vista)
  m_armor(g, rnd, lw) {
    g.rotate(-0.1);
    let pts = [-0.9, -0.75, 0.9, -0.75, 0.9, 0.75, -0.9, 0.75];
    pts = torn(rnd, pts, 0, 6, 0.16);
    const P = (c) => poly(c, pts);
    // Capas vistas de canto: aramida amarilla y caucho
    for (const [o, c] of [[0.13, '#a16207'], [0.1, '#facc15'], [0.05, '#e5e7eb']]) {
      poly(g, pts.map((v) => v + o));
      g.fillStyle = c;
      g.fill();
    }
    P(g);
    g.fillStyle = metal(g, '#3b4252', '#8892a6', '#0b0f17');
    g.fill();
    // Celdas cerámicas hexagonales con relieve propio
    g.save();
    P(g);
    g.clip();
    for (let r = -2; r <= 2; r++) {
      for (let c = -3; c <= 3; c++) {
        const cx = c * 0.36 + (r % 2 ? 0.18 : 0);
        const cy = r * 0.38;
        const hx = regular(6, 0.2, 0).map((v, i) => v + (i % 2 ? cy : cx));
        poly(g, hx);
        g.fillStyle = metal(g, '#4b5567', '#a7b1c4', '#111725', cx - 0.2, cy - 0.2, cx + 0.2, cy + 0.2);
        g.fill();
        poly(g, hx);
        g.strokeStyle = 'rgba(2,6,23,.75)';
        g.lineWidth = lw * 1.4;
        g.stroke();
      }
    }
    g.restore();
    // Impactos con cráter, astillado y borde fundido
    for (const [x, y, s] of [[-0.35, 0.1, 0.16], [0.4, -0.3, 0.11], [0.5, 0.45, 0.07]]) {
      scorch(g, x, y, s * 2.8, 0.6);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rnd();
        poly(g, [x, y, x + Math.cos(a - 0.2) * s * 1.6, y + Math.sin(a - 0.2) * s * 1.6, x + Math.cos(a + 0.2) * s * 1.4, y + Math.sin(a + 0.2) * s * 1.4]);
        g.fillStyle = 'rgba(203,213,225,.25)';
        g.fill();
      }
      circle(g, x, y, s);
      g.fillStyle = radial(g, x, y, s, [[0, '#020409'], [0.7, '#1f2937'], [1, 'rgba(0,0,0,0)']]);
      g.fill();
      circle(g, x, y, s * 0.8);
      g.strokeStyle = 'rgba(251,146,60,.55)';
      g.lineWidth = lw * 1.2;
      g.stroke();
      cracks(g, rnd, x, y, s * 5, 4, 'rgba(2,6,23,.7)', lw, P);
    }
    stencil(g, 'CL-III', -0.55, -0.6, 0.12, 'rgba(191,219,254,.5)');
    for (const [x, y] of [[-0.8, -0.65], [0.8, -0.65], [-0.8, 0.65], [0.8, 0.65]]) bolt(g, x, y, 0.035, 0.4, '#64748b');
    ao(g, P, 0.16, 0.35);
    bevel(g, P, 0.05, 'rgba(191,219,254,.3)');
    freshEdge(g, pts, 0, 6, lw, 'rgba(191,219,254,.55)');
    P(g);
    stroke(g, '#60a5fa', lw * 1.3);
  },

  // Emisor láser de defensa arrancado de su base (disipadores y óptica)
  m_laser(g, rnd, lw) {
    g.rotate(-0.6);
    // Disipadores de calor (aletas con cara iluminada y canto)
    for (let i = 0; i < 6; i++) {
      const x = -0.55 + i * 0.13;
      rr(g, x + 0.02, -0.47, 0.07, 1.0, 0.02);
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fill();
      rr(g, x, -0.5, 0.07, 1.0, 0.02);
      g.fillStyle = cyl(g, x, x + 0.07, '#6b7280', '#f3f4f6', '#1f2937');
      g.fill();
    }
    // Tubo emisor con bobinas de bombeo
    rr(g, -0.2, -0.22, 1.12, 0.44, 0.08);
    g.fillStyle = metal(g, '#3b4456', '#c7d2fe', '#0b0f1a', -0.2, -0.22, -0.2, 0.22);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const x = 0.05 + i * 0.13;
      rr(g, x, -0.24, 0.06, 0.48, 0.02);
      g.fillStyle = metal(g, '#b45309', '#fcd34d', '#451a03', x, -0.24, x + 0.06, 0.24);
      g.fill();
    }
    line(g, [-0.15, -0.15, 0.85, -0.15], 'rgba(255,255,255,.35)', lw);
    // Conducto de refrigeración
    line(g, [-0.2, 0.18, 0.2, 0.4, 0.7, 0.3], '#111827', 0.08);
    line(g, [-0.2, 0.18, 0.2, 0.4, 0.7, 0.3], '#3b82f6', 0.05);
    // Óptica de salida con anillo de enfoque
    circle(g, 0.92, 0, 0.25);
    g.fillStyle = metal(g, '#475569', '#e2e8f0', '#0f172a', 0.67, -0.25, 1.17, 0.25);
    g.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(g, [0.92 + Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.92 + Math.cos(a) * 0.25, Math.sin(a) * 0.25], 'rgba(2,6,23,.6)', lw);
    }
    circle(g, 0.92, 0, 0.19);
    g.fillStyle = radial(g, 0.88, -0.04, 0.2, [[0, '#e0e7ff'], [0.4, '#60a5fa'], [1, '#1e1b4b']]);
    g.fill();
    spec(g, 0.86, -0.07, 0.07, 0.03, 0.8);
    circle(g, 0.92, 0, 0.19);
    stroke(g, '#93c5fd', lw * 1.3);
    stencil(g, 'HEL-2', 0.35, 0.02, 0.1);
    // Base arrancada
    let base = [-0.95, -0.35, -0.6, -0.35, -0.6, 0.35, -0.95, 0.35];
    base = torn(rnd, base, 3, 4, 0.12);
    slab(g, base, 0.06, '#04060a');
    poly(g, base);
    g.fillStyle = RAM(g);
    g.fill();
    bolt(g, -0.68, -0.25, 0.03, 0, '#64748b');
    bolt(g, -0.68, 0.25, 0.03, 0, '#64748b');
    wires(g, rnd, -0.95, 0, Math.PI, 3, 0.3, 0.05);
    scorch(g, -0.8, 0, 0.45, 0.7);
  },

  // Módulo de guerra electrónica con antenas de látigo partidas
  m_jammer(g, rnd, lw) {
    g.rotate(0.25);
    // Antenas (dos rotas) con su base aislante
    const ants = [[-0.45, -0.98, false], [-0.15, -0.95, true], [0.15, -1.0, false], [0.45, -0.8, true]];
    for (const [x, y, broken] of ants) {
      const pts = broken ? [x, -0.35, x + 0.1, y, x + 0.28, y + 0.15] : [x, -0.35, x, y];
      line(g, pts, '#334155', 0.06);
      line(g, pts, '#cbd5e1', 0.035);
      line(g, pts.map((v, i) => v - (i % 2 ? 0 : 0.008)), 'rgba(255,255,255,.7)', 0.01);
      rr(g, x - 0.06, -0.48, 0.12, 0.12, 0.02);
      g.fillStyle = cyl(g, x - 0.06, x + 0.06, '#1e293b', '#64748b', '#020617');
      g.fill();
      circle(g, broken ? x + 0.28 : x, broken ? y + 0.15 : y, 0.045);
      g.fillStyle = '#60a5fa';
      g.fill();
    }
    // Caja
    let pts = [-0.75, -0.38, 0.75, -0.38, 0.75, 0.82, -0.75, 0.82];
    pts = torn(rnd, pts, 2, 5, 0.12);
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.1, '#04060a');
    P(g);
    g.fillStyle = RAM(g);
    g.fill();
    // Tapa atornillada
    rr(g, -0.66, -0.3, 1.32, 1.02, 0.04);
    g.strokeStyle = 'rgba(2,6,23,.7)';
    g.lineWidth = lw * 1.4;
    g.stroke();
    for (const [x, y] of [[-0.6, -0.24], [0.6, -0.24], [-0.6, 0.66], [0.6, 0.66]]) bolt(g, x, y, 0.03, 0.3, '#64748b');
    // Rejillas de ventilación con profundidad
    for (let i = 0; i < 5; i++) {
      const y = -0.15 + i * 0.12;
      g.fillStyle = 'rgba(2,6,23,.9)';
      g.fillRect(-0.55, y, 0.6, 0.05);
      g.fillStyle = 'rgba(148,163,184,.3)';
      g.fillRect(-0.55, y + 0.05, 0.6, 0.012);
    }
    // LEDs con su halo
    for (let i = 0; i < 3; i++) {
      const x = 0.3 + i * 0.13;
      circle(g, x, -0.2, 0.05);
      g.fillStyle = '#020617';
      g.fill();
      circle(g, x, -0.2, 0.035);
      g.fillStyle = i === 1 ? '#ef4444' : '#1e3a8a';
      g.fill();
      circle(g, x - 0.01, -0.21, 0.012);
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.fill();
    }
    // Conector multipolo
    circle(g, 0.45, 0.15, 0.13);
    g.fillStyle = cyl(g, 0.32, 0.58, '#334155', '#94a3b8', '#020617');
    g.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      circle(g, 0.45 + Math.cos(a) * 0.06, 0.15 + Math.sin(a) * 0.06, 0.018);
      g.fillStyle = '#facc15';
      g.fill();
    }
    stripes(g, -0.6, 0.5, 0.3, 0.1, '#facc15', '#111827', 0.05);
    stencil(g, 'EW', 0.43, 0.48, 0.26);
    ao(g, P, 0.16, 0.35);
    bevel(g, P, 0.05, 'rgba(191,219,254,.3)');
    scratches(g, rnd, 6, P, lw, 0.22);
    freshEdge(g, pts, 2, 7, lw, 'rgba(191,219,254,.55)');
    P(g);
    stroke(g, '#60a5fa', lw * 1.2);
  },

  // Misil interceptor partido por la mitad: interior a la vista
  m_missile(g, rnd, lw) {
    g.rotate(-0.8);
    // Aletas de cola con canto claro
    for (const s of [-1, 1]) {
      const fin = [s * 0.18, 0.45, s * 0.55, 0.98, s * 0.18, 0.88];
      slab(g, fin, 0.04, '#04060a');
      poly(g, fin);
      g.fillStyle = RAM(g);
      g.fill();
      line(g, [fin[0], fin[1], fin[2], fin[3]], 'rgba(191,219,254,.45)', lw);
    }
    // Cuerpo (termina en corte irregular arriba)
    let body = [-0.18, 0.95, -0.18, -0.55, 0.18, -0.55, 0.18, 0.95];
    body = torn(rnd, body, 1, 5, 0.1);
    const B = (c) => poly(c, body);
    g.save();
    g.translate(0.04, 0.05);
    B(g);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    g.restore();
    B(g);
    g.fillStyle = cyl(g, -0.18, 0.18, '#94a3b8', '#f1f5f9', '#1e293b');
    g.fill();
    // Juntas de sección y tornillos
    for (const y of [-0.3, 0.3, 0.7]) {
      line(g, [-0.18, y, 0.18, y], 'rgba(15,23,42,.6)', lw * 1.2);
      bolt(g, -0.1, y + 0.05, 0.018);
      bolt(g, 0.1, y + 0.05, 0.018);
    }
    // Sección interior expuesta en el corte: placa electrónica y carga
    rr(g, -0.15, -0.62, 0.3, 0.24, 0.03);
    g.fillStyle = '#111827';
    g.fill();
    g.fillStyle = '#166534';
    g.fillRect(-0.12, -0.58, 0.24, 0.07);
    g.fillStyle = '#facc15';
    for (let i = 0; i < 4; i++) g.fillRect(-0.1 + i * 0.06, -0.57, 0.02, 0.05);
    wires(g, rnd, 0, -0.6, -Math.PI / 2, 4, 0.4, 0.04);
    // Bandas: azul (carga inerte) y amarilla
    g.fillStyle = cyl(g, -0.18, 0.18, '#1d4ed8', '#93c5fd', '#0b1336');
    g.fillRect(-0.18, -0.15, 0.36, 0.08);
    g.fillStyle = '#facc15';
    g.fillRect(-0.18, 0.05, 0.36, 0.04);
    g.save();
    g.translate(0.02, 0.45);
    g.rotate(-Math.PI / 2);
    stencil(g, 'AIM-X', 0, 0, 0.09, 'rgba(15,23,42,.65)');
    g.restore();
    scorch(g, 0, -0.5, 0.45, 0.85);
    freshEdge(g, body, 1, 6, lw, 'rgba(253,186,116,.7)');
    // Tobera
    rr(g, -0.14, 0.88, 0.28, 0.12, 0.03);
    g.fillStyle = cyl(g, -0.14, 0.14, '#18181b', '#71717a', '#030303');
    g.fill();
    g.beginPath();
    g.ellipse(0, 0.99, 0.11, 0.035, 0, 0, Math.PI * 2);
    g.fillStyle = '#020617';
    g.fill();
  },
};
