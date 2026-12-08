// Posición suavizada del puntero (-1..1 en cada eje) para el parallax de los fondos.
// Independiente del input del juego: solo decora, nunca controla nada.
const P = { x: 0, y: 0, tx: 0, ty: 0 };
let bound = false;

function bind() {
  if (bound) return;
  bound = true;
  addEventListener('pointermove', (e) => {
    P.tx = (e.clientX / innerWidth) * 2 - 1;
    P.ty = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  // En móvil sin puntero, una deriva lenta hace el mismo papel
  if (matchMedia('(pointer: coarse)').matches) P.auto = true;
}

export function tickPointer(rt, dt) {
  bind();
  if (P.auto) {
    P.tx = Math.sin(rt * 0.11) * 0.6;
    P.ty = Math.cos(rt * 0.083) * 0.4;
  }
  const k = 1 - Math.exp(-2.5 * dt);
  P.x += (P.tx - P.x) * k;
  P.y += (P.ty - P.y) * k;
  return P;
}

export const pointer = P;
