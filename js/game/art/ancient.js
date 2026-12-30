// Categoría ANCESTRAL — reliquias de una civilización perdida (piedra oscura y glifos púrpura). 8 diseños.
// 2.0: piedra con grano y estratos, glifos tallados (surco, brillo interior y canto),
// grietas con energía, incrustaciones metálicas y cantos desgastados; mismas siluetas
// y mismos puntos de luz animados.
import { TAU, poly, rr, circle, radial, metal, stroke, halo, line, slab, bevel, ao, spec } from './kit.js';
import { recastAll } from './relief.js';

const STONE = '#2a2340';

// Glifos de la civilización perdida: trazos procedurales con semilla
function glyphPath(g, rnd, x, y, s) {
  g.beginPath();
  const kind = (rnd() * 4) | 0;
  if (kind === 0) {
    g.arc(x, y, s * 0.45, Math.PI * 0.2, Math.PI * 1.6);
    g.moveTo(x, y - s * 0.5);
    g.lineTo(x, y + s * 0.5);
  } else if (kind === 1) {
    // Triángulo invertido con punto central (ojo del vacío)
    g.moveTo(x - s * 0.42, y - s * 0.32);
    g.lineTo(x + s * 0.42, y - s * 0.32);
    g.lineTo(x, y + s * 0.45);
    g.closePath();
    g.moveTo(x + s * 0.07, y - s * 0.05);
    g.arc(x, y - s * 0.05, s * 0.07, 0, TAU);
  } else if (kind === 2) {
    // Espiral con gancho
    for (let i = 0; i <= 14; i++) {
      const a = i * 0.55;
      const r = s * (0.05 + i * 0.03);
      if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.lineTo(x + s * 0.45, y + s * 0.45);
  } else {
    g.arc(x, y, s * 0.18, 0, TAU);
    g.moveTo(x - s * 0.45, y);
    g.lineTo(x - s * 0.2, y);
    g.moveTo(x + s * 0.2, y);
    g.lineTo(x + s * 0.45, y);
  }
}

// Glifo tallado: surco oscuro, canto iluminado abajo-derecha y energía en el fondo
function glyph(g, rnd, x, y, s, color, lw) {
  const seed = rnd();
  const again = () => seed;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  glyphPath(g, again, x, y, s);
  g.strokeStyle = 'rgba(5,2,12,.85)';
  g.lineWidth = lw * 2.2;
  g.stroke();
  g.save();
  g.translate(lw * 0.5, lw * 0.6);
  glyphPath(g, again, x, y, s);
  g.strokeStyle = 'rgba(167,139,250,.35)';
  g.lineWidth = lw * 0.9;
  g.stroke();
  g.restore();
  glyphPath(g, again, x, y, s);
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.stroke();
}

function stone(g, x0, y0, x1, y1) {
  return metal(g, STONE, '#5b4b8a', '#0b0716', x0, y0, x1, y1);
}

// Grano de la piedra, estratos y poros, recortado al trazado
function grain(g, rnd, path, lw) {
  g.save();
  path(g);
  g.clip();
  for (let i = 0; i < 70; i++) {
    circle(g, (rnd() - 0.5) * 2, (rnd() - 0.5) * 2.2, 0.008 + rnd() * 0.02);
    g.fillStyle = i % 3 ? 'rgba(0,0,0,.28)' : 'rgba(196,181,253,.16)';
    g.fill();
  }
  for (let i = 0; i < 5; i++) {
    const y = -0.9 + i * 0.42 + rnd() * 0.1;
    g.beginPath();
    g.moveTo(-1.2, y);
    g.bezierCurveTo(-0.4, y - 0.08, 0.3, y + 0.1, 1.2, y - 0.04);
    g.strokeStyle = 'rgba(167,139,250,.1)';
    g.lineWidth = lw * 1.4;
    g.stroke();
  }
  for (let i = 0; i < 6; i++) {
    circle(g, (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.8, 0.04 + rnd() * 0.06);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fill();
  }
  g.restore();
}

// Grieta con energía púrpura escapando
function rift(g, rnd, x, y, len, lw, within) {
  const pts = [x, y];
  let a = rnd() * TAU;
  let px = x;
  let py = y;
  for (let i = 0; i < 4; i++) {
    a += (rnd() - 0.5) * 1.1;
    px += Math.cos(a) * len * 0.25;
    py += Math.sin(a) * len * 0.25;
    pts.push(px, py);
  }
  g.save();
  if (within) {
    within(g);
    g.clip();
  }
  line(g, pts, 'rgba(5,2,12,.9)', lw * 2.4);
  line(g, pts, 'rgba(232,121,249,.85)', lw * 0.9);
  g.restore();
}

const ART = {
  // Cristal ancestral facetado con vetas
  a_shard(g, rnd, lw) {
    halo(g, '#a855f7', 0.38, 1.5);
    const pts = [0, -1, 0.42, -0.5, 0.6, 0.2, 0.2, 0.95, -0.35, 0.8, -0.58, 0.05, -0.38, -0.55];
    const P = (c) => poly(c, pts);
    P(g);
    g.fillStyle = radial(g, -0.2, -0.35, 1.2, [[0, '#fae8ff'], [0.25, '#d8b4fe'], [0.6, '#7e22ce'], [1, '#2e1065']]);
    g.fill();
    // Facetas con luz propia alrededor del punto central
    const c0 = [-0.05, 0.1];
    const tones = [0.45, 0.2, -0.2, -0.45, -0.3, 0.1, 0.35];
    for (let i = 0; i < 7; i++) {
      const j = (i + 1) % 7;
      poly(g, [c0[0], c0[1], pts[i * 2], pts[i * 2 + 1], pts[j * 2], pts[j * 2 + 1]]);
      const t = tones[i];
      g.fillStyle = t > 0 ? `rgba(250,232,255,${t * 0.5})` : `rgba(46,16,101,${-t * 0.9})`;
      g.fill();
      line(g, [c0[0], c0[1], pts[i * 2], pts[i * 2 + 1]], 'rgba(250,232,255,.5)', lw * 0.9);
    }
    // Inclusiones y vetas de energía
    g.save();
    P(g);
    g.clip();
    for (let i = 0; i < 12; i++) {
      circle(g, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 1.5, 0.012 + rnd() * 0.02);
      g.fillStyle = 'rgba(250,232,255,.75)';
      g.fill();
    }
    g.restore();
    line(g, [-0.2, -0.3, 0.1, 0.0, 0.0, 0.45], 'rgba(126,34,206,.9)', lw * 3);
    line(g, [-0.2, -0.3, 0.1, 0.0, 0.0, 0.45], 'rgba(240,171,252,.95)', lw * 1.3);
    // Base de roca donde se arrancó
    poly(g, [0.2, 0.95, -0.35, 0.8, -0.3, 0.98, 0.1, 1.05]);
    g.fillStyle = stone(g, -0.35, 0.8, 0.2, 1.05);
    g.fill();
    spec(g, -0.15, -0.5, 0.08, 0.3, 0.7, 0.35);
  },

  // Tablilla con glifos luminosos
  a_relic(g, rnd, lw) {
    g.rotate(-0.12);
    const pts = [-0.7, -0.95, 0.62, -0.9, 0.75, 0.2, 0.55, 0.95, -0.62, 0.92, -0.78, 0.1];
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.11, '#0b0716');
    P(g);
    g.fillStyle = stone(g, -0.8, -0.95, 0.8, 0.95);
    g.fill();
    grain(g, rnd, P, lw);
    // Marco tallado en relieve
    const inner = pts.map((v) => v * 0.86);
    poly(g, inner);
    g.strokeStyle = 'rgba(5,2,12,.6)';
    g.lineWidth = lw * 2;
    g.stroke();
    g.save();
    g.translate(lw * 0.6, lw * 0.6);
    poly(g, inner);
    g.strokeStyle = 'rgba(167,139,250,.3)';
    g.lineWidth = lw * 0.8;
    g.stroke();
    g.restore();
    // Rejilla de glifos 3x3
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) glyph(g, rnd, -0.38 + c * 0.38, -0.55 + r * 0.5, 0.3, 'rgba(216,180,254,.95)', lw * 1.5);
    }
    // Esquina rota con grieta luminosa
    rift(g, rnd, 0.55, -0.75, 0.8, lw, P);
    ao(g, P, 0.2, 0.4);
    bevel(g, P, 0.07, 'rgba(196,181,253,.35)', 'rgba(0,0,0,.5)');
  },

  // Sello-máscara circular con ojo
  a_mask(g, rnd, lw) {
    const C = (c) => circle(c, 0, 0, 0.98);
    g.save();
    g.translate(0.07, 0.09);
    C(g);
    g.fillStyle = '#0b0716';
    g.fill();
    g.restore();
    C(g);
    g.fillStyle = stone(g, -1, -1, 1, 1);
    g.fill();
    grain(g, rnd, C, lw);
    // Anillo exterior tallado con runas
    for (const [r, c, w] of [[0.8, 'rgba(5,2,12,.7)', 2.6], [0.8, 'rgba(192,132,252,.75)', 1.4]]) {
      circle(g, 0, 0, r);
      stroke(g, c, lw * w);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      glyph(g, rnd, Math.cos(a) * 0.89, Math.sin(a) * 0.89, 0.13, 'rgba(233,213,255,.85)', lw);
    }
    // Incrustaciones metálicas en los cuatro puntos cardinales
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      const x = Math.cos(a) * 0.62;
      const y = Math.sin(a) * 0.62;
      poly(g, [x, y - 0.06, x + 0.05, y, x, y + 0.06, x - 0.05, y]);
      g.fillStyle = metal(g, '#a16207', '#fde68a', '#422006', x - 0.05, y - 0.06, x + 0.05, y + 0.06);
      g.fill();
    }
    // Ojo tallado (párpado en relieve)
    const eye = (c) => {
      c.beginPath();
      c.moveTo(-0.6, 0);
      c.quadraticCurveTo(0, -0.5, 0.6, 0);
      c.quadraticCurveTo(0, 0.5, -0.6, 0);
    };
    g.save();
    g.translate(0.025, 0.03);
    eye(g);
    g.strokeStyle = 'rgba(167,139,250,.35)';
    g.lineWidth = lw * 2;
    g.stroke();
    g.restore();
    eye(g);
    g.fillStyle = radial(g, 0, 0, 0.6, [[0, '#2e1065'], [1, '#0b0716']]);
    g.fill();
    eye(g);
    stroke(g, '#8b5cc4', lw * 0.8);
    // Iris con anillos y pupila
    halo(g, '#e879f9', 0.45, 0.4);
    circle(g, 0, 0, 0.22);
    g.fillStyle = radial(g, -0.05, -0.05, 0.24, [[0, '#ffffff'], [0.35, '#f0abfc'], [1, '#7e22ce']]);
    g.fill();
    circle(g, 0, 0, 0.15);
    g.strokeStyle = 'rgba(126,34,206,.6)';
    g.lineWidth = lw;
    g.stroke();
    g.beginPath();
    g.ellipse(0, 0, 0.035, 0.11, 0, 0, TAU);
    g.fillStyle = '#12051f';
    g.fill();
    spec(g, -0.07, -0.08, 0.05, 0.03, 0.8);
    // Lágrimas grabadas
    for (const s of [-1, 1]) {
      line(g, [s * 0.15, 0.32, s * 0.2, 0.62], 'rgba(5,2,12,.8)', lw * 2.4);
      line(g, [s * 0.15, 0.32, s * 0.2, 0.62], 'rgba(232,121,249,.75)', lw * 1.1);
    }
    rift(g, rnd, 0.55, 0.55, 0.6, lw, C);
    ao(g, C, 0.2, 0.4);
    bevel(g, C, 0.07, 'rgba(196,181,253,.35)', 'rgba(0,0,0,.5)');
  },

  // Orbe-ídolo con anillos orbitales
  a_idol(g, rnd, lw) {
    halo(g, '#c084fc', 0.38, 1.6);
    // Anillo trasero (piedra pulida con canto)
    g.beginPath();
    g.ellipse(0, 0, 0.98, 0.3, -0.4, Math.PI, TAU);
    stroke(g, 'rgba(46,16,101,.9)', 0.1);
    g.beginPath();
    g.ellipse(0, 0, 0.98, 0.3, -0.4, Math.PI, TAU);
    stroke(g, 'rgba(216,180,254,.6)', 0.06);
    // Orbe
    circle(g, 0.04, 0.05, 0.63);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fill();
    circle(g, 0, 0, 0.62);
    g.fillStyle = radial(g, -0.2, -0.22, 0.75, [[0, '#f5d0fe'], [0.3, '#a855f7'], [0.75, '#3b0764'], [1, '#12051f']]);
    g.fill();
    // Grabados ecuatoriales y franja de runas
    g.save();
    circle(g, 0, 0, 0.62);
    g.clip();
    for (const y of [-0.42, -0.25, 0.25, 0.42]) {
      g.beginPath();
      g.ellipse(0, y * 0.15, 0.7, 0.62 - Math.abs(y), 0, 0, TAU);
      g.strokeStyle = 'rgba(250,232,255,.18)';
      g.lineWidth = lw;
      g.stroke();
    }
    g.fillStyle = 'rgba(18,5,31,.45)';
    g.fillRect(-0.7, 0.0, 1.4, 0.24);
    for (let i = 0; i < 5; i++) glyph(g, rnd, -0.4 + i * 0.2, 0.12, 0.14, 'rgba(250,232,255,.85)', lw * 0.9);
    // Terminador de sombra del orbe
    g.fillStyle = radial(g, 0.35, 0.4, 0.8, [[0, 'rgba(18,5,31,.55)'], [1, 'rgba(18,5,31,0)']]);
    g.fillRect(-0.7, -0.7, 1.4, 1.4);
    g.restore();
    spec(g, -0.22, -0.28, 0.16, 0.08, 0.75);
    // Anillo delantero con sus incrustaciones
    g.beginPath();
    g.ellipse(0, 0, 0.98, 0.3, -0.4, 0, Math.PI);
    stroke(g, 'rgba(46,16,101,.9)', 0.1);
    g.beginPath();
    g.ellipse(0, 0, 0.98, 0.3, -0.4, 0, Math.PI);
    stroke(g, '#e9d5ff', 0.06);
    for (let i = 1; i < 6; i++) {
      const t = (i / 6) * Math.PI;
      const ex = Math.cos(t) * 0.98;
      const ey = Math.sin(t) * 0.3;
      const x = ex * Math.cos(-0.4) - ey * Math.sin(-0.4);
      const y = ex * Math.sin(-0.4) + ey * Math.cos(-0.4);
      circle(g, x, y, 0.035);
      g.fillStyle = '#7e22ce';
      g.fill();
    }
  },

  // Fragmento de obelisco con runas en columna
  a_obelisk(g, rnd, lw) {
    g.rotate(0.25);
    const pts = [-0.22, -1, 0.22, -1, 0.38, -0.78, 0.42, 0.85, 0.15, 1, -0.32, 0.92, -0.42, -0.78];
    const P = (c) => poly(c, pts);
    slab(g, pts, 0.1, '#0b0716');
    P(g);
    g.fillStyle = stone(g, -0.42, -1, 0.42, 1);
    g.fill();
    grain(g, rnd, P, lw);
    // Dos caras del prisma: la izquierda iluminada, la derecha en sombra
    poly(g, [-0.22, -1, 0, -0.98, 0.02, 0.95, -0.32, 0.92, -0.42, -0.78]);
    g.fillStyle = 'rgba(167,139,250,.16)';
    g.fill();
    poly(g, [0, -0.98, 0.22, -1, 0.38, -0.78, 0.42, 0.85, 0.15, 1, 0.02, 0.95]);
    g.fillStyle = 'rgba(5,2,12,.25)';
    g.fill();
    line(g, [0, -0.98, 0.02, 0.95], 'rgba(196,181,253,.35)', lw);
    // Cartela tallada y columna de runas
    poly(g, [-0.2, -0.85, 0.2, -0.85, 0.22, 0.75, -0.2, 0.75]);
    g.strokeStyle = 'rgba(5,2,12,.6)';
    g.lineWidth = lw * 1.8;
    g.stroke();
    for (let i = 0; i < 5; i++) glyph(g, rnd, 0, -0.68 + i * 0.34, 0.24, 'rgba(233,213,255,.9)', lw * 1.4);
    // Punta piramidal de metal antiguo
    poly(g, [-0.22, -1, 0, -1.14, 0.22, -1]);
    g.fillStyle = metal(g, '#c026d3', '#fae8ff', '#4a044e', -0.22, -1.14, 0.22, -1);
    g.fill();
    poly(g, [-0.22, -1, 0, -1.14, 0, -1]);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fill();
    // Base partida con grieta luminosa
    rift(g, rnd, 0.1, 0.85, 0.7, lw, P);
    ao(g, P, 0.18, 0.4);
    bevel(g, P, 0.06, 'rgba(196,181,253,.35)', 'rgba(0,0,0,.5)');
  },
  // Disco-calendario: tres anillos de piedra tallados que giraban, con cristal en el eje
  a_disc(g, rnd, lw) {
    const C = (c) => {
      c.beginPath();
      c.arc(0, 0, 0.96, 0.35, TAU - 0.1);
      c.lineTo(Math.cos(0.12) * 0.7, Math.sin(0.12) * 0.7);
      c.closePath();
    };
    slab(g, (() => {
      const p = [];
      for (let i = 0; i <= 24; i++) {
        const a = 0.35 + (i / 24) * (TAU - 0.45);
        p.push(Math.cos(a) * 0.96, Math.sin(a) * 0.96);
      }
      p.push(Math.cos(0.12) * 0.7, Math.sin(0.12) * 0.7);
      return p;
    })(), 0.1, '#0b0716');
    C(g);
    g.fillStyle = stone(g, -1, -1, 1, 1);
    g.fill();
    grain(g, rnd, C, lw);
    // Tres anillos concéntricos, cada uno girado y con su escala de marcas y glifos
    for (const [r0, r1, n, off] of [[0.68, 0.94, 12, 0.2], [0.42, 0.66, 8, 0.9], [0.22, 0.4, 5, 0.4]]) {
      g.save();
      C(g);
      g.clip();
      circle(g, 0, 0, r1);
      g.strokeStyle = 'rgba(5,2,12,.8)';
      g.lineWidth = lw * 2.4;
      g.stroke();
      circle(g, 0, 0, r1 - lw * 1.2);
      g.strokeStyle = 'rgba(167,139,250,.3)';
      g.lineWidth = lw * 0.8;
      g.stroke();
      for (let i = 0; i < n * 3; i++) {
        const a = off + (i / (n * 3)) * TAU;
        const long = i % 3 === 0;
        line(g, [Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * (r0 + (long ? 0.06 : 0.035)), Math.sin(a) * (r0 + (long ? 0.06 : 0.035))], 'rgba(216,180,254,.55)', lw * 0.8);
      }
      for (let i = 0; i < n; i++) {
        const a = off + ((i + 0.5) / n) * TAU;
        const rm = (r0 + r1) / 2 + 0.02;
        glyph(g, rnd, Math.cos(a) * rm, Math.sin(a) * rm, (r1 - r0) * 0.55, 'rgba(233,213,255,.85)', lw * 0.9);
      }
      g.restore();
    }
    // Eje con cristal (aquí late su luz)
    halo(g, '#e879f9', 0.4, 0.4);
    circle(g, 0, 0, 0.2);
    g.fillStyle = metal(g, '#a16207', '#fde68a', '#422006', -0.2, -0.2, 0.2, 0.2);
    g.fill();
    poly(g, [0, -0.15, 0.13, 0, 0, 0.15, -0.13, 0]);
    g.fillStyle = radial(g, -0.03, -0.04, 0.16, [[0, '#ffffff'], [0.4, '#f0abfc'], [1, '#7e22ce']]);
    g.fill();
    line(g, [0, -0.15, 0, 0.15], 'rgba(255,255,255,.5)', lw * 0.7);
    // Trozo perdido: canto partido con grieta luminosa
    rift(g, rnd, Math.cos(0.12) * 0.72, Math.sin(0.12) * 0.72, 0.6, lw, C);
    ao(g, C, 0.18, 0.4);
    bevel(g, C, 0.06, 'rgba(196,181,253,.35)', 'rgba(0,0,0,.5)');
  },

  // Cetro ceremonial partido: asta de piedra con anillos de metal y garras con un cristal
  a_scepter(g, rnd, lw) {
    const ax = (t) => [-0.8 + t * 1.2, 0.8 - t * 1.2];
    // Asta (de abajo-izquierda al cristal arriba-derecha), partida por abajo
    const shaft = (c) => {
      c.beginPath();
      c.moveTo(-0.78, 0.68);
      c.lineTo(-0.86, 0.76);
      c.lineTo(-0.8, 0.86);
      c.lineTo(-0.7, 0.8);
      c.lineTo(0.4, -0.3);
      c.lineTo(0.3, -0.4);
      c.closePath();
    };
    g.save();
    g.translate(0.05, 0.07);
    shaft(g);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    g.restore();
    shaft(g);
    g.fillStyle = stone(g, -0.86, -0.4, 0.4, 0.86);
    g.fill();
    line(g, [-0.78, 0.7, 0.32, -0.38], 'rgba(196,181,253,.35)', lw);
    // Anillos de metal antiguo con glifos
    for (const t of [0.12, 0.42, 0.72]) {
      const [x, y] = ax(t);
      g.save();
      g.translate(x, y);
      g.rotate(-Math.PI / 4);
      rr(g, -0.1, -0.05, 0.2, 0.1, 0.03);
      g.fillStyle = metal(g, '#a16207', '#fde68a', '#422006', -0.1, -0.05, 0.1, 0.05);
      g.fill();
      line(g, [-0.07, 0, 0.07, 0], 'rgba(66,32,6,.6)', lw * 0.7);
      g.restore();
    }
    // Pomo inferior roto
    circle(g, -0.8, 0.8, 0.09);
    g.fillStyle = stone(g, -0.9, 0.7, -0.7, 0.9);
    g.fill();
    rift(g, rnd, -0.8, 0.8, 0.3, lw, (c) => circle(c, -0.8, 0.8, 0.09));
    // Cabeza: tres garras sujetando el cristal
    const cx = 0.55;
    const cy = -0.55;
    for (const a of [-2.6, -1.0, 0.6]) {
      const base = [0.4 + Math.cos(a + Math.PI) * 0.02, -0.4];
      const tip = [cx + Math.cos(a) * 0.32, cy + Math.sin(a) * 0.32];
      g.beginPath();
      g.moveTo(0.35, -0.35);
      g.quadraticCurveTo(base[0] + Math.cos(a) * 0.4, base[1] + Math.sin(a) * 0.4, tip[0], tip[1]);
      g.strokeStyle = '#1a0f2e';
      g.lineWidth = 0.1;
      g.lineCap = 'round';
      g.stroke();
      g.strokeStyle = '#6d28d9';
      g.lineWidth = 0.065;
      g.stroke();
      g.strokeStyle = 'rgba(233,213,255,.55)';
      g.lineWidth = 0.02;
      g.stroke();
    }
    // Cristal (aquí late su luz)
    halo(g, '#e879f9', 0.5, 0.5, cx, cy);
    const cr = [cx, cy - 0.3, cx + 0.17, cy - 0.05, cx + 0.1, cy + 0.22, cx - 0.12, cy + 0.2, cx - 0.17, cy - 0.06];
    poly(g, cr);
    g.fillStyle = radial(g, cx - 0.05, cy - 0.1, 0.35, [[0, '#fae8ff'], [0.35, '#e879f9'], [1, '#581c87']]);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5;
      poly(g, [cx, cy - 0.02, cr[i * 2], cr[i * 2 + 1], cr[j * 2], cr[j * 2 + 1]]);
      g.fillStyle = i < 2 ? 'rgba(255,255,255,.2)' : 'rgba(46,16,101,.3)';
      g.fill();
    }
    spec(g, cx - 0.05, cy - 0.12, 0.04, 0.1, 0.8, 0.4);
    bevel(g, shaft, 0.04, 'rgba(196,181,253,.35)', 'rgba(0,0,0,.5)');
  },

  // Urna sellada con tapa de metal: una grieta deja escapar la energía de dentro
  a_urn(g, rnd, lw) {
    const body = (c) => {
      c.beginPath();
      c.moveTo(-0.3, -0.62);
      c.bezierCurveTo(-0.32, -0.45, -0.75, -0.3, -0.72, 0.15);
      c.bezierCurveTo(-0.7, 0.6, -0.35, 0.85, -0.25, 0.92);
      c.lineTo(0.25, 0.92);
      c.bezierCurveTo(0.35, 0.85, 0.7, 0.6, 0.72, 0.15);
      c.bezierCurveTo(0.75, -0.3, 0.32, -0.45, 0.3, -0.62);
      c.closePath();
    };
    g.save();
    g.translate(0.06, 0.08);
    body(g);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    g.restore();
    body(g);
    g.fillStyle = radial(g, -0.25, -0.15, 1.1, [[0, '#6d5ca8'], [0.45, STONE], [1, '#07040f']]);
    g.fill();
    grain(g, rnd, body, lw);
    // Frisos tallados: banda de glifos y greca en zigzag
    g.save();
    body(g);
    g.clip();
    g.fillStyle = 'rgba(5,2,12,.35)';
    g.fillRect(-0.8, -0.12, 1.6, 0.3);
    for (let i = 0; i < 5; i++) glyph(g, rnd, -0.5 + i * 0.25, 0.03, 0.18, 'rgba(233,213,255,.85)', lw);
    const zig = [];
    for (let i = 0; i <= 12; i++) zig.push(-0.7 + i * 0.12, i % 2 ? 0.45 : 0.36);
    line(g, zig, 'rgba(5,2,12,.7)', lw * 2);
    line(g, zig.map((v, i) => v + (i % 2 ? 0.012 : 0.01)), 'rgba(196,181,253,.4)', lw * 0.8);
    g.restore();
    // Grieta por donde escapa la energía (aquí titila su luz)
    halo(g, '#e879f9', 0.45, 0.35, 0.3, 0.3);
    rift(g, rnd, 0.3, 0.3, 0.7, lw, body);
    rift(g, rnd, 0.3, 0.3, 0.5, lw, body);
    // Cuello y tapa de metal antiguo con sello
    rr(g, -0.32, -0.72, 0.64, 0.14, 0.04);
    g.fillStyle = metal(g, '#a16207', '#fde68a', '#422006', -0.32, -0.72, 0.32, -0.58);
    g.fill();
    g.beginPath();
    g.ellipse(0, -0.74, 0.36, 0.1, 0, 0, TAU);
    g.fillStyle = metal(g, '#ca8a04', '#fef3c7', '#422006', -0.36, -0.84, 0.36, -0.64);
    g.fill();
    poly(g, [0, -0.98, 0.1, -0.84, 0, -0.76, -0.1, -0.84]);
    g.fillStyle = radial(g, -0.02, -0.9, 0.12, [[0, '#fae8ff'], [0.5, '#c084fc'], [1, '#581c87']]);
    g.fill();
    line(g, [-0.36, -0.74, -0.42, -0.55, 0.42, -0.55, 0.36, -0.74], 'rgba(253,230,138,.7)', lw);
    // Base
    rr(g, -0.32, 0.88, 0.64, 0.1, 0.03);
    g.fillStyle = stone(g, -0.32, 0.88, 0.32, 0.98);
    g.fill();
    ao(g, body, 0.2, 0.45);
    bevel(g, body, 0.06, 'rgba(196,181,253,.35)', 'rgba(0,0,0,.5)');
    spec(g, -0.38, -0.15, 0.08, 0.25, 0.3, 0.2);
  },
};

// Lo que el tiempo les partió (relief.js: bite, crack…): piedra desportillada, sin costillas ni hollín de metal
const CHIP = { bars: 0, c: '#3b3157', lip: 'rgba(150,132,196,.5)', k: 1.35 };
const LIVE = 'rgba(206,150,255,.75)';
const HURT = {
  a_shard(a) { a.bite(0.42, 0.24, 0.17, 0.24, 0, CHIP); a.bite(-0.42, -0.36, 0.13, 0.18, 0, CHIP); a.crack(0.24, 0.1, 3.4, 6, 0.09, LIVE); a.bits([0.74, 0.44, 0.08, '#6b45a0']); },
  a_relic(a) { a.bite(-0.8, -0.76, 0.36, 0.34, 0, CHIP); a.bite(0.66, 0.36, 0.17, 0.24, 0, CHIP); a.crack(-0.4, -0.62, 1.1, 9, 0.11, LIVE); a.crack(0.5, 0.3, 2.6, 5, 0.09, LIVE); a.bits([-0.86, -0.62, 0.09, STONE]); },
  a_mask(a) { a.bite(0.62, -0.7, 0.3, 0.24, 0.8, CHIP); a.bite(-0.72, 0.6, 0.2, 0.17, 0.8, CHIP); a.crack(0.46, -0.5, 2.2, 6, 0.1, LIVE); a.crack(-0.54, 0.46, -0.7, 4, 0.09, LIVE); },
  a_idol(a) { a.bite(-0.42, -0.42, 0.24, 0.17, -0.7, CHIP); a.bite(0.3, 0.5, 0.16, 0.13, 0.5, CHIP); a.crack(-0.26, -0.26, 1.0, 6, 0.09, LIVE); },
  a_obelisk(a) { a.bite(0.38, -0.34, 0.17, 0.26, 0, CHIP); a.bite(-0.3, 0.8, 0.2, 0.17, 0, CHIP); a.crack(0.24, -0.2, 2.6, 6, 0.09, LIVE); a.bits([0.62, -0.2, 0.08, STONE], [-0.56, 0.86, 0.06, STONE]); },
  a_disc(a) { a.bite(-0.64, -0.68, 0.24, 0.18, -0.8, CHIP); a.crack(-0.5, -0.5, 0.9, 5, 0.09, LIVE); a.crack(0.7, 0.1, 3.0, 5, 0.09, LIVE); a.bits([-0.84, -0.82, 0.07, STONE]); },
  a_scepter(a) { a.bite(-0.3, 0.16, 0.11, 0.07, -0.8, CHIP); a.bite(-0.72, 0.8, 0.12, 0.1, 0, CHIP); a.crack(-0.1, 0.04, 2.3, 4, 0.07, LIVE); },
  a_urn(a) { a.bite(-0.6, 0.0, 0.2, 0.26, 0, CHIP); a.wound(0.02, 0.62, 0.17, 0.1, 0.2, CHIP); a.crack(-0.4, 0.14, 0.6, 6, 0.09, LIVE); a.bits([-0.86, 0.14, 0.09, STONE]); },
};
export const ANCIENT = recastAll(ART, 431, { art: [0.1, 0.45, 0.2], hurt: HURT, rim: [186, 110, 255], edge: 0.42 }, '#a855f7', 0.24); // art: metal, pulido y relieve del dibujo
