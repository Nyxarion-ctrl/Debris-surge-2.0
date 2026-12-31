// Comportamiento y vida propia de los peligros: tamaños de meteoro, meteoros especiales y
// emisiones de los tóxicos. Se engancha sin tocar el núcleo: spawn llama a initHazard,
// launch marca quién golpeó (d.hitBy) y el resto lo hace este módulo con sus eventos.
//
// METEOROS por clase (cada una con identidad propia, no una copia escalada):
//   small  pequeño y rápido · punta incandescente, estela larga y fina, zigzag nervioso
//   medium el diseño tal cual
//   large  grande y pesado · lento, borde fundido que gotea brasas, humo, casi sin desvío
// ESPECIALES (~22% desde la oleada 5, con aviso sutil antes de romperse):
//   volatile  núcleo que late rojo · al golpearlo se arma y estalla en una onda expansiva
//   shrapnel  púas de metal clavadas en su silueta · al romperse dispara esquirlas peligrosas
//   splitter  tres grietas al rojo · se parte en sus 3 trozos, que caen sobre el planeta y
//             dañan a la nave si la tocan (un misil o explosión lo pulveriza)
//   energy    vetas cian · con el pulso recarga energía; con proyectiles descarga un arco
// TÓXICOS: todos sueltan al destruirse su peligro propio (tras 0,38 s de aviso):
//   biobag nube de esporas · canister reventón a presión · drum salpicadura de ácido
//   nano nube de nanitos que se expande · coolant niebla criogénica que congela (frena)
//   sludge goterones de lodo pesado · rtg ondas de radiación · rod campo radiactivo
import { baked, bakedWeak } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { DV } from '../core/state.js';
import { emit, on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { blast } from './blasts.js';
import { aura, fog, front, ice, ZB } from './art/zones.js';
import { burst, ring, cloud, chunkify, chunks, setFxSize, hzVis, popup } from './particles.js';
import { glowDot, debrisSprite, SPRITE_PAD } from './sprites.js';
import { projBody, projStreak, placeImg, setProjRes, warmProj, BODY_R } from './projfx.js';
import { rand, TAU, radialImpulse } from './physics.js';
import { launch } from './orbital.js';
import { damage, newChain } from './scoring.js';
import { spawn, TYPES, kindOf, rockOf, sizeIn } from './entities.js';
import { seams, seamTurn } from './art/meteor.js';
import { breakPiece } from './chemistry.js';
import { hitHulk, jolt, CRIT } from './heavyhit.js';
import { setSpeed, clampSpeed, METEOR_CLASS } from '../config/speeds.js';

let G = null;
// Proyectiles dañinos al romperse un meteoro, según la plataforma (balance.js → shrapnel)
const SH = () => (G.touch ? B.shrapnel.touch : B.shrapnel.desk);
const SHARDS = []; // esquirlas peligrosas de los meteoros 'shrapnel'
const ARCS = []; // arcos de descarga de los meteoros 'energy'
const ZONES = []; // peligros de área de los tóxicos (esporas, frío, radiación, ondas)
const GLOBS = []; // gotas dañinas de los tóxicos (ácido, lodo, nanitos)
const PELLETS = []; // proyectiles de los meteoros al romperse: empujan (o queman) piezas
const SOOT = []; // nubes de hollín del meteoro carbonáceo: frenan las piezas que atrapan

const CLASSES = {
  small: { r: 0.72, mass: 0.45, speed: 1.35, spin: 1.8, wob: [0.012, 2.6] },
  medium: { r: 1, mass: 1, speed: 1, spin: 1, wob: [0.006, 1.6] },
  large: { r: 1.32, mass: 2.4, speed: 0.74, spin: 0.55, wob: [0.002, 0.9] },
};
const SPECIALS = [['volatile', 1], ['shrapnel', 0.8], ['splitter', 1], ['energy', 0.9]];
// Qué especiales encajan con cada meteoro (por su materia): antes se elegían al azar entre
// los cuatro y salían combinaciones sin sentido, como una roca de magma con púas de metal
// (que además perdía su lava al romperse). Ahora cada roca solo recibe los que le pegan:
//   metralla (púas de metal) → meteoros metálicos o pétreos duros
//   volátil (núcleo que late) → los que arden: magma, bólido y el carbonáceo
//   divisor (grietas al rojo) → rocas que se parten · energía (vetas cian) → metal y hielo
const SPECIAL_FIT = {
  h_pebble: ['shrapnel', 'splitter'],
  h_iron: ['shrapnel', 'energy'],
  h_pallasite: ['shrapnel', 'splitter', 'energy'],
  h_carbon: ['volatile', 'splitter'],
  h_comet: ['energy'],
  h_magma: ['volatile'],
  h_binary: ['shrapnel', 'splitter'],
  h_bolide: ['volatile'],
};
// Metal de las púas: cara a la luz, cara en sombra y arista
const SPIKE_TONE = ['#f8fafc', '#94a3b8', '#334155'];

// Da (o quita, con null) la habilidad a un meteoro: con ella cambia a su roca propia
export function setSpecial(d, sp) {
  d.special = sp;
  d.type = rockOf(d.type, sp);
}

export function initHazardFx(game) {
  G = game;
  on('expel', (e) => e.d && destroyed(e.d));
  // roto por un choque (chemistry.js): misma habilidad o efecto que al expulsarlo
  on('shatter', (e) => e.d && destroyed(e.d));
  // un meteoro especial que choca contra el planeta también suelta su habilidad (hacia fuera)
  on('impact', (e) => e.d && destroyed(e.d, true));
  // el pulso también desvía lo que sueltan los peligros (ver deflect)
  on('pulse', deflect);
  warmProj(G.dpr);
}

// ─── EL PULSO DESVÍA LO QUE SUELTAN LOS PELIGROS ─────────────────────────────────────
// La onda de choque empuja todo lo que es materia: trozos y brasas de meteoro, púas de
// metralla, gotas de ácido y lodo (el lodo pesa y se mueve menos) y las nubes de esporas,
// nanitos y niebla criogénica (se apartan y se dispersan antes). La radiación no es materia:
// sus ondas y su campo no se mueven (hay que esquivarlos).
// Lo desviado no daña a la nave durante SAFE s (va teñido de cian) y, si choca con piezas
// del anillo, las lanza en una cadena del jugador.
const SAFE = 0.6;
const ENERGY_PTS = 40; // puntos por oleada si el meteoro de energía te encuentra con la energía llena
const DEFL_COL = '#a5f3fc';
const DEFL = { pellet: 0.5, shard: 0.6, acid: 0.42, sludge: 0.22, zone: 0.12 };
let energyBar = null;
const bar = () => (energyBar ??= document.querySelector('[data-hud="energy"]')?.parentElement ?? null);
function deflect(e) {
  if (!G || G.phase !== 'playing') return;
  const R = e.r * 1.1;
  const kc = Math.min(1.25, 0.6 + 0.45 * (e.charge ?? 1)); // más carga, más desvío
  let id = 0;
  let n = 0;
  let sparks = G.touch ? 4 : 7;
  const push = (p, k, extra = 0) => {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d >= R + extra) return false;
    const nx = d > 1e-6 ? dx / d : 1;
    const ny = d > 1e-6 ? dy / d : 0;
    // rebote: se invierte lo que venía hacia la nave y se suma el empuje hacia fuera
    const vn = p.vx * nx + p.vy * ny;
    if (vn < 0) {
      p.vx -= 1.8 * vn * nx;
      p.vy -= 1.8 * vn * ny;
    }
    const f = k * kc * (1 - 0.55 * Math.min(1, d / (R + extra)));
    p.vx += nx * f;
    p.vy += ny * f;
    if (sparks-- > 0) burst(p.x, p.y, '#a5f3fc', 3, 0.16, 0.004, 0.3, nx * 0.1, ny * 0.1);
    n++;
    return true;
  };
  for (const p of PELLETS) {
    if (!push(p, DEFL.pellet)) continue;
    p.safe = SAFE;
    p.player = true;
    p.chain = id ||= newChain(G); // lo que golpee ahora es cadena del jugador
    p.life = Math.max(p.life, p.t + 0.9);
    p.shipHit = false;
  }
  for (const p of SHARDS) {
    if (!push(p, DEFL.shard)) continue;
    p.safe = SAFE;
    p.defl = id ||= newChain(G);
    p.life = Math.max(p.life, 0.9);
  }
  for (const p of GLOBS) {
    if (!push(p, p.k === 'sludge' ? DEFL.sludge : DEFL.acid)) continue;
    p.safe = SAFE;
    p.player = true;
    p.life = Math.max(p.life, p.t + 0.8);
  }
  for (const z of ZONES) {
    if (z.k !== 'spore' && z.k !== 'nano' && z.k !== 'cryo') continue;
    if (!push(z, DEFL.zone, z.r)) continue;
    // la onda la dispersa: más pequeña y se disipa antes
    z.R *= 0.65;
    z.r = Math.min(z.r, z.R);
    z.life = Math.min(z.life, z.t + Math.max(0.7, (z.life - z.t) * 0.55));
  }
  if (!n) return;
  emit('clank', { x: e.x, y: e.y });
  emit('deflect', { n });
  popup(e.x, e.y - 0.07, t('hz.deflect'), '#a5f3fc', 15);
}

// ¿Viene algo dañino hacia la nave? (tarjeta de novedad del desvío: game/coach.js)
export function threatsNear(sat, R) {
  const near = (p) => {
    const dx = sat.x - p.x;
    const dy = sat.y - p.y;
    return dx * dx + dy * dy < R * R && p.vx * dx + p.vy * dy > 0;
  };
  for (const p of PELLETS) if (p.k !== 'lobe' && !p.cold && !(p.safe > 0) && near(p)) return true;
  for (const p of SHARDS) if (!(p.safe > 0) && near(p)) return true;
  for (const p of GLOBS) if (!p.cold && !(p.safe > 0) && near(p)) return true;
  return false;
}

// Barra de energía del HUD: brillo al recargar (meteoro de energía) o parpadeo mientras
// la radiación la drena. Solo se toca el DOM al cambiar de estado.
let drainOn = false;
let chargeT = 0;
function barDrain(on) {
  if (on === drainOn) return;
  drainOn = on;
  bar()?.classList.toggle('is-drain', on);
  document.querySelector('.ctrl--pulse')?.classList.toggle('is-drain', on);
}
// ─── TROZOS SUELTOS CONTRA PELIGROS DEL ANILLO ────────────────────────────────────────
// Perdigones, púas y gotas también reaccionan con lo que golpean (como los choques de
// chemistry.js): el tóxico se perfora y suelta su peligro, el núcleo inestable entra en
// cuenta crítica y el casco se va agrietando (3 trozos = 1 golpe). Puntúa solo si lo
// provocó el jugador (trozo desviado con el pulso); si no, se rompe sin puntos.
// Devuelve true si el trozo se queda ahí (se consume).
function strikeHazard(o, x, y, player, chain, power = 1) {
  const k = kindOf(o.type);
  o.mine = player;
  if (player) o.lit = true;
  if (k === 'toxic') {
    if (player && chain) o.chain = chain;
    breakPiece(G, o, player && G.phase === 'playing');
    emit('chem', { k: 'pierce', x, j: 0.3 });
    return true;
  }
  if (k === 'unstable') {
    jolt(o, CRIT.t, x, y);
    return true;
  }
  if (k === 'hulk') {
    o.pelHits = (o.pelHits || 0) + power;
    if (o.pelHits >= 3) {
      o.pelHits = 0;
      hitHulk(G, o, x, y);
    }
    return true;
  }
  return false;
}

// ─── CHOQUE DE LO SUELTO CONTRA LAS PIEZAS ────────────────────────────────────────────
// Una sola fórmula para todo lo que salta de algo roto (trozos, perdigones, púas, lóbulos, gotas):
// choque de dos cuerpos con su masa m y su velocidad, en la dirección en que se tocan. La pieza
// sale empujada tanto como pese el que le da y lo rápido que venga, y él rebota o se frena.
//   m: masa de lo suelto (una pieza común pesa ≈ 1) · e: rebote · chain: cadena del jugador (0: de nadie)
// Devuelve la velocidad que gana la pieza
const LOOSE_M = { pebble: 0.55, crystal: 0.5, lava: 0.8, spike: 0.55, acid: 0.2, sludge: 0.45 };
const solid = (o) => !o.dead && (o.state === 'orbit' || o.state === 'incoming') && !o.frozen;
// se tocan cuando se tocan los DIBUJOS (la pieza se ve algo mayor que su radio)
const touching = (o, x, y, r) => {
  const dx = o.x - x;
  const dy = o.y - y;
  const R = o.r * Math.min(DV, 1.15) * 0.95 + r;
  return dx * dx + dy * dy < R * R;
};
function knock(o, p, m, e, chain, by) {
  const L = Math.hypot(o.x - p.x, o.y - p.y) || 1e-6;
  const v = Math.hypot(p.vx, p.vy) || 1e-6;
  // dirección del golpe: entre los centros, cargada hacia donde iba (son piezas irregulares)
  let nx = (o.x - p.x) / L + (p.vx / v) * 0.6;
  let ny = (o.y - p.y) / L + (p.vy / v) * 0.6;
  const n = Math.hypot(nx, ny) || 1;
  nx /= n;
  ny /= n;
  const rel = (p.vx - o.vx) * nx + (p.vy - o.vy) * ny;
  if (rel <= 0) return 0; // ya se alejan
  const J = ((1 + e) * rel) / (1 / m + 1 / o.mass);
  const dv = J / o.mass;
  // lo que viene lanzado contra el planeta solo pierde su rumbo si el golpe es de verdad fuerte
  const steady = o.type.id === 'hulk' || (o.ballistic && dv < 0.35 * Math.hypot(o.vx, o.vy));
  o.vx += nx * dv;
  o.vy += ny * dv;
  p.vx -= (nx * J) / m;
  p.vy -= (ny * J) / m;
  if (chain) launch(o, chain, by);
  else if (!steady && dv > 0.03 && !(o.pushT > 0 && o.mine)) launch(o, 0, by); // (la que lanzó el jugador sigue siendo suya)
  return dv;
}

// Trozos de lo que se rompe (particles.chunkify): empujan y rebotan, pero no perforan nada ni
// dañan a la nave, que los aparta. Pierden fuerza en cada golpe y al tercero se deshacen
function updateChunks() {
  const s = G.sat;
  const sr = B.sat.r * G.ES;
  for (const c of chunks) {
    if (c.life < c.max * 0.2 || c.hits > 2) continue;
    if (c.x * c.x + c.y * c.y < G.planetR * G.planetR) {
      c.life = Math.min(c.life, 0.08);
      blast('dust', c.x, c.y, { k: 0.5 });
      continue;
    }
    if (G.phase === 'playing' && c.max - c.life > 0.08) {
      const dx = c.x - s.x;
      const dy = c.y - s.y;
      const L = Math.hypot(dx, dy) || 1e-6;
      const vn = ((c.vx - s.vx) * dx + (c.vy - s.vy) * dy) / L;
      if (L < sr + c.rad && vn < 0) {
        c.vx -= (1.5 * vn * dx) / L;
        c.vy -= (1.5 * vn * dy) / L;
      }
    }
    for (const o of G.debris) {
      if (o === c.last || o.type.pu || !solid(o) || !touching(o, c.x, c.y, c.rad)) continue;
      const dv = knock(o, c, c.m, 0.55, 0, 'meteor');
      if (!dv) continue;
      c.last = o; // no lo repite mientras se separan
      c.vr = -c.vr * 0.8;
      if (++c.hits > 2) c.life = Math.min(c.life, 0.25);
      if (dv > 0.02) {
        blast('dust', (c.x + o.x) / 2, (c.y + o.y) / 2, { k: 0.45 });
        emit('clank', { x: c.x, y: c.y });
      }
      break;
    }
  }
}

function barCharge() {
  const b = bar();
  if (!b) return;
  b.classList.remove('is-charge');
  void b.offsetWidth;
  b.classList.add('is-charge');
  clearTimeout(chargeT);
  chargeT = setTimeout(() => b.classList.remove('is-charge'), 800);
}
// ─── LAS HABILIDADES CONTRA LO QUE SUELTAN LOS PELIGROS ───────────────────────────────
// Trozos, gotas, nubes, radiación y rocas a punto de activarse también son materia (o luz) que
// una habilidad puede deshacer, apartar, tragar o detener. fn(p, r, k) decide con la geometría
// de cada habilidad (game/abilities.js) y devuelve true para destruirlo.
//   k: 'bit' perdigón, púa o gota · 'zone' nube · 'ray' radiación · 'pend' a punto de soltar lo suyo
export function eachLoose(fn) {
  if (!G) return;
  const c = G.skin?.colors?.a ?? '#ffffff';
  const puff = (p, n = 3) => burst(p.x, p.y, c, G.touch ? Math.ceil(n / 2) : n, 0.1, 0.005, 0.3);
  for (const p of SHARDS) if (p.life > 0 && fn(p, 0.004, 'bit')) { p.life = 0; p.fx = true; puff(p); }
  for (const L of [PELLETS, GLOBS]) for (const p of L) if (p.t < p.life && fn(p, p.r, 'bit')) { p.life = 0; p.fx = true; puff(p); }
  for (const L of [ZONES, SOOT]) for (const z of L) {
    if (z.gone || z.t >= z.life || !fn(z, z.r, z.k === 'wave' || z.k === 'field' ? 'ray' : 'zone')) continue;
    // se deshace en un instante y desde ya no hace nada
    z.gone = true;
    z.still = false;
    z.life = Math.min(z.life, z.t + 0.22);
    if (z.w) z.w.hit = true;
    puff(z, 8);
  }
  for (let i = PENDING.length - 1; i >= 0; i--) {
    const s = PENDING[i].s;
    if (!fn(s, s.r, 'pend', PENDING[i])) continue;
    PENDING.splice(i, 1); // deshecha antes de soltar nada
    chunkify(s, { hot: c, speed: 0.18 });
    puff(s, 8);
  }
}
// Aparta algo suelto desde (x, y) con fuerza f. Queda del lado del jugador, como con el pulso
export function tossLoose(p, k, x, y, f, chain) {
  const dx = p.x - x;
  const dy = p.y - y;
  const L = Math.hypot(dx, dy) || 1;
  const v = k === 'zone' ? f * 0.25 : f;
  p.vx = (dx / L) * v;
  p.vy = (dy / L) * v;
  if (k === 'zone') {
    p.R *= 0.65;
    p.r = Math.min(p.r, p.R);
    p.life = Math.min(p.life, p.t + 0.9);
    return;
  }
  p.safe = SAFE;
  if (p.t === undefined) { // púa: su vida es lo que le queda
    p.defl = chain;
    p.life = Math.max(p.life, 0.9);
  } else {
    p.player = true;
    if (p.hit) p.chain = chain;
    p.life = Math.max(p.life, p.t + 0.9);
  }
}

export function clearHazardFx() {
  SHARDS.length = 0;
  ARCS.length = 0;
  PENDING.length = 0;
  ZONES.length = 0;
  GLOBS.length = 0;
  PELLETS.length = 0;
  SOOT.length = 0;
  if (G?.sat) {
    G.sat.frz = 0;
    G.sat.radK = 0;
  }
  barDrain(false);
}

function pick(list) {
  let t = 0;
  for (const [, w] of list) t += w;
  let r = Math.random() * t;
  for (const [k, w] of list) if ((r -= w) <= 0) return k;
  return list[0][0];
}

// Al crear una pieza: clase de tamaño, especial y parámetros de movimiento
export function initHazard(game, d, inRing) {
  G = game;
  d.cls = d.special = null;
  d.wo = d.flash = d.armT = d.leakT = d.awake = d.fragT = 0;
  d.hitNew = d.detonated = d.spent = d.fragment = d.gone = false;
  d.hitBy = '';
  if (d.type.group === 'toxic') {
    d.leakT = rand(0.2, 1);
    return;
  }
  if (d.type.group !== 'meteor' || d.fragment) return;
  const roll = Math.random();
  const big = d.type.big; // bólidos y binarios ya son grandes por diseño
  d.cls = big ? (roll < 0.5 ? 'large' : 'medium') : roll < 0.3 ? 'small' : roll < 0.78 ? 'medium' : 'large';
  const c = CLASSES[d.cls];
  // en pantallas pequeñas el meteoro grande crece menos (ya viene aumentado por G.ES)
  d.r *= d.cls === 'large' && G.ES > 1.2 ? B.touch.bigMax : c.r;
  d.mass *= c.mass;
  d.vr *= c.spin * rand(0.8, 1.2);
  d.wob = [c.wob[0] * rand(0.7, 1.3), c.wob[1] * rand(0.8, 1.25), rand(0, TAU)];
  if (!inRing && d.ballistic) {
    // ajuste suave por tamaño, siempre dentro de los límites de los meteoros (config/speeds.js)
    setSpeed(d, clampSpeed(Math.hypot(d.vx, d.vy) * METEOR_CLASS[d.cls], d.type));
  }
  // especiales desde la oleada 4 (cuando empiezan los meteoros) y algo más frecuentes
  if (G.wave?.n >= 4 && Math.random() < 0.3) {
    const fit = SPECIAL_FIT[d.type.id];
    const list = SPECIALS.filter(([k]) => (!fit || fit.includes(k)) && !(d.cls === 'small' && k === 'splitter'));
    if (list.length) setSpecial(d, pick(list));
  }
}

// ─── Simulación ─────────────────────────────────────────────────────────────────────
// todo lo que sueltan los peligros se dibuja a su tamaño visible (particles.hzVis)
export function updateHazardFx(dt) {
  setFxSize(hzVis());
  try {
    updateHazardFx0(dt);
  } finally {
    setFxSize(1);
  }
}
function updateHazardFx0(dt) {
  if (!G) return;
  const t = G.t;
  for (const d of G.debris) {
    if (d.dead || !d.type) continue;
    if (d.flash > 0) d.flash -= dt;
    if (d.awake > 0) d.awake += dt;
    // golpe recibido: reacción según el tipo
    if (d.hitNew) {
      d.hitNew = false;
      hitReaction(d);
    }
    if (d.cls && d.ballistic && d.wob) {
      // zigzag controlado: la velocidad perpendicular oscila y su integral está acotada
      const L = Math.hypot(d.vx, d.vy) || 1;
      const px = -d.vy / L;
      const py = d.vx / L;
      const [A, w, ph] = d.wob;
      const off = A * w * Math.cos(t * w + ph);
      d.vx += px * (off - d.wo);
      d.vy += py * (off - d.wo);
      d.wo = off;
      // el grande suelta brasas y humo; el pequeño chispas finas (en calidad Ligera, menos)
      const fx = G.quality === 'low' ? 0.35 : 1;
      if (d.cls === 'large' && Math.random() < dt * 4 * fx) burst(d.x, d.y, '#fb923c', 1, 0.03, d.r * 0.25, 0.5, -d.vx * 0.3, -d.vy * 0.3);
      if (d.cls === 'large' && fx === 1 && Math.random() < dt * 1.2) cloud(d.x, d.y, -d.vx * 0.15, -d.vy * 0.15, d.r * 0.3, d.r * 1.4, '#57534e', 0.9, 0.18);
      if (d.cls === 'small' && Math.random() < dt * 3 * fx) burst(d.x, d.y, '#fde68a', 1, 0.02, d.r * 0.2, 0.25, -d.vx * 0.4, -d.vy * 0.4);
    }
    // tóxicos: fugas de gas periódicas mientras vuelan (más si están dañados)
    if (d.type.group === 'toxic' && (d.leakT -= dt * (d.awake ? 2.5 : 1)) <= 0) {
      d.leakT = rand(0.7, 1.4) * (G.quality === 'low' ? 2 : 1);
      const a = d.rot + rand(0, TAU);
      cloud(d.x + Math.cos(a) * d.r * 0.6, d.y + Math.sin(a) * d.r * 0.6, Math.cos(a) * 0.012 + d.vx * 0.4, Math.sin(a) * 0.012 + d.vy * 0.4, d.r * 0.2, d.r * 1.3, TOXIC[d.type.id]?.gas ?? '#84cc16', 1, 0.16);
    }
    // volátil armado: cuenta atrás y estalla donde esté
    if (d.armT > 0 && !d.frozen && !(d.caught > t) && (d.armT -= dt) <= 0 && !d.dead && d.state !== 'absorbing') detonate(d);
  }
  updateChunks();
  updateToxic(dt);
  updateMeteorFx(dt);
  // esquirlas peligrosas
  const s = G.sat;
  const sr = B.sat.r * G.ES * 0.8;
  for (const p of SHARDS) {
    if (p.still) continue; // detenido por la Cronostasis
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.safe > 0) p.safe -= dt;
    // la púa se clava en la primera pieza que toca: la empuja (y si la desvió el pulso, la
    // lanza en una cadena del jugador); en un peligro, lo perfora / altera / agrieta
    if (p.t0 === undefined) p.t0 = p.life;
    if (intoPlanet(p, 'spike')) continue;
    if (p.t0 - p.life > 0.06) {
      for (const o of G.debris) {
        if (!solid(o) || !touching(o, p.x, p.y, 0.004 * SH().size * (p.sc ?? 1))) continue;
        if (!strikeHazard(o, p.x, p.y, !!p.defl, p.defl)) {
          knock(o, p, LOOSE_M.spike * (p.sc ?? 1) ** 2 * (p.defl ? 1.6 : 1), 0.3, p.defl, 'meteor'); // se clava: casi no rebota
          emit('clank', { x: p.x, y: p.y });
        }
        impactFx(p.x, p.y, p.vx, p.vy, 'spike', false);
        p.fx = true;
        p.life = 0;
        break;
      }
      if (p.life <= 0) continue;
    }
    if (G.phase === 'playing' && !(p.safe > 0) && Math.hypot(p.x - s.x, p.y - s.y) < sr + 0.004 * SH().size * (p.sc ?? 1)) {
      p.life = 0;
      p.fx = true;
      impactFx(p.x, p.y, p.vx, p.vy, 'spike', true);
      damage(G, s.x, s.y);
    }
  }
  if (SHARDS.length)
    for (let i = SHARDS.length - 1; i >= 0; i--) {
      if (SHARDS[i].life > 0) continue;
      if (!SHARDS[i].fx) fizzle(SHARDS[i].x, SHARDS[i].y, 'spike');
      SHARDS.splice(i, 1);
    }
  for (let i = PENDING.length - 1; i >= 0; i--) {
    const p = PENDING[i];
    if (p.still) continue;
    if ((p.t += dt) >= p.dur) {
      PENDING.splice(i, 1);
      fire(p.s);
    }
  }
  for (const a of ARCS) a.t += dt;
  if (ARCS.length) for (let i = ARCS.length - 1; i >= 0; i--) if (ARCS[i].t > 0.35) ARCS.splice(i, 1);
}

function hitReaction(d) {
  if (d.hitBy === 'overload') return;
  d.flash = 0.15;
  if (d.type.group === 'toxic') {
    // perforado: chorro de gas y gotas en la dirección del golpe
    const g = TOXIC[d.type.id] ?? TOXIC.t_drum;
    d.awake = d.awake || 0.001;
    blast('leak', d.x, d.y, { color: g.gas, r: d.r, vx: d.vx, vy: d.vy });
    emit('hz', { k: 'leak', x: d.x, id: d.type.id });
  } else if (d.type.group === 'meteor') {
    blast('dust', d.x, d.y, { r: d.r, vx: d.vx, vy: d.vy, a: 0.8 });
    if (d.special) {
      if (!d.awake) emit('hz', { k: 'arm', x: d.x, sp: d.special });
      d.awake = d.awake || 0.001;
      if (d.special === 'volatile' && !d.armT) d.armT = d.hitBy === 'tracer' ? 0.05 : 0.55; // el cañón lo detona al instante
    }
  }
}

// ─── HABILIDADES ESPECIALES DE LOS METEOROS ──────────────────────────────────────
// volatile · shrapnel · splitter · energy (aparecen desde la oleada 4, ~30 % de los
// meteoros; se reconocen en vuelo por su detalle propio: núcleo que late, púas, grietas
// brillantes o vetas eléctricas).
// Secuencia al destruirse (expulsado, desintegrado o contra el planeta):
//   1 se detecta  →  2 ACTIVACIÓN visible (0,3 s: la roca queda en su sitio y tiembla con su
//   aviso propio y su sonido)  →  3 efecto exclusivo (partículas, luz y sonido propios)  →
//   4 se aplica la habilidad  →  5 termina. Cada especial se activa una sola vez (d.spent).
const PENDING = []; // activaciones en curso: { t, dur, s (copia de la roca), at }
const ACT = 0.3;

function snap(d) {
  return { x: d.x, y: d.y, r: d.r, vx: d.vx, vy: d.vy, rot: d.rot, cls: d.cls, special: d.special, mass: d.mass, by: d.hitBy, chain: d.mine ? d.chain || newChain(G) : 0, type: d.type, variant: d.variant, live: d };
}

// Volátil armado por un golpe: estalla donde esté cuando se acaba su cuenta
function detonate(d) {
  if (d.detonated) return;
  d.detonated = true;
  d.spent = true;
  volatileFx(snap(d));
  if (d.state === 'orbit' && !d.dead) breakPiece(G, d, d.mine);
}

// Destrucción: arranca la activación (atPlanet: chocó contra el planeta)
function destroyed(d, atPlanet = false) {
  setFxSize(hzVis());
  try {
    destroyed0(d, atPlanet);
  } finally {
    setFxSize(1);
  }
}
function destroyed0(d, atPlanet) {
  if (d.type?.group === 'toxic' && !d.spent && TOX_SP[d.type.id]) return toxicDestroyed(d, atPlanet);
  if (d.type?.group === 'meteor' && !d.special && !d.spent && !atPlanet && !d.fragment) {
    d.spent = true;
    return meteorEffect(d);
  }
  if (!d.special || d.spent) return;
  d.spent = true;
  const sn = snap(d);
  if (atPlanet) {
    // en la superficie: la habilidad se suelta hacia fuera del planeta
    const r0 = Math.hypot(d.x, d.y) || 1;
    sn.x = (d.x / r0) * (G.planetR + d.r);
    sn.y = (d.y / r0) * (G.planetR + d.r);
    sn.out = true;
  } else if (d.hitBy === 'ability') sn.out = true; // lanzado por una habilidad: lo suyo sale con su impulso, hacia fuera
  PENDING.push({ t: 0, dur: d.special === 'volatile' ? ACT * 1.3 : ACT, s: sn });
  emit('hz', { k: 'charge', x: sn.x, sp: d.special });
}

const SP_HOT = { volatile: '#ef4444', shrapnel: '#e2e8f0', splitter: '#fb923c', energy: '#67e8f9' };
function fire(s) {
  if (s.tox) return toxicRelease(s);
  // la roca se parte en trozos de su dibujo con el borde del color de su habilidad
  chunkify(s, { hot: SP_HOT[s.special], speed: 0.27 });
  switch (s.special) {
    case 'volatile':
      volatileFx(s);
      break;
    case 'shrapnel':
      shrapnelFx(s);
      break;
    case 'splitter':
      if (s.by === 'missile' || s.by === 'blast' || s.by === 'ability') {
        // pulverizado por una explosión o habilidad: polvo y lluvia de chispas
        blast('pulverize', s.x, s.y, { r: s.r });
        emit('hz', { k: 'pulverize', x: s.x });
      } else split(s);
      break;
    case 'energy':
      energyFx(s);
      break;
  }
}

// VOLÁTIL: fogonazo blanco, bola de fuego roja que se expande, doble onda y brasas.
// Lanza lo cercano (carambolas) y daña a la nave si está encima.
function volatileFx(s) {
  const R = 0.14 + s.r * 2;
  const id = s.chain; // 0: se rompió solo, lo que empuje no puntúa
  for (const o of G.debris) {
    if (o === s.live || o.dead || o.state !== 'orbit') continue;
    if (radialImpulse(o, s.x, s.y, R, 0.45) > 0) launch(o, id, 'blast');
  }
  blast('volatile', s.x, s.y, { R });
  emit('hz', { k: 'volatile', x: s.x });
  emit('hzShake', 0.35);
  const sat = G.sat;
  if (G.phase === 'playing' && Math.hypot(sat.x - s.x, sat.y - s.y) < R * SH().blastHit) damage(G, sat.x, sat.y);
}

// METRALLA: estallido metálico seco y abanico de esquirlas incandescentes (peligrosas;
// cantidad, velocidad y alcance según la plataforma: balance.js → shrapnel).
// Expulsada, el abanico apunta hacia dentro; contra el planeta, hacia fuera.
// LO QUE SUELTA VA CON SU TALLA. Tamaño real del meteoro respecto a su diseño (pequeño ×0,72 ·
// mediano ×1 · grande ×1,32 o ×1,16 en celular): una roca pequeña suelta pocos trozos y menudos; una
// grande, más, mayores y más pesados, y su onda llega más lejos
//   sizeK: tamaño de cada trozo, dibujo y golpe · countK: cuántos de más o de menos
//   reachK: alcance de su onda o su nube (crece menos que la roca)
const sizeK = (s) => Math.max(0.6, Math.min(1.5, s.r / sizeIn(G.ES, s.type)));

const countK = (s, n) => (n < 3 ? n : s.cls === 'large' ? n + (G.touch ? 1 : 2) : s.cls === 'small' ? Math.max(3, n - 2) : n);
const reachK = (s) => sizeK(s) ** 0.7;

function shrapnelFx(s) {
  const base = s.out ? Math.atan2(s.y, s.x) : Math.atan2(-s.y, -s.x);
  const S = SH();
  const n = countK(s, S.n.shrapnel);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.32 * (S.fan ?? 1) + rand(-0.08, 0.08);
    const v = 0.32 * S.speed;
    SHARDS.push({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, life: 1.5 * S.life, sc: sizeK(s) });
  }
  blast('shrapnel', s.x, s.y, { r: s.r });
  emit('hz', { k: 'shrapnel', x: s.x });
}

// ENERGÍA: descarga eléctrica. Con pulso o embestida recarga a la nave; si no, arcos a
// las dos piezas más cercanas, que salen lanzadas.
function energyFx(s) {
  const sat = G.sat;
  if (s.by === 'pulse' || s.by === 'ram') {
    // lo rompiste tú: el rayo es una RECARGA para la nave (no un ataque)
    ARCS.push({ pts: zig(s.x, s.y, sat.x, sat.y), t: 0, c: '#67e8f9' });
    blast('charge', sat.x, sat.y);
    if ((sat.energy ?? 0) >= 0.95) {
      // con la energía ya llena no se pierde: se convierte en puntos
      const pts = ENERGY_PTS * Math.max(1, G.wave?.n ?? 1);
      G.score += pts;
      popup(sat.x, sat.y - 0.06, `+${pts.toLocaleString()}`, '#67e8f9', 17);
    } else {
      sat.energy = Math.min(1, (sat.energy ?? 0) + 0.35);
      popup(sat.x, sat.y - 0.06, t('hz.energy'), '#67e8f9', 15);
    }
    if (G.phase === 'playing') barCharge();
    emit('hz', { k: 'energy', x: s.x, gain: true });
  } else {
    // lo rompió otra cosa: descarga sobre las 2 piezas más cercanas, que salen lanzadas
    const near = G.debris.filter((o) => o !== s.live && !o.dead && o.state === 'orbit' && o.type.id !== 'hulk').sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y)).slice(0, 2);
    const id = s.chain;
    let hit = 0;
    for (const o of near) {
      if (Math.hypot(o.x - s.x, o.y - s.y) > 0.45) continue;
      ARCS.push({ pts: zig(s.x, s.y, o.x, o.y), t: 0, c: '#a5f3fc' });
      radialImpulse(o, s.x, s.y, 0.6, 0.55);
      launch(o, id, 'arc');
      blast('charge', o.x, o.y, { r: o.r, k: 0.7 });
      hit++;
    }
    if (hit) popup(s.x, s.y - 0.05, t('hz.discharge'), '#a5f3fc', 15);
    emit('hz', { k: 'energy', x: s.x, gain: false });
  }
  blast('energy', s.x, s.y, { r: s.r });
}

// AVISO DE ACTIVACIÓN (0,3–0,4 s): la pieza sigue en su sitio, tiembla (los tóxicos se hinchan) y
// su aviso propio se cierra o crece sobre ella (art/zones.js · aura). Tres imágenes
const SP_GLOW = { volatile: '#ef4444', shrapnel: '#fde68a', splitter: '#fb923c', energy: '#22d3ee' };
function drawPending(ctx, rt) {
  const M = WM;
  for (const p of PENDING) {
    const s = p.s;
    const k = Math.min(1, p.t / p.dur);
    const C = s.tox ? TOX_SP[s.tox] : null;
    const j = s.r * (C ? 0.08 * (C.shake ?? 1) : 0.12) * k;
    const x = s.x + Math.sin(rt * 90) * j;
    const y = s.y + Math.cos(rt * 77) * j;
    const r = s.r * 1.15 * (C ? 1 + (C.swell ?? 0.05) * k : 1);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1 - k * 0.3;
    const img = debrisSprite(s.type, s.variant, s.r * DV * G.S * G.dpr);
    if (img) placeImg(ctx, M, img, x, y, s.rot, r, r, -SPRITE_PAD, -SPRITE_PAD, SPRITE_PAD * 2, SPRITE_PAD * 2);
    ctx.globalCompositeOperation = 'lighter';
    const g = s.r * (0.8 + 2 * k);
    ctx.globalAlpha = 0.3 + 0.6 * k;
    placeImg(ctx, M, glowDot(C?.col ?? SP_GLOW[s.special]), x, y, 0, g, g, -1, -1, 2, 2);
    const a = aura(s.tox ?? s.special);
    if (!a) continue;
    const R = s.r * (a.A.from + (a.A.to - a.A.from) * k);
    ctx.globalAlpha = 0.35 + 0.65 * k;
    placeImg(ctx, M, a.img, x, y, a.A.aim ? inward(s) : s.rot + rt * 2.5, R, R, -ZB, -ZB, ZB * 2, ZB * 2);
  }
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  ctx.globalAlpha = 1;
}

function zig(x0, y0, x1, y1) {
  const pts = [x0, y0];
  const n = 7;
  const L = Math.hypot(x1 - x0, y1 - y0) || 1;
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const j = rand(-0.12, 0.12) * L * 0.25;
    pts.push(x0 + (x1 - x0) * k - ((y1 - y0) / L) * j, y0 + (y1 - y0) * k + ((x1 - x0) / L) * j);
  }
  pts.push(x1, y1);
  return pts;
}

// Fragmentos: se parte en sus TRES trozos (las tres grietas que se le veían). Salen desde
// donde se rompió, en abanico cerrado hacia el planeta (o hacia fuera si se rompió contra él): son
// meteoros pequeños de verdad, dañan al planeta si llegan y a la nave si la tocan; hay
// que desviarlos otra vez (cada uno puntúa). Se crean aunque el campo esté lleno.
function split(d) {
  const n = 3;
  const r0 = Math.hypot(d.x, d.y) || 1;
  const ux = d.x / r0;
  const uy = d.y / r0;
  // contra el planeta los trozos rebotan hacia fuera
  const dir = d.out ? -1 : 1;
  const base = Math.atan2(-uy * dir, -ux * dir);
  const R = Math.min(Math.max(r0, (G.ringIn ?? B.geo.ringIn) * 1.1), B.geo.escape * 0.96);
  const v = B.spawn.meteorSpeed * 0.55;
  for (let i = 0; i < n; i++) {
    const f = spawn(G, TYPES.h_pebble, true, true);
    if (!f) break;
    f.fragment = true;
    f.cls = 'small';
    f.special = null;
    f.type = rockOf(TYPES.h_pebble, 'chunk'); // una de sus tres cuñas
    f.variant = i;
    f.r = Math.max(0.012 * G.ES, d.r * 0.58); // tres trozos suman la roca de la que salen
    f.mass = d.mass / 3;
    // contra el planeta: abanico de ±24° hacia fuera. Si no, cada trozo apunta a un punto
    // distinto del disco del planeta (centro y dos flancos): si nadie los desvía, llegan
    const pr = G.planetR ?? B.geo.planetR;
    const a = d.out ? base + (i - 1) * 0.42 : base + Math.atan2((i - 1) * pr * 0.62, R);
    // nacen separados alrededor del punto de rotura, cada uno en su dirección
    f.x = ux * R + Math.cos(a + Math.PI / 2) * (i - 1) * d.r * 0.9;
    f.y = uy * R + Math.sin(a + Math.PI / 2) * (i - 1) * d.r * 0.9;
    f.vx = Math.cos(a) * v;
    f.vy = Math.sin(a) * v;
    f.ballistic = true;
    f.state = 'orbit';
    f.wob = [0.006, 2.2, rand(0, TAU)];
    f.wo = 0;
    f.fragT = G.t; // borde al rojo que se enfría
  }
  blast('splitter', d.x, d.y, { r: d.r });
  emit('hz', { k: 'split', x: d.x });
}

// ─── EFECTO PROPIO DE CADA METEORO AL ROMPERSE (sin especial) ───────────────────────
// Actúa sobre las PIEZAS del anillo, a favor del jugador si sabe usarlo (las piezas que
// salen despedidas cuentan como carambola de la misma cadena), y sobre la nave si está cerca:
// los perdigones de la condrita, los cristales de la palasita y la lava del magma DAÑAN al
// tocarla; las ondas del hierro, el cometa y el bólido y los lóbulos del binario la EMPUJAN.
//   pebble    lluvia de cóndrulos: perdigones hacia dentro que empujan lo que tocan
//   iron      onda magnética: empuja hacia fuera las piezas cercanas
//   pallasite cristales de olivino que atraviesan hasta 3 piezas cada uno
//   carbon    nube de hollín que frena y retiene las piezas (más fáciles de recoger)
//   comet     escarcha: congela un momento las piezas cercanas (quietas, con hielo encima)
//   magma     goterones de lava que funden la chatarra ligera que tocan (puntúa)
//   binary    se separa en sus dos lóbulos, que salen como dos bolas de demolición
//   bolide    onda de choque grande que barre el anillo hacia fuera

// ─── IMPACTO DE PROYECTILES ─────────────────────────────────────────────────────────
// Al chocar (nave, pieza o casco) cada proyectil revienta según su material, hacia atrás; al
// agotarse en vuelo se deshace en polvo (art/blasts.js: i_*)
function impactFx(x, y, vx, vy, k, strong) {
  blast(`i_${k}`, x, y, { rot: Math.atan2(-vy, -vx), k: (strong ? 1.45 : 1) * (G.touch ? 1.15 : 1) });
}
function fizzle(x, y, k) {
  blast(k === 'acid' || k === 'sludge' ? 'fizz' : 'dust', x, y, { k: 0.6 });
}

// Trozo, púa o gota contra el planeta: entra apenas en la superficie y se deshace ahí, con un
// destello de su color hacia fuera. No le hace daño (solo lo hace una pieza entera)
const TOUCH = { pebble: '#fdba74', crystal: '#d9f99d', lava: '#fb923c', lobe: '#d6d3d1', spike: '#fdba74', acid: '#e4ff4d', sludge: '#c3e02e' };
function intoPlanet(p, k) {
  const q = G.planetR * 0.97;
  if (p.x * p.x + p.y * p.y > q * q) return false;
  const L = Math.hypot(p.x, p.y) || 1;
  const nx = p.x / L;
  const ny = p.y / L;
  const x = nx * q;
  const y = ny * q;
  impactFx(x, y, -nx, -ny, k, true);
  burst(x, y, TOUCH[k], G.touch ? 3 : 6, 0.12, 0.004, 0.4, nx * 0.07, ny * 0.07);
  p.life = 0;
  p.fx = true;
  return true;
}

// Onda de choque que alcanza a la nave: la empuja hacia fuera un poco (no la daña). Más
// fuerte cuanto más cerca; así una nave quieta junto a la explosión sale desplazada
function shoveShip(x, y, R, k) {
  const sat = G.sat;
  if (G.phase !== 'playing') return;
  const dx = sat.x - x;
  const dy = sat.y - y;
  const dd = Math.hypot(dx, dy);
  if (dd >= R) return;
  const f = k * (0.4 + 0.6 * (1 - dd / R));
  sat.kx = (sat.kx || 0) + (dx / (dd || 1)) * f;
  sat.ky = (sat.ky || 0) + (dy / (dd || 1)) * f;
  emit('hzShake', 0.1 + 0.1 * k);
}

// los dos cuerpos del binario en su dibujo (art/meteor.js · h_binary): centro y radio, y lo que se
// recorta de él para cada uno
const LOBES = [[-0.42, 0.06, 0.56], [0.58, -0.1, 0.4]];

function meteorEffect(d) {
  const id = d.type.id;
  const chain = d.mine ? d.chain || newChain(G) : 0; // de la onda; los trozos sueltos no son de nadie hasta que los desvía el pulso
  const x = d.x;
  const y = d.y;
  // hacia dentro del anillo (o hacia fuera si lo lanzó una habilidad: conserva su impulso)
  const base = d.hitBy === 'ability' ? Math.atan2(y, x) : Math.atan2(-y, -x);
  const sk = sizeK(d); // trozos al tamaño real de este meteoro
  const wk = reachK(d);
  const pel = (n, spread, v, r, k, extra = {}) => {
    // los que DAÑAN a la nave (perdigón, cristal, lava): alcance, velocidad y cantidad
    // controlados por plataforma (balance.js → shrapnel). Los lóbulos del binario no
    const S = SH();
    const harm = k in S.n;
    if (harm) {
      n = countK(d, S.n[k]);
      v *= S.speed;
    }
    const life = (extra.life ?? 1.6) * (harm ? S.life : 1);
    const fan = S.fan ?? 1; // celular: abanico más abierto para que no salgan pegados
    for (let i = 0; i < n; i++) {
      const a = base + (n > 1 ? (i - (n - 1) / 2) * spread * fan : 0) + rand(-0.05, 0.05);
      // celular: velocidades escalonadas (uno sí, uno no) para que se separen también en fondo
      const sp = v * (fan > 1 ? (i % 2 ? 1.1 : 0.88) * rand(0.95, 1.05) : rand(0.85, 1.15));
      PELLETS.push({ k, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: r * sk * G.ES * (harm ? S.size : 1), m: LOOSE_M[k] * sk * sk, t: 0, chain: 0, rot: rand(0, TAU), vr: rand(-6, 6), pierce: 0, hit: new Set(), v: i % 3, ...extra, life });
    }
  };
  switch (id) {
    case 'h_pebble':
      pel(6, 0.16, 0.42, 0.0052, 'pebble', { pierce: 1 }); // rebotan una vez
      break;
    case 'h_iron': {
      const R = 0.14 * wk;
      for (const o of G.debris) {
        if (o === d || o.dead || o.state !== 'orbit') continue;
        if (radialImpulse(o, x, y, R, 0.35) > 0) launch(o, chain, 'meteor');
      }
      ring(x, y, '#fde68a', 0.01, R / 0.28, 0.28, 0.006); // hasta dónde empuja
      shoveShip(x, y, R, 0.8 * wk);
      break;
    }
    case 'h_pallasite':
      pel(4, 0.28, 0.5, 0.0048, 'crystal', { pierce: 3, life: 1.3 });
      break;
    case 'h_carbon':
      SOOT.push({ x, y, vx: Math.cos(base) * 0.05, vy: Math.sin(base) * 0.05, r: 0.02, R: 0.1 * wk, t: 0, life: 3 });
      break;
    case 'h_comet': {
      const R = 0.13 * wk;
      for (const o of G.debris) {
        if (o === d || o.dead || (o.state !== 'orbit' && o.state !== 'incoming') || o.type.id === 'hulk') continue;
        if (Math.hypot(o.x - x, o.y - y) < R) o.iceT = 1.8; // a cámara lenta (orbital.js)
      }
      ring(x, y, '#e0f2fe', 0.01, R / 0.35, 0.35, 0.005);
      shoveShip(x, y, R, 0.5 * wk);
      break;
    }
    case 'h_magma':
      // goterones pesados pero con impulso, como los trozos de los demás meteoros
      pel(5, 0.3, 0.42, 0.0072, 'lava', { life: 1.9 });
      break;
    case 'h_binary': // sus dos cuerpos se sueltan: cada uno, desde donde estaba y con su tamaño y su peso
      LOBES.forEach(([lx, ly, lr], i) => {
        const [c, s] = [Math.cos(d.rot), Math.sin(d.rot)];
        const [ox, oy] = [(lx * c - ly * s) * d.r, (lx * s + ly * c) * d.r];
        const L = Math.hypot(ox, oy) || 1;
        const v = 0.2 * SH().speed / 0.6;
        const out = i ? 0.17 : 0.1; // el pequeño sale más rápido: el empujón se reparte según el peso
        PELLETS.push({ k: 'lobe', x: x + ox, y: y + oy, vx: Math.cos(base) * v + (ox / L) * out, vy: Math.sin(base) * v + (oy / L) * out, r: d.r * lr, v: i, of: d.variant, m: d.mass * (i ? 0.34 : 0.66), t: 0, chain: 0, rot: d.rot, vr: (i ? -1.8 : 1.1) * (Math.random() < 0.5 ? -1 : 1), pierce: 2, hit: new Set([d]), life: 2.2 * SH().life });
      });
      break;
    case 'h_bolide': {
      const R = 0.24 * wk;
      for (const o of G.debris) {
        if (o === d || o.dead || o.state !== 'orbit') continue;
        if (radialImpulse(o, x, y, R, 0.5) > 0) launch(o, chain, 'meteor');
      }
      ring(x, y, '#fb923c', 0.01, R / 0.3, 0.3, 0.01);
      emit('hzShake', 0.2);
      shoveShip(x, y, R, 1.3 * wk);
      break;
    }
  }
  emit('hz', { k: 'mfx', x, id });
}

// Celular: los proyectiles de una misma rotura se apartan entre sí al salir (no viajan
// pegados en racimo). Solo los recién lanzados, en parejas cercanas: barato.
// Tamaño visible de cada proyectil respecto a su radio de daño, por tipo y plataforma
// (balance.js: vk / gv). Calibrado para que el trozo se vea claramente más pequeño que
// la roca o el barril que lo suelta (≈ 0,4–0,6 de su radio), nunca menor que su área de daño.
const pelVis = (p) => (p.k === 'lobe' ? DV : SH().vk?.[p.k] ?? SH().vis);
const globVis = (p) => G.ES * (TH().gv?.[p.k] ?? TH().size * hzVis());

function spread(list, vis) {
  // vis(p): factor de tamaño visible de cada proyectil
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.t > 0.9) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.t > 0.9) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const m = (a.r * vis(a) + b.r * vis(b)) * 1.35;
      const d2 = dx * dx + dy * dy;
      if (d2 >= m * m || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const k = ((m - d) / d) * 0.5;
      a.x -= dx * k;
      a.y -= dy * k;
      b.x += dx * k;
      b.y += dy * k;
    }
  }
}

function updateMeteorFx(dt) {
  if (PELLETS.length > CAP.pellets) PELLETS.splice(0, PELLETS.length - CAP.pellets);
  if (SOOT.length > CAP.soot) SOOT.splice(0, SOOT.length - CAP.soot);
  for (const p of PELLETS) {
    if (p.still) continue;
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const f = Math.exp(-(p.k === 'lava' ? 0.65 : 0.5) * dt); // la lava se frena algo antes
    p.vx *= f;
    p.vy *= f;
    p.rot += p.vr * dt;
    if (p.safe > 0) p.safe -= dt;
    if (intoPlanet(p, p.k)) continue;
    // fuego contra hielo: la lava que entra en la niebla criogénica se apaga (vapor) y queda
    // como una roca fría que ya no quema ni daña
    if (p.k === 'lava' && !p.cold && inCryo(p.x, p.y)) {
      p.cold = true;
      p.k = 'pebble';
      p.vx *= 0.45;
      p.vy *= 0.45;
      p.life = Math.min(p.life, p.t + 0.9);
      blast('steam', p.x, p.y, { R: 0.045 });
      steam(p.x);
    }
    // brasas que caen detrás de la lava mientras vuela (menos en celular: la estela horneada
    // ya lleva las suyas)
    if (p.k === 'lava' && Math.random() < dt * (G.touch ? 6 : 12) * Math.min(1, Math.hypot(p.vx, p.vy) * 8 + 0.3)) {
      burst(p.x - p.vx * 0.03, p.y - p.vy * 0.03, Math.random() < 0.5 ? '#fb923c' : '#fde68a', 1, 0.025, 0.005, 0.4);
    }
    // contra la nave: perdigones, cristales y lava hacen daño; los lóbulos del binario la
    // empujan (una vez cada uno). Margen de tolerancia en táctil (TH().hit)
    if (p.t > 0.08 && G.phase === 'playing' && !p.shipHit && !(p.safe > 0) && !p.cold) {
      const sat = G.sat;
      const sr = B.sat.r * G.ES * 0.8 * TH().hit;
      const dx = sat.x - p.x;
      const dy = sat.y - p.y;
      const dd = Math.hypot(dx, dy);
      if (dd < sr + p.r) {
        p.shipHit = true;
        if (p.k === 'lobe') {
          const L = Math.hypot(p.vx, p.vy) || 1;
          sat.kx = (sat.kx || 0) + (p.vx / L) * 0.9;
          sat.ky = (sat.ky || 0) + (p.vy / L) * 0.9;
          impactFx(p.x, p.y, p.vx, p.vy, 'lobe', true);
          p.fx = true;
          emit('hzShake', 0.12);
        } else {
          damage(G, sat.x, sat.y);
          impactFx(p.x, p.y, p.vx, p.vy, p.k, true);
          p.fx = true;
          p.life = 0;
          continue;
        }
      }
    }
    for (const o of G.debris) {
      if (!solid(o) || p.hit.has(o) || !touching(o, p.x, p.y, p.r)) continue;
      p.hit.add(o);
      // contra un peligro: perfora el tóxico, altera el núcleo, agrieta el casco
      if (p.k !== 'lobe' && strikeHazard(o, p.x, p.y, !!p.player, p.chain, p.k === 'lava' && !p.cold ? 1.5 : 1)) {
        impactFx(p.x, p.y, p.vx, p.vy, p.k, false);
        p.life = 0;
        p.fx = true;
        break;
      }
      // la lava funde la chatarra ligera; lo demás sale empujado
      if (p.k === 'lava' && !p.cold && (o.type.cat === 'normal' || o.type.cat === 'satellite')) {
        blast('melt', o.x, o.y, { r: o.r });
        if (p.player) o.chain = p.chain;
        breakPiece(G, o, !!p.player);
      } else {
        // el cristal atraviesa (sigue su rumbo); el perdigón rebota; el lóbulo casi ni se entera
        const { vx, vy } = p;
        knock(o, p, p.m * (p.player ? 1.6 : 1), p.k === 'lobe' ? 0.7 : 0.5, p.chain, 'meteor');
        if (p.k === 'crystal') {
          p.vx = vx * 0.85;
          p.vy = vy * 0.85;
        }
        impactFx(p.x, p.y, vx, vy, p.k, false);
        emit('clank', { x: p.x, y: p.y });
      }
      if (p.pierce-- <= 0) {
        p.life = 0;
        p.fx = true;
        break;
      }
    }
  }
  if (G.touch) spread(PELLETS, pelVis);
  if (PELLETS.length)
    for (let i = PELLETS.length - 1; i >= 0; i--) {
      const p = PELLETS[i];
      if (p.t < p.life) continue;
      if (!p.fx) fizzle(p.x, p.y, p.k);
      PELLETS.splice(i, 1);
    }
  for (const z of SOOT) {
    if (z.still) continue;
    z.t += dt;
    if (z.gone) continue;
    z.x += z.vx * dt;
    z.y += z.vy * dt;
    z.r += (z.R - z.r) * Math.min(1, dt * 3);
    const f = Math.exp(-3 * dt);
    for (const o of G.debris) {
      if (o.dead || o.state !== 'orbit' || o.ballistic) continue;
      if (Math.hypot(o.x - z.x, o.y - z.y) < z.r) {
        o.vx *= f;
        o.vy *= f;
      }
    }
  }
  if (SOOT.length) for (let i = SOOT.length - 1; i >= 0; i--) if (SOOT[i].t >= SOOT[i].life) SOOT.splice(i, 1);
  // piezas heladas (cometa / refrigerante): orbital.js las mueve a cámara lenta mientras
  // dura la escarcha. Antes se frenaba su velocidad, pero los choques y el anillo se la
  // devolvían al instante y no se notaba
  for (const o of G.debris) {
    if (o.mudT > 0) o.mudT = o.dead ? 0 : o.mudT - dt; // lodo pegado (gotas de t_sludge)
    if (!(o.iceT > 0)) continue;
    if (o.dead) o.iceT = 0;
    else o.iceT -= dt;
  }
}

const TRAIL_COL = { pebble: '#fdba74', crystal: '#d9f99d', lava: '#fb923c', lobe: '#fdba74' };
// estela y halo del proyectil, en una imagen: más larga cuanto más rápido va (cian: lo desvió el
// pulso, ya no daña)
const FEEL = { lava: 'fire', acid: 'drip', sludge: 'drip' }; // qué va dejando detrás
function streak(ctx, p, k, col, r, a, halo) {
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a;
  placeImg(ctx, WM, projStreak(col, FEEL[k]), p.x, p.y, Math.atan2(p.vy, p.vx), r * 1.6 + Math.hypot(p.vx, p.vy) * (k === 'lava' ? 0.55 : 0.32), r * halo * 2, -1, -0.5, 1.3, 1);
}
function drawMeteorFx2(ctx, rt) {
  if (!PELLETS.length && !SOOT.length && !G.debris.some((o) => o.iceT > 0 || o.mudT > 0)) return;
  const M = WM;
  // hollín: dos capas que giran al revés (mezcla normal, oscurece)
  ctx.globalCompositeOperation = 'source-over';
  for (const z of SOOT) {
    const fade = Math.min(1, z.t * 3) * Math.min(1, (z.life - z.t) * 1.5);
    puffs(ctx, 'soot', z, rt, fade * 0.8, fade * 0.7);
  }
  // perdigones: roca facetada con cráteres (o cristal tallado / lava con costra al rojo) que
  // gira, con estela afilada y halo. Diseño horneado (projfx.js): 2 imágenes por perdigón
  for (const p of PELLETS) {
    const fade = Math.min(1, (p.life - p.t) * 3, p.t * 12 + 0.2);
    const pr = p.r * pelVis(p); // tamaño visible (el alcance de daño sigue siendo p.r)
    const hot = p.k === 'lava' || p.k === 'crystal';
    streak(ctx, p, p.k, p.safe > 0 ? DEFL_COL : TRAIL_COL[p.k], pr, fade * (hot ? 0.95 : 0.75), hot ? 2.1 : 1.6);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fade;
    if (p.k === 'lobe') { // su mitad del dibujo del meteoro
      const [lx, ly, lr] = LOBES[p.v];
      const R = p.r / lr; // radio del meteoro del que salió
      const img = debrisSprite(TYPES.h_binary, p.of, R * DV * G.S * G.dpr);
      const u = img.width / (SPRITE_PAD * 2);
      const q = lr * 1.06;
      const w = R * DV;
      placeImg(ctx, M, img, p.x, p.y, p.rot, w, w, 0, 0, 0, 0);
      ctx.drawImage(img, (SPRITE_PAD + lx - q) * u, (SPRITE_PAD + ly - q) * u, q * 2 * u, q * 2 * u, -q, -q, q * 2, q * 2);
    } else placeImg(ctx, M, projBody(p.k, p.v ?? 0), p.x, p.y, p.rot, pr, pr, -BODY_R, -BODY_R, BODY_R * 2, BODY_R * 2);
    if (p.k === 'crystal') {
      // destello al girar una cara hacia la luz
      const f = Math.sin(p.rot * 1.7);
      if (f > 0.75) {
        ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
        ctx.globalCompositeOperation = 'lighter';
        const g = pr * 1.8 * (f - 0.75) * 4;
        ctx.drawImage(glowDot('#ffffff'), p.x - pr * 0.3 - g, p.y - pr * 0.4 - g, g * 2, g * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  if (PELLETS.length) ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  // escarcha sobre las piezas congeladas
  ctx.globalCompositeOperation = 'source-over';
  let iced = false;
  for (const o of G.debris) {
    if (!(o.iceT > 0) || o.dead) continue;
    iced = true;
    ctx.globalAlpha = Math.min(1, o.iceT * 2) * 0.9;
    placeImg(ctx, M, ice(), o.x, o.y, o.rot, o.r * 1.35, o.r * 1.35, -ZB, -ZB, ZB * 2, ZB * 2);
  }
  if (iced) ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  // lodo pegado: manchas oscuras sobre la pieza (mezcla normal: la ensucia, no brilla).
  // Todas las piezas embarradas en UN solo relleno: al secarse, las manchas encogen en vez
  // de transparentarse (así no hace falta un alfa distinto por pieza)
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#8aa81c';
  ctx.globalAlpha = 0.85;
  let mud = false;
  for (const o of G.debris) {
    if (!(o.mudT > 0) || o.dead) continue;
    if (!mud) ctx.beginPath();
    mud = true;
    const k = Math.min(1, o.mudT * 2);
    for (let i = 0; i < 3; i++) {
      const a = o.rot * 0.5 + i * 2.1;
      const cx = o.x + Math.cos(a) * o.r * 0.45;
      const cy = o.y + Math.sin(a) * o.r * 0.45;
      const rr = o.r * (0.32 - i * 0.05) * k;
      ctx.moveTo(cx + rr, cy);
      ctx.arc(cx, cy, rr, 0, TAU);
    }
  }
  if (mud) ctx.fill();
  ctx.globalAlpha = 1;
}

// ─── PELIGRO DE DESTRUCCIÓN DE LOS TÓXICOS ──────────────────────────────────────────
// Cada residuo, al destruirse (expulsado, desintegrado o contra el planeta), sigue la misma
// secuencia que los meteoros especiales: aviso propio de 0,38 s en su sitio (tiembla, se
// hincha, brilla del color de su producto, sonido de carga) → efecto propio → su peligro.
// Los peligros que quitan vida se ven venir y se pueden esquivar; otros empujan, congelan
// (frenan la nave) o drenan la energía del pulso. En el tutorial no cuestan vidas.
const TOX_ACT = 0.38;
// En pantallas táctiles los peligros de los tóxicos son más legibles y esquivables
// (balance.touch.hazard): nanitos más lentos, ácido y ondas más lentos, gotas más grandes
// a la vista y contacto algo más permisivo
// PC: las ondas del RTG (bomba con púas) llegan hasta 0,14 (antes 0,2: más que el ancho del
// anillo, imposible de esquivar)
const TH_DESK = { acid: 1, wave: 0.2, waveR: 0.14, hit: 1, size: 1, gv: { acid: 1.5, sludge: 1.08 } };
const TH = () => (G.touch ? B.touch.hazard : TH_DESK);
const CAP = { zones: 10, globs: 60, pellets: 40, soot: 4 };
const TOX_SP = {
  t_biobag: { col: '#a3b13a', swell: 0.18 },
  t_canister: { col: '#e2e8f0', shake: 2 },
  t_drum: { col: '#d9ff3a', swell: 0.12 },
  t_nano: { col: '#bef264' },
  t_coolant: { col: '#bae6fd' },
  t_sludge: { col: '#c3d62e', swell: 0.14 },
  t_rtg: { col: '#f59e0b' },
  t_rod: { col: '#38bdf8' },
};

function toxicDestroyed(d, atPlanet) {
  d.spent = true;
  const sn = snap(d);
  sn.tox = d.type.id;
  if (atPlanet) {
    const r0 = Math.hypot(d.x, d.y) || 1;
    sn.x = (d.x / r0) * (G.planetR + d.r);
    sn.y = (d.y / r0) * (G.planetR + d.r);
    sn.out = sn.ground = true;
  } else if (d.hitBy === 'ability') sn.out = true;
  PENDING.push({ t: 0, dur: TOX_ACT, s: sn });
  emit('hz', { k: 'charge', x: sn.x, tox: sn.tox });
}

// dirección hacia la zona de juego: hacia dentro (o hacia fuera si chocó contra el planeta)
const inward = (s) => (s.out ? Math.atan2(s.y, s.x) : Math.atan2(-s.y, -s.x));

function toxicRelease(s) {
  // rotura visual y sonido del residuo (fx.js y audio: evento propio)
  emit('toxicBurst', { x: s.x, y: s.y, vx: 0, vy: 0, r: s.r, rot: s.rot, kind: 'toxic', id: s.tox, type: s.type, variant: s.variant, ground: s.ground });
  const base = inward(s);
  const L = TOXIC[s.tox];
  switch (s.tox) {
    case 't_biobag':
      // nube de esporas que deriva hacia la zona de juego y crece; contagia al tocarla
      ZONES.push({ k: 'spore', x: s.x, y: s.y, vx: Math.cos(base) * 0.035, vy: Math.sin(base) * 0.035, r: 0.02, R: 0.076, t: 0, life: 2.8, arm: 0.35, col: L.gas });
      break;
    case 't_canister': {
      // reventón a presión: onda que empuja las piezas y despide a la nave
      const R = 0.17;
      const id = s.chain;
      for (const o of G.debris) {
        if (o === s.live || o.dead || o.state !== 'orbit') continue;
        if (radialImpulse(o, s.x, s.y, R, 0.3) > 0) launch(o, id, 'blast');
      }
      const sat = G.sat;
      const dx = sat.x - s.x;
      const dy = sat.y - s.y;
      const dd = Math.hypot(dx, dy);
      if (G.phase === 'playing' && dd < R) {
        const f = 1.9 * (1 - dd / R) + 0.4;
        sat.kx = (sat.kx || 0) + (dx / (dd || 1)) * f;
        sat.ky = (sat.ky || 0) + (dy / (dd || 1)) * f;
        if (dd < R * 0.3) damage(G, sat.x, sat.y);
        emit('hzShake', 0.25);
      }
      ring(s.x, s.y, '#f1f5f9', 0.01, R / 0.25, 0.25, 0.006);
      break;
    }
    case 't_drum':
      // salpicadura de ácido: abanico de gotas hacia dentro que queman al tocar
      for (let i = 0; i < 9; i++) {
        const a = base + (i - 4) * 0.2 * (TH().fan ?? 1) + rand(-0.06, 0.06);
        const v = (TH().fan > 1 ? (i % 2 ? 0.27 : 0.21) : rand(0.2, 0.3)) * TH().acid * (TH().reach ?? 1);
        GLOBS.push({ k: 'acid', x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.0064, t: 0, life: 1.7, drag: 0.4, v: i % 3 });
      }
      break;
    case 't_nano':
      // nube de nanitos: el polvo verde se expande desde el contenedor hasta un radio pequeño
      // y se dispersa. No persigue a nadie (es materia inerte): daña si la nave está dentro
      ZONES.push({ k: 'nano', x: s.x, y: s.y, vx: Math.cos(base) * 0.012, vy: Math.sin(base) * 0.012, r: 0.012, R: 0.076, t: 0, life: 1.7, arm: 0.12, col: '#bef264' });
      break;
    case 't_coolant':
      // niebla criogénica: congela (frena) la nave que la atraviese
      ZONES.push({ k: 'cryo', x: s.x, y: s.y, vx: Math.cos(base) * 0.025, vy: Math.sin(base) * 0.025, r: 0.02, R: 0.088, t: 0, life: 2.6, arm: 0.1, col: '#bae6fd' });
      emit('hzShake', 0.08);
      break;
    case 't_sludge':
      // goterones de lodo pesado: lentos, grandes y duran más
      for (let i = 0; i < 5; i++) {
        const a = base + (i - 2) * 0.32 * (TH().fan ?? 1) + rand(-0.1, 0.1);
        const v = (TH().fan > 1 ? (i % 2 ? 0.145 : 0.115) : rand(0.1, 0.15)) * (TH().reach ?? 1);
        GLOBS.push({ k: 'sludge', x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 0.0112, t: 0, life: 3.2, drag: 0.55, ph: rand(0, TAU), v: i % 3 });
      }
      break;
    case 't_rtg': {
      // dos ondas de radiación que se expanden: hay que esquivar el frente
      // cada onda crece hasta su radio máximo (TH().waveR) y se apaga ahí
      const w = { hit: false };
      const wl = (TH().waveR - 0.01) / TH().wave;
      ZONES.push({ k: 'wave', x: s.x, y: s.y, vx: 0, vy: 0, r: 0.01, t: 0, life: wl, w, col: '#fbbf24' });
      ZONES.push({ k: 'wave', x: s.x, y: s.y, vx: 0, vy: 0, r: 0.01, t: -0.35, life: wl, w, col: '#f59e0b' });
      break;
    }
    case 't_rod':
      // campo radiactivo: drena la energía del pulso y, si te quedas dentro, quita vida
      ZONES.push({ k: 'field', x: s.x, y: s.y, vx: Math.cos(base) * 0.015, vy: Math.sin(base) * 0.015, r: 0.02, R: 0.076, t: 0, life: 3.2, arm: 0.2, expo: 0, hit: false, col: '#38bdf8' });
      break;
  }
}

function updateToxic(dt) {
  const sat = G.sat;
  const sr = B.sat.r * G.ES * 0.7 * TH().hit;
  const live = G.phase === 'playing';
  if (sat.frz > 0) sat.frz -= dt;
  let inField = false; // la nave dentro de un campo radiactivo (barra de energía parpadeando)
  // topes: una cadena de reacciones no llena la pantalla de peligros (ni hunde el rendimiento)
  if (ZONES.length > CAP.zones) ZONES.splice(0, ZONES.length - CAP.zones);
  if (GLOBS.length > CAP.globs) GLOBS.splice(0, GLOBS.length - CAP.globs);
  for (const z of ZONES) {
    if (z.still) continue;
    z.t += dt;
    if (z.t < 0 || z.gone) continue;
    z.x += z.vx * dt;
    z.y += z.vy * dt;
    const dist = Math.hypot(sat.x - z.x, sat.y - z.y);
    if (z.k === 'wave' || z.k === 'field') irradiate(z, dt);
    if (z.k === 'wave') {
      z.r = Math.min(TH().waveR, 0.01 + z.t * TH().wave);
      const band = 0.011 + sr * 0.6;
      if (live && !z.w.hit && z.t > 0.05 && Math.abs(dist - z.r) < band) {
        z.w.hit = true;
        damage(G, sat.x, sat.y);
      }
      continue;
    }
    z.r += (z.R - z.r) * Math.min(1, dt * 3);
    // niebla criogénica: lo que flota dentro va a cámara lenta (también fuera de partida)
    if (z.k === 'cryo' && z.t > z.arm && z.t < z.life - 0.3) {
      for (const o of G.debris) {
        if (o.dead || (o.state !== 'orbit' && o.state !== 'incoming') || o.type.id === 'hulk') continue;
        const dx = o.x - z.x;
        const dy = o.y - z.y;
        if (dx * dx + dy * dy < (z.r + o.r) ** 2) o.iceT = Math.max(o.iceT || 0, 0.6);
      }
    }
    const inside = dist < z.r + sr * 0.5 && z.t > z.arm && z.t < z.life - 0.3;
    if (!live || !inside) {
      if (z.k === 'field') z.expo = Math.max(0, z.expo - dt);
      continue;
    }
    if ((z.k === 'spore' || z.k === 'nano') && !z.hit) {
      z.hit = true;
      damage(G, sat.x, sat.y);
    } else if (z.k === 'cryo') {
      if (!(sat.frz > 0)) {
        emit('hz', { k: 'freeze', x: sat.x });
        popup(sat.x, sat.y - 0.06, t('hz.frozen'), '#bae6fd', 15);
        burst(sat.x, sat.y, '#e0f2fe', G.touch ? 6 : 10, 0.16, 0.005, 0.45);
      }
      sat.frz = Math.max(sat.frz || 0, 1.4);
    } else if (z.k === 'field') {
      sat.energy = Math.max(0, sat.energy - 0.45 * dt);
      if (!z.warned) {
        z.warned = true;
        popup(sat.x, sat.y - 0.06, t('hz.radiation'), '#7dd3fc', 15);
      }
      inField = true;
      z.expo += dt;
      sat.radK = Math.max(sat.radK || 0, Math.min(1, z.expo / 0.9));
      if (z.expo > 0.9 && !z.hit) {
        z.hit = true;
        damage(G, sat.x, sat.y);
      }
    }
  }
  if (ZONES.length) for (let i = ZONES.length - 1; i >= 0; i--) if (ZONES[i].t >= ZONES[i].life) ZONES.splice(i, 1);
  if (!inField && sat.radK > 0) sat.radK = Math.max(0, sat.radK - dt * 1.5);
  barDrain(inField && live);
  for (const p of GLOBS) {
    if (p.still) continue;
    p.t += dt;
    if (p.drag) {
      const f = Math.exp(-p.drag * dt);
      p.vx *= f;
      p.vy *= f;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.safe > 0) p.safe -= dt;
    if (intoPlanet(p, p.k)) continue;
    // el ácido que entra en la niebla criogénica se congela: cristal inofensivo que se frena
    if (p.k === 'acid' && !p.cold && inCryo(p.x, p.y)) {
      p.cold = true;
      p.vx *= 0.35;
      p.vy *= 0.35;
      p.life = Math.min(p.life, p.t + 0.7);
      blast('dust', p.x, p.y, { k: 0.6 });
    }
    if (live && p.t > 0.12 && !(p.safe > 0) && !p.cold && Math.hypot(p.x - sat.x, p.y - sat.y) < sr + p.r * G.ES * 0.85) {
      p.life = 0;
      p.fx = true;
      damage(G, sat.x, sat.y);
      impactFx(p.x, p.y, p.vx, p.vy, p.k, true);
      continue;
    }
    if (p.t > 0.1 && !p.cold) globHit(p);
  }
  if (G.touch) spread(GLOBS, globVis);
  if (GLOBS.length)
    for (let i = GLOBS.length - 1; i >= 0; i--) {
      const p = GLOBS[i];
      if (p.t < p.life) continue;
      if (!p.fx) fizzle(p.x, p.y, p.k);
      GLOBS.splice(i, 1);
    }
}

// Gota contra una pieza del anillo:
//   ácido · corroe la chatarra ligera (normal y satélite: se deshace en humo), agrieta el
//           casco y perfora/altera los peligros; las piezas valiosas resisten (solo chisporrotea)
//   lodo  · se pega a la pieza y la frena un rato (orbital.js · mudT); en el casco, se embarra
function globHit(p) {
  const pr = p.r * G.ES;
  for (const o of G.debris) {
    if (!solid(o) || !touching(o, p.x, p.y, pr)) continue;
    if (p.k === 'acid') {
      // los contenedores tóxicos están hechos para el ácido: solo chisporrotea
      if (kindOf(o.type) === 'toxic') {
        fizz(p.x);
      } else if (!strikeHazard(o, p.x, p.y, !!p.player, 0)) {
        const cat = o.type.cat;
        if (cat === 'normal' || cat === 'satellite') {
          blast('fizz', o.x, o.y, { r: o.r });
          breakPiece(G, o, !!p.player && G.phase === 'playing');
        } else knock(o, p, LOOSE_M.acid, 0.1, 0, 'meteor');
        fizz(p.x);
      }
    } else {
      // lodo: se pega (y empuja un poco en su dirección)
      if (o.type.id !== 'hulk') {
        o.mudT = Math.max(o.mudT || 0, 1.4);
        knock(o, p, LOOSE_M.sludge, 0, 0, 'meteor');
      }
    }
    impactFx(p.x, p.y, p.vx, p.vy, p.k, false);
    p.life = 0;
    p.fx = true;
    return;
  }
}

// Radiación contra núcleos inestables: el frente de una onda los sacude al pasar (una vez
// por onda) y dentro del campo se alteran tras 0,6 s de exposición → cuenta crítica
function irradiate(z, dt) {
  for (const o of G.debris) {
    if (o.dead || !o.type.fuse || o.state !== 'orbit') continue;
    const d = Math.hypot(o.x - z.x, o.y - z.y);
    if (z.k === 'wave') {
      if (z.t > 0.05 && Math.abs(d - z.r) < 0.012 + o.r && !(z.w.cores ??= new Set()).has(o)) {
        z.w.cores.add(o);
        jolt(o, CRIT.t, o.x, o.y);
        burst(o.x, o.y, '#fde68a', G.touch ? 3 : 5, 0.15, 0.005, 0.35);
      }
    } else if (z.t > z.arm && d < z.r + o.r) {
      o.radT = (o.radT || 0) + dt;
      if (o.radT > 0.6 && o.radT < 1) {
        o.radT = 9; // una vez
        jolt(o, CRIT.t, o.x, o.y);
        burst(o.x, o.y, '#7dd3fc', G.touch ? 3 : 6, 0.15, 0.005, 0.35);
      }
    }
  }
}

// ¿Este punto está dentro de una niebla criogénica activa?
function inCryo(x, y) {
  for (const z of ZONES) {
    if (z.k !== 'cryo' || z.gone || z.t < z.arm || z.t > z.life - 0.3) continue;
    const dx = x - z.x;
    const dy = y - z.y;
    if (dx * dx + dy * dy < z.r * z.r) return true;
  }
  return false;
}
// sonidos de las reacciones (con un mínimo entre uno y otro: varias gotas a la vez)
let steamAt = -9;
let fizzAt = -9;
function steam(x) {
  if (G.t - steamAt < 0.18) return;
  steamAt = G.t;
  emit('chem', { k: 'steam', x, j: 0.15 });
}
function fizz(x) {
  if (G.t - fizzAt < 0.12) return;
  fizzAt = G.t;
  emit('chem', { k: 'fizz', x, j: 0.1 });
}

// Peligros activos de los tóxicos (mundo)
const pin = (ctx, img, z, rot, r) => placeImg(ctx, WM, img, z.x, z.y, rot, r, r, -ZB, -ZB, ZB * 2, ZB * 2);
// el volumen de una nube: dos capas que giran al revés y respiran a destiempo
function puffs(ctx, k, z, rt, a0, a1, armed) {
  const w = z.ph ??= Math.random() * TAU;
  ctx.globalAlpha = a0;
  pin(ctx, fog(k, 0), z, w + rt * 0.35, z.r * (1.02 + 0.04 * Math.sin(rt * 1.7 + w)));
  ctx.globalAlpha = a1;
  // con el borde puesto mide justo lo que alcanza
  pin(ctx, fog(k, armed ? 2 : 1), z, w - rt * 0.55, z.r * (armed ? 1 : 0.95 + 0.05 * Math.sin(rt * 2.3 + w)));
  ctx.setTransform(WM.a, WM.b, WM.c, WM.d, WM.e, WM.f);
}
const ZLOOK = { spore: [0.85, 1], cryo: [0.8, 1], nano: [0.9, 1], field: [0.6, 0.85] };
function drawToxicHazards(ctx, rt, lw) {
  const M = WM;
  for (const z of ZONES) {
    if (z.t < 0) continue;
    const fade = Math.min(1, z.t * 4) * Math.min(1, (z.life - z.t) * 2.5);
    if (z.k === 'wave') {
      ctx.globalCompositeOperation = 'lighter';
      const a = (1 - z.t / z.life) * fade;
      // alcance máximo marcado desde el principio (línea tenue): se ve hasta dónde llega
      ctx.strokeStyle = z.col;
      ctx.globalAlpha = 0.24 * a;
      ctx.lineWidth = lw * 1.2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, TH().waveR, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = a;
      pin(ctx, front(z.col), z, rt * 0.8, z.r);
      ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
      continue;
    }
    const L = ZLOOK[z.k];
    if (!L) continue;
    // el gas tapa (mezcla normal); la radiación y los nanitos brillan
    ctx.globalCompositeOperation = z.k === 'field' || z.k === 'nano' ? 'lighter' : 'source-over';
    const beat = z.k === 'field' ? 0.75 + 0.25 * Math.sin(rt * 6) + Math.min(0.4, z.expo * 0.4) : 0.85 + 0.15 * Math.sin(rt * 5);
    puffs(ctx, z.k, z, rt, fade * L[0], Math.min(1, fade * L[1] * beat), z.t > z.arm && z.t < z.life - 0.1);
  }
  for (const p of GLOBS) {
    const fade = Math.min(1, (p.life - p.t) * 3, p.t * 12 + 0.2);
    const acid = p.k === 'acid';
    const gr = p.r * globVis(p); // tamaño visible de la gota según tipo y pantalla
    const sp = Math.hypot(p.vx, p.vy);
    // estela y halo (congelada: blanco hielo)
    streak(ctx, p, p.k, p.cold ? '#e0f2fe' : p.safe > 0 ? DEFL_COL : acid ? '#d9ff3a' : '#a8c920', gr, fade * (acid ? 0.95 : 0.8), acid ? 2 : 1.7);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fade;
    if (acid) {
      // gota con su cola hacia atrás, estirada según la velocidad
      const st = 1 + Math.min(0.35, sp * 1.2);
      placeImg(ctx, M, projBody('acid', p.v ?? 0), p.x, p.y, Math.atan2(p.vy, p.vx), gr * st, gr / Math.sqrt(st), -BODY_R, -BODY_R, BODY_R * 2, BODY_R * 2);
    } else {
      // goterón de lodo que «respira» y gira despacio
      const w = 1 + 0.12 * Math.sin(rt * 5 + p.ph);
      placeImg(ctx, M, projBody('sludge', p.v ?? 0), p.x, p.y, rt * 0.6 + (p.ph ?? 0), gr * w, gr / w, -BODY_R, -BODY_R, BODY_R * 2, BODY_R * 2);
    }
  }
  if (GLOBS.length) ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  // nave congelada: escarcha alrededor mientras dura el frío
  const sat = G.sat;
  if (sat.frz > 0 && G.phase === 'playing') {
    const k = Math.min(1, sat.frz);
    const R = B.sat.r * G.SS * 1.25;
    ctx.globalAlpha = k * 0.45;
    ctx.drawImage(glowDot('#a5f3fc'), sat.x - R * 1.3, sat.y - R * 1.3, R * 2.6, R * 2.6);
    ctx.strokeStyle = '#f0fdfa';
    ctx.lineWidth = lw * 1.3;
    ctx.globalAlpha = k * 0.85;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + rt * 0.3;
      ctx.moveTo(sat.x + Math.cos(a) * R * 0.85, sat.y + Math.sin(a) * R * 0.85);
      ctx.lineTo(sat.x + Math.cos(a) * R * 1.2, sat.y + Math.sin(a) * R * 1.2);
    }
    ctx.stroke();
    // costra de hielo: hexágono quebrado alrededor de la nave
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = lw * 1.6;
    ctx.globalAlpha = k * 0.7;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * TAU + 0.26;
      const a1 = a0 + TAU / 6 - 0.2;
      ctx.moveTo(sat.x + Math.cos(a0) * R * 0.95, sat.y + Math.sin(a0) * R * 0.95);
      ctx.lineTo(sat.x + Math.cos(a1) * R * 0.95, sat.y + Math.sin(a1) * R * 0.95);
    }
    ctx.stroke();
  }
  // radiación: arco que se llena alrededor de la nave mientras está dentro del campo
  // (lleno = pierde una vida): se ve cuánto queda para salir
  if (sat.radK > 0 && G.phase === 'playing') {
    const R = B.sat.r * G.SS * 1.5;
    const k = sat.radK;
    ctx.strokeStyle = k > 0.7 ? '#f43f5e' : '#38bdf8';
    ctx.lineWidth = lw * 2.4;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(sat.x, sat.y, R, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(sat.x, sat.y, R, -Math.PI / 2, -Math.PI / 2 + k * TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ─── Tóxicos: material, gas y gotas por diseño ───────────────────────────────────────
// Colores de gases y gotas de cada residuo (los de su dibujo, art/toxic.js)
const TOXIC = {
  t_biobag: { gas: '#9ab832', drop: '#cfe85c' },
  t_canister: { gas: '#d4e58a', drop: '#f0ffc4' },
  t_drum: { gas: '#86a826', drop: '#b8f12e' },
  t_nano: { gas: '#7f9f34', drop: '#c8f54a' },
  t_coolant: { gas: '#8fe0cc', drop: '#d9fff2' },
  t_sludge: { gas: '#6d7d22', drop: '#b4c43c' },
  t_rtg: { gas: '#a8621a', drop: '#ffb84a' },
  t_rod: { gas: '#2a86b0', drop: '#8fe0ff' },
};
export const toxicLook = (id) => TOXIC[id];

// ─── Dibujo (mundo) ─────────────────────────────────────────────────────────────────
let WM = null; // transformación del mundo (una vez por fotograma)

export function drawHazardFx(ctx, rt, lw) {
  if (!G) return;
  setProjRes(G.dpr);
  WM = ctx.getTransform(); // matriz del mundo: una vez por fotograma
  ctx.globalCompositeOperation = 'lighter';
  for (const d of G.debris) {
    if (d.dead || d.state === 'absorbing' || !d.type) continue;
    // destello de impacto (cualquier pieza)
    if (d.flash > 0) {
      ctx.globalAlpha = Math.min(1, d.flash * 7) * 0.8;
      ctx.drawImage(glowDot('#fff7ed'), d.x - d.r * 1.4, d.y - d.r * 1.4, d.r * 2.8, d.r * 2.8);
    }
    if (d.cls) drawMeteorFx(ctx, d, rt, 1);
  }
  if (PENDING.length) drawPending(ctx, rt);
  if (ZONES.length || GLOBS.length || G.sat?.frz > 0) drawToxicHazards(ctx, rt, lw);
  drawMeteorFx2(ctx, rt);
  ctx.globalCompositeOperation = 'lighter';
  // esquirlas peligrosas: púa de metal al rojo (punta blanca) con estela y halo
  const sv = SH().vis; // mismo tamaño visible que los perdigones (táctil 2,1 · PC 1,45)
  const M = WM;
  for (const p of SHARDS) {
    const f = Math.min(1, p.life * 2);
    const ang = Math.atan2(p.vy, p.vx);
    const sz = 0.0042 * sv * (p.sc ?? 1); // al tamaño de su meteoro
    streak(ctx, p, 'spike', p.safe > 0 ? DEFL_COL : '#fb923c', sz, f, 1.6); // cian: desviada por el pulso
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = f;
    placeImg(ctx, M, projBody('spike', 0), p.x, p.y, ang, sz, sz, -BODY_R, -BODY_R, BODY_R * 2, BODY_R * 2);
    ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
    ctx.globalCompositeOperation = 'lighter';
  }
  ctx.lineCap = 'round';
  for (const arc of ARCS) {
    ctx.globalAlpha = 1 - arc.t / 0.35;
    ctx.strokeStyle = arc.c;
    ctx.lineWidth = lw * 1.8;
    ctx.beginPath();
    for (let i = 0; i < arc.pts.length; i += 2) ctx.lineTo(arc.pts[i], arc.pts[i + 1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ─── CONTORNO REAL DE CADA ROCA ────────────────────────────────────────────────────
// Las púas y las grietas se colocan sobre la silueta verdadera del dibujo (no sobre un
// círculo): se mide UNA vez por diseño leyendo su imagen en 64 direcciones y se guarda.
// Distancias en «radios de dibujo»: el sprite se pinta a d.r · DV (renderer.js).
const PROFILE = baked(new Map());
const SPK = Array.from({ length: 5 }, () => ({})); // púas de la roca que se está dibujando (se reutilizan)
const NA = 64;
function profileOf(d) {
  const key = `${d.type.id}:${d.variant}`;
  let P = PROFILE.get(key);
  if (P) return P;
  const edge = new Float32Array(NA).fill(0.85);
  let ok = false;
  try {
    const img = debrisSprite(d.type, d.variant, 40);
    const n = img.width;
    const px = n / (SPRITE_PAD * 2); // px del sprite por unidad de dibujo
    const data = img.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, n, n).data;
    const h = n / 2;
    for (let k = 0; k < NA; k++) {
      const q = (k / NA) * TAU;
      const c = Math.cos(q);
      const sn = Math.sin(q);
      let last = 0;
      for (let u = 0.1; u < SPRITE_PAD; u += 0.02) {
        const x = Math.round(h + c * u * px);
        const y = Math.round(h + sn * u * px);
        if (x < 0 || y < 0 || x >= n || y >= n) break;
        if (data[(y * n + x) * 4 + 3] > 140) last = u; // roca sólida (no el halo suave)
      }
      if (last > 0.2) edge[k] = last;
    }
    ok = true;
  } catch {
    // sin lectura de píxeles: círculo aproximado
  }
  const at = (q) => {
    const f = ((((q / TAU) * NA) % NA) + NA) % NA;
    const k0 = Math.floor(f);
    const k1 = (k0 + 1) % NA;
    return edge[k0] + (edge[k1] - edge[k0]) * (f - k0);
  };
  // 5 púas: en cada quinto del contorno, la parte más saliente (nunca en un hueco, como el
  // entrante entre los dos lóbulos del binario), con un giro propio por diseño
  const off = seamTurn(d.variant);
  const spikes = [];
  for (let i = 0; i < 5; i++) {
    let best = 0;
    let bq = 0;
    for (let k = -4; k <= 4; k++) {
      // ±15° alrededor de su sitio: busca el saliente sin amontonarse con la vecina
      const q = off + (i / 5) * TAU + (k / 4) * (TAU / 24);
      const e = at(q) - Math.abs(k) * 0.012; // a igualdad, cerca del centro del tramo
      if (e > best) {
        best = e;
        bq = q;
      }
    }
    spikes.push([bq, at(bq), i % 2 ? 0.88 : 1]);
  }
  // 3 grietas: de un punto algo descentrado hasta el borde, en zigzag que se abre
  const S = seams(d.variant);
  const cracks = S.dirs.map((dir) => dir.flatMap((q, k) => [q, at(q) * (0.18 + 0.205 * (k + 1)) * (k === 3 ? 1.02 : 1)]));
  P = { edge, at, spikes, cracks, c0: [Math.cos(off) * 0.12, Math.sin(off) * 0.12] };
  if (PROFILE.size > 400) PROFILE.clear();
  if (ok) PROFILE.set(key, P); // si no se pudo medir, se reintenta en otro fotograma
  return P;
}

// Imágenes horneadas de los meteoros especiales. box: media caja en radios de la roca
const SPIKE_SPR = bakedWeak();
const CRACK_SPR = bakedWeak();
const FXPX = 40; // px por radio (una roca mide 10–25 px en el celular)
function bakeFx(box, paint) {
  const n = Math.ceil(box * 2 * FXPX);
  const cv = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = cv.getContext('2d');
  g.setTransform(FXPX, 0, 0, FXPX, n / 2, n / 2);
  paint(g);
  return cv;
}
function stampFx(ctx, cv, x, y, rot, h) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  ctx.transform(c, s, -s, c, x, y);
  ctx.drawImage(cv, -h, -h, h * 2, h * 2);
  // deshacer el giro: la inversa exacta (sin guardar ni restaurar todo el estado)
  ctx.transform(c, -s, s, c, -(c * x + s * y), s * x - c * y);
}
function paintSpikes(ctx, d, x, y, r, rot, wake) {
  const P = profileOf(d);
  const R = r * DV;
  const [hi, mid, lo] = SPIKE_TONE;
  ctx.lineJoin = 'round';
  // las cinco púas por CAPAS (cráteres, caras claras, caras medias, contorno y arista): no
  // se tocan entre sí, así que cada capa es un solo trazado. Antes, 25 órdenes por roca; ahora 5
  let n = 0;
  for (const [q0, e, lk] of P.spikes) {
    const q = rot + q0;
    const c = Math.cos(q);
    const s = Math.sin(q);
    const w = r * 0.14;
    const b0 = e * R * 0.84; // base hundida en la roca
    const L = e * R + r * (0.5 * lk + wake * 0.14); // punta fuera del borde
    const bx = x + c * b0;
    const by = y + s * b0;
    const p = SPK[n++];
    p.q = q; p.w = w; p.bx = bx; p.by = by;
    p.tx = x + c * L; p.ty = y + s * L;
    p.lx = bx - s * w; p.ly = by + c * w;
    p.rx = bx + s * w; p.ry = by - c * w;
    p.lit = s * 0.6 - c * 0.8 > 0;
  }
  // cráter de la base (sombra donde entra en la roca)
  ctx.fillStyle = 'rgba(12,10,8,.55)';
  ctx.beginPath();
  for (const p of SPK) {
    const a0 = p.q + Math.PI / 2;
    ctx.moveTo(p.bx + Math.cos(a0) * p.w * 1.35, p.by + Math.sin(a0) * p.w * 1.35);
    ctx.ellipse(p.bx, p.by, p.w * 1.35, p.w * 0.9, a0, 0, TAU);
  }
  ctx.fill();
  for (const face of [hi, mid]) {
    ctx.fillStyle = face;
    ctx.beginPath();
    for (const p of SPK) {
      const left = p.lit === (face === hi);
      ctx.moveTo(left ? p.lx : p.rx, left ? p.ly : p.ry);
      ctx.lineTo(p.tx, p.ty);
      ctx.lineTo(p.bx, p.by);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(15,23,42,.85)';
  ctx.lineWidth = r * 0.045;
  ctx.beginPath();
  for (const p of SPK) {
    ctx.moveTo(p.lx, p.ly);
    ctx.lineTo(p.tx, p.ty);
    ctx.lineTo(p.rx, p.ry);
  }
  ctx.stroke();
  ctx.strokeStyle = lo;
  ctx.lineWidth = r * 0.025;
  ctx.beginPath();
  for (const p of SPK) {
    ctx.moveTo(p.bx, p.by);
    ctx.lineTo(p.tx, p.ty);
  }
  ctx.stroke();
}
function drawMeteorFx(ctx, d, rt, a) {
  const r = d.r;
  const sd = d.seed * 10;
  // trozo recién partido de un meteoro divisor: borde al rojo que se enfría en ~2,5 s
  if (d.fragT) {
    const h = 1 - (G.t - d.fragT) / 2.5;
    if (h > 0) {
      ctx.globalAlpha = a * h * 0.8;
      const g = r * (1.5 + 0.2 * Math.sin(rt * 9 + sd));
      ctx.drawImage(glowDot('#f97316'), d.x - g, d.y - g, g * 2, g * 2);
    } else d.fragT = 0;
  }
  if (!d.special) return;
  const wake = d.awake ? Math.min(1, d.awake * 3) : 0;
  const rot = d.rot;
  switch (d.special) {
    case 'volatile': {
      // núcleo que late como un corazón (más rápido armado)
      const hz = d.armT > 0 ? 14 : 1.6;
      const k = Math.max(0, Math.sin(rt * hz * TAU * 0.5 + sd)) ** 3;
      ctx.globalAlpha = a * (0.3 + 0.65 * k + wake * 0.3);
      const s = r * (0.75 + k * 0.55 + wake * 0.5);
      ctx.drawImage(glowDot('#ef4444'), d.x - s, d.y - s, s * 2, s * 2);
      break;
    }
    case 'shrapnel': {
      // púas de metal CLAVADAS en la roca, sobre su silueta real (profileOf): cada una con
      // dos caras (luz arriba-izquierda, como el resto de la escena), arista central,
      // contorno oscuro y un cráter donde se hunde.
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a;
      if (wake < 0.02) {
        // en reposo, las púas enteras (cráter, caras, contorno, arista y reflejo) son una
        // imagen que gira con la roca. Hay 8, una cada 45°, para que la luz siga viniendo de arriba
        const P = profileOf(d);
        const b = Math.round((((rot % TAU) + TAU) % TAU) / (TAU / 8)) % 8;
        const key = d.type.id + b;
        let L = SPIKE_SPR.get(P);
        if (!L) SPIKE_SPR.set(P, (L = {}));
        const box = 2.1;
        const cv = (L[key] ??= bakeFx(box, (g) => {
          paintSpikes(g, d, 0, 0, 1, (b * TAU) / 8, 0);
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 0.3;
          g.fillStyle = '#ffffff';
          g.beginPath();
          for (const p of SPK) {
            g.moveTo(p.tx + 0.065, p.ty);
            g.arc(p.tx, p.ty, 0.065, 0, TAU);
          }
          g.fill();
        }));
        stampFx(ctx, cv, d.x, d.y, rot - (b * TAU) / 8, r * box);
        ctx.globalCompositeOperation = 'lighter';
        break;
      }
      paintSpikes(ctx, d, d.x, d.y, r, rot, wake);
      ctx.globalCompositeOperation = 'lighter';
      // reflejo del sol en la punta (siempre) y, al activarse, las puntas se ponen al rojo
      // blanco y laten: avisa sin tapar el dibujo de la roca
      const flare = wake * (0.6 + 0.4 * Math.sin(rt * 20));
      const g = r * (0.13 + flare * 0.22);
      ctx.globalAlpha = a * (0.35 + flare * 0.65);
      const tip = glowDot(flare > 0.05 ? '#fde68a' : '#ffffff');
      for (const p of SPK) ctx.drawImage(tip, p.tx - g, p.ty - g, g * 2, g * 2);
      break;
    }
    case 'splitter': {
      // TRES grietas al rojo que recorren la roca hasta su borde real: los tres trozos en los
      // que se va a partir. Surco oscuro, lava en el fondo y núcleo blanco que late; al
      // golpearla se abren y brillan más. Grosor según el tamaño de la roca (igual en PC y
      // en celular).
      const P = profileOf(d);
      if (wake < 0.02) {
        // en reposo, el surco es una imagen y la lava otra, que late entera
        let L = CRACK_SPR.get(P);
        const box = 1.5;
        if (!L) {
          CRACK_SPR.set(P, (L = [0, 1].map((hot) => bakeFx(box, (g) => {
            g.lineJoin = g.lineCap = 'round';
            if (hot) g.globalCompositeOperation = 'lighter';
            for (const [col, w, al] of hot ? [['#ea580c', 0.075, 0.95], ['#fde68a', 0.03, 0.8]] : [['rgba(28,14,6,.9)', 0.13, 0.85]]) {
              g.globalAlpha = al;
              g.strokeStyle = col;
              g.lineWidth = w;
              g.beginPath();
              for (const pts of P.cracks) {
                g.moveTo(P.c0[0] * DV, P.c0[1] * DV);
                for (let k = 0; k < pts.length; k += 2) g.lineTo(Math.cos(pts[k]) * pts[k + 1] * DV, Math.sin(pts[k]) * pts[k + 1] * DV);
              }
              g.stroke();
            }
            if (hot) {
              g.globalAlpha = 0.7;
              g.drawImage(glowDot('#fb923c'), P.c0[0] * DV - 0.4, P.c0[1] * DV - 0.4, 0.8, 0.8);
            }
          }))));
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a;
        stampFx(ctx, L[0], d.x, d.y, rot, r * box);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * (0.8 + 0.2 * Math.sin(rt * 2.6 + sd));
        stampFx(ctx, L[1], d.x, d.y, rot, r * box);
        break;
      }
      const R = r * DV;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const X = (u, v) => d.x + (u * c - v * s) * R;
      const Y = (u, v) => d.y + (u * s + v * c) * R;
      const pulse = 0.6 + 0.4 * Math.sin(rt * 2.6 + sd);
      const open = 1 + wake * 1.2;
      const path = () => {
        ctx.beginPath();
        for (const pts of P.cracks) {
          ctx.moveTo(X(P.c0[0], P.c0[1]), Y(P.c0[0], P.c0[1]));
          for (let k = 0; k < pts.length; k += 2) {
            const u = Math.cos(pts[k]) * pts[k + 1];
            const v = Math.sin(pts[k]) * pts[k + 1];
            ctx.lineTo(X(u, v), Y(u, v));
          }
        }
      };
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = 'rgba(28,14,6,.9)';
      ctx.lineWidth = r * 0.13 * open;
      path();
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * (0.55 + 0.35 * pulse + wake * 0.3);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = r * 0.075 * open;
      path();
      ctx.stroke();
      ctx.globalAlpha = a * (0.35 + 0.4 * pulse + wake * 0.5);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = r * 0.03 * open;
      path();
      ctx.stroke();
      // donde se juntan las tres grietas: el punto por donde se parte
      const g = r * (0.32 + 0.12 * pulse + wake * 0.4);
      ctx.globalAlpha = a * (0.45 + 0.3 * pulse + wake * 0.4);
      ctx.drawImage(glowDot('#fb923c'), X(P.c0[0], P.c0[1]) - g, Y(P.c0[0], P.c0[1]) - g, g * 2, g * 2);
      break;
    }
    case 'energy': {
      // chispazos que saltan entre las tres puntas de cristal (cambian 14 veces por segundo) y
      // el resplandor de la geoda. Los tres, un solo trazo, en PC y en celular
      const n = Math.floor(rt * 14 + sd);
      ctx.strokeStyle = '#cffafe';
      ctx.lineWidth = r * 0.07;
      ctx.lineJoin = 'round';
      ctx.globalAlpha = a * (0.8 + wake * 0.2);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        if (!wake && (n + i * 5) % 7 > 2) continue; // cada arco va y viene a su ritmo
        const q = rot + 0.4 + i * 2.09;
        for (let k = 0; k <= 5; k++) {
          const w = q + k * 0.418;
          const R = r * (k % 5 ? 1.02 + 0.2 * Math.sin(n * 7.1 + k * 4.7 + i) : 1.06);
          if (k) ctx.lineTo(d.x + Math.cos(w) * R, d.y + Math.sin(w) * R);
          else ctx.moveTo(d.x + Math.cos(w) * R, d.y + Math.sin(w) * R);
        }
      }
      ctx.stroke();
      const g = r * (0.75 + 0.12 * Math.sin(rt * 5 + sd) + wake * 0.4);
      ctx.globalAlpha = a * (0.45 + 0.15 * Math.sin(rt * 5 + sd) + wake * 0.4);
      ctx.drawImage(glowDot('#22d3ee'), d.x - g, d.y - g, g * 2, g * 2);
      break;
    }
  }
}

// Un meteoro especial tal como se ve en vuelo, en cualquier lienzo (manual: ui/howto.js)
export function drawSpecial(ctx, d, rt, px) {
  const img = debrisSprite(d.type, d.variant, d.r * DV * px);
  const h = SPRITE_PAD * d.r * DV;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot);
  ctx.drawImage(img, -h, -h, h * 2, h * 2);
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  drawMeteorFx(ctx, d, rt, 1);
}
