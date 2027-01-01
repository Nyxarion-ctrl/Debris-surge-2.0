// Golden Titan: 4 torretas (2 dorsales + 2 en los espolones de las alas). Siguen el mismo
// blanco con giro limitado y topes mecánicos, se turnan para disparar y solo disparan
// alineadas. El estado (titanGuns) lo dibuja ship.js.
import { emit } from '../../core/events.js';
import { newChain } from '../scoring.js';
import { TITAN_GUNS } from '../art/ships.js';
import { burst } from '../particles.js';
import { K, C, REACH, alive, blocked, shipPoint, nearest, shoot } from './kit.js';

// Cañones de ala del Titan: giro con límite de velocidad y topes mecánicos, ambos fijan el
// mismo blanco (sincronizados), disparan solo cuando apuntan y alternan cañón con retroceso.
// 4 torretas (2 dorsales + 2 en los espolones de las alas), topes en TITAN_GUNS
const TG = { aim: [0, 0, 0, 0], vel: [0, 0, 0, 0], rec: [0, 0, 0, 0], heat: [0, 0, 0, 0], barrel: [0, 0, 0, 0], turn: 0, lock: false, next: 0, target: null };
export const titanGuns = () => TG;
export function resetTitanGuns() {
  for (const k of ['aim', 'vel', 'rec', 'heat']) TG[k].fill(0);
  TG.lock = false;
  TG.target = null;
}

// Ángulo de un punto del mundo visto desde un pivote del modelo (0 = proa, + horario)
function modelAim(px, py, wx, wy) {
  const p = shipPoint(px, py);
  const r = K.G.sat.rot ?? 0;
  const c = Math.cos(r);
  const sn = Math.sin(r);
  const dx = wx - p.x;
  const dy = wy - p.y;
  return Math.atan2(dx * c + dy * sn, -(-dx * sn + dy * c));
}

export function updateTitanGuns(dt) {
  const s = K.G.sat;
  // Blanco compartido: se mantiene mientras siga vivo y a tiro (evita saltar entre piezas)
  let d = TG.target;
  if (!d || !alive(d) || Math.hypot(d.x - s.x, d.y - s.y) > REACH.titan.guns + 0.03 || blocked(s.x, s.y, d.x, d.y)) d = TG.target = C.items.length ? nearest(s.x, s.y, REACH.titan.guns, null, true, true, true) : null;
  TG.lock = !!d;
  for (const [i, [gx, gy, , lo, hi]] of TITAN_GUNS.entries()) {
    // en reposo vuelven a la proa con un barrido muy suave
    let want = d ? modelAim(gx, gy, d.x + d.vx * 0.12, d.y + d.vy * 0.12) : Math.sin(C.spin * 0.4 + i) * 0.12;
    want = Math.max(lo, Math.min(hi, want));
    // muelle críticamente amortiguado con velocidad angular máxima: sin temblor ni rebote
    const w = 16;
    const acc = w * w * (want - TG.aim[i]) - 2 * w * TG.vel[i];
    TG.vel[i] = Math.max(-6, Math.min(6, TG.vel[i] + acc * dt));
    TG.aim[i] = Math.max(lo, Math.min(hi, TG.aim[i] + TG.vel[i] * dt));
    TG.rec[i] = Math.max(0, TG.rec[i] - dt * 5);
    TG.heat[i] = Math.max(0, TG.heat[i] - dt * 0.9);
  }
  if ((TG.next -= dt) > 0 || !d || !C.items.length) return;
  // Rotación entre las 4 torretas: dispara la siguiente que esté alineada con el blanco
  const n = TITAN_GUNS.length;
  for (let j = 0; j < n; j++) {
    const i = (TG.turn + j) % n;
    const [gx, gy, k] = TITAN_GUNS[i];
    const want = modelAim(gx, gy, d.x, d.y);
    if (Math.abs(want - TG.aim[i]) > 0.12) continue;
    const it = C.items.pop();
    TG.barrel[i] ^= 1;
    const bx = (TG.barrel[i] ? 0.055 : -0.055) * k;
    const ca = Math.cos(TG.aim[i]);
    const sa = Math.sin(TG.aim[i]);
    const L = 0.52 * k;
    const p = shipPoint(gx + bx * ca + L * sa, gy + bx * sa - L * ca);
    const a = (s.rot ?? 0) + TG.aim[i] - Math.PI / 2;
    shoot({ x: p.x, y: p.y, a, sp: 1.8, force: 0.26, chain: newChain(K.G), kind: 'tracer', it, target: d, turn: 6, life: 0.7, far: REACH.titan.guns + 0.06 });
    C.fx.push({ k: 'muzzle', x: p.x, y: p.y, a, t: 0 });
    burst(p.x, p.y, K.G.skin.colors.flame, 4, 0.16, 0.004, 0.22);
    TG.rec[i] = 1;
    TG.heat[i] = Math.min(1, TG.heat[i] + 0.35);
    TG.next = 0.45;
    TG.turn = i + 1;
    emit('abilityFx', { kind: 'titanShot', x: p.x });
    return;
  }
  TG.next = 0.05;
}
