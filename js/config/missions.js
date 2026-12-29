// Misiones diarias y semanales + rangos de piloto.
// Cada plantilla mide un "stat" que lleva js/game/missions.js:
//  · sum: se acumula durante el periodo (día o semana)
//  · max: la mejor marca de UNA partida dentro del periodo
// goals = [fácil, media, difícil] para las diarias · week = meta semanal.
// Los textos usan {n} para la meta (es, en, pt y ja).

// group: recolección · combate · técnica · progreso. Las 3 diarias salen de 3 grupos
// distintos (y las 3 semanales también): nunca tres misiones del mismo tipo.
// wave: oleada en la que se estrena lo que pide. Solo sale a quien ya llegó ahí
// mode: solo sale a quien ya tiene abierto ese modo (config/unlocks.js)
// slots: en qué diarias puede salir (0 fácil · 1 media · 2 difícil); [] = solo semanal.
// Metas según el ritmo real de juego: la fácil pide unos 6–8 minutos, la media 15–20 y la difícil
// 30 o más; las semanales, unas 3 horas y media.
export const MISSION_GROUPS = ['collect', 'combat', 'skill', 'progress'];

export const MISSION_TEMPLATES = [
  // ─── RECOLECCIÓN ───────────────────────────────────────────────────────────────
  { id: 'absorb', group: 'collect', stat: 'absorb', type: 'sum', icon: 'absorb', goals: [250, 600, 1200], week: 8000,
    d: { es: 'Absorbe {n} fragmentos', en: 'Absorb {n} fragments', pt: 'Absorva {n} fragmentos', ja: 'デブリを{n}個回収する' } },
  { id: 'sat', group: 'collect', stat: 'satellite', type: 'sum', icon: 'c_satellite', goals: [70, 180, 360], week: 2400,
    d: { es: 'Absorbe {n} restos de satélite', en: 'Absorb {n} satellite parts', pt: 'Absorva {n} restos de satélite', ja: '衛星の残骸を{n}個回収する' } },
  { id: 'mil', group: 'collect', stat: 'military', type: 'sum', icon: 'c_military', goals: [18, 45, 90], week: 600,
    d: { es: 'Absorbe {n} piezas militares', en: 'Absorb {n} military pieces', pt: 'Absorva {n} peças militares', ja: '軍事パーツを{n}個回収する' } },
  { id: 'special', wave: 5, group: 'collect', stat: 'special', type: 'sum', icon: 'c_special', goals: [6, 14, 28], week: 160,
    d: { es: 'Absorbe {n} piezas especiales', en: 'Absorb {n} special pieces', pt: 'Absorva {n} peças especiais', ja: 'スペシャルパーツを{n}個回収する' } },
  { id: 'ancient', wave: 8, group: 'collect', stat: 'ancient', type: 'sum', icon: 'c_ancient', goals: [1, 3, 6], week: 20,
    d: { es: 'Recupera {n} reliquias ancestrales', en: 'Recover {n} ancient relics', pt: 'Recupere {n} relíquias ancestrais', ja: '古代の遺物を{n}個回収する' } },
  { id: 'legend', wave: 11, group: 'collect', stat: 'legendary', type: 'sum', icon: 'c_legendary', goals: [1, 1, 1], slots: [2], week: 4,
    d: { es: 'Absorbe {n} piezas legendarias', en: 'Absorb {n} legendary pieces', pt: 'Absorva {n} peças lendárias', ja: '伝説のパーツを{n}個回収する' } },
  { id: 'power', group: 'collect', stat: 'power', type: 'sum', icon: 'power', goals: [15, 40, 80], week: 500,
    d: { es: 'Recoge {n} mejoras', en: 'Collect {n} power-ups', pt: 'Colete {n} melhorias', ja: 'パワーアップを{n}個取る' } },
  // ─── COMBATE ───────────────────────────────────────────────────────────────────
  { id: 'expel', group: 'combat', stat: 'expel', type: 'sum', icon: 'expel', goals: [120, 300, 600], week: 4000,
    d: { es: 'Expulsa {n} piezas de la órbita', en: 'Expel {n} pieces from orbit', pt: 'Expulse {n} peças da órbita', ja: '軌道から{n}個排出する' } },
  { id: 'hazard', group: 'combat', stat: 'hazard', type: 'sum', icon: 'toxic', goals: [50, 130, 260], week: 1700,
    d: { es: 'Expulsa {n} peligros (tóxicos, meteoros, cascos o núcleos)', en: 'Expel {n} hazards (toxic, meteors, hulks or cores)', pt: 'Expulse {n} perigos (tóxicos, meteoros, cascos ou núcleos)', ja: '危険物を{n}個排出する（有害物、隕石、船体、コア）' } },
  { id: 'meteor', group: 'combat', stat: 'meteor', type: 'sum', icon: 'meteor', goals: [25, 70, 140], week: 900,
    d: { es: 'Desvía {n} meteoros antes del impacto', en: 'Deflect {n} meteors before impact', pt: 'Desvie {n} meteoros antes do impacto', ja: '衝突前に隕石を{n}個そらす' } },
  { id: 'toxic', group: 'combat', stat: 'toxic', type: 'sum', icon: 'toxic', goals: [20, 55, 110], week: 750,
    d: { es: 'Expulsa {n} residuos tóxicos', en: 'Expel {n} toxic hazards', pt: 'Expulse {n} resíduos tóxicos', ja: '有毒物を{n}個排出する' } },
  { id: 'hulk', wave: 6, group: 'combat', stat: 'hulk', type: 'sum', icon: 'hulk', goals: [1, 2, 4], slots: [1, 2], week: 12,
    d: { es: 'Rompe o expulsa {n} cascos pesados', en: 'Break or expel {n} heavy hulks', pt: 'Quebre ou expulse {n} cascos pesados', ja: '重い残骸を{n}個破壊または排出する' } },
  { id: 'core', wave: 11, group: 'combat', stat: 'unstable', type: 'sum', icon: 'unstable', goals: [1, 2, 3], slots: [1, 2], week: 8,
    d: { es: 'Expulsa {n} núcleos inestables antes de que estallen', en: 'Expel {n} unstable cores before they blow', pt: 'Expulse {n} núcleos instáveis antes que explodam', ja: '不安定コアを爆発前に{n}個排出する' } },
  { id: 'caroms', group: 'combat', stat: 'caroms', type: 'sum', icon: 'carom', goals: [25, 60, 120], week: 800,
    d: { es: 'Provoca {n} reacciones en cadena', en: 'Set off {n} chain reactions', pt: 'Provoque {n} reações em cadeia', ja: '連鎖反応を{n}回起こす' } },
  { id: 'chain', group: 'combat', stat: 'chain', type: 'max', icon: 'carom', goals: [3, 4, 6], week: 8,
    d: { es: 'Encadena {n} piezas en una reacción en cadena', en: 'Chain {n} pieces in one chain reaction', pt: 'Encadeie {n} peças em uma reação em cadeia', ja: '1回の連鎖反応で{n}個つなげる' } },
  { id: 'chainlink', mode: 'chain', group: 'combat', stat: 'chainLink', type: 'max', icon: 'chain', goals: [4, 5, 7], week: 9,
    d: { es: 'Encadena {n} piezas con un pulso en Reacción en cadena', en: 'Chain {n} pieces from one pulse in Chain Reaction', pt: 'Encadeie {n} peças com um pulso em Reação em cadeia', ja: 'チェインリアクションで1回のパルスから{n}個つなげる' } },
  // La Maraña: en Normal (oleada 10, 30…) o en La Cacería
  { id: 'tangle', mode: 'hunt', group: 'combat', stat: 'tangles', type: 'sum', icon: 'tangle', goals: [1, 2, 4], slots: [1, 2], week: 15,
    d: { es: "Marañas vencidas en cualquier modo: {n}", en: "Tangles defeated in any mode: {n}", pt: "Emaranhados vencidos em qualquer modo: {n}", ja: "いずれかのモードでもつれ塊を{n}体倒す" } },
  { id: 'torn', mode: 'hunt', group: 'combat', stat: 'torn', type: 'sum', icon: 'tangle', goals: [25, 60, 120], week: 500,
    d: { es: "Arráncale {n} trozos a La Maraña", en: "Tear {n} pieces off The Tangle", pt: "Arranque {n} pedaços do Emaranhado", ja: "もつれ塊から破片を{n}個はぎ取る" } },
  { id: 'bigpulse', group: 'combat', stat: 'bigPulse', type: 'sum', icon: 'pulse', goals: [10, 25, 50], week: 250,
    d: { es: 'Lanza {n} pulsos que golpeen 3 piezas o más', en: 'Fire {n} pulses that hit 3+ pieces', pt: 'Dispare {n} pulsos que atinjam 3+ peças', ja: '3個以上に当たるパルスを{n}回撃つ' } },
  { id: 'oddity', group: 'collect', stat: 'oddity', type: 'sum', icon: 'collection', goals: [1, 1, 1], slots: [], week: 4,
    d: { es: 'Encuentra {n} rarezas (atrápalas o expúlsalas)', en: 'Find {n} oddities (catch or expel them)', pt: 'Encontre {n} raridades (pegue ou expulse)', ja: 'レア物を{n}個見つける（回収または排出）' } },
  // ─── TÉCNICA ───────────────────────────────────────────────────────────────────
  { id: 'deflect', group: 'skill', stat: 'deflect', type: 'sum', icon: 'pulse', goals: [12, 30, 60], week: 400,
    d: { es: 'Desvía {n} trozos, púas o gotas con el pulso', en: 'Deflect {n} chunks, spikes or drops with the pulse', pt: 'Desvie {n} pedaços, espinhos ou gotas com o pulso', ja: 'パルスで破片・トゲ・しずくを{n}個はじく' } },
  { id: 'combo', group: 'skill', stat: 'combo', type: 'max', icon: 'combo', goals: [30, 50, 80], week: 120,
    d: { es: 'Alcanza un combo de x{n} en una partida', en: 'Reach a x{n} combo in one run', pt: 'Alcance um combo x{n} em uma partida', ja: '1回のプレイでx{n}コンボに到達する' } },
  { id: 'mult', group: 'skill', stat: 'mult', type: 'max', icon: 'mult', goals: [2, 3, 4], week: 4,
    d: { es: 'Sube el multiplicador de puntos a ×{n}', en: 'Raise the score multiplier to ×{n}', pt: 'Suba o multiplicador de pontos para ×{n}', ja: 'スコア倍率を×{n}まで上げる' } },
  { id: 'ability', group: 'skill', stat: 'ability', type: 'sum', icon: 'ability', goals: [10, 25, 45], week: 300,
    d: { es: 'Activa tu habilidad especial {n} veces', en: 'Trigger your special ability {n} times', pt: 'Ative sua habilidade especial {n} vezes', ja: '特殊アビリティを{n}回発動する' } },
  { id: 'clean', group: 'skill', stat: 'clean', type: 'sum', icon: 'clean', goals: [10, 25, 50], week: 300,
    d: { es: 'Deja la órbita limpia {n} veces', en: 'Leave the orbit clean {n} times', pt: 'Deixe a órbita limpa {n} vezes', ja: '軌道を{n}回きれいにする' } },
  { id: 'hitless', group: 'skill', stat: 'hitless', type: 'max', icon: 'shield', goals: [4, 6, 8], week: 10,
    d: { es: 'Llega a la oleada {n} sin perder ninguna vida', en: 'Reach wave {n} without losing a life', pt: 'Chegue à onda {n} sem perder nenhuma vida', ja: 'ノーミスでウェーブ{n}に到達する' } },
  { id: 'shields', group: 'skill', stat: 'shields', type: 'sum', icon: 'shield', goals: [4, 8, 16], week: 100,
    d: { es: 'Bloquea {n} golpes con el escudo', en: 'Block {n} hits with the shield', pt: 'Bloqueie {n} golpes com o escudo', ja: 'シールドで{n}回ダメージを防ぐ' } },
  { id: 'zerosat', group: 'skill', stat: 'zeroSat', type: 'sum', icon: 'clean', goals: [5, 12, 25], week: 160,
    d: { es: 'Termina {n} oleadas con la saturación por debajo del 10 %', en: 'Finish {n} waves with saturation under 10%', pt: 'Termine {n} ondas com a saturação abaixo de 10%', ja: '飽和度10%未満で{n}回ウェーブを終える' } },
  { id: 'endure', group: 'skill', stat: 'runMin', type: 'max', icon: 'time', goals: [3, 5, 8], week: 12,
    d: { es: 'Aguanta {n} minutos en una sola partida', en: 'Last {n} minutes in a single run', pt: 'Resista {n} minutos em uma só partida', ja: '1回のプレイで{n}分間生き残る' } },
  { id: 'whips', mode: 'hunt', group: 'skill', stat: 'whips', type: 'sum', icon: 'tangle', goals: [5, 12, 25], week: 90,
    d: { es: "Esquiva {n} latigazos de La Maraña", en: "Dodge {n} of The Tangle's whips", pt: "Desvie de {n} chicotadas do Emaranhado", ja: "もつれ塊のムチ攻撃を{n}回かわす" } },
  { id: 'kesstime', mode: 'kessler', group: 'skill', stat: 'kessT', type: 'max', icon: 'kessler', goals: [50, 80, 120], week: 180,
    d: { es: "Aguanta {n} segundos en Kessler", en: "Last {n} seconds in Kessler", pt: "Resista {n} segundos no Kessler", ja: "ケスラーで{n}秒耐える" } },
  { id: 'kessrelief', mode: 'kessler', group: 'skill', stat: 'kessRelief', type: 'sum', icon: 'kessler', goals: [10, 25, 50], week: 250,
    d: { es: "Gana {n} respiros en Kessler (baja el anillo del 20 %)", en: "Earn {n} breathers in Kessler (ring below 20%)", pt: "Ganhe {n} respiros no Kessler (anel abaixo de 20%)", ja: "ケスラーで一息を{n}回獲得する（リング20％未満）" } },
  { id: 'abkills', group: 'skill', stat: 'abilityKills', type: 'max', icon: 'ability', goals: [6, 12, 20], week: 30,
    d: { es: 'Destruye {n} piezas con una sola habilidad', en: 'Destroy {n} pieces with a single ability', pt: 'Destrua {n} peças com uma só habilidade', ja: '1回の能力で{n}個破壊する' } },
  // ─── PROGRESO ──────────────────────────────────────────────────────────────────
  { id: 'wave', group: 'progress', stat: 'wave', type: 'max', icon: 'wave', goals: [5, 8, 10], week: 14,
    d: { es: 'Llega a la oleada {n} en una partida', en: 'Reach wave {n} in one run', pt: 'Chegue à onda {n} em uma partida', ja: '1回のプレイでウェーブ{n}に到達する' } },
  { id: 'boss', group: 'progress', stat: 'boss', type: 'sum', icon: 'crown', goals: [1, 1, 1], slots: [2], week: 3,
    d: { es: 'Derrota {n} oleadas jefe', en: 'Defeat {n} boss waves', pt: 'Derrote {n} ondas chefe', ja: 'ボスウェーブを{n}回撃破する' } },
  { id: 'repair', group: 'progress', stat: 'repair', type: 'sum', icon: 'heart', goals: [1, 1, 1], slots: [], week: 3,
    d: { es: 'Repara tu nave {n} veces tras vencer a un jefe', en: 'Repair your ship {n} times after beating a boss', pt: 'Repare sua nave {n} vezes após vencer um chefe', ja: 'ボス撃破後に機体を{n}回修理する' } },
  { id: 'score', group: 'progress', stat: 'score', type: 'max', icon: 'score', goals: [6000, 12000, 22000], week: 50000,
    d: { es: 'Consigue {n} puntos en una partida', en: 'Score {n} points in one run', pt: 'Faça {n} pontos em uma partida', ja: '1回のプレイで{n}ポイント獲得する' } },
  { id: 'total', group: 'progress', stat: 'total', type: 'sum', icon: 'record', goals: [30000, 70000, 150000], week: 900000,
    d: { es: 'Suma {n} puntos entre todas tus partidas', en: 'Score {n} points across all your runs', pt: 'Some {n} pontos entre todas as partidas', ja: '全プレイ合計で{n}ポイント獲得する' } },
  { id: 'games', group: 'progress', stat: 'games', type: 'sum', icon: 'games', goals: [5, 10, 18], week: 90,
    d: { es: 'Juega {n} partidas', en: 'Play {n} runs', pt: 'Jogue {n} partidas', ja: '{n}回プレイする' } },
  { id: 'minutes', group: 'progress', stat: 'minutes', type: 'sum', icon: 'time', goals: [10, 20, 40], week: 240,
    d: { es: 'Vuela {n} minutos', en: 'Fly for {n} minutes', pt: 'Voe por {n} minutos', ja: '{n}分間飛行する' } },
  { id: 'kessler', mode: 'kessler', group: 'progress', stat: 'kessRuns', type: 'sum', icon: 'kessler', goals: [2, 4, 6], week: 20,
    d: { es: 'Juega {n} partidas de Kessler', en: 'Play {n} Kessler runs', pt: 'Jogue {n} partidas de Kessler', ja: 'ケスラーを{n}回プレイする' } },
  { id: 'chainruns', mode: 'chain', group: 'progress', stat: 'chainRuns', type: 'sum', icon: 'chain', goals: [2, 4, 6], week: 20,
    d: { es: 'Juega {n} partidas de Reacción en cadena', en: 'Play {n} Chain Reaction runs', pt: 'Jogue {n} partidas de Reação em cadeia', ja: 'チェインリアクションを{n}回プレイする' } },
  { id: 'chainscore', mode: 'chain', group: 'progress', stat: 'chainScore', type: 'max', icon: 'chain', goals: [3000, 7000, 12000], week: 22000,
    d: { es: 'Consigue {n} puntos en Reacción en cadena', en: 'Score {n} points in Chain Reaction', pt: 'Faça {n} pontos em Reação em cadeia', ja: 'チェインリアクションで{n}点獲得する' } },
  { id: 'signal', mode: 'daily', group: 'progress', stat: 'daily', type: 'sum', icon: 'signal', goals: [2, 3, 5], week: 18,
    d: { es: 'Juega {n} partidas de la Señal del día', en: 'Play {n} Daily Signal runs', pt: 'Jogue {n} partidas do Sinal do dia', ja: 'デイリーシグナルを{n}回プレイする' } },
  { id: 'signalscore', mode: 'daily', group: 'progress', stat: 'dailyScore', type: 'max', icon: 'signal', goals: [5000, 11000, 20000], week: 40000,
    d: { es: 'Consigue {n} puntos en la Señal del día', en: 'Score {n} points in the Daily Signal', pt: 'Faça {n} pontos no Sinal do dia', ja: 'デイリーシグナルで{n}点獲得する' } },
  { id: 'hunt', mode: 'hunt', group: 'progress', stat: 'hunt', type: 'max', icon: 'tangle', goals: [1, 2, 3], week: 5,
    d: { es: 'Vence a {n} Marañas en una partida de La Cacería', en: 'Defeat {n} Tangles in one Hunt run', pt: 'Vença {n} Emaranhados em uma partida de A Caçada', ja: 'ハントの1プレイでもつれ塊を{n}体倒す' } },
];

export const MISSION_BY_ID = Object.fromEntries(MISSION_TEMPLATES.map((m) => [m.id, m]));

// XP por dificultad · semanal · bono por completar las 3 diarias / las 3 semanales.
// Balance (jugador habitual: ~2 diarias al día, 2 de 3 semanales y unas partidas):
// ≈ 330 XP como máximo al día con misiones y ≈ 2.500 XP a la semana en total.
// Con eso: Recluta el primer día completo, Piloto en ~3 días, Piloto veterano en ~1 semana,
// Capitán en ~2,5 semanas, Comandante en ~6 y Leyenda orbital en ~3 meses y medio.
export const XP = { day: [50, 80, 120], week: [300, 400, 500], dailyBonus: 80, weeklyBonus: 300 };
// XP de vuelo por partida: 2 por jugarla + 1 cada 500 puntos, máximo 40. Las misiones siguen
// siendo la fuente principal: 10 partidas al día suman 30 XP más que antes, sobre ≈ 330
export const RUN_XP = { base: 2, per: 500, max: 40 };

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
