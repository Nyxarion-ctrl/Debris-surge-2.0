// AYUDA DE PUNTERÍA (táctil). Con el dedo no hay la precisión del ratón: cuando un arma
// apunta (hoy el cañón del Phantom; mañana cualquier arma o jefe con punto débil), el
// disparo se ajusta al mejor objetivo dentro de un cono delante de la nave.
// En PC (ratón/teclado) no se usa: allí apuntar es parte de la habilidad.
// Uso: if (assistOn(G)) t = pickTarget(G, x, y, ang, { range, cone, prefer })
const TAU = Math.PI * 2;

export const assistOn = (G) => !!G.touch && G.opt?.aim !== false;

const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

// hidden(d): tapado (p. ej. por la Tierra), no se elige.
// Mejor objetivo dentro del cono: pesa sobre todo lo centrado que está (y algo la
// distancia). prefer(d) → bonus para priorizar (p. ej. peligros o puntos débiles).
export function pickTarget(G, x, y, ang, { range = 0.9, cone = 0.38, prefer = null, list = G.debris, hidden = null } = {}) {
  let best = null;
  let bs = Infinity;
  for (const d of list) {
    if (!d || !d.type || d.dead || d.state === 'absorbing' || d.past) continue;
    const dx = d.x - x;
    const dy = d.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > range || dist < 1e-4) continue;
    // el cono se ensancha un poco para piezas grandes o muy cercanas (más fáciles de "ver")
    const off = Math.abs(wrap(Math.atan2(dy, dx) - ang)) - Math.atan2(d.r, dist);
    if (off > cone) continue;
    if (hidden?.(d)) continue;
    const sc = Math.max(0, off) / cone + (dist / range) * 0.35 - (prefer ? prefer(d) : 0);
    if (sc < bs) {
      bs = sc;
      best = d;
    }
  }
  return best;
}
