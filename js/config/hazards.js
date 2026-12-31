// Catálogo de peligros con varios diseños: basura TÓXICA (8) y METEOROS (8).
// Solo datos: el arte vive en js/game/art/toxic.js y js/game/art/meteor.js.
//
// GRUPOS (primera tirada en entities.js, frente al debris recolectable):
//  · weight  peso del grupo · minWave oleada mínima · flags del comportamiento
// DISEÑOS (dentro del grupo):
//  · size radio con el que se ve y choca · r tamaño de diseño, del que sale la masa · pts al expulsarlo · w peso relativo (los grandes salen menos)
//  · speed (meteoros) multiplicador de la velocidad balística: los pequeños van más rápido
//  · tail  (meteoros) color de la estela de entrada
//  · anim  igual que en js/config/debris.js, más:
//      puff [[x, y, ángulo, color, hz, tamaño], …] fuga de gas que sale y se disipa
//      live  id de su tira horneada (js/game/art/live.js): todo lo que se mueve en una sola imagen

export const HAZARD_GROUPS = {
  toxic: { weight: 7, minWave: 3, color: '#a3e635', hazard: true },
  meteor: { weight: 5, minWave: 4, color: '#fb923c', hazard: true, ballistic: true },
};

export const HAZARD_DESIGNS = [
  // ─── TÓXICO · residuos de 2189: contenciones rotas con el producto aún vivo ─────────────
  { id: 't_biobag', group: 'toxic', r: 0.014, size: 0.0195, pts: 26, w: 1, anim: { spin: [0.3, 0.6], live: 't_biobag' } },
  { id: 't_canister', group: 'toxic', r: 0.015, size: 0.021, pts: 29, w: 1.1, anim: { spin: [0.5, 1], live: 't_canister' } },
  { id: 't_drum', group: 'toxic', r: 0.016, size: 0.0225, pts: 28, w: 1.2, anim: { spin: [0.3, 0.7], live: 't_drum' } },
  { id: 't_nano', group: 'toxic', r: 0.017, size: 0.022, pts: 32, w: 0.7, anim: { spin: [0.2, 0.5], live: 't_nano' } },
  { id: 't_coolant', group: 'toxic', r: 0.018, size: 0.0245, pts: 31, w: 0.9, anim: { spin: [0.2, 0.45], live: 't_coolant' } },
  { id: 't_sludge', group: 'toxic', r: 0.019, size: 0.025, pts: 30, w: 0.9, anim: { spin: [0.15, 0.4], live: 't_sludge' } },
  { id: 't_rtg', group: 'toxic', r: 0.02, size: 0.0255, pts: 35, w: 0.6, anim: { spin: [0.25, 0.5], live: 't_rtg' } },
  { id: 't_rod', group: 'toxic', r: 0.021, size: 0.028, pts: 36, w: 0.55, anim: { spin: [0.15, 0.35], live: 't_rod' } },

  // ─── METEOROS · rocas de entrada balística (apuntan al planeta) ─────────────
  { id: 'h_pebble', group: 'meteor', r: 0.013, size: 0.0215, pts: 30, w: 1.3, speed: 1.35, tail: '#fdba74', anim: { spin: [1.2, 2.2], live: 'h_pebble' } },
  { id: 'h_iron', group: 'meteor', r: 0.017, size: 0.0225, pts: 38, w: 1, speed: 1.15, tail: '#fcd34d', anim: { spin: [0.6, 1.1], live: 'h_iron' } },
  { id: 'h_pallasite', group: 'meteor', r: 0.019, size: 0.025, pts: 42, w: 0.7, speed: 1.05, tail: '#fde68a', anim: { spin: [0.5, 1], live: 'h_pallasite' } },
  { id: 'h_carbon', group: 'meteor', r: 0.02, size: 0.0265, pts: 35, w: 1.1, speed: 1.05, tail: '#fb923c', anim: { spin: [0.4, 0.9], live: 'h_carbon' } },
  { id: 'h_comet', group: 'meteor', r: 0.021, size: 0.0275, pts: 38, w: 0.9, speed: 1.1, tail: '#7dd3fc', anim: { spin: [0.4, 0.8], live: 'h_comet' } },
  { id: 'h_magma', group: 'meteor', r: 0.024, size: 0.03, pts: 40, w: 1, speed: 1, tail: '#f97316', anim: { spin: [0.4, 0.8], live: 'h_magma' } },
  { id: 'h_binary', group: 'meteor', r: 0.026, size: 0.033, pts: 45, w: 0.6, speed: 0.9, tail: '#fb923c', anim: { spin: [0.25, 0.5], live: 'h_binary' } },
  { id: 'h_bolide', group: 'meteor', r: 0.031, size: 0.037, pts: 50, w: 0.45, speed: 0.82, tail: '#f97316', anim: { spin: [0.15, 0.35], live: 'h_bolide' } },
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
