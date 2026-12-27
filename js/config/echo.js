// EL ECO — datos y textos (la lógica y el dibujo están en game/echo.js; la radio, en ui/radio.js).
//
// La Costura devuelve lo que pierdes: la nave con la que caíste vuelve a la deriva en otra
// partida y se puede rescatar. La primera que aparece es siempre la de Okafor («ÍCARO»).
export const ECO = {
  modes: ['normal', 'caos'], // nunca en la Señal del día (igual para todos), Blitz, Cadena ni pruebas
  from: 5, // desde esta oleada, la nave con la que caes queda en la Costura
  first: 5, // oleada en la que aparece la de Okafor (una después de la primera mejora)
  back: 2, // la tuya vuelve 2 oleadas antes de donde caíste…
  last: 12, // …pero nunca más allá de esta (siempre al alcance)
  r: 0.25, // órbita en la que queda a la deriva
  speed: 0.5, // × la velocidad de las piezas
  life: 24, // s antes de empezar a caer (en táctil, `lifeTouch`)
  lifeTouch: 28,
  fall: 5, // s que tarda en llegar al planeta: aún se puede salvar
  link: 2.6, // s a su lado para rescatarla
  reach: 0.125, // distancia a la que se engancha
  hp: 3, // golpes de peligros que aguanta
  escort: 14, // s volando contigo
  pulse: { delay: 0.28, r: 0.75, force: 0.55 }, // repite tus pulsos, más flojos (× el del jugador)
  pts: 200, // × oleada
  scrap: 10, scrapFirst: 30,
};

// La nave de un amigo (game/sos.js)
export const SOS = {
  at: 2, // aparece pronto: quien abre el enlace puede estar jugando por primera vez
  scrap: 20, // para quien rescata
  scrapBack: 40, // para el rescatado, al abrir el enlace de vuelta…
  perDay: 3, // …hasta tantas veces al día
};

const v = (who, es, en, pt, ja) => ({ who, es, en, pt, ja });
// Lo que se oye por radio. {ship}: la nave · {n}: oleada en la que cayó · {name}: el amigo
export const RADIO = {
  first: {
    found: v('vesper', 'Señal de 2187. Es una Recon sin piloto: indicativo ÍCARO.', 'Signal from 2187. A Recon with no pilot: callsign ICARUS.', 'Sinal de 2187. É uma Recon sem piloto: indicativo ÍCARO.', '2187年の信号。無人のリコン、コールサインは〈イカロス〉。'),
    saved: v('varga', 'Es la nave de Lio. Yo firmé su muerte… y sigue volando.', "That's Lio's ship. I signed his death… and it's still flying.", 'É a nave do Lio. Eu assinei a morte dele… e ela ainda voa.', 'リオの機体よ。私は彼の死に署名した……なのに、まだ飛んでいる。'),
    leave: v('okafor', 'No me busques en la nave. Búscame al otro lado.', "Don't look for me in the ship. Look on the other side.", 'Não me procure na nave. Procure do outro lado.', '機体の中を探すな。向こう側を探せ。'),
    lost: v('vesper', 'Se quemó en la atmósfera. La señal volverá: siempre vuelve.', 'It burned up in the atmosphere. The signal will return: it always does.', 'Queimou na atmosfera. O sinal voltará: sempre volta.', '大気圏で燃え尽きました。信号は戻ります。いつもそうです。'),
  },
  own: {
    found: v('vesper', 'La Costura devuelve tu {ship}. Cayó en la oleada {n}.', 'The Seam returns your {ship}. It fell on wave {n}.', 'A Costura devolve sua {ship}. Ela caiu na onda {n}.', '縫い目があなたの{ship}を返しました。ウェーブ{n}で墜ちた機体です。'),
    lost: v('vesper', 'Perdimos tu {ship}. Esta vez no volverá.', "We lost your {ship}. This time it won't come back.", 'Perdemos sua {ship}. Desta vez ela não volta.', 'あなたの{ship}を失いました。今度は戻りません。'),
  },
  sos: {
    found: v('vesper', 'Auxilio de {name}: su {ship} cayó en la oleada {n}.', 'Distress call from {name}: their {ship} fell on wave {n}.', 'Pedido de socorro de {name}: sua {ship} caiu na onda {n}.', '{name}からの救難信号。{ship}はウェーブ{n}で墜ちました。'),
    saved: v('vesper', 'A salvo. {name} te debe una.', 'Safe. {name} owes you one.', 'A salvo. {name} te deve uma.', '救出完了。{name}はあなたに借りができました。'),
    leave: v('varga', 'Nadie se queda atrás. Avísale cuando aterrices.', 'No one gets left behind. Let them know when you land.', 'Ninguém fica para trás. Avise quando pousar.', '誰も置いていかない。着いたら知らせてやれ。'),
    lost: v('vesper', 'Se perdió, pero el auxilio de {name} sigue activo.', "It was lost, but {name}'s call is still active.", 'Ela se perdeu, mas o pedido de {name} continua ativo.', '失われましたが、{name}の救難信号はまだ続いています。'),
  },
  // La historia avanza con cada nave propia rescatada
  story: [
    v('vesper', 'Su caja negra registra más minutos de los que volaste.', 'Its black box holds more minutes than you flew.', 'A caixa-preta registra mais minutos do que você voou.', 'ブラックボックスの記録は、あなたの飛行時間より長い。'),
    v('hara', 'El casco trae polvo de un cielo que no es el nuestro.', "There's dust on the hull from a sky that isn't ours.", 'O casco traz poeira de um céu que não é o nosso.', '船体に、私たちの空のものではない塵がついている。'),
    v('varga', 'Ninguna nave volvía de ahí. Las tuyas sí. ¿Por qué?', 'No ship ever came back from there. Yours do. Why?', 'Nenhuma nave voltava de lá. As suas voltam. Por quê?', 'あそこから戻った機体はない。君の機体だけが戻る。なぜだ?'),
    v('okafor', 'Las empujo hacia ti. Es lo único que puedo tocar.', "I push them toward you. They're all I can touch.", 'Eu as empurro até você. É só o que consigo tocar.', '俺が君の方へ押している。触れられるのはそれだけだ。'),
    v('hara', 'Alguien la reparó antes de devolverla. No fuimos nosotros.', "Someone repaired it before sending it back. It wasn't us.", 'Alguém a consertou antes de devolver. Não fomos nós.', '返す前に誰かが修理している。私たちではない。'),
    v('vesper', 'Cada nave que salvas falta en otro registro. Lo comprobé.', 'Every ship you save is missing from another log. I checked.', 'Cada nave que você salva falta em outro registro. Eu verifiquei.', '救った機体は、別の記録から消えています。確認しました。'),
    v('vell', 'Helion-Veil compra toda nave que regrese. Ponga usted el precio.', 'Helion-Veil buys any ship that returns. Name your price.', 'A Helion-Veil compra toda nave que voltar. Diga seu preço.', '戻った機体はヘリオン・ヴェイルが買い取ります。言い値で。'),
    v('varga', 'A Vell no le vendas ni un tornillo. Es una orden.', "Don't sell Vell a single bolt. That's an order.", 'Não venda nem um parafuso ao Vell. É uma ordem.', 'ヴェルにはネジ一本売るな。これは命令だ。'),
    v('okafor', 'Aquí hay otros pilotos. Uno lleva tu indicativo.', 'There are other pilots here. One has your callsign.', 'Há outros pilotos aqui. Um deles tem o seu indicativo.', 'ここには他のパイロットもいる。一人は君のコールサインだ。'),
    v('vesper', 'Comparé las voces. El piloto del otro lado eres tú.', 'I compared the voices. The pilot on the other side is you.', 'Comparei as vozes. O piloto do outro lado é você.', '声を照合しました。向こう側のパイロットは、あなたです。'),
  ],
  // Después de la historia: frases cortas que rotan
  more: [
    v('varga', 'Otra más en casa. Buen vuelo, piloto.', 'Another one home. Good flying, pilot.', 'Mais uma em casa. Bom voo, piloto.', 'また一機、帰還だ。いい飛行だった。'),
    v('vesper', 'Registro cerrado. Alguien, en otra órbita, lo ha notado.', 'Log closed. Someone in another orbit has noticed.', 'Registro fechado. Alguém, em outra órbita, percebeu.', '記録完了。別の軌道で、誰かが気づきました。'),
    v('okafor', 'Sigue así. Cada nave abre un poco más el camino.', 'Keep going. Every ship opens the way a little more.', 'Continue. Cada nave abre um pouco mais o caminho.', '続けてくれ。一機ごとに、道が少し開く。'),
  ],
};
