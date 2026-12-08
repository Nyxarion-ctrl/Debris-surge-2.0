// Estado centralizado de la partida y de la vista.
import { BALANCE as B } from '../config/balance.js';

export const MENU_ZOOM = 2.4;

export const G = {
  phase: 'menu', // menu | playing | paused | over
  mode: 'normal',
  modeCfg: B.modes.normal,
  skin: null,
  quality: 'high',
  limits: { ...B.limits.high },

  // Vista (px CSS) y mundo (u)
  W: 0, H: 0, U: 1, dpr: 1, cx: 0, cy: 0, halfW: 1, halfH: 1, viewR: 1,
  // Cámara: origen del mundo en pantalla (ox, oy en px CSS) y escala S (px por u)
  cam: { x: 0, y: 0, z: 1 }, ox: 0, oy: 0, S: 1,

  t: 0,
  score: 0,
  lives: 0,
  timeLeft: 0,
  sat: { x: 0, y: 0.3, px: 0, py: 0, vx: 0, vy: 0, bank: 0, energy: 1, cd: 0, invuln: 0, abilityCd: 0 },
  fieldR: B.field.r,
  danger: false,
  combo: { n: 0, t: 0, mult: 1, max: 0 },
  wave: { n: 1, phase: 'calm', t: 0, budget: 0, spawnT: 0 },
  debris: [],
  mods: [],
  chains: new Map(),
  chainSeq: 0,
  saturation: 0,
  overload: 0,
  stats: { absorbed: 0, expelled: 0, caroms: 0 },
};

export function setViewport(w, h, dpr) {
  G.W = w;
  G.H = h;
  G.dpr = dpr;
  G.U = Math.min(w, h);
  G.cx = w / 2;
  G.cy = h / 2;
  G.halfW = w / 2 / G.U;
  G.halfH = h / 2 / G.U;
  G.viewR = Math.hypot(G.halfW, G.halfH);
  applyCamera();
}

// Menú: planeta grande asomando por abajo (horizonte orbital). Partida: planeta centrado.
export function updateCamera(dt) {
  const menu = G.phase === 'menu';
  const z = menu ? MENU_ZOOM : 1;
  const y = menu ? (G.H / 2 + G.U * 0.05) / G.U : 0;
  const k = dt ? 1 - Math.exp(-4 * dt) : 1;
  G.cam.z += (z - G.cam.z) * k;
  G.cam.y += (y - G.cam.y) * k;
  applyCamera();
}

function applyCamera() {
  G.S = G.U * G.cam.z;
  G.ox = G.cx + G.cam.x * G.U;
  G.oy = G.cy + G.cam.y * G.U;
}

export function resetRun(mode) {
  const cfg = B.modes[mode] ?? B.modes.normal;
  Object.assign(G, {
    phase: 'playing', mode, modeCfg: cfg, t: 0, score: 0,
    lives: cfg.lives, timeLeft: cfg.time, saturation: 0, overload: 0, chainSeq: 0, danger: false,
  });
  const y = Math.min(0.38, G.halfH - 0.1);
  Object.assign(G.sat, { x: 0, y, px: 0, py: y, vx: 0, vy: 0, bank: 0, energy: 1, cd: 0, invuln: 1, abilityCd: 0 });
  Object.assign(G.combo, { n: 0, t: 0, mult: 1, max: 0 });
  Object.assign(G.wave, { n: 1, phase: 'calm', t: B.waves.calmDur, budget: 0, spawnT: 0.6 });
  Object.assign(G.stats, { absorbed: 0, expelled: 0, caroms: 0 });
  G.mods.length = 0;
  G.chains.clear();
}
