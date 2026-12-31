// Arranque: conecta módulos, gestiona el ciclo de partida y corre el loop.
import { BALANCE as B } from './config/balance.js';
import { liveVoices } from './audio/mix.js';
import { getSkin, isUnlocked, refreshUnlocks, migrateUnlocks, relockUnlocks, noteRun, dressed, setFinish } from './config/skins.js';
import { EDITION, STORE } from './config/edition.js';
import { initPlatform, loadingDone, gameplay, midgame, rewarded, canRewarded, buy, ownsItem, happy } from './core/platform.js';
import { G, resetRun } from './core/state.js';
import { createLoop } from './core/loop.js';
import { warmBackdrop } from './game/backdrop.js';
import { initReady, readyMenu } from './game/ready.js';
import { runPrep } from './core/prep.js';
import { createGovernor, PERF_LEVELS as PERF, startLevel } from './core/perf.js';
import { nextLesson } from './ui/academy.js';
import { LESSONS, courseOf, initTutorial, setCourse, startTutorial, stopTutorial, tutPace, updateTutorial } from './game/tutorial.js';
import { initPlanetHits, tickPlanetHits, clearPlanetHits } from './game/planethit.js';
import { detectTier } from './core/device.js';
import { watchGPU } from './core/gpuwatch.js';
import { rebake } from './core/baked.js';
import { initInput, poll, press, flush, releaseHold, setInputOpts } from './core/input.js';
import * as store from './core/storage.js';
import { on, emit } from './core/events.js';
import { initAudio, setSound, setMusic, playMusic, muffleMusic, resetMusicState, startEngine, stopEngine, holdAudio } from './core/audio.js';
import { setLang, detectLang, t } from './core/i18n.js';
import { updatePlayer, stopAbility } from './game/player.js';
import { updateOrbits } from './game/orbital.js';
import { updateWaves, startMode } from './game/waves.js';
import { hasMark, markOf, bestText } from './config/modes.js';
import { initRepair, tickRepair } from './game/repair.js';
import { tickScoring } from './game/scoring.js';
import { tickMods } from './game/modifiers.js';
import { resetPower, tickPower } from './game/power.js';
import { sweep, clearAll, resetRarity } from './game/entities.js';
import { initParticles, updateParticles, clearParticles, setParticleCap, setParticleDensity } from './game/particles.js';
import { createRenderer } from './game/renderer.js';
import { createHud } from './ui/hud.js';
import { createScreens } from './ui/screens.js';
import { initMilestones } from './ui/milestones.js';
import { initCombo } from './game/combo.js';
import { initJuice, tickJuice, timeScale, resetJuice } from './game/juice.js';
import { resetTrail, setTrailTint } from './game/trail.js';
import { initFx } from './game/fx.js';
import { initShipFx, tickShipFx, deathTime } from './game/shipfx.js';
import { initAchievements, beginRun, tickAchievements, endRun as achEndRun, runUnlocks, runHitless, syncUnits } from './game/achievements.js';
import { initMissions, beginRunMissions, tickMissions, endRunMissions, bonusXp } from './game/missions.js';
import { snapGoals } from './ui/goals.js';
import { runScrap, payRanks, applyShop, trailOf, pulseOf, trialCost, modLevel } from './game/economy.js';
import { ACADEMY, RUN_SCRAP } from './config/economy.js';
import { RUN_XP } from './config/missions.js';
import { MOD_RUNS } from './config/modules.js';
import { initCoach, startCoach, tickCoach } from './game/coach.js';
import { initFirstRun, lessonOn, startFirstRun, stopFirstRun, tickFirstRun } from './game/firstRun.js';
import { initKessler, tickKessler } from './game/kessler.js';
import { initClip, tickClip, resetClip, bestClip, holdClip } from './game/clip.js';
import { initRevive } from './game/revive.js';
import { initUpgrades } from './game/upgrades.js';
import { initEcho, resetEcho, clearEcho, tickEcho, leaveEcho } from './game/echo.js';
import { initRadio, tickRadio, resetRadio } from './ui/radio.js';
import { migrateModes, openModes, modeOpen } from './config/unlocks.js';
import { setVolumes } from './audio/engine.js';
import { initCargo, resetCargo, updateCargo } from './game/cargo.js';
import { initHazardFx, updateHazardFx, clearHazardFx } from './game/hazardfx.js';
import { initPowerFx, prepShip } from './game/pufx.js';
import { initPulseWave, updatePulseWave, clearPulseWave, setPulseTint } from './game/pulsewave.js';
import { drainPlanets, planetReady } from './game/space/planets.js';
import { initGlide } from './ui/glide.js';
import { initAbsorb } from './game/absorb.js';
import { initTangle, clearTangle } from './game/tangle.js';
import { setJuiceOpts } from './game/juice.js';
import { dailySignal, dailyCfg } from './game/daily.js';
import { TIERS, goalsOf, tierOf } from './config/signalRanks.js';
import { BENCH, BENCH_COPIES, initBench, benchFrame, benchText } from './core/bench.js';

initBench(); // ?bench=1: cuenta las órdenes de dibujo por fotograma (ver core/bench.js)
// Con ?bench=1 también quedan a mano el estado y el renderizador, para medir un mismo
// fotograma exacto desde fuera (comparaciones antes/después). Sin la marca no se expone nada.

const save = store.load();
migrateUnlocks(save);
relockUnlocks(save); // una vez: bloquea todas las unidades salvo Recon (se vuelven a ganar)
migrateModes(save); // modos progresivos (quien ya jugaba los conserva todos)
refreshUnlocks(save);
store.save();
const isTouch = matchMedia('(pointer: coarse)').matches;
const canvas = document.getElementById('game');
const renderer = createRenderer(canvas, G, { onGLLost: () => gpu.webglLost() });
const hud = createHud(document.getElementById('hud'), G);
let rt = 0;

// Partida nueva: entre partidas la plataforma puede poner un anuncio (ella decide cuándo:
// CrazyGames y Poki controlan la frecuencia). Nunca antes de la primera ni en el tutorial.
let played = false;
let busy = false;
async function playRun(mode, invited = false) {
  if (busy) return;
  if (!invited && !modeOpen(mode, save)) return; // modo aún cerrado (reto recibido: sí se juega)
  busy = true;
  try {
    if (played && mode !== 'tutorial') await midgame();
  } finally {
    busy = false;
  }
  startRun(mode);
}
// Prueba de una unidad bloqueada: el jugador elige ver un anuncio y la vuela UNA partida
let trialId = null;
// (o con chatarra: pay)
async function trialRun(id, pay = false) {
  const cost = trialCost(save, id); // la primera prueba de cada unidad es gratis
  const free = !cost;
  if (pay && !free) {
    if (busy || save.scrap < cost) return false;
    save.scrap -= cost;
    store.save();
    trialId = id;
    startRun('normal');
    return true;
  }
  if (busy || (!free && !canRewarded())) return false;
  busy = true;
  let ok = free;
  try {
    if (!free) ok = await rewarded();
  } finally {
    busy = false;
  }
  if (!ok) return false;
  if (free) save.seen.push(`try:${id}`);
  trialId = id;
  startRun('normal');
  return true;
}

const ui = createScreens({
  play: playRun,
  pause,
  resume,
  restart: () => { leaveRun(); playRun(G.mode); },
  trial: trialRun,
  canRewarded,
  // Informe: «Duplicar XP» con un anuncio (la misma XP de la partida otra vez)
  doubleXp: async (n) => {
    if (busy || !(n > 0) || !(await rewarded())) return false;
    bonusXp(n);
    if (refreshUnlocks(save).length) syncUnits();
    store.save();
    return true;
  },
  // Pack Fundador (tienda de CrazyGames)
  buyFounder: async () => {
    if (busy) return false;
    busy = true;
    let ok = false;
    try {
      ok = await buy(STORE.founder);
    } finally {
      busy = false;
    }
    if (!ok) return false;
    grantFounder();
    happy();
    return true;
  },
  getClip: () => bestClip(),
  setFinish: (id, fin) => {
    setFinish(save, id, fin);
    store.save();
    if (G.skin?.id === id) wear(getSkin(id));
  },
  quit: () => { const r = leaveRun(); toMenu(); if (r) ui.banked(r); },
  equip,
  getSave: () => save,
  persist: () => store.save(),
  setTrail: (id) => {
    save.trail = id;
    setTrailTint(trailOf(save));
  },
  setPulse: (id) => {
    save.pulse = id;
    setPulseTint(pulseOf(save));
  },
  setLang: (l) => { setLang(l); store.set('lang', l); },
  toggleSound: () => { store.set('sound', !save.sound); setSound(save.sound); },
  toggleMusic: () => { store.set('music', !save.music); setMusic(save.music); },
  setQuality: (q) => { store.set('quality', q); applyQuality(); },
  howtoDone: () => store.set('tutorial', true),
  startTutorial: (course) => { setCourse(course); startRun('tutorial'); },
  setOpt: (k, v) => { store.set(k, v); applyOpts(); },
  wipe: () => { store.wipe(); location.reload(); },
}, G);

// Ajustes de comodidad: volumen, sacudida, destellos, números, fondo, FPS, vibración, mano
const fpsEl = document.getElementById('fps');
function applyOpts() {
  setVolumes(save.musicVol, save.sfxVol);
  setJuiceOpts({ shake: save.shake, flashes: save.flashes });
  G.opt = { popups: save.popups, bgAnim: save.bgAnim, engine: save.engine, flashes: save.flashes, sens: save.sens, smart: save.smart, aim: save.aim, view: save.view };
  setInputOpts({ relPulse: save.relPulse });
  fpsEl.hidden = !save.fps && !BENCH;
  document.body.dataset.hand = save.hand;
  document.body.classList.toggle('no-flash', !save.flashes);
  if (G.phase === 'playing') (save.engine ? startEngine(G.skin) : stopEngine());
}
const buzz = (ms) => save.vibrate && isTouch && navigator.vibrate?.(ms);
on('hit', () => buzz(70));
on('shipGone', () => buzz([60, 40, 160]));
on('ability', () => buzz(25));
on('hulkCrack', () => buzz(15));
on('hulkBreak', () => buzz(35));
on('explode', () => buzz(40));
on('planetShield', () => buzz(30));
on('overload', () => buzz([50, 30, 50]));

// Calidad: «Automática» la decide el gobernador de rendimiento. Empieza según la gama del
// dispositivo (baja · media · alta, device.js) y se adapta a lo que rinde de verdad y a la
// tasa de refresco de la pantalla (60–144 Hz). ULTRA solo se ofrece en gama alta.
const DEV = detectTier();
G.tier = DEV.tier;
G.gpu = DEV.gpu;
G.hz = 60;
const LV = DEV.touch ? 'perfLv3' : 'perfPc';
const gov = createGovernor({
  level: save[LV] >= 0 ? save[LV] : startLevel(DEV),
  // ULTRA automático solo en PC de gama alta: en celulares la nitidez extra cuesta casi el
  // triple de píxeles y la batería; quien lo quiera lo elige a mano en Ajustes
  // y solo con tarjeta gráfica potente (no basta con muchos núcleos): ULTRA pinta 2,25 veces más
  // píxeles. Si una vez no lo sostuvo, no se vuelve a intentar solo: cada intento era un tirón
  allowUltra: DEV.strong && !DEV.touch && !save.noUltra,
  // subir de nivel rehace los fondos: se espera al menú o al descanso entre oleadas
  calm: () => G.phase !== 'playing' || G.wave.phase === 'rest',
  onChange: (lv, _, from) => {
    if (from === 0) store.set('noUltra', true);
    store.set(LV, lv);
    if (save.quality === 'auto') applyQuality();
  },
  onHz: (hz) => { G.hz = hz; },
});
function applyQuality() {
  const auto = save.quality === 'auto';
  const lv = auto ? PERF[gov.level] : null;
  const q = auto ? lv.q : save.quality === 'ultra' ? 'high' : save.quality;
  G.dprScale = auto ? lv.scale : 1;
  G.quality = q;
  G.ultra = auto ? !!lv.ultra : save.quality === 'ultra';
  Object.assign(G.limits, B.limits[G.ultra ? 'ultra' : q]);
  // «Automática» en celular: antes de pasar a Ligera (nivel de resolución 74 % o menos) apaga
  // los adornos vivos del fondo. Ahí el límite es el número de órdenes, no la resolución
  const eco = auto && G.touch && lv.scale <= 0.75;
  G.gfx = eco ? { ...B.gfx[q], rocks: 0, twk: 0 } : B.gfx[G.ultra ? 'ultra' : q];
  // PC (no táctil): más partículas a la vez y más chispas por explosión, porque le sobra
  // rendimiento; celular y tableta, como siempre
  const pc = !G.touch;
  setParticleCap(Math.round(G.limits.particles * (pc && q !== 'low' ? 1.25 : 1)));
  setParticleDensity(G.ultra ? (pc ? 1.6 : 1.4) : q === 'low' ? 0.6 : pc ? 1.2 : 1);
  document.body.classList.toggle('lowfx', q === 'low');
  renderer.resize();
  redraw = true; // cambiar la calidad vacía el lienzo: repintar aunque haya una pantalla encima
  // los planetas se rehacen en su hilo: con el juego en pausa, repintar cuando ya estén listos
  for (const ms of [350, 1100, 2400]) setTimeout(() => { redraw = true; }, ms);
  ui?.gfx?.();
}

// Pack Fundador: compra en CrazyGames o «Edición de apoyo» (itch.io). Persistente.
function grantFounder() {
  if (!save.owned.includes('founder')) save.owned.push('founder');
  refreshUnlocks(save);
  store.save();
}

function equip(id) {
  const sk = getSkin(id);
  if (!isUnlocked(sk, save)) return;
  store.set('skin', sk.id);
  wear(sk);
}
// Pone una nave en uso (colores del HUD incluidos) SIN guardarla como elegida: la Señal del
// día presta su nave aunque no esté desbloqueada, y al salir se vuelve a la del jugador
function wear(base) {
  const sk = dressed(base, save); // con su acabado (solo color)
  G.skin = sk;
  const root = document.documentElement.style;
  root.setProperty('--accent', sk.colors.a);
  root.setProperty('--accent-2', sk.colors.b);
  root.setProperty('--glow', `${sk.colors.glow}73`);
}

// Pista de cada modo (los que no tienen la suya usan la de Normal)
const MUSIC = { normal: 'normal', hunt: 'caos', kessler: 'blitz', tutorial: 'normal', chain: 'normal', daily: 'normal' };
// la nave del jugador vuelve a estar en uso (tras volar la prestada de la Señal del día)
const ownShip = () => G.skin?.id !== save.skin && wear(getSkin(save.skin));

function startRun(mode) {
  stopCount();
  dropDraft();
  document.activeElement?.blur?.();
  stopAbility(G);
  clearAll(G);
  clearParticles();
  clearPulseWave();
  // Señal del día: la nave y la anomalía de hoy (misma partida para todos)
  const sig = mode === 'daily' ? dailySignal() : null;
  // prueba con anuncio: solo esta partida (nunca en la Señal del día ni en el tutorial)
  const trial = !sig && mode !== 'tutorial' && trialId ? getSkin(trialId) : null;
  trialId = null;
  if (sig) wear(getSkin(sig.ship));
  else if (trial) wear(trial);
  else ownShip();
  resetRun(mode, sig ? dailyCfg(sig) : undefined);
  G.signal = sig;
  G.goals = sig ? goalsOf(sig) : null; // metas del día: Bronce, Plata, Oro y Leyenda
  G.trial = trial?.id ?? null;
  G.kessler = false;
  G.revived = false; // rescate con anuncio: una oferta por partida (game/revive.js)
  resetClip();
  resetRarity();
  resetJuice();
  resetTrail(G.sat.x, G.sat.y);
  // primera partida de la vida del jugador: lecciones cortas con el mundo quieto (game/firstRun.js)
  G.firstRun = mode === 'normal' && !sig && !trial && save.stats.games === 0;
  // mejoras permanentes del taller: en todos los modos menos la Señal del día (igual para
  // todos) y el tutorial
  if (!sig && mode !== 'tutorial') applyShop(G, save);
  G.modLv = sig || trial || mode === 'tutorial' ? 0 : modLevel(save, G.skin.id);
  startCoach();
  stopFirstRun();
  resetCargo();
  resetEcho();
  resetRadio();
  clearHazardFx();
  clearPlanetHits();
  stopTutorial();
  beginRun(mode, G.skin);
  beginRunMissions();
  snapGoals(save); // metas del informe final: de dónde parte cada barra
  flush();
  releaseHold();
  hud.reset();
  // en la Señal del día, el mejor DE HOY (cada señal empieza de cero)
  hud.setBest(sig ? (save.daily.key === sig.key ? save.daily.best : 0) : bestText(t, mode, save));
  hud.show(true);
  ui.show(null);
  loop.setPaused(false);
  resetMusicState();
  resetPower();
  prepShip();
  muffleMusic(false);
  playMusic(MUSIC[mode] ?? 'normal');
  if (save.engine) startEngine(G.skin);
  if (mode === 'tutorial') courseOf() === 'basic' ? startFirstRun(toAcademy) : startTutorial();
  if (G.firstRun) startFirstRun();
  if (sig) emit('dailyStart', sig);
  startMode(G);
  gameplay(true);
}

function pause() {
  if (count) { // interrumpida a media cuenta atrás: vuelve al panel de pausa
    stopCount();
    return ui.show('pause');
  }
  if (G.phase !== 'playing') return;
  G.phase = 'paused';
  gameplay(false);
  loop.setPaused(true);
  holdClip(true);
  ui.show('pause');
  muffleMusic(true);
  stopEngine();
}

// Al volver de la pausa, cuenta atrás corta con el mundo quieto y a la vista: da tiempo a
// ubicar la nave y a poner el dedo (antes se reanudaba de golpe, con un meteoro encima)
const COUNT_MS = 450;
let count = 0; // temporizador de la cuenta atrás (0 = no hay)
function stopCount() {
  clearInterval(count);
  count = 0;
  hud.count(0);
}
function resume() {
  if (G.phase !== 'paused' || G.picking || count) return; // eligiendo mejora: solo la tarjeta la cierra
  ui.show(null);
  let n = 3;
  hud.count(n);
  count = setInterval(() => {
    if (--n > 0) return hud.count(n);
    stopCount();
    go();
  }, COUNT_MS);
}
function go() {
  G.phase = 'playing';
  holdClip(false);
  gameplay(true);
  flush();
  releaseHold();
  loop.setPaused(false);
  ui.show(null);
  muffleMusic(false);
  if (save.engine) startEngine(G.skin);
}

// Mejoras entre oleadas (game/upgrades.js): el mundo queda quieto mientras se elige
function holdForUpgrade(v) {
  if (v) {
    if (G.phase !== 'playing') return;
    G.phase = 'paused';
    G.picking = true;
    holdClip(true);
    gameplay(false);
    loop.setPaused(true);
    stopEngine();
  } else if (G.picking) {
    G.picking = false;
    go();
  }
}

// Al salir de la Academia, a su lista de lecciones
function toAcademy() {
  toMenu();
  ui.show('howto');
}

function toMenu() {
  stopCount();
  dropDraft();
  gameplay(false);
  stopTutorial();
  stopFirstRun();
  stopAbility(G);
  stopEngine();
  G.death = null;
  resetCargo();
  clearHazardFx();
  clearEcho();
  resetRadio();
  clearTangle();
  clearAll(G);
  clearParticles();
  clearPulseWave();
  G.phase = 'menu';
  ownShip();
  hud.show(false);
  loop.setPaused(false);
  ui.refresh();
  ui.show('menu');
  muffleMusic(false);
  playMusic('menu');
}

// Lo que suma una partida a la cuenta, como datos sueltos (sirve también para el borrador)
const runData = () => ({
  mode: G.mode, score: G.score, wave: G.wave.n, combo: G.combo.max, expelled: G.stats.expelled,
  absorbed: G.stats.absorbed, dist: G.stats.dist, key: G.signal?.key ?? '',
  hitless: runHitless(), mark: markOf(G),
  ship: G.signal || G.trial ? '' : G.skin.id, // nave propia: suma para abrir su módulo
});
function bankRun(r) {
  const s = save.stats;
  s.games++;
  if (r.ship in save.flown) save.flown[r.ship]++;
  s.expelled += r.expelled;
  s.absorbed += r.absorbed;
  s.bestCombo = Math.max(s.bestCombo, r.combo);
  if (!hasMark(r.mode)) s.bestWave = Math.max(s.bestWave, r.wave); // sus niveles no son oleadas
  s.distance += r.dist * 100; // 1 u de mundo = 100 km de órbita
  const was = save.best[r.mode] ?? 0;
  const mark = r.mark ?? 0;
  const top = save.marks[r.mode] ?? 0;
  let record = hasMark(r.mode) ? mark > top || (mark === top && mark > 0 && r.score > was) : r.score > was;
  if (record) {
    save.best[r.mode] = r.score;
    if (hasMark(r.mode)) save.marks[r.mode] = mark;
  }
  // Señal del día: cuenta el MEJOR de hoy (intentos ilimitados); al cambiar de día empieza de 0
  let best = save.best[r.mode];
  if (r.mode === 'daily' && r.key) {
    const d = save.daily;
    if (d.key !== r.key) Object.assign(d, { key: r.key, best: 0, tries: 0, wave: 0, tier: -1 });
    d.tries++;
    record = r.score > d.best;
    if (record) Object.assign(d, { best: r.score, wave: r.wave });
    // medalla: una por señal, la mejor de ese día
    const tier = tierOf(d.best, goalsOf(dailySignal(Date.parse(r.key))));
    if (tier > d.tier) {
      if (d.tier >= 0) save.medals[TIERS[d.tier].id] = Math.max(0, save.medals[TIERS[d.tier].id] - 1);
      save.medals[TIERS[tier].id]++;
      d.tier = tier;
    }
    best = d.best;
  }
  noteRun(save, r.mode, r.score, r.wave, r.combo, r.hitless, mark); // marcas para desbloquear unidades
  return { best, record };
}

// ─── Partidas que no terminan perdiendo ───
// Salir o reiniciar desde la pausa cierra la partida como cualquier otra: cuentan el récord,
// la chatarra, la XP, los logros y las misiones. Las de menos de RUN_SCRAP.minT s, o sin
// jugar, no cuentan.
const counts = () => (G.phase === 'playing' || G.phase === 'paused' || G.phase === 'revive') && !G.modeCfg?.tutorial && G.acted && G.t >= RUN_SCRAP.minT;
function leaveRun() {
  if (!counts()) return null;
  const r = closeRun();
  G.phase = 'over';
  return r;
}

// BORRADOR. En el celular el sistema puede cerrar el juego mientras está en segundo plano (una
// llamada, otra app). Al ocultarse se apunta la partida en curso y, si el juego se cerró, la
// próxima vez se cobra. Si el jugador vuelve y sigue, el borrador se borra al terminar.
const DRAFT = 'ds2:run';
function dropDraft() {
  try { localStorage.removeItem(DRAFT); } catch { /* sin almacenamiento */ }
}
function saveDraft() {
  if (!counts()) return;
  const xp = Math.min(RUN_XP.max, RUN_XP.base + Math.floor(G.score / RUN_XP.per));
  try { localStorage.setItem(DRAFT, JSON.stringify({ ...runData(), scrap: runScrap(G, save), xp })); } catch { /* cuota llena o modo privado */ }
}
function claimDraft() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(DRAFT)); } catch { /* dañado: se descarta */ }
  dropDraft();
  if (!r || !(r.mode in save.best) || !['score', 'wave', 'combo', 'expelled', 'absorbed', 'dist', 'scrap', 'xp'].every((k) => Number.isFinite(r[k]))) return null;
  bankRun(r);
  save.scrap += r.scrap;
  save.mis.xp += r.xp;
  save.tutorial = true;
  refreshUnlocks(save);
  store.save();
  return r;
}

function finalize() {
  const before = openModes(save);
  const { best, record } = bankRun(runData());
  const fresh = refreshUnlocks(save); // desbloqueos persistentes (sin duplicados)
  store.save();
  return {
    score: G.score, best, record, mark: markOf(G), wave: G.wave.n, combo: G.combo.max,
    expelled: G.stats.expelled, absorbed: G.stats.absorbed,
    noPulses: !!G.modeCfg.pulses && G.pulses <= 0, // Reacción en cadena: terminó por quedarse sin pulsos
    unlocked: fresh,
    // se acaba de abrir el módulo de esta nave en el taller
    module: !G.signal && !G.trial && save.flown[G.skin.id] === MOD_RUNS ? G.skin.name : '',
    modes: openModes(save).filter((m) => !before.includes(m)), // modos que se abren ahora
    kessler: !!G.kessler && G.lives <= 0 && !G.modeCfg.time, // la última vida se perdió por colapso
    trial: G.trial ? G.skin.name : null, // prueba con anuncio: el informe lo recuerda
    // para compartir la partida (tarjeta y enlace de reto)
    signal: G.signal, mode: G.mode, bosses: G.wave.bosses ?? 0, time: G.t, skin: G.skin.id,
    hits: { ...G.hits }, // vidas perdidas por causa (informe: «por qué perdiste»)
  };
}

// Rango nuevo al reclamar misiones: premio y aviso
on('rankUp', () => {
  const g = payRanks(save);
  if (!g) return;
  store.save();
  ui.rankUp(g);
});

// Cierra las cuentas de la partida (récord, logros, XP, chatarra) y devuelve su informe
function closeRun() {
  if (!save.tutorial) store.set('tutorial', true); // ya jugó: la próxima vez, al menú
  played = true;
  stopAbility(G);
  const result = finalize();
  achEndRun(result);
  result.ach = [...runUnlocks()];
  result.xp = endRunMissions(result);
  result.scrap = runScrap(G, save);
  save.scrap += result.scrap;
  result.eco = leaveEcho(); // tu nave queda en la Costura (game/echo.js)
  result.rank = payRanks(save); // rango nuevo: su premio sale en el informe
  store.save();
  // Requisitos que dependen de lo que se suma al cerrar la partida (días de la Señal, logros
  // y XP de piloto): se revisan otra vez para que la unidad salga ya en este informe
  const more = refreshUnlocks(save);
  if (more.length) {
    result.unlocked.push(...more);
    syncUnits(); // logros de «unidades desbloqueadas»
    store.save();
  }
  dropDraft();
  return result;
}

on('gameover', () => {
  gameplay(false);
  const result = closeRun();
  if (result.record || result.unlocked.length) happy();
  // Si la nave se destruye, el informe final espera a que termine su secuencia
  setTimeout(() => {
    hud.show(false);
    ui.showOver(result);
  }, 600 + deathTime(G) * 1000); // de la derrota al informe: rápido (reintentar en 1 toque)
  // Tras el estribillo de fin de partida vuelve el ambiente del menú
  setTimeout(() => G.phase === 'over' && playMusic('menu'), 3200);
});

on('input:pause', () => {
  if (G.phase === 'playing') pause();
  else if (G.phase === 'paused') resume();
  else ui.back();
});

// INTERRUPCIONES: pestaña o app oculta, otra ventana delante (también la cortina de avisos del
// celular) o teléfono girado a media partida → pausa. Al ocultarse, además, borrador.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  saveDraft();
  pause();
});
addEventListener('pagehide', saveDraft);
addEventListener('blur', pause);
let tall = innerHeight > innerWidth;
document.querySelectorAll('[data-press]').forEach((b) => b.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  press(b.dataset.press);
}));
// Al arrastrar el borde de la ventana (o al esconderse la barra del navegador en el celular)
// llegan decenas de avisos seguidos, y cada uno rehacía TODOS los fondos a pantalla completa
// (medido: 40 avisos = 2,4 GB pedidos a la gráfica). Ahora se rehacen una vez, al terminar, y
// solo si el tamaño cambió; mientras tanto el navegador estira la imagen que ya había
let sized = '';
let sizing = 0;
const sizeNow = () => `${innerWidth}x${innerHeight}@${devicePixelRatio}`;
sized = sizeNow();
addEventListener('resize', () => {
  if (tall !== innerHeight > innerWidth) {
    tall = !tall;
    if (isTouch) pause();
  }
  clearTimeout(sizing);
  sizing = setTimeout(() => {
    if (sized === sizeNow()) return;
    sized = sizeNow();
    renderer.resize();
    redraw = true; // el lienzo se vacía al cambiar de tamaño: hay que repintarlo aunque esté cubierto
  }, 140);
});

// La gráfica se reinició: la partida se pausa (nadie pierde vidas a oscuras) y, al volver, se
// rehacen todas las imágenes. Varios repintados: los planetas se montan de uno en uno
// Si cae por segunda vez en la misma sesión, ese equipo va justo: se dibuja como mucho a 1080p
// (en celular, 1,2 millones de píxeles) hasta recargar, para que no vuelva a pasar
let falls = 0;
let fellAt = -1e9;
const gpu = watchGPU(canvas, {
  onLost() {
    pause();
    if (performance.now() - fellAt > 4000 && ++falls === 2) G.safePx = isTouch ? 1.2e6 : 1920 * 1080;
    fellAt = performance.now();
  },
  onBack() {
    rebake();
    renderer.resize();
    ui.repaint();
    window.__bootFxAgain?.(); // la pantalla de carga, si sigue a la vista
    for (let i = 0; i < 24; i++) setTimeout(() => { redraw = true; }, i * 90);
  },
});

function update(rawDt) {
  if (save.fps) f0 = performance.now();
  tickJuice(rawDt);
  const dt = rawDt * timeScale(); // hit-stop: la simulación casi se congela un instante
  const inp = poll();
  if (G.phase === 'playing') {
    // primera partida: el mundo va a su ritmo (0 = quieto mientras se lee); la nave, siempre al suyo
    // (en la Academia, igual: detenido mientras se lee o se apunta)
    const w = dt * tickFirstRun(rawDt) * (G.modeCfg.tutorial ? tutPace(rawDt) : 1);
    updatePlayer(G, inp, dt);
    if (G.modeCfg.tutorial) updateTutorial(G, dt);
    if (w > 1e-5) {
      G.t += w;
      tickMods(G, w);
      tickPower(G, w);
      updateCargo(w);
      updateHazardFx(w);
      if (!G.modeCfg.tutorial && !lessonOn()) updateWaves(G, w);
      tickRepair(G, w);
      tickEcho(w);
      updateOrbits(G, w);
      tickScoring(G, w);
    }
    tickCoach(rawDt);
    tickKessler(rawDt);
    if (!G.firstRun) tickRadio(rawDt); // la historia espera a la segunda partida: un texto a la vez
  } else if (G.phase === 'over') {
    updateOrbits(G, dt); // el campo sigue moviéndose detrás del informe final
  }
  tickShipFx(G, dt);
  tickAchievements(dt);
  tickMissions(rawDt);
  sweep(G);
  updateParticles(dt);
  updatePulseWave(dt);
  tickPlanetHits(dt);
}

let fpsT = 0;
let fpsN = 0;
// Medidor (Ajustes → Mostrar FPS): FPS · ms de trabajo del procesador por fotograma (lógica +
// dibujo en el hilo principal) · resolución interna · camino de dibujo. Para comprobar en el
// propio celular qué limita: si los ms son bajos y los FPS también, el límite es la GPU.
let f0 = 0;
let cpuMs = 0;
// Con una pantalla encima (pausa, informe final, ajustes…) el mundo se congela: su último
// fotograma sigue en el lienzo y no se vuelve a pintar. Detrás de un panel no se nota, y
// repintar la escena entera 60 veces por segundo calienta el teléfono y gasta batería (en
// pausa el medidor marcaba el mismo trabajo que jugando). El reloj de dibujo también se
// detiene, así que al reanudar todo sigue donde estaba, sin saltos.
let redraw = false;
// (eligiendo mejora el mundo está quieto bajo la tarjeta: no se redibuja)
const covered = () => G.picking || (G.phase !== 'menu' && (document.body.dataset.screen ?? 'game') !== 'game');
// Pantalla de carga (index.html, opaca): mientras tapa el juego, el cielo del menú que queda
// debajo se dibuja solo 1 de cada 12 fotogramas, lo justo para tener todo listo y caliente
// cuando se desvanece (al empezar a irse, is-out, vuelve a dibujarse en cada fotograma).
const bootEl = document.getElementById('boot');
let bootN = 0;
const bootCover = () => !!bootEl?.isConnected && !bootEl.classList.contains('is-out') && bootN++ % 12 !== 0;
function render(dt) {
  const r0 = f0 || performance.now();
  f0 = 0;
  const frozen = (covered() || bootCover()) && !redraw; // mundo congelado bajo una pantalla
  if (!frozen) {
    redraw = false;
    rt += dt;
  }
  // Se mide donde se dibuja el cielo completo (partida y portada del menú); las secciones
  // del menú lo tapan y siempre van sobradas, así que no cuentan
  const heavy = G.phase === 'playing' || (G.phase === 'menu' && document.body.dataset.screen === 'menu');
  // la tasa de la pantalla se estima siempre; la calidad solo se ajusta en «Automática»
  if (heavy && !frozen && save.quality === 'auto' && !loop.paused) gov.tick(performance.now());
  else gov.tick(performance.now(), false);
  if (!frozen) {
    renderer.draw(rt, dt);
    tickClip(); // grabando el mejor momento: copia del fotograma
    if (G.phase === 'playing') hud.update();
    ui.tick(rt);
  }
  // lo que está por verse se pinta en el tiempo que sobra (core/prep.js)
  runPrep(performance.now() - r0, G.phase !== 'playing', 1000 / G.hz);
  // El medidor sigue vivo con el mundo congelado: así se ve que no se está dibujando
  if (save.fps || BENCH) {
    benchFrame(frozen ? null : renderer.glStats);
    cpuMs += performance.now() - r0;
    fpsN++;
    if ((fpsT += dt) >= 0.5) {
      const res = Math.round(G.dpr * 100) / 100;
      const head = `${Math.round(fpsN / fpsT)} FPS · ${(cpuMs / fpsN).toFixed(1)} ms · ${res}x · ${G.renderer === 'webgl' ? 'GL' : '2D'}${G.renderer === 'webgl' && !/[?&]bgl=0\b/.test(location.search) ? ' · fondo GL' : ' · fondo 2D'} · ${liveVoices()} voces${BENCH_COPIES ? ` · +${BENCH_COPIES} copias` : ''}${frozen ? ' · en pausa' : ''}`;
      fpsEl.textContent = BENCH ? `${head}\n${benchText()}` : head;
      fpsT = fpsN = cpuMs = 0;
    }
  }
}

const loop = createLoop({ update, render, dtMax: B.view.dtMax });
if (BENCH) {
  // Con el bucle en pausa, `step` avanza un número exacto de fotogramas con el mismo paso de
  // tiempo: así una misma escena da SIEMPRE la misma imagen y se pueden comparar dos
  // versiones del juego píxel a píxel.
  window.__ds2 = {
    G, renderer, loop, save,
    draw: (t) => renderer.draw(t, 1 / 60),
    step(dt = 1 / 60, n = 1) {
      loop.setPaused(true);
      for (let i = 0; i < n; i++) {
        update(dt);
        render(dt);
      }
    },
  };
}

// Inicio (cada etapa avisa a la pantalla de carga)
window.__ds2Alive = true; // arranque seguro (index.html): los módulos llegaron y se ejecutan
const boot = window.__boot;
const step = (v, k) => boot?.step(v, k) ?? Promise.resolve();
// Anuncios: silencio total y el juego quieto mientras duran
on('adStart', () => {
  holdAudio(true);
  if (G.phase === 'playing') pause();
});
on('adEnd', () => holdAudio(false));

async function start() {
  const plat = initPlatform(); // SDK de la plataforma en paralelo a la carga
  await step(0.6, 's2');
  document.body.classList.toggle('is-touch', isTouch);
  if (isTouch) initGlide();
  setLang(save.lang || detectLang());
  equip(isUnlocked(getSkin(save.skin), save) ? save.skin : 'recon');
  await step(0.6, 's3');
  G.lazyPlanets = true; // los planetas se generan por partes (sin congelar la carga)
  applyQuality();
  G.lazyPlanets = false;
  // Solo se espera al planeta hogar: los del fondo se terminan de montar en segundo plano
  // (aparecen solos en cuanto están; antes la carga esperaba a todos)
  const planets = drainPlanets(G, (p) => boot?.set?.(0.6 + p * 0.22));
  await Promise.race([planets, planetReady('home')]);
  await step(0.8, 's4');
  warmBackdrop(G);
  await step(0.82, 's4');
  initAudio(save.sound, save.music);
  initParticles();
  initFx();
  initShipFx(G);
  initRepair(G);
  initTangle(G);
  initCargo(G);
  initHazardFx(G);
  initReady();
  initPowerFx(G);
  initPulseWave();
  initPlanetHits(G);
  initAbsorb(G);
  await step(0.92, 's5');
  initAchievements(G, save, () => store.save());
  initMissions(G, save, () => store.save());
  const saved = claimDraft(); // partida que el sistema cerró a medias: se cobra ahora
  if (payRanks(save)) store.save(); // quien ya tenía rango recibe sus premios una vez
  setTrailTint(trailOf(save));
  setPulseTint(pulseOf(save));
  initJuice(matchMedia('(prefers-reduced-motion: reduce)').matches);
  initTutorial(G, {
    play: () => { stopTutorial(); startRun('normal'); },
    menu: () => toAcademy(),
    left: () => LESSONS.filter((id) => !save.academy.done.includes(id)).length,
    next: () => nextLesson(save),
    // lección aprendida: chatarra la primera vez, y un extra al completarlas todas
    learned: (id, all) => {
      const { done } = save.academy;
      if (done.includes(id)) return 0;
      done.push(id);
      const whole = all.every((x) => done.includes(x));
      const n = ACADEMY.lesson + (whole ? ACADEMY.all : 0);
      save.scrap += n;
      save.tutorial = true;
      if (whole) save.tutorialDone = true;
      store.save();
      return n;
    },
    // la gran cadena: piezas de este intento y mejor marca
    record: (n) => {
      const isNew = n > save.academy.best;
      if (isNew) {
        save.academy.best = n;
        store.save();
      }
      return { n, best: save.academy.best, isNew };
    },
  });
  applyOpts();
  initMilestones(document.getElementById('hud'));
  initCombo(document.getElementById('hud'));
  initCoach(G, document.getElementById('hud'), save, () => store.save());
  initFirstRun(G, document.getElementById('hud'));
  initKessler(G, document.getElementById('hud'));
  initClip(G, canvas);
  initRevive(G, document.getElementById('hud'), { rewarded, canRewarded, gameplay, best: () => save.best[G.mode] ?? 0 });
  initRadio(document.getElementById('hud'));
  initEcho(G, save);
  initUpgrades(G, document.getElementById('hud'), { hold: holdForUpgrade });
  initInput(canvas);
  await plat; // como mucho unos segundos; sin SDK el juego sigue igual
  if (EDITION === 'supporter' || ownsItem(STORE.founder)) grantFounder();
  ui.refresh();
  loadingDone();
  readyMenu(); // se va haciendo de a poco con el menú a la vista
  try {
    sessionStorage.removeItem('ds2:bootTry'); // cargó bien: se reinicia el contador de reintentos
  } catch {
    // sin sessionStorage (modo privado estricto): no pasa nada
  }
  // Primera visita: el toque de «Comenzar» lleva directo a una partida (sin manual ni menú)
  const firstVisit = !save.tutorial && save.stats.games === 0;
  ui.show(save.tutorial || firstVisit ? 'menu' : 'howto');
  loop.start();
  // Bienvenida: el toque/tecla desbloquea el audio y arranca la música del menú
  const enter = () => {
    if (firstVisit) return playRun('normal');
    playMusic('menu');
    if (saved) ui.banked(saved, true);
  };
  if (boot) boot.ready(enter, { prep: firstVisit }); // jugador nuevo: barra de preparación antes de lanzar
  else enter();
}
start();
