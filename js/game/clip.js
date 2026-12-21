// CLIP DEL MEJOR MOMENTO — para compartir en TikTok, Shorts o Reels.
//
// Cuando empieza una reacción en cadena (3.ª pieza), se graban los siguientes 6 s de la
// partida. De todas las grabaciones de la partida se queda la de la cadena más larga, y el
// informe final ofrece «Guardar clip». El vídeo lleva el nombre del juego y el tamaño de la
// cadena sobreimpresos.
//
// Coste: solo mientras graba (unos segundos por cadena), una copia reducida del lienzo y un
// rótulo por fotograma; el resto del tiempo, nada. Se desactiva en calidad baja y donde el
// navegador no sabe grabar un lienzo (sin captureStream o sin MediaRecorder).
import { on } from '../core/events.js';

const DUR = 6000; // ms por grabación
const C = { G: null, src: null, comp: null, g: null, rec: null, chunks: [], n: 0, best: null, mime: '', stopT: 0 };

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) {
    if (MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return '';
}

export function initClip(G, canvas) {
  C.G = G;
  C.src = canvas;
  C.mime = pickMime();
  if (!C.mime || !HTMLCanvasElement.prototype.captureStream) return;
  const ok = () => G.phase === 'playing' && !document.body.classList.contains('lowfx');
  // empieza ANTES de la cadena: con un pulso que lanza 3+ piezas o con el primer eslabón
  on('pulse', (e) => e.hits >= 3 && !C.rec && ok() && start());
  on('carom', (e) => {
    if (!C.rec && e.n === 2 && ok()) start();
    if (!C.rec) return;
    C.n = Math.max(C.n, e.n);
    C.live = e.n;
    C.liveT = performance.now();
  });
  on('gameover', () => {
    // la partida terminó: la grabación en curso se cierra poco después (se ve la derrota)
    if (C.rec) {
      clearTimeout(C.stopT);
      C.stopT = setTimeout(stop, 1200);
    }
  });
}

export const canClip = () => !!C.mime;
export const bestClip = () => C.best;
export function resetClip() {
  if (C.rec) stop(true);
  C.best = null;
}

function start() {
  const s = C.src;
  // vídeo reducido: el lado corto a 540 px (suficiente para redes y ligero de codificar)
  const k = Math.min(1, 540 / Math.min(s.width, s.height));
  const w = Math.round((s.width * k) / 2) * 2;
  const h = Math.round((s.height * k) / 2) * 2;
  if (!C.comp) C.comp = document.createElement('canvas');
  C.comp.width = w;
  C.comp.height = h;
  C.g = C.comp.getContext('2d');
  try {
    const stream = C.comp.captureStream(30);
    C.rec = new MediaRecorder(stream, { mimeType: C.mime, videoBitsPerSecond: 3_000_000 });
  } catch {
    C.rec = null;
    C.mime = ''; // este navegador no puede: no se vuelve a intentar
    return;
  }
  C.chunks = [];
  C.n = 0;
  C.live = 0;
  C.rec.ondataavailable = (e) => e.data.size && C.chunks.push(e.data);
  C.rec.onstop = () => {
    const n = C.n;
    const blob = new Blob(C.chunks, { type: C.mime.split(';')[0] });
    C.chunks = [];
    // solo se guarda si hubo cadena (3+) y es la mejor de la partida
    if (!C.discard && n >= 3 && blob.size > 0 && (!C.best || n > C.best.n)) C.best = { blob, n, ext: C.mime.includes('mp4') ? 'mp4' : 'webm' };
    C.discard = false;
  };
  C.discard = false;
  C.rec.start();
  C.stopT = setTimeout(stop, DUR);
}

function stop(discard = false) {
  clearTimeout(C.stopT);
  if (!C.rec) return;
  C.discard = discard;
  try {
    if (C.rec.state !== 'inactive') C.rec.stop();
  } catch {
    // ya estaba parado
  }
  C.rec = null;
}

// Tras dibujar cada fotograma: copia reducida + rótulo (solo mientras graba)
export function tickClip() {
  if (!C.rec) return;
  const g = C.g;
  const w = C.comp.width;
  const h = C.comp.height;
  g.drawImage(C.src, 0, 0, w, h);
  const fs = Math.round(Math.min(w, h) * 0.05);
  g.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(2,6,23,.55)';
  g.fillRect(0, h - fs * 2.1, w, fs * 2.1);
  g.fillStyle = '#ffffff';
  g.fillText('DEBRIS SURGE 2.0', w / 2, h - fs * 0.7);
  // puntaje arriba y el contador de la cadena mientras crece (el HUD no sale en el vídeo)
  g.textAlign = 'left';
  g.font = `700 ${Math.round(fs * 0.9)}px "JetBrains Mono", monospace`;
  g.fillText(C.G.score.toLocaleString(), fs * 0.6, fs * 1.4);
  const age = (performance.now() - C.liveT) / 1000;
  if (C.live >= 2 && age < 1.1) {
    const big = Math.round(fs * (2.2 + Math.min(C.live, 20) * 0.06) * (age < 0.12 ? 1 + (0.12 - age) * 3 : 1));
    g.globalAlpha = Math.min(1, (1.1 - age) * 3);
    g.textAlign = 'center';
    g.font = `800 ${big}px "Space Grotesk", system-ui, sans-serif`;
    g.lineWidth = Math.max(2, big * 0.08);
    g.strokeStyle = C.live >= 12 ? '#e879f9' : C.live >= 8 ? '#f43f5e' : C.live >= 5 ? '#fb923c' : '#fde68a';
    g.strokeText(`×${C.live}`, w / 2, h * 0.3);
    g.fillText(`×${C.live}`, w / 2, h * 0.3);
    g.globalAlpha = 1;
  }
}
