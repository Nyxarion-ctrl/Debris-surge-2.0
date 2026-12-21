// Manual de vuelo (Cómo jugar): rellena las tarjetas con las piezas reales del juego
// (sprites del catálogo), sus puntos y el nombre de la habilidad de la unidad equipada.
import { t } from '../core/i18n.js';
import { TYPES } from '../game/entities.js';
import { DESIGNS, CATEGORIES } from '../config/debris.js';
import { debrisSprite, SPRITE_PAD } from '../game/sprites.js';
import { createHowtoAnim } from './howtoAnim.js';

// Pieza representativa de cada familia
const CATS = [['normal', 'n_hull'], ['satellite', 's_cubesat'], ['military', 'm_drone'], ['special', 'x_qchip'], ['ancient', 'a_mask'], ['legendary', 'l_heart'], ['oddity', 'o_duck']];
const HAZ = [['toxic', 't_drum', '#a3e635'], ['meteor', 'h_magma', '#fb923c'], ['hulk', 'hulk', '#a78bfa'], ['unstable', 'unstable', '#f43f5e']];
const TOX = ['t_biobag', 't_canister', 't_drum', 't_nano', 't_coolant', 't_sludge', 't_rtg', 't_rod'];
const MET = ['h_pebble', 'h_iron', 'h_pallasite', 'h_carbon', 'h_comet', 'h_magma', 'h_binary', 'h_bolide'];
// Química de los choques: par de piezas y clave del texto (chemistry.js)
const CHEM = [['h_iron', 'h_pebble', 'mm'], ['h_magma', 't_drum', 'mt'], ['h_iron', 'hulk', 'mh'], ['h_carbon', 'unstable', 'mu'], ['t_drum', 't_rtg', 'tt'], ['t_sludge', 'hulk', 'th'], ['t_nano', 'unstable', 'tu'], ['hulk', 'hulk', 'hh'], ['hulk', 'unstable', 'hu'], ['unstable', 'unstable', 'uu'],
  // lo que sueltan los peligros contra otras piezas (hazardfx.js) y fuego contra hielo
  ['h_magma', 'h_comet', 'mc'], ['h_pebble', 't_canister', 'ft'], ['t_drum', 'n_hull', 'an'], ['t_sludge', 'n_hull', 'sn'], ['h_magma', 't_coolant', 'lc'], ['t_drum', 't_coolant', 'ac'], ['t_rtg', 'unstable', 'ru']];
// Meteoros especiales: habilidad y roca en la que suele salir
const SP = [['volatile', 'h_magma'], ['shrapnel', 'h_iron'], ['splitter', 'h_pebble'], ['energy', 'h_comet']];
const PU = [['field', 'pu_field', '#22d3ee'], ['shield', 'pu_shield', '#34d399'], ['overcharge', 'pu_over', '#fde047'], ['slow', 'pu_slow', '#c084fc'], ['double', 'pu_double', '#f59e0b'], ['planet', 'pu_planet', '#60a5fa']];

function paint(cv, id, S = 76) {
  const type = TYPES[id];
  if (!type) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = S * dpr;
  const g = cv.getContext('2d');
  const r = S * 0.3 * dpr;
  const img = debrisSprite(type, 0, r);
  const hs = SPRITE_PAD * r;
  g.translate((S * dpr) / 2, (S * dpr) / 2);
  if (!type.pu) g.rotate(-0.35); // las mejoras van derechas
  g.drawImage(img, -hs, -hs, hs * 2, hs * 2);
}

const range = (cat) => {
  const p = DESIGNS.filter((d) => d.cat === cat).map((d) => d.pts);
  const lo = Math.min(...p);
  const hi = Math.max(...p);
  return lo === hi ? `+${lo}` : `+${lo}–${hi}`;
};

export function createHowto(root, getSkin) {
  const $ = (s) => root.querySelector(s);
  let built = '';
  const anim = createHowtoAnim($('[data-ht="anim"]'), $('[data-ht="cap"]'), $('[data-ht="dots"]'), getSkin);

  function build() {
    const lang = document.documentElement.lang;
    if (built !== lang) {
      built = lang;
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
      root.querySelectorAll('[data-ht="cats"] canvas').forEach((cv, i) => paint(cv, CATS[i][1]));
      root.querySelectorAll('[data-ht="haz"] canvas').forEach((cv, i) => paint(cv, HAZ[i][1]));
      root.querySelectorAll('[data-ht="pu"] canvas').forEach((cv, i) => paint(cv, PU[i][1]));
      // choques y destrucción: qué suelta cada tóxico, qué hace cada meteoro y la química
      const mini = (ids, k) => ids.map((id) => `<li><canvas></canvas><b>${t(`ht.n.${id}`)}</b><p>${t(`ht.${k}.${id}`)}</p></li>`).join('');
      $('[data-ht="tox"]').innerHTML = mini(TOX, 'tox');
      $('[data-ht="met"]').innerHTML = mini(MET, 'met');
      $('[data-ht="sp"]').innerHTML = SP.map(([k]) => `<li class="ht-sp ht-sp--${k}"><canvas></canvas><b>${t(`ht.spn.${k}`)}</b><p>${t(`ht.sp.${k}`)}</p></li>`).join('');
      $('[data-ht="chem"]').innerHTML = CHEM.map(([, , k]) => `<li><span class="ht-chem__pair"><canvas></canvas><i>+</i><canvas></canvas></span><p>${t(`ht.chem.${k}`)}</p></li>`).join('');
      root.querySelectorAll('[data-ht="tox"] canvas').forEach((cv, i) => paint(cv, TOX[i], 44));
      root.querySelectorAll('[data-ht="met"] canvas').forEach((cv, i) => paint(cv, MET[i], 44));
      root.querySelectorAll('[data-ht="sp"] canvas').forEach((cv, i) => paint(cv, SP[i][1], 44));
      root.querySelectorAll('[data-ht="chem"] li').forEach((li, i) => li.querySelectorAll('canvas').forEach((cv, j) => paint(cv, CHEM[i][j], 36)));
    }
    anim.start();
    const sk = getSkin();
    $('[data-ht="ability"]').textContent = `${sk.name} · ${t(`ab.${sk.ability.id}`)}`;
    $('[data-ht="cargo"]').textContent = `${t(`cargo.${sk.model}`)} — ${t(`cargo.${sk.model}.d`)}`;
    root.scrollTop = 0;
  }

  return { open: build, anim };
}
