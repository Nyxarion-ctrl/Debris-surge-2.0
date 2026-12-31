// ORIGINALES · cada pieza se calcula una vez a tamaño fijo y de ahí salen todos sus dibujos.
// Aquí, la lista de todos y cómo hacer uno. Lo usan el hilo aparte (artWorker.js) y, donde no se
// puede abrir, el propio juego (workshop.js)
import { STONES, RELIEFS } from './sprites.js';
import { reliefStore } from './art/relief.js';
import { stoneStore } from './art/stone.js';

export const STORES = [reliefStore, stoneStore];
const RELIEF = Object.assign({}, ...RELIEFS());

// En el orden en que hacen falta: lo de las primeras oleadas, primero
export const KEYS = (() => {
  const [normal, sat, toxic, military, cores, hulks, special, ancient, legendary, power] = RELIEFS().map(Object.keys);
  const rocks = Object.keys(STONES);
  return [...normal, ...sat, ...rocks.filter((k) => k.endsWith(':0')), ...power, ...toxic, ...cores, ...military, ...hulks, ...rocks.filter((k) => !k.endsWith(':0')), ...special, ...ancient, ...legendary];
})();
const storeOf = (k) => (RELIEF[k] ? reliefStore : stoneStore);
export const ready = (k) => storeOf(k).has(k);
export const known = (k) => !!(RELIEF[k] || STONES[k]);

let pad = null;
export function stone(k) {
  pad ??= Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d');
  STONES[k](pad);
}
// Un paso de un relieve; true mientras falte
export const step = (k) => RELIEF[k].warm();
export const isRelief = (k) => !!RELIEF[k];

// Hilo aparte: hace la pieza k entera y entrega lo nuevo
export function make(k) {
  if (RELIEF[k]) while (step(k));
  else stone(k);
  return STORES.flatMap((S, s) => {
    const L = [...S].map(([id, cv]) => [s, id, cv]);
    S.clear();
    return L;
  });
}
