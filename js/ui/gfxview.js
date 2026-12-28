// MUESTRA DE CALIDAD (Ajustes → Calidad gráfica): una escena pequeña dibujada con las MISMAS piezas
// y la MISMA nitidez que la partida, para ver al momento qué cambia al elegir Ultra, Alta, Ligera
// o Automática, y una línea con lo que se está usando de verdad (también en Automática).
// Solo trabaja con Ajustes a la vista, a ~30 dibujos por segundo.
import { G } from '../core/state.js';
import { t } from '../core/i18n.js';
import { TYPES } from '../game/entities.js';
import { debrisSprite, glowDot, SPRITE_PAD } from '../game/sprites.js';
import { drawAnim } from '../game/art/anim.js';
import { drawSatellite } from '../game/ship.js';
import { playBackdrop } from '../game/space/playScene.js';

// tipo, x (0..1 del ancho), y (0..1 del alto), radio (px CSS), giro
const ITEMS = [['l_quasar', 0.12, 0.34, 15, 0.3], ['s_panel', 0.27, 0.72, 13, 1.1], ['h_magma', 0.72, 0.3, 17, 0.2], ['x_crystal', 0.88, 0.68, 14, 0.8]];

export function createGfxView(cv, info, getSave) {
  let raf = 0;
  let last = 0;

  function label() {
    const q = getSave().quality;
    const now = t(G.ultra ? 'q.ultra' : G.quality === 'low' ? 'q.low' : 'q.high');
    const px = `${Math.round(G.W * G.dpr)} × ${Math.round(G.H * G.dpr)}`;
    info.innerHTML = `<b>${q === 'auto' ? t('q.now', { q: now }) : now}</b><span class="mono">${px} px</span><p>${t(`q.${q}.d`)}</p>`;
  }

  function draw(now) {
    raf = 0;
    if (!cv.offsetParent) return; // Ajustes cerrado: se apaga solo
    raf = requestAnimationFrame(draw);
    if (now - last < 32) return;
    last = now;
    const d = G.dpr;
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    const W = Math.round(w * d);
    const H = Math.round(h * d);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const g = cv.getContext('2d');
    const rt = now / 1000;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = '#04060f';
    g.fillRect(0, 0, W, H);
    // el cielo de la partida, 1:1, en la esquina de la estrella lejana
    const sky = playBackdrop(G);
    if (sky) g.drawImage(sky, Math.max(0, sky.width * 0.96 - W), Math.round(sky.height * 0.03), W, H, 0, 0, W, H);
    const low = G.quality === 'low';
    for (const [id, x, y, r, rot] of ITEMS) {
      const T = TYPES[id];
      if (!T) continue;
      const k = r * d;
      const a = rot + rt * 0.25;
      if (G.ultra) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.3;
        g.drawImage(glowDot(T.color), x * W - k * 2.8, y * H - k * 2.8, k * 5.6, k * 5.6);
        g.globalCompositeOperation = 'source-over';
      }
      g.globalAlpha = 1;
      g.setTransform(Math.cos(a) * k, Math.sin(a) * k, -Math.sin(a) * k, Math.cos(a) * k, x * W, y * H);
      g.drawImage(debrisSprite(T, 0, k), -SPRITE_PAD, -SPRITE_PAD, SPRITE_PAD * 2, SPRITE_PAD * 2);
      if (!low || T.hazard) drawAnim(g, T.animV?.[0] ?? T.anim, rt, x, 1, k);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    // chispas de una explosión: tantas como suelta cada calidad
    g.globalCompositeOperation = 'lighter';
    const n = low ? 6 : G.ultra ? 22 : 13;
    const p = (rt * 0.7) % 1;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996;
      const R = (1 - (1 - p) ** 2) * (14 + ((i * 7) % 11) * 2.2) * d;
      const s = 4.2 * d * (1 - p * 0.6);
      g.globalAlpha = 1 - p;
      g.drawImage(glowDot(i % 3 ? '#fb923c' : '#fde68a'), W * 0.72 + Math.cos(a) * R - s, H * 0.3 + Math.sin(a) * R - s, s * 2, s * 2);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    const k = Math.min(h * 0.2, 24) * d;
    g.setTransform(k, 0, 0, k, W * 0.5, H * 0.52);
    drawSatellite(g, G.skin, rt, 0, 0.6, 0, {});
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  return () => {
    if (!cv.offsetParent) return;
    label();
    if (!raf) raf = requestAnimationFrame(draw);
  };
}
