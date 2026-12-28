// CASCO PESADO (violeta) — 8 diseños — y NÚCLEO INESTABLE (rojo) — 6 diseños.
// Misma mecánica para todos los diseños de una familia (tamaño, peso, mecha y puntos en
// entities.js); solo cambia la pieza. Coordenadas en radios: la pieza cabe en r = 1.
//
// Cascos: restos de naves y estaciones demasiado grandes para el campo. Metal de casco
// teñido de violeta, costillas, remaches, bordes arrancados y algo que aún funciona.
// Núcleos: fuentes de energía a punto de reventar. Contención metálica, franjas de
// peligro y un corazón rojo que se escapa por grietas y rejillas.
import {
  TAU, poly, rr, circle, regular, metal, cyl, radial, halo, stroke, rivets, shade, gloss, line,
  text, torn, scorch, cracks, wires,
} from './kit.js';

const VIO = '#a78bfa';
const RED = '#f43f5e';
const HULL = ['#3b2a6b', '#c4b5fd', '#0b0620']; // metal de casco violeta: base, luz, sombra

// Franjas de peligro amarillo/negro dentro del trazado actual
function hazard(g, x0, y0, x1, y1, step = 0.22, w = 0.1) {
  g.save();
  g.clip();
  g.fillStyle = '#facc15';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.strokeStyle = '#111827';
  g.lineWidth = w;
  g.beginPath();
  for (let x = x0 - (y1 - y0); x < x1; x += step) {
    g.moveTo(x, y1);
    g.lineTo(x + (y1 - y0), y0);
  }
  g.stroke();
  g.restore();
}

// Ojo de buey: marco de metal, cristal con reflejo y (opcional) luz interior
function porthole(g, x, y, r, lit, lw) {
  circle(g, x, y, r);
  g.fillStyle = metal(g, '#4c4370', '#e9e5ff', '#120c2a', x - r, y - r, x + r, y + r);
  g.fill();
  circle(g, x, y, r * 0.7);
  g.fillStyle = lit ? radial(g, x, y, r * 0.7, [[0, '#fef3c7'], [0.5, '#fbbf24'], [1, '#78350f']]) : radial(g, x - r * 0.2, y - r * 0.2, r * 0.8, [[0, '#334155'], [1, '#020617']]);
  g.fill();
  circle(g, x, y, r * 0.7);
  gloss(g, x - r, y - r, x + r * 0.3, y + r * 0.3, 0.4);
  rivets(g, regular(6, r * 0.86).map((v, i) => v + (i % 2 ? y : x)), r * 0.08, 'rgba(226,232,240,.7)');
  circle(g, x, y, r);
  stroke(g, 'rgba(12,8,28,.8)', lw);
}

// Remate común de casco: sombra propia y contorno violeta
function hullEdge(g, path, lw) {
  path(g);
  shade(g, 0.5);
  path(g);
  stroke(g, VIO, lw * 1.7);
}

// Núcleo luminoso: corazón rojo-blanco con halo
function coreGlow(g, x, y, r, col = RED) {
  halo(g, col, 0.55, r * 2.4, x, y);
  circle(g, x, y, r);
  g.fillStyle = radial(g, x, y, r, [[0, '#fff1f2'], [0.35, '#fda4af'], [0.7, col], [1, '#4c0519']]);
  g.fill();
}

export const HULKS = [
  // 0 · Sección de casco con ojos de buey (uno aún encendido) y costillas al aire
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(-0.2);
    const base = torn(rnd, [-0.95, -0.62, 0.92, -0.72, 0.98, 0.55, -0.9, 0.7], 3, 7, 0.16);
    const path = (c) => poly(c, base);
    path(g);
    g.fillStyle = metal(g, ...HULL);
    g.fill();
    g.save();
    path(g);
    g.clip();
    // placas con juntas y costillas estructurales
    line(g, [-0.95, -0.05, 1, -0.12], 'rgba(12,8,28,.55)', lw * 1.2);
    for (const x of [-0.45, 0.1, 0.62]) line(g, [x, -0.8, x + 0.06, 0.8], 'rgba(196,181,253,.28)', lw * 2.4);
    // franja de identificación de la nave
    g.fillStyle = 'rgba(250,204,21,.85)';
    g.fillRect(-0.95, 0.3, 2, 0.1);
    scorch(g, 0.7, 0.45, 0.5, 0.7);
    g.restore();
    porthole(g, -0.48, -0.34, 0.19, true, lw);
    porthole(g, 0.08, -0.38, 0.19, false, lw);
    // cristal roto en el segundo ojo de buey
    cracks(g, rnd, 0.08, -0.38, 0.3, 3, 'rgba(203,213,225,.7)', lw * 0.7, (c) => circle(c, 0.08, -0.38, 0.13));
    text(g, `HX-${(rnd() * 90 + 10) | 0}`, -0.4, 0.12, 0.2, 'rgba(226,232,240,.75)');
    wires(g, rnd, 0.55, 0.62, 1.2, 3, 0.35, 0.045);
    rivets(g, [-0.85, -0.5, -0.85, 0.55, 0.85, -0.6, 0.86, 0.1, 0.4, -0.65, -0.15, 0.58]);
    hullEdge(g, path, lw);
  },

  // 1 · Tobera de motor arrancada: campana con anillos, fría y apagada (chatarra inerte)
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(0.5);
    const bell = (c) => {
      c.beginPath();
      c.moveTo(-0.34, -0.82);
      c.lineTo(0.34, -0.82);
      c.quadraticCurveTo(0.5, 0.1, 0.95, 0.88);
      c.lineTo(-0.95, 0.88);
      c.quadraticCurveTo(-0.5, 0.1, -0.34, -0.82);
      c.closePath();
    };
    bell(g);
    g.fillStyle = cyl(g, -0.95, 0.95, '#4c3a85', '#ddd6fe', '#0b0620');
    g.fill();
    g.save();
    bell(g);
    g.clip();
    // anillos de refrigeración regenerativa
    for (let k = 0; k < 6; k++) {
      const y = -0.6 + k * 0.26;
      line(g, [-1, y, 1, y + 0.02], 'rgba(12,8,28,.5)', lw * 1.3);
      line(g, [-1, y + 0.035, 1, y + 0.055], 'rgba(221,214,254,.25)', lw * 0.7);
    }
    g.restore();
    // boca de la tobera: interior oscuro de metal frío (sin brasas: el motor está muerto)
    g.beginPath();
    g.ellipse(0, 0.88, 0.95, 0.16, 0, 0, TAU);
    g.fillStyle = radial(g, 0, 0.84, 0.95, [[0, '#0b0620'], [0.55, '#1e1446'], [0.85, '#3b2a6b'], [1, '#0b0620']]);
    g.fill();
    // garganta: anillos interiores que se pierden en la oscuridad
    for (const k of [0.32, 0.6]) {
      g.beginPath();
      g.ellipse(0, 0.86, 0.95 * k, 0.16 * k, 0, 0, TAU);
      stroke(g, 'rgba(139,127,192,.45)', lw * 0.8);
    }
    g.beginPath();
    g.ellipse(0, 0.88, 0.95, 0.16, 0, 0, TAU);
    stroke(g, '#c4b5fd', lw * 1.4);
    // brida y soportes arrancados en la cabeza
    rr(g, -0.46, -0.98, 0.92, 0.2, 0.05);
    g.fillStyle = metal(g, '#57534e', '#e7e5e4', '#1c1917', -0.46, -0.98, 0.46, -0.78);
    g.fill();
    rivets(g, [-0.36, -0.88, -0.12, -0.88, 0.12, -0.88, 0.36, -0.88], 0.035);
    for (const s of [-1, 1]) line(g, [s * 0.3, -0.98, s * 0.55, -1.05, s * 0.62, -0.96], '#94a3b8', lw * 1.6);
    scorch(g, 0.3, 0.4, 0.6, 0.55);
    hullEdge(g, bell, lw);
  },

  // 2 · Módulo de carga: contenedor corrugado abollado con franjas y abrazaderas
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(-0.35);
    const box = torn(rnd, [-0.95, -0.6, 0.95, -0.6, 0.95, 0.6, -0.95, 0.6], 1, 6, 0.12);
    const path = (c) => poly(c, box);
    path(g);
    g.fillStyle = metal(g, '#4a3680', '#ede9fe', '#0b0620');
    g.fill();
    g.save();
    path(g);
    g.clip();
    // chapa corrugada
    for (let x = -0.9; x < 0.95; x += 0.12) {
      line(g, [x, -0.6, x, 0.6], 'rgba(12,8,28,.45)', lw * 1.1);
      line(g, [x + 0.04, -0.6, x + 0.04, 0.6], 'rgba(237,233,254,.22)', lw * 0.8);
    }
    // franja de peligro en la base y abolladura
    rr(g, -0.95, 0.36, 1.9, 0.24, 0);
    hazard(g, -0.95, 0.36, 0.95, 0.6, 0.2, 0.08);
    g.fillStyle = radial(g, 0.45, -0.2, 0.4, [[0, 'rgba(0,0,0,.45)'], [1, 'rgba(0,0,0,0)']]);
    g.fillRect(0, -0.6, 0.95, 0.8);
    g.restore();
    // placa de carga
    rr(g, -0.7, -0.4, 0.62, 0.36, 0.04);
    g.fillStyle = 'rgba(10,6,26,.85)';
    g.fill();
    text(g, 'CARGO', -0.39, -0.28, 0.13, '#fde68a');
    text(g, `${(rnd() * 900 + 100) | 0}`, -0.39, -0.12, 0.13, 'rgba(226,232,240,.8)');
    // abrazaderas de anclaje
    for (const x of [-0.95, 0.95]) {
      rr(g, x - 0.08, -0.45, 0.16, 0.9, 0.04);
      g.fillStyle = metal(g, '#57534e', '#f5f5f4', '#1c1917', x - 0.08, -0.45, x + 0.08, 0.45);
      g.fill();
    }
    wires(g, rnd, 0.9, -0.1, -0.2, 2, 0.3, 0.045);
    hullEdge(g, path, lw);
  },

  // 3 · Fragmento de puente de mando: cuña con franja de cristal agrietada y mástil
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(0.15);
    const wedge = torn(rnd, [-0.95, 0.55, -0.55, -0.55, 0.6, -0.7, 0.98, 0.1, 0.7, 0.7], 4, 6, 0.14);
    const path = (c) => poly(c, wedge);
    path(g);
    g.fillStyle = metal(g, ...HULL);
    g.fill();
    g.save();
    path(g);
    g.clip();
    // paneles en diagonal
    for (const k of [-0.5, 0, 0.5]) line(g, [k - 0.6, 0.8, k + 0.4, -0.8], 'rgba(12,8,28,.4)', lw * 1.1);
    // franja de cristal de la cabina
    const glass = [-0.55, -0.32, 0.6, -0.46, 0.78, -0.12, -0.5, -0.02];
    poly(g, glass);
    g.fillStyle = radial(g, 0.1, -0.25, 0.9, [[0, '#a5f3fc'], [0.5, '#0e7490'], [1, '#082f49']]);
    g.fill();
    poly(g, glass);
    gloss(g, -0.5, -0.45, 0.2, 0.0, 0.5);
    cracks(g, rnd, 0.25, -0.25, 0.5, 4, 'rgba(240,249,255,.75)', lw * 0.7, (c) => poly(c, glass));
    scorch(g, -0.6, 0.4, 0.55, 0.65);
    g.restore();
    poly(g, [-0.55, -0.32, 0.6, -0.46, 0.78, -0.12, -0.5, -0.02]);
    stroke(g, '#ddd6fe', lw * 1.2);
    // mástil de antena doblado con baliza
    line(g, [0.35, -0.6, 0.45, -0.95, 0.68, -1.02], '#cbd5e1', lw * 1.6);
    circle(g, 0.68, -1.02, 0.05);
    g.fillStyle = '#f43f5e';
    g.fill();
    rivets(g, [-0.75, 0.42, -0.2, 0.55, 0.35, 0.58, 0.72, 0.45, -0.4, -0.45]);
    hullEdge(g, path, lw);
  },

  // 4 · Segmento del anillo de una estación: arco grueso con ventanas y vigas al aire
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(-0.6);
    const C = 1.2; // centro del anillo (fuera de la pieza): se ve un tramo amplio y grueso
    const R0 = 0.72; // más grueso: masa de estructura, no un aro fino
    const R1 = 1.75;
    const a0 = -2.1;
    const a1 = -1.04;
    const ring = (c) => {
      c.beginPath();
      c.arc(0, C, R1, a0, a1);
      c.arc(0, C, R0, a1, a0, true);
      c.closePath();
    };
    ring(g);
    g.fillStyle = radial(g, 0, C, R1, [[0.5, '#0b0620'], [0.55, '#4c3a85'], [0.8, '#c4b5fd'], [1, '#2e1f5c']]);
    g.fill();
    g.save();
    ring(g);
    g.clip();
    // costuras radiales
    for (let k = 1; k < 6; k++) {
      const a = a0 + ((a1 - a0) * k) / 6;
      line(g, [Math.cos(a) * R0, C + Math.sin(a) * R0, Math.cos(a) * R1, C + Math.sin(a) * R1], 'rgba(12,8,28,.55)', lw * 1.2);
    }
    // cinturón de blindaje interior (placa gruesa con remaches)
    g.beginPath();
    g.arc(0, C, R0 + 0.22, a0, a1);
    g.arc(0, C, R0, a1, a0, true);
    g.closePath();
    g.fillStyle = 'rgba(12,8,28,.45)';
    g.fill();
    for (let k = 0; k <= 8; k++) {
      const a = a0 + ((a1 - a0) * k) / 8;
      circle(g, Math.cos(a) * (R0 + 0.11), C + Math.sin(a) * (R0 + 0.11), 0.03);
      g.fillStyle = 'rgba(226,232,240,.55)';
      g.fill();
    }
    // hilera de ventanas (algunas encendidas)
    const Rw = (R0 + 0.22 + R1) / 2;
    for (let k = 0; k < 7; k++) {
      const a = a0 + 0.1 + ((a1 - a0 - 0.2) * k) / 6;
      rr(g, Math.cos(a) * Rw - 0.06, C + Math.sin(a) * Rw - 0.06, 0.12, 0.12, 0.02);
      g.fillStyle = rnd() < 0.45 ? '#fde68a' : '#0f172a';
      g.fill();
    }
    g.restore();
    // vigas que asoman de los extremos arrancados
    for (const a of [a0, a1]) {
      const cx = Math.cos(a) * Rw;
      const cy = C + Math.sin(a) * Rw;
      const t = a === a0 ? -1 : 1;
      line(g, [cx, cy, cx + Math.cos(a + (t * Math.PI) / 2) * 0.22, cy + Math.sin(a + (t * Math.PI) / 2) * 0.22], '#94a3b8', lw * 2);
      wires(g, rnd, cx, cy, a + (t * Math.PI) / 2, 2, 0.25, 0.04);
    }
    hullEdge(g, ring, lw);
  },

  // 5 · Módulo estructural blindado con celosía, tanques y brazo de panel solar
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(0.3);
    const frame = (c) => rr(c, -0.9, -0.5, 1.8, 1.0, 0.08);
    // módulo cerrado: placas de casco detrás de la celosía (masa, no una estructura hueca)
    frame(g);
    g.fillStyle = metal(g, ...HULL);
    g.fill();
    g.save();
    frame(g);
    g.clip();
    for (const y of [-0.17, 0.17]) line(g, [-0.9, y, 0.9, y], 'rgba(12,8,28,.5)', lw * 1.1);
    scorch(g, -0.5, 0.3, 0.45, 0.6);
    g.restore();
    // celosía de refuerzo (vigas y diagonales gruesas)
    g.strokeStyle = '#8b7fc0';
    g.lineWidth = lw * 3;
    g.beginPath();
    for (const y of [-0.5, 0.5]) {
      g.moveTo(-0.9, y);
      g.lineTo(0.9, y);
    }
    for (let x = -0.9; x <= 0.91; x += 0.45) {
      g.moveTo(x, -0.5);
      g.lineTo(x, 0.5);
      if (x < 0.85) {
        g.moveTo(x, -0.5);
        g.lineTo(x + 0.45, 0.5);
      }
    }
    g.stroke();
    // dos tanques esféricos
    for (const x of [-0.42, 0.25]) {
      circle(g, x, 0, 0.3);
      g.fillStyle = radial(g, x - 0.1, -0.1, 0.36, [[0, '#f5f3ff'], [0.35, '#a78bfa'], [1, '#1e1046']]);
      g.fill();
      line(g, [x - 0.3, 0, x + 0.3, 0], 'rgba(12,8,28,.5)', lw);
    }
    // brazo con panel solar roto
    line(g, [0.9, 0, 1.0, -0.15], '#cbd5e1', lw * 1.8);
    poly(g, [0.92, -0.2, 1.0, -0.95, 0.62, -0.92, 0.6, -0.55]);
    g.fillStyle = metal(g, '#1e3a8a', '#93c5fd', '#0b1d4a', 0.6, -0.95, 1, -0.2);
    g.fill();
    g.save();
    poly(g, [0.92, -0.2, 1.0, -0.95, 0.62, -0.92, 0.6, -0.55]);
    g.clip();
    for (let k = 0; k < 5; k++) line(g, [0.55, -0.92 + k * 0.16, 1.05, -0.92 + k * 0.16], 'rgba(147,197,253,.4)', lw * 0.6);
    cracks(g, rnd, 0.8, -0.6, 0.4, 3, 'rgba(226,232,240,.7)', lw * 0.6);
    g.restore();
    rivets(g, [-0.9, -0.5, 0.9, -0.5, -0.9, 0.5, 0.9, 0.5, 0, -0.5, 0, 0.5], 0.055);
    frame(g);
    stroke(g, VIO, lw * 1.6);
  },

  // 6 · Antena parabólica gigante doblada: plato abollado y agrietado, costillas, brazo
  //     de soporte arrancado y el alimentador colgando (inerte: solo un reflejo frío)
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(0.35);
    // plato visto de tres cuartos (elipse) con una abolladura en el borde
    const dish = (c) => {
      c.beginPath();
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const dent = a > 0.5 && a < 1.25 ? 1 - 0.16 * Math.sin(((a - 0.5) / 0.75) * Math.PI) : 1;
        const x = Math.cos(a) * 0.95 * dent;
        const y = Math.sin(a) * 0.62 * dent - 0.08;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.closePath();
    };
    dish(g);
    g.fillStyle = radial(g, -0.25, -0.3, 1.1, [[0, '#ddd6fe'], [0.35, '#8b7fc0'], [0.7, '#3b2a6b'], [1, '#0b0620']]);
    g.fill();
    g.save();
    dish(g);
    g.clip();
    // costillas radiales y anillos concéntricos del reflector (paneles)
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      line(g, [0.04, -0.06, Math.cos(a) * 1.05, Math.sin(a) * 0.7 - 0.08], 'rgba(12,8,28,.45)', lw * 1.1);
    }
    for (const k of [0.35, 0.65]) {
      g.beginPath();
      g.ellipse(0.02, -0.07, 0.95 * k, 0.62 * k, 0, 0, TAU);
      stroke(g, 'rgba(221,214,254,.3)', lw * 0.9);
    }
    // panel arrancado: hueco oscuro con el bastidor a la vista
    poly(g, [0.35, 0.05, 0.78, 0.0, 0.7, 0.36, 0.3, 0.4]);
    g.fillStyle = '#0b0620';
    g.fill();
    line(g, [0.35, 0.05, 0.7, 0.36], 'rgba(139,127,192,.6)', lw);
    cracks(g, rnd, -0.4, -0.25, 0.5, 4, 'rgba(226,232,240,.55)', lw * 0.7);
    scorch(g, 0.55, 0.3, 0.55, 0.55);
    gloss(g, -0.9, -0.7, 0.1, 0.1, 0.35);
    g.restore();
    dish(g);
    stroke(g, VIO, lw * 1.7);
    // trípode del alimentador: dos patas dobladas y una arrancada, con la bocina colgando
    line(g, [-0.55, 0.2, -0.05, -0.55], '#94a3b8', lw * 2.2);
    line(g, [0.5, 0.25, 0.12, -0.3, 0.02, -0.52], '#94a3b8', lw * 2.2);
    line(g, [0.05, 0.4, 0.16, 0.12], '#64748b', lw * 2);
    rr(g, -0.12, -0.7, 0.2, 0.2, 0.04);
    g.fillStyle = metal(g, '#57534e', '#e7e5e4', '#1c1917', -0.12, -0.7, 0.08, -0.5);
    g.fill();
    // brazo de montaje arrancado por detrás, con la brida y cables sueltos
    rr(g, -0.14, 0.52, 0.28, 0.42, 0.05);
    g.fillStyle = metal(g, ...HULL);
    g.fill();
    stroke(g, VIO, lw * 1.2);
    rivets(g, [-0.07, 0.62, 0.07, 0.62, -0.07, 0.84, 0.07, 0.84], 0.03);
    wires(g, rnd, 0, 0.94, Math.PI / 2, 3, 0.3, 0.04);
  },

  // 7 · Escudo térmico de una cápsula: placa curva y gruesa de losetas cerámicas, quemada
  //     por el reingreso, con el anillo de anclaje y los pernos explosivos rotos
  (g, rnd, lw) => {
    halo(g, VIO, 0.22, 1.5);
    g.rotate(-0.25);
    // casquete visto de lado: arco grueso (cara de reingreso abajo)
    const shield = (c) => {
      c.beginPath();
      c.moveTo(-0.98, -0.2);
      c.quadraticCurveTo(0, -0.78, 0.98, -0.2);
      c.lineTo(0.9, 0.24);
      c.quadraticCurveTo(0, 0.98, -0.9, 0.24);
      c.closePath();
    };
    shield(g);
    g.fillStyle = metal(g, ...HULL);
    g.fill();
    g.save();
    shield(g);
    g.clip();
    // losetas cerámicas en la cara de reingreso (oscuras, en filas curvas)
    g.beginPath();
    g.moveTo(-0.98, 0.02);
    g.quadraticCurveTo(0, 0.5, 0.98, 0.02);
    g.lineTo(0.98, 0.9);
    g.lineTo(-0.98, 0.9);
    g.closePath();
    g.save();
    g.clip();
    for (let row = 0; row < 3; row++) {
      for (let k = -6; k <= 6; k++) {
        const x = k * 0.16 + (row % 2) * 0.08;
        const y = 0.06 + row * 0.13 + 0.42 * (1 - (x / 1) ** 2) * 0.55;
        rr(g, x - 0.07, y, 0.14, 0.11, 0.02);
        g.fillStyle = (k + row) % 3 ? '#1c1a26' : '#2a2638';
        g.fill();
      }
    }
    g.restore();
    // ablación: el reingreso dejó la cara inferior quemada y con vetas
    scorch(g, 0.1, 0.6, 0.9, 0.85);
    scorch(g, -0.6, 0.35, 0.4, 0.6);
    for (let k = 0; k < 6; k++) {
      const x = -0.75 + k * 0.3;
      line(g, [x, 0.2, x + 0.08, 0.7], 'rgba(120,53,15,.45)', lw * 0.8);
    }
    // anillo de anclaje en la cara superior, con pernos
    line(g, [-0.85, -0.16, 0, -0.56, 0.85, -0.16], 'rgba(221,214,254,.35)', lw * 2.4);
    g.restore();
    shield(g);
    stroke(g, VIO, lw * 1.8);
    // pernos explosivos rotos que sobresalen del anillo
    for (const [x, y] of [[-0.62, -0.38], [-0.2, -0.52], [0.22, -0.52], [0.64, -0.37]]) {
      rr(g, x - 0.05, y - 0.13, 0.1, 0.13, 0.02);
      g.fillStyle = metal(g, '#57534e', '#e7e5e4', '#1c1917', x - 0.05, y - 0.13, x + 0.05, y);
      g.fill();
      line(g, [x - 0.05, y - 0.13, x + 0.05, y - 0.16], '#cbd5e1', lw * 0.8);
    }
    // franja de identificación medio borrada
    g.save();
    shield(g);
    g.clip();
    g.globalAlpha = 0.55;
    g.fillStyle = '#facc15';
    g.fillRect(-0.3, -0.44, 0.6, 0.07);
    g.restore();
    cracks(g, rnd, 0.5, 0.2, 0.4, 3, 'rgba(226,232,240,.5)', lw * 0.7, shield);
  },
];

export const CORES = [
  // 0 · Reactor hexagonal: carcasa con franjas, rejillas y grietas por donde sale el rojo
  (g, rnd, lw) => {
    halo(g, RED, 0.6, 1.6);
    const hex = regular(6, 0.98, Math.PI / 6);
    poly(g, hex);
    g.fillStyle = metal(g, '#3f1219', '#fecdd3', '#12040a');
    g.fill();
    g.save();
    poly(g, hex);
    g.clip();
    g.beginPath();
    g.arc(0, 0, 0.82, 0, TAU);
    g.arc(0, 0, 0.58, 0, TAU, true);
    hazard(g, -1, -1, 1, 1, 0.3, 0.14);
    g.restore();
    // rejillas de ventilación en tres caras
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 6 + (i * TAU) / 3;
      g.save();
      g.rotate(a);
      for (let k = 0; k < 3; k++) {
        rr(g, 0.6, -0.12 + k * 0.09, 0.2, 0.04, 0.02);
        g.fillStyle = '#fb7185';
        g.fill();
      }
      g.restore();
    }
    coreGlow(g, 0, 0, 0.48);
    cracks(g, rnd, 0, 0, 1.1, 4, 'rgba(254,205,211,.85)', lw * 1.1, (c) => poly(c, hex));
    rivets(g, regular(6, 0.9, 0), 0.05);
    poly(g, hex);
    stroke(g, RED, lw * 1.8);
  },

  // 1 · Esfera de plasma con dos anillos de contención cruzados y abrazaderas
  (g, rnd, lw) => {
    halo(g, RED, 0.65, 1.7);
    coreGlow(g, 0, 0, 0.62);
    // filamentos de plasma dentro de la esfera
    g.save();
    circle(g, 0, 0, 0.6);
    g.clip();
    g.strokeStyle = 'rgba(255,241,242,.55)';
    g.lineWidth = lw;
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = rnd() * TAU;
      g.moveTo(0, 0);
      g.quadraticCurveTo(Math.cos(a + 0.8) * 0.4, Math.sin(a + 0.8) * 0.4, Math.cos(a) * 0.6, Math.sin(a) * 0.6);
    }
    g.stroke();
    g.restore();
    for (const rot of [0.5, -0.5]) {
      g.save();
      g.rotate(rot);
      g.beginPath();
      g.ellipse(0, 0, 0.96, 0.3, 0, 0, TAU);
      g.strokeStyle = metal(g, '#57534e', '#f5f5f4', '#1c1917');
      g.lineWidth = 0.12;
      g.stroke();
      g.beginPath();
      g.ellipse(0, 0, 0.96, 0.3, 0, 0, TAU);
      g.strokeStyle = 'rgba(250,204,21,.85)';
      g.lineWidth = 0.03;
      g.setLineDash([0.08, 0.08]);
      g.stroke();
      g.setLineDash([]);
      // abrazaderas en los extremos del anillo
      for (const x of [-0.96, 0.96]) {
        rr(g, x - 0.07, -0.13, 0.14, 0.26, 0.03);
        g.fillStyle = metal(g, '#3f3f46', '#e4e4e7', '#09090b', x - 0.07, -0.13, x + 0.07, 0.13);
        g.fill();
      }
      g.restore();
    }
    circle(g, 0, 0, 0.62);
    gloss(g, -0.6, -0.6, 0.1, 0.1, 0.35);
  },

  // 2 · Celda de antimateria: jaula de barras con tapas y un orbe en vacío
  (g, rnd, lw) => {
    halo(g, '#fb7185', 0.6, 1.6);
    g.rotate(0.4);
    // tapas
    for (const y of [-0.82, 0.82]) {
      rr(g, -0.62, y - 0.13, 1.24, 0.26, 0.08);
      g.fillStyle = metal(g, '#44403c', '#fafaf9', '#0c0a09', -0.62, y - 0.13, 0.62, y + 0.13);
      g.fill();
      rr(g, -0.62, y - 0.13, 1.24, 0.26, 0.08);
      stroke(g, RED, lw * 1.3);
      rivets(g, [-0.45, y, 0, y, 0.45, y], 0.04);
    }
    // cilindro de vacío (cristal tenue)
    rr(g, -0.5, -0.7, 1, 1.4, 0.1);
    g.fillStyle = 'rgba(253,164,175,.08)';
    g.fill();
    coreGlow(g, 0, 0, 0.32, '#e11d48');
    // campo de confinamiento: anillo fino
    g.beginPath();
    g.ellipse(0, 0, 0.42, 0.14, 0, 0, TAU);
    stroke(g, 'rgba(254,205,211,.8)', lw);
    // barras de la jaula
    for (const x of [-0.5, -0.17, 0.17, 0.5]) {
      rr(g, x - 0.045, -0.7, 0.09, 1.4, 0.03);
      g.fillStyle = cyl(g, x - 0.045, x + 0.045, '#71717a', '#fafafa', '#18181b');
      g.fill();
    }
    // etiqueta de peligro en una barra
    rr(g, 0.36, -0.2, 0.28, 0.4, 0.03);
    hazard(g, 0.36, -0.2, 0.64, 0.2, 0.14, 0.05);
  },

  // 3 · Núcleo de fusión toroidal (tokamak): rosquilla con bobinas y plasma interior
  (g, rnd, lw) => {
    halo(g, RED, 0.6, 1.6);
    g.rotate(-0.3);
    const torus = (c) => {
      c.beginPath();
      c.ellipse(0, 0, 0.95, 0.62, 0, 0, TAU);
      c.ellipse(0, 0, 0.42, 0.24, 0, 0, TAU, true);
    };
    torus(g);
    g.fillStyle = radial(g, 0, 0, 0.95, [[0.4, '#1c0910'], [0.6, '#5b1a2a'], [0.8, '#a8586a'], [1, '#2a0a12']]);
    g.fill('evenodd');
    // ventana de plasma a lo largo del toro
    g.beginPath();
    g.ellipse(0, 0, 0.7, 0.44, 0, 0, TAU);
    g.strokeStyle = '#fb7185';
    g.lineWidth = 0.09;
    g.stroke();
    g.beginPath();
    g.ellipse(0, 0, 0.7, 0.44, 0, 0, TAU);
    g.strokeStyle = '#fff1f2';
    g.lineWidth = 0.03;
    g.stroke();
    // bobinas de campo toroidal
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const x = Math.cos(a) * 0.68;
      const y = Math.sin(a) * 0.43;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      rr(g, -0.05, -0.17, 0.1, 0.34, 0.03);
      g.fillStyle = metal(g, '#92400e', '#fde68a', '#451a03', -0.05, -0.17, 0.05, 0.17);
      g.fill();
      g.restore();
    }
    // solenoide central
    g.beginPath();
    g.ellipse(0, 0, 0.32, 0.17, 0, 0, TAU);
    g.fillStyle = metal(g, '#3f3f46', '#e4e4e7', '#09090b', -0.32, -0.17, 0.32, 0.17);
    g.fill();
    torus(g);
    stroke(g, RED, lw * 1.6);
  },

  // 4 · Célula de energía sobrecargada: bloque hinchado con indicadores y fuga roja
  (g, rnd, lw) => {
    halo(g, RED, 0.55, 1.5);
    g.rotate(0.25);
    const cell = (c) => {
      c.beginPath();
      c.moveTo(-0.7, -0.88);
      c.lineTo(0.7, -0.88);
      c.quadraticCurveTo(1.0, 0, 0.7, 0.88);
      c.lineTo(-0.7, 0.88);
      c.quadraticCurveTo(-0.95, 0, -0.7, -0.88);
      c.closePath();
    };
    cell(g);
    g.fillStyle = cyl(g, -0.95, 1.0, '#4a1622', '#fecdd3', '#14050a');
    g.fill();
    g.save();
    cell(g);
    g.clip();
    rr(g, -1, -0.62, 2, 0.16, 0);
    hazard(g, -1, -0.62, 1, -0.46, 0.18, 0.07);
    // ventana del electrolito
    rr(g, -0.45, -0.3, 0.9, 0.7, 0.08);
    g.fillStyle = radial(g, 0, 0.05, 0.6, [[0, '#fff1f2'], [0.3, '#fb7185'], [1, '#4c0519']]);
    g.fill();
    // fila de indicadores (todos en rojo: sobrecarga)
    for (let k = 0; k < 4; k++) {
      circle(g, -0.36 + k * 0.24, 0.62, 0.06);
      g.fillStyle = k < 3 ? '#f43f5e' : '#facc15';
      g.fill();
    }
    cracks(g, rnd, 0.55, 0.1, 0.6, 3, 'rgba(254,205,211,.85)', lw * 0.9);
    g.restore();
    // bornes
    for (const x of [-0.35, 0.35]) {
      rr(g, x - 0.12, -1.02, 0.24, 0.16, 0.04);
      g.fillStyle = x < 0 ? '#1f2937' : '#b91c1c';
      g.fill();
    }
    text(g, '!', 0, 0.05, 0.42, '#fff1f2');
    cell(g);
    stroke(g, RED, lw * 1.6);
  },

  // 5 · Cristal de energía inestable: racimo rojo fracturado en un marco de sujeción
  (g, rnd, lw) => {
    halo(g, RED, 0.65, 1.7);
    // marco triangular de sujeción
    const fr = regular(3, 0.98, -Math.PI / 2);
    poly(g, fr);
    g.strokeStyle = metal(g, '#52525b', '#f4f4f5', '#09090b');
    g.lineWidth = 0.12;
    g.stroke();
    // cristales (de atrás adelante)
    const shards = [
      [-0.3, 0.3, 0.2, 0.75, -0.35],
      [0.28, 0.32, 0.18, 0.7, 0.3],
      [0, 0.38, 0.27, 1.0, 0],
    ];
    for (const [x, y, w, h, a] of shards) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      const pts = [0, -h, w, -h * 0.55, w * 0.7, 0, -w * 0.7, 0, -w, -h * 0.55];
      poly(g, pts);
      g.fillStyle = radial(g, 0, -h * 0.5, h, [[0, '#ffe4e6'], [0.35, '#fb7185'], [0.8, '#9f1239'], [1, '#3f0716']]);
      g.fill();
      line(g, [0, -h, 0, 0], 'rgba(255,241,242,.55)', lw * 0.8);
      poly(g, pts);
      stroke(g, '#fecdd3', lw);
      g.restore();
    }
    cracks(g, rnd, 0, -0.1, 0.6, 3, 'rgba(255,255,255,.8)', lw * 0.8);
    // garras del marco en los vértices
    for (let i = 0; i < 3; i++) {
      const x = fr[i * 2];
      const y = fr[i * 2 + 1];
      circle(g, x, y, 0.1);
      g.fillStyle = metal(g, '#3f3f46', '#fafafa', '#09090b', x - 0.1, y - 0.1, x + 0.1, y + 0.1);
      g.fill();
      circle(g, x, y, 0.1);
      stroke(g, RED, lw);
    }
  },
];

// Animación de cada diseño (mismo formato que js/config/debris.js)
export const HULK_ANIM = [
  { lights: [[-0.55, -0.38, '#fbbf24', 0.25, 0, 0.18], [0.85, -0.55, '#f43f5e', 0.9, 0.3, 0.08]] },
  { sweep: ['#ddd6fe', 0.25] }, // tobera fría: solo un reflejo metálico que la recorre
  { lights: [[0.7, -0.45, '#facc15', 0.6, 0, 0.09], [-0.7, 0.45, '#facc15', 0.6, 0.5, 0.09]] },
  { sweep: ['#a5f3fc', 0.35], lights: [[0.66, -0.9, '#f43f5e', 1.1, 0, 0.12]] },
  { lights: [[-0.55, -0.02, '#fde68a', 0.3, 0, 0.12], [0.05, -0.12, '#fde68a', 0.35, 0.4, 0.12], [0.5, -0.02, '#fde68a', 0.28, 0.7, 0.1]] },
  { sweep: ['#bfdbfe', 0.3], lights: [[0.9, 0, '#a78bfa', 0.8, 0, 0.1]] },
  { sweep: ['#ddd6fe', 0.22], lights: [[-0.02, -0.6, '#a5b4fc', 0.35, 0, 0.07]] }, // antena: reflejo y piloto débil
  { sweep: ['#e9d5ff', 0.2] }, // escudo térmico: solo un reflejo frío
];
export const CORE_ANIM = [
  { pulse: ['#f43f5e', 1.2, 0.45, 0.7], flick: [0, 0, '#fecdd3', 0.35] },
  { pulse: ['#fb7185', 1.6, 0.5, 0.85], flick: [0, 0, '#fff1f2', 0.4] },
  { pulse: ['#e11d48', 2.1, 0.55, 0.55], flick: [0, 0, '#ffe4e6', 0.25] },
  { pulse: ['#f43f5e', 0.9, 0.4, 0.9], lights: [[0.7, 0, '#fff1f2', 1.4, 0, 0.12], [-0.7, 0, '#fff1f2', 1.4, 0.5, 0.12]] },
  { pulse: ['#f43f5e', 1.4, 0.4, 0.6], lights: [[-0.36, 0.62, '#f43f5e', 2.5, 0, 0.09], [0.36, 0.62, '#facc15', 3, 0.3, 0.09]] },
  { pulse: ['#fb7185', 1.1, 0.5, 0.8], flick: [0, 0, '#fff1f2', 0.3], sweep: ['#ffe4e6', 0.4] },
];
