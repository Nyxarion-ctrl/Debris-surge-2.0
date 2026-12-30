// DESLIZAR CON EL DEDO (celular y tableta)
// Con el desplazamiento nativo el navegador mueve la página en otro hilo y, mientras el dedo
// está abajo, deja en último lugar todo lo que se dibuja con JavaScript: estrellas, planetas y
// animaciones se quedaban congelados hasta soltar. Aquí el dedo mueve la lista en el mismo
// turno que el resto del juego: nada compite y todo sigue vivo. También evita que la barra del
// navegador se esconda y cambie el tamaño de la pantalla a mitad del gesto.
const SLOP = 7; // px antes de considerarlo arrastre (menos: es un toque)
const DRAG = 320; // ms que tarda en apagarse el impulso

let el = null; // lista que se mueve
let id = -1;
let x0 = 0;
let y0 = 0;
let lastY = 0;
let lastT = 0;
let pos = 0;
let v = 0; // px/ms
let on = false; // ya es un arrastre
let raf = 0;
let mute = 0; // el toque que frena o arrastra no pulsa nada

const scroller = (n) => {
  for (; n && n !== document.body; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  }
  return null;
};
const put = (y) => {
  const max = el.scrollHeight - el.clientHeight;
  pos = y < 0 ? 0 : y > max ? max : y;
  el.scrollTop = pos;
  return pos === y;
};
function coast(now) {
  raf = 0;
  const dt = Math.min(40, now - lastT);
  lastT = now;
  v *= Math.exp(-dt / DRAG);
  if (put(pos + v * dt) && Math.abs(v) > 0.02) raf = requestAnimationFrame(coast);
}
const halt = () => {
  cancelAnimationFrame(raf);
  raf = 0;
};

function down(e) {
  if (e.pointerType !== 'touch' || !e.isPrimary) return;
  mute = raf && Math.abs(v) > 0.08 ? e.timeStamp : 0;
  halt();
  id = -1;
  if (e.target.matches?.("input[type='range']")) return;
  el = scroller(e.target);
  if (!el) return;
  id = e.pointerId;
  x0 = e.clientX;
  y0 = lastY = e.clientY;
  lastT = e.timeStamp;
  pos = el.scrollTop;
  v = 0;
  on = false;
}
function move(e) {
  if (e.pointerId !== id) return;
  if (!on) {
    const dy = Math.abs(e.clientY - y0);
    if (dy < SLOP) {
      if (Math.abs(e.clientX - x0) > SLOP * 2) id = -1; // gesto horizontal
      return;
    }
    on = true;
    lastY = y0 + Math.sign(e.clientY - y0) * SLOP;
  }
  const dy = lastY - e.clientY;
  const dt = Math.max(1, e.timeStamp - lastT);
  put(pos + dy);
  v += (dy / dt - v) * Math.min(1, dt / 45);
  lastY = e.clientY;
  lastT = e.timeStamp;
}
function up(e) {
  if (e.pointerId !== id) return;
  id = -1;
  if (!on) return;
  on = false;
  mute = e.timeStamp;
  if (e.timeStamp - lastT > 70) v = 0; // se paró antes de soltar
  v = Math.max(-4, Math.min(4, v));
  lastT = performance.now();
  if (Math.abs(v) > 0.05) raf = requestAnimationFrame(coast);
}

export function initGlide() {
  addEventListener('pointerdown', down, { capture: true, passive: true });
  addEventListener('pointermove', move, { capture: true, passive: true });
  addEventListener('pointerup', up, { capture: true, passive: true });
  addEventListener('pointercancel', up, { capture: true, passive: true });
  addEventListener('click', (e) => {
    if (!mute || e.timeStamp - mute > 400) return;
    mute = 0;
    e.stopPropagation();
    e.preventDefault();
  }, true);
}
