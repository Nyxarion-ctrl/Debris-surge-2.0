// LA TABLA DE AMIGOS de la Señal del día — un ranking sin servidor.
//
// La tabla viaja DENTRO del enlace (?senal=): quien lo abre ve las marcas, juega la misma
// señal, y al reenviarlo la tabla va con la suya sumada. Cada juego junta las tablas que
// recibe: de cada piloto (código propio de 6 letras, sin datos personales) queda su mejor marca.
// El enlace lleva el NÚMERO de la señal: si se abre otro día, ya no se compite con ella (sería
// otra nave y otra anomalía), se enseña cómo quedó y se ofrece la de hoy.
//
// save.daily  { key, best, tries, wave }  lo mío de la señal `key`
// save.table  { key, rows: ["id|nombre|puntos|oleada"] }  lo de los demás
import { SHARE } from '../config/share.js';
import { SKINS } from '../config/skins.js';
import { linkWith, takeParam } from '../ui/share.js';
import { cleanName } from '../ui/profile.js';
import { dailySignal, signalOf } from './daily.js';

export const MAX_ROWS = 10; // tope de la tabla (el enlace debe caber en un mensaje)
const ID = /^[a-z0-9]{6}$/;
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(+v || 0)));

function myId(save) {
  if (!ID.test(save.pilot.id)) {
    save.pilot.id = Array.from({ length: 6 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  }
  return save.pilot.id;
}
const row = (id, name, score, wave) => {
  const n = cleanName(name) || 'PILOT';
  const s = int(score, 1e9);
  return ID.test(id) && s ? { id, name: n, score: s, wave: int(wave, 999) || 1 } : null;
};
const byScore = (a, b) => b.score - a.score;
const read = (s) => { const [id, n, p, w] = s.split('|'); return row(id, n, p, w); };

// Tabla de la señal `key`, ordenada, con mi marca puesta (me: true)
export function tableOf(save, key) {
  const L = save.table.key === key ? save.table.rows.map(read).filter(Boolean) : [];
  if (save.daily.key === key && save.daily.best) {
    const me = row(myId(save), save.pilot.name, save.daily.best, save.daily.wave);
    if (me) L.push({ ...me, me: true });
  }
  return L.sort(byScore);
}

// Suma a mi tabla las marcas recibidas
function join(save, key, rows) {
  if (save.table.key !== key) Object.assign(save.table, { key, rows: [] });
  const best = new Map();
  for (const r of [...save.table.rows.map(read), ...rows]) {
    if (!r || r.id === save.pilot.id) continue; // la mía vale la de aquí
    if (!best.has(r.id) || best.get(r.id).score < r.score) best.set(r.id, r);
  }
  save.table.rows = [...best.values()].sort(byScore).slice(0, MAX_ROWS).map((r) => `${r.id}|${r.name}|${r.score}|${r.wave}`);
}

// Enlace con la tabla. null si no hay marcas o la plataforma no deja enlazar
export function tableLink(save, sig) {
  const all = tableOf(save, sig.key);
  if (!all.length) return null;
  const rows = all.slice(0, MAX_ROWS);
  const me = all.find((r) => r.me);
  if (me && !rows.includes(me)) rows[MAX_ROWS - 1] = me; // la mía va siempre
  return linkWith(SHARE.signal, { d: sig.n, f: myId(save), p: rows.map((r) => [r.id, r.name, r.score, r.wave]) });
}

// Enlace recibido. { sig, from, rows, old } o null. Los de hoy se suman a mi tabla
export function readTable(save) {
  const o = takeParam(SHARE.signal, 2400);
  if (!o || !Array.isArray(o.p)) return null;
  const today = dailySignal();
  const n = int(o.d, 1e6);
  if (!n || n > today.n + 1) return null;
  const rows = o.p.slice(0, MAX_ROWS).map((r) => (Array.isArray(r) ? row(String(r[0]), r[1], r[2], r[3]) : null)).filter(Boolean).sort(byScore);
  if (!rows.length) return null;
  const sig = signalOf(n);
  const mine = rows.every((r) => r.id === save.pilot.id); // abrí mi propio enlace
  if (n === today.n) {
    join(save, sig.key, rows);
    if (mine) return null;
  }
  const from = rows.find((r) => r.id === o.f && r.id !== save.pilot.id) ?? rows.find((r) => r.id !== save.pilot.id) ?? rows[0];
  return { sig, rows, from, old: n !== today.n };
}

// Mi sitio en la tabla: { pos, of, mine, up } (up: a quién tengo justo encima) o null
export function placeOf(save, key) {
  const L = tableOf(save, key);
  const i = L.findIndex((r) => r.me);
  return i < 0 ? null : { pos: i + 1, of: L.length, mine: L[i].score, up: L[i - 1] ?? null };
}

export const shipOf = (sig) => SKINS.find((k) => k.id === sig.ship);
