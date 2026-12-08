// Categoría LEGENDARIA — artefactos únicos: energía estelar, nebular y antimateria. 3 diseños.
import { TAU, poly, rr, circle, regular, radial, metal, stroke, halo, line } from './kit.js';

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

  // Fragmento de estrella: núcleo estelar con corona de rayos
  l_star(g, rnd, lw) {
    halo(g, '#fbbf24', 0.45, 1.55);
    // Corona de rayos alternos
    g.beginPath();
    const n = 12;
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU - Math.PI / 2;
      const r = i % 2 ? 0.48 : i % 4 ? 0.82 : 1;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = radial(g, 0, 0, 1, [[0, '#fffbeb'], [0.4, '#fbbf24'], [0.8, '#ea580c'], [1, '#7c2d12']]);
    g.fill();
    stroke(g, '#fde68a', lw * 1.2);
    // Núcleo incandescente con granulación
    circle(g, 0, 0, 0.42);
    g.fillStyle = radial(g, -0.08, -0.08, 0.45, [[0, '#ffffff'], [0.45, '#fef3c7'], [1, '#f59e0b']]);
    g.fill();
    g.fillStyle = 'rgba(234,88,12,.3)';
    for (let i = 0; i < 10; i++) {
      const a = rnd() * TAU;
      const r = rnd() * 0.32;
      circle(g, Math.cos(a) * r, Math.sin(a) * r, 0.04 + rnd() * 0.04);
      g.fill();
    }
    // Protuberancia
    line(g, [0.3, -0.3, 0.55, -0.55, 0.45, -0.7], 'rgba(254,243,199,.8)', lw * 1.6);
  },
};
