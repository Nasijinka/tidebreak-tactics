// Mouse and keyboard input. Converts screen pixels to the 1280×800 logical
// view (letterboxed), tracks hover tile, and forwards clicks/keys to the
// action callbacks main.js provides.

import { BOARD_X, BOARD_Y, TILE, COLS, ROWS } from './config.js';

export function toLogical(game, canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const view = game.view || { scale: 1, ox: 0, oy: 0 };
  return {
    x: (clientX - rect.left - view.ox) / view.scale,
    y: (clientY - rect.top - view.oy) / view.scale,
  };
}

export function tileAtPoint(px, py) {
  const col = Math.floor((px - BOARD_X) / TILE);
  const row = Math.floor((py - BOARD_Y) / TILE);
  if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return null;
  return { col, row };
}

export function attachInput(canvas, game, actions) {
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(game, canvas, event.clientX, event.clientY);
    game.hoverPx = p;
    game.hover = tileAtPoint(p.x, p.y);
  });

  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(game, canvas, event.clientX, event.clientY);
    game.hoverPx = p;
    actions.onAnyGesture();
    if (event.button === 2) {
      actions.onCancel();
      return;
    }
    // Buttons first (ability bar, title, upgrade cards, end screen).
    for (const button of game.buttons) {
      if (button.enabled && p.x >= button.x && p.x <= button.x + button.w
        && p.y >= button.y && p.y <= button.y + button.h) {
        actions.onButton(button.id);
        return;
      }
    }
    const tile = tileAtPoint(p.x, p.y);
    if (tile) actions.onTileClick(tile.col, tile.row);
    else actions.onBackgroundClick();
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'tab'].includes(key)) event.preventDefault();
    actions.onAnyGesture();
    actions.onKey(key, event);
  });
}
