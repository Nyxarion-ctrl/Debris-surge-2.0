// IMPACTOS SOBRE EL PLANETA — la reacción del planeta cuando algo lo alcanza de verdad.
//
// Se dispara solo con la colisión real (eventos 'impact' y 'burn' de orbital.js, uno por
// pieza): la aproximación (trayectoria y aviso) es cosa de hazardmarks.js. El efecto se
// calcula en el PUNTO DE CONTACTO de la superficie (dirección de la pieza × radio del
// planeta) y lo que ocurre «en el suelo» se recorta al disco del planeta: nada flota fuera
// ni atraviesa el planeta.
//   en la superficie  destello de contacto · onda que recorre la superficie · quemadura
//                     que se enfría poco a poco (2,5 s)
//   hacia fuera       eyecta en abanico según la normal del punto · polvo · y en los grandes
//                     un arco de choque en la atmósfera
// Intensidad por tamaño (pequeño · mediano · grande) y color según lo que choca: roca
// (naranja), tóxico (salpicadura verde apagado), casco (chispas violetas), núcleo (su
// explosión ya es la reacción) y piezas que solo se queman al entrar (destello discreto).
import { on } from '../core/events.js';
import { burst, cloud, shard, ring } from './particles.js';
import { glowDot } from './sprites.js';
import { TAU } from './physics.js';

const HITS = []; // impactos activos (pocos a la vez; se liberan al terminar)
const MAX = 10;
let G = null;

const LOOK = {
  meteor: { hot: '#fb923c', core: '#fff7ed', scorch: '#c2410c', dust: '#78716c', eject: ['#57534e', '#44403c', '#a8a29e'], shape: 'rock' },
  toxic: { hot: '#a3b552', core: '#eef2d0', scorch: '#4d5a1e', dust: '#56662a', eject: ['#6f7f2a', '#a6b552', '#3f3f46'], shape: 'quad' },
  hulk: { hot: '#c4b5fd', core: '#f5f3ff', scorch: '#5b21b6', dust: '#475569', eject: ['#7c3aed', '#64748b', '#a78bfa'], shape: 'plate' },
  unstable: { hot: '#fb7185', core: '#fff1f2', scorch: '#9f1239', dust: '#3f3f46', eject: ['#52525b', '#facc15'], shape: 'hexp' },
  burn: { hot: '#fdba74', core: '#ffffff', scorch: '#9a3412', dust: '#a8a29e', eject: ['#fdba74'], shape: 'sliver' },
};

export function initPlanetHits(game) {
  G = game;
  on('impact', (e) => add(e, LOOK[e.kind] ?? LOOK.meteor, e.kind));
  on('burn', (e) => add(e, LOOK.burn, 'burn'));
}

export function clearPlanetHits() {
  HITS.length = 0;
}

function sizeOf(e, kind) {
  if (kind === 'burn') return 0.35;
  const k = (e.r ?? 0.015) / 0.02; // 0,6 piedra pequeña · 1 mediana · 1,6+ grande
  return Math.max(0.55, Math.min(1.9, k * (e.cls === 'large' ? 1.15 : 1)));
}

function add(e, L, kind) {
  if (!G) return;
  const r0 = Math.hypot(e.x, e.y) || 1;
  const nx = e.x / r0;
  const ny = e.y / r0;
  const PR = G.planetR;
  const cx = nx * PR;
  const cy = ny * PR;
  const s = sizeOf(e, kind);
  if (HITS.length >= MAX) HITS.shift();
  HITS.push({ cx, cy, nx, ny, s, L, t: 0, dur: kind === 'burn' ? 0.8 : 2.5, big: s >= 1.3, kind });
  if (kind === 'unstable') return; // su explosión ya es la reacción completa
  // hacia fuera: eyecta en abanico alrededor de la normal y polvo sobre el punto
  const n = kind === 'burn' ? 3 : Math.round(3 + s * 3);
  const base = Math.atan2(ny, nx);
  for (let i = 0; i < n; i++) {
    const a = base + (Math.random() - 0.5) * 2.1;
    const v = (0.12 + Math.random() * 0.22) * (0.7 + s * 0.4);
    shard(cx, cy, Math.cos(a) * v, Math.sin(a) * v, 0.0028 + 0.002 * s, L.eject[i % L.eject.length], L.shape, 0.7 + s * 0.3, false);
  }
  burst(cx, cy, L.hot, Math.round(4 + s * 6), 0.18 + s * 0.1, 0.006 + 0.003 * s, 0.45, nx * 0.08, ny * 0.08);
  if (kind !== 'burn') cloud(cx + nx * 0.01, cy + ny * 0.01, nx * 0.03, ny * 0.03, 0.01, 0.025 + 0.025 * s, L.dust, 1 + s * 0.4, 0.3);
  if (s >= 1.3) ring(cx, cy, L.hot, 0.01, 0.2 * s, 0.5, 0.006);
}

export function tickPlanetHits(dt) {
  for (let i = HITS.length - 1; i >= 0; i--) if ((HITS[i].t += dt) >= HITS[i].dur) HITS.splice(i, 1);
}

// Coordenadas del mundo (planeta en 0,0). Después de dibujar el planeta.
export function drawPlanetHits(ctx, lw) {
  if (!HITS.length || !G) return;
  const PR = G.planetR;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, PR, 0, TAU);
  ctx.clip(); // todo lo que pasa «en el suelo» queda dentro del disco del planeta
  ctx.globalCompositeOperation = 'lighter';
  for (const h of HITS) {
    const { cx, cy, s, L, t } = h;
    // quemadura que se enfría (se queda en la superficie)
    const cool = Math.max(0, 1 - t / h.dur);
    const sr = PR * (0.16 + 0.14 * s);
    ctx.globalAlpha = 0.55 * cool * cool;
    ctx.drawImage(glowDot(L.scorch), cx - sr, cy - sr, sr * 2, sr * 2);
    // destello de contacto (primer cuarto de segundo)
    if (t < 0.35) {
      const f = 1 - t / 0.35;
      const fr = PR * (0.2 + 0.3 * s) * (0.7 + 0.5 * (1 - f));
      ctx.globalAlpha = f;
      ctx.drawImage(glowDot(L.core), cx - fr, cy - fr, fr * 2, fr * 2);
      ctx.globalAlpha = f * 0.8;
      ctx.drawImage(glowDot(L.hot), cx - fr * 1.6, cy - fr * 1.6, fr * 3.2, fr * 3.2);
    }
    // onda que recorre la superficie desde el punto de contacto
    const wt = 0.8;
    if (t < wt && h.kind !== 'burn') {
      const k = t / wt;
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.strokeStyle = L.hot;
      ctx.lineWidth = lw * (1.2 + 1.5 * s) * (1 - k * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, PR * (0.08 + k * (0.55 + 0.45 * s)), 0, TAU);
      ctx.stroke();
      if (h.big) {
        ctx.globalAlpha = (1 - k) * 0.4;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(cx, cy, PR * (0.05 + k * 0.6 * s), 0, TAU);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  // fuera del disco: arco de choque en la atmósfera de los impactos grandes
  ctx.globalCompositeOperation = 'lighter';
  for (const h of HITS) {
    if (!h.big || h.t > 0.5) continue;
    const k = h.t / 0.5;
    const a = Math.atan2(h.ny, h.nx);
    ctx.globalAlpha = (1 - k) * 0.7;
    ctx.strokeStyle = h.L.core;
    ctx.lineWidth = lw * 2;
    ctx.beginPath();
    ctx.arc(0, 0, PR * (1.04 + k * 0.25), a - 0.5 - k * 0.3, a + 0.5 + k * 0.3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
