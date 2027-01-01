// Síntesis: una sola "voz" configurable cubre todos los instrumentos y efectos del juego
// (bombo, bajo, pads, campanas FM, ruido filtrado…). Los timbres son datos, no código.
//
// voice(dest, t, p) — parámetros (todos opcionales salvo f/n):
//   n  nota MIDI  · f  frecuencia Hz · f2 frecuencia final (barrido) · pt duración del barrido
//   wave 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise'
//   uni [voces, cents] unísono desafinado · spread 0..1 abre esas voces en estéreo
//   air [vol, hz] soplo de ruido agudo mezclado con el tono (brillo, "aire")
//   fltLfo [hz, cents] vaivén del filtro (movimiento: lo contrario de un timbre plano)
//   gl semitonos de deslizamiento hacia la nota (portamento) · glt su duración
//   crush pasos de cuantificación (sonido digital, "de máquina"); 0 = desactivado
//   vib [hz, cents] vibrato
//   fm [ratio, índice, caída s] modulación FM (campanas, metales)
//   flt [tipo, f, f2, t, Q] filtro con barrido · drive saturación (0..10)
//   a ataque · d caída · s nivel sostenido (0 = percusivo) · dur duración · r liberación
//   vol volumen · pan -1..1
import { A } from './engine.js';

export const hz = (n) => 440 * 2 ** ((n - 69) / 12);

const curves = new Map();
const crushes = new Map();
function crushCurve(steps) {
  let c = crushes.get(steps);
  if (c) return c;
  c = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    c[i] = Math.round(x * steps) / steps;
  }
  crushes.set(steps, c);
  return c;
}
function driveCurve(k) {
  let c = curves.get(k);
  if (c) return c;
  c = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const x = (i / 1023) * 2 - 1;
    c[i] = Math.tanh(x * (1 + k)) / Math.tanh(1 + k);
  }
  curves.set(k, c);
  return c;
}

export function voice(dest, t, p) {
  const ctx = dest?.context ?? A.ctx; // también sirve para grabar en un OfflineAudioContext
  if (!ctx) return;
  const low = A.low && !p.full; // full: síntesis completa aunque sea táctil (notas grabadas)
  const f = p.f ?? hz(p.n ?? 60);
  const a = p.a ?? 0.003;
  const d = p.d ?? 0.2;
  const s = p.s ?? 0;
  const dur = p.dur ?? 0;
  const r = p.r ?? 0.08;
  const vol = p.vol ?? 0.2;
  const end = s ? t + Math.max(dur, a + d) + r : t + a + d;

  // Cadena de salida: [drive] → [filtro] → envolvente → [pan] → destino
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(vol, t + a);
  if (s) {
    env.gain.setTargetAtTime(vol * s, t + a, d / 3);
    env.gain.setValueAtTime(vol * s, t + Math.max(dur, a + d));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
  } else {
    env.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  let out = env;
  if (p.pan) {
    const pn = ctx.createStereoPanner();
    pn.pan.value = Math.max(-1, Math.min(1, p.pan));
    env.connect(pn);
    out = pn;
  }
  out.connect(dest);

  let head = env;
  if (p.flt) {
    const [type, f0, f1, ft, q] = p.flt;
    const bq = ctx.createBiquadFilter();
    bq.type = type;
    bq.frequency.setValueAtTime(f0, t);
    if (f1) bq.frequency.exponentialRampToValueAtTime(f1, t + (ft ?? d));
    bq.Q.value = q ?? 1;
    // Vaivén del corte: el timbre deja de ser una pared fija. Con Q alto y al ritmo de la
    // canción esto es el "wobble" del bajo; lento y suave, un pad que respira.
    if (p.fltLfo) {
      const [lr, amt] = p.fltLfo;
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = lr;
      lg.gain.value = amt;
      l.connect(lg).connect(bq.detune);
      l.start(t);
      l.stop(end + 0.05);
    }
    bq.connect(head);
    head = bq;
  }
  if (p.drive) {
    const ws = ctx.createWaveShaper();
    ws.curve = driveCurve(p.drive);
    ws.connect(head);
    head = ws;
  }
  // Cuantificación: la onda se redondea a unos pocos escalones. Es el filo "de máquina"
  // que distingue un sintetizador digital de un tono analógico limpio.
  if (p.crush) {
    const ws = ctx.createWaveShaper();
    ws.curve = crushCurve(p.crush);
    ws.connect(head);
    head = ws;
  }

  const stop = end + 0.05;
  // Soplo de aire: una pizca de ruido agudo con la misma envolvente. Es lo que separa un
  // sintetizador moderno de un tono pelado de consola antigua.
  // En táctil el soplo de aire se omite: son 3 nodos por nota y el hilo de audio del
  // celular ya va justo. El brillo lo sostienen los charles, los metales y el ensanchador,
  // que son compartidos y no cuestan por nota.
  if (p.air && p.wave !== 'noise' && !low) {
    const [av, ahz] = p.air;
    const ns = ctx.createBufferSource();
    ns.buffer = A.noise;
    ns.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = ahz ?? 5200;
    const ag = ctx.createGain();
    ag.gain.value = av;
    ns.connect(hp).connect(ag).connect(head);
    ns.start(t, Math.random() * 1.5);
    ns.stop(stop);
  }
  if (p.wave === 'noise') {
    const src = ctx.createBufferSource();
    src.buffer = A.noise;
    src.loop = true;
    src.playbackRate.value = p.rate ?? 1;
    src.connect(head);
    src.start(t, Math.random() * 1.5);
    src.stop(stop);
    return;
  }

  // táctil: menos osciladores por nota para no saturar el hilo de audio. El unísono solo
  // se nota en notas que suenan un rato (pads, bajos, melodías); en un arpegio de 90 ms no
  // se oye la diferencia y se paga en cada nota, así que ahí se usa una sola voz.
  let [nv, cents] = p.uni ?? [1, 0];
  if (low && nv > 1) {
    if (!s && d < 0.16) nv = 1;
    else {
      cents *= 0.8;
      nv = Math.min(2, nv);
    }
  }
  for (let i = 0; i < nv; i++) {
    const o = ctx.createOscillator();
    o.type = p.wave ?? 'sine';
    o.frequency.setValueAtTime(f, t);
    if (p.f2) o.frequency.exponentialRampToValueAtTime(p.f2, t + (p.pt ?? d));
    // Deslizamiento hacia la nota: entra desde abajo y se acomoda. Nada suena más
    // sintético que un tono que "busca" su afinación.
    else if (p.gl) {
      o.frequency.setValueAtTime(f * 2 ** (-p.gl / 12), t);
      o.frequency.exponentialRampToValueAtTime(f, t + (p.glt ?? 0.07));
    }
    if (nv > 1) o.detune.value = (i / (nv - 1) - 0.5) * 2 * cents;
    if (p.vib && !low) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = p.vib[0];
      lg.gain.value = p.vib[1];
      l.connect(lg).connect(o.detune);
      l.start(t);
      l.stop(stop);
    }
    if (p.fm) {
      const [ratio, index, fall] = p.fm;
      const m = ctx.createOscillator();
      const mg = ctx.createGain();
      m.frequency.value = Math.min(f * ratio, ctx.sampleRate / 2); // (tope del navegador: suena igual, sin aviso)
      mg.gain.setValueAtTime(f * index, t);
      mg.gain.exponentialRampToValueAtTime(f * index * 0.02 + 0.01, t + (fall ?? d));
      m.connect(mg).connect(o.frequency);
      m.start(t);
      m.stop(stop);
    }
    // Apertura estéreo: las voces del unísono se reparten entre los dos altavoces en vez
    // de salir todas del centro. Es el cambio que más ensancha el sonido.
    // Igual con la apertura por voz: en táctil basta el ensanchador compartido
    const sp = low ? 0 : (p.spread ?? 0);
    const g = nv > 1 ? ctx.createGain() : null;
    if (g) {
      g.gain.value = 1 / Math.sqrt(nv);
      if (sp && nv > 1) {
        const pn = ctx.createStereoPanner();
        pn.pan.value = (i / (nv - 1) - 0.5) * 2 * sp;
        o.connect(g).connect(pn).connect(head);
      } else o.connect(g).connect(head);
    } else o.connect(head);
    o.start(t);
    o.stop(stop);
  }
}

// ═══ NOTAS GRABADAS (música) ═══════════════════════════════════════════════════════════
// La música es generativa (acordes, arpegios, chispas al azar…) pero su vocabulario de
// notas es finito: cada combinación de timbre + altura + duración se sintetiza UNA vez en
// un OfflineAudioContext y luego se reproduce la grabación. Sintetizar en vivo costaba
// 5–10 nodos de audio por nota (osciladores, filtros, LFOs, ruido) creados en el hilo
// principal y procesados en tiempo real por el hilo de audio: en un móvil, con la acción
// de la partida, el hilo de audio no daba abasto y la música se congelaba o se cortaba.
// La grabación son 2–3 nodos (fuente, volumen y, si hace falta, panorama). En táctil además
// se graba con la síntesis COMPLETA (soplo de aire, unísono, vibrato, apertura estéreo), que
// en vivo se recortaba para no saturar. La primera vez que aparece una nota suena en vivo
// mientras se graba en segundo plano.
const NOTES = new Map(); // clave → AudioBuffer (null mientras se graba)
const NOTE_MAX_S = 2.5; // notas más largas: siempre en vivo
const NOTE_BUDGET_S = 40; // segundos de audio guardados como máximo (memoria acotada)
let noteSecs = 0;
let noteGen = 0;
let rendering = 0;
const queue = [];
const noteLen = (p) => {
  const a = p.a ?? 0.003;
  const d = p.d ?? 0.2;
  return p.s ? a + Math.max(p.dur ?? 0, a + d) + (p.r ?? 0.08) : a + d;
};
const keyOf = (p) => {
  let k = '';
  for (const n in p) if (n !== 'vol' && n !== 'pan') k += `${n}=${typeof p[n] === 'number' ? Math.round(p[n] * 1e4) / 1e4 : JSON.stringify(p[n])};`;
  return k;
};
function pump() {
  if (rendering || !queue.length || typeof OfflineAudioContext === 'undefined') return;
  const [key, p] = queue.shift();
  const len = noteLen(p) + 0.12;
  const sr = A.ctx.sampleRate;
  let off;
  try {
    off = new OfflineAudioContext(2, Math.ceil(len * sr), sr);
  } catch {
    NOTES.delete(key);
    return;
  }
  rendering = 1;
  const gen = noteGen;
  voice(off.destination, 0, { ...p, vol: 1, pan: 0, full: true });
  off
    .startRendering()
    .then((buf) => {
      if (gen !== noteGen) return; // cambió la pista mientras se grababa
      NOTES.set(key, buf);
      noteSecs += buf.duration;
    })
    .catch(() => NOTES.delete(key))
    .finally(() => {
      rendering = 0;
      setTimeout(pump, 0);
    });
}
export function forgetNotes() {
  NOTES.clear();
  queue.length = noteSecs = 0;
  noteGen++;
}
export function cachedVoice(dest, t, p) {
  const ctx = A.mctx;
  if (!ctx || typeof OfflineAudioContext === 'undefined' || noteLen(p) > NOTE_MAX_S) return voice(dest, t, p);
  // la percusión de ruido guarda 3 tomas y las alterna: que no suene a copia
  const key = keyOf(p) + (p.wave === 'noise' && noteLen(p) < 0.5 ? (Math.random() * 3) | 0 : '');
  const buf = NOTES.get(key);
  if (!buf) {
    // aún no grabada: suena en vivo y se encola su grabación (una sola vez)
    if (!NOTES.has(key) && noteSecs < NOTE_BUDGET_S) {
      NOTES.set(key, null);
      queue.push([key, p]);
      pump();
    }
    return voice(dest, t, p);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = p.vol ?? 0.2;
  src.connect(g);
  if (p.pan) {
    const pn = ctx.createStereoPanner();
    pn.pan.value = Math.max(-1, Math.min(1, p.pan));
    g.connect(pn).connect(dest);
  } else g.connect(dest);
  src.start(t);
}
