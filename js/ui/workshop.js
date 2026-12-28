// TALLER: se abre desde el hangar, el parte del día o el informe. Mejoras permanentes
// pequeñas y estelas, a cambio de chatarra (config/economy.js · game/economy.js).
// Solo HTML y CSS: no dibuja nada en el lienzo.
import { t, getLang } from '../core/i18n.js';
import { SHOP, SHOP_COST, TRAILS, FINISH_SHOP, PULSES } from '../config/economy.js';
import { RANKS } from '../config/missions.js';
import { shopLevel, nextCost, buyLevel, buyTrail, modLevel, modCost, modOpen, buyModule, buyFinish, buyPulse, trialCost } from '../game/economy.js';
import { MODULES, MOD_COST, MOD_RUNS } from '../config/modules.js';
import { SKINS, isUnlocked, getSkin, finishOf, withFinish, ownsFinish } from '../config/skins.js';
import { drawPreview } from './hangar.js';

const num = (n) => Math.round(n).toLocaleString();
export const scrapTag = (n, cls = '') => `<span class="scrap mono ${cls}"><svg class="i"><use href="#i-scrap"/></svg>${num(n)}</span>`;

export function createWorkshop(root, { getSave, persist, setTrail, setPulse, setFinish, trial, sound }) {
  const body = root.querySelector('[data-ws="body"]');
  const chip = root.querySelector('[data-ws="chip"]');
  let ship = ''; // nave cuyos acabados se ven
  let tab = 'ups'; // ups · look · try

  function upgrade(s, save) {
    const l = shopLevel(save, s.id);
    const c = nextCost(save, s.id);
    const pct = (k) => `+${Math.round(k * s.step * 100)} %`;
    const btn = c
      ? `<button class="ws__buy mono" data-ws-buy="${s.id}" ${save.scrap < c ? 'disabled' : ''}>${scrapTag(c)}</button>`
      : `<span class="ws__max mono">${t('ws.max')}</span>`;
    return `<li class="ws__up${c ? '' : ' is-max'}">
      <span class="ws__ico"><svg class="i"><use href="#${s.icon}"/></svg></span>
      <div class="ws__txt"><b>${t(`ws.${s.id}.n`)}</b><small>${t(`ws.${s.id}.d`)}</small>
        <span class="ws__lv mono"><span class="ws__pips">${SHOP_COST.map((_, k) => `<i class="${k < l ? 'on' : ''}"></i>`).join('')}</span>${l ? pct(l) : t('ws.none')}${c ? ` <em>→ ${pct(l + 1)}</em>` : ''}</span></div>
      ${btn}</li>`;
  }

  // Módulo propio de cada nave ganada (la equipada, primero)
  const ships = (save) => SKINS.filter((k) => isUnlocked(k, save)).sort((a, b) => (b.id === save.skin) - (a.id === save.skin));
  function module(k, save) {
    const l = modLevel(save, k.id);
    const c = modCost(save, k.id);
    const open = modOpen(save, k.id);
    const pct = (n) => `+${Math.round(n * MODULES[k.id].step * 100)} %`;
    let act;
    let line;
    if (!open) {
      const n = save.flown[k.id] ?? 0;
      act = `<span class="ws__rank mono"><svg class="i"><use href="#i-lock"/></svg>${n}/${MOD_RUNS}</span>`;
      line = t('mod.fly', { n: MOD_RUNS - n });
    } else {
      act = c ? `<button class="ws__buy mono" data-ws-mod="${k.id}" ${save.scrap < c ? 'disabled' : ''}>${scrapTag(c)}</button>` : `<span class="ws__max mono">${t('ws.max')}</span>`;
      line = `<span class="ws__pips">${MOD_COST.map((_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span>${l ? pct(l) : t('ws.none')}${c ? ` <em>→ ${pct(l + 1)}${l === MOD_COST.length - 1 ? ` · ${t('mod.light')}` : ''}</em>` : ` · ${t('mod.light')}`}`;
    }
    return `<li class="ws__up ws__mod${c ? '' : ' is-max'}${open ? '' : ' is-locked'}" data-mod="${k.id}" style="--accent:${k.colors.a}">
      <span class="ws__ico"><svg class="i"><use href="#i-bolt"/></svg></span>
      <div class="ws__txt"><b>${t(`mod.${k.id}.n`)}</b><small><span class="ws__ship">${k.name}</span> · ${t(`mod.${k.id}.d`)}</small>
        <span class="ws__lv mono">${line}</span></div>
      ${act}</li>`;
  }

  function trail(x, save) {
    const own = !x || save.trails.includes(x.id);
    const on = (x?.id ?? '') === save.trail;
    const L = getLang();
    let act;
    if (on) act = `<span class="ws__on mono">${t('ws.on')}</span>`;
    else if (own) act = `<button class="ws__use mono" data-ws-use="${x?.id ?? ''}">${t('ws.use')}</button>`;
    else if (x.rank) act = `<span class="ws__rank mono"><svg class="i"><use href="#i-lock"/></svg>${RANKS[x.rank].n[L] ?? RANKS[x.rank].n.en}</span>`;
    else if (x.streak) act = `<span class="ws__rank mono"><svg class="i"><use href="#i-lock"/></svg>${t('trail.streakReq')}</span>`;
    else act = `<button class="ws__buy mono" data-ws-trail="${x.id}" ${save.scrap < x.cost ? 'disabled' : ''}>${scrapTag(x.cost)}</button>`;
    return `<li class="ws__tr${on ? ' is-on' : ''}${own ? '' : ' is-locked'}" style="--ta:${x?.a ?? 'var(--accent)'};--tb:${x?.b ?? 'var(--accent-2)'}">
      <i class="ws__swatch"></i><b>${t(`trail.${x?.id ?? 'own'}`)}</b>${act}</li>`;
  }

  // Botón de algo que se luce: en uso · usar · comprar
  const wear = (on, own, use, buy, cost, save) => (on ? `<span class="ws__on mono">${t('ws.on')}</span>`
    : own ? `<button class="ws__use mono" ${use}>${t('ws.use')}</button>`
      : `<button class="ws__buy mono" ${buy} ${save.scrap < cost ? 'disabled' : ''}>${scrapTag(cost)}</button>`);
  function finish(x, save) {
    const on = finishOf(ship, save) === (x?.id ?? '');
    const own = !x || ownsFinish(save, ship, x.id);
    const id = x?.id ?? '';
    return `<li class="ws__tr${on ? ' is-on' : ''}" style="--ta:var(--accent)" data-fx="${id}"><canvas data-ws-see="${ship}:${id}"></canvas><b>${t(`shop.fin.${id || 'orig'}`)}</b>
      ${wear(on, own, `data-ws-fin="${id}"`, `data-ws-finbuy="${id}"`, x?.cost ?? 0, save)}</li>`;
  }
  function pulse(x, save) {
    const on = (x?.id ?? '') === save.pulse;
    return `<li class="ws__tr${on ? ' is-on' : ''}" style="--ta:${x?.c ?? 'var(--accent-2)'}"><i class="ws__pulse"></i><b>${t(`pulse.${x?.id ?? 'own'}`)}</b>
      ${wear(on, !x || save.pulses.includes(x.id), `data-ws-pulse="${x?.id ?? ''}"`, `data-ws-pulsebuy="${x?.id}"`, x?.cost ?? 0, save)}</li>`;
  }
  function tryOut(k, save) {
    const c = trialCost(save, k.id);
    return `<li class="ws__tr" style="--ta:${k.colors.a}"><canvas data-ws-see="${k.id}:"></canvas><b>${k.name}</b>
      <button class="ws__buy mono" data-ws-try="${k.id}" ${save.scrap < c ? 'disabled' : ''}>${c ? scrapTag(c) : t('ws.free')}</button></li>`;
  }
  // Las miniaturas se dibujan una vez, ya con el tamaño calculado
  const paint = () => requestAnimationFrame(() => {
    for (const cv of body.querySelectorAll('[data-ws-see]')) {
      const [id, fin] = cv.dataset.wsSee.split(':');
      const sk = getSkin(id);
      drawPreview(cv, withFinish(sk, fin), 0.4, 1.3, !isUnlocked(sk, getSave())); // bloqueada: silueta
    }
  });

  function render() {
    const save = getSave();
    const mine = ships(save);
    if (!mine.some((k) => k.id === ship)) ship = mine[0].id;
    const locked = SKINS.filter((k) => !isUnlocked(k, save));
    chip.innerHTML = scrapTag(save.scrap);
    const h = (n, k, d = '') => `<h3 class="ws__h"><span class="ht-num mono">0${n}</span>${t(k)}</h3>${d ? `<p class="ws__intro">${d}</p>` : ''}`;
    if (tab === 'try' && !locked.length) tab = 'ups';
    const TABS = { ups: 'ws.tab.ups', look: 'ws.tab.look', ...(locked.length ? { try: 'ws.tries' } : {}) };
    const pages = {
      ups: () => `<p class="ws__intro">${t('ws.intro')}</p>
        ${h(1, 'ws.ups')}<ul class="ws__ups">${SHOP.map((s) => upgrade(s, save)).join('')}</ul>
        ${h(2, 'mod.title', t('mod.intro', { n: MOD_RUNS }))}<ul class="ws__ups">${mine.map((k) => module(k, save)).join('')}</ul>`,
      look: () => `<p class="ws__intro">${t('ws.lookD')}</p>
        ${h(1, 'ws.fins')}
        ${mine.length > 1 ? `<div class="ws__ships">${mine.map((k) => `<button class="mono${k.id === ship ? ' is-on' : ''}" data-ws-ship="${k.id}" aria-pressed="${k.id === ship}" style="--c:${k.colors.a}">${k.name}</button>`).join('')}</div>` : ''}
        <ul class="ws__trs">${[null, ...FINISH_SHOP].map((x) => finish(x, save)).join('')}</ul>
        ${h(2, 'ws.pulses')}<ul class="ws__trs">${[null, ...PULSES].map((x) => pulse(x, save)).join('')}</ul>
        ${h(3, 'ws.trails')}<ul class="ws__trs">${[null, ...TRAILS].map((x) => trail(x, save)).join('')}</ul>`,
      try: () => `<p class="ws__intro">${t('ws.triesD')}</p><ul class="ws__trs">${locked.map((k) => tryOut(k, save)).join('')}</ul>`,
    };
    body.innerHTML = `<div class="ws__tabs" role="group">${Object.entries(TABS).map(([k, v]) => `<button class="mono" data-ws-tab="${k}" aria-pressed="${k === tab}">${t(v)}</button>`).join('')}</div>${pages[tab]()}`;
    paint();
  }

  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const save = getSave();
    const { wsBuy, wsTrail, wsUse, wsMod, wsShip, wsFin, wsFinbuy, wsPulse, wsPulsebuy, wsTry, wsTab } = b.dataset;
    if (wsTab) {
      tab = wsTab;
      render();
      return body.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
    if (wsTry) return trial(wsTry, true);
    if (wsShip) {
      ship = wsShip;
      render();
      return body.querySelector('.ws__ships .is-on')?.focus({ preventScroll: true });
    }
    let ok = false;
    let hit = '';
    if (wsFinbuy || wsFin !== undefined) {
      const fin = wsFinbuy ?? wsFin;
      ok = !wsFinbuy || buyFinish(save, ship, fin);
      if (ok) setFinish(ship, fin);
      hit = `[data-fx="${fin}"]`;
    } else if (wsPulsebuy || wsPulse !== undefined) {
      const id = wsPulsebuy ?? wsPulse;
      ok = !wsPulsebuy || buyPulse(save, id);
      if (ok) setPulse(id);
      hit = '.ws__tr.is-on:has(.ws__pulse)';
    } else if (wsBuy) ok = buyLevel(save, wsBuy);
    else if (wsMod) ok = buyModule(save, wsMod);
    else if (wsTrail) {
      ok = buyTrail(save, wsTrail);
      if (ok) setTrail(wsTrail);
    } else if (wsUse !== undefined) {
      setTrail(wsUse);
      ok = true;
    }
    if (!ok) return;
    persist();
    sound?.();
    render();
    // el foco vuelve al mismo botón (teclado) y la fila comprada destella
    const row = hit ? body.querySelector(hit) : wsMod ? body.querySelector(`[data-mod="${wsMod}"]`) : wsBuy ? body.querySelectorAll('.ws__up')[SHOP.findIndex((s) => s.id === wsBuy)] : body.querySelector('.ws__tr.is-on:has(.ws__swatch)');
    row?.classList.add('is-hit');
    row?.querySelector('button')?.focus({ preventScroll: true });
  });

  // look: el hangar abre directamente en «Aspecto», con la nave que se estaba mirando
  return {
    open(look = '') {
      tab = look ? 'look' : 'ups';
      ship = look || getSave().skin;
      render();
    },
  };
}
