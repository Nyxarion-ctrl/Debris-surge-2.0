// COMPARTIR RÉCORD · INVITAR · RETOS ENTRE AMIGOS
//   · Tarjeta de imagen 1200×630 dibujada con el arte del juego (la nave usada, colores de
//     la unidad, estadísticas de la partida, piloto y rango) para enviarla a los amigos.
//   · Enlace de RETO (?reto=…): quien lo abre ve en el menú a quién tiene que superar y,
//     al terminar su partida, si lo consiguió.
//   · Enlace de INVITACIÓN desde el menú.
// Las direcciones se adaptan solas a la plataforma (config/share.js): si el juego se muda
// de GitHub a otra web o a itch.io, los enlaces apuntan allí; en portales que no permiten
// enlaces externos los botones se ocultan.
/* global TextDecoder, URLSearchParams, File */
import { SHARE } from '../config/share.js';
import { SKINS, RARITY, dressed } from '../config/skins.js';
import { rankOf } from '../config/missions.js';
import { t, getLang } from '../core/i18n.js';
import { drawSatellite } from '../game/ship.js';
import { TIERS } from '../config/signalRanks.js';
import { MODES, MODE_COL, hasMark, markText, clock } from '../config/modes.js';

// ─── DIRECCIÓN PÚBLICA DEL JUEGO ──────────────────────────────────────────────────
// página que contiene el juego cuando corre dentro de un iframe (itch.io, una web propia…)
function parentPage() {
  if (document.referrer) return document.referrer;
  try {
    return location.ancestorOrigins?.[0] ? `${location.ancestorOrigins[0]}/` : '';
  } catch {
    return '';
  }
}

let cachedUrl;
export function gameUrl() {
  if (cachedUrl !== undefined) return cachedUrl;
  cachedUrl = (() => {
    if (SHARE.site) return SHARE.site;
    const framed = window.top !== window.self;
    const parent = framed ? parentPage() : '';
    if (SHARE.portals.test(location.hostname) || SHARE.portals.test(parent)) return null;
    if (framed) {
      // itch.io y otras webs que incrustan el juego: se enlaza la página que lo contiene
      try {
        const u = new URL(parent);
        return u.origin + u.pathname;
      } catch {
        return null;
      }
    }
    if (location.protocol === 'file:') return null;
    return location.origin + location.pathname.replace(/index\.html$/, '');
  })();
  return cachedUrl;
}
export const canShareLinks = () => !!gameUrl();

// ─── RETOS (?reto=) ───────────────────────────────────────────────────────────────
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

// Enlace al juego con datos dentro (los mismos para retos y rescates)
export function linkWith(param, data) {
  const base = gameUrl();
  return base && `${base}${base.includes('?') ? '&' : '?'}${param}=${b64(JSON.stringify(data))}`;
}
// Lee los datos de un enlace y los quita de la barra de direcciones. null si no hay o no valen
export function takeParam(param, max = 600) {
  try {
    const q = new URLSearchParams(location.search);
    const raw = q.get(param);
    if (!raw) return null;
    q.delete(param);
    history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
    const o = JSON.parse(unb64(raw.slice(0, max)));
    return o && typeof o === 'object' ? o : null;
  } catch {
    return null;
  }
}

export function challengeUrl(r, name) {
  const base = gameUrl();
  if (!base) return null;
  const data = b64(JSON.stringify({ n: name, s: r.score, m: r.mode, w: r.wave, k: r.skin }));
  return `${base}${base.includes('?') ? '&' : '?'}${SHARE.param}=${data}`;
}

// Lee (y quita de la barra de direcciones) un reto recibido. Datos saneados.
export function readChallenge() {
  try {
    const q = new URLSearchParams(location.search);
    const raw = q.get(SHARE.param);
    if (!raw) return null;
    q.delete(SHARE.param);
    history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
    const o = JSON.parse(unb64(raw.slice(0, 600)));
    if (o.m === 'daily') return null; // no decía de qué día era: ahora va con su tabla (?senal=)
    const mode = MODES.includes(o.m) ? o.m : 'normal';
    const score = Math.max(0, Math.min(1e9, Math.floor(+o.s || 0)));
    if (!score) return null;
    return {
      name: String(o.n ?? '').replace(/[<>&"']/g, '').slice(0, 20) || 'PILOT',
      score, mode, wave: Math.max(1, Math.min(999, Math.floor(+o.w || 1))),
      skin: SKINS.some((k) => k.id === o.k) ? o.k : null,
    };
  } catch {
    return null;
  }
}

// ─── TEXTOS ───────────────────────────────────────────────────────────────────────
export function runText(r) {
  const vars = { score: r.score.toLocaleString(), mode: t(`mode.${r.mode}`), wave: r.wave };
  if (hasMark(r.mode)) return t(r.record ? 'share.mark.record' : 'share.mark.run', { ...vars, mark: markText(t, r.mode, r.mark) });
  return t(r.record ? 'share.text.record' : 'share.text.run', vars);
}
export const inviteText = () => t('share.text.invite');

// ─── TARJETA (canvas 1200×630) ────────────────────────────────────────────────────
const W = 1200;
const H = 630;

function rnd(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function background(g, c, seed) {
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#03050f');
  bg.addColorStop(0.55, '#0a0f2a');
  bg.addColorStop(1, '#120a26');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // nebulosas con los colores de la unidad
  for (const [x, y, r, col, a] of [[260, 330, 420, c.a, 0.32], [980, 120, 380, c.b, 0.22], [760, 620, 360, '#6366f1', 0.16]]) {
    const n = g.createRadialGradient(x, y, 0, x, y, r);
    n.addColorStop(0, col + Math.round(a * 255).toString(16).padStart(2, '0'));
    n.addColorStop(1, col + '00');
    g.fillStyle = n;
    g.fillRect(0, 0, W, H);
  }
  const R = rnd(seed);
  for (let i = 0; i < 260; i++) {
    const x = R() * W;
    const y = R() * H;
    const s = R() ** 3 * 2.2 + 0.4;
    g.globalAlpha = 0.3 + R() * 0.7;
    g.fillStyle = R() < 0.15 ? '#c7d2fe' : '#ffffff';
    g.beginPath();
    g.arc(x, y, s, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // líneas de exploración muy tenues
  g.fillStyle = 'rgba(255,255,255,.018)';
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
}

function frame(g, col) {
  g.strokeStyle = 'rgba(148,163,184,.25)';
  g.lineWidth = 2;
  g.strokeRect(14, 14, W - 28, H - 28);
  g.strokeStyle = col;
  g.lineWidth = 4;
  for (const [x, y, dx, dy] of [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 14, 1, -1], [W - 14, H - 14, -1, -1]]) {
    g.beginPath();
    g.moveTo(x, y + dy * 46);
    g.lineTo(x, y);
    g.lineTo(x + dx * 46, y);
    g.stroke();
  }
}

function ship(g, skin, cx, cy, size, thrust = 0.6, o = {}) {
  const c = skin.colors;
  // anillo orbital y halo
  const halo = g.createRadialGradient(cx, cy, 0, cx, cy, size * 1.25);
  halo.addColorStop(0, c.a + '55');
  halo.addColorStop(1, c.a + '00');
  g.fillStyle = halo;
  g.fillRect(cx - size * 1.3, cy - size * 1.3, size * 2.6, size * 2.6);
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.25);
  g.scale(1, 0.32);
  const ring = g.createLinearGradient(-size * 1.2, 0, size * 1.2, 0);
  ring.addColorStop(0, c.a + '00');
  ring.addColorStop(0.5, c.a + 'cc');
  ring.addColorStop(1, c.b + '00');
  g.strokeStyle = ring;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, size * 1.15, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  g.save();
  g.translate(cx, cy);
  const s = size / 3.1;
  g.scale(s, s);
  g.rotate(-0.12);
  drawSatellite(g, skin, 1.7, 0, thrust, 0, o);
  g.restore();
}

function chip(g, x, y, text, col, fill = false) {
  g.font = '700 20px "JetBrains Mono", monospace';
  const w = g.measureText(text).width + 34;
  g.beginPath();
  g.roundRect(x, y, w, 40, 20);
  g.fillStyle = fill ? col : col + '22';
  g.fill();
  g.strokeStyle = col;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = fill ? '#0b1020' : col;
  g.textBaseline = 'middle';
  g.fillText(text, x + 17, y + 21);
  return w;
}

function title(g, x, y, size = 62) {
  g.font = `700 ${size}px "Space Grotesk", sans-serif`;
  g.textBaseline = 'alphabetic';
  const tg = g.createLinearGradient(x, y - size, x + size * 7, y);
  tg.addColorStop(0, '#67e8f9');
  tg.addColorStop(0.5, '#a78bfa');
  tg.addColorStop(1, '#f472b6');
  g.fillStyle = tg;
  g.fillText('DEBRIS SURGE', x, y);
  const w = g.measureText('DEBRIS SURGE').width;
  g.font = '700 22px "JetBrains Mono", monospace';
  g.fillStyle = '#e9d5ff';
  g.fillText('2.0', x + w + 14, y - size * 0.55);
  return w;
}

function fmtTime(s) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

async function fonts() {
  try {
    await Promise.all([document.fonts.load('700 62px "Space Grotesk"'), document.fonts.load('500 28px "Space Grotesk"'), document.fonts.load('700 20px "JetBrains Mono"'), document.fonts.load('500 20px "JetBrains Mono"')]);
  } catch { /* sin fuentes web: se usan las del sistema */ }
}

export async function runCard(r, save) {
  await fonts();
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const skin = dressed(SKINS.find((k) => k.id === r.skin) ?? SKINS[0], save);
  const L = getLang();
  background(g, skin.colors, r.score + r.wave * 977);
  ship(g, skin, 270, 262, 180, 0.3);
  // unidad
  g.textAlign = 'center';
  g.font = '700 26px "Space Grotesk", sans-serif';
  g.fillStyle = skin.colors.a;
  g.fillText(skin.name.toUpperCase(), 270, 548);
  g.font = '500 16px "JetBrains Mono", monospace';
  g.fillStyle = RARITY[skin.rarity].color;
  g.fillText(t(`rarity.${skin.rarity}`).toUpperCase(), 270, 576);
  g.textAlign = 'left';

  const X = 540;
  g.font = '500 17px "JetBrains Mono", monospace';
  g.fillStyle = '#67e8f9';
  g.fillText(`O.R.B.I.T. · ${t('card.report').toUpperCase()} · SECTOR 7`, X, 70);
  title(g, X, 140);
  let cx = X;
  cx += chip(g, cx, 166, t(`mode.${r.mode}`).toUpperCase(), MODE_COL[r.mode]) + 12;
  if (r.record) chip(g, cx, 166, `★ ${t('card.record').toUpperCase()}`, '#fde68a', true);

  g.font = '500 18px "JetBrains Mono", monospace';
  g.fillStyle = '#94a3b8';
  const mk = hasMark(r.mode); // La Cacería y Kessler: lo grande es la marca
  g.fillText(t(mk ? `over.mark.${r.mode}` : 'card.points').toUpperCase(), X, 262);
  g.font = '700 96px "Space Grotesk", sans-serif';
  g.shadowColor = skin.colors.a;
  g.shadowBlur = 28;
  g.fillStyle = '#ffffff';
  g.fillText(mk ? (r.mode === 'hunt' ? String(r.mark) : clock(r.mark)) : r.score.toLocaleString(), X - 4, 340);
  g.shadowBlur = 0;

  const stats = [
    mk ? [t('card.points'), r.score.toLocaleString()] : [t('card.wave'), r.wave],
    [t('card.bosses'), r.bosses],
    [t('card.combo'), `x${r.combo}`],
    [t('card.expelled'), r.expelled.toLocaleString()],
    [t('card.absorbed'), r.absorbed.toLocaleString()],
    [t('card.time'), fmtTime(r.time)],
  ];
  stats.forEach(([k, v], i) => {
    const x = X + (i % 3) * 205;
    const y = 400 + Math.floor(i / 3) * 74;
    g.beginPath();
    g.roundRect(x, y, 190, 62, 12);
    g.fillStyle = 'rgba(15,23,42,.72)';
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.22)';
    g.lineWidth = 1.5;
    g.stroke();
    g.font = '500 14px "JetBrains Mono", monospace';
    g.fillStyle = '#94a3b8';
    g.fillText(String(k).toUpperCase(), x + 14, y + 22);
    g.font = '700 26px "Space Grotesk", sans-serif';
    g.fillStyle = '#f1f5f9';
    g.fillText(String(v), x + 14, y + 50);
  });

  // piloto y rango
  const rk = rankOf(save.mis?.xp ?? 0);
  g.font = '700 22px "JetBrains Mono", monospace';
  g.fillStyle = '#e2e8f0';
  g.fillText(save.pilot?.name ?? 'PILOT', X, 584);
  const nw = g.measureText(save.pilot?.name ?? 'PILOT').width;
  g.font = '500 17px "JetBrains Mono", monospace';
  g.fillStyle = rk.cur.col;
  g.fillText(`· ${(rk.cur.n[L] ?? rk.cur.n.en).toUpperCase()}`, X + nw + 12, 584);
  g.textAlign = 'right';
  g.font = '700 20px "Space Grotesk", sans-serif';
  g.fillStyle = '#fde68a';
  g.fillText(t('card.beat'), W - 48, 584);
  g.textAlign = 'left';
  frame(g, MODE_COL[r.mode]);
  return cv;
}

// Señal del día: mi marca con su rango y la tabla de amigos (hasta 5)
export async function signalCard(sig, rows, tier, save) {
  await fonts();
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const skin = SKINS.find((k) => k.id === sig.ship);
  const me = rows.find((r) => r.me);
  const T = TIERS[tier];
  background(g, skin.colors, sig.seed);
  ship(g, skin, 270, 262, 180, 0.3);
  g.textAlign = 'center';
  g.font = '700 26px "Space Grotesk", sans-serif';
  g.fillStyle = skin.colors.a;
  g.fillText(skin.name.toUpperCase(), 270, 540);
  g.font = '500 17px "JetBrains Mono", monospace';
  g.fillStyle = sig.anomaly.col;
  g.fillText(t(`daily.${sig.anomaly.id}`).toUpperCase(), 270, 570);
  g.textAlign = 'left';
  const X = 540;
  g.font = '500 17px "JetBrains Mono", monospace';
  g.fillStyle = '#67e8f9';
  g.fillText('O.R.B.I.T. · SECTOR 7', X, 70);
  title(g, X, 134, 56);
  const cx = X + chip(g, X, 158, `${t('mode.daily').toUpperCase()} #${sig.n}`, MODE_COL.daily) + 12;
  if (T) chip(g, cx, 158, `★ ${t(`tier.${T.id}`).toUpperCase()}`, T.col, true);
  g.textBaseline = 'alphabetic';
  const top = me ?? rows[0];
  g.font = '700 84px "Space Grotesk", sans-serif';
  g.shadowColor = (T ?? skin.colors).col ?? skin.colors.a;
  g.shadowBlur = 26;
  g.fillStyle = '#ffffff';
  g.fillText(top.score.toLocaleString(), X - 4, 288, 600);
  g.shadowBlur = 0;
  // tabla: los primeros y, si quedé más abajo, yo al final
  const L = rows.map((r, i) => ({ ...r, i }));
  const at = L.findIndex((r) => r.me);
  const show = at >= 5 ? [...L.slice(0, 4), L[at]] : L.slice(0, 5);
  show.forEach((r, k) => {
    const y = 314 + k * 46;
    g.beginPath();
    g.roundRect(X, y, 600, 40, 10);
    g.fillStyle = r.me ? 'rgba(167,139,250,.24)' : 'rgba(15,23,42,.72)';
    g.fill();
    g.strokeStyle = r.me ? '#a78bfa' : 'rgba(148,163,184,.22)';
    g.lineWidth = 1.5;
    g.stroke();
    g.font = '700 19px "JetBrains Mono", monospace';
    g.fillStyle = r.i ? '#94a3b8' : '#fde68a';
    g.fillText(String(r.i + 1), X + 16, y + 27);
    g.font = '700 21px "Space Grotesk", sans-serif';
    g.fillStyle = '#f1f5f9';
    g.fillText(r.name, X + 56, y + 27, 330);
    g.textAlign = 'right';
    g.font = '700 21px "JetBrains Mono", monospace';
    g.fillText(r.score.toLocaleString(), X + 584, y + 27);
    g.textAlign = 'left';
  });
  g.font = '700 22px "JetBrains Mono", monospace';
  g.fillStyle = '#e2e8f0';
  g.fillText(save.pilot.name || 'PILOT', X, 584);
  g.textAlign = 'right';
  g.font = '700 20px "Space Grotesk", sans-serif';
  g.fillStyle = '#fde68a';
  g.fillText(t('sg.card'), W - 48, 584);
  g.textAlign = 'left';
  frame(g, MODE_COL.daily);
  return cv;
}

export async function inviteCard(save, skinId) {
  await fonts();
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const skin = dressed(SKINS.find((k) => k.id === skinId) ?? SKINS[0], save);
  background(g, skin.colors, 2189);
  ship(g, skin, 300, 315, 230);
  const X = 600;
  g.font = '500 18px "JetBrains Mono", monospace';
  g.fillStyle = '#67e8f9';
  g.fillText('O.R.B.I.T. · SECTOR 7 · 2189', X, 120);
  title(g, X, 200, 60);
  g.font = '500 30px "Space Grotesk", sans-serif';
  g.fillStyle = '#e2e8f0';
  wrap(g, t('menu.tagline'), X, 262, 540, 40);
  g.font = '700 40px "Space Grotesk", sans-serif';
  g.fillStyle = '#fde68a';
  g.fillText(t('card.join'), X, 400);
  g.font = '500 20px "JetBrains Mono", monospace';
  g.fillStyle = '#94a3b8';
  wrap(g, t('card.free').toUpperCase(), X, 448, 540, 30);
  g.font = '700 20px "JetBrains Mono", monospace';
  g.fillStyle = '#c4b5fd';
  g.fillText(t('card.by', { name: save.pilot?.name ?? 'PILOT' }), X, 566);
  frame(g, skin.colors.a);
  return cv;
}

// Rescate entre amigos: kind 'sos' (tu nave herida, a la deriva) o 'thanks' (ya a salvo)
export async function sosCard(kind, { skin, wave, name }, save) {
  await fonts();
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const ask = kind === 'sos';
  const col = ask ? '#fb7185' : '#34d399';
  background(g, skin.colors, 2187 + wave * 31);
  if (ask) {
    // el desgarro de la Costura, detrás de la nave
    g.save();
    g.translate(300, 300);
    g.rotate(0.35);
    g.scale(0.16, 1);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 330);
    r.addColorStop(0, '#ffffff');
    r.addColorStop(0.18, skin.colors.glow);
    r.addColorStop(1, `${skin.colors.glow}00`);
    g.fillStyle = r;
    g.fillRect(-330, -330, 660, 660);
    g.restore();
  }
  ship(g, skin, 300, 300, 200, 0.4, ask ? { dmg: 2, off: true } : {});
  g.textAlign = 'center';
  g.font = '700 26px "Space Grotesk", sans-serif';
  g.fillStyle = skin.colors.a;
  g.fillText(skin.name.toUpperCase(), 300, 566);
  g.textAlign = 'left';
  const X = 600;
  g.font = '500 18px "JetBrains Mono", monospace';
  g.fillStyle = '#67e8f9';
  g.fillText('O.R.B.I.T. · SECTOR 7 · 2189', X, 104);
  title(g, X, 176, 54);
  chip(g, X, 206, t(ask ? 'sos.card.askTag' : 'sos.card.okTag').toUpperCase(), col, true);
  g.textBaseline = 'alphabetic';
  g.font = '700 58px "Space Grotesk", sans-serif';
  g.fillStyle = '#ffffff';
  g.fillText(t(ask ? 'sos.card.ask' : 'sos.card.ok'), X, 336, 550);
  g.font = '500 28px "Space Grotesk", sans-serif';
  g.fillStyle = '#cbd5e1';
  wrap(g, t(ask ? 'sos.card.askSub' : 'sos.card.okSub', { ship: skin.name, n: wave, name }), X, 396, 545, 40);
  g.font = '700 24px "JetBrains Mono", monospace';
  g.fillStyle = '#c4b5fd';
  g.fillText(save.pilot?.name || 'PILOT', X, 566);
  frame(g, col);
  return cv;
}

function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const tryL = line ? `${line} ${w}` : w;
    if (g.measureText(tryL).width > maxW && line) {
      g.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = tryL;
  }
  g.fillText(line, x, y);
}

// ─── ACCIONES ─────────────────────────────────────────────────────────────────────
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

export const toBlob = (cv) => new Promise((res) => cv.toBlob(res, 'image/png'));

// Comparte con la hoja nativa del sistema (imagen + texto + enlace). Devuelve 'shared',
// 'cancel' o 'unsupported' (sin hoja nativa: el panel ofrece copiar y descargar).
export async function nativeShare({ text, url, blob, file }) {
  if (!navigator.share) return 'unsupported';
  const data = { text: `${text} ${SHARE.tag}`, url: url ?? undefined };
  try {
    if (blob) {
      const f = new File([blob], file, { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) data.files = [f];
    }
    await navigator.share(data);
    return 'shared';
  } catch (e) {
    return e?.name === 'AbortError' ? 'cancel' : 'unsupported';
  }
}

export function download(blob, file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// Enlaces directos a redes (se abren en una pestaña nueva)
export function socialLinks(text, url) {
  const tu = encodeURIComponent(`${text} ${url}`);
  const T = encodeURIComponent(`${text} ${SHARE.tag}`);
  const U = encodeURIComponent(url);
  return [
    ['WhatsApp', `https://wa.me/?text=${tu}`],
    ['Telegram', `https://t.me/share/url?url=${U}&text=${T}`],
    ['X', `https://x.com/intent/post?text=${T}&url=${U}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${U}`],
    ['Reddit', `https://www.reddit.com/submit?url=${U}&title=${T}`],
  ];
}

// Resultado contra un reto recibido (para el informe final)
export function challengeResult(ch, r) {
  if (!ch || ch.mode !== r.mode) return null;
  const diff = r.score - ch.score;
  return { won: diff > 0, diff: Math.abs(diff), name: ch.name };
}

