// Banco de efectos de sonido. Cada acción y cada tipo de pieza tiene su propio timbre:
// la destrucción de un militar no suena como la de un cristal especial ni como un meteoro.
// Todo se programa en el reloj de audio; el panorama estéreo sigue la posición en pantalla.
import { A, onReady } from './engine.js';
import { voice, hz } from './synth.js';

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

// Límite de repetición por sonido y de voces por ráfaga (evita saturar en cascadas)
const last = new Map();
let burstT = 0;
let burstN = 0;
function gate(name, gap) {
  const t = now();
  if (t - (last.get(name) ?? -1) < gap) return false;
  if (t - burstT > 0.1) {
    burstT = t;
    burstN = 0;
  }
  if (++burstN > 14) return false;
  last.set(name, t);
  return true;
}

// Escala pentatónica de La: el combo sube por ella (cada pieza "toca" la siguiente nota)
const PENTA = [0, 2, 4, 7, 9];
const ladder = (i) => 69 + PENTA[i % 5] + Math.floor(i / 5) * 12;

// ─── Piezas de sonido reutilizables ──────────────────────────────────────────
const boom = (t, f, dur, vol, pan, dest = DRY) =>
  voice(dest, t, { wave: 'sine', f, f2: f * 0.35, pt: dur * 0.7, d: dur, vol, pan });
const crack = (t, f, dur, vol, pan, dest = DRY) =>
  voice(dest, t, { wave: 'noise', flt: ['bandpass', f, f * 0.3, dur, 1.2], d: dur, vol, pan });
const rumble = (t, dur, vol, pan, f = 1800) =>
  voice(WET, t, { wave: 'noise', flt: ['lowpass', f, 90, dur, 0.8], d: dur, vol, pan });
const hiss = (t, f, dur, vol, pan, dest = DRY) =>
  voice(dest, t, { wave: 'noise', flt: ['highpass', f], a: 0.01, d: dur, vol, pan });
const ping = (t, f, dur, vol, pan, dest = WET) =>
  voice(dest, t, { wave: 'sine', f, fm: [2.76, 1.6, dur * 0.6], d: dur, vol, pan });
const bell = (t, n, dur, vol, pan, dest = WET) =>
  voice(dest, t, { wave: 'sine', n, fm: [3.5, 2, dur * 0.7], d: dur, vol, pan });
const blip = (t, n, dur, vol, wave = 'triangle', pan = 0, dest = DRY) =>
  voice(dest, t, { wave, n, d: dur, vol, pan });

// ─── DESTRUCCIÓN por tipo (s = tamaño relativo 0.6..2) ──────────────────────
const BREAK = {
  // Chapa y titanio: crujido metálico con tintineos inarmónicos
  normal(t, p, s) {
    crack(t, 3200, 0.14, 0.3 * s, p);
    voice(DRY, t, { wave: 'triangle', f: 160, f2: 70, d: 0.12, vol: 0.18 * s, pan: p });
    for (let i = 0; i < 3; i++) ping(t + R(0, 0.06), R(1900, 3600), 0.16, 0.05, p);
  },
  // Electrónica: chispazo eléctrico, chisporroteo y un pitido que muere
  satellite(t, p, s) {
    voice(DRY, t, { wave: 'sawtooth', f: 1400, f2: 120, pt: 0.14, flt: ['bandpass', 1800, 500, 0.14, 3], d: 0.16, vol: 0.28 * s, pan: p });
    for (let i = 0; i < 5; i++) crack(t + R(0, 0.18), R(4000, 7000), 0.025, 0.22, p);
    voice(DRY, t + 0.02, { wave: 'square', f: 1760, f2: 440, pt: 0.2, d: 0.22, vol: 0.06, pan: p });
    crack(t, 2400, 0.12, 0.3 * s, p);
  },
  // Blindaje y municiones: explosión seca con golpe grave y onda
  military(t, p, s) {
    boom(t, 110, 0.5, 0.5 * s, p);
    rumble(t, 0.55, 0.32 * s, p, 2600);
    crack(t, 5000, 0.05, 0.25, p);
    voice(WET, t + 0.03, { wave: 'square', f: 70, f2: 35, d: 0.3, vol: 0.06 * s, drive: 4, pan: p });
  },
  // Cristal y energía: estallido cristalino en cascada de campanas
  special(t, p, s) {
    hiss(t, 6500, 0.25, 0.1 * s, p, WET);
    voice(WET, t, { wave: 'sine', f: 700, f2: 2600, pt: 0.14, d: 0.16, vol: 0.05, pan: p });
    const base = 81 + ((Math.random() * 5) | 0);
    for (let i = 0; i < 5; i++) bell(t + i * 0.035 + R(0, 0.02), base + PENTA[(i * 2) % 5] + (i > 2 ? 12 : 0), 0.7, 0.045, p);
  },
  // Reliquia ancestral: gong profundo y resonante con cuerpo inarmónico
  ancient(t, p, s) {
    const f = R(98, 118);
    for (const [k, v] of [[1, 0.2], [2.76, 0.08], [5.4, 0.04], [8.93, 0.025]]) {
      voice(HALL, t, { wave: 'sine', f: f * k, d: 2.4 / Math.sqrt(k), vol: v * s, pan: p, vib: [0.8, 6] });
    }
    boom(t, 70, 0.8, 0.25 * s, p, WET);
    hiss(t, 3000, 0.6, 0.03, p, HALL);
  },
  // Artefacto legendario: estallido triunfal (acorde en cascada + brillo + golpe)
  legendary(t, p) {
    boom(t, 80, 0.9, 0.5, p, WET);
    for (const [i, n] of [72, 76, 79, 83, 84, 88, 91].entries()) bell(t + i * 0.045, n, 1.4, 0.06, p, HALL);
    hiss(t, 7000, 1.2, 0.06, p, HALL);
    voice(HALL, t, { wave: 'sawtooth', uni: [3, 15], n: 57, flt: ['lowpass', 600, 3500, 0.6, 1], a: 0.05, d: 0.9, vol: 0.06, pan: p });
  },
  // Residuo tóxico: el contenedor revienta (siseo de gas + borboteo líquido)
  toxic(t, p, s) {
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 1600, 500, 0.5, 1.5], a: 0.01, d: 0.55, vol: 0.2 * s, pan: p });
    voice(DRY, t, { wave: 'sine', f: 220, f2: 70, pt: 0.2, d: 0.25, vol: 0.2 * s, pan: p });
    for (let i = 0; i < 6; i++) {
      const f = R(260, 520);
      voice(WET, t + R(0.05, 0.45), { wave: 'sine', f, f2: f * 1.8, pt: 0.05, d: 0.06, vol: 0.06, pan: p });
    }
  },
  // Meteoro: la roca se desmorona (crujidos granulares + retumbo)
  meteor(t, p, s) {
    boom(t, 75, 0.6, 0.42 * s, p);
    rumble(t, 0.7, 0.3 * s, p, 1400);
    for (let i = 0; i < 8; i++) crack(t + R(0, 0.35), R(700, 2400), R(0.02, 0.05), 0.14, p);
  },
  // Casco pesado: golpe metálico enorme (campana grave inarmónica)
  hulk(t, p, s) {
    for (const k of [1, 2.4, 3.9]) voice(WET, t, { wave: 'sine', f: 140 * k, d: 0.9 / k, vol: 0.12 * s, pan: p });
    rumble(t, 0.4, 0.2 * s, p);
  },
  unstable(t, p) {
    BREAK.military(t, p, 1.6);
  },
};

// Absorción: nota de la escalera del combo con el timbre de la categoría
const ABSORB = {
  normal: (t, n, p) => blip(t, n, 0.09, 0.09, 'triangle', p),
  satellite: (t, n, p) => voice(DRY, t, { wave: 'square', n, flt: ['lowpass', 3000, 900, 0.08], d: 0.09, vol: 0.06, pan: p }),
  military: (t, n, p) => {
    voice(DRY, t, { wave: 'sawtooth', n: n - 12, flt: ['lowpass', 1800, 400, 0.1], d: 0.11, vol: 0.08, pan: p });
    boom(t, 120, 0.08, 0.1, p);
  },
  special: (t, n, p) => bell(t, n + 12, 0.35, 0.06, p),
  ancient: (t, n, p) => voice(HALL, t, { wave: 'sine', n, vib: [5, 18], a: 0.01, d: 0.6, vol: 0.09, pan: p }),
  legendary: (t, n, p) => {
    for (const [i, k] of [0, 4, 7, 12].entries()) bell(t + i * 0.04, n + k, 0.9, 0.06, p, HALL);
  },
};

const POWER = {
  field: [0, 4, 7, 12, 16],
  shield: [0, 7, 12, 19],
  overcharge: [0, 5, 10, 15, 20, 25],
  slow: [19, 12, 7, 0],
};

// ─── API pública ────────────────────────────────────────────────────────────
const panOf = (x) => Math.max(-0.85, Math.min(0.85, (x ?? 0) * 1.6));
const sizeOf = (r) => Math.max(0.6, Math.min(2, (r ?? 0.015) / 0.015));

export const SFX = {
  destroy(kind, x, r, loud = 1) {
    if (!ok() || !gate(`d:${kind}`, 0.035)) return;
    (BREAK[kind] ?? BREAK.normal)(now(), panOf(x), sizeOf(r) * loud);
  },
  absorb(kind, combo, x) {
    if (!ok() || !gate('absorb', 0.03)) return;
    const n = ladder(Math.min(combo, 24));
    (ABSORB[kind] ?? ABSORB.normal)(now(), n, panOf(x));
  },
  burn(x) {
    if (!ok() || !gate('burn', 0.06)) return;
    hiss(now(), 2500, 0.35, 0.06, panOf(x), WET);
    voice(DRY, now(), { wave: 'sine', f: 900, f2: 300, d: 0.25, vol: 0.03, pan: panOf(x) });
  },
  carom(n, x) {
    if (!ok() || !gate('carom', 0.04)) return;
    const t = now();
    const b = 76 + Math.min(n, 8) * 2;
    ping(t, hz(b), 0.45, 0.16, panOf(x));
    ping(t + 0.06, hz(b + 7), 0.4, 0.11, panOf(x));
  },
  clank(x) {
    if (!ok() || !gate('clank', 0.045)) return;
    voice(DRY, now(), { wave: 'square', f: R(900, 1500), fm: [1.41, 2, 0.03], d: 0.04, vol: 0.035, pan: panOf(x) });
  },
  pulse(hits) {
    if (!ok()) return;
    const t = now();
    boom(t, 170, 0.36, 0.42);
    voice(WET, t, { wave: 'noise', flt: ['bandpass', 380, 2600, 0.22, 2], d: 0.28, vol: 0.18 });
    if (hits) voice(DRY, t + 0.02, { wave: 'triangle', f: 330, f2: 660, d: 0.12, vol: 0.05 });
  },
  pulseFail() {
    if (!ok() || !gate('pfail', 0.15)) return;
    blip(now(), 45, 0.07, 0.08, 'square');
    blip(now() + 0.08, 41, 0.09, 0.07, 'square');
  },
  hit() {
    if (!ok()) return;
    const t = now();
    rumble(t, 0.45, 0.65, 0, 1100);
    voice(DRY, t, { wave: 'square', f: 120, f2: 40, d: 0.4, vol: 0.12, drive: 5 });
    for (let i = 0; i < 2; i++) {
      blip(t + 0.12 + i * 0.18, 81, 0.08, 0.09, 'square');
      blip(t + 0.21 + i * 0.18, 76, 0.08, 0.09, 'square');
    }
  },
  shieldBreak() {
    if (!ok()) return;
    const t = now();
    hiss(t, 5500, 0.4, 0.12, 0, WET);
    for (let i = 0; i < 4; i++) bell(t + i * 0.03, 88 + i * 3, 0.5, 0.04, R(-0.5, 0.5));
    voice(DRY, t, { wave: 'sine', f: 400, f2: 90, d: 0.35, vol: 0.12 });
  },
  explode(x) {
    if (!ok()) return;
    BREAK.military(now(), panOf(x), 1.8);
  },
  powerup(id) {
    if (!ok()) return;
    const t = now();
    const wave = id === 'overcharge' ? 'square' : id === 'slow' ? 'sine' : 'triangle';
    POWER[id]?.forEach((k, i) => voice(WET, t + i * 0.05, { wave, n: 72 + k, d: 0.22, vol: 0.12, vib: id === 'slow' ? [4, 30] : null }));
  },
  ability() {
    if (!ok()) return;
    const t = now();
    voice(WET, t, { wave: 'sawtooth', uni: [3, 20], f: 110, f2: 880, pt: 0.45, flt: ['lowpass', 400, 5000, 0.45, 3], a: 0.05, d: 0.5, vol: 0.1 });
    boom(t + 0.42, 90, 0.7, 0.55, 0, WET);
    hiss(t + 0.42, 5000, 0.8, 0.08, 0, HALL);
  },
  surgeReady() {
    if (!ok()) return;
    [76, 83, 88].forEach((n, i) => bell(now() + i * 0.08, n, 0.8, 0.13, 0, HALL));
  },
  waveSurge() {
    if (!ok()) return;
    const t = now();
    voice(WET, t, { wave: 'sawtooth', uni: [2, 30], f: 220, f2: 440, pt: 0.9, flt: ['bandpass', 800, 1600, 0.9, 3], a: 0.3, d: 0.9, vol: 0.07 });
    boom(t + 0.85, 60, 0.6, 0.35, 0, WET);
  },
  waveCalm() {
    if (!ok()) return;
    bell(now(), 81, 0.9, 0.05, 0, HALL);
    bell(now() + 0.12, 88, 1.1, 0.04, 0, HALL);
  },
  clean() {
    if (!ok()) return;
    [72, 76, 79, 84, 88].forEach((n, i) => bell(now() + i * 0.07, n, 1.3, 0.07, 0, HALL));
    hiss(now(), 7000, 1, 0.05, 0, HALL);
  },
  overload() {
    if (!ok()) return;
    const t = now();
    for (let i = 0; i < 3; i++) {
      blip(t + i * 0.22, 69, 0.1, 0.08, 'square');
      blip(t + i * 0.22 + 0.11, 64, 0.1, 0.08, 'square');
    }
    voice(WET, t, { wave: 'sawtooth', f: 300, f2: 40, pt: 1, flt: ['lowpass', 2000, 200, 1], d: 1.1, vol: 0.12, drive: 3 });
    rumble(t, 1, 0.3, 0);
  },
  milestone(tier) {
    if (!ok()) return;
    const t = now();
    const notes = [[76, 81], [76, 81, 88], [72, 76, 79, 84], [69, 76, 81, 88], [69, 73, 76, 81, 85, 88]][tier] ?? [76, 81];
    notes.forEach((n, i) => bell(t + i * 0.05, n, 0.8 + tier * 0.2, 0.06, 0, HALL));
    if (tier >= 2) voice(WET, t, { wave: 'sawtooth', uni: [3, 18], n: notes[0] - 24, flt: ['lowpass', 900, 3000, 0.3, 2], d: 0.6, vol: 0.08 });
    if (tier >= 3) for (let i = 0; i < 4; i++) crack(t + i * 0.04, 4500, 0.02, 0.1, R(-0.6, 0.6));
    if (tier >= 4) boom(t, 70, 1, 0.45, 0, WET);
  },
  gameover() {
    if (!ok()) return;
    const t = now();
    [76, 72, 69, 64, 57].forEach((n, i) => voice(HALL, t + i * 0.16, { wave: 'triangle', n, flt: ['lowpass', 3000 - i * 500, 0, 0, 1], d: 0.9, vol: 0.14 }));
    voice(HALL, t + 0.8, { wave: 'sawtooth', uni: [3, 12], n: 45, flt: ['lowpass', 900, 200, 2.5], a: 0.1, d: 2.6, vol: 0.07 });
  },
  ui() {
    if (!ok() || !gate('ui', 0.04)) return;
    voice(DRY, now(), { wave: 'sine', f: 1320, f2: 1760, pt: 0.03, d: 0.05, vol: 0.05 });
  },
};
