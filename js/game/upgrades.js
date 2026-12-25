// MEJORAS ENTRE OLEADAS: al cerrar cada oleada par (2, 4, 6…), la partida se detiene y
// O.R.B.I.T. ofrece 3 mejoras al azar; el jugador elige 1 y sigue. Duran solo esa partida,
// así cada partida se arma distinta.
//
// Cada mejora multiplica una clave de modifiers.js (G.upg[key]), que mod() ya aplica en
// campo, radio y fuerza del pulso; recarga, coste del pulso e invulnerabilidad leen las
// mismas claves (player.js, pulsering.js, scoring.js). «Reparación» cierra una herida.
//
// Solo en Normal y Caos: nunca en la Señal del día (récord igual para todos), Blitz, Cadena,
// tutorial ni en una prueba de unidad.
// Coste: HTML y CSS (la tarjeta). En el lienzo, solo un anillo y un rótulo al elegir.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { ring, popup } from './particles.js';

// key: clave de mod() · mul: multiplicador por nivel · max: niveles por partida
export const UPGRADES = [
  { id: 'field', icon: 'i-orbit', key: 'field', mul: 1.12, max: 3 },
  { id: 'radius', icon: 'i-pulse', key: 'pulseRadius', mul: 1.12, max: 3 },
  { id: 'force', icon: 'i-bolt', key: 'pulseForce', mul: 1.12, max: 3 },
  { id: 'regen', icon: 'i-flame', key: 'regen', mul: 1.15, max: 3 },
  { id: 'cost', icon: 'i-signal', key: 'cost', mul: 0.9, max: 3 },
  { id: 'armor', icon: 'i-sat', key: 'armor', mul: 1.35, max: 2 },
  { id: 'repair', icon: 'i-check', max: 2, when: (G) => G.lives > 0 && G.lives < G.modeCfg.lives && !G.sat.repair },
];
const MODES = ['normal', 'caos'];
const EVERY = 2; // cada cuántas oleadas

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

  const level = (u) => G.upgLv?.[u.id] ?? 0;
  const can = (u) => level(u) < u.max && (!u.when || u.when(G));
  const allowed = () => MODES.includes(G.mode) && !G.modeCfg.tutorial && !G.signal && !G.trial;

  // 3 al azar entre las disponibles (si está herida, la reparación sale siempre)
  function pick() {
    const pool = UPGRADES.filter(can);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const r = pool.findIndex((u) => u.id === 'repair');
    if (r > 2) [pool[0], pool[r]] = [pool[r], pool[0]];
    return pool.slice(0, 3);
  }

  function open() {
    pend = 0;
    if (G.phase !== 'playing' || !el.hidden) return;
    offer = pick();
    if (!offer.length) return;
    hold(true);
    el.innerHTML = `<div class="upg__card">
      <p class="pill mono upg__pill"><i></i>O.R.B.I.T. · ${t('upg.kicker', { n: G.wave.n - 1 })}</p>
      <h2 class="upg__title" id="upg-title">${t('upg.title')}</h2>
      <div class="upg__list">${offer.map((u, i) => `
        <button type="button" class="upg__opt" data-upg="${i}" style="--d:${(0.08 * i).toFixed(2)}s">
          <span class="upg__ico"><svg class="i"><use href="#${u.icon}"/></svg></span>
          <span class="upg__txt"><b>${t(`upg.${u.id}.n`)}</b><small>${t(`upg.${u.id}.d`)}</small></span>
          <span class="upg__lv mono"><span>${Array.from({ length: u.max }, (_, k) => `<i${k < level(u) ? ' class="is-on"' : k === level(u) ? ' class="is-new"' : ''}></i>`).join('')}</span><kbd>${i + 1}</kbd></span>
        </button>`).join('')}
      </div>
      <small class="upg__note mono">${t('upg.note')}</small>
    </div>`;
    el.querySelectorAll('[data-upg]').forEach((b) => b.addEventListener('click', () => choose(+b.dataset.upg)));
    el.hidden = false;
    el.classList.remove('is-out');
    window.addEventListener('keydown', key, true);
    emit('upgradeOffer', offer.map((u) => u.id));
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
    window.removeEventListener('keydown', key, true);
    el.classList.add('is-out');
    setTimeout(() => {
      el.hidden = true;
      el.classList.remove('is-out');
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
    popup(s.x, s.y - 0.07, t(`upg.${u.id}.n`), c.a, 16);
  }

  function apply(u) {
    G.upgLv[u.id] = level(u) + 1;
    if (u.key) { G.upg[u.key] = (G.upg[u.key] ?? 1) * u.mul; return; }
    // reparación: se cierra la última herida con la animación propia de la nave (repair.js)
    const s = G.sat;
    const dur = B.waves.boss.repairDur;
    s.repair = { t: 0, dur, i: Math.max(0, s.dmg - 1), upg: true };
    s.invuln = Math.max(s.invuln, dur + 0.4);
    emit('repairStart', { skin: G.skin, dur });
  }

  // al cerrar una oleada par: un instante después de que empiece la calma de la siguiente
  on('wave', ({ n, phase }) => {
    if (phase !== 'calm' || n < EVERY + 1 || (n - 1) % EVERY || !allowed()) return;
    clearTimeout(pend);
    pend = setTimeout(open, 350);
  });
  // si la partida termina o se abandona con la tarjeta abierta
  on('gameover', () => { clearTimeout(pend); if (!el.hidden) close(); });
}
