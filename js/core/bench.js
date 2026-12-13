// BANCO DE PRUEBAS (añade ?bench=1 a la dirección del juego).
//
// Cuenta las ÓRDENES DE DIBUJO que el juego manda al navegador en cada fotograma, repartidas
// por tipo. En el celular el límite no son los píxeles sino el NÚMERO de órdenes: Chrome las
// procesa en un solo hilo de dibujo (chrome://gpu → «Multiple Raster Threads: Disabled»), así
// que mil órdenes pequeñas lo saturan aunque la resolución sea baja. Por eso bajar la
// resolución casi no cambia los FPS y sí lo hace mover el dibujo al lote de WebGL.
//
// Sirve para comparar el antes y el después de cada etapa en el propio teléfono:
//   · imágenes   drawImage (sprites, brillos, estrellas, fondo)
//   · rellenos   fill y fillRect
//   · trazos     stroke
//   · degradados createLinearGradient y createRadialGradient (se crean por fotograma)
//   · lectura    getImageData y putImageData (obligan a esperar a la tarjeta gráfica)
//   · lotes GL   envíos reales a la tarjeta desde el lote de WebGL
// «órdenes» es la suma de las que cuestan en el hilo de dibujo (todo menos los lotes).
//
// Sin ?bench=1 no se engancha nada: coste cero en una partida normal.

export const BENCH = /[?&]bench=(1|copy)\b/.test(location.search);
// ?bench=copy: además dibuja COPIAS EXTRA de la capa WebGL sobre el lienzo 2D, para medir
// en el propio teléfono lo que cuesta esa copia. Hoy el juego hace una por fotograma, y de
// su coste depende cómo se reparte el dibujo en la última etapa: si cuatro copias de más
// apenas bajan los FPS, la copia es barata y el fondo puede ir en su propia pasada; si los
// hunden, hay que llevarlo todo a un solo lienzo WebGL.
export const BENCH_COPIES = /[?&]bench=copy\b/.test(location.search) ? 4 : 0;

const KEYS = ['img', 'fill', 'stroke', 'grad', 'text', 'read'];
const cur = {}; // órdenes del fotograma en curso
const sum = {}; // acumulado de la ventana de medición
for (const k of KEYS) cur[k] = sum[k] = 0;
let frames = 0;
let glDraws = 0;
let glUploads = 0;
let worst = 0; // el fotograma con más órdenes de la ventana
let out = '';

// Métodos de Canvas 2D agrupados por lo que cuestan
const GROUPS = {
  img: ['drawImage'],
  fill: ['fill', 'fillRect'],
  stroke: ['stroke', 'strokeRect'],
  grad: ['createLinearGradient', 'createRadialGradient', 'createPattern'],
  text: ['fillText', 'strokeText'],
  read: ['getImageData', 'putImageData'],
};

// Engancha los métodos del contexto 2D. Solo cuenta los lienzos del juego (id que empieza
// por «game»): las vistas del hangar o del manual no entran en la medida.
export function initBench() {
  if (!BENCH || typeof CanvasRenderingContext2D === 'undefined') return;
  const P = CanvasRenderingContext2D.prototype;
  for (const [key, names] of Object.entries(GROUPS)) {
    for (const m of names) {
      const orig = P[m];
      if (typeof orig !== 'function') continue;
      P[m] = function bench(...args) {
        if (this.canvas?.id?.startsWith('game')) cur[key]++;
        return orig.apply(this, args);
      };
    }
  }
  document.body.classList.add('is-bench');
}

// Una vez por fotograma dibujado, con las estadísticas del lote de WebGL (o null)
export function benchFrame(gl) {
  if (!BENCH) return;
  let n = 0;
  for (const k of KEYS) {
    sum[k] += cur[k];
    n += cur[k];
    cur[k] = 0;
  }
  if (n > worst) worst = n;
  if (gl) {
    glDraws += gl.draws ?? 0;
    glUploads += gl.uploads ?? 0;
  }
  frames++;
}

// Texto del panel. Se llama cada ~0,5 s; devuelve el último resultado si aún no hay ventana.
export function benchText() {
  if (!BENCH) return '';
  if (frames) {
    const f = frames;
    const per = (k) => Math.round(sum[k] / f);
    const total = KEYS.reduce((a, k) => a + sum[k], 0) / f;
    out = `órdenes/f ${Math.round(total)} (pico ${worst}) · img ${per('img')} · relleno ${per('fill')} · trazo ${per('stroke')} · degr ${per('grad')} · lectura ${per('read')} · lotes GL ${Math.round(glDraws / f)}${glUploads ? ` · subidas ${(glUploads / f).toFixed(1)}` : ''}`;
    for (const k of KEYS) sum[k] = 0;
    frames = glDraws = glUploads = worst = 0;
  }
  return out;
}
