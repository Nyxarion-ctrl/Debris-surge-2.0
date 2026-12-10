// Perfil de piloto: indicativo (nombre) editable, fecha de alta y cifras de carrera.
// Vive en la tarjeta de piloto (Misiones y Ranking): el perfil es la progresión del piloto
// (rango y XP), así que va junto a ella y no como otra sección del menú.
import { t } from '../core/i18n.js';
import { save as persist } from '../core/storage.js';

const MAX = 16;
const MIN = 3;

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
export function pilotHead(save) {
  const p = ensurePilot(save);
  const since = new Date(p.since).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  return `<div class="pf-head" data-pf>
    <b class="pf-name" data-pf-name>${esc(p.name)}</b>
    <button class="pf-edit" data-pf-edit aria-label="${t('pf.edit')}" title="${t('pf.edit')}"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg></button>
    <span class="pf-since mono">${t('pf.since')} ${since}</span>
  </div>`;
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
