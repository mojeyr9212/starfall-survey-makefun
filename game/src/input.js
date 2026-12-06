// STARFALL SURVEY — keyboard and mouse state.
// One small object the game polls each frame: which keys are held, where the
// mouse sits over the canvas, and which one-shot presses (start, scan,
// restart, pause, mute) happened since the last frame.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false,
  };

  const press = (code) => {
    if (!input.keys.has(code)) input.pressed.add(code);
    input.keys.add(code);
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    press(event.code);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => input.keys.clear());

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    input.mouseX = (event.clientX - rect.left) * scaleX;
    input.mouseY = (event.clientY - rect.top) * scaleY;
  };
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (event) => {
    toCanvas(event);
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  input.held = (...codes) => codes.some((code) => input.keys.has(code));
  input.justPressed = (...codes) => codes.some((code) => input.pressed.has(code));
  input.endFrame = () => {
    input.pressed.clear();
    input.clicked = false;
  };
  return input;
}
