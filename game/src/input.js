// Input: keyboard (WASD/arrows to thrust and turn, E to scan, P pause, R restart,
// Space to confirm) and mouse (hold to steer toward the cursor, click to scan).
// The game never reads the pointer position from a click alone — it steers live.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  const mouse = { x: 0, y: 0, down: false, clicked: false };

  function press(action) {
    actions.bits |= action;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') press(ACTION_CONFIRM);
    if (event.key.toLowerCase() === 'p' || event.key === 'Escape') press(ACTION_PAUSE);
    if (event.key.toLowerCase() === 'r') press(ACTION_RESTART);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function key(...names) {
    return names.some((name) => keys.has(name));
  }

  return {
    /** -1/0/1 turn for this frame: keys, or steering toward the held mouse. */
    steer(ship, shipScreenX, shipScreenY) {
      let turn = 0;
      if (key('a', 'arrowleft')) turn -= 1;
      if (key('d', 'arrowright')) turn += 1;
      if (mouse.down && turn === 0) {
        // Steer toward the cursor: the ship turns to face where the mouse is.
        const dx = mouse.x - shipScreenX;
        const dy = mouse.y - shipScreenY;
        if (Math.hypot(dx, dy) > 24) {
          const want = Math.atan2(dy, dx);
          let diff = want - ship.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
        }
      }
      return turn;
    },
    /** True while the thrust keys are held, or the mouse is held to fly. */
    thrust() {
      return key('w', 'arrowup') || mouse.down;
    },
    /** True while the brake key is held. */
    brake() {
      return key('s', 'arrowdown');
    },
    /** True while the scan key is held, or a click just landed. */
    scan() {
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return key('e') || clicked;
    },
    /** Consume and return the queued one-shot actions. */
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
  };
}
