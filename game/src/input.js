// input.js — keyboard + mouse flight controls for Aurora Skies.
// Arrows / WASD-ish throttle, drag-to-steer mouse, one-key camera/pause/restart.
'use strict';
const SkyInput = (() => {
  const keys = new Set();
  let drag = null;           // {startX,startY,x,y} while the mouse steers
  let handlers = {};         // onStart, onRestart, onPause, onCamera, onMute

  function attach(canvas, callbacks) {
    handlers = callbacks || {};
    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
      if (event.repeat) return;
      keys.add(code);
      if (code === 'Enter' && handlers.onStart) handlers.onStart();
      if (code === 'KeyR' && handlers.onRestart) handlers.onRestart();
      if (code === 'KeyP' && handlers.onPause) handlers.onPause();
      if (code === 'KeyC' && handlers.onCamera) handlers.onCamera();
      if (code === 'KeyM' && handlers.onMute) handlers.onMute();
    });
    window.addEventListener('keyup', (event) => keys.delete(event.code));
    window.addEventListener('blur', () => { keys.clear(); drag = null; });
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      drag = { startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false };
      if (handlers.onPointer) handlers.onPointer();
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!drag) return;
      drag.x = event.clientX; drag.y = event.clientY;
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 7) drag.moved = true;
    });
    const release = (event) => {
      if (drag && !drag.moved && handlers.onTap) handlers.onTap(event.clientX, event.clientY);
      drag = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', () => { drag = null; });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      if (handlers.onWheel) handlers.onWheel(event.deltaY < 0 ? 0.06 : -0.06);
    }, { passive: false });
  }

  // Fold every device into one control sample for the flight model.
  function sampleControls() {
    let pitch = 0, roll = 0, rudder = 0, throttleDelta = 0;
    if (keys.has('ArrowUp') || keys.has('KeyI')) pitch -= 1;    // push: nose down
    if (keys.has('ArrowDown') || keys.has('KeyK')) pitch += 1;  // pull: nose up, like a real stick
    if (keys.has('ArrowLeft') || keys.has('KeyJ')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyL')) roll += 1;
    if (keys.has('KeyA')) rudder -= 1;
    if (keys.has('KeyD')) rudder += 1;
    if (keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 0.55;
    if (keys.has('KeyS') || keys.has('ControlLeft') || keys.has('ControlRight')) throttleDelta -= 0.55;
    if (drag && drag.moved) {
      roll += clamp((drag.x - drag.startX) / 150, -1, 1);
      pitch += clamp((drag.y - drag.startY) / 150, -1, 1);
    }
    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      rudder,
      throttleDelta,
      boost: keys.has('Space'),
    };
  }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function isDragging() { return Boolean(drag && drag.moved); }
  return { attach, sampleControls, isDragging };
})();
