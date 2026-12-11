// Comportamiento y vida propia de los peligros: tamaños de meteoro, meteoros especiales y
// emisiones de los tóxicos. Se engancha sin tocar el núcleo: spawn llama a initHazard,
// launch marca quién golpeó (d.hitBy) y el resto lo hace este módulo con sus eventos.
//
// METEOROS por clase (cada una con identidad propia, no una copia escalada):
//   small  pequeño y rápido · punta incandescente, estela larga y fina, zigzag nervioso
//   medium el diseño tal cual
//   large  grande y pesado · lento, borde fundido que gotea brasas, humo, casi sin desvío
// ESPECIALES (~22% desde la oleada 5, con aviso sutil antes de romperse):
//   volatile  núcleo que late rojo · al golpearlo se arma y estalla en una onda expansiva
//   shrapnel  púas de metal · al romperse dispara esquirlas peligrosas hacia dentro
//   splitter  grietas que brillan · se parte en fragmentos (un misil o explosión lo pulveriza)
//   energy    vetas cian · con el pulso recarga energía; con proyectiles descarga un arco
import { BALANCE as B } from '../config/balance.js';
import { emit, on } from '../core/events.js';
import { burst, ring, cloud } from './particles.js';
import { glowDot } from './sprites.js';
import { rand, TAU, radialImpulse } from './physics.js';
import { launch } from './orbital.js';
import { onDestroy, damage, newChain } from './scoring.js';
import { spawn, TYPES } from './entities.js';
import { setSpeed, clampSpeed, METEOR_CLASS } from '../config/speeds.js';

let G = null;
const SHARDS = []; // esquirlas peligrosas de los meteoros 'shrapnel'
const ARCS = []; // arcos de descarga de los meteoros 'energy'

const CLASSES = {
  small: { r: 0.72, mass: 0.45, speed: 1.35, spin: 1.8, wob: [0.012, 2.6] },
  medium: { r: 1, mass: 1, speed: 1, spin: 1, wob: [0.006, 1.6] },
  large: { r: 1.42, mass: 2.4, speed: 0.74, spin: 0.55, wob: [0.002, 0.9] },
};
const SPECIALS = [['volatile', 1], ['shrapnel', 0.8], ['splitter', 1], ['energy', 0.9]];

export function initHazardFx(game) {
  G = game;
  on('expel', (e) => e.d && destroyed(e.d, true));
}
export function clearHazardFx() {
  SHARDS.length = 0;
  ARCS.length = 0;
}

function pick(list) {
  let t = 0;
  for (const [, w] of list) t += w;
  let r = Math.random() * t;
  for (const [k, w] of list) if ((r -= w) <= 0) return k;
  return list[0][0];
}

// Al crear una pieza: clase de tamaño, especial y parámetros de movimiento
export function initHazard(game, d, inRing) {
  G = game;
  d.cls = d.special = null;
  d.wo = d.flash = d.armT = d.leakT = d.awake = 0;
  d.hitNew = d.detonated = d.spent = d.fragment = false;
  d.hitBy = '';
  if (d.type.group === 'toxic') {
    d.leakT = rand(0.2, 1);
    return;
  }
  if (d.type.group !== 'meteor' || d.fragment) return;
  const roll = Math.random();
  const big = d.type.r >= 0.024; // bólidos y binarios ya son grandes por diseño
  d.cls = d.type.r <= 0.014 ? 'small' : big ? (roll < 0.5 ? 'large' : 'medium') : roll < 0.3 ? 'small' : roll < 0.78 ? 'medium' : 'large';
  const c = CLASSES[d.cls];
  d.r *= c.r;
  d.mass *= c.mass;
  d.vr *= c.spin * rand(0.8, 1.2);
  d.wob = [c.wob[0] * rand(0.7, 1.3), c.wob[1] * rand(0.8, 1.25), rand(0, TAU)];
  if (!inRing && d.ballistic) {
    // ajuste suave por tamaño, siempre dentro de los límites de los meteoros (config/speeds.js)
    setSpeed(d, clampSpeed(Math.hypot(d.vx, d.vy) * METEOR_CLASS[d.cls], d.type));
  }
  if (G.wave?.n >= 5 && Math.random() < 0.22) {
    const list = d.cls === 'small' ? SPECIALS.filter(([k]) => k !== 'splitter') : SPECIALS;
    d.special = pick(list);
  }
}

// ─── Simulación ─────────────────────────────────────────────────────────────────────
export function updateHazardFx(dt) {
  if (!G) return;
  const t = G.t;
  for (const d of G.debris) {
    if (d.dead || !d.type) continue;
    if (d.flash > 0) d.flash -= dt;
    if (d.awake > 0) d.awake += dt;
    // golpe recibido: reacción según el tipo
    if (d.hitNew) {
      d.hitNew = false;
      hitReaction(d);
    }
    if (d.cls && d.ballistic && d.wob) {
      // zigzag controlado: la velocidad perpendicular oscila y su integral está acotada
      const L = Math.hypot(d.vx, d.vy) || 1;
      const px = -d.vy / L;
      const py = d.vx / L;
      const [A, w, ph] = d.wob;
      const off = A * w * Math.cos(t * w + ph);
      d.vx += px * (off - d.wo);
      d.vy += py * (off - d.wo);
      d.wo = off;
      // el grande suelta brasas y humo; el pequeño chispas finas (en calidad Ligera, menos)
      const fx = G.quality === 'low' ? 0.35 : 1;
      if (d.cls === 'large' && Math.random() < dt * 4 * fx) burst(d.x, d.y, '#fb923c', 1, 0.03, d.r * 0.25, 0.5, -d.vx * 0.3, -d.vy * 0.3);
      if (d.cls === 'large' && fx === 1 && Math.random() < dt * 1.2) cloud(d.x, d.y, -d.vx * 0.15, -d.vy * 0.15, d.r * 0.3, d.r * 1.4, '#57534e', 0.9, 0.18);
      if (d.cls === 'small' && Math.random() < dt * 3 * fx) burst(d.x, d.y, '#fde68a', 1, 0.02, d.r * 0.2, 0.25, -d.vx * 0.4, -d.vy * 0.4);
    }
    // tóxicos: fugas de gas periódicas mientras vuelan (más si están dañados)
    if (d.type.group === 'toxic' && d.state !== 'expelled' && (d.leakT -= dt * (d.awake ? 2.5 : 1)) <= 0) {
      d.leakT = rand(0.7, 1.4) * (G.quality === 'low' ? 2 : 1);
      const a = d.rot + rand(0, TAU);
      cloud(d.x + Math.cos(a) * d.r * 0.6, d.y + Math.sin(a) * d.r * 0.6, Math.cos(a) * 0.012 + d.vx * 0.4, Math.sin(a) * 0.012 + d.vy * 0.4, d.r * 0.2, d.r * 1.3, TOXIC[d.type.id]?.gas ?? '#84cc16', 1, 0.16);
    }
    // volátil armado: cuenta atrás y estalla donde esté
    if (d.armT > 0 && (d.armT -= dt) <= 0 && !d.dead && d.state !== 'absorbing') detonate(d);
  }
  // esquirlas peligrosas
  const s = G.sat;
  const sr = B.sat.r * G.ES * 0.8;
  for (const p of SHARDS) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (G.phase === 'playing' && Math.hypot(p.x - s.x, p.y - s.y) < sr + 0.004) {
      p.life = 0;
      burst(p.x, p.y, '#fde68a', 5, 0.2, 0.005, 0.3);
      damage(G, s.x, s.y);
    }
  }
  if (SHARDS.length) for (let i = SHARDS.length - 1; i >= 0; i--) if (SHARDS[i].life <= 0) SHARDS.splice(i, 1);
  for (const a of ARCS) a.t += dt;
  if (ARCS.length) for (let i = ARCS.length - 1; i >= 0; i--) if (ARCS[i].t > 0.35) ARCS.splice(i, 1);
}

function hitReaction(d) {
  if (d.hitBy === 'overload') return;
  d.flash = 0.15;
  if (d.type.group === 'toxic') {
    // perforado: chorro de gas y gotas en la dirección del golpe
    const g = TOXIC[d.type.id] ?? TOXIC.t_drum;
    d.awake = d.awake || 0.001;
    cloud(d.x, d.y, d.vx * 0.2, d.vy * 0.2, d.r * 0.4, d.r * 2.2, g.gas, 0.9, 0.3);
    burst(d.x, d.y, g.drop, 5, 0.12, d.r * 0.2, 0.5);
    emit('hz', { k: 'leak', x: d.x, id: d.type.id });
  } else if (d.type.group === 'meteor') {
    cloud(d.x, d.y, d.vx * 0.1, d.vy * 0.1, d.r * 0.3, d.r * 1.5, '#78716c', 0.6, 0.22);
    if (d.special) {
      if (!d.awake) emit('hz', { k: 'arm', x: d.x, sp: d.special });
      d.awake = d.awake || 0.001;
      if (d.special === 'volatile' && !d.armT) d.armT = d.hitBy === 'tracer' ? 0.05 : 0.55; // el cañón lo detona al instante
    }
  }
}

// Onda expansiva del volátil: lanza lo cercano (carambolas) y daña si la nave está encima
function detonate(d) {
  if (d.detonated) return;
  d.detonated = true;
  const R = 0.14 + d.r * 2;
  const id = d.chain || newChain(G);
  for (const o of G.debris) {
    if (o === d || o.dead || o.state !== 'orbit') continue;
    if (radialImpulse(o, d.x, d.y, R, 0.45) > 0) launch(o, id, 'blast');
  }
  burst(d.x, d.y, '#ffffff', 1, 0.001, R * 0.5, 0.15);
  burst(d.x, d.y, '#ef4444', 14, 0.35, 0.01, 0.5);
  burst(d.x, d.y, '#fdba74', 8, 0.5, 0.006, 0.4);
  ring(d.x, d.y, '#fca5a5', 0.01, R * 2.4, 0.45, 0.008);
  ring(d.x, d.y, '#fff7ed', 0.01, R * 1.6, 0.3, 0.004);
  cloud(d.x, d.y, 0, 0, 0.01, R * 0.6, '#7f1d1d', 0.9, 0.3);
  emit('hz', { k: 'volatile', x: d.x });
  emit('hzShake', 0.35);
  const s = G.sat;
  if (G.phase === 'playing' && Math.hypot(s.x - d.x, s.y - d.y) < R * 0.45) damage(G, s.x, s.y);
  if (d.state === 'orbit' && !d.dead) onDestroy(G, d);
}

// Destrucción (expulsada en el borde o desintegrada): la reacción del especial
function destroyed(d) {
  if (!d.special || d.spent) return;
  d.spent = true;
  const by = d.hitBy;
  switch (d.special) {
    case 'volatile':
      detonate(d);
      break;
    case 'shrapnel': {
      // abanico de esquirlas hacia dentro: avisan con un destello antes de salir
      const base = Math.atan2(-d.y, -d.x);
      for (let i = 0; i < 5; i++) {
        const a = base + (i - 2) * 0.32 + rand(-0.08, 0.08);
        SHARDS.push({ x: d.x, y: d.y, vx: Math.cos(a) * 0.32, vy: Math.sin(a) * 0.32, a, life: 1.5 });
      }
      burst(d.x, d.y, '#e2e8f0', 8, 0.3, 0.005, 0.4);
      emit('hz', { k: 'shrapnel', x: d.x });
      break;
    }
    case 'splitter':
      if (by === 'missile' || by === 'blast' || by === 'ability') {
        // pulverizado: solo polvo y una lluvia de chispas
        cloud(d.x, d.y, 0, 0, 0.01, d.r * 3, '#a8a29e', 1, 0.35);
        burst(d.x, d.y, '#fde68a', 12, 0.3, 0.005, 0.5);
        emit('hz', { k: 'pulverize', x: d.x });
      } else split(d);
      break;
    case 'energy':
      if (by === 'pulse' || by === 'ram') {
        G.sat.energy = Math.min(1, (G.sat.energy ?? 0) + 0.35);
        ARCS.push({ pts: zig(d.x, d.y, G.sat.x, G.sat.y), t: 0, c: '#67e8f9' });
        ring(G.sat.x, G.sat.y, '#67e8f9', 0.01, 0.12, 0.4, 0.005);
        emit('hz', { k: 'energy', x: d.x, gain: true });
      } else {
        // descarga: arco a las dos piezas más cercanas, que salen lanzadas
        const near = G.debris.filter((o) => o !== d && !o.dead && o.state === 'orbit').sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y)).slice(0, 2);
        const id = newChain(G);
        for (const o of near) {
          if (Math.hypot(o.x - d.x, o.y - d.y) > 0.45) continue;
          ARCS.push({ pts: zig(d.x, d.y, o.x, o.y), t: 0, c: '#a5f3fc' });
          radialImpulse(o, d.x, d.y, 0.6, 0.35);
          launch(o, id, 'arc');
        }
        emit('hz', { k: 'energy', x: d.x, gain: false });
      }
      ring(d.x, d.y, '#22d3ee', 0.01, 0.3, 0.45, 0.006);
      burst(d.x, d.y, '#a5f3fc', 12, 0.3, 0.006, 0.5);
      break;
  }
}

function zig(x0, y0, x1, y1) {
  const pts = [x0, y0];
  const n = 7;
  const L = Math.hypot(x1 - x0, y1 - y0) || 1;
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const j = rand(-0.12, 0.12) * L * 0.25;
    pts.push(x0 + (x1 - x0) * k - ((y1 - y0) / L) * j, y0 + (y1 - y0) * k + ((x1 - x0) / L) * j);
  }
  pts.push(x1, y1);
  return pts;
}

// Fragmentos: 2-3 pedruscos pequeños que vuelven hacia el planeta despacio (hay que
// desviarlos otra vez; cada uno puntúa)
function split(d) {
  const n = d.cls === 'large' ? 3 : 2;
  const r0 = Math.hypot(d.x, d.y);
  const ux = d.x / r0;
  const uy = d.y / r0;
  for (let i = 0; i < n; i++) {
    const f = spawn(G, TYPES.h_pebble, true);
    if (!f) break;
    f.fragment = true;
    f.cls = 'small';
    f.special = null;
    f.r = TYPES.h_pebble.r * G.ES * 0.65;
    f.mass *= 0.4;
    const a = Math.atan2(-uy, -ux) + (i - (n - 1) / 2) * 0.35;
    const R = B.geo.escape * 0.96;
    f.x = ux * R - uy * (i - 1) * 0.02;
    f.y = uy * R + ux * (i - 1) * 0.02;
    const v = B.spawn.meteorSpeed * 0.55;
    f.vx = Math.cos(a) * v;
    f.vy = Math.sin(a) * v;
    f.ballistic = true;
    f.state = 'orbit';
    f.wob = [0.006, 2.2, rand(0, TAU)];
    f.wo = 0;
  }
  burst(d.x, d.y, '#fb923c', 10, 0.25, 0.007, 0.5);
  emit('hz', { k: 'split', x: d.x });
}

// ─── Tóxicos: material, gas y gotas por diseño ───────────────────────────────────────
const TOXIC = {
  t_biobag: { gas: '#84cc16', drop: '#bef264' },
  t_canister: { gas: '#d9f99d', drop: '#f1f5f9', jet: true },
  t_drum: { gas: '#65a30d', drop: '#a3e635' },
  t_nano: { gas: '#78716c', drop: '#d6d3d1', motes: true },
  t_coolant: { gas: '#99f6e4', drop: '#ccfbf1', frost: true },
  t_sludge: { gas: '#4d7c0f', drop: '#a3e635', goo: true },
  t_rtg: { gas: '#a16207', drop: '#fde047', rad: true },
  t_rod: { gas: '#0f766e', drop: '#5eead4', rad: true },
};
export const toxicLook = (id) => TOXIC[id];

// ─── Dibujo (mundo) ─────────────────────────────────────────────────────────────────
export function drawHazardFx(ctx, rt, lw) {
  if (!G) return;
  ctx.globalCompositeOperation = 'lighter';
  for (const d of G.debris) {
    if (d.dead || d.state === 'absorbing' || !d.type) continue;
    const a = d.state === 'expelled' ? 0.5 : 1;
    // destello de impacto (cualquier pieza)
    if (d.flash > 0) {
      ctx.globalAlpha = Math.min(1, d.flash * 7) * 0.8;
      ctx.drawImage(glowDot('#fff7ed'), d.x - d.r * 1.4, d.y - d.r * 1.4, d.r * 2.8, d.r * 2.8);
    }
    if (d.cls) drawMeteorFx(ctx, d, rt, lw, a);
    else if (d.type.group === 'toxic') drawToxicFx(ctx, d, rt, lw, a);
  }
  // esquirlas peligrosas: púa incandescente con estela
  ctx.lineCap = 'round';
  for (const p of SHARDS) {
    const f = Math.min(1, p.life * 2);
    ctx.globalAlpha = f;
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = lw * 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.drawImage(glowDot('#fb923c'), p.x - 0.007, p.y - 0.007, 0.014, 0.014);
  }
  for (const arc of ARCS) {
    ctx.globalAlpha = 1 - arc.t / 0.35;
    ctx.strokeStyle = arc.c;
    ctx.lineWidth = lw * 1.8;
    ctx.beginPath();
    for (let i = 0; i < arc.pts.length; i += 2) ctx.lineTo(arc.pts[i], arc.pts[i + 1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawMeteorFx(ctx, d, rt, lw, a) {
  const r = d.r;
  const sd = d.seed * 10;
  // identidad por tamaño
  if (d.cls === 'small' && d.ballistic) {
    // punta al rojo blanco en el frente de avance
    const L = Math.hypot(d.vx, d.vy) || 1;
    ctx.globalAlpha = a * (0.7 + 0.3 * Math.sin(rt * 30 + sd));
    ctx.drawImage(glowDot('#fff7ed'), d.x + (d.vx / L) * r * 0.5 - r * 0.8, d.y + (d.vy / L) * r * 0.5 - r * 0.8, r * 1.6, r * 1.6);
  } else if (d.cls === 'large') {
    // borde fundido que respira (trazo fino: barato aunque haya muchos)
    ctx.globalAlpha = a * (0.35 + 0.2 * Math.sin(rt * 2.2 + sd));
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = lw * 1.4;
    ctx.beginPath();
    ctx.arc(d.x, d.y, r * 0.92, d.rot, d.rot + 2.4);
    ctx.stroke();
  }
  if (!d.special) return;
  const wake = d.awake ? Math.min(1, d.awake * 3) : 0;
  const rot = d.rot;
  switch (d.special) {
    case 'volatile': {
      // núcleo que late como un corazón (más rápido armado)
      const hz = d.armT > 0 ? 14 : 1.6;
      const k = Math.max(0, Math.sin(rt * hz * TAU * 0.5 + sd)) ** 3;
      ctx.globalAlpha = a * (0.35 + 0.55 * k + wake * 0.3);
      const s = r * (0.7 + k * 0.35 + wake * 0.5);
      ctx.drawImage(glowDot('#ef4444'), d.x - s, d.y - s, s * 2, s * 2);
      break;
    }
    case 'shrapnel': {
      // púas metálicas que giran con la roca
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 5; i++) {
        const q = rot + (i / 5) * TAU;
        const c = Math.cos(q);
        const s = Math.sin(q);
        ctx.beginPath();
        ctx.moveTo(d.x + c * r * 0.75 - s * r * 0.12, d.y + s * r * 0.75 + c * r * 0.12);
        ctx.lineTo(d.x + c * r * (1.35 + wake * 0.2), d.y + s * r * (1.35 + wake * 0.2));
        ctx.lineTo(d.x + c * r * 0.75 + s * r * 0.12, d.y + s * r * 0.75 - c * r * 0.12);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      if (wake) {
        ctx.globalAlpha = a * wake * (0.5 + 0.5 * Math.sin(rt * 20));
        ctx.drawImage(glowDot('#fde68a'), d.x - r, d.y - r, r * 2, r * 2);
      }
      break;
    }
    case 'splitter': {
      // grietas que brillan y se abren al golpearlo
      ctx.globalAlpha = a * (0.55 + 0.25 * Math.sin(rt * 3 + sd) + wake * 0.3);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = lw * (1.1 + wake);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const q = rot + i * 2.1 + d.seed;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + Math.cos(q) * r * 0.5, d.y + Math.sin(q) * r * 0.5);
        ctx.lineTo(d.x + Math.cos(q + 0.4) * r * 0.9, d.y + Math.sin(q + 0.4) * r * 0.9);
      }
      ctx.stroke();
      break;
    }
    case 'energy': {
      // vetas cian que titilan
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = lw * 1.1;
      for (let i = 0; i < 3; i++) {
        const fl = Math.sin(rt * (5 + i * 2.3) + sd + i);
        if (fl < -0.2 && !wake) continue;
        ctx.globalAlpha = a * (0.4 + 0.5 * Math.max(0, fl) + wake * 0.4);
        const q = rot + i * 2.09;
        ctx.beginPath();
        ctx.moveTo(d.x + Math.cos(q) * r * 0.2, d.y + Math.sin(q) * r * 0.2);
        ctx.quadraticCurveTo(d.x + Math.cos(q + 0.6) * r * 0.6, d.y + Math.sin(q + 0.6) * r * 0.6, d.x + Math.cos(q + 0.2) * r * 0.85, d.y + Math.sin(q + 0.2) * r * 0.85);
        ctx.stroke();
      }
      ctx.globalAlpha = a * (0.25 + wake * 0.5);
      ctx.drawImage(glowDot('#22d3ee'), d.x - r * 0.8, d.y - r * 0.8, r * 1.6, r * 1.6);
      break;
    }
  }
}

function drawToxicFx(ctx, d, rt, lw, a) {
  const g = TOXIC[d.type.id];
  if (!g) return;
  const r = d.r;
  const sd = d.seed * 10;
  const dmg = d.awake ? 1 : 0;
  if (g.motes) {
    // enjambre de nanitos orbitando
    for (let i = 0; i < 5; i++) {
      const q = rt * (1.4 + i * 0.3) + i * 1.3 + sd;
      const R = r * (1.25 + 0.2 * Math.sin(rt * 2 + i));
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = '#e7e5e4';
      ctx.fillRect(d.x + Math.cos(q) * R - r * 0.06, d.y + Math.sin(q) * R - r * 0.06, r * 0.12, r * 0.12);
    }
  }
  if (g.rad) {
    // anillo de radiación que se expande cada pocos segundos
    const k = (rt * 0.6 + d.seed) % 1;
    ctx.globalAlpha = a * (1 - k) * 0.45;
    ctx.strokeStyle = g.drop;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(d.x, d.y, r * (1 + k * 1.4), 0, TAU);
    ctx.stroke();
  }
  if (g.frost) {
    // destellos de escarcha
    const k = Math.max(0, Math.sin(rt * 3.3 + sd));
    if (k > 0.3) {
      ctx.globalAlpha = a * k * k * 0.8;
      const q = d.rot + sd;
      ctx.drawImage(glowDot('#f0fdfa'), d.x + Math.cos(q) * r * 0.6 - r * 0.2, d.y + Math.sin(q) * r * 0.6 - r * 0.2, r * 0.4, r * 0.4);
    }
  }
  if (g.jet && (dmg || Math.sin(rt * 1.7 + sd) > 0.85)) {
    // chorro de presión por la válvula
    const q = d.rot + 0.35;
    ctx.globalAlpha = a * 0.6;
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = lw * 1.4;
    ctx.beginPath();
    ctx.moveTo(d.x + Math.cos(q) * r * 0.9, d.y + Math.sin(q) * r * 0.9);
    ctx.lineTo(d.x + Math.cos(q) * r * (1.6 + 0.3 * Math.sin(rt * 40)), d.y + Math.sin(q) * r * (1.6 + 0.3 * Math.sin(rt * 40)));
    ctx.stroke();
  }
  if (g.goo || dmg) {
    // gotas que se desprenden y se quedan atrás
    for (let i = 0; i < (dmg ? 3 : 2); i++) {
      const k = (rt * 0.7 + i / 3 + d.seed) % 1;
      const q = sd + i * 2.2;
      const R = r * (0.8 + k * 1.2);
      ctx.globalAlpha = a * (1 - k) * 0.85;
      ctx.fillStyle = g.drop;
      ctx.beginPath();
      ctx.arc(d.x + Math.cos(q) * R, d.y + Math.sin(q) * R, r * 0.09, 0, TAU);
      ctx.fill();
    }
  }
}
