// Efectos visuales de destrucción: cada familia se rompe a su manera, acorde a su diseño.
//   normal     chapa: esquirlas grises que giran + chispas blancas
//   satellite  electrónica: trozos naranja, vidrio solar azul y chispazos eléctricos
//   military   blindaje: fogonazo, bola de fuego y onda expansiva azul
//   special    cristal/energía: implosión cian, astillas de vidrio brillantes
//   ancient    reliquia: motas violeta que flotan despacio y anillos lentos (runas)
//   legendary  artefacto: rayos dorados, triple onda y lluvia de destellos
//   toxic      contenedor: nubes de gas verde que se expanden y gotas de ácido
//   meteor     roca: pedruscos que ruedan, brasas y nube de polvo
import { on } from '../core/events.js';
import { burst, ring, shard, cloud } from './particles.js';
import { rand, TAU } from './physics.js';
import { toxicLook } from './hazardfx.js';

// Esquirlas en abanico: dirección aleatoria + parte de la velocidad de la pieza
function spray(e, n, speed, size, colors, shape, life, glow = false, inherit = 0.35) {
  const vx0 = (e.vx ?? 0) * inherit;
  const vy0 = (e.vy ?? 0) * inherit;
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    const v = speed * rand(0.35, 1);
    const c = colors[i % colors.length];
    const sh = Array.isArray(shape) ? shape[i % shape.length] : shape;
    shard(e.x, e.y, vx0 + Math.cos(a) * v, vy0 + Math.sin(a) * v, size * rand(0.8, 1.7), c, sh, life, glow);
  }
}

const S = (e) => Math.max(0.7, Math.min(2, (e.r ?? 0.015) / 0.015)); // escala por tamaño

const BREAK = {
  normal(e) {
    const s = S(e);
    spray(e, 7, 0.22, 0.006 * s, ['#e2e8f0', '#94a3b8', '#64748b'], ['quad', 'tri', 'sliver'], 0.9);
    burst(e.x, e.y, '#ffffff', 6, 0.35, 0.006, 0.3);
    ring(e.x, e.y, '#cbd5e1', 0.006, 0.18, 0.3, 0.003);
  },
  satellite(e) {
    const s = S(e);
    spray(e, 5, 0.22, 0.006 * s, ['#fb923c', '#fdba74', '#78350f'], ['quad', 'tri'], 0.9);
    spray(e, 4, 0.26, 0.006 * s, ['#1d4ed8', '#60a5fa'], 'sliver', 0.8);
    burst(e.x, e.y, '#fde047', 9, 0.5, 0.006, 0.25);
    burst(e.x, e.y, '#67e8f9', 4, 0.4, 0.008, 0.2);
    ring(e.x, e.y, '#fb923c', 0.006, 0.2, 0.3, 0.003);
  },
  military(e) {
    const s = S(e);
    burst(e.x, e.y, '#ffffff', 1, 0.001, 0.06 * s, 0.14);
    burst(e.x, e.y, '#fb923c', 12, 0.25, 0.018 * s, 0.55);
    burst(e.x, e.y, '#fde68a', 6, 0.15, 0.012, 0.35);
    spray(e, 6, 0.3, 0.007 * s, ['#334155', '#64748b', '#1e293b'], ['quad', 'rock'], 1);
    cloud(e.x, e.y, (e.vx ?? 0) * 0.2, (e.vy ?? 0) * 0.2, 0.01, 0.05 * s, '#475569', 0.9, 0.35);
    ring(e.x, e.y, '#60a5fa', 0.01, 0.4 * s, 0.4, 0.007);
  },
  special(e) {
    const s = S(e);
    ring(e.x, e.y, '#a5f3fc', 0.05 * s, -0.12, 0.22, 0.004); // implosión
    ring(e.x, e.y, '#22d3ee', 0.006, 0.32 * s, 0.45, 0.006);
    spray(e, 9, 0.28, 0.006 * s, ['#a5f3fc', '#22d3ee', '#ecfeff'], 'sliver', 0.8, true, 0.2);
    burst(e.x, e.y, '#22d3ee', 10, 0.3, 0.008, 0.5);
  },
  ancient(e) {
    const s = S(e);
    spray(e, 12, 0.07, 0.005 * s, ['#e9d5ff', '#c084fc', '#a855f7'], 'rune', 1.6, true, 0.08);
    ring(e.x, e.y, '#c084fc', 0.01, 0.12, 1.1, 0.004);
    ring(e.x, e.y, '#e9d5ff', 0.01, 0.06, 1.4, 0.003);
    cloud(e.x, e.y, 0, 0, 0.01, 0.06 * s, '#7e22ce', 1.4, 0.3);
  },
  legendary(e) {
    burst(e.x, e.y, '#ffffff', 1, 0.001, 0.12, 0.2);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + rand(-0.1, 0.1);
      shard(e.x, e.y, Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.012, i % 2 ? '#fde68a' : '#fbbf24', 'ray', 0.7, true);
    }
    ring(e.x, e.y, '#fbbf24', 0.01, 0.55, 0.6, 0.01);
    ring(e.x, e.y, '#ffffff', 0.01, 0.35, 0.45, 0.005);
    ring(e.x, e.y, '#fde68a', 0.01, 0.2, 0.9, 0.004);
    burst(e.x, e.y, '#fde68a', 22, 0.4, 0.01, 1);
  },
  toxic(e) {
    const s = S(e);
    for (let i = 0; i < 3; i++) {
      const a = rand(0, TAU);
      cloud(e.x, e.y, Math.cos(a) * 0.04 + (e.vx ?? 0) * 0.15, Math.sin(a) * 0.04 + (e.vy ?? 0) * 0.15, 0.01, rand(0.04, 0.07) * s, i ? '#84cc16' : '#bef264', 1.3, 0.4);
    }
    spray(e, 9, 0.24, 0.004 * s, ['#d9f99d', '#a3e635'], 'rock', 0.8, true, 0.2);
    spray(e, 4, 0.2, 0.006 * s, ['#365314', '#3f3f46'], 'quad', 0.9);
    ring(e.x, e.y, '#a3e635', 0.008, 0.22, 0.4, 0.004);
    TOXIC_BREAK[e.id]?.(e, s, toxicLook(e.id));
  },
  meteor(e) {
    const s = S(e);
    spray(e, 8, 0.24, 0.008 * s, ['#57534e', '#44403c', '#78716c', '#292524'], 'rock', 1.1, false, 0.4);
    burst(e.x, e.y, '#fb923c', 12, 0.35, 0.008, 0.6, (e.vx ?? 0) * 0.3, (e.vy ?? 0) * 0.3);
    burst(e.x, e.y, '#fde68a', 5, 0.25, 0.006, 0.4);
    cloud(e.x, e.y, (e.vx ?? 0) * 0.2, (e.vy ?? 0) * 0.2, 0.01, 0.06 * s, '#78716c', 1.2, 0.35);
    ring(e.x, e.y, '#fb923c', 0.01, 0.25 * s, 0.45, 0.005);
    if (e.cls === 'large') {
      // roca pesada: más bloques, onda de polvo y brasas lentas
      spray(e, 6, 0.16, 0.012 * s, ['#44403c', '#57534e', '#292524'], 'rock', 1.4, false, 0.3);
      ring(e.x, e.y, '#d6d3d1', 0.02, 0.35 * s, 0.6, 0.008);
      burst(e.x, e.y, '#f97316', 8, 0.12, 0.012, 1);
    } else if (e.cls === 'small') {
      // pedrusco rápido: estalla en chispas que siguen su trayectoria
      burst(e.x, e.y, '#fff7ed', 8, 0.4, 0.004, 0.3, (e.vx ?? 0) * 0.5, (e.vy ?? 0) * 0.5);
    }
  },
  // Casco: ya no se deshace en partículas genéricas. Toda destrucción lo parte en fragmentos
  // físicos (shatter.js) y su efecto es el de la ruptura (hulkBreak, más abajo)
  hulk() {},
  // Núcleo: siempre estalla (orbital.explode); su efecto es el de la explosión (coreBlast)
  unstable() {},
  // fragmento de casco: chapa violeta y la última brasa de su rotura
  hulk_frag(e) {
    spray(e, 5, 0.22, 0.007, ['#a78bfa', '#4c1d95', '#64748b'], ['plate', 'quad'], 0.9);
    burst(e.x, e.y, '#fb923c', 5, 0.25, 0.006, 0.35);
    ring(e.x, e.y, '#a78bfa', 0.006, 0.2, 0.35, 0.004);
  },
  pu(e) {
    ring(e.x, e.y, e.color, 0.01, 0.25, 0.4, 0.005);
    burst(e.x, e.y, e.color, 10, 0.25, 0.01, 0.5);
  },
};

// Remate propio de cada residuo tóxico (gas, fluido o partícula característica)
const TOXIC_BREAK = {
  t_biobag(e, s, g) {
    burst(e.x, e.y, g.drop, 10, 0.18, 0.006, 0.9);
  },
  t_canister(e, s) {
    // descompresión: chorros blancos de alta presión
    for (let i = 0; i < 6; i++) {
      const a = rand(0, TAU);
      shard(e.x, e.y, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.006 * s, '#f1f5f9', 'sliver', 0.35, true);
    }
    cloud(e.x, e.y, 0, 0, 0.01, 0.09 * s, '#e2e8f0', 0.7, 0.3);
  },
  t_drum(e, s) {
    // bola de fuego química verde
    burst(e.x, e.y, '#ffffff', 1, 0.001, 0.05 * s, 0.12);
    burst(e.x, e.y, '#84cc16', 12, 0.22, 0.016 * s, 0.6);
    ring(e.x, e.y, '#d9f99d', 0.01, 0.35 * s, 0.4, 0.006);
  },
  t_nano(e, s) {
    // enjambre de nanitos que se dispersa despacio
    burst(e.x, e.y, '#e7e5e4', 18, 0.12, 0.004, 1.6);
    cloud(e.x, e.y, 0, 0, 0.01, 0.08 * s, '#57534e', 1.4, 0.3);
  },
  t_coolant(e, s) {
    // niebla criogénica y esquirlas de hielo
    cloud(e.x, e.y, 0, 0, 0.01, 0.1 * s, '#99f6e4', 1.4, 0.35);
    spray(e, 7, 0.22, 0.005 * s, ['#ccfbf1', '#f0fdfa', '#5eead4'], 'sliver', 0.9, true, 0.1);
  },
  t_sludge(e, s) {
    // goterones de lodo que se alejan despacio
    spray(e, 8, 0.12, 0.007 * s, ['#4d7c0f', '#65a30d', '#a3e635'], 'rock', 1.3, true, 0.15);
  },
  t_rtg(e, s) {
    // pulso de radiación: dos ondas amarillas y chispas
    ring(e.x, e.y, '#fde047', 0.01, 0.4 * s, 0.6, 0.006);
    ring(e.x, e.y, '#facc15', 0.01, 0.25 * s, 0.9, 0.004);
    burst(e.x, e.y, '#fef08a', 12, 0.35, 0.005, 0.5);
  },
  t_rod(e, s) {
    // destello Cherenkov y barras partidas
    burst(e.x, e.y, '#5eead4', 1, 0.001, 0.08 * s, 0.25);
    spray(e, 5, 0.25, 0.008 * s, ['#94a3b8', '#5eead4'], 'sliver', 1, true, 0.2);
    ring(e.x, e.y, '#2dd4bf', 0.01, 0.3 * s, 0.5, 0.006);
  },
};

// ─── Embestidas contra lo pesado (heavyhit.js) ──────────────────────────────────────
// Chispas que saltan hacia atrás desde el punto del golpe (hacia la nave), en abanico
function sparks(x, y, a, n, speed, color, spread = 1.2, life = 0.4) {
  for (let i = 0; i < n; i++) {
    const b = a + Math.PI + rand(-spread, spread);
    const v = speed * rand(0.4, 1);
    shard(x, y, Math.cos(b) * v, Math.sin(b) * v, rand(0.003, 0.006), color, 'sliver', life, true);
  }
}

// Casco agrietado: chispazo de metal contra metal y esquirlas de chapa (más en la etapa 2)
function hulkCrack(e) {
  const k = e.stage;
  sparks(e.x, e.y, e.a, 6 + k * 4, 0.35, '#fde68a');
  burst(e.x, e.y, '#ffffff', 1, 0.001, 0.025, 0.1);
  spray(e, 2 + k * 2, 0.16, 0.006, ['#a78bfa', '#4c1d95', '#334155'], ['plate', 'quad'], 0.8, false, 0);
  ring(e.x, e.y, '#c4b5fd', 0.006, 0.14 + k * 0.05, 0.3, 0.004);
  if (k >= 2) {
    burst(e.x, e.y, '#fb923c', 6, 0.18, 0.008, 0.4);
    cloud(e.x, e.y, 0, 0, 0.006, 0.03, '#475569', 0.9, 0.3);
  }
}

// Casco partido: destello, chapas y costillas que salen volando, brasas, humo y onda.
// Las 3 piezas grandes (fragmentos recolectables) ya se separan por su cuenta.
function hulkBreak(e) {
  const s = Math.max(0.8, Math.min(1.6, e.r / 0.029));
  burst(e.x, e.y, '#f5f3ff', 1, 0.001, 0.07 * s, 0.16);
  burst(e.x, e.y, '#c4b5fd', 12, 0.3, 0.012 * s, 0.5);
  spray(e, 7, 0.28, 0.008 * s, ['#7c3aed', '#4c1d95', '#a78bfa', '#334155'], ['plate', 'quad', 'tri'], 1.2, false, 0.3);
  spray(e, 3, 0.2, 0.007 * s, ['#c4b5fd', '#64748b'], 'rib', 1.2, false, 0.3);
  spray(e, 8, 0.32, 0.005, ['#fb923c', '#fde68a'], 'sliver', 0.7, true, 0.2);
  burst(e.x, e.y, '#fde68a', 10, 0.38, 0.005, 0.45);
  cloud(e.x, e.y, (e.vx ?? 0) * 0.3, (e.vy ?? 0) * 0.3, 0.01, 0.05 * s, '#3b2a6b', 1.1, 0.4);
  cloud(e.x, e.y, 0, 0, 0.01, 0.035 * s, '#475569', 1.4, 0.3);
  ring(e.x, e.y, '#a78bfa', 0.01, 0.32 * s, 0.5, 0.008);
  ring(e.x, e.y, '#fde68a', 0.008, 0.18 * s, 0.3, 0.004);
}

// Núcleo alterado: descarga eléctrica roja y chispas (la mecha se acorta)
function coreJolt(e) {
  sparks(e.x, e.y, e.a, 8, 0.4, '#fecdd3', 1.5, 0.35);
  burst(e.x, e.y, '#f43f5e', 8, 0.22, 0.009, 0.4);
  burst(e.x, e.y, '#ffffff', 1, 0.001, 0.03, 0.1);
  ring(e.x, e.y, '#f43f5e', 0.006, 0.22, 0.35, 0.005);
}

// Núcleo estalla: fogonazo blanco, bola de fuego roja, placas de contención (metal y franja
// de peligro), brasas, humo y la onda expansiva que llega justo al radio de la explosión
function coreBlast(e) {
  const R = e.r;
  burst(e.x, e.y, '#ffffff', 1, 0.001, R * 0.45, 0.16);
  burst(e.x, e.y, '#fff1f2', 6, 0.12, R * 0.12, 0.3);
  burst(e.x, e.y, '#f43f5e', 14, R * 1.4, R * 0.1, 0.65);
  burst(e.x, e.y, '#fb923c', 12, R * 1.8, R * 0.07, 0.55);
  spray(e, 6, R * 2.2, 0.009, ['#52525b', '#a1a1aa', '#facc15', '#27272a'], ['hexp', 'quad', 'plate'], 1.2, false, 0.2);
  spray(e, 10, R * 2.6, 0.006, ['#fb7185', '#fde68a'], 'sliver', 0.8, true, 0.1);
  cloud(e.x, e.y, 0, 0, R * 0.1, R * 0.7, '#4c0519', 1.4, 0.45);
  cloud(e.x, e.y, 0, 0, R * 0.05, R * 0.45, '#3f3f46', 1.8, 0.3);
  // arcos de energía que salen disparados en todas direcciones
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + rand(-0.15, 0.15);
    const v = R * rand(2.2, 3.4);
    shard(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, R * 0.05, i % 3 ? '#f43f5e' : '#fecdd3', 'ray', 0.45, true);
  }
  burst(e.x, e.y, '#ffe4e6', 14, R * 3, R * 0.025, 0.5);
  ring(e.x, e.y, '#f43f5e', 0.01, R / 0.32, 0.32, 0.012); // onda: llega a R en ~0,3 s
  ring(e.x, e.y, '#fecdd3', 0.01, R / 0.5, 0.5, 0.004);
  ring(e.x, e.y, '#fb923c', R * 0.2, R * 0.6, 0.9, 0.003); // eco lento
}

export function initFx() {
  on('hulkCrack', hulkCrack);
  on('hulkBreak', hulkBreak);
  on('coreJolt', coreJolt);
  on('explode', coreBlast);
  // Absorber: chispa breve del color de la pieza (la recoge el campo, no se rompe)
  on('absorb', (e) => {
    burst(e.x, e.y, e.color, 6, 0.14, 0.011, 0.4);
    if (e.kind === 'legendary' || e.kind === 'ancient') ring(e.x, e.y, e.color, 0.008, 0.18, 0.5, 0.004);
  });
  // Expulsar: la pieza se destruye al cruzar el borde de la órbita. Un meteoro especial no:
  // la roca se queda un instante activando su habilidad (hazardfx.js) y su efecto la remata
  on('expel', (e) => {
    if (e.kind === 'meteor' && e.d?.special) return;
    (BREAK[e.kind] ?? BREAK.normal)(e);
  });
  // Cae al planeta: se quema en la atmósfera
  on('burn', (e) => {
    burst(e.x, e.y, '#fb923c', 6, 0.08, 0.01, 0.4);
    burst(e.x, e.y, e.color, 3, 0.06, 0.008, 0.3);
  });
  // Un peligro o un casco choca contra el planeta: su destrucción + golpe rojo
  // Choca contra el planeta: la pieza se rompe EN la superficie (punto de contacto); la
  // reacción del planeta (destello, onda, quemadura, eyecta) la dibuja planethit.js
  on('impact', (e) => {
    if (e.kind === 'meteor' && e.special) return; // su habilidad es la reacción
    const r0 = Math.hypot(e.x, e.y) || 1;
    const R = (e.d?.r ?? 0) * 0.3 + Math.min(r0, 1);
    (BREAK[e.kind] ?? BREAK.normal)({ ...e, x: (e.x / r0) * R, y: (e.y / r0) * R, vx: 0, vy: 0 });
  });
}
