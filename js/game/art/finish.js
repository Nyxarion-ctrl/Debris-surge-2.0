// ACABADO DE LAS PIEZAS VALIOSAS · especial, ancestral y legendario
//
// Su dibujo no cambia: se pinta aparte una vez y, al hornearlo, se le da la misma luz que al resto
// de la chatarra (arriba a la izquierda), su contorno de tinta, un filo del color de su familia y
// un aura. En partida no cuesta nada. Los brillos sueltos del dibujo se quedan fuera: ahora los
// pone su vida (art/relics.js).
import { halo, noHalo } from './kit.js';

const sheets = [];
function sheet(i, w) {
  const c = (sheets[i] ??= document.createElement('canvas'));
  if (c.width !== w) c.width = c.height = w;
  const g = c.getContext('2d', i === 2 ? { willReadFrequently: true } : undefined);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, w, w);
  return g;
}
const LINE = 0.045; // grosor máximo de los trazos finos: en pequeño, los glifos eran borrones

export function finish(arts, { rim, aura = rim, glow = 0.24, sharp = [] }) {
  const out = {};
  for (const id in arts) out[id] = (g, rnd, lw, v) => {
    const w = g.canvas.width;
    const m = g.getTransform();
    const a = sheet(0, w);
    a.save();
    a.setTransform(m);
    noHalo(true);
    arts[id](a, rnd, Math.min(lw, LINE), v);
    noHalo(false);
    a.restore();
    a.setTransform(m);
    a.globalCompositeOperation = 'source-atop';
    const gr = a.createLinearGradient(-0.7, -0.75, 0.7, 0.8);
    for (const [t, c] of [[0, 'rgba(255,255,255,.26)'], [0.42, 'rgba(255,255,255,0)'], [0.6, 'rgba(4,2,20,0)'], [1, 'rgba(4,2,20,.28)']]) gr.addColorStop(t, c);
    a.fillStyle = gr;
    a.fillRect(-2, -2, 4, 4);
    halo(g, aura[id] ?? aura, glow, 1.5);
    let shape = sheets[0]; // su silueta (sharp: solo lo macizo, sin los haces de luz del dibujo)
    if (sharp.includes(id)) {
      const s = sheet(2, w);
      s.drawImage(shape, 0, 0);
      shape = sheets[2];
      const D = s.getImageData(0, 0, w, w);
      for (let i = 3; i < D.data.length; i += 4) D.data[i] = (D.data[i] - 200) * 5;
      s.putImageData(D, 0, 0);
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const [c, r] of [[rim[id] ?? rim, 0.05], ['#05070f', 0.024]]) { // ensanchada
      const b = sheet(1, w);
      b.drawImage(shape, 0, 0);
      b.globalCompositeOperation = 'source-in';
      b.fillStyle = c;
      b.fillRect(0, 0, w, w);
      for (let i = 0; i < 8; i++) g.drawImage(sheets[1], Math.cos((i / 8) * Math.PI * 2) * r * m.a, Math.sin((i / 8) * Math.PI * 2) * r * m.a);
    }
    g.drawImage(sheets[0], 0, 0);
    g.restore();
  };
  return out;
}
