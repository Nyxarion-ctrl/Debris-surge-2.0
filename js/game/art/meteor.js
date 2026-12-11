// Peligro METEORO — rocas reales que entran en trayectoria balística hacia el planeta.
// Rediseño: aspecto de roca natural (sin contornos de color ni brillos de fantasía).
// Una sola receta de roca para todos y una identidad mineral propia para cada uno:
//   · silueta irregular propia (lóbulos grandes + rugosidad fina), nada de círculos
//   · luz desde arriba-izquierda: volumen con degradado, caras talladas, sombra propia
//   · superficie: moteado de textura, cráteres con borde iluminado y fondo en sombra,
//     grietas finas; borde con luz de contorno solo del lado iluminado
//   · colores de rocas reales: condrita, hierro, palasita, carbonácea, hielo sucio,
//     basalto caliente, binario de contacto y bólido con costra de fusión
// Los tamaños (pequeño · mediano · grande) los da hazardfx.js por clase sobre cada diseño.
import { TAU, circle, radial } from './kit.js';

// Silueta: lóbulos de baja frecuencia + rugosidad fina (cada diseño con su forma)
function shape(rnd, n, lobes, rough, sx = 1, sy = 1, ph = 0) {
  const pts = [];
  const lo = Array.from({ length: lobes.length }, () => rnd() * TAU);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + ph;
    let r = 1;
    lobes.forEach((amp, k) => (r += amp * Math.sin(a * (k + 2) + lo[k])));
    r *= 1 - rough * rnd();
    pts.push(Math.cos(a) * r * sx, Math.sin(a) * r * sy);
  }
  // normaliza para que la roca llene su radio (0,96)
  let m = 0;
  for (let i = 0; i < pts.length; i += 2) m = Math.max(m, Math.hypot(pts[i], pts[i + 1]));
  return pts.map((v) => (v / m) * 0.96);
}

function path(g, pts) {
  const n = pts.length / 2;
  g.beginPath();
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

// Recorta un polígono [x,y,…] con el semiplano (p − m)·n ≤ 0 (celdas de Voronoi)
function clipHalf(pts, mx, my, nx, ny) {
  const out = [];
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = pts[i * 2];
    const ay = pts[i * 2 + 1];
    const bx = pts[((i + 1) % n) * 2];
    const by = pts[((i + 1) % n) * 2 + 1];
    const da = (ax - mx) * nx + (ay - my) * ny;
    const db = (bx - mx) * nx + (by - my) * ny;
    if (da <= 0) out.push(ax, ay);
    if (da * db < 0) {
      const t = da / (da - db);
      out.push(ax + (bx - ax) * t, ay + (by - ay) * t);
    }
  }
  return out;
}

// Cuerpo de roca completo. C = [luz, medio, sombra, moteado claro, moteado oscuro]
function rock(g, rnd, pts, C, o = {}) {
  // sombra de contacto muy suave (separa la roca del fondo sin halo de color)
  g.save();
  g.translate(0.04, 0.05);
  path(g, pts);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fill();
  g.restore();

  path(g, pts);
  g.fillStyle = radial(g, -0.38, -0.42, 1.55, [[0, C[0]], [0.42, C[1]], [1, C[2]]]);
  g.fill();
  g.save();
  path(g, pts);
  g.clip();
  // caras talladas: planos de fractura algo más claros u oscuros
  for (let i = 0; i < (o.facets ?? 4); i++) {
    const a = rnd() * TAU;
    const cx = Math.cos(a) * 0.45;
    const cy = Math.sin(a) * 0.45;
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const b = a + (k - 1.5) * 0.7 + (rnd() - 0.5) * 0.3;
      g.lineTo(cx + Math.cos(b) * (0.35 + rnd() * 0.25), cy + Math.sin(b) * (0.35 + rnd() * 0.25));
    }
    g.closePath();
    const lit = Math.cos(a + 2.35) > 0; // cara mirando a la luz
    g.fillStyle = lit ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.13)';
    g.fill();
  }
  // moteado de textura (granos minerales)
  for (let i = 0; i < (o.speck ?? 60); i++) {
    const x = (rnd() - 0.5) * 2;
    const y = (rnd() - 0.5) * 2;
    const r = 0.012 + rnd() * 0.035;
    circle(g, x, y, r);
    g.fillStyle = rnd() < 0.5 ? C[3] : C[4];
    g.fill();
  }
  if (o.inside) o.inside(g);
  // cráteres: fondo en sombra del lado de la luz, borde iluminado del lado opuesto
  for (let i = 0; i < (o.craters ?? 3); i++) {
    const a = rnd() * TAU;
    const d = rnd() * 0.55;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const r = (o.crMin ?? 0.08) + rnd() * ((o.crMax ?? 0.2) - (o.crMin ?? 0.08));
    circle(g, x, y, r);
    g.fillStyle = radial(g, x - r * 0.3, y - r * 0.3, r * 1.1, [[0, 'rgba(0,0,0,.42)'], [0.7, 'rgba(0,0,0,.2)'], [1, 'rgba(0,0,0,0)']]);
    g.fill();
    g.beginPath();
    g.arc(x, y, r, Math.PI * 0.05, Math.PI * 0.95);
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = r * 0.24;
    g.stroke();
    g.beginPath();
    g.arc(x, y, r * 1.02, Math.PI * 1.1, Math.PI * 1.85);
    g.strokeStyle = 'rgba(0,0,0,.25)';
    g.lineWidth = r * 0.16;
    g.stroke();
  }
  // grietas finas
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineCap = 'round';
  g.lineWidth = 0.022;
  g.beginPath();
  for (let i = 0; i < (o.cracks ?? 2); i++) {
    let x = (rnd() - 0.5) * 0.9;
    let y = (rnd() - 0.5) * 0.9;
    let a = rnd() * TAU;
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      a += (rnd() - 0.5) * 1.2;
      x += Math.cos(a) * 0.12;
      y += Math.sin(a) * 0.12;
      g.lineTo(x, y);
    }
  }
  g.stroke();
  // sombra propia (lado opuesto a la luz)
  g.fillStyle = radial(g, -0.5, -0.55, 2, [[0.45, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]);
  g.fillRect(-1.2, -1.2, 2.4, 2.4);
  if (o.over) o.over(g);
  g.restore();
  // borde: oscuro fino y luz de contorno solo arriba-izquierda
  path(g, pts);
  g.strokeStyle = 'rgba(0,0,0,.55)';
  g.lineWidth = 0.03;
  g.stroke();
  g.save();
  path(g, pts);
  g.clip();
  path(g, pts);
  const rl = g.createLinearGradient(-0.9, -0.9, 0.3, 0.3);
  rl.addColorStop(0, o.rim ?? 'rgba(255,255,255,.4)');
  rl.addColorStop(1, 'rgba(255,255,255,0)');
  g.strokeStyle = rl;
  g.lineWidth = 0.07;
  g.stroke();
  g.restore();
}

// Calor de entrada atmosférica: el frente (-x local, contra la marcha) se pone al rojo
function heat(g, pts, a, col = '251,146,60') {
  g.save();
  path(g, pts);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createLinearGradient(-1, 0, 0.35, 0);
  gr.addColorStop(0, `rgba(${col},${a})`);
  gr.addColorStop(0.4, `rgba(${col},${a * 0.3})`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr;
  g.fillRect(-1.2, -1.2, 2.4, 2.4);
  g.restore();
}

export const METEOR = {
  // Condrita ordinaria: canto gris-beige algo alargado, con cóndrulos claros
  h_pebble(g, rnd) {
    const p = shape(rnd, 28, [0.07, 0.05], 0.05, 1, 0.8);
    rock(g, rnd, p, ['#bcb5ab', '#857c72', '#2a2622', 'rgba(232,226,214,.22)', 'rgba(40,34,28,.25)'], {
      craters: 2, crMin: 0.07, crMax: 0.15, cracks: 1,
      inside(g2) {
        for (let i = 0; i < 9; i++) {
          circle(g2, (rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1, 0.03 + rnd() * 0.03);
          g2.fillStyle = 'rgba(245,240,230,.35)';
          g2.fill();
        }
      },
    });
  },

  // Sideritos (hierro-níquel): gris oscuro metálico con «huellas dactilares»
  // (regmaglitos) de la fusión y manchas de óxido
  h_iron(g, rnd) {
    const p = shape(rnd, 30, [0.09, 0.06, 0.03], 0.04, 1, 0.88);
    rock(g, rnd, p, ['#a8a29e', '#5b5651', '#17150f', 'rgba(220,220,225,.18)', 'rgba(20,18,14,.3)'], {
      craters: 0, cracks: 0, speck: 30,
      rim: 'rgba(240,240,245,.55)',
      inside(g2) {
        // regmaglitos: hoyuelos ovales poco profundos
        for (let i = 0; i < 7; i++) {
          const x = (rnd() - 0.5) * 1.2;
          const y = (rnd() - 0.5) * 1.1;
          g2.save();
          g2.translate(x, y);
          g2.rotate(rnd() * TAU);
          g2.scale(1, 0.62);
          circle(g2, 0, 0, 0.13 + rnd() * 0.07);
          g2.fillStyle = radial(g2, -0.04, -0.04, 0.2, [[0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]);
          g2.fill();
          g2.restore();
        }
        // óxido
        for (let i = 0; i < 4; i++) {
          circle(g2, (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2, 0.08 + rnd() * 0.1);
          g2.fillStyle = 'rgba(146,64,14,.28)';
          g2.fill();
        }
      },
      over(g2) {
        // brillo metálico suave
        g2.fillStyle = radial(g2, -0.35, -0.4, 0.5, [[0, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]);
        g2.fillRect(-1, -1, 2, 2);
      },
    });
  },

  // Palasita: matriz metálica oscura con cristales de olivino verde oliva traslúcidos
  h_pallasite(g, rnd) {
    const p = shape(rnd, 30, [0.08, 0.07], 0.06, 0.95, 1);
    rock(g, rnd, p, ['#8a8580', '#4a4642', '#14120f', 'rgba(210,210,200,.15)', 'rgba(15,12,10,.3)'], {
      craters: 1, cracks: 1, speck: 25,
      inside(g2) {
        for (let i = 0; i < 11; i++) {
          const x = (rnd() - 0.5) * 1.4;
          const y = (rnd() - 0.5) * 1.4;
          const r = 0.06 + rnd() * 0.08;
          g2.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * TAU + rnd() * 0.5;
            g2.lineTo(x + Math.cos(a) * r * (0.7 + rnd() * 0.4), y + Math.sin(a) * r * (0.7 + rnd() * 0.4));
          }
          g2.closePath();
          g2.fillStyle = radial(g2, x - r * 0.3, y - r * 0.3, r * 1.3, [[0, 'rgba(214,211,120,.85)'], [0.6, 'rgba(132,140,52,.75)'], [1, 'rgba(58,62,20,.8)']]);
          g2.fill();
        }
      },
    });
  },

  // Condrita carbonácea: casi negra, mate y desmenuzable, con inclusiones blancas
  h_carbon(g, rnd) {
    const p = shape(rnd, 34, [0.1, 0.08, 0.05], 0.12, 1, 0.92);
    rock(g, rnd, p, ['#5a524b', '#2f2a26', '#0b0908', 'rgba(140,130,120,.14)', 'rgba(0,0,0,.35)'], {
      craters: 3, crMin: 0.06, crMax: 0.14, cracks: 3, facets: 6,
      rim: 'rgba(220,210,200,.25)',
      inside(g2) {
        for (let i = 0; i < 6; i++) {
          circle(g2, (rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1.3, 0.02 + rnd() * 0.025);
          g2.fillStyle = 'rgba(240,236,226,.6)';
          g2.fill();
        }
      },
    });
  },

  // Fragmento de cometa: hielo sucio gris azulado, escarcha blanca en las cimas
  h_comet(g, rnd) {
    const p = shape(rnd, 30, [0.11, 0.06], 0.07, 1.05, 0.85);
    rock(g, rnd, p, ['#d4dbe4', '#7d8a9b', '#1d2633', 'rgba(255,255,255,.22)', 'rgba(30,40,55,.28)'], {
      craters: 2, crMin: 0.1, crMax: 0.18, cracks: 2,
      rim: 'rgba(230,245,255,.6)',
      inside(g2) {
        for (let i = 0; i < 5; i++) {
          const x = -0.2 + (rnd() - 0.5) * 1.1;
          const y = -0.25 + (rnd() - 0.5) * 0.9;
          circle(g2, x, y, 0.1 + rnd() * 0.12);
          g2.fillStyle = 'rgba(248,250,252,.35)';
          g2.fill();
        }
        // polvo oscuro
        for (let i = 0; i < 4; i++) {
          circle(g2, (rnd() - 0.2) * 1.1, (rnd() - 0.2) * 1.1, 0.08 + rnd() * 0.12);
          g2.fillStyle = 'rgba(55,48,40,.25)';
          g2.fill();
        }
      },
    });
  },

  // Magma: corteza de basalto partida en placas que flotan sobre roca fundida. Entre las
  // placas corren canales de lava (núcleo amarillo, borde rojo), cada placa tiene su piel
  // enfriándose al rojo oscuro en el borde, ceniza encima y dos lagos de lava abiertos.
  // La cara de avance está al rojo y quedan gotas fundidas detrás.
  h_magma(g, rnd) {
    const p = shape(rnd, 32, [0.09, 0.07, 0.04], 0.07, 1, 0.95);
    // sombra de contacto
    g.save();
    g.translate(0.04, 0.05);
    path(g, p);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fill();
    g.restore();
    // resplandor de calor alrededor (tenue, del color de la lava)
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = radial(g, -0.15, 0, 1.55, [[0.45, 'rgba(234,88,12,.32)'], [0.75, 'rgba(185,28,28,.12)'], [1, 'rgba(185,28,28,0)']]);
    g.fillRect(-1.6, -1.6, 3.2, 3.2);
    g.restore();
    g.save();
    path(g, p);
    g.clip();
    // lecho de roca fundida: más caliente hacia el frente (-x) y el centro
    g.fillStyle = radial(g, -0.25, 0.05, 1.25, [[0, '#fff1c2'], [0.22, '#fdba74'], [0.5, '#f97316'], [0.78, '#c2410c'], [1, '#7f1d1d']]);
    g.fillRect(-1.2, -1.2, 2.4, 2.4);
    // corrientes en la lava: vetas más claras
    g.strokeStyle = 'rgba(254,240,200,.45)';
    g.lineWidth = 0.03;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 7; i++) {
      let x = (rnd() - 0.5) * 1.6;
      let y = (rnd() - 0.5) * 1.6;
      let a = rnd() * TAU;
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) {
        a += (rnd() - 0.5) * 0.9;
        x += Math.cos(a) * 0.16;
        y += Math.sin(a) * 0.16;
        g.lineTo(x, y);
      }
    }
    g.stroke();
    // placas de corteza (celdas de Voronoi encogidas: los huecos son los canales)
    const seeds = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rnd() * 0.5;
      const d = i === 0 ? 0.1 : 0.45 + rnd() * 0.4;
      seeds.push([Math.cos(a) * d, Math.sin(a) * d]);
    }
    const lit = radial(g, -0.42, -0.46, 1.7, [[0, '#6f665e'], [0.4, '#3a332e'], [1, '#0b0908']]);
    seeds.forEach(([sx, sy], i) => {
      let poly = [-1.3, -1.3, 1.3, -1.3, 1.3, 1.3, -1.3, 1.3];
      seeds.forEach(([tx, ty], j) => {
        if (j !== i) poly = clipHalf(poly, (sx + tx) / 2, (sy + ty) / 2, tx - sx, ty - sy);
      });
      if (poly.length < 6) return;
      const sc = (k) => poly.map((v, n) => (n % 2 ? sy : sx) + (v - (n % 2 ? sy : sx)) * k);
      // piel que se enfría: rojo oscuro en el borde de la placa
      path(g, sc(0.93));
      g.fillStyle = 'rgba(127,29,29,.95)';
      g.fill();
      path(g, sc(0.88));
      g.fillStyle = 'rgba(60,18,10,.98)';
      g.fill();
      const inner = sc(0.84);
      path(g, inner);
      g.fillStyle = lit;
      g.fill();
      g.save();
      path(g, inner);
      g.clip();
      // vesículas (burbujas de gas congeladas) y ceniza clara
      for (let k = 0; k < 9; k++) {
        circle(g, sx + (rnd() - 0.5) * 0.7, sy + (rnd() - 0.5) * 0.7, 0.012 + rnd() * 0.022);
        g.fillStyle = rnd() < 0.55 ? 'rgba(0,0,0,.4)' : 'rgba(190,180,170,.18)';
        g.fill();
      }
      // grieta fina al rojo dentro de algunas placas
      if (i % 3 === 1) {
        g.strokeStyle = 'rgba(251,146,60,.85)';
        g.lineWidth = 0.018;
        g.beginPath();
        let x = sx;
        let y = sy;
        let a = rnd() * TAU;
        g.moveTo(x, y);
        for (let k = 0; k < 3; k++) {
          a += (rnd() - 0.5) * 1.1;
          x += Math.cos(a) * 0.11;
          y += Math.sin(a) * 0.11;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      // luz del lado iluminado de la placa (relieve)
      g.strokeStyle = 'rgba(255,230,210,.14)';
      g.lineWidth = 0.025;
      path(g, inner);
      g.stroke();
      g.restore();
    });
    // lagos de lava abiertos (posiciones fijas: las animaciones los hacen respirar)
    for (const [x, y, r] of [[-0.3, 0.28, 0.17], [0.36, -0.3, 0.13]]) {
      circle(g, x, y, r * 1.25);
      g.fillStyle = 'rgba(90,20,10,.9)';
      g.fill();
      circle(g, x, y, r);
      g.fillStyle = radial(g, x - r * 0.25, y - r * 0.25, r * 1.1, [[0, '#fffbe6'], [0.35, '#fde68a'], [0.7, '#f97316'], [1, '#b91c1c']]);
      g.fill();
      // costra flotando en el lago
      circle(g, x + r * 0.35, y + r * 0.2, r * 0.28);
      g.fillStyle = 'rgba(40,14,8,.85)';
      g.fill();
    }
    // sombra propia: solo oscurece la corteza (la lava emite su propia luz)
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = radial(g, -0.55, -0.6, 2.1, [[0.5, 'rgba(255,255,255,1)'], [1, 'rgba(120,90,80,1)']]);
    g.fillRect(-1.2, -1.2, 2.4, 2.4);
    g.globalCompositeOperation = 'source-over';
    g.restore();
    // borde: oscuro fino y luz de contorno arriba-izquierda
    path(g, p);
    g.strokeStyle = 'rgba(20,6,4,.7)';
    g.lineWidth = 0.03;
    g.stroke();
    heat(g, p, 0.38, '249,115,22');
    // gotas fundidas que se desprenden por detrás (+x)
    for (let i = 0; i < 3; i++) {
      const x = 1.0 + i * 0.17;
      const y = (rnd() - 0.5) * 0.5;
      const r = 0.06 - i * 0.015;
      circle(g, x, y, r * 2.2);
      g.fillStyle = radial(g, x, y, r * 2.2, [[0, 'rgba(249,115,22,.55)'], [1, 'rgba(249,115,22,0)']]);
      g.fill();
      circle(g, x, y, r);
      g.fillStyle = i ? '#f97316' : '#fde68a';
      g.fill();
    }
  },

  // Binario de contacto: dos rocas de distinto tamaño unidas por un cuello
  h_binary(g, rnd) {
    const a = shape(rnd, 24, [0.07, 0.05], 0.06, 0.62, 0.58).map((v, i) => v + (i % 2 ? 0.05 : -0.32));
    const b = shape(rnd, 22, [0.08, 0.05], 0.07, 0.46, 0.42).map((v, i) => v + (i % 2 ? -0.05 : 0.46));
    const C = ['#a59c91', '#655d55', '#1e1a17', 'rgba(220,214,204,.18)', 'rgba(30,25,20,.28)'];
    // cuello: polvo y escombros entre ambas
    g.fillStyle = radial(g, 0.1, 0, 0.3, [[0, 'rgba(70,62,55,.95)'], [1, 'rgba(70,62,55,0)']]);
    g.fillRect(-0.3, -0.3, 0.7, 0.6);
    rock(g, rnd, b, C, { craters: 1, crMin: 0.05, crMax: 0.1, cracks: 1, speck: 25 });
    rock(g, rnd, a, C, { craters: 2, crMin: 0.06, crMax: 0.13, cracks: 1, speck: 35 });
  },

  // Bólido: roca grande con costra de fusión negra y el frente incandescente
  h_bolide(g, rnd) {
    const p = shape(rnd, 36, [0.08, 0.06, 0.04], 0.06, 1, 0.94);
    rock(g, rnd, p, ['#6e655c', '#3a332d', '#0c0a08', 'rgba(170,160,150,.12)', 'rgba(0,0,0,.32)'], {
      craters: 4, crMin: 0.08, crMax: 0.2, cracks: 3, facets: 6,
    });
    heat(g, p, 0.55, '249,115,22');
    heat(g, p, 0.25, '254,240,138');
  },
};
