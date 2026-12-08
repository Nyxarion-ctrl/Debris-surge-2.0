// Bus de eventos mínimo: desacopla la simulación de audio, partículas y UI.
const map = new Map();

export function on(type, fn) {
  if (!map.has(type)) map.set(type, new Set());
  map.get(type).add(fn);
  return () => map.get(type).delete(fn);
}

export function emit(type, data) {
  const set = map.get(type);
  if (set) for (const fn of set) fn(data);
}
