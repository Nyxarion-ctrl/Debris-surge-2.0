// Efectos visuales de destrucción: cada familia se rompe a su manera, acorde a su diseño.
//   normal     chapa: esquirlas grises que giran + chispas blancas
//   satellite  electrónica: trozos naranja, vidrio solar azul y chispazos eléctricos
//   military   blindaje: fogonazo, bola de fuego y onda expansiva azul
//   special    cristal/energía: implosión cian, astillas de vidrio brillantes
//   ancient    reliquia: motas violeta que flotan despacio y anillos lentos (runas)
//   legendary  artefacto: rayos dorados, triple onda y lluvia de destellos
//   toxic      contenedor: nubes de gas verde que se expanden y gotas de ácido
//   meteor     roca: cada diseño a su manera (chispas de hierro, hielo, lava, hollín…)
//   (los tóxicos revientan tras su aviso: evento toxicBurst de hazardfx.js)
import { on } from '../core/events.js';
import { burst, ring, shard, cloud, chunkify, setFxSize, hzVis } from './particles.js';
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

// Trozos del propio dibujo (particles.chunkify): borde de rotura al rojo, helado o con
// energía según el material. Las mejoras no se trocean (son señales, no chatarra)
const HOT = {
  military: '#fb923c', special: '#67e8f9', ancient: '#c084fc', legendary: '#fde68a',
  h_magma: '#f97316', h_bolide: '#fb923c', h_comet: '#e0f2fe', h_pallasite: '#d9e29a', h_iron: '#fde68a',
  h_volatile: '#ef4444', h_shrapnel: '#e2e8f0', h_splitter: '#fb923c', h_chunk: '#fb923c', h_energy: '#67e8f9',
};
function breakApart(e) {
  if (e.kind === 'pu' || e.kind === 'hulk' || e.kind === 'unstable') return;
  const hot = HOT[e.id] ?? HOT[e.kind] ?? (e.kind === 'toxic' ? toxicLook(e.id)?.drop : null);
  chunkify(e, { hot, speed: e.kind === 'meteor' ? 0.2 : 0.15 });
}
// Desintegrado por una habilidad: sus trozos se consumen en ceniza de luz. Nada de nubes, gotas
// ni explosión: no queda nada que soltar
function ashes(e) {
  breakApart(e);
  const s = S(e);
  const hot = HOT[e.id] ?? (e.kind === 'toxic' ? toxicLook(e.id)?.drop : null) ?? e.color;
  burst(e.x, e.y, '#ffffff', 1, 0.001, 0.045 * s, 0.12);
  burst(e.x, e.y, hot, 9, 0.2, 0.006 * s, 0.55);
  ring(e.x, e.y, hot, 0.02 * s, -0.05, 0.3, 0.004);
}
const shatterFx = (e) => {
  breakApart(e);
  const hz = e.kind === 'meteor' || e.kind === 'toxic';
  if (hz) setFxSize(hzVis());
  (BREAK[e.kind] ?? BREAK.normal)(e);
  if (hz) setFxSize(1);
};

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
    // base común: polvo de roca y bloques que ruedan; el resto es propio de cada diseño
    cloud(e.x, e.y, (e.vx ?? 0) * 0.2, (e.vy ?? 0) * 0.2, 0.01, 0.05 * s, '#78716c', 1.1, 0.3);
    (METEOR_BREAK[e.d?.type.base ?? e.id] ?? METEOR_BREAK.h_pebble)(e, s);
    if (e.cls === 'large') {
      // roca pesada: más bloques y una onda de polvo
      spray(e, 6, 0.16, 0.012 * s, ['#44403c', '#57534e', '#292524'], 'rock', 1.4, false, 0.3);
      ring(e.x, e.y, '#d6d3d1', 0.02, 0.35 * s, 0.6, 0.008);
    } else if (e.cls === 'small') {
      // pedrusco rápido: chispas que siguen su trayectoria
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

// Rotura propia de cada meteoro (solo visual: el peligro lo ponen los especiales)
const METEOR_BREAK = {
  // condrita: se desgrana en cóndrulos claros y polvo beige
  h_pebble(e, s) {
    spray(e, 7, 0.24, 0.007 * s, ['#a8a29e', '#78716c', '#57534e'], 'rock', 1, false, 0.4);
    burst(e.x, e.y, '#f5f0e6', 10, 0.28, 0.004, 0.6);
    burst(e.x, e.y, '#fb923c', 6, 0.3, 0.006, 0.4);
    ring(e.x, e.y, '#e7e5e4', 0.008, 0.2 * s, 0.4, 0.004);
  },
  // hierro: fogonazo metálico, lluvia de chispas blancas y esquirlas que destellan
  h_iron(e, s) {
    burst(e.x, e.y, '#ffffff', 1, 0.001, 0.04 * s, 0.1);
    for (let i = 0; i < 12; i++) {
      const a = rand(0, TAU);
      const v = rand(0.25, 0.55);
      shard(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, 0.004, i % 3 ? '#fde68a' : '#ffffff', 'sliver', 0.45, true);
    }
    spray(e, 6, 0.22, 0.007 * s, ['#57534e', '#a8a29e', '#7c2d12'], ['quad', 'tri'], 1, false, 0.4);
    ring(e.x, e.y, '#e5e7eb', 0.008, 0.28 * s, 0.3, 0.004);
  },
  // palasita: cristales de olivino que salen brillando entre trozos de metal
  h_pallasite(e, s) {
    spray(e, 8, 0.26, 0.006 * s, ['#d6d378', '#a3a843', '#ecfccb'], 'sliver', 0.9, true, 0.3);
    spray(e, 5, 0.2, 0.008 * s, ['#4a4642', '#78716c'], ['quad', 'rock'], 1, false, 0.4);
    burst(e.x, e.y, '#fef9c3', 8, 0.3, 0.005, 0.5);
    ring(e.x, e.y, '#d9e29a', 0.008, 0.24 * s, 0.4, 0.004);
  },
  // carbonácea: se deshace en una nube negra de hollín con motas blancas
  h_carbon(e, s) {
    cloud(e.x, e.y, (e.vx ?? 0) * 0.15, (e.vy ?? 0) * 0.15, 0.01, 0.08 * s, '#1c1917', 1.6, 0.55);
    cloud(e.x, e.y, 0, 0, 0.01, 0.05 * s, '#44403c', 1.2, 0.35);
    spray(e, 7, 0.2, 0.007 * s, ['#292524', '#1c1917', '#44403c'], 'rock', 1.1, false, 0.4);
    burst(e.x, e.y, '#f5f5f4', 8, 0.22, 0.004, 0.7);
  },
  // cometa: estalla en hielo — esquirlas blancas y azules, vapor y anillo de escarcha
  h_comet(e, s) {
    burst(e.x, e.y, '#f0f9ff', 1, 0.001, 0.05 * s, 0.14);
    spray(e, 10, 0.3, 0.006 * s, ['#e0f2fe', '#bae6fd', '#ffffff'], 'sliver', 0.9, true, 0.3);
    cloud(e.x, e.y, (e.vx ?? 0) * 0.2, (e.vy ?? 0) * 0.2, 0.01, 0.09 * s, '#bae6fd', 1.5, 0.35);
    ring(e.x, e.y, '#e0f2fe', 0.01, 0.3 * s, 0.5, 0.005);
    burst(e.x, e.y, '#7dd3fc', 8, 0.25, 0.005, 0.6);
  },
  // magma: revienta en goterones de lava que se enfrían, brasas y humo
  h_magma(e, s) {
    burst(e.x, e.y, '#fff7d6', 1, 0.001, 0.05 * s, 0.14);
    for (let i = 0; i < 9; i++) {
      const a = rand(0, TAU);
      const v = rand(0.12, 0.3);
      shard(e.x, e.y, Math.cos(a) * v + (e.vx ?? 0) * 0.3, Math.sin(a) * v + (e.vy ?? 0) * 0.3, 0.009 * s, i % 3 ? '#f97316' : '#fde68a', 'rock', rand(0.8, 1.3), true);
    }
    spray(e, 5, 0.2, 0.009 * s, ['#292524', '#44403c'], 'rock', 1.2, false, 0.4);
    burst(e.x, e.y, '#fb923c', 14, 0.32, 0.007, 0.8);
    cloud(e.x, e.y, 0, 0, 0.01, 0.07 * s, '#3f2a20', 1.5, 0.4);
    ring(e.x, e.y, '#ea580c', 0.01, 0.3 * s, 0.45, 0.006);
  },
  // binario: las dos rocas se separan girando y el cuello se pulveriza
  h_binary(e, s) {
    const a = (e.rot ?? 0) + rand(-0.3, 0.3);
    for (const k of [-1, 1]) shard(e.x, e.y, Math.cos(a) * 0.12 * k, Math.sin(a) * 0.12 * k, 0.016 * s, '#57534e', 'rock', 1.3, false);
    spray(e, 6, 0.2, 0.007 * s, ['#78716c', '#a8a29e', '#44403c'], 'rock', 1, false, 0.4);
    cloud(e.x, e.y, 0, 0, 0.01, 0.07 * s, '#a8a29e', 1.2, 0.35);
    burst(e.x, e.y, '#fb923c', 8, 0.25, 0.006, 0.5);
  },
  // bólido: bola de fuego, onda expansiva y humo denso
  h_bolide(e, s) {
    burst(e.x, e.y, '#ffffff', 1, 0.001, 0.08 * s, 0.16);
    burst(e.x, e.y, '#f97316', 16, 0.3, 0.014 * s, 0.7);
    burst(e.x, e.y, '#fde68a', 8, 0.22, 0.01, 0.45);
    spray(e, 8, 0.26, 0.01 * s, ['#57534e', '#292524', '#7c2d12'], 'rock', 1.3, false, 0.4);
    cloud(e.x, e.y, (e.vx ?? 0) * 0.2, (e.vy ?? 0) * 0.2, 0.01, 0.1 * s, '#44403c', 1.8, 0.45);
    ring(e.x, e.y, '#fb923c', 0.01, 0.45 * s, 0.5, 0.008);
    ring(e.x, e.y, '#fff7ed', 0.01, 0.3 * s, 0.3, 0.004);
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
    cloud(e.x, e.y, 0, 0, 0.01, 0.1 * s, '#bae6fd', 1.4, 0.35); // azul hielo (antes turquesa: se leía como gas tóxico)
    spray(e, 7, 0.22, 0.005 * s, ['#e0f2fe', '#f0f9ff', '#7dd3fc'], 'sliver', 0.9, true, 0.1);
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
  if (e.mode === 'impact') {
    // contra el planeta: destello, chapas y humo van en la columna de planethit.js
    spray(e, 4, 0.26, 0.008 * s, ['#7c3aed', '#a78bfa', '#334155'], ['plate', 'rib'], 1.2, false, 0.3);
    return;
  }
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
  if (e.ground) {
    // contra el planeta: solo la onda (marca su alcance) y las placas; lo demás, planethit.js
    burst(e.x, e.y, '#fb923c', 12, R * 1.8, R * 0.07, 0.55);
    spray(e, 5, R * 2.2, 0.009, ['#52525b', '#a1a1aa', '#facc15'], ['hexp', 'plate'], 1.2, false, 0.2);
    ring(e.x, e.y, '#f43f5e', 0.01, R / 0.32, 0.32, 0.012);
    return;
  }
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
  // Un tóxico termina su aviso y revienta: su rotura propia (el peligro lo crea hazardfx.js)
  // (contra el planeta solo saltan sus trozos: nube, salpicadura y huella son de planethit.js)
  on('toxicBurst', (e) => (e.ground ? breakApart(e) : shatterFx(e)));
  // roto por un choque contra otra pieza sin puntos (chemistry.js): misma rotura
  on('shatter', (e) => shatterFx(e));
  // Absorber: chispa breve del color de la pieza (la recoge el campo, no se rompe)
  on('absorb', (e) => {
    burst(e.x, e.y, e.color, 6, 0.14, 0.011, 0.4);
    if (e.kind === 'legendary' || e.kind === 'ancient' || e.kind === 'oddity') ring(e.x, e.y, e.color, 0.008, 0.18, 0.5, 0.004);
  });
  // Expulsar: la pieza se destruye al cruzar el borde de la órbita. Un meteoro especial no:
  // la roca se queda un instante activando su habilidad (hazardfx.js) y su efecto la remata
  on('expel', (e) => {
    if (e.d?.gone && (e.kind === 'meteor' || e.kind === 'toxic' || e.kind === 'unstable')) return ashes(e);
    if (e.kind === 'meteor' && e.d?.special) return;
    if (e.kind === 'toxic' && e.d) return; // se rompe al soltar su peligro (toxicBurst)
    shatterFx(e);
  });
  // Cae al planeta: se quema en la atmósfera
  on('burn', (e) => {
    burst(e.x, e.y, e.color, 4, 0.08, 0.009, 0.35);
  });
  // Un peligro o un casco choca contra el planeta: su destrucción + golpe rojo
  // Choca contra el planeta: la pieza se rompe EN la superficie (punto de contacto); la
  // reacción del planeta (destello, onda, quemadura, eyecta) la dibuja planethit.js
  on('impact', (e) => {
    if (e.kind === 'meteor' && e.special) return; // su habilidad es la reacción
    if (e.kind === 'toxic' && e.d) return; // también suelta su peligro (toxicBurst)
    const r0 = Math.hypot(e.x, e.y) || 1;
    const nx = e.x / r0;
    const ny = e.y / r0;
    const R = (e.d?.r ?? 0) * 0.6 + r0;
    // sus trozos saltan hacia fuera; fuego, chorros, humo y huella los pone planethit.js
    breakApart({ ...e, x: nx * R, y: ny * R, vx: nx * 0.3, vy: ny * 0.3 });
  });
}
