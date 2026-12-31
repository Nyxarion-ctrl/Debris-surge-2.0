// PERFIL DEL DISPOSITIVO: gama baja · media · alta, detectada una vez al arrancar.
// Decide con qué nivel de calidad empieza el gobernador (perf.js), que luego se ajusta a lo
// que el equipo rinde de verdad. Pistas: memoria, núcleos, GPU (nombre del chip vía WebGL),
// tipo de pantalla. Ninguna es fiable sola (Safari no da memoria; algunos navegadores ocultan
// la GPU), por eso se combinan y ante la duda se elige «media».
// Expone G.tier y G.gpu para futuras mejoras (p. ej. el renderizador WebGL).

const LOW_GPU = /swiftshader|llvmpipe|software|mali-(4|t[0-9])|adreno \(tm\) [2-5]\d\d|powervr|sgx|intel.*hd graphics [2-5]\d{2,3}\b|intel.*(gma|hd graphics$)/i;
const HIGH_GPU = /rtx|gtx (9[6-9]0|1[0-9]{3})|radeon rx|rx [5-9]\d{2,3}|radeon pro|apple m\d|adreno \(tm\) (6[4-9]\d|7\d\d|8\d\d)|mali-g(7[6-9]|[89]\d\d?|71[05]|72\d)|immortalis|xclipse|iris xe|arc /i;

// El nombre se guarda: preguntarlo abre y cierra un contexto WebGL, y una vez por equipo basta
const KEY = 'ds2:gpu';
function gpuName() {
  try {
    const known = localStorage.getItem(KEY);
    if (known !== null) return known;
  } catch {
    // sin almacenamiento: se pregunta
  }
  const name = askGPU();
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // sin almacenamiento
  }
  return name;
}
function askGPU() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl', { powerPreference: 'low-power', failIfMajorPerformanceCaveat: false });
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return String(name || '');
  } catch {
    return '';
  }
}

export function detectTier() {
  const touch = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory; // GB (solo Chromium)
  const cores = navigator.hardwareConcurrency || 4;
  const gpu = gpuName();
  const small = Math.min(screen.width, screen.height) < 600;
  let score = 0;
  if (LOW_GPU.test(gpu)) score -= 2;
  if (HIGH_GPU.test(gpu)) score += 2;
  if (mem != null) score += mem <= 2 ? -2 : mem <= 3 ? -1 : mem >= 8 ? 1 : 0;
  score += cores <= 4 ? -1 : cores >= 8 ? 1 : 0;
  if (!touch) score += 1; // un PC suele ir sobrado para este juego
  if (/apple gpu/i.test(gpu) && cores >= 6) score += 1; // iPhone/iPad recientes
  const tier = score <= -2 ? 'low' : score >= 2 ? 'high' : 'mid';
  return { tier, gpu, touch, small, strong: HIGH_GPU.test(gpu) };
}
