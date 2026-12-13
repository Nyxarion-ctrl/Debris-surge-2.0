// Retratos de la tripulación del Sector 7 (lore: js/config/lore.js). SVG vectorial dibujado
// a mano: busto con hombros y ropa, cabeza con volumen (luz desde la izquierda), ojos con
// iris/pupila/brillo, pelo en capas y los rasgos propios de cada personaje.
// portrait(id, { locked }) → cadena SVG (viewBox 200×240). Bloqueado = silueta.

const HEAD = 'M66 96 C66 58 134 58 134 96 C134 121 127 139 113 150 C107 155 93 155 87 150 C73 139 66 121 66 96 Z';

// ─── piezas comunes ────────────────────────────────────────────────────────────────
function defs(p, P) {
  return `<defs>
    <radialGradient id="${p}bg" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="${P.glow}" stop-opacity=".55"/><stop offset=".6" stop-color="${P.glow}" stop-opacity=".12"/><stop offset="1" stop-color="#030712" stop-opacity="0"/></radialGradient>
    <radialGradient id="${p}sk" cx=".38" cy=".38" r=".75"><stop offset="0" stop-color="${P.skin[0]}"/><stop offset=".55" stop-color="${P.skin[1]}"/><stop offset="1" stop-color="${P.skin[2]}"/></radialGradient>
    <linearGradient id="${p}nk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.skin[2]}"/><stop offset=".45" stop-color="${P.skin[1]}"/><stop offset="1" stop-color="${P.skin[1]}"/></linearGradient>
    <linearGradient id="${p}cl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${P.cloth[0]}"/><stop offset="1" stop-color="${P.cloth[1]}"/></linearGradient>
    <linearGradient id="${p}hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${P.hair[0]}"/><stop offset="1" stop-color="${P.hair[1]}"/></linearGradient>
    <radialGradient id="${p}ir" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${P.iris[0]}"/><stop offset="1" stop-color="${P.iris[1]}"/></radialGradient>
    <linearGradient id="${p}rim" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${P.rim}" stop-opacity=".5"/><stop offset=".1" stop-color="${P.rim}" stop-opacity="0"/></linearGradient>
    <linearGradient id="${p}sh" x1="0" y1="0" x2="1" y2="0"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
    <linearGradient id="${p}sv" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
    <clipPath id="${p}hc"><path d="${HEAD}"/></clipPath>
    <clipPath id="${p}frame"><rect width="200" height="240" rx="10"/></clipPath>
  </defs>`;
}

function backdrop(p) {
  let lines = '';
  for (let y = 4; y < 240; y += 4) lines += `M0 ${y}H200`;
  return `<rect width="200" height="240" fill="#060a18"/><rect width="200" height="240" fill="url(#${p}bg)"/>
    <path d="${lines}" stroke="#fff" stroke-opacity=".025" stroke-width="1"/>`;
}

function neck(p) {
  return `<path d="M86 132 L86 172 Q100 182 114 172 L114 132 Z" fill="url(#${p}nk)"/>
    <path d="M86 150 Q100 162 114 150 L114 158 Q100 168 86 158 Z" fill="#000" opacity=".18"/>`;
}

// ojo almendrado (cx, cy), mirada (gx, gy)
function eye(p, cx, cy, gx = 0, gy = 0, o = {}) {
  const w = o.w ?? 10;
  const almond = `M${cx - w} ${cy} C${cx - w / 2} ${cy - 6.4} ${cx + w / 2} ${cy - 6.4} ${cx + w} ${cy} C${cx + w / 2} ${cy + 4.6} ${cx - w / 2} ${cy + 4.6} ${cx - w} ${cy} Z`;
  const id = `${p}e${cx}`;
  const ix = cx + gx;
  const iy = cy - 0.6 + gy;
  return `<clipPath id="${id}"><path d="${almond}"/></clipPath>
    <path d="${almond}" fill="#f4efe9"/>
    <g clip-path="url(#${id})">
      <circle cx="${ix}" cy="${iy}" r="4.6" fill="${o.iris ? o.iris : `url(#${p}ir)`}"/>
      <circle cx="${ix}" cy="${iy}" r="4.6" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
      <circle cx="${ix}" cy="${iy}" r="${o.pupil ?? 2}" fill="#0a0a0a"/>
      <path d="${almond}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3" transform="translate(0 -1.6)"/>
    </g>
    <circle cx="${ix - 1.5}" cy="${iy - 1.6}" r="1.2" fill="#fff" opacity=".95"/>
    <path d="M${cx - w - 0.5} ${cy + 0.3} C${cx - w / 2} ${cy - 7} ${cx + w / 2} ${cy - 7} ${cx + w + 0.5} ${cy - 0.2}" fill="none" stroke="${o.lid ?? '#2a1a12'}" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M${cx - w + 2} ${cy - 5.6} C${cx - w / 2} ${cy - 10} ${cx + w / 2} ${cy - 10} ${cx + w - 1} ${cy - 5}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="1.2"/>
    <path d="M${cx - w + 2} ${cy + 3.4} C${cx - w / 3} ${cy + 5.4} ${cx + w / 3} ${cy + 5.4} ${cx + w - 2} ${cy + 3}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="1"/>`;
}

function features(p, P) {
  const g = P.gaze ?? [0, 0];
  return `
    ${eye(p, 84, 100, g[0], g[1], P.eyeL)}
    ${eye(p, 116, 100, g[0], g[1], P.eyeR)}
    <path d="M${P.browL}" fill="none" stroke="${P.brow}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M${P.browR}" fill="none" stroke="${P.brow}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M101 102 C101 110 104 116 106 120 C104 123 101 124 98 123" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M94 122.5 Q96.5 124.5 99 123.4 M101 123.4 Q103.5 124.5 106 122.5" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="1.3" stroke-linecap="round"/>
    <ellipse cx="96" cy="113" rx="2.4" ry="7" fill="#fff" opacity=".12"/>
    <path d="${P.mouth}" fill="${P.lip}"/>
    <path d="${P.mouthLine}" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>
    <ellipse cx="100" cy="140" rx="7" ry="2" fill="#000" opacity=".08"/>`;
}

function shade(p) {
  // sombra del lado derecho, mejillas y luz de contorno
  return `<g clip-path="url(#${p}hc)">
      <rect x="66" y="58" width="68" height="98" fill="url(#${p}sh)"/>
      <rect x="66" y="58" width="68" height="98" fill="url(#${p}sv)"/>
      <ellipse cx="80" cy="117" rx="9" ry="5" fill="#e0726a" opacity=".13"/>
      <ellipse cx="120" cy="117" rx="9" ry="5" fill="#e0726a" opacity=".1"/>
      <path d="${HEAD}" fill="url(#${p}rim)"/>
    </g>`;
}

function ears(p) {
  return `<path d="M67 96 C59 92 58 110 66 114 Z" fill="url(#${p}sk)"/><path d="M133 96 C141 92 142 110 134 114 Z" fill="url(#${p}sk)"/>
    <path d="M64 100 C62 104 63 108 66 110" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="1"/>`;
}

function frame(p, P, body, extra = '') {
  return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" role="img">${defs(p, P)}
    <g clip-path="url(#${p}frame)">${backdrop(p)}${body}</g>${extra}
    <rect x=".5" y=".5" width="199" height="239" rx="10" fill="none" stroke="${P.glow}" stroke-opacity=".45"/></svg>`;
}

// ─── personajes ────────────────────────────────────────────────────────────────────
const P = {
  varga: {
    glow: '#fb923c', rim: '#fdba74',
    skin: ['#f3d2b6', '#dcab88', '#a8735a'], cloth: ['#1e2a4a', '#0b1226'], hair: ['#d6d9de', '#8a9098'], iris: ['#9fb7cc', '#3d566e'],
    brow: '#8e9196', lip: '#b8766a', gaze: [1.2, 0],
    browL: '73 90 Q83 85 93 89', browR: '107 89 Q117 85 127 90',
    mouth: 'M90 135 Q100 132.5 110 135 Q100 139.5 90 135 Z', mouthLine: 'M89.5 135.2 Q100 136 110.5 135.2',
  },
  hara: {
    glow: '#2dd4bf', rim: '#5eead4',
    skin: ['#d9a37c', '#b77d55', '#7d4c31'], cloth: ['#3b4a4c', '#1a2426'], hair: ['#2b1d16', '#0d0806'], iris: ['#7a4a2a', '#2a160b'],
    brow: '#24160f', lip: '#a35a4e', gaze: [-0.5, 0.3],
    browL: '74 91 Q83 86.5 93 90', browR: '107 90 Q117 86.5 126 91',
    mouth: 'M90 134.5 Q95 131.5 100 133 Q105 131.5 110 134.5 Q100 141 90 134.5 Z', mouthLine: 'M90 134.8 Q100 136.4 110 134.8',
  },
  okafor: {
    glow: '#a78bfa', rim: '#c4b5fd',
    skin: ['#9a6646', '#714529', '#432616'], cloth: ['#5b4a3a', '#2a2018'], hair: ['#141010', '#050404'], iris: ['#5a3a22', '#1a0f08'],
    brow: '#0f0a08', lip: '#5e3424', gaze: [0, 0.6],
    browL: '73 91 Q83 88 93 91.5', browR: '107 91.5 Q117 88 127 91',
    mouth: 'M90 135 Q100 133 110 135 Q100 139 90 135 Z', mouthLine: 'M89.5 135.3 Q100 135.8 110.5 135.3',
  },
  vell: {
    glow: '#fbbf24', rim: '#fde68a',
    skin: ['#f6e3d4', '#e2c0aa', '#b48f7a'], cloth: ['#17171c', '#050507'], hair: ['#eef0f3', '#9aa0a8'], iris: ['#b9dcf2', '#4a7a9c'],
    brow: '#a7acb3', lip: '#b98276', gaze: [-1.4, 0],
    browL: '73 89.5 Q83 86 93 89', browR: '107 88.5 Q117 84 127 88',
    mouth: 'M90 135.5 Q100 133.5 111 133.5 Q101 138.5 90 135.5 Z', mouthLine: 'M89.5 135.6 Q101 136.2 111.5 133.4',
  },
};

const BODIES = {
  varga(p) {
    return `
      <path d="M0 240 L0 214 C8 192 42 182 72 177 L86 170 L114 170 L128 177 C158 182 192 192 200 214 L200 240 Z" fill="url(#${p}cl)"/>
      <path d="M78 176 L86 160 L100 176 L114 160 L122 176 L112 196 L100 184 L88 196 Z" fill="#141c34"/>
      <path d="M86 160 L100 176 L114 160" fill="none" stroke="#fb923c" stroke-width="2"/>
      <path d="M8 206 C30 190 52 184 72 180 L74 186 C54 190 32 196 12 212 Z" fill="#fb923c"/>
      <path d="M192 206 C170 190 148 184 128 180 L126 186 C146 190 168 196 188 212 Z" fill="#fb923c"/>
      <path d="M140 196 l8 -4 l8 4 M140 202 l8 -4 l8 4 M140 208 l8 -4 l8 4" fill="none" stroke="#fde68a" stroke-width="2"/>
      <rect x="36" y="202" width="26" height="15" rx="3" fill="#0b1226" stroke="#fb923c" stroke-opacity=".7"/>
      <text x="49" y="213" font-size="7" font-family="monospace" fill="#fdba74" text-anchor="middle">S-7</text>`;
  },
  hara(p) {
    return `
      <path d="M0 240 L0 216 C10 194 44 184 72 179 L86 168 L114 168 L128 179 C156 184 190 194 200 216 L200 240 Z" fill="url(#${p}cl)"/>
      <path d="M80 178 C86 196 92 206 100 212 C108 206 114 196 120 178 L114 168 Q100 180 86 168 Z" fill="#cfd6d6"/>
      <path d="M84 170 C88 186 94 198 100 204 C106 198 112 186 116 170" fill="none" stroke="#94a3a3" stroke-width="1.2"/>
      <path d="M100 192 L100 214" stroke="#9aa5a5" stroke-width="1"/>
      <path d="M95 214 L100 222 L105 214 L100 206 Z" fill="#2dd4bf" opacity=".9"/><circle cx="100" cy="214" r="9" fill="#2dd4bf" opacity=".18"/>
      <rect x="146" y="200" width="22" height="22" rx="4" fill="#1a2426" stroke="#2dd4bf" stroke-opacity=".7"/>
      <path d="M151 216 l6 -10 l6 10 Z" fill="none" stroke="#5eead4" stroke-width="1.5"/>
      <rect x="30" y="204" width="24" height="9" rx="2" fill="#e2b04a"/>`;
  },
  okafor(p) {
    return `
      <path d="M0 240 L0 212 C10 190 44 180 72 176 L84 168 L116 168 L128 176 C156 180 190 190 200 212 L200 240 Z" fill="url(#${p}cl)"/>
      <path d="M78 170 Q100 186 122 170 L124 182 Q100 198 76 182 Z" fill="#9aa3ad"/>
      <path d="M78 176 Q100 192 122 176" fill="none" stroke="#4a525c" stroke-width="2"/>
      <path d="M58 180 L76 240 M142 180 L124 240" stroke="#20180f" stroke-width="9"/>
      <path d="M58 180 L76 240 M142 180 L124 240" stroke="#c2410c" stroke-width="2.5" stroke-dasharray="6 5"/>
      <rect x="26" y="198" width="26" height="20" rx="3" fill="#2a2018" stroke="#a78bfa" stroke-opacity=".6"/>
      <path d="M30 212 L39 202 L48 212" fill="none" stroke="#fb923c" stroke-width="2"/>
      <path d="M48 200 L52 216" stroke="#000" stroke-width="2" opacity=".5"/>`;
  },
  vell(p) {
    return `
      <path d="M0 240 L0 214 C10 192 44 182 72 177 L86 166 L114 166 L128 177 C156 182 190 192 200 214 L200 240 Z" fill="url(#${p}cl)"/>
      <path d="M84 166 L84 184 Q100 192 116 184 L116 166 Q100 176 84 166 Z" fill="#0c0c10" stroke="#3a3a44" stroke-width="1"/>
      <path d="M72 178 L100 236 L128 178" fill="none" stroke="#2a2a33" stroke-width="2"/>
      <path d="M40 196 C60 188 74 186 84 186" fill="none" stroke="#c9a54a" stroke-opacity=".35" stroke-width="1"/>
      <path d="M150 196 C140 192 134 191 128 190" fill="none" stroke="#c9a54a" stroke-opacity=".35" stroke-width="1"/>
      <g transform="translate(146 204)"><path d="M0 -9 L8 0 L0 9 L-8 0 Z" fill="#fbbf24"/><path d="M0 -5 L4 0 L0 5 L-4 0 Z" fill="#78350f"/><path d="M-12 0 H-9 M9 0 H12" stroke="#fbbf24" stroke-width="1.4"/></g>`;
  },
};

const HAIR = {
  // canas con laterales rapados y flequillo largo peinado a un lado
  varga: {
    back: '',
    front: (p) => `
      <path d="M66 98 C64 80 66 66 72 58 L74 96 Z" fill="#9aa0a6" opacity=".55"/>
      <path d="M134 98 C136 80 134 66 128 58 L126 96 Z" fill="#9aa0a6" opacity=".55"/>
      <path d="M64 86 C60 52 88 34 112 38 C132 41 142 56 138 76 C130 70 118 68 104 69 C92 70 86 74 80 82 C76 72 70 74 64 86 Z" fill="url(#${p}hr)"/>
      <path d="M82 76 C90 66 106 62 124 64 M86 72 C96 62 112 58 130 62" fill="none" stroke="#f4f6f8" stroke-opacity=".6" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M84 52 C100 44 120 46 132 58 M78 60 C92 50 110 50 124 56" fill="none" stroke="#6b7178" stroke-opacity=".5" stroke-width="1"/>`,
  },
  // melena ondulada oscura recogida en un moño suelto, mechones sobre la cara
  hara: {
    back: (p) => `<path d="M60 100 C50 60 76 34 104 36 C136 38 152 62 146 104 C150 136 158 160 152 184 C138 176 136 150 132 128 L68 128 C64 150 60 170 50 182 C42 160 54 130 60 100 Z" fill="url(#${p}hr)"/>
      <ellipse cx="128" cy="42" rx="18" ry="14" fill="url(#${p}hr)"/>
      <path d="M116 36 C124 30 140 32 144 44" fill="none" stroke="#4a3328" stroke-width="1.2" opacity=".6"/>`,
    front: (p) => `
      <path d="M66 92 C62 62 86 44 106 46 C124 47 138 60 136 86 C130 70 120 62 106 62 C94 62 82 70 76 86 C74 96 70 104 68 114 Z" fill="url(#${p}hr)"/>
      <path d="M76 86 C80 74 90 66 100 64 C92 74 88 92 84 112 C80 104 76 96 76 86 Z" fill="#1a110c"/>
      <path d="M134 84 C138 98 138 112 134 124 C132 110 130 98 126 88 Z" fill="#1a110c"/>
      <path d="M84 56 C96 50 114 52 126 60 M90 62 C100 58 112 58 120 64" fill="none" stroke="#5a3d2e" stroke-opacity=".6" stroke-width="1.2"/>`,
  },
  // rapado muy corto con barba recortada
  okafor: {
    back: '',
    front: (p) => `
      <path d="M66 90 C64 56 88 44 100 44 C114 44 136 54 134 90 C130 72 118 62 100 62 C84 62 72 72 66 90 Z" fill="url(#${p}hr)" opacity=".92"/>
      <path d="M70 70 C84 52 116 52 130 70" fill="none" stroke="#3a2a22" stroke-width="1" opacity=".5"/>`,
    beard: (p) => `<path d="M72 120 C74 136 86 152 100 154 C114 152 126 136 128 120 C122 132 114 140 112 140 C106 134 94 134 88 140 C86 140 78 132 72 120 Z" fill="#120c0a" opacity=".92"/>
      <path d="M90 131 Q100 127 110 131 Q100 133 90 131 Z" fill="#120c0a"/>`,
  },
  // pelo plateado peinado hacia atrás, entradas marcadas
  vell: {
    back: (p) => `<path d="M64 100 C58 70 70 46 100 42 C130 46 142 70 136 100 L134 82 C126 66 116 62 100 62 C84 62 74 66 66 82 Z" fill="url(#${p}hr)"/>`,
    front: (p) => `
      <path d="M66 84 C64 54 86 38 104 39 C124 40 138 56 134 84 C128 74 122 71 116 71 C110 67 92 67 84 71 C76 73 70 76 66 84 Z" fill="url(#${p}hr)"/>
      <path d="M65 74 C63 84 64 94 68 100 L72 82 C70 78 68 76 65 74 Z M135 74 C137 84 136 94 132 100 L128 82 C130 78 132 76 135 74 Z" fill="url(#${p}hr)"/>
      <path d="M74 70 C84 52 110 46 128 60 M78 64 C92 50 116 48 130 66 M82 60 C96 46 118 46 132 72" fill="none" stroke="#7d848d" stroke-opacity=".55" stroke-width="1"/>`,
  },
};

const EXTRAS = {
  varga: () => `
    <path d="M120 106 L126 124" stroke="#a8644e" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>
    <path d="M73 104 l-4 2 M73 107 l-4 3 M127 104 l4 2 M127 107 l4 3" stroke="#000" stroke-opacity=".18" stroke-width=".9"/>
    <path d="M89 126 C86 130 86 134 88 138 M111 126 C114 130 114 134 112 138" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="1"/>
    <rect x="58" y="96" width="9" height="16" rx="3" fill="#1f2937" stroke="#fb923c" stroke-width="1"/>
    <circle cx="62.5" cy="100" r="1.6" fill="#fb923c"/>
    <path d="M62 112 C62 126 72 134 86 136" fill="none" stroke="#374151" stroke-width="1.8"/>
    <circle cx="87" cy="136" r="2" fill="#4b5563"/>`,
  hara: () => `
    <circle cx="116" cy="99" r="13" fill="#2dd4bf" opacity=".14"/>
    <circle cx="116" cy="99" r="13" fill="none" stroke="#cbd5e1" stroke-width="2.4"/>
    <circle cx="116" cy="99" r="10" fill="none" stroke="#5eead4" stroke-width=".8" stroke-dasharray="2 2"/>
    <path d="M109 99 H123 M116 92 V106" stroke="#5eead4" stroke-width=".6" opacity=".8"/>
    <path d="M129 99 C134 99 136 96 138 92" fill="none" stroke="#94a3b8" stroke-width="1.6"/>
    <path d="M79 116 m0 0 h.1 M83 118 h.1 M77 120 h.1 M121 117 h.1" stroke="#6b3e25" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>
    <circle cx="67" cy="114" r="1.8" fill="#e2b04a"/>`,
  okafor: (p) => `
    <path d="M118 112 C124 114 128 120 126 128 C122 124 118 120 118 112 Z" fill="#5a2f1f" opacity=".55"/>
    <path d="M66 70 L134 70" stroke="#a78bfa" stroke-opacity=".0"/>
    <g opacity=".85">
      <rect x="0" y="86" width="200" height="3" fill="#a78bfa" opacity=".22"/>
      <rect x="60" y="124" width="90" height="2" fill="#c4b5fd" opacity=".25"/>
      <rect x="40" y="58" width="70" height="1.5" fill="#fff" opacity=".15"/>
    </g>
    <path d="${HEAD}" fill="none" stroke="#a78bfa" stroke-opacity=".3" stroke-width="1.5" transform="translate(2.5 0)"/>
    <text x="12" y="20" font-size="8" font-family="monospace" fill="#c4b5fd" opacity=".8">REC · 14.11.2194</text>
    <circle cx="186" cy="17" r="3" fill="#ef4444"/>`,
  vell: () => `
    <circle cx="84" cy="99.4" r="4.8" fill="#fbbf24"/>
    <circle cx="84" cy="99.4" r="4.8" fill="none" stroke="#78350f" stroke-width=".8"/>
    <circle cx="84" cy="99.4" r="2.4" fill="none" stroke="#78350f" stroke-width=".8"/>
    <path d="M79.2 99.4 H88.8 M84 94.6 V104.2" stroke="#78350f" stroke-width=".5"/>
    <circle cx="82.6" cy="98" r="1" fill="#fff"/>
    <path d="M72 96 C70 92 72 88 76 88" fill="none" stroke="#fbbf24" stroke-width="1" opacity=".8"/>
    <path d="M112 130 C116 132 118 134 117 138" fill="none" stroke="#000" stroke-opacity=".15" stroke-width="1"/>`,
};

// VESPER-7: rostro holográfico de malla, sin cuerpo
function vesper(p, P) {
  const tri = [
    [76, 70, 100, 60, 100, 84], [100, 60, 124, 70, 100, 84], [76, 70, 70, 100, 100, 84], [124, 70, 130, 100, 100, 84],
    [70, 100, 84, 128, 100, 112], [130, 100, 116, 128, 100, 112], [70, 100, 100, 84, 100, 112], [130, 100, 100, 84, 100, 112],
    [84, 128, 100, 152, 100, 112], [116, 128, 100, 152, 100, 112],
  ];
  const mesh = tri.map((t) => `<path d="M${t[0]} ${t[1]} L${t[2]} ${t[3]} L${t[4]} ${t[5]} Z"/>`).join('');
  let dots = '';
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 70 + ((i * 37) % 30);
    dots += `<circle cx="${(100 + Math.cos(a) * r).toFixed(1)}" cy="${(108 + Math.sin(a) * r * 0.9).toFixed(1)}" r="${(0.8 + (i % 3) * 0.5).toFixed(1)}"/>`;
  }
  return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" role="img">${defs(p, P)}
    <g clip-path="url(#${p}frame)">${backdrop(p)}
      <g fill="#22d3ee" opacity=".6">${dots}</g>
      <path d="M30 240 C40 206 70 192 100 190 C130 192 160 206 170 240" fill="none" stroke="#22d3ee" stroke-opacity=".35" stroke-width="1.5"/>
      <path d="M50 240 C58 214 80 202 100 200 C120 202 142 214 150 240" fill="none" stroke="#22d3ee" stroke-opacity=".25" stroke-width="1"/>
      <path d="M100 152 L100 190" stroke="#22d3ee" stroke-opacity=".4" stroke-dasharray="3 3"/>
      <path d="${HEAD}" fill="#22d3ee" fill-opacity=".07" stroke="#67e8f9" stroke-width="1.6"/>
      <g fill="none" stroke="#22d3ee" stroke-opacity=".38" stroke-width=".8">${mesh}</g>
      <ellipse cx="100" cy="98" rx="52" ry="58" fill="none" stroke="#22d3ee" stroke-opacity=".18" stroke-dasharray="1 5"/>
      <path d="M74 100 C80 94 88 94 94 100 C88 104 80 104 74 100 Z M106 100 C112 94 120 94 126 100 C120 104 112 104 106 100 Z" fill="#cffafe"/>
      <circle cx="84" cy="99.5" r="3" fill="#0e7490"/><circle cx="116" cy="99.5" r="3" fill="#0e7490"/>
      <circle cx="84" cy="99.5" r="9" fill="#22d3ee" opacity=".25"/><circle cx="116" cy="99.5" r="9" fill="#22d3ee" opacity=".25"/>
      <path d="M92 134 H108" stroke="#67e8f9" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M88 134 H90 M110 134 H112" stroke="#67e8f9" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
      <text x="12" y="20" font-size="8" font-family="monospace" fill="#67e8f9" opacity=".8">VESPER-7 · ONLINE</text>
      <text x="12" y="230" font-size="7" font-family="monospace" fill="#67e8f9" opacity=".55">ERR 4118 · Δt +5y</text>
    </g><rect x=".5" y=".5" width="199" height="239" rx="10" fill="none" stroke="#22d3ee" stroke-opacity=".45"/></svg>`;
}

let uid = 0;
export function portrait(id, { locked = false } = {}) {
  const p = `pt${id}${++uid}`;
  if (locked) {
    return `<svg viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg" role="img"><rect width="200" height="240" rx="10" fill="#060a18"/>
      <path d="${HEAD}" fill="#1e293b"/><path d="M0 240 L0 214 C10 192 44 182 72 177 L86 168 L114 168 L128 177 C156 182 190 192 200 214 L200 240 Z" fill="#1e293b"/>
      <path d="M86 132 L86 172 L114 172 L114 132 Z" fill="#1e293b"/>
      <text x="100" y="108" font-size="34" font-family="monospace" fill="#334155" text-anchor="middle">?</text>
      <rect x=".5" y=".5" width="199" height="239" rx="10" fill="none" stroke="#334155"/></svg>`;
  }
  if (id === 'vesper') return vesper(p, { glow: '#22d3ee', rim: '#67e8f9', skin: ['#000', '#000', '#000'], cloth: ['#000', '#000'], hair: ['#000', '#000'], iris: ['#000', '#000'] });
  const C = P[id];
  const H = HAIR[id];
  const back = typeof H.back === 'function' ? H.back(p) : '';
  return frame(p, C, `
    ${back}
    ${BODIES[id](p)}
    ${neck(p)}
    ${ears(p)}
    <path d="${HEAD}" fill="url(#${p}sk)"/>
    ${shade(p)}
    ${features(p, C)}
    ${H.beard ? H.beard(p) : ''}
    ${H.front(p)}
    ${EXTRAS[id](p)}`);
}
