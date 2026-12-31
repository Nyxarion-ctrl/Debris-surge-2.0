// Gobernador de rendimiento (calidad «Automática»): mide el tiempo real entre fotogramas
// y ajusta el coste de dibujo para mantener la fluidez sin renunciar al detalle.
//
//   nivel 0  ULTRA  más nitidez en pantallas densas y más partículas (automático: solo PC
//            de gama alta y ganado tras un rato estable; en celular se elige a mano)
//   nivel 1  alto, resolución completa
//   2–5      alto, resolución interna al 90 · 82 · 74 · 66 % (escalones finos: casi no se nota)
//   nivel 6  detalle bajo (menos partículas, fondo más simple), resolución al 72 % de su tope
//
// Tasa de la pantalla: el juego no tiene tope de 60; dibuja a la tasa de la pantalla (60, 90,
// 120, 144 Hz…). El gobernador la estima con los intervalos más cortos entre fotogramas y:
//   · ULTRA se mantiene solo si el equipo sostiene la tasa de SU pantalla (120 en una de 120)
//   · la resolución solo se baja para proteger ~54 FPS: nunca se sacrifica nitidez por
//     perseguir 120 (si un equipo da 90 en una pantalla de 120, se queda en 90 y nítido)
// Baja rápido ante caídas sostenidas, sube solo tras un rato estable y no vuelve enseguida a
// un nivel del que tuvo que bajar (sin vaivenes). El nivel se recuerda para la próxima sesión.
export const PERF_LEVELS = [
  { q: 'high', scale: 1, ultra: true },
  { q: 'high', scale: 1 },
  { q: 'high', scale: 0.9 },
  { q: 'high', scale: 0.82 },
  { q: 'high', scale: 0.74 },
  { q: 'high', scale: 0.66 },
  { q: 'low', scale: 0.72 },
];

// Nivel inicial según la gama del dispositivo (device.js). Nunca empieza por encima de lo
// que ya rendía bien: en celulares y tablets parte del 82 % de resolución (como antes) y solo
// sube si el equipo se mantiene estable; ULTRA no es un punto de partida, se gana.
export function startLevel({ tier, touch }) {
  if (touch) return tier === 'low' ? 4 : 3;
  return tier === 'low' ? 2 : 1;
}

const HZ = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240];
const snapHz = (ms) => HZ.reduce((b, h) => (Math.abs(1000 / h - ms) < Math.abs(1000 / b - ms) ? h : b), 60);
const FLOOR_MS = 18.4; // ~54 FPS sostenidos: por debajo se baja resolución
const GOOD_MS = 17.1; // ~58 FPS: por encima (más rápido) se puede subir

export function createGovernor({ level = 1, allowUltra = false, calm = () => true, onChange, onHz }) {
  let L = Math.max(allowUltra ? 0 : 1, Math.min(PERF_LEVELS.length - 1, level));
  let ema = 16.7;
  let last = 0;
  let slow = 0;
  let good = 0;
  let grace = 3;
  const win = new Array(90).fill(16.7); // últimos intervalos (para estimar el refresco)
  let wi = 0;
  let hz = 60;
  const banned = new Map(); // nivel → instante hasta el que no se puede volver a él
  const drops = new Map(); // nivel → veces que hubo que dejarlo
  let now = 0;

  const set = (n) => {
    const from = L;
    if (from === 0) allowUltra = false;
    L = n;
    slow = good = 0;
    grace = 2.5; // el cambio de resolución provoca un pico: no se mide unos segundos
    onChange(L, PERF_LEVELS[L], from);
  };

  return {
    get level() { return L; },
    get hz() { return hz; },
    // Pausa la medición (cambio de pantalla, pestaña oculta, carga): evita falsos picos
    hold(s = 2) {
      grace = Math.max(grace, s);
      last = 0;
    },
    // Llamar una vez por fotograma con el reloj real (ms)
    tick(t, measure = true) {
      if (!last) {
        last = t;
        return;
      }
      const raw = t - last;
      last = t;
      if (raw > 250) {
        grace = Math.max(grace, 1); // vuelta de otra pestaña o pausa larga: no es lentitud
        return;
      }
      const ms = raw;
      // refresco: percentil 15 de los últimos 90 intervalos (robusto a fotogramas sueltos
      // muy cortos o muy largos); se recalcula cada 30 fotogramas
      win[wi++ % win.length] = ms;
      if (wi % 30 === 0 && wi >= win.length) {
        const sorted = win.slice().sort((x, y) => x - y);
        const h = snapHz(sorted[Math.floor(sorted.length * 0.15)]);
        // en partida (dibujo pesado) solo puede subir: un equipo lento no es una pantalla lenta.
        // En los menús (dibujo ligero) la medida manda y también puede bajar.
        if (h !== hz && (h > hz || !measure)) {
          hz = h;
          onHz?.(hz);
        }
      }
      if (!measure) {
        grace = Math.max(grace, 1.5); // al volver a medir, unos segundos de margen
        return;
      }
      const dt = ms / 1000;
      now += dt;
      if (grace > 0) {
        grace -= dt;
        return;
      }
      ema += (ms - ema) * 0.08;
      const budget = 1000 / hz;
      // umbral para bajar: ULTRA debe sostener la tasa de la pantalla; el resto, ~49 FPS
      const slowMs = L === 0 ? Math.min(FLOOR_MS, Math.max(budget * 1.08, 1000 / 144)) : FLOOR_MS;
      if (ema > slowMs) {
        good = 0;
        const next = PERF_LEVELS[L + 1];
        // pasos de resolución: reaccionan en 1,2 s (un pico breve, p. ej. una explosión, no
        // cuenta); quitar ULTRA o pasar a detalle bajo, en 1,6 s
        const wait = next && next.q === PERF_LEVELS[L].q && !PERF_LEVELS[L].ultra ? 1.2 : 1.6;
        if ((slow += dt) > wait && next) {
          // cada vez que hay que dejar un nivel, se tarda el doble en volver a probarlo
          const n = (drops.get(L) ?? 0) + 1;
          drops.set(L, n);
          // dejar ULTRA o pasar a detalle bajo (regenera el fondo): se reintenta mucho más tarde
          const big = L === 0 || next.q !== PERF_LEVELS[L].q;
          banned.set(L, now + (big ? 240 : 60) * 2 ** (n - 1));
          set(L + 1);
        }
      } else {
        slow = Math.max(0, slow - dt * 0.5);
        const up = L - 1;
        const okMs = up === 0 ? budget * 1.03 : GOOD_MS;
        const allowed = up > 0 || allowUltra;
        if (L > 0 && allowed && ema < okMs && (banned.get(up) ?? 0) < now) {
          // subir resolución: 10 s estable; pasar a ULTRA: 15 s
          if ((good += dt) > (up === 0 ? 15 : 10) && calm()) set(up);
        } else good = 0;
      }
    },
  };
}
