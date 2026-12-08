// Tipos de debris, peligros y power-ups (datos) + creación/limpieza con pool.
import { BALANCE as B } from '../config/balance.js';
import { createPool, swapRemove } from '../core/pool.js';
import { rand, pickWeighted, TAU } from './physics.js';

// absorb: el campo lo recoge · heavy: rebota y daña si cae al planeta · hazard: daña al tocar.
export const TYPES = {
  scrap: { id: 'scrap', r: 0.011, mass: 0.6, pts: 10, weight: 46, absorb: true, color: '#cbd5e1' },
  panel: { id: 'panel', r: 0.015, mass: 1, pts: 20, weight: 30, absorb: true, color: '#67e8f9' },
  core: { id: 'core', r: 0.014, mass: 1, pts: 60, weight: 7, absorb: true, color: '#fbbf24', minWave: 2 },
  hulk: { id: 'hulk', r: 0.03, mass: 2.2, pts: 90, weight: 13, heavy: true, color: '#a78bfa', minWave: 2 },
  toxic: { id: 'toxic', r: 0.019, mass: 1.4, pts: 120, weight: 7, hazard: true, color: '#a3e635', minWave: 3 },
  meteor: { id: 'meteor', r: 0.024, mass: 1.8, pts: 150, weight: 5, hazard: true, ballistic: true, color: '#fb923c', minWave: 4 },
  unstable: { id: 'unstable', r: 0.02, mass: 1.3, pts: 110, weight: 4, heavy: true, fuse: true, color: '#f43f5e', minWave: 5 },
  pu_field: { id: 'pu_field', r: 0.016, mass: 0.8, pts: 30, weight: 1.2, absorb: true, pu: 'field', color: '#22d3ee', minWave: 2 },
  pu_shield: { id: 'pu_shield', r: 0.016, mass: 0.8, pts: 30, weight: 1, absorb: true, pu: 'shield', color: '#34d399', minWave: 2 },
  pu_over: { id: 'pu_over', r: 0.016, mass: 0.8, pts: 30, weight: 1, absorb: true, pu: 'overcharge', color: '#fde047', minWave: 3 },
  pu_slow: { id: 'pu_slow', r: 0.016, mass: 0.8, pts: 30, weight: 1, absorb: true, pu: 'slow', color: '#c084fc', minWave: 3 },
};

export const POWERUPS = {
  field: { mods: { field: 1.8 }, dur: 8 },
  shield: { mods: { shield: 1 }, dur: 20 },
  overcharge: { mods: { freePulse: 1 }, dur: 6 },
  slow: { mods: { time: 0.5 }, dur: 5 },
};

export const VARIANTS = 4;
const LIST = Object.values(TYPES);
const AMBIENT = [TYPES.scrap, TYPES.scrap, TYPES.panel, TYPES.core, TYPES.hulk];

function reset(d) {
  d.type = null;
  d.x = d.y = d.vx = d.vy = d.r = d.rot = d.vr = 0;
  d.mass = 1;
  d.state = '';
  d.pushT = d.chain = d.dist = d.at = d.sx = d.sy = d.fuse = d.variant = 0;
  d.ballistic = d.held = d.noScore = d.dead = false;
  return d;
}

const pool = createPool(() => reset({}), reset, 60);

export function spawn(G, type, inRing = false) {
  if (G.debris.length >= G.limits.debris) return null;
  const d = pool.acquire();
  d.type = type;
  d.r = type.r;
  d.mass = type.mass;
  d.variant = (Math.random() * VARIANTS) | 0;
  d.rot = rand(0, TAU);
  d.vr = rand(-1.2, 1.2) / type.mass;
  d.fuse = type.fuse ? B.unstable.fuse : 0;

  const a = rand(0, TAU);
  const ca = Math.cos(a);
  const sa = Math.sin(a);

  if (inRing) {
    const r = rand(B.geo.ringIn * 1.15, B.geo.ringOut * 0.95);
    const v = B.orbit.speed * Math.sqrt(B.geo.ringIn / r);
    d.x = ca * r;
    d.y = sa * r;
    d.vx = -sa * v;
    d.vy = ca * v;
    d.state = 'orbit';
  } else {
    const R = G.viewR + 0.06;
    d.x = ca * R;
    d.y = sa * R;
    d.state = 'incoming';
    if (type.ballistic) {
      // Apunta al planeta con un pequeño desvío: hay que desviarlo antes del impacto.
      const off = rand(-0.05, 0.05);
      const dx = -sa * off - d.x;
      const dy = ca * off - d.y;
      const L = Math.hypot(dx, dy);
      d.vx = (dx / L) * B.spawn.meteorSpeed;
      d.vy = (dy / L) * B.spawn.meteorSpeed;
      d.ballistic = true;
    } else {
      const v = B.spawn.speed + rand(-1, 1) * B.spawn.speedJitter;
      const tv = B.spawn.tangential * rand(0.6, 1.2);
      d.vx = -ca * v - sa * tv;
      d.vy = -sa * v + ca * tv;
    }
  }
  G.debris.push(d);
  return d;
}

export function pickType(G, surge = false) {
  const n = G.wave.n;
  const hz = G.modeCfg.hazardMul * (surge ? 1.3 : 1);
  return pickWeighted(LIST, (t) => ((t.minWave ?? 1) > n ? 0 : t.weight * (t.hazard || t.heavy ? hz : 1)));
}

// Debris decorativo orbitando en el menú y en game over.
export function ensureAmbient(G) {
  if (G.debris.length < B.ambient) spawn(G, AMBIENT[(Math.random() * AMBIENT.length) | 0], true);
}

export function sweep(G) {
  const arr = G.debris;
  for (let i = arr.length - 1; i >= 0; i--) {
    if (!arr[i].dead) continue;
    pool.release(arr[i]);
    swapRemove(arr, i);
  }
}

export function clearAll(G) {
  for (const d of G.debris) pool.release(d);
  G.debris.length = 0;
}
