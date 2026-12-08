// Archivo · Catálogo de unidades: ficha de las 10 unidades (desbloqueadas y bloqueadas).
// Usa los mismos datos y textos que el hangar (js/config/skins.js + reqLines/abilityChips):
// no hay una segunda fuente de información.
import { SKINS, RARITY, isUnlocked } from '../config/skins.js';
import { t } from '../core/i18n.js';
import { drawPreview, reqLines, abilityChips } from './hangar.js';

export function buildCatalog(list, count, save) {
  const open = SKINS.filter((k) => isUnlocked(k, save)).length;
  count.textContent = `${open} / ${SKINS.length}`;
  list.replaceChildren(...SKINS.map((sk, i) => {
    const locked = !isUnlocked(sk, save);
    const li = document.createElement('li');
    li.className = `entry${locked ? ' is-locked' : ''}`;
    li.style.cssText = `--c1:${sk.colors.a};--c2:${sk.colors.b};--rc:${RARITY[sk.rarity].color}`;
    const reqs = reqLines(sk, save);
    li.innerHTML = `
      <canvas class="entry__art"></canvas>
      <div class="entry__body">
        <p class="entry__meta mono"><span>${String(i + 1).padStart(2, '0')}</span>
          <span class="entry__rarity">${t(`rarity.${sk.rarity}`)}</span><span>${t(`cls.${sk.cls}`)}</span>
          <span class="entry__state">${t(locked ? 'hangar.locked' : 'hangar.unlocked')}</span></p>
        <h3 class="entry__name">${sk.name}</h3>
        <p class="entry__desc">${t(`skin.${sk.id}.d`)}</p>
        <p class="entry__ab"><b>${t(`ab.${sk.ability.id}`)}</b> — ${t(`ab.${sk.ability.id}.d`)}</p>
        <p class="entry__chips">${abilityChips(sk).map(([k, v]) => `<span class="chip"><b>${k}</b> ${v}</span>`).join('')}</p>
        ${reqs.length ? `<ul class="entry__req">${reqs.map((r) => `<li class="${r.done ? 'is-done' : ''}">${r.text}
          <span class="mono">${r.v.toLocaleString()}/${r.n.toLocaleString()}</span></li>`).join('')}</ul>` : ''}
      </div>`;
    return li;
  }));
  // Retrato o silueta (se dibuja una vez, con el layout ya calculado)
  requestAnimationFrame(() => {
    list.querySelectorAll('.entry').forEach((el, i) => drawPreview(el.querySelector('canvas'), SKINS[i], 0.6, 1.15, el.classList.contains('is-locked')));
  });
}
