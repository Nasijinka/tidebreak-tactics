// Unit art: every warden and ghost is a distinct code-drawn silhouette —
// lantern, harpoon, tide-staff with water ring, twin knives; tattered
// drifters, a wide-mouthed spitter, a hulking brute, a vortex caller.

import { TILE, BOARD_X, BOARD_Y, ROWS, STATUS_INFO } from './config.js';
import { roundRect } from './render-board.js';

const STATUS_ICON = {
  marked: '◎', burning: '🔥', soaked: '💧', shielded: '🛡', stunned: '💫', hasted: '»',
};

export function drawAllUnits(ctx, game) {
  const sorted = game.units.slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    if (unit.dead && unit.deathT > 0.9) continue;
    drawUnit(ctx, game, unit);
  }
}

function drawUnit(ctx, game, unit) {
  const bob = Math.sin(game.time * 2.4 + unit.id * 1.7) * (unit.side === 'foe' ? 3.5 : 1.6);
  let cx = BOARD_X + (unit.px + 0.5) * TILE;
  let cy = BOARD_Y + (unit.py + 0.52) * TILE + bob;
  if (unit.lunge > 0) {
    const t = Math.sin((0.28 - unit.lunge) / 0.28 * Math.PI) * 13;
    cx += unit.lungeDir[0] * t;
    cy += unit.lungeDir[1] * t;
  }
  const scale = unit.kind === 'brute' ? 1.28 : 1;
  const alpha = unit.dead ? Math.max(0, 1 - unit.deathT / 0.9) : 1;
  const ghostAlpha = unit.side === 'foe' ? 0.88 : 1;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Ground shadow / team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24 * scale, 21 * scale, 7 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(87,215,196,0.85)' : 'rgba(255,107,107,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24 * scale, 21 * scale, 7 * scale, 0, 0, Math.PI * 2); ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha * ghostAlpha;
  drawSilhouette(ctx, game, unit);
  ctx.restore();

  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash * 2.4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 24 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = alpha;
  }
  if (unit.status.shielded) {
    ctx.strokeStyle = 'rgba(142,240,226,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 29 * scale, 0, Math.PI * 2); ctx.stroke();
  }
  if (unit.status.marked) {
    ctx.strokeStyle = '#ffc95e';
    ctx.lineWidth = 2.5;
    const r = 17 + Math.sin(game.time * 5) * 2;
    ctx.beginPath(); ctx.arc(cx, cy - 6, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r - 6, cy - 6); ctx.lineTo(cx - r + 5, cy - 6);
    ctx.moveTo(cx + r - 5, cy - 6); ctx.lineTo(cx + r + 6, cy - 6);
    ctx.stroke();
  }
  ctx.restore();

  if (!unit.dead) drawUnitPlate(ctx, game, unit, cx, cy, scale);
}

function bodyPath(ctx, unit, w, h) {
  // Cloaked / tattered body: rounded shoulders, wavy hem for ghosts.
  ctx.beginPath();
  ctx.moveTo(-w, h);
  ctx.quadraticCurveTo(-w - 2, -h * 0.4, -w * 0.55, -h);
  ctx.quadraticCurveTo(0, -h - 7, w * 0.55, -h);
  ctx.quadraticCurveTo(w + 2, -h * 0.4, w, h);
  if (unit.side === 'foe') {
    const teeth = 5;
    for (let i = 1; i <= teeth; i++) {
      const x = w - (2 * w * i) / teeth;
      ctx.lineTo(x + w / teeth, h - 7);
      ctx.lineTo(x, h);
    }
  } else {
    ctx.lineTo(-w, h);
  }
  ctx.closePath();
}

function drawSilhouette(ctx, game, unit) {
  const { color, dark } = unit;
  const t = game.time;

  if (unit.kind === 'keeper') {
    // Lantern glow first, then the warden holding it high.
    const glow = ctx.createRadialGradient(19, -14, 2, 19, -14, 44);
    glow.addColorStop(0, 'rgba(255,217,138,0.75)');
    glow.addColorStop(1, 'rgba(255,217,138,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(19, -14, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark; bodyPath(ctx, unit, 15, 20); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 11, 15); ctx.fill();
    head(ctx, '#f2c79b', -19);
    ctx.fillStyle = '#5a3d16';
    ctx.fillRect(-11, -30, 22, 6); // keeper's cap brim
    ctx.fillRect(-7, -36, 14, 7);
    ctx.strokeStyle = '#f2c79b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(18, -16); ctx.stroke();
    ctx.fillStyle = '#3a2c14'; ctx.fillRect(13, -24, 12, 15);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(16, -21, 6, 9);
    ctx.strokeStyle = '#3a2c14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(19, -24); ctx.lineTo(19, -29); ctx.stroke();
  } else if (unit.kind === 'harpooner') {
    ctx.fillStyle = dark; bodyPath(ctx, unit, 14, 20); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 10, 15); ctx.fill();
    head(ctx, '#c98d5e', -19);
    ctx.fillStyle = '#134f45';
    ctx.beginPath(); ctx.arc(0, -24, 10, Math.PI, 0); ctx.fill(); // hood
    // Long harpoon angled across the body, barbed tip up-right.
    ctx.strokeStyle = '#d9e6ec'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 16); ctx.lineTo(20, -30); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(20, -36); ctx.lineTo(26, -24); ctx.lineTo(16, -26);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(217,230,236,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(14, -20); ctx.quadraticCurveTo(24, -2, 12, 14); ctx.stroke();
  } else if (unit.kind === 'tidecaller') {
    // Rotating water ring around her feet.
    ctx.strokeStyle = 'rgba(111,195,255,0.8)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = t * 1.6 + i * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.ellipse(0, 18, 22, 7, 0, a, a + 1.5);
      ctx.stroke();
    }
    ctx.fillStyle = dark; bodyPath(ctx, unit, 15, 20); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 11, 15); ctx.fill();
    head(ctx, '#e8b48c', -19);
    ctx.fillStyle = '#dff3ff'; // pale hair sweep
    ctx.beginPath(); ctx.arc(-2, -25, 10, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(16, 18); ctx.lineTo(16, -30); ctx.stroke();
    const orb = ctx.createRadialGradient(16, -34, 1, 16, -34, 13);
    orb.addColorStop(0, 'rgba(190,240,255,1)');
    orb.addColorStop(1, 'rgba(80,170,255,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(16, -34, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.arc(16, -34, 5, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'scout') {
    ctx.fillStyle = dark; bodyPath(ctx, unit, 13, 19); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 9, 14); ctx.fill();
    head(ctx, '#f2c79b', -18);
    ctx.fillStyle = '#33531f'; // hood peak
    ctx.beginPath();
    ctx.moveTo(-10, -22); ctx.quadraticCurveTo(0, -36, 12, -24);
    ctx.quadraticCurveTo(0, -28, -10, -22); ctx.fill();
    // Twin knives, one each side, points down-forward.
    ctx.fillStyle = '#eef6fa';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 14, -2); ctx.lineTo(s * 24, 12); ctx.lineTo(s * 15, 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a3d16';
      ctx.fillRect(s * 14 - 2, -8, 4, 7);
      ctx.fillStyle = '#eef6fa';
    }
    ctx.fillStyle = '#ffc95e'; // scarf knot
    ctx.beginPath(); ctx.arc(0, -12, 4, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'drifter') {
    ctx.fillStyle = dark; bodyPath(ctx, unit, 15, 20); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 11, 15); ctx.fill();
    ghostFace(ctx, -17, '#241238');
    // Tattered ribbons trailing sideways.
    ctx.strokeStyle = 'rgba(201,184,255,0.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 12, 2);
      ctx.quadraticCurveTo(s * 24, 6 + Math.sin(t * 3 + s) * 4, s * 27, 15);
      ctx.stroke();
    }
  } else if (unit.kind === 'spitter') {
    ctx.fillStyle = dark; bodyPath(ctx, unit, 16, 19); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 12, 14); ctx.fill();
    // Huge round mouth, brine dripping.
    ctx.fillStyle = '#1d3312';
    ctx.beginPath(); ctx.arc(0, -16, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c6ff8a';
    ctx.beginPath(); ctx.arc(0, -13, 7, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(dx - 2.5, -25); ctx.lineTo(dx + 2.5, -25); ctx.lineTo(dx, -19);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(-8, -29, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -29, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(159,232,112,0.8)';
    ctx.beginPath(); ctx.arc(4, 0 + Math.sin(t * 4) * 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (unit.kind === 'brute') {
    ctx.fillStyle = dark; bodyPath(ctx, unit, 20, 21); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 15, 16); ctx.fill();
    // Massive arms.
    ctx.strokeStyle = dark; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-15, -6); ctx.lineTo(-24, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15, -6); ctx.lineTo(24, 14); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(-24, 16, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, 16, 7, 0, Math.PI * 2); ctx.fill();
    ghostFace(ctx, -16, '#3d1408');
    // Barnacle crown.
    ctx.fillStyle = '#e8e2d4';
    for (const dx of [-9, 0, 9]) {
      ctx.beginPath(); ctx.arc(dx, -27 + Math.abs(dx) * 0.25, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (unit.kind === 'caller') {
    // Vortex swirling above the head.
    ctx.strokeStyle = 'rgba(126,240,255,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = t * 2.6 + i * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.arc(0, -38, 13 - i * 3, a, a + 2.1);
      ctx.stroke();
    }
    ctx.fillStyle = dark; bodyPath(ctx, unit, 15, 20); ctx.fill();
    ctx.fillStyle = color; bodyPath(ctx, unit, 11, 15); ctx.fill();
    ghostFace(ctx, -17, '#08303d');
    ctx.strokeStyle = color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-9, -6); ctx.quadraticCurveTo(-22, -18, -17, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -6); ctx.quadraticCurveTo(22, -18, 17, -30); ctx.stroke();
  }
}

function head(ctx, skin, y) {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22303a';
  ctx.beginPath(); ctx.arc(-3.2, y - 1, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.2, y - 1, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#22303a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, y + 2.5, 3.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
}

function ghostFace(ctx, y, ink) {
  ctx.fillStyle = 'rgba(240,248,255,0.92)';
  ctx.beginPath(); ctx.arc(0, y, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.ellipse(-3.4, y - 1, 2.1, 3.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3.4, y - 1, 2.1, 3.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, y + 5.5, 2.4, 3.4, 0, 0, Math.PI * 2); ctx.fill();
}

// Name + HP bar + AP pips + status icons + enemy intent, above the head.
function drawUnitPlate(ctx, game, unit, cx, cy, scale) {
  const isActive = game.activeId === unit.id;
  const label = unit.side === 'hero' ? unit.name : unit.title.replace('The ', '');
  ctx.font = 'bold 13px system-ui, sans-serif';
  const w = Math.max(56, ctx.measureText(label).width + 14);
  const x = cx - w / 2;
  // Clamp so top-row plates (and the intent tag above them) stay on board.
  const y = Math.max(cy - 58 * scale, BOARD_Y + 21);

  if (unit.intent && unit.side === 'foe' && game.phase === 'battle') {
    ctx.font = 'bold 11.5px system-ui, sans-serif';
    const iw = ctx.measureText(unit.intent.label).width + 12;
    ctx.fillStyle = 'rgba(60,16,28,0.88)';
    roundRect(ctx, cx - iw / 2, y - 19, iw, 17, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,138,138,0.7)'; ctx.lineWidth = 1;
    roundRect(ctx, cx - iw / 2, y - 19, iw, 17, 8); ctx.stroke();
    ctx.fillStyle = '#ffd9d9';
    ctx.textAlign = 'center';
    ctx.fillText(unit.intent.label, cx, y - 6.5);
  }

  ctx.fillStyle = isActive ? 'rgba(90,64,10,0.92)' : 'rgba(8,22,34,0.85)';
  roundRect(ctx, x, y, w, 17, 6); ctx.fill();
  ctx.strokeStyle = isActive ? '#ffc95e' : 'rgba(160,200,220,0.45)';
  ctx.lineWidth = isActive ? 2 : 1;
  roundRect(ctx, x, y, w, 17, 6); ctx.stroke();
  ctx.fillStyle = unit.side === 'hero' ? '#d8fff6' : '#f0e2ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, y + 13);

  // HP bar with numbers.
  const barW = 52, barX = cx - barW / 2;
  const barY = Math.min(cy + 27 * scale, BOARD_Y + ROWS * TILE - 12);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, barX - 1, barY - 1, barW + 2, 10, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#5fd97a' : frac > 0.25 ? '#ffc95e' : '#ff6b6b';
  if (frac > 0) { roundRect(ctx, barX, barY, barW * frac, 8, 3); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(`${unit.hp}`, cx, barY + 8);

  // AP / movement pips for the active hero; status icons for everyone.
  let iconX = cx - 24;
  const iconY = Math.min(barY + 21, BOARD_Y + ROWS * TILE - 2);
  if (isActive && unit.side === 'hero') {
    for (let i = 0; i < unit.moveLeft; i++) {
      ctx.fillStyle = '#57b6ff';
      ctx.beginPath(); ctx.arc(iconX + i * 11, iconY - 4, 4, 0, Math.PI * 2); ctx.fill();
    }
    iconX += unit.moveLeft * 11 + 4;
    if (unit.actionLeft > 0) {
      ctx.fillStyle = '#ffc95e';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('★', iconX, iconY);
      iconX += 15;
    }
  }
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const id of Object.keys(unit.status)) {
    ctx.fillStyle = STATUS_INFO[id] ? STATUS_INFO[id].color : '#fff';
    ctx.fillText(STATUS_ICON[id] || '•', iconX, iconY);
    iconX += 15;
  }
  if (unit.rooted > 0) { ctx.fillText('⚓', iconX, iconY); }
}
