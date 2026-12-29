// Rótulo de rareza: su nombre y los puntos al atraparla o expulsarla.
// (Combo, hitos y cadenas se dibujan en el lienzo: js/game/combo.js)
import { on } from '../core/events.js';
import { t } from '../core/i18n.js';

export function initMilestones(root) {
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
    clearTimeout(odTimer);
    od.classList.remove('is-on');
  };
  on('hit', hide);
  on('gameover', hide);
}
