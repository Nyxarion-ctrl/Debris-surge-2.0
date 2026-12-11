// Parámetros ajustables del juego en un solo lugar.
// Unidades de mundo: 1 u = min(ancho, alto) de la pantalla. Origen = centro del planeta.
export const BALANCE = Object.freeze({
  // dprUltra: nitidez extra en pantallas muy densas (celulares/tablets de gama alta, 4K)
  view: { dprUltra: 2.75, dprHigh: 2, dprLow: 1.25, dtMax: 1 / 20 },

  geo: { planetR: 0.075, ringIn: 0.15, ringOut: 0.32, escape: 0.46 },

  orbit: {
    speed: 0.16,        // velocidad tangencial en ringIn (u/s)
    grip: 2.2,          // rapidez con que el anillo "atrapa" la trayectoria
    decay: 0.012,       // caída radial hacia el planeta (u/s, dividida por √masa)
    gravity: 0.09,      // tirón hacia dentro fuera del anillo o tras un empuje
    pushFree: 1.1,      // s de vuelo libre tras un empuje
    capacity: 14,       // masa en el anillo que equivale a 100 % de saturación
    overloadGrace: 2.5, // s al 100 % antes de perder una vida
  },

  sat: { r: 0.022, follow: 16, keySpeed: 0.75, touchGain: 1.25, invuln: 1.6, edge: 0.03 },
  field: { r: 0.1, pull: 1.8 },
  pulse: { r: 0.21, force: 0.6, cost: 0.34, regen: 0.26, cooldown: 0.22 },

  combo: { window: 2.4, step: 5, multStep: 0.5, multMax: 6, expelGain: 2 },
  // Hitos de combo (x5…x25; después cada 25 repite el nivel máximo)
  milestones: [5, 10, 15, 20, 25],
  // Medidor SURGE: se llena jugando bien y dispara la habilidad de la nave
  surge: { absorb: 0.022, expel: 0.055, carom: 0.04, decay: 0.03 },
  score: { expelMul: 2, chainBonus: 0.5, cleanBonus: 400 },

  spawn: { speed: 0.26, speedJitter: 0.08, tangential: 0.12, meteorSpeed: 0.3 },
  waves: {
    calmDur: 4, calmInterval: 1.8, surgeInterval: 0.65,
    surgeBase: 8, surgeGrow: 3, clearTimeout: 10,
    intervalFloor: 0.22, ramp: 0.07,
  },
  unstable: { fuse: 7, r: 0.2, force: 0.5 },

  limits: {
    // El tope de piezas es el MISMO en todas las calidades: es parte de la partida (antes la
    // calidad Ligera dejaba menos piezas en pantalla y cambiaba la dificultad). La calidad
    // solo cambia lo visual: partículas, nitidez, efectos ambientales y animaciones secundarias.
    ultra: { debris: 70, particles: 560 },
    high: { debris: 70, particles: 420 },
    low: { debris: 70, particles: 160 },
  },
  ambient: 10, // debris decorativo en el menú

  modes: {
    normal: { lives: 3, spawnMul: 1, hazardMul: 1, time: 0 },
    caos: { lives: 3, spawnMul: 1.45, hazardMul: 2, time: 0 },
    blitz: { lives: 0, spawnMul: 1.3, hazardMul: 1.2, time: 90, hitPenalty: 6 },
  },
});
