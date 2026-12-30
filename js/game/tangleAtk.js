// ATAQUES DE LA MARAÑA (config: balance.js → waves.tangle.atk). Todo lo MAGENTA hace daño.
//
//   LATIGAZO  marca una línea hacia la nave; el cable se enrolla y se carga, sale como una onda que
//             lo recorre, queda tenso un instante (es una barrera) y se recoge
//   RÁFAGA    escupe varios trozos que rodean el anillo, cada uno por su lado, y caen al planeta. El
//             pulso los desvía; devueltos a la masa hacen más daño. Una ráfaga cuesta 1 vida como mucho
//   BARRIDO   (con media corteza perdida) un cable largo gira por un sector marcado: hay que salir
//             de él, correr delante o ponerse detrás de la Tierra, que lo detiene
//   GANCHO    (desde la 2.ª aparición) agarra chatarra suelta y la pone de escudo hacia la nave.
//             Gira más despacio que ella: se rodea, o se deshace a golpes
//   SOMBRA    (desde la 2.ª aparición) saca una copia oscura de tu nave que repite tu camino unos
//             instantes por detrás: no te quedes quieto ni cruces tu propio rastro. Un pulso la deshace
//
// EN ORDEN (SONG): siempre alterna uno contra ti y uno contra la Tierra, y tras cada pareja descansa:
// ahí se la golpea. Lo que va contra ti espera a que pase lo que va a la Tierra (en PC se juntan desde
// `both`). Esconderse tras la Tierra para los cables, pero no a la sombra.
//
// Con el núcleo destapado encadena ataques. Con cada aparición: menos espera, menos aviso (siempre
// por encima de lo que da tiempo a esquivar), más trozos, sectores más anchos y rápidos. En celular
// va un ataque cada vez y los márgenes son mayores.
//
// Coste: solo mientras ataca. Cada cable son 4–5 trazos de una misma línea (así se mueve de verdad);
// lo demás son imágenes horneadas: marcas, sector y escudo.
import { baked } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { DV } from '../core/state.js';
import { spawn, pickOf } from './entities.js';
import { launch } from './orbital.js';
import { damage, bonus } from './scoring.js';
import { TAU } from './physics.js';
import { drawSilhouette } from './ship.js';
import { debrisSprite, SPRITE_PAD, glowDot } from './sprites.js';
import { burst, ring } from './particles.js';

const T = B.waves.tangle;
const A = T.atk;
export const HOT = '#ff2e7e'; // el color de La Maraña
// [límite, extra]: se acerca al límite con cada aparición (j)
const lim = ([a, b], j) => a + b * A.ease ** j;
const plat = (g) => (g.touch ? A.touch : A.desk);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cl = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const k = cl(x); return k * k * (3 - 2 * k); };

export const newAtk = (first) => ({ wait: first, n: 0, last: '', acts: [], shots: [], hook: null, hookAt: 0, told: {}, chain: 0, beat: 0, live: false });

// ─── geometría ───
// hasta dónde llega un cable desde la masa en el ángulo a: la Tierra lo detiene
function reachTo(g, K, a, L) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const b = K.x * c + K.y * s;
  const R = g.planetR;
  const q = b * b - (K.x * K.x + K.y * K.y - R * R);
  const t = q > 0 ? -b - Math.sqrt(q) : -1;
  return t > 0 && t < L ? t : L;
}
const toShip = (g, K) => [Math.atan2(g.sat.y - K.y, g.sat.x - K.x), Math.hypot(g.sat.x - K.x, g.sat.y - K.y)];
const covered = (g, K) => { const [a, d] = toShip(g, K); return reachTo(g, K, a, d) < d - 0.02; };
const width = (g) => A.w * g.ES + B.sat.r * g.ES * 0.8;
function hitShip(g, K, act) {
  if (act.struck) return;
  act.struck = true;
  // si acierta, da un respiro: nunca encadena golpes sobre quien acaba de recibir uno
  K.at.chain = 0;
  K.at.wait = Math.max(K.at.wait, A.mercy);
  for (const o of K.at.acts) if (o.id !== 'spit') o.struck = true;
  burst(g.sat.x, g.sat.y, HOT, g.touch ? 6 : 12, 0.4, 0.01, 0.45);
  damage(g, g.sat.x, g.sat.y);
}
const tell = (K, id, ev) => {
  if (!K.at.told[id]) emit(ev, { x: K.x, y: K.y });
  K.at.told[id] = true;
};
const warnOf = (g, K) => lim(plat(g).warn, K.j);

// ─── LATIGAZO ───
function newLash(g, K, off = 0) {
  const [a, d] = toShip(g, K);
  return { id: 'lash', t: 0, warn: warnOf(g, K), a: a + off, L: reachTo(g, K, a + off, d + A.reach), hold: lim(A.lash.hold, K.j), struck: false, on: false, side: Math.random() < 0.5 ? -1 : 1 };
}
// 0–1: parte del cable que está fuera
function lashOut(act) {
  const S = A.lash;
  const t = act.t - act.warn;
  if (t < 0) return 0;
  if (t < S.out) return 1 - (1 - t / S.out) ** 2;
  return t < S.out + act.hold ? 1 : 1 - smooth((t - S.out - act.hold) / S.back);
}
const lashEnd = (act) => act.warn + A.lash.out + act.hold + A.lash.back;
function tickLash(g, K, act) {
  const S = A.lash;
  const t = act.t - act.warn;
  if (t < S.out) act.L = reachTo(g, K, act.a, act.L); // la masa se mueve: la Tierra puede quedar en medio
  if (t < 0) return;
  if (!act.on) {
    act.on = true;
    emit('tangleWhip', { x: K.x, y: K.y });
  }
  if (!act.snap && t >= S.out) { // chasquido en la punta
    act.snap = true;
    const x = K.x + Math.cos(act.a) * act.L;
    const y = K.y + Math.sin(act.a) * act.L;
    burst(x, y, '#ffffff', g.touch ? 4 : 8, 0.35, 0.007, 0.3);
    ring(x, y, HOT, 0.005, 0.35, 0.25, 0.006);
  }
  if (t > S.out + act.hold) return;
  const dx = g.sat.x - K.x;
  const dy = g.sat.y - K.y;
  const c = Math.cos(act.a);
  const s = Math.sin(act.a);
  const along = dx * c + dy * s;
  if (along > 0 && along < act.L * lashOut(act) && Math.abs(dy * c - dx * s) < width(g)) hitShip(g, K, act);
}

// ─── BARRIDO ───
function newSweep(g, K) {
  const P = plat(g);
  const [a] = toShip(g, K);
  const half = lim(P.arc, K.j);
  const dir = Math.random() < 0.5 ? -1 : 1;
  return { id: 'sweep', t: 0, warn: warnOf(g, K) + 0.35, mid: a, half, dir, a: a - dir * half, L: A.sweep.len, sp: lim(P.speed, K.j), struck: false, on: false };
}
const sweepEnd = (act) => act.warn + (act.half * 2) / act.sp + 0.35;
const swept = (act) => cl((act.t - act.warn) / ((act.half * 2) / act.sp));
// el cable se curva hacia atrás: ángulo a la distancia d (0–1 del largo)
const bent = (act, k) => act.a - act.dir * A.sweep.bend * k * k;
function tickSweep(g, K, act) {
  const p = swept(act);
  act.a = act.mid + act.dir * act.half * (p * 2 - 1);
  if (act.t < act.warn) return;
  if (!act.on) {
    act.on = true;
    emit('tangleSwing', { x: K.x, y: K.y });
  }
  if (p >= 1) return;
  const [a, d] = toShip(g, K);
  if (d > act.L || reachTo(g, K, a, d) < d - 0.01) return;
  if (Math.abs(wrap(a - bent(act, d / act.L))) * d < width(g)) hitShip(g, K, act);
}

// ─── RÁFAGA ───
function newSpit(g, K) {
  const n = Math.min(plat(g).shots[1], plat(g).shots[0] + Math.ceil(K.j / 3));
  const side = Math.random() < 0.5 ? -1 : 1;
  return { id: 'spit', t: 0, warn: warnOf(g, K), n, i: 0, turns: Array.from({ length: n }, (_, i) => (i % 2 ? -side : side) * A.spit.turns[i % A.spit.turns.length]), all: [] };
}
const spitEnd = (act) => act.warn + act.n * A.spit.every;
const landing = (K, turn) => K.a + turn;
function tickSpit(g, K, act) {
  while (act.i < act.n && act.t >= act.warn + act.i * A.spit.every) {
    // no salen de su corteza (si no, atacar la deshacía): es chatarra que tenía dentro
    const d = spawn(g, pickOf(g, 'collect'), true, true);
    const turn = act.turns[act.i++];
    if (!d) continue;
    d.x = K.x;
    d.y = K.y;
    d.vx = d.vy = 0;
    d.spit = 1;
    d.ballistic = true; // sin gravedad ni órbita: lo lleva fly()
    d.pushT = 0;
    const shot = { d, a: K.a, r: K.r, turn, u: 0, T: lim(plat(g).fly, K.j) + (act.i - 1) * A.spit.later, act };
    K.at.shots.push(shot);
    act.all.push(shot);
    K.hit = Math.max(K.hit, 0.5);
    emit('tangleShot', { x: K.x, y: K.y });
  }
}
function fly(g, K, s, ts) {
  const { d } = s;
  const u = (s.u = Math.min(1, s.u + ts / s.T));
  const top = Math.min(B.geo.ringOut, g.halfW - 0.05); // sin salirse de la pantalla
  const r = Math.min(top, s.r + (g.planetR - s.r) * u ** 2.2 + 0.06 * Math.sin(Math.PI * u));
  const a = s.a + s.turn * u;
  const x = Math.cos(a) * r;
  const y = Math.sin(a) * r;
  if (ts > 0) {
    d.vx = (x - d.x) / ts;
    d.vy = (y - d.y) / ts;
    const v = Math.hypot(d.vx, d.vy);
    if (v > 0.6) {
      d.vx *= 0.6 / v;
      d.vy *= 0.6 / v;
    }
  }
  d.x = x;
  d.y = y;
}
function tickShots(g, K, ts) {
  const L = K.at.shots;
  for (let i = L.length - 1; i >= 0; i--) {
    const s = L[i];
    if (!s.d.dead && s.d.spit === 1) {
      if (!s.d.frozen) fly(g, K, s, ts);
      continue;
    }
    L.splice(i, 1);
    if (!s.d.dead || s.u < 0.97) continue;
    // llegó una: la ráfaga ya hizo su daño y las que quedan en vuelo se deshacen
    for (const o of L) {
      if (o.act !== s.act || o.d.dead || o.d.spit !== 1) continue;
      burst(o.d.x, o.d.y, HOT, g.touch ? 4 : 8, 0.2, 0.009, 0.45);
      o.d.spit = 0;
      o.d.dead = true;
    }
  }
}
// La masa cayó o se rompió: lo que está en vuelo deja de ser una amenaza
export function dropShots(K) {
  for (const { d } of K.at.shots) {
    if (d.dead || d.spit !== 1) continue;
    d.spit = 0;
    d.ballistic = false;
  }
  K.at.shots.length = 0;
  K.at.acts.length = 0;
}

// ─── TU SOMBRA ───
// Rastro de la nave: una muestra cada 1/30 s, en círculo
const HZ = 30;
const N = 128;
const PX = new Float32Array(N);
const PY = new Float32Array(N);
const PA = new Float32Array(N);
let head = 0; // muestras escritas
let acc = 0;
function track(g, dt) {
  acc += dt;
  if (acc < 1 / HZ) return;
  acc %= 1 / HZ;
  const i = head++ % N;
  PX[i] = g.sat.x;
  PY[i] = g.sat.y;
  PA[i] = g.sat.rot || 0;
}
// dónde estaba la nave hace t s
const W3 = [0, 0, 0];
function past(t) {
  const f = Math.max(0, Math.min(N - 2, t * HZ - acc * HZ));
  const j = Math.floor(f);
  const k = f - j;
  const a = Math.max(0, head - 1 - j) % N;
  const b = Math.max(0, head - 2 - j) % N;
  W3[0] = PX[a] + (PX[b] - PX[a]) * k;
  W3[1] = PY[a] + (PY[b] - PY[a]) * k;
  W3[2] = PA[a];
  return W3;
}
function newShade(g, K) {
  const S = A.shade;
  return { id: 'shade', t: 0, warn: S.warn, back: lim(S.back[g.touch ? 'touch' : 'desk'], K.j), x: K.x, y: K.y, struck: false, gone: 0 };
}
const shadeEnd = (act) => (act.gone ? act.gone + 0.3 : act.warn + A.shade.life);
function tickShade(g, K, act) {
  if (act.gone) return;
  const [x, y] = past(act.back);
  const k = smooth(act.t / act.warn); // sale de la masa y toma tu camino
  act.x = K.x + (x - K.x) * k;
  act.y = K.y + (y - K.y) * k;
  if (act.t < act.warn) return;
  if (!act.on) {
    act.on = true;
    emit('tangleShade', { x, y });
  }
  if (Math.hypot(g.sat.x - x, g.sat.y - y) > B.sat.r * g.ES * A.shade.r) return;
  hitShip(g, K, act);
  act.gone = act.t;
}
// Un pulso que la alcance la deshace
export function dispel(K, e) {
  for (const act of K.at.acts) {
    if (act.id !== 'shade' || act.gone || act.t < act.warn || Math.hypot(act.x - e.x, act.y - e.y) > e.r * 0.8) continue;
    act.gone = act.t;
    ring(act.x, act.y, HOT, 0.01, 0.5, 0.4, 0.007);
    burst(act.x, act.y, '#ff8ab8', 12, 0.3, 0.008, 0.5);
    emit('clank', { x: act.x, y: act.y });
  }
}

// ─── GANCHO Y ESCUDO ───
const loose = (d) => !d.dead && d.state === 'orbit' && d.type.cat && !d.spit && !(d.pushT > 0) && !d.held;
function newHook(g, K) {
  const n = Math.min(A.hook.max, A.hook.n + Math.ceil(K.j / 2));
  const list = g.debris.filter(loose).map((d) => [Math.hypot(d.x - K.x, d.y - K.y), d]).filter(([k]) => k < A.hook.range).sort((p, q) => p[0] - q[0]).slice(0, n);
  if (list.length < A.hook.min) return false;
  K.at.hook = {
    t: 0, a: toShip(g, K)[0], R: K.R + 0.024 * g.ES, n: list.length, sum: 0, hit: 0, stale: true,
    items: list.map(([, d]) => ({ d, type: d.type, variant: d.variant, r: d.r, rot: d.rot, sx: 0, sy: 0 })),
  };
  tell(K, 'hook', 'tangleHook');
  return true;
}
const slot = (H, i) => ((i + 0.5) / H.n - 0.5) * 2 * A.hook.half * (0.55 + (0.45 * H.n) / A.hook.max);
const spanOf = (H) => A.hook.half * (0.55 + (0.45 * H.n) / A.hook.max) + 0.1;
function tickHook(g, K, ts) {
  const H = K.at.hook;
  if (!H) return;
  const before = H.t;
  H.t += ts;
  H.hit = Math.max(0, H.hit - ts * 4);
  const S = A.hook;
  if (before < S.out && H.t >= S.out) {
    // agarra lo que siga ahí
    H.items = H.items.filter((p) => loose(p.d));
    for (const p of H.items) {
      p.sx = p.d.x;
      p.sy = p.d.y;
      p.d.dead = true;
      p.d = null;
    }
    H.n = H.items.length;
    if (!H.n) return void (K.at.hook = null);
    burst(H.items[0].sx, H.items[0].sy, '#ff8ab8', 6, 0.2, 0.007, 0.35);
    K.grab = 1;
  }
  if (H.t < S.out) return;
  const [a] = toShip(g, K);
  const turn = lim(S.turn, K.j) * ts;
  H.a += Math.max(-turn, Math.min(turn, wrap(a - H.a))); // sigue a la nave, más lento que ella
  if (H.t > S.out + S.in + S.life) shed(g, K, H.n, 0);
}
const up = (K) => { const H = K.at.hook; return H && H.t >= A.hook.out + A.hook.in ? H : null; };
// ¿el escudo tapa ese punto?
export function guarded(K, x, y) {
  const H = up(K);
  return !!H && Math.abs(wrap(Math.atan2(y - K.y, x - K.x) - H.a)) < spanOf(H);
}
// golpe de un arma en el escudo (w en trozos)
export function hitShield(g, K, w, chain) {
  const H = K.at.hook;
  H.hit = 1;
  H.sum += w;
  const n = Math.floor(H.sum);
  H.sum -= n;
  if (n) shed(g, K, n, chain);
}
// caen n piezas del escudo: vuelven al anillo, a mano
function shed(g, K, n, chain) {
  const H = K.at.hook;
  for (let i = 0; i < n && H.items.length; i++) {
    const p = H.items.pop();
    const a = H.a + slot(H, H.items.length);
    const d = spawn(g, p.type, true, true);
    if (!d) continue;
    d.variant = p.variant;
    d.r = p.r;
    d.x = K.x + Math.cos(a) * H.R;
    d.y = K.y + Math.sin(a) * H.R;
    d.vx = Math.cos(a) * 0.2;
    d.vy = Math.sin(a) * 0.2;
    d.bornT = d.torn = g.t;
    if (chain) launch(d, chain, 'tangle');
    d.pushT = 0.4;
    burst(d.x, d.y, p.type.color, g.touch ? 2 : 5, 0.22, 0.008, 0.4);
  }
  H.stale = true;
  if (chain) bonus(g, T.pts * n * 0.5);
  emit('clank', { x: K.x, y: K.y });
  if (H.items.length) return;
  ring(K.x + Math.cos(H.a) * H.R, K.y + Math.sin(H.a) * H.R, '#ff8ab8', 0.02, 0.5, 0.35, 0.007);
  K.at.hook = null;
}
// Pieza suelta contra el escudo. true: la paró
export function blockPiece(g, K, d, D, nx, ny) {
  const H = up(K);
  if (!H || D > H.R + d.r + 0.012 || D < K.R * 0.6 || !(d.pushT > 0 && d.chain) || !guarded(K, d.x, d.y)) return false;
  const vn = -(d.vx * nx + d.vy * ny);
  if (vn < T.hitV) return false;
  d.vx += nx * vn * 1.6;
  d.vy += ny * vn * 1.6;
  d.torn = g.t;
  hitShield(g, K, (vn > T.hardV ? 2 : 1) + (d.spit ? A.spit.back : 0), d.chain);
  if (d.spit) d.spit = 0;
  return true;
}

// ─── director: qué ataca y cuándo ───
const END = { lash: lashEnd, sweep: sweepEnd, spit: spitEnd, shade: shadeEnd };
const TICK = { lash: tickLash, sweep: tickSweep, spit: tickSpit, shade: tickShade };
// Tras un impacto en el núcleo contesta enseguida
export const provoke = (K) => { if (!K.at.acts.length) K.at.wait = Math.min(K.at.wait, 0.4); };

export function tickAtk(g, K, ts, hold) {
  const S = K.at;
  const R = K.rules;
  tickShots(g, K, ts);
  track(g, ts);
  if (hold || S.wait === Infinity) return; // tiempo detenido o prisma: no puede atacar
  if (K.jam > 0) ts *= 0.4; // paralizada por los rayos de Tempest: ataca más lento
  tickHook(g, K, ts);
  for (let i = S.acts.length - 1; i >= 0; i--) {
    const act = S.acts[i];
    act.t += ts;
    TICK[act.id](g, K, act);
    if (K.done || g.phase !== 'playing') return;
    if (act.t < END[act.id](act)) continue;
    S.acts.splice(i, 1);
    if (act.id === 'spit') continue;
    if (!act.struck) emit('tangleMiss', { x: K.x, y: K.y }); // esquivado
    if (act.again && !act.struck) begin(g, K, newLash(g, K)); // doble: el segundo, a donde te moviste
  }
  if (K.wake > 0) return; // rebobina: no ataca (y es el momento de golpear el ojo)
  S.wait -= ts * (K.rage ? A.rage[K.rage - 1] : 1);
  if (S.acts.length || (S.shots.length && (g.touch || K.j < plat(g).both))) {
    S.wait = Math.max(S.wait, S.chain ? A.calm * 0.45 : S.acts.some((a) => a.struck) ? A.mercy : A.calm + (S.beat % 2 ? 0 : lim(A.pause, K.j))); // siempre queda un respiro al terminar
    return;
  }
  if (S.wait > 0) return;
  // núcleo destapado: encadena de dos en dos (desde la 2.ª aparición)
  S.chain = K.rage === 2 && K.j >= A.chainFrom && !S.chain ? 1 : 0;
  S.wait = S.chain ? 0.01 : lim(g.touch ? R.gap.touch : R.gap.desk, K.j);
  choose(g, K);
}
// Lo que lanza contra la nave en cada fase (entera · media corteza · núcleo al aire), por turnos
const SONG = [['lash', 'shade'], ['sweep', 'lash', 'shade'], ['shade', 'lash', 'sweep']];
function choose(g, K) {
  const S = K.at;
  const n = S.n++;
  // mientras lleva el escudo sigue atacando
  if (K.j >= A.hook.from && !S.hook && n >= S.hookAt && K.items.length > T.core) {
    const got = newHook(g, K);
    S.hookAt = n + (got ? A.hook.every : 1);
    if (got) { // primero se ve cómo lo arma; después, el ataque
      S.wait = A.hook.out + A.hook.in + 0.3;
      return;
    }
  }
  // el turno: par = contra ti · impar = contra la Tierra
  if (S.phase !== K.rage) {
    S.phase = K.rage;
    S.beat = 0;
  }
  const song = SONG[K.rage];
  const i = S.beat++;
  let id = i % 2 ? 'spit' : song[(i / 2) % song.length];
  if (id === 'shade' && K.j < A.shade.from) id = 'lash';
  if (id !== 'spit' && id !== 'shade' && covered(g, K)) id = K.j >= A.shade.from ? 'shade' : 'spit'; // tras la Tierra los cables no llegan
  if (id === 'spit') {
    tell(K, 'spit', 'tangleSpit');
    begin(g, K, newSpit(g, K));
    if (K.j >= plat(g).both && !covered(g, K) && n % 3 === 2) begin(g, K, newLash(g, K)); // a la vez (solo PC)
  } else if (id === 'sweep') {
    tell(K, 'sweep', 'tangleSweep');
    begin(g, K, newSweep(g, K));
  } else if (id === 'shade') {
    tell(K, 'shade', 'tangleShadow');
    begin(g, K, newShade(g, K));
  } else {
    tell(K, 'lash', 'tangleAim');
    const act = begin(g, K, newLash(g, K));
    if (K.j >= A.fork[g.touch ? 'touch' : 'desk'] && S.beat % 4 === 3) begin(g, K, newLash(g, K, act.side * 0.62)); // dos cables en V
    else act.again = K.j >= A.twice && S.beat % 4 === 1;
  }
}
function begin(g, K, act) {
  K.at.acts.push(act);
  emit('tangleWarn', { x: K.x, y: K.y });
  return act;
}
// Cuánto están recogidos sus cables sueltos (prepara un ataque)
export const coilOf = (K) => K.at.acts.reduce((m, a) => Math.max(m, a.t < a.warn ? smooth(a.t / a.warn) : 0), 0);

// ─── dibujo ───
const IMG = baked(new Map());
function image(key, w, h, draw) {
  let c = IMG.get(key);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d'));
  if (IMG.size > 12) IMG.clear();
  IMG.set(key, c);
  return c;
}
// franja del aviso: hacia dónde va
const strip = () => image('strip', 256, 48, (g) => {
  const gr = g.createLinearGradient(0, 0, 256, 0);
  gr.addColorStop(0, 'rgba(255,46,126,.22)');
  gr.addColorStop(1, 'rgba(255,46,126,.6)');
  g.fillStyle = gr;
  g.fillRect(0, 8, 256, 32);
  g.fillStyle = '#ff8ab8';
  g.fillRect(0, 6, 256, 3);
  g.fillRect(0, 39, 256, 3);
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (let x = 14; x < 250; x += 30) {
    g.beginPath();
    g.moveTo(x, 15);
    g.lineTo(x + 11, 24);
    g.lineTo(x, 33);
    g.lineTo(x + 4, 24);
    g.fill();
  }
});
// sector del barrido (radio 1, centrado en el ángulo 0, girando hacia +): bordes, tramo de salida y flechas
const fan = (half) => image(`fan${half.toFixed(2)}`, 400, 400, (g) => {
  g.setTransform(198, 0, 0, 198, 200, 200);
  const slice = (a0, a1, r0 = 0.12) => {
    g.beginPath();
    g.arc(0, 0, 0.99, a0, a1);
    g.arc(0, 0, r0, a1, a0, true);
    g.closePath();
  };
  for (let i = 0; i < 16; i++) { // más intenso donde empieza
    slice(-half + (i / 16) * 2 * half, -half + ((i + 1.03) / 16) * 2 * half);
    g.fillStyle = `rgba(255,46,126,${0.34 - i * 0.014})`;
    g.fill();
  }
  g.strokeStyle = '#ff8ab8';
  g.lineWidth = 0.012;
  slice(-half, half);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.lineWidth = 0.02;
  g.lineCap = g.lineJoin = 'round';
  const n = Math.max(3, Math.round(half * 4));
  for (const r of [0.5, 0.8]) for (let i = 0; i < n; i++) {
    const a = -half + ((i + 0.6) / n) * 2 * half;
    const k = 0.035 / r;
    g.beginPath();
    g.moveTo(Math.cos(a - k) * (r - 0.045), Math.sin(a - k) * (r - 0.045));
    g.lineTo(Math.cos(a + k) * r, Math.sin(a + k) * r);
    g.lineTo(Math.cos(a - k) * (r + 0.045), Math.sin(a - k) * (r + 0.045));
    g.stroke();
  }
});
// estela del barrido: se apaga hacia atrás
const wake = () => image('wake', 260, 260, (g) => {
  g.setTransform(258, 0, 0, 258, 1, 1);
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 0.99, (i / 18) * 0.62, ((i + 1.1) / 18) * 0.62);
    g.closePath();
    g.fillStyle = `rgba(255,46,126,${0.42 * (1 - i / 18) ** 2})`;
    g.fill();
  }
});
// dónde va a caer un trozo: diana con cuatro puntas hacia dentro
const mark = () => image('mark', 128, 128, (g) => {
  g.setTransform(62, 0, 0, 62, 64, 64);
  g.drawImage(glowDot(HOT), -0.9, -0.9, 1.8, 1.8);
  for (const [w, c] of [[0.17, 'rgba(26,4,16,.9)'], [0.085, '#ff8ab8']]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      g.moveTo(Math.cos(a + 0.25) * 0.72, Math.sin(a + 0.25) * 0.72);
      g.arc(0, 0, 0.72, a + 0.25, a + TAU / 4 - 0.25);
      g.moveTo(Math.cos(a) * 0.95, Math.sin(a) * 0.95);
      g.lineTo(Math.cos(a) * 0.5, Math.sin(a) * 0.5);
    }
    g.stroke();
  }
});
// garra de la punta (mira hacia +x)
const claw = (wire) => image(`claw${wire}`, 96, 96, (g) => {
  g.setTransform(46, 0, 0, 46, 48, 48);
  g.lineCap = g.lineJoin = 'round';
  g.drawImage(glowDot(HOT), -1, -1, 2, 2);
  for (const [w, c] of [[0.32, '#1a0410'], [0.18, '#94a3b8'], [0.06, '#f8fafc']]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(-0.45, 0);
    g.lineTo(0.55, 0);
    for (const s of [-1, 1]) {
      g.moveTo(-0.3, 0);
      g.bezierCurveTo(-0.15, s * 0.75, 0.35, s * 0.85, 0.72, s * 0.36);
    }
    g.stroke();
  }
  g.fillStyle = wire;
  g.beginPath();
  g.arc(-0.42, 0, 0.2, 0, TAU);
  g.fill();
});

// Cable vivo: una línea de n puntos (P: k 0–1 → escribe en Q) con funda, alma, hebra y brillo
const Q = [0, 0];
function rope(ctx, g, P, n, wire, a = 1, k1 = 1) {
  const w = 0.0046 * g.ES;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    P((i / n) * k1);
    i ? ctx.lineTo(Q[0], Q[1]) : ctx.moveTo(Q[0], Q[1]);
  }
  const pen = (c, lw, al) => {
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.globalAlpha = al * a;
    ctx.stroke();
  };
  if (!g.touch) pen(HOT, w * 4.6, 0.2);
  pen('#1a0410', w * 2.5, 0.95);
  pen(HOT, w * 1.5, 1);
  ctx.setLineDash([w * 1.1, w * 1.5]); // la trenza: hebra de su segundo color, fina, y el alma clara
  pen(wire, w * 0.8, 0.9);
  ctx.setLineDash([]);
  pen('#ffe4ef', w * 0.32, 0.8);
}
function tip(ctx, g, wire, x, y, a, s, al = 1) {
  const h = 0.026 * g.ES * s;
  const c = Math.cos(a) * h;
  const n = Math.sin(a) * h;
  const M = ctx.getTransform();
  ctx.globalAlpha = al;
  ctx.transform(c, n, -n, c, x, y);
  ctx.drawImage(claw(wire), -1, -1, 2, 2);
  ctx.setTransform(M);
}
// el cable enrollado alrededor de la masa mientras se carga (p 0–1), listo para salir por el ángulo a
function coiled(ctx, g, K, a, side, p, rt) {
  const R = K.R * 1.02 + 0.012 * g.ES;
  const len = 1.7 * Math.PI * smooth(p * 1.5);
  const shake = p > 0.7 ? Math.sin(rt * 70) * 0.0016 * g.ES : 0;
  const P = (k) => { // acaba en la punta, un poco fuera
    const q = a - side * len * (1 - k);
    const r = R * (0.82 + 0.18 * smooth(k * 2)) + 0.02 * g.ES * smooth((k - 0.8) / 0.2) - 0.012 * g.ES * smooth((p - 0.75) * 4) + shake;
    Q[0] = K.x + Math.cos(q) * r;
    Q[1] = K.y + Math.sin(q) * r;
  };
  rope(ctx, g, P, 26, K.look.wire, smooth(p * 3));
  P(1);
  const s = 0.03 * g.ES * (0.6 + p) * (0.85 + 0.15 * Math.sin(rt * (10 + p * 30)));
  ctx.globalAlpha = p;
  ctx.drawImage(glowDot(p > 0.8 ? '#ffffff' : HOT), Q[0] - s, Q[1] - s, s * 2, s * 2);
  tip(ctx, g, K.look.wire, Q[0], Q[1], a, 0.8 + 0.3 * p, smooth(p * 3));
}
function drawLash(ctx, g, K, act, rt) {
  const { ES } = g;
  const p = cl(act.t / act.warn);
  const x0 = K.R * 0.7;
  if (p < 1) {
    // la franja se extiende hasta su alcance y late más deprisa al final
    const L = Math.max(0.01, (act.L - x0) * (1 - (1 - cl(p * 1.6)) ** 3));
    const w = (A.w + 0.004) * ES;
    ctx.save();
    ctx.translate(K.x, K.y);
    ctx.rotate(act.a);
    ctx.globalAlpha = 0.5 + 0.35 * p * (0.6 + 0.4 * Math.sin(rt * (12 + 20 * p)));
    ctx.drawImage(strip(), x0, -w, L, w * 2);
    ctx.restore();
    coiled(ctx, g, K, act.a, act.side, p, rt);
    return;
  }
  // fuera: la onda corre hacia la punta; tenso, vibra; al recogerse, se afloja
  const S = A.lash;
  const t = act.t - act.warn;
  const f = lashOut(act);
  const out = cl(t / S.out);
  const held = cl((t - S.out) / act.hold);
  const back = cl((t - S.out - act.hold) / S.back);
  const amp = ES * (t < S.out ? 0.05 * (1 - out * 0.75) : 0.0085 * (1 - held) ** 2 + 0.034 * back);
  const c = Math.cos(act.a);
  const s = Math.sin(act.a);
  const L = act.L;
  const P = (k) => {
    const d = k * L;
    const env = Math.sin(Math.min(1, k / Math.max(0.05, f)) * Math.PI) ** 0.7; // quieto en los dos extremos
    const o = t < S.out + act.hold
      ? Math.sin(d * 34 - t * (t < S.out ? 46 : 95)) * amp * env * act.side
      : Math.sin(d * 17 + t * 9) * amp * env * act.side;
    Q[0] = K.x + c * d - s * o;
    Q[1] = K.y + s * d + c * o;
  };
  rope(ctx, g, P, g.touch ? 22 : 34, K.look.wire, 1, Math.max(0.02, f));
  if (held > 0 && held < 1) { // tenso: una chispa lo recorre
    P((rt * 2.4) % 1);
    const z = 0.024 * ES;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(glowDot('#ffffff'), Q[0] - z, Q[1] - z, z * 2, z * 2);
  }
  P(Math.max(0.02, f));
  tip(ctx, g, K.look.wire, Q[0], Q[1], act.a, 1.15 + 0.5 * (1 - out));
}
function drawSweep(ctx, g, K, act, rt) {
  const p = cl(act.t / act.warn);
  if (p < 1) {
    ctx.save();
    // la Tierra y su sombra quedan sin pintar: ahí no llega
    const D = Math.hypot(K.x, K.y);
    const f = Math.atan2(-K.y, -K.x);
    const b = Math.asin(Math.min(1, g.planetR / D));
    const e = Math.sqrt(Math.max(0, D * D - g.planetR ** 2));
    ctx.beginPath();
    ctx.rect(-2, -2, 4, 4);
    for (const [r, a] of [[e, f - b], [3, f - b], [3, f + b], [e, f + b]]) ctx[r === e && a < f ? 'moveTo' : 'lineTo'](K.x + Math.cos(a) * r, K.y + Math.sin(a) * r);
    ctx.closePath();
    ctx.clip('evenodd');
    ctx.beginPath();
    ctx.rect(-2, -2, 4, 4);
    ctx.arc(0, 0, g.planetR, 0, TAU);
    ctx.clip('evenodd');
    ctx.translate(K.x, K.y);
    ctx.rotate(act.mid);
    ctx.scale(act.L * smooth(p * 3), act.L * smooth(p * 3) * act.dir);
    ctx.globalAlpha = 0.45 + 0.3 * p * (0.6 + 0.4 * Math.sin(rt * (10 + 18 * p)));
    ctx.drawImage(fan(act.half), -1.01, -1.01, 2.02, 2.02);
    ctx.restore();
    coiled(ctx, g, K, act.mid - act.dir * act.half, -act.dir, p, rt);
    return;
  }
  const T0 = (act.half * 2) / act.sp;
  const t = act.t - act.warn;
  const f = Math.min(smooth(t / 0.22), 1 - smooth((t - T0) / 0.35)); // sale y se recoge
  const L = Math.min(act.L, reachTo(g, K, act.a, act.L));
  const P = (k) => {
    const d = k * L;
    const a = bent(act, d / act.L) + Math.sin(d * 26 - t * 30) * 0.018 * k;
    Q[0] = K.x + Math.cos(a) * d;
    Q[1] = K.y + Math.sin(a) * d;
  };
  if (t < T0) {
    const M = ctx.getTransform();
    const c = Math.cos(act.a) * L * f;
    const n = Math.sin(act.a) * L * f;
    ctx.globalAlpha = 0.85;
    ctx.transform(c, n, n * act.dir, -c * act.dir, K.x, K.y); // detrás del cable
    ctx.drawImage(wake(), 0, 0, 1, 1);
    ctx.setTransform(M);
  }
  rope(ctx, g, P, g.touch ? 20 : 30, K.look.wire, 1, Math.max(0.02, f));
  P(Math.max(0.02, f));
  tip(ctx, g, K.look.wire, Q[0], Q[1], act.a - act.dir * 0.5, 1.35);
}
function drawSpit(ctx, g, K, act, rt) {
  // dónde caerán las que faltan por salir, y la boca encendida
  const rp = g.planetR * 0.98;
  const p = cl(act.t / act.warn);
  for (let i = act.i; i < act.n; i++) target(ctx, g, landing(K, act.turns[i]), rp, smooth(p * 3), 1.5 - 0.5 * p, rt);
  if (act.i >= act.n) return;
  const z = K.R * (0.7 + 0.8 * p) * (0.9 + 0.1 * Math.sin(rt * 30));
  ctx.globalAlpha = 0.75 * p;
  ctx.drawImage(glowDot(HOT), K.x - z, K.y - z, z * 2, z * 2);
}
function target(ctx, g, a, rp, al, s, rt) {
  const h = 0.046 * g.ES * s;
  const c = Math.cos(rt * 1.6) * h;
  const n = Math.sin(rt * 1.6) * h;
  const M = ctx.getTransform();
  ctx.globalAlpha = al;
  ctx.transform(c, n, -n, c, Math.cos(a) * rp, Math.sin(a) * rp);
  ctx.drawImage(mark(), -1.03, -1.03, 2.06, 2.06);
  ctx.setTransform(M);
}
function drawShots(ctx, g, K, rt) {
  const rp = g.planetR * 0.98;
  for (const s of K.at.shots) {
    const { d } = s;
    if (d.dead || d.spit !== 1) continue;
    target(ctx, g, s.a + s.turn, rp, 1, 0.8 + 0.35 * (1 - s.u) + 0.1 * Math.sin(rt * (8 + 14 * s.u)), rt);
    // halo con cola, en el sentido contrario a su marcha
    const v = Math.atan2(d.vy, d.vx);
    const h = d.r * 1.9 + 0.006;
    const M = ctx.getTransform();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.95;
    ctx.transform(Math.cos(v), Math.sin(v), -Math.sin(v), Math.cos(v), d.x, d.y);
    ctx.drawImage(glowDot(HOT), -h * 2.4, -h, h * 3.6, h * 2);
    ctx.setTransform(M);
    ctx.globalCompositeOperation = 'source-over';
  }
}
let shield = null; // escudo horneado (mira hacia +x)
function bakeShield(g, H, px, wire) {
  const half = H.R + 0.05 * g.ES;
  const n = Math.ceil(half * 2 * px);
  shield ??= document.createElement('canvas');
  shield.width = shield.height = n;
  const c = shield.getContext('2d');
  c.setTransform(px, 0, 0, px, n / 2, n / 2);
  c.lineCap = c.lineJoin = 'round';
  const s = spanOf(H) * (H.items.length / H.n) ** 0.5;
  for (const r of [H.R - 0.01 * g.ES, H.R + 0.012 * g.ES]) rope(c, { ES: g.ES * 0.62, touch: true }, (k) => { const a = -s + 2 * s * k; Q[0] = Math.cos(a) * r; Q[1] = Math.sin(a) * r; }, 16, wire);
  c.globalAlpha = 1;
  H.items.forEach((p, i) => {
    const a = slot(H, i);
    const q = p.r * DV * SPRITE_PAD * 1.1;
    c.save();
    c.translate(Math.cos(a) * H.R, Math.sin(a) * H.R);
    c.rotate(p.rot);
    c.drawImage(debrisSprite(p.type, p.variant, p.r * DV * 1.1 * px), -q, -q, q * 2, q * 2);
    c.restore();
  });
  H.half = half;
  H.px = px;
  H.stale = false;
}
function drawHook(ctx, g, K) {
  const H = K.at.hook;
  if (!H) return;
  const S = A.hook;
  const px = g.S * g.dpr;
  const wire = K.look.wire;
  if (H.t < S.out + S.in) {
    // el gancho sale hacia el montón y vuelve con él
    const go = H.t < S.out;
    const k = go ? smooth(H.t / S.out) : 1 - smooth((H.t - S.out) / S.in);
    const o = H.items[0].d ?? { x: H.items[0].sx, y: H.items[0].sy };
    const sx = Math.cos(H.a) * H.R;
    const sy = Math.sin(H.a) * H.R;
    const ex = (o.x - K.x) * k + (go ? 0 : sx * (1 - k));
    const ey = (o.y - K.y) * k + (go ? 0 : sy * (1 - k));
    const L = Math.hypot(ex, ey) || 1e-6;
    const P = (q) => {
      const w = Math.sin(q * Math.PI) * Math.sin(q * 9 - H.t * 22) * 0.02 * g.ES;
      Q[0] = K.x + ex * q - (ey / L) * w;
      Q[1] = K.y + ey * q + (ex / L) * w;
    };
    rope(ctx, g, P, 16, wire);
    if (!go) for (const [i, p] of H.items.entries()) {
      const a = H.a + slot(H, i);
      const x = p.sx * k + (K.x + Math.cos(a) * H.R) * (1 - k);
      const y = p.sy * k + (K.y + Math.sin(a) * H.R) * (1 - k);
      const q = p.r * DV * SPRITE_PAD;
      ctx.globalAlpha = 1;
      ctx.drawImage(debrisSprite(p.type, p.variant, p.r * DV * px), x - q, y - q, q * 2, q * 2);
    }
    tip(ctx, g, wire, K.x + ex, K.y + ey, Math.atan2(ey, ex), 1.2);
    return;
  }
  if (H.stale || H.px !== px) bakeShield(g, H, px, wire);
  const k = H.half * (1 + 0.05 * H.hit);
  const M = ctx.getTransform();
  // parpadea al final de su tiempo
  const left = S.out + S.in + S.life - H.t;
  ctx.globalAlpha = left < 1.2 ? 0.6 + 0.4 * Math.sin(left * 22) : 1;
  ctx.transform(Math.cos(H.a), Math.sin(H.a), -Math.sin(H.a), Math.cos(H.a), K.x, K.y);
  ctx.drawImage(shield, -k, -k, k * 2, k * 2);
  ctx.setTransform(M);
}

// Copia oscura de la nave con el borde encendido, horneada una vez por aspecto
let shadeImg = null;
function shadeOf(g) {
  const px = g.S * g.dpr;
  if (shadeImg?.skin === g.skin && shadeImg.px === px) return shadeImg;
  const u = B.sat.r * g.SS * 0.9 * px;
  const half = B.sat.r * g.SS * 2.6;
  const n = Math.ceil(half * 2 * px);
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const q = c.getContext('2d');
  q.setTransform(u, 0, 0, u, n / 2, n / 2);
  drawSilhouette(q, g.skin, '#12020c', HOT);
  return (shadeImg = { skin: g.skin, px, half, c });
}
function drawShade(ctx, g, K, act, rt) {
  const I = shadeOf(g);
  const M = ctx.getTransform();
  const k = smooth(act.t / act.warn);
  const out = act.gone ? 1 - cl((act.t - act.gone) / 0.3) : cl((act.warn + A.shade.life - act.t) / 0.4);
  const h = I.half * (0.5 + 0.5 * k) * (act.gone ? 1.6 - 0.6 * out : 1);
  // por dónde va a pasar: puntos entre ella y tú
  if (!act.gone) for (let i = 1; i < 6; i++) {
    const [x, y] = past(act.back * (1 - i / 6));
    const z = 0.012 * g.ES;
    ctx.globalAlpha = 0.75 * k * out * (0.55 + 0.45 * Math.sin(rt * 9 - i * 1.3));
    ctx.drawImage(glowDot(HOT), x - z, y - z, z * 2, z * 2);
  }
  for (let i = g.touch ? 1 : 2; i >= 0; i--) { // estela de sí misma
    const p = past(act.back + i * 0.09);
    const x = i ? K.x + (p[0] - K.x) * k : act.x;
    const y = i ? K.y + (p[1] - K.y) * k : act.y;
    ctx.translate(x, y);
    if (!i) {
      ctx.globalAlpha = 0.8 * out * k;
      ctx.drawImage(glowDot(HOT), -h * 1.1, -h * 1.1, h * 2.2, h * 2.2);
    }
    ctx.rotate(p[2]);
    ctx.globalAlpha = (i ? 0.4 / i : 1) * out * (k < 1 ? 0.5 + 0.4 * Math.sin(rt * 40) : 1);
    ctx.drawImage(I.c, -h, -h, h * 2, h * 2);
    ctx.setTransform(M);
  }
}

const DRAW = { lash: drawLash, sweep: drawSweep, spit: drawSpit, shade: drawShade };
export function drawAtk(ctx, g, K, rt) {
  const S = K.at;
  if (!S.acts.length && !S.shots.length && !S.hook) return;
  ctx.lineCap = ctx.lineJoin = 'round';
  drawHook(ctx, g, K);
  for (const act of S.acts) DRAW[act.id](ctx, g, K, act, rt);
  drawShots(ctx, g, K, rt);
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
}
// Lo que se puede hornear antes de que aparezca
export const PREP = [strip, wake, mark];
export const prepClaw = (wire) => claw(wire);
