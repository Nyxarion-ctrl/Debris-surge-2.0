// Categoría LEGENDARIA — artefactos únicos: nebulosa, antimateria y magnetar. 3 diseños.
// 2.0: cada uno con silueta propia (relicario, trampa de antimateria en cruz y jaula
// giroscópica hexagonal), oro con volumen, grabados, gemas talladas, daños y núcleo
// luminoso por capas. Mismos puntos de luz animados que antes (centro, bobinas y emisores).
import { TAU, poly, rr, circle, radial, metal, cyl, stroke, halo, line, spec, cracks } from './kit.js';

const GOLD = (g, x0, y0, x1, y1) => metal(g, '#d97706', '#fef3c7', '#451a03', x0, y0, x1, y1);

// Anillo de oro macizo: cara con degradado, biseles interior y exterior, grabado y remaches
function goldRing(g, r0, r1, lw, studs = 0, studOff = 0) {
  g.beginPath();
  g.arc(0.04, 0.05, r1, 0, TAU);
  g.arc(0.04, 0.05, r0, 0, TAU, true);
  g.fillStyle = 'rgba(0,0,0,.5)';
  g.fill('evenodd');
  g.beginPath();
  g.arc(0, 0, r1, 0, TAU);
  g.arc(0, 0, r0, 0, TAU, true);
  g.fillStyle = GOLD(g, -r1, -r1, r1, r1);
  g.fill('evenodd');
  // Bisel: luz arriba-izquierda en el borde exterior, sombra en el interior
  for (const [r, a0, a1, c] of [
    [r1 - 0.012, Math.PI * 0.95, Math.PI * 1.75, 'rgba(255,251,235,.85)'],
    [r1 - 0.012, Math.PI * 1.95, Math.PI * 2.75, 'rgba(69,26,3,.7)'],
    [r0 + 0.012, Math.PI * 1.95, Math.PI * 2.75, 'rgba(255,251,235,.6)'],
    [r0 + 0.012, Math.PI * 0.95, Math.PI * 1.75, 'rgba(69,26,3,.7)'],
  ]) {
    g.beginPath();
    g.arc(0, 0, r, a0, a1);
    g.strokeStyle = c;
    g.lineWidth = lw * 1.3;
    g.stroke();
  }
  // Grabado: dos filetes y una greca de puntos
  const rm = (r0 + r1) / 2;
  for (const r of [rm - (r1 - r0) * 0.28, rm + (r1 - r0) * 0.28]) {
    circle(g, 0, 0, r);
    g.strokeStyle = 'rgba(69,26,3,.45)';
    g.lineWidth = lw * 0.7;
    g.stroke();
  }
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    circle(g, Math.cos(a) * rm, Math.sin(a) * rm, (r1 - r0) * 0.07);
    g.fillStyle = i % 2 ? 'rgba(69,26,3,.4)' : 'rgba(255,251,235,.35)';
    g.fill();
  }
  for (let i = 0; i < studs; i++) {
    const a = (i / studs) * TAU + studOff;
    circle(g, Math.cos(a) * rm, Math.sin(a) * rm, (r1 - r0) * 0.22);
    g.fillStyle = GOLD(g, Math.cos(a) * rm - 0.05, Math.sin(a) * rm - 0.05, Math.cos(a) * rm + 0.05, Math.sin(a) * rm + 0.05);
    g.fill();
    circle(g, Math.cos(a) * rm - 0.008, Math.sin(a) * rm - 0.008, (r1 - r0) * 0.08);
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fill();
  }
}

// Gema tallada en su engarce: corona de facetas, tabla y destello
function gem(g, x, y, r, color, light, dark) {
  circle(g, x + r * 0.15, y + r * 0.2, r * 1.35);
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.fill();
  circle(g, x, y, r * 1.3);
  g.fillStyle = GOLD(g, x - r, y - r, x + r, y + r);
  g.fill();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    circle(g, x + Math.cos(a) * r * 1.18, y + Math.sin(a) * r * 1.18, r * 0.22);
    g.fillStyle = '#fde68a';
    g.fill();
  }
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU;
    const a1 = ((i + 1) / n) * TAU;
    poly(g, [x, y, x + Math.cos(a0) * r, y + Math.sin(a0) * r, x + Math.cos(a1) * r, y + Math.sin(a1) * r]);
    const k = 0.5 + 0.5 * Math.cos((a0 + a1) / 2 + Math.PI * 0.75);
    g.fillStyle = k > 0.6 ? light : k > 0.3 ? color : dark;
    g.fill();
  }
  const t = [];
  for (let i = 0; i < n; i++) t.push(x + Math.cos((i / n) * TAU) * r * 0.5, y + Math.sin((i / n) * TAU) * r * 0.5);
  poly(g, t);
  g.fillStyle = color;
  g.fill();
  circle(g, x - r * 0.3, y - r * 0.35, r * 0.2);
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.fill();
}

// Campo de estrellas pequeñas con algunos destellos en cruz
function stars(g, rnd, n, rx, ry, lw) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * rx * 2;
    const y = (rnd() - 0.5) * ry * 2;
    const s = 0.008 + rnd() * 0.018;
    circle(g, x, y, s);
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fill();
    if (i % 6 === 0) {
      line(g, [x - s * 4, y, x + s * 4, y], 'rgba(255,255,255,.55)', lw * 0.6);
      line(g, [x, y - s * 4, x, y + s * 4], 'rgba(255,255,255,.55)', lw * 0.6);
    }
  }
}

export const LEGENDARY = {
  // Corazón de nebulosa: relicario de oro con una nebulosa viva dentro (jaula abierta,
  // una costilla partida), coronas con gemas arriba y abajo
  l_heart(g, rnd, lw) {
    halo(g, '#f472b6', 0.42, 1.55);
    const R = 0.6;
    // Nebulosa: gas por capas dentro de la esfera de cristal
    circle(g, 0, 0, R + 0.03);
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    g.save();
    circle(g, 0, 0, R);
    g.clip();
    g.fillStyle = radial(g, 0, 0, R, [[0, '#fff1f2'], [0.18, '#f9a8d4'], [0.45, '#a21caf'], [0.75, '#3b0764'], [1, '#0b0320']]);
    g.fillRect(-R, -R, R * 2, R * 2);
    // nubes de gas de colores
    for (const [x, y, r, c] of [[-0.25, -0.2, 0.4, '56,189,248'], [0.28, 0.22, 0.38, '244,114,182'], [0.2, -0.3, 0.3, '251,191,36'], [-0.3, 0.3, 0.3, '167,139,250']]) {
      g.fillStyle = radial(g, x, y, r, [[0, `rgba(${c},.45)`], [1, `rgba(${c},0)`]]);
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // brazos espirales: banda ancha tenue, banda brillante y carril de polvo
    g.lineCap = 'round';
    for (let arm = 0; arm < 2; arm++) {
      const spiral = () => {
        g.beginPath();
        for (let i = 0; i <= 60; i++) {
          const t = i / 60;
          const a = arm * Math.PI + t * TAU * 1.25;
          const r = 0.05 + t * R * 0.95;
          if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.85);
          else g.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.85);
        }
      };
      spiral();
      g.strokeStyle = 'rgba(253,230,138,.22)';
      g.lineWidth = 0.2;
      g.stroke();
      spiral();
      g.strokeStyle = 'rgba(254,243,199,.6)';
      g.lineWidth = 0.07;
      g.stroke();
      g.save();
      g.translate(0.03, 0.03);
      spiral();
      g.strokeStyle = 'rgba(30,8,50,.45)';
      g.lineWidth = 0.03;
      g.stroke();
      g.restore();
    }
    stars(g, rnd, 22, R, R, lw);
    // Corazón luminoso
    g.fillStyle = radial(g, 0, 0, 0.18, [[0, '#ffffff'], [0.4, 'rgba(255,241,242,.9)'], [1, 'rgba(244,114,182,0)']]);
    g.fillRect(-0.2, -0.2, 0.4, 0.4);
    // Reflejo del cristal
    g.fillStyle = radial(g, -0.25, -0.3, 0.35, [[0, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(-R, -R, R * 2, R * 2);
    g.restore();
    spec(g, -0.24, -0.32, 0.16, 0.06, 0.8);
    cracks(g, rnd, 0.35, 0.3, 0.5, 2, 'rgba(255,255,255,.55)', lw, (c) => circle(c, 0, 0, R));
    // Jaula: cuatro costillas de oro curvas (la de abajo-derecha partida)
    const ribs = [-0.55, -0.18, 0.18, 0.55];
    ribs.forEach((k, i) => {
      const draw = (w, c, broken) => {
        g.beginPath();
        if (broken) {
          g.moveTo(k * 0.95, -0.72);
          g.quadraticCurveTo(k * 1.65, -0.1, k * 1.25, 0.25);
        } else {
          g.moveTo(k * 0.95, -0.72);
          g.quadraticCurveTo(k * 1.75, 0, k * 0.95, 0.72);
        }
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineCap = 'round';
        g.stroke();
      };
      const broken = i === 3;
      draw(0.1, '#451a03', broken);
      draw(0.075, i < 2 ? '#f59e0b' : '#b45309', broken);
      draw(0.025, 'rgba(255,251,235,.8)', broken);
      if (broken) {
        circle(g, k * 1.25, 0.25, 0.04);
        g.fillStyle = '#fde68a';
        g.fill();
      }
    });
    // Coronas superior e inferior
    for (const s of [-1, 1]) {
      const y = s * 0.74;
      g.save();
      g.translate(0, y);
      g.scale(1, s);
      poly(g, [-0.5, 0.04, 0.5, 0.04, 0.38, -0.12, 0.2, -0.08, 0, -0.18, -0.2, -0.08, -0.38, -0.12]);
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.translate(0.03, 0.04);
      g.fill();
      g.translate(-0.03, -0.04);
      poly(g, [-0.5, 0.04, 0.5, 0.04, 0.38, -0.12, 0.2, -0.08, 0, -0.18, -0.2, -0.08, -0.38, -0.12]);
      g.fillStyle = GOLD(g, -0.5, -0.18, 0.5, 0.04);
      g.fill();
      line(g, [-0.48, 0.02, 0.48, 0.02], 'rgba(69,26,3,.6)', lw);
      line(g, [-0.36, -0.1, 0, -0.16, 0.36, -0.1], 'rgba(255,251,235,.7)', lw * 0.8);
      g.restore();
      // remate
      rr(g, -0.06, s * 0.92 - 0.06, 0.12, 0.12, 0.04);
      g.fillStyle = GOLD(g, -0.06, s * 0.92 - 0.06, 0.06, s * 0.92 + 0.06);
      g.fill();
    }
    gem(g, 0, -0.84, 0.075, '#22d3ee', '#cffafe', '#0e7490');
    gem(g, 0, 0.84, 0.075, '#e879f9', '#fae8ff', '#86198f');
    gem(g, -0.36, -0.68, 0.04, '#f472b6', '#fce7f3', '#9d174d');
    gem(g, 0.36, -0.68, 0.04, '#f472b6', '#fce7f3', '#9d174d');
  },

  // Núcleo de antimateria: trampa de contención en cruz (cuatro bobinas mayores donde
  // laten sus luces) con burbuja de cristal agrietada y una singularidad con disco
  l_antimatter(g, rnd, lw) {
    halo(g, '#a855f7', 0.45, 1.55);
    // Bobinas menores en diagonal (detrás del anillo)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      g.save();
      g.rotate(a);
      rr(g, 0.8, -0.075, 0.18, 0.15, 0.04);
      g.fillStyle = metal(g, '#1e1b4b', '#a5b4fc', '#020617', 0.8, -0.075, 0.98, 0.075);
      g.fill();
      for (let k = 0; k < 3; k++) line(g, [0.93 + k * 0.015, -0.06, 0.93 + k * 0.015, 0.06], 'rgba(165,180,252,.5)', lw * 0.7);
      g.restore();
    }
    // Vacío de la cámara
    circle(g, 0, 0, 0.76);
    g.fillStyle = radial(g, 0, 0, 0.76, [[0, '#1a0633'], [1, '#05010d']]);
    g.fill();
    // Rejilla de campo (líneas de contención) dentro de la cámara
    g.save();
    circle(g, 0, 0, 0.74);
    g.clip();
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(0, 0, 0.74, 0.1 + i * 0.1, 0, 0, TAU);
      g.strokeStyle = 'rgba(129,140,248,.12)';
      g.lineWidth = lw;
      g.stroke();
    }
    stars(g, rnd, 10, 0.7, 0.7, lw);
    g.restore();
    // Disco de acreción inclinado: mitad trasera
    const disk = (from, to) => {
      for (const [rx, ry, c, w] of [[0.6, 0.2, 'rgba(126,34,206,.6)', 0.16], [0.55, 0.18, 'rgba(240,171,252,.75)', 0.07], [0.48, 0.16, 'rgba(103,232,249,.7)', 0.03]]) {
        g.beginPath();
        g.ellipse(0, 0, rx, ry, -0.4, from, to);
        g.strokeStyle = c;
        g.lineWidth = w;
        g.stroke();
      }
    };
    disk(Math.PI, TAU);
    // Singularidad: esfera negra con anillo de fotones y lente gravitacional
    halo(g, '#e9d5ff', 0.55, 0.5);
    circle(g, 0, 0, 0.24);
    g.fillStyle = radial(g, 0, 0, 0.3, [[0, '#000000'], [0.75, '#0b0118'], [0.88, '#f5d0fe'], [1, 'rgba(168,85,247,0)']]);
    g.fill();
    g.beginPath();
    g.arc(0, 0, 0.3, Math.PI * 1.05, Math.PI * 1.95);
    g.strokeStyle = 'rgba(250,232,255,.7)';
    g.lineWidth = lw * 1.2;
    g.stroke();
    disk(0, Math.PI);
    // Burbuja de cristal de contención: reflejos y grieta luminosa
    g.save();
    circle(g, 0, 0, 0.74);
    g.clip();
    g.fillStyle = radial(g, -0.3, -0.35, 0.45, [[0, 'rgba(255,255,255,.28)'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(-0.8, -0.8, 1.6, 1.6);
    g.restore();
    spec(g, -0.32, -0.4, 0.2, 0.06, 0.7);
    cracks(g, rnd, 0.42, 0.38, 0.7, 3, 'rgba(240,171,252,.85)', lw * 1.1, (c) => circle(c, 0, 0, 0.74));
    // Anillo de contención de oro
    goldRing(g, 0.74, 0.92, lw, 8, Math.PI / 8);
    // Cuatro bobinas mayores en cruz: cilindros con devanado de cobre y su tapa
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      g.save();
      g.rotate(a);
      rr(g, 0.7, -0.15, 0.34, 0.3, 0.05);
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.translate(0.03, 0.04);
      g.fill();
      g.translate(-0.03, -0.04);
      rr(g, 0.7, -0.15, 0.34, 0.3, 0.05);
      g.fillStyle = metal(g, '#1e1b4b', '#c7d2fe', '#020617', 0.7, -0.15, 1.04, 0.15);
      g.fill();
      g.save();
      rr(g, 0.76, -0.12, 0.2, 0.24, 0.03);
      g.clip();
      g.fillStyle = cyl(g, -0.12, 0.12, '#b45309', '#fde68a', '#431407');
      g.save();
      g.rotate(Math.PI / 2);
      g.fillRect(-0.12, -0.96, 0.24, 0.2);
      g.restore();
      for (let k = 0; k < 7; k++) line(g, [0.77 + k * 0.03, -0.12, 0.77 + k * 0.03, 0.12], 'rgba(67,20,7,.55)', lw * 0.7);
      g.restore();
      // emisor (donde laten las luces animadas)
      circle(g, 0.87, 0, 0.045);
      g.fillStyle = radial(g, 0.86, -0.01, 0.045, [[0, '#ffffff'], [0.5, '#a5b4fc'], [1, '#3730a3']]);
      g.fill();
      g.restore();
    }
    // Gemas-sello en las diagonales del anillo
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      gem(g, Math.cos(a) * 0.83, Math.sin(a) * 0.83, 0.04, '#a855f7', '#f3e8ff', '#581c87');
    }
  },

  // Núcleo de magnetar: fragmento de estrella de neutrones atrapado en una jaula
  // giroscópica hexagonal, con chorros polares y líneas de campo magnético
  l_magnetar(g, rnd, lw) {
    const AX = -0.55; // inclinación del eje magnético
    halo(g, '#7dd3fc', 0.45, 1.6);
    const hex = [];
    for (let i = 0; i < 6; i++) hex.push(Math.cos((i / 6) * TAU + Math.PI / 6) * 0.96, Math.sin((i / 6) * TAU + Math.PI / 6) * 0.96);
    const hexIn = hex.map((v) => v * 0.84);
    // Vacío interior de la jaula
    poly(g, hexIn);
    g.fillStyle = radial(g, 0, 0, 0.84, [[0, '#0c1a3a'], [1, '#020617']]);
    g.fill();
    g.save();
    poly(g, hexIn);
    g.clip();
    stars(g, rnd, 12, 0.8, 0.8, lw);
    g.restore();

    // Líneas de campo dipolar (r = L·sin²θ), detrás de todo, con partículas atrapadas
    g.save();
    g.rotate(AX);
    g.lineCap = 'round';
    for (const [L, a] of [[0.55, 0.65], [0.8, 0.5], [1.05, 0.32]]) {
      for (const side of [1, -1]) {
        g.beginPath();
        for (let i = 0; i <= 40; i++) {
          const th = 0.12 + (i / 40) * (Math.PI - 0.24);
          const r = L * Math.sin(th) ** 2;
          const x = side * Math.sin(th) * r;
          const y = Math.cos(th) * r;
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.strokeStyle = `rgba(56,189,248,${a * 0.4})`;
        g.lineWidth = 0.06;
        g.stroke();
        g.strokeStyle = `rgba(186,230,253,${a})`;
        g.lineWidth = 0.02;
        g.stroke();
        const th = 0.5 + rnd() * 2;
        const r = L * Math.sin(th) ** 2;
        circle(g, side * Math.sin(th) * r, Math.cos(th) * r, 0.022);
        g.fillStyle = '#e0f2fe';
        g.fill();
      }
    }
    g.restore();

    // Aros giroscópicos: mitad trasera (oscura) antes del núcleo
    const RINGS = [[0.74, 0.26, 0.6], [0.74, 0.3, -1.05]];
    const ringHalf = (rx, ry, rot, a0, col, w) => {
      g.beginPath();
      g.ellipse(0, 0, rx, ry, rot, a0, a0 + Math.PI);
      g.strokeStyle = col;
      g.lineWidth = w;
      g.stroke();
    };
    for (const [rx, ry, rot] of RINGS) {
      ringHalf(rx, ry, rot, Math.PI, '#451a03', 0.09);
      ringHalf(rx, ry, rot, Math.PI, '#78350f', 0.06);
    }

    // Chorros polares: haz exterior, núcleo blanco y nudos de plasma
    g.save();
    g.rotate(AX);
    for (const dir of [-1, 1]) {
      for (const [w0, w1, c0, c1] of [[0.16, 0.06, 'rgba(147,197,253,.5)', 'rgba(59,130,246,0)'], [0.09, 0.025, 'rgba(255,255,255,.95)', 'rgba(147,197,253,0)']]) {
        const jet = g.createLinearGradient(0, dir * 0.22, 0, dir * 1.1);
        jet.addColorStop(0, c0);
        jet.addColorStop(1, c1);
        poly(g, [-w0, dir * 0.22, w0, dir * 0.22, w1, dir * 1.1, -w1, dir * 1.1]);
        g.fillStyle = jet;
        g.fill();
      }
      for (let k = 0; k < 3; k++) {
        const y = dir * (0.45 + k * 0.17);
        circle(g, 0, y, 0.03 - k * 0.006);
        g.fillStyle = `rgba(255,255,255,${0.85 - k * 0.2})`;
        g.fill();
      }
    }
    g.restore();

    // Estrella de neutrones: esfera blanco-azul con corteza fracturada y polos calientes
    const R = 0.3;
    circle(g, 0, 0, R + 0.07);
    g.fillStyle = radial(g, 0, 0, R + 0.07, [[0.7, 'rgba(186,230,253,.6)'], [1, 'rgba(59,130,246,0)']]);
    g.fill();
    circle(g, 0, 0, R);
    g.fillStyle = radial(g, -0.08, -0.08, R * 1.15, [[0, '#ffffff'], [0.35, '#e0f2fe'], [0.7, '#60a5fa'], [1, '#1e3a8a']]);
    g.fill();
    g.save();
    circle(g, 0, 0, R);
    g.clip();
    // placas de corteza (tonos) y fracturas de «starquake»
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - 0.5) * R * 1.6;
      const y = (rnd() - 0.5) * R * 1.6;
      g.fillStyle = radial(g, x, y, R * 0.4, [[0, 'rgba(30,58,138,.25)'], [1, 'rgba(30,58,138,0)']]);
      g.fillRect(x - R * 0.4, y - R * 0.4, R * 0.8, R * 0.8);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      let a = rnd() * TAU;
      let x = Math.cos(a) * R * 0.2;
      let y = Math.sin(a) * R * 0.2;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        a += (rnd() - 0.5) * 1.2;
        x += Math.cos(a) * R * 0.28;
        y += Math.sin(a) * R * 0.28;
        g.lineTo(x, y);
      }
      g.strokeStyle = 'rgba(30,64,175,.5)';
      g.lineWidth = 0.03;
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.9)';
      g.lineWidth = 0.014;
      g.stroke();
    }
    for (const dir of [-1, 1]) {
      const px = -Math.sin(AX) * dir * R * 0.78;
      const py = Math.cos(AX) * dir * R * 0.78;
      circle(g, px, py, 0.09);
      g.fillStyle = radial(g, px, py, 0.09, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
      g.fill();
    }
    g.restore();
    spec(g, -0.1, -0.12, 0.08, 0.04, 0.8);

    // Aros giroscópicos: mitad delantera (oro brillante con marcas de escala)
    for (const [rx, ry, rot] of RINGS) {
      ringHalf(rx, ry, rot, 0, '#451a03', 0.1);
      ringHalf(rx, ry, rot, 0, '#d97706', 0.075);
      ringHalf(rx, ry, rot, 0, '#fde68a', 0.025);
      for (let i = 1; i < 10; i++) {
        const t = (i / 10) * Math.PI;
        const ex = Math.cos(t) * rx;
        const ey = Math.sin(t) * ry;
        const x = ex * Math.cos(rot) - ey * Math.sin(rot);
        const y = ex * Math.sin(rot) + ey * Math.cos(rot);
        circle(g, x, y, 0.012);
        g.fillStyle = '#451a03';
        g.fill();
      }
    }
    // Pivotes de los aros
    for (const [rx, , rot] of RINGS) {
      for (const s of [-1, 1]) {
        const x = s * rx * Math.cos(rot);
        const y = s * rx * Math.sin(rot);
        circle(g, x, y, 0.05);
        g.fillStyle = GOLD(g, x - 0.05, y - 0.05, x + 0.05, y + 0.05);
        g.fill();
        circle(g, x - 0.012, y - 0.012, 0.016);
        g.fillStyle = '#ffffff';
        g.fill();
      }
    }

    // Marco hexagonal de oro con biseles, grabado y emisores en los vértices
    const frame = () => {
      g.beginPath();
      g.moveTo(hex[0], hex[1]);
      for (let i = 2; i < 12; i += 2) g.lineTo(hex[i], hex[i + 1]);
      g.closePath();
      g.moveTo(hexIn[0], hexIn[1]);
      for (let i = 10; i >= 0; i -= 2) g.lineTo(hexIn[i], hexIn[i + 1]);
      g.closePath();
    };
    g.save();
    g.translate(0.04, 0.05);
    frame();
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fill();
    g.restore();
    frame();
    g.fillStyle = GOLD(g, -0.96, -0.96, 0.96, 0.96);
    g.fill();
    // Bisel por lado según hacia dónde mira cada cara
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      const mx = (hex[i * 2] + hex[j * 2]) / 2;
      const my = (hex[i * 2 + 1] + hex[j * 2 + 1]) / 2;
      const k = (-mx - my) / 1.2;
      poly(g, [hex[i * 2], hex[i * 2 + 1], hex[j * 2], hex[j * 2 + 1], hexIn[j * 2], hexIn[j * 2 + 1], hexIn[i * 2], hexIn[i * 2 + 1]]);
      g.fillStyle = k > 0 ? `rgba(255,251,235,${k * 0.35})` : `rgba(69,26,3,${-k * 0.45})`;
      g.fill();
      // filete grabado a media cara
      line(g, [hex[i * 2] * 0.92, hex[i * 2 + 1] * 0.92, hex[j * 2] * 0.92, hex[j * 2 + 1] * 0.92], 'rgba(69,26,3,.5)', lw * 0.8);
    }
    poly(g, hex);
    stroke(g, '#fde68a', lw * 1.6);
    poly(g, hexIn);
    stroke(g, 'rgba(69,26,3,.8)', lw * 1.2);
    // Emisores en los seis vértices (donde laten las luces animadas)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6;
      const x = Math.cos(a) * 0.8;
      const y = Math.sin(a) * 0.8;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      rr(g, -0.07, -0.07, 0.17, 0.14, 0.035);
      g.fillStyle = metal(g, '#0f172a', '#94a3b8', '#020617', -0.07, -0.07, 0.1, 0.07);
      g.fill();
      g.restore();
      circle(g, x, y, 0.04);
      g.fillStyle = radial(g, x - 0.01, y - 0.01, 0.04, [[0, '#ffffff'], [0.5, '#bae6fd'], [1, '#0369a1']]);
      g.fill();
    }
    // Gema-sello en el vértice superior del marco
    gem(g, 0, -0.9, 0.06, '#38bdf8', '#e0f2fe', '#075985');
  },
};
