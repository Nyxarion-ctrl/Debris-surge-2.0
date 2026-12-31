// PRIMERA PARTIDA · se aprende jugando, una idea cada vez y sin prisa.
//
// La primera partida de la vida del jugador empieza vacía: sin oleadas, sin marcadores y sin poder
// perder. Seis lecciones muy cortas ponen en escena SOLO lo que enseñan:
//   1 mover · 2 recoger · 3 pulso (la gran cadena) · 4 un meteoro va a la Tierra · 5 un tóxico ·
//   6 habilidad
// Mientras hay algo que leer o decidir, EL TIEMPO SE DETIENE (solo la nave se mueve) y sigue cuando el
// jugador hace lo que toca: nadie pierde por leer despacio. Una luz en el mundo dice dónde ponerse
// siempre igual, así casi no hace falta leer. Cada marcador aparece cuando se explica.
//
// Después sale «Ahora, de verdad» y empiezan las oleadas de siempre, más suaves al principio
// (waves.js · GENTLE). Lo nuevo que vaya saliendo (coach.js) también detiene el tiempo hasta que el
// jugador toca. Al terminar esa partida, todo es ya el juego normal.
import { BALANCE as B } from '../config/balance.js';
import { baked } from '../core/baked.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { TAU } from './physics.js';
import { spawn, pickOf } from './entities.js';
import { setSpecial } from './hazardfx.js';
import { launch } from './orbital.js';
import { glowDot } from './sprites.js';
import { mod } from './modifiers.js';
import { burst } from './particles.js';

const GEO = B.geo;
const F = { G: null, el: null, i: -1, st: '', t: 0, k: 1, uid: 0, key: '', news: null, note: '', round: 0, again: false, wait: 0, n: 0, done: null, near: false };
export const guide = F; // para las pruebas
const GUARD = 0.7; // s antes de que un toque cierre una tarjeta (evita cerrarla sin querer)

// ─── escena ───
const ang = () => Math.atan2(F.G.sat.y, F.G.sat.x);
const mine = (d) => !d.dead && d.state !== 'absorbing' && d.frId === F.uid;
const things = () => F.G.debris.filter(mine);
function inRing(type, a, r) {
  const d = spawn(F.G, type, true, true);
  if (!d) return null;
  const v = B.orbit.speed * Math.sqrt(GEO.ringIn / r);
  Object.assign(d, { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: -Math.sin(a) * v, vy: Math.cos(a) * v, state: 'orbit', frId: F.uid, gift: true });
  return d;
}
const mid = () => ((F.G.ringIn ?? GEO.ringIn) + GEO.ringOut) / 2;
// Distancia del centro al borde de la pantalla en la dirección a
const edge = (a) => Math.min((F.G.halfW - 0.03) / Math.max(1e-6, Math.abs(Math.cos(a))), (F.G.halfH - 0.1) / Math.max(1e-6, Math.abs(Math.sin(a))));
// Punto entre la pieza y la Tierra: desde ahí el pulso la manda hacia fuera
function inside(d, gap) {
  const r = Math.hypot(d.x, d.y) || 1;
  const k = Math.max(F.G.planetR + 0.05, r - gap) / r;
  return { x: d.x * k, y: d.y * k };
}
const reach = () => B.pulse.r * mod(F.G, 'pulseRadius');
const away = () => { // lo que quede de una lección sale del anillo
  for (const d of things()) {
    const r = Math.hypot(d.x, d.y) || 1;
    d.vx = (d.x / r) * 0.7;
    d.vy = (d.y / r) * 0.7;
    d.noScore = true;
    launch(d, 0, 'overload');
  }
};
// Trozos sueltos (de un meteoro o un tóxico al partirse): se deshacen antes de estorbar
const tidy = (all) => {
  for (const d of F.G.debris) {
    if (d.dead || d.frId === F.uid || !d.type.hazard || (!all && Math.hypot(d.x, d.y) > GEO.ringOut + 0.08)) continue;
    d.dead = true;
    burst(d.x, d.y, d.type.color ?? '#fdba74', 8, 0.2, 0.01, 0.4);
  }
};
function meteor() {
  F.G.spawnTraj = 'direct';
  const m = spawn(F.G, pickOf(F.G, 'meteor'), false, true);
  F.G.spawnTraj = null;
  if (!m) return;
  setSpecial(m, null);
  // por un lado de la pantalla (a lo alto quedaría bajo el texto), más despacio que en partida
  const a = (F.round ? 0 : Math.PI) + (Math.random() - 0.5) * 0.5;
  const r = edge(a) + 0.06;
  const v = F.round ? 0.1 : 0.17;
  Object.assign(m, { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: -Math.cos(a) * v, vy: -Math.sin(a) * v, frId: F.uid });
}
const pushedOut = (d) => d.hitBy === 'pulse' && d.x * d.vx + d.y * d.vy > 0;

// ─── lecciones ───
// start: escena · tick: true al lograrlo · frozen: el tiempo se detiene · slow: ritmo del mundo · spot:
// dónde ponerse · target: qué señalar · show: marcadores que aparecen · hold: el campo no recoge
const LESSONS = [
  {
    id: 'move', ico: 'drag',
    start() { const a = ang() - 1.25; F.beacon = { x: Math.cos(a) * mid(), y: Math.sin(a) * mid() }; },
    spot: () => F.beacon,
    tick: () => F.near,
  },
  {
    id: 'absorb', ico: 'drag', slow: 0.4,
    start() { for (let i = 0; i < 3; i++) inRing(pickOf(F.G, 'collect'), ang() + 0.75 + i * 0.2, mid() + (i - 1) * 0.02); },
    target: () => nearest(),
    // espera a que el jugador se acerque: la chatarra no viene sola
    frozen() { const d = nearest(); return !!d && Math.hypot(d.x - F.G.sat.x, d.y - F.G.sat.y) > 0.19; },
    tick() {
      if (F.n < 3 && things().length < 3 - F.n) inRing(pickOf(F.G, 'collect'), ang() + 0.8, mid());
      return F.n >= 3;
    },
  },
  {
    // el «¡wow!»: un montón apretado y un solo pulso
    id: 'pulse', ico: 'tap', show: 'pulse', hold: true, frozen: () => true, ok: 'fr.pulse.ok', okT: 2.8,
    start() {
      const a = ang() + 0.95;
      const rin = F.G.ringIn ?? GEO.ringIn;
      for (let i = 0; i < 16; i++) inRing(pickOf(F.G, 'collect'), a + (Math.random() - 0.5) * 0.3, rin * 1.12 + Math.random() * (GEO.ringOut * 0.92 - rin * 1.12));
    },
    spot: () => center(),
    tick: () => F.n >= 1,
  },
  {
    // va hacia la Tierra: la primera vez, detenido; la segunda, en vivo y despacio
    id: 'planet', ico: 'tap', show: 'lives', slow: 0.8, okT: 1.2,
    start() { F.round = 0; F.again = false; F.wait = 0.5; F.G.sat.cd = 0; },
    m: () => things()[0],
    frozen() {
      return !F.round && this.seen() && this.m().hitBy !== 'pulse';
    },
    seen() { const m = this.m(); return !!m && Math.hypot(m.x, m.y) < edge(Math.atan2(m.y, m.x)) - 0.025; },
    spot() { const m = this.m(); return this.seen() && m.hitBy !== 'pulse' ? inside(m, 0.16) : null; },
    target() { const m = this.m(); return this.seen() && m.hitBy !== 'pulse' ? m : null; },
    tick(dt) {
      const m = this.m();
      if (!F.round) F.G.sat.invuln = Math.max(F.G.sat.invuln, 0.2); // el primero no puede chocar con la nave
      if (F.wait > 0) {
        if ((F.wait -= dt) <= 0) meteor();
        return false;
      }
      if (m && !pushedOut(m)) return false;
      if (m && (F.push = (F.push ?? 0) + dt) < 0.5) return false;
      F.push = 0;
      if (F.round || F.again) return true;
      away();
      F.uid++;
      F.round = 1;
      F.wait = 0.9;
      return false;
    },
    miss() { F.uid++; F.round = 0; F.again = true; F.wait = 1; },
  },
  {
    id: 'ship', ico: 'tap', okT: 1.4,
    start() { F.push = 0; const d = inRing(pickOf(F.G, 'toxic'), Math.cos(ang()) > 0 ? 0.85 : Math.PI - 0.85, mid() + 0.03); if (d) d.gift = false; },
    m: () => things()[0],
    frozen() { const m = this.m(); return !!m && m.hitBy !== 'pulse'; },
    spot() { const m = this.m(); return m && m.hitBy !== 'pulse' ? inside(m, 0.13) : null; },
    target() { const m = this.m(); return m && m.hitBy !== 'pulse' ? m : null; },
    tick(dt) {
      if (F.wait > 0) {
        if ((F.wait -= dt) <= 0) this.start();
        return false;
      }
      const m = this.m();
      return !m || (m.hitBy === 'pulse' && (F.push += dt) > 0.7);
    },
    miss() { away(); F.uid++; F.wait = 0.9; },
  },
  {
    id: 'ability', ico: 'bolt', show: 'ability', slow: 0.5, okT: 3,
    start() {
      F.G.sat.surge = 1;
      emit('surgeReady');
      for (let i = 0; i < 9; i++) inRing(pickOf(F.G, 'collect'), (i / 9) * TAU + Math.random() * 0.3, mid());
    },
    tick() {
      if (!F.n && F.G.sat.surge < 1 && !F.G.ability) F.G.sat.surge = 1;
      return F.n >= 1;
    },
  },
];
function nearest() {
  const s = F.G.sat;
  let best = null;
  let bd = 9;
  for (const d of things()) {
    const k = Math.hypot(d.x - s.x, d.y - s.y);
    if (k < bd) [bd, best] = [k, d];
  }
  return best;
}
function center() {
  const L = things();
  if (!L.length || F.n) return null;
  const x = L.reduce((a, d) => a + d.x, 0) / L.length;
  const y = L.reduce((a, d) => a + d.y, 0) / L.length;
  return inside({ x, y }, 0.1);
}

// ─── ciclo ───
export function initFirstRun(G, root) {
  F.G = G;
  const el = (F.el = document.createElement('div'));
  el.className = 'fr';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<div class="fr__card"><i class="fr__ico"></i><div class="fr__txt"><b></b><p></p></div></div>
    <div class="fr__foot"><span class="fr__dots">${LESSONS.map(() => '<i></i>').join('')}</span><span class="fr__hint mono"></span><button type="button" class="fr__skip mono"></button></div>`;
  root.append(el);
  el.querySelector('.fr__skip').addEventListener('click', () => teaching() && go());
  const now = () => teaching() && F.st === 'do';
  on('absorb', (e) => { if (now() && F.i === 1 && e.d?.frId === F.uid) F.n++; });
  on('pulse', (e) => { if (now() && F.i === 2 && e.hits >= 5) F.n++; });
  on('ability', () => { if (now() && F.i === 5) F.n++; });
  on('hit', (e) => {
    if (!now() || !LESSONS[F.i].miss) return;
    F.note = e.planet ? 'fr.miss.planet' : 'fr.miss.ship';
    LESSONS[F.i].miss();
  });
  on('lang', () => { F.key = ''; });
  // Un toque en cualquier parte (o una tecla) cierra lo que solo hay que leer. Ese toque no
  // mueve la nave ni dispara
  const close = (e) => {
    if (!waiting() || G.phase !== 'playing' || e.target.closest?.('[data-action], .fr__skip')) return;
    e.stopPropagation();
    e.preventDefault();
    if (F.t < GUARD) return;
    if (F.news) {
      const { done } = F.news;
      F.news = null;
      G.told = false;
      G.tut = null;
      render(null);
      done?.();
    } else finish();
  };
  addEventListener('pointerdown', close, true);
  addEventListener('keydown', close, true);
}
const teaching = () => F.i >= 0 && F.i < LESSONS.length;
const waiting = () => !!F.news || F.st === 'go';
export const lessonOn = () => F.i >= 0;

export function startFirstRun() {
  F.i = -1;
  F.k = 1;
  F.news = null;
  F.G.lesson = true;
  F.G.tut = { target: null, hold: false };
  document.body.classList.add('fr-on');
  begin(0);
}
export function stopFirstRun() {
  F.i = -1;
  F.st = '';
  F.news = null;
  F.k = 1;
  if (F.G) {
    if (F.G.lesson || F.G.told) F.G.tut = null;
    F.G.lesson = F.G.told = false;
  }
  document.body.classList.remove('fr-on', 'fr-pulse', 'fr-lives', 'fr-ability');
  render(null);
}
function begin(i) {
  if (i) away();
  F.i = i;
  F.st = 'do';
  F.uid++;
  F.t = F.n = F.wait = F.push = 0;
  F.note = '';
  F.near = false;
  tidy(true);
  const L = LESSONS[i];
  if (L.show) document.body.classList.add(`fr-${L.show}`);
  L.start();
}
// Fin de las lecciones: una última tarjeta, y a jugar
function go() {
  away();
  F.st = 'go';
  F.t = 0;
  F.G.tut.target = null;
  F.G.tut.hold = false;
  document.body.classList.add('fr-pulse', 'fr-lives', 'fr-ability');
}
function finish() {
  const { G } = F;
  F.uid++;
  tidy(true);
  G.score = 0; // la cuenta empieza ahora
  G.combo.n = G.combo.t = 0;
  G.combo.mult = 1;
  G.sat.energy = 1;
  G.sat.invuln = 1.5;
  stopFirstRun();
  F.done?.();
}
export const onLessonsDone = (fn) => { F.done = fn; };

// Aviso de algo nuevo en esta primera partida: detiene el mundo hasta que el jugador toca
export function pauseToTell(text, done, target = null) {
  F.news = { text, done };
  F.G.told = true;
  F.G.tut = target && { target };
  F.t = 0;
}

// Una vez por fotograma, antes de simular. Devuelve el ritmo del mundo (0 detenido … 1 normal)
export function tickFirstRun(raw) {
  const { G } = F;
  if (F.i < 0 && !F.news && F.k === 1) return 1;
  F.t += raw;
  let to = 1;
  if (F.news) {
    to = 0;
    G.sat.invuln = Math.max(G.sat.invuln, 0.4);
    render(null, F.news.text);
  } else if (F.st === 'go') {
    to = 0;
    render('fr.go');
  } else if (teaching()) to = lesson(raw);
  // se frena en 0,3 s y arranca casi al instante
  F.k = to < F.k ? Math.max(to, F.k - raw / 0.3) : Math.min(to, F.k + raw / 0.12);
  return F.k;
}
function lesson(raw) {
  const { G } = F;
  const L = LESSONS[F.i];
  const s = G.sat;
  tidy(false);
  s.energy = 1; // la carga siempre está lista: aquí no hay que administrarla
  if (F.st === 'ok') {
    G.tut.target = null;
    F.spot = null;
    render(L.ok ?? 'fr.ok');
    if (F.t > (L.okT ?? 0.9)) F.i + 1 < LESSONS.length ? begin(F.i + 1) : go();
    return 1;
  }
  G.tut.hold = !!L.hold;
  const spot = (F.spot = L.spot?.() ?? null);
  F.near = !!spot && Math.hypot(s.x - spot.x, s.y - spot.y) < (F.near ? 0.1 : 0.065);
  G.tut.target = L.target?.() ?? null;
  const still = !!L.frozen?.();
  if (L.tick(raw)) {
    F.st = 'ok';
    F.t = 0;
    F.near = false;
    emit('tutStep', { i: F.i });
    return 1;
  }
  if (still && spot) F.note = '';
  if (things().some(pushedOut) && L.miss) return L.slow ?? 1; // va de salida: que se vea, sin cambiar el texto
  const live = L.id === 'planet' && F.round && !F.near;
  render(F.note || (live ? 'fr.planet2' : `fr.${L.id}${F.near && L.ico === 'tap' ? '.near' : ''}`), '', still);
  return still ? 0 : (L.slow ?? 1) * (F.near && F.round ? 0.4 : 1); // ya en su sitio: margen para reaccionar
}

// ─── tarjeta ───
const touch = () => F.G.touch;
function say(key) {
  const k = touch() ? key : `${key}.pc`; // con ratón y teclado, su propio texto si lo hay
  const s = t(k);
  return s === k ? t(key) : s;
}
const HAND = '<path class="fr-hand" d="M20 34V14a4 4 0 0 1 8 0v13l1.5-1.6a3.6 3.6 0 0 1 5.6 1.4l.6 1a3.6 3.6 0 0 1 5 2.6l.4 1.6a3.4 3.4 0 0 1 4.4 3.4v7.200c0 8.200-5.400 13.400-13 13.400-6 0-9.400-2.200-12.200-6.800l-6.700-11a3.900 3.900 0 0 1 6.400-4.400z"/>';
const MOUSE = (b) => `<rect class="fr-mouse" x="18" y="9" width="28" height="44" rx="14"/><path class="fr-btn" d="${b ? 'M32 9h0a14 14 0 0 1 14 14v5H32z' : 'M32 9h0a14 14 0 0 0-14 14v5h14z'}"/><path class="fr-mouse" d="M32 9v19M18 28h28"/>`;
const ICON = {
  drag: () => (touch() ? `<g class="fr-a-drag">${HAND}</g><path class="fr-trail" d="M8 12h40"/>` : `<g class="fr-a-hold">${MOUSE(0)}</g>`),
  tap: () => (touch() ? `<circle class="fr-wave" cx="24" cy="13" r="9"/><g class="fr-a-tap">${HAND}</g>` : `<circle class="fr-wave" cx="39" cy="19" r="9"/><g class="fr-a-hold">${MOUSE(1)}</g>`),
  bolt: () => `<circle class="fr-wave" cx="32" cy="32" r="20"/><circle class="fr-mouse" cx="32" cy="32" r="22"/>${touch() ? '<path class="fr-btn" d="M35 14 20 36h10l-2 15 16-23H33z"/>' : '<text x="32" y="42" class="fr-key">E</text>'}`,
  ok: () => '<circle class="fr-mouse" cx="32" cy="32" r="22"/><path class="fr-check" d="m21 33 8 8 15-17"/>',
  play: () => '<circle class="fr-mouse" cx="32" cy="32" r="22"/><path class="fr-btn" d="M26 20v24l19-12z"/>',
  info: () => '<circle class="fr-mouse" cx="32" cy="32" r="22"/><path class="fr-check" d="M32 29v14M32 20v1"/>',
};
// Solo toca la página cuando cambia el texto
function render(key, text = '', still = false) {
  const { el } = F;
  if (!el) return;
  const id = key || text ? `${key}|${text}|${still}|${touch()}` : '';
  if (id === F.key) return;
  const fresh = id.split('|').slice(0, 2).join() !== F.key.split('|').slice(0, 2).join();
  F.key = id;
  el.hidden = !id;
  if (!id) return;
  const L = LESSONS[F.i];
  const ok = F.st === 'ok';
  const wait = waiting();
  const ico = text ? 'info' : F.st === 'go' ? 'play' : ok ? 'ok' : key.endsWith('.near') || L.ico !== 'tap' ? L.ico : 'drag';
  const q = (s) => el.querySelector(s);
  q('b').textContent = text || say(`${key}.t`);
  const d = text ? '' : say(`${key}.d`);
  q('p').textContent = d === `${key}.d` ? '' : d;
  q('p').hidden = !q('p').textContent;
  q('.fr__hint').textContent = wait ? say(F.st === 'go' ? 'fr.start' : 'fr.next') : still ? t('fr.still') : '';
  q('.fr__skip').textContent = t('fr.skip');
  q('.fr__skip').hidden = !teaching() || F.st === 'go' || !!text;
  q('.fr__dots').hidden = !teaching() || !!text;
  el.querySelectorAll('.fr__dots i').forEach((n, i) => (n.className = F.st === 'go' || i < F.i || (ok && i === F.i) ? 'is-done' : i === F.i ? 'is-now' : ''));
  el.dataset.kind = text ? 'news' : F.st === 'go' ? 'go' : ok ? 'ok' : key.startsWith('fr.miss') ? 'miss' : F.near ? 'near' : 'do';
  el.classList.toggle('is-wait', wait);
  if (!fresh) return;
  q('.fr__ico').innerHTML = `<svg viewBox="0 0 64 64">${ICON[ico]()}</svg>`;
  el.classList.remove('is-in');
  void el.offsetWidth;
  el.classList.add('is-in');
}

// ─── en el mundo ───
// La luz: un aro que gira y unos puntos que llevan de la nave hasta él. Verde: ya estás en tu sitio
const rings = baked(new Map());
function ringImg(col) {
  let c = rings.get(col);
  if (c) return c;
  c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 });
  const g = c.getContext('2d');
  g.setTransform(78, 0, 0, 78, 80, 80);
  g.globalAlpha = 0.55;
  g.drawImage(glowDot(col), -1, -1, 2, 2);
  g.globalAlpha = 1;
  g.lineCap = 'round';
  for (const [w, s] of [[0.1, 'rgba(3,7,18,.7)'], [0.05, col]]) {
    g.lineWidth = w;
    g.strokeStyle = s;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      g.moveTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72);
      g.arc(0, 0, 0.72, a, a + 0.62);
    }
    g.stroke();
  }
  rings.set(col, c);
  return c;
}
export function drawGuide(ctx, rt) {
  const p = F.spot;
  if (!teaching() || F.st !== 'do' || !p) return;
  const s = F.G.sat;
  const col = F.near ? '#4ade80' : '#fde047';
  const L = Math.hypot(p.x - s.x, p.y - s.y);
  const dot = glowDot(col);
  const n = Math.min(9, Math.floor((L - 0.06) / 0.045));
  for (let i = 0; i < n; i++) {
    const u = (0.045 + ((i + ((rt * 1.4) % 1)) * 0.045)) / L;
    const z = 0.011 * F.G.ES;
    ctx.globalAlpha = 0.9 * Math.min(1, (i + 1) / 2, (n - i) / 2);
    ctx.drawImage(dot, s.x + (p.x - s.x) * u - z, s.y + (p.y - s.y) * u - z, z * 2, z * 2);
  }
  const h = 0.055 * F.G.ES * (1 + 0.07 * Math.sin(rt * 5));
  const M = ctx.getTransform();
  ctx.globalAlpha = 1;
  ctx.translate(p.x, p.y);
  if (F.near && LESSONS[F.i].ico === 'tap') { // hasta dónde llega el pulso
    const k = (rt * 1.1) % 1;
    const r = reach() * k * 1.35;
    ctx.globalAlpha = 0.6 * (1 - k);
    ctx.drawImage(ringImg(col), -r, -r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  ctx.rotate(rt * 0.9);
  ctx.drawImage(ringImg(col), -h, -h, h * 2, h * 2);
  ctx.setTransform(M);
}
