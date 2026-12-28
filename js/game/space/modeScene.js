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
import { baked } from '../../core/baked.js';
import { rgba } from '../color.js';

const vig = baked(new Map());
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

// Píxeles de dispositivo, transformación identidad. Después del cielo, antes del mundo.
export function drawModeAtmosphere(ctx, G, rt, w, h) {
  if (G.phase === 'menu' || !G.mode || G.mode === 'normal') return;
  if (G.mode === 'hunt') {
    // La Cacería: penumbra magenta que late más fuerte con una Maraña delante
    ctx.globalAlpha = G.tangle ? 0.5 + 0.14 * Math.sin(rt * 2.2) : 0.3 + 0.06 * Math.sin(rt * 0.8);
    ctx.drawImage(vignette('#be185d'), 0, 0, w, h);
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
  } else if (G.mode === 'kessler') {
    const k = Math.min(1, G.saturation);
    ctx.globalAlpha = 0.28 + 0.4 * k + 0.12 * Math.sin(rt * (1.2 + k * 5));
    ctx.drawImage(vignette(k > 0.8 ? '#ef4444' : '#f59e0b'), 0, 0, w, h);
  }
  ctx.globalAlpha = 1;
}

// Kessler (coordenadas del mundo): el reloj es la basura. Un arco alrededor de la órbita se
// llena con la saturación: verde → ámbar → rojo que parpadea
export function drawKesslerGauge(ctx, G, rt, R, lw) {
  if (G.mode !== 'kessler' || G.phase === 'menu') return;
  const k = Math.max(0, Math.min(1, G.saturation));
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(251,191,36,.12)';
  ctx.lineWidth = lw * 4;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = k > 0.8 ? '#f87171' : k > 0.45 ? '#fbbf24' : '#34d399';
  ctx.globalAlpha = k > 0.8 ? 0.65 + 0.35 * Math.sin(rt * 11) : 0.75;
  ctx.beginPath();
  ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}
