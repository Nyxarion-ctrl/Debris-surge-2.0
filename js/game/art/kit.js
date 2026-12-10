// Kit de dibujo compartido por todo el arte de debris (coordenadas en radios: la pieza cabe en r = 1).
// Luz de la escena: arriba-izquierda, igual que planetas y nave.
export const TAU = Math.PI * 2;

export function poly(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function circle(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
}

export function jag(rnd, n, rough, sx = 1, sy = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.35;
    const r = 1 - rough * rnd();
    pts.push(Math.cos(a) * r * sx, Math.sin(a) * r * sy);
  }
  return pts;
}

export const regular = (n, r, rot = 0) => {
  const pts = [];
  for (let i = 0; i < n; i++) pts.push(Math.cos(rot + (i / n) * TAU) * r, Math.sin(rot + (i / n) * TAU) * r);
  return pts;
};

// Metal: brillo en la arista iluminada y oscuro en la contraria.
export function metal(g, base, light = '#f1f5f9', dark = '#0f172a', x0 = -1, y0 = -1, x1 = 1, y1 = 1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, light);
  gr.addColorStop(0.38, base);
  gr.addColorStop(1, dark);
  return gr;
}

// Metal cilíndrico (tubos, botes, casquillos): franja de brillo vertical.
export function cyl(g, x0, x1, base, light = '#f8fafc', dark = '#0b1220') {
  const gr = g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, dark);
  gr.addColorStop(0.28, base);
  gr.addColorStop(0.42, light);
  gr.addColorStop(0.6, base);
  gr.addColorStop(1, dark);
  return gr;
}

export function radial(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [t, c] of stops) gr.addColorStop(t, c);
  return gr;
}

// Halo suave (sin depender de otros módulos de sprites).
// noHalo(true) lo omite mientras se dibuja (grietas y fragmentos ponen su halo detrás al final)
let haloOff = false;
export const noHalo = (v) => { haloOff = v; };
export function halo(g, color, a = 0.5, size = 1.8, x = 0, y = 0) {
  if (haloOff) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = a;
  g.fillStyle = radial(g, x, y, size, [[0, color], [0.35, color + '88'], [1, color + '00']]);
  g.fillRect(x - size, y - size, size * 2, size * 2);
  g.restore();
}

export function stroke(g, color, w) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

export function rivets(g, pts, r = 0.05, col = 'rgba(226,232,240,.85)') {
  g.fillStyle = col;
  for (let i = 0; i < pts.length; i += 2) {
    circle(g, pts[i], pts[i + 1], r);
    g.fill();
  }
}

// Sombra propia: oscurece el lado opuesto a la luz sobre el último trazado.
export function shade(g, a = 0.45) {
  const gr = g.createLinearGradient(-0.6, -0.6, 1, 1);
  gr.addColorStop(0.45, 'rgba(0,0,0,0)');
  gr.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = gr;
  g.fill();
}

// Reflejo de vidrio sobre el último trazado (usar dentro de clip o tras fill).
export function gloss(g, x0, y0, x1, y1, a = 0.35) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, `rgba(255,255,255,${a})`);
  gr.addColorStop(0.5, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fill();
}

export function line(g, pts, color, w) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}

export function text(g, str, x, y, size, color, align = 'center') {
  g.fillStyle = color;
  g.font = `700 ${size}px monospace`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

// =====================================================================================
//  Daño y materiales de 2041: todo el debris recolectable es chatarra REAL —
//  piezas modernas rotas, arrancadas, quemadas o perforadas.
// =====================================================================================

// Sustituye el lado i→i+1 de un polígono por un borde rasgado (metal desgarrado).
export function torn(rnd, pts, i, n = 6, amp = 0.14) {
  const k = pts.length / 2;
  const j = (i + 1) % k;
  const ax = pts[i * 2];
  const ay = pts[i * 2 + 1];
  const bx = pts[j * 2];
  const by = pts[j * 2 + 1];
  const nx = -(by - ay);
  const ny = bx - ax;
  const nl = Math.hypot(nx, ny) || 1;
  const mid = [];
  for (let s = 1; s < n; s++) {
    const t = s / n;
    const o = (rnd() - 0.5) * 2 * amp * (s % 2 ? 1 : 0.4);
    mid.push(ax + (bx - ax) * t + (nx / nl) * o, ay + (by - ay) * t + (ny / nl) * o);
  }
  return [...pts.slice(0, i * 2 + 2), ...mid, ...pts.slice(i * 2 + 2)];
}

// Quemadura de reentrada / explosión: oscurece solo lo ya pintado (source-atop).
export function scorch(g, x, y, r, a = 0.75) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = radial(g, x, y, r, [[0, `rgba(8,4,2,${a})`], [0.45, `rgba(60,22,6,${a * 0.6})`], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

// Decoloración térmica del titanio (azul-dorado), sobre lo ya pintado.
export function heatTint(g, x0, y0, x1, y1, a = 0.35) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(0.55, `rgba(56,189,248,${a * 0.6})`);
  gr.addColorStop(0.8, `rgba(234,179,8,${a})`);
  gr.addColorStop(1, `rgba(124,45,18,${a})`);
  g.fillStyle = gr;
  g.fillRect(-1.5, -1.5, 3, 3);
  g.restore();
}

// Tejido de fibra de carbono dentro del trazado actual.
export function carbon(g, x0, y0, x1, y1, s = 0.12) {
  g.save();
  g.clip();
  g.fillStyle = '#111318';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let y = y0, r = 0; y < y1; y += s, r++) {
    for (let x = x0, c = 0; x < x1; x += s, c++) {
      const gr = (r + c) % 2 ? g.createLinearGradient(x, y, x + s, y) : g.createLinearGradient(x, y, x, y + s);
      gr.addColorStop(0, '#1f2329');
      gr.addColorStop(0.5, '#3a404a');
      gr.addColorStop(1, '#16191e');
      g.fillStyle = gr;
      g.fillRect(x + 0.006, y + 0.006, s - 0.012, s - 0.012);
    }
  }
  g.restore();
}

// Grietas ramificadas. within(g) opcional: traza el contorno al que se recortan.
export function cracks(g, rnd, x, y, len, n, color, w, within) {
  if (within) {
    g.save();
    within(g);
    g.clip();
  }
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  for (let k = 0; k < n; k++) {
    let px = x;
    let py = y;
    let a = rnd() * Math.PI * 2;
    g.moveTo(px, py);
    for (let s = 0; s < 4; s++) {
      a += (rnd() - 0.5) * 1.1;
      px += Math.cos(a) * len * (0.2 + rnd() * 0.25);
      py += Math.sin(a) * len * (0.2 + rnd() * 0.25);
      g.lineTo(px, py);
    }
  }
  g.stroke();
  if (within) g.restore();
}

// Cables cortados que asoman de una rotura: funda de color + punta de cobre.
export function wires(g, rnd, x, y, ang, n = 3, len = 0.45, w = 0.05) {
  const cols = ['#ef4444', '#3b82f6', '#facc15', '#e5e7eb', '#22c55e'];
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = ang + (i - (n - 1) / 2) * 0.28 + (rnd() - 0.5) * 0.2;
    const l = len * (0.6 + rnd() * 0.5);
    const cx = x + Math.cos(a + 0.6) * l * 0.5;
    const cy = y + Math.sin(a + 0.6) * l * 0.5;
    const ex = x + Math.cos(a) * l;
    const ey = y + Math.sin(a) * l;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(cx, cy, ex, ey);
    g.strokeStyle = cols[(i + ((rnd() * 5) | 0)) % cols.length];
    g.lineWidth = w;
    g.stroke();
    circle(g, ex, ey, w * 0.55);
    g.fillStyle = '#f59e0b';
    g.fill();
  }
}

// Losetas cerámicas de protección térmica (negras, con juntas claras).
export function tiles(g, x0, y0, x1, y1, s = 0.3) {
  g.save();
  g.clip();
  for (let y = y0, r = 0; y < y1; y += s, r++) {
    for (let x = x0 - (r % 2) * s * 0.5; x < x1; x += s) {
      rr(g, x + 0.015, y + 0.015, s - 0.03, s - 0.03, 0.03);
      g.fillStyle = metal(g, '#1c1c20', '#4b4b55', '#050507', x, y, x + s, y + s);
      g.fill();
    }
  }
  g.restore();
}
