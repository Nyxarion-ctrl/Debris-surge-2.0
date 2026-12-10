// Mezcla global de efectos: presupuesto de sonidos por ventana de 0,1 s compartido por todos
// los bancos (sfx.js y shipsfx.js). Cuanto menos prioritario es un sonido, antes se descarta
// cuando hay mucho a la vez: nunca se acumulan ni saturan, y lo importante siempre suena.
// Prioridad (1 = máxima): 1 disparos del Titan · 2 impactos · 3 lanzamiento/propulsión de
// misiles · 4 explosiones · 5 destrucción de meteoros · 6 habilidades · 7 destrucción tóxica
// (todo lo demás usa 6).
import { A } from './engine.js';

const CAP = [0, 22, 18, 15, 13, 11, 9, 7];
let winT = 0;
let n = 0;
export function admit(prio = 6) {
  const t = A.ctx.currentTime;
  if (t - winT > 0.1) {
    winT = t;
    n = 0;
  }
  if (n >= CAP[prio]) return false;
  n++;
  return true;
}
