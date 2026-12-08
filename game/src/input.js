// Keyboard and mouse state. Edge events (presses) are consumed once with take().
const KEYMAP = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
  shoot: ['Space', 'KeyJ'], pass: ['KeyK'], sprint: ['ShiftLeft', 'ShiftRight'],
};
const SPRINT_HOLD_FOR_K = 0.18; // holding K longer than this turns it into a sprint
const BLOCKED = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

export function createInput(canvas) {
  const down = new Set();
  const edges = new Set();
  const mouse = { x: 640, y: 360, lastMove: -99, buttons: 0 };
  let kHeld = 0;
  let clock = 0;

  const any = (name) => KEYMAP[name].some((c) => down.has(c));
  const api = {
    mouse,
    held(name) {
      if (name === 'shoot') return any('shoot') || (mouse.buttons & 1) !== 0;
      if (name === 'sprint') return any('sprint') || kHeld > SPRINT_HOLD_FOR_K;
      return any(name);
    },
    take(name) { const had = edges.has(name); edges.delete(name); return had; },
    clearEdges() { edges.clear(); },
    mouseActive() { return clock - mouse.lastMove < 2.5; },
    update(dt) {
      clock += dt;
      kHeld = any('pass') ? kHeld + dt : 0;
    },
  };

  addEventListener('keydown', (e) => {
    if (BLOCKED.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (KEYMAP.shoot.includes(e.code)) edges.add('shootPress');
    if (KEYMAP.pass.includes(e.code)) edges.add('pass');
    if (e.code === 'Enter' || e.code === 'Space') edges.add('start');
    if (e.code === 'KeyP' || e.code === 'Escape') edges.add('pause');
    if (e.code === 'KeyM') edges.add('mute');
  });
  addEventListener('keyup', (e) => {
    down.delete(e.code);
    if (KEYMAP.shoot.includes(e.code)) edges.add('shootRelease');
  });
  addEventListener('blur', () => { down.clear(); mouse.buttons = 0; });

  const place = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  };
  canvas.addEventListener('mousemove', (e) => { place(e); mouse.lastMove = clock; });
  canvas.addEventListener('mousedown', (e) => {
    place(e); mouse.lastMove = clock; mouse.buttons |= 1 << e.button;
    if (e.button === 0) { edges.add('shootPress'); edges.add('start'); }
    if (e.button === 2) edges.add('pass');
  });
  addEventListener('mouseup', (e) => {
    if (e.button === 0 && (mouse.buttons & 1)) edges.add('shootRelease');
    mouse.buttons &= ~(1 << e.button);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return api;
}

/** Stand-in input for scripted/automatic play: nothing pressed, ever. */
export const NO_INPUT = {
  mouse: { x: 0, y: 0, lastMove: -99, buttons: 0 },
  held: () => false, take: () => false, clearEdges() {}, mouseActive: () => false, update() {},
};
