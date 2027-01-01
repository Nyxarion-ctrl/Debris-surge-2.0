// Parámetros ajustables del juego en un solo lugar.
// Unidades de mundo: 1 u = min(ancho, alto) de la pantalla. Origen = centro del planeta.
export const BALANCE = Object.freeze({
  // dprUltra: nitidez extra en pantallas muy densas (celulares/tablets de gama alta, 4K)
  view: { maxPx: 3840 * 2160, maxPxTouch: 2048 * 2732, dprUltra: 2.75, dprHigh: 2, dprLow: 1.25, pcLow: 0.8, dtMax: 1 / 20 },

  // Tamaño de todo lo que se mueve respecto al mundo (state.js · G.ES), y de los carteles:
  // popup = números de puntos · plate/word = placa del combo y rótulos (combo.js)
  // blast = explosiones (blasts.js)
  // ship = la nave aparte (state.js · G.SS): es una sola y es donde se luce el detalle, así que se
  // DIBUJA mayor que las piezas; el choque con peligros sigue usando G.ES (un roce de ala no cuesta vida)
  size: { phone: 0.85, touch: 0.9, desk: 0.9, ship: { phone: 0.95, touch: 0.97, desk: 1 }, 
    // hull = cada nave, por lo que ES (× ship): un explorador ligero, un caza, una estación que se
    // habita, la nodriza de un enjambre, un acorazado… Solo el dibujo y todo lo que sale de él
    // (toberas, cañones, escudo, estela); el contacto con los peligros es el mismo en todas.
    // small: cuánto de esa diferencia se aplica en pantallas pequeñas, para no tapar el anillo
    hull: { recon: 1.08, volt: 1.18, phantom: 1.2, seraph: 1.16, quantum: 1.24, aurora: 1.34, nova: 1.34, chrono: 1.42, warden: 1.45, titan: 1.62 }, small: 0.6,
    // planet = el planeta frente a su medida de siempre. El borde interior del anillo se aparta lo mismo
    planet: { phone: 1.07, touch: 1.1, desk: 1.13 },
    popup: [0.9, 0.85], blast: [2, 1.6] }, // [PC, táctil]

  geo: { planetR: 0.075, ringIn: 0.15, ringOut: 0.32, escape: 0.46 },

  orbit: {
    speed: 0.16,        // velocidad tangencial en ringIn (u/s)
    grip: 2.2,          // rapidez con que el anillo "atrapa" la trayectoria
    decay: 0.012,       // caída radial hacia el planeta (u/s, dividida por √masa)
    gravity: 0.09,      // tirón hacia dentro fuera del anillo o tras un empuje
    pushFree: 1.1,      // s de vuelo libre tras un empuje
    goFree: 0.3,        // primera partida: s en que el campo no atrapa lo que el jugador acaba de lanzar (mientras se aleja)
    capacity: 14,       // masa en el anillo que equivale a 100 % de saturación
    overloadGrace: 2.5, // s al 100 % antes de perder una vida
  },

  sat: { r: 0.022, follow: 16, touchGain: 1.25,
    // ARRASTRE INTELIGENTE (ajuste, activado): con el dedo despacio, el mismo recorrido de
    // siempre (precisión); de v0 a v1 px/s la nave recorre hasta `max` veces más, para cruzar
    // el anillo sin levantar el dedo
    flick: { v0: 260, v1: 950, max: 1.6 }, invuln: 1.6, edge: 0.03,
    // PULSO AL SOLTAR EL DEDO (ajuste): sale solo si el dedo iba a media velocidad o más justo al
    // levantarlo. v: px/s mínimos (en un celular; en tablet, más, por el tamaño) · span: ms en los que se
    // mide · recent: ms que vale esa velocidad (parado más de eso, ya no cuenta) · min: px recorridos
    release: { v: 420, span: 35, recent: 110, min: 28 } },
  field: { r: 0.1, pull: 1.8 },
  // pulso: la fuerza depende de la carga al disparar, de la velocidad de la nave y de la masa
  // del objeto (player.firePulse). Recarga algo más lenta (0,26 → 0,21/s) para que haya que
  // planificar: de vacío a lleno ≈ 4,8 s.
  pulse: {
    r: 0.21, force: 0.6, cost: 0.34, regen: 0.21, cooldown: 0.22,
    scale: { cMin: 0.55, cMax: 1.5, speedK: 0.35, speedMax: 0.3, massExp: 0.65, maxDv: 0.9, hulkHit: 0.34 },
  },

  // multiplicador: +0,5 cada 10 de combo, hasta ×4 (antes cada 5, hasta ×6: inflaba todo)
  combo: { window: 2.4, step: 10, multStep: 0.5, multMax: 4, expelGain: 2 },
  // Hitos de combo (x5…x25; después cada 25 repite el nivel máximo)
  milestones: [5, 10, 15, 20, 25],
  // Medidor SURGE: se llena jugando bien y dispara la habilidad de la nave
  surge: { absorb: 0.022, expel: 0.055, carom: 0.04, decay: 0.03 },
  // PUNTAJE (scoring.js). Recoger es la base; desviar un peligro vale unas 4 piezas.
  // cleanBonus: por oleada limpia, ×n.º de oleada, FIJO (no lo multiplica el combo).
  // Referencia (sin golpes): oleada 5 ≈ 8.000 pts · 10 ≈ 30.000 · 20 ≈ 110.000
  score: { expelMul: 2, chainBonus: 0.5, abilityCap: 5, cleanBonus: 150 },

  spawn: { speed: 0.26, speedJitter: 0.08, tangential: 0.12, meteorSpeed: 0.3 },
  waves: {
    calmDur: 4, calmInterval: 1.8, surgeInterval: 0.65,
    surgeBase: 8, surgeGrow: 3, clearTimeout: 10,
    intervalFloor: 0.16,
    // OLEADAS NORMALES (waves.js · buildPlan). Todo entra por orden, una cosa nueva cada vez:
    //   1 meteoros · 2 tóxicos · 3 militar · 5 especial · 6 casco pesado · 8 ancestral
    //   11 núcleo inestable y legendario   (categorías: config/debris.js)
    //  piezas = base + grow·n hasta `knee`; después, grow2 por oleada, hasta max (de ahí en
    //  adelante la oleada solo se alarga por los peligros). Con menos
    //  relleno común y más piezas raras la pantalla no se llena más y cada una vale más.
    //  peligros = haz0 + hazGrow por oleada hasta `hazKnee`; después, hazGrow2 por oleada, SIN
    //  tope. Los pesados cuentan dentro de ese total
    //  meteorShare: parte de meteoros · los tóxicos van de 0 (antes de toxicFrom) a su parte
    //  completa (toxicFull). Con solo meteoros más tiempo, un principiante perdía el planeta
    plan: { base: 12, grow: 4, knee: 6, grow2: 2, max: 50, haz0: 2, hazGrow: 1.8, hazKnee: 7, hazGrow2: 1, meteorShare: 0.56, toxicFrom: 2, toxicFull: 2 },
    // CASCOS Y NÚCLEOS en oleadas normales. Se turnan (cada 3 oleadas uno) y la tercera queda
    // sin pesados: es la que abre con la tarjeta de mejora (4, 7, 13, 16…), un respiro.
    //  from: primera · every/at: en cuáles (n % every === at) · more: uno más cada tantas
    //  oleadas, sin tope · cost: peligros normales que sustituye cada uno, para no sumar carga
    heavy: {
      hulk: { from: 6, every: 3, at: 0, more: 15, cost: 2 },
      unstable: { from: 11, every: 3, at: 2, more: 15, cost: 2 },
    },
    // CARÁCTER de las oleadas avanzadas (desde `from`), en rotación (waves.js · waveTheme).
    // share: parte de meteoros entre los peligros · pace: ritmo de salida · count: piezas
    late: {
      from: 13,
      themes: [null, 'meteors', 'toxic', 'rush'],
      meteors: { share: 0.62 }, toxic: { share: 0.5 }, rush: { pace: 0.85, count: 0.85 },
    },
    // TENSIÓN: la única regla que manda cuando ya se estrenó todo (desde `from`). Es infinita:
    // T = (n − from) / per, sin tope. La oleada 100 aprieta más que la 99, y la 200 más que la
    // 100. No llena más la pantalla (de eso se ocupa el aforo): cada oleada trae más peligros,
    // más seguidos y con menos descanso.
    //  pace: ritmo de salida · rest: menos calma y menos barrido (nunca menos de calmMin y
    //  clearMin) · direct: más meteoros directos · cap: más peligros en los modos con tope propio
    //  ammo: piezas recogibles que siempre hay en una oleada (son tu munición) y, si hay muchos
    //  peligros, al menos ammoK por cada uno · pu: un potenciador más por cada tantos peligros
    tension: { from: 13, per: 20, pace: 0.3, rest: 0.2, calmMin: 1.5, clearMin: 6, direct: 0.22, cap: 0.4, ammo: 14, ammoK: 0.4, pu: 40 },
    // REMATE: cuando en el barrido queda poco (piezas y peligros), la espera se acorta a t s.
    // Desde la oleada `from`: antes la espera ya es corta y hace falta para dejarla limpia
    finish: { from: 6, left: 6, t: 7 },
    // AFORO: con el anillo tan lleno, la siguiente aparición espera (como mucho `wait` s).
    // Evita picos de piezas en pantalla (dibujo y legibilidad, sobre todo en celular: `touch`)
    //  Táctil, con la tensión: la espera se acorta (`push`) y las piezas comunes que ya no caben
    //  se omiten. Así la oleada aprieta más sin alargarse ni llenar la pantalla
    crowd: { n: 22, touch: 19, wait: 6, push: 0.6 },
    // OLEADA DE JEFE cada `every` oleadas (10, 20, 30…). Composición controlada por jefe k
    // (1.º, 2.º…): [base, +por jefe, codo]. Pasado el codo sigue creciendo, a la mitad. Se lanza por tramos: entre cada pesado van
    // meteoros, tóxicos y piezas; termina cuando no queda ninguna amenaza (o a los `clear` s).
    //  Jefe 1: 10 meteoros · 7 tóxicos · 2 cascos · 2 núcleos · 10 piezas · 1 mejora (21 peligros)
    //  Jefe 2: 13 · 9 · 3 · 3 (28)   Jefe 3: 16 · 11 · 4 · 4 (35)   Jefe 4: 19 · 13 · 5 · 5 (42)
    //  Desde el 5.º (20 · 14 · 6 · 5) crece más despacio, pero no para. Siempre más peligros que la oleada normal
    //  anterior y además los pesados, separados entre sí por tramos de piezas.
    boss: {
      every: 10,
      comp: { meteor: [10, 3, 20], toxic: [7, 2, 14], hulk: [2, 1, 6], unstable: [2, 1, 5], collect: [10, 2, 18], pu: [1, 0, 1] },
      warn: 3, // s de aviso antes del jefe (sin goteo de piezas)
      // s para eliminar las amenazas que queden tras lanzarlo todo. Si se acaban, el jefe
      // ESCAPA: la partida sigue, pero sin premio (ni puntos, ni reparación, ni logro)
      clear: 40,
      // remate: con `left` amenazas o menos se señala la más cercana y, al agotarse el tiempo,
      // hay una prórroga de `t` s (una sola vez por jefe)
      last: { left: 2, t: 12 },
      escapeRest: 4, // respiro (s) tras un jefe que escapa
      // FASE DE RECUPERACIÓN tras cada jefe: `rest` s sin ninguna aparición nueva
      rest: 10,
      // reparación de la nave al empezar la recuperación: +1 vida (nunca más del máximo) y
      // se cierra la última herida. Con las vidas completas: bonus·k puntos.
      repairEvery: 1, // cada cuántos jefes hay reparación (1 = siempre)
      repairDur: 3.2,
      bonus: 1500,
    },
    // LA MARAÑA (tangle.js): el jefe de las oleadas 10, 30, 50… en Normal y la Señal.
    // En las 20, 40… llega la LLUVIA PESADA (buildBossPlan).
    //  base/grow/dirt: trozos iniciales, más por jefe, y como mucho cuántos más por la basura
    //  que había · core: con estos trozos se rompe del todo · time: s que tarda en caer
    //  (la primera; las siguientes se acercan a timeMin sin llegar: siempre se puede vencer)
    //  lift: cuánto la aleja cada pulso cercano (el pulso solo no la rompe) · hitV/hardV: velocidad de choque que arranca 1
    //  trozo o 2 · debris: piezas que suelta al terminar · feed/ring: cada cuánto llega chatarra y hasta cuánta · stick: s entre pegadas
    tangle: {
      base: 28, grow: 3, dirt: 8, max: 42, core: 3, inner: 7, pack: 0.0136, time: 100, timeMin: 92, formT: 1.3,
      lift: 0.0012, spin: 0.1, hitV: 0.12, hardV: 0.42, feed: 1.5, feedTouch: 0.95, ring: 9, stick: 0.8,
      debris: 9, pts: 40,
      // En La Cacería el tamaño depende sobre todo de lo que dejes sin limpiar (`dirt`)
      // debris/out: piezas que suelta al romperse y con qué fuerza (se quedan en el anillo)
      hunt: {
        // step: cuánto endurece cada una (sale una tras otra: 1 sería como en Normal)
        step: 0.6, base: 20, grow: 2, top: 32, dirt: 14, debris: 13, out: 0.2,
        // y ataca más seguido que en Normal (cambia estos valores de `atk`; el aviso es el mismo:
        // aprieta por ritmo, no por sorpresa)
        atk: { first: 2.5, gap: { desk: [2, 2], touch: [2.8, 2.2] } },
      },
      // REBOBINAR, a media corteza (dos veces desde la 2.ª aparición): durante `t` s hace retroceder el
      // tiempo y los trozos sueltos (a menos de `reach`) le vuelven, hasta `regain`. No ataca y el ojo
      // queda abierto: `eye` golpes [1.ª, + por aparición, tope] lo interrumpen y queda ATURDIDA `stun` s
      // (no ataca ni cae, y el daño vale `open` veces)
      rewind: { t: 3.4, wait: 0.8, regain: 7, reach: 0.55, pull: 0.8, eye: [2.8, 0.45, 6], stun: 3.2, open: 1.6 },
      // GOLPE FINAL: con el núcleo destapado, `hp` impactos (tras cada uno se cierra `hpGap` s).
      // tough: golpes que cuesta cada trozo. Los dos: [1.ª aparición, + por cada una, tope]
      hp: [4, 0.5, 7], hpGap: 1, tough: [1.15, 0.12, 2.4],
      // ATAQUES (game/tangleAtk.js). Cada valor doble es [límite, extra]: vale límite + extra·ease^j,
      // con j = apariciones anteriores (oleada 10 → 0, 30 → 1, 50 → 2…). Aprieta siempre un poco
      // más y nunca pasa del límite de lo que da tiempo a esquivar.
      //  first: s hasta el primero · gap: s entre ataques · calm: respiro mínimo tras uno (mercy: si te acertó) · rage: ritmo
      //  al perder media corteza y con el núcleo destapado · chainFrom: desde qué j encadena de dos
      //  en dos con el núcleo al aire · twice: desde qué j el latigazo repite · fork: desde qué j salen
      //  dos cables en V · pause: s de más tras cada pareja nave + Tierra (el hueco para atacarla) · w: medio ancho del cable
      atk: {
        ease: 0.87, first: 4, calm: 1.5, mercy: 3, rage: [1.1, 1.2], chainFrom: 2, twice: 3, fork: { desk: 5, touch: 6 }, pause: [0.7, 0.8],
        w: 0.013, reach: 0.09,
        gap: { desk: [2.6, 2.1], touch: [2.7, 2] },
        // warn: s de aviso · fly: s que vuela cada trozo · shots: trozos por ráfaga [1.ª aparición, tope],
        // uno más cada tres apariciones
        // · both: desde qué j van latigazo y ráfaga a la vez · arc: medio sector del barrido (rad) ·
        // speed: su giro (rad/s)
        desk: { warn: [0.85, 0.5], fly: [2.6, 1], shots: [2, 4], both: 5, arc: [1.4, -0.6], speed: [1.35, -0.55] },
        touch: { warn: [1.15, 0.5], fly: [3.4, 1], shots: [2, 3], both: Infinity, arc: [1.2, -0.5], speed: [1.15, -0.45] },
        lash: { out: 0.36, hold: [0.55, -0.3], back: 0.32 }, // s: sale · queda tenso · se recoge
        // every: s entre trozo y trozo · later: s de más que tarda cada uno en caer · back: trozos de
        // más que arranca si se lo devuelves · turns: cuánto rodea cada uno (rad)
        spit: { every: 0.6, later: 0.85, back: 2, turns: [1.7, 2.1, 2.7, 3] },
        sweep: { len: 0.5, bend: 0.4 },
        // TU SOMBRA: from: desde qué aparición · warn: s que tarda en tomar forma · back: s que va por
        // detrás de ti · life: s que te sigue · r: radio que hiere (en radios de la nave)
        shade: { from: 1, warn: 1.2, back: { desk: [1.25, 0.45], touch: [1.55, 0.5] }, life: 5, r: 1.35 },
        // n: piezas del escudo (+1 cada dos apariciones, hasta max) · half: medio arco que tapa · turn: lo que
        // gira para seguir a la nave (rad/s) · life: s que lo sostiene · every: ataques entre uno y otro
        hook: { from: 1, n: 3, min: 2, max: 6, range: 0.5, half: 0.75, turn: [1, -0.55], out: 0.45, in: 0.5, life: 8, every: 3 },
      },
    },
    // RITMO por plataforma. move: aumento de velocidad de desplazamiento por oleada (tope
    // moveMax) · spawn: aumento del ritmo de aparición por oleada (tope spawnMax).
    // PC: sube muy poco a poco (+0,8 %/oleada, tope +16 % en la oleada 21). Táctil (celular
    // y tablet): la velocidad de desplazamiento NO sube; la dificultad viene de la cantidad.
    pace: {
      desk: { move: 0.008, moveMax: 0.16, spawn: 0.04, spawnMax: 0.6 },
      touch: { move: 0, moveMax: 0, spawn: 0.04, spawnMax: 0.6 },
    },
    // TRAYECTORIAS DE ENTRADA (entities.spawn · waves.buildPlan)
    //  meteoro: directo al planeta · rasante (cruza el anillo cerca del planeta y sigue de
    //  largo) · cruzado (atraviesa el anillo por fuera). La parte de directos crece con la
    //  oleada: 35 % en la 4.ª → 60 % desde la 12.ª. Los que no se tocan siguen de largo: no
    //  dañan al planeta ni dan puntos, pero chocan con lo que encuentran en el anillo.
    //  casco: casi siempre entra al anillo, pero desde la oleada `hulkFrom` alguno viene
    //  DIRECTO al planeta: cada casco del plan tiene hulk0 (25 %) de probabilidad, +3 % por
    //  oleada, tope 50 %. Fuera del plan (goteo): `hulkCalm` de probabilidad.
    traj: {
      early: 0.25, // directos antes de `meteorFrom` (oleadas de aprendizaje)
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
    speed: { meteor: 0.66, toxic: 0.8, unstable: 0.9, hulk: 0.92, other: 0.95 },
    reach: { meteor: 4.7, other: 3.5 }, // (el planeta es mayor: algo más de tiempo para llegar)
    big: 0.88, // los meteoros grandes van aún algo más lentos (pesan más: cuesta desviarlos)
    pulseSpeed: 1.4, // el impulso extra por moverse al pulsar se alcanza antes con el dedo
    esMin: 1.02,
    bigMax: 1.16,
    // wave: velocidad de las ondas del RTG · waveR: radio máximo (pantalla pequeña: menos)
    // ondas del RTG (bomba con púas): llegan hasta 0,1 (antes 0,15: casi todo el ancho del
    // anillo en una pantalla chica) y algo más lentas para verlas venir
    hazard: { acid: 0.85, wave: 0.14, waveR: 0.1, hit: 0.85, size: 1.25, gv: { acid: 1.45, sludge: 1.08 }, fan: 1.45, reach: 1.3 }, // fan/reach: gotas más repartidas y con más alcance
  },
  desk: { reach: { meteor: 3, other: 2.55 } },

  // PROYECTILES QUE DAÑAN AL ROMPERSE un meteoro (hazardfx.js): perdigones de la condrita,
  // cristales de la palasita, lava del magma y esquirlas de la METRALLA. La cantidad no
  // cambia (6 · 4 · 5 · 5); speed y life multiplican su velocidad y duración (alcance), un
  // poco menos en PC y algo más en táctil, donde esquivar con el dedo cuesta más.
  // blastHit: radio de daño del VOLÁTIL (fracción de su onda), igual que siempre.
  //   alcance de un perdigón: antes 0,46 u · PC 0,35 u · táctil 0,27 u
  shrapnel: {
    // Más lentos y algo más grandes para poder verlos y esquivarlos; `life` sube para que el
    // ALCANCE (velocidad × duración) siga igual (PC ≈ 0,72 · táctil ≈ 0,52). size: tamaño de
    // golpe (× radio); el dibujo además se agranda con particles.hzVis (táctil 1,6 · PC 1,2).
    // vis: tamaño del DIBUJO de perdigones, cristales y lava (el golpe sigue siendo `size`).
    // PC: algo más lentos (0,72 → 0,6) y más grandes; táctil: bastante más lentos (0,5 → 0,36)
    // y mucho más grandes, para verlos en una pantalla chica. `life` sube lo justo para que
    // el alcance (velocidad × duración) quede igual: PC ≈ 0,72 · táctil ≈ 0,52.
    // vk: tamaño visible por tipo (× radio de daño): trozo ≈ 0,45 del radio de su meteoro
    desk: { speed: 0.6, life: 1.2, size: 1.15, vis: 1.45, vk: { pebble: 1.13, crystal: 1.45, lava: 1.22 }, n: { pebble: 6, crystal: 4, lava: 5, shrapnel: 5 }, blastHit: 0.45 },
    // celular: más alcance (≈ +40 %, sin llegar a la velocidad de PC) y abanico más abierto
    // (fan) con velocidades escalonadas para que no salgan pegados en racimo
    touch: { speed: 0.46, life: 1.8, size: 1.3, vis: 2.1, vk: { pebble: 1.11, crystal: 1.46, lava: 1.14 }, fan: 1.7, n: { pebble: 6, crystal: 4, lava: 5, shrapnel: 5 }, blastHit: 0.45 },
  },

  limits: {
    // El tope de piezas es el MISMO en todas las calidades: es parte de la partida (antes la
    // calidad Ligera dejaba menos piezas en pantalla y cambiaba la dificultad). La calidad
    // solo cambia lo visual: partículas, nitidez, efectos ambientales y animaciones secundarias.
    ultra: { debris: 70, particles: 560 },
    high: { debris: 70, particles: 420 },
    low: { debris: 70, particles: 160 },
  },
  // CALIDAD GRÁFICA: lo que cambia A LA VISTA entre niveles (además de la nitidez y las chispas).
  // Casi todo va horneado en el fondo: Ultra se ve más rico sin costar más por fotograma.
  //   dim    velo oscuro sobre el cielo de la partida (el mismo del menú)
  //   rays   rayos de la estrella lejana · halo  resplandor de la nave · rocks  asteroides vivos
  gfx: {
    ultra: { dim: 0.24, rays: 0.95, halo: 1.45, rocks: 1, twk: 1 },
    high: { dim: 0.4, rays: 0.64, halo: 1, rocks: 1, twk: 1 },
    low: { dim: 0.58, rays: 0.25, halo: 0.55, rocks: 0, twk: 0 },
  },
  ambient: 10, // debris decorativo en el menú

  modes: {
    normal: { lives: 3, spawnMul: 1, hazardMul: 1, time: 0, plan: {} },
    // TUTORIAL: sin oleadas (tutorial.js prepara cada escena), sin perder vidas, no puntúa en récords
    tutorial: { lives: 3, spawnMul: 1, hazardMul: 1, time: 0, plan: {}, tutorial: true },
    // LA CACERÍA: una Maraña tras otra (tangle.js · waves.js). Entre combates hay `rest` s para
    // limpiar, y sigue llegando algo de basura (una pieza cada `drip` s): la que quede en el anillo engorda a la siguiente (waves.tangle.hunt).
    // Cada victoria da una tarjeta de mejora y, cada `repairEvery`, una reparación. Si una cae a
    // la Tierra, cuesta una vida y hay que volver a vencer a la misma. Récord: cuántas se vencen
    hunt: { lives: 3, spawnMul: 1, hazardMul: 1, time: 0, hunt: true, start: 5, drip: 0.75, plan: { rest: 7, repairEvery: 3, bonus: 500 } },
    // KESSLER: el anillo empieza casi lleno y no para de llegar basura; al 100 %, fin
    // (kesslerMode.js). Una sola vida, sin peligros. Récord: el tiempo.
    //  fill: piezas al empezar (14 ≈ 100 %) · start: s sin goteo al empezar · rate/grow: piezas
    //  por s y cuántas más por minuto (sin tope)
    //  touch: goteo en táctil · frail: la órbita aguanta cada vez menos: cada pieza satura un 400 %
    //  más por minuto, y en táctil × frailTouch (aprieta sin fin y sin llenar la pantalla) · level: s por nivel ·
    //  drop: avalanchas (cada cuántos s, grupos, uno más cada `more` niveles, piezas por grupo) ·
    //  relief: respiro al bajar de `at` (puntos por nivel, s sin goteo, como mucho cada `every` s)
    kessler: {
      lives: 1, spawnMul: 1, hazardMul: 0, time: 0, plan: {},
      kess: {
        fill: 10, start: 2, rate: 2, grow: 1.4, touch: 1, frail: 4, frailTouch: 1.35, level: 15, pu: 17,
        drop: { first: 12, every: 13, groups: 1, more: 4, size: 5, touch: 4 },
        relief: { at: 0.2, every: 8, quiet: 3, pts: 150 },
      },
    },
    // REACCIÓN EN CADENA: solo puntúan las piezas que salen en cadena (2.ª, 3.ª… de un mismo
    // pulso); expulsar una sola no da puntos. Las piezas llegan EN GRUPOS (cluster) para que
    // las cadenas se busquen a propósito. Pulsos LIMITADOS: cada cadena de 3 devuelve uno (y
    // otro cada 2 piezas más), una oleada limpia da +2. Sin pulsos y sin cadena en curso, fin.
    // Menos piezas en total que Normal (count 0,8) y pocos peligros: pesa menos en el móvil.
    chain: {
      lives: 3, spawnMul: 0.9, hazardMul: 0.7, time: 0,
      chainOnly: true, chainMul: 1.6,
      pulses: 15, pulsesMax: 30, refundAt: 3, refundEvery: 2, cleanPulses: 2,
      plan: { heavy: false, count: 0.8, haz: 0.55, hazMax: 9, cluster: 5, clusterTouch: 4, clusterGap: 2.4 },
    },
  },
});
