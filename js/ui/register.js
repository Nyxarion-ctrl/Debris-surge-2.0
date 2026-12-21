// REGISTRO DE PILOTO — la credencial de O.R.B.I.T. al terminar la primera partida.
//
// La primera partida se juega sin preguntar nada (primer toque → jugar). Al terminarla,
// sobre el informe sale UNA vez en la vida del jugador una credencial de vuelo con su
// indicativo ya escrito (PILOT-####): lo cambia o lo confirma con un toque, o lo deja para
// después (se puede cambiar siempre en Perfil). Debajo, el próximo objetivo, sacado de lo
// que ya existe: el siguiente modo que se abre jugando o, si ya están todos, su récord.
//
// Quien ya tenía un indicativo propio (de antes de esta versión) no lo vuelve a ver.
// Solo HTML y CSS: no dibuja nada en el lienzo del juego.
import { t, getLang } from '../core/i18n.js';
import { emit } from '../core/events.js';
import { save as persist } from '../core/storage.js';
import { MODE_ORDER, MODE_REQ, modeOpen } from '../config/unlocks.js';
import { rankOf } from '../config/missions.js';
import { ensurePilot, cleanName, titleOf, MIN, MAX } from './profile.js';
import { insignia } from './missions.js';

const SEEN = 'reg'; // en save.seen: el registro ya se ofreció
const DEFAULT = /^PILOT-\d{4}$/;
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Próximo objetivo: el primer modo aún cerrado (en el orden en que se abren) o el récord
export function nextGoal(save) {
  for (const m of MODE_ORDER) {
    if (modeOpen(m, save)) continue;
    const r = MODE_REQ[m];
    const mode = t(`mode.${m}`);
    if (r.games) {
      const n = Math.max(1, r.games - save.stats.games);
      return t(n === 1 ? 'reg.next.games1' : 'reg.next.games', { n, mode });
    }
    if (r.wave) return t('reg.next.wave', { n: r.wave, mode });
  }
  return t('reg.next.best', { n: (save.best.normal ?? 0).toLocaleString() });
}

// Número de credencial: estable para cada jugador (sale de su alta y de su indicativo inicial)
function serial(p) {
  const tail = (p.since % 46656).toString(36).toUpperCase().padStart(3, '0');
  const num = p.name.match(/\d{4}$/)?.[0] ?? String(1000 + (p.since % 9000));
  return `OR-${num}-${tail}`;
}

export function createRegister(screen, getSave, onName) {
  const el = document.createElement('div');
  el.className = 'reg';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'reg-title');
  screen.appendChild(el);
  let closeT = 0;
  let busy = false;

  function render(save) {
    const p = ensurePilot(save);
    const R = rankOf(save.mis.xp);
    const T = titleOf(save);
    const since = new Date(p.since).toLocaleDateString(getLang(), { day: '2-digit', month: 'short', year: 'numeric' });
    el.style.setProperty('--rc', T.col);
    el.innerHTML = `<form class="reg__card" novalidate>
      <p class="pill mono reg__pill"><i></i>O.R.B.I.T. · ${t('reg.kicker')}</p>
      <h2 class="reg__title" id="reg-title">${t('reg.title')}</h2>
      <p class="reg__lead">${t('reg.lead')}</p>
      <div class="reg__id">
        <div class="reg__top mono"><span>${t('reg.card')}</span><span>${serial(p)}</span></div>
        <div class="reg__body">
          <div class="reg__badge">${insignia(R.i, R.cur.col, 64)}<small class="mono">${esc(T.name)}</small></div>
          <label class="reg__field">
            <span class="reg__lbl mono">${t('reg.callsign')}</span>
            <input class="reg__input mono" name="callsign" maxlength="${MAX + 4}" autocomplete="nickname" autocapitalize="characters" spellcheck="false" enterkeyhint="done" value="${esc(p.name)}">
            <small class="reg__hint mono">${t('pf.rule', { a: MIN, b: MAX })}</small>
          </label>
        </div>
        <div class="reg__foot mono"><span>${t('pf.since')} ${since}</span><i class="reg__code" aria-hidden="true"></i></div>
        <span class="reg__stamp mono" aria-hidden="true">${t('reg.stamp')}</span>
      </div>
      <div class="reg__next">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg>
        <div><span class="mono">${t('reg.next')}</span><b>${nextGoal(save)}</b></div>
      </div>
      <button type="submit" class="btn btn--primary btn--xl reg__ok"><svg class="i"><use href="#i-check"/></svg><span>${t('reg.ok')}</span></button>
      <button type="button" class="btn btn--ghost reg__skip" data-reg-skip>${t('reg.skip')}</button>
      <small class="reg__later mono">${t('reg.later')}</small>
    </form>`;
    const form = el.querySelector('form');
    const input = form.querySelector('input');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      confirm(input);
    });
    form.querySelector('[data-reg-skip]').addEventListener('click', () => {
      emit('ui');
      done();
      close();
    });
    input.addEventListener('keydown', (e) => {
      e.stopPropagation(); // que el juego no reciba las teclas mientras se escribe
      if (e.key === 'Escape') {
        done();
        close();
      }
    });
    input.addEventListener('input', () => form.classList.remove('is-bad'));
    return input;
  }

  // Ya se ofreció: no vuelve a salir nunca
  function done() {
    const save = getSave();
    if (!save.seen.includes(SEEN)) save.seen.push(SEEN);
    persist();
  }

  function confirm(input) {
    if (busy) return;
    const form = input.form;
    const v = cleanName(input.value);
    if (!v) {
      form.classList.add('is-bad');
      input.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 });
      input.focus();
      return;
    }
    busy = true;
    emit('ui');
    const save = getSave();
    save.pilot.name = v;
    input.value = v;
    input.readOnly = true;
    done();
    onName?.(v);
    // sello «REGISTRADO» y se cierra solo
    el.classList.add('is-done');
    form.querySelector('.reg__ok').disabled = true;
    form.querySelector('[data-reg-skip]').disabled = true;
    clearTimeout(closeT);
    closeT = setTimeout(close, 1100);
  }

  function close() {
    if (el.hidden || el.classList.contains('is-out')) return;
    el.classList.add('is-out');
    document.activeElement?.blur?.();
    clearTimeout(closeT);
    closeT = setTimeout(() => {
      el.hidden = true;
      el.classList.remove('is-out', 'is-done');
      el.innerHTML = '';
      busy = false;
    }, 260);
  }

  return {
    // Al mostrar el informe: ¿toca ofrecer el registro?
    maybe() {
      const save = getSave();
      if (save.seen.includes(SEEN)) return;
      const p = ensurePilot(save);
      if (!DEFAULT.test(p.name)) {
        done(); // ya tiene indicativo propio
        return;
      }
      clearTimeout(closeT);
      // el informe entra primero y la credencial llega encima
      closeT = setTimeout(() => {
        if (!screen.classList.contains('is-active')) return; // ya volvió a jugar o al menú
        busy = false;
        el.classList.remove('is-out', 'is-done');
        const input = render(save);
        el.hidden = false;
        // en PC se puede escribir directo; en táctil no se abre el teclado sin pedirlo
        if (!document.body.classList.contains('is-touch')) {
          input.focus();
          input.select();
        }
      }, 550);
    },
    get open() { return !el.hidden; },
  };
}
