// RESCATE — seguir con 1 vida a cambio de un anuncio con recompensa.
//
// Al perder la última vida (antes de que la nave estalle), la partida se congela y sale una
// tarjeta de O.R.B.I.T.: «Ver anuncio y seguir con 1 vida». Una sola oferta por partida:
// se acepte o no, ya no vuelve a salir. Si el jugador no responde en 6 s, la partida
// termina como siempre (la nave estalla y sale el informe).
//
// Solo donde hay anuncios con recompensa (CrazyGames, Poki o ?adtest=1). Nunca en la Señal
// del día (el récord del día es igual para todos), con tiempo límite (se acaba el tiempo, no las
// vidas), en la Cadena si se acabaron los pulsos, en el tutorial ni en una prueba de unidad.
//
// Al volver, la nave se repara con SU animación y SU sonido (los mismos de vencer a un jefe:
// ship.js · REPAIRS) y queda invulnerable unos segundos. La reparación del rescate no cuenta
// para misiones ni logros de reparación (repair.js).
// Coste: HTML y CSS (la tarjeta); en el lienzo, solo un anillo y un rótulo al revivir.
import { BALANCE as B } from '../config/balance.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { endRun } from './scoring.js';
import { ring, popup } from './particles.js';

const SECS = 6; // tiempo para decidir
const INVULN = 2.5; // s extra de invulnerabilidad tras la reparación

export function initRevive(G, hud, { rewarded, canRewarded, gameplay, best }) {
  // scoring.endRun pregunta esto antes de cerrar la partida
  G.canRevive = () =>
    !G.revived && G.lives <= 0 && canRewarded() &&
    !G.modeCfg.time && !G.modeCfg.tutorial && !G.signal && !G.trial && G.mode !== 'daily' &&
    !(G.modeCfg.pulses && G.pulses <= 0) && !G.modeCfg.kess; // Kessler: el récord es el tiempo

  const el = document.createElement('div');
  el.className = 'revive';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'rv-title');
  hud.appendChild(el);
  let timer = 0;
  let left = 0;
  let busy = false;

  function open() {
    G.revived = true; // una oferta por partida, se acepte o no
    gameplay(false); // las plataformas piden avisar antes de un anuncio
    busy = false;
    left = SECS;
    const b = best();
    const gap = b - G.score;
    const goal = gap > 0 ? t('rv.gap', { n: gap.toLocaleString() }) : t('rv.record');
    el.style.setProperty('--rv-t', `${SECS}s`);
    el.innerHTML = `<div class="revive__card">
      <p class="pill mono revive__pill"><i></i>O.R.B.I.T. · ${t('rv.kicker')}</p>
      <div class="revive__clock" aria-hidden="true">
        <svg viewBox="0 0 64 64"><circle class="revive__track" cx="32" cy="32" r="28"/><circle class="revive__arc" cx="32" cy="32" r="28"/></svg>
        <b class="mono" data-rv-n>${SECS}</b>
      </div>
      <h2 class="revive__title" id="rv-title">${t('rv.title')}</h2>
      <p class="revive__lead">${t('rv.lead')}</p>
      <div class="revive__stats mono">
        <span><small>${t('over.score')}</small><b>${G.score.toLocaleString()}</b></span>
        <span><small>${t('over.wave')}</small><b>${G.wave.n}</b></span>
      </div>
      <p class="revive__goal">${goal}</p>
      <button type="button" class="btn btn--primary btn--xl revive__ok" data-rv-ok><svg class="i"><use href="#i-play"/></svg><span>${t('rv.ok')}</span></button>
      <button type="button" class="btn btn--ghost revive__no" data-rv-no>${t('rv.no')}</button>
      <small class="revive__note mono" data-rv-note>${t('rv.once')}</small>
    </div>`;
    el.querySelector('[data-rv-ok]').addEventListener('click', accept);
    el.querySelector('[data-rv-no]').addEventListener('click', decline);
    el.hidden = false;
    el.classList.remove('is-out', 'is-wait');
    clearInterval(timer);
    timer = setInterval(() => {
      if (document.hidden || busy) return; // con la pestaña oculta, la cuenta se detiene
      left--;
      const n = el.querySelector('[data-rv-n]');
      if (n) n.textContent = Math.max(0, left);
      if (left <= 0) decline();
    }, 1000);
    window.addEventListener('keydown', key, true);
    emit('reviveOpen');
  }

  function key(e) {
    if (el.hidden) return;
    if (e.code === 'Escape') { e.stopPropagation(); decline(); }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.stopPropagation(); accept(); }
  }

  function close() {
    clearInterval(timer);
    window.removeEventListener('keydown', key, true);
    el.classList.add('is-out');
    setTimeout(() => {
      el.hidden = true;
      el.classList.remove('is-out', 'is-wait');
      el.innerHTML = '';
    }, 240);
  }

  function decline() {
    if (busy || el.hidden) return;
    busy = true;
    emit('ui');
    close();
    endRun(G, true); // fin normal: la nave estalla y llega el informe
  }

  async function accept() {
    if (busy || el.hidden) return;
    busy = true;
    emit('ui');
    clearInterval(timer);
    el.classList.add('is-wait');
    el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const ok = await rewarded();
    if (G.phase !== 'revive') return; // salió de la partida mientras tanto
    if (!ok) {
      // sin anuncio no hay rescate: se avisa y la partida termina
      const n = el.querySelector('[data-rv-note]');
      if (n) { n.textContent = t('ad.none'); n.classList.add('is-bad'); }
      setTimeout(() => { close(); endRun(G, true); }, 1400);
      return;
    }
    close();
    revive();
  }

  function revive() {
    const s = G.sat;
    const dur = B.waves.boss.repairDur;
    G.lives = 1;
    G.kessler = false;
    s.dmg = 3;
    // se cierra la última herida con la reparación propia de la nave (repair.js · revive)
    s.repair = { t: 0, dur, i: 2, revive: true };
    s.invuln = Math.max(s.invuln, dur + INVULN);
    G.phase = 'playing';
    gameplay(true);
    emit('repairStart', { skin: G.skin, dur });
    emit('revive', { x: s.x, y: s.y });
    const c = G.skin.colors;
    ring(s.x, s.y, c.a, 0.01, 0.45, 0.7, 0.008);
    ring(s.x, s.y, '#ffffff', 0.01, 0.3, 0.5, 0.004);
    popup(s.x, s.y - 0.07, t('rv.done'), '#34d399', 18);
  }

  // si la partida se abandona con la tarjeta abierta (salir al menú, recargar…)
  on('gameover', () => { if (!el.hidden && !busy) close(); });
  on('reviveOffer', open);
}
