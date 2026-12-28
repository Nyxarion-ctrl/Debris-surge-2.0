// Hilo de planetas: monta las esferas y compone cada planeta (giro, nubes, sombra, luces,
// halo, anillos, lunas y animaciones) fuera del hilo principal. Devuelve los compuestos de
// cada fotograma juntos, como ImageBitmap transferibles (sin copias). Ver «HILO DE PLANETAS»
// en planets.js.
import { rebake } from '../../core/baked.js';
import { workerBuild, workerDraw } from './planets.js';

onmessage = (e) => {
  const m = e.data;
  try {
    if (m.t === 'build') {
      workerBuild(m.id, m.S, m.quality, m.tex);
      postMessage({ t: 'built', id: m.id, S: m.S });
    } else if (m.t === 'rebake') {
      rebake(); // la gráfica se reinició: sus imágenes también quedaron en blanco
    } else if (m.t === 'draw') {
      const list = [];
      const bmps = [];
      for (const job of m.list) {
        const bmp = workerDraw(job);
        list.push({ id: job.id, gen: bmp ? job.gen : -1, size: job.size, rp: job.rp, part: job.part, bmp });
        if (bmp) bmps.push(bmp);
      }
      postMessage({ t: 'frames', list }, bmps);
    }
  } catch (err) {
    postMessage({ t: 'error', msg: String(err) });
  }
};
