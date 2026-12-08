// Hangar: rejilla de naves con vista previa animada, stats, habilidad y requisito de desbloqueo.
import { SKINS, getSkin, isUnlocked, reqValue } from '../config/skins.js';
import { t } from '../core/i18n.js';
import { drawSatellite } from '../game/ship.js';

const STATS = ['field', 'pulse', 'energy'];

// Dibuja una nave centrada en un <canvas> ajustado a su tamaño CSS.
export function drawPreview(canvas, skin, rt, zoom = 1) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.round(w * dpr);
  const ch = Math.round(h * dpr);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  const s = (Math.min(w, h) / 9) * dpr * zoom; // 9 u de lado: el halo (r = 4,2 u) cabe sin cortarse
  g.setTransform(s, 0, 0, s, canvas.width / 2, canvas.height / 2);
  drawSatellite(g, skin, rt, 0);
}

export function createHangar(root, { equip, getSave, getEquipped }) {
  const q = (k) => root.querySelector(`[data-hangar="${k}"]`);
  const grid = q('grid');
  const stage = q('preview');
  let sel = 'recon';

  function build() {
    const save = getSave();
    grid.replaceChildren(...SKINS.map((sk) => {
      const li = document.createElement('li');
      const locked = !isUnlocked(sk, save);
      li.innerHTML = `<button class="skin-card${locked ? ' is-locked' : ''}" data-action="pick" data-id="${sk.id}"
        style="--c1:${sk.colors.a};--c2:${sk.colors.b}"><canvas></canvas><span class="skin-card__name">${sk.name}</span>
        ${locked ? '<svg class="i skin-card__lock"><use href="#i-lock"/></svg>' : ''}</button>`;
      return li;
    }));
    // Las miniaturas se dibujan una vez, ya con el layout calculado.
    grid.querySelectorAll('.skin-card').forEach((b) => drawPreview(b.querySelector('canvas'), getSkin(b.dataset.id), 0.4, 1.3));
  }

  function select(id) {
    sel = id;
    const sk = getSkin(id);
    const save = getSave();
    const locked = !isUnlocked(sk, save);
    const equipped = getEquipped() === id;
    root.style.setProperty('--c1', sk.colors.a);
    root.style.setProperty('--c2', sk.colors.b);
    q('name').textContent = sk.name;
    q('ability').textContent = `${t(`ab.${sk.ability.id}`)} · ${t('hangar.cd', { n: sk.ability.cd })}`;
    q('desc').textContent = t(`ab.${sk.ability.id}.d`);
    q('stats').innerHTML = STATS.map((k) => `<div class="stat"><dt>${t(`hangar.${k}`)}</dt>
      <dd><i style="transform:scaleX(${(sk.stats[k] / 1.35).toFixed(3)})"></i></dd></div>`).join('');
    const req = q('req');
    req.hidden = !locked;
    if (locked) req.textContent = `${t(`req.${sk.req.kind}`, { n: sk.req.n.toLocaleString() })} · ${Math.min(reqValue(sk, save), sk.req.n).toLocaleString()}/${sk.req.n.toLocaleString()}`;
    const btn = q('equip');
    btn.disabled = locked || equipped;
    btn.textContent = t(locked ? 'hangar.locked' : equipped ? 'hangar.equipped' : 'hangar.equip');
    grid.querySelectorAll('.skin-card').forEach((b) => {
      b.classList.toggle('is-selected', b.dataset.id === id);
      b.classList.toggle('is-equipped', b.dataset.id === getEquipped());
    });
  }

  return {
    open() {
      build();
      select(getEquipped());
    },
    select,
    equip() {
      equip(sel);
      select(sel);
    },
    tick(rt) { drawPreview(stage, getSkin(sel), rt, 1.25); },
  };
}
