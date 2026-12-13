// Archivo · pestañas Expedientes y Tripulación (lore del Sector 7).
// Datos: js/config/lore.js · progreso: js/game/lore.js · retratos: js/ui/portraits.js
import { FILES, CHARACTERS } from '../config/lore.js';
import { loreState, markSeen } from '../game/lore.js';
import { getLang, t } from '../core/i18n.js';
import { save as persist } from '../core/storage.js';
import { portrait } from './portraits.js';

const tx = (o) => o[getLang()] ?? o.en ?? o.es;
const CHAR = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

function author(f) {
  const c = CHAR[f.author];
  return c ? { name: tx(c.name), role: tx(c.role), col: c.col, id: c.id } : { name: t(`lore.src.${f.author}`), role: '', col: '#94a3b8', id: null };
}

function reqText(f) {
  if (f.sealed) return t('lore.sealed');
  const { stat, n } = f.unlock;
  return t(`lore.req.${stat}`, { n });
}

// Expedientes: lista a la izquierda, documento a la derecha (en celular, uno sobre otro)
export function buildFiles(root, save, count, onChange) {
  const st = loreState(save);
  count.textContent = `${st.open.size} / ${FILES.length}`;
  let cur = [...FILES].reverse().find((f) => st.open.has(f.id) && !st.seen.has(f.id))?.id ?? FILES.filter((f) => st.open.has(f.id)).pop()?.id ?? FILES[0].id;

  const list = document.createElement('ol');
  list.className = 'lore__list';
  const doc = document.createElement('article');
  doc.className = 'lore__doc';
  root.replaceChildren(list, doc);

  function renderList() {
    list.innerHTML = FILES.map((f) => {
      const open = st.open.has(f.id);
      const neu = open && !st.seen.has(f.id);
      return `<li><button class="lore__item${open ? '' : ' is-locked'}${f.sealed ? ' is-sealed' : ''}${f.id === cur ? ' is-on' : ''}" data-file="${f.id}">
        <span class="lore__code mono">${f.code}</span>
        <b>${open ? tx(f.title) : '█████████'}</b>
        ${neu ? `<i class="lore__new mono">${t('lore.new')}</i>` : open ? '' : '<svg class="i"><use href="#i-lock"/></svg>'}
      </button></li>`;
    }).join('');
  }

  function renderDoc() {
    const f = FILES.find((x) => x.id === cur);
    const open = st.open.has(f.id);
    const a = author(f);
    doc.style.setProperty('--ac', a.col);
    if (!open) {
      const prog = f.unlock ? `<p class="lore__prog mono">${st.progress(f).toLocaleString()} / ${f.unlock.n.toLocaleString()}</p>` : '';
      doc.innerHTML = `<header class="lore__head"><span class="lore__stamp mono is-locked">${t(f.sealed ? 'lore.cls.top' : 'lore.locked')}</span><span class="lore__code mono">${f.code}</span></header>
        <h3 class="lore__title">${f.sealed ? tx(f.title) : '█████ ███████'}</h3>
        <p class="lore__text lore__text--locked">${f.sealed ? tx(f.text) : t('lore.unlock')}</p>
        ${f.sealed ? '' : `<p class="lore__req">${reqText(f)}</p>`}${prog}
        ${f.sealed ? `<p class="lore__tbc mono">${t('lore.tbc')}</p>` : ''}`;
      return;
    }
    doc.innerHTML = `<header class="lore__head">
        <span class="lore__stamp mono">${t(`lore.cls.${f.cls}`)}</span>
        <span class="lore__code mono">${f.code} · ${f.date}</span>
      </header>
      <h3 class="lore__title">${tx(f.title)}</h3>
      <div class="lore__by">${a.id ? `<span class="lore__face">${portrait(a.id)}</span>` : '<span class="lore__face lore__face--doc"><svg class="i"><use href="#i-book"/></svg></span>'}
        <span><b>${a.name}</b>${a.role ? `<small>${a.role}</small>` : ''}</span></div>
      <p class="lore__text">${tx(f.text)}</p>`;
    if (markSeen(save, f.id)) {
      st.seen.add(f.id);
      persist();
      onChange?.();
    }
  }

  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-file]');
    if (!b) return;
    cur = b.dataset.file;
    renderDoc();
    renderList();
    if (matchMedia('(max-width: 760px)').matches) doc.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  renderDoc();
  renderList();
}

// Tripulación: fichas con retrato
export function buildCrew(root, save, count) {
  const st = loreState(save);
  count.textContent = `${st.crew.size} / ${CHARACTERS.length}`;
  root.innerHTML = `<ul class="crew">${CHARACTERS.map((c) => {
    const open = st.crew.has(c.id);
    const first = FILES.find((f) => f.id === c.first);
    return `<li class="crew__card${open ? '' : ' is-locked'}" style="--cc:${c.col}">
      <div class="crew__face">${portrait(c.id, { locked: !open })}</div>
      <div class="crew__body">
        <h3 class="crew__name">${open ? tx(c.name) : '█████ █████'}</h3>
        <p class="crew__role mono">${open ? tx(c.role) : t('lore.locked')}</p>
        <p class="crew__bio">${open ? tx(c.bio) : `${t('lore.crewLock', { f: first.code })}<br><span class="crew__req">${reqText(first)}</span>`}</p>
      </div></li>`;
  }).join('')}</ul>`;
}

export const unseenFiles = (save) => loreState(save).unseen.length;
