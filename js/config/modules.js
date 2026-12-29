// MÓDULO DE CADA NAVE (taller): una sola mejora permanente por unidad, pequeña y propia, que
// refuerza lo que hace especial a su habilidad. Se abre volando MOD_RUNS partidas con ella y
// se paga con chatarra. No cuenta en la Señal del día, en las pruebas ni en el tutorial.
//
// key: parámetro de su habilidad (config/skins.js) · step: cuánto sube por nivel. En total,
// entre un 9 % y un 15 % de UN parámetro: se nota al jugar sin cambiar el nivel de la nave.
// Nivel 3: además, la «luz de maestría» (dos destellos que orbitan la nave).
export const MOD_RUNS = 10;
export const MOD_COST = [150, 350, 700];
export const MODULES = {
  recon: { key: 'radius', step: 0.04 },
  nova: { key: 'dur', step: 0.05 },
  phantom: { key: 'dur', step: 0.05 },
  aurora: { key: 'radius', step: 0.03 },
  chrono: { key: 'dur', step: 0.05 },
  warden: { key: 'range', step: 0.05 },
  volt: { key: 'radius', step: 0.04 },
  quantum: { key: 'radius', step: 0.04 },
  titan: { key: 'blast', step: 0.04 },
  seraph: { key: 'ring', step: 0.03 },
};
