// Síntesis: una sola "voz" configurable cubre todos los instrumentos y efectos del juego
// (bombo, bajo, pads, campanas FM, ruido filtrado…). Los timbres son datos, no código.
//
// voice(dest, t, p) — parámetros (todos opcionales salvo f/n):
//   n  nota MIDI  · f  frecuencia Hz · f2 frecuencia final (barrido) · pt duración del barrido
//   wave 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise'
//   uni [voces, cents] unísono desafinado · vib [hz, cents] vibrato
//   fm [ratio, índice, caída s] modulación FM (campanas, metales)
//   flt [tipo, f, f2, t, Q] filtro con barrido · drive saturación (0..10)
//   a ataque · d caída · s nivel sostenido (0 = percusivo) · dur duración · r liberación
//   vol volumen · pan -1..1
import { A } from './engine.js';

export const hz = (n) => 440 * 2 ** ((n - 69) / 12);

const curves = new Map();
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
  const ctx = A.ctx;
  if (!ctx) return;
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
    bq.connect(head);
    head = bq;
  }
  if (p.drive) {
    const ws = ctx.createWaveShaper();
    ws.curve = driveCurve(p.drive);
    ws.connect(head);
    head = ws;
  }

  const stop = end + 0.05;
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

  // táctil: unísono de 2 voces como máximo y sin vibrato (menos nodos por nota → el hilo de
  // audio no se satura; el timbre se mantiene)
  let [nv, cents] = p.uni ?? [1, 0];
  if (A.low && nv > 2) {
    cents *= 0.8;
    nv = 2;
  }
  for (let i = 0; i < nv; i++) {
    const o = ctx.createOscillator();
    o.type = p.wave ?? 'sine';
    o.frequency.setValueAtTime(f, t);
    if (p.f2) o.frequency.exponentialRampToValueAtTime(p.f2, t + (p.pt ?? d));
    if (nv > 1) o.detune.value = (i / (nv - 1) - 0.5) * 2 * cents;
    if (p.vib && !A.low) {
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
      m.frequency.value = f * ratio;
      mg.gain.setValueAtTime(f * index, t);
      mg.gain.exponentialRampToValueAtTime(f * index * 0.02 + 0.01, t + (fall ?? d));
      m.connect(mg).connect(o.frequency);
      m.start(t);
      m.stop(stop);
    }
    const g = nv > 1 ? ctx.createGain() : null;
    if (g) {
      g.gain.value = 1 / Math.sqrt(nv);
      o.connect(g).connect(head);
    } else o.connect(head);
    o.start(t);
    o.stop(stop);
  }
}
