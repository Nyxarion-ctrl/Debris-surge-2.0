// Edición del paquete que se publica. La misma base de código sirve para todas las
// plataformas; solo cambia esta ficha al empaquetar.
//
//  EDITION      'free'      → versión normal (portales, itch en el navegador, web propia)
//               'supporter' → «Edición de apoyo» que se vende en itch.io como descarga:
//                             trae el Pack Fundador incluido (no hay pago dentro del juego)
//  SUPPORT_URL  página donde se puede apoyar el juego (itch.io o tu web). Vacía = no se
//               muestra el botón. Nunca aparece en Poki ni en CrazyGames (no permiten enlaces
//               de salida ni pagos fuera de su sistema).
//  STORE        ids de los artículos dados de alta en la tienda de CrazyGames (Xsolla)
export const EDITION = 'free';
export const SUPPORT_URL = '';
export const STORE = { founder: 'founder_pack' };
