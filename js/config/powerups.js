// MEJORAS QUE SE RECOGEN (power-ups) · datos
//
// Base, igual para todas las naves. Las más fuertes duran menos; los dos escudos no caducan:
// duran hasta que reciben un golpe (dur: Infinity).
export const POWERUPS = {
  field: { mods: { field: 1.8 }, dur: 12 },
  shield: { mods: { shield: 1 }, dur: Infinity },
  overcharge: { mods: { freePulse: 1 }, dur: 8 },
  slow: { mods: { time: 0.5 }, dur: 7 },
  double: { mods: { score: 2 }, dur: 15 },
  planet: { mods: { pshield: 1 }, dur: Infinity },
};

// EL EXTRA DE CADA NAVE: además de la base, cada una responde a la mejora con lo suyo. Al recoger
// una con tiempo, enseguida; con los escudos, al romperse (game/power.js → GIFT). Es ayuda, no otra
// habilidad: 1–3 piezas. Textos: pw.<nave>
export const GIFTS = {
  recon: { r: 0.17, f: 0.5 }, //        onda que aparta lo cercano
  nova: { heat: 0.45 }, //              calor para la llamarada (el escudo roto la suelta)
  phantom: { invuln: 2 }, //            s intocable
  aurora: { n: 3 }, //                  esquirlas que rebotan
  chrono: { dur: 1.3, back: 8 }, //     las de tiempo duran más; el escudo vuelve una vez a los s
  warden: { n: 1 }, //                  dron de regalo
  volt: { n: 2 }, //                    rayos en cadena
  quantum: { r: 0.3, v: 0.32 }, //      atrae la chatarra
  titan: { missiles: 1, hits: 2 }, //   misil cargado; sus escudos aguantan más golpes
  seraph: { n: 3 }, //                  plumas teledirigidas
};
