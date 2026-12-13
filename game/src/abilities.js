// Skills, status effects, forced movement and the rising tide.
// Combos live here: ignite oil under a brute, drag a spitter into the
// shallows, shove a ghost into deep water, mark then focus fire.

import { TERRAIN, manhattan } from './config.js';
import { terrainAt, isPassable } from './pathing.js';
import { addFloater, logLine, unitAt } from './state.js';
import { dealDamage, healUnit, burstParticles } from './combat.js';
import { playSound } from './audio.js';

export function skillReady(unit, skill) {
  return !(unit.cooldowns[skill.id] > 0);
}

// Which tiles a skill may target right now (for the violet overlay).
export function skillTargetTiles(game, unit, skill) {
  const tiles = [];
  for (let r = 0; r < game.terrain.length; r++) {
    for (let c = 0; c < game.terrain[0].length; c++) {
      if (manhattan(unit, { col: c, row: r }) > skill.range) continue;
      const occupant = unitAt(game, c, r);
      if (skill.target === 'foe' && occupant && occupant.side !== unit.side) tiles.push({ col: c, row: r });
      if (skill.target === 'ally' && occupant && occupant.side === unit.side) tiles.push({ col: c, row: r });
      if (skill.target === 'oil' && terrainAt(game, c, r).kind === 'oil' && !terrainAt(game, c, r).burning) {
        tiles.push({ col: c, row: r });
      }
      if (skill.target === 'self' && c === unit.col && r === unit.row) tiles.push({ col: c, row: r });
    }
  }
  return tiles;
}

// Slide a unit step by step; stops at walls/units, deep water hurts and soaks.
export function pushUnit(game, unit, dc, dr, steps, sourceLabel) {
  let moved = 0;
  for (let i = 0; i < steps; i++) {
    const nc = unit.col + dc, nr = unit.row + dr;
    const tile = terrainAt(game, nc, nr);
    if (!tile) break;
    if (tile.kind === 'deep') {
      unit.status.soaked = 2;
      addFloater(game, unit.col, unit.row - 0.6, 'INTO THE DEEP!', '#6fc3ff', true);
      dealDamage(game, unit, 4, `${sourceLabel} — ${unit.name} is shoved toward deep water`);
      break;
    }
    if (!isPassable(game, nc, nr, unit)) {
      addFloater(game, unit.col, unit.row - 0.6, 'SLAM!', '#ffd166');
      dealDamage(game, unit, 2, `${sourceLabel} — ${unit.name} slams into an obstacle`);
      break;
    }
    unit.col = nc; unit.row = nr; moved++;
    enterTileEffects(game, unit, true);
    if (unit.dead) break;
  }
  if (moved) logLine(game, `${unit.name} is forced ${moved} tile${moved > 1 ? 's' : ''} to (${unit.col + 1},${unit.row + 1}).`, 'info');
  return moved;
}

// What happens when a unit ends up standing somewhere unpleasant.
export function enterTileEffects(game, unit, forced) {
  const tile = terrainAt(game, unit.col, unit.row);
  if (!tile) return;
  if (tile.kind === 'shallow' && !unit.status.soaked) {
    unit.status.soaked = 2;
    addFloater(game, unit.col, unit.row - 0.6, 'SOAKED', '#6fc3ff');
    if (!forced) logLine(game, `${unit.name} wades into the shallows and is soaked.`, 'info');
  }
  if (tile.burning > 0) {
    dealDamage(game, unit, 3, `Burning oil under ${unit.name}`, '#ff9a4d');
    if (!unit.dead) unit.status.burning = Math.max(unit.status.burning || 0, 1);
  }
}

export function igniteOil(game, col, row, sourceName) {
  const tile = terrainAt(game, col, row);
  if (!tile || tile.kind !== 'oil' || tile.burning) return false;
  tile.burning = 3;
  burstParticles(game, col, row, '#ff9a4d', 22);
  addFloater(game, col, row, 'IGNITED!', '#ff9a4d', true);
  logLine(game, `${sourceName} ignites the lamp oil — that tile burns for 3 rounds.`, 'good');
  playSound(game, 'ignite');
  const victim = unitAt(game, col, row);
  if (victim) {
    victim.status.burning = 2;
    dealDamage(game, victim, 4, 'Oil fire catches', '#ff9a4d');
  }
  // Fire creeps to neighbouring oil after a beat (chain combo).
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = terrainAt(game, col + dc, row + dr);
    if (n && n.kind === 'oil' && !n.burning) {
      n.burning = 2;
      logLine(game, 'The fire creeps to neighbouring oil!', 'good');
      const v2 = unitAt(game, col + dc, row + dr);
      if (v2) { v2.status.burning = 2; dealDamage(game, v2, 3, 'Creeping oil fire', '#ff9a4d'); }
    }
  }
  return true;
}

// Execute a hero skill on a chosen tile. Returns true if it consumed the action.
export function castSkill(game, unit, skill, col, row) {
  const target = unitAt(game, col, row);
  unit.cooldowns[skill.id] = skill.cooldown + 1; // ticks down at own turn start
  switch (skill.id) {
    case 'ignite':
      return igniteOil(game, col, row, unit.name);
    case 'banish': {
      if (!target) return false;
      addFloater(game, target.col, target.row - 0.7, 'FLARE!', '#ffd98a', true);
      burstParticles(game, target.col, target.row, '#ffd98a', 18);
      playSound(game, 'flare');
      target.status.stunned = 1;
      dealDamage(game, target, 4, `${unit.name}'s Banishing Flare`);
      logLine(game, `${target.name} is stunned and will lose its next activation.`, 'good');
      return true;
    }
    case 'drag': {
      if (!target) return false;
      playSound(game, 'drag');
      const dc = Math.sign(unit.col - target.col);
      const dr = Math.sign(unit.row - target.row);
      const step = Math.abs(unit.col - target.col) >= Math.abs(unit.row - target.row)
        ? [dc, 0] : [0, dr];
      logLine(game, `${unit.name} hooks ${target.name} and drags!`, 'good');
      pushUnit(game, target, step[0], step[1], 1, 'Drag Hook');
      if (!target.dead) dealDamage(game, target, 2, 'Drag Hook tears');
      return true;
    }
    case 'pin': {
      if (!target) return false;
      playSound(game, 'shoot');
      target.rooted = 1;
      addFloater(game, target.col, target.row - 0.7, 'ROOTED!', '#b8ff9e', true);
      dealDamage(game, target, 5, `${unit.name}'s Pinning Shot`);
      logLine(game, `${target.name} is pinned in place next activation.`, 'good');
      return true;
    }
    case 'wave': {
      if (!target) return false;
      playSound(game, 'wave');
      const dc = Math.sign(target.col - unit.col);
      const dr = Math.sign(target.row - unit.row);
      const step = Math.abs(target.col - unit.col) >= Math.abs(target.row - unit.row)
        ? [dc, 0] : [0, dr];
      target.status.soaked = 2;
      logLine(game, `${unit.name}'s wave shoves ${target.name} back!`, 'good');
      pushUnit(game, target, step[0], step[1], 2, 'Shoving Wave');
      if (!target.dead) dealDamage(game, target, 3, 'Shoving Wave');
      return true;
    }
    case 'mend': {
      if (!target) return false;
      healUnit(game, target, 8, `${unit.name}'s Mend`);
      target.status.shielded = 2;
      addFloater(game, target.col, target.row - 0.7, 'SHIELDED', '#8ef0e2');
      return true;
    }
    case 'mark': {
      if (!target) return false;
      target.status.marked = 2;
      addFloater(game, target.col, target.row - 0.7, 'MARKED +15%', '#ffc95e', true);
      logLine(game, `${unit.name} marks ${target.name} — whole squad +15% accuracy. Focus fire!`, 'good');
      playSound(game, 'mark');
      return true;
    }
    case 'smoke': {
      unit.evading = 1;
      addFloater(game, unit.col, unit.row - 0.7, 'SMOKE VEIL', '#bcd6e2', true);
      burstParticles(game, unit.col, unit.row, '#9db8c6', 16);
      logLine(game, `${unit.name} vanishes into lamp-smoke (+35% evasion).`, 'good');
      playSound(game, 'smoke');
      return true;
    }
    default:
      return false;
  }
}

// Start-of-activation upkeep: burning ticks, cooldowns, status decay.
export function tickUnitUpkeep(game, unit) {
  for (const id of Object.keys(unit.cooldowns)) {
    if (unit.cooldowns[id] > 0) unit.cooldowns[id]--;
  }
  if (unit.status.burning && !unit.dead) {
    dealDamage(game, unit, 3, `${unit.name} burns`, '#ff9a4d');
  }
  const tile = terrainAt(game, unit.col, unit.row);
  if (tile && tile.burning > 0 && !unit.dead) {
    dealDamage(game, unit, 3, `${unit.name} stands in burning oil`, '#ff9a4d');
  }
  if (tile && tile.kind === 'shallow') unit.status.soaked = Math.max(unit.status.soaked || 0, 1);
}

// End-of-round: statuses decay, oil burns down, the tide claims more stone.
export function endOfRound(game) {
  for (const unit of game.units) {
    for (const id of Object.keys(unit.status)) {
      unit.status[id]--;
      if (unit.status[id] <= 0) delete unit.status[id];
    }
    if (unit.rooted > 0) unit.rooted--;
  }
  for (const rowTiles of game.terrain) {
    for (const tile of rowTiles) {
      if (tile.burning > 0) {
        tile.burning--;
        if (tile.burning === 0 && tile.kind === 'oil') tile.kind = 'stone';
      }
      tile.tideWarn = false;
    }
  }
  advanceTide(game);
}

// The tide warns one round ahead (flashing tiles), then floods for real.
export function advanceTide(game) {
  const claimPerRound = 3;
  const flooding = game.tideOrder.slice(game.tideStep, game.tideStep + claimPerRound);
  const warning = game.tideOrder.slice(game.tideStep + claimPerRound, game.tideStep + claimPerRound * 2);
  for (const { col, row } of flooding) {
    const tile = terrainAt(game, col, row);
    if (!tile || tile.kind === 'high' || tile.kind === 'reef') continue;
    tile.kind = 'shallow';
    const occupant = unitAt(game, col, row);
    if (occupant) {
      occupant.status.soaked = 2;
      addFloater(game, col, row - 0.6, 'TIDE RISES!', '#6fc3ff');
    }
  }
  for (const { col, row } of warning) {
    const tile = terrainAt(game, col, row);
    if (tile) tile.tideWarn = true;
  }
  game.tideStep += claimPerRound;
  if (flooding.length) {
    logLine(game, '🌊 The tide rises — flashing tiles flood next round. Keep moving!', 'head');
    playSound(game, 'tide');
  }
}

export function terrainBlurb(kind) {
  return TERRAIN[kind] ? `${TERRAIN[kind].name}: ${TERRAIN[kind].blurb}` : '';
}
