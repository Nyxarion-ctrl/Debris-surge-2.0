// MEJORAS ENTRE OLEADAS (datos en config/upgrades.js): al llegar a ciertas oleadas (turn), la partida se detiene y
// O.R.B.I.T. ofrece 3 mejoras al azar; el jugador elige 1 y sigue. Duran solo esa partida,
// así cada partida se arma distinta.
//
// Cada mejora multiplica una clave de modifiers.js (G.upg[key]), que mod() ya aplica en
// campo, radio y fuerza del pulso; recarga, coste del pulso e invulnerabilidad leen las
// mismas claves (player.js, pulsering.js, scoring.js). «Reparación» cierra una herida.
// La EXCLUSIVA de cada nave refuerza su habilidad especial (player.js · boostedAbility).
//
// Solo en Normal y La Cacería: nunca en la Señal del día (récord igual para todos), Kessler, Cadena,
// tutorial ni en una prueba de unidad.
// Coste: HTML y CSS (la tarjeta). En el lienzo, solo un anillo y un rótulo al elegir.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { ring, popup } from './particles.js';
import { UPGRADES, ABILITY_UP } from '../config/upgrades.js';

const MODES = ['normal', 'hunt'];
// Oleadas con mejora: 4 y 7 para armar la nave pronto; la 11 llega justo tras la primera Maraña,
// y desde ahí cada 4 (15, 19, 23…): en el juego largo cada elección pesa más. Al ser impares nunca
// caen en una oleada jefe (10, 20…). La Cacería: una por cada Maraña vencida
const EARLY = [4, 7];
const LATE = 11;
const EVERY = 4;
const turn = (n) => EARLY.includes(n) || (n >= LATE && (n - LATE) % EVERY === 0);
const PICK_S = 10; // s de pausa para elegir; al acabarse se toma la recomendada
const GUARD_MS = 400; // la tarjeta ignora toques recién abierta (el dedo aún estaba jugando)

export function initUpgrades(G, hud, { hold }) {
  const el = document.createElement('div');
  el.className = 'upg';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'upg-title');
  hud.appendChild(el);
  let offer = [];
  let pend = 0;
  let left = 0; // ms que quedan para elegir
  let clock = 0;
  let openAt = 0;

  const level = (u) => G.upgLv?.[u.id] ?? 0;
  // la exclusiva toma nombre y texto de la nave en uso (upg.ab.<nave>.n / .d)
  const tkey = (u) => (u.excl ? `upg.ab.${G.skin.id}` : `upg.${u.id}`);
  const name = (u) => t(`${tkey(u)}.n`);
  const desc = (u) => t(`${tkey(u)}.d`);
  const can = (u) => level(u) < u.max && (!u.when || u.when(G)) && (!u.excl || !!ABILITY_UP[G.skin.id]);
  const allowed = () => MODES.includes(G.mode) && !G.modeCfg.tutorial && !G.signal && !G.trial;

  // 3 al azar entre las disponibles (si está herida, la reparación sale siempre)
  function pick() {
    const pool = UPGRADES.filter(can);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // en la primera tarjeta de la partida sale siempre la exclusiva de la nave (para que se
    // conozca); si está herida, la reparación también
    const lift = (id, to) => { const r = pool.findIndex((u) => u.id === id); if (r > to) [pool[to], pool[r]] = [pool[r], pool[to]]; };
    if (!Object.keys(G.upgLv).length) lift('ability', 1);
    lift('repair', 0);
    return pool.slice(0, 3);
  }

  function open() {
    pend = 0;
    if (G.phase !== 'playing' || !el.hidden) return;
    offer = pick();
    if (!offer.length) return;
    hold(true);
    el.innerHTML = `<div class="upg__card">
      <p class="pill mono upg__pill"><i></i>O.R.B.I.T. · ${t(G.mode === 'hunt' ? 'upg.kicker.hunt' : 'upg.kicker', { n: G.wave.n - 1 })}</p>
      <h2 class="upg__title" id="upg-title">${t('upg.title')}</h2>
      ${G.firstRun && !Object.keys(G.upgLv).length ? `<p class="upg__lead">${t('upg.first')}</p>` : ''}
      <div class="upg__list">${offer.map((u, i) => `
        <button type="button" class="upg__opt${u.excl ? ' is-excl' : ''}" data-upg="${i}" style="--d:${(0.08 * i).toFixed(2)}s${u.excl ? `;--sk:${G.skin.colors.a}` : ''}">
          <span class="upg__ico"><svg class="i"><use href="#${u.icon}"/></svg></span>
          <span class="upg__txt">${u.excl ? `<em class="mono">${t('upg.excl', { name: G.skin.name })}</em>` : ''}<b>${name(u)}</b><small>${desc(u)}</small></span>
          <span class="upg__lv mono"><span>${Array.from({ length: u.max }, (_, k) => `<i${k < level(u) ? ' class="is-on"' : k === level(u) ? ' class="is-new"' : ''}></i>`).join('')}</span><kbd>${i + 1}</kbd></span>
        </button>`).join('')}
      </div>
      <div class="upg__time mono"${G.firstRun ? ' hidden' : ''}><i><b data-upg-bar></b></i><span data-upg-left></span></div>
      <small class="upg__note mono">${t('upg.note')}</small>
    </div>`;
    el.querySelectorAll('[data-upg]').forEach((b) => b.addEventListener('click', () => performance.now() - openAt > GUARD_MS && choose(+b.dataset.upg)));
    el.querySelector(`[data-upg="${best()}"]`).classList.add('is-best');
    el.hidden = false;
    el.classList.remove('is-out');
    window.addEventListener('keydown', key, true);
    startClock();
    emit('upgradeOffer', offer.map((u) => u.id));
  }

  // La recomendada: reparar si está herida; si no, la exclusiva de la nave; si no, la primera
  function best() {
    const i = offer.findIndex((u) => u.id === 'repair');
    return i >= 0 ? i : Math.max(0, offer.findIndex((u) => u.excl));
  }

  // Cuenta atrás. Se detiene con la pestaña oculta (los saltos largos no cuentan)
  function startClock() {
    const bar = el.querySelector('[data-upg-bar]');
    const num = el.querySelector('[data-upg-left]');
    left = PICK_S * 1000;
    openAt = performance.now();
    let last = openAt;
    let shown = -1;
    const tick = () => {
      const now = performance.now();
      if (!document.hidden && !G.firstRun) left -= Math.min(400, now - last); // primera partida: sin reloj
      last = now;
      const s = Math.max(0, Math.ceil(left / 1000));
      if (s !== shown) {
        shown = s;
        num.textContent = t('upg.left', { n: s });
        // la barra avanza sola un segundo (transición CSS): sin trabajo por fotograma
        bar.style.transform = `scaleX(${Math.max(0, s - 1) / PICK_S})`;
        el.classList.toggle('is-hurry', s <= 3);
      }
      if (left <= 0) {
        const f = [...el.querySelectorAll('[data-upg]')].indexOf(document.activeElement);
        choose(f >= 0 ? f : best());
      }
    };
    void bar.offsetWidth;
    clearInterval(clock);
    clock = setInterval(tick, 200);
    tick();
  }

  function key(e) {
    if (el.hidden) return;
    const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (n != null && n < offer.length) { e.stopPropagation(); e.preventDefault(); choose(n); return; }
    // con las flechas se recorren; Enter o Espacio eligen la enfocada
    const bs = [...el.querySelectorAll('[data-upg]')];
    const i = bs.indexOf(document.activeElement);
    if (/^Arrow/.test(e.code)) {
      e.stopPropagation(); e.preventDefault();
      const d = e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1;
      bs[(i + d + bs.length) % bs.length]?.focus();
    } else if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); } // hay que elegir
    else if ((e.code === 'Enter' || e.code === 'Space') && i < 0) { e.stopPropagation(); e.preventDefault(); bs[0]?.focus(); }
  }

  function close() {
    clearInterval(clock);
    window.removeEventListener('keydown', key, true);
    el.classList.add('is-out');
    setTimeout(() => {
      el.hidden = true;
      el.classList.remove('is-out', 'is-hurry');
      el.innerHTML = '';
    }, 220);
  }

  function choose(i) {
    const u = offer[i];
    if (!u || el.hidden || el.classList.contains('is-out')) return;
    emit('ui');
    close();
    apply(u);
    hold(false);
    emit('upgrade', { id: u.id, lv: level(u) });
    const s = G.sat;
    const c = G.skin.colors;
    ring(s.x, s.y, c.a, 0.01, 0.32, 0.55, 0.006);
    popup(s.x, s.y - 0.07, name(u), c.a, 16);
  }

  function apply(u) {
    G.upgLv[u.id] = level(u) + 1;
    if (u.key) { G.upg[u.key] = (G.upg[u.key] ?? 1) * u.mul; return; }
    if (u.excl) return; // la exclusiva se lee al lanzar la habilidad (player.js · boostedAbility)
    // reparación: se cierra la última herida con la animación propia de la nave (repair.js)
    const s = G.sat;
    const dur = B.waves.boss.repairDur;
    s.repair = { t: 0, dur, i: Math.max(0, s.dmg - 1), upg: true };
    s.invuln = Math.max(s.invuln, dur + 0.4);
    emit('repairStart', { skin: G.skin, dur });
  }

  // un instante después de empezar la calma
  on('wave', ({ n, phase, again }) => {
    if (phase !== 'calm' || !allowed()) return;
    if (G.mode === 'hunt' ? n < 2 || again : !turn(n)) return;
    clearTimeout(pend);
    pend = setTimeout(open, 350);
  });
  // si la partida termina o se abandona con la tarjeta abierta
  on('gameover', () => { clearTimeout(pend); if (!el.hidden) close(); });
}
