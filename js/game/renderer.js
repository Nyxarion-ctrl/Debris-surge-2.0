// Orquestador del dibujado en canvas: tamaño/DPR, capas del mundo y el satélite.
import { baked, onRebake } from '../core/baked.js';
import { BALANCE as B } from '../config/balance.js';
import { setViewport, updateCamera, DV } from '../core/state.js';
import { buildBackdrop, drawSky, drawOrbitZone, drawPlanet } from './backdrop.js';
import { drawTangle } from './tangle.js';
import { drawEcho } from './echo.js';
import { debrisSprite, clearSpriteCache, SPRITE_PAD, glowDot } from './sprites.js';
import { drawSatellite, modelOf } from './ship.js';
import { drawParticles } from './particles.js';
import { drawCombo } from './combo.js';
import { forgetPrep } from '../core/prep.js';
import { createGLBatch } from './gl/batch.js';
import { BENCH_COPIES } from '../core/bench.js';
import { pushTrail, drawTrail } from './trail.js';
import { drawField } from './field.js';
import { drawPulseRing } from './pulsering.js';
import { drawPulseWave } from './pulsewave.js';
import { repairLook } from './repair.js';
import { drawWreck, drawWreckWorld } from './wreck.js';
import { shake, drawFlash } from './juice.js';
import { drawAnim } from './art/anim.js';
import { drawAbility } from './abilities.js';
import { drawCargo, phantomGun, titanGuns, cargoInfo } from './cargo.js';
import { drawAbsorb } from './absorb.js';
import { deathLook, drawDeathOverlay } from './shipfx.js';
import { drawHazardFx } from './hazardfx.js';
import { drawPowerFx } from './pufx.js';
import { drawHazardMarks } from './hazardmarks.js';
import { drawPowerupMarks } from './pumarks.js';
import { damageAnim } from './art/hulkfrag.js';
import { HULKS } from './art/heavy.js';
import { CRIT } from './heavyhit.js';
import { drawModeAtmosphere, drawKesslerGauge } from './space/modeScene.js';
import { drawPlanetHits } from './planethit.js';

// El dibujo de cada pieza ocupa ~85 % de su radio de choque: se dibuja un 15 % mayor
// para que lo que se ve coincida con lo que golpea y se lea bien junto a la nave.
import { TAU } from './physics.js';

const GEO = B.geo;
const SH = { x: 0, y: 0, r: 0, z: 0 };
const SCR = [0, 0];
// Cola de entrada de un meteoro horneada (color + corazón claro), una por color y tamaño
const TAILS = baked(new Map());
function tailSprite(col, cls, tl, tw) {
  const key = col + cls;
  let cv = TAILS.get(key);
  if (cv) return cv;
  cv = Object.assign(document.createElement('canvas'), { width: 180, height: 60 });
  const g = cv.getContext('2d');
  g.setTransform(20 / tl, 0, 0, 20, 20 / tl, 30);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.55;
  g.drawImage(glowDot(col), -0.6, -1.1 * tw, 7.5 * tl, 2.2 * tw);
  g.globalAlpha = 0.53;
  g.drawImage(glowDot('#fff7ed'), -0.4, -0.5, 3.6, 1);
  if (TAILS.size > 24) TAILS.clear();
  TAILS.set(key, cv);
  return cv;
}
const SHIELD_LV = Array.from({ length: 9 }, () => []); // celdas del escudo planetario por brillo

// Cúpula del escudo planetario horneada para celular (ver drawPlanetShield)
const DOME = 192;
let dome = null;
function domeSheet(f, w) {
  dome ??= { cv: Object.assign(document.createElement('canvas'), { width: DOME * 4, height: DOME * 4 }), done: 0 };
  if (dome.done & (1 << f)) return dome.cv;
  dome.done |= 1 << f;
  const g = dome.cv.getContext('2d');
  const u = DOME / 2 / 1.25;
  g.setTransform(u, 0, 0, u, ((f % 4) + 0.5) * DOME, (((f / 4) | 0) + 0.5) * DOME);
  g.globalAlpha = 0.22;
  g.drawImage(glowDot('#60a5fa'), -1.25, -1.25, 2.5, 2.5);
  g.save();
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.arc(0, 0, 0.62, 0, TAU, true);
  g.clip();
  g.strokeStyle = '#93c5fd';
  g.lineWidth = w;
  const h = 0.16;
  for (let q = -7; q <= 7; q++) {
    for (let r = -7; r <= 7; r++) {
      const cx = h * 1.5 * q;
      const cy = h * Math.sqrt(3) * (r + q / 2);
      const dist = Math.hypot(cx, cy);
      if (dist > 1.08 || dist < 0.55) continue;
      g.globalAlpha = 0.05 + (dist - 0.55) * 0.5 + (0.5 + 0.5 * Math.sin((f / 16) * TAU - dist * 9 + Math.atan2(cy, cx) * 2)) * 0.12;
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(cx + Math.cos((i / 6) * TAU) * h * 0.9, cy + Math.sin((i / 6) * TAU) * h * 0.9);
      g.closePath();
      g.stroke();
    }
  }
  g.restore();
  return dome.cv;
}

// Vista mínima del mundo para dibujar habilidades (misma forma que su adaptador)
const ABILITY_VIEW = {
  get sat() { return VIEW_G.sat; },
  get debris() { return VIEW_G.debris; },
  active: (d) => d.type !== null && !d.dead && d.state !== 'expelled' && d.state !== 'absorbing',
};
let VIEW_G = null;

export function createRenderer(canvas, G, { gl = true, onGLLost = null } = {}) {
  VIEW_G = G;
  const base = canvas.getContext('2d', { alpha: false });
  // Contexto activo para world()/place(): el 2D de fondo, la capa WebGL o la capa 2D superior
  let cx = base;

  // ── Capa WebGL (gl/batch.js) ────────────────────────────────────────────────────────
  // Las imágenes de las piezas (sprites, estelas de meteoros, resplandores y luces animadas)
  // se dibujan por lotes desde un atlas en un lienzo WebGL fuera de la página, que se pega
  // en #game justo en su lugar del orden de dibujo. Así todo lo que va encima (trazos,
  // nave, partículas, brillos aditivos) se sigue mezclando sobre las piezas como antes.
  // Sin WebGL (o con ?gl=0, o si el navegador pierde el contexto) se dibuja como siempre.
  let gb = null;
  let glCanvas = null;
  // MÓVILES Y TABLETS: siempre 2D (salvo ?gl=1 para comparar). Medido en un móvil real: con
  // WebGL la CPU iba sobrada (6–8 ms por fotograma) y aun así 23–32 FPS, porque cada vez que
  // la capa WebGL se pega en #game la GPU tiene que terminar, copiar un búfer de pantalla
  // completa y sincronizar dos contextos; en GPUs de móvil (por teselas) eso pesa como pintar
  // la pantalla varias veces. El camino 2D no copia nada entre contextos.
  const forceGL = /[?&]gl=1\b/.test(location.search);
  if (gl && !/[?&]gl=0\b/.test(location.search) && (!G.touch || forceGL)) {
    glCanvas = document.createElement('canvas');
    gb = createGLBatch(glCanvas);
    if (!gb) glCanvas = null;
  }
  // Elección automática: cada GPU/navegador es distinto, así que en la primera partida de
  // este dispositivo se miden ambos caminos alternándolos (se ven idénticos, el jugador no
  // nota el cambio) y se queda el más rápido. La elección se guarda; ?gl=1 la repite.
  const PICK = 'ds2:render:v3'; // v3: se repite la prueba (estelas y partículas vuelven a 2D)
  let pick = null;
  try {
    pick = /[?&]gl=1\b/.test(location.search) ? null : localStorage.getItem(PICK);
  } catch {
    pick = null;
  }
  let useGL = !!gb;
  // Fondo por lotes WebGL. ?bgl=0 lo apaga (para comparar contra el dibujo de antes).
  const BG_GL = !/[?&]bgl=0\b/.test(location.search);
  let bgDraws = 0;
  if (gb && pick === '2d') dropGL();
  G.renderer = gb ? 'webgl' : '2d';
  function dropGL() {
    gb = glCanvas = null;
    useGL = false;
    G.renderer = '2d';
  }
  function setGL(on) {
    useGL = on;
  }
  // Prueba: 120 fotogramas de calentamiento y luego 6 tramos de 40 alternando WebGL / 2D
  const T = { last: 0, f: 0, s: [[], []] };
  const WARM = 120;
  const WIN = 40;
  function trial() {
    if (G.phase !== 'playing') {
      T.last = 0;
      return;
    }
    const now = performance.now();
    const dt = T.last ? now - T.last : 0;
    T.last = now;
    if (!dt || dt > 100) return; // pestaña oculta, carga, pausa: no cuenta
    const k = T.f++ - WARM;
    if (k < 0) return;
    const w = Math.floor(k / WIN);
    if (w >= 6) {
      const avg = (a) => {
        a.sort((x, y) => x - y);
        a.length = Math.ceil(a.length * 0.95);
        return a.reduce((x, y) => x + y, 0) / a.length;
      };
      const gms = avg(T.s[0]);
      const cms = avg(T.s[1]);
      pick = cms < gms * 0.92 ? '2d' : 'webgl';
      try {
        localStorage.setItem(PICK, pick);
      } catch {
        // sin almacenamiento: se repetirá la prueba la próxima vez
      }
      console.info(`[render] WebGL ${gms.toFixed(1)} ms · Canvas 2D ${cms.toFixed(1)} ms → ${pick}`);
      if (pick === '2d') dropGL();
      else setGL(true);
      return;
    }
    const mode = w % 2; // 0 = WebGL, 1 = Canvas 2D
    if (k % WIN === 0) setGL(mode === 0);
    else if (k % WIN > 3) T.s[mode].push(dt); // tras cambiar de camino, 3 fotogramas de margen
  }

  function resize() {
    // ULTRA: supermuestreo (se dibuja a 1,5× la densidad de la pantalla y el navegador lo
    // reduce): bordes y brillos visiblemente más finos también en monitores normales de PC,
    // donde antes Ultra y Alta se veían iguales (la densidad de esas pantallas es 1)
    const sys = window.devicePixelRatio || 1;
    const cap = G.quality === 'low' ? B.view.dprLow : G.ultra ? B.view.dprUltra : B.view.dprHigh;
    // Ligera en PC: 0,8× (en un monitor normal Alta y Ligera tenían la misma nitidez)
    const want = G.ultra ? Math.max(1.5, sys * 1.5) : G.quality === 'low' && !G.touch ? sys * B.view.pcLow : sys;
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Tope de píxeles (PC: 4K · táctil: la nitidez propia de una tableta grande): sin él, Ultra
    // en un monitor 4K pedía 5760×3240 por capa y más de 600 MB de gráfica en imágenes
    const top = Math.sqrt((G.safePx ?? (G.touch ? B.view.maxPxTouch : B.view.maxPx)) / (w * h));
    const dpr = Math.max(0.75, Math.min(want, cap, top) * (G.dprScale ?? 1));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (gb) {
      glCanvas.width = canvas.width;
      glCanvas.height = canvas.height;
      gb.reset(); // los sprites se regeneran a la nueva resolución
    }
    setViewport(w, h, dpr);
    updateCamera(0);
    clearSpriteCache(canvas.width * canvas.height);
    forgetPrep();
    buildBackdrop(G);
  }

  // Matriz de mundo (cámara + sacudida): [a b c d e f] en píxeles de dispositivo.
  const M = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, k: 1, roll: 0 };
  const world = () => cx.setTransform(M.a, M.b, M.c, M.d, M.e, M.f);
  // Vista para los indicadores de peligro: proyección a px de pantalla para los avisos de borde
  const HAZARD_VIEW = {
    G,
    world,
    // devuelve siempre el mismo par (sin crear un arreglo por pieza y fotograma: menos
    // trabajo para el recolector de memoria, que en móvil provoca tirones)
    toScreen: (x, y) => {
      SCR[0] = M.e + M.a * x + M.c * y;
      SCR[1] = M.f + M.b * x + M.d * y;
      return SCR;
    },
    get cw() { return canvas.width; },
    get ch() { return canvas.height; },
  };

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

    if (gb?.lost) {
      dropGL();
      onGLLost?.();
    }
    if (gb && !pick) trial();
    const ctx = base;
    cx = base;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Lienzo limpio en cada fotograma: si el fondo faltara, se ve negro y no el rastro de lo
    // anterior. En las gráficas de celular además evita recargar el fotograma viejo
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // FONDO POR LOTES: estrellas, polvo y chispas son solo imágenes del atlas. En vez de
    // ~205 órdenes de dibujo sueltas van al lote WebGL y se pegan aquí de una vez, en su
    // sitio exacto (encima de la nebulosa horneada, debajo de los asteroides y la estación).
    const bgGL = BG_GL && useGL && G.phase !== 'menu';
    bgDraws = 0;
    let bgDone = false;
    let bgLayer = null;
    if (bgGL) {
      gb.begin();
      gb.ctx.setTransform(1, 0, 0, 1, 0, 0);
      bgLayer = {
        ctx: gb.ctx,
        flush() {
          if (bgDone) return;
          bgDone = true;
          gb.end();
          bgDraws = gb.stats.draws;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
          if (bgDraws) ctx.drawImage(glCanvas, 0, 0);
        },
      };
    }
    drawSky(ctx, G, rt, dt, bgLayer);
    // Si el cielo de la partida no se dibujó (menú, transición, sección abierta) el lote
    // queda sin usar: se cierra sin copiar nada.
    if (bgGL && !bgDone) gb.end();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawModeAtmosphere(ctx, G, rt, canvas.width, canvas.height);
    // El mundo de juego solo existe fuera del menú (el menú tiene su propia escena)
    if (G.phase !== 'menu') {
      world();
      drawOrbitZone(ctx, G, rt);
      drawKesslerGauge(ctx, G, rt, Math.min(GEO.escape, G.halfW - 0.02), 1 / G.S);
      if (G.ultra) planetBloom(ctx, rt);
      drawPlanet(ctx, G, rt);
      drawPlanetHits(ctx);
      drawPlanetShield(ctx, rt);
      if (useGL) {
        // imágenes de las piezas por lotes en WebGL y se pegan aquí, en su sitio
        gb.begin();
        cx = gb.ctx;
        drawDebris(cx, rt, 'img');
        gb.end();
        cx = base;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(glCanvas, 0, 0);
        drawWorldTop(ctx, rt, dt, 'vec');
      } else drawWorldTop(ctx, rt, dt, 'all');
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawFlash(ctx, canvas.width, canvas.height);
    if (G.phase === 'playing' || G.phase === 'paused') drawCombo(ctx, G);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // sonda de ?bench=copy: copias extra, casi invisibles, para medir su coste real
    if (BENCH_COPIES && glCanvas) {
      ctx.globalAlpha = 0.002;
      for (let i = 0; i < BENCH_COPIES; i++) ctx.drawImage(glCanvas, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  // Lo que va encima del planeta: piezas (o solo su parte vectorial en modo WebGL),
  // habilidad, nave, mejoras, carga, restos, partículas y la marca del tutorial.
  function drawWorldTop(ctx, rt, dt, part) {
    if (part === 'all') drawDebris(ctx, rt, 'all');
    else drawDebris(ctx, rt, 'vec');
    if (G.ability) {
      world();
      drawAbility(ctx, ABILITY_VIEW, G.ability, rt, 1 / G.S);
    }
    if (G.phase === 'playing' || G.phase === 'paused') {
      drawEcho(ctx, place, world, rt, 1 / G.S);
      if (G.phase === 'playing') {
        const [tx, ty] = nozzle();
        pushTrail(tx, ty, Math.hypot(G.sat.hvx ?? G.sat.vx, G.sat.hvy ?? G.sat.vy), dt, modelOf(G.skin).engines.length ? G.sat.rot : null);
      }
      world();
      drawPlayer(ctx, rt);
      world();
      drawPowerFx(ctx, G, rt, 1 / G.S); // mejoras activas (pufx.js)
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
    // partículas siempre en 2D y al final: sus brillos van por encima de la nave, como siempre
    world();
    drawParticles(ctx, G);
    drawPulseWave(ctx, 1 / G.S); // onda del pulso propia de cada nave (pulsewave.js)
    const aim = G.tut?.target ?? (G.phase === 'playing' ? G.bossMark : null); // tutorial · remate del jefe
    if (aim) drawTutTarget(ctx, aim, rt);
  }

  // Coloca un objeto del mundo en (x, y) con giro propio y escala (sin save/restore).
  function place(x, y, rot, scale) {
    const a = rot + M.roll;
    const s = M.k * scale;
    cx.setTransform(Math.cos(a) * s, Math.sin(a) * s, -Math.sin(a) * s, Math.cos(a) * s, M.e + M.a * x + M.c * y, M.f + M.b * x + M.d * y);
  }

  // part: 'all' = todo en orden (Canvas 2D); 'img' = solo imágenes (capa WebGL);
  // 'vec' = solo trazos y marcas (capa 2D superior)
  function drawDebris(ctx, rt, part) {
    const lw = 1 / G.S;
    if (part === 'vec') {
      for (const d of G.debris) {
        if (d.dead || d.state === 'absorbing') continue;
        const crit = d.type.fuse && d.fuse < CRIT.t ? 1 - d.fuse / CRIT.t : 0;
        if (crit) drawCritical(ctx, d, rt, crit, lw, false, part);
      }
    } else drawDebrisImg(ctx, rt, part, lw);
    if (part === 'img') return;
    ctx.globalAlpha = 1;
    world();
    drawTangle(ctx, G, rt);
    drawHazardFx(ctx, rt, lw);
    drawHazardMarks(ctx, HAZARD_VIEW, rt, lw);
    drawPowerupMarks(ctx, HAZARD_VIEW, rt, lw);
  }

  function drawDebrisImg(ctx, rt, part, lw) {
    const k = M.k;
    const kq = G.S * G.dpr; // sin el zoom de la sacudida: no pide otro tamaño de imagen por un temblor
    // Estela de entrada de los meteoros (en el sentido opuesto a su velocidad)
    ctx.globalCompositeOperation = 'lighter';
    for (const d of G.debris) {
      if (d.dead || !d.ballistic || !d.type.tail) continue;
      place(d.x, d.y, Math.atan2(-d.vy, -d.vx), d.r * DV);
      const f = 0.85 + 0.15 * Math.sin(rt * 23 + d.seed * 9);
      ctx.globalAlpha = 0.5 * f;
      const tl = d.cls === 'small' ? 1.5 : d.cls === 'large' ? 0.8 : 1;
      const tw = d.cls === 'small' ? 0.7 : d.cls === 'large' ? 1.25 : 1;
      if (G.touch) {
        // celular: las dos capas de la cola (color y corazón claro) van en una sola imagen
        ctx.globalAlpha = 0.9 * f;
        ctx.drawImage(tailSprite(d.type.tail, d.cls, tl, tw), -1, -1.5, 9 * f * tl, 3);
        continue;
      }
      ctx.drawImage(glowDot(d.type.tail), -0.6, -1.1 * tw, 7.5 * f * tl, 2.2 * tw);
      ctx.globalAlpha = 0.45;
      ctx.drawImage(glowDot('#fff7ed'), -0.4, -0.5, 3.6 * f, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // Sprites con rotación aplicada directamente en la matriz (sin save/restore)
    const lowFx = G.quality === 'low';
    for (const d of G.debris) {
      if (d.dead || d.state === 'absorbing') continue; // la absorción la dibuja absorb.js
      // fuera de la pantalla no se dibuja: al nacer aún no se ve y da tiempo a preparar su imagen
      const [ex, ey] = HAZARD_VIEW.toScreen(d.x, d.y);
      const er = d.r * DV * k * 3;
      if (ex < -er || ey < -er || ex > canvas.width + er || ey > canvas.height + er) continue;
      const scale = 1;
      const img = debrisSprite(d.type, d.variant, d.r * DV * kq, d.dmg);
      const hs = SPRITE_PAD * scale;
      const a = d.state === 'expelled' ? Math.max(0, 1 - (d.dist - GEO.escape) * 2.5) : 1;
      // núcleo en cuenta crítica: tiembla y late cada vez más fuerte antes de estallar
      const crit = d.type.fuse && d.fuse < CRIT.t ? 1 - d.fuse / CRIT.t : 0;
      let px = d.x;
      let py = d.y;
      let sc = d.r * DV;
      if (crit) {
        drawCritical(ctx, d, rt, crit, lw, true, part);
        const j = d.r * 0.22 * crit;
        px += Math.sin(rt * 91 + d.seed * 40) * j;
        py += Math.cos(rt * 83 + d.seed * 30) * j;
        sc *= 1 + 0.1 * crit * Math.sin(rt * (12 + 34 * crit));
      }
      if (G.ultra && a > 0.3) {
        // ULTRA: cada pieza emite un resplandor suave de su color (bloom)
        world();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.3 * a;
        const R = d.r * 2.8;
        ctx.drawImage(glowDot(d.type.color), px - R, py - R, R * 2, R * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = a;
      place(px, py, d.rot, sc);
      // solo la parte visible del sprite (ver sprites.trimBox): mismo resultado, menos píxeles
      const [tx, ty, tw] = img.trim;
      const u = (hs * 2) / img.width;
      ctx.drawImage(img, tx, ty, tw, tw, -hs + tx * u, -hs + ty * u, tw * u, tw * u);
      const an = d.type.animV?.[d.variant] ?? d.type.anim;
      // fragmentos de casco: la brasa de la rotura se enfría en ~6 s
      const heat = d.bornT ? Math.max(0.3, 1 - (G.t - d.bornT) / 6) : 1;
      // calidad Ligera: el debris recolectable no anima sus luces (es decorativo); peligros,
      // pesados y mejoras sí, porque su animación avisa de algo
      if (an && (!lowFx || d.type.hazard || d.type.heavy || d.type.pu || d.type.fuse)) drawAnim(ctx, an, rt, d.seed, a * heat, sc * k);
      // casco agrietado: chispas en las grietas (y humo en la etapa 2)
      if (d.dmg) drawAnim(ctx, damageAnim(d.variant % HULKS.length, d.dmg), rt, d.seed, a);
      if (crit || d.joltK) drawCritical(ctx, d, rt, crit, lw, false, part);
    }
    ctx.globalAlpha = 1;
  }

  // Núcleo inestable alterado: detrás, un resplandor rojo que crece; delante, el núcleo al
  // blanco, arcos de energía que saltan (cambian ~16 veces por segundo) y, en el último
  // cuarto de segundo, una implosión (anillo que se cierra) justo antes de la explosión.
  // Todo con drawImage/trazos 'lighter': pocos núcleos a la vez, coste mínimo.
  function drawCritical(ctx, d, rt, p, lw, behind, part) {
    const img = part !== 'vec';
    const vec = part !== 'img';
    world();
    ctx.globalCompositeOperation = 'lighter';
    if (behind) {
      const R = d.r * (2.2 + 2.6 * p);
      ctx.globalAlpha = (0.15 + 0.55 * p) * (0.65 + 0.35 * Math.sin(rt * (8 + 30 * p)));
      ctx.drawImage(glowDot('#f43f5e'), d.x - R, d.y - R, R * 2, R * 2);
    } else {
      if (d.joltK && img) {
        const R = d.r * (1.6 + 1.4 * (1 - d.joltK));
        ctx.globalAlpha = d.joltK;
        ctx.drawImage(glowDot('#ffffff'), d.x - R, d.y - R, R * 2, R * 2);
      }
      if (p > 0) {
        const R = d.r * (0.5 + 0.9 * p);
        ctx.globalAlpha = p * (0.7 + 0.3 * Math.sin(rt * 40));
        if (img) ctx.drawImage(glowDot('#fff1f2'), d.x - R, d.y - R, R * 2, R * 2);
      }
      if (p > 0 && vec) {
        // arcos de energía
        const n = 2 + Math.floor(p * 3);
        const f = Math.floor(rt * 16);
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = lw * (0.9 + 0.6 * p);
        ctx.globalAlpha = 0.4 + 0.4 * p;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          let h = Math.sin((f + i * 7.3) * 12.9898 + d.seed * 78.2) * 43758.5;
          const a0 = (h - Math.floor(h)) * TAU;
          const L = d.r * (0.8 + 1.0 * p);
          let x = d.x + Math.cos(a0) * d.r * 0.5;
          let y = d.y + Math.sin(a0) * d.r * 0.5;
          ctx.moveTo(x, y);
          for (let k = 1; k <= 4; k++) {
            h = Math.sin((f + i * 3.1 + k) * 78.233) * 43758.5;
            const off = (h - Math.floor(h) - 0.5) * 1.3;
            x = d.x + Math.cos(a0 + off) * (d.r * 0.5 + (L * k) / 4);
            y = d.y + Math.sin(a0 + off) * (d.r * 0.5 + (L * k) / 4);
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        // implosión final
        if (d.fuse < 0.25) {
          const k = d.fuse / 0.25;
          ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = lw * 2.5;
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * (1 + 3.2 * k), 0, TAU);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ULTRA: atmósfera luminosa alrededor del planeta (halo azul que respira despacio)
  function planetBloom(ctx, rt) {
    const pr = G.planetR ?? GEO.planetR;
    const R = pr * (2.1 + 0.06 * Math.sin(rt * 0.7));
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34;
    ctx.drawImage(glowDot('#38bdf8'), -R, -R, R * 2, R * 2);
    // segunda capa: atmósfera ancha y muy suave que respira a otro ritmo
    const R2 = pr * (3.4 + 0.12 * Math.sin(rt * 0.43 + 1));
    ctx.globalAlpha = 0.12;
    ctx.drawImage(glowDot('#818cf8'), -R2, -R2, R2 * 2, R2 * 2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // Tutorial: señala la pieza que importa en este paso. Anillo blanco que late, cuatro
  // esquinas que se cierran y una flecha que rebota encima (siempre derecha)
  function drawTutTarget(ctx, d, rt) {
    world();
    const lw = 1 / G.S;
    const k = (rt * 1.6) % 1;
    const R = d.r * 1.9 + 0.01;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = lw * 1.8;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const rr = R * (1.15 - 0.12 * Math.sin(rt * 5));
      ctx.moveTo(d.x + Math.cos(a - 0.32) * rr, d.y + Math.sin(a - 0.32) * rr);
      ctx.arc(d.x, d.y, rr, a - 0.32, a + 0.32);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.5 * (1 - k);
    ctx.lineWidth = lw * 1.2;
    ctx.beginPath();
    ctx.arc(d.x, d.y, R * (1 + k * 0.9), 0, TAU);
    ctx.stroke();
    // flecha
    const y = d.y - R * 1.5 - 0.012 - Math.abs(Math.sin(rt * 4)) * 0.01;
    const w = 0.011;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(2,6,23,.8)';
    ctx.lineWidth = lw * 2;
    ctx.beginPath();
    ctx.moveTo(d.x, y + w);
    ctx.lineTo(d.x - w, y - w * 0.4);
    ctx.lineTo(d.x + w, y - w * 0.4);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
  }

  // Escudo planetario activo: cúpula de energía de celdas hexagonales alrededor del planeta,
  // con un brillo que la recorre y ondas que suben por ella. No caduca: dura hasta el
  // próximo impacto (scoring.damage la consume). Se despliega creciendo al activarse.
  function drawPlanetShield(ctx, rt) {
    const m = G.mods.find((x) => 'pshield' in x.mods);
    if (!m) return;
    const lw = 1 / G.S;
    const R0 = (G.planetR ?? GEO.planetR) * 1.22;
    const born = Math.min(1, (m.age ?? 1) / 0.5);
    const e = 1 - (1 - born) ** 3;
    const R = R0 * (0.8 + 0.2 * e);
    const a = e;
    world();
    ctx.globalCompositeOperation = 'lighter';
    if (G.touch) {
      // celular: la cúpula (resplandor y celdas con su ola) horneada en 16 pasos
      const f = Math.floor((((rt * 2.2) % TAU) / TAU) * 16) % 16;
      ctx.globalAlpha = a;
      const h0 = R * 1.25;
      ctx.drawImage(domeSheet(f, lw / R), (f % 4) * DOME, ((f / 4) | 0) * DOME, DOME, DOME, -h0, -h0, h0 * 2, h0 * 2);
      return domeRim(ctx, R, rt, lw, a);
    }
    ctx.globalAlpha = a * 0.22;
    const gs = R * 1.25;
    ctx.drawImage(glowDot('#60a5fa'), -gs, -gs, gs * 2, gs * 2);
    // celdas hexagonales (más visibles hacia el borde, como una cúpula curva)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.arc(0, 0, R * 0.62, 0, TAU, true);
    ctx.clip();
    const h = R * 0.16;
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = lw;
    // las celdas del mismo brillo van en UN trazo: antes, uno por celda (~45 por fotograma)
    const lv = SHIELD_LV;
    for (const l of lv) l.length = 0;
    for (let q = -7; q <= 7; q++) {
      for (let r = -7; r <= 7; r++) {
        const cx = h * 1.5 * q;
        const cy = h * Math.sqrt(3) * (r + q / 2);
        const dist = Math.hypot(cx, cy) / R;
        if (dist > 1.08 || dist < 0.55) continue;
        const wave = 0.5 + 0.5 * Math.sin(rt * 2.2 - dist * 9 + Math.atan2(cy, cx) * 2);
        const al = 0.05 + (dist - 0.55) * 0.5 + wave * 0.12;
        lv[Math.min(lv.length - 1, Math.floor((al / 0.44) * lv.length))].push(cx, cy);
      }
    }
    for (let l = 0; l < lv.length; l++) {
      if (!lv[l].length) continue;
      ctx.globalAlpha = a * ((l + 0.5) / lv.length) * 0.44;
      ctx.beginPath();
      for (let n = 0; n < lv[l].length; n += 2) {
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * TAU;
          const x = lv[l][n] + Math.cos(ang) * h * 0.9;
          const y = lv[l][n + 1] + Math.sin(ang) * h * 0.9;
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.closePath();
      }
      ctx.stroke();
    }
    ctx.restore();
    domeRim(ctx, R, rt, lw, a);
  }
  function domeRim(ctx, R, rt, lw, a) {
    ctx.globalAlpha = a * (0.55 + 0.12 * Math.sin(rt * 2.4));
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = lw * 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.stroke();
    // dos destellos que recorren la cúpula en sentidos opuestos
    ctx.strokeStyle = '#dbeafe';
    ctx.lineWidth = lw * 2.6;
    ctx.lineCap = 'round';
    ctx.globalAlpha = a * 0.85;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const hh = i ? Math.PI - rt * 0.6 : rt * 0.9;
      ctx.moveTo(Math.cos(hh) * R, Math.sin(hh) * R);
      ctx.arc(0, 0, R, hh, hh + 0.5);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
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
    drawSatellite(ctx, G.skin, rt, look.heat ?? 0, 0, 0, { dmg: look.dmg ?? s.dmg, deployed: look.deployed });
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
    // separación de los motores laterales (2 gemelos, o los 2 de las cubiertas del Warden)
    const twin = M.engines.length >= 2 ? ex * u : 0;
    return [s.x - Math.sin(s.rot) * ey, s.y + Math.cos(s.rot) * ey, twin];
  }

  function drawPlayer(ctx, rt) {
    const s = G.sat;
    const sk = G.skin;
    const col = G.danger ? '#f43f5e' : sk.colors.a;
    const lw = 1 / G.S;

    // Campo de absorción con la forma de la toma de esta unidad y su propia animación
    // (field.js). El degradado se guarda allí: no se crea uno nuevo por fotograma.
    ctx.save();
    ctx.translate(s.x, s.y);
    drawField(ctx, G, rt, col, lw * 1.2);
    ctx.restore();

    // Carga del pulso: indicador propio de cada nave, y SOLO mientras recarga
    // (pulsering.js). Al llenarse se apaga solo: con el pulso listo no hay nada alrededor
    // de la nave y el campo de absorción se lee sin estorbos.
    drawPulseRing(ctx, G, rt, s.x, s.y, B.sat.r * G.ES * 3.4, lw);

    // Estela de iones (debajo de la nave)
    const [ax, ay, spread] = nozzle();
    const tw = B.sat.r * G.ES * 0.55;
    const trot = modelOf(sk).engines.length ? s.rot : null;
    drawTrail(ctx, sk, tw, rt, ax, ay, spread, trot);

    // Absorción propia de la nave: lo que entra por debajo del casco
    world();
    drawAbsorb(ctx, 'under', rt, lw, M.k);

    // Nave (parpadea si es invulnerable tras un golpe)
    if (s.invuln > 0 && Math.sin(rt * 40) > 0) ctx.globalAlpha = 0.35;
    const ab = G.ability?.id;
    if (ab === 'phase') ctx.globalAlpha = 0.45 + 0.2 * Math.sin(rt * 14); // fase espectral
    const boost = ab ? 1 : 0;
    const speed = Math.hypot(s.hvx ?? s.vx, s.hvy ?? s.vy);
    // Retroceso del cañón de riel del Phantom: la nave cede un instante hacia atrás
    const gun = sk.model === 'phantom' ? phantomGun() : null;
    const kick = gun ? gun.recoil * gun.recoil * B.sat.r * G.ES * 0.35 : 0;
    place(s.x - Math.sin(s.rot) * kick, s.y + Math.cos(s.rot) * kick, s.rot, B.sat.r * G.ES * 0.9);
    // Propulsores laterales: en las naves que giran, según el giro; en el resto, según el desplazamiento
    const side = sk.motion.steer ? -s.turn : Math.max(-1, Math.min(1, (s.hvx ?? s.vx) / 0.6));
    drawSatellite(ctx, sk, rt, boost, Math.min(1, speed / 0.8), side, { dmg: s.dmg, repair: repairLook(G), deployed: ab === 'drones', gun, guns: sk.model === 'titan' && G.phase === 'playing' ? titanGuns() : null, net: sk.model === 'recon' ? cargoInfo() : null, energy: s.energy });
    ctx.globalAlpha = 1;
    // ...y lo que entra en su núcleo de energía (por encima)
    world();
    drawAbsorb(ctx, 'over', rt, lw, M.k);
    // LUZ DE MAESTRÍA (módulo de la nave al nivel 3): dos destellos que la orbitan. Solo dos
    // imágenes ya horneadas por fotograma, sin trazos: igual en PC y en celular
    if (G.modLv >= 3) {
      const R = B.sat.r * G.ES * 2.1;
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const a = rt * 1.9 + i * Math.PI;
        const z = Math.sin(a); // delante o detrás: cambia tamaño y brillo, como en órbita
        const q = B.sat.r * G.ES * (0.42 + 0.16 * z);
        ctx.globalAlpha = 0.62 + 0.3 * z;
        ctx.drawImage(glowDot(i ? sk.colors.b : sk.colors.a), s.x + Math.cos(a) * R - q, s.y + z * R * 0.42 - q, q * 2, q * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  return {
    resize,
    draw,
    // para el banco de pruebas (?bench=1): envíos reales del lote de WebGL
    get glStats() {
      if (!useGL || !gb) return null;
      const st = gb.stats;
      return { draws: st.draws + bgDraws, uploads: st.uploads, pages: st.pages, bg: bgDraws };
    },
  };
}

// la gráfica se reinició: lo horneado se rehace al volver a pedirlo
onRebake(() => {
  dome = null;
});
