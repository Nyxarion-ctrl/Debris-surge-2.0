// Motor de audio: contexto, buses y efectos compartidos. Todo es síntesis (sin archivos).
//
//   voces de música → canal (con envíos) → music → filtro (pausa) ─┐
//   voces de efectos → sfx ─────────────────────────────────────────┼→ master → compresor → salida
//   reverb de música (larga) y de efectos (corta), eco de música ──┘
export const A = {
  ctx: null,
  master: null,
  music: null,
  musicFilter: null,
  sfx: null,
  revMusic: null,
  revSfx: null,
  delay: null,
  delayIn: null,
  noise: null,
  // Celulares y tablets: el hilo de audio comparte una CPU modesta con el juego. Si el audio
  // no llega a llenar su búfer a tiempo se oye estática o microcortes (eso pasaba al caer los
  // FPS). En táctil: búfer de salida más holgado, reverbs más cortas (la convolución es lo
  // más caro del audio) y voces con menos osciladores (synth.js). El sonido es el mismo.
  low: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
  sfxOn: true,
  musicOn: true,
  musicVol: 0.8, // volúmenes del jugador (0..1)
  sfxVol: 0.9,
};
// Ganancia final de cada bus según encendido + volumen
const mg = (k = 1) => (A.musicOn ? 0.69 * A.musicVol * k : 0);
const sg = () => (A.sfxOn ? A.sfxVol : 0);

const readyFns = [];
export const onReady = (fn) => (A.ctx ? fn() : readyFns.push(fn));

// Respuesta de impulso sintética: ruido estéreo con caída exponencial
function impulse(ctx, secs, decay) {
  const n = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** decay;
  }
  return buf;
}

function reverb(ctx, secs, decay, out, wet) {
  const inp = ctx.createGain();
  const conv = ctx.createConvolver();
  conv.buffer = impulse(ctx, secs, decay);
  const g = ctx.createGain();
  g.gain.value = wet;
  inp.connect(conv).connect(g).connect(out);
  return inp;
}

// Desbloqueo con el primer gesto: si el grafo ya se preparó durante la carga, solo se
// reanuda (instantáneo, sin tirón al tocar «Comenzar»).
export function unlock() {
  if (!A.ctx) prepareAudio();
  if (A.ctx && A.ctx.state === 'suspended' && !document.hidden) A.ctx.resume();
}

// Crea el contexto y todo el grafo (reverbs incluidas, que son lo más costoso) durante la
// pantalla de carga. El contexto nace suspendido hasta el primer gesto del jugador.
export function prepareAudio() {
  if (A.ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = (A.ctx = new AC({ latencyHint: A.low ? 'balanced' : 'interactive' }));

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 10;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  comp.connect(ctx.destination);

  A.master = ctx.createGain();
  A.master.gain.value = 0.85;
  A.master.connect(comp);

  A.musicFilter = ctx.createBiquadFilter();
  A.musicFilter.type = 'lowpass';
  A.musicFilter.frequency.value = 20000;
  A.musicFilter.Q.value = 0.7;
  A.musicFilter.connect(A.master);
  A.music = ctx.createGain();
  A.music.gain.value = mg();
  A.music.connect(A.musicFilter);

  A.sfx = ctx.createGain();
  A.sfx.gain.value = sg();
  A.sfx.connect(A.master);

  // (en táctil más cortas: casi no cambia el carácter y cuesta la mitad de CPU de audio)
  A.revMusic = reverb(ctx, A.low ? 1.8 : 3.2, A.low ? 2.2 : 2.6, A.music, 0.9);
  A.revSfx = reverb(ctx, A.low ? 0.8 : 1.4, 3, A.sfx, 0.7);

  // Eco de la música (tiempo ajustable por pista) con realimentación filtrada
  A.delayIn = ctx.createGain();
  A.delay = ctx.createDelay(2);
  const fb = ctx.createGain();
  fb.gain.value = 0.38;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  A.delayIn.connect(A.delay);
  A.delay.connect(tone).connect(fb).connect(A.delay);
  tone.connect(A.music);

  A.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const ch = A.noise.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;

  // Pestaña oculta: el audio se detiene del todo (el juego ya se pausa solo)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
  for (const fn of readyFns.splice(0)) fn();
}

// Canal de música: entrada con volumen y envíos a reverb/eco (se crea una vez por capa)
export function channel(vol = 1, rev = 0, dly = 0, out = A.music) {
  const { ctx } = A;
  const inp = ctx.createGain();
  inp.gain.value = vol;
  inp.connect(out);
  const send = (dest, amt) => {
    if (!amt) return;
    const g = ctx.createGain();
    g.gain.value = amt;
    inp.connect(g).connect(dest);
  };
  send(A.revMusic, rev);
  send(A.delayIn, dly);
  return inp;
}

export function setDelayTime(s) {
  if (A.delay) A.delay.delayTime.setTargetAtTime(s, A.ctx.currentTime, 0.05);
}

export function setSfxOn(v) {
  A.sfxOn = v;
  if (A.sfx) A.sfx.gain.setTargetAtTime(sg(), A.ctx.currentTime, 0.05);
}

export function setMusicOn(v) {
  A.musicOn = v;
  if (A.music) A.music.gain.setTargetAtTime(mg(), A.ctx.currentTime, 0.15);
}

// Volúmenes del jugador (ajustes)
export function setVolumes(music, sfx) {
  A.musicVol = music;
  A.sfxVol = sfx;
  if (!A.ctx) return;
  A.music.gain.setTargetAtTime(mg(A.muffled ? 0.58 : 1), A.ctx.currentTime, 0.08);
  A.sfx.gain.setTargetAtTime(sg(), A.ctx.currentTime, 0.05);
}

// Pausa: la música se oye "a través de la pared" (filtro cerrado y más baja)
export function muffle(on) {
  if (!A.ctx) return;
  const t = A.ctx.currentTime;
  A.musicFilter.frequency.setTargetAtTime(on ? 520 : 20000, t, on ? 0.08 : 0.25);
  A.muffled = on;
  A.music.gain.setTargetAtTime(mg(on ? 0.58 : 1), t, 0.15);
}
