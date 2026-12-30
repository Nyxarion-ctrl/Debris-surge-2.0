// TALLER · los originales de las piezas se hacen en un hilo aparte (artWorker.js)
// Calcularlos en el hilo del juego, aunque fuera a trozos, le quitaba tiempo a la partida: en un
// celular son unos 13 s de cálculo. Aquí solo se piden y se guardan al llegar.
// Sin hilos (navegador antiguo) se hacen en el juego, de una en una y solo con el menú a la vista.
import { onRebake } from '../core/baked.js';
import { prep } from '../core/prep.js';
import { G } from '../core/state.js';
import { STORES, KEYS, ready, known, step, stone, isRelief } from './originals.js';

let worker = null;
const wait = new Map(); // clave → qué hacer cuando llegue

const arrive = (k) => {
  const L = wait.get(k);
  if (!L) return;
  wait.delete(k);
  for (const fn of L) fn();
};
const close = () => {
  worker?.terminate();
  worker = null;
  for (const k of [...wait.keys()]) arrive(k);
};

function alone() { // una pieza entera antes de empezar otra: comparten lienzos de trabajo
  const L = KEYS.filter((k) => !ready(k));
  let n = 0;
  const go = () => {
    if (G.phase === 'playing') return void setTimeout(() => prep(`ws${n++}`, go), 1000);
    const k = L[0];
    if (!k) return;
    if (ready(k) || !isRelief(k) || !step(k)) {
      if (!ready(k) && !isRelief(k)) stone(k);
      L.shift();
    }
    prep(`ws${n++}`, go);
  };
  prep(`ws${n++}`, go);
}

export function openWorkshop() {
  close();
  try {
    if (typeof OffscreenCanvas !== 'function' || !new OffscreenCanvas(1, 1).getContext('2d')) return alone();
    const w = (worker = new Worker(new URL('./artWorker.js', import.meta.url), { type: 'module' }));
    w.onmessage = ({ data: m }) => {
      if (w !== worker) return;
      if (m.fail) return fall();
      if (m.done) return close(); // libera su memoria
      for (const { s, id, bmp } of m.list) if (!STORES[s].has(id)) STORES[s].set(id, bmp);
      arrive(m.k);
    };
    const fall = () => {
      if (w !== worker) return;
      close();
      alone();
    };
    w.onerror = fall;
    w.postMessage({ keys: KEYS.filter((k) => !ready(k)), touch: matchMedia('(pointer: coarse)').matches });
  } catch {
    close();
    alone();
  }
}
// fn cuando el original k esté listo (ya mismo si lo está o si no hay hilo): lo pide con urgencia
export function whenReady(k, fn) {
  if (!worker || !known(k) || ready(k)) return fn();
  const L = wait.get(k);
  if (L) return void L.push(fn);
  wait.set(k, [fn]);
  worker.postMessage({ first: k });
}
let open = false;
export const startWorkshop = () => {
  open = true;
  openWorkshop();
};
onRebake(() => { if (open) openWorkshop(); }); // la gráfica se reinició: hay que rehacerlos
