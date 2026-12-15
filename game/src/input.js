// Mouse, touch, and keyboard input for Spot the Difference.
// Click/tap on differences, keyboard for level select and restart.

export const ACTION_CLICK = 1;
export const ACTION_RESTART = 2;
export const ACTION_LEVEL_UP = 4;
export const ACTION_LEVEL_DOWN = 8;

export function createInput(canvas) {
  let clickX = 0;
  let clickY = 0;
  let hasClick = false;
  let actions = 0;

  function getCanvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    const clientX = event.clientX ?? event.touches?.[0]?.clientX ?? 0;
    const clientY = event.clientY ?? event.touches?.[0]?.clientY ?? 0;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.type !== 'touchstart') return;
    const pos = getCanvasPos(event);
    clickX = pos.x;
    clickY = pos.y;
    hasClick = true;
    event.preventDefault();
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && !event.repeat) actions |= ACTION_RESTART;
    else if (event.code === 'ArrowUp' && !event.repeat) actions |= ACTION_LEVEL_UP;
    else if (event.code === 'ArrowDown' && !event.repeat) actions |= ACTION_LEVEL_DOWN;
    else if (event.code === 'Digit1' && !event.repeat) actions |= (ACTION_LEVEL_UP | ACTION_LEVEL_DOWN); // hack for level 1
    else if (event.code === 'Digit2' && !event.repeat) actions |= ACTION_LEVEL_UP; // level 2
    else if (event.code === 'Digit3' && !event.repeat) actions |= (ACTION_LEVEL_UP | ACTION_LEVEL_UP); // level 3
    else return;
    event.preventDefault();
  });

  window.addEventListener('blur', () => {
    hasClick = false;
  });

  return {
    /** Returns {x, y} of the last click/tap, or null if none since last takeClick(). */
    takeClick() {
      if (!hasClick) return null;
      hasClick = false;
      return { x: clickX, y: clickY };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}