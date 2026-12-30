// Fachada de audio: conecta los eventos del juego con los efectos (js/audio/sfx.js) y
// decide qué música suena y con qué intensidad (js/audio/music.js). Se activa con el
// primer gesto del jugador (los navegadores no permiten sonido antes).
import { on } from './events.js';
import { G } from './state.js';
import { unlock, prepareAudio, setSfxOn, setMusicOn, muffle, adHold } from '../audio/engine.js';
import { SFX } from '../audio/sfx.js';
import { playMusic, stopMusic, setIntensity } from '../audio/music.js';
import { SHIP_SFX, startEngine, stopEngine, tickEngine } from '../audio/shipsfx.js';

export { playMusic, stopMusic, startEngine, stopEngine };
export const setSound = setSfxOn;
export const setMusic = setMusicOn;
export const muffleMusic = muffle;
export const holdAudio = adHold;

// Intensidad: base por fase de oleada + "caliente" con combo alto. Kessler: según lo lleno que
// esté el anillo
const I = { wave: 0, hot: 0, hotT: 0 };
function refresh() {
  const kess = G.phase === 'playing' && G.mode === 'kessler';
  setIntensity(kess ? (G.saturation > 0.8 ? 3 : G.saturation > 0.5 ? 2 : 1) : Math.min(2, I.wave + I.hot));
}

export function resetMusicState() {
  I.wave = I.hot = 0;
  refresh();
}

export function initAudio(sound, music) {
  setSfxOn(sound);
  setMusicOn(music);
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, unlock, { passive: true });
  try { prepareAudio(); } catch { /* sin Web Audio: el juego sigue en silencio */ }

  on('absorb', (e) => SFX.absorb(e.kind, e.combo, e.x));
  on('expel', (e) => e.kind !== 'toxic' && SFX.destroy(e.kind, e.x, e.r, 1, e.id, e.cls));
  on('toxicBurst', (e) => SFX.destroy('toxic', e.x, e.r, 1.15, e.id));
  on('shatter', (e) => e.kind !== 'toxic' && SFX.destroy(e.kind, e.x, e.r, 0.9, e.id, e.cls));
  on('chem', (e) => SFX.hazard({ k: 'chem', sub: e.k, x: e.x, j: e.j }));
  on('hz', (e) => SFX.hazard(e));
  on('burn', (e) => SFX.burn(e.x));
  on('impact', (e) => {
    SFX.destroy(e.kind, e.x, e.r, 1.4, e.id, e.cls);
    SFX.planetHit(e.x, e.r, e.cls);
  });
  on('carom', (e) => SFX.carom(e.n, e.x));
  on('clank', (e) => SFX.clank(e.x));
  on('shove', (e) => SFX.shove(e.x, e.k));
  on('pulse', (e) => {
    SFX.pulse(e.hits); // golpe común (peso)
    if (G.skin) SHIP_SFX.pulse(G.skin, e.charge); // timbre propio de la nave
  });
  on('pulseFail', () => SFX.pulseFail());
  on('hit', () => {
    SFX.hit();
    SHIP_SFX.hit(G.skin);
  });
  on('shieldBreak', () => SFX.shieldBreak());
  on('planetShield', () => SFX.planetShield());
  on('explode', (e) => SFX.explode(e.x));
  // La Maraña: se junta, se rompe o cae (con los sonidos que ya existen)
  on('tangleForm', (e) => { SFX.shove(e.x, 1); SFX.toll(e.x, 3); });
  on('tangleWake', (e) => SFX.rewind(e.x));
  on('tangleStun', (e) => SFX.stun(e.x));
  on('tangleShade', (e) => SFX.shade(e.x));
  on('tangleBare', (e) => { SFX.shove(e.x, 0.7); SFX.toll(e.x); });
  on('tangleBreak', (e) => SFX.explode(e.x));
  on('tangleWarn', (e) => SFX.coil(e.x));
  on('tangleWhip', (e) => SFX.whip(e.x));
  on('tangleSwing', (e) => SFX.swing(e.x));
  on('tangleHook', (e) => SFX.shove(e.x, 0.9));
  on('tangleShot', (e) => SFX.shove(e.x, 0.8));
  on('tangleFall', (e) => { SFX.destroy('hulk', e.x, 0.06, 1.4, 'hulk'); SFX.planetHit(e.x, 0.06, 'large'); });
  // El Eco: nave perdida que vuelve, se engancha, se salva, repite tu pulso o se pierde
  for (const [ev, k] of [['ecoFound', 'found'], ['ecoLink', 'link'], ['ecoSaved', 'saved'], ['ecoPulse', 'pulse'], ['ecoLeave', 'leave'], ['ecoLost', 'lost']]) on(ev, (e) => SFX.eco(k, e));
  on('ecoHit', (e) => SFX.clank(e.x));
  on('hulkCrack', (e) => SFX.hulkCrack(e.x, e.stage));
  on('hulkBreak', (e) => SFX.hulkBreak(e.x));
  on('coreJolt', (e) => SFX.coreJolt(e.x));
  on('coreTick', (e) => SFX.coreTick(e.x, e.p));
  on('powerup', (e) => SFX.powerup(e.id));
  // Habilidades: cada unidad suena distinta al activar, al actuar y al terminar
  on('ability', () => SHIP_SFX.abilityStart(G.skin, G.ability?.ab));
  on('abilityFx', (e) => SHIP_SFX.abilityFx(e.kind, e));
  on('abilityEnd', (e) => SHIP_SFX.abilityEnd(e.id));
  on('shipDeath', (e) => {
    stopEngine(0.5);
    SHIP_SFX.death(e.type);
  });
  on('surgeReady', () => SFX.surgeReady());
  on('clean', () => SFX.clean());
  on('overload', () => SFX.overload());
  on('kesslerBeep', (e) => SFX.kessler(e.k));
  on('milestone', (e) => {
    SFX.milestone(e.tier);
    if (e.tier >= 1) {
      I.hot = 1;
      refresh();
    }
  });
  on('comboEnd', () => {
    I.hot = 0;
    refresh();
  });
  on('wave', (e) => {
    // el jefe sube la intensidad de la música al máximo de oleada; la recuperación, a reposo
    I.wave = e.phase === 'surge' ? (e.boss ? 2 : 1) : 0;
    if (e.phase === 'surge') SFX.waveSurge();
    else if (e.phase === 'calm' && e.boss) SHIP_SFX.bossWarn();
    else if (e.phase === 'calm' && e.n > 1) SFX.waveCalm();
    refresh();
  });
  // Jefe vencido → recuperación: fanfarria, y reparación propia de cada nave (o bonus)
  on('bossDown', () => SHIP_SFX.bossDown());
  on('repairStart', (e) => SHIP_SFX.repair(e.skin, e.dur));
  on('repairBonus', () => SHIP_SFX.repairBonus());
  on('gameover', () => {
    stopMusic(1.4);
    // Si la nave se destruye, el estribillo final llega después de su explosión
    const lost = !G.modeCfg.time && G.lives <= 0;
    setTimeout(() => SFX.gameover(), lost ? 1300 : 0);
    if (!lost) stopEngine(0.6);
  });
  on('ui', () => SFX.ui());

  // Kessler: avalancha en camino, avalancha y respiro (con los sonidos que ya existen)
  on('kessWarn', () => SFX.waveSurge());
  on('kessDrop', () => SFX.shove(0, 1));
  on('kessRelief', () => SFX.clean());
  // Revisión periódica barata (Kessler: el anillo se llena)
  setInterval(refresh, 500);
  // Motor de la nave: propulsión según la velocidad y averías según el daño
  setInterval(() => {
    if (G.phase !== 'playing') return;
    tickEngine(Math.min(1, Math.hypot(G.sat.hvx ?? G.sat.vx, G.sat.hvy ?? G.sat.vy) / 0.8), G.sat.dmg, 0.08);
  }, 80);
}
