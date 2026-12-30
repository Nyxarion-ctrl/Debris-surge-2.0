// Planetas con rotación esférica real y luz por píxel.
//
//  1. planetmaps.js genera UNA vez el mapa de cada mundo (superficie, nubes, luces).
//  2. Para el tamaño en pantalla se calcula una tabla: qué punto del mapa ve cada píxel del
//     disco y cuánta luz, noche, brillo de sol y borde le tocan. Eso no cambia al girar.
//  3. Un fotograma del planeta es UNA pasada: superficie + sombra de las nubes en el suelo +
//     nubes + sombra del anillo + terminador + reflejo del sol en el mar + ciudades. Sale UNA
//     imagen (antes eran seis capas que había que pegar cada vez). Solo se rehace cuando el
//     giro avanza un punto del mapa (unas 3 veces por segundo); entre uno y otro se funden.
//
// Este módulo solo construye y dibuja planetas; dónde aparece cada uno lo deciden las escenas.
import { baked, onRebake } from '../../core/baked.js';
import { BALANCE as B } from '../../config/balance.js';
import { createNoise, ramp, smooth } from './noise.js';
import { genTexture } from './planetmaps.js';
import { texGet, texKey, texSaved, texMark } from '../../core/texcache.js';

const TAU = Math.PI * 2;

// Luz única para toda la escena: arriba-izquierda y hacia el espectador.
const L = norm3(-0.55, -0.5, 0.67);
const HV = norm3(L[0], L[1], L[2] + 1); // vector medio para el especular
const GLOW_PAD = 1.34; // tamaño del halo respecto al radio

// ─── Giro de TODOS los planetas (menú, secciones y partida) ─────────────────────────
// Misma velocidad para todos: lenta, apenas perceptible, como un planeta de verdad visto
// desde lejos. Una vuelta completa cada 5 min; las nubes algo más rápidas (vientos).
// El movimiento sale del reloj (no se acumula por fotograma): es idéntico con cualquier
// calidad gráfica o tasa de refresco y nunca da saltos.
const SPIN = 1 / 300; // vueltas por segundo de la superficie (y de las luces nocturnas)
const CLOUD_SPIN = 1 / 240; // vueltas por segundo de la capa de nubes
// Anillos: sus partículas orbitan al ritmo del planeta (~3,5 min por vuelta a media
// anchura) y, como en un anillo real, el borde interior va algo más rápido que el exterior
// (3.ª ley de Kepler: ω ∝ r^-1,5).
const RING_W = TAU / 210; // rad/s a media anchura del anillo
const ringW = (rr, inner, outer) => RING_W * (((inner + outer) / 2) / rr) ** 1.5;

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

// Lienzo en el hilo principal o en un Worker (las texturas se generan fuera del hilo principal)
const canvas = (w, h = w) => (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : new OffscreenCanvas(w, h));
const pack = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const rgbOf = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// =====================================================================================
//  Paletas de los anillos
// =====================================================================================
const PAL = {
  ringGas: ramp([[0, '#3b1272'], [0.25, '#a78bfa'], [0.5, '#fbcfe8'], [0.7, '#fde68a'], [0.88, '#c4b5fd'], [1, '#7c3aed']]),
  ringFrost: ramp([[0, '#a9dcfa'], [0.25, '#e6f6ff'], [0.5, '#d4efff'], [0.8, '#b7e3fb'], [1, '#8ccff2']]),
  ringIce: ramp([[0, '#7dd3fc'], [0.4, '#e0f2fe'], [0.7, '#bae6fd'], [1, '#38bdf8']]),
};

// =====================================================================================
//  Animaciones de superficie (se dibujan cada frame encima del planeta, baratas)
// =====================================================================================
const hash = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const glowCache = baked(new Map());
const RING_PTS = [[], [], []]; // cristales del anillo por brillo (x, y, radio)
function flushRing(ctx, alpha, col) {
  ctx.fillStyle = col;
  for (let b = 0; b < 3; b++) {
    const l = RING_PTS[b];
    if (!l.length) continue;
    ctx.globalAlpha = alpha * (0.15 + b * 0.3);
    ctx.beginPath();
    for (let i = 0; i < l.length; i += 3) {
      ctx.moveTo(l[i] + l[i + 2], l[i + 1]);
      ctx.arc(l[i], l[i + 1], l[i + 2], 0, TAU);
    }
    ctx.fill();
    l.length = 0;
  }
}
function glowDisc(col) {
  let c = glowCache.get(col);
  if (c) return c;
  c = canvas(64);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, col);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowCache.set(col, c);
  return c;
}
// Estrella de 4 puntas (destellos de hielo) y cruz de luz fina, horneadas en blanco
let SP4 = null;
function sparkle4() {
  if (SP4) return SP4;
  SP4 = canvas(64);
  const g = SP4.getContext('2d');
  const s = 32;
  g.fillStyle = '#ffffff';
  g.translate(32, 32);
  g.beginPath();
  g.moveTo(-s, 0);
  g.lineTo(0, -s * 0.12);
  g.lineTo(s, 0);
  g.lineTo(0, s * 0.12);
  g.moveTo(0, -s);
  g.lineTo(s * 0.12, 0);
  g.lineTo(0, s);
  g.lineTo(-s * 0.12, 0);
  g.fill();
  return SP4;
}
let CROSS = null;
function crossFlare() {
  if (CROSS) return CROSS;
  CROSS = canvas(64);
  const g = CROSS.getContext('2d');
  g.strokeStyle = 'rgba(240,250,255,.9)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, 32);
  g.lineTo(64, 32);
  g.moveTo(32, 0);
  g.lineTo(32, 64);
  g.stroke();
  return CROSS;
}
const clipDisc = (ctx, x, y, r) => {
  ctx.beginPath();
  ctx.arc(x, y, r * 0.995, 0, TAU);
  ctx.clip();
};
// Punto aleatorio pero estable en el disco (k = índice del evento)
function discPoint(k, seed, x, y, r, side = 0) {
  const a = hash(k * 3.1 + seed) * TAU;
  const d = Math.sqrt(hash(k * 7.7 + seed)) * 0.85;
  let px = Math.cos(a) * d;
  let py = Math.sin(a) * d;
  // side > 0: lado nocturno (abajo-derecha) · side < 0: lado iluminado (arriba-izquierda)
  if (side && (px + py) * side < 0) {
    px = -px;
    py = -py;
  }
  return [x + px * r, y + py * r];
}
// Destello breve que aparece cada `every` s en un punto distinto
function flashes(ctx, x, y, r, rt, seed, alpha, every, col, size, side, n = 1) {
  ctx.globalCompositeOperation = 'lighter';
  for (let j = 0; j < n; j++) {
    const t = rt / every + j * 0.37 + hash(seed + j);
    const k = Math.floor(t);
    const p = t - k;
    if (p > 0.22) continue;
    const [fx, fy] = discPoint(k * 13 + j, seed, x, y, r, side);
    const a = p < 0.04 ? p / 0.04 : 1 - (p - 0.04) / 0.18;
    const flick = 0.6 + 0.4 * Math.sin(rt * 90 + j);
    const s = r * size;
    ctx.globalAlpha = alpha * a * flick;
    ctx.drawImage(glowDisc(col), fx - s, fy - s, s * 2, s * 2);
  }
}
// Arco de luz horneado (cortinas de aurora, barridos de los anillos): se apaga hacia las
// puntas y los bordes. Un drawImage girado en vez de trazos de grosor y brillo planos.
//   r0: radio interior (el exterior es 1) · span: medio ángulo · rays: cortina con flecos
const arcs = baked(new Map());
function arcGlow(col, r0, span, rays = false) {
  const key = `${col}${r0}${span}${rays}`;
  let c = arcs.get(key);
  if (c) return c;
  // solo la porción que ocupa: de x0 a 1 y ±h (radio exterior = 1 = 200 px)
  const x0 = Math.max(-1, r0 * Math.cos(span) - 0.02);
  const h = Math.sin(Math.min(Math.PI / 2, span)) + 0.02;
  c = canvas(Math.ceil((1 - x0) * 200), Math.ceil(h * 400));
  const cx = c.getContext('2d');
  const img = cx.createImageData(c.width, c.height);
  const out = new Uint32Array(img.data.buffer);
  const [r, g, b] = rgbOf(col);
  for (let y = 0, i = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++, i++) {
      const px = x0 + (x + 0.5) / 200;
      const py = (y + 0.5) / 200 - h;
      const an = Math.atan2(py, px);
      const a = Math.abs(an) / span;
      const t = (Math.hypot(px, py) - r0) / (1 - r0);
      if (a >= 1 || t <= 0 || t >= 1) continue;
      const fall = rays ? smooth(0, 0.7, t) * smooth(1, 0.82, t) * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(an * 61 + Math.sin(an * 17) * 2)) * (0.6 + 0.4 * Math.sin(an * 149))) : Math.sin(t * Math.PI) ** 0.6;
      out[i] = pack(r, g, b, ((1 - a * a) ** 2 * fall * 255) | 0);
    }
  }
  cx.putImageData(img, 0, 0);
  c.x0 = x0;
  arcs.set(key, c);
  return c;
}
const drawArc = (ctx, c, R) => ctx.drawImage(c, c.x0 * R, (-c.height / 400) * R, (c.width / 200) * R, (c.height / 200) * R);
// Aurora polar: dos cortinas que ondean una sobre otra
function aurora(ctx, x, y, r, rt, alpha, mid, span, cols) {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const wob = Math.sin(rt * 0.7 + i * 1.9);
    const R = r * (0.95 - i * 0.07 + wob * 0.012);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(mid + wob * 0.07);
    ctx.globalAlpha = alpha * (0.62 + 0.24 * Math.sin(rt * 1.1 + i * 2.1));
    drawArc(ctx, arcGlow(cols[i], 0.72, span, true), R);
    ctx.restore();
  }
}
// Barrido de luz: dos reflejos opuestos que dan la vuelta al anillo (el de detrás se esconde
// tras el planeta)
function sweepRing(ctx, r, ring, a0, r0, r1, col, k, alpha) {
  const img = arcGlow(col, +(r0 / r1).toFixed(2), 0.42);
  const R = r * r1;
  for (let i = 0; i < 2; i++) {
    const a = a0 + i * Math.PI;
    const front = Math.sin(a) > 0;
    ctx.save();
    if (!front || Math.sin(a) < 0.45) {
      // lo que caiga en la mitad de atrás, tapado por el planeta
      ctx.beginPath();
      ctx.rect(-r * 3, 0, r * 6, r * 3);
      ctx.rect(-r * 3, -r * 3, r * 6, r * 3);
      ctx.moveTo(r * 0.99, 0);
      ctx.arc(0, 0, r * 0.99, 0, Math.PI, true);
      ctx.clip('evenodd');
    }
    ctx.scale(1, ring.tilt);
    ctx.rotate(a);
    ctx.globalAlpha = alpha * k * (front ? 1 : 0.55);
    drawArc(ctx, img, R);
    ctx.restore();
  }
}

// =====================================================================================
//  Tipos de planeta: atmósfera, luz, anillo, lunas y animaciones (los mapas: planetmaps.js)
// =====================================================================================
const TYPES = {
  // Planeta hogar: océanos, continentes con desiertos y montañas, casquetes, nubes con un
  // ciclón y luces de ciudades en el lado nocturno
  // Tierra: el MISMO planeta que el emblema de la pantalla de carga (index.html → src-emblem):
  // mismo ruido, mismas coordenadas y misma paleta, así los continentes, océanos, casquetes
  // y nubes son idénticos en la carga, el menú y la partida. Estilo limpio: sin auroras ni
  // ciclón dibujado; solo superficie, nubes, luces de ciudades, brillo del sol y atmósfera.
  terra: {
    atm: '#46aaff', shadow: 0.95, spec: 0.62, tilt: 0.4, dusk: 46,
    lights: { color: '#ffd27a', pulse: 0 },
  },

  // Nyx: gigante gaseoso con bandas finas y turbulentas, festones, una gran tormenta,
  // óvalos blancos y una capa de bruma alta que gira más rápido que las bandas
  gas: {
    atm: '#d8b4fe', shadow: 0.8, nightRim: 0.5, spec: 0.05, tilt: 0.2,
    ring: { inner: 1.38, outer: 2.35, tilt: 0.3, angle: -0.38, pal: 'ringGas' },
    // relámpagos dentro de las bandas
    fx(ctx, x, y, r, rt, seed, alpha) {
      clipDisc(ctx, x, y, r);
      flashes(ctx, x, y, r, rt, seed, alpha, 1.7, 'rgba(244,214,255,.95)', 0.09, 1, 3);
    },
    // destellos de hielo que recorren el anillo (partículas brillando al sol)
    ringFx(ctx, x, y, r, rt, body, alpha) {
      const { inner, outer, tilt, angle } = body.cfg.ring;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const rr = r * (inner + (outer - inner) * hash(i + 3));
        const a = rt * ringW(rr / r, inner, outer) + hash(i * 5) * TAU;
        const sy = Math.sin(a);
        if (sy < 0 && Math.abs(Math.cos(a) * rr) < r) continue; // detrás del planeta
        const tw = 0.5 + 0.5 * Math.sin(rt * 3 + i * 2.3);
        const s = r * 0.045 * (0.6 + tw);
        ctx.globalAlpha = alpha * tw * 0.9;
        ctx.drawImage(glowDisc('rgba(253,230,138,.9)'), Math.cos(a) * rr - s, sy * rr * tilt - s, s * 2, s * 2);
      }
    },
  },

  // Ignis: mundo volcánico tipo Ío. Corteza de basalto con relieve real (placas, mesetas y
  // valles sombreados), depósitos de azufre y ceniza clara, costras enfriadas alrededor de
  // la lava, una red FINA de fisuras incandescentes y pocos lagos de lava con placas de
  // costra flotando. La lava ocupa una parte pequeña del disco: de día se lee como un
  // planeta rocoso; el brillo fuerte queda para la cara nocturna (capa de luces).
  // Animación: erupciones que saltan desde el borde y columnas de ceniza que giran.
  lava: {
    atm: '#b4532a', halo: 0.55, shadow: 0.88, nightRim: 0.3, spec: 0.08, tilt: 0.15,
    lights: { color: '#fb923c', pulse: 1 },
    // erupciones: chorros de magma que saltan desde el borde y vuelven a caer
    fx(ctx, x, y, r, rt, seed, alpha) {
      ctx.globalCompositeOperation = 'lighter';
      for (let v = 0; v < 4; v++) {
        const per = 2.6 + hash(v + seed) * 1.6;
        const t = (rt / per + hash(v * 9 + seed)) % 1;
        if (t > 0.6) continue;
        const ang = hash(v * 4.3 + seed) * TAU;
        const bx = x + Math.cos(ang) * r * 0.97;
        const by = y + Math.sin(ang) * r * 0.97;
        for (let k = 0; k < 7; k++) {
          const tt = t - k * 0.025;
          if (tt < 0) continue;
          const h = Math.sin((tt / 0.6) * Math.PI) * r * (0.22 + hash(v + k) * 0.1);
          const side = (hash(v * 7 + k) - 0.5) * r * 0.12 * (tt / 0.6);
          const px = bx + Math.cos(ang) * h - Math.sin(ang) * side;
          const py = by + Math.sin(ang) * h + Math.cos(ang) * side;
          const s = r * (0.05 - k * 0.005);
          ctx.globalAlpha = alpha * (1 - k / 7) * (1 - tt / 0.6) * 0.95;
          ctx.drawImage(glowDisc(k < 2 ? 'rgba(255,237,180,.95)' : 'rgba(249,115,22,.9)'), px - s, py - s, s * 2, s * 2);
        }
      }
    },
  },

  // Glacia: luna helada tipo Europa con anillo propio. Corteza de placas de hielo azul con
  // relieve sombreado, zonas turquesa y cuencas de hielo viejo más oscuras, crestas dobles
  // (surco azul profundo con borde blanco), grietas curvas en arcos encadenados, terreno
  // caótico de bloques, casquetes polares de escarcha, depósitos cian de criovulcanismo
  // (brillan en la cara nocturna) y una bruma muy fina. Animación: destellos de cristales al sol, géiseres de hielo que brotan
  // del borde y un anillo de hielo que gira (barrido de luz, grumos brillantes y una lunita
  // pastora que pasa por delante y por detrás).
  ice: {
    atm: '#9fdcff', shadow: 0.9, nightRim: 0.35, spec: 0.45, tilt: 0.45,
    lights: { color: '#7dd3fc', pulse: 0.5 },
    // anillo de escarcha fino y tenue (tipo anillo E de Saturno): lo alimentan los géiseres.
    // Fino a propósito: el anillo grande y macizo es la seña de Nyx
    ring: { inner: 1.5, outer: 2.15, tilt: 0.3, angle: 0.34, pal: 'ringFrost', shadow: 0.55, frost: true, alpha: 0.6 },
    moons: [{ orbit: 2.55, tilt: 0.3, angle: 0.34, period: 26, size: 0.09, col: ['#f1f5f9', '#64748b'], ph: 1.2 }],
    ext: 2.65,
    fx(ctx, x, y, r, rt, seed, alpha) {
      ctx.globalCompositeOperation = 'lighter';
      // géiseres: penachos de cristales que salen del borde, suben y se dispersan
      for (let v = 0; v < 3; v++) {
        const per = 3.4 + hash(v + seed) * 1.8;
        const t = (rt / per + hash(v * 9 + seed)) % 1;
        if (t > 0.7) continue;
        const ang = -2.2 + hash(v * 4.3 + seed) * 2.6; // lado iluminado / arriba
        const bx = x + Math.cos(ang) * r * 0.98;
        const by = y + Math.sin(ang) * r * 0.98;
        for (let k = 0; k < 9; k++) {
          const tt = t - k * 0.03;
          if (tt < 0) continue;
          const h = (tt / 0.7) ** 0.6 * r * (0.32 + hash(v + k) * 0.12);
          const side = (hash(v * 7 + k) - 0.5) * r * 0.2 * (tt / 0.7);
          const px = bx + Math.cos(ang) * h - Math.sin(ang) * side;
          const py = by + Math.sin(ang) * h + Math.cos(ang) * side;
          const s = r * (0.045 + (tt / 0.7) * 0.05);
          ctx.globalAlpha = alpha * (1 - tt / 0.7) * 0.75;
          ctx.drawImage(glowDisc(k < 2 ? 'rgba(255,255,255,.95)' : 'rgba(186,230,253,.85)'), px - s, py - s, s * 2, s * 2);
        }
      }
      // destellos de cristales de hielo en el lado iluminado
      // (la estrella de 4 puntas va horneada: 1 drawImage en vez de 10 órdenes de trazo)
      const sp = sparkle4();
      for (let i = 0; i < 7; i++) {
        const tw = Math.max(0, Math.sin(rt * (1.4 + hash(i) * 1.2) + i * 2.4));
        if (tw < 0.05) continue;
        const [px, py] = discPoint(i + 40, seed, x, y, r * 0.85, -1);
        const s = r * 0.09 * tw;
        ctx.globalAlpha = alpha * tw;
        ctx.drawImage(sp, px - s, py - s, s * 2, s * 2);
      }
    },
    // anillo de escarcha vivo: un barrido de luz suave que da la vuelta, cristales que lo
    // recorren centelleando (el borde interior más rápido, 3.ª ley de Kepler) y partículas de
    // los géiseres que nacen en el borde interior y derivan hacia fuera mientras orbitan.
    // Detrás del planeta, el disco las tapa.
    ringFx(ctx, x, y, r, rt, body, alpha) {
      const { inner, outer, tilt, angle } = body.cfg.ring;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      const core = inner + (outer - inner) * 0.21;
      sweepRing(ctx, r, body.cfg.ring, rt * ringW(core, inner, outer), inner, inner + (outer - inner) * 0.44, '#e6f6ff', 0.75, alpha);
      // cristales que orbitan y centellean (más en el anillito brillante)
      for (let i = 0; i < 16; i++) {
        const h = hash(i * 2.3 + 9);
        const tt = i % 3 ? 0.1 + h * 0.25 : 0.1 + h * 0.85;
        const rr = r * (inner + (outer - inner) * tt);
        const a = rt * ringW(rr / r, inner, outer) + hash(i * 4.1) * TAU;
        const sx = Math.cos(a) * rr;
        const sa = Math.sin(a);
        if (sa < 0 && Math.abs(sx) < r) continue;
        const tw = Math.max(0, Math.sin(rt * (1.6 + hash(i) * 1.4) + i * 1.7));
        if (tw < 0.05) continue;
        const s = r * 0.032 * (0.5 + tw * 0.8);
        const al = tw * (sa < 0 ? 0.45 : 0.9);
        // celular: puntos de 1–3 px, agrupados por brillo (3 rellenos en vez de una orden cada uno)
        if (TOUCH_HOME && s < 4) RING_PTS[Math.min(2, (al * 3.3) | 0)].push(sx, sa * rr * tilt, s * 0.55);
        else {
          ctx.globalAlpha = alpha * al;
          ctx.drawImage(glowDisc('rgba(230,246,255,.95)'), sx - s, sa * rr * tilt - s, s * 2, s * 2);
        }
        // los más brillantes dan un destello en cruz
        if (tw > 0.9 && i % 4 === 0) {
          const L2 = s * 2.4 * (tw - 0.9) * 10;
          ctx.globalAlpha = alpha * (tw - 0.9) * 8 * (sa < 0 ? 0.4 : 0.8);
          ctx.drawImage(crossFlare(), sx - L2, sa * rr * tilt - L2 * 0.6, L2 * 2, L2 * 1.2);
        }
      }
      // hielo de los géiseres: nace junto al borde interior y deriva hacia fuera orbitando
      for (let i = 0; i < 10; i++) {
        const per = 16 + hash(i * 3.7) * 10;
        const ph = (rt / per + hash(i * 1.9 + 4)) % 1;
        const rr = r * (inner + 0.04 + (outer - inner - 0.08) * ph ** 0.8);
        const a = hash(i * 6.1) * TAU + rt * ringW(rr / r, inner, outer) * 1.1;
        const sx = Math.cos(a) * rr;
        const sa = Math.sin(a);
        if (sa < 0 && Math.abs(sx) < r) continue;
        const s = r * 0.022 * (1 - ph * 0.5);
        const al = Math.sin(ph * Math.PI) * (sa < 0 ? 0.35 : 0.7);
        if (TOUCH_HOME && s < 4) {
          RING_PTS[Math.min(2, (al * 3.3) | 0)].push(sx, sa * rr * tilt, s * 0.55);
          continue;
        }
        ctx.globalAlpha = alpha * al;
        ctx.drawImage(glowDisc('rgba(186,230,253,.9)'), sx - s, sa * rr * tilt - s, s * 2, s * 2);
      }
      flushRing(ctx, alpha, 'rgb(236,248,255)');
    },
  },

  // Vex: mundo tóxico con relieve. Continentes de lodo oliva y roca mostaza con sierras
  // sombreadas, manchas oscuras de líquenes, mares ácidos con profundidad (verde botella
  // en el fondo, lima en las orillas) y costras de azufre en la costa. Nubes amarillentas en
  // bandas con remolinos y un ciclón. Los mares solo resplandecen en la cara nocturna
  // (capa de luces): de día se lee como un planeta, no como una bola brillante.
  // Animación: rayos verdosos dentro de las nubes.
  toxic: {
    atm: '#8fbf45', halo: 0.55, shadow: 0.9, nightRim: 0.35, spec: 0.3, tilt: 0.25,
    lights: { color: '#bef264', pulse: 0.6 },
    // rayos verdosos dentro de las nubes tóxicas
    fx(ctx, x, y, r, rt, seed, alpha) {
      clipDisc(ctx, x, y, r);
      flashes(ctx, x, y, r, rt, seed, alpha, 1.4, 'rgba(217,249,157,.95)', 0.11, 0, 2);
    },
  },

  // Selene: luna gris con mares oscuros, cráteres grandes con rayos y muchos pequeños
  moon: {
    atm: null, shadow: 0.96, spec: 0.04, tilt: 0.1,
    // impactos de micrometeoritos: destello con onda en el lado oscuro
    fx(ctx, x, y, r, rt, seed, alpha) {
      const t = rt / 3.6;
      const k = Math.floor(t);
      const p = t - k;
      if (p > 0.3) return;
      const [px, py] = discPoint(k, seed, x, y, r * 0.8, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * (1 - p / 0.3);
      const s = r * 0.12 * (1 - p / 0.3);
      ctx.drawImage(glowDisc('rgba(255,237,213,.9)'), px - s, py - s, s * 2, s * 2);
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = r * 0.012;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.04 + (p / 0.3) * r * 0.12, 0, TAU);
      ctx.stroke();
    },
  },

  // Kora (solo en partida): desierto rojo con dunas, cañones, casquete polar y
  // tormentas de polvo que recorren el ecuador
  desert: {
    // Kora: mundo desértico rojo tipo Marte, con relieve real. Regiones oscuras de basalto
    // y llanuras de polvo claro, un gran sistema de cañones, volcanes en escudo con su
    // caldera, campos de cráteres con eyecta, dunas, un casquete polar con surcos en
    // espiral y bruma de polvo. Animación: tormentas de polvo que avanzan por el lado
    // iluminado, rayos secos dentro de ellas y Fobia, una lunita que lo orbita.
    atm: '#f5a66a', dusk: 60, shadow: 0.9, nightRim: 0.3, spec: 0.06, tilt: 0.3,
    moons: [{ orbit: 1.75, tilt: 0.28, angle: -0.3, period: 30, size: 0.13, col: ['#d6c3b0', '#5b4636'], ph: 0.8 }],
    ext: 1.9,
    fx(ctx, x, y, r, rt, seed, alpha) {
      ctx.save();
      clipDisc(ctx, x, y, r);
      // frente de tormenta de polvo que cruza el disco despacio
      ctx.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 2; k++) {
        const t = (rt * 0.018 + k * 0.5 + hash(seed + k)) % 1;
        const fx = x + (t * 2.6 - 1.3) * r;
        const fy = y + (hash(seed * 3 + k) - 0.5) * r * 0.9;
        const s = r * (0.45 + 0.15 * Math.sin(rt * 0.4 + k));
        ctx.globalAlpha = alpha * 0.35 * Math.sin(t * Math.PI);
        ctx.drawImage(glowDisc('rgba(236,170,110,.75)'), fx - s * 1.4, fy - s * 0.55, s * 2.8, s * 1.1);
      }
      flashes(ctx, x, y, r, rt, seed, alpha, 2.6, 'rgba(254,215,170,.9)', 0.07, 1, 2);
      ctx.restore();
    },
  },

  // Aurelia (solo en partida): gigante de hielo turquesa con bandas suaves, una mancha
  // oscura y un anillo fino de hielo
  icegiant: {
    atm: '#67e8f9', shadow: 0.82, nightRim: 0.4, spec: 0.035, tilt: 0.45,
    // aurora polar turquesa
    fx(ctx, x, y, r, rt, seed, alpha) {
      aurora(ctx, x, y, r, rt, alpha, -1.9, 0.75, ['#67e8f9', '#a7f3d0']);
    },
    ring: { inner: 1.5, outer: 2.05, tilt: 0.26, angle: 0.42, pal: 'ringIce', thin: true, shadow: 0.35 },
    // el anillo gira: grumos de hielo que lo recorren (se esconden tras el planeta) y
    // un brillo que barre las bandas
    ringFx(ctx, x, y, r, rt, body, alpha) {
      const { inner, outer, tilt, angle } = body.cfg.ring;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      sweepRing(ctx, r, body.cfg.ring, rt * RING_W, inner, outer, '#e0f2fe', 0.6, alpha);
      for (let i = 0; i < 16; i++) {
        const rr = r * (inner + 0.05 + (outer - inner - 0.1) * hash(i * 1.7 + 4));
        const a = rt * ringW(rr / r, inner, outer) + hash(i * 5.3) * TAU; // interior más rápido (Kepler)
        const sx = Math.cos(a) * rr;
        const sy = Math.sin(a) * rr * tilt;
        if (Math.sin(a) < 0 && Math.abs(sx) < r) continue; // detrás del planeta
        const tw = 0.55 + 0.45 * Math.sin(rt * 2.4 + i * 1.9);
        const s = r * 0.04 * (0.6 + tw * 0.7);
        const al = tw * (Math.sin(a) < 0 ? 0.55 : 0.95);
        if (TOUCH_HOME && s < 4) {
          RING_PTS[Math.min(2, (al * 3.3) | 0)].push(sx, sy, s * 0.55);
          continue;
        }
        ctx.globalAlpha = alpha * al;
        ctx.drawImage(glowDisc('rgba(186,230,253,.95)'), sx - s, sy - s, s * 2, s * 2);
      }
      flushRing(ctx, alpha, 'rgb(214,240,254)');
    },
  },

  // Zéfira (solo en partida): gigante de tormentas en tonos coral y crema. Bandas
  // anchas, un huracán enorme que gira con el planeta, relámpagos dentro de las nubes y
  // dos lunas pastoreras que lo orbitan (pasan por delante y se esconden detrás).
  tempest: {
    atm: '#fdba74', dusk: 50, shadow: 0.84, nightRim: 0.45, spec: 0.1, tilt: -0.28, ext: 2.1,
    moons: [
      { orbit: 1.62, tilt: 0.3, angle: -0.28, period: 34, size: 0.12, col: ['#f5f5f4', '#78716c'], ph: 0.4 },
      { orbit: 1.95, tilt: 0.24, angle: -0.22, period: 52, size: 0.08, col: ['#fde68a', '#92400e'], ph: 2.6 },
    ],
    fx(ctx, x, y, r, rt, seed, alpha) {
      // los relámpagos (0,1 r) nacen a ≤ 0,85 r del centro: nunca salen del disco, no hace
      // falta recortarlos
      flashes(ctx, x, y, r, rt, seed, alpha, 1.3, 'rgba(255,228,196,.95)', 0.1, 1, 3);
    },
  },
};

// Lunitas que orbitan un planeta: delante del disco se ven enteras; detrás, solo fuera de él.
// La esfera (mismo degradado de luz que antes) va horneada: 1 drawImage por luna; el recorte
// contra el planeta solo se hace cuando la luna está pasando por su borde
const moonCache = baked(new Map());
function moonSprite(col) {
  const key = col[0] + col[1];
  let c = moonCache.get(key);
  if (c) return c;
  c = canvas(64);
  const g = c.getContext('2d');
  const mr = 31;
  const gr = g.createRadialGradient(32 - mr * 0.45, 32 - mr * 0.45, mr * 0.1, 32, 32, mr);
  gr.addColorStop(0, col[0]);
  gr.addColorStop(0.65, col[1]);
  gr.addColorStop(1, '#0c0a09');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(32, 32, mr, 0, TAU);
  g.fill();
  moonCache.set(key, c);
  return c;
}
function drawMoons(ctx, moons, x, y, r, rt, alpha) {
  ctx.globalCompositeOperation = 'source-over';
  for (const m of moons) {
    const a = (rt / m.period) * TAU + m.ph;
    const ex = Math.cos(a) * r * m.orbit;
    const ey = Math.sin(a) * r * m.orbit * m.tilt;
    const ca = Math.cos(m.angle);
    const sa = Math.sin(m.angle);
    const mx = x + ex * ca - ey * sa;
    const my = y + ex * sa + ey * ca;
    const mr = r * m.size * (1 + Math.sin(a) * 0.08);
    const behind = Math.sin(a) < 0;
    const dd = Math.hypot(mx - x, my - y);
    if (behind && dd < r - mr) continue; // tapada del todo
    const s = mr * (64 / 62); // la esfera ocupa 62 de los 64 px del dibujo
    ctx.globalAlpha = alpha * (behind ? 0.85 : 1);
    if (behind && dd < r + mr) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - r * 4, y - r * 4, r * 8, r * 8);
      ctx.arc(x, y, r * 0.995, 0, TAU, true);
      ctx.clip();
      ctx.drawImage(moonSprite(m.col), mx - s, my - s, s * 2, s * 2);
      ctx.restore();
    } else ctx.drawImage(moonSprite(m.col), mx - s, my - s, s * 2, s * 2);
  }
}

// =====================================================================================
//  Catálogo de planetas. Las ESCENAS (menú y partida) deciden dónde y a qué tamaño
//  se dibujan; este módulo solo genera, guarda y pinta cuerpos celestes.
// =====================================================================================
// view: el giro (s) en que se muestra quieto (celular y tableta), elegido a mano entre 8
// vistas para enseñar lo mejor de cada diseño: continentes y océano, la tormenta naranja,
// los cráteres a la luz, los ríos de lava, las grietas del hielo, las orillas tóxicas, la
// tormenta oscura, el gran cañón y la mancha de la tempestad.
const DEFS = {
  home: { type: 'terra', seed: 7, view: 37 },
  nyx: { type: 'gas', seed: 11, view: 262 },
  selene: { type: 'moon', seed: 5, view: 225 },
  ignis: { type: 'lava', seed: 23, view: 187 },
  glacia: { type: 'ice', seed: 41, view: 75 },
  vex: { type: 'toxic', seed: 77, view: 112 },
  // Exclusivos de la partida (no aparecen en el menú)
  aurelia: { type: 'icegiant', seed: 13, view: 37 },
  kora: { type: 'desert', seed: 31, view: 225 },
  zefira: { type: 'tempest', seed: 57, view: 0 },
};

const textures = new Map(); // tipo+semilla+calidad → capas (se conservan al redimensionar)
const bodies = new Map(); // id → planeta listo para dibujar
const wanted = new Map(); // id → diámetro en px pedido por las escenas
const queue = [];

// =====================================================================================
//  Generación de texturas
// =====================================================================================
// La textura de cada planeta se genera una sola vez por partida (la calidad solo decide su
// resolución la primera vez): cambiar de calidad nunca obliga a regenerarla.
function buildTexture(type, seed, quality) {
  const key = `${type}:${seed}`;
  if (!textures.has(key)) textures.set(key, genTexture(type, seed, quality));
  return textures.get(key);
}

// ─── Generación en segundo plano ────────────────────────────────────────────────────
// Varios Workers generan las texturas en paralelo mientras la pantalla de carga sigue
// fluida. Si el navegador no puede (sin Workers de módulo u OffscreenCanvas), se generan
// aquí como antes.
let pool = null;
function workers() {
  if (pool !== null) return pool;
  pool = [];
  try {
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || !new OffscreenCanvas(1, 1).getContext('2d')) return pool;
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./texWorker.js', import.meta.url), { type: 'module' });
      w.addEventListener('message', (e) => e.data?.stored && texMark(e.data.stored)); // ya en la caché
      pool.push(w);
    }
  } catch {
    pool = [];
  }
  return pool;
}
const pending = new Map(); // clave → promesa de textura
// persist: el planeta hogar se guarda entre visitas (core/texcache.js): la segunda vez la
// pantalla de carga no espera a generarlo
function requestTexture(type, seed, quality, slot, persist = false) {
  const key = `${type}:${seed}`;
  if (textures.has(key)) return Promise.resolve(textures.get(key));
  if (pending.has(key)) return pending.get(key);
  const store = persist ? texKey(type, seed, quality) : null;
  const p = (store && texSaved(store) ? texGet(store) : Promise.resolve(null)).then((hit) => hit ?? fromWorkers(key, type, seed, quality, slot, store));
  const done = p.then((out) => {
    pending.delete(key);
    if (out) textures.set(key, out);
    return out; // null → se generará en el hilo principal al montar el planeta
  });
  pending.set(key, done);
  return done;
}
function fromWorkers(key, type, seed, quality, slot, store) {
  const list = workers();
  return !list.length
    ? Promise.resolve(null)
    : new Promise((res) => {
        const w = list[slot % list.length];
        const onMsg = (e) => {
          if (e.data?.key !== key) return;
          w.removeEventListener('message', onMsg);
          res(e.data.out ?? null);
        };
        w.addEventListener('message', onMsg);
        w.addEventListener('error', () => res(null), { once: true });
        w.postMessage({ key, type, seed, quality, store });
      });
}
// Cierra los Workers cuando ya no hacen falta (tras la carga)
// (cada uno se cierra solo al terminar de guardar en la caché entre visitas, si guardaba algo)
function closeWorkers() {
  if (!pool?.length || pending.size) return;
  for (const w of pool) w.postMessage({ close: true });
  pool = null;
}

// =====================================================================================
//  Esfera: la tabla de cada píxel del disco para un tamaño S (px)
// =====================================================================================
const blank = (S) => {
  const c = canvas(S);
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  return { c, g, img, out: new Uint32Array(img.data.buffer) };
};
function buildSphere(body, S) {
  const { cfg, tex } = body;
  body.compKey = ''; // el compuesto se rehace con la nueva esfera
  const R = S / 2;
  const max = Math.ceil(Math.PI * (R + 1) ** 2) + S * 4;
  const idx = new Int32Array(max);
  const col = new Int32Array(max); // columna del mapa × 256
  const row = new Int32Array(max); // principio de la fila de arriba
  const low = new Uint8Array(max); // cuánto toca de la de abajo
  const lit = new Uint8Array(max); // luz del sol 0..255
  const dusk = new Uint8Array(max); // franja cálida del amanecer
  const night = new Uint8Array(max);
  const sun = new Uint8Array(max); // reflejo del sol (donde la superficie brille)
  const cov = new Uint8Array(max); // borde suave del disco
  const ct = Math.cos(cfg.tilt);
  const st = Math.sin(cfg.tilt);
  // plano del anillo: su sombra sobre el planeta
  const ring = cfg.ring;
  let rn = null;
  if (ring) {
    const q = -Math.sqrt(1 - ring.tilt * ring.tilt);
    rn = [-q * Math.sin(ring.angle), q * Math.cos(ring.angle), ring.tilt];
  }
  const rl = rn && rn[0] * L[0] + rn[1] * L[1] + rn[2] * L[2];
  let n = 0;
  for (let y = 0; y < S; y++) {
    const y0 = (y + 0.5 - R) / R;
    for (let x = 0; x < S; x++) {
      const x0 = (x + 0.5 - R) / R;
      const d = Math.sqrt(x0 * x0 + y0 * y0);
      const c = (1 - d) * R + 0.5;
      if (c <= 0) continue;
      const q = d > 0.9995 ? 0.9995 / d : 1; // los del filo miran al último punto visible
      const nx = x0 * q;
      const ny = y0 * q;
      const nz = Math.sqrt(1 - nx * nx - ny * ny);
      // inclinación del eje: se gira la normal antes de pasar a longitud y latitud
      const ty = nx * st + ny * ct;
      idx[n] = y * S + x;
      col[n] = ((Math.atan2(nx * ct - ny * st, nz) / TAU + 0.5) * tex.w - 0.5) * 256;
      const v = Math.min(tex.h - 1.01, Math.max(0, (Math.asin(ty) / Math.PI + 0.5) * tex.h - 0.5));
      row[n] = (v | 0) * tex.w;
      low[n] = (v - (v | 0)) * 256;
      const lam = nx * L[0] + ny * L[1] + nz * L[2];
      let day = 1 - Math.min(0.985, (1 - smooth(-0.16, 0.6, lam)) * cfg.shadow + (1 - nz) ** 2 * 0.2);
      if (ring) {
        const t = -(rn[0] * nx + rn[1] * ny + rn[2] * nz) / rl;
        if (t > 0) {
          const rr = (Math.hypot(nx + L[0] * t, ny + L[1] * t, nz + L[2] * t) - ring.inner) / (ring.outer - ring.inner);
          day *= 1 - (ring.frost ? 0.2 * smooth(0, 0.25, rr) * smooth(0.7, 0.3, rr) : 0.55 * smooth(0, 0.08, rr) * smooth(1, 0.9, rr)) * (1 - 0.8 * smooth(0.05, 0, Math.abs(rr - 0.62)));
        }
      }
      lit[n] = day * 255;
      dusk[n] = cfg.dusk ? smooth(-0.2, 0.06, lam) * smooth(0.42, 0.1, lam) * 255 : 0;
      night[n] = (1 - smooth(-0.12, 0.36, lam)) * 255;
      const hl = Math.max(0, nx * HV[0] + ny * HV[1] + nz * HV[2]);
      sun[n] = Math.min(1, (hl ** 60 + hl ** 9 * 0.2) * cfg.spec) * 255;
      cov[n] = Math.min(1, c) * 255;
      n++;
    }
  }
  body.S = S;
  body.lut = { idx, row, col, low, lit, dusk, night, sun, cov, n };
  // ¿Se nota el salto de un punto del mapa? Si es menor que un píxel no hace falta fundir dos
  // fotogramas (mitad de trabajo en el hilo principal)
  body.interp = (S * Math.PI) / tex.w > 1.15;
  body.glowC = buildGlow(cfg, S);
  // El anillo se dibuja escalado: se reutiliza si ya existe uno de resolución parecida
  const ringNeed = ring ? Math.min(900, Math.round(S * ring.outer)) : 0;
  body.ringC = !ring ? null : body.ringC && body.ringC.width >= ringNeed * 0.8 ? body.ringC : buildRing(cfg, S, body.seed);
  // dos fotogramas (punto k del giro y el siguiente); glow: luces que laten, aparte
  const frame = () => ({ ...blank(S), glow: lightPulse(body) && tex.lights ? blank(S) : null, off: -1 });
  body.a = frame();
  body.b = null;
  body.frac = 0;
  body.newFrame = frame;
}

// Brillo de borde (dispersión atmosférica) y halo exterior. Se dibuja con 'lighter'.
function buildGlow(cfg, S) {
  const G = Math.round(S * GLOW_PAD);
  const { c, g, img, out } = blank(G);
  if (!cfg.atm) return c;
  const R = S / 2;
  const C = G / 2;
  const [r, gg, b] = rgbOf(cfg.atm);
  const nr = cfg.nightRim ?? 0;
  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      const nx = (x + 0.5 - C) / R;
      const ny = (y + 0.5 - C) / R;
      const dist = Math.sqrt(nx * nx + ny * ny);
      if (dist >= GLOW_PAD) continue;
      let a = 0;
      const k = Math.min(1, Math.max(0, (1 - dist) * R + 0.5)); // dentro ↔ fuera, sin escalón
      if (k > 0) {
        const nz = Math.sqrt(Math.max(0, 1 - dist * dist));
        const day = smooth(-0.35, 0.6, nx * L[0] + ny * L[1] + nz * L[2]);
        a = ((1 - nz) ** 3 * 0.8 + (1 - nz) ** 1.3 * 0.12) * (day + (1 - day) * nr) * k;
      }
      if (k < 1) {
        const day = smooth(-0.7, 0.5, (nx * L[0] + ny * L[1]) / dist);
        a += (1 - Math.max(0, dist - 1) / (GLOW_PAD - 1)) ** 2.4 * 0.55 * (cfg.halo ?? 1) * Math.max(day, nr * 0.5) * (1 - k);
      }
      if (a > 0.003) out[y * G + x] = pack(r, gg, b, (Math.min(1, a) * 255) | 0);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// Anillo plano con bandas, huecos (división tipo Cassini) y sombra del planeta.
function buildRing(cfg, S, seed) {
  const { inner, outer, tilt, angle } = cfg.ring;
  const RS = Math.min(900, Math.round(S * outer));
  const c = canvas(RS);
  const g = c.getContext('2d');
  const img = g.createImageData(RS, RS);
  const d = new Uint32Array(img.data.buffer);
  const N = createNoise(seed + 99);
  const C = RS / 2;
  const unit = C / outer; // px por radio de planeta
  // Dirección de la sombra (opuesta a la luz) llevada al plano del anillo
  // Sombra del planeta sobre el anillo con un rayo real hacia la luz (en 3D): la luz viene
  // de arriba-izquierda y hacia el espectador, así que la sombra cae en la parte trasera del
  // anillo, con borde suave. (Antes era una franja recta en el lado frontal.)
  const ca = Math.cos(-angle);
  const sa = Math.sin(-angle);
  const lx = L[0] * ca - L[1] * sa;
  const ly = L[0] * sa + L[1] * ca;
  const lz = L[2];
  const depth = Math.sqrt(1 - tilt * tilt);
  for (let y = 0; y < RS; y++) {
    for (let x = 0; x < RS; x++) {
      const px = (x + 0.5 - C) / unit;
      const py = (y + 0.5 - C) / unit;
      const rho = Math.hypot(px, py);
      if (rho < inner || rho > outer) continue;
      const t = (rho - inner) / (outer - inner);
      // Bandas a tres escalas (anillos y anillitos finos) + división de Cassini
      const band = N.noise3(t * 46, 0.5, 0.5) * 0.5 + N.noise3(t * 11, 3.5, 0.5) * 0.3 + N.noise3(t * 140, 7.5, 0.5) * 0.2;
      const gap = 1 - smooth(0.035, 0, Math.abs(t - 0.62)) * 0.9;
      const lets = cfg.ring.thin ? 0.7 + 0.3 * Math.sin(t * 24) : 1;
      let a = (0.3 + 0.7 * smooth(0.25, 0.6, band)) * smooth(0, 0.06, t) * smooth(1, 0.9, t) * gap * 0.88 * lets;
      if (cfg.ring.frost) {
        // escarcha: anillito brillante junto al borde interior (donde llega el hielo de los
        // géiseres) + banda difusa que se desvanece hacia fuera, con anillitos muy finos
        const core = smooth(0.06, 0.18, t) * smooth(0.4, 0.24, t);
        const diff = smooth(0, 0.12, t) * (1 - t) ** 1.3;
        const fine = 0.6 + 0.4 * N.noise3(t * 120, 7.5, 0.5);
        a = (core * 0.72 + diff * 0.5) * fine * (0.85 + 0.15 * band);
      }
      a *= cfg.ring.alpha ?? 1;
      // punto del anillo en 3D (py > 0 = mitad delantera, más cerca del espectador)
      const X = px;
      const Y = py * tilt;
      const Z = py * depth;
      const s0 = -(X * lx + Y * ly + Z * lz); // avance del rayo hasta el punto más cercano al planeta
      if (s0 > 0) {
        const dist = Math.sqrt(Math.max(0, X * X + Y * Y + Z * Z - s0 * s0));
        a *= 1 - (cfg.ring.shadow ?? 0.8) * smooth(1.08, 0.9, dist) * smooth(0, 0.25, s0);
      }
      // cara iluminada un poco más brillante hacia la luz, la opuesta más apagada
      a *= 0.82 + 0.18 * smooth(-2.4, 2.4, px * lx + py * ly);
      if (a < 0.01) continue;
      const col = PAL[cfg.ring.pal ?? 'ringGas'][(t * 255) | 0];
      d[y * RS + x] = ((((a * 255) | 0) << 24) | (col & 0xffffff)) >>> 0;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

// =====================================================================================
//  Un fotograma del planeta: todas sus capas en una pasada
// =====================================================================================
const SHADE = 7; // altura de las nubes: cuánto se separa su sombra (puntos del mapa de 1024)
function shoot(body, f, k) {
  const { surface, clouds, lights, w: W } = body.tex;
  const { idx, row, col, low, lit, dusk, night, sun, cov, n } = body.lut;
  const out = f.out;
  const glow = f.glow?.out;
  const cs = k * (CLOUD_SPIN / SPIN) + W * 0.3; // las nubes van algo más rápidas que el suelo
  const cOff = ((cs - Math.floor(cs / W) * W) * 256) | 0;
  const off = ((((k % W) + W) % W) << 8) + (W << 8); // en 1/256 de punto, siempre positivo
  const sh = (SHADE * W) / 1024;
  const shX = Math.round(sh);
  const shV = Math.round(sh * 0.8) * W;
  const warm = body.cfg.dusk ?? 0; // color del sol rasante (solo mundos con aire claro)
  for (let i = 0; i < n; i++) {
    // superficie, leída entre cuatro puntos del mapa
    const u = col[i] + off;
    const fx = u & 255;
    let x0 = u >> 8;
    while (x0 >= W) x0 -= W;
    const x1 = x0 + 1 === W ? 0 : x0 + 1;
    const fy = low[i];
    const r0 = row[i];
    const r1 = r0 + W;
    const w3 = (fx * fy) >> 8;
    const w1 = fx - w3;
    const w2 = fy - w3;
    const w0 = 256 - fx - w2;
    let p = surface[r0 + x0];
    let q = surface[r0 + x1];
    let s = surface[r1 + x0];
    let t = surface[r1 + x1];
    let r = ((p & 255) * w0 + (q & 255) * w1 + (s & 255) * w2 + (t & 255) * w3) >> 8;
    let g = (((p >> 8) & 255) * w0 + ((q >> 8) & 255) * w1 + ((s >> 8) & 255) * w2 + ((t >> 8) & 255) * w3) >> 8;
    let b = (((p >> 16) & 255) * w0 + ((q >> 16) & 255) * w1 + ((s >> 16) & 255) * w2 + ((t >> 16) & 255) * w3) >> 8;
    let gl = (((p >>> 24) * w0 + (q >>> 24) * w1 + (s >>> 24) * w2 + (t >>> 24) * w3) * sun[i]) >> 16;
    let veil = 0;
    if (clouds) {
      let c = col[i] + 128 + cOff;
      const cf = c & 255;
      c >>= 8;
      if (c >= W) c -= W;
      const c1 = c + 1 === W ? 0 : c + 1;
      p = clouds[r0 + c];
      q = clouds[r0 + c1];
      s = clouds[r1 + c];
      t = clouds[r1 + c1];
      const z3 = (cf * fy) >> 8;
      const z1 = cf - z3;
      const z2 = fy - z3;
      veil = ((p >>> 24) * (256 - cf - z2) + (q >>> 24) * z1 + (s >>> 24) * z2 + (t >>> 24) * z3) >> 8;
      // sombra: la nube que queda hacia el sol
      let cx = c - shX;
      if (cx < 0) cx += W;
      const cy = r0 > shV ? r0 - shV : 0;
      const dim = 256 - (((clouds[cy + cx] >>> 24) * 140) >> 8);
      r = (r * dim) >> 8;
      g = (g * dim) >> 8;
      b = (b * dim) >> 8;
      r += (((p & 255) - r) * veil) >> 8;
      g += ((((p >> 8) & 255) - g) * veil) >> 8;
      b += ((((p >> 16) & 255) - b) * veil) >> 8;
      gl = (gl * (255 - veil)) >> 8;
    }
    const l = lit[i];
    const e = dusk[i];
    // terminador: el sol rasante tiñe de cálido y enfría la sombra
    r = (r * l * (256 + ((e * warm) >> 8))) >> 16;
    g = (g * l) >> 8;
    b = (b * l * (256 - ((e * warm) >> 9))) >> 16;
    r += gl + 2;
    g += ((gl * 244) >> 8) + 3;
    b += ((gl * 224) >> 8) + 9 - (l >> 5);
    if (lights) {
      const m = lights[r0 + x0];
      const m1 = lights[r1 + x1];
      const a0 = m >>> 24;
      const a1 = m1 >>> 24;
      if (glow) glow[idx[i]] = 0;
      if (a0 | a1 && night[i]) {
        const dimm = (night[i] * (256 - ((veil * 180) >> 8)) * cov[i]) >> 16;
        const ma = (((a0 * (256 - fx) + a1 * fx) >> 8) * dimm) >> 8;
        const src = a0 >= a1 ? m : m1;
        if (glow) glow[idx[i]] = ((ma << 24) | (src & 0xffffff)) >>> 0;
        else {
          r += ((src & 255) * ma) >> 8;
          g += (((src >> 8) & 255) * ma) >> 8;
          b += (((src >> 16) & 255) * ma) >> 8;
        }
      }
    }
    out[idx[i]] = ((cov[i] << 24) | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r)) >>> 0;
  }
  f.g.putImageData(f.img, 0, 0);
  if (glow) f.glow.g.putImageData(f.glow.img, 0, 0);
  f.off = k;
}

// Giro: a = punto k, b = el siguiente; se funden según la fracción. Sin hilo de planetas, como
// mucho un fotograma nuevo por fotograma de juego entre todos los planetas.
let spent = -1;
function refresh(body, rt, frozen) {
  const pos = (frozen ? (DEFS[body.id]?.view ?? 0) : rt) * SPIN * body.tex.w;
  const k = Math.floor(pos);
  body.frac = 0;
  if (frozen || !body.interp) {
    if (body.a.off !== k && (body.a.off < 0 || frozen || spent !== rt)) {
      spent = rt;
      shoot(body, body.a, k);
    }
    return;
  }
  body.b ??= body.newFrame();
  if (body.a.off !== k || body.b.off !== k + 1) {
    if (spent === rt && body.a.off >= 0) return; // sin turno: se queda quieto un instante
    spent = rt;
    if (body.b.off === k) [body.a, body.b] = [body.b, body.a];
    else if (body.a.off !== k) shoot(body, body.a, k);
    shoot(body, body.b, k + 1);
  }
  body.frac = pos - k;
}

// =====================================================================================
//  Dibujo de un planeta en (x, y) con radio r (en las unidades de la transformación actual)
// =====================================================================================
function drawRing(ctx, body, x, y, r, front) {
  const { outer, tilt, angle } = body.cfg.ring;
  const R = r * outer;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, tilt);
  ctx.beginPath();
  if (front) ctx.rect(-R, 0, R * 2, R);
  else ctx.rect(-R, -R, R * 2, R);
  ctx.clip();
  ctx.drawImage(body.ringC, -R, -R, R * 2, R * 2);
  ctx.restore();
}

// Con transparencia, el planeta se compone primero opaco en un lienzo propio y luego se
// dibuja con su alpha. Dibujar sus capas una sobre otra ya transparentes hacía que la
// opacidad oscilara con el giro (el "parpadeo" de los planetas en la partida).
// SIEMPRE se compone en su lienzo (también opaco): así cada planeta cuesta UN drawImage por
// fotograma en vez de 6-9 capas del tamaño del disco (superficie, nubes, sombra, luces,
// brillo, anillo…). En móviles esa superposición era lo que más pesaba en la GPU.
// El compuesto se rehace a ~20 Hz, escalonado entre planetas para no coincidir en el mismo
// fotograma (la rotación es lentísima: no se nota).
let compFrame = 0;
let compRt = -1;
function drawBody(ctx, body, x, y, r, alpha, rt, frozen = false) {
  if (rt !== compRt) {
    compRt = rt;
    compFrame++;
  }
  if (RW) {
    drawBodyAsync(ctx, body, x, y, r, alpha, rt, frozen);
    return;
  }
  // El compuesto se pinta en píxeles reales: la escala sale de la transformación actual
  // (el planeta hogar se dibuja en unidades de mundo; los del fondo, en píxeles)
  const m = ctx.getTransform();
  const px = Math.hypot(m.a, m.b) || 1;
  const rp = r * px;
  const ext = rp * Math.max(GLOW_PAD, body.cfg.ring?.outer ?? 0, body.cfg.ext ?? 0);
  const size = Math.ceil(ext * 2) + 4;
  let C = body.comp;
  if (!C || C.width < size || C.width > size * 1.6) {
    C = body.comp = canvas(Math.ceil(size * 1.15));
    body.compKey = '';
  }
  // El lienzo compuesto solo se rehace cuando cambia: congelado (calidad baja) se pinta una
  // vez; girando, a ~20 Hz (la rotación de fondo es lentísima: no se nota y ahorra 2/3)
  const key = `${size}:${Math.round(rp * 4)}:${frozen ? 1 : 0}`;
  body.phase ??= [...body.id].reduce((h, c) => h + c.charCodeAt(0), 0) % 3;
  if (frozen) {
    // quieto: capas fijas compuestas una vez (base, luces que laten, anillo delantero)
    const parts = (body.stillC ??= {});
    if (body.compKey !== key || parts.size !== C.width) {
      parts.size = C.width;
      for (const pt of ['base', 'lights', 'front']) {
        const need = pt === 'base' || (pt === 'lights' ? body.a.glow : body.ringC);
        if (!need) {
          parts[pt] = null;
          continue;
        }
        const P = pt === 'base' ? C : parts[pt]?.width === C.width ? parts[pt] : canvas(C.width);
        const g = P.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, P.width, P.height);
        drawBodyRaw(g, body, size / 2, size / 2, rp, 1, rt, true, pt);
        parts[pt] = P;
      }
      body.compKey = key;
    }
    drawStill(ctx, body, x, y, r, alpha, rt, size / px, size, parts.base, parts.lights, parts.front, frozen === true);
    return;
  }
  const reuse = body.compKey === key && (compFrame + body.phase) % 3 !== 0;
  if (!reuse) {
    const g = C.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, size);
    drawBodyRaw(g, body, size / 2, size / 2, rp, 1, rt, frozen);
    body.compKey = key;
  }
  const S = size / px;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(C, 0, 0, size, size, x - S / 2, y - S / 2, S, S);
  ctx.globalAlpha = 1;
}

// part (planeta QUIETO): las capas fijas se componen UNA vez y lo animado se dibuja vivo
// encima (liveFx), en el orden de siempre:
//   'base'   anillo trasero, superficie, nubes, sombra, luces sin pulso y halo
//   'lights' luces de ciudad/lava que laten (su pulso se aplica al pegarlas)
//   'front'  mitad delantera del anillo
// sin part: el planeta entero girando (PC), como siempre.
function drawBodyRaw(ctx, body, x, y, r, alpha, rt, frozen = false, part = null) {
  const d = r * 2;
  const { a, b, frac } = part === 'front' ? body : (refresh(body, rt, frozen), body);
  ctx.globalAlpha = alpha;
  if (part === 'front') {
    if (body.ringC) drawRing(ctx, body, x, y, r, true);
    ctx.globalAlpha = 1;
    return;
  }
  // el lienzo llega vacío: planeta, el siguiente fundido encima sin tocar el borde, y detrás
  // la mitad trasera del anillo
  if (part !== 'lights') {
    ctx.drawImage(a.c, x - r, y - r, d, d);
    if (frac > 0.01) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = alpha * frac;
      ctx.drawImage(b.c, x - r, y - r, d, d);
      ctx.globalAlpha = alpha;
    }
    if (body.ringC) {
      ctx.globalCompositeOperation = 'destination-over';
      drawRing(ctx, body, x, y, r, false);
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  if (a.glow && part !== 'base') {
    const k = part ? alpha : alpha * lightK(body, rt);
    ctx.globalAlpha = k * (1 - frac);
    ctx.drawImage(a.glow.c, x - r, y - r, d, d);
    if (frac > 0.01) {
      ctx.globalAlpha = k * frac;
      ctx.drawImage(b.glow.c, x - r, y - r, d, d);
    }
    ctx.globalAlpha = alpha;
  }
  if (part !== 'lights') {
    const gr = r * GLOW_PAD;
    ctx.drawImage(body.glowC, x - gr, y - gr, gr * 2, gr * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (!part) liveFx(ctx, body, x, y, r, alpha, rt, () => body.ringC && drawRing(ctx, body, x, y, r, true));
  ctx.globalAlpha = 1;
}
const lightPulse = (body) => !!body.cfg.lights?.pulse;
const lightK = (body, rt) => {
  const p = body.cfg.lights?.pulse;
  return p ? 0.72 + 0.28 * p * Math.sin(rt * 0.9 + body.seed) : 1;
};
// Lo que se mueve en cada planeta: su animación propia (erupciones, rayos, auroras,
// destellos…), las lunas en su órbita, la mitad delantera del anillo y sus motas
function liveFx(ctx, body, x, y, r, alpha, rt, front, dead = false) {
  // dead: fondo quieto del todo (animaciones de fondo apagadas o calidad Ligera sin hilo):
  // lunas y motas en su vista fija y sin rayos ni erupciones, como antes
  if (dead) rt = DEFS[body.id]?.view ?? 20;
  if (body.cfg.fx && !dead) {
    ctx.save();
    body.cfg.fx(ctx, x, y, r, rt, body.seed, alpha);
    ctx.restore();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'source-over';
  }
  if (body.cfg.moons) drawMoons(ctx, body.cfg.moons, x, y, r, rt, alpha); // solo toca alpha y mezcla
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'source-over';
  front();
  if (body.cfg.ringFx) {
    ctx.save();
    body.cfg.ringFx(ctx, x, y, r, rt, body, alpha);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
// Pega las capas fijas ya compuestas (S: lado en unidades del lienzo) y anima lo demás
// (src: lado en píxeles del compuesto dentro de cada imagen; S: lado en el lienzo de destino)
function drawStill(ctx, body, x, y, r, alpha, rt, S, src, base, lights, front, dead) {
  if (dead) rt = DEFS[body.id]?.view ?? 20;
  const a = Math.min(1, alpha);
  const x0 = x - S / 2;
  const y0 = y - S / 2;
  ctx.globalAlpha = a;
  ctx.drawImage(base, 0, 0, src, src, x0, y0, S, S);
  if (lights) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * lightK(body, rt);
    ctx.drawImage(lights, 0, 0, src, src, x0, y0, S, S);
    ctx.globalCompositeOperation = 'source-over';
  }
  liveFx(ctx, body, x, y, r, a, rt, () => front && ctx.drawImage(front, 0, 0, src, src, x0, y0, S, S), dead);
}

// =====================================================================================
//  API
// =====================================================================================
function makeBody(id, S, quality) {
  const def = DEFS[id];
  const body = bodies.get(id) ?? { id, ...def, cfg: TYPES[def.type] };
  body.tex = buildTexture(def.type, def.seed, quality);
  body.quality = quality;
  buildSphere(body, S);
  bodies.set(id, body);
}

const capFor = (G, home) => (G.quality === 'low' ? (home ? 360 : 240) : home ? 600 : 400);

// Cada escena pide los planetas que usa con el diámetro máximo (px de dispositivo).
export function wantPlanet(id, diameter) {
  wanted.set(id, Math.max(wanted.get(id) ?? 0, diameter));
}

// Construye lo pedido: lo que aún no existe se genera al momento (primera carga);
// los que ya existen y cambian de tamaño se reconstruyen de a uno por frame (tickPlanets).
export function buildPlanets(G) {
  queue.length = 0;
  for (const [id, d] of wanted) {
    const S = Math.min(capFor(G, id === 'home'), Math.max(24, Math.round(d)));
    // En el arranque (G.lazyPlanets) todo va a la cola: la pantalla de carga la vacía
    // por partes con drainPlanets, sin congelar la animación
    // Si el planeta ya existe (cambio de resolución), se sigue dibujando el actual y el nuevo
    // tamaño se monta en la cola, uno por fotograma: antes el hogar se rehacía en el acto
    // (tabla de proyección + halo de cientos de miles de píxeles) y daba un tirón
    if (!G.lazyPlanets && !bodies.has(id)) {
      if (renderWorker()) queue.push({ id, S });
      else makeBody(id, S, G.quality);
    } else if (bodies.get(id)?.S !== S) queue.push({ id, S });
  }
  wanted.clear();
}

// ¿Ya se puede dibujar este planeta? (el arranque espera solo al planeta hogar; el resto
// de los planetas del fondo terminan de montarse mientras se ve la pantalla de inicio)
export function planetReady(id, maxMs = 6000) {
  const t0 = performance.now();
  return new Promise((res) => {
    const chk = () => {
      const b = bodies.get(id);
      if (b?.lut || b?.remote || performance.now() - t0 > maxMs) res();
      else setTimeout(chk, 40);
    };
    chk();
  });
}

// Arranque: genera la cola de planetas cediendo un frame entre textura y esfera
export async function drainPlanets(G, onProgress) {
  queue.sort((a, b) => (b.id === 'home') - (a.id === 'home')); // la carga solo espera a la Tierra: va primera
  const total = queue.length || 1;
  let done = 0;
  const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  // Todas las texturas se piden a la vez a los Workers; mientras tanto el hilo principal
  // solo monta cada esfera cuando su textura llega
  const jobs = queue.map(({ id }, i) => requestTexture(DEFS[id].type, DEFS[id].seed, G.quality, i, id === 'home'));
  let k = 0;
  if (renderWorker()) {
    // Hilo de planetas: recibe cada textura y monta la esfera allí (el principal no espera)
    const all = queue.splice(0).map(async ({ id, S }, i) => {
      const tex = await jobs[i];
      await remoteBuild(id, S, G.quality, tex);
      onProgress?.(++done / total);
    });
    await Promise.all(all);
    textures.clear(); // las texturas viven en el hilo de planetas
    closeWorkers();
    return;
  }
  while (queue.length) {
    const { id, S } = queue.shift();
    const def = DEFS[id];
    const body = bodies.get(id) ?? { id, ...def, cfg: TYPES[def.type] };
    await jobs[k++];
    body.tex = buildTexture(def.type, def.seed, G.quality);
    await frame();
    buildSphere(body, S);
    bodies.set(id, body);
    onProgress?.(++done / total);
    await frame();
  }
  closeWorkers();
}

export function tickPlanets(G) {
  if (!queue.length) return;
  const { id, S } = queue.shift();
  // con hilo de planetas, se reconstruye allí sin pausar el juego (sigue el dibujo anterior)
  if (RW) remoteBuild(id, S, G.quality, null);
  else makeBody(id, S, G.quality);
}

// =====================================================================================
//  HILO DE PLANETAS (planetWorker.js)
//  Componer cada planeta (giro de la esfera texel a texel, nubes, sombra, luces, halo,
//  anillos, lunas y sus animaciones) es lo que más ocupaba al hilo principal en celulares.
//  Ahora se hace en otro núcleo del procesador con OffscreenCanvas y llega como una imagen
//  lista (ImageBitmap): el hilo principal solo la pega. Mismo código de dibujo, mismo
//  aspecto, mismo ritmo de ~20 Hz por planeta; si el navegador no lo admite, todo sigue
//  como antes en el hilo principal.
// =====================================================================================
let RW = null;
let rwTried = false;
const builds = new Map(); // id → resolver de la construcción pedida
function renderWorker() {
  if (rwTried) return RW;
  rwTried = true;
  try {
    if (typeof document === 'undefined' || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
    const oc = new OffscreenCanvas(1, 1);
    if (!oc.getContext('2d') || typeof oc.transferToImageBitmap !== 'function') return null;
    if (/[?&]pw=0\b/.test(location.search)) return null;
    RW = new Worker(new URL('./planetWorker.js', import.meta.url), { type: 'module' });
    RW.onmessage = onRemote;
    RW.onerror = () => fallback();
  } catch {
    RW = null;
  }
  return RW;
}
function onRemote(e) {
  const m = e.data;
  if (m.t === 'built') {
    const body = bodies.get(m.id) ?? { id: m.id, ...DEFS[m.id], cfg: TYPES[DEFS[m.id].type] };
    body.remote = true;
    body.S = m.S;
    body.quality = builds.get(m.id)?.quality ?? body.quality;
    bodies.set(m.id, body);
    builds.get(m.id)?.res();
    builds.delete(m.id);
  } else if (m.t === 'frames') {
    for (const f of m.list) gotFrame(f);
  } else if (m.t === 'error') fallback();
}
function gotFrame(m) {
  const body = bodies.get(m.id);
  if (!body?.rs) {
    m.bmp?.close();
    return;
  }
  const s = body.rs;
  if (m.part) {
    // capa de un planeta quieto
    const st = s.still;
    if (!m.bmp || !st || m.gen !== s.gen) {
      m.bmp?.close();
      return;
    }
    st[m.part]?.close();
    st[m.part] = m.bmp;
    if (m.part === 'base') {
      st.size = m.size;
      st.rp = m.rp;
    }
    return;
  }
  s.busy = false;
  if (!m.bmp || m.gen !== s.gen) {
    m.bmp?.close(); // pedido viejo (cambió el tamaño mientras se pintaba) o planeta sin montar
    return;
  }
  s.bmp?.close();
  s.bmp = m.bmp;
  s.size = m.size;
  s.rp = m.rp;
}
// Los pedidos de un fotograma viajan juntos en UN mensaje (y vuelven juntos)
const outbox = [];
function request(job) {
  if (!outbox.length) queueMicrotask(flushOutbox);
  outbox.push(job);
}
function flushOutbox() {
  if (!RW || !outbox.length) {
    outbox.length = 0;
    return;
  }
  RW.postMessage({ t: 'draw', list: outbox.splice(0) });
}
function remoteBuild(id, S, quality, tex) {
  return new Promise((res) => {
    if (!RW) {
      // el hilo falló: se monta aquí, como antes
      makeBody(id, S, quality);
      res();
      return;
    }
    builds.set(id, { res, S, quality });
    const bufs = tex ? Object.values(tex).filter((v) => v?.buffer).map((v) => v.buffer) : [];
    // la textura se TRANSFIERE (sin copia): aquí deja de ser válida, se olvida
    if (tex) textures.delete(`${DEFS[id].type}:${DEFS[id].seed}`);
    RW.postMessage({ t: 'build', id, S, quality, tex }, bufs);
  });
}
// Si el hilo falla, se vuelve al dibujo en el hilo principal (como antes)
function fallback() {
  if (!RW) return;
  try {
    RW.terminate();
  } catch {
    // ya cerrado
  }
  RW = null;
  for (const body of bodies.values()) {
    if (!body.remote) continue;
    body.remote = false;
    body.rs?.bmp?.close();
    for (const pt of ['base', 'lights', 'front']) body.rs?.still?.[pt]?.close();
    body.rs = null;
    if (!builds.has(body.id)) makeBody(body.id, body.S || body.S0, body.quality ?? 'high');
  }
  for (const [id, b] of builds) {
    makeBody(id, b.S || b.S0, b.quality);
    b.res();
  }
  builds.clear();
}
// Dibujo con el hilo: pide un compuesto nuevo al ritmo de siempre y pega el último recibido
// (escalado si el tamaño cambió). Cada planeta tiene a lo sumo un pedido en curso.
function drawBodyAsync(ctx, body, x, y, r, alpha, rt, frozen) {
  const m = ctx.getTransform();
  const px = Math.hypot(m.a, m.b) || 1;
  const rp = r * px;
  const ext = rp * Math.max(GLOW_PAD, body.cfg.ring?.outer ?? 0, body.cfg.ext ?? 0);
  const size = Math.ceil(ext * 2) + 4;
  const key = `${size}:${Math.round(rp * 4)}:${frozen ? 1 : 0}`;
  body.phase ??= [...body.id].reduce((h, c) => h + c.charCodeAt(0), 0) % 3;
  const s = (body.rs ??= { bmp: null, busy: false, key: '', gen: 0, size: 0, rp: 1 });
  const fresh = s.key !== key;
  if (fresh) {
    s.key = key;
    s.gen++;
    s.busy = false; // lo que llegue del tamaño anterior se descarta
  }
  // Ritmo del compuesto: uno de cada 2 fotogramas (~30 por segundo) en PC, celular y tablet;
  // en Ligera, uno de cada 3. El planeta gira 1,2° por segundo: a 30 Hz cada paso es 0,04°,
  // menos de una décima de píxel en un planeta de 250 px, así que se ve igual de continuo.
  // Pedirlo en cada fotograma subía a la GPU una imagen nueva por planeta y fotograma
  // (en PC, 12,6 M píxeles/s en Alta y 30 M en Ultra). Todos los planetas del fotograma
  // viajan en un solo mensaje.
  if (frozen) {
    // quieto: el hilo compone UNA vez las capas fijas (base, luces que laten, anillo
    // delantero) y aquí se anima lo demás en cada fotograma (liveFx): rayos, erupciones,
    // auroras, lunas y motas del anillo siguen vivos sin repintar el planeta entero
    const st = (s.still ??= { gen: -1, base: null, lights: null, front: null, size: 0, rp: 1 });
    if (st.gen !== s.gen) {
      st.gen = s.gen;
      for (const pt of ['base', 'lights', 'front']) {
        if (pt === 'base' || (pt === 'lights' ? lightPulse(body) : body.cfg.ring)) request({ id: body.id, size, rp, rt, frozen: true, gen: s.gen, part: pt });
        else {
          st[pt]?.close();
          st[pt] = null;
        }
      }
    }
    if (!st.base) return;
    drawStill(ctx, body, x, y, r, alpha, rt, (st.size * (rp / st.rp)) / px, st.size, st.base, st.lights, st.front, frozen === true);
    return;
  }
  const every = body.quality === 'low' ? 3 : 2;
  if (!s.busy && (fresh || compFrame % every === 0)) {
    s.busy = true;
    request({ id: body.id, size, rp, rt, frozen, gen: s.gen });
  }
  if (!s.bmp) return;
  const k = rp / s.rp; // el último compuesto puede ser de otro tamaño: se ajusta
  const S = (s.size * k) / px;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(s.bmp, x - S / 2, y - S / 2, S, S);
  ctx.globalAlpha = 1;
}

// ─── Lado del hilo (lo usa planetWorker.js) ───────────────────────────────────────
// ¿Los planetas se componen en otro hilo? (entonces pueden girar también en calidad Ligera)
export const planetsOffThread = () => !!RW;

export function workerBuild(id, S, quality, tex) {
  const def = DEFS[id];
  const key = `${def.type}:${def.seed}`;
  if (tex) textures.set(key, tex);
  makeBody(id, S, quality);
  const body = bodies.get(id);
  body.quality = quality;
  // en el hilo siempre se funden dos fotogramas (giro continuo también en los chicos)
  body.interp = true;
}
export function workerDraw({ id, size, rp, rt, frozen, part = null }) {
  const body = bodies.get(id);
  if (!body?.lut) return null;
  let C = body.comp;
  if (!C) C = body.comp = canvas(size);
  if (C.width !== size || C.height !== size) {
    C.width = size;
    C.height = size;
  }
  const g = C.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, size, size);
  // En el hilo cada planeta tiene su propio presupuesto de repintado: aquí no frena a nadie.
  // (Compartido entre todos los planetas del lote, algunos se quedaban quietos un instante
  // y el giro se veía a tirones)
  spent = -1;
  drawBodyRaw(g, body, size / 2, size / 2, rp, 1, rt, frozen, part);
  return C.transferToImageBitmap();
}

// Dibuja un planeta en (x, y) con radio r en las unidades de la transformación actual.
// frozen: false = gira (PC) · 'still' = sin girar pero con sus animaciones vivas (táctil)
//         · true = fondo quieto del todo (animaciones de fondo apagadas / Ligera sin hilo)
export function drawPlanetBody(ctx, id, x, y, r, alpha, rt, frozen = false) {
  const body = bodies.get(id);
  if ((body?.lut || body?.remote) && r > 0 && alpha > 0.01) drawBody(ctx, body, x, y, r, alpha, rt, frozen);
}

// Planeta hogar en coordenadas de mundo (la transformación de cámara ya está aplicada).
// En celular y tableta, quieto durante la partida (como todos los planetas en táctil),
// mostrando su mejor vista (DEFS.view): repintarlo en movimiento ocupaba el hilo de
// planetas y la GPU del móvil todo el tiempo. Quieto no cuesta nada ni parpadea. En PC gira.
const TOUCH_HOME = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export function drawHomePlanet(ctx, G, rt) {
  drawPlanetBody(ctx, 'home', 0, 0, G.planetR ?? B.geo.planetR, 1, rt, TOUCH_HOME && 'still');
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  SP4 = CROSS = null;
  // las esferas se vuelven a montar de una en una (tickPlanets); hasta entonces siguen las de antes
  for (const b of bodies.values()) {
    b.S0 = b.S || b.S0;
  b.S = 0;
    b.comp = null;
    b.compKey = '';
  }
  RW?.postMessage({ t: 'rebake' }); // el hilo de planetas tiene sus propias imágenes
});
