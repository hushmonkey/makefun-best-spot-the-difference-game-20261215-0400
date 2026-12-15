// Spot the Difference - Renderer
// Draws two procedural images side by side with found difference markers.

import { CANVAS_W, CANVAS_H, IMG_W, IMG_H, IMG_X_LEFT, IMG_X_RIGHT, IMG_Y, MARKER_R, LEVELS, PALETTE, FONT, SHOT_SCENES } from './config.js';
import { SHAPES, COLORS } from './world.js';

export const SCREEN_LEVEL_SELECT = 'level-select';
export const SCREEN_PLAY = 'play';
export const SCREEN_LEVEL_COMPLETE = 'level-complete';
export const SCREEN_GAME_OVER = 'game-over';

function drawShape(ctx, shape, x, y, size, color, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = color;
  ctx.beginPath();
  switch (shape) {
    case 'circle':
      ctx.arc(0, 0, size, 0, Math.PI * 2);
      break;
    case 'rect':
      ctx.rect(-size, -size, size * 2, size * 2);
      break;
    case 'triangle':
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.866, size * 0.5);
      ctx.lineTo(-size * 0.866, size * 0.5);
      break;
    case 'cross':
      ctx.moveTo(-size, -size);
      ctx.lineTo(size, size);
      ctx.moveTo(size, -size);
      ctx.lineTo(-size, size);
      ctx.lineWidth = Math.max(1, size * 0.3);
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.restore();
      return;
    case 'star':
      for (let i = 0; i < 5; i++) {
        const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? size : size * 0.4;
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.closePath();
      break;
    case 'diamond':
      ctx.moveTo(0, -size);
      ctx.lineTo(size, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size, 0);
      break;
  }
  ctx.fill();
  ctx.restore();
}

function drawImage(ctx, elements, imgX, imgY, differences, foundSet, pulseTime, isRight) {
  // Draw background
  ctx.fillStyle = '#1a1d26';
  ctx.fillRect(imgX, imgY, IMG_W, IMG_H);

  // Subtle grid pattern
  ctx.strokeStyle = 'rgba(255,255,255,0.02)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= IMG_W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(imgX + x, imgY);
    ctx.lineTo(imgX + x, imgY + IMG_H);
    ctx.stroke();
  }
  for (let y = 0; y <= IMG_H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(imgX, imgY + y);
    ctx.lineTo(imgX + IMG_W, imgY + y);
    ctx.stroke();
  }

  // Draw background elements (same on both sides)
  if (elements.bgElements) {
    for (const elem of elements.bgElements) {
      ctx.globalAlpha = elem.alpha;
      drawShape(ctx, elem.shape, imgX + elem.x, imgY + elem.y, elem.size, elem.color, elem.rotation);
      ctx.globalAlpha = 1;
    }
  }

  // Draw foreground elements
  for (let i = 0; i < elements.fgElements.length; i++) {
    const elem = isRight && differences.some(d => d.index === i && !d.found)
      ? differences.find(d => d.index === i).modified
      : elements.fgElements[i];
    drawShape(ctx, elem.shape, imgX + elem.x, imgY + elem.y, elem.size, elem.color, elem.rotation);
  }

  // Draw found difference markers (green rings with pulse)
  for (const diff of differences) {
    if (!diff.found) continue;
    const elem = isRight ? diff.modified : elements.fgElements[diff.index];
    const cx = imgX + elem.x;
    const cy = imgY + elem.y;

    // Pulsing ring
    const pulse = (Math.sin(pulseTime * 4) + 1) * 0.5; // 0 to 1
    const ringR = MARKER_R + 4 + pulse * 6;
    ctx.strokeStyle = PALETTE.markerPulse;
    ctx.lineWidth = 2 + pulse * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Solid green ring
    ctx.strokeStyle = PALETTE.markerRing;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, MARKER_R, 0, Math.PI * 2);
    ctx.stroke();

    // Checkmark
    ctx.fillStyle = PALETTE.markerFound;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx - 1, cy + 5);
    ctx.lineTo(cx + 7, cy - 6);
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.markerFound;
    ctx.stroke();
  }
}

const fonts = new Map();
function text(ctx, value, x, y, size, color, align = 'center', baseline = 'alphabetic') {
  if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
  ctx.font = fonts.get(size);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(value, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / CANVAS_W, height / CANVAS_H);
    view.x = (width - CANVAS_W * view.scale) / 2;
    view.y = (height - CANVAS_H * view.scale) / 2;
  }

  function drawLevelSelect(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Title
    text(ctx, 'Spot the Difference', CANVAS_W / 2, 140, 56, PALETTE.textPrimary, 'center');
    text(ctx, 'Find the differences between two near-identical images', CANVAS_W / 2, 200, 22, PALETTE.textMuted, 'center');

    // Level cards
    const cardW = 280;
    const cardH = 180;
    const gap = 40;
    const startX = (CANVAS_W - (cardW * 3 + gap * 2)) / 2;
    const cardY = 280;

    for (let i = 0; i < LEVELS.length; i++) {
      const level = LEVELS[i];
      const x = startX + i * (cardW + gap);
      const isCompleted = i < state.bestLevel;
      const isUnlocked = i <= state.bestLevel;

      // Card background
      ctx.fillStyle = isCompleted ? 'rgba(76, 204, 76, 0.15)' : 'rgba(30, 34, 42, 0.9)';
      ctx.strokeStyle = isCompleted ? PALETTE.accentGreen : (isUnlocked ? PALETTE.btnBorder : '#1a1d26');
      ctx.lineWidth = isCompleted ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 16);
      ctx.fill();
      ctx.stroke();

      // Level name
      text(ctx, level.name, x + cardW / 2, cardY + 50, 32, isCompleted ? PALETTE.accentGreen : PALETTE.textPrimary, 'center');

      // Diff count
      text(ctx, `${level.diffCount} differences`, x + cardW / 2, cardY + 95, 20, PALETTE.textMuted, 'center');

      // Status
      if (isCompleted) {
        text(ctx, '✓ Completed', x + cardW / 2, cardY + 140, 18, PALETTE.accentGreen, 'center');
      } else if (isUnlocked) {
        text(ctx, 'Click to play', x + cardW / 2, cardY + 140, 18, PALETTE.accentBlue, 'center');
      } else {
        text(ctx, '🔒 Locked', x + cardW / 2, cardY + 140, 18, PALETTE.textMuted, 'center');
      }
    }

    // Best level indicator
    if (state.bestLevel > 0) {
      text(ctx, `Best: ${LEVELS[Math.min(state.bestLevel, LEVELS.length - 1)].name}`, CANVAS_W / 2, 520, 20, PALETTE.accentBlue, 'center');
    }
  }

  function drawPlay(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    // Draw left image
    drawImage(ctx, state.scene, IMG_X_LEFT, IMG_Y, state.scene.differences, new Set(), state.pulseTime, false);

    // Draw right image
    drawImage(ctx, state.scene, IMG_X_RIGHT, IMG_Y, state.scene.differences, new Set(), state.pulseTime, true);

    // Vertical divider line
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(CANVAS_W / 2, IMG_Y);
    ctx.lineTo(CANVAS_W / 2, IMG_Y + IMG_H);
    ctx.stroke();
    ctx.setLineDash([]);

    // HUD
    const hudY = 50;
    const centerX = CANVAS_W / 2;

    // Found count
    text(ctx, 'Found', centerX - 160, hudY, 18, PALETTE.textMuted, 'center');
    text(ctx, String(state.foundCount), centerX - 160, hudY + 30, 36, PALETTE.accentGreen, 'center');

    // Level name
    text(ctx, 'Level', centerX, hudY, 18, PALETTE.textMuted, 'center');
    text(ctx, LEVELS[state.level].name, centerX, hudY + 30, 36, PALETTE.accentBlue, 'center');

    // Remaining count
    text(ctx, 'Remaining', centerX + 160, hudY, 18, PALETTE.textMuted, 'center');
    text(ctx, String(state.totalDiffs - state.foundCount), centerX + 160, hudY + 30, 36, PALETTE.accentOrange, 'center');

    // Wrong clicks (if any)
    if (state.wrongClicks > 0) {
      text(ctx, `Misses: ${state.wrongClicks}`, CANVAS_W - 100, hudY + 30, 16, PALETTE.accentOrange, 'right');
    }

    // Hint
    text(ctx, 'Click or tap on differences • R to restart • ↑/↓ for level select', centerX, CANVAS_H - 40, 16, PALETTE.textMuted, 'center');
  }

  function drawLevelComplete(state) {
    drawPlay(state); // Draw the completed game in background

    // Overlay
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.fillStyle = 'rgba(15, 17, 21, 0.85)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const panelW = 500;
    const panelH = 280;
    const x = (CANVAS_W - panelW) / 2;
    const y = (CANVAS_H - panelH) / 2;

    ctx.fillStyle = 'rgba(30, 34, 42, 0.95)';
    ctx.strokeStyle = PALETTE.accentGreen;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, panelW, panelH, 16);
    ctx.fill();
    ctx.stroke();

    text(ctx, 'Level Complete!', CANVAS_W / 2, y + 70, 42, PALETTE.accentGreen, 'center');
    text(ctx, `${LEVELS[state.level].name} - ${state.totalDiffs} differences found`, CANVAS_W / 2, y + 120, 22, PALETTE.textPrimary, 'center');
    text(ctx, `Misses: ${state.wrongClicks}`, CANVAS_W / 2, y + 150, 20, state.wrongClicks === 0 ? PALETTE.accentGreen : PALETTE.accentOrange, 'center');

    const nextLevel = state.level < LEVELS.length - 1;
    if (nextLevel) {
      text(ctx, `Next: ${LEVELS[state.level + 1].name} (${LEVELS[state.level + 1].diffCount} diffs)`, CANVAS_W / 2, y + 190, 18, PALETTE.accentBlue, 'center');
      text(ctx, 'Press SPACE or click to continue', CANVAS_W / 2, y + 230, 18, PALETTE.textMuted, 'center');
    } else {
      text(ctx, '🎉 All levels completed!', CANVAS_W / 2, y + 190, 20, PALETTE.accentGreen, 'center');
      text(ctx, 'Press R to play again', CANVAS_W / 2, y + 230, 18, PALETTE.textMuted, 'center');
    }
  }

  function drawGameOver(state) {
    drawPlay(state); // Draw the final game in background

    // Overlay
    ctx.setTransform(view.scale, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(15, 17, 21, 0.9)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    const panelW = 500;
    const panelH = 300;
    const x = (CANVAS_W - panelW) / 2;
    const y = (CANVAS_H - panelH) / 2;

    ctx.fillStyle = 'rgba(30, 34, 42, 0.95)';
    ctx.strokeStyle = PALETTE.accentBlue;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, panelW, panelH, 16);
    ctx.fill();
    ctx.stroke();

    text(ctx, 'Game Complete!', CANVAS_W / 2, y + 70, 42, PALETTE.accentBlue, 'center');
    text(ctx, `You completed all ${LEVELS.length} levels`, CANVAS_W / 2, y + 120, 22, PALETTE.textPrimary, 'center');
    text(ctx, `Total differences found: ${LEVELS.reduce((sum, l) => sum + l.diffCount, 0)}`, CANVAS_W / 2, y + 150, 20, PALETTE.textMuted, 'center');
    text(ctx, `Total misses: ${state.wrongClicks}`, CANVAS_W / 2, y + 180, 20, state.wrongClicks === 0 ? PALETTE.accentGreen : PALETTE.accentOrange, 'center');
    text(ctx, 'Press R to play again', CANVAS_W / 2, y + 240, 18, PALETTE.textMuted, 'center');
  }

  function draw(state, screen, bestLevel) {
    state.bestLevel = bestLevel;
    switch (screen) {
      case SCREEN_LEVEL_SELECT:
        drawLevelSelect(state);
        break;
      case SCREEN_PLAY:
        drawPlay(state);
        break;
      case SCREEN_LEVEL_COMPLETE:
        drawLevelComplete(state);
        break;
      case SCREEN_GAME_OVER:
        drawGameOver(state);
        break;
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}