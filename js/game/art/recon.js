// ORBITAL RECON · explorador orbital de 2189.
//
// Lenguaje de la época: casco cerámico de una sola pieza sobre vidrio negro, energía que corre
// por líneas de luz y módulos que FLOTAN sujetos por campos (nada de remaches, bisagras, cables,
// antenas ni toberas). Regla de detalle: superficies limpias y el detalle junto en tres sitios
// (núcleo, garganta y velas).
//
//   velas      dos alas de luz de tres hojas; se mueven solas (ship.js · M.split): respiran, se
//              pliegan con la velocidad y se abren con el pulso
//   casco      un DIAPASÓN: dos hojas que resuenan; entre ellas nace el campo que recoge la
//              chatarra y, al vibrar juntas, lanzan la onda de choque
//   cabina     cristal opaco tallado, a ras del casco, entre las dos hojas
//   núcleo     el resonador de la onda de choque, con su corona de 12 celdas (la red de arrastre)
//   sensor     arco holográfico delante de la proa (sustituye a las antenas)
//   motor      emisor de campo: ondas de luz en vez de fuego
//
// Coste: el cuerpo es UNA imagen (pegada en tres partes para que las velas floten); lo vivo son
// imágenes pequeñas ya horneadas y dos trazos. Igual en PC y en celular.
import { baked } from '../../core/baked.js';
import { rgba, mix } from '../color.js';
import { TAU } from '../physics.js';
import { glowDot } from '../sprites.js';

const lin = (g, x0, y0, x1, y1, stops) => {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  for (const [k, c] of stops) q.addColorStop(k, c);
  return q;
};
const rad = (g, x, y, r, stops) => {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [k, c] of stops) q.addColorStop(k, c);
  return q;
};
const GLASS = [[0, '#1b2a4d'], [0.45, '#0a1226'], [1, '#04070f']];
const both = (g, f) => {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    f(s);
    g.restore();
  }
};
// filo de luz: halo ancho y suave + hilo claro
function light(g, col, w, draw) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [k, a, c] of [[4.2, 0.16, col], [2, 0.4, col], [0.8, 1, mix(col, '#ffffff', 0.55)]]) {
    g.strokeStyle = rgba(c, a);
    g.lineWidth = w * k;
    g.beginPath();
    draw(g);
    g.stroke();
  }
  g.restore();
}

// ─── Velas de luz: tres hojas por lado, cada vez más finas. La raíz copia el costado del casco:
// la separación es la misma de arriba abajo ───
// contorno de cada hoja (lado derecho): ataque → punta → salida → raíz
const BLADES = [
  [1.07, -0.44, 1.83, -0.25, 1.75, 0.4, 1.1, 0.35, 1.145, 0.03],
  [1.94, -0.22, 2.44, -0.06, 2.35, 0.43, 1.86, 0.41],
  [2.55, -0.02, 3.04, 0.18, 2.95, 0.41, 2.46, 0.435],
];
function sail(g, c) {
  for (const B of BLADES) {
    const [x0, y0, x1, y1, x2, y2, x3, y3] = B;
    const n = Math.hypot(x1 - x0, y1 - y0);
    const nx = -(y1 - y0) / n; // hacia dentro de la hoja
    const ny = (x1 - x0) / n;
    // película de luz: lisa, del celeste del filo al violeta de la unidad
    poly(g, B);
    g.fillStyle = lin(g, x0, y0, x0 + nx * 0.8, y0 + ny * 0.8, [[0, mix(c.a, '#0b2a5c', 0.55)], [0.45, '#123a80'], [1, mix(c.b, '#0b1840', 0.68)]]);
    g.fill();
    g.save();
    poly(g, B);
    g.clip();
    // dos corrientes de luz paralelas al ataque: el único dibujo de la vela
    g.strokeStyle = rgba(c.a, 0.34);
    g.lineWidth = 0.012;
    g.beginPath();
    for (const d of [0.2, 0.5]) {
      g.moveTo(x0 + nx * d - 0.2, y0 + ny * d - 0.2 * ((y1 - y0) / (x1 - x0)));
      g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + d + 0.05, x1 + 0.1, (y1 + y2) / 2 + (d - 0.35) * 0.5);
    }
    g.stroke();
    // reflejo único en diagonal
    g.fillStyle = lin(g, x0, y3, x1, y1, [[0.3, 'rgba(224,242,254,0)'], [0.55, 'rgba(224,242,254,.2)'], [0.57, 'rgba(224,242,254,.04)'], [1, 'rgba(224,242,254,0)']]);
    g.fillRect(x0 - 0.1, y0 - 0.1, x1 - x0 + 0.2, 1);
    // borde de ataque cerámico, del mismo grueso en toda la hoja
    const e = 0.085;
    poly(g, [x0 - 0.1, y0 - 0.05, x1 + 0.1, y1 - 0.02, x1 + 0.1 + nx * e, y1 + 0.03 + ny * e, x0 - 0.1 + nx * e, y0 - 0.025 + ny * e]);
    g.fillStyle = lin(g, x0, y0, x0 + nx * e, y0 + ny * e, [[0, '#ffffff'], [0.5, '#dbe4ef'], [1, '#8d9db4']]);
    g.fill();
    g.restore();
    poly(g, B);
    g.strokeStyle = 'rgba(2,6,23,.7)';
    g.lineWidth = 0.012;
    g.stroke();
    light(g, c.a, 0.02, (q) => {
      q.moveTo(x3 + 0.03, y3 - 0.012);
      q.lineTo(x2 - 0.03, y2 - 0.012);
    });
  }
  // raíz encendida: la pareja del anclaje del casco (se atraen sin tocarse)
  light(g, c.a, 0.016, (q) => {
    q.moveTo(1.1, -0.17);
    q.lineTo(1.15, 0.03);
    q.lineTo(1.12, 0.2);
  });
}

// ─── Cuerpo: un diapasón. Dos medias conchas cerámicas que salen hacia proa como las hojas de
// un resonador, abrazan el núcleo y se juntan en popa; entre ellas, un alma de vidrio negro ───
const poly = (g, p) => {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
};
const CR = 0.45; // hueco del núcleo
// contorno exterior de la media concha, de la punta a popa, y su arista (donde cambia el plano)
const EDGE = [0.29, -1.02, 0.55, -1.02, 0.58, -0.72, 0.82, -0.36, 0.89, 0.03, 0.85, 0.32, 0.64, 0.68, 0.4, 1.03, 0.22, 1.1];
const RIDGE = [0.42, -1.02, 0.42, -0.7, 0.63, -0.3, 0.66, 0.05, 0.63, 0.3, 0.46, 0.64, 0.3, 1.0, 0.22, 1.1];
const shellPath = (g) => {
  g.beginPath();
  for (let i = 0; i < EDGE.length; i += 2) g.lineTo(EDGE[i], EDGE[i + 1]);
  g.lineTo(0.17, 0.92);
  g.lineTo(0.2, 0.44);
  g.arc(0, 0, CR + 0.03, 1.14, -1.02, true);
  g.lineTo(0.25, -0.74);
  g.closePath();
};
const TINE = (g) => poly(g, [0.29, -1.1, 0.3, -1.5, 0.37, -1.6, 0.47, -1.52, 0.57, -1.3, 0.555, -1.1]);
// alma de vidrio: asoma en la horquilla (visor) y en popa (emisor)
const SOUL = [0, -0.72, 0.2, -0.8, 0.34, -0.62, 0.6, 0, 0.34, 0.6, 0.2, 0.96, 0, 0.9, -0.2, 0.96, -0.34, 0.6, -0.6, 0, -0.34, -0.62, -0.2, -0.8];

// Cabina vista desde arriba: cristal oscuro tallado en cuatro planos, a ras del casco; de dentro solo se escapa la luz del tablero, en la proa
const CAB = [0, -1.08, 0.12, -0.95, 0.2, -0.72, 0.17, -0.52, 0, -0.46, -0.17, -0.52, -0.2, -0.72, -0.12, -0.95];
const CREST = -0.76; // donde se cruzan las aristas
function cabin(g, c) {
  // asiento cerámico: un borde fino y parejo que la une al casco
  poly(g, CAB.map((v, i) => (i % 2 ? CREST + (v - CREST) * 1.13 : v * 1.2)));
  g.fillStyle = lin(g, -0.22, -1.1, 0.22, -0.45, [[0, '#f8fafc'], [0.5, '#9fb0c6'], [1, '#46566f']]);
  g.fill();
  g.strokeStyle = 'rgba(2,6,23,.75)';
  g.lineWidth = 0.014;
  g.stroke();
  poly(g, CAB);
  // un solo cristal: el mismo tinte de proa a popa; los planos solo cambian de luz
  g.fillStyle = lin(g, 0, -1.08, 0, -0.46, [[0, mix(c.a, '#081226', 0.4)], [0.5, mix(c.a, '#081226', 0.72)], [1, '#071020']]);
  g.fill();
  poly(g, [0, -1.08, 0, -0.46, 0.17, -0.52, 0.2, -0.72, 0.12, -0.95]); // costado en sombra
  g.fillStyle = 'rgba(2,6,23,.42)';
  g.fill();
  poly(g, [0, CREST, -0.2, -0.72, -0.17, -0.52, 0, -0.46, 0.17, -0.52, 0.2, -0.72]); // luneta
  g.fillStyle = 'rgba(2,6,23,.24)';
  g.fill();
  poly(g, [-0.03, -1.0, -0.105, -0.93, -0.165, -0.75, -0.115, -0.765]); // reflejo
  g.fillStyle = 'rgba(224,250,255,.42)';
  g.fill();
  // aristas del tallado
  g.strokeStyle = 'rgba(207,250,254,.38)';
  g.lineWidth = 0.008;
  g.beginPath();
  g.moveTo(0, -1.07);
  g.lineTo(0, -0.47);
  g.moveTo(-0.195, -0.72);
  g.lineTo(0, CREST);
  g.lineTo(0.195, -0.72);
  g.stroke();
  // luz del tablero, que asoma bajo el cristal de proa
  light(g, c.a, 0.011, (q) => {
    q.moveTo(-0.075, -0.93);
    q.lineTo(0, -0.965);
    q.lineTo(0.075, -0.93);
  });
}

export function reconDraw(g, c) {
  // velas (cada mitad se pega por separado: nada debe cruzar |x| = SPLIT)
  both(g, () => sail(g, c));

  poly(g, SOUL);
  g.fillStyle = lin(g, 0, -0.8, 0, 0.96, GLASS);
  g.fill();
  both(g, (s) => {
    // plano exterior (en sombra), plano interior (claro): el volumen sale de una sola arista
    shellPath(g);
    g.fillStyle = lin(g, 0.4, -1.4, 0.8, 0.9, s < 0 ? [[0, '#b9c6d8'], [0.55, '#7587a1'], [1, '#33425c']] : [[0, '#8fa0b8'], [0.55, '#53647f'], [1, '#26334a']]);
    g.fill();
    g.save();
    shellPath(g);
    g.clip();
    g.beginPath();
    for (let i = 0; i < RIDGE.length; i += 2) g.lineTo(RIDGE[i], RIDGE[i + 1]);
    g.lineTo(-0.2, 1.1);
    g.lineTo(-0.2, -1.1);
    g.closePath();
    g.fillStyle = lin(g, 0.2, -1.5, 0.5, 1, s < 0 ? [[0, '#f8fafc'], [0.5, '#d5deea'], [1, '#8798b0']] : [[0, '#eef2f7'], [0.5, '#b9c6d6'], [1, '#667893']]);
    g.fill();
    // marca de unidad: un solo corte de color en el hombro
    g.fillStyle = c.flame;
    poly(g, [0.69, -0.53, 0.77, -0.42, 0.655, -0.29, 0.59, -0.39]);
    g.fill();
    // panel hundido de vidrio con tres rendijas de luz: el único detalle fino del casco
    poly(g, [0.6, 0.36, 0.76, 0.3, 0.63, 0.58, 0.51, 0.6]);
    g.fillStyle = '#0a1226';
    g.fill();
    g.strokeStyle = rgba(c.a, 0.85);
    g.lineWidth = 0.013;
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      g.moveTo(0.592 - k * 0.022, 0.42 + k * 0.06);
      g.lineTo(0.685 - k * 0.032, 0.39 + k * 0.06);
    }
    g.stroke();
    g.restore();
    // canto claro de la arista
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 0.01;
    g.beginPath();
    for (let i = 0; i < RIDGE.length; i += 2) g.lineTo(RIDGE[i], RIDGE[i + 1]);
    g.stroke();
    shellPath(g);
    g.strokeStyle = 'rgba(2,6,23,.7)';
    g.lineWidth = 0.014;
    g.stroke();
    // filo interior de la hoja: por aquí corre el campo de recogida
    light(g, c.a, 0.018, (q) => {
      q.moveTo(0.278, -0.98);
      q.lineTo(0.258, -0.8);
    });
    // punta suelta: flota delante de la hoja, con el corte hacia dentro
    TINE(g);
    g.fillStyle = lin(g, 0.28, -1.5, 0.6, -1.1, s < 0 ? [[0, '#ffffff'], [0.6, '#c3cfde'], [1, '#6b7d98']] : [[0, '#e8eef6'], [0.6, '#8fa0b8'], [1, '#3d4d68']]);
    g.fill();
    g.strokeStyle = 'rgba(2,6,23,.7)';
    g.lineWidth = 0.014;
    g.stroke();
    light(g, c.a, 0.022, (q) => {
      q.moveTo(0.315, -1.46);
      q.lineTo(0.305, -1.13);
    });
    light(g, c.a, 0.012, (q) => {
      q.moveTo(0.34, -1.06);
      q.lineTo(0.5, -1.06);
    });
    // junta de popa
    light(g, c.b, 0.014, (q) => {
      q.moveTo(0.215, 0.5);
      q.lineTo(0.19, 0.88);
    });
    // anclaje de campo de la vela
    light(g, c.a, 0.016, (q) => {
      q.moveTo(0.915, -0.17);
      q.lineTo(0.95, 0.03);
      q.lineTo(0.93, 0.2);
    });
  });
  cabin(g, c);
  // emisor de campo (popa)
  light(g, c.a, 0.028, (q) => {
    q.moveTo(-0.13, 0.93);
    q.lineTo(0, 0.87);
    q.lineTo(0.13, 0.93);
  });

  // núcleo hundido: pozo de vidrio con canto cerámico y guía de las celdas
  g.beginPath();
  g.arc(0, 0, CR, 0, TAU);
  g.fillStyle = lin(g, -0.3, -0.35, 0.3, 0.4, [[0, '#475569'], [0.5, '#aebccd'], [1, '#f8fafc']]);
  g.fill();
  g.beginPath();
  g.arc(0, 0, CR - 0.035, 0, TAU);
  g.fillStyle = rad(g, 0, 0, CR, [[0, mix(c.a, '#020617', 0.6)], [0.45, '#071022'], [1, '#02040b']]);
  g.fill();
  g.strokeStyle = rgba(c.a, 0.16);
  g.lineWidth = 0.05;
  g.beginPath();
  g.arc(0, 0, 0.25, 0, TAU);
  g.stroke();
}

// ─── Piezas vivas, horneadas ───
const PARTS = baked(new Map());
function part(name, c, ppu, box, paint) {
  const P = Math.max(24, Math.min(160, Math.ceil(ppu / 8) * 8));
  const key = `${name}${c.a}${c.b}${P}`;
  let cv = PARTS.get(key);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: Math.ceil(box[2] * P), height: Math.ceil(box[3] * P) });
  const g = cv.getContext('2d');
  g.setTransform(P, 0, 0, P, -box[0] * P, -box[1] * P);
  paint(g, c);
  if (PARTS.size > 40) PARTS.clear();
  PARTS.set(key, cv);
  return cv;
}
const put = (g, name, c, ppu, box, paint) => g.drawImage(part(name, c, ppu, box, paint), box[0], box[1], box[2], box[3]);

// Sensor: arco holográfico delante de la proa, con marcas de medida (sustituye a las antenas)
const HOLO = [-1.02, -1.86, 2.04, 0.62];
const AR = [1.42, -0.42, 0.62]; // radio, centro y, media apertura
function holo(g, c) {
  const [r, y, w] = AR;
  g.globalCompositeOperation = 'lighter';
  const arc = (R, lw, a, k = 1) => {
    g.strokeStyle = rgba(c.a, a);
    g.lineWidth = lw;
    g.beginPath();
    g.arc(0, y, R, -Math.PI / 2 - w * k, -Math.PI / 2 + w * k);
    g.stroke();
  };
  arc(r, 0.06, 0.1);
  arc(r, 0.014, 0.8);
  arc(r - 0.06, 0.01, 0.4, 0.55);
  g.strokeStyle = rgba(c.a, 0.6);
  g.lineWidth = 0.012;
  g.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 - w + (i / 24) * w * 2;
    const R = r - (i % 6 ? 0.03 : 0.075);
    g.moveTo(Math.cos(a) * r, y + Math.sin(a) * r);
    g.lineTo(Math.cos(a) * R, y + Math.sin(a) * R);
  }
  g.stroke();
}
// Motor de campo: ondas en arco que se van abriendo y apagando
const WAKE = [-0.6, -0.5, 1.2, 1.5];
function wake(g, c) {
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.5;
  g.drawImage(glowDot(c.a), -0.6, -0.5, 1.2, 1.5);
  g.globalAlpha = 1;
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const y = 0.06 + i * 0.235;
    const w = 0.17 + i * 0.05;
    for (const [lw, a, col] of [[0.11, 0.16, c.a], [0.045, 0.6, c.a], [0.016, 0.9, '#ffffff']]) {
      g.strokeStyle = rgba(col, a * (1 - i * 0.24));
      g.lineWidth = lw * (1 - i * 0.14);
      g.beginPath();
      g.moveTo(-w, y);
      g.quadraticCurveTo(0, y + 0.13, w, y);
      g.stroke();
    }
  }
}
// dos copias de las ondas que bajan una detrás de otra: la corriente no para nunca
export function reconDrive(g, c, t, thrust, sputter) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  let k = 0.62 + thrust * 0.75;
  if (sputter) {
    const n = Math.sin(t * 17) + Math.sin(t * 7.3);
    if (n < -1.1) return;
    k *= 0.55 + 0.25 * Math.sin(t * 53);
  }
  const img = part('wake', c, ppu, WAKE, wake);
  g.globalCompositeOperation = 'lighter';
  const f = (t * (1.6 + thrust * 1.6)) % 1;
  for (let i = 0; i < 2; i++) {
    const p = (f + i * 0.5) % 1;
    g.globalAlpha = Math.sin(p * Math.PI) * (0.75 + thrust * 0.25);
    const h = k * 1.05;
    g.drawImage(img, WAKE[0], 1.0 + p * 0.24 * k + WAKE[1] * h, WAKE[2], WAKE[3] * h);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// Las dos mitades de las velas: [giro, desplazamiento] de cada lado para este fotograma
export const SPLIT = 1.045;
export function reconSails(t, thrust, side, shot, boost, dmg, out) {
  const breathe = Math.sin(t * 1.5) * 0.025;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    // con velocidad se pliegan hacia popa; al girar, una se adelanta; con el pulso se abren
    let a = s * (0.05 + thrust * 0.2 - shot * 0.22 - boost * 0.18) + side * 0.09;
    let y = breathe * s + Math.sin(t * 1.9 + i * 1.7) * 0.022;
    if (dmg > (i ? 2 : 0)) { // vela herida: cuelga y tiembla
      a += s * 0.07 + Math.sin(t * 21 + i) * 0.008;
      y += 0.05;
    }
    out[i * 2] = a;
    out[i * 2 + 1] = y;
  }
  return out;
}

const cell = (g, i, cap, r0, r1) => {
  const a0 = -Math.PI / 2 + (i / cap) * TAU + 0.05;
  const a1 = -Math.PI / 2 + ((i + 1) / cap) * TAU - 0.05;
  g.moveTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
  g.arc(0, 0, r1, a0, a1);
  g.arc(0, 0, r0, a1, a0, true);
  g.closePath();
};
const LENS = [-0.2, -0.2, 0.4, 0.4];
function lens(g, c) {
  g.globalCompositeOperation = 'lighter';
  for (const [r, n, w, col] of [[0.165, 3, 0.018, c.a], [0.11, 2, 0.014, '#e0f2fe']]) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.arc(0, 0, r, a, a + (TAU / n) * 0.62);
    }
    g.stroke();
  }
}

// pk: destello del pulso · tk: pieza recién atrapada · take: s desde que se atrapó
export function reconLive(g, c, t, o, pk, tk, take, micro) {
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const cap = o.net?.cap ?? 12;
  // sin datos de partida (hangar, manual): la red se llena y se vacía en bucle
  const n = o.net ? Math.min(cap, o.net.n) : Math.floor((t * 1.6) % (cap + 4)) % (cap + 1);
  const energy = o.energy ?? 0.55 + 0.45 * Math.sin(t * 0.9);
  const boost = o.boost ?? 0;
  const full = n >= cap;
  const hurt = (o.dmg ?? 0) >= 2;
  const fail = hurt && Math.sin(t * 13) + Math.sin(t * 31) < -0.5; // con dos heridas el holograma falla
  g.globalCompositeOperation = 'lighter';

  // arco sensor y el eco que lo recorre
  if (!fail) {
    g.globalAlpha = 0.62 + 0.12 * Math.sin(t * 2.3) + tk * 0.26;
    put(g, 'holo', c, ppu, HOLO, holo);
    const a = -Math.PI / 2 + Math.sin(t * 1.15) * AR[2]; // el eco va y viene por el arco
    const h = 0.12 + tk * 0.14;
    g.globalAlpha = 1;
    g.drawImage(glowDot(tk > 0 ? '#ffffff' : c.a), Math.cos(a) * AR[0] - h, AR[1] + Math.sin(a) * AR[0] - h, h * 2, h * 2);
  }
  // campo de recogida entre las púas
  const ea = Math.min(1, 0.4 + 0.2 * Math.sin(t * 5) + tk * 0.6 + boost * 0.3);
  g.globalAlpha = ea;
  g.drawImage(glowDot(c.a), -0.36, -1.58, 0.72, 0.26);
  // la carga baja por las púas y entra en el núcleo
  const tr = (take - 0.34) / 0.5;
  if (tr >= 0 && tr < 1) {
    const x = 0.31 + (tr < 0.6 ? 0 : -0.31 * ((tr - 0.6) / 0.4));
    const y = -1.45 + 1.45 * tr;
    const s = micro ? 0.17 : 0.1;
    g.globalAlpha = 1;
    g.drawImage(glowDot('#e0f2fe'), -x - s, y - s, s * 2, s * 2);
    g.drawImage(glowDot('#e0f2fe'), x - s, y - s, s * 2, s * 2);
  }
  // luz que salta del casco a la vela y la recorre hasta la punta
  const f = (t * 0.55) % 1;
  if (!micro || f < 0.7) {
    const x = 0.98 + f * 1.92;
    g.globalAlpha = 0.85 * Math.sin(f * Math.PI);
    const y = 0.02 + (x - 1.1) * 0.15 - 0.11;
    g.drawImage(glowDot(c.a), x - 0.16, y, 0.32, 0.22);
    g.drawImage(glowDot(c.a), -x - 0.16, y, 0.32, 0.22);
  }

  // corona de celdas: la red de arrastre
  const dim = 1 - pk * 0.8;
  const on = full ? 0.7 + 0.3 * Math.sin(t * 9) : 0.9;
  if (n) {
    g.globalAlpha = Math.min(1, on + tk * 0.3) * dim;
    g.fillStyle = full ? '#ffffff' : c.a;
    g.beginPath();
    for (let i = 0; i < n; i++) cell(g, i, cap, 0.228, 0.275);
    g.fill();
  }
  // arco de energía del pulso
  const lvl = Math.max(0, energy - pk * 0.6);
  const ready = energy > 0.97;
  g.globalAlpha = ready ? 0.8 + 0.2 * Math.sin(t * 10) : 0.85;
  g.strokeStyle = ready ? '#f5f3ff' : c.b;
  g.lineWidth = 0.035;
  g.beginPath();
  g.arc(0, 0, 0.335, Math.PI / 2 - lvl * Math.PI, Math.PI / 2 + lvl * Math.PI);
  g.stroke();
  // núcleo: resplandor y lente que gira más rápido cuanta más carga lleva
  g.globalAlpha = Math.min(1, 0.45 + energy * 0.35 + pk * 0.6 + boost * 0.5);
  g.drawImage(glowDot(boost > 0.05 || pk > 0.2 ? '#ffffff' : c.a), -0.27, -0.27, 0.54, 0.54);
  const q = t * (0.8 + boost * 6) + n * 0.4;
  const co = Math.cos(q);
  const si = Math.sin(q);
  g.globalAlpha = 0.95;
  g.transform(co, si, -si, co, 0, 0);
  put(g, 'lens', c, ppu, LENS, lens);
  g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  // pulso y onda de choque: frentes que salen de la corona
  if (pk > 0) {
    g.globalAlpha = pk;
    g.strokeStyle = c.a;
    g.lineWidth = 0.06 * pk;
    g.beginPath();
    g.arc(0, 0, 0.25 + (1 - pk) * 0.75, 0, TAU);
    g.stroke();
  }
  for (let k = 0; k < 3 && boost > 0.05; k++) {
    const p = (t * 2.2 + k / 3) % 1;
    g.globalAlpha = boost * (1 - p) * 0.9;
    g.strokeStyle = k % 2 ? '#ffffff' : c.a;
    g.lineWidth = 0.05 * (1 - p) + 0.01;
    g.beginPath();
    g.arc(0, 0, 0.21 + p * 1.1, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// ─── Heridas: el casco se abre y queda a la vista la malla de energía ───
// jag: contorno irregular de la herida (ship.js) · hot: 0..1 latido del borde
const HEXES = [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87]];
const hexAt = (g, x, y, r) => {
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + Math.PI / 6;
    if (k) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
};
export function reconBreach(g, c, jag, rot) {
  // calor alrededor y dos fracturas rectas, como en la cerámica
  g.fillStyle = rad(g, 0, 0, 0.42, [[0, 'rgba(2,6,23,.92)'], [0.45, 'rgba(2,6,23,.6)'], [1, 'rgba(2,6,23,0)']]);
  g.fillRect(-0.45, -0.45, 0.9, 0.9);
  g.save();
  g.rotate(rot);
  g.strokeStyle = 'rgba(2,6,23,.9)';
  g.lineWidth = 0.02;
  g.beginPath();
  for (const [a, l] of [[0.3, 0.42], [2.2, 0.36], [3.7, 0.44], [5.2, 0.33]]) {
    g.moveTo(Math.cos(a) * 0.1, Math.sin(a) * 0.1);
    g.lineTo(Math.cos(a + 0.16) * l * 0.6, Math.sin(a + 0.16) * l * 0.6);
    g.lineTo(Math.cos(a - 0.04) * l, Math.sin(a - 0.04) * l);
  }
  g.stroke();
  g.restore();
  jag(g, 0.17);
  g.fillStyle = '#03060f';
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = rgba(c.a, 0.55);
  g.lineWidth = 0.01;
  g.beginPath();
  for (const [x, y] of HEXES) hexAt(g, x * 0.1, y * 0.1, 0.055);
  g.stroke();
  g.restore();
}
// Reparación: LUZ SÓLIDA. Un haz baja del núcleo, siete celdas se dibujan una a una sobre la
// herida, se encajan y se funden con el casco
const TILE = [-0.3, -0.3, 0.6, 0.6];
export function reconRepair(g, c, t, k, wx, wy) {
  const on = Math.min(1, k / 0.12) * (1 - Math.max(0, (k - 0.86) / 0.14));
  if (on <= 0) return;
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  g.globalCompositeOperation = 'lighter';
  // haz del núcleo a la herida
  const beam = k < 0.72 ? on : on * Math.max(0, 1 - (k - 0.72) / 0.08);
  if (beam > 0) {
    g.strokeStyle = c.a;
    for (const [w, a] of [[0.09, 0.22], [0.02, 0.9]]) {
      g.globalAlpha = beam * a * (0.8 + 0.2 * Math.sin(t * 31));
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(wx, wy);
      g.stroke();
    }
  }
  g.globalAlpha = on * 0.8;
  g.drawImage(glowDot(c.a), wx - 0.45, wy - 0.45, 0.9, 0.9);
  // celdas: colocadas (juntas) y la que llega (aparte, encogiéndose hasta su sitio)
  g.globalCompositeOperation = 'source-over';
  const f = Math.max(0, Math.min(6.999, ((k - 0.14) / 0.56) * 7));
  const n = Math.floor(f);
  const R = 0.105;
  g.fillStyle = '#e8eef6';
  g.strokeStyle = c.a;
  g.lineWidth = 0.016;
  g.globalAlpha = on;
  g.beginPath();
  for (let i = 0; i < n + (k > 0.7 ? 1 : 0); i++) hexAt(g, wx + HEXES[i][0] * 0.185, wy + HEXES[i][1] * 0.185, R);
  g.fill();
  g.stroke();
  if (k > 0.14 && k <= 0.7) {
    const p = f - n;
    g.globalAlpha = on * p;
    g.beginPath();
    hexAt(g, wx + HEXES[n][0] * 0.185, wy + HEXES[n][1] * 0.185, R * (2.4 - 1.4 * p));
    g.stroke();
  }
  // giran dos arcos de medida alrededor de la obra
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = on * 0.9;
  const a = t * 1.8;
  const co = Math.cos(a);
  const si = Math.sin(a);
  g.transform(co, si, -si, co, wx, wy);
  put(g, 'tile', c, ppu, TILE.map((v) => v * 1.5), (q) => {
    q.strokeStyle = c.a;
    q.lineWidth = 0.02;
    q.beginPath();
    for (const z of [0, Math.PI]) {
      q.moveTo(Math.cos(z) * 0.41, Math.sin(z) * 0.41);
      q.arc(0, 0, 0.41, z, z + 1.1);
    }
    q.stroke();
  });
  g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
