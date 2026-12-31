// CHATARRA Y TALLER — datos (la lógica está en game/economy.js; las pantallas, en
// ui/workshop.js y ui/daybrief.js).
//
// Balance (carreras simuladas: ≈ 900 de chatarra por hora de juego). El taller completo cuesta
// 16.140 (≈ 18 h) y lo que es solo para lucir, bastante más. La primera mejora (60) llega a la 2.ª o
// 3.ª partida: enseguida hay algo que comprar, y a partir de ahí hay que elegir. Con todo al máximo
// no se llega más lejos de forma medible: decide la habilidad, no las horas jugadas.
export const RUN_SCRAP = { base: 4, wave: 2, pieces: 8, boss: 10, max: 45, minT: 15 };
export const MISSION_SCRAP = { day: [8, 12, 20], week: 40, dailyBonus: 15, weeklyBonus: 60 };
// RACHA: premio de cada día del ciclo de 7. Desde la segunda semana seguida empieza más arriba
// (pasar de 60 a 15 se sentía como un castigo). La primera semana completa regala una estela
// que no se compra. Faltar UN día se perdona una vez cada GRACE_DAYS días; más, vuelve al día 1
export const ACADEMY = { lesson: 8, all: 40 }; // Academia: por lección (una vez) y al completarla
export const GIFT = [15, 20, 25, 30, 35, 40, 60];
export const GIFT_NEXT = [25, 28, 32, 36, 40, 45, 60];
export const GRACE_DAYS = 7;
// Premio al llegar a cada rango (índice de RANKS en config/missions.js)
export const RANK_SCRAP = [0, 40, 60, 80, 100, 130, 160, 200, 250, 300, 400];

// TALLER: mejoras permanentes y pequeñas. Multiplican las mismas claves que las mejoras de la
// partida (modifiers.js); `surge` es la carga inicial de la habilidad y `scrap` la chatarra.
// No cuentan en la Señal del día (igual para todos) ni en el tutorial.
export const SHOP_COST = [60, 180, 400, 750, 1300];
export const SHOP = [
  { id: 'field', icon: 'i-orbit', step: 0.02 },
  { id: 'regen', icon: 'i-pulse', step: 0.03 },
  { id: 'armor', icon: 'i-sat', step: 0.06 },
  { id: 'surge', icon: 'i-bolt', step: 0.05 },
  { id: 'scrap', icon: 'i-gear', step: 0.05 }, // partidas, misiones y racha
  { id: 'cut', icon: 'i-tangle', step: 0.03 }, // trozos que se le arrancan a La Maraña (tangle.js)
];

// ESTELAS: solo color (la forma de la estela sigue siendo la de cada nave). rank: no se
// compra, se gana al llegar a ese rango · streak: se gana con la racha.
export const TRAILS = [
  { id: 'ice', a: '#67e8f9', b: '#e0f2fe', cost: 250 },
  { id: 'emerald', a: '#34d399', b: '#a7f3d0', cost: 250 },
  { id: 'violet', a: '#a78bfa', b: '#f0abfc', cost: 500 },
  { id: 'magma', a: '#f97316', b: '#fde047', cost: 500 },
  { id: 'rose', a: '#fb7185', b: '#f9a8d4', cost: 1000 },
  { id: 'gold', a: '#fbbf24', b: '#fff7ed', cost: 1000 },
  { id: 'streak', a: '#fef08a', b: '#22d3ee', streak: true }, // primera semana seguida
  { id: 'silver', a: '#e2e8f0', b: '#94a3b8', rank: 3 },
  { id: 'aurora', a: '#2dd4bf', b: '#c084fc', rank: 6 },
];

// ─── Para lucir: solo color, no cambian nada del juego ni añaden dibujo ───
// Ninguno usa los colores de los peligros (naranja fuego, lima, rojo) ni el magenta de La Maraña
// ACABADOS: por nave (config/skins.js · FINISHES). El Fundador no se vende aquí
export const FINISH_SHOP = [
  { id: 'grafito', cost: 400 },
  { id: 'cobre', cost: 700 },
  { id: 'hielo', cost: 1100 },
];
// COLOR DEL PULSO: sirve para todas las naves; la forma de la onda sigue siendo la de cada una
export const PULSES = [
  { id: 'mint', c: '#5eead4', cost: 300 },
  { id: 'sky', c: '#7dd3fc', cost: 300 },
  { id: 'violet', c: '#a78bfa', cost: 500 },
  { id: 'sun', c: '#fde047', cost: 700 },
  { id: 'star', c: '#ffffff', cost: 900 },
];
// VUELO DE PRUEBA: una partida con una nave bloqueada (la primera de cada una es gratis)
export const TRIAL_COST = 100;
