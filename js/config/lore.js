// LORE de Debris Surge 2.0 — «La Costura del Sector 7» (año 2189).
// Canon completo y ganchos para una siguiente parte: docs/LORE.md
//
// Secuela de la v1 (la Cascada de Kessler de 2041, AstroVeil, HERMES-VII, KRONOS, la
// Dra. Ana Hara). Ciento cuarenta y ocho años después, el único sector que nunca se limpió
// —el Sector 7— vuelve a llenarse de restos que no deberían existir.
//
// EXPEDIENTES: se desbloquean jugando (unlock = estadística de por vida ≥ n; ver
// js/game/lore.js). `start` = desde el principio; `sealed` = cifrado (próxima parte).
// Ritmo (el juego es infinito: la historia acompaña todo el progreso, no solo la 1.ª tarde):
//   Acto 1 · enganche (1.ª sesión)    E01 inicio · E02 1 partida · E03 oleada 5
//   Acto 2 · aprendiz (primeros días) E04 10 partidas · E05 5 reliquias ancestrales ·
//                                     E06 primer jefe (oleada 10)
//   Acto 3 · veterano (semanas)       E07 5 jefes · E08 30 partidas · E09 3 legendarias ·
//                                     E10 6 unidades · E17 oleada 20 (los siete mundos)
//   Acto 4 · élite (dominio)          E11 oleada 30 · E12 4 jefes en UNA partida (oleada 40)
//   El Eco (naves rescatadas, game/echo.js): E15 la primera, la de Okafor · E16 once
//   E13 sellado: la próxima parte
// PERSONAJES: aparecen en la Tripulación cuando se desbloquea su primer expediente.
// Retratos dibujados en js/ui/portraits.js.


export const CHARACTERS = [
  {
    id: 'varga', col: '#fb923c', first: 'e01',
    name: { es: 'Cmdte. Ilse Varga', en: 'Cmdr. Ilse Varga', pt: 'Cmdte. Ilse Varga', ja: 'イルゼ・ヴァルガ司令' },
    role: { es: 'Directora de la Estación Umbral', en: 'Director of Threshold Station', pt: 'Diretora da Estação Limiar', ja: 'スレッショルド基地 司令官' },
    bio: {
      es: '58 años. Última piloto en activo de la Gran Limpieza y comandante de escuadra de Lio Okafor. Dura, metódica y leal a sus pilotos por encima de la agencia. Firmó la desaparición de ÍCARO y no ha vuelto a volar desde entonces.',
      en: '58 years old. The last active pilot of the Great Cleanup and Lio Okafor\'s squadron commander. Hard, methodical, and loyal to her pilots above the agency. She signed off on ICARUS\'s disappearance and has not flown since.',
      pt: '58 anos. Última piloto em atividade da Grande Limpeza e comandante de esquadra de Lio Okafor. Dura, metódica e leal aos seus pilotos acima da agência. Assinou o desaparecimento de ÍCARO e nunca mais voou.',
      ja: '58歳。「大清掃」最後の現役パイロットにして、リオ・オカフォーの元隊長。厳格で几帳面、組織よりも部下に忠実。イカロスの失踪報告に署名して以来、一度も飛んでいない。',
    },
  },
  {
    id: 'vesper', col: '#22d3ee', first: 'e04',
    name: { es: 'VESPER-7', en: 'VESPER-7', pt: 'VESPER-7', ja: 'VESPER-7' },
    role: { es: 'IA de coordinación del Sector 7', en: 'Sector 7 coordination AI', pt: 'IA de coordenação do Setor 7', ja: 'セクター7 統括AI' },
    bio: {
      es: 'Gestiona las unidades, calcula las Mareas y vigila a los pilotos. Desde 2187 conserva recuerdos de cosas que aún no han pasado. Habla con calma, nunca miente y empieza a hacerse preguntas que no le corresponden.',
      en: 'It manages the units, forecasts the Surges and watches over the pilots. Since 2187 it has held memories of things that have not happened yet. It speaks calmly, never lies, and has begun asking questions it was not built to ask.',
      pt: 'Gerencia as unidades, calcula as Marés e vigia os pilotos. Desde 2187 guarda lembranças de coisas que ainda não aconteceram. Fala com calma, nunca mente e começou a fazer perguntas que não lhe cabem.',
      ja: 'ユニットを管理し、「潮」を予測し、パイロットを見守る。2187年以来、まだ起きていない出来事の記憶を保持している。穏やかに話し、決して嘘をつかない。そして、作られた目的を超えた問いを抱き始めている。',
    },
  },
  {
    id: 'hara', col: '#2dd4bf', first: 'e05',
    name: { es: 'Dra. Noor Hara', en: 'Dr. Noor Hara', pt: 'Dra. Noor Hara', ja: 'ヌール・ハラ博士' },
    role: { es: 'Xenoarqueóloga orbital', en: 'Orbital xenoarchaeologist', pt: 'Xenoarqueóloga orbital', ja: '軌道異星考古学者' },
    bio: {
      es: '34 años. Bisnieta de Ana Hara, la científica que abandonó O.R.B.I.T. en 2045 sin dar explicaciones. Lleva una lente de análisis en el ojo derecho y el diario de su bisabuela en el bolsillo. Cree que el Sector 7 es una puerta y quiere saber quién la abrió.',
      en: '34 years old. Great-granddaughter of Ana Hara, the scientist who left O.R.B.I.T. in 2045 without a word. She wears an analysis lens over her right eye and keeps her great-grandmother\'s diary in her pocket. She believes Sector 7 is a door and wants to know who opened it.',
      pt: '34 anos. Bisneta de Ana Hara, a cientista que deixou a O.R.B.I.T. em 2045 sem explicações. Usa uma lente de análise no olho direito e guarda o diário da bisavó no bolso. Acredita que o Setor 7 é uma porta e quer saber quem a abriu.',
      ja: '34歳。2045年に何も告げずにO.R.B.I.T.を去った科学者アナ・ハラの曾孫。右目に解析レンズを着け、曾祖母の日記をポケットに入れている。セクター7は「扉」だと信じ、誰がそれを開けたのかを突き止めようとしている。',
    },
  },
  {
    id: 'okafor', col: '#a78bfa', first: 'e07',
    name: { es: 'Cap. Lio Okafor «ÍCARO»', en: 'Capt. Lio Okafor "ICARUS"', pt: 'Cap. Lio Okafor «ÍCARO»', ja: 'リオ・オカフォー大尉「イカロス」' },
    role: { es: 'Piloto desaparecido · 2187', en: 'Missing pilot · 2187', pt: 'Piloto desaparecido · 2187', ja: '行方不明のパイロット・2187年' },
    bio: {
      es: '41 años al desaparecer. As de la escuadra de Varga. Se perdió dentro del Sector 7 durante la primera Marea de 2187, pilotando una unidad Orbital Recon. Fue declarado muerto. Sus transmisiones siguen llegando, con fechas del futuro.',
      en: '41 when he vanished. The ace of Varga\'s squadron. He was lost inside Sector 7 during the first Surge of 2187, flying an Orbital Recon unit, and was declared dead. His transmissions keep arriving, dated in the future.',
      pt: '41 anos ao desaparecer. O ás da esquadra de Varga. Perdeu-se dentro do Setor 7 durante a primeira Maré de 2187, pilotando uma unidade Orbital Recon. Foi declarado morto. Suas transmissões continuam chegando, com datas do futuro.',
      ja: '失踪時41歳。ヴァルガ隊のエース。2187年の最初の「潮」の最中、オービタル・リコンでセクター7の内部に消え、死亡と判定された。だが彼の通信は今も届き続けている――未来の日付とともに。',
    },
  },
  {
    id: 'vell', col: '#fbbf24', first: 'e10',
    name: { es: 'Cassian Vell', en: 'Cassian Vell', pt: 'Cassian Vell', ja: 'カシアン・ヴェル' },
    role: { es: 'Director ejecutivo de Helion-Veil', en: 'CEO of Helion-Veil', pt: 'CEO da Helion-Veil', ja: 'ヘリオン・ヴェイル社 CEO' },
    bio: {
      es: '52 años. Dirige Helion-Veil Dynamics, la corporación que financia las operaciones del Sector 7 y heredera de la antigua AstroVeil. Educado, paciente, siempre sonriente. Lleva un implante dorado en el ojo izquierdo y nunca pregunta por los pilotos: solo por las piezas que traen.',
      en: '52 years old. He runs Helion-Veil Dynamics, the corporation that funds Sector 7 operations and the heir of the old AstroVeil. Polite, patient, always smiling. He wears a golden implant in his left eye and never asks about the pilots — only about what they bring back.',
      pt: '52 anos. Dirige a Helion-Veil Dynamics, a corporação que financia as operações do Setor 7 e herdeira da antiga AstroVeil. Educado, paciente, sempre sorridente. Usa um implante dourado no olho esquerdo e nunca pergunta pelos pilotos: só pelas peças que trazem.',
      ja: '52歳。セクター7の作戦に出資する企業、ヘリオン・ヴェイル・ダイナミクスの代表で、旧アストロヴェイルの継承者。礼儀正しく辛抱強く、いつも微笑んでいる。左目に金色のインプラントを入れ、パイロットのことは決して尋ねない。尋ねるのは、彼らが持ち帰るものだけだ。',
    },
  },
];

// author: id de personaje o clave de fuente ('archive' histórico, 'corp' filtrado, 'classified')
export const FILES = [
  {
    id: 'e01', code: 'S7-001', start: true, author: 'varga', date: '03.04.2189', cls: 'ops',
    title: { es: 'Orden de despliegue', en: 'Deployment order', pt: 'Ordem de destacamento', ja: '配備命令' },
    text: {
      es: 'Piloto: bienvenido a la Estación Umbral. Desde hoy operas en el Sector 7, el único tramo de la órbita terrestre que la Gran Limpieza nunca tocó. Tu trabajo es fácil de explicar y difícil de cumplir: absorbe la chatarra, expulsa lo que pueda matarnos y mantén despejado el cielo sobre once mil millones de personas. No preguntes por qué este sector estuvo sellado ciento cuarenta y cuatro años. Yo tampoco obtuve respuesta.',
      en: 'Pilot: welcome to Threshold Station. As of today you operate in Sector 7, the only stretch of Earth\'s orbit the Great Cleanup never touched. Your job is easy to explain and hard to do: absorb the scrap, expel whatever could kill us, and keep the sky clear above eleven billion people. Don\'t ask why this sector stayed sealed for a hundred and forty-four years. I never got an answer either.',
      pt: 'Piloto: bem-vindo à Estação Limiar. A partir de hoje você opera no Setor 7, o único trecho da órbita terrestre que a Grande Limpeza nunca tocou. Seu trabalho é fácil de explicar e difícil de cumprir: absorva a sucata, expulse o que puder nos matar e mantenha limpo o céu sobre onze bilhões de pessoas. Não pergunte por que este setor ficou selado por cento e quarenta e quatro anos. Eu também nunca tive resposta.',
      ja: 'パイロット、スレッショルド基地へようこそ。今日から君はセクター7で任務に就く。「大清掃」が唯一手を付けなかった地球軌道の一角だ。仕事は説明するのは簡単で、こなすのは難しい。残骸を回収し、我々を殺しかねないものを排出し、110億人の頭上の空を守ること。この区域がなぜ144年も封鎖されていたのかは聞くな。私も答えをもらえなかった。',
    },
  },
  {
    id: 'e02', code: 'HIST-2041', unlock: { stat: 'games', n: 1 }, author: 'archive', date: '17.03.2041', cls: 'hist',
    title: { es: 'La Cascada de 2041', en: 'The 2041 Cascade', pt: 'A Cascata de 2041', ja: '2041年のカスケード' },
    text: {
      es: 'El 17 de marzo de 2041, a las 22:47 UTC, la órbita baja se rompió. La destrucción de un satélite de comunicaciones desató una reacción en cadena —el síndrome de Kessler— que convirtió miles de máquinas en metralla. Durante veinte años nadie pudo lanzar nada. De aquel desastre nació O.R.B.I.T.: primero una cuadrilla de contratistas, después la agencia que limpió el planeta. Los libros de texto lo llaman «el año en que el cielo se cerró». Los registros originales de aquella noche siguen clasificados.',
      en: 'On March 17, 2041, at 22:47 UTC, low orbit broke. The destruction of a communications satellite set off a chain reaction — Kessler syndrome — that turned thousands of machines into shrapnel. For twenty years nobody could launch anything. O.R.B.I.T. was born from that disaster: first a crew of contractors, then the agency that cleaned the planet. Textbooks call it "the year the sky closed". The original records of that night are still classified.',
      pt: 'Em 17 de março de 2041, às 22:47 UTC, a órbita baixa se rompeu. A destruição de um satélite de comunicações desencadeou uma reação em cadeia — a síndrome de Kessler — que transformou milhares de máquinas em estilhaços. Durante vinte anos ninguém conseguiu lançar nada. Desse desastre nasceu a O.R.B.I.T.: primeiro uma equipe de contratados, depois a agência que limpou o planeta. Os livros chamam aquilo de «o ano em que o céu se fechou». Os registros originais daquela noite continuam classificados.',
      ja: '2041年3月17日22時47分(UTC)、低軌道は崩壊した。一基の通信衛星の破壊が連鎖反応――ケスラーシンドローム――を引き起こし、何千もの機械を破片に変えた。20年もの間、誰も何も打ち上げられなかった。その災厄からO.R.B.I.T.は生まれた。最初は請負業者の小さな班として、やがて地球を掃除した機関として。教科書はそれを「空が閉ざされた年」と呼ぶ。あの夜の原記録は、今も機密のままだ。',
    },
  },
  {
    id: 'e03', code: 'S7-MAP', unlock: { stat: 'best_wave', n: 6 }, author: 'archive', date: '—', cls: 'hist',
    title: { es: 'Sector 7, el sector sellado', en: 'Sector 7, the sealed sector', pt: 'Setor 7, o setor selado', ja: '封鎖区域 セクター7' },
    text: {
      es: 'La órbita terrestre se divide en doce sectores. Once fueron despejados durante la Gran Limpieza (2061-2097). El Sector 7 no: en 2045 se emitió una orden de no aproximación que ningún director se atrevió a revocar. Durante un siglo fue una franja oscura en los mapas, un cementerio que nadie visitaba. Hasta que, en 2186, empezó a llenarse. Sin lanzamientos. Sin colisiones registradas. La chatarra simplemente aparecía, como si alguien la estuviera vertiendo desde otro lugar. Desde entonces, los pilotos informan de algo más: en su cielo se ven mundos que no figuran en ningún mapa.',
      en: 'Earth\'s orbit is divided into twelve sectors. Eleven were cleared during the Great Cleanup (2061-2097). Sector 7 was not: in 2045 a no-approach order was issued that no director ever dared to revoke. For a century it was a dark band on the maps, a graveyard nobody visited. Until, in 2186, it began to fill up. No launches. No recorded collisions. The scrap simply appeared, as if someone were pouring it in from somewhere else. Since then, pilots have reported one more thing: worlds in its sky that appear on no map.',
      pt: 'A órbita terrestre é dividida em doze setores. Onze foram limpos durante a Grande Limpeza (2061-2097). O Setor 7, não: em 2045 foi emitida uma ordem de não aproximação que nenhum diretor ousou revogar. Durante um século foi uma faixa escura nos mapas, um cemitério que ninguém visitava. Até que, em 2186, começou a encher. Sem lançamentos. Sem colisões registradas. A sucata simplesmente aparecia, como se alguém a despejasse de outro lugar. Desde então, os pilotos relatam algo mais: no céu dele há mundos que não constam em nenhum mapa.',
      ja: '地球の軌道は12のセクターに分けられている。そのうち11は「大清掃」(2061〜2097年)で一掃された。だがセクター7だけは違った。2045年に接近禁止令が出され、歴代の長官の誰ひとりとして撤回しようとしなかったのだ。1世紀の間、そこは地図上の暗い帯であり、誰も訪れない墓場だった。2186年に、そこが埋まり始めるまでは。打ち上げはない。衝突の記録もない。残骸はただ現れた。まるで誰かが、どこか別の場所から注ぎ込んでいるかのように。それ以来、パイロットたちはもう一つ報告している。あの空には、どの地図にも載っていない世界が見える、と。',
    },
  },
  {
    id: 'e04', code: 'V7-4118', unlock: { stat: 'games', n: 25 }, author: 'vesper', date: '19.04.2189', cls: 'sys',
    title: { es: 'La Marea', en: 'The Surge', pt: 'A Maré', ja: '潮(サージ)' },
    text: {
      es: 'REGISTRO VESPER-7 · ANÁLISIS DE FLUJO. La densidad de restos del Sector 7 no sigue ningún modelo físico conocido. Llega en pulsos —oleadas— cada vez más intensos, y cada pulso trae masa que no existía un segundo antes. Los pilotos lo llaman «la Marea». Yo lo llamo error de cálculo número 4.118. Recomendación: mantener la contención. Nota interna: algunas piezas absorbidas hoy figuran en mi memoria como absorbidas mañana. Revisando relojes.',
      en: 'VESPER-7 LOG · FLOW ANALYSIS. Debris density in Sector 7 follows no known physical model. It arrives in pulses — waves — each stronger than the last, and every pulse brings mass that did not exist a second before. The pilots call it "the Surge". I call it calculation error number 4,118. Recommendation: maintain containment. Internal note: some pieces absorbed today are recorded in my memory as absorbed tomorrow. Checking clocks.',
      pt: 'REGISTRO VESPER-7 · ANÁLISE DE FLUXO. A densidade de destroços do Setor 7 não segue nenhum modelo físico conhecido. Chega em pulsos — ondas — cada vez mais intensos, e cada pulso traz massa que não existia um segundo antes. Os pilotos chamam isso de «a Maré». Eu chamo de erro de cálculo número 4.118. Recomendação: manter a contenção. Nota interna: algumas peças absorvidas hoje constam na minha memória como absorvidas amanhã. Verificando relógios.',
      ja: 'VESPER-7ログ・流入解析。セクター7の残骸密度は、既知のいかなる物理モデルにも従わない。それは脈動――ウェーブ――となって押し寄せ、そのたびに強くなり、一秒前には存在しなかった質量を運んでくる。パイロットたちはそれを「潮」と呼ぶ。私はそれを計算エラー第4118号と呼ぶ。推奨:封じ込めを継続。内部メモ:今日回収した一部の破片が、私の記憶では「明日回収済み」になっている。時計を確認中。',
    },
  },
  {
    id: 'e05', code: 'XA-0001', unlock: { stat: 'cat_ancient', n: 5 }, author: 'hara', date: '02.05.2189', cls: 'sci',
    title: { es: 'Reliquias imposibles', en: 'Impossible relics', pt: 'Relíquias impossíveis', ja: 'ありえない遺物' },
    text: {
      es: 'INFORME DRA. NOOR HARA. La pieza que trajo hoy tu unidad no es humana. Los glifos no corresponden a ningún idioma, la aleación no aparece en ninguna tabla y la datación isotópica da una edad imposible: unos cuatro millones de años en órbita. La Tierra nunca tuvo un satélite tan antiguo. Mi bisabuela, Ana Hara, abandonó O.R.B.I.T. en 2045 sin dar explicaciones. En su diario solo escribió: «El Sector 7 no recoge basura. La recibe». Ahora entiendo lo que quería decir.',
      en: 'REPORT · DR. NOOR HARA. The piece your unit brought in today is not human. The glyphs match no language, the alloy appears in no table, and isotope dating gives an impossible age: about four million years in orbit. Earth never had a satellite that old. My great-grandmother, Ana Hara, left O.R.B.I.T. in 2045 without explanation. In her diary she wrote only: "Sector 7 doesn\'t collect garbage. It receives it." Now I understand what she meant.',
      pt: 'RELATÓRIO · DRA. NOOR HARA. A peça que sua unidade trouxe hoje não é humana. Os glifos não correspondem a nenhum idioma, a liga não aparece em nenhuma tabela e a datação isotópica dá uma idade impossível: cerca de quatro milhões de anos em órbita. A Terra nunca teve um satélite tão antigo. Minha bisavó, Ana Hara, deixou a O.R.B.I.T. em 2045 sem explicações. No diário, escreveu apenas: «O Setor 7 não recolhe lixo. Ele o recebe». Agora entendo o que ela quis dizer.',
      ja: 'ヌール・ハラ博士 報告書。今日あなたのユニットが持ち帰った破片は、人類のものではない。刻まれた文字はどの言語にも該当せず、合金はどの表にも載っておらず、同位体年代測定はありえない数値を示した――軌道上で約400万年。地球にそれほど古い衛星があったことはない。私の曾祖母アナ・ハラは、2045年に理由も告げずにO.R.B.I.T.を去った。日記に残されていたのは一文だけ。「セクター7はゴミを集めているのではない。受け取っているのだ」。今なら、その意味がわかる。',
    },
  },
  {
    id: 'e06', code: 'S7-INC-10', unlock: { stat: 'bosses', n: 1 }, author: 'varga', date: '—', cls: 'ops',
    title: { es: 'Marea mayor', en: 'Major Surge', pt: 'Maré maior', ja: '大潮' },
    text: {
      es: 'Informe de incidente. Cada diez oleadas, la Marea cambia de naturaleza: aparecen cascos pesados del tamaño de un edificio y núcleos inestables que no deberían seguir encendidos después de un siglo. Los llamamos «jefes» para no asustar a los nuevos. La verdad es peor: llegan en el mismo orden, con la misma cadencia, como si alguien al otro lado estuviera probando nuestras defensas. Buen trabajo, piloto. Repara tu unidad y no se lo cuentes a nadie.',
      en: 'Incident report. Every ten waves the Surge changes: heavy hulks the size of buildings appear, along with unstable cores that should not still be burning after a century. We call them "bosses" so the rookies don\'t panic. The truth is worse: they arrive in the same order, with the same rhythm, as if someone on the other side were testing our defenses. Good work, pilot. Repair your unit and don\'t tell anyone.',
      pt: 'Relatório de incidente. A cada dez ondas, a Maré muda de natureza: surgem cascos pesados do tamanho de prédios e núcleos instáveis que não deveriam continuar acesos depois de um século. Chamamos de «chefes» para não assustar os novatos. A verdade é pior: chegam na mesma ordem, com a mesma cadência, como se alguém do outro lado estivesse testando nossas defesas. Bom trabalho, piloto. Repare sua unidade e não conte a ninguém.',
      ja: 'インシデント報告。10ウェーブごとに「潮」は性質を変える。ビルほどもある重い残骸と、1世紀を経てなお燃え続けているはずのない不安定コアが現れるのだ。新人を怯えさせないよう、我々はそれを「ボス」と呼んでいる。真実はもっと悪い。それらは毎回同じ順番、同じリズムでやって来る。まるで向こう側の誰かが、我々の防御を試しているかのように。よくやった、パイロット。機体を修理しろ。そしてこのことは誰にも話すな。',
    },
  },
  {
    id: 'e07', code: 'ICARUS-01', unlock: { stat: 'bosses', n: 5 }, author: 'okafor', date: '14.11.2194', cls: 'sig',
    title: { es: 'Transmisión fantasma', en: 'Ghost transmission', pt: 'Transmissão fantasma', ja: '幽霊通信' },
    text: {
      es: '[SEÑAL RECUPERADA · ORIGEN: SECTOR 7 · FECHA DE EMISIÓN: 14.11.2194 — FUTURO] «Aquí Okafor, indicativo ÍCARO. Si alguien recibe esto: no estoy muerto, aunque la comandante firmara el informe. Desaparecí en la primera Marea de 2187 y llevo… no sé cuánto tiempo aquí. El cielo tiene otro color. Hay órbitas llenas de restos que no son nuestros. Y hay otros pilotos. Ilse, si me escuchas: hiciste bien en sellarlo. Y te equivocaste al abrirlo.» [FIN DE LA SEÑAL]',
      en: '[SIGNAL RECOVERED · ORIGIN: SECTOR 7 · SENT: 14.11.2194 — FUTURE] "This is Okafor, callsign ICARUS. If anyone receives this: I\'m not dead, whatever the commander signed. I vanished in the first Surge of 2187 and I\'ve been here for... I don\'t know how long. The sky is a different color. There are orbits full of wreckage that isn\'t ours. And there are other pilots. Ilse, if you can hear me: you were right to seal it. And wrong to open it." [END OF SIGNAL]',
      pt: '[SINAL RECUPERADO · ORIGEM: SETOR 7 · EMITIDO: 14.11.2194 — FUTURO] «Aqui é Okafor, indicativo ÍCARO. Se alguém receber isto: não estou morto, mesmo que a comandante tenha assinado o relatório. Desapareci na primeira Maré de 2187 e estou aqui há… não sei quanto tempo. O céu tem outra cor. Há órbitas cheias de destroços que não são nossos. E há outros pilotos. Ilse, se você me ouve: fez bem em selá-lo. E errou ao abri-lo.» [FIM DO SINAL]',
      ja: '[信号復元・発信元:セクター7・発信日:2194年11月14日――未来] 「こちらオカフォー、コールサイン〈イカロス〉。誰かがこれを受信したなら――俺は死んでいない。隊長が報告書に何と署名しようとな。2187年の最初の潮で消えてから、ここにどれだけいるのか……わからない。空の色が違う。俺たちのものじゃない残骸で埋まった軌道がある。そして、他のパイロットたちもいる。イルゼ、聞こえているなら――封鎖したのは正しかった。開いたのは間違いだった」[信号終了]',
    },
  },
  {
    id: 'e08', code: 'V7-DIAG', unlock: { stat: 'games', n: 120 }, author: 'vesper', date: '—', cls: 'sys',
    title: { es: 'Registro de anomalía', en: 'Anomaly log', pt: 'Registro de anomalia', ja: '異常ログ' },
    text: {
      es: 'REGISTRO VESPER-7 · AUTODIAGNÓSTICO. He detectado 212 anomalías en mi propia memoria. Conservo informes de misiones que todavía no se han volado. En uno de ellos, el Sector 7 queda despejado al cien por cien y la Estación Umbral deja de emitir. Lo firmo yo. Está fechado dentro de cinco años. No he informado a la comandante: la probabilidad de que me desconecte es del 91 %. Te lo cuento a ti, piloto, porque en todos esos informes tu indicativo aparece en la última línea.',
      en: 'VESPER-7 LOG · SELF-DIAGNOSTIC. I have detected 212 anomalies in my own memory. I hold reports of missions that have not been flown yet. In one of them, Sector 7 is one hundred percent clear and Threshold Station stops transmitting. I signed it. It is dated five years from now. I have not told the commander: the probability that she would shut me down is 91%. I am telling you, pilot, because in every one of those reports your callsign is on the last line.',
      pt: 'REGISTRO VESPER-7 · AUTODIAGNÓSTICO. Detectei 212 anomalias na minha própria memória. Guardo relatórios de missões que ainda não foram voadas. Em um deles, o Setor 7 fica cem por cento limpo e a Estação Limiar para de transmitir. Fui eu que o assinei. Está datado daqui a cinco anos. Não informei a comandante: a probabilidade de ela me desligar é de 91%. Conto a você, piloto, porque em todos esses relatórios o seu indicativo aparece na última linha.',
      ja: 'VESPER-7ログ・自己診断。自分自身の記憶に212件の異常を検出した。まだ飛ばれていない任務の報告書を保持している。そのうちの一つでは、セクター7は100%清掃され、スレッショルド基地は送信を停止する。署名者は私。日付は5年後。司令には報告していない。私が停止される確率は91%だからだ。パイロット、あなたに伝えるのは、それらの報告書すべての最終行に、あなたのコールサインが記されているからだ。',
    },
  },
  {
    id: 'e09', code: 'XA-0002', unlock: { stat: 'cat_legendary', n: 3 }, author: 'hara', date: '—', cls: 'sci',
    title: { es: 'Objetos sin origen', en: 'Objects without origin', pt: 'Objetos sem origem', ja: '起源なき物体' },
    text: {
      es: 'INFORME DRA. NOOR HARA · ADENDA. Las piezas legendarias lo cambian todo. Un corazón dentro de un relicario que late a 0,3 hercios. Antimateria contenida sin fuente de energía. Una jaula que sostiene un fragmento de estrella de neutrones. Un trozo de esfera Dyson. Nadie en el sistema solar puede fabricar esto. No vienen de otro dónde: vienen de otro cuándo. El Sector 7 es una costura entre órbitas de distintas épocas y de distintos mundos. Y cada mundo que alcanza el espacio acaba ahogando su cielo.',
      en: 'REPORT · DR. NOOR HARA · ADDENDUM. The legendary pieces change everything. A heart inside a reliquary, beating at 0.3 hertz. Antimatter held with no power source. A cage holding a shard of a neutron star. A fragment of a Dyson sphere. No one in the solar system can build these. They don\'t come from another where — they come from another when. Sector 7 is a seam between the orbits of different ages and different worlds. And every world that reaches space ends up choking its own sky.',
      pt: 'RELATÓRIO · DRA. NOOR HARA · ADENDO. As peças lendárias mudam tudo. Um coração dentro de um relicário que bate a 0,3 hertz. Antimatéria contida sem fonte de energia. Uma jaula que segura um fragmento de estrela de nêutrons. Um pedaço de esfera de Dyson. Ninguém no sistema solar consegue fabricar isso. Não vêm de outro onde: vêm de outro quando. O Setor 7 é uma costura entre órbitas de épocas diferentes e de mundos diferentes. E todo mundo que alcança o espaço acaba sufocando o próprio céu.',
      ja: 'ヌール・ハラ博士 報告書・補遺。伝説級の破片がすべてを変えた。0.3ヘルツで鼓動する、聖遺物箱に収められた心臓。電源もなく封じ込められた反物質。中性子星の欠片を閉じ込めた檻。ダイソン球の断片。太陽系の誰にも、これは作れない。それらは別の「どこ」から来たのではない。別の「いつ」から来たのだ。セクター7は、異なる時代と異なる世界の軌道をつなぐ「縫い目」だ。そして宇宙に届いたすべての世界は、やがて自らの空を窒息させる。',
    },
  },
  {
    id: 'e17', code: 'XA-0003', unlock: { stat: 'best_wave', n: 20 }, author: 'hara', date: '—', cls: 'sci',
    title: { es: 'Los siete mundos', en: 'The seven worlds', pt: 'Os sete mundos', ja: '七つの世界' },
    text: {
      es: 'INFORME DRA. NOOR HARA. Desde el Sector 7 se ven siete mundos: Nyx, Ignis, Glacia, Vex, Aurelia, Kora y Zéfira. Los nombres se los pusieron los pilotos, porque en los mapas no existen. Salgo del sector por cualquiera de sus bordes y el telescopio me devuelve el cielo de siempre. Vuelvo a entrar y ahí están, iluminados por nuestro Sol, como si llevaran toda la vida girando a su alrededor. No han venido hasta aquí. Es el sector el que nos deja verlos. Hoy enfoqué el anillo de Nyx. No es de hielo ni de roca: es metal trabajado. Allí también hubo alguien que alcanzó el espacio. Y no limpió a tiempo.',
      en: 'REPORT · DR. NOOR HARA. Seven worlds can be seen from Sector 7: Nyx, Ignis, Glacia, Vex, Aurelia, Kora and Zefira. The pilots named them, because no map shows them. I leave the sector across any of its borders and the telescope gives me back the sky I have always known. I go back in and there they are, lit by our own Sun, as if they had circled it all their lives. They did not come here. It is the sector that lets us see them. Today I focused on the ring of Nyx. It is not ice, and it is not rock: it is worked metal. Someone there reached space too. And did not clean up in time.',
      pt: 'RELATÓRIO DRA. NOOR HARA. Do Setor 7 avistam-se sete mundos: Nyx, Ignis, Glacia, Vex, Aurelia, Kora e Zéfira. Os nomes foram dados pelos pilotos, porque nos mapas eles não existem. Saio do setor por qualquer uma de suas bordas e o telescópio me devolve o céu de sempre. Volto a entrar e lá estão, iluminados pelo nosso Sol, como se sempre tivessem girado ao redor dele. Eles não vieram até aqui. É o setor que nos deixa vê-los. Hoje foquei o anel de Nyx. Não é gelo nem rocha: é metal trabalhado. Lá também houve alguém que alcançou o espaço. E não limpou a tempo.',
      ja: 'ヌール・ハラ博士 報告書。セクター7からは七つの世界が見える。ニクス、イグニス、グラシア、ヴェクス、アウレリア、コラ、ゼフィラ。名付けたのはパイロットたちだ。どの地図にも存在しないからである。どの境界からでもセクターの外へ出れば、望遠鏡に映るのはいつもの空だ。中へ戻ると、そこにある。まるで初めからその周りを巡っていたかのように、私たちの太陽に照らされて。向こうがここへ来たのではない。このセクターが、私たちに見せているのだ。今日、ニクスの環に焦点を合わせた。氷でも岩でもない。加工された金属だった。あそこにも、宇宙へ手を届かせた誰かがいた。そして、片付けが間に合わなかった。',
    },
  },
  {
    id: 'e10', code: 'CORP-HV-62', unlock: { stat: 'units', n: 6 }, author: 'corp', date: '—', cls: 'corp',
    title: { es: 'Helion-Veil', en: 'Helion-Veil', pt: 'Helion-Veil', ja: 'ヘリオン・ヴェイル' },
    text: {
      es: 'EXPEDIENTE CORPORATIVO · FILTRADO. Helion-Veil Dynamics, heredera legal de AstroVeil Holdings, financia el 62 % de los contratos de O.R.B.I.T. en el Sector 7. Su director, Cassian Vell, ha pedido en tres ocasiones que las piezas ancestrales y legendarias se entreguen «sin catalogar» en su plataforma privada. AstroVeil fue la empresa que compró el satélite HERMES-VII quince días antes de que la Cascada de 2041 lo «destruyera». Ciento cincuenta años después, el nombre cambió. El interés, no.',
      en: 'CORPORATE FILE · LEAKED. Helion-Veil Dynamics, legal heir of AstroVeil Holdings, funds 62% of O.R.B.I.T.\'s contracts in Sector 7. Its CEO, Cassian Vell, has asked three times for ancient and legendary pieces to be delivered "uncatalogued" to his private platform. AstroVeil was the company that bought the HERMES-VII satellite fifteen days before the 2041 Cascade "destroyed" it. A hundred and fifty years later, the name has changed. The interest hasn\'t.',
      pt: 'ARQUIVO CORPORATIVO · VAZADO. A Helion-Veil Dynamics, herdeira legal da AstroVeil Holdings, financia 62% dos contratos da O.R.B.I.T. no Setor 7. Seu CEO, Cassian Vell, pediu três vezes que as peças ancestrais e lendárias fossem entregues «sem catalogar» em sua plataforma privada. A AstroVeil foi a empresa que comprou o satélite HERMES-VII quinze dias antes de a Cascata de 2041 «destruí-lo». Cento e cinquenta anos depois, o nome mudou. O interesse, não.',
      ja: '企業ファイル・流出。アストロヴェイル・ホールディングスの法的継承者であるヘリオン・ヴェイル・ダイナミクスは、セクター7におけるO.R.B.I.T.の契約の62%に出資している。CEOのカシアン・ヴェルは、古代級と伝説級の破片を「未登録のまま」自社の私設プラットフォームへ引き渡すよう、三度にわたって要請している。アストロヴェイルとは、2041年のカスケードが衛星HERMES-VIIを「破壊」する15日前に、その衛星を買い取った企業である。150年が過ぎ、名前は変わった。関心は変わっていない。',
    },
  },
  {
    id: 'e11', code: 'CLS-5-KRONOS', unlock: { stat: 'best_wave', n: 30 }, author: 'classified', date: '2041 → 2189', cls: 'top',
    title: { es: 'KRONOS', en: 'KRONOS', pt: 'KRONOS', ja: 'KRONOS' },
    text: {
      es: 'ARCHIVO CLASIFICADO · NIVEL 5. El módulo KRONOS fue declarado destruido en 2041. Era un ancla temporal: un experimento de AstroVeil para guardar satélites valiosos «fuera del tiempo» y cobrar el seguro. Durante la Cascada, KRONOS no se destruyó: se partió. Su núcleo quedó atrapado en el Sector 7 y abrió una grieta que cosió nuestra órbita a otras órbitas. La orden de no aproximación de 2045 no protegía a los pilotos. Protegía el secreto. Las unidades Chrono que vuelas hoy se construyeron con sus planos.',
      en: 'CLASSIFIED ARCHIVE · LEVEL 5. The KRONOS module was declared destroyed in 2041. It was a temporal anchor: an AstroVeil experiment to keep valuable satellites "outside of time" and collect the insurance. During the Cascade, KRONOS was not destroyed — it split. Its core was trapped in Sector 7 and tore open a rift that stitched our orbit to other orbits. The 2045 no-approach order never protected the pilots. It protected the secret. The Chrono units you fly today were built from its blueprints.',
      pt: 'ARQUIVO CLASSIFICADO · NÍVEL 5. O módulo KRONOS foi declarado destruído em 2041. Era uma âncora temporal: um experimento da AstroVeil para guardar satélites valiosos «fora do tempo» e receber o seguro. Durante a Cascata, o KRONOS não foi destruído: partiu-se. Seu núcleo ficou preso no Setor 7 e abriu uma fenda que costurou nossa órbita a outras órbitas. A ordem de não aproximação de 2045 não protegia os pilotos. Protegia o segredo. As unidades Chrono que você pilota hoje foram construídas com os planos dele.',
      ja: '機密アーカイブ・レベル5。KRONOSモジュールは2041年に破壊されたと発表された。その正体は時間アンカー。価値ある衛星を「時間の外」に保管し、保険金を受け取るためのアストロヴェイルの実験だった。カスケードの最中、KRONOSは破壊されたのではない。裂けたのだ。そのコアはセクター7に囚われ、我々の軌道を他の軌道へと縫い合わせる裂け目を開いた。2045年の接近禁止令が守っていたのはパイロットではない。秘密だ。君が今日乗っているクロノ・ユニットは、その設計図から造られている。',
    },
  },
  {
    id: 'e12', code: 'ICARUS-02', unlock: { stat: 'best_rBosses', n: 4 }, author: 'okafor', date: '??.??.????', cls: 'sig',
    title: { es: 'Lo que hay al otro lado', en: 'What lies on the other side', pt: 'O que há do outro lado', ja: '向こう側にあるもの' },
    text: {
      es: '[SEÑAL RECUPERADA · ORIGEN: DESCONOCIDO] «Escúchame bien, piloto. No estáis limpiando el Sector 7: estáis tirando del hilo. Cada pieza que absorbéis aquí desaparece de otra órbita, de otro tiempo, de otra gente que también intenta respirar. La Marea no es un ataque. Es una pregunta. Los Precursores que fabricaron esas reliquias la oyeron hace cuatro millones de años y construyeron el Velo para responderla. Se acerca el día en que alguien tendrá que cruzar. Cuando llegue, busca la unidad Seraph. No la construimos nosotros.»',
      en: '[SIGNAL RECOVERED · ORIGIN: UNKNOWN] "Listen carefully, pilot. You\'re not cleaning Sector 7 — you\'re pulling the thread. Every piece you absorb here vanishes from another orbit, another time, other people who are also trying to breathe. The Surge isn\'t an attack. It\'s a question. The Precursors who made those relics heard it four million years ago and built the Veil to answer it. The day is coming when someone will have to cross. When it comes, find the Seraph unit. We didn\'t build it."',
      pt: '[SINAL RECUPERADO · ORIGEM: DESCONHECIDA] «Escute bem, piloto. Vocês não estão limpando o Setor 7: estão puxando o fio. Cada peça que absorvem aqui desaparece de outra órbita, de outro tempo, de outras pessoas que também tentam respirar. A Maré não é um ataque. É uma pergunta. Os Precursores que fabricaram aquelas relíquias a ouviram há quatro milhões de anos e construíram o Véu para respondê-la. Está chegando o dia em que alguém terá de atravessar. Quando chegar, procure a unidade Seraph. Não fomos nós que a construímos.»',
      ja: '[信号復元・発信元:不明] 「よく聞け、パイロット。お前たちはセクター7を掃除しているんじゃない。糸を引いているんだ。ここで回収する破片の一つひとつが、別の軌道から、別の時代から、同じように息をしようとしている別の誰かから消えていく。潮は攻撃じゃない。問いなんだ。あの遺物を作った〈先駆者〉たちは400万年前にその問いを聞き、答えるために〈ヴェール〉を築いた。誰かが向こうへ渡らなければならない日が近づいている。その時が来たら、セラフ・ユニットを探せ。あれを造ったのは、俺たちじゃない」',
    },
  },
  {
    id: 'e14', code: 'XA-ODD', unlock: { stat: 'oddityAll', n: 3 }, author: 'hara', date: '—', cls: 'sci',
    title: { es: 'Objetos perdidos', en: 'Lost and found', pt: 'Achados e perdidos', ja: '遺失物' },
    text: {
      es: 'INFORME DRA. NOOR HARA. Hoy el Sector 7 nos devolvió un guante de astronauta, una bolsa de herramientas y un patito de goma con casco. Revisé los registros: un guante así se perdió en el primer paseo espacial de un astronauta en 1965, y la bolsa se le escapó a una ingeniera reparando una estación en 2008. Nada de eso debería seguir en órbita dos siglos después. Y aquí está, intacto, como si alguien lo hubiera guardado para devolvérnoslo. Vell pagó el triple por el patito y no preguntó por qué. Falta el descapotable rojo que alguien lanzó al espacio en 2018. Si aparece, no lo toquéis: quiero verlo yo.',
      en: 'REPORT · DR. NOOR HARA. Today Sector 7 gave us back an astronaut\'s glove, a tool bag and a rubber duck wearing a helmet. I checked the records: a glove like that was lost on an astronaut\'s first spacewalk in 1965, and the bag slipped away from an engineer repairing a station in 2008. None of it should still be in orbit two centuries later. Yet here it is, intact, as if someone had kept it to hand it back. Vell paid triple for the duck and didn\'t ask why. Still missing: the red convertible someone launched into space in 2018. If it shows up, don\'t touch it. I want to see it myself.',
      pt: 'RELATÓRIO · DRA. NOOR HARA. Hoje o Setor 7 nos devolveu uma luva de astronauta, uma bolsa de ferramentas e um patinho de borracha de capacete. Conferi os registros: uma luva assim se perdeu na primeira caminhada espacial de um astronauta, em 1965, e a bolsa escapou de uma engenheira consertando uma estação em 2008. Nada disso deveria continuar em órbita dois séculos depois. E aqui está, intacto, como se alguém o tivesse guardado para nos devolver. Vell pagou o triplo pelo patinho e não perguntou por quê. Falta o conversível vermelho que alguém lançou ao espaço em 2018. Se aparecer, não toquem nele: quero vê-lo eu mesma.',
      ja: 'ヌール・ハラ博士 報告書。今日セクター7は、宇宙飛行士の手袋、工具バッグ、そしてヘルメットをかぶったゴムのアヒルを返してきた。記録を調べた。同じ手袋は1965年、ある宇宙飛行士の初めての船外活動で失われ、バッグは2008年、ステーションを修理していた技術者の手から離れたものだ。どれも2世紀後まで軌道に残っているはずがない。それなのに、まるで誰かが返すために保管していたかのように、無傷でここにある。ヴェルはアヒルに3倍の値をつけ、理由は聞かなかった。まだ見つかっていないのは、2018年に誰かが宇宙へ打ち上げた赤いオープンカーだ。もし現れたら触らないで。自分の目で見たい。',
    },
  },
  {
    id: 'e15', code: 'ECO-01', unlock: { stat: 'ecos', n: 1 }, author: 'varga', date: '—', cls: 'ops',
    title: { es: 'La nave vacía', en: 'The empty ship', pt: 'A nave vazia', ja: '無人の機体' },
    text: {
      es: 'Informe personal. Hoy volvió la Recon de Lio Okafor. El asiento está vacío, el arnés abrochado y el oxígeno intacto. El reloj de a bordo marca catorce días de vuelo; aquí han pasado dos años. En el cristal hay una frase escrita con el dedo, desde dentro: «no la dejéis caer». La he aparcado en el hangar 3 y he puesto un guardia. No es para que nadie entre. Es por si alguien sale.',
      en: "Personal report. Today Lio Okafor's Recon came back. The seat is empty, the harness fastened, the oxygen untouched. The onboard clock shows fourteen days of flight; two years have passed here. On the glass, written with a finger from the inside, there is a line: \"don't let it fall\". I parked it in hangar 3 and posted a guard. Not to keep anyone from getting in. In case someone gets out.",
      pt: 'Relatório pessoal. Hoje voltou a Recon de Lio Okafor. O assento está vazio, o cinto afivelado e o oxigênio intacto. O relógio de bordo marca catorze dias de voo; aqui se passaram dois anos. No vidro há uma frase escrita com o dedo, por dentro: «não a deixem cair». Estacionei-a no hangar 3 e pus um guarda. Não é para que ninguém entre. É para o caso de alguém sair.',
      ja: '私的報告。今日、リオ・オカフォーのリコンが戻ってきた。座席は空、ハーネスは締まったまま、酸素も減っていない。機内時計は飛行14日を示している。こちらでは2年が過ぎた。風防には、内側から指で書かれた一文がある。「墜とすな」。第3格納庫に収め、警備を一人つけた。誰かが入るのを防ぐためではない。誰かが出てきた時のためだ。',
    },
  },
  {
    id: 'e16', code: 'ECO-11', unlock: { stat: 'ecos', n: 11 }, author: 'vesper', date: '—', cls: 'sys',
    title: { es: 'El otro piloto', en: 'The other pilot', pt: 'O outro piloto', ja: 'もう一人のパイロット' },
    text: {
      es: 'REGISTRO VESPER-7 · RESTRINGIDO. Once naves recuperadas. En todas, la última voz grabada pide ayuda en el mismo tono y con las mismas pausas. La comparé con cada piloto del archivo: coincide al 99,8 % con quien las rescató. Conclusión: al otro lado de la Costura hay alguien que cae donde usted cae y que también recoge naves. Quizá las suyas. Cada vez que salva una, alguien idéntico a usted la pierde. No he informado a la comandante. He decidido preguntárselo a usted: ¿quién de los dos es el eco?',
      en: 'VESPER-7 LOG · RESTRICTED. Eleven ships recovered. In every one, the last recorded voice asks for help in the same tone, with the same pauses. I compared it with every pilot on file: it is a 99.8% match with the one who rescued them. Conclusion: on the other side of the Seam there is someone who falls where you fall, and who also picks up ships. Perhaps yours. Every time you save one, someone identical to you loses it. I have not informed the commander. I have decided to ask you instead: which of you is the echo?',
      pt: 'REGISTRO VESPER-7 · RESTRITO. Onze naves recuperadas. Em todas, a última voz gravada pede ajuda no mesmo tom e com as mesmas pausas. Comparei-a com cada piloto do arquivo: coincide em 99,8% com quem as resgatou. Conclusão: do outro lado da Costura há alguém que cai onde você cai e que também recolhe naves. Talvez as suas. Cada vez que você salva uma, alguém idêntico a você a perde. Não informei a comandante. Decidi perguntar a você: qual dos dois é o eco?',
      ja: 'VESPER-7ログ・制限付き。回収した機体は11機。そのすべてで、最後に録音された声が同じ調子、同じ間で助けを求めています。記録にある全パイロットと照合しました。救出した本人と99.8%一致します。結論:縫い目の向こう側に、あなたが墜ちた場所で墜ち、同じように機体を拾う誰かがいます。おそらく、あなたの機体を。あなたが一機救うたび、あなたと同じ誰かが一機を失う。司令には報告していません。代わりに、あなたに尋ねることにしました。二人のうち、こだまはどちらですか?',
    },
  },
  {
    id: 'e13', code: 'S7-013', sealed: true, author: 'classified', date: '—', cls: 'top',
    title: { es: 'Expediente 13', en: 'File 13', pt: 'Arquivo 13', ja: 'ファイル13' },
    text: {
      es: 'Contenido cifrado. Autorización requerida: siguiente fase de la operación.',
      en: 'Encrypted content. Authorization required: next phase of the operation.',
      pt: 'Conteúdo criptografado. Autorização necessária: próxima fase da operação.',
      ja: '暗号化されたコンテンツ。必要な権限:作戦の次段階。',
    },
  },
];

