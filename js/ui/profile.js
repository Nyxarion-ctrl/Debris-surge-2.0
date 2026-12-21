// Perfil de piloto. Sistema ÚNICO del nombre: se edita solo aquí (pantalla Perfil) y se
// lee en el menú, Misiones y Ranking. Todo sale del guardado existente (ds2:save → pilot,
// stats, best, mis.xp, ach, unlocked); no hay otro almacenamiento.
//
// Recuperado de la V1 (comprobado en su index.html: #profilePanel, PlayerID, DailyStreak):
//  · sección propia de perfil con acceso desde el menú principal
//  · tarjeta de identidad: insignia, nombre editable, título activo
//  · récord personal, nivel/rango y XP, colección de títulos que se pueden equipar
//  · racha de días seguidos (la V1 la contaba al abrir el juego)
// Adaptado a la V2: el «nivel» es el rango de piloto (XP de misiones) y los «títulos» son
// los rangos alcanzados; se muestran solo cifras que el juego registra de verdad.
import { t, getLang } from '../core/i18n.js';
import { save as persist } from '../core/storage.js';
import { RANKS, rankOf } from '../config/missions.js';
import { SKINS, getSkin, isUnlocked } from '../config/skins.js';
import { ACHIEVEMENTS } from '../config/achievements.js';
import { lifeIcon } from './lifeIcons.js';

export const MAX = 16;
export const MIN = 3;

// Indicativo por defecto: PILOT-#### (estable una vez creado)
export function ensurePilot(save) {
  let changed = false;
  if (!save.pilot.name) {
    save.pilot.name = `PILOT-${String(1000 + Math.floor(Math.random() * 9000))}`;
    changed = true;
  }
  if (!save.pilot.since) {
    save.pilot.since = Date.now();
    changed = true;
  }
  if (changed) persist();
  return save.pilot;
}

// Limpieza: letras (cualquier idioma), números, espacio, punto, guion y guion bajo;
// espacios colapsados y como mucho MAX caracteres. Devuelve '' si no es válido.
export function cleanName(raw) {
  const s = String(raw ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX)
    .trim();
  return [...s].length >= MIN ? s : '';
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => n.toLocaleString();

// Cabecera del perfil (dentro de la tarjeta de piloto): indicativo + lápiz + fecha de alta
// edit = true solo en la pantalla Perfil; en Misiones y Ranking el nombre lleva al perfil
export function pilotHead(save, edit = false) {
  const p = ensurePilot(save);
  const since = new Date(p.since).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  const title = titleOf(save);
  const tool = edit
    ? `<button class="pf-edit" data-pf-edit aria-label="${t('pf.edit')}" title="${t('pf.edit')}"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg></button>`
    : `<button class="pf-edit pf-go" data-action="open" data-target="profile" aria-label="${t('pf.open')}" title="${t('pf.open')}"><svg viewBox="0 0 24 24"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"/></svg></button>`;
  return `<div class="pf-head" data-pf>
    <b class="pf-name" data-pf-name>${esc(p.name)}</b>
    ${tool}
    <span class="pf-title mono" style="--tc:${title.col}">${esc(title.name)}</span>
    <span class="pf-since mono">${t('pf.since')} ${since}</span>
  </div>`;
}

// ─── Títulos (de la V1): los rangos alcanzados; se puede mostrar uno de ellos ─────────
const rankName = (r) => r.n[getLang()] ?? r.n.en;
export function titleOf(save) {
  const R = rankOf(save.mis.xp);
  const want = save.pilot.title;
  const i = want >= 0 && want <= R.i ? want : R.i; // nunca un rango no alcanzado
  return { i, name: rankName(RANKS[i]), col: RANKS[i].col, auto: !(want >= 0 && want <= R.i) };
}

// ─── Racha diaria (de la V1: DailyStreak.check al abrir el juego) ─────────────────────
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function touchStreak(save) {
  const p = save.pilot;
  const now = new Date();
  const today = dayKey(now);
  if (p.day === today) return p;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  p.streak = p.day === dayKey(y) ? p.streak + 1 : 1;
  p.day = today;
  p.bestStreak = Math.max(p.bestStreak, p.streak);
  persist();
  return p;
}

// Cifras rápidas de carrera (en Misiones; el Ranking ya muestra las suyas)
export function pilotStats(save) {
  const a = save.ach.s;
  const sec = a.seconds ?? 0;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const items = [
    ['games', num(a.games ?? save.stats.games ?? 0)],
    ['best', num(Math.max(save.best.normal ?? 0, save.best.caos ?? 0, save.best.blitz ?? 0))],
    ['ach', num(save.ach.done.length)],
    ['time', h ? `${h}h ${m}m` : `${m}m`],
  ];
  return `<ul class="pf-stats">${items.map(([k, v]) => `<li><b class="mono">${v}</b><span class="mono">${t(`rk.${k}`)}</span></li>`).join('')}</ul>`;
}

// Edición en el sitio: el nombre se convierte en un campo con guardar/cancelar.
// Enter guarda, Escape cancela; un nombre no válido sacude el campo y muestra la pista.
export function wireProfile(container, getSave, onChange) {
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pf-edit]');
    if (!btn) return;
    const head = btn.closest('[data-pf]');
    if (!head || head.classList.contains('is-editing')) return;
    const save = getSave();
    const nameEl = head.querySelector('[data-pf-name]');
    head.classList.add('is-editing');
    const form = document.createElement('form');
    form.className = 'pf-form';
    form.innerHTML = `<input class="pf-input mono" maxlength="${MAX + 4}" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="${t('pf.edit')}">
      <button type="submit" class="pf-ok" aria-label="${t('pf.save')}"><svg class="i"><use href="#i-check"/></svg></button>
      <button type="button" class="pf-no" aria-label="${t('pf.cancel')}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <small class="pf-hint mono">${t('pf.rule', { a: MIN, b: MAX })}</small>`;
    const input = form.querySelector('input');
    input.value = save.pilot.name;
    nameEl.replaceWith(form);
    btn.hidden = true;
    input.focus();
    input.select();

    let closed = false;
    const close = (commit) => {
      if (closed) return;
      if (commit) {
        const v = cleanName(input.value);
        if (!v) {
          form.classList.add('is-bad');
          form.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 });
          input.focus();
          return;
        }
        save.pilot.name = v;
        persist();
        onChange?.(v);
      }
      closed = true;
      const b = document.createElement('b');
      b.className = 'pf-name';
      b.dataset.pfName = '';
      b.textContent = save.pilot.name;
      form.replaceWith(b);
      btn.hidden = false;
      head.classList.remove('is-editing');
      if (commit) b.animate([{ color: 'var(--rc)', textShadow: '0 0 16px var(--rc)' }, { color: '', textShadow: 'none' }], { duration: 700 });
    };
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      close(true);
    });
    form.querySelector('.pf-no').addEventListener('click', () => close(false));
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation(); // que el juego no reciba teclas mientras se escribe
      if (ev.key === 'Escape') close(false);
    });
    input.addEventListener('input', () => form.classList.remove('is-bad'));
    // al perder el foco fuera del formulario: guarda si es válido, si no restaura
    input.addEventListener('blur', () => setTimeout(() => {
      if (closed || form.contains(document.activeElement)) return;
      if (cleanName(input.value)) close(true);
      else close(false);
    }, 120));
  });
}

// ─── Pantalla Perfil ─────────────────────────────────────────────────────────────────
// Tarjeta de identidad (con edición del nombre) · récords · carrera · colección · títulos.
// pilotCard llega por parámetro para no crear una dependencia circular con missions.js.
export function createProfile(root, getSave, { pilotCard, onName }) {
  const body = root.querySelector('[data-pf="body"]');
  wireProfile(body, getSave, (v) => {
    onName?.(v);
    render();
  });
  // Equipar título: tocar un rango alcanzado (tocar el equipado vuelve al automático)
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pf-title]');
    if (!b || b.disabled) return;
    const save = getSave();
    const i = Number(b.dataset.pfTitle);
    save.pilot.title = save.pilot.title === i ? -1 : i;
    persist();
    onName?.(save.pilot.name);
    render();
  });

  const time = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h ? `${h}h ${m}m` : `${m}m`;
  };
  const tile = (k, v, sub = '', col = '') => `<li${col ? ` style="--c:${col}"` : ''}><span class="label mono">${t(k)}</span><b class="mono">${v}</b>${sub ? `<small class="mono">${sub}</small>` : ''}</li>`;

  function render() {
    const s = getSave();
    const a = s.ach.s;
    const st = s.stats;
    const p = s.pilot;
    const R = rankOf(s.mis.xp);
    const T = titleOf(s);
    const units = SKINS.filter((k) => isUnlocked(k, s)).length;
    const eq = getSkin(s.skin);
    const records = [
      tile('mode.normal', num(s.best.normal ?? 0), '', 'var(--accent)'),
      tile('mode.caos', num(s.best.caos ?? 0), '', '#f43f5e'),
      tile('mode.blitz', num(s.best.blitz ?? 0), '', '#fbbf24'),
      tile('rk.wave', num(Math.max(a.best_wave ?? 0, st.bestWave ?? 0))),
      tile('pf.caosWave', num(st.caosWave ?? 0)),
      tile('rk.combo', `x${num(Math.max(a.best_combo ?? 0, st.bestCombo ?? 0))}`),
    ].join('');
    const career = [
      tile('rk.games', num(a.games ?? st.games ?? 0)),
      tile('rk.time', time(a.seconds ?? 0)),
      tile('pf.expelled', num(st.expelled ?? 0)),
      tile('pf.absorbed', num(st.absorbed ?? 0)),
      tile('pf.distance', `${num(Math.floor(st.distance ?? 0))} km`),
      tile('pf.streak', t('pf.days', { n: p.streak || 1 }), t('pf.bestStreak', { n: p.bestStreak || 1 })),
    ].join('');
    const titles = RANKS.map((r, i) => {
      const got = i <= R.i;
      const on = got && i === T.i;
      return `<button class="pf-tt${on ? ' is-on' : ''}" data-pf-title="${i}" ${got ? '' : 'disabled'} style="--tc:${r.col}">
        <i></i><b>${esc(rankName(r))}</b><small class="mono">${got ? (on ? t(T.auto ? 'pf.tAuto' : 'pf.tOn') : t('pf.tGot')) : `${num(r.xp)} XP`}</small>
      </button>`;
    }).join('');
    body.innerHTML = `
      <div class="pf-top">
        ${pilotCard('pilot--pf', s, false, true)}
        <ul class="pf-coll">
          <li><span class="label mono">${t('pf.units')}</span><b class="mono">${units}<small>/${SKINS.length}</small></b>
            <span class="pf-eq"><svg class="life" viewBox="0 0 24 24" style="color:${eq.colors.a};--accent-2:${eq.colors.b}">${lifeIcon(eq.model)}</svg>${esc(eq.name)}</span></li>
          <li><span class="label mono">${t('rk.ach')}</span><b class="mono">${s.ach.done.length}<small>/${ACHIEVEMENTS.length}</small></b>
            <i class="pf-bar"><i style="width:${((s.ach.done.length / ACHIEVEMENTS.length) * 100).toFixed(1)}%"></i></i></li>
          <li><span class="label mono">${t('mis.rank')}</span><b class="mono">${R.i + 1}<small>/${RANKS.length}</small></b>
            <i class="pf-bar" style="--c:${R.cur.col}"><i style="width:${(((R.i + R.p) / (RANKS.length - 1)) * 100).toFixed(1)}%"></i></i></li>
        </ul>
      </div>
      <section class="pf-sec"><h3 class="label mono">${t('pf.records')}</h3><ul class="pf-grid">${records}</ul></section>
      <section class="pf-sec"><h3 class="label mono">${t('pf.career')}</h3><ul class="pf-grid">${career}</ul></section>
      <section class="pf-sec"><h3 class="label mono">${t('pf.titles')}<small>${t('pf.titlesHint')}</small></h3><div class="pf-tts">${titles}</div></section>`;
  }
  return { open: render };
}

// Chip del piloto en el menú principal (acceso al perfil): insignia + nombre + título
export function menuPilot(el, save, insignia) {
  if (!el) return;
  const p = ensurePilot(save);
  const T = titleOf(save);
  el.style.setProperty('--rc', T.col);
  el.innerHTML = `${insignia(rankOf(save.mis.xp).i, rankOf(save.mis.xp).cur.col, 34)}
    <span class="mpilot__txt"><b>${esc(p.name)}</b><small class="mono">${esc(T.name)}</small></span>`;
}
