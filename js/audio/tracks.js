// Pistas de música (solo datos). Cada modo tiene su propia identidad:
//   menu   "Deriva 2041"       — ambiente espacial lento, acordes abiertos y señales de radio
//   normal "Barrido orbital"   — synthwave en Re menor, pulso constante y arpegio brillante
//   caos   "Cascada Kessler"   — industrial oscuro en Mi frigio: bajo saturado y alarmas
//   blitz  "Contrarreloj"      — drum & bass luminoso en La mayor, rápido y urgente
//
// Capa: { play, pat|mel, v (voz), min/max (intensidad), oct, len (pasos), vol, rev, dly, prob, every/at }
// play: hit (percusión) · root (fundamental) · chord · arp · spark (nota al azar) · seq · mel

// ─── Instrumentos compartidos ──────────────────────────────────────────────────
const KICK = { wave: 'sine', f: 155, f2: 44, pt: 0.1, d: 0.42, vol: 0.85 };
const KICK_HARD = { wave: 'sine', f: 190, f2: 40, pt: 0.08, d: 0.36, vol: 0.9, drive: 3 };
const SNARE_N = { wave: 'noise', flt: ['bandpass', 2200, 900, 0.16, 0.9], d: 0.17, vol: 0.32 };
const SNARE_T = { wave: 'triangle', f: 210, f2: 150, pt: 0.08, d: 0.1, vol: 0.22 };
const CLAP = { wave: 'noise', flt: ['bandpass', 1350, 0, 0, 1.6], a: 0.004, d: 0.16, vol: 0.3 };
const HAT = { wave: 'noise', flt: ['highpass', 8200], d: 0.035, vol: 0.09 };
const HAT_OPEN = { wave: 'noise', flt: ['highpass', 7600], d: 0.22, vol: 0.07 };
const RIDE_METAL = { wave: 'square', f: 3150, fm: [1.41, 3, 0.15], flt: ['highpass', 5000], d: 0.09, vol: 0.045 };

export const TRACKS = {
  // ═══ MENÚ · Deriva 2041 ═══════════════════════════════════════════════════════
  menu: {
    bpm: 68,
    key: 45, // La
    chordBars: 2,
    // Lidio soñador: Amaj9 · Dmaj9 · F#m9 · E6/9
    prog: [[0, 7, 11, 14, 16], [5, 9, 12, 16, 19], [-3, 0, 4, 7, 11], [-5, -1, 2, 4, 9]],
    delay: 0.75,
    fadeIn: 1.2,
    gain: 1.8,
    layers: [
      // Colchón de pads anchos que respiran
      { play: 'chord', pat: 'x' + '.'.repeat(31), len: 30, rev: 0.8, vol: 0.9,
        v: { wave: 'sawtooth', uni: [3, 14], flt: ['lowpass', 650, 1300, 3, 0.6], a: 1.6, d: 2, s: 0.75, r: 2.8, vol: 0.075 } },
      // Sub grave en la fundamental
      { play: 'root', oct: -1, pat: 'x' + '.'.repeat(31), len: 28,
        v: { wave: 'sine', a: 0.8, d: 1, s: 0.8, r: 1.5, vol: 0.14 } },
      // Arpegio de cristal con eco
      { play: 'arp', order: 'updown', oct: 1, pat: 'x.x.x.x.x.x.x.x.', prob: 0.72, len: 2, rev: 0.6, dly: 0.55, span: true,
        v: { wave: 'triangle', flt: ['lowpass', 2600, 900, 0.3], d: 0.55, vol: 0.05 } },
      // Destellos de campana FM
      { play: 'spark', oct: 2, pat: 'x...', prob: 0.22, rev: 1, dly: 0.4,
        v: { wave: 'sine', fm: [3.5, 2.2, 0.9], d: 1.8, vol: 0.035 } },
      // "Transmisión": pitidos tipo morse muy suaves cada 4 compases
      { play: 'seq', seq: [36], pat: 'x.x...xxx.x.....', every: 4, at: 3, rev: 0.7, dly: 0.3,
        v: { wave: 'sine', d: 0.06, vol: 0.022, flt: ['bandpass', 1800, 0, 0, 4] } },
    ],
  },

  // ═══ NORMAL · Barrido orbital ═════════════════════════════════════════════════
  normal: {
    bpm: 116,
    key: 38, // Re
    // Dm · Bb · F · C
    prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 15], [-2, 2, 5, 9]],
    delay: 0.75,
    layers: [
      { play: 'hit', pat: 'x...x...x...x...', v: KICK },
      { play: 'hit', pat: '..x...x...x...x.', v: HAT },
      { play: 'hit', min: 1, pat: 'xoxoXoxoxoxoXoxo', v: HAT },
      { play: 'hit', min: 1, pat: '....x.......x...', rev: 0.25, v: CLAP },
      { play: 'hit', min: 1, pat: '....x.......x...', v: SNARE_T },
      // Bajo en corcheas con filtro que "muerde"
      { play: 'root', oct: 0, pat: 'x.xx.x.xx.xx.x.x', len: 1,
        v: { wave: 'sawtooth', flt: ['lowpass', 1100, 240, 0.16, 4], d: 0.2, s: 0.4, r: 0.05, vol: 0.15 } },
      // Pad de fondo
      { play: 'chord', oct: 1, pat: 'x...............', len: 15, rev: 0.6,
        v: { wave: 'sawtooth', uni: [2, 12], flt: ['lowpass', 1300, 0, 0, 0.7], a: 0.35, d: 0.6, s: 0.7, r: 0.6, vol: 0.06 } },
      // Arpegio de semicorcheas (entra en la oleada)
      { play: 'arp', min: 1, oct: 2, order: 'up', pat: 'xxxxxxxxxxxxxxxx', span: true, dly: 0.35, rev: 0.2,
        v: { wave: 'square', flt: ['lowpass', 3200, 700, 0.12, 2], d: 0.13, vol: 0.032 } },
      // Melodía principal (con combo alto)
      { play: 'mel', min: 2, rev: 0.4, dly: 0.3,
        mel: `36 _ _ _ 39 _ 41 _ 43 _ _ _ 41 _ 39 _
              44 _ _ _ 43 _ 41 _ 43 _ _ _ . . . .
              39 _ 41 _ 43 _ 48 _ 46 _ _ _ 43 _ _ _
              41 _ _ _ 43 _ 41 _ 38 _ _ _ 36 _ _ _`,
        v: { wave: 'sawtooth', uni: [2, 9], vib: [5.5, 14], flt: ['lowpass', 2600, 0, 0, 1], a: 0.02, d: 0.3, s: 0.65, r: 0.18, vol: 0.05 } },
    ],
  },

  // ═══ CAOS · Cascada Kessler ═══════════════════════════════════════════════════
  caos: {
    bpm: 140,
    key: 40, // Mi (frigio)
    // Em · F · Em · Ddim-ish
    prog: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]],
    delay: 0.5,
    swing: 0.06,
    gain: 0.72,
    layers: [
      { play: 'hit', pat: 'X..x..x...x..x..', v: KICK_HARD },
      { play: 'hit', pat: '....x.......x..o', rev: 0.3, v: { ...SNARE_N, vol: 0.36, flt: ['bandpass', 2600, 1100, 0.15, 1.2] } },
      { play: 'hit', pat: '....x.......x...', v: { ...SNARE_T, f: 240, drive: 2 } },
      { play: 'hit', pat: 'x.x.x.x.x.x.x.x.', v: RIDE_METAL },
      // Bajo saturado en semicorcheas (los acentos saltan una octava)
      { play: 'root', oct: -1, accentUp: true, pat: 'XxxoxxoxXxoxxXox', len: 1,
        v: { wave: 'sawtooth', drive: 6, flt: ['lowpass', 1500, 180, 0.11, 6], d: 0.14, s: 0.3, r: 0.04, vol: 0.12 } },
      // Dron grave y oscuro
      { play: 'chord', oct: 0, pat: 'x...............', len: 16, rev: 0.5,
        v: { wave: 'sawtooth', uni: [3, 22], flt: ['lowpass', 420, 0, 0, 1.4], a: 0.5, d: 1, s: 0.8, r: 0.8, vol: 0.05 } },
      // Golpes de acorde metálicos (oleada)
      { play: 'chord', min: 1, oct: 1, pat: '..X....x..x.....', len: 1, rev: 0.45,
        v: { wave: 'square', drive: 4, flt: ['bandpass', 1800, 600, 0.12, 2], d: 0.16, vol: 0.075 } },
      // Sirena de semitono (mi–fa), la alarma de la cascada
      { play: 'seq', min: 1, oct: 2, seq: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1], pat: 'x.......x.......', len: 7, every: 2, at: 1, rev: 0.5,
        v: { wave: 'sawtooth', vib: [6, 25], flt: ['lowpass', 1700, 0, 0, 3], a: 0.08, d: 0.3, s: 0.8, r: 0.2, vol: 0.035 } },
      // Glitches de ruido (combo alto)
      { play: 'hit', min: 2, pat: 'x.x.xx.x', prob: 0.35, v: { wave: 'noise', flt: ['bandpass', 3800, 900, 0.05, 8], d: 0.05, vol: 0.09 } },
      // Melodía amenazante
      { play: 'mel', min: 2, oct: 0, rev: 0.4, dly: 0.25,
        mel: `24 _ 25 _ 24 _ 22 _ 24 _ _ _ 31 _ 30 _
              29 _ _ _ 25 _ _ _ 24 _ 22 _ 20 _ _ _
              24 _ 25 _ 27 _ 25 _ 24 _ _ _ 36 _ 35 _
              34 _ 31 _ 29 _ 25 _ 24 _ _ _ . . . .`,
        v: { wave: 'square', drive: 2, vib: [7, 10], flt: ['lowpass', 2200, 0, 0, 2], a: 0.01, d: 0.25, s: 0.6, r: 0.12, vol: 0.045 } },
    ],
  },

  // ═══ BLITZ · Contrarreloj ═════════════════════════════════════════════════════
  blitz: {
    bpm: 168,
    key: 45, // La
    // A · E/G# · F#m · D
    prog: [[0, 4, 7, 11], [-5, -1, 2, 7], [-3, 0, 4, 9], [5, 9, 12, 16]],
    delay: 0.75,
    layers: [
      { play: 'hit', pat: 'x.........x.....x.........xx....', v: { ...KICK, f: 170 } },
      { play: 'hit', pat: '....x.......x.......x.......x..o', rev: 0.2, v: { ...SNARE_N, flt: ['bandpass', 2800, 1400, 0.12, 1] } },
      { play: 'hit', pat: '....x.......x...', v: { ...SNARE_T, f: 260 } },
      { play: 'hit', pat: 'xoxoxoxoxoxoxoxo', v: HAT },
      { play: 'hit', min: 1, pat: '..x...x...x...x.', v: HAT_OPEN },
      // Bajo "reese" con dos sierras desafinadas
      { play: 'root', oct: -1, pat: 'x.......x...x...', len: 6,
        v: { wave: 'sawtooth', uni: [2, 18], flt: ['lowpass', 520, 300, 0.4, 2], a: 0.01, d: 0.3, s: 0.8, r: 0.08, vol: 0.13 } },
      // Arpegio chiptune a toda velocidad
      { play: 'arp', oct: 2, order: 'updown', pat: 'xxxxxxxxxxxxxxxx', span: true, dly: 0.3,
        v: { wave: 'square', flt: ['lowpass', 4200, 1500, 0.08, 1], d: 0.09, vol: 0.028 } },
      // Contra-arpegio en terceras (oleada)
      { play: 'arp', min: 1, oct: 3, order: 'up', shift: 2, pat: 'x..x..x..x..x.x.', dly: 0.25, rev: 0.2,
        v: { wave: 'triangle', d: 0.16, vol: 0.04 } },
      // Melodía heroica (combo alto)
      { play: 'mel', min: 2, rev: 0.35, dly: 0.25,
        mel: `28 _ 31 _ 36 _ 35 _ 33 _ 31 _ 28 _ 31 _
              35 _ _ _ 31 _ 28 _ 26 _ _ _ 28 _ 31 _
              33 _ _ _ 31 _ 28 _ 24 _ _ _ 28 _ 33 _
              29 _ 33 _ 36 _ 33 _ 31 _ _ _ 28 _ 26 _`,
        v: { wave: 'square', uni: [2, 8], vib: [6, 12], flt: ['lowpass', 3000, 0, 0, 1], a: 0.01, d: 0.2, s: 0.6, r: 0.1, vol: 0.04 } },
      // Tic-tac de reloj: últimos 15 s
      { play: 'hit', min: 3, pat: 'X...x...X...x...', v: { wave: 'sine', f: 1900, fm: [2.3, 1.5, 0.03], d: 0.05, vol: 0.08 } },
      { play: 'hit', min: 3, pat: '..............x.', v: { wave: 'noise', flt: ['bandpass', 600, 3000, 0.25, 2], a: 0.2, d: 0.1, vol: 0.06 } },
    ],
  },
};
