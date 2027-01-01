// Mecánica central: dinámica del anillo orbital, expulsión, impactos, carambolas y saturación.
//
// Estados del debris:
//   incoming  → viene de fuera de pantalla hacia el radio de escape
//   orbit     → atrapado por el anillo: gira y cae lentamente hacia el planeta
//   absorbing → lo está recogiendo el satélite (lo maneja player.js)
//
// EL BORDE (radio de escape). Toda pieza que se ve es sólida y se puede tocar; al cruzarlo:
//   la echó el jugador        → puntos y se rompe ahí
//   la barre el juego         → se rompe ahí, sin puntos (sobrecarga, llegada del jefe: d.noScore)
//   nadie la echó             → el borde la frena y la devuelve al anillo (un peligro se rompe, sin puntos)
//   meteoro que pasa de largo → sigue entero (d.past) y se puede empujar hasta que sale de pantalla
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { radialImpulse, resolveCollision, damp } from './physics.js';
import { mod } from './modifiers.js';
import { onExpel, damage, newChain } from './scoring.js';
import { kindOf } from './entities.js';
import { shatterHulk } from './shatter.js';
import { jolt, CRIT, hitHulk } from './heavyhit.js';
import { react } from './chemistry.js';

const O = B.orbit;
const TIME_FLOOR = 0.35;
const HZ_OUT_V = 0.1; // velocidad de salida mínima (u/s) para que un peligro se rompa al expulsarlo
const BACK = 0.06; // velocidad (u/s) con la que el borde devuelve lo que nadie echó
const GEO = B.geo;

export function updateOrbits(G, dt) {
  // Frenos del tiempo acumulados (Cronostasis ×0,45 · Crono-lento ×0,5 = ×0,225) con suelo
  // en ×0,35: juntarlos sigue compensando, pero el juego no se queda casi parado
  const ts = dt * Math.max(TIME_FLOOR, mod(G, 'time'));
  let ringMass = 0;

  for (const d of G.debris) {
    if (d.dead || d.state === 'absorbing') continue;
    if (d.frozen) continue; // detenido por la cronostasis (Chrono Bastion)
    // escarcha (cometa / refrigerante): la pieza va a cámara lenta mientras dura (×0,15) y
    // recupera su ritmo en el último medio segundo, conservando su rumbo
    // lodo pegado (gota de t_sludge, hazardfx.js): también la frena, algo menos (×0,45)
    const slow = Math.max(d.iceT > 0 ? 0.85 * Math.min(1, d.iceT * 2) : 0, d.mudT > 0 ? 0.55 * Math.min(1, d.mudT * 2) : 0);
    const tl = slow ? ts * (1 - slow) : ts;
    step(d, tl);
    d.rot += d.vr * tl;
    const r = (d.dist = Math.hypot(d.x, d.y));

    // limpieza de seguridad: nada queda vagando para siempre fuera de la pantalla
    if (r > G.viewR + 0.35) {
      d.dead = true;
      continue;
    }
    if (d.state === 'incoming') {
      if (r < GEO.escape) d.state = 'orbit';
      continue;
    }
    if (r < G.planetR + d.r * 0.5) {
      impact(G, d);
      continue;
    }
    // El casco no se expulsa de un empujón: rebota en el borde del anillo y eso cuenta como
    // UN golpe (heavyhit.hitHulk). Solo sale entero si lo arrastra la onda de la sobrecarga.
    if (d.type.id === 'hulk' && !d.noScore && r > GEO.escape * 0.985 && d.x * d.vx + d.y * d.vy > 0) {
      const ux = d.x / r;
      const uy = d.y / r;
      const vn = d.vx * ux + d.vy * uy;
      // rebota hacia dentro suave (que no salga disparado contra el planeta)
      const back = vn + Math.min(vn * 0.35, 0.08);
      d.vx -= ux * back;
      d.vy -= uy * back;
      d.x = ux * GEO.escape * 0.98;
      d.y = uy * GEO.escape * 0.98;
      hitHulk(G, d, d.x, d.y, Math.atan2(-uy, -ux), ux, uy, vn);
      continue;
    }
    if (r > GEO.escape && d.x * d.vx + d.y * d.vy > 0 && d.ballistic) {
      // trayectoria recta que nadie tocó (meteoro rasante o cruzado): sigue de largo; ya no
      // cuenta como amenaza de la oleada
      if (!d.spit) d.past = true;
      if (r > G.viewR + 0.12) d.dead = true;
      continue;
    }
    // Un meteoro o un tóxico solo se rompe al salir si lo echaron con FUERZA: con un empujón
    // flojo cruza el borde despacio, la gravedad lo frena y vuelve al anillo entero
    if (r > GEO.escape && d.x * d.vx + d.y * d.vy > (d.type.hazard ? HZ_OUT_V * r : 0)) {
      if (d.noScore || (d.type.hazard && !d.mine)) {
        d.dead = true;
        emit('edge', { x: d.x, y: d.y, vx: d.vx, vy: d.vy, r: d.r, rot: d.rot, kind: kindOf(d.type), id: d.type.id, cls: d.cls, color: d.type.color, d });
      } else if (onExpel(G, d)) {
        d.dead = true;
        // lo pesado no "desaparece": el casco se parte y el núcleo estalla en el borde
        if (d.type.fuse) explode(G, d);
      } else {
        const ux = d.x / r;
        const uy = d.y / r;
        const vn = d.vx * ux + d.vy * uy;
        const dv = (-BACK - vn) * (1 - Math.exp(-14 * dt));
        d.vx += ux * dv;
        d.vy += uy * dv;
      }
      continue;
    }
    if (d.type.fuse && !(d.caught > G.t)) {
      if (d.joltK > 0) d.joltK = Math.max(0, d.joltK - ts * 2.5);
      if ((d.fuse -= ts) <= 0) {
        explode(G, d);
        continue;
      }
      // cuenta crítica: pitidos cada vez más seguidos (el dibujo usa d.fuse para temblar)
      if (d.fuse < CRIT.t && (d.tickT -= ts) <= 0) {
        const p = 1 - d.fuse / CRIT.t;
        d.tickT = 0.07 + 0.3 * (1 - p);
        emit('coreTick', { x: d.x, y: d.y, p });
      }
    }
    // (el grupo de la primera partida no satura el anillo: es un regalo para aprender)
    if (r < GEO.ringOut && !d.type.pu && !d.gift) ringMass += d.mass;
  }

  collide(G);
  updateSaturation(G, ringMass, dt);
}

// Integra un fragmento. Dentro del anillo la trayectoria tiende a una órbita que cae despacio;
// tras un empuje vuela libre con gravedad: si supera el radio de escape, sale.
function step(d, dt) {
  if (d.state === 'orbit' && !d.ballistic) {
    const r = Math.hypot(d.x, d.y) || 1e-6;
    const ux = d.x / r;
    const uy = d.y / r;
    if (d.pushT > 0) d.pushT -= dt;
    if (d.goT > 0) d.goT -= dt;
    const free = d.pushT > 0;

    if (free || r > GEO.ringOut) {
      const g = O.gravity * (GEO.ringOut / Math.max(r, GEO.ringIn)) ** 2;
      d.vx -= ux * g * dt;
      d.vy -= uy * g * dt;
    }
    if (!free && !d.held && r < GEO.ringOut * 1.08) {
      const vr = d.vx * ux + d.vy * uy;
      if (vr < 0.03) d.mine = false; // ya no sale: vuelve a ser de nadie
      const vt = -d.vx * uy + d.vy * ux;
      const k = 1 - Math.exp(-O.grip * dt);
      const nvr = vr + (-O.decay / Math.sqrt(d.mass) - vr) * k;
      const nvt = vt + (O.speed * Math.sqrt(GEO.ringIn / r) - vt) * k;
      d.vx = ux * nvr - uy * nvt;
      d.vy = uy * nvr + ux * nvt;
    }
    if (free) damp(d, 0.25, dt);
  }
  d.held = false;
  d.x += d.vx * dt;
  d.y += d.vy * dt;
}

// QUIÉN LO PROVOCÓ. d.mine: la pieza va lanzada por el jugador (pulso, embestida, carga, habilidad
// o una pieza suya que la golpeó). Solo eso puntúa: un choque entre basura que nadie buscó
// rompe y empuja igual, pero no da nada. Se pierde cuando el anillo vuelve a encauzarla (step).
// Un núcleo se queda con quien lo alteró (d.lit): su estallido llega después.
function own(d, yes) {
  d.mine = yes;
  if (yes && d.type.fuse) d.lit = true;
}
const live = (d) => d.pushT > 0 && d.mine;

// Marca un fragmento como lanzado: vuelo libre, cadena de carambola y fin de trayectoria balística.
export function launch(d, chain, by = 'carom') {
  d.hitBy = by;
  own(d, chain > 0 || by === 'pulse');
  d.hitNew = true;
  d.pushT = O.pushFree;
  d.goT = chain > 0 ? O.goFree : 0; // recién lanzada por el jugador (player.js)
  d.chain = chain;
  d.ballistic = d.past = false;
  if (d.spit) d.spit = 2; // desviado: ya no amenaza al planeta
  if (d.state === 'incoming') d.state = 'orbit';
}

function impact(G, d) {
  d.dead = true;
  // los trozos de un meteoro (Divisor) se deshacen contra el planeta sin hacerle daño
  const harmful = !d.fragment && (d.type.heavy || d.type.hazard || d.spit === 1);
  emit(harmful ? 'impact' : 'burn', { x: d.x, y: d.y, r: d.r, kind: kindOf(d.type), id: d.type.id, cls: d.cls, color: d.type.color, special: d.special, d });
  if (harmful) damage(G, d.x, d.y, true);
  // el casco se parte contra el planeta (sus trozos rebotan) y el núcleo estalla
  if (d.type.id === 'hulk') shatterHulk(G, d, 'impact');
  else if (d.type.fuse) explode(G, d, true);
}

// El núcleo estalla (mecha agotada o embestida muy fuerte con la mecha corta)
export function detonate(G, d) {
  explode(G, d);
}

// ground: contra el planeta (la columna y la cúpula las dibuja planethit.js)
function explode(G, d, ground = false) {
  if (d.exploded) return; // un solo estallido por núcleo (mecha, borde, planeta o habilidad)
  d.exploded = true;
  d.dead = true;
  const U = B.unstable;
  const id = d.lit ? newChain(G) : 0;
  for (const o of G.debris) {
    if (o === d || o.dead || o.state !== 'orbit') continue;
    if (radialImpulse(o, d.x, d.y, U.r, U.force) > 0) launch(o, id, 'blast');
  }
  emit('explode', { x: d.x, y: d.y, r: U.r, d, ground });
  const s = G.sat;
  if (G.phase === 'playing' && Math.hypot(s.x - d.x, s.y - d.y) < U.r * 0.6) damage(G, s.x, s.y);
}

// Choques entre piezas. TODAS las piezas del anillo chocan y cambian de dirección:
//  · una pieza lanzada (pushT) que golpea a otra la lanza a su vez (carambola, como antes)
//  · dos piezas sueltas que se tocan rebotan suave y el anillo las vuelve a encauzar
//  · si interviene un peligro y el golpe es fuerte, chemistry.react decide la reacción
//    (meteoros que se rompen, tóxicos que revientan, cascos golpeados, núcleos alterados)
// Rejilla espacial: cada pieza solo se compara con las de su celda y las vecinas.
const CELL = 0.1; // algo más que los radios sumados de las dos piezas más grandes
const grid = new Map();
function collide(G) {
  const arr = G.debris;
  grid.clear();
  for (const d of arr) {
    if (d.dead || d.state !== 'orbit') continue;
    const k = ((Math.floor(d.x / CELL) + 64) << 8) | (Math.floor(d.y / CELL) + 64);
    let c = grid.get(k);
    if (!c) grid.set(k, (c = []));
    c.push(d);
  }
  for (const [k, cell] of grid) {
    const cx = k >> 8;
    const cy = k & 255;
    for (let ox = 0; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        if (ox === 0 && oy < 0) continue; // cada par de celdas una sola vez
        const other = ox === 0 && oy === 0 ? cell : grid.get(((cx + ox) << 8) | (cy + oy));
        if (!other) continue;
        for (let i = 0; i < cell.length; i++) {
          const a = cell[i];
          for (let j = other === cell ? i + 1 : 0; j < other.length; j++) pair(G, a, other[j]);
        }
      }
    }
  }
}

function pair(G, a, b) {
  if (a.dead || b.dead) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  if (dx * dx + dy * dy >= rr * rr) return;
  const launched = a.pushT > 0 || b.pushT > 0;
  const hazard = a.type.hazard || b.type.hazard || a.type.heavy || b.type.heavy;
  // suelto contra suelto: rebote suave (menos rebote) para que el anillo no se agite de más
  const j = resolveCollision(a, b, launched || hazard ? 0.9 : 0.45);
  if (j <= 0) return;
  if (launched && j > 0.04) {
    // carambola: la pieza lanzada lanza a la otra con su misma cadena
    // (si van lanzadas las dos, manda la del jugador)
    const [src, dst] = live(a) || (a.pushT > 0 && !live(b)) ? [a, b] : [b, a];
    if (src.mine || !dst.mine) launch(dst, src.mine ? src.chain : 0);
    dst.pushT = O.pushFree * 0.8;
    emit('clank', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  } else if (hazard && j > 0.06) {
    // un peligro en vuelo que golpea una pieza suelta la desvía (sin cadena: no es del jugador)
    for (const d of [a, b]) if (!d.ballistic && !d.type.hazard && !d.type.heavy) {
      d.pushT = Math.max(d.pushT, O.pushFree * 0.5);
      d.mine = false;
    }
    emit('clank', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  if (launched && j > 0.3) {
    // una pieza lanzada con fuerza altera un núcleo y golpea un casco (como antes)
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (a.type.fuse) jolt(a, CRIT.t);
    if (b.type.fuse) jolt(b, CRIT.t);
    if (a.type.id === 'hulk') hitHulk(G, a, mx, my);
    if (b.type.id === 'hulk') hitHulk(G, b, mx, my);
  }
  react(G, a, b, j, explode, live(a) || live(b));
}

function updateSaturation(G, mass, dt) {
  // Fuera de partida el anillo se ve en calma aunque haya debris decorativo.
  const target = G.phase === 'playing' ? Math.min(1.2, (mass * G.satK) / O.capacity) : 0;
  G.saturation += (target - G.saturation) * (1 - Math.exp(-4 * dt));
  if (G.phase !== 'playing') return;
  if (G.saturation < 1) {
    G.overload = Math.max(0, G.overload - dt * 2);
    return;
  }
  if ((G.overload += dt) < O.overloadGrace) return;
  G.overload = 0;
  cascade(G);
}

// Sobrecarga: cuesta una vida y una onda desde el planeta despeja el anillo (sin puntos).
function cascade(G) {
  emit('overload');
  damage(G, 0, 0, true, 'overload');
  for (const d of G.debris) {
    if (d.dead || d.state !== 'orbit') continue;
    radialImpulse(d, 0, 0, GEO.escape, 0.45);
    launch(d, 0, 'overload');
    d.noScore = true;
  }
}
