// ESTUDIO (solo celular y tablet) · la vida de las piezas, las explosiones y los golpes contra el
// planeta se pintan en otro hilo (fxWorker.js).
// Pintar uno de esos dibujos ocupa a un teléfono 10–100 ms. Se hacían en el hilo del juego cada vez que
// entraba una pieza nueva: al juntarse varias, la partida daba tirones. Aquí se encargan y llegan
// hechos; mientras, el juego sigue. En PC todo queda como estaba.
let w = null;
let up = false;
let n = 0;
const bad = new Set(); // lo que falló una vez se pinta siempre en el juego
const jobs = new Map(); // encargo → { got(f, imagen), lost() }

const close = () => {
  w?.terminate();
  w = null;
  up = false;
  const L = [...jobs.values()];
  jobs.clear();
  for (const j of L) j.lost(); // lo que no llegó se pinta en el juego, como antes
};
export function openStudio() {
  if (w || !matchMedia('(pointer: coarse)').matches || typeof OffscreenCanvas !== 'function') return;
  try {
    const me = (w = new Worker(new URL('./fxWorker.js', import.meta.url), { type: 'module' }));
    me.onmessage = ({ data: m }) => {
      if (me !== w) return void m.bmp?.close();
      if (m.up) return void (up = true);
      if (m.dead) return close();
      const j = jobs.get(m.id);
      if (!j) return void m.bmp?.close();
      if (m.fail) {
        jobs.delete(m.id);
        bad.add(j.k);
        console.warn('[estudio]', j.k, m.fail);
        return j.lost();
      }
      if (m.f + 1 >= j.n) jobs.delete(m.id);
      j.got(m.f, m.bmp);
    };
    me.onerror = () => { if (me === w) close(); };
    me.postMessage({ start: 1 });
  } catch {
    close();
  }
}
export const studioUp = () => up;
// job: { kind, key, n dibujos, … } · false si no hay estudio: se pinta aquí mismo
export function order(job, got, lost) {
  const k = job.kind + job.key;
  if (!up || bad.has(k)) return false;
  const id = ++n;
  jobs.set(id, { got, lost, n: job.n, k });
  w.postMessage({ ...job, id });
  return true;
}
