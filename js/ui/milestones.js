// Celebraciones de combo x5 · x10 · x15 · x20 · x25 (SURGE). Cada nivel tiene su propia
// animación definida en hud.css ([data-tier]); aquí solo se cambia el texto y se re-dispara.
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';

const SHOW_MS = [1100, 1200, 1300, 1400, 1900];

export function initMilestones(root) {
  const el = root.querySelector('[data-ms]');
  const mult = el.querySelector('[data-ms-mult]');
  const word = el.querySelector('[data-ms-word]');
  let timer = 0;

  on('milestone', ({ tier, n }) => {
    clearTimeout(timer);
    mult.textContent = `x${n}`;
    word.textContent = t(`ms.${tier}`);
    el.dataset.tier = tier;
    // Reinicia la animación aunque el mismo nivel se repita (x50, x75…)
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');
    timer = setTimeout(() => el.classList.remove('is-on'), SHOW_MS[tier]);
  });

  const hide = () => {
    clearTimeout(timer);
    el.classList.remove('is-on');
  };
  on('hit', hide);
  on('gameover', hide);
  return { hide };
}
