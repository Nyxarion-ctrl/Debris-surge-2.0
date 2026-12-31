// MEJORAS QUE SE RECOGEN: activarlas, gastarlas y el extra propio de cada nave
// (datos en config/powerups.js · dibujo en pufx.js)
import { GIFTS, POWERUPS } from '../config/powerups.js';
import { emit } from '../core/events.js';
import { addMod } from './modifiers.js';
import { cargoRelease } from './cargo.js';
import { C, REACH, alive, nearest, push, shoot, zap } from './cargo/kit.js';
import { spawnDrone } from './cargo/warden.js';
import { ring } from './particles.js';
import { newChain } from './scoring.js';

const who = (G) => G.skin.model;
let back = null; // Chrono: el escudo que vuelve { id, t }

// `again`: la que devuelve el Chrono (sin extra, para que no sea infinita)
export function givePower(G, id, again = false) {
  const P = POWERUPS[id];
  const g = GIFTS[who(G)] ?? {};
  const timed = Number.isFinite(P.dur);
  const m = addMod(G, `pu:${id}`, P.mods, timed ? P.dur * (g.dur ?? 1) : P.dur);
  m.hits = timed ? 0 : g.hits ?? 1;
  m.again = again;
  if (timed) gift(G, false);
}

// Un golpe a uno de los escudos (key: shield · pshield). false: no había. ev: aviso para sonido y efectos
export function spendShield(G, key, ev, x, y) {
  const i = G.mods.findIndex((m) => key in m.mods);
  if (i < 0) return false;
  const m = G.mods[i];
  if (--m.hits > 0) m.age = 0; // aguanta: se vuelve a cerrar
  else {
    G.mods.splice(i, 1);
    emit('modEnd', m.src);
    const wait = GIFTS[who(G)]?.back;
    if (wait && !m.again) back = { id: m.src.slice(3), t: wait };
    gift(G, true);
  }
  emit(ev, { x, y, left: m.hits });
  return true;
}

export function resetPower() {
  back = null;
}
export function tickPower(G, dt) {
  if (!back || (back.t -= dt) > 0) return;
  const { id } = back;
  back = null;
  if (!G.mods.some((m) => m.src === `pu:${id}`)) givePower(G, id, true);
}

// El extra. broke: viene de un escudo que se rompió
const nose = (s) => (s.rot ?? 0) - Math.PI / 2;
const GIFT = {
  recon(G, s, g) {
    const chain = newChain(G, 4);
    for (const d of G.debris) {
      const L = alive(d) ? Math.hypot(d.x - s.x, d.y - s.y) : 9;
      if (L < g.r + d.r && !d.type.pu) push(d, d.x - s.x, d.y - s.y, g.f * (1 - (0.5 * L) / g.r), chain);
    }
    ring(s.x, s.y, G.skin.colors.a, 0.03, g.r * 3, 0.35, 0.01);
  },
  nova(G, s, g, broke) {
    C.heat = Math.min(1, C.heat + g.heat);
    if (broke) cargoRelease();
  },
  phantom(G, s, g) { s.invuln = Math.max(s.invuln, g.invuln); },
  aurora(G, s, g) {
    const used = new Set();
    const chain = newChain(G, 4);
    for (let i = 0; i < g.n; i++) {
      const target = nearest(s.x, s.y, REACH.aurora.shot, used, true, true) ?? nearest(s.x, s.y, REACH.aurora.shot, used, true);
      if (target) used.add(target);
      const a = nose(s) + ((i + 0.5) / g.n - 0.5) * 4;
      shoot({ x: s.x + Math.cos(a) * 0.035, y: s.y + Math.sin(a) * 0.035, a, sp: 1.6, force: 0.36, chain, kind: 'beam', target, turn: 14, bounce: 1, far: REACH.aurora.shot + 0.05, hop: REACH.aurora.hop });
    }
  },
  warden(G, s, g) { for (let i = 0; i < g.n; i++) spawnDrone(); },
  volt(G, s, g) {
    const hit = new Set();
    const chain = newChain(G, 4);
    for (let i = 0; i < g.n; i++) zap(hit, chain, G.skin.colors.a);
  },
  quantum(G, s, g) {
    for (const d of G.debris) {
      if (!alive(d) || !d.type.absorb || d.type.pu) continue;
      const L = Math.hypot(s.x - d.x, s.y - d.y);
      if (L > g.r || L < 1e-3) continue;
      d.vx += ((s.x - d.x) / L) * g.v;
      d.vy += ((s.y - d.y) / L) * g.v;
    }
    ring(s.x, s.y, G.skin.colors.a, g.r, -g.r * 2.2, 0.4, 0.008);
  },
  titan(G, s, g) { C.missiles = Math.min(4, C.missiles + g.missiles); },
  seraph(G, s, g) {
    const used = new Set();
    const chain = newChain(G, 4);
    for (let i = 0; i < g.n; i++) {
      const target = nearest(s.x, s.y, REACH.seraph.shot, used, true, true) ?? nearest(s.x, s.y, REACH.seraph.shot, used, true);
      if (target) used.add(target);
      shoot({ x: s.x, y: s.y, a: nose(s) + (i - 1) * 0.9, sp: 0.7, max: 1.5, acc: 5, force: 0.4, chain, kind: 'feather', target, turn: 9, life: 1.6, delay: i * 0.05, far: REACH.seraph.shot + 0.05, hop: REACH.seraph.hop });
    }
  },
};
function gift(G, broke) {
  const id = who(G);
  if (!GIFT[id]) return;
  GIFT[id](G, G.sat, GIFTS[id], broke);
  // el sonido es el de su propia arma
  const k = { aurora: 'trap', volt: 'zap', quantum: 'collapse', seraph: 'starCut', titan: 'launch' }[id];
  if (k) emit('abilityFx', { kind: k });
}
