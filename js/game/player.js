// Satélite del jugador: movimiento, campo de absorción, contacto, pulso y habilidad de skin.
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { clamp, radialImpulse, attract, damp } from './physics.js';
import { mod, hasMod, addMod } from './modifiers.js';
import { onAbsorb, damage, newChain } from './scoring.js';
import { launch } from './orbital.js';

const S = B.sat;
const F = B.field;
const P = B.pulse;
const ABSORB_T = 0.14;

export function updatePlayer(G, inp, dt) {
  const s = G.sat;
  move(G, inp, dt);
  if (s.invuln > 0) s.invuln -= dt;
  if (s.cd > 0) s.cd -= dt;
  s.energy = Math.min(1, s.energy + P.regen * G.skin.stats.energy * dt);
  interact(G, dt);
  if (inp.pulse) firePulse(G);
  if (inp.ability) useAbility(G);
}

function move(G, inp, dt) {
  const s = G.sat;
  s.px = s.x;
  s.py = s.y;
  if (inp.axisX || inp.axisY) {
    s.x += inp.axisX * S.keySpeed * dt;
    s.y += inp.axisY * S.keySpeed * dt;
  } else if (inp.dragX || inp.dragY) {
    s.x += (inp.dragX / G.S) * S.touchGain;
    s.y += (inp.dragY / G.S) * S.touchGain;
  } else if (inp.mode === 'mouse' && inp.hasPointer) {
    const k = 1 - Math.exp(-S.follow * dt);
    s.x += ((inp.x - G.ox) / G.S - s.x) * k;
    s.y += ((inp.y - G.oy) / G.S - s.y) * k;
  }
  s.x = clamp(s.x, -G.halfW + S.edge, G.halfW - S.edge);
  s.y = clamp(s.y, -G.halfH + S.edge, G.halfH - S.edge);

  // El satélite no puede atravesar el planeta.
  const r = Math.hypot(s.x, s.y);
  const min = B.geo.planetR + S.r * 1.6;
  if (r < min) {
    const k = min / (r || 1e-6);
    s.x = r ? s.x * k : 0;
    s.y = r ? s.y * k : min;
  }
  s.vx = (s.x - s.px) / dt;
  s.vy = (s.y - s.py) / dt;
  s.bank += (clamp(s.vx * 0.6, -0.4, 0.4) - s.bank) * Math.min(1, dt * 10);
}

function interact(G, dt) {
  const s = G.sat;
  const fieldR = (G.fieldR = F.r * G.skin.stats.field * mod(G, 'field'));
  let danger = false;

  for (const d of G.debris) {
    if (d.dead || d.state === 'expelled') continue;

    if (d.state === 'absorbing') {
      d.at += dt / ABSORB_T;
      const k = Math.min(1, d.at) ** 2;
      d.x = d.sx + (s.x - d.sx) * k;
      d.y = d.sy + (s.y - d.sy) * k;
      if (d.at >= 1) d.dead = true;
      continue;
    }

    const dist = Math.hypot(s.x - d.x, s.y - d.y);
    if (d.type.absorb) {
      if (dist < fieldR) {
        attract(d, s.x, s.y, F.pull * (1.2 - dist / fieldR), dt);
        damp(d, 3, dt);
        d.held = true;
      }
      if (dist < S.r + d.r) {
        d.state = 'absorbing';
        d.at = 0;
        d.sx = d.x;
        d.sy = d.y;
        onAbsorb(G, d);
      }
      continue;
    }

    if (d.type.hazard && dist < fieldR * 1.4) danger = true;
    if (dist < S.r * 1.1 + d.r) {
      if (d.type.hazard) damage(G, s.x, s.y);
      bounce(G, d, dist);
    }
  }
  G.danger = danger;
}

// Golpe físico del satélite: aparta lo pesado y lo lanza con la velocidad del choque.
function bounce(G, d, dist) {
  const s = G.sat;
  const nx = (d.x - s.x) / (dist || 1e-6);
  const ny = (d.y - s.y) / (dist || 1e-6);
  const rel = (d.vx - s.vx) * nx + (d.vy - s.vy) * ny;
  if (rel < 0) {
    const j = Math.min(1.2, -rel * 1.6 + 0.05);
    d.vx += nx * j;
    d.vy += ny * j;
  }
  const push = S.r * 1.1 + d.r - dist;
  d.x += nx * push;
  d.y += ny * push;
  launch(d, newChain(G));
  emit('clank', { x: d.x, y: d.y });
}

export function firePulse(G, opts = {}) {
  const s = G.sat;
  const free = opts.free || hasMod(G, 'freePulse');
  if (!opts.free && s.cd > 0) return;
  if (!free) {
    if (s.energy < P.cost) return emit('pulseFail');
    s.energy -= P.cost;
  }
  s.cd = P.cooldown;
  const R = P.r * (opts.radius ?? 1) * mod(G, 'pulseRadius');
  const force = P.force * (opts.force ?? 1) * G.skin.stats.pulse * mod(G, 'pulseForce');
  const id = newChain(G);
  let hits = 0;
  for (const d of G.debris) {
    if (d.dead || d.state === 'absorbing' || d.state === 'expelled') continue;
    if (radialImpulse(d, s.x, s.y, R, force) > 0) {
      launch(d, id);
      hits++;
    }
  }
  emit('pulse', { x: s.x, y: s.y, r: R, hits, color: G.skin.colors.a });
}

function useAbility(G) {
  const s = G.sat;
  const ab = G.skin.ability;
  // La habilidad no tiene tiempo de recarga: se gana llenando el medidor SURGE con combos
  if (s.surge < 1) return emit('abilityFail');
  s.surge = 0;
  if (ab.burst) firePulse(G, { free: true, ...ab.burst });
  if (ab.mods) addMod(G, `ab:${ab.id}`, ab.mods, ab.dur);
  emit('ability', { id: ab.id, x: s.x, y: s.y, color: G.skin.colors.glow });
}
