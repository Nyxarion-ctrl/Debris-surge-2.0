// IMÁGENES HORNEADAS Y PÉRDIDA DE LA GRÁFICA
// Casi todo el dibujo (fondo, brillos, naves, estelas, avisos…) se prepara una vez en lienzos
// aparte y luego se copia. Esos lienzos viven en la memoria de la tarjeta gráfica: si el sistema
// la reinicia (controlador, suspensión, falta de memoria, volver a la app en el celular) quedan
// EN BLANCO aunque el juego siga corriendo. Cada módulo que guarda imágenes las registra aquí y,
// al recuperarse la gráfica (core/gpuwatch.js), se olvidan todas de una vez y se rehacen solas.
const resets = [];

// Una caché (Map) de imágenes: se vacía. Se devuelve tal cual, para usarla al declararla
export function baked(map) {
  resets.push(() => map.clear());
  return map;
}
// Lo mismo para una caché por objeto (WeakMap)
export function bakedWeak() {
  let w = new WeakMap();
  resets.push(() => { w = new WeakMap(); });
  return { get: (k) => w.get(k), has: (k) => w.has(k), set: (k, v) => w.set(k, v) };
}
// Cualquier otra imagen suelta: fn la olvida
export const onRebake = (fn) => resets.push(fn);

export function rebake() {
  for (const fn of resets) fn();
}
