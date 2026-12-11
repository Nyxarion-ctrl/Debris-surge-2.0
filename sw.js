// Service worker de Debris Surge 2.0: SIEMPRE la versión más nueva.
// GitHub Pages manda los archivos con caché de 10 minutos y el navegador guarda los módulos
// JS, así que tras subir cambios se seguía viendo la versión vieja. Aquí cada archivo del
// juego se pide a la red revalidando (cache: 'no-cache' → respuesta 304 rápida si no cambió).
// Si no hay conexión, se usa la última copia guardada para que el juego siga abriendo.
const CACHE = 'ds2-v3';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Solo archivos propios del juego (fuentes externas y APIs pasan directo)
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      const net = await fetch(req, { cache: 'no-cache' });
      if (!net.ok || net.type !== 'basic') return net;
      // Se marca la respuesta como "no-cache" para que el navegador tampoco la reutilice de
      // su caché en memoria al recargar la página (si no, una recarga mostraba lo anterior)
      const headers = new Headers(net.headers);
      headers.set('Cache-Control', 'no-cache');
      const res = new Response(net.body, { status: net.status, statusText: net.statusText, headers });
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
