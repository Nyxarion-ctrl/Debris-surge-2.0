// Demostración de habilidades en el hangar: una órbita en miniatura con debris reales
// (mismos tipos y sprites del juego) donde se ejecuta EXACTAMENTE la misma habilidad de
// js/game/abilities.js. No arranca la partida: física orbital mínima, sin puntaje ni audio.
import { BALANCE as B } from '../config/balance.js';
import { TYPES } from '../game/entities.js';
import { debrisSprite, SPRITE_PAD, glowDot } from '../game/sprites.js';
import { alive } from '../game/art/live.js';
import { drawSatellite, drawSilhouette } from '../game/ship.js';
import { startAbility, stepAbility, cancelAbility, drawAbility } from '../game/abilities.js';
import { TAU } from '../game/physics.js';

const GEO = B.geo;
const VIEW = 0.52; // radio de mundo visible
const POOL = ['n_hull', 'n_tile', 'n_strut', 'n_shard', 's_panel', 's_board', 's_wheel', 'm_drone', 'm_armor', 'x_crystal', 'x_coil', 'a_shard', 't_drum', 'h_iron'];
const COUNT = 18;

export function createDemo(canvas) {
  let skin = null;
  let hidden = false; // nave bloqueada: silueta
  let run = null;
  let wait = 0.9;
  let t = 0;
  let lastRt = 0;
  const debris = [];
  const sparks = [];
  const sat = { x: 0, y: 0.26 };

  const W = {
    sat,
    debris,
    shipU: B.sat.r * 0.9 * 1.35,
    timeScale: 1,
    active: (d) => !d.dead && d.state !== 'absorbing',
    kill(d) {
      d.dead = true;
      spark(d.x, d.y, d.type.color, 8);
    },
    collect(d) {
      d.state = 'absorbing';
      d.at = 0;
      d.sx = d.x;
      d.sy = d.y;
      d.frozen = false;
    },
    launch(d) { d.pushT = B.orbit.pushFree; },
    mod(src, mods, dur) { if (mods.time) { W.timeScale = mods.time; W.timeT = dur; } },
    fx(kind, x, y) { spark(x, y, skin.colors.a, 3); },
  };

  function spark(x, y, color, n) {
    for (let i = 0; i < n && sparks.length < 160; i++) {
      const a = Math.random() * TAU;
      const v = 0.05 + Math.random() * 0.15;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, color });
    }
  }

  function spawn(d) {
    const type = TYPES[POOL[(Math.random() * POOL.length) | 0]];
    const a = Math.random() * TAU;
    const r = GEO.ringIn * 1.1 + Math.random() * (GEO.ringOut - GEO.ringIn * 1.1);
    const v = B.orbit.speed * Math.sqrt(GEO.ringIn / r);
    return Object.assign(d ?? {}, {
      type, r: type.r, mass: type.mass, x: Math.cos(a) * r, y: Math.sin(a) * r,
      vx: -Math.sin(a) * v, vy: Math.cos(a) * v, rot: a, vr: (Math.random() - 0.5) * 2,
      state: 'orbit', dead: false, frozen: false, pushT: 0, at: 0, variant: (Math.random() * 4) | 0, seed: Math.random(), respawn: 0,
    });
  }

  function reset() {
    debris.length = 0;
    for (let i = 0; i < COUNT; i++) debris.push(spawn());
    sparks.length = 0;
    t = 0;
    wait = 0.9;
    W.timeScale = 1;
  }

  // Física orbital mínima (agarre del anillo + vuelo libre tras un empuje)
  function stepDebris(dt) {
    const ts = dt * W.timeScale;
    for (const d of debris) {
      if (d.dead) {
        if ((d.respawn += dt) > 1.2) spawn(d);
        continue;
      }
      if (d.state === 'absorbing') {
        d.at += dt / 0.14;
        const k = Math.min(1, d.at) ** 2;
        d.x = d.sx + (sat.x - d.sx) * k;
        d.y = d.sy + (sat.y - d.sy) * k;
        if (d.at >= 1) {
          d.dead = true;
          spark(sat.x, sat.y, d.type.color, 5);
        }
        continue;
      }
      if (d.frozen) continue;
      const r = Math.hypot(d.x, d.y) || 1e-6;
      const ux = d.x / r;
      const uy = d.y / r;
      if (d.pushT > 0) {
        d.pushT -= ts;
        const g = B.orbit.gravity * (GEO.ringOut / Math.max(r, GEO.ringIn)) ** 2;
        d.vx -= ux * g * ts;
        d.vy -= uy * g * ts;
      } else {
        const vt = -d.vx * uy + d.vy * ux;
        const nvt = vt + (B.orbit.speed * Math.sqrt(GEO.ringIn / r) - vt) * (1 - Math.exp(-3 * ts));
        const vr = (d.vx * ux + d.vy * uy) * Math.exp(-3 * ts);
        d.vx = ux * vr - uy * nvt;
        d.vy = uy * vr + ux * nvt;
      }
      d.x += d.vx * ts;
      d.y += d.vy * ts;
      d.rot += d.vr * ts;
      if (r > VIEW + 0.05 || r < GEO.planetR) {
        d.dead = true;
        d.respawn = 0;
        if (r > GEO.escape) spark(d.x * 0.95, d.y * 0.95, d.type.color, 6);
      }
    }
  }

  function update(dt) {
    t += dt;
    // La nave recorre la órbita despacio para que la habilidad alcance piezas distintas
    const a = Math.PI / 2 + Math.sin(t * 0.35) * 0.9;
    sat.x = Math.cos(a) * 0.27;
    sat.y = Math.sin(a) * 0.27;
    if (W.timeT > 0 && (W.timeT -= dt) <= 0) W.timeScale = 1;
    if (run) {
      if (!stepAbility(W, run, dt)) {
        run = null;
        wait = 1.6;
      }
    } else if ((wait -= dt) <= 0) {
      run = startAbility(W, skin);
    }
    stepDebris(dt);
    for (const p of sparks) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
  }

  function draw(rt) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const g = canvas.getContext('2d');
    const S = (Math.min(w, h) / (VIEW * 2)) * dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(S, 0, 0, S, canvas.width / 2, canvas.height / 2);
    const lw = 1 / S;
    // Anillo orbital y planeta (versión simple)
    g.fillStyle = 'rgba(34,211,238,.05)';
    g.beginPath();
    g.arc(0, 0, GEO.ringOut, 0, TAU);
    g.arc(0, 0, GEO.ringIn, 0, TAU, true);
    g.fill('evenodd');
    g.strokeStyle = 'rgba(148,163,184,.25)';
    g.lineWidth = lw;
    g.setLineDash([0.01, 0.012]);
    g.beginPath();
    g.arc(0, 0, GEO.escape, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    const pg = g.createRadialGradient(-0.025, -0.025, 0, 0, 0, GEO.planetR);
    pg.addColorStop(0, '#a5f3fc');
    pg.addColorStop(0.5, '#0e7490');
    pg.addColorStop(1, '#082f49');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(0, 0, GEO.planetR, 0, TAU);
    g.fill();
    // Debris
    const k = S;
    for (const d of debris) {
      if (d.dead) continue;
      const sc = d.state === 'absorbing' ? 1 - Math.min(1, d.at) * 0.7 : 1;
      const img = debrisSprite(d.type, d.variant, d.r * k);
      const hs = SPRITE_PAD * d.r * sc * 1.5; // un poco más grande para leerse en la bahía
      g.save();
      g.translate(d.x, d.y);
      g.rotate(d.rot);
      g.drawImage(img, -hs, -hs, hs * 2, hs * 2);
      alive(g, d.type, d.variant, d.r * sc * 1.5, rt);
      g.restore();
    }
    // Habilidad (el mismo dibujo que en la partida)
    if (run) drawAbility(g, W, run, rt, lw);
    // Nave
    g.save();
    g.translate(sat.x, sat.y);
    const u = B.sat.r * 0.9 * 1.35;
    g.scale(u, u);
    if (run?.id === 'phase') g.globalAlpha = 0.5 + 0.2 * Math.sin(rt * 14);
    if (hidden) drawSilhouette(g, skin, '#060a14', `${skin.colors.a}88`);
    else drawSatellite(g, skin, rt, run ? 1 : 0, 0.3, 0, { deployed: run?.id === 'drones' });
    g.restore();
    // Chispas
    g.globalCompositeOperation = 'lighter';
    for (const p of sparks) {
      g.globalAlpha = p.life / 0.5;
      const s = 0.008;
      g.drawImage(glowDot(p.color), p.x - s, p.y - s, s * 2, s * 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  return {
    start(sk, locked = false) {
      hidden = locked;
      if (run) cancelAbility(W, run);
      run = null;
      skin = sk;
      reset();
      lastRt = 0;
    },
    stop() {
      if (run) cancelAbility(W, run);
      run = null;
    },
    tick(rt) {
      if (!skin) return;
      const dt = lastRt ? Math.min(0.05, rt - lastRt) : 0.016;
      lastRt = rt;
      update(dt);
      draw(rt);
    },
  };
}
