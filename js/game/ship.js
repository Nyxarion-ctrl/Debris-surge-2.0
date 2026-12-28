// Nave del jugador: partes vivas sobre el modelo estático de js/game/art/ships.js.
// Unidad local: 1 = radio de colisión.
//
// El modelo (silueta, paneles, blindaje…) se pre-renderiza UNA vez por unidad y tamaño.
// En cada frame solo se dibuja lo vivo: aura, llamas de sus motores, propulsores laterales,
// luces, núcleo, destello de paneles, partes móviles propias (rotores, cristales, manecillas,
// drones en sus bahías), animación de reposo y los DAÑOS acumulados por vida perdida.
import { baked, bakedWeak, onRebake } from '../core/baked.js';
import { glowDot } from './sprites.js';
import { rgba, tintCanvas } from './color.js';
import { TAU } from './physics.js';
import { on } from '../core/events.js';
import { G } from '../core/state.js';
import { MODELS, WARDEN_BAYS, WARDEN_PX, WARDEN_NODES, TITAN_GUNS, PHANTOM_HULL, PHANTOM_MUZZLE, phantomPodY, phantomSchematic, VOLT_TIPS, VOLT_CELLS, torusPoint, torusHalf, quantumCore, QFRAME, AURORA_LINK, RECON_ANT, reconDish, reconSweep } from './art/ships.js';

const cache = baked(new Map());
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const modelOf = (skin) => MODELS[skin.model] ?? MODELS.recon;
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function disc(g, x, y, r, fill) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = fill;
  g.fill();
}

// full: incluye las partes que normalmente se animan por debajo (alas de Seraph) en su
// pose de reposo; se usa para siluetas, no para el juego.
function staticSprite(skin, ppu, full = false) {
  const M = modelOf(skin);
  const bucket = Math.max(6, Math.ceil(ppu / 4) * 4);
  const key = `${skin.id}${skin.fin ? `@${skin.fin}` : ''}:${bucket}${full && (M.under || M.loose) ? ':full' : ''}`;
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
  if (cache.size > 60) cache.clear();
  cache.set(key, spr);
  return spr;
}

// -------------------------------------------------------------------------------------
//  Auras animadas por unidad
// -------------------------------------------------------------------------------------
// Anillo del halo de Seraph horneado (visto de frente; se aplasta al pegarlo)
const HALO = baked(new Map());
function haloRing(c) {
  let cv = HALO.get(c.a + c.b);
  if (cv) return cv;
  const N = 256;
  cv = canvas(N, N);
  const g = cv.getContext('2d');
  g.setTransform(N / 2.3, 0, 0, N / 2.3, N / 2, N / 2);
  g.lineCap = 'round';
  g.strokeStyle = rgba(c.a, 0.75);
  g.lineWidth = 0.09;
  g.beginPath();
  g.arc(0, 0, 0.98, 0, TAU);
  g.stroke();
  g.strokeStyle = rgba(c.b, 0.55);
  g.lineWidth = 0.04;
  g.beginPath();
  g.arc(0, 0, 0.8, 0, TAU);
  g.stroke();
  // doce runas entre los dos anillos
  g.strokeStyle = 'rgba(255,251,235,.9)';
  g.lineWidth = 0.028;
  g.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const cx = Math.cos(a) * 0.89;
    const cy = Math.sin(a) * 0.89;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const vx = -uy;
    const vy = ux;
    const r = 0.055;
    // cada runa: un trazo radial con un gancho o una cruz alterna
    g.moveTo(cx - ux * r, cy - uy * r);
    g.lineTo(cx + ux * r, cy + uy * r);
    if (k % 3 === 0) {
      g.moveTo(cx - vx * r * 0.8, cy - vy * r * 0.8);
      g.lineTo(cx + vx * r * 0.8, cy + vy * r * 0.8);
    } else if (k % 3 === 1) {
      g.moveTo(cx + ux * r, cy + uy * r);
      g.lineTo(cx + ux * r * 0.2 + vx * r, cy + uy * r * 0.2 + vy * r);
    } else {
      g.moveTo(cx - ux * r, cy - uy * r);
      g.lineTo(cx - ux * r * 0.2 - vx * r, cy - uy * r * 0.2 - vy * r);
    }
  }
  g.stroke();
  HALO.set(c.a + c.b, cv);
  return cv;
}

const AURAS = {
  // Halo astral de Seraph: anillo elíptico sobre la cabeza con estrellas que lo recorren
  // Halo de Seraph: corona de luz con doce runas que gira despacio sobre la cabeza, visto en
  // perspectiva, y cuatro estrellas que lo recorren. El anillo con sus runas está horneado:
  // 1 imagen girada y aplastada en vez de trazarlo cada fotograma.
  halo(g, c, t) {
    const ring = haloRing(c);
    g.save();
    g.translate(0, -1.95);
    g.scale(1, 0.26);
    g.rotate(t * 0.35);
    g.drawImage(ring, -1.15, -1.15, 2.3, 2.3);
    g.restore();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = t * 1.3 + (i * TAU) / 4;
      g.globalAlpha = 0.6 + 0.4 * Math.sin(a);
      g.drawImage(glowDot(i % 2 ? c.b : '#ffffff'), Math.cos(a) * 1.02 - 0.25, -1.95 + Math.sin(a) * 0.27 - 0.25, 0.5, 0.5);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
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
  sun(g, c, t) {
    g.save();
    g.rotate(t * 0.5);
    g.fillStyle = rgba(c.b, 0.42);
    g.beginPath(); // los 12 rayos en un solo relleno (mismo color y no se tocan entre sí)
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.moveTo(-0.16, -2.15);
      g.lineTo(0, -2.85 - (i % 2) * 0.45 - Math.sin(t * 4 + i) * 0.12);
      g.lineTo(0.16, -2.15);
    }
    g.fill();
    g.restore();
  },
  ring(g, c, t) {
    g.save();
    g.rotate(-t * 0.35);
    g.strokeStyle = rgba(c.a, 0.5);
    g.lineWidth = 0.1;
    g.beginPath();
    g.arc(0, 0, 2.75, 0, TAU);
    g.stroke();
    g.fillStyle = c.a;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6);
      g.rect(-0.13, -2.94, 0.26, 0.38);
    }
    g.fill();
    g.restore();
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
  prism(g, c, t) {
    for (const [col, dir, r] of [[c.a, 1, 2.95], [c.b, -1, 2.5]]) {
      g.save();
      g.rotate(t * 0.4 * dir);
      g.strokeStyle = rgba(col, 0.5);
      g.lineWidth = 0.08;
      g.beginPath();
      for (let i = 0; i < 3; i++) g.lineTo(Math.cos((i / 3) * TAU) * r, Math.sin((i / 3) * TAU) * r);
      g.closePath();
      g.stroke();
      g.restore();
    }
  },
  clock(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.35);
    g.lineWidth = 0.07;
    g.beginPath();
    g.arc(0, 0, 2.8, 0, TAU);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const r0 = i % 3 ? 2.62 : 2.4;
      g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      g.lineTo(Math.cos(a) * 2.8, Math.sin(a) * 2.8);
    }
    g.stroke();
    const a = t * 1.2 - Math.PI / 2;
    g.strokeStyle = c.b;
    g.lineWidth = 0.1;
    g.beginPath();
    g.moveTo(Math.cos(a) * 1.5, Math.sin(a) * 1.5);
    g.lineTo(Math.cos(a) * 2.55, Math.sin(a) * 2.55);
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

// Abrazadera del toroide del Quantum horneada
const QCLAMP = baked(new Map());
function quantumClamp(c, odd) {
  const key = c.a + c.b + odd;
  let cv = QCLAMP.get(key);
  if (cv) return cv;
  cv = canvas(72, 128);
  const g = cv.getContext('2d');
  g.setTransform(200, 0, 0, 200, 36, 64);
  g.fillStyle = '#1e1b4b';
  g.fillRect(-0.13, -0.27, 0.26, 0.54);
  g.fillStyle = '#c4b5fd';
  g.fillRect(-0.04, -0.27, 0.08, 0.54);
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.025;
  g.strokeRect(-0.13, -0.27, 0.26, 0.54);
  disc(g, 0, 0, 0.055, odd ? c.b : '#f5d0fe');
  if (QCLAMP.size > 12) QCLAMP.clear();
  QCLAMP.set(key, cv);
  return cv;
}

// Núcleo del Quantum Void horneado (ver LIVE.quantum)
const QCORE = baked(new Map());
function quantumCoreSprite(c, u) {
  const key = c.a + c.b + u;
  let cv = QCORE.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(1.9 * u) + 2;
  const g = cv.getContext('2d');
  g.setTransform(u, 0, 0, u, 0.95 * u + 1, 0.95 * u + 1);
  g.beginPath();
  g.arc(0, 0, 0.93, 0, TAU);
  g.clip();
  quantumCore(g, c);
  torusHalf(g, c, false);
  if (QCORE.size > 8) QCORE.clear();
  QCORE.set(key, cv);
  return cv;
}

// ANTENAS DEL RECON. Celular y PC igual: cada parte es una imagen ya horneada que solo se gira
// o se enciende (4 imágenes en total; dos de ellas sustituyen a luces que ya existían).
//  · plato: rastrea de lado a lado, frena y se queda un momento en cada extremo; su receptor
//    parpadea y brilla fuerte con el pulso
//  · hexágono: las celdas se encienden una tras otra (haz electrónico) y destella al absorber
//  · con dos heridas: el plato va a tirones y el hexágono falla
const ANT = baked(new Map());
const ANT_R = 0.27; // media caja de cada imagen
function antSprite(c, ppu, kind) {
  const P = Math.max(64, Math.ceil((ppu * 1.5) / 16) * 16); // px por unidad
  const key = `${c.a}${kind}${P}`;
  let spr = ANT.get(key);
  if (spr) return spr;
  const n = Math.ceil(ANT_R * 2 * P);
  spr = canvas(n, n);
  const g = spr.getContext('2d');
  g.setTransform(P, 0, 0, P, n / 2, n / 2);
  (kind === 'dish' ? reconDish : reconSweep)(g, c);
  if (ANT.size > 24) ANT.clear();
  ANT.set(key, spr);
  return spr;
}
const HEX = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * TAU) / 6), Math.sin((i * TAU) / 6)]);
function reconAntennas(g, c, t, now, dmg) {
  const A = RECON_ANT;
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const hurt = dmg >= 2;
  const R = ANT_R;
  // ida y vuelta en 9 s: onda recortada (se detiene en los extremos) con frenado suave
  const w = Math.max(-1, Math.min(1, Math.sin((t * TAU) / 9) * 1.5));
  let q = w * (1.5 - 0.5 * w * w);
  if (hurt) q = Math.round(q * 3) / 3 + (Math.sin(t * 23) > 0.7 ? 0.09 * Math.sin(t * 70) : 0); // atascado, a tirones
  const a = A.rest + q * 0.55;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.transform(ca, sa, -sa, ca, A.dx, A.dy);
  g.drawImage(antSprite(c, ppu, 'dish'), -R, -R, R * 2, R * 2);
  // receptor
  g.globalCompositeOperation = 'lighter';
  const shot = Math.max(0, 1 - (now - reconPulseAt) / 0.6);
  let v = Math.max(0, 1 - Math.abs(((t * 1.3 + 0.3) % 1) - 0.5) * 5);
  if (hurt && Math.sin(t * 29) > 0.4) v *= 0.15;
  v = Math.max(v, shot);
  if (v > 0.02) {
    const s = 0.07 + shot * 0.17;
    g.globalAlpha = v;
    g.drawImage(glowDot(c.a), A.rx - s, A.ry - s, s * 2, s * 2);
  }
  // hexágono: barrido de celda en celda
  if (!hurt || Math.sin(t * 13) + Math.sin(t * 31) > -0.4) {
    const k = Math.floor(t * 3) % 6;
    const [hc, hs] = HEX[k];
    g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    g.transform(hc, hs, -hs, hc, A.hx, A.hy);
    g.globalAlpha = hurt ? 0.45 : 0.9;
    g.drawImage(antSprite(c, ppu, 'sweep'), -R, -R, R * 2, R * 2);
  }
  g.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  // centro: late despacio y destella al absorber
  const take = Math.max(0, 1 - (now - reconTakeAt) / 0.5);
  let b = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5));
  if (hurt && Math.sin(t * 29 + 2) > 0.4) b *= 0.15;
  b = Math.max(b, take);
  const s = 0.12 + take * 0.2;
  g.globalAlpha = b;
  g.drawImage(glowDot(c.a), A.hx - s, A.hy - s, s * 2, s * 2);
  g.globalAlpha = 1;
}

// Engranajes del Chrono en celular: el mismo dibujo con los contornos, los radios y los ejes de los
// tres en una orden cada uno, y sus degradados (fijos: el metal no gira con la rueda) guardados
const GEARS = [[-0.62, 0.55, 0.32, 10, 1, 1], [0.7, -0.5, 0.26, 8, -1.25, 0], [0.55, 0.68, 0.2, 7, 1.6, 1]];
const GEAR_G = new WeakMap();
function gearFills(g) {
  let L = GEAR_G.get(g);
  if (L) return L;
  L = GEARS.map(([x, y, r, , , brass]) => {
    const mg = g.createLinearGradient(x - r, y - r, x + r, y + r);
    mg.addColorStop(0, brass ? '#fef3c7' : '#f1f5f9');
    mg.addColorStop(0.35, brass ? '#d4a24c' : '#94a3b8');
    mg.addColorStop(0.6, brass ? '#8a5a1c' : '#475569');
    mg.addColorStop(1, brass ? '#2b1a07' : '#0f172a');
    return mg;
  });
  GEAR_G.set(g, L);
  return L;
}
function gearPath(g, [x, y, r, n, dir], t) {
  const rot = t * 0.6 * dir;
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i / (n * 2)) * TAU;
    const rr = i % 2 ? r : r * 0.82;
    if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}
function chronoGears(g, t) {
  const F = gearFills(g);
  GEARS.forEach((q, i) => {
    g.beginPath();
    gearPath(g, q, t);
    g.fillStyle = F[i];
    g.fill();
  });
  if (!MICRO) {
    g.beginPath();
    for (const q of GEARS) gearPath(g, q, t);
    g.strokeStyle = 'rgba(2,6,23,.5)';
    g.lineWidth = 0.015;
    g.stroke();
  }
  g.strokeStyle = 'rgba(2,6,23,.7)';
  g.lineWidth = 0.03;
  g.beginPath();
  for (const [x, y, r, , dir] of GEARS) {
    for (let k = 0; k < 3; k++) {
      const a = t * 0.6 * dir + (k / 3) * TAU;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
    }
  }
  g.stroke();
  g.fillStyle = '#031018';
  g.beginPath();
  for (const [x, y, r] of GEARS) {
    g.moveTo(x + r * 0.3, y);
    g.arc(x, y, r * 0.3, 0, TAU);
  }
  g.fill();
}

const LENS_M = [[0.16, 1, 3, '#bfe9ff']];
// Pantallas del Recon a tamaño de partida (el radar mide 5 px y el condensador 7 × 3): el barrido
// verde que gira, más vivo cuanta más red lleva, y la barra de energía que sube y destella
function reconSmall(g, c, t, n, full, energy, pk) {
  const sw = t * 2.4;
  g.globalAlpha = 0.45 + Math.min(1, n / 10) * 0.4;
  g.fillStyle = full ? '#d1fae5' : '#34d399';
  g.beginPath();
  g.moveTo(-0.47, -0.33);
  g.arc(-0.47, -0.33, 0.11, sw - 1.5, sw);
  g.closePath();
  g.fill();
  const ready = energy > 0.97;
  const lvl = Math.max(0, energy - pk * 0.6);
  g.globalAlpha = 0.85;
  g.fillStyle = ready ? '#ddd6fe' : c.b;
  g.fillRect(0.31, -0.375, 0.28 * lvl, 0.09);
  if (ready || pk > 0) {
    g.globalAlpha = ready ? 0.45 + 0.25 * Math.sin(t * 10) : pk;
    g.drawImage(glowDot(ready ? '#ffffff' : c.b), 0.25, -0.45, 0.4, 0.24);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

const LIVE = {
  // ORBITAL RECON · núcleo resonador del bus (ver reconDraw en art/ships.js)
  //  · anillo de 12 celdas = chatarra en la red de arrastre (se encienden al absorber; con
  //    la red llena laten juntas: lista para lanzarla en abanico con el pulso)
  //  · lente con dos anillos de enfoque que giran más rápido cuanto más carga lleva
  //  · pulso: destello del núcleo y onda que sale de la corona
  //  · Onda de choque (habilidad): lente al blanco y frentes de onda continuos
  //  · pantallas: telemetría (izquierda) y barras de energía del pulso (derecha)
  recon(g, c, t, o) {
    const now = performance.now() / 1000;
    const ER = 0.35;
    const cap = o.net?.cap ?? 12;
    // sin datos de partida (hangar, manual): la red se llena y se vacía en bucle
    const n = o.net ? Math.min(cap, o.net.n) : Math.floor((t * 1.6) % (cap + 4)) % (cap + 1);
    const energy = o.energy ?? 0.55 + 0.45 * Math.sin(t * 0.9);
    const boost = o.boost ?? 0;
    const pk = Math.min(1, Math.max(0, 1 - (now - reconPulseAt) / 0.4)); // destello del pulso 0..1
    const tk = Math.min(1, Math.max(0, 1 - (now - reconTakeAt) / 0.3)); // pieza recién absorbida
    const full = n >= cap;
    reconAntennas(g, c, t, now, o.dmg ?? 0);
    g.globalCompositeOperation = 'lighter';
    // Horquilla colectora: los dos emisores de las puntas laten (más al atrapar una pieza o con
    // la onda activa) y entre ellos respira el campo del haz; un pulso baja por cada púa y, al
    // absorber, un destello baja del campo al núcleo (6 imágenes como mucho, sin trazos)
    const ea = Math.min(1, 0.45 + 0.25 * Math.sin(t * 5) + tk * 0.6 + boost * 0.3);
    g.globalAlpha = ea;
    g.drawImage(glowDot(c.a), -0.53, -1.56, 0.26, 0.26);
    g.drawImage(glowDot(c.a), 0.27, -1.56, 0.26, 0.26);
    g.globalAlpha = ea * (0.55 + 0.25 * Math.sin(t * 3.1));
    g.drawImage(glowDot(c.a), -0.36, -1.56, 0.72, 0.2);
    for (let k = 0; k < 2 && !MICRO; k++) {
      const p = (t * 0.8 + k * 0.5) % 1;
      const sx = k ? 1 : -1;
      // de la punta al codo y del codo al hombro del bus
      const x = p < 0.35 ? 0.43 + (0.6 - 0.43) * (p / 0.35) : 0.6 - 0.03 * ((p - 0.35) / 0.65);
      const y = p < 0.35 ? -1.4 + 0.28 * (p / 0.35) : -1.12 + 0.56 * ((p - 0.35) / 0.65);
      g.globalAlpha = 0.6 * Math.sin(p * Math.PI);
      g.drawImage(glowDot(c.a), sx * x - 0.045, y - 0.045, 0.09, 0.09);
    }
    // propulsores de maniobra de la cabina: un soplo corto cada ~3 s, alternando lado (1 imagen)
    const rp = (t / 3.2) % 1;
    if (rp < 0.06) {
      const sx = Math.floor(t / 3.2) % 2 ? 1 : -1;
      g.globalAlpha = 0.7 * (1 - rp / 0.06);
      g.drawImage(glowDot('#e0f2fe'), sx * 0.56 - 0.06, -0.77, 0.12, 0.12);
    }
    // traslado: al absorber, la carga baja como dos destellos por los canales de las púas
    // (punta → codo → hombro) y se junta en el núcleo, donde se enciende su celda (2 imágenes)
    const tr = (now - reconTakeAt - 0.34) / 0.55; // empieza al llegar la pieza (absorb.js · T)
    if (tr >= 0 && tr < 1) {
      let x;
      let y;
      if (tr < 0.25) {
        const f = tr / 0.25;
        x = 0.43 + 0.17 * f;
        y = -1.4 + 0.28 * f;
      } else if (tr < 0.65) {
        const f = (tr - 0.25) / 0.4;
        x = 0.6 - 0.03 * f;
        y = -1.12 + 0.56 * f;
      } else {
        const f = (tr - 0.65) / 0.35;
        x = 0.57 * (1 - f);
        y = -0.56 * (1 - f);
      }
      // en celular la nave ocupa poco en pantalla: destello más grande y sin atenuar
      g.globalAlpha = SHIP_PC ? 0.95 - tr * 0.3 : 1;
      const sz = (SHIP_PC ? 0.16 : 0.3) + (tr > 0.65 ? (tr - 0.65) * (SHIP_PC ? 0.4 : 0.7) : 0);
      g.drawImage(glowDot('#e0f2fe'), -x - sz / 2, y - sz / 2, sz, sz);
      g.drawImage(glowDot('#e0f2fe'), x - sz / 2, y - sz / 2, sz, sz);
    }
    // Anillo de celdas de la red
    // Celdas agrupadas por brillo: las encendidas (salvo la última, que destella al entrar
    // una pieza) en un relleno, la última aparte y las apagadas en dos niveles de titileo.
    // Antes un relleno por celda (12); ahora 2–4.
    const cell = (i) => {
      const a0 = -Math.PI / 2 + (i / cap) * TAU + 0.05;
      const a1 = -Math.PI / 2 + ((i + 1) / cap) * TAU - 0.05;
      g.moveTo(Math.cos(a0) * (ER - 0.075), Math.sin(a0) * (ER - 0.075));
      g.arc(0, 0, ER - 0.075, a0, a1);
      g.arc(0, 0, ER - 0.125, a1, a0, true);
      g.closePath();
    };
    const dim = 1 - pk * 0.8;
    const onV = full ? 0.65 + 0.35 * Math.sin(t * 9) : 0.85;
    if (n > 1) {
      g.globalAlpha = onV * dim;
      g.fillStyle = full ? '#ffffff' : c.a;
      g.beginPath();
      for (let i = 0; i < n - 1; i++) cell(i);
      g.fill();
    }
    if (n > 0) {
      g.globalAlpha = Math.min(1, onV + tk * 0.8) * dim;
      g.fillStyle = full ? '#ffffff' : c.a;
      g.beginPath();
      cell(n - 1);
      g.fill();
    }
    g.fillStyle = c.a;
    if (SHIP_PC) {
      // PC: cada celda apagada titila con su brillo propio (continuo)
      for (let i = n; i < cap; i++) {
        g.globalAlpha = (0.08 + 0.05 * Math.sin(t * 2 + i)) * dim;
        g.beginPath();
        cell(i);
        g.fill();
      }
    }
    if (MICRO && n < cap) {
      g.globalAlpha = (0.08 + 0.03 * Math.sin(t * 2)) * dim;
      g.beginPath();
      for (let i = n; i < cap; i++) cell(i);
      g.fill();
    }
    for (let lv = 0; lv < 2 && !SHIP_PC && !MICRO; lv++) {
      let any = false;
      g.beginPath();
      for (let i = n; i < cap; i++) {
        if ((Math.sin(t * 2 + i) >= 0 ? 1 : 0) !== lv) continue;
        cell(i);
        any = true;
      }
      if (!any) continue;
      g.globalAlpha = (lv ? 0.115 : 0.045) * dim;
      g.fill();
    }
    // Lente: resplandor del núcleo (energía del pulso) y anillos de enfoque que giran
    const core = 0.35 + energy * 0.35 + pk * 0.6 + boost * 0.5 + (full ? 0.15 * Math.sin(t * 9) : 0);
    g.globalAlpha = Math.min(1, core);
    g.drawImage(glowDot(boost > 0.05 || pk > 0.2 ? '#ffffff' : c.a), -0.24, -0.24, 0.48, 0.48);
    const spin = t * (0.8 + n * 0.22 + boost * 6);
    g.lineWidth = 0.016;
    for (const [r, dir, segs, col] of MICRO ? LENS_M : [[0.17, 1, 3, c.a], [0.115, -1.6, 4, '#e0f2fe']]) {
      g.strokeStyle = col;
      g.globalAlpha = 0.75;
      g.beginPath(); // los arcos de cada anillo en un solo trazo
      for (let k = 0; k < segs; k++) {
        const a = spin * dir + (k / segs) * TAU;
        g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        g.arc(0, 0, r, a, a + (TAU / segs) * 0.55);
      }
      g.stroke();
    }
    g.globalAlpha = 0.9;
    g.drawImage(glowDot('#ffffff'), -0.05, -0.05, 0.1, 0.1);
    // Pulso: onda que sale de la corona
    if (pk > 0) {
      const r = ER - 0.1 + (1 - pk) * 0.75;
      g.globalAlpha = pk;
      g.strokeStyle = c.a;
      g.lineWidth = 0.06 * pk;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.stroke();
    }
    // Onda de choque activa: frentes de onda continuos
    if (boost > 0.05) {
      for (let k = 0; k < 3; k++) {
        const f = (t * 2.2 + k / 3) % 1;
        g.globalAlpha = boost * (1 - f) * 0.9;
        g.strokeStyle = k % 2 ? '#ffffff' : c.a;
        g.lineWidth = 0.05 * (1 - f) + 0.01;
        g.beginPath();
        g.arc(0, 0, ER * 0.6 + f * 1.1, 0, TAU);
        g.stroke();
      }
    }
    // Radar de arrastre (izquierda): barrido de fósforo; la chatarra de la red aparece como
    // ecos y cada pieza absorbida lanza un «ping» desde el centro
    const RX = -0.47;
    const RY = -0.33;
    const RR = 0.11;
    if (MICRO) return reconSmall(g, c, t, n, full, energy, pk);
    g.save();
    g.beginPath();
    g.arc(RX, RY, RR, 0, TAU);
    g.clip();
    const sw = t * 2.4;
    // estela del barrido en 4 cuñas (antes 8): a este tamaño el degradado se ve igual
    // (PC: las 8 cuñas originales, degradado más suave)
    g.fillStyle = '#34d399';
    const NW = SHIP_PC ? 8 : 4;
    const WS = 0.96 / NW;
    for (let k = 0; k < NW; k++) {
      g.globalAlpha = 0.32 * (1 - ((k + 0.5) * (8 / NW) - 0.5) / 8);
      g.beginPath();
      g.moveTo(RX, RY);
      g.arc(RX, RY, RR, sw - (k + 1) * WS, sw - k * WS);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 0.95;
    g.strokeStyle = '#a7f3d0';
    g.lineWidth = 0.01;
    g.beginPath();
    g.moveTo(RX, RY);
    g.lineTo(RX + Math.cos(sw) * RR, RY + Math.sin(sw) * RR);
    g.stroke();
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + 0.6;
      const r = RR * (0.3 + ((i * 0.37) % 0.6));
      // el eco se aviva cuando el barrido pasa por encima
      const since = (((sw - a) % TAU) + TAU) % TAU;
      const ex = RX + Math.cos(a) * r;
      const ey = RY + Math.sin(a) * r;
      g.globalAlpha = 0.45 + 0.55 * Math.max(0, 1 - since / 2.2);
      g.drawImage(glowDot(full ? '#ffffff' : '#6ee7b7'), ex - 0.035, ey - 0.035, 0.07, 0.07);
    }
    // núcleos de los ecos: todos en un solo relleno (antes uno por eco)
    if (n) {
      g.globalAlpha = 1;
      g.fillStyle = full ? '#ffffff' : '#d1fae5';
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const a = i * 2.39996 + 0.6;
        const r = RR * (0.3 + ((i * 0.37) % 0.6));
        const ex = RX + Math.cos(a) * r;
        const ey = RY + Math.sin(a) * r;
        g.moveTo(ex + 0.009, ey);
        g.arc(ex, ey, 0.009, 0, TAU);
      }
      g.fill();
    }
    if (tk > 0) {
      g.globalAlpha = tk;
      g.strokeStyle = '#a7f3d0';
      g.lineWidth = 0.012;
      g.beginPath();
      g.arc(RX, RY, RR * (1 - tk) + 0.01, 0, TAU);
      g.stroke();
    }
    g.restore();
    // Condensador de pulso (derecha): plasma violeta que llena el tubo con la energía;
    // ondula y burbujea, se vuelve blanco al estar lleno y se vacía de golpe al disparar
    const CX0 = 0.31;
    const CW = 0.28;
    const CY0 = -0.385;
    const CH = 0.11;
    g.save();
    roundRect(g, CX0, CY0, CW, CH, CH / 2);
    g.clip();
    const lvl = Math.max(0, energy - pk * 0.6);
    const fx = CX0 + CW * lvl;
    const ready = energy > 0.97;
    g.globalAlpha = 0.85;
    const pg = g.createLinearGradient(CX0, 0, fx, 0);
    pg.addColorStop(0, '#4c1d95');
    pg.addColorStop(1, ready ? '#f5f3ff' : c.b);
    g.fillStyle = pg;
    g.beginPath();
    g.moveTo(CX0, CY0);
    for (let i = 0; i <= 8; i++) {
      const y = CY0 + (i / 8) * CH;
      g.lineTo(fx + Math.sin(i * 1.3 + t * 8) * 0.008, y);
    }
    g.lineTo(CX0, CY0 + CH);
    g.closePath();
    g.fill();
    // burbujas de plasma que avanzan
    g.fillStyle = 'rgba(245,243,255,.8)';
    for (let i = 0; i < 4; i++) {
      const bx = CX0 + ((t * 0.12 + i * 0.27) % 1) * (fx - CX0);
      const by = CY0 + CH * (0.25 + ((i * 0.41) % 0.5));
      g.beginPath();
      g.arc(bx, by, 0.009 + (i % 2) * 0.005, 0, TAU);
      g.fill();
    }
    // reflejo del vidrio
    g.globalAlpha = 0.35;
    g.fillStyle = '#ffffff';
    g.fillRect(CX0, CY0 + CH * 0.18, CW, CH * 0.12);
    g.restore();
    if (ready || pk > 0) {
      g.globalAlpha = ready ? 0.45 + 0.25 * Math.sin(t * 10) : pk;
      g.drawImage(glowDot(ready ? '#ffffff' : c.b), CX0 + CW / 2 - 0.2, CY0 + CH / 2 - 0.12, 0.4, 0.24);
    }
    // chispa entre electrodos al descargar
    if (pk > 0.3) {
      g.globalAlpha = pk;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 0.01;
      g.beginPath();
      g.moveTo(0.32, -0.33);
      for (let i = 1; i < 6; i++) g.lineTo(0.32 + i * 0.052, -0.33 + Math.sin(i * 7 + now * 60) * 0.025);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Filamentos de corona solar que salen de la esfera
  nova(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + t * 0.4;
      const k = (t * 0.7 + i * 0.37) % 1;
      g.globalAlpha = 0.6 * Math.sin(k * Math.PI);
      g.strokeStyle = i % 2 ? c.a : '#fff7ed';
      g.lineWidth = 0.05;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.58, Math.sin(a) * 0.58);
      g.quadraticCurveTo(Math.cos(a + 0.4) * (0.8 + k * 0.3), Math.sin(a + 0.4) * (0.8 + k * 0.3), Math.cos(a + 0.7) * 0.6, Math.sin(a + 0.7) * 0.6);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Calor de las toberas y ESCÁNER (como en la v1): una banda de luz recorre el casco de
  // proa a cola cada pocos segundos y deja ver su estructura interna
  phantom(g, c, t, o) {
    g.globalCompositeOperation = 'lighter';
    // Cañón de riel: bobinas que se encienden en secuencia y boca que brilla al cargar
    const gun = o.gun;
    // en reposo: la línea de carga de los raíles respira y la boca brilla tenue
    g.globalAlpha = 0.35 + 0.2 * Math.sin(t * 2.4);
    g.drawImage(glowDot(c.b), -0.12, PHANTOM_MUZZLE[1] - 0.12, 0.24, 0.24);
    g.globalAlpha = 1;
    if (gun && (gun.charge > 0 || gun.recoil > 0)) {
      for (let k = 0; k < 4; k++) {
        const on = Math.max(0, Math.min(1, gun.charge * 4 - k)) + gun.recoil * 0.6;
        if (on <= 0) continue;
        const y = phantomPodY(-1.46 - k * 0.15);
        g.globalAlpha = Math.min(1, on);
        g.fillStyle = '#ffffff';
        g.fillRect(-0.12, y - 0.012, 0.24, 0.024);
        g.drawImage(glowDot(c.b), -0.26, y - 0.13, 0.52, 0.26);
      }
      const mz = gun.charge * 0.8 + gun.recoil;
      g.globalAlpha = Math.min(1, mz);
      g.drawImage(glowDot(c.b), -0.25 * (0.5 + mz), PHANTOM_MUZZLE[1] - 0.25 * (0.5 + mz), 0.5 * (0.5 + mz), 0.5 * (0.5 + mz));
      g.globalAlpha = 1;
    }
    if (MICRO) {
      g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 30);
      g.fillStyle = c.b;
      g.beginPath();
      g.rect(-0.46, 0.97, 0.3, 0.05);
      g.rect(0.16, 0.97, 0.3, 0.05);
      g.fill();
    } else for (const s of [-1, 1]) {
      g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 30 + s);
      g.fillStyle = c.b;
      g.fillRect(s > 0 ? 0.16 : -0.46, 0.97, 0.3, 0.05);
    }
    g.globalAlpha = 1;
    const p = (t * 0.32) % 1;
    if (p < 0.55) {
      const y = -1.8 + (p / 0.55) * 2.9;
      g.save();
      g.beginPath();
      g.moveTo(PHANTOM_HULL[0], PHANTOM_HULL[1]);
      for (let i = 2; i < PHANTOM_HULL.length; i += 2) g.lineTo(PHANTOM_HULL[i], PHANTOM_HULL[i + 1]);
      g.closePath();
      g.clip();
      // Banda del escáner con estela que se desvanece
      const gr = g.createLinearGradient(0, y - 0.55, 0, y + 0.06);
      gr.addColorStop(0, rgba(c.b, 0));
      gr.addColorStop(0.85, rgba(c.b, 0.22));
      gr.addColorStop(1, rgba('#ffffff', 0.55));
      g.fillStyle = gr;
      g.fillRect(-2.1, y - 0.55, 4.2, 0.61);
      // Esquema interno visible solo dentro de la banda
      g.beginPath();
      g.rect(-2.1, y - 0.5, 4.2, 0.56);
      g.clip();
      phantomSchematic(g);
      g.strokeStyle = rgba('#a5f3fc', 0.85);
      g.lineWidth = 0.018;
      g.stroke();
      g.restore();
    }
    g.globalCompositeOperation = 'source-over';
  },
  // Reactor del Titan que late detrás de la ventana
  titan(g, c, t, o) {
    // Cañones de ala: giran hacia su objetivo (o barren despacio en reposo), retroceso por
    // cañón, bobinas que se calientan y fogonazo de boca
    const gun = o.guns;
    for (const [i, [x, y, k]] of TITAN_GUNS.entries()) {
      const aim = gun ? gun.aim[i] : Math.sin(t * 0.5) * 0.18;
      titanCannon(g, c, x, y, aim, gun?.rec[i] ?? 0, gun?.heat[i] ?? 0, gun?.lock ?? false, gun?.barrel[i] ?? 0, t, k);
    }
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.4 + 0.15 * Math.sin(t * 5);
    g.drawImage(glowDot(c.b), -0.17, 0.55, 0.34, 0.34);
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
  // Quantum Void: el toroide gira de verdad (bobinas y abrazaderas que lo recorren con
  // profundidad: pasan por detrás del núcleo), pulsos de energía que corren por el anillo,
  // anillo de fotones alrededor del horizonte y chorros polares que titilan
  quantum(g, c, t, o) {
    const B = o.boost ? 1 : 0;
    const spin = t * (0.55 + B * 1.4);
    // Todo lo que gira se dibuja en dos pasadas: primero lo que va por DETRÁS, luego el
    // núcleo se vuelve a pintar encima (lo tapa de forma natural, sin desaparecer de golpe)
    // y al final lo que va por DELANTE.
    const smooth = (v) => v * v * (3 - 2 * v);
    const pass = (front) => {
      const isFront = (a) => Math.sin(a) >= 0 === front;
      g.lineCap = 'round';
      // las 18 marcas del toroide en un solo trazo por pasada (antes una orden cada una)
      g.strokeStyle = front ? 'rgba(15,5,35,.75)' : 'rgba(2,2,10,.45)';
      g.lineWidth = front ? 0.04 : 0.03;
      g.beginPath();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + spin;
        if (!isFront(a)) continue;
        const [x, y] = torusPoint(a);
        g.moveTo(x * 0.92, y * 0.85);
        g.lineTo(x * 1.08, y * 1.15);
      }
      g.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + spin * 0.6 + 0.35;
        if (!isFront(a)) continue;
        const [x, y] = torusPoint(a);
        const z = smooth((Math.sin(a) + 1) / 2); // 0 = al fondo, 1 = al frente
        const d = 0.78 + 0.22 * z;
        if (!SHIP_PC) {
          // celular: la abrazadera entera (placa, banda, borde y gema) es una imagen ya horneada
          const q = d / (Math.hypot(x, y) || 1);
          const m = g.getTransform();
          g.transform(x * q, y * q, -y * q, x * q, x, y);
          g.globalAlpha = 0.6 + 0.4 * z;
          g.drawImage(quantumClamp(c, i % 2), -0.18, -0.32, 0.36, 0.64);
          g.globalAlpha = 1;
          g.setTransform(m);
          continue;
        }
        g.save();
        g.translate(x, y);
        g.rotate(Math.atan2(y, x));
        g.scale(d, d);
        g.globalAlpha = 0.6 + 0.4 * z;
        g.fillStyle = '#1e1b4b';
        g.fillRect(-0.13, -0.27, 0.26, 0.54);
        g.fillStyle = '#c4b5fd';
        g.fillRect(-0.04, -0.27, 0.08, 0.54);
        g.strokeStyle = rgba(c.a, 0.9);
        g.lineWidth = 0.025;
        g.strokeRect(-0.13, -0.27, 0.26, 0.54);
        g.restore();
        g.globalAlpha = 0.6 + 0.4 * z;
        disc(g, x, y, 0.055 * d, i % 2 ? c.b : '#f5d0fe');
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < 5; j++) {
          const a = t * (2.2 + B * 3) + k * Math.PI - j * 0.09;
          if (!isFront(a)) continue;
          const [x, y] = torusPoint(a);
          const z = smooth((Math.sin(a) + 1) / 2);
          const s = (0.34 - j * 0.05) * (0.7 + 0.3 * z);
          g.globalAlpha = (1 - j / 5) * (0.45 + 0.5 * z);
          g.drawImage(glowDot(k ? c.b : '#ffffff'), x - s / 2, y - s / 2, s, s);
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    };
    // Jaula de confinamiento: la energía corre por las vigas de los polos a las abrazaderas
    // (una carga por viga en PC, dos alternas en celular; van detrás de todo)
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      if (!SHIP_PC && k % 2 !== Math.floor(t * 0.7) % 2) continue;
      const [x0, y0, cx, cy, x1, y1] = QFRAME[k];
      const p = (t * (0.6 + B * 0.8) + k * 0.25) % 1;
      const q = 1 - p;
      const x = q * q * x0 + 2 * q * p * cx + p * p * x1;
      const y = q * q * y0 + 2 * q * p * cy + p * p * y1;
      g.globalAlpha = 0.85 * Math.sin(p * Math.PI);
      g.drawImage(glowDot(k % 2 ? c.b : c.a), x - 0.11, y - 0.11, 0.22, 0.22);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    pass(false);
    // El núcleo (y el tramo delantero del toroide que lo cruza) tapa lo de atrás
    // núcleo + tramo del toroide recortados al horizonte: no cambian nunca, se hornean una
    // vez por tamaño en pantalla (antes ~20 órdenes y varios degradados nuevos por fotograma)
    const m = g.getTransform();
    const u = Math.max(8, Math.round(Math.hypot(m.a, m.b) / 4) * 4);
    const img = quantumCoreSprite(c, u);
    g.drawImage(img, -0.95 - 1 / u, -0.95 - 1 / u, img.width / u, img.height / u);
    pass(true);
    g.globalCompositeOperation = 'lighter';
    // Anillo de fotones: arcos que giran rápido justo fuera del horizonte
    g.lineWidth = 0.035;
    for (let k = 0; k < 3; k++) {
      const a0 = -t * (2.4 + k * 0.7) + k * 2.1;
      g.globalAlpha = 0.55 + 0.25 * Math.sin(t * 3 + k);
      g.strokeStyle = k === 1 ? c.b : c.a;
      g.beginPath();
      g.arc(0, 0, 0.62 + k * 0.05, a0, a0 + 1.4);
      g.stroke();
    }
    // Partículas de acreción que caen en espiral hacia el núcleo
    for (let i = 0; i < 10; i++) {
      const p = (t * (0.35 + (i % 3) * 0.08) + i * 0.1) % 1;
      const a = t * 2.4 + i * 0.63 + p * 4;
      const r = 0.88 - p * 0.3;
      g.globalAlpha = 0.8 * Math.sin(p * Math.PI);
      const s = 0.1;
      g.drawImage(glowDot(i % 2 ? c.b : c.a), Math.cos(a) * r - s / 2, Math.sin(a) * r * 0.9 - s / 2, s, s);
    }
    // Chorros polares (relativistas) que titilan
    for (const s of [-1, 1]) {
      const L = 0.5 + 0.18 * Math.sin(t * 7 + s) + B * 0.4;
      g.globalAlpha = 0.5 + 0.2 * Math.sin(t * 11 + s);
      const gr = g.createLinearGradient(0, s * 1.3, 0, s * (1.3 + L));
      gr.addColorStop(0, rgba(c.a, 0.9));
      gr.addColorStop(1, rgba(c.a, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-0.07, s * 1.3);
      g.lineTo(0.07, s * 1.3);
      g.lineTo(0.02, s * (1.3 + L));
      g.lineTo(-0.02, s * (1.3 + L));
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Arc Tempest: el arco crepita entre los electrodos, la carga sube por las bobinas,
  // las celdas del lomo se llenan en secuencia y a ratos salta una chispa a las alas
  volt(g, c, t, o) {
    const B = o.boost ? 1 : 0;
    const [[lx, ly], [rx, ry]] = VOLT_TIPS;
    g.globalCompositeOperation = 'lighter';
    // Pulsos de carga que suben por cada electrodo hacia la punta
    for (const x of [lx, rx]) {
      for (let k = 0; k < 2; k++) {
        const p = (t * (1.4 + B * 2) + k * 0.5) % 1;
        g.globalAlpha = 0.85 * Math.sin(p * Math.PI);
        g.drawImage(glowDot(c.a), x - 0.16, -0.5 - p * 1.25 - 0.16, 0.32, 0.32);
      }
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
    VOLT_CELLS.forEach((y, i) => {
      const lvl = Math.max(0, Math.min(1, cyc * 3 - i));
      g.fillStyle = rgba(i === 2 && lvl >= 1 ? c.b : c.a, 0.9);
      g.fillRect(-0.11, y + 0.1 - 0.2 * lvl, 0.22, 0.2 * lvl);
    });
  },
  // Entidad viva: el corazón del prisma late, las esquirlas «respiran» luz a su propio
  // ritmo, la luz corre por los hilos hacia ellas y sube desde la raíz hasta la punta.
  // Todo con imágenes ya hechas (sin trazos), y las esquirlas que la orbitan
  aurora(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    // corazón del prisma: late contenido para no tapar las facetas
    g.globalAlpha = 0.35 + 0.2 * Math.sin(t * 3);
    g.drawImage(glowDot('#ffffff'), -0.3, -0.35, 0.6, 0.6);
    // respiración de las esquirlas laterales (desfasadas entre sí)
    for (let i = 0; i < 2; i++) {
      const sx = i ? 1 : -1;
      g.globalAlpha = 0.22 + 0.2 * Math.sin(t * 1.6 + i * 2.1);
      g.drawImage(glowDot(i ? c.b : c.a), sx * 1.05 - 0.36, 0.15 - 0.5, 0.72, 1.0);
    }
    // la luz viaja por el hilo superior desde el prisma hasta cada esquirla
    for (let i = 0; i < 2; i++) {
      const sx = i ? 1 : -1;
      const p = (t * 0.7 + i * 0.5) % 1;
      const q = 1 - p;
      const [x0, y0, cx, cy, x1, y1] = AURORA_LINK[0];
      const x = sx * (q * q * x0 + 2 * q * p * cx + p * p * x1);
      const y = q * q * y0 + 2 * q * p * cy + p * p * y1;
      g.globalAlpha = 0.9 * Math.sin(p * Math.PI);
      g.drawImage(glowDot(i ? c.b : c.a), x - 0.12, y - 0.12, 0.24, 0.24);
    }
    // y sube desde la punta de la raíz hasta la punta del prisma
    const p = (t * 0.45) % 1;
    g.globalAlpha = 0.8 * Math.sin(p * Math.PI);
    g.drawImage(glowDot('#f0fdfa'), -0.14, 1.5 - p * 2.9 - 0.14, 0.28, 0.28);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const a = t * 1.1 + (i * TAU) / 3;
      const x = Math.cos(a) * 1.55;
      const y = Math.sin(a) * 0.55 + 0.1;
      const s = 0.16 + 0.05 * Math.sin(a);
      g.globalAlpha = Math.sin(a) > 0 ? 1 : 0.55; // por delante / por detrás
      g.beginPath();
      g.moveTo(x, y - s * 1.6);
      g.lineTo(x + s, y);
      g.lineTo(x, y + s * 1.6);
      g.lineTo(x - s, y);
      g.closePath();
      g.fillStyle = i % 2 ? c.b : c.a;
      g.fill();
    }
    g.globalAlpha = 1;
  },
  // Drones acoplados en sus bahías (desaparecen mientras están desplegados)
  warden(g, c, t, o) {
    // Antena de radar que gira sobre su base, con barrido
    const a0 = t * 2.2;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = rgba(c.a, 0.22);
    g.beginPath();
    g.moveTo(0, 0.62);
    g.arc(0, 0.62, 0.38, a0, a0 + 0.8);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.save();
    g.translate(0, 0.62);
    g.rotate(a0 + 0.8);
    g.fillStyle = '#e5e7eb';
    g.fillRect(-0.028, -0.17, 0.056, 0.34);
    g.fillStyle = c.a;
    g.fillRect(0.028, -0.15, 0.045, 0.3);
    g.restore();
    wardenCoreLive(g, c, t, o);
    g.globalCompositeOperation = 'lighter';
    // Luces de pista que corren hacia la proa en las cubiertas
    for (const s of [-1, 1]) {
      for (let k = 0; k < 8; k++) {
        const on = (t * 1.6 - k / 8 + 8) % 1;
        if (on > 0.25) continue;
        g.globalAlpha = 1 - on * 4;
        g.drawImage(glowDot(c.b), s * WARDEN_PX - 0.09, 0.78 - k * 0.22 - 0.05, 0.18, 0.18);
      }
    }
    // Nodos de control: anillo emisor que gira, núcleo que late y destello al dar órdenes
    for (const [i, [x, y]] of WARDEN_NODES.entries()) {
      const sp = t * (o.deployed ? 4 : 1.6) * (i ? -1 : 1);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.strokeStyle = c.a;
      g.lineWidth = 0.016;
      if (!MICRO) { // a tamaño de partida mide 2 px: solo queda su luz
        g.beginPath();
        for (let k = 0; k < 3; k++) {
          const q = sp + (k * TAU) / 3;
          g.moveTo(x + Math.cos(q) * 0.075, y + Math.sin(q) * 0.075);
          g.arc(x, y, 0.075, q, q + 1.2);
        }
        g.stroke();
      }
      g.globalCompositeOperation = 'lighter';
      const beat = 0.5 + 0.5 * Math.sin(t * (o.deployed ? 9 : 3) + i * 1.7);
      g.globalAlpha = 0.45 + beat * 0.5;
      g.drawImage(glowDot(o.deployed ? '#fef3c7' : c.a), x - 0.1, y - 0.1, 0.2, 0.2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    if (o.deployed) return;
    // Drones acoplados en sus raíles (desaparecen mientras están desplegados)
    const out = o.repair && o.repair.k > 0.01 && o.repair.k < 0.99 ? wardenRepairBays(o.repair.i) : null;
    for (const [i, [x, y]] of WARDEN_BAYS.entries()) {
      if (out && out.includes(i)) continue; // ese dron está reparando la nave
      hiveDrone(g, c, t + i, x, y + Math.sin(t * 3 + i) * 0.012, -Math.PI / 2, 0.2, 0);
    }
  },
  // Manecillas del reloj y pulsos de energía que viajan por las líneas radiales
  chrono(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i += 2) {
      const a = (i / 16) * TAU;
      const k = (t * 0.6 + i * 0.13) % 1;
      const r = 1.62 + k * 0.5;
      g.globalAlpha = 0.8 * (1 - k);
      g.drawImage(glowDot(c.a), Math.cos(a) * r - 0.09, Math.sin(a) * r - 0.09, 0.18, 0.18);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    // Engranajes interiores girando y encajados (recortados fuera de la esfera)
    g.save();
    g.beginPath();
    g.arc(0, 0, 1.2, 0, TAU);
    g.arc(0, 0, 0.67, 0, TAU, true);
    g.clip('evenodd');
    if (!SHIP_PC) chronoGears(g, t);
    else for (const [x, y, r, n, dir, col] of [[-0.62, 0.55, 0.32, 10, 1, '#0e7490'], [0.7, -0.5, 0.26, 8, -1.25, '#155e75'], [0.55, 0.68, 0.2, 7, 1.6, '#0891b2']]) {
      const rot = t * 0.6 * dir;
      g.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = rot + (i / (n * 2)) * TAU;
        const rr = i % 2 ? r : r * 0.82;
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath();
      // engranajes de latón y acero (metal real, reflejo fijo arriba-izquierda)
      const brass = col !== '#155e75';
      const mg = g.createLinearGradient(x - r, y - r, x + r, y + r);
      mg.addColorStop(0, brass ? '#fef3c7' : '#f1f5f9');
      mg.addColorStop(0.35, brass ? '#d4a24c' : '#94a3b8');
      mg.addColorStop(0.6, brass ? '#8a5a1c' : '#475569');
      mg.addColorStop(1, brass ? '#2b1a07' : '#0f172a');
      g.fillStyle = mg;
      g.fill();
      g.strokeStyle = 'rgba(2,6,23,.5)';
      g.lineWidth = 0.015;
      g.stroke();
      // radios del engranaje para que se note el giro
      g.strokeStyle = 'rgba(2,6,23,.7)';
      g.lineWidth = 0.03;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = rot + (k / 3) * TAU;
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
      }
      g.stroke();
      disc(g, x, y, r * 0.3, '#031018');
    }
    g.restore();
    // Manecillas: segundero de cuarzo (salta cada medio segundo con un leve rebote),
    // minutero continuo y horario lento. Forma afilada, contrapeso y punta luminosa.
    const step = t * 2;
    const f = step % 1;
    const e = f < 0.16 ? 1 + 0.18 * Math.sin((f / 0.16) * Math.PI) * (1 - f / 0.16) - (1 - f / 0.16) ** 3 : 1;
    const aS = ((Math.floor(step) + e) / 60) * TAU - Math.PI / 2;
    const aM = (t / 45) * TAU - Math.PI / 2;
    const aH = (t / 360) * TAU - Math.PI / 2 + 1.1;
    const hand = (a, len, w, tail, col, tip) => {
      g.save();
      g.rotate(a + Math.PI / 2);
      g.beginPath();
      g.moveTo(-w * 0.5, tail);
      g.lineTo(-w, 0);
      g.lineTo(-w * 0.35, -len * 0.85);
      g.lineTo(0, -len);
      g.lineTo(w * 0.35, -len * 0.85);
      g.lineTo(w, 0);
      g.lineTo(w * 0.5, tail);
      g.closePath();
      g.fillStyle = col;
      g.fill();
      if (!MICRO) {
        g.strokeStyle = 'rgba(2,6,23,.6)';
        g.lineWidth = 0.012;
        g.stroke();
      }
      if (tip) {
        g.globalCompositeOperation = 'lighter';
        g.drawImage(glowDot(tip), -0.09, -len - 0.09, 0.18, 0.18);
        g.globalCompositeOperation = 'source-over';
      }
      g.restore();
    };
    hand(aH, 0.33, 0.065, 0.07, '#e0f2fe', null);
    hand(aM, 0.5, 0.046, 0.09, '#7dd3fc', c.a);
    const SEC = '#fbbf24'; // segundero ámbar: se lee al instante sobre la esfera azul
    // segundero: aguja fina con contrapeso circular
    g.save();
    g.rotate(aS + Math.PI / 2);
    g.strokeStyle = SEC;
    g.lineWidth = 0.018;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, 0.14);
    g.lineTo(0, -0.56);
    g.stroke();
    if (!MICRO) disc(g, 0, 0.12, 0.035, SEC);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(glowDot(SEC), -0.08, -0.64, 0.16, 0.16);
    g.globalCompositeOperation = 'source-over';
    g.restore();
    // Rastro tenue del segundero (arco del último salto)
    g.strokeStyle = rgba(SEC, 0.25);
    g.lineWidth = 0.05;
    g.beginPath();
    g.arc(0, 0, 0.5, aS - 0.35, aS);
    g.stroke();
    // Tapa central con joya
    disc(g, 0, 0, 0.075, '#e0f2fe');
    if (!MICRO) disc(g, 0, 0, 0.035, SEC);
  },
  // Alas que "respiran" con un brillo que las recorre, polvo estelar y gema que late
  seraph(g, c, t) {
    const k = (t * 0.5) % 1;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const p = (t * 0.25 + i * 0.125) % 1;
      const x = Math.sin(i * 2.4) * (0.6 + p * 1.4);
      const y = 0.6 - p * 2.2;
      g.globalAlpha = 0.7 * Math.sin(p * Math.PI);
      g.drawImage(glowDot(i % 2 ? c.b : '#fffbeb'), x - 0.07, y - 0.07, 0.14, 0.14);
    }
    // gloria que gira despacio detrás de la gema (rayos de luz horneados) y gema que late
    g.globalAlpha = 0.28 + 0.12 * Math.sin(t * 1.3);
    g.save();
    g.translate(0, -0.13);
    g.rotate(t * 0.12);
    g.drawImage(gloryRays(c), -1.25, -1.25, 2.5, 2.5);
    g.restore();
    g.globalAlpha = 0.45 + 0.35 * Math.sin(t * 4);
    g.drawImage(glowDot(c.b), -0.26, -0.39, 0.52, 0.52);
    g.globalAlpha = 0.5 * Math.sin(k * Math.PI);
    for (const s of [-1, 1]) g.drawImage(glowDot(c.a), s * (0.4 + k * 1.6) - 0.35, -0.6 - k * 0.3, 0.7, 0.7);
    // Onda de gracia: un anillo de luz nace de la gema cada pocos segundos y se expande
    const w = (t * 0.4) % 1;
    g.globalAlpha = 0.55 * (1 - w) * (1 - w);
    g.strokeStyle = c.a;
    g.lineWidth = 0.05 * (1 - w) + 0.01;
    g.beginPath();
    g.ellipse(0, -0.12, 0.3 + w * 2.2, 0.2 + w * 1.5, 0, 0, TAU);
    g.stroke();
    // Tres motas de luz que trazan un ocho alrededor del cuerpo
    for (let i = 0; i < 3; i++) {
      const a = t * 1.1 + (i * TAU) / 3;
      const x = Math.sin(a) * 0.55;
      const y = Math.sin(a * 2) * 0.32 + 0.25;
      g.globalAlpha = 0.85;
      g.drawImage(glowDot(i === 1 ? c.b : '#fffbeb'), x - 0.11, y - 0.11, 0.22, 0.22);
    }
    // Corona: las siete púas titilan una tras otra
    for (let k2 = -3; k2 <= 3; k2++) {
      const p = Math.max(0, Math.sin(t * 3 - k2 * 0.8));
      if (p < 0.04) continue; // apagada: no se ve
      const a = k2 * 0.25;
      g.globalAlpha = p * 0.8;
      const L = 0.42 - Math.abs(k2) * 0.08;
      g.drawImage(glowDot('#fffbeb'), Math.sin(a) * L - 0.09, -1.0 - Math.cos(a) * L - 0.09, 0.18, 0.18);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
};

// Disco de acreción y horizonte de la herida del Quantum (horneados una vez por color)
const QV = baked(new Map());
function quantumVortex(c) {
  let cv = QV.get(c.a + c.b);
  if (cv) return cv;
  const N = 160;
  cv = canvas(N, N);
  const g = cv.getContext('2d');
  g.setTransform(N / 2, 0, 0, N / 2, N / 2, N / 2);
  const gr = g.createRadialGradient(0, 0, 0.12, 0, 0, 1);
  gr.addColorStop(0, rgba('#ffffff', 0.9));
  gr.addColorStop(0.25, rgba(c.b, 0.75));
  gr.addColorStop(0.6, rgba(c.a, 0.3));
  gr.addColorStop(1, rgba(c.a, 0));
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  // brazos espirales de materia que cae
  g.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      const a = (arm / 3) * TAU + u * 4.2;
      const r = 0.18 + u * 0.78;
      if (k) g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.strokeStyle = rgba(arm % 2 ? c.a : '#f5d0fe', 0.65);
    g.lineWidth = 0.07;
    g.stroke();
  }
  QV.set(c.a + c.b, cv);
  return cv;
}
// Chorro de materia del desgarro a la singularidad (forma fija por herida)
const QS = baked(new Map());
function qStream(c, i, ox, oy, u) {
  const key = `${c.b}${i}:${u}`;
  let cv = QS.get(key);
  if (cv) return cv;
  const R = 0.36;
  const N = Math.ceil(R * 2 * u);
  cv = canvas(N, N);
  const g = cv.getContext('2d');
  g.setTransform(N / (R * 2), 0, 0, N / (R * 2), N / 2, N / 2);
  g.lineCap = 'round';
  g.strokeStyle = c.b;
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(ox * 0.5 - oy * 0.35, oy * 0.5 + ox * 0.35, ox, oy);
  g.stroke();
  if (QS.size > 24) QS.clear();
  QS.set(key, cv);
  return cv;
}
// Anillo de lente (círculo unidad: se escala a elipse y se gira al pegarlo)
const QL = baked(new Map());
function qLens(col, u) {
  const key = `${col}:${u}`;
  let cv = QL.get(key);
  if (cv) return cv;
  const N = Math.max(32, Math.min(256, Math.ceil(u * 0.8)));
  cv = canvas(N, N);
  const g = cv.getContext('2d');
  g.setTransform(N / 2.2, 0, 0, N / 2.2, N / 2, N / 2);
  g.strokeStyle = col;
  g.lineWidth = 0.05;
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.stroke();
  if (QL.size > 16) QL.clear();
  QL.set(key, cv);
  return cv;
}
const QH = baked(new Map());
function quantumHorizon(c) {
  let cv = QH.get(c.b);
  if (cv) return cv;
  const N = 64;
  cv = canvas(N, N);
  const g = cv.getContext('2d');
  g.setTransform(N / 2, 0, 0, N / 2, N / 2, N / 2);
  g.beginPath();
  g.arc(0, 0, 0.78, 0, TAU);
  g.fillStyle = '#000000';
  g.fill();
  g.strokeStyle = rgba('#f5d0fe', 0.95);
  g.lineWidth = 0.12;
  g.stroke();
  g.strokeStyle = rgba(c.b, 0.7);
  g.lineWidth = 0.08;
  g.beginPath();
  g.arc(0, 0, 0.92, 0, TAU);
  g.stroke();
  QH.set(c.b, cv);
  return cv;
}

// Rayos de gloria de Seraph (horneados una vez; se pegan girando con 'lighter')
const GLORY = baked(new Map());
function gloryRays(c) {
  let cv = GLORY.get(c.a);
  if (cv) return cv;
  const N = 192;
  cv = canvas(N, N);
  const g = cv.getContext('2d');
  g.setTransform(N / 2.5, 0, 0, N / 2.5, N / 2, N / 2);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const L = k % 2 ? 0.85 : 1.2;
    const gr = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
    gr.addColorStop(0, rgba(c.a, 0.7));
    gr.addColorStop(1, rgba(c.a, 0));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(Math.cos(a - 0.09) * 0.15, Math.sin(a - 0.09) * 0.15);
    g.lineTo(Math.cos(a) * L, Math.sin(a) * L);
    g.lineTo(Math.cos(a + 0.09) * 0.15, Math.sin(a + 0.09) * 0.15);
    g.closePath();
    g.fill();
  }
  GLORY.set(c.a, cv);
  return cv;
}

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
function titanBarrel(g) {
  const bg = g.createLinearGradient(-0.03, 0, 0.03, 0);
  bg.addColorStop(0, '#1c1917');
  bg.addColorStop(0.45, '#d6d3d1');
  bg.addColorStop(0.6, '#f5f5f4');
  bg.addColorStop(1, '#292524');
  g.fillStyle = bg;
  g.fillRect(-0.026, -0.46, 0.052, 0.34);
  // aletas disipadoras
  g.fillStyle = '#44403c';
  for (let f = 0; f < 3; f++) g.fillRect(-0.036, -0.2 - f * 0.05, 0.072, 0.018);
  // freno de boca ranurado
  g.fillStyle = '#a8a29e';
  g.fillRect(-0.034, -0.5, 0.068, 0.05);
  g.fillStyle = '#0c0a09';
  g.fillRect(-0.034, -0.485, 0.068, 0.01);
  g.fillRect(-0.012, -0.505, 0.024, 0.012);
}
function titanChest(g) {
  // cofre octogonal blindado
  const H = [-0.1, -0.15, 0.1, -0.15, 0.14, -0.1, 0.14, 0.1, 0.1, 0.15, -0.1, 0.15, -0.14, 0.1, -0.14, -0.1];
  g.beginPath();
  for (let i = 0; i < H.length; i += 2) g.lineTo(H[i], H[i + 1]);
  g.closePath();
  const hg = g.createLinearGradient(-0.14, -0.15, 0.14, 0.15);
  hg.addColorStop(0, '#fef3c7');
  hg.addColorStop(0.3, '#ca8a04');
  hg.addColorStop(0.55, '#fde68a');
  hg.addColorStop(0.75, '#a16207');
  hg.addColorStop(1, '#422006');
  g.fillStyle = hg;
  g.fill();
  g.strokeStyle = '#1c1917';
  g.lineWidth = 0.014;
  g.stroke();
  // placa de acero superior con juntas y remaches
  g.fillStyle = '#57534e';
  g.fillRect(-0.085, -0.06, 0.17, 0.12);
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(-0.085, -0.06, 0.17, 0.02);
  g.fillStyle = '#1c1917';
  for (const [rx, ry] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) {
    g.beginPath();
    g.arc(rx, ry, 0.012, 0, TAU);
    g.fill();
  }
  // pozo de la lente de puntería
  g.beginPath();
  g.arc(0, 0.085, 0.024, 0, TAU);
  g.fillStyle = '#0c0a09';
  g.fill();
}

export function titanCannon(g, c, x, y, aim, rec, heat, lock, barrel, t, k = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(aim);
  g.scale(k, k);
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b) || 1;
  const bs = titanPart('barrel', ppu, BARREL_BOX, titanBarrel);
  // en reposo (sin retroceso, calor ni blanco fijado) la torreta entera es una imagen: 1 orden
  // en vez de 6 por cañón. Al apuntar o disparar, sus partes vuelven a moverse por separado
  if (rec <= 0.05 && heat <= 0.05 && !lock) {
    const all = titanPart(`rest${c.b}`, ppu, REST_BOX, (r) => {
      for (const bx of [-0.055, 0.055]) {
        r.drawImage(bs, BARREL_BOX[0] + bx, BARREL_BOX[1], BARREL_BOX[2], BARREL_BOX[3]);
        r.fillStyle = 'rgba(120,53,15,.8)';
        r.fillRect(bx - 0.008, -0.4, 0.016, 0.16);
      }
      r.drawImage(titanPart('chest', ppu, CHEST_BOX, titanChest), CHEST_BOX[0], CHEST_BOX[1], CHEST_BOX[2], CHEST_BOX[3]);
      r.globalCompositeOperation = 'lighter';
      r.globalAlpha = 0.35;
      r.drawImage(glowDot(c.b), -0.05, 0.035, 0.1, 0.1);
    });
    g.drawImage(all, REST_BOX[0], REST_BOX[1], REST_BOX[2], REST_BOX[3]);
    g.restore();
    return;
  }
  // cañones (debajo del cofre)
  for (const [i, bx] of [-0.055, 0.055].entries()) {
    const kick = i === barrel ? rec * rec * 0.07 : 0;
    g.drawImage(bs, BARREL_BOX[0] + bx, BARREL_BOX[1] + kick, BARREL_BOX[2], BARREL_BOX[3]);
    // bobina de energía en el lateral (se enciende con el calor): cambia, va en vivo
    g.fillStyle = heat > 0.05 ? `rgba(251,146,60,${0.35 + heat * 0.65})` : 'rgba(120,53,15,.8)';
    g.fillRect(bx - 0.008, -0.4 + kick, 0.016, 0.16);
  }
  g.drawImage(titanPart('chest', ppu, CHEST_BOX, titanChest), CHEST_BOX[0], CHEST_BOX[1], CHEST_BOX[2], CHEST_BOX[3]);
  // lente de puntería (roja al fijar el blanco)
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = lock ? 0.9 + 0.1 * Math.sin(t * 20) : 0.35;
  g.drawImage(glowDot(lock ? '#f43f5e' : c.b), -0.05, 0.035, 0.1, 0.1);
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
const DRONE_BOX = [-0.95, -1.1, 1.9, 1.82];
const droneCache = baked(new Map());
function droneSprite(c, ppu) {
  // resolución en escalones de ~19 % (siempre igual o mayor que la de pantalla: nítido)
  const P = Math.max(8, 2 ** (Math.ceil(Math.log2(ppu) * 4) / 4));
  const key = `${c.a}${c.b}:${P}`;
  let spr = droneCache.get(key);
  if (spr) return spr;
  const [x0, y0, w, h] = DRONE_BOX;
  spr = canvas(Math.ceil(w * P), Math.ceil(h * P));
  const g = spr.getContext('2d');
  g.scale(spr.width / w, spr.height / h);
  g.translate(-x0, -y0);
  droneBody(g, c);
  tintCanvas(spr, c.tint);
  if (droneCache.size > 24) droneCache.clear();
  droneCache.set(key, spr);
  return spr;
}

// Luces del dron en una sola imagen aditiva (celular)
const LIGHT_BOX = [-1.05, -0.7, 2.1, 3];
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
    const L = 0.6 + thrust * (0.5 + (0.4 * step) / 3);
    const fl = g.createLinearGradient(0, 0.55, 0, 0.55 + L);
    fl.addColorStop(0, '#ffffff');
    fl.addColorStop(0.3, c.b);
    fl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fl;
    g.beginPath();
    g.moveTo(-0.13, 0.58);
    g.quadraticCurveTo(0, 0.6 + L * 1.15, 0.13, 0.58);
    g.closePath();
    g.fill();
    g.globalAlpha = 0.8 * thrust;
    for (const k of [-0.35, 0.35]) g.drawImage(glowDot(c.a), k - 0.14, 0.52, 0.28, 0.28 + thrust * 0.35);
    g.globalAlpha = 0.6 * thrust;
    g.drawImage(glowDot(c.b), -0.5, 0.25, 1, 1);
  }
  g.globalAlpha = 1;
  g.drawImage(glowDot(c.b), -0.32, -0.62, 0.64, 0.64);
  g.beginPath();
  g.arc(0, -0.3, 0.06, 0, TAU);
  g.fillStyle = '#fff7ed';
  g.fill();
  if (nav) {
    g.drawImage(glowDot('#f43f5e'), -0.83 - 0.18, 0.47 - 0.18, 0.36, 0.36);
    g.drawImage(glowDot('#34d399'), 0.83 - 0.18, 0.47 - 0.18, 0.36, 0.36);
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
  g.drawImage(droneSprite(c, ppu), DRONE_BOX[0], DRONE_BOX[1], DRONE_BOX[2], DRONE_BOX[3]);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.95;
  g.drawImage(droneLights(c, ppu, 0, 0, nav), LIGHT_BOX[0], LIGHT_BOX[1], LIGHT_BOX[2], LIGHT_BOX[3]);
  lightCache.set(key, spr);
  return spr;
}

function droneBody(g, c) {
  // alas en flecha
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(k * 0.16, -0.18);
    g.lineTo(k * 0.86, 0.38);
    g.lineTo(k * 0.8, 0.56);
    g.lineTo(k * 0.18, 0.36);
    g.closePath();
    const wg = g.createLinearGradient(0, -0.2, k * 0.86, 0.5);
    wg.addColorStop(0, '#4b5563');
    wg.addColorStop(0.55, '#1f2937');
    wg.addColorStop(1, '#0b1209');
    g.fillStyle = wg;
    g.fill();
    g.strokeStyle = c.a;
    g.lineWidth = 0.06;
    g.stroke();
    // franja lima del ala
    g.beginPath();
    g.moveTo(k * 0.3, 0.02);
    g.lineTo(k * 0.74, 0.4);
    g.strokeStyle = rgba(c.a, 0.75);
    g.lineWidth = 0.07;
    g.stroke();
  }
  // mandíbulas de embestida
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(k * 0.08, -0.5);
    g.lineTo(k * 0.3, -1.02);
    g.lineTo(k * 0.25, -0.46);
    g.closePath();
    g.fillStyle = c.b;
    g.fill();
    g.strokeStyle = '#451a03';
    g.lineWidth = 0.035;
    g.stroke();
  }
  // cuerpo hexagonal blindado
  g.beginPath();
  g.moveTo(0, -0.82);
  g.lineTo(0.24, -0.56);
  g.lineTo(0.28, 0.2);
  g.lineTo(0.15, 0.62);
  g.lineTo(-0.15, 0.62);
  g.lineTo(-0.28, 0.2);
  g.lineTo(-0.24, -0.56);
  g.closePath();
  const bg = g.createLinearGradient(-0.28, 0, 0.28, 0);
  bg.addColorStop(0, '#1f2937');
  bg.addColorStop(0.45, '#9ca3af');
  bg.addColorStop(1, '#111827');
  g.fillStyle = bg;
  g.fill();
  g.strokeStyle = c.a;
  g.lineWidth = 0.06;
  g.stroke();
  // placas de blindaje: juntas, arista iluminada y remaches
  g.strokeStyle = 'rgba(2,6,23,.7)';
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(-0.26, -0.15);
  g.lineTo(0.26, -0.15);
  g.moveTo(-0.27, 0.25);
  g.lineTo(0.27, 0.25);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.beginPath();
  g.moveTo(-0.24, -0.56);
  g.lineTo(-0.2, -0.56);
  g.lineTo(-0.23, 0.2);
  g.lineTo(-0.27, 0.2);
  g.closePath();
  g.fill();
  g.fillStyle = '#0f172a';
  for (const [rx, ry] of [[-0.18, -0.08], [0.18, -0.08], [-0.2, 0.33], [0.2, 0.33]]) {
    g.beginPath();
    g.arc(rx, ry, 0.025, 0, TAU);
    g.fill();
  }
  // góndolas de motor en la raíz de las alas y anclajes de armas bajo las alas
  for (const k of [-1, 1]) {
    const eg = g.createLinearGradient(k * 0.26, 0, k * 0.44, 0);
    eg.addColorStop(0, '#1f2937');
    eg.addColorStop(0.5, '#cbd5e1');
    eg.addColorStop(1, '#111827');
    g.fillStyle = eg;
    g.fillRect(k > 0 ? 0.27 : -0.43, 0.12, 0.16, 0.42);
    g.fillStyle = '#0b0f19';
    g.fillRect(k > 0 ? 0.29 : -0.41, 0.5, 0.12, 0.06);
    g.fillStyle = '#374151';
    g.fillRect(k * 0.6 - 0.04, 0.12, 0.08, 0.2);
    g.fillStyle = c.b;
    g.fillRect(k * 0.6 - 0.04, 0.08, 0.08, 0.05);
  }
  // antena de enlace con la colmena
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 0.035;
  g.beginPath();
  g.moveTo(0.12, -0.55);
  g.lineTo(0.3, -0.84);
  g.stroke();
  // lomo lima y tobera
  g.fillStyle = c.a;
  g.fillRect(-0.04, -0.05, 0.08, 0.5);
  g.fillStyle = '#111827';
  g.fillRect(-0.13, 0.5, 0.26, 0.13);
  // ojo sensor ámbar
  g.beginPath();
  g.arc(0, -0.3, 0.13, 0, TAU);
  g.fillStyle = '#1c1917';
  g.fill();
}

// Dron interceptor del Warden: cuerpo blindado hexagonal, alas en flecha con luces de
// navegación, dos mandíbulas de embestida ámbar, ojo sensor y tobera. Apunta hacia `a`
// (radianes, 0 = +x). s = medio largo. thrust 0..1 = llama del motor.
export function hiveDrone(g, c, t, x, y, a, s, thrust = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(a + Math.PI / 2); // el dibujo mira a -y
  g.scale(s, s);
  if (!SHIP_PC) {
    // celular: cuerpo y luces (llama, toberas, ojo y navegación) son dos imágenes por dron en vez
    // de 7–9 órdenes. La llama conserva su vibración con 4 dibujos de largo distinto
    const m = g.getTransform();
    const ppu = Math.hypot(m.a, m.b);
    const th = Math.round(thrust * 4) / 4;
    if (MICRO && !th) {
      // acoplado (motor apagado) y a tamaño de partida: cuerpo y luces en una sola imagen
      g.drawImage(droneDocked(c, ppu, Math.sin(t * 7) > 0), LIGHT_BOX[0], -1.1, LIGHT_BOX[2], 3.4);
      g.restore();
      return;
    }
    const L = droneLights(c, ppu, th, th ? Math.round((0.5 + 0.5 * Math.sin(t * 40)) * 3) : 0, Math.sin(t * 7) > 0);
    g.drawImage(droneSprite(c, ppu), DRONE_BOX[0], DRONE_BOX[1], DRONE_BOX[2], DRONE_BOX[3]);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.9 + 0.1 * Math.sin(t * 9);
    g.drawImage(L, LIGHT_BOX[0], LIGHT_BOX[1], LIGHT_BOX[2], LIGHT_BOX[3]);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.restore();
    return;
  }
  // llama del motor
  if (thrust > 0) {
    g.globalCompositeOperation = 'lighter';
    const L = 0.6 + thrust * (0.7 + 0.2 * Math.sin(t * 40));
    const fl = g.createLinearGradient(0, 0.55, 0, 0.55 + L);
    fl.addColorStop(0, '#ffffff');
    fl.addColorStop(0.3, c.b);
    fl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fl;
    g.beginPath();
    g.moveTo(-0.13, 0.58);
    g.quadraticCurveTo(0, 0.6 + L * 1.15, 0.13, 0.58);
    g.closePath();
    g.fill();
    for (const k of [-0.35, 0.35]) {
      g.globalAlpha = 0.8 * thrust;
      g.drawImage(glowDot(c.a), k - 0.14, 0.52, 0.28, 0.28 + thrust * 0.35);
    }
    g.globalAlpha = 0.6 * thrust;
    g.drawImage(glowDot(c.b), -0.5, 0.25, 1, 1);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  // cuerpo (alas, mandíbulas, blindaje, góndolas, antena, lomo, tobera y ojo): no se mueve
  // respecto al dron, así que se pinta UNA vez a la resolución de pantalla y se reutiliza
  // (antes eran ~60 trazos y 4 degradados nuevos por dron y fotograma)
  const m = g.getTransform();
  const spr = droneSprite(c, Math.hypot(m.a, m.b));
  g.drawImage(spr, DRONE_BOX[0], DRONE_BOX[1], DRONE_BOX[2], DRONE_BOX[3]);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.85 + 0.15 * Math.sin(t * 9);
  g.drawImage(glowDot(c.b), -0.32, -0.62, 0.64, 0.64);
  g.globalAlpha = 1;
  g.beginPath();
  g.arc(0, -0.3, 0.06, 0, TAU);
  g.fillStyle = '#fff7ed';
  g.fill();
  // luces de navegación en las puntas de las alas (parpadean)
  if (Math.sin(t * 7) > 0) {
    g.drawImage(glowDot('#f43f5e'), -0.83 - 0.18, 0.47 - 0.18, 0.36, 0.36);
    g.drawImage(glowDot('#34d399'), 0.83 - 0.18, 0.47 - 0.18, 0.36, 0.36);
  }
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
  for (const y of [-0.5, 0.5]) g.drawImage(glowDot(c.flame), -s * x - 0.45, y - 0.2, 0.9, 0.4);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

const colOf = (c, k) => (k === 'a' ? c.a : k === 'b' ? c.b : k);

function lights(g, M, c, t, flicker) {
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, k, hz, ph, size] of M.lights) {
    let v = Math.max(0, 1 - Math.abs(((t * hz + ph) % 1) - 0.5) * 5);
    if (flicker && Math.sin(t * 29 + x * 7) > 0.4) v *= 0.15; // luces que fallan
    if (v <= (MICRO ? 0.06 : 0.02)) continue;
    g.globalAlpha = v;
    g.drawImage(glowDot(colOf(c, k)), x - size / 2, y - size / 2, size, size);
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
  g.drawImage(GL, 0, 0, spr.width, spr.height, -W, -H, W * 2, H * 2);
  g.restore();
}

// -------------------------------------------------------------------------------------
//  Daños acumulados: cada vida perdida agrega una herida en el siguiente punto del modelo
//  (quemadura, grietas, fuga de energía de su color). Desde el 2º daño las luces fallan
//  y los motores tosen.
// -------------------------------------------------------------------------------------
const CRACKS = baked(new Map());
function cracksFor(id, i) {
  const key = `${id}:${i}`;
  let c = CRACKS.get(key);
  if (c) return c;
  let seed = [...key].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 9) >>> 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  c = [];
  for (let k = 0; k < 4; k++) {
    let a = rnd() * TAU;
    const pts = [0, 0];
    let x = 0;
    let y = 0;
    for (let s = 0; s < 3; s++) {
      a += (rnd() - 0.5) * 1.2;
      x += Math.cos(a) * (0.06 + rnd() * 0.09);
      y += Math.sin(a) * (0.06 + rnd() * 0.09);
      pts.push(x, y);
    }
    c.push(pts);
  }
  CRACKS.set(key, c);
  return c;
}

// ─── Heridas acordes al material de cada unidad (M.dmgStyle) ──────────────────────────
// Todas comparten la misma geometría de grietas (determinista por unidad y herida) pero
// cada material se rompe distinto: metal perforado, recubrimiento furtivo, espejo solar,
// bobina en cortocircuito, cristal, esfera de reloj, campo de vacío o luz astral.
function crackPaths(g, x, y, cr, k = 1) {
  for (const pts of cr) {
    g.beginPath();
    g.moveTo(x + pts[0] * k, y + pts[1] * k);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(x + pts[i] * k, y + pts[i + 1] * k);
    g.stroke();
  }
}
function scorch(g, x, y, r, a = 0.9) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(8,4,2,${a})`);
  gr.addColorStop(0.55, `rgba(40,16,4,${a * 0.5})`);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
function jagged(g, x, y, cr, r0, n = 7) {
  g.beginPath();
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const r = r0 + (Math.abs(cr[k % 4][2]) + Math.abs(cr[k % 4][3])) * 0.35;
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
}
function leakGlow(g, col, x, y, r, t, i) {
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.4 + 0.45 * Math.abs(Math.sin(t * (7 + i * 3) + i));
  g.drawImage(glowDot(col), x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
const pulse = (t, i, f = 9) => 0.5 + 0.35 * Math.sin(t * f + i * 2);

// Generador determinista por herida (siempre la misma forma para la misma nave y vida)
function woundRnd(cr) {
  let seed = (Math.abs(cr[0][2] * 1e5 + cr[1][3] * 7e4 + cr[2][4] * 3e4) | 0) >>> 0 || 7;
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}
// Boquete con canto de varias capas (metal exterior, capa intermedia y fondo)
function lin2(g, x0, y0, x1, y1, c0, c1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, c0);
  gr.addColorStop(1, c1);
  return gr;
}
function breach(g, x, y, cr, r0, n, layers) {
  layers.forEach(([grow, col], k) => {
    jagged(g, x, y, cr, r0 * grow, n + k);
    g.fillStyle = col;
    g.fill();
  });
}
function wires2(g, x, y, rnd, n, len, cols, t, i) {
  g.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    const a = rnd() * TAU;
    const l = len * (0.6 + rnd() * 0.6);
    const sway = Math.sin(t * 2.2 + k * 1.7 + i) * 0.04;
    const ex = x + Math.cos(a) * l;
    const ey = y + Math.sin(a) * l;
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.lineWidth = 0.034;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.5) * l * 0.6 + sway, y + Math.sin(a + 0.5) * l * 0.6, ex, ey);
    g.stroke();
    g.strokeStyle = cols[k % cols.length];
    g.lineWidth = 0.02;
    g.stroke();
    g.fillStyle = '#fde68a';
    g.beginPath();
    g.arc(ex, ey, 0.014, 0, TAU);
    g.fill();
    // chispa en la punta cortada (parpadeo)
    if (Math.sin(t * (17 + k * 3) + i * 5 + k) > 0.55) leakGlow(g, '#fef3c7', ex, ey, 0.09, t, k);
  }
}

// Celular: las partes FIJAS de una herida (quemadura, lámina, panal, grietas, placas…) se
// pintan UNA vez en una imagen y luego se pegan en su sitio y en el mismo orden de capas;
// lo animado (brillos que laten, chispas, cables, arcos) sigue en vivo encima. Mismo
// dibujo con muchas menos órdenes por fotograma. En PC se pinta todo en vivo, como siempre.
// Clave: las grietas `cr` de cada nave y herida (únicas por nave y vida) + la parte.
const STAMPS = bakedWeak();
const STAMP_OS = 2; // sobremuestreo: la imagen guardada nunca se ve más blanda que en vivo
// any: hornear también en PC (heridas rediseñadas que no tienen que coincidir con las de antes)
function stamp(g, cr, part, x, y, r, paint, any = false) {
  if (!TOUCH_DMG && !any) {
    paint(g);
    return;
  }
  const m = g.getTransform();
  const px = Math.max(8, Math.min(512, Math.ceil(r * 2 * Math.hypot(m.a, m.b) * STAMP_OS)));
  let parts = STAMPS.get(cr);
  if (!parts) STAMPS.set(cr, (parts = new Map()));
  const key = `${part}|${px}`;
  let c = parts.get(key);
  if (!c) {
    if (parts.size > 24) parts.clear();
    c = canvas(px, px);
    const h = c.getContext('2d');
    const k = px / (r * 2);
    h.setTransform(k, 0, 0, k, px / 2 - x * k, px / 2 - y * k);
    paint(h);
    parts.set(key, c);
  }
  g.drawImage(c, x - r, y - r, r * 2, r * 2);
}

// Una herida PROPIA por unidad (cada vida perdida añade una, en los puntos M.dmg)
const WOUNDS = {
  // ORBITAL RECON (satélite): la lámina dorada MLI se rasga y se enrosca hacia fuera,
  // asoma el panal de aluminio del bus, cables cortados que chisporrotean y fuga de
  // refrigerante (vaho cian que late)
  recon(g, x, y, i, c, t, cr) {
    const rnd = woundRnd(cr);
    // (las medidas de los pétalos se sacan fuera: el generador sigue igual para los cables)
    const pet = [];
    for (let k = 0; k < 6; k++) pet.push([(k / 6) * TAU + rnd() * 0.5, 0.13 + rnd() * 0.05, 0.22 + rnd() * 0.08]);
    // parte fija: quemadura, pétalos de lámina dorada levantados y boquete con panal de aluminio
    stamp(g, cr, 'recon', x, y, 0.62, (g) => {
      scorch(g, x, y, 0.55, 0.95);
      pet.forEach(([a, r, L], k) => {
        g.beginPath();
        g.moveTo(x + Math.cos(a - 0.35) * r, y + Math.sin(a - 0.35) * r);
        g.quadraticCurveTo(x + Math.cos(a) * (L + 0.06), y + Math.sin(a) * (L + 0.06), x + Math.cos(a + 0.35) * r, y + Math.sin(a + 0.35) * r);
        g.closePath();
        const gr = g.createLinearGradient(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L);
        gr.addColorStop(0, '#78350f');
        gr.addColorStop(0.6, k % 2 ? '#fbbf24' : '#fde68a');
        gr.addColorStop(1, '#b45309');
        g.fillStyle = gr;
        g.fill();
        g.strokeStyle = 'rgba(69,26,3,.8)';
        g.lineWidth = 0.01;
        g.stroke();
      });
      jagged(g, x, y, cr, 0.12, 8);
      g.fillStyle = '#0b0d12';
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = 'rgba(148,163,184,.55)';
      g.lineWidth = 0.008;
      for (let r = -3; r <= 3; r++) {
        for (let q = -3; q <= 3; q++) {
          const hx = x + q * 0.05 + (r % 2) * 0.025;
          const hy = y + r * 0.044;
          g.beginPath();
          for (let k = 0; k < 6; k++) g.lineTo(hx + Math.cos((k / 6) * TAU) * 0.026, hy + Math.sin((k / 6) * TAU) * 0.026);
          g.closePath();
          g.stroke();
        }
      }
      g.restore();
    });
    g.strokeStyle = rgba('#fb923c', pulse(t, i, 5));
    g.lineWidth = 0.02;
    jagged(g, x, y, cr, 0.12, 8);
    g.stroke();
    wires2(g, x, y, rnd, 3, 0.2, ['#ef4444', '#3b82f6', '#facc15'], t, i);
    // fuga de refrigerante (cian) que late
    leakGlow(g, '#67e8f9', x + 0.05, y - 0.04, 0.2 + 0.05 * Math.sin(t * 6 + i), t, i);
  },

  // SOLAR NOVA (espejos solares): el espejo se cuartea en telaraña con un trozo caído
  // (se ve el sustrato negro) y por la herida rezuma plasma naranja que gotea
  nova(g, x, y, i, c, t, cr) {
    const rnd = woundRnd(cr);
    // trozo de espejo caído
    const pts = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + rnd() * 0.6;
      const r = 0.07 + rnd() * 0.07;
      pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    const spokes = [];
    for (let k = 0; k < 10; k++) spokes.push([(k / 10) * TAU + rnd() * 0.3, 0.22 + rnd() * 0.16]);
    stamp(g, cr, 'nova0', x, y, 0.47, (g) => {
      scorch(g, x, y, 0.45, 0.6);
      g.beginPath();
      for (let k = 0; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
      g.closePath();
      g.fillStyle = '#120802';
      g.fill();
    });
    // plasma que rezuma del hueco
    const k1 = 0.55 + 0.45 * Math.sin(t * 3 + i);
    g.fillStyle = rad(g, x, y, 0.13, [[0, `rgba(255,251,235,${k1})`], [0.4, 'rgba(251,146,60,.85)'], [1, 'rgba(194,65,12,0)']]);
    g.fillRect(x - 0.13, y - 0.13, 0.26, 0.26);
    // gota de plasma que cae y se estira
    const d = (t * 0.6 + i * 0.37) % 1;
    g.fillStyle = rgba('#fb923c', 1 - d);
    g.beginPath();
    g.ellipse(x + 0.02, y + 0.06 + d * 0.3, 0.025, 0.04 + d * 0.03, 0, 0, TAU);
    g.fill();
    // telaraña del espejo: radios y anillos concéntricos irregulares (fija: va encima del plasma)
    stamp(g, cr, 'nova1', x, y, 0.42, (g) => {
      g.strokeStyle = 'rgba(255,251,235,.85)';
      g.lineWidth = 0.013;
      for (const [a, r] of spokes) {
        g.beginPath();
        g.moveTo(x + Math.cos(a) * 0.08, y + Math.sin(a) * 0.08);
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        g.stroke();
      }
      for (const rr2 of [0.13, 0.2, 0.28]) {
        g.beginPath();
        spokes.forEach(([a, r], k) => {
          if (r < rr2) return;
          const px = x + Math.cos(a) * rr2 * (0.9 + 0.2 * ((k * 0.37) % 1));
          const py = y + Math.sin(a) * rr2 * (0.9 + 0.2 * ((k * 0.37) % 1));
          if (k) g.lineTo(px, py);
          else g.moveTo(px, py);
        });
        g.stroke();
      }
    });
    leakGlow(g, '#fdba74', x, y, 0.24, t, i);
  },

  // PHANTOM WRAITH (furtivo): las tejas absorbentes se despegan como escamas, se ve la
  // malla interior, y el camuflaje FALLA en franjas desplazadas que parpadean
  phantom(g, x, y, i, c, t, cr) {
    const rnd = woundRnd(cr);
    const sc = [];
    for (let k = 0; k < 5; k++) sc.push([(k / 5) * TAU + rnd(), 0.15 + rnd() * 0.06]);
    // parte fija: quemadura, malla interior y escamas levantadas
    stamp(g, cr, 'phantom', x, y, 0.42, (g) => {
      scorch(g, x, y, 0.4, 0.65);
      jagged(g, x, y, cr, 0.12, 6);
      g.fillStyle = '#0b1220';
      g.fill();
      g.save();
      g.clip();
      g.strokeStyle = 'rgba(148,163,184,.6)';
      g.lineWidth = 0.01;
      g.beginPath();
      for (let k = -5; k <= 5; k++) {
        g.moveTo(x + k * 0.04 - 0.25, y - 0.25);
        g.lineTo(x + k * 0.04 + 0.25, y + 0.25);
        g.moveTo(x + k * 0.04 + 0.25, y - 0.25);
        g.lineTo(x + k * 0.04 - 0.25, y + 0.25);
      }
      g.stroke();
      g.restore();
      // escamas hexagonales levantadas (con su cara clara)
      for (let k = 0; k < 5; k++) {
        const [a, r] = sc[k];
        const hx = x + Math.cos(a) * r;
        const hy = y + Math.sin(a) * r;
        g.save();
        g.translate(hx, hy);
        g.rotate(a + 0.4);
        g.beginPath();
        for (let q = 0; q < 6; q++) g.lineTo(Math.cos((q / 6) * TAU) * 0.055, Math.sin((q / 6) * TAU) * 0.04);
        g.closePath();
        g.fillStyle = k % 2 ? '#475569' : '#334155';
        g.fill();
        g.strokeStyle = 'rgba(203,213,225,.55)';
        g.lineWidth = 0.008;
        g.stroke();
        g.restore();
      }
    });
    // fallo del camuflaje: franjas desplazadas de su color
    const on1 = (t * 3 + i * 0.4) % 1 < 0.45;
    if (on1) {
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        const yy = y - 0.14 + ((k * 0.09 + Math.floor(t * 12) * 0.05) % 0.28);
        const off = Math.sin(t * 40 + k * 3) * 0.04;
        g.fillStyle = rgba(k % 2 ? c.b : '#ffffff', 0.35);
        g.fillRect(x - 0.16 + off, yy, 0.32, 0.016 + (k % 2) * 0.008);
      }
      g.globalCompositeOperation = 'source-over';
    }
    g.strokeStyle = rgba(c.b, pulse(t, i, 12));
    g.lineWidth = 0.018;
    crackPaths(g, x, y, cr, 0.75);
    leakGlow(g, c.b, x, y, 0.2, t, i);
  },

  // AURORA PRISM (cristal): una faceta saltada deja ver la luz interior descompuesta en
  // arcoíris; fracturas blancas ramificadas con brillo prismático que recorre las grietas
  aurora(g, x, y, i, c, t, cr) {
    const rnd = woundRnd(cr);
    // faceta desprendida: hueco triangular con refracción interna
    const a0 = rnd() * TAU;
    const f = [x, y, x + Math.cos(a0) * 0.26, y + Math.sin(a0) * 0.26, x + Math.cos(a0 + 0.9) * 0.2, y + Math.sin(a0 + 0.9) * 0.2];
    g.beginPath();
    g.moveTo(f[0], f[1]);
    g.lineTo(f[2], f[3]);
    g.lineTo(f[4], f[5]);
    g.closePath();
    g.fillStyle = 'rgba(10,6,30,.85)';
    g.fill();
    g.save();
    g.clip();
    const sh = (t * 0.6 + i * 0.3) % 1;
    const rb = g.createLinearGradient(x - 0.2, y - 0.2, x + 0.2, y + 0.2);
    ['#f87171', '#fbbf24', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6'].forEach((col, k) => rb.addColorStop((k / 5 + sh) % 1, col));
    g.globalAlpha = 0.75;
    g.fillStyle = rb;
    g.fillRect(x - 0.3, y - 0.3, 0.6, 0.6);
    g.globalAlpha = 1;
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = 0.014;
    g.beginPath();
    g.moveTo(f[0], f[1]);
    g.lineTo(f[2], f[3]);
    g.lineTo(f[4], f[5]);
    g.closePath();
    g.stroke();
    // fracturas ramificadas (fijas)
    g.lineCap = 'round';
    stamp(g, cr, 'aurora', x, y, 0.62, (g) => {
      g.lineCap = 'round';
      g.strokeStyle = rgba(c.b, 0.55);
      g.lineWidth = 0.04;
      crackPaths(g, x, y, cr, 1.6);
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.lineWidth = 0.014;
      crackPaths(g, x, y, cr, 1.6);
    });
    // destello que recorre una grieta
    const p = cr[(Math.floor(t * 1.5) + i) % 4];
    const u = (t * 1.5) % 1;
    const seg = Math.min(2, Math.floor(u * 3));
    const w = u * 3 - seg;
    const px = x + (p[seg * 2] + (p[seg * 2 + 2] - p[seg * 2]) * w) * 1.6;
    const py = y + (p[seg * 2 + 1] + (p[seg * 2 + 3] - p[seg * 2 + 1]) * w) * 1.6;
    leakGlow(g, '#ffffff', px, py, 0.08, t, i);
    leakGlow(g, c.leak, x, y, 0.22, t, i);
  },

  // CHRONO BASTION (reloj): vidrio de la esfera estrellado, un engranaje mellado a la vista
  // que tartamudea (avanza y retrocede) y una grieta temporal cian que «congela» la luz
  chrono(g, x, y, i, c, t, cr) {
    const rnd = woundRnd(cr);
    const rays = [];
    for (let k = 0; k < 8; k++) rays.push([(k / 8) * TAU + rnd() * 0.3, 0.24 + rnd() * 0.12]);
    stamp(g, cr, 'chrono0', x, y, 0.38, (g) => {
      scorch(g, x, y, 0.36, 0.5);
      jagged(g, x, y, cr, 0.13, 7);
      g.fillStyle = '#01070c';
      g.fill();
    });
    // engranaje interior mellado (le faltan dientes) que tartamudea: se hornea y se gira
    const stutter = Math.floor(t * 2) * 0.35 + Math.sin(t * 25) * 0.04 * (Math.sin(t * 2) > 0 ? 1 : 0);
    g.save();
    g.translate(x, y);
    g.rotate(stutter);
    stamp(g, cr, 'chronoGear', 0, 0, 0.15, (g) => {
      g.beginPath();
      const teeth = 10;
      for (let k = 0; k < teeth * 2; k++) {
        const miss = k === 3 || k === 4 || k === 11;
        const r = k % 2 && !miss ? 0.13 : 0.1;
        g.lineTo(Math.cos((k / (teeth * 2)) * TAU) * r, Math.sin((k / (teeth * 2)) * TAU) * r);
      }
      g.closePath();
      const mg = g.createLinearGradient(-0.13, -0.13, 0.13, 0.13);
      mg.addColorStop(0, '#fde68a');
      mg.addColorStop(0.5, '#a16207');
      mg.addColorStop(1, '#422006');
      g.fillStyle = mg;
      g.fill();
      g.beginPath();
      g.arc(0, 0, 0.035, 0, TAU);
      g.fillStyle = '#01070c';
      g.fill();
    });
    g.restore();
    // vidrio de la esfera estrellado (radios y arcos, fijo) y grieta temporal: luz cian que
    // se queda «congelada» y salta (solo dos estados: se hornean los dos)
    const fr = Math.floor(t * 3) % 2;
    stamp(g, cr, `chrono${fr}`, x, y, 0.5, (g) => {
      g.strokeStyle = 'rgba(224,242,254,.85)';
      g.lineWidth = 0.012;
      g.beginPath();
      for (const [a, r] of rays) {
        g.moveTo(x + Math.cos(a) * 0.14, y + Math.sin(a) * 0.14);
        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.stroke();
      g.beginPath();
      g.arc(x, y, 0.2, 0.3, 2.2);
      g.arc(x, y, 0.27, 3.4, 5.1);
      g.stroke();
      g.strokeStyle = rgba(c.a, 0.5 + fr * 0.4);
      g.lineWidth = 0.02;
      crackPaths(g, x, y, cr, 1.3);
    });
    leakGlow(g, c.leak, x, y, 0.22, t, i);
  },

  // SWARM MATRIARCH (nodriza de drones): la plancha se parte por sus juntas y se dobla
  // hacia fuera; detrás asoman los conductos de la nave: uno roto escupe fluido ámbar a
  // chorros y una baliza de aviso rota parpadea en rojo/ámbar
  warden(g, x, y, i, c, t, cr) {
    if (i === 2) return wardenCore(g, x, y, i, c, t, cr);
    const rnd = woundRnd(cr);
    // hueco rectangular (rotura siguiendo las juntas de las planchas)
    const w = 0.2 + rnd() * 0.04;
    const h = 0.15 + rnd() * 0.03;
    const rv = [rnd() * TAU, rnd() * TAU, rnd() * TAU]; // remaches saltados
    const hole = (g) => {
      g.beginPath();
      g.moveTo(x - w, y - h);
      g.lineTo(x - w * 0.2, y - h * 1.15);
      g.lineTo(x + w, y - h * 0.8);
      g.lineTo(x + w * 0.85, y + h * 0.3);
      g.lineTo(x + w * 1.05, y + h);
      g.lineTo(x - w * 0.4, y + h * 1.1);
      g.lineTo(x - w * 1.05, y + h * 0.4);
      g.closePath();
    };
    // parte fija: quemadura, hueco y conductos interiores
    stamp(g, cr, 'warden0', x, y, 0.44, (g) => {
      scorch(g, x, y, 0.42, 0.75);
      hole(g);
      g.fillStyle = '#07090a';
      g.fill();
      g.save();
      g.clip();
      // conductos interiores: 3 tubos horizontales con abrazaderas
      const tubes = [[-0.08, '#52525b'], [0, '#3f3f46'], [0.08, '#71717a']];
      tubes.forEach(([dy, col], k) => {
        const ty = y + dy;
        const gr = g.createLinearGradient(0, ty - 0.03, 0, ty + 0.03);
        gr.addColorStop(0, '#d4d4d8');
        gr.addColorStop(0.45, col);
        gr.addColorStop(1, '#18181b');
        g.fillStyle = gr;
        if (k === 1) {
          // el del medio está partido: dos muñones con el borde mellado
          g.fillRect(x - 0.3, ty - 0.025, 0.27, 0.05);
          g.fillRect(x + 0.06, ty - 0.025, 0.25, 0.05);
        } else {
          g.fillRect(x - 0.3, ty - 0.025, 0.6, 0.05);
        }
        g.fillStyle = '#a1a1aa';
        g.fillRect(x - 0.15, ty - 0.032, 0.022, 0.064);
        g.fillRect(x + 0.14, ty - 0.032, 0.022, 0.064);
      });
      g.restore();
    });
    hole(g);
    g.save();
    g.clip();
    // fluido ámbar que sale a chorros del tubo roto
    const pump = 0.5 + 0.5 * Math.sin(t * 9 + i);
    g.fillStyle = rad(g, x + 0.015, y, 0.09, [[0, rgba(c.leak, 0.95)], [1, rgba(c.leak, 0)]]);
    g.fillRect(x - 0.08, y - 0.09, 0.18, 0.18);
    for (let k = 0; k < 4; k++) {
      const u = (t * 1.6 + k / 4 + i * 0.3) % 1;
      g.fillStyle = rgba(c.leak, (1 - u) * (0.5 + pump * 0.5));
      g.beginPath();
      g.ellipse(x + 0.015 + (k - 1.5) * 0.02 * u, y + u * 0.22, 0.016, 0.024, 0, 0, TAU);
      g.fill();
    }
    g.restore();
    // planchas dobladas hacia fuera (fijas) y caja de la baliza
    const bx = x - w * 0.8;
    const by = y + h * 0.75;
    stamp(g, cr, 'warden1', x, y, 0.4, (g) => {
      // planchas dobladas hacia fuera en dos bordes (cara clara + sombra)
      for (const [sx, sy, ang] of [[x - w * 0.6, y - h * 1.1, -0.25], [x + w * 0.7, y + h * 0.95, 0.2]]) {
        g.save();
        g.translate(sx, sy);
        g.rotate(ang);
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fillRect(-0.12, 0.006, 0.24, 0.05);
        const pg = g.createLinearGradient(0, -0.04, 0, 0.03);
        pg.addColorStop(0, '#e4e4e7');
        pg.addColorStop(1, '#52525b');
        g.fillStyle = pg;
        g.beginPath();
        g.moveTo(-0.12, 0);
        g.lineTo(0.12, 0);
        g.lineTo(0.1, -0.05);
        g.lineTo(0.02, -0.058);
        g.lineTo(-0.1, -0.045);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(39,39,42,.8)';
        g.lineWidth = 0.008;
        g.stroke();
        g.fillStyle = '#3f3f46';
        g.beginPath();
        g.arc(-0.06, -0.024, 0.009, 0, TAU);
        g.arc(0.07, -0.026, 0.009, 0, TAU);
        g.fill();
        g.restore();
      }
      g.fillStyle = '#18181b';
      g.beginPath();
      g.arc(bx, by, 0.03, 0, TAU);
      g.fill();
    });
    // borde del corte, aún caliente
    g.strokeStyle = rgba('#fb923c', 0.35 + 0.3 * Math.sin(t * 4 + i));
    g.lineWidth = 0.012;
    g.beginPath();
    g.moveTo(x - w, y - h);
    g.lineTo(x - w * 0.2, y - h * 1.15);
    g.lineTo(x + w, y - h * 0.8);
    g.stroke();
    // baliza de aviso rota (rojo/ámbar alterno, a veces se apaga)
    const ph = Math.floor(t * 3 + i) % 3;
    if (ph < 2) {
      const col = ph ? '#f59e0b' : '#ef4444';
      g.fillStyle = col;
      g.beginPath();
      g.arc(bx, by, 0.02, 0, TAU);
      g.fill();
      leakGlow(g, col, bx, by, 0.1, t, i);
    }
    // remaches saltados
    stamp(g, cr, 'warden2', x, y, 0.3, (g) => {
      g.fillStyle = '#0b0f0a';
      for (const a of rv) {
        g.beginPath();
        g.arc(x + Math.cos(a) * 0.27, y + Math.sin(a) * 0.24, 0.016, 0, TAU);
        g.fill();
      }
    });
  },

  // ARC TEMPEST (tormenta eléctrica): bobina chamuscada con el cobre a la vista, aislante
  // derretido y arcos de cortocircuito que saltan entre los extremos de las grietas
  volt(g, x, y, i, c, t, cr) {
    stamp(g, cr, 'volt0', x, y, 0.47, (g) => {
      scorch(g, x, y, 0.45, 0.8);
      jagged(g, x, y, cr, 0.11, 7);
      g.fillStyle = '#0a0604';
      g.fill();
    });
    if (TOUCH_DMG) {
      // celular: las seis espiras frías horneadas en una imagen y cada espira al rojo
      // horneada aparte (opaca) y pegada con su brillo del momento: 5 imágenes en vez de
      // rehacer el recorte y las 9 elipses en cada repintado
      stamp(g, cr, 'voltC', x, y, 0.3, (g) => {
        jagged(g, x, y, cr, 0.11, 7);
        g.save();
        g.clip();
        g.strokeStyle = '#b45309';
        g.lineWidth = 0.016;
        for (let k = -4; k <= 4; k++) {
          if (k % 3 === 0) continue;
          g.beginPath();
          g.ellipse(x, y + k * 0.035, 0.16, 0.022, 0, 0, TAU);
          g.stroke();
        }
        g.restore();
      });
      for (const k of [-3, 0, 3]) {
        g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6 + k);
        stamp(g, cr, `voltH${k}`, x, y, 0.3, (g) => {
          jagged(g, x, y, cr, 0.11, 7);
          g.save();
          g.clip();
          g.strokeStyle = '#fb923c';
          g.lineWidth = 0.016;
          g.beginPath();
          g.ellipse(x, y + k * 0.035, 0.16, 0.022, 0, 0, TAU);
          g.stroke();
          g.restore();
        });
      }
      g.globalAlpha = 1;
    } else {
      jagged(g, x, y, cr, 0.11, 7);
      g.save();
      g.clip();
      // espiras de cobre de la bobina (algunas al rojo)
      for (let k = -4; k <= 4; k++) {
        g.beginPath();
        g.ellipse(x, y + k * 0.035, 0.16, 0.022, 0, 0, TAU);
        g.strokeStyle = k % 3 === 0 ? rgba('#fb923c', 0.6 + 0.4 * Math.sin(t * 6 + k)) : '#b45309';
        g.lineWidth = 0.016;
        g.stroke();
      }
      g.restore();
    }
    // aislante derretido (gotas oscuras) y grietas: fijos
    g.lineCap = 'round';
    stamp(g, cr, 'volt1', x, y, 0.55, (g) => {
      g.fillStyle = 'rgba(15,10,5,.85)';
      for (let k = 0; k < 4; k++) {
        const p = cr[k];
        g.beginPath();
        g.ellipse(x + p[2] * 1.2, y + p[3] * 1.2 + 0.02, 0.025, 0.04, 0, 0, TAU);
        g.fill();
      }
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.75)';
      g.lineWidth = 0.045;
      crackPaths(g, x, y, cr, 1.3);
      g.strokeStyle = rgba(c.b, 0.7);
      g.lineWidth = 0.016;
      crackPaths(g, x, y, cr, 1.3);
    });
    // cortocircuito: arcos entre puntas de grietas, en ráfagas
    if ((t * 5 + i * 0.7) % 1 < 0.45) {
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const p = cr[k];
        const q = cr[(k + 1) % 4];
        zigzag(g, x + p[6] * 1.3, y + p[7] * 1.3, x + q[6] * 1.3, y + q[7] * 1.3, k % 2 ? '#e0f2fe' : c.b, 0.02, t * 50 + k, 6, 0.5);
      }
      g.globalCompositeOperation = 'source-over';
    }
    leakGlow(g, c.b, x, y, 0.24, t, i);
  },

  // QUANTUM VOID (campo de vacío): una fisura negra que respira con lente gravitatoria
  // (anillos que se curvan) y motas de luz que caen en espiral hacia dentro
  quantum(g, x, y, i, c, t, cr) {
    if (i === 0) return quantumClampWound(g, x, y, i, c, t, cr);
    const rnd = woundRnd(cr);
    const stars = [];
    for (let k = 0; k < 7; k++) stars.push([rnd() * TAU, rnd() * 0.11, 0.006 + rnd() * 0.009]);
    const shards = [];
    for (let k = 0; k < 3; k++) shards.push([rnd() * TAU, 0.2 + rnd() * 0.06, rnd() * TAU]);
    // parte fija: el blindaje del toroide desgarrado en capas (violeta, índigo, negro), el
    // vacío lleno de estrellas que asoma por el agujero, placas arrancadas y grietas
    stamp(g, cr, 'q0', x, y, 0.5, (g) => {
      g.fillStyle = rad(g, x, y, 0.46, [[0, 'rgba(24,4,48,.85)'], [0.6, 'rgba(24,4,48,.45)'], [1, 'rgba(24,4,48,0)']]);
      g.fillRect(x - 0.46, y - 0.46, 0.92, 0.92);
      breach(g, x, y, cr, 0.1, 9, [[1.65, '#c026d3'], [1.4, '#6b21a8'], [1.15, '#2e1065'], [0.9, '#000000']]);
      for (const [a, d, r] of stars) {
        g.beginPath();
        g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r, 0, TAU);
        g.fillStyle = r > 0.011 ? '#f5d0fe' : '#ffffff';
        g.fill();
      }
      for (const [a, d, rot] of shards) {
        const sx = x + Math.cos(a) * d;
        const sy = y + Math.sin(a) * d;
        g.save();
        g.translate(sx, sy);
        g.rotate(rot);
        g.beginPath();
        g.moveTo(-0.05, -0.02);
        g.lineTo(0.045, -0.035);
        g.lineTo(0.055, 0.02);
        g.lineTo(-0.035, 0.03);
        g.closePath();
        const gr = g.createLinearGradient(0, -0.035, 0, 0.03);
        gr.addColorStop(0, '#f3e8ff');
        gr.addColorStop(1, '#581c87');
        g.fillStyle = gr;
        g.fill();
        g.strokeStyle = 'rgba(15,4,30,.8)';
        g.lineWidth = 0.008;
        g.stroke();
        g.restore();
      }
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.75)';
      g.lineWidth = 0.04;
      crackPaths(g, x, y, cr, 1.5);
      g.strokeStyle = rgba(c.b, 0.85);
      g.lineWidth = 0.014;
      crackPaths(g, x, y, cr, 1.5);
    }, true);
    // borde del desgarro ardiendo en magenta a pulsos: un único trazo, así que se hornea
    // opaco y se pega con la transparencia del momento (idéntico, sin rehacer el contorno)
    g.globalAlpha = 0.45 + 0.45 * pulse(t, i, 6);
    stamp(g, cr, 'q1', x, y, 0.3, (g) => {
      g.strokeStyle = c.b;
      g.lineWidth = 0.022;
      jagged(g, x, y, cr, 0.1 * 1.65, 9);
      g.stroke();
    }, true);
    g.globalAlpha = 1;
    leakGlow(g, c.leak, x, y, 0.16, t, i);
  },

  // GOLDEN TITAN (crucero acorazado): cráter en el blindaje de oro con capas a la vista
  // (oro, acero, núcleo al rojo), bordes fundidos que gotean y remaches arrancados
  titan(g, x, y, i, c, t, cr) {
    if (i < 2) return titanWing(g, x, y, i, c, t, cr);
    const rnd = woundRnd(cr);
    const rv = [];
    for (let k = 0; k < 5; k++) rv.push((k / 5) * TAU + rnd() * 0.4);
    // quemadura y capas del blindaje en escalones (fijas)
    stamp(g, cr, 'titan0', x, y, 0.57, (g) => {
      scorch(g, x, y, 0.55, 0.85);
      breach(g, x, y, cr, 0.17, 11, [[1.25, '#78350f'], [1.0, '#57534e'], [0.78, '#292524'], [0.52, '#0c0605']]);
    });
    // núcleo al rojo vivo que palpita
    const k1 = 0.6 + 0.4 * Math.sin(t * 4 + i);
    g.fillStyle = rad(g, x, y, 0.1, [[0, `rgba(254,243,199,${k1})`], [0.5, 'rgba(249,115,22,.8)'], [1, 'rgba(124,45,18,0)']]);
    g.fillRect(x - 0.1, y - 0.1, 0.2, 0.2);
    // borde fundido brillante
    g.strokeStyle = rgba('#fbbf24', 0.55 + 0.35 * Math.sin(t * 5 + i));
    g.lineWidth = 0.022;
    jagged(g, x, y, cr, 0.17 * 1.25, 11);
    g.stroke();
    // goterones de oro fundido
    for (let k = 0; k < 2; k++) {
      const d = (t * 0.45 + k * 0.5 + i * 0.2) % 1;
      const gx = x + (k ? 0.12 : -0.08);
      g.fillStyle = rgba('#fbbf24', 0.95 * (1 - d));
      g.beginPath();
      g.ellipse(gx, y + 0.18 + d * 0.25, 0.022, 0.032 + d * 0.02, 0, 0, TAU);
      g.fill();
    }
    // remaches arrancados alrededor (agujeros con rebaba) y sombra de las grietas: fijos
    stamp(g, cr, 'titan1', x, y, 0.55, (g) => {
      for (const a of rv) {
        const hx = x + Math.cos(a) * 0.3;
        const hy = y + Math.sin(a) * 0.3;
        g.fillStyle = '#0c0605';
        g.beginPath();
        g.arc(hx, hy, 0.02, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(253,230,138,.6)';
        g.lineWidth = 0.007;
        g.stroke();
      }
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.6)';
      g.lineWidth = 0.026;
      crackPaths(g, x, y, cr, 1.15);
    });
    g.lineCap = 'round';
    g.strokeStyle = rgba(c.leak, pulse(t, i, 6));
    g.lineWidth = 0.011;
    crackPaths(g, x, y, cr, 1.15);
    leakGlow(g, '#f97316', x, y, 0.24, t, i);
  },

  // SERAPH ASCENDANT (luz astral): la armadura dorada se raja en escalones (oro, bronce y
  // un fondo violeta de luz astral), por la raja asoman cristales rosados, una fractura en
  // forma de pluma recorre la placa y la herida «sangra» luz: un corazón de luz late en el
  // fondo y el borde de la raja brilla a pulsos. (Además, cada vida perdida hiere un ala:
  // art/ships.js · seraphWings.)
  seraph(g, x, y, i, c, t, cr) {
    const rnd = woundRnd(cr);
    // fractura en pluma: raquis central y barbas a los lados
    const a = -Math.PI / 2 + (rnd() - 0.5) * 0.8;
    const L = 0.34;
    const ex = x + Math.cos(a) * L;
    const ey = y + Math.sin(a) * L;
    const bx = x - Math.cos(a) * L * 0.4;
    const by = y - Math.sin(a) * L * 0.4;
    const shards = [];
    for (let k = 0; k < 3; k++) shards.push([rnd() * TAU, 0.025 + rnd() * 0.04, 0.035 + rnd() * 0.025]);
    const feather = (g, w, col) => {
      g.lineCap = 'round';
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(ex, ey);
      for (let k = 1; k < 6; k++) {
        const u = k / 6;
        const px = bx + (ex - bx) * u;
        const py = by + (ey - by) * u;
        const l = 0.1 * (1 - u * 0.6);
        for (const s of [-1, 1]) {
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(a + s * 2.3) * l, py + Math.sin(a + s * 2.3) * l);
        }
      }
      g.stroke();
    };
    // parte fija: sombra, placa rajada en escalones, cristales y trazo oscuro de la pluma
    stamp(g, cr, 'seraph0', x, y, 0.4, (g) => {
      g.fillStyle = rad(g, x, y, 0.36, [[0, 'rgba(30,18,4,.75)'], [1, 'rgba(30,18,4,0)']]);
      g.fillRect(x - 0.36, y - 0.36, 0.72, 0.72);
      breach(g, x, y, cr, 0.075, 8, [[1.5, '#b45309'], [1.2, '#5b2a07'], [0.95, '#2e1065'], [0.62, '#12031f']]);
      // cristales rosados que asoman por la raja
      for (const [sa, sd, sl] of shards) {
        const cx = x + Math.cos(sa) * sd;
        const cy = y + Math.sin(sa) * sd;
        g.beginPath();
        g.moveTo(cx + Math.cos(sa) * sl, cy + Math.sin(sa) * sl);
        g.lineTo(cx + Math.cos(sa + 2.2) * sl * 0.45, cy + Math.sin(sa + 2.2) * sl * 0.45);
        g.lineTo(cx + Math.cos(sa - 2.2) * sl * 0.45, cy + Math.sin(sa - 2.2) * sl * 0.45);
        g.closePath();
        g.fillStyle = lin2(g, cx, cy - sl, cx, cy + sl, '#fdf4ff', c.b);
        g.fill();
      }
      feather(g, 0.05, 'rgba(92,40,10,.85)');
    }, true);
    // corazón de luz que late en el fondo de la raja
    const k1 = 0.55 + 0.45 * Math.sin(t * 3.2 + i);
    g.fillStyle = rad(g, x, y, 0.09, [[0, `rgba(255,255,255,${0.85 * k1})`], [0.45, rgba(c.leak, 0.6 * k1)], [1, rgba(c.leak, 0)]]);
    g.fillRect(x - 0.09, y - 0.09, 0.18, 0.18);
    // borde de la raja brillando a pulsos
    g.strokeStyle = rgba(c.a, 0.35 + 0.4 * pulse(t, i, 4));
    g.lineWidth = 0.014;
    jagged(g, x, y, cr, 0.075 * 1.5, 8);
    g.stroke();
    g.lineCap = 'round';
    // luz que late en la pluma: es un único trazo, así que se hornea opaco y se pega con
    // la transparencia del momento (idéntico a trazarlo con ese color)
    g.globalAlpha = Math.min(1, pulse(t, i, 5) + 0.2);
    stamp(g, cr, 'seraph1', x, y, 0.38, (g) => feather(g, 0.02, c.leak), true);
    g.globalAlpha = 1;
    leakGlow(g, c.leak, x, y, 0.22, t, i);
  },
};
// Núcleo de mando del Swarm Matriarch, en vivo: iris de 8 álabes que gira y se abre/cierra
// al respirar, anillo interior de marcas que gira al revés, el ojo de IA que mira alrededor
// y late, y pulsos de mando que viajan por los conductos hacia las pistas de las alas.
// Con los drones desplegados todo se acelera y el ojo pasa a ámbar (está dando órdenes).
function wardenCoreLive(g, c, t, o) {
  const CY = -0.2;
  const dep = !!o.deployed;
  const spin = t * (dep ? 2.6 : 0.7);
  const breath = 0.5 + 0.5 * Math.sin(t * (dep ? 5 : 1.6));
  // iris: los álabes se abren (más hueco central) y se cierran con la respiración
  const rIn = 0.13 + breath * 0.035;
  // Álabes agrupados: los pares y los impares en un relleno cada uno, con un degradado
  // RADIAL (del hueco al borde: el mismo sentido que el degradado propio de cada álabe), y
  // todos los filos en un trazo. Antes 16 órdenes y 8 degradados nuevos por fotograma; ahora 3.
  const sw = 0.5 + breath * 0.12;
  // PC: cada álabe con su propio degradado lineal a lo largo de la hoja, como el diseño original
  if (SHIP_PC) {
    for (let i = 0; i < 8; i++) {
      const a = spin + (i / 8) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * rIn, CY + Math.sin(a) * rIn);
      g.lineTo(Math.cos(a + sw) * 0.32, CY + Math.sin(a + sw) * 0.32);
      g.lineTo(Math.cos(a + sw + 0.25) * 0.31, CY + Math.sin(a + sw + 0.25) * 0.31);
      g.closePath();
      const bg = g.createLinearGradient(Math.cos(a) * rIn, CY + Math.sin(a) * rIn, Math.cos(a + sw) * 0.32, CY + Math.sin(a + sw) * 0.32);
      bg.addColorStop(0, i % 2 ? '#3f6212' : '#4d7c0f');
      bg.addColorStop(1, i % 2 ? '#1a2e05' : '#365314');
      g.fillStyle = bg;
      g.fill();
    }
  }
  for (let par = 0; par < 2 && !SHIP_PC; par++) {
    g.beginPath();
    for (let i = par; i < 8; i += 2) {
      const a = spin + (i / 8) * TAU;
      g.moveTo(Math.cos(a) * rIn, CY + Math.sin(a) * rIn);
      g.lineTo(Math.cos(a + sw) * 0.32, CY + Math.sin(a + sw) * 0.32);
      g.lineTo(Math.cos(a + sw + 0.25) * 0.31, CY + Math.sin(a + sw + 0.25) * 0.31);
      g.closePath();
    }
    const bg = g.createRadialGradient(0, CY, rIn, 0, CY, 0.32);
    bg.addColorStop(0, par ? '#3f6212' : '#4d7c0f');
    bg.addColorStop(1, par ? '#1a2e05' : '#365314');
    g.fillStyle = bg;
    g.fill();
  }
  // filos iluminados de los álabes (0,01 = un cuarto de píxel en partida: solo de cerca)
  if (!MICRO) {
  g.strokeStyle = rgba(c.glow, 0.35 + 0.3 * breath);
  g.lineWidth = 0.01;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = spin + (i / 8) * TAU;
    g.moveTo(Math.cos(a) * rIn, CY + Math.sin(a) * rIn);
    g.lineTo(Math.cos(a + sw) * 0.32, CY + Math.sin(a + sw) * 0.32);
  }
  g.stroke();
  }
  // anillo interior de marcas que gira al revés (un trazo)
  g.strokeStyle = rgba(c.b, 0.75);
  g.lineWidth = 0.014;
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = -spin * 1.6 + (k / 6) * TAU;
    g.moveTo(Math.cos(a) * 0.33, CY + Math.sin(a) * 0.33);
    g.arc(0, CY, 0.33, a, a + 0.32);
  }
  g.stroke();
  // ojo de IA: orbe que late con un brillo que mira alrededor
  const ex = Math.cos(t * 0.9) * 0.025;
  const ey = Math.sin(t * 1.3) * 0.02;
  const eye = dep ? '#fbbf24' : c.a;
  const eg = g.createRadialGradient(ex - 0.03, CY + ey - 0.03, 0, 0, CY, rIn);
  eg.addColorStop(0, '#ffffff');
  eg.addColorStop(0.4, eye);
  eg.addColorStop(1, '#1a2e05');
  g.fillStyle = eg;
  g.beginPath();
  g.arc(0, CY, rIn, 0, TAU);
  g.fill();
  // pupila vertical que sigue la mirada
  if (!MICRO) {
    g.fillStyle = 'rgba(5,10,3,.75)';
    g.beginPath();
    g.ellipse(ex * 1.6, CY + ey * 1.6, 0.022, 0.06 * (0.7 + 0.3 * breath), 0, 0, TAU);
    g.fill();
  }
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.25 + 0.25 * breath;
  g.drawImage(glowDot(eye), -0.17 + ex, CY - 0.17 + ey, 0.34, 0.34);
  // pulsos de mando por los conductos hacia las alas
  for (const sg of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const u = (t * (dep ? 1.8 : 0.7) + k * 0.5 + (sg > 0 ? 0.25 : 0)) % 1;
      const px = sg * (0.42 + u * 0.62);
      const py = CY - (u < 0.32 ? (u / 0.32) * 0.06 : 0.06);
      g.globalAlpha = Math.sin(u * Math.PI);
      g.drawImage(glowDot(dep ? '#fde68a' : c.glow), px - 0.06, py - 0.06, 0.12, 0.12);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// SWARM MATRIARCH · cuerpo central: el impacto raja la carcasa del reactor-turbina
// siguiendo su anillo; por la raja se ve el plasma verde que late, un álabe partido
// asoma doblado y las grietas que salen del anillo se iluminan de verde a pulsos
function wardenCore(g, x, y, i, c, t, cr) {
  const rnd = woundRnd(cr);
  // centro del reactor (0,-0.2 de la nave) en coordenadas de esta herida (escala 1.7)
  const S = MODELS.warden.dmgScale ?? 1.7;
  const cx = x + (0 - MODELS.warden.dmg[2][0]) / S;
  const cy = y + (-0.2 - MODELS.warden.dmg[2][1]) / S;
  const R = 0.45 / S; // borde del anillo de la turbina
  const a0 = Math.atan2(y - cy, x - cx);
  const span = 0.85;
  // raja en arco a lo largo del anillo (más ancha en el centro del impacto)
  const N = 10;
  const slit = [];
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const a = a0 - span + u * span * 2;
    const w = 0.06 * Math.sin(u * Math.PI) + 0.008;
    const r = R + w + (rnd() - 0.5) * 0.015;
    slit.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  for (let k = N; k >= 0; k--) {
    const u = k / N;
    const a = a0 - span + u * span * 2;
    const w = 0.06 * Math.sin(u * Math.PI) + 0.008;
    const r = R - w + (rnd() - 0.5) * 0.015;
    slit.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  // grietas que salen del anillo hacia fuera (sus quiebros, fijos)
  const cracks = [];
  for (let k = 0; k < 4; k++) {
    const a = a0 - span * 0.8 + (k / 3) * span * 1.6;
    let px = cx + Math.cos(a) * (R + 0.07);
    let py = cy + Math.sin(a) * (R + 0.07);
    const pts = [px, py];
    for (let q = 0; q < 3; q++) {
      const d = a + (rnd() - 0.5) * 0.8;
      px += Math.cos(d) * 0.05;
      py += Math.sin(d) * 0.05;
      pts.push(px, py);
    }
    cracks.push(pts);
  }
  const slitPath = (g) => {
    g.beginPath();
    for (let k = 0; k < slit.length; k += 2) g.lineTo(slit[k], slit[k + 1]);
    g.closePath();
  };
  const crackPath = (g, pts) => {
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
  };
  stamp(g, cr, 'core0', x, y, 0.4, (g) => {
    scorch(g, x, y, 0.38, 0.7);
    slitPath(g);
    g.fillStyle = '#020602';
    g.fill();
  });
  // plasma verde dentro de la raja, latiendo
  const beat = 0.55 + 0.45 * Math.sin(t * 6 + i);
  slitPath(g);
  g.save();
  g.clip();
  g.fillStyle = rad(g, x, y, 0.22, [[0, `rgba(236,252,203,${0.9 * beat})`], [0.35, rgba(c.a, 0.85)], [1, 'rgba(20,83,45,.2)']]);
  g.fillRect(x - 0.3, y - 0.3, 0.6, 0.6);
  // ondas de plasma que corren a lo largo de la raja
  for (let k = 0; k < 3; k++) {
    const u = (t * 0.8 + k / 3) % 1;
    const a = a0 - span + u * span * 2;
    g.drawImage(glowDot('#ecfccb'), cx + Math.cos(a) * R - 0.04, cy + Math.sin(a) * R - 0.04, 0.08, 0.08);
  }
  g.restore();
  // borde de la carcasa levantado (labio exterior claro, interior en sombra) y la sombra
  // de las grietas: fijos (las grietas no tocan el álabe que se mueve)
  stamp(g, cr, 'core1', x, y, 0.42, (g) => {
    g.strokeStyle = 'rgba(228,228,231,.7)';
    g.lineWidth = 0.012;
    g.beginPath();
    g.arc(cx, cy, R + 0.07, a0 - span * 0.7, a0 + span * 0.7);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.beginPath();
    g.arc(cx, cy, R - 0.07, a0 - span * 0.7, a0 + span * 0.7);
    g.stroke();
  });
  // álabe de turbina partido, doblado hacia fuera por la raja
  const ba = a0 + 0.12;
  const bx = cx + Math.cos(ba) * (R - 0.02);
  const by = cy + Math.sin(ba) * (R - 0.02);
  g.save();
  g.translate(bx, by);
  g.rotate(ba + 1.9 + Math.sin(t * 14) * 0.03);
  const bg = g.createLinearGradient(0, -0.02, 0, 0.02);
  bg.addColorStop(0, '#d4d4d8');
  bg.addColorStop(1, '#3f3f46');
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(-0.02, -0.018);
  g.lineTo(0.09, -0.028);
  g.lineTo(0.075, -0.004);
  g.lineTo(0.095, 0.012);
  g.lineTo(-0.02, 0.018);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(24,24,27,.8)';
  g.lineWidth = 0.007;
  g.stroke();
  g.restore();
  // grietas que salen del anillo hacia fuera, iluminadas de verde a pulsos
  g.lineCap = 'round';
  stamp(g, cr, 'core2', x, y, 0.42, (g) => {
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,.7)';
    g.lineWidth = 0.022;
    for (const pts of cracks) {
      crackPath(g, pts);
      g.stroke();
    }
  });
  for (let k = 0; k < 4; k++) {
    crackPath(g, cracks[k]);
    g.strokeStyle = rgba(c.a, 0.35 + 0.55 * Math.max(0, Math.sin(t * 4 - k * 0.9 + i)));
    g.lineWidth = 0.009;
    g.stroke();
  }
  leakGlow(g, c.a, x, y, 0.22 + 0.05 * beat, t, i);
}

// GOLDEN TITAN · alas: un cañonazo de refilón abre un tajo largo en el blindaje; las
// placas de oro se levantan en tiras, asoman las costillas de la estructura y por dentro
// arde una línea de combustible con lenguas de fuego que bailan

// QUANTUM VOID · abrazadera magnética rota: el bobinado de cobre quemado y abierto, un collar
// partido y el cristal emisor apagado. Lo fijo se hornea; en vivo late el cobre al rojo.
// (los arcos que saltan y el cristal que falla van sin recorte en WOUND_FX.quantum)
const QCLAMP_ROT = -0.18; // giro del toroide (la herida 0 cae justo en el centro de la abrazadera)
const QW = 1 / 1.7; // medidas del modelo → espacio de la herida
function quantumClampWound(g, x, y, i, c, t, cr) {
  stamp(g, cr, 'qClamp', x, y, 0.72 * QW, (h) => {
    h.save();
    h.translate(x, y);
    h.scale(QW, QW);
    h.rotate(QCLAMP_ROT);
    scorch(h, 0, 0, 0.34, 0.6);
    // bobinado abierto: hueco dentado con espiras quemadas y cobre fundido al borde
    h.beginPath();
    h.moveTo(-0.24, -0.02);
    h.lineTo(-0.12, -0.08);
    h.lineTo(-0.02, -0.03);
    h.lineTo(0.09, -0.1);
    h.lineTo(0.24, -0.05);
    h.lineTo(0.24, 0.08);
    h.lineTo(0.1, 0.04);
    h.lineTo(0, 0.1);
    h.lineTo(-0.13, 0.05);
    h.lineTo(-0.24, 0.09);
    h.closePath();
    h.fillStyle = '#0a0410';
    h.fill();
    h.strokeStyle = '#ea580c';
    h.lineWidth = 0.016;
    h.stroke();
    h.strokeStyle = 'rgba(69,26,3,.9)';
    h.lineWidth = 0.012;
    h.beginPath();
    for (const yy of [-0.18, -0.14, 0.16, 0.2]) {
      h.moveTo(-0.2, yy);
      h.lineTo(0.2, yy + 0.02);
    }
    h.stroke();
    // collar superior partido
    h.beginPath();
    h.moveTo(0.02, -0.33);
    h.lineTo(0.06, -0.27);
    h.lineTo(0.01, -0.22);
    h.strokeStyle = '#05010d';
    h.lineWidth = 0.024;
    h.stroke();
    // cristal emisor apagado
    h.beginPath();
    h.moveTo(0.44, 0);
    h.lineTo(0.54, -0.08);
    h.lineTo(0.68, 0);
    h.lineTo(0.54, 0.08);
    h.closePath();
    h.fillStyle = 'rgba(10,4,20,.72)';
    h.fill();
    h.restore();
  }, true);
  // cobre al rojo que late en el corte
  leakGlow(g, '#f97316', x, y, 0.1, t, i);
}

function titanWing(g, x, y, i, c, t, cr) {
  const rnd = woundRnd(cr);
  const ang = (i ? -0.5 : 0.5) + (rnd() - 0.5) * 0.3;
  const L = 0.38;
  const W = 0.12;
  // forma del tajo y de las tiras levantadas (fijas; el generador sigue el mismo orden)
  const up = [];
  const dn = [];
  for (let k = 1; k <= 6; k++) up.push(0.8 + rnd() * 0.4);
  for (let k = 5; k >= 1; k--) dn.push(0.8 + rnd() * 0.4);
  const strips = [];
  for (const sgn of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const px = (k ? 0.17 : -0.2) * (sgn > 0 ? 1 : -1) + (rnd() - 0.5) * 0.03;
      strips.push([sgn, px, 0.06 + rnd() * 0.02]);
    }
  }
  const slit = (g) => {
    g.beginPath();
    g.moveTo(-L, 0);
    for (let k = 1; k <= 6; k++) g.lineTo(-L + (k / 6) * 2 * L, -W * Math.sin((k / 6) * Math.PI) * up[k - 1]);
    for (let k = 5; k >= 1; k--) g.lineTo(-L + (k / 6) * 2 * L, W * Math.sin((k / 6) * Math.PI) * dn[5 - k]);
    g.closePath();
  };
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  // quemadura alargada, tajo y costillas de la estructura interna (fijos)
  stamp(g, cr, 'wing0', 0, 0, 0.47, (g) => {
    g.fillStyle = rad(g, 0, 0, L * 1.2, [[0, 'rgba(20,10,4,.75)'], [0.6, 'rgba(20,10,4,.35)'], [1, 'rgba(20,10,4,0)']]);
    g.save();
    g.scale(1, 0.45);
    g.fillRect(-L * 1.2, -L * 1.2, L * 2.4, L * 2.4);
    g.restore();
    slit(g);
    g.fillStyle = '#0c0605';
    g.fill();
    g.save();
    g.clip();
    for (let k = -3; k <= 3; k++) {
      const rx = k * 0.1;
      const gr = g.createLinearGradient(rx - 0.016, 0, rx + 0.016, 0);
      gr.addColorStop(0, '#a8a29e');
      gr.addColorStop(1, '#292524');
      g.fillStyle = gr;
      g.fillRect(rx - 0.016, -W, 0.032, W * 2);
    }
    g.restore();
  });
  // línea de combustible ardiendo a lo largo del tajo
  slit(g);
  g.save();
  g.clip();
  const hot = 0.55 + 0.45 * Math.sin(t * 5 + i * 2);
  g.fillStyle = `rgba(249,115,22,${0.5 + hot * 0.4})`;
  g.fillRect(-L, -0.012, L * 2, 0.024);
  g.restore();
  // lenguas de fuego que bailan
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 4; k++) {
    const fx = -L * 0.6 + k * L * 0.4;
    const fh = 0.07 + 0.05 * (0.5 + 0.5 * Math.sin(t * 11 + k * 2.3 + i));
    const fg = g.createLinearGradient(fx, 0, fx, -fh);
    fg.addColorStop(0, 'rgba(254,243,199,.95)');
    fg.addColorStop(0.5, 'rgba(249,115,22,.8)');
    fg.addColorStop(1, 'rgba(220,38,38,0)');
    g.fillStyle = fg;
    g.beginPath();
    g.moveTo(fx - 0.025, 0);
    g.quadraticCurveTo(fx + Math.sin(t * 9 + k) * 0.02, -fh * 0.6, fx + Math.sin(t * 7 + k) * 0.015, -fh);
    g.quadraticCurveTo(fx + 0.01, -fh * 0.5, fx + 0.025, 0);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  // tiras de blindaje dorado levantadas en ambos labios del tajo (fijas, sobre el fuego)
  stamp(g, cr, 'wing1', 0, 0, 0.3, (g) => {
    for (const [sgn, px, len] of strips) {
      const py = sgn * W * 0.55;
      const hw = 0.05;
      // la tira se dobla HACIA FUERA del tajo (se ve su cara interior más oscura)
      g.beginPath();
      g.moveTo(px - hw, py);
      g.lineTo(px + hw, py);
      g.quadraticCurveTo(px + hw * 1.1, py + sgn * len, px + hw * 0.3, py + sgn * len * 1.15);
      g.lineTo(px - hw * 0.5, py + sgn * len);
      g.closePath();
      const sg = g.createLinearGradient(px, py, px, py + sgn * len);
      sg.addColorStop(0, '#451a03');
      sg.addColorStop(0.55, '#b45309');
      sg.addColorStop(1, '#fde68a');
      g.fillStyle = sg;
      g.fill();
      g.strokeStyle = 'rgba(69,26,3,.8)';
      g.lineWidth = 0.008;
      g.stroke();
    }
  });
  // borde fundido del tajo
  g.strokeStyle = rgba('#fbbf24', 0.45 + 0.35 * hot);
  g.lineWidth = 0.014;
  g.beginPath();
  g.moveTo(-L, 0);
  g.lineTo(L, 0);
  g.stroke();
  g.restore();
  leakGlow(g, '#f97316', x, y, 0.2, t, i);
}

// matriz de la herida en curso (se reutiliza: sin objetos nuevos por fotograma)
const FXM = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
// Efectos de herida que SALEN de la silueta (no se recortan): energía que escapa
const WOUND_FX = {
  // Quantum: motas de luz que caen en espiral hacia la fisura y lente gravitatoria visible
  // Quantum: la herida abre una MINI SINGULARIDAD fuera del casco: disco de acreción que
  // gira (horneado: 1 imagen girada), horizonte negro con su borde de luz, anillo de lente
  // que se deforma, materia que cae en espiral y a ratos una descarga hacia el toroide.
  // Celular: 5 motas y 1 anillo de lente (PC: 8 y 2).
  quantum(g, i, c, t, M = g.getTransform()) {
    if (i === 0) {
      // abrazadera rota: arcos que saltan entre los collares por el hueco del bobinado y el
      // cristal emisor que falla a destellos (sin recorte: sobresalen de la silueta)
      // espacio de la herida: origen en el centro de la abrazadera, ×1,7
      const cs = Math.cos(QCLAMP_ROT) * QW;
      const sn = Math.sin(QCLAMP_ROT) * QW;
      const P = (lx, ly) => [lx * cs - ly * sn, lx * sn + ly * cs];
      g.globalCompositeOperation = 'lighter';
      const f = Math.floor(t * 18);
      if (Math.sin(t * 7.3) > -0.2) {
        const [ax, ay] = P(-0.1, -0.26);
        const [bx, by] = P(0.05, 0.26);
        g.globalAlpha = 0.8;
        zigzag(g, ax, ay, bx, by, '#fed7aa', 0.012, f, 5, 0.07);
      }
      if (!TOUCH_DMG && Math.sin(t * 5.1 + 1) > 0.3) {
        const [ax, ay] = P(0.12, -0.26);
        const [bx, by] = P(-0.08, 0.26);
        g.globalAlpha = 0.6;
        zigzag(g, ax, ay, bx, by, c.b, 0.009, f + 3, 4, 0.06);
      }
      // cristal que falla: destellos irregulares
      const [ex, ey] = P(0.56, 0);
      const flick = Math.sin(t * 23) * Math.sin(t * 7.7);
      if (flick > 0.35) {
        g.globalAlpha = flick;
        g.drawImage(glowDot(c.b), ex - 0.09, ey - 0.09, 0.18, 0.18);
      }
      // chispas de cobre que saltan hacia fuera
      for (let m = 0; m < (TOUCH_DMG ? 2 : 3); m++) {
        const q = (t * 1.4 + m / 3) % 1;
        const [sx, sy] = P(0.1 + q * 0.4, -0.12 + m * 0.12 + q * q * 0.25);
        g.globalAlpha = 1 - q;
        g.drawImage(glowDot('#fb923c'), sx - 0.025, sy - 0.025, 0.05, 0.05);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      return;
    }
    // la singularidad flota justo FUERA del toroide (hacia fuera de la nave), así el
    // desgarro del blindaje se sigue viendo, y un chorro de materia los une.
    // Todo lo que tiene forma fija (disco, anillo de lente, chorro, horizonte) está horneado:
    // aquí solo se colocan con su giro, escala y brillo del momento.
    const [dx, dy] = MODELS.quantum.dmg[i] ?? [1, 0];
    const dl = Math.hypot(dx, dy) || 1;
    const ox = (dx / dl) * 0.24;
    const oy = (dy / dl) * 0.2;
    const u = Math.max(16, Math.round(Math.hypot(M.a, M.b) / 8) * 8); // px por unidad
    const put = (img, x, y, rot, sx, sy, r) => {
      const cs = Math.cos(rot);
      const sn = Math.sin(rot);
      g.setTransform((M.a * cs + M.c * sn) * sx, (M.b * cs + M.d * sn) * sx, (-M.a * sn + M.c * cs) * sy, (-M.b * sn + M.d * cs) * sy, M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f);
      g.drawImage(img, -r, -r, r * 2, r * 2);
    };
    g.globalCompositeOperation = 'lighter';
    // chorro de materia del desgarro a la singularidad
    g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6 + i);
    put(qStream(c, i, ox, oy, u), 0, 0, 0, 1, 1, 0.36);
    // disco de acreción girando (aplastado en perspectiva): giro y aplastado en una matriz
    g.globalAlpha = 0.85 + 0.15 * Math.sin(t * 4 + i);
    {
      const a = -t * 1.6 - i;
      const cs = Math.cos(a) * 0.36;
      const sn = Math.sin(a) * 0.36;
      // matriz = M · trasladar(ox, oy) · escalar(1, 0,72) · girar(a)
      const a1 = cs;
      const b1 = sn * 0.72;
      const c1 = -sn;
      const d1 = cs * 0.72;
      g.setTransform(M.a * a1 + M.c * b1, M.b * a1 + M.d * b1, M.a * c1 + M.c * d1, M.b * c1 + M.d * d1, M.a * ox + M.c * oy + M.e, M.b * ox + M.d * oy + M.f);
      g.drawImage(quantumVortex(c), -1, -1, 2, 2);
    }
    // anillos de lente que se deforman (horneados: se giran y escalan)
    const lens = TOUCH_DMG ? 1 : 2;
    for (let r = 0; r < lens; r++) {
      const R = 0.24 + r * 0.09 + 0.025 * Math.sin(t * 3 + r + i);
      g.globalAlpha = 0.55 - r * 0.2;
      put(qLens(r ? c.a : c.b, u), ox, oy, t * 0.5 + r, R * 1.3, R * 0.75, 1.1);
    }
    g.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
    const motes = TOUCH_DMG ? 4 : 8;
    for (let m = 0; m < motes; m++) {
      const q = (t * 0.7 + m / motes + i * 0.2) % 1;
      const a = m * 0.9 + q * 6;
      const R = 0.46 * (1 - q);
      g.globalAlpha = Math.sin(q * Math.PI);
      g.drawImage(glowDot(m % 2 ? c.a : '#ffffff'), ox + Math.cos(a) * R - 0.035, oy + Math.sin(a) * R * 0.75 - 0.035, 0.07, 0.07);
    }
    // descarga ocasional del horizonte hacia el blindaje
    const k = (t * 0.8 + i * 0.37) % 1;
    if (k < 0.12) {
      g.globalAlpha = 1 - k / 0.12;
      const a = Math.floor(t * 0.8 + i) * 2.3;
      zigzag(g, ox, oy, ox + Math.cos(a) * 0.42, oy + Math.sin(a) * 0.3, '#f5d0fe', 0.016, Math.floor(t * 30), 5, 0.25);
    }
    // horizonte de sucesos: negro absoluto con su borde de luz (encima del disco)
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.drawImage(quantumHorizon(c), ox - 0.1, oy - 0.1, 0.2, 0.2);
  },
  // Seraph: brasas de luz que ascienden desde la fractura
  seraph(g, i, c, t) {
    g.globalCompositeOperation = 'lighter';
    for (let m = 0; m < 5; m++) {
      const u = (t * 0.55 + m / 5 + i * 0.3) % 1;
      g.globalAlpha = 1 - u;
      g.drawImage(glowDot(m % 2 ? '#fffbeb' : c.a), Math.sin(u * 6 + m) * 0.07 - 0.045, -u * 0.55 - 0.045, 0.09, 0.09);
    }
    // dos chispas de luz rosada que orbitan la herida, como si la luz quisiera volver
    for (let m = 0; m < 2; m++) {
      const a = t * 2.2 + m * Math.PI + i;
      g.globalAlpha = 0.55 + 0.35 * Math.sin(a * 2);
      g.drawImage(glowDot(c.leak), Math.cos(a) * 0.13 - 0.04, Math.sin(a) * 0.07 - 0.04, 0.08, 0.08);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Arc Tempest: un arco que salta fuera del casco de vez en cuando
  volt(g, i, c, t) {
    if ((t * 2.3 + i * 0.37) % 1 > 0.18) return;
    g.globalCompositeOperation = 'lighter';
    const a = t * 7 + i * 2;
    zigzag(g, 0, 0, Math.cos(a) * 0.45, Math.sin(a) * 0.45, c.b, 0.025, t * 60 + i, 6, 0.4);
    zigzag(g, 0, 0, Math.cos(a) * 0.45, Math.sin(a) * 0.45, '#ffffff', 0.01, t * 70 + i, 6, 0.3);
    g.globalCompositeOperation = 'source-over';
  },
};
function rad(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  return gr;
}
function wound(g, x, y, i, skin, t, style) {
  (WOUNDS[style] ?? WOUNDS.metal)(g, x, y, i, skin.colors, t, cracksFor(skin.id, i));
}

// Las heridas se pintan en una capa aparte y se RECORTAN con la silueta del modelo:
// nunca sobresalen del casco aunque caigan cerca de un borde.
const layers = baked(new Map());
// Herida que se está reparando: se desvanece en la segunda mitad de la reparación
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const healA = (k) => 1 - smooth((k - 0.4) / 0.45);
let fadeL = null;
// Celular y tableta: la capa de daños se rehace como mucho 30 veces por segundo y entre
// medias se reutiliza. Medido (CPU ×4, como un móvil): dibujar Recon sana 0,8 ms; con dos
// heridas 4,1 ms, porque esta capa se repintaba entera, se recortaba a la silueta y se
// pegaba en cada fotograma (y en pantallas de 90–120 Hz eso es casi la mitad del fotograma).
const TOUCH_DMG = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
function damageLayer(skin, M, spr, t, level, rep = null) {
  const key = `${spr.width}x${spr.height}`;
  let L = layers.get(key);
  if (!L) {
    L = canvas(spr.width, spr.height);
    if (layers.size > 6) layers.clear();
    layers.set(key, L);
  }
  if (TOUCH_DMG) {
    const sig = `${skin.id}${skin.fin ?? ''}|${level}|${rep ? `${rep.i}:${Math.round(rep.k * 20)}` : ''}`;
    if (L.sig === sig && Math.abs(t - L.t) < 1 / 30) return L;
    L.sig = sig;
    L.t = t;
  }
  const g = L.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, L.width, L.height);
  const k = L.width / (M.ext[0] * 2);
  g.setTransform(k, 0, 0, k, L.width / 2, L.height / 2);
  // Las heridas se dibujan a escala de la nave (antes quedaban diminutas y se parecían)
  const S = M.dmgScale ?? 1.7;
  for (let i = 0; i < Math.min(level, M.dmg.length); i++) {
    if (rep && i === rep.i) continue;
    g.save();
    g.translate(M.dmg[i][0], M.dmg[i][1]);
    g.scale(S, S);
    wound(g, 0, 0, i, skin, t, M.dmgStyle);
    g.restore();
  }
  // la herida en reparación va en su propia capa y se funde poco a poco (sus funciones
  // usan globalAlpha internamente: así el desvanecido no interfiere con ellas)
  if (rep && rep.i < Math.min(level, M.dmg.length)) {
    const a = healA(rep.k);
    if (a > 0.01) {
      if (!fadeL || fadeL.width !== L.width || fadeL.height !== L.height) fadeL = canvas(L.width, L.height);
      const f = fadeL.getContext('2d');
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.clearRect(0, 0, fadeL.width, fadeL.height);
      f.setTransform(k, 0, 0, k, L.width / 2, L.height / 2);
      f.translate(M.dmg[rep.i][0], M.dmg[rep.i][1]);
      f.scale(S, S);
      wound(f, 0, 0, rep.i, skin, t, M.dmgStyle);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = a;
      g.drawImage(fadeL, 0, 0);
      g.globalAlpha = 1;
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(spr, 0, 0);
  g.globalCompositeOperation = 'source-over';
  return L;
}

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

  if (!o.off) flames(g, M, c, t, thrust, dmg >= 2); // off: motores apagados (echo.js)
  rcs(g, M, c, side, t);
  // Cuerpo + daños (recortados a la silueta). Nova gira despacio: sus heridas giran con ella.
  const spr = staticSprite(skin, ppu);
  const spin = skin.motion?.idle === 'spin';
  g.save();
  if (spin) g.rotate(t * 0.25);
  M.under?.(g, c, t, boost, dmg);
  g.drawImage(spr, -M.ext[0], -M.ext[1], M.ext[0] * 2, M.ext[1] * 2);
  if (dmg) {
    g.drawImage(damageLayer(skin, M, spr, t, dmg, o.repair), -M.ext[0], -M.ext[1], M.ext[0] * 2, M.ext[1] * 2);
    const fx = WOUND_FX[M.dmgStyle];
    if (fx) {
      // cada efecto se coloca con UNA matriz (antes guardar/trasladar/escalar/restaurar:
      // 4 órdenes por herida); el estado lo devuelve el restore de más abajo
      const S = M.dmgScale ?? 1.7;
      const m0 = g.getTransform();
      for (let i = 0; i < Math.min(dmg, M.dmg.length); i++) {
        if (o.repair && i === o.repair.i && healA(o.repair.k) < 0.5) continue;
        const [wx, wy] = M.dmg[i];
        FXM.a = m0.a * S;
        FXM.b = m0.b * S;
        FXM.c = m0.c * S;
        FXM.d = m0.d * S;
        FXM.e = m0.a * wx + m0.c * wy + m0.e;
        FXM.f = m0.b * wx + m0.d * wy + m0.f;
        g.setTransform(FXM.a, FXM.b, FXM.c, FXM.d, FXM.e, FXM.f);
        fx(g, i, c, t, FXM);
      }
      g.setTransform(m0.a, m0.b, m0.c, m0.d, m0.e, m0.f);
    }
  }
  g.restore();
  LIVE[skin.model]?.(g, c, t, { boost, deployed: o.deployed, gun: o.gun, guns: o.guns, net: o.net, energy: o.energy, repair: o.repair, dmg });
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
  if (!M.noGlint && G.gfx.halo >= 1) glint(g, M, skin, t + skin.id.length, spr);
  g.restore();
  lights(g, M, c, t, dmg >= 2);
  g.restore();
}

// ═══ REPARACIÓN tras vencer a un jefe (repair.js) ═══════════════════════════════════
// k: progreso 0..1 · (wx, wy): la herida que se cierra (coordenadas del modelo)
const lerp = (a, b, u) => a + (b - a) * u;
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
  // ORBITAL RECON: llega una CÁPSULA DE SUMINISTRO con sus propulsores, se acopla junto a
  // la herida, despliega un BRAZO ROBÓTICO de dos tramos que suelda un PARCHE de lámina
  // dorada (MLI) sobre el boquete, repliega el brazo y se marcha
  recon(g, c, t, k, wx, wy) {
    const [dx, dy] = outward(wx, wy);
    const px = -dy;
    const py = dx;
    const dock = [wx + dx * 0.62 + px * 0.08, wy + dy * 0.62 - 0.12];
    const from = [wx + dx * 3.4 + px * 1.2, wy + dy * 3.4 - 1.6];
    const to = [wx + dx * 3.6 - px * 1.4, wy + dy * 3.0 - 2.2];
    const arrive = smooth(k / 0.24);
    const leave = smooth((k - 0.84) / 0.16);
    const cx = leave > 0 ? lerp(dock[0], to[0], leave * leave) : lerp(from[0], dock[0], arrive);
    const cy = leave > 0 ? lerp(dock[1], to[1], leave * leave) : lerp(from[1], dock[1], arrive);
    const moving = arrive < 1 || leave > 0;
    // la cápsula apunta a la herida (al llegar/acoplada) y hacia fuera al irse
    const face = leave > 0 ? Math.atan2(to[1] - dock[1], to[0] - dock[0]) : Math.atan2(wy - cy, wx - cx);
    const nose = [cx + Math.cos(face) * 0.19, cy + Math.sin(face) * 0.19];
    // parche dorado (debajo del brazo)
    const pk = smooth((k - 0.4) / 0.28) * (1 - smooth((k - 0.88) / 0.12));
    if (pk > 0) {
      g.save();
      g.translate(wx, wy);
      g.rotate(0.3);
      g.scale(pk, pk);
      g.beginPath();
      for (let q = 0; q < 6; q++) g.lineTo(Math.cos((q / 6) * TAU) * 0.3, Math.sin((q / 6) * TAU) * 0.26);
      g.closePath();
      const gg = g.createLinearGradient(-0.3, -0.26, 0.3, 0.26);
      gg.addColorStop(0, '#fef3c7');
      gg.addColorStop(0.45, '#fbbf24');
      gg.addColorStop(1, '#92400e');
      g.fillStyle = gg;
      g.fill();
      g.strokeStyle = 'rgba(120,53,15,.9)';
      g.lineWidth = 0.016;
      g.stroke();
      // arrugas de la lámina
      g.strokeStyle = 'rgba(255,251,235,.55)';
      g.lineWidth = 0.008;
      g.beginPath();
      g.moveTo(-0.2, -0.05);
      g.lineTo(0.05, 0.08);
      g.lineTo(0.2, -0.02);
      g.moveTo(-0.12, 0.14);
      g.lineTo(0.12, 0.16);
      g.stroke();
      // remaches de fijación
      g.fillStyle = '#78350f';
      for (let q = 0; q < 6; q++) {
        g.beginPath();
        g.arc(Math.cos((q / 6) * TAU) * 0.24, Math.sin((q / 6) * TAU) * 0.2, 0.014, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    // brazo robótico: se despliega, trabaja y se repliega
    const ext = smooth((k - 0.25) / 0.12) * (1 - smooth((k - 0.74) / 0.1));
    if (ext > 0) {
      const ex = lerp(nose[0], wx, ext);
      const ey = lerp(nose[1], wy, ext);
      const mx = (nose[0] + ex) / 2 + px * 0.14 * ext;
      const my = (nose[1] + ey) / 2 + py * 0.14 * ext - 0.06 * ext;
      g.lineCap = 'round';
      for (const [w, col] of [[0.06, '#334155'], [0.036, '#e2e8f0']]) {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(nose[0], nose[1]);
        g.lineTo(mx, my);
        g.lineTo(ex, ey);
        g.stroke();
      }
      // franja dorada de los segmentos
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 0.012;
      g.beginPath();
      g.moveTo(lerp(nose[0], mx, 0.3), lerp(nose[1], my, 0.3));
      g.lineTo(lerp(nose[0], mx, 0.7), lerp(nose[1], my, 0.7));
      g.moveTo(lerp(mx, ex, 0.3), lerp(my, ey, 0.3));
      g.lineTo(lerp(mx, ex, 0.7), lerp(my, ey, 0.7));
      g.stroke();
      for (const [jx, jy, r] of [[nose[0], nose[1], 0.035], [mx, my, 0.04]]) {
        g.fillStyle = '#475569';
        g.beginPath();
        g.arc(jx, jy, r, 0, TAU);
        g.fill();
        g.fillStyle = c.a;
        g.beginPath();
        g.arc(jx, jy, r * 0.4, 0, TAU);
        g.fill();
      }
      // pinza
      const ga = Math.atan2(ey - my, ex - mx);
      const open = 0.35 + 0.2 * Math.sin(t * 6);
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = 0.02;
      for (const sgn of [-1, 1]) {
        g.beginPath();
        g.moveTo(ex, ey);
        g.lineTo(ex + Math.cos(ga + sgn * open) * 0.07, ey + Math.sin(ga + sgn * open) * 0.07);
        g.stroke();
      }
      // soldadura mientras pega el parche
      if (ext > 0.95 && k > 0.38 && k < 0.72) weldSparks(g, wx, wy, t, '#7dd3fc');
    }
    // CÁPSULA
    g.save();
    g.translate(cx, cy);
    g.rotate(face);
    // propulsor (fuerte al moverse; impulsos de control acoplada)
    g.globalCompositeOperation = 'lighter';
    const thr = moving ? 1 : 0.25 + 0.25 * Math.max(0, Math.sin(t * 13));
    const fl = g.createLinearGradient(-0.2, 0, -0.2 - 0.32 * thr, 0);
    fl.addColorStop(0, 'rgba(255,255,255,.95)');
    fl.addColorStop(0.35, rgba(c.a, 0.8));
    fl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fl;
    g.beginPath();
    g.moveTo(-0.19, -0.04);
    g.quadraticCurveTo(-0.2 - 0.4 * thr, 0, -0.19, 0.04);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    // paneles solares plegables
    for (const sgn of [-1, 1]) {
      g.fillStyle = '#1e3a8a';
      g.fillRect(-0.1, sgn * 0.08, 0.14, sgn * 0.13);
      g.strokeStyle = '#93c5fd';
      g.lineWidth = 0.006;
      g.strokeRect(-0.1, sgn * 0.08, 0.14, sgn * 0.13);
      g.beginPath();
      g.moveTo(-0.03, sgn * 0.08);
      g.lineTo(-0.03, sgn * 0.21);
      g.stroke();
    }
    // cuerpo
    const bg = g.createLinearGradient(0, -0.08, 0, 0.08);
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(0.5, '#cbd5e1');
    bg.addColorStop(1, '#475569');
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(-0.19, -0.075);
    g.lineTo(0.1, -0.075);
    g.quadraticCurveTo(0.2, -0.06, 0.2, 0);
    g.quadraticCurveTo(0.2, 0.06, 0.1, 0.075);
    g.lineTo(-0.19, 0.075);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.7)';
    g.lineWidth = 0.01;
    g.stroke();
    // banda de lámina dorada y anillo de acople
    g.fillStyle = '#f59e0b';
    g.fillRect(-0.1, -0.075, 0.07, 0.15);
    g.fillStyle = '#0f172a';
    g.fillRect(0.17, -0.035, 0.03, 0.07);
    // baliza (parpadea verde acoplada, ámbar en vuelo)
    if (Math.sin(t * 8) > 0) {
      g.globalCompositeOperation = 'lighter';
      g.drawImage(glowDot(moving ? '#fbbf24' : '#4ade80'), -0.04 - 0.05, -0.1, 0.1, 0.1);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
    sealRing(g, wx, wy, k, c.a);
  },

  // SWARM MATRIARCH: dos drones salen de sus bahías, rodean la herida, la sueldan con haces
  // lima mientras una PLANCHA nueva se encaja y se remacha, y vuelven a acoplarse
  warden(g, c, t, k, wx, wy, i) {
    const [dx, dy] = outward(wx, wy);
    const px = -dy;
    const py = dx;
    const go = smooth(k / 0.22);
    const back = smooth((k - 0.8) / 0.2);
    const bays = wardenRepairBays(i);
    // plancha nueva (debajo de los drones)
    const pk = smooth((k - 0.36) / 0.26) * (1 - smooth((k - 0.88) / 0.12));
    if (pk > 0) {
      g.save();
      g.translate(wx + dx * 0.25 * (1 - pk), wy + dy * 0.25 * (1 - pk));
      g.globalAlpha = Math.min(1, pk * 1.4);
      const W = 0.48;
      const H = 0.36;
      const pg = g.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2);
      pg.addColorStop(0, '#d4d4d8');
      pg.addColorStop(0.5, '#71717a');
      pg.addColorStop(1, '#27272a');
      g.fillStyle = pg;
      g.fillRect(-W / 2, -H / 2, W, H);
      g.strokeStyle = c.a;
      g.lineWidth = 0.016;
      g.strokeRect(-W / 2, -H / 2, W, H);
      g.strokeStyle = 'rgba(39,39,42,.6)';
      g.lineWidth = 0.008;
      g.beginPath();
      g.moveTo(-W / 2, 0);
      g.lineTo(W / 2, 0);
      g.stroke();
      // remaches que se van poniendo uno a uno
      const nr = Math.floor(smooth((k - 0.5) / 0.25) * 8);
      g.fillStyle = '#52525b';
      for (let q = 0; q < nr; q++) {
        const rx = (q % 4) / 3 - 0.5;
        const ry = q < 4 ? -0.5 : 0.5;
        g.beginPath();
        g.arc(rx * (W - 0.08), ry * (H - 0.08), 0.014, 0, TAU);
        g.fill();
      }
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

  // PHANTOM WRAITH: un enjambre de NANOBOTS sale del casco, teje de nuevo las escamas
  // absorbentes una a una sobre la malla, y un barrido vuelve a encender el camuflaje
  phantom(g, c, t, k, wx, wy) {
    const sx = 0;
    const sy = 0.35;
    // enjambre: viaja en espiral del casco a la herida, trabaja y vuelve
    const go = smooth(k / 0.25);
    const back = smooth((k - 0.78) / 0.18);
    for (let n = 0; n < 16; n++) {
      const u = back > 0 ? 1 - back * (0.7 + (n % 4) * 0.1) : go * (0.8 + (n % 5) * 0.05);
      if (u <= 0.01) continue;
      const uu = Math.min(1, u);
      const orbit = 0.12 + (n % 3) * 0.05;
      const a = n * 2.4 + t * (3 + (n % 3));
      const x = lerp(sx, wx, uu) + Math.cos(a) * orbit * uu + Math.sin(uu * 5 + n) * 0.08 * (1 - uu);
      const y = lerp(sy, wy, uu) + Math.sin(a) * orbit * uu;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.moveTo(0.03, 0);
      g.lineTo(0, 0.018);
      g.lineTo(-0.03, 0);
      g.lineTo(0, -0.018);
      g.closePath();
      g.fill();
      g.fillStyle = rgba(c.b, 0.9);
      g.fillRect(-0.006, -0.006, 0.012, 0.012);
      g.restore();
    }
    // escamas hexagonales que se colocan una a una (de fuera hacia dentro)
    const tiles = [[0, 0], [0.1, -0.06], [-0.1, -0.06], [0.1, 0.06], [-0.1, 0.06], [0, -0.12], [0, 0.12]];
    const fade = 1 - smooth((k - 0.88) / 0.12);
    tiles.forEach(([tx, ty], i) => {
      const on = smooth((k - 0.32 - (tiles.length - 1 - i) * 0.04) / 0.08) * fade;
      if (on <= 0) return;
      g.save();
      g.translate(wx + tx * 1.6, wy + ty * 1.6);
      g.scale(on, on);
      g.beginPath();
      for (let q = 0; q < 6; q++) g.lineTo(Math.cos((q / 6) * TAU) * 0.075, Math.sin((q / 6) * TAU) * 0.075);
      g.closePath();
      g.fillStyle = i % 2 ? '#1e293b' : '#273449';
      g.fill();
      g.strokeStyle = rgba(c.b, 0.6);
      g.lineWidth = 0.008;
      g.stroke();
      g.restore();
    });
    // el camuflaje vuelve: barrido cian que cruza la zona reparada
    if (k > 0.68 && k < 0.92) {
      const u = (k - 0.68) / 0.24;
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = rgba(c.b, 0.5 * (1 - Math.abs(u * 2 - 1)));
      g.fillRect(wx - 0.35 + u * 0.7 - 0.03, wy - 0.3, 0.06, 0.6);
      g.globalCompositeOperation = 'source-over';
    }
    sealRing(g, wx, wy, k, c.b);
  },

  // AURORA PRISM: el cristal VUELVE A CRECER: facetas prismáticas brotan del borde de la
  // grieta hacia el centro hasta sellarla, con la luz descomponiéndose en arcoíris
  aurora(g, c, t, k, wx, wy) {
    const grow = smooth((k - 0.15) / 0.5);
    const fade = 1 - smooth((k - 0.9) / 0.1);
    if (grow > 0) {
      const cols = [c.a, c.b, '#a5b4fc', '#67e8f9', c.a, c.b];
      for (let f = 0; f < 6; f++) {
        const a0 = (f / 6) * TAU + 0.3;
        const a1 = a0 + TAU / 6;
        const R = 0.3;
        // cada faceta crece desde el borde hacia el centro
        const tip = lerp(R, 0, Math.min(1, grow * (1.1 - (f % 3) * 0.05)));
        g.beginPath();
        g.moveTo(wx + Math.cos(a0) * R, wy + Math.sin(a0) * R);
        g.lineTo(wx + Math.cos(a1) * R, wy + Math.sin(a1) * R);
        g.lineTo(wx + Math.cos((a0 + a1) / 2) * tip, wy + Math.sin((a0 + a1) / 2) * tip);
        g.closePath();
        g.fillStyle = rgba(cols[f], 0.75 * fade);
        g.fill();
        g.strokeStyle = rgba('#ffffff', 0.9 * fade);
        g.lineWidth = 0.01;
        g.stroke();
      }
      // arcoíris que gira dentro del cristal nuevo
      g.globalCompositeOperation = 'lighter';
      const sp = g.createLinearGradient(wx - 0.3, wy, wx + 0.3, wy);
      const sh = (t * 0.8) % 1;
      ['#f87171', '#fbbf24', '#4ade80', '#38bdf8', '#a78bfa'].forEach((col, i) => sp.addColorStop((i / 4 + sh) % 1, col));
      g.globalAlpha = 0.3 * grow * fade;
      g.fillStyle = sp;
      g.beginPath();
      g.arc(wx, wy, 0.3, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    // destellos de cristalización
    g.globalCompositeOperation = 'lighter';
    for (let m = 0; m < 6; m++) {
      const u = (t * 1.3 + m / 6) % 1;
      const a = m * 1.05;
      g.globalAlpha = Math.sin(u * Math.PI) * smooth(k / 0.2) * fade;
      g.drawImage(glowDot('#ffffff'), wx + Math.cos(a) * 0.34 * (1 - u) - 0.04, wy + Math.sin(a) * 0.34 * (1 - u) - 0.04, 0.08, 0.08);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    sealRing(g, wx, wy, k, '#ffffff');
  },

  // CHRONO BASTION: el tiempo RETROCEDE solo en la herida: aparece una esfera de reloj
  // fantasma con las manecillas girando hacia atrás, los trozos rotos vuelan de vuelta a su
  // sitio y ondas cian se contraen hasta cerrar la grieta
  chrono(g, c, t, k, wx, wy) {
    const on = smooth(k / 0.15) * (1 - smooth((k - 0.82) / 0.15));
    if (on <= 0) return sealRing(g, wx, wy, k, c.a);
    g.save();
    g.translate(wx, wy);
    g.globalAlpha = on;
    // esfera fantasma
    g.strokeStyle = rgba(c.a, 0.8);
    g.lineWidth = 0.014;
    g.beginPath();
    g.arc(0, 0, 0.34, 0, TAU);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3);
      g.lineTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34);
      g.stroke();
    }
    // manecillas hacia atrás (rápido al principio, frenando al final)
    const back = (1 - (1 - k) ** 2) * 14;
    for (const [len, sp, w] of [[0.26, 1, 0.016], [0.18, 1 / 12, 0.024]]) {
      const a = -Math.PI / 2 - back * sp * TAU;
      g.strokeStyle = '#e0f2fe';
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      g.stroke();
    }
    // flechas de retroceso alrededor
    g.strokeStyle = rgba(c.b, 0.7);
    g.lineWidth = 0.012;
    for (let i = 0; i < 3; i++) {
      const a = -t * 4 + (i / 3) * TAU;
      g.beginPath();
      g.arc(0, 0, 0.42, a, a + 0.9);
      g.stroke();
      const ax = Math.cos(a) * 0.42;
      const ay = Math.sin(a) * 0.42;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(ax + Math.cos(a + 0.9) * 0.05, ay + Math.sin(a + 0.9) * 0.05 - 0.02);
      g.stroke();
    }
    // trozos que vuelven a su sitio (explosión al revés)
    const ret = smooth((k - 0.25) / 0.45);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + 0.4;
      const R = 0.5 * (1 - ret) + 0.02;
      g.save();
      g.translate(Math.cos(a) * R, Math.sin(a) * R);
      g.rotate(a + (1 - ret) * 6);
      g.fillStyle = i % 3 ? '#a16207' : 'rgba(224,242,254,.85)';
      g.beginPath();
      g.moveTo(0.03, 0);
      g.lineTo(-0.02, 0.022);
      g.lineTo(-0.015, -0.02);
      g.closePath();
      g.fill();
      g.restore();
    }
    // ondas que se contraen
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.9 + i * 0.5) % 1;
      g.strokeStyle = rgba(c.a, 0.6 * u);
      g.lineWidth = 0.01;
      g.beginPath();
      g.arc(0, 0, 0.5 * (1 - u) + 0.04, 0, TAU);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    g.restore();
    sealRing(g, wx, wy, k, c.a);
  },

  // ARC TEMPEST: suelda su propio casco con ELECTRICIDAD: dos arcos saltan desde las
  // puntas de sus bobinas hasta la herida y van trazando un cordón de soldadura que pasa
  // del blanco al naranja y se enfría en cobre
  volt(g, c, t, k, wx, wy) {
    const arc = smooth((k - 0.08) / 0.1) * (1 - smooth((k - 0.76) / 0.08));
    if (arc > 0) {
      g.globalCompositeOperation = 'lighter';
      const f = Math.floor(t * 30);
      VOLT_TIPS.forEach(([x, y], i) => {
        if ((f + i) % 5 === 0) return; // parpadeo del arco
        g.globalAlpha = arc;
        zigzag(g, x, y, wx, wy, c.b, 0.05, f + i * 7, 9, 0.35);
        zigzag(g, x, y, wx, wy, '#ffffff', 0.016, f + i * 7, 9, 0.35);
        g.drawImage(glowDot(c.b), x - 0.12, y - 0.12, 0.24, 0.24);
      });
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      weldSparks(g, wx, wy, t, c.b, 8, 0.18);
    }
    // cordón de soldadura en zigzag que avanza sobre la grieta
    const seam = smooth((k - 0.25) / 0.45);
    const fade = 1 - smooth((k - 0.88) / 0.12);
    if (seam > 0 && fade > 0) {
      const pts = [[-0.26, -0.08], [-0.15, 0.06], [-0.05, -0.07], [0.06, 0.07], [0.16, -0.06], [0.26, 0.05]];
      const n = seam * (pts.length - 1);
      const cool = smooth((k - 0.55) / 0.3);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const [w, col] of [[0.05, 'rgba(15,10,5,.6)'], [0.032, cool > 0.5 ? '#b45309' : '#fb923c'], [0.012, rgba('#fef3c7', 1 - cool)]]) {
        g.globalAlpha = fade;
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        for (let i = 0; i <= Math.ceil(n); i++) {
          const j = Math.min(i, n);
          const a = pts[Math.floor(j)];
          const b = pts[Math.min(pts.length - 1, Math.floor(j) + 1)];
          const u = j - Math.floor(j);
          const x = wx + lerp(a[0], b[0], u);
          const y = wy + lerp(a[1], b[1], u);
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    sealRing(g, wx, wy, k, c.b);
  },

  // QUANTUM VOID: el VACÍO REABSORBE la fisura: un remolino oscuro con brazos violetas gira
  // sobre la herida, todo lo suelto cae hacia dentro, y el núcleo la cierra con un pulso
  quantum(g, c, t, k, wx, wy) {
    const on = smooth(k / 0.18) * (1 - smooth((k - 0.8) / 0.15));
    if (on > 0) {
      g.save();
      g.translate(wx, wy);
      // tentáculo de energía desde el núcleo
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = rgba(c.b, 0.5 * on);
      g.lineWidth = 0.04;
      g.beginPath();
      g.moveTo(-wx, -wy);
      g.quadraticCurveTo(-wx * 0.5 + Math.sin(t * 3) * 0.3, -wy * 0.5 - 0.3, 0, 0);
      g.stroke();
      g.strokeStyle = rgba('#ffffff', 0.5 * on);
      g.lineWidth = 0.012;
      g.stroke();
      // brazos espirales que giran hacia dentro
      for (let arm = 0; arm < 4; arm++) {
        g.strokeStyle = rgba(arm % 2 ? c.a : c.b, 0.7 * on);
        g.lineWidth = 0.02;
        g.beginPath();
        for (let s2 = 0; s2 <= 14; s2++) {
          const u = s2 / 14;
          const a = t * 5 + arm * (TAU / 4) + u * 4;
          const R = 0.42 * (1 - u) * (0.6 + 0.4 * on);
          if (s2) g.lineTo(Math.cos(a) * R, Math.sin(a) * R * 0.85);
          else g.moveTo(Math.cos(a) * R, Math.sin(a) * R * 0.85);
        }
        g.stroke();
      }
      // motas que caen al centro
      for (let m = 0; m < 10; m++) {
        const u = (t * 1.1 + m / 10) % 1;
        const a = m * 0.63 - u * 4;
        g.globalAlpha = u * on;
        g.drawImage(glowDot(m % 2 ? '#ffffff' : c.a), Math.cos(a) * 0.5 * (1 - u) - 0.03, Math.sin(a) * 0.5 * (1 - u) - 0.03, 0.06, 0.06);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      // ojo del remolino
      g.fillStyle = rad(g, 0, 0, 0.16, [[0, `rgba(0,0,0,${0.9 * on})`], [0.6, `rgba(20,0,40,${0.6 * on})`], [1, 'rgba(0,0,0,0)']]);
      g.fillRect(-0.16, -0.16, 0.32, 0.32);
      g.restore();
    }
    // pulso del núcleo al cerrarse
    if (k > 0.72 && k < 0.95) {
      const u = (k - 0.72) / 0.23;
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = rgba(c.a, 0.8 * (1 - u));
      g.lineWidth = 0.025;
      g.beginPath();
      g.ellipse(wx, wy, 0.1 + u * 0.5, (0.1 + u * 0.5) * 0.7, 0, 0, TAU);
      g.stroke();
      g.globalCompositeOperation = 'source-over';
    }
    sealRing(g, wx, wy, k, c.b);
  },

  // GOLDEN TITAN: del hangar más cercano sale un EQUIPO DE SOLDADURA (dos robots de
  // mantenimiento); sueldan con sopletes y atornillan una PLACA DE ORO nueva, y vuelven
  titan(g, c, t, k, wx, wy) {
    const hatches = [[-1.05, 0.05], [1.05, 0.05], [0, 0.72]];
    let [hx, hy] = hatches[0];
    for (const h of hatches) if (Math.hypot(h[0] - wx, h[1] - wy) < Math.hypot(hx - wx, hy - wy)) [hx, hy] = h;
    const go = smooth(k / 0.22);
    const back = smooth((k - 0.8) / 0.18);
    const plate = smooth((k - 0.36) / 0.22) * (1 - smooth((k - 0.88) / 0.12));
    // placa de oro nueva
    if (plate > 0) {
      g.save();
      g.translate(wx, wy);
      g.scale(plate, plate);
      g.beginPath();
      for (let q = 0; q < 8; q++) g.lineTo(Math.cos((q / 8) * TAU + Math.PI / 8) * 0.3, Math.sin((q / 8) * TAU + Math.PI / 8) * 0.3);
      g.closePath();
      const pg = g.createLinearGradient(-0.3, -0.3, 0.3, 0.3);
      pg.addColorStop(0, '#fef9c3');
      pg.addColorStop(0.45, '#facc15');
      pg.addColorStop(1, '#854d0e');
      g.fillStyle = pg;
      g.fill();
      g.strokeStyle = '#713f12';
      g.lineWidth = 0.014;
      g.stroke();
      // tornillos que se van apretando
      const nb = Math.floor(smooth((k - 0.5) / 0.25) * 8);
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * TAU + Math.PI / 8;
        g.fillStyle = q < nb ? '#78350f' : 'rgba(120,53,15,.25)';
        g.beginPath();
        g.arc(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0.016, 0, TAU);
        g.fill();
      }
      g.restore();
    }
    // los dos robots
    for (const sgn of [-1, 1]) {
      const tx = wx + sgn * 0.42;
      const ty = wy + 0.3;
      const u = back > 0 ? 1 - back : go;
      const x = lerp(hx, tx, u);
      const y = lerp(hy, ty, u) - Math.abs(Math.sin(u * Math.PI * 3)) * 0.06 * (u < 1 ? 1 : 0);
      const working = go >= 1 && back <= 0 && k > 0.3 && k < 0.78;
      g.save();
      g.translate(x, y);
      g.scale(sgn * 1.7, 1.7);
      // patas
      g.strokeStyle = '#57534e';
      g.lineWidth = 0.018;
      for (const lx of [-0.05, 0.05]) {
        g.beginPath();
        g.moveTo(lx, 0.02);
        g.lineTo(lx * 1.6, 0.08 + Math.sin(t * 14 + lx * 40) * 0.01 * (working ? 0 : 1));
        g.stroke();
      }
      // cuerpo de acero con tapa dorada y visor
      g.fillStyle = '#a8a29e';
      g.fillRect(-0.07, -0.05, 0.14, 0.08);
      g.fillStyle = '#facc15';
      g.fillRect(-0.07, -0.07, 0.14, 0.025);
      g.fillStyle = working ? '#fb923c' : '#38bdf8';
      g.fillRect(0.02, -0.03, 0.035, 0.018);
      // brazo con soplete hacia la herida
      g.strokeStyle = '#78716c';
      g.lineWidth = 0.016;
      g.beginPath();
      g.moveTo(-0.05, -0.01);
      g.lineTo(-0.16, -0.1);
      g.stroke();
      g.restore();
      if (working) {
        const fx = x - sgn * 0.27;
        const fy = y - 0.17;
        g.globalCompositeOperation = 'lighter';
        const fl = g.createLinearGradient(fx, fy, wx, wy);
        fl.addColorStop(0, 'rgba(255,255,255,.9)');
        fl.addColorStop(1, 'rgba(251,146,60,0)');
        g.strokeStyle = fl;
        g.lineWidth = 0.03 + 0.01 * Math.sin(t * 50);
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(lerp(fx, wx, 0.6), lerp(fy, wy, 0.6));
        g.stroke();
        g.globalCompositeOperation = 'source-over';
        weldSparks(g, lerp(fx, wx, 0.6), lerp(fy, wy, 0.6), t + sgn, '#fb923c', 6, 0.12);
      }
    }
    sealRing(g, wx, wy, k, '#facc15');
  },

  // SERAPH ASCENDANT: un PILAR DE LUZ dorada desciende sobre la fractura; plumas de luz
  // bajan girando, se posan sobre ella y la cierran, y queda un pequeño halo que se apaga
  seraph(g, c, t, k, wx, wy) {
    const pil = smooth(k / 0.2) * (1 - smooth((k - 0.78) / 0.17));
    g.globalCompositeOperation = 'lighter';
    if (pil > 0) {
      const top = wy - 2.6;
      const lg = g.createLinearGradient(0, top, 0, wy + 0.1);
      lg.addColorStop(0, 'rgba(254,243,199,0)');
      lg.addColorStop(0.7, rgba('#fef3c7', 0.35 * pil));
      lg.addColorStop(1, rgba('#ffffff', 0.7 * pil));
      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(wx - 0.08, top);
      g.lineTo(wx + 0.08, top);
      g.lineTo(wx + 0.22, wy + 0.08);
      g.lineTo(wx - 0.22, wy + 0.08);
      g.closePath();
      g.fill();
    }
    // plumas que descienden girando y se posan
    for (let f = 0; f < 7; f++) {
      const u = smooth((k - 0.12 - f * 0.05) / 0.35);
      if (u <= 0) continue;
      const settle = 1 - smooth((k - 0.82) / 0.15);
      const a = f * 0.9 + u * 5;
      const R = 0.35 * (1 - u) + 0.08;
      const x = wx + Math.cos(a) * R;
      const y = wy - (1 - u) * 1.6 + Math.sin(a) * R * 0.4;
      g.save();
      g.translate(x, y);
      g.rotate(a * 0.5 + f);
      g.globalAlpha = settle;
      const fg = g.createLinearGradient(0, -0.09, 0, 0.09);
      fg.addColorStop(0, '#fffbeb');
      fg.addColorStop(1, f % 2 ? c.a : c.b);
      g.fillStyle = fg;
      g.beginPath();
      g.moveTo(0, -0.09);
      g.quadraticCurveTo(0.045, 0, 0, 0.09);
      g.quadraticCurveTo(-0.045, 0, 0, -0.09);
      g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
    // halo que queda sobre la herida
    const halo = smooth((k - 0.6) / 0.15) * (1 - smooth((k - 0.9) / 0.1));
    if (halo > 0) {
      g.strokeStyle = rgba('#fde68a', 0.8 * halo);
      g.lineWidth = 0.02;
      g.beginPath();
      g.ellipse(wx, wy - 0.22, 0.16, 0.05, 0, 0, TAU);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    sealRing(g, wx, wy, k, '#fde68a');
  },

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
  fadeL = null;
});
