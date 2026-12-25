// Modificadores temporales compartidos por power-ups y habilidades de skin.
// Claves: field, pulseForce, pulseRadius, score, time (multiplicadores) · invuln, shield, freePulse (banderas).
// Solo mejoras entre oleadas (G.upg): regen, cost y armor (multiplicadores de recarga, coste del pulso y
// tiempo invulnerable tras un golpe).
import { emit } from '../core/events.js';

export function addMod(G, src, mods, dur) {
  let m = G.mods.find((x) => x.src === src);
  if (!m) G.mods.push((m = { src, mods, t: 0, dur: 0 }));
  m.mods = mods;
  m.t = m.dur = dur;
  m.age = 0; // s desde que se activó (animación de despliegue; vale también si dur es Infinity)
}

export function mod(G, key) {
  let v = G.upg?.[key] ?? 1; // mejoras de la partida (game/upgrades.js)
  for (const m of G.mods) if (key in m.mods) v *= m.mods[key];
  return v;
}

export const hasMod = (G, key) => G.mods.some((m) => key in m.mods);

export function dropMod(G, key) {
  for (let i = G.mods.length - 1; i >= 0; i--) if (key in G.mods[i].mods) G.mods.splice(i, 1);
}

export function tickMods(G, dt) {
  for (let i = G.mods.length - 1; i >= 0; i--) {
    const m = G.mods[i];
    m.age = (m.age ?? 0) + dt;
    if ((m.t -= dt) > 0) continue;
    G.mods.splice(i, 1);
    emit('modEnd', m.src);
  }
}
