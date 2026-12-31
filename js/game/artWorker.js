// Hilo de las piezas: calcula sus originales (art/relief.js, art/stone.js) fuera del hilo del juego y
// los devuelve como ImageBitmap transferibles. Ver game/workshop.js, que es quien lo dirige.
let queue = [];
let make = null; // clave → [[almacén, clave en él, lienzo]]

const next = () => {
  const k = queue.shift();
  if (k === undefined) return postMessage({ done: 1 });
  try {
    const list = make(k).map(([s, id, cv]) => ({ s, id, bmp: cv.transferToImageBitmap() }));
    postMessage({ k, list }, list.map((o) => o.bmp));
  } catch {
    postMessage({ k, list: [] }); // esa se calculará al hacer falta, como si no hubiera hilo
  }
  setTimeout(next, 0); // deja pasar los avisos de urgencia
};

onmessage = async ({ data: m }) => {
  if (m.first) { // está por verse: pasa delante
    const i = queue.indexOf(m.first);
    if (i > 0) queue.unshift(...queue.splice(i, 1));
    return;
  }
  queue = m.keys;
  // el dibujo solo pide al documento lienzos nuevos
  self.document = { createElement: () => new OffscreenCanvas(1, 1) };
  // todo en memoria, nada en la tarjeta gráfica: son 125 dibujos seguidos con lecturas, justo mientras
  // la página carga, y no debe competir con ella por la gráfica
  const get = OffscreenCanvas.prototype.getContext;
  OffscreenCanvas.prototype.getContext = function (type, o) {
    return get.call(this, type, { ...o, willReadFrequently: true });
  };
  self.matchMedia = () => ({ matches: m.touch });
  try {
    ({ make } = await import('./originals.js'));
    next();
  } catch (e) {
    postMessage({ fail: String(e) });
  }
};
