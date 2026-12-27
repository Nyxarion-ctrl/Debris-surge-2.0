// ONDA DEL PULSO, PROPIA DE CADA NAVE
//
// Antes el disparo era igual en las diez (dos anillos y diez chispas, solo cambiaba el
// color). Ahora cada unidad suelta la onda a su manera, acorde a su diseño, a su carga
// orbital y a su habilidad:
//   recon    barrido de radar: anillo con marcas de medida y un haz que gira
//   nova     llamarada: corona de lenguas de fuego que se abren con el anillo
//   phantom  distorsión: anillos fantasma desplazados que tiemblan y se desvanecen
//   aurora   refracción: dos hexágonos de cristal girando en sentidos opuestos
//   chrono   reloj: esfera con las 12 horas y dos manecillas que barren
//   warden   colmena: corona de celdas hexagonales que se abren en panal
//   volt     tormenta: frente de rayo quebrado y descargas hacia fuera
//   quantum  implosión: un anillo cae hacia el núcleo mientras otro sale
//   titan    cañonazo: onda gruesa con humo y fogonazos radiales
//   seraph   plumas: alas de luz que se abren en abanico con un halo
// El color es el MISMO que el del indicador de carga (pulsering.js: colors.b): lo que se
// carga es lo que sale. El acento (colors.a) es el color del campo de la nave.
//
// Coste: 3–5 órdenes de dibujo por onda viva (todas las líneas de una forma van en un solo
// trazo), frente a las ~12 de antes (2 anillos + 10 chispas). Como mucho 3 ondas a la vez.
import { on } from '../core/events.js';
import { G } from '../core/state.js';
import { glowDot } from './sprites.js';
import { TAU } from './physics.js';

const LIFE = 0.42; // s
const MAX = 3;
const waves = [];
const easeOut = (t) => 1 - (1 - t) ** 3;

// color de la energía del pulso: el del indicador de carga (unificado)
// (o el comprado en el taller, para todas las naves)
let tint = '';
export const setPulseTint = (c) => { tint = c; };
export const pulseColor = (skin) => tint || skin.colors.b;

export function initPulseWave() {
  on('pulse', (e) => {
    const sk = G.skin;
    if (!sk) return;
    if (waves.length >= MAX) waves.shift();
    waves.push({
      x: e.x, y: e.y, R: e.r, t: 0, id: sk.id, c: pulseColor(sk), a: sk.colors.a,
      k: Math.max(0.55, Math.min(1.5, e.charge ?? 1)), hits: e.hits ?? 0, rot: Math.random() * TAU,
      seed: (Math.random() * 1e6) | 0,
    });
  });
}

export function clearPulseWave() {
  waves.length = 0;
}

export function updatePulseWave(dt) {
  for (let i = waves.length - 1; i >= 0; i--) {
    if ((waves[i].t += dt) >= LIFE) waves.splice(i, 1);
  }
}

// ctx con la transformación de mundo; lw = 1 px de pantalla en unidades de mundo
export function drawPulseWave(ctx, lw) {
  if (!waves.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const w of waves) {
    const p = w.t / LIFE;
    const e = easeOut(p);
    const r = w.R * (0.08 + 0.92 * e);
    const fade = (1 - p) ** 1.25;
    const A = Math.min(1, fade * (0.7 + 0.3 * w.k));
    // fogonazo en el centro (todas): breve
    if (p < 0.35) {
      const f = 1 - p / 0.35;
      const g = w.R * (0.18 + 0.1 * w.k) * (0.6 + 0.4 * f);
      ctx.globalAlpha = f * 0.8;
      ctx.drawImage(glowDot(w.c), w.x - g, w.y - g, g * 2, g * 2);
    }
    (STYLE[w.id] || STYLE.recon)(ctx, w, r, p, A, lw);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function circle(ctx, x, y, r) {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, TAU);
}
function stroke(ctx, col, a, width) {
  ctx.globalAlpha = a;
  ctx.strokeStyle = col;
  ctx.lineWidth = width;
  ctx.stroke();
}
// pseudoazar estable por onda (no parpadea entre fotogramas salvo que se quiera)
const rnd = (s, i) => {
  const v = Math.sin(s * 0.0137 + i * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

const STYLE = {
  // ── RECON · barrido de radar ──
  recon(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    ctx.beginPath();
    circle(ctx, x, y, r);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const k = i % 4 === 0 ? 1.12 : 1.06;
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
    }
    stroke(ctx, w.c, A, lw * 2.2);
    // haz que gira un cuarto de vuelta durante la onda
    const s = w.rot + p * TAU * 0.6;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.97, s - 0.7, s);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(s) * r, y + Math.sin(s) * r);
    stroke(ctx, w.a, A * 0.9, lw * 3.4);
  },

  // ── NOVA · llamarada ──
  nova(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const n = 14;
    const L = r * (0.12 + 0.18 * (1 - p)) * w.k;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = w.rot + (i / n) * TAU + Math.sin(p * 9 + i) * 0.05;
      const len = L * (0.6 + 0.8 * rnd(w.seed, i));
      const h = (TAU / n) * 0.32;
      ctx.moveTo(x + Math.cos(a - h) * r, y + Math.sin(a - h) * r);
      ctx.quadraticCurveTo(x + Math.cos(a) * (r + len * 0.6), y + Math.sin(a) * (r + len * 0.6), x + Math.cos(a) * (r + len), y + Math.sin(a) * (r + len));
      ctx.quadraticCurveTo(x + Math.cos(a) * (r + len * 0.6), y + Math.sin(a) * (r + len * 0.6), x + Math.cos(a + h) * r, y + Math.sin(a + h) * r);
    }
    ctx.globalAlpha = A * 0.75;
    ctx.fillStyle = w.c;
    ctx.fill();
    ctx.beginPath();
    circle(ctx, x, y, r);
    stroke(ctx, w.c, A, lw * 4.5);
    ctx.beginPath();
    circle(ctx, x, y, r * 0.93);
    stroke(ctx, '#fff7ed', A * 0.6, lw * 1.4);
  },

  // ── PHANTOM · distorsión ──
  phantom(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const j = r * 0.035 * (1 - p);
    const jx = (rnd(w.seed, (p * 40) | 0) - 0.5) * j;
    const jy = (rnd(w.seed + 7, (p * 40) | 0) - 0.5) * j;
    ctx.setLineDash([r * 0.22, r * 0.07]);
    ctx.lineDashOffset = -p * r * 0.8;
    ctx.beginPath();
    circle(ctx, x + jx, y + jy, r);
    stroke(ctx, w.c, A, lw * 2.4);
    ctx.setLineDash([r * 0.12, r * 0.16]);
    ctx.lineDashOffset = p * r * 0.6;
    ctx.beginPath();
    circle(ctx, x - jx * 2.2, y - jy * 2.2, r * 0.9);
    stroke(ctx, w.a, A * 0.55, lw * 1.6);
    ctx.setLineDash([]);
    ctx.beginPath();
    circle(ctx, x - jx, y + jx, r * 1.04);
    stroke(ctx, '#ffffff', A * 0.3, lw * 1);
  },

  // ── AURORA · refracción (dos hexágonos que giran opuestos) ──
  aurora(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const poly = (rad, rot) => {
      for (let i = 0; i <= 6; i++) {
        const a = rot + (i / 6) * TAU;
        const px = x + Math.cos(a) * rad;
        const py = y + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    };
    ctx.beginPath();
    poly(r, w.rot + p * 0.9);
    stroke(ctx, w.c, A, lw * 2.4);
    ctx.beginPath();
    poly(r * 0.94, w.rot + Math.PI / 6 - p * 0.9);
    stroke(ctx, w.a, A * 0.75, lw * 1.8);
    // destellos en los vértices: puntas de cristal
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = w.rot + p * 0.9 + (i / 6) * TAU;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      const s = r * 0.06;
      ctx.moveTo(px - s, py);
      ctx.lineTo(px + s, py);
      ctx.moveTo(px, py - s);
      ctx.lineTo(px, py + s);
    }
    stroke(ctx, '#ffffff', A * 0.7, lw * 1.2);
  },

  // ── CHRONO · esfera de reloj con manecillas ──
  chrono(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    ctx.beginPath();
    circle(ctx, x, y, r);
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i / 12) * TAU;
      const k = i % 3 === 0 ? 0.86 : 0.92;
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
    }
    stroke(ctx, w.c, A, lw * 2.2);
    // minutero (vuelta casi completa) y horario (un tercio)
    const m = -Math.PI / 2 + p * TAU * 0.9;
    const h = -Math.PI / 2 + p * TAU * 0.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(m) * r * 0.88, y + Math.sin(m) * r * 0.88);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(h) * r * 0.55, y + Math.sin(h) * r * 0.55);
    stroke(ctx, w.a, A * 0.9, lw * 2.6);
  },

  // ── WARDEN · panal ──
  warden(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const n = 14;
    const s = r * 0.085 * (0.7 + 0.3 * w.k);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = w.rot + (i / n) * TAU;
      const rr = r * (i % 2 ? 0.95 : 1.02);
      const cx = x + Math.cos(a) * rr;
      const cy = y + Math.sin(a) * rr;
      for (let k = 0; k <= 6; k++) {
        const b = a + (k / 6) * TAU;
        const px = cx + Math.cos(b) * s;
        const py = cy + Math.sin(b) * s;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    ctx.globalAlpha = A * 0.22;
    ctx.fillStyle = w.c;
    ctx.fill();
    stroke(ctx, w.c, A, lw * 1.8);
    ctx.beginPath();
    circle(ctx, x, y, r * 0.88);
    stroke(ctx, w.a, A * 0.45, lw * 1.2);
  },

  // ── VOLT · frente de rayo ──
  volt(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const n = 44;
    const f = (p * 30) | 0; // el rayo cambia de forma ~30 veces por segundo
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = w.rot + (i / n) * TAU;
      // quiebro alterno (dentro/fuera) con algo de azar: rayo, no polígono
      const rr = r * (1 + ((i % 2 ? 1 : -1) * 0.035 + (rnd(w.seed + f, i % n) - 0.5) * 0.05));
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    stroke(ctx, w.c, A, lw * 2.2);
    // descargas hacia fuera (6), quebradas
    ctx.beginPath();
    for (let b = 0; b < 6; b++) {
      const a = w.rot + (b / 6) * TAU + 0.3;
      let px = x + Math.cos(a) * r;
      let py = y + Math.sin(a) * r;
      ctx.moveTo(px, py);
      const L = r * 0.22 * (1 - p) * w.k;
      for (let k = 1; k <= 3; k++) {
        const aa = a + (rnd(w.seed + f, b * 5 + k) - 0.5) * 0.9;
        px += Math.cos(aa) * L / 3;
        py += Math.sin(aa) * L / 3;
        ctx.lineTo(px, py);
      }
    }
    stroke(ctx, '#ffffff', A * 0.85, lw * 1.4);
    ctx.beginPath();
    circle(ctx, x, y, r * 0.96);
    stroke(ctx, w.a, A * 0.4, lw * 3.5);
  },

  // ── QUANTUM · implosión y estallido ──
  quantum(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    ctx.beginPath();
    circle(ctx, x, y, r);
    stroke(ctx, w.c, A, lw * 3);
    // anillo que cae hacia el núcleo (el vacío aspira mientras empuja)
    const ri = w.R * 0.55 * (1 - easeOut(Math.min(1, p * 1.6)));
    if (ri > w.R * 0.02) {
      ctx.beginPath();
      circle(ctx, x, y, ri);
      stroke(ctx, w.a, A, lw * 2.4);
    }
    // espiral de materia que sale
    ctx.beginPath();
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        const a = w.rot + (arm / 3) * TAU + k * 1.6 + p * 2;
        const rr = r * (0.3 + 0.7 * k);
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    stroke(ctx, w.c, A * 0.4, lw * 1.4);
  },

  // ── TITAN · cañonazo ──
  titan(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    ctx.beginPath();
    circle(ctx, x, y, r);
    stroke(ctx, w.c, A, lw * (6 - 3 * p));
    ctx.beginPath();
    circle(ctx, x, y, r * 0.9);
    stroke(ctx, '#fef3c7', A * 0.55, lw * 1.6);
    // fogonazos radiales cortos, como bocas de cañón
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = w.rot + (i / 8) * TAU;
      const L = r * 0.16 * (1 - p) * w.k;
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * (r + L), y + Math.sin(a) * (r + L));
    }
    stroke(ctx, w.a, A * 0.9, lw * 3.2);
  },

  // ── SERAPH · alas de luz ──
  seraph(ctx, w, r, p, A, lw) {
    const { x, y } = w;
    const n = 8;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = w.rot + (i / n) * TAU + p * 0.4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const r0 = r * 0.72;
      const r1 = r * 1.06;
      const wd = r * 0.15;
      // pluma: hoja curva de r0 a r1
      ctx.moveTo(x + c * r0, y + s * r0);
      ctx.quadraticCurveTo(x + c * (r0 + r1) / 2 - s * wd, y + s * (r0 + r1) / 2 + c * wd, x + c * r1, y + s * r1);
      ctx.quadraticCurveTo(x + c * (r0 + r1) / 2 + s * wd * 0.4, y + s * (r0 + r1) / 2 - c * wd * 0.4, x + c * r0, y + s * r0);
    }
    ctx.globalAlpha = A * 0.8;
    ctx.fillStyle = w.c;
    ctx.fill();
    stroke(ctx, w.a, A * 0.9, lw * 1.4);
    ctx.beginPath();
    circle(ctx, x, y, r * 0.6);
    stroke(ctx, w.a, A * 0.7, lw * 2);
  },
};
