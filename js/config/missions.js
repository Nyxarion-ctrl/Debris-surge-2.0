// Misiones diarias y semanales + rangos de piloto.
// Cada plantilla mide un "stat" que lleva js/game/missions.js:
//  · sum: se acumula durante el periodo (día o semana)
//  · max: la mejor marca de UNA partida dentro del periodo
// goals = [fácil, media, difícil] para las diarias · week = meta semanal.
// Los textos usan {n} para la meta (es, en, pt y ja).

export const MISSION_TEMPLATES = [
  { id: 'absorb', stat: 'absorb', type: 'sum', icon: 'absorb', goals: [60, 150, 300], week: 1200,
    d: { es: 'Absorbe {n} fragmentos', en: 'Absorb {n} fragments', pt: 'Absorva {n} fragmentos', ja: 'デブリを{n}個回収する' } },
  { id: 'expel', stat: 'expel', type: 'sum', icon: 'expel', goals: [25, 60, 120], week: 450,
    d: { es: 'Expulsa {n} piezas de la órbita', en: 'Expel {n} pieces from orbit', pt: 'Expulse {n} peças da órbita', ja: '軌道から{n}個排出する' } },
  { id: 'hazard', stat: 'hazard', type: 'sum', icon: 'toxic', goals: [8, 20, 40], week: 150,
    d: { es: 'Expulsa {n} peligros (tóxicos, meteoros, cascos o núcleos)', en: 'Expel {n} hazards (toxic, meteors, hulks or cores)', pt: 'Expulse {n} perigos (tóxicos, meteoros, cascos ou núcleos)', ja: '危険物を{n}個排出する（有害物、隕石、船体、コア）' } },
  { id: 'meteor', stat: 'meteor', type: 'sum', icon: 'meteor', goals: [4, 10, 20], week: 70,
    d: { es: 'Desvía {n} meteoros antes del impacto', en: 'Deflect {n} meteors before impact', pt: 'Desvie {n} meteoros antes do impacto', ja: '衝突前に隕石を{n}個そらす' } },
  { id: 'sat', stat: 'satellite', type: 'sum', icon: 'c_satellite', goals: [15, 35, 70], week: 260,
    d: { es: 'Absorbe {n} restos de satélite', en: 'Absorb {n} satellite parts', pt: 'Absorva {n} restos de satélite', ja: '衛星の残骸を{n}個回収する' } },
  { id: 'mil', stat: 'military', type: 'sum', icon: 'c_military', goals: [10, 25, 50], week: 180,
    d: { es: 'Absorbe {n} piezas militares', en: 'Absorb {n} military pieces', pt: 'Absorva {n} peças militares', ja: '軍事パーツを{n}個回収する' } },
  { id: 'special', stat: 'special', type: 'sum', icon: 'c_special', goals: [4, 10, 20], week: 70,
    d: { es: 'Absorbe {n} piezas especiales', en: 'Absorb {n} special pieces', pt: 'Absorva {n} peças especiais', ja: 'スペシャルパーツを{n}個回収する' } },
  { id: 'ancient', stat: 'ancient', type: 'sum', icon: 'c_ancient', goals: [1, 3, 6], week: 20,
    d: { es: 'Recupera {n} reliquias ancestrales', en: 'Recover {n} ancient relics', pt: 'Recupere {n} relíquias ancestrais', ja: '古代の遺物を{n}個回収する' } },
  { id: 'caroms', stat: 'caroms', type: 'sum', icon: 'carom', goals: [4, 12, 25], week: 90,
    d: { es: 'Logra {n} carambolas', en: 'Land {n} caroms', pt: 'Consiga {n} carambolas', ja: 'キャロムを{n}回決める' } },
  { id: 'chain', stat: 'chain', type: 'max', icon: 'carom', goals: [2, 3, 4], week: 5,
    d: { es: 'Encadena una carambola de {n} piezas', en: 'Chain a {n}-piece carom', pt: 'Encadeie uma carambola de {n} peças', ja: '{n}個連鎖のキャロムを決める' } },
  { id: 'combo', stat: 'combo', type: 'max', icon: 'combo', goals: [10, 18, 25], week: 35,
    d: { es: 'Alcanza un combo de x{n} en una partida', en: 'Reach a x{n} combo in one run', pt: 'Alcance um combo x{n} em uma partida', ja: '1回のプレイでx{n}コンボに到達する' } },
  { id: 'wave', stat: 'wave', type: 'max', icon: 'wave', goals: [3, 5, 8], week: 11,
    d: { es: 'Llega a la oleada {n} en una partida', en: 'Reach wave {n} in one run', pt: 'Chegue à onda {n} em uma partida', ja: '1回のプレイでウェーブ{n}に到達する' } },
  { id: 'score', stat: 'score', type: 'max', icon: 'score', goals: [2000, 6000, 12000], week: 25000,
    d: { es: 'Consigue {n} puntos en una partida', en: 'Score {n} points in one run', pt: 'Faça {n} pontos em uma partida', ja: '1回のプレイで{n}ポイント獲得する' } },
  { id: 'total', stat: 'total', type: 'sum', icon: 'record', goals: [5000, 15000, 40000], week: 150000,
    d: { es: 'Suma {n} puntos entre todas tus partidas', en: 'Score {n} points across all your runs', pt: 'Some {n} pontos entre todas as partidas', ja: '全プレイ合計で{n}ポイント獲得する' } },
  { id: 'games', stat: 'games', type: 'sum', icon: 'games', goals: [3, 5, 8], week: 30,
    d: { es: 'Juega {n} partidas', en: 'Play {n} runs', pt: 'Jogue {n} partidas', ja: '{n}回プレイする' } },
  { id: 'ability', stat: 'ability', type: 'sum', icon: 'ability', goals: [2, 5, 10], week: 40,
    d: { es: 'Activa tu habilidad especial {n} veces', en: 'Trigger your special ability {n} times', pt: 'Ative sua habilidade especial {n} vezes', ja: '特殊アビリティを{n}回発動する' } },
  { id: 'power', stat: 'power', type: 'sum', icon: 'power', goals: [3, 6, 12], week: 45,
    d: { es: 'Recoge {n} mejoras', en: 'Collect {n} power-ups', pt: 'Colete {n} melhorias', ja: 'パワーアップを{n}個取る' } },
  { id: 'clean', stat: 'clean', type: 'sum', icon: 'clean', goals: [1, 3, 6], week: 20,
    d: { es: 'Deja la órbita limpia {n} veces', en: 'Leave the orbit clean {n} times', pt: 'Deixe a órbita limpa {n} vezes', ja: '軌道を{n}回きれいにする' } },
  { id: 'blitz', stat: 'blitz', type: 'sum', icon: 'blitz', goals: [1, 2, 4], week: 12,
    d: { es: 'Juega {n} partidas en modo Blitz', en: 'Play {n} Blitz runs', pt: 'Jogue {n} partidas no modo Blitz', ja: 'ブリッツモードを{n}回プレイする' } },
  { id: 'caos', stat: 'caosWave', type: 'max', icon: 'chaos', goals: [2, 4, 6], week: 8,
    d: { es: 'Llega a la oleada {n} en modo Caos', en: 'Reach wave {n} in Chaos mode', pt: 'Chegue à onda {n} no modo Caos', ja: 'カオスモードでウェーブ{n}に到達する' } },
  { id: 'bigpulse', stat: 'bigPulse', type: 'sum', icon: 'pulse', goals: [3, 8, 15], week: 60,
    d: { es: 'Lanza {n} pulsos que golpeen 3 piezas o más', en: 'Fire {n} pulses that hit 3+ pieces', pt: 'Dispare {n} pulsos que atinjam 3+ peças', ja: '3個以上に当たるパルスを{n}回撃つ' } },
  { id: 'minutes', stat: 'minutes', type: 'sum', icon: 'time', goals: [5, 12, 25], week: 120,
    d: { es: 'Vuela {n} minutos', en: 'Fly for {n} minutes', pt: 'Voe por {n} minutos', ja: '{n}分間飛行する' } },
];

export const MISSION_BY_ID = Object.fromEntries(MISSION_TEMPLATES.map((m) => [m.id, m]));

// XP por dificultad · semanal · bono por completar las 3 diarias / las 3 semanales.
// Balance (jugador habitual: ~2 diarias al día, 2 de 3 semanales y unas partidas):
// ≈ 330 XP como máximo al día con misiones y ≈ 2.500 XP a la semana en total.
// Con eso: Recluta el primer día completo, Piloto en ~3 días, Piloto veterano en ~1 semana,
// Capitán en ~2,5 semanas, Comandante en ~6 y Leyenda orbital en ~3 meses y medio.
export const XP = { day: [50, 80, 120], week: [300, 400, 500], dailyBonus: 80, weeklyBonus: 300 };
// XP de vuelo por partida: 1 cada 350 puntos, máximo 40
export const RUN_XP = { per: 350, max: 40 };

// Rangos de piloto (XP mínima). Insignia: nº de galones y color. Cada salto pide algo más
// que el anterior: 300 · 700 · 1.200 · 1.800 · 2.500 · 3.500 · 4.500 · 5.500 · 7.000 · 9.000
export const RANKS = [
  { xp: 0, col: '#94a3b8', n: { es: 'Cadete', en: 'Cadet', pt: 'Cadete', ja: '訓練生' } },
  { xp: 300, col: '#a3a3a3', n: { es: 'Recluta', en: 'Recruit', pt: 'Recruta', ja: '新兵' } },
  { xp: 1000, col: '#22d3ee', n: { es: 'Piloto', en: 'Pilot', pt: 'Piloto', ja: 'パイロット' } },
  { xp: 2200, col: '#38bdf8', n: { es: 'Piloto veterano', en: 'Veteran pilot', pt: 'Piloto veterano', ja: 'ベテランパイロット' } },
  { xp: 4000, col: '#34d399', n: { es: 'Teniente', en: 'Lieutenant', pt: 'Tenente', ja: '中尉' } },
  { xp: 6500, col: '#a3e635', n: { es: 'Capitán', en: 'Captain', pt: 'Capitão', ja: '大尉' } },
  { xp: 10000, col: '#fbbf24', n: { es: 'Mayor', en: 'Major', pt: 'Major', ja: '少佐' } },
  { xp: 14500, col: '#fb923c', n: { es: 'Comandante', en: 'Commander', pt: 'Comandante', ja: '司令官' } },
  { xp: 20000, col: '#f472b6', n: { es: 'Coronel', en: 'Colonel', pt: 'Coronel', ja: '大佐' } },
  { xp: 27000, col: '#c084fc', n: { es: 'Almirante', en: 'Admiral', pt: 'Almirante', ja: '提督' } },
  { xp: 36000, col: '#fde68a', n: { es: 'Leyenda orbital', en: 'Orbital legend', pt: 'Lenda orbital', ja: '軌道の伝説' } },
];

// Umbrales de la versión anterior: al cargar una partida guardada antigua, su XP se
// convierte a la nueva escala conservando el rango y el progreso dentro de él (nadie baja)
const OLD = [0, 150, 400, 800, 1400, 2200, 3300, 4700, 6500, 9000, 12500];
export function migrateXp(xp) {
  let i = 0;
  while (i < OLD.length - 1 && xp >= OLD[i + 1]) i++;
  if (i === OLD.length - 1) return Math.round(RANKS[i].xp + (xp - OLD[i]) * (RANKS[i].xp / OLD[i]));
  const f = (xp - OLD[i]) / (OLD[i + 1] - OLD[i]);
  return Math.round(RANKS[i].xp + f * (RANKS[i + 1].xp - RANKS[i].xp));
}

export function rankOf(xp) {
  let i = 0;
  while (i < RANKS.length - 1 && xp >= RANKS[i + 1].xp) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  return { i, cur, next, p: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}
