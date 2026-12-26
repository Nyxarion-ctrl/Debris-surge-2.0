// METAS EN EL INFORME FINAL — hacia dónde avanza el jugador, al terminar cada partida.
//
// Tres barras en el informe: la próxima nave (la que tiene más avance), el próximo rango y
// la misión más cercana (o «lista para reclamar» si ya está hecha). Cada barra se llena
// desde donde estaba al empezar la partida hasta donde quedó (snapGoals guarda el punto de
// partida), así el jugador ve lo que sumó en esa partida.
// Solo HTML y CSS (una transición por barra): no dibuja nada en el lienzo.
import { t, getLang } from '../core/i18n.js';
import { SKINS, isUnlocked, reqValue } from '../config/skins.js';
import { rankOf } from '../config/missions.js';
import { missionList } from '../game/missions.js';
import { modeOpen } from '../config/unlocks.js';

const num = (n) => Math.round(n).toLocaleString();
const lang = (o) => o[getLang()] ?? o.en;
let snap = null;

// Avance de cada nave bloqueada: media de sus condiciones y la condición más atrasada
function shipsOf(save) {
  const out = [];
  for (const sk of SKINS) {
    if (!sk.req || isUnlocked(sk, save)) continue;
    const parts = sk.req.map((r) => ({ r, v: reqValue(r.kind, save), k: Math.min(1, reqValue(r.kind, save) / r.n) }));
    out.push({ sk, p: parts.reduce((a, x) => a + x.k, 0) / parts.length, low: parts.reduce((a, x) => (x.k < a.k ? x : a)) });
  }
  return out;
}
// Modo que hay que tener abierto para avanzar en cada tipo de requisito
const NEEDS = { blitz: 'blitz', chain: 'chain', caosWave: 'caos', dailyDays: 'daily' };
const reachable = (sk, save) => sk.req.every((r) => r.kind !== 'skins' && (!NEEDS[r.kind] || modeOpen(NEEDS[r.kind], save)));
// La próxima nave: entre las 3 primeras del hangar que ya se pueden conseguir, la de más
// avance (nunca una que pida un modo aún cerrado)
export function nextShip(save) {
  const all = shipsOf(save);
  const near = all.filter((x) => reachable(x.sk, save)).slice(0, 3);
  let best = null;
  for (const x of near.length ? near : all) if (!best || x.p > best.p) best = x;
  if (!best) return null;
  const { r, v } = best.low;
  return {
    id: `ship:${best.sk.id}`, kind: 'ship', p: best.p,
    title: t('goal.ship', { name: best.sk.name }),
    sub: `${num(Math.min(v, r.n))}/${num(r.n)} · ${t(`req.${r.kind}`, { n: num(r.n) })}`,
  };
}

function nextRank(save) {
  const R = rankOf(save.mis.xp);
  if (!R.next) return null;
  return {
    id: `rank:${R.i}`, kind: 'rank', p: R.p, col: R.next.col,
    title: t('goal.rank', { name: lang(R.next.n) }),
    sub: `${num(save.mis.xp - R.cur.xp)}/${num(R.next.xp - R.cur.xp)} XP`,
  };
}

const openMissions = () => { const { daily, weekly } = missionList(); return [...daily, ...weekly].filter((m) => !m.claimed); };
const misId = (m) => `mis:${m.key}:${m.t.id}`;
// Misión: primero una ya cumplida sin reclamar; si no, la de más avance
function nextMission() {
  const all = openMissions();
  const ready = all.find((m) => m.done);
  const m = ready ?? all.filter((x) => !x.done).sort((a, b) => b.value / b.goal - a.value / a.goal)[0];
  if (!m) return null;
  return {
    id: misId(m), kind: 'mission', p: m.value / m.goal, ready: !!ready,
    title: ready ? t('goal.claim') : t(m.kind === 'week' ? 'goal.week' : 'goal.day'),
    sub: `${num(m.value)}/${num(m.goal)} · ${lang(m.t.d).replace('{n}', num(m.goal))}`,
  };
}

const goalsOf = (save) => [nextShip(save), nextRank(save), nextMission()].filter(Boolean);

// Al empezar cada partida: de dónde parte cada barra. Se guardan todas las naves y misiones
// (no solo la que se muestra), porque la meta mostrada puede cambiar durante la partida.
export function snapGoals(save) {
  snap = { rank: nextRank(save) };
  for (const x of shipsOf(save)) snap[`ship:${x.sk.id}`] = x.p;
  for (const m of openMissions()) snap[misId(m)] = m.value / m.goal;
}

const ICON = { ship: 'i-hangar', rank: 'i-rank', mission: 'i-target' };
export function renderGoals(el, save) {
  const list = goalsOf(save);
  el.hidden = !list.length;
  if (!list.length) return;
  el.innerHTML = `<p class="over__goals-k mono">${t('goal.kicker')}</p>` + list.map((g) => {
    // cada meta parte de donde estaba al empezar; si subió de rango, el nuevo parte de 0
    const was = g.kind === 'rank' ? (snap?.rank?.id === g.id ? snap.rank.p : snap ? 0 : g.p) : snap?.[g.id] ?? g.p;
    const from = Math.min(g.p, was);
    const gain = g.p - from > 0.004;
    return `<div class="goal goal--${g.kind}${g.ready ? ' is-ready' : ''}" style="--from:${from.toFixed(4)};--to:${g.p.toFixed(4)}${g.col ? `;--gc:${g.col}` : ''}">
      <svg class="i goal__i"><use href="#${ICON[g.kind]}"/></svg>
      <div class="goal__txt"><b>${g.title}</b><small class="mono">${g.sub}</small></div>
      <span class="goal__pct mono">${Math.floor(g.p * 100)}%${gain ? `<em>+${Math.max(1, Math.round((g.p - from) * 100))}</em>` : ''}</span>
      <i class="goal__bar"><i class="goal__was"></i><i class="goal__now"></i></i>
    </div>`;
  }).join('');
  // la parte ganada en esta partida se llena un instante después de aparecer el informe
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-on')));
}
export const resetGoals = (el) => el.classList.remove('is-on');
