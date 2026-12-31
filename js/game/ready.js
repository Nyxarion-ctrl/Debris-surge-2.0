// QUÉ SE PREPARA Y CUÁNDO (core/prep.js hace el trabajo de a poco)
//  · al cargar: los originales de las piezas, en un hilo aparte (workshop.js)
//  · en el menú: colores, humos, nubes y avisos comunes a todas las partidas
//  · al entrar una pieza en escena (aún fuera de la pantalla): su dibujo, sus luces, su rotura y
//    su golpe contra el planeta
import { on } from '../core/events.js';
import { prep } from '../core/prep.js';
import { DV, G } from '../core/state.js';
import { debrisSprite, originalOf } from './sprites.js';
import { openStudio } from './studio.js';
import { startWorkshop, whenReady } from './workshop.js';
import { prepAnim } from './art/anim.js';
import { BLAST_IDS, recipe } from './art/blasts.js';
import { warmZone, ZONE_JOBS } from './art/zones.js';
import { prepBlast, blastOf } from './blasts.js';
import { prepPower } from './pufx.js';
import { prepHit } from './planethit.js';

export function initReady() {
  on('born', (d) => {
    const { type: T, variant: v } = d;
    const px = d.r * DV * G.S * G.dpr;
    whenReady(originalOf(T, v), () => prep(`s${T.id}:${v}:${Math.round(px)}`, () => debrisSprite(T, v, px), true));
    prepAnim(T.animV?.[v] ?? T.anim);
    if (T.pu) return prepPower(T.pu);
    if (T.id === 'hulk') whenReady(originalOf(T, v), () => { for (const k of [1, 2]) prep(`s${T.id}:${v}:${k}`, () => debrisSprite(T, v, px, k)); });
    prepBlast(T.id === 'hulk' ? 'hulkBreak' : T.fuse ? 'coreBlast' : d.special || blastOf(T, T.cat ?? T.group));
    if (!T.hazard && !T.heavy && !T.fuse) prepBlast(/legendary|ancient|oddity/.test(T.cat) ? 'gain' : 'absorb', T.color);
    if (T.hazard || T.heavy || T.fuse) prepHit(d);
  });
}
// Pintar cada receta en un lienzo mínimo deja hechos sus humos y destellos (lo que más tarda)
export function readyMenu() {
  startWorkshop();
  openStudio();
  const g = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d');
  g.setTransform(4, 0, 0, 4, 4, 4);
  for (const id of BLAST_IDS) for (const u of [0.03, 0.2, 0.5]) prep(`dry${id}${u}`, () => {
    g.save();
    recipe(id).paint(g, u);
    g.restore();
  });
  for (const id of ['clank', 'hit', 'hitPlanet', 'clash']) prepBlast(id);
  ZONE_JOBS.forEach((j, i) => prep(`z${i}`, () => warmZone(j)));
}
