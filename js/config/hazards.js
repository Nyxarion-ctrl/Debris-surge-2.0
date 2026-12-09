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
  { id: 't_biobag', group: 'toxic', r: 0.014, vs: 1.05, pts: 105, w: 1, anim: { spin: [0.3, 0.6], pulse: ['#a3e635', 0.35, 0.4, 0.9], puff: [[0.81, 0.43, 0.45, '#bef264', 0.55, 0.3]] } },
  { id: 't_canister', group: 'toxic', r: 0.015, vs: 1.18, pts: 115, w: 1.1, anim: { spin: [0.5, 1], lights: [[-0.49, -0.52, '#ef4444', 1.2, 0, 0.16]], puff: [[0.97, 0.36, 0.35, '#d9f99d', 0.9, 0.32]] } },
  { id: 't_drum', group: 'toxic', r: 0.016, pts: 110, w: 1.2, anim: { spin: [0.3, 0.7], puff: [[0.7, 0.18, -0.05, '#bef264', 0.6, 0.34]] } },
  { id: 't_nano', group: 'toxic', r: 0.017, pts: 130, w: 0.7, anim: { spin: [0.2, 0.5], lights: [[0.7, -0.45, '#d9f99d', 1.6, 0, 0.1], [0.85, -0.2, '#d9f99d', 1.3, 0.4, 0.09], [0.62, -0.7, '#ecfccb', 1.9, 0.7, 0.08], [0.95, -0.55, '#d9f99d', 1.1, 0.2, 0.08]], puff: [[0.45, -0.35, -0.6, '#a3b18a', 0.45, 0.4]] } },
  { id: 't_coolant', group: 'toxic', r: 0.018, pts: 125, w: 0.9, anim: { spin: [0.2, 0.45], puff: [[0.42, -0.58, -0.95, '#99f6e4', 0.7, 0.36], [0.5, -0.5, -0.6, '#ccfbf1', 0.5, 0.26]] } },
  { id: 't_sludge', group: 'toxic', r: 0.019, pts: 120, w: 0.9, anim: { spin: [0.15, 0.4], lights: [[-0.3, -0.25, '#bef264', 0.35, 0, 0.32], [0.35, 0.2, '#a3e635', 0.3, 0.45, 0.28], [-0.1, 0.45, '#d9f99d', 0.4, 0.75, 0.22]] } },
  { id: 't_rtg', group: 'toxic', r: 0.02, pts: 140, w: 0.6, anim: { spin: [0.25, 0.5], pulse: ['#facc15', 0.6, 0.5, 0.75], flick: [0, 0, '#fef08a', 0.32] } },
  { id: 't_rod', group: 'toxic', r: 0.021, pts: 145, w: 0.55, anim: { spin: [0.15, 0.35], pulse: ['#2dd4bf', 0.5, 0.45, 0.8], lights: [[0.78, -0.5, '#5eead4', 0.7, 0, 0.3], [-0.78, 0.5, '#5eead4', 0.7, 0.5, 0.3]], sweep: ['#99f6e4', 0.3] } },

  // ─── METEOROS · rocas de entrada balística (apuntan al planeta) ─────────────
  { id: 'h_pebble', group: 'meteor', r: 0.013, vs: 1.46, pts: 120, w: 1.3, speed: 1.35, tail: '#fdba74', anim: { spin: [1.5, 2.6], flick: [-0.6, 0, '#fed7aa', 0.35] } },
  { id: 'h_iron', group: 'meteor', r: 0.017, pts: 150, w: 1, speed: 1.15, tail: '#fcd34d', anim: { spin: [0.8, 1.4], sweep: ['#fef3c7', 0.5] } },
  { id: 'h_pallasite', group: 'meteor', r: 0.019, pts: 170, w: 0.7, speed: 1.05, tail: '#fde68a', anim: { spin: [0.6, 1.1], sweep: ['#ecfccb', 0.45], lights: [[0.25, -0.2, '#d9f99d', 0.8, 0, 0.18], [-0.3, 0.3, '#fde68a', 0.7, 0.5, 0.16]] } },
  { id: 'h_carbon', group: 'meteor', r: 0.02, pts: 140, w: 1.1, speed: 1.05, tail: '#fb923c', anim: { spin: [0.5, 1], lights: [[-0.35, -0.3, '#fdba74', 0.5, 0, 0.18], [0.3, 0.35, '#fdba74', 0.45, 0.5, 0.16]] } },
  { id: 'h_comet', group: 'meteor', r: 0.021, pts: 150, w: 0.9, speed: 1.1, tail: '#7dd3fc', anim: { spin: [0.4, 0.8], puff: [[-0.55, -0.5, -2.3, '#e0f2fe', 0.8, 0.4], [0.6, -0.4, -0.6, '#bae6fd', 0.6, 0.3]], sweep: ['#e0f2fe', 0.35] } },
  { id: 'h_magma', group: 'meteor', r: 0.024, pts: 160, w: 1, speed: 1, tail: '#f97316', anim: { spin: [0.4, 0.8], flick: [0.1, 0.05, '#fdba74', 0.4], lights: [[-0.35, 0.3, '#fb923c', 0.6, 0, 0.24], [0.4, -0.35, '#fb923c', 0.5, 0.5, 0.22]] } },
  { id: 'h_binary', group: 'meteor', r: 0.026, pts: 180, w: 0.6, speed: 0.9, tail: '#fb923c', anim: { spin: [0.3, 0.6], flick: [0, 0, '#fed7aa', 0.3], lights: [[0.5, -0.1, '#fdba74', 0.5, 0, 0.2]] } },
  { id: 'h_bolide', group: 'meteor', r: 0.031, pts: 200, w: 0.45, speed: 0.82, tail: '#f97316', anim: { spin: [0.15, 0.35], pulse: ['#f97316', 0.9, 0.45, 0.9], flick: [0, 0, '#ffedd5', 0.42], lights: [[-0.45, -0.35, '#fb923c', 0.7, 0, 0.22], [0.5, 0.3, '#fb923c', 0.6, 0.33, 0.22], [-0.2, 0.55, '#fdba74', 0.8, 0.66, 0.18]] } },
];

// Masa: los peligros pesan más que la chatarra del mismo tamaño
export const hazardMass = (d) => 0.7 + d.r * 40;
