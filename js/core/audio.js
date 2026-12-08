// Efectos de sonido sintetizados con Web Audio (sin archivos). Se activa con el primer gesto.
import { on } from './events.js';

let ctx = null;
let master = null;
let noiseBuf = null;
let enabled = true;

function unlock() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = enabled ? 0.5 : 0;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const ch = noiseBuf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
}

function tone(freq, dur, type = 'sine', gain = 0.15, slideTo = 0, delay = 0) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, gain, freq) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = noiseBuf;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(80, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur);
}

const chord = (notes, gap = 0.08) => notes.forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, 0, i * gap));

export function setSound(v) {
  enabled = v;
  if (master) master.gain.value = v ? 0.5 : 0;
}

export function initAudio(sound) {
  enabled = sound;
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);

  on('absorb', (e) => tone(520 + Math.min(e.combo, 30) * 22, 0.08, 'triangle', 0.1));
  on('expel', () => tone(280, 0.28, 'sawtooth', 0.05, 900));
  on('carom', () => tone(660, 0.16, 'triangle', 0.12, 1320));
  on('pulse', () => { tone(150, 0.3, 'sine', 0.25, 55); noise(0.22, 0.1, 2000); });
  on('pulseFail', () => tone(120, 0.08, 'square', 0.05));
  on('clank', () => tone(900, 0.04, 'square', 0.03));
  on('hit', () => { tone(90, 0.4, 'square', 0.12, 40); noise(0.4, 0.2, 700); });
  on('explode', () => noise(0.5, 0.22, 1200));
  on('powerup', () => chord([660, 880, 1320], 0.05));
  on('ability', () => { tone(220, 0.5, 'sawtooth', 0.06, 880); noise(0.3, 0.08, 3000); });
  on('wave', (e) => e.phase === 'surge' && tone(220, 0.6, 'sawtooth', 0.05, 440));
  on('clean', () => chord([523, 659, 784, 1046]));
  on('overload', () => tone(160, 0.8, 'sawtooth', 0.1, 60));
  on('gameover', () => tone(330, 1.1, 'sawtooth', 0.08, 55));
  on('ui', () => tone(880, 0.05, 'sine', 0.05));
}
