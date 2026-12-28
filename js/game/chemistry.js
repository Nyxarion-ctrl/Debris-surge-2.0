// QUÍMICA DE LOS CHOQUES entre peligros. orbital.collide resuelve el choque físico (todas
// las piezas chocan y cambian de dirección) y, si al menos una es un peligro y el golpe es
// fuerte, llama a react() con la velocidad relativa del impacto.
//
//   meteoro + meteoro  el más ligero se hace pedazos (suelta su efecto); el otro se desvía.
//                      Si pesan parecido, se rompen los dos
//   meteoro + tóxico   el tóxico se perfora y suelta su peligro; el meteoro sigue desviado
//                      (magma o bólido: además lo prenden: llamarada)
//   meteoro + casco    roca contra blindaje: el casco recibe un golpe, el meteoro se rompe
//   meteoro + núcleo   el núcleo entra en cuenta crítica; muy fuerte, estalla. La roca se rompe
//   tóxico + tóxico    reacción química: fogonazo corrosivo que empuja lo cercano y los
//                      dos revientan
//   tóxico + casco     el contenedor revienta contra el blindaje (el casco se corroe: golpe)
//   tóxico + núcleo    el calor del núcleo prende el tóxico (revienta) y el núcleo se altera
//   casco + casco      choque de chapas: golpe a los dos y chispas
//   casco + núcleo     el núcleo se altera (cuenta crítica) y el casco recibe un golpe
//   núcleo + núcleo    los dos se alteran; muy fuerte, uno estalla y arrastra al otro
// Si el choque lo provocó el jugador (pieza lanzada), lo que se destruye puntúa como una
// expulsión (scoring.onDestroy); si fue un choque natural, se rompe sin puntos ('shatter').
import { emit } from '../core/events.js';
import { onDestroy, newChain } from './scoring.js';
import { kindOf } from './entities.js';
import { hitHulk, jolt, CRIT } from './heavyhit.js';
import { burst, ring, cloud } from './particles.js';
import { radialImpulse } from './physics.js';

const J_REACT = 0.12; // velocidad relativa mínima para que haya reacción
const J_HARD = 0.32; // golpe muy fuerte (núcleos que estallan)

// roca de la que salió (un meteoro especial tiene cuerpo propio) y si va al rojo
const rock = (d) => d.type.base ?? d.type.id;
const hot = (d) => rock(d) === 'h_magma' || rock(d) === 'h_bolide' || d.type.id === 'h_volatile';
const fam = (d) => {
  const k = kindOf(d.type);
  return k === 'meteor' || k === 'toxic' || k === 'hulk' || k === 'unstable' ? k : null;
};

// Rompe una pieza por un choque. scored: lo provocó el jugador (puntúa)
// (también la usa hazardfx.js cuando un perdigón, una púa o una gota rompe una pieza)
export function breakPiece(G, d, scored) {
  if (d.dead) return;
  if (scored && G.phase === 'playing') {
    onDestroy(G, d);
    return;
  }
  d.dead = true;
  emit('shatter', { x: d.x, y: d.y, vx: d.vx * 0.3, vy: d.vy * 0.3, r: d.r, rot: d.rot, kind: kindOf(d.type), id: d.type.id, cls: d.cls, color: d.type.color, d });
}

export function react(G, a, b, j, explode) {
  if (j < J_REACT || a.dead || b.dead) return;
  const fa = fam(a);
  const fb = fam(b);
  if (!fa && !fb) return;
  // solo un peligro: lo demás rebota (ya lo hizo la física); un meteoro rápido además
  // hace saltar chispas de la chatarra
  if (!fa || !fb) {
    const h = fa ? a : b;
    if (fam(h) === 'meteor' && j > 0.2) burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#fdba74', 4, 0.2, 0.005, 0.3);
    return;
  }
  const scored = a.pushT > 0 || b.pushT > 0;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  // ordena el par para tratar cada combinación una sola vez
  const order = ['meteor', 'toxic', 'hulk', 'unstable'];
  let [p, q] = [a, b];
  if (order.indexOf(fam(p)) > order.indexOf(fam(q))) [p, q] = [q, p];
  const key = `${fam(p)}+${fam(q)}`;
  switch (key) {
    case 'meteor+meteor': {
      const ratio = Math.max(p.mass, q.mass) / Math.min(p.mass, q.mass);
      burst(mx, my, '#fde68a', 10, 0.3, 0.006, 0.4);
      ring(mx, my, '#fdba74', 0.008, 0.25, 0.3, 0.004);
      // fuego contra hielo: magma o bólido contra el cometa → estallido de vapor
      if ((hot(p) && rock(q) === 'h_comet') || (hot(q) && rock(p) === 'h_comet')) {
        burst(mx, my, '#ffffff', 1, 0.001, 0.07, 0.2);
        cloud(mx, my, 0, 0, 0.01, 0.11, '#e2e8f0', 1.6, 0.42);
        cloud(mx, my, 0, 0, 0.01, 0.07, '#f8fafc', 1.1, 0.35);
        burst(mx, my, '#bae6fd', 12, 0.3, 0.006, 0.5);
        ring(mx, my, '#f1f5f9', 0.01, 0.4, 0.35, 0.005);
        emit('chem', { k: 'steam', x: mx, j });
      }
      if (ratio < 1.3) {
        breakPiece(G, p, scored);
        breakPiece(G, q, scored);
      } else breakPiece(G, p.mass < q.mass ? p : q, scored);
      emit('chem', { k: 'rock', x: mx, j });
      break;
    }
    case 'meteor+toxic': {
      if (hot(p)) {
        // llamarada: el producto se prende al contacto con la roca al rojo
        burst(mx, my, '#fb923c', 14, 0.3, 0.012, 0.5);
        cloud(mx, my, 0, 0, 0.01, 0.06, '#7c2d12', 1, 0.35);
      }
      burst(mx, my, '#d9f99d', 6, 0.2, 0.006, 0.4);
      breakPiece(G, q, scored);
      emit('chem', { k: 'pierce', x: mx, j });
      break;
    }
    case 'meteor+hulk':
      hitHulk(G, q, mx, my);
      burst(mx, my, '#fde68a', 12, 0.35, 0.005, 0.35);
      breakPiece(G, p, scored);
      emit('chem', { k: 'clang', x: mx, j });
      break;
    case 'meteor+unstable':
      jolt(q, CRIT.t, mx, my);
      breakPiece(G, p, scored);
      if (j > J_HARD) explode(G, q);
      emit('chem', { k: 'rock', x: mx, j });
      break;
    case 'toxic+toxic': {
      // reacción química: fogonazo corrosivo que empuja lo que hay cerca
      const R = 0.12;
      const id = scored ? p.chain || q.chain || newChain(G) : 0;
      for (const o of G.debris) {
        if (o === p || o === q || o.dead || o.state !== 'orbit') continue;
        if (radialImpulse(o, mx, my, R, 0.25) > 0) {
          o.pushT = Math.max(o.pushT, 0.6);
          if (id) o.chain = id;
        }
      }
      burst(mx, my, '#ffffff', 1, 0.001, 0.05, 0.12);
      burst(mx, my, '#bef264', 16, 0.32, 0.01, 0.55);
      burst(mx, my, '#facc15', 8, 0.25, 0.008, 0.45);
      ring(mx, my, '#d9f99d', 0.01, R / 0.3, 0.3, 0.006);
      cloud(mx, my, 0, 0, 0.01, R * 0.7, '#65a30d', 1.3, 0.4);
      breakPiece(G, p, scored);
      breakPiece(G, q, scored);
      emit('chem', { k: 'acid', x: mx, j });
      break;
    }
    case 'toxic+hulk':
      hitHulk(G, q, mx, my);
      cloud(mx, my, 0, 0, 0.006, 0.04, '#84cc16', 1, 0.35);
      breakPiece(G, p, scored);
      emit('chem', { k: 'pierce', x: mx, j });
      break;
    case 'toxic+unstable':
      jolt(q, CRIT.t, mx, my);
      burst(mx, my, '#fb7185', 10, 0.3, 0.008, 0.4);
      burst(mx, my, '#bef264', 8, 0.25, 0.008, 0.4);
      breakPiece(G, p, scored);
      emit('chem', { k: 'acid', x: mx, j });
      break;
    case 'hulk+hulk':
      hitHulk(G, p, mx, my);
      hitHulk(G, q, mx, my);
      burst(mx, my, '#fde68a', 14, 0.4, 0.005, 0.35);
      emit('chem', { k: 'clang', x: mx, j });
      break;
    case 'hulk+unstable':
      hitHulk(G, p, mx, my);
      jolt(q, CRIT.t, mx, my);
      if (j > J_HARD * 1.3) explode(G, q);
      emit('chem', { k: 'clang', x: mx, j });
      break;
    case 'unstable+unstable':
      jolt(p, CRIT.t, mx, my);
      jolt(q, CRIT.t, mx, my);
      if (j > J_HARD) explode(G, p); // su onda alcanza al otro (ya en cuenta crítica)
      emit('chem', { k: 'zap', x: mx, j });
      break;
  }
}
