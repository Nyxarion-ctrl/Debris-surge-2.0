// Fondos propios de cada sección del menú (en lugar de la escena de planetas):
//  hangar        Bahía de lanzamiento: arco de la estación con ventanas, balizas y suelo de luz
//  achievements  Salón de trofeos: constelación dorada que respira y polvo de oro que sube
//  missions      Centro de operaciones: radar que barre con contactos que parpadean
//  archive       Archivo de datos: holograma de malla que gira y columnas de datos
//  ranking       Podio: haces de luz que barren desde abajo y destellos que ascienden
//  settings      Sala de máquinas: anillos de engranajes que giran en silencio
//  howto         Simulador: plano de la órbita con el planeta, los anillos y la nave en práctica
// Cada uno hornea su base (degradado + estrellas propias) una vez y anima encima solo lo vivo.
import { baked } from '../../core/baked.js';
import { bakeSectionStars } from './starfield.js';

const TAU = Math.PI * 2;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) });
const rnd = (s) => () => {
  s = (s * 16807) % 2147483647;
  return s / 2147483647;
};

// Base: degradado radial de dos tonos + viñeta + estrellas teñidas
function bake(G, seed, c0, c1, c2, starTint, stars = 260) {
  const w = Math.ceil(G.W * G.dpr);
  const h = Math.ceil(G.H * G.dpr);
  const r = rnd(seed);
  // Los degradados son manchas suaves: se pintan a un cuarto de tamaño y se amplían (16 veces
  // menos píxeles, a la vista igual). Las estrellas sí van a resolución completa.
  const lw = Math.ceil(w / 4);
  const lh = Math.ceil(h / 4);
  const low = canvas(lw, lh);
  const l = low.getContext('2d');
  const wash = (x, y, y0, r0, r1, ...stops) => {
    const gr = l.createRadialGradient(x, y0, r0, x, y, r1);
    stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col));
    l.fillStyle = gr;
    l.fillRect(0, 0, lw, lh);
  };
  const far = Math.hypot(lw, lh);
  wash(lw * 0.5, lh * 0.5, lh * 0.42, 0, far * 0.62, c0, c1, c2);
  // velos de color suaves
  for (let i = 0; i < 5; i++) {
    const x = r() * lw;
    const y = r() * lh;
    wash(x, y, y, 0, (0.25 + r() * 0.35) * Math.max(lw, lh), starTint.replace('A', '.07'), starTint.replace('A', '0'));
  }
  const c = canvas(w, h);
  const g = c.getContext('2d');
  g.drawImage(low, 0, 0, w, h);
  const n = Math.round(stars * (w * h) / (1600 * 900 * G.dpr * G.dpr) + 80);
  // estrellas con el mismo estilo realista que el menú y la partida (starfield.js); el tono
  // de la sección lo dan el degradado y los velos
  bakeSectionStars(g, w, h, G.dpr, n, r);
  g.globalAlpha = 1;
  l.clearRect(0, 0, lw, lh);
  wash(lw / 2, lh / 2, lh / 2, Math.min(lw, lh) * 0.35, far * 0.6, 'rgba(0,0,0,0)', 'rgba(0,0,0,.55)');
  g.drawImage(low, 0, 0, w, h);
  return c;
}

const glowCache = baked(new Map());
function glow(col) {
  let c = glowCache.get(col);
  if (c) return c;
  c = canvas(64, 64);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.22, col);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowCache.set(col, c);
  return c;
}
const dot = (ctx, col, x, y, r, a) => {
  if (a <= 0.01) return;
  ctx.globalAlpha = a;
  ctx.drawImage(glow(col), x - r, y - r, r * 2, r * 2);
};

// Partículas que suben (oro, destellos) — posiciones deterministas por índice
function rising(ctx, W, H, m, rt, n, col, speed, size, seed) {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r1 = Math.sin(i * 12.9898 + seed) * 43758.5453;
    const fx = r1 - Math.floor(r1);
    const r2 = Math.sin(i * 78.233 + seed) * 12345.678;
    const ph = r2 - Math.floor(r2);
    const p = (rt * speed * (0.6 + fx * 0.8) + ph) % 1;
    const x = (fx * W) + Math.sin(rt * 0.7 + i) * m * 0.01;
    const y = H * (1.05 - p * 1.15);
    dot(ctx, col, x, y, m * size * (0.6 + fx), Math.sin(p * Math.PI) * 0.9);
  }
  ctx.globalCompositeOperation = 'source-over';
}

const SCENES = {
  // ─── Bahía de lanzamiento ────────────────────────────────────────────────────
  hangar: {
    base: (G) => bake(G, 11, '#0b1630', '#060b1c', '#02040b', 'rgba(56,189,248,A)'),
    draw(ctx, W, H, m, rt) {
      // Arco de la estación (anillo enorme visto desde dentro, abajo)
      const cx = W * 0.5;
      const cy = H * 1.9;
      const R = H * 1.25;
      ctx.lineWidth = m * 0.05;
      ctx.strokeStyle = 'rgba(30,41,59,.95)';
      ctx.beginPath();
      ctx.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.lineWidth = m * 0.004;
      ctx.strokeStyle = 'rgba(56,189,248,.35)';
      ctx.beginPath();
      ctx.arc(cx, cy, R - m * 0.025, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      // ventanas iluminadas a lo largo del arco
      for (let i = 0; i < 46; i++) {
        const a = Math.PI * 1.17 + (i / 46) * Math.PI * 0.66;
        const on = Math.sin(i * 7.1) > -0.3;
        if (!on) continue;
        const x = cx + Math.cos(a) * (R + m * 0.004);
        const y = cy + Math.sin(a) * (R + m * 0.004);
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(rt * 0.8 + i);
        ctx.fillStyle = i % 5 ? '#fde68a' : '#67e8f9';
        ctx.fillRect(x - m * 0.003, y - m * 0.002, m * 0.006, m * 0.004);
      }
      ctx.globalAlpha = 1;
      // Balizas de aproximación (parpadeo alterno) y luz de pista que avanza
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 1.2 + (i / 8) * Math.PI * 0.6;
        const x = cx + Math.cos(a) * (R - m * 0.06);
        const y = cy + Math.sin(a) * (R - m * 0.06);
        const on = (Math.floor(rt * 2) + i) % 2 === 0 ? 1 : 0.15;
        dot(ctx, i % 2 ? '#f43f5e' : '#34d399', x, y, m * 0.012, on);
      }
      const k = (rt * 0.25) % 1;
      const a = Math.PI * 1.2 + k * Math.PI * 0.6;
      dot(ctx, '#67e8f9', cx + Math.cos(a) * (R - m * 0.03), cy + Math.sin(a) * (R - m * 0.03), m * 0.03, 0.8);
      ctx.globalCompositeOperation = 'source-over';
      // Rejilla de suelo en perspectiva (luz de la bahía)
      ctx.strokeStyle = 'rgba(56,189,248,.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = -10; i <= 10; i++) {
        ctx.moveTo(W * 0.5 + i * W * 0.02, H * 0.62);
        ctx.lineTo(W * 0.5 + i * W * 0.12, H * 1.02);
      }
      for (let j = 0; j < 7; j++) {
        const y = H * (0.62 + ((j + (rt * 0.15) % 1) / 7) ** 2 * 0.4);
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
    },
  },

  // ─── Salón de trofeos ────────────────────────────────────────────────────────
  achievements: {
    base: (G) => bake(G, 23, '#2a1a05', '#120b18', '#05030a', 'rgba(251,191,36,A)'),
    draw(ctx, W, H, m, rt) {
      // Medalla hexagonal gigante que gira muy despacio
      const cx = W * 0.82;
      const cy = H * 0.3;
      const R = m * 0.36;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rt * 0.03);
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = `rgba(251,191,36,${0.12 - k * 0.03})`;
        ctx.lineWidth = m * (0.004 - k * 0.001);
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * TAU + Math.PI / 6;
          ctx.lineTo(Math.cos(a) * R * (1 - k * 0.16), Math.sin(a) * R * (1 - k * 0.16));
        }
        ctx.stroke();
      }
      ctx.restore();
      // Constelación dorada (laurel) que respira, con enlaces que se encienden en ola
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const side = i < 8 ? -1 : 1;
        const j = i % 8;
        const a = Math.PI * 0.5 + side * (0.35 + j * 0.3);
        const rr = m * (0.26 + (j % 2) * 0.025);
        pts.push([W * 0.2 + Math.cos(a) * rr, H * 0.62 - Math.sin(a) * rr * 0.9 + Math.sin(rt * 0.6 + i) * m * 0.004]);
      }
      ctx.lineWidth = Math.max(1, m * 0.0015);
      for (let i = 0; i < 15; i++) {
        if (i === 7) continue;
        const w = 0.5 + 0.5 * Math.sin(rt * 1.4 - i * 0.6);
        ctx.strokeStyle = `rgba(253,230,138,${0.08 + w * 0.22})`;
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      pts.forEach(([x, y], i) => dot(ctx, '#fbbf24', x, y, m * 0.014, 0.55 + 0.4 * Math.sin(rt * 2 + i * 1.3)));
      ctx.globalCompositeOperation = 'source-over';
      rising(ctx, W, H, m, rt, 40, '#fbbf24', 0.05, 0.006, 3);
    },
  },

  // ─── Centro de operaciones ───────────────────────────────────────────────────
  missions: {
    base: (G) => bake(G, 37, '#04251f', '#03121a', '#01060a', 'rgba(52,211,153,A)'),
    draw(ctx, W, H, m, rt) {
      const cx = W * 0.8;
      const cy = H * 0.72;
      const R = m * 0.5;
      ctx.strokeStyle = 'rgba(52,211,153,.14)';
      ctx.lineWidth = 1;
      for (let k = 1; k <= 4; k++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (R * k) / 4, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - R, cy);
      ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R);
      ctx.lineTo(cx, cy + R);
      ctx.stroke();
      // Barrido del radar con estela
      const a = rt * 0.9;
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(52,211,153,${0.16 * (1 - i / 24)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R, a - (i + 1) * 0.03, a - i * 0.03);
        ctx.closePath();
        ctx.fill();
      }
      // Contactos: se iluminan cuando el barrido pasa sobre ellos
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        const ba = (i * 2.4) % TAU;
        const br = R * (0.25 + ((i * 0.37) % 0.7));
        const d = (((a - ba) % TAU) + TAU) % TAU;
        const k = Math.max(0, 1 - d / 2.2);
        dot(ctx, i % 3 ? '#34d399' : '#fbbf24', cx + Math.cos(ba) * br, cy + Math.sin(ba) * br, m * 0.016, 0.15 + k * 0.85);
      }
      ctx.globalCompositeOperation = 'source-over';
      // Rejilla táctica tenue
      ctx.strokeStyle = 'rgba(52,211,153,.05)';
      ctx.beginPath();
      const step = m * 0.08;
      for (let x = (rt * 6) % step; x < W; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (let y = 0; y < H; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
    },
  },

  // ─── Archivo de datos ────────────────────────────────────────────────────────
  archive: {
    base: (G) => bake(G, 51, '#0a1a3a', '#060d22', '#02040c', 'rgba(125,211,252,A)'),
    draw(ctx, W, H, m, rt) {
      // Holograma: esfera de malla que gira (proyección 3D simple)
      const cx = W * 0.83;
      const cy = H * 0.5;
      const R = m * 0.3;
      const ry = rt * 0.25;
      ctx.strokeStyle = 'rgba(125,211,252,.22)';
      ctx.lineWidth = 1;
      for (let lat = -3; lat <= 3; lat++) {
        const phi = (lat / 4) * (Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(cx, cy + Math.sin(phi) * R, Math.cos(phi) * R, Math.cos(phi) * R * 0.22, 0, 0, TAU);
        ctx.stroke();
      }
      for (let lo = 0; lo < 8; lo++) {
        const th = (lo / 8) * Math.PI + ry;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.abs(Math.cos(th)) * R, R, 0, 0, TAU);
        ctx.stroke();
      }
      // Línea de escaneo
      const sy = cy - R + ((rt * 0.35) % 1) * R * 2;
      const hw = Math.sqrt(Math.max(0, R * R - (sy - cy) ** 2));
      ctx.strokeStyle = 'rgba(165,243,252,.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - hw, sy);
      ctx.lineTo(cx + hw, sy);
      ctx.stroke();
      // Columnas de datos que caen (bloques)
      ctx.fillStyle = 'rgba(125,211,252,.35)';
      const cols = Math.floor(W / (m * 0.05));
      for (let i = 0; i < cols; i++) {
        if (i % 3) continue;
        const x = i * m * 0.05;
        const sp = 0.05 + ((i * 7) % 5) * 0.02;
        for (let k = 0; k < 6; k++) {
          const p = (rt * sp + k / 6 + i * 0.13) % 1;
          ctx.globalAlpha = (1 - p) * 0.5;
          ctx.fillRect(x, p * H, m * 0.006, m * 0.012 * (1 + (k % 3)));
        }
      }
      ctx.globalAlpha = 1;
    },
  },

  // ─── Podio ───────────────────────────────────────────────────────────────────
  ranking: {
    base: (G) => bake(G, 67, '#26103a', '#120a24', '#05030c', 'rgba(244,114,182,A)'),
    draw(ctx, W, H, m, rt) {
      // Haces de luz desde abajo que barren
      ctx.globalCompositeOperation = 'lighter';
      const beams = [[0.18, '#f472b6'], [0.5, '#fbbf24'], [0.82, '#38bdf8']];
      beams.forEach(([fx, col], i) => {
        const a = -Math.PI / 2 + Math.sin(rt * 0.35 + i * 2) * 0.25;
        const x = W * fx;
        const y = H * 1.02;
        const L = H * 1.1;
        const gr = ctx.createLinearGradient(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L);
        gr.addColorStop(0, `${col}55`);
        gr.addColorStop(1, `${col}00`);
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a - 0.06) * L, y + Math.sin(a - 0.06) * L);
        ctx.lineTo(x + Math.cos(a + 0.06) * L, y + Math.sin(a + 0.06) * L);
        ctx.closePath();
        ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';
      // Siluetas del podio
      const bw = m * 0.16;
      [[0.5, 0.2], [0.5 - bw / W * 1.05, 0.14], [0.5 + bw / W * 1.05, 0.1]].forEach(([fx, hh]) => {
        const x = W * fx - bw / 2;
        const h = m * hh;
        const gr = ctx.createLinearGradient(0, H - h, 0, H);
        gr.addColorStop(0, 'rgba(148,163,184,.16)');
        gr.addColorStop(1, 'rgba(148,163,184,.02)');
        ctx.fillStyle = gr;
        ctx.fillRect(x, H - h, bw, h);
        ctx.fillStyle = 'rgba(251,191,36,.25)';
        ctx.fillRect(x, H - h, bw, 2);
      });
      rising(ctx, W, H, m, rt, 34, '#f9a8d4', 0.07, 0.005, 9);
    },
  },

  // ─── Sala de máquinas ────────────────────────────────────────────────────────
  settings: {
    base: (G) => bake(G, 83, '#111827', '#0a0f1c', '#03050b', 'rgba(148,163,184,A)'),
    draw(ctx, W, H, m, rt) {
      const gear = (cx, cy, R, teeth, rot, a) => {
        ctx.strokeStyle = `rgba(148,163,184,${a})`;
        ctx.lineWidth = Math.max(1, m * 0.002);
        ctx.beginPath();
        for (let i = 0; i <= teeth * 2; i++) {
          const t = rot + (i / (teeth * 2)) * TAU;
          const rr = i % 2 ? R : R * 0.9;
          ctx.lineTo(cx + Math.cos(t) * rr, cy + Math.sin(t) * rr);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.35, 0, TAU);
        ctx.stroke();
        for (let i = 0; i < 5; i++) {
          const t = rot + (i / 5) * TAU;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(t) * R * 0.35, cy + Math.sin(t) * R * 0.35);
          ctx.lineTo(cx + Math.cos(t) * R * 0.85, cy + Math.sin(t) * R * 0.85);
          ctx.stroke();
        }
      };
      const R1 = m * 0.32;
      gear(W * 0.88, H * 0.85, R1, 28, rt * 0.08, 0.2);
      gear(W * 0.88 - R1 * 1.42, H * 0.85 - R1 * 0.55, R1 * 0.55, 15, -rt * 0.08 * (28 / 15) + 0.1, 0.16);
      gear(W * 0.1, H * 0.15, m * 0.2, 20, -rt * 0.05, 0.12);
      // Trazas de circuito con un pulso que las recorre
      ctx.strokeStyle = 'rgba(56,189,248,.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const y = H * (0.2 + i * 0.12);
        ctx.moveTo(0, y);
        ctx.lineTo(W * 0.25, y);
        ctx.lineTo(W * 0.3, y + m * 0.04);
        ctx.lineTo(W * 0.45, y + m * 0.04);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const p = (rt * 0.2 + i * 0.17) % 1;
        const y = H * (0.2 + i * 0.12);
        const x = p * W * 0.45;
        const yy = x < W * 0.25 ? y : y + m * 0.04 * Math.min(1, (x - W * 0.25) / (W * 0.05));
        dot(ctx, '#38bdf8', x, yy, m * 0.01, 0.7 * Math.sin(p * Math.PI));
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  // ─── Simulador de entrenamiento ──────────────────────────────────────────────
  howto: {
    base: (G) => bake(G, 97, '#0a1f3a', '#071226', '#02050d', 'rgba(34,211,238,A)', 160),
    draw(ctx, W, H, m, rt) {
      // Rejilla de plano
      ctx.strokeStyle = 'rgba(34,211,238,.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const step = m * 0.05;
      for (let x = 0; x < W; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (let y = 0; y < H; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
      // Esquema de la órbita: planeta, anillo de saturación, radio de escape giratorio
      const cx = W * 0.5;
      const cy = H * 0.5;
      const U = m * 0.85;
      ctx.strokeStyle = 'rgba(34,211,238,.35)';
      ctx.beginPath();
      ctx.arc(cx, cy, U * 0.065, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(34,211,238,.05)';
      ctx.beginPath();
      ctx.arc(cx, cy, U * 0.32, 0, TAU);
      ctx.arc(cx, cy, U * 0.15, 0, TAU, true);
      ctx.fill();
      ctx.strokeStyle = 'rgba(34,211,238,.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, U * 0.32, 0, TAU);
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rt * 0.05);
      ctx.setLineDash([m * 0.01, m * 0.02]);
      ctx.strokeStyle = 'rgba(192,132,252,.3)';
      ctx.beginPath();
      ctx.arc(0, 0, U * 0.46, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // Nave de práctica que orbita y lanza un pulso de vez en cuando
      const a = rt * 0.4;
      const sx = cx + Math.cos(a) * U * 0.25;
      const sy = cy + Math.sin(a) * U * 0.25;
      ctx.globalCompositeOperation = 'lighter';
      dot(ctx, '#22d3ee', sx, sy, m * 0.02, 0.9);
      const p = (rt * 0.5) % 1;
      ctx.strokeStyle = `rgba(34,211,238,${0.5 * (1 - p)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, m * (0.02 + p * 0.08), 0, TAU);
      ctx.stroke();
      // Piezas de práctica que salen expulsadas
      for (let i = 0; i < 5; i++) {
        const k = (rt * 0.15 + i / 5) % 1;
        const b = i * 1.3;
        const r = U * (0.18 + k * 0.32);
        dot(ctx, i % 2 ? '#fbbf24' : '#f43f5e', cx + Math.cos(b) * r, cy + Math.sin(b) * r, m * 0.01, (1 - k) * 0.8);
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  },
};

const bases = baked(new Map()); // escena → base horneada (se reconstruye al cambiar tamaño)
let sizeKey = '';
export const SECTION_SCENES = Object.keys(SCENES);

export function resetSections(G) {
  sizeKey = `${G.W}x${G.H}x${G.dpr}`;
  bases.clear();
}

// Dibuja la escena de la sección `id` (píxeles de dispositivo) con su visibilidad `alpha`
export function drawSection(ctx, G, rt, id, alpha) {
  const S = SCENES[id];
  if (!S || alpha <= 0.003) return;
  const key = `${G.W}x${G.H}x${G.dpr}`;
  if (key !== sizeKey) resetSections(G);
  let base = bases.get(id);
  if (!base) {
    if (bases.size >= 3) bases.delete(bases.keys().next().value);
    base = S.base(G);
    bases.set(id, base);
  }
  const W = G.W * G.dpr;
  const H = G.H * G.dpr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.drawImage(base, 0, 0, W, H);
  ctx.save();
  drawScaled(ctx, S, W, H, Math.min(W, H), rt, alpha);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// Envoltura de ctx que multiplica cada globalAlpha por la visibilidad de la escena
function drawScaled(ctx, S, W, H, m, rt, k) {
  if (k >= 0.999) {
    S.draw(ctx, W, H, m, rt);
    return;
  }
  const desc = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalAlpha');
  Object.defineProperty(ctx, 'globalAlpha', {
    configurable: true,
    get() { return desc.get.call(this) / k; },
    set(v) { desc.set.call(this, v * k); },
  });
  ctx.globalAlpha = 1;
  try {
    S.draw(ctx, W, H, m, rt);
  } finally {
    delete ctx.globalAlpha;
  }
}
