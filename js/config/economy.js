// CHATARRA Y TALLER — datos (la lógica está en game/economy.js; las pantallas, en
// ui/workshop.js y ui/daybrief.js).
//
// Balance (60 días simulados con partidas reales del bot, ≈ 18 de chatarra por partida):
//   · ocasional (5 partidas al día):  ≈ 160 al día; taller completo en ≈ 8 semanas
//   · habitual (12 partidas al día):  ≈ 450 al día; en ≈ 3 semanas
// El taller completo cuesta 7.450 y las estelas 2.100. La primera mejora (40) se compra en
// las primeras 2 o 3 partidas, y con todo al máximo el bot no llega más lejos de forma medible:
// decide la habilidad, no las horas jugadas.
export const RUN_SCRAP = { base: 4, wave: 2, pieces: 8, boss: 10, max: 45, minT: 15 };
export const MISSION_SCRAP = { day: [8, 12, 20], week: 40, dailyBonus: 15, weeklyBonus: 60 };
// Racha: premio de cada día del ciclo de 7 (después vuelve a empezar; faltar un día, también)
export const GIFT = [15, 20, 25, 30, 35, 40, 60];
// Premio al llegar a cada rango (índice de RANKS en config/missions.js)
export const RANK_SCRAP = [0, 40, 60, 80, 100, 130, 160, 200, 250, 300, 400];

// TALLER: mejoras permanentes y pequeñas. Multiplican las mismas claves que las mejoras de la
// partida (modifiers.js); `surge` es la carga inicial de la habilidad y `scrap` la chatarra.
// No cuentan en la Señal del día (igual para todos) ni en el tutorial.
export const SHOP_COST = [40, 110, 240, 420, 680];
export const SHOP = [
  { id: 'field', icon: 'i-orbit', step: 0.02 },
  { id: 'regen', icon: 'i-pulse', step: 0.03 },
  { id: 'armor', icon: 'i-sat', step: 0.06 },
  { id: 'surge', icon: 'i-bolt', step: 0.05 },
  { id: 'scrap', icon: 'i-gear', step: 0.05 },
];

// ESTELAS: solo color (la forma de la estela sigue siendo la de cada nave). rank: no se
// compra, se gana al llegar a ese rango.
export const TRAILS = [
  { id: 'ice', a: '#67e8f9', b: '#e0f2fe', cost: 150 },
  { id: 'emerald', a: '#34d399', b: '#a7f3d0', cost: 150 },
  { id: 'violet', a: '#a78bfa', b: '#f0abfc', cost: 300 },
  { id: 'magma', a: '#f97316', b: '#fde047', cost: 300 },
  { id: 'rose', a: '#fb7185', b: '#f9a8d4', cost: 600 },
  { id: 'gold', a: '#fbbf24', b: '#fff7ed', cost: 600 },
  { id: 'silver', a: '#e2e8f0', b: '#94a3b8', rank: 3 },
  { id: 'aurora', a: '#2dd4bf', b: '#c084fc', rank: 6 },
];
