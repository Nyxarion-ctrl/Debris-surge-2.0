// Vuelo de los drones del Warden (colmena de la carga y escuadrón de la habilidad).
// Formación: cada dron tiene su puesto en un anillo que gira despacio y lo sigue con un
// resorte críticamente amortiguado → llega sin pasarse ni dar vueltas locas.
// Ataque en tres tiempos: FIJAR (se queda en su puesto y apunta la proa), EMBESTIR
// (acelera en línea recta) y VOLVER (el resorte lo devuelve suave a su puesto).
import { TAU } from './physics.js';

// Resorte críticamente amortiguado hacia (tx, ty)
export function springTo(dr, tx, ty, dt, w = 10) {
  const ax = w * w * (tx - dr.x) - 2 * w * dr.vx;
  const ay = w * w * (ty - dr.y) - 2 * w * dr.vy;
  dr.vx += ax * dt;
  dr.vy += ay * dt;
  dr.x += dr.vx * dt;
  dr.y += dr.vy * dt;
}

// Embestida: velocidad hacia el objetivo con giro firme pero sin teletransporte
export function dashTo(dr, tx, ty, dt, speed) {
  const dx = tx - dr.x;
  const dy = ty - dr.y;
  const L = Math.hypot(dx, dy) || 1e-6;
  const k = Math.min(1, dt * 9);
  dr.vx += ((dx / L) * speed - dr.vx) * k;
  dr.vy += ((dy / L) * speed - dr.vy) * k;
  dr.x += dr.vx * dt;
  dr.y += dr.vy * dt;
  return L;
}

// Gira la proa hacia un ángulo con velocidad limitada (rad/s)
export function turnTo(dr, ang, dt, rate = 10) {
  let d = ang - (dr.ang ?? ang);
  d = Math.atan2(Math.sin(d), Math.cos(d));
  dr.ang = (dr.ang ?? ang) + Math.max(-rate * dt, Math.min(rate * dt, d));
}

// Separación suave entre drones que vuelan juntos (evita que se encimen)
export function separate(list, minD, dt) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const L = Math.hypot(dx, dy);
      if (L >= minD || L < 1e-6) continue;
      const f = ((minD - L) / minD) * 0.6 * dt * 60 * 0.01;
      a.x -= (dx / L) * f;
      a.y -= (dy / L) * f;
      b.x += (dx / L) * f;
      b.y += (dy / L) * f;
    }
  }
}

// Puesto i de n en un anillo de radio R que gira con el ángulo base
export function slot(cx, cy, i, n, R, base) {
  const a = base + (i / Math.max(1, n)) * TAU;
  return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, a };
}
