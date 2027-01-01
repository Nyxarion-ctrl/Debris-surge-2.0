// Misiones diarias/semanales, XP y rango de piloto, e historial de mejores partidas.
// Escucha los mismos eventos que los logros. Guarda en save.mis (xp + medidas s) y en
// save.runs (mejores partidas por modo, como texto compacto).
import { on as onEvent, emit } from '../core/events.js';
import { afk } from '../core/state.js';
import { MISSION_SCRAP } from '../config/economy.js';
import { MISSION_TEMPLATES, MISSION_BY_ID, MISSION_GROUPS, XP, RUN_XP, rankOf, migrateXp } from '../config/missions.js';
import { OLD_MODES, hasMark } from '../config/modes.js';
import { modeOpen } from '../config/unlocks.js';
import { extra } from './economy.js';

const HAZ = new Set(['toxic', 'meteor', 'hulk', 'unstable']);
const KINDS = new Set(['satellite', 'military', 'special', 'ancient', 'legendary']);
const DAY = 86400000;
const TOP = 10; // partidas guardadas por modo

let G = null;
// Nada de lo que pasa en el tutorial cuenta para logros ni misiones
const on = (name, fn) => onEvent(name, (e) => { if (G?.mode !== 'tutorial') fn(e); });
let save = null;
let S = null; // save.mis.s
let persist = () => {};
let dirty = 0;
let runXp = 0;

// Día y semana LOCALES (la semana empieza el lunes)
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
const weekOf = (d) => Math.floor((d + 3) / 7);

function rnd(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Plantilla estable (misma semilla → misma misión) de un grupo, apta para la ranura
// (slot 0 fácil · 1 media · 2 difícil · -1 semanal) y sin repetir las de `avoid`
// Solo entran las que el jugador ya puede cumplir: `wave` es la oleada en la que se estrena lo
// que piden. Su mejor oleada se anota al empezar el día y la semana (S.bd, S.bw), así la lista
// no cambia a mitad. Sin anotar (guardado de antes): todas, como hasta ahora
// Igual con los modos: se mira cuáles tenía abiertos al empezar el periodo (S.gd, S.gw:
// partidas · S.td, S.tw: Marañas vencidas)
const open = (m, slot) => !m.mode || modeOpen(m.mode, {
  modesAll: save.modesAll, modesKeep: save.modesKeep,
  stats: { games: (slot < 0 ? S.gw : S.gd) ?? Infinity }, ach: { s: { tangles: slot < 0 ? S.tw : S.td } },
});
const fits = (m, slot) => open(m, slot) && (m.wave ?? 0) <= ((slot < 0 ? S.bw : S.bd) ?? 99) && (slot < 0 ? m.week != null : (m.slots ?? [0, 1, 2]).includes(slot));
function pickIn(r, group, slot, avoid) {
  const pool = MISSION_TEMPLATES.filter((m) => m.group === group && fits(m, slot) && !avoid.includes(m.id));
  return pool.length ? pool[Math.floor(r() * pool.length)].id : null;
}
// 3 grupos distintos (de los 4), en orden estable para el periodo
function groups(r) {
  const g = [...MISSION_GROUPS];
  for (let i = g.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [g[i], g[j]] = [g[j], g[i]];
  }
  return g.slice(0, 3);
}

function dailyIds() {
  const d = S.day;
  const wk = weeklyIds(); // las diarias no repiten las de la semana
  const r = rnd(d * 7919 + 13);
  const gs = groups(r);
  const base = [];
  gs.forEach((g, i) => base.push(pickIn(r, g, i, [...base, ...wk]) ?? pickIn(r, g, i, base)));
  // «Cambiar»: otra misión del MISMO grupo y la misma dificultad
  return base.map((id, i) => {
    const k = S[`ro${i}`] ?? 0;
    if (!k) return id;
    const others = base.filter((_, j) => j !== i);
    return pickIn(rnd(d * 104729 + i * 131 + k * 977), gs[i], i, [...others, id, ...wk]) ?? id;
  });
}
function weeklyIds() {
  const r = rnd(S.week * 6151 + 7);
  const out = [];
  for (const g of groups(r)) out.push(pickIn(r, g, -1, out));
  return out;
}

// Lista de misiones activas con su estado
export function missionList() {
  flush();
  roll();
  const D = dailyIds().map((id, i) => ({ key: `d${i}`, slot: i, kind: 'day', t: MISSION_BY_ID[id], goal: MISSION_BY_ID[id].goals[i], xp: XP.day[i], scrap: extra(save, MISSION_SCRAP.day[i]), tier: i }));
  const W = weeklyIds().map((id, i) => ({ key: `w${i}`, slot: i, kind: 'week', t: MISSION_BY_ID[id], goal: MISSION_BY_ID[id].week, xp: XP.week[i], scrap: extra(save, MISSION_SCRAP.week), tier: 3 }));
  for (const m of [...D, ...W]) {
    m.value = Math.min(m.goal, S[m.key] ?? 0);
    m.done = m.value >= m.goal;
    m.claimed = !!S[`c${m.key}`];
  }
  return { daily: D, weekly: W };
}

const bestWave = () => Math.max(1, save.stats.bestWave ?? 0, save.lockBest?.wave ?? 0, save.lockBest?.caosWave ?? 0);

// Cambio de día / semana: reinicia lo que corresponde
function roll() {
  const d = today();
  if (S.day !== d) {
    for (const k of Object.keys(S)) if (/^(d\d|cd\d|nd\d|ro\d|rr|db)$/.test(k)) delete S[k];
    S.day = d;
    S.bd = bestWave();
    S.gd = save.stats.games;
    S.td = save.ach.s.tangles ?? 0;
    dirty = 0.01;
  }
  const w = weekOf(d);
  if (S.week !== w) {
    for (const k of Object.keys(S)) if (/^(w\d|cw\d|nw\d|wb)$/.test(k)) delete S[k];
    S.week = w;
    S.bw = bestWave();
    S.gw = save.stats.games;
    S.tw = save.ach.s.tangles ?? 0;
    dirty = 0.01;
  }
}

// Lo que suma cada jugada se apunta y se reparte junto, 4 veces por segundo: en una cadena grande
// caen decenas de piezas a la vez y cada una rehacía la lista de misiones entera varias veces
let sums = new Map(); // medida → cuánto se suma
let tops = new Map(); // medida → mejor marca
let wait = 0;
const add = (stat, n = 1) => sums.set(stat, (sums.get(stat) ?? 0) + n);
const best = (stat, v) => tops.set(stat, Math.max(tops.get(stat) ?? 0, v));
function flush() {
  wait = 0.25;
  if (!sums.size && !tops.size) return;
  const a = sums;
  const b = tops;
  sums = new Map();
  tops = new Map();
  const { daily, weekly } = missionList();
  for (const m of [...daily, ...weekly]) {
    const q = m.t.type === 'max' ? b.get(m.t.stat) : a.get(m.t.stat);
    if (q === undefined || m.claimed) continue;
    const was = S[m.key] ?? 0;
    const v = m.t.type === 'max' ? Math.max(was, q) : m.t.type === 'sum' ? was + q : was;
    if (v === S[m.key]) continue;
    S[m.key] = v;
    dirty = dirty || 1.5;
    if (v >= m.goal && !S[`n${m.key}`]) {
      S[`n${m.key}`] = 1;
      emit('missionDone', m);
      dirty = 0.01;
    }
  }
}

export function initMissions(game, saveData, saveFn) {
  G = game;
  save = saveData;
  S = save.mis.s;
  persist = saveFn;
  // Nueva escala de XP: la XP guardada se convierte una sola vez (mismo rango y progreso)
  if (!save.mis.v2) {
    save.mis.xp = migrateXp(save.mis.xp ?? 0);
    save.mis.v2 = 1;
    persist();
  }
  // Lista de misiones cambiada (v4: grupos, plantillas nuevas y puntaje nuevo): el progreso
  // del día y de la semana en curso pertenecía a otras misiones → se empieza de cero una sola
  // vez (la XP no se toca)
  // v5: misiones de Reacción en cadena y Señal del día (la lista cambió otra vez)
  // v6: misiones de La Maraña, La Cacería y Kessler, y las de cada modo solo si está abierto
  if (!save.mis.v6) {
    for (const k of Object.keys(S)) if (/^(d\d|cd\d|nd\d|ro\d|rr|db|w\d|cw\d|nw\d|wb)$/.test(k)) delete S[k];
    save.mis.v6 = 1;
    save.mis.v5 = 1;
    save.mis.v4 = 1;
    persist();
  }
  if (!save.mis.v4) {
    for (const k of Object.keys(S)) if (/^(d\d|cd\d|nd\d|ro\d|rr|db|w\d|cw\d|nw\d|wb)$/.test(k)) delete S[k];
    save.mis.v4 = 1;
    persist();
  }
  roll();
  // Historial: si aún no hay partidas guardadas, el mejor puntaje previo cuenta como una
  if (!save.runs.length) {
    for (const m of ['normal', 'chain', ...OLD_MODES]) if (save.best[m] > 0) save.runs.push(`${m}|${save.best[m]}|0|0||0`);
  }
  const playing = () => G.phase === 'playing' && G.mode !== 'tutorial' && !afk(G); // ni el tutorial ni una partida sin nadie jugando cuentan
  on('absorb', (e) => {
    if (!playing()) return;
    add('absorb');
    if (KINDS.has(e.kind)) add(e.kind);
    if (e.kind === 'oddity') add('oddity');
  });
  on('deflect', (e) => playing() && add('deflect', e.n));
  on('expel', (e) => {
    if (!playing()) return;
    // piezas destruidas por la habilidad en curso (mejor marca de una sola activación)
    if (G.ability) best('abilityKills', ++abKills);
    add('expel');
    if (e.kind === 'oddity') add('oddity');
    if (HAZ.has(e.kind)) add('hazard');
    if (e.kind === 'meteor' || e.kind === 'toxic' || e.kind === 'unstable' || e.kind === 'hulk') add(e.kind);
  });
  // casco partido (a embestidas, por choque o con una habilidad)
  on('hulkBreak', () => playing() && add('hulk'));
  on('comboMult', (m) => playing() && best('mult', m));
  on('bossDown', () => playing() && (G.mode === 'hunt' ? best('hunt', G.wave.bosses) : add('boss')));
  // La Maraña (en cualquier modo) y los respiros de Kessler
  on('tangleBreak', () => playing() && add('tangles'));
  on('tangleHit', (e) => playing() && !e.core && add('torn', e.n));
  on('tangleMiss', () => playing() && add('whips'));
  on('kessRelief', () => playing() && add('kessRelief'));
  on('repaired', () => playing() && add('repair'));
  on('hit', () => { hitRun = true; });
  on('carom', (e) => {
    if (!playing()) return;
    add('caroms');
    best('chain', e.n);
    if (G.mode === 'chain') best('chainLink', e.n);
  });
  on('pulse', (e) => playing() && e.hits >= 3 && add('bigPulse'));
  on('combo', (n) => playing() && best('combo', n));
  on('ability', () => {
    if (!playing()) return;
    add('ability');
    abKills = 0;
  });
  on('shieldBreak', () => playing() && add('shields'));
  on('powerup', () => playing() && add('power'));
  on('clean', () => playing() && add('clean'));
  on('wave', (e) => {
    if (!playing()) return;
    if (hasMark(G.mode)) return; // sus niveles no son oleadas
    best('wave', e.n);
    if (!hitRun && !G.modeCfg.time) best('hitless', e.n);
    // fin de oleada (empieza la calma de la siguiente) con la órbita casi vacía
    if (e.phase === 'calm' && e.n > 1 && G.saturation < 0.1) add('zeroSat');
  });
}

let lastScore = 0;
let hitRun = false;
let abKills = 0;
let runMin = 0;
export function beginRunMissions() {
  lastScore = 0;
  runXp = 0;
  hitRun = false;
  abKills = 0;
  runMin = 0;
}

export function tickMissions(dt) {
  if (!S) return;
  if (G.phase === 'playing') {
    if (G.score > lastScore + 50 || (G.score > lastScore && dt > 0.2)) {
      lastScore = G.score;
      best('score', G.score);
    }
    // minutos aguantados en esta partida (solo al cambiar de minuto: no cada fotograma)
    const rm = Math.floor(G.t / 60);
    if (rm > runMin) best('runMin', (runMin = rm));
    S.sec = (S.sec ?? 0) + dt;
    if (S.sec >= 60) {
      S.sec -= 60;
      add('minutes');
    }
  }
  if ((wait -= dt) <= 0) flush();
  if (dirty > 0 && (dirty -= dt) <= 0) persist();
}

// Fin de partida: misiones de partida, XP de vuelo e historial. Devuelve la XP ganada.
export function endRunMissions(result) {
  best('score', result.score);
  add('games');
  add('total', result.score);
  if (G.mode === 'kessler') {
    add('kessRuns');
    best('kessT', result.mark ?? 0);
  }
  if (G.mode === 'chain') {
    add('chainRuns');
    best('chainScore', result.score);
  }
  if (G.mode === 'daily') {
    add('daily');
    best('dailyScore', result.score);
  }
  flush();
  runXp = G.acted ? Math.min(RUN_XP.max, RUN_XP.base + Math.floor(result.score / RUN_XP.per)) : 0;
  save.mis.xp += runXp;
  recordRun(G.mode, result.score, result.wave, result.combo, G.skin.id, result.mark);
  persist();
  return runXp;
}

// XP extra (anuncio con recompensa «Duplicar XP» en el informe): misma XP de la partida otra vez
export function bonusXp(n) {
  if (!(n > 0)) return 0;
  const before = rankOf(save.mis.xp).i;
  save.mis.xp += n;
  if (rankOf(save.mis.xp).i > before) emit('rankUp', rankOf(save.mis.xp).cur);
  persist();
  return n;
}

// marca|: solo en los modos que se miden por ella (van ordenados por marca y luego por puntos)
const order = (a, b) => (b.mark - a.mark) || (b.score - a.score);
const readRun = (r) => {
  const [mode, score, wave, combo, skin, ts, mark] = r.split('|');
  return { mode, score: +score, wave: +wave, combo: +combo, skin, ts: +ts, mark: +(mark ?? 0) };
};
function recordRun(mode, score, wave, combo, skin, mark = 0) {
  if (score <= 0) return;
  save.runs.push(`${mode}|${score}|${wave}|${combo}|${skin}|${Date.now()}${mark ? `|${mark}` : ''}`);
  // Conserva las 10 mejores de cada modo
  const by = {};
  for (const r of save.runs) {
    const m = r.split('|')[0];
    (by[m] ??= []).push(r);
  }
  save.runs = Object.values(by).flatMap((l) => l.sort((a, b) => order(readRun(a), readRun(b))).slice(0, TOP));
}

export function runsOf(mode) {
  return save.runs
    .map(readRun)
    .filter((r) => r.mode === mode)
    .sort(order);
}

// Chatarra del bono por completar las 3 diarias ('db') o las 3 semanales ('wb')
export const bonusScrap = (key) => extra(save, key === 'db' ? MISSION_SCRAP.dailyBonus : MISSION_SCRAP.weeklyBonus);

// Reclamar recompensa de una misión o de un bono
export function claim(key) {
  roll();
  const { daily, weekly } = missionList();
  const all = [...daily, ...weekly];
  let gain = 0;
  if (key === 'db' || key === 'wb') {
    const list = key === 'db' ? daily : weekly;
    if (S[key] || !list.every((m) => m.claimed)) return 0;
    S[key] = 1;
    gain = key === 'db' ? XP.dailyBonus : XP.weeklyBonus;
    save.scrap += bonusScrap(key);
  } else {
    const m = all.find((x) => x.key === key);
    if (!m || !m.done || m.claimed) return 0;
    S[`c${key}`] = 1;
    gain = m.xp;
    save.scrap += m.scrap;
  }
  const before = rankOf(save.mis.xp).i;
  save.mis.xp += gain;
  if (rankOf(save.mis.xp).i > before) emit('rankUp', rankOf(save.mis.xp).cur);
  persist();
  return gain;
}

// Cambiar una misión diaria (1 vez al día, solo si no está completada)
export function reroll(slot) {
  roll();
  const key = `d${slot}`;
  if (S.rr || (S[`n${key}`] ?? 0)) return false;
  S[`ro${slot}`] = (S[`ro${slot}`] ?? 0) + 1;
  delete S[key];
  S.rr = 1;
  persist();
  return true;
}

export const canReroll = () => !S?.rr;
export const bonusGot = (k) => !!S?.[k];
export const pilot = () => ({ xp: save.mis.xp, ...rankOf(save.mis.xp) });
export const pendingClaims = () => {
  const { daily, weekly } = missionList();
  return [...daily, ...weekly].filter((m) => m.done && !m.claimed).length;
};
// Tiempo hasta el reinicio diario y semanal (ms)
export function resetsIn() {
  const off = new Date().getTimezoneOffset() * 60000;
  const nowL = Date.now() - off;
  const d = Math.floor(nowL / DAY);
  const nextDay = (d + 1) * DAY;
  const nextWeek = (weekOf(d) + 1) * 7 * DAY - 3 * DAY;
  return { day: nextDay - nowL, week: nextWeek - nowL };
}
