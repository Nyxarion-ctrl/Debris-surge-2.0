// BASURA TÓXICA · residuos de 2189
//
// Contenciones de cerámica y grafito que fallaron: la carcasa rota va en el dibujo fijo y lo que
// contienen sigue VIVO en su tira (art/live.js). Se leen de un golpe por tres cosas comunes: coraza
// clara, galones ámbar de aviso y un producto encendido que se escapa. Cada una tiene silueta propia.
//   biobag    saco de cultivo: membrana viva en una garra de cerámica, suelta esporas
//   canister  célula de gas a presión: tubo de cristal agrietado con el gas girando dentro
//   drum      reactor de ácido: tanque con ventana, el líquido se mece y gotea por la esquina rota
//   nano      cubo de nanoplaga: el enjambre sale por la brecha y vuelve a entrar
//   coolant   esfera criogénica con aro: niebla helada y cristales que crecen
//   sludge    lodo reactivo: una masa que late, se traga la chatarra y revienta en burbujas
//   rtg       estrella de isótopo: el calor corre por las aletas y emite anillos de radiación
//   rod       haz de combustible en jaula magnética rota, con luz Cherenkov recorriéndolo
import { TAU, poly, rr, circle, radial, regular, bolt, spec, cracks, line } from './kit.js';
import { sin, cos, fr, hash, glow, disc, wire, clipTo, vent, drip, hull, chevrons, breach, CERAMIC, GRAPHITE } from './lifekit.js';

const LIME = '#b8f12e';
const haze = (g, c, a = 0.34, r = 1.4) => glow(g, c, 0, 0, r, a);
const P = (pts) => (g) => poly(g, pts);

// Símbolos de peligro proyectados
function trefoil(g, x, y, r, c) {
  g.fillStyle = c;
  for (let i = 0; i < 3; i++) {
    const a = -TAU / 4 + (i * TAU) / 3;
    g.beginPath();
    g.arc(x, y, r, a - 0.52, a + 0.52);
    g.arc(x, y, r * 0.32, a + 0.52, a - 0.52, true);
    g.fill();
  }
  disc(g, c, x, y, r * 0.18);
}
function biohazard(g, x, y, r, c) {
  g.strokeStyle = c;
  g.lineWidth = r * 0.24;
  for (let i = 0; i < 3; i++) {
    const a = -TAU / 4 + (i * TAU) / 3;
    g.beginPath();
    g.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.42, a + 0.65, a - 0.65 + TAU);
    g.stroke();
  }
  circle(g, x, y, r * 0.34);
  g.lineWidth = r * 0.14;
  g.stroke();
}

// ─── Siluetas y ventanas que comparten la carcasa y su vida ───
const sac = (g) => {
  g.beginPath();
  g.moveTo(-0.16, -0.56);
  g.bezierCurveTo(-0.86, -0.5, -0.86, 0.5, -0.34, 0.76);
  g.bezierCurveTo(0.08, 0.95, 0.72, 0.78, 0.74, 0.16);
  g.bezierCurveTo(0.76, -0.38, 0.46, -0.52, 0.16, -0.56);
  g.closePath();
};
const tube = (g) => rr(g, -0.52, -0.31, 0.94, 0.62, 0.05);
const tank = (g) => rr(g, -0.36, -0.5, 0.72, 0.94, 0.12);
const HEX = regular(6, 0.94, TAU / 12);
const well = (g) => circle(g, 0.05, -0.03, 0.44);
const RIM = [0.3, -0.42, 0.52, -0.62, 0.74, -0.46, 0.98, -0.52, 0.9, -0.2, 0.68, -0.12, 0.62, 0.12, 0.42, 0.02];

// Lodo reactivo: UNA masa cuyo borde late y empuja, con la chatarra que se está tragando dentro
function mass(g, u) {
  const edge = (k, o = 0) => (c) => {
    c.beginPath();
    for (let i = 0; i < 64; i++) {
      const q = i / 64;
      const r = (0.78 + 0.1 * sin(q, 3, u) + 0.07 * sin(q, 5, -u + 0.2) * (1 + 0.6 * sin(u, 1)) + 0.05 * sin(q, 8, 2 * u)) * k;
      c.lineTo(Math.cos(q * TAU) * r + o, Math.sin(q * TAU) * r * 0.95 + o);
    }
    c.closePath();
  };
  const body = edge(1);
  body(g);
  g.fillStyle = radial(g, -0.25, -0.3, 1.15, [[0, '#dbe657'], [0.35, '#98a626'], [0.75, '#4d5714'], [1, '#191c06']]);
  g.fill();
  clipTo(g, body, () => {
    const sink = 0.04 * sin(u, 1);
    g.save(); // placa, tubo y chapa de aviso, medio hundidos
    g.translate(-0.26, 0.2 + sink);
    g.rotate(0.5 + 0.08 * sin(u, 1, 0.3));
    hull(g, (c) => rr(c, -0.27, -0.19, 0.54, 0.38, 0.04), ['#6fd092', '#1f7a4c', '#07261a'], { w: 0.03, ink: 0.035 });
    g.fillStyle = '#ffd36b';
    for (let i = 0; i < 4; i++) g.fillRect(-0.2 + i * 0.11, -0.13, 0.06, 0.035);
    g.fillStyle = '#0b130f';
    g.fillRect(-0.09, -0.04, 0.2, 0.15);
    g.restore();
    g.save();
    g.translate(0.2, -0.32 - sink);
    g.rotate(0.35 - 0.07 * sin(u, 1));
    const sign = (c) => rr(c, -0.26, -0.13, 0.52, 0.26, 0.03);
    hull(g, sign, CERAMIC, { w: 0.03, ink: 0.035 });
    chevrons(g, sign, -0.26, -0.07, 0.52, 0.14, { s: 0.08 });
    g.restore();
    hull(g, P([0.34, 0.1, 0.5, 0.04, 0.72, 0.5, 0.56, 0.58]), GRAPHITE, { w: 0.03, ink: 0.035 });
    for (const [x, y, q] of [[-0.2, 0.46, 0.3], [0.24, -0.1, 0.24], [0.6, 0.44, 0.22]]) disc(g, '#7c8a1e', x, y + sink, q, 0.8); // lodo que ya las cubre
    edge(0.86, 0.09)(g); // sombra del volumen
    wire(g, 'rgba(25,28,6,.45)', 0.16);
    g.beginPath();
    g.arc(0, 0, 0.62, 3.5, 4.5);
    wire(g, '#f7ffbe', 0.07, 0.75);
  });
  body(g);
  g.lineJoin = 'round';
  wire(g, '#0f1203', 0.055);
}

export const TOXIC = {
  t_biobag(g, rnd) {
    haze(g, '#9fd12a');
    g.rotate(-0.25);
    sac(g);
    g.fillStyle = radial(g, -0.2, -0.05, 1, [[0, '#f0f7c8'], [0.4, '#b9cf58'], [0.8, '#5d7420'], [1, '#26300c']]);
    g.fill();
    clipTo(g, sac, () => { // venas de la membrana
      cracks(g, rnd, -0.3, -0.3, 0.9, 5, 'rgba(58,82,10,.6)', 0.035);
      cracks(g, rnd, 0.3, 0.4, 0.7, 4, 'rgba(58,82,10,.5)', 0.03);
      spec(g, -0.4, -0.2, 0.18, 0.42, 0.6, 0.25);
    });
    sac(g);
    wire(g, 'rgba(20,28,6,.9)', 0.05);
    // garra de cerámica: cuatro costillas que lo abrazan desde el collar
    for (const [a, b, w] of [[-0.86, -0.1, 0.17], [-0.3, 0.1, 0.13], [0.3, 0.08, 0.13], [0.86, 0.02, 0.17]]) {
      hull(g, (c) => {
        const s = Math.sign(a) || 1;
        c.beginPath();
        c.moveTo(s * 0.08, -0.72);
        c.quadraticCurveTo(a * 1.18, -0.62, a, b);
        c.quadraticCurveTo(a * 0.9, b + 0.4, a * 0.52, b + 0.62);
        c.quadraticCurveTo(a * 0.86 - s * w, b + 0.3, a - s * w, b);
        c.quadraticCurveTo(a * 0.96 - s * w, -0.48, s * 0.02, -0.56);
        c.closePath();
      }, CERAMIC, { w: 0.04, ink: 0.035 });
    }
    const collar = (c) => rr(c, -0.33, -0.95, 0.66, 0.36, 0.09);
    hull(g, collar, CERAMIC, { w: 0.06 });
    chevrons(g, collar, -0.33, -0.83, 0.66, 0.13, { s: 0.09 });
    disc(g, '#10160a', 0, 0.12, 0.27, 0.8);
    biohazard(g, 0, 0.14, 0.2, '#ffc233');
    breach(g, [0.5, 0.34, 0.72, 0.24, 0.66, 0.42, 0.84, 0.5, 0.6, 0.62, 0.54, 0.5], '#26360a', LIME);
  },

  t_canister(g) {
    haze(g, '#cfe87a', 0.36);
    g.rotate(0.35);
    tube(g);
    g.fillStyle = '#0d150f';
    g.fill();
    clipTo(g, tube, () => {
      g.fillStyle = radial(g, 0, 0, 0.6, [[0, '#6f8a4a'], [1, '#18230f']]);
      g.fillRect(-0.6, -0.4, 1.2, 0.8);
    });
    // culatas de cerámica con hombros en ángulo
    const L = P([-0.98, -0.22, -0.84, -0.44, -0.44, -0.44, -0.36, -0.3, -0.36, 0.3, -0.44, 0.44, -0.84, 0.44, -0.98, 0.22]);
    const R = P([0.3, -0.3, 0.38, -0.44, 0.66, -0.44, 0.8, -0.2, 0.8, 0.2, 0.66, 0.44, 0.38, 0.44, 0.3, 0.3]);
    hull(g, L);
    hull(g, R);
    chevrons(g, L, -0.74, -0.5, 0.17, 1, { s: 0.12, dir: 0.4 });
    // varillas de sujeción por fuera del cristal
    for (const y of [-0.38, 0.38]) {
      hull(g, (c) => rr(c, -0.5, y - 0.055, 0.94, 0.11, 0.05), GRAPHITE, { w: 0.03, ink: 0.03 });
    }
    bolt(g, 0.52, -0.24, 0.055);
    bolt(g, 0.52, 0.24, 0.055);
    // válvula arrancada
    hull(g, P([0.78, -0.14, 0.94, -0.2, 0.9, -0.05, 1.02, 0.02, 0.9, 0.1, 0.94, 0.2, 0.78, 0.14]), GRAPHITE, { w: 0.03, ink: 0.03 });
    disc(g, '#ff5a3c', -0.88, 0, 0.055);
  },

  t_drum(g, rnd) {
    haze(g, '#a9e01e');
    g.rotate(-0.3);
    const body = P([-0.44, -0.94, 0.44, -0.94, 0.64, -0.7, 0.64, 0.44, 0.44, 0.6, 0.5, 0.78, 0.3, 0.94, -0.44, 0.94, -0.64, 0.7, -0.64, -0.7]);
    hull(g, body);
    chevrons(g, body, -0.7, -0.76, 1.4, 0.16);
    chevrons(g, body, -0.7, 0.62, 1.4, 0.14, { dir: -1 });
    // ventana del tanque, con su marco
    hull(g, (c) => rr(c, -0.45, -0.58, 0.9, 1.1, 0.18), GRAPHITE, { w: 0.05, ink: 0.035 });
    tank(g);
    g.fillStyle = '#0c1407';
    g.fill();
    for (const [x, y] of [[-0.54, -0.5], [0.54, -0.5], [-0.54, 0.42]]) bolt(g, x, y, 0.05);
    // esquina corroída
    breach(g, [0.42, 0.34, 0.68, 0.26, 0.66, 0.5, 0.46, 0.62, 0.36, 0.5], '#1c2a07', LIME);
    cracks(g, rnd, 0.42, 0.4, 0.5, 3, 'rgba(184,241,46,.8)', 0.022, body);
  },

  t_nano(g, rnd) {
    haze(g, '#9ed32a', 0.36, 1.5);
    const box = P(HEX);
    hull(g, box, ['#c3ced3', '#55626a', '#151b1f'], { w: 0.1 });
    // placas: tres caras en relieve con costuras encendidas
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      line(g, [Math.cos(a) * 0.5, Math.sin(a) * 0.5, Math.cos(a) * 0.8, Math.sin(a) * 0.8], LIME, 0.045);
    }
    for (const i of [2, 3, 4]) {
      g.save();
      g.rotate((i / 6) * TAU);
      hull(g, P([0.56, -0.27, 0.77, -0.36, 0.77, 0.36, 0.56, 0.27]), CERAMIC, { w: 0.035, ink: 0.03 });
      g.restore();
    }
    g.save();
    g.rotate(TAU / 2);
    chevrons(g, P([0.6, -0.22, 0.72, -0.28, 0.72, 0.28, 0.6, 0.22]), 0.58, -0.3, 0.16, 0.6, { s: 0.09, dir: 0.5 });
    g.restore();
    hull(g, (c) => circle(c, 0.05, -0.03, 0.55), GRAPHITE, { w: 0.05, ink: 0.035 });
    well(g);
    g.fillStyle = radial(g, 0.05, -0.03, 0.46, [[0, '#5a7d18'], [0.6, '#1f2f0a'], [1, '#080d04']]);
    g.fill();
    // la esquina que el enjambre se comió
    breach(g, RIM, '#131d06', LIME);
    for (let i = 0; i < 14; i++) { // metal digerido en cuadritos
      const a = -0.6 + (rnd() - 0.5) * 1.5;
      const d = 0.55 + rnd() * 0.36;
      g.fillStyle = i % 3 ? '#0b1106' : '#9ccf2c';
      g.fillRect(Math.cos(a) * d, Math.sin(a) * d, 0.05, 0.05);
    }
  },

  t_coolant(g, rnd) {
    haze(g, '#8ff0e0', 0.34, 1.5);
    // cuna: dos abrazaderas de cerámica en diagonal
    const clamp = (q) => {
      g.save();
      g.rotate(q);
      const c = P([-0.5, -0.62, -0.62, -0.86, -0.4, -1, 0.4, -1, 0.62, -0.86, 0.5, -0.62, 0.3, -0.72, -0.3, -0.72]);
      hull(g, c, CERAMIC, { w: 0.05 });
      chevrons(g, c, -0.4, -0.96, 0.8, 0.13, { s: 0.09 });
      disc(g, '#ff5a3c', -0.47, -0.82, 0.045);
      disc(g, '#ff5a3c', 0.47, -0.82, 0.045);
      g.restore();
    };
    const ball = (c) => circle(c, 0, 0, 0.74);
    ball(g);
    g.fillStyle = radial(g, -0.28, -0.32, 1.1, [[0, '#f2ffe9'], [0.35, '#9fe3c0'], [0.7, '#2f8a72'], [1, '#062a22']]);
    g.fill();
    clipTo(g, ball, () => {
      for (const r of [0.3, 0.58]) { // gajos de aislante
        g.beginPath();
        g.ellipse(0, 0, r, 0.74, 0.5, 0, TAU);
        wire(g, 'rgba(6,34,32,.55)', 0.03);
      }
      for (let i = 0; i < 16; i++) { // escarcha
        const a = 0.7 + rnd() * 2.2;
        const d = 0.5 + rnd() * 0.24;
        disc(g, '#eafff9', Math.cos(a) * d, Math.sin(a) * d, 0.05 + rnd() * 0.1, 0.4);
      }
    });
    ball(g);
    wire(g, 'rgba(3,18,17,.9)', 0.05);
    breach(g, [0.06, -0.62, 0.34, -0.66, 0.4, -0.46, 0.64, -0.36, 0.56, -0.08, 0.3, -0.1, 0.24, -0.3, 0.02, -0.36], '#d9fff6', '#ffffff');
    // racimo de hielo
    for (const [x, y, a, L, w] of [[0.36, -0.3, -0.35, 0.62, 0.1], [0.3, -0.4, -1.05, 0.66, 0.11], [0.2, -0.46, -1.75, 0.48, 0.08], [0.42, -0.22, 0.25, 0.42, 0.075]]) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const tip = [x + c * L, y + s * L];
      const m = [x + c * L * 0.6, y + s * L * 0.6];
      poly(g, [x - s * w, y + c * w, m[0] - s * w, m[1] + c * w, ...tip, m[0] + s * w, m[1] - c * w, x + s * w, y - c * w]);
      g.fillStyle = '#7fe3d6';
      g.fill();
      wire(g, '#0d4a48', 0.03);
      poly(g, [x - s * w, y + c * w, m[0] - s * w, m[1] + c * w, ...tip, x, y]);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.fill();
    }
    clamp(-2.3);
    clamp(2.35);
  },

  t_sludge(g) {
    haze(g, '#a4b91e', 0.34, 1.4);
    g.scale(0.82, 0.82); // (el borde vivo va por encima)
    mass(g, 0);
  },

  t_rtg(g, rnd) {
    haze(g, '#ff9d2e', 0.36, 1.5);
    for (let i = 0; i < 6; i++) { // aletas en flecha, al rojo en la raíz
      g.save();
      g.rotate((i / 6) * TAU);
      const fin = P([0.36, -0.2, 0.78, -0.13, 1, 0, 0.78, 0.13, 0.36, 0.2]);
      hull(g, fin, GRAPHITE, { w: 0.05, ink: 0.04 });
      clipTo(g, fin, () => {
        const gr = g.createLinearGradient(0.36, 0, 0.86, 0);
        gr.addColorStop(0, '#ffd27a');
        gr.addColorStop(0.35, 'rgba(255,107,26,.85)');
        gr.addColorStop(1, 'rgba(120,20,0,0)');
        g.fillStyle = gr;
        g.fillRect(0.3, -0.06, 0.6, 0.12);
        g.fillStyle = 'rgba(0,0,0,.6)';
        for (const x of [0.5, 0.62, 0.74]) g.fillRect(x, -0.2, 0.025, 0.4);
      });
      g.restore();
    }
    const hub = P(regular(6, 0.5, TAU / 12));
    hull(g, hub);
    clipTo(g, hub, () => cracks(g, rnd, 0.2, 0.3, 0.6, 3, 'rgba(255,140,40,.9)', 0.025));
    hull(g, (c) => circle(c, 0, 0, 0.35), GRAPHITE, { w: 0.04, ink: 0.035 });
    disc(g, '#1a0c02', 0, 0, 0.29);
    trefoil(g, 0, 0, 0.25, '#ffb020');
    for (let i = 0; i < 6; i++) disc(g, '#12160f', Math.cos((i / 6) * TAU + TAU / 12) * 0.42, Math.sin((i / 6) * TAU + TAU / 12) * 0.42, 0.03);
  },

  t_rod(g, rnd) {
    haze(g, '#38c8ff', 0.42, 1.5);
    g.rotate(-0.55);
    [-0.33, -0.11, 0.11, 0.33].forEach((y, i) => {
      const x0 = [-0.9, -0.98, -0.94, -0.86][i];
      const x1 = [0.92, 0.7, 1, 0.84][i];
      g.save();
      g.rotate([0.02, 0, -0.03, 0.1][i]);
      hull(g, (c) => rr(c, x0, y - 0.095, x1 - x0, 0.19, 0.07), ['#dfeef5', '#5d7483', '#0b1720'], { w: 0.04, ink: 0.04 });
      // ranuras por donde se ve el combustible
      g.fillStyle = '#041824';
      rr(g, x0 + 0.14, y - 0.035, x1 - x0 - 0.28, 0.07, 0.03);
      g.fill();
      g.restore();
    });
    // jaula magnética: dos anillos, uno partido
    for (const [x, cut] of [[-0.5, 0], [0.36, 1]]) {
      const cage = cut ? P([x - 0.11, -0.6, x + 0.11, -0.6, x + 0.11, 0.1, x + 0.02, 0.24, x - 0.03, 0.12, x - 0.11, 0.22]) : P([x - 0.11, -0.6, x + 0.11, -0.6, x + 0.11, 0.6, x - 0.11, 0.6]);
      hull(g, cage, CERAMIC, { w: 0.05, ink: 0.04 });
      chevrons(g, cage, x - 0.12, -0.6, 0.24, 0.2, { s: 0.07 });
      if (!cut) chevrons(g, cage, x - 0.12, 0.4, 0.24, 0.2, { s: 0.07, dir: -1 });
      disc(g, '#38c8ff', x, -0.28, 0.04);
    }
    cracks(g, rnd, 0.4, 0.2, 0.4, 3, '#8fe6ff', 0.022);
  },
};

// ─── LO QUE SIGUE VIVO ───
export const TOX_LIFE = {
  t_biobag: { box: [-0.71, -0.55, 1.51, 0.86], T: 2.6, draw(g, u) {
    g.rotate(-0.25);
    clipTo(g, sac, () => {
      for (let i = 0; i < 7; i++) { // células que derivan y laten
        const a = i * 0.9;
        const x = -0.05 + 0.4 * cos(u, 1, i / 7) * (0.5 + hash(i) * 0.6);
        const y = 0.18 + 0.42 * sin(u, i % 2 ? 1 : -1, i / 7 + 0.1) * (0.4 + hash(i, 2) * 0.6);
        const r = 0.1 + 0.05 * hash(i, 4) + 0.02 * sin(u, 2, i / 5);
        disc(g, '#dff56a', x, y, r, 0.45);
        disc(g, '#5c7a10', x + Math.cos(a) * 0.02, y, r * 0.42, 0.9);
        circle(g, x, y, r);
        wire(g, '#f6ffc0', 0.018, 0.8);
      }
      glow(g, LIME, 0, 0.2, 0.9, 0.18 + 0.16 * (0.5 + 0.5 * sin(u, 2)));
    });
    disc(g, '#10160a', 0, 0.12, 0.27);
    biohazard(g, 0, 0.14, 0.2, '#ffc233');
    for (let i = 0; i < 5; i++) { // esporas
      const p = fr(u + i / 5);
      const q = 0.5 + (hash(i, 7) - 0.5) * 1.1;
      disc(g, '#d6ee5c', 0.7 + Math.cos(q) * 0.75 * p, 0.45 + Math.sin(q) * 0.75 * p + 0.05 * sin(p, 2), 0.055 * (1 - p * 0.5), 1 - p);
    }
    vent(g, u, 0.7, 0.45, 0.55, { c: '#a8c832', len: 0.75, r: 0.2, k: 0.4, n: 4 });
  } },

  t_canister: { box: [-1.03, -0.49, 1.72, 0.76], T: 1.6, draw(g, u) {
    g.rotate(0.35);
    clipTo(g, tube, () => {
      for (let i = 0; i < 8; i++) { // el gas gira dentro del tubo
        const p = fr(u + i / 8);
        glow(g, i % 2 ? '#f2ffb0' : '#b4e02e', -0.6 + p * 1.15, 0.2 * sin(p, 2, 0.12 * (i % 3)), 0.2, 0.75);
      }
      g.fillStyle = 'rgba(255,255,255,.32)';
      g.fillRect(-0.6, -0.24, 1.2, 0.07);
      g.beginPath();
      for (const [x, y, X, Y] of [[0.02, -0.31, 0.12, -0.02], [0.12, -0.02, -0.04, 0.14], [0.12, -0.02, 0.28, 0.1], [-0.04, 0.14, 0.02, 0.31]]) { g.moveTo(x, y); g.lineTo(X, Y); }
      wire(g, 'rgba(240,255,240,.85)', 0.022);
    });
    vent(g, u, 0.94, 0, 0, { c: '#e4f59a', n: 7, len: 0.85, r: 0.18, spread: 0.22, k: 0.95, turns: 2 });
    glow(g, '#ff5a3c', -0.88, 0, 0.2, Math.max(0, sin(u, 2)));
  } },

  t_drum: { box: [-0.43, -0.43, 1.36, 0.65], T: 2.2, draw(g, u) {
    g.rotate(-0.3);
    clipTo(g, tank, () => {
      const top = (x, k) => -0.16 + 0.07 * sin(u, 1, x * 0.55 + k) + 0.05 * x * sin(u, 1);
      for (const [k, c] of [[0.3, '#5b7d0c'], [0, '#a6e01c']]) { // dos olas
        g.beginPath();
        g.moveTo(-0.4, 0.5);
        for (let x = -0.4; x <= 0.41; x += 0.08) g.lineTo(x, top(x, k) - k * 0.2);
        g.lineTo(0.4, 0.5);
        g.fillStyle = c;
        g.fill();
      }
      g.beginPath();
      for (let x = -0.4; x <= 0.41; x += 0.08) g.lineTo(x, top(x, 0));
      wire(g, '#f3ffbf', 0.04);
      for (let i = 0; i < 6; i++) { // burbujas
        const p = fr(u * (i % 2 ? 1 : 2) + i / 6);
        const x = -0.26 + hash(i) * 0.52;
        circle(g, x + 0.03 * sin(p, 2), 0.42 - p * 0.55, 0.03 + 0.03 * p);
        wire(g, '#f3ffbf', 0.018, 1 - p);
      }
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(-0.29, -0.5, 0.08, 1);
    });
    drip(g, u, 0.56, 0.46, 0.75, { c: '#a6e01c', n: 3, len: 0.7, r: 0.1 });
    vent(g, u, 0.52, 0.42, 0.2, { c: '#8fb52a', n: 3, len: 0.6, r: 0.18, k: 0.35 });
  } },

  t_nano: { box: [-0.41, -1.18, 1.36, 0.43], T: 2.4, draw(g, u) {
    clipTo(g, well, () => {
      glow(g, LIME, 0.05, -0.03, 0.5, 0.45 + 0.2 * sin(u, 2));
      for (let i = 0; i < 26; i++) { // remolino
        const d = 0.06 + hash(i) * 0.36;
        const a = (u * (1 + (i % 2)) + hash(i, 5)) * TAU;
        g.fillStyle = i % 3 ? '#efffc2' : '#1a2806';
        g.fillRect(0.05 + Math.cos(a) * d - 0.02, -0.03 + Math.sin(a) * d - 0.02, 0.04, 0.04);
      }
    });
    for (let i = 0; i < 30; i++) { // sale por la brecha, se abre en lazo y regresa
      const p = fr(u + i / 30 + hash(i, 9) * 0.06);
      const q = -0.62 + (p - 0.5) * (1.5 + hash(i, 2)) * (i % 2 ? 1 : -1);
      const d = 0.45 + Math.sin(p * Math.PI) * (0.6 + hash(i, 6) * 0.42);
      const s = 0.028 + 0.026 * hash(i, 3);
      g.save();
      g.translate(Math.cos(q) * d, Math.sin(q) * d);
      g.rotate(p * TAU);
      g.fillStyle = i % 4 ? '#c8f54a' : '#f4ffd6';
      g.fillRect(-s, -s, s * 2, s * 2);
      g.restore();
    }
  } },

  t_coolant: { box: [-0.77, -1.24, 1.18, 0.68], T: 3, draw(g, u) {
    vent(g, u, 0.3, -0.35, -0.95, { c: '#c9fff4', n: 6, len: 1, r: 0.26, spread: 0.5, k: 0.42 });
    vent(g, u, 0.45, -0.2, 0.1, { c: '#8fe6dc', n: 4, len: 0.8, r: 0.22, spread: 0.5, k: 0.35 });
    for (const [x, y, p] of [[0.62, -0.98, 0], [0.94, -0.5, 0.33], [0.1, -0.92, 0.6], [-0.5, 0.42, 0.8]]) { // destellos del hielo
      const k = Math.max(0, sin(u, 1, p)) ** 6;
      if (k < 0.02) continue;
      glow(g, '#ffffff', x, y, 0.2 * k + 0.05, k);
      g.beginPath();
      g.moveTo(x - 0.2 * k, y); g.lineTo(x + 0.2 * k, y);
      g.moveTo(x, y - 0.2 * k); g.lineTo(x, y + 0.2 * k);
      wire(g, '#ffffff', 0.02, k);
    }
    g.beginPath(); // borde de agua helada que recorre la esfera
    g.arc(0, 0, 0.7, 2.6, 4.2);
    wire(g, '#e9fffa', 0.05, 0.3 + 0.25 * sin(u, 1));
  } },

  t_sludge: { box: [-1, -0.94, 1.03, 0.98], T: 2.8, draw(g, u) {
    mass(g, u);
    for (let i = 0; i < 5; i++) { // burbujas que crecen y revientan
      const p = fr(u + i / 5);
      const x = (hash(i, 3) - 0.5) * 0.85;
      const y = (hash(i, 8) - 0.5) * 0.8;
      if (p < 0.72) {
        const r = 0.2 * Math.sqrt(p / 0.72) * (0.6 + 0.4 * hash(i));
        disc(g, '#d4ec3c', x, y, r, 0.85);
        circle(g, x, y, r);
        wire(g, '#39430a', 0.03);
        disc(g, '#fbffd8', x - r * 0.35, y - r * 0.35, r * 0.24);
      } else {
        const k = (p - 0.72) / 0.28;
        circle(g, x, y, 0.16 + 0.16 * k);
        wire(g, '#e9ff7a', 0.05 * (1 - k), 1 - k);
      }
    }
  } },

  t_rtg: { box: [-1.64, -1.64, 1.66, 1.64], T: 1.8, draw(g, u) {
    for (let i = 0; i < 2; i++) { // anillos de radiación
      const p = fr(u + i / 2);
      circle(g, 0, 0, 0.6 + p * 1.2);
      wire(g, '#ffb020', 0.05 * (1 - p) + 0.01, 0.7 * (1 - p) * Math.min(1, p * 5));
    }
    for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { // calor que corre por las aletas
      const p = fr(u + k / 2 + (i % 2) * 0.25);
      const d = 0.4 + p * 0.55;
      glow(g, '#ff7a1c', Math.cos((i / 6) * TAU) * d, Math.sin((i / 6) * TAU) * d, 0.2 * (1 - p * 0.5), 1 - p);
    }
    glow(g, '#ffb020', 0, 0, 0.55, 0.45 + 0.35 * sin(u, 2));
    trefoil(g, 0, 0, 0.25, '#ffd98a');
  } },

  t_rod: { box: [-0.88, -1.03, 1.18, 0.74], T: 1.5, draw(g, u) {
    g.rotate(-0.55);
    [-0.33, -0.11, 0.11, 0.33].forEach((y, i) => { // la luz recorre el combustible
      g.save();
      g.rotate([0.02, 0, -0.03, 0.1][i]);
      g.fillStyle = '#4fd0ff';
      g.globalAlpha = 0.65 + 0.3 * sin(u, 2, i / 4);
      const x0 = [-0.76, -0.84, -0.8, -0.72][i];
      const x1 = [0.78, 0.56, 0.86, 0.7][i];
      rr(g, x0, y - 0.03, x1 - x0, 0.06, 0.03);
      g.fill();
      g.globalAlpha = 1;
      const p = fr(u * (i % 2 ? 1 : 2) + i * 0.3);
      glow(g, '#e4f9ff', x0 + (x1 - x0) * p, y, 0.2, Math.sin(p * Math.PI));
      glow(g, '#38c8ff', x1 + 0.12, y, 0.3, 0.55 + 0.3 * sin(u, 3, i / 4));
      g.restore();
    });
    const f = Math.floor(u * 15); // arco que salta por el anillo partido
    g.beginPath();
    g.moveTo(0.38, 0.2);
    for (let k = 1; k < 5; k++) g.lineTo(0.38 + (hash(f, k) - 0.5) * 0.26, 0.2 + k * 0.1);
    wire(g, '#38c8ff', 0.09, 0.4);
    wire(g, '#f2fcff', 0.03);
  } },
};
