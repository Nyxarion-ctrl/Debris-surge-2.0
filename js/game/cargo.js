// CARGA ORBITAL: lo que absorbes no desaparece, se guarda como carga y se ve en tu nave.
// Con el pulso la usas, y cada unidad la usa a su manera según su diseño:
//   recon   Red de arrastre   la chatarra orbita la nave; el pulso la lanza en abanico
//   phantom Bodega de armas   guarda 6 piezas; cada pulso dispara UNA, recta y perforante
//   volt    Carga eléctrica   la chatarra se magnetiza; el pulso suelta rayos en cadena
//   nova    Fundición         funde la chatarra en calor; el pulso libera una llamarada
//   titan   Munición          las torretas disparan solas con la carga; cada 4 piezas un
//                             misil, y el pulso lanza los misiles cargados
//   aurora  Refracción        esquirlas de cristal que rebotan de pieza en pieza
//   warden  Colmena           cada 5 piezas fabrica un dron que caza solo
//   chrono  Reloj de carga    12 horas; el pulso las dispara en secuencia, como manecillas
//   quantum Masa crítica      el núcleo crece y atrae todo (¡también peligros!); el pulso
//                             lo libera en una explosión
//   seraph  Plumas de luz     cada pieza es una pluma; el pulso lanza plumas teledirigidas
// Más carga = nave más pesada. Si te golpean pierdes la mitad.
//
// LA BASURA COMO ARMA. Lo que se lanza es la MISMA pieza que se recogió: sale con su tamaño y pega
// con su masa (un trozo de casco barre más y empuja más que una válvula). A bordo va plegada
// (`held`) y se despliega al salir. Lo que no es chatarra entera (esquirlas, plumas, misiles) crece
// con la pantalla como todo lo demás (G.ES).
import { emit, on } from '../core/events.js';
import { prep } from '../core/prep.js';
import { debrisSprite } from './sprites.js';
import { DV } from '../core/state.js';
import { launch } from './orbital.js';
import { newChain } from './scoring.js';
import { hitHulk, jolt, CRIT } from './heavyhit.js';
import { TAU, radialImpulse } from './physics.js';
import { zigzag } from './ship.js';
import { PHANTOM_MUZZLE } from './art/ships.js';
import { burst, ring } from './particles.js';
import { rgba } from './color.js';
import { matOf } from './entities.js';
import { K, C, alive, around, blocked, groundHit, shipPoint, nearest, push, shoot, blast, tame, piece, glow, zap, REACH } from './cargo/kit.js';
import { assistOn, pickTarget } from './aim.js';
import { proxOf, proxPath, strike } from './tangle.js';
import { titanGuns, resetTitanGuns, updateTitanGuns } from './cargo/titan.js';
import { spawnDrone, updateHive, drawHive } from './cargo/warden.js';
import { steer, smoke, flightHiss, drawTrail, drawMissile, bandTrail } from './missile.js';

// Parámetros de cada unidad (cap = piezas máximas · w = cuánto pesa la carga llena)
export const CARGO = {
  recon: { kind: 'net', cap: 12, w: 0.3 },
  phantom: { kind: 'bay', cap: 6, w: 0.2 },
  volt: { kind: 'arc', cap: 8, w: 0.25 },
  nova: { kind: 'forge', cap: 10, w: 0.25 },
  titan: { kind: 'ammo', cap: 16, w: 0.2, per: 4, missiles: 4 },
  aurora: { kind: 'prism', cap: 9, w: 0.25 },
  warden: { kind: 'hive', cap: 5, w: 0, drones: 6 },
  chrono: { kind: 'clock', cap: 12, w: 0.3 },
  quantum: { kind: 'mass', cap: 14, w: 0.45 },
  seraph: { kind: 'feather', cap: 14, w: 0.2 },
};

let G = null;
const GUN_T = 0.22; // carga del cañón de riel del Phantom
// FIJACIÓN ESPECTRAL del Phantom. Su arma ya no depende de hacia dónde mira la proa (con el
// dedo la proa sigue al arrastre y tiembla ~8°: fallaba 7 de cada 10 tiros apuntando):
//   táctil  fija el mejor objetivo A SU ALREDEDOR (360°), con prioridad a los peligros
//   PC      fija el mejor objetivo dentro de ~45° de donde apuntas: hacia el cursor si está
//           lejos de la nave; si estás encima de él, hacia la proa (apuntar sigue siendo
//           habilidad, pero ya no castiga que la proa aún esté girando)
// Medido (banco determinista): táctil 29 % → 100 % de aciertos apuntando y 7 % → 93 %
// esquivando; PC 17 % → 79 % apuntando. Con la ayuda de puntería apagada en Ajustes, el
// táctil vuelve al tiro por la proa de siempre.
const LOCK = { range: 0.95, cone: 0.78, near: 0.06 };
const lockPref = (d) => (d.type.hazard || d.type.heavy ? 0.25 : 0);
function phantomLock() {
  const s = G.sat;
  const p = shipPoint(PHANTOM_MUZZLE[0], PHANTOM_MUZZLE[1]);
  const nose = (s.rot ?? 0) - Math.PI / 2;
  // La Maraña a tiro: es el blanco (en PC, si apuntas más o menos hacia ella)
  const boss = proxOf(G);
  const hidden = (d) => blocked(p.x, p.y, d.x, d.y); // el tiro no atraviesa la Tierra
  if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) < LOCK.range && !hidden(boss)) {
    const b = Math.atan2(boss.y - p.y, boss.x - p.x);
    const aim = G.touch ? b : G.aimX != null ? Math.atan2(G.aimY - p.y, G.aimX - p.x) : nose;
    if (Math.cos(b - aim) > 0.5) return { p, a: b, target: boss };
  }
  if (G.touch) {
    const target = assistOn(G) ? pickTarget(G, p.x, p.y, nose, { range: LOCK.range, cone: Math.PI, prefer: lockPref, hidden }) : null;
    return { p, a: nose, target };
  }
  const far = G.aimX != null && Math.hypot(G.aimX - p.x, G.aimY - p.y) > LOCK.near;
  const a = far ? Math.atan2(G.aimY - p.y, G.aimX - p.x) : nose;
  return { p, a, target: pickTarget(G, p.x, p.y, a, { range: LOCK.range, cone: LOCK.cone, prefer: lockPref, hidden }) };
}
// Estado del cañón para dibujarlo (bobinas, boca y retroceso)
export { titanGuns };
export const phantomGun = () => ({ charge: C.charge ? Math.min(1, C.charge.t / GUN_T) : 0, recoil: C.recoil });


const cfg = () => CARGO[G.skin.model] ?? CARGO.recon;

// Tamaño de una pieza a bordo: reconocible y según lo que es, pero que quepan todas
const held = (it, k = 1) => Math.min(0.0105 * G.ES, it.r * 0.5) * k;
const orbitR = (i) => 0.04 * Math.max(1, G.SS) + (i % 3) * 0.008 * G.ES;
// Radio con el que golpea cada proyectil (las piezas, con el suyo)
const HIT_R = { scrap: 0, slug: 0, missile: 0.013, beam: 0.012, feather: 0.012, tracer: 0.009 };
const hitR = (sh) => (sh.it && (sh.kind === 'scrap' || sh.kind === 'slug') ? sh.it.r : HIT_R[sh.kind] * G.ES);
// Choque de dos cuerpos: lo que gana el golpeado sale de las dos masas y de la velocidad del disparo.
// Contra algo ligero pega fuerte; un meteoro grande o un casco apenas se inmutan
const HIT_K = 0.42; // parte del golpe que se vuelve empuje (el resto se va en abollar y partir)
const scrapForce = (sh, d) => {
  const m = sh.it.type.mass ?? 1;
  const M = d.mass || 1;
  return (HIT_K * 1.4 * m * M * Math.hypot(sh.vx, sh.vy)) / (m + M);
};
// Solo lo grande (casco, panel, viga, ala…) barre una pieza y sigue; lo menudo se queda en la primera
const through = (it) => ((it.type.mass ?? 1) >= 1.13 ? 1 : 0);
// Distancia de un punto al tramo recorrido en este fotograma: un disparo rápido no se salta nada
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1e-9)));
  return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}


export function initCargo(game) {
  G = K.G = game;
  // descargas dentro de La Maraña (se dibujan con los rayos de la carga)
  on('tangleArc', (e) => C.bolts.push({ pts: e.pts, t: 0, col: G.skin.colors.a, seed: Math.random() * 99 }));
  // Un golpe te hace perder la mitad de la carga (salta por el espacio)
  on('hit', (e) => {
    if (G.phase !== 'playing' || e.planet) return;
    const n = Math.ceil(C.items.length / 2);
    const lost = C.items.splice(0, n);
    for (const it of lost) C.fx.push({ k: 'lost', x: G.sat.x, y: G.sat.y, a: Math.random() * TAU, t: 0, it });
    C.heat *= 0.5;
    if (C.missiles) C.missiles = Math.floor(C.missiles / 2);
    if (C.drones.length > 1) C.drones.splice(0, Math.floor(C.drones.length / 2));
    if (n) emit('cargoLost', { n });
  });
}

export function resetCargo() {
  C.items.length = 0;
  C.drones.length = 0;
  C.shots.length = 0;
  C.bolts.length = 0;
  C.fx.length = 0;
  C.queue.length = 0;
  resetTitanGuns();
  C.heat = C.missiles = C.tur = C.made = C.boost = C.hexK = C.wave = 0;
  C.claimed.clear();
  C.charge = null;
  C.recoil = 0;
}

// 0..1 de llenado (para el peso y el HUD)
export function cargoFill() {
  if (!G) return 0;
  const k = cfg();
  if (k.kind === 'hive') return 0;
  return Math.min(1, C.items.length / k.cap);
}
export const cargoWeight = () => cargoFill() * cfg().w;
export function cargoInfo() {
  const k = cfg();
  if (k.kind === 'hive') return { n: C.drones.length, cap: k.drones, sub: C.made % k.cap, subCap: k.cap };
  if (k.kind === 'ammo') return { n: C.items.length, cap: k.cap, sub: C.missiles, subCap: k.missiles };
  return { n: C.items.length, cap: k.cap };
}

// Una pieza absorbida llega a la nave
export function cargoAdd(d) {
  if (!G || G.phase !== 'playing' || d.type.pu) return;
  const k = cfg();
  const it = { type: d.type, variant: d.variant, r: d.r, a: Math.random() * TAU };
  // su miniatura de la bodega (0,005–0,007), antes de que haga falta
  const px = held(it) * G.S * G.dpr;
  prep(`k${it.type.id}:${it.variant}`, () => debrisSprite(it.type, it.variant, px), true);
  if (k.kind === 'hive') {
    C.made++;
    if (C.made % k.cap === 0 && C.drones.length < k.drones) spawnDrone();
    return;
  }
  if (k.kind === 'ammo') {
    C.made++;
    if (C.made % k.per === 0 && C.missiles < k.missiles) C.missiles++;
  }
  if (C.items.length >= k.cap) return;
  if (k.kind === 'clock') it.slot = firstFreeSlot();
  C.items.push(it);
  if (k.kind === 'forge') C.heat = C.items.length / k.cap;
}

function firstFreeSlot() {
  for (let i = 0; i < 12; i++) if (!C.items.some((x) => x.slot === i)) return i;
  return 0;
}

// Onda de la carga (Nova, Quantum) contra La Maraña: más cerca y con más carga, más daño
function waveHit(R, power, chain) {
  const m = proxOf(G);
  if (!m) return;
  const s = G.sat;
  const L = Math.hypot(m.x - s.x, m.y - s.y);
  if (L - m.r < R) strike(G, m.x + ((s.x - m.x) / (L || 1)) * m.r, m.y + ((s.y - m.y) / (L || 1)) * m.r, power, chain);
}

// Blanco de lo guiado: primero lo que está a la vista; si no hay, lo de detrás de la Tierra (la rodea)
const seek = (x, y, range, skip, hazardOnly) => nearest(x, y, range, skip, true, hazardOnly, true) ?? nearest(x, y, range, skip, true, hazardOnly);

// ─── El pulso usa la carga ───────────────────────────────────────────────────────────
export function cargoRelease() {
  if (!G) return;
  const k = cfg();
  const s = G.sat;
  const chain = newChain(G);
  switch (k.kind) {
    case 'net': { // todo en abanico desde su posición en el anillo
      // con La Maraña a tiro, el abanico se cierra hacia ella
      const m = proxOf(G);
      const near = m && Math.hypot(m.x - s.x, m.y - s.y) - m.r < 0.4;
      const face = near ? Math.atan2(m.y - s.y, m.x - s.x) : 0;
      C.items.forEach((it, i) => {
        const a = near ? face + ((i + 0.5) / C.items.length - 0.5) * 1.1 : it.a + C.spin;
        shoot({ x: s.x + Math.cos(a) * 0.04, y: s.y + Math.sin(a) * 0.04, a, sp: 1.25, pierce: through(it), chain, kind: 'scrap', it });
      });
      if (C.items.length) emit('abilityFx', { kind: 'launch' });
      C.items.length = 0;
      break;
    }
    case 'bay': { // francotirador: carga el cañón de riel y dispara UNA pieza perforante
      if (C.charge || !C.items.length) break;
      // al objetivo de la fijación espectral (ver phantomLock); la proa gira hacia él
      const L = phantomLock();
      const a0 = L.target ? Math.atan2(L.target.y - L.p.y, L.target.x - L.p.x) : L.a;
      C.charge = { t: 0, it: C.items.pop(), chain, a: a0, target: L.target };
      s.aimHead = a0 + Math.PI / 2;
      emit('abilityFx', { kind: 'charge' });
      break;
    }
    case 'arc': { // rayos en cadena: cada pieza magnetizada es un rayo que salta 3 veces
      const hit = new Set();
      for (const it of C.items) {
        zap(hit, chain, it.type.color);
      }
      if (C.items.length) emit('abilityFx', { kind: 'zap' });
      C.items.length = 0;
      break;
    }
    case 'forge': { // llamarada en anillo: más calor, más alcance y más fuerza
      const h = C.heat;
      if (h <= 0) break;
      const R = 0.1 + 0.22 * h;
      for (const d of G.debris) {
        if (!alive(d)) continue;
        const v0 = Math.hypot(d.vx, d.vy);
        if (radialImpulse(d, s.x, s.y, R, 0.35 + 0.4 * h) > 0) { tame(d, v0); launch(d, chain, 'cargo'); }
      }
      waveHit(R, h, chain);
      C.fx.push({ k: 'flare', x: s.x, y: s.y, R, t: 0 });
      ring(s.x, s.y, '#fde68a', 0.02, R * 2.6, 0.4, 0.01);
      emit('abilityFx', { kind: 'burn' });
      C.items.length = 0;
      C.heat = 0;
      break;
    }
    case 'ammo': { // misiles cargados en las celdas de las alas
      for (let i = 0; i < C.missiles; i++) {
        const side = i % 2 ? 1 : -1;
        const p = shipPoint(side * 1.1, -0.05);
        const a = (s.rot ?? 0) - Math.PI / 2 + side * 0.9;
        const target = seek(s.x, s.y, REACH.titan.shot, null, true);
        shoot({ x: p.x, y: p.y, a, sp: 0.5, max: 1.5, acc: 4, force: 0.42, chain, kind: 'missile', target, turn: 7, blast: 0.08, life: 1.8, delay: i * 0.1, far: REACH.titan.shot + 0.05, hop: REACH.titan.hop });
      }
      if (C.missiles) emit('abilityFx', { kind: 'launch' });
      C.missiles = 0;
      break;
    }
    case 'prism': { // esquirlas que rebotan de pieza en pieza
      const used = new Set();
      C.items.forEach((it) => {
        const a = it.a + C.spin;
        const target = nearest(s.x, s.y, REACH.aurora.shot, used, true, false, true);
        if (target) used.add(target);
        shoot({ x: s.x + Math.cos(a) * 0.035, y: s.y + Math.sin(a) * 0.035, a, sp: 1.6, force: 0.36, chain, kind: 'beam', it, target, turn: 14, bounce: 2, far: REACH.aurora.shot + 0.05, hop: REACH.aurora.hop });
      });
      if (C.items.length) emit('abilityFx', { kind: 'trap' });
      C.items.length = 0;
      break;
    }
    case 'hive': { // orden de ataque: los drones aceleran
      if (C.drones.length) {
        C.boost = 2.5;
        emit('abilityFx', { kind: 'ram' });
      }
      break;
    }
    case 'clock': { // en secuencia, girando como una manecilla
      const order = [...C.items].sort((a, b) => a.slot - b.slot);
      order.forEach((it, i) => C.queue.push({ it, at: i * 0.05, chain }));
      C.items.length = 0;
      if (order.length) emit('abilityFx', { kind: 'starCut' });
      break;
    }
    case 'mass': { // explosión de todo lo acumulado
      const m = C.items.length;
      if (!m) break;
      const R = 0.1 + 0.014 * m;
      for (const d of G.debris) {
        if (!alive(d)) continue;
        const v0 = Math.hypot(d.vx, d.vy);
        if (radialImpulse(d, s.x, s.y, R, 0.3 + 0.032 * m) > 0) { tame(d, v0); launch(d, chain, 'cargo'); }
      }
      waveHit(R, m, chain);
      C.fx.push({ k: 'nova', x: s.x, y: s.y, R, t: 0 });
      ring(s.x, s.y, '#c084fc', 0.01, R * 2.8, 0.5, 0.012);
      emit('abilityFx', { kind: 'collapse' });
      C.items.length = 0;
      break;
    }
    case 'feather': { // plumas teledirigidas, una por objetivo (peligros primero)
      const used = new Set();
      C.items.forEach((it, i) => {
        const target = seek(s.x, s.y, REACH.seraph.shot, used, true) ?? seek(s.x, s.y, REACH.seraph.shot, used);
        if (target) used.add(target);
        const side = i % 2 ? 1 : -1;
        const a = (s.rot ?? 0) - Math.PI / 2 + side * (0.6 + (i % 5) * 0.25);
        shoot({ x: s.x, y: s.y, a, sp: 0.7, max: 1.5, acc: 5, force: 0.4, chain, kind: 'feather', it, target, turn: 9, life: 1.6, delay: i * 0.025, far: REACH.seraph.shot + 0.05, hop: REACH.seraph.hop });
      });
      if (C.items.length) emit('abilityFx', { kind: 'starCut' });
      C.items.length = 0;
      break;
    }
  }
}

// Un proyectil llega al suelo. No daña a la Tierra: la chatarra se quema en la atmósfera (el mismo
// destello que la que cae sola), el tiro del Phantom pega más fuerte, el misil explota y lo de luz se deshace
function crash(sh) {
  sh.dead = true;
  if (sh.blast) return blast(sh.x, sh.y, sh.blast, sh.chain);
  if (sh.kind === 'scrap' || sh.kind === 'slug') return emit('burn', { x: sh.x, y: sh.y, r: hitR(sh), k: sh.kind === 'slug' ? 0.8 : 0.55 });
  burst(sh.x, sh.y, sh.kind === 'tracer' ? G.skin.colors.flame : G.skin.colors.a, G.touch ? 3 : 5, 0.14, 0.006, 0.3, sh.x * 0.8, sh.y * 0.8);
}

// ─── Simulación ─────────────────────────────────────────────────────────────────────
export function updateCargo(dt) {
  if (!G) return;
  const k = cfg();
  const s = G.sat;
  C.spin += dt * 1.6;
  if (C.boost > 0) C.boost -= dt;
  C.recoil = Math.max(0, C.recoil - dt * 4.5);

  // Phantom: las 4 bobinas se cargan en secuencia y el disparo sale de la boca del cañón
  if (C.charge) {
    // apuntando: la proa gira hacia el objetivo fijado (o se queda donde estaba)
    const tg = C.charge.target;
    if (tg && alive(tg) && !blocked(s.x, s.y, tg.x, tg.y)) C.charge.a = Math.atan2(tg.y - s.y, tg.x - s.x);
    else {
      // el objetivo desapareció mientras cargaba (o no había): se vuelve a fijar. En PC el
      // tiro sigue al cursor hasta el disparo (antes quedaba fijado al pulsar)
      const L = phantomLock();
      C.charge.target = L.target;
      C.charge.a = L.target ? Math.atan2(L.target.y - s.y, L.target.x - s.x) : L.a;
    }
    s.aimHead = C.charge.a + Math.PI / 2;
  }
  if (C.charge && (C.charge.t += dt) >= GUN_T) {
    const p = shipPoint(PHANTOM_MUZZLE[0], PHANTOM_MUZZLE[1]);
    const tg = C.charge.target;
    const a = tg ? Math.atan2(tg.y - p.y, tg.x - p.x) : C.charge.a;
    s.aimHead = null;
    shoot({ x: p.x, y: p.y, a, sp: 2.8, chain: C.charge.chain, kind: 'slug', it: C.charge.it, pierce: 3, life: 0.9 });
    C.fx.push({ k: 'muzzle2', x: p.x, y: p.y, a, t: 0 });
    C.recoil = 1;
    C.charge = null;
    emit('abilityFx', { kind: 'phaseCut' });
  }

  // Titan: torretas automáticas contra peligros cercanos mientras haya munición
  if (k.kind === 'ammo') updateTitanGuns(dt);

  // Quantum: la masa acumulada atrae todo lo cercano, peligros incluidos
  if (k.kind === 'mass' && C.items.length) {
    const m = C.items.length;
    const R = 0.08 + 0.012 * m;
    for (const d of G.debris) {
      if (!alive(d) || d.ballistic) continue;
      const dx = s.x - d.x;
      const dy = s.y - d.y;
      const L = Math.hypot(dx, dy);
      if (L > R || L < 1e-4) continue;
      const f = (0.06 + 0.012 * m) * (1 - L / R);
      d.vx += (dx / L) * f * dt * 4;
      d.vy += (dy / L) * f * dt * 4;
    }
  }

  // Chrono: disparos en cola, cada uno desde su hora del reloj
  for (const q of C.queue) {
    q.at -= dt;
    if (q.at > 0) continue;
    const a0 = -Math.PI / 2 + (q.it.slot / 12) * TAU;
    // cada pieza sale de su hora; con La Maraña a tiro, la manecilla apunta hacia ella
    const m = proxOf(G);
    const a = m && Math.hypot(m.x - s.x, m.y - s.y) - m.r < 0.5 ? Math.atan2(m.y - s.y, m.x - s.x) : a0;
    shoot({ x: s.x + Math.cos(a0) * 0.045, y: s.y + Math.sin(a0) * 0.045, a, sp: 1.35, pierce: through(q.it), chain: q.chain, kind: 'scrap', it: q.it });
    q.done = true;
  }
  if (C.queue.length) C.queue = C.queue.filter((q) => !q.done);

  // Proyectiles
  let nMis = 0;
  for (const sh of C.shots) {
    if (sh.delay > 0) {
      sh.delay -= dt;
      sh.x = sh.ox = s.x;
      sh.y = sh.oy = s.y;
      continue;
    }
    sh.life -= dt;
    sh.rot += dt * 8;
    if (sh.target && !alive(sh.target)) sh.target = null;
    if (!sh.target && (sh.kind === 'missile' || sh.kind === 'feather')) sh.target = seek(sh.x, sh.y, sh.hop, sh.hit);
    let sp = Math.hypot(sh.vx, sh.vy) || 1e-6;
    if (sh.acc) sp = Math.min(sh.max ?? sp, sp + sh.acc * dt);
    // con la Tierra delante, lo guiado vira más fuerte
    const veer = sh.turn && blocked(sh.x, sh.y, sh.x + (sh.vx / sp) * 0.16, sh.y + (sh.vy / sp) * 0.16) ? 2.4 : 1;
    if (sh.kind === 'missile') {
      // guiado suave: giro angular limitado, más ágil cuanto más cerca del blanco
      const tg = sh.target;
      const near = tg ? Math.max(0, 1 - Math.hypot(tg.x - sh.x, tg.y - sh.y) / 0.4) : 0;
      const to = tg && around(sh.x, sh.y, tg.x + tg.vx * 0.05, tg.y + tg.vy * 0.05);
      steer(sh, to ? to.x : null, to ? to.y : null, dt, (4.5 + near * 5) * veer, sp);
      smoke(sh, dt);
      nMis++;
    } else if (sh.target && sh.turn) {
      const to = around(sh.x, sh.y, sh.target.x, sh.target.y);
      const dx = to.x - sh.x;
      const dy = to.y - sh.y;
      const L = Math.hypot(dx, dy) || 1;
      const t = Math.min(1, dt * sh.turn * veer);
      const nx = sh.vx / sp + (dx / L - sh.vx / sp) * t;
      const ny = sh.vy / sp + (dy / L - sh.vy / sp) * t;
      const nl = Math.hypot(nx, ny) || 1;
      sh.vx = (nx / nl) * sp;
      sh.vy = (ny / nl) * sp;
    } else {
      const v = Math.hypot(sh.vx, sh.vy) || 1;
      sh.vx = (sh.vx / v) * sp;
      sh.vy = (sh.vy / v) * sp;
    }
    const px = sh.x;
    const py = sh.y;
    sh.age = (sh.age ?? 0) + dt;
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    // la Tierra lo para: lo que haya antes en su camino sí lo golpea
    let ground = groundHit(px, py, sh.x, sh.y);
    if (ground) Object.assign(sh, ground);
    sh.trail.unshift(sh.x, sh.y);
    if (sh.trail.length > 18) sh.trail.length = 18;
    const hr = hitR(sh);
    for (const d of G.debris) {
      if (!alive(d) || sh.hit.has(d)) continue;
      if (segDist(d.x, d.y, px, py, sh.x, sh.y) > d.r + hr) continue;
      sh.hit.add(d);
      // Torretas del Titan: castigan pero no deciden solas. Un meteoro aguanta 3 impactos,
      // un casco pesado 4 y los tóxicos o núcleos 2; para eso están los misiles.
      if (sh.kind === 'tracer') emit('abilityFx', { kind: 'hit', mat: matOf(d), x: d.x });
      if (sh.kind === 'tracer') {
        const need = d.ballistic || d.type.tail ? 3 : d.type.heavy ? 4 : d.type.hazard || d.type.fuse ? 2 : 1;
        d.chip = (d.chip ?? 0) + 1;
        if (d.chip < need) {
          const L = Math.hypot(sh.vx, sh.vy) || 1;
          d.vx += (sh.vx / L) * 0.05 / (d.mass || 1);
          d.vy += (sh.vy / L) * 0.05 / (d.mass || 1);
          d.flash = 0.12;
          d.hitBy = 'tracer';
          d.hitNew = true;
          burst(d.x, d.y, G.skin.colors.flame, 4, 0.2, 0.006, 0.25);
          C.fx.push({ k: 'chip', x: d.x, y: d.y, t: 0, n: d.chip, need });
          sh.dead = true;
          break;
        }
        d.chip = 0;
      }
      push(d, sh.vx, sh.vy, sh.it && (sh.kind === 'scrap' || sh.kind === 'slug') ? scrapForce(sh, d) : sh.force, sh.chain);
      d.hitBy = sh.kind;
      // chatarra lanzada contra lo pesado: la misma regla que cualquier pieza lanzada (orbital.pair)
      if (sh.kind === 'scrap' || sh.kind === 'slug') {
        if (d.type.fuse) jolt(d, CRIT.t, sh.x, sh.y);
        else if (d.type.id === 'hulk') hitHulk(G, d, sh.x, sh.y, Math.atan2(-sh.vy, -sh.vx), sh.vx / sp, sh.vy / sp, sp);
        emit('clank', { x: sh.x, y: sh.y });
      }
      burst(d.x, d.y, sh.it?.type.color ?? G.skin.colors.a, 5, 0.25, 0.008, 0.35);
      if (sh.blast) {
        blast(sh.x, sh.y, sh.blast, sh.chain, d);
        sh.dead = true;
      } else if (sh.pierce > 0) {
        sh.pierce--;
        if (sh.kind === 'scrap') { // lo barre y sigue, más lenta
          sh.vx *= 0.7;
          sh.vy *= 0.7;
        }
      } else if (sh.bounce > 0) {
        sh.bounce--;
        const n = nearest(sh.x, sh.y, sh.hop ?? 0.35, sh.hit, true, false, true);
        if (n) {
          ground = null; // rebotó antes de llegar al suelo
          sh.target = n;
          const a = Math.atan2(n.y - sh.y, n.x - sh.x);
          sh.vx = Math.cos(a) * sp;
          sh.vy = Math.sin(a) * sp;
        } else sh.dead = true;
      } else sh.dead = true;
      if (sh.dead) break;
    }
    const m = sh.dead ? null : proxOf(G);
    if (m && !sh.in && segDist(m.x, m.y, px, py, sh.x, sh.y) < m.r) {
      sh.in = true; // un impacto por proyectil
      strike(G, sh.x, sh.y, sh.kind === 'tracer' ? 0.12 : 1, sh.chain);
      if (sh.kind === 'beam') C.bolts.push({ pts: [{ x: sh.x, y: sh.y }, ...proxPath(G, 3)], t: 0, col: G.skin.colors.b, seed: Math.random() * 99 }); // la luz rebota por dentro
      if (sh.blast) blast(sh.x, sh.y, sh.blast, sh.chain);
      if (sh.kind !== 'slug') sh.dead = true; // el tiro del Phantom la atraviesa
      else burst(m.x + (m.x - sh.x) * 0.9, m.y + (m.y - sh.y) * 0.9, '#ecfeff', 8, 0.35, 0.009, 0.4);
    }
    if (!sh.dead && ground) crash(sh);
    // se acabó su alcance: se deshace ahí (el misil detona)
    const out = sh.far && Math.hypot(sh.x - sh.ox, sh.y - sh.oy) > sh.far;
    if (!sh.dead && (out || sh.life <= 0 || Math.hypot(sh.x, sh.y) > 1.3)) {
      if (out && !sh.blast) burst(sh.x, sh.y, G.skin.colors.a, G.touch ? 2 : 4, 0.09, 0.006, 0.3);
      if (sh.blast) blast(sh.x, sh.y, sh.blast, sh.chain);
      sh.dead = true;
    }
  }
  if (C.shots.length) C.shots = C.shots.filter((sh) => !sh.dead);
  flightHiss(nMis, dt, s.x);

  updateHive(dt);

  for (const b of C.bolts) b.t += dt;
  if (C.bolts.length) C.bolts = C.bolts.filter((b) => b.t < 0.3);
  for (const f of C.fx) f.t += dt;
  if (C.fx.length) C.fx = C.fx.filter((f) => f.t < 0.6);
}

// ─── Dibujo (coordenadas de mundo) ───────────────────────────────────────────────────
function aimLine(ctx, s, c, lw) {
  const p = shipPoint(PHANTOM_MUZZLE[0], PHANTOM_MUZZLE[1]);
  const tg = C.charge.target;
  const a = tg ? Math.atan2(tg.y - p.y, tg.x - p.x) : C.charge.a;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const end = tg ? null : groundHit(p.x, p.y, p.x + ca * 0.9, p.y + sa * 0.9); // la mira acaba en el suelo
  const L = tg ? Math.hypot(tg.x - p.x, tg.y - p.y) : end ? Math.hypot(end.x - p.x, end.y - p.y) : 0.9;
  const k = Math.min(1, C.charge.t / GUN_T);
  ctx.lineCap = 'round';
  // trazos cortos (sin setLineDash): se "llenan" a medida que carga
  const n = 14;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    if (t0 > k + 0.15) break;
    const t1 = t0 + 0.45 / n;
    ctx.moveTo(p.x + ca * L * t0, p.y + sa * L * t0);
    ctx.lineTo(p.x + ca * L * t1, p.y + sa * L * t1);
  }
  ctx.globalAlpha = 0.35 + 0.45 * k;
  ctx.strokeStyle = c.a;
  ctx.lineWidth = lw * 1.4;
  ctx.stroke();
  if (tg) {
    const R = tg.r * 1.5 + 0.006;
    ctx.globalAlpha = 0.6 + 0.4 * k;
    ctx.lineWidth = lw * 1.6;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const b = (i * Math.PI) / 2 + Math.PI / 4;
      ctx.moveTo(tg.x + Math.cos(b - 0.35) * R, tg.y + Math.sin(b - 0.35) * R);
      ctx.arc(tg.x, tg.y, R * (1.25 - 0.25 * k), b - 0.35, b + 0.35);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

function lockMark(ctx, c, lw, rt) {
  const tg = phantomLock().target;
  if (!tg) return;
  const R = tg.r * 1.7 + 0.008;
  const spin = rt * 1.6;
  ctx.globalAlpha = 0.42 + 0.12 * Math.sin(rt * 5);
  ctx.strokeStyle = c.b;
  ctx.lineWidth = lw * 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const b = spin + (i * Math.PI) / 2;
    ctx.moveTo(tg.x + Math.cos(b - 0.3) * R, tg.y + Math.sin(b - 0.3) * R);
    ctx.arc(tg.x, tg.y, R, b - 0.3, b + 0.3);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}

// Puntos del indicador de carga: los llenos en un relleno y los vacíos en otro. Se ven idénticos;
// antes era una orden por punto (hasta 16 en el Titan) en todos los fotogramas
const PIPS = [[], []];
const CLK = [];
const SHD = []; // esquirlas del prisma: x, y, giro
function pips(ctx, i, col, r, square = false) {
  const L = PIPS[i];
  if (!L.length) return;
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let j = 0; j < L.length; j += 2) {
    if (square) ctx.rect(L[j] - r, L[j + 1] - r, r * 2, r * 2);
    else {
      ctx.moveTo(L[j] + r, L[j + 1]);
      ctx.arc(L[j], L[j + 1], r, 0, TAU);
    }
  }
  ctx.fill();
  L.length = 0;
}

export function drawCargo(ctx, rt, lw, k) {
  if (!G) return;
  const c = G.skin.colors;
  const s = G.sat;
  const kind = cfg().kind;
  const n = C.items.length;
  ctx.save();

  // Phantom cargando: línea de mira (y marca en el objetivo fijado por la ayuda)
  if (kind === 'bay' && C.charge) aimLine(ctx, s, c, lw);
  // Phantom con carga: retícula tenue sobre lo que fijaría el próximo pulso (se ve a qué
  // va a disparar antes de pulsar)
  else if (kind === 'bay' && n) lockMark(ctx, c, lw, rt);

  // Carga visible alrededor de la nave
  if (kind === 'net' || kind === 'prism') {
    if (kind === 'net' && n) {
      // los hilos de la red, todos en un trazo (antes uno por pieza)
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 0.8;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = C.items[i].a + C.spin;
        const R = orbitR(i);
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + Math.cos(a) * R, s.y + Math.sin(a) * R * 0.9);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    C.items.forEach((it, i) => {
      const a = it.a + C.spin;
      const R = orbitR(i);
      const x = s.x + Math.cos(a) * R;
      const y = s.y + Math.sin(a) * R * 0.9;
      if (kind === 'net') {
        piece(ctx, it, x, y, held(it), a * 2, k);
      } else {
        // esquirla de cristal
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, i % 2 ? c.b : c.a, x, y, 0.016 * G.ES, 0.6);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.95;
        SHD.push(x, y, a + rt);
      }
    });
    if (SHD.length) {
      // cuerpos de todas las esquirlas en un relleno y sus bordes en uno por color
      const a1 = 0.0105 * G.ES;
      const b1 = 0.006 * G.ES;
      ctx.fillStyle = '#f0fdfa';
      ctx.lineWidth = lw;
      for (let p = 0; p < 3; p++) {
        ctx.beginPath();
        for (let j = p === 2 ? 3 : 0; j < SHD.length; j += p ? 6 : 3) {
          const u = Math.cos(SHD[j + 2]);
          const v = Math.sin(SHD[j + 2]);
          ctx.moveTo(SHD[j] + v * a1, SHD[j + 1] - u * a1);
          ctx.lineTo(SHD[j] + u * b1, SHD[j + 1] + v * b1);
          ctx.lineTo(SHD[j] - v * a1, SHD[j + 1] + u * a1);
          ctx.lineTo(SHD[j] - u * b1, SHD[j + 1] - v * b1);
          ctx.closePath();
        }
        if (!p) ctx.fill();
        else {
          ctx.strokeStyle = p === 2 ? c.b : c.a;
          ctx.stroke();
        }
      }
      SHD.length = 0;
    }
  } else if (kind === 'arc' && n) {
    // chatarra magnetizada que gira pegada a la nave con chispas
    C.items.forEach((it, i) => {
      const a = it.a + C.spin * 2.2;
      const x = s.x + Math.cos(a) * orbitR(i) * 0.85;
      const y = s.y + Math.sin(a) * orbitR(i) * 0.85;
      piece(ctx, it, x, y, held(it, 0.9), a, k);
      if (Math.sin(rt * 30 + i * 3) > 0.6) {
        ctx.globalAlpha = 0.8;
        zigzag(ctx, s.x, s.y, x, y, c.a, lw * 1.1, rt * 20 + i, 4, 0.2);
      }
    });
  } else if (kind === 'forge' && C.heat > 0) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, '#fb923c', s.x, s.y, 0.05 + C.heat * 0.05, 0.25 + C.heat * 0.45 + 0.08 * Math.sin(rt * 9));
    glow(ctx, '#fde68a', s.x, s.y, 0.025 + C.heat * 0.025, 0.3 + C.heat * 0.4);
    ctx.globalCompositeOperation = 'source-over';
  } else if (kind === 'clock') {
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * TAU;
      const x = s.x + Math.cos(a) * 0.045;
      const y = s.y + Math.sin(a) * 0.045;
      const it = C.items.find((q) => q.slot === i);
      (it ? PIPS[0] : PIPS[1]).push(x, y);
      if (it) CLK.push(it, i);
    }
    ctx.globalAlpha = 1;
    pips(ctx, 0, c.a, 0.0035);
    ctx.globalAlpha = 0.35;
    pips(ctx, 1, 'rgba(148,163,184,.6)', 0.002);
    ctx.globalAlpha = 1;
    for (let j = 0; j < CLK.length; j += 2) {
      const a = -Math.PI / 2 + (CLK[j + 1] / 12) * TAU;
      piece(ctx, CLK[j], s.x + Math.cos(a) * 0.045, s.y + Math.sin(a) * 0.045, held(CLK[j], 0.85), rt + CLK[j + 1], k);
    }
    CLK.length = 0;
  } else if (kind === 'mass' && n) {
    const R = 0.08 + 0.012 * n;
    ctx.globalAlpha = 0.25 + 0.1 * Math.sin(rt * 4);
    ctx.strokeStyle = c.b;
    ctx.lineWidth = lw;
    ctx.setLineDash([0.006, 0.01]);
    ctx.lineDashOffset = -rt * 0.04;
    ctx.beginPath();
    ctx.arc(s.x, s.y, R, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.85;
    const r0 = 0.012 + n * 0.0016;
    const gr = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r0 * 1.6);
    gr.addColorStop(0, '#000');
    gr.addColorStop(0.6, '#0b0418');
    gr.addColorStop(0.85, rgba(c.b, 0.9));
    gr.addColorStop(1, rgba(c.b, 0));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r0 * 1.6, 0, TAU);
    ctx.fill();
  } else if (kind === 'feather' && n) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const a = (s.rot ?? 0) - Math.PI / 2 + side * (1.1 + Math.floor(i / 2) * 0.22) + Math.sin(rt * 2 + i) * 0.04;
      const R = 0.042 + Math.floor(i / 2) * 0.002;
      glow(ctx, '#fde68a', s.x + Math.cos(a) * R, s.y + Math.sin(a) * R, 0.008, 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Indicador de carga: arco de pips alrededor de la nave
  const info = cargoInfo();
  if (info.cap && kind !== 'clock') {
    const wide = kind === 'net' || kind === 'prism' || kind === 'arc'; // por fuera de lo que gira
    const R = (wide ? 0.071 : 0.055) * Math.max(1, G.SS * (wide ? 1 : 0.85));
    const span = Math.PI * 0.9;
    const a0 = Math.PI / 2 + span / 2;
    for (let i = 0; i < info.cap; i++) {
      const a = a0 - (i / Math.max(1, info.cap - 1)) * span;
      PIPS[i < info.n ? 0 : 1].push(s.x + Math.cos(a) * R, s.y + Math.sin(a) * R);
    }
    ctx.globalAlpha = 0.95;
    pips(ctx, 0, c.a, 0.0022);
    ctx.globalAlpha = 0.25;
    pips(ctx, 1, '#94a3b8', 0.0022);
    if (info.subCap) {
      for (let i = 0; i < info.subCap; i++) {
        const a = a0 - (i / Math.max(1, info.subCap - 1)) * span * 0.5 - span * 0.25;
        PIPS[i < info.sub ? 0 : 1].push(s.x + Math.cos(a) * R * 1.18, s.y + Math.sin(a) * R * 1.18);
      }
      ctx.globalAlpha = 1;
      pips(ctx, 0, c.b, 0.002, true);
      ctx.globalAlpha = 0.25;
      pips(ctx, 1, '#94a3b8', 0.002, true);
    }
  }

  drawHive(ctx, rt, lw, c);

  // Proyectiles
  ctx.lineCap = 'round';
  for (const sh of C.shots) {
    if (sh.delay > 0) continue;
    const col = sh.kind === 'feather' ? '#fde68a' : sh.kind === 'tracer' || sh.kind === 'missile' ? c.flame : sh.kind === 'slug' ? c.b : sh.kind === 'beam' ? (sh.trail.length % 4 ? c.a : c.b) : c.a;
    const tr = sh.trail;
    if (sh.kind === 'missile') {
      drawTrail(ctx, tr, lw, c.flame);
      drawMissile(ctx, sh.x, sh.y, Math.atan2(sh.vy, sh.vx), 0.0125 * G.ES, c, rt, sh.seed ?? 0);
      continue;
    }
    // estela en 3 bandas (un trazo cada una) en vez de un trazo por tramo (hasta 8)
    ctx.strokeStyle = col;
    const ba = sh.kind === 'scrap' ? 0.35 : 0.7;
    const bw = sh.kind === 'slug' || sh.kind === 'beam' ? 2.6 : 1.6;
    bandTrail(ctx, tr, 3, (f) => {
      ctx.globalAlpha = ba * f;
      ctx.lineWidth = lw * bw * f + lw * 0.3;
    });
    ctx.globalCompositeOperation = 'lighter';
    const real = sh.it && (sh.kind === 'scrap' || sh.kind === 'slug') ? sh.it.r * DV * Math.min(1, 0.5 + (sh.age ?? 0) * 5) : 0; // se despliega al salir
    glow(ctx, col, sh.x, sh.y, real ? real * 1.5 : 0.015 * G.ES, real ? 0.55 : 0.9);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (sh.kind === 'scrap' && sh.it) piece(ctx, sh.it, sh.x, sh.y, real, sh.rot, k);
    else if (sh.kind === 'feather') {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(Math.atan2(sh.vy, sh.vx));
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.0145 * G.ES, 0.0044 * G.ES, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    } else if (sh.kind === 'slug') {
      // trazador de riel: núcleo blanco largo con halo del color de la skin
      const v = Math.hypot(sh.vx, sh.vy) || 1;
      const ux = sh.vx / v;
      const uy = sh.vy / v;
      ctx.lineCap = 'round';
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 3.2;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(sh.x - ux * 0.09, sh.y - uy * 0.09);
      ctx.lineTo(sh.x, sh.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lw * 1.3;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(sh.x - ux * 0.065, sh.y - uy * 0.065);
      ctx.lineTo(sh.x, sh.y);
      ctx.stroke();
      if (sh.it) piece(ctx, sh.it, sh.x, sh.y, real, Math.atan2(uy, ux), k); // la pieza de la bodega, a toda velocidad
    } else if (sh.kind === 'missile') {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(Math.atan2(sh.vy, sh.vx));
      ctx.fillStyle = c.a;
      ctx.fillRect(-0.008, -0.0025, 0.013, 0.005);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0.005, -0.0025, 0.003, 0.005);
      ctx.restore();
    } else if (sh.kind === 'beam') {
      // la esquirla de cristal, de punta hacia donde va: cara clara y cara en sombra de color
      const v = Math.hypot(sh.vx, sh.vy) || 1;
      const ux = (sh.vx / v) * 0.0155 * G.ES;
      const uy = (sh.vy / v) * 0.0155 * G.ES;
      for (const q of [1, -1]) {
        ctx.fillStyle = q > 0 ? '#f0fdfa' : col;
        ctx.beginPath();
        ctx.moveTo(sh.x + ux, sh.y + uy);
        ctx.lineTo(sh.x - uy * 0.42 * q, sh.y + ux * 0.42 * q);
        ctx.lineTo(sh.x - ux * 0.8, sh.y - uy * 0.8);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 0.0034 * G.ES, 0, TAU);
      ctx.fill();
    }
  }

  // Rayos en cadena (Arc Tempest)
  for (const b of C.bolts) {
    const f = 1 - b.t / 0.3;
    ctx.globalAlpha = f;
    for (let i = 1; i < b.pts.length; i++) {
      zigzag(ctx, b.pts[i - 1].x, b.pts[i - 1].y, b.pts[i].x, b.pts[i].y, c.a, lw * 2.2 * f + lw, b.seed + i, 7, 0.22);
      zigzag(ctx, b.pts[i - 1].x, b.pts[i - 1].y, b.pts[i].x, b.pts[i].y, '#ffffff', lw * 0.8, b.seed + i * 3, 7, 0.12);
    }
  }

  // Efectos
  ctx.globalCompositeOperation = 'lighter';
  for (const f of C.fx) {
    const t = f.t / 0.6;
    if (f.k === 'flare') {
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = lw * 6 * (1 - t) + lw;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.R * (0.3 + t * 0.8), 0, TAU);
      ctx.stroke();
      glow(ctx, '#fde68a', f.x, f.y, f.R * (1 - t * 0.5), (1 - t) * 0.5);
    } else if (f.k === 'nova') {
      glow(ctx, c.b, f.x, f.y, f.R * (0.4 + t), (1 - t) * 0.8);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 3 * (1 - t);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.R * t, 0, TAU);
      ctx.stroke();
    } else if (f.k === 'boom') {
      glow(ctx, c.flame, f.x, f.y, f.R * (0.6 + t * 0.6), (1 - t) * 0.9);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 2 * (1 - t);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.R * (0.3 + t), 0, TAU);
      ctx.stroke();
    } else if (f.k === 'muzzle2') {
      // fogonazo en cono + anillo de choque perpendicular al cañón
      const q = Math.min(1, f.t / 0.25);
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.a);
      ctx.globalAlpha = 1 - q;
      const L = 0.05 * (0.6 + q);
      const gr = ctx.createLinearGradient(0, 0, L, 0);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.3, c.b);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(0, -0.004);
      ctx.lineTo(L, 0);
      ctx.lineTo(0, 0.004);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 1.4 * (1 - q);
      ctx.beginPath();
      ctx.ellipse(0.006 + q * 0.012, 0, 0.004 + q * 0.004, 0.012 + q * 0.02, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      glow(ctx, '#ffffff', f.x, f.y, 0.014 * (1 - q), 1 - q);
    } else if (f.k === 'hexwave') {
      ctx.globalAlpha = (1 - t) * 0.8;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 2.5 * (1 - t);
      ctx.beginPath();
      const r = f.R * (1 + t * 1.4);
      for (let i = 0; i <= 6; i++) ctx.lineTo(f.x + Math.cos(C.form + (i / 6) * TAU) * r, f.y + Math.sin(C.form + (i / 6) * TAU) * r);
      ctx.stroke();
    } else if (f.k === 'chip') {
      // marcas de impacto: segmentos del anillo que indican cuántos faltan
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = lw * 1.6;
      for (let i = 0; i < f.need; i++) {
        ctx.strokeStyle = i < f.n ? c.flame : 'rgba(148,163,184,.6)';
        const a0 = -Math.PI / 2 + (i / f.need) * TAU + 0.15;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 0.022, a0, a0 + TAU / f.need - 0.3);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
    } else if (f.k === 'muzzle') {
      // fogonazo: núcleo blanco, lengua de fuego en la dirección del tiro y chispas laterales
      const e = Math.max(0, 1 - t * 3);
      glow(ctx, '#fff7ed', f.x, f.y, 0.012 * (1 - t * 2), e);
      if (f.a !== undefined && e > 0) {
        const ca = Math.cos(f.a);
        const sa = Math.sin(f.a);
        ctx.globalAlpha = e;
        ctx.strokeStyle = c.flame;
        ctx.lineWidth = lw * 2.2 * e;
        ctx.beginPath();
        ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x + ca * 0.02 * e, f.y + sa * 0.02 * e);
        ctx.moveTo(f.x - sa * 0.008 * e, f.y + ca * 0.008 * e);
        ctx.lineTo(f.x + sa * 0.008 * e, f.y - ca * 0.008 * e);
        ctx.stroke();
        glow(ctx, c.flame, f.x + ca * 0.008, f.y + sa * 0.008, 0.02 * e, e * 0.6);
      }
    } else if (f.k === 'ram') {
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 1.5;
      ctx.beginPath();
      const r = 0.01 + t * 0.04;
      for (let i = 0; i <= 6; i++) ctx.lineTo(f.x + Math.cos((i / 6) * TAU) * r, f.y + Math.sin((i / 6) * TAU) * r);
      ctx.stroke();
    } else if (f.k === 'lost') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1 - t;
      piece(ctx, f.it, f.x + Math.cos(f.a) * t * 0.12, f.y + Math.sin(f.a) * t * 0.12, held(f.it, 1.3), t * 9, k);
      ctx.globalCompositeOperation = 'lighter';
    }
  }
  ctx.restore();
}
