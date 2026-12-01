// GREYMAW v4b "THE PACK HUNTS IN 3D" — input.js
// Keyboard state for the live game. WASD moves Ash, E gathers, F feeds
// the fire, Q blows the horn, Space throws the spear, F/B answer the
// keypress choice. No pointer input is needed for the loop to read.
export function createInput() {
  const keys = new Set();
  const pressed = new Set();
  function onDown(e) {
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }
  function onUp(e) {
    keys.delete(e.code);
  }
  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  return {
    down(code) { return keys.has(code); },
    // True once for the frame the key was pressed, then cleared.
    hit(code) { return pressed.has(code); },
    clearHits() { pressed.clear(); },
  };
}
