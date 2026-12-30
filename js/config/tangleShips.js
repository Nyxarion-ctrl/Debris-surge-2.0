// CÓMO ROMPE LA MARAÑA CADA NAVE (game/tangle.js). Todas pueden lanzarle chatarra con el pulso;
// además, el arma de su CARGA y su HABILIDAD la dañan a su manera, según su diseño.
//
// w: trozos que arranca cada impacto de su carga (se acumulan las fracciones). Ajustado con el
// simulador para que todas tarden parecido. how: lo que hace distinto a cada una
//   melt   los trozos se funden: no vuelven al anillo      pierce  atraviesa: entra y sale
//   jam    los rayos la paralizan: no puede atrapar piezas  rewind  cada golpe la aleja un poco
//   quill  se clavan y estallan juntas                      eat     se traga los trozos
//   refract la luz rebota por dentro                        scatter la explosión los esparce
//   bite   cada dron se lleva un trozo                      net     lo arrancado sale en abanico
// wTouch: lo mismo en táctil, si la puntería automática lo cambia (Phantom)
// ab: su habilidad contra la masa. every: s entre golpes · n: trozos por golpe · range: alcance
//   (Infinity: toda la órbita) · hold: detiene la caída · end: trozos al terminar ·
//   through: la nave puede atravesarla
export const TANGLE_SHIP = {
  recon: { how: 'net', w: 0.75, ab: { start: 5, range: 0.42 } },
  nova: { how: 'melt', w: 15, ab: { every: 0.55, n: 1, range: 0.24 } },
  phantom: { how: 'pierce', w: 1.45, wTouch: 0.72, ab: { every: 0.4, n: 1, range: 0.05, through: true } },
  aurora: { how: 'refract', w: 0.65, ab: { hold: true, end: 6, range: 0.42 } },
  chrono: { how: 'rewind', w: 0.65, ab: { hold: true, end: 6, range: 0.5 } },
  warden: { how: 'bite', w: 0.66, ab: { n: 0.55 } },
  volt: { how: 'jam', w: 0.7, ab: { every: 0.1, n: 1, max: 6, range: 0.55 } },
  quantum: { how: 'eat', w: 1.4, ab: { every: 0.5, n: 1, range: 0.5 } },
  titan: { how: 'scatter', w: 3.4, ab: { n: 0.4 } },
  seraph: { how: 'quill', w: 0.8, ab: { every: 1, n: 1, range: Infinity } },
};
export const tangleShip = (skin) => TANGLE_SHIP[skin?.model] ?? TANGLE_SHIP.recon;
