// Pantalla de logros: resumen (anillo de avance, puntos, medallas por nivel, próximo logro),
// filtros por categoría y estado, y la cuadrícula de tarjetas con medalla y progreso.
import { t, getLang } from '../core/i18n.js';
import { ACHIEVEMENTS, CATS, DESC, TIER_PTS } from '../config/achievements.js';
import { achState } from '../game/achievements.js';
import { medal, TIER } from './achIcons.js';

const name = (a) => a.name[getLang()] ?? a.name.en;
const desc = (a) => {
  const d = DESC[a.desc];
  return (d[getLang()] ?? d.en).replaceAll('{n}', a.goal.toLocaleString());
};
const fmt = (v) => (v >= 10000 ? `${(v / 1000).toFixed(v >= 100000 ? 0 : 1)}k` : Math.floor(v).toLocaleString());

export function createAchievementsScreen(root) {
  const $ = (s) => root.querySelector(s);
  let filter = 'all';
  let state = 'all';

  function card(a, st) {
    const p = a.goal ? st.value / a.goal : 0;
    const T = TIER[a.tier];
    return `<li class="ach${st.done ? ' is-done' : ''}" style="--ta:${T.a};--tb:${T.b}">
      <div class="ach__medal">${medal(a, p, st.done)}${st.done ? '<span class="ach__check"><svg class="i"><use href="#i-check"/></svg></span>' : ''}</div>
      <div class="ach__body">
        <div class="ach__top"><b class="ach__name">${name(a)}</b><span class="ach__tier mono">${t(`ach.tier.${a.tier}`)}</span></div>
        <p class="ach__desc">${desc(a)}</p>
        <div class="ach__bar"><i style="transform:scaleX(${st.done ? 1 : p.toFixed(3)})"></i></div>
        <div class="ach__meta mono"><span>${st.done ? t('ach.done') : `${fmt(st.value)} / ${fmt(a.goal)}`}</span><span>+${TIER_PTS[a.tier]} ${t('ach.pts')}</span></div>
      </div>
    </li>`;
  }

  function render() {
    const all = ACHIEVEMENTS.map((a) => ({ a, st: achState(a) }));
    const got = all.filter((x) => x.st.done);
    const pts = got.reduce((s, x) => s + TIER_PTS[x.a.tier], 0);
    const maxPts = all.reduce((s, x) => s + TIER_PTS[x.a.tier], 0);
    const k = got.length / all.length;

    // Resumen
    $('[data-ach="pct"]').textContent = `${Math.round(k * 100)}%`;
    $('[data-ach="ring"]').style.strokeDasharray = `${(k * 289).toFixed(1)} 289`;
    $('[data-ach="count"]').textContent = `${got.length} / ${all.length}`;
    $('[data-ach="pts"]').textContent = `${pts.toLocaleString()} / ${maxPts.toLocaleString()}`;
    document.querySelector('[data-count="achievements"]').textContent = `${got.length} / ${all.length}`;
    $('[data-ach="tiers"]').innerHTML = [1, 2, 3, 4].map((tr) => {
      const n = all.filter((x) => x.a.tier === tr);
      return `<li style="--ta:${TIER[tr].a};--tb:${TIER[tr].b}"><i></i><b class="mono">${n.filter((x) => x.st.done).length}<small>/${n.length}</small></b><span class="mono">${t(`ach.tier.${tr}`)}</span></li>`;
    }).join('');
    // Próximo logro: el pendiente más avanzado
    const near = (x) => (x.a.stat === 'units' ? (x.st.value - 1) / (x.a.goal - 1) : x.st.value / x.a.goal); // la nave inicial no cuenta como avance
    const next = all.filter((x) => !x.st.done && x.a.goal).sort((x, y) => near(y) - near(x))[0];
    $('[data-ach="next"]').innerHTML = next
      ? `<span class="mono">${t('ach.next')}</span><b>${name(next.a)}</b><small>${desc(next.a)}</small>`
      : `<b>${t('ach.all')}</b>`;

    // Filtros
    $('[data-ach="cats"]').innerHTML = ['all', ...CATS].map((c) => {
      const n = c === 'all' ? all : all.filter((x) => x.a.cat === c);
      return `<button class="ach-tab${filter === c ? ' is-on' : ''}" data-achf="${c}">${t(`ach.cat.${c}`)}<span class="mono">${n.filter((x) => x.st.done).length}/${n.length}</span></button>`;
    }).join('');
    root.querySelectorAll('[data-achs]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.achs === state));

    // Lista: conseguidos primero dentro de cada categoría, luego por avance
    let list = filter === 'all' ? all : all.filter((x) => x.a.cat === filter);
    if (state === 'done') list = list.filter((x) => x.st.done);
    if (state === 'todo') list = list.filter((x) => !x.st.done);
    $('[data-ach="grid"]').innerHTML = list.map((x) => card(x.a, x.st)).join('') || `<li class="ach-empty mono">${t('ach.none')}</li>`;
  }

  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-achf]');
    if (f) {
      filter = f.dataset.achf;
      render();
    }
    const s = e.target.closest('[data-achs]');
    if (s) {
      state = s.dataset.achs;
      render();
    }
  });

  return { open: render };
}
