import { MODULES } from './modules.js';

// MEJORAS ENTRE OLEADAS — datos (la tarjeta y la lógica están en game/upgrades.js).
//
// Comunes: multiplican una clave de mod() (modifiers.js) por nivel.
// key: clave de mod() · mul: multiplicador por nivel · max: niveles por partida
export const UPGRADES = [
  { id: 'field', icon: 'i-orbit', key: 'field', mul: 1.12, max: 3 },
  { id: 'radius', icon: 'i-pulse', key: 'pulseRadius', mul: 1.12, max: 3 },
  { id: 'force', icon: 'i-bolt', key: 'pulseForce', mul: 1.12, max: 3 },
  { id: 'regen', icon: 'i-flame', key: 'regen', mul: 1.15, max: 3 },
  { id: 'cost', icon: 'i-signal', key: 'cost', mul: 0.9, max: 3 },
  { id: 'armor', icon: 'i-sat', key: 'armor', mul: 1.35, max: 2 },
  { id: 'repair', icon: 'i-check', max: 2, when: (G) => G.lives > 0 && G.lives < G.modeCfg.lives && !G.sat.repair },
  // EXCLUSIVA de cada nave: refuerza SU habilidad especial (ABILITY_UP según la nave)
  { id: 'ability', icon: 'i-rank', max: 2, excl: true },
];

// Mejora exclusiva por nave: qué parámetros de su habilidad (config/skins.js · ability)
// cambian en cada nivel. mul: multiplica · add: suma. Nunca se tocan los que definen el
// DISEÑO de la habilidad (los 6 drones del hexágono de Warden, los 7 nodos de la
// constelación de Seraph, las 18 celdas de misiles de Titan): solo alcance, duración y fuerza.
export const ABILITY_UP = {
  recon: { mul: { radius: 1.15, force: 1.1 } }, // Onda expansiva
  nova: { mul: { dur: 1.25, radius: 1.1 } }, // Plasma
  phantom: { mul: { dur: 1.3 } }, // Fase
  aurora: { mul: { radius: 1.15, dur: 1.15 } }, // Contención
  chrono: { mul: { dur: 1.2, radius: 1.1 } }, // Estasis
  warden: { mul: { dur: 1.2, range: 1.15 } }, // Drones
  volt: { mul: { radius: 1.1 }, add: { targets: 2 } }, // EMP en cadena
  quantum: { mul: { radius: 1.12, dur: 1.15 } }, // Singularidad
  titan: { mul: { blast: 1.2, force: 1.1 } }, // Salva de misiles
  seraph: { mul: { ring: 1.12, dur: 1.15 } }, // Constelación
};

// Habilidad de la nave con `lv` niveles de su mejora exclusiva y `mod` niveles de su módulo del
// taller (config/modules.js). Con los dos a 0, la original, sin copiar
export function boostedAbility(skin, lv, mod = 0) {
  const up = ABILITY_UP[skin.id];
  const M = MODULES[skin.id];
  if ((!lv && !mod) || !up) return skin.ability;
  const ab = { ...skin.ability };
  if (mod && M) ab[M.key] *= 1 + M.step * mod;
  for (const [k, m] of Object.entries(up.mul ?? {})) if (k in ab) ab[k] *= m ** lv;
  for (const [k, a] of Object.entries(up.add ?? {})) if (k in ab) ab[k] += a * lv;
  return ab;
}
