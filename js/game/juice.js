// Sensación de juego ("game feel"): sacudida de cámara por trauma, congelado breve en los
// impactos (hit-stop), destello de pantalla y pulso de zoom. Reacciona a eventos: ningún
// otro módulo necesita saber que existe.
import { on } from '../core/events.js';

const J = {
  trauma: 0, // 0..1 · la sacudida es trauma² (los golpes fuertes se sienten mucho más)
  freeze: 0, // s restantes de hit-stop
  flash: 0, // 0..1
  flashColor: '#ffffff',
  kick: 0, // pulso de zoom (positivo = acerca)
  slow: 0, // s restantes de cámara lenta (cadenas grandes)
  enabled: true,
  shakeK: 1, // ajuste del jugador: 0 · 0.5 · 1
  flashOn: true,
};

export function setJuiceOpts({ shake, flashes }) {
  J.shakeK = shake === 'off' ? 0 : shake === 'soft' ? 0.45 : 1;
  J.flashOn = flashes;
}

const MAX_SHAKE = 16; // px CSS
const MAX_ROLL = 0.025; // rad

const add = (t) => { J.trauma = Math.min(1, J.trauma + t); };
const freeze = (s) => { J.freeze = Math.max(J.freeze, s); };
const flash = (a, color = '#ffffff') => {
  if (a >= J.flash) J.flashColor = color;
  J.flash = Math.max(J.flash, a);
};

export function initJuice(reduced = false) {
  J.enabled = !reduced;
  on('hit', (e) => { add(e.planet ? 0.5 : 0.62); freeze(0.09); flash(0.35, '#f43f5e'); });
  on('impact', () => add(0.42));
  on('tangleHit', (e) => add(0.05 + 0.04 * e.n));
  on('tangleWake', () => add(0.3));
  on('tangleStun', () => { add(0.4); freeze(0.07); flash(0.18, '#ffe4ef'); });
  on('tangleWhip', () => add(0.14));
  on('tangleSwing', () => add(0.1));
  on('tangleBreak', () => { add(0.5); freeze(0.06); flash(0.22, '#fde68a'); });
  on('tangleFall', () => add(0.5));
  on('explode', () => { add(0.45); freeze(0.05); flash(0.2, '#fb923c'); });
  on('expel', (e) => {
    const big = { legendary: 0.3, military: 0.15, meteor: 0.14, ancient: 0.12, toxic: 0.1 }[e.kind] ?? 0.07;
    add(big);
    if (e.kind === 'legendary') { flash(0.3, '#fbbf24'); freeze(0.06); J.kick = Math.max(J.kick, 0.02); }
    if (e.kind === 'oddity') { flash(0.22, '#f472b6'); freeze(0.05); J.kick = Math.max(J.kick, 0.018); }
  });
  on('carom', (e) => {
    add(0.16 + e.n * 0.04);
    freeze(0.035);
    J.kick = Math.max(J.kick, 0.012 + Math.min(e.n, 15) * 0.0012);
    // cadenas grandes: un instante de cámara lenta en los eslabones clave (5, 8, 12, 15, 20…)
    if (J.enabled && (e.n === 5 || e.n === 8 || e.n === 12 || (e.n >= 15 && e.n % 5 === 0))) {
      J.slow = Math.max(J.slow, 0.42);
      flash(0.12 + Math.min(e.n, 20) * 0.008, '#fde68a');
    }
  });
  on('pulse', (e) => { add(e.hits ? 0.14 : 0.06); J.kick = Math.max(J.kick, 0.008); });
  on('ability', (e) => { add(0.32); flash(0.38, e.color); J.kick = 0.03; });
  on('overload', () => { add(0.85); flash(0.5, '#f43f5e'); J.slow = Math.max(J.slow, 0.7); J.kick = 0.04; }); // colapso de Kessler
  on('clean', () => flash(0.22, '#22d3ee'));
  on('hzShake', (k) => add(k));
  on('milestone', (e) => { add(0.1 + e.tier * 0.06); J.kick = Math.max(J.kick, 0.008 + e.tier * 0.006); });
  on('shieldBreak', () => { add(0.3); flash(0.25, '#34d399'); });
  on('planetShield', () => { add(0.35); flash(0.25, '#60a5fa'); });
  on('hulkCrack', (e) => { add(0.14 + e.stage * 0.08); freeze(0.03); });
  on('hulkBreak', () => { add(0.42); freeze(0.05); flash(0.18, '#c4b5fd'); J.kick = Math.max(J.kick, 0.02); });
  on('coreJolt', () => add(0.18));
  on('shipGone', () => { add(0.85); freeze(0.08); flash(0.45, '#ffffff'); J.kick = 0.035; });
}

export function tickJuice(dt) {
  J.trauma = Math.max(0, J.trauma - dt * 1.5);
  J.freeze = Math.max(0, J.freeze - dt);
  J.flash = Math.max(0, J.flash - dt * 2.6);
  J.kick *= Math.exp(-dt * 7);
  J.slow = Math.max(0, J.slow - dt);
}

// Escala de tiempo de la simulación (casi congelada durante el hit-stop).
export const timeScale = () => (J.freeze > 0 ? 0.06 : J.slow > 0 ? 0.35 : 1);

// Desplazamiento de cámara en px CSS y giro en rad. Ruido suave con senos de distinta frecuencia.
export function shake(rt, out) {
  const s = J.enabled ? J.trauma * J.trauma * J.shakeK : 0;
  out.x = MAX_SHAKE * s * (Math.sin(rt * 53.1) * 0.6 + Math.sin(rt * 31.7 + 1.3) * 0.4);
  out.y = MAX_SHAKE * s * (Math.sin(rt * 47.3 + 2.1) * 0.6 + Math.sin(rt * 27.9) * 0.4);
  out.r = MAX_ROLL * s * Math.sin(rt * 39.5 + 0.7);
  out.z = J.enabled ? J.kick * (J.shakeK ? 1 : 0.3) : 0;
  return out;
}

// Destello de pantalla completa (píxeles de dispositivo).
export function drawFlash(ctx, w, h) {
  if (J.flash < 0.01 || !J.enabled || !J.flashOn) return;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = J.flash * 0.55;
  ctx.fillStyle = J.flashColor;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

export function resetJuice() {
  J.trauma = J.freeze = J.flash = J.kick = J.slow = 0;
}
