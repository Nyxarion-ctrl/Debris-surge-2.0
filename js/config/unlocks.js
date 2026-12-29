// MODOS que se abren jugando, de uno en uno: cada uno llega cuando ya se sabe lo que pide el anterior.
//   Señal del día 3 partidas · Kessler 8 · Reacción en cadena 15 · La Cacería al vencer a la primera
//   Maraña (o tras muchas partidas: `orGames`, para que nadie se quede sin verla)
// Quien ya tenía un modo abierto lo conserva siempre (migrateModes).
export const MODE_REQ = { normal: null, daily: { games: 3 }, kessler: { games: 8 }, chain: { games: 15 }, hunt: { tangles: 1, orGames: 100 } };
export const MODE_ORDER = ['normal', 'daily', 'kessler', 'chain', 'hunt'];
const BEFORE = { daily: 1, kessler: 2, hunt: 3, chain: 4 }; // partidas que pedían antes

export function modeOpen(m, save) {
  if (save.modesAll || save.modesKeep?.includes(m)) return true;
  const r = MODE_REQ[m];
  if (!r) return true;
  if (r.games) return save.stats.games >= r.games;
  return (save.ach?.s?.tangles ?? 0) >= r.tangles || save.stats.games >= r.orGames;
}
export const modeReq = (m) => MODE_REQ[m];
// Una sola vez cada una: lo que ya estaba abierto con las reglas de antes, abierto se queda
export function migrateModes(save) {
  const { games } = save.stats;
  if (!save.modesV1) {
    save.modesAll = games > 0;
    save.modesV1 = true;
  }
  if (!save.modesV2) {
    save.modesKeep = Object.keys(BEFORE).filter((m) => games >= BEFORE[m]);
    save.modesV2 = true;
  }
}
export const openModes = (save) => MODE_ORDER.filter((m) => modeOpen(m, save));
