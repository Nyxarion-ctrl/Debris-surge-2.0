// Restos de la nave al ser destruida: la nave se parte en PEDAZOS REALES de su propio
// diseño (trozos recortados de su sprite) que salen despedidos girando. Cada unidad tiene
// su forma de romperse y su comportamiento: paneles que caen echando humo, píxeles que
// fallan, trozos unidos por arcos, metal al rojo, chatarra pesada en llamas, esquirlas de
// cristal, piezas que escapan como drones, engranajes congelados en el tiempo, restos
// tragados por el vacío y plumas de luz que ascienden.
import { onRebake } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { wreckSprite, modelOf, zigzag } from './ship.js';
import { burst, cloud, shard } from './particles.js';
import { glowDot } from './sprites.js';
import { rand, TAU } from './physics.js';

// Comportamiento por tipo de destrucción
//  n: cortes radiales · rings: anillos de corte (piezas por corte) · v: velocidad
//  spin: giro · drag: frenado · life · edge: color del borde caliente · extra: detalles
const STYLE = {
  breakup: { n: 6, rings: 2, v: 0.22, spin: 4, drag: 1.2, life: 2.2, edge: '#fb923c', smoke: '#475569' },
  glitch: { n: 8, rings: 2, v: 0.26, spin: 2, drag: 2.2, life: 1.3, edge: 'b', pixel: true },
  overload: { n: 7, rings: 2, v: 0.3, spin: 6, drag: 1.6, life: 1.6, edge: 'a', arcs: true },
  solarflare: { n: 9, rings: 2, v: 0.32, spin: 5, drag: 1.4, life: 1.8, edge: 'b', heat: true },
  reactor: { n: 5, rings: 2, v: 0.15, spin: 1.6, drag: 0.8, life: 2.8, edge: '#f97316', smoke: '#44403c', fire: true },
  shatter: { n: 12, rings: 2, v: 0.36, spin: 9, drag: 1.5, life: 1.5, edge: 'prism', sparkle: true },
  scatter: { n: 7, rings: 2, v: 0.2, spin: 3, drag: 0.4, life: 2, edge: 'a', thrust: true },
  rewind: { n: 8, rings: 2, v: 0.28, spin: 5, drag: 5, life: 2.6, edge: 'a', frozen: true },
  collapse: { n: 9, rings: 2, v: 0.5, spin: 7, drag: 1.3, life: 2, edge: 'b', streak: true },
  ascend: { n: 8, rings: 2, v: 0.1, spin: 1.2, drag: 1, life: 2.4, edge: 'a', rise: true },
};

const pieces = [];
let W = null; // { skin, spr, ext, u, style, c, t }

// Trozos del modelo: cortes radiales irregulares × anillos → polígonos en unidades del modelo
function cut(M, st) {
  const E = M.extFull ?? M.ext; // con alas en reposo (Seraph)
  const R = Math.max(E[0], E[1]) * 1.15;
  const out = [];
  const angs = [];
  const a0 = rand(0, TAU);
  for (let i = 0; i < st.n; i++) angs.push(a0 + ((i + rand(-0.3, 0.3)) / st.n) * TAU);
  const radii = [0];
  for (let k = 1; k < st.rings; k++) radii.push(R * (k / st.rings) * rand(0.75, 1.15));
  radii.push(R);
  for (let i = 0; i < st.n; i++) {
    const A = angs[i];
    const Bn = angs[(i + 1) % st.n] + (i === st.n - 1 ? TAU : 0);
    for (let k = 0; k < radii.length - 1; k++) {
      const r0 = radii[k];
      const r1 = radii[k + 1];
      const pts = [];
      // borde interior (o vértice central) → arco exterior con un quiebre (dentado)
      if (r0 === 0) pts.push(0, 0);
      else {
        pts.push(Math.cos(Bn) * r0, Math.sin(Bn) * r0);
        pts.push(Math.cos(A) * r0, Math.sin(A) * r0);
      }
      const mid = (A + Bn) / 2 + rand(-0.12, 0.12);
      const jag = rand(0.85, 1.05);
      pts.push(Math.cos(A) * r1, Math.sin(A) * r1);
      pts.push(Math.cos(mid) * r1 * jag, Math.sin(mid) * r1 * jag);
      pts.push(Math.cos(Bn) * r1, Math.sin(Bn) * r1);
      let cx = 0;
      let cy = 0;
      for (let j = 0; j < pts.length; j += 2) {
        cx += pts[j];
        cy += pts[j + 1];
      }
      cx /= pts.length / 2;
      cy /= pts.length / 2;
      out.push({ pts, cx, cy });
    }
  }
  return out;
}

const PPU = 40; // resolución de los trozos (px por unidad de modelo)
const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) });
// Pre-renderiza cada trozo UNA vez: cuerpo (recorte del sprite), borde de fractura (solo
// donde hay material) y máscara para teñirlo (calor, hollín, vacío).
function bake(p) {
  const { spr, M, st, c } = W;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < p.pts.length; i += 2) {
    x0 = Math.min(x0, p.pts[i]);
    x1 = Math.max(x1, p.pts[i]);
    y0 = Math.min(y0, p.pts[i + 1]);
    y1 = Math.max(y1, p.pts[i + 1]);
  }
  const w = Math.ceil((x1 - x0) * PPU) + 4;
  const h = Math.ceil((y1 - y0) * PPU) + 4;
  p.bx = x0 - p.cx - 2 / PPU; // esquina del lienzo relativa al centro del trozo
  p.by = y0 - p.cy - 2 / PPU;
  p.bw = w / PPU;
  p.bh = h / PPU;
  const shape = (g) => {
    g.beginPath();
    for (let i = 0; i < p.pts.length; i += 2) g.lineTo(p.pts[i], p.pts[i + 1]);
    g.closePath();
  };
  const setup = (g) => g.setTransform(PPU, 0, 0, PPU, (-x0 + 2 / PPU) * PPU, (-y0 + 2 / PPU) * PPU);
  const ex = (M.extFull ?? M.ext)[0];
  const ey = (M.extFull ?? M.ext)[1];
  // cuerpo
  const body = mk(w, h);
  let g = body.getContext('2d');
  setup(g);
  shape(g);
  g.clip();
  g.drawImage(spr, -ex, -ey, ex * 2, ey * 2);
  // borde: trazo del corte, conservado solo sobre el material del trozo
  const edge = mk(w, h);
  g = edge.getContext('2d');
  setup(g);
  shape(g);
  g.strokeStyle = st.edge === 'prism' ? [c.a, c.b, '#a5b4fc', '#ffffff'][(p.seed | 0) % 4] : st.edge === 'a' ? c.a : st.edge === 'b' ? c.b : st.edge;
  g.lineWidth = 0.14;
  g.stroke();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(body, 0, 0);
  // máscara de tinte
  if (st.heat || st.fire || st.streak) {
    const mask = mk(w, h);
    g = mask.getContext('2d');
    g.drawImage(body, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = st.heat ? '#fff7ed' : st.fire ? '#1c0a04' : '#05010d';
    g.fillRect(0, 0, w, h);
    p.mask = mask;
  }
  p.body = body;
  p.edge = edge;
}

// Se llama en el estallido final de la secuencia de destrucción (js/game/shipfx.js)
export function spawnWreck(G, type) {
  const st = STYLE[type] ?? STYLE.breakup;
  const skin = G.skin;
  const M = modelOf(skin);
  const s = G.sat;
  const k = M.scale ?? 1;
  const u = B.sat.r * G.ES * 0.9 * k; // mundo por unidad de modelo
  W = { skin, M, spr: wreckSprite(skin, 64), u, st, c: skin.colors, t: 0, x: s.x, y: s.y };
  pieces.length = 0;
  const cs = Math.cos(s.rot);
  const sn = Math.sin(s.rot);
  for (const p of cut(M, st)) {
    // dirección de salida = desde el centro hacia el trozo (girada con la nave)
    const wx = (p.cx * cs - p.cy * sn) * u;
    const wy = (p.cx * sn + p.cy * cs) * u;
    const L = Math.hypot(wx, wy) || 1e-6;
    const v = st.v * rand(0.55, 1.15) * (st.streak ? 1 : 0.6 + 0.4 * Math.min(1, L / (u * 1.2)));
    pieces.push({
      ...p,
      x: s.x + wx, y: s.y + wy,
      vx: (wx / L) * v + s.vx * 0.3, vy: (wy / L) * v + s.vy * 0.3,
      rot: s.rot, vr: rand(-1, 1) * st.spin,
      life: st.life * rand(0.75, 1.1), max: 0, seed: rand(0, 100), fx: rand(0, 0.3),
    });
  }
  for (const p of pieces) {
    p.max = p.life;
    bake(p);
  }
  // Quantum: los trozos aparecen hundidos en el núcleo y salen disparados (rebote del colapso)
  if (st.streak) for (const p of pieces) { p.x = s.x; p.y = s.y; }
}

export const clearWreck = () => {
  pieces.length = 0;
  W = null;
};

export function updateWreck(dt) {
  if (!W) return;
  const st = W.st;
  W.t += dt;
  const f = Math.exp(-st.drag * dt);
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    p.life -= dt;
    if (p.life <= 0) {
      // Al apagarse, cada trozo deja su último detalle
      if (st.pixel) burst(p.x, p.y, W.c.b, 6, 0.08, 0.004, 0.4);
      else if (st.sparkle) burst(p.x, p.y, '#ffffff', 3, 0.05, 0.004, 0.3);
      else if (st.rise) burst(p.x, p.y, W.c.a, 4, 0.04, 0.006, 0.6);
      pieces.splice(i, 1);
      continue;
    }
    if (st.thrust) {
      // Warden: los trozos se encienden como drones y aceleran en curva
      const a = Math.atan2(p.vy, p.vx) + Math.sin(W.t * 3 + p.seed) * dt * 2;
      const sp = Math.hypot(p.vx, p.vy) + dt * 0.12;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp;
    }
    if (st.rise) {
      p.vy -= dt * 0.05;
      p.vx += Math.sin(W.t * 2 + p.seed) * dt * 0.02;
    }
    if (st.frozen) {
      // Chrono: frenan en seco y flotan con un vaivén de tiempo (avanza y retrocede)
      p.vr *= Math.exp(-3 * dt);
      p.rot += Math.sin(W.t * 4 + p.seed) * dt * 0.6;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= f;
    p.vy *= f;
    p.rot += p.vr * dt;
    // Rastros de cada trozo
    if (st.smoke && Math.random() < dt * (st.fire ? 14 : 6)) {
      cloud(p.x, p.y, -p.vx * 0.2, -p.vy * 0.2, 0.003, st.fire ? 0.02 : 0.014, st.smoke, 0.9, 0.3);
      if (st.fire) burst(p.x, p.y, Math.random() < 0.5 ? '#fb923c' : '#fde68a', 2, 0.05, 0.006, 0.35);
    }
    if (st.heat && Math.random() < dt * 8) burst(p.x, p.y, W.c.b, 1, 0.03, 0.005, 0.5);
    if (st.sparkle && Math.random() < dt * 5) burst(p.x, p.y, Math.random() < 0.5 ? W.c.a : W.c.b, 1, 0.02, 0.004, 0.4);
    if (st.rise && Math.random() < dt * 4) shard(p.x, p.y, 0, -0.02, 0.006, '#fffbeb', 'sliver', 1.2, true);
    // Titan: dos trozos revientan de nuevo a mitad de su vida
    if (st.fire && !p.boom && p.life < p.max * 0.55 && p.seed < 40) {
      p.boom = true;
      burst(p.x, p.y, '#f97316', 12, 0.15, 0.012, 0.5);
      cloud(p.x, p.y, 0, 0, 0.004, 0.03, '#44403c', 1, 0.35);
    }
  }
  if (!pieces.length) W = null;
}

// place(x, y, rot, escala) deja el contexto en coordenadas del modelo en ese punto
export function drawWreck(ctx, place, rt) {
  if (!W || !pieces.length) return;
  const { u, st } = W;
  for (const p of pieces) {
    const k = p.life / p.max; // 1 → 0
    const age = 1 - k;
    let a = Math.min(1, k * 2.2);
    if (st.pixel && Math.sin(rt * 50 + p.seed) > 0.4) a *= 0.3; // fallo de camuflaje
    if (st.rise) a *= 0.6 + 0.4 * k;
    place(p.x, p.y, p.rot, u);
    ctx.globalAlpha = a;
    ctx.drawImage(p.body, p.bx, p.by, p.bw, p.bh);
    if (p.mask) {
      // calor (blanco que se apaga), hollín (se oscurece) o vacío (se vuelve negro)
      if (st.heat) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * Math.max(0, 0.8 - age * 1.6);
      } else ctx.globalAlpha = a * Math.min(st.streak ? 0.8 : 0.55, age * 0.9);
      ctx.drawImage(p.mask, p.bx, p.by, p.bw, p.bh);
      ctx.globalCompositeOperation = 'source-over';
    }
    // borde de fractura incandescente que se enfría
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * Math.max(0, 1 - age * 1.5);
    ctx.drawImage(p.edge, p.bx, p.by, p.bw, p.bh);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
}

// Detalles en coordenadas de mundo (el renderer aplica la transformación de mundo antes)
export function drawWreckWorld(ctx, rt, lw) {
  if (!W || !pieces.length) return;
  const { st, c } = W;
  ctx.globalCompositeOperation = 'lighter';
  if (st.arcs && W.t < 1.1) {
    // Arcos que saltan entre trozos vecinos mientras se separan
    const f = Math.floor(rt * 24);
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      const q = pieces[(i + 3) % pieces.length];
      if ((i + f) % 3) continue;
      if (Math.hypot(p.x - q.x, p.y - q.y) > 0.09) continue; // solo entre trozos cercanos
      ctx.globalAlpha = 0.8 * (1 - W.t / 1.1);
      zigzag(ctx, p.x, p.y, q.x, q.y, i % 2 ? c.a : c.b, lw * 1.4, f + i, 6, 0.3);
    }
  }
  if (st.streak) {
    // Estelas de velocidad de los restos que escupe el colapso
    ctx.lineCap = 'round';
    for (const p of pieces) {
      const k = p.life / p.max;
      ctx.globalAlpha = 0.6 * k;
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.12, p.y - p.vy * 0.12);
      ctx.stroke();
    }
  }
  if (st.thrust) {
    // Cada trozo-dron enciende un pequeño propulsor
    for (const p of pieces) {
      const k = p.life / p.max;
      const L = Math.hypot(p.vx, p.vy) || 1;
      ctx.globalAlpha = 0.9 * k;
      const s = 0.012;
      ctx.drawImage(glowDot(c.b), p.x - (p.vx / L) * 0.008 - s / 2, p.y - (p.vy / L) * 0.008 - s / 2, s, s);
    }
  }
  if (st.frozen) {
    // Esferas de tiempo congelado alrededor de cada trozo
    for (const p of pieces) {
      const k = p.life / p.max;
      ctx.globalAlpha = 0.35 * k;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.014 + 0.004 * Math.sin(rt * 3 + p.seed), 0, TAU);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

onRebake(() => { pieces.length = 0; });
