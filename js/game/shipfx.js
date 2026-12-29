// Efectos de la nave del jugador:
//  · daño acumulativo en vivo: chispas y humo desde las heridas del modelo (más con cada vida)
//  · destrucción final EXCLUSIVA de cada unidad al perder la última vida, integrada al Game
//    Over existente (la pantalla final espera a que termine la secuencia)
//
// Cada secuencia es una línea de tiempo de datos: eventos [t, efecto] + cómo se ve la nave
// (alpha/escala/temblor) hasta que desaparece en `gone`. El sonido usa los mismos tiempos.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { burst, shard, cloud } from './particles.js';
import { glowDot } from './sprites.js';
import { rand, TAU } from './physics.js';
import { modelOf, zigzag, hiveDrone } from './ship.js';
import { bigWave } from './pulsewave.js';
import { fxImg, sky, pillar, stamp, scaleOf, coreImg, waveImg } from './art/skinfx.js';
import { spawnWreck, updateWreck, clearWreck } from './wreck.js';

const U = B.sat.r * 0.9; // radio del modelo en unidades de mundo

// Posición en el mundo de un punto del modelo (con el alabeo de la nave)
function toWorld(G, px, py) {
  const s = G.sat;
  const k = modelOf(G.skin).scale ?? 1;
  px *= k;
  py *= k;
  const c = Math.cos(s.rot);
  const n = Math.sin(s.rot);
  const u = U * G.ES;
  return [s.x + (px * c - py * n) * u, s.y + (px * n + py * c) * u];
}

function spray(x, y, n, speed, size, cols, shape, life, glow = false) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const v = speed * rand(0.3, 1);
    shard(x, y, Math.cos(a) * v, Math.sin(a) * v, size * rand(0.7, 1.5), cols[i % cols.length], shape, life, glow);
  }
}

// piezas sueltas que salen de un punto del modelo, hacia fuera de la nave
function shed(G, px, py, n, speed, size, cols, shape, life, glow = false) {
  const [x, y] = toWorld(G, px, py);
  const a0 = Math.atan2(y - G.sat.y, x - G.sat.x);
  for (let i = 0; i < n; i++) {
    const a = a0 + rand(-0.7, 0.7);
    const v = speed * rand(0.5, 1.1);
    shard(x, y, Math.cos(a) * v, Math.sin(a) * v, size * rand(0.7, 1.4), cols[i % cols.length], shape, life, glow);
  }
  return [x, y];
}
const flashAt = (x, y, r = 0.12) => burst(x, y, '#ffffff', 1, 0.001, r, 0.2);
const CERAMIC = ['#f8fafc', '#cbd5e1', '#7587a1'];

// ─── Secuencias de destrucción ────────────────────────────────────────────────────
// look(k, t) → { a: alpha, s: escala, j: temblor } mientras la nave sigue visible
//   fx(ctx, M, G, k, t, rt): capa propia de la secuencia (1 a 7 imágenes horneadas)
// El estallido de cada una es SU onda (pulsewave.js · bigWave): el mismo dibujo que su pulso.
export const DEATHS = {
  // RECON: el diapasón entra en resonancia. Tres notas cada vez más fuertes; las velas se
  // sueltan y el casco de cerámica se hace añicos con la última
  breakup: {
    gone: 0.95,
    look: (k) => ({ a: 1, s: 1, j: k * k * 0.014, fx: resonate }),
    at: [
      [0.0, (x, y, c, G) => shed(G, -1.9, 0.1, 3, 0.2, 0.0103, [c.a, '#123a80', '#e0f2fe'], 'quad', 1.2)],
      [0.35, (x, y, c, G) => shed(G, 1.9, 0.1, 3, 0.22, 0.0103, [c.a, '#123a80', '#e0f2fe'], 'quad', 1.2)],
      [0.7, (x, y, c, G) => { shed(G, -0.4, -1.4, 2, 0.2, 0.008, CERAMIC, 'chip', 1); shed(G, 0.4, -1.4, 2, 0.2, 0.008, CERAMIC, 'chip', 1); }],
      [0.95, (x, y, c, G) => {
        flashAt(x, y);
        bigWave(G.skin, x, y, 0.3, 0.75);
        spray(x, y, 6, 0.34, 0.0115, CERAMIC, 'chip', 1.2);
        burst(x, y, c.a, 6, 0.4, 0.0108, 0.6);
      }],
    ],
  },
  // PHANTOM: el camuflaje se queda sin piel. Las teselas se van apagando y no hay explosión:
  // queda un hueco con su forma que se cierra
  glitch: {
    gone: 0.8,
    look: (k, t) => ({ a: Math.sin(t * 60) + Math.sin(t * 23) > -0.6 ? 0.95 - k * 0.4 : 0.15, s: 1, j: Math.sin(t * 31) > 0.6 ? 0.012 : 0, fx: unskin }),
    at: [
      [0.2, (x, y, c, G) => shed(G, -1.3, 0.3, 3, 0.14, 0.0069, [c.b, '#1b2738', c.a], 'hexp', 0.9, true)],
      [0.45, (x, y, c, G) => shed(G, 1.3, 0.3, 3, 0.14, 0.0069, [c.b, '#1b2738', c.a], 'hexp', 0.9, true)],
      [0.8, (x, y, c, G) => {
        bigWave(G.skin, x, y, 0.26, 0.6);
        spray(x, y, 10, 0.28, 0.0069, [c.b, '#ecfeff', '#1b2738', c.a], 'hexp', 1, true);
      }],
    ],
  },
  // TEMPEST: las tres celdas del lomo revientan una tras otra y el arco se queda sin dueño
  overload: {
    gone: 1.0,
    look: (k) => ({ a: 1, s: 1 + k * 0.05, j: 0.003 + k * 0.01, arcs: true, fx: cellsOut }),
    at: [
      [0.25, (x, y, c, G) => { const [a, b] = shed(G, 0.2, 0.5, 2, 0.25, 0.008, ['#ffffff', c.a, c.b], 'chip', 0.7, true); burst(a, b, c.b, 4, 0.3, 0.0072, 0.3); }],
      [0.5, (x, y, c, G) => { const [a, b] = shed(G, -0.2, 0.14, 2, 0.25, 0.008, ['#ffffff', c.a, c.b], 'chip', 0.7, true); burst(a, b, c.b, 5, 0.33, 0.0072, 0.3); }],
      [0.75, (x, y, c, G) => { const [a, b] = shed(G, 0.2, -0.22, 2, 0.25, 0.008, ['#ffffff', c.a, c.b], 'chip', 0.7, true); burst(a, b, c.b, 6, 0.36, 0.0072, 0.3); }],
      [1.0, (x, y, c, G) => {
        flashAt(x, y, 0.14);
        bigWave(G.skin, x, y, 0.36, 0.7);
        burst(x, y, c.b, 11, 0.55, 0.0096, 0.5);
      }],
    ],
  },
  // NOVA: la mente se apaga, los pétalos se sueltan uno a uno, la estrella se encoge y florece
  // por última vez
  solarflare: {
    gone: 1.1,
    look: (k) => ({ a: 1, s: k < 0.7 ? 1 : 1 - (k - 0.7) * 2.2, j: k * 0.005, heat: k, fx: lastLight }),
    at: [
      ...[0.15, 0.32, 0.49, 0.66].map((t, i) => [t, (x, y, c, G) => {
        const a = ((i * 2 + 0.5) / 8) * TAU;
        shed(G, Math.sin(a) * 1.6, -Math.cos(a) * 1.6, 2, 0.2, 0.0138, ['#fff3c4', c.a], 'sliver', 1.3, true);
      }]),
      [1.1, (x, y, c, G) => {
        flashAt(x, y, 0.18);
        bigWave(G.skin, x, y, 0.38, 0.95);
        spray(x, y, 8, 0.36, 0.0126, ['#fff7dc', c.a, c.b], 'sliver', 1.3, true);
        burst(x, y, c.b, 10, 0.4, 0.0168, 0.9);
      }],
    ],
  },
  // TITAN: el calor del grafito ya no cabe. Salta un ala, salta la otra, la coraza se abre por
  // las juntas y el reactor empuja todo el oro hacia fuera
  reactor: {
    gone: 1.15,
    look: (k) => ({ a: 1, s: 1 + k * 0.03, j: 0.004 + k * 0.014, fx: meltdown }),
    at: [
      [0.2, (x, y, c, G) => { const [a, b] = shed(G, -1.3, 0.1, 4, 0.2, 0.0126, ['#fff3c4', c.a, '#7a4d0c'], 'plate', 1.5); burst(a, b, c.flame, 6, 0.24, 0.0132, 0.5); }],
      [0.55, (x, y, c, G) => { const [a, b] = shed(G, 1.3, 0.1, 4, 0.2, 0.0126, ['#fff3c4', c.a, '#7a4d0c'], 'plate', 1.5); burst(a, b, c.flame, 6, 0.24, 0.0132, 0.5); }],
      [0.9, (x, y, c, G) => shed(G, 0, -1.5, 3, 0.18, 0.0115, ['#fff3c4', c.a], 'plate', 1.4)],
      [1.15, (x, y, c, G) => {
        flashAt(x, y, 0.17);
        bigWave(G.skin, x, y, 0.36, 0.9);
        spray(x, y, 9, 0.28, 0.0149, ['#fff3c4', c.a, '#9c6a10', '#1c1a18'], 'plate', 1.8);
        burst(x, y, c.flame, 13, 0.4, 0.0216, 0.9);
        cloud(x, y, 0, 0, 0.02, 0.1, '#292524', 1.2, 0.3);
      }],
    ],
  },
  // Aurora Prism: el cristal se agrieta y estalla en esquirlas prismáticas
  shatter: {
    gone: 0.9,
    look: (k) => ({ a: 1, s: 1 + k * 0.04, j: k * k * 0.008, dmg: k > 0.6 ? 3 : 2, fx: refract }),
    at: [
      [0.28, (x, y, c, G) => shed(G, -1.1, 0.1, 3, 0.2, 0.0095, [c.a, '#ecfdf5', '#8b7cf6'], 'sliver', 1.1, true)],
      [0.58, (x, y, c, G) => shed(G, 1.1, 0.1, 3, 0.2, 0.0095, [c.b, '#ecfdf5', '#38bdf8'], 'sliver', 1.1, true)],
      [0.9, (x, y, c, G) => {
        flashAt(x, y, 0.13);
        bigWave(G.skin, x, y, 0.38, 0.85);
        spray(x, y, 11, 0.36, 0.0125, [c.a, c.b, '#a5b4fc', '#ffffff', '#fbbf24', '#38bdf8'], 'sliver', 1.4, true);
      }],
    ],
  },
  // MATRIARCH: suelta a sus seis drones para salvarlos y la colmena vacía se deshace en celdas
  scatter: {
    gone: 1.0,
    look: (k) => ({ a: 1, s: 1, j: k * 0.008, deployed: true, fx: exodus }),
    at: [
      [0.55, (x, y, c, G) => { shed(G, -1.3, 0, 3, 0.16, 0.0115, [c.a, '#93a08c', c.b], 'hexp', 1.3); shed(G, 1.3, 0, 3, 0.16, 0.0115, [c.a, '#93a08c', c.b], 'hexp', 1.3); }],
      [1.0, (x, y, c, G) => {
        flashAt(x, y);
        bigWave(G.skin, x, y, 0.32, 0.8);
        spray(x, y, 9, 0.28, 0.0115, [c.a, '#e6ebe2', c.b, '#3c4a38'], 'hexp', 1.4);
        burst(x, y, c.b, 8, 0.35, 0.012, 0.6);
      }],
    ],
  },
  // CHRONO: el giroscopio pierde el eje, retrocede, se detiene… y el instante se rompe
  rewind: {
    gone: 1.2,
    look: (k, t) => ({ a: 1, s: 1, j: 0, spin: k < 0.72 ? -Math.sin(k * 6.5) * 0.5 * k : -Math.sin(4.68) * 0.36, fx: lastInstant, t }),
    at: [
      ...[0.2, 0.42, 0.6].map((t, i) => [t, (x, y, c, G) => shed(G, i === 1 ? -1.7 : 1.7, i === 2 ? 1 : -1, 2, 0.09, 0.0103, [c.a, '#dfe8f2', c.b], 'rune', 1.8, true)]),
      [1.2, (x, y, c, G) => {
        bigWave(G.skin, x, y, 0.34, 1.3); // la onda sale a cámara lenta
        spray(x, y, 8, 0.12, 0.0126, [c.a, c.b, '#ffffff', '#cfdbe8'], 'rune', 2.4, true);
        burst(x, y, '#e0f2fe', 7, 0.15, 0.0096, 1.4);
      }],
    ],
  },
  // QUANTUM: las cuatro anclas ceden una a una; el vacío se traga su propio aro y se cierra
  collapse: {
    gone: 1.0,
    look: (k) => ({ a: 1, s: k < 0.62 ? 1 + k * 0.05 : Math.max(0.02, 1.03 - ((k - 0.62) / 0.38) ** 2), j: k * 0.006, dmg: k > 0.55 ? 4 : 3, fx: swallow }),
    at: [
      ...[0.12, 0.26, 0.4, 0.55].map((t, i) => [t, (x, y, c, G) => {
        const a = (i / 4) * TAU + 0.6;
        const [px, py] = shed(G, Math.cos(a) * 1.9, Math.sin(a) * 0.72, 2, 0.18, 0.0092, ['#efeaff', '#8f82bd', '#1e1238'], 'chip', 1);
        burst(px, py, c.b, 4, 0.2, 0.0072, 0.3);
      }]),
      [1.0, (x, y, c, G) => {
        bigWave(G.skin, x, y, 0.42, 0.85);
        burst(x, y, c.a, 8, 0.5, 0.0108, 0.8);
        spray(x, y, 4, 0.4, 0.0092, ['#efeaff', c.b, '#1e1238'], 'sliver', 1.1, true);
      }],
    ],
  },
  // Seraph Ascendant: suelta plumas mientras se eleva en un pilar de luz, las seis alas se
  // abren en un destello y se disuelve en una lluvia de plumas doradas que sube
  ascend: {
    gone: 1.3,
    look: (k) => ({ a: 1 - k * 0.2, s: 1 + k * 0.22, j: 0, rise: k * 0.05, fx: heaven }),
    at: [
      [0.15, (x, y, c) => spray(x, y - 0.01, 4, 0.05, 0.008, ['#fffbeb', c.a], 'feather', 1.6, false)],
      [0.55, (x, y, c) => {
        spray(x, y - 0.02, 5, 0.06, 0.009, ['#fde68a', c.b, '#fffbeb'], 'feather', 1.6, false);
      }],
      [0.95, (x, y, c) => spray(x, y - 0.03, 5, 0.07, 0.009, ['#fffbeb', c.a], 'feather', 1.6, true)],
      [1.3, (x, y, c, G) => {
        flashAt(x, y, 0.17);
        bigWave(G.skin, x, y, 0.46, 1.15); // las alas se abren por última vez, sobre todo el cielo
        spray(x, y, 14, 0.15, 0.0135, [c.a, '#fffbeb', c.b, '#fde68a'], 'feather', 2.6, true);
      }],
    ],
  },
};

// ─── Estado y ciclo ───────────────────────────────────────────────────────────────
let sparkT = 0;
let smokeT = 0;

export function initShipFx(G) {
  on('gameover', () => {
    // con tiempo límite, termina por tiempo: la nave sobrevive. Sin vidas → destrucción de la unidad
    if (G.modeCfg.time || G.lives > 0) return;
    const type = G.skin.death in DEATHS ? G.skin.death : 'breakup';
    G.death = { type, t: 0, done: 0, x: G.sat.x, y: G.sat.y };
    emit('shipDeath', { type, skin: G.skin.id, x: G.sat.x });
  });
}

// Duración hasta que la nave desaparece (main.js espera esto antes del informe final)
// (+0,7 s para ver los restos de la nave dispersarse antes del informe)
export const deathTime = (G) => (G.modeCfg.time || G.lives > 0 ? 0 : (DEATHS[G.skin.death] ?? DEATHS.breakup).gone + 0.7);

export function tickShipFx(G, dt) {
  const s = G.sat;
  updateWreck(dt);
  if (!G.death) clearWreck();
  if (G.death) {
    const D = DEATHS[G.death.type];
    G.death.t += dt;
    while (G.death.done < D.at.length && G.death.t >= D.at[G.death.done][0]) {
      D.at[G.death.done++][1](s.x, s.y, G.skin.colors, G);
      if (G.death.done === D.at.length) {
        // La nave se parte en pedazos reales de su diseño (js/game/wreck.js)
        spawnWreck(G, G.death.type);
        emit('shipGone', { type: G.death.type });
      }
    }
    return;
  }
  if (G.phase !== 'playing' || !s.dmg) return;
  // Chispas / partículas propias de cada unidad desde sus heridas (más con cada vida)
  const M = modelOf(G.skin);
  const c = G.skin.colors;
  const F = LEAKS[M.dmgStyle] ?? LEAKS.recon;
  if ((sparkT -= dt) <= 0) {
    sparkT = rand(0.45, 1.1) / s.dmg;
    const [px, py] = toWorld(G, ...M.dmg[(Math.random() * Math.min(s.dmg, M.dmg.length)) | 0]);
    F.spark(px, py, c, s);
  }
  // Humo / neblina desde el 2º daño
  if (s.dmg >= 2 && (smokeT -= dt) <= 0) {
    smokeT = rand(0.22, 0.45);
    const [px, py] = toWorld(G, ...M.dmg[1]);
    F.smoke(px, py, c, s);
  }
}

// Lo que suelta cada unidad dañada (acorde a su diseño y material)
const drift = (s) => [-(s.hvx ?? s.vx) * 0.2, -(s.hvy ?? s.vy) * 0.2];
const LEAKS = {
  // Recon: chispas de la malla de energía, lascas de cerámica y vaho cian
  recon: {
    spark: (x, y, c, s) => {
      burst(x, y, c.a, 3 + s.dmg, 0.18, 0.006, 0.3);
      if (Math.random() < 0.5) shard(x, y, rand(-0.1, 0.1), rand(-0.1, 0.1), 0.006, '#e8eef6', 'quad', 0.9);
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.02, '#a5f3fc', 0.7, 0.22),
  },
  // Espejos solares: gotas de plasma naranja y calima de calor
  nova: {
    spark: (x, y, c, s) => {
      for (let i = 0; i < 2 + s.dmg; i++) shard(x, y, rand(-0.06, 0.06), rand(0.04, 0.12), 0.006, i % 2 ? '#fb923c' : '#fde68a', 'drop', 0.7, true);
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.024, '#fb923c', 0.7, 0.16),
  },
  // Furtivo: píxeles del camuflaje que se desprenden y humo oscuro
  phantom: {
    spark: (x, y, c, s) => spray(x, y, 3 + s.dmg, 0.14, 0.005, [c.b, '#ffffff', '#334155'], 'quad', 0.6, true),
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.02, '#1e293b', 0.9, 0.35),
  },
  // Cristal: esquirlas prismáticas y destellos
  aurora: {
    spark: (x, y, c, s) => spray(x, y, 2 + s.dmg, 0.12, 0.007, [c.a, c.b, '#a5b4fc', '#ffffff'], 'sliver', 0.9, true),
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.02, c.leak, 0.8, 0.15),
  },
  // Fortaleza de tiempo: esquirlas de cristal que flotan lento, y vaho
  chrono: {
    spark: (x, y, c, s) => {
      shard(x, y, rand(-0.05, 0.05), rand(-0.05, 0.05), 0.008, c.b, 'sliver', 1.4);
      burst(x, y, c.a, 2 + s.dmg, 0.08, 0.005, 0.6);
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.02, '#e0f2fe', 0.8, 0.18),
  },
  // Nodriza: chispas verdes, gotas de fluido ámbar y humo gris
  warden: {
    spark: (x, y, c, s) => {
      burst(x, y, c.a, 3 + s.dmg, 0.16, 0.006, 0.35);
      if (Math.random() < 0.6) shard(x, y, rand(-0.03, 0.03), rand(0.05, 0.1), 0.006, c.leak, 'drop', 0.9);
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.022, '#52525b', 0.9, 0.3),
  },
  // Eléctrico: chispazos azules y blancos, y ozono (neblina azulada)
  volt: {
    spark: (x, y, c, s) => {
      burst(x, y, '#ffffff', 2, 0.3, 0.005, 0.18);
      burst(x, y, c.b, 4 + s.dmg, 0.28, 0.006, 0.25);
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.02, '#93c5fd', 0.7, 0.14),
  },
  // Vacío: motas absorbidas HACIA la herida y neblina violeta
  quantum: {
    spark: (x, y, c) => {
      for (let i = 0; i < 4; i++) {
        const a = rand(0, TAU);
        const d = 0.05;
        shard(x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * 0.08, -Math.sin(a) * 0.08, 0.005, i % 2 ? c.a : '#ffffff', 'quad', 0.6, true);
      }
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.02, c.b, 0.8, 0.16),
  },
  // Acorazado: brasas grandes, fogonazo y humo negro espeso
  titan: {
    spark: (x, y, c, s) => {
      burst(x, y, '#fb923c', 4 + s.dmg, 0.2, 0.009, 0.45);
      if (Math.random() < 0.3) burst(x, y, '#fde68a', 1, 0.001, 0.03, 0.15);
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.005, 0.028, '#292524', 1.1, 0.4),
  },
  // Luz astral: plumas de luz que caen y destellos dorados
  seraph: {
    spark: (x, y, c, s) => {
      shard(x, y, rand(-0.04, 0.04), rand(0.02, 0.06), 0.009, Math.random() < 0.5 ? c.a : '#fffbeb', 'sliver', 1.4, true);
      burst(x, y, '#fffbeb', 2 + s.dmg, 0.1, 0.005, 0.5);
    },
    smoke: (x, y, c, s) => cloud(x, y, ...drift(s), 0.004, 0.02, c.leak, 0.8, 0.14),
  },
};

// ¿Se dibuja la nave y cómo? (null = ya no existe)
export function deathLook(G) {
  if (!G.death) return { a: 1, s: 1, j: 0 };
  const D = DEATHS[G.death.type];
  if (G.death.t >= D.gone) return null;
  return D.look(G.death.t / D.gone, G.death.t);
}

// ─── Capas propias (coordenadas de mundo, en luz). u: mundo por unidad de modelo ───
const unitOf = (G) => U * G.ES * (modelOf(G.skin).scale ?? 1);
function lay(ctx, M, G, img, R, rot, a, sy = 1) {
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  stamp(ctx, M, img, G.sat.x, G.sat.y, R, rot, sy);
}
const imgs = (G, M, R) => {
  const px = scaleOf(M) * R;
  return [waveImg(G.skin.id, G.skin.colors, px), coreImg(G.skin.id, G.skin.colors, px)];
};
// Recon: tres notas; cada una, un frente que sale del diapasón
function resonate(ctx, M, G, k, t) {
  const [w] = imgs(G, M, 0.14);
  for (const [t0, a] of [[0, 0.5], [0.35, 0.75], [0.62, 1]]) {
    const q = (t - t0) / 0.33;
    if (q > 0 && q < 1) lay(ctx, M, G, w, 0.03 + q * 0.11, q * 0.4, a * (1 - q));
  }
}
// Phantom: líneas de fallo que recorren el casco
function unskin(ctx, M, G, k, t) {
  const [w, c] = imgs(G, M, 0.09);
  const u = unitOf(G);
  lay(ctx, M, G, w, u * (2.9 - k * 0.9), Math.floor(t * 14) * 0.7, 0.25 + k * 0.6);
  lay(ctx, M, G, c, u * (1.2 + ((t * 3) % 1) * 1.8), Math.floor(t * 20), 0.9);
}
// Tempest: el anillo de rayos se cierra sobre el lomo con cada celda
function cellsOut(ctx, M, G, k, t) {
  const q = (t % 0.25) / 0.25;
  lay(ctx, M, G, waveImg('volt', G.skin.colors, scaleOf(M) * 0.09, (t * 26) | 0), unitOf(G) * (3.4 - q * 2), t * 5, k * (0.3 + q * 0.7));
}
// Nova: los espejos buscan foco y la luz se concentra
function lastLight(ctx, M, G, k, t) {
  const [, c] = imgs(G, M, 0.1);
  lay(ctx, M, G, c, unitOf(G) * (4.4 - k * k * 4), -t * (2 + k * 9), 0.4 + k * 0.6);
  lay(ctx, M, G, c, unitOf(G) * (5.4 - k * k * 5), t * (1 + k * 7), k);
}
// Titan: galones al rojo que aprietan desde dentro y el aro de planchas que se marca
function meltdown(ctx, M, G, k, t) {
  const [w, c] = imgs(G, M, 0.1);
  const u = unitOf(G);
  lay(ctx, M, G, c, u * (1.1 + ((t * (1.5 + k * 3)) % 1) * 1.5), 0.39, 0.3 + k * 0.7);
  if (k > 0.55) lay(ctx, M, G, w, u * 2.1, 0, (k - 0.55) * 2 * (0.6 + 0.4 * Math.sin(t * 40)));
}
// Matriarch: los seis drones salen de sus celdas y se alejan en abanico
function exodus(ctx, M, G, k, t, rt) {
  ctx.globalCompositeOperation = 'source-over';
  const s = G.sat;
  for (let i = 0; i < 6; i++) {
    const q = Math.max(0, (t - 0.04 - (i % 3) * 0.09) / 0.8);
    if (q <= 0 || q >= 1) continue;
    const sd = i < 3 ? -1 : 1;
    const [x0, y0] = toWorld(G, sd * 1.32, [-0.62, -0.02, 0.58][i % 3]);
    const a = s.rot - Math.PI / 2 + sd * (0.35 + (i % 3) * 0.55) * Math.min(1, q * 2.2);
    const r = q * q * 0.36;
    ctx.globalAlpha = Math.min(1, (1 - q) * 3);
    hiveDrone(ctx, G.skin.colors, rt + i, x0 + Math.cos(a) * r, y0 + Math.sin(a) * r, a, 0.019, 1);
  }
  ctx.globalCompositeOperation = 'lighter';
}
// Chrono: los aros giran cada vez más lento, se paran en seco y tiemblan
function lastInstant(ctx, M, G, k, t) {
  const [w, c] = imgs(G, M, 0.12);
  const u = unitOf(G);
  const q = Math.min(1, k / 0.72);
  const a = (1 - (1 - q) ** 3) * -5; // hacia atrás, frenando
  const z = k > 0.72 ? Math.sin(t * 55) * 0.02 : 0;
  lay(ctx, M, G, w, u * 2.7, a + z, 0.35 + k * 0.5);
  lay(ctx, M, G, c, u * 3.5, -a * 0.8 - z, 0.3 + k * 0.6);
}
// Quantum: la materia cae hacia dentro, cada vez más deprisa
function swallow(ctx, M, G, k, t) {
  const [w, c] = imgs(G, M, 0.14);
  const u = unitOf(G);
  lay(ctx, M, G, c, u * 6 * (1 - k * 0.75), t * (3 + k * 9), 0.3 + k * 0.7);
  if (k > 0.55) lay(ctx, M, G, w, u * 5 * Math.max(0.02, 1 - (k - 0.55) / 0.45), -t * 3, 0.9);
}

// Aurora: la luz ya no cabe en el cristal: las hojas de color se afilan y giran cada vez más
function refract(ctx, M, G, k, t) {
  const [w, c] = imgs(G, M, 0.12);
  const u = unitOf(G);
  lay(ctx, M, G, c, u * (1.6 + k * 3.4), t * (1 + k * 5), 0.25 + k * 0.75);
  lay(ctx, M, G, c, u * (1.2 + k * 2.6), 1 - t * (1.4 + k * 6), k);
  if (k > 0.6) lay(ctx, M, G, w, u * (4.2 - ((k - 0.6) / 0.4) * 2.6), -t * 4, (k - 0.6) * 2.2);
}
// Seraph: el cielo se abre detrás y un pilar de luz baja a buscarla
function heaven(ctx, M, G, k, t) {
  const c = G.skin.colors;
  const { x, y } = G.sat;
  const R = 0.12 + 0.22 * Math.min(1, k * 1.6);
  ctx.globalAlpha = Math.min(1, k * 2.2);
  stamp(ctx, M, fxImg('sky', c, scaleOf(M) * 0.34, sky), x, y, R, t * 0.25);
  // el pilar cae desde fuera de la pantalla y se ensancha
  const q = Math.min(1, k * 1.8);
  const h = 0.62;
  const w = 0.05 + k * 0.11;
  ctx.globalAlpha = (0.35 + k * 0.65) * (0.92 + 0.08 * Math.sin(t * 21));
  ctx.drawImage(fxImg('pillar', c, scaleOf(M) * 0.3, pillar), x - w, y - h * 2 * q + 0.055, w * 2, h * 2 * q);
  lay(ctx, M, G, imgs(G, M, 0.1)[1], unitOf(G) * (5.2 - k * 1.4), -t * 0.7, k * 0.8);
}

// Capas extra de la secuencia (arcos, calor) en coordenadas de mundo
export function drawDeathOverlay(ctx, G, look, rt, lw) {
  const { x, y } = G.sat;
  const c = G.skin.colors;
  ctx.globalCompositeOperation = 'lighter';
  look.fx?.(ctx, ctx.getTransform(), G, G.death.t / DEATHS[G.death.type].gone, G.death.t, rt);
  if (look.arcs) {
    for (let i = 0; i < 3; i++) {
      const a = rt * 13 + i * 2.1;
      ctx.globalAlpha = 0.8;
      zigzag(ctx, x, y, x + Math.cos(a) * 0.07, y + Math.sin(a) * 0.07, i % 2 ? c.a : c.b, lw * 1.6, rt * 30 + i, 6, 0.5);
    }
  }
  if (look.heat) {
    ctx.globalAlpha = look.heat;
    ctx.drawImage(glowDot('#ffffff'), x - 0.06 * look.heat, y - 0.06 * look.heat, 0.12 * look.heat, 0.12 * look.heat);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
