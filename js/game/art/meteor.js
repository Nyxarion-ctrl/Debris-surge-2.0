// Peligro METEORO — rocas que entran en trayectoria balística hacia el planeta (naranja).
// Cada tipo es un meteorito distinto de verdad: condrita, hierro, palasita, carbonáceo,
// cometa, basalto fundido, binario de contacto y bólido. 8 diseños.
import { TAU, poly, circle, jag, radial, halo, stroke, line, cracks } from './kit.js';

// Contorno de roca suave (curvas por los puntos medios: nada de polígono duro)
function rockPath(g, pts, begin = true) {
  const n = pts.length / 2;
  if (begin) g.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = i % n;
    const b = (i + 1) % n;
    const mx = (pts[a * 2] + pts[b * 2]) / 2;
    const my = (pts[a * 2 + 1] + pts[b * 2 + 1]) / 2;
    if (i === 0) g.moveTo(mx, my);
    else g.quadraticCurveTo(pts[a * 2], pts[a * 2 + 1], mx, my);
  }
  g.closePath();
}

function rock(rnd, n, rough, sx = 1, sy = 1) {
  return jag(rnd, n, rough, sx, sy);
}

// Cráteres con borde iluminado arriba-izquierda y fondo en sombra
function craters(g, rnd, n, rMin, rMax, rim, spread = 1.3) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * spread;
    const y = (rnd() - 0.5) * spread;
    const r = rMin + rnd() * (rMax - rMin);
    circle(g, x, y, r);
    g.fillStyle = radial(g, x + r * 0.25, y + r * 0.25, r, [[0, 'rgba(0,0,0,.5)'], [0.8, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]);
    g.fill();
    g.beginPath();
    g.arc(x, y, r, Math.PI * 0.15, Math.PI * 1.05);
    g.strokeStyle = rim;
    g.lineWidth = r * 0.22;
    g.stroke();
  }
}

// Cara caliente: el lado que entra en la atmósfera brilla (dirección -x local)
function heatFace(g, a, col = '253,186,116') {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(-1, 0, 0.3, 0);
  gr.addColorStop(0, `rgba(${col},${a})`);
  gr.addColorStop(0.35, `rgba(${col},${a * 0.35})`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr;
  g.fillRect(-1.2, -1.2, 2.4, 2.4);
  g.restore();
}

// Grietas de lava con núcleo blanco y halo naranja
function lava(g, rnd, x, y, len, n, within, w = 0.05) {
  cracks(g, rnd, x, y, len, n, 'rgba(249,115,22,.55)', w * 2.4, within);
  cracks(g, rnd, x, y, len, n, '#fdba74', w, within);
}

export const METEOR = {
  // Guijarro de condrita: pequeño, alargado y muy rápido
  h_pebble(g, rnd, lw) {
    halo(g, '#fdba74', 0.3, 1.25);
    const pts = rock(rnd, 9, 0.22, 1, 0.68);
    rockPath(g, pts);
    g.fillStyle = radial(g, -0.3, -0.3, 1.2, [[0, '#a8a29e'], [0.5, '#57534e'], [1, '#1c1917']]);
    g.fill();
    g.save();
    rockPath(g, pts);
    g.clip();
    // Cóndrulos: granos redondeados claros
    for (let i = 0; i < 16; i++) {
      circle(g, (rnd() - 0.5) * 1.7, (rnd() - 0.5) * 1.1, 0.03 + rnd() * 0.05);
      g.fillStyle = `rgba(231,229,228,${0.25 + rnd() * 0.3})`;
      g.fill();
    }
    craters(g, rnd, 2, 0.1, 0.18, 'rgba(231,229,228,.35)', 1.1);
    heatFace(g, 0.9);
    g.restore();
    rockPath(g, pts);
    stroke(g, 'rgba(253,186,116,.75)', lw * 1.2);
  },

  // Meteorito metálico (hierro-níquel): regmagliptos y cara cortada con Widmanstätten
  h_iron(g, rnd, lw) {
    halo(g, '#fcd34d', 0.3, 1.3);
    const pts = rock(rnd, 11, 0.16, 1, 0.85);
    rockPath(g, pts);
    g.fillStyle = radial(g, -0.35, -0.35, 1.25, [[0, '#a1a1aa'], [0.45, '#3f3f46'], [1, '#09090b']]);
    g.fill();
    g.save();
    rockPath(g, pts);
    g.clip();
    // Regmagliptos: hoyuelos tipo "huella de pulgar"
    for (let i = 0; i < 9; i++) {
      const x = (rnd() - 0.5) * 1.5;
      const y = (rnd() - 0.5) * 1.3;
      g.beginPath();
      g.ellipse(x, y, 0.13 + rnd() * 0.08, 0.08 + rnd() * 0.05, rnd() * Math.PI, 0, TAU);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fill();
      g.strokeStyle = 'rgba(228,228,231,.3)';
      g.lineWidth = lw * 0.8;
      g.stroke();
    }
    // Cara cortada y pulida con patrón de Widmanstätten
    const cut = [0.05, -0.15, 0.7, -0.35, 0.85, 0.25, 0.25, 0.5];
    poly(g, cut);
    g.fillStyle = radial(g, 0.45, 0, 0.7, [[0, '#f4f4f5'], [1, '#a1a1aa']]);
    g.fill();
    g.save();
    poly(g, cut);
    g.clip();
    g.strokeStyle = 'rgba(63,63,70,.38)';
    g.lineWidth = lw * 0.7;
    g.beginPath();
    for (const ang of [0, Math.PI / 3, -Math.PI / 3]) {
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      for (let k = -1; k <= 1; k += 0.16) {
        g.moveTo(0.45 + ca * -1 - sa * k, 0.05 + sa * -1 + ca * k);
        g.lineTo(0.45 + ca * 1 - sa * k, 0.05 + sa * 1 + ca * k);
      }
    }
    g.stroke();
    g.restore();
    // Decoloración térmica azul-dorada en el borde de ataque
    heatFace(g, 0.75, '252,211,77');
    g.restore();
    rockPath(g, pts);
    stroke(g, 'rgba(252,211,77,.7)', lw * 1.2);
  },

  // Palasita: matriz metálica con cristales de olivino verde-dorado
  h_pallasite(g, rnd, lw) {
    halo(g, '#fde68a', 0.3, 1.3);
    const pts = rock(rnd, 10, 0.2);
    rockPath(g, pts);
    g.fillStyle = radial(g, -0.3, -0.3, 1.2, [[0, '#e4e4e7'], [0.45, '#71717a'], [1, '#18181b']]);
    g.fill();
    g.save();
    rockPath(g, pts);
    g.clip();
    // Cristales de olivino (translúcidos, facetados)
    for (let i = 0; i < 11; i++) {
      const x = (rnd() - 0.5) * 1.6;
      const y = (rnd() - 0.5) * 1.6;
      const s = 0.12 + rnd() * 0.13;
      const c = [];
      const k = 5 + ((rnd() * 2) | 0);
      for (let j = 0; j < k; j++) {
        const a = (j / k) * TAU + rnd() * 0.4;
        const r = s * (0.7 + rnd() * 0.3);
        c.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      poly(g, c);
      g.fillStyle = radial(g, x - s * 0.3, y - s * 0.3, s * 1.3, [[0, '#fef9c3'], [0.4, rnd() < 0.5 ? '#a3e635' : '#eab308'], [1, '#365314']]);
      g.fill();
      poly(g, c);
      stroke(g, 'rgba(24,24,27,.6)', lw * 0.7);
    }
    heatFace(g, 0.6);
    g.restore();
    rockPath(g, pts);
    stroke(g, 'rgba(253,230,138,.7)', lw * 1.2);
  },

  // Condrita carbonácea: casi negra, frágil, con inclusiones blancas
  h_carbon(g, rnd, lw) {
    halo(g, '#fb923c', 0.25, 1.3);
    const pts = rock(rnd, 12, 0.3);
    rockPath(g, pts);
    g.fillStyle = radial(g, -0.35, -0.35, 1.25, [[0, '#44403c'], [0.5, '#1c1917'], [1, '#050404']]);
    g.fill();
    g.save();
    rockPath(g, pts);
    g.clip();
    // Inclusiones de calcio-aluminio (manchas blancas irregulares)
    for (let i = 0; i < 7; i++) {
      const x = (rnd() - 0.5) * 1.5;
      const y = (rnd() - 0.5) * 1.5;
      poly(g, jag(rnd, 6, 0.4, 0.07 + rnd() * 0.06, 0.05 + rnd() * 0.05).map((v, j) => v + (j % 2 ? y : x)));
      g.fillStyle = 'rgba(245,245,244,.55)';
      g.fill();
    }
    craters(g, rnd, 4, 0.1, 0.22, 'rgba(168,162,158,.35)');
    // Costra de fusión agrietada
    cracks(g, rnd, 0.1, 0.1, 1.4, 4, 'rgba(0,0,0,.6)', lw * 1.2);
    heatFace(g, 0.8, '251,146,60');
    g.restore();
    rockPath(g, pts);
    stroke(g, 'rgba(251,146,60,.7)', lw * 1.2);
  },

  // Fragmento de cometa: hielo sucio que se sublima en chorros
  h_comet(g, rnd, lw) {
    halo(g, '#7dd3fc', 0.35, 1.4);
    const pts = rock(rnd, 11, 0.26, 1, 0.9);
    rockPath(g, pts);
    g.fillStyle = radial(g, -0.3, -0.35, 1.25, [[0, '#f0f9ff'], [0.4, '#93c5fd'], [0.8, '#1e3a5f'], [1, '#0b1220']]);
    g.fill();
    g.save();
    rockPath(g, pts);
    g.clip();
    // Polvo oscuro incrustado en el hielo
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - 0.5) * 1.5;
      const y = (rnd() - 0.5) * 1.5;
      g.fillStyle = radial(g, x, y, 0.3, [[0, 'rgba(41,37,36,.7)'], [1, 'rgba(41,37,36,0)']]);
      g.fillRect(x - 0.3, y - 0.3, 0.6, 0.6);
    }
    // Brillos de escarcha
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 12; i++) {
      circle(g, (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 1.6, 0.012 + rnd() * 0.02);
      g.fill();
    }
    // Fisuras azules en el hielo
    cracks(g, rnd, -0.1, 0, 1.1, 3, 'rgba(14,165,233,.6)', lw);
    g.restore();
    // Bocas de los chorros (sublimación)
    for (const [x, y] of [[-0.5, -0.45], [0.55, -0.35]]) {
      circle(g, x, y, 0.08);
      g.fillStyle = '#0c4a6e';
      g.fill();
      halo(g, '#e0f2fe', 0.8, 0.3, x, y);
    }
    rockPath(g, pts);
    stroke(g, 'rgba(125,211,252,.8)', lw * 1.2);
  },

  // Basalto en fusión: roca oscura con una red de grietas de magma
  h_magma(g, rnd, lw) {
    halo(g, '#f97316', 0.4, 1.4);
    const pts = rock(rnd, 12, 0.24);
    rockPath(g, pts);
    g.fillStyle = radial(g, -0.35, -0.35, 1.25, [[0, '#57534e'], [0.45, '#292524'], [1, '#0c0a09']]);
    g.fill();
    const within = (c) => rockPath(c, pts);
    g.save();
    rockPath(g, pts);
    g.clip();
    // Placas de corteza separadas por magma
    craters(g, rnd, 3, 0.1, 0.2, 'rgba(168,162,158,.3)');
    // Charcos fundidos
    for (const [x, y, r] of [[-0.35, 0.3, 0.16], [0.4, -0.35, 0.14], [0.1, 0.05, 0.1]]) {
      circle(g, x, y, r);
      g.fillStyle = radial(g, x, y, r, [[0, '#fff7ed'], [0.35, '#fb923c'], [0.8, '#c2410c'], [1, 'rgba(124,45,18,0)']]);
      g.fill();
    }
    g.restore();
    lava(g, rnd, 0.1, 0.05, 1.3, 5, within, lw * 1.4);
    g.save();
    rockPath(g, pts);
    g.clip();
    heatFace(g, 0.7, '249,115,22');
    g.restore();
    rockPath(g, pts);
    stroke(g, 'rgba(249,115,22,.85)', lw * 1.4);
  },

  // Binario de contacto: dos rocas soldadas por un cuello estrecho
  h_binary(g, rnd, lw) {
    halo(g, '#fb923c', 0.3, 1.35);
    g.rotate(0.3);
    const A = rock(rnd, 10, 0.18, 0.55, 0.5).map((v, i) => v + (i % 2 ? 0 : -0.42));
    const B = rock(rnd, 10, 0.18, 0.48, 0.44).map((v, i) => v + (i % 2 ? 0.04 : 0.48));
    const both = (c) => {
      rockPath(c, A);
      rockPath(c, B, false);
    };
    // Cuello de unión
    g.beginPath();
    g.ellipse(0.02, 0.02, 0.32, 0.22, 0, 0, TAU);
    g.fillStyle = '#44403c';
    g.fill();
    for (const [P, cx] of [[A, -0.42], [B, 0.48]]) {
      rockPath(g, P);
      g.fillStyle = radial(g, cx - 0.2, -0.2, 0.8, [[0, '#a8a29e'], [0.5, '#57534e'], [1, '#1c1917']]);
      g.fill();
    }
    g.save();
    rockPath(g, A);
    g.clip();
    craters(g, rnd, 3, 0.07, 0.14, 'rgba(231,229,228,.35)', 0.9);
    g.restore();
    g.save();
    rockPath(g, B);
    g.clip();
    craters(g, rnd, 2, 0.06, 0.12, 'rgba(231,229,228,.35)', 0.8);
    g.restore();
    // Grieta de tensión en el cuello con brillo de calor
    line(g, [0.02, -0.2, 0.06, 0, 0.0, 0.22], 'rgba(249,115,22,.7)', 0.06);
    line(g, [0.02, -0.2, 0.06, 0, 0.0, 0.22], '#fed7aa', lw * 1.1);
    g.save();
    both(g);
    g.clip();
    heatFace(g, 0.7);
    g.restore();
    rockPath(g, A);
    stroke(g, 'rgba(251,146,60,.75)', lw * 1.2);
    rockPath(g, B);
    stroke(g, 'rgba(251,146,60,.75)', lw * 1.2);
  },

  // Bólido: roca enorme con la costra de fusión reventada y el interior al rojo vivo
  h_bolide(g, rnd, lw) {
    halo(g, '#f97316', 0.45, 1.5);
    const pts = rock(rnd, 14, 0.2);
    rockPath(g, pts);
    g.fillStyle = radial(g, 0, 0, 1, [[0, '#fff7ed'], [0.35, '#fb923c'], [0.7, '#9a3412'], [1, '#431407']]);
    g.fill();
    // Placas de costra negra sobre el núcleo incandescente
    g.save();
    rockPath(g, pts);
    g.clip();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rnd() * 0.3;
      const d = 0.35 + rnd() * 0.45;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const plate = jag(rnd, 7, 0.3, 0.32 + rnd() * 0.12, 0.26 + rnd() * 0.1).map((v, j) => v + (j % 2 ? y : x));
      rockPath(g, plate);
      g.fillStyle = radial(g, x - 0.15, y - 0.15, 0.5, [[0, '#57534e'], [0.6, '#1c1917'], [1, '#0c0a09']]);
      g.fill();
      rockPath(g, plate);
      stroke(g, 'rgba(253,186,116,.65)', lw * 0.9);
    }
    craters(g, rnd, 3, 0.08, 0.15, 'rgba(168,162,158,.3)');
    heatFace(g, 0.85, '255,237,213');
    g.restore();
    rockPath(g, pts);
    stroke(g, 'rgba(249,115,22,.9)', lw * 1.6);
  },
};
