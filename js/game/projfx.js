// ─── PROYECTILES DE PELIGRO: DISEÑO HORNEADO ───────────────────────────────────────────
// Perdigones de meteoro (roca, cristal, lava, lóbulo), púas de metralla y gotas tóxicas
// (ácido, lodo). Cada diseño se dibuja UNA vez con todo su detalle (facetas, cráteres,
// grietas al rojo, brillos, burbujas) en 3 variantes, y en cada fotograma solo se coloca
// con su matriz: estela (1 imagen) + halo (1) + cuerpo (1). En celular a menor resolución
// de horneado que en PC (se ven más pequeños en píxeles); el dibujo es el mismo.
import { baked, onRebake } from '../core/baked.js';
import { glowDot } from './sprites.js';

const TAU = Math.PI * 2;
const R = 1.6; // radio del lienzo en unidades (deja sitio a púas y gotas alargadas)
const TEX = baked(new Map());
let res = 64; // px por unidad (celular 64 · PC 96)
export const setProjRes = (touch) => {
  const r = touch ? 64 : 96;
  if (r !== res) {
    res = r;
    TEX.clear();
  }
};

function rng(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
function bake(key, paint) {
  let t = TEX.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(R * 2 * res);
  const g = c.getContext('2d');
  g.setTransform(res, 0, 0, res, R * res, R * res);
  g.lineJoin = 'round';
  paint(g);
  t = c;
  TEX.set(key, t);
  return t;
}
const poly = (g, pts) => {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
};
function blob(rand, n, jag, sx = 1, sy = 1) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rand() - 0.5) * 0.3;
    const r = 1 - jag + rand() * jag * 2;
    p.push(Math.cos(a) * r * sx, Math.sin(a) * r * sy);
  }
  return p;
}
// sombra del lado opuesto a la luz (arriba-izquierda) dentro de la silueta
function terminator(g, pts, a) {
  g.save();
  poly(g, pts);
  g.clip();
  const gr = g.createRadialGradient(-0.55, -0.6, 0.2, -0.3, -0.3, 1.9);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(0.55, 'rgba(0,0,0,0)');
  gr.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = gr;
  g.fillRect(-R, -R, R * 2, R * 2);
  g.restore();
}

// ── cuerpos ──
function rock(g, rand, cl, cm, cd, edge) {
  const pts = blob(rand, 9, 0.2);
  poly(g, pts);
  const gr = g.createRadialGradient(-0.4, -0.45, 0.05, 0, 0, 1.25);
  gr.addColorStop(0, cl);
  gr.addColorStop(0.5, cm);
  gr.addColorStop(1, cd);
  g.fillStyle = gr;
  g.fill();
  g.save();
  poly(g, pts);
  g.clip();
  // facetas: planos de rotura más claros y más oscuros
  for (let i = 0; i < 3; i++) {
    const j = ((rand() * 9) | 0) * 2;
    const k = (j + 4) % pts.length;
    g.beginPath();
    g.moveTo(pts[j], pts[j + 1]);
    g.lineTo(pts[k], pts[k + 1]);
    g.lineTo((rand() - 0.5) * 0.6, (rand() - 0.5) * 0.6);
    g.closePath();
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.2)';
    g.fill();
  }
  // cráteres: hueco oscuro con su borde iluminado abajo a la derecha
  for (let i = 0; i < 3; i++) {
    const a = rand() * TAU;
    const d = rand() * 0.55;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const r = 0.1 + rand() * 0.12;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = 'rgba(0,0,0,.32)';
    g.fill();
    g.beginPath();
    g.arc(x, y, r, 0.2, 1.9);
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.lineWidth = 0.05;
    g.stroke();
  }
  g.restore();
  terminator(g, pts, 0.5);
  // canto iluminado arriba-izquierda
  g.save();
  poly(g, pts);
  g.clip();
  poly(g, pts.map((v, i) => v + (i % 2 ? 0.1 : 0.1)));
  g.lineWidth = 0.2;
  g.strokeStyle = 'rgba(255,255,255,.32)';
  g.stroke();
  g.restore();
  poly(g, pts);
  g.lineWidth = 0.1;
  g.strokeStyle = 'rgba(0,0,0,.55)';
  g.stroke();
  if (edge) {
    // borde de peligro al rojo: se lee contra el fondo oscuro
    g.lineWidth = 0.07;
    g.strokeStyle = edge;
    g.stroke();
  }
  return pts;
}
function crystal(g, rand) {
  const w = 0.42 + rand() * 0.1;
  const top = [0, -1.3];
  const bot = [0.05, 1.12];
  const L = [-w, -0.38, -w * 0.9, 0.52];
  const Rr = [w * 1.05, -0.3, w * 0.92, 0.58];
  const mid = [0.06 + (rand() - 0.5) * 0.1, 0.05];
  // cara izquierda (iluminada) y derecha (en sombra), con la arista central
  const face = (pts, c0, c1) => {
    poly(g, pts);
    const gr = g.createLinearGradient(-0.6, -1, 0.6, 1);
    gr.addColorStop(0, c0);
    gr.addColorStop(1, c1);
    g.fillStyle = gr;
    g.fill();
  };
  face([...top, ...L.slice(0, 2), ...mid], '#fbffe8', '#d9f99d');
  face([...L.slice(0, 2), ...L.slice(2), ...mid], '#d9f99d', '#a3b13a');
  face([...L.slice(2), ...bot, ...mid], '#bef264', '#6b7a1f');
  face([...top, ...mid, ...Rr.slice(0, 2)], '#ecfccb', '#a3a843');
  face([...Rr.slice(0, 2), ...mid, ...Rr.slice(2)], '#a3a843', '#5b6016');
  face([...Rr.slice(2), ...mid, ...bot], '#8a8f2a', '#3f420e');
  const out = [...top, ...Rr, ...bot, L[2], L[3], L[0], L[1]];
  // aristas internas claras
  g.beginPath();
  g.moveTo(top[0], top[1]);
  g.lineTo(mid[0], mid[1]);
  g.lineTo(bot[0], bot[1]);
  g.moveTo(L[0], L[1]);
  g.lineTo(mid[0], mid[1]);
  g.lineTo(Rr[0], Rr[1]);
  g.strokeStyle = 'rgba(255,255,240,.55)';
  g.lineWidth = 0.04;
  g.stroke();
  // destello especular
  g.globalCompositeOperation = 'lighter';
  g.drawImage(glowDot('#ffffff'), -0.45, -0.95, 0.5, 0.5);
  g.globalCompositeOperation = 'source-over';
  poly(g, out);
  g.lineWidth = 0.07;
  g.strokeStyle = '#ecfccb';
  g.stroke();
}
function lava(g, rand) {
  // roca de magma: costra de basalto con venas al rojo que se ramifican y poros encendidos
  const pts = blob(rand, 10, 0.16);
  poly(g, pts);
  const cg = g.createRadialGradient(-0.4, -0.45, 0.05, 0, 0, 1.25);
  cg.addColorStop(0, '#6b625c');
  cg.addColorStop(0.55, '#332b27');
  cg.addColorStop(1, '#140f0d');
  g.fillStyle = cg;
  g.fill();
  g.save();
  poly(g, pts);
  g.clip();
  // calor interior que tiñe la costra desde dentro
  const hg = g.createRadialGradient(0.1, 0.15, 0, 0.1, 0.15, 0.9);
  hg.addColorStop(0, 'rgba(234,88,12,.45)');
  hg.addColorStop(1, 'rgba(234,88,12,0)');
  g.fillStyle = hg;
  g.fillRect(-R, -R, R * 2, R * 2);
  // venas: trazos que serpentean hacia el borde y se bifurcan
  const veins = [];
  const vein = (x, y, a, len, depth) => {
    const path = [x, y];
    for (let i = 0; i < 4; i++) {
      a += (rand() - 0.5) * 0.9;
      x += Math.cos(a) * len * 0.25;
      y += Math.sin(a) * len * 0.25;
      path.push(x, y);
      if (depth > 0 && i === 1 && rand() < 0.7) vein(x, y, a + (rand() < 0.5 ? 0.9 : -0.9), len * 0.55, depth - 1);
    }
    veins.push(path);
  };
  const ox = (rand() - 0.5) * 0.3;
  const oy = (rand() - 0.5) * 0.3;
  const nv = 4 + ((rand() * 2) | 0);
  for (let i = 0; i < nv; i++) vein(ox, oy, (i / nv) * TAU + rand() * 0.8, 1.3, 1);
  for (const [w, c] of [[0.2, 'rgba(249,115,22,.35)'], [0.09, '#f97316'], [0.035, '#fef08a']]) {
    g.beginPath();
    for (const v of veins) {
      g.moveTo(v[0], v[1]);
      for (let i = 2; i < v.length; i += 2) g.lineTo(v[i], v[i + 1]);
    }
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.stroke();
  }
  // poros encendidos
  for (let i = 0; i < 4; i++) {
    const a = rand() * TAU;
    const d = 0.3 + rand() * 0.5;
    g.beginPath();
    g.arc(Math.cos(a) * d, Math.sin(a) * d, 0.04 + rand() * 0.04, 0, TAU);
    g.fillStyle = '#fdba74';
    g.fill();
  }
  g.restore();
  terminator(g, pts, 0.4);
  poly(g, pts);
  g.lineWidth = 0.1;
  g.strokeStyle = 'rgba(0,0,0,.6)';
  g.stroke();
  g.lineWidth = 0.06;
  g.strokeStyle = '#ea580c';
  g.stroke();
}
function spike(g) {
  // púa de metralla orientada hacia +x: punta al blanco, cola de metal oscuro
  const pts = [1.55, 0, 0.25, 0.3, -0.35, 0.18, -1.3, 0.07, -1.38, 0, -1.3, -0.07, -0.35, -0.18, 0.25, -0.3];
  poly(g, pts);
  const gr = g.createLinearGradient(-1.4, 0, 1.55, 0);
  gr.addColorStop(0, '#334155');
  gr.addColorStop(0.45, '#94a3b8');
  gr.addColorStop(0.72, '#fed7aa');
  gr.addColorStop(1, '#fffbeb');
  g.fillStyle = gr;
  g.fill();
  // mitad inferior en sombra y arista central brillante
  poly(g, [1.55, 0, 0.25, 0.3, -0.35, 0.18, -1.3, 0.07, -1.38, 0]);
  g.fillStyle = 'rgba(15,23,42,.35)';
  g.fill();
  g.beginPath();
  g.moveTo(-1.3, 0);
  g.lineTo(1.5, 0);
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 0.05;
  g.stroke();
  poly(g, pts);
  g.lineWidth = 0.06;
  g.strokeStyle = '#fb923c';
  g.stroke();
}
function drop(g, rand) {
  // gota de ácido orientada hacia +x (la cola queda detrás, hacia -x)
  g.beginPath();
  g.arc(0.25, 0, 0.78, -Math.PI / 2, Math.PI / 2);
  g.quadraticCurveTo(-0.5, 0.7, -1.4, 0);
  g.quadraticCurveTo(-0.5, -0.7, 0.25, -0.78);
  g.closePath();
  const gr = g.createRadialGradient(0.45, -0.3, 0.05, 0.15, 0, 1.1);
  gr.addColorStop(0, '#f7fee7');
  gr.addColorStop(0.3, '#bef264');
  gr.addColorStop(0.75, '#65a30d');
  gr.addColorStop(1, '#365314');
  g.fillStyle = gr;
  g.fill();
  g.lineWidth = 0.07;
  g.strokeStyle = 'rgba(26,46,5,.6)';
  g.stroke();
  // burbujas dentro y brillo
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(-0.35 + rand() * 0.75, (rand() - 0.5) * 0.6, 0.06 + rand() * 0.08, 0, TAU);
    g.strokeStyle = 'rgba(236,252,203,.6)';
    g.lineWidth = 0.035;
    g.stroke();
  }
  g.beginPath();
  g.ellipse(0.5, -0.36, 0.26, 0.12, -0.5, 0, TAU);
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.fill();
}
function sludge(g, rand) {
  const pts = blob(rand, 12, 0.1);
  poly(g, pts);
  const gr = g.createRadialGradient(-0.35, -0.4, 0.05, 0, 0, 1.2);
  gr.addColorStop(0, '#84a332');
  gr.addColorStop(0.5, '#3f5a12');
  gr.addColorStop(1, '#16240a');
  g.fillStyle = gr;
  g.fill();
  g.save();
  poly(g, pts);
  g.clip();
  // grumos y burbujas que revientan
  for (let i = 0; i < 4; i++) {
    const a = rand() * TAU;
    const d = rand() * 0.6;
    const r = 0.12 + rand() * 0.16;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = 'rgba(20,35,8,.45)';
    g.fill();
    g.beginPath();
    g.arc(x, y, r, 3.6, 5.3);
    g.strokeStyle = 'rgba(200,230,120,.45)';
    g.lineWidth = 0.05;
    g.stroke();
  }
  g.restore();
  // brillo húmedo
  g.beginPath();
  g.ellipse(-0.35, -0.42, 0.34, 0.15, -0.6, 0, TAU);
  g.fillStyle = 'rgba(215,240,150,.6)';
  g.fill();
  g.beginPath();
  g.arc(0.3, -0.55, 0.06, 0, TAU);
  g.fill();
  poly(g, pts);
  g.lineWidth = 0.07;
  g.strokeStyle = 'rgba(10,20,4,.7)';
  g.stroke();
}

const PAINT = {
  pebble: (g, r) => rock(g, r, '#f5f5f4', '#a8a29e', '#44403c', '#fdba74'),
  lobe: (g, r) => rock(g, r, '#d6d3d1', '#78716c', '#292524', null),
  crystal: crystal,
  lava: lava,
  spike: (g) => spike(g),
  acid: drop,
  sludge: sludge,
};
export const projBody = (k, v) => bake(`${k}${v}`, (g) => PAINT[k](g, rng(1013 + v * 7919 + k.length * 131)));

// estela afilada: transparente en la cola (−x) y del color en la cabeza (0)
const TRAIL = baked(new Map());
export function projTrail(col) {
  let c = TRAIL.get(col);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const g = c.getContext('2d');
  // tres capas afiladas (ancha y tenue → estrecha y viva): borde suave sin desenfoque
  for (const [hw, al] of [[14, '30'], [9, '55'], [4, 'cc']]) {
    const gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, `${col}00`);
    gr.addColorStop(0.65, `${col}${al}`);
    gr.addColorStop(1, `${col}${al}`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 16);
    g.quadraticCurveTo(80, 16 - hw * 0.8, 116, 16 - hw);
    g.arc(116, 16, hw, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(80, 16 + hw * 0.8, 0, 16);
    g.fill();
  }
  TRAIL.set(col, c);
  return c;
}

// Estela de fuego de la lava (horneada una vez): llama roja por fuera, naranja y un núcleo
// amarillo-blanco, con brasas sueltas a lo largo de la cola. Una sola imagen por trozo:
// el mismo coste que la estela simple.
let FIRE = null;
export function projFireTrail() {
  if (FIRE) return FIRE;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 40;
  const g = c.getContext('2d');
  for (const [hw, col, al, x0] of [[17, '#dc2626', '38', 0], [12, '#f97316', '70', 0.1], [7, '#fbbf24', 'b0', 0.3], [3, '#fff7ed', 'ee', 0.55]]) {
    const gr = g.createLinearGradient(0, 0, 160, 0);
    gr.addColorStop(0, `${col}00`);
    gr.addColorStop(x0, `${col}00`);
    gr.addColorStop(0.7, `${col}${al}`);
    gr.addColorStop(1, `${col}${al}`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 20);
    g.quadraticCurveTo(92, 20 - hw * 0.7, 140, 20 - hw);
    g.arc(140, 20, hw, -Math.PI / 2, Math.PI / 2);
    g.quadraticCurveTo(92, 20 + hw * 0.7, 0, 20);
    g.fill();
  }
  // brasas que se desprenden de la cola
  for (const [x, y, r, col] of [[24, 13, 1.6, '#fbbf24'], [44, 27, 2, '#fb923c'], [62, 15, 1.4, '#fde68a'], [80, 26, 1.8, '#f97316'], [98, 12, 1.5, '#fbbf24'], [36, 22, 1.2, '#fff7ed']]) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  FIRE = c;
  return c;
}

// Estela y halo en una sola imagen (x: −1 cola → 0 cuerpo → 0,3 halo por delante). Al estirarse con
// la velocidad, el halo se alarga con ella
const STREAKS = baked(new Map());
export function projStreak(col, fire) {
  const key = col + (fire ? 'f' : '');
  let c = STREAKS.get(key);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 208, height: 64 });
  const g = c.getContext('2d');
  const d = glowDot(col);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.9;
  g.drawImage(d, 112, 0, 96, 64); // halo ceñido al cuerpo (centro en x = 160)
  g.globalAlpha = 1;
  if (fire) g.drawImage(projFireTrail(), 0, 8, 184, 48);
  else g.drawImage(projTrail(col), 0, 14, 165, 36);
  STREAKS.set(key, c);
  return c;
}

// Coloca la imagen unidad: centro (x, y), giro `rot`, escala (sx, sy), con la matriz del mundo M
export function placeImg(ctx, M, img, x, y, rot, sx, sy, ix, iy, iw, ih) {
  const c = Math.cos(rot);
  const n = Math.sin(rot);
  const a = c * sx;
  const b = n * sx;
  const cc = -n * sy;
  const d = c * sy;
  ctx.setTransform(M.a * a + M.c * b, M.b * a + M.d * b, M.a * cc + M.c * d, M.b * cc + M.d * d, M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f);
  ctx.drawImage(img, ix, iy, iw, ih);
}
export const BODY_R = R;

// Prepara todos los diseños fuera de la partida (sin tirón la primera vez que aparecen):
// uno por tanda en momentos libres del navegador
export function warmProj(touch) {
  setProjRes(touch);
  const jobs = [];
  for (const k of Object.keys(PAINT)) for (let v = 0; v < (k === 'spike' ? 1 : 3); v++) jobs.push(() => projBody(k, v));
  for (const c of ['#fdba74', '#d9f99d', '#fb923c', '#a8a29e', '#a3e635', '#65a30d']) jobs.push(() => projStreak(c));
  jobs.push(() => projStreak('#fb923c', true));
  const idle = self.requestIdleCallback ?? ((f) => setTimeout(f, 50));
  const next = () => {
    const j = jobs.shift();
    if (!j) return;
    j();
    idle(next);
  };
  idle(next);
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  FIRE = null;
});
