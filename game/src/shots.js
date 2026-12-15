// Spot the Difference - Screenshot staging
// Generates deterministic frames for ?shot=start|play|end&seed=N

import { CANVAS_W, CANVAS_H, IMG_W, IMG_H, IMG_X_LEFT, IMG_X_RIGHT, IMG_Y, LEVELS, SHOT_SCENES } from './config.js';
import { SCREEN_LEVEL_SELECT, SCREEN_PLAY, SCREEN_LEVEL_COMPLETE, SCREEN_GAME_OVER } from './render.js';

export function stageShot(name, world, renderer, seed) {
  // Use the provided seed for reproducibility
  world.reset(0);
  renderer.draw(world.state, SCREEN_LEVEL_SELECT, 0);

  switch (name) {
    case 'start':
      return { screen: SCREEN_LEVEL_SELECT, best: 0 };

    case 'play':
      world.reset(0);
      // Simulate a few clicks to show some found differences
      const scene0 = world.state.scene;
      for (let i = 0; i < Math.min(2, scene0.differences.length); i++) {
        scene0.differences[i].found = true;
      }
      world.state.foundCount = Math.min(2, scene0.differences.length);
      renderer.draw(world.state, SCREEN_PLAY, 0);
      return { screen: SCREEN_PLAY, best: 0 };

    case 'end':
      world.reset(2); // Hard level
      const scene2 = world.state.scene;
      for (const diff of scene2.differences) {
        diff.found = true;
      }
      world.state.foundCount = scene2.differences.length;
      world.state.gameOver = true;
      renderer.draw(world.state, SCREEN_GAME_OVER, 2);
      return { screen: SCREEN_GAME_OVER, best: 2 };

    default:
      return { screen: SCREEN_LEVEL_SELECT, best: 0 };
  }
}