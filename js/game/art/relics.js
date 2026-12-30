// VIDA DE LAS PIEZAS VALIOSAS · especial (cian), ancestral (púrpura) y legendario (oro)
// Cada una hace lo SUYO, horneado en su tira (art/live.js): una sola orden por pieza y fotograma
// donde antes había hasta ocho luces. Las posiciones son las de su dibujo.
import { TAU, circle, poly } from './kit.js';
import { sin, fr, hash, glow, disc, wire, clipTo, vent } from './lifekit.js';

const ICE = '#d6fbff';
const CYAN = '#22d3ee';
const VIO = '#c06bff';
const ROSE = '#f3b8ff';
const up = (u, n, p) => Math.max(0, sin(u, n, p)); // medio ciclo encendido
const edge = (p, k = 6) => Math.min(1, p * k, (1 - p) * k); // entra y sale suave
const seg = (p, t) => { // punto a lo largo de un trazo
  const n = p.length / 2 - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  const k = t * n - i;
  return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k];
};
// Punto de una elipse inclinada (t en vueltas). El tercero: 1 delante, −1 detrás
const orbit = (rx, ry, rot, t) => {
  const x = Math.cos(t * TAU) * rx;
  const y = Math.sin(t * TAU) * ry;
  return [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot), Math.sign(y) || 1];
};
const bar = (g, c, x, y, w, h, a) => {
  g.globalAlpha = Math.max(0, Math.min(1, a));
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
  g.globalAlpha = 1;
};
const twinkle = (g, c, x, y, r, a) => { // destello de cuatro puntas
  if (a <= 0.02) return;
  glow(g, c, x, y, r, a);
  g.globalAlpha = a;
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 8; i++) g.lineTo(x + Math.sin((i / 8) * TAU) * r * (i % 2 ? 0.1 : 0.8), y - Math.cos((i / 8) * TAU) * r * (i % 2 ? 0.1 : 0.8));
  g.fill();
  g.globalAlpha = 1;
};

const PRISM = [0, -1, 0.55, -0.3, 0.38, 0.75, -0.1, 0.95, -0.5, 0.35, -0.45, -0.45];
const GEODE = [0, -1, 0.42, -0.5, 0.6, 0.2, 0.2, 0.95, -0.35, 0.8, -0.58, 0.05, -0.38, -0.55];
const VEIN = [0.02, -0.9, -0.2, -0.3, 0.1, 0, 0, 0.45, 0.05, 0.85];
const ORDER = [4, 0, 5, 7, 2, 3, 8, 1, 6]; // en qué orden se enciende la tablilla
const AXIS = -0.55; // eje del magnetar

export const RARE_LIFE = {
  // ─── Especial ───
  x_qchip: { box: [-0.79, -0.79, 0.8, 0.8], T: 1.6, draw(g, u) { // calcula: la matriz cambia y los datos salen por los hilos
    g.rotate(0.3);
    glow(g, CYAN, 0, 0, 0.62, 0.4 + 0.15 * sin(u, 2));
    const f = Math.floor(u * 10);
    for (let i = 0; i < 16; i++) {
      const on = hash(i, f + 3) > 0.45;
      bar(g, on ? '#ffffff' : '#0a5a70', -0.245 + (i % 4) * 0.13, -0.245 + (i >> 2) * 0.13, 0.075, 0.075, on ? 1 : 0.8);
    }
    for (let i = 0; i < 14; i++) {
      const p = fr(u * 2 + hash(i, 8));
      const a = (i / 14) * TAU + Math.sin(p * Math.PI) * 0.16;
      const r = 0.34 + p * 0.42;
      disc(g, '#fff3b0', Math.cos(a) * r, Math.sin(a) * r, 0.036, edge(p, 4));
    }
  } },
  x_crystal: { box: [-0.79, -1.27, 0.8, 0.98], T: 2.4, draw(g, u) { // una lectura láser recorre la memoria
    glow(g, CYAN, 0, 0, 0.9, 0.3 + 0.14 * sin(u));
    clipTo(g, (c) => poly(c, PRISM), () => {
      const y = -1.15 + u * 2.3;
      bar(g, '#ffffff', -0.7, y, 1.4, 0.045, 0.95);
      for (let i = 1; i < 8; i++) bar(g, '#b8f8ff', -0.7, y - i * 0.055, 1.4, 0.05, 0.42 * (1 - i / 8));
      for (let i = 0; i < 9; i++) { // los datos leídos quedan encendidos un momento
        const dy = -0.8 + i * 0.19;
        const k = fr((y - dy) / 2.3);
        disc(g, '#ffffff', (hash(i, 2) - 0.5) * 0.55, dy, 0.045, Math.max(0, 1 - k * 2.6));
      }
    });
    twinkle(g, ICE, 0, -0.97, 0.3, up(u, 1, 0.1) ** 6);
  } },
  x_vial: { box: [-0.41, -0.34, 0.68, 1.1], T: 2, draw(g, u) { // hierve despacio y va soltando gotas
    g.rotate(-0.55);
    glow(g, '#2dd4bf', 0, 0.25, 0.6, 0.42 + 0.14 * sin(u, 2));
    for (let i = 0; i < 6; i++) {
      const p = fr(u + hash(i, 1));
      const x = -0.2 + i * 0.08 + sin(p, 2) * 0.03;
      const y = 0.42 - p * 0.42;
      circle(g, x, y, 0.03 + p * 0.025);
      wire(g, '#f0ffff', 0.02, edge(p));
    }
    for (let i = 0; i < 4; i++) {
      const p = fr(u + i / 4);
      const x = (hash(i, 4) - 0.5) * 0.5 * (0.4 + p);
      const y = 0.52 + p * 0.55;
      const s = 0.075 * (1 - p * 0.45);
      glow(g, CYAN, x, y, s * 2.4, 0.7 * edge(p, 4));
      disc(g, '#7ff0f5', x, y, s, edge(p, 4));
      disc(g, '#ffffff', x - s * 0.3, y - s * 0.3, s * 0.3, edge(p, 4));
    }
  } },
  x_optic: { box: [-0.79, -1, 1.03, 0.8], T: 2.6, draw(g, u) { // el diafragma enfoca y lanza su pulso
    const k = 0.5 + 0.5 * sin(u);
    clipTo(g, (c) => circle(c, 0, 0, 0.42), () => {
      glow(g, '#8ff3ff', 0, 0, 0.5, 0.55 + 0.4 * k);
      g.save();
      g.rotate(k * 0.9);
      for (let i = 0; i < 6; i++) { // láminas
        g.rotate(TAU / 6);
        g.beginPath();
        g.moveTo(0.1 + k * 0.17, -0.5);
        g.lineTo(0.5, -0.5);
        g.lineTo(0.5, 0.35);
        g.lineTo(0.1 + k * 0.17, 0.12);
        g.closePath();
        g.fillStyle = 'rgba(6,46,60,.62)';
        g.fill();
        wire(g, '#7fe9f7', 0.018, 0.8);
      }
      g.restore();
      disc(g, '#ffffff', 0, 0, 0.09 + 0.07 * k);
    });
    const p = fr(u - 0.25) / 0.5;
    if (p < 1) { circle(g, 0, 0, 0.44 + p * 0.42); wire(g, ICE, 0.05 * (1 - p), 1 - p); }
    const [a, b] = [Math.PI * 1.55, Math.PI * 0.15]; // pilotos de los pivotes
    glow(g, CYAN, Math.cos(a) * 0.92, 0.1 + Math.sin(a) * 0.92, 0.2, up(u, 2));
    glow(g, CYAN, Math.cos(b) * 0.92, 0.1 + Math.sin(b) * 0.92, 0.2, up(u, 2, 0.5));
  } },
  x_node: { box: [-1.27, -1.13, 1.28, 1.13], T: 2, draw(g, u) { // el núcleo reparte su señal, antena por antena
    glow(g, CYAN, 0, 0, 0.5, 0.5 + 0.3 * sin(u, 5));
    disc(g, '#ffffff', 0, 0, 0.1, 0.9);
    for (const [k, i] of [0, 1, 2, 3, 5].entries()) {
      const p = fr(u - k / 5) * 2.2;
      const [x, y] = [Math.cos((i / 6) * TAU), Math.sin((i / 6) * TAU)];
      if (p < 0.6) glow(g, ICE, x * (0.25 + p * 1.25), y * (0.25 + p * 1.25), 0.17, 1);
      const h = p - 0.55;
      if (h > 0 && h < 1) {
        glow(g, CYAN, x, y, 0.26, 1 - h);
        circle(g, x, y, 0.06 + h * 0.2);
        wire(g, ICE, 0.035, 1 - h);
      } else glow(g, CYAN, x, y, 0.13, 0.4);
    }
  } },
  x_coil: { box: [-0.68, -0.94, 1.48, 0.8], T: 1.6, draw(g, u) { // corriente que no se detiene, y vapor criogénico
    g.rotate(-0.35);
    for (let i = 0; i < 3; i++) {
      const p = fr(u + i / 3);
      const y = -0.58 + p * 1.1;
      bar(g, '#ffffff', -0.29, y, 0.58, 0.05, edge(p, 8));
      bar(g, '#ffe48a', -0.29, y - 0.08, 0.58, 0.08, 0.55 * edge(p, 8));
      glow(g, '#ffd166', 0, y, 0.36, 0.4 * edge(p, 8));
    }
    vent(g, u, 0.9, 0.8, 1.1, { c: '#e0f7ff', n: 5, len: 0.42, r: 0.15, k: 0.55 });
    for (const [i, [x, y]] of [[-0.25, -0.72], [0.2, -0.66], [0.02, -0.78]].entries()) twinkle(g, ICE, x, y, 0.2, up(u, 1, i / 3) ** 5);
  } },
  x_meta: { box: [-1.03, -0.94, 1.1, 0.55], T: 3, draw(g, u) { // la luz se dobla al pasar: una ola que recorre los anillos
    g.rotate(0.25);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) {
      const x = -0.8 + c * 0.2;
      const y = -0.6 + r * 0.2;
      if (y > 0.3 && x > -0.1) continue; // lado roto
      const k = up(u, 1, -(x + y * 0.6) * 0.42) ** 4;
      if (k < 0.04) continue;
      circle(g, x, y, 0.07);
      wire(g, ['#ffffff', '#b8fff4', '#ffd6ff'][(r + c) % 3], 0.05, k);
      glow(g, ['#7dfbff', '#5eead4', '#f0abfc'][(r + c) % 3], x, y, 0.17, k * 0.7);
    }
  } },
  x_fusion: { box: [-0.79, -0.79, 1.25, 0.8], T: 1.2, draw(g, u) { // el plasma da la vuelta y se escapa por la rotura
    for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) {
      const a = 0.55 + fr(u + i / 3) * (TAU - 0.95) - k * 0.07;
      if (a < 0.5) continue;
      glow(g, k ? CYAN : '#ffffff', Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.17 - k * 0.012, 0.75 * (1 - k / 7));
    }
    const n = Math.floor(u * 30);
    glow(g, '#8ff3ff', 0.62, 0.05, 0.5, 0.75 + 0.25 * hash(n, 1));
    glow(g, '#ffffff', 0.62, 0.05, 0.26, 0.9);
    vent(g, u, 0.72, 0.05, 0.08, { c: '#7defff', n: 6, len: 0.5, r: 0.13, k: 0.9, spread: 0.5, turns: 2 });
    disc(g, '#ffffff', 0, 0, 0.05 + 0.02 * sin(u, 2));
  } },

  // ─── Ancestral ───
  a_shard: { box: [-0.88, -0.98, 0.89, 0.98], T: 3, draw(g, u) { // la veta late de la base a la punta
    glow(g, VIO, 0, 0, 1, 0.3 + 0.14 * sin(u));
    clipTo(g, (c) => poly(c, GEODE), () => {
      for (let i = 0; i < 9; i++) {
        const p = fr(u * 2) - i * 0.04;
        if (p < 0) continue;
        const [x, y] = seg(VEIN, 1 - p);
        glow(g, i ? '#f0abfc' : '#ffffff', x, y, 0.24 - i * 0.018, 1 - i / 9);
      }
    });
    for (let i = 0; i < 5; i++) { // motas que suben a su alrededor
      const p = fr(u + i / 5);
      const x = Math.sin((p + i * 0.37) * TAU) * 0.72;
      disc(g, ROSE, x, 0.85 - p * 1.75, 0.034, edge(p, 4));
      glow(g, VIO, x, 0.85 - p * 1.75, 0.12, 0.8 * edge(p, 4));
    }
  } },
  a_relic: { box: [-0.79, -0.94, 0.8, 0.86], T: 4.5, draw(g, u) { // los nueve signos se encienden uno a uno: está contando
    g.rotate(-0.12);
    for (const [n, i] of ORDER.entries()) {
      const p = fr(u - n / 9) * 9;
      const k = p < 3 ? Math.min(1, p * 4) * (1 - p / 3) : 0;
      if (k <= 0) continue;
      const x = -0.38 + (i % 3) * 0.38;
      const y = -0.55 + Math.floor(i / 3) * 0.5;
      glow(g, '#e879f9', x, y, 0.36, k);
      glow(g, '#ffffff', x, y, 0.16, k * 0.7);
      circle(g, x, y, 0.17 + (p / 3) * 0.08);
      wire(g, ROSE, 0.025, k);
    }
  } },
  a_mask: { box: [-0.61, -0.58, 0.61, 0.58], T: 5, draw(g, u) { // te busca con la mirada, y parpadea
    const eye = (k) => (c) => {
      c.beginPath();
      c.moveTo(-0.57, 0);
      c.quadraticCurveTo(0, -0.47 * k, 0.57, 0);
      c.quadraticCurveTo(0, 0.47 * k, -0.57, 0);
    };
    const look = [[0, 0], [0.2, 0], [0.2, 0.02], [-0.04, 0.03], [-0.21, 0], [-0.2, -0.02], [0, 0]];
    const [x, y] = (() => {
      const t = u * 6;
      const i = Math.floor(t);
      const k = Math.min(1, fr(t) * 4) ** 2;
      const a = look[i];
      const b = look[(i + 1) % 7];
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    })();
    const lid = Math.min(1, Math.abs(u - 0.52) * 22); // 0 cerrado
    g.fillStyle = '#1a0d33';
    eye(1)(g);
    g.fill();
    clipTo(g, eye(Math.max(0.04, lid)), () => {
      g.fillStyle = '#2b0f57';
      g.fillRect(-0.6, -0.3, 1.2, 0.6);
      glow(g, '#e879f9', x, y, 0.42, 0.9);
      disc(g, '#c44df0', x, y, 0.2);
      disc(g, '#f5c6ff', x, y, 0.135);
      g.fillStyle = '#12051f';
      g.beginPath();
      g.ellipse(x, y, 0.036, 0.125, 0, 0, TAU);
      g.fill();
      disc(g, '#ffffff', x - 0.07, y - 0.08, 0.034);
    });
    eye(Math.max(0.04, lid))(g);
    wire(g, '#ecd0ff', 0.035);
    for (let i = 0; i < 4; i++) glow(g, '#fde68a', Math.cos((i / 4) * TAU + 0.785) * 0.62, Math.sin((i / 4) * TAU + 0.785) * 0.62, 0.15, up(u, 2, i / 4));
  } },
  a_idol: { box: [-1.13, -0.73, 1.13, 0.68], T: 2.6, draw(g, u) { // dos luces recorren el anillo, por delante y por detrás
    glow(g, VIO, -0.1, -0.1, 0.7, 0.35 + 0.2 * sin(u));
    for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) {
      const [x, y, z] = orbit(0.98, 0.3, -0.4, u + j / 2 - i * 0.013);
      if (z < 0 && Math.hypot(x, y) < 0.62) continue;
      glow(g, i ? '#d99bff' : '#ffffff', x, y, (0.21 - i * 0.015) * (z > 0 ? 1 : 0.7), 1 - i / 9);
    }
    for (let i = 0; i < 5; i++) glow(g, ROSE, -0.4 + i * 0.2, 0.12, 0.14, up(u, 2, -i / 5) ** 2);
  } },
  a_obelisk: { box: [-0.49, -1.43, 0.58, 1.01], T: 3, draw(g, u) { // la columna sube encendiéndose y dispara por la punta
    g.rotate(0.25);
    for (let i = 0; i < 5; i++) {
      const k = Math.max(0, 1 - Math.abs(fr(u) * 1.6 - 0.1 - (4 - i) * 0.18) * 3.4);
      glow(g, '#e879f9', 0, -0.68 + i * 0.34, 0.34, k);
      glow(g, '#ffffff', 0, -0.68 + i * 0.34, 0.15, k * 0.8);
    }
    const p = (u - 0.55) / 0.32;
    glow(g, '#f0abfc', 0, -1.06, 0.26, p > 0 && p < 1 ? 1 : 0.4);
    if (p > 0 && p < 1) {
      bar(g, '#ffffff', -0.02, -1.1 - p * 0.42, 0.04, 0.42 * (1 - p * 0.4), 1 - p);
      circle(g, 0, -1.06, 0.05 + p * 0.28);
      wire(g, ROSE, 0.04 * (1 - p) + 0.01, 1 - p);
    }
  } },
  a_scepter: { box: [-0.85, -1.06, 1.06, 0.86], T: 1.8, draw(g, u) { // tres chispas dan vueltas al cristal y la energía sube por el asta
    const [x, y] = [0.55, -0.55];
    glow(g, '#e879f9', x, y, 0.55, 0.6 + 0.25 * sin(u, 2));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
      const [dx, dy] = orbit(0.36, 0.14, -0.785 + j * 1.05, u + j / 3 - i * 0.03);
      glow(g, i ? '#d99bff' : '#ffffff', x + dx, y + dy, 0.12 - i * 0.012, 1 - i / 6);
    }
    for (let i = 0; i < 2; i++) {
      const p = fr(u + i / 2);
      glow(g, '#f0abfc', -0.78 + p * 1.14, 0.78 - p * 1.14, 0.16, 0.9 * edge(p));
    }
    twinkle(g, '#ffffff', x - 0.04, y - 0.12, 0.26, up(u, 1) ** 5);
  } },
  a_disc: { box: [-1, -1, 0.98, 1.01], T: 4, draw(g, u) { // tres manecillas de luz, cada anillo con su paso
    for (const [r, c, n, w] of [[0.83, '#e879f9', 1, 0.17], [0.56, '#c084fc', -2, 0.16], [0.33, '#f5c6ff', 3, 0.13]]) for (let i = 0; i < 8; i++) {
      const a = fr(u * n - Math.sign(n) * i * 0.028) * TAU;
      if (r > 0.7 && (a < 0.36 || a > TAU - 0.12)) continue; // trozo perdido
      glow(g, i ? c : '#ffffff', Math.cos(a) * r, Math.sin(a) * r, w * (1 - i * 0.05), (1 - i / 8) * 0.9);
    }
    glow(g, '#e879f9', 0, 0, 0.36, 0.55 + 0.35 * sin(u, 2));
    twinkle(g, '#ffffff', 0, 0, 0.2, 0.4 + 0.5 * up(u, 2));
  } },
  a_urn: { box: [-0.68, -1.09, 1.01, 0.68], T: 2.4, draw(g, u) { // lo que guarda se va filtrando por la grieta
    glow(g, '#e879f9', 0.3, 0.3, 0.4, 0.65 + 0.25 * sin(u, 3));
    for (let i = 0; i < 4; i++) { // hebras que salen y se enroscan
      const p = fr(u + i / 4);
      for (let k = 0; k < 6; k++) {
        const q = p - k * 0.035;
        if (q < 0) continue;
        glow(g, k ? '#c46bff' : '#ffffff', 0.32 + q * 0.62 + Math.sin(q * 7 + i) * 0.09, 0.3 - q * q * 0.95 + Math.cos(q * 6 + i) * 0.05, 0.13 * (1 - q * 0.4), 0.85 * (1 - p) * (1 - k / 6) * Math.min(1, p * 8));
      }
    }
    for (let i = 0; i < 5; i++) glow(g, ROSE, -0.5 + i * 0.25, 0.03, 0.16, up(u, 1, -i / 5) ** 3);
    twinkle(g, '#f0abfc', 0, -0.88, 0.22, 0.35 + 0.5 * up(u, 1, 0.3));
  } },

  // ─── Legendario ───
  l_heart: { box: [-0.98, -1.03, 0.98, 1.03], T: 3, draw(g, u) { // la nebulosa gira y late dos veces, como un corazón
    const beat = Math.max(Math.exp(-fr(u * 3) * 9), Math.exp(-fr(u * 3 - 0.22) * 9) * 0.7);
    glow(g, '#f472b6', 0, 0, 1.05, 0.28 + 0.4 * beat);
    clipTo(g, (c) => circle(c, 0, 0, 0.59), () => {
      for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 26; i++) {
        const t = i / 26;
        const a = arm * Math.PI + t * TAU * 0.95 + (u * TAU) / 2;
        const r = 0.08 + t * 0.52;
        glow(g, ['#fff3c4', '#ff9bd2', '#7dd3fc'][i % 3], Math.cos(a) * r, Math.sin(a) * r * 0.85, 0.1 + 0.05 * hash(i, 1), 0.55 * (1 - t * 0.6));
      }
      glow(g, '#ffffff', 0, 0, 0.26 + 0.14 * beat, 0.9);
    });
    for (const [i, [x, y]] of [[0, -0.84], [0, 0.84], [-0.36, -0.68], [0.36, -0.68]].entries()) twinkle(g, '#fff3c4', x, y, 0.2, up(u, 1, i / 4) ** 5);
  } },
  l_antimatter: { box: [-1.16, -1.16, 1.16, 1.16], T: 2, draw(g, u) { // el disco gira a la singularidad y las bobinas la sujetan por turnos
    glow(g, '#a855f7', 0, 0, 0.8, 0.35 + 0.12 * sin(u, 2));
    const ring = (front) => {
      for (let i = 0; i < 34; i++) {
        const r = 0.36 + hash(i, 2) * 0.26;
        const [x, y, z] = orbit(r, r * 0.33, -0.4, u * (r < 0.48 ? 2 : 1) + hash(i, 5));
        if (z > 0 === front) glow(g, ['#f0abfc', '#ffffff', '#67e8f9'][i % 3], x, y, 0.07 + hash(i, 7) * 0.05, 0.85);
      }
    };
    ring(false);
    disc(g, '#05010d', 0, 0, 0.2);
    circle(g, 0, 0, 0.215);
    wire(g, '#fbeaff', 0.03, 0.75 + 0.25 * sin(u, 4));
    ring(true);
    for (let i = 0; i < 4; i++) {
      const k = up(u, 1, -i / 4) ** 2;
      const [x, y] = [Math.cos((i / 4) * TAU), Math.sin((i / 4) * TAU)];
      glow(g, '#a5b4fc', x * 0.87, y * 0.87, 0.3, 0.3 + 0.7 * k);
      g.beginPath(); // rayo de contención
      g.moveTo(x * 0.72, y * 0.72);
      for (let s = 1; s < 4; s++) g.lineTo(x * (0.72 - s * 0.13) + (hash(s, Math.floor(u * 30) + i) - 0.5) * 0.12 * y, y * (0.72 - s * 0.13) + (hash(s, Math.floor(u * 30) + i + 9) - 0.5) * 0.12 * x);
      g.lineTo(x * 0.22, y * 0.22);
      wire(g, '#d9dcff', 0.03, k);
    }
  } },
  l_magnetar: { box: [-1.06, -1, 1.06, 1.01], T: 1.8, draw(g, u) { // chorros a pulsos y partículas por las líneas del campo
    glow(g, '#7dd3fc', 0, 0, 0.72, 0.4 + 0.2 * sin(u, 3));
    g.save();
    g.rotate(AXIS);
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
      const p = fr(u * 2 + i / 4);
      glow(g, i % 2 ? '#93c5fd' : '#ffffff', 0, d * (0.26 + p * 0.85), 0.17 * (1 - p * 0.4), (1 - p) * Math.min(1, p * 8));
    }
    for (const [j, L] of [0.8, 1.05].entries()) for (const s of [1, -1]) for (let i = 0; i < 5; i++) {
      const th = 0.12 + fr(u + j * 0.4 + (s + 1) / 4 - i * 0.025) * (Math.PI - 0.24);
      const r = L * Math.sin(th) ** 2;
      glow(g, i ? '#38bdf8' : '#ffffff', s * Math.sin(th) * r, Math.cos(th) * r, 0.1 - i * 0.012, 1 - i / 5);
    }
    g.restore();
    glow(g, '#ffffff', 0, 0, 0.34, 0.6 + 0.3 * hash(Math.floor(u * 30), 3));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6;
      glow(g, '#bae6fd', Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.22, 0.25 + 0.75 * up(u, 1, -i / 6) ** 2);
    }
  } },
  l_dyson: { box: [-1.16, -1.18, 1.16, 0.82], T: 2.8, draw(g, u) { // la estrella arde y manda su luz a cada espejo
    glow(g, '#fbbf24', 0, 0, 0.75, 0.5 + 0.12 * sin(u, 2));
    for (let i = 0; i < 9; i++) { // corona
      const a = (i / 9) * TAU + sin(u, 1, i / 9) * 0.3;
      const r = 0.2 + 0.06 * sin(u, 2, i * 0.37);
      glow(g, i % 2 ? '#ff9a2c' : '#ffe08a', Math.cos(a) * r, Math.sin(a) * r, 0.13, 0.8);
    }
    glow(g, '#ffffff', 0, 0, 0.26, 0.85);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.75 + 0.16 + (i / 6) * (Math.PI * 1.5 - 0.32);
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const p = fr(u - i / 7) * 3;
      if (p < 1) for (let k = 0; k < 4; k++) glow(g, k ? '#ffd166' : '#ffffff', x * (0.24 + p * 0.56 - k * 0.05), y * (0.24 + p * 0.56 - k * 0.05), 0.12 - k * 0.015, 1 - k / 4);
      else if (p < 2.2) twinkle(g, '#9be4ff', x * 0.84, y * 0.84, 0.34, 1 - (p - 1) / 1.2);
    }
    for (const a of [Math.PI * 0.75, Math.PI * 2.25]) glow(g, '#ff8a2c', Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0.17, 0.4 + 0.5 * hash(Math.floor(u * 30), a));
  } },
  l_quasar: { box: [-0.55, -0.68, 0.55, 1.03], T: 2.4, draw(g, u) { // cae la arena de luz y el cuásar gira en el cuello
    glow(g, '#a78bfa', 0, 0, 0.6, 0.45 + 0.15 * sin(u, 2));
    for (let i = 0; i < 12; i++) {
      const p = fr(u * 2 + hash(i, 1));
      const y = -0.6 + p * 1.24;
      disc(g, '#fff0b8', (hash(i, 2) - 0.5) * 0.5 * Math.min(1, Math.abs(y) * 1.6), y, 0.026, edge(p, 7));
    }
    glow(g, '#fde68a', 0, 0.7, 0.34, 0.45 + 0.2 * sin(u, 2));
    for (let i = 0; i < 18; i++) {
      const r = 0.2 + hash(i, 4) * 0.2;
      const [x, y] = orbit(r, r * 0.26, 0, u * (r < 0.3 ? 2 : 1) + hash(i, 6));
      glow(g, ['#f9a8d4', '#ffffff', '#c4b5fd'][i % 3], x, y, 0.085, 0.9);
    }
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
      const p = fr(u * 2 + i / 3);
      glow(g, '#d8ccff', 0, d * p * 0.72, 0.14 * (1 - p * 0.4), (1 - p) * 0.9);
    }
    twinkle(g, '#ffffff', 0, 0, 0.34, 0.75 + 0.2 * sin(u, 3));
  } },
};
