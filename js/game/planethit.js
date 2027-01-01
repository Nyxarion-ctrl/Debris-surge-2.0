// IMPACTOS SOBRE EL PLANETA — la reacción del planeta cuando algo lo alcanza de verdad.
//
// Se dispara solo con la colisión real (eventos 'impact' y 'burn' de orbital.js, uno por
// pieza): la aproximación (trayectoria y aviso) es cosa de hazardmarks.js.
// Todo se dibuja en el PUNTO DE CONTACTO, visto de canto: el suelo se aleja en perspectiva
// (recortado al disco del planeta) y lo que sale despedido sube según la normal del punto.
//   suelo      luz del fuego sobre el terreno · onda aplastada que corre por la superficie
//   atmósfera  la onda corre por el borde del planeta hacia los dos lados
//   columna    destello · chorros en parábola que vuelven a caer · fuego que se apaga en humo ·
//              cascotes · brasas que suben
//   huella     cráter con grietas encendidas que se enfría y queda unos segundos
// Cada peligro golpea a su manera (LOOK): los 8 meteoros, los 4 especiales, los 8 tóxicos, el
// casco y el núcleo tienen su columna y su huella; lo que solo se quema deja una estela corta.
// Los tóxicos y los especiales aguantan un instante en el suelo (el aviso de hazardfx.js) y su
// columna sale justo cuando sueltan lo suyo (wait).
//
// El impacto entero —suelo, onda, columna, fuego y humo— se hornea en una tira de dibujos la primera
// vez que se ve y después es UNA imagen por fotograma, en PC (a más resolución) y en celular.
import { baked } from '../core/baked.js';
import { on } from '../core/events.js';
import { burst, prepBurst } from './particles.js';
import { prep } from '../core/prep.js';
import { order, studioUp } from './studio.js';
import { glowDot } from './sprites.js';
import { TAU } from './physics.js';
import { rgba, mix } from './color.js';
import { puff, rnd } from './art/blasts.js';

const HITS = []; // impactos activos (se liberan al terminar)
const SCARS = []; // huellas en la superficie
const MAX = 10;
let G = null;

// hot/core/deep: fuego (medio, corazón, apagándose) · smoke: humo · dur: s · wait: s hasta que sale
// jets: chorros (tri: en tres haces) · up: altura · fire/fog: cuánto fuego y humo
// lay: reparto del humo (column · low: a ras de suelo · cone: tres soplidos · mush: hongo) · puffs: cuántos
// chip/shape: cascotes (rock · plate · spike · gem) y cuántos (chips) · drops: goterones · swarm: enjambre
// dots/dot/dotS: motas que suben · dome: cúpula · arc: rayos · rad: pulsos de radiación · beam: columna de luz
// twin: dos golpes seguidos · scar: color de la huella · mark: tipo de huella (MARKS)
const ROCK = { hot: '#fb923c', core: '#fff7ed', deep: '#b91c1c', smoke: '#6b625c', chip: '#3a332e', shape: 'rock', chips: 9, jets: 11, up: 1, fire: 1, fog: 0.75, lay: 'column', puffs: 9, dots: 11, dotS: 1, dur: 1.5, scar: '#fb923c', mark: 'crater' };
const LAVA = { ...ROCK, hot: '#f97316', core: '#fef3c7', smoke: '#4a3b34', chip: '#fdba74', jets: 15, up: 1.15, fire: 1.35, dur: 1.7, scar: '#f97316' };
const ICE = { ...ROCK, hot: '#7dd3fc', core: '#ffffff', deep: '#38bdf8', smoke: '#cfe4f2', chip: '#f0f9ff', shape: 'gem', jets: 13, up: 1.25, fire: 0.5, fog: 0.9, dur: 1.8, scar: '#bae6fd', mark: 'frost' };
const METAL = { ...ROCK, hot: '#fcd34d', core: '#ffffff', deep: '#f97316', smoke: '#64748b', chip: '#cbd5e1', jets: 20, up: 1.35, fire: 0.65, fog: 0.5, dur: 1.4, scar: '#fcd34d' };
const RED = { ...ROCK, smoke: '#8f5647', chip: '#d8a48c', chips: 12, fog: 0.95, mark: 'split' };
const TOX = { ...ROCK, hot: '#a3e635', core: '#f7fee7', deep: '#3f6212', smoke: '#65752f', jets: 0, fire: 0, chips: 0, dots: 0, dur: 1.8, wait: 0.36 };
const LOOK = {
  meteor: ROCK,
  h_magma: LAVA,
  h_bolide: { ...LAVA, hot: '#fb923c', smoke: '#5a5048', jets: 19, up: 1.3, puffs: 12, dur: 1.9, twice: true },
  h_comet: ICE,
  h_iron: METAL,
  // palasita: metal y una lluvia de cristales de olivino que brillan
  h_pallasite: { ...METAL, hot: '#fde68a', smoke: '#6b6a4a', chip: '#e4f08a', shape: 'gem', chips: 16, jets: 12, mark: 'gems', scar: '#d9e06a' },
  // carbonáceo: poca llama y una nube de hollín
  h_carbon: { ...ROCK, core: '#fed7aa', deep: '#431407', smoke: '#2b2624', chip: '#1c1917', jets: 5, fire: 0.4, fog: 1.2, puffs: 14, up: 1.15, dot: '#a8a29e', dots: 16, dur: 2, mark: 'soot' },
  h_binary: { ...ROCK, twin: 0.2 },
  h_volatile: { ...LAVA, hot: '#ef4444', core: '#fee2e2', deep: '#7f1d1d', chip: '#575258', scar: '#ef4444', wait: 0.36 },
  h_shrapnel: { ...METAL, chip: '#f1f5f9', shape: 'spike', chips: 14, mark: 'spikes', wait: 0.28 },
  h_splitter: { ...RED, jets: 15, tri: true, wait: 0.28 },
  h_chunk: { ...RED, jets: 7, up: 0.85, chips: 6, mark: 'crater' },
  h_energy: { ...ICE, hot: '#22d3ee', core: '#ecfeff', deep: '#0891b2', smoke: '#475569', fog: 0.5, up: 1.1, dur: 1.4, scar: '#22d3ee', mark: 'crater', arc: true, wait: 0.28 },
  toxic: TOX,
  // bolsa biológica: nube de esporas a ras de suelo; deja moho
  t_biobag: { ...TOX, hot: '#c4cf86', smoke: '#8a9a3c', fog: 1.1, lay: 'low', puffs: 12, dot: '#ecfccb', dots: 30, dotS: 1.25, dur: 2.2, scar: '#c4cf66', mark: 'moss' },
  // bombona: tres soplidos de gas a presión
  t_canister: { ...TOX, hot: '#e2e8f0', core: '#ffffff', deep: '#94a3b8', smoke: '#e3e8dc', fog: 1, lay: 'cone', puffs: 15, jets: 12, chips: 7, chip: '#a8b08a', shape: 'plate', up: 1.35, dur: 1.4, scar: '#e2e8f0', mark: 'spray' },
  // bidón: salpicadura de ácido y charco que burbujea
  t_drum: { ...TOX, smoke: '#75863a', fog: 0.65, drops: 20, drop: '#d2fa2a', chips: 5, chip: '#3f3f46', shape: 'plate', dots: 9, scar: '#a3e635', mark: 'pool' },
  // nanitos: enjambre que se abre, gira y se deshace; graba un circuito en el suelo
  t_nano: { ...TOX, hot: '#bef264', smoke: '#8b8780', fog: 0.5, lay: 'low', swarm: 44, drop: '#e7e5e4', dur: 2, scar: '#bef264', mark: 'grid' },
  // refrigerante: niebla helada que se derrama por el suelo y agujas de hielo
  t_coolant: { ...ICE, deep: '#7dd3fc', smoke: '#dcecf8', fire: 0.2, fog: 1.1, lay: 'low', puffs: 13, jets: 8, shape: 'spike', chips: 12, dot: '#ffffff', dots: 14, dur: 2.1, wait: 0.36 },
  // lodo: pegotes pesados que caen cerca, sin fuego
  t_sludge: { ...TOX, hot: '#c3d62e', smoke: '#6a7418', fog: 0.3, lay: 'low', drops: 15, drop: '#98a81e', dropS: 1.9, up: 0.72, scar: '#84a332', mark: 'goo' },
  // RTG: brasa radiactiva con pulsos
  t_rtg: { ...TOX, hot: '#f59e0b', core: '#fef3c7', deep: '#9a3412', smoke: '#6b4a24', fire: 0.6, fog: 0.6, jets: 9, chips: 7, chip: '#57534e', shape: 'plate', dots: 10, rad: 3, scar: '#f59e0b', mark: 'rad' },
  // barra de combustible: columna azul (Cherenkov) y varillas partidas
  t_rod: { ...TOX, hot: '#38bdf8', core: '#e0f2fe', deep: '#0369a1', smoke: '#3c6e7a', fire: 0.35, fog: 0.5, jets: 6, chips: 10, chip: '#cbd5e1', shape: 'spike', beam: true, rad: 1, dots: 12, scar: '#38bdf8', mark: 'rods' },
  // casco: chapas que vuelan, metal al rojo y restos clavados en el suelo
  hulk: { ...METAL, hot: '#fb923c', core: '#fff1e0', deep: '#c2410c', smoke: '#596072', chip: '#a78bfa', shape: 'plate', chips: 15, jets: 18, up: 1.2, fire: 1.1, fog: 0.95, puffs: 12, dur: 1.9, scar: '#fb923c', mark: 'wreck' },
  // núcleo: cúpula de choque, columna de luz y hongo; el suelo queda vitrificado
  unstable: { ...LAVA, hot: '#fb7185', core: '#fff1f2', deep: '#9f1239', smoke: '#5d4650', chip: '#facc15', shape: 'plate', jets: 12, fire: 0.95, fog: 1, lay: 'mush', puffs: 15, dur: 2.2, scar: '#fb7185', mark: 'glass', dome: true, beam: true, dot: '#fda4af' },
  burn: { ...ROCK, hot: '#fdba74', core: '#ffffff', jets: 4, up: 0.8, fire: 0, fog: 0, chips: 0, dots: 0, dur: 0.6, scar: null },
};
for (const [k, L] of Object.entries(LOOK)) L.id ??= k; // (clave de las tiras y huellas horneadas)

// ─── Azar fijo ───────────────────────────────────────────────────────────────────────
// Cada receta tiene su reparto y además se refleja al azar
const casts = new Map();
function castOf(L, v) {
  let c = casts.get(L);
  if (!c) casts.set(L, (c = []));
  if (c[v]) return c[v];
  const r = rnd(991 + v * 7919);
  const n = L.jets;
  // humo: dónde nace y hasta dónde llega cada bocanada
  const LAY = {
    column: (i) => [(r() - 0.5) * (i < 4 ? 0.16 : 0.5), (i < 4 ? 0.22 + i * 0.13 : 0.06 + r() * 0.16) * L.up, i === 3 ? 0.07 : 0],
    low: (i) => [((i + r()) / L.puffs - 0.5) * 1.15, 0.05 + r() * 0.2 * (1 - Math.abs((i + 0.5) / L.puffs - 0.5)), 0.02],
    cone: (i) => { const a = ((i % 3) - 1) * 0.62 + (r() - 0.5) * 0.16; const d = (0.16 + ((i / 3) | 0) * 0.16) * L.up; return [Math.sin(a) * d, Math.cos(a) * d, -0.06 + ((i / 3) | 0) * 0.022]; },
    mush: (i) => (i < 6 ? [(r() - 0.5) * 0.09, 0.08 + i * 0.09, -0.03] : [((i - 6) / (L.puffs - 7) - 0.5) * 0.66, 0.66 + Math.sin(((i - 6) / (L.puffs - 7)) * Math.PI) * 0.16, 0.05]),
  }[L.lay];
  const some = (k, fn) => Array.from({ length: k ?? 0 }, (_, i) => fn(i));
  c[v] = {
    // abanico: los del centro suben más, los de los lados salen rasantes
    jets: some(n, (i) => {
      const a = L.tri ? ((i % 3) - 1) * 0.85 + (r() - 0.5) * 0.24 : ((i + r() * 0.8) / n - 0.5) * 2.3;
      return { a, v: (0.75 + r() * 0.65) * L.up * (1.15 - Math.abs(a) * 0.35), l: 0.55 + r() * 0.45, w: r() < 0.35 };
    }),
    chips: some(L.chips, () => ({ a: (r() - 0.5) * 2.1, v: (0.5 + r() * 0.75) * L.up, s: (0.014 + r() * 0.02) * (L.shape === 'plate' ? 1.35 : 1), q: r() * TAU, w: (r() - 0.5) * 16 })),
    puffs: some(L.fire || L.fog ? L.puffs : 0, (i) => {
      const [x, y, big] = LAY(i);
      return { x, y, d: r() * 0.09 + (L.lay === 'cone' ? 0 : 0.02), s: 0.125 + r() * 0.075 + big, q: r() * TAU, w: (r() - 0.5) * 1.4 };
    }),
    dots: some(L.dots, () => ({ x: (r() - 0.5) * (L.lay === 'low' ? 1.2 : 0.7), y: (0.3 + r() * 0.6) * (L.lay === 'low' ? 0.65 : 1), s: (0.006 + r() * 0.008) * L.dotS, d: r() * 0.35, w: r() * TAU })),
    drops: some(L.drops, (i) => { const a = ((i + r() * 0.8) / L.drops - 0.5) * 2.2; return { a, v: (0.6 + r() * 0.7) * L.up * (1.1 - Math.abs(a) * 0.25), s: (0.014 + r() * 0.02) * (L.dropS ?? 1), l: 0.9 + r() * 0.5 }; }),
    swarm: some(L.swarm, () => ({ q: r() * TAU, w: 2.2 + r() * 2.6, R: 0.1 + r() * 0.42, h: 0.12 + r() * 0.4, s: 0.008 + r() * 0.009 })),
  };
  return c[v];
}

// ─── El impacto, en su propio espacio ─────────────────────────────────────────────────
// Origen: punto de contacto. −y: hacia fuera (normal). Unidad: radio del planeta × tamaño, así
// que el planeta es un disco de radio Rd con centro en (0, Rd). C: reparto (castOf)
const GRAV = 1.7;
const jx = (j, t) => Math.sin(j.a) * j.v * t;
const jy = (j, t) => -(Math.cos(j.a) * j.v * t - GRAV * 0.5 * t * t);
// lum: brillo del destello (en vivo se suma sobre el planeta: algo menos que en la tira)
// cascotes: cuatro vértices (ángulo, radio)
const CUT = {
  rock: [0, 1.25, 1.97, 0.8, 3.14, 1.25, 5.11, 0.8],
  plate: [0.35, 1.2, 2.79, 1.2, 3.6, 1.15, 5.83, 1.25],
  spike: [0, 2.3, 1.57, 0.36, 3.14, 1.2, 4.71, 0.36],
  gem: [0, 1.7, 1.57, 0.66, 3.14, 1.35, 4.71, 0.66],
};
function blast(g, L, C, Rd, t, lum = 1) {
  const D = L.dur;
  const k = Math.min(1, t / D);
  const inside = (x, y) => x * x + (y - Rd) * (y - Rd) < Rd * Rd * 0.94;
  // 1) SUELO
  if (t < 0.85) {
    g.save();
    g.beginPath();
    g.arc(0, Rd, Rd, 0, TAU);
    g.clip();
    g.globalCompositeOperation = 'lighter';
    const f = 1 - t / 0.85;
    const R = 0.5 + 0.3 * Math.min(1, t / 0.12);
    g.globalAlpha = 0.85 * f * f * lum;
    g.drawImage(glowDot(L.hot), -R, -R * 0.55, R * 2, R * 1.25);
    if (L.fire || L.fog) {
      const q = 1 - (1 - t / 0.85) ** 2;
      g.beginPath();
      g.ellipse(0, 0.04 + 0.16 * q, 0.1 + 0.85 * q, 0.04 + 0.42 * q, 0, 0, TAU);
      g.strokeStyle = L.hot;
      g.globalAlpha = 0.34 * f;
      g.lineWidth = 0.12 * (1 - q * 0.6);
      g.stroke();
      g.strokeStyle = L.core;
      g.globalAlpha = 0.85 * f;
      g.lineWidth = 0.02;
      g.stroke();
    }
    if (L.twice) {
      // segunda onda, más corta
      const q = 1 - (1 - Math.max(0, t - 0.12) / 0.73) ** 2;
      g.beginPath();
      g.ellipse(0, 0.04 + 0.1 * q, 0.06 + 0.55 * q, 0.03 + 0.27 * q, 0, 0, TAU);
      g.globalAlpha = 0.5 * f;
      g.lineWidth = 0.03;
      g.strokeStyle = L.hot;
      g.stroke();
    }
    if (L.arc && t < 0.6) {
      // descarga: rayos que corren por el terreno
      const n = Math.floor(t * 22);
      g.strokeStyle = L.core;
      g.lineWidth = 0.018;
      g.globalAlpha = 0.95 * f;
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = 0.25 + i * 0.66;
        g.moveTo(0, 0.02);
        for (let s = 1; s <= 5; s++) {
          const r = s * 0.13 * Math.min(1, t * 6);
          const w = a + Math.sin(n * 5.3 + s * 2.9 + i * 1.7) * 0.3;
          g.lineTo(Math.cos(w) * r, 0.02 + Math.sin(w) * r * 0.62);
        }
      }
      g.stroke();
    }
    g.restore();
  }
  g.lineCap = g.lineJoin = 'round';
  g.globalCompositeOperation = 'lighter';
  // 2) ATMÓSFERA: la onda corre por el borde del planeta
  if (t < 0.6 && (L.fire || L.fog)) {
    const q = 1 - (1 - t / 0.6) ** 2;
    const f = 1 - t / 0.6;
    const e = (0.12 + q * 1.05) / Rd;
    const b = Math.max(0, e - 0.34 / Rd);
    const up = -Math.PI / 2;
    for (const [w, col, a, lift] of [[0.075, L.hot, 0.3, 0.03], [0.03, '#e0f2fe', 0.3, 0.022], [0.012, '#ffffff', 0.6, 0.02]]) {
      const R = Rd + lift + q * 0.02;
      g.beginPath();
      g.arc(0, Rd, R, up + b, up + e);
      g.moveTo(Math.cos(up - e) * R, Rd + Math.sin(up - e) * R);
      g.arc(0, Rd, R, up - e, up - b);
      g.strokeStyle = col;
      g.globalAlpha = a * f;
      g.lineWidth = w;
      g.stroke();
    }
  }
  // RADIACIÓN: pulsos que salen uno tras otro, por el suelo y por encima
  for (let i = 0; i < (L.rad ?? 0); i++) {
    const q = (t - 0.05 - i * 0.3) / 0.8;
    if (q <= 0 || q >= 1) continue;
    const R = 0.1 + 0.6 * q;
    g.strokeStyle = L.hot;
    for (const [w, a] of [[0.05, 0.25], [0.014, 0.8]]) {
      g.globalAlpha = a * (1 - q);
      g.lineWidth = w;
      g.beginPath();
      g.ellipse(0, 0.05, R, R * 0.82, 0, Math.PI, TAU);
      g.ellipse(0, 0.05, R, R * 0.42, 0, 0, Math.PI);
      g.stroke();
    }
  }
  // COLUMNA DE LUZ que se apaga despacio
  if (L.beam && t < 1.1) {
    const f = (1 - t / 1.1) ** 1.3 * (0.88 + 0.12 * Math.sin(t * 38));
    const w = 0.17 + 0.05 * Math.sin(t * 9);
    g.globalAlpha = 0.7 * f;
    g.drawImage(glowDot(L.hot), -w, -1.25, w * 2, 1.55);
    g.globalAlpha = f;
    g.drawImage(glowDot(L.core), -w * 0.35, -1.1, w * 0.7, 1.35);
  }
  // 3) CÚPULA del núcleo: esfera de choque que se infla sobre el horizonte
  if (L.dome && t < 0.7) {
    const q = 1 - (1 - t / 0.7) ** 3;
    const f = 1 - t / 0.7;
    const R = 0.1 + 0.62 * q;
    g.beginPath();
    g.arc(0, 0.02, R, Math.PI, 0);
    for (const [w, col, a] of [[0.13, L.hot, 0.35], [0.03, L.core, 0.9]]) {
      g.strokeStyle = col;
      g.globalAlpha = a * f;
      g.lineWidth = w;
      g.stroke();
    }
  }
  // 4) HUMO y, encima, el FUEGO en la misma bocanada mientras está caliente
  const S = puff(mix(L.smoke, '#ffffff', 0.35), L.smoke, mix(L.smoke, '#000000', 0.6));
  const F = puff(L.core, L.hot, L.deep);
  for (const layer of [0, 1]) {
    g.globalCompositeOperation = layer ? 'lighter' : 'source-over';
    for (const p of C.puffs) {
      const u = (t - p.d) / (D - p.d);
      if (u <= 0 || u >= 1) continue;
      const out = 1 - Math.exp(-4.5 * u);
      const a = layer ? L.fire * Math.max(0, 1 - u * 2.6) : L.fog * Math.min(1, u * 5) * (1 - u) ** 1.3;
      if (a < 0.02) continue;
      const s = p.s * (0.55 + out * 1.25) * (layer ? 0.9 : 1.1);
      g.globalAlpha = Math.min(1, a);
      g.save();
      const flat = L.lay === 'low'; // a ras de suelo: se derrama hacia los lados
      g.translate(p.x * (flat ? out * 1.05 : 0.4 + out), -p.y * out - 0.03 - u * (flat ? 0.02 : 0.07) + (flat ? (p.x * p.x * out * out) / (2 * Rd) : 0));
      g.rotate(p.q * 0.15 + p.w * u);
      g.drawImage(layer ? F : S, -s, -s, s * 2, s * 2);
      g.restore();
    }
  }
  // 5) CASCOTES: caen girando
  if (C.chips.length && t < 1) {
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = Math.min(1, (1 - t) * 3);
    g.fillStyle = L.chip;
    g.beginPath();
    for (const c of C.chips) {
      const x = jx(c, t);
      const y = jy(c, t);
      if (inside(x, y)) continue;
      const q = c.q + c.w * t;
      const S4 = CUT[L.shape];
      for (let i = 0; i < 4; i++) {
        const w = q + S4[i * 2];
        const r = c.s * S4[i * 2 + 1];
        if (i) g.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
        else g.moveTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
      }
      g.closePath();
    }
    if (L.shape !== 'rock') {
      // chapas, agujas y cristales: canto oscuro para que se recorten sobre el fuego
      g.strokeStyle = rgba(mix(L.chip, '#000000', 0.7), 0.85);
      g.lineWidth = 0.012;
      g.stroke();
    }
    g.fill();
  }
  // GOTERONES: pegotes que se estiran al volar y caen, con su brillo
  if (C.drops.length && t < 1.4) {
    g.globalCompositeOperation = 'source-over';
    const f = Math.min(1, (1.4 - t) * 3);
    for (const [col, m, dx] of [[mix(L.drop, '#000000', 0.55), 1.22, 0], [L.drop, 1, 0], [mix(L.drop, '#ffffff', 0.7), 0.3, -0.35]]) {
      g.fillStyle = col;
      g.globalAlpha = f;
      g.beginPath();
      for (const j of C.drops) {
        if (t > j.l) continue;
        for (const [b, k2] of dx ? [[0, 1]] : [[0, 1], [0.028, 0.72], [0.055, 0.42]]) {
          const tt = Math.max(0, t - b);
          const x = jx(j, tt) + dx * j.s;
          const y = jy(j, tt) + dx * j.s;
          if (inside(x, y)) continue;
          const s = j.s * m * k2;
          g.moveTo(x + s, y);
          g.arc(x, y, s, 0, TAU);
        }
      }
      g.fill();
    }
  }
  // ENJAMBRE: puntos cuadrados que se abren girando y se deshacen
  if (C.swarm.length) {
    g.globalCompositeOperation = 'source-over';
    const o = 1 - Math.exp(-4 * t);
    for (const [col, odd] of [[L.drop, 0], [L.hot, 1]]) {
      g.fillStyle = col;
      g.globalAlpha = Math.min(1, t * 8) * (1 - k) ** 0.7;
      g.beginPath();
      C.swarm.forEach((p, i) => {
        if ((i & 1) !== odd) return;
        const q = p.q + p.w * t;
        const x = Math.cos(q) * p.R * o * 1.25;
        const y = -(p.h * o + 0.05 + Math.sin(q) * p.R * 0.34 * o);
        if (!inside(x, y)) g.rect(x - p.s, y - p.s, p.s * 2, p.s * 2);
      });
      g.fill();
    }
  }
  // 6) CHORROS: estelas en parábola, gruesas en el color del fuego y con el corazón claro
  g.globalCompositeOperation = 'lighter';
  if (t < 0.95) {
    for (const [col, w, a, tail] of [[L.hot, 0.036, 0.6, 0.13], [L.core, 0.014, 1, 0.07]]) {
      g.beginPath();
      for (const j of C.jets) {
        const tt = t * (L.id === 'burn' ? 1.4 : 1);
        if (tt > j.l) continue;
        const x = jx(j, tt);
        const y = jy(j, tt);
        if (inside(x, y)) continue;
        const b = Math.max(0, tt - tail * (j.w ? 1.5 : 1));
        const m = (tt + b) / 2;
        g.moveTo(jx(j, b), jy(j, b));
        g.quadraticCurveTo(jx(j, m), jy(j, m), x, y);
      }
      g.strokeStyle = col;
      g.lineWidth = w * (1 - t * 0.55);
      g.globalAlpha = a * (1 - t / 0.95) ** 0.7;
      g.stroke();
    }
  }
  // 7) DESTELLO: corazón blanco, columna de luz y filo a lo largo del horizonte
  if (t < 0.22) {
    const f = 1 - t / 0.22;
    const K = L.id === 'burn' ? 0.55 : L.fire ? 1 : 0.72; // sin fuego, menos fogonazo
    const R = (0.3 + 0.22 * (1 - f)) * K;
    g.globalAlpha = f * lum;
    g.drawImage(glowDot(L.core), -R, -R, R * 2, R * 2);
    g.globalAlpha = f * 0.8 * lum;
    g.drawImage(glowDot(L.hot), -R * 1.7, -R * 1.7, R * 3.4, R * 3.4);
    g.globalAlpha = f;
    g.drawImage(glowDot(L.core), -0.05 * K, -0.95 * K, 0.1 * K, 1.15 * K);
    g.drawImage(glowDot(L.core), -0.7 * K, -0.035, 1.4 * K, 0.07);
  }
  // 8) BRASAS que suben meciéndose
  if (C.dots.length && t > 0.2) {
    g.fillStyle = L.dot ?? L.hot;
    g.globalAlpha = (1 - k) ** 0.8;
    g.beginPath();
    for (const p of C.dots) {
      const u = (t - 0.2 - p.d) / (D - 0.2 - p.d);
      if (u <= 0) continue;
      const x = p.x * (0.4 + 0.6 * u) + Math.sin(p.w + t * 5) * 0.025;
      const y = -p.y * L.up * u - 0.04;
      const s = p.s * (1 - u * 0.6);
      g.moveTo(x + s, y);
      g.arc(x, y, s, 0, TAU);
    }
    g.fill();
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// El binario pega con sus dos lóbulos: dos columnas, la segunda un poco después
function boom(g, L, C, Rd, t, lum) {
  if (!L.twin) return blast(g, L, C, Rd, t, lum);
  [-1, 1].forEach((m, i) => {
    const tt = t - i * 0.13;
    if (tt <= 0) return;
    g.save();
    g.translate(0, Rd);
    g.rotate((m * L.twin) / Rd);
    g.translate(0, -Rd);
    g.scale(i ? 0.72 : 0.84, i ? 0.72 : 0.84);
    blast(g, L, C, Rd / (i ? 0.72 : 0.84), tt, lum);
    g.restore();
  });
}

// ─── HUELLA: cráter visto de canto, con grietas que se enfrían ───────────────────────
// [frío, caliente], recortado al disco. Una vez por materia y tamaño
const BX = 0.44; // medio ancho de la imagen
const BY = 0.42; // alto hacia dentro del disco
const BT = 0.1; // y por encima del horizonte (restos clavados)
const scars = baked(new Map());
const blobOf = (rim, m, k = 0.35) => (g) => {
  g.beginPath();
  for (const [a, R] of rim) g.lineTo(Math.cos(a) * (0.13 + (R - 0.13) * k) * m, Math.sin(a) * (0.13 + (R - 0.13) * k) * m);
  g.closePath();
};
const lines = (g, L, col, w, a) => {
  g.strokeStyle = rgba(col, a);
  g.lineWidth = w;
  g.beginPath();
  for (const c of L) c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
// Mancha con bordes en rayos + cuenco hundido con luz en el lado lejano
function bowl(g, rim, c, rimCol, inner, m = 1) {
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 0.36 * m);
  gr.addColorStop(0, rgba(c, 0.92));
  gr.addColorStop(0.5, rgba(c, 0.66));
  gr.addColorStop(1, rgba(c, 0));
  g.fillStyle = gr;
  blobOf(rim, m, 1)(g);
  g.fill();
  blobOf(rim, 0.68 * m)(g);
  g.fillStyle = inner;
  g.fill();
  const lr = g.createLinearGradient(0, -0.12 * m, 0, 0.12 * m);
  lr.addColorStop(0, rgba(rimCol, 0.6));
  lr.addColorStop(0.55, rgba(rimCol, 0.08));
  lr.addColorStop(1, 'rgba(0,0,0,.45)');
  g.strokeStyle = lr;
  g.lineWidth = 0.02;
  g.stroke();
}
function melt(g, L, rim, crack, m = 1) {
  g.drawImage(glowDot(L.scar), -0.34 * m, -0.34 * m, 0.68 * m, 0.68 * m);
  for (const [col, k, a] of [[L.deep, 0.52, 0.9], [L.scar, 0.4, 0.9], [mix(L.scar, L.core, 0.18), 0.24, 0.9]]) {
    g.fillStyle = rgba(col, a);
    blobOf(rim, k * 1.7 * m)(g);
    g.fill();
  }
  lines(g, crack, L.deep, 0.024, 0.75);
  lines(g, crack, L.scar, 0.01, 0.8);
}
// Restos clavados: van en vertical (sin aplastar), de atrás hacia delante
function stuck(g, list) {
  for (const [x, y, q, len, w, col] of list) {
    g.save();
    g.translate(x, y);
    g.scale(1, 1 / 0.56);
    g.rotate(q);
    g.beginPath();
    g.moveTo(-w, 0.01);
    g.lineTo(-w * 0.7, -len);
    g.lineTo(w * 0.5, -len * 0.86);
    g.lineTo(w, 0.01);
    g.closePath();
    const gr = g.createLinearGradient(-w, 0, w, 0);
    gr.addColorStop(0, mix(col, '#ffffff', 0.45));
    gr.addColorStop(0.5, col);
    gr.addColorStop(1, mix(col, '#000000', 0.6));
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = 'rgba(8,10,20,.8)';
    g.lineWidth = 0.007;
    g.stroke();
    g.restore();
  }
}
const DARK = '#0c0706';
const DUST = '#d6c4b0';
const PIT = 'rgba(0,0,0,.6)';
// Cada huella: [fría (queda), caliente (se apaga)]. o: { rim, crack, r }
const MARKS = {
  crater: [(g, L, o) => bowl(g, o.rim, DARK, DUST, PIT), (g, L, o) => melt(g, L, o.rim, o.crack)],
  frost: [
    (g, L, o) => {
      bowl(g, o.rim, '#e0f2fe', '#ffffff', 'rgba(56,120,170,.5)', 1.08);
      lines(g, o.crack, '#ffffff', 0.009, 0.9); // agujas de escarcha
    },
    (g, L, o) => melt(g, L, o.rim, o.crack),
  ],
  soot: [
    (g, L, o) => { bowl(g, o.rim, '#050403', '#57534e', 'rgba(0,0,0,.85)', 1.3); },
    (g, L, o) => { // rescoldos sueltos, no un pozo
      for (let i = 0; i < 16; i++) { const a = o.r() * TAU; const R = o.r() * 0.22; const s = 0.02 + o.r() * 0.025; g.drawImage(glowDot(L.scar), Math.cos(a) * R - s, Math.sin(a) * R - s, s * 2, s * 2); }
    },
  ],
  gems: [
    (g, L, o) => {
      bowl(g, o.rim, DARK, DUST, PIT);
      stuck(g, Array.from({ length: 9 }, (_, i) => { const a = i * 0.7 + 0.3; return [Math.cos(a) * (0.1 + o.r() * 0.13), Math.sin(a) * 0.14, (o.r() - 0.5) * 1.1, 0.035 + o.r() * 0.035, 0.014, '#b5bf4a']; }).sort((a, b) => a[1] - b[1]));
    },
    (g, L, o) => melt(g, L, o.rim, o.crack),
  ],
  spikes: [
    (g, L, o) => {
      bowl(g, o.rim, DARK, DUST, PIT);
      stuck(g, Array.from({ length: 6 }, (_, i) => [-0.2 + i * 0.08, 0.1 * Math.sin(i * 2.3), (i - 2.5) * 0.24, 0.1 + o.r() * 0.05, 0.012, '#94a3b8']).sort((a, b) => a[1] - b[1]));
    },
    (g, L, o) => melt(g, L, o.rim, o.crack),
  ],
  rods: [
    (g, L, o) => {
      bowl(g, o.rim, '#04141c', '#a5c8d8', PIT);
      stuck(g, [[-0.13, -0.03, -0.5, 0.15, 0.014, '#8ba0b3'], [0.06, -0.05, 0.25, 0.17, 0.014, '#8ba0b3'], [0.16, 0.05, 0.8, 0.11, 0.013, '#8ba0b3'], [-0.03, 0.08, -0.15, 0.09, 0.013, '#8ba0b3']]);
    },
    (g, L, o) => melt(g, L, o.rim, o.crack),
  ],
  wreck: [
    (g, L, o) => {
      bowl(g, o.rim, DARK, DUST, PIT, 1.12);
      stuck(g, [[-0.17, -0.06, -0.55, 0.13, 0.04, '#7c3aed'], [0.02, -0.08, 0.1, 0.17, 0.034, '#64748b'], [0.17, -0.02, 0.6, 0.12, 0.042, '#6d28d9'], [-0.09, 0.09, -0.2, 0.08, 0.036, '#475569'], [0.1, 0.11, 0.35, 0.07, 0.03, '#8b5cf6']]);
    },
    (g, L, o) => melt(g, L, o.rim, o.crack),
  ],
  // tres grietas grandes y tres losas levantadas: como la roca que lo hizo
  split: [
    (g, L, o) => {
      bowl(g, o.rim, '#2a0f0b', '#e0b49f', 'rgba(20,4,2,.55)', 1.05);
      lines(g, o.tri, '#120402', 0.05, 0.85);
    },
    (g, L, o) => {
      g.drawImage(glowDot(L.scar), -0.3, -0.3, 0.6, 0.6);
      for (const [c, w, a] of [[L.deep, 0.045, 0.8], [L.scar, 0.025, 0.95], [L.core, 0.009, 0.9]]) lines(g, o.tri, c, w, a);
    },
  ],
  // charco de ácido: borde comido, brillo y burbujas
  pool: [
    (g, L, o) => {
      bowl(g, o.rim, '#141a06', '#d9e8a8', PIT);
      g.fillStyle = rgba(mix(L.scar, '#0a1400', 0.45), 0.95);
      blobOf(o.rim, 1.2)(g);
      g.fill();
      g.strokeStyle = rgba(mix(L.scar, '#ffffff', 0.5), 0.8);
      g.lineWidth = 0.012;
      g.stroke();
    },
    (g, L, o) => {
      g.drawImage(glowDot(L.scar), -0.26, -0.26, 0.52, 0.52);
      for (let i = 0; i < 17; i++) {
        const a = o.r() * TAU;
        const R = Math.sqrt(o.r()) * 0.14;
        const s = 0.01 + o.r() * 0.024;
        g.beginPath();
        g.arc(Math.cos(a) * R, Math.sin(a) * R, s, 0, TAU);
        g.strokeStyle = rgba(L.core, 0.95);
        g.lineWidth = 0.007;
        g.stroke();
        g.fillStyle = rgba(L.scar, 0.4);
        g.fill();
      }
    },
  ],
  // lodo: pegotes gruesos con volumen
  goo: [
    (g, L, o) => {
      for (const [c, m, dy] of [['#1a2208', 1.12, 0.02], [mix(L.scar, '#000000', 0.45), 1, 0], [L.scar, 0.82, -0.018]]) {
        g.fillStyle = c;
        g.beginPath();
        for (const [x, y, R] of o.goo) { g.moveTo(x + R * m, y + dy); g.arc(x, y + dy, R * m, 0, TAU); }
        g.fill();
      }
      g.fillStyle = 'rgba(240,250,200,.6)';
      g.beginPath();
      for (const [x, y, R] of o.goo) { g.moveTo(x - R * 0.1, y - R * 0.4); g.ellipse(x - R * 0.3, y - R * 0.4, R * 0.24, R * 0.13, -0.4, 0, TAU); }
      g.fill();
    },
    (g, L) => { g.globalAlpha = 0.5; g.drawImage(glowDot(L.scar), -0.3, -0.3, 0.6, 0.6); },
  ],
  // moho: corros de esporas
  moss: [
    (g, L, o) => {
      for (let i = 0; i < 210; i++) {
        const a = o.r() * TAU;
        const R = o.r() ** 0.9 * 0.33;
        const s = (0.009 + o.r() * 0.026) * (1.25 - R * 2);
        g.beginPath();
        g.arc(Math.cos(a) * R, Math.sin(a) * R, s, 0, TAU);
        g.fillStyle = rgba(i % 3 ? mix(L.scar, '#1c2406', 0.35 + o.r() * 0.4) : L.scar, 0.85);
        g.fill();
      }
    },
    (g, L, o) => {
      g.globalAlpha = 0.6;
      for (let i = 0; i < 14; i++) { const a = o.r() * TAU; const R = o.r() * 0.27; g.drawImage(glowDot('#ecfccb'), Math.cos(a) * R - 0.03, Math.sin(a) * R - 0.03, 0.06, 0.06); }
    },
  ],
  // circuito grabado por los nanitos
  grid: [
    (g, L, o) => { bowl(g, o.rim, '#12130f', '#c8c6c0', PIT, 0.9); lines(g, o.grid, '#8b8780', 0.013, 0.95); },
    (g, L, o) => {
      lines(g, o.grid, L.scar, 0.02, 0.4);
      lines(g, o.grid, L.core, 0.007, 1);
      for (const l of o.grid) { const [x, y] = l.at(-1); g.drawImage(glowDot(L.scar), x - 0.032, y - 0.032, 0.064, 0.064); }
    },
  ],
  // soplidos de gas: vetas claras que salen del hoyo
  spray: [
    (g, L, o) => {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU + o.r() * 0.2;
        const R = 0.2 + o.r() * 0.18;
        g.beginPath();
        g.moveTo(Math.cos(a - 0.07) * 0.08, Math.sin(a - 0.07) * 0.08);
        g.lineTo(Math.cos(a) * R, Math.sin(a) * R);
        g.lineTo(Math.cos(a + 0.07) * 0.08, Math.sin(a + 0.07) * 0.08);
        g.fillStyle = `rgba(226,232,214,${0.3 + o.r() * 0.4})`;
        g.fill();
      }
      bowl(g, o.rim, DARK, '#ffffff', PIT, 0.55);
    },
    (g, L) => { g.globalAlpha = 0.6; g.drawImage(glowDot(L.scar), -0.2, -0.2, 0.4, 0.4); },
  ],
  // suelo radiactivo: brasa y tres sectores que brillan alrededor
  rad: [
    (g, L, o) => bowl(g, o.rim, '#150a02', '#e8c890', PIT),
    (g, L, o) => {
      melt(g, L, o.rim, o.crack, 0.72);
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * TAU) / 3;
        g.beginPath();
        g.arc(0, 0, 0.28, a - 0.5, a + 0.5);
        g.arc(0, 0, 0.17, a + 0.5, a - 0.5, true);
        g.closePath();
        g.fillStyle = rgba(L.scar, 0.6);
        g.fill();
      }
    },
  ],
  // vidrio: el calor funde el suelo en losas de seis lados
  glass: [
    (g, L, o) => {
      bowl(g, o.rim, '#1a060d', '#f9c6d2', 'rgba(20,0,8,.7)', 1.25);
      for (const h of o.hex) {
        g.beginPath();
        h.forEach(([x, y]) => g.lineTo(x, y));
        g.closePath();
        const [x] = h[0];
        g.fillStyle = rgba(mix('#2b0d18', '#8c5868', 0.35 + x * 1.4 + (o.r() - 0.5) * 0.3), 0.75);
        g.fill();
      }
    },
    (g, L, o) => {
      g.drawImage(glowDot(L.scar), -0.4, -0.4, 0.8, 0.8);
      const H = o.hex.map((h) => [...h, h[0]]);
      lines(g, H, L.deep, 0.03, 0.7);
      lines(g, H, L.scar, 0.014, 0.9);
      lines(g, H, L.core, 0.005, 0.9);
    },
  ],
};
function scarOf(L, sk, px) {
  const key = `${L.id}:${sk}:${px}`;
  let S = scars.get(key);
  if (S) return S;
  const Rd = 1 / sk;
  S = MARKS[L.mark].map((draw) => {
    const r = rnd(77);
    const rim = Array.from({ length: 38 }, (_, i) => [((i + r() * 0.6) / 38) * TAU, 0.15 + r() ** 2.2 * 0.17]);
    // red de grietas: nacen en el borde del pozo, cortas y desiguales, y algunas se bifurcan
    const crack = [];
    for (let i = 0; i < 9; i++) {
      let a = ((i + r() * 1.3) / 9) * TAU;
      let R = 0.07 + r() * 0.03;
      const n = 2 + ((r() * 3) | 0);
      const line = [[Math.cos(a) * R, Math.sin(a) * R]];
      for (let s = 0; s < n; s++) {
        a += (r() - 0.5) * 0.7;
        R += 0.018 + r() * 0.034;
        line.push([Math.cos(a) * R, Math.sin(a) * R]);
      }
      crack.push(line);
      if (r() < 0.45) crack.push([line[1], [Math.cos(a + 0.5) * (R * 0.95), Math.sin(a + 0.5) * (R * 0.95)]]);
    }
    const tri = [0.5, 2.6, 4.7].map((a) => [[0, 0], ...[1, 2, 3, 4, 5].map((s) => [Math.cos(a + (r() - 0.5) * 0.5) * s * 0.066, Math.sin(a + (r() - 0.5) * 0.5) * s * 0.066])]);
    const goo = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4; const R = i < 5 ? 0.07 : 0.13 + r() * 0.15; return [Math.cos(a) * R, Math.sin(a) * R, i < 5 ? 0.1 : 0.022 + r() * 0.035]; });
    const grid = Array.from({ length: 12 }, (_, i) => {
      const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i % 4];
      const o = (((i / 4) | 0) - 1) * 0.055;
      const a = 0.12 + r() * 0.08;
      const b = o + Math.sign(o || r() - 0.5) * (0.03 + r() * 0.05);
      const e = a + 0.04 + r() * 0.08;
      const p = (u, w) => (dx ? [dx * u, w] : [w, dy * u]);
      return [p(0.05, o), p(a, o), p(a, b), p(e, b)];
    });
    const hex = [];
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      const cx = (x + (y & 1) * 0.5) * 0.135;
      const cy = y * 0.117;
      if (Math.hypot(cx, cy) < 0.29) hex.push([0, 1, 2, 3, 4, 5].map((k) => [cx + Math.sin((k * TAU) / 6) * 0.068, cy + Math.cos((k * TAU) / 6) * 0.068]));
    }
    const cv = Object.assign(document.createElement('canvas'), { width: Math.ceil(BX * 2 * px), height: Math.ceil((BY + BT) * px) });
    const g = cv.getContext('2d');
    g.scale(px, px);
    g.translate(BX, BT);
    g.lineJoin = g.lineCap = 'round';
    // al suelo se le recorta el disco del planeta; lo clavado en él puede asomar por el horizonte
    if (!/spikes|rods|wreck|gems/.test(L.mark)) {
      g.beginPath();
      g.arc(0, Rd, Rd * 0.995, 0, TAU);
      g.clip();
    }
    if (draw === MARKS[L.mark][1]) g.globalCompositeOperation = 'lighter';
    for (const [dx, m] of L.twin ? [[-L.twin * 0.9, 0.7], [L.twin * 0.95, 0.58]] : [[0, 1]]) {
      g.save();
      g.translate(dx, 0.13);
      g.scale(m, m * 0.56);
      draw(g, L, { rim, crack, tri, goo, grid, hex, r });
      g.restore();
    }
    return cv;
  });
  if (scars.size >= 14) scars.delete(scars.keys().next().value);
  scars.set(key, S);
  return S;
}

// ─── TIRA HORNEADA ──────────────────────────────────────────────────────────
// Los primeros instantes llevan más dibujos (es cuando todo va rápido): t = dur·(f/N)^P.
// Cada dibujo se hornea la primera vez que toca, así que ni el primer impacto da un tirón.
const N = 32;
const COLS = 8;
const P = 1.7;
const W = 0.95; // medio ancho de la caja
const H0 = 1.3; // alto hacia fuera
const H1 = 0.5; // hacia el suelo
const SHEETS = 8; // recetas a la vez en memoria
const sheets = baked(new Map());
function sheetOf(L, sk, px) {
  const key = `${L.id}:${sk}:${px}`;
  let S = sheets.get(key);
  if (S) {
    sheets.delete(key);
    sheets.set(key, S); // la última usada, al final
    return S;
  }
  const w = Math.ceil(W * 2 * px);
  const h = Math.ceil((H0 + H1) * px);
  const T = { fr: new Array(N), w, h, px, n: 0, done: new Uint8Array(N) };
  if (order({ kind: 'hit', key: L.id, sk, px, n: N }, (f, bmp) => {
    if (sheets.get(key) !== T) return bmp.close();
    T.fr[f] = bmp;
    T.done[f] = 1;
    T.n++;
  }, () => { if (sheets.get(key) === T) sheets.delete(key); })) {
    for (const [k, o] of sheets) {
      if (sheets.size < SHEETS) break;
      sheets.delete(k);
      if (o.fr) for (const c of o.fr) c?.close();
    }
    sheets.set(key, T);
    return T;
  }
  const cv = sheets.size >= SHEETS ? sheets.get(sheets.keys().next().value).cv : document.createElement('canvas');
  if (sheets.size >= SHEETS) sheets.delete(sheets.keys().next().value);
  cv.width = w * COLS; // (dar tamaño también lo limpia)
  cv.height = h * (N / COLS);
  S = { cv, w, h, px, n: 0, done: new Uint8Array(N) };
  sheets.set(key, S);
  return S;
}
let made = 0;
// El estudio (celular): cada dibujo en su propia imagen
export const HIT_IDS = [...new Set([...Object.values(LOOK), ROCK, LAVA].map((l) => l.id))];
const byId = (id) => [...Object.values(LOOK), ROCK, LAVA].find((l) => l.id === id);
export function paintCell(id, sk, px, f) {
  const L = byId(id);
  const w = Math.ceil(W * 2 * px);
  const h = Math.ceil((H0 + H1) * px);
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = cv.getContext('2d');
  g.setTransform(px, 0, 0, px, w / 2, H0 * px);
  boom(g, L, castOf(L, 0), 1 / sk, L.dur * ((f + 0.5) / N) ** P);
  return cv;
}
function bakeCell(S, L, sk, f) {
  const x = (f % COLS) * S.w;
  const y = ((f / COLS) | 0) * S.h;
  S.done[f] = 1;
  S.n++;
  const g = S.cv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.save();
  g.beginPath();
  g.rect(x, y, S.w, S.h);
  g.clip();
  g.setTransform(S.px, 0, 0, S.px, x + S.w / 2, y + H0 * S.px);
  boom(g, L, castOf(L, 0), 1 / sk, L.dur * ((f + 0.5) / N) ** P);
  g.restore();
}
function cell(ctx, S, L, sk, f, a) {
  if (S.fr) {
    if (!S.n) return; // recién encargado
    for (let i = 0; !S.done[f] && i < N; i++) { if (S.done[f - i]) f -= i; else if (S.done[f + i]) f += i; }
    ctx.globalAlpha = a;
    ctx.drawImage(S.fr[f], -W, -H0, W * 2, H0 + H1);
    return;
  }
  if (!S.done[f]) {
    // uno nuevo por fotograma; si falta otro, el más cercano ya hecho
    if (made++ && S.n) for (let i = 1; i < N; i++) {
      if (S.done[f - i]) { f -= i; break; }
      if (S.done[f + i]) { f += i; break; }
    }
    if (!S.done[f]) bakeCell(S, L, sk, f);
  }
  const x = (f % COLS) * S.w;
  const y = ((f / COLS) | 0) * S.h;
  ctx.globalAlpha = a;
  ctx.drawImage(S.cv, x, y, S.w, S.h, -W, -H0, W * 2, H0 + H1);
}

// ─── Vida ────────────────────────────────────────────────────────────────────────────
export function initPlanetHits(game) {
  G = game;
  on('impact', (e) => add(e, LOOK[e.id] ?? LOOK[e.kind] ?? ROCK, e.kind));
  on('burn', (e) => add(e, LOOK.burn, 'burn'));
  on('tangleFall', (e) => add({ ...e, r: 0.06, cls: 'large' }, LAVA, 'tangle'));
  // el escudo del planeta paró el golpe: sin huella en el suelo
  on('planetShield', () => { if (fresh) SCARS.pop(); fresh = false; });
}

let fresh = false; // la última huella es de este mismo instante
export function clearPlanetHits() {
  HITS.length = SCARS.length = 0;
}

// Tres tamaños (así las tiras se comparten): pequeño · mediano · grande
function sizeOf(e, kind) {
  if (kind === 'burn') return e.k ?? 0.55;
  if (kind === 'tangle') return 1.45;
  const k = ((e.r ?? 0.02) / 0.027 / Math.max(1, (G.ES ?? 1) * 0.85)) * (e.cls === 'large' ? 1.15 : 1);
  return k < 0.8 ? 0.8 : k < 1.35 ? 1 : 1.3;
}

function add(e, L, kind) {
  if (!G) return;
  const r0 = Math.hypot(e.x, e.y) || 1;
  const nx = e.x / r0;
  const ny = e.y / r0;
  const sk = sizeOf(e, kind);
  const side = Math.random() < 0.5 ? -1 : 1;
  const v = (Math.random() * 4) | 0;
  const wait = -(L.wait ?? 0);
  if (HITS.length >= MAX) HITS.shift();
  // lo que tarda en soltar lo suyo toca el suelo con un golpe seco
  if (wait) HITS.push({ nx, ny, sk: 0.8, L: LOOK.burn, t: 0, side, v });
  HITS.push({ nx, ny, sk, L, t: wait, side, v });
  if (!L.scar) return;
  if (SCARS.length >= (G.touch ? 5 : 8)) SCARS.shift();
  SCARS.push({ nx, ny, sk, L, t: wait, side });
  fresh = true;
  // chispas sueltas que salen con el golpe (lo demás ya va en la columna)
  if (L.fire > 0.3 && !wait) burst(nx * G.planetR, ny * G.planetR, L.hot, Math.round(4 + sk * 5), 0.24 + sk * 0.1, 0.007 * sk, 0.5, nx * 0.14, ny * 0.14);
}

const SCAR_S = 7; // s que dura la huella
export function tickPlanetHits(dt) {
  fresh = false;
  for (let i = HITS.length - 1; i >= 0; i--) if ((HITS[i].t += dt) >= HITS[i].L.dur) HITS.splice(i, 1);
  for (let i = SCARS.length - 1; i >= 0; i--) if ((SCARS[i].t += dt) >= SCAR_S) SCARS.splice(i, 1);
}

// Coloca el lienzo en el punto de contacto con la normal hacia arriba (matriz directa)
function stand(ctx, M, h) {
  const k = G.planetR * h.sk;
  const m = h.side;
  // eje x local = tangente · eje −y local = normal
  const ax = -h.ny * k * m;
  const ay = h.nx * k * m;
  const bx = -h.nx * k;
  const by = -h.ny * k;
  const x = h.nx * G.planetR;
  const y = h.ny * G.planetR;
  ctx.setTransform(
    M.a * ax + M.c * ay, M.b * ax + M.d * ay,
    M.a * bx + M.c * by, M.b * bx + M.d * by,
    M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f,
  );
}

const scarPx = (PX, sk) => Math.min(160, Math.ceil((PX * sk) / 20) * 20);
const sheetPx = (PX, sk) => Math.min(G.touch ? 108 : 132, Math.ceil((PX * sk * (G.touch ? 0.62 : 1)) / 12) * 12);
// La pieza viene hacia el planeta: su huella y su columna, hechas antes del golpe
export function prepHit(d) {
  const T = d.type;
  const kind = T.id === 'hulk' ? 'hulk' : T.fuse ? 'unstable' : T.group;
  const L = LOOK[d.special ? `h_${d.special}` : T.id] ?? LOOK[kind] ?? ROCK;
  const sk = sizeOf({ r: d.r, cls: T.cls ?? d.cls }, kind);
  const PX = G.planetR * G.S * G.dpr;
  const key = `h${L.id}:${sk}`;
  prep(`${key}s`, () => L.scar && scarOf(L, sk, scarPx(PX, sk)));
  if (L.fire > 0.3) prep(`${key}b`, () => prepBurst(L.hot, Math.round(4 + sk * 5), 0.24 + sk * 0.1, 0.007 * sk, 0.5));
  if (studioUp()) return void prep(`${key}w`, () => sheetOf(L, sk, sheetPx(PX, sk)));
  for (let f = 0; f < N; f += 2) prep(`${key}${f}`, () => {
    const px = sheetPx(PX, sk);
    if (sheets.size >= SHEETS && !sheets.has(`${L.id}:${sk}:${px}`)) return; // sin sitio: al golpear
    const S = sheetOf(L, sk, px);
    for (const i of [f, f + 1]) if (!S.done[i]) bakeCell(S, L, sk, i);
  });
}

// Coordenadas del mundo (planeta en 0,0). Después de dibujar el planeta.
export function drawPlanetHits(ctx) {
  made = 0;
  if ((!HITS.length && !SCARS.length) || !G) return;
  const M = ctx.getTransform();
  const PX = G.planetR * Math.hypot(M.a, M.b); // px reales del radio del planeta
  for (const s of SCARS) {
    if (s.t <= 0) continue;
    const [cold, hot] = scarOf(s.L, s.sk, scarPx(PX, s.sk));
    const t = s.t;
    stand(ctx, M, s);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.9 * Math.min(1, t * 6, (SCAR_S - t) / 2.5);
    ctx.drawImage(cold, -BX, -BT, BX * 2, BY + BT);
    if (t < 3.6) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - t / 3.6) ** 1.5 * (0.88 + 0.12 * Math.sin(t * 9));
      ctx.drawImage(hot, -BX, -BT, BX * 2, BY + BT);
    }
  }
  for (const h of HITS) {
    if (h.t < 0) continue;
    stand(ctx, M, h);
    const S = sheetOf(h.L, h.sk, sheetPx(PX, h.sk));
    const q = Math.min(N - 1.001, Math.max(0, (h.t / h.L.dur) ** (1 / P) * N - 0.5));
    const f = q | 0;
    ctx.globalCompositeOperation = 'source-over';
    // el final va lento: ahí se funde un dibujo con el siguiente para que no vaya a saltos
    if (f < N * 0.55) cell(ctx, S, h.L, h.sk, Math.round(q), 1);
    else {
      cell(ctx, S, h.L, h.sk, f, 1 - (q - f));
      cell(ctx, S, h.L, h.sk, f + 1, q - f);
    }
  }
  ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
