// CLIP DEL MEJOR MOMENTO — para compartir en TikTok, Shorts o Reels.
//
// Cuando empieza una reacción en cadena (3.ª pieza), se graban los siguientes 6 s de la
// partida. De todas las grabaciones de la partida se queda la de la cadena más larga, y el
// informe final ofrece «Guardar clip». El vídeo lleva el nombre del juego y el tamaño de la
// cadena sobreimpresos.
//
// Coste: solo mientras graba (unos segundos por cadena) y solo 30 copias por segundo (las
// que guarda el vídeo, aunque la pantalla vaya a 60/120 Hz): la copia reducida del lienzo,
// la franja del título ya horneada (1 drawImage) y los textos con sus cadenas en caché (sin
// basura por fotograma). El resto del tiempo, nada. Se desactiva en calidad baja y donde el
// navegador no sabe grabar un lienzo (sin captureStream o sin MediaRecorder).
import { on } from '../core/events.js';

const DUR = 6000; // ms por grabación
const FRAME = 1000 / 30 - 3; // ms entre copias: 30 por segundo, con margen para el vsync
const C = {
  G: null, src: null, comp: null, g: null, rec: null, chunks: [], n: 0, best: null, mime: '', stopT: 0,
  lastT: 0, band: null, bandY: 0, fs: 0, fScore: '', sc: -1, scS: '', live: 0, liveT: 0, liveS: '', big: 0, fBig: '',
};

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
    C.liveS = `×${e.n}`;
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
  // opaco: el vídeo no tiene transparencia y así componer y codificar cuesta menos
  C.g = C.comp.getContext('2d', { alpha: false });
  bake(w, h);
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
  C.lastT = 0;
  C.sc = -1;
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

// Lo que no cambia en toda la grabación se prepara una vez: la franja con el título y las
// fuentes. Se rehace solo si cambia el tamaño del vídeo.
function bake(w, h) {
  const fs = Math.round(Math.min(w, h) * 0.05);
  C.fs = fs;
  C.fScore = `700 ${Math.round(fs * 0.9)}px "JetBrains Mono", monospace`;
  const bh = Math.ceil(fs * 2.1);
  if (!C.band) C.band = document.createElement('canvas');
  if (C.band.width === w && C.band.height === bh) return;
  C.band.width = w;
  C.band.height = bh;
  C.bandY = h - bh;
  const b = C.band.getContext('2d');
  b.fillStyle = 'rgba(2,6,23,.55)';
  b.fillRect(0, 0, w, bh);
  b.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`;
  b.textAlign = 'center';
  b.fillStyle = '#ffffff';
  b.fillText('DEBRIS SURGE 2.0', w / 2, bh - fs * 0.7);
}

// Tras dibujar cada fotograma: copia reducida + rótulos (solo mientras graba, 30 por segundo)
export function tickClip() {
  if (!C.rec) return;
  const now = performance.now();
  if (now - C.lastT < FRAME) return;
  C.lastT = now;
  const g = C.g;
  const w = C.comp.width;
  const h = C.comp.height;
  const fs = C.fs;
  g.drawImage(C.src, 0, 0, w, h);
  g.drawImage(C.band, 0, C.bandY);
  // puntaje arriba y el contador de la cadena mientras crece (el HUD no sale en el vídeo)
  const sc = C.G.score;
  if (sc !== C.sc) {
    C.sc = sc;
    C.scS = sc.toLocaleString();
  }
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  g.font = C.fScore;
  g.fillText(C.scS, fs * 0.6, fs * 1.4);
  const age = (now - C.liveT) / 1000;
  if (C.live >= 2 && age < 1.1) {
    const big = Math.round(fs * (2.2 + Math.min(C.live, 20) * 0.06) * (age < 0.12 ? 1 + (0.12 - age) * 3 : 1));
    if (big !== C.big) {
      C.big = big;
      C.fBig = `800 ${big}px "Space Grotesk", system-ui, sans-serif`;
    }
    g.globalAlpha = Math.min(1, (1.1 - age) * 3);
    g.textAlign = 'center';
    g.font = C.fBig;
    g.lineWidth = Math.max(2, big * 0.08);
    g.strokeStyle = C.live >= 12 ? '#e879f9' : C.live >= 8 ? '#f43f5e' : C.live >= 5 ? '#fb923c' : '#fde68a';
    g.strokeText(C.liveS, w / 2, h * 0.3);
    g.fillText(C.liveS, w / 2, h * 0.3);
    g.globalAlpha = 1;
  }
}
