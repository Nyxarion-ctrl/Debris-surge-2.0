// Hangar · Estación orbital: bahía central con la unidad en su plataforma (o su demostración),
// expediente técnico (clase, rareza, descripción, habilidad, características, requisitos) y
// la rejilla con las 10 unidades. Todo sale de js/config/skins.js (fuente única).
import { prepUi } from '../core/prep.js';
import { SKINS, RARITY, getSkin, isUnlocked, reqValue, dressed, hasFounder, finishOf, ownsFinish } from '../config/skins.js';
import { FINISH_SHOP } from '../config/economy.js';
import { trialCost } from '../game/economy.js';
import { canBuy, priceOf, canLink } from '../core/platform.js';
import { SUPPORT_URL } from '../config/edition.js';
import { t } from '../core/i18n.js';
import { drawSatellite, drawSilhouette } from '../game/ship.js';
import { createDemo } from './demo.js';

const STATS = ['field', 'pulse', 'energy', 'speed'];
// Valor REAL que usa el juego (player.js): multiplicador sobre la base (Orbital Recon = 1)
const statOf = (sk, k) => (k === 'speed' ? (sk.motion.follow + sk.motion.speed) / 2 : sk.stats[k]);
// Escala de las barras: de 0.7 (vacía) a 1.35 (llena). La base (1) queda en ~46 % con una
// marca, así se ve a simple vista qué está por encima o por debajo de lo normal.
const S_MIN = 0.7;
const S_MAX = 1.35;
const fill = (v) => Math.max(0.04, Math.min(1, (v - S_MIN) / (S_MAX - S_MIN)));
const BASE_AT = fill(1);
const delta = (v) => {
  const p = Math.round((v - 1) * 100);
  return p === 0 ? '±0 %' : `${p > 0 ? '+' : '−'}${Math.abs(p)} %`;
};

// Prepara un <canvas> a su tamaño CSS y devuelve el contexto con el origen en el centro.
// El tamaño CSS se vuelve a leer cada 30 llamadas (leerlo en cada fotograma obligaba al
// navegador a recalcular el diseño de la página si había cambiado algo)
function fit(canvas) {
  if (!canvas.fitW || (canvas.fitN = (canvas.fitN ?? 0) + 1) % 30 === 0) {
    canvas.fitW = canvas.clientWidth;
    canvas.fitH = canvas.clientHeight;
  }
  const w = canvas.fitW;
  const h = canvas.fitH;
  if (!w || !h) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.round(w * dpr);
  const ch = Math.round(h * dpr);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cw, ch);
  return { g, w: cw, h: ch, dpr };
}

// Nave centrada en un canvas (menú, tarjetas, catálogo). locked → silueta
export function drawPreview(canvas, skin, rt, zoom = 1, locked = false) {
  const c = fit(canvas);
  if (!c) return;
  const s = (Math.min(c.w, c.h) / 9) * zoom; // 9 u de lado: el halo cabe sin cortarse
  c.g.setTransform(s, 0, 0, s, c.w / 2, c.h / 2);
  if (locked) drawSilhouette(c.g, skin, '#02040a', `${RARITY[skin.rarity].color}bb`); // negra, con el filo de su rareza
  else drawSatellite(c.g, skin, rt, 0);
}

// Bahía de la estación: suelo en perspectiva, foco de luz, plataforma y la unidad flotando.
function drawBay(canvas, skin, rt, locked, intro) {
  const c = fit(canvas);
  if (!c) return;
  const { g, w, h } = c;
  const rc = RARITY[skin.rarity].color;
  const cx = w / 2;
  const py = h * 0.74;
  // Rejilla del suelo
  g.strokeStyle = 'rgba(148,163,184,.12)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = -8; i <= 8; i++) {
    g.moveTo(cx + i * w * 0.02, py - h * 0.05);
    g.lineTo(cx + i * w * 0.12, h);
  }
  for (let k = 0; k < 6; k++) {
    const y = py - h * 0.05 + (h * 0.32) * (k / 5) ** 1.6;
    g.moveTo(0, y);
    g.lineTo(w, y);
  }
  g.stroke();
  // Haz del foco
  const beam = g.createLinearGradient(0, 0, 0, py);
  beam.addColorStop(0, 'rgba(255,255,255,0)');
  beam.addColorStop(1, `${rc}33`);
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(cx - w * 0.06, 0);
  g.lineTo(cx + w * 0.06, 0);
  g.lineTo(cx + w * 0.26, py);
  g.lineTo(cx - w * 0.26, py);
  g.closePath();
  g.fill();
  // Plataforma con anillos de holograma
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.ellipse(cx, py, w * (0.22 + i * 0.06), h * (0.045 + i * 0.012), 0, 0, Math.PI * 2);
    g.strokeStyle = i ? `${rc}${i === 1 ? '66' : '33'}` : rc;
    g.lineWidth = (3 - i) * c.dpr * 0.6;
    g.stroke();
  }
  const pad = g.createRadialGradient(cx, py, 0, cx, py, w * 0.22);
  pad.addColorStop(0, `${rc}55`);
  pad.addColorStop(1, `${rc}00`);
  g.fillStyle = pad;
  g.beginPath();
  g.ellipse(cx, py, w * 0.22, h * 0.045, 0, 0, Math.PI * 2);
  g.fill();
  // Marcas giratorias sobre la plataforma
  g.strokeStyle = `${rc}aa`;
  g.lineWidth = 2 * c.dpr;
  for (let i = 0; i < 6; i++) {
    const a = rt * 0.6 + (i / 6) * Math.PI * 2;
    g.beginPath();
    g.ellipse(cx, py, w * 0.25, h * 0.055, 0, a, a + 0.25);
    g.stroke();
  }
  // Unidad: entra con escala y destello al seleccionarla
  const k = Math.min(1, intro / 0.45);
  const ease = 1 - (1 - k) ** 3;
  const s = (Math.min(w, h * 1.25) / 9.5) * (0.82 + 0.18 * ease);
  const y = h * 0.44 + Math.sin(rt * 1.4) * h * 0.012;
  g.globalAlpha = ease;
  g.setTransform(s, 0, 0, s, cx, y);
  if (locked) drawSilhouette(g, skin, '#060a14', `${rc}88`);
  else drawSatellite(g, skin, rt, 0, 0.25, 0);
  g.globalAlpha = 1;
  if (k < 1) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = rc;
    g.globalAlpha = 1 - k;
    g.lineWidth = 3 * c.dpr;
    g.beginPath();
    g.ellipse(cx, py, w * (0.1 + k * 0.4), h * (0.02 + k * 0.08), 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}

// Texto de cada condición de desbloqueo con su progreso actual
export function reqLines(sk, save) {
  if (!sk.req) return [];
  return sk.req.map((r) => {
    const v = Math.min(reqValue(r.kind, save), r.n);
    return { text: t(`req.${r.kind}`, { n: r.n.toLocaleString() }), v, n: r.n, done: v >= r.n };
  });
}

export function abilityChips(sk) {
  const ab = sk.ability;
  const range = ab.radius ?? ab.length ?? ab.range ?? ab.ring ?? 0;
  return [
    [t('hangar.range'), `${Math.round(range * 100)} km`],
    [t('hangar.dur'), `${ab.dur.toLocaleString()} s`],
    [t('hangar.charge'), `×${(1 / sk.charge).toFixed(2)}`],
  ];
}

export function createHangar(root, { equip, getSave, getEquipped, trial, canRewarded, buyFounder, setFinish, toast }) {
  const q = (k) => root.querySelector(`[data-hangar="${k}"]`);
  const grid = q('grid');
  // Barras de características: se crean una vez y luego solo cambian de valor, así la
  // transición entre unidades es fluida (antes se rehacían y saltaban sin animación)
  let statLang = '';
  function renderStats(sk) {
    const box = q('stats');
    const lang = t('hangar.field');
    if (statLang !== lang || box.children.length !== STATS.length) {
      statLang = lang;
      box.style.setProperty('--base', BASE_AT.toFixed(3));
      box.innerHTML = STATS.map((k) => `<div class="stat" data-stat="${k}" title="${t(`hangar.${k}H`)}">
        <dt>${t(`hangar.${k}`)}</dt>
        <dd><i></i></dd>
        <span class="stat__v mono"></span></div>`).join('');
    }
    for (const k of STATS) {
      const v = statOf(sk, k);
      const row = box.querySelector(`[data-stat="${k}"]`);
      row.querySelector('i').style.transform = `scaleX(${fill(v).toFixed(3)})`;
      row.dataset.trend = v > 1.005 ? 'up' : v < 0.995 ? 'down' : 'base';
      row.querySelector('.stat__v').textContent = delta(v);
    }
  }
  const stage = q('preview');
  const demoCanvas = q('demo');
  const demo = createDemo(demoCanvas);
  let sel = 'recon';
  let view = 'model';
  let intro = 0;
  let lastRt = 0;

  function build() {
    const save = getSave();
    q('count').textContent = `${SKINS.filter((k) => isUnlocked(k, save)).length} / ${SKINS.length}`;
    grid.replaceChildren(...SKINS.map((sk, i) => {
      const li = document.createElement('li');
      const locked = !isUnlocked(sk, save);
      li.innerHTML = `<button class="skin-card${locked ? ' is-locked' : ''}" data-action="pick" data-id="${sk.id}"
        style="--c1:${sk.colors.a};--c2:${sk.colors.b};--rc:${RARITY[sk.rarity].color}">
        <span class="skin-card__n mono">${String(i + 1).padStart(2, '0')}</span><canvas></canvas>
        <span class="skin-card__name">${sk.name}</span>
        ${locked ? '<svg class="i skin-card__lock"><use href="#i-lock"/></svg>' : ''}</button>`;
      return li;
    }));
    // Las miniaturas se dibujan una vez, ya con el layout calculado, de una en una (core/prep.js)
    grid.querySelectorAll('.skin-card').forEach((b) => {
      const sk = dressed(getSkin(b.dataset.id), getSave());
      prepUi(() => b.isConnected && drawPreview(b.querySelector('canvas'), sk, 0.4, 1.25, b.classList.contains('is-locked')));
    });
  }

  function setView(v) {
    const sk = getSkin(sel);
    view = v; // la demostración se puede ver aunque la unidad siga bloqueada
    root.querySelectorAll('[data-action="hview"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === v));
    const showDemo = v === 'demo';
    stage.hidden = showDemo;
    demoCanvas.hidden = !showDemo;
    q('lock').hidden = true;
    q('demoCap').hidden = !showDemo;
    // sin desbloquear, la nave es una silueta también aquí: su diseño se descubre volándola
    if (showDemo) demo.start(dressed(sk, getSave()), !isUnlocked(sk, getSave()));
    else demo.stop();
  }

  function select(id) {
    sel = id;
    intro = 0;
    const sk = getSkin(id);
    const save = getSave();
    const locked = !isUnlocked(sk, save);
    const equipped = getEquipped() === id;
    const rc = RARITY[sk.rarity].color;
    root.style.setProperty('--c1', sk.colors.a);
    root.style.setProperty('--c2', sk.colors.b);
    root.style.setProperty('--rc', rc);
    const idx = SKINS.indexOf(sk) + 1;
    q('code').textContent = t('hangar.unit', { n: String(idx).padStart(2, '0'), t: SKINS.length });
    q('name').textContent = sk.name;
    q('cls').textContent = t(`cls.${sk.cls}`);
    q('rarity').textContent = t(`rarity.${sk.rarity}`);
    q('desc').textContent = t(`skin.${sk.id}.d`);
    q('abName').textContent = t(`ab.${sk.ability.id}`);
    q('abDesc').textContent = t(`ab.${sk.ability.id}.d`);
    q('cgName').textContent = t(`cargo.${sk.model}`);
    q('cgDesc').textContent = t(`cargo.${sk.model}.d`);
    q('abChips').innerHTML = abilityChips(sk).map(([k, v]) => `<span class="chip"><b>${k}</b> ${v}</span>`).join('') + `<span class="chip"><b>${t('pw.title')}</b> ${t(`pw.${sk.model}`)}</span>`;
    renderStats(sk);
    const lines = reqLines(sk, save);
    const req = q('req');
    req.dataset.state = locked ? 'locked' : 'open';
    req.innerHTML = locked
      ? `<h4>${t('hangar.reqTitle')}</h4>${lines.map((l) => `<div class="req__row${l.done ? ' is-done' : ''}">
          <span>${l.text}</span><span class="mono">${l.v.toLocaleString()}/${l.n.toLocaleString()}</span>
          <i style="--p:${(l.v / l.n).toFixed(3)}"></i></div>`).join('')}`
      : `<h4>${t('hangar.unlockedTitle')}</h4>`;
    q('lockReq').innerHTML = lines.map((l) => `<li class="${l.done ? 'is-done' : ''}">${l.text}</li>`).join('');
    const btn = q('equip');
    btn.disabled = locked || equipped;
    btn.textContent = t(locked ? 'hangar.locked' : equipped ? 'hangar.equipped' : 'hangar.equip');
    // Prueba de una unidad bloqueada: la primera de cada una es gratis; las demás, con
    const tb = q('trial');
    // anuncio (donde la plataforma lo permite) o con chatarra
    const cost = trialCost(save, id);
    tb.hidden = !locked;
    q('trialCost').textContent = cost && !canRewarded() ? t('hangar.trialPay', { n: cost }) : t(cost ? 'hangar.trialAd' : 'hangar.trialFree');
    tb.disabled = !!cost && !canRewarded() && save.scrap < cost;
    q('trialHint').hidden = tb.hidden;
    renderShop(sk, locked);
    grid.querySelectorAll('.skin-card').forEach((b) => {
      b.classList.toggle('is-selected', b.dataset.id === id);
      b.classList.toggle('is-equipped', b.dataset.id === getEquipped());
    });
    // Animación de presentación del expediente
    const dossier = q('dossier');
    dossier.classList.remove('is-in');
    void dossier.offsetWidth;
    dossier.classList.add('is-in');
    setView(view);
  }

  // Pack Fundador y acabados: compra (CrazyGames), apoyo (itch/web) o selector si ya lo tiene
  function renderShop(sk, locked) {
    renderFounder(sk, locked);
    const box = q('shop');
    const save = getSave();
    // acabados que tiene de esta nave (los del taller y el Fundador) y el camino para conseguir más
    if (locked) return;
    const fin = finishOf(sk.id, save);
    const own = ['', ...FINISH_SHOP.map((x) => x.id), 'fundador'].filter((f) => !f || ownsFinish(save, sk.id, f));
    box.hidden = false;
    box.insertAdjacentHTML('beforeend', `<div class="shop__fin"><span class="mono">${t('shop.finish')}</span>
      ${own.length > 1 ? `<div class="seg">${own.map((f) => `<button class="seg__btn" data-action="finish" data-fin="${f}" aria-pressed="${fin === f}">${t(`shop.fin.${f || 'orig'}`)}</button>`).join('')}</div>` : ''}
      <button class="day__link mono" data-action="open" data-target="workshop" data-look="${sk.id}">${t('shop.more')}</button></div>`);
  }
  function renderFounder(sk, locked) {
    const box = q('shop');
    const save = getSave();
    const owned = hasFounder(save);
    if (owned) {
      box.hidden = locked;
      box.innerHTML = `<p class="shop__own mono">★ ${t('shop.owned')}</p><p>${t('shop.ownedD')}</p>`;
      return;
    }
    if (canBuy()) {
      box.hidden = false;
      const price = priceOf();
      box.innerHTML = `<h4>${t('shop.founder')}</h4><p>${t('shop.founderD')}</p>
        <button class="btn btn--gold" data-action="buyFounder">${t('shop.buy')}${price ? ` · ${price}` : ''}</button>`;
      return;
    }
    if (canLink() && SUPPORT_URL) {
      box.hidden = false;
      box.innerHTML = `<h4>${t('shop.founder')}</h4><p>${t('shop.founderD')} ${t('shop.supportD')}</p>
        <a class="btn btn--gold" href="${SUPPORT_URL}" target="_blank" rel="noopener noreferrer">${t('shop.support')}</a>`;
      return;
    }
    box.hidden = true;
    box.innerHTML = '';
  }

  return {
    open() {
      build();
      view = 'model';
      select(getEquipped());
    },
    close() { demo.stop(); },
    select,
    view: setView,
    equip() {
      equip(sel);
      select(sel);
    },
    async trial() {
      const b = q('trial');
      b.disabled = true;
      if (!(await trial(sel, !canRewarded()))) {
        b.disabled = false;
        toast?.('ad.none');
      }
    },
    async buy() {
      const b = root.querySelector('[data-action="buyFounder"]');
      if (b) b.disabled = true;
      if (await buyFounder()) {
        build();
        select(sel);
      } else {
        if (b) b.disabled = false;
        toast?.('shop.fail');
      }
    },
    finish(fin) {
      setFinish(sel, fin);
      build();
      select(sel);
    },
    tick(rt) {
      const dt = lastRt ? Math.min(0.05, rt - lastRt) : 0;
      lastRt = rt;
      intro += dt;
      const sk = getSkin(sel);
      if (!demoCanvas.hidden) demo.tick(rt);
      else drawBay(stage, dressed(sk, getSave()), rt, !isUnlocked(sk, getSave()), intro);
    },
  };
}
