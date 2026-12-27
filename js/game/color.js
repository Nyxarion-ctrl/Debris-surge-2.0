// Utilidades de color (hex → rgba) con caché para no crear strings en cada frame.
const cache = new Map();

export function rgba(hex, alpha = 1) {
  const a = Math.round(alpha * 50) / 50; // alfa cuantizado: la caché no crece sin límite
  const key = hex + a;
  let s = cache.get(key);
  if (s) return s;
  const n = parseInt(hex.slice(1), 16);
  s = `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  cache.set(key, s);
  return s;
}

export function mix(h1, h2, k) {
  const a = parseInt(h1.slice(1), 16);
  const b = parseInt(h2.slice(1), 16);
  const ch = (s) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * k));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

// ACABADO DEL CASCO: tiñe una imagen ya horneada conservando sus luces, sombras y detalles.
// t: { c: color, k: cuánto, op: 'multiply' (oscurece) o 'screen' (aclara), s: color, a: cuánto }.
// Se hace una vez, al hornear: por fotograma no cuesta nada.
export function tintCanvas(cv, t) {
  if (!t) return cv;
  const src = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
  src.getContext('2d').drawImage(cv, 0, 0);
  const g = cv.getContext('2d');
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const [op, col, a] of [['color', t.c, t.k], [t.op, t.s, t.a]]) {
    g.globalCompositeOperation = op;
    g.globalAlpha = a;
    g.fillStyle = col;
    g.fillRect(0, 0, cv.width, cv.height);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(src, 0, 0);
  g.restore();
  return cv;
}
