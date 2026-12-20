# Monetización de Debris Surge 2.0 · guía de publicación

El mismo código sirve para todas las plataformas. `js/core/platform.js` detecta dónde
corre el juego y activa solo lo que esa plataforma permite. No hace falta otra versión.

## Qué se activa en cada sitio

| | Anuncio entre partidas | Probar unidad / Duplicar XP (anuncio) | Pack Fundador | Botón «Apoyar» |
|---|---|---|---|---|
| CrazyGames | sí | sí | compra (si CrazyGames te habilita la tienda) | no |
| Poki | sí | sí | no (Poki no permite compras) | no |
| itch.io | no | no | Edición de apoyo (descarga de pago) | sí, si pones `SUPPORT_URL` |
| Web propia | no | no | no | sí, si pones `SUPPORT_URL` |

Las 10 unidades se siguen ganando jugando en todas las plataformas: el dinero nunca da
ventaja que no se pueda ganar. El Pack Fundador solo adelanta la Seraph y añade un acabado
de color (no cambia características).

## CrazyGames
1. Sube el juego tal cual. El SDK v3 se carga solo.
2. Para vender el Pack Fundador: pide a CrazyGames las compras dentro del juego (es por
   invitación). En su panel de Xsolla crea un artículo con el id `founder_pack` (o cambia
   `STORE.founder` en `js/config/edition.js`).
3. Mientras la tienda no esté habilitada, el pack no aparece; los anuncios sí funcionan.
4. Prueba con su QATool o con `?crazygames_sandbox=1`.

## Poki
Sube el juego tal cual. Solo anuncios: no aparece la tienda ni enlaces de salida
(compartir se desactiva solo en portales). Poki es por invitación y su trato por defecto
es exclusivo en la web.

## itch.io
- **Versión gratis en el navegador:** sube el paquete normal. En `js/config/edition.js`
  pon `SUPPORT_URL` con la página de tu juego en itch para que aparezca «Apoyar el juego».
  En itch activa «pago voluntario» (pay what you want).
- **Edición de apoyo (descarga de pago):** copia del paquete con
  `EDITION = 'supporter'`. Trae el Pack Fundador incluido. Súbela como archivo descargable
  con precio mínimo.

## Probar en local
- `?platform=crazygames` / `poki` / `itch` / `web` fuerza la plataforma.
- `?adtest=1` simula los anuncios (pantalla «AD TEST» de 1,5 s), para probar «Probar 1
  partida», «Duplicar XP» y el anuncio entre partidas sin SDK.

## Límite honesto
En itch y en la web propia el Pack Fundador queda guardado en el navegador del jugador:
alguien con conocimientos podría activarlo a mano. En CrazyGames la compra queda en la
cuenta del jugador (Xsolla) y se recupera al volver.
