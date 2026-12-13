// Board rendering: night sea, flooded causeway tiles, terrain tells,
// movement/attack/skill overlays that tint tiles without hiding them.

import { VIEW_W, VIEW_H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PALETTE, tileCenter } from './config.js';
import { terrainAt } from './pathing.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Cheap deterministic hash so tile speckles don't crawl between frames.
function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function drawBackdrop(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0b1e33');
  grad.addColorStop(0.55, '#0d2a42');
  grad.addColorStop(1, '#081826');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars and a low moon.
  ctx.fillStyle = 'rgba(220,240,255,0.8)';
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 7) * VIEW_W;
    const y = hash2(i, 13) * 300;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(game.time * 0.7 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  const moon = ctx.createRadialGradient(1180, 70, 8, 1180, 70, 90);
  moon.addColorStop(0, 'rgba(255,244,200,0.95)');
  moon.addColorStop(0.35, 'rgba(255,238,180,0.35)');
  moon.addColorStop(1, 'rgba(255,238,180,0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1180, 70, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdf3cf';
  ctx.beginPath(); ctx.arc(1180, 70, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(210,190,140,0.5)';
  ctx.beginPath(); ctx.arc(1170, 62, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1190, 80, 4, 0, Math.PI * 2); ctx.fill();

  // Distant wave lines behind the board.
  ctx.strokeStyle = 'rgba(110,180,220,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    const baseY = 660 + i * 20;
    for (let x = 0; x <= VIEW_W; x += 32) {
      const y = baseY + Math.sin(x * 0.012 + game.time * 0.9 + i * 1.7) * 4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

const TILE_FILL = {
  stone: '#33566b', plank: '#6b5136', shallow: '#1d5f7a', reef: '#3d6b63',
  high: '#7a6a45', oil: '#4a3a52', deep: '#0e3a56', rock: '#24333d',
};

function drawTileBase(ctx, game, col, row) {
  const tile = terrainAt(game, col, row);
  const x = BOARD_X + col * TILE;
  const y = BOARD_Y + row * TILE;
  const checker = (col + row) % 2 === 0;
  ctx.fillStyle = TILE_FILL[tile.kind];
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = checker ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)';
  ctx.fillRect(x, y, TILE, TILE);

  // Speckle texture, stable per tile.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 5; i++) {
    const sx = x + 6 + hash2(col * 9 + i, row * 5) * (TILE - 12);
    const sy = y + 6 + hash2(col * 3, row * 11 + i) * (TILE - 12);
    ctx.fillRect(sx, sy, 3, 2);
  }

  const cx = x + TILE / 2, cy = y + TILE / 2;
  if (tile.kind === 'shallow' || tile.kind === 'deep') {
    ctx.strokeStyle = tile.kind === 'deep' ? 'rgba(140,210,255,0.35)' : 'rgba(170,230,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      const wy = y + 20 + i * 26 + Math.sin(game.time * 2 + col + row * 2 + i) * 2;
      ctx.moveTo(x + 10, wy);
      ctx.quadraticCurveTo(cx, wy - 6, x + TILE - 10, wy);
      ctx.stroke();
    }
    if (tile.kind === 'deep') {
      ctx.fillStyle = 'rgba(6,24,40,0.35)';
      ctx.fillRect(x, y + TILE - 14, TILE, 14);
    }
  }
  if (tile.kind === 'reef') {
    ctx.fillStyle = '#587d72';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + TILE - 10); ctx.lineTo(x + 24, y + 22);
    ctx.lineTo(x + 40, y + TILE - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6f9a8b';
    ctx.beginPath();
    ctx.moveTo(x + 34, y + TILE - 8); ctx.lineTo(x + 50, y + 30);
    ctx.lineTo(x + TILE - 8, y + TILE - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COVER', cx, y + 14);
  }
  if (tile.kind === 'high') {
    ctx.strokeStyle = 'rgba(255,217,138,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 5, y + 5, TILE - 10, TILE - 10);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲ HIGH +RANGE', cx, y + 15);
  }
  if (tile.kind === 'oil') {
    ctx.fillStyle = 'rgba(20,12,28,0.55)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(190,140,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 17, 8, 0, 0.4, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#e2c6ff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🛢 OIL', cx, y + 15);
  }
  if (tile.kind === 'rock') {
    ctx.fillStyle = '#31454f';
    ctx.beginPath();
    ctx.moveTo(x + 6, y + TILE - 6); ctx.lineTo(x + 18, y + 16);
    ctx.lineTo(x + 38, y + 6); ctx.lineTo(x + TILE - 10, y + 26);
    ctx.lineTo(x + TILE - 6, y + TILE - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 16); ctx.lineTo(x + 38, y + 6); ctx.lineTo(x + 42, y + 30);
    ctx.lineTo(x + 26, y + 34); ctx.closePath(); ctx.fill();
  }
  if (tile.kind === 'plank') {
    ctx.strokeStyle = 'rgba(40,26,14,0.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x, y + i * TILE / 4); ctx.lineTo(x + TILE, y + i * TILE / 4); ctx.stroke();
    }
  }
  if (tile.burning > 0) drawBurningTile(ctx, game, x, y, tile.burning);
  if (tile.tideWarn) {
    const pulse = 0.35 + 0.3 * Math.sin(game.time * 5);
    ctx.fillStyle = `rgba(80,180,255,${pulse})`;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#dff3ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌊 FLOODS', cx, y + TILE - 8);
  }
}

function drawBurningTile(ctx, game, x, y, roundsLeft) {
  ctx.fillStyle = 'rgba(255,110,30,0.35)';
  ctx.fillRect(x, y, TILE, TILE);
  for (let i = 0; i < 4; i++) {
    const fx = x + 14 + i * 14;
    const fh = 22 + Math.sin(game.time * 9 + i * 2.1 + x) * 7;
    const grad = ctx.createLinearGradient(0, y + TILE - 8, 0, y + TILE - 8 - fh);
    grad.addColorStop(0, 'rgba(255,90,20,0.95)');
    grad.addColorStop(0.6, 'rgba(255,170,40,0.9)');
    grad.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - 7, y + TILE - 8);
    ctx.quadraticCurveTo(fx, y + TILE - 8 - fh, fx + 7, y + TILE - 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffe2b0';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`🔥 ${roundsLeft}`, x + TILE / 2, y + 14);
}

export function drawBoard(ctx, game, overlays) {
  // Board frame and shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 14);
  ctx.fill();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) drawTileBase(ctx, game, c, r);
  }
  // Grid lines.
  ctx.strokeStyle = 'rgba(190,225,245,0.20)';
  ctx.lineWidth = 1;
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X + c * TILE, BOARD_Y);
    ctx.lineTo(BOARD_X + c * TILE, BOARD_Y + ROWS * TILE);
    ctx.stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(BOARD_X, BOARD_Y + r * TILE);
    ctx.lineTo(BOARD_X + COLS * TILE, BOARD_Y + r * TILE);
    ctx.stroke();
  }
  ctx.strokeStyle = '#3f7292';
  ctx.lineWidth = 3;
  roundRect(ctx, BOARD_X - 2, BOARD_Y - 2, COLS * TILE + 4, ROWS * TILE + 4, 10);
  ctx.stroke();

  drawOverlays(ctx, game, overlays);
}

function drawOverlays(ctx, game, overlays) {
  if (!overlays) return;
  const paint = (tiles, fill, edge, inset) => {
    for (const t of tiles) {
      const x = BOARD_X + t.col * TILE, y = BOARD_Y + t.row * TILE;
      ctx.fillStyle = fill;
      ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
    }
  };
  if (overlays.moveTiles) paint(overlays.moveTiles, PALETTE.moveBlue, PALETTE.moveEdge, 4);
  if (overlays.attackTiles) paint(overlays.attackTiles, PALETTE.attackRed, PALETTE.attackEdge, 8);
  if (overlays.skillTiles) paint(overlays.skillTiles, PALETTE.skillViolet, '#d9a8ff', 6);

  // Path preview dots to the hovered move tile.
  if (overlays.path && overlays.path.length) {
    ctx.fillStyle = '#ffffff';
    for (const step of overlays.path) {
      const { x, y } = tileCenter(step.col, step.row);
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
    const last = overlays.path[overlays.path.length - 1];
    const { x, y } = tileCenter(last.col, last.row);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.stroke();
  }

  // Active unit ring + hover ring.
  if (overlays.activeUnit && !overlays.activeUnit.dead) {
    const u = overlays.activeUnit;
    const { x, y } = tileCenter(u.col, u.row);
    const pulse = 26 + Math.sin(game.time * 4) * 3;
    ctx.strokeStyle = u.side === 'hero' ? '#ffd98a' : '#ff8a8a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y + 20, pulse, pulse * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (game.hover && game.phase === 'battle') {
    const x = BOARD_X + game.hover.col * TILE, y = BOARD_Y + game.hover.row * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
  }
}

export function drawProjectilesAndParticles(ctx, game) {
  for (const p of game.particles) {
    const age = game.time - p.born;
    const alpha = Math.max(0, 1 - age / p.life);
    const x = BOARD_X + (p.col + 0.5 + p.vx * age) * TILE;
    const y = BOARD_Y + (p.row + 0.5 + p.vy * age + age * age * 2.2) * TILE;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const shot of game.projectiles) {
    const t = Math.min(1, (game.time - shot.born) / shot.dur);
    const x = BOARD_X + (shot.fromCol + 0.5 + (shot.toCol - shot.fromCol) * t) * TILE;
    const y = BOARD_Y + (shot.fromRow + 0.5 + (shot.toRow - shot.fromRow) * t) * TILE
      - Math.sin(t * Math.PI) * 26;
    ctx.strokeStyle = shot.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - (shot.toCol - shot.fromCol) * 7, y - (shot.toRow - shot.fromRow) * 7);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawFloaters(ctx, game) {
  ctx.textAlign = 'center';
  for (const f of game.floaters) {
    const age = game.time - f.born;
    if (age > f.life) continue;
    const alpha = age < f.life - 0.3 ? 1 : (f.life - age) / 0.3;
    const x = BOARD_X + (f.col + 0.5 + f.drift * age) * TILE;
    const y = BOARD_Y + (f.row + 0.28) * TILE - age * 44;
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${f.big ? 25 : 19}px system-ui, sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(4,16,26,0.9)';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}
