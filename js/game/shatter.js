// DESTRUCCIÓN DE LO PESADO — un solo punto de entrada para cada caso.
//
// Antes, la división del casco solo ocurría con 3 embestidas rápidas (muy raro jugando) y
// las destrucciones normales —expulsarlo por el borde, estrellarse contra el planeta,
// desintegrarlo con una habilidad— seguían usando partículas genéricas. El núcleo, al
// expulsarlo o estrellarse, ni siquiera explotaba. Ahora TODAS pasan por aquí:
//
//   CASCO  → shatterHulk(): se parte en 3 fragmentos físicos (su trozo real del dibujo,
//            art/hulkfrag.js) que nacen donde estaba cada parte y se separan:
//              ram     (3.ª embestida fuerte) fragmentos recolectables que quedan en el anillo
//              impact  (contra el planeta)   rebotan hacia fuera, recolectables
//              expel   (borde de la órbita)  salen volando hacia fuera y se desvanecen
//              ability (habilidad)           se dispersan y se desvanecen
//   Estados: intacto → agrietado (1, 2) → partido (d.dead + fragmentos). Un casco solo se
//   parte una vez (d.shattered), y los fragmentos no son "pesados": no pueden volver a partirse.
import { emit } from '../core/events.js';
import { TYPES, spawn } from './entities.js';
import { fragGeom, FRAG_N, FRAG_K } from './art/hulkfrag.js';

export function shatterHulk(G, d, mode = 'ram', dirx = 0, diry = 0, speed = 0) {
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
  const fly = mode === 'expel' || mode === 'ability';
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
    f.x = d.x + ox;
    f.y = d.y + oy;
    f.rot = d.rot;
    f.vr = (Math.random() - 0.5) * (fly ? 3.2 : 2.4);
    f.bornT = G.t;
    // separación desde la rotura (cada pieza en la dirección de su parte)
    const out = 0.07 + 0.04 * Math.random();
    let vx = d.vx + (ox / L) * out;
    let vy = d.vy + (oy / L) * out;
    if (mode === 'ram') {
      vx += dirx * speed * 0.12;
      vy += diry * speed * 0.12;
    } else if (mode === 'impact') {
      // rebote contra el planeta: salen hacia fuera con la mitad de la energía
      const vn = d.vx * ux + d.vy * uy;
      vx = d.vx - ux * vn * 1.5 + (ox / L) * out + ux * 0.1;
      vy = d.vy - uy * vn * 1.5 + (oy / L) * out + uy * 0.1;
      f.x = d.x + ux * d.r * 0.6 + ox;
      f.y = d.y + uy * d.r * 0.6 + oy;
      f.pushT = 0.6; // vuelo libre un instante (que no los atrape el anillo en el acto)
    } else if (fly) {
      vx += (ox / L) * 0.06 + ux * 0.04;
      vy += (oy / L) * 0.06 + uy * 0.04;
    }
    f.vx = vx;
    f.vy = vy;
    if (fly) {
      // fuera del anillo: vuelan y se desvanecen (sin puntos; el casco ya puntuó)
      f.state = 'expelled';
      f.noScore = true;
    } else f.state = 'orbit';
    n++;
  }
  emit('hulkBreak', { x: d.x, y: d.y, r: d.r, rot: d.rot, vx: d.vx, vy: d.vy, a: Math.atan2(diry, dirx), mode, n });
  return n;
}
