// Loop con requestAnimationFrame: dt en segundos, limitado para evitar saltos,
// pausa limpia (no actualiza, solo dibuja) y parada total con la pestaña oculta.
export function createLoop({ update, render, dtMax }) {
  let raf = 0;
  let last = 0;
  let running = false;
  let paused = false;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(Math.max(now - last, 0) / 1000, dtMax);
    last = now;
    if (!paused && dt > 0) update(dt);
    render(dt);
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  return {
    start,
    stop,
    setPaused(v) { paused = v; },
    get paused() { return paused; },
  };
}
