// Embestidas de la nave contra lo pesado (según la velocidad del choque):
//
// CASCO PESADO — daño acumulado
//   lento   lo empuja (como siempre)
//   rápido  lo agrieta (etapa 1 → 2) y la nave rebota y pierde algo de energía de pulso
//   3.er golpe rápido  se parte en 3 fragmentos recolectables: cada uno es su trozo del
//           casco (art/hulkfrag.js), aparecen donde estaba esa parte y se separan
//
// NÚCLEO INESTABLE — nunca se rompe, se altera
//   lento   lo empuja (como siempre)
//   rápido  la mecha se acorta de golpe un 35 %
//   muy rápido con la mecha en su último tercio  estalla en el acto (daña a la nave si
//           está dentro del radio, como cualquier explosión)
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { TYPES, spawn } from './entities.js';
import { fragGeom, FRAG_N, FRAG_K } from './art/hulkfrag.js';
import { detonate } from './orbital.js';
import { bonus } from './scoring.js';

// Velocidades de acercamiento (u/s). Teclado a tope ≈ 0,7–0,85; un deslizamiento rápido o
// el ratón lejos superan 1 con facilidad; un empujón suave queda por debajo de 0,3.
// knock: velocidad del rebote de la nave (u/s) · el casco agrietado apenas se mueve (player.js)
export const RAM = { hard: 0.55, blast: 0.9, cool: 0.35, energy: 0.12, knock: 1.3, fuseCut: 0.35 };

// Devuelve true si el choque fue fuerte (para el destello del escudo de proa)
export function ramHeavy(G, d, nx, ny, speed, hx, hy) {
  if (speed < RAM.hard || G.t - (d.ramAt ?? -9) < RAM.cool) return false;
  d.ramAt = G.t;
  if (d.type.id === 'hulk') {
    recoil(G, nx, ny, speed);
    d.dmg = (d.dmg ?? 0) + 1;
    if (d.dmg >= 3) breakHulk(G, d, nx, ny, speed);
    else emit('hulkCrack', { x: hx, y: hy, a: Math.atan2(ny, nx), stage: d.dmg, k: Math.min(1, speed) });
    return true;
  }
  if (d.type.fuse && d.state === 'orbit') {
    recoil(G, nx, ny, speed);
    const F = B.unstable.fuse;
    if (speed >= RAM.blast && d.fuse < F / 3) {
      emit('coreJolt', { x: hx, y: hy, a: Math.atan2(ny, nx), blast: true });
      detonate(G, d);
      return true;
    }
    d.fuse = Math.max(0.6, d.fuse - F * RAM.fuseCut);
    d.joltT = G.t;
    emit('coreJolt', { x: hx, y: hy, a: Math.atan2(ny, nx), blast: false });
    return true;
  }
  return false;
}

// La nave rebota hacia atrás (un empujón que dura un instante, más fuerte que su propio
// avance: el contacto se corta) y gasta algo de energía: embestir tiene su costo
function recoil(G, nx, ny, speed) {
  const s = G.sat;
  const k = RAM.knock * Math.min(1.5, Math.max(1, speed));
  s.kx = -nx * k;
  s.ky = -ny * k;
  s.energy = Math.max(0, s.energy - RAM.energy);
}

// El casco se parte: 3 piezas en la posición de su parte, girando con él y separándose
function breakHulk(G, d, nx, ny, speed) {
  const v = d.variant % (TYPES.hulk_frag.designs / FRAG_N);
  const Gm = fragGeom(v);
  const c = Math.cos(d.rot);
  const s = Math.sin(d.rot);
  d.dead = true;
  const pieces = [];
  for (let k = 0; k < FRAG_N; k++) {
    const f = spawn(G, TYPES.hulk_frag, true);
    if (!f) break;
    const [cx, cy] = Gm.cent[k];
    const ox = (cx * c - cy * s) * d.r;
    const oy = (cx * s + cy * c) * d.r;
    const L = Math.hypot(ox, oy) || 1;
    f.variant = v * FRAG_N + k;
    f.r = d.r * FRAG_K;
    f.x = d.x + ox;
    f.y = d.y + oy;
    f.rot = d.rot;
    // se separan hacia fuera desde la rotura + el empujón de la nave
    const out = 0.07 + 0.04 * Math.random();
    f.vx = d.vx + (ox / L) * out + nx * speed * 0.12;
    f.vy = d.vy + (oy / L) * out + ny * speed * 0.12;
    f.vr = (Math.random() - 0.5) * 2.4;
    f.state = 'orbit';
    f.bornT = G.t;
    pieces.push(f);
  }
  const pts = bonus(G, d.type.pts * 0.5);
  emit('hulkBreak', { x: d.x, y: d.y, r: d.r, rot: d.rot, vx: d.vx, vy: d.vy, a: Math.atan2(ny, nx), pts, n: pieces.length });
}
