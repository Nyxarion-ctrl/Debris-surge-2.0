// Categoría LEGENDARIA — artefactos únicos: nebulosa, antimateria y magnetar. 3 diseños.
import { TAU, poly, rr, circle, radial, metal, stroke, halo } from './kit.js';

const GOLD = (g, x0, y0, x1, y1) => metal(g, '#d97706', '#fef3c7', '#451a03', x0, y0, x1, y1);

export const LEGENDARY = {
  // Corazón de nebulosa: orbe con espiral de gas en marco de oro
  l_heart(g, rnd, lw) {
    halo(g, '#f472b6', 0.4, 1.5);
    circle(g, 0, 0, 0.92);
    g.fillStyle = GOLD(g, -0.92, -0.92, 0.92, 0.92);
    g.fill();
    circle(g, 0, 0, 0.76);
    g.fillStyle = radial(g, 0, 0, 0.76, [[0, '#fff1f2'], [0.25, '#f472b6'], [0.6, '#7e22ce'], [1, '#0b0320']]);
    g.fill();
    // Espiral de gas
    g.save();
    circle(g, 0, 0, 0.76);
    g.clip();
    g.lineCap = 'round';
    for (let arm = 0; arm < 2; arm++) {
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const a = arm * Math.PI + t * TAU * 1.3;
        const r = 0.08 + t * 0.7;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.strokeStyle = 'rgba(253,230,138,.55)';
      g.lineWidth = 0.09;
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 14; i++) {
      circle(g, (rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1.3, 0.015 + rnd() * 0.02);
      g.fill();
    }
    g.restore();
    // Engarces del marco
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      circle(g, Math.cos(a) * 0.84, Math.sin(a) * 0.84, 0.09);
      g.fillStyle = i % 2 ? '#67e8f9' : '#f0abfc';
      g.fill();
    }
    circle(g, 0, 0, 0.92);
    stroke(g, '#fde68a', lw * 1.8);
  },

  // Núcleo de antimateria: anillo de contención con una singularidad violeta suspendida
  l_antimatter(g, rnd, lw) {
    halo(g, '#a855f7', 0.45, 1.55);
    // Anillo de contención exterior (titanio dorado) con 8 bobinas magnéticas
    circle(g, 0, 0, 0.96);
    g.fillStyle = GOLD(g, -0.96, -0.96, 0.96, 0.96);
    g.fill();
    circle(g, 0, 0, 0.78);
    g.fillStyle = '#05010d';
    g.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.save();
      g.rotate(a);
      rr(g, 0.74, -0.09, 0.26, 0.18, 0.04);
      g.fillStyle = metal(g, '#1e1b4b', '#a5b4fc', '#020617', 0.74, -0.09, 1, 0.09);
      g.fill();
      g.restore();
    }
    // Lente gravitacional: anillo de luz deformada
    g.beginPath();
    g.ellipse(0, 0, 0.62, 0.22, -0.4, 0, TAU);
    g.strokeStyle = 'rgba(240,171,252,.85)';
    g.lineWidth = 0.06;
    g.stroke();
    // Cintas de plasma en espiral alrededor de la singularidad
    g.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const a = arm * (TAU / 3) + t * TAU * 0.9;
        const r = 0.24 + t * 0.42;
        if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.75);
        else g.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.75);
      }
      g.strokeStyle = arm === 1 ? 'rgba(103,232,249,.7)' : 'rgba(216,180,254,.75)';
      g.lineWidth = 0.05;
      g.stroke();
    }
    // Singularidad: esfera negra con borde incandescente
    circle(g, 0, 0, 0.26);
    g.fillStyle = radial(g, 0, 0, 0.3, [[0, '#000000'], [0.75, '#0b0118'], [0.9, '#e9d5ff'], [1, 'rgba(168,85,247,0)']]);
    g.fill();
    circle(g, 0, 0, 0.96);
    stroke(g, '#fde68a', lw * 1.8);
  },

  // Núcleo de magnetar: fragmento de estrella de neutrones atrapado en una jaula
  // giroscópica, con chorros polares y líneas de campo magnético
  l_magnetar(g, rnd, lw) {
    const AX = -0.55; // inclinación del eje magnético
    halo(g, '#7dd3fc', 0.45, 1.6);
    // Vacío interior de la jaula
    circle(g, 0, 0, 0.84);
    g.fillStyle = radial(g, 0, 0, 0.84, [[0, '#0c1a3a'], [1, '#020617']]);
    g.fill();

    // Líneas de campo dipolar (r = L·sin²θ), detrás de todo
    g.save();
    g.rotate(AX);
    g.lineCap = 'round';
    for (const [L, a] of [[0.55, 0.6], [0.8, 0.45], [1.08, 0.3]]) {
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
        g.strokeStyle = `rgba(125,211,252,${a})`;
        g.lineWidth = 0.028;
        g.stroke();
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
    for (const [rx, ry, rot] of RINGS) ringHalf(rx, ry, rot, Math.PI, '#78350f', 0.07);

    // Chorros polares de partículas
    g.save();
    g.rotate(AX);
    for (const dir of [-1, 1]) {
      const jet = g.createLinearGradient(0, dir * 0.25, 0, dir * 1.08);
      jet.addColorStop(0, 'rgba(255,255,255,.95)');
      jet.addColorStop(0.35, 'rgba(147,197,253,.6)');
      jet.addColorStop(1, 'rgba(59,130,246,0)');
      poly(g, [-0.09, dir * 0.22, 0.09, dir * 0.22, 0.025, dir * 1.08, -0.025, dir * 1.08]);
      g.fillStyle = jet;
      g.fill();
    }
    g.restore();

    // Estrella de neutrones: esfera blanco-azul con fracturas de "starquake"
    const R = 0.3;
    circle(g, 0, 0, R + 0.06);
    g.fillStyle = radial(g, 0, 0, R + 0.06, [[0.7, 'rgba(186,230,253,.55)'], [1, 'rgba(59,130,246,0)']]);
    g.fill();
    circle(g, 0, 0, R);
    g.fillStyle = radial(g, -0.08, -0.08, R * 1.15, [[0, '#ffffff'], [0.35, '#e0f2fe'], [0.7, '#60a5fa'], [1, '#1e3a8a']]);
    g.fill();
    g.save();
    circle(g, 0, 0, R);
    g.clip();
    g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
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
      g.strokeStyle = 'rgba(255,255,255,.85)';
      g.lineWidth = 0.018;
      g.stroke();
    }
    // Puntos calientes en los polos magnéticos
    for (const dir of [-1, 1]) {
      const px = -Math.sin(AX) * dir * R * 0.78;
      const py = Math.cos(AX) * dir * R * 0.78;
      circle(g, px, py, 0.08);
      g.fillStyle = radial(g, px, py, 0.08, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
      g.fill();
    }
    g.restore();

    // Aros giroscópicos: mitad delantera (oro brillante)
    for (const [rx, ry, rot] of RINGS) {
      ringHalf(rx, ry, rot, 0, '#b45309', 0.085);
      ringHalf(rx, ry, rot, 0, '#fcd34d', 0.035);
    }

    // Anillo exterior de contención con 6 emisores
    g.beginPath();
    g.arc(0, 0, 0.95, 0, TAU);
    g.arc(0, 0, 0.82, 0, TAU, true);
    g.fillStyle = GOLD(g, -0.95, -0.95, 0.95, 0.95);
    g.fill('evenodd');
    g.beginPath();
    g.arc(0, 0, 0.885, 0, TAU);
    g.strokeStyle = 'rgba(69,26,3,.55)';
    g.lineWidth = 0.02;
    g.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.PI / 6;
      g.save();
      g.rotate(a);
      rr(g, 0.77, -0.075, 0.22, 0.15, 0.035);
      g.fillStyle = metal(g, '#0f172a', '#94a3b8', '#020617', 0.77, -0.075, 0.99, 0.075);
      g.fill();
      circle(g, 0.8, 0, 0.035);
      g.fillStyle = '#bae6fd';
      g.fill();
      g.restore();
    }
    circle(g, 0, 0, 0.95);
    stroke(g, '#fde68a', lw * 1.8);
  },
};
