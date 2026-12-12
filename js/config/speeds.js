// VELOCIDADES DE ENTRADA del debris, por familia, con cuatro niveles controlados.
//
// Antes la velocidad salía de multiplicar varios factores sueltos (base × diseño × clase de
// tamaño × azar): un meteoro pequeño y rápido podía llegar a 0,6 u/s y uno grande y lento a
// 0,16. Ahora cada pieza sortea un NIVEL (lenta · ligera · normal · rápida) con probabilidades
// propias de su familia, se ajusta un poco por tamaño y oleada, y SIEMPRE queda dentro de
// los límites [min, max] de su familia. Una vez dentro del anillo, la órbita manda como antes.
//
//   meteoro   variado, con rápidos poco frecuentes              0,17 – 0,36 u/s
//   tóxico    variado pero legible (se ve venir)                0,15 – 0,29
//   núcleo    pausado: que se lean su mecha y su cuenta crítica  0,14 – 0,25
//   casco     pesado: lento, ligero o normal (nunca rápido)      0,12 – 0,21
//   resto     (recolectables y mejoras)                          0,16 – 0,30
export const TIERS = { slow: 0.72, light: 0.86, normal: 1, fast: 1.17 };
export const TIER_NAMES = Object.keys(TIERS);

export const FAMILY = {
  meteor: { base: 0.26, min: 0.17, max: 0.36, w: { slow: 0.25, light: 0.32, normal: 0.3, fast: 0.13 } },
  toxic: { base: 0.22, min: 0.15, max: 0.29, w: { slow: 0.3, light: 0.35, normal: 0.25, fast: 0.1 } },
  unstable: { base: 0.2, min: 0.14, max: 0.25, w: { slow: 0.3, light: 0.4, normal: 0.3, fast: 0 } },
  hulk: { base: 0.175, min: 0.12, max: 0.21, w: { slow: 0.4, light: 0.4, normal: 0.2, fast: 0 } },
  other: { base: 0.24, min: 0.16, max: 0.3, w: { slow: 0.2, light: 0.3, normal: 0.38, fast: 0.12 } },
};

// Ajuste por tamaño de los meteoros (antes 1,35 / 1 / 0,74: demasiado extremo)
export const METEOR_CLASS = { small: 1.08, medium: 1, large: 0.88 };

export const familyOf = (t) => (t.group === 'meteor' ? 'meteor' : t.group === 'toxic' ? 'toxic' : t.fuse ? 'unstable' : t.id === 'hulk' ? 'hulk' : 'other');

function pickTier(w) {
  let tot = 0;
  for (const k of TIER_NAMES) tot += w[k];
  let r = Math.random() * tot;
  for (const k of TIER_NAMES) if ((r -= w[k]) <= 0) return k;
  return 'normal';
}

// Velocidad objetivo (u/s) para una pieza nueva. wave + pace: aumento progresivo por
// oleada según la plataforma (balance.js → waves.pace: PC +0,8 %/oleada con tope +16 %;
// táctil sin aumento). Guarda el nivel en d.spd para pruebas y depuración.
export function entrySpeed(d, type, wave = 1, pace = { move: 0.008, moveMax: 0.16 }) {
  const F = FAMILY[familyOf(type)];
  const tier = pickTier(F.w);
  d.spd = tier;
  const prog = 1 + Math.min(pace.moveMax, Math.max(0, wave - 1) * pace.move);
  // personalidad de cada diseño (p. ej. el guijarro algo más vivo que el bólido), atenuada
  const ds = 1 + ((type.speed ?? 1) - 1) * 0.4;
  // un poco de variación dentro del nivel, para que no se muevan todos igual
  const v = F.base * TIERS[tier] * ds * prog * (0.96 + Math.random() * 0.08);
  return clampSpeed(v, type);
}

export function clampSpeed(v, type) {
  const F = FAMILY[familyOf(type)];
  return Math.max(F.min, Math.min(F.max, v));
}

// Reescala la velocidad de la pieza a v sin cambiar su dirección
export function setSpeed(d, v) {
  const L = Math.hypot(d.vx, d.vy) || 1;
  d.vx = (d.vx / L) * v;
  d.vy = (d.vy / L) * v;
}
