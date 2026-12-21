// Modos que se abren jugando (no abrumar el menú la primera vez): Normal desde el inicio,
// la Señal del día tras 1 partida, Blitz tras 2, Cadena tras 4 y Caos al llegar a la
// oleada 8. Los jugadores que ya habían jugado antes de esta versión los tienen todos.
export const MODE_REQ = { normal: null, daily: { games: 1 }, blitz: { games: 2 }, chain: { games: 4 }, caos: { wave: 8 } };
export const MODE_ORDER = ['normal', 'daily', 'blitz', 'chain', 'caos'];

export function modeOpen(m, save) {
  if (save.modesAll) return true;
  const r = MODE_REQ[m];
  if (!r) return true;
  if (r.games) return save.stats.games >= r.games;
  if (r.wave) return save.stats.bestWave >= r.wave;
  return true;
}
// Texto corto del requisito (botón bloqueado) y largo (aviso)
export const modeReq = (m) => MODE_REQ[m];
// Una sola vez: quien ya había jugado conserva todos los modos
export function migrateModes(save) {
  if (save.modesV1) return;
  save.modesAll = save.stats.games > 0;
  save.modesV1 = true;
}
export const openModes = (save) => MODE_ORDER.filter((m) => modeOpen(m, save));
