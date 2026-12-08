// Estela de iones del satélite: búfer circular de posiciones recientes dibujado como
// cinta que se afina y se desvanece, con chispas en los tramos rápidos. Sin objetos nuevos por frame.
import { glowDot } from './sprites.js';
import { rgba } from './color.js';

const N = 28; // puntos guardados
const STEP = 1 / 60; // muestreo fijo: la estela no depende de los FPS
const xs = new Float32Array(N);
const ys = new Float32Array(N);
const sp = new Float32Array(N); // velocidad en ese punto (para el grosor/brillo)
let head = 0;
let count = 0;
let acc = 0;

export function resetTrail(x, y) {
  xs.fill(x);
  ys.fill(y);
  sp.fill(0);
  count = 0;
  head = 0;
}

export function pushTrail(x, y, speed, dt) {
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    head = (head + 1) % N;
    xs[head] = x;
    ys[head] = y;
    sp[head] = speed;
    if (count < N) count++;
  }
}

// Coordenadas de mundo. width: grosor base en unidades de mundo.
export function drawTrail(ctx, skin, width) {
  if (count < 3) return;
  const c = skin.colors;
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  let px = xs[head];
  let py = ys[head];
  for (let i = 1; i < count; i++) {
    const k = (head - i + N) % N;
    const t = 1 - i / count; // 1 cerca de la nave → 0 al final
    const fast = Math.min(1, sp[k] * 2.2);
    ctx.strokeStyle = rgba(i < 4 ? c.flame : c.glow, t * (0.25 + fast * 0.55));
    ctx.lineWidth = width * t * (0.6 + fast * 0.8);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(xs[k], ys[k]);
    ctx.stroke();
    // Chispas de iones en los tramos rápidos
    if (fast > 0.45 && i % 5 === 0) {
      const s = width * 1.6 * t;
      ctx.globalAlpha = t;
      ctx.drawImage(glowDot(c.a), xs[k] - s, ys[k] - s, s * 2, s * 2);
      ctx.globalAlpha = 1;
    }
    px = xs[k];
    py = ys[k];
  }
  ctx.lineCap = 'butt';
  ctx.globalCompositeOperation = 'source-over';
}
