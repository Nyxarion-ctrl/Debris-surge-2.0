// Categoría ANCESTRAL — reliquias de una civilización perdida (piedra oscura y glifos púrpura). 5 diseños.
import { TAU, poly, rr, circle, regular, radial, metal, stroke, halo, line } from './kit.js';

const STONE = '#2a2340';

// Glifos de la civilización perdida: trazos procedurales con semilla
function glyph(g, rnd, x, y, s, color, lw) {
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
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
  g.stroke();
}

function stone(g, x0, y0, x1, y1) {
  return metal(g, STONE, '#5b4b8a', '#0b0716', x0, y0, x1, y1);
}

export const ANCIENT = {
  // Cristal ancestral facetado con vetas
  a_shard(g, rnd, lw) {
    halo(g, '#a855f7', 0.35, 1.5);
    const pts = [0, -1, 0.42, -0.5, 0.6, 0.2, 0.2, 0.95, -0.35, 0.8, -0.58, 0.05, -0.38, -0.55];
    poly(g, pts);
    g.fillStyle = radial(g, -0.2, -0.35, 1.2, [[0, '#fae8ff'], [0.25, '#d8b4fe'], [0.6, '#7e22ce'], [1, '#2e1065']]);
    g.fill();
    g.strokeStyle = 'rgba(250,232,255,.55)';
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(0, -1);
    g.lineTo(-0.05, 0.1);
    g.lineTo(0.2, 0.95);
    g.moveTo(0.42, -0.5);
    g.lineTo(-0.05, 0.1);
    g.lineTo(-0.58, 0.05);
    g.stroke();
    // Vetas de energía
    line(g, [-0.2, -0.3, 0.1, 0.0, 0.0, 0.45], 'rgba(240,171,252,.9)', lw * 1.5);
    poly(g, pts);
    stroke(g, '#e9d5ff', lw * 1.4);
  },

  // Tablilla con glifos luminosos
  a_relic(g, rnd, lw) {
    g.rotate(-0.12);
    const pts = [-0.7, -0.95, 0.62, -0.9, 0.75, 0.2, 0.55, 0.95, -0.62, 0.92, -0.78, 0.1];
    poly(g, pts);
    g.fillStyle = stone(g, -0.8, -0.95, 0.8, 0.95);
    g.fill();
    // Erosión
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 0; i < 7; i++) {
      circle(g, (rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1.7, 0.04 + rnd() * 0.07);
      g.fill();
    }
    // Rejilla de glifos 3x3
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) glyph(g, rnd, -0.38 + c * 0.38, -0.55 + r * 0.5, 0.3, 'rgba(216,180,254,.9)', lw * 1.6);
    }
    poly(g, pts);
    stroke(g, '#a855f7', lw * 1.6);
  },

  // Sello-máscara circular con ojo
  a_mask(g, rnd, lw) {
    circle(g, 0, 0, 0.98);
    g.fillStyle = stone(g, -1, -1, 1, 1);
    g.fill();
    // Anillo exterior con runas
    circle(g, 0, 0, 0.8);
    stroke(g, 'rgba(192,132,252,.7)', lw * 1.6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      glyph(g, rnd, Math.cos(a) * 0.89, Math.sin(a) * 0.89, 0.13, 'rgba(233,213,255,.8)', lw);
    }
    // Ojo
    g.beginPath();
    g.moveTo(-0.6, 0);
    g.quadraticCurveTo(0, -0.5, 0.6, 0);
    g.quadraticCurveTo(0, 0.5, -0.6, 0);
    g.fillStyle = '#0b0716';
    g.fill();
    stroke(g, '#d8b4fe', lw * 1.6);
    circle(g, 0, 0, 0.22);
    g.fillStyle = radial(g, -0.05, -0.05, 0.24, [[0, '#ffffff'], [0.35, '#f0abfc'], [1, '#7e22ce']]);
    g.fill();
    // Lágrimas grabadas
    line(g, [-0.15, 0.32, -0.2, 0.62], 'rgba(216,180,254,.6)', lw * 1.4);
    line(g, [0.15, 0.32, 0.2, 0.62], 'rgba(216,180,254,.6)', lw * 1.4);
    circle(g, 0, 0, 0.98);
    stroke(g, '#a855f7', lw * 1.8);
  },

  // Orbe-ídolo con anillos orbitales
  a_idol(g, rnd, lw) {
    halo(g, '#c084fc', 0.35, 1.6);
    // Anillo trasero
    g.beginPath();
    g.ellipse(0, 0, 0.98, 0.3, -0.4, Math.PI, TAU);
    stroke(g, 'rgba(216,180,254,.6)', 0.07);
    circle(g, 0, 0, 0.62);
    g.fillStyle = radial(g, -0.2, -0.22, 0.75, [[0, '#f5d0fe'], [0.3, '#a855f7'], [0.75, '#3b0764'], [1, '#12051f']]);
    g.fill();
    // Grabados ecuatoriales
    g.save();
    circle(g, 0, 0, 0.62);
    g.clip();
    for (const y of [-0.25, 0, 0.25]) line(g, [-0.7, y, 0.7, y + 0.04], 'rgba(250,232,255,.35)', lw);
    for (let i = 0; i < 5; i++) glyph(g, rnd, -0.4 + i * 0.2, 0.12, 0.14, 'rgba(250,232,255,.75)', lw * 0.9);
    g.restore();
    // Anillo delantero
    g.beginPath();
    g.ellipse(0, 0, 0.98, 0.3, -0.4, 0, Math.PI);
    stroke(g, '#e9d5ff', 0.07);
  },

  // Fragmento de obelisco con runas en columna
  a_obelisk(g, rnd, lw) {
    g.rotate(0.25);
    const pts = [-0.22, -1, 0.22, -1, 0.38, -0.78, 0.42, 0.85, 0.15, 1, -0.32, 0.92, -0.42, -0.78];
    poly(g, pts);
    g.fillStyle = stone(g, -0.42, -1, 0.42, 1);
    g.fill();
    // Cara iluminada
    poly(g, [-0.22, -1, 0, -0.98, 0.02, 0.95, -0.32, 0.92, -0.42, -0.78]);
    g.fillStyle = 'rgba(167,139,250,.12)';
    g.fill();
    // Columna de runas
    for (let i = 0; i < 5; i++) glyph(g, rnd, 0, -0.68 + i * 0.34, 0.24, 'rgba(233,213,255,.85)', lw * 1.4);
    // Punta piramidal
    poly(g, [-0.22, -1, 0, -1.12, 0.22, -1]);
    g.fillStyle = '#f0abfc';
    g.fill();
    poly(g, pts);
    stroke(g, '#a855f7', lw * 1.6);
  },
};
