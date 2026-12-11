// Mecánica central: dinámica del anillo orbital, expulsión, impactos, carambolas y saturación.
//
// Estados del debris:
//   incoming  → viene de fuera de pantalla hacia el radio de escape
//   orbit     → atrapado por el anillo: gira y cae lentamente hacia el planeta
//   expelled  → cruzó el radio de escape hacia fuera: puntos y se destruye en ese borde
//               (sin puntos —p. ej. en la sobrecarga— sigue volando hasta salir de pantalla)
//   absorbing → lo está recogiendo el satélite (lo maneja player.js)
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { radialImpulse, resolveCollision, damp } from './physics.js';
import { mod } from './modifiers.js';
import { onExpel, damage, newChain } from './scoring.js';
import { kindOf } from './entities.js';
import { shatterHulk } from './shatter.js';
import { jolt, CRIT, hitHulk } from './heavyhit.js';

const O = B.orbit;
const GEO = B.geo;

export function updateOrbits(G, dt) {
  const ts = dt * mod(G, 'time');
  let ringMass = 0;

  for (const d of G.debris) {
    if (d.dead || d.state === 'absorbing') continue;
    if (d.frozen) continue; // detenido por la cronostasis (Chrono Bastion)
    step(d, ts);
    d.rot += d.vr * ts;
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
    if (d.state === 'expelled') {
      if (r > G.viewR + 0.12) d.dead = true;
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
    if (r > GEO.escape && d.x * d.vx + d.y * d.vy > 0) {
      d.state = 'expelled';
      if (onExpel(G, d)) {
        d.dead = true;
        // lo pesado no "desaparece": el casco se parte y el núcleo estalla en el borde
        if (d.type.fuse) explode(G, d);
      }
      continue;
    }
    if (d.type.fuse) {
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
    if (r < GEO.ringOut && !d.type.pu) ringMass += d.mass;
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
    const free = d.pushT > 0;

    if (free || r > GEO.ringOut) {
      const g = O.gravity * (GEO.ringOut / Math.max(r, GEO.ringIn)) ** 2;
      d.vx -= ux * g * dt;
      d.vy -= uy * g * dt;
    }
    if (!free && !d.held && r < GEO.ringOut * 1.08) {
      const vr = d.vx * ux + d.vy * uy;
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

// Marca un fragmento como lanzado: vuelo libre, cadena de carambola y fin de trayectoria balística.
export function launch(d, chain, by = 'carom') {
  d.hitBy = by;
  d.hitNew = true;
  d.pushT = O.pushFree;
  d.chain = chain;
  d.ballistic = false;
  if (d.state === 'incoming') d.state = 'orbit';
}

function impact(G, d) {
  d.dead = true;
  const harmful = d.type.heavy || d.type.hazard;
  emit(harmful ? 'impact' : 'burn', { x: d.x, y: d.y, r: d.r, kind: kindOf(d.type), id: d.type.id, cls: d.cls, color: d.type.color, special: d.special, d });
  if (harmful) damage(G, d.x, d.y, true);
  // el casco se parte contra el planeta (sus trozos rebotan) y el núcleo estalla
  if (d.type.id === 'hulk') shatterHulk(G, d, 'impact');
  else if (d.type.fuse) explode(G, d);
}

// El núcleo estalla (mecha agotada o embestida muy fuerte con la mecha corta)
export function detonate(G, d) {
  explode(G, d);
}

function explode(G, d) {
  if (d.exploded) return; // un solo estallido por núcleo (mecha, borde, planeta o habilidad)
  d.exploded = true;
  d.dead = true;
  const U = B.unstable;
  const id = newChain(G);
  for (const o of G.debris) {
    if (o === d || o.dead || o.state !== 'orbit') continue;
    if (radialImpulse(o, d.x, d.y, U.r, U.force) > 0) launch(o, id, 'blast');
  }
  emit('explode', { x: d.x, y: d.y, r: U.r, d });
  const s = G.sat;
  if (G.phase === 'playing' && Math.hypot(s.x - d.x, s.y - d.y) < U.r * 0.6) damage(G, s.x, s.y);
}

// Solo los fragmentos lanzados chocan: barato y es lo que genera carambolas.
function collide(G) {
  const arr = G.debris;
  for (const a of arr) {
    if (a.pushT <= 0 || a.state !== 'orbit' || a.dead) continue;
    for (const b of arr) {
      if (b === a || b.dead || b.state !== 'orbit') continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const rr = a.r + b.r;
      if (dx * dx + dy * dy >= rr * rr) continue;
      const j = resolveCollision(a, b, 0.9);
      if (j > 0.04) {
        // un núcleo golpeado con fuerza por otra pieza también entra en cuenta crítica
        if (j > 0.3) {
          if (a.type.fuse) jolt(a, CRIT.t);
          if (b.type.fuse) jolt(b, CRIT.t);
          // una pieza lanzada con fuerza contra un casco también lo golpea
          if (a.type.id === 'hulk') hitHulk(G, a, (a.x + b.x) / 2, (a.y + b.y) / 2);
          if (b.type.id === 'hulk') hitHulk(G, b, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        launch(b, a.chain);
        b.pushT = O.pushFree * 0.8;
        emit('clank', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
}

function updateSaturation(G, mass, dt) {
  // Fuera de partida el anillo se ve en calma aunque haya debris decorativo.
  const target = G.phase === 'playing' ? Math.min(1.2, mass / O.capacity) : 0;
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
