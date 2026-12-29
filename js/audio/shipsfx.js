// Identidad sonora de cada unidad del hangar (se suma al banco general de js/audio/sfx.js,
// que no se modifica): motor en marcha, propulsión, habilidad (activación, ejecución, final),
// impactos, daño acumulativo, averías y destrucción final sincronizada con js/game/shipfx.js.
import { A, onReady } from './engine.js';
import { voice } from './synth.js';
import { admit } from './mix.js';

let DRY;
let WET;
let HALL;
onReady(() => {
  DRY = A.sfx;
  const mk = (amt) => {
    const g = A.ctx.createGain();
    const s = A.ctx.createGain();
    s.gain.value = amt;
    g.connect(A.sfx);
    g.connect(s).connect(A.revSfx);
    return g;
  };
  WET = mk(0.45);
  HALL = mk(1);
});

const now = () => A.ctx.currentTime;
const R = (a, b) => a + Math.random() * (b - a);
const ok = () => A.ctx && A.sfxOn && A.ctx.state === 'running';
const last = new Map();
const gate = (k, gap) => {
  const t = now();
  if (t - (last.get(k) ?? -1) < gap) return false;
  last.set(k, t);
  return true;
};

// Atajos de timbre
const noise = (dest, t, type, f, f2, d, vol, q = 1, a = 0.004) => voice(dest, t, { wave: 'noise', flt: [type, f, f2, d, q], a, d, vol });
const tone = (dest, t, wave, f, f2, d, vol, extra = {}) => voice(dest, t, { wave, f, f2, pt: d * 0.8, d, vol, ...extra });
const boom = (t, f, d, vol, dest = WET) => tone(dest, t, 'sine', f, f * 0.3, d, vol);
const bell = (t, n, d, vol, dest = HALL) => voice(dest, t, { wave: 'sine', n, fm: [3.5, 2, d * 0.7], d, vol });
// vidrio técnico (cerámica, pétalos, cristales): dos parciales cortos y limpios
const glass = (t, f, vol, pan = 0, d = 0.35, dest = WET) => {
  voice(dest, t, { wave: 'sine', f, fm: [1.41, 1.1, d * 0.4], d, vol, pan });
  voice(dest, t, { wave: 'sine', f: f * 2.32, d: d * 0.45, vol: vol * 0.4, pan });
};
// mordaza de campo que cierra o se suelta: golpe seco y grave, sin chirrido metálico
const clamp = (t, f, vol, pan = 0) => {
  voice(DRY, t, { wave: 'sine', f: f * 1.8, f2: f * 0.6, pt: 0.05, d: 0.16, vol, pan });
  voice(DRY, t, { wave: 'noise', flt: ['bandpass', f * 9, 0, 0, 2.5], d: 0.03, vol: vol * 0.7, pan });
};
// diapasón: dos senos casi iguales que baten entre sí
const fork = (t, f, vol, d = 0.8, a = 0.004) => {
  voice(HALL, t, { wave: 'sine', f, a, d, vol, pan: -0.25 });
  voice(HALL, t, { wave: 'sine', f: f * 1.007, a, d, vol, pan: 0.25 });
};
// aire que se aspira y se corta en seco (una entrada al revés)
const suck = (t, d, f, f2, vol, q = 1.5) => voice(HALL, t, { wave: 'noise', flt: ['bandpass', f, f2, d, q], a: d * 0.96, d: d * 0.04, vol });
const pad = (t, notes, dur, vol, wave = 'sine', dest = HALL) =>
  notes.forEach((n) => voice(dest, t, { wave, n, vib: [5, 10], a: Math.min(0.5, dur * 0.3), d: 0.3, s: 0.8, dur, r: 0.6, vol }));

// ═══ MOTOR EN MARCHA (bucle continuo, responde a la velocidad y al daño) ═════════════
// Cada motor es sobre todo "aire" (ruido filtrado que se abre con la velocidad, como un
// chorro real) más un cuerpo tonal grave y discreto: nada de acordes sostenidos que
// choquen con la música. osc: [forma, Hz, vol, desafinación] · noise: [[tipo, Hz, Q, vol]]
// flt: filtro general [tipo, Hz, Q] · open: cuánto se abre con la velocidad · bend: subida de
// tono con la velocidad · lfo: [Hz, profundidad] · drive: saturación · tic: detalles
// sueltos ('zap' chispas, 'tick' mecanismo, 'chime' destellos) · gain: nivel relativo
// (igualado por sonoridad percibida: los graves pesan menos al oído, los agudos más)
const ENGINES = {
  // Satélite: siseo suave de propulsores de gas frío y zumbido de reacción
  recon: { osc: [['sine', 58, 0.35, 0], ['triangle', 116, 0.12, 0]], noise: [['bandpass', 900, 0.8, 0.55]], flt: ['lowpass', 900, 0.7], open: 1.4, bend: 0.06 },
  // Furtivo: susurro aireado y casi sin tono
  phantom: { osc: [['sine', 46, 0.3, 0]], noise: [['bandpass', 2400, 1.1, 0.45], ['lowpass', 500, 0.7, 0.3]], flt: ['lowpass', 2200, 0.6], open: 1.2, bend: 0.04 },
  // Tormenta: zumbido iónico de red eléctrica (60/120 Hz) + crepitar del arco
  volt: { osc: [['sine', 60, 0.4, 0], ['sine', 120, 0.22, 0], ['triangle', 180, 0.06, 0]], noise: [['highpass', 3200, 0.7, 0.16]], flt: ['lowpass', 1400, 0.8], open: 1.1, bend: 0.05, lfo: [0.9, 0.12], tic: 'zap' },
  // Plasma: rugido cálido que respira
  nova: { osc: [['sine', 70, 0.35, 0]], noise: [['lowpass', 700, 0.9, 0.7], ['bandpass', 1600, 1.4, 0.15]], flt: ['lowpass', 1100, 0.7], open: 1.3, bend: 0.05, lfo: [0.35, 0.18] },
  // Acorazado: retumbar profundo de dos motores de fusión
  titan: { gain: 0.75, osc: [['sawtooth', 38, 0.45, 0], ['sawtooth', 38.4, 0.35, 0], ['sine', 57, 0.3, 0]], noise: [['lowpass', 260, 0.8, 0.8]], flt: ['lowpass', 260, 0.9], open: 1.2, bend: 0.05, drive: 2 },
  // Cristal: silbido vítreo muy suave, como una copa frotada
  aurora: { gain: 2.2, osc: [['sine', 880, 0.05, 0], ['sine', 1318, 0.025, 6]], noise: [['bandpass', 3800, 9, 0.5], ['lowpass', 400, 0.7, 0.25]], flt: ['lowpass', 5000, 0.6], open: 0.6, bend: 0.03, lfo: [2.6, 0.2], tic: 'chime' },
  // Portadrones: turbinas gemelas con el zumbido de los drones acoplados
  warden: { gain: 1.3, osc: [['triangle', 92, 0.2, 0], ['triangle', 93.2, 0.2, 0]], noise: [['bandpass', 1100, 2, 0.55], ['lowpass', 300, 0.8, 0.35]], flt: ['lowpass', 1600, 0.7], open: 1.3, bend: 0.07, lfo: [13, 0.08] },
  // Reloj: zumbido grave de estación y mecanismo que hace tic-tac
  chrono: { osc: [['sine', 66, 0.35, 0], ['sine', 99, 0.1, 0]], noise: [['lowpass', 420, 0.7, 0.4]], flt: ['lowpass', 800, 0.7], open: 1, bend: 0.04, tic: 'tick' },
  // Vacío: batido subgrave (dos senos casi iguales) y viento oscuro
  quantum: { osc: [['sine', 34, 0.55, 0], ['sine', 35.2, 0.5, 0]], noise: [['lowpass', 280, 1.2, 0.45]], flt: ['lowpass', 420, 0.8], open: 1.2, bend: 0.03, lfo: [0.22, 0.25] },
  // Astral: aliento coral (ruido resonante) y una sola nota pura con vibrato lento
  seraph: { gain: 2.4, osc: [['sine', 392, 0.07, 0]], noise: [['bandpass', 1500, 10, 0.5], ['bandpass', 2250, 10, 0.3]], flt: ['lowpass', 4000, 0.6], open: 0.5, bend: 0.02, lfo: [0.5, 0.15], tic: 'chime' },
};
const ENGINE_VOL = 0.065;

let eng = null;

export function startEngine(skin) {
  stopEngine();
  onReady(() => {
    if (eng) return;
    const ctx = A.ctx;
    const E = ENGINES[skin.voice] ?? ENGINES.recon;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.gain.setTargetAtTime(ENGINE_VOL * (E.gain ?? 1), ctx.currentTime, 0.4);
    out.connect(A.sfx);
    const trem = ctx.createGain();
    trem.connect(out);
    const flt = ctx.createBiquadFilter();
    [flt.type, flt.frequency.value, flt.Q.value] = E.flt;
    let head = flt;
    if (E.drive) {
      const ws = ctx.createWaveShaper();
      const c = new Float32Array(256);
      for (let i = 0; i < 256; i++) c[i] = Math.tanh(((i / 255) * 2 - 1) * E.drive) / Math.tanh(E.drive);
      ws.curve = c;
      flt.connect(ws);
      head = ws;
    }
    head.connect(trem);
    const nodes = [out, trem, flt];
    const oscs = E.osc.map(([wave, f, vol, det]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = wave;
      o.frequency.value = f;
      o.detune.value = det;
      g.gain.value = vol;
      o.connect(g).connect(flt);
      o.start();
      nodes.push(o, g);
      return o;
    });
    // Capas de aire: cada una con su filtro, que se abre con la velocidad
    const air = (E.noise ?? []).map(([type, f, q, vol], i) => {
      const src = ctx.createBufferSource();
      src.buffer = A.noise;
      src.loop = true;
      src.loopStart = i * 0.37; // capas desfasadas: sin patrón repetido audible
      const nf = ctx.createBiquadFilter();
      const ng = ctx.createGain();
      nf.type = type;
      nf.frequency.value = f;
      nf.Q.value = q;
      ng.gain.value = vol;
      src.connect(nf).connect(ng).connect(flt);
      src.start(0, i * 0.37);
      nodes.push(src, nf, ng);
      return { nf, f, ng, vol };
    });
    if (E.lfo) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = E.lfo[0];
      lg.gain.value = E.lfo[1];
      trem.gain.value = 1 - E.lfo[1];
      l.connect(lg).connect(trem.gain);
      l.start();
      nodes.push(l, lg);
    }
    eng = { out, flt, oscs, air, E, base: E.osc.map((o) => o[1]), f0: E.flt[1], nodes, voice: skin.voice, crackT: 0, ticT: 0, thrust: 0 };
  });
}

export function stopEngine(fade = 0.25) {
  if (!eng) return;
  const e = eng;
  eng = null;
  const t = A.ctx.currentTime;
  e.out.gain.cancelScheduledValues(t);
  e.out.gain.setTargetAtTime(0.0001, t, fade / 3);
  setTimeout(() => {
    for (const n of e.nodes) {
      try { n.stop?.(); } catch { /* ya detenido */ }
      n.disconnect();
    }
  }, fade * 1000 + 300);
}

// Detalles sueltos propios de cada motor (suenan por DRY, muy bajos)
const TICS = {
  zap(t, k) {
    noise(DRY, t, 'bandpass', R(3500, 7000), 0, 0.015, 0.05 + k * 0.05, 6);
    if (Math.random() < 0.35) noise(DRY, t + 0.03, 'bandpass', R(2500, 5000), 0, 0.012, 0.04, 6);
  },
  tick(t) {
    tone(DRY, t, 'sine', 2600, 2400, 0.025, 0.018);
    noise(DRY, t, 'highpass', 6000, 0, 0.01, 0.03);
  },
  chime(t) {
    voice(HALL, t, { wave: 'sine', f: R(1800, 3200), fm: [2.01, 0.6, 0.4], d: 0.6, vol: 0.008 });
  },
};

// Se llama varias veces por segundo: propulsión (velocidad) y averías (daño)
export function tickEngine(thrust, dmg, dt) {
  if (!eng || !A.ctx || A.ctx.state !== 'running') return;
  const t = now();
  const E = eng.E;
  // Suavizado propio: el motor no salta con cada corrección del puntero
  eng.thrust += (thrust - eng.thrust) * 0.35;
  const th = eng.thrust;
  const wob = dmg >= 2 ? 1 + (Math.random() - 0.5) * 0.04 : 1;
  eng.oscs.forEach((o, i) => o.frequency.setTargetAtTime(eng.base[i] * (1 + th * (E.bend ?? 0.05)) * wob, t, 0.15));
  eng.flt.frequency.setTargetAtTime(eng.f0 * (1 + th * (E.open ?? 1)), t, 0.15);
  for (const a of eng.air) {
    a.nf.frequency.setTargetAtTime(a.f * (1 + th * (E.open ?? 1) * 0.6), t, 0.15);
    a.ng.gain.setTargetAtTime(a.vol * (0.45 + th * 0.9), t, 0.12);
  }
  // Motor dañado: baja de potencia y "tose" a ratos
  const drop = dmg >= 2 && Math.random() < 0.1 ? 0.3 : 1;
  eng.out.gain.setTargetAtTime(ENGINE_VOL * (E.gain ?? 1) * (1 - dmg * 0.12) * drop * (0.75 + th * 0.4), t, 0.08);
  if (!A.sfxOn) return;
  // Detalles del motor: chispas (más con velocidad), tic-tac regular, destellos cristalinos
  if (E.tic && (eng.ticT -= dt) <= 0) {
    if (E.tic === 'tick') eng.ticT = 0.5;
    else if (E.tic === 'zap') eng.ticT = R(0.25, 0.9) / (0.5 + th);
    else eng.ticT = R(1.2, 3);
    TICS[E.tic](t, th);
  }
  // Averías: chasquidos eléctricos desde el primer daño, más con cada vida perdida
  if (dmg && (eng.crackT -= dt) <= 0) {
    eng.crackT = R(0.7, 1.8) / dmg;
    for (let i = 0; i < 1 + dmg; i++) noise(DRY, t + R(0, 0.12), 'bandpass', R(2500, 6000), 0, 0.02, 0.05 * dmg, 4);
  }
}

// ═══ HABILIDAD: activación (+ capa sostenida durante su duración) ═════════════════════
const START = {
  // Recon: el diapasón suena tres veces, cada una más honda, y el frente sale con la primera
  shockwave(t) {
    boom(t, 95, 0.5, 0.34);
    noise(WET, t, 'lowpass', 3500, 300, 0.45, 0.2, 0.9);
    [660, 495, 330].forEach((f, i) => fork(t + i * 0.09, f, 0.07 - i * 0.012, 0.9));
  },
  phase(t, d) {
    noise(WET, t, 'bandpass', 3500, 400, 0.6, 0.2, 2);
    tone(HALL, t, 'sine', 880, 220, 0.7, 0.08, { vib: [7, 40] });
    voice(HALL, t + 0.1, { wave: 'sine', f: 440, vib: [3, 30], a: 0.3, d: 0.3, s: 0.6, dur: d - 0.4, r: 0.4, vol: 0.025 });
  },
  emp(t) {
    tone(DRY, t, 'sawtooth', 180, 2400, 0.22, 0.09, { flt: ['bandpass', 1500, 4000, 0.2, 3] });
    noise(DRY, t + 0.2, 'highpass', 3000, 0, 0.12, 0.3);
    boom(t + 0.2, 140, 0.35, 0.35);
  },
  plasma(t, d) {
    noise(WET, t, 'lowpass', 400, 3000, 0.5, 0.3);
    tone(WET, t, 'sine', 110, 440, 0.5, 0.18);
    [76, 80, 83, 88].forEach((n, i) => voice(HALL, t + 0.06 + i * 0.06, { wave: 'sine', n, d: 0.7, vol: 0.035, pan: i % 2 ? 0.4 : -0.4 })); // los pétalos se abren
    voice(WET, t + 0.2, { wave: 'noise', flt: ['bandpass', 1100, 0, 0, 0.8], a: 0.2, d: 0.3, s: 0.8, dur: d - 0.4, r: 0.4, vol: 0.06 });
    voice(WET, t + 0.2, { wave: 'sawtooth', f: 73, flt: ['lowpass', 500], a: 0.2, d: 0.3, s: 0.8, dur: d - 0.4, r: 0.4, vol: 0.03, vib: [6, 20] });
  },
  // Titan: las dieciocho puertas se desbloquean en oleada, el reactor toma presión y arma
  barrage(t) {
    for (let i = 0; i < 6; i++) clamp(t + i * 0.035, 170 + i * 22, 0.12, i % 2 ? 0.5 : -0.5);
    tone(WET, t, 'sawtooth', 55, 150, 0.35, 0.09, { flt: ['lowpass', 300, 900, 0.35, 2] });
    noise(WET, t + 0.05, 'bandpass', 500, 2200, 0.32, 0.12, 1.2, 0.15);
    boom(t + 0.22, 62, 0.45, 0.3);
  },
  contain(t, d) {
    [76, 83, 88, 95].forEach((n, i) => bell(t + i * 0.05, n, 0.9, 0.06));
    pad(t + 0.2, [64, 71, 76], d - 0.5, 0.02, 'triangle');
  },
  // Matriarch: la orden (dos notas de la colmena) y seis celdas que se abren y lanzan
  drones(t) {
    tone(WET, t, 'triangle', 392, 392, 0.12, 0.06);
    tone(WET, t + 0.08, 'triangle', 587, 587, 0.2, 0.06);
    for (let i = 0; i < 6; i++) {
      const pan = (i % 2 ? 1 : -1) * 0.5;
      const at = t + 0.12 + i * 0.07;
      clamp(at, 240, 0.07, pan);
      voice(WET, at, { wave: 'noise', flt: ['bandpass', 700, 3000, 0.22, 2], a: 0.02, d: 0.24, vol: 0.09, pan });
      voice(DRY, at, { wave: 'sawtooth', f: 150, f2: 480, pt: 0.2, d: 0.26, vol: 0.022, pan, flt: ['lowpass', 1400, 0, 0, 1.5] });
    }
  },
  // Chrono: el giroscopio frena todo. El sonido entero baja y se queda en vilo sobre una nota
  stasis(t, d) {
    suck(t, 0.24, 600, 4500, 0.16);
    glass(t + 0.25, 1046, 0.09, 0, 1.1, HALL);
    glass(t + 0.27, 1568, 0.05, 0.4, 0.9, HALL);
    tone(WET, t + 0.25, 'sawtooth', 420, 70, 0.9, 0.06, { flt: ['lowpass', 2000, 200, 0.9] });
    boom(t + 0.25, 80, 0.6, 0.25);
    voice(HALL, t + 0.4, { wave: 'sine', f: 98, a: 0.3, d: 0.4, s: 0.7, dur: d - 0.6, r: 0.5, vol: 0.05, vib: [0.5, 15] });
    voice(HALL, t + 0.5, { wave: 'sine', f: 1568, a: 0.4, d: 0.4, s: 0.6, dur: d - 0.8, r: 0.5, vol: 0.008, vib: [3, 8] });
  },
  singularity(t, d) {
    tone(WET, t, 'sine', 140, 28, 0.8, 0.45);
    noise(WET, t, 'lowpass', 200, 2500, 0.5, 0.2);
    voice(WET, t + 0.3, { wave: 'sine', f: 32, a: 0.3, d: 0.3, s: 0.9, dur: d - 0.5, r: 0.4, vol: 0.13, vib: [0.6, 30] });
    voice(HALL, t + 0.3, { wave: 'noise', flt: ['lowpass', 300, 0, 0, 1], a: 0.4, d: 0.3, s: 0.7, dur: d - 0.5, r: 0.4, vol: 0.08 });
  },
  constellation(t, d) {
    pad(t, [60, 64, 67, 72, 76], d - 0.4, 0.03, 'triangle');
    [84, 88, 91, 96].forEach((n, i) => bell(t + 0.1 + i * 0.07, n, 1.6, 0.05));
    noise(HALL, t, 'highpass', 6000, 0, 1.6, 0.05);
  },
};

const panOf = (x) => Math.max(-0.8, Math.min(0.8, (x ?? 0) * 1.6));
const V = (k = 0.08) => 1 + (Math.random() * 2 - 1) * k; // variación sutil de tono

// Impacto de un proyectil según el material de la pieza (nunca agudo ni repetitivo)
const HITS = {
  metal(t, p) {
    const f = 380 * V(0.15);
    for (const k of [1, 2.7, 4.1]) voice(WET, t, { wave: 'sine', f: f * k, d: 0.16 / k, vol: 0.05, pan: p });
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 2200 * V(), 0, 0, 2], d: 0.03, vol: 0.09, pan: p });
  },
  heavy(t, p) {
    voice(WET, t, { wave: 'sine', f: 150 * V(), f2: 90, pt: 0.2, d: 0.3, vol: 0.16, pan: p });
    voice(DRY, t, { wave: 'noise', flt: ['lowpass', 1400, 300, 0.12, 1], d: 0.12, vol: 0.12, pan: p });
  },
  rock(t, p) {
    voice(DRY, t, { wave: 'noise', flt: ['lowpass', 1800 * V(0.2), 250, 0.14, 1], d: 0.14, vol: 0.16, pan: p });
    voice(DRY, t, { wave: 'sine', f: 120 * V(), f2: 60, pt: 0.1, d: 0.12, vol: 0.12, pan: p });
    for (let i = 0; i < 3; i++) voice(DRY, t + R(0.01, 0.08), { wave: 'noise', flt: ['bandpass', R(900, 1800), 0, 0, 3], d: 0.02, vol: 0.05, pan: p });
  },
  toxic(t, p) {
    voice(DRY, t, { wave: 'sine', f: 260 * V(0.15), f2: 110, pt: 0.08, d: 0.1, vol: 0.09, pan: p });
    voice(DRY, t + 0.02, { wave: 'noise', flt: ['highpass', 2600], a: 0.02, d: 0.22, vol: 0.05, pan: p });
  },
  crystal(t, p) {
    voice(WET, t, { wave: 'sine', f: 900 * V(0.2), fm: [2.76, 1.2, 0.15], d: 0.25, vol: 0.04, pan: p });
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 3000, 0, 0, 3], d: 0.02, vol: 0.05, pan: p });
  },
};

// Ejecución: cada acción de la habilidad sobre una pieza
const FX = {
  // Cañón de ala del Titan: golpe grave con cuerpo + chasquido del mecanismo + cola de sala.
  // Tono y filtro varían en cada disparo para que una ráfaga nunca suene idéntica.
  titanShot: (t, e) => {
    const p = panOf(e?.x);
    const v = V(0.07);
    voice(DRY, t, { wave: 'sine', f: 105 * v, f2: 42, pt: 0.12, d: 0.2, vol: 0.3, pan: p });
    voice(DRY, t, { wave: 'triangle', f: 210 * v, f2: 80, pt: 0.05, d: 0.06, vol: 0.08, pan: p, flt: ['lowpass', 900] });
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', R(900, 1400), 300, 0.1, 1.2], d: 0.1, vol: 0.16, pan: p });
    voice(WET, t + 0.01, { wave: 'noise', flt: ['lowpass', 900, 150, 0.35, 0.7], d: 0.35, vol: 0.07, pan: p });
    voice(DRY, t + 0.07, { wave: 'noise', flt: ['bandpass', 2600, 0, 0, 4], d: 0.015, vol: 0.05, pan: p }); // cerrojo
  },
  hit: (t, e) => (HITS[e?.mat] ?? HITS.metal)(t, panOf(e?.x)),
  zap: (t) => { noise(DRY, t, 'highpass', 2500, 0, 0.08, 0.3); tone(DRY, t, 'square', R(900, 1500), 300, 0.08, 0.04); },
  // carga del cañón de riel del Phantom: zumbido que sube
  charge: (t) => tone(DRY, t, 'sawtooth', 220, 1600, 0.22, 0.035, { flt: ['bandpass', 900, 3000, 0.22, 3] }),
  phaseCut: (t) => { noise(WET, t, 'bandpass', 2600, 900, 0.12, 0.12, 2); tone(WET, t, 'sine', 1200, 600, 0.1, 0.04); },
  burn: (t) => { noise(DRY, t, 'bandpass', 2000, 600, 0.25, 0.16, 1.2); tone(DRY, t, 'sine', 300, 120, 0.15, 0.06); },
  // Lanzamiento: chasquido de expulsión de la celda + encendido + silbido que se aleja
  launch: (t) => {
    const v = V(0.1);
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 600 * v, 0, 0, 2], d: 0.03, vol: 0.12 });
    voice(DRY, t + 0.06, { wave: 'sine', f: 140 * v, f2: 70, pt: 0.08, d: 0.1, vol: 0.12 });
    voice(DRY, t + 0.06, { wave: 'noise', flt: ['bandpass', 1400 * v, 3200, 0.3, 1.5], a: 0.02, d: 0.3, vol: 0.09 });
  },
  // Propulsión en vuelo: grano de siseo grave que crece con cuántos misiles vuelan
  mflight: (t, e) => voice(DRY, t, { wave: 'noise', flt: ['bandpass', R(900, 1300), 0, 0, 1.2], a: 0.03, d: 0.14, vol: 0.018 * Math.min(3, Math.sqrt(e?.n ?? 1)), pan: panOf(e?.x) * 0.5 }),
  // Explosión: cuerpo grave + capa por material, escalada por el tamaño del blanco
  blast: (t, e) => {
    const k = Math.max(0.7, Math.min(1.8, e?.size ?? 1));
    const p = panOf(e?.x);
    const v = V(0.1);
    voice(WET, t, { wave: 'sine', f: (120 / Math.sqrt(k)) * v, f2: 38, pt: 0.25, d: 0.3 + k * 0.15, vol: 0.18 + k * 0.06, pan: p });
    voice(WET, t, { wave: 'noise', flt: ['lowpass', 2400, 180, 0.3 + k * 0.1, 0.8], d: 0.3 + k * 0.1, vol: 0.13 + k * 0.03, pan: p });
    const m = e?.mat;
    if (m === 'rock') for (let i = 0; i < 4; i++) voice(DRY, t + R(0.02, 0.2), { wave: 'noise', flt: ['bandpass', R(600, 1500), 0, 0, 3], d: 0.03, vol: 0.06, pan: p });
    else if (m === 'toxic') voice(DRY, t + 0.05, { wave: 'noise', flt: ['highpass', 2200], a: 0.05, d: 0.5, vol: 0.06, pan: p });
    else if (m === 'crystal') voice(WET, t, { wave: 'sine', f: 1400 * v, fm: [2.76, 1.4, 0.3], d: 0.4, vol: 0.035, pan: p });
    else if (m === 'heavy') voice(WET, t, { wave: 'sine', f: 90 * v, d: 0.6, vol: 0.1, pan: p });
    else voice(DRY, t, { wave: 'noise', flt: ['bandpass', 2400 * v, 0, 0, 4], d: 0.04, vol: 0.05, pan: p });
  },
  trap: (t) => bell(t, 88 + ((Math.random() * 4) | 0) * 2, 0.4, 0.035, WET),
  release: (t) => { noise(HALL, t, 'highpass', 5000, 0, 0.5, 0.12); [76, 81, 88].forEach((n, i) => bell(t + i * 0.04, n, 0.8, 0.05)); },
  ram: (t) => { tone(DRY, t, 'triangle', 220, 80, 0.08, 0.12); noise(DRY, t, 'bandpass', 2500, 0, 0.03, 0.15, 3); },
  consume: (t) => tone(WET, t, 'sine', R(500, 800), 60, 0.25, 0.08),
  collapse: (t) => { boom(t, 70, 0.9, 0.5); noise(WET, t, 'lowpass', 3000, 100, 0.8, 0.3); },
  starCut: (t) => bell(t, [84, 86, 88, 91, 93][(Math.random() * 5) | 0], 0.6, 0.05, WET),
  ascend: (t) => { pad(t, [55, 62, 67, 71, 74], 1.4, 0.04, 'triangle'); boom(t, 60, 1.2, 0.4); noise(HALL, t, 'highpass', 5000, 0, 1.5, 0.08); },
};

const END = {
  phase: (t) => { noise(WET, t, 'bandpass', 400, 3500, 0.4, 0.12, 2); tone(WET, t, 'sine', 220, 880, 0.35, 0.05); },
  emp: (t) => { for (let i = 0; i < 3; i++) noise(DRY, t + i * 0.07, 'bandpass', 5000, 0, 0.02, 0.08, 4); },
  plasma: (t) => noise(WET, t, 'lowpass', 2500, 200, 0.6, 0.12),
  drones: (t) => { for (let i = 0; i < 4; i++) noise(DRY, t + i * 0.08, 'bandpass', 2200, 0, 0.03, 0.15, 4); },
  stasis: (t) => tone(WET, t, 'sawtooth', 70, 420, 0.6, 0.06, { flt: ['lowpass', 200, 2000, 0.6] }),
};

// ═══ IMPACTO RECIBIDO: capa propia sobre el golpe general (sfx.hit) ════════════════════
const HIT = {
  satellite: (t) => { voice(WET, t, { wave: 'sine', f: 480, fm: [2.4, 2, 0.2], d: 0.5, vol: 0.08 }); },
  ship: (t) => { boom(t, 70, 0.4, 0.3, DRY); noise(DRY, t, 'lowpass', 900, 0, 0.25, 0.15); },
  drone: (t) => { for (let i = 0; i < 4; i++) noise(DRY, t + i * 0.04, 'bandpass', R(3000, 6000), 0, 0.02, 0.15, 4); },
  entity: (t) => { tone(HALL, t, 'sine', 600, 150, 0.4, 0.08, { vib: [12, 60] }); },
  // Chrono: cristal que cede y un instante que resbala hacia atrás
  station: (t) => { glass(t, 1250, 0.07, 0, 0.5); tone(WET, t, 'sine', 300, 90, 0.35, 0.12); noise(DRY, t, 'lowpass', 1100, 0, 0.18, 0.13); },
  // Nova: vidrio solar que se cuartea y la mente que pierde una nota
  auto: (t) => { glass(t, 1700, 0.06, 0, 0.4); tone(HALL, t, 'triangle', 660, 415, 0.35, 0.06); noise(DRY, t, 'bandpass', 1800, 600, 0.2, 0.12, 1.2); },
  // Quantum: un ancla que se suelta y el vacío que tira
  singularity: (t) => { clamp(t, 210, 0.14); tone(WET, t, 'sine', 180, 36, 0.5, 0.2); },
};

// ═══ DESTRUCCIÓN FINAL (mismos tiempos que js/game/shipfx.js) ══════════════════════════
// Cada destrucción suena a SU nave y va sincronizada con su animación (js/game/shipfx.js ·
// DEATHS: mismos tiempos de cada fase). Ninguna comparte el estallido final.
const clank = (t, f, vol, pan = 0, d = 0.5) => voice(WET, t, { wave: 'sine', f, fm: [2.76, 3, d * 0.6], d, vol, pan });
const DEATH = {
  // RECON (0 · 0,35 · 0,7 · 0,95): el diapasón entra en resonancia. Tres notas que suben y baten
  // cada vez más fuerte; con la última la cerámica se hace añicos y la nota queda sonando sola
  breakup(t) {
    [[0, 330, 0.05], [0.35, 440, 0.075], [0.62, 660, 0.1]].forEach(([k, f, v]) => {
      fork(t + k, f, v, 0.95 - k, 0.05);
      voice(WET, t + k, { wave: 'triangle', f: f / 2, a: 0.04, d: 0.3, vol: v * 0.8 });
    });
    voice(WET, t, { wave: 'sine', f: 60, f2: 130, pt: 0.95, a: 0.6, d: 0.35, vol: 0.14, vib: [14, 40] });
    for (const [k, pan] of [[0, -0.7], [0.35, 0.7]]) { // las velas se sueltan
      clamp(t + k, 260, 0.16, pan);
      noise(HALL, t + k, 'bandpass', 3000, 900, 0.35, 0.08, 1.5);
    }
    boom(t + 0.95, 115, 0.55, 0.5, DRY);
    noise(DRY, t + 0.95, 'highpass', 2600, 0, 0.12, 0.35);
    noise(WET, t + 0.95, 'bandpass', 2400, 500, 0.6, 0.32, 0.9);
    for (let i = 0; i < 11; i++) glass(t + 0.97 + i * R(0.03, 0.075), R(1500, 3600), 0.05, R(-0.9, 0.9), R(0.15, 0.4));
    fork(t + 0.98, 660, 0.05, 1.6);
  },

  // PHANTOM (0,2 · 0,45 · 0,8): el camuflaje pierde la piel. Las teselas se apagan una a una,
  // cada vez más grave; la señal se corta, el aire se aspira y… nada. No hay explosión
  glitch(t) {
    for (let i = 0; i < 18; i++) {
      const at = 0.74 * (i / 18) ** 0.8;
      voice(DRY, t + at, { wave: 'square', f: 1900 * 0.9 ** i * R(0.95, 1.05), d: 0.028, vol: 0.05, pan: i % 2 ? 0.6 : -0.6, flt: ['bandpass', 2200 * 0.93 ** i, 0, 0, 2.5] });
    }
    for (const k of [0.2, 0.45]) { noise(DRY, t + k, 'bandpass', 4200, 1200, 0.09, 0.2, 3); tone(WET, t + k, 'sine', 240, 90, 0.18, 0.16); }
    voice(WET, t, { wave: 'sawtooth', f: 90, f2: 45, pt: 0.8, a: 0.2, d: 0.6, vol: 0.05, crush: 6, flt: ['lowpass', 700, 200, 0.8, 1] });
    suck(t + 0.42, 0.38, 500, 6500, 0.24, 1.2);
    tone(WET, t + 0.8, 'sine', 150, 30, 0.5, 0.34);
    noise(HALL, t + 0.81, 'bandpass', 5000, 700, 0.7, 0.09, 2);
    for (let i = 0; i < 7; i++) voice(HALL, t + 0.84 + i * 0.05, { wave: 'sine', f: R(2200, 4600), d: 0.05, vol: 0.025, pan: R(-1, 1) });
  },

  // TEMPEST (0,25 · 0,5 · 0,75 · 1,0): las tres celdas revientan, cada una más aguda; el arco se
  // queda sin dueño, lo suelta todo en un pulso y la nave se apaga como una red eléctrica
  overload(t) {
    voice(WET, t, { wave: 'sawtooth', f: 60, f2: 240, pt: 1, d: 1, vol: 0.06, uni: [2, 15], flt: ['lowpass', 600, 2400, 1, 2] });
    [0.25, 0.5, 0.75].forEach((k, n) => {
      tone(DRY, t + k - 0.12, 'sine', 500 + n * 250, 2200 + n * 1200, 0.12, 0.05);
      for (let i = 0; i < 4; i++) noise(DRY, t + k + i * 0.018, 'bandpass', R(2500, 6000), 0, 0.03, 0.22, 4, 0.001);
      tone(WET, t + k, 'sine', 190 + n * 50, 55, 0.22, 0.24);
      glass(t + k + 0.01, 1300 + n * 380, 0.05, n - 1, 0.25);
    });
    noise(DRY, t + 1, 'highpass', 2000, 0, 0.06, 0.5);
    boom(t + 1, 75, 0.6, 0.42, DRY);
    voice(WET, t + 1, { wave: 'sawtooth', f: 4000, f2: 40, pt: 0.35, d: 0.45, vol: 0.2, drive: 3 });
    voice(WET, t + 1.02, { wave: 'triangle', f: 240, f2: 28, pt: 1.1, d: 1.2, vol: 0.12 });
    for (let i = 0; i < 8; i++) noise(HALL, t + 1.1 + i * R(0.05, 0.12), 'bandpass', R(3000, 7000), 0, 0.02, 0.1, 6, 0.001);
  },

  // NOVA (0,15 · 0,32 · 0,49 · 0,66 · 1,1): NOVA repite su frase de cuatro notas cada vez más
  // lenta mientras los pétalos se sueltan; la estrella se encoge y florece por última vez
  solarflare(t) {
    [[0.0, 76], [0.09, 83], [0.18, 80], [0.27, 88], [0.42, 76], [0.56, 83], [0.72, 79]].forEach(([k, n], i) => voice(HALL, t + k, { wave: 'triangle', n: n - i * 0.12, d: 0.2 + i * 0.05, vol: 0.05, vib: i > 3 ? [6, 20 + i * 8] : undefined }));
    [0.15, 0.32, 0.49, 0.66].forEach((k, i) => glass(t + k, 2100 - i * 280, 0.08, i % 2 ? 0.7 : -0.7, 0.45));
    noise(WET, t, 'lowpass', 250, 4200, 1.05, 0.13, 1.5, 0.95);
    suck(t + 0.66, 0.44, 300, 3800, 0.16);
    boom(t + 1.1, 55, 1.8, 0.6);
    noise(WET, t + 1.1, 'lowpass', 6000, 200, 1.6, 0.33, 0.7);
    pad(t + 1.15, [64, 68, 71, 76, 83], 1.3, 0.03, 'triangle');
    for (let i = 0; i < 8; i++) glass(t + 1.15 + i * R(0.05, 0.11), R(1800, 3400), 0.035, R(-0.9, 0.9), 0.5, HALL);
  },

  // TITAN (0,2 · 0,55 · 0,9 · 1,15): el calor ya no cabe. Latidos del reactor cada vez más
  // seguidos, dos alas que saltan con un golpe hondo, la coraza que se abre y un trueno largo
  // con planchas de oro que caen
  reactor(t) {
    for (let i = 0; i < 9; i++) tone(WET, t + 1.05 * (1 - (1 - i / 9) ** 1.7), 'sine', 58 + i * 5, 34, 0.2, 0.2 + i * 0.012);
    voice(WET, t, { wave: 'sawtooth', f: 40, f2: 96, pt: 1.15, a: 0.5, d: 0.65, vol: 0.08, flt: ['lowpass', 220, 1100, 1.15, 2] });
    noise(HALL, t + 0.1, 'bandpass', 700, 3600, 1.05, 0.1, 1.4, 0.9); // presión
    for (const [k, pan] of [[0.2, -0.6], [0.55, 0.6]]) {
      voice(WET, t + k, { wave: 'sine', f: 95, f2: 30, pt: 0.3, d: 0.5, vol: 0.32, drive: 3, pan });
      noise(DRY, t + k, 'lowpass', 1800, 200, 0.35, 0.28, 1, 0.002);
      voice(HALL, t + k + 0.02, { wave: 'sine', f: 196, fm: [1.41, 2, 0.4], d: 0.9, vol: 0.07, pan });
    }
    clamp(t + 0.9, 130, 0.24);
    voice(WET, t + 1.15, { wave: 'sine', f: 46, f2: 22, pt: 1.6, d: 2.2, vol: 0.45, drive: 2 });
    noise(WET, t + 1.15, 'lowpass', 2600, 60, 2.1, 0.33, 0.8);
    noise(DRY, t + 1.15, 'highpass', 2500, 0, 0.1, 0.25);
    [392, 294, 440, 247, 330, 196].forEach((f, i) => voice(HALL, t + 1.3 + i * R(0.1, 0.2), { wave: 'sine', f: f * V(0.03), fm: [1.41, 1.6, 0.35], d: 0.9, vol: 0.05, pan: R(-0.8, 0.8) }));
  },

  // AURORA PRISM (0,9): el cristal se tensa — un canto vítreo que sube y vibra, grietas que
  // crujen cada vez más seguidas, y estalla en esquirlas: un estallido de vidrio brillante
  // con una lluvia de campanitas que caen por todo el estéreo
  shatter(t) {
    voice(HALL, t, { wave: 'sine', f: 1100, f2: 2300, pt: 0.9, d: 0.9, vol: 0.05, vib: [6, 25], a: 0.3 });
    voice(HALL, t, { wave: 'sine', f: 1650, f2: 3450, pt: 0.9, d: 0.9, vol: 0.025, a: 0.3 });
    for (let i = 0; i < 10; i++) noise(DRY, t + 0.05 + 0.82 * (1 - (1 - i / 10) ** 1.8), 'bandpass', R(3500, 7000), 0, 0.02, 0.14, 8, 0.001);
    noise(DRY, t + 0.9, 'highpass', 3000, 0, 0.18, 0.55);
    noise(HALL, t + 0.9, 'highpass', 6000, 0, 0.9, 0.18);
    for (let i = 0; i < 14; i++) voice(HALL, t + 0.92 + i * R(0.03, 0.08), { wave: 'sine', n: 86 + ((Math.random() * 14) | 0), fm: [3.01, 1.5, 0.3], d: R(0.4, 1), vol: 0.05, pan: R(-0.9, 0.9) });
    boom(t + 0.9, 160, 0.25, 0.15, DRY);
  },

  // MATRIARCH (0,05–0,3 · 0,55 · 1,0): la orden de salvarse (tres notas), seis lanzamientos que se
  // abren por el estéreo y se pierden a lo lejos; la colmena queda sola, su zumbido cae, y se
  // deshace en celdas de vidrio
  scatter(t) {
    [587, 494, 392].forEach((f, i) => tone(WET, t + i * 0.07, 'triangle', f, f, 0.16, 0.07));
    for (let i = 0; i < 6; i++) {
      const pan = (i % 2 ? 1 : -1) * (0.35 + (i >> 1) * 0.3);
      const at = t + 0.06 + (i >> 1) * 0.09;
      clamp(at, 230, 0.08, pan * 0.5);
      voice(WET, at, { wave: 'noise', flt: ['bandpass', 600, 3400, 0.35, 2], a: 0.03, d: 0.5, vol: 0.09, pan });
      voice(HALL, at + 0.05, { wave: 'sawtooth', f: 160, f2: 520, pt: 0.35, d: 0.6, vol: 0.02, pan, flt: ['lowpass', 1500, 500, 0.6, 1.5] });
    }
    voice(WET, t, { wave: 'triangle', f: 185, f2: 92, pt: 0.95, a: 0.2, d: 0.8, vol: 0.1, uni: [2, 14] }); // la colmena se apaga
    for (const pan of [-0.6, 0.6]) glass(t + 0.55 + (pan + 0.6) * 0.03, 820, 0.09, pan, 0.4);
    boom(t + 1, 90, 0.8, 0.5);
    noise(WET, t + 1, 'bandpass', 1100, 280, 0.8, 0.34, 1.1);
    noise(DRY, t + 1, 'highpass', 3000, 0, 0.06, 0.24);
    for (let i = 0; i < 10; i++) glass(t + 1.03 + i * R(0.04, 0.09), [784, 988, 1175, 1568][i % 4] * V(0.02), 0.05, R(-0.9, 0.9), 0.35);
  },

  // CHRONO (0,2 · 0,42 · 0,6 · 0,86 · 1,2): los aros retroceden y se paran uno a uno (tres cristales
  // que bajan), el tiempo se queda en vilo sin sonido… y el instante se rompe a cámara lenta
  rewind(t) {
    suck(t, 0.2, 400, 3000, 0.14);
    suck(t + 0.2, 0.22, 350, 2600, 0.16);
    suck(t + 0.42, 0.18, 300, 2200, 0.18);
    [[0.2, 1318], [0.42, 988], [0.6, 740]].forEach(([k, f], i) => { glass(t + k, f, 0.11, i - 1, 0.5, HALL); clamp(t + k, 200 - i * 35, 0.16); });
    voice(WET, t, { wave: 'sawtooth', f: 330, f2: 28, pt: 0.86, d: 0.86, vol: 0.07, flt: ['lowpass', 2500, 120, 0.86, 1.5], uni: [2, 10] });
    voice(HALL, t + 0.86, { wave: 'sine', f: 1568, a: 0.02, d: 0.32, vol: 0.02 }); // el instante en vilo
    boom(t + 1.2, 60, 1.6, 0.42);
    noise(HALL, t + 1.2, 'highpass', 4200, 0, 1.3, 0.13, 1, 0.02);
    [1568, 1318, 1175, 988, 880, 740, 659, 587].forEach((f, i) => glass(t + 1.22 + i * (0.06 + i * 0.022), f, 0.07, i % 2 ? 0.6 : -0.6, 0.9, HALL));
  },

  // QUANTUM (0,12 · 0,26 · 0,4 · 0,55 → 1,0): cuatro anclas ceden, cada golpe más grave; el vacío
  // se traga el sonido entero, un instante de silencio y el golpe sub que lo devuelve
  collapse(t) {
    [0.12, 0.26, 0.4, 0.55].forEach((k, i) => {
      clamp(t + k, 250 - i * 45, 0.26, i % 2 ? 0.6 : -0.6);
      tone(HALL, t + k, 'sine', 620 - i * 120, 300 - i * 60, 0.35, 0.06);
    });
    noise(WET, t, 'lowpass', 7000, 120, 0.95, 0.26, 1.2, 0.9);
    voice(WET, t, { wave: 'sine', f: 420, f2: 32, pt: 0.95, d: 0.95, vol: 0.12, a: 0.6 });
    voice(WET, t, { wave: 'sine', f: 427, f2: 33, pt: 0.95, d: 0.95, vol: 0.1, a: 0.6 });
    voice(WET, t + 1.02, { wave: 'sine', f: 70, f2: 24, pt: 0.9, d: 1.6, vol: 0.7 });
    voice(HALL, t + 1.02, { wave: 'sawtooth', f: 90, f2: 900, pt: 0.6, d: 0.9, vol: 0.05, flt: ['lowpass', 300, 3000, 0.6, 3], uni: [3, 25] });
    noise(HALL, t + 1.02, 'bandpass', 400, 2400, 1.2, 0.18, 2, 0.4);
  },

  // SERAPH ASCENDANT (1,3): se eleva en un pilar de luz — coro que sube, aliento de luz y
  // arpa ascendente; al disolverse, una cascada de campanas y un acorde mayor luminoso.
  // Sin explosión: asciende
  ascend(t) {
    pad(t, [57, 64, 69, 73, 76], 1.3, 0.035, 'triangle');
    voice(HALL, t, { wave: 'noise', flt: ['bandpass', 800, 3200, 1.3, 8], a: 1, d: 0.35, vol: 0.12 });
    [69, 73, 76, 81, 85, 88, 93].forEach((n, i) => voice(HALL, t + 0.2 + i * 0.15, { wave: 'triangle', n, d: 0.9, vol: 0.05, pan: (i % 2 ? 0.4 : -0.4) }));
    [81, 85, 88, 93, 97, 100].forEach((n, i) => bell(t + 1.3 + i * 0.07, n, 2.2, 0.07));
    pad(t + 1.3, [69, 76, 81, 85], 1.6, 0.03, 'sine');
    boom(t + 1.3, 90, 0.8, 0.18);
  },
};

// ═══ JEFES Y REPARACIÓN (sincronizado con ship.js · REPAIRS: mismos tiempos k·dur) ═══
const REPAIR = {
  // Cápsula de suministro: llega con sus propulsores, se acopla (golpe metálico), el brazo
  // se despliega con servos, suelda el parche (chisporroteo), lo presiona, se repliega y
  // la cápsula se va
  recon(t, d) {
    noise(WET, t, 'bandpass', 600, 2400, d * 0.24, 0.12, 1.5, d * 0.18);
    clank(t + d * 0.24, 420, 0.12, 0, 0.5);
    noise(DRY, t + d * 0.24, 'lowpass', 1200, 0, 0.08, 0.15);
    voice(DRY, t + d * 0.25, { wave: 'sawtooth', f: 180, f2: 420, pt: d * 0.12, d: d * 0.13, vol: 0.03, vib: [30, 15], flt: ['lowpass', 1400, 0, 0, 2] });
    for (let i = 0; i < 18; i++) noise(DRY, t + d * (0.38 + i * 0.019), 'bandpass', R(3500, 7000), 0, 0.025, 0.09, 5, 0.001);
    voice(WET, t + d * 0.38, { wave: 'sine', f: 2600, d: d * 0.34, vol: 0.012, vib: [60, 30] });
    clank(t + d * 0.7, 300, 0.08, 0, 0.3);
    voice(DRY, t + d * 0.74, { wave: 'sawtooth', f: 420, f2: 160, pt: d * 0.1, d: d * 0.1, vol: 0.03, vib: [30, 15], flt: ['lowpass', 1400, 0, 0, 2] });
    noise(WET, t + d * 0.84, 'bandpass', 2400, 500, d * 0.16, 0.12, 1.5);
  },
  // Drones: dos despegues zumbantes, soldadura con chasquidos eléctricos, la plancha encaja
  // (golpe hueco) y los remaches suenan uno a uno; los drones vuelven a sus bahías
  warden(t, d) {
    for (const [k, pan] of [[0, -0.5], [0.04, 0.5]]) voice(DRY, t + k, { wave: 'sawtooth', f: 200, f2: 560, pt: d * 0.2, d: d * 0.24, vol: 0.03, pan, vib: [28, 40], flt: ['bandpass', 1200, 0, 0, 2] });
    for (let i = 0; i < 14; i++) noise(DRY, t + d * (0.3 + i * 0.033), 'bandpass', R(2000, 5000), 0, 0.03, 0.08, 4, 0.001);
    voice(WET, t + d * 0.3, { wave: 'square', f: 110, d: d * 0.48, vol: 0.02, flt: ['lowpass', 500, 0, 0, 1], vib: [20, 30] });
    boom(t + d * 0.5, 150, 0.3, 0.12, DRY);
    clank(t + d * 0.5, 260, 0.08, 0, 0.5);
    for (let i = 0; i < 8; i++) clank(t + d * (0.52 + i * 0.03), R(900, 1300), 0.03, (i % 4) / 2 - 0.75, 0.12);
    for (const [k, pan] of [[0.8, -0.5], [0.84, 0.5]]) voice(DRY, t + d * k, { wave: 'sawtooth', f: 560, f2: 220, pt: d * 0.18, d: d * 0.2, vol: 0.028, pan, vib: [28, 40], flt: ['bandpass', 1200, 0, 0, 2] });
  },
  // Nova: el haz solar crece (zumbido brillante), el vidrio se funde (borboteo grave) y se
  // cristaliza con un tintineo al enfriarse
  nova(t, d) {
    voice(WET, t, { wave: 'sawtooth', f: 220, f2: 660, pt: d * 0.2, d: d * 0.6, vol: 0.04, uni: [3, 15], flt: ['lowpass', 900, 3000, d * 0.3, 1], a: d * 0.12 });
    noise(WET, t + d * 0.22, 'lowpass', 500, 1400, d * 0.4, 0.16, 2, d * 0.1);
    for (let i = 0; i < 6; i++) voice(DRY, t + d * (0.25 + i * 0.06), { wave: 'sine', f: R(90, 160), f2: R(200, 300), pt: 0.08, d: 0.1, vol: 0.05 });
    for (let i = 0; i < 6; i++) bell(t + d * (0.55 + i * 0.04), 88 + (i % 3) * 3, 0.5, 0.03);
  },
  // Phantom: el enjambre de nanobots susurra (chirridos agudos muy rápidos), cada escama
  // encaja con un clic seco y el camuflaje vuelve con un barrido aireado
  phantom(t, d) {
    for (let i = 0; i < 30; i++) voice(DRY, t + d * 0.25 * (i / 30) + R(0, 0.02), { wave: 'square', f: R(4000, 8000), d: 0.012, vol: 0.025, pan: R(-0.6, 0.6) });
    for (let i = 0; i < 7; i++) noise(DRY, t + d * (0.38 + i * 0.04), 'bandpass', 3200, 0, 0.02, 0.2, 6, 0.001);
    noise(HALL, t + d * 0.68, 'bandpass', 1500, 6000, d * 0.24, 0.14, 2, d * 0.08);
    voice(WET, t + d * 0.7, { wave: 'sine', f: 600, f2: 1400, pt: d * 0.2, d: d * 0.24, vol: 0.05 });
  },
  // Aurora: el cristal crece con un coro de copas frotadas que sube por armónicos
  aurora(t, d) {
    [76, 83, 88, 91, 95].forEach((n, i) => voice(HALL, t + d * (0.15 + i * 0.09), { wave: 'sine', n, vib: [5, 12], a: 0.08, d: 0.3, s: 0.6, dur: d * 0.4, r: 0.4, vol: 0.022 }));
    for (let i = 0; i < 8; i++) noise(DRY, t + d * (0.2 + i * 0.06), 'bandpass', R(5000, 8000), 0, 0.02, 0.05, 8, 0.001);
  },
  // Chrono: tic-tac al revés que se frena y un «rebobinado» de cinta; el reloj encaja
  chrono(t, d) {
    for (let i = 0; i < 18; i++) tone(DRY, t + d * 0.75 * (1 - (1 - i / 18) ** 1.6), 'sine', i % 2 ? 1500 : 1900, 0, 0.03, 0.05, { fm: [2.3, 1.5, 0.03] });
    voice(WET, t + d * 0.1, { wave: 'sawtooth', f: 60, f2: 900, pt: d * 0.6, d: d * 0.65, vol: 0.04, flt: ['lowpass', 400, 3000, d * 0.6, 1.5] });
    clank(t + d * 0.78, 700, 0.07, 0, 0.6);
    bell(t + d * 0.8, 69, 1.2, 0.06);
  },
  // Arc Tempest: chispazos de arco eléctrico (zumbido de red y crepitar) mientras el
  // cordón de soldadura chisporrotea y se enfría con un siseo
  volt(t, d) {
    voice(WET, t + d * 0.08, { wave: 'sawtooth', f: 120, d: d * 0.68, vol: 0.05, uni: [2, 20], flt: ['bandpass', 900, 0, 0, 2], a: 0.03, s: 0.8, dur: d * 0.6 });
    for (let i = 0; i < 26; i++) noise(DRY, t + d * (0.1 + i * 0.025), 'bandpass', R(2500, 7000), 0, 0.02, 0.16, 5, 0.001);
    noise(WET, t + d * 0.6, 'highpass', 3000, 0, d * 0.3, 0.1, 1, 0.02);
  },
  // Quantum: un remolino que absorbe (ruido que se oscurece y gira de lado a lado) y se
  // cierra con un golpe sub y un «pop» invertido
  quantum(t, d) {
    for (let i = 0; i < 4; i++) noise(WET, t + d * i * 0.18, 'bandpass', 2200 - i * 400, 300, d * 0.2, 0.06, 3, d * 0.05);
    voice(WET, t, { wave: 'sine', f: 300, f2: 40, pt: d * 0.75, d: d * 0.8, vol: 0.05, a: d * 0.3 });
    voice(WET, t + d * 0.74, { wave: 'sine', f: 55, f2: 30, pt: 0.4, d: 0.6, vol: 0.18 });
    voice(HALL, t + d * 0.74, { wave: 'sine', f: 200, f2: 1600, pt: 0.25, d: 0.3, vol: 0.04 });
  },
  // Golden Titan: pasos metálicos de los robots, sopletes (rugido de llama) y la placa de
  // oro atornillada con golpes pesados
  titan(t, d) {
    for (let i = 0; i < 8; i++) clank(t + d * (0.02 + i * 0.025), R(500, 700), 0.025, i % 2 ? 0.4 : -0.4, 0.1);
    noise(WET, t + d * 0.3, 'bandpass', 900, 0, d * 0.48, 0.12, 1.2, 0.05);
    for (let i = 0; i < 10; i++) noise(DRY, t + d * (0.32 + i * 0.045), 'bandpass', R(3000, 6000), 0, 0.02, 0.07, 5, 0.001);
    boom(t + d * 0.38, 110, 0.4, 0.2, DRY);
    for (let i = 0; i < 8; i++) clank(t + d * (0.5 + i * 0.032), R(250, 380), 0.05, (i % 4) / 2 - 0.75, 0.25);
    for (let i = 0; i < 8; i++) clank(t + d * (0.8 + i * 0.022), R(500, 700), 0.025, i % 2 ? 0.4 : -0.4, 0.1);
  },
  // Seraph: un coro desciende (acorde que baja suavemente), las plumas caen como un arpa
  // y queda un halo con una nota pura
  seraph(t, d) {
    pad(t, [81, 76, 72, 69], d * 0.7, 0.025, 'triangle');
    [93, 88, 84, 81, 76, 72, 69].forEach((n, i) => voice(HALL, t + d * (0.12 + i * 0.05), { wave: 'triangle', n, d: 0.6, vol: 0.035, pan: i % 2 ? 0.3 : -0.3 }));
    voice(HALL, t + d * 0.62, { wave: 'sine', n: 88, vib: [5, 8], a: 0.1, d: 0.4, s: 0.5, dur: d * 0.3, r: 0.5, vol: 0.03 });
  },
  // Respaldo (una nave sin reparación propia): enjambre de luz que sube y sella
  generic(t, d) {
    voice(HALL, t, { wave: 'sine', f: 400, f2: 1600, pt: d * 0.8, d: d * 0.85, vol: 0.04, vib: [6, 20], a: d * 0.3 });
    noise(HALL, t, 'bandpass', 1200, 4000, d * 0.8, 0.05, 6, d * 0.4);
    for (let i = 0; i < 10; i++) bell(t + d * (0.2 + i * 0.06), 84 + (i % 5) * 2, 0.4, 0.02);
  },
};

// ═══ PULSO: capa propia de cada nave (encima del golpe común de sfx.js) ═══════════════
// Corta (≤ 0,35 s) y discreta: el golpe común da el peso; esta capa dice QUIÉN dispara,
// con el mismo timbre que su motor y su habilidad. k = carga del pulso (0,55–1,5).
const PULSE = {
  // Recon: el diapasón (dos notas que baten) y el aire que empuja
  recon(t, k) {
    fork(t, 880, 0.03 * k, 0.45);
    noise(WET, t, 'bandpass', 1400, 3600, 0.16, 0.07 * k, 1.2, 0.01);
    tone(WET, t, 'sine', 180, 70, 0.18, 0.08 * k);
  },
  // Nova: la flor se abre (tres vidrios que suben sobre una bocanada cálida)
  nova(t, k) {
    noise(WET, t, 'lowpass', 500, 3000, 0.28, 0.1 * k, 1.2, 0.01);
    tone(WET, t, 'sine', 130, 280, 0.24, 0.07 * k);
    [76, 83, 88].forEach((n, i) => voice(HALL, t + i * 0.028, { wave: 'sine', n, d: 0.32, vol: 0.022 * k }));
  },
  // Phantom: teselas que se apagan en cadena bajo un soplo oscuro
  phantom(t, k) {
    noise(WET, t, 'bandpass', 4200, 700, 0.28, 0.1 * k, 2.5, 0.008);
    for (let i = 0; i < 4; i++) voice(DRY, t + i * 0.03, { wave: 'square', f: 1500 * 0.78 ** i, d: 0.024, vol: 0.022 * k, flt: ['bandpass', 1800, 0, 0, 2], pan: i % 2 ? 0.4 : -0.4 });
    tone(WET, t, 'sine', 150, 48, 0.24, 0.09 * k);
  },
  // Aurora: campanilla de cristal (quinta)
  aurora(t, k) {
    bell(t, 84, 0.5, 0.035 * k);
    bell(t + 0.04, 91, 0.45, 0.025 * k);
  },
  // Chrono: los escudos dan un salto (cristal grave) y el aire vuelve un instante atrás
  chrono(t, k) {
    glass(t, 784, 0.045 * k, 0, 0.4, HALL);
    glass(t + 0.07, 1175, 0.025 * k, 0.3, 0.3, HALL);
    tone(WET, t, 'sine', 210, 80, 0.2, 0.09 * k);
    suck(t + 0.05, 0.16, 900, 3200, 0.05 * k);
  },
  // Matriarch: las celdas se abren en cadena sobre un golpe de campo
  warden(t, k) {
    [587, 784, 988].forEach((f, i) => glass(t + i * 0.024, f, 0.028 * k, i - 1, 0.18));
    tone(WET, t, 'triangle', 170, 90, 0.2, 0.09 * k);
    noise(DRY, t, 'bandpass', 1500, 2800, 0.1, 0.07 * k, 2);
  },
  // Volt: chasquido eléctrico que sube y crepita
  volt(t, k) {
    tone(DRY, t, 'sawtooth', 300, 2600, 0.12, 0.045 * k, { flt: ['bandpass', 1600, 4200, 0.12, 3] });
    noise(DRY, t + 0.02, 'highpass', 3500, 0, 0.08, 0.14 * k);
    noise(DRY, t + 0.1, 'bandpass', R(3500, 6000), 0, 0.02, 0.06 * k, 6);
  },
  // Quantum: aspiración breve y golpe de vacío
  quantum(t, k) {
    clamp(t, 230, 0.05 * k);
    tone(WET, t, 'sine', 90, 260, 0.08, 0.06 * k);
    tone(WET, t + 0.08, 'sine', 160, 32, 0.3, 0.09 * k);
  },
  // Titan: el reactor empuja las planchas: golpe hondo, presión que escapa y oro que resuena
  titan(t, k) {
    boom(t, 78, 0.34, 0.12 * k);
    noise(WET, t + 0.01, 'lowpass', 1500, 250, 0.24, 0.1 * k, 1);
    voice(HALL, t + 0.02, { wave: 'sine', f: 196, fm: [1.41, 1.4, 0.2], d: 0.35, vol: 0.03 * k });
  },
  // Seraph: arpegio de luz y destello de aire
  seraph(t, k) {
    [79, 84, 88].forEach((n, i) => voice(HALL, t + i * 0.035, { wave: 'triangle', n, d: 0.35, vol: 0.022 * k }));
    noise(HALL, t, 'highpass', 7000, 0, 0.25, 0.04 * k);
  },
};

// Prioridad de mezcla por acción (ver js/audio/mix.js)
const PRIO = { titanShot: 1, hit: 2, launch: 3, mflight: 3, blast: 4 };

// ═══ API ═════════════════════════════════════════════════════════════════════════════
export const SHIP_SFX = {
  abilityStart(skin, ab = skin.ability) {
    if (!ok()) return;
    START[ab.id]?.(now(), ab.dur); // ab: la habilidad lanzada (con la mejora exclusiva, dura más)
  },
  abilityFx(kind, e) {
    if (!ok() || !FX[kind] || !gate(kind === 'hit' ? 'hit' + e?.mat : kind, kind === 'trap' ? 0.05 : kind === 'hit' ? 0.06 : kind === 'blast' ? 0.07 : 0.04) || !admit(PRIO[kind] ?? 6)) return;
    FX[kind]?.(now(), e);
  },
  abilityEnd(id) {
    if (!ok()) return;
    END[id]?.(now());
  },
  hit(skin) {
    if (!ok()) return;
    HIT[skin.cls]?.(now());
  },
  // Capa propia del pulso (k = carga 0,55–1,5; acotada para no saturar)
  pulse(skin, k = 1) {
    if (!ok() || !gate('pulseVoice', 0.05)) return;
    PULSE[skin.voice]?.(now(), Math.max(0.7, Math.min(1.25, k)));
  },
  death(type) {
    if (!ok()) return;
    DEATH[type]?.(now());
  },
  // Aviso de jefe: sirena grave que sube y un golpe de tambor
  bossWarn() {
    if (!ok()) return;
    const t = now();
    for (let i = 0; i < 2; i++) voice(WET, t + i * 0.8, { wave: 'sawtooth', f: 110, f2: 220, pt: 0.6, d: 0.7, vol: 0.05, uni: [2, 12], flt: ['lowpass', 600, 1600, 0.6, 2] });
    boom(t + 1.6, 60, 1, 0.4);
  },
  // Jefe vencido: fanfarria corta y brillante
  bossDown() {
    if (!ok()) return;
    const t = now();
    [64, 69, 73, 76].forEach((n, i) => voice(HALL, t + i * 0.09, { wave: 'triangle', n, d: 0.7, vol: 0.07 }));
    pad(t + 0.36, [64, 69, 73, 76], 1, 0.025, 'triangle');
  },
  // Reparación propia de cada nave (dur s) y, al final, el acorde de «+1 vida»
  repair(skin, dur) {
    if (!ok()) return;
    const t = now();
    (REPAIR[skin.voice] ?? REPAIR.generic)(t, dur);
    [72, 76, 79, 84].forEach((n, i) => bell(t + dur + i * 0.07, n, 1, 0.05));
  },
  // Sin reparación (vidas completas o turno sin reparación): monedas de bonus
  repairBonus() {
    if (!ok()) return;
    const t = now() + 0.4;
    [84, 88, 91, 96].forEach((n, i) => voice(DRY, t + i * 0.06, { wave: 'square', n, d: 0.12, vol: 0.035, flt: ['lowpass', 5000, 0, 0, 1] }));
  },
};
