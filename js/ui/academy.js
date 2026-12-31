// ACADEMIA en «Cómo jugar»: las 10 lecciones con su dibujo, las aprendidas, la mejor «gran cadena» y
// el repaso de lo básico. Las lecciones viven en game/tutorial.js. Solo HTML y CSS.
import { t } from '../core/i18n.js';
import { CHAINS, LESSONS, lessonArt, medalOf } from '../game/tutorial.js';
import { ACADEMY } from '../config/economy.js';
import { scrapTag } from './workshop.js';

// por dónde seguir: la primera sin aprender (o desde el principio, si ya están todas)
export const nextLesson = (save) => LESSONS.find((id) => !save.academy.done.includes(id)) ?? LESSONS[0];

export function renderAcademy(el, save, persist) {
  const { done, best } = save.academy;
  if (!save.seen.includes('aca')) {
    save.seen.push('aca');
    persist();
  }
  const n = LESSONS.filter((id) => done.includes(id)).length;
  const next = nextLesson(save);
  const card = (id, i) => {
    const ok = done.includes(id);
    const extra = id === 'grand' && best ? `<em class="aca__best mono" data-medal="${medalOf(best)}">${t('aca.pieces', { n: best })}</em>` : '';
    return `<button class="aca__card${ok ? ' is-done' : ''}${n < LESSONS.length && id === next ? ' is-next' : ''}" data-action="lesson" data-lesson="${id}">
      ${lessonArt(id)}<span><small class="mono">${i + 1}${ok ? ' ✓' : ''}</small><b>${t(`aca.${id}.t`)}</b><p>${t(`aca.${id}.s`)}</p>${extra}</span></button>`;
  };
  const block = (key, from, to) => `<h4 class="ht-sub" style="--c:${from ? '#c084fc' : 'var(--accent)'}">${t(key)}</h4>
    <div class="aca__grid">${LESSONS.slice(from, to).map((id, i) => card(id, from + i)).join('')}</div>`;
  const all = ACADEMY.lesson * (LESSONS.length - n) + ACADEMY.all; // lo que queda por ganar
  el.innerHTML = `<header class="aca__head"><h3 class="aca__title">${t('aca.title')}</h3>
      <div class="aca__prog mono"><b>${n}/${LESSONS.length}</b>${n < LESSONS.length ? scrapTag(all) : '✓'}</div></header>
    <p class="aca__intro">${t('aca.intro')}</p>
    <i class="aca__bar" style="--v:${n / LESSONS.length}"></i>
    <button class="tut-launch tut-launch--big mono" data-action="tutorial"><svg class="i"><use href="#i-play"/></svg><span>${t(n && n < LESSONS.length ? 'aca.go' : n ? 'aca.redo' : 'aca.start')}</span></button>
    ${block('aca.b1', 0, CHAINS)}${block('aca.b2', CHAINS, LESSONS.length)}
    <button class="tut-launch mono" data-action="lesson" data-lesson="basic"><svg class="i"><use href="#i-help"/></svg><span>${t('aca.basic')}</span></button>`;
}
