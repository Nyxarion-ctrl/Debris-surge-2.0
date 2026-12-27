// Secuenciador de música generativa con planificación anticipada (lookahead): las notas
// se programan en el reloj de audio, así el ritmo es exacto aunque el juego vaya lento.
//
// Cada pista (js/audio/tracks.js) tiene capas que entran según la INTENSIDAD:
//   0 calma · 1 oleada SURGE · 2 combo alto · 3 Kessler a punto de colapsar
// Los cambios de intensidad se aplican al empezar el compás siguiente (suena musical).
import { A, onReady, channel, setDelayTime } from './engine.js';
import { voice as liveVoice, cachedVoice } from './synth.js';
import { TRACKS } from './tracks.js';

// El planificador corre en el hilo principal (setInterval): si un fotograma pesado lo
// retrasa más que el margen programado, las notas llegaban tarde y empezaban "en el pasado":
// su envolvente saltaba de golpe al volumen → chasquidos y estática cada vez que caían los
// FPS. Ahora: margen amplio (en táctil 0,4 s, que cubre cualquier tirón normal) y las
// notas que aun así llegasen tarde se omiten en vez de sonar cortadas.
// s que se programan por adelantado. En pantallas táctiles 0,8: un fotograma pesado o el
// navegador frenando el temporizador (más de 0,4 s sin revisar) cortaba la música.
const LOOKAHEAD = A.low ? 0.8 : 0.22; // A.low = pantalla táctil
// Celular y tableta: notas grabadas (synth.cachedVoice, menos carga para su hilo de audio).
// PC: síntesis en vivo de cada nota, como siempre (cada repetición suena algo distinta:
// el ruido y el soplo arrancan en otro punto), porque le sobra CPU.
const voice = A.low ? cachedVoice : liveVoice;
const TICK = 25; // ms entre revisiones del planificador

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
  const g = A.ctx.createGain();
  g.gain.value = 0.0001;
  g.connect(A.music);
  S.gain = g;
  // Bus de "bombeo": las capas marcadas con duck pasan por aquí y bajan un instante en
  // cada golpe de bombo. Es el latido del género: hace que la música respire con el ritmo.
  const dk = A.ctx.createGain();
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
  if (!S.track || A.ctx.state !== 'running') return;
  const stepDur = 60 / S.track.bpm / 4;
  const horizon = A.ctx.currentTime + LOOKAHEAD;
  // Si nos quedamos atrás (pestaña lenta), saltamos al presente sin ráfaga de notas
  if (S.nextT < A.ctx.currentTime - 0.25) S.nextT = A.ctx.currentTime + 0.05;
  while (S.nextT < horizon) {
    // con la música apagada no se sintetiza nada (antes seguía creando ~170 nodos de audio por
    // segundo en silencio); el compás sigue corriendo para volver a tiempo al encenderla
    if (A.musicOn && S.nextT >= A.ctx.currentTime + 0.004) playStep(S.nextT);
    S.nextT += stepDur;
    S.step++;
  }
}

function start(id) {
  const tr = TRACKS[id];
  const now = A.ctx.currentTime;
  // Fundido de salida de la anterior (sus notas ya programadas terminan solas)
  if (S.gain) {
    const old = S.gain;
    old.gain.setTargetAtTime(0.0001, now, 0.25);
    setTimeout(() => old.disconnect(), 2500);
  }
  S.track = tr;
  S.step = 0;
  S.level = S.target;
  build(tr);
  S.gain.gain.setTargetAtTime(tr.gain ?? 1, now + 0.05, tr.fadeIn ?? 0.4);
  setDelayTime((60 / tr.bpm) * (tr.delay ?? 0.75));
  S.nextT = now + 0.08;
  if (!S.timer) S.timer = setInterval(tickSched, TICK);
}

export function playMusic(id) {
  if (S.want === id && S.track) return;
  S.want = id;
  onReady(() => S.want === id && start(id));
}

export function stopMusic(fade = 1) {
  S.want = null;
  if (!S.track) return;
  const g = S.gain;
  g.gain.setTargetAtTime(0.0001, A.ctx.currentTime, fade / 3);
  setTimeout(() => g.disconnect(), fade * 1000 + 600);
  S.track = null;
  S.gain = null;
}

export function setIntensity(n) {
  S.target = n;
}

