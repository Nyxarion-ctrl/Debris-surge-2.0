// Ruido procedural (value noise 3D) para planetas y nebulosas.
// Se muestrea sobre un cilindro para que las texturas se repitan sin costura en X
// (necesario para que un planeta gire 360° sin que se note el empalme).

function hash(x, y, z, seed) {
  let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const fade = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function createNoise(seed = 1) {
  const s = seed | 0;

  function noise3(x, y, z) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const u = fade(x - xi);
    const v = fade(y - yi);
    const w = fade(z - zi);
    const x00 = lerp(hash(xi, yi, zi, s), hash(xi + 1, yi, zi, s), u);
    const x10 = lerp(hash(xi, yi + 1, zi, s), hash(xi + 1, yi + 1, zi, s), u);
    const x01 = lerp(hash(xi, yi, zi + 1, s), hash(xi + 1, yi, zi + 1, s), u);
    const x11 = lerp(hash(xi, yi + 1, zi + 1, s), hash(xi + 1, yi + 1, zi + 1, s), u);
    return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
  }

  // Suma fractal: detalle grande + mediano + fino. Devuelve ~0..1.
  function fbm(x, y, z, octaves = 5, lacunarity = 2, gain = 0.5) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += noise3(x, y, z) * amp;
      norm += amp;
      x *= lacunarity;
      y *= lacunarity;
      z *= lacunarity;
      amp *= gain;
    }
    return sum / norm;
  }

  // Crestas afiladas: grietas de lava, venas tóxicas, fisuras de hielo. Devuelve 0..1.
  function ridged(x, y, z, octaves = 4) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = 1 - Math.abs(noise3(x, y, z) * 2 - 1);
      sum += n * n * amp;
      norm += amp;
      x *= 2;
      y *= 2;
      z *= 2;
      amp *= 0.5;
    }
    return sum / norm;
  }

  // Coordenadas cilíndricas: u (0..1) da la vuelta completa, v (0..1) de polo a polo.
  function cyl(fn, u, v, freq, ...rest) {
    const a = u * Math.PI * 2;
    const r = freq / (Math.PI * 2);
    return fn(Math.cos(a) * r + 17.3, Math.sin(a) * r - 9.1, v * freq * 0.5, ...rest);
  }

  return { noise3, fbm, ridged, cyl };
}

// Rampa de color → tabla de 256 colores empaquetados para ImageData (Uint32, little-endian ABGR).
export function ramp(stops) {
  const out = new Uint32Array(256);
  const parsed = stops.map(([t, hex, a = 255]) => {
    const n = parseInt(hex.slice(1), 16);
    return [t, (n >> 16) & 255, (n >> 8) & 255, n & 255, a];
  });
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0;
    while (k < parsed.length - 2 && t > parsed[k + 1][0]) k++;
    const [t0, r0, g0, b0, a0] = parsed[k];
    const [t1, r1, g1, b1, a1] = parsed[k + 1];
    const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1)));
    const r = Math.round(lerp(r0, r1, f));
    const g = Math.round(lerp(g0, g1, f));
    const b = Math.round(lerp(b0, b1, f));
    const a = Math.round(lerp(a0, a1, f));
    out[i] = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return out;
}

export const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
