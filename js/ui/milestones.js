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
    word.textContent = word.dataset.w = t(`ms.${tier}`);
    el.dataset.tier = tier;
    // Reinicia la animación aunque el mismo nivel se repita (x50, x75…)
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');
    timer = setTimeout(() => el.classList.remove('is-on'), SHOW_MS[tier]);
  });

  // Contador de reacción en cadena: «×n CADENA», más grande y caliente cuanto más larga
  const ch = root.querySelector('[data-chain]');
  const chN = ch.querySelector('[data-chain-n]');
  let chTimer = 0;
  on('carom', ({ n }) => {
    if (n < 3) return;
    clearTimeout(chTimer);
    chN.textContent = `×${n}`;
    ch.dataset.tier = n >= 12 ? 3 : n >= 8 ? 2 : n >= 5 ? 1 : 0;
    ch.classList.remove('is-on');
    void ch.offsetWidth;
    ch.classList.add('is-on');
    chTimer = setTimeout(() => ch.classList.remove('is-on'), 1100);
  });

  // Rareza atrapada o expulsada: rótulo propio con su nombre y los puntos
  const od = root.querySelector('[data-odd]');
  let odTimer = 0;
  const odd = (e) => {
    if (e.kind !== 'oddity') return;
    clearTimeout(odTimer);
    od.querySelector('[data-odd-name]').textContent = t(`odd.${e.id}`);
    od.querySelector('[data-odd-pts]').textContent = e.pts ? `+${e.pts.toLocaleString()}` : '';
    od.classList.remove('is-on');
    void od.offsetWidth;
    od.classList.add('is-on');
    odTimer = setTimeout(() => od.classList.remove('is-on'), 1800);
  };
  on('absorb', odd);
  on('expel', odd);

  const hide = () => {
    clearTimeout(timer);
    clearTimeout(chTimer);
    clearTimeout(odTimer);
    od.classList.remove('is-on');
    el.classList.remove('is-on');
    ch.classList.remove('is-on');
  };
  on('hit', hide);
  on('gameover', hide);
  return { hide };
}
