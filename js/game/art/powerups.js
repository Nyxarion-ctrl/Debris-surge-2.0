// MEJORAS (power-ups): 6 módulos tecnológicos, cada uno con su silueta propia para que se
// reconozca de un vistazo y no se confunda con el debris ni con los peligros:
//   · siempre derechos (no giran como la chatarra) y con un núcleo emisor de su color
//   · carcasa metálica oscura y limpia (sin roturas, remaches de chatarra ni quemaduras)
//   · un símbolo blanco grande y legible en el centro
// Coordenadas en radios (la pieza cabe en r = 1). Lo animado (pulso, luces, reflejos) va en
// entities.js → anim y se dibuja encima con drawImage 'lighter' (barato en móvil).
import { TAU, poly, rr, circle, radial, halo, stroke, metal, gloss } from './kit.js';

const CASE = ['#1e293b', '#cbd5e1', '#020617']; // carcasa: base, luz, sombra
const hex = (r, rot = Math.PI / 6) => {
  const p = [];
  for (let i = 0; i < 6; i++) p.push(Math.cos(rot + (i * TAU) / 6) * r, Math.sin(rot + (i * TAU) / 6) * r);
  return p;
};

// Núcleo emisor: disco oscuro con anillo de luz del color y brillo interior
function core(g, col, r = 0.5) {
  circle(g, 0, 0, r);
  g.fillStyle = radial(g, 0, 0, r, [[0, col], [0.55, `${col}99`], [1, '#020617']]);
  g.fill();
  circle(g, 0, 0, r);
  stroke(g, col, 0.06);
  circle(g, 0, 0, r * 0.82);
  stroke(g, 'rgba(255,255,255,.18)', 0.025);
}

// Símbolo blanco con contorno oscuro (se lee sobre el núcleo de color)
function glyph(g, draw, w = 0.11) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(2,6,23,.7)';
  g.fillStyle = 'rgba(2,6,23,.7)';
  g.lineWidth = w * 2;
  draw(g, true);
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  g.lineWidth = w;
  draw(g, false);
}

export const PU_ART = {
  // Campo amplio · emisor toroidal con 4 bobinas en cruz que proyectan el campo
  field(g, col) {
    halo(g, col, 0.5, 1.6);
    for (let i = 0; i < 4; i++) {
      g.save();
      g.rotate((i * TAU) / 4);
      rr(g, 0.6, -0.16, 0.38, 0.32, 0.08);
      g.fillStyle = metal(g, ...CASE, 0.6, -0.16, 0.98, 0.16);
      g.fill();
      for (let k = 0; k < 3; k++) {
        g.fillStyle = k % 2 ? '#0e7490' : col;
        g.fillRect(0.66 + k * 0.1, -0.13, 0.05, 0.26);
      }
      stroke(g, 'rgba(2,6,23,.7)', 0.03);
      g.restore();
    }
    circle(g, 0, 0, 0.74);
    g.fillStyle = metal(g, ...CASE);
    g.fill();
    stroke(g, col, 0.05);
    core(g, col, 0.56);
    glyph(g, (c) => {
      c.beginPath();
      c.arc(0, 0, 0.12, 0, TAU);
      c.fill();
      for (const r of [0.26, 0.4]) {
        c.beginPath();
        c.arc(0, 0, r, -0.9, 0.9);
        c.moveTo(-Math.cos(0.9) * r, Math.sin(0.9) * r);
        c.arc(0, 0, r, Math.PI - 0.9, Math.PI + 0.9);
        c.stroke();
      }
    }, 0.08);
    gloss(g, -0.7, -0.7, 0.2, 0.2, 0.25);
  },

  // Escudo · placa hexagonal blindada con bisel y blasón
  shield(g, col) {
    halo(g, col, 0.5, 1.6);
    poly(g, hex(0.98));
    g.fillStyle = metal(g, ...CASE);
    g.fill();
    stroke(g, 'rgba(2,6,23,.8)', 0.04);
    poly(g, hex(0.84));
    g.fillStyle = radial(g, -0.2, -0.3, 1, [[0, '#065f46'], [0.7, '#022c22'], [1, '#020617']]);
    g.fill();
    stroke(g, col, 0.07);
    // blasón
    const crest = (c) => {
      c.beginPath();
      c.moveTo(0, -0.56);
      c.lineTo(0.42, -0.38);
      c.quadraticCurveTo(0.42, 0.26, 0, 0.58);
      c.quadraticCurveTo(-0.42, 0.26, -0.42, -0.38);
      c.closePath();
    };
    crest(g);
    g.fillStyle = radial(g, 0, -0.1, 0.6, [[0, col], [1, '#064e3b']]);
    g.fill();
    glyph(g, (c) => {
      crest(c);
      c.stroke();
      c.beginPath();
      c.moveTo(-0.17, 0.0);
      c.lineTo(-0.03, 0.15);
      c.lineTo(0.2, -0.14);
      c.stroke();
    }, 0.08);
    gloss(g, -0.8, -0.8, 0.1, 0.1, 0.25);
  },

  // Pulso infinito · celda de energía vertical con bornes y rayo
  overcharge(g, col) {
    halo(g, col, 0.5, 1.6);
    rr(g, -0.5, -0.9, 1.0, 1.8, 0.2);
    g.fillStyle = metal(g, ...CASE);
    g.fill();
    stroke(g, 'rgba(2,6,23,.8)', 0.04);
    // bornes
    for (const y of [-1.02, 0.9]) {
      rr(g, -0.2, y, 0.4, 0.12, 0.04);
      g.fillStyle = metal(g, '#57534e', '#f5f5f4', '#1c1917', -0.2, y, 0.2, y + 0.12);
      g.fill();
    }
    // ventana de carga
    rr(g, -0.36, -0.74, 0.72, 1.48, 0.12);
    g.fillStyle = radial(g, 0, 0, 0.9, [[0, col], [0.6, '#a16207'], [1, '#1c1917']]);
    g.fill();
    stroke(g, col, 0.06);
    // marcas de nivel
    g.fillStyle = 'rgba(2,6,23,.35)';
    for (let k = 1; k < 4; k++) g.fillRect(-0.36, -0.74 + k * 0.37, 0.72, 0.03);
    glyph(g, (c) => {
      poly(c, [0.1, -0.52, -0.26, 0.06, -0.02, 0.06, -0.12, 0.52, 0.26, -0.08, 0.02, -0.08]);
      c.fill();
    }, 0.05);
    gloss(g, -0.5, -0.9, -0.05, 0.9, 0.25);
  },

  // Crono-lento · esfera de reloj con bisel de 12 marcas y reloj de arena
  slow(g, col) {
    halo(g, col, 0.5, 1.6);
    circle(g, 0, 0, 0.98);
    g.fillStyle = metal(g, ...CASE);
    g.fill();
    stroke(g, 'rgba(2,6,23,.8)', 0.04);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const r0 = i % 3 ? 0.84 : 0.78;
      g.beginPath();
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a) * 0.93, Math.sin(a) * 0.93);
      stroke(g, i % 3 ? 'rgba(226,232,240,.55)' : col, i % 3 ? 0.04 : 0.07);
    }
    core(g, col, 0.66);
    glyph(g, (c) => {
      poly(c, [-0.24, -0.4, 0.24, -0.4, 0.02, -0.02, 0.24, 0.4, -0.24, 0.4, -0.02, -0.02]);
      c.stroke();
      c.beginPath();
      c.moveTo(-0.3, -0.42);
      c.lineTo(0.3, -0.42);
      c.moveTo(-0.3, 0.42);
      c.lineTo(0.3, 0.42);
      c.stroke();
      // arena cayendo abajo
      poly(c, [-0.14, 0.36, 0.14, 0.36, 0, 0.2]);
      c.fill();
    }, 0.07);
    gloss(g, -0.8, -0.8, 0.1, 0.1, 0.25);
  },

  // ×2 puntos · medalla dorada con canto estriado y ×2 grabado
  double(g, col) {
    halo(g, col, 0.5, 1.6);
    circle(g, 0, 0, 0.98);
    g.fillStyle = metal(g, '#92400e', '#fef3c7', '#451a03');
    g.fill();
    // canto estriado
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86);
      g.lineTo(Math.cos(a) * 0.97, Math.sin(a) * 0.97);
      stroke(g, 'rgba(69,26,3,.55)', 0.03);
    }
    circle(g, 0, 0, 0.8);
    g.fillStyle = radial(g, -0.25, -0.3, 1, [[0, '#fde68a'], [0.5, col], [1, '#78350f']]);
    g.fill();
    stroke(g, 'rgba(69,26,3,.6)', 0.04);
    circle(g, 0, 0, 0.66);
    stroke(g, 'rgba(255,251,235,.45)', 0.025);
    // ×2 grabado (en relieve: sombra y luz)
    const mark = (c) => {
      c.beginPath();
      c.moveTo(-0.46, -0.18);
      c.lineTo(-0.16, 0.12);
      c.moveTo(-0.16, -0.18);
      c.lineTo(-0.46, 0.12);
      c.stroke();
      c.beginPath();
      c.moveTo(0.02, -0.16);
      c.quadraticCurveTo(0.16, -0.36, 0.32, -0.18);
      c.quadraticCurveTo(0.42, -0.04, 0.02, 0.24);
      c.lineTo(0.42, 0.24);
      c.stroke();
    };
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.save();
    g.translate(0.03, 0.04);
    g.strokeStyle = 'rgba(69,26,3,.75)';
    g.lineWidth = 0.14;
    mark(g);
    g.restore();
    g.strokeStyle = '#fffbeb';
    g.lineWidth = 0.11;
    mark(g);
    gloss(g, -0.8, -0.8, 0.1, 0.1, 0.35);
  },

  // Escudo planetario · pequeño globo con una cúpula de energía y su anillo emisor
  planet(g, col) {
    halo(g, col, 0.5, 1.6);
    // anillo emisor (detrás)
    g.save();
    g.scale(1, 0.32);
    circle(g, 0, 0, 0.98);
    stroke(g, 'rgba(148,163,184,.85)', 0.16);
    g.restore();
    circle(g, 0, 0, 0.72);
    g.fillStyle = metal(g, ...CASE);
    g.fill();
    // globo: océano y continentes simples (la Tierra del juego)
    circle(g, 0, 0, 0.6);
    g.fillStyle = radial(g, -0.2, -0.25, 0.75, [[0, '#7dd3fc'], [0.5, '#1d4ed8'], [1, '#0b1a45']]);
    g.fill();
    g.save();
    circle(g, 0, 0, 0.6);
    g.clip();
    // continentes de bordes suaves (curvas entre los puntos medios)
    const land = (pts) => {
      const n = pts.length / 2;
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const j = (i % n) * 2;
        const k = ((i + 1) % n) * 2;
        const mx = (pts[j] + pts[k]) / 2;
        const my = (pts[j + 1] + pts[k + 1]) / 2;
        if (i === 0) g.moveTo(mx, my);
        else g.quadraticCurveTo(pts[j], pts[j + 1], mx, my);
      }
      g.closePath();
      g.fill();
    };
    g.fillStyle = '#22a35a';
    land([-0.55, -0.12, -0.3, -0.42, 0.02, -0.34, 0.08, -0.12, -0.12, 0.08, -0.38, 0.12]);
    land([0.12, 0.12, 0.38, 0.0, 0.56, 0.22, 0.42, 0.48, 0.16, 0.44]);
    g.fillStyle = 'rgba(255,255,255,.55)'; // casquete polar
    g.beginPath();
    g.ellipse(0, -0.56, 0.22, 0.07, 0, 0, TAU);
    g.fill();
    // terminador: lado nocturno
    circle(g, 0, 0, 0.6);
    g.fillStyle = radial(g, -0.25, -0.3, 0.95, [[0.55, 'rgba(2,6,23,0)'], [1, 'rgba(2,6,23,.6)']]);
    g.fill();
    g.restore();
    // cúpula de energía sobre el globo
    g.beginPath();
    g.arc(0, 0.06, 0.82, Math.PI * 1.02, Math.PI * 1.98);
    stroke(g, col, 0.1);
    g.beginPath();
    g.arc(0, 0.06, 0.82, Math.PI * 1.15, Math.PI * 1.85);
    stroke(g, '#ffffff', 0.04);
    // anillo emisor (delante)
    g.save();
    g.scale(1, 0.32);
    g.beginPath();
    g.arc(0, 0, 0.98, 0.05, Math.PI - 0.05);
    stroke(g, col, 0.16);
    g.restore();
    gloss(g, -0.6, -0.6, 0.1, 0.1, 0.3);
  },
};
