// Input: keyboard driving plus mouse clicks on the menu and results buttons.
// Arrow keys and WASD both drive; Space is the handbrake.

export function makeInput() {
  const state = { up: false, down: false, left: false, right: false, handbrake: false };
  const held = new Set();

  function press(code, on) {
    switch (code) {
      case 'ArrowUp': case 'KeyW': state.up = on; break;
      case 'ArrowDown': case 'KeyS': state.down = on; break;
      case 'ArrowLeft': case 'KeyA': state.left = on; break;
      case 'ArrowRight': case 'KeyD': state.right = on; break;
      case 'Space': state.handbrake = on; break;
      default: break;
    }
    if (on) held.add(code); else held.delete(code);
  }

  const listeners = [];
  function on(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    listeners.push([target, type, fn, options]);
  }

  on(window, 'keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    press(event.code, true);
    if (event.code === 'Enter') window.dispatchEvent(new CustomEvent('race:confirm'));
    if (event.code === 'KeyR') window.dispatchEvent(new CustomEvent('race:restart'));
    if (event.code === 'KeyM') window.dispatchEvent(new CustomEvent('race:mute'));
  });
  on(window, 'keyup', (event) => press(event.code, false));
  on(window, 'blur', () => {
    for (const code of [...held]) press(code, false);
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden) for (const code of [...held]) press(code, false);
  });

  return {
    state,
    destroy() {
      for (const [target, type, fn, options] of listeners) target.removeEventListener(type, fn, options);
    },
  };
}
