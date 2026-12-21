// CACHÉ DE TEXTURAS ENTRE VISITAS (IndexedDB).
// Generar la textura del planeta hogar es lo que más tarda en la pantalla de carga de un
// celular (ruido + relieve + decorado de 1024×512, 2-3 capas). Se guarda una vez y en las
// siguientes visitas se lee ya hecha. Funciona igual en la página y en los Workers.
// VER: subirlo si cambia el dibujo de los planetas (planets.js) para regenerar las texturas.
// Si IndexedDB no está disponible (navegación privada, iframe sin almacenamiento…), no pasa
// nada: se genera como siempre.
const DB = 'ds2-tex';
const STORE = 't';
const VER = 1;
let open = null;

function db() {
  if (open) return open;
  open = new Promise((res) => {
    try {
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
      rq.onblocked = () => res(null);
    } catch {
      res(null);
    }
  });
  return open;
}

export const texKey = (type, seed, quality) => `v${VER}:${type}:${seed}:${quality === 'low' ? 'l' : 'h'}`;

// Textura guardada o null (nunca falla; como mucho tarda 1,5 s antes de rendirse)
export async function texGet(key) {
  const d = await db();
  if (!d) return null;
  return new Promise((res) => {
    const to = setTimeout(() => res(null), 1500);
    try {
      const rq = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      rq.onsuccess = () => { clearTimeout(to); res(rq.result ?? null); };
      rq.onerror = () => { clearTimeout(to); res(null); };
    } catch {
      clearTimeout(to);
      res(null);
    }
  });
}

// Guarda la textura. Devuelve { copied, done }: copied se cumple en cuanto la copia está
// hecha (desde ahí se puede transferir la textura) y done cuando queda escrita en disco.
export function texPut(key, out) {
  let copied;
  const c = new Promise((r) => { copied = r; });
  const done = put(key, out, copied).finally(() => copied());
  return { copied: c, done };
}
async function put(key, out, copied) {
  const d = await db();
  if (!d || !out) return false;
  try {
    const tx = d.transaction(STORE, 'readwrite');
    const st = tx.objectStore(STORE);
    // solo una versión por planeta: se borran las claves viejas del mismo tipo y semilla
    const base = key.slice(key.indexOf(':') + 1);
    const all = st.getAllKeys();
    all.onsuccess = () => {
      for (const k of all.result) if (k !== key && String(k).slice(String(k).indexOf(':') + 1) === base) st.delete(k);
    };
    st.put(out, key); // aquí se copia
    copied();
    return await new Promise((r) => {
      tx.oncomplete = () => r(true);
      tx.onerror = tx.onabort = () => r(false);
    });
  } catch {
    return false; // sin espacio o sin permiso: se seguirá generando cada vez
  }
}

// Marca rápida (síncrona) de que hay textura guardada: así la primera visita no pierde
// tiempo abriendo la base de datos para no encontrar nada
const FLAG = 'ds2:tex';
export const texSaved = (key) => {
  try { return localStorage.getItem(FLAG) === key; } catch { return false; }
};
export const texMark = (key) => {
  try { localStorage.setItem(FLAG, key); } catch { /* sin almacenamiento */ }
};
