// AMBIENTE DE CADA MODO — el escenario cuenta en qué modo estás sin leer nada.
//   CAOS   tormenta roja: viñeta carmesí que late despacio y brasas lejanas que cruzan
//          el fondo en diagonal (el sistema está en peligro)
//   BLITZ  contrarreloj dorado: viñeta ámbar y un RELOJ ORBITAL (arco dorado alrededor del
//          anillo que se vacía con el tiempo). En los últimos 15 s la viñeta se vuelve roja
//          y late cada vez más rápido
//   CADENA turquesa: viñeta que respira despacio; con 3 pulsos o menos se vuelve roja y
//          late (te estás quedando sin pulsos)
//   SEÑAL  violeta: viñeta tenue con interferencias (bandas de señal que cruzan la pantalla
//          de arriba abajo cada pocos segundos, como una transmisión que llega con ruido)
// Coste mínimo: una imagen de viñeta precalculada (estirada a la pantalla), unas pocas
// líneas y un arco. En calidad Ligera las brasas se omiten.
import { rgba } from '../color.js';

const vig = new Map();
function vignette(color) {
  let c = vig.get(color);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 60, 128, 128, 182);
  gr.addColorStop(0, rgba(color, 0));
  gr.addColorStop(0.65, rgba(color, 0.18));
  gr.addColorStop(1, rgba(color, 0.75));
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  vig.set(color, c);
  return c;
}

// Brasas de la tormenta (posiciones fijas, se mueven en bucle): 0..1 de pantalla
const EMBERS = Array.from({ length: 7 }, (_, i) => ({ x: (i * 0.37) % 1, y: (i * 0.61) % 1, v: 0.025 + (i % 3) * 0.012, l: 0.05 + (i % 4) * 0.02 }));

// Píxeles de dispositivo, transformación identidad. Después del cielo, antes del mundo.
export function drawModeAtmosphere(ctx, G, rt, w, h) {
  if (G.phase === 'menu' || !G.mode || G.mode === 'normal') return;
  if (G.mode === 'caos') {
    ctx.globalAlpha = 0.55 + 0.2 * Math.sin(rt * 0.9);
    ctx.drawImage(vignette('#e11d48'), 0, 0, w, h);
    if (G.quality !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fb7185';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1, w / 900);
      ctx.beginPath();
      for (const e of EMBERS) {
        const t = (e.x + rt * e.v) % 1.2;
        const x = (t - 0.1) * w;
        const y = ((e.y + t * 0.5) % 1) * h;
        ctx.moveTo(x, y);
        ctx.lineTo(x - e.l * w, y - e.l * w * 0.5);
      }
      ctx.globalAlpha = 0.18;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'butt';
    }
  } else if (G.mode === 'chain') {
    const low = G.pulses <= 3;
    ctx.globalAlpha = low ? 0.5 + 0.18 * Math.sin(rt * 6) : 0.34 + 0.08 * Math.sin(rt * 0.7);
    ctx.drawImage(vignette(low ? '#ef4444' : '#14b8a6'), 0, 0, w, h);
  } else if (G.mode === 'daily') {
    ctx.globalAlpha = 0.32 + 0.06 * Math.sin(rt * 0.8);
    ctx.drawImage(vignette('#7c3aed'), 0, 0, w, h);
    // interferencia: una banda clara que baja por la pantalla durante 1,2 s cada 7 s
    const p = (rt % 7) / 1.2;
    if (p < 1 && G.quality !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.07 * Math.sin(p * Math.PI);
      ctx.fillStyle = '#c4b5fd';
      ctx.fillRect(0, p * h * 1.2 - h * 0.1, w, h * 0.035);
      ctx.fillRect(0, p * h * 1.2 - h * 0.16, w, h * 0.008);
      ctx.globalCompositeOperation = 'source-over';
    }
  } else if (G.mode === 'blitz') {
    const late = G.timeLeft < 15;
    const sp = late ? 3 + (15 - G.timeLeft) * 0.6 : 1.2;
    ctx.globalAlpha = (late ? 0.6 : 0.45) + 0.15 * Math.sin(rt * sp);
    ctx.drawImage(vignette(late ? '#ef4444' : '#f59e0b'), 0, 0, w, h);
  }
  ctx.globalAlpha = 1;
}

// Reloj orbital del Blitz (coordenadas del mundo): arco dorado que se vacía con el tiempo
export function drawBlitzClock(ctx, G, rt, R, lw) {
  if (G.mode !== 'blitz' || G.phase === 'menu') return;
  const total = G.modeCfg.time || 90;
  const k = Math.max(0, Math.min(1, G.timeLeft / total));
  const late = G.timeLeft < 15;
  const col = late ? '#f87171' : '#fbbf24';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(251,191,36,.12)';
  ctx.lineWidth = lw * 3;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.globalAlpha = late ? 0.6 + 0.4 * Math.sin(rt * 10) : 0.7;
  ctx.beginPath();
  ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}
