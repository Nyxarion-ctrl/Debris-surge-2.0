// Catálogo de debris recolectable: 6 categorías y 51 diseños.
// Solo datos: el arte vive en js/game/art/ y las animaciones se describen aquí (anim).
//
// CONTROL DE SALIDA (para no regalar puntos altos):
//  · share   [al estrenarse, desde la oleada MIX_FULL]: probabilidad dentro del debris
//            recolectable. Pasa de una a otra poco a poco (shareAt): cuanto más lejos se
//            llega, menos chatarra común y más piezas valiosas, sin poner más en pantalla
//  · minWave oleada en la que se estrena. Una novedad cada vez, repartidas: 3 militar ·
//            5 especial · 8 ancestral · 11 legendario (los peligros: balance.js → waves.plan)
//  · cap     máximo de piezas de esa categoría a la vez en pantalla
//  · cooldown segundos sin volver a salir después de aparecer una (solo raras)
//  · debut   se adelanta la primera vez que se desbloquea, para que se vea pronto
//  · dentro de cada categoría, w = peso relativo del diseño (los grandes salen menos)
//  · nunca sale el mismo diseño dos veces seguidas dentro de su categoría
//
// Tamaño r en unidades de mundo (1 u = lado corto de la pantalla). Puntos = absorber;
// expulsar multiplica por BALANCE.score.expelMul.
//
// anim (todas opcionales, coordenadas en radios del objeto):
//  spin   [min, max] rad/s de giro propio
//  lights [[x, y, color, hz, fase, tamaño], …] luces que parpadean
//  pulse  [color, hz, amplitud, tamaño] halo que late en el centro
//  flick  [x, y, color, tamaño] llama o chispa que titila sin ritmo fijo
//  sweep  [color, hz] destello que barre la pieza (vidrio, metal pulido)
//  glint  [x, y, color, hz] destello de metal al girar: una estrella breve en ese punto
//  live   vida propia ya horneada en una tira (art/live.js): 1 orden, sea lo que sea
//
// mat (opcional): material con el que se rompe, si no es el de su categoría (art/blasts.js)

export const CATEGORIES = {
  normal: { name: 'Normal', color: '#cbd5e1', share: [0.58, 0.26], minWave: 1, cap: 99, cooldown: 0 },
  satellite: { name: 'Satélite', color: '#fb923c', share: [0.32, 0.22], minWave: 1, cap: 99, cooldown: 0 },
  military: { debut: true, name: 'Militar', color: '#60a5fa', share: [0.12, 0.25], minWave: 3, cap: 6, cooldown: 0 },
  special: { debut: true, name: 'Especial', color: '#22d3ee', share: [0.07, 0.17], minWave: 5, cap: 3, cooldown: 3 },
  ancient: { debut: true, name: 'Ancestral', color: '#c084fc', share: [0.03, 0.08], minWave: 8, cap: 2, cooldown: 10 },
  legendary: { name: 'Legendario', color: '#fbbf24', share: [0.01, 0.03], minWave: 11, cap: 1, cooldown: 35 },
  // rarezas: basura insólita (guante, inodoro, patito…), muy poco frecuente y con su rótulo
  oddity: { name: 'Rareza', color: '#f472b6', share: [0.012, 0.016], minWave: 3, cap: 1, cooldown: 45 },
};

// Oleada en la que cada categoría llega a su reparto final
export const MIX_FULL = 30;
export const shareAt = (c, n) => c.share[0] + (c.share[1] - c.share[0]) * Math.min(1, Math.max(0, n - c.minWave) / (MIX_FULL - c.minWave));

// Debut (categorías con debut: true): al desbloquearse, cada tirada tiene esta
// probabilidad de forzarla hasta que salga una vez. El legendario no tiene debut:
// sigue siendo pura suerte.
export const DEBUT_CHANCE = 0.35;

// Peso total que ocupa el debris recolectable frente a peligros y power-ups (entities.js)
export const COLLECTIBLE_WEIGHT = 83;

export const DESIGNS = [
  // ─── NORMAL · chatarra estructural común (titanio, carbono, cerámica) ─────
  { id: 'n_cable', cat: 'normal', r: 0.009, vs: 1.75, pts: 8, w: 1.3, anim: { spin: [0.8, 1.6], glint: [-0.1, -0.7, '#ffffff', 0.35] } },
  { id: 'n_bracket', cat: 'normal', r: 0.0095, vs: 1.61, pts: 9, w: 1.25, anim: { spin: [1, 2], glint: [-0.7, -0.8, '#ffffff', 0.4] } },
  { id: 'n_shard', cat: 'normal', r: 0.011, vs: 1.62, pts: 10, w: 1.2, anim: { spin: [0.8, 1.8], glint: [-0.4, -0.6, '#dbeafe', 0.35] } },
  { id: 'n_tile', cat: 'normal', r: 0.0115, vs: 1.14, pts: 10, w: 1.1, mat: 'tile', anim: { spin: [0.5, 1.1], glint: [-0.6, -0.65, '#dbeafe', 0.3] } },
  { id: 'n_carbon', cat: 'normal', r: 0.012, vs: 1.11, pts: 11, w: 1, mat: 'fiber', anim: { spin: [0.5, 1.2], glint: [-0.72, -0.4, '#ffffff', 0.3] } },
  { id: 'n_foil', cat: 'normal', r: 0.013, vs: 1.23, pts: 11, w: 0.95, mat: 'foil', anim: { spin: [0.3, 0.8], glint: [0.28, -0.12, '#fff3c4', 0.45] } },
  { id: 'n_strut', cat: 'normal', r: 0.0145, vs: 1.21, pts: 12, w: 0.8, anim: { spin: [0.3, 0.7], glint: [-0.3, -0.35, '#ffffff', 0.3] } },
  { id: 'n_hull', cat: 'normal', r: 0.016, pts: 13, w: 0.7, anim: { spin: [0.15, 0.45], glint: [-0.6, -0.1, '#dbeafe', 0.28] } },
  { id: 'n_valve', cat: 'normal', r: 0.0125, vs: 1.1, pts: 10, w: 1.05, anim: { spin: [0.4, 1], glint: [-0.2, -0.1, '#ffffff', 0.35] } },
  { id: 'n_rail', cat: 'normal', r: 0.012, vs: 1.3, pts: 11, w: 1, anim: { spin: [0.5, 1.1], glint: [0.2, -0.55, '#ffe4c4', 0.3] } },
  { id: 'n_tank', cat: 'normal', r: 0.0135, pts: 11, w: 0.95, mat: 'tank', anim: { spin: [0.25, 0.6], puff: [[0.7, -0.95, -0.6, '#e2e8f0', 0.9, 0.2]] } },
  { id: 'n_hatch', cat: 'normal', r: 0.0145, pts: 12, w: 0.85, anim: { spin: [0.2, 0.5], glint: [-0.3, -0.35, '#ffffff', 0.28] } },

  // ─── SATÉLITE · restos de satélites (ámbar) ──────────────────────────────
  { id: 's_board', cat: 'satellite', r: 0.011, vs: 1.19, pts: 14, w: 1.2, mat: 'circuit', anim: { spin: [0.6, 1.3], lights: [[-0.74, -0.3, '#fbbf24', 1.3, 0, 0.24]] } },
  { id: 's_battery', cat: 'satellite', r: 0.0115, vs: 1.15, pts: 15, w: 1.15, mat: 'battery', anim: { spin: [0.5, 1.1], flick: [0.5, -0.1, '#fb923c', 0.4] } },
  { id: 's_wheel', cat: 'satellite', r: 0.012, vs: 1.11, pts: 16, w: 1.05, mat: 'brass', anim: { spin: [0.4, 0.9], live: 's_wheel' } },
  { id: 's_boom', cat: 'satellite', r: 0.013, vs: 1.59, pts: 16, w: 1, mat: 'brass', anim: { spin: [0.4, 0.9], lights: [[0.22, -0.55, '#fb923c', 1, 0, 0.3]] } },
  { id: 's_ion', cat: 'satellite', r: 0.014, vs: 1.07, pts: 17, w: 0.95, mat: 'ion', anim: { spin: [0.3, 0.7], live: 's_ion' } },
  { id: 's_cubesat', cat: 'satellite', r: 0.0145, pts: 18, w: 0.9, anim: { spin: [0.3, 0.8], lights: [[-0.28, -0.6, '#4ade80', 1.2, 0, 0.26]] } },
  { id: 's_panel', cat: 'satellite', r: 0.016, pts: 19, w: 0.8, anim: { spin: [0.2, 0.6], glint: [-0.4, -0.2, '#dbeafe', 0.4] } },
  { id: 's_mesh', cat: 'satellite', r: 0.0175, vs: 1.2, pts: 20, w: 0.7, mat: 'brass', anim: { spin: [0.15, 0.4], glint: [-0.45, -0.2, '#fff3c4', 0.35] } },
  { id: 's_tracker', cat: 'satellite', r: 0.0125, vs: 1.1, pts: 16, w: 1, mat: 'circuit', anim: { spin: [0.4, 0.9], live: 's_tracker' } },
  { id: 's_dish', cat: 'satellite', r: 0.015, vs: 1.05, pts: 18, w: 0.85, mat: 'brass', anim: { spin: [0.25, 0.6], lights: [[0.08, -0.37, '#fbbf24', 1.1, 0, 0.28]] } },

  // ─── MILITAR · defensa orbital destruida (azul) ──────────────────────────
  { id: 'm_slug', cat: 'military', r: 0.0105, vs: 1.75, pts: 20, w: 1.3, mat: 'beam', anim: { spin: [1.8, 3], live: 'm_slug' } },
  { id: 'm_jammer', cat: 'military', r: 0.0115, vs: 1.21, pts: 22, w: 1.1, mat: 'beam', anim: { spin: [0.4, 0.9], live: 'm_jammer' } },
  { id: 'm_pod', cat: 'military', r: 0.0125, vs: 1.12, pts: 23, w: 1.05, mat: 'beam', anim: { spin: [0.4, 0.9], live: 'm_pod' } },
  { id: 'm_drone', cat: 'military', r: 0.0135, vs: 1.13, pts: 24, w: 1, anim: { spin: [0.3, 0.8], live: 'm_drone' } },
  { id: 'm_missile', cat: 'military', r: 0.0145, vs: 1.29, pts: 25, w: 0.9, mat: 'ordnance', anim: { spin: [0.3, 0.7], live: 'm_missile' } },
  { id: 'm_laser', cat: 'military', r: 0.015, vs: 1.08, pts: 26, w: 0.85, mat: 'beam', anim: { spin: [0.2, 0.5], live: 'm_laser' } },
  { id: 'm_wing', cat: 'military', r: 0.0165, pts: 27, w: 0.8, anim: { spin: [0.15, 0.4], live: 'm_wing' } },
  { id: 'm_armor', cat: 'military', r: 0.017, pts: 28, w: 0.7, anim: { spin: [0.12, 0.35], live: 'm_armor' } },

  // ─── ESPECIAL · tecnología punta dañada (cian) ───────────────────────────
  { id: 'x_qchip', cat: 'special', r: 0.0105, vs: 1.19, pts: 32, w: 1.2, anim: { spin: [0.5, 1.1], pulse: ['#22d3ee', 1.2, 0.4, 0.6] } },
  { id: 'x_crystal', cat: 'special', r: 0.011, vs: 1.41, pts: 34, w: 1.1, anim: { spin: [0.6, 1.4], sweep: ['#cffafe', 0.6], pulse: ['#67e8f9', 0.7, 0.3, 0.85] } },
  { id: 'x_vial', cat: 'special', r: 0.0115, vs: 1.64, pts: 35, w: 1.05, anim: { spin: [0.4, 0.9], pulse: ['#5eead4', 0.8, 0.35, 0.6] } },
  { id: 'x_optic', cat: 'special', r: 0.0125, vs: 1.17, pts: 36, w: 1, anim: { spin: [0.3, 0.7], pulse: ['#a5f3fc', 0.9, 0.45, 0.7] } },
  { id: 'x_node', cat: 'special', r: 0.013, vs: 1.11, pts: 37, w: 0.95, anim: { spin: [0.4, 0.8], lights: [[1, 0, '#22d3ee', 1, 0, 0.2], [-0.5, 0.87, '#22d3ee', 1, 0.33, 0.2], [-0.5, -0.87, '#22d3ee', 1, 0.66, 0.2]], pulse: ['#22d3ee', 0.6, 0.3, 0.55] } },
  { id: 'x_coil', cat: 'special', r: 0.014, vs: 1.12, pts: 38, w: 0.9, anim: { spin: [0.3, 0.7], flick: [0.92, 0.85, '#e0f2fe', 0.35] } },
  { id: 'x_meta', cat: 'special', r: 0.0145, pts: 40, w: 0.8, anim: { spin: [0.25, 0.6], sweep: ['#ffffff', 0.5] } },
  { id: 'x_fusion', cat: 'special', r: 0.0155, pts: 42, w: 0.7, anim: { spin: [0.3, 0.6], pulse: ['#22d3ee', 1.6, 0.5, 0.8], flick: [0.62, 0.05, '#a5f3fc', 0.45] } },

  // ─── ANCESTRAL · reliquias de una civilización perdida (púrpura) ─────────
  { id: 'a_shard', cat: 'ancient', r: 0.0135, vs: 1.13, pts: 48, w: 1.2, anim: { spin: [0.4, 0.9], sweep: ['#f5d0fe', 0.35], pulse: ['#c084fc', 0.5, 0.4, 1] } },
  { id: 'a_relic', cat: 'ancient', r: 0.015, pts: 50, w: 1.1, anim: { spin: [0.15, 0.4], pulse: ['#a855f7', 0.45, 0.5, 1.1] } },
  { id: 'a_mask', cat: 'ancient', r: 0.016, pts: 52, w: 1, anim: { spin: [0.1, 0.3], lights: [[0, -0.05, '#e879f9', 0.3, 0, 0.9]] } },
  { id: 'a_idol', cat: 'ancient', r: 0.017, pts: 55, w: 0.9, anim: { spin: [0.2, 0.4], pulse: ['#c084fc', 0.35, 0.55, 1.2] } },
  { id: 'a_obelisk', cat: 'ancient', r: 0.019, pts: 58, w: 0.8, anim: { spin: [0.1, 0.25], lights: [[0, -0.55, '#d8b4fe', 0.4, 0, 0.45], [0, 0, '#d8b4fe', 0.4, 0.33, 0.45], [0, 0.55, '#d8b4fe', 0.4, 0.66, 0.45]] } },
  { id: 'a_scepter', cat: 'ancient', r: 0.0145, vs: 1.25, pts: 49, w: 1.15, anim: { spin: [0.3, 0.7], lights: [[0.55, -0.55, '#e879f9', 0.5, 0, 0.55]] } },
  { id: 'a_disc', cat: 'ancient', r: 0.016, pts: 53, w: 1, anim: { spin: [0.15, 0.35], lights: [[0, 0, '#e879f9', 0.4, 0, 0.6]] } },
  { id: 'a_urn', cat: 'ancient', r: 0.0165, pts: 54, w: 0.95, anim: { spin: [0.12, 0.3], flick: [0.3, 0.3, '#e879f9', 0.35] } },

  // ─── LEGENDARIO · artefactos únicos (dorado) ─────────────────────────────
  { id: 'l_heart', cat: 'legendary', r: 0.017, pts: 80, w: 1.1, anim: { spin: [0.6, 0.9], pulse: ['#f472b6', 0.8, 0.45, 1.1] } },
  { id: 'l_antimatter', cat: 'legendary', r: 0.0185, pts: 85, w: 1, anim: { spin: [0.15, 0.3], pulse: ['#a855f7', 0.7, 0.5, 1.05], lights: [[0.87, 0, '#a5b4fc', 0.8, 0, 0.25], [-0.87, 0, '#a5b4fc', 0.8, 0.5, 0.25], [0, 0.87, '#a5b4fc', 0.8, 0.25, 0.25], [0, -0.87, '#a5b4fc', 0.8, 0.75, 0.25]] } },
  { id: 'l_magnetar', cat: 'legendary', r: 0.02, pts: 90, w: 0.9, anim: { spin: [0.2, 0.35], pulse: ['#7dd3fc', 1.4, 0.5, 1.1], flick: [0, 0, '#e0f2fe', 0.42], lights: [[0.69, 0.40, '#bae6fd', 0.9, 0.00, 0.2], [0.00, 0.80, '#bae6fd', 0.9, 0.17, 0.2], [-0.69, 0.40, '#bae6fd', 0.9, 0.33, 0.2], [-0.69, -0.40, '#bae6fd', 0.9, 0.50, 0.2], [-0.00, -0.80, '#bae6fd', 0.9, 0.67, 0.2], [0.69, -0.40, '#bae6fd', 0.9, 0.83, 0.2]] } },
  { id: 'l_dyson', cat: 'legendary', r: 0.0185, pts: 86, w: 1, anim: { spin: [0.2, 0.4], pulse: ['#fbbf24', 0.9, 0.5, 0.75], lights: [[-0.84, -0.09, '#7dd3fc', 0.7, 0.00, 0.22], [-0.00, -0.84, '#7dd3fc', 0.7, 0.33, 0.22], [0.84, -0.09, '#7dd3fc', 0.7, 0.67, 0.22]] } },
  { id: 'l_quasar', cat: 'legendary', r: 0.019, pts: 88, w: 0.95, anim: { spin: [0.25, 0.45], pulse: ['#c4b5fd', 1.2, 0.55, 0.7], flick: [0, 0, '#ffffff', 0.3] } },

  // ─── RAREZA · basura espacial insólita (rosa) ────────────────────────────
  { id: 'o_glove', cat: 'oddity', r: 0.015, pts: 60, w: 1, anim: { spin: [0.4, 0.8], sweep: ['#ffffff', 0.4] } },
  { id: 'o_toolbag', cat: 'oddity', r: 0.016, pts: 62, w: 1, anim: { spin: [0.3, 0.6] } },
  { id: 'o_toilet', cat: 'oddity', r: 0.017, pts: 66, w: 0.9, anim: { spin: [0.2, 0.5], lights: [[-0.28, -0.68, '#22d3ee', 1.1, 0, 0.25]] } },
  { id: 'o_duck', cat: 'oddity', r: 0.015, pts: 64, w: 1, anim: { spin: [0.5, 1], sweep: ['#ffffff', 0.5] } },
  { id: 'o_car', cat: 'oddity', r: 0.019, pts: 70, w: 0.8, anim: { spin: [0.15, 0.35], lights: [[0.9, -0.02, '#fef9c3', 0.8, 0, 0.35]] } },
];

// Masa: más grande y más rara → más pesada (atrae más lento con el campo)
export const massOf = (d) => 0.55 + d.r * 40;
