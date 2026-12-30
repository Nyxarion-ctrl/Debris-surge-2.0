// INDICADORES DE PELIGRO: la "visión" de la nave marcando lo que puede dañarla.
//
// Tres amenazas, tres colores que no cambian nunca (se leen al instante). Ninguna pieza los usa:
//   meteoro   naranja fuego · señal + franja de flechas hasta el punto de impacto en el planeta
//   tóxico    lima neón     · señal con el símbolo de riesgo biológico (no tocar)
//   inestable rojo          · mecha segmentada que se consume + radio de explosión (se puede
//                             empujar: su peligro es el estallido, por eso no lleva la señal)
//   casco/núcleo que cae    · espiral hasta el punto de impacto en el planeta
// La FORMA de la señal es la de la nave equipada (su sistema de visión): Recon usa escuadras,
// Titan corchetes militares, Chrono un dial… y sus detalles llevan el color de la nave (blanco
// si se parece al del peligro). Al acercarse la nave, la señal se cierra, deja de girar y
// destella: «fijado».
//
// Legible sobre cualquier fondo y con el anillo lleno: cada señal lleva debajo una corona
// oscura que aparta el fondo y las piezas vecinas, un halo leve de su color y el trazo con
// contorno oscuro.
//
// Dibujo: todo va HORNEADO (una vez por nave y peligro). Una señal es UNA imagen, la franja de
// flechas otra y el impacto otra; antes eran de 5 a 10 trazos por peligro.
//
// Sin saturar: los 3 peligros más urgentes llevan la señal completa; el resto, un aro partido
// de su color (2 arcos el meteoro, 3 el tóxico). El símbolo aparece al llegar o al acercarse.
// Fuera de pantalla, una flecha en el borde avisa por dónde entra cada uno.
import { baked } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { TAU } from './physics.js';

const GEO = B.geo;
let PR = GEO.planetR; // radio actual del planeta (G.planetR), se fija en cada dibujado
let RI = GEO.ringIn; // borde interior del anillo (G.ringIn), ídem
const THREAT = {
  meteor: { c: '#ff5a0a', hi: '#fff0d9' },
  toxic: { c: '#b4ff1f', hi: '#fbffe6' },
  unstable: { c: '#ff3636', hi: '#ffe1e1' },
};
const INK = 'rgba(2,6,23,.78)'; // contorno oscuro bajo cada trazo

// Visión por modelo de nave: forma de la retícula y velocidad de giro en reposo
const VISION = {
  recon: { kind: 'brackets', spin: 0 },
  phantom: { kind: 'diamond', spin: 0.6 },
  volt: { kind: 'hexjag', spin: 1.2 },
  nova: { kind: 'sun', spin: 0.5 },
  titan: { kind: 'lock', spin: 0 },
  aurora: { kind: 'tri', spin: 0.9 },
  warden: { kind: 'hex', spin: 0.7 },
  chrono: { kind: 'dial', spin: 0 },
  quantum: { kind: 'orbit', spin: 1 },
  seraph: { kind: 'star', spin: 0.4 },
};

export function threatOf(d) {
  if (d.type.fuse) return 'unstable';
  if (d.type.group === 'meteor' || (d.ballistic && !d.type.heavy && !d.spit)) return 'meteor';
  if (d.type.group === 'toxic') return 'toxic';
  return null;
}

// ─── Formas de retícula (en mundo, centro 0,0 tras translate/rotate) ──────────────
// (part 0 = la forma, en el color del peligro · 1 = los detalles, en el de la nave)
function details(g, kind) {
  const dot = (x, y, r) => {
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, TAU);
  };
  const ringOf = (n, rad, off, size) => {
    for (let i = 0; i < n; i++) dot(Math.cos((i / n) * TAU + off) * rad, Math.sin((i / n) * TAU + off) * rad, size);
  };
  // puntas hacia dentro: n triángulos a distancia rad
  const tips = (n, rad, off, len, w) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + off;
      const c = Math.cos(a);
      const q = Math.sin(a);
      g.moveTo(c * (rad - len), q * (rad - len));
      g.lineTo(c * rad - q * w, q * rad + c * w);
      g.lineTo(c * rad + q * w, q * rad - c * w);
      g.closePath();
    }
  };
  g.beginPath();
  if (kind === 'brackets') tips(4, 1.16, 0, 0.22, 0.09);
  else if (kind === 'lock') tips(4, 1.24, 0, 0.36, 0.075);
  else if (kind === 'diamond') tips(4, 1.36, 0, 0.24, 0.075);
  else if (kind === 'sun') tips(8, 1.12, 0.39, -0.2, 0.07);
  else if (kind === 'tri') ringOf(3, 1.12, -Math.PI / 2, 0.09);
  else if (kind === 'dial') tips(4, 1.3, 0, 0.27, 0.07);
  else if (kind === 'orbit') ringOf(2, 1.09, 0.5, 0.12);
  else if (kind === 'star') tips(4, 1.06, 0, -0.28, 0.08);
  else if (kind === 'hexjag') tips(3, 1.02, 0, -0.32, 0.08);
  else ringOf(6, 1.02, 0, 0.08);
}
function reticle(g, kind, R) {
  g.beginPath();
  switch (kind) {
    case 'brackets': { // cuatro escuadras
      const l = R * 0.42;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        g.moveTo(sx * R, sy * (R - l));
        g.lineTo(sx * R, sy * R);
        g.lineTo(sx * (R - l), sy * R);
      }
      break;
    }
    case 'lock': { // corchetes militares + marcas de mira hacia dentro
      const l = R * 0.5;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        g.moveTo(sx * R, sy * (R - l));
        g.lineTo(sx * R, sy * R);
        g.lineTo(sx * (R - l), sy * R);
      }
      break;
    }
    case 'diamond': { // rombo fino con huecos en los vértices
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const b = ((i + 1) / 4) * TAU;
        const ax = Math.cos(a) * R * 1.15;
        const ay = Math.sin(a) * R * 1.15;
        const bx = Math.cos(b) * R * 1.15;
        const by = Math.sin(b) * R * 1.15;
        g.moveTo(ax + (bx - ax) * 0.18, ay + (by - ay) * 0.18);
        g.lineTo(ax + (bx - ax) * 0.82, ay + (by - ay) * 0.82);
      }
      break;
    }
    case 'hex':
    case 'hexjag': { // hexágono en segmentos (hexjag: con púas eléctricas)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const b = ((i + 1) / 6) * TAU;
        const ax = Math.cos(a) * R;
        const ay = Math.sin(a) * R;
        const bx = Math.cos(b) * R;
        const by = Math.sin(b) * R;
        g.moveTo(ax + (bx - ax) * 0.15, ay + (by - ay) * 0.15);
        g.lineTo(ax + (bx - ax) * 0.85, ay + (by - ay) * 0.85);
      }
      break;
    }
    case 'sun': { // corona: arcos con 8 rayos cortos
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.25;
        g.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        g.arc(0, 0, R, a, a + 1.0);
      }
      break;
    }
    case 'tri': { // triángulo de prisma con vértices abiertos
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU - Math.PI / 2;
        const b = ((i + 1) / 3) * TAU - Math.PI / 2;
        const ax = Math.cos(a) * R * 1.05;
        const ay = Math.sin(a) * R * 1.05;
        const bx = Math.cos(b) * R * 1.05;
        const by = Math.sin(b) * R * 1.05;
        g.moveTo(ax + (bx - ax) * 0.12, ay + (by - ay) * 0.12);
        g.lineTo(ax + (bx - ax) * 0.88, ay + (by - ay) * 0.88);
      }
      break;
    }
    case 'dial': { // esfera de reloj: cuatro arcos y 12 marcas (4 largas)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.22;
        g.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        g.arc(0, 0, R, a, a + 1.12);
      }
      for (let i = 0; i < 12; i++) {
        if (i % 3 === 0) continue;
        const a = (i / 12) * TAU;
        const r0 = R * 1.12;
        const r1 = R * 1.26;
        g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      break;
    }
    case 'orbit': { // dos órbitas inclinadas, cada una con un hueco
      for (const tilt of [0.5, -0.5]) {
        const a0 = tilt > 0 ? 0.2 : Math.PI + 0.2;
        const ex = Math.cos(a0) * R * 1.08;
        const ey = Math.sin(a0) * R * 0.74;
        g.moveTo(ex * Math.cos(tilt) - ey * Math.sin(tilt), ex * Math.sin(tilt) + ey * Math.cos(tilt));
        g.ellipse(0, 0, R * 1.08, R * 0.74, tilt, a0, a0 + TAU - 0.4);
      }
      break;
    }
    case 'star': { // halo con cuatro puntas de estrella
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.35;
        g.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        g.arc(0, 0, R, a, a + 0.87);
      }
      break;
    }
  }
}

// Trazo legible: contorno oscuro + color
function inked(g, col, w, alpha) {
  g.globalAlpha = alpha * 0.85;
  g.strokeStyle = INK;
  g.lineWidth = w * 1.9;
  g.stroke();
  g.globalAlpha = alpha;
  g.strokeStyle = col;
  g.lineWidth = w;
  g.stroke();
}

// ─── Señales horneadas ──────────────────────────────────────────────────────────────
// ¿Se parecen dos colores? (los detalles de la nave pasan a blanco para no fundirse)
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const alike = (a, b) => {
  const [p, q] = [rgb(a), rgb(b)];
  return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 190;
};
const MARKS = baked(new Map());
const BOX = 1.45; // media caja, en radios de señal
function canvasOf(w, h) {
  return Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
}
// form: forma de la nave · 'far' (aro partido) · 'halo' (solo el resplandor, para la mecha)
function mark(kind, form, acc, q) {
  const key = `${kind}${form}${acc}`;
  let c = MARKS.get(key);
  if (c && Math.abs(c.q - q) <= 3) return c;
  c = canvasOf(q * BOX * 2, q * BOX * 2);
  c.q = q;
  const g = c.getContext('2d');
  g.setTransform(q, 0, 0, q, c.width / 2, c.width / 2);
  const { c: col } = THREAT[kind];
  const far = form === 'far';
  const band = (stops) => {
    const gr = g.createRadialGradient(0, 0, 0.55, 0, 0, BOX);
    for (const [p, v] of stops) gr.addColorStop(p, v);
    g.fillStyle = gr;
    g.fillRect(-BOX, -BOX, BOX * 2, BOX * 2);
  };
  const [cr, cg, cb] = rgb(col);
  // corona oscura (aparta fondo y vecinas) y halo de su color pegado al trazo
  band([[0, 'rgba(2,6,23,0)'], [0.2, `rgba(2,6,23,${far ? 0.22 : 0.34})`], [0.45, `rgba(2,6,23,${far ? 0.2 : 0.34})`], [1, 'rgba(2,6,23,0)']]);
  band([[0, `rgba(${cr},${cg},${cb},0)`], [0.27, `rgba(${cr},${cg},${cb},${far ? 0.1 : form === 'halo' ? 0.26 : 0.2})`], [0.5, `rgba(${cr},${cg},${cb},${far ? 0.05 : 0.1})`], [1, `rgba(${cr},${cg},${cb},0)`]]);
  if (form !== 'halo') {
    const line = (w, st) => {
      g.lineWidth = w;
      g.strokeStyle = st;
      g.stroke();
    };
    g.lineJoin = 'miter';
    g.lineCap = far ? 'butt' : 'square';
    if (far) {
      const n = kind === 'meteor' ? 2 : 3;
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU - Math.PI / 2 + 0.26;
        g.moveTo(Math.cos(a), Math.sin(a));
        g.arc(0, 0, 1, a, a + TAU / n - 0.52);
      }
      line(0.22, INK);
      line(0.11, col);
    } else {
      reticle(g, form, 1);
      line(0.29, INK);
      line(0.15, col);
      details(g, form);
      g.lineJoin = 'round';
      line(0.1, INK);
      g.fillStyle = alike(acc, col) ? '#ffffff' : acc;
      g.fill();
    }
  }
  MARKS.set(key, c);
  return c;
}
// Señal centrada en (x, y), radio R y giro rot (una imagen)
function putMark(g, view, img, x, y, R, rot, alpha) {
  view.world();
  const c = Math.cos(rot) * R;
  const s = Math.sin(rot) * R;
  g.transform(c, s, -s, c, x, y);
  g.globalAlpha = alpha;
  g.drawImage(img, -BOX, -BOX, BOX * 2, BOX * 2);
}

// FRANJA DE FLECHAS que corren hacia el planeta: una tira larga de la que se copia el tramo que
// toca; moverla es cambiar desde dónde se copia
const FLOW = { pitch: 64, h: 40, w: 2048, unit: 0.05 }; // unit: separación entre flechas (mundo)
const FLOWS = baked(new Map());
function flow(col) {
  let c = FLOWS.get(col);
  if (c) return c;
  c = canvasOf(FLOW.w, FLOW.h);
  const g = c.getContext('2d');
  const m = FLOW.h / 2;
  g.fillStyle = 'rgba(2,6,23,.5)';
  g.fillRect(0, 7, FLOW.w, FLOW.h - 14);
  const [r, gg, b] = rgb(col);
  g.fillStyle = `rgba(${r},${gg},${b},.22)`;
  g.fillRect(0, 9, FLOW.w, FLOW.h - 18);
  g.lineJoin = 'round';
  g.beginPath();
  for (let x = 8; x < FLOW.w; x += FLOW.pitch) {
    g.moveTo(x, m - 14);
    g.lineTo(x + 20, m - 14);
    g.lineTo(x + 38, m);
    g.lineTo(x + 20, m + 14);
    g.lineTo(x, m + 14);
    g.lineTo(x + 17, m);
    g.closePath();
  }
  g.lineWidth = 7;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = col;
  g.fill();
  FLOWS.set(col, c);
  return c;
}
function putFlow(g, view, x, y, ang, len, col, alpha, rt, ES) {
  if (len < 0.02) return;
  const k = FLOW.pitch / FLOW.unit; // px de la tira por unidad de mundo
  const w = Math.min(FLOW.w - FLOW.pitch, len * k);
  const off = FLOW.pitch - ((rt * 0.16 * k) % FLOW.pitch);
  const h = (FLOW.h / k) * (0.36 + 0.1 * ES);
  view.world();
  g.translate(x, y);
  g.rotate(ang);
  g.globalAlpha = alpha;
  g.drawImage(flow(col), off, 0, w, FLOW.h, 0, -h / 2, w / k, h);
}

// IMPACTO en el planeta: placa sobre la superficie con su mira (en radios del planeta)
const HITS = baked(new Map());
const HIT = { x0: 0.86, x1: 1.24, y: 0.42, q: 130 };
function putHit(g, view, ang, col, hi, alpha) {
  let c = HITS.get(col);
  if (!c) {
    c = canvasOf((HIT.x1 - HIT.x0) * HIT.q, HIT.y * 2 * HIT.q);
    const k = c.getContext('2d');
    k.setTransform(HIT.q, 0, 0, HIT.q, -HIT.x0 * HIT.q, HIT.y * HIT.q);
    const [r, gg, b] = rgb(col);
    const gr = k.createRadialGradient(1, 0, 0, 1, 0, 0.24);
    gr.addColorStop(0, `rgba(${r},${gg},${b},.4)`);
    gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    k.fillStyle = gr;
    k.fillRect(HIT.x0, -HIT.y, HIT.x1 - HIT.x0, HIT.y * 2);
    k.lineCap = 'round';
    k.lineJoin = 'round';
    const line = (w, st) => {
      k.lineWidth = w;
      k.strokeStyle = st;
      k.stroke();
    };
    k.beginPath();
    k.arc(0, 0, 1.05, -0.36, 0.36);
    line(0.07, INK);
    line(0.035, col);
    k.beginPath(); // punta que señala el sitio
    k.moveTo(1.02, 0);
    k.lineTo(1.17, -0.08);
    k.lineTo(1.17, 0.08);
    k.closePath();
    line(0.045, INK);
    k.fillStyle = hi;
    k.fill();
    HITS.set(col, c);
  }
  view.world();
  g.rotate(ang);
  g.globalAlpha = alpha;
  g.drawImage(c, HIT.x0 * PR, -HIT.y * PR, (HIT.x1 - HIT.x0) * PR, HIT.y * 2 * PR);
}

// ─── Símbolos de amenaza (placa del color del peligro, siempre derecha) ───────────────
function chip(g, kind, x, y, t, col, alpha, lw) {
  g.globalAlpha = alpha;
  // señal de tráfico: placa llena del color, filo blanco y el dibujo en oscuro
  g.beginPath();
  g.arc(x, y, t * 1.12, 0, TAU);
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = t * 0.36;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = t * 0.11;
  g.stroke();
  const back = col;
  col = '#0b0f1a';
  g.fillStyle = col;
  g.strokeStyle = col;
  if (kind === 'meteor') {
    // cometa: cabeza y tres colas en diagonal
    g.beginPath();
    g.arc(x + t * 0.32, y + t * 0.32, t * 0.3, 0, TAU);
    g.fill();
    g.lineWidth = Math.max(lw * 1.2, t * 0.17);
    g.lineCap = 'round';
    g.beginPath();
    for (const o of [-0.26, 0, 0.26]) {
      g.moveTo(x + t * (0.08 + o), y + t * (0.08 - o));
      g.lineTo(x - t * (0.62 - o * 0.5), y - t * (0.62 + o * 0.5));
    }
    g.stroke();
    g.lineCap = 'butt';
  } else if (kind === 'toxic') {
    // riesgo biológico simplificado: tres lóbulos alrededor de un anillo
    g.beginPath(); // los tres lóbulos en un solo relleno
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU - Math.PI / 2;
      const lx = x + Math.cos(a) * t * 0.42;
      const ly = y + Math.sin(a) * t * 0.42;
      g.moveTo(lx + t * 0.27, ly);
      g.arc(lx, ly, t * 0.27, 0, TAU);
    }
    g.fill();
    g.fillStyle = back;
    g.beginPath();
    g.arc(x, y, t * 0.2, 0, TAU);
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, t * 0.1, 0, TAU);
    g.fill();
  } else {
    // inestable: estallido (8 puntas). Su peligro es la explosión, no el contacto
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU - Math.PI / 2;
      const r = i % 2 ? t * 0.3 : t * (i % 4 ? 0.62 : 0.78);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.fillStyle = back;
    g.beginPath();
    g.arc(x, y, t * 0.14, 0, TAU);
    g.fill();
  }
}

// El símbolo se pinta UNA vez por amenaza, a la resolución de pantalla, y luego es una sola
// imagen (antes 4–5 órdenes por símbolo y fotograma). Mismo dibujo.
const CHIPS = baked(new Map());
const CHIP_BOX = 1.6; // media caja, en tamaños de símbolo
function drawChip(g, kind, x, y, t, col, alpha, lw, ppu) {
  const q = Math.ceil(t * ppu * 1.15); // px del símbolo (el latido lo agranda un poco)
  const key = `${kind}${col}`;
  let c = CHIPS.get(key);
  if (!c || Math.abs(c.q - q) > 3) {
    c = document.createElement('canvas');
    c.q = q;
    c.width = c.height = Math.ceil(q * CHIP_BOX * 2);
    const k = c.getContext('2d');
    k.setTransform(q, 0, 0, q, c.width / 2, c.width / 2);
    chip(k, kind, 0, 0, 1, col, 1, lw / t);
    CHIPS.set(key, c);
  }
  g.globalAlpha = alpha;
  const h = (c.width / 2 / c.q) * t;
  g.drawImage(c, x - h, y - h, h * 2, h * 2);
}

// ─── Dibujo principal (llamado desde el renderer, en coordenadas de mundo) ──────────
// view = { G, world, toScreen(x,y) → [px,py] en px de dispositivo, cw, ch }
// Cuántos peligros reciben el aviso completo a la vez (el resto, un aro partido)
const FOCUS = 3;
const CHIP_NEW = 2.5; // s que el símbolo se muestra al aparecer un peligro
const list = [];

// Tiempo hasta el impacto en el planeta (s) o Infinity si no va a chocar
function impactTime(d) {
  if (!d.ballistic) return Infinity;
  const v = Math.hypot(d.vx, d.vy) || 1;
  const ux = d.vx / v;
  const uy = d.vy / v;
  const b = d.x * ux + d.y * uy;
  const disc = b * b - (d.x * d.x + d.y * d.y - PR * PR);
  if (b > 0 || disc < 0) return Infinity;
  return (-b - Math.sqrt(disc)) / v;
}

// Radio de la señal: deja ver la pieza entera y nunca baja de un tamaño legible
// (en táctil, algo más ceñida: el anillo es pequeño y no debe tapar lo de al lado)
const sizeOf = (d, G) => Math.max(0.019 * G.ES, Math.min(d.r * (G.touch ? 1.16 : 1.32) + 0.006, (G.touch ? 0.031 : 0.038) * G.ES));

export function drawHazardMarks(g, view, rt, lw) {
  const { G } = view;
  PR = G.planetR ?? GEO.planetR;
  RI = G.ringIn ?? GEO.ringIn;
  const sk = G.skin;
  const vis = VISION[sk?.model] ?? VISION.recon;
  const acc = sk?.colors?.a ?? '#22d3ee';
  const sx = G.sat.x;
  const sy = G.sat.y;
  const reach = (G.fieldR || 0.1) * 2.6;
  // con la habilidad activa las retículas se atenúan (no se confunden con su efecto)
  const dim = G.ability ? 0.6 : 1;
  const q = Math.min(96, Math.ceil(0.034 * G.S * G.dpr)); // px del radio de una señal
  const offscreen = [];
  // 1) urgencia de cada peligro visible
  list.length = 0;
  for (const d of G.debris) {
    if (d.dead || d.state === 'expelled' || d.state === 'absorbing') continue;
    const kind = threatOf(d);
    if (!kind) continue;
    if (d.mkSeed !== d.seed) {
      d.mkSeed = d.seed;
      d.mkT = rt;
    }
    const [px, py] = view.toScreen(d.x, d.y);
    if (px < 0 || py < 0 || px > view.cw || py > view.ch) {
      offscreen.push([px, py, THREAT[kind].c, 0.5 + 0.5 * Math.sin(rt * 6 + d.seed * 6)]);
      continue;
    }
    const dist = Math.hypot(d.x - sx, d.y - sy);
    let u = Math.max(0, 1 - dist / 0.4); // cerca de la nave
    if (kind === 'meteor') u = Math.max(u, 1 - impactTime(d) / 3); // impacto en < 3 s
    else if (kind === 'unstable') u = Math.max(u * 0.9, (1 - d.fuse / B.unstable.fuse) * 0.8);
    list.push({ d, kind, dist, u });
  }
  list.sort((p, q) => q.u - p.u);
  view.world();
  // 0) Lo pesado que va a caer al planeta: trayectoria hasta el punto de impacto
  for (const d of G.debris) {
    if (!d.type.heavy || d.dead) continue;
    // casco que viene DIRECTO al planeta: su recta hasta el impacto, en su color
    if (d.ballistic && !d.fragment && (d.state === 'orbit' || d.state === 'incoming')) meteorPath(g, d, { c: FALL_COL[d.type.id] ?? FALL_COL.hulk, hi: '#f5f3ff' }, rt, 0.6, view);
    else if (d.state === 'orbit') fallPath(g, d, rt, lw, view);
  }
  // 2) los no prioritarios primero (debajo): aro partido del color del peligro
  for (let i = list.length - 1; i >= FOCUS; i--) {
    const { d, kind } = list[i];
    const R = sizeOf(d, G) * 0.92;
    const fused = kind === 'unstable' && d.state === 'orbit';
    putMark(g, view, mark(kind, fused ? 'halo' : 'far', '', q), d.x, d.y, R, 0, 0.75 * dim);
    if (fused) {
      view.world();
      fuse(g, d, THREAT[kind], rt, lw, sx, sy, R * 0.9, false);
    }
  }
  // 3) los prioritarios: aviso completo con la visión de la nave
  for (let i = Math.min(FOCUS, list.length) - 1; i >= 0; i--) {
    const { d, kind, dist } = list[i];
    const T = THREAT[kind];
    const near = Math.max(0, Math.min(1, 1 - dist / reach));
    const lock = near * near * (3 - 2 * near); // suave
    const beat = 0.5 + 0.5 * Math.sin(rt * (2.2 + near * 7) + d.seed * 6);
    view.world();
    // Meteoro: trayectoria hasta el impacto en el planeta
    if (kind === 'meteor' && d.ballistic && !d.fragment) meteorPath(g, d, T, rt, near, view);
    // Retícula compacta con la visión de la nave: se cierra y se detiene al fijar
    const R = sizeOf(d, G) * (1.22 - 0.2 * lock) * (1 + 0.05 * beat);
    // Inestable: se puede empujar sin daño; lo peligroso es su estallido. Por eso no lleva la
    // retícula de «no tocar»: solo la mecha que se consume, el radio de la explosión cuando la
    // nave está cerca y el símbolo de estallido
    if (kind === 'unstable') {
      if (d.state === 'orbit') {
        putMark(g, view, mark(kind, 'halo', '', q), d.x, d.y, R * 0.95, 0, (0.75 + 0.25 * beat) * dim);
        view.world();
        fuse(g, d, T, rt, lw, sx, sy, R * 0.88, true);
      }
      view.world();
      const t = 0.0072 * G.ES * (1 + 0.06 * beat + 0.12 * near);
      const fresh = Math.min(1, Math.max(0, 1 - (rt - d.mkT) / CHIP_NEW) * 6);
      const show = Math.max(fresh, Math.min(1, near * 5), 1 - d.fuse / B.unstable.fuse > 0.6 ? 1 : 0);
      const off = R * 1.2 + t * 1.3;
      if (show > 0.02) drawChip(g, kind, d.x + off * 0.74, d.y - off * 0.74, t, T.c, Math.min(1, 0.75 + 0.25 * near) * show * dim, lw, G.S * G.dpr);
      continue;
    }
    const rot = vis.spin ? (rt * vis.spin + d.seed * TAU) * (1 - lock) : 0;
    const img = mark(kind, vis.kind, acc, q);
    putMark(g, view, img, d.x, d.y, R, rot, Math.min(1, 0.78 + 0.1 * beat + 0.2 * near) * dim);
    // fijado: destella al tenerlo encima
    if (lock > 0.4) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = lock * 0.35 * beat * dim;
      g.drawImage(img, -BOX, -BOX, BOX * 2, BOX * 2);
      g.globalCompositeOperation = 'source-over';
    }
    view.world();
    // símbolo: solo al aparecer el peligro o cuando la nave se le acerca
    const fresh = Math.min(1, Math.max(0, 1 - (rt - d.mkT) / CHIP_NEW) * 6); // entero y se apaga al final
    const show = Math.max(fresh, Math.min(1, near * 5));
    if (show > 0.02) {
      const t = 0.0072 * G.ES * (1 + 0.06 * beat + 0.12 * near);
      const off = R * 1.28 + t * 1.3;
      drawChip(g, kind, d.x + off * 0.74, d.y - off * 0.74, t, T.c, Math.min(1, 0.75 + 0.25 * near) * show * dim, lw, G.S * G.dpr);
    }
  }
  g.globalAlpha = 1;
  if (offscreen.length) edgeChevrons(g, view, offscreen, rt);
  view.world();
}

// Casco pesado o núcleo que cae: su órbita decae en espiral. Si el impacto llega en menos de
// ~5 s se dibuja el tramo de espiral que le queda y el punto de impacto en el planeta (en el
// color de su familia). Su peligro es para el planeta, no para la nave.
const FALL_COL = { hulk: '#d08bff', unstable: '#ff5a6e' };
function fallPath(g, d, rt, lw, view) {
  view.world();
  const r = Math.hypot(d.x, d.y) || 1e-6;
  const vr = (d.x * d.vx + d.y * d.vy) / r;
  if (vr >= -0.002 || r > RI * 1.3) return;
  const rImp = PR + d.r * 0.5;
  const tImp = (r - rImp) / -vr;
  if (tImp > 5 || tImp <= 0) return;
  const w = (d.x * d.vy - d.y * d.vx) / (r * r); // velocidad angular actual
  const th0 = Math.atan2(d.y, d.x);
  // la velocidad angular crece al bajar (órbita más cerrada): se aproxima con la media
  const thImp = th0 + w * tImp * (1 + 0.5 * (r / rImp - 1));
  const col = FALL_COL[d.type.id] ?? FALL_COL.hulk;
  const urg = 1 - tImp / 5;
  const N = 28;
  g.beginPath();
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const rr = r + (rImp - r) * k;
    const th = th0 + (thImp - th0) * k;
    if (i) g.lineTo(Math.cos(th) * rr, Math.sin(th) * rr);
    else g.moveTo(Math.cos(th) * (r - d.r * 0.9), Math.sin(th) * (r - d.r * 0.9));
  }
  g.globalAlpha = 0.6;
  g.strokeStyle = INK;
  g.lineWidth = lw * 4;
  g.stroke();
  g.setLineDash([0.013, 0.009]);
  g.lineDashOffset = -rt * 0.04;
  g.globalAlpha = 0.65 + 0.35 * urg;
  g.strokeStyle = col;
  g.lineWidth = lw * 2;
  g.stroke();
  g.setLineDash([]);
  // impacto: la placa late más rápido cuanto más cerca
  putHit(g, view, thImp, col, '#f5f3ff', 0.65 + 0.35 * Math.sin(rt * (5 + urg * 8)));
  g.globalAlpha = 1;
}

function meteorPath(g, d, T, rt, near, view) {
  const v = Math.hypot(d.vx, d.vy) || 1;
  const ux = d.vx / v;
  const uy = d.vy / v;
  // ¿la trayectoria cruza el planeta? (rayo contra círculo)
  const b = d.x * ux + d.y * uy;
  const cc = d.x * d.x + d.y * d.y - PR * PR;
  const disc = b * b - cc;
  if (b > 0) return; // se aleja
  if (disc < 0) {
    // pasa de largo (rasante o cruzado): solo un tramo tenue de su recta, sin punto de
    // impacto, para leer por dónde cruzará el anillo
    const L = Math.min(0.5, -b + 0.15) - d.r * 2;
    putFlow(g, view, d.x + ux * d.r * 2, d.y + uy * d.r * 2, Math.atan2(uy, ux), L, T.c, 0.2 + 0.12 * near, rt, view.G.ES);
    g.globalAlpha = 1;
    return;
  }
  const s = -b - Math.sqrt(disc);
  const ix = d.x + ux * s;
  const iy = d.y + uy * s;
  const k0 = d.r * 2;
  putFlow(g, view, d.x + ux * k0, d.y + uy * k0, Math.atan2(uy, ux), s - k0, T.c, 0.6 + 0.25 * near, rt, view.G.ES);
  putHit(g, view, Math.atan2(iy, ix), T.c, T.hi, 0.65 + 0.35 * Math.sin(rt * 9));
}

function fuse(g, d, T, rt, lw, sx, sy, R, focus) {
  const f = Math.max(0, d.fuse / B.unstable.fuse);
  const N = 12;
  const lit = Math.ceil(f * N);
  const crit = f < 0.3;
  const blink = crit ? 0.55 + 0.45 * Math.sin(rt * 22) : 1;
  // mecha: 12 segmentos que se apagan; amarillo → rojo según se consume
  const col = f > 0.6 ? '#ffe11a' : f > 0.3 ? '#ff8a1f' : T.c;
  g.lineCap = 'butt';
  // Todos los segmentos encendidos en UN trazado (contorno + color) y los apagados en otro:
  // antes cada segmento era su propio trazo (hasta 24 órdenes por núcleo), ahora 3. Mismo dibujo.
  const seg = (from, to) => {
    g.beginPath();
    for (let i = from; i < to; i++) {
      const a = -Math.PI / 2 + (i / N) * TAU + 0.05;
      g.moveTo(d.x + Math.cos(a) * R, d.y + Math.sin(a) * R);
      g.arc(d.x, d.y, R, a, a + TAU / N - 0.1);
    }
  };
  if (lit > 0) {
    seg(0, lit);
    inked(g, col, lw * 2.8, blink);
  }
  if (lit < N) {
    seg(lit, N);
    g.globalAlpha = 0.35;
    g.strokeStyle = INK;
    g.lineWidth = lw * 2.8;
    g.stroke();
  }
  // radio de explosión: solo si la nave está cerca y queda poca mecha (no llena la órbita)
  const BR = B.unstable.r;
  const ds = Math.hypot(sx - d.x, sy - d.y);
  if (focus && f < 0.4 && ds < BR * 1.3) {
    const inside = ds < BR;
    g.beginPath();
    g.arc(d.x, d.y, BR, 0, TAU);
    g.setLineDash([0.008, 0.012]);
    g.lineDashOffset = rt * 0.03;
    g.globalAlpha = (inside ? 0.8 : 0.42) * blink;
    g.strokeStyle = T.c;
    g.lineWidth = lw * (inside ? 2.3 : 1.5);
    g.stroke();
    g.setLineDash([]);
    if (inside) {
      g.globalAlpha = 0.08 * blink;
      g.fillStyle = T.c;
      g.fill();
    }
  }
}

// Chevrones en el borde de la pantalla hacia lo que viene de fuera
function edgeChevrons(g, view, list, rt) {
  const { cw, ch, G } = view;
  const m = 26 * G.dpr; // margen
  const cx = cw / 2;
  const cy = ch / 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
  // Todos los contornos van en UN trazado y los rellenos en uno por color: antes eran dos
  // órdenes de dibujo por flecha, y con varios peligros fuera de pantalla se juntaban veinte.
  const byCol = new Map();
  g.beginPath();
  for (const [px, py, col, beat] of list) {
    const dx = px - cx;
    const dy = py - cy;
    const k = Math.min((cx - m) / Math.abs(dx || 1e-6), (cy - m) / Math.abs(dy || 1e-6));
    const x = cx + dx * k;
    const y = cy + dy * k;
    const a = Math.atan2(dy, dx);
    const s = (10.5 + 2 * beat) * G.dpr;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const pts = [];
    for (const [ux, uy] of [[s, 0], [-s * 0.6, -s * 0.75], [-s * 0.25, 0], [-s * 0.6, s * 0.75]]) {
      pts.push(x + ux * c - uy * sn, y + ux * sn + uy * c);
    }
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < 8; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    let arr = byCol.get(col);
    if (!arr) byCol.set(col, (arr = []));
    arr.push(pts);
  }
  if (!byCol.size) return;
  g.globalAlpha = 0.85;
  g.lineJoin = 'round';
  g.lineWidth = 4.5 * G.dpr;
  g.strokeStyle = INK;
  g.stroke();
  g.lineJoin = 'miter';
  g.globalAlpha = 0.85 + 0.15 * Math.sin(rt * 12);
  for (const [col, polys] of byCol) {
    g.beginPath();
    for (const pts of polys) {
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < 8; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.closePath();
    }
    g.fillStyle = col;
    g.fill();
  }
  g.globalAlpha = 1;
}
