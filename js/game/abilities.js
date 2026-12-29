// Habilidades especiales de las 10 unidades. Actúan sobre el MISMO debris del juego (no hay
// un segundo sistema): empujan, congelan, atraen, recogen o desintegran piezas reales.
//
// Funcionan sobre un "mundo" W que adapta el juego (js/game/player.js) o la demo del hangar
// (js/ui/demo.js), así la demostración ejecuta exactamente la misma habilidad:
//   W.sat {x, y} · W.debris [] · W.active(d) · W.kill(d) desintegrar con puntos (sin soltar nada)
//   W.collect(d) recoger con puntos · W.launch(d) lanzar (cuenta para carambolas/expulsión)
//   W.loose(fn) recorrer lo que han soltado los peligros · W.toss(…) apartarlo · W.grip(d) pieza
//   atrapada, inofensiva mientras dure (los tres, solo en el juego)
//   W.mod(src, mods, dur) modificador temporal · W.fx(kind, x, y) aviso para sonido/efectos
//
// Cada habilidad: start(W, ab) → estado · update(W, st, ab, dt) → false al terminar
//                 end?(W, st, ab) · draw(ctx, W, st, ab, rt, lw, c) en coordenadas de mundo
import { baked } from '../core/baked.js';
import { glowDot } from './sprites.js';
import { ring, burst, shard } from './particles.js';
import { waveImg, coreImg, markImg, fxImg, stamp, scaleOf } from './art/skinfx.js';
import { light, lin, rad, poly } from './art/tech.js';
import { rgba, mix } from './color.js';
import { TAU, radialImpulse, attract, damp } from './physics.js';
import { hiveDrone } from './ship.js';
import { MODELS, WARDEN_BAYS } from './art/ships.js';
import { steer, smoke, flightHiss, drawTrails, bandTrail, drawMissile, explode } from './missile.js';
import { matOf } from './entities.js';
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

// LO QUE SUELTAN LOS PELIGROS (trozos, gotas, nubes, radiación y rocas a punto de activarse):
// cada habilidad lo trata igual que a las piezas, con su propia física. fn(p, r, k) → true lo
// destruye; k: 'bit' · 'zone' · 'ray' · 'pend' (hazardfx.eachLoose). La demo del hangar no tiene
const loose = (W, fn) => W.loose?.(fn);
// alcance de contacto: una nube se deshace cuando la habilidad entra de verdad en ella
const SERAPH_HALO = 0.062;
const touch = (r, k) => (k === 'zone' || k === 'ray' ? r * 0.55 : r);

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

const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
// Estrella-ojo de la Constelación (horneada una vez por color): cuatro puntas largas,
// cuatro cortas, anillo fino y gema rosada con su brillo
const STAR = baked(new Map());
function starEye(c) {
  let cv = STAR.get(c.a + c.b);
  if (cv) return cv;
  const N = 96;
  cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.setTransform(N / 2, 0, 0, N / 2, N / 2, N / 2);
  const spike = (a, L, w, col) => {
    g.beginPath();
    g.moveTo(Math.cos(a) * L, Math.sin(a) * L);
    g.lineTo(Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w);
    g.lineTo(Math.cos(a + Math.PI) * L, Math.sin(a + Math.PI) * L);
    g.lineTo(Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w);
    g.closePath();
    g.fillStyle = col;
    g.fill();
  };
  spike(Math.PI / 4, 0.62, 0.07, rgba(c.b, 0.85));
  spike(-Math.PI / 4, 0.62, 0.07, rgba(c.b, 0.85));
  spike(0, 1, 0.11, '#fffbeb');
  spike(Math.PI / 2, 1, 0.11, '#fffbeb');
  g.beginPath();
  g.arc(0, 0, 0.42, 0, TAU);
  g.strokeStyle = rgba(c.a, 0.9);
  g.lineWidth = 0.05;
  g.stroke();
  g.beginPath();
  g.moveTo(0, -0.24);
  g.lineTo(0.15, 0);
  g.lineTo(0, 0.24);
  g.lineTo(-0.15, 0);
  g.closePath();
  g.fillStyle = c.b;
  g.fill();
  g.beginPath();
  g.arc(0, -0.03, 0.06, 0, TAU);
  g.fillStyle = '#ffffff';
  g.fill();
  STAR.set(c.a + c.b, cv);
  return cv;
}
function glow(ctx, color, x, y, r, a = 1) {
  ctx.globalAlpha = a;
  ctx.drawImage(glowDot(color), x - r, y - r, r * 2, r * 2);
}

// PIEZAS HORNEADAS de cada habilidad (art/skinfx.js): el mismo lenguaje de su casco y de su pulso
// Recon: la onda de la habilidad va en su color principal (la del pulso, en el secundario)
const SW = { a: '', b: '' };
const SWAP = (c) => {
  SW.a = c.b;
  SW.b = c.a;
  return SW;
};
// rayo quebrado que se añade al trazado en curso
function bolt(ctx, x0, y0, x1, y1, seed, n = 8) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const v = Math.sin(seed * 91 + i * 12.9898) * 43758.5453;
    const j = (v - Math.floor(v) - 0.5) * 0.2;
    ctx.lineTo(x0 + (dx * i) / n - dy * j, y0 + (dy * i) / n + dx * j);
  }
  ctx.lineTo(x1, y1);
}
// placa: pega el frente (0) o la capa interior (1) de una nave
const layer = (ctx, M, id, c, x, y, R, rot, a, k = 0, f = 0) => {
  ctx.globalAlpha = a;
  const px = Math.min(260, scaleOf(M) * R);
  stamp(ctx, M, k ? coreImg(id, c, px) : waveImg(id, c, px, f), x, y, R, rot);
};
// Horizonte de la singularidad: negro absoluto, anillo de fotones y luz que se curva
function hole(g, c) {
  g.beginPath();
  g.arc(0, 0, 0.98, 0, TAU);
  g.fillStyle = rad(g, 0, 0, 0.98, [[0, '#000'], [0.6, '#05010d'], [0.66, '#ffffff'], [0.72, rgba(c.b, 0.9)], [0.85, rgba(c.b, 0.25)], [1, rgba(c.b, 0)]]);
  g.fill();
  g.beginPath();
  g.arc(0, 0, 0.61, 0, TAU);
  g.fillStyle = '#000';
  g.fill();
}
// Mitad delantera del disco: pasa por encima del negro
function brow(g, c) {
  for (const [r, w, a] of [[0.95, 0.05, 0.35], [0.82, 0.07, 0.6], [0.7, 0.05, 0.95]]) {
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.3, 0, 0.15, Math.PI - 0.15);
    const col = r < 0.8 ? mix(c.b, '#ffffff', 0.6) : r > 0.9 ? c.a : c.b;
    g.strokeStyle = lin(g, -r, 0, r, 0, [[0, rgba(col, 0)], [0.3, rgba(col, a)], [0.7, rgba(col, a)], [1, rgba(col, 0)]]);
    g.lineWidth = w * 0.6;
    g.stroke();
  }
}
// Cristal de tiempo que encierra una pieza congelada
function shardCage(g, c) {
  const V = Array.from({ length: 6 }, (_, i) => [Math.sin((i / 6) * TAU) * (i % 3 ? 0.72 : 0.7), -Math.cos((i / 6) * TAU) * 0.95]);
  poly(g, V.flat());
  g.fillStyle = lin(g, -0.7, -0.9, 0.7, 0.9, [[0, 'rgba(255,255,255,.55)'], [0.4, rgba(c.a, 0.16)], [1, rgba(c.b, 0.42)]]);
  g.fill();
  light(g, c.a, 0.035, (q) => {
    V.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
    q.closePath();
    q.moveTo(...V[0]);
    q.lineTo(-0.12, 0.1);
    q.lineTo(...V[3]);
    q.moveTo(...V[4]);
    q.lineTo(-0.12, 0.1);
    q.lineTo(...V[2]);
  });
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
      // la onda barre lo suelto (la radiación no es materia: no se mueve)
      loose(W, (p, r, k) => {
        if (k === 'ray' || k === 'pend' || st.hit.has(p) || Math.hypot(p.x - st.x, p.y - st.y) > st.r + touch(r, k)) return;
        st.hit.add(p);
        W.toss(p, k, st.x, st.y, 0.6);
      });
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      // el diapasón suena: tres frentes seguidos, cada uno más débil
      const k = st.t / ab.dur;
      const M = ctx.getTransform();
      ctx.globalCompositeOperation = 'lighter';
      if (k < 0.4) glow(ctx, '#ffffff', st.x, st.y, 0.07 * (1 - k), (1 - k / 0.4) * 0.9);
      for (const [f, a] of [[1, 1], [0.72, 0.6], [0.46, 0.35]]) layer(ctx, M, 'recon', SWAP(c), st.x, st.y, Math.max(0.01, (st.r * f) / 0.88), k * 0.6 * f, a * (1 - k) ** 0.7);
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
      loose(W, (p, r, k) => dist(p, W.sat) < ab.radius + touch(r, k));
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      // cúpula de camuflaje: teselas que giran, línea de fallo al revés y un eco detrás
      const fade = Math.min(1, (ab.dur - st.t) * 2) * Math.min(1, st.t * 5);
      const M = ctx.getTransform();
      const { x, y } = W.sat;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 2; i < st.trail.length; i += 2) layer(ctx, M, 'phantom', c, st.trail[i].x, st.trail[i].y, ab.radius * (1 - i * 0.07), rt, 0.16 * (1 - i / 7) * fade, 1);
      const fl = Math.sin(rt * 23) + Math.sin(rt * 9.1) > -1.2 ? 1 : 0.35; // la señal se corta a ratos
      layer(ctx, M, 'phantom', c, x, y, ab.radius / 0.93, rt * 0.5, 0.8 * fade * fl);
      layer(ctx, M, 'phantom', c, x, y, ab.radius * 1.08, -rt * 1.3, 0.85 * fade, 1);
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
      // el frente del PEM (el aro que se abre al inicio) quema lo suelto a su paso
      if (st.t < 0.4) {
        const R = ab.radius * Math.min(1, st.t / 0.35);
        loose(W, (p, r, k) => dist(p, W.sat) < R + touch(r, k) * 0.5);
      }
      for (const b of st.bolts) b.life -= dt;
      st.bolts = st.bolts.filter((b) => b.life > 0);
      return st.t < Math.max(ab.dur, st.chain.length * ab.hop + 0.3);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const M = ctx.getTransform();
      ctx.globalCompositeOperation = 'lighter';
      // el frente del PEM sale con el rayo de su pulso
      if (st.t < 0.4) {
        const k = st.t / 0.4;
        layer(ctx, M, 'volt', c, W.sat.x, W.sat.y, Math.max(0.01, (ab.radius * Math.min(1, st.t / 0.35)) / 0.86), rt * 0.5, (1 - k) ** 0.6, 0, (rt * 26) | 0);
      }
      // la cadena entera en cinco trazos: halo y núcleo de los rayos nuevos y de los viejos, y ramas
      ctx.lineCap = 'round';
      const seed = Math.floor(rt * 30);
      for (const fresh of [true, false]) {
        ctx.beginPath();
        let n = 0;
        for (const b of st.bolts) {
          if (b.life > 0.15 !== fresh) continue;
          bolt(ctx, b.x0, b.y0, b.x1, b.y1, b.seed + seed);
          n++;
        }
        if (!n) continue;
        ctx.globalAlpha = fresh ? 0.5 : 0.2;
        ctx.strokeStyle = c.a;
        ctx.lineWidth = lw * 6;
        ctx.stroke();
        ctx.globalAlpha = fresh ? 1 : 0.45;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = lw * 1.7;
        ctx.stroke();
      }
      if (st.bolts.length) {
        ctx.beginPath();
        for (const b of st.bolts) {
          const mx = (b.x0 + b.x1) / 2;
          const my = (b.y0 + b.y1) / 2;
          const bx = b.x1 - b.x0;
          const by = b.y1 - b.y0;
          bolt(ctx, mx, my, mx + bx * 0.35 - by * 0.3, my + by * 0.35 + bx * 0.3, b.seed + seed + 3, 4);
        }
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = c.b;
        ctx.lineWidth = lw * 1.2;
        ctx.stroke();
      }
      // cada blanco queda un instante en la jaula magnética
      for (const b of st.bolts) {
        ctx.globalAlpha = b.life / 0.3;
        stamp(ctx, M, markImg('volt', c, scaleOf(M) * 0.045), b.x1, b.y1, 0.03 + (0.3 - b.life) * 0.08, rt * 7 + b.seed);
      }
      ctx.lineCap = 'butt';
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
      loose(W, (p, r, k) => dist(p, W.sat) < ab.radius + touch(r, k) * 0.6);
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      // la flor se abre: corona de pétalos en el borde que quema, espejos al revés por dentro
      const { x, y } = W.sat;
      const grow = Math.min(1, st.t * 4) * Math.min(1, (ab.dur - st.t) * 3);
      if (grow <= 0.02) return;
      const R = ab.radius * grow;
      const M = ctx.getTransform();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, c.b, x, y, R * 1.25, 0.24 + 0.05 * Math.sin(rt * 7));
      layer(ctx, M, 'nova', c, x, y, (R / 0.92) * (1 + 0.025 * Math.sin(rt * 5)), rt * 0.7, 0.8 * grow);
      layer(ctx, M, 'nova', c, x, y, R * 0.98, -rt * 1.1, 0.6 * grow, 1);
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
      let nFly = 0;
      for (const m of st.ms) {
        if (m.dead) {
          // ya estalló: su estela se recoge en ~0,25 s (antes se quedaba quieta en pantalla
          // hasta que acababa la andanada entera)
          if (m.trail.length) m.trail.length = Math.max(0, m.trail.length - Math.max(2, Math.round(dt * 60) * 2));
          continue;
        }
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
        if (m.bit && (m.bit.gone || (m.bit.t === undefined ? m.bit.life <= 0 : m.bit.t >= m.bit.life))) m.bit = null;
        if (!m.target && m.age > 0.12) {
          let best = null;
          let bd = ab.range;
          for (const d of W.debris) {
            if (!W.active(d) || st.claimed.has(d)) continue;
            const k = Math.hypot(d.x - m.x, d.y - m.y);
            if (k < bd) { bd = k; best = d; }
          }
          const boss = W.prox?.();
          if (boss) m.target = boss;
          else if (best) { m.target = best; st.claimed.add(best); }
          else if (!m.bit) {
            // sin piezas a tiro, el misil caza lo que anda suelto (trozos, gotas y nubes)
            loose(W, (p, r, k) => {
              const q = Math.hypot(p.x - m.x, p.y - m.y);
              if ((k === 'bit' || k === 'zone') && q < bd && !st.claimed.has(p)) { bd = q; m.bit = p; }
            });
            if (m.bit) st.claimed.add(m.bit);
          }
        }
        // primero planea (expulsión de la celda), luego enciende y persigue con giro limitado
        const ign = m.age > 0.16;
        if (ign) {
          // guiado con giro angular limitado: curvas suaves, sin temblor
          const sp = Math.min(ab.speed, Math.hypot(m.vx, m.vy) + ab.accel * dt);
          const tg = m.target ?? m.bit;
          steer(m, tg ? tg.x : null, tg ? tg.y : null, dt, ab.agility, sp);
          smoke(m, dt, 0.09);
          nFly++;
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
        const got = !d && m.bit && Math.hypot(m.bit.x - m.x, m.bit.y - m.y) < 0.022;
        if (hit || got || m.age > ab.life || Math.hypot(m.x, m.y) > 1.6) {
          m.dead = true;
          if (d) st.claimed.delete(d);
          if (hit && d.prox) W.launch(d);
          ABILITIES.barrage.boom(W, st, ab, m.x, m.y, hit ? d : null);
        }
      }
      flightHiss(nFly, dt, W.G?.sat?.x ?? 0);
      for (const b of st.booms) b.t += dt;
      st.booms = st.booms.filter((b) => b.t < 0.55);
      return st.t < ab.dur || st.ms.some((m) => !m.dead) || st.booms.length > 0;
    },
    // Detonación: onda que expulsa hacia fuera lo que alcanza
    boom(W, st, ab, x, y, hit = null) {
      st.booms.push({ x, y, t: 0 });
      explode(x, y, ab.blast * 0.3, hit ? matOf(hit) : 'metal', hit ? hit.type.r / 0.02 : 0.8, W.G?.skin?.colors?.flame);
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
      loose(W, (p, r, k) => Math.hypot(p.x - x, p.y - y) < ab.blast + touch(r, k));
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      ctx.lineCap = 'round';
      drawTrails(ctx, st.ms, lw, c.flame); // estelas que se enfrían a humo
      for (const m of st.ms) {
        if (!m.on || m.dead) continue;
        drawMissile(ctx, m.x, m.y, Math.atan2(m.vy, m.vx), 0.009, c, rt, m.px * 9 + m.py, m.age > 0.16);
      }
      // fijación: cuatro mordazas que se cierran sobre cada blanco, todas en un relleno
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = c.a;
      ctx.beginPath();
      for (const m of st.ms) {
        const d = m.target;
        if (!m.on || m.dead || !d || !W.active(d)) continue;
        const r = d.r * (1.7 + Math.max(0, 0.5 - m.age) * 2.4);
        const h = d.r * 0.55;
        const w = Math.max(lw * 1.4, d.r * 0.16);
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            const X = d.x + sx * r;
            const Y = d.y + sy * r;
            ctx.moveTo(X, Y);
            ctx.lineTo(X - sx * h, Y);
            ctx.lineTo(X - sx * (h - w), Y - sy * w);
            ctx.lineTo(X - sx * w, Y - sy * w);
            ctx.lineTo(X - sx * w, Y - sy * (h - w));
            ctx.lineTo(X, Y - sy * h);
            ctx.closePath();
          }
        }
      }
      ctx.fill();
      // explosiones: destello del reactor y el frente de planchas de su pulso (2 imágenes)
      const M = ctx.getTransform();
      ctx.globalCompositeOperation = 'lighter';
      for (const b of st.booms) {
        const k = b.t / 0.55;
        glow(ctx, k < 0.3 ? '#fff7ed' : c.flame, b.x, b.y, ab.blast * (0.9 + k * 0.3) * (1 - k * 0.4), (1 - k) * 0.95);
        layer(ctx, M, 'titan', c, b.x, b.y, ab.blast * (0.25 + (1 - (1 - k) ** 2.4) * 0.8), b.x * 40, (1 - k) ** 0.8);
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
        W.grip?.(d); // contenido: no daña a la nave ni llega a activarse
        attract(d, st.cx, st.cy, 0.12, dt);
      }
      // lo suelto que entra en el triángulo cristaliza y se deshace
      loose(W, (p) => ABILITIES.contain.inside(st, p));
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
            const boss = W.prox?.();
            if (boss || best) {
              dr.target = boss ?? best;
              if (!boss) st.claimed.add(best);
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
      // los drones interceptan los trozos y gotas que se les cruzan, y embisten las nubes
      loose(W, (p, r, k) => k !== 'pend' && st.drones.some((dr) => !(dr.outT > 0) && dist(p, dr) < 0.024 + touch(r, k) * (k === 'bit' ? 1 : 0.6)));
      for (const h of st.hits) h.t += dt;
      st.hits = st.hits.filter((h) => h.t < 0.4);
      return st.t < ab.dur;
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const fade = st.t > ab.dur - 0.25 ? (ab.dur - st.t) / 0.25 : 1;
      ctx.globalCompositeOperation = 'lighter';
      const M = ctx.getTransform();
      // enlace de los que están en formación: un trazo
      const fs = st.drones.filter((d) => d.mode === 'form' || d.mode === 'lock');
      if (fs.length > 2) {
        ctx.beginPath();
        fs.forEach((d, i) => (i ? ctx.lineTo(d.x, d.y) : ctx.moveTo(d.x, d.y)));
        ctx.closePath();
        ctx.lineWidth = lw * 1.2;
        ctx.strokeStyle = c.b;
        ctx.globalAlpha = 0.4 * fade * (0.75 + 0.25 * Math.sin(rt * 5));
        ctx.stroke();
      }
      // cúpula del enjambre: el hexágono de mando gira con la formación
      layer(ctx, M, 'warden', c, W.sat.x, W.sat.y, (W.shipU ?? 0.02) * (MODELS.warden?.scale ?? 1) * 3.5 * Math.min(1, st.t * 3), st.form, 0.5 * fade, 1);
      // impactos: una celda que revienta (1 imagen)
      for (const h of st.hits) {
        const k = h.t / 0.4;
        ctx.globalAlpha = (1 - k) * 0.95;
        stamp(ctx, M, markImg('warden', c, scaleOf(M) * 0.05), h.x, h.y, 0.014 + k * 0.05, h.x * 30 + k);
      }
      // blancos fijados: mira de tres arcos, todas en un trazo
      ctx.beginPath();
      for (const dr of st.drones) {
        const d = dr.target;
        if (!d || !W.active(d)) continue;
        const r = d.r * (1.7 + (dr.mode === 'lock' ? dr.lockT / 0.16 : 0) * 1.5);
        for (let k = 0; k < 3; k++) {
          const a = -rt * 3 + (k * TAU) / 3;
          for (let q = 0; q < 3; q++) { // medio hexágono: tres vértices
            const b = a + q * (TAU / 6) * 0.8;
            if (q) ctx.lineTo(d.x + Math.cos(b) * r, d.y + Math.sin(b) * r);
            else ctx.moveTo(d.x + Math.cos(b) * r, d.y + Math.sin(b) * r);
          }
        }
      }
      ctx.globalAlpha = 0.8 * fade;
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 1.3;
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      for (const dr of st.drones) {
        if (dr.mode === 'out' && dr.outT > 0) continue;
        const tr = dr.trail;
        ctx.strokeStyle = c.a;
        // PC: un trazo por tramo; celular: 3 bandas (missile.bandTrail)
        bandTrail(ctx, tr, 3, (k) => {
          ctx.globalAlpha = 0.55 * k * fade;
          ctx.lineWidth = lw * (0.6 + k * 2.2);
        });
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
      // también el tiempo de lo que ya estaba suelto: quieto en el aire e inofensivo
      loose(W, (p, r, k, q) => { if (Math.hypot(p.x - st.x, p.y - st.y) < ab.radius) (q ?? p).still = true; });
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
      loose(W, (p, r, k, q) => {
        const o = q ?? p;
        if (!o.still) return false;
        o.still = false;
        if (k === 'ray' || k === 'pend') return true; // se agotó mientras el tiempo no corría
        W.toss(p, k, st.x, st.y, 0.55);
        return false;
      });
      W.fx('release', st.x, st.y);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      // el giroscopio se abre: escudos que avanzan a saltos y los doce cristales al revés
      const on = Math.min(1, st.t * 4);
      const out = Math.min(1, (ab.dur - st.t) * 3 + 0.15);
      const R = ab.radius * (1 - (1 - on) ** 3);
      if (R < 0.004) return;
      const M = ctx.getTransform();
      const s = st.t / 0.6;
      const q = Math.min(1, (s % 1) / 0.35);
      const step = (Math.floor(s) + 1 - (1 - q) ** 3) * (TAU / 16);
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, c.a, st.x, st.y, R * 1.15, 0.2 * out);
      layer(ctx, M, 'chrono', c, st.x, st.y, R / 0.95, step, 0.5 * out);
      layer(ctx, M, 'chrono', c, st.x, st.y, R * 0.74, -step * 0.75, 0.5 * out, 1);
      // cristal de tiempo sobre cada pieza congelada (1 imagen por pieza)
      const cage = fxImg('cage', c, scaleOf(M) * 0.04, shardCage);
      ctx.globalAlpha = 0.9 * out;
      for (const d of st.frozen) if (W.active(d)) stamp(ctx, M, cage, d.x, d.y, d.r * 1.9, d.r * 90);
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
        W.grip?.(d);
        if (k < ab.eat + d.r) {
          st.eaten++;
          W.fx('consume', d.x, d.y);
          if (d.type.absorb) W.collect(d);
          else W.kill(d);
        }
      }
      // de un agujero negro no escapa nada: ni trozos, ni nubes, ni la radiación
      loose(W, (p, r, k) => {
        const L = dist(p, c);
        if (L > ab.radius) return false;
        if (L < ab.eat + (k === 'bit' ? r : 0.03)) return true;
        const v = (0.25 + ab.pull * 0.35 * (1.15 - L / ab.radius)) * (k === 'bit' ? 1 : 0.6) * dt;
        p.x += ((st.x - p.x) / L) * Math.min(v, L);
        p.y += ((st.y - p.y) / L) * Math.min(v, L);
        if (k === 'zone') p.R = Math.max(0.03, p.R * (1 - dt)); // se estira y encoge al caer
        p.safe = Math.max(p.safe ?? 0, 0.1); // atrapado: ya no va a por la nave
        if (k !== 'bit') p.arm = Infinity; // (la nube cae hacia el centro, donde suele estar la nave)
        if (p.w) p.w.hit = true;
        return false;
      });
      return st.t < ab.dur;
    },
    end(W, st, ab) {
      // Colapso final: lo que sigue cerca sale despedido
      for (const d of W.debris) {
        if (W.active(d) && radialImpulse(d, st.x, st.y, ab.radius * 0.8, 0.85) > 0) W.launch(d);
      }
      loose(W, (p) => dist(p, st) < ab.radius * 0.8);
      W.fx('collapse', st.x, st.y);
    },
    draw(ctx, W, st, ab, rt, lw, c) {
      const grow = Math.min(1, st.t * 3) * Math.min(1, (ab.dur - st.t) * 4 + 0.1);
      const R = ab.eat * 1.3 * grow;
      const M = ctx.getTransform();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, c.a, st.x, st.y, R * 4, 0.35 * grow);
      // la contención marca hasta dónde atrae y se sacude; dentro, la materia cae en espiral
      layer(ctx, M, 'quantum', c, st.x, st.y, (ab.radius / 0.92) * grow, rt * 0.25 + Math.sin(rt * 9) * 0.03, 0.4 * grow);
      layer(ctx, M, 'quantum', c, st.x, st.y, ab.radius * 0.86 * grow, rt * 2.2, 0.42 * grow, 1);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = grow;
      stamp(ctx, M, fxImg('hole', c, scaleOf(M) * R * 1.65, hole), st.x, st.y, R * 1.65);
      ctx.globalCompositeOperation = 'lighter';
      stamp(ctx, M, fxImg('brow', c, scaleOf(M) * R * 2.6, brow), st.x, st.y, R * 2.6, -0.3 + Math.sin(rt * 1.7) * 0.08);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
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
      // la propia nave es el centro de la constelación: su halo quema lo suelto que se le acerca
      loose(W, (p, r, k) => dist(p, W.sat) < SERAPH_HALO + touch(r, k));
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
      loose(W, (p, r, k) => {
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          if (segDist(p.x, p.y, st.nodes[i * 2], st.nodes[i * 2 + 1], st.nodes[j * 2], st.nodes[j * 2 + 1]) < 0.01 + touch(r, k)) return true;
        }
        return false;
      });
      return st.t < ab.dur;
    },
    end(W, st, ab) {
      // Ascensión: onda desde el planeta que lanza todo lo que queda en la órbita
      const R = ab.rise ?? 0.5;
      for (const d of W.debris) {
        if (!W.active(d)) continue;
        const r = Math.hypot(d.x, d.y);
        if (r < R) {
          outward(d, (ab.lift ?? 0.75) * (1 - r / (R * 2)));
          W.launch(d);
        }
      }
      loose(W, (p) => Math.hypot(p.x, p.y) < R); // la luz purifica la órbita entera
      W.fx('ascend', 0, 0);
      // Ascensión: dos anillos de luz (oro y rosa) que suben desde el planeta y una lluvia
      // de plumas doradas que sale despedida con ellos
      const c = W.G?.skin?.colors;
      if (c) {
        ring(0, 0, c.a, 0.04, R * 1.05, 0.75, 0.009);
        ring(0, 0, c.b, 0.03, R * 0.75, 0.6, 0.005);
        burst(0, 0, '#fffbeb', 10, 0.35, 0.006, 0.7);
        const n = TOUCH ? 10 : 16;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + Math.random() * 0.3;
          const v = 0.18 + Math.random() * 0.18;
          shard(Math.cos(a) * 0.06, Math.sin(a) * 0.06, Math.cos(a) * v, Math.sin(a) * v, 0.009 + Math.random() * 0.005, i % 3 ? (i % 3 === 1 ? '#fbbf24' : '#fde68a') : c.b, 'feather', 1.6, false);
        }
      }
    },
    // Constelación de Seraph: siete estrellas-ojo (estrella de cuatro puntas con su gema y
    // su anillo, horneada) unidas por un hilo de luz de dos capas (halo rosado y hebra
    // dorada: 2 trazos para todo el anillo, antes un degradado nuevo y un trazo por tramo),
    // dos destellos que recorren el anillo; al terminar, la Ascensión suelta una lluvia de
    // plumas (end).
    draw(ctx, W, st, ab, rt, lw, c) {
      const n = ab.nodes;
      const on = Math.min(1, st.t * 2.5);
      const N = st.nodes;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const arm = st.t < 0.4 ? 0.35 : 1;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const j = i % n;
        if (i) ctx.lineTo(N[j * 2], N[j * 2 + 1]);
        else ctx.moveTo(N[0], N[1]);
      }
      ctx.globalAlpha = 0.35 * on * arm;
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 7;
      ctx.stroke();
      ctx.globalAlpha = (0.75 + 0.25 * Math.sin(rt * 9)) * on * arm;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 2;
      ctx.stroke();
      // destellos que recorren el anillo
      for (let q = 0; q < 2; q++) {
        const u = (rt * 0.9 + q * 0.5) % 1;
        const f = u * n;
        const i = Math.floor(f);
        const j = (i + 1) % n;
        const k = f - i;
        const x = N[i * 2] + (N[j * 2] - N[i * 2]) * k;
        const y = N[i * 2 + 1] + (N[j * 2 + 1] - N[i * 2 + 1]) * k;
        glow(ctx, '#ffffff', x, y, 0.03, on * arm);
      }
      // halo de la nave: aureola fina que respira, con cuatro destellos en cruz (un solo trazo)
      const H = SERAPH_HALO * (0.96 + 0.04 * Math.sin(rt * 6));
      ctx.globalAlpha = 0.75 * on;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * 1.6;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = rt * 0.9 + (i * TAU) / 4;
        ctx.moveTo(W.sat.x + Math.cos(a) * H, W.sat.y + Math.sin(a) * H);
        ctx.arc(W.sat.x, W.sat.y, H, a, a + 1.25);
        ctx.moveTo(W.sat.x + Math.cos(a - 0.16) * H * 0.88, W.sat.y + Math.sin(a - 0.16) * H * 0.88);
        ctx.lineTo(W.sat.x + Math.cos(a - 0.16) * H * 1.14, W.sat.y + Math.sin(a - 0.16) * H * 1.14);
      }
      ctx.stroke();
      const star = starEye(c);
      const M = ctx.getTransform();
      for (let i = 0; i < n; i++) {
        const x = N[i * 2];
        const y = N[i * 2 + 1];
        const tw = 0.8 + 0.2 * Math.sin(rt * 5 + i * 1.7);
        glow(ctx, c.a, x, y, 0.045, on * tw);
        ctx.globalAlpha = on;
        // estrella girando: una sola matriz (sin guardar/restaurar el contexto)
        const r = 0.032 * (0.9 + 0.15 * tw);
        const ang = rt * 0.8 + i;
        const cs = Math.cos(ang) * r;
        const sn = Math.sin(ang) * r;
        ctx.setTransform(M.a * cs + M.c * sn, M.b * cs + M.d * sn, -M.a * sn + M.c * cs, -M.b * sn + M.d * cs, M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f);
        ctx.drawImage(star, -1, -1, 2, 2);
        ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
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
  if (run.id !== 'stasis') return;
  for (const d of run.st.frozen) d.frozen = false;
  loose(W, (p, r, k, q) => { (q ?? p).still = false; });
}

export function drawAbility(ctx, W, run, rt, lw) {
  run.def.draw(ctx, W, run.st, run.ab, rt, lw, run.color);
}
