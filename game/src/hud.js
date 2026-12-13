// HUD: initiative queue strip, side panel (unit card, damage forecast with
// reasons, terrain readout, battle log), ability buttons, and the title /
// upgrade / victory / defeat / help overlays. Buttons register hit-boxes
// into game.buttons each frame for input.js.

import { VIEW_W, VIEW_H, BOARD_X, BOARD_Y, COLS, ROWS, TILE, PANEL_X, PANEL_W, PALETTE, STATUS_INFO, TERRAIN } from './config.js';
import { roundRect } from './render-board.js';
import { activeUnit, livingUnits, upcomingQueue, unitAt } from './state.js';
import { ENCOUNTERS } from './maps.js';
import { terrainAt } from './pathing.js';
import { skillReady } from './abilities.js';

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineHeight); lines++; }
  return lines;
}

export function drawTopBar(ctx, game) {
  ctx.fillStyle = 'rgba(8,22,34,0.88)';
  ctx.fillRect(0, 0, VIEW_W, 80);
  ctx.fillStyle = '#2c546e';
  ctx.fillRect(0, 79, VIEW_W, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('🌊 TIDEBREAK TACTICS', 18, 34);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 14.5px system-ui, sans-serif';
  const enc = ENCOUNTERS[game.encounterIndex];
  ctx.fillText(game.phase === 'title' ? 'Hold the lighthouse causeway against the tide-ghosts'
    : `${enc.title}  •  Round ${game.round}`, 18, 60);

  drawInitiativeQueue(ctx, game);

  // Tide / foe counters at far right.
  const foes = livingUnits(game, 'foe').length;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`🌊 Tide rising`, VIEW_W - 18, 32);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`${foes} ghosts remain`, VIEW_W - 18, 56);
}

function drawInitiativeQueue(ctx, game) {
  if (game.phase !== 'battle') return;
  const queue = upcomingQueue(game, 9);
  const chipW = 62, gap = 6;
  const totalW = queue.length * (chipW + gap) - gap;
  let x = 712 - totalW / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.faint;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('TURN ORDER →', 18, 76);
  queue.forEach((unit, i) => {
    const isNow = i === 0 && game.activeId === unit.id;
    const y = 22;
    ctx.fillStyle = isNow ? '#7a5a12' : unit.side === 'hero' ? 'rgba(20,70,62,0.9)' : 'rgba(62,32,86,0.9)';
    roundRect(ctx, x, y, chipW, 50, 9); ctx.fill();
    ctx.strokeStyle = isNow ? PALETTE.gold : unit.color;
    ctx.lineWidth = isNow ? 3 : 1.5;
    roundRect(ctx, x, y, chipW, 50, 9); ctx.stroke();
    // Mini face dot in unit color + name + hp.
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(x + chipW / 2, y + 15, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(10,24,36,0.85)';
    ctx.beginPath(); ctx.arc(x + chipW / 2 - 3, y + 14, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + chipW / 2 + 3, y + 14, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const short = unit.side === 'hero' ? unit.name : unit.title.replace('The ', '').replace('Tide ', '').replace('Drift ', '').replace('Brine ', '');
    ctx.fillText(short, x + chipW / 2, y + 37);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.35 ? '#9fe8b0' : '#ffb0b0';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillText(`♥ ${unit.hp}`, x + chipW / 2, y + 48);
    if (isNow) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.fillText('▼ NOW', x + chipW / 2, y - 4);
    }
    x += chipW + gap;
  });
}

export function drawSidePanel(ctx, game, forecastInfo) {
  panelBox(ctx, PANEL_X, BOARD_Y, PANEL_W, ROWS * TILE + 140);
  let y = BOARD_Y + 14;
  const x = PANEL_X + 18;
  const w = PANEL_W - 36;

  const focus = forecastInfo && forecastInfo.defender
    ? forecastInfo.defender
    : (game.hover ? unitAt(game, game.hover.col, game.hover.row) : null) || activeUnit(game);

  y = drawUnitCard(ctx, game, focus, x, y, w);
  y += 8;
  if (forecastInfo) y = drawForecast(ctx, game, forecastInfo, x, y, w);
  else y = drawObjectiveBox(ctx, game, x, y, w);
  y += 8;
  y = drawTerrainReadout(ctx, game, x, y, w);
  const rosterY = BOARD_Y + ROWS * TILE + 140 - 122;
  drawBattleLog(ctx, game, x, y + 6, w, rosterY - 10);
  drawSquadRoster(ctx, game, x, rosterY, w);
}

// Pinned squad roster: every warden's HP at a glance, acting one lit.
function drawSquadRoster(ctx, game, x, y, w) {
  ctx.fillStyle = 'rgba(16,44,64,0.65)';
  roundRect(ctx, x - 6, y - 4, w + 12, 112, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, x - 6, y - 4, w + 12, 112, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText('🏮 WARDENS', x, y + 14);
  ctx.fillStyle = PALETTE.dim;
  ctx.textAlign = 'right';
  ctx.fillText(`${livingUnits(game, 'foe').length} ghosts remain`, x + w, y + 14);
  ctx.textAlign = 'left';
  const heroes = game.units.filter((u) => u.side === 'hero');
  const colW = w / 2;
  heroes.forEach((hero, i) => {
    const hx = x + (i % 2) * colW;
    const hy = y + 30 + Math.floor(i / 2) * 40;
    const isActive = game.activeId === hero.id;
    ctx.fillStyle = hero.color;
    ctx.beginPath(); ctx.arc(hx + 9, hy + 9, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isActive ? PALETTE.gold : '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${hero.name} · ${hero.title}${isActive ? ' ●' : ''}`, hx + 24, hy + 8);
    const barW = colW - 36;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, hx + 24, hy + 14, barW, 11, 5); ctx.fill();
    const frac = Math.max(0, hero.hp / hero.maxHp);
    ctx.fillStyle = hero.dead ? '#5a3a3a' : frac > 0.5 ? '#5fd97a' : frac > 0.25 ? '#ffc95e' : '#ff6b6b';
    if (frac > 0) { roundRect(ctx, hx + 24, hy + 14, barW * frac, 11, 5); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(hero.dead ? 'DOWN' : `${hero.hp}/${hero.maxHp}`, hx + 28, hy + 23);
  });
}

function drawUnitCard(ctx, game, unit, x, y, w) {
  if (!unit) return y;
  const isActive = game.activeId === unit.id;
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(20,70,62,0.55)' : 'rgba(62,32,86,0.55)';
  roundRect(ctx, x - 6, y - 4, w + 12, 104, 10); ctx.fill();
  ctx.strokeStyle = unit.color;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x - 6, y - 4, w + 12, 104, 10); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(unit.side === 'hero' ? `${unit.name} — ${unit.title}` : unit.title, x, y + 24);
  if (isActive) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('● ACTING NOW', x + w, y + 24);
    ctx.textAlign = 'left';
  }
  // HP bar.
  const barY = y + 36;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, barY, w - 120, 16, 6); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5fd97a' : frac > 0.25 ? '#ffc95e' : '#ff6b6b';
  if (frac > 0) { roundRect(ctx, x, barY, (w - 120) * frac, 16, 6); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`♥ ${unit.hp}/${unit.maxHp}`, x + w - 108, barY + 14);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 15px system-ui, sans-serif';
  const range = unit.weapon.minRange === unit.weapon.maxRange
    ? `range ${unit.weapon.minRange}` : `range ${unit.weapon.minRange}–${unit.weapon.maxRange}`;
  ctx.fillText(`⚔ ${unit.weapon.name}  ${unit.weapon.damage[0]}–${unit.weapon.damage[1]} dmg  •  ${range}  •  move ${unit.move}  •  speed ${unit.speed}`, x, y + 74);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'italic 14px system-ui, sans-serif';
  wrapText(ctx, unit.blurb, x, y + 94, w, 17, 1);

  const statuses = Object.keys(unit.status);
  if (statuses.length || unit.rooted || unit.intent) {
    let sx = x;
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    const tags = statuses.map((id) => ({ label: STATUS_INFO[id].label, color: STATUS_INFO[id].color }));
    if (unit.rooted) tags.push({ label: 'ROOTED', color: '#b8ff9e' });
    if (unit.intent) tags.push({ label: unit.intent.label.toUpperCase(), color: '#ffb0b0' });
    for (const tag of tags) {
      const tw = ctx.measureText(tag.label).width + 14;
      if (sx + tw > x + w) break;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, sx, y + 102, tw, 18, 8); ctx.fill();
      ctx.fillStyle = tag.color;
      ctx.fillText(tag.label, sx + 7, y + 115);
      sx += tw + 6;
    }
    return y + 128;
  }
  return y + 106;
}

function drawForecast(ctx, game, info, x, y, w) {
  const { attacker, defender, forecast, skill } = info;
  const rows = forecast ? forecast.reasons.length : 2;
  const boxH = 58 + rows * 21 + 34;
  ctx.fillStyle = 'rgba(84,24,24,0.62)';
  roundRect(ctx, x - 6, y - 4, w + 12, boxH, 10); ctx.fill();
  ctx.strokeStyle = '#ff8a8a';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 6, y - 4, w + 12, boxH, 10); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9d9';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(skill
    ? `✦ ${skill.name} → ${defender ? defender.title : 'tile'}`
    : `🎯 ${attacker.name} → ${defender.title}`, x, y + 20);

  if (!forecast) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 15.5px system-ui, sans-serif';
    wrapText(ctx, skill ? skill.blurb : '', x, y + 48, w, 20, 3);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Click the highlighted tile to confirm.', x, y + boxH - 14);
    return y + boxH + 4;
  }

  // Big hit % and damage.
  ctx.textAlign = 'right';
  ctx.fillStyle = forecast.hit >= 70 ? '#7fe08a' : forecast.hit >= 50 ? '#ffc95e' : '#ff8a8a';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`${forecast.hit}%`, x + w, y + 34);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('TO HIT', x + w, y + 50);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`${forecast.damageMin}–${forecast.damageMax} damage`, x, y + 52);
  const lethal = forecast.damageMin >= defender.hp;
  const maybeLethal = forecast.damageMax >= defender.hp;
  if (maybeLethal) {
    ctx.fillStyle = lethal ? '#7fe08a' : '#ffc95e';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(lethal ? '☠ GUARANTEED BANISH' : '☠ CAN BANISH', x + 215, y + 52);
  }

  let ry = y + 78;
  ctx.font = '600 15.5px system-ui, sans-serif';
  for (const reason of forecast.reasons) {
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(reason.label, x + 4, ry);
    ctx.textAlign = 'right';
    if (reason.base) {
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText(`${reason.delta}%`, x + w - 4, ry);
    } else if (reason.note) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText('★', x + w - 4, ry);
    } else {
      ctx.fillStyle = reason.delta > 0 ? '#7fe08a' : '#ff8a8a';
      ctx.fillText(`${reason.delta > 0 ? '+' : ''}${reason.delta}%`, x + w - 4, ry);
    }
    ctx.textAlign = 'left';
    ry += 21;
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Click the ghost to attack  •  right-click / Esc to cancel', x, y + boxH - 12);
  return y + boxH + 4;
}

function drawObjectiveBox(ctx, game, x, y, w) {
  const enc = ENCOUNTERS[game.encounterIndex];
  const boxH = 96;
  ctx.fillStyle = 'rgba(16,44,64,0.65)';
  roundRect(ctx, x - 6, y - 4, w + 12, boxH, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, x - 6, y - 4, w + 12, boxH, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('🏮 OBJECTIVE', x, y + 18);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 15.5px system-ui, sans-serif';
  wrapText(ctx, `Banish every ghost (${livingUnits(game, 'foe').length} left), then survive the next surge. Win all 3 encounters to keep the lamp lit. The tide floods flashing tiles each round.`, x, y + 42, w, 20, 3);
  return y + boxH + 4;
}

function drawTerrainReadout(ctx, game, x, y, w) {
  ctx.textAlign = 'left';
  ctx.font = '600 14.5px system-ui, sans-serif';
  if (game.hover) {
    const tile = terrainAt(game, game.hover.col, game.hover.row);
    if (tile) {
      const info = TERRAIN[tile.kind];
      ctx.fillStyle = '#bfe3f5';
      const extra = tile.burning ? `  🔥 burning ${tile.burning} more rounds` : tile.tideWarn ? '  🌊 floods next round!' : '';
      ctx.fillText(`▦ ${info.name} — ${info.blurb}${extra}`, x, y + 12);
      return y + 22;
    }
  }
  ctx.fillStyle = PALETTE.faint;
  ctx.fillText('Hover a tile for terrain  •  blue = move  •  red = attack range', x, y + 12);
  return y + 22;
}

function drawBattleLog(ctx, game, x, y, w, bottom) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.faint;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('BATTLE LOG', x, y + 10);
  const lineH = 19;
  const maxLines = Math.max(3, Math.floor((bottom - y - 24) / lineH));
  const lines = game.log.slice(-maxLines);
  ctx.font = '600 14px system-ui, sans-serif';
  lines.forEach((entry, i) => {
    const ly = y + 32 + i * lineH;
    ctx.fillStyle = entry.tone === 'good' ? '#9fe8b0'
      : entry.tone === 'bad' ? '#ffb0b0'
      : entry.tone === 'head' ? PALETTE.lantern
      : '#c4dcea';
    const text = entry.text.length > 68 ? `${entry.text.slice(0, 67)}…` : entry.text;
    ctx.fillText(text, x, ly);
  });
}

// Ability buttons under the board. Registers hit-boxes into game.buttons.
export function drawActionBar(ctx, game) {
  const unit = activeUnit(game);
  const y = BOARD_Y + ROWS * TILE + 22;
  ctx.fillStyle = 'rgba(8,22,34,0.88)';
  roundRect(ctx, BOARD_X - 8, y - 8, COLS * TILE + 16, 128, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, BOARD_X - 8, y - 8, COLS * TILE + 16, 128, 12); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 18px system-ui, sans-serif';
  if (game.phase === 'battle' && unit) {
    ctx.fillText(unit.side === 'hero'
      ? `${unit.name}'s turn — move ${unit.moveLeft} left ${unit.actionLeft ? '• ★ action ready' : '• action spent'}`
      : `${unit.title} is acting…`, BOARD_X + 6, y + 16);
  } else {
    ctx.fillText('Tidebreak Tactics', BOARD_X + 6, y + 16);
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText('Click blue tile = move  •  click ghost in red = attack  •  Tab next  •  Space wait  •  1–4 actions  •  H help  •  M mute  •  R restart', BOARD_X + 6, y + 108);

  game.buttons = game.buttons.filter((b) => b.zone !== 'action');
  if (!unit || unit.side !== 'hero' || game.phase !== 'battle' || game.busy) return;

  const defs = [
    { id: 'attack', label: `1 ⚔ ${unit.weapon.name}`, sub: `${unit.weapon.damage[0]}–${unit.weapon.damage[1]} dmg, rng ${unit.weapon.minRange}–${unit.weapon.maxRange}`, enabled: unit.actionLeft > 0 },
    ...unit.skills.map((skill, i) => ({
      id: `skill:${skill.id}`, skill,
      label: `${i + 2} ✦ ${skill.name}`,
      sub: skillReady(unit, skill) ? `rng ${skill.range} • cd ${skill.cooldown}` : `cooling down ${unit.cooldowns[skill.id]}…`,
      enabled: unit.actionLeft > 0 && skillReady(unit, skill),
    })),
    { id: 'wait', label: '4 ⏭ Wait / End', sub: 'finish this turn', enabled: true },
  ];
  const bw = 168, bh = 58, gap = 10;
  let bx = BOARD_X + 6;
  for (const def of defs) {
    const selected = (def.id === 'attack' && game.mode === 'attack')
      || (def.skill && game.mode === 'skill' && game.activeSkill && game.activeSkill.id === def.skill.id);
    ctx.fillStyle = !def.enabled ? 'rgba(40,54,66,0.8)' : selected ? '#7a5a12' : 'rgba(22,58,78,0.95)';
    roundRect(ctx, bx, y + 26, bw, bh, 10); ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.gold : def.enabled ? '#4d8fb5' : '#3a4a56';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, bx, y + 26, bw, bh, 10); ctx.stroke();
    ctx.fillStyle = def.enabled ? '#ffffff' : '#7d929f';
    ctx.font = 'bold 15.5px system-ui, sans-serif';
    ctx.fillText(def.label, bx + 10, y + 50);
    ctx.fillStyle = def.enabled ? PALETTE.dim : '#637885';
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillText(def.sub, bx + 10, y + 70);
    game.buttons.push({ id: def.id, zone: 'action', x: bx, y: y + 26, w: bw, h: bh, enabled: def.enabled });
    bx += bw + gap;
  }
}

export function drawBanner(ctx, game) {
  if (!game.banner || game.time > game.banner.until) return;
  const age = game.time - game.banner.born;
  const alpha = age < 0.18 ? age / 0.18 : game.banner.until - game.time < 0.35
    ? (game.banner.until - game.time) / 0.35 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const cx = BOARD_X + (COLS * TILE) / 2;
  const cy = BOARD_Y + (ROWS * TILE) / 2 - 40;
  ctx.fillStyle = 'rgba(6,18,30,0.82)';
  roundRect(ctx, cx - 300, cy - 52, 600, game.banner.sub ? 108 : 84, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 300, cy - 52, 600, game.banner.sub ? 108 : 84, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(game.banner.text, cx, cy + 2);
  if (game.banner.sub) {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(game.banner.sub, cx, cy + 34);
  }
  ctx.restore();
}

// Lighthouse silhouette with a sweeping beam, for the title screen.
function drawLighthouse(ctx, game) {
  const baseX = 1085, baseY = 700;
  // Beam sweeping over the causeway.
  const sweep = Math.sin(game.time * 0.45) * 0.16;
  ctx.save();
  ctx.translate(baseX, 238);
  ctx.rotate(Math.PI - 0.30 + sweep);
  const beam = ctx.createLinearGradient(0, 0, 620, 0);
  beam.addColorStop(0, 'rgba(255,233,168,0.34)');
  beam.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(620, -86); ctx.lineTo(620, 86);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // Rocky islet.
  ctx.fillStyle = '#16282f';
  ctx.beginPath();
  ctx.moveTo(baseX - 150, baseY + 60);
  ctx.lineTo(baseX - 70, baseY - 6);
  ctx.lineTo(baseX + 60, baseY - 14);
  ctx.lineTo(baseX + 155, baseY + 60);
  ctx.closePath(); ctx.fill();
  // Striped tower.
  for (let i = 0; i < 6; i++) {
    const y0 = baseY - 14 - (i + 1) * 68;
    const w0 = 92 - i * 7;
    const w1 = 92 - (i + 1) * 7;
    ctx.fillStyle = i % 2 ? '#c94f43' : '#e8e2d4';
    ctx.beginPath();
    ctx.moveTo(baseX - w0 / 2, y0 + 68);
    ctx.lineTo(baseX - w1 / 2, y0);
    ctx.lineTo(baseX + w1 / 2, y0);
    ctx.lineTo(baseX + w0 / 2, y0 + 68);
    ctx.closePath(); ctx.fill();
  }
  // Gallery, lamp room, roof.
  ctx.fillStyle = '#22303a';
  ctx.fillRect(baseX - 42, 262, 84, 12);
  const lampGlow = ctx.createRadialGradient(baseX, 238, 4, baseX, 238, 78);
  lampGlow.addColorStop(0, 'rgba(255,240,190,0.95)');
  lampGlow.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath(); ctx.arc(baseX, 238, 78, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(baseX - 20, 218, 40, 40);
  ctx.strokeStyle = '#22303a';
  ctx.lineWidth = 4;
  ctx.strokeRect(baseX - 20, 218, 40, 40);
  ctx.beginPath(); ctx.moveTo(baseX, 218); ctx.lineTo(baseX, 258); ctx.stroke();
  ctx.fillStyle = '#22303a';
  ctx.beginPath();
  ctx.moveTo(baseX - 34, 218); ctx.lineTo(baseX, 182); ctx.lineTo(baseX + 34, 218);
  ctx.closePath(); ctx.fill();
  // Door + window.
  ctx.fillStyle = '#22303a';
  roundRect(ctx, baseX - 13, baseY - 66, 26, 52, 12); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(baseX - 7, 400, 14, 20);
  ctx.fillRect(baseX - 7, 536, 14, 20);
}

export function drawTitleOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(5,14,24,0.55)';
  ctx.fillRect(0, 80, VIEW_W, VIEW_H - 80);
  drawLighthouse(ctx, game);
  const cx = 545;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(4,16,26,0.9)';
  ctx.strokeText('TIDEBREAK', cx, 208);
  ctx.fillText('TIDEBREAK', cx, 208);
  ctx.fillStyle = '#8fd0ff';
  ctx.strokeText('TACTICS', cx, 292);
  ctx.fillText('TACTICS', cx, 292);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 23px system-ui, sans-serif';
  ctx.fillText('Four wardens. Three surges of tide-ghosts. One lamp.', cx, 338);

  const features = [
    '♟ Interleaved turn order — speed decides who acts next',
    '▦ Reef cover, high steps, burning oil, a rising tide',
    '◎ Mark + focus fire, drag into shallows, shove into the deep',
    '🎯 Every shot shows its hit % and exactly why',
  ];
  ctx.font = '600 20px system-ui, sans-serif';
  features.forEach((line, i) => {
    ctx.fillStyle = i % 2 ? '#c4dcea' : '#eaf4f8';
    ctx.fillText(line, cx, 392 + i * 34);
  });

  game.buttons = game.buttons.filter((b) => b.zone !== 'overlay');
  const bw = 340, bh = 68, bx = cx - bw / 2, by = 556;
  const pulse = 0.5 + 0.5 * Math.sin(game.time * 3);
  ctx.fillStyle = '#1d7a6e';
  roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
  ctx.strokeStyle = `rgba(255,217,138,${0.55 + pulse * 0.45})`;
  ctx.lineWidth = 3.5;
  roundRect(ctx, bx, by, bw, bh, 16); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('▶  LIGHT THE LAMP', cx, by + 45);
  game.buttons.push({ id: 'start', zone: 'overlay', x: bx, y: by, w: bw, h: bh, enabled: true });
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Mouse + keyboard  •  H for full rules  •  free, offline, no downloads', cx, by + 102);
}

export function drawUpgradeOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(5,14,24,0.72)';
  ctx.fillRect(0, 80, VIEW_W, VIEW_H - 80);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('✦ SURGE REPELLED ✦', cx, 176);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('The lamp still burns. Choose one blessing before the next surge:', cx, 216);

  game.buttons = game.buttons.filter((b) => b.zone !== 'overlay');
  const cardW = 356, cardH = 300, gap = 28;
  let x = cx - (cardW * 3 + gap * 2) / 2;
  const y = 256;
  game.upgradeChoices.forEach((choice, i) => {
    const hovered = game.hoverPx && game.hoverPx.x >= x && game.hoverPx.x <= x + cardW
      && game.hoverPx.y >= y && game.hoverPx.y <= y + cardH;
    ctx.fillStyle = hovered ? 'rgba(38,84,66,0.97)' : 'rgba(15,40,58,0.97)';
    roundRect(ctx, x, y, cardW, cardH, 18); ctx.fill();
    ctx.strokeStyle = hovered ? PALETTE.gold : '#4d8fb5';
    ctx.lineWidth = hovered ? 4 : 2;
    roundRect(ctx, x, y, cardW, cardH, 18); ctx.stroke();
    ctx.font = '64px system-ui, sans-serif';
    ctx.fillText(choice.icon, x + cardW / 2, y + 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(choice.name, x + cardW / 2, y + 142);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    wrapTextCentered(ctx, choice.blurb, x + cardW / 2, y + 182, cardW - 48, 26);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillText(`Press ${i + 1} or click`, x + cardW / 2, y + cardH - 24);
    game.buttons.push({ id: `upgrade:${choice.id}`, zone: 'overlay', x, y, w: cardW, h: cardH, enabled: true });
    x += cardW + gap;
  });

  const heroes = livingUnits(game, 'hero');
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(`Squad: ${heroes.map((h) => `${h.name} ♥${h.hp}/${h.maxHp}`).join('   •   ')}`, cx, y + cardH + 52);
}

function wrapTextCentered(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, y + lines * lineHeight);
      lines++;
      line = word;
    } else line = trial;
  }
  if (line) ctx.fillText(line, cx, y + lines * lineHeight);
}

export function drawEndOverlay(ctx, game) {
  const won = game.phase === 'victory';
  ctx.fillStyle = won ? 'rgba(10,34,26,0.78)' : 'rgba(34,10,16,0.8)';
  ctx.fillRect(0, 80, VIEW_W, VIEW_H - 80);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.font = '84px system-ui, sans-serif';
  ctx.fillText(won ? '🏮' : '🌊', cx, 238);
  ctx.fillStyle = won ? PALETTE.lantern : '#ff9a9a';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(won ? 'THE LAMP STILL BURNS' : 'THE TIDE TAKES THE LAMP', cx, 322);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 23px system-ui, sans-serif';
  ctx.fillText(won
    ? 'Three surges broken on the causeway. Dawn finds the wardens standing.'
    : 'The wardens fall, and the dark water closes over the light…', cx, 366);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#c4dcea';
  const acc = game.stats.shots ? Math.round((game.stats.hits / game.stats.shots) * 100) : 0;
  ctx.fillText(`Ghosts banished: ${game.stats.kills}   •   Accuracy: ${acc}% (${game.stats.hits}/${game.stats.shots})   •   Damage dealt: ${game.stats.damageDealt}`, cx, 424);
  const heroes = game.units.filter((u) => u.side === 'hero');
  ctx.fillText(heroes.map((h) => `${h.name} ${h.dead ? '☠' : `♥${h.hp}`}`).join('    '), cx, 462);

  game.buttons = game.buttons.filter((b) => b.zone !== 'overlay');
  const bw = 320, bh = 64, bx = cx - bw / 2, by = 520;
  ctx.fillStyle = '#1d7a6e';
  roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.lantern;
  ctx.lineWidth = 3;
  roundRect(ctx, bx, by, bw, bh, 16); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('↻  PLAY AGAIN (R)', cx, by + 42);
  game.buttons.push({ id: 'restart', zone: 'overlay', x: bx, y: by, w: bw, h: bh, enabled: true });
}

export function drawHelpOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(4,12,20,0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 190, y = 70, w = 900, h = 660;
  panelBox(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lantern;
  ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('🏮 How to hold the causeway', x + 36, y + 54);
  const lines = [
    ['Goal', 'Banish every tide-ghost in 3 encounters. If all 4 wardens fall, the lamp drowns.'],
    ['Turns', 'Units act one at a time in speed order (queue at top). Each turn: move, then 1 action.'],
    ['Move', 'Click a blue tile. Shallow water costs 2 and soaks you. Blue pips = movement left.'],
    ['Attack', 'Click a ghost in red range. Hover first: the forecast lists every +/− to your hit %.'],
    ['Terrain', 'Reef = cover (−20% to be hit at range). High steps = +1 range, +10% accuracy.'],
    ['', 'Lamp oil can be ignited (Keeper) and burns anyone standing in it. Rocks block shots.'],
    ['Tide', 'Every round the tide floods flashing tiles into shallows. The map shrinks — keep moving!'],
    ['Combos', 'Pip marks (+15% for all) → focus fire. Ivo drags ghosts into oil/shallows.'],
    ['', 'Sella shoves ghosts into deep water or burning oil, heals + shields allies.'],
    ['', 'Maren\'s lantern gives adjacent allies +10% accuracy; her flare stuns.'],
    ['Ghosts', 'Drifters swarm, Spitters shoot from cover, the Brute crushes, the Caller summons + hastens.'],
    ['', 'Icons over ghosts show their intent: who they will attack next.'],
    ['Keys', '1 attack • 2/3 skills • 4 or Space wait • Tab next hint • H help • M mute • R restart'],
  ];
  let ly = y + 102;
  for (const [head, text] of lines) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.fillText(head, x + 36, ly);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 18.5px system-ui, sans-serif';
    ctx.fillText(text, x + 150, ly);
    ly += 36;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('Press H or click anywhere to close', VIEW_W / 2, y + h - 28);
}
