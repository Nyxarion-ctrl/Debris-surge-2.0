// Funciones puras de física y utilidades numéricas compartidas.
export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

export function pickWeighted(items, weightOf) {
  let total = 0;
  for (const it of items) total += weightOf(it);
  let r = Math.random() * total;
  for (const it of items) {
    r -= weightOf(it);
    if (r <= 0 && weightOf(it) > 0) return it;
  }
  return items[0];
}

export function damp(e, k, dt) {
  const f = Math.exp(-k * dt);
  e.vx *= f;
  e.vy *= f;
}

// Acelera e hacia (tx, ty).
export function attract(e, tx, ty, accel, dt) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  e.vx += (dx / d) * accel * dt;
  e.vy += (dy / d) * accel * dt;
}

// Empuje radial desde (ox, oy) con caída lineal. Devuelve la velocidad aplicada (0 si fuera de rango).
export function radialImpulse(e, ox, oy, radius, force) {
  const dx = e.x - ox;
  const dy = e.y - oy;
  const d = Math.hypot(dx, dy);
  if (d >= radius || d < 1e-6) return 0;
  const s = (force * (1 - d / radius)) / e.mass;
  e.vx += (dx / d) * s;
  e.vy += (dy / d) * s;
  return s;
}

// Choque elástico entre círculos con masas. Devuelve la velocidad de impacto (0 si no chocan).
export function resolveCollision(a, b, restitution = 0.85) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1e-6;
  const overlap = a.r + b.r - dist;
  if (overlap <= 0) return 0;
  const nx = dx / dist;
  const ny = dy / dist;
  const ia = 1 / a.mass;
  const ib = 1 / b.mass;
  const im = ia + ib;
  a.x -= nx * overlap * (ia / im);
  a.y -= ny * overlap * (ia / im);
  b.x += nx * overlap * (ib / im);
  b.y += ny * overlap * (ib / im);
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rv > 0) return 0;
  const j = (-(1 + restitution) * rv) / im;
  a.vx -= j * nx * ia;
  a.vy -= j * ny * ia;
  b.vx += j * nx * ib;
  b.vy += j * ny * ib;
  return -rv;
}
