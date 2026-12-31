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
// ASPECTO: brazos de vértebras de acero con una ranura de energía, que se desenroscan de la masa. El
// latigazo muerde con una garra; el barrido lleva una guadaña y marca su sector como una esfera de
// reloj; los trozos vuelan sujetos por garfios de energía hacia una diana que se cierra.
//
// Coste: solo mientras ataca. Todo son imágenes pequeñas horneadas y repetidas (ningún trazado); en
// celular, el mismo dibujo con menos vértebras, cuñas y flechas.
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
// por dónde pasa un trozo: u 0 al salir … 1 al caer
const W2 = [0, 0];
function pathAt(g, s, u) {
  const top = Math.min(B.geo.ringOut, g.halfW - 0.05); // sin salirse de la pantalla
  const r = Math.min(top, s.r + (g.planetR - s.r) * u ** 2.2 + 0.06 * Math.sin(Math.PI * u));
  const a = s.a + s.turn * u;
  W2[0] = Math.cos(a) * r;
  W2[1] = Math.sin(a) * r;
}
function fly(g, K, s, ts) {
  const { d } = s;
  pathAt(g, s, (s.u = Math.min(1, s.u + ts / s.T)));
  const [x, y] = W2;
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
// Todo son imágenes pequeñas horneadas una vez y repetidas: la gráfica las pinta juntas. Ningún
// trazado ni recorte por fotograma (los cables de antes eran 4–5 líneas largas que tenía que
// recalcular entera cada vez).
const IMG = baked(new Map());
function image(key, w, h, draw) {
  let c = IMG.get(key);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(c.getContext('2d'));
  if (IMG.size > 40) IMG.clear();
  IMG.set(key, c);
  return c;
}
const poly = (g, p) => {
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
};
// acero visto como un tubo: claro en el lomo, oscuro en los bordes
const steel = (g, h) => {
  const q = g.createLinearGradient(0, -h, 0, h);
  for (const [k, c] of [[0, '#0b1020'], [0.16, '#3b4660'], [0.38, '#8b9ab3'], [0.5, '#e8eef7'], [0.62, '#7f8ea8'], [0.84, '#2c3550'], [1, '#080c18']]) q.addColorStop(k, c);
  return q;
};
const EDGE = '#14030c';

// vértebra del brazo (mira hacia +x, alto 2): placa de acero en punta de flecha, ranura de energía y
// remache del segundo color. Solapadas forman el tentáculo
const bone = (wire) => image(`bone${wire}`, 72, 64, (g) => {
  g.setTransform(30, 0, 0, 30, 36, 32);
  g.lineJoin = 'round';
  const body = [-1, -0.42, -0.5, -0.66, 0.42, -0.8, 1.05, -0.3, 1.05, 0.3, 0.42, 0.8, -0.5, 0.66, -1, 0.42];
  g.shadowColor = HOT;
  g.shadowBlur = 7;
  poly(g, body);
  g.fillStyle = EDGE;
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = steel(g, 0.8);
  g.fill();
  g.strokeStyle = EDGE;
  g.lineWidth = 0.12;
  g.stroke();
  for (const s of [-1, 1]) { // espolón de cada lado y su remache
    poly(g, [0.1, s * 0.62, 0.42, s * 0.8, -0.35, s * 1.02, -0.3, s * 0.68]);
    g.fillStyle = s < 0 ? '#aab7cb' : '#56637d';
    g.fill();
    g.stroke();
    g.fillStyle = wire;
    g.beginPath();
    g.arc(-0.42, s * 0.42, 0.11, 0, TAU);
    g.fill();
  }
  poly(g, [-1, -0.17, 0.5, -0.17, 0.82, 0, 0.5, 0.17, -1, 0.17]); // ranura
  g.fillStyle = EDGE;
  g.fill();
  poly(g, [-1, -0.1, 0.46, -0.1, 0.7, 0, 0.46, 0.1, -1, 0.1]);
  g.fillStyle = HOT;
  g.fill();
  g.fillStyle = '#ffe4ef';
  g.fillRect(-1, -0.035, 1.5, 0.07);
});
// garra: muñeca y un dedo (el otro es su reflejo). Mira hacia +x
const wrist = (wire) => image(`wrist${wire}`, 96, 96, (g) => {
  g.setTransform(46, 0, 0, 46, 48, 48);
  g.lineJoin = 'round';
  g.globalAlpha = 0.8;
  g.drawImage(glowDot(HOT), -1, -1, 2, 2);
  g.globalAlpha = 1;
  poly(g, [-0.72, -0.24, -0.2, -0.42, 0.16, -0.34, 0.34, 0, 0.16, 0.34, -0.2, 0.42, -0.72, 0.24]);
  g.fillStyle = steel(g, 0.42);
  g.fill();
  g.strokeStyle = EDGE;
  g.lineWidth = 0.07;
  g.stroke();
  for (const [r, c] of [[0.25, EDGE], [0.2, wire], [0.15, EDGE], [0.12, HOT], [0.06, '#ffffff']]) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(-0.08, 0, r, 0, TAU);
    g.fill();
  }
});
const talon = () => image('talon', 80, 56, (g) => { // articulado en (0,0), curvado hacia +y
  g.setTransform(46, 0, 0, 46, 14, 14);
  g.lineJoin = 'round';
  const shape = () => {
    g.beginPath();
    g.moveTo(-0.12, 0.1);
    g.quadraticCurveTo(-0.16, -0.18, 0.16, -0.2);
    g.quadraticCurveTo(0.92, -0.22, 1.24, 0.56);
    g.quadraticCurveTo(0.82, 0.1, 0.4, 0.12);
    g.quadraticCurveTo(0.12, 0.14, -0.12, 0.1);
    g.closePath();
  };
  g.shadowColor = HOT;
  g.shadowBlur = 6;
  shape();
  const q = g.createLinearGradient(0, -0.2, 0.25, 0.4);
  q.addColorStop(0, '#f1f5fb');
  q.addColorStop(0.4, '#94a3ba');
  q.addColorStop(1, '#1d2438');
  g.fillStyle = q;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = EDGE;
  g.lineWidth = 0.055;
  g.stroke();
  g.beginPath(); // filo encendido por dentro
  g.moveTo(1.2, 0.5);
  g.quadraticCurveTo(0.8, 0.1, 0.4, 0.1);
  g.strokeStyle = HOT;
  g.lineWidth = 0.07;
  g.stroke();
  g.strokeStyle = '#ffd9e7';
  g.lineWidth = 0.025;
  g.stroke();
});
// guadaña del barrido: la hoja sale del extremo del brazo y se curva hacia atrás (−y); corta por +y
const scythe = () => image('scythe', 168, 96, (g) => {
  g.setTransform(150, 0, 0, 150, 8, 72);
  g.lineJoin = 'round';
  const blade = () => {
    g.beginPath();
    g.moveTo(0, -0.07);
    g.quadraticCurveTo(0.5, -0.1, 1, -0.42);
    g.quadraticCurveTo(0.72, 0.08, 0.1, 0.09);
    g.quadraticCurveTo(0, 0.08, 0, -0.07);
    g.closePath();
  };
  g.shadowColor = HOT;
  g.shadowBlur = 9;
  blade();
  const q = g.createLinearGradient(0.45, -0.18, 0.6, 0.06);
  for (const [k, c] of [[0, '#0b1020'], [0.35, '#3b4660'], [0.7, '#aebbd0'], [1, '#ffffff']]) q.addColorStop(k, c);
  g.fillStyle = q;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = EDGE;
  g.lineWidth = 0.018;
  g.stroke();
  g.beginPath(); // filo
  g.moveTo(0.1, 0.085);
  g.quadraticCurveTo(0.72, 0.075, 0.985, -0.4);
  g.strokeStyle = HOT;
  g.lineWidth = 0.034;
  g.stroke();
  g.strokeStyle = '#fff0f6';
  g.lineWidth = 0.012;
  g.stroke();
  for (const x of [0.2, 0.36, 0.52]) { // muescas de reloj en el lomo
    g.fillStyle = HOT;
    g.fillRect(x, -0.045 - x * 0.06, 0.018, 0.07);
  }
});

// GUÍA del latigazo: raíl con puntas de flecha que corren hacia la nave (se desliza la ventana)
const RAIL = 40; // px entre flecha y flecha
const rail = () => image('rail', RAIL * 10, 48, (g) => {
  const W = RAIL * 10;
  const q = g.createLinearGradient(0, 4, 0, 44);
  for (const [k, a] of [[0, 0.5], [0.22, 0.16], [0.5, 0.3], [0.78, 0.16], [1, 0.5]]) q.addColorStop(k, `rgba(255,46,126,${a})`);
  g.fillStyle = q;
  g.fillRect(0, 4, W, 40);
  g.fillStyle = '#ff8ab8';
  g.fillRect(0, 3, W, 2.5);
  g.fillRect(0, 42.5, W, 2.5);
  for (let x = 0; x < W; x += RAIL) {
    g.fillStyle = '#ffffff';
    poly(g, [x + 10, 13, x + 17, 13, x + 27, 24, x + 17, 35, x + 10, 35, x + 20, 24]);
    g.globalAlpha = 0.85;
    g.fill();
    g.globalAlpha = 1;
    g.fillRect(x, 5, 2, 5); // marcas de minuto
    g.fillRect(x, 38, 2, 5);
  }
});
// SECTOR del barrido: una cuña de esfera de reloj (radio 1 hacia +x). Se encienden en orden
const WEDGE = 0.17; // medio alto de la imagen por unidad de radio
const slice = (half) => image(`slice${half.toFixed(3)}`, 220, 76, (g) => {
  g.setTransform(216, 0, 0, 216, 1, 38);
  const cut = (r0, r1, k = 1) => {
    g.beginPath();
    g.arc(0, 0, r1, -half * k, half * k);
    g.arc(0, 0, r0, half * k, -half * k, true);
    g.closePath();
  };
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  q.addColorStop(0.1, 'rgba(255,46,126,.1)');
  q.addColorStop(0.75, 'rgba(255,46,126,.34)');
  q.addColorStop(1, 'rgba(255,46,126,.6)');
  g.fillStyle = q;
  cut(0.1, 0.99, 1.02);
  g.fill();
  g.fillStyle = '#ff8ab8'; // aro y marcas de minuto
  cut(0.972, 0.99, 1.02);
  g.fill();
  cut(0.6, 0.606, 1.02);
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillRect(0.88, -0.006, 0.085, 0.012);
  g.globalAlpha = 0.8;
  for (const r of [0.5, 0.76]) { // hacia dónde gira (+y)
    poly(g, [r - 0.036, -0.02, r, 0.024, r + 0.036, -0.02, r + 0.036, -0.002, r, 0.044, r - 0.036, -0.002]);
    g.fill();
  }
});
// estela de la guadaña: arcos finos que nacen en la curva del brazo y se apagan hacia atrás
const wake = () => image('wake', 340, 340, (g) => {
  g.setTransform(338, 0, 0, 338, 1, 1);
  const N0 = 40;
  for (let r = 0.2; r < 0.985; r += 0.0195) {
    const long = 0.72 * (0.3 + 0.7 * Math.abs(Math.sin(r * 71))); // unos más largos que otros
    const a0 = A.sweep.bend * r * r;
    for (let i = 0; i < N0; i++) {
      const u = i / N0;
      g.strokeStyle = HOT;
      g.globalAlpha = (1 - u) ** 2 * (0.1 + 0.62 * r * r);
      g.lineWidth = 0.0165 * (1 - 0.7 * u);
      g.beginPath();
      g.arc(0, 0, r, a0 + u * long, a0 + (u + 1 / N0) * long);
      g.stroke();
    }
  }
});
// CAÍDA de un trozo: diana de reloj y, aparte, las cuatro mordazas que se cierran al acercarse
const mark = () => image('mark', 128, 128, (g) => {
  g.setTransform(62, 0, 0, 62, 64, 64);
  g.globalAlpha = 0.75;
  g.drawImage(glowDot(HOT), -0.8, -0.8, 1.6, 1.6);
  g.globalAlpha = 1;
  for (const [w, c] of [[0.13, EDGE], [0.06, '#ff8ab8']]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, 0.56, 0, TAU);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const r = i % 3 ? 0.47 : 0.36;
      g.moveTo(Math.cos(a) * 0.56, Math.sin(a) * 0.56);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.stroke();
  }
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0, 0.09, 0, TAU);
  g.fill();
});
const jaws = () => image('jaws', 128, 128, (g) => {
  g.setTransform(62, 0, 0, 62, 64, 64);
  g.lineJoin = 'round';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.rotate((i / 4) * TAU);
    poly(g, [0.6, 0, 0.8, -0.13, 0.98, -0.1, 0.98, 0.1, 0.8, 0.13]);
    g.fillStyle = '#ffe4ef';
    g.strokeStyle = EDGE;
    g.lineWidth = 0.08;
    g.stroke();
    g.fill();
    g.rotate(TAU / 8);
    for (const [w, c] of [[0.12, EDGE], [0.06, HOT]]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, 0.86, -0.42, 0.42);
      g.stroke();
    }
    g.restore();
  }
});
// PROYECTIL: tres garfios de energía alrededor del trozo, y su cola
const cage = () => image('cage', 128, 128, (g) => {
  g.setTransform(62, 0, 0, 62, 64, 64);
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    g.save();
    g.rotate((i / 3) * TAU);
    for (const [w, c] of [[0.17, EDGE], [0.1, HOT], [0.035, '#ffffff']]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, 0.72, 0, 1.45);
      g.lineTo(Math.cos(1.62) * 0.9, Math.sin(1.62) * 0.9);
      g.stroke();
    }
    g.restore();
  }
});
const flame = () => image('flame', 128, 48, (g) => { // cabeza a la derecha
  const q = g.createLinearGradient(0, 0, 128, 0);
  q.addColorStop(0, 'rgba(255,46,126,0)');
  q.addColorStop(0.7, 'rgba(255,46,126,.75)');
  q.addColorStop(1, '#ffd9e7');
  for (const [h, a] of [[22, 0.3], [14, 0.5], [6, 1]]) {
    g.globalAlpha = a;
    g.fillStyle = q;
    g.beginPath();
    g.moveTo(0, 24);
    g.quadraticCurveTo(80, 24 - h, 106, 24 - h);
    g.arc(106, 24, h, -TAU / 4, TAU / 4);
    g.quadraticCurveTo(80, 24 + h, 0, 24);
    g.fill();
  }
});
// flecha pequeña: por dónde va a pasar algo
const step = () => image('step', 40, 40, (g) => {
  g.setTransform(18, 0, 0, 18, 20, 20);
  g.shadowColor = HOT;
  g.shadowBlur = 5;
  poly(g, [-0.6, -0.62, -0.1, -0.62, 0.7, 0, -0.1, 0.62, -0.6, 0.62, 0.1, 0]);
  g.fillStyle = '#ff8ab8';
  g.fill();
});
// GRIETA por la que sale tu sombra
const rift = () => image('rift', 160, 160, (g) => {
  g.setTransform(78, 0, 0, 78, 80, 80);
  g.drawImage(glowDot(HOT), -1, -1, 2, 2);
  const q = g.createRadialGradient(0, 0, 0.1, 0, 0, 0.62);
  q.addColorStop(0, '#0a0108');
  q.addColorStop(0.75, 'rgba(18,2,12,.95)');
  q.addColorStop(1, 'rgba(18,2,12,0)');
  g.fillStyle = q;
  g.fillRect(-1, -1, 2, 2);
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { // jirones que giran hacia dentro
    const a = (i / 9) * TAU;
    g.beginPath();
    for (let k = 0; k <= 10; k++) {
      const r = 0.86 - k * 0.055;
      g.lineTo(Math.cos(a + k * 0.13) * r, Math.sin(a + k * 0.13) * r);
    }
    g.strokeStyle = i % 3 ? HOT : '#ffd9e7';
    g.globalAlpha = i % 3 ? 0.75 : 0.9;
    g.lineWidth = i % 3 ? 0.05 : 0.025;
    g.stroke();
  }
});

// Pegar una imagen en el mundo: centro o punto de apoyo (x, y), giro (c, s) y escala k
let MT = null; // transformación del mundo mientras se dibujan los ataques
function place(ctx, x, y, c, s, k = 1, flip = 1) {
  const a = c * k;
  const b = s * k;
  ctx.setTransform(MT.a * a + MT.c * b, MT.b * a + MT.d * b, (MT.c * a - MT.a * b) * flip, (MT.d * a - MT.b * b) * flip, MT.a * x + MT.c * y + MT.e, MT.b * x + MT.d * y + MT.f);
}
function stamp(ctx, img, x, y, a, k, al) { // imagen cuadrada de media caja k
  if (al <= 0.01) return;
  ctx.globalAlpha = Math.min(1, al);
  place(ctx, x, y, Math.cos(a), Math.sin(a), k);
  ctx.drawImage(img, -1.03, -1.03, 2.06, 2.06);
}
function light(ctx, x, y, r, col, al) {
  ctx.globalAlpha = Math.min(1, al);
  place(ctx, x, y, 1, 0);
  ctx.drawImage(glowDot(col), -r, -r, r * 2, r * 2);
}

// BRAZO: P(k) escribe en Q el punto k (0 la raíz, 1 la punta). Las vértebras se cuentan desde la punta:
// al salir, el brazo se desenrolla de la masa en vez de estirarse. from: dónde asoma · f: hasta dónde
// llega · len: su largo entero
const Q = [0, 0];
function limb(ctx, g, P, { len, from = 0, f = 1, wire, al = 1, w = 1, dir = 0 }) {
  const pitch = (g.touch ? 0.026 : 0.021) * g.ES;
  const dk = pitch / Math.max(pitch, len);
  const n = Math.min(44, Math.ceil((f - from) / dk));
  const img = bone(wire);
  P(f);
  let x = Q[0];
  let y = Q[1];
  let ang = dir;
  for (let i = 1; i <= n; i++) {
    const k = f - i * dk;
    P(Math.max(from, k));
    const dx = x - Q[0];
    const dy = y - Q[1];
    const d = Math.hypot(dx, dy);
    if (d > 1e-5) {
      const c = dx / d;
      const s = dy / d;
      if (i === 1) ang = Math.atan2(dy, dx);
      // más fino hacia la punta, y las que asoman de la masa van apareciendo
      const h = (0.0098 + 0.0062 * Math.min(1, (i * pitch) / 0.42)) * g.ES * w;
      ctx.globalAlpha = al * Math.min(1, (k - from) / dk + 1);
      place(ctx, (x + Q[0]) / 2, (y + Q[1]) / 2, c, s);
      const q = d * 0.5 + pitch * 0.34;
      ctx.drawImage(img, -q, -h * 1.07, q * 2, h * 2.14);
    }
    x = Q[0];
    y = Q[1];
  }
  return ang; // hacia dónde mira la punta
}
// pulsos de energía que recorren el brazo de la masa a la punta
function pulses(ctx, g, P, f, rt, n, al) {
  for (let i = 0; i < n; i++) {
    const k = (rt + i / n) % 1;
    P(k * f);
    light(ctx, Q[0], Q[1], 0.021 * g.ES, '#ffd9e7', al * Math.sin(k * Math.PI));
  }
}
// garra: open 0 cerrada … 1 abierta del todo
function claw(ctx, g, wire, x, y, a, s, open, al = 1) {
  if (al <= 0.01) return;
  const h = 0.024 * g.ES * s;
  ctx.globalAlpha = Math.min(1, al);
  const j = talon();
  for (const q of [-1, 1]) {
    const o = a + q * (0.18 + 0.62 * open);
    place(ctx, x + Math.cos(a + q * 1.35) * h * 0.24, y + Math.sin(a + q * 1.35) * h * 0.24, Math.cos(o), Math.sin(o), h, -q);
    ctx.drawImage(j, -14 / 46, -14 / 46, 80 / 46, 56 / 46);
  }
  place(ctx, x, y, Math.cos(a), Math.sin(a), h);
  ctx.drawImage(wrist(wire), -1.04, -1.04, 2.08, 2.08);
}
// brazo enrollado en la masa mientras se carga (p 0–1), con la cabeza asomada hacia el ángulo a:
// primero se enrosca y al final echa la cabeza atrás, como una cobra
const COIL = { x: 0, y: 0, R: 0, a: 0, side: 1, len: 0, lift: 0, shake: 0 };
function coilPose(g, K, a, side, p, rt) {
  COIL.x = K.x;
  COIL.y = K.y;
  COIL.R = K.R + 0.012 * g.ES;
  COIL.a = a;
  COIL.side = side;
  COIL.len = 1.75 * Math.PI * smooth(p * 1.5);
  COIL.lift = 0.034 * g.ES * smooth(p * 2) - 0.03 * g.ES * smooth((p - 0.72) / 0.28);
  COIL.shake = p > 0.72 ? Math.sin(rt * 70) * 0.0015 * g.ES : 0;
}
function coilAt(k) {
  const C = COIL;
  const q = C.a - C.side * C.len * (1 - k);
  const r = C.R * (0.86 + 0.14 * smooth(k * 2)) + C.lift * smooth((k - 0.72) / 0.28) + C.shake;
  Q[0] = C.x + Math.cos(q) * r;
  Q[1] = C.y + Math.sin(q) * r;
}
function coiled(ctx, g, K, a, side, p, rt) {
  coilPose(g, K, a, side, p, rt);
  const al = smooth(p * 4);
  limb(ctx, g, coilAt, { len: Math.max(0.01, COIL.len * COIL.R), wire: K.look.wire, al });
  pulses(ctx, g, coilAt, 1, rt * (0.8 + p), g.touch ? 1 : 2, 0.9 * p); // la carga corre hacia la cabeza
  coilAt(1);
  light(ctx, Q[0], Q[1], 0.034 * g.ES * (0.5 + p) * (0.85 + 0.15 * Math.sin(rt * (10 + p * 30))), p > 0.8 ? '#ffffff' : HOT, p * 0.9);
}

function drawLash(ctx, g, K, act, rt) {
  const { ES } = g;
  const wire = K.look.wire;
  const p = cl(act.t / act.warn);
  const c = Math.cos(act.a);
  const s = Math.sin(act.a);
  const L = act.L;
  if (p < 1) {
    // la guía se extiende hasta su alcance; sus flechas corren cada vez más rápido
    const x0 = K.R * 0.8;
    const full = Math.max(0.01, L - x0);
    const now = full * (1 - (1 - cl(p * 1.6)) ** 3);
    const w = (A.w + 0.003) * ES;
    const px = 40 / (w * 2); // px de la imagen por unidad: las flechas no se deforman
    act.run = ((act.run ?? 0) + (0.35 + 1.5 * p * p) * 2.2) % RAIL;
    const span = Math.min(RAIL * 9, now * px);
    const beat = 0.6 + 0.4 * Math.sin(rt * (12 + 20 * p));
    ctx.globalAlpha = 0.45 + 0.45 * p * beat;
    place(ctx, K.x + c * x0, K.y + s * x0, c, s);
    ctx.drawImage(rail(), RAIL - act.run, 0, span, 48, 0, -w * 1.2, now, w * 2.4);
    stamp(ctx, jaws(), K.x + c * (x0 + now), K.y + s * (x0 + now), rt * 1.5, 0.036 * ES * (1.9 - 0.9 * p), smooth(p * 3) * 0.95); // dónde va a morder
    coiled(ctx, g, K, act.a, act.side, p, rt);
    claw(ctx, g, wire, Q[0], Q[1], act.a, 0.95 + 0.35 * p, smooth(p * 1.3), smooth(p * 3));
    return;
  }
  // fuera: sale disparado del ovillo con una onda que corre hacia la punta; al llegar muerde y queda
  // tenso, vibrando; luego se afloja y se recoge
  const S = A.lash;
  const t = act.t - act.warn;
  const f = Math.max(0.02, lashOut(act));
  const out = cl(t / S.out);
  const held = cl((t - S.out) / act.hold);
  const back = cl((t - S.out - act.hold) / S.back);
  const amp = ES * (t < S.out ? 0.05 * (1 - out * 0.75) : 0.0085 * (1 - held) ** 2 + 0.034 * back);
  const mix = 1 - smooth(t / 0.13); // del ovillo a la línea, sin salto
  if (mix > 0) coilPose(g, K, act.a, act.side, 1, rt);
  const P = (k) => {
    const d = k * L;
    const env = Math.sin(Math.min(1, k / Math.max(0.05, f)) * Math.PI) ** 0.7; // quieto en los dos extremos
    const o = (back > 0 ? Math.sin(d * 17 + t * 9) : Math.sin(d * 34 - t * (t < S.out ? 46 : 95))) * amp * env * act.side;
    let x = K.x + c * d - s * o;
    let y = K.y + s * d + c * o;
    if (mix > 0) {
      coilAt(k / f);
      x += (Q[0] - x) * mix;
      y += (Q[1] - y) * mix;
    }
    Q[0] = x;
    Q[1] = y;
  };
  if (t >= S.out && held < 1) { // tenso: la línea entera arde un instante y sigue encendida (es una barrera)
    const w = 0.03 * ES * (1 + 1.6 * (1 - cl((t - S.out) / 0.16)));
    ctx.globalAlpha = 0.4 + 0.55 * (1 - cl((t - S.out) / 0.2)) + 0.12 * Math.sin(rt * 60);
    place(ctx, K.x, K.y, c, s);
    ctx.drawImage(glowDot(HOT), -L * 0.12, -w, L * 1.24, w * 2);
  }
  const cur = L + ((COIL.len * COIL.R) / f - L) * mix; // mientras se desenrosca, su largo aún es el del ovillo
  limb(ctx, g, P, { len: cur, from: mix > 0 ? 0 : Math.min(f * 0.9, (K.R * 0.62) / L), f, wire });
  if (back <= 0) pulses(ctx, g, P, f, rt * 2.6, g.touch ? 2 : 3, 0.95);
  P(f);
  const bite = t < S.out ? 1 : t < S.out + 0.07 ? 1 - (t - S.out) / 0.07 : 0.55 * back; // abierta al salir, muerde de golpe
  claw(ctx, g, wire, Q[0], Q[1], act.a, 1.3 + 0.35 * (1 - out) + 0.3 * (1 - cl(Math.abs(t - S.out) / 0.12)), bite);
}

function drawSweep(ctx, g, K, act, rt) {
  const wire = K.look.wire;
  const p = cl(act.t / act.warn);
  if (p < 1) {
    // esfera de reloj: las cuñas se encienden una a una en el sentido del giro y la cuenta acaba justo
    // cuando sale la guadaña. Cada cuña llega hasta la Tierra: detrás queda el hueco a salvo
    const n = g.touch ? 10 : 16;
    const h = act.half / n;
    const img = slice(h);
    const L = act.L * smooth(p * 4);
    for (let i = 0; i < n; i++) {
      const a = act.mid + act.dir * (-act.half + (i * 2 + 1) * h);
      const r = Math.min(L, reachTo(g, K, a, act.L));
      const lit = cl((p * 1.12 - i / n) * n * 0.6); // 0 apagada · 1 encendida
      const flash = lit > 0 && lit < 1 ? Math.sin(lit * Math.PI) : 0;
      ctx.globalAlpha = Math.min(1, 0.32 + 0.4 * lit + 0.5 * flash + (p > 0.86 ? 0.16 * Math.sin(rt * 40) : 0));
      place(ctx, K.x, K.y, Math.cos(a), Math.sin(a), act.L, act.dir);
      const k = r / act.L;
      if (k >= 0.999) ctx.drawImage(img, 0, -WEDGE, 1.0185, WEDGE * 2 * 1.035);
      else ctx.drawImage(img, 0, 0, Math.max(1, 216 * k), 76, 0, -WEDGE, k, WEDGE * 2 * 1.035);
    }
    const a0 = act.mid - act.dir * act.half;
    coiled(ctx, g, K, a0, -act.dir, p, rt);
    const x = Q[0];
    const y = Q[1];
    hook(ctx, g, x, y, a0 + act.dir * (0.9 - 0.9 * smooth(p * 1.2)), act.dir, 0.5 + 0.5 * p, smooth(p * 3));
    claw(ctx, g, wire, x, y, a0, 0.95, 0.1, smooth(p * 3));
    return;
  }
  const T0 = (act.half * 2) / act.sp;
  const t = act.t - act.warn;
  const f = Math.max(0.02, Math.min(smooth(t / 0.22), 1 - smooth((t - T0) / 0.35))); // sale y se recoge
  const L = Math.min(act.L, reachTo(g, K, act.a, act.L));
  const cut = L < act.L - 0.01; // la Tierra lo detiene
  const arm = cut ? L : L * 0.84; // el resto del alcance lo cubre la hoja
  const P = (k) => {
    const d = k * arm;
    const a = bent(act, d / act.L) + Math.sin(d * 26 - t * 30) * 0.014 * k;
    Q[0] = K.x + Math.cos(a) * d;
    Q[1] = K.y + Math.sin(a) * d;
  };
  if (t < T0) {
    ctx.globalAlpha = 0.95 * smooth(t / 0.15) * (1 - smooth((t - T0 + 0.12) / 0.12));
    const a = act.a + act.dir * A.sweep.bend * (1 - (L / act.L) ** 2);
    place(ctx, K.x, K.y, Math.cos(a), Math.sin(a), L * f, -act.dir);
    ctx.drawImage(wake(), 0, 0, 1, 1);
  }
  const ang = limb(ctx, g, P, { len: arm, from: Math.min(f * 0.9, (K.R * 0.62) / arm), f, wire, w: 1.12, dir: act.a });
  pulses(ctx, g, P, f, rt * 2, g.touch ? 1 : 3, 0.9);
  P(f);
  const x = Q[0];
  const y = Q[1];
  if (cut) light(ctx, x, y, 0.05 * g.ES * (0.8 + 0.4 * Math.sin(rt * 55)), '#ffffff', 0.9); // rasca la atmósfera
  hook(ctx, g, x, y, ang, act.dir, 1, f);
  claw(ctx, g, wire, x, y, ang, 1.25, 0.1);
}
// la hoja, sujeta a la punta del brazo
function hook(ctx, g, x, y, a, dir, k, al) {
  const h = 0.105 * g.ES * k;
  ctx.globalAlpha = Math.min(1, al);
  place(ctx, x, y, Math.cos(a), Math.sin(a), h, dir);
  ctx.drawImage(scythe(), -8 / 150, -72 / 150, 168 / 150, 96 / 150);
}

function drawSpit(ctx, g, K, act, rt) {
  // dónde caerán las que faltan por salir, y la carga: la energía se junta en el ojo y sale de golpe
  const rp = g.planetR * 0.98;
  const p = cl(act.t / act.warn);
  for (let i = act.i; i < act.n; i++) target(ctx, g, landing(K, act.turns[i]), rp, smooth(p * 3 - i * 0.35), 0, rt);
  if (act.i >= act.n) return;
  const next = cl((act.t - (act.warn + (act.i - 1) * A.spit.every)) / A.spit.every); // 0 recién disparado
  const q = act.i ? next : p;
  const n = g.touch ? 4 : 7;
  for (let i = 0; i < n; i++) { // chispas que caen en espiral hacia el ojo
    const u = (rt * 1.7 + i / n) % 1;
    const a = i * 2.4 + u * 2.6;
    const r = K.R * (1.5 - 1.4 * u);
    light(ctx, K.x + Math.cos(a) * r, K.y + Math.sin(a) * r, 0.011 * g.ES * (1.4 - u * 0.6), '#ff8ab8', q * Math.sin(u * Math.PI));
  }
  const z = K.R * (0.45 + 0.5 * q) * (0.92 + 0.08 * Math.sin(rt * 30));
  light(ctx, K.x, K.y, z, HOT, 0.85 * q);
  light(ctx, K.x, K.y, z * 0.5, '#ffffff', q ** 3);
}
// u: 0 acaba de marcarse … 1 cae ya (las mordazas se cierran sobre la diana)
function target(ctx, g, a, rp, al, u, rt) {
  const h = 0.042 * g.ES;
  const x = Math.cos(a) * rp;
  const y = Math.sin(a) * rp;
  const beat = u > 0.6 ? 0.08 * Math.sin(rt * 34) : 0;
  stamp(ctx, mark(), x, y, -rt * 0.6, h * (1 + beat), al);
  if (u > 0) stamp(ctx, jaws(), x, y, a + (1 - u) * 2.4, h * (1.5 - 0.55 * u), al * smooth(u * 5) * (0.5 + 0.5 * u)); // ya viene
}
function drawShots(ctx, g, K, rt) {
  const rp = g.planetR * 0.98;
  const dots = g.touch ? 3 : 5;
  for (const s of K.at.shots) {
    const { d } = s;
    if (d.dead || d.spit !== 1) continue;
    target(ctx, g, s.a + s.turn, rp, 1, s.u, rt);
    // por dónde va a pasar: flechas que corren delante de él
    const run = (rt * 1.6) % 1;
    for (let i = 0; i < dots; i++) {
      const u = s.u + 0.05 + (i + run) * 0.042;
      if (u > 0.97) break;
      pathAt(g, s, u + 0.01);
      const x1 = W2[0];
      const y1 = W2[1];
      pathAt(g, s, u);
      stamp(ctx, step(), W2[0], W2[1], Math.atan2(y1 - W2[1], x1 - W2[0]), 0.0105 * g.ES, 0.85 * Math.sin(((i + run + 0.3) / (dots + 0.6)) * Math.PI));
    }
    // cometa: la cola sigue la curva que trae, y tres garfios de energía lo llevan sujeto
    const h = d.r * 1.55 + 0.008;
    pathAt(g, s, Math.max(0, s.u - 0.045));
    const v = Math.atan2(d.y - W2[1], d.x - W2[0]);
    ctx.globalAlpha = 0.95 * smooth(s.u * 14);
    place(ctx, d.x, d.y, Math.cos(v), Math.sin(v), h * (1 + 0.06 * Math.sin(rt * 47)));
    ctx.drawImage(flame(), -4.7, -0.95, 4.6, 1.9);
    stamp(ctx, cage(), d.x, d.y, rt * 7, h * (1.5 - 0.5 * smooth(s.u * 10)), 1);
  }
}

let shield = null; // escudo horneado (mira hacia +x)
function bakeShield(g, H, px, wire) {
  const half = H.R + 0.055 * g.ES;
  const n = Math.ceil(half * 2 * px);
  shield ??= document.createElement('canvas');
  shield.width = shield.height = n;
  const c = shield.getContext('2d');
  c.setTransform(px, 0, 0, px, n / 2, n / 2);
  const s = spanOf(H) * (H.items.length / H.n) ** 0.5;
  const { R } = H;
  const w = 0.03 * g.ES;
  // campo de energía entre los dos brazos, con sus celdas
  const q = c.createRadialGradient(0, 0, R - w, 0, 0, R + w);
  for (const [k, a] of [[0, 0], [0.35, 0.28], [0.8, 0.5], [1, 0.05]]) q.addColorStop(k, `rgba(255,46,126,${a})`);
  c.fillStyle = q;
  c.beginPath();
  c.arc(0, 0, R + w, -s, s);
  c.arc(0, 0, R - w, s, -s, true);
  c.fill();
  c.strokeStyle = 'rgba(255,217,231,.5)';
  c.lineWidth = 0.0016 * g.ES;
  c.beginPath();
  for (let a = -s, i = 0; a < s; a += 0.085, i++) {
    const [r0, r1] = i % 2 ? [R - w * 0.8, R + w * 0.75] : [R + w * 0.75, R - w * 0.8];
    c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    c.lineTo(Math.cos(a + 0.085) * r1, Math.sin(a + 0.085) * r1);
  }
  c.stroke();
  // los dos brazos que lo sostienen, del centro a cada punta
  const keep = MT;
  MT = { a: px, b: 0, c: 0, d: px, e: n / 2, f: n / 2 };
  for (const o of [-1, 1]) {
    const P = (k) => { const a = o * s * k; Q[0] = Math.cos(a) * (R + w * 0.9); Q[1] = Math.sin(a) * (R + w * 0.9); };
    const a = limb(c, { ES: g.ES * 0.62, touch: g.touch }, P, { len: s * R, wire });
    P(1);
    claw(c, g, wire, Q[0], Q[1], a + o * 0.6, 0.7, 0.25);
  }
  MT = keep;
  c.setTransform(px, 0, 0, px, n / 2, n / 2);
  c.globalAlpha = 1;
  H.items.forEach((p, i) => {
    const a = slot(H, i);
    const z = p.r * DV * SPRITE_PAD * 1.1;
    c.save();
    c.translate(Math.cos(a) * R, Math.sin(a) * R);
    c.rotate(p.rot);
    c.drawImage(debrisSprite(p.type, p.variant, p.r * DV * 1.1 * px), -z, -z, z * 2, z * 2);
    c.restore();
  });
  H.half = half;
  H.px = px;
  H.stale = false;
}
function drawHook(ctx, g, K, rt) {
  const H = K.at.hook;
  if (!H) return;
  const S = A.hook;
  const px = MT.a;
  const wire = K.look.wire;
  if (H.t < S.out + S.in) {
    // el brazo sale con la garra abierta hacia el montón, lo atrapa y vuelve con él
    const go = H.t < S.out;
    const k = go ? smooth(H.t / S.out) : 1 - smooth((H.t - S.out) / S.in);
    const o = H.items[0].d ?? { x: H.items[0].sx, y: H.items[0].sy };
    const sx = Math.cos(H.a) * H.R;
    const sy = Math.sin(H.a) * H.R;
    const ex = (o.x - K.x) * k + (go ? 0 : sx * (1 - k));
    const ey = (o.y - K.y) * k + (go ? 0 : sy * (1 - k));
    const L = Math.hypot(ex, ey) || 1e-6;
    const P = (q) => {
      const w = Math.sin(q * Math.PI) * Math.sin(q * 7 - H.t * 16) * 0.024 * g.ES;
      Q[0] = K.x + ex * q - (ey / L) * w;
      Q[1] = K.y + ey * q + (ex / L) * w;
    };
    const a = limb(ctx, g, P, { len: L, from: Math.min(0.9, (K.R * 0.6) / L), wire, dir: Math.atan2(ey, ex) });
    if (!go) for (const [i, p] of H.items.entries()) {
      const b = H.a + slot(H, i);
      const x = p.sx * k + (K.x + Math.cos(b) * H.R) * (1 - k);
      const y = p.sy * k + (K.y + Math.sin(b) * H.R) * (1 - k);
      const q = p.r * DV * SPRITE_PAD;
      light(ctx, x, y, q * 1.1, HOT, 0.6);
      ctx.globalAlpha = 1;
      ctx.drawImage(debrisSprite(p.type, p.variant, p.r * DV * px), -q, -q, q * 2, q * 2);
    }
    claw(ctx, g, wire, K.x + ex, K.y + ey, a, 1.5, go ? smooth((H.t / S.out) * 2) : 0.12);
    return;
  }
  if (H.stale || H.px !== px) bakeShield(g, H, px, wire);
  // se despliega con un golpe, respira, se hincha al recibir y parpadea al final de su tiempo
  const t = H.t - S.out - S.in;
  const pop = cl(t / 0.22);
  const left = S.life - t;
  const k = H.half * (0.72 + 0.28 * pop + 0.1 * Math.sin(pop * Math.PI) + 0.05 * H.hit + 0.008 * Math.sin(rt * 5));
  ctx.globalAlpha = left < 1.2 ? 0.6 + 0.4 * Math.sin(left * 22) : 0.3 + 0.7 * pop;
  place(ctx, K.x, K.y, Math.cos(H.a), Math.sin(H.a));
  ctx.drawImage(shield, -k, -k, k * 2, k * 2);
  // un reflejo recorre el campo; con un golpe, se enciende entero
  const a = H.a + spanOf(H) * 0.8 * Math.sin(rt * 2.4);
  light(ctx, K.x + Math.cos(a) * H.R, K.y + Math.sin(a) * H.R, 0.035 * g.ES * (1 + 1.6 * H.hit), H.hit > 0.3 ? '#ffffff' : '#ff8ab8', 0.5 + 0.5 * H.hit);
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
  const k = smooth(act.t / act.warn);
  const gone = act.gone ? cl((act.t - act.gone) / 0.3) : 0;
  const out = act.gone ? 1 - gone : cl((act.warn + A.shade.life - act.t) / 0.4);
  const h = I.half * (0.45 + 0.55 * k) * (1 + 0.5 * gone);
  // la grieta se abre en la masa, la escupe y se cierra
  const w = cl(act.t / act.warn);
  if (w < 1) stamp(ctx, rift(), K.x, K.y, -rt * 3, I.half * 1.5 * Math.sin(Math.min(1, w * 1.15) * Math.PI) ** 0.6, 0.95);
  // tu rastro: flechas que van de ella hacia ti, por donde va a pasar
  if (!act.gone) {
    const n = g.touch ? 6 : 9;
    const run = (rt * 1.3) % 1;
    for (let i = 0; i < n; i++) {
      const u = (i + run) / n;
      const [x, y] = past(act.back * (1 - u));
      const [x1, y1] = past(act.back * (1 - u) - 0.05);
      if (Math.abs(x1 - x) + Math.abs(y1 - y) < 0.002) continue; // quieto: no hay hacia dónde
      stamp(ctx, step(), x, y, Math.atan2(y1 - y, x1 - x), 0.013 * g.ES, 0.9 * k * out * Math.sin(u * Math.PI) ** 0.5);
    }
  }
  const put = (x, y, a, z, al) => {
    ctx.globalAlpha = Math.min(1, al);
    place(ctx, x, y, Math.cos(a), Math.sin(a));
    ctx.drawImage(I.c, -z, -z, z * 2, z * 2);
  };
  for (let i = g.touch ? 1 : 3; i > 0; i--) { // ecos de sí misma
    const [x, y, a] = past(act.back + i * 0.08);
    if (k === 1 && Math.hypot(x - act.x, y - act.y) > 0.16) continue; // la nave saltó de sitio
    put(K.x + (x - K.x) * k, K.y + (y - K.y) * k, a, h * (1 - i * 0.05), (0.42 / i) * out * k);
  }
  const a = past(act.back)[2];
  light(ctx, act.x, act.y, h * 1.1, HOT, 0.85 * out * k);
  // interferencia: de vez en cuando se parte en dos copias desplazadas
  const g1 = !act.gone && Math.sin(rt * 7) * Math.sin(rt * 23) > 0.55 ? 0.1 * h : 0;
  const o = (g1 + h * 0.5 * gone);
  if (o > 0) put(act.x + o * Math.cos(a), act.y + o * Math.sin(a), a, h, 0.55 * out);
  put(act.x - o * Math.cos(a), act.y - o * Math.sin(a), a, h, out * (k < 1 ? 0.5 + 0.4 * Math.sin(rt * 40) : 1));
}

const DRAW = { lash: drawLash, sweep: drawSweep, spit: drawSpit, shade: drawShade };
export function drawAtk(ctx, g, K, rt) {
  const S = K.at;
  if (!S.acts.length && !S.shots.length && !S.hook) return;
  MT = ctx.getTransform();
  drawHook(ctx, g, K, rt);
  for (const act of S.acts) DRAW[act.id](ctx, g, K, act, rt);
  drawShots(ctx, g, K, rt);
  ctx.setTransform(MT);
  ctx.globalAlpha = 1;
}
// Lo que se puede hornear antes de que aparezca
export const PREP = [rail, wake, mark, jaws, scythe, talon, cage, flame, step, rift];
export const prepClaw = (wire) => {
  bone(wire);
  wrist(wire);
};
