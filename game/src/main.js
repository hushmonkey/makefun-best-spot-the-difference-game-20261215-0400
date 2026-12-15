// Spot the Difference - Main entry point
// Initializes canvas, hooks input/world/renderer, runs game loop.

import { CANVAS_W, CANVAS_H, PALETTE, BEST_KEY, SHOT_SCENES } from './config.js';
import { createInput, ACTION_RESTART, ACTION_LEVEL_UP, ACTION_LEVEL_DOWN } from './input.js';
import { createWorld } from './world.js';
import { createRenderer, SCREEN_LEVEL_SELECT, SCREEN_PLAY, SCREEN_LEVEL_COMPLETE, SCREEN_GAME_OVER } from './render.js';
import { stageShot } from './shots.js';

// Screenshot mode: ?shot=start|play|end&seed=N
const params = new URLSearchParams(window.location.search);
const SHOT_MODE = params.get('shot');
const SEED_PARAM = params.get('seed');
const SEED = SEED_PARAM ? parseInt(SEED_PARAM, 10) : 0xC0FFEE;

if (SHOT_MODE && SHOT_SCENES.includes(SHOT_MODE)) {
  // Hide UI chrome for clean screenshots
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
}

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const input = createInput(canvas);
const world = createWorld(randomFromSeed(SEED));
const renderer = createRenderer(canvas);

let screen = SHOT_MODE ? SCREEN_PLAY : SCREEN_LEVEL_SELECT;
let bestLevel = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
let lastTime = performance.now();

function randomFromSeed(seed) {
  let a = seed | 0;
  return function() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Screenshot staging
if (SHOT_MODE) {
  const shot = stageShot(SHOT_MODE, world, renderer, SEED);
  screen = shot.screen;
  bestLevel = shot.best;
  // Render one frame and exit (screenshot will be taken by makefun tool)
  requestAnimationFrame(() => {
    renderer.draw(world.state, screen, bestLevel);
  });
}

// Game loop
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  world.updatePulse(dt);

  // Handle input
  const click = input.takeClick();
  const actions = input.takeActions();

  if (actions & ACTION_RESTART) {
    world.reset(bestLevel);
    screen = SCREEN_PLAY;
  }

  if (actions & ACTION_LEVEL_UP) {
    screen = SCREEN_LEVEL_SELECT;
  }
  if (actions & ACTION_LEVEL_DOWN) {
    screen = SCREEN_LEVEL_SELECT;
  }

  if (click) {
    switch (screen) {
      case SCREEN_LEVEL_SELECT:
        // Check if a level card was clicked
        const cardW = 280;
        const gap = 40;
        const startX = (CANVAS_W - (cardW * 3 + gap * 2)) / 2;
        const cardY = 280;
        const cardH = 180;
        for (let i = 0; i < 3; i++) {
          const x = startX + i * (cardW + gap);
          if (i <= bestLevel &&
              click.x >= x && click.x <= x + cardW &&
              click.y >= cardY && click.y <= cardY + cardH) {
            world.reset(i);
            screen = SCREEN_PLAY;
            break;
          }
        }
        break;

      case SCREEN_PLAY:
        const result = world.checkClick(click.x, click.y);
        if (result.event & 2) { // EVENT_LEVEL_COMPLETE
          if (world.state.level > bestLevel) {
            bestLevel = world.state.level;
            localStorage.setItem(BEST_KEY, String(bestLevel));
          }
          screen = SCREEN_LEVEL_COMPLETE;
        }
        break;

      case SCREEN_LEVEL_COMPLETE:
        if (world.state.level < 2) {
          const hasNext = world.nextLevel();
          if (hasNext) screen = SCREEN_PLAY;
          else screen = SCREEN_GAME_OVER;
        } else {
          screen = SCREEN_GAME_OVER;
        }
        break;

      case SCREEN_GAME_OVER:
        // Click restarts
        world.reset(bestLevel);
        screen = SCREEN_PLAY;
        break;
    }
  }

  renderer.draw(world.state, screen, bestLevel);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);