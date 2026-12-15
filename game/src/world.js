// Spot the Difference - World/State
// Generates procedural scenes with differences, handles game logic.

import { IMG_W, IMG_H, IMG_X_LEFT, IMG_X_RIGHT, IMG_Y, MARKER_R, LEVELS, PALETTE } from './config.js';
import { createRandom } from './random.js';

export const EVENT_FOUND = 1;
export const EVENT_LEVEL_COMPLETE = 2;
export const EVENT_WRONG_CLICK = 4;

const SHAPES = ['circle', 'rect', 'triangle', 'cross', 'star', 'diamond'];
const COLORS = [
  '#e5534b', '#f2c94c', '#4fc3f7', '#a5d6a7', '#ce93d8',
  '#ffab91', '#b39ddb', '#80deea', '#ffcc80', '#bcbddc',
];

function lerp(a, b, t) { return a + (b - a) * t; }

function drawShape(ctx, shape, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  switch (shape) {
    case 'circle':
      ctx.arc(x, y, size, 0, Math.PI * 2);
      break;
    case 'rect':
      ctx.rect(x - size, y - size, size * 2, size * 2);
      break;
    case 'triangle':
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size * 0.866, y + size * 0.5);
      ctx.lineTo(x - size * 0.866, y + size * 0.5);
      break;
    case 'cross':
      ctx.moveTo(x - size, y - size);
      ctx.lineTo(x + size, y + size);
      ctx.moveTo(x + size, y - size);
      ctx.lineTo(x - size, y + size);
      ctx.lineWidth = size * 0.3;
      ctx.strokeStyle = color;
      ctx.stroke();
      return;
    case 'star':
      for (let i = 0; i < 5; i++) {
        const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? size : size * 0.4;
        ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      }
      ctx.closePath();
      break;
    case 'diamond':
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size, y);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size, y);
      break;
  }
  ctx.fill();
}

function generateScene(random, level, baseSeed) {
  const { diffCount, bgComplexity, elementCount } = level;
  const seed = baseSeed + level.seedOffset;

  // Background pattern elements (same on both sides mostly)
  const bgElements = [];
  for (let i = 0; i < Math.floor(elementCount * bgComplexity); i++) {
    const x = 20 + random() * (IMG_W - 40);
    const y = 20 + random() * (IMG_H - 40);
    const size = 8 + random() * 20;
    const shape = SHAPES[Math.floor(random() * SHAPES.length)];
    const color = COLORS[Math.floor(random() * COLORS.length)];
    const rotation = random() * Math.PI * 2;
    const alpha = 0.15 + random() * 0.25;
    bgElements.push({ x, y, size, shape, color, rotation, alpha });
  }

  // Foreground elements (these can have differences)
  const fgElements = [];
  for (let i = 0; i < elementCount; i++) {
    const x = 30 + random() * (IMG_W - 60);
    const y = 30 + random() * (IMG_H - 60);
    const size = 12 + random() * 28;
    const shape = SHAPES[Math.floor(random() * SHAPES.length)];
    const color = COLORS[Math.floor(random() * COLORS.length)];
    const rotation = random() * Math.PI * 2;
    fgElements.push({ x, y, size, shape, color, rotation });
  }

  // Generate differences: pick some foreground elements to modify on the right image
  const diffIndices = [];
  const availableIndices = fgElements.map((_, i) => i);
  for (let i = availableIndices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [availableIndices[i], availableIndices[j]] = [availableIndices[j], availableIndices[i]];
  }
  const chosen = availableIndices.slice(0, diffCount);

  const differences = [];
  for (const idx of chosen) {
    const orig = fgElements[idx];
    const diffType = Math.floor(random() * 4); // 0=color, 1=shape, 2=size, 3=position
    const modified = { ...orig };
    switch (diffType) {
      case 0: // color change
        modified.color = COLORS[Math.floor(random() * COLORS.length)];
        while (modified.color === orig.color) {
          modified.color = COLORS[Math.floor(random() * COLORS.length)];
        }
        break;
      case 1: // shape change
        modified.shape = SHAPES[Math.floor(random() * SHAPES.length)];
        while (modified.shape === orig.shape) {
          modified.shape = SHAPES[Math.floor(random() * SHAPES.length)];
        }
        break;
      case 2: // size change
        modified.size = Math.max(8, Math.min(48, orig.size + (random() - 0.5) * 20));
        break;
      case 3: // position shift
        modified.x = Math.max(30, Math.min(IMG_W - 30, orig.x + (random() - 0.5) * 60));
        modified.y = Math.max(30, Math.min(IMG_H - 30, orig.y + (random() - 0.5) * 60));
        break;
    }
    differences.push({ index: idx, original: orig, modified: modified, type: diffType, found: false });
  }

  return { bgElements, fgElements, differences, seed };
}

export function createWorld(random) {
  let currentLevel = 0;
  let scene = generateScene(random, LEVELS[currentLevel], 0);
  let foundCount = 0;
  let wrongClicks = 0;
  let pulseTime = 0;

  const state = {
    level: currentLevel,
    scene,
    foundCount,
    totalDiffs: scene.differences.length,
    wrongClicks,
    gameOver: false,
    showLevelSelect: true,
    pulseTime: 0,
  };

  function reset(level = 0) {
    currentLevel = level;
    scene = generateScene(random, LEVELS[currentLevel], 0);
    foundCount = 0;
    wrongClicks = 0;
    pulseTime = 0;
    state.level = currentLevel;
    state.scene = scene;
    state.foundCount = 0;
    state.totalDiffs = scene.differences.length;
    state.wrongClicks = 0;
    state.gameOver = false;
    state.showLevelSelect = false;
    state.pulseTime = 0;
  }

  function checkClick(canvasX, canvasY) {
    if (state.gameOver) return { event: 0 };

    // Convert canvas coordinates to image coordinates (left image)
    const relX = canvasX - IMG_X_LEFT;
    const relY = canvasY - IMG_Y;

    // Also check right image
    const relXRight = canvasX - IMG_X_RIGHT;
    const relYRight = canvasY - IMG_Y;

    let hitDiff = -1;
    let hitSide = 'left';

    // Check if click is within left image bounds
    const inLeft = relX >= 0 && relX <= IMG_W && relY >= 0 && relY <= IMG_H;
    const inRight = relXRight >= 0 && relXRight <= IMG_W && relYRight >= 0 && relYRight <= IMG_H;

    if (!inLeft && !inRight) return { event: 0 };

    // Check each unfound difference
    for (let i = 0; i < scene.differences.length; i++) {
      const diff = scene.differences[i];
      if (diff.found) continue;

      const elem = inLeft ? scene.fgElements[diff.index] : diff.modified;
      const checkX = inLeft ? relX : relXRight;
      const checkY = relY; // same Y for both

      const dx = checkX - elem.x;
      const dy = checkY - elem.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Hit detection: within element size + marker radius
      const hitRadius = Math.max(elem.size, MARKER_R) * 1.2;
      if (dist <= hitRadius) {
        hitDiff = i;
        hitSide = inLeft ? 'left' : 'right';
        break;
      }
    }

    if (hitDiff >= 0) {
      const diff = scene.differences[hitDiff];
      if (!diff.found) {
        diff.found = true;
        foundCount++;
        state.foundCount = foundCount;
        if (foundCount >= scene.differences.length) {
          state.gameOver = true;
          return { event: EVENT_FOUND | EVENT_LEVEL_COMPLETE };
        }
        return { event: EVENT_FOUND, diffIndex: hitDiff };
      }
    } else {
      wrongClicks++;
      state.wrongClicks = wrongClicks;
      return { event: EVENT_WRONG_CLICK };
    }

    return { event: 0 };
  }

  function nextLevel() {
    if (currentLevel < LEVELS.length - 1) {
      reset(currentLevel + 1);
      return true;
    }
    return false;
  }

  function updatePulse(dt) {
    pulseTime += dt;
    state.pulseTime = pulseTime;
  }

  reset(0);
  return { state, reset, checkClick, nextLevel, updatePulse };
}