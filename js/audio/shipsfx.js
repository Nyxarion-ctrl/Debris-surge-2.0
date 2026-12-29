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
// EXPLOSIÓN de verdad, por capas: chasquido seco, golpe de aire, bola de fuego (ruido saturado
// que se va cerrando), puñetazo grave y un retumbar irregular que se aleja.
//  v volumen · sub Hz del golpe · body Hz donde empieza el fuego (alto = seca, bajo = enorme) ·
//  d s del fuego · tail s del retumbar · snap cuánto chasquido lleva (0 = golpe tapado)
const blast = (t, { v = 1, sub = 52, body = 2600, d = 0.8, tail = 1.6, pan = 0, snap = 1 } = {}) => {
  v *= 0.8;
  if (snap) voice(DRY, t, { wave: 'noise', flt: ['highpass', 1400], a: 0.001, d: 0.045, vol: 0.4 * v * snap, pan });
  voice(DRY, t, { wave: 'noise', flt: ['lowpass', body * 2, 300, 0.16, 0.7], a: 0.001, d: 0.2, vol: 0.5 * v, drive: 4, pan });
  voice(WET, t + 0.006, { wave: 'noise', flt: ['lowpass', body, 130, d * 1.3, 0.8], a: 0.006, d: d * 2, vol: 0.45 * v, drive: 3, pan });
  voice(WET, t, { wave: 'triangle', f: sub * 3.2, f2: sub * 0.6, pt: 0.2, a: 0.001, d: 0.32 + d * 0.5, vol: 0.5 * v, drive: 2, pan });
  if (tail < 0.5) return;
  voice(HALL, t + 0.05, { wave: 'noise', flt: ['lowpass', 520, 110, tail * 1.4, 0.9], a: 0.08, d: tail * 2.2, vol: 0.8 * v, drive: 2 });
  for (let i = 0; i < 4; i++) { // el retumbar rueda a golpes, no es un soplo liso
    const k = 0.16 + (i + R(0, 0.7)) * tail * 0.2;
    voice(HALL, t + k, { wave: 'noise', flt: ['lowpass', R(450, 1100), 140, 0.4, 1], a: 0.015, d: R(0.5, 0.9), vol: 0.6 * v * (1 - k / (tail * 1.2)), drive: 2, pan: R(-0.6, 0.6) });
  }
};
// Casco que se desgarra: crujidos sordos de chapa, muy juntos al principio y sueltos al final
const wreckage = (t, n, span, f, vol) => {
  for (let i = 0; i < n; i++) {
    const at = t + span * (i / n) ** 1.6 + R(0, 0.04);
    voice(WET, at, { wave: 'noise', flt: ['bandpass', f * R(0.6, 1.7), f * 0.5, 0.1, 1.6], a: 0.002, d: R(0.05, 0.13), vol: vol * R(0.6, 1), drive: 3, pan: R(-0.8, 0.8) });
  }
};
// Material que se rasga (velas de malla, manto): tirones muy seguidos que suben o bajan de tono
const rip = (t, d, f, f2, vol, pan = 0, n = Math.round(d * 48)) => {
  for (let i = 0; i < n; i++) {
    const k = i / n;
    voice(DRY, t + d * k + R(0, 0.006), { wave: 'noise', flt: ['bandpass', f * (f2 / f) ** k * R(0.85, 1.15), 0, 0, 1.3], a: 0.001, d: 0.028, vol: vol * R(0.5, 1), drive: 2, pan });
  }
};
// Llama viva: ruido grave cuyo color tiembla (fuego que ruge, no soplo)
const flame = (t, d, f, vol, a = 0.1, rate = 11) => {
  voice(WET, t, { wave: 'noise', flt: ['lowpass', f, f * 0.12, d, 1], fltLfo: [rate, 1100], a, d, vol, drive: 3 });
  voice(HALL, t, { wave: 'noise', flt: ['bandpass', f * 0.5, f * 0.12, d, 0.8], fltLfo: [rate * 0.63, 900], a: a * 1.5, d: d * 1.2, vol: vol * 0.7, drive: 2 });
};
// Metal pesado que se dobla y cede (inarmónico y grave: nunca suena a campana)
const groan = (t, f, d, vol, pan = 0) => voice(WET, t, { wave: 'sawtooth', f, f2: f * 0.62, pt: d, fm: [1.37, 3, d], a: 0.03, d, vol, pan, flt: ['lowpass', f * 7, f * 2.5, d, 2] });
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
  contain(t, d) { // tres vértices que se clavan y el cristal que se cierra entre ellos
    [[76, -0.7], [83, 0.7], [88, 0]].forEach(([n, pan], i) => {
      clamp(t + i * 0.07, 330 + i * 60, 0.09, pan);
      bell(t + i * 0.07, n, 1, 0.065);
      glass(t + i * 0.07, 1480 * 1.22 ** i, 0.05, pan, 0.5);
    });
    suck(t + 0.05, 0.2, 1200, 6500, 0.09);
    glass(t + 0.26, 2960, 0.08, 0, 0.8, HALL);
    tone(WET, t + 0.25, 'sine', 160, 70, 0.4, 0.2);
    pad(t + 0.2, [64, 71, 76], d - 0.5, 0.022, 'triangle');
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
  constellation(t, d) { // siete estrellas que se encienden una a una y el cielo que se abre detrás
    pad(t, [48, 60, 64, 67, 72, 76], d - 0.4, 0.028, 'triangle');
    [84, 86, 88, 91, 93, 96, 100].forEach((n, i) => bell(t + 0.04 + i * 0.055, n, 1.6, 0.05));
    voice(HALL, t, { wave: 'noise', flt: ['bandpass', 500, 5200, 0.7, 1], a: 0.4, d: 1.1, vol: 0.12 });
    boom(t + 0.4, 74, 0.9, 0.3);
    noise(HALL, t + 0.4, 'highpass', 6000, 0, 1.4, 0.06);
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
  // Aurora: una faceta que salta, con el canto del cristal que se desafina
  aurora: (t) => { noise(DRY, t, 'highpass', 3200, 0, 0.05, 0.16); [1480, 2217, 2960].forEach((f, i) => glass(t + i * 0.022, f, 0.055, i - 1, 0.35)); tone(HALL, t, 'sine', 740, 660, 0.6, 0.05, { vib: [9, 45] }); tone(DRY, t, 'triangle', 210, 90, 0.16, 0.14); },
  // Seraph: un coro que se quiebra, y plumas
  seraph: (t) => { [57, 60, 64].forEach((n, i) => voice(HALL, t, { wave: 'triangle', n, gl: 1.5, glt: 0.12, a: 0.008, d: 0.55, vol: 0.06, vib: [7, 35], pan: (i - 1) * 0.5 })); noise(HALL, t, 'bandpass', 1500, 500, 0.35, 0.12, 1.2); tone(DRY, t, 'triangle', 170, 70, 0.2, 0.18); },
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
  // RECON (0 · 0,35 · 0,7 · 0,95) — VELAS QUE SE RASGAN. Explorador ligero de velas de malla: cada
  // vela se rasga de punta a punta, la turbina se pasa de vueltas sin ellas y revienta con un
  // estampido seco, corto y alto; la turbina suelta se apaga girando
  breakup(t) {
    rip(t, 0.24, 900, 3200, 0.42, -0.7);
    blast(t, { v: 0.3, sub: 95, body: 2400, d: 0.14, tail: 0, pan: -0.6 });
    rip(t + 0.35, 0.24, 1000, 3800, 0.46, 0.7);
    blast(t + 0.35, { v: 0.33, sub: 95, body: 2600, d: 0.14, tail: 0, pan: 0.6 });
    voice(WET, t, { wave: 'sawtooth', f: 130, f2: 720, pt: 0.94, a: 0.5, d: 0.46, vol: 0.09, uni: [2, 18], flt: ['lowpass', 700, 2600, 0.94, 2] }); // turbina
    noise(WET, t, 'bandpass', 700, 3400, 0.95, 0.13, 2.5, 0.85);
    blast(t + 0.95, { v: 1.05, sub: 66, body: 4200, d: 0.38, tail: 0.95, snap: 1.6 });
    blast(t + 1.03, { v: 0.4, sub: 90, body: 3000, d: 0.2, tail: 0, pan: 0.3 });
    voice(WET, t + 1.05, { wave: 'sawtooth', f: 520, f2: 60, pt: 0.9, a: 0.02, d: 1, vol: 0.05, vib: [9, 90], flt: ['lowpass', 1500, 300, 0.9, 2] });
    wreckage(t + 1.05, 9, 0.8, 1500, 0.2);
  },

  // PHANTOM (0,2 · 0,45 · 0,8) — EXPLOSIÓN SILENCIADA. Nave furtiva: el camuflaje se rasga hacia
  // abajo y el estallido sale tapado, sin chasquido; el propio manto lo va cortando a tajos hasta
  // tragárselo, y se queda en nada antes que ninguna otra
  glitch(t) {
    for (const [k, pan] of [[0.2, -0.5], [0.45, 0.5]]) {
      rip(t + k, 0.13, 2600, 700, 0.3, pan);
      blast(t + k, { v: 0.32, sub: 72, body: 700, d: 0.16, tail: 0, pan, snap: 0 });
    }
    voice(WET, t, { wave: 'sawtooth', f: 92, f2: 38, pt: 0.8, a: 0.2, d: 0.6, vol: 0.08, crush: 5, flt: ['lowpass', 600, 180, 0.8, 1] });
    suck(t + 0.48, 0.32, 250, 2600, 0.26, 0.9);
    blast(t + 0.8, { v: 1.25, sub: 48, body: 620, d: 0.22, tail: 0, snap: 0 });
    [0.1, 0.19, 0.27, 0.36, 0.47, 0.6].forEach((k, i) => { // la cola, a tajos
      voice(i % 2 ? HALL : WET, t + 0.8 + k, { wave: 'noise', flt: ['lowpass', 1500 - i * 190, 0, 0, 1.4], a: 0.002, s: 0.9, d: 0.01, dur: 0.05, r: 0.012, vol: 0.4 - i * 0.055, drive: 3, crush: 7, pan: i % 2 ? 0.5 : -0.5 });
      voice(DRY, t + 0.8 + k, { wave: 'triangle', f: 105 - i * 9, f2: 50, pt: 0.06, d: 0.09, vol: 0.3 - i * 0.04 });
    });
    suck(t + 1.38, 0.28, 900, 160, 0.14, 1); // y el manto se cierra
  },

  // TEMPEST (0,25 · 0,5 · 0,75 · 1,0) — TRUENO. Nave de arco eléctrico: el zumbido de red sube, cada
  // celda salta con un latigazo de chispas, y al final cae un rayo de verdad: el cielo se rasga
  // en décimas y el trueno rueda, vuelve a subir y se aleja; el arco se queda chisporroteando
  overload(t) {
    voice(WET, t, { wave: 'sawtooth', f: 60, f2: 120, pt: 1, a: 0.3, d: 0.7, vol: 0.1, uni: [2, 12], flt: ['lowpass', 500, 2600, 1, 2], fltLfo: [24, 900] });
    [0.25, 0.5, 0.75].forEach((k, n) => {
      const pan = (n - 1) * 0.7;
      for (let i = 0; i < 6; i++) voice(DRY, t + k + i * R(0.012, 0.024), { wave: 'noise', flt: ['bandpass', R(2000, 5200), 0, 0, 1.8], a: 0.001, d: 0.022, vol: 0.34, drive: 3, pan });
      voice(WET, t + k, { wave: 'sawtooth', f: 900 + n * 300, f2: 60, pt: 0.1, d: 0.14, vol: 0.12, drive: 4, pan });
      blast(t + k, { v: 0.24 + n * 0.06, sub: 90, body: 1800, d: 0.14, tail: 0, pan, snap: 0 });
    });
    for (let i = 0; i < 13; i++) voice(DRY, t + 0.99 + 0.2 * (i / 13) ** 0.7 + R(0, 0.008), { wave: 'noise', flt: ['highpass', R(700, 2600)], a: 0.001, d: R(0.02, 0.07), vol: R(0.22, 0.5), drive: 3, pan: R(-0.6, 0.6) }); // el rayo
    blast(t + 1.02, { v: 0.85, sub: 54, body: 3600, d: 0.4, tail: 0 });
    [[0.2, 0.9, 700], [0.42, 0.55, 420], [0.7, 0.95, 620], [1.05, 0.5, 380], [1.4, 0.65, 460], [1.85, 0.35, 300]].forEach(([k, v, f], i) => voice(HALL, t + 1 + k, { wave: 'noise', flt: ['lowpass', f, f * 0.25, 0.7, 1], a: 0.05 + i * 0.015, d: 1, vol: 0.72 * v, drive: 3, pan: (i % 2 ? 1 : -1) * 0.5 })); // rueda y vuelve
    for (let i = 0; i < 10; i++) voice(WET, t + 1.35 + 1.3 * (i / 10) ** 1.4 + R(0, 0.05), { wave: 'noise', flt: ['bandpass', R(1800, 4200), 0, 0, 2.2], a: 0.001, d: 0.025, vol: 0.15 * (1 - i / 14), drive: 3, pan: R(-0.8, 0.8) });
  },

  // NOVA (0,15 · 0,32 · 0,49 · 0,66 · 1,1) — LLAMARADA SOLAR. Colector de estrella: los pétalos se
  // prenden con bocanadas, la IA repite su frase cada vez más lenta, y la estrella no golpea:
  // FLORECE. Un rugido de fuego sin chasquido que crece, tiembla y pasa por encima, larguísimo
  solarflare(t) {
    [[0, 76], [0.09, 83], [0.18, 80], [0.27, 88], [0.42, 76], [0.56, 83], [0.74, 79]].forEach(([k, n], i) => voice(HALL, t + k, { wave: 'triangle', n: n - i * i * 0.09, d: 0.2 + i * 0.05, vol: 0.045, vib: i > 3 ? [6, 20 + i * 12] : undefined }));
    [0.15, 0.32, 0.49, 0.66].forEach((k, i) => voice(WET, t + k, { wave: 'noise', flt: ['lowpass', 2200 - i * 200, 200, 0.3, 1], fltLfo: [16, 900], a: 0.035, d: 0.42, vol: 0.34 + i * 0.04, drive: 3, pan: i % 2 ? 0.6 : -0.6 }));
    voice(WET, t + 0.6, { wave: 'noise', flt: ['bandpass', 1800, 180, 0.48, 1], a: 0.05, d: 0.45, vol: 0.2 }); // se encoge
    voice(WET, t + 1.08, { wave: 'triangle', f: 46, f2: 92, pt: 0.35, a: 0.09, d: 1.5, vol: 0.42, drive: 2 }); // el golpe SUBE
    voice(WET, t + 1.08, { wave: 'noise', flt: ['lowpass', 500, 5200, 0.22, 0.8], a: 0.14, d: 0.6, vol: 0.38, drive: 3 });
    flame(t + 1.12, 2.6, 2600, 0.42, 0.16, 11);
    flame(t + 1.5, 2.6, 1500, 0.32, 0.35, 7);
    for (const [k, pan] of [[1.55, -0.8], [1.95, 0.8]]) voice(WET, t + k, { wave: 'noise', flt: ['bandpass', 500, 1900, 0.3, 1], a: 0.2, d: 0.6, vol: 0.24, drive: 2, pan }); // lenguas de fuego
    voice(HALL, t + 1.9, { wave: 'triangle', n: 64, d: 1.1, vol: 0.035, vib: [4, 45] }); // la última nota de NOVA
  },

  // TITAN (0,2 · 0,55 · 0,9 · 1,15) — REACTOR Y BLINDAJE. Acorazado: el reactor late cada vez más
  // deprisa, los motores saltan, el casco se dobla quejándose, detona dos veces y las planchas de
  // oro macizo caen una a una como martillazos sordos
  reactor(t) {
    for (let i = 0; i < 9; i++) tone(WET, t + 1.05 * (1 - (1 - i / 9) ** 1.7), 'triangle', 72 + i * 6, 36, 0.2, 0.26 + i * 0.014);
    noise(HALL, t + 0.1, 'bandpass', 500, 2400, 1.05, 0.12, 1.2, 0.9); // presión
    blast(t + 0.2, { v: 0.5, sub: 54, body: 1500, d: 0.4, tail: 0, pan: -0.6 });
    blast(t + 0.55, { v: 0.55, sub: 54, body: 1500, d: 0.4, tail: 0, pan: 0.6 });
    groan(t + 0.62, 92, 0.52, 0.28);
    clamp(t + 0.9, 130, 0.26);
    blast(t + 1.15, { v: 1, sub: 38, body: 1700, d: 0.8, tail: 0 });
    blast(t + 1.43, { v: 0.95, sub: 32, body: 1300, d: 1.2, tail: 2.6, snap: 0.5 });
    [1.85, 2.12, 2.3, 2.62, 3.05].forEach((k, i) => { // planchas
      const pan = i % 2 ? 0.6 : -0.6;
      const f = [118, 96, 134, 84, 72][i];
      voice(WET, t + k, { wave: 'sine', f, f2: f * 0.8, pt: 0.2, fm: [1.41, 4, 0.12], a: 0.001, d: 0.5, vol: 0.34 - i * 0.03, drive: 2, pan });
      voice(DRY, t + k, { wave: 'noise', flt: ['bandpass', 520, 200, 0.08, 1.2], a: 0.001, d: 0.09, vol: 0.4 - i * 0.04, drive: 3, pan });
    });
  },

  // AURORA (0,28 · 0,58 · 0,9) — EL CRISTAL QUE CANTA. La única que sí es de vidrio: el prisma canta
  // cada vez más agudo, saltan sus dos hermanas, y revienta como una vidriera enorme: golpe seco,
  // láminas que caen por todo el estéreo y un acorde de luz que queda en el aire
  shatter(t) {
    [[1100, 2300, 0.055], [1650, 3450, 0.03], [554, 1160, 0.05]].forEach(([f, f2, v], i) => voice(HALL, t, { wave: 'sine', f, f2, pt: 0.88, a: 0.35, d: 0.55, vol: v, vib: [6 + i, 25] }));
    for (let i = 0; i < 12; i++) noise(DRY, t + 0.05 + 0.82 * (1 - (1 - i / 12) ** 1.8), 'bandpass', R(2800, 6500), 0, 0.025, 0.17, 5, 0.001); // grietas
    for (const [k, pan] of [[0.28, -0.7], [0.58, 0.7]]) { // las hermanas
      blast(t + k, { v: 0.3, sub: 120, body: 5200, d: 0.12, tail: 0, pan });
      for (let i = 0; i < 4; i++) glass(t + k + i * 0.03, R(1500, 3200), 0.07, pan, 0.4);
    }
    blast(t + 0.9, { v: 0.72, sub: 78, body: 6500, d: 0.45, tail: 0.7, snap: 1.6 });
    for (const [d, f, v] of [[0.5, 2600, 0.42], [1.3, 5200, 0.2]]) noise(HALL, t + 0.9, 'highpass', f, 0, d, v); // la vidriera
    for (let i = 0; i < 16; i++) { // láminas: primero juntas, después sueltas
      const k = 0.93 + 1.5 * (i / 16) ** 1.7 + R(0, 0.03);
      glass(t + k, R(1100, 3600) * (1 - i * 0.02), 0.1 * (1 - i / 22), R(-0.9, 0.9), R(0.3, 0.8), i % 2 ? HALL : WET);
      if (i % 3 === 0) noise(WET, t + k, 'highpass', 4000, 0, 0.09, 0.12);
    }
    pad(t + 0.95, [64, 71, 76, 80, 83], 1.4, 0.04, 'sine');
  },

  // MATRIARCH (0,05–0,3 · 0,55 · 1,0) — COLMENA EN CADENA. Nodriza de celdas: la orden de salvarse,
  // seis drones que huyen zumbando, y después las celdas detonan una detrás de otra, cada vez
  // más juntas, de los costados al centro, hasta la grande; el enjambre se oye irse
  scatter(t) {
    [587, 494, 392].forEach((f, i) => tone(WET, t + i * 0.07, 'triangle', f, f, 0.16, 0.06));
    for (let i = 0; i < 6; i++) {
      const pan = (i % 2 ? 1 : -1) * (0.35 + (i >> 1) * 0.3);
      const at = t + 0.06 + (i >> 1) * 0.09;
      clamp(at, 230, 0.08, pan * 0.5);
      voice(WET, at, { wave: 'noise', flt: ['bandpass', 600, 3000, 0.35, 1.6], a: 0.03, d: 0.5, vol: 0.12, pan });
      voice(HALL, at, { wave: 'sawtooth', f: 150 + i * 9, f2: 250 + i * 14, pt: 0.3, a: 0.05, d: 0.3, s: 0.5, dur: 1.7, r: 1.1, vol: 0.022, vib: [26, 70], pan, flt: ['lowpass', 1500, 420, 2.4, 1.5] });
    }
    for (let i = 0; i < 9; i++) { // las celdas, en cadena
      const k = i / 9;
      blast(t + 0.55 + 0.44 * (1 - (1 - k) ** 1.6), { v: 0.24 + k * 0.2, sub: 105 - i * 5, body: 2000 + i * 120, d: 0.12, tail: 0, pan: (i % 2 ? 1 : -1) * 0.85 * (1 - k), snap: 0.7 });
    }
    blast(t + 1, { v: 0.9, sub: 50, body: 2300, d: 0.5, tail: 1.5 });
    for (let i = 0; i < 7; i++) blast(t + 1.18 + 0.95 * (i / 7) ** 1.4 + R(0, 0.04), { v: 0.36 - i * 0.04, sub: 88, body: 1700, d: 0.13, tail: 0, pan: R(-0.9, 0.9), snap: 0.5 }); // las que quedaban
  },

  // CHRONO (0,2 · 0,42 · 0,6 · 0,86 · 1,2) — EL INSTANTE REPETIDO. Estación del tiempo: los aros frenan
  // a golpes de trinquete, todo suena al revés, silencio… y la MISMA explosión ocurre cuatro
  // veces, cada una más lenta, más honda y más lejana
  rewind(t) {
    [[0, 0.2, 9], [0.2, 0.22, 7], [0.42, 0.18, 5]].forEach(([k, d, n], i) => {
      for (let q = 0; q < n; q++) voice(DRY, t + k + d * (q / n) ** 1.5, { wave: 'noise', flt: ['bandpass', 1500 - i * 350, 0, 0, 3], a: 0.001, d: 0.025, vol: 0.2, drive: 2, pan: i - 1 }); // trinquete
      suck(t + k, d, 200, 2200 - i * 400, 0.24, 0.8);
      clamp(t + k + d, 165 - i * 30, 0.32, i - 1);
      groan(t + k + d, 130 - i * 22, 0.2, 0.13, i - 1);
    });
    voice(WET, t, { wave: 'sawtooth', f: 330, f2: 28, pt: 0.84, d: 0.84, vol: 0.08, flt: ['lowpass', 1800, 120, 0.84, 1.5], uni: [2, 10] });
    [[0, 1], [0.34, 0.72], [0.82, 0.5], [1.48, 0.34]].forEach(([k, v], i) => {
      const slow = 1.42 ** i; // cada repetición, más lenta y más grave
      blast(t + 1.2 + k, { v, sub: 60 / slow ** 0.6, body: 3000 / slow ** 1.6, d: 0.28 * slow, tail: i === 3 ? 1.4 : 0, snap: i ? 0 : 1, pan: [0, 0.35, -0.35, 0][i] });
      if (i < 3) suck(t + 1.2 + k + 0.14 * slow, 0.19 * slow, 160, 1500 / slow, 0.13 * v, 0.9); // y vuelve atrás
    });
  },

  // QUANTUM (0,12 · 0,26 · 0,4 · 0,55 → 1,0) — COLAPSO. Singularidad contenida: las cuatro anclas
  // saltan bajando de tono, el vacío absorbe hasta el último sonido, silencio total, y sale un
  // golpe tan hondo que se dobla: el espacio ondula, girando de un lado a otro, hasta quedar quieto
  collapse(t) {
    [0.12, 0.26, 0.4, 0.55].forEach((k, i) => {
      const pan = i % 2 ? 0.7 : -0.7;
      clamp(t + k, 260 - i * 48, 0.34, pan);
      voice(WET, t + k, { wave: 'sawtooth', f: 300 - i * 55, f2: 40, pt: 0.2, fm: [1.37, 3, 0.2], a: 0.001, d: 0.26, vol: 0.13, pan, flt: ['lowpass', 1800, 300, 0.2, 2] });
      voice(DRY, t + k, { wave: 'noise', flt: ['lowpass', 1500 - i * 200, 200, 0.12, 1], a: 0.001, d: 0.14, vol: 0.3, drive: 3, pan });
    });
    noise(DRY, t, 'bandpass', 200, 4200, 0.02, 0.3, 0.8, 0.92); // se lo traga todo y corta en seco
    voice(DRY, t, { wave: 'triangle', f: 60, f2: 520, pt: 0.93, a: 0.92, d: 0.02, vol: 0.16 });
    voice(WET, t + 1.02, { wave: 'triangle', f: 150, f2: 26, pt: 0.5, a: 0.001, d: 2.2, vol: 0.5, drive: 3 }); // el golpe
    voice(DRY, t + 1.02, { wave: 'noise', flt: ['lowpass', 3000, 160, 0.45, 1], a: 0.001, d: 0.7, vol: 0.5, drive: 4 });
    for (let i = 0; i < 6; i++) { // el espacio ondula: cada onda más ancha, de lado a lado
      const k = 0.16 + i * (0.17 + i * 0.035);
      voice(HALL, t + 1.02 + k, { wave: 'noise', flt: ['bandpass', 260 + i * 40, 1100 - i * 120, 0.22, 1.6], a: 0.13 + i * 0.02, d: 0.34, vol: 0.52 - i * 0.065, drive: 3, pan: i % 2 ? 0.8 : -0.8 });
      voice(WET, t + 1.02 + k, { wave: 'triangle', f: 70 - i * 5, f2: 110 - i * 8, pt: 0.2, a: 0.1, d: 0.32, vol: 0.3 - i * 0.04, drive: 2, pan: i % 2 ? 0.5 : -0.5 });
    }
  },

  // SERAPH (0,15 · 0,55 · 0,95 · 1,3) — LA ASCENSIÓN. No explota: se abre el cielo. Un coro crece
  // por capas con cada aleteo, el pilar baja con un órgano grave, todo se suspende un instante y
  // entra el acorde entero, con campanas y un trueno lejano que no amenaza
  ascend(t) {
    const say = (at, notes, dur, vol) => notes.forEach((n, i) => { // coro: dos voces por nota, con aire
      voice(HALL, t + at, { wave: 'sawtooth', n, uni: [2, 14], vib: [5.2, 14], a: dur * 0.45, d: 0.2, s: 0.85, dur: dur * 0.8, r: 0.5, vol: vol * 0.55, pan: (i % 2 ? 1 : -1) * 0.45, flt: ['bandpass', 700 + i * 160, 1150 + i * 220, dur, 1.1] });
      voice(HALL, t + at, { wave: 'triangle', n, a: dur * 0.5, d: 0.2, s: 0.8, dur: dur * 0.8, r: 0.5, vol: vol * 0.7 });
    });
    say(0, [57, 64], 1.3, 0.07);
    say(0.3, [69, 72], 1, 0.07);
    say(0.6, [76, 81], 0.7, 0.07);
    voice(WET, t, { wave: 'triangle', f: 55, f2: 110, pt: 1.25, a: 0.9, d: 0.4, vol: 0.24 }); // el pilar
    for (const [k, pan] of [[0.15, -0.6], [0.55, 0.6], [0.95, -0.4]]) voice(WET, t + k, { wave: 'noise', flt: ['bandpass', 420, 1300, 0.2, 0.9], a: 0.1, d: 0.32, vol: 0.24, pan }); // aleteos
    noise(HALL, t + 0.2, 'bandpass', 900, 6500, 1.1, 0.16, 1.5, 1.02);
    // se abre
    blast(t + 1.3, { v: 0.5, sub: 44, body: 1500, d: 0.9, tail: 2, snap: 0 });
    [45, 57, 64, 69, 73, 76, 81].forEach((n, i) => voice(HALL, t + 1.3, { wave: i < 2 ? 'triangle' : 'sawtooth', n, uni: [2, 12], vib: [5, 12], a: 0.05, d: 0.5, s: 0.65, dur: 1.4, r: 1.5, vol: i < 2 ? 0.16 : 0.055, pan: (i % 2 ? 1 : -1) * 0.4, flt: ['lowpass', 1400, 3600, 0.9, 0.8] }));
    [81, 85, 88, 93, 97, 100, 105].forEach((n, i) => bell(t + 1.32 + i * 0.075, n, 2.4, 0.085));
    noise(HALL, t + 1.3, 'highpass', 5200, 0, 1.8, 0.13, 1, 0.05);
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
    (HIT[skin.id] ?? HIT[skin.cls])?.(now());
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
