// CASCO PESADO: grietas por embestida y FRAGMENTOS al partirse.
//
// Cada casco (8 diseños) se parte en 3 piezas por líneas de rotura dentadas que salen de un
// punto cercano al centro. Cada fragmento es literalmente su trozo del casco original (el
// mismo dibujo, recortado), con el borde de la rotura al rojo vivo: metal desgarrado, chispas
// y cables colgando. Así un fragmento de la tobera se ve como un trozo de tobera, uno de la
// antena como un trozo de antena… y al partirse, las 3 piezas encajan donde estaba el casco.
//
// Geometría en radios del casco (r = 1). Todo es determinista por diseño: el dibujo y la
// física (dónde aparece cada pieza) usan la misma geometría.
import { TAU, circle, radial, noHalo } from './kit.js';

const VIO = '#a78bfa';

// Halo detrás de lo ya dibujado (para que grietas y bordes no pinten sobre el resplandor)
function haloBehind(g, a, size) {
  g.save();
  g.globalCompositeOperation = 'destination-over';
  g.globalAlpha = a;
  g.fillStyle = radial(g, 0, 0, size, [[0, VIO], [0.35, `${VIO}88`], [1, `${VIO}00`]]);
  g.fillRect(-size, -size, size * 2, size * 2);
  g.restore();
}

export const FRAG_N = 3; // piezas por casco
export const FRAG_K = 0.5; // radio del fragmento respecto al del casco

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Orientación de las roturas por diseño (elegida para que ninguna pieza quede casi vacía)
const A0 = [0.35, 0.9, 0.2, 1.05, 0.5, 0.1, 0.75, 0.3];
const geoms = new Map();

// Devuelve { o:[x,y], cuts:[[x,y,…]×3], cent:[[x,y]×3] }
export function fragGeom(v) {
  let G = geoms.get(v);
  if (G) return G;
  const rnd = rng(9173 + v * 131);
  const o = [(rnd() - 0.5) * 0.14, (rnd() - 0.5) * 0.14];
  const a0 = A0[v % A0.length];
  const ang = [];
  for (let k = 0; k < FRAG_N; k++) ang.push(a0 + (k * TAU) / FRAG_N + (rnd() - 0.5) * 0.35);
  // línea de rotura dentada: del centro hacia fuera (pasa del borde para cortar todo)
  const cuts = ang.map((a) => {
    const pts = [o[0], o[1]];
    const n = 6;
    for (let i = 1; i <= n; i++) {
      const r = (i / n) * 1.5;
      const j = i < n ? (rnd() - 0.5) * 0.28 : 0;
      pts.push(o[0] + Math.cos(a + j) * r, o[1] + Math.sin(a + j) * r);
    }
    return pts;
  });
  const cent = ang.map((a, k) => {
    let b = ang[(k + 1) % FRAG_N];
    if (b < a) b += TAU;
    const m = (a + b) / 2;
    return [o[0] + Math.cos(m) * 0.46, o[1] + Math.sin(m) * 0.46];
  });
  G = { o, ang, cuts, cent };
  geoms.set(v, G);
  return G;
}

// La misma rotura con sus quiebros menudos (siempre los mismos): metal desgarrado, no un zigzag
const FINE = new WeakMap();
function fine(pts) {
  let q = FINE.get(pts);
  if (q) return q;
  const R = rng(Math.round((pts[4] + pts[5] * 3 + 9) * 1e4));
  q = pts;
  for (let amp = 0.05; amp > 0.012; amp *= 0.55) {
    const o = [q[0], q[1]];
    for (let i = 2; i < q.length; i += 2) {
      const [x0, y0, x1, y1] = [q[i - 2], q[i - 1], q[i], q[i + 1]];
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const j = (R() - 0.5) * 2 * amp;
      const t = 0.35 + R() * 0.3;
      o.push(x0 + (x1 - x0) * t - ((y1 - y0) / l) * j, y0 + (y1 - y0) * t + ((x1 - x0) / l) * j, x1, y1);
    }
    q = o;
  }
  FINE.set(pts, q);
  return q;
}

// Contorno de la pieza k: rotura k hacia fuera, arco exterior, rotura k+1 de vuelta
function wedge(g, G, k) {
  const c0 = fine(G.cuts[k]);
  const c1 = fine(G.cuts[(k + 1) % FRAG_N]);
  let a = G.ang[k];
  let b = G.ang[(k + 1) % FRAG_N];
  if (b < a) b += TAU;
  g.beginPath();
  for (let i = 0; i < c0.length; i += 2) g.lineTo(c0[i], c0[i + 1]);
  g.arc(G.o[0], G.o[1], 1.5, a, b);
  for (let i = c1.length - 2; i >= 0; i -= 2) g.lineTo(c1[i], c1[i + 1]);
  g.closePath();
}

function cutPath(g, pts) {
  g.beginPath();
  const q = fine(pts);
  for (let i = 0; i < q.length; i += 2) g.lineTo(q[i], q[i + 1]);
}

// Borde desgarrado al rojo: solo sobre el metal (source-atop), de fuera hacia dentro:
// sombra de rotura, brasa naranja y filo blanco caliente
function hotEdge(g, pts, lw, k = 1) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.lineJoin = 'round';
  g.lineCap = 'round';
  cutPath(g, pts);
  g.strokeStyle = 'rgba(6,4,12,.7)'; // hollín
  g.lineWidth = 0.13 * k;
  g.stroke();
  g.strokeStyle = 'rgba(214,74,18,.55)';
  g.lineWidth = 0.05 * k;
  g.stroke();
  g.strokeStyle = 'rgba(255,190,110,.95)'; // el filo, al rojo a tramos
  g.lineWidth = Math.max(lw * 0.8, 0.016 * k);
  g.setLineDash([0.16, 0.05, 0.05, 0.09]);
  g.stroke();
  g.setLineDash([]);
  g.restore();
}

// Fragmento k del casco v. draw(g) dibuja el casco completo (HULKS[v] con su semilla).
// Coordenadas del sprite: radio del fragmento = 1 → el casco se escala ×1/FRAG_K.
export function drawFragment(g, v, k, lw, draw) {
  const G = fragGeom(v);
  const [cx, cy] = G.cent[k];
  const s = 1 / FRAG_K;
  g.save();
  g.scale(s, s);
  g.translate(-cx, -cy);
  const L = lw / s;
  g.save();
  wedge(g, G, k);
  g.clip();
  noHalo(true);
  draw(g, L);
  noHalo(false);
  g.restore();
  // los dos bordes de rotura de esta pieza
  hotEdge(g, G.cuts[k], L);
  hotEdge(g, G.cuts[(k + 1) % FRAG_N], L);
  // brasa en el punto donde se unían las piezas
  g.save();
  g.globalCompositeOperation = 'source-atop';
  circle(g, G.o[0], G.o[1], 0.22);
  g.fillStyle = radial(g, G.o[0], G.o[1], 0.22, [[0, 'rgba(255,214,150,.7)'], [0.35, 'rgba(230,100,30,.5)'], [1, 'rgba(200,70,20,0)']]);
  g.fill();
  g.restore();
  // cables arrancados que asoman por la rotura
  const c = G.cuts[k];
  const wx = c[4];
  const wy = c[5];
  const wa = G.ang[k] + Math.PI * 0.55;
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = wa + (i - 1.5) * 0.3;
    g.beginPath();
    g.moveTo(wx, wy);
    g.quadraticCurveTo(wx + Math.cos(a) * 0.14, wy + Math.sin(a) * 0.14 + 0.04, wx + Math.cos(a + 0.4) * 0.24, wy + Math.sin(a + 0.4) * 0.24);
    g.strokeStyle = 'rgba(8,4,20,.9)';
    g.lineWidth = 0.032;
    g.stroke();
    g.strokeStyle = ['#8f3226', '#b9b6ac', '#c08a2b', '#5c5a66'][i];
    g.lineWidth = 0.017;
    g.stroke();
  }
  g.restore();
  haloBehind(g, 0.2, 1.4);
}

// Punto caliente del fragmento (en su propio sistema, radio 1): por donde se unía al casco.
// Sirve para colocar las brasas y chispas animadas.
export function fragHot(v, k) {
  const G = fragGeom(v);
  const [cx, cy] = G.cent[k];
  return [((G.o[0] - cx) / FRAG_K) * 0.82, ((G.o[1] - cy) / FRAG_K) * 0.82];
}

// ─── Grietas del casco por embestidas (etapa 1 y 2) ────────────────────────────────
// Se dibujan encima del casco con source-atop (solo sobre el metal). Siguen las líneas de
// rotura futuras: la grieta de hoy es por donde se partirá. Etapa 2: más largas, ramificadas,
// placas hundidas y el filo empieza a brillar.
export function drawDamaged(g, v, stage, lw, draw) {
  noHalo(true);
  draw(g, lw);
  noHalo(false);
  drawCracks(g, v, stage, lw);
  haloBehind(g, 0.22, 1.5);
}

function drawCracks(g, v, stage, lw) {
  const G = fragGeom(v);
  const rnd = rng(77 + v * 19 + stage * 7);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const len = stage === 1 ? 0.5 : 0.85; // fracción de cada rotura ya abierta
  const nCuts = stage === 1 ? 2 : 3;
  for (let k = 0; k < nCuts; k++) {
    const full = G.cuts[k];
    const n = Math.max(2, Math.round((full.length / 2) * len));
    const pts = full.slice(0, n * 2);
    // placa hundida a lo largo de la grieta (sombra ancha)
    cutPath(g, pts);
    g.strokeStyle = `rgba(8,4,20,${stage === 1 ? 0.45 : 0.6})`;
    g.lineWidth = stage === 1 ? 0.09 : 0.15;
    g.stroke();
    // la grieta: negra, con un filo de luz (metal doblado)
    cutPath(g, pts);
    g.strokeStyle = 'rgba(2,0,10,.95)';
    g.lineWidth = stage === 1 ? 0.028 : 0.045;
    g.stroke();
    g.save();
    g.translate(-0.02, -0.02);
    cutPath(g, pts);
    g.strokeStyle = 'rgba(221,214,254,.45)';
    g.lineWidth = Math.min(lw, 0.014);
    g.stroke();
    g.restore();
    // ramas
    for (let i = 2; i < pts.length - 2; i += 2) {
      if (rnd() > (stage === 1 ? 0.45 : 0.8)) continue;
      const a = G.ang[k] + (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 0.6);
      const l = 0.1 + rnd() * (stage === 1 ? 0.12 : 0.2);
      g.beginPath();
      g.moveTo(pts[i], pts[i + 1]);
      g.lineTo(pts[i] + Math.cos(a) * l, pts[i + 1] + Math.sin(a) * l);
      g.strokeStyle = 'rgba(2,0,10,.85)';
      g.lineWidth = 0.018;
      g.stroke();
    }
    // etapa 2: el fondo de la grieta ya brilla (metal al rojo)
    if (stage >= 2) {
      cutPath(g, pts);
      g.strokeStyle = 'rgba(255,130,50,.85)';
      g.lineWidth = 0.014;
      g.stroke();
    }
  }
  g.restore();
}

// Casco dañado: chispas en las grietas (y humo en la etapa 2). Una tira para todos, girada hacia
// la primera rotura de cada diseño
const DMG_ANIM = new Map();
export function damageAnim(v, stage) {
  const key = v * 4 + stage;
  let a = DMG_ANIM.get(key);
  if (!a) DMG_ANIM.set(key, (a = { live: `dmg${stage}`, turn: fragGeom(v).ang[0], at: fragGeom(v).o }));
  return a;
}

// Cada fragmento: la brasa de su rotura
export const fragAnim = (v, k) => ({ live: 'ember', at: fragHot(v, k) });
