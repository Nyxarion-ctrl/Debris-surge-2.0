// RANGOS DE LA SEÑAL DEL DÍA — cuatro metas por señal, para todos las mismas.
//
// Salen de partidas de prueba del bot (no de otros jugadores): cuánto puntúa una mano novata,
// una normal y una buena con cada nave y cada anomalía. La meta de un día es la base del rango
// × lo que rinde la nave de ese día × lo que rinde su anomalía: con una nave difícil, el Oro
// pide menos puntos. Nada se consulta por internet.
export const TIERS = [
  { id: 'bronze', col: '#e0a070', base: 2500 },
  { id: 'silver', col: '#cbd5e1', base: 7500 },
  { id: 'gold', col: '#fcd34d', base: 17000 },
  { id: 'legend', col: '#c4b5fd', base: 42000 },
];
const SHIP = { recon: 0.53, nova: 0.69, phantom: 1.03, aurora: 1.19, chrono: 0.83, warden: 1.32, volt: 1.35, quantum: 0.74, titan: 1.75, seraph: 1.17 };
const ANOM = { meteors: 0.57, toxic: 1.29, dense: 1.24, rush: 1.09 };

// cifras redondas: 1.250 · 4.800 · 16.500
const round = (v) => {
  const s = v < 2000 ? 50 : v < 10000 ? 100 : 500;
  return Math.round(v / s) * s;
};
export const goalsOf = (sig) => TIERS.map((x) => round(x.base * SHIP[sig.ship] * ANOM[sig.anomaly.id]));

// Rango conseguido con un puntaje: -1 (ninguno) … 3 (Leyenda)
export const tierOf = (score, goals) => goals.filter((g) => score >= g).length - 1;
