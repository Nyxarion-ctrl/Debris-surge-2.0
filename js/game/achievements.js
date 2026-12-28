// Seguimiento de logros: escucha los eventos del juego, lleva las medidas de la partida
// actual y las acumuladas (guardadas en save.ach) y desbloquea al cumplir cada meta.
// Al desbloquear emite 'achievement' (el HUD muestra el aviso) y guarda.
import { on as onEvent, emit } from '../core/events.js';
import { BALANCE as B } from '../config/balance.js';
import { afk } from '../core/state.js';
import { ACHIEVEMENTS, BY_STAT } from '../config/achievements.js';
import { SKINS, isUnlocked } from '../config/skins.js';
import { ANOMALIES } from './daily.js';
import { MODES, hasMark } from '../config/modes.js';

const CATS6 = ['normal', 'satellite', 'military', 'special', 'ancient', 'legendary'];
const LEGENDS = ['l_heart', 'l_antimatter', 'l_magnetar', 'l_dyson', 'l_quasar'];
const ODDS = ['o_glove', 'o_toolbag', 'o_toilet', 'o_duck', 'o_car']; // rarezas (config/debris.js)
const DAY = 86400000;
const HAZARDS = new Set(['toxic', 'meteor', 'hulk', 'unstable']);
const bits = (n) => {
  let c = 0;
  for (; n; n &= n - 1) c++;
  return c;
};

let save = null;
let G = null;
// Nada de lo que pasa en el tutorial cuenta para logros ni misiones
const on = (name, fn) => onEvent(name, (e) => { if (G?.mode !== 'tutorial') fn(e); });
let persist = () => {};
let done = new Set();
let life = null; // medidas acumuladas (save.ach.s)
let run = {};
let dirtyT = 0;
let runNew = []; // logros conseguidos en la partida actual (para el informe final)

const freshRun = () => ({
  rAbsorbed: 0, rExpelled: 0, combo: 0, wave: 0, hunt: 0, score: 0, kessT: 0,
  caromMax: 0, pulseHits: 0, abilityKills: 0, curKills: 0, rAbilities: 0, rHazards: 0,
  hitless: 0, lastLife: 0, surgeX25: 0, multMax: 0, overloadSurvive: 0, zeroSat: 0, speedrun: 0,
  runMinutes: 0, runCats: 0, catMask: 0, puTrio: 0, puSet: new Set(), pacifist: 0, rPulses: 0,
  huntClean: 0, shieldSave: 0, record: 0, hit: false, overloaded: false, lastDist: 0,
  rBosses: 0, rRelief: 0, bossFlawless: 0, huntFlawless: 0, bossHit: false,
  chainScore: 0, chainWave: 0, chainLink: 0, dailyScore: 0,
});

// Valor actual de una medida
function value(a) {
  if (a.stat === 'meta') return done.size - (done.has('meta') ? 1 : 0);
  return a.scope === 'run' ? run[a.stat] ?? 0 : life[a.stat] ?? 0;
}

function unlock(a) {
  done.add(a.id);
  save.ach.done.push(a.id);
  runNew.push(a);
  emit('achievement', a);
  dirtyT = 0.01; // guardar pronto
  check('meta');
}

function check(stat) {
  const list = BY_STAT[stat];
  if (!list) return;
  for (const a of list) if (!done.has(a.id) && value(a) >= a.goal) unlock(a);
}

// Lo que pasa solo no cuenta: ni con la partida desatendida (afk) ni al terminar una partida
// en la que no se tocó nada. (Fuera de una partida, p. ej. el hangar, no aplica.)
const idle = () => (G.phase === 'playing' ? afk(G) : G.phase === 'over' && !G.acted);

// Medidas acumuladas
function addL(stat, n = 1) {
  if (idle()) return;
  life[stat] = (life[stat] ?? 0) + n;
  check(stat);
}
function maxR(stat, v) {
  if (v > (run[stat] ?? 0) && !idle()) {
    run[stat] = v;
    check(stat);
  }
}
function setL(stat, v) {
  if (v !== life[stat] && !idle()) {
    life[stat] = v;
    check(stat);
  }
}

export function initAchievements(game, saveData, saveFn) {
  G = game;
  save = saveData;
  persist = saveFn;
  life = save.ach.s;
  // Logros revisados (metas nuevas): se quitan los que ya no existen y los «de una partida»
  // cuya mejor marca guardada ya cumple la meta nueva se conceden sin aviso
  const valid = new Set(ACHIEVEMENTS.map((a) => a.id));
  save.ach.done = save.ach.done.filter((id) => valid.has(id));
  for (const a of ACHIEVEMENTS) {
    if (a.scope === 'run' && a.stat !== 'meta' && !save.ach.done.includes(a.id) && (life[`best_${a.stat}`] ?? 0) >= a.goal) save.ach.done.push(a.id);
  }
  done = new Set(save.ach.done);
  run = freshRun();
  syncUnits();
  // Revisión completa al arrancar (p. ej. metas ya cumplidas en guardados anteriores)
  for (const stat in BY_STAT) if (stat !== 'meta' && ACHIEVEMENTS.some((a) => a.stat === stat && a.scope === 'life')) check(stat);
  check('meta');

  const playing = () => G.phase === 'playing' && G.mode !== 'tutorial'; // el tutorial no cuenta

  on('absorb', (e) => {
    if (!playing()) return;
    addL('absorbed');
    maxR('rAbsorbed', run.rAbsorbed + 1);
    const ci = CATS6.indexOf(e.kind);
    if (ci >= 0) {
      addL(`cat_${e.kind}`);
      run.catMask |= 1 << ci;
      maxR('runCats', bits(run.catMask));
    }
    const li = LEGENDS.indexOf(e.id);
    if (li >= 0) {
      life.legendMask = (life.legendMask ?? 0) | (1 << li);
      setL('legendAll', bits(life.legendMask));
    }
    oddity(e);
  });
  // rareza atrapada o expulsada: colección de las 5
  const oddity = (e) => {
    const oi = ODDS.indexOf(e.id);
    if (oi < 0) return;
    life.oddMask = (life.oddMask ?? 0) | (1 << oi);
    setL('oddityAll', bits(life.oddMask));
  };
  // el pulso desvió trozos, púas o gotas (hazardfx.js)
  on('deflect', (e) => {
    if (!playing()) return;
    addL('deflects', e.n);
    maxR('deflectMax', e.n);
  });
  // fuego contra hielo (vapor) y meteoro de energía roto por ti (recarga)
  on('chem', (e) => playing() && e.k === 'steam' && addL('quench'));
  on('hz', (e) => playing() && e.k === 'energy' && e.gain && addL('energyCatch'));
  on('expel', (e) => {
    if (!playing()) return;
    addL('expelled');
    oddity(e);
    maxR('rExpelled', run.rExpelled + 1);
    if (HAZARDS.has(e.kind)) {
      addL(e.kind);
      maxR('rHazards', run.rHazards + 1);
    }
    if (G.ability) {
      run.curKills++;
      maxR('abilityKills', run.curKills);
    }
  });
  on('carom', (e) => {
    if (!playing()) return;
    addL('caroms');
    maxR('caromMax', e.n);
    if (G.mode === 'chain') maxR('chainLink', e.n);
  });
  // Reacción en cadena: pulsos devueltos por las cadenas (y por las oleadas limpias)
  on('pulsesGain', (e) => playing() && G.mode === 'chain' && addL('chainRefund', e.n));
  on('pulse', (e) => {
    if (!playing()) return;
    addL('pulses');
    run.rPulses++;
    maxR('pulseHits', e.hits - (e.gifts ?? 0));
  });
  on('combo', (n) => maxR('combo', n));
  on('comboMult', (m) => m >= B.combo.multMax && maxR('multMax', 1));
  on('milestone', (e) => e.tier === B.milestones.length - 1 && maxR('surgeX25', 1));
  on('ability', (e) => {
    if (!playing()) return;
    addL('abilities');
    run.curKills = 0;
    maxR('rAbilities', run.rAbilities + 1);
    const si = SKINS.findIndex((s) => s.id === e.skin);
    if (si >= 0) {
      life.abilityMask = (life.abilityMask ?? 0) | (1 << si);
      setL('allAbilities', bits(life.abilityMask));
    }
  });
  on('powerup', (e) => {
    if (!playing()) return;
    addL('powerups');
    run.puSet.add(e.id);
    maxR('puTrio', run.puSet.size);
  });
  on('shieldBreak', () => {
    addL('shields');
    maxR('shieldSave', 1);
  });
  on('clean', () => {
    addL('clean');
  });
  on('hit', () => {
    run.hit = true;
    run.bossHit = true;
  });
  // Oleadas jefe: el golpe solo cuenta para «sin un rasguño» si es durante el jefe
  on('bossDown', () => {
    if (!playing()) return;
    // La Cacería lleva su propia cuenta: ahí salen seguidas y regalaría las naves que piden jefes
    if (G.mode === 'hunt') {
      maxR('hunt', G.wave.bosses);
      if (!run.bossHit && G.wave.n >= 3) maxR('huntFlawless', 1);
      return;
    }
    addL('bosses');
    maxR('rBosses', run.rBosses + 1);
    if (!run.bossHit) maxR('bossFlawless', 1);
  });
  on('tangleForm', (e) => playing() && G.mode === 'hunt' && G.wave.n >= 3 && !e.fat && maxR('huntClean', 1));
  // La Maraña (en cualquier modo) y los respiros de Kessler
  on('tangleBreak', () => playing() && addL('tangles'));
  on('tangleHit', (e) => playing() && !e.core && addL('torn', e.n));
  on('tangleMiss', () => playing() && addL('whips'));
  on('tangleBack', () => playing() && addL('sentBack'));
  on('kessRelief', () => {
    if (!playing()) return;
    addL('kessRelief');
    maxR('rRelief', run.rRelief + 1);
  });
  // naves rescatadas de la Costura (echo.js): las tuyas y las de amigos van aparte
  on('ecoSaved', (e) => playing() && addL(e.sos ? 'sos' : 'ecos'));
  onEvent('sosBack', () => addL('sosBack')); // un amigo rescató la tuya (sos.js)
  on('repaired', () => playing() && addL('repairs'));
  on('hulkBreak', () => playing() && addL('hulk'));
  on('overload', () => { run.overloaded = true; });
  on('wave', (e) => {
    if (!playing()) return;
    if (e.boss && e.phase === 'calm') run.bossHit = false;
    if (hasMark(G.mode)) return; // sus niveles no son oleadas
    maxR('wave', e.n);
    if (G.mode === 'chain') maxR('chainWave', e.n);
    // Señal del día: cada anomalía cuenta como superada al llegar a la oleada 5 con ella
    if (G.mode === 'daily' && e.n >= 5 && G.signal) {
      const ai = ANOMALIES.findIndex((x) => x.id === G.signal.anomaly.id);
      if (ai >= 0) {
        life.anomMask = (life.anomMask ?? 0) | (1 << ai);
        setL('dailyAnoms', bits(life.anomMask));
      }
    }
    if (!run.hit) maxR('hitless', e.n);
    if (e.n >= 10 && G.t < 300) maxR('speedrun', 1);
    if (e.n >= 3 && run.rPulses === 0 && run.rAbsorbed >= 25) maxR('pacifist', 1);
    // Fin de oleada (empieza la calma de la siguiente)
    if (e.phase === 'calm' && e.n > 1) {
      const late = e.n > 8; // en las primeras oleadas salían solos
      if (late && G.lives === 1 && !G.modeCfg.time) maxR('lastLife', 1);
      if (late && G.saturation < 0.1) maxR('zeroSat', 1);
      if (run.overloaded && G.lives > 0) maxR('overloadSurvive', 1);
    }
  });
}

// Desbloqueos del hangar (se recalcula al abrir y al terminar cada partida)
export function syncUnits() {
  if (!save) return;
  setL('units', SKINS.filter((s) => isUnlocked(s, save)).length);
}

export function beginRun(mode, skin) {
  run = freshRun();
  runNew = [];
  const mi = MODES.indexOf(mode);
  if (mi >= 0) {
    life.modeMask = (life.modeMask ?? 0) | (1 << mi);
    setL('allModes', bits(life.modeMask));
  }
  const si = SKINS.findIndex((s) => s.id === skin.id);
  // la nave prestada de la Señal del día no cuenta como «unidad usada» si no es tuya
  if (si >= 0 && (mode !== 'daily' || isUnlocked(skin, save))) {
    life.unitMask = (life.unitMask ?? 0) | (1 << si);
    setL('allUnits', bits(life.unitMask));
  }
}

// Cada frame de partida: puntaje, tiempo y distancia
export function tickAchievements(dt) {
  if (!G || !save) return;
  if (G.phase === 'playing' && !afk(G)) {
    life.seconds = (life.seconds ?? 0) + dt;
    const min = Math.floor(life.seconds / 60);
    if (min !== life.minutes) setL('minutes', min);
    const rm = Math.floor(G.t / 60);
    if (rm > run.runMinutes) maxR('runMinutes', rm);
    if (G.score > run.score) maxR('score', G.score);
    const km = G.stats.dist * 100;
    if (km - run.lastDist >= 1) {
      addL('km', km - run.lastDist);
      run.lastDist = km;
    }
  }
  if (dirtyT > 0 && (dirtyT -= dt) <= 0) persist();
}

// Fin de partida (después de que main.js calcula el resultado)
export function endRun(result) {
  addL('games');
  addL('scoreTotal', result.score);
  if (G.mode === 'kessler') maxR('kessT', result.mark);
  if (G.mode === 'chain') maxR('chainScore', result.score);
  if (G.mode === 'daily' && G.signal) {
    maxR('dailyScore', result.score);
    addL('dailyRuns');
    // días distintos y racha de días seguidos (por el día UTC de la señal)
    const day = Math.floor(Date.parse(G.signal.key) / DAY);
    if (life.dailyLast !== day) {
      life.dailyRun = life.dailyLast === day - 1 ? (life.dailyRun ?? 0) + 1 : 1;
      life.dailyLast = day;
      addL('dailyDays');
      setL('dailyStreak', Math.max(life.dailyStreak ?? 0, life.dailyRun));
    }
  }
  if (result.record && result.score > 0 && life.games > 1) maxR('record', 1); // la primera partida no supera nada
  // Mejores marcas de partida: muestran el progreso de los logros "en una sola partida"
  for (const k of Object.keys(run)) {
    const v = run[k];
    if (typeof v === 'number' && v > (life[`best_${k}`] ?? 0)) life[`best_${k}`] = v;
  }
  syncUnits();
  persist();
}

// Para la pantalla: estado de cada logro
export function achState(a) {
  const v = a.stat === 'meta' ? done.size - (done.has('meta') ? 1 : 0) : a.scope === 'run' ? Math.max(life[`best_${a.stat}`] ?? 0, run[a.stat] ?? 0) : life[a.stat] ?? 0;
  return { done: done.has(a.id), value: Math.min(v, a.goal) };
}

export const runUnlocks = () => runNew;
// Última oleada a la que se llegó sin perder ninguna vida (requisito de Phantom)
export const runHitless = () => run.hitless;
