// HUD en DOM: solo escribe cuando un valor cambia (nunca re-pinta todo por frame).
import { TIERS, tierOf } from '../config/signalRanks.js';
import { t } from '../core/i18n.js';
import { on } from '../core/events.js';
import { BALANCE as B } from '../config/balance.js';
import { lifeIcon } from './lifeIcons.js';
import { getLang } from '../core/i18n.js';
import { medal, achIcon } from './achIcons.js';
import { waveLeft, huntFat } from '../game/waves.js';
import { hasMark, clock } from '../config/modes.js';

const BREAK = [
  { transform: 'scale(1.35)', filter: 'brightness(2.2)' },
  { transform: 'scale(.86) rotate(-8deg)', offset: 0.45 },
  { transform: 'scale(1)' },
];
// vida recuperada (reparación tras un jefe)
const HEAL = [
  { transform: 'scale(.4)', filter: 'brightness(3)', opacity: 0.2 },
  { transform: 'scale(1.4)', filter: 'brightness(2)', opacity: 1, offset: 0.55 },
  { transform: 'scale(1)', filter: 'none' },
];
const POP = [{ transform: 'scale(1.28)' }, { transform: 'scale(1)' }];
// aviso pequeño junto a un control (habilidad, reloj)
const TAG = [
  { opacity: 0, transform: 'translateY(6px)' },
  { opacity: 1, transform: 'none', offset: 0.12 },
  { opacity: 1, transform: 'none', offset: 0.75 },
  { opacity: 0, transform: 'translateY(-4px)' },
];
const TOAST = [
  { opacity: 0, transform: 'translateY(12px) scale(.96)' },
  { opacity: 1, transform: 'none', offset: 0.12 },
  { opacity: 1, transform: 'none', offset: 0.8 },
  { opacity: 0, transform: 'translateY(-10px)' },
];

export function createHud(root, G) {
  const $ = (k) => root.querySelector(`[data-hud="${k}"]`);
  const el = {
    score: $('score'), best: $('best'), wave: $('wave'), phase: $('phase'), pill: $('wavePill'),
    meter: $('meter'), sat: $('sat'), satFill: $('satFill'), lives: $('lives'), time: $('time'),
    combo: $('combo'), comboN: $('comboN'), comboMult: $('comboMult'), energy: $('energy'),
    wb: $('wb'), wbEye: $('wbEye'), wbTitle: $('wbTitle'), wbSub: $('wbSub'), wbCount: $('wbCount'),
    toasts: $('toasts'), achs: $('achs'), flash: $('flash'), comboBar: $('comboBar'), ability: root.querySelector('[data-press="ability"]'), pulseBtn: root.querySelector('[data-press="pulse"]'),
    ammo: $('ammo'), ammoN: $('ammoN'), ammoBtn: $('ammoBtn'), abTag: $('abTag'),
  };
  let prev = {};

  const put = (key, val, fn) => {
    if (prev[key] === val) return;
    prev[key] = val;
    fn(val);
  };

  // Vidas: miniatura de la skin en uso. Al perder una, solo esa se agrieta y se apaga.
  let livesModel = '';
  let livesShown = -1;
  function renderLives(n, max, model) {
    if (model !== livesModel || el.lives.children.length !== max) {
      livesModel = model;
      livesShown = -1;
      const icon = lifeIcon(model);
      el.lives.replaceChildren(...Array.from({ length: max }, () => {
        const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', '0 0 24 24');
        s.setAttribute('class', 'life');
        s.innerHTML = icon;
        return s;
      }));
    }
    [...el.lives.children].forEach((s, i) => {
      const lost = i >= n;
      const wasLost = s.classList.contains('is-lost');
      s.classList.toggle('is-lost', lost);
      // animación de rotura solo cuando se pierde durante la partida
      if (lost && !wasLost && livesShown > n) s.animate(BREAK, { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (!lost && wasLost && livesShown >= 0 && livesShown < n) s.animate(HEAL, { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    livesShown = n;
  }

  let tier = -1; // rango de la señal ya anunciado en esta partida
  function update() {
    put('score', G.score, (v) => {
      el.score.textContent = v.toLocaleString();
      // Señal del día: rango alcanzado en plena partida
      if (G.goals && v >= (G.goals[tier + 1] ?? Infinity)) {
        tier = tierOf(v, G.goals);
        toast(t('sg.reach', { tier: t(`tier.${TIERS[tier].id}`) }), 'ok');
      }
    });
    const kess = G.mode === 'kessler';
    put('wave', G.wave.n, (v) => { el.wave.textContent = `${t(hasMark(G.mode) ? `hud.wave.${G.mode}` : 'hud.wave')} ${v}`; });
    // fase + lo que queda por limpiar en la oleada (por aparecer + en el anillo)
    const left = waveLeft(G);
    // (en la oleada de jefe la fase se lee «Jefe»; tras él, «Recuperación»)
    // La Cacería, entre combates: cuánta basura llevará de más la siguiente si no se limpia
    const fat = G.mode === 'hunt' && !G.tangle ? huntFat(G) : -1;
    const ph = kess ? 'kess' : fat >= 0 ? (fat ? 'fat' : 'lean') : G.wave.boss && G.wave.phase !== 'rest' && G.wave.phase !== 'calm' ? (G.wave.tangle || G.tangle ? 'boss' : 'rain') : G.wave.phase;
    // jefe, tras lanzarlo todo: segundos que quedan antes de que escape
    const esc = (ph === 'boss' || ph === 'rain') && G.wave.phase === 'clear' ? Math.max(0, Math.ceil(G.wave.t)) : -1;
    put('phase', `${ph}:${left}:${esc}:${fat}`, () => {
      el.phase.textContent = kess || fat >= 0 ? t(`phase.${ph}`, { n: fat }) : left ? `${t(`phase.${ph}`)} · ${t('hud.left', { n: left })}${esc >= 0 ? ` · ${esc} s` : ''}` : t(`phase.${ph}`);
      el.pill.dataset.phase = ph === 'rain' || ph === 'fat' ? 'boss' : kess ? 'surge' : ph === 'lean' ? 'rest' : ph;
    });
    // cuenta atrás de la recuperación, en tiempo real
    if (G.wave.phase === 'rest') put('rest', Math.max(0, Math.ceil(G.wave.t)), (v) => { el.wbCount.textContent = t(G.mode === 'hunt' ? 'wb.hunt.next' : 'wb.rest.next', { n: v }); });
    put('sat', Math.round(G.saturation * 100), (v) => {
      el.sat.textContent = `${v}%`;
      el.satFill.style.transform = `scaleX(${Math.min(1, v / 100)})`;
      el.meter.dataset.level = v >= 100 ? 'crit' : v >= 70 ? 'warn' : 'ok';
    });
    if (kess) put('time', Math.floor(G.t), (v) => { el.time.textContent = clock(v); }); // tiempo aguantado
    else {
      put('lives', `${G.lives}:${G.skin.model}`, () => renderLives(Math.max(0, G.lives), G.modeCfg.lives, G.skin.model));
    }
    // Pulsos que quedan (Reacción en cadena): en el HUD y sobre el botón de pulso del móvil
    if (G.modeCfg.pulses) {
      put('ammo', G.pulses, (v) => {
        const low = v <= 3;
        el.ammoN.textContent = v;
        el.ammo.classList.toggle('is-low', low);
        el.ammoBtn.textContent = v;
        el.ammoBtn.classList.toggle('is-low', low);
      });
    }
    put('energy', Math.round(G.sat.energy * 50), (v) => {
      el.energy.style.transform = `scaleX(${v / 50})`;
      el.energy.closest('.energy')?.classList.toggle('is-low', v < 17);
      // celular: la energía se lee en el borde del botón de pulso, por doceavos (así solo se
      // repinta el botón una docena de veces por recarga, no en cada fotograma)
      if (G.touch) put('enBtn', `${Math.floor(v * 0.24)}:${v < 17}`, () => {
        el.pulseBtn.style.setProperty('--e', Math.floor(v * 0.24) / 12);
        el.pulseBtn.classList.toggle('is-low', v < 17);
      }); // el estilo está en .energy (antes se ponía en la barra y no se veía)
    });
    put('cbar', Math.round((G.combo.n ? G.combo.t / B.combo.window : 0) * 60), (v) => {
      el.comboBar.style.transform = `scaleX(${v / 60})`;
    });
    put('ab', Math.round(G.sat.surge * 40), (v) => {
      el.ability.style.setProperty('--p', v / 40);
      el.ability.classList.toggle('is-ready', v >= 40);
    });
    // Habilidad en curso: el botón brilla con el color de la unidad
    put('abOn', !!G.ability, (v) => el.ability.classList.toggle('is-active', v));
  }

  function toast(text, tone = 'accent') {
    const n = document.createElement('div');
    n.className = `toast toast--${tone}`;
    n.textContent = text;
    // como mucho 2 a la vez: el más antiguo deja sitio al nuevo
    while (el.toasts.children.length > 1) el.toasts.firstChild.remove();
    el.toasts.append(n);
    n.animate(TOAST, { duration: 1900, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => n.remove();
  }

  on('combo', (n) => {
    if (n < 2) return;
    el.comboN.textContent = `x${n}`;
    el.combo.classList.add('is-on');
    el.comboN.animate(POP, { duration: 180, easing: 'ease-out' });
  });
  on('comboMult', (m) => { el.comboMult.textContent = m > 1 ? `×${m}` : ''; });
  on('comboEnd', () => el.combo.classList.remove('is-on'));
  // Aviso grande de oleada de JEFE y de FASE DE RECUPERACIÓN (con cuenta atrás)
  let wbKind = '';
  function banner(kind, eye, title, sub) {
    wbKind = kind;
    el.wb.dataset.kind = kind;
    el.wb.style.removeProperty('--c'); // (la Señal del día lo tiñe con el color de su anomalía)
    el.wbEye.textContent = eye;
    el.wbTitle.textContent = title;
    el.wbSub.textContent = sub;
    el.wbCount.textContent = '';
    delete prev.rest;
    el.wb.classList.add('is-on');
  }
  function hideBanner(kind) {
    if (!kind || wbKind === kind) el.wb.classList.remove('is-on');
  }
  let cleanPts = 0; // premio de órbita limpia pendiente de anunciar junto a la oleada
  on('wave', (e) => {
    if (e.phase === 'surge') {
      hideBanner('boss');
      // la fase ya se lee arriba: el aviso solo sale en las 3 primeras oleadas y en los jefes
      if (e.boss) toast(t(e.tangle ? 'toast.tangle' : 'toast.boss'), 'danger');
      else if (e.n <= 3) toast(t('toast.surge'), 'warn');
    } else if (e.phase === 'calm') {
      hideBanner('rest');
      hideBanner('escape');
      if (e.boss) banner('boss', G.mode === 'hunt' ? t('wb.hunt.eye', { n: e.n }) : t('wb.boss.eye', { n: e.n }), t(e.tangle ? 'wb.tan.title' : 'wb.boss.title'), e.tangle ? t(`tan.${G.skin.model}`) : t('wb.boss.sub'));
      else if (e.n > 1) {
        // un solo aviso: oleada, su carácter (oleadas avanzadas) y el premio por órbita limpia
        const th = e.theme ? ` · ${t(`daily.${e.theme}`)}` : '';
        toast(`${t('toast.wave', { n: e.n })}${th}${cleanPts ? ` · ${t('toast.clean')} +${cleanPts.toLocaleString()}` : ''}`, cleanPts ? 'ok' : e.theme ? 'warn' : 'accent');
        cleanPts = 0;
      }
    } else if (e.phase === 'rest') {
      if (e.escaped) banner('escape', t(e.tangle ? 'wb.tan.eye' : 'wb.esc.eye'), t(e.tangle ? 'wb.tan.esc' : 'wb.esc.title'), t(e.tangle ? 'wb.tan.escSub' : 'wb.esc.sub'));
      else banner('rest', t(e.tangle ? 'wb.tan.win' : 'wb.rest.eye'), t(G.mode === 'hunt' ? 'wb.hunt.title' : 'wb.rest.title'), t(G.mode === 'hunt' ? 'wb.hunt.sub' : 'wb.rest.sub'));
    }
  });
  on('repairBonus', (e) => { if (wbKind === 'rest') el.wbSub.textContent = t(e.full ? 'wb.rest.full' : 'wb.rest.pts', { n: e.pts.toLocaleString() }); });
  on('tangleWake', () => toast(t('toast.wake'), 'danger'));
  on('tangleAim', () => toast(t('toast.whip'), 'danger'));
  on('tangleSpit', () => toast(t('toast.spit'), 'danger'));
  on('tangleBare', () => toast(t('toast.bare'), 'warn'));
  on('bossLast', (e) => toast(t('toast.bossLast', { n: e.t }), 'warn'));
  on('repaired', () => toast(t('toast.repaired'), 'ok'));
  // Señal del día: al empezar, la transmisión presenta la nave y la anomalía de hoy (4 s)
  on('dailyStart', (sig) => {
    tier = -1;
    banner('daily', t('wb.daily.eye', { n: sig.n }), t(`daily.${sig.anomaly.id}`), t('wb.daily.sub', { ship: G.skin.name, desc: t(`daily.${sig.anomaly.id}.d`) }));
    el.wb.style.setProperty('--c', sig.anomaly.col);
    setTimeout(() => hideBanner('daily'), 4200);
  });
  on('gameover', () => hideBanner());
  on('clean', (e) => {
    cleanPts = e.pts;
    // si no lo recoge el aviso de la oleada siguiente (tras un jefe), sale solo
    queueMicrotask(() => {
      if (cleanPts) toast(`${t('toast.clean')}  +${cleanPts.toLocaleString()}`, 'ok');
      cleanPts = 0;
    });
  });
  // Kessler: avalancha que llega y respiro ganado
  on('kessWarn', (e) => toast(t('toast.kessDrop'), e.n < 3 ? 'danger' : 'warn'));
  on('kessRelief', (e) => toast(t('toast.kessRelief', { n: e.pts.toLocaleString() }), 'ok'));
  // el colapso de Kessler tiene su propio rótulo grande (game/kessler.js): aquí solo el detalle
  on('overload', () => toast(t('toast.overload'), 'danger'));
  on('shieldBreak', () => toast(t('toast.shield'), 'ok'));
  on('planetShield', () => toast(t('toast.pshield'), 'ok'));
  on('powerup', (e) => toast(t(`pu.${e.id}`), 'accent'));
  // Habilidad: el aviso sale junto a su botón, no en el centro de la pantalla
  function abTag(text, tag = el.abTag) {
    tag.textContent = text;
    tag.animate(TAG, { duration: 1500, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  on('ability', (e) => abTag(t(`ab.${e.id}`)));
  on('surgeReady', () => abTag(t('hud.abReady')));
  // Reacción en cadena: pulsos ganados por limpiar la órbita (los de una cadena salen junto
  // a la pieza, en particles.js) y aviso de que se acabaron
  on('pulsesGain', (e) => {
    if (e.x == null) toast(t('toast.pulses', { n: e.n }), 'ok');
    el.ammo.animate(POP, { duration: 220, easing: 'ease-out' });
  });
  on('pulseFail', () => G.modeCfg.pulses && G.pulses <= 0 && toast(t('toast.noPulses'), 'danger'));
  // Logro desbloqueado / misión cumplida: aviso con su medalla en la esquina.
  // Como mucho 2 a la vez (en las primeras partidas se ganan varios juntos y una columna de
  // 6 avisos tapaba el anillo en el celular y los botones en horizontal). Los demás esperan
  // su turno; si se juntan 2 o más en espera, salen en UN aviso resumen («+N más»).
  const ACH_MAX = 2;
  const achQueue = [];
  let achOn = 0;
  function achToast(html, cls = '', name = '') {
    achQueue.push({ html, cls, name });
    achNext();
  }
  function achNext() {
    while (achOn < ACH_MAX && achQueue.length) {
      // si quedarían 2 o más esperando con el hueco que se abre, se resumen todos en uno
      const item = achOn === ACH_MAX - 1 && achQueue.length >= 2 ? achSummary(achQueue.splice(0)) : achQueue.shift();
      achShow(item);
    }
  }
  function achSummary(list) {
    const n = list.length;
    const names = list.map((x) => x.name).filter(Boolean).join(' · ');
    return { html: `<span class="ach-more mono">+${n}</span><div><span class="mono">${t('ach.moreT')}</span><b></b></div>`, cls: 'is-more', text: names };
  }
  function achShow({ html, cls, text }) {
    achOn++;
    const n = document.createElement('div');
    n.className = `ach-toast ${cls}`;
    n.innerHTML = html;
    if (text !== undefined) n.querySelector('b').textContent = text; // nombres (texto plano)
    el.achs.append(n);
    const done = () => {
      n.remove();
      achOn = Math.max(0, achOn - 1);
      achNext();
    };
    n.animate([
      { opacity: 0, transform: 'translateX(24px)' },
      { opacity: 1, transform: 'none', offset: 0.1 },
      { opacity: 1, transform: 'none', offset: 0.88 },
      { opacity: 0, transform: 'translateX(24px)' },
    ], { duration: 3600, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = done;
  }
  on('achievement', (a) => {
    // primer minuto de la primera partida: sin avisos de logro (el informe final los muestra
    // todos juntos), para que el jugador aprenda a jugar sin textos encima
    if (G.firstRun && G.t < 60) return;
    const nm = a.name[getLang()] ?? a.name.en;
    achToast(`${medal(a, 1, true)}<div><span class="mono">${t('ach.toast')}</span><b>${nm}</b></div>`, '', nm);
  });
  // Misión cumplida (la recompensa se reclama en el centro de misiones)
  on('missionDone', (m) => {
    const d = (m.t.d[getLang()] ?? m.t.d.en).replace('{n}', m.goal.toLocaleString());
    achToast(`<span class="mis-toast__ico"><svg viewBox="0 0 24 24">${achIcon(m.t.icon)}</svg></span><div><span class="mono">${t('mis.toast')} · +${m.xp} XP</span><b>${d}</b></div>`, 'is-mission', d);
  });
  on('hit', () => G.opt?.flashes !== false && el.flash.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' }));
  on('lang', () => { prev = {}; });

  // cuenta atrás al volver de la pausa (0 = ocultar)
  const countEl = root.querySelector('[data-hud="count"]');
  function count(n) {
    countEl.hidden = !n;
    if (!n) return;
    countEl.textContent = n;
    countEl.animate([{ opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, offset: 0.35 }, { opacity: 1, scale: 1 }], { duration: 420, easing: 'ease-out' });
  }

  return {
    count,
    update,
    reset() {
      prev = {};
      el.combo.classList.remove('is-on');
      el.comboMult.textContent = '';
      el.toasts.replaceChildren();
      achQueue.length = 0;
      el.wb.classList.remove('is-on');
      wbKind = '';
      const kess = G.mode === 'kessler';
      el.time.hidden = !kess;
      el.lives.hidden = kess;
      el.ammo.hidden = el.ammoBtn.hidden = !G.modeCfg.pulses;
    },
    setBest(v) { el.best.textContent = v.toLocaleString(); },
    show(v) { root.hidden = !v; },
  };
}
