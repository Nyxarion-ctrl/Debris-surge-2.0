// Naves del hangar: colores, estilo visual, stats y habilidad. Fuente única para canvas y UI.
// style.panels: wide | split | delta | heavy | ring | prism · style.aura: none | ghost | sun | ring | orbitals | prism | clock
export const SKINS = [
  {
    id: 'recon', name: 'Orbital Recon',
    colors: { body: '#241044', a: '#22d3ee', b: '#a855f7', glow: '#22d3ee', flame: '#fb923c' },
    style: { panels: 'wide', aura: 'none' },
    stats: { field: 1, pulse: 1, energy: 1 },
    ability: { id: 'sweep', cd: 14, burst: { radius: 1.6, force: 1.35 } },
    req: null,
  },
  {
    id: 'phantom', name: 'Phantom Recon',
    colors: { body: '#0f172a', a: '#e2e8f0', b: '#67e8f9', glow: '#a5f3fc', flame: '#67e8f9' },
    style: { panels: 'delta', aura: 'ghost' },
    stats: { field: 0.95, pulse: 1, energy: 1.2 },
    ability: { id: 'phase', cd: 18, dur: 4, mods: { invuln: 1 } },
    req: { kind: 'score', n: 5000 },
  },
  {
    id: 'nova', name: 'Solar Nova',
    colors: { body: '#2a1205', a: '#fbbf24', b: '#f97316', glow: '#f59e0b', flame: '#fde68a' },
    style: { panels: 'split', aura: 'sun' },
    stats: { field: 1.15, pulse: 0.95, energy: 1 },
    ability: { id: 'supernova', cd: 16, dur: 5, mods: { field: 2 } },
    req: { kind: 'score', n: 15000 },
  },
  {
    id: 'titan', name: 'Golden Titan',
    colors: { body: '#1c1408', a: '#facc15', b: '#d97706', glow: '#fde047', flame: '#fb923c' },
    style: { panels: 'heavy', aura: 'ring' },
    stats: { field: 0.9, pulse: 1.3, energy: 0.9 },
    ability: { id: 'hammer', cd: 16, dur: 6, mods: { pulseForce: 2 } },
    req: { kind: 'expelled', n: 300 },
  },
  {
    id: 'quantum', name: 'Quantum Void',
    colors: { body: '#0d0420', a: '#a78bfa', b: '#ec4899', glow: '#8b5cf6', flame: '#c4b5fd' },
    style: { panels: 'ring', aura: 'orbitals' },
    stats: { field: 1.1, pulse: 1.1, energy: 1 },
    ability: { id: 'singularity', cd: 20, dur: 3.5, mods: { field: 2.6 } },
    req: { kind: 'wave', n: 8 },
  },
  {
    id: 'aurora', name: 'Aurora Prism',
    colors: { body: '#062a27', a: '#34d399', b: '#f472b6', glow: '#5eead4', flame: '#a7f3d0' },
    style: { panels: 'prism', aura: 'prism' },
    stats: { field: 1.05, pulse: 1, energy: 1.15 },
    ability: { id: 'prism', cd: 18, dur: 6, mods: { score: 2 } },
    req: { kind: 'combo', n: 40 },
  },
  {
    id: 'chrono', name: 'Chrono Bastion',
    colors: { body: '#0a1a30', a: '#38bdf8', b: '#2dd4bf', glow: '#7dd3fc', flame: '#bae6fd' },
    style: { panels: 'wide', aura: 'clock' },
    stats: { field: 1, pulse: 1.1, energy: 1.1 },
    ability: { id: 'stasis', cd: 20, dur: 5, mods: { time: 0.45 } },
    req: { kind: 'games', n: 25 },
  },
];

export const getSkin = (id) => SKINS.find((s) => s.id === id) ?? SKINS[0];

export function reqValue(skin, save) {
  const s = save.stats;
  return { score: save.best.normal, expelled: s.expelled, wave: s.bestWave, combo: s.bestCombo, games: s.games }[skin.req.kind];
}

export const isUnlocked = (skin, save) => !skin.req || reqValue(skin, save) >= skin.req.n;
