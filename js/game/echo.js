// EL ECO — la Costura devuelve lo que pierdes (datos y textos en config/echo.js).
//
// Al caer desde la oleada ECO.from, tu nave queda guardada (save.eco). En otra partida se abre
// un desgarro de luz y vuelve a la deriva por el anillo:
//   drift  a la deriva: quédate a su lado hasta cerrar el anillo (los peligros la golpean)
//   fall   se acabó el tiempo: cae hacia el planeta, pero aún se puede salvar
//   escort rescatada: vuela contigo y repite tus pulsos
//   leave  vuelve a su tiempo por el mismo desgarro
// Perderla no cuesta vidas. Una por partida. La primera es siempre la de Okafor, y vuelve
// en cada partida hasta que se rescata. La de un amigo (game/sos.js) pasa delante de todas.
//
// Coste: la nave se hornea dos veces (herida y reparada) al empezar la partida y en el lienzo
// solo se pegan esas imágenes: de 4 a 8 órdenes por fotograma, solo mientras está en pantalla.
// Igual en PC y en celular. No está en G.debris: no cuenta para la saturación ni la oleada.
import { onRebake } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { ECO, SOS, RADIO } from '../config/echo.js';
import { getSkin } from '../config/skins.js';
import { on, emit } from '../core/events.js';
import { t } from '../core/i18n.js';
import { afk } from '../core/state.js';
import { drawSatellite, modelOf } from './ship.js';
import { glowDot } from './sprites.js';
import { mod } from './modifiers.js';
import { launch } from './orbital.js';
import { newChain } from './scoring.js';
import { burst, ring, popup } from './particles.js';
import { isBossWave } from './waves.js';
import { newId, rescued } from './sos.js';
import { say, cutRadio } from '../ui/radio.js';

const TAU = Math.PI * 2;
const HALF = 4.6; // media caja de la imagen horneada (unidades del modelo)
const RIFT = 1.5; // s que está abierto el desgarro
const HIST = 24; // posiciones pasadas (una cada 0,05 s): la doble imagen del eco

const E = {
  ph: '', t: 0, x: 0, y: 0, a: 0, r: 0, rot: 0, k: 0, near: 0, hp: 0, hitT: 0, heal: 0, side: 1,
  px: 0, py: 0, rx: 0, ry: 0, ra: 0, rt: 0, pt: 0, used: false, who: null, skin: null, img: [null, null], tag: null, ppu: 0,
  hx: new Float32Array(HIST), hy: new Float32Array(HIST), hi: 0, ht: 0,
};
let G = null;
let save = null;

// La de un amigo que pidió rescate, si la hay
function friendEcho() {
  const q = save.eco.sos;
  return q.id ? { kind: 'sos', name: q.name, skin: getSkin(q.ship), wave: q.wave, at: SOS.at } : null;
}
// La próxima que devolverá la Costura: { kind, skin, wave (donde cayó), at (donde vuelve) } o null
export function nextEcho(sv = save) {
  if (!sv.eco.first) return { kind: 'first', skin: OKAFOR, wave: 0, at: ECO.first };
  if (!sv.eco.ship) return null;
  return { kind: 'own', skin: getSkin(sv.eco.ship), wave: sv.eco.wave, at: Math.max(ECO.from, Math.min(ECO.last, sv.eco.wave - ECO.back)) };
}
// La Recon de Okafor: la misma nave con la luz violeta de su señal
const base = getSkin('recon');
const OKAFOR = { ...base, fin: 'okafor', colors: { ...base.colors, a: '#a78bfa', b: '#c4b5fd', glow: '#8b5cf6' } };

const allowed = () => ECO.modes.includes(G.mode) && !G.modeCfg.tutorial && !G.signal && !G.trial;

// Partida perdida: la nave queda en la Costura. Devuelve lo que cuenta el informe final
// (main.closeRun), o null. No guarda por su cuenta: closeRun guarda justo después.
export function leaveEcho() {
  if (!allowed() || G.lives > 0 || G.wave.n < (save.eco.first ? ECO.from : 3)) return null;
  if (save.eco.first) Object.assign(save.eco, { ship: G.skin.id, wave: G.wave.n, id: newId() });
  const e = nextEcho();
  return { first: e.kind === 'first', name: e.skin.name, at: e.at };
}

export function initEcho(game, sv) {
  G = game;
  save = sv;
  on('wave', ({ n, phase }) => {
    if (phase !== 'surge' || E.used || E.ph || isBossWave(n) || !E.who || n < E.who.at) return;
    arrive();
  });
  // repite el pulso del jugador un instante después
  on('pulse', () => { if (E.ph === 'escort' && E.pt <= 0) E.pt = ECO.pulse.delay; });
  on('gameover', clearEcho);
}

// Al empezar cada partida: qué nave volverá, y su imagen ya lista (sin tirones a mitad de juego)
export function resetEcho() {
  clearEcho();
  E.used = false;
  E.who = allowed() ? friendEcho() ?? nextEcho() : null;
  E.img[0] = E.img[1] = null;
  if (E.who) bake();
}
export function clearEcho() {
  E.ph = '';
  E.rt = 0;
  G.eco = null;
}

const scale = () => B.sat.r * G.ES * 0.9;
function bake() {
  E.skin = E.who.skin;
  E.ppu = scale() * G.S * G.dpr;
  const px = Math.min(512, Math.ceil(HALF * 2 * E.ppu));
  for (let i = 0; i < 2; i++) {
    const c = Object.assign(document.createElement('canvas'), { width: px, height: px });
    const g = c.getContext('2d');
    g.setTransform(px / (HALF * 2), 0, 0, px / (HALF * 2), px / 2, px / 2);
    drawSatellite(g, E.skin, 1.7, 0, 0, 0, { dmg: i ? 0 : 2, off: true });
    E.img[i] = c;
  }
  E.tag = E.who.name ? nameTag(E.who.name) : null;
}
// Nombre del amigo, ya pintado: en el lienzo es una imagen más, no un texto por fotograma
function nameTag(name) {
  const k = G.dpr;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `700 ${12 * k}px "JetBrains Mono", monospace`;
  g.font = font;
  const w = Math.ceil(g.measureText(name).width + 18 * k);
  c.width = w;
  c.height = Math.ceil(21 * k);
  g.font = font;
  g.fillStyle = 'rgba(2, 6, 23, .72)';
  g.beginPath();
  g.roundRect(0, 0, w, c.height, 7 * k);
  g.fill();
  g.fillStyle = E.skin.colors.a;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, w / 2, c.height / 2 + k * 0.5);
  return c;
}

function openRift(x, y) {
  E.rx = x;
  E.ry = y;
  E.ra = Math.atan2(y, x);
  E.rt = RIFT;
  const c = E.skin.colors;
  ring(x, y, c.a, 0.01, 0.16, 0.7, 0.004);
  burst(x, y, c.b, 10, 0.22, 0.008, 0.7);
}

function arrive() {
  // al otro lado del planeta respecto a la nave: se ve llegar y da tiempo a decidir
  const a = Math.atan2(G.sat.y, G.sat.x) + Math.PI + (Math.random() - 0.5) * 1.2;
  Object.assign(E, { ph: 'drift', used: true, t: 0, a, r: G.portrait ? 0.36 : 0.4, rot: Math.random() * TAU, k: 0, near: 0, hp: ECO.hp, hitT: 0, heal: 0, pt: 0, hi: 0, ht: 0 });
  E.x = Math.cos(a) * E.r;
  E.y = Math.sin(a) * E.r;
  E.hx.fill(E.x);
  E.hy.fill(E.y);
  G.eco = E;
  openRift(E.x, E.y);
  const seen = save.seen.includes('eco');
  if (!seen) save.seen.push('eco');
  say(RADIO[E.who.kind].found, { ship: E.skin.name, n: E.who.wave, name: E.who.name }, seen ? '' : t('eco.hint'));
  emit('ecoFound', { x: E.x });
}

export function tickEcho(dt) {
  if (E.rt > 0) E.rt -= dt;
  if (!E.ph) return;
  E.t += dt;
  if (E.hitT > 0) E.hitT -= dt;
  const s = G.sat;
  if (E.ph === 'escort' || E.ph === 'leave') fly(s, dt);
  else drift(s, dt);
  if (!E.ph) return;
  if ((E.ht += dt) >= 0.05) {
    E.ht = 0;
    E.hi = (E.hi + 1) % HIST;
    E.hx[E.hi] = E.x;
    E.hy[E.hi] = E.y;
  }
}

function drift(s, dt) {
  if (E.ph === 'drift') {
    E.r += (ECO.r - E.r) * (1 - Math.exp(-1.1 * dt));
    if (E.t > lifeS()) {
      E.ph = 'fall';
      emit('ecoFall', { x: E.x });
    }
  } else E.r -= ((ECO.r - G.planetR) / ECO.fall) * dt;
  E.a += ((B.orbit.speed * ECO.speed) / Math.max(0.12, E.r)) * dt;
  E.x = Math.cos(E.a) * E.r;
  E.y = Math.sin(E.a) * E.r;
  E.rot += 0.5 * dt;
  // enganche: avanza a su lado y se pierde despacio al alejarse
  const near = Math.hypot(s.x - E.x, s.y - E.y) < reach() && !afk(G);
  E.near += ((near ? 1 : 0) - E.near) * (1 - Math.exp(-9 * dt));
  const step = Math.floor(E.k * 6);
  E.k = Math.max(0, E.k + (near ? dt / ECO.link : -dt / 9));
  if (near && Math.floor(E.k * 6) > step) emit('ecoLink', { x: E.x, k: E.k });
  if (E.k >= 1) return saved();
  if (E.r <= G.planetR * 1.05) return lost(true);
  knock();
}
const lifeS = () => (G.touch ? ECO.lifeTouch : ECO.life);
const reach = () => ECO.reach * (0.6 + 0.4 * G.ES);

// Un peligro que la toca la daña y sale rebotado (sin puntos: el mérito es protegerla)
function knock() {
  if (E.hitT > 0 || E.t < 1) return;
  const R = B.sat.r * G.ES * 1.4;
  for (const d of G.debris) {
    if (d.dead || !d.type.hazard || d.state === 'expelled' || d.state === 'absorbing') continue;
    const dx = d.x - E.x;
    const dy = d.y - E.y;
    const m = Math.hypot(dx, dy);
    if (m > R + d.r) continue;
    // siempre hacia fuera: el rebote nunca manda un meteoro contra el planeta
    const o = Math.hypot(d.x, d.y) || 1;
    d.vx = (d.x / o) * 0.45 + (dx / (m || 1)) * 0.1;
    d.vy = (d.y / o) * 0.45 + (dy / (m || 1)) * 0.1;
    d.noScore = true;
    launch(d, newChain(G), 'ram');
    E.hitT = 0.9;
    burst(E.x, E.y, '#fdba74', 8, 0.3, 0.008, 0.5);
    emit('ecoHit', { x: E.x });
    if (--E.hp <= 0) lost(false);
    return;
  }
}

function lost(burned) {
  const { x, y, who } = E;
  burst(x, y, '#fb923c', 22, 0.4, 0.012, 0.9);
  ring(x, y, '#fdba74', 0.01, 0.3, 0.6, 0.006);
  clearEcho();
  cutRadio();
  say(RADIO[who.kind].lost, { ship: who.skin.name, name: who.name });
  if (who.kind === 'own') save.eco.ship = ''; // la de Okafor y la de un amigo vuelven en otra partida
  emit('ecoLost', { x, burned });
}

function saved() {
  const { kind, name } = E.who;
  const e = save.eco;
  E.ph = 'escort';
  E.t = 0;
  E.side = E.x >= G.sat.x ? 1 : -1;
  const pts = ECO.pts * G.wave.n;
  const scrap = kind === 'first' ? ECO.scrapFirst : kind === 'sos' ? SOS.scrap : ECO.scrap;
  cutRadio(); // lo que se estaba diciendo ya no viene al caso
  G.score += pts;
  save.scrap += scrap;
  const c = E.skin.colors;
  ring(E.x, E.y, c.a, 0.02, 0.4, 0.7, 0.008);
  ring(E.x, E.y, '#ffffff', 0.01, 0.26, 0.5, 0.004);
  burst(E.x, E.y, c.a, 18, 0.35, 0.01, 0.8);
  popup(E.x, E.y - 0.06, `${t('eco.saved')} +${pts.toLocaleString()}`, c.b, 17);
  if (kind === 'first') {
    e.first = true;
    say(RADIO.first.saved);
  } else if (kind === 'sos') {
    rescued(save);
    say(RADIO.sos.saved, { name });
  } else {
    const S = RADIO.story;
    say(e.n < S.length ? S[e.n] : RADIO.more[(e.n - S.length) % RADIO.more.length]);
    e.n++;
    e.ship = '';
  }
  emit('ecoSaved', { x: E.x, sos: kind === 'sos' });
}

function fly(s, dt) {
  E.heal = Math.min(1, E.heal + dt / 1.2);
  if (E.ph === 'escort') {
    // a un costado, un poco por detrás: por el lado de fuera (sin tapar el planeta) mientras
    // quepa en la pantalla
    const off = 0.1 * G.ES;
    const out = Math.sign(s.x) || 1;
    if (Math.abs(s.x) + off > G.halfW - 0.03) E.side = -out;
    else if (Math.abs(s.x) > 0.06) E.side = out;
    const k = 1 - Math.exp(-5.5 * dt);
    E.x += (s.x + E.side * off - E.x) * k;
    E.y += (s.y + 0.045 + Math.sin(E.t * 2.1) * 0.006 - E.y) * k;
    // nunca por encima del planeta
    const m = Math.hypot(E.x, E.y);
    const min = G.planetR + B.sat.r * G.ES * 1.4;
    if (m < min && m > 0) {
      E.x *= min / m;
      E.y *= min / m;
    }
    turnTo(s.rot, dt, 6);
    if (E.pt > 0 && (E.pt -= dt) <= 0) echoPulse();
    if (E.t < ECO.escort) return;
    // despedida: el desgarro se abre por delante, hacia fuera
    E.ph = 'leave';
    E.t = 0;
    const a = Math.atan2(E.y, E.x);
    E.px = E.x;
    E.py = E.y;
    const d = 0.17;
    openRift(clampX(E.x + Math.cos(a) * d), clampY(E.y + Math.sin(a) * d));
    const bye = RADIO[E.who.kind].leave;
    if (bye) say(bye);
    emit('ecoLeave', { x: E.x });
    return;
  }
  const u = Math.min(1, E.t / 1.1);
  const q = u * u * (3 - 2 * u);
  E.x = E.px + (E.rx - E.px) * q;
  E.y = E.py + (E.ry - E.py) * q;
  turnTo(Math.atan2(E.ry - E.py, E.rx - E.px) + Math.PI / 2, dt, 8);
  if (u >= 1) {
    E.ph = '';
    G.eco = null;
  }
}
const clampX = (x) => Math.max(-G.halfW + 0.05, Math.min(G.halfW - 0.05, x));
const clampY = (y) => Math.max(-G.halfH + 0.12, Math.min(G.halfH - 0.12, y));
function turnTo(a, dt, k) {
  E.rot += Math.atan2(Math.sin(a - E.rot), Math.cos(a - E.rot)) * (1 - Math.exp(-k * dt));
}

// El pulso del eco: el mismo empujón del jugador, más flojo, desde su sitio. A los peligros
// nunca los empuja hacia el planeta: un rescate no puede costarte una vida
function echoPulse() {
  const P = B.pulse;
  const R = P.r * ECO.pulse.r * mod(G, 'pulseRadius');
  const force = P.force * ECO.pulse.force * E.skin.stats.pulse * mod(G, 'pulseForce');
  const id = newChain(G);
  for (const d of G.debris) {
    if (d.dead || d.state === 'absorbing' || d.state === 'expelled') continue;
    const dx = d.x - E.x;
    const dy = d.y - E.y;
    const m = Math.hypot(dx, dy);
    if (m >= R || m < 1e-6) continue;
    if ((d.type.hazard || d.type.heavy) && dx * d.x + dy * d.y < 0) continue;
    const dv = Math.min(P.scale.maxDv, (force * (1 - m / R)) / d.mass ** P.scale.massExp);
    d.vx += (dx / m) * dv;
    d.vy += (dy / m) * dv;
    launch(d, id, 'pulse');
  }
  const c = E.skin.colors;
  ring(E.x, E.y, c.a, 0.015, R / 0.42, 0.42, 0.005);
  emit('ecoPulse', { x: E.x });
}

// ─── Dibujo ──────────────────────────────────────────────────────────────────────
// Desgarro de la Costura: dos destellos estirados que se abren y se cierran
function drawRift(ctx, place, rt) {
  const u = 1 - E.rt / RIFT;
  const o = Math.sin(Math.min(1, u) * Math.PI) ** 0.6; // abre, aguanta y cierra
  const c = E.skin.colors;
  const w = 0.016 * o * (1 + 0.18 * Math.sin(rt * 31));
  const h = 0.105 * o;
  ctx.globalCompositeOperation = 'lighter';
  place(E.rx, E.ry, E.ra, 1);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(glowDot(c.glow), -w * 2.6, -h * 1.25, w * 5.2, h * 2.5);
  ctx.drawImage(glowDot('#ffffff'), -w * 0.8, -h, w * 1.6, h * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

export function drawEcho(ctx, place, world, rt, lw) {
  if (E.rt > 0) drawRift(ctx, place, rt);
  if (!E.ph) return world();
  const c = E.skin.colors;
  const s = G.sat;
  const free = E.ph === 'drift' || E.ph === 'fall';
  const esc = E.ph === 'escort';
  const u = scale();
  // entra y sale por el desgarro: crece al llegar, encoge al irse
  const size = free ? Math.min(1, E.t / 0.8) : E.ph === 'leave' ? 1 - Math.max(0, E.t / 1.1 - 0.55) / 0.45 : 1;
  const z = u * Math.max(0.02, size);
  world();
  if (free) {
    const R = reach();
    const rush = E.ph === 'fall' || E.t > lifeS() - 6;
    const beat = 0.5 + 0.5 * Math.sin(rt * (rush ? 11 : 3.4));
    const col = rush ? '#fb7185' : c.a;
    // zona de enganche y, encima, lo que ya se ha cerrado
    ctx.strokeStyle = col;
    ctx.lineWidth = lw * 1.2;
    ctx.globalAlpha = 0.28 + 0.3 * beat;
    ctx.beginPath();
    ctx.arc(E.x, E.y, R * size, 0, TAU);
    ctx.stroke();
    if (E.k > 0.01) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lw * 3.2;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(E.x, E.y, R * size, -TAU / 4, -TAU / 4 + TAU * Math.min(1, E.k));
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  // enlace: haz entre las dos naves y un impulso de energía que lo recorre
  if (free && E.near > 0.03) {
    const dx = E.x - s.x;
    const dy = E.y - s.y;
    const L = Math.hypot(dx, dy);
    const q = (rt * 1.9) % 1;
    place(s.x, s.y, Math.atan2(dy, dx), 1);
    ctx.globalAlpha = E.near * (0.55 + 0.2 * Math.sin(rt * 27));
    ctx.drawImage(glowDot(c.a), -L * 0.1, -0.007, L * 1.2, 0.014);
    ctx.globalAlpha = E.near * 0.9 * Math.sin(q * Math.PI);
    ctx.drawImage(glowDot('#ffffff'), L * q - 0.016, -0.008, 0.032, 0.016);
  }
  // doble imagen: donde estuvo hace un instante (lo que la hace «eco»)
  const img = E.img[E.heal > 0.5 ? 1 : 0];
  const fl = E.hitT > 0.6 ? 1 : 0;
  for (let i = 1; i <= 2; i++) {
    const j = (E.hi - i * (free ? 7 : 3) + HIST * 2) % HIST;
    place(E.hx[j], E.hy[j], E.rot - (free ? 0.16 * i : 0), z);
    ctx.globalAlpha = (0.26 - 0.09 * i) * (0.8 + 0.2 * Math.sin(rt * 19 + i * 2));
    ctx.drawImage(img, -HALF, -HALF, HALF * 2, HALF * 2);
  }
  // propulsores encendidos al volar contigo
  place(E.x, E.y, E.rot, z);
  if (!free) {
    const M = modelOf(E.skin);
    const mk = M.scale ?? 1;
    ctx.globalAlpha = 0.85 * E.heal;
    for (let i = 0; i < Math.min(2, M.engines.length); i++) {
      const [ex, ey, w, len] = M.engines[i];
      const f = (1.5 + 0.35 * Math.sin(rt * 41 + i)) * len;
      ctx.drawImage(glowDot(c.flame), (ex - w * 1.6) * mk, (ey - w) * mk, w * 3.2 * mk, (w + f) * mk);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // la nave: herida a la deriva; al rescatarla, la reparada aparece encima hasta quedar sola
  const blink = free ? 0.8 + 0.2 * Math.sin(rt * 5) * Math.sin(rt * 13) : 1;
  if (E.heal < 1) {
    ctx.globalAlpha = blink;
    ctx.drawImage(E.img[0], -HALF, -HALF, HALF * 2, HALF * 2);
  }
  if (E.heal > 0) {
    // en sus últimos segundos se desvanece y vuelve: avisa de que se va
    ctx.globalAlpha = E.heal * (esc && E.t > ECO.escort - 2.5 ? 0.72 + 0.28 * Math.sin(rt * 14) : 1);
    ctx.drawImage(E.img[1], -HALF, -HALF, HALF * 2, HALF * 2);
  }
  // baliza (a la deriva) o destello del golpe
  if (free) {
    const b = fl ? 1 : Math.max(0, Math.sin(rt * 4.2)) ** 6;
    if (b > 0.02) {
      const q = fl ? 3.4 : 1.1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = b;
      ctx.drawImage(glowDot(fl ? '#fdba74' : c.a), -q, -q, q * 2, q * 2);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  if (E.tag) {
    // el nombre, siempre derecho y por encima de la nave
    const h = 21 * lw;
    const w = (E.tag.width / E.tag.height) * h;
    world();
    ctx.globalAlpha = Math.min(1, size) * (free ? 0.95 : 0.8);
    ctx.drawImage(E.tag, clampX(E.x) - w / 2, E.y - u * 2.7 - h, w, h);
  }
  ctx.globalAlpha = 1;
  world();
}

onRebake(() => { if (E.who && E.img[0]) bake(); });
