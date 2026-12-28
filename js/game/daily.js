// SEÑAL DEL DÍA — cada día (UTC, el mismo para todos) llega una transmisión de Okafor desde
// el otro lado de la Costura. Fija la NAVE del día (prestada aunque no esté desbloqueada) y
// una ANOMALÍA que cambia la partida. Las oleadas salen de la semilla del día
// (core/rng.js · waves.js): todos juegan exactamente la misma secuencia de piezas y
// peligros; lo único distinto es cómo juega cada uno. Intentos ilimitados: cuenta el mejor.
import { SKINS } from '../config/skins.js';
import { hash } from '../core/rng.js';

const DAY = 86400000;
// Señal #1: el día en que se lanzó el modo
const EPOCH = Math.floor(Date.UTC(2026, 11, 18) / DAY);

// Anomalías: retoques del modo, todos con las palancas que ya usan los demás modos
// (cantidad de piezas, de peligros, ritmo y reparto meteoros/tóxicos)
export const ANOMALIES = [
  // Lluvia de meteoros: muchos más meteoros (y menos tóxicos)
  { id: 'meteors', col: '#fb923c', cfg: { hazardMul: 1.3, plan: { haz: 1.35, meteorShare: 0.85 } } },
  // Marea tóxica: la mayoría de los peligros son tóxicos
  { id: 'toxic', col: '#a3e635', cfg: { hazardMul: 1.15, plan: { haz: 1.2, meteorShare: 0.25 } } },
  // Órbita densa: muchas más piezas que recoger y expulsar (el anillo se satura antes)
  { id: 'dense', col: '#38bdf8', cfg: { spawnMul: 1.15, plan: { count: 1.3 } } },
  // Ritmo frenético: las piezas llegan mucho más seguidas
  { id: 'rush', col: '#f472b6', cfg: { spawnMul: 1.4, plan: { count: 1.05 } } },
];

// La señal de un instante dado (por defecto, ahora)
export function dailySignal(now = Date.now()) {
  const day = Math.floor(now / DAY);
  const seed = hash(day, 0x5157);
  // nave y anomalía: sin repetir la del día anterior (se nota que cambia cada día)
  const pick = (salt, len) => {
    const a = hash(day, salt) % len;
    const b = hash(day - 1, salt) % len;
    return a === b ? (a + 1 + (hash(day, salt + 7) % (len - 1))) % len : a;
  };
  const ship = SKINS[pick(0x51, SKINS.length)].id;
  const anomaly = ANOMALIES[pick(0xa7, ANOMALIES.length)];
  return {
    n: day - EPOCH + 1,
    key: new Date(day * DAY).toISOString().slice(0, 10),
    seed,
    ship,
    anomaly,
    // horas que faltan para la próxima señal
    hoursLeft: Math.max(1, Math.ceil(((day + 1) * DAY - now) / 3600000)),
  };
}

// La señal número n (la de un enlace)
export const signalOf = (n) => dailySignal((EPOCH + n - 1) * DAY);

// Configuración del modo para la señal de hoy (la base es Normal: 3 vidas, jefes cada 10)
export function dailyCfg(sig) {
  const a = sig.anomaly.cfg;
  return {
    lives: 3, spawnMul: a.spawnMul ?? 1, hazardMul: a.hazardMul ?? 1, time: 0,
    daily: true, seed: sig.seed, plan: { ...a.plan },
  };
}
