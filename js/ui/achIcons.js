// Iconos de los logros (24×24, trazo) y la medalla hexagonal que los contiene.
const P = {
  absorb: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  clean: '<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  expel: '<circle cx="8" cy="16" r="3"/><path d="M11 13l8-8M14 5h5v5"/>',
  toxic: '<circle cx="12" cy="12" r="2"/><path d="M12 10a6 6 0 0 1-3-5.2 8 8 0 0 0-5 7.2h6M14 12h6a8 8 0 0 0-5-7.2A6 6 0 0 1 12 10M11 13.7l-3 5.2a8 8 0 0 0 8 0l-3-5.2"/>',
  meteor: '<circle cx="15" cy="9" r="4.5"/><path d="M11.5 12.5L4 20M9 9.5L5 13.5M14.5 14.5L10.5 18.5"/>',
  hulk: '<path d="M4 9l8-5 8 5v6l-8 5-8-5z"/><path d="M4 9l8 5 8-5M12 14v6"/>',
  unstable: '<circle cx="12" cy="13" r="6"/><path d="M15 7l2-3M16.5 4.5l2 .5M12 10v3l2 2"/>',
  combo: '<path d="M5 17l4-4 3 3 7-8"/><path d="M15 8h4v4"/>',
  carom: '<circle cx="7" cy="16" r="3"/><circle cx="17" cy="8" r="3"/><path d="M9.5 14L14.5 10M4 6l3 3M20 18l-3-3"/>',
  surge: '<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>',
  mult: '<path d="M6 6l12 12M18 6L6 18"/><circle cx="12" cy="12" r="9.5"/>',
  wave: '<path d="M3 15c3 0 3-4 6-4s3 4 6 4 3-4 6-4"/><path d="M3 19c3 0 3-4 6-4s3 4 6 4 3-4 6-4" opacity=".5"/><path d="M12 3v5M9.5 5.5L12 3l2.5 2.5"/>',
  chaos: '<path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.2 2.3-5 3.5-7.8.7 1.6 1.5 2.4 2.6 2.9C12 6.6 13 4.4 15 3c-.3 3.1 3.5 5.7 3.5 11.2 0 3.9-2.6 6.8-6.5 6.8z"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M8 12h2l1.2-2 1.6 4 1.2-2h2"/>',
  overload: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
  time: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2.5h4"/>',
  score: '<path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8L3.5 9.2l5.9-.8z"/>',
  tangle: '<circle cx="12" cy="12" r="4"/><path d="M8.5 9.5C6 9 5 6.500 6.500 4M15 8.800c1-2.300 3.500-3 5.500-1.300M15.500 14.500c2.500.5 3.500 3 2 5.500M9 15.200c-1 2.300-3.500 3-5.500 1.300"/>',
  kessler: '<circle cx="12" cy="12" r="3"/><path d="M12 3a9 9 0 1 1-8.600 6.300"/><path d="M5 4.500l1.500 1.500M8 3l.5 1M3.500 7l1.200.3"/>',
  blitz: '<circle cx="12" cy="13" r="8"/><path d="M13 7l-3 6h4l-3 5"/>',
  record: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20h7M10 17h4"/>',
  games: '<path d="M12 3c3 2.5 4.5 6 4.5 10l-2 3h-5l-2-3C7.5 9 9 5.5 12 3z"/><circle cx="12" cy="10" r="1.5"/><path d="M9.5 16l-2 4 3-1.5M14.5 16l2 4-3-1.5"/>',
  pulse: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="10" stroke-dasharray="3 3"/>',
  peace: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 12l-6.4 6.4M12 12l6.4 6.4"/>',
  ability: '<path d="M12 2.5l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z"/><circle cx="18.5" cy="18.5" r="2"/>',
  power: '<path d="M12 3l7.5 4.3v9.4L12 21l-7.5-4.3V7.3z"/><path d="M13 7.5l-3 5h4l-3 4"/>',
  distance: '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-25 12 12)"/><circle cx="20" cy="8.5" r="1.2"/>',
  speed: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5M7 16h.5M16.5 16h.5"/>',
  c_normal: '<path d="M5 8l6-3 8 4-2 8-8 2-5-5z"/><path d="M11 5l-1 7 7 3M10 12l-5 1"/>',
  c_satellite: '<rect x="9.5" y="9" width="5" height="6" rx="1"/><rect x="2" y="10" width="6" height="4"/><rect x="16" y="10" width="6" height="4"/><path d="M12 9V5M8 12h1.5M14.5 12H16"/>',
  c_military: '<path d="M12 3l2 4v9l-2 4-2-4V7z"/><path d="M10 14l-4 3v-3l4-3M14 14l4 3v-3l-4-3"/>',
  c_special: '<path d="M12 3l3 5-3 13-3-13z"/><path d="M9 8h6"/>',
  c_ancient: '<path d="M12 2.5l6 6-6 13-6-13z"/><path d="M6 8.5h12M12 2.5v19"/>',
  c_legendary: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2.2 2.2M16.8 16.8L19 19M19 5l-2.2 2.2M7.2 16.8L5 19"/>',
  collection: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
  unit: '<path d="M12 2.5l1.8 3.4.7 5.1 5.5 2.4-.4 2.4-5 .4.4 3.6-3 1.7-3-1.7.4-3.6-5-.4-.4-2.4L9.5 11l.7-5.1z"/>',
  modes: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 11l6-3.5M9 13l6 3.5"/>',
  // Reacción en cadena: tres eslabones (piezas que se empujan) · Señal del día: antena y ondas
  chain: '<circle cx="5" cy="17" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="19" cy="7" r="2.5"/><path d="M7 15.5l2.8-2M14.2 10.5l2.6-1.9M17 3.5l3.5 0M21 3.5v3.5"/>',
  signal: '<path d="M12 13v8M9 21h6"/><circle cx="12" cy="11" r="2"/><path d="M8.3 7.3a5.2 5.2 0 0 0 0 7.4M15.7 7.3a5.2 5.2 0 0 1 0 7.4M5.5 4.5a9.2 9.2 0 0 0 0 13M18.5 4.5a9.2 9.2 0 0 1 0 13"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5 19h14"/>',
};

export const achIcon = (k) => P[k] ?? P.score;

// Colores por nivel: bronce · plata · oro · órbita (degradado cian → violeta)
export const TIER = [null,
  { a: '#fdba74', b: '#b45309', name: 'bronze' },
  { a: '#f1f5f9', b: '#64748b', name: 'silver' },
  { a: '#fde68a', b: '#d97706', name: 'gold' },
  { a: '#67e8f9', b: '#a855f7', name: 'orbit' },
];

let uid = 0;
// Medalla hexagonal: borde del color del nivel, núcleo oscuro, icono y anillo de progreso
export function medal(a, p, done) {
  const T = TIER[a.tier];
  const id = `md${uid++}`;
  const hex = 'M32 3 57 17.5v29L32 61 7 46.5v-29z';
  const inner = 'M32 9.5 51.5 20.8v22.4L32 54.5 12.5 43.2V20.8z';
  const C = 2 * Math.PI * 27;
  return `<svg class="medal" viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="8" y1="4" x2="56" y2="60"><stop offset="0" stop-color="${T.a}"/><stop offset="1" stop-color="${T.b}"/></linearGradient>
    <radialGradient id="${id}r" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${done ? T.b : '#1e293b'}" stop-opacity="${done ? 0.55 : 0.9}"/><stop offset="1" stop-color="#020617"/></radialGradient></defs>
    ${done ? '' : `<circle cx="32" cy="32" r="27" fill="none" stroke="rgba(148,163,184,.12)" stroke-width="2.5"/><circle class="medal__ring" cx="32" cy="32" r="27" fill="none" stroke="url(#${id})" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/>`}
    <path d="${hex}" fill="url(#${id}r)" stroke="url(#${id})" stroke-width="${done ? 2.5 : 1.2}" ${done ? '' : 'stroke-opacity=".45"'}/>
    <path d="${inner}" fill="none" stroke="url(#${id})" stroke-width=".8" stroke-opacity="${done ? 0.7 : 0.18}"/>
    ${done ? `<path d="M20 12 44 12" stroke="#fff" stroke-opacity=".35" stroke-width="1.2" stroke-linecap="round"/>` : ''}
    <g transform="translate(20 20)" fill="none" stroke="${done ? T.a : 'rgba(148,163,184,.55)'}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${achIcon(a.icon)}</g>
  </svg>`;
}
