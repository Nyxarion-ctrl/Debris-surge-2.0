// Animación del Manual de vuelo: una mini partida guionizada con las piezas REALES del juego
// (sus sprites) y tu nave equipada. Cuatro escenas en bucle, cada una con su rótulo:
//   1 Absorbe   la nave se acerca y su campo atrae y recoge una chatarra (+puntos)
//   2 Expulsa   se coloca entre el planeta y un tóxico y lo saca con un pulso; al cruzar el
//               radio de escape avisa, revienta en trozos y suelta su nube peligrosa
//   3 Carambola una pieza lanzada golpea a un grupo: todas salen en cadena (×2)
//   4 Choques   un meteoro va hacia el planeta (trayectoria y retícula); una pieza lanzada
//               lo intercepta y la roca se parte en trozos al rojo que empujan lo cercano
// Solo corre mientras el manual está abierto. Coordenadas en px CSS del lienzo.
import { t } from '../core/i18n.js';
import { TYPES } from '../game/entities.js';
import { debrisSprite, SPRITE_PAD, glowDot } from '../game/sprites.js';
import { alive } from '../game/art/live.js';
import { drawSatellite } from '../game/ship.js';

const TAU = Math.PI * 2;
const SCENE = 5.2; // s por escena
const N = 4;
const R = { planet: 17, in: 32, ring: 58, out: 76, esc: 104 };
const SCENES = [
  { key: 'absorb', col: '#22d3ee' },
  { key: 'expel', col: '#a3e635' },
  { key: 'carom', col: '#f0abfc' },
  { key: 'crash', col: '#fb923c' },
];
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const pol = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];

export function createHowtoAnim(canvas, capEl, dotsEl, getSkin) {
  let raf = 0;
  let t0 = 0;
  let shown = -1;
  const g = canvas.getContext('2d');
  let actors = 1; // opacidad de las piezas de la escena (fundido entre escenas)

  function sprite(id, x, y, r, rot = 0, a = 1) {
    const T = TYPES[id];
    if (!T) return;
    const dpr = canvas.width / canvas.clientWidth || 1;
    const img = debrisSprite(T, 0, r * dpr * 1.2);
    const hs = SPRITE_PAD * r;
    g.save();
    g.globalAlpha = a * actors;
    g.translate(x, y);
    g.rotate(rot);
    g.drawImage(img, -hs, -hs, hs * 2, hs * 2);
    alive(g, T, 0, r, performance.now() / 1000, a * actors);
    g.restore();
  }

  // trozos del dibujo que se separan (4 cuñas) + borde de rotura opcional
  function shatter(id, x, y, r, k, hot) {
    const T = TYPES[id];
    if (!T || k >= 1) return;
    const dpr = canvas.width / canvas.clientWidth || 1;
    const img = debrisSprite(T, 0, r * dpr * 1.2);
    const hs = SPRITE_PAD * r;
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * TAU + 0.3;
      const a1 = a0 + TAU / 5;
      const am = (a0 + a1) / 2;
      const d = ease(k) * r * 2.6;
      g.save();
      g.globalAlpha = (1 - k) * actors;
      g.translate(x + Math.cos(am) * d, y + Math.sin(am) * d);
      g.rotate(k * (i % 2 ? 2 : -2.4));
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r * 1.1, a0, a1);
      g.closePath();
      g.save();
      g.clip();
      g.drawImage(img, -hs, -hs, hs * 2, hs * 2);
      g.restore();
      if (hot) {
        g.strokeStyle = hot;
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(Math.cos(a0) * r * 0.9, Math.sin(a0) * r * 0.9);
        g.lineTo(0, 0);
        g.lineTo(Math.cos(a1) * r * 0.9, Math.sin(a1) * r * 0.9);
        g.stroke();
      }
      g.restore();
    }
  }

  function glow(col, x, y, s, a) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = a * (stageDraw ? 1 : actors);
    g.drawImage(glowDot(col), x - s, y - s, s * 2, s * 2);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  function ringFx(col, x, y, r, a, w = 1.5) {
    g.strokeStyle = col;
    g.globalAlpha = a * (stageDraw ? 1 : actors);
    g.lineWidth = w;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
    g.globalAlpha = 1;
  }
  function pop(txt, x, y, k, col = '#fde68a') {
    if (k <= 0 || k >= 1) return;
    g.globalAlpha = Math.min(1, (1 - k) * 2.5) * actors;
    g.font = '700 11px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.fillStyle = col;
    g.fillText(txt, x, y - k * 14);
    g.globalAlpha = 1;
  }
  function ship(x, y, rot, pulseK = -1, field = 1) {
    g.globalAlpha = actors;
    // campo de absorción
    g.fillStyle = 'rgba(34,211,238,.08)';
    g.strokeStyle = 'rgba(34,211,238,.55)';
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.arc(x, y, 22 * field, 0, TAU);
    g.fill();
    g.stroke();
    g.setLineDash([]);
    if (pulseK >= 0 && pulseK < 1) ringFx('#67e8f9', x, y, 8 + pulseK * 34, 1 - pulseK, 2.5);
    g.save();
    g.globalAlpha = actors;
    g.translate(x, y);
    g.rotate(rot);
    g.scale(3.4, 3.4);
    drawSatellite(g, getSkin(), performance.now() / 1000, 0.4, 0.4, 0);
    g.restore();
  }

  let stageDraw = false;
  function stage(rt) {
    stageDraw = true;
    // fondo: radio de escape, zona orbital (saturación), interior y planeta
    g.save();
    g.setLineDash([3, 6]);
    g.lineDashOffset = -rt * 6;
    ringFx('#c084fc', 0, 0, R.esc, 0.55, 1.2);
    g.restore();
    g.beginPath();
    g.arc(0, 0, R.out, 0, TAU);
    g.arc(0, 0, R.in, 0, TAU, true);
    g.fillStyle = 'rgba(251,191,36,.06)';
    g.fill();
    ringFx('#fbbf24', 0, 0, R.out, 0.45, 1.2);
    ringFx('rgba(148,163,184,.6)', 0, 0, R.in, 0.35, 1);
    glow('#38bdf8', 0, 0, R.planet * 2.1, 0.35);
    const pg = g.createRadialGradient(-5, -6, 1, 0, 0, R.planet);
    pg.addColorStop(0, '#7dd3fc');
    pg.addColorStop(0.55, '#1d6fa5');
    pg.addColorStop(1, '#06233d');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(0, 0, R.planet, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(74,170,110,.75)';
    g.beginPath();
    g.ellipse(-4, -3, 6, 4, 0.5, 0, TAU);
    g.ellipse(6, 5, 4, 3, -0.3, 0, TAU);
    g.fill();
    stageDraw = false;
  }

  // Chatarra de fondo que orbita en la zona (da vida a todas las escenas)
  const FILL = [['n_hull', 0.4, 62], ['s_cubesat', 1.5, 52], ['m_drone', 2.6, 66], ['n_hull', 3.7, 56], ['s_panel', 4.8, 64]];
  function filler(rt, skip = -1) {
    FILL.forEach(([id, a0, r], i) => {
      if (i === skip) return;
      const [x, y] = pol(a0 + rt * 0.12, r);
      sprite(id, x, y, 7.5, rt * 0.6 + i, 0.75);
    });
  }

  function frame() {
    raf = 0;
    if (document.body.dataset.screen !== 'howto' || !canvas.isConnected) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now() / 1000;
    const rt = now - t0;
    const sc = Math.floor(rt / SCENE) % N;
    const u = rt % SCENE;
    if (sc !== shown) {
      shown = sc;
      const S = SCENES[sc];
      capEl.style.setProperty('--c', S.col);
      capEl.innerHTML = `<b>${sc + 1} · ${t(`ht.a.${S.key}`)}</b><span>${t(`ht.a.${S.key}.d`)}</span>`;
      dotsEl.querySelectorAll('i').forEach((d, i) => d.classList.toggle('is-on', i === sc));
    }
    // El lienzo nace con 300×150 por defecto: se ajustan SIEMPRE ancho y alto a su tamaño
    // real en pantalla (antes, con densidad 1, el alto se quedaba en 150 y se veía la mitad)
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight || w;
    if (!w) return;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    const k = (Math.min(w, h) / 240) * dpr;
    g.setTransform(k, 0, 0, k, W / 2, H / 2);
    stage(rt);
    // transición suave entre escenas: las piezas y la nave se funden al cambiar
    const fade = Math.min(1, u / 0.45, (SCENE - u) / 0.45);
    g.globalAlpha = 1;
    g.save();
    actors = Math.max(0, fade);
    SCENE_FN[sc](u, rt);
    g.restore();
  }

  const SCENE_FN = [
    // 1 ABSORBE
    (u, rt) => {
      filler(rt, 0);
      const ta = 0.4 + rt * 0.12;
      const [px, py] = pol(ta, 62);
      const k1 = ease(u / 1.6);
      const [sx0, sy0] = pol(-2.4, 44);
      const sx = lerp(sx0, px - 14, k1);
      const sy = lerp(sy0, py - 14, k1);
      const pullK = ease((u - 1.6) / 0.6);
      if (pullK < 1) sprite('n_hull', lerp(px, sx, pullK), lerp(py, sy, pullK), 8.5 * (1 - pullK * 0.7), rt * 0.6, 1);
      if (pullK > 0 && pullK < 1) glow('#22d3ee', sx, sy, 14, 0.5 * (1 - pullK));
      ship(sx, sy, Math.atan2(py - sy0, px - sx0) + Math.PI / 2, -1, 1 + 0.15 * Math.sin(rt * 6) * (pullK > 0 && pullK < 1));
      pop('+14', sx, sy - 22, (u - 2.2) / 1.2, '#67e8f9');
    },
    // 2 EXPULSA (tóxico: aviso, revienta y suelta su nube)
    (u, rt) => {
      filler(rt, 2);
      const a = -0.6;
      const [tx0, ty0] = pol(a, 60);
      const [s0x, s0y] = pol(a + 1.2, 42);
      const [s1x, s1y] = pol(a, 36);
      const k1 = ease(u / 1.2);
      const sx = lerp(s0x, s1x, k1);
      const sy = lerp(s0y, s1y, k1);
      const fly = Math.max(0, u - 1.4);
      const r = Math.min(R.esc + 2, 60 + fly * 95);
      const [tx, ty] = fly ? pol(a, r) : [tx0, ty0];
      const tele = Math.max(0, Math.min(1, (u - 1.85) / 0.45));
      const burst = (u - 2.3) / 0.9;
      if (burst < 0) {
        const j = tele * 1.6;
        sprite('t_drum', tx + Math.sin(rt * 80) * j, ty + Math.cos(rt * 70) * j, 10 * (1 + tele * 0.15), rt * 0.5);
        if (tele > 0) {
          glow('#a3e635', tx, ty, 10 + tele * 14, 0.3 + tele * 0.5);
          ringFx('#a3e635', tx, ty, 26 - tele * 18, tele * 0.8, 1.3);
        }
      } else {
        shatter('t_drum', tx, ty, 10, burst, '#bef264');
        // nube peligrosa que queda (aviso punteado)
        const cr = 10 + Math.min(1, burst * 2) * 14;
        glow('#7d8f2a', tx - 3, ty + 4, cr * 1.3, 0.55);
        g.save();
        g.setLineDash([3, 3]);
        ringFx('#c4cf6a', tx - 3, ty + 4, cr, 0.6, 1);
        g.restore();
        pop('+110', tx, ty - 16, burst * 0.8);
      }
      ship(sx, sy, Math.atan2(ty0 - sy, tx0 - sx) + Math.PI / 2, (u - 1.4) / 0.4);
    },
    // 3 CARAMBOLA
    (u, rt) => {
      filler(rt, 1);
      const a = 2.3;
      const [cx, cy] = pol(a, 64);
      const [bx, by] = pol(a - 0.55, 52);
      const [sx, sy] = pol(a - 0.95, 38);
      const hit = 1.7;
      // pieza lanzada
      const k = Math.max(0, Math.min(1, (u - 1) / (hit - 1)));
      const px = lerp(bx, cx, ease(k));
      const py = lerp(by, cy, ease(k));
      if (u < hit) sprite('n_hull', px, py, 8, rt);
      // grupo: tras el golpe salen todas hacia fuera en abanico
      const out = Math.max(0, u - hit);
      [[-0.18, 0], [0.16, 4], [0, -6]].forEach(([da, dr], i) => {
        const ang = a + da;
        const rr = 64 + dr + out * (70 + i * 12);
        const [x, y] = pol(ang + out * 0.15 * (i - 1), rr);
        if (rr < R.esc + 4) sprite(['s_cubesat', 'm_drone', 'n_hull'][i], x, y, 8, rt + i);
        else shatter(['s_cubesat', 'm_drone', 'n_hull'][i], x, y, 8, Math.min(1, (rr - R.esc) / 40));
      });
      if (out > 0 && out < 0.3) glow('#ffffff', cx, cy, 14, 1 - out / 0.3);
      ship(sx, sy, Math.atan2(by - sy, bx - sx) + Math.PI / 2, (u - 0.8) / 0.4);
      pop(`×2 ${t('ht.a.caromTag')}`, cx, cy - 24, (u - hit - 0.4) / 1.4, '#f0abfc');
    },
    // 4 CHOQUES: un meteoro va al planeta; una pieza lanzada lo intercepta
    (u, rt) => {
      filler(rt, 3);
      const ma = -2.2;
      const mr = Math.max(R.planet + 6, 150 - u * 34);
      const [mx, my] = pol(ma, mr);
      const meet = 2.6;
      // trayectoria y retícula del impacto
      if (u < meet) {
        g.save();
        g.setLineDash([2, 4]);
        g.strokeStyle = 'rgba(251,146,60,.7)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(mx, my);
        g.lineTo(...pol(ma, R.planet + 2));
        g.stroke();
        g.restore();
        const [ix, iy] = pol(ma, R.planet + 2);
        ringFx('#fb923c', ix, iy, 4 + Math.sin(rt * 8) * 1.2, 0.9, 1.2);
        sprite('h_magma', mx, my, 11, rt * 0.8);
      }
      // la nave lanza una chatarra al encuentro
      const [sx, sy] = pol(ma + 0.9, 50);
      const [bx, by] = pol(ma + 0.55, 56);
      const [hx, hy] = pol(ma, 150 - meet * 34);
      const k = Math.max(0, Math.min(1, (u - 1.6) / (meet - 1.6)));
      if (u < meet) sprite('n_hull', lerp(bx, hx, ease(k)), lerp(by, hy, ease(k)), 8, rt);
      ship(sx, sy, Math.atan2(by - sy, bx - sx) + Math.PI / 2, (u - 1.4) / 0.4);
      if (u >= meet) {
        const b = (u - meet) / 1.2;
        shatter('h_magma', hx, hy, 11, b, '#f97316');
        glow('#fb923c', hx, hy, 22 * (1 - b), 0.8 * (1 - b));
        // goterones de lava que salen hacia dentro y empujan
        for (let i = 0; i < 4; i++) {
          const ang = Math.atan2(-hy, -hx) + (i - 1.5) * 0.35;
          const d = b * 46;
          glow('#f97316', hx + Math.cos(ang) * d, hy + Math.sin(ang) * d, 4, 1 - b);
        }
        pop(t('ht.a.crashTag'), hx, hy - 18, b, '#fb923c');
      }
    },
  ];

  return {
    // salta a un momento de la animación (s): usado por las pruebas
    seek(s) {
      t0 = performance.now() / 1000 - s;
    },
    start() {
      if (raf) return;
      t0 = performance.now() / 1000;
      shown = -1;
      raf = requestAnimationFrame(frame);
    },
  };
}
