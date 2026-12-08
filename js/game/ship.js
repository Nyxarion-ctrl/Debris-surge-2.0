// Nave del jugador: partes vivas sobre el modelo estático de js/game/art/ships.js.
// Unidad local: 1 = radio de colisión.
//
// El modelo (silueta, paneles, blindaje…) se pre-renderiza UNA vez por unidad y tamaño.
// En cada frame solo se dibuja lo vivo: aura, llamas de sus motores, propulsores laterales,
// luces, núcleo, destello de paneles, partes móviles propias (rotores, cristales, manecillas,
// drones en sus bahías), animación de reposo y los DAÑOS acumulados por vida perdida.
import { glowDot } from './sprites.js';
import { rgba } from './color.js';
import { TAU } from './physics.js';
import { MODELS, WARDEN_BAYS } from './art/ships.js';

const cache = new Map();
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const modelOf = (skin) => MODELS[skin.model] ?? MODELS.recon;

function staticSprite(skin, ppu) {
  const M = modelOf(skin);
  const bucket = Math.max(6, Math.ceil(ppu / 4) * 4);
  const key = `${skin.id}:${bucket}`;
  let spr = cache.get(key);
  if (spr) return spr;
  const w = Math.ceil(M.ext[0] * 2 * bucket);
  const h = Math.ceil(M.ext[1] * 2 * bucket);
  spr = canvas(w, h);
  const g = spr.getContext('2d');
  g.translate(w / 2, h / 2);
  g.scale(bucket, bucket);
  M.draw(g, skin.colors, skin);
  if (cache.size > 60) cache.clear();
  cache.set(key, spr);
  return spr;
}

// -------------------------------------------------------------------------------------
//  Auras animadas por unidad
// -------------------------------------------------------------------------------------
const AURAS = {
  // Halo astral de Seraph: anillo elíptico sobre la cabeza con estrellas que lo recorren
  halo(g, c, t) {
    g.strokeStyle = rgba(c.a, 0.55);
    g.lineWidth = 0.08;
    g.beginPath();
    g.ellipse(0, -1.75, 0.95, 0.24, 0, 0, TAU);
    g.stroke();
    g.strokeStyle = rgba(c.b, 0.45);
    g.lineWidth = 0.05;
    g.beginPath();
    g.ellipse(0, -1.75, 0.7, 0.16, 0, 0, TAU);
    g.stroke();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = t * 1.3 + (i * TAU) / 4;
      g.globalAlpha = 0.6 + 0.4 * Math.sin(a);
      g.drawImage(glowDot(i % 2 ? c.b : '#ffffff'), Math.cos(a) * 0.95 - 0.25, -1.75 + Math.sin(a) * 0.24 - 0.25, 0.5, 0.5);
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
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.beginPath();
      g.moveTo(-0.16, -2.15);
      g.lineTo(0, -2.85 - (i % 2) * 0.45 - Math.sin(t * 4 + i) * 0.12);
      g.lineTo(0.16, -2.15);
      g.fill();
    }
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
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6);
      g.fillRect(-0.13, -2.94, 0.26, 0.38);
    }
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
const LIVE = {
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
  // Calor que vibra en las toberas planas del caza
  phantom(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) {
      g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 30 + s);
      g.fillStyle = c.b;
      g.fillRect(s > 0 ? 0.16 : -0.46, 0.97, 0.3, 0.05);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Reactor del Titan que late detrás de la ventana
  titan(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.7 + 0.3 * Math.sin(t * 5);
    g.drawImage(glowDot(c.b), -0.32, -0.2, 0.64, 0.64);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Partículas de acreción alrededor del núcleo de vacío
  quantum(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) {
      const a = t * (1.6 + (i % 3) * 0.4) + i * 0.63;
      const r = 0.66 + (i % 4) * 0.06;
      g.globalAlpha = 0.5 + 0.5 * Math.sin(a * 2);
      const s = 0.1;
      g.drawImage(glowDot(i % 2 ? c.b : c.a), Math.cos(a) * r - s / 2, Math.sin(a) * r * 0.9 - s / 2, s, s);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Rotores de las cuatro góndolas (disco borroso que gira) y arcos entre bobinas
  volt(g, c, t, o) {
    g.globalCompositeOperation = 'lighter';
    for (const [i, [x, y]] of [[-1.45, -1.05], [1.45, -1.05], [-1.45, 1.05], [1.45, 1.05]].entries()) {
      g.globalAlpha = 0.22;
      g.beginPath();
      g.ellipse(x, y, 0.55, 0.55, 0, 0, TAU);
      g.fillStyle = rgba(c.a, 0.4);
      g.fill();
      g.globalAlpha = 0.55;
      const a = t * 38 + i;
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 0.05;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 0.52, y + Math.sin(a) * 0.52);
      g.lineTo(x - Math.cos(a) * 0.52, y - Math.sin(a) * 0.52);
      g.stroke();
    }
    // Chispa entre bobinas cada cierto tiempo (más frecuente con la habilidad)
    const k = (t * (o.boost ? 6 : 1.3)) % 1;
    if (k < 0.18) {
      g.globalAlpha = 1 - k / 0.18;
      zigzag(g, -1.45, -1.23, 1.45, -1.23, c.b, 0.04, t);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
  // Esquirlas que orbitan el prisma y el núcleo de luz que late con destellos de colores
  aurora(g, c, t) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3);
    g.drawImage(glowDot('#ffffff'), -0.35, -0.4, 0.7, 0.7);
    for (const [i, col] of [c.a, c.b, '#a5b4fc'].entries()) {
      const a = t * 0.8 + (i * TAU) / 3;
      g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + i);
      g.strokeStyle = col;
      g.lineWidth = 0.04;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 1.9, Math.sin(a) * 1.9);
      g.stroke();
    }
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
    // Radar giratorio sobre la torre de mando
    const a0 = t * 2.2;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = rgba(c.a, 0.3);
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 0.46, a0, a0 + 0.7);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#ecfccb';
    g.lineWidth = 0.035;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a0 + 0.7) * 0.44, Math.sin(a0 + 0.7) * 0.44);
    g.stroke();
    if (o.deployed) return;
    // Drones acoplados (desaparecen mientras están desplegados)
    for (const [i, [x, y, a]] of WARDEN_BAYS.entries()) {
      g.save();
      g.translate(x * 0.86, y * 0.86 + Math.sin(t * 3 + i) * 0.02);
      g.rotate(a + Math.PI / 2);
      g.beginPath();
      g.moveTo(0, -0.17);
      g.lineTo(0.19, 0.13);
      g.lineTo(0, 0.06);
      g.lineTo(-0.19, 0.13);
      g.closePath();
      g.fillStyle = c.a;
      g.fill();
      g.strokeStyle = '#1a2e05';
      g.lineWidth = 0.02;
      g.stroke();
      g.fillStyle = c.b;
      g.fillRect(-0.03, 0.02, 0.06, 0.06);
      g.restore();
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
    const tick = Math.floor(t * 2) + Math.min(1, ((t * 2) % 1) * 6);
    for (const [len, w, sp, col] of [[0.55, 0.06, TAU / 60, c.a], [0.38, 0.09, TAU / 720, c.b]]) {
      const a = tick * sp * 30 - Math.PI / 2;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      g.stroke();
    }
    g.fillStyle = '#e0f2fe';
    g.beginPath();
    g.arc(0, 0, 0.07, 0, TAU);
    g.fill();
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
    g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4);
    g.drawImage(glowDot(c.b), -0.2, -0.32, 0.4, 0.4);
    g.globalAlpha = 0.5 * Math.sin(k * Math.PI);
    for (const s of [-1, 1]) g.drawImage(glowDot(c.a), s * (0.4 + k * 1.6) - 0.35, -0.6 - k * 0.3, 0.7, 0.7);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },
};

// Rayo en zigzag (arcos eléctricos)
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
function flames(g, M, c, t, thrust, sputter) {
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
    g.globalAlpha = 1;
    for (const [ww, col, k] of [[w, c.flame, 1.25], [w * 0.5, '#ffffff', 0.8]]) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - ww, y);
      g.quadraticCurveTo(x, y + f * k * 1.3, x + ww, y);
      g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
}

// Propulsores laterales: soplidos cortos cuando la nave cambia de dirección.
function rcs(g, M, c, side, t) {
  if (Math.abs(side) < 0.15) return;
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
    if (v <= 0.02) continue;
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
function glint(g, M, skin, t) {
  const p = (t * 0.35) % 1;
  if (p > 0.35) return;
  const W = M.ext[0];
  const x = -W + (p / 0.35) * W * 2;
  const gr = g.createLinearGradient(x - 0.5, -1, x + 0.5, 1);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.save();
  if (M.glint) g.clip(M.glint(skin));
  else {
    g.beginPath();
    g.ellipse(0, 0, W * 0.8, M.ext[1] * 0.8, 0, 0, TAU);
    g.clip();
  }
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = gr;
  g.fillRect(-W, -M.ext[1], W * 2, M.ext[1] * 2);
  g.restore();
}

// -------------------------------------------------------------------------------------
//  Daños acumulados: cada vida perdida agrega una herida en el siguiente punto del modelo
//  (quemadura, grietas, fuga de energía de su color). Desde el 2º daño las luces fallan
//  y los motores tosen.
// -------------------------------------------------------------------------------------
const CRACKS = new Map();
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
      x += Math.cos(a) * (0.12 + rnd() * 0.14);
      y += Math.sin(a) * (0.12 + rnd() * 0.14);
      pts.push(x, y);
    }
    c.push(pts);
  }
  CRACKS.set(key, c);
  return c;
}

function damage(g, M, skin, t, level) {
  const c = skin.colors;
  for (let i = 0; i < Math.min(level, M.dmg.length); i++) {
    const [x, y] = M.dmg[i];
    // Quemadura
    const gr = g.createRadialGradient(x, y, 0, x, y, 0.55);
    gr.addColorStop(0, 'rgba(10,5,2,.85)');
    gr.addColorStop(0.5, 'rgba(40,16,4,.45)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - 0.55, y - 0.55, 1.1, 1.1);
    // Grietas incandescentes
    g.lineCap = 'round';
    for (const pts of cracksFor(skin.id, i)) {
      g.beginPath();
      g.moveTo(x + pts[0], y + pts[1]);
      for (let k = 2; k < pts.length; k += 2) g.lineTo(x + pts[k], y + pts[k + 1]);
      g.strokeStyle = 'rgba(0,0,0,.8)';
      g.lineWidth = 0.1;
      g.stroke();
      g.strokeStyle = rgba(c.leak, 0.55 + 0.35 * Math.sin(t * 9 + i * 2));
      g.lineWidth = 0.04;
      g.stroke();
    }
    // Fuga de energía que parpadea
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.45 + 0.45 * Math.abs(Math.sin(t * (7 + i * 3) + i));
    g.drawImage(glowDot(c.leak), x - 0.42, y - 0.42, 0.84, 0.84);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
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
  const M = modelOf(skin);
  const dmg = o.dmg ?? 0;
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);

  g.save();
  idle(g, skin.motion?.idle, t);
  // Escala visual por modelo: todas ocupan un tamaño parecido en pantalla (la colisión no cambia)
  const k = M.scale ?? 1;
  if (k !== 1) g.scale(k, k);
  g.globalCompositeOperation = 'lighter';
  // Resplandor propio de cada unidad (como en la v1) que respira despacio
  g.globalAlpha = (0.3 + boost * 0.5) * (M.glowA ?? 1) * (0.9 + 0.1 * Math.sin(t * 1.7));
  g.drawImage(glowDot(c.glow), -4.4, -4.4, 8.8, 8.8);
  g.globalAlpha = 0.22 * (M.glowA ?? 1);
  g.drawImage(glowDot(c.b), -2.6, -2.6, 5.2, 5.2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  AURAS[skin.style?.aura]?.(g, c, t);

  flames(g, M, c, t, thrust, dmg >= 2);
  rcs(g, M, c, side, t);
  // Nova gira lentamente sobre sí misma (los pétalos siguen al sol)
  if (skin.motion?.idle === 'spin') {
    g.save();
    g.rotate(t * 0.25);
    g.drawImage(staticSprite(skin, ppu), -M.ext[0], -M.ext[1], M.ext[0] * 2, M.ext[1] * 2);
    g.restore();
  } else {
    g.drawImage(staticSprite(skin, ppu), -M.ext[0], -M.ext[1], M.ext[0] * 2, M.ext[1] * 2);
  }
  LIVE[skin.model]?.(g, c, t, { boost, deployed: o.deployed });
  if (dmg) damage(g, M, skin, t, dmg);
  glint(g, M, skin, t + skin.id.length);
  lights(g, M, c, t, dmg >= 2);
  g.restore();
}

// Silueta (catálogo/hangar bloqueado): el modelo relleno de un solo color con borde.
export function drawSilhouette(g, skin, fill = '#0b1220', rim = 'rgba(148,163,184,.55)') {
  const M = modelOf(skin);
  const m = g.getTransform();
  const ppu = Math.hypot(m.a, m.b);
  const spr = staticSprite(skin, ppu);
  const tmp = canvas(spr.width, spr.height);
  const tg = tmp.getContext('2d');
  tg.drawImage(spr, 0, 0);
  tg.globalCompositeOperation = 'source-in';
  tg.fillStyle = rim;
  tg.fillRect(0, 0, tmp.width, tmp.height);
  const sc = M.scale ?? 1;
  const W = M.ext[0] * sc;
  const H = M.ext[1] * sc;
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
