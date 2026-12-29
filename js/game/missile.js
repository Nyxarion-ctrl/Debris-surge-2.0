// Misiles compartidos (carga del Golden Titan y andanada): guiado suave con giro limitado,
// modelo detallado, humo y explosión rica que cambia con el material y el tamaño del blanco.
import { baked } from '../core/baked.js';
import { emit } from '../core/events.js';
import { burst, ring, shard, cloud } from './particles.js';
import { glowDot } from './sprites.js';
import { rand, TAU } from './physics.js';

// Guiado: gira la velocidad hacia el blanco a una velocidad angular máxima (rad/s) con un
// poco de anticipación; sin blanco sigue recto. Nada de giros bruscos ni temblor.
export function steer(m, tx, ty, dt, maxTurn, speed) {
  const v = Math.hypot(m.vx, m.vy) || 1e-6;
  let a = Math.atan2(m.vy, m.vx);
  if (tx !== null) {
    let da = Math.atan2(ty - m.y, tx - m.x) - a;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    // giro proporcional con techo: curva natural que se endereza al alinearse
    const turn = Math.max(-maxTurn * dt, Math.min(maxTurn * dt, da * Math.min(1, dt * 9)));
    a += turn;
  }
  const sp = speed ?? v;
  m.vx = Math.cos(a) * sp;
  m.vy = Math.sin(a) * sp;
}

// Humo: soltar una bocanada cada cierto tiempo (barato: pocas nubes por misil)
export function smoke(m, dt, every = 0.07) {
  if ((m.smokeT = (m.smokeT ?? 0) - dt) > 0) return;
  m.smokeT = every;
  const v = Math.hypot(m.vx, m.vy) || 1;
  cloud(m.x - (m.vx / v) * 0.008, m.y - (m.vy / v) * 0.008, -m.vx * 0.05, -m.vy * 0.05, 0.003, 0.012, '#a8a29e', 0.5, 0.22);
}

// Zumbido en vuelo: un grano de siseo cada ~0.1 s cuyo volumen depende de cuántos vuelan
let hissT = 0;
export function flightHiss(n, dt, x = 0) {
  if (n <= 0 || (hissT -= dt) > 0) return;
  hissT = 0.1;
  emit('abilityFx', { kind: 'mflight', n, x });
}

// Estela: núcleo caliente que se enfría a humo gris. Antes era un trazo por tramo (13 por
// misil); ahora 5 tramos de estilo uniforme (núcleo, llama viva, llama, humo, humo ancho),
// cada uno UN trazo con el brillo y el grosor medios de sus tramos: misma lectura, la
// andanada del Titan pasa de cientos de órdenes a unas decenas.
const MBANDS = [[2, 6], [6, 8], [8, 12], [12, 20], [20, 999]];
// En PC (le sobra rendimiento) la estela vuelve a ser fina: un trazo por tramo, con su
// degradado de brillo y grosor tramo a tramo. Las bandas quedan para celular y tableta.
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export function drawTrail(ctx, tr, lw, flame) {
  const n = tr.length;
  if (n < 4) return;
  if (!TOUCH) {
    for (let i = 2; i < n; i += 2) {
      const k = 1 - i / n;
      ctx.globalAlpha = (i < 8 ? 0.7 : 0.35) * k;
      ctx.strokeStyle = i < 6 ? '#fff7ed' : i < 12 ? flame : 'rgba(168,162,158,1)';
      ctx.lineWidth = lw * (i < 6 ? 1.2 : 1 + (1 - k) * 3.2);
      ctx.beginPath();
      ctx.moveTo(tr[i - 2], tr[i - 1]);
      ctx.lineTo(tr[i], tr[i + 1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return;
  }
  for (const [i0, i1raw] of MBANDS) {
    const i1 = Math.min(i1raw, n);
    if (i0 >= i1) break;
    // tramo representativo (centro de la banda) para color, brillo y grosor
    let im = Math.round((i0 + i1 - 2) / 4) * 2;
    if (im < i0) im = i0;
    const k = 1 - im / n;
    ctx.globalAlpha = (im < 8 ? 0.7 : 0.35) * k;
    ctx.strokeStyle = im < 6 ? '#fff7ed' : im < 12 ? flame : 'rgba(168,162,158,1)';
    ctx.lineWidth = lw * (im < 6 ? 1.2 : 1 + (1 - k) * 3.2);
    ctx.beginPath();
    ctx.moveTo(tr[i0 - 2], tr[i0 - 1]);
    for (let i = i0; i < i1; i += 2) ctx.lineTo(tr[i], tr[i + 1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Celular: las estelas de TODOS los misiles de una andanada, banda a banda. Todas comparten
// color, brillo y grosor, así que son 5 trazos en total y no 5 por misil (hasta 90)
export function drawTrails(ctx, list, lw, flame) {
  if (!TOUCH) {
    for (const m of list) if (m.on) drawTrail(ctx, m.trail, lw, flame);
    return;
  }
  const N = 28;
  for (const [i0, i1raw] of MBANDS) {
    let any = false;
    ctx.beginPath();
    for (const m of list) {
      const tr = m.trail;
      const i1 = Math.min(i1raw, tr.length);
      if (!m.on || tr.length < 4 || i0 >= i1) continue;
      any = true;
      ctx.moveTo(tr[i0 - 2], tr[i0 - 1]);
      for (let i = i0; i < i1; i += 2) ctx.lineTo(tr[i], tr[i + 1]);
    }
    if (!any) continue;
    const im = Math.round((i0 + Math.min(i1raw, N) - 2) / 4) * 2;
    const k = 1 - im / N;
    ctx.globalAlpha = (im < 8 ? 0.7 : 0.35) * k;
    ctx.strokeStyle = im < 6 ? '#fff7ed' : im < 12 ? flame : 'rgba(168,162,158,1)';
    ctx.lineWidth = lw * (im < 6 ? 1.2 : 1 + (1 - k) * 3.2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Trazos por bandas para cualquier estela de proyectil (carga orbital): `style(f)` fija el
// color, el brillo y el grosor para la frescura f (1 = cabeza → 0 = cola); cada banda es un
// trazo. bands = cuántas bandas (3 por defecto) en vez de un trazo por tramo.
export function bandTrail(ctx, tr, bands, style) {
  const n = tr.length;
  if (n < 4) return;
  const seg = (n - 2) / 2; // tramos
  const per = TOUCH ? Math.max(1, Math.ceil(seg / bands)) : 1; // PC: un trazo por tramo (fino)
  for (let b = 0; b * per < seg; b++) {
    const s0 = b * per;
    const s1 = Math.min(seg, s0 + per);
    const im = 2 + ((s0 + s1 - 1) / 2) * 2; // índice medio
    style(1 - im / n, im);
    ctx.beginPath();
    ctx.moveTo(tr[s0 * 2], tr[s0 * 2 + 1]);
    for (let i = s0 + 1; i <= s1; i++) ctx.lineTo(tr[i * 2], tr[i * 2 + 1]);
    ctx.stroke();
  }
}

// Modelo: ojiva con sensor, cuerpo dorado con banda, aletas en cruz, tobera y llama que
// parpadea. s = semilongitud; lit = motor encendido; seed desfasa el parpadeo.
// El cuerpo (aletas, tobera, cuerpo con degradado, banda, ojiva y sensor) se hornea UNA vez
// por color y tamaño en pantalla y se pega con una sola orden; la llama (que parpadea) va
// encima como imagen estirada. 3 órdenes por misil en vez de ~10 (y sin crear un degradado
// nuevo por misil y fotograma).
const BODY = baked(new Map());
const FLAME = baked(new Map());
const BX0 = -1.2;
const BX1 = 1.35;
const BY = 0.7;
function bodySprite(c, px) {
  const key = c.a + px;
  let cv = BODY.get(key);
  if (cv) return cv;
  const u = px; // px por unidad de s
  cv = document.createElement('canvas');
  cv.width = Math.ceil((BX1 - BX0) * u) + 2;
  cv.height = Math.ceil(BY * 2 * u) + 2;
  const g = cv.getContext('2d');
  g.setTransform(u, 0, 0, u, -BX0 * u + 1, BY * u + 1);
  // dardo de una pieza: grafito, dos planos de oro, aletas sueltas y la carga encendida
  const P = (p, f) => {
    g.beginPath();
    for (let q = 0; q < p.length; q += 2) g.lineTo(p[q], p[q + 1]);
    g.closePath();
    g.fillStyle = f;
    g.fill();
  };
  for (const s of [-1, 1]) {
    P([-0.5, s * 0.3, -1.05, s * 0.66, -1.15, s * 0.44, -0.9, s * 0.28], s < 0 ? '#fff3c4' : '#9c6a10');
    P([0.45, s * 0.26, 0.15, s * 0.44, 0.05, s * 0.28], '#e7e0d6');
  }
  P([-1, -0.2, 0.6, -0.24, 1.3, 0, 0.6, 0.24, -1, 0.2], '#1c1a18');
  P([-0.92, -0.2, 0.6, -0.24, 1.3, 0, -0.92, -0.03], '#fff3c4');
  P([-0.92, 0.2, 0.6, 0.24, 1.3, 0, -0.92, 0.03], c.a);
  P([-0.3, -0.24, -0.12, -0.24, -0.02, 0, -0.12, 0.24, -0.3, 0.24, -0.2, 0], '#1c1a18');
  P([0.72, -0.1, 1.16, 0, 0.72, 0.1], '#fb923c');
  P([-1.02, -0.13, -0.86, -0.13, -0.86, 0.13, -1.02, 0.13], '#fff7ed');
  if (BODY.size > 24) BODY.clear();
  BODY.set(key, cv);
  return cv;
}
// Llama (dos lenguas: color y núcleo claro), de la tobera hacia atrás; se estira con el
// parpadeo. Horneada a 64×24 px por color.
function flameSprite(col) {
  let cv = FLAME.get(col);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 24;
  const g = cv.getContext('2d');
  // x: 0 = punta (2,6 s detrás), 64 = tobera (1,05 s); y: ±0,24 s → ±12 px
  const X = (v) => ((2.6 - v) / (2.6 - 1.05)) * 64;
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(X(1.05), 0);
  g.lineTo(X(2.6), 12);
  g.lineTo(X(1.05), 24);
  g.fill();
  g.fillStyle = '#fff7ed';
  g.beginPath();
  g.moveTo(X(1.05), 12 - 7);
  g.lineTo(X(1.7), 12);
  g.lineTo(X(1.05), 12 + 7);
  g.fill();
  FLAME.set(col, cv);
  return cv;
}
export function drawMissile(ctx, x, y, a, s, c, rt, seed = 0, lit = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  if (lit) {
    const fl = 1 + Math.sin(rt * 55 + seed * 13) * 0.18 + Math.sin(rt * 31 + seed * 7) * 0.12;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.85;
    const g = s * 2.8 * fl;
    ctx.drawImage(glowDot(c.flame), -s * 1.6 - g, -g, g * 2, g * 2);
    const L = s * Math.max(0.2, 2.6 * fl - 1.05);
    ctx.drawImage(flameSprite(c.flame), -s * 1.05 - L, -s * 0.24, L, s * 0.48);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  // cuerpo horneado al tamaño en pantalla (px por unidad de s, redondeado)
  const m = ctx.getTransform();
  const px = Math.max(6, Math.round((Math.hypot(m.a, m.b) * s) / 2) * 2);
  const img = bodySprite(c, px);
  const k = 1 / px;
  ctx.drawImage(img, (BX0 - k) * s, (-BY - k) * s, img.width * k * s, img.height * k * s);
  ctx.restore();
}

// Explosión según material ('rock', 'toxic', 'metal', 'heavy', 'crystal') y tamaño del
// blanco: destello, bola de fuego, onda expansiva, chispas, restos y humo.
// Presupuesto fijo de partículas (las pools ya tienen tope global).
const MAT = {
  rock: { spark: '#fdba74', debris: ['#57534e', '#78716c', '#44403c'], shape: 'rock', smoke: '#78716c' },
  toxic: { spark: '#d9f99d', debris: ['#365314', '#a3e635'], shape: 'quad', smoke: '#84cc16', gas: true },
  metal: { spark: '#fde68a', debris: ['#94a3b8', '#64748b', '#e2e8f0'], shape: 'sliver', smoke: '#57534e' },
  heavy: { spark: '#fde68a', debris: ['#4c1d95', '#64748b', '#a78bfa'], shape: 'quad', smoke: '#475569' },
  crystal: { spark: '#a5f3fc', debris: ['#a5f3fc', '#22d3ee'], shape: 'sliver', smoke: '#334155', glow: true },
};
export function explode(x, y, R, mat = 'metal', size = 1, flame = '#fb923c') {
  const m = MAT[mat] ?? MAT.metal;
  const k = Math.max(0.7, Math.min(1.8, size));
  burst(x, y, '#ffffff', 1, 0.001, R * 0.9 * k, 0.12); // destello
  burst(x, y, flame, 7, 0.18 * k, R * 0.28, 0.4); // bola de fuego
  burst(x, y, m.spark, 6, 0.42 * k, 0.005, 0.35); // chispas rápidas
  ring(x, y, '#fff7ed', R * 0.2, R * 4.5 * k, 0.28, 0.004); // onda de choque
  for (let i = 0; i < 4; i++) {
    const a = rand(0, TAU);
    const v = rand(0.12, 0.3) * k;
    shard(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.004 * k, m.debris[i % m.debris.length], m.shape, 0.7, !!m.glow);
  }
  cloud(x, y, 0, 0, R * 0.3, R * (m.gas ? 1.6 : 0.9) * k, m.smoke, m.gas ? 1.2 : 0.8, m.gas ? 0.4 : 0.3);
  emit('abilityFx', { kind: 'blast', mat, size: k, x });
}
