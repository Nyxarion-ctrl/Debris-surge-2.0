// Progreso del lore (js/config/lore.js): qué expedientes y personajes están abiertos según
// las estadísticas de por vida del piloto (save.ach.s, las mismas de los logros) y cuáles
// ya se han leído (save.lore.seen). Sin estado propio: se calcula al abrir el Archivo.
import { FILES, CHARACTERS } from '../config/lore.js';

const val = (save, stat) => save.ach?.s?.[stat] ?? 0;

export function loreState(save) {
  save.lore ??= { seen: [] };
  save.lore.got ??= [];
  // Lo que ya se abrió una vez queda abierto para siempre (aunque se suba una meta: nadie
  // pierde un expediente que ya tenía). Lo recién abierto se anota en save.lore.got.
  const had = new Set([...save.lore.got, ...save.lore.seen]);
  const open = new Set(FILES.filter((f) => f.start || had.has(f.id) || (f.unlock && val(save, f.unlock.stat) >= f.unlock.n)).map((f) => f.id));
  for (const id of open) if (!save.lore.got.includes(id)) save.lore.got.push(id);
  const seen = new Set(save.lore.seen);
  const crew = new Set(CHARACTERS.filter((c) => open.has(c.first)).map((c) => c.id));
  return { open, seen, crew, unseen: [...open].filter((id) => !seen.has(id)), progress: (f) => (f.unlock ? Math.min(f.unlock.n, val(save, f.unlock.stat)) : 0) };
}

export function markSeen(save, id) {
  save.lore ??= { seen: [] };
  if (save.lore.seen.includes(id)) return false;
  save.lore.seen.push(id);
  return true;
}
