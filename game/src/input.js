// Emberwild — keyboard and mouse input. Keys move, Space (or mouse held) works the
// axe, E eats, 1 and 2 build, P pauses, M mutes. Clicks also start and restart.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_FIRE = 8;
export const ACTION_BUILD_WALL = 16;
export const ACTION_MUTE = 32;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let queued = 0;
  let mouseDown = false;

  function onKeyDown(event) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') queued |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
    if (event.code === 'KeyE') queued |= ACTION_EAT;
    if (event.code === 'Digit1') queued |= ACTION_BUILD_FIRE;
    if (event.code === 'Digit2') queued |= ACTION_BUILD_WALL;
    if (event.code === 'KeyM') queued |= ACTION_MUTE;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseDown(event) {
    event.preventDefault();
    mouseDown = true;
    queued |= ACTION_CONFIRM;
  }

  function onMouseUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let mx = 0;
    let my = 0;
    for (const code of keys) {
      const d = MOVE_KEYS[code];
      if (d) { mx += d[0]; my += d[1]; }
    }
    return { mx, my };
  }

  function interactHeld() {
    return keys.has('Space') || mouseDown;
  }

  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  return { direction, interactHeld, takeActions };
}
