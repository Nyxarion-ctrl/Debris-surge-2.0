// Worker de texturas de planetas: genera el mapa (superficie, nubes, luces) fuera del hilo
// principal y lo devuelve como buffers transferibles (sin copias).
import { genTexture } from './planets.js';

onmessage = (e) => {
  const { key, type, seed, quality } = e.data;
  try {
    const out = genTexture(type, seed, quality);
    const bufs = Object.values(out).filter((v) => v?.buffer).map((v) => v.buffer);
    postMessage({ key, out }, bufs);
  } catch {
    postMessage({ key, out: null });
  }
};
