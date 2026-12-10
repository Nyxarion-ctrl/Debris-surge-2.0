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
import { BALANCE as B } from '../config/balance.js';
import { emit, on } from '../core/events.js';
import { launch } from './orbital.js';
import { newChain } from './scoring.js';
import { TAU, radialImpulse } from './physics.js';
import { debrisSprite, SPRITE_PAD, glowDot } from './sprites.js';
import { hiveDrone, zigzag } from './ship.js';
import { MODELS, WARDEN_BAYS, WARDEN_NODES, PHANTOM_MUZZLE, TITAN_GUN } from './art/ships.js';
import { burst, ring } from './particles.js';
import { springTo, dashTo, turnTo, separate, slot } from './drone.js';
import { rgba } from './color.js';
import { steer, smoke, flightHiss, drawTrail, drawMissile, explode } from './missile.js';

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
// Estado del cañón para dibujarlo (bobinas, boca y retroceso)
// Cañones de ala del Titan: giro con límite de velocidad y topes mecánicos, ambos fijan el
// mismo blanco (sincronizados), disparan solo cuando apuntan y alternan cañón con retroceso.
const TG = { aim: [0, 0], vel: [0, 0], rec: [0, 0], heat: [0, 0], barrel: [0, 0], side: 0, lock: false, next: 0, target: null };
const TG_ARC = [[-1.95, 0.55], [-0.55, 1.95]]; // topes por ala (rad desde la proa)
export const titanGuns = () => TG;
export const phantomGun = () => ({ charge: C.charge ? Math.min(1, C.charge.t / GUN_T) : 0, recoil: C.recoil });
const C = { charge: null, recoil: 0, items: [], heat: 0, missiles: 0, drones: [], shots: [], bolts: [], fx: [], queue: [], tur: 0, made: 0, boost: 0, spin: 0, form: 0, hexK: 0, wave: 0, claimed: new Set() };

const cfg = () => CARGO[G.skin.model] ?? CARGO.recon;
const alive = (d) => d && d.type && !d.dead && d.state !== 'absorbing' && d.state !== 'expelled';
const shipU = () => B.sat.r * G.ES * 0.9 * (MODELS[G.skin.model]?.scale ?? 1);
function shipPoint(px, py) {
  const u = shipU();
  const r = G.sat.rot ?? 0;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: G.sat.x + (px * c - py * s) * u, y: G.sat.y + (px * s + py * c) * u };
}

export function initCargo(game) {
  G = game;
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
  TG.aim[0] = TG.aim[1] = TG.vel[0] = TG.vel[1] = TG.rec[0] = TG.rec[1] = TG.heat[0] = TG.heat[1] = 0;
  TG.lock = false;
  TG.target = null;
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

// ─── El pulso usa la carga ───────────────────────────────────────────────────────────
export function cargoRelease() {
  if (!G) return;
  const k = cfg();
  const s = G.sat;
  const chain = newChain(G);
  switch (k.kind) {
    case 'net': { // todo en abanico desde su posición en el anillo
      C.items.forEach((it) => {
        const a = it.a + C.spin;
        shoot({ x: s.x + Math.cos(a) * 0.04, y: s.y + Math.sin(a) * 0.04, a, sp: 1.25, force: 0.5, chain, kind: 'scrap', it });
      });
      if (C.items.length) emit('abilityFx', { kind: 'launch' });
      C.items.length = 0;
      break;
    }
    case 'bay': { // francotirador: carga el cañón de riel y dispara UNA pieza perforante
      if (C.charge || !C.items.length) break;
      C.charge = { t: 0, it: C.items.pop(), chain };
      emit('abilityFx', { kind: 'charge' });
      break;
    }
    case 'arc': { // rayos en cadena: cada pieza magnetizada es un rayo que salta 3 veces
      const hit = new Set();
      for (const it of C.items) {
        let from = { x: s.x, y: s.y };
        const pts = [from];
        for (let j = 0; j < 3; j++) {
          const d = nearest(from.x, from.y, j ? 0.24 : 0.45, hit, true);
          if (!d) break;
          hit.add(d);
          push(d, d.x - from.x, d.y - from.y, 0.55, chain);
          pts.push({ x: d.x, y: d.y });
          from = d;
        }
        if (pts.length > 1) C.bolts.push({ pts, t: 0, col: it.type.color, seed: Math.random() * 99 });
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
        if (radialImpulse(d, s.x, s.y, R, 0.35 + 0.55 * h) > 0) launch(d, chain, 'cargo');
      }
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
        const target = nearest(p.x, p.y, 0.9, null, true, true);
        shoot({ x: p.x, y: p.y, a, sp: 0.5, max: 1.5, acc: 4, force: 0.6, chain, kind: 'missile', target, turn: 7, blast: 0.08, life: 1.8, delay: i * 0.1 });
      }
      if (C.missiles) emit('abilityFx', { kind: 'launch' });
      C.missiles = 0;
      break;
    }
    case 'prism': { // esquirlas que rebotan de pieza en pieza
      const used = new Set();
      C.items.forEach((it) => {
        const a = it.a + C.spin;
        const target = nearest(s.x, s.y, 0.6, used, true);
        if (target) used.add(target);
        shoot({ x: s.x + Math.cos(a) * 0.035, y: s.y + Math.sin(a) * 0.035, a, sp: 1.6, force: 0.5, chain, kind: 'beam', it, target, turn: 14, bounce: 2 });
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
        if (radialImpulse(d, s.x, s.y, R, 0.3 + 0.045 * m) > 0) launch(d, chain, 'cargo');
      }
      C.fx.push({ k: 'nova', x: s.x, y: s.y, R, t: 0 });
      ring(s.x, s.y, '#c084fc', 0.01, R * 2.8, 0.5, 0.012);
      emit('abilityFx', { kind: 'collapse' });
      C.items.length = 0;
      break;
    }
    case 'feather': { // plumas teledirigidas, una por objetivo (peligros primero)
      const used = new Set();
      C.items.forEach((it, i) => {
        const target = nearest(s.x, s.y, 0.8, used, true, true) ?? nearest(s.x, s.y, 0.8, used, true);
        if (target) used.add(target);
        const side = i % 2 ? 1 : -1;
        const a = (s.rot ?? 0) - Math.PI / 2 + side * (0.6 + (i % 5) * 0.25);
        shoot({ x: s.x, y: s.y, a, sp: 0.7, max: 1.5, acc: 5, force: 0.55, chain, kind: 'feather', it, target, turn: 9, life: 1.6, delay: i * 0.025 });
      });
      if (C.items.length) emit('abilityFx', { kind: 'starCut' });
      C.items.length = 0;
      break;
    }
  }
}

// Pieza más cercana (opcional: solo peligros primero)
function nearest(x, y, range, skip, any, hazardOnly = false) {
  let best = null;
  let bd = range;
  for (const d of G.debris) {
    if (!alive(d) || (skip && skip.has(d))) continue;
    if (hazardOnly && !d.type.hazard && !d.type.heavy && !d.type.fuse) continue;
    if (!any && d.type.absorb) continue;
    const k = Math.hypot(d.x - x, d.y - y);
    if (k < bd) {
      bd = k;
      best = d;
    }
  }
  return best;
}

// Empuja una pieza (en la dirección dada + hacia fuera del planeta) y la cuenta como lanzada
function push(d, dx, dy, f, chain) {
  const L = Math.hypot(dx, dy) || 1;
  const k = f / (d.mass || 1);
  d.vx += (dx / L) * k;
  d.vy += (dy / L) * k;
  const r = Math.hypot(d.x, d.y) || 1;
  d.vx += (d.x / r) * k * 0.6;
  d.vy += (d.y / r) * k * 0.6;
  launch(d, chain, 'cargo');
}

function shoot(o) {
  C.shots.push({ trail: [], hit: new Set(), life: 1.4, delay: 0, pierce: 0, bounce: 0, turn: 0, acc: 0, ...o, vx: Math.cos(o.a) * o.sp, vy: Math.sin(o.a) * o.sp, rot: Math.random() * TAU, seed: Math.random() });
}

function spawnDrone() {
  const i = C.drones.length % WARDEN_BAYS.length;
  const [bx, by] = WARDEN_BAYS[i];
  const p = shipPoint(bx, by);
  C.drones.push({ x: p.x, y: p.y, vx: 0, vy: 0, ang: (G.sat.rot ?? 0) - Math.PI / 2, mode: 'form', target: null, charges: 4, cool: 0.5, trail: [], home: false });
  emit('abilityFx', { kind: 'ram' });
}

// ─── Simulación ─────────────────────────────────────────────────────────────────────
// Material de una pieza para el sonido y la reacción a los impactos
export const matOf = (d) => {
  const t = d.type;
  if (t.group === 'meteor' || d.ballistic) return 'rock';
  if (t.group === 'toxic') return 'toxic';
  if (t.heavy) return 'heavy';
  if (t.cat === 'special' || t.cat === 'ancient' || t.cat === 'legendary') return 'crystal';
  return 'metal';
};

// Ángulo de un punto del mundo visto desde un pivote del modelo (0 = proa, + horario)
function modelAim(px, py, wx, wy) {
  const p = shipPoint(px, py);
  const r = G.sat.rot ?? 0;
  const c = Math.cos(r);
  const sn = Math.sin(r);
  const dx = wx - p.x;
  const dy = wy - p.y;
  return Math.atan2(dx * c + dy * sn, -(-dx * sn + dy * c));
}

function updateTitanGuns(dt) {
  const s = G.sat;
  // Blanco compartido: se mantiene mientras siga vivo y a tiro (evita saltar entre piezas)
  let d = TG.target;
  if (!d || !alive(d) || Math.hypot(d.x - s.x, d.y - s.y) > 0.38) d = TG.target = C.items.length ? nearest(s.x, s.y, 0.34, null, true, true) : null;
  TG.lock = !!d;
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const [lo, hi] = TG_ARC[i];
    // en reposo vuelven a la proa con un barrido muy suave
    let want = d ? modelAim(side * TITAN_GUN[0], TITAN_GUN[1], d.x + d.vx * 0.12, d.y + d.vy * 0.12) : Math.sin(C.spin * 0.4) * 0.12;
    want = Math.max(lo, Math.min(hi, want));
    // muelle críticamente amortiguado con velocidad angular máxima: sin temblor ni rebote
    const w = 16;
    const acc = w * w * (want - TG.aim[i]) - 2 * w * TG.vel[i];
    TG.vel[i] = Math.max(-6, Math.min(6, TG.vel[i] + acc * dt));
    TG.aim[i] = Math.max(lo, Math.min(hi, TG.aim[i] + TG.vel[i] * dt));
    TG.rec[i] = Math.max(0, TG.rec[i] - dt * 5);
    TG.heat[i] = Math.max(0, TG.heat[i] - dt * 0.9);
  }
  if ((TG.next -= dt) > 0 || !d || !C.items.length) return;
  // Dispara el ala que mejor apunta (alternando) y solo si está alineada
  const order = TG.side ? [1, 0] : [0, 1];
  for (const i of order) {
    const side = i ? 1 : -1;
    const want = modelAim(side * TITAN_GUN[0], TITAN_GUN[1], d.x, d.y);
    if (Math.abs(want - TG.aim[i]) > 0.12) continue;
    const it = C.items.pop();
    TG.barrel[i] ^= 1;
    const bx = TG.barrel[i] ? 0.055 : -0.055;
    const ca = Math.cos(TG.aim[i]);
    const sa = Math.sin(TG.aim[i]);
    const p = shipPoint(side * TITAN_GUN[0] + bx * ca + 0.52 * sa, TITAN_GUN[1] + bx * sa - 0.52 * ca);
    const r = s.rot ?? 0;
    const a = r + TG.aim[i] - Math.PI / 2;
    shoot({ x: p.x, y: p.y, a, sp: 1.8, force: 0.32, chain: newChain(G), kind: 'tracer', it, target: d, turn: 6, life: 0.7 });
    C.fx.push({ k: 'muzzle', x: p.x, y: p.y, a, t: 0 });
    burst(p.x, p.y, G.skin.colors.flame, 4, 0.16, 0.004, 0.22);
    TG.rec[i] = 1;
    TG.heat[i] = Math.min(1, TG.heat[i] + 0.35);
    TG.next = 0.45;
    TG.side = i ? 0 : 1;
    emit('abilityFx', { kind: 'titanShot', x: p.x });
    return;
  }
  TG.next = 0.05;
}

export function updateCargo(dt) {
  if (!G) return;
  const k = cfg();
  const s = G.sat;
  C.spin += dt * 1.6;
  if (C.boost > 0) C.boost -= dt;
  C.recoil = Math.max(0, C.recoil - dt * 4.5);

  // Phantom: las 4 bobinas se cargan en secuencia y el disparo sale de la boca del cañón
  if (C.charge && (C.charge.t += dt) >= GUN_T) {
    const a = (s.rot ?? 0) - Math.PI / 2;
    const p = shipPoint(PHANTOM_MUZZLE[0], PHANTOM_MUZZLE[1]);
    shoot({ x: p.x, y: p.y, a, sp: 2.8, force: 0.95, chain: C.charge.chain, kind: 'slug', it: C.charge.it, pierce: 3, life: 0.9 });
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
    const a = -Math.PI / 2 + (q.it.slot / 12) * TAU;
    shoot({ x: s.x + Math.cos(a) * 0.045, y: s.y + Math.sin(a) * 0.045, a, sp: 1.35, force: 0.5, chain: q.chain, kind: 'scrap', it: q.it });
    q.done = true;
  }
  if (C.queue.length) C.queue = C.queue.filter((q) => !q.done);

  // Proyectiles
  let nMis = 0;
  for (const sh of C.shots) {
    if (sh.delay > 0) {
      sh.delay -= dt;
      sh.x = s.x;
      sh.y = s.y;
      continue;
    }
    sh.life -= dt;
    sh.rot += dt * 8;
    if (sh.target && !alive(sh.target)) sh.target = null;
    if (!sh.target && (sh.kind === 'missile' || sh.kind === 'feather')) sh.target = nearest(sh.x, sh.y, 0.6, sh.hit, true);
    let sp = Math.hypot(sh.vx, sh.vy) || 1e-6;
    if (sh.acc) sp = Math.min(sh.max ?? sp, sp + sh.acc * dt);
    if (sh.kind === 'missile') {
      // guiado suave: giro angular limitado, más ágil cuanto más cerca del blanco
      const tg = sh.target;
      const near = tg ? Math.max(0, 1 - Math.hypot(tg.x - sh.x, tg.y - sh.y) / 0.4) : 0;
      steer(sh, tg ? tg.x + tg.vx * 0.05 : null, tg ? tg.y + tg.vy * 0.05 : null, dt, 4.5 + near * 5, sp);
      smoke(sh, dt);
      nMis++;
    } else if (sh.target && sh.turn) {
      const dx = sh.target.x - sh.x;
      const dy = sh.target.y - sh.y;
      const L = Math.hypot(dx, dy) || 1;
      const t = Math.min(1, dt * sh.turn);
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
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    sh.trail.unshift(sh.x, sh.y);
    if (sh.trail.length > 18) sh.trail.length = 18;
    const hr = sh.kind === 'missile' ? 0.012 : 0.009;
    for (const d of G.debris) {
      if (!alive(d) || sh.hit.has(d)) continue;
      if (Math.hypot(d.x - sh.x, d.y - sh.y) > d.r + hr) continue;
      sh.hit.add(d);
      // Torretas del Titan: castigan pero no deciden solas. Un meteoro aguanta 3 impactos,
      // un casco pesado 4 y los tóxicos o núcleos 2; para eso están los misiles.
      if (sh.kind === 'tracer' || sh.kind === 'missile') emit('abilityFx', { kind: sh.kind === 'tracer' ? 'hit' : 'mhit', mat: matOf(d), x: d.x });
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
      push(d, sh.vx, sh.vy, sh.force, sh.chain);
      d.hitBy = sh.kind;
      burst(d.x, d.y, sh.it?.type.color ?? G.skin.colors.a, 5, 0.25, 0.008, 0.35);
      if (sh.blast) {
        blast(sh.x, sh.y, sh.blast, sh.chain, d);
        sh.dead = true;
      } else if (sh.pierce > 0) {
        sh.pierce--;
      } else if (sh.bounce > 0) {
        sh.bounce--;
        const n = nearest(sh.x, sh.y, 0.35, sh.hit, true);
        if (n) {
          sh.target = n;
          const a = Math.atan2(n.y - sh.y, n.x - sh.x);
          sh.vx = Math.cos(a) * sp;
          sh.vy = Math.sin(a) * sp;
        } else sh.dead = true;
      } else sh.dead = true;
      if (sh.dead) break;
    }
    if (!sh.dead && (sh.life <= 0 || Math.hypot(sh.x, sh.y) > 1.3)) {
      if (sh.blast) blast(sh.x, sh.y, sh.blast, sh.chain);
      sh.dead = true;
    }
  }
  if (C.shots.length) C.shots = C.shots.filter((sh) => !sh.dead);
  flightHiss(nMis, dt, s.x);

  // Warden: colmena en formación. Cada dron tiene su puesto en un anillo que gira despacio;
  // sale a embestir (fijar → embestir → volver) y regresa a su puesto. Con la habilidad
  // activa la colmena se cierra en un hexágono enlazado que lanza ondas sincronizadas.
  const hex = G.ability?.id === 'drones' ? 1 : 0;
  C.hexK += (hex - C.hexK) * Math.min(1, dt * 3.5);
  C.form += dt * (0.55 + C.hexK * 0.35);
  const n = C.drones.length;
  const R = shipU() * (2.35 - C.hexK * 0.35);
  for (const [i, dr] of C.drones.entries()) {
    dr.cool -= dt;
    // en hexágono los puestos caen en los vértices (60° exactos)
    const sl = slot(s.x, s.y, i, C.hexK > 0.5 ? 6 : n, R, C.form);
    if (dr.target && (!alive(dr.target) || dr.target.pushT > 0)) {
      dr.target = null;
      dr.mode = 'form';
    }
    if (dr.home) {
      springTo(dr, s.x, s.y, dt, 9);
      turnTo(dr, Math.atan2(s.y - dr.y, s.x - dr.x), dt, 8);
      if (Math.hypot(s.x - dr.x, s.y - dr.y) < 0.012) dr.gone = true;
      continue;
    }
    if (dr.mode === 'form') {
      springTo(dr, sl.x, sl.y, dt, 11);
      turnTo(dr, sl.a + Math.PI / 2, dt, 7); // proa en la dirección del giro
      if (dr.cool <= 0 && C.hexK < 0.5) {
        const t = nearest(dr.x, dr.y, 0.5, C.claimed, true, true) ?? nearest(dr.x, dr.y, 0.28, C.claimed, true);
        if (t) {
          dr.target = t;
          C.claimed.add(t);
          dr.mode = 'lock';
          dr.lockT = 0.2;
        }
      }
    } else if (dr.mode === 'lock') {
      springTo(dr, sl.x, sl.y, dt, 11);
      turnTo(dr, Math.atan2(dr.target.y - dr.y, dr.target.x - dr.x), dt, 16);
      if ((dr.lockT -= dt) <= 0) dr.mode = 'dash';
    } else if (dr.mode === 'dash') {
      const d = dr.target;
      const L = dashTo(dr, d.x, d.y, dt, C.boost > 0 ? 1.7 : 1.25);
      turnTo(dr, Math.atan2(dr.vy, dr.vx), dt, 20);
      if (L < d.r + 0.012) {
        push(d, dr.vx, dr.vy, 0.6, newChain(G));
        emit('abilityFx', { kind: 'ram' });
        C.fx.push({ k: 'ram', x: d.x, y: d.y, t: 0 });
        C.claimed.delete(d);
        dr.target = null;
        dr.mode = 'form';
        dr.cool = C.boost > 0 ? 0.15 : 0.45;
        dr.vx *= -0.3;
        dr.vy *= -0.3;
        if (--dr.charges <= 0) dr.home = true;
      }
    }
    if (dr.mode !== 'form' || Math.hypot(dr.vx, dr.vy) > 0.25) {
      dr.trail.unshift(dr.x, dr.y);
      if (dr.trail.length > 14) dr.trail.length = 14;
    } else if (dr.trail.length) dr.trail.length = Math.max(0, dr.trail.length - 2);
  }
  separate(C.drones, 0.018, dt);
  if (C.drones.some((d) => d.gone)) C.drones = C.drones.filter((d) => !d.gone);
  // Onda del hexágono: cada 1,1 s empuja hacia fuera lo que roza el anillo
  if (C.hexK > 0.8 && n >= 2 && (C.wave -= dt) <= 0) {
    C.wave = 1.1;
    const chain = newChain(G);
    for (const d of G.debris) {
      if (!alive(d)) continue;
      if (radialImpulse(d, s.x, s.y, R * 2.4, 0.22) > 0) launch(d, chain, 'cargo');
    }
    C.fx.push({ k: 'hexwave', x: s.x, y: s.y, R, t: 0 });
  }

  for (const b of C.bolts) b.t += dt;
  if (C.bolts.length) C.bolts = C.bolts.filter((b) => b.t < 0.3);
  for (const f of C.fx) f.t += dt;
  if (C.fx.length) C.fx = C.fx.filter((f) => f.t < 0.6);
}

function blast(x, y, R, chain, hit = null) {
  for (const d of G.debris) {
    if (!alive(d)) continue;
    const L = Math.hypot(d.x - x, d.y - y);
    if (L > R + d.r) continue;
    push(d, d.x - x, d.y - y, 0.55 * (1 - L / (R + d.r)) + 0.25, chain);
  }
  C.fx.push({ k: 'boom', x, y, R, t: 0 });
  explode(x, y, R * 0.3, hit ? matOf(hit) : 'metal', hit ? hit.type.r / 0.02 : 0.8, G.skin.colors.flame);
}

// ─── Dibujo (coordenadas de mundo) ───────────────────────────────────────────────────
function piece(ctx, it, x, y, size, rot, k) {
  const img = debrisSprite(it.type, it.variant, size * k);
  const hs = SPRITE_PAD * size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(img, -hs, -hs, hs * 2, hs * 2);
  ctx.restore();
}
function glow(ctx, col, x, y, r, a) {
  ctx.globalAlpha = a;
  ctx.drawImage(glowDot(col), x - r, y - r, r * 2, r * 2);
}

export function drawCargo(ctx, rt, lw, k) {
  if (!G) return;
  const c = G.skin.colors;
  const s = G.sat;
  const kind = cfg().kind;
  const n = C.items.length;
  ctx.save();

  // Carga visible alrededor de la nave
  if (kind === 'net' || kind === 'prism') {
    C.items.forEach((it, i) => {
      const a = it.a + C.spin;
      const R = 0.038 + (i % 3) * 0.006;
      const x = s.x + Math.cos(a) * R;
      const y = s.y + Math.sin(a) * R * 0.9;
      if (kind === 'net') {
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * 0.8;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        piece(ctx, it, x, y, 0.006, a * 2, k);
      } else {
        // esquirla de cristal
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, i % 2 ? c.b : c.a, x, y, 0.012, 0.6);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.95;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + rt);
        ctx.beginPath();
        ctx.moveTo(0, -0.007);
        ctx.lineTo(0.004, 0);
        ctx.lineTo(0, 0.007);
        ctx.lineTo(-0.004, 0);
        ctx.closePath();
        ctx.fillStyle = '#f0fdfa';
        ctx.fill();
        ctx.strokeStyle = i % 2 ? c.b : c.a;
        ctx.lineWidth = lw;
        ctx.stroke();
        ctx.restore();
      }
    });
  } else if (kind === 'arc' && n) {
    // chatarra magnetizada que gira pegada a la nave con chispas
    C.items.forEach((it, i) => {
      const a = it.a + C.spin * 2.2;
      const x = s.x + Math.cos(a) * 0.03;
      const y = s.y + Math.sin(a) * 0.03;
      piece(ctx, it, x, y, 0.005, a, k);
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
      ctx.globalAlpha = it ? 1 : 0.35;
      ctx.fillStyle = it ? c.a : 'rgba(148,163,184,.6)';
      ctx.beginPath();
      ctx.arc(x, y, it ? 0.0035 : 0.002, 0, TAU);
      ctx.fill();
      if (it) piece(ctx, it, x, y, 0.005, rt + i, k);
    }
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
    const R = 0.055;
    const span = Math.PI * 0.9;
    const a0 = Math.PI / 2 + span / 2;
    for (let i = 0; i < info.cap; i++) {
      const a = a0 - (i / Math.max(1, info.cap - 1)) * span;
      ctx.globalAlpha = i < info.n ? 0.95 : 0.25;
      ctx.fillStyle = i < info.n ? c.a : '#94a3b8';
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * R, s.y + Math.sin(a) * R, 0.0022, 0, TAU);
      ctx.fill();
    }
    if (info.subCap) {
      for (let i = 0; i < info.subCap; i++) {
        const a = a0 - (i / Math.max(1, info.subCap - 1)) * span * 0.5 - span * 0.25;
        ctx.globalAlpha = i < info.sub ? 1 : 0.25;
        ctx.fillStyle = i < info.sub ? c.b : '#94a3b8';
        ctx.fillRect(s.x + Math.cos(a) * R * 1.18 - 0.002, s.y + Math.sin(a) * R * 1.18 - 0.002, 0.004, 0.004);
      }
    }
  }

  // Colmena: enlaces del hexágono (con la habilidad), estelas, miras y drones
  if (C.hexK > 0.05 && C.drones.length > 1) {
    ctx.globalCompositeOperation = 'lighter';
    const ds = C.drones.filter((d) => d.mode === 'form' && !d.home);
    ctx.lineWidth = lw * 1.3;
    for (let i = 0; i < ds.length; i++) {
      const a = ds[i];
      const b = ds[(i + 1) % ds.length];
      if (ds.length < 3 && i) break;
      ctx.globalAlpha = 0.55 * C.hexK * (0.75 + 0.25 * Math.sin(rt * 6 + i));
      ctx.strokeStyle = c.a;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.globalAlpha = 0.25 * C.hexK;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
      glow(ctx, c.b, a.x, a.y, 0.012, 0.7 * C.hexK);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // Enlaces de mando: cada dron recibe órdenes del nodo de control de su lado; un pulso
  // viaja por el haz (más rápido mientras fija o embiste)
  if (C.drones.length) {
    const nodes = WARDEN_NODES.map(([x, y]) => shipPoint(x, y));
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [i, dr] of C.drones.entries()) {
      const nd = nodes[dr.x * Math.cos(G.sat.rot ?? 0) + dr.y * Math.sin(G.sat.rot ?? 0) > G.sat.x * Math.cos(G.sat.rot ?? 0) + G.sat.y * Math.sin(G.sat.rot ?? 0) ? 1 : 0];
      const busy = dr.mode === 'lock' || dr.mode === 'dash';
      ctx.globalAlpha = busy ? 0.4 : 0.16;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * (busy ? 1.1 : 0.7);
      ctx.beginPath();
      ctx.moveTo(nd.x, nd.y);
      ctx.lineTo(dr.x, dr.y);
      ctx.stroke();
      const f = (rt * (busy ? 2.6 : 1.1) + i * 0.37) % 1;
      glow(ctx, '#fef3c7', nd.x + (dr.x - nd.x) * f, nd.y + (dr.y - nd.y) * f, 0.006, busy ? 0.9 : 0.5);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  for (const dr of C.drones) {
    const tr = dr.trail;
    ctx.lineCap = 'round';
    ctx.strokeStyle = c.a;
    for (let i = 2; i < tr.length; i += 2) {
      const f = 1 - i / tr.length;
      ctx.globalAlpha = 0.55 * f;
      ctx.lineWidth = lw * (0.5 + f * 2);
      ctx.beginPath();
      ctx.moveTo(tr[i - 2], tr[i - 1]);
      ctx.lineTo(tr[i], tr[i + 1]);
      ctx.stroke();
    }
    const d = dr.target;
    if (d && alive(d)) {
      // mira: se cierra mientras fija, se queda fija durante la embestida
      const lk = dr.mode === 'lock' ? dr.lockT / 0.2 : 0;
      const r = d.r * (1.6 + lk * 1.4);
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 1.1;
      for (let k = 0; k < 4; k++) {
        const a = (k * TAU) / 4 + Math.PI / 4;
        const cx = d.x + Math.cos(a) * r;
        const cy = d.y + Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a) * r * 0.35, cy - Math.sin(a) * r * 0.35);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      }
      if (dr.mode === 'lock') {
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([lw * 2, lw * 3]);
        ctx.beginPath();
        ctx.moveTo(dr.x, dr.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;
    const thrust = dr.mode === 'dash' ? 1 : Math.min(0.6, Math.hypot(dr.vx, dr.vy) * 1.5);
    hiveDrone(ctx, c, rt + C.drones.indexOf(dr), dr.x, dr.y, dr.ang ?? 0, 0.019, thrust);
  }

  // Proyectiles
  ctx.lineCap = 'round';
  for (const sh of C.shots) {
    if (sh.delay > 0) continue;
    const col = sh.kind === 'feather' ? '#fde68a' : sh.kind === 'tracer' || sh.kind === 'missile' ? c.flame : sh.kind === 'slug' ? c.b : sh.kind === 'beam' ? (sh.trail.length % 4 ? c.a : c.b) : c.a;
    const tr = sh.trail;
    if (sh.kind === 'missile') {
      drawTrail(ctx, tr, lw, c.flame);
      drawMissile(ctx, sh.x, sh.y, Math.atan2(sh.vy, sh.vx), 0.0085, c, rt, sh.seed ?? 0);
      continue;
    }
    for (let i = 2; i < tr.length; i += 2) {
      const f = 1 - i / tr.length;
      ctx.globalAlpha = (sh.kind === 'scrap' ? 0.35 : 0.7) * f;
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * (sh.kind === 'slug' || sh.kind === 'beam' ? 2.6 : 1.6) * f + lw * 0.3;
      ctx.beginPath();
      ctx.moveTo(tr[i - 2], tr[i - 1]);
      ctx.lineTo(tr[i], tr[i + 1]);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, col, sh.x, sh.y, sh.kind === 'missile' ? 0.016 : 0.011, 0.9);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (sh.kind === 'scrap' && sh.it) piece(ctx, sh.it, sh.x, sh.y, 0.007, sh.rot, k);
    else if (sh.kind === 'feather') {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(Math.atan2(sh.vy, sh.vx));
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.008, 0.0025, 0, 0, TAU);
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
      ctx.moveTo(sh.x - ux * 0.05, sh.y - uy * 0.05);
      ctx.lineTo(sh.x, sh.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lw * 1.3;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(sh.x - ux * 0.035, sh.y - uy * 0.035);
      ctx.lineTo(sh.x + ux * 0.004, sh.y + uy * 0.004);
      ctx.stroke();
    } else if (sh.kind === 'missile') {
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(Math.atan2(sh.vy, sh.vx));
      ctx.fillStyle = c.a;
      ctx.fillRect(-0.008, -0.0025, 0.013, 0.005);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0.005, -0.0025, 0.003, 0.005);
      ctx.restore();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 0.0025, 0, TAU);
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
      piece(ctx, f.it, f.x + Math.cos(f.a) * t * 0.12, f.y + Math.sin(f.a) * t * 0.12, 0.006, t * 9, k);
      ctx.globalCompositeOperation = 'lighter';
    }
  }
  ctx.restore();
}
