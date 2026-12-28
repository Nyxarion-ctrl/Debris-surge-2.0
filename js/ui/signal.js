// SEÑAL DEL DÍA en pantalla: metas (Bronce · Plata · Oro · Leyenda), medallas ganadas y la
// tabla de amigos. Datos en config/signalRanks.js y game/signal.js. Todo es HTML estático: se
// escribe al abrir la pantalla o al terminar la partida, nunca por fotograma.
import { t } from '../core/i18n.js';
import { dailySignal } from '../game/daily.js';
import { tableOf, placeOf, shipOf } from '../game/signal.js';
import { TIERS, goalsOf, tierOf } from '../config/signalRanks.js';

const num = (n) => n.toLocaleString();
export const tierName = (i) => t(`tier.${TIERS[i].id}`);
// Medalla hexagonal: chevrones según el rango y estrella en Leyenda
export function tierIcon(i, on = true) {
  const mark = i === 3 ? '<path d="M12 6.6l1.6 3.5 3.8.4-2.8 2.6.8 3.7-3.4-1.9-3.4 1.9.8-3.7-2.8-2.6 3.8-.4z" fill="currentColor"/>'
    : Array.from({ length: i + 1 }, (_, k) => `<path d="M8 ${13.4 - i * 1.5 + k * 3}l4-2.6 4 2.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return `<svg class="tier${on ? ' is-on' : ''}" viewBox="0 0 24 24" style="--c:${TIERS[i].col}" aria-hidden="true"><path class="tier__hex" d="M12 1.6l9 5.2v10.4l-9 5.2-9-5.2V6.8z"/>${mark}</svg>`;
}

// Lo que falta: «Te faltan 900 para Oro» · con Leyenda, «¡Rango máximo!»
export function nextText(score, goals) {
  const i = tierOf(score, goals) + 1;
  return i > 3 ? t('sg.max') : t('sg.next', { n: num(goals[i] - score), tier: tierName(i) });
}
// Fila de cuatro metas
export function goalsRow(score, goals) {
  const cur = tierOf(score, goals);
  return `<ol class="sg-goals">${goals.map((g, i) => `<li class="${i <= cur ? 'is-on' : ''}" style="--c:${TIERS[i].col}">${tierIcon(i, i <= cur)}<b>${tierName(i)}</b><small class="mono">${num(g)}</small></li>`).join('')}</ol>`;
}
export function tableRows(rows, max = 99) {
  const me = rows.findIndex((r) => r.me);
  const L = rows.map((r, i) => ({ ...r, i }));
  const show = me >= max ? [...L.slice(0, max - 1), L[me]] : L.slice(0, max);
  return `<ol class="sg-table">${show.map((r) => `<li class="${r.me ? 'is-me' : ''}"><span class="mono">${r.i + 1}</span><b>${r.name}${r.me ? ` <i>${t('sg.you')}</i>` : ''}</b><small class="mono">${t('rk.waveS')} ${r.wave}</small><strong class="mono">${num(r.score)}</strong></li>`).join('')}</ol>`;
}
export function placeText(save, key) {
  const p = placeOf(save, key);
  if (!p || p.of < 2) return '';
  return p.up ? t('sg.place', { pos: p.pos, of: p.of, name: p.up.name, n: num(p.up.score - p.mine + 1) }) : t('sg.first', { of: p.of });
}

export function createSignal(root, getSave) {
  const body = root.querySelector('[data-sg="body"]');
  function open() {
    const save = getSave();
    const sig = dailySignal();
    const goals = goalsOf(sig);
    const best = save.daily.key === sig.key ? save.daily.best : 0;
    const rows = tableOf(save, sig.key);
    const friends = rows.some((r) => !r.me);
    const medals = Object.values(save.medals);
    root.querySelector('[data-sg="kicker"]').textContent = t('wb.daily.eye', { n: sig.n });
    root.querySelector('[data-sg="left"]').textContent = t('sg.left', { n: sig.hoursLeft });
    body.innerHTML = `
      <section class="sg-sec sg-day" style="--c:${sig.anomaly.col}">
        <p><small class="mono">${t('sg.ship')}</small><b>${shipOf(sig).name}</b></p>
        <p><small class="mono">${t('sg.anom')}</small><b>${t(`daily.${sig.anomaly.id}`)}</b><span>${t(`daily.${sig.anomaly.id}.d`)}</span></p>
      </section>
      <section class="sg-sec">
        <h3>${t('sg.goals')}</h3>
        ${goalsRow(best, goals)}
        <p class="sg-note"><b>${best ? `${t('sg.mine')} ${num(best)} · ` : ''}${nextText(best, goals)}</b><small>${t('sg.goalsD')}</small></p>
        ${medals.some(Boolean) ? `<p class="sg-medals"><span>${t('sg.medals')}</span>${medals.map((n, i) => `<i>${tierIcon(i, n > 0)}<b class="mono">${n}</b></i>`).join('')}</p>` : ''}
      </section>
      <section class="sg-sec" data-share-ui>
        <h3>${t('sg.friends')}</h3>
        ${rows.length ? tableRows(rows) : ''}
        <p class="sg-note">${friends ? `<b>${placeText(save, sig.key)}</b>` : ''}<small>${t(best ? 'sg.how' : rows.length ? 'sg.join' : 'sg.empty')}</small></p>
        ${rows.length ? `<button class="btn btn--share" data-action="shareTable"><svg class="i"><use href="#i-share"/></svg><span>${t('sg.send')}</span></button>` : ''}
      </section>
      <button class="btn btn--primary btn--xl" data-action="playSignal"><svg class="i"><use href="#i-play"/></svg><span>${t(best ? 'sg.again' : 'sg.play')}</span></button>`;
  }
  return { open };
}
