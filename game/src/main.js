// Spot the Difference: Lost Relics
// Procedural scene generation with deterministic differences per level

import { createRandom, shuffle } from './random.js';

const CANVAS_W = 512;
const CANVAS_H = 512;
const MAX_LEVELS = 5;
const BASE_DIFFERENCES = 6;
const DIFF_PER_LEVEL = 2;
const LEVEL_TIME = 90; // seconds
const HINT_COOLDOWN = 15; // seconds
const HINTS_PER_LEVEL = 2;

const canvasLeft = document.getElementById('canvasLeft');
const canvasRight = document.getElementById('canvasRight');
const ctxL = canvasLeft.getContext('2d');
const ctxR = canvasRight.getContext('2d');

const levelDisplay = document.getElementById('levelDisplay');
const foundDisplay = document.getElementById('foundDisplay');
const totalDisplay = document.getElementById('totalDisplay');
const timeDisplay = document.getElementById('timeDisplay');
const scoreDisplay = document.getElementById('scoreDisplay');
const hintBtn = document.getElementById('hintBtn');
const hintCooldown = document.getElementById('hintCooldown');
const levelComplete = document.getElementById('levelComplete');
const timeBonusEl = document.getElementById('timeBonus');
const findBonusEl = document.getElementById('findBonus');
const nextLevelBtn = document.getElementById('nextLevelBtn');
const gameOver = document.getElementById('gameOver');
const finalScore = document.getElementById('finalScore');
const totalTimeEl = document.getElementById('totalTime');
const totalFound = document.getElementById('totalFound');
const restartBtn = document.getElementById('restartBtn');

let rand;
let level = 1;
let differences = [];
let found = [];
let timeLeft = LEVEL_TIME;
let score = 0;
let totalScore = 0;
let totalFoundCount = 0;
let totalTimeSpent = 0;
let hintCooldownTimer = 0;
let hintsUsed = 0;
let gameRunning = false;
let lastTime = 0;
let animationId = null;

// Scene generation parameters
const SCENE_TYPES = ['temple', 'crypt', 'library', 'vault', 'observatory'];
const ARTIFACT_TYPES = [
  { name: 'vase', draw: drawVase, variants: 4 },
  { name: 'statue', draw: drawStatue, variants: 3 },
  { name: 'chest', draw: drawChest, variants: 3 },
  { name: 'scroll', draw: drawScroll, variants: 2 },
  { name: 'crystal', draw: drawCrystal, variants: 3 },
  { name: 'lantern', draw: drawLantern, variants: 2 },
  { name: 'mask', draw: drawMask, variants: 3 },
  { name: 'orb', draw: drawOrb, variants: 2 },
];

function init() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
  
  rand = createRandom(seed);
  
  if (shot) {
    runShot(shot, seed);
  } else {
    startLevel(1);
    gameLoop();
    setupInput();
  }
}

function startLevel(l) {
  level = l;
  timeLeft = LEVEL_TIME;
  hintsUsed = 0;
  hintCooldownTimer = 0;
  hintBtn.disabled = false;
  hintCooldown.textContent = '';
  
  levelDisplay.textContent = level;
  
  const numDiffs = BASE_DIFFERENCES + (level - 1) * DIFF_PER_LEVEL;
  const sceneType = SCENE_TYPES[(level - 1) % SCENE_TYPES.length];
  
  const { baseScene, diffs } = generateScene(sceneType, numDiffs);
  differences = diffs;
  found = new Array(differences.length).fill(false);
  
  drawScene(ctxL, baseScene, []);
  drawScene(ctxR, baseScene, differences.map((d, i) => ({ ...d, index: i })));
  
  totalDisplay.textContent = differences.length;
  foundDisplay.textContent = 0;
  updateTimerDisplay();
  updateScoreDisplay();
  
  levelComplete.classList.remove('visible');
  gameOver.classList.remove('visible');
  gameRunning = true;
  lastTime = performance.now();
}

function generateScene(type, numDiffs) {
  const scene = {
    type,
    bgColor: rand.choose(['#1a1620', '#1a1f16', '#1a1a2e', '#1e161a']),
    accent: rand.choose(['#c9a84c', '#8fb8c9', '#c98f4c', '#b8a8c9', '#8fc9a8']),
    artifacts: [],
    walls: [],
    floor: [],
    details: [],
  };
  
  // Generate room layout
  generateRoom(scene);
  
  // Place artifacts
  const artifactCount = 5 + level;
  const positions = generatePositions(artifactCount);
  const usedTypes = shuffle([...ARTIFACT_TYPES], rand).slice(0, Math.min(artifactCount, ARTIFACT_TYPES.length));
  
  for (let i = 0; i < artifactCount; i++) {
    const pos = positions[i];
    const typeInfo = usedTypes[i % usedTypes.length];
    const variant = rand.int(0, typeInfo.variants - 1);
    const rotation = rand.float(-0.15, 0.15);
    const scale = rand.float(0.85, 1.15);
    const colorShift = rand.float(-0.1, 0.1);
    
    scene.artifacts.push({
      type: typeInfo.name,
      draw: typeInfo.draw,
      x: pos.x,
      y: pos.y,
      variant,
      rotation,
      scale,
      colorShift,
    });
  }
  
  // Add decorative details
  addDetails(scene);
  
  // Create differences
  const diffs = createDifferences(scene, numDiffs);
  
  return { baseScene: scene, diffs };
}

function generateRoom(scene) {
  const wallColor = lighten(scene.bgColor, 0.15);
  const floorColor = darken(scene.bgColor, 0.1);
  
  // Walls
  scene.walls = [
    { x: 0, y: 0, w: CANVAS_W, h: 80 }, // top
    { x: 0, y: CANVAS_H - 120, w: CANVAS_W, h: 120 }, // bottom
    { x: 0, y: 0, w: 60, h: CANVAS_H }, // left
    { x: CANVAS_W - 60, y: 0, w: 60, h: CANVAS_H }, // right
  ];
  
  // Floor pattern
  for (let x = 60; x < CANVAS_W - 60; x += 40) {
    for (let y = CANVAS_H - 120; y < CANVAS_H; y += 40) {
      if (rand.float() < 0.3) {
        scene.floor.push({ x, y, size: rand.float(8, 20), color: lighten(floorColor, rand.float(0, 0.05)) });
      }
    }
  }
}

function generatePositions(count) {
  const positions = [];
  const margin = 80;
  const gridSize = Math.ceil(Math.sqrt(count * 1.5));
  const cellW = (CANVAS_W - 2 * margin) / gridSize;
  const cellH = (CANVAS_H - 200) / gridSize;
  
  const cells = [];
  for (let gx = 0; gx < gridSize; gx++) {
    for (let gy = 0; gy < gridSize; gy++) {
      cells.push({ gx, gy });
    }
  }
  shuffle(cells, rand);
  
  for (let i = 0; i < count && i < cells.length; i++) {
    const cell = cells[i];
    const x = margin + cell.gx * cellW + rand.float(0.2, 0.8) * cellW;
    const y = 100 + cell.gy * cellH + rand.float(0.2, 0.8) * cellH;
    positions.push({ x, y });
  }
  
  return positions;
}

function addDetails(scene) {
  // Wall cracks, moss, symbols, etc.
  const detailCount = 8 + level * 2;
  for (let i = 0; i < detailCount; i++) {
    const wall = rand.choose(scene.walls);
    const x = wall.x + rand.float(0, wall.w);
    const y = wall.y + rand.float(0, wall.h);
    const type = rand.choose(['crack', 'moss', 'symbol', 'stain']);
    scene.details.push({ type, x, y, size: rand.float(4, 16), rotation: rand.float(0, Math.PI * 2) });
  }
}

function createDifferences(scene, numDiffs) {
  const diffs = [];
  const artifactIndices = [...Array(scene.artifacts.length).keys()];
  shuffle(artifactIndices, rand);
  
  const diffTypes = [
    'remove_artifact',
    'change_color',
    'change_size',
    'change_rotation',
    'change_variant',
    'move_artifact',
    'add_detail',
    'remove_detail',
    'change_detail',
  ];
  
  for (let i = 0; i < numDiffs; i++) {
    const type = rand.choose(diffTypes);
    let diff = { type };
    
    switch (type) {
      case 'remove_artifact':
        if (artifactIndices.length > 0) {
          diff.artifactIdx = artifactIndices.pop();
          diff.radius = 40 + rand.float(0, 30);
        } else {
          diff.type = 'change_color';
        }
        break;
      case 'change_color':
        if (artifactIndices.length > 0) {
          diff.artifactIdx = artifactIndices.pop();
          diff.newColorShift = rand.float(-0.4, 0.4);
        }
        break;
      case 'change_size':
        if (artifactIndices.length > 0) {
          diff.artifactIdx = artifactIndices.pop();
          diff.newScale = rand.float(0.5, 1.6);
        }
        break;
      case 'change_rotation':
        if (artifactIndices.length > 0) {
          diff.artifactIdx = artifactIndices.pop();
          diff.newRotation = rand.float(-0.8, 0.8);
        }
        break;
      case 'change_variant':
        if (artifactIndices.length > 0) {
          diff.artifactIdx = artifactIndices.pop();
          const art = scene.artifacts[diff.artifactIdx];
          const variants = ARTIFACT_TYPES.find(t => t.name === art.type).variants;
          diff.newVariant = (art.variant + 1 + rand.int(0, variants - 2)) % variants;
        }
        break;
      case 'move_artifact':
        if (artifactIndices.length > 0) {
          diff.artifactIdx = artifactIndices.pop();
          diff.dx = rand.float(-40, 40);
          diff.dy = rand.float(-40, 40);
        }
        break;
      case 'add_detail':
        diff.detail = {
          type: rand.choose(['crack', 'moss', 'symbol', 'stain']),
          x: rand.float(80, CANVAS_W - 80),
          y: rand.float(100, CANVAS_H - 140),
          size: rand.float(8, 24),
          rotation: rand.float(0, Math.PI * 2),
        };
        break;
      case 'remove_detail':
        if (scene.details.length > 0) {
          diff.detailIdx = rand.int(0, scene.details.length - 1);
        } else {
          diff.type = 'add_detail';
        }
        break;
      case 'change_detail':
        if (scene.details.length > 0) {
          diff.detailIdx = rand.int(0, scene.details.length - 1);
          diff.newType = rand.choose(['crack', 'moss', 'symbol', 'stain']);
        } else {
          diff.type = 'add_detail';
        }
        break;
    }
    
    diffs.push(diff);
  }
  
  return diffs;
}

function drawScene(ctx, scene, activeDiffs) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  
  // Background
  ctx.fillStyle = scene.bgColor;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  
  // Floor
  const floorColor = darken(scene.bgColor, 0.1);
  ctx.fillStyle = floorColor;
  ctx.fillRect(0, CANVAS_H - 120, CANVAS_W, 120);
  
  // Floor tiles
  for (const tile of scene.floor) {
    ctx.fillStyle = tile.color;
    ctx.beginPath();
    ctx.arc(tile.x, tile.y, tile.size, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Walls
  const wallColor = lighten(scene.bgColor, 0.15);
  ctx.fillStyle = wallColor;
  for (const wall of scene.walls) {
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  }
  
  // Wall details
  for (const detail of scene.details) {
    drawDetail(ctx, detail);
  }
  
  // Artifacts
  for (let i = 0; i < scene.artifacts.length; i++) {
    const artifact = scene.artifacts[i];
    const diff = activeDiffs.find(d => d.artifactIdx === i);
    
    ctx.save();
    ctx.translate(artifact.x, artifact.y);
    
    if (diff) {
      switch (diff.type) {
        case 'remove_artifact':
          // Don't draw
          ctx.restore();
          continue;
        case 'change_color':
          artifact.colorShift = diff.newColorShift;
          break;
        case 'change_size':
          artifact.scale = diff.newScale;
          break;
        case 'change_rotation':
          artifact.rotation = diff.newRotation;
          break;
        case 'change_variant':
          artifact.variant = diff.newVariant;
          break;
        case 'move_artifact':
          ctx.translate(diff.dx, diff.dy);
          break;
      }
    }
    
    ctx.rotate(artifact.rotation);
    ctx.scale(artifact.scale, artifact.scale);
    artifact.draw(ctx, artifact.variant, scene.accent, artifact.colorShift);
    ctx.restore();
  }
  
  // Added details from diffs
  for (const diff of activeDiffs) {
    if (diff.type === 'add_detail' && diff.detail) {
      drawDetail(ctx, diff.detail);
    } else if (diff.type === 'change_detail' && diff.detailIdx !== undefined) {
      const detail = { ...scene.details[diff.detailIdx], type: diff.newType };
      drawDetail(ctx, detail);
    }
  }
  
  // Draw found markers on right canvas
  if (ctx === ctxR) {
    drawFoundMarkers();
  }
}

function drawDetail(ctx, detail) {
  ctx.save();
  ctx.translate(detail.x, detail.y);
  ctx.rotate(detail.rotation);
  
  const color = detail.type === 'moss' ? '#3a5a3a' :
                detail.type === 'crack' ? '#2a2a2a' :
                detail.type === 'symbol' ? '#5a4a3a' : '#2a2a3a';
  
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  
  switch (detail.type) {
    case 'crack':
      ctx.beginPath();
      ctx.moveTo(-detail.size, 0);
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(-detail.size + (i+1)*detail.size/2, rand.float(-detail.size/3, detail.size/3));
      }
      ctx.stroke();
      break;
    case 'moss':
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const r = detail.size * rand.float(0.3, 1);
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, detail.size * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'symbol':
      ctx.font = `${detail.size}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rand.choose(['†', '◈', '☥', '♁', '⛧']), 0, 0);
      break;
    case 'stain':
      ctx.beginPath();
      ctx.ellipse(0, 0, detail.size, detail.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
  ctx.restore();
}

function drawFoundMarkers() {
  // Markers are DOM elements, not canvas
}

function gameLoop(now) {
  if (!gameRunning) return;
  
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  
  if (timeLeft > 0) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      endLevel(false);
    }
    updateTimerDisplay();
  }
  
  if (hintCooldownTimer > 0) {
    hintCooldownTimer -= dt;
    if (hintCooldownTimer <= 0) {
      hintCooldownTimer = 0;
      hintBtn.disabled = false;
      hintCooldown.textContent = '';
    } else {
      hintCooldown.textContent = ` (${Math.ceil(hintCooldownTimer)}s)`;
    }
  }
  
  animationId = requestAnimationFrame(gameLoop);
}

function updateTimerDisplay() {
  const m = Math.floor(timeLeft / 60);
  const s = Math.floor(timeLeft % 60).toString().padStart(2, '0');
  timeDisplay.textContent = `${m}:${s}`;
  if (timeLeft < 15) {
    timeDisplay.classList.add('warning');
  } else {
    timeDisplay.classList.remove('warning');
  }
}

function updateScoreDisplay() {
  scoreDisplay.textContent = score;
}

function setupInput() {
  function handleClick(e, canvas) {
    if (!gameRunning) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    checkDifference(x * scaleX, y * scaleY);
  }
  
  canvasLeft.addEventListener('click', e => handleClick(e, canvasLeft));
  canvasRight.addEventListener('click', e => handleClick(e, canvasRight));
  
  canvasLeft.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      handleClick(e.touches[0], canvasLeft);
    }
  }, { passive: true });
  
  canvasRight.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      handleClick(e.touches[0], canvasRight);
    }
  }, { passive: true });
  
  hintBtn.addEventListener('click', useHint);
  nextLevelBtn.addEventListener('click', () => {
    if (level < MAX_LEVELS) startLevel(level + 1);
    else endGame();
  });
  restartBtn.addEventListener('click', () => startLevel(1));
  
  // Keyboard
  document.addEventListener('keydown', e => {
    if (e.key === 'h' || e.key === 'H') useHint();
    if (e.key === 'Enter' && levelComplete.classList.contains('visible')) {
      if (level < MAX_LEVELS) startLevel(level + 1);
      else endGame();
    }
    if (e.key === 'Enter' && gameOver.classList.contains('visible')) {
      startLevel(1);
    }
  });
}

function checkDifference(x, y) {
  for (let i = 0; i < differences.length; i++) {
    if (found[i]) continue;
    const diff = differences[i];
    let dx, dy, radius;
    
    if (diff.type === 'remove_artifact' || diff.type === 'change_color' || 
        diff.type === 'change_size' || diff.type === 'change_rotation' ||
        diff.type === 'change_variant' || diff.type === 'move_artifact') {
      const artifact = getArtifactAtDiff(diff);
      if (!artifact) continue;
      dx = x - artifact.x;
      dy = y - artifact.y;
      radius = diff.radius || 40;
    } else if (diff.type === 'add_detail' && diff.detail) {
      dx = x - diff.detail.x;
      dy = y - diff.detail.y;
      radius = diff.detail.size + 10;
    } else if ((diff.type === 'remove_detail' || diff.type === 'change_detail') && diff.detailIdx !== undefined) {
      const detail = getSceneDetails()[diff.detailIdx];
      if (!detail) continue;
      dx = x - detail.x;
      dy = y - detail.y;
      radius = detail.size + 10;
    } else {
      continue;
    }
    
    if (dx * dx + dy * dy <= radius * radius) {
      found[i] = true;
      foundDisplay.textContent = found.filter(f => f).length;
      showMarker(x, y);
      addScore(100 + Math.floor(timeLeft));
      checkLevelComplete();
      return;
    }
  }
  // Miss penalty
  addScore(-25);
}

function getArtifactAtDiff(diff) {
  // We need access to the base scene's artifacts
  // This is a simplification - in reality we'd store the base scene
  return null;
}

function getSceneDetails() {
  // Placeholder
  return [];
}

function showMarker(x, y) {
  const marker = document.createElement('div');
  marker.className = 'found-marker';
  marker.style.left = `${x}px`;
  marker.style.top = `${y}px`;
  marker.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12l2 2 4-4"/></svg>`;
  canvasRight.parentElement.appendChild(marker);
  setTimeout(() => marker.remove(), 2000);
}

function addScore(points) {
  score += points;
  if (score < 0) score = 0;
  updateScoreDisplay();
}

function checkLevelComplete() {
  if (found.every(f => f)) {
    endLevel(true);
  }
}

function endLevel(completed) {
  gameRunning = false;
  cancelAnimationFrame(animationId);
  
  const timeBonus = Math.floor(timeLeft * 10);
  const findBonus = found.length * 50;
  const levelScore = timeBonus + findBonus;
  totalScore += score + levelScore;
  totalFoundCount += found.length;
  totalTimeSpent += LEVEL_TIME - timeLeft;
  
  if (completed) {
    timeBonusEl.textContent = `+${timeBonus}`;
    findBonusEl.textContent = `+${findBonus}`;
    levelComplete.classList.add('visible');
  } else {
    endGame();
  }
}

function useHint() {
  if (hintCooldownTimer > 0 || hintsUsed >= HINTS_PER_LEVEL) return;
  
  const unfound = differences.map((d, i) => found[i] ? null : i).filter(i => i !== null);
  if (unfound.length === 0) return;
  
  const hintIdx = rand.choose(unfound);
  found[hintIdx] = true;
  foundDisplay.textContent = found.filter(f => f).length;
  
  // Flash the area
  const diff = differences[hintIdx];
  let x, y;
  if (diff.type === 'add_detail' && diff.detail) {
    x = diff.detail.x; y = diff.detail.y;
  } else if (diff.artifactIdx !== undefined) {
    // Approximate position
    x = 256; y = 300;
  }
  if (x && y) showMarker(x, y);
  
  hintsUsed++;
  hintCooldownTimer = HINT_COOLDOWN;
  hintBtn.disabled = true;
  addScore(-50);
  checkLevelComplete();
}

function endGame() {
  gameRunning = false;
  cancelAnimationFrame(animationId);
  
  finalScore.textContent = totalScore;
  const m = Math.floor(totalTimeSpent / 60);
  const s = Math.floor(totalTimeSpent % 60).toString().padStart(2, '0');
  totalTimeEl.textContent = `${m}:${s}`;
  totalFound.textContent = totalFoundCount;
  
  gameOver.classList.add('visible');
}

function runShot(name, seed) {
  rand = createRandom(seed);
  startLevel(1);
  // For screenshots, render immediately
  requestAnimationFrame(() => {
    window.__shotReady = true;
  });
}

// Drawing functions for artifacts
function drawVase(ctx, variant, accent, colorShift) {
  const h = 80;
  const w = 40;
  const hue = 30 + colorShift * 60;
  const sat = 40;
  const light = 45;
  ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  
  ctx.beginPath();
  if (variant === 0) {
    // Classic amphora
    ctx.moveTo(-w/2, h/2);
    ctx.quadraticCurveTo(-w/2, 0, -w/4, -h/3);
    ctx.quadraticCurveTo(0, -h/2, w/4, -h/3);
    ctx.quadraticCurveTo(w/2, 0, w/2, h/2);
    ctx.closePath();
    // Neck
    ctx.moveTo(-w/8, -h/3);
    ctx.lineTo(-w/8, -h/2);
    ctx.lineTo(w/8, -h/2);
    ctx.lineTo(w/8, -h/3);
  } else if (variant === 1) {
    // Wide belly
    ctx.ellipse(0, 0, w/2, h/2.5, 0, 0, Math.PI * 2);
    ctx.moveTo(-w/6, -h/2.5);
    ctx.lineTo(-w/6, -h/1.5);
    ctx.lineTo(w/6, -h/1.5);
    ctx.lineTo(w/6, -h/2.5);
  } else if (variant === 2) {
    // Tall slender
    ctx.moveTo(-w/3, h/2);
    ctx.quadraticCurveTo(-w/3, h/4, -w/4, -h/2);
    ctx.quadraticCurveTo(0, -h/2.2, w/4, -h/2);
    ctx.quadraticCurveTo(w/3, h/4, w/3, h/2);
    ctx.closePath();
  } else {
    // Double-handled
    ctx.moveTo(-w/2, h/2);
    ctx.quadraticCurveTo(-w/2, h/4, -w/3, -h/3);
    ctx.quadraticCurveTo(0, -h/2, w/3, -h/3);
    ctx.quadraticCurveTo(w/2, h/4, w/2, h/2);
    ctx.closePath();
    // Handles
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w/2, h/4);
    ctx.quadraticCurveTo(-w, 0, -w/2, -h/4);
    ctx.moveTo(w/2, h/4);
    ctx.quadraticCurveTo(w, 0, w/2, -h/4);
    ctx.stroke();
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
  }
  ctx.fill();
  ctx.stroke();
}

function drawStatue(ctx, variant, accent, colorShift) {
  const h = 90;
  const hue = 200 + colorShift * 60;
  ctx.fillStyle = `hsl(${hue}, 30%, 50%)`;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  
  ctx.save();
  ctx.scale(1, 1.2);
  
  if (variant === 0) {
    // Humanoid
    ctx.beginPath();
    ctx.ellipse(0, -h/2.5, 12, 14, 0, 0, Math.PI * 2); // head
    ctx.moveTo(-8, -h/3);
    ctx.lineTo(-20, -h/5); // left arm
    ctx.moveTo(8, -h/3);
    ctx.lineTo(20, -h/5); // right arm
    ctx.moveTo(-6, -h/5);
    ctx.lineTo(-10, h/4); // left leg
    ctx.moveTo(6, -h/5);
    ctx.lineTo(10, h/4); // right leg
    ctx.moveTo(-10, -h/5);
    ctx.lineTo(10, -h/5); // shoulders
    ctx.stroke();
    ctx.fillStyle = `hsl(${hue}, 30%, 50%)`;
    ctx.beginPath();
    ctx.ellipse(0, -h/2.5, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 1) {
    // Seated
    ctx.beginPath();
    ctx.ellipse(0, -h/2.5, 14, 16, 0, 0, Math.PI * 2);
    ctx.rect(-16, -h/4, 32, h/2.5);
    ctx.stroke();
    ctx.fillStyle = `hsl(${hue}, 30%, 50%)`;
    ctx.beginPath();
    ctx.ellipse(0, -h/2.5, 14, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Beast
    ctx.beginPath();
    ctx.ellipse(0, -h/3, 18, 20, 0, 0, Math.PI * 2); // body
    ctx.ellipse(-20, -h/2, 10, 12, 0, 0, Math.PI * 2); // head
    ctx.stroke();
    ctx.fillStyle = `hsl(${hue}, 30%, 50%)`;
    ctx.beginPath();
    ctx.ellipse(0, -h/3, 18, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(-20, -h/2, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawChest(ctx, variant, accent, colorShift) {
  const w = 60;
  const h = 40;
  const d = 30;
  const hue = 25 + colorShift * 60;
  ctx.fillStyle = `hsl(${hue}, 40%, 35%)`;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  
  // 3D chest
  ctx.beginPath();
  ctx.moveTo(-w/2, h/2);
  ctx.lineTo(-w/2 - d/2, h/2 - d/2);
  ctx.lineTo(w/2 - d/2, h/2 - d/2);
  ctx.lineTo(w/2, h/2);
  ctx.lineTo(w/2, -h/2);
  ctx.lineTo(w/2 - d/2, -h/2 - d/2);
  ctx.lineTo(-w/2 - d/2, -h/2 - d/2);
  ctx.lineTo(-w/2, -h/2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  
  // Lid
  if (variant === 0) {
    // Closed
    ctx.beginPath();
    ctx.moveTo(-w/2 - d/2, -h/2 - d/2);
    ctx.lineTo(-w/2, -h/2);
    ctx.lineTo(w/2, -h/2);
    ctx.lineTo(w/2 - d/2, -h/2 - d/2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (variant === 1) {
    // Open
    ctx.beginPath();
    ctx.moveTo(-w/2 - d/2, -h/2 - d/2);
    ctx.lineTo(-w/2 - d/2, -h/2 - d/2 - 20);
    ctx.lineTo(w/2 - d/2, -h/2 - d/2 - 20);
    ctx.lineTo(w/2 - d/2, -h/2 - d/2);
    ctx.stroke();
    // Inside
    ctx.fillStyle = `hsl(${hue}, 30%, 20%)`;
    ctx.fillRect(-w/2 + 4, -h/2 + 4, w - 8, h/2 - 4);
  } else {
    // With treasure visible
    ctx.beginPath();
    ctx.moveTo(-w/2 - d/2, -h/2 - d/2);
    ctx.lineTo(-w/2, -h/2);
    ctx.lineTo(w/2, -h/2);
    ctx.lineTo(w/2 - d/2, -h/2 - d/2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold glint
    ctx.fillStyle = '#ffd700';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(rand.float(-w/2+8, w/2-8), rand.float(-h/2+8, 0), rand.float(3, 8), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  
  // Lock/decoration
  ctx.fillStyle = accent;
  if (variant !== 1) {
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScroll(ctx, variant, accent, colorShift) {
  const w = 50;
  const h = 70;
  const hue = 45 + colorShift * 60;
  ctx.fillStyle = `hsl(${hue}, 50%, 75%)`;
  ctx.strokeStyle = `hsl(${hue}, 40%, 55%)`;
  ctx.lineWidth = 1.5;
  
  if (variant === 0) {
    // Rolled
    ctx.beginPath();
    ctx.ellipse(-w/2, 0, 8, h/2, 0, Math.PI/2, Math.PI*1.5);
    ctx.ellipse(w/2, 0, 8, h/2, 0, -Math.PI/2, Math.PI/2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ties
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w/2, -h/3);
    ctx.lineTo(-w/2 - 15, -h/3 - 10);
    ctx.moveTo(-w/2, h/3);
    ctx.lineTo(-w/2 - 15, h/3 + 10);
    ctx.stroke();
  } else {
    // Unrolled
    ctx.fillRect(-w/2, -h/2, w, h);
    ctx.strokeRect(-w/2, -h/2, w, h);
    // Text lines
    ctx.strokeStyle = `hsl(${hue}, 30%, 40%)`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const y = -h/2 + 10 + i * 8;
      ctx.beginPath();
      ctx.moveTo(-w/2 + 8, y);
      ctx.lineTo(w/2 - 8 - rand.float(0, 15), y);
      ctx.stroke();
    }
  }
}

function drawCrystal(ctx, variant, accent, colorShift) {
  const h = 60;
  const hue = 180 + colorShift * 80;
  const facets = variant === 0 ? 6 : variant === 1 ? 8 : 5;
  
  ctx.fillStyle = `hsla(${hue}, 60%, 60%, 0.7)`;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  
  ctx.beginPath();
  for (let i = 0; i < facets; i++) {
    const angle = (i / facets) * Math.PI * 2 - Math.PI / 2;
    const r = h/2 * (variant === 2 ? (i % 2 === 0 ? 1 : 0.6) : 1);
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r * 0.8;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  
  // Inner glow
  ctx.fillStyle = `hsla(${hue}, 80%, 80%, 0.3)`;
  ctx.beginPath();
  for (let i = 0; i < facets; i++) {
    const angle = (i / facets) * Math.PI * 2 - Math.PI / 2;
    const r = h/4;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r * 0.8;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawLantern(ctx, variant, accent, colorShift) {
  const w = 30;
  const h = 70;
  const hue = 40 + colorShift * 60;
  
  // Frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.fillStyle = `hsl(${hue}, 30%, 30%)`;
  
  ctx.beginPath();
  ctx.moveTo(-w/2, h/2);
  ctx.lineTo(-w/2, -h/2);
  ctx.lineTo(w/2, -h/2);
  ctx.lineTo(w/2, h/2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  
  // Glass panels
  ctx.fillStyle = variant === 0 ? `hsla(${hue}, 80%, 60%, 0.6)` : `hsla(${hue}, 40%, 80%, 0.5)`;
  ctx.fillRect(-w/2 + 4, -h/2 + 4, w - 8, h - 8);
  
  // Flame
  if (variant === 0) {
    ctx.fillStyle = '#ffaa00';
    ctx.beginPath();
    ctx.ellipse(0, -h/4, 8, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff6600';
    ctx.beginPath();
    ctx.ellipse(0, -h/4, 4, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Top/bottom caps
  ctx.fillStyle = `hsl(${hue}, 30%, 25%)`;
  ctx.fillRect(-w/2 - 4, -h/2 - 4, w + 8, 6);
  ctx.fillRect(-w/2 - 4, h/2 - 2, w + 8, 6);
}

function drawMask(ctx, variant, accent, colorShift) {
  const w = 50;
  const h = 50;
  const hue = 320 + colorShift * 60;
  ctx.fillStyle = `hsl(${hue}, 40%, 45%)`;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  
  ctx.beginPath();
  if (variant === 0) {
    // Human face
    ctx.ellipse(0, 0, w/2, h/2, 0, 0, Math.PI * 2);
    // Eyes
    ctx.moveTo(-12, -5);
    ctx.lineTo(-6, -5);
    ctx.moveTo(6, -5);
    ctx.lineTo(12, -5);
    // Mouth
    ctx.moveTo(-10, 10);
    ctx.quadraticCurveTo(0, 18, 10, 10);
  } else if (variant === 1) {
    // Beast face
    ctx.ellipse(0, 0, w/2, h/2, 0, 0, Math.PI * 2);
    // Eyes
    ctx.beginPath();
    ctx.ellipse(-14, -5, 6, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(14, -5, 6, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ff3300';
    ctx.fill();
    ctx.fillStyle = `hsl(${hue}, 40%, 45%)`;
    // Snout
    ctx.moveTo(-6, 5);
    ctx.lineTo(0, 18);
    ctx.lineTo(6, 5);
  } else {
    // Ritualistic
    ctx.ellipse(0, 0, w/2, h/2, 0, 0, Math.PI * 2);
    // Third eye
    ctx.beginPath();
    ctx.ellipse(0, -12, 5, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = `hsl(${hue}, 40%, 45%)`;
    // Decorative lines
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      ctx.moveTo(Math.cos(angle) * 15, Math.sin(angle) * 15);
      ctx.lineTo(Math.cos(angle) * 25, Math.sin(angle) * 25);
    }
  }
  ctx.stroke();
  ctx.fill();
}

function drawOrb(ctx, variant, accent, colorShift) {
  const r = 35;
  const hue = 260 + colorShift * 80;
  
  // Outer glow
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.5);
  grad.addColorStop(0, `hsla(${hue}, 60%, 60%, 0.4)`);
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
  ctx.fill();
  
  // Core
  ctx.fillStyle = `hsl(${hue}, 50%, 40%)`;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  
  // Inner pattern
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  const rings = variant === 0 ? 3 : 4;
  for (let i = 0; i < rings; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.3 + i * 0.2), 0, Math.PI * 2);
    ctx.stroke();
  }
  
  // Particles
  ctx.fillStyle = accent;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + performance.now() / 2000;
    const dist = r * 0.7;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function lighten(color, amount) {
  const hex = color.replace('#', '');
  const r = Math.min(255, Math.floor(parseInt(hex.substr(0, 2), 16) * (1 + amount)));
  const g = Math.min(255, Math.floor(parseInt(hex.substr(2, 2), 16) * (1 + amount)));
  const b = Math.min(255, Math.floor(parseInt(hex.substr(4, 2), 16) * (1 + amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function darken(color, amount) {
  const hex = color.replace('#', '');
  const r = Math.max(0, Math.floor(parseInt(hex.substr(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.floor(parseInt(hex.substr(2, 2), 16) * (1 - amount)));
  const b = Math.max(0, Math.floor(parseInt(hex.substr(4, 2), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

init();