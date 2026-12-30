// Banco de efectos de sonido. Cada acción y cada tipo de pieza tiene su propio timbre:
// la destrucción de un militar no suena como la de un cristal especial ni como un meteoro.
// Todo se programa en el reloj de audio; el panorama estéreo sigue la posición en pantalla.
import { A, onReady } from './engine.js';
import { voice, hz } from './synth.js';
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

// Límite de repetición por sonido y de voces por ráfaga (evita saturar en cascadas)
const last = new Map();
let burstT = 0;
let burstN = 0;
function gate(name, gap, prio = 6) {
  const t = now();
  if (t - (last.get(name) ?? -1) < gap) return false;
  if (!admit(prio)) return false;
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
  toxic(t, p, s, id) {
    // base: rotura del contenedor + gas que escapa (centro de banda distinto por pieza)
    const T = TOX[id] ?? TOX.t_drum;
    const v = R(0.92, 1.08);
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', T.hiss * v, T.hiss * 0.3, 0.5, 1.5], a: 0.01, d: 0.55, vol: 0.18 * s, pan: p });
    voice(DRY, t, { wave: 'sine', f: T.thud * v, f2: T.thud * 0.32, pt: 0.2, d: 0.25, vol: 0.2 * s, pan: p });
    T.x?.(t, p, s);
  },
  // Meteoro: la roca se desmorona (crujidos granulares + retumbo)
  meteor(t, p, s, id, cls) {
    const v = R(0.9, 1.1);
    if (cls === 'small') {
      // pedrusco: chasquido seco y lluvia de chispas
      boom(t, 120 * v, 0.25, 0.25 * s, p);
      for (let i = 0; i < 5; i++) crack(t + R(0, 0.15), R(1400, 3000), R(0.015, 0.03), 0.1, p);
      return;
    }
    boom(t, (cls === 'large' ? 55 : 75) * v, cls === 'large' ? 1 : 0.6, 0.42 * s, p);
    rumble(t, cls === 'large' ? 1.1 : 0.7, 0.3 * s, p, cls === 'large' ? 900 : 1400);
    for (let i = 0; i < (cls === 'large' ? 11 : 8); i++) crack(t + R(0, 0.4), R(500, 2200), R(0.02, 0.06), 0.13, p);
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

// Firma de cada residuo tóxico al romperse: siseo, golpe y un detalle propio
const TOX = {
  t_biobag: { hiss: 1300, thud: 180, x: (t, p) => { for (let i = 0; i < 4; i++) { const f = R(300, 500); voice(WET, t + R(0.05, 0.4), { wave: 'sine', f, f2: f * 1.7, pt: 0.05, d: 0.06, vol: 0.05, pan: p }); } } },
  t_canister: { hiss: 4200, thud: 260, x: (t, p) => voice(DRY, t, { wave: 'noise', flt: ['highpass', 3500], a: 0.005, d: 0.7, vol: 0.09, pan: p }) },
  t_drum: { hiss: 1100, thud: 140, x: (t, p, s) => voice(WET, t, { wave: 'sine', f: 70, f2: 35, pt: 0.3, d: 0.5, vol: 0.2 * s, pan: p }) },
  t_nano: { hiss: 5200, thud: 300, x: (t, p) => { for (let i = 0; i < 6; i++) voice(DRY, t + R(0, 0.5), { wave: 'square', f: R(1800, 3200), d: 0.012, vol: 0.018, pan: p, flt: ['lowpass', 4000] }); } },
  t_coolant: { hiss: 3000, thud: 220, x: (t, p) => voice(WET, t + 0.05, { wave: 'sine', f: 1900, fm: [2.76, 1.2, 0.3], d: 0.4, vol: 0.03, pan: p }) },
  t_sludge: { hiss: 700, thud: 120, x: (t, p) => { for (let i = 0; i < 3; i++) voice(DRY, t + R(0.05, 0.3), { wave: 'sine', f: R(120, 220), f2: R(300, 450), pt: 0.06, d: 0.08, vol: 0.07, pan: p }); } },
  t_rtg: { hiss: 2400, thud: 160, x: (t, p) => { for (let i = 0; i < 8; i++) voice(DRY, t + R(0, 0.6), { wave: 'noise', flt: ['highpass', 6000], d: 0.006, vol: 0.06, pan: p }); } },
  t_rod: { hiss: 2000, thud: 200, x: (t, p) => voice(WET, t, { wave: 'sine', f: 520, f2: 260, pt: 0.4, d: 0.6, vol: 0.05, pan: p }) },
};

// Meteoros especiales y fugas: cada uno con su firma exclusiva
const HZ = {
  // aviso al despertar: dos tics graves que suben (sutil, no alarma)
  arm: (t, p) => { voice(DRY, t, { wave: 'sine', f: 300, f2: 420, pt: 0.05, d: 0.06, vol: 0.06, pan: p }); voice(DRY, t + 0.09, { wave: 'sine', f: 420, f2: 600, pt: 0.05, d: 0.06, vol: 0.05, pan: p }); },
  volatile: (t, p) => { boom(t, 60, 0.9, 0.5, p, WET); rumble(t, 0.8, 0.32, p, 2200); crack(t, 1800, 0.08, 0.2, p); },
  shrapnel: (t, p) => { crack(t, 2600, 0.04, 0.15, p); for (let i = 0; i < 5; i++) { const f = R(1400, 2200); voice(DRY, t + 0.03 + i * 0.03, { wave: 'sawtooth', f, f2: f * 0.6, pt: 0.2, d: 0.22, vol: 0.02, pan: p, flt: ['bandpass', f, 0, 0, 4] }); } },
  split: (t, p) => { crack(t, 900, 0.06, 0.22, p); boom(t + 0.03, 95, 0.35, 0.25, p); crack(t + 0.08, 1400, 0.04, 0.12, p); },
  pulverize: (t, p) => { rumble(t, 0.5, 0.25, p, 3000); for (let i = 0; i < 10; i++) crack(t + R(0, 0.25), R(2000, 4500), 0.015, 0.06, p); },
  energy: (t, p, e) => {
    [76, 83, 88].forEach((n, i) => voice(WET, t + i * 0.04, { wave: 'sine', n: e.gain ? n : n - 5, fm: [2, 1.5, 0.2], d: 0.35, vol: 0.05, pan: p }));
    voice(DRY, t, { wave: 'noise', flt: ['highpass', 3500], d: 0.15, vol: 0.08, pan: p });
  },
  // activación de un especial (0,3 s antes de su efecto): aviso propio de cada uno
  charge: (t, p, e) => {
    if (e.tox) {
      // tóxico a punto de reventar: siseo que sube (su timbre) y un golpe de presión
      const h = TOX[e.tox]?.hiss ?? 1600;
      voice(DRY, t, { wave: 'noise', flt: ['bandpass', h * 0.6, h * 1.8, 0.34, 3], a: 0.04, d: 0.36, vol: 0.07, pan: p });
      voice(DRY, t, { wave: 'triangle', f: 160, f2: 320, pt: 0.34, d: 0.36, vol: 0.03, pan: p });
      return;
    }
    const f = { volatile: [180, 520], shrapnel: [900, 1500], splitter: [140, 90], energy: [600, 1800] }[e.sp] ?? [300, 600];
    voice(DRY, t, { wave: e.sp === 'energy' ? 'square' : 'sawtooth', f: f[0], f2: f[1], pt: 0.28, flt: ['lowpass', 2400, 0, 0, 2], d: 0.3, vol: 0.035, pan: p });
    if (e.sp === 'splitter') crack(t + 0.12, 700, 0.05, 0.12, p);
  },
  // efecto propio de cada meteoro al romperse (hazardfx.meteorEffect)
  mfx: (t, p, e) => {
    switch (e.id) {
      case 'h_pebble': for (let i = 0; i < 5; i++) crack(t + i * 0.025, R(1800, 2600), 0.02, 0.06, p); break;
      case 'h_iron': voice(WET, t, { wave: 'sine', f: 660, fm: [3.1, 2, 0.4], d: 0.5, vol: 0.05, pan: p }); boom(t, 90, 0.25, 0.2, p); break;
      case 'h_pallasite': [88, 93, 98].forEach((n, i) => bell(t + i * 0.05, n, 0.4, 0.035, p)); break;
      case 'h_carbon': rumble(t, 0.5, 0.18, p, 900); break;
      case 'h_comet': for (let i = 0; i < 8; i++) voice(DRY, t + i * 0.02, { wave: 'noise', flt: ['highpass', 6000], d: 0.02, vol: 0.05, pan: p }); voice(WET, t, { wave: 'sine', f: 2600, f2: 1800, pt: 0.4, d: 0.45, vol: 0.03, pan: p }); break;
      case 'h_magma': hiss(t, 1800, 0.5, 0.07, p, WET); boom(t, 70, 0.3, 0.22, p); break;
      case 'h_binary': crack(t, 700, 0.06, 0.2, p); crack(t + 0.07, 900, 0.05, 0.15, p); break;
      case 'h_bolide': boom(t, 50, 0.8, 0.45, p, WET); rumble(t, 0.7, 0.28, p, 1600); break;
    }
  },
  // química de los choques (chemistry.js)
  chem: (t, p, e) => {
    const s = Math.min(1.5, 0.6 + e.j * 2);
    if (e.sub === 'rock') { crack(t, 1100, 0.05, 0.18 * s, p); boom(t, 110, 0.2, 0.15 * s, p); }
    else if (e.sub === 'clang') { voice(WET, t, { wave: 'triangle', f: 340, fm: [2.7, 3, 0.3], d: 0.45, vol: 0.06 * s, pan: p }); crack(t, 2600, 0.03, 0.1, p); }
    else if (e.sub === 'pierce') { voice(DRY, t, { wave: 'noise', flt: ['bandpass', 2200, 0, 0, 2], a: 0.005, d: 0.35, vol: 0.08, pan: p }); }
    else if (e.sub === 'acid') { hiss(t, 2400, 0.6, 0.08 * s, p, WET); boom(t, 80, 0.25, 0.2 * s, p); }
    else if (e.sub === 'zap') { voice(DRY, t, { wave: 'square', f: 900, f2: 200, pt: 0.2, d: 0.22, vol: 0.04, pan: p, flt: ['lowpass', 3000] }); }
    // fuego contra hielo: siseo largo de vapor (agudo que baja) y un golpe sordo
    else if (e.sub === 'steam') { hiss(t, 5200, 0.9, 0.09 * s, p, WET); hiss(t + 0.05, 1800, 0.6, 0.05 * s, p, WET); boom(t, 70, 0.2, 0.12 * s, p); }
    // gota corrosiva que se come una pieza / brasa que se apaga: siseo corto
    else if (e.sub === 'fizz') { hiss(t, 3400, 0.3, 0.05, p, WET); }
  },
  // la niebla criogénica atrapa a la nave: crujido de hielo
  freeze: (t, p) => {
    for (let i = 0; i < 6; i++) voice(DRY, t + i * 0.03, { wave: 'noise', flt: ['highpass', 5000 + i * 400], d: 0.02, vol: 0.05, pan: p });
    voice(WET, t, { wave: 'sine', f: 2400, f2: 1600, pt: 0.3, d: 0.35, vol: 0.025, pan: p });
  },
  leak: (t, p, e) => voice(DRY, t, { wave: 'noise', flt: ['bandpass', (TOX[e.id]?.hiss ?? 1600) * 1.4, 0, 0, 2], a: 0.01, d: 0.3, vol: 0.06, pan: p }),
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
  double: [0, 12, 7, 19],
  planet: [0, 5, 12, 17],
};

// ─── API pública ────────────────────────────────────────────────────────────
const panOf = (x) => Math.max(-0.85, Math.min(0.85, (x ?? 0) * 1.6));
const sizeOf = (r) => Math.max(0.6, Math.min(2, (r ?? 0.015) / 0.015));

export const SFX = {
  destroy(kind, x, r, loud = 1, id = '', cls = '') {
    if (!ok() || !gate(`d:${kind}`, 0.035, kind === 'meteor' ? 5 : kind === 'toxic' ? 7 : 6)) return;
    (BREAK[kind] ?? BREAK.normal)(now(), panOf(x), sizeOf(r) * loud, id, cls);
  },
  // Peligros: avisos y reacciones de meteoros especiales y fugas tóxicas
  hazard(e) {
    const f = HZ[e.k];
    if (!f || !ok() || !gate(`hz:${e.k}`, e.k === 'leak' ? 0.12 : 0.06, e.k === 'leak' ? 7 : 5)) return;
    f(now(), panOf(e.x), e);
  },
  absorb(kind, combo, x) {
    if (!ok() || !gate('absorb', 0.03)) return;
    const n = ladder(Math.min(combo, 24));
    (ABSORB[kind] ?? ABSORB.normal)(now(), n, panOf(x));
  },
  // Golpe contra el planeta: retumbo grave proporcional al tamaño (con tope de simultáneos)
  planetHit(x, r = 0.015, cls) {
    if (!ok() || !gate('planetHit', 0.08, 3)) return;
    const s = Math.max(0.6, Math.min(2, (r / 0.02) * (cls === 'large' ? 1.15 : 1)));
    const t = now();
    const p = panOf(x);
    boom(t, 75 - s * 15, 0.25 + s * 0.25, 0.18 + s * 0.12, p, WET);
    voice(DRY, t, { wave: 'noise', flt: ['lowpass', 1800 - s * 400, 200, 0.3, 1], d: 0.2 + s * 0.15, vol: 0.05 + s * 0.03, pan: p });
    if (s > 1.3) rumble(t + 0.05, 0.6, 0.2, p, 900);
  },
  burn(x) {
    if (!ok() || !gate('burn', 0.06)) return;
    hiss(now(), 2500, 0.35, 0.06, panOf(x), WET);
    voice(DRY, now(), { wave: 'sine', f: 900, f2: 300, d: 0.25, vol: 0.03, pan: panOf(x) });
  },
  carom(n, x) {
    if (!ok() || !gate('carom', 0.04)) return;
    const t = now();
    const b = 76 + Math.min(n, 24) * 1.6; // cada eslabón suena más agudo
    ping(t, hz(b), 0.45, 0.16, panOf(x));
    ping(t + 0.06, hz(b + 7), 0.4, 0.11, panOf(x));
  },
  // Empujón con el escudo de proa contra algo pesado: golpe grave y sordo de metal
  shove(x, k = 0.6) {
    if (!ok() || !gate('shove', 0.12)) return;
    const t = now();
    const p = panOf(x);
    voice(DRY, t, { wave: 'sine', f: 120, f2: 42, d: 0.22, vol: 0.12 + k * 0.08, pan: p });
    voice(DRY, t, { wave: 'noise', flt: ['lowpass', 900, 260, 0.1, 1], d: 0.14, vol: 0.07 + k * 0.05, pan: p });
    voice(WET, t + 0.01, { wave: 'triangle', f: R(190, 230), fm: [2.76, 3, 0.18], d: 0.35, vol: 0.018, pan: p });
  },
  // Casco agrietado: golpe metálico seco + chirrido de chapa que cede (más grave en la 2.ª)
  hulkCrack(x, stage = 1) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 2400, 900, 0.12, 3], d: 0.12, vol: 0.12, pan: p });
    voice(WET, t, { wave: 'triangle', f: 420 - stage * 90, fm: [2.76, 4, 0.25], d: 0.4, vol: 0.05, pan: p });
    voice(WET, t + 0.06, { wave: 'sawtooth', f: 160 - stage * 25, f2: 95, flt: ['lowpass', 700, 300, 0.4, 2], d: 0.45, vol: 0.035, pan: p });
  },
  // Casco partido: estruendo de metal que se rasga y piezas que se separan
  hulkBreak(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    boom(t, 110, 0.55, 0.4, p, WET);
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 3000, 600, 0.5, 2], d: 0.5, vol: 0.12, pan: p });
    voice(WET, t + 0.02, { wave: 'sawtooth', f: 140, f2: 60, flt: ['lowpass', 900, 200, 0.6, 2], d: 0.6, vol: 0.06, pan: p });
    for (let i = 0; i < 3; i++) voice(WET, t + 0.08 + i * 0.07, { wave: 'triangle', f: R(260, 520), fm: [2.76, 3, 0.2], d: 0.3, vol: 0.03, pan: p });
  },
  // Núcleo alterado: descarga eléctrica y pitido de alarma doble
  // Cuenta crítica del núcleo: pitido corto que sube de tono y se acelera hasta estallar
  coreTick(x, p = 0) {
    if (!ok()) return;
    blip(now(), 84 + Math.round(p * 10), 0.05, 0.035 + p * 0.02, 'square');
  },
  coreJolt(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    voice(DRY, t, { wave: 'noise', flt: ['highpass', 3000, 6000, 0.15, 2], d: 0.15, vol: 0.08, pan: p });
    voice(DRY, t, { wave: 'square', f: 90, f2: 60, d: 0.14, vol: 0.05, pan: p });
    blip(t + 0.1, 86, 0.07, 0.05, 'square');
    blip(t + 0.2, 86, 0.07, 0.05, 'square');
  },
  // Cable de La Maraña: silba, chasquea en la punta y se queda vibrando
  whip(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 500, 5200, 0.3, 3], a: 0.22, d: 0.12, vol: 0.16, pan: p });
    voice(WET, t + 0.33, { wave: 'noise', flt: ['highpass', 2600], d: 0.05, vol: 0.3, pan: p });
    voice(WET, t + 0.33, { wave: 'square', f: 1900, f2: 260, pt: 0.06, d: 0.09, vol: 0.09, pan: p });
    voice(DRY, t + 0.36, { wave: 'sawtooth', f: 74, vib: [31, 60], flt: ['lowpass', 900, 260, 0.45, 5], d: 0.5, vol: 0.09, pan: p });
  },
  // Barrido: zumbido que pasa de lado a lado
  swing(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 300, 1500, 0.9, 2.4], a: 0.5, d: 1.1, vol: 0.15, pan: p });
    voice(DRY, t, { wave: 'sawtooth', f: 58, f2: 92, pt: 0.9, vib: [13, 45], flt: ['lowpass', 420, 1100, 0.9, 5], a: 0.25, d: 1.3, vol: 0.1, pan: -p * 0.5 });
  },
  // Aviso: el cable se enrolla y se tensa
  coil(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    voice(DRY, t, { wave: 'sawtooth', f: 95, f2: 250, pt: 0.75, vib: [19, 40], flt: ['bandpass', 500, 1900, 0.75, 5], a: 0.3, d: 0.5, vol: 0.075, pan: p });
    for (let i = 0; i < 3; i++) blip(t + 0.12 + i * 0.13, 84 + i * 2, 0.06, 0.045, 'square');
  },
  // KRONOS: campana hundida de un reloj parado
  toll(x, n = 1) {
    if (!ok()) return;
    for (let i = 0; i < n; i++) {
      const t = now() + i * 1.15;
      for (const [f, d, v] of [[55, 3.4, 0.2], [110.6, 2.8, 0.1], [131, 2.2, 0.07], [164.5, 1.7, 0.05], [277, 0.9, 0.035]]) voice(HALL, t, { wave: 'sine', f, fm: [2.01, 0.7, d * 0.4], d, vol: v });
      voice(WET, t, { wave: 'noise', flt: ['bandpass', 900, 200, 0.12, 2], d: 0.12, vol: 0.16 });
    }
  },
  // Rebobina: el sonido llega al revés (crece y se corta) con el tictac acelerando
  rewind(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    voice(WET, t, { wave: 'sawtooth', f: 60, f2: 340, pt: 3.2, vib: [11, 50], flt: ['bandpass', 260, 2400, 3.2, 4], a: 2.9, d: 3.3, vol: 0.12, pan: p });
    voice(DRY, t, { wave: 'noise', flt: ['bandpass', 400, 4200, 3.2, 2], a: 3, d: 3.3, vol: 0.1, pan: p });
    for (let i = 0, k = 0; k < 3.2; i++, k += 0.34 * 0.88 ** i + 0.05) voice(DRY, t + k, { wave: 'square', f: i % 2 ? 1500 : 2100, d: 0.02, vol: 0.035, pan: p });
  },
  // El ojo cede: cristal que se parte y todo cae de tono
  stun(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    boom(t, 150, 0.7, 0.45, p, WET);
    crack(t, 5200, 0.25, 0.24, p, WET);
    for (let i = 0; i < 5; i++) ping(t + i * 0.05, R(1400, 3600), 0.35, 0.05, p);
    voice(WET, t + 0.05, { wave: 'sawtooth', f: 420, f2: 45, pt: 0.9, flt: ['lowpass', 1800, 160, 0.9, 5], d: 1, vol: 0.1, pan: p });
  },
  // Tu sombra: susurro que baja y un eco de tu propio motor
  shade(x) {
    if (!ok()) return;
    const t = now();
    const p = panOf(x);
    voice(HALL, t, { wave: 'noise', flt: ['bandpass', 1800, 300, 1, 5], a: 0.35, d: 1.1, vol: 0.14, pan: p });
    for (const [o, f] of [[0, 196], [0.16, 185], [0.32, 174.6]]) voice(HALL, t + o, { wave: 'triangle', f, f2: f * 0.5, pt: 0.9, vib: [6, 20], a: 0.06, d: 0.9, vol: 0.06, pan: -p });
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
  // Escudo planetario: el impacto rebota en la cúpula (golpe grave + campanas)
  planetShield() {
    if (!ok()) return;
    const t = now();
    boom(t, 70, 0.5, 0.35, 0, WET);
    for (let i = 0; i < 3; i++) bell(t + i * 0.05, 79 + i * 5, 0.7, 0.06, 0, HALL);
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
  // El Eco: la misma llamada de dos notas en todo su recorrido (llega, se completa, se va)
  eco(k, e) {
    if (!ok() || !gate(`eco:${k}`, 0.08, 4)) return;
    const t = now();
    const p = panOf(e.x);
    if (k === 'found') {
      hiss(t, 3500, 1.1, 0.05, p, HALL);
      [69, 76, 69, 76].forEach((n, i) => voice(HALL, t + 0.25 + i * 0.3, { wave: 'sine', n, d: 0.5, vol: i < 2 ? 0.12 : 0.06, pan: p, vib: [5, 8] }));
    } else if (k === 'link') blip(t, ladder(Math.round(e.k * 7)), 0.14, 0.09, 'sine', p, WET);
    else if (k === 'saved') {
      [69, 76, 81, 88].forEach((n, i) => bell(t + i * 0.08, n, 1.3, 0.08, p, HALL));
      voice(HALL, t, { wave: 'sawtooth', uni: [3, 14], n: 45, flt: ['lowpass', 500, 2600, 0.5, 1], a: 0.05, d: 1.1, vol: 0.07, pan: p });
    } else if (k === 'pulse') voice(WET, t, { wave: 'sine', f: 420, f2: 130, pt: 0.2, d: 0.26, vol: 0.13, pan: p });
    else if (k === 'leave') [76, 69].forEach((n, i) => voice(HALL, t + i * 0.3, { wave: 'sine', n, d: 0.9, vol: 0.1, pan: p, vib: [5, 8] }));
    else {
      rumble(t, 0.9, 0.22, p, 1100);
      [76, 72, 64].forEach((n, i) => voice(HALL, t + i * 0.22, { wave: 'triangle', n, d: 0.7, vol: 0.08, pan: p }));
    }
  },
  // Alarma de riesgo Kessler: pitido doble que sube de tono al acercarse al colapso
  kessler(k = 0) {
    if (!ok() || !gate('kessler', 0.2)) return;
    const t = now();
    blip(t, 81 + k * 6, 0.07, 0.045, 'square');
    blip(t + 0.09, 76 + k * 6, 0.07, 0.04, 'square');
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
