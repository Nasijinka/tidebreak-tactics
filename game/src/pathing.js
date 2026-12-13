// Movement and targeting geometry: Dijkstra over terrain costs (shallow
// water costs 2), weapon range rings, and line-of-sight past barnacle rock.

import { COLS, ROWS, TERRAIN, manhattan } from './config.js';
import { unitAt } from './state.js';

export function inBounds(col, row) {
  return col >= 0 && row >= 0 && col < COLS && row < ROWS;
}

export function terrainAt(game, col, row) {
  return inBounds(col, row) ? game.terrain[row][col] : null;
}

export function isPassable(game, col, row, ignoreUnit) {
  const tile = terrainAt(game, col, row);
  if (!tile) return false;
  if (TERRAIN[tile.kind].moveCost === Infinity) return false;
  const occupant = unitAt(game, col, row);
  return !occupant || occupant === ignoreUnit;
}

// All tiles a unit can reach with its remaining movement, with cheapest
// cost and a parent pointer so the UI can draw the chosen path.
export function reachableTiles(game, unit) {
  const budget = unit.moveLeft + (unit.status.hasted ? 2 : 0);
  const best = new Map();
  const key = (c, r) => `${c},${r}`;
  best.set(key(unit.col, unit.row), { col: unit.col, row: unit.row, cost: 0, parent: null });
  const frontier = [{ col: unit.col, row: unit.row, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(key(cur.col, cur.row)).cost) continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = cur.col + dc, nr = cur.row + dr;
      if (!isPassable(game, nc, nr, unit)) continue;
      const step = TERRAIN[terrainAt(game, nc, nr).kind].moveCost;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const prev = best.get(key(nc, nr));
      if (!prev || cost < prev.cost) {
        best.set(key(nc, nr), { col: nc, row: nr, cost, parent: key(cur.col, cur.row) });
        frontier.push({ col: nc, row: nr, cost });
      }
    }
  }
  best.delete(key(unit.col, unit.row));
  return best;
}

export function pathTo(reachable, unit, col, row) {
  const path = [];
  let node = reachable.get(`${col},${row}`);
  if (!node) return path;
  while (node) {
    path.unshift({ col: node.col, row: node.row });
    node = node.parent ? reachable.get(node.parent) || { col: unit.col, row: unit.row, parent: null } : null;
    if (node && node.col === unit.col && node.row === unit.row) break;
  }
  return path;
}

// Effective weapon range: high ground stretches ranged weapons by one.
export function weaponRange(game, unit) {
  const tile = terrainAt(game, unit.col, unit.row);
  const highBonus = tile && TERRAIN[tile.kind].high && unit.weapon.maxRange > 1 ? 1 : 0;
  return { min: unit.weapon.minRange, max: unit.weapon.maxRange + highBonus };
}

export function tilesInRange(game, unit, minRange, maxRange) {
  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const d = manhattan(unit, { col: c, row: r });
      if (d >= minRange && d <= maxRange) tiles.push({ col: c, row: r });
    }
  }
  return tiles;
}

// Bresenham line; barnacle rock blocks, everything else is low enough to
// shoot over (reef gives cover instead of blocking).
export function hasLineOfSight(game, from, to) {
  let x0 = from.col, y0 = from.row;
  const x1 = to.col, y1 = to.row;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (guard++ < 40) {
    if (x0 === x1 && y0 === y1) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === x1 && y0 === y1) return true;
    const tile = terrainAt(game, x0, y0);
    if (tile && tile.kind === 'rock') return false;
  }
  return true;
}

export function canTargetWithWeapon(game, attacker, defender) {
  const range = weaponRange(game, attacker);
  const d = manhattan(attacker, defender);
  if (d < range.min || d > range.max) return false;
  if (range.max > 1 && !hasLineOfSight(game, attacker, defender)) return false;
  return true;
}

// Would moving to (col,row) put the unit next to a friendly Keeper's lantern?
export function adjacentToKeeper(game, unit, col, row) {
  return game.units.some((u) =>
    !u.dead && u.kind === 'keeper' && u.side === unit.side && u.id !== unit.id &&
    Math.abs(u.col - col) + Math.abs(u.row - row) === 1);
}

export function flankedBy(game, attacker, defender) {
  // A friendly unit on the opposite side of the defender = flanking.
  const dc = Math.sign(defender.col - attacker.col);
  const dr = Math.sign(defender.row - attacker.row);
  const behind = { col: defender.col + dc, row: defender.row + dr };
  const ally = unitAt(game, behind.col, behind.row);
  return !!(ally && ally.side === attacker.side && ally.id !== attacker.id);
}
