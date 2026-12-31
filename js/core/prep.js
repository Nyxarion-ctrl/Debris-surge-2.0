// PREPARADOR · nada se pinta por primera vez en pleno choque
// Casi todo lo que se ve se hornea una vez y luego solo se copia. El tirón venía de hornearlo
// justo al aparecer, a veces diez cosas en el mismo fotograma. Aquí se apuntan como tareas en
// cuanto se SABE que van a hacer falta (una pieza entra en escena, se abre el menú) y se hacen
// de a poco, en el tiempo que sobra de cada fotograma.
import { onRebake } from './baked.js';

const soon = []; // lo que está a punto de verse
const later = []; // lo demás
const ui = []; // miniaturas de pantallas: no dependen de la resolución del juego, no se olvidan
const done = new Set();

// key: una tarea se hace una sola vez · now: antes que las demás
// Lo que use fn hay que copiarlo antes: las piezas se reciclan y luego ya serían otra
export function prep(key, fn, now = false) {
  if (done.has(key)) return;
  done.add(key);
  (now ? soon : later).push(fn);
}
export const prepUi = (fn) => ui.push(fn);
// Al cambiar de resolución los dibujos tienen otro tamaño: se vuelven a pedir
// keep: lo que aún no se hizo sigue en la cola (casi nada depende del tamaño). Tirarlo dejaba, tras
// ajustar la ventana o la calidad, humos y roturas sin preparar hasta el primer choque
export function forgetPrep(keep = false) {
  if (!keep) soon.length = later.length = 0;
  done.clear();
}
// used: ms que ya gastó este fotograma · calm: menú (hay tiempo de sobra)
let skip = 0;
// frame: ms de un fotograma en esta pantalla (6,9 a 144 Hz: ahí se avanza en trozos más cortos)
export function runPrep(used, calm = false, frame = 16.7) {
  if (!ui.length && !soon.length && !later.length) return;
  // en partida, un fotograma cargado no prepara nada (pero nunca más de 6 seguidos sin avanzar)
  const room = calm ? 7 : Math.min(3, frame * 0.2, 7 - used);
  if (room < 0.8 && ++skip < 6) return;
  skip = 0;
  const end = performance.now() + room;
  do {
    try {
      (ui.shift() ?? soon.shift() ?? later.shift())();
    } catch (e) {
      console.error('[prep]', e); // si uno falla, se pintará al hacer falta; el fotograma sigue
    }
  } while ((ui.length || soon.length || later.length) && performance.now() < end);
}
onRebake(() => forgetPrep());
