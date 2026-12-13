// FRAGMENTACIÓN DEL CASCO PESADO — un solo punto de entrada.
//
// Estados del casco: intacto (dmg 0) → dañado (1) → agrietado, a punto de partirse (2) →
// partiéndose (esta función: d.shattered, d.dead) → fragmentos. Un casco solo se parte una
// vez. Causas:
//   break   recibió sus 3 golpes (heavyhit.hitHulk: embestidas, pulsos cargados, borde)
//   impact  se estrelló contra el planeta (daña al planeta y se parte)
//   ability lo desintegró una habilidad
//
// Los fragmentos (tipo hulk_frag) son su trozo real del dibujo (art/hulkfrag.js) y SIEMPRE
// quedan como debris recolectable dentro del anillo: nacen ya registrados en G.debris
// (spawn) con su estado 'orbit', así absorción, pulso, habilidades, expulsión y limpieza los
// reconocen desde el primer fotograma. No heredan la resistencia del casco (otro tipo, dmg 0).
// Antes, al expulsar el casco por el borde, sus trozos nacían como 'expelled' y se
// desvanecían: por eso «desaparecían en lugar de poder absorberse».
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { TYPES, spawn } from './entities.js';
import { fragGeom, FRAG_N, FRAG_K } from './art/hulkfrag.js';

const GEO = B.geo;
const MAX_V = 0.32; // velocidad máxima de un fragmento al nacer (u/s)

export function shatterHulk(G, d, mode = 'break', dirx = 0, diry = 0, speed = 0) {
  if (d.shattered) return 0;
  d.shattered = true;
  d.dead = true;
  const v = d.variant % (TYPES.hulk_frag.designs / FRAG_N);
  const Gm = fragGeom(v);
  const c = Math.cos(d.rot);
  const s = Math.sin(d.rot);
  const r0 = Math.hypot(d.x, d.y) || 1;
  const ux = d.x / r0; // hacia fuera del planeta
  const uy = d.y / r0;
  // velocidad de partida: la órbita del anillo en ese punto (tangencial) más un resto
  // pequeño del movimiento del casco. Sin componente radial fuerte: así los trozos no se
  // escapan por el borde ni caen al planeta nada más nacer
  const vt = d.vx * -uy + d.vy * ux;
  const vr = d.vx * ux + d.vy * uy;
  const vrK = mode === 'impact' ? 0.08 : Math.max(-0.03, Math.min(0.03, vr * 0.2));
  const bvx = -uy * vt + ux * vrK;
  const bvy = ux * vt + uy * vrK;
  let n = 0;
  for (let k = 0; k < FRAG_N; k++) {
    const f = spawn(G, TYPES.hulk_frag, true, true);
    if (!f) break;
    const [cx, cy] = Gm.cent[k];
    const ox = (cx * c - cy * s) * d.r;
    const oy = (cx * s + cy * c) * d.r;
    const L = Math.hypot(ox, oy) || 1;
    f.variant = v * FRAG_N + k;
    f.r = d.r * FRAG_K;
    // cada pieza nace donde estaba su parte (sin superponerse) y se separa en su dirección
    let x = d.x + ox * 1.15;
    let y = d.y + oy * 1.15;
    // dentro del anillo: entre el borde interior (lejos del planeta) y el 94 % del escape
    const rr = Math.hypot(x, y) || 1;
    const lim = Math.max((G.ringIn ?? GEO.ringIn) * 1.08, Math.min(GEO.escape * 0.94, rr));
    x *= lim / rr;
    y *= lim / rr;
    f.x = x;
    f.y = y;
    f.rot = d.rot;
    f.vr = (Math.random() - 0.5) * 2.4;
    f.bornT = G.t;
    const out = 0.07 + 0.04 * Math.random();
    let vx = bvx + (ox / L) * out + dirx * speed * 0.1;
    let vy = bvy + (oy / L) * out + diry * speed * 0.1;
    const sp = Math.hypot(vx, vy);
    if (sp > MAX_V) {
      vx *= MAX_V / sp;
      vy *= MAX_V / sp;
    }
    f.vx = vx;
    f.vy = vy;
    f.state = 'orbit';
    f.pushT = mode === 'impact' ? 0.6 : 0.25; // un instante de vuelo libre al separarse
    if (d.tutId) f.tutId = d.tutId;
    n++;
  }
  emit('hulkBreak', { x: d.x, y: d.y, r: d.r, rot: d.rot, vx: d.vx, vy: d.vy, a: Math.atan2(diry, dirx), mode, n, d });
  return n;
}
