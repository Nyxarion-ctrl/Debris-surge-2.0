// CLIP DEL MEJOR MOMENTO — para compartir en TikTok, Shorts o Reels.
//
// Dos momentos, por orden de importancia:
//   1. EL REMATE A LA MARAÑA: graba desde que al núcleo le queda un solo impacto hasta que
//      termina el remate de la nave (si se alarga, vuelve a empezar: siempre los últimos
//      segundos, nunca el combate entero)
//   2. la REACCIÓN EN CADENA más larga: 6 s desde que empieza, hasta 9 si sigue creciendo
// De toda la partida se queda un solo clip y el informe final ofrece «Guardar clip». El vídeo
// lleva el sonido del juego (si está activado), el nombre del juego y de la nave, y el rótulo
// del momento.
//
// Coste: solo mientras graba (unos segundos) y solo 30 copias por segundo (las que guarda el
// vídeo, aunque la pantalla vaya a 60/120 Hz): la copia reducida del lienzo, la franja del
// título ya horneada (1 drawImage) y los textos con sus cadenas en caché (sin basura por
// fotograma). El resto del tiempo, nada. Se desactiva en calidad baja y donde el navegador no
// sabe grabar un lienzo (sin captureStream o sin MediaRecorder).
import { onRebake } from '../core/baked.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { recordAudio } from '../audio/engine.js';

const DUR = 6; // s de juego por grabación de cadena…
const MAX = 9; // …y hasta aquí si la cadena sigue
const TAIL = 1.6; // s que se dejan tras el último eslabón
const BOSS = { max: 8, tail: 3.6 }; // s antes de reiniciar la toma del jefe · s tras vencerlo
// CELULAR: copiar la pantalla y codificar vídeo compite con el juego justo en las cadenas, que es
// cuando más se dibuja. Por eso ahí: 24 copias por segundo a menor tamaño, las cadenas graban
// desde el tercer eslabón (no con cada pulso) con un descanso entre tomas, solo se empieza si el
// juego va fluido y, si grabar lo frena, la toma se corta y no se insiste en esa sesión.
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const FPS = TOUCH ? 24 : 30;
const SIDE = TOUCH ? 432 : 540; // px del lado corto del vídeo
const FRAME = 1000 / FPS - 3; // ms entre copias, con margen para el vsync
const REST = 20; // s entre tomas de cadena (celular)
const FL = { ema: 16.7, last: 0, bad: 0, base: 16.7, strikes: 0, rest: 0 };
const fluid = () => !TOUCH || (FL.strikes < 2 && FL.ema < 18.5);
// ritmo real entre fotogramas (una resta por fotograma); corta la toma si se nota el freno
function pace(now) {
  const ms = now - FL.last;
  FL.last = now;
  if (ms > 0 && ms < 200) FL.ema += (ms - FL.ema) * 0.06;
  const j = C.job;
  if (!j || C.G.phase !== 'playing') {
    FL.bad = 0;
    return;
  }
  // el remate a La Maraña es la toma que más vale: aguanta un poco más antes de cortarse
  FL.bad = FL.ema > (j.kind === 'boss' ? 25 : 20.5) ? FL.bad + ms : 0;
  if (FL.bad > 400) {
    FL.strikes++;
    FL.bad = 0;
    stop(true);
  }
}
const C = {
  G: null, src: null, comp: null, g: null, job: null, best: null, mime: '', sound: '', stopT: 0, prev: 0,
  lastT: 0, band: null, bandY: 0, bandK: '', fs: 0, fScore: '', sc: -1, scS: '', live: 0, liveT: 0, liveS: '', big: 0, fBig: '',
};

const firstType = (list) => list.find((m) => MediaRecorder.isTypeSupported?.(m)) ?? '';
function pickMime() {
  if (typeof MediaRecorder === 'undefined') return;
  C.mime = firstType(['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']);
  C.sound = firstType(['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus']);
}

export function initClip(G, canvas) {
  C.G = G;
  C.src = canvas;
  pickMime();
  if (!C.mime || !HTMLCanvasElement.prototype.captureStream) return;
  const ok = () => G.phase === 'playing' && !G.modeCfg?.tutorial && !document.body.classList.contains('lowfx');
  // empieza ANTES de la cadena: con un pulso que lanza 3+ piezas o con el primer eslabón
  on('pulse', (e) => !TOUCH && e.hits >= 3 && !C.job && ok() && start('chain'));
  on('carom', (e) => {
    if (!C.job && (TOUCH ? e.n >= 3 && e.n > (C.best?.boss ? Infinity : (C.best?.n ?? 0) / 2) && performance.now() > FL.rest && fluid() : e.n === 2) && ok()) {
      FL.rest = performance.now() + (DUR + REST) * 1000;
      start('chain');
    }
    const j = C.job;
    if (!j) return;
    if (e.n > j.n) {
      j.n = e.n;
      j.end = Math.min(MAX, Math.max(j.end, j.t + TAIL)); // sigue creciendo: que no se corte
    }
    C.live = e.n;
    C.liveS = `×${e.n}`;
    C.liveT = performance.now();
  });
  // La Maraña: al núcleo le queda un impacto
  on('tangleHit', (e) => {
    if (e.left !== 1 || !ok() || !fluid() || C.job?.kind === 'boss') return;
    if (C.job) stop(); // la cadena en curso se guarda si vale
    start('boss');
  });
  on('tangleBreak', () => {
    if (C.job?.kind !== 'boss' && ok() && fluid()) {
      if (C.job) stop();
      start('boss');
    }
    if (!C.job) return;
    C.job.won = C.job.t;
    C.job.end = C.job.t + BOSS.tail;
  });
  on('tangleFall', () => C.job?.kind === 'boss' && stop(true));
  on('gameover', () => {
    // la partida terminó: la grabación en curso se cierra poco después (se ve la derrota)
    if (!C.job) return;
    clearTimeout(C.stopT);
    C.stopT = setTimeout(stop, 1200);
  });
}

export const canClip = () => !!C.mime;
export const bestClip = () => C.best;
export function resetClip() {
  if (C.job) stop(true);
  C.best = null;
}
// Pausa o tarjeta de mejoras: el vídeo también se detiene (no guarda una imagen quieta)
export function holdClip(v) {
  const r = C.job?.rec;
  try {
    if (v && r?.state === 'recording') r.pause();
    else if (!v && r?.state === 'paused') r.resume();
  } catch {
    // el navegador no sabe pausar: sigue grabando
  }
}

function start(kind) {
  const s = C.src;
  // vídeo reducido: el lado corto a 540 px, 432 en celular (suficiente para redes y ligero de codificar)
  const k = Math.min(1, SIDE / Math.min(s.width, s.height));
  const w = Math.round((s.width * k) / 2) * 2;
  const h = Math.round((s.height * k) / 2) * 2;
  if (!C.comp) C.comp = document.createElement('canvas');
  C.comp.width = w;
  C.comp.height = h;
  // opaco: el vídeo no tiene transparencia y así componer y codificar cuesta menos
  C.g = C.comp.getContext('2d', { alpha: false });
  bake(w, h, C.G.skin.name);
  const job = { kind, rec: null, chunks: [], n: 0, t: 0, end: kind === 'boss' ? BOSS.max : DUR, won: -1, drop: false, ship: C.G.skin.name, boss: C.G.wave.n, audio: null, mime: C.mime };
  try {
    const stream = C.comp.captureStream(FPS);
    // con el sonido del juego, si está activado y el navegador sabe guardarlo
    job.audio = C.sound ? recordAudio() : null;
    if (job.audio) {
      job.audio.stream.getAudioTracks().forEach((a) => stream.addTrack(a));
      job.mime = C.sound;
    }
    job.rec = new MediaRecorder(stream, { mimeType: job.mime, videoBitsPerSecond: TOUCH ? 2_200_000 : 3_000_000, audioBitsPerSecond: 128_000 });
  } catch {
    job.audio?.end();
    if (job.audio) C.sound = ''; // con sonido no puede: la próxima, sin él
    else C.mime = ''; // este navegador no puede: no se vuelve a intentar
    return;
  }
  C.live = 0;
  C.lastT = 0;
  C.prev = 0;
  C.sc = -1;
  job.rec.ondataavailable = (e) => e.data.size && job.chunks.push(e.data);
  job.rec.onstop = () => {
    job.audio?.end();
    if (job.drop || !job.chunks.length) return;
    const blob = new Blob(job.chunks, { type: job.mime.split(';')[0] });
    const won = job.kind === 'boss' && job.won >= 0;
    if (!won && job.n < 3) return; // sin remate, solo si hubo cadena (3+)
    // valor del momento: vencer a La Maraña (mejor cuanto más lejos) gana a cualquier cadena
    const rank = won ? 1000 + job.boss : job.n;
    if (blob.size > 0 && (!C.best || rank > C.best.rank)) C.best = { blob, n: job.n, rank, boss: won, ship: job.ship, ext: job.mime.includes('mp4') ? 'mp4' : 'webm' };
  };
  C.job = job;
  job.rec.start();
}

function stop(drop = false) {
  clearTimeout(C.stopT);
  const j = C.job;
  if (!j) return;
  j.drop = drop === true;
  C.job = null;
  try {
    if (j.rec.state !== 'inactive') j.rec.stop();
  } catch {
    j.audio?.end(); // ya estaba parado
  }
}

// Lo que no cambia en toda la grabación se prepara una vez: la franja con el título, la nave y
// las fuentes. Se rehace solo si cambia el tamaño del vídeo, la nave o el idioma.
function bake(w, h, ship) {
  const fs = Math.round(Math.min(w, h) * 0.05);
  C.fs = fs;
  C.fScore = `700 ${Math.round(fs * 0.9)}px "JetBrains Mono", monospace`;
  C.won = t('clip.boss').toUpperCase();
  const bh = Math.ceil(fs * 2.9);
  const key = `${w}:${bh}:${ship}`;
  if (!C.band) C.band = document.createElement('canvas');
  if (C.bandK === key) return;
  C.bandK = key;
  // horizontal (PC): solo la esquina de abajo, que la franja entera tapaba la nave
  const bw = w > h ? Math.round(fs * 11) : w;
  C.band.width = bw;
  C.band.height = bh;
  C.bandY = h - bh;
  const b = C.band.getContext('2d');
  b.fillStyle = 'rgba(2,6,23,.55)';
  b.fillRect(0, 0, bw, bh);
  b.textAlign = 'center';
  b.font = `700 ${fs}px "Space Grotesk", system-ui, sans-serif`;
  b.fillStyle = '#ffffff';
  b.fillText('DEBRIS SURGE 2.0', bw / 2, fs * 1.25);
  b.font = `600 ${Math.round(fs * 0.72)}px "JetBrains Mono", monospace`;
  b.fillStyle = '#67e8f9';
  b.fillText(ship, bw / 2, fs * 2.25);
}

// Tras dibujar cada fotograma: copia reducida + rótulos (solo mientras graba, 30 por segundo)
export function tickClip() {
  const now = performance.now();
  if (TOUCH) pace(now);
  const j = C.job;
  if (!j) return;
  // el tiempo de la toma solo corre jugando (en pausa el vídeo está detenido)
  const dt = C.prev ? Math.min(0.1, (now - C.prev) / 1000) : 0;
  C.prev = now;
  if (C.G.phase === 'playing' && (j.t += dt) >= j.end) {
    const again = j.kind === 'boss' && j.won < 0 && C.G.tangle;
    stop(again && j.n < 3);
    if (again) start('boss');
    return;
  }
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
  if (C.live >= 2 && age < 1.1 && j.won < 0) {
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
  // rótulo del remate: aparece medio segundo después de que estalle
  if (j.won >= 0 && j.t - j.won > 0.5) {
    const k = Math.min(1, (j.t - j.won - 0.5) * 4);
    g.globalAlpha = k;
    g.textAlign = 'center';
    g.font = `800 ${Math.round(fs * 1.75)}px "Space Grotesk", system-ui, sans-serif`;
    g.lineWidth = Math.max(3, fs * 0.2);
    g.strokeStyle = '#0b1020';
    g.strokeText(C.won, w / 2, h * 0.24, w * 0.92);
    g.fillStyle = '#fde68a';
    g.fillText(C.won, w / 2, h * 0.24, w * 0.92);
    g.globalAlpha = 1;
  }
}

onRebake(() => { // el vídeo que se estuviera grabando ya no sirve
  C.bandK = '';
  stop(true);
});
