// MODOS DE JUEGO: orden, color y cómo se mide cada uno (menú, ranking, perfil, informe, retos).
// Reglas: config/balance.js → modes · cómo se abren: config/unlocks.js
export const MODES = ['normal', 'hunt', 'kessler', 'chain', 'daily']; // (el orden es también el de los logros)
// Modos retirados: ya no se juegan, pero sus récords se siguen viendo
export const OLD_MODES = ['caos', 'blitz'];
export const MODE_COL = { normal: '#22d3ee', hunt: '#ff2e7e', kessler: '#f59e0b', chain: '#2dd4bf', daily: '#a78bfa', caos: '#f43f5e', blitz: '#fbbf24' };

export const uiCol = (m) => (m === 'normal' ? 'var(--accent)' : MODE_COL[m]); // en la interfaz, Normal lleva el color de la nave

// MARCA: en La Cacería el récord son las Marañas vencidas y en Kessler, el tiempo aguantado
// (los puntos solo desempatan). Los demás modos se miden por puntos.
export const hasMark = (m) => m === 'hunt' || m === 'kessler';
export const markOf = (G) => (G.mode === 'hunt' ? G.wave.bosses ?? 0 : G.mode === 'kessler' ? Math.floor(G.t) : 0);
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const markText = (t, m, v) => (m === 'kessler' ? clock(v) : t(v === 1 ? 'mark.hunt1' : 'mark.hunt', { n: v }));
// El récord de un modo, listo para mostrar
export const bestText = (t, m, save) => (hasMark(m) ? markText(t, m, save.marks[m] ?? 0) : (save.best[m] ?? 0).toLocaleString());
