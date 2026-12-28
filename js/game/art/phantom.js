// PHANTOM WRAITH · cuchilla furtiva (2189).
//
// Obsidiana: un casco negro tallado que se traga la luz y dos GUADAÑAS que flotan a los lados. Lo
// único que la delata es un filo celeste en el borde de salida y el canto claro de cada arista.
//   casco     huso estrecho; la proa se abre en dos raíles: es el propio cañón de riel
//   guadañas  se pliegan al acelerar (ship.js · M.split)
//   sombra    con velocidad deja una imagen fantasma detrás (M.wraith)
// Posición que usa el juego: PHANTOM_MUZZLE (boca del cañón).
import { rgba } from '../color.js';
import { glowDot } from '../sprites.js';
import { wingPoint, lin, rad, poly, both, light, edge, plate, seam, within, inset, wire, hexes, glass, put } from './tech.js';

const SPLIT = 0.565; // raíz de las guadañas (la misma de MODELS.phantom.split)
export const PHANTOM_MUZZLE = [0, -2.188];
const LIT = ['#64748b', '#2b374b', '#0e1624'];
const DIM = ['#2a3548', '#111a2a', '#04070e'];
const SCYTHE = [0.62, -0.66, 1.12, -0.22, 1.72, 0.44, 2.06, 1.04, 1.46, 0.68, 1.02, 0.6, 0.68, 0.72];
const SCYTHE_IN = [0.62, -0.66, 1.12, -0.22, 1.72, 0.44, 2.06, 1.04, 1.34, 0.42, 0.94, 0.2, 0.66, 0.16];
const HULL = [0.03, -1.1, 0.16, -1.2, 0.24, -0.88, 0.42, -0.2, 0.5, 0.36, 0.36, 0.94, 0.14, 1.12, 0.03, 0.92];
const HULL_IN = [0.03, -1.1, 0.16, -1.2, 0.15, -0.86, 0.25, -0.18, 0.29, 0.34, 0.2, 0.88, 0.14, 1.12, 0.03, 0.92];

// Cabina propia: dos RENDIJAS. El vidrio va a ras, partido por la espina y con el borde en
// sierra (no devuelve el eco del radar); solo lo delata un hilo de luz
function slits(g, c) {
  const P = [0.028, -1.0, 0.075, -0.86, 0.13, -0.6, 0.165, -0.36, 0.125, -0.31, 0.14, -0.24, 0.095, -0.2, 0.1, -0.12, 0.028, -0.04];
  poly(g, [0, -1.12, 0.1, -0.88, 0.17, -0.6, 0.205, -0.34, 0.15, -0.06, 0, 0.08, -0.15, -0.06, -0.205, -0.34, -0.17, -0.6, -0.1, -0.88]);
  g.fillStyle = lin(g, -0.2, -1, 0.2, 0, [[0, '#7d8ca3'], [0.5, '#2b374b'], [1, '#0a101b']]);
  g.fill();
  edge(g, 0.014, 0.9);
  both(g, (s) => {
    glass(g, c.b, (q) => poly(q, P), -1, 0, s < 0 ? 0.25 : 0.38);
    poly(g, P);
    g.strokeStyle = 'rgba(2,4,10,.9)';
    g.lineWidth = 0.012;
    g.stroke();
    wire(g, [[0.04, -0.93, 0.078, -0.82, 0.133, -0.585, 0.157, -0.38]], c.a, 0.012, s < 0 ? 0.95 : 0.55);
    wire(g, [[0.03, -0.62, 0.13, -0.58], [0.03, -0.36, 0.155, -0.36]], '#02040a', 0.012, 0.9);
    if (s < 0) {
      poly(g, [0.045, -0.82, 0.068, -0.8, 0.105, -0.64, 0.045, -0.655]);
      g.fillStyle = 'rgba(224,242,254,.34)';
      g.fill();
    }
  });
  light(g, c.b, 0.008, (q) => {
    q.moveTo(0, -0.92);
    q.lineTo(0, -0.1);
  });
}

export function phantomDraw(g, c) {
  both(g, (s) => {
    plate(g, SCYTHE, SCYTHE_IN, LIT, DIM, s, -0.7, 1.05);
    // piel furtiva: malla tenue, juntas en sierra, bodega y circuito
    g.save();
    poly(g, SCYTHE);
    g.clip();
    hexes(g, 0.6, -0.6, 2.1, 1.1, 0.065, 'rgba(148,163,184,.13)', 0.007);
    seam(g, [[0.63, -0.1, 0.82, 0.0, 0.9, -0.12, 1.06, 0.04, 1.14, -0.1, 1.24, 0.02], [1.42, 0.12, 1.36, 0.3, 1.5, 0.38, 1.44, 0.6], [1.62, 0.42, 1.6, 0.68]], 0.014, 0.85, 0.22);
    inset(g, [0.72, 0.12, 0.94, 0.06, 1.12, 0.2, 1.04, 0.36, 0.8, 0.36, 0.72, 0.28], '#16202f', '#02040a');
    wire(g, [[0.83, 0.1, 0.92, 0.22, 0.88, 0.35]], '#46566f', 0.01, 0.9);
    wire(g, [[0.7, 0.46, 1.06, 0.44, 1.2, 0.52, 1.42, 0.52, 1.54, 0.6], [1.06, 0.44, 1.18, 0.3, 1.3, 0.3], [0.7, 0.54, 0.92, 0.53]], c.b, 0.009, 0.5);
    g.fillStyle = c.b;
    for (const [x, y] of [[1.54, 0.6], [1.3, 0.3], [0.92, 0.53], [0.78, 0.2]]) g.fillRect(x - 0.016, y - 0.016, 0.032, 0.032);
    g.restore();
    // canto de ataque plateado: la silueta se lee sobre el negro del espacio
    g.strokeStyle = rgba(c.a, s < 0 ? 0.95 : 0.7);
    g.lineWidth = 0.028;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0.63, -0.64);
    g.lineTo(1.12, -0.205);
    g.lineTo(1.715, 0.45);
    g.lineTo(2.04, 1.01);
    g.stroke();
    light(g, c.b, 0.022, (q) => {
      q.moveTo(1.98, 0.97);
      q.lineTo(1.46, 0.665);
      q.lineTo(1.02, 0.585);
      q.lineTo(0.7, 0.695);
    });
    // raíz: pareja de luz con el casco
    light(g, c.b, 0.014, (q) => {
      q.moveTo(0.64, -0.3);
      q.lineTo(0.66, 0.35);
    });
    // raíl de proa
    poly(g, [0.045, -0.98, 0.16, -1.1, 0.15, -1.75, 0.085, -2.14, 0.05, -2.08]);
    g.fillStyle = lin(g, 0.04, -2.1, 0.16, -1, s < 0 ? [[0, '#94a3b8'], [0.5, '#334155'], [1, '#0f172a']] : [[0, '#475569'], [0.5, '#1e293b'], [1, '#070b14']]);
    g.fill();
    edge(g);
    seam(g, [[0.05, -1.26, 0.158, -1.24], [0.05, -1.62, 0.152, -1.6]], 0.012, 0.85, 0.25);
    // freno de boca: dos dientes sueltos
    poly(g, [0.12, -2.02, 0.2, -1.9, 0.185, -2.12, 0.115, -2.2]);
    g.fillStyle = s < 0 ? '#8593a8' : '#46566f';
    g.fill();
    edge(g, 0.01);
    // anillos aceleradores que abrazan los raíles
    for (const y of [-1.22, -1.46, -1.7]) {
      const w = 0.235 + (y + 1.2) * 0.07;
      poly(g, [0.06, y - 0.045, w - 0.03, y - 0.06, w, y - 0.02, w, y + 0.03, w - 0.04, y + 0.055, 0.06, y + 0.045]);
      g.fillStyle = lin(g, 0.05, y, w, y, s < 0 ? [[0, '#0b1220'], [1, '#93a2b8']] : [[0, '#070b14'], [1, '#46566f']]);
      g.fill();
      edge(g, 0.01);
      wire(g, [[w - 0.012, y - 0.02, w - 0.012, y + 0.028]], c.b, 0.012, 0.95);
    }
    // timones en V, sueltos
    poly(g, [0.42, 0.98, 0.535, 0.84, 0.55, 1.14, 0.44, 1.26]);
    g.fillStyle = lin(g, 0.42, 0.84, 0.55, 1.26, s < 0 ? [[0, '#7d8ca3'], [1, '#111a2a']] : [[0, '#46566f'], [1, '#070b14']]);
    g.fill();
    edge(g, 0.012);
    wire(g, [[0.455, 1.235, 0.54, 1.13]], c.b, 0.014, 0.95);
  });
  // alma: línea de carga entre los raíles
  poly(g, [0, -1.9, 0.045, -1.8, 0.05, 0.9, -0.05, 0.9, -0.045, -1.8]);
  g.fillStyle = '#02040a';
  g.fill();
  light(g, c.b, 0.012, (q) => {
    q.moveTo(0, -1.95);
    q.lineTo(0, -1.02);
  });
  both(g, (s) => {
    plate(g, HULL, HULL_IN, LIT, DIM, s, -1.2, 1.1);
    g.strokeStyle = rgba(c.a, s < 0 ? 0.7 : 0.45);
    g.lineWidth = 0.016;
    g.beginPath();
    g.moveTo(0.16, -1.2);
    g.lineTo(0.24, -0.88);
    g.lineTo(0.42, -0.2);
    g.lineTo(0.5, 0.36);
    g.stroke();
    // tomas en rendija, juntas y escamas del dorso
    inset(g, [0.31, -0.26, 0.37, -0.16, 0.415, 0.14, 0.34, 0.1], '#1b2636', '#02040a');
    wire(g, [[0.345, -0.13, 0.385, 0.08]], c.b, 0.01, 0.9);
    within(g, HULL, () => seam(g, [[0.03, 0.2, 0.28, 0.14, 0.49, 0.28], [0.26, 0.42, 0.48, 0.5], [0.03, 0.62, 0.24, 0.56, 0.42, 0.7], [0.2, 0.14, 0.17, 0.58]], 0.013, 0.85, 0.24));
    for (const y of [0.24, 0.35, 0.46]) {
      poly(g, [0.05, y, 0.12, y - 0.03, 0.14, y + 0.03, 0.05, y + 0.065]);
      g.fillStyle = '#04070e';
      g.fill();
    }
    wire(g, [[0.4, 0.78, 0.23, 0.78], [0.38, 0.84, 0.22, 0.84]], c.b, 0.01, 0.6);
    light(g, c.b, 0.012, (q) => {
      q.moveTo(0.515, -0.1);
      q.lineTo(0.545, 0.32);
    });
    light(g, c.b, 0.022, (q) => {
      q.moveTo(0.17, 1.06);
      q.lineTo(0.34, 0.92);
    });
  });
  light(g, c.b, 0.012, (q) => {
    q.moveTo(0, 0.1);
    q.lineTo(0, 0.86);
  });
  slits(g, c);
}

// parche de camuflaje: teselas que se encienden y se apagan al recorrer el ala
const CAMO = [-0.22, -0.22, 0.44, 0.44];
function camo(g, c) {
  g.beginPath();
  g.arc(0, 0, 0.215, 0, 6.3);
  g.clip();
  hexes(g, -0.3, -0.3, 0.35, 0.35, 0.065, c.a, 0.014);
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = rad(g, 0, 0, 0.215, [[0, '#000'], [0.4, 'rgba(0,0,0,.7)'], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(-0.3, -0.3, 0.6, 0.6);
}

export function phantomLive(g, c, t, o) {
  g.globalCompositeOperation = 'lighter';
  const gun = o.gun;
  const my = PHANTOM_MUZZLE[1];
  // boca del cañón: respira en reposo
  g.globalAlpha = 0.35 + 0.2 * Math.sin(t * 2.4);
  g.drawImage(glowDot(c.b), -0.12, my - 0.12, 0.24, 0.24);
  if (gun && (gun.charge > 0 || gun.recoil > 0)) {
    // la carga sube entre los raíles hasta la boca
    const k = Math.min(1, gun.charge);
    g.globalAlpha = Math.min(1, k + gun.recoil * 0.6);
    g.fillStyle = '#ffffff';
    g.fillRect(-0.022, -1.0 - k * 1.1, 0.044, k * 1.1);
    g.drawImage(glowDot(c.b), -0.24, -1.05 - k * 1.1, 0.48, 0.1 + k * 1.1);
    const z = 0.25 * (0.5 + k * 0.8 + gun.recoil);
    g.globalAlpha = Math.min(1, k * 0.8 + gun.recoil);
    g.drawImage(glowDot('#ffffff'), -z, my - z, z * 2, z * 2);
  }
  else {
    // en reposo, una chispa salta de anillo en anillo hasta la boca
    const r = (t * 1.1) % 1.6;
    if (r < 1) {
      g.globalAlpha = 0.9 * Math.sin(r * Math.PI);
      g.drawImage(glowDot(c.b), -0.2, -1.22 - Math.floor(r * 3) * 0.24 - 0.07, 0.4, 0.14);
    }
  }
  // el camuflaje se rehace por zonas
  const q = (t * 0.32) % 1;
  const m = g.getTransform();
  g.globalAlpha = 0.75 * Math.sin(q * Math.PI);
  for (let i = -1; i < 2; i += 2) {
    const [px, py] = wingPoint(o.sails, SPLIT, i * (0.86 + q * 0.54), 0.08 + q * 0.33);
    g.translate(px, py);
    put(g, 'pcamo', c, Math.hypot(m.a, m.b), CAMO, camo);
    g.setTransform(m);
  }
  // un latido recorre los filos: de la punta de cada guadaña hacia la raíz
  const f = (t * 0.45) % 1;
  const x = 1.98 - f * 1.28;
  const y = f < 0.4 ? 0.97 - f * 0.76 : 0.665 - (f - 0.4) * 0.05;
  g.globalAlpha = Math.sin(f * Math.PI);
  for (let i = -1; i < 2; i += 2) {
    const [px, py] = wingPoint(o.sails, SPLIT, x * i, y);
    g.drawImage(glowDot(c.b), px - 0.16, py - 0.1, 0.32, 0.2);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
