// The three encounters: flooded causeway, wreck deck, lighthouse steps.
// Legend: . stone  = plank  ~ shallow  r reef cover  ^ high step
//         o lamp oil  W deep water  # barnacle rock (blocks shots)

const CHAR_TO_TERRAIN = {
  '.': 'stone', '=': 'plank', '~': 'shallow', 'r': 'reef',
  '^': 'high', 'o': 'oil', 'W': 'deep', '#': 'rock',
};

export const ENCOUNTERS = [
  {
    id: 'causeway',
    title: 'Encounter 1 — The Flooded Causeway',
    intro: 'Drifters ride the first surge onto the stones. Hold the causeway!',
    grid: [
      'WW..r...WW',
      'W...~~..rW',
      '..r.~~.o..',
      '.o..##....',
      '....##.~r.',
      '..r..~~...',
      '.~~..o..r.',
      'WW..^...WW',
    ],
    heroes: [[1, 6], [2, 7], [4, 7], [0, 5]],
    foes: [
      { kind: 'drifter', col: 8, row: 1 },
      { kind: 'drifter', col: 9, row: 3 },
      { kind: 'spitter', col: 7, row: 0 },
      { kind: 'drifter', col: 8, row: 5 },
      { kind: 'spitter', col: 9, row: 6 },
    ],
  },
  {
    id: 'wreck',
    title: 'Encounter 2 — Deck of the Drowned Bell',
    intro: 'A wreck blocks the channel. Something huge is climbing its hull…',
    grid: [
      'WW===r==WW',
      'W==o====rW',
      '.==##==~~.',
      'r.=##o.=~.',
      '..=====.r.',
      '.~r==o==..',
      '..~~===r~.',
      'WW.^..^.WW',
    ],
    heroes: [[1, 6], [3, 7], [6, 7], [0, 4]],
    foes: [
      { kind: 'brute', col: 8, row: 2 },
      { kind: 'drifter', col: 7, row: 1 },
      { kind: 'spitter', col: 9, row: 4 },
      { kind: 'drifter', col: 6, row: 3 },
      { kind: 'spitter', col: 8, row: 0 },
      { kind: 'drifter', col: 9, row: 6 },
    ],
  },
  {
    id: 'lighthouse',
    title: 'Encounter 3 — The Lighthouse Steps',
    intro: 'The Caller sings the tide up the steps. Silence it before the lamp drowns!',
    grid: [
      'WW.^^^^.WW',
      'W..^rr^..W',
      '..o....o..',
      '.r.####.r.',
      '....oo....',
      '.~~....~~.',
      '..r.^^.r..',
      'WW..^^..WW',
    ],
    heroes: [[2, 6], [4, 7], [6, 7], [8, 6]],
    foes: [
      { kind: 'caller', col: 5, row: 0 },
      { kind: 'brute', col: 3, row: 2 },
      { kind: 'spitter', col: 1, row: 1 },
      { kind: 'spitter', col: 8, row: 1 },
      { kind: 'drifter', col: 2, row: 4 },
      { kind: 'drifter', col: 7, row: 4 },
      { kind: 'drifter', col: 5, row: 3 },
    ],
  },
];

export function buildTerrain(encounter) {
  return encounter.grid.map((line) =>
    [...line].map((ch) => ({ kind: CHAR_TO_TERRAIN[ch] || 'stone', burning: 0, tideWarn: false })),
  );
}

// Tiles the rising tide will claim, nearest-to-deep-water first. Each round
// the next few become shallow, then deep — the map shrinks under both sides.
export function tideClaimOrder(terrain) {
  const rows = terrain.length;
  const cols = terrain[0].length;
  const dist = Array.from({ length: rows }, () => Array(cols).fill(99));
  const queue = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (terrain[r][c].kind === 'deep') { dist[r][c] = 0; queue.push([c, r]); }
    }
  }
  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      if (dist[nr][nc] > dist[r][c] + 1) {
        dist[nr][nc] = dist[r][c] + 1;
        queue.push([nc, nr]);
      }
    }
  }
  const order = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const kind = terrain[r][c].kind;
      if (kind === 'stone' || kind === 'plank' || kind === 'oil') {
        order.push({ col: c, row: r, dist: dist[r][c] });
      }
    }
  }
  return order.sort((a, b) => a.dist - b.dist || a.row - b.row || a.col - b.col);
}
