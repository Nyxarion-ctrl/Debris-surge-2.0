// TALLER: se abre desde el hangar, el parte del día o el informe. Mejoras permanentes
// pequeñas y estelas, a cambio de chatarra (config/economy.js · game/economy.js).
// Solo HTML y CSS: no dibuja nada en el lienzo.
import { t, getLang } from '../core/i18n.js';
import { SHOP, SHOP_COST, TRAILS } from '../config/economy.js';
import { RANKS } from '../config/missions.js';
import { shopLevel, nextCost, buyLevel, buyTrail } from '../game/economy.js';

const num = (n) => Math.round(n).toLocaleString();
export const scrapTag = (n, cls = '') => `<span class="scrap mono ${cls}"><svg class="i"><use href="#i-scrap"/></svg>${num(n)}</span>`;

export function createWorkshop(root, { getSave, persist, setTrail, sound }) {
  const body = root.querySelector('[data-ws="body"]');
  const chip = root.querySelector('[data-ws="chip"]');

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

  function trail(x, save) {
    const own = !x || save.trails.includes(x.id);
    const on = (x?.id ?? '') === save.trail;
    const L = getLang();
    let act;
    if (on) act = `<span class="ws__on mono">${t('ws.on')}</span>`;
    else if (own) act = `<button class="ws__use mono" data-ws-use="${x?.id ?? ''}">${t('ws.use')}</button>`;
    else if (x.rank) act = `<span class="ws__rank mono"><svg class="i"><use href="#i-lock"/></svg>${RANKS[x.rank].n[L] ?? RANKS[x.rank].n.en}</span>`;
    else act = `<button class="ws__buy mono" data-ws-trail="${x.id}" ${save.scrap < x.cost ? 'disabled' : ''}>${scrapTag(x.cost)}</button>`;
    return `<li class="ws__tr${on ? ' is-on' : ''}${own ? '' : ' is-locked'}" style="--ta:${x?.a ?? 'var(--accent)'};--tb:${x?.b ?? 'var(--accent-2)'}">
      <i class="ws__swatch"></i><b>${t(`trail.${x?.id ?? 'own'}`)}</b>${act}</li>`;
  }

  function render() {
    const save = getSave();
    chip.innerHTML = scrapTag(save.scrap);
    body.innerHTML = `
      <p class="ws__intro">${t('ws.intro')}</p>
      <h3 class="ws__h"><span class="ht-num mono">01</span>${t('ws.ups')}</h3>
      <ul class="ws__ups">${SHOP.map((s) => upgrade(s, save)).join('')}</ul>
      <h3 class="ws__h"><span class="ht-num mono">02</span>${t('ws.trails')}</h3>
      <ul class="ws__trs">${[null, ...TRAILS].map((x) => trail(x, save)).join('')}</ul>`;
  }

  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const save = getSave();
    const { wsBuy, wsTrail, wsUse } = b.dataset;
    let ok = false;
    if (wsBuy) ok = buyLevel(save, wsBuy);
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
    const row = wsBuy ? body.querySelectorAll('.ws__up')[SHOP.findIndex((s) => s.id === wsBuy)] : body.querySelector('.ws__tr.is-on');
    row?.classList.add('is-hit');
    row?.querySelector('button')?.focus({ preventScroll: true });
  });

  return { open: render };
}
