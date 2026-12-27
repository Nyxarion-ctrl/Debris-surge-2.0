// Reparación de la nave al vencer a un JEFE (waves.js emite 'bossDown' al empezar la fase
// de recuperación). Reglas (config/balance.js → waves.boss y modes.*.plan):
//   · +1 vida y se cierra la ÚLTIMA herida, con la animación y el sonido de cada nave
//     (ship.js · REPAIRS, audio/shipsfx.js · REPAIR). La nave es invulnerable mientras dura.
//   · Nunca más del máximo de vidas: con las vidas completas, bonus·k puntos.
//   · La Cacería: solo repara en una de cada dos (en el resto, puntos). Sin vidas,
//     siempre puntos.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { popup } from './particles.js';
import { bossOpt } from './waves.js';

const R = B.waves.boss;

export function initRepair(G) {
  on('bossDown', ({ k }) => {
    if (G.phase !== 'playing') return;
    const s = G.sat;
    const max = G.modeCfg.lives;
    const every = bossOpt(G, 'repairEvery');
    const turn = max > 0 && every > 0 && k % every === 0;
    if (turn && G.lives < max) {
      const dur = R.repairDur;
      s.repair = { t: 0, dur, i: Math.max(0, s.dmg - 1) };
      s.invuln = Math.max(s.invuln, dur + 0.4);
      emit('repairStart', { skin: G.skin, dur });
      return;
    }
    // sin reparación (vidas completas o turno sin reparación en La Cacería): puntos
    const pts = bossOpt(G, 'bonus') * k;
    G.score += pts;
    popup(s.x, s.y - 0.07, `+${pts.toLocaleString()}`, '#fde68a', 18);
    emit('repairBonus', { pts, full: turn || (max > 0 && G.lives >= max) });
  });
}

export function tickRepair(G, dt) {
  const r = G.sat.repair;
  if (!r) return;
  r.t += dt;
  if (r.t < r.dur) return;
  G.sat.repair = null;
  if (G.phase !== 'playing') return;
  // Rescate (revive.js): la vida ya se devolvió al aceptar; solo se cierra la herida y no
  // cuenta como reparación para misiones ni logros
  if (r.revive) {
    G.sat.dmg = Math.max(0, G.sat.dmg - 1);
    return;
  }
  // Mejora «Reparación» (upgrades.js): +1 vida, pero tampoco cuenta como reparación de jefe
  if (r.upg) {
    G.sat.dmg = Math.max(0, G.sat.dmg - 1);
    G.lives = Math.min(G.modeCfg.lives, G.lives + 1);
    return;
  }
  G.sat.dmg = Math.max(0, G.sat.dmg - 1);
  G.lives = Math.min(G.modeCfg.lives, G.lives + 1);
  emit('repaired', { lives: G.lives, skin: G.skin });
}

// Estado para el dibujo (ship.js): k = progreso 0..1, i = herida que se cierra
export function repairLook(G) {
  const r = G.sat.repair;
  return r ? { k: Math.min(1, r.t / r.dur), i: r.i } : null;
}
