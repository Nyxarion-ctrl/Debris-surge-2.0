// Capa de plataforma: el mismo juego se publica en CrazyGames, Poki, itch.io y una web
// propia. Este módulo detecta dónde corre, carga SOLO el SDK de esa plataforma y ofrece una
// interfaz única al resto del juego. Cada función activa únicamente lo que esa plataforma
// permite:
//
//                 anuncios entre partidas · anuncio con recompensa · compras · enlaces
//   crazygames          sí                         sí                  sí*      no
//   poki                sí                         sí                  no       no
//   itch / web          no                         no                  no       sí
//   (* compras con Xsolla: función por invitación de CrazyGames y solo con sesión iniciada)
//
// Pruebas: ?platform=crazygames|poki|itch|web fuerza la plataforma · ?adtest=1 simula los
// anuncios con un aviso de 1,5 s (sin SDK) para probar los flujos en local.
// Si el SDK no carga (bloqueador, sin red), todo queda desactivado y el juego sigue normal.
import { emit } from './events.js';
import { STORE } from '../config/edition.js';

const Q = new URLSearchParams(location.search);
const KNOWN = ['crazygames', 'poki', 'itch', 'web'];
const AD_TEST = Q.get('adtest') === '1';

function detect() {
  const forced = Q.get('platform');
  if (KNOWN.includes(forced)) return forced;
  let where = location.hostname;
  try {
    where += ` ${location.ancestorOrigins?.[0] ?? ''} ${document.referrer}`;
  } catch {
    // sin acceso al marco padre: basta con el dominio propio
  }
  if (/crazygames/i.test(where)) return 'crazygames';
  if (/poki(-gdn)?\.(com|io|dev)/i.test(where)) return 'poki';
  if (/itch\.(io|zone)/i.test(where)) return 'itch';
  return 'web';
}

export const PLATFORM = detect();
const S = { ready: false, adblock: false, store: false, catalog: new Map(), owned: new Set(), user: null, inAd: false };
const cg = () => window.CrazyGames?.SDK;
const pk = () => window.PokiSDK;

function loadScript(src, ms = 6000) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    const t = setTimeout(() => fail(new Error('timeout')), ms);
    s.src = src;
    s.async = true;
    s.onload = () => { clearTimeout(t); ok(); };
    s.onerror = () => { clearTimeout(t); fail(new Error('load')); };
    document.head.appendChild(s);
  });
}

// Arranque: nunca bloquea la carga del juego más de unos segundos
export async function initPlatform() {
  try {
    if (PLATFORM === 'crazygames') {
      await loadScript('https://sdk.crazygames.com/crazygames-sdk-v3.js');
      await cg().init();
      cg().game?.loadingStart?.();
      S.ready = true;
      try { S.adblock = !!(await cg().ad.hasAdblock()); } catch { S.adblock = false; }
      await refreshStore();
    } else if (PLATFORM === 'poki') {
      await loadScript('https://game-cdn.poki.com/scripts/v2/poki-sdk.js');
      await pk().init();
      S.ready = true;
    }
  } catch {
    S.ready = false; // sin SDK: sin anuncios ni compras, el juego funciona igual
  }
}

// Tienda (CrazyGames + Xsolla): catálogo con precios e inventario de la cuenta
async function refreshStore() {
  const st = cg()?.store;
  if (!st) return;
  try {
    S.user = await cg().user.getUser();
  } catch {
    S.user = null;
  }
  try {
    const page = await st.getCatalogItems();
    for (const it of page?.items ?? page ?? []) {
      const id = it.sku ?? it.itemId ?? it.id;
      if (id) S.catalog.set(id, it.price?.amount ? `${it.price.amount} ${it.price.currency ?? ''}`.trim() : '');
    }
    S.store = S.catalog.size > 0;
  } catch {
    S.store = false; // tienda no habilitada para el juego (es por invitación)
  }
  if (!S.user || !S.store) return;
  try {
    const inv = await st.getPlayerInventory();
    for (const it of inv?.items ?? inv ?? []) S.owned.add(it.sku ?? it.itemId ?? it.id);
  } catch {
    // inventario no disponible: se usa lo guardado
  }
}

export function loadingDone() {
  if (!S.ready) return;
  if (PLATFORM === 'crazygames') cg().game?.loadingStop?.();
  if (PLATFORM === 'poki') pk().gameLoadingFinished();
}

// Momentos de juego (las plataformas los usan para medir y para no poner anuncios en medio)
let playing = false;
export function gameplay(on) {
  if (!S.ready || on === playing) return;
  playing = on;
  try {
    if (PLATFORM === 'crazygames') (on ? cg().game.gameplayStart() : cg().game.gameplayStop());
    if (PLATFORM === 'poki') (on ? pk().gameplayStart() : pk().gameplayStop());
  } catch {
    // el SDK puede fallar sin romper el juego
  }
}

// Momento feliz (récord, unidad nueva): la plataforma puede celebrarlo a su manera
export function happy() {
  try {
    if (S.ready && PLATFORM === 'crazygames') cg().game.happytime();
    if (S.ready && PLATFORM === 'poki') pk().happyTime?.(1);
  } catch {
    // opcional
  }
}

// Aviso de anuncio simulado (?adtest=1)
function fakeAd() {
  return new Promise((done) => {
    const el = document.createElement('div');
    el.className = 'adtest';
    el.textContent = 'AD TEST';
    document.body.appendChild(el);
    setTimeout(() => { el.remove(); done(true); }, 1500);
  });
}
const begin = () => { S.inAd = true; emit('adStart'); };
const end = () => { if (S.inAd) { S.inAd = false; emit('adEnd'); } };

// Anuncio entre partidas: la plataforma decide si toca mostrarlo (frecuencia propia)
export async function midgame() {
  if (AD_TEST) {
    begin();
    await fakeAd();
    return end();
  }
  if (!S.ready) return;
  try {
    if (PLATFORM === 'crazygames') {
      await new Promise((done) => cg().ad.requestAd('midgame', { adStarted: begin, adFinished: done, adError: done }));
    } else if (PLATFORM === 'poki') {
      await pk().commercialBreak(begin);
    }
  } catch {
    // sin anuncio: se sigue jugando
  }
  end();
}

export const canRewarded = () => AD_TEST || (S.ready && !S.adblock && (PLATFORM === 'crazygames' || PLATFORM === 'poki'));

// Anuncio con recompensa (siempre a petición del jugador). true = se ganó la recompensa
export async function rewarded() {
  if (AD_TEST) {
    begin();
    await fakeAd();
    end();
    return true;
  }
  if (!canRewarded()) return false;
  let ok = false;
  begin();
  try {
    if (PLATFORM === 'crazygames') {
      ok = await new Promise((done) => cg().ad.requestAd('rewarded', { adStarted: () => {}, adFinished: () => done(true), adError: () => done(false) }));
    } else if (PLATFORM === 'poki') {
      ok = !!(await pk().rewardedBreak());
    }
  } catch {
    ok = false;
  }
  end();
  return ok;
}

// Compras (solo CrazyGames con la tienda habilitada)
export const canBuy = (item = STORE.founder) => S.ready && S.store && S.catalog.has(item);
export const priceOf = (item = STORE.founder) => S.catalog.get(item) ?? '';
export const ownsItem = (item) => S.owned.has(item);
export async function buy(item = STORE.founder) {
  if (!canBuy(item)) return false;
  try {
    if (!S.user) {
      await cg().user.showAuthPrompt(); // las compras exigen sesión iniciada
      S.user = await cg().user.getUser();
      if (!S.user) return false;
    }
    await cg().store.buyItem(item);
    S.owned.add(item);
    return true;
  } catch {
    return false; // cancelada o fallida: no se entrega nada
  }
}

// Enlaces de salida (apoyar el juego): no en portales
export const canLink = () => PLATFORM === 'itch' || PLATFORM === 'web';
