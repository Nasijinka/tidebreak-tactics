// Enemy AI with visible intent. Ghosts focus the weakest warden they can
// reach, ranged ghosts prefer reef cover and high steps, everyone avoids
// burning oil when they can — and the player sees the plan as an icon
// over each ghost's head plus a line in the log.

import { TERRAIN, manhattan } from './config.js';
import { reachableTiles, terrainAt, canTargetWithWeapon, hasLineOfSight } from './pathing.js';
import { livingUnits, logLine, addFloater } from './state.js';
import { forecastAttack, resolveWeaponAttack, burstParticles } from './combat.js';
import { FOE_KINDS, spawnUnit } from './units.js';
import { playSound } from './audio.js';

function scoreTileFor(game, foe, col, row, target) {
  const tile = terrainAt(game, col, row);
  let score = 0;
  const dist = Math.abs(col - target.col) + Math.abs(row - target.row);
  const probe = { ...foe, col, row };
  if (canTargetWithWeapon(game, probe, target)) score += 60;
  score -= dist * 4;
  if (TERRAIN[tile.kind].cover && foe.weapon.maxRange > 1) score += 14;
  if (TERRAIN[tile.kind].high) score += 12;
  if (tile.burning > 0) score -= 45;              // ghosts fear the lamp-oil fire
  if (tile.kind === 'oil') score -= 10;
  if (tile.kind === 'shallow') score -= 6;
  // Prefer standing next to friends (flanking pressure) over standing alone.
  for (const ally of livingUnits(game, 'foe')) {
    if (ally.id !== foe.id && Math.abs(ally.col - col) + Math.abs(ally.row - row) === 1) score += 4;
  }
  return score;
}

export function pickTarget(game, foe) {
  const heroes = livingUnits(game, 'hero');
  if (!heroes.length) return null;
  // Focus fire: weakest reachable hero, marked heroes draw extra attention
  // from the Caller, and the brute just walks at whoever is closest.
  return heroes.slice().sort((a, b) => {
    const scoreA = a.hp + manhattan(foe, a) * (foe.kind === 'brute' ? 6 : 2);
    const scoreB = b.hp + manhattan(foe, b) * (foe.kind === 'brute' ? 6 : 2);
    return scoreA - scoreB;
  })[0];
}

// Compute (and store) what this ghost intends to do — shown as an icon.
export function planIntent(game, foe) {
  if (foe.dead) { foe.intent = null; return; }
  if (foe.status.stunned) { foe.intent = { type: 'stunned', label: '💫 stunned' }; return; }
  if (foe.kind === 'caller' && game.round >= 2 && livingUnits(game, 'foe').length < 7) {
    foe.intent = { type: 'summon', label: '🌀 will summon' };
    return;
  }
  const target = pickTarget(game, foe);
  if (!target) { foe.intent = null; return; }
  foe.intent = {
    type: 'attack', targetId: target.id,
    label: `⚔ → ${target.name}`,
  };
}

export function refreshAllIntents(game) {
  for (const foe of livingUnits(game, 'foe')) planIntent(game, foe);
}

// Run one ghost activation. Movement is applied instantly to grid coords;
// render positions (px/py) ease after it, so it reads as a glide.
export function runEnemyActivation(game, foe) {
  if (foe.dead) return;
  if (foe.status.stunned) {
    delete foe.status.stunned;
    addFloater(game, foe.col, foe.row - 0.6, 'STUNNED — SKIPS!', '#ffe066', true);
    logLine(game, `${foe.title} is stunned and loses its activation.`, 'good');
    return;
  }

  if (foe.kind === 'caller') {
    const foes = livingUnits(game, 'foe');
    if (game.round >= 2 && foes.length < 7 && game.rng() < 0.75) {
      summonDrifter(game, foe);
      return;
    }
    // Otherwise hasten the slowest ally, then still take a shot if able.
    const ally = foes.filter((u) => u.id !== foe.id && !u.status.hasted)
      .sort((a, b) => a.speed - b.speed)[0];
    if (ally && game.rng() < 0.5) {
      ally.status.hasted = 1;
      addFloater(game, ally.col, ally.row - 0.6, 'HASTED +2 MOVE', '#b8ff9e');
      logLine(game, `The Caller hastens the ${ally.title}.`, 'bad');
      playSound(game, 'summon');
    }
  }

  const target = pickTarget(game, foe);
  if (!target) return;

  // Move to the best reachable tile (respecting root), then attack if able.
  if (!foe.rooted) {
    foe.moveLeft = foe.move;
    const reach = reachableTiles(game, foe);
    let best = { col: foe.col, row: foe.row, score: scoreTileFor(game, foe, foe.col, foe.row, target) };
    for (const tile of reach.values()) {
      const score = scoreTileFor(game, foe, tile.col, tile.row, target) - tile.cost * 0.5;
      if (score > best.score) best = { col: tile.col, row: tile.row, score };
    }
    if (best.col !== foe.col || best.row !== foe.row) {
      foe.col = best.col; foe.row = best.row;
      const tile = terrainAt(game, foe.col, foe.row);
      if (tile.kind === 'shallow') foe.status.soaked = 2;
      if (tile.burning > 0) {
        logLine(game, `${foe.title} is forced through burning oil!`, 'good');
      }
    }
  } else {
    addFloater(game, foe.col, foe.row - 0.6, 'ROOTED!', '#b8ff9e');
  }

  if (canTargetWithWeapon(game, foe, target) && hasLineOfSight(game, foe, target)) {
    const fc = forecastAttack(game, foe, target);
    logLine(game, `${foe.title} attacks ${target.name} (${fc.hit}% to hit).`, 'bad');
    resolveWeaponAttack(game, foe, target);
  } else {
    logLine(game, `${foe.title} drifts toward ${target.name}.`, 'info');
  }
}

function summonDrifter(game, caller) {
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]];
  for (const [dc, dr] of spots) {
    const col = caller.col + dc, row = caller.row + dr;
    const tile = terrainAt(game, col, row);
    if (!tile || TERRAIN[tile.kind].moveCost === Infinity) continue;
    if (game.units.some((u) => !u.dead && u.col === col && u.row === row)) continue;
    const ghost = spawnUnit(FOE_KINDS.drifter, col, row);
    game.units.push(ghost);
    burstParticles(game, col, row, '#7ef0ff', 24);
    addFloater(game, col, row - 0.6, 'SUMMONED!', '#7ef0ff', true);
    logLine(game, 'The Caller sings a new Drifter out of the tide!', 'bad');
    playSound(game, 'summon');
    return;
  }
  logLine(game, 'The Caller\'s hymn finds no room to take shape.', 'good');
}
