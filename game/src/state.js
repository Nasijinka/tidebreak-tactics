// Central game state and the initiative (turn-order) machinery.
// Activations interleave by speed: scout, caller, harpooner, keeper… —
// never "whole team, then whole team". The queue strip shows what's next.

import { ENCOUNTERS, buildTerrain, tideClaimOrder } from './maps.js';
import { HERO_KINDS, FOE_KINDS, spawnUnit, resetUnitIds } from './units.js';
import { makeRng } from './config.js';

export const HERO_ORDER = ['keeper', 'harpooner', 'tidecaller', 'scout'];

export function createGame(seed) {
  resetUnitIds();
  return {
    seed,
    rng: makeRng(seed),
    phase: 'title', // title | battle | upgrade | victory | defeat
    encounterIndex: 0,
    terrain: [],
    tideOrder: [],
    tideStep: 0,
    units: [],
    queue: [],        // unit ids in activation order this round
    queueIndex: 0,
    round: 1,
    activeId: null,
    mode: 'move',     // move | attack | skill
    activeSkill: null,
    hover: null,      // {col,row}
    banner: null,     // {text, sub, until}
    floaters: [],     // floating combat text
    projectiles: [],
    particles: [],
    log: [],
    upgrades: [],     // chosen upgrade ids
    upgradeChoices: [],
    heroBonus: { damage: 0, move: 0, hit: 0, maxHp: 0 },
    stats: { kills: 0, shots: 0, hits: 0, damageDealt: 0 },
    helpOpen: false,
    muted: false,
    busy: false,      // an animation / enemy activation is resolving
    shotMode: null,
    time: 0,
  };
}

export function logLine(game, text, tone = 'info') {
  game.log.push({ text, tone });
  if (game.log.length > 60) game.log.splice(0, game.log.length - 60);
}

export function unitById(game, id) {
  return game.units.find((u) => u.id === id) || null;
}

export function livingUnits(game, side) {
  return game.units.filter((u) => !u.dead && (!side || u.side === side));
}

export function unitAt(game, col, row) {
  return game.units.find((u) => !u.dead && u.col === col && u.row === row) || null;
}

export function activeUnit(game) {
  return unitById(game, game.activeId);
}

// Start (or restart) an encounter, carrying hero HP and upgrades across.
export function startEncounter(game, index, carryHp) {
  const enc = ENCOUNTERS[index];
  game.encounterIndex = index;
  game.terrain = buildTerrain(enc);
  game.tideOrder = tideClaimOrder(game.terrain);
  game.tideStep = 0;
  game.round = 1;
  game.units = [];
  HERO_ORDER.forEach((kind, i) => {
    const [col, row] = enc.heroes[i];
    const def = HERO_KINDS[kind];
    const hp = carryHp && carryHp[kind] != null
      ? Math.max(1, Math.min(def.hp + game.heroBonus.maxHp, carryHp[kind]))
      : def.hp + game.heroBonus.maxHp;
    const unit = spawnUnit(def, col, row, hp);
    unit.maxHp = def.hp + game.heroBonus.maxHp;
    unit.move = def.move + game.heroBonus.move;
    game.units.push(unit);
  });
  for (const foe of enc.foes) {
    game.units.push(spawnUnit(FOE_KINDS[foe.kind], foe.col, foe.row));
  }
  game.phase = 'battle';
  game.mode = 'move';
  game.activeSkill = null;
  game.floaters = [];
  game.projectiles = [];
  logLine(game, enc.title, 'head');
  logLine(game, enc.intro, 'info');
  buildQueue(game);
}

export function buildQueue(game) {
  game.queue = livingUnits(game)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === 'hero' ? -1 : 1) || a.id - b.id)
    .map((u) => u.id);
  game.queueIndex = 0;
}

// Upcoming activations for the queue strip, wrapping into next round's order.
export function upcomingQueue(game, count) {
  const out = [];
  const alive = livingUnits(game).slice()
    .sort((a, b) => b.speed - a.speed || (a.side === 'hero' ? -1 : 1) || a.id - b.id);
  for (let i = game.queueIndex; i < game.queue.length && out.length < count; i++) {
    const u = unitById(game, game.queue[i]);
    if (u && !u.dead) out.push(u);
  }
  let guard = 0;
  while (out.length < count && alive.length && guard++ < 40) {
    for (const u of alive) {
      if (out.length >= count) break;
      out.push(u);
    }
  }
  return out;
}

export function heroHpSnapshot(game) {
  const snap = {};
  for (const u of game.units) if (u.side === 'hero') snap[u.kind] = Math.max(0, u.hp);
  return snap;
}

export function showBanner(game, text, sub) {
  game.banner = { text, sub: sub || '', until: game.time + 1.6, born: game.time };
}

export function addFloater(game, col, row, text, color, big) {
  game.floaters.push({
    col, row, text, color: color || '#ffffff',
    born: game.time, life: big ? 1.5 : 1.15, big: !!big,
    drift: (game.rng() - 0.5) * 0.5,
  });
}
