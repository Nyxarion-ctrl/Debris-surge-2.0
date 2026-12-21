// EFECTO KESSLER — el clímax de cada partida.
// El síndrome de Kessler es real: cuando la órbita tiene demasiada basura, los choques
// generan más basura y se encadenan hasta volverla inservible. Aquí la saturación del
// anillo es esa amenaza:
//   · desde el 80 %: RIESGO KESSLER — el HUD lo anuncia, aparece un velo rojo en los bordes
//     y suena una alarma que se acelera al acercarse al 100 %
//   · al 100 % (orbital.js · cascade): COLAPSO DE KESSLER — rótulo grande, cámara lenta,
//     ondas desde el planeta; cuesta una vida y despeja el anillo. Si era la última vida,
//     el informe lo dice: «Colapso de Kessler».
// Todo es DOM con CSS (velo y rótulo) y un pitido: no añade órdenes de dibujo al juego.
import { on, emit } from '../core/events.js';

const K = { G: null, hud: null, veil: null, banner: null, beepT: 0, level: '' };

export function initKessler(G, hud) {
  K.G = G;
  K.hud = hud;
  K.veil = hud.querySelector('[data-kessler-veil]');
  K.banner = hud.querySelector('[data-kessler]');
  on('overload', () => {
    G.kessler = true; // el informe sabe si la última vida se perdió así
    K.banner.classList.remove('is-on');
    void K.banner.offsetWidth;
    K.banner.classList.add('is-on');
    setTimeout(() => K.banner.classList.remove('is-on'), 2200);
  });
  on('gameover', () => set(''));
}

function set(level) {
  if (level === K.level) return;
  K.level = level;
  K.hud.dataset.kessler = level;
}

export function tickKessler(dt) {
  const G = K.G;
  if (G.phase !== 'playing' || G.modeCfg?.tutorial) return set('');
  const s = G.saturation;
  set(s >= 0.92 ? 'crit' : s >= 0.8 ? 'risk' : '');
  if (s < 0.85) {
    K.beepT = 0;
    return;
  }
  // alarma: más rápida cuanto más cerca del colapso
  if ((K.beepT -= dt) <= 0) {
    const k = Math.min(1, (s - 0.85) / 0.15);
    emit('kesslerBeep', { k });
    K.beepT = 1.1 - k * 0.75;
  }
}
