// Efectos de la nave del jugador:
//  · daño acumulativo en vivo: chispas y humo desde las heridas del modelo (más con cada vida)
//  · destrucción final EXCLUSIVA de cada unidad al perder la última vida, integrada al Game
//    Over existente (la pantalla final espera a que termine la secuencia)
//
// Cada secuencia es una línea de tiempo de datos: eventos [t, efecto] + cómo se ve la nave
// (alpha/escala/temblor) hasta que desaparece en `gone`. El sonido usa los mismos tiempos.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { burst, ring, shard, cloud } from './particles.js';
import { glowDot } from './sprites.js';
import { rand, TAU } from './physics.js';
import { modelOf, zigzag } from './ship.js';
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

// ─── Secuencias de destrucción ────────────────────────────────────────────────────
// look(k, t) → { a: alpha, s: escala, j: temblor } mientras la nave sigue visible
export const DEATHS = {
  // Recon: se parte por los puntos dañados y estalla dejando caer sus paneles
  breakup: {
    gone: 0.95,
    look: (k) => ({ a: 1, s: 1, j: k * 0.012 }),
    at: [
      [0.0, (x, y, c, G) => { const [px, py] = toWorld(G, ...modelOf(G.skin).dmg[0]); burst(px, py, '#fb923c', 10, 0.2, 0.01, 0.5); }],
      [0.35, (x, y, c, G) => { const [px, py] = toWorld(G, ...modelOf(G.skin).dmg[2]); burst(px, py, '#fde68a', 12, 0.25, 0.012, 0.5); }],
      [0.95, (x, y, c) => {
        burst(x, y, '#ffffff', 1, 0.001, 0.09, 0.18);
        burst(x, y, '#fb923c', 22, 0.35, 0.02, 0.8);
        cloud(x, y, 0, 0, 0.01, 0.08, '#475569', 1.6, 0.4);
        ring(x, y, c.a, 0.01, 0.45, 0.6, 0.008);
      }],
    ],
  },
  // Phantom: falla de camuflaje; se fragmenta en píxeles cian que se dispersan
  glitch: {
    gone: 0.8,
    look: (k, t) => ({ a: Math.sin(t * 60) > 0 ? 0.9 : 0.25, s: 1 + Math.sin(t * 47) * 0.06 * k, j: k * 0.008, glitch: true }),
    at: [
      [0.8, (x, y, c) => {
        spray(x, y, 14, 0.3, 0.005, [c.b, '#ecfeff', c.a], 'quad', 1, true);
        ring(x, y, c.b, 0.005, 0.5, 0.5, 0.004);
        ring(x, y, '#ffffff', 0.005, 0.25, 0.3, 0.003);
      }],
    ],
  },
  // Arc Tempest: sobrecarga eléctrica, arcos descontrolados y estallido PEM
  overload: {
    gone: 1.0,
    look: (k) => ({ a: 1, s: 1 + k * 0.08, j: k * 0.01, arcs: true }),
    at: [
      [0.3, (x, y, c) => burst(x, y, c.b, 8, 0.3, 0.006, 0.3)],
      [0.6, (x, y, c) => burst(x, y, c.b, 10, 0.35, 0.006, 0.3)],
      [1.0, (x, y, c) => {
        burst(x, y, '#ffffff', 1, 0.001, 0.12, 0.2);
        ring(x, y, c.a, 0.01, 0.8, 0.5, 0.012);
        ring(x, y, c.b, 0.01, 0.5, 0.4, 0.006);
        burst(x, y, c.b, 24, 0.55, 0.008, 0.5);
      }],
    ],
  },
  // Solar Nova: se recalienta hasta volverse blanca y estalla como una pequeña estrella
  solarflare: {
    gone: 1.1,
    look: (k) => ({ a: 1, s: 1 + k * 0.15, j: k * 0.006, heat: k }),
    at: [
      [1.1, (x, y, c) => {
        burst(x, y, '#ffffff', 1, 0.001, 0.16, 0.25);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          shard(x, y, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.014, i % 2 ? c.a : c.b, 'ray', 0.8, true);
        }
        burst(x, y, c.b, 26, 0.4, 0.016, 1);
        ring(x, y, c.a, 0.01, 0.6, 0.7, 0.012);
        cloud(x, y, 0, 0, 0.02, 0.12, c.b, 1.3, 0.35);
      }],
    ],
  },
  // Golden Titan: los motores revientan uno tras otro y el reactor se rompe
  reactor: {
    gone: 1.15,
    look: (k) => ({ a: 1, s: 1, j: 0.004 + k * 0.014 }),
    at: [
      [0.2, (x, y, c, G) => { const [px, py] = toWorld(G, -0.6, 1.0); burst(px, py, '#fb923c', 14, 0.25, 0.014, 0.6); cloud(px, py, 0, 0.05, 0.01, 0.04, '#57534e', 1.2, 0.4); }],
      [0.55, (x, y, c, G) => { const [px, py] = toWorld(G, 0.6, 1.0); burst(px, py, '#fb923c', 14, 0.25, 0.014, 0.6); cloud(px, py, 0, 0.05, 0.01, 0.04, '#57534e', 1.2, 0.4); }],
      [1.15, (x, y, c) => {
        burst(x, y, '#ffffff', 1, 0.001, 0.14, 0.22);
        burst(x, y, '#f97316', 30, 0.4, 0.024, 1);
        ring(x, y, c.a, 0.01, 0.7, 0.6, 0.014);
        cloud(x, y, 0, 0, 0.02, 0.12, '#44403c', 1.8, 0.45);
      }],
    ],
  },
  // Aurora Prism: el cristal se agrieta y estalla en esquirlas prismáticas
  shatter: {
    gone: 0.9,
    look: (k) => ({ a: 1, s: 1 - k * 0.05, j: k * 0.004 }),
    at: [
      [0.9, (x, y, c) => {
        spray(x, y, 10, 0.32, 0.008, [c.a, c.b, '#a5b4fc', '#ffffff'], 'sliver', 1.2, true);
        // trozos de la cuna y los largueros de platino
        spray(x, y, 5, 0.22, 0.008, ['#f8fafc', '#cbd5e1', '#94a3b8'], 'quad', 1.3);
        ring(x, y, c.a, 0.01, 0.4, 0.5, 0.006);
        ring(x, y, c.b, 0.01, 0.28, 0.6, 0.004);
        burst(x, y, '#ffffff', 10, 0.3, 0.008, 0.4);
      }],
    ],
  },
  // Warden Hive: los drones abandonan la nodriza y luego el panal explota
  scatter: {
    gone: 1.0,
    look: (k) => ({ a: 1, s: 1, j: k * 0.008, deployed: true }),
    at: [
      [0.05, (x, y, c) => spray(x, y, 6, 0.35, 0.011, [c.a], 'tri', 1.4)],
      [1.0, (x, y, c) => {
        burst(x, y, '#ffffff', 1, 0.001, 0.1, 0.2);
        burst(x, y, c.b, 22, 0.35, 0.018, 0.8);
        ring(x, y, c.a, 0.01, 0.45, 0.55, 0.008);
      }],
    ],
  },
  // Chrono Bastion: el tiempo se detiene, el reloj se rompe y los engranajes flotan lento
  rewind: {
    gone: 1.2,
    look: (k, t) => ({ a: 1, s: 1, j: 0, spin: t * t * 9 }),
    at: [
      [1.2, (x, y, c) => {
        for (let i = 0; i < 3; i++) ring(x, y, i ? c.b : c.a, 0.01, 0.05 + i * 0.04, 1.8, 0.006);
        spray(x, y, 8, 0.1, 0.01, [c.a, c.b, '#e0f2fe'], 'rune', 2.2, true);
        burst(x, y, '#e0f2fe', 14, 0.15, 0.01, 1.4);
      }],
    ],
  },
  // Quantum Void: implosión hacia su propio núcleo y estallido violeta
  collapse: {
    gone: 1.0,
    look: (k) => ({ a: 1, s: Math.max(0.02, 1 - k ** 2), j: 0 }),
    at: [
      [0.0, (x, y, c) => ring(x, y, c.a, 0.12, -0.11, 0.9, 0.006)],
      // las abrazaderas saltan antes del colapso: cobre y titanio despedidos, chispa de cristal
      [0.3, (x, y, c) => {
        spray(x, y, 6, 0.26, 0.009, ['#d97706', '#fbbf24', '#e2e8f0', '#7c3aed'], 'quad', 1.2);
        burst(x, y, c.b, 6, 0.22, 0.006, 0.4);
      }],
      [1.0, (x, y, c) => {
        ring(x, y, c.b, 0.005, 0.9, 0.6, 0.01);
        ring(x, y, c.a, 0.005, 0.55, 0.5, 0.006);
        burst(x, y, c.a, 26, 0.5, 0.01, 0.8);
      }],
    ],
  },
  // Seraph Ascendant: suelta plumas mientras se eleva en un pilar de luz, las seis alas se
  // abren en un destello y se disuelve en una lluvia de plumas doradas que sube
  ascend: {
    gone: 1.3,
    look: (k) => ({ a: 1 - k * 0.3, s: 1 + k * 0.25, j: 0, rise: k * 0.05, pillar: k }),
    at: [
      [0.15, (x, y, c) => spray(x, y - 0.01, 4, 0.05, 0.008, ['#fffbeb', c.a], 'feather', 1.6, false)],
      [0.55, (x, y, c) => {
        spray(x, y - 0.02, 5, 0.06, 0.009, ['#fde68a', c.b, '#fffbeb'], 'feather', 1.6, false);
        ring(x, y, c.b, 0.01, 0.22, 0.5, 0.004);
      }],
      [0.95, (x, y, c) => spray(x, y - 0.03, 5, 0.07, 0.009, ['#fffbeb', c.a], 'feather', 1.6, true)],
      [1.3, (x, y, c) => {
        burst(x, y, '#ffffff', 1, 0.001, 0.16, 0.3);
        // seis haces de luz donde estaban las alas
        for (const a of [-2.4, -1.85, -1.3, -0.74, -0.18, 0.37]) {
          const aa = a - 0.6;
          shard(x, y, Math.cos(aa) * 0.04, Math.sin(aa) * 0.04, 0.03, '#fffbeb', 'ray', 0.6, true);
          shard(x, y, Math.cos(Math.PI - aa) * 0.04, Math.sin(Math.PI - aa) * 0.04, 0.03, '#fffbeb', 'ray', 0.6, true);
        }
        spray(x, y, 14, 0.14, 0.012, [c.a, '#fffbeb', c.b, '#fde68a'], 'feather', 2.6, true);
        spray(x, y, 8, 0.12, 0.008, [c.a, '#fffbeb', c.b], 'sliver', 2.0, true);
        ring(x, y, c.a, 0.01, 0.7, 0.8, 0.01);
        ring(x, y, c.b, 0.01, 0.5, 0.65, 0.006);
        ring(x, y, '#ffffff', 0.01, 0.35, 0.5, 0.005);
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
  // Satélite: chispas, jirones de lámina dorada y vaho de refrigerante cian
  recon: {
    spark: (x, y, c, s) => {
      burst(x, y, '#fde68a', 3 + s.dmg, 0.18, 0.006, 0.3);
      if (Math.random() < 0.5) shard(x, y, rand(-0.1, 0.1), rand(-0.1, 0.1), 0.006, '#fbbf24', 'quad', 0.9);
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
  // Reloj: piezas de engranaje y runas que flotan lento, y vapor
  chrono: {
    spark: (x, y, c, s) => {
      shard(x, y, rand(-0.05, 0.05), rand(-0.05, 0.05), 0.008, '#d97706', 'tri', 1.4);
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

// Capas extra de la secuencia (arcos, calor, pilar de luz) en coordenadas de mundo
export function drawDeathOverlay(ctx, G, look, rt, lw) {
  const { x, y } = G.sat;
  const c = G.skin.colors;
  ctx.globalCompositeOperation = 'lighter';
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
  if (look.pillar) {
    const w = 0.03 * look.pillar;
    const gr = ctx.createLinearGradient(x, y - 1, x, y);
    gr.addColorStop(0, 'rgba(254,243,199,0)');
    gr.addColorStop(1, `rgba(254,243,199,${0.6 * look.pillar})`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = gr;
    ctx.fillRect(x - w, y - 1, w * 2, 1);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
