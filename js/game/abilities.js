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
import { zigzag } from './ship.js';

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

  // ─── GOLDEN TITAN · Rayo de riel: haz giratorio que barre la órbita hacia fuera ───
  railbeam: {
    start: (W) => ({ t: 0, a0: Math.atan2(W.sat.y, W.sat.x), hit: new Map() }),
    angle: (st, ab) => st.a0 + ab.turns * TAU * (st.t / ab.dur),
    update(W, st, ab, dt) {
      st.t += dt;
      const a = ABILITIES.railbeam.angle(st, ab);
      const x1 = W.sat.x + Math.cos(a) * ab.length;
      const y1 = W.sat.y + Math.sin(a) * ab.length;
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        if (st.t - (st.hit.get(d) ?? -9) < 0.5) continue;
        if (segDist(d.x, d.y, W.sat.x, W.sat.y, x1, y1) < ab.width + d.r) {
          st.hit.set(d, st.t);
          outward(d, ab.force);
          d.vx += Math.cos(a) * 0.25;
          d.vy += Math.sin(a) * 0.25;
          W.launch(d);
          W.fx('beamHit', d.x, d.y);
        }
      }
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const a = ABILITIES.railbeam.angle(st, ab);
      const on = Math.min(1, st.t * 8) * Math.min(1, (ab.dur - st.t) * 6);
      const { x, y } = W.sat;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.globalCompositeOperation = 'lighter';
      const L = ab.length * on;
      const gr = ctx.createLinearGradient(0, 0, L, 0);
      gr.addColorStop(0, rgba(c.a, 0.9));
      gr.addColorStop(0.8, rgba(c.b, 0.6));
      gr.addColorStop(1, rgba(c.b, 0));
      ctx.fillStyle = gr;
      const w = ab.width * (1 + 0.15 * Math.sin(rt * 60));
      ctx.fillRect(0, -w, L, w * 2);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillRect(0, -w * 0.3, L * 0.95, w * 0.6);
      glow(ctx, c.a, 0, 0, 0.05, on);
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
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
    start(W, ab) {
      const drones = [];
      for (let i = 0; i < ab.count; i++) {
        const a = (i / ab.count) * TAU;
        drones.push({ x: W.sat.x, y: W.sat.y, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5, target: null, cool: 0.2 + i * 0.08, trail: [] });
      }
      return { t: 0, drones, claimed: new Set() };
    },
    update(W, st, ab, dt) {
      st.t += dt;
      const back = st.t > ab.dur - 0.7;
      for (const dr of st.drones) {
        dr.cool -= dt;
        let tx;
        let ty;
        if (back) {
          tx = W.sat.x;
          ty = W.sat.y;
        } else {
          if (dr.target && (!W.active(dr.target) || dr.target.pushT > 0)) {
            st.claimed.delete(dr.target);
            dr.target = null;
          }
          if (!dr.target && dr.cool <= 0) {
            let best = null;
            let bd = ab.range;
            for (const d of W.debris) {
              if (!W.active(d) || st.claimed.has(d) || d.pushT > 0) continue;
              const k = dist(d, W.sat);
              if (k < bd) {
                bd = k;
                best = d;
              }
            }
            if (best) {
              dr.target = best;
              st.claimed.add(best);
            }
          }
          if (dr.target) {
            tx = dr.target.x;
            ty = dr.target.y;
          } else {
            const a = st.t * 2 + st.drones.indexOf(dr) * (TAU / st.drones.length);
            tx = W.sat.x + Math.cos(a) * 0.07;
            ty = W.sat.y + Math.sin(a) * 0.07;
          }
        }
        // Dirección con giro limitado (vuelo de dron, no teletransporte)
        const dx = tx - dr.x;
        const dy = ty - dr.y;
        const L = Math.hypot(dx, dy) || 1e-6;
        const sp = ab.speed * (dr.target ? 1 : 0.7);
        dr.vx += ((dx / L) * sp - dr.vx) * Math.min(1, dt * 6);
        dr.vy += ((dy / L) * sp - dr.vy) * Math.min(1, dt * 6);
        dr.x += dr.vx * dt;
        dr.y += dr.vy * dt;
        dr.trail.unshift(dr.x, dr.y);
        if (dr.trail.length > 12) dr.trail.length = 12;
        const d = dr.target;
        if (d && Math.hypot(d.x - dr.x, d.y - dr.y) < d.r + 0.012) {
          outward(d, 0.7);
          d.vx += dr.vx * 0.25;
          d.vy += dr.vy * 0.25;
          W.launch(d);
          W.fx('ram', d.x, d.y);
          st.claimed.delete(d);
          dr.target = null;
          dr.cool = 0.25;
          dr.vx *= -0.4;
          dr.vy *= -0.4;
        }
      }
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const fade = st.t > ab.dur - 0.25 ? (ab.dur - st.t) / 0.25 : 1;
      for (const dr of st.drones) {
        ctx.globalAlpha = 0.5 * fade;
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * 1.4;
        ctx.beginPath();
        for (let i = 0; i < dr.trail.length; i += 2) ctx.lineTo(dr.trail[i], dr.trail[i + 1]);
        ctx.stroke();
        const a = Math.atan2(dr.vy, dr.vx);
        const s = 0.011;
        ctx.globalAlpha = fade;
        ctx.save();
        ctx.translate(dr.x, dr.y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(s * 1.6, 0);
        ctx.lineTo(-s, s);
        ctx.lineTo(-s * 0.5, 0);
        ctx.lineTo(-s, -s);
        ctx.closePath();
        ctx.fillStyle = c.a;
        ctx.fill();
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, c.b, dr.x - Math.cos(a) * s, dr.y - Math.sin(a) * s, 0.01, fade);
        ctx.globalCompositeOperation = 'source-over';
        if (dr.target && W.active(dr.target)) {
          ctx.globalAlpha = 0.35 * fade;
          ctx.setLineDash([0.004, 0.006]);
          ctx.strokeStyle = c.b;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(dr.x, dr.y);
          ctx.lineTo(dr.target.x, dr.target.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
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
