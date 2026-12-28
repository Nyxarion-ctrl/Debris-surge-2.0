// Enlaces públicos para COMPARTIR RÉCORD e INVITAR (js/ui/share.js).
//
// El juego detecta solo desde dónde se juega, así que al mudarlo de GitHub Pages a otra
// plataforma los enlaces se adaptan sin tocar nada:
//   · página propia (GitHub Pages, Vercel, Netlify, dominio propio…): la dirección actual
//   · dentro del iframe de itch.io: la página del juego en itch.io (la del navegador)
//   · portales que no permiten enlaces a otras webs (CrazyGames, Poki…): los botones de
//     compartir e invitar se ocultan (normas de esos portales)
// Para forzar una dirección concreta (por ejemplo, el dominio definitivo), rellena `site`.
export const SHARE = {
  site: '', // p. ej. 'https://debrissurge.com/' — vacío = detección automática
  // portales que no permiten enlaces externos: sin botones de compartir
  portals: /(crazygames|poki|gamedistribution|gamepix|\by8\b|armorgames|newgrounds)/i,
  tag: '#DebrisSurge',
  param: 'reto', // ?reto=… lleva el récord que reta a un amigo
  signal: 'senal', // ?senal=… lleva la tabla de amigos de la Señal del día (game/signal.js)
  sos: 'sos', // ?sos=… pide a un amigo que rescate tu nave (game/sos.js)
  thanks: 'gracias', // ?gracias=… el amigo avisa de que la rescató
};
