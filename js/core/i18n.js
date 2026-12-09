// Traducciones: t(clave, variables) y aplicación automática a [data-i18n].
import es from '../config/lang/es.js';
import en from '../config/lang/en.js';
import pt from '../config/lang/pt.js';
import ja from '../config/lang/ja.js';
import { emit } from './events.js';

const DICT = { es, en, pt, ja };
export const LANGS = Object.keys(DICT);
let cur = 'es';

export const getLang = () => cur;

export function detectLang() {
  const code = (navigator.language || 'es').slice(0, 2).toLowerCase();
  return DICT[code] ? code : 'en';
}

export function t(key, vars) {
  // Respaldo: idioma actual → inglés → español
  let s = DICT[cur][key] ?? DICT.en[key] ?? DICT.es[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
  return s;
}

export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}

export function setLang(code) {
  cur = DICT[code] ? code : 'es';
  document.documentElement.lang = cur;
  applyI18n();
  emit('lang', cur);
}
