// Azar con semilla, para la Señal del día (todos juegan la misma partida).
//
// withSeed(seed, fn): durante la llamada SÍNCRONA a fn, Math.random sale de un generador
// con esa semilla; al terminar (aunque falle) se restablece el azar de siempre. Así cada
// aparición de una oleada (plan, tipo, posición, trayectoria, variante, peligro especial…)
// es idéntica para todos los jugadores sin tocar los módulos que la calculan, y nada de lo
// demás (física, partículas, dibujo) queda afectado.

// Mezcla de enteros (32 bits) para derivar semillas: hash(día, oleada, pieza…)
export function hash(...parts) {
  let h = 0x811c9dc5;
  for (const p of parts) {
    h = Math.imul(h ^ (p | 0), 0x01000193);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
  }
  return (h >>> 0) || 1;
}

// Generador mulberry32: rápido, 32 bits, buena distribución para un juego
export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function withSeed(seed, fn) {
  if (!seed) return fn();
  const prev = Math.random;
  Math.random = mulberry32(seed);
  try {
    return fn();
  } finally {
    Math.random = prev;
  }
}
