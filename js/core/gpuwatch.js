// VIGILA LA TARJETA GRÁFICA. Cuando el navegador la pierde (reinicio del controlador, falta de
// memoria, suspensión, app en segundo plano), avisa al juego para que se pause, y al volver, para
// que rehaga sus imágenes (core/baked.js).
//   señales   'contextlost' / 'contextrestored' del lienzo del juego (2D) y 'webglcontextlost'
//             de la capa WebGL (PC); en los navegadores que no avisan (celulares al volver a la
//             app), un lienzo TESTIGO: si perdió su color, los demás también
let probe = null;
const N = 300; // los lienzos pequeños no van a la gráfica: el testigo tiene que ir
function plant() {
  probe = Object.assign(document.createElement('canvas'), { width: N, height: N });
  const g = probe.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, N, N);
}
// Leerlo obliga a esperar a la gráfica: solo al volver al juego, nunca en plena partida
function faded() {
  if (!probe) return false;
  try {
    const g = probe.getContext('2d');
    return !!g.isContextLost?.() || g.getImageData(N >> 1, N >> 1, 1, 1).data[3] < 200;
  } catch {
    return false;
  }
}

export function watchGPU(canvas, { onLost, onBack }) {
  let down = false;
  let timers = [];
  const lost = (why) => {
    if (!down) console.warn(`[gpu] el navegador reinició la gráfica (${why}): se rehacen las imágenes`);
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
