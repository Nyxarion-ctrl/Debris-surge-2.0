// Mezcla global de efectos: presupuesto de sonidos por ventana de 0,1 s compartido por todos
// los bancos (sfx.js y shipsfx.js). Cuanto menos prioritario es un sonido, antes se descarta
// cuando hay mucho a la vez: nunca se acumulan ni saturan, y lo importante siempre suena.
// Prioridad (1 = máxima): 1 disparos del Titan · 2 impactos · 3 lanzamiento/propulsión de
// misiles · 4 explosiones · 5 destrucción de meteoros · 6 habilidades · 7 destrucción tóxica
// (todo lo demás usa 6).
import { A } from './engine.js';

const CAP = [0, 22, 18, 15, 13, 11, 9, 7];
// Móvil y tableta: además, tope de sonidos VIVOS a la vez (los efectos duran ~0,1–0,5 s).
// Cada sonido sintetizado son varios nodos que el hilo de audio procesa en tiempo real; en
// cascadas (muchas piezas absorbidas o chocando a la vez) se juntaban decenas, y en un
// móvil eso cargaba la CPU justo en los momentos de acción y cortaba la música. Por encima
// del tope solo entran los más prioritarios (impactos, disparos del Titan); los demás se
// descartan como ya pasaba con el presupuesto por ventana. En PC no cambia nada.
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const LIVE = TOUCH ? 16 : Infinity;
const LIVE_S = 0.35; // duración típica de un efecto
const live = new Float64Array(64); // instantes en que se admitieron los últimos sonidos
let li = 0;
let winT = 0;
let n = 0;
export function admit(prio = 6) {
  const t = A.ctx.currentTime;
  if (t - winT > 0.1) {
    winT = t;
    n = 0;
  }
  if (n >= CAP[prio]) return false;
  if (LIVE !== Infinity) {
    let alive = 0;
    for (let i = 0; i < live.length; i++) if (t - live[i] < LIVE_S) alive++;
    // los de prioridad 1–2 tienen margen extra: nunca se pierde un impacto
    if (alive >= (prio <= 2 ? LIVE * 1.5 : LIVE)) return false;
  }
  live[li++ % live.length] = t;
  n++;
  return true;
}

// Sonidos vivos ahora (para el medidor de FPS)
export function liveVoices() {
  if (!A.ctx) return 0;
  const t = A.ctx.currentTime;
  let alive = 0;
  for (let i = 0; i < live.length; i++) if (t - live[i] < LIVE_S) alive++;
  return alive;
}
