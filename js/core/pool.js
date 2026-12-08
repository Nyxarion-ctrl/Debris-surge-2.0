// Pool genérico de objetos para evitar basura en el loop principal.
export function createPool(factory, reset, prealloc = 0) {
  const free = [];
  for (let i = 0; i < prealloc; i++) free.push(factory());
  return {
    acquire: () => free.pop() ?? factory(),
    release(o) {
      reset?.(o);
      free.push(o);
    },
  };
}

// Quita arr[i] en O(1) sin conservar el orden (seguro al recorrer hacia atrás).
export function swapRemove(arr, i) {
  const last = arr.pop();
  if (i < arr.length) arr[i] = last;
}
