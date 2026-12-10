// Misiles compartidos (carga del Golden Titan y andanada): guiado suave con giro limitado,
// modelo detallado, humo y explosión rica que cambia con el material y el tamaño del blanco.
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

// Estela: núcleo caliente que se enfría a humo gris
export function drawTrail(ctx, tr, lw, flame) {
  for (let i = 2; i < tr.length; i += 2) {
    const k = 1 - i / tr.length;
    ctx.globalAlpha = (i < 8 ? 0.7 : 0.35) * k;
    ctx.strokeStyle = i < 6 ? '#fff7ed' : i < 12 ? flame : 'rgba(168,162,158,1)';
    ctx.lineWidth = lw * (i < 6 ? 1.2 : 1 + (1 - k) * 3.2);
    ctx.beginPath();
    ctx.moveTo(tr[i - 2], tr[i - 1]);
    ctx.lineTo(tr[i], tr[i + 1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// Modelo: ojiva con sensor, cuerpo dorado con banda, aletas en cruz, tobera y llama que
// parpadea. s = semilongitud; lit = motor encendido; seed desfasa el parpadeo.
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
    ctx.fillStyle = c.flame;
    ctx.beginPath();
    ctx.moveTo(-s * 1.05, -s * 0.24);
    ctx.lineTo(-s * (2.6 * fl), 0);
    ctx.lineTo(-s * 1.05, s * 0.24);
    ctx.fill();
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.moveTo(-s * 1.05, -s * 0.14);
    ctx.lineTo(-s * (1.7 * fl), 0);
    ctx.lineTo(-s * 1.05, s * 0.14);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  // aletas traseras y canards
  ctx.fillStyle = '#57534e';
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, -s * 0.26);
  ctx.lineTo(-s * 1.15, -s * 0.66);
  ctx.lineTo(-s * 1.02, -s * 0.26);
  ctx.moveTo(-s * 0.55, s * 0.26);
  ctx.lineTo(-s * 1.15, s * 0.66);
  ctx.lineTo(-s * 1.02, s * 0.26);
  ctx.fill();
  ctx.fillStyle = '#78716c';
  ctx.fillRect(s * 0.25, -s * 0.38, s * 0.2, s * 0.76);
  // tobera
  ctx.fillStyle = '#292524';
  ctx.fillRect(-s * 1.12, -s * 0.2, s * 0.16, s * 0.4);
  // cuerpo
  const bg = ctx.createLinearGradient(0, -s * 0.28, 0, s * 0.28);
  bg.addColorStop(0, '#fef3c7');
  bg.addColorStop(0.45, c.a);
  bg.addColorStop(1, '#78350f');
  ctx.fillStyle = bg;
  ctx.fillRect(-s * 0.98, -s * 0.26, s * 1.55, s * 0.52);
  ctx.fillStyle = 'rgba(28,25,23,.75)';
  ctx.fillRect(-s * 0.2, -s * 0.26, s * 0.1, s * 0.52);
  // ojiva roja con sensor
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(s * 0.57, -s * 0.26);
  ctx.quadraticCurveTo(s * 1.3, 0, s * 0.57, s * 0.26);
  ctx.fill();
  ctx.fillStyle = '#fecaca';
  ctx.fillRect(s * 0.95, -s * 0.05, s * 0.12, s * 0.1);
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
