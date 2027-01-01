// Motor de audio: contexto, buses y efectos compartidos. Todo es síntesis (sin archivos).
//
// CELULAR Y TABLETA: la música va en un contexto APARTE (A.mctx), con su hilo y un búfer de salida
// holgado, y suena ya grabada (music.js): una ráfaga de explosiones no puede cortarla.
//
//   voces de música → canal (con envíos) → music → filtro (pausa) → compresor ─┐
//   voces de efectos → sfx → master → compresor ────────────────────────────────┴→ limitador → salida
//   reverb de música (larga) y eco van a music · reverb de efectos (corta), a sfx
// Un compresor para cada uno: con uno solo, cada explosión bajaba también la música (~5 dB).
export const A = {
  ctx: null,
  mctx: null, // el de la música (en PC, el mismo)
  master: null,
  music: null,
  musicFilter: null,
  sfx: null,
  revMusic: null,
  revSfx: null,
  delay: null,
  delayR: null,
  delayIn: null,
  wideIn: null,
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
const all = () => (A.mctx === A.ctx ? [A.ctx] : [A.ctx, A.mctx]);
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
// reanuda (instantáneo, sin tirón al tocar «Comenzar»). Cualquier estado que no sea «en
// marcha»: en iPhone una llamada lo deja en 'interrupted' y el juego se quedaba mudo.
export function unlock() {
  if (!A.ctx) prepareAudio();
  if (A.ctx && !document.hidden && !A.adHold) for (const c of all()) if (c.state !== 'running') c.resume();
}

// Anuncios: todo el audio se detiene mientras dura (lo exigen CrazyGames y Poki)
export function adHold(on) {
  A.adHold = on;
  if (!A.ctx) return;
  for (const c of all()) {
    if (on) c.suspend();
    else if (!document.hidden) c.resume();
  }
}

// Sonido del juego para el clip (game/clip.js): la mezcla final, conectada solo mientras
// graba. null si no hay audio o el jugador lo tiene todo apagado
export function recordAudio() {
  const { ctx, out } = A;
  if (!ctx || ctx.state !== 'running' || !out || !ctx.createMediaStreamDestination || (!A.music.gain.value && !A.sfx.gain.value)) return null;
  const dest = ctx.createMediaStreamDestination();
  out.connect(dest);
  // celular: la música llega desde su propio contexto
  let side = null;
  if (A.mctx !== ctx) {
    side = A.mctx.createMediaStreamDestination();
    A.mout.connect(side);
    ctx.createMediaStreamSource(side.stream).connect(dest);
  }
  return {
    stream: dest.stream,
    end() {
      try { out.disconnect(dest); } catch { /* ya desconectado */ }
      if (side) {
        try { A.mout.disconnect(side); } catch { /* ya desconectado */ }
        side.stream.getTracks().forEach((k) => k.stop());
      }
      dest.stream.getTracks().forEach((k) => k.stop());
    },
  };
}

const squash = (ctx, threshold, knee, ratio, attack, release, out) => {
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = threshold;
  c.knee.value = knee;
  c.ratio.value = ratio;
  c.attack.value = attack;
  c.release.value = release;
  c.connect(out);
  return c;
};
const bus = (ctx, out) => {
  const g = ctx.createGain();
  g.gain.value = 0.85;
  g.connect(squash(ctx, -14, 10, 4, 0.004, 0.2, out));
  return g;
};

// Crea el contexto y todo el grafo (reverbs incluidas, que son lo más costoso) durante la
// pantalla de carga. El contexto nace suspendido hasta el primer gesto del jugador.
export function prepareAudio() {
  if (A.ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = (A.ctx = new AC({ latencyHint: A.low ? 'balanced' : 'interactive' }));

  // latencia en segundos: a la música no le importa sonar 0,17 s después, y ese margen la protege
  if (A.low) try { A.mctx = new AC({ latencyHint: 0.17 }); } catch { /* este navegador solo admite uno */ }
  A.mctx ??= ctx;
  const mctx = A.mctx;

  // Limitador: solo toca los picos de la suma. (su ganancia automática se compensa con trim)
  const output = (c, k) => {
    const trim = c.createGain();
    trim.gain.value = k;
    trim.connect(c.destination);
    return trim;
  };
  A.out = output(ctx, 0.88); // mezcla final (también la toma el clip: recordAudio)
  const lim = (A.lim = squash(ctx, -2, 0, 20, 0.002, 0.12, A.out));
  A.master = bus(ctx, lim);
  A.mout = mctx === ctx ? A.out : output(mctx, 1); // (sin limitador: no hace falta compensarlo)

  A.musicFilter = mctx.createBiquadFilter();
  A.musicFilter.type = 'lowpass';
  A.musicFilter.frequency.value = 20000;
  A.musicFilter.Q.value = 0.7;
  A.musicFilter.connect(bus(mctx, mctx === ctx ? lim : A.mout));
  A.music = mctx.createGain();
  A.music.gain.value = mg();
  A.music.connect(A.musicFilter);

  A.sfx = ctx.createGain();
  A.sfx.gain.value = sg();
  A.sfx.connect(A.master);

  // (en táctil más cortas: casi no cambia el carácter y cuesta la mitad de CPU de audio)
  A.revSfx = reverb(ctx, A.low ? 0.8 : 1.4, 3, A.sfx, 0.7);

  if (!A.low) musicFx(); // en celular la música ya viene grabada con ellos

  A.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const ch = A.noise.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;

  // Pestaña oculta: el audio se detiene del todo (el juego ya se pausa solo)
  document.addEventListener('visibilitychange', () => {
    for (const c of all()) {
      if (document.hidden) c.suspend();
      else if (!A.adHold) c.resume(); // durante un anuncio sigue en silencio
    }
  });
  // Si el sistema detiene el audio a media partida (aviso, llamada, auriculares que se conectan,
  // otra app), antes volvía solo con un toque NUEVO: con el dedo apoyado, la música quedaba muda.
  for (const c of all()) {
    c.addEventListener('statechange', () => {
      if (c.state === 'running') woke = true;
      else setTimeout(wake, 80);
    });
  }
  setInterval(wake, 500);
  for (const fn of readyFns.splice(0)) fn();
}

// Reverb, eco y ensanchado de la música tocada en vivo
export function musicFx() {
  if (A.revMusic) return;
  const ctx = A.mctx;
  A.revMusic = reverb(ctx, A.low ? 1.8 : 3.2, A.low ? 2.2 : 2.6, A.music, 0.9);

  // ECO DE PING-PONG: la repetición salta de un altavoz al otro. Antes era un eco mono y
  // toda la música salía del centro; esto es lo que da la sensación de espacio amplio.
  A.delayIn = ctx.createGain();
  A.delay = ctx.createDelay(2);
  A.delayR = ctx.createDelay(2);
  const panL = ctx.createStereoPanner();
  const panR = ctx.createStereoPanner();
  panL.pan.value = -0.85;
  panR.pan.value = 0.85;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3400;
  const tone2 = ctx.createBiquadFilter();
  tone2.type = 'highpass';
  tone2.frequency.value = 320; // el eco no enturbia los graves
  const fb = ctx.createGain();
  fb.gain.value = 0.42;
  A.delayIn.connect(A.delay);
  A.delay.connect(panL).connect(A.music);
  A.delay.connect(A.delayR);
  A.delayR.connect(panR).connect(A.music);
  A.delayR.connect(tone).connect(tone2).connect(fb).connect(A.delay);

  // ENSANCHADO ESTÉREO: dos retardos cortos modulados, uno a cada lado. Un coro clásico:
  // convierte una voz plana de centro en una pared ancha, y cuesta 6 nodos para TODA la
  // música (no uno por nota), así que no pesa en el hilo de audio del celular.
  A.wideIn = ctx.createGain();
  const widen = (ms, pan, rate, depth) => {
    const d = ctx.createDelay(0.1);
    d.delayTime.value = ms / 1000;
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = rate;
    lg.gain.value = depth / 1000;
    lfo.connect(lg).connect(d.delayTime);
    lfo.start();
    const pn = ctx.createStereoPanner();
    pn.pan.value = pan;
    A.wideIn.connect(d).connect(pn).connect(A.music);
  };
  widen(12, -1, 0.21, 3.4);
  widen(23, 1, 0.17, 4.2);
}

// Vigilante: reanuda lo que se detuvo sin pedirlo y reinicia un reloj de audio congelado (dice
// «en marcha» pero no avanza: pasa al cambiar de altavoz a auriculares)
let woke = false; // el jugador ya lo activó con su primer gesto
const seen = new Map(); // contexto → { clock, stuck }
function wake() {
  for (const ctx of all()) {
    const w = seen.get(ctx) ?? { clock: -1, stuck: 0 };
    seen.set(ctx, w);
    if (!woke || document.hidden || A.adHold) {
      w.clock = -1;
      continue;
    }
    const again = () => ctx.resume().catch(() => {}); // aún ocupado (llamada): se reintenta luego
    if (ctx.state !== 'running') {
      w.stuck = 0;
      again();
      continue;
    }
    w.stuck = ctx.currentTime === w.clock ? w.stuck + 1 : 0;
    w.clock = ctx.currentTime;
    if (w.stuck < 3) continue;
    w.stuck = 0;
    ctx.suspend().then(again, again);
  }
}

// Canal de música: entrada con volumen y envíos a reverb, eco y ensanchado (uno por capa)
export function channel(vol = 1, rev = 0, dly = 0, out = A.music, wide = 0) {
  const ctx = A.mctx;
  const inp = ctx.createGain();
  inp.gain.value = vol;
  inp.connect(out);
  const send = (dest, amt) => {
    if (!amt || !dest) return;
    const g = ctx.createGain();
    g.gain.value = amt;
    inp.connect(g).connect(dest);
  };
  send(A.revMusic, rev);
  send(A.delayIn, dly);
  send(A.wideIn, wide);
  return inp;
}

export function setDelayTime(s) {
  if (!A.delay) return;
  const t = A.mctx.currentTime;
  A.delay.delayTime.setTargetAtTime(s, t, 0.05);
  A.delayR.delayTime.setTargetAtTime(s, t, 0.05);
}

export function setSfxOn(v) {
  A.sfxOn = v;
  if (A.sfx) A.sfx.gain.setTargetAtTime(sg(), A.ctx.currentTime, 0.05);
}

export function setMusicOn(v) {
  A.musicOn = v;
  if (A.music) A.music.gain.setTargetAtTime(mg(), A.mctx.currentTime, 0.15);
}

// Volúmenes del jugador (ajustes)
export function setVolumes(music, sfx) {
  A.musicVol = music;
  A.sfxVol = sfx;
  if (!A.ctx) return;
  A.music.gain.setTargetAtTime(mg(A.muffled ? 0.58 : 1), A.mctx.currentTime, 0.08);
  A.sfx.gain.setTargetAtTime(sg(), A.ctx.currentTime, 0.05);
}

// Pausa: la música se oye "a través de la pared" (filtro cerrado y más baja)
export function muffle(on) {
  if (!A.ctx) return;
  const t = A.mctx.currentTime;
  A.musicFilter.frequency.setTargetAtTime(on ? 520 : 20000, t, on ? 0.08 : 0.25);
  A.muffled = on;
  A.music.gain.setTargetAtTime(mg(on ? 0.58 : 1), t, 0.15);
}
