// Keyboard and mouse, gathered into one small state object the world
// reads each frame. One-shot actions (pulse, chalk, pause, confirm)
// queue up as flags the world consumes, so a press is never lost
// between frames and never fires twice.
export function makeInput(canvas, view) {
  const held = new Set();
  const input = {
    moveX: 0, moveY: 0, sprint: false,
    pulseQueued: false, chalkQueued: false, confirmQueued: false,
    pauseQueued: false, muteQueued: false, restartQueued: false,
    click: null, // {x, y} in logical view coordinates
    anyKey: false,
  };

  const MOVE_KEYS = {
    arrowup: [0, -1], w: [0, -1],
    arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0],
    arrowright: [1, 0], d: [1, 0],
  };

  function refreshMove() {
    let x = 0, y = 0;
    for (const key of held) {
      const dir = MOVE_KEYS[key];
      if (dir) { x += dir[0]; y += dir[1]; }
    }
    const length = Math.hypot(x, y) || 1;
    input.moveX = x / length;
    input.moveY = y / length;
    input.sprint = held.has('shift');
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (MOVE_KEYS[key] || key === ' ') event.preventDefault();
    input.anyKey = true;
    if (event.repeat) return;
    held.add(key);
    if (key === ' ') input.pulseQueued = true;
    if (key === 'c') input.chalkQueued = true;
    if (key === 'enter') input.confirmQueued = true;
    if (key === 'p' || key === 'escape') input.pauseQueued = true;
    if (key === 'm') input.muteQueued = true;
    if (key === 'r') input.restartQueued = true;
    refreshMove();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.key.toLowerCase());
    refreshMove();
  });

  window.addEventListener('blur', () => {
    held.clear();
    refreshMove();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
    input.anyKey = true;
  });

  return input;
}
