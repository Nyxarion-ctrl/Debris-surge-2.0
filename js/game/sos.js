// «RESCÁTAME» — tu nave perdida, en la partida de un amigo. Sin servidor: todo viaja en dos
// enlaces.
//
//   1. Pierdes tu nave y pides rescate:   ?sos=     { quién, qué nave, en qué oleada cayó, id }
//   2. Tu amigo lo abre: queda guardado (save.eco.sos) y tu nave aparece pronto en su partida
//      (game/echo.js), con tu nombre. Si se le escapa, vuelve en la siguiente
//   3. La rescata y te avisa:             ?gracias= { quién, id }
//   4. Lo abres: chatarra, y tu nave vuelve a casa si aún seguía a la deriva
//
// El id es de cada nave perdida: cada quien cobra una sola vez por ella. Los datos de un enlace
// los puede escribir cualquiera, así que se sanean al leerlos y el premio tiene tope por día.
import { SHARE } from '../config/share.js';
import { SOS } from '../config/echo.js';
import { getSkin, SKINS } from '../config/skins.js';
import { emit } from '../core/events.js';
import { dayKey } from './economy.js';
import { linkWith, takeParam } from '../ui/share.js';

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');
const okId = (v) => (typeof v === 'string' && /^[a-z0-9]{8}$/.test(v) ? v : '');
const okName = (v) => String(v ?? '').replace(/[<>&"'|]/g, '').trim().slice(0, 16) || 'PILOT';
const sentOf = (e, id) => e.sent.find((s) => s.startsWith(`${id}|`));
const push = (list, v, max) => { list.push(v); if (list.length > max) list.splice(0, list.length - max); };

// ─── Quien pide ayuda ───
export function askLink(save) {
  const e = save.eco;
  if (!e.ship || !e.id) return null;
  const url = linkWith(SHARE.sos, { n: save.pilot.name, k: e.ship, w: e.wave, i: e.id });
  if (url && !sentOf(e, e.id)) push(e.sent, `${e.id}|${e.ship}|${e.wave}`, 12);
  return url && { url, skin: getSkin(e.ship), wave: e.wave };
}

// ─── Quien rescata ───
// (la llama echo.js al salvar la nave de un amigo)
export function rescued(save) {
  const e = save.eco;
  push(e.done, e.sos.id, 40);
  Object.assign(e.tell, e.sos);
  Object.assign(e.sos, { id: '', name: '', ship: '', wave: 0 });
}
export function thanksLink(save) {
  const { id, name, ship, wave } = save.eco.tell;
  const url = id && linkWith(SHARE.thanks, { n: save.pilot.name, i: id });
  return url ? { url, skin: getSkin(ship), wave, name } : null;
}
export const dropSos = (save) => Object.assign(save.eco.sos, { id: '', name: '', ship: '', wave: 0 });

// ─── Al abrir el juego: ¿venía un enlace? ───
// Devuelve { thanks } si un amigo rescató tu nave, { note } si hay algo que decir, o null
export function readLinks(save) {
  const e = save.eco;
  const s = takeParam(SHARE.sos);
  if (s) {
    const id = okId(s.i);
    if (id && SKINS.some((k) => k.id === s.k)) {
      if (id === e.id || sentOf(e, id)) return { note: 'sos.mine' };
      if (e.done.includes(id)) return { note: 'sos.again' };
      Object.assign(e.sos, { id, name: okName(s.n), ship: s.k, wave: Math.max(1, Math.min(999, Math.floor(+s.w || 1))) });
      return null;
    }
  }
  const g = takeParam(SHARE.thanks);
  if (!g) return null;
  const was = okId(g.i) && sentOf(e, g.i);
  if (!was) return { note: 'sos.old' };
  const [id, ship] = was.split('|');
  return { thanks: { id, name: okName(g.n), skin: getSkin(ship) } };
}

// Recoger el premio: chatarra (con tope por día) y la nave, de vuelta si seguía a la deriva
export function claimThanks(save, th) {
  const e = save.eco;
  const was = sentOf(e, th.id);
  if (!was) return null;
  e.sent.splice(e.sent.indexOf(was), 1);
  if (e.day !== dayKey()) Object.assign(e, { day: dayKey(), paid: 0 });
  const scrap = e.paid < SOS.perDay ? SOS.scrapBack : 0;
  if (scrap) e.paid++;
  save.scrap += scrap;
  if (e.id === th.id) Object.assign(e, { ship: '', id: '' });
  emit('sosBack');
  return scrap;
}
