// Combat math with receipts: every hit chance is a list of named modifiers
// so the forecast panel (and the log) can explain WHY a shot is good or bad.

import { TERRAIN, clamp, manhattan } from './config.js';
import { terrainAt, adjacentToKeeper, flankedBy } from './pathing.js';
import { addFloater, logLine } from './state.js';
import { playSound } from './audio.js';

// Returns { hit, damageMin, damageMax, reasons: [{label, delta}] }
export function forecastAttack(game, attacker, defender) {
  const reasons = [];
  let hit = attacker.weapon.hit;
  reasons.push({ label: `${attacker.weapon.name} base`, delta: hit, base: true });

  const atkTile = terrainAt(game, attacker.col, attacker.row);
  const defTile = terrainAt(game, defender.col, defender.row);
  const ranged = attacker.weapon.maxRange > 1;
  const dist = manhattan(attacker, defender);

  if (atkTile && TERRAIN[atkTile.kind].high) {
    hit += 10; reasons.push({ label: 'High ground', delta: 10 });
  }
  if (ranged && defTile && TERRAIN[defTile.kind].cover) {
    const cover = TERRAIN[defTile.kind].cover;
    hit -= cover; reasons.push({ label: 'Reef cover', delta: -cover });
  }
  if (defender.status.marked) {
    hit += 15; reasons.push({ label: 'Marked prey', delta: 15 });
  }
  if (flankedBy(game, attacker, defender)) {
    hit += 15; reasons.push({ label: 'Flanking', delta: 15 });
  }
  if (attacker.side === 'hero' && adjacentToKeeper(game, attacker, attacker.col, attacker.row)) {
    hit += 10; reasons.push({ label: 'Lantern aura', delta: 10 });
  }
  if (defender.evading > 0) {
    hit -= 35; reasons.push({ label: 'Smoke veil', delta: -35 });
  }
  if (ranged && dist >= 4) {
    hit -= 10; reasons.push({ label: 'Long shot', delta: -10 });
  }
  if (attacker.side === 'hero' && game.heroBonus.hit) {
    hit += game.heroBonus.hit;
    reasons.push({ label: 'Upgrade: sharpshooter', delta: game.heroBonus.hit });
  }

  let [dmgMin, dmgMax] = attacker.weapon.damage;
  if (attacker.side === 'hero') { dmgMin += game.heroBonus.damage; dmgMax += game.heroBonus.damage; }
  if (defender.status.soaked && (attacker.kind === 'harpooner' || attacker.kind === 'tidecaller')) {
    dmgMin += 2; dmgMax += 2;
    reasons.push({ label: 'Soaked target +2 dmg', delta: 0, note: true });
  }
  if (defender.status.shielded) {
    reasons.push({ label: 'Shield will halve it', delta: 0, note: true });
  }
  if (attacker.weapon.double) {
    reasons.push({ label: 'Strikes twice', delta: 0, note: true });
  }

  return { hit: clamp(hit, 5, 95), damageMin: dmgMin, damageMax: dmgMax, reasons };
}

export function rollDamage(game, attacker, defender, forecast) {
  const span = forecast.damageMax - forecast.damageMin;
  return forecast.damageMin + Math.floor(game.rng() * (span + 1));
}

// Apply damage with shield/burning bookkeeping, floaters, log and death.
export function dealDamage(game, target, amount, sourceLabel, color) {
  if (target.dead || amount <= 0) return 0;
  let dealt = amount;
  if (target.status.shielded) {
    dealt = Math.ceil(amount / 2);
    delete target.status.shielded;
    addFloater(game, target.col, target.row - 0.6, 'SHIELD BREAKS', '#8ef0e2');
    logLine(game, `${target.name}'s shield halves the hit (${amount} → ${dealt}).`, 'info');
  }
  target.hp -= dealt;
  target.flash = 0.25;
  addFloater(game, target.col, target.row, `-${dealt}`, color || '#ffd166', dealt >= 8);
  burstParticles(game, target.col, target.row, target.side === 'foe' ? '#c792ff' : '#ffd166', 10);
  if (sourceLabel) logLine(game, `${sourceLabel}: ${target.name} takes ${dealt} (HP ${Math.max(0, target.hp)}/${target.maxHp}).`,
    target.side === 'foe' ? 'good' : 'bad');
  if (target.hp <= 0) killUnit(game, target);
  return dealt;
}

export function killUnit(game, unit) {
  unit.hp = 0;
  unit.dead = true;
  unit.deathT = 0;
  unit.intent = null;
  addFloater(game, unit.col, unit.row - 0.5, unit.side === 'foe' ? 'BANISHED!' : 'DOWN!', '#ffffff', true);
  burstParticles(game, unit.col, unit.row, unit.color, 26);
  logLine(game, unit.side === 'foe'
    ? `${unit.title} dissolves into sea-foam.`
    : `${unit.name} the ${unit.title} is down!`, unit.side === 'foe' ? 'good' : 'bad');
  if (unit.side === 'foe') game.stats.kills++;
  playSound(game, unit.side === 'foe' ? 'banish' : 'down');
}

export function healUnit(game, target, amount, sourceLabel) {
  if (target.dead) return;
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  addFloater(game, target.col, target.row, `+${healed} HP`, '#7fe08a', true);
  burstParticles(game, target.col, target.row, '#7fe08a', 12);
  logLine(game, `${sourceLabel}: ${target.name} recovers ${healed} HP (${target.hp}/${target.maxHp}).`, 'good');
  playSound(game, 'heal');
}

export function burstParticles(game, col, row, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = game.rng() * Math.PI * 2;
    const speed = 0.6 + game.rng() * 1.8;
    game.particles.push({
      col, row, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.8,
      born: game.time, life: 0.45 + game.rng() * 0.4, color, size: 2 + game.rng() * 3,
    });
  }
}

// Resolve one weapon attack (twin knives roll twice). Returns true on any hit.
export function resolveWeaponAttack(game, attacker, defender) {
  const forecast = forecastAttack(game, attacker, defender);
  const strikes = attacker.weapon.double ? 2 : 1;
  let anyHit = false;
  attacker.lunge = 0.28;
  attacker.lungeDir = [Math.sign(defender.col - attacker.col), Math.sign(defender.row - attacker.row)];
  for (let s = 0; s < strikes && !defender.dead; s++) {
    game.stats.shots += attacker.side === 'hero' ? 1 : 0;
    const roll = Math.floor(game.rng() * 100) + 1;
    if (roll <= forecast.hit) {
      anyHit = true;
      if (attacker.side === 'hero') game.stats.hits++;
      const dmg = rollDamage(game, attacker, defender, forecast);
      if (attacker.side === 'hero') game.stats.damageDealt += dmg;
      playSound(game, attacker.weapon.maxRange > 1 ? 'shoot' : 'hit');
      dealDamage(game, defender, dmg,
        `${attacker.name}'s ${attacker.weapon.name} hits (${roll} ≤ ${forecast.hit}%)`);
    } else {
      playSound(game, 'miss');
      const why = missReason(forecast);
      addFloater(game, defender.col, defender.row, why, '#bcd6e2', true);
      logLine(game, `${attacker.name}'s ${attacker.weapon.name} misses ${defender.name} (${roll} > ${forecast.hit}%) — ${why.toLowerCase()}`,
        attacker.side === 'hero' ? 'bad' : 'good');
    }
  }
  return anyHit;
}

function missReason(forecast) {
  const negatives = forecast.reasons.filter((r) => r.delta < 0)
    .sort((a, b) => a.delta - b.delta);
  if (!negatives.length) return 'MISS!';
  const worst = negatives[0].label;
  if (worst === 'Reef cover') return 'COVER BLOCKS IT!';
  if (worst === 'Smoke veil') return 'SMOKE HIDES HER!';
  if (worst === 'Long shot') return 'TOO FAR!';
  return 'MISS!';
}
