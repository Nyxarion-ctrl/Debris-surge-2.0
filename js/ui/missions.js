// Centro de misiones: tarjeta de piloto (rango + XP), misiones diarias y semanales con
// recompensa que se reclama, cambio de una misión diaria y bonos por completarlas todas.
import { t, getLang } from '../core/i18n.js';
import { achIcon } from './achIcons.js';
import { missionList, claim, reroll, canReroll, pilot, resetsIn, bonusGot } from '../game/missions.js';
import { XP, RANKS } from '../config/missions.js';
import { MISSION_SCRAP } from '../config/economy.js';
import { pilotHead, pilotStats } from './profile.js';

const TIER_COL = ['#34d399', '#38bdf8', '#f472b6', '#fbbf24'];

// Insignia de rango: hexágono con galones (y estrellas en los rangos altos)
export function insignia(i, col, size = 64) {
  const chev = i === 0 ? 0 : ((i - 1) % 3) + 1;
  const stars = i >= 10 ? 3 : i >= 7 ? 2 : i >= 4 ? 1 : 0;
  const top = stars ? 40 : 34;
  let g = '';
  for (let k = 0; k < chev; k++) {
    const y = top + k * 7;
    g += `<path d="M20 ${y} 32 ${y - 6} 44 ${y}" />`;
  }
  if (!chev) g += '<circle cx="32" cy="36" r="3.2" fill="currentColor" stroke="none"/>';
  const star = (cx, cy, r) => {
    let d = '';
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const rr = k % 2 ? r * 0.45 : r;
      d += `${k ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
    }
    return `<path d="${d}z" fill="currentColor" stroke="none"/>`;
  };
  const sx = stars === 1 ? [32] : stars === 2 ? [26, 38] : [22, 32, 42];
  if (stars) g += sx.map((x, k) => star(x, stars === 3 && k === 1 ? 21 : 23, stars === 3 && k === 1 ? 4.6 : 3.8)).join('');
  const laurel = i >= 10 ? '<path d="M14 40c0 8 6 14 14 15M50 40c0 8-6 14-14 15" stroke-dasharray="2 2.6"/>' : '';
  return `<svg class="insig" viewBox="0 0 64 64" width="${size}" height="${size}" style="--rc:${col}" aria-hidden="true">
    <defs><linearGradient id="ig${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".32"/><stop offset="1" stop-color="${col}" stop-opacity=".04"/></linearGradient></defs>
    <path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill="url(#ig${i})" stroke="${col}" stroke-width="1.6"/>
    <path d="M32 9 52 20.5v23L32 55 12 43.5v-23z" fill="none" stroke="${col}" stroke-opacity=".35" stroke-width=".8" stroke-dasharray="1.5 3"/>
    <g fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="color:${col}">${g}${laurel}</g>
  </svg>`;
}

const fmtT = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return d ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}:${p(m)}:${p(ss)}`;
};
const num = (n) => n.toLocaleString();

// Tarjeta de piloto: indicativo (editable solo en la pantalla Perfil), rango, XP y
// (opcional) cifras de carrera
export function pilotCard(cls = '', save = null, stats = false, edit = false) {
  const P = pilot();
  const L = getLang();
  const name = (r) => r.n[L] ?? r.n.en;
  return `<div class="pilot ${cls}" style="--rc:${P.cur.col}">
    ${insignia(P.i, P.cur.col, 72)}
    <div class="pilot__info">
      ${save ? pilotHead(save, edit) : ''}
      <span class="label mono">${t('mis.rank')} · ${P.i + 1}/${RANKS.length}</span>
      <b class="pilot__rank">${name(P.cur)}</b>
      <div class="pilot__bar"><i style="width:${(P.p * 100).toFixed(1)}%"></i></div>
      <div class="pilot__xp mono"><span>${num(P.xp)} XP</span><span>${P.next ? t('mis.next', { r: name(P.next), n: num(P.next.xp - P.xp) }) : t('mis.max')}</span></div>
    </div>
    ${save && stats ? pilotStats(save) : ''}
  </div>`;
}

export function createMissions(root, getSave) {
  const body = root.querySelector('[data-mis="body"]');
  const chip = root.querySelector('[data-mis="chip"]');
  let timer = 0;

  function card(m) {
    const L = getLang();
    const col = TIER_COL[m.tier];
    const pct = (m.value / m.goal) * 100;
    const state = m.claimed ? 'claimed' : m.done ? 'done' : 'todo';
    let act = '';
    if (m.claimed) act = `<span class="mis__ok" title="${t('mis.claimed')}"><svg class="i"><use href="#i-check"/></svg></span>`;
    else if (m.done) act = `<button class="mis__claim mono" data-mis-claim="${m.key}">${t('mis.claim')}<small>+${m.xp} XP · ${m.scrap} ⬡</small></button>`;
    else if (m.kind === 'day' && canReroll()) act = `<button class="mis__reroll" data-mis-reroll="${m.slot}" title="${t('mis.reroll')}" aria-label="${t('mis.reroll')}"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg></button>`;
    return `<li class="mis" data-state="${state}" style="--c:${col}">
      <span class="mis__ico"><svg viewBox="0 0 24 24">${achIcon(m.t.icon)}</svg></span>
      <div class="mis__body">
        <div class="mis__top"><span class="mis__tier mono">${t(m.kind === 'week' ? 'mis.tierW' : `mis.tier${m.tier}`)}</span><span class="mis__xp mono">+${m.xp} XP · ${m.scrap} ⬡</span></div>
        <p>${(m.t.d[L] ?? m.t.d.en).replace('{n}', num(m.goal))}</p>
        <div class="mis__bar"><i style="width:${pct.toFixed(1)}%"></i></div>
        <div class="mis__foot mono"><span>${num(m.value)} / ${num(m.goal)}</span><span>${Math.floor(pct)}%</span></div>
      </div>
      <div class="mis__act">${act}</div>
    </li>`;
  }

  function bonus(list, key, xp, claimed, scrap) {
    const n = list.filter((m) => m.claimed).length;
    const all = n === list.length;
    const pips = list.map((m) => `<i class="${m.claimed ? 'on' : m.done ? 'half' : ''}"></i>`).join('');
    const btn = claimed
      ? `<span class="mis-bonus__got mono"><svg class="i"><use href="#i-check"/></svg>${t('mis.claimed')}</span>`
      : `<button class="mis-bonus__btn mono" data-mis-claim="${key}" ${all ? '' : 'disabled'}>+${xp} XP · ${scrap} ⬡</button>`;
    return `<div class="mis-bonus ${claimed ? 'is-got' : all ? 'is-ready' : ''}"><span class="mis-bonus__pips">${pips}</span><span class="mis-bonus__txt">${t(key === 'db' ? 'mis.bonusD' : 'mis.bonusW')}</span>${btn}</div>`;
  }

  function render() {
    const { daily, weekly } = missionList();
    const R = resetsIn();
    const claimedD = bonusGot('db');
    const claimedW = bonusGot('wb');
    body.innerHTML = `
      ${pilotCard('', getSave(), true)}
      <section class="mis-sec">
        <header class="mis-sec__head">
          <h3><span class="ht-num mono">01</span>${t('mis.daily')}</h3>
          <span class="mis-timer mono"><svg class="i"><use href="#i-clock"/></svg><span data-mis-t="day">${fmtT(R.day)}</span></span>
        </header>
        <ul class="mis-grid">${daily.map(card).join('')}</ul>
        ${bonus(daily, 'db', XP.dailyBonus, claimedD, MISSION_SCRAP.dailyBonus)}
        <p class="mis-hint">${t(canReroll() ? 'mis.rerollHint' : 'mis.rerollUsed')}</p>
      </section>
      <section class="mis-sec">
        <header class="mis-sec__head">
          <h3><span class="ht-num mono">02</span>${t('mis.weekly')}</h3>
          <span class="mis-timer mono"><svg class="i"><use href="#i-clock"/></svg><span data-mis-t="week">${fmtT(R.week)}</span></span>
        </header>
        <ul class="mis-grid">${weekly.map(card).join('')}</ul>
        ${bonus(weekly, 'wb', XP.weeklyBonus, claimedW, MISSION_SCRAP.weeklyBonus)}
      </section>`;
    const P = pilot();
    chip.textContent = `${num(P.xp)} XP`;
  }

  body.addEventListener('click', (e) => {
    const c = e.target.closest('[data-mis-claim]');
    const r = e.target.closest('[data-mis-reroll]');
    if (c) {
      const gain = claim(c.dataset.misClaim);
      if (gain) {
        render();
        float(body.querySelector(`[data-mis-claim="${c.dataset.misClaim}"]`) ?? body.querySelector('.pilot'), `+${gain} XP`);
        const card = body.querySelector('.pilot');
        card?.animate([{ boxShadow: '0 0 0 0 var(--rc)' }, { boxShadow: '0 0 0 2px var(--rc), 0 0 40px -6px var(--rc)' }, { boxShadow: '0 0 0 0 var(--rc)' }], { duration: 900 });
      }
    } else if (r && reroll(+r.dataset.misReroll)) {
      render();
      body.querySelectorAll('.mis')[+r.dataset.misReroll]?.animate([{ opacity: 0, transform: 'rotateX(80deg)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  });

  function float(anchor, text) {
    const host = root.querySelector('.panel');
    const a = (anchor ?? host).getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const n = document.createElement('span');
    n.className = 'xp-float mono';
    n.textContent = text;
    n.style.left = `${a.left - h.left + a.width / 2}px`;
    n.style.top = `${a.top - h.top + host.scrollTop}px`;
    host.append(n);
    n.animate([{ opacity: 0, transform: 'translate(-50%, 0)' }, { opacity: 1, transform: 'translate(-50%, -26px)', offset: 0.25 }, { opacity: 0, transform: 'translate(-50%, -60px)' }], { duration: 1200, easing: 'ease-out' }).onfinish = () => n.remove();
  }

  return {
    open() {
      render();
      root.scrollTop = 0;
      clearInterval(timer);
      timer = setInterval(() => {
        if (!root.classList.contains('is-active')) return clearInterval(timer);
        const R = resetsIn();
        const d = root.querySelector('[data-mis-t="day"]');
        const w = root.querySelector('[data-mis-t="week"]');
        if (R.day < 1000 || R.week < 1000) return render();
        if (d) d.textContent = fmtT(R.day);
        if (w) w.textContent = fmtT(R.week);
      }, 1000);
    },
  };
}
