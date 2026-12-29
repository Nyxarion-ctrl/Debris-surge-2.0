// 181 logros. Datos puros: el progreso lo lleva js/game/achievements.js y la pantalla
// js/ui/achievements.js.
//
// Cada logro: id · cat (categoría) · tier 1 bronce · 2 plata · 3 oro · 4 órbita (platino)
// stat (qué se mide) · scope 'life' (acumulado) o 'run' (en una sola partida) · goal
// icon (js/ui/achIcons.js) · name {es, en, pt} (ja usa el inglés) · desc: plantilla de DESC.
//
// RITMO (carreras completas simuladas con guardado nuevo; por hora de juego: 2.400 piezas recogidas,
// 1.200 expulsadas, 230 cadenas, 38 partidas):
//   1.ª partida 2–10 logros · 20 min ≈ 17 · 1 h ≈ 34 · plata 5–10 h · oro 20–40 h · órbita, más aún
// Al cambiar una meta, el id se conserva (`was`): quien ya lo ganó no lo pierde.
//
// Puntos por nivel (para el total del panel)
export const TIER_PTS = [0, 10, 25, 50, 100];

export const CATS = ['clean', 'expel', 'combo', 'survive', 'score', 'modes', 'tech', 'collect', 'units', 'feats'];

// Descripciones por medida. {n} = meta.
export const DESC = {
  absorbed: { es: 'Absorbe {n} fragmentos en total.', en: 'Absorb {n} pieces in total.', pt: 'Absorva {n} fragmentos no total.', ja: '合計{n}個の破片を吸収する。' },
  expelled: { es: 'Expulsa {n} piezas de la órbita en total.', en: 'Expel {n} pieces from orbit in total.', pt: 'Expulse {n} peças da órbita no total.', ja: '合計{n}個を軌道外へ排出する。' },
  rAbsorbed: { es: 'Absorbe {n} fragmentos en una sola partida.', en: 'Absorb {n} pieces in a single run.', pt: 'Absorva {n} fragmentos em uma só partida.', ja: '1回のプレイで{n}個吸収する。' },
  rExpelled: { es: 'Expulsa {n} piezas en una sola partida.', en: 'Expel {n} pieces in a single run.', pt: 'Expulse {n} peças em uma só partida.', ja: '1回のプレイで{n}個排出する。' },
  combo: { es: 'Encadena un combo de x{n}.', en: 'Chain a x{n} combo.', pt: 'Encadeie um combo de x{n}.', ja: 'x{n}コンボをつなぐ。' },
  wave: { es: 'Llega a la oleada {n}.', en: 'Reach wave {n}.', pt: 'Chegue à onda {n}.', ja: 'ウェーブ{n}に到達する。' },
  score: { es: 'Consigue {n} puntos en una partida.', en: 'Score {n} points in one run.', pt: 'Faça {n} pontos em uma partida.', ja: '1回のプレイで{n}点獲得する。' },
  scoreTotal: { es: 'Acumula {n} puntos entre todas tus partidas.', en: 'Earn {n} points across all your runs.', pt: 'Acumule {n} pontos somando suas partidas.', ja: '累計{n}点を獲得する。' },
  games: { es: 'Juega {n} partidas.', en: 'Play {n} runs.', pt: 'Jogue {n} partidas.', ja: '{n}回プレイする。' },
  caroms: { es: 'Provoca {n} reacciones en cadena (piezas que golpean a otras al salir).', en: 'Set off {n} chain reactions (expelled pieces that knock out others).', pt: 'Provoque {n} reações em cadeia (peças que derrubam outras ao sair).', ja: '連鎖反応を{n}回起こす（排出したデブリが他をはじき出す）。' },
  pulses: { es: 'Lanza {n} pulsos.', en: 'Fire {n} pulses.', pt: 'Dispare {n} pulsos.', ja: 'パルスを{n}回放つ。' },
  abilities: { es: 'Usa {n} veces la habilidad especial.', en: 'Use your special ability {n} times.', pt: 'Use a habilidade especial {n} vezes.', ja: '特殊能力を{n}回使う。' },
  powerups: { es: 'Recoge {n} mejoras.', en: 'Collect {n} power-ups.', pt: 'Colete {n} melhorias.', ja: 'パワーアップを{n}個集める。' },
  km: { es: 'Recorre {n} km de órbita.', en: 'Travel {n} km of orbit.', pt: 'Percorra {n} km de órbita.', ja: '軌道を{n}km移動する。' },
  minutes: { es: 'Juega {n} minutos en total.', en: 'Play {n} minutes in total.', pt: 'Jogue {n} minutos no total.', ja: '合計{n}分プレイする。' },
  cat_normal: { es: 'Absorbe {n} piezas de chatarra común.', en: 'Absorb {n} common scrap pieces.', pt: 'Absorva {n} peças de sucata comum.', ja: '一般スクラップを{n}個吸収する。' },
  cat_satellite: { es: 'Absorbe {n} restos de satélite.', en: 'Absorb {n} satellite remains.', pt: 'Absorva {n} restos de satélite.', ja: '衛星の残骸を{n}個吸収する。' },
  cat_military: { es: 'Absorbe {n} piezas militares.', en: 'Absorb {n} military pieces.', pt: 'Absorva {n} peças militares.', ja: '軍事パーツを{n}個吸収する。' },
  cat_special: { es: 'Absorbe {n} piezas especiales.', en: 'Absorb {n} special pieces.', pt: 'Absorva {n} peças especiais.', ja: '特殊パーツを{n}個吸収する。' },
  cat_ancient: { es: 'Absorbe {n} reliquias ancestrales.', en: 'Absorb {n} ancient relics.', pt: 'Absorva {n} relíquias ancestrais.', ja: '古代の遺物を{n}個吸収する。' },
  cat_legendary: { es: 'Absorbe {n} piezas legendarias.', en: 'Absorb {n} legendary pieces.', pt: 'Absorva {n} peças lendárias.', ja: '伝説のパーツを{n}個吸収する。' },
  toxic: { es: 'Expulsa {n} residuos tóxicos.', en: 'Expel {n} toxic hazards.', pt: 'Expulse {n} resíduos tóxicos.', ja: '有毒物を{n}個排出する。' },
  meteor: { es: 'Expulsa {n} meteoros.', en: 'Expel {n} meteors.', pt: 'Expulse {n} meteoros.', ja: '隕石を{n}個排出する。' },
  hulk: { es: 'Rompe o expulsa {n} cascos pesados.', en: 'Break or expel {n} heavy hulks.', pt: 'Quebre ou expulse {n} cascos pesados.', ja: '重い残骸を{n}個破壊または排出する。' },
  unstable: { es: 'Expulsa {n} núcleos inestables antes de que estallen.', en: 'Expel {n} unstable cores before they blow.', pt: 'Expulse {n} núcleos instáveis antes que explodam.', ja: '不安定コアを爆発前に{n}個排出する。' },
  clean: { es: 'Deja la órbita limpia en {n} oleadas.', en: 'Leave the orbit clean in {n} waves.', pt: 'Deixe a órbita limpa em {n} ondas.', ja: '{n}回ウェーブで軌道をクリーンにする。' },
  hunt: { es: 'Vence a {n} Marañas en una partida de La Cacería.', en: 'Defeat {n} Tangles in a single Hunt run.', pt: 'Vença {n} Emaranhados em uma partida de A Caçada.', ja: 'ハントの1プレイでもつれ塊を{n}体倒す。' },
  kessT: { es: 'Aguanta {n} segundos en Kessler.', en: 'Last {n} seconds in Kessler.', pt: 'Resista {n} segundos no Kessler.', ja: 'ケスラーで{n}秒耐える。' },
  tangles: { es: "Marañas vencidas en cualquier modo: {n}", en: "Tangles defeated in any mode: {n}", pt: "Emaranhados vencidos em qualquer modo: {n}", ja: "いずれかのモードでもつれ塊を{n}体倒す。" },
  torn: { es: "Arráncale {n} trozos a La Maraña.", en: "Tear {n} pieces off The Tangle.", pt: "Arranque {n} pedaços do Emaranhado.", ja: "もつれ塊から破片を{n}個はぎ取る。" },
  whips: { es: "Esquiva {n} latigazos de La Maraña.", en: "Dodge {n} of The Tangle's whips.", pt: "Desvie de {n} chicotadas do Emaranhado.", ja: "もつれ塊のムチ攻撃を{n}回かわす。" },
  sentBack: { es: "Devuélvele a La Maraña {n} de los trozos que lanza a la Tierra.", en: "Send {n} of the chunks it hurls at Earth back into The Tangle.", pt: "Devolva ao Emaranhado {n} dos pedaços que ele lança à Terra.", ja: "地球へ放たれた破片をもつれ塊に{n}個打ち返す。" },
  kessRelief: { es: "Gana {n} respiros en Kessler (baja el anillo del 20 %).", en: "Earn {n} breathers in Kessler (bring the ring below 20%).", pt: "Ganhe {n} respiros no Kessler (deixe o anel abaixo de 20%).", ja: "ケスラーで一息を{n}回獲得する（リングを20％未満にする）。" },
  rRelief: { es: "Gana {n} respiros en una sola partida de Kessler.", en: "Earn {n} breathers in a single Kessler run.", pt: "Ganhe {n} respiros em uma só partida de Kessler.", ja: "ケスラーの1プレイで一息を{n}回獲得する。" },
  units: { es: 'Desbloquea {n} unidades del hangar.', en: 'Unlock {n} hangar units.', pt: 'Desbloqueie {n} unidades do hangar.', ja: 'ハンガーのユニットを{n}機解放する。' },
  shields: { es: 'Bloquea {n} golpes con el escudo.', en: 'Block {n} hits with the shield.', pt: 'Bloqueie {n} golpes com o escudo.', ja: 'シールドで{n}回ダメージを防ぐ。' },
  // Hazañas (una sola meta)
  record: { es: 'Supera tu mejor puntaje en cualquier modo.', en: 'Beat your best score in any mode.', pt: 'Supere seu melhor placar em qualquer modo.', ja: 'いずれかのモードで自己ベストを更新する。' },
  caromMax: { es: 'Logra una cadena de {n} expulsiones con un solo pulso.', en: 'Chain {n} expulsions from a single pulse.', pt: 'Faça uma cadeia de {n} expulsões com um só pulso.', ja: '1回のパルスで{n}連続排出する。' },
  pulseHits: { es: 'Golpea {n} piezas con un solo pulso.', en: 'Hit {n} pieces with a single pulse.', pt: 'Acerte {n} peças com um só pulso.', ja: '1回のパルスで{n}個に当てる。' },
  abilityKills: { es: 'Destruye {n} piezas con una sola habilidad.', en: 'Destroy {n} pieces with a single ability.', pt: 'Destrua {n} peças com uma só habilidade.', ja: '1回の能力で{n}個破壊する。' },
  shieldSave: { es: 'Deja que el escudo te salve de un golpe.', en: 'Let the shield save you from a hit.', pt: 'Deixe o escudo salvar você de um golpe.', ja: 'シールドで被弾を防ぐ。' },
  lastLife: { es: 'Sobrevive una oleada completa con tu última vida, de la 8 en adelante.', en: 'Survive a full wave on your last life, wave 8 or later.', pt: 'Sobreviva a uma onda inteira com sua última vida, da 8 em diante.', ja: 'ウェーブ8以降、残り1機でウェーブを1つ生き延びる。' },
  hitless: { es: 'Llega a la oleada {n} sin perder ninguna vida.', en: 'Reach wave {n} without losing a life.', pt: 'Chegue à onda {n} sem perder nenhuma vida.', ja: 'ノーミスでウェーブ{n}に到達する。' },
  legendFirst: { es: 'Absorbe tu primera pieza legendaria.', en: 'Absorb your first legendary piece.', pt: 'Absorva sua primeira peça lendária.', ja: '初めて伝説のパーツを吸収する。' },
  legendAll: { es: 'Absorbe las 5 piezas legendarias distintas.', en: 'Absorb all 5 different legendary pieces.', pt: 'Absorva as 5 peças lendárias diferentes.', ja: '5種の伝説パーツをすべて吸収する。' },
  surgeX25: { es: 'Desata el combo SURGE x25.', en: 'Unleash the x25 SURGE combo.', pt: 'Libere o combo SURGE x25.', ja: 'x25 SURGEコンボを発動する。' },
  overloadSurvive: { es: 'Sobrevive a una sobrecarga orbital y sigue jugando.', en: 'Survive an orbital overload and keep going.', pt: 'Sobreviva a uma sobrecarga orbital e continue.', ja: '軌道オーバーロードを生き延びる。' },
  zeroSat: { es: 'Termina la oleada 8 o una posterior con la saturación por debajo del 10 %.', en: 'Finish wave 8 or later with saturation under 10%.', pt: 'Termine a onda 8 ou uma posterior com saturação abaixo de 10%.', ja: 'ウェーブ8以降を飽和度10%未満で終える。' },
  speedrun: { es: 'Llega a la oleada 10 en menos de 5 minutos.', en: 'Reach wave 10 in under 5 minutes.', pt: 'Chegue à onda 10 em menos de 5 minutos.', ja: '5分以内にウェーブ10へ到達する。' },
  marathon: { es: 'Aguanta {n} minutos en una sola partida.', en: 'Last {n} minutes in a single run.', pt: 'Resista {n} minutos em uma só partida.', ja: '1回のプレイで{n}分間生き残る。' },
  allModes: { es: 'Juega {n} modos de juego distintos.', en: 'Play {n} different game modes.', pt: 'Jogue {n} modos de jogo diferentes.', ja: '{n}種類のモードを遊ぶ。' },
  // Reacción en cadena
  chainScore: { es: 'Consigue {n} puntos en Reacción en cadena.', en: 'Score {n} points in Chain Reaction.', pt: 'Faça {n} pontos em Reação em cadeia.', ja: 'チェインリアクションで{n}点獲得する。' },
  chainWave: { es: 'Llega a la oleada {n} en Reacción en cadena.', en: 'Reach wave {n} in Chain Reaction.', pt: 'Chegue à onda {n} em Reação em cadeia.', ja: 'チェインリアクションでウェーブ{n}に到達する。' },
  chainLink: { es: 'Encadena {n} piezas con un solo pulso en Reacción en cadena.', en: 'Chain {n} pieces from a single pulse in Chain Reaction.', pt: 'Encadeie {n} peças com um só pulso em Reação em cadeia.', ja: 'チェインリアクションで1回のパルスから{n}個つなげる。' },
  chainRefund: { es: 'Recupera {n} pulsos con tus cadenas en Reacción en cadena.', en: 'Earn back {n} pulses with your chains in Chain Reaction.', pt: 'Recupere {n} pulsos com suas cadeias em Reação em cadeia.', ja: 'チェインリアクションで連鎖によりパルスを{n}回取り戻す。' },
  // Señal del día
  dailyRuns: { es: 'Juega {n} partidas de la Señal del día.', en: 'Play {n} Daily Signal runs.', pt: 'Jogue {n} partidas do Sinal do dia.', ja: 'デイリーシグナルを{n}回プレイする。' },
  dailyDays: { es: 'Responde a la Señal del día en {n} días distintos.', en: 'Answer the Daily Signal on {n} different days.', pt: 'Responda ao Sinal do dia em {n} dias diferentes.', ja: '{n}日分のデイリーシグナルに応答する。' },
  dailyStreak: { es: 'Juega la Señal del día {n} días seguidos.', en: 'Play the Daily Signal {n} days in a row.', pt: 'Jogue o Sinal do dia {n} dias seguidos.', ja: 'デイリーシグナルを{n}日連続でプレイする。' },
  dailyScore: { es: 'Consigue {n} puntos en una Señal del día.', en: 'Score {n} points in a Daily Signal.', pt: 'Faça {n} pontos em um Sinal do dia.', ja: 'デイリーシグナルで{n}点獲得する。' },
  dailyAnoms: { es: 'Supera las {n} anomalías de la Señal del día (llega a la oleada 5 con cada una).', en: 'Beat all {n} Daily Signal anomalies (reach wave 5 with each).', pt: 'Supere as {n} anomalias do Sinal do dia (chegue à onda 5 com cada uma).', ja: 'デイリーシグナルの{n}種の異常をすべて突破する（それぞれでウェーブ5に到達）。' },
  allAbilities: { es: 'Usa la habilidad de las 10 unidades.', en: 'Use the ability of all 10 units.', pt: 'Use a habilidade das 10 unidades.', ja: '10機すべての能力を使う。' },
  allUnits: { es: 'Juega una partida con cada una de las 10 unidades.', en: 'Play a run with each of the 10 units.', pt: 'Jogue uma partida com cada uma das 10 unidades.', ja: '10機すべてで1回ずつプレイする。' },
  runCats: { es: 'Absorbe piezas de las 6 categorías en una misma partida.', en: 'Absorb pieces of all 6 categories in one run.', pt: 'Absorva peças das 6 categorias na mesma partida.', ja: '1回のプレイで6カテゴリすべてを吸収する。' },
  multMax: { es: 'Alcanza el multiplicador máximo de puntos (×4).', en: 'Reach the maximum score multiplier (×4).', pt: 'Alcance o multiplicador máximo de pontos (×4).', ja: '最大倍率（×4）に到達する。' },
  puTrio: { es: 'Ten {n} mejoras activas a la vez.', en: 'Have {n} power-ups active at once.', pt: 'Tenha {n} melhorias ativas ao mesmo tempo.', ja: 'パワーアップを{n}種類同時に発動させる。' },
  rAbilities: { es: 'Usa la habilidad {n} veces en una misma partida.', en: 'Use your ability {n} times in one run.', pt: 'Use a habilidade {n} vezes na mesma partida.', ja: '1回のプレイで能力を{n}回使う。' },
  pacifist: { es: 'Llega a la oleada 3 sin lanzar ni un pulso y con 25 fragmentos absorbidos.', en: 'Reach wave 3 without firing a single pulse, with 25 pieces absorbed.', pt: 'Chegue à onda 3 sem disparar nenhum pulso e com 25 fragmentos absorvidos.', ja: 'パルスを撃たず、破片を25個吸収してウェーブ3へ到達する。' },
  caosClean: { es: 'En La Cacería, reta a la 3.ª Maraña o a una posterior con el anillo vacío.', en: 'In The Hunt, face the 3rd Tangle or a later one with an empty ring.', pt: 'Em A Caçada, enfrente o 3º Emaranhado ou um posterior com o anel vazio.', ja: 'ハントで、リングを空にして3体目以降のもつれ塊に挑む。' },
  rHazards: { es: 'Expulsa {n} peligros en una misma partida.', en: 'Expel {n} hazards in a single run.', pt: 'Expulse {n} perigos na mesma partida.', ja: '1回のプレイで危険物を{n}個排出する。' },
  bosses: { es: 'Derrota {n} oleadas jefe en total.', en: 'Defeat {n} boss waves in total.', pt: 'Derrote {n} ondas chefe no total.', ja: '合計{n}回ボスウェーブを撃破する。' },
  rBosses: { es: 'Derrota {n} oleadas jefe en una misma partida.', en: 'Defeat {n} boss waves in a single run.', pt: 'Derrote {n} ondas chefe na mesma partida.', ja: '1回のプレイでボスウェーブを{n}回撃破する。' },
  ecos: { es: 'Rescata {n} naves perdidas en la Costura.', en: 'Rescue {n} ships lost in the Seam.', pt: 'Resgate {n} naves perdidas na Costura.', ja: '縫い目で失われた機体を{n}機救出する。' },
  sos: { es: 'Rescata {n} naves de tus amigos.', en: "Rescue {n} of your friends' ships.", pt: 'Resgate {n} naves dos seus amigos.', ja: '友達の機体を{n}機救出する。' },
  sosBack: { es: 'Un amigo rescató tu nave.', en: 'A friend rescued your ship.', pt: 'Um amigo resgatou sua nave.', ja: '友達があなたの機体を救出した。' },
  repairs: { es: 'Repara tu nave {n} veces tras vencer a un jefe.', en: 'Repair your ship {n} times after beating a boss.', pt: 'Repare sua nave {n} vezes após vencer um chefe.', ja: 'ボス撃破後に機体を{n}回修理する。' },
  bossFlawless: { es: 'Supera una oleada jefe sin recibir ningún golpe.', en: 'Clear a boss wave without taking a single hit.', pt: 'Supere uma onda chefe sem levar nenhum golpe.', ja: '被弾ゼロでボスウェーブを突破する。' },
  bossCaos: { es: 'En La Cacería, vence a la 3.ª Maraña o a una posterior sin recibir ningún golpe.', en: 'In The Hunt, defeat the 3rd Tangle or a later one without taking a hit.', pt: 'Em A Caçada, vença o 3º Emaranhado ou um posterior sem levar nenhum golpe.', ja: 'ハントで、3体目以降のもつれ塊を無傷で倒す。' },
  deflects: { es: 'Desvía {n} trozos, púas o gotas con el pulso.', en: 'Deflect {n} chunks, spikes or drops with the pulse.', pt: 'Desvie {n} pedaços, espinhos ou gotas com o pulso.', ja: 'パルスで破片・トゲ・しずくを{n}個はじく。' },
  deflectMax: { es: 'Desvía {n} a la vez con un solo pulso.', en: 'Deflect {n} at once with a single pulse.', pt: 'Desvie {n} de uma vez com um só pulso.', ja: '1回のパルスで{n}個同時にはじく。' },
  oddityFirst: { es: 'Encuentra tu primera rareza (atrápala o expúlsala).', en: 'Find your first oddity (catch or expel it).', pt: 'Encontre sua primeira raridade (pegue ou expulse).', ja: '初めてのレア物を見つける（回収または排出）。' },
  oddityAll: { es: 'Encuentra las {n} rarezas distintas (atrápalas o expúlsalas).', en: 'Find all {n} different oddities (catch or expel them).', pt: 'Encontre as {n} raridades diferentes (pegue ou expulse).', ja: '{n}種類のレア物をすべて見つける（回収または排出）。' },
  quench: { es: 'Apaga el fuego con hielo {n} veces (lava en la niebla helada o magma contra cometa).', en: 'Put out fire with ice {n} times (lava in frost fog or magma vs comet).', pt: 'Apague o fogo com gelo {n} vezes (lava na névoa gelada ou magma contra cometa).', ja: '氷で炎を{n}回消す（冷気の霧の溶岩、または溶岩隕石と彗星）。' },
  energyCatch: { es: 'Rompe tú {n} meteoros de energía para recargarte.', en: 'Break {n} energy meteors yourself to recharge.', pt: 'Quebre você {n} meteoros de energia para recarregar.', ja: 'エネルギー隕石を自分で{n}個壊して回復する。' },
  meta: { es: 'Consigue todos los demás logros.', en: 'Earn every other achievement.', pt: 'Conquiste todas as outras conquistas.', ja: '他のすべての実績を獲得する。' },
};

const L = [];
// Serie: varias metas de la misma medida, cada una con su propio nombre
// Nombres en japonés (por el nombre en inglés de cada logro)
const JA = {"First Knot": "最初の結び目", "Untangler": "もつれ解き", "End of the Tangle": "もつれの終わり", "Thread by Thread": "一本ずつ", "Unstitched": "ほつれた塊", "Off the Line": "線の外へ", "Whip Dancer": "ムチの舞い", "Return to Sender": "送り主へ返却", "Cosmic Volley": "宇宙のラリー", "Breathing Room": "ひと息", "Clean Air": "澄んだ空気", "Iron Lung": "鉄の肺", "Tangle Hunter": "もつれ塊ハンター", "Flawless Hunt": "完璧な狩り", "Clean Ground": "更地の決闘", "Against the Tide": "潮に逆らって", "Two Minutes on the Edge": "限界の2分間", "Call Answered": "応答あり", "Rescue Squadron": "救助隊", "I Knew You Would Come": "来ると信じていた", "No One Left Behind": "誰も置いていかない", "Voices from the Seam": "縫い目の声", "Lighthouse of Sector 7": "セクター7の灯台", "Beyond the Seam": "縫い目の彼方", "The Surge Knows You": "潮に知られし者", "Quarter Million": "25万点の壁", "Eternal Orbit": "永遠の軌道", "Five Paths": "5つの道", "Spark Plug": "点火プラグ", "Chain Breaker": "連鎖の達人", "Critical Mass": "臨界質量", "Domino Run": "ドミノ走行", "Fission": "核分裂", "Long Fuse": "長い導火線", "Perpetual Motion": "永久機関", "Recycled Pulse": "再生パルス", "Self-Sustaining": "自己持続", "First Signal": "最初の信号", "Regular Listener": "常連の受信者", "Signal Keeper": "信号の守り手", "Weekly Frequency": "週の周波数", "Okafor's Ear": "オカフォーの耳", "Three-Day Link": "3日間の通信", "Unbroken Signal": "途切れぬ信号", "Clear Reception": "良好な受信", "Strong Signal": "強い信号", "Signal Peak": "信号のピーク", "Anomaly Hunter": "異常ハンター", "Orbital Sweeper": "軌道の掃除人", "Steady Collector": "堅実な回収者", "Stellar Vacuum": "星間掃除機", "Clear Skies": "澄みわたる空", "Keeper of the Void": "虚空の守り手", "Good Shift": "いい仕事", "Double Shift": "二交代", "No Rest": "休みなし", "Wormhole": "ワームホール", "Spotless Orbit": "汚れなき軌道", "Perfectionist": "完璧主義者", "Absolute Silence": "完全なる静寂", "First Push": "最初のひと押し", "Get Out": "出ていけ", "Orbital Bouncer": "軌道の用心棒", "Escape Velocity": "脱出速度", "Event Horizon": "事象の地平線", "Quick Sweep": "速攻掃除", "Eviction": "立ち退き", "Shockfront": "衝撃波面", "Supernova": "超新星", "Decontaminator": "除染係", "Hazmat Suit": "防護服", "Rock Deflector": "岩はじき", "Planetary Shield": "惑星の盾", "Tugboat": "タグボート", "Heavy Salvage": "重量サルベージ", "Bomb Tech": "爆弾処理班", "Nerves of Steel": "鋼の神経", "On a Roll": "絶好調", "Fired Up": "燃え上がる", "Unstoppable": "止められない", "Off the Charts": "計測不能", "Singularity": "特異点", "Space Billiards": "宇宙ビリヤード", "Bank Shot": "バンクショット", "Rebound Master": "跳ね返しの達人", "Warming Up": "ウォーミングアップ", "Stable Orbit": "安定軌道", "Veteran": "ベテラン", "Containment Wall": "封じ込めの壁", "Last Line": "最終防衛線", "Unbreakable": "不屈", "Eye of the Storm": "嵐の目", "Lord of Entropy": "エントロピーの支配者", "Untouchable": "無傷", "Orbital Ghost": "軌道の幽霊", "Flight Hours": "飛行時間", "Career Pilot": "職業パイロット", "Life in Orbit": "軌道の人生", "Reinforced Plating": "強化装甲", "Fortress": "要塞", "First Credits": "初めての報酬", "Profitable Contract": "儲かる契約", "Hazard Pay": "危険手当", "Big Haul": "大漁", "Stellar Fortune": "星の財産", "O.R.B.I.T. Legend": "O.R.B.I.T.の伝説", "Orbital Savings": "軌道の貯金", "Millionaire": "百万長者", "Orbital Empire": "軌道帝国", "Four Minutes of Glory": "栄光の4分間", "Liftoff": "リフトオフ", "Recruit": "新兵", "Duty Pilot": "当直パイロット", "Commander": "司令官", "Living Legend": "生ける伝説", "Trigger Finger": "早撃ち", "Steady Pulse": "安定したパルス", "Shockwaves": "衝撃波", "First Deployment": "初出撃", "Specialist": "スペシャリスト", "Tactician": "戦術家", "Living Arsenal": "歩く兵器庫", "Upgrade Online": "強化オンライン", "Power Hunter": "パワーハンター", "Overcharged": "オーバーチャージ", "Around the World": "世界一周", "Navigator": "航海士", "Interstellar Voyager": "星間航行者", "Growing Fleet": "成長する艦隊", "Squadron": "飛行隊", "Admiral": "提督", "Unleashed": "解き放たれた力", "Sixfold": "6倍", "Triple Bank": "トリプルバンク", "Domino Effect": "ドミノ効果", "On the Edge": "ギリギリ", "Emergency Reboot": "緊急再起動", "Orbital Marathon": "軌道マラソン", "Saved by the Bell": "間一髪", "New Record": "新記録", "Wide Sweep": "広範囲掃討", "Detonator": "起爆係", "Pacifist": "平和主義者", "Master Stroke": "会心の一撃", "Ultimate Weapon": "究極兵器", "Endless Recharge": "無限チャージ", "Perfect Trio": "完璧な3つ", "Orbital Speedrun": "軌道スピードラン", "Scrapper": "スクラップ屋", "Satellite Graveyard": "衛星の墓場", "Orbital Disarmament": "軌道軍縮", "Rare Tech": "希少技術", "Star Archaeologist": "星の考古学者", "Legend Collector": "伝説コレクター", "Legendary Find": "伝説の発見", "Legendary Pantheon": "伝説のパンテオン", "Full Sample": "完全サンプル", "Exclusion Zone": "立入禁止区域", "Crystal Clear": "一点の曇りもなく", "All-Rounder": "万能選手", "Full Arsenal": "全兵装", "Three Paths": "3つの道", "Orbital Legend": "軌道の伝説", "Newton's Table": "ニュートンのテーブル", "Fourfold": "4倍", "Boss Hunter": "ボスハンター", "Wavebreaker": "波砕き", "Orbital Warlord": "軌道の覇王", "Triple Crown": "三冠", "Not a Scratch": "かすり傷なし", "Orbital Workshop": "軌道の工房", "Mechanic on Duty": "当直メカニック", "Phoenix": "不死鳥", "Deflector": "はじき屋", "Wave Shield": "波の盾", "Rebound Wall": "跳ね返しの壁", "Counterstrike": "カウンター", "Odd Find": "珍品発見", "Museum of Oddities": "珍品博物館", "Orbital Firefighter": "軌道の消防士", "Mid-air Recharge": "空中充電", "Lightning Rod": "避雷針"};
// id: id de la serie cuando la medida cambió (modos retirados: quien ganó el logro lo conserva)
function series(cat, stat, scope, icon, list, id = stat) {
  // was: meta con la que se publicó. Mantiene el id: quien ya lo ganó lo conserva
  list.forEach(([goal, tier, es, en, pt, was = goal]) => L.push({ id: `${id}_${was}`, cat, stat, scope, goal, tier, icon, name: { es, en, pt, ja: JA[en] }, desc: stat }));
}
// Hazaña: una sola meta
function feat(cat, id, stat, scope, goal, tier, icon, es, en, pt) {
  L.push({ id, cat, stat, scope, goal, tier, icon, name: { es, en, pt, ja: JA[en] }, desc: id in DESC ? id : stat });
}

// ─── LIMPIEZA ────────────────────────────────────────────────────────────────────
series('clean', 'absorbed', 'life', 'absorb', [
  [500, 1, 'Barrendero orbital', 'Orbital Sweeper', 'Varredor orbital', 100],
  [4000, 1, 'Recolector constante', 'Steady Collector', 'Coletor constante', 1000],
  [20000, 2, 'Aspiradora estelar', 'Stellar Vacuum', 'Aspirador estelar', 5000],
  [80000, 3, 'Cielo despejado', 'Clear Skies', 'Céu limpo', 25000],
  [250000, 4, 'Guardián del vacío', 'Keeper of the Void', 'Guardião do vácuo', 100000],
]);
series('clean', 'rAbsorbed', 'run', 'absorb', [
  [120, 1, 'Buena jornada', 'Good Shift', 'Bom turno', 50],
  [300, 2, 'Turno doble', 'Double Shift', 'Turno duplo', 150],
  [600, 3, 'Sin descanso', 'No Rest', 'Sem descanso', 300],
  [1000, 4, 'Agujero de gusano', 'Wormhole', 'Buraco de minhoca', 600],
]);
series('clean', 'clean', 'life', 'clean', [
  [10, 1, 'Órbita impecable', 'Spotless Orbit', 'Órbita impecável', 1],
  [150, 2, 'Perfeccionista', 'Perfectionist', 'Perfeccionista', 25],
  [800, 3, 'Silencio absoluto', 'Absolute Silence', 'Silêncio absoluto', 100],
]);

// ─── EXPULSIÓN ───────────────────────────────────────────────────────────────────
series('expel', 'expelled', 'life', 'expel', [
  [250, 1, 'Primer empujón', 'First Push', 'Primeiro empurrão', 50],
  [2000, 1, 'Fuera de aquí', 'Get Out', 'Fora daqui', 500],
  [10000, 2, 'Portero orbital', 'Orbital Bouncer', 'Porteiro orbital', 2500],
  [40000, 3, 'Velocidad de escape', 'Escape Velocity', 'Velocidade de escape', 10000],
  [150000, 4, 'Horizonte de sucesos', 'Event Horizon', 'Horizonte de eventos', 50000],
]);
series('expel', 'rExpelled', 'run', 'expel', [
  [70, 1, 'Limpieza rápida', 'Quick Sweep', 'Limpeza rápida', 25],
  [150, 2, 'Desalojo', 'Eviction', 'Despejo', 75],
  [300, 3, 'Onda expansiva', 'Shockfront', 'Onda de choque', 150],
  [500, 4, 'Supernova', 'Supernova', 'Supernova', 300],
]);
series('expel', 'toxic', 'life', 'toxic', [
  [200, 1, 'Descontaminador', 'Decontaminator', 'Descontaminador', 25],
  [2500, 3, 'Traje NBQ', 'Hazmat Suit', 'Traje antirrisco', 250],
]);
series('expel', 'meteor', 'life', 'meteor', [
  [200, 1, 'Desviador de rocas', 'Rock Deflector', 'Desviador de rochas', 25],
  [2500, 3, 'Escudo planetario', 'Planetary Shield', 'Escudo planetário', 250],
]);
// (cascos y núcleos solo salen en las oleadas jefe: metas acordes)
series('expel', 'hulk', 'life', 'hulk', [
  [10, 1, 'Remolcador', 'Tugboat', 'Rebocador', 5],
  [80, 3, 'Desguace pesado', 'Heavy Salvage', 'Desmanche pesado', 30],
]);
series('expel', 'unstable', 'life', 'unstable', [
  [10, 2, 'Artificiero', 'Bomb Tech', 'Artífice', 5],
  [80, 3, 'Nervios de acero', 'Nerves of Steel', 'Nervos de aço', 30],
]);

// ─── COMBO ───────────────────────────────────────────────────────────────────────
series('combo', 'combo', 'run', 'combo', [
  [40, 1, 'En racha', 'On a Roll', 'Na sequência', 10],
  [75, 2, 'Encendido', 'Fired Up', 'Em chamas', 25],
  [120, 3, 'Imparable', 'Unstoppable', 'Imparável', 50],
  [200, 3, 'Fuera de serie', 'Off the Charts', 'Fora de série', 100],
  [350, 4, 'Singularidad', 'Singularity', 'Singularidade', 200],
]);
series('combo', 'caroms', 'life', 'carom', [
  [100, 1, 'Billar espacial', 'Space Billiards', 'Bilhar espacial', 10],
  [1000, 2, 'Tiro de banda', 'Bank Shot', 'Tabela perfeita', 100],
  [5000, 3, 'Maestro del rebote', 'Rebound Master', 'Mestre do rebote', 500],
  [20000, 4, 'Mesa de Newton', "Newton's Table", 'Mesa de Newton', 2000],
]);
feat('combo', 'surgeX25', 'surgeX25', 'run', 1, 1, 'surge', 'Desatado', 'Unleashed', 'Libertado');
feat('combo', 'multMax', 'multMax', 'run', 1, 2, 'mult', 'Cuatro veces', 'Fourfold', 'Quatro vezes');
feat('combo', 'caromMax_3', 'caromMax', 'run', 5, 2, 'carom', 'Triple banda', 'Triple Bank', 'Tripla tabela');
feat('combo', 'caromMax_5', 'caromMax', 'run', 8, 3, 'carom', 'Efecto dominó', 'Domino Effect', 'Efeito dominó');

// ─── SUPERVIVENCIA ───────────────────────────────────────────────────────────────
// (jefe cada 10 oleadas: la 10, 20 y 30 son llegar a un jefe)
series('survive', 'wave', 'run', 'wave', [
  [6, 1, 'Calentando motores', 'Warming Up', 'Aquecendo os motores', 3],
  [8, 1, 'Órbita estable', 'Stable Orbit', 'Órbita estável', 5],
  [10, 2, 'Veterano', 'Veteran', 'Veterano'],
  [15, 3, 'Muro de contención', 'Containment Wall', 'Muralha de contenção'],
  [20, 3, 'Última línea', 'Last Line', 'Última linha'],
  [30, 4, 'Inquebrantable', 'Unbreakable', 'Inquebrável'],
  [40, 4, 'Más allá de la Costura', 'Beyond the Seam', 'Além da Costura'],
  [50, 4, 'La Marea te conoce', 'The Surge Knows You', 'A Maré te conhece'],
]);
// La Cacería (antes, los de Caos)
series('modes', 'hunt', 'run', 'tangle', [
  [2, 2, 'Cazador de Marañas', 'Tangle Hunter', 'Caçador de Emaranhados', 5],
  [5, 3, 'Ojo del huracán', 'Eye of the Storm', 'Olho do furacão', 10],
  [10, 4, 'Señor de la entropía', 'Lord of Entropy', 'Senhor da entropia', 20],
], 'caosWave');
// Oleadas jefe y reparación de la nave
series('survive', 'bosses', 'life', 'crown', [
  [1, 2, 'Cazajefes', 'Boss Hunter', 'Caçador de chefes'],
  [15, 3, 'Rompeoleadas', 'Wavebreaker', 'Quebra-ondas', 5],
  [60, 4, 'Señor de la guerra orbital', 'Orbital Warlord', 'Senhor da guerra orbital', 20],
]);
// La Maraña, en cualquier modo (también en La Cacería)
series('survive', 'tangles', 'life', 'tangle', [
  [1, 1, 'Primer nudo', 'First Knot', 'Primeiro nó'],
  [15, 2, 'Desenredador', 'Untangler', 'Desembaraçador'],
  [100, 4, 'El fin del enredo', 'End of the Tangle', 'O fim do emaranhado'],
]);
series('expel', 'torn', 'life', 'tangle', [
  [400, 1, 'Hilo por hilo', 'Thread by Thread', 'Fio por fio'],
  [5000, 3, 'Descosida', 'Unstitched', 'Descosturado'],
]);
series('survive', 'whips', 'life', 'tangle', [
  [50, 1, 'Fuera de la línea', 'Off the Line', 'Fora da linha'],
  [500, 3, 'Baile del látigo', 'Whip Dancer', 'Dança do chicote'],
]);
series('tech', 'sentBack', 'life', 'tangle', [
  [5, 2, 'Devuelto al remitente', 'Return to Sender', 'Devolvido ao remetente', 1],
  [60, 3, 'Voleibol cósmico', 'Cosmic Volley', 'Vôlei cósmico', 15],
]);
feat('survive', 'rBosses_3', 'rBosses', 'run', 3, 4, 'crown', 'Triple corona', 'Triple Crown', 'Coroa tripla');
feat('survive', 'bossFlawless', 'bossFlawless', 'run', 1, 3, 'shield', 'Sin un rasguño', 'Not a Scratch', 'Sem um arranhão');
feat('modes', 'bossCaos', 'huntFlawless', 'run', 1, 4, 'tangle', 'Cacería impecable', 'Flawless Hunt', 'Caçada impecável');
series('survive', 'repairs', 'life', 'heart', [
  [1, 1, 'Taller en órbita', 'Orbital Workshop', 'Oficina em órbita'],
  [15, 2, 'Mecánico de guardia', 'Mechanic on Duty', 'Mecânico de plantão', 10],
  [50, 3, 'Ave fénix', 'Phoenix', 'Fênix', 30],
]);
// El Eco: naves perdidas que se rescatan (echo.js)
series('survive', 'ecos', 'life', 'signal', [
  [1, 2, 'Nadie se queda atrás', 'No One Left Behind', 'Ninguém fica para trás'],
  [10, 3, 'Voces de la Costura', 'Voices from the Seam', 'Vozes da Costura'],
  [30, 4, 'El faro del Sector 7', 'Lighthouse of Sector 7', 'O farol do Setor 7'],
]);
// «Rescátame» (sos.js): rescates entre amigos
series('modes', 'sos', 'life', 'signal', [
  [1, 2, 'Llamada atendida', 'Call Answered', 'Chamado atendido'],
  [5, 3, 'Escuadrón de rescate', 'Rescue Squadron', 'Esquadrão de resgate'],
]);
feat('modes', 'sosBack', 'sosBack', 'life', 1, 2, 'heart', 'Sabía que vendrías', 'I Knew You Would Come', 'Eu sabia que você viria');
series('survive', 'hitless', 'run', 'shield', [
  [7, 2, 'Intocable', 'Untouchable', 'Intocável', 5],
  [12, 4, 'Fantasma orbital', 'Orbital Ghost', 'Fantasma orbital', 10],
]);
feat('survive', 'lastLife', 'lastLife', 'run', 1, 2, 'heart', 'Al filo', 'On the Edge', 'Por um fio');
feat('survive', 'overloadSurvive', 'overloadSurvive', 'run', 1, 2, 'overload', 'Reinicio de emergencia', 'Emergency Reboot', 'Reinício de emergência');
feat('survive', 'marathon', 'runMinutes', 'run', 15, 3, 'time', 'Maratón orbital', 'Orbital Marathon', 'Maratona orbital');
series('survive', 'minutes', 'life', 'time', [
  [60, 1, 'Horas de vuelo', 'Flight Hours', 'Horas de voo', 30],
  [300, 2, 'Piloto de carrera', 'Career Pilot', 'Piloto de carreira', 120],
  [1500, 3, 'Vida en órbita', 'Life in Orbit', 'Vida em órbita', 600],
]);
series('survive', 'shields', 'life', 'shield', [
  [60, 1, 'Placas reforzadas', 'Reinforced Plating', 'Placas reforçadas', 10],
  [600, 3, 'Fortaleza', 'Fortress', 'Fortaleza', 100],
]);
feat('survive', 'shieldSave', 'shieldSave', 'run', 1, 1, 'shield', 'Salvado por la campana', 'Saved by the Bell', 'Salvo pelo gongo');

// ─── PUNTAJE ─────────────────────────────────────────────────────────────────────
// Puntaje nuevo (balance.js → score): oleada 5 ≈ 6–8 mil · 10 ≈ 20–30 mil · 20 ≈ 80–110 mil
series('score', 'score', 'run', 'score', [
  [10000, 1, 'Primeros créditos', 'First Credits', 'Primeiros créditos', 2500],
  [25000, 1, 'Contrato rentable', 'Profitable Contract', 'Contrato rentável', 8000],
  [50000, 2, 'Prima de riesgo', 'Hazard Pay', 'Adicional de risco', 20000],
  [90000, 3, 'Gran botín', 'Big Haul', 'Grande espólio', 40000],
  [150000, 3, 'Fortuna estelar', 'Stellar Fortune', 'Fortuna estelar', 75000],
  [200000, 4, 'Leyenda de O.R.B.I.T.', 'O.R.B.I.T. Legend', 'Lenda da O.R.B.I.T.', 120000],
  [250000, 4, 'Cuarto de millón', 'Quarter Million', 'Um quarto de milhão'],
  [500000, 4, 'Órbita eterna', 'Eternal Orbit', 'Órbita eterna'],
]);
series('score', 'scoreTotal', 'life', 'score', [
  [150000, 1, 'Ahorros orbitales', 'Orbital Savings', 'Poupança orbital', 15000],
  [1000000, 2, 'Millonario', 'Millionaire', 'Milionário', 150000],
  [20000000, 4, 'Imperio orbital', 'Orbital Empire', 'Império orbital', 1500000],
]);
// Kessler, en segundos (antes, los de Blitz)
series('modes', 'kessT', 'run', 'kessler', [
  [75, 1, 'Contra la marea', 'Against the Tide', 'Contra a maré', 3000],
  [120, 2, 'Dos minutos al límite', 'Two Minutes on the Edge', 'Dois minutos no limite', 8000],
  [240, 4, 'Cuatro minutos de gloria', 'Four Minutes of Glory', 'Quatro minutos de glória', 15000],
], 'blitzScore');
series('modes', 'kessRelief', 'life', 'kessler', [
  [50, 1, 'Un respiro', 'Breathing Room', 'Um respiro', 25],
  [800, 3, 'Aire limpio', 'Clean Air', 'Ar limpo', 400],
]);
feat('modes', 'rRelief', 'rRelief', 'run', 15, 3, 'kessler', 'Pulmón de acero', 'Iron Lung', 'Pulmão de aço');
feat('score', 'record', 'record', 'run', 1, 1, 'record', 'Nuevo récord', 'New Record', 'Novo recorde');
series('score', 'games', 'life', 'games', [
  [1, 1, 'Despegue', 'Liftoff', 'Decolagem'],
  [25, 1, 'Recluta', 'Recruit', 'Recruta', 10],
  [150, 2, 'Piloto de turno', 'Duty Pilot', 'Piloto de plantão', 50],
  [500, 3, 'Comandante', 'Commander', 'Comandante', 150],
  [1500, 4, 'Leyenda viva', 'Living Legend', 'Lenda viva', 500],
]);

// ─── MODOS (La Cacería y Kessler arriba; Reacción en cadena y Señal del día aquí) ───────────
feat('modes', 'allModes', 'allModes', 'life', 3, 1, 'modes', 'Tres caminos', 'Three Paths', 'Três caminhos');
feat('modes', 'allModes_5', 'allModes', 'life', 5, 2, 'modes', 'Cinco caminos', 'Five Paths', 'Cinco caminhos');
// Reacción en cadena: solo puntúan las cadenas (una cadena de 3 ≈ 200–350 puntos con combo
// bajo; una buena partida de 6–8 oleadas ronda los 6–10 mil)
series('modes', 'chainScore', 'run', 'chain', [
  [8000, 1, 'Bujía', 'Spark Plug', 'Vela de ignição', 2000],
  [20000, 2, 'Rompecadenas', 'Chain Breaker', 'Quebra-correntes', 6000],
  [45000, 3, 'Masa crítica', 'Critical Mass', 'Massa crítica', 15000],
]);
series('modes', 'chainWave', 'run', 'chain', [
  [8, 1, 'Mecha larga', 'Long Fuse', 'Pavio longo', 4],
  [15, 3, 'Fisión', 'Fission', 'Fissão', 8],
]);
series('modes', 'chainLink', 'run', 'chain', [
  [6, 2, 'Carrera de dominós', 'Domino Run', 'Corrida de dominós'],
  [9, 4, 'Movimiento perpetuo', 'Perpetual Motion', 'Moto-perpétuo'],
]);
series('modes', 'chainRefund', 'life', 'chain', [
  [100, 1, 'Pulso reciclado', 'Recycled Pulse', 'Pulso reciclado', 25],
  [800, 3, 'Autosostenible', 'Self-Sustaining', 'Autossustentável', 150],
]);
// Señal del día: una por día (UTC), intentos ilimitados
series('modes', 'dailyRuns', 'life', 'signal', [
  [3, 1, 'Primera señal', 'First Signal', 'Primeiro sinal', 1],
  [30, 2, 'Oyente habitual', 'Regular Listener', 'Ouvinte habitual', 15],
  [120, 3, 'Guardián de la señal', 'Signal Keeper', 'Guardião do sinal', 60],
]);
series('modes', 'dailyDays', 'life', 'signal', [
  [7, 2, 'Frecuencia semanal', 'Weekly Frequency', 'Frequência semanal'],
  [30, 4, 'El oído de Okafor', "Okafor's Ear", 'O ouvido de Okafor'],
]);
series('modes', 'dailyStreak', 'life', 'signal', [
  [3, 2, 'Enlace de tres días', 'Three-Day Link', 'Enlace de três dias'],
  [7, 3, 'Señal ininterrumpida', 'Unbroken Signal', 'Sinal ininterrupto'],
]);
series('modes', 'dailyScore', 'run', 'signal', [
  [20000, 1, 'Recepción limpia', 'Clear Reception', 'Recepção limpa', 5000],
  [45000, 2, 'Señal fuerte', 'Strong Signal', 'Sinal forte', 15000],
  [90000, 3, 'Pico de señal', 'Signal Peak', 'Pico de sinal', 40000],
]);
feat('modes', 'dailyAnoms', 'dailyAnoms', 'life', 4, 3, 'signal', 'Cazador de anomalías', 'Anomaly Hunter', 'Caçador de anomalias');

// ─── TÉCNICA (pulso, habilidad, mejoras) ─────────────────────────────────────────
series('tech', 'pulses', 'life', 'pulse', [
  [1500, 1, 'Dedo en el gatillo', 'Trigger Finger', 'Dedo no gatilho', 100],
  [10000, 2, 'Pulso firme', 'Steady Pulse', 'Pulso firme', 1000],
  [50000, 3, 'Ondas de choque', 'Shockwaves', 'Ondas de choque', 5000],
]);
feat('tech', 'pulseHits_5', 'pulseHits', 'run', 8, 2, 'pulse', 'Barrido amplio', 'Wide Sweep', 'Varredura ampla');
feat('tech', 'pulseHits_8', 'pulseHits', 'run', 12, 3, 'pulse', 'Detonador', 'Detonator', 'Detonador');
feat('tech', 'pacifist', 'pacifist', 'run', 1, 2, 'peace', 'Pacifista', 'Pacifist', 'Pacifista');
series('tech', 'abilities', 'life', 'ability', [
  [10, 1, 'Primer despliegue', 'First Deployment', 'Primeiro desdobramento', 1],
  [150, 1, 'Especialista', 'Specialist', 'Especialista', 25],
  [1000, 2, 'Táctico', 'Tactician', 'Tático', 150],
  [4000, 3, 'Arsenal vivo', 'Living Arsenal', 'Arsenal vivo', 500],
]);
feat('tech', 'abilityKills_10', 'abilityKills', 'run', 15, 2, 'ability', 'Golpe maestro', 'Master Stroke', 'Golpe de mestre');
feat('tech', 'abilityKills_25', 'abilityKills', 'run', 35, 3, 'ability', 'Arma definitiva', 'Ultimate Weapon', 'Arma definitiva');
feat('tech', 'rAbilities_5', 'rAbilities', 'run', 15, 3, 'ability', 'Recarga infinita', 'Endless Recharge', 'Recarga infinita');
series('tech', 'powerups', 'life', 'power', [
  [100, 1, 'Mejora en marcha', 'Upgrade Online', 'Melhoria ativa', 10],
  [1000, 2, 'Cazador de mejoras', 'Power Hunter', 'Caçador de melhorias', 100],
  [5000, 3, 'Sobrealimentado', 'Overcharged', 'Sobrecarregado', 500],
]);
feat('tech', 'puTrio', 'puTrio', 'run', 3, 2, 'power', 'Trío perfecto', 'Perfect Trio', 'Trio perfeito');
series('tech', 'km', 'life', 'distance', [
  [300000, 1, 'Vuelta al mundo', 'Around the World', 'Volta ao mundo', 10000],
  [2000000, 2, 'Navegante', 'Navigator', 'Navegador', 100000],
  [10000000, 3, 'Viajero interestelar', 'Interstellar Voyager', 'Viajante interestelar', 1000000],
]);
feat('tech', 'speedrun', 'speedrun', 'run', 1, 3, 'speed', 'Contrarreloj orbital', 'Orbital Speedrun', 'Corrida orbital');
// el pulso desvía lo que sueltan los peligros · el meteoro de energía · fuego contra hielo
series('tech', 'deflects', 'life', 'pulse', [
  [150, 1, 'Desviador', 'Deflector', 'Desviador', 25],
  [1000, 2, 'Escudo de onda', 'Wave Shield', 'Escudo de onda', 200],
  [6000, 3, 'Muro de rebote', 'Rebound Wall', 'Muro de rebote', 1000],
]);
feat('tech', 'deflectMax_6', 'deflectMax', 'run', 10, 2, 'pulse', 'Contraataque', 'Counterstrike', 'Contra-ataque');
series('tech', 'energyCatch', 'life', 'surge', [
  [5, 1, 'Recarga en vuelo', 'Mid-air Recharge', 'Recarga em voo'],
  [60, 2, 'Pararrayos', 'Lightning Rod', 'Para-raios', 50],
]);
feat('tech', 'quench_10', 'quench', 'life', 10, 2, 'chaos', 'Bombero orbital', 'Orbital Firefighter', 'Bombeiro orbital');

// ─── COLECCIÓN ───────────────────────────────────────────────────────────────────
feat('collect', 'cat_normal', 'cat_normal', 'life', 5000, 1, 'c_normal', 'Chatarrero', 'Scrapper', 'Sucateiro');
feat('collect', 'cat_satellite', 'cat_satellite', 'life', 4000, 2, 'c_satellite', 'Cementerio de satélites', 'Satellite Graveyard', 'Cemitério de satélites');
feat('collect', 'cat_military', 'cat_military', 'life', 1500, 2, 'c_military', 'Desarme orbital', 'Orbital Disarmament', 'Desarmamento orbital');
feat('collect', 'cat_special', 'cat_special', 'life', 500, 3, 'c_special', 'Tecnología rara', 'Rare Tech', 'Tecnologia rara');
feat('collect', 'cat_ancient', 'cat_ancient', 'life', 75, 3, 'c_ancient', 'Arqueólogo estelar', 'Star Archaeologist', 'Arqueólogo estelar');
feat('collect', 'cat_legendary', 'cat_legendary', 'life', 10, 4, 'c_legendary', 'Coleccionista de leyendas', 'Legend Collector', 'Colecionador de lendas');
feat('collect', 'legendFirst', 'cat_legendary', 'life', 1, 2, 'c_legendary', 'Hallazgo legendario', 'Legendary Find', 'Achado lendário');
feat('collect', 'legendAll', 'legendAll', 'life', 5, 4, 'c_legendary', 'Panteón legendario', 'Legendary Pantheon', 'Panteão lendário');
feat('collect', 'runCats', 'runCats', 'run', 6, 3, 'collection', 'Muestrario completo', 'Full Sample', 'Mostruário completo');
// rarezas (basura insólita): cuentan atrapadas o expulsadas
feat('collect', 'oddityFirst', 'oddityAll', 'life', 1, 1, 'collection', 'Hallazgo insólito', 'Odd Find', 'Achado insólito');
feat('collect', 'oddityAll', 'oddityAll', 'life', 5, 3, 'collection', 'Museo de rarezas', 'Museum of Oddities', 'Museu de raridades');
feat('collect', 'rHazards_10', 'rHazards', 'run', 60, 2, 'toxic', 'Zona de exclusión', 'Exclusion Zone', 'Zona de exclusão');
feat('collect', 'zeroSat', 'zeroSat', 'run', 1, 2, 'clean', 'Cristalino', 'Crystal Clear', 'Cristalino');
feat('modes', 'caosClean', 'huntClean', 'run', 1, 3, 'tangle', 'Terreno limpio', 'Clean Ground', 'Terreno limpo');

// ─── UNIDADES ────────────────────────────────────────────────────────────────────
series('units', 'units', 'life', 'unit', [
  [3, 1, 'Flota creciente', 'Growing Fleet', 'Frota crescente'],
  [6, 2, 'Escuadrón', 'Squadron', 'Esquadrão'],
  [10, 4, 'Almirante', 'Admiral', 'Almirante'],
]);
feat('units', 'allUnits', 'allUnits', 'life', 10, 3, 'unit', 'Piloto todoterreno', 'All-Rounder', 'Piloto versátil');
feat('units', 'allAbilities', 'allAbilities', 'life', 10, 4, 'ability', 'Arsenal completo', 'Full Arsenal', 'Arsenal completo');


// ─── META ────────────────────────────────────────────────────────────────────────
feat('feats', 'meta', 'meta', 'life', 0, 4, 'crown', 'Leyenda orbital', 'Orbital Legend', 'Lenda orbital');

export const ACHIEVEMENTS = L;
// La meta del logro final es completar todos los demás
L.find((a) => a.id === 'meta').goal = L.length - 1;
// Índice por medida: al cambiar una, solo se revisan sus logros
export const BY_STAT = {};
for (const a of L) (BY_STAT[a.stat] ??= []).push(a);
