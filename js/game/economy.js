// CHATARRA: lo que se gana en cada partida, misión, rango y día de racha, y en qué se gasta
// (taller y estelas). Datos en config/economy.js. Todo vive en el guardado: scrap (saldo),
// shop (niveles), trails y trail (estelas propias y elegida), rankPaid (rangos ya premiados).
import { RUN_SCRAP, GIFT, RANK_SCRAP, SHOP, SHOP_COST, TRAILS } from '../config/economy.js';
import { rankOf } from '../config/missions.js';
import { MOD_COST, MOD_RUNS } from '../config/modules.js';

const lv = (save, id) => save.shop?.[id] ?? 0;
export const shopLevel = lv;
export const nextCost = (save, id) => SHOP_COST[lv(save, id)] ?? 0; // 0 = al máximo

// ─── Ganar ───
// Partida: base + oleada + piezas + jefes. Nada si no se jugó de verdad.
export function runScrap(G, save) {
  if (!G.acted || G.t < RUN_SCRAP.minT || G.mode === 'tutorial') return 0;
  const n = RUN_SCRAP.base + G.wave.n * RUN_SCRAP.wave + (G.wave.bosses ?? 0) * RUN_SCRAP.boss
    + Math.floor(G.stats.absorbed / RUN_SCRAP.pieces) + Math.floor(G.stats.expelled / RUN_SCRAP.pieces);
  return Math.round(Math.min(RUN_SCRAP.max, n) * (1 + lv(save, 'scrap') * SHOP[4].step));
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
export const giftDay = (save) => (Math.max(1, save.pilot.streak) - 1) % GIFT.length;
export const giftReady = (save) => save.stats.games > 0 && save.pilot.gift !== dayKey();
export function claimGift(save) {
  if (!giftReady(save)) return 0;
  const n = GIFT[giftDay(save)];
  save.pilot.gift = dayKey();
  save.scrap += n;
  return n;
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
export const canSpend = (save) => SHOP.some((s) => nextCost(save, s.id) && save.scrap >= nextCost(save, s.id));

// ─── Aplicar ───
// Multiplicadores de partida (G.upg, los lee mod()) y carga inicial de la habilidad
export function applyShop(G, save) {
  for (const s of SHOP.slice(0, 3)) if (lv(save, s.id)) G.upg[s.id] = 1 + lv(save, s.id) * s.step;
  G.sat.surge = Math.max(G.sat.surge, lv(save, 'surge') * SHOP[3].step);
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
