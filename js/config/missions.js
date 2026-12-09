// Misiones diarias y semanales + rangos de piloto.
// Cada plantilla mide un "stat" que lleva js/game/missions.js:
//  · sum: se acumula durante el periodo (día o semana)
//  · max: la mejor marca de UNA partida dentro del periodo
// goals = [fácil, media, difícil] para las diarias · week = meta semanal.
// Los textos usan {n} para la meta. El japonés cae al inglés (i18n).

export const MISSION_TEMPLATES = [
  { id: 'absorb', stat: 'absorb', type: 'sum', icon: 'absorb', goals: [60, 150, 300], week: 1200,
    d: { es: 'Absorbe {n} fragmentos', en: 'Absorb {n} fragments', pt: 'Absorva {n} fragmentos' } },
  { id: 'expel', stat: 'expel', type: 'sum', icon: 'expel', goals: [25, 60, 120], week: 450,
    d: { es: 'Expulsa {n} piezas de la órbita', en: 'Expel {n} pieces from orbit', pt: 'Expulse {n} peças da órbita' } },
  { id: 'hazard', stat: 'hazard', type: 'sum', icon: 'toxic', goals: [8, 20, 40], week: 150,
    d: { es: 'Expulsa {n} peligros (tóxicos, meteoros, cascos o núcleos)', en: 'Expel {n} hazards (toxic, meteors, hulks or cores)', pt: 'Expulse {n} perigos (tóxicos, meteoros, cascos ou núcleos)' } },
  { id: 'meteor', stat: 'meteor', type: 'sum', icon: 'meteor', goals: [4, 10, 20], week: 70,
    d: { es: 'Desvía {n} meteoros antes del impacto', en: 'Deflect {n} meteors before impact', pt: 'Desvie {n} meteoros antes do impacto' } },
  { id: 'sat', stat: 'satellite', type: 'sum', icon: 'c_satellite', goals: [15, 35, 70], week: 260,
    d: { es: 'Absorbe {n} restos de satélite', en: 'Absorb {n} satellite parts', pt: 'Absorva {n} restos de satélite' } },
  { id: 'mil', stat: 'military', type: 'sum', icon: 'c_military', goals: [10, 25, 50], week: 180,
    d: { es: 'Absorbe {n} piezas militares', en: 'Absorb {n} military pieces', pt: 'Absorva {n} peças militares' } },
  { id: 'special', stat: 'special', type: 'sum', icon: 'c_special', goals: [4, 10, 20], week: 70,
    d: { es: 'Absorbe {n} piezas especiales', en: 'Absorb {n} special pieces', pt: 'Absorva {n} peças especiais' } },
  { id: 'ancient', stat: 'ancient', type: 'sum', icon: 'c_ancient', goals: [1, 3, 6], week: 20,
    d: { es: 'Recupera {n} reliquias ancestrales', en: 'Recover {n} ancient relics', pt: 'Recupere {n} relíquias ancestrais' } },
  { id: 'caroms', stat: 'caroms', type: 'sum', icon: 'carom', goals: [4, 12, 25], week: 90,
    d: { es: 'Logra {n} carambolas', en: 'Land {n} caroms', pt: 'Consiga {n} carambolas' } },
  { id: 'chain', stat: 'chain', type: 'max', icon: 'carom', goals: [2, 3, 4], week: 5,
    d: { es: 'Encadena una carambola de {n} piezas', en: 'Chain a {n}-piece carom', pt: 'Encadeie uma carambola de {n} peças' } },
  { id: 'combo', stat: 'combo', type: 'max', icon: 'combo', goals: [10, 18, 25], week: 35,
    d: { es: 'Alcanza un combo de x{n} en una partida', en: 'Reach a x{n} combo in one run', pt: 'Alcance um combo x{n} em uma partida' } },
  { id: 'wave', stat: 'wave', type: 'max', icon: 'wave', goals: [3, 5, 8], week: 11,
    d: { es: 'Llega a la oleada {n} en una partida', en: 'Reach wave {n} in one run', pt: 'Chegue à onda {n} em uma partida' } },
  { id: 'score', stat: 'score', type: 'max', icon: 'score', goals: [2000, 6000, 12000], week: 25000,
    d: { es: 'Consigue {n} puntos en una partida', en: 'Score {n} points in one run', pt: 'Faça {n} pontos em uma partida' } },
  { id: 'total', stat: 'total', type: 'sum', icon: 'record', goals: [5000, 15000, 40000], week: 150000,
    d: { es: 'Suma {n} puntos entre todas tus partidas', en: 'Score {n} points across all your runs', pt: 'Some {n} pontos entre todas as partidas' } },
  { id: 'games', stat: 'games', type: 'sum', icon: 'games', goals: [3, 5, 8], week: 30,
    d: { es: 'Juega {n} partidas', en: 'Play {n} runs', pt: 'Jogue {n} partidas' } },
  { id: 'ability', stat: 'ability', type: 'sum', icon: 'ability', goals: [2, 5, 10], week: 40,
    d: { es: 'Activa tu habilidad especial {n} veces', en: 'Trigger your special ability {n} times', pt: 'Ative sua habilidade especial {n} vezes' } },
  { id: 'power', stat: 'power', type: 'sum', icon: 'power', goals: [3, 6, 12], week: 45,
    d: { es: 'Recoge {n} mejoras', en: 'Collect {n} power-ups', pt: 'Colete {n} melhorias' } },
  { id: 'clean', stat: 'clean', type: 'sum', icon: 'clean', goals: [1, 3, 6], week: 20,
    d: { es: 'Deja la órbita limpia {n} veces', en: 'Leave the orbit clean {n} times', pt: 'Deixe a órbita limpa {n} vezes' } },
  { id: 'blitz', stat: 'blitz', type: 'sum', icon: 'blitz', goals: [1, 2, 4], week: 12,
    d: { es: 'Juega {n} partidas en modo Blitz', en: 'Play {n} Blitz runs', pt: 'Jogue {n} partidas no modo Blitz' } },
  { id: 'caos', stat: 'caosWave', type: 'max', icon: 'chaos', goals: [2, 4, 6], week: 8,
    d: { es: 'Llega a la oleada {n} en modo Caos', en: 'Reach wave {n} in Chaos mode', pt: 'Chegue à onda {n} no modo Caos' } },
  { id: 'bigpulse', stat: 'bigPulse', type: 'sum', icon: 'pulse', goals: [3, 8, 15], week: 60,
    d: { es: 'Lanza {n} pulsos que golpeen 3 piezas o más', en: 'Fire {n} pulses that hit 3+ pieces', pt: 'Dispare {n} pulsos que atinjam 3+ peças' } },
  { id: 'minutes', stat: 'minutes', type: 'sum', icon: 'time', goals: [5, 12, 25], week: 120,
    d: { es: 'Vuela {n} minutos', en: 'Fly for {n} minutes', pt: 'Voe por {n} minutos' } },
];

export const MISSION_BY_ID = Object.fromEntries(MISSION_TEMPLATES.map((m) => [m.id, m]));

// XP por dificultad · semanal · bono por completar las 3 diarias
export const XP = { day: [40, 70, 110], week: [220, 280, 360], dailyBonus: 60, weeklyBonus: 200 };

// Rangos de piloto (XP mínima). Insignia: nº de galones y color.
export const RANKS = [
  { xp: 0, col: '#94a3b8', n: { es: 'Cadete', en: 'Cadet', pt: 'Cadete' } },
  { xp: 150, col: '#a3a3a3', n: { es: 'Recluta', en: 'Recruit', pt: 'Recruta' } },
  { xp: 400, col: '#22d3ee', n: { es: 'Piloto', en: 'Pilot', pt: 'Piloto' } },
  { xp: 800, col: '#38bdf8', n: { es: 'Piloto veterano', en: 'Veteran pilot', pt: 'Piloto veterano' } },
  { xp: 1400, col: '#34d399', n: { es: 'Teniente', en: 'Lieutenant', pt: 'Tenente' } },
  { xp: 2200, col: '#a3e635', n: { es: 'Capitán', en: 'Captain', pt: 'Capitão' } },
  { xp: 3300, col: '#fbbf24', n: { es: 'Mayor', en: 'Major', pt: 'Major' } },
  { xp: 4700, col: '#fb923c', n: { es: 'Comandante', en: 'Commander', pt: 'Comandante' } },
  { xp: 6500, col: '#f472b6', n: { es: 'Coronel', en: 'Colonel', pt: 'Coronel' } },
  { xp: 9000, col: '#c084fc', n: { es: 'Almirante', en: 'Admiral', pt: 'Almirante' } },
  { xp: 12500, col: '#fde68a', n: { es: 'Leyenda orbital', en: 'Orbital legend', pt: 'Lenda orbital' } },
];

export function rankOf(xp) {
  let i = 0;
  while (i < RANKS.length - 1 && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  return { i, cur, next, p: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}
