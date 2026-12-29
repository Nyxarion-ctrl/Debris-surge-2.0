// Nave del jugador: partes vivas sobre el modelo estático de js/game/art/ships.js.
// Unidad local: 1 = radio de colisión.
//
// El modelo (silueta, paneles, blindaje…) se pre-renderiza UNA vez por unidad y tamaño.
// En cada frame solo se dibuja lo vivo: aura, llamas de sus motores, propulsores laterales,
// luces, núcleo, destello de paneles, partes móviles propias (rotores, cristales, manecillas,
// drones en sus bahías), animación de reposo y los DAÑOS acumulados por vida perdida.
import { baked, onRebake } from '../core/baked.js';
import { glowDot } from './sprites.js';
import { rgba, mix, tintCanvas } from './color.js';
import { TAU } from './physics.js';
import { on } from '../core/events.js';
import { G } from '../core/state.js';
import { reconLive, reconSails } from './art/recon.js';
import { drive, mend, navLamp, navSpark, navBlink, wingPoint, rad } from './art/tech.js';
import { chronoLive } from './art/chrono.js';
import { voltRings } from './art/volt.js';
import { titanRail, titanMount, titanLive } from './art/titan.js';
import { phantomLive } from './art/phantom.js';
import { wardenLive, droneArt, droneTip } from './art/warden.js';
import { WOUNDS, hurtSprite } from './art/wounds.js';
import { prep } from '../core/prep.js';
import { auroraLive, auroraVeil } from './art/aurora.js';
import { seraphLive, seraphHalo } from './art/seraph.js';
import { novaLive, novaCorona } from './art/nova.js';
import { quantumLive } from './art/quantum.js';
import { MODELS, WARDEN_BAYS, TITAN_GUNS, VOLT_TIPS, VOLT_CELLS } from './art/ships.js';

const cache = baked(new Map());
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const modelOf = (skin) => MODELS[skin.model] ?? MODELS.recon;

// full: incluye las partes que normalmente se animan por debajo (alas de Seraph) en su
// pose de reposo; se usa para siluetas, no para el juego.
function staticSprite(skin, ppu, full = false) {
  const M = modelOf(skin);
  const bucket = Math.max(6, Math.ceil(ppu / 4) * 4);
  const key = `${skin.id}${skin.fin ? `@${skin.fin}` : ''}:${bucket}${full && M.under ? ':full' : ''}`;
  let spr = cache.get(key);
  if (spr) return spr;
  const E = full && M.extFull ? M.extFull : M.ext; // con las alas en reposo, la caja completa
  const w = Math.ceil(E[0] * 2 * bucket);
  const h = Math.ceil(E[1] * 2 * bucket);
  spr = canvas(w, h);
  const g = spr.getContext('2d');
  g.translate(w / 2, h / 2);
  g.scale(bucket, bucket);
  if (full) M.under?.(g, skin.colors, null);
  M.draw(g, skin.colors, skin, full); // full: también las piezas que se mueven en vivo
  tintCanvas(spr, skin.colors.tint); // acabado del casco (config/skins.js · FINISHES)
  // lámparas de posición, después del tinte: el rojo y el verde no cambian con el acabado
  for (const [x, y, k, , , , r] of M.lights) if (r) navLamp(g, x, y, r, colOf(skin.colors, k));
  if (cache.size > 60) cache.clear();
  cache.set(key, spr);
  return spr;
}

// -------------------------------------------------------------------------------------
//  Auras animadas por unidad
// -------------------------------------------------------------------------------------
const AURAS = {
  halo: seraphHalo, // art/seraph.js
  // Arc Tempest: va envuelta en su propia tormenta: un campo eléctrico azul que vibra y
  // chispazos que saltan aquí y allá alrededor del casco (celular: 2 a la vez, PC: 3)
  storm(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.16 + 0.06 * Math.sin(t * 7) + 0.04 * Math.sin(t * 23);
    g.drawImage(glowDot(c.a), -2.5, -2.5, 5, 5);
    const f = Math.floor(t * 12);
    const n = TOUCH_DMG ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const h = (((f + i * 5) * 2654435761) >>> 0) / 4294967296;
      if (h < 0.35) continue;
      const a = h * TAU * 7 + i * 2.1;
      const r = 1.55 + (h % 0.1) * 3;
      const a2 = a + 0.35 + h * 0.3;
      g.globalAlpha = 0.85;
      zigzag(g, Math.cos(a) * r, Math.sin(a) * r * 0.9, Math.cos(a2) * r * 1.08, Math.sin(a2) * r * 0.95, i % 2 ? c.b : '#e0f2fe', 0.022, f * 3 + i, 4, 0.14);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  ghost(g, c, t) {
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.6 + i * 0.5) % 1;
      g.strokeStyle = rgba(c.b, 0.45 * (1 - k));
      g.lineWidth = 0.08;
      g.beginPath();
      g.arc(0, 0, 1.9 + k * 1.7, 0, TAU);
      g.stroke();
    }
  },
  sun: novaCorona, // art/nova.js
  // Titan: dos arcos de contención que giran despacio, uno en cada sentido
  ring(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.16);
    g.lineWidth = 0.035;
    g.beginPath();
    g.arc(0, 0, 2.62, 0, TAU);
    g.stroke();
    g.strokeStyle = rgba(c.a, 0.6);
    g.lineWidth = 0.055;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const r = i % 2 ? 2.62 : 2.76;
      const a = t * (i % 2 ? 0.3 : -0.22) + (i >> 1) * Math.PI;
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.arc(0, 0, r, a, a + (i % 2 ? 0.95 : 0.5));
    }
    g.stroke();
  },
  orbitals(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.25);
    g.lineWidth = 0.06;
    g.beginPath();
    g.ellipse(0, 0, 2.9, 1.2, 0, 0, TAU);
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = t * 1.6 + (i * TAU) / 3;
      g.drawImage(glowDot(i ? c.a : c.b), Math.cos(a) * 2.9 - 0.5, Math.sin(a) * 1.2 - 0.5, 1, 1);
    }
    g.globalCompositeOperation = 'source-over';
  },
  prism: auroraVeil, // art/aurora.js
  // Chrono: tres arcos que van cada uno a su ritmo (uno a saltos, uno lento, uno rápido)
  clock(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.16);
    g.lineWidth = 0.03;
    g.beginPath();
    g.arc(0, 0, 2.5, 0, TAU);
    g.stroke();
    g.strokeStyle = rgba(c.b, 0.65);
    g.lineWidth = 0.045;
    g.beginPath();
    for (const [r, a, w] of [[2.5, (Math.floor(t / 1.5) * TAU) / 12, 0.5], [2.64, -t * 0.32, 0.9], [2.38, t * 1.7, 0.28]]) {
      g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      g.arc(0, 0, r, a, a + w);
    }
    g.stroke();
  },
};

// -------------------------------------------------------------------------------------
//  Partes móviles propias de cada modelo (encima del sprite)
// -------------------------------------------------------------------------------------
// Recon: momentos del último pulso y de la última pieza absorbida (para los destellos)
let reconPulseAt = -9;
let reconTakeAt = -9;
on('pulse', () => {
  reconPulseAt = performance.now() / 1000;
});
on('absorb', () => {
  reconTakeAt = performance.now() / 1000;
});

// PC (sin pantalla táctil): algunos detalles vivos se dibujan con todo su degradado
// (álabes del Warden, estela del radar, titileo de cada celda del Recon). En celular y
// tableta van agrupados para gastar menos órdenes.
const SHIP_PC = !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

const LIVE = {
  // ORBITAL RECON (todo su dibujo está en art/recon.js)
  recon(g, c, t, o) {
    const now = performance.now() / 1000;
    const pk = Math.min(1, Math.max(0, 1 - (now - reconPulseAt) / 0.4)); // destello del pulso
    const tk = Math.min(1, Math.max(0, 1 - (now - reconTakeAt) / 0.4)); // pieza recién absorbida
    reconLive(g, c, t, o, pk, tk, now - reconTakeAt, MICRO);
  },
  nova: novaLive, // art/nova.js
  phantom: phantomLive, // art/phantom.js
  // Reactor del Titan que late detrás de la ventana
  titan(g, c, t, o) {
    titanLive(g, c, t, o.boost ? 1 : 0);
    // Cañones de ala: giran hacia su objetivo (o barren despacio en reposo), retroceso por
    // cañón, bobinas que se calientan y fogonazo de boca
    const gun = o.guns;
    for (const [i, [x, y, k]] of TITAN_GUNS.entries()) {
      const aim = gun ? gun.aim[i] : Math.sin(t * 0.5) * 0.18;
      titanCannon(g, c, x, y, aim, gun?.rec[i] ?? 0, gun?.heat[i] ?? 0, gun?.lock ?? false, gun?.barrel[i] ?? 0, t, k);
    }
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.4 + 0.15 * Math.sin(t * 5);
    g.drawImage(glowDot(c.flame), -0.2, 0.66, 0.4, 0.4);
    // Andanada: las celdas lanzamisiles de las alas se abren y destellan en secuencia
    if (o.boost) {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const x = s * (0.92 + (i % 3) * 0.15);
          const y = -0.125 + Math.floor(i / 3) * 0.16;
          const f = (t * 6 + i * 0.37 + (s > 0 ? 0.5 : 0)) % 1;
          g.globalAlpha = 0.35 + 0.65 * (1 - f) ** 2;
          g.fillStyle = f < 0.3 ? '#fff7ed' : c.flame;
          g.fillRect(x - 0.045, y - 0.045, 0.09, 0.09);
          g.globalAlpha *= 0.8;
          g.drawImage(glowDot(c.flame), x - 0.14, y - 0.14, 0.28, 0.28);
        }
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  quantum: quantumLive, // art/quantum.js
  // Arc Tempest: el arco crepita entre los electrodos, la carga sube por las bobinas,
  // las celdas del lomo se llenan en secuencia y a ratos salta una chispa a las alas
  volt(g, c, t, o) {
    const B = o.boost ? 1 : 0;
    const [[lx, ly], [rx, ry]] = VOLT_TIPS;
    voltRings(g, c, t, B);
    g.globalCompositeOperation = 'lighter';
    // Pulsos de carga que suben por cada electrodo hacia la punta
    for (const x of [lx, rx]) {
      const p = (t * (1.4 + B * 2) + (x > 0 ? 0.5 : 0)) % 1;
      g.globalAlpha = 0.85 * Math.sin(p * Math.PI);
      g.drawImage(glowDot(c.a), x - 0.18, -0.5 - p * 1.25 - 0.18, 0.36, 0.36);
    }
    // Esferas de los electrodos cargadas
    const q = 0.65 + 0.35 * Math.sin(t * 9);
    for (const [x, y] of VOLT_TIPS) {
      g.globalAlpha = q;
      g.drawImage(glowDot(c.glow), x - 0.3, y - 0.3, 0.6, 0.6);
    }
    // Arco principal entre las puntas: siempre vivo, más grueso y doble con la habilidad
    const f = Math.floor(t * 20);
    g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 31);
    zigzag(g, lx, ly, rx, ry, '#e0f2fe', 0.035 + B * 0.03, f, 8, 0.16);
    g.globalAlpha = 0.6;
    zigzag(g, lx, ly, rx, ry, c.a, 0.02, f + 7, 6, 0.24 + B * 0.1);
    if (B) zigzag(g, lx, ly, rx, ry, c.b, 0.025, f + 3, 9, 0.3);
    // Chispa ocasional de un electrodo a la punta de ala
    const k = (t * (B ? 5 : 0.9)) % 1;
    if (k < 0.14) {
      const s = Math.floor(t * (B ? 5 : 0.9)) % 2 ? 1 : -1;
      g.globalAlpha = 1 - k / 0.14;
      zigzag(g, s * 0.62, -1.2, s * 1.68, 0.69, c.b, 0.025, f, 7, 0.2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    // Celdas del banco de condensadores: se llenan una tras otra y se vacían de golpe
    const cyc = (t * (0.7 + B * 2)) % 1;
    g.fillStyle = rgba(c.a, 0.9);
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const lvl = Math.max(0, Math.min(1, cyc * 3 - i));
      g.rect(-0.11, VOLT_CELLS[i] + 0.1 - 0.2 * lvl, 0.22, 0.2 * lvl);
    }
    g.fill();
  },
  aurora: auroraLive, // art/aurora.js
  // SWARM MATRIARCH: el ojo, las órdenes y los drones dormidos en sus celdas (art/warden.js)
  warden(g, c, t, o) {
    wardenLive(g, c, t, o);
    if (o.deployed) return;
    const out = o.repair && o.repair.k > 0.01 && o.repair.k < 0.99 ? wardenRepairBays(o.repair.i) : null;
    for (const [i, [x, y]] of WARDEN_BAYS.entries()) {
      if (out && out.includes(i)) continue; // ese dron está reparando la nave
      if (WOUNDS.warden.at.some(([a, b], k) => k < (o.dmg ?? 0) && Math.hypot(a - x, b - y) < 0.3)) continue; // su celda ya no está
      hiveDrone(g, c, t + i, x, y + Math.sin(t * 3 + i) * 0.012, -Math.PI / 2, 0.2, 0);
    }
  },
  chrono: chronoLive, // art/chrono.js
  seraph: seraphLive, // art/seraph.js
};


// Rayos de gloria de Seraph (horneados una vez; se pegan girando con 'lighter')

// Rayo en zigzag (arcos eléctricos)
// Cañón de ala del Golden Titan: cofre blindado octogonal de oro y acero, dos cañones con
// manguito de refrigeración, aletas disipadoras, bobina de energía que se calienta,
// freno de boca ranurado y lente de puntería. aim: giro (0 = proa) · rec: retroceso 0..1
// del último cañón que disparó (barrel 0/1) · heat: calor 0..1
// Cañón del Titan. Las piezas que NO cambian (el tubo con su degradado, las aletas, el
// freno de boca, el cofre octogonal, la placa de acero, los remaches y el pozo de la lente)
// se pintan UNA vez a la resolución de pantalla y se reutilizan: antes eran ~26 órdenes de
// dibujo por cañón y cuatro cañones por fotograma, más de 100 órdenes solo en esta nave.
// En vivo quedan la bobina que se calienta, la lente y el fogonazo, que sí cambian.
const BARREL_BOX = [-0.04, -0.52, 0.08, 0.42]; // caja del tubo en unidades del cañón
const CHEST_BOX = [-0.16, -0.17, 0.32, 0.34]; // caja del cofre
const REST_BOX = [-0.18, -0.53, 0.36, 0.72]; // torreta completa en reposo
// DETALLE SEGÚN EL TAMAÑO REAL (celular). En partida la nave mide unos 24 px por unidad: un brillo
// de 0,09 unidades son 2 px, y un filo de 0,01 no llega a medio píxel. Se mandaban a dibujar
// igual que en el hangar, donde sí se ven. MICRO = la nave se está viendo así de pequeña: lo que no
// llega a un píxel y medio se omite y lo que queda se agrupa. El hangar y el manual, completos.
let MICRO = false;
let hull = null; // tinte del acabado de la nave que se está dibujando
const titanCache = baked(new Map());
function titanPart(name, ppu, box, paint) {
  // resolución en escalones de ~19 %, siempre igual o mayor que la de pantalla (nítido)
  // 1,3x por encima de la resolución de pantalla: los bordes quedan tan nítidos como al
  // dibujarlos a mano, aunque el tamaño en pantalla no caiga justo en la rejilla del sprite
  const P = Math.max(8, 2 ** (Math.ceil(Math.log2(Math.max(1, ppu) * 1.3) * 4) / 4));
  const key = `${name}:${P}${hull?.c ?? ''}`;
  let spr = titanCache.get(key);
  if (spr) return spr;
  const [x0, y0, w, h] = box;
  spr = canvas(Math.max(2, Math.ceil(w * P)), Math.max(2, Math.ceil(h * P)));
  const g = spr.getContext('2d');
  g.scale(spr.width / w, spr.height / h);
  g.translate(-x0, -y0);
  paint(g);
  tintCanvas(spr, hull);
  if (titanCache.size > 16) titanCache.clear();
  titanCache.set(key, spr);
  return spr;
}
export function titanCannon(g, c, x, y, aim, rec, heat, lock, barrel, t, k = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(aim);
  g.scale(k, k);
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b) || 1;
  const bs = titanPart('barrel', ppu, BARREL_BOX, titanRail);
  // en reposo (sin retroceso, calor ni blanco fijado) la torreta entera es una imagen: 1 orden
  // en vez de 6 por cañón. Al apuntar o disparar, sus partes vuelven a moverse por separado
  if (rec <= 0.05 && heat <= 0.05 && !lock) {
    const all = titanPart(`rest${c.b}`, ppu, REST_BOX, (r) => {
      for (const bx of [-0.055, 0.055]) {
        r.drawImage(bs, BARREL_BOX[0] + bx, BARREL_BOX[1], BARREL_BOX[2], BARREL_BOX[3]);
      }
      // carga dormida entre los raíles
      r.fillStyle = rgba(c.flame, 0.55);
      r.fillRect(-0.01, -0.46, 0.02, 0.32);
      r.drawImage(titanPart('chest', ppu, CHEST_BOX, titanMount), CHEST_BOX[0], CHEST_BOX[1], CHEST_BOX[2], CHEST_BOX[3]);
      r.globalCompositeOperation = 'lighter';
      r.globalAlpha = 0.35;
      r.drawImage(glowDot(c.b), -0.06, 0, 0.12, 0.12);
    });
    g.drawImage(all, REST_BOX[0], REST_BOX[1], REST_BOX[2], REST_BOX[3]);
    g.restore();
    return;
  }
  // cañones (debajo del cofre)
  for (const [i, bx] of [-0.055, 0.055].entries()) {
    const kick = i === barrel ? rec * rec * 0.07 : 0;
    g.drawImage(bs, BARREL_BOX[0] + bx, BARREL_BOX[1] + kick, BARREL_BOX[2], BARREL_BOX[3]);
  }
  // carga entre los raíles: se aviva con cada disparo
  g.globalAlpha = 0.55 + heat * 0.45;
  g.fillStyle = heat > 0.5 ? '#fff7ed' : c.flame;
  g.fillRect(-0.01 - heat * 0.008, -0.46, 0.02 + heat * 0.016, 0.32);
  g.globalAlpha = 1;
  g.drawImage(titanPart('chest', ppu, CHEST_BOX, titanMount), CHEST_BOX[0], CHEST_BOX[1], CHEST_BOX[2], CHEST_BOX[3]);
  // lente de puntería (roja al fijar el blanco)
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = lock ? 0.9 + 0.1 * Math.sin(t * 20) : 0.35;
  g.drawImage(glowDot(lock ? '#f43f5e' : c.b), -0.06, 0, 0.12, 0.12);
  // fogonazo y luz en la boca del cañón que acaba de disparar
  if (rec > 0.05) {
    const bx = barrel ? 0.055 : -0.055;
    g.globalAlpha = rec;
    g.drawImage(glowDot('#fff7ed'), bx - 0.09 * rec, -0.56 - 0.09 * rec, 0.18 * rec, 0.18 * rec);
    g.globalAlpha = rec * 0.8;
    g.drawImage(glowDot(c.flame), bx - 0.2 * rec, -0.6 - 0.2 * rec, 0.4 * rec, 0.4 * rec);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.restore();
}

// Caja del cuerpo del dron (unidades del dron, con margen para los trazos)
const DRONE_BOX = [-1.03, -1.1, 2.06, 2.06];
const droneCache = baked(new Map());
function droneSprite(c, ppu, open) {
  // resolución en escalones de ~19 % (siempre igual o mayor que la de pantalla: nítido)
  const P = Math.max(8, 2 ** (Math.ceil(Math.log2(ppu) * 4) / 4));
  const key = `${c.a}${c.b}:${P}:${open}`;
  let spr = droneCache.get(key);
  if (spr) return spr;
  const [x0, y0, w, h] = DRONE_BOX;
  spr = canvas(Math.ceil(w * P), Math.ceil(h * P));
  const g = spr.getContext('2d');
  g.scale(spr.width / w, spr.height / h);
  g.translate(-x0, -y0);
  droneArt(g, c, open);
  tintCanvas(spr, c.tint);
  if (droneCache.size > 40) droneCache.clear();
  droneCache.set(key, spr);
  return spr;
}

// Luces del dron en una sola imagen aditiva: motor de campo (ondas, como la nodriza), núcleo y
// navegación. step: 4 fotogramas en los que las ondas avanzan
const LIGHT_BOX = [-1.15, -0.7, 2.3, 3];
const lightCache = baked(new Map());
function droneLights(c, ppu, thrust, step, nav) {
  const P = Math.max(8, 2 ** (Math.ceil(Math.log2(ppu) * 4) / 4));
  const key = `${c.a}${c.b}:${P}:${thrust}:${step}:${nav ? 1 : 0}`;
  let spr = lightCache.get(key);
  if (spr) return spr;
  const [x0, y0, w, h] = LIGHT_BOX;
  spr = canvas(Math.ceil(w * P), Math.ceil(h * P));
  const g = spr.getContext('2d');
  g.scale(spr.width / w, spr.height / h);
  g.translate(-x0, -y0);
  g.globalCompositeOperation = 'lighter';
  if (thrust > 0) {
    const L = 0.55 + thrust * 0.95;
    g.globalAlpha = 0.75 * thrust;
    g.drawImage(glowDot(c.a), -0.42, 0.4, 0.84, 0.5 + L * 0.8);
    g.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const f = (k + step / 4) / 4;
      g.globalAlpha = (1 - f) * (0.55 + 0.45 * thrust);
      g.strokeStyle = f < 0.3 ? '#ffffff' : c.flame;
      g.lineWidth = 0.075 * (1 - f * 0.5);
      const y = 0.68 + f * L;
      const w = 0.13 + f * 0.14;
      g.beginPath();
      g.moveTo(-w, y);
      g.quadraticCurveTo(0, y + 0.12, w, y);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  g.drawImage(glowDot(c.a), -0.3, -0.5, 0.6, 0.6);
  g.beginPath();
  g.arc(0, -0.2, 0.055, 0, TAU);
  g.fillStyle = '#ffffff';
  g.fill();
  if (nav) {
    const [x, y] = droneTip(thrust);
    g.drawImage(navSpark('#f43f5e'), -x - 0.23, y - 0.23, 0.46, 0.46);
    g.drawImage(navSpark('#34d399'), x - 0.23, y - 0.23, 0.46, 0.46);
  }
  if (lightCache.size > 64) lightCache.clear();
  lightCache.set(key, spr);
  return spr;
}

function droneDocked(c, ppu, nav) {
  const P = Math.max(8, 2 ** (Math.ceil(Math.log2(ppu) * 4) / 4));
  const key = `d${c.a}${c.b}:${P}:${nav ? 1 : 0}`;
  let spr = lightCache.get(key);
  if (spr) return spr;
  spr = canvas(Math.ceil(LIGHT_BOX[2] * P), Math.ceil(3.4 * P));
  const g = spr.getContext('2d');
  g.scale(spr.width / LIGHT_BOX[2], spr.height / 3.4);
  g.translate(-LIGHT_BOX[0], 1.1);
  g.drawImage(droneSprite(c, ppu, 0), DRONE_BOX[0], DRONE_BOX[1], DRONE_BOX[2], DRONE_BOX[3]);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.95;
  g.drawImage(droneLights(c, ppu, 0, 0, nav), LIGHT_BOX[0], LIGHT_BOX[1], LIGHT_BOX[2], LIGHT_BOX[3]);
  lightCache.set(key, spr);
  return spr;
}

// Dron interceptor de la Matriarch (dibujo en art/warden.js). Apunta hacia `a` (radianes, 0 = +x).
// s = medio largo. thrust 0..1: abre las alas y enciende el motor de campo.
// Dos imágenes por dron en vuelo y una acoplado, igual en PC y en celular.
export function hiveDrone(g, c, t, x, y, a, s, thrust = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(a + Math.PI / 2); // el dibujo mira a -y
  g.scale(s, s);
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const th = Math.round(Math.min(1, thrust) * 4) / 4;
  const nav = Math.sin(t * 7) > 0;
  if (!th) {
    g.drawImage(droneDocked(c, ppu, nav), LIGHT_BOX[0], -1.1, LIGHT_BOX[2], 3.4);
    g.restore();
    return;
  }
  g.drawImage(droneSprite(c, ppu, th), DRONE_BOX[0], DRONE_BOX[1], DRONE_BOX[2], DRONE_BOX[3]);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.9 + 0.1 * Math.sin(t * 9);
  g.drawImage(droneLights(c, ppu, th, Math.floor(t * 16) & 3, nav), LIGHT_BOX[0], LIGHT_BOX[1], LIGHT_BOX[2], LIGHT_BOX[3]);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.restore();
}

export function zigzag(g, x0, y0, x1, y1, col, w, seed, n = 7, amp = 0.18) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  g.beginPath();
  g.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const o = Math.sin(seed * 91 + i * 12.9898) * 43758.5453;
    const r = (o - Math.floor(o) - 0.5) * 2 * amp * L * 0.25;
    g.lineTo(x0 + (dx * i) / n + nx * r, y0 + (dy * i) / n + ny * r);
  }
  g.lineTo(x1, y1);
  g.strokeStyle = col;
  g.lineWidth = w;
  g.stroke();
}

// -------------------------------------------------------------------------------------
//  Llamas, propulsores, luces y destello
// -------------------------------------------------------------------------------------
const FL = []; // x, y, ancho, largo de cada motor (reutilizado)
function flames(g, M, c, t, thrust, sputter) {
  FL.length = 0;
  g.globalCompositeOperation = 'lighter';
  for (const [i, [x, y, w, len]] of M.engines.entries()) {
    let f = (0.75 + 0.2 * Math.sin(t * 41 + i) + 0.12 * Math.sin(t * 23 + i * 2) + thrust * 0.9) * len;
    if (sputter) {
      // Motor averiado: tose y se apaga a ratos
      const n = Math.sin(t * 17 + i * 5) + Math.sin(t * 7.3 + i);
      if (n < -1.1) continue;
      f *= 0.55 + 0.25 * Math.sin(t * 53 + i);
    }
    g.globalAlpha = 0.8;
    g.drawImage(glowDot(c.flame), x - w * 2.8, y - w * 1.3, w * 5.6, w * 4 + f * 1.4);
    FL.push(x, y, w, f);
  }
  // la capa de color de todos los motores en un relleno y la blanca en otro (antes 2 por motor)
  g.globalAlpha = 1;
  for (let p = 0; p < 2 && FL.length; p++) {
    g.fillStyle = p ? '#ffffff' : c.flame;
    g.beginPath();
    for (let i = 0; i < FL.length; i += 4) {
      const ww = p ? FL[i + 2] * 0.5 : FL[i + 2];
      g.moveTo(FL[i] - ww, FL[i + 1]);
      g.quadraticCurveTo(FL[i], FL[i + 1] + FL[i + 3] * (p ? 0.8 : 1.25) * 1.3, FL[i] + ww, FL[i + 1]);
      g.closePath();
    }
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

// Propulsores laterales: soplidos cortos cuando la nave cambia de dirección.
function rcs(g, M, c, side, t) {
  if (Math.abs(side) < 0.15 || !M.engines.length) return;
  const s = Math.sign(side);
  const k = Math.min(1, Math.abs(side));
  const x = M.ext[0] * 0.38;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = k * (0.7 + 0.3 * Math.sin(t * 60));
  for (const y of [-0.5, 0.5]) g.drawImage(glowDot(M.drive === true ? c.a : c.flame), -s * x - 0.45, y - 0.2, 0.9, 0.4);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

const colOf = (c, k) => (k === 'a' ? c.a : k === 'b' ? c.b : k);

// luces que se fueron con el trozo arrancado (bits)
const lost = (W, mask) => (W.off ?? []).reduce((b, L, i) => (mask >> i & 1 ? L.reduce((q, k) => q | (1 << k), b) : b), 0);
function lights(g, M, c, t, flicker, boost, off = 0) {
  g.globalCompositeOperation = 'lighter';
  for (const [n, [x0, y0, k, hz, ph, size, lamp]] of M.lights.entries()) {
    if (off >> n & 1) continue;
    const p = (t * hz + ph) % 1;
    let v = lamp ? navBlink(p) : Math.max(0, 1 - Math.abs(p - 0.5) * 5);
    // va en un ala: la sigue cuando gira, se pliega o aletea
    const at = M.split && Math.abs(x0) > M.split ? wingPoint(SAILS, M.split, x0, y0) : M.lightAt?.(x0, y0, t, boost);
    const x = at ? at[0] : x0;
    const y = at ? at[1] : y0;
    if (flicker && Math.sin(t * 29 + x0 * 7) > 0.4) v *= 0.15; // luces que fallan
    if (v <= (MICRO ? 0.06 : 0.02)) continue;
    g.globalAlpha = v;
    g.drawImage(lamp ? navSpark(colOf(c, k)) : glowDot(colOf(c, k)), x - size / 2, y - size / 2, size, size);
  }
  // Núcleo (lente, reactor, estrella…)
  const [cx, cy, cr] = M.core;
  g.globalAlpha = (0.7 + 0.3 * Math.sin(t * 3)) * (flicker ? 0.6 + 0.4 * Math.sin(t * 41) : 1);
  g.drawImage(glowDot(c.glow), cx - cr, cy - cr, cr * 2, cr * 2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// Destello que barre la nave cada pocos segundos (recortado a su silueta)
// Destello que barre la nave: recortado a la silueta real del sprite (no a una elipse,
// que en modelos con huecos —toroide, alas, aros— dejaba un óvalo gris visible).
let GL = null;
function glint(g, M, skin, t, spr) {
  const p = (t * 0.35) % 1;
  if (p > 0.35) return;
  const W = M.ext[0];
  const H = M.ext[1];
  if (!GL || GL.width < spr.width || GL.height < spr.height) GL = canvas(spr.width, spr.height);
  const gg = GL.getContext('2d');
  const sx = spr.width / (W * 2);
  const sy = spr.height / (H * 2);
  gg.setTransform(1, 0, 0, 1, 0, 0);
  gg.globalCompositeOperation = 'source-over';
  gg.clearRect(0, 0, GL.width, GL.height);
  gg.setTransform(sx, 0, 0, sy, spr.width / 2, spr.height / 2);
  const x = -W + (p / 0.35) * W * 2;
  const gr = gg.createLinearGradient(x - 0.5, -1, x + 0.5, 1);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = gr;
  gg.fillRect(-W, -H, W * 2, H * 2);
  gg.setTransform(1, 0, 0, 1, 0, 0);
  gg.globalCompositeOperation = 'destination-in';
  gg.drawImage(spr, 0, 0);
  g.save();
  g.globalCompositeOperation = 'lighter';
  hullImage(g, M, GL, spr.width, spr.height); // el brillo sigue a las velas cuando giran
  g.restore();
}

// ─── Daños: cada vida perdida rompe una parte distinta de la nave (art/wounds.js) ───
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const healA = (k) => 1 - smooth((k - 0.4) / 0.45);
const TOUCH_DMG = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// -------------------------------------------------------------------------------------
//  Animación en reposo (desplazamiento/rotación/escala suaves según la unidad)
// -------------------------------------------------------------------------------------
function idle(g, kind, t) {
  switch (kind) {
    case 'bob': g.translate(0, Math.sin(t * 1.6) * 0.07); break;
    case 'hover': g.translate(Math.sin(t * 13) * 0.015, Math.sin(t * 2.4) * 0.05 + Math.sin(t * 17) * 0.012); break;
    case 'sway': g.rotate(Math.sin(t * 1.3) * 0.05); break;
    case 'pulse': { const k = 1 + Math.sin(t * 2.2) * 0.02; g.scale(k, k); break; }
    case 'drift': g.translate(Math.sin(t * 0.7) * 0.06, Math.cos(t * 0.9) * 0.05); break;
    case 'tick': g.rotate(Math.sin(Math.floor(t * 2) * 1.3) * 0.015); break;
    case 'float': g.translate(0, Math.sin(t * 1.1) * 0.1); g.rotate(Math.sin(t * 0.8) * 0.03); break;
    default: break;
  }
}

// -------------------------------------------------------------------------------------
//  API: el contexto ya viene trasladado/rotado/escalado (1 unidad = radio de la nave)
//  boost: 0..1 habilidad activa · thrust: 0..1 velocidad · side: -1..1 giro lateral
//  o: { dmg: vidas perdidas, deployed: drones fuera (Warden) }
// -------------------------------------------------------------------------------------
// Cascos dañados de la nave en juego, hechos antes del primer golpe
const HURT_READY = new WeakSet();
function prepHurt(spr, skin, M) {
  if (HURT_READY.has(spr)) return;
  HURT_READY.add(spr);
  for (const mask of [1, 3, 7]) prep(`w${skin.id}${spr.width}${mask}`, () => hurtSprite(spr, skin, M, mask));
}
// Casco: una imagen. Con M.split va en tres partes (centro y dos velas, cada una con su giro)
const SAILS = [0, 0, 0, 0];
function hullImage(g, M, img, iw = img.width, ih = img.height) {
  const [W, H] = M.ext;
  if (!M.split) {
    g.drawImage(img, 0, 0, iw, ih, -W, -H, W * 2, H * 2);
    return;
  }
  const S = M.split;
  const k = iw / (W * 2);
  const w = (W - S) * k;
  const Y = M.splitY; // media altura de las velas: no se pega el vacío de arriba y abajo
  const y0 = (H - Y) * k;
  const m = g.getTransform();
  g.drawImage(img, w, 0, S * 2 * k, ih, -S, -H, S * 2, H * 2);
  for (let i = 0; i < 2; i++) {
    const co = Math.cos(SAILS[i * 2]);
    const si = Math.sin(SAILS[i * 2]);
    const px = i ? S : -S; // gira sobre su raíz: la separación con el casco no cambia
    g.transform(co, si, -si, co, px - co * px, SAILS[i * 2 + 1] - si * px);
    g.drawImage(img, i ? iw - w : 0, y0, w, Y * 2 * k, i ? S : -W, -Y, W - S, Y * 2);
    g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  }
}

export function drawSatellite(g, skin, t, boost = 0, thrust = 0, side = 0, o = {}) {
  const c = skin.colors;
  hull = c.tint ?? null;
  const M = modelOf(skin);
  const dmg = o.dmg ?? 0;
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  MICRO = !SHIP_PC && ppu * (M.scale ?? 1) < 44;

  g.save();
  idle(g, skin.motion?.idle, t);
  // Escala visual por modelo: todas ocupan un tamaño parecido en pantalla (la colisión no cambia)
  const k = M.scale ?? 1;
  if (k !== 1) g.scale(k, k);
  g.globalCompositeOperation = 'lighter';
  // Resplandor propio de cada unidad (como en la v1) que respira despacio
  g.globalAlpha = Math.min(1, (0.3 + boost * 0.5) * (M.glowA ?? 1) * (0.9 + 0.1 * Math.sin(t * 1.7)) * G.gfx.halo);
  g.drawImage(glowDot(c.glow), -4.4, -4.4, 8.8, 8.8);
  if (G.gfx.halo >= 1) {
    g.globalAlpha = 0.22 * (M.glowA ?? 1);
    g.drawImage(glowDot(c.b), -2.6, -2.6, 5.2, 5.2);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  AURAS[skin.style?.aura]?.(g, c, t);

  if (!o.off) (M.drive ? drive(g, M.engines, M.drive === 'flame' ? c.flame : c.a, t, thrust, dmg >= 2) : flames(g, M, c, t, thrust, dmg >= 2)); // off: motores apagados (echo.js)
  rcs(g, M, c, side, t);
  // Cuerpo + daños (recortados a la silueta). Nova gira despacio: sus heridas giran con ella.
  const spr = staticSprite(skin, ppu);
  if (G.phase === 'playing' && skin === G.skin) prepHurt(spr, skin, M);
  const spin = skin.motion?.idle === 'spin';
  g.save();
  if (spin) g.rotate(t * 0.25);
  M.under?.(g, c, t, boost, dmg);
  if (M.split) reconSails(t, thrust, side, Math.max(0, 1 - (performance.now() / 1000 - reconPulseAt) / 0.45), boost, dmg, SAILS, M.hurt);
  if (M.wraith && thrust > 0.3) { // Phantom: su imagen se queda atrás un instante
    g.globalAlpha = Math.min(0.28, (thrust - 0.3) * 0.5);
    g.drawImage(spr, -M.ext[0], -M.ext[1] + 0.3 * thrust, M.ext[0] * 2, M.ext[1] * 2);
    g.globalAlpha = 1;
  }
  // heridas: van grabadas en la imagen del casco (0 órdenes). En reparación, la herida se funde con
  // el casco ya sano
  const W = WOUNDS[skin.model];
  const all = (1 << Math.min(3, dmg)) - 1;
  const rep = o.repair && all >> o.repair.i & 1 ? o.repair : null;
  const body = hurtSprite(spr, skin, M, all);
  hullImage(g, M, body);
  if (rep) {
    g.globalAlpha = 1 - healA(rep.k);
    hullImage(g, M, hurtSprite(spr, skin, M, all & ~(1 << rep.i)));
    g.globalAlpha = 1;
  }
  if (all && W) { // y la chispa viva de cada una
    const m1 = g.getTransform();
    const pp = Math.hypot(m1.a, m1.b);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      if (!(all >> i & 1) || (rep && i === rep.i && healA(rep.k) < 0.5)) continue;
      const [x, y] = W.at[i];
      const p = M.split && Math.abs(x) > M.split ? wingPoint(SAILS, M.split, x, y) : W.at[i];
      W.live(g, m1, i, c, t, pp, p[0], p[1]);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
  LIVE[skin.model]?.(g, c, t, { boost, deployed: o.deployed, gun: o.gun, guns: o.guns, net: o.net, energy: o.energy, repair: o.repair, dmg, sails: SAILS });
  // Reparación tras vencer a un jefe (repair.js): cada nave a su manera
  if (o.repair && M.dmg[o.repair.i]) {
    g.save();
    if (spin) g.rotate(t * 0.25);
    const [wx, wy] = M.dmg[o.repair.i];
    (REPAIRS[skin.model] ?? REPAIRS.generic)(g, c, t, o.repair.k, wx, wy, o.repair.i);
    g.restore();
  }
  g.save();
  if (spin) g.rotate(t * 0.25);
  if (!M.noGlint && G.gfx.halo >= 1) glint(g, M, skin, t + skin.id.length, body);
  g.restore();
  lights(g, M, c, t, dmg >= 2, boost, W && all ? lost(W, all) : 0);
  g.restore();
}

// ═══ REPARACIÓN tras vencer a un jefe (repair.js) ═══════════════════════════════════
// k: progreso 0..1 · (wx, wy): la herida que se cierra (coordenadas del modelo)
const outward = (wx, wy) => {
  const L = Math.hypot(wx, wy);
  return L < 0.25 ? [0, -1] : [wx / L, wy / L];
};
// chispas de soldadura deterministas que parpadean
function weldSparks(g, x, y, t, col, n = 7, r = 0.16) {
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const ph = (t * 9 + i * 0.37) % 1;
    const a = i * 2.4 + Math.floor(t * 9 + i * 0.37) * 1.7;
    const r0 = r * 0.2 + ph * r;
    g.globalAlpha = 1 - ph;
    g.strokeStyle = i % 3 ? '#fef3c7' : col;
    g.lineWidth = 0.014;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    g.lineTo(x + Math.cos(a) * (r0 + 0.05), y + Math.sin(a) * (r0 + 0.05) + ph * 0.02);
    g.stroke();
  }
  g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 47);
  g.drawImage(glowDot('#e0f2fe'), x - 0.08, y - 0.08, 0.16, 0.16);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
// anillo de «sellado» al final de la reparación
function sealRing(g, x, y, k, col) {
  const u = (k - 0.78) / 0.2;
  if (u <= 0 || u >= 1) return;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 1 - u;
  g.strokeStyle = col;
  g.lineWidth = 0.03 * (1 - u) + 0.006;
  g.beginPath();
  g.arc(x, y, 0.1 + u * 0.55, 0, TAU);
  g.stroke();
  g.drawImage(glowDot('#ffffff'), x - 0.14 * (1 - u), y - 0.14 * (1 - u), 0.28 * (1 - u), 0.28 * (1 - u));
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// Swarm Matriarch: los dos drones de las bahías más cercanas a la herida
const wbCache = baked(new Map());
function wardenRepairBays(i) {
  if (wbCache.has(i)) return wbCache.get(i);
  const [wx, wy] = MODELS.warden.dmg[i];
  const r = WARDEN_BAYS.map(([x, y], j) => [Math.hypot(x - wx, y - wy), j]).sort((a, b) => a[0] - b[0]).slice(0, 2).map((e) => e[1]);
  wbCache.set(i, r);
  return r;
}

const REPAIRS = {
  // ORBITAL RECON: celdas de luz sólida que se encajan sobre la herida
  recon: (g, c, t, k, wx, wy) => mend(g, c, t, k, wx, wy, 'hex', '#e8eef6'),

  // SWARM MATRIARCH: dos drones salen de sus bahías, rodean la herida, la sueldan con haces
  // lima mientras imprimen una CELDA nueva de cerámica, y vuelven a acoplarse
  warden(g, c, t, k, wx, wy, i) {
    const [dx, dy] = outward(wx, wy);
    const px = -dy;
    const py = dx;
    const go = smooth(k / 0.22);
    const back = smooth((k - 0.8) / 0.2);
    const bays = wardenRepairBays(i);
    // celda nueva (debajo de los drones)
    const pk = smooth((k - 0.36) / 0.26) * (1 - smooth((k - 0.88) / 0.12));
    if (pk > 0) {
      g.save();
      g.translate(wx + dx * 0.25 * (1 - pk), wy + dy * 0.25 * (1 - pk));
      g.globalAlpha = Math.min(1, pk * 1.4);
      // celda de cerámica: la imprimen de dentro hacia fuera
      const cell = (r) => {
        g.beginPath();
        for (let q = 0; q < 6; q++) g.lineTo(Math.sin((q / 6) * TAU) * r, Math.cos((q / 6) * TAU) * r);
        g.closePath();
      };
      const pg = g.createLinearGradient(-0.24, -0.24, 0.24, 0.24);
      pg.addColorStop(0, '#f4f7ec');
      pg.addColorStop(0.5, '#9aa68c');
      pg.addColorStop(1, '#263021');
      cell(0.27 * (0.4 + 0.6 * pk));
      g.fillStyle = pg;
      g.fill();
      g.strokeStyle = c.a;
      g.lineWidth = 0.018;
      g.stroke();
      cell(0.14 * pk);
      g.stroke();
      g.globalAlpha = 1;
      g.restore();
    }
    bays.forEach((b, j) => {
      const [bx, by] = WARDEN_BAYS[b];
      const sgn = j ? 1 : -1;
      const hx = wx + px * sgn * 0.32 + dx * 0.2 + Math.sin(t * 2.3 + j) * 0.02;
      const hy = wy + py * sgn * 0.32 + dy * 0.2 + Math.cos(t * 2.1 + j) * 0.02;
      const u = back > 0 ? 1 - back : go;
      // vuelo curvo: sale hacia fuera de la bahía y entra a la herida
      const ox = (bx + hx) / 2 + Math.sign(bx || 1) * 0.5;
      const oy = (by + hy) / 2 - 0.3;
      const x = (1 - u) * (1 - u) * bx + 2 * (1 - u) * u * ox + u * u * hx;
      const y = (1 - u) * (1 - u) * by + 2 * (1 - u) * u * oy + u * u * hy;
      const hovering = go >= 1 && back <= 0;
      // rumbo: la tangente del vuelo (al volver, al revés); en estacionario, hacia la herida
      const vx = 2 * (1 - u) * (ox - bx) + 2 * u * (hx - ox);
      const vy = 2 * (1 - u) * (oy - by) + 2 * u * (hy - oy);
      const ang = hovering ? Math.atan2(wy - y, wx - x) : Math.atan2(vy, vx) + (back > 0 ? Math.PI : 0);
      // haz de soldadura
      if (hovering && k > 0.3 && k < 0.78) {
        const fl = 0.6 + 0.4 * Math.sin(t * 50 + j * 2);
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        g.strokeStyle = rgba(c.a, 0.45 * fl);
        g.lineWidth = 0.05;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(wx + sgn * 0.06, wy);
        g.stroke();
        g.strokeStyle = rgba('#ecfccb', 0.9 * fl);
        g.lineWidth = 0.014;
        g.stroke();
        g.globalCompositeOperation = 'source-over';
        weldSparks(g, wx + sgn * 0.06, wy, t + j * 0.5, c.a, 5, 0.12);
      }
      hiveDrone(g, c, t + b, x, y, ang, 0.2, hovering ? 0.25 : 1);
    });
    // escaneo de panal sobre la zona reparada
    if (k > 0.55 && k < 0.85) {
      const u = (k - 0.55) / 0.3;
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = rgba(c.a, 0.6 * (1 - Math.abs(u * 2 - 1)));
      g.lineWidth = 0.012;
      g.beginPath();
      g.moveTo(wx - 0.3, wy - 0.22 + u * 0.44);
      g.lineTo(wx + 0.3, wy - 0.22 + u * 0.44);
      g.stroke();
      g.globalCompositeOperation = 'source-over';
    }
    sealRing(g, wx, wy, k, c.a);
  },

  // SOLAR NOVA: el núcleo solar concentra un HAZ DE LUZ sobre el espejo roto; el vidrio se
  // FUNDE al rojo, se derrama sobre la grieta y al enfriarse se vuelve a cristalizar en una
  // celda de espejo nueva que destella
  nova(g, c, t, k, wx, wy) {
    const beam = smooth(k / 0.15) * (1 - smooth((k - 0.62) / 0.12));
    g.globalCompositeOperation = 'lighter';
    if (beam > 0) {
      const L = Math.hypot(wx, wy) || 1;
      const px = -wy / L;
      const py = wx / L;
      // haz principal (se estrecha hacia el espejo) y rayos que convergen
      const w0 = 0.22 * beam;
      g.beginPath();
      g.moveTo(px * w0, py * w0);
      g.lineTo(wx + px * 0.05, wy + py * 0.05);
      g.lineTo(wx - px * 0.05, wy - py * 0.05);
      g.lineTo(-px * w0, -py * w0);
      g.closePath();
      const bg = g.createLinearGradient(0, 0, wx, wy);
      bg.addColorStop(0, rgba('#fff7ed', 0.15 * beam));
      bg.addColorStop(0.7, rgba(c.a, 0.45 * beam));
      bg.addColorStop(1, rgba('#ffffff', 0.85 * beam));
      g.fillStyle = bg;
      g.fill();
      for (let r = 0; r < 4; r++) {
        const a = Math.atan2(wy, wx) + Math.PI + (r - 1.5) * 0.55;
        const sx = wx + Math.cos(a) * 0.7;
        const sy = wy + Math.sin(a) * 0.7;
        g.strokeStyle = rgba('#fde68a', (0.3 + 0.3 * Math.sin(t * 20 + r)) * beam);
        g.lineWidth = 0.018;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(wx, wy);
        g.stroke();
      }
    }
    // vidrio fundido sobre la grieta
    const melt = smooth((k - 0.22) / 0.2) * (1 - smooth((k - 0.62) / 0.15));
    if (melt > 0) {
      const R = 0.3 * melt;
      g.fillStyle = rad(g, wx, wy, R, [[0, `rgba(255,251,235,${0.95 * melt})`], [0.45, rgba('#fb923c', 0.85 * melt)], [1, 'rgba(194,65,12,0)']]);
      g.fillRect(wx - R, wy - R, R * 2, R * 2);
    }
    g.globalCompositeOperation = 'source-over';
    // celda de espejo nueva (cristaliza mientras se enfría)
    const glass = smooth((k - 0.5) / 0.22) * (1 - smooth((k - 0.9) / 0.1));
    if (glass > 0) {
      g.save();
      g.translate(wx, wy);
      g.rotate(Math.atan2(wy, wx));
      g.globalAlpha = glass;
      g.beginPath();
      for (let q = 0; q < 6; q++) g.lineTo(Math.cos((q / 6) * TAU) * 0.27, Math.sin((q / 6) * TAU) * 0.27);
      g.closePath();
      const gg = g.createLinearGradient(-0.27, -0.27, 0.27, 0.27);
      gg.addColorStop(0, '#fef3c7');
      gg.addColorStop(0.5, '#f59e0b');
      gg.addColorStop(1, '#7c2d12');
      g.fillStyle = gg;
      g.fill();
      g.strokeStyle = '#fde68a';
      g.lineWidth = 0.014;
      g.stroke();
      // destello que recorre el espejo nuevo
      g.clip();
      const sw = -0.4 + ((k - 0.55) / 0.3) * 0.8;
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.beginPath();
      g.moveTo(sw - 0.05, -0.3);
      g.lineTo(sw + 0.05, -0.3);
      g.lineTo(sw + 0.12, 0.3);
      g.lineTo(sw + 0.02, 0.3);
      g.closePath();
      g.fill();
      g.restore();
    }
    sealRing(g, wx, wy, k, '#fde68a');
  },

  // PHANTOM WRAITH: los cuadros del camuflaje vuelven uno a uno
  phantom: (g, c, t, k, wx, wy) => mend(g, c, t, k, wx, wy, 'pixel', '#1b2738'),

  // AURORA PRISM: las facetas brotan otra vez y sellan el arcoíris
  aurora: (g, c, t, k, wx, wy) => mend(g, c, t, k, wx, wy, 'gem', mix(c.a, '#ffffff', 0.6), 0, -0.1),

  // GOLDEN TITAN: tres planchas nuevas entran deslizándose y se cierran de golpe
  titan: (g, c, t, k, wx, wy) => mend(g, c, t, k, wx, wy, 'slab', '#f0c23c', 0, 0.86),

  // SERAPH ASCENDANT: plumas de luz que bajan girando, se posan en abanico y cierran la herida
  seraph: (g, c, t, k, wx, wy) => mend(g, c, t, k, wx, wy, 'plume', '#fff3c4', 0, -0.13),

  // respaldo (por si se añade una nave sin reparación propia): luz del color de la nave
  // que cierra la herida en espiral
  generic(g, c, t, k, wx, wy) {
    const a = smooth(k / 0.25) * (1 - smooth((k - 0.85) / 0.15));
    g.globalCompositeOperation = 'lighter';
    for (let m = 0; m < 10; m++) {
      const u = (t * 0.9 + m / 10) % 1;
      const ang = m * 0.63 + u * 4;
      const R = 0.7 * (1 - u);
      g.globalAlpha = a * u;
      g.drawImage(glowDot(m % 2 ? c.a : '#ffffff'), wx + Math.cos(ang) * R - 0.04, wy + Math.sin(ang) * R - 0.04, 0.08, 0.08);
    }
    g.globalAlpha = a * (0.4 + 0.3 * Math.sin(t * 8));
    g.drawImage(glowDot(c.a), wx - 0.3, wy - 0.3, 0.6, 0.6);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    sealRing(g, wx, wy, k, c.a);
  },
};

// Sprite completo del modelo (con alas en reposo) para los restos de la destrucción
export const wreckSprite = (skin, ppu = 64) => staticSprite(skin, ppu, true);

// Silueta (catálogo/hangar bloqueado): el modelo relleno de un solo color con borde.
export function drawSilhouette(g, skin, fill = '#0b1220', rim = 'rgba(148,163,184,.55)') {
  const M = modelOf(skin);
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const spr = staticSprite(skin, ppu, true);
  const tmp = canvas(spr.width, spr.height);
  const tg = tmp.getContext('2d');
  tg.drawImage(spr, 0, 0);
  tg.globalCompositeOperation = 'source-in';
  tg.fillStyle = rim;
  tg.fillRect(0, 0, tmp.width, tmp.height);
  const sc = M.scale ?? 1;
  const E = M.extFull ?? M.ext;
  const W = E[0] * sc;
  const H = E[1] * sc;
  g.drawImage(tmp, -W, -H, W * 2, H * 2);
  tg.globalCompositeOperation = 'source-over';
  tg.clearRect(0, 0, tmp.width, tmp.height);
  tg.drawImage(spr, 0, 0);
  tg.globalCompositeOperation = 'source-in';
  tg.fillStyle = fill;
  tg.fillRect(0, 0, tmp.width, tmp.height);
  const k = 0.94;
  g.drawImage(tmp, -W * k, -H * k, W * 2 * k, H * 2 * k);
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  GL = null;
});
