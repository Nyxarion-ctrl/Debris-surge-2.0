// Worker de texturas de planetas: genera el mapa (superficie, nubes, luces) fuera del hilo
// principal y lo devuelve como buffers transferibles (sin copias).
// store: clave de la caché entre visitas (texcache.js): el planeta hogar se guarda aquí,
// fuera del hilo principal, después de enviarlo
import { genTexture } from './planetmaps.js';
import { texPut } from '../../core/texcache.js';

// writes: escrituras en curso; el hilo no se cierra hasta terminarlas (mensaje close)
let writes = Promise.resolve();
onmessage = async (e) => {
  if (e.data?.close) {
    await writes;
    close();
    return;
  }
  const { key, type, seed, quality, store } = e.data;
  try {
    const out = genTexture(type, seed, quality);
    // con caché: se envía una copia rápida (memcpy) y el original se guarda después, sin
    // retrasar la llegada del planeta a la pantalla de carga
    const send = store ? Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v?.buffer ? v.slice() : v])) : out;
    const bufs = Object.values(send).filter((v) => v?.buffer).map((v) => v.buffer);
    postMessage({ key, out: send }, bufs);
    if (store) writes = writes.then(() => texPut(store, out).done).then((ok) => ok && postMessage({ stored: store }));
  } catch {
    postMessage({ key, out: null });
  }
};
