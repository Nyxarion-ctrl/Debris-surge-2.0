// Secuenciador de música generativa con planificación anticipada (lookahead): las notas
// se programan en el reloj de audio, así el ritmo es exacto aunque el juego vaya lento.
//
// Cada pista (js/audio/tracks.js) tiene capas que entran según la INTENSIDAD:
//   0 calma · 1 oleada SURGE · 2 combo alto · 3 Kessler a punto de colapsar
// Los cambios de intensidad se aplican al empezar el compás siguiente (suena musical).
import { A, onReady, channel, musicFx, setDelayTime } from './engine.js';
import { cachedVoice, forgetNotes, voice as liveVoice } from './synth.js';
import { TRACKS } from './tracks.js';

// El planificador corre en el hilo del juego (setInterval): si un fotograma pesado lo retrasa más
// que lo ya programado, la música se corta. Por eso va 1 s por delante, que cubre cualquier tirón;
// las notas que aun así llegasen tarde se omiten (empezar «en el pasado» daba chasquidos).
const LOOKAHEAD = 1;
// Las notas se graban una vez y luego se reproducen (synth.cachedVoice): sintetizarlas en vivo
// ocupaba en PC el triple del hilo de audio. El menú va en vivo: tiene pocas notas y muy largas, y
// grabarlas llenaba la memoria que necesitan las pistas de la partida.
let voice = liveVoice;
const TICK = 25; // ms entre revisiones del planificador

// ═══ CELULAR Y TABLETA: LA MÚSICA YA GRABADA ═══════════════════════════════════════════
// Tocarla en vivo son decenas de osciladores, filtros y ecos que el hilo de audio calcula sin parar: con
// las explosiones encima no daba abasto y se cortaba. Aquí cada pista viene grabada en audio/, una
// capa por intensidad (PISTA-0, -1, -2…): las mismas notas, con la síntesis completa de PC. Suenan todas
// a la vez en bucle y la intensidad solo les abre o cierra el volumen al empezar el compás.
// (Si cambia tracks.js hay que volver a grabarlas. Si un archivo no llega, se toca en vivo.)
const BARS = 8; // compases de cada bucle
const EDGE = 0.25; // s repetidos antes y después del bucle: el silencio que añade el MP3 cae fuera
const CUT = 0.6; // volumen al que están grabadas (sin recortar los picos)
const files = new Map(); // pista → promesa de sus archivos (comprimidos: ocupan poco)
const levelsOf = (tr) => [...new Set(tr.layers.map((L) => L.min ?? 0))].sort();
function fetchTrack(id) {
  if (!files.has(id)) {
    files.set(id, Promise.all(levelsOf(TRACKS[id]).map(async (k) => {
      const res = await fetch(new URL(`../../audio/${id}-${k}.mp3`, import.meta.url));
      if (!res.ok) throw new Error(`${id}-${k} ${res.status}`);
      return res.arrayBuffer();
    })).catch((e) => {
      files.delete(id); // la próxima vez se vuelve a pedir
      throw e;
    }));
  }
  return files.get(id);
}
function playStems(tr, bufs) {
  const ctx = A.mctx;
  const len = Math.round((60 / tr.bpm / 4) * 16 * BARS * 44100) / 44100;
  const t0 = ctx.currentTime + 0.06;
  S.level = S.target;
  S.stems = bufs.map((buf, i) => {
    const k = levelsOf(tr)[i];
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = EDGE;
    src.loopEnd = EDGE + len;
    g.gain.value = S.level >= k ? 1 / CUT : 0;
    src.connect(g).connect(S.gain);
    src.start(t0, EDGE);
    return { k, src, g: g.gain };
  });
  S.t0 = t0;
  S.bar = len / BARS;
  S.nextT = 0;
}
// La intensidad cambia en el compás siguiente, como tocada en vivo
function tickStems() {
  const now = A.mctx.currentTime;
  if (S.level === S.target || now < S.nextT) return;
  const T = S.t0 + Math.ceil((now + 0.06 - S.t0) / S.bar) * S.bar;
  for (const { k, g } of S.stems) {
    const on = S.target >= k;
    if (on === S.level >= k) continue;
    if (on) {
      g.setValueAtTime(0, T - 0.012);
      g.linearRampToValueAtTime(1 / CUT, T);
    } else {
      g.setTargetAtTime(0, T, 0.1);
      g.setValueAtTime(0, T + 1);
    }
  }
  S.level = S.target;
  S.nextT = T + 1.1;
}

const S = {
  want: null, // pista pedida (aunque el audio aún no esté desbloqueado)
  track: null,
  layers: [],
  step: 0,
  nextT: 0,
  level: 0,
  target: 0,
  timer: 0,
  gain: null,
  duck: null,
  stems: null, // capas grabadas que están sonando
  notes: '', // pista cuyas notas están grabadas
};

// Patrón: 'x' normal, 'X' acento, 'o' suave, '.' silencio. Se repite según su largo.
const VEL = { x: 1, X: 1.35, o: 0.45 };

// Melodía: "0 _ 3 . 7" → semitonos desde la tónica, '_' mantiene, '.' silencio
function parseMel(str) {
  const tok = str.trim().split(/\s+/);
  const out = [];
  for (let i = 0; i < tok.length; i++) {
    const v = tok[i];
    if (v === '_' || v === '.') {
      out.push(null);
      continue;
    }
    let len = 1;
    while (tok[i + len] === '_') len++;
    out.push([Number(v), len]);
  }
  return out;
}

function build(track) {
  musicFx();
  const g = A.mctx.createGain();
  g.gain.value = 0.0001;
  g.connect(A.music);
  S.gain = g;
  // Bus de "bombeo": las capas marcadas con duck pasan por aquí y bajan un instante en
  // cada golpe de bombo. Es el latido del género: hace que la música respire con el ritmo.
  const dk = A.mctx.createGain();
  dk.gain.value = 1;
  dk.connect(g);
  S.duck = dk;
  S.layers = track.layers.map((L) => {
    // El canal va al bus de la pista (o al de bombeo) y a sus envíos de reverb, eco y ancho
    const ch = channel(L.vol ?? 1, L.rev ?? 0, L.dly ?? 0, L.duck ? dk : g, L.wide ?? 0);
    return { ...L, ch, mel: L.mel ? parseMel(L.mel) : null };
  });
}

function duckHit(t, depth, rel) {
  const g = S.duck?.gain;
  if (!g) return;
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
  else g.cancelScheduledValues(t);
  g.linearRampToValueAtTime(1 - depth, t + 0.012);
  g.linearRampToValueAtTime(1, t + rel);
}

function chordAt(track, bar) {
  const P = track.prog;
  return P[Math.floor(bar / (track.chordBars ?? 1)) % P.length];
}

function playStep(t) {
  const tr = S.track;
  const spb = tr.steps ?? 16;
  const bar = Math.floor(S.step / spb);
  const st = S.step % spb;
  if (st === 0) S.level = S.target;
  const chord = chordAt(tr, bar);
  const stepDur = 60 / tr.bpm / 4;

  if (tr.pump && tr.pump.pat[S.step % tr.pump.pat.length] !== '.') {
    duckHit(t, tr.pump.depth ?? 0.5, (tr.pump.rel ?? 3) * stepDur);
  }

  for (const L of S.layers) {
    if (S.level < (L.min ?? 0) || S.level > (L.max ?? 9)) continue;
    if (L.every && bar % L.every !== (L.at ?? 0)) continue;

    if (L.mel) {
      const i = S.step % L.mel.length;
      const ev = L.mel[i];
      if (ev) voice(L.ch, t, { ...L.v, n: tr.key + ev[0] + (L.oct ?? 0) * 12, dur: ev[1] * stepDur * 0.95 });
      continue;
    }

    const pat = L.pat;
    const c = pat[S.step % pat.length];
    const vel = VEL[c];
    if (!vel) continue;
    if (L.prob && Math.random() > L.prob) continue;
    const swing = st % 2 ? (tr.swing ?? 0) * stepDur : 0;
    const v = L.v;
    const vol = (v.vol ?? 0.2) * vel;
    const len = (L.len ?? 1) * stepDur;
    const base = tr.key + (L.oct ?? 0) * 12;

    switch (L.play) {
      case 'hit': // percusión (frecuencia fija)
        voice(L.ch, t + swing, { ...v, vol });
        break;
      case 'root': {
        const up = c === 'X' && L.accentUp ? 12 : 0;
        voice(L.ch, t + swing, { ...v, vol, n: base + chord[0] + up, dur: len });
        break;
      }
      case 'chord':
        for (const k of chord) voice(L.ch, t + swing, { ...v, vol: vol / Math.sqrt(chord.length), n: base + k, dur: len });
        break;
      case 'arp': {
        const notes = L.order === 'updown' ? [...chord, ...chord.slice(1, -1).reverse()] : chord;
        const k = notes[(S.step + (L.shift ?? 0)) % notes.length];
        const o = L.span && Math.floor(S.step / notes.length) % 2 ? 12 : 0;
        voice(L.ch, t + swing, { ...v, vol, n: base + k + o, dur: len });
        break;
      }
      case 'spark': { // nota suelta al azar del acorde (brillos, campanas)
        const k = chord[(Math.random() * chord.length) | 0];
        voice(L.ch, t + swing, { ...v, vol, n: base + k + (Math.random() < 0.4 ? 12 : 0), dur: len });
        break;
      }
      case 'seq': // secuencia fija de semitonos (sirena, señales)
        voice(L.ch, t + swing, { ...v, vol, n: base + L.seq[S.step % L.seq.length], dur: len });
        break;
    }
  }
}

function tickSched() {
  if (!S.track || A.mctx.state !== 'running') return;
  if (S.stems) return tickStems();
  if (!S.nextT) return; // sus archivos vienen en camino
  const stepDur = 60 / S.track.bpm / 4;
  const horizon = A.mctx.currentTime + LOOKAHEAD;
  // Si nos quedamos atrás, las notas perdidas se saltan pero el compás sigue en su sitio
  while (S.nextT < horizon) {
    // con la música apagada no se sintetiza nada (antes seguía creando ~170 nodos de audio por
    // segundo en silencio); el compás sigue corriendo para volver a tiempo al encenderla
    if (A.musicOn && S.nextT >= A.mctx.currentTime + 0.004) playStep(S.nextT);
    S.nextT += stepDur;
    S.step++;
  }
}

// Fundido de salida de lo que suena (las notas ya programadas terminan solas)
function leave(tau, wait) {
  const { gain, stems } = S;
  if (!gain) return;
  gain.gain.setTargetAtTime(0.0001, A.mctx.currentTime, tau);
  setTimeout(() => {
    for (const q of stems ?? []) q.src.stop();
    gain.disconnect();
  }, wait);
  S.track = S.gain = S.stems = null;
}

function start(id) {
  leave(0.25, 2500);
  const tr = TRACKS[id];
  S.track = tr;
  S.nextT = 0;
  if (!S.timer) S.timer = setInterval(tickSched, TICK);
  if (!A.low) return startLive(id, tr);
  const g = (S.gain = A.mctx.createGain());
  g.gain.value = 0.0001;
  g.connect(A.music);
  const mine = () => S.gain === g; // (aún es la pista que toca)
  fetchTrack(id)
    .then((raw) => mine() && Promise.all(raw.map((b) => A.mctx.decodeAudioData(b.slice(0)))))
    .then((bufs) => {
      if (!mine()) return;
      playStems(tr, bufs);
      fadeIn(tr);
      if (id === 'menu') fetchTrack('normal').catch(() => {}); // lista para cuando pulse Jugar
    })
    .catch((e) => {
      console.warn('[música] en vivo:', e);
      if (mine()) startLive(id, tr);
    });
}
const fadeIn = (tr) => S.gain.gain.setTargetAtTime(tr.gain ?? 1, A.mctx.currentTime + 0.05, tr.fadeIn ?? 0.4);

function startLive(id, tr) {
  voice = id === 'menu' ? liveVoice : cachedVoice;
  if (voice === cachedVoice && S.notes !== id) {
    S.notes = id;
    forgetNotes(); // solo se guardan las notas de la última pista de partida
  }
  S.step = 0;
  S.level = S.target;
  build(tr);
  fadeIn(tr);
  setDelayTime((60 / tr.bpm) * (tr.delay ?? 0.75));
  S.nextT = A.mctx.currentTime + 0.08;
}

export function playMusic(id) {
  if (S.want === id && S.track) return;
  S.want = id;
  onReady(() => S.want === id && start(id));
}

export function stopMusic(fade = 1) {
  S.want = null;
  if (S.track) leave(fade / 3, fade * 1000 + 600);
}

export function setIntensity(n) {
  S.target = n;
}

