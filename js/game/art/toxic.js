// Peligro TÓXICO — residuos industriales, químicos, biológicos y radiactivos.
// Rediseño: identidad de CONTAMINACIÓN, distinta de las rocas. Objetos fabricados y
// deteriorados: pintura desconchada, óxido, abolladuras, manchas de derrame y una fuga
// visible del producto (el único color vivo, y apagado: nada de neón). Sin halos de color.
//   biobag     bolsa de residuo biológico (pequeña, plástico lechoso con contenido turbio)
//   canister   bombona presurizada verde oliva, banda de peligro gastada y válvula rota
//   drum       bidón de 200 L abollado y oxidado, goteando lodo
//   nano       módulo hexagonal de nanitos con la mirilla rota (enjambre gris escapando)
//   coolant    esfera criogénica con paneles de aislante y escarcha, venteando refrigerante
//   sludge     masa compactada de residuos (chatarra embebida en lodo) — la más irregular
//   rtg        generador de radioisótopos: aletas de disipación y núcleo al rojo apagado
//   rod        haz de barras de combustible gastado, rejillas y resplandor Cherenkov
import { TAU, poly, rr, circle, radial, metal, cyl, rivets } from './kit.js';

// ─── recursos comunes ─────────────────────────────────────────────────────────────
function trefoil(g, x, y, r, col) {
  g.fillStyle = col;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    g.beginPath();
    g.arc(x, y, r, a - 0.52, a + 0.52);
    g.arc(x, y, r * 0.3, a + 0.52, a - 0.52, true);
    g.closePath();
    g.fill();
  }
  circle(g, x, y, r * 0.18);
  g.fill();
}

function biohazard(g, x, y, r, col, bg) {
  g.fillStyle = col;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    circle(g, x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.5);
    g.fill();
  }
  g.fillStyle = bg;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 3;
    circle(g, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.33);
    g.fill();
  }
  circle(g, x, y, r * 0.16);
  g.fill();
}

// Óxido y suciedad dentro del contorno actual (recortado por el llamador)
function grime(g, rnd, n, x0, y0, w, h, cols = ['rgba(120,53,15,.35)', 'rgba(68,40,20,.3)', 'rgba(30,25,20,.25)']) {
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * w;
    const y = y0 + rnd() * h;
    const r = 0.04 + rnd() * 0.12;
    g.save();
    g.translate(x, y);
    g.scale(1, 0.6 + rnd() * 0.6);
    circle(g, 0, 0, r);
    g.fillStyle = cols[i % cols.length];
    g.fill();
    g.restore();
  }
}

// Desconchones de pintura que dejan ver el metal
function chips(g, rnd, n, x0, y0, w, h) {
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * w;
    const y = y0 + rnd() * h;
    const s = 0.03 + rnd() * 0.06;
    poly(g, [x, y, x + s, y - s * 0.4, x + s * 1.3, y + s * 0.5, x + s * 0.2, y + s * 0.8]);
    g.fillStyle = 'rgba(176,180,186,.75)';
    g.fill();
  }
}

// Reguero de producto que escapa (gotas que se alejan y se encogen)
function leak(g, rnd, x, y, ang, n, col, core) {
  for (let i = 0; i < n; i++) {
    const d = 0.08 + i * 0.12;
    const a = ang + (rnd() - 0.5) * 0.4;
    const r = 0.055 * (1 - i / (n + 1));
    circle(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r);
    g.fillStyle = col;
    g.fill();
    circle(g, x + Math.cos(a) * d - r * 0.3, y + Math.sin(a) * d - r * 0.3, r * 0.35);
    g.fillStyle = core;
    g.fill();
  }
}

// Contorno oscuro fino (todas las piezas: legibles sin halos de color)
const ink = (g, w = 0.035) => {
  g.strokeStyle = 'rgba(8,10,8,.75)';
  g.lineWidth = w;
  g.stroke();
};
// Neblina tóxica tenue detrás de cada pieza (identidad de contaminación, sin neón)
function haze(g, col = '143,163,58', a = 0.3, r = 1.35) {
  g.fillStyle = radial(g, 0, 0, r, [[0, `rgba(${col},${a})`], [0.55, `rgba(${col},${a * 0.35})`], [1, `rgba(${col},0)`]]);
  g.fillRect(-r, -r, r * 2, r * 2);
}
const shadowOf = (g, draw) => {
  g.save();
  g.translate(0.04, 0.05);
  draw(g);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fill();
  g.restore();
};

export const TOXIC = {
  // Bolsa de residuo biológico: plástico lechoso, contenido turbio abajo, nudo y precinto
  t_biobag(g, rnd) {
    haze(g);
    g.rotate(-0.25);
    const bag = (c) => {
      c.beginPath();
      c.moveTo(-0.24, -0.66);
      c.bezierCurveTo(-0.92, -0.5, -0.95, 0.55, -0.35, 0.84);
      c.bezierCurveTo(0.1, 1.0, 0.82, 0.82, 0.86, 0.2);
      c.bezierCurveTo(0.9, -0.4, 0.55, -0.58, 0.24, -0.66);
      c.closePath();
    };
    shadowOf(g, bag);
    bag(g);
    g.fillStyle = radial(g, -0.25, -0.2, 1.2, [[0, '#ece6cf'], [0.55, '#c9c19e'], [1, '#6e6a4f']]);
    g.fill();
    g.save();
    bag(g);
    g.clip();
    // contenido: líquido turbio verde pardo que llena la mitad inferior
    g.beginPath();
    g.moveTo(-1, 0.18);
    g.quadraticCurveTo(0, 0.05, 1, 0.22);
    g.lineTo(1, 1);
    g.lineTo(-1, 1);
    g.closePath();
    g.fillStyle = 'rgba(92,104,38,.75)';
    g.fill();
    for (let i = 0; i < 6; i++) {
      circle(g, (rnd() - 0.5) * 1.3, 0.35 + rnd() * 0.45, 0.06 + rnd() * 0.1);
      g.fillStyle = 'rgba(52,58,20,.55)';
      g.fill();
    }
    // pliegues del plástico
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.lineWidth = 0.035;
    g.beginPath();
    g.moveTo(-0.55, -0.35);
    g.quadraticCurveTo(-0.3, 0, -0.5, 0.45);
    g.moveTo(0.3, -0.4);
    g.quadraticCurveTo(0.5, -0.05, 0.35, 0.3);
    g.stroke();
    grime(g, rnd, 5, -0.8, -0.5, 1.6, 1.3, ['rgba(80,70,40,.25)']);
    g.restore();
    bag(g);
    ink(g);
    // nudo con precinto
    poly(g, [-0.2, -0.66, 0.2, -0.66, 0.12, -0.86, -0.12, -0.86]);
    g.fillStyle = '#b5ad8a';
    g.fill();
    ink(g, 0.025);
    rr(g, -0.17, -0.78, 0.34, 0.08, 0.03);
    g.fillStyle = '#c2410c';
    g.fill();
    // etiqueta de riesgo biológico (descolorida)
    rr(g, -0.48, -0.32, 0.56, 0.5, 0.05);
    g.fillStyle = '#d6a91c';
    g.fill();
    biohazard(g, -0.2, -0.07, 0.17, '#1c1a14', '#d6a91c');
    // desgarro con lodo
    poly(g, [0.48, 0.45, 0.7, 0.38, 0.6, 0.6, 0.76, 0.66, 0.52, 0.7]);
    g.fillStyle = '#2f3410';
    g.fill();
    leak(g, rnd, 0.66, 0.6, 0.7, 3, 'rgba(132,150,52,.9)', 'rgba(220,230,160,.6)');
  },

  // Bombona presurizada: verde oliva desconchado, banda de peligro y válvula arrancada
  t_canister(g, rnd) {
    haze(g);
    g.rotate(0.35);
    const body = (c) => rr(c, -0.9, -0.4, 1.72, 0.8, 0.4);
    shadowOf(g, body);
    body(g);
    g.fillStyle = cyl(g, -0.4, 0.4, '#4d5a2e', '#9aa86b', '#151a0b') ?? '#4d5a2e';
    const gr = g.createLinearGradient(0, -0.4, 0, 0.4);
    gr.addColorStop(0, '#8d9a5f');
    gr.addColorStop(0.35, '#55622f');
    gr.addColorStop(1, '#161b0b');
    g.fillStyle = gr;
    g.fill();
    g.save();
    body(g);
    g.clip();
    // banda de peligro gastada
    g.fillStyle = '#b8901f';
    g.fillRect(-0.18, -0.5, 0.36, 1);
    g.strokeStyle = 'rgba(20,18,12,.85)';
    g.lineWidth = 0.07;
    g.beginPath();
    for (let x = -0.5; x < 0.5; x += 0.15) {
      g.moveTo(x, -0.5);
      g.lineTo(x + 0.3, 0.5);
    }
    g.stroke();
    chips(g, rnd, 9, -0.85, -0.35, 1.6, 0.7);
    grime(g, rnd, 7, -0.9, -0.4, 1.7, 0.8);
    // condensación en la parte baja
    g.fillStyle = 'rgba(220,235,240,.12)';
    g.fillRect(-0.9, 0.18, 1.8, 0.22);
    g.restore();
    body(g);
    ink(g);
    // cuello y válvula rota
    rr(g, 0.8, -0.16, 0.18, 0.32, 0.05);
    g.fillStyle = metal(g, '#6b7280', '#e5e7eb', '#1f2937', 0.8, -0.16, 0.98, 0.16);
    g.fill();
    ink(g, 0.025);
    // etiqueta de aviso roja colgando
    poly(g, [0.92, 0.14, 1.02, 0.3, 0.86, 0.4, 0.78, 0.24]);
    g.fillStyle = '#9f1d1d';
    g.fill();
    // escape de gas: chorro pálido en el cuello
    leak(g, rnd, 1.0, 0.0, 0.1, 3, 'rgba(206,214,170,.55)', 'rgba(255,255,255,.35)');
  },

  // Bidón de 200 L: amarillo descolorido, aros, abolladura, óxido y lodo goteando
  t_drum(g, rnd) {
    haze(g);
    g.rotate(-0.3);
    const body = (c) => {
      c.beginPath();
      c.moveTo(-0.5, -0.8);
      c.lineTo(0.5, -0.8);
      c.quadraticCurveTo(0.56, 0, 0.5, 0.8);
      c.lineTo(-0.5, 0.8);
      c.quadraticCurveTo(-0.4, 0.15, -0.56, 0.05); // abolladura en el costado
      c.quadraticCurveTo(-0.56, -0.4, -0.5, -0.8);
      c.closePath();
    };
    shadowOf(g, body);
    body(g);
    const gr = g.createLinearGradient(-0.56, 0, 0.56, 0);
    gr.addColorStop(0, '#5a4a16');
    gr.addColorStop(0.3, '#b59a3a');
    gr.addColorStop(0.55, '#8c7629');
    gr.addColorStop(1, '#2e260b');
    g.fillStyle = gr;
    g.fill();
    g.save();
    body(g);
    g.clip();
    // aros de refuerzo
    for (const y of [-0.38, 0.38]) {
      g.fillStyle = 'rgba(30,24,8,.55)';
      g.fillRect(-0.6, y - 0.05, 1.2, 0.1);
      g.fillStyle = 'rgba(255,240,190,.25)';
      g.fillRect(-0.6, y - 0.05, 1.2, 0.025);
    }
    // óxido que chorrea desde los aros
    for (let i = 0; i < 6; i++) {
      const x = -0.45 + rnd() * 0.9;
      const y = rnd() < 0.5 ? -0.33 : 0.43;
      const L = 0.12 + rnd() * 0.25;
      g.fillStyle = 'rgba(120,53,15,.5)';
      g.fillRect(x, y, 0.035 + rnd() * 0.03, L);
    }
    grime(g, rnd, 6, -0.55, -0.8, 1.1, 1.6);
    chips(g, rnd, 6, -0.5, -0.75, 1, 1.5);
    // trébol estarcido medio borrado
    g.globalAlpha = 0.7;
    trefoil(g, 0.05, 0, 0.18, '#1d1a0e');
    g.globalAlpha = 1;
    g.restore();
    body(g);
    ink(g);
    // tapa superior
    g.save();
    g.scale(1, 0.25);
    circle(g, 0, -3.2, 0.5);
    g.fillStyle = metal(g, '#6b5a1e', '#d6c27a', '#2a230a', -0.5, -3.6, 0.5, -2.8);
    g.fill();
    ink(g, 0.05);
    g.restore();
    // grieta con lodo que gotea
    poly(g, [0.42, 0.52, 0.52, 0.48, 0.5, 0.6]);
    g.fillStyle = '#20240b';
    g.fill();
    leak(g, rnd, 0.52, 0.58, 0.3, 4, 'rgba(110,130,40,.92)', 'rgba(200,215,130,.55)');
  },

  // Contenedor de nanoplaga: hexágono blindado de grafito con franjas de peligro, la cúpula
  // de cristal reventada y el enjambre verde ácido escapando; corrosión verde que se come el
  // metal desde la rotura y pilotos rojos de alarma
  t_nano(g, rnd) {
    haze(g, '132,170,48', 0.34, 1.45);
    const hex = [];
    for (let i = 0; i < 6; i++) hex.push(Math.cos((i / 6) * TAU + Math.PI / 6) * 0.88, Math.sin((i / 6) * TAU + Math.PI / 6) * 0.88);
    shadowOf(g, (c) => poly(c, hex));
    poly(g, hex);
    g.fillStyle = metal(g, '#3a3f44', '#8f989f', '#08090b');
    g.fill();
    g.save();
    poly(g, hex);
    g.clip();
    // franjas de peligro amarillas y negras en tres de los lados
    for (const k of [0, 2, 4]) {
      const a0 = (k / 6) * TAU + Math.PI / 6;
      const a1 = ((k + 1) / 6) * TAU + Math.PI / 6;
      const x0 = Math.cos(a0) * 0.88;
      const y0 = Math.sin(a0) * 0.88;
      const x1 = Math.cos(a1) * 0.88;
      const y1 = Math.sin(a1) * 0.88;
      const ix = (x0 + x1) / 2;
      const iy = (y0 + y1) / 2;
      const L = Math.hypot(ix, iy);
      const nx = -ix / L;
      const ny = -iy / L;
      poly(g, [x0, y0, x1, y1, x1 + nx * 0.16, y1 + ny * 0.16, x0 + nx * 0.16, y0 + ny * 0.16]);
      g.fillStyle = '#c9a227';
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = '#141210';
      g.lineWidth = 0.07;
      g.beginPath();
      for (let t = -1; t <= 1; t += 0.2) {
        g.moveTo(ix + (x1 - x0) * t * 0.5 - nx * 0.1, iy + (y1 - y0) * t * 0.5 - ny * 0.1);
        g.lineTo(ix + (x1 - x0) * (t + 0.12) * 0.5 + nx * 0.3, iy + (y1 - y0) * (t + 0.12) * 0.5 + ny * 0.3);
      }
      g.stroke();
      g.restore();
    }
    // juntas de los paneles
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = 0.022;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      g.moveTo(0, 0);
      g.lineTo(hex[i * 2], hex[i * 2 + 1]);
    }
    g.stroke();
    grime(g, rnd, 6, -0.8, -0.8, 1.6, 1.6, ['rgba(20,20,22,.3)', 'rgba(90,70,40,.22)']);
    // corrosión verde que avanza desde la rotura (arriba a la derecha)
    for (let i = 0; i < 9; i++) {
      const a = -0.7 + (rnd() - 0.5) * 1.3;
      const d = 0.35 + rnd() * 0.45;
      const r = 0.06 + rnd() * 0.1;
      circle(g, Math.cos(a) * d, Math.sin(a) * d, r);
      g.fillStyle = radial(g, Math.cos(a) * d, Math.sin(a) * d, r, [[0, 'rgba(120,150,40,.75)'], [0.7, 'rgba(70,90,25,.55)'], [1, 'rgba(40,50,15,0)']]);
      g.fill();
    }
    g.restore();
    poly(g, hex);
    ink(g);
    // cúpula: aro metálico, interior con el enjambre verde
    circle(g, 0, 0, 0.47);
    g.fillStyle = metal(g, '#5b6168', '#cbd2d9', '#15181b');
    g.fill();
    ink(g, 0.025);
    circle(g, 0, 0, 0.37);
    g.fillStyle = radial(g, 0.05, 0.05, 0.42, [[0, '#d4ec7a'], [0.35, '#8fb93a'], [0.75, '#3f5a17'], [1, '#141c08']]);
    g.fill();
    // nanitos dentro (motas claras y oscuras que se arremolinan)
    for (let i = 0; i < 34; i++) {
      const a = rnd() * TAU + i * 0.3;
      const d = Math.sqrt(rnd()) * 0.33;
      circle(g, Math.cos(a) * d, Math.sin(a) * d, 0.01 + rnd() * 0.014);
      g.fillStyle = rnd() < 0.5 ? 'rgba(236,252,203,.85)' : 'rgba(30,40,12,.7)';
      g.fill();
    }
    // cristal reventado: hueco con bordes afilados y grietas radiales
    poly(g, [0.08, -0.12, 0.3, -0.3, 0.2, -0.06, 0.36, -0.02, 0.14, 0.04]);
    g.fillStyle = 'rgba(10,14,6,.85)';
    g.fill();
    g.strokeStyle = 'rgba(235,245,240,.7)';
    g.lineWidth = 0.018;
    g.beginPath();
    for (const [x, y] of [[0.32, -0.26], [0.02, -0.35], [0.35, 0.12], [-0.22, -0.2], [-0.1, 0.3]]) {
      g.moveTo(0.16, -0.08);
      g.lineTo(x, y);
    }
    g.stroke();
    // reflejo del cristal
    g.beginPath();
    g.arc(0, 0, 0.3, Math.PI * 1.05, Math.PI * 1.45);
    g.strokeStyle = 'rgba(255,255,255,.45)';
    g.lineWidth = 0.035;
    g.stroke();
    // enjambre que escapa por la rotura
    for (let i = 0; i < 16; i++) {
      const d = 0.42 + rnd() * 0.55;
      const a = -0.65 + (rnd() - 0.5) * 0.8 * (d / 0.7);
      circle(g, Math.cos(a) * d, Math.sin(a) * d, 0.012 + rnd() * 0.014);
      g.fillStyle = i % 3 ? 'rgba(190,230,110,.85)' : 'rgba(236,252,203,.9)';
      g.fill();
    }
    // reguero de corrosión que gotea por el costado
    leak(g, rnd, 0.62, 0.42, 0.9, 3, 'rgba(120,160,40,.9)', 'rgba(220,240,160,.6)');
    // pilotos de alarma
    for (const [x, y] of [[-0.58, -0.2], [-0.58, 0.2]]) {
      circle(g, x, y, 0.05);
      g.fillStyle = '#7f1d1d';
      g.fill();
      circle(g, x - 0.012, y - 0.012, 0.025);
      g.fillStyle = '#f87171';
      g.fill();
    }
    rivets(g, [0.62, 0.36, -0.62, 0.36, 0, -0.72, 0, 0.72], 0.035, 'rgba(200,205,210,.6)');
  },

  // Tanque de refrigerante tóxico (amoníaco): esfera de pintura verde azulada con banda
  // naranja de peligro y rombo de aviso; un panel reventado deja ver el refrigerante que se
  // congela en cristales verdosos, costra de escarcha sucia y regueros de corrosión
  t_coolant(g, rnd) {
    haze(g, '96,190,170', 0.32, 1.45);
    shadowOf(g, (c) => circle(c, 0, 0, 0.82));
    circle(g, 0, 0, 0.82);
    g.fillStyle = radial(g, -0.3, -0.35, 1.15, [[0, '#9cc7bd'], [0.45, '#4f7f76'], [1, '#0f211e']]);
    g.fill();
    g.save();
    circle(g, 0, 0, 0.82);
    g.clip();
    // banda ecuatorial de peligro (naranja gastada)
    g.save();
    g.rotate(-0.35);
    g.fillStyle = '#b4531a';
    g.fillRect(-1, -0.13, 2, 0.26);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(-1, 0.09, 2, 0.04);
    g.fillStyle = 'rgba(255,220,180,.25)';
    g.fillRect(-1, -0.13, 2, 0.03);
    g.restore();
    // costuras de soldadura
    g.strokeStyle = 'rgba(10,25,22,.5)';
    g.lineWidth = 0.028;
    g.beginPath();
    g.ellipse(0, 0, 0.3, 0.82, -0.35, 0, TAU);
    g.stroke();
    chips(g, rnd, 8, -0.75, -0.75, 1.5, 1.5);
    grime(g, rnd, 6, -0.8, -0.8, 1.6, 1.6, ['rgba(40,60,50,.3)', 'rgba(120,60,20,.25)']);
    // regueros de corrosión que chorrean desde la rotura
    for (let i = 0; i < 4; i++) {
      const x = 0.15 + rnd() * 0.35;
      g.fillStyle = 'rgba(90,130,40,.45)';
      g.fillRect(x, -0.2, 0.03 + rnd() * 0.03, 0.3 + rnd() * 0.4);
    }
    // costra de escarcha sucia en la parte baja (sombra)
    for (let i = 0; i < 10; i++) {
      const a = 0.6 + rnd() * 2;
      const d = 0.55 + rnd() * 0.3;
      circle(g, Math.cos(a) * d, Math.sin(a) * d, 0.07 + rnd() * 0.1);
      g.fillStyle = 'rgba(215,240,225,.32)';
      g.fill();
    }
    // panel reventado: el refrigerante tóxico rebosa congelado (masa verde pálida que brilla)
    const hole = [0.08, -0.68, 0.36, -0.74, 0.62, -0.52, 0.58, -0.12, 0.3, -0.08, 0.04, -0.3];
    poly(g, hole);
    g.fillStyle = '#18240d';
    g.fill();
    g.save();
    poly(g, hole);
    g.clip();
    g.fillStyle = radial(g, 0.34, -0.4, 0.42, [[0, '#f2fccf'], [0.35, '#bfe27a'], [0.75, '#5f8a26'], [1, '#22330c']]);
    g.fillRect(0, -0.8, 0.7, 0.8);
    for (let i = 0; i < 14; i++) {
      const x = 0.12 + rnd() * 0.44;
      const y = -0.66 + rnd() * 0.52;
      circle(g, x, y, 0.02 + rnd() * 0.035);
      g.fillStyle = i % 2 ? 'rgba(250,255,235,.7)' : 'rgba(60,90,20,.45)';
      g.fill();
    }
    g.restore();
    // chapa desgarrada doblada hacia fuera alrededor de la rotura
    g.fillStyle = '#7fa79d';
    for (const [x0, y0, x1, y1, x2, y2] of [[0.08, -0.68, 0.36, -0.74, 0.16, -0.86], [0.62, -0.52, 0.58, -0.12, 0.76, -0.3], [0.3, -0.08, 0.04, -0.3, 0.1, -0.02]]) {
      poly(g, [x0, y0, x1, y1, x2, y2]);
      g.fill();
      ink(g, 0.018);
    }
    // cristales de hielo tóxico que asoman por la rotura
    for (const [x, y, a, L] of [[0.4, -0.5, -0.9, 0.3], [0.5, -0.32, -0.2, 0.26], [0.24, -0.5, -1.6, 0.22], [0.33, -0.25, 0.6, 0.18]]) {
      poly(g, [x + Math.cos(a + 1.57) * 0.04, y + Math.sin(a + 1.57) * 0.04, x + Math.cos(a) * L, y + Math.sin(a) * L, x - Math.cos(a + 1.57) * 0.04, y - Math.sin(a + 1.57) * 0.04]);
      g.fillStyle = 'rgba(225,250,200,.92)';
      g.fill();
      g.strokeStyle = 'rgba(80,130,60,.6)';
      g.lineWidth = 0.012;
      g.stroke();
    }
    // sombra propia
    g.fillStyle = radial(g, -0.45, -0.5, 1.9, [[0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]);
    g.fillRect(-1, -1, 2, 2);
    g.restore();
    circle(g, 0, 0, 0.82);
    ink(g);
    // triángulo de aviso de peligro en el hemisferio iluminado
    g.save();
    g.translate(-0.34, 0.22);
    g.rotate(-0.35);
    poly(g, [0, -0.22, 0.22, 0.17, -0.22, 0.17]);
    g.fillStyle = '#d9a52a';
    g.fill();
    g.lineJoin = 'round';
    ink(g, 0.025);
    g.fillStyle = '#16140f';
    rr(g, -0.022, -0.1, 0.044, 0.17, 0.02);
    g.fill();
    circle(g, 0, 0.12, 0.026);
    g.fill();
    g.restore();
    // válvula de venteo congelada
    rr(g, 0.34, -0.9, 0.22, 0.17, 0.04);
    g.fillStyle = metal(g, '#6b7680', '#e2e8f0', '#1e293b', 0.34, -0.9, 0.56, -0.73);
    g.fill();
    ink(g, 0.025);
    // carámbanos verdosos colgando de la rotura
    for (let i = 0; i < 3; i++) {
      const x = 0.36 + i * 0.09;
      poly(g, [x - 0.03, -0.12, x + 0.03, -0.12, x, 0.0 + rnd() * 0.1]);
      g.fillStyle = 'rgba(200,240,210,.75)';
      g.fill();
    }
    leak(g, rnd, 0.62, -0.5, -0.5, 3, 'rgba(150,215,190,.7)', 'rgba(240,255,245,.7)');
  },

  // Residuos compactados: masa irregular de lodo con chatarra incrustada y charcos de producto
  t_sludge(g, rnd) {
    haze(g, '130,150,40', 0.34, 1.4);
    const pts = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const r = 0.82 + Math.sin(a * 3 + 1) * 0.08 + (rnd() - 0.5) * 0.14;
      pts.push(Math.cos(a) * r, Math.sin(a) * r * 0.9);
    }
    shadowOf(g, (c) => poly(c, pts));
    poly(g, pts);
    g.fillStyle = radial(g, -0.3, -0.35, 1.2, [[0, '#6f6a47'], [0.55, '#3c3a24'], [1, '#12120a']]);
    g.fill();
    g.save();
    poly(g, pts);
    g.clip();
    // chatarra incrustada: chapas, una lata, un tubo
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - 0.5) * 1.2;
      const y = (rnd() - 0.5) * 1.1;
      g.save();
      g.translate(x, y);
      g.rotate(rnd() * TAU);
      poly(g, [-0.12, -0.06, 0.14, -0.08, 0.12, 0.07, -0.1, 0.08]);
      g.fillStyle = ['#7b7f84', '#8a5a2b', '#5c6b73'][i % 3];
      g.fill();
      g.restore();
    }
    rr(g, -0.5, 0.2, 0.42, 0.08, 0.03);
    g.fillStyle = '#9ca3af';
    g.fill();
    // charcos de producto tóxico (brillo apagado)
    for (let i = 0; i < 3; i++) {
      const x = (rnd() - 0.5) * 0.9;
      const y = (rnd() - 0.5) * 0.8;
      g.save();
      g.translate(x, y);
      g.scale(1, 0.65);
      circle(g, 0, 0, 0.12 + rnd() * 0.08);
      g.fillStyle = radial(g, -0.04, -0.04, 0.2, [[0, 'rgba(196,214,110,.9)'], [0.6, 'rgba(110,130,40,.85)'], [1, 'rgba(50,60,20,.8)']]);
      g.fill();
      g.restore();
    }
    // sombra propia
    g.fillStyle = radial(g, -0.5, -0.55, 2, [[0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.5)']]);
    g.fillRect(-1, -1, 2, 2);
    g.restore();
    poly(g, pts);
    ink(g);
  },

  // Generador de radioisótopos: cuerpo cilíndrico con aletas, placa de radiación y núcleo
  t_rtg(g, rnd) {
    haze(g, '214,170,40', 0.3);
    // aletas de disipación (8)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.save();
      g.rotate(a);
      poly(g, [0.42, -0.07, 0.95, -0.04, 0.95, 0.04, 0.42, 0.07]);
      g.fillStyle = metal(g, '#4b4f54', '#b6bcc2', '#121417', 0.42, -0.07, 0.95, 0.07);
      g.fill();
      ink(g, 0.02);
      g.restore();
    }
    shadowOf(g, (c) => circle(c, 0, 0, 0.5));
    circle(g, 0, 0, 0.5);
    g.fillStyle = radial(g, -0.15, -0.18, 0.7, [[0, '#7a7f84'], [0.6, '#3f4347'], [1, '#141618']]);
    g.fill();
    g.save();
    circle(g, 0, 0, 0.5);
    g.clip();
    grime(g, rnd, 5, -0.5, -0.5, 1, 1);
    g.restore();
    circle(g, 0, 0, 0.5);
    ink(g);
    // placa con trébol
    circle(g, 0, 0, 0.3);
    g.fillStyle = '#b8901f';
    g.fill();
    ink(g, 0.02);
    trefoil(g, 0, 0, 0.22, '#1c1a12');
    // ranura del núcleo: calor rojizo apagado
    rr(g, -0.08, 0.34, 0.16, 0.08, 0.03);
    g.fillStyle = '#c2410c';
    g.fill();
  },

  // Combustible nuclear gastado: haz de barras en un armazón de transporte roto. El
  // revestimiento está reventado y deja ver las pastillas aún calientes; el agua de
  // contaminación se ha secado en costra verdosa y todo el haz brilla en azul Cherenkov
  t_rod(g, rnd) {
    haze(g, '56,170,200', 0.4, 1.5);
    g.rotate(-0.55);
    const rods = [-0.36, -0.18, 0, 0.18, 0.36];
    shadowOf(g, (c) => rr(c, -0.95, -0.48, 1.9, 0.96, 0.12));
    // resplandor Cherenkov entre las barras (luz azul que sale del haz)
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = radial(g, 0.1, 0, 1, [[0, 'rgba(120,220,255,.55)'], [0.5, 'rgba(40,140,220,.25)'], [1, 'rgba(40,140,220,0)']]);
    g.fillRect(-1.2, -0.8, 2.4, 1.6);
    g.restore();
    rods.forEach((y, i) => {
      const bend = i === 4 ? 0.14 : i === 0 ? -0.05 : 0;
      const len = i === 2 ? 1.6 : 1.84; // la central está partida
      g.save();
      g.translate(0, y);
      g.rotate(bend);
      rr(g, -0.92, -0.075, len, 0.15, 0.07);
      const gr = g.createLinearGradient(0, -0.075, 0, 0.075);
      gr.addColorStop(0, '#aeb7bf');
      gr.addColorStop(0.45, '#5f6870');
      gr.addColorStop(1, '#161b1f');
      g.fillStyle = gr;
      g.fill();
      ink(g, 0.02);
      // revestimiento reventado: pastillas incandescentes a la vista
      if (i % 2 === 1 || i === 2) {
        const x0 = -0.5 + rnd() * 0.7;
        rr(g, x0, -0.06, 0.34, 0.12, 0.04);
        g.fillStyle = '#120806';
        g.fill();
        for (let k = 0; k < 4; k++) {
          rr(g, x0 + 0.02 + k * 0.08, -0.05, 0.065, 0.1, 0.02);
          g.fillStyle = radial(g, x0 + 0.05 + k * 0.08, 0, 0.08, [[0, '#fff3c4'], [0.5, '#f59e0b'], [1, '#9a3412']]);
          g.fill();
        }
      }
      // extremo: brillo azul intenso
      const ex = -0.92 + len - 0.02;
      circle(g, ex, 0, 0.075);
      g.fillStyle = radial(g, ex, 0, 0.12, [[0, '#f0fbff'], [0.45, '#5cc8f0'], [1, 'rgba(20,90,140,.6)']]);
      g.fill();
      g.restore();
    });
    // la barra partida: muñón dentado y astillas
    poly(g, [0.68, -0.08, 0.76, -0.03, 0.7, 0.01, 0.77, 0.06, 0.68, 0.08]);
    g.fillStyle = '#7b848c';
    g.fill();
    // armazón de transporte: dos rejillas y un larguero doblado
    for (const x of [-0.55, 0.3]) {
      rr(g, x - 0.07, -0.5, 0.14, 1, 0.03);
      g.fillStyle = metal(g, '#4c5258', '#c3c9cf', '#121417', x - 0.07, -0.5, x + 0.07, 0.5);
      g.fill();
      ink(g, 0.02);
      // franja de peligro en la rejilla
      g.save();
      rr(g, x - 0.07, -0.5, 0.14, 0.16, 0.03);
      g.clip();
      g.fillStyle = '#c9a227';
      g.fillRect(x - 0.08, -0.5, 0.16, 0.16);
      g.strokeStyle = '#141210';
      g.lineWidth = 0.035;
      g.beginPath();
      for (let t = -0.2; t < 0.2; t += 0.07) {
        g.moveTo(x + t, -0.52);
        g.lineTo(x + t + 0.1, -0.32);
      }
      g.stroke();
      g.restore();
    }
    g.save();
    g.beginPath();
    g.moveTo(-0.9, 0.52);
    g.quadraticCurveTo(0.1, 0.58, 0.9, 0.42);
    g.strokeStyle = '#3f464c';
    g.lineWidth = 0.06;
    g.stroke();
    g.restore();
    // costra de contaminación seca (verde negruzco) y quemaduras
    g.save();
    rr(g, -0.95, -0.48, 1.9, 0.96, 0.12);
    g.clip();
    grime(g, rnd, 7, -0.9, -0.45, 1.8, 0.9, ['rgba(40,30,20,.32)', 'rgba(60,90,40,.35)', 'rgba(120,53,15,.25)']);
    g.restore();
    // placa de radiación colgando del armazón
    g.save();
    g.translate(-0.55, 0.6);
    g.rotate(0.55);
    poly(g, [0, -0.2, 0.19, 0.13, -0.19, 0.13]);
    g.fillStyle = '#d4a82a';
    g.fill();
    ink(g, 0.02);
    trefoil(g, 0, 0.02, 0.09, '#141210');
    g.restore();
  },
};
