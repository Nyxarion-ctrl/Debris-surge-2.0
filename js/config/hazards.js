// Catálogo de peligros con varios diseños: basura TÓXICA (8) y METEOROS (8).
// Solo datos: el arte vive en js/game/art/toxic.js y js/game/art/meteor.js.
//
// GRUPOS (primera tirada en entities.js, frente al debris recolectable):
//  · weight  peso del grupo · minWave oleada mínima · flags del comportamiento
// DISEÑOS (dentro del grupo):
//  · r tamaño en unidades de mundo · pts al expulsarlo · w peso relativo (los grandes salen menos)
//  · speed (meteoros) multiplicador de la velocidad balística: los pequeños van más rápido
//  · tail  (meteoros) color de la estela de entrada
//  · anim  igual que en js/config/debris.js, más:
//      puff [[x, y, ángulo, color, hz, tamaño], …] fuga de gas que sale y se disipa

export const HAZARD_GROUPS = {
  toxic: { weight: 7, minWave: 3, color: '#a3e635', hazard: true },
  meteor: { weight: 5, minWave: 4, color: '#fb923c', hazard: true, ballistic: true },
};

export const HAZARD_DESIGNS = [
  // ─── TÓXICO · residuos peligrosos de estaciones y naves de 2041 ─────────────
  { id: 't_biobag', group: 'toxic', r: 0.014, vs: 1.05, pts: 26, w: 1, anim: { spin: [0.3, 0.6], puff: [[0.78, 0.45, 0.45, '#b6c27a', 0.55, 0.28]] } },
  { id: 't_canister', group: 'toxic', r: 0.015, vs: 1.18, pts: 29, w: 1.1, anim: { spin: [0.5, 1], puff: [[0.97, 0.36, 0.35, '#d8dcc0', 0.9, 0.3]] } },
  { id: 't_drum', group: 'toxic', r: 0.016, pts: 28, w: 1.2, anim: { spin: [0.3, 0.7], puff: [[0.67, 0.4, 0.2, '#a3b15a', 0.6, 0.3]] } },
  { id: 't_nano', group: 'toxic', r: 0.017, pts: 32, w: 0.7, anim: { spin: [0.2, 0.5], pulse: ['#84cc16', 0.7, 0.3, 0.45], lights: [[-0.58, -0.2, '#f87171', 1.4, 0, 0.1], [-0.58, 0.2, '#f87171', 1.4, 0.5, 0.1], [0.62, -0.5, '#d9f99d', 1.7, 0.2, 0.09], [0.77, -0.28, '#d9f99d', 1.3, 0.6, 0.08]], puff: [[0.45, -0.35, -0.6, '#8fae4a', 0.5, 0.38]], drip: [[0.62, 0.42, 0.9, '#a3c94a', 0.55, 0.07]] } },
  { id: 't_coolant', group: 'toxic', r: 0.018, pts: 31, w: 0.9, anim: { spin: [0.2, 0.45], lights: [[0.33, -0.36, '#d9f99d', 0.9, 0, 0.16], [-0.5, 0.45, '#f0fdfa', 1.2, 0.4, 0.1]], puff: [[0.45, -0.85, -1.3, '#a7d8c8', 0.7, 0.34], [0.55, -0.45, -0.5, '#c6e8d5', 0.5, 0.26]], drip: [[0.3, 0.05, 1.6, '#bbf7d0', 0.45, 0.06]] } },
  { id: 't_sludge', group: 'toxic', r: 0.019, pts: 30, w: 0.9, anim: { spin: [0.15, 0.4], lights: [[-0.3, -0.25, '#bef264', 0.35, 0, 0.32], [0.35, 0.2, '#a3e635', 0.3, 0.45, 0.28], [-0.1, 0.45, '#d9f99d', 0.4, 0.75, 0.22]] } },
  { id: 't_rtg', group: 'toxic', r: 0.02, pts: 35, w: 0.6, anim: { spin: [0.25, 0.5], pulse: ['#ea580c', 0.5, 0.35, 0.6], flick: [0, 0.38, '#fdba74', 0.16] } },
  { id: 't_rod', group: 'toxic', r: 0.021, pts: 36, w: 0.55, anim: { spin: [0.15, 0.35], pulse: ['#38bdf8', 0.55, 0.35, 0.85], lights: [[0.58, -0.78, '#bae6fd', 0.9, 0, 0.17], [0.77, -0.47, '#bae6fd', 0.8, 0.35, 0.18], [0.95, -0.16, '#bae6fd', 0.7, 0.7, 0.16]], flick: [0.08, -0.04, '#7dd3fc', 0.3] } },

  // ─── METEOROS · rocas de entrada balística (apuntan al planeta) ─────────────
  { id: 'h_pebble', group: 'meteor', r: 0.013, vs: 1.46, pts: 30, w: 1.3, speed: 1.35, tail: '#fdba74', anim: { spin: [1.2, 2.2] } },
  { id: 'h_iron', group: 'meteor', r: 0.017, pts: 38, w: 1, speed: 1.15, tail: '#fcd34d', anim: { spin: [0.6, 1.1] } },
  { id: 'h_pallasite', group: 'meteor', r: 0.019, pts: 42, w: 0.7, speed: 1.05, tail: '#fde68a', anim: { spin: [0.5, 1], lights: [[0.25, -0.2, '#d6d378', 0.6, 0, 0.12], [-0.3, 0.3, '#c4c06a', 0.5, 0.5, 0.1]] } },
  { id: 'h_carbon', group: 'meteor', r: 0.02, pts: 35, w: 1.1, speed: 1.05, tail: '#fb923c', anim: { spin: [0.4, 0.9] } },
  { id: 'h_comet', group: 'meteor', r: 0.021, pts: 38, w: 0.9, speed: 1.1, tail: '#7dd3fc', anim: { spin: [0.4, 0.8], puff: [[-0.55, -0.5, -2.3, '#e0f2fe', 0.8, 0.4], [0.6, -0.4, -0.6, '#bae6fd', 0.6, 0.3]], sweep: ['#e0f2fe', 0.35] } },
  { id: 'h_magma', group: 'meteor', r: 0.024, pts: 40, w: 1, speed: 1, tail: '#f97316', anim: { spin: [0.4, 0.8], pulse: ['#ea580c', 0.35, 0.2, 0.75], lights: [[-0.3, 0.28, '#fdba74', 0.45, 0, 0.3], [0.36, -0.3, '#fdba74', 0.38, 0.5, 0.25]], drip: [[0.95, 0.05, 0.1, '#fb923c', 0.7, 0.09]] } },
  { id: 'h_binary', group: 'meteor', r: 0.026, pts: 45, w: 0.6, speed: 0.9, tail: '#fb923c', anim: { spin: [0.25, 0.5] } },
  { id: 'h_bolide', group: 'meteor', r: 0.031, pts: 50, w: 0.45, speed: 0.82, tail: '#f97316', anim: { spin: [0.15, 0.35], pulse: ['#f97316', 0.9, 0.45, 0.9], flick: [0, 0, '#ffedd5', 0.42], lights: [[-0.45, -0.35, '#fb923c', 0.7, 0, 0.22], [0.5, 0.3, '#fb923c', 0.6, 0.33, 0.22], [-0.2, 0.55, '#fdba74', 0.8, 0.66, 0.18]] } },
];

// METEOROS ESPECIALES: roca propia de cada habilidad (js/game/art/meteor.js). Solo cambia el
// cuerpo y la estela: tamaño, masa, puntos y velocidad siguen siendo los de la roca en la que
// salió (base). chunk: cada uno de los tres trozos en que se parte el divisor
//  · on: roca de muestra en el manual
export const SPECIAL_ROCKS = {
  volatile: { id: 'h_volatile', tail: '#ef4444', on: 'h_magma' },
  shrapnel: { id: 'h_shrapnel', tail: '#fcd34d', on: 'h_iron' },
  splitter: { id: 'h_splitter', tail: '#fb923c', on: 'h_pebble' },
  energy: { id: 'h_energy', tail: '#67e8f9', on: 'h_comet' },
  chunk: { id: 'h_chunk', tail: '#fdba74', on: 'h_pebble' },
};

// Masa: los peligros pesan más que la chatarra del mismo tamaño
export const hazardMass = (d) => 0.7 + d.r * 40;
