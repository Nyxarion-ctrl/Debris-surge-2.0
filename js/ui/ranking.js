// Ranking: tarjeta de piloto, cifras de carrera, pestañas por modo con podio (top 3) y
// tabla de tus 10 mejores vuelos. Los datos son locales (este dispositivo).
import { t } from '../core/i18n.js';
import { getSkin } from '../config/skins.js';
import { lifeIcon } from './lifeIcons.js';
import { runsOf } from '../game/missions.js';
import { pilotCard } from './missions.js';
import { wireProfile } from './profile.js';

const MODES = ['normal', 'caos', 'blitz'];
const MODE_COL = { normal: 'var(--accent)', caos: '#f43f5e', blitz: '#fbbf24' };
const num = (n) => n.toLocaleString();

function ship(id) {
  const sk = getSkin(id || 'recon');
  return `<svg class="life rk-ship" viewBox="0 0 24 24" style="color:${sk.colors.a};--accent-2:${sk.colors.b}">${lifeIcon(sk.model)}</svg>`;
}
const date = (ts) => (ts ? new Date(ts).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) : '—');

export function createRanking(root, getSave) {
  const body = root.querySelector('[data-rk="body"]');
  let mode = 'normal';
  wireProfile(body, getSave);

  function career() {
    const s = getSave();
    const a = s.ach.s;
    const sec = a.seconds ?? 0;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const items = [
      ['games', num(a.games ?? s.stats.games ?? 0)],
      ['best', num(Math.max(...MODES.map((k) => s.best[k] ?? 0)))],
      ['wave', num(Math.max(a.best_wave ?? 0, s.stats.bestWave ?? 0))],
      ['combo', `x${num(Math.max(a.best_combo ?? 0, s.stats.bestCombo ?? 0))}`],
      ['time', h ? `${h}h ${m}m` : `${m}m`],
      ['ach', `${s.ach.done.length}`],
    ];
    return `<ul class="rk-stats">${items.map(([k, v]) => `<li><span class="label mono">${t(`rk.${k}`)}</span><b class="mono">${v}</b></li>`).join('')}</ul>`;
  }

  function podium(list) {
    const slot = (r, p) => {
      if (!r) return `<div class="rk-pod rk-pod--${p} is-empty"><span class="rk-pod__n mono">${p}</span><div class="rk-pod__base"></div></div>`;
      return `<div class="rk-pod rk-pod--${p}">
        <span class="rk-pod__medal mono">${p}</span>
        ${ship(r.skin)}
        <b class="rk-pod__score mono">${num(r.score)}</b>
        <small class="mono">${r.wave ? `${t('rk.waveS')} ${r.wave} · x${r.combo}` : '—'}</small>
        <div class="rk-pod__base"><span class="mono">${date(r.ts)}</span></div>
      </div>`;
    };
    return `<div class="rk-podium">${slot(list[1], 2)}${slot(list[0], 1)}${slot(list[2], 3)}</div>`;
  }

  function table(list) {
    if (list.length <= 3) return '';
    const rows = list.slice(3, 10).map((r, i) => `<li>
      <span class="rk-pos mono">${String(i + 4).padStart(2, '0')}</span>
      ${ship(r.skin)}
      <span class="rk-name">${getSkin(r.skin || 'recon').name}</span>
      <span class="rk-cell rk-w mono">${r.wave ? `${t('rk.waveS')} ${r.wave}` : '—'}</span>
      <span class="rk-cell rk-c mono">${r.combo ? `x${r.combo}` : '—'}</span>
      <span class="rk-cell rk-date mono">${date(r.ts)}</span>
      <b class="rk-score mono">${num(r.score)}</b>
    </li>`).join('');
    return `<ol class="rk-table">${rows}</ol>`;
  }

  function render() {
    const list = runsOf(mode);
    const tabs = MODES.map((m) => `<button class="rk-tab mono" data-rk-mode="${m}" aria-pressed="${m === mode}" style="--c:${MODE_COL[m]}">${t(`mode.${m}`)}<small>${runsOf(m).length}</small></button>`).join('');
    body.innerHTML = `
      <div class="rk-top">${pilotCard('pilot--rk', getSave())}${career()}</div>
      <div class="rk-tabs">${tabs}</div>
      <section class="rk-board" style="--c:${MODE_COL[mode]}">
        ${list.length ? podium(list) + table(list) : `<div class="rk-empty"><span class="tile-ico"><svg class="i"><use href="#i-rank"/></svg></span><p>${t('rk.empty')}</p><button class="btn btn--primary rk-play" data-action="playMode" data-mode="${mode}"><span>${t('rk.play')}</span></button></div>`}
      </section>
      <p class="rk-note mono"><i></i>${t('rk.online')}</p>`;
  }

  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rk-mode]');
    if (!b) return;
    mode = b.dataset.rkMode;
    render();
    body.querySelector('.rk-board')?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
  });

  return {
    open(m) {
      if (m && MODES.includes(m)) mode = m;
      render();
      root.scrollTop = 0;
    },
  };
}
