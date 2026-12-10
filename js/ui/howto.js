// Manual de vuelo (Cómo jugar): rellena las tarjetas con las piezas reales del juego
// (sprites del catálogo), sus puntos y el nombre de la habilidad de la unidad equipada.
import { t } from '../core/i18n.js';
import { TYPES } from '../game/entities.js';
import { DESIGNS, CATEGORIES } from '../config/debris.js';
import { debrisSprite, SPRITE_PAD } from '../game/sprites.js';

// Pieza representativa de cada familia
const CATS = [['normal', 'n_hull'], ['satellite', 's_cubesat'], ['military', 'm_drone'], ['special', 'x_qchip'], ['ancient', 'a_mask'], ['legendary', 'l_heart']];
const HAZ = [['toxic', 't_drum', '#a3e635'], ['meteor', 'h_magma', '#fb923c'], ['hulk', 'hulk', '#a78bfa'], ['unstable', 'unstable', '#f43f5e']];
const PU = [['field', 'pu_field', '#22d3ee'], ['shield', 'pu_shield', '#34d399'], ['overcharge', 'pu_over', '#fde047'], ['slow', 'pu_slow', '#c084fc'], ['double', 'pu_double', '#f59e0b'], ['planet', 'pu_planet', '#60a5fa']];

function paint(cv, id) {
  const type = TYPES[id];
  if (!type) return;
  const S = 76;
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
    }
    const sk = getSkin();
    $('[data-ht="ability"]').textContent = `${sk.name} · ${t(`ab.${sk.ability.id}`)}`;
    $('[data-ht="cargo"]').textContent = `${t(`cargo.${sk.model}`)} — ${t(`cargo.${sk.model}.d`)}`;
    root.scrollTop = 0;
  }

  return { open: build };
}
