// CHATARRA: lo que se gana en cada partida, misión, rango y día de racha, y en qué se gasta
// (taller y estelas). Datos en config/economy.js. Todo vive en el guardado: scrap (saldo),
// shop (niveles), trails y trail (estelas propias y elegida), rankPaid (rangos ya premiados).
import { RUN_SCRAP, GIFT, GIFT_NEXT, GRACE_DAYS, RANK_SCRAP, SHOP, SHOP_COST, TRAILS, FINISH_SHOP, PULSES, TRIAL_COST } from '../config/economy.js';
import { rankOf } from '../config/missions.js';
import { MOD_COST, MOD_RUNS } from '../config/modules.js';

const lv = (save, id) => save.shop?.[id] ?? 0;
export const shopLevel = lv;
export const nextCost = (save, id) => SHOP_COST[lv(save, id)] ?? 0; // 0 = al máximo

const stepOf = Object.fromEntries(SHOP.map((s) => [s.id, s.step]));

// ─── Ganar ───
// «Bodega ampliada»: más chatarra en partidas, misiones y racha
export const extra = (save, n) => Math.round(n * (1 + lv(save, 'scrap') * stepOf.scrap));
// Partida: base + oleada + piezas + jefes. Nada si no se jugó de verdad.
export function runScrap(G, save) {
  if (!G.acted || G.t < RUN_SCRAP.minT || G.mode === 'tutorial') return 0;
  const n = RUN_SCRAP.base + G.wave.n * RUN_SCRAP.wave + (G.wave.bosses ?? 0) * RUN_SCRAP.boss
    + Math.floor(G.stats.absorbed / RUN_SCRAP.pieces) + Math.floor(G.stats.expelled / RUN_SCRAP.pieces);
  return extra(save, Math.min(RUN_SCRAP.max, n));
}

// Rangos aún sin premiar (también los que ya tenía quien jugaba antes). Devuelve lo entregado.
export function payRanks(save) {
  const i = rankOf(save.mis.xp).i;
  if (i <= save.rankPaid) return null;
  let n = 0;
  for (let k = save.rankPaid + 1; k <= i; k++) n += RANK_SCRAP[k] ?? 0;
  save.rankPaid = i;
  save.scrap += n;
  const trails = TRAILS.filter((x) => x.rank && x.rank <= i && !save.trails.includes(x.id)).map((x) => x.id);
  save.trails.push(...trails);
  return { n, rank: i, trails };
}

// Racha: un premio por día natural (hora del jugador)
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// días entre dos claves (solo fechas: ni la hora ni los cambios de horario cuentan)
const daysTo = (from, to) => (from ? Math.round((Date.parse(to) - Date.parse(from)) / 864e5) : Infinity);
export const graceReady = (save) => daysTo(save.pilot.grace, dayKey()) >= GRACE_DAYS;

// Cuenta el día de hoy en la racha. true si cambió algo que guardar
export function touchDay(save) {
  const p = save.pilot;
  const today = dayKey();
  const gap = daysTo(p.day, today);
  if (gap === 0 || gap === -1) return false; // ya contado (−1: un viaje hacia el oeste)
  if (gap === 2 && graceReady(save)) {
    p.grace = today; // faltó un solo día: perdonado
    p.streak++;
  } else p.streak = gap === 1 ? p.streak + 1 : 1;
  p.day = today;
  p.bestStreak = Math.max(p.bestStreak, p.streak);
  return true;
}

export const giftDay = (save) => (Math.max(1, save.pilot.streak) - 1) % GIFT.length;
export const giftsOf = (save) => (save.pilot.streak > GIFT.length ? GIFT_NEXT : GIFT);
export const giftReady = (save) => {
  const gap = daysTo(save.pilot.gift, dayKey());
  return save.stats.games > 0 && gap !== 0 && gap !== -1;
};
export const streakTrail = TRAILS.find((x) => x.streak);
export const hasStreakTrail = (save) => save.trails.includes(streakTrail.id);
// day: el día de la tarjeta que se está viendo. Si pasó la medianoche con ella abierta, se paga
// ese premio y el de hoy queda por recoger. Devuelve lo entregado
export function claimGift(save, day = dayKey()) {
  const p = save.pilot;
  if (!giftReady(save) || p.gift === day) return null;
  const n = extra(save, giftsOf(save)[giftDay(save)]);
  p.gift = day;
  save.scrap += n;
  const trail = !hasStreakTrail(save) && Math.max(p.streak, p.bestStreak) >= GIFT.length ? streakTrail.id : '';
  if (trail) save.trails.push(trail);
  return { n, trail };
}

// ─── Gastar ───
export function buyLevel(save, id) {
  const c = nextCost(save, id);
  if (!c || save.scrap < c) return false;
  save.scrap -= c;
  save.shop[id] = lv(save, id) + 1;
  return true;
}
export function buyTrail(save, id) {
  const x = TRAILS.find((q) => q.id === id);
  if (!x?.cost || save.trails.includes(id) || save.scrap < x.cost) return false;
  save.scrap -= x.cost;
  save.trails.push(id);
  return true;
}
// Acabado de una nave: se compra y queda puesto
export function buyFinish(save, id, fin) {
  const x = FINISH_SHOP.find((q) => q.id === fin);
  const key = `${id}:${fin}`;
  if (!x || save.finsOwn.includes(key) || save.scrap < x.cost) return false;
  save.scrap -= x.cost;
  save.finsOwn.push(key);
  return true;
}
export function buyPulse(save, id) {
  const x = PULSES.find((q) => q.id === id);
  if (!x || save.pulses.includes(id) || save.scrap < x.cost) return false;
  save.scrap -= x.cost;
  save.pulses.push(id);
  return true;
}
export const pulseOf = (save) => PULSES.find((x) => x.id === save.pulse && save.pulses.includes(x.id))?.c ?? '';
// Vuelo de prueba: 0 si es la primera vez con esa nave
export const trialCost = (save, id) => (save.seen.includes(`try:${id}`) ? TRIAL_COST : 0);
export const canSpend = (save) => SHOP.some((s) => nextCost(save, s.id) && save.scrap >= nextCost(save, s.id));

// ─── Aplicar ───
// Multiplicadores de partida (G.upg, los lee mod()) y carga inicial de la habilidad
export function applyShop(G, save) {
  for (const k of ['field', 'regen', 'armor', 'cut']) if (lv(save, k)) G.upg[k] = 1 + lv(save, k) * stepOf[k];
  G.sat.surge = Math.max(G.sat.surge, lv(save, 'surge') * stepOf.surge);
}
// Módulo de cada nave: 0 si aún no se ha volado bastante con ella o ya está al máximo
export const modLevel = (save, id) => save.mods?.[id] ?? 0;
export const modOpen = (save, id) => (save.flown?.[id] ?? 0) >= MOD_RUNS;
export const modCost = (save, id) => MOD_COST[modLevel(save, id)] ?? 0;
export function buyModule(save, id) {
  const c = modCost(save, id);
  if (!(id in save.mods) || !c || !modOpen(save, id) || save.scrap < c) return false;
  save.scrap -= c;
  save.mods[id]++;
  return true;
}
export const trailOf = (save) => TRAILS.find((x) => x.id === save.trail && save.trails.includes(x.id)) ?? null;
