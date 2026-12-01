// Glimmer Reef — keyboard and mouse state in canvas coordinates.
// One job: raw input, no game logic. The game reads keys, edges and clicks
// from here and decides what they mean itself.

export function createInput(canvas) {
  const keys = new Set();
  // A press stays visible for a short window (150ms), not just one frame:
  // a quick tap that lands between two frames on a slow machine still
  // reaches the game on the next frame, instead of being silently dropped.
  const justPressed = new Map(); // code -> performance.now() of the keydown
  const mouse = { x: canvas.width / 2, y: canvas.height / 2, down: false, clicked: false, button: 0 };

  const GAME_KEYS = [
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyB', 'KeyQ', 'KeyR', 'KeyM',
    'Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Enter',
  ];

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  }

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      keys.add(e.code);
      justPressed.set(e.code, performance.now());
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.button = e.button;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    keys,
    justPressed,
    mouse,
    pressed(code) {
      const t = justPressed.get(code);
      return t !== undefined && performance.now() - t < 150;
    },
    down(code) {
      return keys.has(code);
    },
    // Call once per frame, after the game has read this frame's input.
    // Presses older than the window are dropped here; fresh ones survive
    // into the next frame so a tap is never lost between frames.
    endFrame() {
      const now = performance.now();
      for (const [code, t] of justPressed) {
        if (now - t >= 150) justPressed.delete(code);
      }
      mouse.clicked = false;
    },
    // Normalised WASD / arrow movement vector, {x, y} in [-1, 1].
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
  };
}
