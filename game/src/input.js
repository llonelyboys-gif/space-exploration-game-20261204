// input.js — keyboard + mouse state, shared by the space and surface modes.
// Keys are tracked by code so layouts do not matter; clicks are reported in
// canvas pixels and the game converts them to world coordinates itself.
export function createInput(canvas) {
  const keys = new Set();
  let mouse = { x: 0, y: 0, clicked: false, rightClicked: false };
  let clickQueue = [];
  let wheelDelta = 0;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }
  function onMouseDown(e) {
    onMouseMove(e);
    clickQueue.push({ x: mouse.x, y: mouse.y, button: e.button });
    if (e.button === 0) mouse.clicked = true;
    if (e.button === 2) mouse.rightClicked = true;
  }
  function onWheel(e) {
    e.preventDefault();
    wheelDelta += e.deltaY;
  }
  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    down(code) {
      return keys.has(code);
    },
    pressed(code) {
      // True once per physical press: consumed by the game loop each frame.
      if (keys.has(code)) {
        keys.delete(code);
        return true;
      }
      return false;
    },
    mouse() {
      return mouse;
    },
    takeClicks() {
      const out = clickQueue;
      clickQueue = [];
      mouse.clicked = false;
      mouse.rightClicked = false;
      return out;
    },
    takeWheel() {
      const d = wheelDelta;
      wheelDelta = 0;
      return d;
    },
    clearTransient() {
      clickQueue = [];
      mouse.clicked = false;
      mouse.rightClicked = false;
      wheelDelta = 0;
    },
  };
}
