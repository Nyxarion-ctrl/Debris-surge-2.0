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
  // pulso: la fuerza depende de la carga al disparar, de la velocidad de la nave y de la masa
  // del objeto (player.firePulse). Recarga algo más lenta (0,26 → 0,21/s) para que haya que
  // planificar: de vacío a lleno ≈ 4,8 s.
  pulse: {
    r: 0.21, force: 0.6, cost: 0.34, regen: 0.21, cooldown: 0.22,
    scale: { cMin: 0.55, cMax: 1.5, speedK: 0.35, speedMax: 0.3, massExp: 0.65, maxDv: 1.15, hulkHit: 0.34 },
  },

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
    // plan de cada oleada (waves.js): piezas = base + grow·n (tope max); fracción de peligros
    // = hz0 + hzGrow·n (tope hzMax). Oleada 1: 16 piezas · 5: 32 · 10: 52
    plan: { base: 12, grow: 4, max: 60, hz0: 0.16, hzGrow: 0.022, hzMax: 0.42 },
    // TRAYECTORIAS DE ENTRADA (entities.spawn · waves.buildPlan)
    //  meteoro: directo al planeta · rasante (cruza el anillo cerca del planeta y sigue de
    //  largo) · cruzado (atraviesa el anillo por fuera). La parte de directos crece con la
    //  oleada: 35 % en la 4.ª → 60 % desde la 12.ª. Los que no se tocan siguen de largo: no
    //  dañan al planeta ni dan puntos, pero chocan con lo que encuentran en el anillo.
    //  casco: casi siempre entra al anillo, pero desde la oleada `hulkFrom` alguno viene
    //  DIRECTO al planeta: cada casco del plan tiene hulk0 (25 %) de probabilidad, +3 % por
    //  oleada, tope 50 %. Fuera del plan (goteo): `hulkCalm` de probabilidad.
    traj: {
      direct0: 0.35, directGrow: 0.03, directMax: 0.6, meteorFrom: 4,
      grazeShare: 0.55, // de los no directos: rasantes (el resto, cruzados)
      off: { direct: [0, 0.05], graze: [0.12, 0.22], cross: [0.24, 0.36] },
      hulkFrom: 5, hulk0: 0.25, hulkGrow: 0.03, hulkMax: 0.5, hulkCalm: 0.15,
    },
  },
  unstable: { fuse: 7, r: 0.2, force: 0.5 },

  // AJUSTE POR DISPOSITIVO (celular y tablet). Con el dedo se apunta peor, el propio dedo tapa
  // parte de la pantalla y la reacción es más lenta, así que en pantallas táctiles:
  //  · speed: los peligros entran algo más lentos (por familia)
  //  · reach: tiempo MÍNIMO (s) que tarda en llegar al planeta lo que entra desde el borde.
  //    En tablets el borde está más cerca del planeta (pantalla casi cuadrada): sin este tope
  //    un meteoro rápido llegaba en 2,4 s. Vale también en PC con un tope algo menor.
  //  · esMin: tamaño mínimo de las piezas en tablet (antes ×1: piezas pequeñas para el dedo)
  //  · bigMax: tope del aumento de tamaño de los meteoros grandes en pantallas pequeñas
  //  · hazard: peligros que sueltan los tóxicos, más legibles y esquivables (ácido y ondas
  //    más lentos, gotas más grandes, contacto más permisivo)
  touch: {
    // meteoros bastante más lentos con el dedo: hay que llegar, colocarse y desviarlos
    speed: { meteor: 0.72, toxic: 0.85, unstable: 0.9, hulk: 0.92, other: 0.95 },
    reach: { meteor: 4.2, other: 3.2 },
    big: 0.88, // los meteoros grandes van aún algo más lentos (pesan más: cuesta desviarlos)
    pulseSpeed: 1.4, // el impulso extra por moverse al pulsar se alcanza antes con el dedo
    esMin: 1.12,
    bigMax: 1.22,
    hazard: { acid: 0.85, wave: 0.24, hit: 0.85, size: 1.25 },
  },
  desk: { reach: { meteor: 2.8, other: 2.4 } },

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
    normal: { lives: 3, spawnMul: 1, hazardMul: 1, time: 0, plan: {} },
    // TUTORIAL: sin oleadas (tutorial.js prepara cada escena), sin perder vidas, no puntúa en récords
    tutorial: { lives: 3, spawnMul: 1, hazardMul: 1, time: 0, plan: {}, tutorial: true },
    // CAOS: supervivencia extrema. Más piezas, casi la mitad o más son peligros, cascos desde
    // la 1.ª oleada y núcleos desde la 2.ª, y pesados más seguidos.
    caos: { lives: 3, spawnMul: 1.35, hazardMul: 2, time: 0, plan: { count: 1.3, hz: 0.16, hzMax: 0.62, hulkFrom: 1, coreFrom: 2, heavyEvery: 3, hulkDirectFrom: 3 } },
    // BLITZ: contrarreloj de puntos. Muchas piezas que recoger y pocos peligros, barridos
    // cortos (4 s) y +4 s de tiempo por cada oleada limpia. Un golpe resta 6 s.
    blitz: { lives: 0, spawnMul: 1.4, hazardMul: 1.2, time: 90, hitPenalty: 6, plan: { count: 1.25, hz: -0.08, hzMax: 0.26, hulkFrom: 3, coreFrom: 6, clear: 4, cleanTime: 4 } },
  },
});
