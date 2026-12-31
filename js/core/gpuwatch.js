// VIGILA LA TARJETA GRÁFICA. Cuando el navegador la pierde (reinicio del controlador, falta de
// memoria, suspensión, app en segundo plano), avisa al juego para que se pause, y al volver, para
// que rehaga sus imágenes (core/baked.js).
//   señales   'contextlost' / 'contextrestored' del lienzo del juego (2D) y 'webglcontextlost'
//             de la capa WebGL (PC); en los navegadores que no avisan (celulares al volver a la
//             app), un lienzo TESTIGO: si perdió su color, los demás también
let probe = null;
let fell = null;
// Caída durante la carga en PC (los celulares sueltan la gráfica al cambiar de app: eso no cuenta): la
// próxima vez se carga en modo prudente, un paso más (index.html · __gpuLv)
const LV = 'ds2:gpuMode';
function note() {
  // en el modo mixto la gráfica sigue trabajando en la partida: se vigila más rato
  if (performance.now() > (window.__gpuLv === 1 ? 300000 : 60000) || document.hidden || matchMedia('(pointer: coarse)').matches) return;
  try {
    const n = Math.min(3, (window.__gpuLv || 0) + 1);
    if (+localStorage.getItem(LV) >= 3) return;
    localStorage.setItem(LV, n);
    console.warn(`[gpu] próxima carga: modo prudente ${n}`);
  } catch {
    // sin almacenamiento
  }
}
const N = 300; // los lienzos pequeños no van a la gráfica: el testigo tiene que ir
function plant() {
  probe = Object.assign(document.createElement('canvas'), { width: N, height: N });
  const g = probe.getContext('2d', { gpu: true });
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, N, N);
  probe.addEventListener('contextlost', () => fell?.('testigo'));
}
// Leerlo obliga a esperar a la gráfica: solo al volver al juego, nunca en plena partida
function faded() {
  if (!probe) return false;
  try {
    const g = probe.getContext('2d', { gpu: true });
    return !!g.isContextLost?.() || g.getImageData(N >> 1, N >> 1, 1, 1).data[3] < 200;
  } catch {
    return false;
  }
}

export function watchGPU(canvas, { onLost, onBack }) {
  let down = false;
  let timers = [];
  const lost = (why) => {
    if (!down) {
      console.warn(`[gpu] el navegador reinició la gráfica (${why} · modo ${window.__gpuLv || 0} · ${(performance.now() / 1000).toFixed(1)} s): se rehacen las imágenes`);
      note();
    }
    down = true;
    onLost();
  };
  // Varios intentos: los lienzos no vuelven todos a la vez y el primero puede llegar pronto
  const back = () => {
    timers.forEach(clearTimeout);
    timers = [0, 700, 2500].map((ms, i) => setTimeout(() => {
      if (canvas.getContext('2d').isContextLost?.()) return;
      onBack();
      plant();
      if (i === 2) down = false;
    }, ms));
  };
  canvas.addEventListener('contextlost', () => lost('2d')); // (sin preventDefault: así se restaura)
  canvas.addEventListener('contextrestored', back);
  const check = () => {
    if (document.hidden || down) return;
    if (faded()) {
      lost('testigo');
      back();
    } else plant();
  };
  // en modo 2 los lienzos no están en la gráfica y no avisan: avisa el testigo
  fell = (why) => {
    if (down) return;
    lost(why);
    back();
  };
  document.addEventListener('visibilitychange', () => setTimeout(check, 60));
  addEventListener('pageshow', (e) => e.persisted && check());
  plant();
  return {
    // la capa WebGL perdió su contexto: cayó la gráfica entera, aunque el 2D no avise
    webglLost() {
      lost('webgl');
      back();
    },
  };
}
