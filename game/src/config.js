// Tidebreak Tactics — shared numbers: board geometry, palette, terrain rules.
// Everything visual is drawn in code; there are no image or audio assets.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const COLS = 10;
export const ROWS = 8;
export const TILE = 70;
export const BOARD_X = 18;
export const BOARD_Y = 92;
export const PANEL_X = 736;
export const PANEL_W = 526;

export const PALETTE = {
  ink: '#eaf4f8',
  dim: '#9db8c6',
  faint: '#6d8a99',
  panel: 'rgba(13,32,46,0.92)',
  panelEdge: '#2c546e',
  gold: '#ffc95e',
  lantern: '#ffd98a',
  hero: '#57d7c4',
  heroDark: '#1d7a6e',
  foe: '#c792ff',
  foeDark: '#6a3fa0',
  danger: '#ff6b6b',
  heal: '#7fe08a',
  moveBlue: 'rgba(64,156,255,0.22)',
  moveEdge: 'rgba(140,205,255,0.95)',
  attackRed: 'rgba(255,82,82,0.16)',
  attackEdge: 'rgba(255,140,140,0.95)',
  skillViolet: 'rgba(190,120,255,0.32)',
};

// Terrain kinds. moveCost is paid to ENTER the tile; Infinity blocks entry.
// cover: hit-chance penalty for ranged attacks against a unit standing here.
// high: lighthouse steps — bonus range and accuracy for whoever holds them.
export const TERRAIN = {
  stone:   { name: 'Causeway stone', moveCost: 1, cover: 0,  high: false, blurb: 'Firm footing.' },
  plank:   { name: 'Wreck deck',     moveCost: 1, cover: 0,  high: false, blurb: 'Salt-rotted boards.' },
  shallow: { name: 'Shallow water',  moveCost: 2, cover: 0,  high: false, blurb: 'Slow going; soaks whoever stands here.' },
  reef:    { name: 'Reef cover',     moveCost: 1, cover: 20, high: false, blurb: 'Rocks break line of fire: -20% to be hit at range.' },
  high:    { name: 'Lighthouse step',moveCost: 1, cover: 0,  high: true,  blurb: 'High ground: +1 range, +10% accuracy.' },
  oil:     { name: 'Lamp oil',       moveCost: 1, cover: 0,  high: false, blurb: 'Slick and flammable. Ignite it!' },
  deep:    { name: 'Deep water',     moveCost: Infinity, cover: 0, high: false, blurb: 'The tide owns this tile.' },
  rock:    { name: 'Barnacle rock',  moveCost: Infinity, cover: 0, high: false, blurb: 'Blocks movement and shots.' },
};

export const STATUS_INFO = {
  marked:  { label: 'MARKED',  color: '#ffc95e', blurb: '+15% to be hit by the whole squad.' },
  burning: { label: 'BURNING', color: '#ff9a4d', blurb: 'Takes 3 fire damage each turn.' },
  soaked:  { label: 'SOAKED',  color: '#6fc3ff', blurb: 'Harpoons and tide-waves bite deeper (+2).' },
  shielded:{ label: 'SHIELD',  color: '#8ef0e2', blurb: 'Next hit is halved, then the shield breaks.' },
  stunned: { label: 'STUNNED', color: '#ffe066', blurb: 'Loses its next activation.' },
  hasted:  { label: 'HASTED',  color: '#b8ff9e', blurb: '+2 movement this round.' },
};

// Deterministic seeded RNG (mulberry32) so ?seed= replays identically.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tileCenter(col, row) {
  return { x: BOARD_X + col * TILE + TILE / 2, y: BOARD_Y + row * TILE + TILE / 2 };
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

export function manhattan(a, b) {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}
