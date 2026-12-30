// EL SOL · en el borde izquierdo, en el menú y en la partida: de ahí viene la luz de todos los
// planetas, la estación y las rocas. Se calcula por píxel una vez (corona con plumas y
// resplandor) y va dentro del fondo horneado de cada escena: no cuesta nada por fotograma. En
// el menú, encima, un velo pequeño de rayos que gira despacio (una sola imagen).
import { baked } from '../../core/baked.js';

const cache = baked(new Map());
const fade = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Plumas: suma de ondas a lo largo del ángulo, sin costura
const plume = (a, k) => 0.5 + 0.5 * Math.sin(a * 5 + k) * Math.sin(a * 3 - k * 2) + 0.22 * Math.sin(a * 13 + k * 3) + 0.12 * Math.sin(a * 29 + k);

// x, y en fracción de pantalla · r: radio de la imagen en fracción de min(ancho, alto).
// Queda a la vista, bajo la insignia del piloto (menú) y bajo el marcador (partida)
const PLACE = {
  menu: { land: [0.004, 0.155, 0.86], port: [0.004, 0.101, 0.72] },
  play: { land: [0.002, 0.19, 0.52], port: [0.002, 0.135, 0.56] },
};
const DISC = 0.085; // radio del disco respecto al de la imagen
function sunSprite(kind = 'sun') {
  let c = cache.get(kind);
  if (c) return c;
  const S = kind === 'sun' ? 640 : 256;
  c = Object.assign(document.createElement('canvas'), { width: S, height: S });
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  const d = img.data;
  for (let y = 0, i = 0; y < S; y++) {
    for (let x = 0; x < S; x++, i += 4) {
      const px = ((x + 0.5) / S) * 2 - 1;
      const py = ((y + 0.5) / S) * 2 - 1;
      const r = Math.hypot(px, py);
      if (r >= 1) continue;
      const a = Math.atan2(py, px);
      const end = 1 - fade(0.55, 1, r);
      let k;
      let hot; // 1 blanco · 0 naranja
      if (kind === 'sun') {
        const p = plume(a, 1.7);
        const out = Math.max(0, r - DISC);
        k = 0.95 * Math.exp(-out * 26) + 0.42 * Math.exp(-out * 9) * (0.72 + 0.5 * p) + 0.17 * Math.exp(-out * 3.1);
        hot = Math.exp(-out * 11);
        const disc = 1 - fade(DISC * 0.94, DISC * 1.05, r);
        k = Math.max(k, disc);
        hot = Math.max(hot, disc);
      } else {
        const p = Math.max(0, plume(a, 0.4) - 0.55) * 1.6;
        k = p * Math.exp(-r * 3.4) * fade(0.1, 0.26, r) * 0.62;
        hot = 0.5;
      }
      k = Math.min(1, k * end);
      d[i] = 255;
      d[i + 1] = 168 + 82 * hot;
      d[i + 2] = 92 + 144 * hot * hot;
      d[i + 3] = k * 255;
    }
  }
  g.putImageData(img, 0, 0);
  cache.set(kind, c);
  return c;
}

const spot = (G, scene) => {
  const [x, y, r] = PLACE[scene][G.W >= G.H ? 'land' : 'port'];
  return [x * G.W, y * G.H, r * Math.min(G.W, G.H)];
};
// Dirección del Sol vista desde (ox, oy), en px CSS
export function sunAngle(G, scene, ox, oy) {
  const [x, y] = spot(G, scene);
  return Math.atan2(y - oy, x - ox);
}
// Al fondo horneado: (ox, oy) dónde cae el px CSS (0, 0) · k: px del fondo por px CSS
export function bakeSun(g, G, scene, ox, oy, k, glow = 1) {
  const p = spot(G, scene);
  const x = ox + p[0] * k;
  const y = oy + p[1] * k;
  const r = p[2] * k;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = glow;
  g.drawImage(sunSprite(), x - r, y - r, r * 2, r * 2);
  // el disco, siempre a plena luz y con el borde encendido (tapa las estrellas de detrás)
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  const q = r * DISC * 1.7;
  const gr = g.createRadialGradient(x, y, 0, x, y, q);
  gr.addColorStop(0, '#fffefa');
  gr.addColorStop(0.5, '#fff9ea');
  gr.addColorStop(0.6, 'rgba(255,236,190,.82)');
  gr.addColorStop(0.76, 'rgba(255,206,130,.3)');
  gr.addColorStop(1, 'rgba(255,180,100,0)');
  g.fillStyle = gr;
  g.fillRect(x - q, y - q, q * 2, q * 2);
  g.restore();
}
// Menú: rayos vivos alrededor del disco (px, py: paralaje)
export function drawSunRays(ctx, G, px, py, rt, alpha) {
  const [x, y, r] = spot(G, 'menu');
  const w = r * 0.45 * G.dpr;
  const c = Math.cos(rt * 0.04);
  const s = Math.sin(rt * 0.04);
  ctx.setTransform(c, s, -s, c, (x + px) * G.dpr, (y + py) * G.dpr);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * (0.7 + 0.3 * Math.sin(rt * 0.6));
  ctx.drawImage(sunSprite('rays'), -w, -w, w * 2, w * 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}
