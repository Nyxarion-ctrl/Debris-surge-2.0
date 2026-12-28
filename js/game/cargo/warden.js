// Warden Hive: drones en formación que fijan, embisten y vuelven a su puesto; con la
// habilidad se cierran en un hexágono enlazado que lanza ondas. Los nodos de control del
// casco se enlazan con cada dron.
import { emit } from '../../core/events.js';
import { launch } from '../orbital.js';
import { newChain } from '../scoring.js';
import { TAU, radialImpulse } from '../physics.js';
import { hiveDrone } from '../ship.js';
import { WARDEN_BAYS, WARDEN_NODES } from '../art/ships.js';
import { springTo, dashTo, turnTo, separate, slot } from '../drone.js';
import { K, C, alive, shipU, shipPoint, nearest, push, glow } from './kit.js';

export function spawnDrone() {
  const i = C.drones.length % WARDEN_BAYS.length;
  const [bx, by] = WARDEN_BAYS[i];
  const p = shipPoint(bx, by);
  C.drones.push({ x: p.x, y: p.y, vx: 0, vy: 0, ang: (K.G.sat.rot ?? 0) - Math.PI / 2, mode: 'form', target: null, charges: 4, cool: 0.5, trail: [], home: false });
  emit('abilityFx', { kind: 'ram' });
}

export function updateHive(dt) {
  const s = K.G.sat;
  // Warden: colmena en formación. Cada dron tiene su puesto en un anillo que gira despacio;
  // sale a embestir (fijar → embestir → volver) y regresa a su puesto. Con la habilidad
  // activa la colmena se cierra en un hexágono enlazado que lanza ondas sincronizadas.
  const hex = K.G.ability?.id === 'drones' ? 1 : 0;
  C.hexK += (hex - C.hexK) * Math.min(1, dt * 3.5);
  C.form += dt * (0.55 + C.hexK * 0.35);
  const n = C.drones.length;
  const R = shipU() * (2.35 - C.hexK * 0.35);
  for (const [i, dr] of C.drones.entries()) {
    dr.cool -= dt;
    // en hexágono los puestos caen en los vértices (60° exactos)
    const sl = slot(s.x, s.y, i, C.hexK > 0.5 ? 6 : n, R, C.form);
    if (dr.target && (!alive(dr.target) || dr.target.pushT > 0)) {
      dr.target = null;
      dr.mode = 'form';
    }
    if (dr.home) {
      springTo(dr, s.x, s.y, dt, 9);
      turnTo(dr, Math.atan2(s.y - dr.y, s.x - dr.x), dt, 8);
      if (Math.hypot(s.x - dr.x, s.y - dr.y) < 0.012) dr.gone = true;
      continue;
    }
    if (dr.mode === 'form') {
      springTo(dr, sl.x, sl.y, dt, 11);
      turnTo(dr, sl.a + Math.PI / 2, dt, 7); // proa en la dirección del giro
      if (dr.cool <= 0 && C.hexK < 0.5) {
        const t = nearest(dr.x, dr.y, 0.5, C.claimed, true, true) ?? nearest(dr.x, dr.y, 0.28, C.claimed, true);
        if (t) {
          dr.target = t;
          C.claimed.add(t);
          dr.mode = 'lock';
          dr.lockT = 0.2;
        }
      }
    } else if (dr.mode === 'lock') {
      springTo(dr, sl.x, sl.y, dt, 11);
      turnTo(dr, Math.atan2(dr.target.y - dr.y, dr.target.x - dr.x), dt, 16);
      if ((dr.lockT -= dt) <= 0) dr.mode = 'dash';
    } else if (dr.mode === 'dash') {
      const d = dr.target;
      const L = dashTo(dr, d.x, d.y, dt, C.boost > 0 ? 1.7 : 1.25);
      turnTo(dr, Math.atan2(dr.vy, dr.vx), dt, 20);
      if (L < d.r + 0.012) {
        push(d, dr.vx, dr.vy, 0.6, newChain(K.G));
        emit('abilityFx', { kind: 'ram' });
        C.fx.push({ k: 'ram', x: d.x, y: d.y, t: 0 });
        C.claimed.delete(d);
        dr.target = null;
        dr.mode = 'form';
        dr.cool = C.boost > 0 ? 0.15 : 0.45;
        dr.vx *= -0.3;
        dr.vy *= -0.3;
        if (--dr.charges <= 0) dr.home = true;
      }
    }
    if (dr.mode !== 'form' || Math.hypot(dr.vx, dr.vy) > 0.25) {
      dr.trail.unshift(dr.x, dr.y);
      if (dr.trail.length > 14) dr.trail.length = 14;
    } else if (dr.trail.length) dr.trail.length = Math.max(0, dr.trail.length - 2);
  }
  separate(C.drones, 0.018, dt);
  if (C.drones.some((d) => d.gone)) C.drones = C.drones.filter((d) => !d.gone);
  // Onda del hexágono: cada 1,1 s empuja hacia fuera lo que roza el anillo
  if (C.hexK > 0.8 && n >= 2 && (C.wave -= dt) <= 0) {
    C.wave = 1.1;
    const chain = newChain(K.G);
    for (const d of K.G.debris) {
      if (!alive(d)) continue;
      if (radialImpulse(d, s.x, s.y, R * 2.4, 0.22) > 0) launch(d, chain, 'cargo');
    }
    C.fx.push({ k: 'hexwave', x: s.x, y: s.y, R, t: 0 });
  }
}

export function drawHive(ctx, rt, lw, c) {
  const s = K.G.sat;
  // Colmena: enlaces del hexágono (con la habilidad), estelas, miras y drones
  if (C.hexK > 0.05 && C.drones.length > 1) {
    ctx.globalCompositeOperation = 'lighter';
    const ds = C.drones.filter((d) => d.mode === 'form' && !d.home);
    ctx.lineWidth = lw * 1.3;
    for (let i = 0; i < ds.length; i++) {
      const a = ds[i];
      const b = ds[(i + 1) % ds.length];
      if (ds.length < 3 && i) break;
      ctx.globalAlpha = 0.55 * C.hexK * (0.75 + 0.25 * Math.sin(rt * 6 + i));
      ctx.strokeStyle = c.a;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.globalAlpha = 0.25 * C.hexK;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
      glow(ctx, c.b, a.x, a.y, 0.012, 0.7 * C.hexK);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // Enlaces de mando: cada dron recibe órdenes del nodo de control de su lado; un pulso
  // viaja por el haz (más rápido mientras fija o embiste)
  if (C.drones.length) {
    const nodes = WARDEN_NODES.map(([x, y]) => shipPoint(x, y));
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const cr = Math.cos(s.rot ?? 0);
    const sr = Math.sin(s.rot ?? 0);
    const mid = s.x * cr + s.y * sr;
    // los haces en reposo en un trazo y los de los drones que atacan en otro
    for (let b = 0; b < 2; b++) {
      let any = false;
      ctx.beginPath();
      for (const dr of C.drones) {
        if ((dr.mode === 'lock' || dr.mode === 'dash' ? 1 : 0) !== b) continue;
        const nd = nodes[dr.x * cr + dr.y * sr > mid ? 1 : 0];
        ctx.moveTo(nd.x, nd.y);
        ctx.lineTo(dr.x, dr.y);
        any = true;
      }
      if (!any) continue;
      ctx.globalAlpha = b ? 0.4 : 0.16;
      ctx.strokeStyle = c.a;
      ctx.lineWidth = lw * (b ? 1.1 : 0.7);
      ctx.stroke();
    }
    for (const [i, dr] of C.drones.entries()) {
      const nd = nodes[dr.x * cr + dr.y * sr > mid ? 1 : 0];
      const busy = dr.mode === 'lock' || dr.mode === 'dash';
      const f = (rt * (busy ? 2.6 : 1.1) + i * 0.37) % 1;
      glow(ctx, '#fef3c7', nd.x + (dr.x - nd.x) * f, nd.y + (dr.y - nd.y) * f, 0.006, busy ? 0.9 : 0.5);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  // estelas: el tramo n.º i de TODOS los drones en un trazo (antes un trazo por tramo y dron)
  if (C.drones.length) {
    let L = 0;
    for (const dr of C.drones) L = Math.max(L, dr.trail.length);
    ctx.lineCap = 'round';
    ctx.strokeStyle = c.a;
    for (let i = 2; i < L; i += 2) {
      const f = 1 - i / L;
      ctx.beginPath();
      for (const dr of C.drones) {
        const tr = dr.trail;
        if (i >= tr.length) continue;
        ctx.moveTo(tr[i - 2], tr[i - 1]);
        ctx.lineTo(tr[i], tr[i + 1]);
      }
      ctx.globalAlpha = 0.55 * f;
      ctx.lineWidth = lw * (0.5 + f * 2);
      ctx.stroke();
    }
  }
  for (const dr of C.drones) {
    const d = dr.target;
    if (d && alive(d)) {
      // mira: se cierra mientras fija, se queda fija durante la embestida
      const lk = dr.mode === 'lock' ? dr.lockT / 0.2 : 0;
      const r = d.r * (1.6 + lk * 1.4);
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = c.b;
      ctx.lineWidth = lw * 1.1;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k * TAU) / 4 + Math.PI / 4;
        const cx = d.x + Math.cos(a) * r;
        const cy = d.y + Math.sin(a) * r;
        ctx.moveTo(cx - Math.cos(a) * r * 0.35, cy - Math.sin(a) * r * 0.35);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      if (dr.mode === 'lock') {
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([lw * 2, lw * 3]);
        ctx.beginPath();
        ctx.moveTo(dr.x, dr.y);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.globalAlpha = 1;
    const thrust = dr.mode === 'dash' ? 1 : Math.min(0.6, Math.hypot(dr.vx, dr.vy) * 1.5);
    hiveDrone(ctx, c, rt + C.drones.indexOf(dr), dr.x, dr.y, dr.ang ?? 0, 0.019, thrust);
  }
}
