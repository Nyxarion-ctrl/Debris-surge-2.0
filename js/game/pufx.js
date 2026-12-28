// Animaciones de las MEJORAS ACTIVAS (power-ups), cada una acorde a lo que hace.
// Se dibujan en coordenadas de mundo alrededor de la nave (renderer → drawPowerFx).
//   field       campo amplio  · se dibuja con el campo de cada nave, en su color y su forma
//                               (field.js → boost); aquí solo su cuenta atrás
//   shield      escudo        · burbuja de celdas hexagonales con un brillo que la recorre;
//                               no caduca: dura hasta el próximo golpe
//   overcharge  pulso infinito· el anillo de energía arde dorado y crepitan rayos alrededor
//   slow        crono-lento   · reloj de arena que orbita y se da la vuelta, anillo discontinuo y
//                               ondas violetas lentas desde el planeta (el tiempo va a la mitad)
//   double      ×2 puntos     · insignia «×2» dorada que orbita la nave y chispas que suben
// Las mejoras con tiempo muestran un arco de cuenta atrás de su color junto a la nave, que
// parpadea en los últimos 2 s; al terminar, un anillo de su color se deshace.
// (El escudo planetario se dibuja en el planeta: renderer → drawPlanetShield.)
import { onRebake } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { on } from '../core/events.js';
import { glowDot } from './sprites.js';
import { ring, burst } from './particles.js';
import { TAU } from './physics.js';
// Niveles de brillo de las celdas del escudo: PC 12 (la ola de brillo se ve continua),
// celular y tableta 4 (un trazo por nivel)
const SHIELD_LV = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 4 : 12;

const COL = { field: '#22d3ee', shield: '#34d399', overcharge: '#fde047', slow: '#c084fc', double: '#f59e0b', planet: '#60a5fa' };
const TIMED = ['field', 'overcharge', 'slow', 'double'];
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

let G = null;
export function initPowerFx(game) {
  G = game;
  // al caducar una mejora con tiempo: anillo de su color que se deshace alrededor de la nave
  on('modEnd', (src) => {
    const id = typeof src === 'string' && src.startsWith('pu:') ? src.slice(3) : null;
    if (!id || !COL[id] || !G?.sat) return;
    const s = G.sat;
    const c = id === 'field' ? G.skin.colors.a : COL[id];
    ring(s.x, s.y, c, B.sat.r * G.ES * 2, 0.12, 0.45, 0.004);
    burst(s.x, s.y, c, 8, 0.12, 0.005, 0.45);
  });
}

const active = (id) => G.mods.find((m) => m.src === `pu:${id}`);

export function drawPowerFx(ctx, game, rt, lw) {
  G = game;
  if (!G.mods.length) return;
  const s = G.sat;
  const Rs = B.sat.r * G.ES;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  let m;
  // (el Campo amplio se dibuja con el propio campo de cada nave: field.js → boost)
  if ((m = active('slow'))) drawSlow(ctx, s, Rs, rt, lw, m);
  if ((m = active('overcharge'))) drawOver(ctx, s, Rs, rt, lw, m);
  if ((m = active('double'))) drawDouble(ctx, s, Rs, rt, lw, m);
  if ((m = active('shield'))) drawShield(ctx, s, Rs, rt, lw, m);
  // arcos de cuenta atrás (uno por mejora con tiempo, en anillos sucesivos)
  let k = 0;
  for (const id of TIMED) {
    const mm = active(id);
    if (!mm || !Number.isFinite(mm.dur)) continue;
    const R = Rs * (4.15 + k * 0.5);
    k++;
    const f = Math.max(0, mm.t / mm.dur);
    const blink = mm.t < 2 ? 0.45 + 0.55 * Math.abs(Math.sin(rt * 9)) : 1;
    // el Campo amplio lleva el color del campo de la nave (su diseño lo dibuja field.js)
    const cc = id === 'field' ? G.skin.colors.a : COL[id];
    ctx.globalAlpha = 0.22 * blink;
    ctx.strokeStyle = cc;
    ctx.lineWidth = lw * 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, R, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.9 * blink;
    ctx.lineWidth = lw * 2.4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, R, -Math.PI / 2, -Math.PI / 2 + f * TAU);
    ctx.stroke();
    // punta brillante del arco
    const a = -Math.PI / 2 + f * TAU;
    const g = lw * 7;
    ctx.globalAlpha = blink;
    ctx.drawImage(glowDot(cc), s.x + Math.cos(a) * R - g, s.y + Math.sin(a) * R - g, g * 2, g * 2);
  }
  ctx.restore();
}

const deploy = (m) => Math.min(1, (m.age ?? 1) / 0.4);
const ease = (x) => 1 - (1 - x) ** 3;

// ESCUDO: burbuja de celdas hexagonales, brillo que la recorre y destellos; se despliega
// creciendo al recogerlo
// Radio de la burbuja a la medida de cada nave (en radios de nave): lo más lejano de su
// dibujo (incluidas sus piezas semitransparentes: púas de la Nova, triángulo de la Aurora,
// aguja del Chrono, anillos de Titan y Quantum), medido en varios instantes de su
// animación, + 6 % de aire. Antes era 2,89 para todas: varias se salían de la burbuja y el
// Volt y el Seraph nadaban dentro.
//   silueta: recon 3,22 · nova 3,08 · phantom 3,02 · aurora 3,42 · chrono 2,99
//            warden 3,14 · volt 2,93 (escala nueva) · quantum 3,52 · titan 4,02 · seraph 3,77 (seis alas)
const SHIELD_U = { recon: 3.4, nova: 3.26, phantom: 3.2, aurora: 3.62, chrono: 3.17, warden: 3.33, volt: 3.2, quantum: 3.73, titan: 4.26, seraph: 4.0 };
const SHIP_U = 0.9; // la nave se dibuja con 1 radio de nave = 0,9 × B.sat.r

const SHF = 20;
const SHZ = 160;
let SHEET = null;
function shieldSheet(f, c, w) {
  if (!SHEET) SHEET = { cv: Object.assign(document.createElement('canvas'), { width: SHZ * 5, height: SHZ * 4 }), done: 0 };
  if (SHEET.done & (1 << f)) return SHEET.cv;
  SHEET.done |= 1 << f;
  const g = SHEET.cv.getContext('2d');
  const u = SHZ / 2 / 1.15;
  g.setTransform(u, 0, 0, u, ((f % 5) + 0.5) * SHZ, (((f / 5) | 0) + 0.5) * SHZ);
  g.globalAlpha = 0.18;
  g.drawImage(glowDot(c), -1.15, -1.15, 2.3, 2.3);
  g.save();
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.clip();
  g.strokeStyle = c;
  g.lineWidth = w;
  const h = 0.36;
  for (let q = -3; q <= 3; q++) {
    for (let r = -3; r <= 3; r++) {
      const cx = h * 1.5 * q;
      const cy = h * Math.sqrt(3) * (r + q / 2);
      const dist = Math.hypot(cx, cy);
      if (dist > 1.1) continue;
      g.globalAlpha = 0.08 + dist * 0.22 + (0.5 + 0.5 * Math.sin((f / SHF) * TAU - dist * 5 + q)) * 0.12;
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(cx + Math.cos((i / 6) * TAU) * h * 0.92, cy + Math.sin((i / 6) * TAU) * h * 0.92);
      g.closePath();
      g.stroke();
    }
  }
  g.restore();
  g.strokeStyle = c;
  g.globalAlpha = 0.55 + 0.2 * Math.sin((f / SHF) * TAU);
  g.lineWidth = w * 2.2;
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.stroke();
  return SHEET.cv;
}
// Chispas sueltas en celular: puntos de luz de 2–4 px, los del mismo color en un relleno
function dots(ctx, L, col, a) {
  if (L.length) {
    ctx.globalAlpha = a;
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < L.length; i += 3) {
      ctx.moveTo(L[i] + L[i + 2], L[i + 1]);
      ctx.arc(L[i], L[i + 1], L[i + 2], 0, TAU);
    }
    ctx.fill();
  }
  L.length = 0;
}
const D0 = [];
const D1 = [];
function drawShield(ctx, s, Rs, rt, lw, m) {
  const d = ease(deploy(m));
  const R = Rs * SHIP_U * (SHIELD_U[G.skin?.id] ?? 2.89) * (0.6 + 0.4 * d);
  const c = COL.shield;
  if (G.touch) {
    // celular: burbuja (resplandor, celdas con su ola y contorno) horneada en 20 pasos
    const f = Math.floor((((rt * 3) % TAU) / TAU) * SHF) % SHF;
    const cv = shieldSheet(f, c, lw / R);
    ctx.globalAlpha = d;
    const h = R * 1.15;
    ctx.drawImage(cv, (f % 5) * SHZ, ((f / 5) | 0) * SHZ, SHZ, SHZ, s.x - h, s.y - h, h * 2, h * 2);
    shieldShine(ctx, s, R, rt, lw, d);
    return;
  }
  ctx.globalAlpha = 0.18 * d;
  ctx.drawImage(glowDot(c), s.x - R * 1.15, s.y - R * 1.15, R * 2.3, R * 2.3);
  // celdas hexagonales (recortadas a la burbuja)
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, R, 0, TAU);
  ctx.clip();
  const h = R * 0.36;
  ctx.strokeStyle = c;
  ctx.lineWidth = lw;
  // Las celdas se agrupan en 4 niveles de brillo y cada nivel es UN trazo (antes un trazo
  // por celda, ~37). El brillo de cada celda (borde más visible + ola) se redondea al nivel
  // más cercano: a simple vista es el mismo escudo.
  const LV = SHIELD_LV;
  const lo = 0.08;
  const hi = 0.08 + 1.1 * 0.22 + 0.12;
  for (let L = 0; L < LV; L++) {
    let any = false;
    ctx.beginPath();
    for (let q = -3; q <= 3; q++) {
      for (let r = -3; r <= 3; r++) {
        const cx = s.x + h * 1.5 * q;
        const cy = s.y + h * Math.sqrt(3) * (r + q / 2);
        const dist = Math.hypot(cx - s.x, cy - s.y) / R;
        if (dist > 1.1) continue;
        // las celdas del borde se ven más (curvatura) y una ola de brillo las recorre
        const wave = 0.5 + 0.5 * Math.sin(rt * 3 - dist * 5 + q);
        const al = 0.08 + dist * 0.22 + wave * 0.12;
        if (Math.min(LV - 1, Math.floor(((al - lo) / (hi - lo)) * LV)) !== L) continue;
        any = true;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          const x = cx + Math.cos(a) * h * 0.92;
          const y = cy + Math.sin(a) * h * 0.92;
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.closePath();
      }
    }
    if (!any) continue;
    ctx.globalAlpha = d * (lo + ((L + 0.5) / LV) * (hi - lo));
    ctx.stroke();
  }
  ctx.restore();
  // contorno y brillo que gira
  ctx.strokeStyle = c;
  ctx.globalAlpha = (0.55 + 0.2 * Math.sin(rt * 4)) * d;
  ctx.lineWidth = lw * 2.2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, R, 0, TAU);
  ctx.stroke();
  shieldShine(ctx, s, R, rt, lw, d);
}
function shieldShine(ctx, s, R, rt, lw, d) {
  const a = rt * 1.6;
  ctx.strokeStyle = '#d1fae5';
  ctx.globalAlpha = 0.85 * d;
  ctx.lineWidth = lw * 3;
  ctx.beginPath();
  ctx.arc(s.x, s.y, R, a, a + 0.7);
  ctx.stroke();
  // destello en la parte iluminada
  const tw = Math.max(0, Math.sin(rt * 2.3));
  if (tw > 0.2) {
    const g = R * 0.25 * tw;
    ctx.globalAlpha = tw * 0.7 * d;
    ctx.drawImage(glowDot('#ecfdf5'), s.x - R * 0.55 - g, s.y - R * 0.55 - g, g * 2, g * 2);
  }
}

// PULSO INFINITO: el anillo de energía arde dorado y crepitan rayos a su alrededor
function drawOver(ctx, s, Rs, rt, lw, m) {
  const d = ease(deploy(m));
  const c = COL.overcharge;
  const er = Rs * 3.4;
  ctx.strokeStyle = c;
  ctx.globalAlpha = (0.55 + 0.3 * Math.sin(rt * 10)) * d;
  ctx.lineWidth = lw * 4;
  ctx.beginPath();
  ctx.arc(s.x, s.y, er, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.25 * d;
  ctx.lineWidth = lw * 10;
  ctx.stroke();
  // rayos: cambian de forma ~12 veces por segundo
  const f = Math.floor(rt * 12);
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = lw * 1.4;
  ctx.globalAlpha = 0.9 * d;
  ctx.beginPath(); // los tres rayos en un solo trazo
  for (let i = 0; i < 3; i++) {
    if (hash(f * 3 + i) < 0.35) continue;
    const a0 = hash(f * 7 + i * 13) * TAU;
    for (let k = 0; k <= 5; k++) {
      const a = a0 + k * 0.12;
      const r = er * (1 + (hash(f + i * 5 + k) - 0.5) * 0.35);
      const x = s.x + Math.cos(a) * r;
      const y = s.y + Math.sin(a) * r;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
  }
  ctx.stroke();
  // chispas que saltan del anillo
  for (let i = 0; i < 6; i++) {
    const p = (rt * 1.8 + hash(i)) % 1;
    const a = hash(i * 9.1) * TAU + rt * 0.5;
    const r = er * (1 + p * 0.5);
    const g = lw * 4 * (1 - p);
    if (G.touch) {
      D0.push(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, g * 0.45);
      continue;
    }
    ctx.globalAlpha = (1 - p) * d;
    ctx.drawImage(glowDot(c), s.x + Math.cos(a) * r - g, s.y + Math.sin(a) * r - g, g * 2, g * 2);
  }
  dots(ctx, D0, c, 0.85 * d);
}

// CRONO-LENTO: reloj de ARENA violeta que orbita despacio la nave (se da la vuelta cada
// pocos segundos y la arena cae), un anillo discontinuo que gira lento y ondas violetas que
// salen despacio del planeta: todo el debris va a la mitad. (Antes era una esfera de reloj
// con marcas y aguja al mismo radio que el indicador de carga de Chrono Bastion, que es un
// reloj: con esa nave no se distinguía la mejora de la propia nave.)
function drawSlow(ctx, s, Rs, rt, lw, m) {
  const d = ease(deploy(m));
  const c = COL.slow;
  const R = Rs * 3.0;
  // anillo discontinuo lento (sin marcas de hora: no es un reloj)
  ctx.strokeStyle = c;
  ctx.setLineDash([R * 0.35, R * 0.22]);
  ctx.lineDashOffset = -rt * R * 0.12;
  ctx.lineWidth = lw * 1.3;
  ctx.globalAlpha = 0.4 * d;
  ctx.beginPath();
  ctx.arc(s.x, s.y, R * 0.92, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  // reloj de arena que orbita (como la insignia ×2, al otro lado) y gira al vaciarse
  const a = Math.PI - rt * 0.45;
  const hx = s.x + Math.cos(a) * R;
  const hy = s.y + Math.sin(a) * R;
  const cyc = (rt % 3.2) / 3.2; // 3,2 s por vuelta de arena
  const flip = cyc > 0.86 ? ((cyc - 0.86) / 0.14) * Math.PI : 0;
  const hw = Rs * 0.55;
  const hh = Rs * 0.8;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(flip);
  ctx.globalAlpha = 0.9 * d;
  ctx.lineWidth = lw * 1.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw, -hh);
  ctx.lineTo(hw * 0.12, 0);
  ctx.lineTo(hw, hh);
  ctx.lineTo(-hw, hh);
  ctx.lineTo(-hw * 0.12, 0);
  ctx.closePath();
  ctx.stroke();
  // arena: arriba se vacía, abajo se llena, y un hilo cae por el cuello
  const k = flip ? 1 : Math.min(1, cyc / 0.86);
  ctx.fillStyle = c;
  ctx.globalAlpha = 0.7 * d;
  ctx.beginPath();
  const top = (1 - k) * 0.85;
  if (top > 0.02) {
    const y0 = -hh * top;
    const x0 = hw * (0.12 + 0.88 * top) * 0.92;
    ctx.moveTo(-x0, y0);
    ctx.lineTo(x0, y0);
    ctx.lineTo(0, -hh * 0.04);
    ctx.closePath();
  }
  const bot = k * 0.85;
  if (bot > 0.02) {
    const y1 = hh * (1 - bot);
    const x1 = hw * (0.12 + 0.88 * (1 - bot)) * 0.92;
    ctx.moveTo(-x1, y1);
    ctx.lineTo(x1, y1);
    ctx.lineTo(hw * 0.92, hh * 0.98);
    ctx.lineTo(-hw * 0.92, hh * 0.98);
    ctx.closePath();
  }
  if (!flip && k < 1) ctx.rect(-lw * 0.8, 0, lw * 1.6, hh * (1 - bot));
  ctx.fill();
  ctx.restore();
  // ondas lentas desde el planeta (el anillo de juego respira en violeta)
  ctx.strokeStyle = c;
  for (let i = 0; i < 2; i++) {
    const kk = (rt * 0.18 + i * 0.5) % 1;
    ctx.globalAlpha = Math.sin(kk * Math.PI) * 0.22 * d;
    ctx.lineWidth = lw * 3;
    ctx.beginPath();
    const ri = G.ringIn ?? B.geo.ringIn;
    ctx.arc(0, 0, ri + (B.geo.escape - ri) * kk, 0, TAU);
    ctx.stroke();
  }
}

// ×2 PUNTOS: insignia dorada «×2» que orbita la nave y chispas que suben
let BADGE = null;
function badge() {
  if (BADGE) return BADGE;
  BADGE = Object.assign(document.createElement('canvas'), { width: 84, height: 84 });
  const g = BADGE.getContext('2d');
  g.setTransform(3, 0, 0, 3, 42, 42);
  g.font = '800 13px "Space Grotesk", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(40,20,0,.8)';
  g.strokeText('×2', 0, 0.5);
  g.fillStyle = '#fde68a';
  g.fillText('×2', 0, 0.5);
  return BADGE;
}
function drawDouble(ctx, s, Rs, rt, lw, m) {
  const d = ease(deploy(m));
  const c = COL.double;
  const a = rt * 1.3;
  const R = Rs * 3.0;
  const bx = s.x + Math.cos(a) * R;
  const by = s.y + Math.sin(a) * R;
  const g = Rs * 1.1 * (1 + 0.1 * Math.sin(rt * 6));
  ctx.globalAlpha = 0.6 * d;
  ctx.drawImage(glowDot(c), bx - g, by - g, g * 2, g * 2);
  if (G.touch) {
    const h = lw * 14;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = d;
    ctx.drawImage(badge(), bx - h, by - h, h * 2, h * 2);
    ctx.globalCompositeOperation = 'lighter';
  } else {
  // texto en píxeles de pantalla (las fuentes no admiten tamaños por debajo de 1 px)
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(lw, lw);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = d;
  ctx.font = '800 13px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(40,20,0,.8)';
  ctx.strokeText('×2', 0, 0.5);
  ctx.fillStyle = '#fde68a';
  ctx.fillText('×2', 0, 0.5);
  ctx.restore();
  }
  // chispas doradas que suben desde la nave
  for (let i = 0; i < 7; i++) {
    const p = (rt * 0.7 + hash(i)) % 1;
    const x = s.x + (hash(i * 5.3) - 0.5) * Rs * 3;
    const y = s.y + Rs - p * Rs * 4;
    const gg = lw * 3.5 * (1 - p * 0.5);
    if (G.touch) {
      (i % 2 ? D0 : D1).push(x, y, gg * 0.5 * Math.sin(p * Math.PI));
      continue;
    }
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8 * d;
    ctx.drawImage(glowDot(i % 2 ? '#fde68a' : c), x - gg, y - gg, gg * 2, gg * 2);
  }
  dots(ctx, D0, '#fde68a', 0.8 * d);
  dots(ctx, D1, c, 0.8 * d);
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  SHEET = null;
  BADGE = null;
});
