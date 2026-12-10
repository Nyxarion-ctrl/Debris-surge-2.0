// Habilidades especiales de las 10 unidades. Actúan sobre el MISMO debris del juego (no hay
// un segundo sistema): empujan, congelan, atraen, recogen o desintegran piezas reales.
//
// Funcionan sobre un "mundo" W que adapta el juego (js/game/player.js) o la demo del hangar
// (js/ui/demo.js), así la demostración ejecuta exactamente la misma habilidad:
//   W.sat {x, y} · W.debris [] · W.active(d) · W.kill(d) desintegrar con puntos
//   W.collect(d) recoger con puntos · W.launch(d) lanzar (cuenta para carambolas/expulsión)
//   W.mod(src, mods, dur) modificador temporal · W.fx(kind, x, y) aviso para sonido/efectos
//
// Cada habilidad: start(W, ab) → estado · update(W, st, ab, dt) → false al terminar
//                 end?(W, st, ab) · draw(ctx, W, st, ab, rt, lw, c) en coordenadas de mundo
import { glowDot } from './sprites.js';
import { rgba } from './color.js';
import { TAU, radialImpulse, attract, damp } from './physics.js';
import { zigzag, hiveDrone } from './ship.js';
import { MODELS, WARDEN_BAYS } from './art/ships.js';
import { springTo, dashTo, turnTo, separate, slot } from './drone.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Distancia de un punto al segmento AB
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const L2 = dx * dx + dy * dy || 1e-9;
  const k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
  return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
}

// Empuje hacia fuera desde el planeta (lo que expulsa de la órbita)
function outward(d, f) {
  const r = Math.hypot(d.x, d.y) || 1e-6;
  d.vx += (d.x / r) * (f / d.mass);
  d.vy += (d.y / r) * (f / d.mass);
}

// Punto del dibujo de la nave (unidades de modelo) llevado al mundo: sigue su giro y escala
function shipPoint(W, model, px, py) {
  const u = (W.shipU ?? 0.02) * (MODELS[model]?.scale ?? 1);
  const r = W.sat.rot ?? 0;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: W.sat.x + (px * c - py * s) * u, y: W.sat.y + (px * s + py * c) * u, rot: r };
}

function glow(ctx, color, x, y, r, a = 1) {
  ctx.globalAlpha = a;
  ctx.drawImage(glowDot(color), x - r, y - r, r * 2, r * 2);
}

export const ABILITIES = {
  // ─── ORBITAL RECON · Onda de choque: un frente que viaja y empuja lo que alcanza ───
  shockwave: {
    start: (W) => ({ t: 0, x: W.sat.x, y: W.sat.y, r: 0, hit: new Set() }),
    update(W, st, ab, dt) {
      st.t += dt;
      st.r = ab.radius * Math.min(1, st.t / (ab.dur * 0.8)) ** 0.7;
      for (const d of W.debris) {
        if (!W.active(d) || st.hit.has(d)) continue;
        const k = Math.hypot(d.x - st.x, d.y - st.y);
        if (k > st.r + d.r) continue;
        st.hit.add(d);
        const s = (ab.force * (1 - (k / ab.radius) * 0.5)) / d.mass;
        d.vx += ((d.x - st.x) / (k || 1e-6)) * s;
        d.vy += ((d.y - st.y) / (k || 1e-6)) * s;
        W.launch(d);
      }
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const k = st.t / ab.dur;
      ctx.globalCompositeOperation = 'lighter';
      for (const [w, col, a] of [[0.03, c.a, 0.35], [0.01, '#ffffff', 0.9]]) {
        ctx.globalAlpha = a * (1 - k);
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  // ─── PHANTOM WRAITH · Fase espectral: inmune y desintegra todo lo que atraviesa ───
  phase: {
    start(W, ab) {
      W.mod('ab:phase', { invuln: 1 }, ab.dur);
      return { t: 0, trail: [], tt: 0 };
    },
    update(W, st, ab, dt) {
      st.t += dt;
      if ((st.tt -= dt) <= 0) {
        st.tt = 0.05;
        st.trail.unshift({ x: W.sat.x, y: W.sat.y });
        if (st.trail.length > 7) st.trail.pop();
      }
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        if (dist(d, W.sat) < ab.radius + d.r) {
          W.kill(d);
          W.fx('phaseCut', d.x, d.y);
        }
      }
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const fade = Math.min(1, (ab.dur - st.t) * 2);
      ctx.globalCompositeOperation = 'lighter';
      st.trail.forEach((p, i) => glow(ctx, c.b, p.x, p.y, 0.05 - i * 0.005, 0.25 * (1 - i / 7) * fade));
      ctx.globalAlpha = 0.7 * fade;
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 1.5;
      ctx.setLineDash([0.008, 0.01]);
      ctx.lineDashOffset = -rt * 0.05;
      ctx.beginPath();
      ctx.arc(W.sat.x, W.sat.y, ab.radius, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  // ─── ARC TEMPEST · Pulso electromagnético: rayo en cadena que salta de pieza en pieza ───
  emp: {
    start(W, ab) {
      const list = W.debris
        .filter((d) => W.active(d) && dist(d, W.sat) < ab.radius)
        .sort((a, b) => dist(a, W.sat) - dist(b, W.sat))
        .slice(0, ab.targets);
      // Ordena la cadena por cercanía entre piezas (el rayo salta a la más próxima)
      const chain = [];
      let from = W.sat;
      while (list.length) {
        let bi = 0;
        for (let i = 1; i < list.length; i++) if (dist(list[i], from) < dist(list[bi], from)) bi = i;
        from = list.splice(bi, 1)[0];
        chain.push(from);
      }
      // El primer rayo nace del arco entre los electrodos, delante de la proa
      const r = W.sat.rot ?? 0;
      const u = 0.04;
      return { t: 0, chain, next: 0, bolts: [], px: W.sat.x + Math.sin(r) * u, py: W.sat.y - Math.cos(r) * u };
    },
    update(W, st, ab, dt) {
      st.t += dt;
      while (st.next < st.chain.length && st.t >= st.next * ab.hop) {
        const d = st.chain[st.next++];
        if (!W.active(d)) continue;
        st.bolts.push({ x0: st.px, y0: st.py, x1: d.x, y1: d.y, life: 0.3, seed: Math.random() * 100 });
        st.px = d.x;
        st.py = d.y;
        W.fx('zap', d.x, d.y);
        W.kill(d);
      }
      for (const b of st.bolts) b.life -= dt;
      st.bolts = st.bolts.filter((b) => b.life > 0);
      return st.t < Math.max(ab.dur, st.chain.length * ab.hop + 0.3);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      // Onda del PEM al inicio
      if (st.t < 0.35) {
        ctx.globalAlpha = 1 - st.t / 0.35;
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * 2;
        ctx.beginPath();
        ctx.arc(W.sat.x, W.sat.y, ab.radius * (st.t / 0.35), 0, TAU);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const b of st.bolts) {
        const a = b.life / 0.3;
        const seed = b.seed + Math.floor(rt * 30);
        ctx.globalAlpha = a * 0.5;
        zigzag(ctx, b.x0, b.y0, b.x1, b.y1, c.a, lw * 5, seed, 8, 0.35);
        ctx.globalAlpha = a;
        zigzag(ctx, b.x0, b.y0, b.x1, b.y1, '#ffffff', lw * 1.6, seed, 8, 0.35);
        // Rama secundaria que se abre desde la mitad del rayo (tormenta, no un solo hilo)
        const mx = (b.x0 + b.x1) / 2;
        const my = (b.y0 + b.y1) / 2;
        const bx = b.x1 - b.x0;
        const by = b.y1 - b.y0;
        ctx.globalAlpha = a * 0.7;
        zigzag(ctx, mx, my, mx + bx * 0.35 - by * 0.3, my + by * 0.35 + bx * 0.3, c.b, lw * 1.1, seed + 3, 5, 0.4);
        glow(ctx, c.b, b.x1, b.y1, 0.03, a);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  // ─── SOLAR NOVA · Corona de plasma: anillo que funde lo que se queda dentro ───
  plasma: {
    start: () => ({ t: 0, heat: new Map(), tick: 0 }),
    update(W, st, ab, dt) {
      st.t += dt;
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        if (dist(d, W.sat) < ab.radius + d.r) {
          const h = (st.heat.get(d) ?? 0) + dt;
          st.heat.set(d, h);
          if (h >= ab.burn) {
            W.fx('burn', d.x, d.y);
            W.kill(d);
            st.heat.delete(d);
          }
        }
      }
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const { x, y } = W.sat;
      const grow = Math.min(1, st.t * 4) * Math.min(1, (ab.dur - st.t) * 3);
      const R = ab.radius * grow;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, c.b, x, y, R * 1.25, 0.35);
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rt * (1.5 + i * 0.7) * (i % 2 ? -1 : 1));
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = i === 1 ? '#fff7ed' : c.a;
        ctx.lineWidth = lw * (3 - i);
        ctx.beginPath();
        for (let k = 0; k <= 48; k++) {
          const a = (k / 48) * TAU;
          const r = R * (0.92 + 0.08 * Math.sin(a * (5 + i) + rt * 8));
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  // ─── GOLDEN TITAN · Andanada: abre las 18 celdas lanzamisiles de sus alas blindadas y
  //     dispara micromisiles teledirigidos; cada uno estalla y expulsa todo lo que alcanza ───
  barrage: {
    start(W, ab) {
      const ms = [];
      for (let i = 0; i < ab.count; i++) {
        const side = i % 2 ? 1 : -1;
        const cell = Math.floor(i / 2) % 9;
        // celdas de la rejilla 3×3 de cada ala (mismo orden que el dibujo del Titan)
        ms.push({ side, px: side * (0.92 + (cell % 3) * 0.15), py: -0.125 + Math.floor(cell / 3) * 0.16, at: i * ab.gap, on: false, dead: false, trail: [] });
      }
      return { t: 0, ms, booms: [], claimed: new Set() };
    },
    update(W, st, ab, dt) {
      st.t += dt;
      for (const m of st.ms) {
        if (m.dead) continue;
        if (!m.on) {
          if (st.t < m.at) continue;
          // sale disparado de su celda hacia el costado (y algo a proa)
          const p = shipPoint(W, 'titan', m.px, m.py);
          const c = Math.cos(p.rot);
          const s = Math.sin(p.rot);
          const ex = m.side * 0.42;
          const ey = -0.22;
          Object.assign(m, { on: true, x: p.x, y: p.y, vx: ex * c - ey * s, vy: ex * s + ey * c, age: 0, target: null });
          W.fx('launch', p.x, p.y);
        }
        m.age += dt;
        // objetivo: la pieza libre más cercana al misil
        if (m.target && !W.active(m.target)) m.target = null;
        if (!m.target && m.age > 0.12) {
          let best = null;
          let bd = ab.range;
          for (const d of W.debris) {
            if (!W.active(d) || st.claimed.has(d)) continue;
            const k = Math.hypot(d.x - m.x, d.y - m.y);
            if (k < bd) { bd = k; best = d; }
          }
          if (best) { m.target = best; st.claimed.add(best); }
        }
        // primero planea (expulsión de la celda), luego enciende y persigue con giro limitado
        const ign = m.age > 0.16;
        if (ign) {
          let dx = m.target ? m.target.x - m.x : m.vx;
          let dy = m.target ? m.target.y - m.y : m.vy;
          const L = Math.hypot(dx, dy) || 1e-6;
          dx /= L;
          dy /= L;
          const v = Math.hypot(m.vx, m.vy) || 1e-6;
          const sp = Math.min(ab.speed, v + ab.accel * dt);
          const k = Math.min(1, dt * ab.agility);
          const nx = m.vx / v + (dx - m.vx / v) * k;
          const ny = m.vy / v + (dy - m.vy / v) * k;
          const nl = Math.hypot(nx, ny) || 1;
          m.vx = (nx / nl) * sp;
          m.vy = (ny / nl) * sp;
        } else {
          m.vx *= 1 - dt * 3;
          m.vy *= 1 - dt * 3;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (ign) {
          m.trail.unshift(m.x, m.y);
          if (m.trail.length > 28) m.trail.length = 28;
        }
        const d = m.target;
        const hit = d && Math.hypot(d.x - m.x, d.y - m.y) < d.r + 0.01;
        if (hit || m.age > ab.life || Math.hypot(m.x, m.y) > 1.6) {
          m.dead = true;
          if (d) st.claimed.delete(d);
          ABILITIES.barrage.boom(W, st, ab, m.x, m.y);
        }
      }
      for (const b of st.booms) b.t += dt;
      st.booms = st.booms.filter((b) => b.t < 0.55);
      return st.t < ab.dur || st.ms.some((m) => !m.dead) || st.booms.length > 0;
    },
    // Detonación: onda que expulsa hacia fuera lo que alcanza
    boom(W, st, ab, x, y) {
      st.booms.push({ x, y, t: 0 });
      W.fx('blast', x, y);
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        const dx = d.x - x;
        const dy = d.y - y;
        const L = Math.hypot(dx, dy);
        const R = ab.blast + d.r;
        if (L > R) continue;
        const k = 1 - L / R;
        outward(d, ab.force * (0.55 + 0.45 * k));
        d.vx += (dx / (L || 1)) * 0.35 * k;
        d.vy += (dy / (L || 1)) * 0.35 * k;
        W.launch(d);
      }
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      ctx.lineCap = 'round';
      for (const m of st.ms) {
        if (!m.on) continue;
        // estela de humo cálido que se desvanece
        const tr = m.trail;
        for (let i = 2; i < tr.length; i += 2) {
          const k = 1 - i / tr.length;
          ctx.globalAlpha = 0.45 * k;
          ctx.strokeStyle = i < 8 ? c.flame : 'rgba(214,211,209,1)';
          ctx.lineWidth = lw * (1 + (1 - k) * 3.5);
          ctx.beginPath();
          ctx.moveTo(tr[i - 2], tr[i - 1]);
          ctx.lineTo(tr[i], tr[i + 1]);
          ctx.stroke();
        }
        if (m.dead) continue;
        // micromisil: cuerpo dorado, ojiva roja, aletas y llama
        const a = Math.atan2(m.vy, m.vx);
        const s = 0.009;
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(a);
        if (m.age > 0.16) {
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, c.flame, -s * 1.9, 0, s * 2.4, 0.9);
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#fff7ed';
          ctx.beginPath();
          ctx.moveTo(-s * 1.1, -s * 0.28);
          ctx.lineTo(-s * (2.4 + Math.sin(rt * 50 + m.px * 9) * 0.4), 0);
          ctx.lineTo(-s * 1.1, s * 0.28);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(-s * 0.9, 0);
        ctx.lineTo(-s * 1.3, -s * 0.62);
        ctx.lineTo(-s * 0.5, -s * 0.3);
        ctx.lineTo(-s * 0.5, s * 0.3);
        ctx.lineTo(-s * 1.3, s * 0.62);
        ctx.closePath();
        ctx.fill();
        const bg = ctx.createLinearGradient(0, -s * 0.32, 0, s * 0.32);
        bg.addColorStop(0, '#fef3c7');
        bg.addColorStop(0.5, c.a);
        bg.addColorStop(1, '#92400e');
        ctx.fillStyle = bg;
        ctx.fillRect(-s * 1.1, -s * 0.3, s * 1.7, s * 0.6);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(s * 0.6, -s * 0.3);
        ctx.quadraticCurveTo(s * 1.25, 0, s * 0.6, s * 0.3);
        ctx.fill();
        ctx.restore();
        // marca de fijación sobre el objetivo
        const d = m.target;
        if (d && W.active(d)) {
          const r = d.r * 1.9;
          const sp = rt * 4;
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = c.a;
          ctx.lineWidth = lw;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.arc(d.x, d.y, r, sp + (k * TAU) / 4, sp + (k * TAU) / 4 + 0.55);
            ctx.stroke();
          }
        }
      }
      // explosiones: destello, onda y esquirlas
      ctx.globalCompositeOperation = 'lighter';
      for (const b of st.booms) {
        const k = b.t / 0.55;
        glow(ctx, c.flame, b.x, b.y, ab.blast * (0.6 + k * 0.6), (1 - k) * 0.9);
        glow(ctx, '#ffffff', b.x, b.y, ab.blast * 0.35 * (1 - k), 1 - k);
        ctx.globalAlpha = (1 - k) * 0.85;
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * (2.4 - k * 1.6);
        ctx.beginPath();
        ctx.arc(b.x, b.y, ab.blast * (0.25 + k * 0.85), 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = c.flame;
        ctx.lineWidth = lw * 1.2;
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + b.x * 40;
          const r0 = ab.blast * (0.2 + k * 0.7);
          ctx.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0);
          ctx.lineTo(b.x + Math.cos(a) * r0 * 1.35, b.y + Math.sin(a) * r0 * 1.35);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'butt';
    },
  },

  // ─── AURORA PRISM · Campo de contención: triángulo que inmoviliza y luego lo recoge ───
  contain: {
    start(W, ab) {
      const a0 = Math.atan2(W.sat.y, W.sat.x);
      const v = [0, 1, 2].map((i) => ({ x: W.sat.x + Math.cos(a0 + (i * TAU) / 3) * ab.radius, y: W.sat.y + Math.sin(a0 + (i * TAU) / 3) * ab.radius }));
      return { t: 0, v, cx: W.sat.x, cy: W.sat.y, held: new Set() };
    },
    inside(st, d) {
      const [A, B, C] = st.v;
      const s = (p, q, r) => (p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y);
      const d1 = s(d, A, B);
      const d2 = s(d, B, C);
      const d3 = s(d, C, A);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    },
    update(W, st, ab, dt) {
      st.t += dt;
      for (const d of W.debris) {
        if (!W.active(d) || !ABILITIES.contain.inside(st, d)) continue;
        if (!st.held.has(d)) W.fx('trap', d.x, d.y);
        st.held.add(d);
        damp(d, 7, dt);
        attract(d, st.cx, st.cy, 0.12, dt);
      }
      return st.t < ab.dur;
    },
    end(W, st) {
      for (const d of st.held) {
        if (!W.active(d)) continue;
        if (d.type.absorb) W.collect(d);
        else W.kill(d);
      }
      W.fx('release', st.cx, st.cy);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const on = Math.min(1, st.t * 5) * Math.min(1, (ab.dur - st.t) * 4 + 0.2);
      const [A, B, C] = st.v;
      ctx.globalAlpha = 0.12 * on;
      ctx.fillStyle = c.a;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
      ctx.lineTo(C.x, C.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      const cols = [c.a, c.b, '#a5b4fc'];
      for (let i = 0; i < 3; i++) {
        const p = st.v[i];
        const q = st.v[(i + 1) % 3];
        ctx.globalAlpha = (0.6 + 0.3 * Math.sin(rt * 6 + i)) * on;
        ctx.strokeStyle = cols[i];
        ctx.lineWidth = lw * 2.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
        glow(ctx, cols[i], p.x, p.y, 0.035, on);
      }
      ctx.globalAlpha = 0.7 * on;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lw;
      for (const d of st.held) {
        if (!W.active(d)) continue;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 1.8, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  // ─── WARDEN HIVE · Drones interceptores autónomos que embisten el debris ───
  drones: {
    // Escuadrón: salen de sus bahías, forman un hexágono exterior enlazado (intercalado con
    // la colmena, que se cierra en el hexágono interior) y atacan fijar → embestir → volver
    start(W, ab) {
      const drones = [];
      for (let i = 0; i < ab.count; i++) {
        const [bx, by] = WARDEN_BAYS[i % WARDEN_BAYS.length];
        const p = shipPoint(W, 'warden', bx, by);
        drones.push({ x: p.x, y: p.y, vx: 0, vy: 0, ang: p.rot - Math.PI / 2, mode: 'out', outT: 0.12 + i * 0.07, target: null, cool: 0.5 + i * 0.06, trail: [], bx, by });
      }
      return { t: 0, drones, claimed: new Set(), hits: [], form: 0 };
    },
    update(W, st, ab, dt) {
      st.t += dt;
      st.form += dt * 0.5;
      const back = st.t > ab.dur - 0.8;
      const u = (W.shipU ?? 0.02) * (MODELS.warden?.scale ?? 1);
      const R = u * 3.4;
      const n = st.drones.length;
      for (const [i, dr] of st.drones.entries()) {
        dr.cool -= dt;
        // puestos intercalados (30°) con los vértices de la colmena interior
        const sl = slot(W.sat.x, W.sat.y, i, n, R, st.form + Math.PI / 6);
        if (dr.target && (!W.active(dr.target) || dr.target.pushT > 0)) {
          st.claimed.delete(dr.target);
          dr.target = null;
          if (dr.mode !== 'out') dr.mode = 'form';
        }
        if (back) {
          // regresan a su bahía, en orden
          const p = shipPoint(W, 'warden', dr.bx, dr.by);
          springTo(dr, p.x, p.y, dt, 9);
          turnTo(dr, p.rot - Math.PI / 2, dt, 8);
          dr.mode = 'home';
          continue;
        }
        if (dr.mode === 'out') {
          // despegue: salen por la puerta de proa y suben a su puesto
          dr.outT -= dt;
          if (dr.outT > 0) {
            const p = shipPoint(W, 'warden', dr.bx, dr.by);
            dr.x = p.x;
            dr.y = p.y;
            dr.ang = p.rot - Math.PI / 2;
            continue;
          }
          springTo(dr, sl.x, sl.y, dt, 7);
          turnTo(dr, Math.atan2(dr.vy, dr.vx), dt, 10);
          if (Math.hypot(sl.x - dr.x, sl.y - dr.y) < u * 0.6) dr.mode = 'form';
        } else if (dr.mode === 'form') {
          springTo(dr, sl.x, sl.y, dt, 11);
          turnTo(dr, sl.a + Math.PI / 2, dt, 7);
          if (dr.cool <= 0) {
            let best = null;
            let bd = ab.range;
            for (const d of W.debris) {
              if (!W.active(d) || st.claimed.has(d) || d.pushT > 0) continue;
              const k = dist(d, dr);
              if (k < bd) {
                bd = k;
                best = d;
              }
            }
            if (best) {
              dr.target = best;
              st.claimed.add(best);
              dr.mode = 'lock';
              dr.lockT = 0.16;
            }
          }
        } else if (dr.mode === 'lock') {
          springTo(dr, sl.x, sl.y, dt, 11);
          turnTo(dr, Math.atan2(dr.target.y - dr.y, dr.target.x - dr.x), dt, 18);
          if ((dr.lockT -= dt) <= 0) dr.mode = 'dash';
        } else if (dr.mode === 'dash') {
          const d = dr.target;
          const L = dashTo(dr, d.x, d.y, dt, ab.speed * 1.3);
          turnTo(dr, Math.atan2(dr.vy, dr.vx), dt, 20);
          if (L < d.r + 0.012) {
            outward(d, 0.7);
            d.vx += dr.vx * 0.25;
            d.vy += dr.vy * 0.25;
            W.launch(d);
            W.fx('ram', d.x, d.y);
            st.hits.push({ x: d.x, y: d.y, t: 0 });
            st.claimed.delete(d);
            dr.target = null;
            dr.mode = 'form';
            dr.cool = 0.3;
            dr.vx *= -0.3;
            dr.vy *= -0.3;
          }
        }
        if (dr.mode === 'dash' || dr.mode === 'out' || Math.hypot(dr.vx, dr.vy) > 0.3) {
          dr.trail.unshift(dr.x, dr.y);
          if (dr.trail.length > 16) dr.trail.length = 16;
        } else if (dr.trail.length) dr.trail.length -= 2;
      }
      separate(st.drones, 0.02, dt);
      for (const h of st.hits) h.t += dt;
      st.hits = st.hits.filter((h) => h.t < 0.4);
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const fade = st.t > ab.dur - 0.25 ? (ab.dur - st.t) / 0.25 : 1;
      ctx.globalCompositeOperation = 'lighter';
      // hexágono exterior enlazado entre los drones que están en formación
      const fs = st.drones.filter((d) => d.mode === 'form' || d.mode === 'lock');
      if (fs.length > 2) {
        ctx.lineWidth = lw * 1.1;
        ctx.strokeStyle = c.b;
        for (let i = 0; i < fs.length; i++) {
          const a = fs[i];
          const b2 = fs[(i + 1) % fs.length];
          ctx.globalAlpha = 0.35 * fade * (0.7 + 0.3 * Math.sin(rt * 5 + i));
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b2.x, b2.y);
          ctx.stroke();
        }
      }
      // impactos: anillo hexagonal que se abre
      for (const h of st.hits) {
        const k = h.t / 0.4;
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = c.b;
        ctx.lineWidth = lw * (2 - k);
        ctx.beginPath();
        const r = 0.012 + k * 0.045;
        for (let i = 0; i <= 6; i++) ctx.lineTo(h.x + Math.cos((i / 6) * TAU) * r, h.y + Math.sin((i / 6) * TAU) * r);
        ctx.stroke();
        glow(ctx, c.a, h.x, h.y, 0.03 * (1 - k), 1 - k);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      for (const dr of st.drones) {
        if (dr.mode === 'out' && dr.outT > 0) continue;
        const tr = dr.trail;
        ctx.strokeStyle = c.a;
        for (let i = 2; i < tr.length; i += 2) {
          const k = 1 - i / tr.length;
          ctx.globalAlpha = 0.55 * k * fade;
          ctx.lineWidth = lw * (0.6 + k * 2.2);
          ctx.beginPath();
          ctx.moveTo(tr[i - 2], tr[i - 1]);
          ctx.lineTo(tr[i], tr[i + 1]);
          ctx.stroke();
        }
        const d = dr.target;
        if (d && W.active(d)) {
          const lk = dr.mode === 'lock' ? dr.lockT / 0.16 : 0;
          const r = d.r * (1.7 + lk * 1.5);
          const sp = -rt * 3;
          ctx.globalAlpha = 0.7 * fade;
          ctx.strokeStyle = c.b;
          ctx.lineWidth = lw * 1.1;
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.arc(d.x, d.y, r, sp + (k * TAU) / 3, sp + (k * TAU) / 3 + 0.7);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = fade;
        const thrust = dr.mode === 'dash' || dr.mode === 'out' ? 1 : Math.min(0.6, Math.hypot(dr.vx, dr.vy) * 1.5);
        hiveDrone(ctx, c, rt + st.drones.indexOf(dr), dr.x, dr.y, dr.ang ?? 0, 0.019, thrust);
      }
      ctx.lineCap = 'butt';
      ctx.globalAlpha = 1;
    },
  },

  // ─── CHRONO BASTION · Cronostasis: el tiempo se frena y la zona cercana se congela ───
  stasis: {
    start(W, ab) {
      W.mod('ab:stasis', { time: ab.time }, ab.dur);
      const frozen = [];
      for (const d of W.debris) {
        if (!W.active(d) || dist(d, W.sat) > ab.radius) continue;
        d.frozen = true;
        frozen.push(d);
      }
      return { t: 0, x: W.sat.x, y: W.sat.y, frozen };
    },
    update(W, st, ab, dt) {
      st.t += dt;
      // Lo que entra en la zona durante la habilidad también se detiene
      for (const d of W.debris) {
        if (d.frozen || !W.active(d) || Math.hypot(d.x - st.x, d.y - st.y) > ab.radius) continue;
        d.frozen = true;
        st.frozen.push(d);
      }
      return st.t < ab.dur;
    },
    end(W, st, ab) {
      // Al reanudarse el tiempo, todo lo congelado sale despedido
      for (const d of st.frozen) {
        d.frozen = false;
        if (!W.active(d)) continue;
        radialImpulse(d, st.x, st.y, ab.radius * 1.3, 0.9);
        outward(d, 0.25);
        W.launch(d);
      }
      W.fx('release', st.x, st.y);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const on = Math.min(1, st.t * 4);
      const R = ab.radius * on;
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = c.a;
      ctx.beginPath();
      ctx.arc(st.x, st.y, R, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 1.5;
      ctx.stroke();
      // Marcas horarias y segundero que avanza a saltos
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.moveTo(st.x + Math.cos(a) * R * 0.9, st.y + Math.sin(a) * R * 0.9);
        ctx.lineTo(st.x + Math.cos(a) * R, st.y + Math.sin(a) * R);
      }
      ctx.stroke();
      const a = -Math.PI / 2 + Math.floor(st.t * 4) * (TAU / 20);
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 2;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x + Math.cos(a) * R * 0.85, st.y + Math.sin(a) * R * 0.85);
      ctx.stroke();
      // Cristal de tiempo sobre cada pieza congelada
      ctx.globalCompositeOperation = 'lighter';
      for (const d of st.frozen) {
        if (!W.active(d)) continue;
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) ctx.lineTo(d.x + Math.cos(k * (TAU / 6)) * d.r * 1.7, d.y + Math.sin(k * (TAU / 6)) * d.r * 1.7);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  // ─── QUANTUM VOID · Singularidad: agujero negro que atrae y devora ───
  singularity: {
    start: (W) => ({ t: 0, x: W.sat.x, y: W.sat.y, eaten: 0 }),
    update(W, st, ab, dt) {
      st.t += dt;
      const c = { x: st.x, y: st.y };
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        const k = dist(d, c);
        if (k > ab.radius) continue;
        attract(d, st.x, st.y, ab.pull * (1.15 - k / ab.radius), dt);
        damp(d, 1.2, dt);
        if (k < ab.eat + d.r) {
          st.eaten++;
          W.fx('consume', d.x, d.y);
          if (d.type.absorb) W.collect(d);
          else W.kill(d);
        }
      }
      return st.t < ab.dur;
    },
    end(W, st, ab) {
      // Colapso final: lo que sigue cerca sale despedido
      for (const d of W.debris) {
        if (W.active(d) && radialImpulse(d, st.x, st.y, ab.radius * 0.8, 0.85) > 0) W.launch(d);
      }
      W.fx('collapse', st.x, st.y);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const grow = Math.min(1, st.t * 3) * Math.min(1, (ab.dur - st.t) * 4 + 0.1);
      const R = ab.eat * 1.3 * grow;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, c.a, st.x, st.y, R * 4, 0.35 * grow);
      // Disco de acreción: arcos que giran
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.5 * grow;
        ctx.strokeStyle = i % 2 ? c.b : c.a;
        ctx.lineWidth = lw * (2.5 - i * 0.4);
        ctx.beginPath();
        const a = rt * (3 + i) + i;
        ctx.ellipse(st.x, st.y, R * (1.5 + i * 0.35), R * (0.55 + i * 0.12), -0.3, a, a + 2.2);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = grow;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(st.x, st.y, R, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(c.b, 0.9);
      ctx.lineWidth = lw * 1.4;
      ctx.stroke();
      // Radio de atracción
      ctx.globalAlpha = 0.18 * grow;
      ctx.setLineDash([0.006, 0.012]);
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(st.x, st.y, ab.radius, rt * 0.4, rt * 0.4 + TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    },
  },

  // ─── SERAPH ASCENDANT · Constelación: anclas astrales unidas por líneas que desintegran ───
  constellation: {
    start: () => ({ t: 0, nodes: [] }),
    update(W, st, ab, dt) {
      st.t += dt;
      const collapse = Math.max(0, (st.t - (ab.dur - 0.6)) / 0.6);
      const R = ab.ring * (1 - collapse * 0.55) * Math.min(1, st.t * 2.5);
      st.nodes.length = 0;
      for (let i = 0; i < ab.nodes; i++) {
        const a = st.t * ab.spin + (i * TAU) / ab.nodes;
        st.nodes.push(Math.cos(a) * R, Math.sin(a) * R);
      }
      if (st.t < 0.4) return true;
      const n = ab.nodes;
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          if (segDist(d.x, d.y, st.nodes[i * 2], st.nodes[i * 2 + 1], st.nodes[j * 2], st.nodes[j * 2 + 1]) < 0.01 + d.r) {
            W.fx('starCut', d.x, d.y);
            W.kill(d);
            break;
          }
        }
      }
      return st.t < ab.dur;
    },
    end(W) {
      // Ascensión: onda desde el planeta que lanza todo lo que queda en la órbita
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        const r = Math.hypot(d.x, d.y);
        if (r < 0.5) {
          outward(d, 0.75 * (1 - r));
          W.launch(d);
        }
      }
      W.fx('ascend', 0, 0);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const n = ab.nodes;
      const on = Math.min(1, st.t * 2.5);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [x0, y0, x1, y1] = [st.nodes[i * 2], st.nodes[i * 2 + 1], st.nodes[j * 2], st.nodes[j * 2 + 1]];
        const gr = ctx.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, c.a);
        gr.addColorStop(0.5, c.b);
        gr.addColorStop(1, c.a);
        ctx.globalAlpha = (st.t < 0.4 ? 0.3 : 0.75 + 0.25 * Math.sin(rt * 9 + i)) * on;
        ctx.strokeStyle = gr;
        ctx.lineWidth = lw * 2.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      for (let i = 0; i < n; i++) {
        const x = st.nodes[i * 2];
        const y = st.nodes[i * 2 + 1];
        glow(ctx, c.a, x, y, 0.04, on);
        glow(ctx, '#ffffff', x, y, 0.014, on);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  },
};

// ─── Ejecución compartida (juego y demo) ─────────────────────────────────────────
export function startAbility(W, skin) {
  const ab = skin.ability;
  const def = ABILITIES[ab.id];
  const st = def.start(W, ab);
  def.update(W, st, ab, 0); // estado listo para dibujarse en el mismo frame
  return { id: ab.id, ab, def, st, color: skin.colors };
}

// Devuelve false cuando la habilidad terminó (ya llamó a su end)
export function stepAbility(W, run, dt) {
  if (run.def.update(W, run.st, run.ab, dt)) return true;
  run.def.end?.(W, run.st, run.ab);
  return false;
}

export function cancelAbility(W, run) {
  if (run.id === 'stasis') for (const d of run.st.frozen) d.frozen = false;
}

export function drawAbility(ctx, W, run, rt, lw) {
  run.def.draw(ctx, W, run.st, run.ab, rt, lw, run.color);
}
