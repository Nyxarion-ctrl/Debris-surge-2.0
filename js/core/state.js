// Estado centralizado de la partida y de la vista.
import { BALANCE as B } from '../config/balance.js';


export const G = {
  phase: 'menu', // menu | playing | paused | over
  mode: 'normal',
  modeCfg: B.modes.normal,
  skin: null,
  quality: 'high',
  gfx: { dim: 0.4, rays: 0.64, halo: 1, rocks: 1, twk: 1 }, // detalle visible (balance.gfx)
  limits: { ...B.limits.high },

  // Vista (px CSS) y mundo (u)
  touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, // pantalla táctil
  W: 0, H: 0, U: 1, ES: 1, SB: 1, dpr: 1, cx: 0, cy: 0, halfW: 1, halfH: 1, viewR: 1,
  planetR: B.geo.planetR, // radio del planeta hogar en u (se adapta al dispositivo)
  ringIn: B.geo.ringIn, // borde interior del anillo en u (se aparta del planeta: setViewport)
  // Cámara: origen del mundo en pantalla (ox, oy en px CSS) y escala S (px por u)
  cam: { x: 0, y: 0, z: 1 }, ox: 0, oy: 0, S: 1,

  t: 0,
  score: 0,
  lives: 0,
  timeLeft: 0,
  pulses: 0, // pulsos que quedan (solo en modos con pulsos limitados: Reacción en cadena)
  sat: { x: 0, y: 0.3, px: 0, py: 0, vx: 0, vy: 0, bank: 0, heading: 0, rot: 0, turn: 0, energy: 1, cd: 0, invuln: 0, surge: 0, dmg: 0 },
  ability: null, // habilidad en curso (js/game/abilities.js)
  death: null, // secuencia de destrucción de la nave (js/game/shipfx.js)
  fieldR: B.field.r,
  danger: false,
  combo: { n: 0, t: 0, mult: 1, max: 0 },
  wave: { n: 1, phase: 'calm', t: 0, budget: 0, spawnT: 0, plan: [], planI: 0, boss: false, bosses: 0, restDur: 0 },
  debris: [],
  mods: [],
  chains: new Map(),
  chainSeq: 0,
  saturation: 0,
  overload: 0,
  stats: { absorbed: 0, expelled: 0, caroms: 0, dist: 0 },
};

// Radio del planeta hogar (en u del mundo) adaptado al dispositivo, de forma progresiva:
//  · crece con la escala de las piezas (G.ES): en teléfonos y tablets las naves y el debris
//    se dibujan más grandes, así el planeta mantiene la misma proporción con ellos en vez
//    de verse diminuto a su lado
//  · en pantallas grandes gana un poco de presencia (sin pasar de +6 %)
//  · en horizontal con poca altura (teléfono acostado) el HUD ocupa arriba y abajo: se
//    contiene un poco para dejar aire entre el planeta y el anillo
//  · topes: nunca menos de 0.075 ni más de 0.092 (el anillo interior está en 0.15: siempre
//    queda hueco para pasar con la nave entre el planeta y el debris)
export function planetRadius(w, h, U, ES) {
  const base = B.geo.planetR * 1.06; // algo más de presencia que antes en todas las pantallas
  const byEntities = 1 + (ES - 1) * 0.5;
  const big = 1 + 0.06 * Math.min(1, Math.max(0, (U - 900) / 700));
  const shortLand = w > h && h < 500 ? 0.96 : 1;
  // PC (ratón/teclado): el planeta algo más grande, +14 % (en pantallas grandes se veía
  // pequeño frente al anillo). En táctil no cambia: allí ya crece con las piezas (ES).
  // (ajuste del 11/12/2026 · casco y planeta en PC)
  const desk = G.touch ? 1 : 1.14;
  const r = Math.min(G.touch ? 0.092 : 0.1, Math.max(0.075, base * byEntities * big * shortLand * desk));
  // +10 px de diámetro en pantalla en TODOS los dispositivos (+5 px de radio, en px CSS),
  // igual para dibujo y choque (ajuste del 13/12/2026). Con el anillo interior en 0.15
  // siempre queda paso para la nave entre el planeta y el debris.
  return r + planetExtra(w, h) / 2 / U;
}
// Planeta hogar más grande (planeta de verdad que defender; la nave no lo eclipsa): +30 px de
// diámetro. En celular vertical +20: con la pantalla estrecha se comía el sitio del anillo.
const isPhone = (w, h) => w < 600 && h / w > 1.3;
const planetExtra = (w, h) => (isPhone(w, h) ? 20 : 30);
// Para que no se coma el hueco oscuro entre el planeta y el anillo de debris, el borde
// INTERIOR del anillo se corre hacia fuera lo que creció el radio por encima de los +10 px de
// antes. Solo se mueve ese borde (dibujo, dónde nacen las piezas y dónde caen los trozos); la
// física de la órbita (velocidades) usa la referencia de siempre, B.geo.ringIn.
const ringPush = (w, h) => (planetExtra(w, h) - 10) / 2;

// Tamaño de DIBUJO de las piezas respecto a su radio de choque. En celular vertical, +8 %:
// se distinguen mejor en movimiento sin cambiar los choques ni la dificultad.
export let DV = 1.15;
const PHONE_ZOOM = 1.02;
const phoneU = (w, h, z) => Math.min(w * z, h * 0.62);
// Talla propia de una nave (B.size.hull) en esta pantalla
let hullPart = 1;
export const hullK = (skin) => 1 + ((B.size.hull[skin?.model] ?? 1) - 1) * hullPart;
// G.SS: la nave en juego, con su talla. La usa todo lo que se dibuja a su medida
Object.defineProperty(G, 'SS', { get: () => G.SB * hullK(G.skin) });
export function setViewport(w, h, dpr) {
  G.W = w;
  G.H = h;
  G.dpr = dpr;
  // Escala del mundo. En celulares en vertical (ancho < 600 px y pantalla alargada) la
  // cámara está algo más lejos que antes (PHONE_ZOOM ×1,02; antes ×1,14): el círculo donde
  // salen las piezas se ve ENTERO, con aire a los lados, y hay un 12 % más de campo.
  const m = Math.min(w, h);
  const phonePortrait = isPhone(w, h);
  G.portrait = phonePortrait;
  DV = phonePortrait && G.touch ? 1.24 : 1.15;
  G.U = phonePortrait ? phoneU(w, h, PHONE_ZOOM) : m;
  // Tamaño de las piezas (naves, debris, meteoros, tóxicos): en pantallas pequeñas
  // crecen para verse y tocarse bien (hasta +42 % en teléfonos en vertical, +30 % en el
  // resto); en PC quedan igual (1).
  // PROPORCIÓN CON EL MUNDO (B.size): nave, debris, peligros, lo que sueltan y sus explosiones
  // salen todos de G.ES, así que esta cifra los encoge o agranda a la vez, dibujo y choque
  // juntos. Es lo que deja aire a los lados y entre pieza y pieza.
  const Z = B.size;
  G.ES = phonePortrait
    ? ((Math.min(1.42, Math.sqrt(820 / phoneU(w, h, 1.14))) * phoneU(w, h, 1.14)) / G.U) * Z.phone
    : Math.min(1.3, Math.max(1, Math.sqrt(820 / G.U))) * (G.touch ? Z.touch : Z.desk);
  // Tablets: pantalla grande pero se juega con el dedo; las piezas no bajan de aquí
  if (G.touch) G.ES = Math.max(G.ES, B.touch.esMin);
  const kind = phonePortrait ? 'phone' : G.touch ? 'touch' : 'desk';
  G.SB = (G.ES * Z.ship[kind]) / Z[kind]; // la nave, algo mayor que las piezas (sin su talla propia)
  hullPart = kind === 'desk' ? 1 : Z.small;
  const pr = planetRadius(w, h, G.U, G.ES);
  G.planetR = pr * Z.planet[kind];
  G.ringIn = B.geo.ringIn + ringPush(w, h) / G.U + G.planetR - pr; // borde interior del anillo (ver arriba)
  G.cx = w / 2;
  G.cy = h / 2;
  G.halfW = w / 2 / G.U;
  G.halfH = h / 2 / G.U;
  G.viewR = Math.hypot(G.halfW, G.halfH);
  applyCamera();
}

// Cámara del mundo de juego. El menú tiene su propia escena (menuScene.js).
// Vista «cercana» (ajuste, solo celular en vertical): el juego está limitado por el ancho
// y arriba/abajo sobra pantalla; la cámara se acerca un 36 % y sigue a la nave a medias
// (todo se ve más grande; lo que queda fuera lo avisan los indicadores de borde).
export const NEAR_Z = 1.36; // mismo encuadre cercano de siempre (la base está ahora más lejos)
export function updateCamera(dt) {
  const k = dt ? 1 - Math.exp(-4 * dt) : 1;
  const near = G.portrait && G.opt?.view === 'near' && (G.phase === 'playing' || G.phase === 'paused');
  const z = near ? NEAR_Z : 1;
  // la nave queda a ~30 % de su distancia al centro (en pantalla), sin pasar de los bordes
  const tx = near ? -G.sat.x * z * 0.7 : 0;
  const ty = near ? Math.max(-0.4, Math.min(0.4, -G.sat.y * z * 0.7)) : 0;
  G.cam.z += (z - G.cam.z) * k;
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
  applyCamera();
}

function applyCamera() {
  G.S = G.U * G.cam.z;
  G.ox = G.cx + G.cam.x * G.U;
  G.oy = G.cy + G.cam.y * G.U;
}

// Sin tocar nada un buen rato: lo que pase solo no da premios (logros, misiones, jefe)
export const AFK_S = 12;
export const afk = (g) => !g.acted || g.idleT > AFK_S;

// cfg: configuración propia de la partida (Señal del día: se arma con la señal de hoy)
export function resetRun(mode, cfg = B.modes[mode] ?? B.modes.normal) {
  Object.assign(G, {
    phase: 'playing', mode, modeCfg: cfg, t: 0, score: 0,
    lives: cfg.lives, timeLeft: cfg.time, pulses: cfg.pulses ?? 0, saturation: 0, satK: 1, overload: 0, chainSeq: 0, danger: false,
  });
  const y = Math.min(0.38, G.halfH - 0.1);
  Object.assign(G.sat, { x: 0, y, px: 0, py: y, vx: 0, vy: 0, bank: 0, heading: 0, rot: 0, turn: 0, energy: 1, cd: 0, invuln: 1, surge: 0, dmg: 0, repair: null, aimHead: null, kx: 0, ky: 0 });
  G.ability = null;
  G.death = null;
  Object.assign(G.combo, { n: 0, t: 0, mult: 1, max: 0 });
  Object.assign(G.wave, { n: 1, phase: 'calm', t: B.waves.calmDur, budget: 0, spawnT: 0.6, plan: [], planI: 0, boss: false, bosses: 0, restDur: 0, drip: 0, theme: null, tangle: false, again: false });
  Object.assign(G.stats, { absorbed: 0, expelled: 0, caroms: 0, dist: 0 });
  G.mods.length = 0;
  G.upg = {}; // mejoras entre oleadas (game/upgrades.js): multiplicadores que lee mod()
  G.upgLv = {};
  G.picking = false;
  G.idleT = 0; // segundos sin tocar nada (player.js)
  G.acted = false; // ¿ha jugado algo en esta partida?
  G.hits = {}; // vidas perdidas por causa: planet · ship · overload (scoring.damage)
  G.firstRun = false; // primera partida de la vida del jugador (main.startRun)
  G.lesson = false; // en las lecciones de esa primera partida (firstRun.js): no se pierden vidas
  G.told = false; // … con una novedad en pantalla y el mundo quieto
  G.graceUsed = false;
  G.modLv = 0; // nivel del módulo de la nave en uso (main.startRun)
  G.tangle = null; // La Maraña en curso (tangle.js)
  G.eco = null; // nave perdida en pantalla (echo.js)
  G.bossMark = null; // amenaza señalada en el remate del jefe (waves.js)
  G.chains.clear();
}
