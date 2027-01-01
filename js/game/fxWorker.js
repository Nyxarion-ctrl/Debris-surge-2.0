// Hilo de los efectos (solo celular y tablet): pinta las tiras de vida, las explosiones y los golpes
// contra el planeta fuera del hilo del juego. Lo dirige game/studio.js.
// Primero lo que puede verse antes: explosión · golpe · vida
const queues = [[], [], []];
const PRIO = { blast: 0, hit: 1, life: 2 };
let paint = null; // tipo → (encargo, dibujo) → lienzo
let busy = false;

function next() {
  const q = queues.find((l) => l.length);
  if (!q) return void (busy = false);
  busy = true;
  const job = q[0];
  const f = job.f++;
  let end = job.f >= job.n;
  try {
    const bmp = paint[job.kind](job, f).transferToImageBitmap();
    postMessage({ id: job.id, f, bmp }, [bmp]);
  } catch (e) {
    postMessage({ id: job.id, f, fail: String(e) });
    end = true;
  }
  if (end) q.shift();
  setTimeout(next, 0); // deja entrar encargos más urgentes
}

let ready = null;
onmessage = async ({ data: m }) => {
  if (m.start) {
    self.document = { createElement: () => new OffscreenCanvas(1, 1) };
    const get = OffscreenCanvas.prototype.getContext; // en memoria: la gráfica queda para el juego
    OffscreenCanvas.prototype.getContext = function (type, o) {
      return get.call(this, type, { ...o, willReadFrequently: true });
    };
    self.matchMedia = () => ({ matches: true });
    // sprites.js SIEMPRE primero: él y sus dibujos (art/) se importan entre sí, y si llegaba antes otro
    // de ellos (dependía de la red) este hilo moría y todo volvía a pintarse en el juego: tirones
    ready = import('./sprites.js').then(() => Promise.all([import('./art/live.js'), import('./art/blasts.js'), import('./planethit.js')]));
    try {
      const [L, B, H] = await ready;
      paint = {
        life: (j, f) => L.paintRow(j.key, f),
        blast: (j, f) => B.paintFrame(B.recipe(j.key, j.color), j.w, f),
        hit: (j, f) => H.paintCell(j.key, j.sk, j.px, f),
      };
      postMessage({ up: 1 });
      if (!busy) next();
    } catch (e) {
      postMessage({ dead: String(e) });
    }
    return;
  }
  queues[PRIO[m.kind]].push({ ...m, f: 0 });
  if (paint && !busy) next();
};
