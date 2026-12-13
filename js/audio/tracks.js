// Pistas de música (solo datos). Cada modo tiene su propia identidad:
//   menu   "Deriva 2041"       — ambiente espacial lento, acordes abiertos y señales de radio
//   normal "Barrido orbital"   — synthwave en Re menor, pulso constante y arpegio brillante
//   caos   "Cascada Kessler"   — industrial oscuro en Mi frigio: bajo saturado y alarmas
//   blitz  "Contrarreloj"      — drum & bass luminoso en La mayor, rápido y urgente
//
// Capa: { play, pat|mel, v (voz), min/max (intensidad), oct, len (pasos), vol, rev, dly, wide,
//         duck, prob, every/at }
//   rev  envío a la reverb · dly  envío al eco de ping-pong · wide  envío al ensanchador
//   duck  la capa baja un instante en cada golpe de bombo (el "bombeo" del género)
// play: hit (percusión) · root (fundamental) · chord · arp · spark (nota al azar) · seq · mel
//
// SOBRE EL TIMBRE: las composiciones (tonalidad, acordes, melodías y patrones) son las
// mismas de siempre; lo que cambió es con qué se tocan. Las ondas planas de antes sonaban
// a consola de los ochenta. Ahora:
//   · bajos con el filtro moviéndose al ritmo de la canción (el "wobble")
//   · plucks resonantes: el filtro se cierra de golpe en cada nota
//   · melodías de FM metálico que entran deslizándose hasta la nota, no ondas simples
//   · cuantificación digital (crush) en bajos y arpegios: filo de máquina
//   · barridos de subida antes de cada frase e impactos al caer
//   · sierras en unísono abiertas en estéreo, eco de ping-pong y bombeo al ritmo del bombo
// Todo esto vive entre 200 y 3000 Hz, que es lo que reproduce el altavoz de un celular:
// el cambio se oye igual con auriculares que sin ellos.

// ─── Instrumentos compartidos ──────────────────────────────────────────────────
const KICK = { wave: 'sine', f: 175, f2: 44, pt: 0.085, d: 0.42, vol: 0.78, drive: 2 };
const KICK_HARD = { wave: 'sine', f: 215, f2: 41, pt: 0.065, d: 0.34, vol: 0.82, drive: 4 };
// Chasquido del bombo: sin él, en un altavoz de celular el bombo es solo un golpe sordo
const CLICK = { wave: 'noise', flt: ['highpass', 3400], d: 0.014, vol: 0.1 };
// Caja con cola larga y brillante, no el chasquido seco de antes
const SNARE_N = { wave: 'noise', flt: ['bandpass', 2000, 850, 0.24, 0.7], d: 0.26, vol: 0.28 };
const SNARE_AIR = { wave: 'noise', flt: ['highpass', 6800], d: 0.14, vol: 0.105 };
const SNARE_T = { wave: 'triangle', f: 210, f2: 150, pt: 0.08, d: 0.1, vol: 0.19 };
// Golpe de aro: un "tic" metálico corto, de los que marcan el pulso en la electrónica
const RIM = { wave: 'square', f: 1750, fm: [3.1, 2.6, 0.02], flt: ['bandpass', 2300, 0, 0, 3], d: 0.034, vol: 0.1 };
const CLAP = { wave: 'noise', flt: ['bandpass', 1500, 0, 0, 1.4], a: 0.004, d: 0.22, vol: 0.26 };
const HAT = { wave: 'noise', flt: ['highpass', 9200], d: 0.03, vol: 0.155 };
const HAT_OPEN = { wave: 'noise', flt: ['highpass', 8200], d: 0.26, vol: 0.105 };
const RIDE_METAL = { wave: 'square', f: 3400, fm: [1.41, 3.2, 0.18], flt: ['highpass', 5200], d: 0.15, vol: 0.055 };
const SHAKER = { wave: 'noise', flt: ['bandpass', 7800, 0, 0, 1.1], d: 0.045, vol: 0.065 };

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
      // Colchón de pads: el filtro se abre despacio con resonancia audible, así el acorde
      // "crece" en vez de quedarse plano desde el primer instante
      { play: 'chord', pat: 'x' + '.'.repeat(31), len: 30, rev: 0.8, wide: 0.5, vol: 0.9,
        v: { wave: 'sawtooth', uni: [5, 17], spread: 0.9, flt: ['lowpass', 420, 2100, 7, 2.6], fltLfo: [0.07, 700], a: 1.6, d: 2, s: 0.75, r: 2.8, vol: 0.062, air: [0.01, 7200] } },
      // Sub grave en la fundamental (centrado: los graves nunca se abren en estéreo)
      { play: 'root', oct: -1, pat: 'x' + '.'.repeat(31), len: 28,
        v: { wave: 'sine', a: 0.8, d: 1, s: 0.8, r: 1.5, vol: 0.125 } },
      // Arpegio de campanas FM: antes era un triángulo plano, ahora tiene brillo metálico
      { play: 'arp', order: 'updown', oct: 1, pat: 'x.x.x.x.x.x.x.x.', prob: 0.72, len: 2, rev: 0.6, dly: 0.6, wide: 0.3, span: true,
        v: { wave: 'sine', fm: [3.01, 2.4, 0.45], flt: ['lowpass', 4200, 1600, 0.5, 1.4], d: 0.6, vol: 0.052 } },
      // Destellos de campana FM más altos y disonantes
      { play: 'spark', oct: 2, pat: 'x...', prob: 0.24, rev: 1, dly: 0.45, wide: 0.25,
        v: { wave: 'sine', fm: [4.17, 2.6, 1], d: 1.8, vol: 0.034 } },
      // Brillo lejano: una campanita dos octavas arriba, muy de vez en cuando
      { play: 'spark', oct: 3, pat: 'x.......', prob: 0.16, rev: 1, dly: 0.5, wide: 0.4,
        v: { wave: 'sine', fm: [7.01, 1.8, 0.5], d: 1.2, vol: 0.02 } },
      // Viento de la estación: una capa de aire casi inaudible que llena el silencio
      { play: 'hit', pat: 'x' + '.'.repeat(15), rev: 0.7, wide: 0.6,
        v: { wave: 'noise', flt: ['bandpass', 4200, 9000, 3, 0.6], a: 1.4, d: 2.4, s: 0.5, dur: 3, r: 2, vol: 0.016 } },
      // Telemetría: pitidos cuantificados, como datos cayendo por una radio
      { play: 'seq', seq: [36], pat: 'x.x...xxx.x.....', every: 4, at: 3, rev: 0.7, dly: 0.45, wide: 0.5,
        v: { wave: 'square', crush: 5, d: 0.055, vol: 0.03, flt: ['bandpass', 2400, 0, 0, 5] } },
      // Respiración de la nave: un suspiro grave cada 8 compases, al fondo
      { play: 'root', oct: -2, every: 8, at: 7, pat: 'x' + '.'.repeat(31), len: 12, rev: 0.8, wide: 0.3,
        v: { wave: 'sawtooth', uni: [2, 9], flt: ['lowpass', 180, 620, 3, 3.2], a: 2.2, d: 1.4, s: 0.5, dur: 3, r: 2.4, vol: 0.05 } },
    ],
  },

  // ═══ NORMAL · Barrido orbital ═════════════════════════════════════════════════
  normal: {
    bpm: 116,
    key: 38, // Re
    // Dm · Bb · F · C
    prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 15], [-2, 2, 5, 9]],
    delay: 0.75,
    pump: { pat: 'x...x...x...x...', depth: 0.42, rel: 3 },
    layers: [
      { play: 'hit', pat: 'x...x...x...x...', v: KICK },
      { play: 'hit', pat: 'x...x...x...x...', v: CLICK },
      { play: 'hit', pat: '..x...x...x...x.', v: HAT },
      { play: 'hit', min: 1, pat: 'xoxoXoxoxoxoXoxo', v: HAT },
      { play: 'hit', min: 1, pat: '.x.x.x.x.x.x.x.x', wide: 0.5, v: SHAKER },
      { play: 'hit', min: 1, pat: '..x..x..x..x..x.', wide: 0.45, v: RIM },
      { play: 'hit', min: 2, pat: 'x.x.x.x.x.x.x.x.', wide: 0.35, rev: 0.15, v: RIDE_METAL },
      { play: 'hit', min: 1, pat: '....x.......x...', rev: 0.3, wide: 0.3, v: CLAP },
      { play: 'hit', min: 1, pat: '....x.......x...', v: SNARE_T },
      { play: 'hit', min: 1, pat: '....x.......x...', rev: 0.3, wide: 0.4, v: SNARE_AIR },
      // BAJO CON WOBBLE: el filtro sube y baja dos octavas al ritmo de las corcheas, con
      // resonancia alta. Es el sonido que define la electrónica moderna, y se oye en
      // cualquier altavoz porque todo ocurre en los medios graves.
      { play: 'root', oct: 0, pat: 'x.xx.x.xx.xx.x.x', len: 1, duck: true,
        v: { wave: 'sawtooth', uni: [2, 7], drive: 2.4, crush: 16, flt: ['lowpass', 820, 1500, 0.1, 7], fltLfo: [3.867, 1900], d: 0.2, s: 0.4, r: 0.05, vol: 0.14 } },
      // Pad que se abre con resonancia
      { play: 'chord', oct: 1, pat: 'x...............', len: 15, rev: 0.6, wide: 0.55, duck: true,
        v: { wave: 'sawtooth', uni: [4, 15], spread: 0.85, flt: ['lowpass', 900, 3200, 2.2, 2.4], fltLfo: [0.12, 600], a: 0.35, d: 0.6, s: 0.7, r: 0.6, vol: 0.058, air: [0.008, 7600] } },
      // PLUCK RESONANTE: en cada nota el filtro se cierra de golpe (de 4800 a 500 Hz en
      // 70 ms) con resonancia alta. Antes era una onda cuadrada plana de consola.
      { play: 'arp', min: 1, oct: 2, order: 'up', pat: 'xxxxxxxxxxxxxxxx', span: true, dly: 0.4, rev: 0.2, wide: 0.4, duck: true,
        v: { wave: 'sawtooth', uni: [2, 11], spread: 0.8, crush: 12, flt: ['lowpass', 4800, 520, 0.07, 9], d: 0.13, vol: 0.038 } },
      // MELODÍA DE FM METÁLICO que entra deslizándose hasta la nota
      { play: 'mel', min: 2, rev: 0.4, dly: 0.35, wide: 0.45, duck: true,
        mel: `36 _ _ _ 39 _ 41 _ 43 _ _ _ 41 _ 39 _
              44 _ _ _ 43 _ 41 _ 43 _ _ _ . . . .
              39 _ 41 _ 43 _ 48 _ 46 _ _ _ 43 _ _ _
              41 _ _ _ 43 _ 41 _ 38 _ _ _ 36 _ _ _`,
        v: { wave: 'sine', fm: [2.01, 3.3, 0.28], gl: 0.9, glt: 0.05, vib: [5.5, 9], flt: ['lowpass', 3600, 2200, 0.5, 2.5], a: 0.012, d: 0.3, s: 0.6, r: 0.18, vol: 0.075, air: [0.006, 8000] } },
      // BARRIDO DE SUBIDA en el último compás de cada ocho: anuncia la frase que viene
      { play: 'hit', every: 8, at: 7, pat: 'x' + '.'.repeat(15), rev: 0.45, dly: 0.2, wide: 0.6,
        v: { wave: 'noise', flt: ['bandpass', 350, 9500, 1.95, 2.2], a: 1.9, d: 0.22, vol: 0.085 } },
      // IMPACTO al caer la frase: golpe grave con salpicadura
      { play: 'hit', every: 8, at: 0, pat: 'x' + '.'.repeat(15), rev: 0.5, wide: 0.35,
        v: { wave: 'sine', f: 95, f2: 36, pt: 0.45, d: 1.1, vol: 0.38 } },
      { play: 'hit', every: 8, at: 0, pat: 'x' + '.'.repeat(15), rev: 0.6, wide: 0.6,
        v: { wave: 'noise', flt: ['highpass', 2400], d: 0.5, vol: 0.085 } },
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
    pump: { pat: 'X..x..x...x..x..', depth: 0.55, rel: 2.5 },
    layers: [
      { play: 'hit', pat: 'X..x..x...x..x..', v: KICK_HARD },
      { play: 'hit', pat: 'X..x..x...x..x..', v: { ...CLICK, vol: 0.13 } },
      { play: 'hit', pat: '....x.......x..o', rev: 0.3, v: { ...SNARE_N, vol: 0.34, flt: ['bandpass', 2300, 950, 0.2, 1] } },
      { play: 'hit', pat: '....x.......x...', rev: 0.3, wide: 0.45, v: { ...SNARE_AIR, vol: 0.125 } },
      { play: 'hit', pat: '....x.......x...', v: { ...SNARE_T, f: 240, drive: 2 } },
      { play: 'hit', pat: 'x.x.x.x.x.x.x.x.', wide: 0.4, v: RIDE_METAL },
      { play: 'hit', min: 1, pat: '.x...x...x...x..', wide: 0.5, v: { ...RIM, f: 1950 } },
      // Chatarra metálica: campana FM disonante, el eco la lanza de lado a lado
      { play: 'hit', min: 1, pat: '..x.....x...x...', prob: 0.5, dly: 0.45, wide: 0.5, rev: 0.25,
        v: { wave: 'square', f: 2300, fm: [1.73, 4.5, 0.12], crush: 7, flt: ['highpass', 3800], d: 0.22, vol: 0.05 } },
      // BAJO REESE CON WOBBLE LENTO: saturado, cuantificado y con el filtro barriendo al
      // ritmo de las negras. Suena a maquinaria pesada, no a una onda de consola.
      { play: 'root', oct: -1, accentUp: true, pat: 'XxxoxxoxXxoxxXox', len: 1, duck: true,
        v: { wave: 'sawtooth', uni: [2, 26], drive: 6, crush: 10, flt: ['lowpass', 1100, 230, 0.1, 6], fltLfo: [2.333, 1500], d: 0.14, s: 0.3, r: 0.04, vol: 0.115 } },
      // Dron grave y oscuro, ancho como una sala de máquinas
      { play: 'chord', oct: 0, pat: 'x...............', len: 16, rev: 0.5, wide: 0.5, duck: true,
        v: { wave: 'sawtooth', uni: [4, 26], spread: 0.95, flt: ['lowpass', 380, 1100, 5, 2.8], fltLfo: [0.09, 520], a: 0.5, d: 1, s: 0.8, r: 0.8, vol: 0.05 } },
      // Golpes de acorde metálicos y cuantificados (oleada)
      { play: 'chord', min: 1, oct: 1, pat: '..X....x..x.....', len: 1, rev: 0.45, wide: 0.4, duck: true,
        v: { wave: 'square', uni: [2, 13], spread: 0.7, drive: 4, crush: 8, flt: ['bandpass', 2400, 800, 0.12, 3], d: 0.16, vol: 0.07 } },
      // Sirena: ahora cae desde arriba hasta la nota y con el filtro muy resonante
      { play: 'seq', min: 1, oct: 2, seq: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1], pat: 'x.......x.......', len: 7, every: 2, at: 1, rev: 0.5, wide: 0.5, duck: true,
        v: { wave: 'sawtooth', uni: [2, 16], spread: 0.8, gl: -2.5, glt: 0.3, vib: [6, 25], flt: ['lowpass', 2600, 1200, 0.5, 5], a: 0.08, d: 0.3, s: 0.8, r: 0.2, vol: 0.04, air: [0.01, 6000] } },
      // Glitches: ruido cuantificado, como un canal de datos roto
      { play: 'hit', min: 2, pat: 'x.x.xx.x', prob: 0.35, wide: 0.55, v: { wave: 'noise', crush: 4, flt: ['bandpass', 5200, 1400, 0.05, 8], d: 0.05, vol: 0.085 } },
      // Melodía amenazante: FM metálico con filo digital
      { play: 'mel', min: 2, oct: 0, rev: 0.4, dly: 0.3, wide: 0.4, duck: true,
        mel: `24 _ 25 _ 24 _ 22 _ 24 _ _ _ 31 _ 30 _
              29 _ _ _ 25 _ _ _ 24 _ 22 _ 20 _ _ _
              24 _ 25 _ 27 _ 25 _ 24 _ _ _ 36 _ 35 _
              34 _ 31 _ 29 _ 25 _ 24 _ _ _ . . . .`,
        v: { wave: 'sine', fm: [3.01, 4.4, 0.32], drive: 2, crush: 12, gl: 1.2, glt: 0.06, vib: [7, 10], flt: ['lowpass', 2800, 1500, 0.4, 3], a: 0.01, d: 0.25, s: 0.6, r: 0.12, vol: 0.08 } },
      // CAÍDA antes de cada frase: el barrido va hacia abajo, como algo que se desploma
      { play: 'hit', every: 8, at: 7, pat: 'x' + '.'.repeat(15), rev: 0.5, dly: 0.25, wide: 0.6,
        v: { wave: 'noise', flt: ['bandpass', 8000, 260, 1.6, 2.6], a: 0.06, d: 1.6, vol: 0.075 } },
      // IMPACTO metálico al caer
      { play: 'hit', every: 8, at: 0, pat: 'x' + '.'.repeat(15), rev: 0.55, wide: 0.45,
        v: { wave: 'square', f: 140, f2: 48, pt: 0.4, fm: [1.97, 3, 0.25], drive: 3, d: 1, vol: 0.2 } },
    ],
  },

  // ═══ BLITZ · Contrarreloj ═════════════════════════════════════════════════════
  blitz: {
    bpm: 168,
    key: 45, // La
    // A · E/G# · F#m · D
    prog: [[0, 4, 7, 11], [-5, -1, 2, 7], [-3, 0, 4, 9], [5, 9, 12, 16]],
    delay: 0.75,
    pump: { pat: 'x.........x.....x.........xx....', depth: 0.35, rel: 2 },
    layers: [
      { play: 'hit', pat: 'x.........x.....x.........xx....', v: { ...KICK, f: 180 } },
      { play: 'hit', pat: 'x.........x.....x.........xx....', v: CLICK },
      { play: 'hit', pat: '....x.......x.......x.......x..o', rev: 0.25, v: { ...SNARE_N, flt: ['bandpass', 2500, 1200, 0.18, 0.9] } },
      { play: 'hit', pat: '....x.......x...', rev: 0.25, wide: 0.45, v: SNARE_AIR },
      { play: 'hit', pat: '....x.......x...', v: { ...SNARE_T, f: 260 } },
      { play: 'hit', pat: 'xoxoxoxoxoxoxoxo', v: HAT },
      { play: 'hit', min: 1, pat: '..x...x...x...x.', wide: 0.35, v: HAT_OPEN },
      { play: 'hit', min: 1, pat: '.x.x.x.x.x.x.x.x', wide: 0.55, v: SHAKER },
      { play: 'hit', min: 1, pat: '..x..x..x..x..x.', wide: 0.5, v: RIM },
      { play: 'hit', min: 2, pat: 'x..x..x..x..x...', wide: 0.4, rev: 0.2, v: RIDE_METAL },
      // Bajo reese con wobble rápido (al ritmo de las corcheas de 168)
      { play: 'root', oct: -1, pat: 'x.......x...x...', len: 6, duck: true,
        v: { wave: 'sawtooth', uni: [3, 20], drive: 1.8, crush: 18, flt: ['lowpass', 620, 420, 0.4, 5], fltLfo: [5.6, 1400], a: 0.01, d: 0.3, s: 0.8, r: 0.08, vol: 0.12 } },
      // Pluck resonante a toda velocidad
      { play: 'arp', oct: 2, order: 'updown', pat: 'xxxxxxxxxxxxxxxx', span: true, dly: 0.35, wide: 0.45, duck: true,
        v: { wave: 'sawtooth', uni: [2, 10], spread: 0.85, crush: 14, flt: ['lowpass', 5600, 700, 0.05, 8], d: 0.09, vol: 0.036 } },
      // Contra-arpegio: campanitas FM en vez de triángulo plano
      { play: 'arp', min: 1, oct: 3, order: 'up', shift: 2, pat: 'x..x..x..x..x.x.', dly: 0.3, rev: 0.2, wide: 0.5, duck: true,
        v: { wave: 'sine', fm: [2.01, 2.2, 0.12], d: 0.17, vol: 0.05, air: [0.01, 9000] } },
      // Melodía heroica: FM brillante que entra deslizándose
      { play: 'mel', min: 2, rev: 0.35, dly: 0.3, wide: 0.45, duck: true,
        mel: `28 _ 31 _ 36 _ 35 _ 33 _ 31 _ 28 _ 31 _
              35 _ _ _ 31 _ 28 _ 26 _ _ _ 28 _ 31 _
              33 _ _ _ 31 _ 28 _ 24 _ _ _ 28 _ 33 _
              29 _ 33 _ 36 _ 33 _ 31 _ _ _ 28 _ 26 _`,
        v: { wave: 'sine', fm: [2.01, 2.8, 0.22], gl: 0.7, glt: 0.04, vib: [6, 10], flt: ['lowpass', 4200, 2600, 0.4, 2.2], a: 0.01, d: 0.2, s: 0.6, r: 0.1, vol: 0.062, air: [0.007, 8400] } },
      // Barrido de subida antes de cada frase
      { play: 'hit', every: 8, at: 7, pat: 'x' + '.'.repeat(31), rev: 0.4, dly: 0.2, wide: 0.6,
        v: { wave: 'noise', flt: ['bandpass', 420, 10000, 1.35, 2.4], a: 1.32, d: 0.18, vol: 0.08 } },
      { play: 'hit', every: 8, at: 0, pat: 'x' + '.'.repeat(31), rev: 0.5, wide: 0.35,
        v: { wave: 'sine', f: 105, f2: 38, pt: 0.4, d: 0.9, vol: 0.22 } },
      // Tic-tac de reloj: últimos 15 s
      { play: 'hit', min: 3, pat: 'X...x...X...x...', wide: 0.4, v: { wave: 'sine', f: 1900, fm: [2.3, 1.5, 0.03], d: 0.05, vol: 0.08 } },
      { play: 'hit', min: 3, pat: '..............x.', wide: 0.5, v: { wave: 'noise', flt: ['bandpass', 600, 5200, 0.25, 2], a: 0.2, d: 0.1, vol: 0.06 } },
    ],
  },
};
