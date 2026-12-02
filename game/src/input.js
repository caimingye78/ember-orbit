// Ember Orbit — keyboard and mouse, boiled down to one small state object.
// Held keys are read every frame; one-shot actions (dash, overdrive,
// pause, mute, restart) are flags the main loop consumes once.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    firing: false,
    aimX: 0,
    aimY: 0,
    dash: false, // consumed once per press
    overdrive: false, // consumed once per press
    pause: false, // consumed once per press
    mute: false, // consumed once per press
    restart: false, // consumed once per press (Space / click on title or game over)
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function attachInput(input, canvas) {
  const down = (e) => {
    if (e.code === 'Space') {
      input.firing = true;
      input.restart = true;
      e.preventDefault();
      return;
    }
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.dash = true;
    if (e.code === 'KeyE') input.overdrive = true;
    if (e.code === 'KeyP') input.pause = true;
    if (e.code === 'KeyM') input.mute = true;
  };
  const up = (e) => {
    if (e.code === 'Space') {
      input.firing = false;
      return;
    }
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  };
  const move = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.aimX = e.clientX - rect.left;
    input.aimY = e.clientY - rect.top;
  };
  const press = (e) => {
    input.firing = true;
    input.restart = true;
    move(e);
  };
  const release = () => {
    input.firing = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.firing = false;
  });
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', press);
  window.addEventListener('mouseup', release);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function consume(input, name) {
  const value = input[name];
  input[name] = false;
  return value;
}
