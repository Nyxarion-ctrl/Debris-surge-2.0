// Pantallas (menú, hangar, ajustes, cómo jugar, pausa, game over) con delegación de eventos.
import { t, getLang } from '../core/i18n.js';
import { emit } from '../core/events.js';
import { createHangar, drawPreview } from './hangar.js';
import { buildCatalog } from './catalog.js';
import { createAchievementsScreen } from './achievements.js';
import { medal } from './achIcons.js';
import { createHowto } from './howto.js';

export function createScreens(cb, G) {
  const screens = {};
  document.querySelectorAll('[data-screen]').forEach((el) => { screens[el.dataset.screen] = el; });
  const $ = (s) => document.querySelector(s);
  const emblem = $('[data-preview="emblem"]');
  const hangar = createHangar(screens.hangar, {
    equip: cb.equip,
    getSave: cb.getSave,
    getEquipped: () => G.skin.id,
  });
  const ach = createAchievementsScreen(screens.achievements);
  const howto = createHowto(screens.howto, () => G.skin);
  let current = null;
  let back = 'menu';
  let mode = 'normal';

  function show(name) {
    for (const k in screens) screens[k].classList.toggle('is-active', k === name);
    current = name;
    document.body.dataset.screen = name ?? 'game';
    if (name === 'hangar') hangar.open();
    else hangar.close();
    if (name === 'achievements') ach.open();
    if (name === 'howto') howto.open();
    if (name === 'archive') buildCatalog($('[data-list="archive"]'), $('[data-count="archive"]'), cb.getSave());
  }

  const actions = {
    play: () => cb.play(mode),
    mode: (b) => setMode(b.dataset.mode),
    open: (b) => { back = current; show(b.dataset.target); },
    back: () => show(back),
    pause: cb.pause,
    resume: cb.resume,
    restart: cb.restart,
    quit: cb.quit,
    lang: (b) => { cb.setLang(b.dataset.lang); refresh(); },
    sound: () => { cb.toggleSound(); refresh(); },
    music: () => { cb.toggleMusic(); refresh(); },
    quality: (b) => { cb.setQuality(b.dataset.q); refresh(); },
    howtoDone: () => { cb.howtoDone(); show(back); },
    pick: (b) => hangar.select(b.dataset.id),
    hview: (b) => hangar.view(b.dataset.view),
    equip: () => hangar.equip(),
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled) return;
    emit('ui');
    actions[b.dataset.action]?.(b);
  });

  function setMode(m) {
    mode = m;
    document.body.dataset.mode = m;
    document.querySelectorAll('[data-action="mode"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m));
    $('[data-mode-desc]').textContent = t(`mode.${m}.d`);
    $('[data-best]').textContent = (cb.getSave().best[m] ?? 0).toLocaleString();
  }

  function refresh() {
    const save = cb.getSave();
    setMode(mode);
    const mark = (sel, attr, val) => document.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', b.dataset[attr] === val));
    mark('[data-action="lang"]', 'lang', getLang());
    mark('[data-action="quality"]', 'q', save.quality);
    for (const k of ['sound', 'music']) {
      const b = $(`[data-action="${k}"]`);
      b.setAttribute('aria-pressed', save[k]);
      b.querySelector('span').textContent = t(save[k] ? 'on' : 'off');
    }
    $('[data-lang-chip]').textContent = getLang().toUpperCase();
  }

  function showOver(r) {
    const o = screens.over;
    const f = (k, v) => { o.querySelector(`[data-over="${k}"]`).textContent = v; };
    f('title', t(r.timed ? 'over.titleTime' : 'over.title'));
    f('score', r.score.toLocaleString());
    f('best', r.best.toLocaleString());
    f('wave', r.wave);
    f('combo', r.combo);
    f('expelled', r.expelled);
    f('absorbed', r.absorbed);
    o.querySelector('[data-over="record"]').hidden = !r.record;
    const un = o.querySelector('[data-over="unlocked"]');
    un.hidden = !r.unlocked.length;
    un.textContent = r.unlocked.map((s) => t('over.unlocked', { name: s.name })).join(' · ');
    // Logros conseguidos en esta partida
    const ac = o.querySelector('[data-over="ach"]');
    ac.hidden = !r.ach?.length;
    if (r.ach?.length) {
      const L = getLang();
      ac.innerHTML = `<span class="mono">${t('ach.runNew', { n: r.ach.length })}</span><ul>${r.ach.slice(0, 6).map((a) => `<li>${medal(a, 1, true)}<b>${a.name[L] ?? a.name.en}</b></li>`).join('')}</ul>${r.ach.length > 6 ? `<small class="mono">+${r.ach.length - 6}</small>` : ''}`;
    }
    show('over');
  }

  return {
    show,
    showOver,
    refresh,
    back() { if (current && !['menu', 'over'].includes(current)) actions.back(); },
    tick(rt) {
      if (current === 'menu') drawPreview(emblem, G.skin, rt);
      else if (current === 'hangar') hangar.tick(rt);
    },
    get current() { return current; },
  };
}
