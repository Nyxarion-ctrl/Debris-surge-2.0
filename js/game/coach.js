// NOVEDADES — cada cosa nueva se cuenta la primera vez que pasa, en cualquier partida, y una sola
// vez en la vida del jugador: peligros, multiplicador, anillo que se llena, carga, La Maraña…
//
// Lo básico (mover, recoger, pulso, proteger, habilidad) lo enseñan las lecciones con las que
// empieza la primera partida (firstRun.js). En lo que queda de ESA partida, cada novedad detiene el
// mundo hasta que el jugador toca; en las demás sale arriba unos segundos, sin parar el juego.
//
// La Academia (game/tutorial.js) sigue disponible en «Cómo jugar».
import { BALANCE as B } from '../config/balance.js';
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';
import { cargoFill } from './cargo.js';
import { threatsNear } from './hazardfx.js';
import { lessonOn, onLessonsDone, pauseToTell } from './firstRun.js';
import { radioOn } from '../ui/radio.js';

const GEO = B.geo;
const C = { G: null, grace: false, urgT: 0, shown: 0, el: null, save: null, persist: null, newsT: 0, news: null, life: 6, chainT: Infinity, outT: 0, gap: 0, what: null, hurtT: -99 };

// CELULAR: cada aviso dura lo que se tarda en leerlo (por caracteres, vale también para
// japonés) y no más: 2,6 s los cortos, 5,5 s los largos. En PC se mantienen los tiempos de
// siempre (6 s).
const readTime = (txt) => Math.min(5.5, Math.max(2.6, 1.4 + txt.length * 0.042));

// NOVEDADES: cada mecánica nueva se presenta UNA vez en la vida del jugador, en el momento
// en que aparece por primera vez (en cualquier partida). Así nada llega todo de golpe.
const ring = (pred) => !!(C.what = C.G.debris.find((d) => !d.dead && d.state === 'orbit' && pred(d)));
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
const NEWS = [
  // lo que más vidas cuesta al empezar: meteoros que van al planeta. Se avisa a tiempo de
  // desviarlo (impacto en < 3,5 s) y, si golpea en la primera partida, se explica sin costar vida
  { id: 'planet', urgent: true, when: () => C.G.debris.some((d) => !d.dead && d.type.hazard && toPlanet(d) < 3.5) },
  // (si otro golpe acaba de quitar una vida, el aviso lo aclara: si no, «no costó vida» parece mentira)
  { id: 'planetHit', urgent: true, when: () => C.grace, key: () => (C.G.t - C.hurtT < 5 ? 'news.planetHit2' : 'news.planetHit') },
  // los dos modos con reglas propias: qué cambia, la primera vez que se juegan
  { id: 'kessler', when: () => C.G.mode === 'kessler' && C.G.t > 1.5 },
  { id: 'hunt', when: () => C.G.mode === 'hunt' && C.G.wave.bosses > 0 && !C.G.tangle },
  // el anillo se llena: antes de que cueste una vida (Kessler ya lo explica a su manera)
  { id: 'sat', urgent: true, when: () => C.G.saturation > 0.6 && C.G.mode !== 'kessler' },
  // el primer multiplicador: qué es el número pequeño de la placa del combo
  { id: 'mult', when: () => C.G.combo.mult > 1 },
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
  { id: 'cargo', when: () => cargoFill() >= 0.5 },
  // trozos, púas o gotas que vienen hacia la nave: el pulso los desvía
  { id: 'deflect', when: () => threatsNear(C.G.sat, 0.24) },
];

export function initCoach(G, root, save, persist) {
  C.G = G;
  C.save = save;
  C.persist = persist;
  C.el = root.querySelector('[data-coach]');
  // quien ya lleva partidas sabe esto: no se le explica ahora
  if (save.stats.games > 3) for (const id of ['sat', 'mult']) if (!save.seen.includes(id)) save.seen.push(id);
  on('gameover', hide);
  on('carom', () => { if (!C.G.modeCfg?.tutorial) C.chainT = C.G.t; });
  on('planetGrace', () => { C.grace = true; });
  on('hit', () => { C.hurtT = C.G.t; }); // cualquier golpe que sí quitó una vida
  // lo que ya enseñaron las lecciones no se repite
  onLessonsDone(() => {
    for (const id of ['planet', 'toxic', 'chain']) if (!save.seen.includes(id)) save.seen.push(id);
    persist();
    C.gap = CALM;
  });
}
const AIM = ['pu', 'oddity', 'special', 'hulk', 'core']; // novedades que señalan la pieza de la que hablan
const CALM = 9; // s de juego seguido, como poco, entre una novedad y otra en la primera partida

export function startCoach() {
  C.hurtT = -99;
  C.grace = false;
  C.gap = 0;
  C.news = null;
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

function hide() {
  if (!C.el) return;
  if (!C.el.hidden && C.el.classList.contains('is-on')) {
    // salida suave (0,3 s) en vez de cortarse de golpe
    C.el.classList.remove('is-on');
    C.el.classList.add('is-out');
    clearTimeout(C.outT);
    C.outT = setTimeout(() => { C.el.hidden = true; C.el.classList.remove('is-out'); }, 300);
  }
  // pausa con la pantalla libre antes del siguiente aviso (sin encadenarlos)
  C.gap = C.G?.firstRun ? CALM : C.G?.touch ? 0.9 : 0;
  C.news = null;
}

function showNews(n) {
  C.save.seen.push(n.id);
  C.persist();
  C.news = n.id;
  C.shown = 0;
  if (C.G.firstRun) { // sin prisa: el mundo espera
    C.life = Infinity;
    return pauseToTell(t(n.key?.() ?? `news.${n.id}`, { g: t(`pw.${C.G.skin.model}`) }), hide, AIM.includes(n.id) ? C.what : null);
  }
  C.el.dataset.step = `news-${n.id}`;
  card(`news.${n.id}`);
}

// Novedades (cualquier partida salvo el tutorial): una tarjeta a la vez, 6 s
function tickNews(dt) {
  // urgentes: se revisan cada 0,25 s aunque haya otro aviso
  if ((C.urgT -= dt) <= 0) {
    C.urgT = 0.25;
    const seen = C.save.seen;
    const n = NEWS.find((x) => x.urgent && x.id !== C.news && !seen.includes(x.id) && x.when() && !(C.G.firstRun && C.gap > 0 && x.id !== 'planetHit'));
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
  if (C.gap > 0 || radioOn() || (C.newsT -= dt) > 0) return;
  C.newsT = 0.5;
  const seen = C.save.seen;
  for (const n of NEWS) {
    if (n.urgent || seen.includes(n.id) || !n.when()) continue;
    return showNews(n);
  }
}

export function tickCoach(dt) {
  if (C.G.phase !== 'playing' || C.G.modeCfg?.tutorial || lessonOn()) return;
  if (C.gap > 0) C.gap -= dt;
  tickNews(dt);
}
