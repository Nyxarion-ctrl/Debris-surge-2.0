// Orquestador del dibujado en canvas: tamaño/DPR, capas del mundo y el satélite.
import { BALANCE as B } from '../config/balance.js';
import { setViewport, updateCamera } from '../core/state.js';
import { buildBackdrop, drawSky, drawOrbitZone, drawPlanet } from './backdrop.js';
import { debrisSprite, clearSpriteCache, SPRITE_PAD, glowDot } from './sprites.js';
import { drawSatellite, modelOf } from './ship.js';
import { drawParticles } from './particles.js';
import { pushTrail, drawTrail } from './trail.js';
import { drawWreck, drawWreckWorld } from './wreck.js';
import { shake, drawFlash } from './juice.js';
import { drawAnim } from './art/anim.js';
import { drawAbility } from './abilities.js';
import { drawCargo, phantomGun, titanGuns } from './cargo.js';
import { drawAbsorb } from './absorb.js';
import { deathLook, drawDeathOverlay } from './shipfx.js';
import { hasMod } from './modifiers.js';
import { rgba } from './color.js';
import { drawHazardFx } from './hazardfx.js';

// El dibujo de cada pieza ocupa ~85 % de su radio de choque: se dibuja un 15 % mayor
// para que lo que se ve coincida con lo que golpea y se lea bien junto a la nave.
const DV = 1.15;
import { TAU } from './physics.js';

const GEO = B.geo;
const SH = { x: 0, y: 0, r: 0, z: 0 };

// Vista mínima del mundo para dibujar habilidades (misma forma que su adaptador)
const ABILITY_VIEW = {
  get sat() { return VIEW_G.sat; },
  get debris() { return VIEW_G.debris; },
  active: (d) => d.type !== null && !d.dead && d.state !== 'expelled' && d.state !== 'absorbing',
};
let VIEW_G = null;
const HAZARD = '#f43f5e'; // rojo de peligro: no lo usa ninguna categoría de debris

export function createRenderer(canvas, G) {
  VIEW_G = G;
  const ctx = canvas.getContext('2d', { alpha: false });

  function resize() {
    const cap = G.quality === 'low' ? B.view.dprLow : B.view.dprHigh;
    const dpr = Math.max(0.75, Math.min(window.devicePixelRatio || 1, cap) * (G.dprScale ?? 1));
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    setViewport(w, h, dpr);
    updateCamera(0);
    clearSpriteCache();
    buildBackdrop(G);
  }

  // Matriz de mundo (cámara + sacudida): [a b c d e f] en píxeles de dispositivo.
  const M = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, k: 1, roll: 0 };
  const world = () => ctx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);

  function draw(rt, dt) {
    updateCamera(dt);
    shake(rt, SH);
    const k = G.dpr * G.S * (1 + SH.z);
    M.k = k;
    M.roll = SH.r;
    M.a = M.d = k * Math.cos(SH.r);
    M.b = k * Math.sin(SH.r);
    M.c = -M.b;
    M.e = (G.ox + SH.x) * G.dpr;
    M.f = (G.oy + SH.y) * G.dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawSky(ctx, G, rt, dt);
    // El mundo de juego solo existe fuera del menú (el menú tiene su propia escena)
    if (G.phase !== 'menu') {
      world();
      drawOrbitZone(ctx, G, rt);
      drawPlanet(ctx, G, rt);
      drawDebris(ctx, rt);
      if (G.ability) {
        world();
        drawAbility(ctx, ABILITY_VIEW, G.ability, rt, 1 / G.S);
      }
      if (G.phase === 'playing' || G.phase === 'paused') {
        if (G.phase === 'playing') {
          const [tx, ty] = nozzle();
          pushTrail(tx, ty, Math.hypot(G.sat.vx, G.sat.vy), dt, modelOf(G.skin).engines.length ? G.sat.rot : null);
        }
        world();
        drawPlayer(ctx, rt);
        world();
        drawCargo(ctx, rt, 1 / G.S, M.k);
      } else if (G.death) {
        world();
        drawDying(ctx, rt);
      }
      if (G.death) {
        drawWreck(ctx, place, rt);
        world();
        drawWreckWorld(ctx, rt, 1 / G.S);
      }
      world();
      drawParticles(ctx, G);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawFlash(ctx, canvas.width, canvas.height);
  }

  // Coloca un objeto del mundo en (x, y) con giro propio y escala (sin save/restore).
  function place(x, y, rot, scale) {
    const a = rot + M.roll;
    const s = M.k * scale;
    ctx.setTransform(Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s, Math.cos(a) * s, M.e + M.a * x + M.c * y, M.f + M.b * x + M.d * y);
  }

  function drawDebris(ctx, rt) {
    const lw = 1 / G.S;
    const k = M.k;
    // Avisos: trayectoria de meteoros y mecha de inestables
    for (const d of G.debris) {
      if (d.dead) continue;
      if (d.ballistic) {
        const a = 0.25 + 0.2 * Math.sin(rt * 10);
        ctx.strokeStyle = rgba('#fb923c', a);
        ctx.lineWidth = lw * 1.4;
        ctx.setLineDash([0.012, 0.012]);
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        const s = (Math.hypot(d.x, d.y) - GEO.planetR) / Math.hypot(d.vx, d.vy);
        ctx.lineTo(d.x + d.vx * s, d.y + d.vy * s);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (d.type.fuse && d.state === 'orbit') {
        const f = Math.max(0, d.fuse / B.unstable.fuse);
        ctx.strokeStyle = rgba('#f43f5e', f < 0.3 ? 0.5 + 0.5 * Math.sin(rt * 20) : 0.7);
        ctx.lineWidth = lw * 2;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r * 1.7, -Math.PI / 2, -Math.PI / 2 + f * TAU);
        ctx.stroke();
      }
    }
    // Estela de entrada de los meteoros (en el sentido opuesto a su velocidad)
    ctx.globalCompositeOperation = 'lighter';
    for (const d of G.debris) {
      if (d.dead || !d.ballistic || !d.type.tail) continue;
      place(d.x, d.y, Math.atan2(-d.vy, -d.vx), d.r * DV);
      const f = 0.85 + 0.15 * Math.sin(rt * 23 + d.seed * 9);
      ctx.globalAlpha = 0.5 * f;
      const tl = d.cls === 'small' ? 1.5 : d.cls === 'large' ? 0.8 : 1;
      const tw = d.cls === 'small' ? 0.7 : d.cls === 'large' ? 1.25 : 1;
      ctx.drawImage(glowDot(d.type.tail), -0.6, -1.1 * tw, 7.5 * f * tl, 2.2 * tw);
      ctx.globalAlpha = 0.45;
      ctx.drawImage(glowDot('#fff7ed'), -0.4, -0.5, 3.6 * f, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // Sprites con rotación aplicada directamente en la matriz (sin save/restore)
    for (const d of G.debris) {
      if (d.dead || d.state === 'absorbing') continue; // la absorción la dibuja absorb.js
      const scale = 1;
      const img = debrisSprite(d.type, d.variant, d.r * DV * k);
      const hs = SPRITE_PAD * scale;
      const a = d.state === 'expelled' ? Math.max(0, 1 - (d.dist - GEO.escape) * 2.5) : 1;
      ctx.globalAlpha = a;
      place(d.x, d.y, d.rot, d.r * DV);
      ctx.drawImage(img, -hs, -hs, hs * 2, hs * 2);
      const an = d.type.animV?.[d.variant] ?? d.type.anim;
      if (an) drawAnim(ctx, an, rt, d.seed, a);
    }
    ctx.globalAlpha = 1;
    world();
    drawHazardFx(ctx, rt, lw);
    drawHazardMarks(ctx, rt, lw);
  }

  // Indicador de peligro (tóxicos y meteoros): anillo rojo segmentado que gira y triángulo
  // de aviso. Late más rápido y se marca más cuando la nave se acerca.
  function drawHazardMarks(ctx, rt, lw) {
    world();
    const sx = G.sat.x;
    const sy = G.sat.y;
    const reach = (G.fieldR || 0.1) * 2.5;
    ctx.strokeStyle = HAZARD;
    ctx.fillStyle = HAZARD;
    for (const d of G.debris) {
      if (d.dead || !d.type.hazard || d.state === 'expelled') continue;
      const near = Math.max(0, 1 - Math.hypot(d.x - sx, d.y - sy) / reach);
      const p = 0.5 + 0.5 * Math.sin(rt * (2.4 + near * 6) + d.seed * 6);
      const R = d.r * 1.7 + 0.005;
      const a0 = rt * 1.1 + d.seed * TAU;
      ctx.globalAlpha = Math.min(1, 0.45 + 0.25 * p + 0.35 * near);
      ctx.lineWidth = lw * (1.5 + near * 1.2);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = a0 + (i * TAU) / 3;
        ctx.moveTo(d.x + Math.cos(a) * R, d.y + Math.sin(a) * R);
        ctx.arc(d.x, d.y, R, a, a + 1.35);
      }
      ctx.stroke();
      // Triángulo de aviso con "!" (siempre derecho, arriba a la derecha de la pieza)
      const t = 0.0085 * G.ES * (1 + 0.12 * p + 0.15 * near);
      const bx = d.x + R * 0.78;
      const by = d.y - R * 0.78;
      ctx.beginPath();
      ctx.moveTo(bx, by - t);
      ctx.lineTo(bx + t * 0.98, by + t * 0.72);
      ctx.lineTo(bx - t * 0.98, by + t * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1a0308';
      ctx.fillRect(bx - t * 0.11, by - t * 0.42, t * 0.22, t * 0.62);
      ctx.fillRect(bx - t * 0.11, by + t * 0.32, t * 0.22, t * 0.2);
      ctx.fillStyle = HAZARD;
    }
    ctx.globalAlpha = 1;
  }

  // La destrucción final: la nave tiembla/cambia según su secuencia hasta desaparecer
  function drawDying(ctx, rt) {
    const look = deathLook(G);
    if (!look) return;
    const s = G.sat;
    drawDeathOverlay(ctx, G, look, rt, 1 / G.S);
    const jx = (Math.random() - 0.5) * look.j;
    const jy = (Math.random() - 0.5) * look.j;
    ctx.globalAlpha = look.a;
    place(s.x + jx, s.y + jy - (look.rise ?? 0), s.rot + (look.spin ?? 0), B.sat.r * G.ES * 0.9 * look.s);
    drawSatellite(ctx, G.skin, rt, look.heat ?? 0, 0, 0, { dmg: s.dmg, deployed: look.deployed });
    ctx.globalAlpha = 1;
  }

  // Salida de la estela: el centro de las toberas del modelo (girado con la nave) y la
  // separación real entre motores gemelos. Las entidades sin motores la dejan desde el centro.
  function nozzle() {
    const s = G.sat;
    const M = modelOf(G.skin);
    if (!M.engines.length) return [s.x, s.y, 0];
    const u = B.sat.r * G.ES * 0.9 * (M.scale ?? 1);
    let ey = 0;
    let ex = 0;
    for (const e of M.engines) {
      ey += e[1] + e[3] * 0.35; // un poco detrás de la boca de la tobera, donde nace la llama
      ex = Math.max(ex, Math.abs(e[0]));
    }
    ey = (ey / M.engines.length) * u;
    const twin = M.engines.length === 2 ? ex * u : 0;
    return [s.x - Math.sin(s.rot) * ey, s.y + Math.cos(s.rot) * ey, twin];
  }

  function drawPlayer(ctx, rt) {
    const s = G.sat;
    const sk = G.skin;
    const col = G.danger ? '#f43f5e' : sk.colors.a;
    const lw = 1 / G.S;

    // Campo de absorción
    const fr = G.fieldR;
    const gr = ctx.createRadialGradient(s.x, s.y, fr * 0.2, s.x, s.y, fr);
    gr.addColorStop(0, rgba(col, 0));
    gr.addColorStop(1, rgba(col, G.danger ? 0.16 : 0.1));
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(s.x, s.y, fr, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rt * 0.8);
    ctx.setLineDash([0.01, 0.014]);
    ctx.strokeStyle = rgba(col, 0.45);
    ctx.lineWidth = lw * 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, fr, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Energía del pulso como arco alrededor de la nave
    const er = B.sat.r * G.ES * 3.4;
    ctx.lineCap = 'round';
    ctx.lineWidth = lw * 3;
    ctx.strokeStyle = 'rgba(148,163,184,.18)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, er, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = s.energy >= B.pulse.cost ? sk.colors.b : '#64748b';
    ctx.beginPath();
    ctx.arc(s.x, s.y, er, -Math.PI / 2, -Math.PI / 2 + s.energy * TAU);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Estela de iones (debajo de la nave)
    const [ax, ay, spread] = nozzle();
    drawTrail(ctx, sk, B.sat.r * G.ES * 0.55, rt, ax, ay, spread, modelOf(sk).engines.length ? s.rot : null);

    if (hasMod(G, 'shield')) {
      ctx.strokeStyle = rgba('#34d399', 0.55 + 0.25 * Math.sin(rt * 6));
      ctx.lineWidth = lw * 2.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, B.sat.r * G.ES * 2.6, 0, TAU);
      ctx.stroke();
    }

    // Absorción propia de la nave: lo que entra por debajo del casco
    world();
    drawAbsorb(ctx, 'under', rt, lw, M.k);

    // Nave (parpadea si es invulnerable tras un golpe)
    if (s.invuln > 0 && Math.sin(rt * 40) > 0) ctx.globalAlpha = 0.35;
    const ab = G.ability?.id;
    if (ab === 'phase') ctx.globalAlpha = 0.45 + 0.2 * Math.sin(rt * 14); // fase espectral
    const boost = ab ? 1 : 0;
    const speed = Math.hypot(s.vx, s.vy);
    // Retroceso del cañón de riel del Phantom: la nave cede un instante hacia atrás
    const gun = sk.model === 'phantom' ? phantomGun() : null;
    const kick = gun ? gun.recoil * gun.recoil * B.sat.r * G.ES * 0.35 : 0;
    place(s.x - Math.sin(s.rot) * kick, s.y + Math.cos(s.rot) * kick, s.rot, B.sat.r * G.ES * 0.9);
    // Propulsores laterales: en las naves que giran, según el giro; en el resto, según el desplazamiento
    const side = sk.motion.steer ? -s.turn : Math.max(-1, Math.min(1, s.vx / 0.6));
    drawSatellite(ctx, sk, rt, boost, Math.min(1, speed / 0.8), side, { dmg: s.dmg, deployed: ab === 'drones', gun, guns: sk.model === 'titan' && G.phase === 'playing' ? titanGuns() : null });
    ctx.globalAlpha = 1;
    // ...y lo que entra en su núcleo de energía (por encima)
    world();
    drawAbsorb(ctx, 'over', rt, lw, M.k);
  }

  return { resize, draw };
}
