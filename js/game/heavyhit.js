// Embestidas de la nave contra lo pesado (según la velocidad del choque):
//
// CASCO PESADO — daño acumulado
//   lento   lo empuja (como siempre)
//   rápido  lo agrieta (etapa 1 → 2); la nave rebota y pierde algo de energía de pulso
//   3.er golpe rápido  se parte en 3 fragmentos recolectables (shatter.js)
//
// NÚCLEO INESTABLE — nunca se rompe: entra en estado CRÍTICO
//   lento   lo empuja (como siempre)
//   rápido  la mecha salta a la cuenta crítica (1,6 s): tiembla, se calienta, lanza arcos
//           de energía y pita cada vez más rápido hasta estallar
//   muy rápido  la cuenta crítica es corta (0,7 s), pero la secuencia se ve entera
// (antes un golpe muy rápido lo hacía estallar en el acto, sin secuencia visual)
import { emit } from '../core/events.js';
import { shatterHulk } from './shatter.js';
import { bonus } from './scoring.js';

// Velocidades de acercamiento (u/s). Teclado a tope ≈ 0,7–0,85; un deslizamiento rápido o
// el ratón lejos superan 1 con facilidad; un empujón suave queda por debajo de 0,3.
// knock: velocidad del rebote de la nave (u/s) · el casco agrietado apenas se mueve (player.js)
export const RAM = { hard: 0.55, blast: 0.9, cool: 0.35, energy: 0.12, knock: 1.3 };
// Cuenta crítica del núcleo (s): la mecha natural también la recorre en sus últimos 1,6 s
export const CRIT = { t: 1.6, fast: 0.7 };

// Devuelve true si el choque fue fuerte (para el destello del escudo de proa)
export function ramHeavy(G, d, nx, ny, speed, hx, hy) {
  if (speed < RAM.hard || G.t - (d.ramAt ?? -9) < RAM.cool) return false;
  d.ramAt = G.t;
  d.mine = d.lit = true; // golpe de la nave
  if (d.type.id === 'hulk') {
    recoil(G, nx, ny, speed);
    hitHulk(G, d, hx, hy, Math.atan2(ny, nx), nx, ny, speed);
    return true;
  }
  if (d.type.fuse && d.state === 'orbit') {
    recoil(G, nx, ny, speed);
    jolt(d, speed >= RAM.blast ? CRIT.fast : CRIT.t, hx, hy, Math.atan2(ny, nx));
    return true;
  }
  return false;
}

// ─── RESISTENCIA DEL CASCO ───────────────────────────────────────────────────────
// Un solo punto donde el casco recibe daño, venga de donde venga: embestida fuerte, pulso
// cargado, choque contra el borde del anillo o golpe de otra pieza lanzada. Cada golpe
// resta exactamente 1 (d.dmg: 0 intacto → 1 → 2 agrietado) y hay un respiro de 0,35 s por
// casco: un mismo contacto físico (varios fotogramas, o pulso + choque en el mismo instante)
// nunca cuenta dos veces. Se parte al llegar a type.hits (3), ni antes ni después.
// Los fragmentos son otro tipo (hulk_frag): no heredan esta resistencia.
export const HIT_COOL = 0.35;
export function hitHulk(G, d, x = d.x, y = d.y, a = 0, nx = 0, ny = 0, speed = 0) {
  if (d.dead || d.shattered || d.type.id !== 'hulk') return false;
  if (G.t - (d.hitAt ?? -9) < HIT_COOL) return false;
  d.hitAt = G.t;
  d.dmg = (d.dmg ?? 0) + 1;
  if (d.dmg >= (d.type.hits ?? 3)) {
    shatterHulk(G, d, 'break', nx, ny, speed);
    if (d.mine) bonus(G, d.type.pts); // roto por un choque ajeno: sin puntos
  } else emit('hulkCrack', { x, y, a, stage: d.dmg, k: Math.min(1, speed || 0.6) });
  return true;
}

// Núcleo sacudido (embestida o choque fuerte con otra pieza): salta a la cuenta crítica
export function jolt(d, t, x = d.x, y = d.y, a = 0) {
  if (d.dead || !d.type.fuse) return;
  d.fuse = Math.min(d.fuse, t);
  d.joltK = 1; // destello de la sacudida (se apaga en orbital.js)
  emit('coreJolt', { x, y, a, crit: true });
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
