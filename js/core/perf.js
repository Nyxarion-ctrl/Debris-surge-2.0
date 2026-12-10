// Gobernador de rendimiento (calidad «Automática»): mide el tiempo real entre fotogramas
// y ajusta el coste de dibujo para mantener la fluidez sin renunciar al detalle.
//   nivel 0  detalle alto, resolución completa
//   nivel 1  detalle alto, resolución interna al 82 %
//   nivel 2  detalle alto, resolución interna al 68 %
//   nivel 3  detalle bajo (menos partículas y fondo más simple), resolución al 72 % de su tope
// Los tres primeros niveles solo cambian la resolución interna (cambio instantáneo, sin
// regenerar cielo ni texturas): antes el nivel 2 pasaba a detalle bajo con resolución
// completa, regeneraba todo el fondo (tirón visible) y apenas ahorraba píxeles.
// Baja enseguida si la media cae por debajo de ~49 FPS durante 2 s; sube solo tras un buen
// rato estable y nunca vuelve a un nivel del que tuvo que bajar hace poco (sin vaivenes).
// El nivel elegido se recuerda para la próxima sesión.
export const PERF_LEVELS = [
  { q: 'high', scale: 1 },
  { q: 'high', scale: 0.82 },
  { q: 'high', scale: 0.68 },
  { q: 'low', scale: 0.72 },
];

export function createGovernor({ level = 0, onChange }) {
  let L = Math.max(0, Math.min(PERF_LEVELS.length - 1, level));
  let ema = 16.7;
  let last = 0;
  let slow = 0;
  let good = 0;
  let grace = 3;
  const banned = new Map(); // nivel → instante hasta el que no se puede volver a él
  let now = 0;

  const set = (n) => {
    L = n;
    slow = good = 0;
    grace = 2.5; // el cambio de resolución provoca un pico: no se mide unos segundos
    onChange(L, PERF_LEVELS[L]);
  };

  return {
    get level() { return L; },
    // Pausa la medición (cambio de pantalla, pestaña oculta, carga): evita falsos picos
    hold(s = 2) {
      grace = Math.max(grace, s);
      last = 0;
    },
    // Llamar una vez por fotograma con el reloj real (ms) mientras se juega
    tick(t) {
      if (!last) {
        last = t;
        return;
      }
      const ms = Math.min(250, t - last);
      last = t;
      const dt = ms / 1000;
      now += dt;
      if (grace > 0) {
        grace -= dt;
        return;
      }
      ema += (ms - ema) * 0.08;
      if (ema > 20.5) {
        good = 0;
        // cambiar de resolución ya no regenera nada: se puede reaccionar antes (1.2 s)
        if ((slow += dt) > (PERF_LEVELS[L + 1]?.q === PERF_LEVELS[L].q ? 1.2 : 2) && L < PERF_LEVELS.length - 1) {
          banned.set(L, now + 60);
          set(L + 1);
        }
      } else {
        slow = Math.max(0, slow - dt * 0.5);
        if (ema < 17.6 && L > 0 && (banned.get(L - 1) ?? 0) < now) {
          if ((good += dt) > 10) set(L - 1);
        } else good = 0;
      }
    },
  };
}
