// Arranque: conecta módulos, gestiona el ciclo de partida y corre el loop.
import { BALANCE as B } from './config/balance.js';
import { SKINS, getSkin, isUnlocked } from './config/skins.js';
import { G, resetRun } from './core/state.js';
import { createLoop } from './core/loop.js';
import { initInput, poll, press, flush } from './core/input.js';
import * as store from './core/storage.js';
import { on } from './core/events.js';
import { initAudio, setSound, setMusic, playMusic, muffleMusic, resetMusicState } from './core/audio.js';
import { setLang, detectLang } from './core/i18n.js';
import { updatePlayer } from './game/player.js';
import { updateOrbits } from './game/orbital.js';
import { updateWaves } from './game/waves.js';
import { tickScoring } from './game/scoring.js';
import { tickMods } from './game/modifiers.js';
import { sweep, clearAll, resetRarity } from './game/entities.js';
import { initParticles, updateParticles, clearParticles, setParticleCap } from './game/particles.js';
import { createRenderer } from './game/renderer.js';
import { createHud } from './ui/hud.js';
import { createScreens } from './ui/screens.js';
import { initMilestones } from './ui/milestones.js';
import { initJuice, tickJuice, timeScale, resetJuice } from './game/juice.js';
import { resetTrail } from './game/trail.js';
import { initFx } from './game/fx.js';

const save = store.load();
const isTouch = matchMedia('(pointer: coarse)').matches;
const canvas = document.getElementById('game');
const renderer = createRenderer(canvas, G);
const hud = createHud(document.getElementById('hud'), G);
let rt = 0;

const ui = createScreens({
  play: startRun,
  pause,
  resume,
  restart: () => startRun(G.mode),
  quit: toMenu,
  equip,
  getSave: () => save,
  setLang: (l) => { setLang(l); store.set('lang', l); },
  toggleSound: () => { store.set('sound', !save.sound); setSound(save.sound); },
  toggleMusic: () => { store.set('music', !save.music); setMusic(save.music); },
  setQuality: (q) => { store.set('quality', q); applyQuality(); },
  howtoDone: () => store.set('tutorial', true),
}, G);

function applyQuality() {
  const q = save.quality === 'auto' ? (isTouch ? 'low' : 'high') : save.quality;
  G.quality = q;
  Object.assign(G.limits, B.limits[q]);
  setParticleCap(G.limits.particles);
  document.body.classList.toggle('lowfx', q === 'low');
  renderer.resize();
}

function equip(id) {
  const sk = getSkin(id);
  if (!isUnlocked(sk, save)) return;
  G.skin = sk;
  store.set('skin', sk.id);
  const root = document.documentElement.style;
  root.setProperty('--accent', sk.colors.a);
  root.setProperty('--accent-2', sk.colors.b);
  root.setProperty('--glow', `${sk.colors.glow}73`);
}

function startRun(mode) {
  document.activeElement?.blur?.();
  clearAll(G);
  clearParticles();
  resetRun(mode);
  resetRarity();
  resetJuice();
  resetTrail(G.sat.x, G.sat.y);
  flush();
  hud.reset();
  hud.setBest(save.best[mode] ?? 0);
  hud.show(true);
  ui.show(null);
  loop.setPaused(false);
  resetMusicState();
  muffleMusic(false);
  playMusic(mode);
}

function pause() {
  if (G.phase !== 'playing') return;
  G.phase = 'paused';
  loop.setPaused(true);
  ui.show('pause');
  muffleMusic(true);
}

function resume() {
  if (G.phase !== 'paused') return;
  G.phase = 'playing';
  flush();
  loop.setPaused(false);
  ui.show(null);
  muffleMusic(false);
}

function toMenu() {
  clearAll(G);
  clearParticles();
  G.phase = 'menu';
  hud.show(false);
  loop.setPaused(false);
  ui.refresh();
  ui.show('menu');
  muffleMusic(false);
  playMusic('menu');
}

function finalize() {
  const s = save.stats;
  const before = new Set(SKINS.filter((k) => isUnlocked(k, save)).map((k) => k.id));
  s.games++;
  s.expelled += G.stats.expelled;
  s.absorbed += G.stats.absorbed;
  s.bestCombo = Math.max(s.bestCombo, G.combo.max);
  s.bestWave = Math.max(s.bestWave, G.wave.n);
  const record = G.score > (save.best[G.mode] ?? 0);
  if (record) save.best[G.mode] = G.score;
  store.save();
  return {
    score: G.score, best: save.best[G.mode], record, wave: G.wave.n, combo: G.combo.max,
    expelled: G.stats.expelled, absorbed: G.stats.absorbed, timed: !!G.modeCfg.time,
    unlocked: SKINS.filter((k) => !before.has(k.id) && isUnlocked(k, save)),
  };
}

on('gameover', () => {
  const result = finalize();
  setTimeout(() => {
    hud.show(false);
    ui.showOver(result);
  }, 900);
  // Tras el estribillo de fin de partida vuelve el ambiente del menú
  setTimeout(() => G.phase === 'over' && playMusic('menu'), 3200);
});

on('input:pause', () => {
  if (G.phase === 'playing') pause();
  else if (G.phase === 'paused') resume();
  else ui.back();
});

document.addEventListener('visibilitychange', () => document.hidden && pause());
document.querySelectorAll('[data-press]').forEach((b) => b.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  press(b.dataset.press);
}));
addEventListener('resize', () => renderer.resize());

function update(rawDt) {
  tickJuice(rawDt);
  const dt = rawDt * timeScale(); // hit-stop: la simulación casi se congela un instante
  const inp = poll();
  if (G.phase === 'playing') {
    G.t += dt;
    tickMods(G, dt);
    updatePlayer(G, inp, dt);
    updateWaves(G, dt);
    updateOrbits(G, dt);
    tickScoring(G, dt);
  } else if (G.phase === 'over') {
    updateOrbits(G, dt); // el campo sigue moviéndose detrás del informe final
  }
  sweep(G);
  updateParticles(dt);
}

function render(dt) {
  rt += dt;
  renderer.draw(rt, dt);
  if (G.phase === 'playing') hud.update();
  ui.tick(rt);
}

const loop = createLoop({ update, render, dtMax: B.view.dtMax });

// Inicio
document.body.classList.toggle('is-touch', isTouch);
setLang(save.lang || detectLang());
equip(isUnlocked(getSkin(save.skin), save) ? save.skin : 'recon');
applyQuality();
initAudio(save.sound, save.music);
playMusic('menu');
initParticles();
initFx();
initJuice(matchMedia('(prefers-reduced-motion: reduce)').matches);
initMilestones(document.getElementById('hud'));
initInput(canvas);
ui.refresh();
ui.show(save.tutorial ? 'menu' : 'howto');
loop.start();
