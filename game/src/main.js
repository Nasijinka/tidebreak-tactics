// Tidebreak Tactics — assembly and turn engine.
// Four lighthouse wardens hold a flooding causeway against tide-ghosts
// across three encounters. Speed-interleaved activations, terrain that
// matters (reef cover, high steps, burning oil, rising tide), skill
// combos, and a damage forecast that shows its working before every shot.

import { VIEW_W, VIEW_H, manhattan } from './config.js';
import {
  createGame, startEncounter, buildQueue, activeUnit, livingUnits,
  unitAt, logLine, showBanner, heroHpSnapshot,
} from './state.js';
import { reachableTiles, pathTo, tilesInRange, weaponRange, canTargetWithWeapon } from './pathing.js';
import { forecastAttack, resolveWeaponAttack } from './combat.js';
import { castSkill, skillTargetTiles, skillReady, enterTileEffects, tickUnitUpkeep, endOfRound } from './abilities.js';
import { runEnemyActivation, refreshAllIntents } from './ai.js';
import { drawBackdrop, drawBoard, drawProjectilesAndParticles, drawFloaters } from './render-board.js';
import { drawAllUnits } from './render-units.js';
import {
  drawTopBar, drawSidePanel, drawActionBar, drawBanner,
  drawTitleOverlay, drawUpgradeOverlay, drawEndOverlay, drawHelpOverlay,
} from './hud.js';
import { attachInput } from './input.js';
import { playSound, startAmbience, toggleMute } from './audio.js';
import { buildShotScene, UPGRADE_POOL } from './shots.js';
import { ENCOUNTERS } from './maps.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = createGame(seed);
game.buttons = [];
game.view = { scale: 1, ox: 0, oy: 0 };
game.hoverPx = null;
game.shieldStart = false;

if (shot && ['cover', 'battle', 'forecast', 'upgrade'].includes(shot)) {
  buildShotScene(game, shot);
} else {
  startEncounter(game, 0);
  game.phase = 'title';
  const first = livingUnits(game, 'hero')[0];
  game.activeId = first ? first.id : null;
}

// ---------------------------------------------------------------- turn flow

function beginRun() {
  game.heroBonus = { damage: 0, move: 0, hit: 0, maxHp: 0 };
  game.upgrades = [];
  game.shieldStart = false;
  game.stats = { kills: 0, shots: 0, hits: 0, damageDealt: 0 };
  game.log = [];
  startEncounter(game, 0);
  showBanner(game, ENCOUNTERS[0].title.replace('Encounter 1 — ', ''), 'Banish every ghost. Mind the tide!');
  refreshAllIntents(game);
  advanceToNextActivation(true);
}

function advanceToNextActivation(firstOfEncounter) {
  if (checkEncounterEnd()) return;
  if (!firstOfEncounter) game.queueIndex++;
  let guard = 0;
  while (guard++ < 60) {
    if (game.queueIndex >= game.queue.length) {
      endOfRound(game);
      game.round++;
      buildQueue(game);
      logLine(game, `— Round ${game.round} —`, 'head');
      showBanner(game, `Round ${game.round}`, 'The tide keeps rising…');
      if (checkEncounterEnd()) return;
    }
    const unit = game.units.find((u) => u.id === game.queue[game.queueIndex]);
    if (unit && !unit.dead) {
      beginActivation(unit);
      return;
    }
    game.queueIndex++;
  }
}

function beginActivation(unit) {
  game.activeId = unit.id;
  game.mode = 'move';
  game.activeSkill = null;
  unit.evading = Math.max(0, unit.evading - 1);
  tickUnitUpkeep(game, unit);
  if (checkEncounterEnd()) return;
  if (unit.dead) { advanceToNextActivation(false); return; }

  unit.moveLeft = unit.rooted > 0 && unit.side === 'hero' ? 0 : unit.move;
  unit.actionLeft = 1;
  refreshAllIntents(game);

  if (unit.side === 'hero') {
    if (unit.status.stunned) {
      delete unit.status.stunned;
      logLine(game, `${unit.name} is stunned and loses this turn!`, 'bad');
      showBanner(game, `${unit.name} is stunned!`, 'The flare-blindness passes…');
      game.busy = true;
      setTimeout(() => { game.busy = false; advanceToNextActivation(false); }, 900);
      return;
    }
    playSound(game, 'turn');
    logLine(game, `${unit.name}'s turn (move ${unit.moveLeft}, ★ action ready).`, 'info');
    announce(`${unit.name} the ${unit.title} to act. Move ${unit.moveLeft}, one action.`);
  } else {
    game.busy = true;
    setTimeout(() => {
      if (game.phase !== 'battle') { game.busy = false; return; }
      runEnemyActivation(game, unit);
      refreshAllIntents(game);
      setTimeout(() => {
        game.busy = false;
        if (!checkEncounterEnd()) advanceToNextActivation(false);
      }, 620);
    }, 680);
  }
}

function endPlayerTurn() {
  const unit = activeUnit(game);
  if (unit && unit.side === 'hero') {
    logLine(game, `${unit.name} waits, lantern raised.`, 'info');
  }
  advanceToNextActivation(false);
}

function maybeAutoEndTurn() {
  const unit = activeUnit(game);
  if (unit && unit.side === 'hero' && unit.moveLeft <= 0 && unit.actionLeft <= 0
    && game.phase === 'battle' && !game.busy) {
    game.busy = true;
    setTimeout(() => {
      game.busy = false;
      if (game.phase === 'battle') advanceToNextActivation(false);
    }, 650);
  }
}

// Returns true when the encounter/run just ended (caller must stop).
function checkEncounterEnd() {
  if (game.phase !== 'battle') return game.phase !== 'title';
  const heroesAlive = livingUnits(game, 'hero').length;
  const foesAlive = livingUnits(game, 'foe').length;
  if (heroesAlive === 0) {
    game.phase = 'defeat';
    playSound(game, 'defeat');
    logLine(game, 'The last warden falls. The lamp goes dark.', 'bad');
    announce('Defeat. The tide takes the lamp.');
    return true;
  }
  if (foesAlive === 0) {
    if (game.encounterIndex >= ENCOUNTERS.length - 1) {
      game.phase = 'victory';
      playSound(game, 'victory');
      logLine(game, '🏮 The Caller is silenced. The lamp still burns!', 'head');
      announce('Victory! The lamp still burns.');
    } else {
      offerUpgrades();
    }
    return true;
  }
  return false;
}

function offerUpgrades() {
  game.phase = 'upgrade';
  const pool = UPGRADE_POOL.slice();
  game.upgradeChoices = [];
  while (game.upgradeChoices.length < 3 && pool.length) {
    const i = Math.floor(game.rng() * pool.length);
    game.upgradeChoices.push(pool.splice(i, 1)[0]);
  }
  playSound(game, 'upgrade');
  logLine(game, '✦ Surge repelled! Choose a blessing for the squad.', 'head');
  announce('Surge repelled. Choose one of three upgrades.');
}

function applyUpgrade(id) {
  const choice = UPGRADE_POOL.find((u) => u.id === id);
  if (!choice) return;
  game.upgrades.push(id);
  const carry = heroHpSnapshot(game);
  if (id === 'damage') game.heroBonus.damage += 2;
  if (id === 'move') game.heroBonus.move += 1;
  if (id === 'hit') game.heroBonus.hit += 8;
  if (id === 'vitality') {
    game.heroBonus.maxHp += 6;
    for (const kind of Object.keys(carry)) carry[kind] += 6;
  }
  if (id === 'heal') {
    for (const kind of Object.keys(carry)) carry[kind] += 10;
  }
  if (id === 'shield') game.shieldStart = true;
  logLine(game, `Blessing chosen: ${choice.name}.`, 'good');
  const next = game.encounterIndex + 1;
  startEncounter(game, next, carry);
  if (game.shieldStart) {
    for (const hero of livingUnits(game, 'hero')) hero.status.shielded = 99;
  }
  showBanner(game, ENCOUNTERS[next].title.replace(/^Encounter \d — /, ''), ENCOUNTERS[next].intro);
  refreshAllIntents(game);
  advanceToNextActivation(true);
}

// ------------------------------------------------------------- player verbs

function currentReachable(unit) {
  if (!unit || unit.moveLeft <= 0 || unit.rooted > 0) return new Map();
  return reachableTiles(game, unit);
}

function playerMoveTo(unit, col, row) {
  const reach = currentReachable(unit);
  const node = reach.get(`${col},${row}`);
  if (!node) return false;
  unit.moveLeft -= node.cost;
  unit.col = col;
  unit.row = row;
  playSound(game, 'move');
  logLine(game, `${unit.name} moves to (${col + 1},${row + 1}) — ${unit.moveLeft} move left.`, 'info');
  enterTileEffects(game, unit, false);
  refreshAllIntents(game);
  if (!checkEncounterEnd()) maybeAutoEndTurn();
  return true;
}

function playerAttack(unit, defender) {
  if (unit.actionLeft <= 0 || !canTargetWithWeapon(game, unit, defender)) return false;
  unit.actionLeft = 0;
  game.mode = 'move';
  if (unit.weapon.maxRange > 1) {
    game.projectiles.push({
      fromCol: unit.col, fromRow: unit.row, toCol: defender.col, toRow: defender.row,
      born: game.time, dur: 0.32, color: unit.color,
    });
  }
  resolveWeaponAttack(game, unit, defender);
  refreshAllIntents(game);
  if (!checkEncounterEnd()) maybeAutoEndTurn();
  return true;
}

function playerCastSkill(unit, skill, col, row) {
  if (unit.actionLeft <= 0 || !skillReady(unit, skill)) return false;
  const valid = skillTargetTiles(game, unit, skill)
    .some((t) => t.col === col && t.row === row);
  if (!valid) return false;
  unit.actionLeft = 0;
  game.mode = 'move';
  game.activeSkill = null;
  castSkill(game, unit, skill, col, row);
  refreshAllIntents(game);
  if (!checkEncounterEnd()) maybeAutoEndTurn();
  return true;
}

// ------------------------------------------------------------------- input

function onTileClick(col, row) {
  if (game.helpOpen) { game.helpOpen = false; return; }
  if (game.phase !== 'battle' || game.busy || game.shotMode) return;
  const unit = activeUnit(game);
  if (!unit || unit.side !== 'hero') return;
  const occupant = unitAt(game, col, row);

  if (game.mode === 'skill' && game.activeSkill) {
    if (playerCastSkill(unit, game.activeSkill, col, row)) return;
    game.mode = 'move';
    game.activeSkill = null;
    return;
  }
  if (occupant && occupant.side === 'foe') {
    if (playerAttack(unit, occupant)) return;
    const range = weaponRange(game, unit);
    const d = manhattan(unit, occupant);
    logLine(game, d < range.min
      ? `${occupant.title} is inside ${unit.weapon.name}'s dead zone (min range ${range.min}). Step back!`
      : d > range.max
        ? `${occupant.title} is out of range (${d} > ${range.max}). Move closer or take high ground.`
        : `No line of sight to ${occupant.title} — barnacle rock blocks the shot.`, 'bad');
    playSound(game, 'miss');
    return;
  }
  if (occupant && occupant.side === 'hero' && occupant.id !== unit.id) {
    logLine(game, `${occupant.name} acts on their own turn — queue shows when.`, 'info');
    return;
  }
  playerMoveTo(unit, col, row);
}

function onButton(id) {
  if (game.shotMode) return;
  if (id === 'start' || id === 'restart') { beginRun(); return; }
  if (id.startsWith('upgrade:')) { applyUpgrade(id.slice('upgrade:'.length)); return; }
  const unit = activeUnit(game);
  if (!unit || unit.side !== 'hero' || game.phase !== 'battle' || game.busy) return;
  if (id === 'attack') {
    game.mode = game.mode === 'attack' ? 'move' : 'attack';
    game.activeSkill = null;
    playSound(game, 'select');
  } else if (id.startsWith('skill:')) {
    const skill = unit.skills.find((s) => s.id === id.slice('skill:'.length));
    if (!skill) return;
    if (skill.target === 'self') { playerCastSkill(unit, skill, unit.col, unit.row); return; }
    game.mode = 'skill';
    game.activeSkill = skill;
    logLine(game, `${skill.name}: ${skill.blurb} Click a violet tile.`, 'info');
    playSound(game, 'select');
  } else if (id === 'wait') {
    endPlayerTurn();
  }
}

function onKey(key) {
  if (game.shotMode) return;
  if (key === 'h') { game.helpOpen = !game.helpOpen; return; }
  if (game.helpOpen) { game.helpOpen = false; return; }
  if (key === 'm') {
    const muted = toggleMute(game);
    logLine(game, muted ? 'Sound off.' : 'Sound on.', 'info');
    return;
  }
  if (key === 'r') { beginRun(); return; }
  if (game.phase === 'title' && (key === 'enter' || key === ' ')) { beginRun(); return; }
  if (game.phase === 'upgrade' && ['1', '2', '3'].includes(key)) {
    const choice = game.upgradeChoices[Number(key) - 1];
    if (choice) applyUpgrade(choice.id);
    return;
  }
  if (game.phase !== 'battle' || game.busy) return;
  const unit = activeUnit(game);
  if (!unit || unit.side !== 'hero') return;
  if (key === 'escape') { game.mode = 'move'; game.activeSkill = null; }
  else if (key === '1') onButton('attack');
  else if (key === '2' && unit.skills[0]) onButton(`skill:${unit.skills[0].id}`);
  else if (key === '3' && unit.skills[1]) onButton(`skill:${unit.skills[1].id}`);
  else if (key === '4' || key === ' ') endPlayerTurn();
  else if (key === 'tab') {
    // Inspect the next warden in the queue (turn order itself is fixed).
    const heroes = livingUnits(game, 'hero').filter((h) => h.id !== unit.id);
    if (heroes.length) {
      const next = heroes[0];
      game.hover = { col: next.col, row: next.row };
      logLine(game, `Next wardens: ${heroes.map((h) => `${h.name} ♥${h.hp}`).join(', ')}. ${unit.name} is acting now.`, 'info');
    }
  }
}

let ambienceStarted = false;
attachInput(canvas, game, {
  onTileClick,
  onButton,
  onKey,
  onCancel: () => { game.mode = 'move'; game.activeSkill = null; },
  onBackgroundClick: () => { if (game.helpOpen) game.helpOpen = false; },
  onAnyGesture: () => {
    if (!ambienceStarted && !game.shotMode) {
      ambienceStarted = true;
      startAmbience(game);
    }
  },
});

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// ------------------------------------------------------------------ render

function computeOverlaysAndForecast() {
  const unit = activeUnit(game);
  const overlays = { activeUnit: unit };
  let forecastInfo = null;
  if (game.phase !== 'battle' || !unit || unit.side !== 'hero') {
    return { overlays, forecastInfo };
  }
  const reach = currentReachable(unit);
  if (game.mode === 'move' || game.mode === 'attack') {
    overlays.moveTiles = [...reach.values()];
    const range = weaponRange(game, unit);
    if (unit.actionLeft > 0) {
      overlays.attackTiles = tilesInRange(game, unit, range.min, range.max)
        .filter((t) => {
          const occ = unitAt(game, t.col, t.row);
          return occ && occ.side === 'foe' && canTargetWithWeapon(game, unit, occ);
        });
      // Faint full ring in attack mode so the dead zone / reach reads clearly.
      if (game.mode === 'attack') {
        overlays.attackTiles = tilesInRange(game, unit, range.min, range.max);
      }
    }
    if (game.hover && reach.has(`${game.hover.col},${game.hover.row}`)) {
      overlays.path = pathTo(reach, unit, game.hover.col, game.hover.row);
    }
  }
  if (game.mode === 'skill' && game.activeSkill) {
    overlays.skillTiles = skillTargetTiles(game, unit, game.activeSkill);
    if (game.hover) {
      const valid = overlays.skillTiles.some((t) => t.col === game.hover.col && t.row === game.hover.row);
      if (valid) {
        forecastInfo = {
          attacker: unit, skill: game.activeSkill,
          defender: unitAt(game, game.hover.col, game.hover.row),
          forecast: null,
        };
      }
    }
  }
  if (!forecastInfo && game.hover && unit.actionLeft > 0) {
    const defender = unitAt(game, game.hover.col, game.hover.row);
    if (defender && defender.side === 'foe' && canTargetWithWeapon(game, unit, defender)) {
      forecastInfo = { attacker: unit, defender, forecast: forecastAttack(game, unit, defender) };
    }
  }
  return { overlays, forecastInfo };
}

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  game.view = {
    scale,
    ox: (window.innerWidth - VIEW_W * scale) / 2,
    oy: (window.innerHeight - VIEW_H * scale) / 2,
    dpr,
  };
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  game.time += dt;

  // Ease render positions toward grid positions; decay transient effects.
  for (const unit of game.units) {
    const k = Math.min(1, dt * 7);
    unit.px += (unit.col - unit.px) * k;
    unit.py += (unit.row - unit.py) * k;
    if (Math.abs(unit.col - unit.px) < 0.01) unit.px = unit.col;
    if (Math.abs(unit.row - unit.py) < 0.01) unit.py = unit.row;
    unit.flash = Math.max(0, unit.flash - dt);
    unit.lunge = Math.max(0, unit.lunge - dt);
    if (unit.dead) unit.deathT += dt;
  }
  game.floaters = game.floaters.filter((f) => game.time - f.born < f.life);
  game.particles = game.particles.filter((p) => game.time - p.born < p.life);
  game.projectiles = game.projectiles.filter((p) => game.time - p.born < p.dur);

  const { scale, ox, oy, dpr } = game.view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#06121e';
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const { overlays, forecastInfo } = computeOverlaysAndForecast();
  drawBackdrop(ctx, game);
  drawBoard(ctx, game, overlays);
  drawAllUnits(ctx, game);
  drawProjectilesAndParticles(ctx, game);
  drawFloaters(ctx, game);
  drawTopBar(ctx, game);
  if (game.phase === 'battle') {
    drawSidePanel(ctx, game, forecastInfo);
    drawActionBar(ctx, game);
  }
  if (game.phase === 'title') drawTitleOverlay(ctx, game);
  if (game.phase === 'upgrade') drawUpgradeOverlay(ctx, game);
  if (game.phase === 'victory' || game.phase === 'defeat') drawEndOverlay(ctx, game);
  drawBanner(ctx, game);
  if (game.helpOpen) drawHelpOverlay(ctx, game);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
