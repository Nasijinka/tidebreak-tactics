// Deterministic screenshot scenes (?shot=cover|battle|forecast|upgrade).
// Each builds a real mid-game position with the normal state machinery —
// units, HP, statuses, intents and log lines — then freezes input so the
// frame shows exactly what a player would see.

import { startEncounter, logLine, unitById } from './state.js';
import { refreshAllIntents } from './ai.js';

function place(game, kind, col, row, hp) {
  const unit = game.units.find((u) => u.kind === kind && !u.dead);
  if (!unit) return null;
  unit.col = col; unit.row = row; unit.px = col; unit.py = row;
  if (hp != null) unit.hp = hp;
  return unit;
}

function placeFoe(game, kind, occurrence, col, row, hp) {
  const foes = game.units.filter((u) => u.kind === kind);
  const unit = foes[occurrence];
  if (!unit) return null;
  unit.col = col; unit.row = row; unit.px = col; unit.py = row;
  if (hp != null) unit.hp = hp;
  return unit;
}

// Put `active` at the head of the queue, everyone else in speed order.
function setActive(game, active, moveLeft, actionLeft) {
  const rest = game.units.filter((u) => !u.dead && u.id !== active.id)
    .sort((a, b) => b.speed - a.speed);
  game.queue = [active.id, ...rest.map((u) => u.id)];
  game.queueIndex = 0;
  game.activeId = active.id;
  active.moveLeft = moveLeft;
  active.actionLeft = actionLeft;
}

function clearLog(game, lines) {
  game.log = lines.map(([text, tone]) => ({ text, tone }));
}

export function buildShotScene(game, shot) {
  game.shotMode = shot;
  game.busy = false;
  if (shot === 'cover') buildCoverScene(game);
  else if (shot === 'battle') buildBattleScene(game);
  else if (shot === 'forecast') buildForecastScene(game);
  else if (shot === 'upgrade') buildUpgradeScene(game);
  refreshAllIntents(game);
  return game;
}

function buildCoverScene(game) {
  startEncounter(game, 0);
  // Squad posed mid-causeway, ghosts closing in — visible behind the title.
  place(game, 'keeper', 3, 4, 26);
  place(game, 'harpooner', 2, 5, 20);
  place(game, 'tidecaller', 4, 5, 18);
  place(game, 'scout', 5, 4, 17);
  placeFoe(game, 'drifter', 0, 7, 3, 14);
  placeFoe(game, 'drifter', 1, 8, 4, 11);
  placeFoe(game, 'spitter', 0, 7, 1, 12);
  placeFoe(game, 'drifter', 2, 6, 6, 14);
  placeFoe(game, 'spitter', 1, 9, 6, 12);
  game.terrain[2][7].burning = 2; // oil tile (7,2) alight for drama
  const keeper = game.units.find((u) => u.kind === 'keeper');
  setActive(game, keeper, 4, 1);
  game.phase = 'title';
  game.hover = null;
  clearLog(game, [
    ['Encounter 1 — The Flooded Causeway', 'head'],
    ['Drifters ride the first surge onto the stones.', 'info'],
  ]);
}

function buildBattleScene(game) {
  startEncounter(game, 1);
  game.round = 3;
  // Mid-fight on the wreck deck: scout acting, brute burning, oil alight.
  const scout = place(game, 'scout', 4, 4, 13);
  place(game, 'keeper', 3, 5, 21);
  place(game, 'harpooner', 2, 6, 16);
  place(game, 'tidecaller', 5, 6, 18);
  const brute = placeFoe(game, 'brute', 0, 6, 3, 19);
  brute.status.burning = 2;
  brute.status.marked = 2;
  placeFoe(game, 'drifter', 0, 6, 5, 9);
  const spitter = placeFoe(game, 'spitter', 0, 8, 2, 12);
  spitter.status.soaked = 2;
  placeFoe(game, 'drifter', 1, 7, 4, 14);
  placeFoe(game, 'spitter', 1, 8, 0, 7);
  placeFoe(game, 'drifter', 2, 9, 6, 14);
  game.terrain[3][5].burning = 2; // deck oil burning beside the brute
  game.terrain[6][1].tideWarn = true;
  game.terrain[6][2].tideWarn = true;
  game.terrain[5][1].tideWarn = true;
  setActive(game, scout, 6, 1);
  game.mode = 'attack'; // red knife-range ring + blue move range together
  game.hover = { col: 6, row: 4 };
  game.banner = null;
  clearLog(game, [
    ['Encounter 2 — Deck of the Drowned Bell', 'head'],
    ['Pip marks Tide Brute — whole squad +15% accuracy. Focus fire!', 'good'],
    ['Maren ignites the lamp oil — that tile burns for 3 rounds.', 'good'],
    ['Tide Brute burns: takes 3 (HP 19/34).', 'good'],
    ['🌊 The tide rises — flashing tiles flood next round.', 'head'],
    ['Brine Spitter attacks Sella (55% to hit).', 'bad'],
    ['Brine spit misses Sella (71 > 55%) — cover blocks it!', 'good'],
    ["Ivo's Harpoon hits Tide Brute (38 ≤ 90%): takes 7 (HP 19/34).", 'good'],
    ["Pip's turn — knives strike twice, or mark the next target.", 'info'],
  ]);
}

function buildForecastScene(game) {
  startEncounter(game, 2);
  game.round = 2;
  // Ivo on a lighthouse step, lantern beside him, marked spitter in reef
  // cover, Pip flanking behind it — every modifier on show at once.
  const harpooner = place(game, 'harpooner', 3, 1, 20);
  place(game, 'keeper', 3, 2, 24);
  place(game, 'tidecaller', 4, 6, 15);
  place(game, 'scout', 6, 1, 17);
  const spitter = placeFoe(game, 'spitter', 0, 5, 1, 12);
  spitter.status.marked = 2;
  spitter.status.soaked = 2;
  placeFoe(game, 'caller', 0, 5, 0, 24);
  placeFoe(game, 'brute', 0, 2, 3, 28);
  placeFoe(game, 'spitter', 1, 8, 1, 12);
  placeFoe(game, 'drifter', 0, 2, 4, 14);
  placeFoe(game, 'drifter', 1, 7, 4, 10);
  placeFoe(game, 'drifter', 2, 5, 5, 14);
  setActive(game, harpooner, 4, 1);
  game.mode = 'attack';
  game.hover = { col: 5, row: 1 };
  game.banner = null;
  clearLog(game, [
    ['Encounter 3 — The Lighthouse Steps', 'head'],
    ['Pip marks Brine Spitter — whole squad +15% accuracy.', 'good'],
    ["Sella's wave shoves Brine Spitter back into the shallows!", 'good'],
    ['The Caller hastens the Tide Brute.', 'bad'],
    ["Ivo takes the lighthouse step: +1 range, +10% accuracy.", 'info'],
    ['Hover shows every modifier before you commit the shot.', 'info'],
  ]);
}

function buildUpgradeScene(game) {
  startEncounter(game, 0);
  place(game, 'keeper', 4, 3, 19);
  place(game, 'harpooner', 3, 4, 14);
  place(game, 'tidecaller', 5, 5, 18);
  place(game, 'scout', 6, 3, 11);
  for (const foe of game.units.filter((u) => u.side === 'foe')) {
    foe.dead = true; foe.hp = 0; foe.deathT = 2;
  }
  game.stats.kills = 5;
  game.phase = 'upgrade';
  game.upgradeChoices = UPGRADE_POOL.slice(0, 3);
  game.hover = null;
  clearLog(game, [
    ['Encounter 1 — The Flooded Causeway', 'head'],
    ['Drift Ghost dissolves into sea-foam.', 'good'],
    ['✦ Surge repelled! Choose a blessing for the squad.', 'head'],
  ]);
}

export const UPGRADE_POOL = [
  { id: 'damage', icon: '⚔️', name: 'Sharpened Iron', blurb: '+2 damage on every warden weapon for the rest of the night.' },
  { id: 'heal', icon: '🏮', name: 'Lamp-Lit Rest', blurb: 'Heal the whole squad 10 HP right now, before the next surge.' },
  { id: 'move', icon: '🥾', name: 'Causeway Boots', blurb: '+1 movement for every warden. Outrun the rising tide.' },
  { id: 'hit', icon: '🎯', name: 'Sharpshooter Oil', blurb: '+8% accuracy for the whole squad on every attack.' },
  { id: 'vitality', icon: '♥️', name: 'Sea-Salt Vigour', blurb: '+6 max HP for every warden, healed by the same amount.' },
  { id: 'shield', icon: '🛡️', name: 'Warded Lanterns', blurb: 'Every warden starts each encounter shielded (first hit halved).' },
];

export function unitForShot(game, id) {
  return unitById(game, id);
}
