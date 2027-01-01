// Nave del jugador: movimiento (propio de cada unidad), campo de absorción, contacto, pulso
// y habilidad especial de la unidad (js/game/abilities.js sobre el debris del juego).
import { BALANCE as B } from '../config/balance.js';
import { emit } from '../core/events.js';
import { clamp, attract, damp } from './physics.js';
import { mod, hasMod, addMod } from './modifiers.js';
import { eachLoose, tossLoose } from './hazardfx.js';
import { onAbsorb, onDestroy, damage, newChain } from './scoring.js';
import { launch } from './orbital.js';
import { startAbility, stepAbility, cancelAbility } from './abilities.js';
import { boostedAbility } from '../config/upgrades.js';
import { cargoAdd, cargoRelease, cargoWeight } from './cargo.js';
import { absorbStart, absorbStep, absorbReach } from './absorb.js';
import { proxOf, strike } from './tangle.js';
import { tangleShip } from '../config/tangleShips.js';
import { fieldShape, fieldMaxK, noseOf, WIDE_OPEN } from './field.js';
import { ramHeavy, hitHulk } from './heavyhit.js';
import { pulseColor } from './pulsewave.js';

const S = B.sat;
const F = B.field;
const P = B.pulse;
const PULSE = P.scale;
// Táctil: sensibilidad del arrastre (ajuste) y márgenes de tolerancia. Con el dedo se tapa
// lo que se toca y no hay la precisión del ratón: el campo recoge un poco más lejos y el
// contacto con los peligros perdona un poco más (invisible, pero se siente justo)
const SENS = { low: 0.8, normal: 1, high: 1.25 };
const TOUCH_REACH = 1.15;
const TOUCH_HAZARD = 0.82;
// Ratón: tiempo de subida del pedal del acelerador (s). ~0,1 s: suave pero sin retraso notable
const THR_RISE = 0.1;
// Tope del multiplicador de campo (power-up × mejoras de la partida)
const FIELD_CAP = 2.2;

export function updatePlayer(G, inp, dt) {
  const s = G.sat;
  if (inp.held || inp.dragX || inp.dragY || inp.pulse || inp.ability) {
    G.idleT = 0;
    G.acted = true;
  } else G.idleT += dt;
  move(G, inp, dt);
  if (s.invuln > 0) s.invuln -= dt;
  if (s.cd > 0) s.cd -= dt;
  s.energy = Math.min(1, s.energy + P.regen * G.skin.stats.energy * mod(G, 'regen') * dt);
  interact(G, dt);
  if (G.ability && !stepAbility(world(G), G.ability, dt)) endAbility(G);
  if (inp.pulse) firePulse(G);
  if (inp.ability) useAbility(G);
}

// Arrastre inteligente: multiplicador según la velocidad del dedo, suavizada (~50 ms) para
// que no dependa de cuántos eventos llegan por fotograma
let dragV = 0;
function flick(G, inp, dt) {
  const F = S.flick;
  const v = Math.hypot(inp.dragX, inp.dragY) / Math.max(dt, 1 / 240);
  dragV += (v - dragV) * (1 - Math.exp(-dt / 0.05));
  if (G.opt?.smart === false) return 1;
  const k = Math.max(0, Math.min(1, (dragV - F.v0) / (F.v1 - F.v0)));
  return 1 + (F.max - 1) * k * k * (3 - 2 * k);
}

function move(G, inp, dt) {
  const s = G.sat;
  const mo = G.skin.motion;
  s.px = s.x;
  s.py = s.y;
  // La carga pesa: la nave responde más lento cuanto más lleva. La niebla criogénica de un
  // tóxico (hazardfx.js · s.frz) la congela un momento: responde a menos de la mitad
  const heavy = (1 - cargoWeight()) * (s.frz > 0 ? 0.45 : 1);
  if (inp.dragX || inp.dragY) {
    const g = S.touchGain * (SENS[G.opt?.sens] ?? 1) * flick(G, inp, dt);
    s.x += (inp.dragX / G.S) * g * (s.frz > 0 ? 0.45 : 1);
    s.y += (inp.dragY / G.S) * g * (s.frz > 0 ? 0.45 : 1);
  } else if (inp.mode !== 'mouse') {
    dragV *= Math.exp(-dt / 0.05);
  } else if (inp.hasPointer && inp.held) {
    // (la posición del cursor en el mundo la usa la fijación del Phantom: G.aimX/aimY)
    // ACELERADOR DEL RATÓN: la nave va hacia el puntero solo mientras el clic izquierdo
    // está sostenido. Al soltar se queda donde esté, así puedes apartar la mano sin que
    // la nave se vaya detrás del cursor.
    // Arranque suave: el "pedal" (s.thr) sube de 0 a 1 en unas décimas al pulsar. Sin él,
    // con el cursor lejos la nave salía a su velocidad máxima en el primer fotograma (de 0
    // a tope de golpe). Con el pedal ya a fondo el seguimiento es el mismo de siempre.
    s.thr = (s.thr ?? 0) + (1 - (s.thr ?? 0)) * (1 - Math.exp(-dt / THR_RISE));
    const k = 1 - Math.exp(-S.follow * mo.follow * heavy * s.thr * dt);
    s.x += ((inp.x - G.ox) / G.S - s.x) * k;
    s.y += ((inp.y - G.oy) / G.S - s.y) * k;
  }
  if (!(inp.mode === 'mouse' && inp.held)) s.thr = 0; // al soltar, el próximo arranque vuelve a ser suave
  // Cursor en coordenadas del mundo (PC): hacia dónde apunta el jugador (fijación del Phantom)
  if (inp.mode === 'mouse' && inp.hasPointer) {
    G.aimX = (inp.x - G.ox) / G.S;
    G.aimY = (inp.y - G.oy) / G.S;
  } else G.aimX = G.aimY = null;
  // rebote de un choque fuerte contra algo pesado (heavyhit.js): la nave sale despedida un
  // instante hacia atrás aunque se siga empujando, así el contacto se corta
  if (s.kx || s.ky) {
    s.x += s.kx * dt;
    s.y += s.ky * dt;
    const f = Math.exp(-7 * dt);
    s.kx *= f;
    s.ky *= f;
    if (Math.abs(s.kx) + Math.abs(s.ky) < 0.01) s.kx = s.ky = 0;
  }
  s.x = clamp(s.x, -G.halfW + S.edge, G.halfW - S.edge);
  s.y = clamp(s.y, -G.halfH + S.edge, G.halfH - S.edge);

  // El satélite no puede atravesar el planeta.
  const r = Math.hypot(s.x, s.y);
  const min = G.planetR + S.r * G.SB * 1.6;
  if (r < min) {
    const k = min / (r || 1e-6);
    s.x = r ? s.x * k : 0;
    s.y = r ? s.y * k : min;
  }
  s.vx = (s.x - s.px) / dt;
  s.vy = (s.y - s.py) / dt;
  // Velocidad suavizada (~0,12 s): con el dedo, el arrastre llega a saltos (fotogramas sin
  // movimiento entre eventos táctiles) y la velocidad instantánea caía a 0 justo al pulsar.
  // El impulso por velocidad del pulso usa esta, así moverse + pulsar empuja más también
  // en celular y tablet (con un dedo se mueve y con otro se pulsa el botón)
  const km = 1 - Math.exp(-dt / 0.12);
  s.mvx = (s.mvx ?? 0) + (s.vx - (s.mvx ?? 0)) * km;
  s.mvy = (s.mvy ?? 0) + (s.vy - (s.mvy ?? 0)) * km;
  // Velocidad de referencia para TODO lo visual (proa, alabeo, propulsores, estela, motor):
  // un filtro corto de 0,07 s. La velocidad cruda de un fotograma depende de cuántos eventos
  // del dedo cayeron dentro, y con ella la proa temblaba y los propulsores parpadeaban. A
  // 0,07 s el retraso es imperceptible y el movimiento sale limpio.
  const kh = 1 - Math.exp(-dt / 0.07);
  s.hvx = (s.hvx ?? 0) + (s.vx - (s.hvx ?? 0)) * kh;
  s.hvy = (s.hvy ?? 0) + (s.vy - (s.hvy ?? 0)) * kh;
  G.stats.dist += Math.hypot(s.x - s.px, s.y - s.py);
  // Alabeo propio: las naves se inclinan mucho, los drones y entidades casi nada
  const bk = 0.4 * mo.bank;
  s.bank += (clamp(s.hvx * 0.6 * mo.bank, -bk, bk) - s.bank) * (1 - Math.exp(-10 * dt));
  steer(s, mo, dt, G.touch);
}

// Orientación visual. Las naves con propulsores (steer) giran la proa hacia donde se mueven,
// con su propia rapidez de giro, y se inclinan en la curva. Las demás (drones, satélites,
// entidades) no rotan: solo se ladean con el desplazamiento lateral.
// Todos los acercamientos usan 1-e^(-k·dt) en vez de k·dt. Con k·dt el giro dependía de
// los FPS: a 60 la proa seguía al movimiento con pasos de 12°, a 20 con pasos de 55°, y de
// ahí la sensación de giro a tirones en celular. Con la exponencial el recorrido por
// segundo es el mismo vaya el juego a 20 o a 60.
// touch: en pantallas táctiles una nave puede girar algo más suave (mo.touchTurn): con el
// dedo el rumbo tiembla con cada pequeño movimiento y un giro muy rápido lo amplifica
function steer(s, mo, dt, touch = false) {
  if (!mo.steer) {
    s.turn = 0;
    s.rot = s.bank;
    return;
  }
  const sp = Math.hypot(s.hvx, s.hvy);
  let d = 0;
  if (s.aimHead != null) {
    // un arma apuntando fija la proa hacia su objetivo (cargo.js · Phantom)
    d = Math.atan2(Math.sin(s.aimHead - s.heading), Math.cos(s.aimHead - s.heading));
    s.heading += d * (1 - Math.exp(-28 * dt));
  } else {
    // Peso suave por velocidad en vez de un umbral seco. Antes, por debajo de 0,06 la proa
    // se congelaba de golpe: con el dedo eso pasaba en uno de cada cinco fotogramas y la
    // nave se quedaba tiesa y luego pegaba un tirón. Ahora entra y sale de forma gradual.
    const u = Math.min(1, Math.max(0, (sp - 0.018) / 0.062));
    const w = u * u * (3 - 2 * u);
    if (w > 0.001) {
      const target = Math.atan2(s.hvy, s.hvx) + Math.PI / 2; // la proa del modelo apunta a -y
      d = Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading));
      s.heading += d * (1 - Math.exp(-((touch && mo.touchTurn) || mo.turn) * w * dt));
    }
  }
  // Giro actual (para la inclinación en la curva y los propulsores laterales)
  s.turn += (clamp(d * 2, -1, 1) - s.turn) * (1 - Math.exp(-8 * dt));
  s.rot = s.heading + s.turn * 0.12 * mo.bank;
}

function interact(G, dt) {
  const s = G.sat;
  // Tope del multiplicador de campo: la mejora «Campo ampliado» (hasta ×1,4) junto al
  // power-up (×1,8) daba hasta ×2,5; se deja en FIELD_CAP (el power-up solo no cambia)
  const fieldR = (G.fieldR = F.r * G.skin.stats.field * Math.min(FIELD_CAP, mod(G, 'field')));
  // El campo ya no es un círculo: tiene la forma de la toma de esta unidad (field.js).
  // `nose` es hacia dónde mira la proa; en las que no giran la forma es pareja y da igual.
  const nose = noseOf(s);
  const id = G.skin.id;
  // CAMPO AMPLIO: el power-up (×1,8) además ABRE la forma A MEDIAS: se sigue reconociendo
  // el diseño del campo de cada nave (el cono de Recon, las puertas de Warden…) y a la vez
  // cubre parte de su punto ciego. La apertura entra y sale suave (0,12 s) para que no dé
  // un salto al recogerlo ni al caducar.
  // (solo el power-up y las habilidades abren la forma: la mejora agranda el campo, no lo abre)
  const wTarget = WIDE_OPEN * Math.min(1, Math.max(0, (mod(G, 'field') / (G.upg?.field ?? 1) - 1) / 0.8));
  const wide = (G.fieldWide = (G.fieldWide ?? 0) + (wTarget - (G.fieldWide ?? 0)) * (1 - Math.exp(-dt / 0.12)));
  const fieldMax = (G.fieldMax = fieldR * fieldMaxK(id, wide));
  let danger = false;

  for (const d of G.debris) {
    if (d.dead) continue;

    if (d.state === 'absorbing') {
      // cada nave lo recoge a su manera, por su propia toma (absorb.js)
      if (absorbStep(d, dt)) {
        d.dead = true;
        cargoAdd(d); // llega a la nave: pasa a la carga
      }
      continue;
    }

    const dist = Math.hypot(s.x - d.x, s.y - d.y);
    if (d.type.absorb && d.spit !== 1) {
      if (G.tut?.hold) continue; // paso del tutorial en el que el campo no recoge
      // primera partida: lo recién lanzado que se aleja, el campo lo deja ir (se comía media cadena).
      // Si vuelve o la nave lo persigue, se recoge. En las demás no: recogerían menos y serían más duras
      if (G.firstRun && d.goT > 0 && (d.x - s.x) * (d.vx - s.vx) + (d.y - s.y) * (d.vy - s.vy) > 0) continue;
      // el montón de la primera partida espera al pulso: al acercarse, el campo se comía la mitad de la
      // cadena antes de disparar. Golpeado, o pasado su tiempo en el anillo, se recoge como todo
      if (d.pileT > 0) {
        if (d.chain > 0) d.pileT = 0;
        else {
          if (d.state === 'orbit') d.pileT -= dt;
          continue;
        }
      }
      // fragmentos recién partidos: se ven separarse antes de que el campo los recoja
      if (d.bornT && G.t - d.bornT < 0.45) continue;
      // Alcance en ESTA dirección. El área total es la misma que la del círculo de antes
      // (field.js lo normaliza), así que se recoge lo mismo, pero por donde corresponde.
      if (dist < fieldMax) {
        const fr = fieldR * fieldShape(id, Math.atan2(d.y - s.y, d.x - s.x) - nose, G.t, wide);
        if (dist < fr) {
          attract(d, s.x, s.y, F.pull * (1.2 - dist / fr), dt);
          damp(d, 3, dt);
          d.held = true;
        }
      }
      if (dist < Math.max(S.r * G.ES, absorbReach()) * (G.touch ? TOUCH_REACH : 1) + d.r) {
        d.state = 'absorbing';
        d.at = 0;
        d.sx = d.x;
        d.sy = d.y;
        absorbStart(d);
        onAbsorb(G, d);
      }
      continue;
    }

    // congelado por la Cronostasis, contenido por el prisma o cayendo a la singularidad: no choca
    if (d.frozen || d.caught > G.t) continue;
    const bad = d.type.hazard || d.spit === 1; // el trozo escupido por La Maraña no se recoge
    if (bad && dist < fieldMax * 1.4) danger = true;
    // Contacto. Con peligros en táctil hay margen de tolerancia (el dedo tapa lo que se
    // toca): el choque cuenta un poco más cerca. El margen se aplica al CHOQUE entero, no
    // solo al daño: antes el rebote ocurría al tocar el borde y apartaba el meteoro o el
    // tóxico antes de llegar a la distancia de daño, así que en celular nunca hacían daño.
    // Un peligro hiere al meterse en él, no al rozar su contorno (son irregulares y grandes)
    const reach = (S.r * G.ES * 1.1 + d.r * (bad ? (G.touch ? 0.88 : 0.95) : 1)) * (bad && G.touch ? TOUCH_HAZARD : 1);
    if (dist < reach) {
      if (bad) damage(G, s.x, s.y);
      bounce(G, d, dist);
    }
  }
  G.danger = danger;
}

// Golpe físico del satélite: aparta lo pesado y lo lanza con la velocidad del choque.
// (11/12/2026: sin saltos del casco al embestirlo, ver más abajo)
function bounce(G, d, dist) {
  const s = G.sat;
  const heavyBody = d.type.heavy && !d.type.hazard;
  let nx = (d.x - s.x) / (dist || 1e-6);
  let ny = (d.y - s.y) / (dist || 1e-6);
  if (heavyBody) {
    // Normal del choque desde donde estaba la nave el fotograma anterior: a mucha velocidad
    // la nave se metía más allá del centro del casco, la normal se invertía y el casco
    // «saltaba» al otro lado (parecía teletransportarse detrás o a otro ángulo)
    const px = d.x - (s.px ?? s.x);
    const py = d.y - (s.py ?? s.y);
    const pl = Math.hypot(px, py);
    if (pl > 1e-6) {
      nx = px / pl;
      ny = py / pl;
    }
  }
  const rel = (d.vx - s.vx) * nx + (d.vy - s.vy) * ny;
  // Lo pesado: un choque rápido agrieta el casco o altera el núcleo (heavyhit.js). Se evalúa
  // ANTES del empujón: si el casco se agrieta, la fuerza del golpe se va en romperlo y sale
  // poco despedido (si no, el primer golpe fuerte lo sacaba del anillo y nunca llegaba a
  // partirse: se veía destruirse en el borde, sin fragmentos)
  const heavy = d.type.heavy && !d.type.hazard;
  const hx = s.x + nx * S.r * G.ES * 1.1;
  const hy = s.y + ny * S.r * G.ES * 1.1;
  const hard = heavy && rel < 0 ? ramHeavy(G, d, nx, ny, -rel, hx, hy) : false;
  if (d.dead) return; // el casco se partió en este golpe: siguen sus fragmentos
  if (rel < 0) {
    let j = Math.min(1.2, -rel * 1.6 + 0.05);
    // golpe fuerte contra lo pesado (este o el contacto que sigue): la fuerza se va en
    // agrietar el casco o sacudir el núcleo y apenas se mueve (si no, salía del anillo)
    if (heavy && (hard || G.t - d.ramAt < 0.35)) j = Math.min(0.22, j * 0.25);
    d.vx += nx * j;
    d.vy += ny * j;
  }
  if (heavyBody) {
    // Lo pesado no se aparta de golpe: es la NAVE la que retrocede hasta la superficie del
    // casco (el casco solo cede un 15 % y el resto lo hace su velocidad). Antes el casco se
    // desplazaba todo el solapamiento en un solo fotograma: un salto visible al embestir
    const reach = S.r * G.ES * 1.1 + d.r;
    const depth = reach - ((d.x - s.x) * nx + (d.y - s.y) * ny);
    if (depth > 0) {
      d.x += nx * depth * 0.15;
      d.y += ny * depth * 0.15;
      s.x -= nx * depth * 0.85;
      s.y -= ny * depth * 0.85;
    }
  } else {
    const push = S.r * G.ES * 1.1 + d.r - dist;
    d.x += nx * push;
    d.y += ny * push;
  }
  launch(d, newChain(G), 'ram');
  // Lo pesado se empuja con el escudo de proa: destello y golpe sordo (una vez por contacto)
  if (heavy) {
    if (G.t - (d.shoveAt ?? -9) > 0.35) {
      d.shoveAt = G.t;
      emit('shove', { x: hx, y: hy, a: Math.atan2(ny, nx), k: hard ? 1 : Math.min(1, -rel * 2 + 0.3), sx: s.x, sy: s.y });
    }
  } else emit('clank', { x: d.x, y: d.y });
}

export function firePulse(G, opts = {}) {
  const s = G.sat;
  const free = opts.free || hasMod(G, 'freePulse');
  if (!opts.free && s.cd > 0) return;
  // Pulsos limitados (Reacción en cadena): sin pulsos no sale (y no gasta energía); los
  // pulsos gratis de habilidades no cuentan
  const counted = !opts.free && !!G.modeCfg.pulses;
  if (counted && G.pulses <= 0) return emit('pulseFail');
  // coste (la mejora «Pulso eficiente» lo baja); la carga se mide igual que siempre
  const cost = P.cost * mod(G, 'cost');
  if (!free) {
    if (s.energy < cost) return emit('pulseFail');
    s.energy -= cost;
  }
  if (counted) G.pulses--;
  // FUERZA DEL PULSO = carga × velocidad de la nave × masa del objeto, con tope.
  //   carga: la energía que había al disparar (mínima → ×0,55 · media → ×1 · llena → ×1,5)
  //   velocidad: la nave en movimiento aporta parte de su inercia (hasta +30 %)
  //   masa: lo pesado responde menos, pero ya no casi nada (masa^0,65 en vez de masa)
  //   tope: ningún objeto sale a más de PULSE.maxDv por pulso (sin aceleraciones absurdas)
  const charge = opts.free ? 1 : (s.energy + (free ? 0 : cost) - P.cost) / (1 - P.cost);
  const kc = PULSE.cMin + (PULSE.cMax - PULSE.cMin) * Math.max(0, Math.min(1, charge));
  const ks = 1 + Math.min(PULSE.speedMax, Math.max(Math.hypot(s.vx, s.vy), Math.hypot(s.mvx ?? 0, s.mvy ?? 0)) * PULSE.speedK * (G.touch ? B.touch.pulseSpeed : 1));
  s.cd = P.cooldown;
  const R = P.r * (opts.radius ?? 1) * mod(G, 'pulseRadius');
  const force = P.force * (opts.force ?? 1) * G.skin.stats.pulse * mod(G, 'pulseForce') * kc * ks;
  const id = newChain(G);
  let hits = 0;
  let gifts = 0; // del grupo de bienvenida (coach.js): no cuentan para logros
  for (const d of G.debris) {
    if (d.dead || d.state === 'absorbing') continue;
    const dx = d.x - s.x;
    const dy = d.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= R || dist < 1e-6) continue;
    const dv = Math.min(PULSE.maxDv, (force * (1 - dist / R)) / d.mass ** PULSE.massExp);
    d.vx += (dx / dist) * dv;
    d.vy += (dy / dist) * dv;
    launch(d, id, 'pulse');
    hits++;
    if (d.gift) gifts++;
    // un pulso bien cargado y cercano es un golpe para el casco (cuenta 1, como una embestida)
    if (d.type.id === 'hulk' && dv >= PULSE.hulkHit) hitHulk(G, d, d.x - (dx / dist) * d.r, d.y - (dy / dist) * d.r, Math.atan2(-dy, -dx), dx / dist, dy / dist, dv);
  }
  emit('pulse', { x: s.x, y: s.y, r: R, hits, gifts, color: pulseColor(G.skin), charge: kc }); // el del indicador de carga
  if (!opts.free) cargoRelease(); // cada unidad usa su carga a su manera
}

// ─── Habilidad especial ──────────────────────────────────────────────────────────
// Adaptador del juego para js/game/abilities.js (la demo del hangar usa otro con la misma forma)
const W = {
  G: null, sat: null, debris: null, chain: 0,
  // tamaño de 1 unidad del dibujo de la nave en el mundo (para lanzar desde sus piezas)
  get shipU() { return B.sat.r * W.G.SS * 0.9; },
  // type nulo = pieza ya devuelta al pool (una referencia guardada por la habilidad)
  active: (d) => d.type !== null && !d.dead && d.state !== 'absorbing',
  kill(d) {
    if (d.type.pu) return W.collect(d);
    onDestroy(W.G, d, true);
  },
  grip(d) { d.caught = W.G.t + 0.12; },
  loose: eachLoose,
  toss: (p, k, x, y, f) => tossLoose(p, k, x, y, f, W.chain),
  collect(d) {
    if (!d.type.absorb) return W.kill(d);
    d.state = 'absorbing';
    d.at = 0;
    d.sx = d.x;
    d.sy = d.y;
    d.frozen = false;
    absorbStart(d);
    onAbsorb(W.G, d, true);
  },
  launch: (d) => (d.prox ? strike(W.G, d.x, d.y, tangleShip(W.G.skin).ab.n / tangleShip(W.G.skin).w, W.chain) : launch(d, W.chain, 'ability')),
  prox: () => proxOf(W.G), // La Maraña como blanco de drones y misiles
  mod: (src, mods, dur) => addMod(W.G, src, mods, dur),
  fx: (kind, x, y) => emit('abilityFx', { id: W.G.ability?.id, skin: W.G.skin.id, kind, x, y }),
};
function world(G) {
  W.G = G;
  W.sat = G.sat;
  W.debris = G.debris;
  return W;
}

function useAbility(G) {
  const s = G.sat;
  // Se gana llenando el medidor SURGE con combos (cada unidad lo carga a su ritmo) y no se
  // puede encadenar mientras la anterior sigue activa
  if (s.surge < 1 || G.ability) return emit('abilityFail');
  s.surge = 0;
  world(G).chain = newChain(G, B.score.abilityCap);
  // con la mejora exclusiva de la partida (config/upgrades.js), la habilidad sale reforzada
  const lv = G.upgLv?.ability ?? 0;
  const mk = G.modLv ?? 0; // módulo de la nave (taller)
  G.ability = startAbility(W, lv || mk ? { ...G.skin, ability: boostedAbility(G.skin, lv, mk) } : G.skin);
  emit('ability', { id: G.skin.ability.id, skin: G.skin.id, x: s.x, y: s.y, color: G.skin.colors.glow });
}

function endAbility(G) {
  emit('abilityEnd', { id: G.ability.id, skin: G.skin.id, x: G.sat.x, y: G.sat.y });
  G.ability = null;
}

// Fin de partida o salida al menú: deja el debris en un estado limpio
export function stopAbility(G) {
  if (!G.ability) return;
  cancelAbility(world(G), G.ability);
  G.ability = null;
}
