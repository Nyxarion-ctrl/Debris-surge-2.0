// PARTE DEL DÍA: qué hay hoy para el jugador. Una franja en el menú (racha y misiones) que
// abre la tarjeta con la racha y su premio, la Señal de hoy, las 3 misiones y la próxima nave.
// Se abre sola una vez al día, desde la 1.ª partida jugada, mientras haya premio por recoger.
// Solo HTML y CSS.
import { t, getLang } from '../core/i18n.js';
import { giftReady, giftDay, giftsOf, claimGift, canSpend, extra, dayKey, graceReady, hasStreakTrail, streakTrail } from '../game/economy.js';
import { missionList } from '../game/missions.js';
import { dailySignal } from '../game/daily.js';
import { goalsOf } from '../config/signalRanks.js';
import { nextText } from './signal.js';
import { getSkin } from '../config/skins.js';
import { modeOpen } from '../config/unlocks.js';
import { touchStreak } from './profile.js';
import { nextShip } from './goals.js';
import { scrapTag } from './workshop.js';

const num = (n) => Math.round(n).toLocaleString();

export function createDayBrief({ getSave, persist, go, play, sound, setTrail }) {
  const strip = document.querySelector('[data-day-strip]');
  const tut = document.querySelector('[data-menu-tut]');
  const el = document.querySelector('[data-day]');
  let auto = false; // ya se abrió sola en esta visita
  let back = null; // foco anterior
  let shown = ''; // día de la tarjeta abierta
  let won = ''; // estela recién ganada

  function renderStrip() {
    const save = getSave();
    const on = save.stats.games > 0;
    strip.hidden = !on;
    tut.hidden = on; // el tutorial sigue en «Cómo jugar»
    if (!on) return;
    const { daily } = missionList();
    const ready = giftReady(save);
    strip.classList.toggle('is-ready', ready);
    strip.innerHTML = `<svg class="i"><use href="#i-flame"/></svg><b>${t('day.title')}</b>
      <small>${ready ? t('day.gift') : t('day.strip', { s: save.pilot.streak || 1, m: daily.filter((m) => m.done).length })}</small>${scrapTag(save.scrap)}`;
    const hb = document.querySelector('[data-shop-badge]');
    if (hb) hb.hidden = !canSpend(save);
  }

  function render() {
    const save = getSave();
    const L = getLang();
    const { daily } = missionList();
    const ready = giftReady(save);
    const today = giftDay(save);
    const gifts = giftsOf(save).map((g) => extra(save, g)); // con «Bodega ampliada»
    const star = !hasStreakTrail(save); // la primera semana completa regala una estela
    const name = t(`trail.${streakTrail.id}`);
    shown = dayKey();
    const sig = dailySignal();
    const sigOpen = modeOpen('daily', save);
    const best = save.daily.key === sig.key ? save.daily.best : 0;
    const ship = nextShip(save);
    el.innerHTML = `<div class="day__card" role="dialog" aria-modal="true" aria-labelledby="day-title">
      <header class="day__head"><div><span class="label mono">O.R.B.I.T. · ${t('day.kicker')}</span><h2 id="day-title">${t('day.title')}</h2></div>
        ${scrapTag(save.scrap, 'scrap--big')}<button class="icon-btn" data-day-close aria-label="${t('common.back')}"><svg viewBox="0 0 24 24" class="i day__x"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></header>
      <section class="day__sec">
        <p class="day__h"><b>${t('day.streak', { n: save.pilot.streak || 1 })}</b><small>${ready ? (star ? t('day.star', { name }) : t('day.streakD')) : t('day.tomorrow', { n: today === 6 ? extra(save, giftsOf({ pilot: { streak: 8 } })[0]) : gifts[today + 1] })}</small></p>
        <ol class="day__week">${gifts.map((g, i) => {
    const st = i < today || (i === today && !ready) ? 'got' : i === today ? 'now' : '';
    return `<li class="${st}${i === 6 && (star || won) ? ' is-star' : ''}" ${i === 6 ? `style="--ta:${streakTrail.a};--tb:${streakTrail.b}"` : ''}><i>${st === 'got' ? '<svg class="i"><use href="#i-check"/></svg>' : i + 1}</i><small class="mono">${g}</small></li>`;
  }).join('')}</ol>
        ${ready ? `<button class="btn btn--primary day__claim" data-day-claim>${t('day.claim')} ${scrapTag(gifts[today])}</button>` : ''}
        ${won ? `<p class="day__won"><b>${t('day.won', { name })}</b><button class="btn btn--ghost" data-day-trail>${t('ws.use')}</button></p>` : `<p class="day__grace mono">${t(save.pilot.grace === shown ? 'day.graceNow' : graceReady(save) ? 'day.graceOk' : 'day.graceUsed')}</p>`}
      </section>
      <section class="day__sec">
        <p class="day__h"><b>${t('mis.daily')}</b><button class="day__link mono" data-day-go="missions">${t('day.see')}</button></p>
        <ul class="day__mis">${daily.map((m) => `<li class="${m.claimed ? 'is-ok' : m.done ? 'is-done' : ''}" style="--p:${(m.value / m.goal).toFixed(3)}">
          <span>${(m.t.d[L] ?? m.t.d.en).replace('{n}', num(m.goal))}</span><small class="mono">${m.claimed ? '✓' : `${num(m.value)}/${num(m.goal)}`}</small><i></i></li>`).join('')}</ul>
      </section>
      ${sigOpen ? `<section class="day__sec day__row"><span class="day__ico" style="--c:#a78bfa"><svg class="i"><use href="#i-signal"/></svg></span>
        <p><b>${t('mode.daily')} #${sig.n}</b><small>${getSkin(sig.ship).name} · ${t(`daily.${sig.anomaly.id}`)} · ${best ? nextText(best, goalsOf(sig)) : `${sig.hoursLeft} h`}</small></p>
        <button class="btn btn--ghost" data-day-play="daily">${t('menu.play')}</button></section>` : ''}
      ${ship ? `<section class="day__sec day__row day__ship" style="--p:${ship.p.toFixed(3)}"><span class="day__ico" style="--c:var(--accent)"><svg class="i"><use href="#i-hangar"/></svg></span>
        <p><b>${ship.title}</b><small>${ship.sub}</small><i class="day__bar"></i></p>
        <button class="btn btn--ghost" data-day-go="hangar">${t('menu.hangar')}</button></section>` : ''}
      <button class="day__shop mono${canSpend(save) ? ' is-ready' : ''}" data-day-go="workshop"><svg class="i"><use href="#i-gear"/></svg>${t(canSpend(save) ? 'day.shopReady' : 'day.shop')}</button>
    </div>`;
  }

  function open() {
    touchStreak(getSave()); // si el juego quedó abierto de un día para otro
    back = document.activeElement;
    render();
    el.hidden = false;
    el.querySelector('[data-day-claim], [data-day-close]')?.focus({ preventScroll: true });
  }
  function close() {
    el.hidden = true;
    won = '';
    el.innerHTML = '';
    renderStrip();
    back?.focus?.({ preventScroll: true });
  }

  strip.addEventListener('click', open);
  el.addEventListener('click', (e) => {
    if (e.target === el) return close();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.dayClose !== undefined) close();
    else if (b.dataset.dayClaim !== undefined) {
      const r = claimGift(getSave(), shown);
      if (!r) return;
      won = r.trail;
      if (shown !== dayKey()) touchStreak(getSave()); // pasó la medianoche: el de hoy sigue por recoger
      persist();
      sound?.();
      render();
      el.querySelector('.day__card').classList.add('is-claimed');
      el.querySelector('[data-day-trail], [data-day-claim], [data-day-close]').focus({ preventScroll: true });
    } else if (b.dataset.dayTrail !== undefined) {
      setTrail(won);
      persist();
      sound?.();
      b.disabled = true;
      b.textContent = t('ws.on');
    } else if (b.dataset.dayGo) {
      close();
      go(b.dataset.dayGo);
    } else if (b.dataset.dayPlay) {
      close();
      play(b.dataset.dayPlay);
    }
  });

  return {
    refresh: renderStrip,
    close,
    get isOpen() { return !el.hidden; },
    // al entrar al menú: una vez por visita, si hay premio del día
    menu(quiet) {
      touchStreak(getSave());
      renderStrip();
      if (auto || quiet || !giftReady(getSave())) return;
      auto = true;
      open();
    },
  };
}
