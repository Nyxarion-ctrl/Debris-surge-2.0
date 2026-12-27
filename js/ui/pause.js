// Pausa: informe del vuelo en curso (puntaje, oleada, tiempo, saturación, combo),
// estado de la nave (vidas, habilidad, SURGE) y progreso de las misiones de hoy.
import { t, getLang } from '../core/i18n.js';
import { lifeIcon } from './lifeIcons.js';
import { achIcon } from './achIcons.js';
import { missionList } from '../game/missions.js';
import { uiCol, hasMark, markOf, bestText, clock } from '../config/modes.js';

const num = (n) => Math.round(n).toLocaleString();

export function createPause(root, G, getSave) {
  const body = root.querySelector('[data-pz="body"]');
  const mode = root.querySelector('[data-pz="mode"]');

  function render() {
    const save = getSave();
    const sk = G.skin;
    const best = G.mode === 'daily' ? (save.daily.key === G.signal?.key ? save.daily.best : 0) : save.best[G.mode] ?? 0;
    // La Cacería y Kessler: se compara la marca (Marañas o tiempo), no los puntos
    const mk = hasMark(G.mode);
    const top = mk ? save.marks[G.mode] ?? 0 : best;
    const now = mk ? markOf(G) : G.score;
    const toBest = top > 0 ? Math.min(1, now / top) : 1;
    const sat = Math.round(G.saturation * 100);
    const satCol = sat > 80 ? 'var(--danger)' : sat > 55 ? 'var(--warn)' : 'var(--ok)';
    const surge = Math.round((G.sat.surge ?? 0) * 100);
    const maxL = G.modeCfg.lives ?? 0;
    const lives = maxL
      ? Array.from({ length: maxL }, (_, i) => `<svg class="life ${i >= G.lives ? 'is-lost' : ''}" viewBox="0 0 24 24">${lifeIcon(sk.model)}</svg>`).join('')
      : `<b class="mono pz-time">${clock(Math.max(0, G.timeLeft))}</b>`;
    const L = getLang();
    const daily = missionList().daily;

    mode.textContent = t(`mode.${G.mode}`);
    mode.style.setProperty('--c', uiCol(G.mode));

    body.innerHTML = `
      <div class="pz-score">
        <div><span class="label mono">${t('hud.score')}</span><b class="mono">${num(G.score)}</b></div>
        <div class="pz-best"><span class="label mono">${t('hud.best')} · ${G.mode === 'daily' ? num(best) : bestText(t, G.mode, save)}</span>
          <div class="pz-bar"><i style="width:${(toBest * 100).toFixed(1)}%"></i></div>
          <small class="mono">${now >= top && now > 0 ? t('pz.record') : mk ? '' : t('pz.toBest', { n: num(best - G.score) })}</small>
        </div>
      </div>
      <ul class="pz-stats">
        <li><span class="label mono">${t(mk ? `hud.wave.${G.mode}` : 'pz.wave')}</span><b class="mono">${G.wave.n}</b></li>
        <li><span class="label mono">${t('pz.time')}</span><b class="mono">${clock(G.t)}</b></li>
        <li><span class="label mono">${t('pz.combo')}</span><b class="mono">x${G.combo.max}</b></li>
        <li><span class="label mono">${t('pz.expelled')}</span><b class="mono">${num(G.stats.expelled)}</b></li>
        <li><span class="label mono">${t('pz.absorbed')}</span><b class="mono">${num(G.stats.absorbed)}</b></li>
        <li style="--sc:${satCol}"><span class="label mono">${t('pz.sat')}</span><b class="mono">${sat}%</b><i class="pz-sat"><i style="width:${sat}%"></i></i></li>
      </ul>
      <div class="pz-ship">
        <div class="pz-lives">${lives}</div>
        <div class="pz-ship__info"><b>${sk.name}</b><span class="mono">${t(`ab.${sk.ability.id}`)}</span></div>
        <div class="pz-surge" style="--p:${surge}"><svg viewBox="0 0 24 24" class="i"><use href="#i-bolt"/></svg><span class="mono">${surge}%</span></div>
      </div>
      <div class="pz-mis">
        <span class="label mono">${t('pz.missions')}</span>
        <ul>${daily.map((m) => `<li class="${m.done ? 'is-done' : ''}"><svg viewBox="0 0 24 24">${achIcon(m.t.icon)}</svg><span>${(m.t.d[L] ?? m.t.d.en).replace('{n}', num(m.goal))}</span><i><i style="width:${((m.value / m.goal) * 100).toFixed(1)}%"></i></i><b class="mono">${m.done ? '✓' : `${num(m.value)}/${num(m.goal)}`}</b></li>`).join('')}</ul>
      </div>`;
  }

  return { open: render };
}
