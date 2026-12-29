// PRIMERA PARTIDA GUIADA — se juega desde el primer toque.
//
// La primera vez que alguien abre el juego no pasa por el manual ni por el menú: entra
// directo a una partida Normal. Aquí, unos avisos cortos aparecen SOLO cuando hacen falta
// (y una sola vez cada uno): moverse, el pulso junto al grupo de chatarra y la habilidad
// lista. No para el juego ni bloquea nada.
//
// El «¡wow!» del principio: al empezar esa primera partida aparece un grupo apretado de
// chatarra cerca de la nave. Un pulso junto a él desata una reacción en cadena grande en
// los primeros segundos (es lo que hace especial al juego: todo choca con todo).
//
// Lo demás se cuenta la primera vez que pasa, en cualquier partida (NEWS): peligros, combo y
// multiplicador, anillo que se llena, carga y mejoras a la manera de su nave, La Maraña…
//
// El tutorial interactivo completo (7 pasos) sigue disponible en «Cómo jugar».
import { BALANCE as B } from '../config/balance.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { spawn, pickOf } from './entities.js';
import { cargoFill } from './cargo.js';
import { threatsNear } from './hazardfx.js';
import { radioOn } from '../ui/radio.js';

const GEO = B.geo;
const C = { G: null, grace: false, urgT: 0, on: false, step: -1, t: 0, shown: 0, el: null, start: null, done: new Set(), save: null, persist: null, newsT: 0, news: null, life: 6, chainT: Infinity, outT: 0, gap: 0 };

// CELULAR: cada aviso dura lo que se tarda en leerlo (por caracteres, vale también para
// japonés) y no más: 2,6 s los cortos, 5,5 s los largos. En PC se mantienen los tiempos de
// siempre (max de cada paso, 6 s las novedades).
const readTime = (txt) => Math.min(5.5, Math.max(2.6, 1.4 + txt.length * 0.042));

// NOVEDADES: cada mecánica nueva se presenta UNA vez en la vida del jugador, en el momento
// en que aparece por primera vez (en cualquier partida). Así nada llega todo de golpe.
const ring = (pred) => C.G.debris.some((d) => !d.dead && d.state === 'orbit' && pred(d));
// Segundos hasta que un meteoro (trayectoria balística) choque con el planeta, o Infinity
function toPlanet(d) {
  if (!d.ballistic) return Infinity;
  const R = C.G.planetR ?? GEO.planetR;
  const v = Math.hypot(d.vx, d.vy) || 1;
  const b = (d.x * d.vx + d.y * d.vy) / v;
  const disc = b * b - (d.x * d.x + d.y * d.y - R * R);
  return b > 0 || disc < 0 ? Infinity : (-b - Math.sqrt(disc)) / v;
}
// urgent: se muestra en cuanto pasa, aunque haya otro aviso en pantalla (lo reemplaza)
// en la primera partida, el combo y la carga esperan a que se sepa usar el pulso
const able = () => !C.on || C.done.has('pulse');
const NEWS = [
  // lo que más vidas cuesta al empezar: meteoros que van al planeta. Se avisa a tiempo de
  // desviarlo (impacto en < 3,5 s) y, si golpea en la primera partida, se explica sin costar vida
  { id: 'planet', urgent: true, when: () => C.G.debris.some((d) => !d.dead && d.type.hazard && toPlanet(d) < 3.5) },
  { id: 'planetHit', urgent: true, when: () => C.grace },
  // los dos modos con reglas propias: qué cambia, la primera vez que se juegan
  { id: 'kessler', when: () => C.G.mode === 'kessler' && C.G.t > 1.5 },
  { id: 'hunt', when: () => C.G.mode === 'hunt' && C.G.wave.bosses > 0 && !C.G.tangle },
  // el anillo se llena: antes de que cueste una vida (Kessler ya lo explica a su manera)
  { id: 'sat', urgent: true, when: () => C.G.saturation > 0.6 && C.G.mode !== 'kessler' },
  // el primer multiplicador: qué es el número pequeño de la placa del combo
  { id: 'mult', when: () => C.G.combo.mult > 1 && able() },
  { id: 'pu', when: () => ring((d) => d.type.pu) },
  { id: 'oddity', when: () => ring((d) => d.type.cat === 'oddity') },
  { id: 'special', when: () => ring((d) => d.special) },
  { id: 'toxic', when: () => ring((d) => d.type.group === 'toxic') },
  { id: 'hulk', when: () => ring((d) => d.type.id === 'hulk') },
  { id: 'core', when: () => ring((d) => d.type.fuse) },
  { id: 'chain', when: () => C.G.t >= C.chainT && C.G.t - C.chainT < 5 },
  // cómo se vence: en cuanto termina de formarse
  { id: 'tangle', when: () => C.G.tangle?.form >= 1 },
  { id: 'boss', when: () => C.G.wave?.boss && !C.G.wave.tangle && C.G.wave.phase === 'calm' },
  { id: 'cargo', when: () => cargoFill() >= 0.5 && able() },
  // trozos, púas o gotas que vienen hacia la nave: el pulso los desvía
  { id: 'deflect', when: () => threatsNear(C.G.sat, 0.24) },
];

// Solo lo que no se descubre solo: moverse, el pulso (el «¡wow!» de la cadena) y la
// habilidad. Recoger pasa sin explicarlo, y los peligros ya los presenta su tarjeta de
// novedad (NEWS) la primera vez que aparecen.
// Orden y condición de cada aviso. show: cuándo aparece · done: cuándo se da por aprendido
const STEPS = [
  { id: 'move', show: () => C.t > 0.6, max: 7 },
  { id: 'pulse', show: () => C.done.has('move'), max: 14 },
  { id: 'ability', show: () => C.ready, max: 8 },
];

export function initCoach(G, root, save, persist) {
  C.G = G;
  C.save = save;
  C.persist = persist;
  C.el = root.querySelector('[data-coach]');
  // quien ya lleva partidas sabe esto: no se le explica ahora
  if (save.stats.games > 3) for (const id of ['sat', 'mult']) if (!save.seen.includes(id)) save.seen.push(id);
  on('pulse', (e) => e.hits > 0 && learn('pulse'));
  on('surgeReady', () => { C.ready = true; });
  on('ability', () => learn('ability'));
  on('gameover', stopCoach);
  on('carom', () => { if (!C.G.modeCfg?.tutorial) C.chainT = C.G.t; });
  on('planetGrace', () => { C.grace = true; });
}

function learn(id) {
  if (!C.on) return;
  C.done.add(id);
  if (STEPS[C.step]?.id === id) hide();
}

// El grupo de chatarra del «¡wow!»: apretado, por delante de la nave y al alcance de un
// pulso desde muy cerca, para que lo expulsado choque con el resto y salga en cadena
const CLUMP = 16;
function clump() {
  const G = C.G;
  const a0 = Math.atan2(G.sat.y, G.sat.x) + 0.42;
  const rin = G.ringIn ?? GEO.ringIn;
  for (let i = 0; i < CLUMP; i++) {
    const d = spawn(G, pickOf(G, 'collect'), true, true);
    if (!d) continue;
    const a = a0 + (Math.random() - 0.5) * 0.22;
    const r = rin * 1.2 + Math.random() * (GEO.ringOut * 0.88 - rin * 1.2);
    const v = B.orbit.speed * Math.sqrt(GEO.ringIn / r);
    d.x = Math.cos(a) * r;
    d.y = Math.sin(a) * r;
    d.vx = -Math.sin(a) * v;
    d.vy = Math.cos(a) * v;
    d.state = 'orbit';
    d.gift = true; // no cuenta para la saturación (orbital.js)
  }
}

export function startCoach() {
  const G = C.G;
  C.on = true;
  C.grace = false;
  C.step = -1;
  C.t = 0;
  C.ready = false;
  C.done.clear();
  C.start = { x: G.sat.x, y: G.sat.y };
  clump();
}

export function stopCoach() {
  C.on = false;
  hide();
}

function put(txt) {
  clearTimeout(C.outT);
  C.el.querySelector('[data-coach-text]').textContent = txt;
  C.el.hidden = false;
  C.el.classList.remove('is-on', 'is-out');
  void C.el.offsetWidth;
  C.el.classList.add('is-on');
}

function card(key) {
  const txt = t(key, { g: t(`pw.${C.G.skin.model}`) }); // {g}: lo que su nave suma a las mejoras
  C.life = C.G.touch ? readTime(txt) : Math.max(6, readTime(txt) + 1);
  put(txt);
}

function show(i) {
  C.step = i;
  C.shown = 0;
  const id = STEPS[i].id;
  const touch = C.G.touch;
  const key = touch && t(`coach.${id}.touch`) !== `coach.${id}.touch` ? `coach.${id}.touch` : `coach.${id}`;
  const txt = t(key);
  C.el.dataset.step = id;
  C.life = touch ? Math.min(STEPS[i].max, readTime(txt)) : STEPS[i].max;
  put(txt);
}

function hide() {
  if (!C.el) return;
  if (!C.el.hidden && C.el.classList.contains('is-on')) {
    // salida suave (0,3 s) en vez de cortarse de golpe
    C.el.classList.remove('is-on');
    C.el.classList.add('is-out');
    clearTimeout(C.outT);
    C.outT = setTimeout(() => { C.el.hidden = true; C.el.classList.remove('is-out'); }, 300);
  }
  // pausa con la pantalla libre antes del siguiente aviso (sin encadenarlos). En la primera
  // partida, más larga: un texto a la vez y tiempo para jugar entre uno y otro
  C.gap = C.G?.firstRun ? 4 : C.G?.touch ? 0.9 : 0;
  if (C.step >= 0) C.done.add(STEPS[C.step].id);
  C.step = -1;
  C.news = null;
}

function showNews(n) {
  C.save.seen.push(n.id);
  C.persist();
  // un aviso urgente reemplaza al paso de la guía en pantalla (ese paso vuelve después)
  C.step = -1;
  C.news = n.id;
  C.shown = 0;
  C.el.dataset.step = `news-${n.id}`;
  card(`news.${n.id}`);
}

// Novedades (cualquier partida salvo el tutorial): una tarjeta a la vez, 6 s
function tickNews(dt) {
  // urgentes: se revisan cada 0,25 s aunque haya otro aviso
  if ((C.urgT -= dt) <= 0) {
    C.urgT = 0.25;
    const seen = C.save.seen;
    const n = NEWS.find((x) => x.urgent && x.id !== C.news && !seen.includes(x.id) && x.when());
    if (n) {
      if (n.id === 'planetHit') {
        C.grace = false;
        if (!seen.includes('planet')) seen.push('planet'); // ya lo explica este
      }
      return showNews(n);
    }
  }
  if (C.news) {
    if ((C.shown += dt) > C.life) hide();
    return;
  }
  if (C.step >= 0 || C.gap > 0 || radioOn() || (C.newsT -= dt) > 0) return;
  C.newsT = 0.5;
  const seen = C.save.seen;
  for (const n of NEWS) {
    if (n.urgent || seen.includes(n.id) || !n.when()) continue;
    return showNews(n);
  }
}

export function tickCoach(dt) {
  if (C.G.phase !== 'playing' || C.G.modeCfg?.tutorial) return;
  if (C.gap > 0) C.gap -= dt;
  tickNews(dt);
  if (!C.on || C.news) return;
  C.t += dt;
  const s = C.G.sat;
  if (!C.done.has('move') && Math.hypot(s.x - C.start.x, s.y - C.start.y) > 0.12) learn('move');
  if (C.step >= 0) {
    C.shown += dt;
    if (C.shown > C.life) hide();
    return;
  }
  if (C.gap > 0 || radioOn()) return;
  for (let i = 0; i < STEPS.length; i++) {
    if (!C.done.has(STEPS[i].id) && STEPS[i].show()) return show(i);
  }
  if (C.done.size >= STEPS.length) C.on = false; // todo aprendido
}
