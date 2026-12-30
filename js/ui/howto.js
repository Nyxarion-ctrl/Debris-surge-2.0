// Manual de vuelo (Cómo jugar): rellena las tarjetas con las piezas reales del juego
// (sprites del catálogo), sus puntos y el nombre de la habilidad de la unidad equipada.
import { t } from '../core/i18n.js';
import { onRebake } from '../core/baked.js';
import { prepUi } from '../core/prep.js';
import { TYPES, rockOf } from '../game/entities.js';
import { SPECIAL_ROCKS } from '../config/hazards.js';
import { drawSpecial } from '../game/hazardfx.js';
import { DESIGNS, CATEGORIES } from '../config/debris.js';
import { SKINS } from '../config/skins.js';
import { MODES } from '../config/modes.js';
import { debrisSprite, SPRITE_PAD } from '../game/sprites.js';
import { alive } from '../game/art/live.js';
import { createHowtoAnim } from './howtoAnim.js';

// Pieza representativa de cada familia
const CATS = [['normal', 'n_hull'], ['satellite', 's_cubesat'], ['military', 'm_drone'], ['special', 'x_qchip'], ['ancient', 'a_mask'], ['legendary', 'l_heart'], ['oddity', 'o_duck']];
const HAZ = [['toxic', 't_drum', '#b4ff1f'], ['meteor', 'h_magma', '#ff5a0a'], ['hulk', 'hulk', '#a78bfa'], ['unstable', 'unstable', '#f43f5e']];
const TOX = ['t_biobag', 't_canister', 't_drum', 't_nano', 't_coolant', 't_sludge', 't_rtg', 't_rod'];
const MET = ['h_pebble', 'h_iron', 'h_pallasite', 'h_carbon', 'h_comet', 'h_magma', 'h_binary', 'h_bolide'];
// Química de los choques: par de piezas y clave del texto (chemistry.js)
const CHEM = [['h_iron', 'h_pebble', 'mm'], ['h_magma', 't_drum', 'mt'], ['h_iron', 'hulk', 'mh'], ['h_carbon', 'unstable', 'mu'], ['t_drum', 't_rtg', 'tt'], ['t_sludge', 'hulk', 'th'], ['t_nano', 'unstable', 'tu'], ['hulk', 'hulk', 'hh'], ['hulk', 'unstable', 'hu'], ['unstable', 'unstable', 'uu'],
  // lo que sueltan los peligros contra otras piezas (hazardfx.js) y fuego contra hielo
  ['h_magma', 'h_comet', 'mc'], ['h_pebble', 't_canister', 'ft'], ['t_drum', 'n_hull', 'an'], ['t_sludge', 'n_hull', 'sn'], ['h_magma', 't_coolant', 'lc'], ['t_drum', 't_coolant', 'ac'], ['t_rtg', 'unstable', 'ru']];
// Meteoros especiales: roca propia de cada habilidad, en vivo como en la partida
const SP = ['volatile', 'shrapnel', 'splitter', 'energy'];
const SP_S = 64; // lado de su lienzo (px)
const PU = [['field', 'pu_field', '#22d3ee'], ['shield', 'pu_shield', '#34d399'], ['overcharge', 'pu_over', '#fde047'], ['slow', 'pu_slow', '#c084fc'], ['double', 'pu_double', '#f59e0b'], ['planet', 'pu_planet', '#60a5fa']];

// Los ~65 dibujos del manual entran de a poco (core/prep.js): abrirlo no congela la pantalla
const paint = (cv, id, S) => prepUi(() => paintNow(cv, id, S));
function paintNow(cv, id, S = 76) {
  const type = TYPES[id];
  if (!type) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = S * dpr;
  const g = cv.getContext('2d');
  const r = S * 0.3 * dpr;
  const img = debrisSprite(type, 0, r, 0, true);
  const hs = SPRITE_PAD * r;
  g.translate((S * dpr) / 2, (S * dpr) / 2);
  if (!type.pu) g.rotate(-0.35); // las mejoras van derechas
  g.drawImage(img, -hs, -hs, hs * 2, hs * 2);
  alive(g, type, 0, r, 0.3);
}

// Cifras de la portada: salen de los datos del juego, así no se quedan viejas
const NUM = { cats: CATS.length, designs: DESIGNS.length, hazards: TOX.length + MET.length + 2, units: SKINS.length, modes: MODES.length };

const range = (cat) => {
  const p = DESIGNS.filter((d) => d.cat === cat).map((d) => d.pts);
  const lo = Math.min(...p);
  const hi = Math.max(...p);
  return lo === hi ? `+${lo}` : `+${lo}–${hi}`;
};

export function createHowto(root, getSkin) {
  const $ = (s) => root.querySelector(s);
  let built = '';
  onRebake(() => { built = ''; });
  // ÍNDICE: un botón por sección, siempre a la vista bajo el título; marca la que se está leyendo
  const nav = $('[data-ht="nav"]');
  const secs = [...root.querySelectorAll('.ht-sec')];
  const head = root.querySelector('.panel__head');
  const topOf = (i) => secs[i].getBoundingClientRect().top - head.getBoundingClientRect().bottom - 12;
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ht-go]');
    if (b) root.scrollTo({ top: root.scrollTop + topOf(+b.dataset.htGo), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  let now = -1;
  let wait = false;
  function spy() {
    wait = false;
    let i = secs.length - 1;
    while (i >= 0 && topOf(i) > 24) i--;
    if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) i = secs.length - 1;
    if (i === now) return;
    nav.children[now]?.classList.remove('is-on');
    now = i;
    const b = nav.children[i];
    if (!b) return;
    b.classList.add('is-on');
    nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }
  root.addEventListener('scroll', () => {
    if (!wait) requestAnimationFrame(spy);
    wait = true;
  }, { passive: true });
  const anim = createHowtoAnim($('[data-ht="anim"]'), $('[data-ht="cap"]'), $('[data-ht="dots"]'), getSkin);

  // Los cuatro especiales laten, brillan y chispean igual que en vuelo. Solo se dibujan
  // mientras su fila está a la vista, a 30 por segundo
  const spBox = $('[data-ht="sp"]');
  const rocks = SP.map((k, i) => ({ x: 0, y: 0, vx: 0, vy: 0, r: SP_S * 0.29, rot: 0, seed: i * 0.23, variant: 0, cls: 'medium', special: k, type: rockOf(TYPES[SPECIAL_ROCKS[k].on], k) }));
  let spOn = false;
  let spRaf = 0;
  let spAt = 0;
  function liveSpecials() {
    spRaf = 0;
    if (!spOn || document.body.dataset.screen !== 'howto') return;
    spRaf = requestAnimationFrame(liveSpecials);
    const now = performance.now();
    if (now - spAt < 30) return;
    spAt = now;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    spBox.querySelectorAll('canvas').forEach((cv, i) => {
      const g = cv.getContext('2d');
      const n = SP_S * dpr;
      if (cv.width !== n) cv.width = cv.height = n;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, n, n);
      g.setTransform(dpr, 0, 0, dpr, n / 2, n / 2);
      rocks[i].rot = now * 0.0003 + i;
      drawSpecial(g, rocks[i], now / 1000, dpr);
    });
  }
  new IntersectionObserver(([e]) => {
    spOn = e.isIntersecting;
    if (spOn && !spRaf) liveSpecials();
  }, { root }).observe(spBox);

  function build() {
    const lang = document.documentElement.lang;
    if (built !== lang) {
      built = lang;
      nav.innerHTML = secs.map((s, i) => `<button class="ach-tab" data-ht-go="${i}">${t(s.querySelector('.ht-h b').dataset.i18n)}</button>`).join('');
      root.querySelectorAll('[data-ht-n]').forEach((b) => { b.textContent = NUM[b.dataset.htN]; });
      $('[data-ht="cats"]').innerHTML = CATS.map(([c], i) => `<li style="--c:${CATEGORIES[c].color}">
        <span class="ht-card__n mono">0${i + 1}</span>
        <canvas class="ht-card__img" data-ht-img="${i}"></canvas>
        <b>${t(`ht.cat.${c}`)}</b><span class="ht-card__pts mono">${range(c)} ${t('ht.ptsShort')}</span>
        <p>${t(`ht.cat.${c}.d`)}</p></li>`).join('');
      $('[data-ht="haz"]').innerHTML = HAZ.map(([k, , col]) => `<li style="--c:${col}">
        <canvas class="ht-card__img"></canvas><b>${t(`ht.haz.${k}`)}</b><span class="ht-card__pts mono">${t(`ht.haz.${k}.tag`)}</span>
        <p>${t(`ht.haz.${k}.d`)}</p></li>`).join('');
      $('[data-ht="pu"]').innerHTML = PU.map(([k, , col]) => `<li style="--c:${col}">
        <canvas class="ht-card__img"></canvas><b>${t(`pu.${k}`)}</b>
        <p>${t(`ht.pu.${k}.d`)}</p></li>`).join('');
      $('[data-ht="puNote"]').innerHTML = `${t('pw.note')} ${SKINS.map((s) => `<b>${s.name}</b> ${t(`pw.${s.model}`)}`).join(' · ')}`;
      root.querySelectorAll('[data-ht="cats"] canvas').forEach((cv, i) => paint(cv, CATS[i][1]));
      root.querySelectorAll('[data-ht="haz"] canvas').forEach((cv, i) => paint(cv, HAZ[i][1]));
      root.querySelectorAll('[data-ht="pu"] canvas').forEach((cv, i) => paint(cv, PU[i][1]));
      // choques y destrucción: qué suelta cada tóxico, qué hace cada meteoro y la química
      const mini = (ids, k) => ids.map((id) => `<li><canvas></canvas><b>${t(`ht.n.${id}`)}</b><p>${t(`ht.${k}.${id}`)}</p></li>`).join('');
      $('[data-ht="tox"]').innerHTML = mini(TOX, 'tox');
      $('[data-ht="met"]').innerHTML = mini(MET, 'met');
      $('[data-ht="sp"]').innerHTML = SP.map((k) => `<li class="ht-sp ht-sp--${k}"><canvas></canvas><b>${t(`ht.spn.${k}`)}</b><p>${t(`ht.sp.${k}`)}</p></li>`).join('');
      $('[data-ht="chem"]').innerHTML = CHEM.map(([, , k]) => `<li><span class="ht-chem__pair"><canvas></canvas><i>+</i><canvas></canvas></span><p>${t(`ht.chem.${k}`)}</p></li>`).join('');
      root.querySelectorAll('[data-ht="tox"] canvas').forEach((cv, i) => paint(cv, TOX[i], 44));
      root.querySelectorAll('[data-ht="met"] canvas').forEach((cv, i) => paint(cv, MET[i], 44));
      root.querySelectorAll('[data-ht="chem"] li').forEach((li, i) => li.querySelectorAll('canvas').forEach((cv, j) => paint(cv, CHEM[i][j], 36)));
    }
    anim.start();
    if (!spRaf) liveSpecials();
    const sk = getSkin();
    $('[data-ht="ability"]').textContent = `${sk.name} · ${t(`ab.${sk.ability.id}`)}`;
    $('[data-ht="cargo"]').textContent = `${t(`cargo.${sk.model}`)} — ${t(`cargo.${sk.model}.d`)}`;
    root.scrollTop = 0;
    nav.scrollLeft = 0;
    now = -1;
    nav.querySelector('.is-on')?.classList.remove('is-on');
  }

  return { open: build, anim };
}
