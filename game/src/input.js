// Aurora Sheet — mouse, touch and keyboard input: aim, weight, turn and sweeping.
import { SHEET, powerToSpeed } from './config.js';
import { makeView } from './render.js';

export function createInput(canvas, state, hooks) {
  const input = { sweeping: false, pointerDown: false };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  function aimAt(event) {
    if (state.phase !== 'aim') return;
    const view = makeView(canvas);
    const p = canvasPoint(event);
    const w = view.world(p.x, p.y);
    const dx = Math.max(6, w.x - SHEET.hackX);
    const dy = w.y - SHEET.centreY;
    state.aim.angle = Math.max(-0.16, Math.min(0.16, Math.atan2(dy, dx)));
    hooks.onAim();
  }

  canvas.addEventListener('pointermove', (e) => { if (!input.pointerDown) aimAt(e); });
  canvas.addEventListener('pointerdown', (e) => {
    input.pointerDown = true;
    canvas.setPointerCapture(e.pointerId);
    if (state.phase === 'sliding') input.sweeping = true;
    else aimAt(e);
    hooks.onInteract();
  });
  canvas.addEventListener('pointerup', () => { input.pointerDown = false; input.sweeping = false; });
  canvas.addEventListener('pointercancel', () => { input.pointerDown = false; input.sweeping = false; });
  canvas.addEventListener('wheel', (e) => {
    if (state.phase !== 'aim') return;
    e.preventDefault();
    setPower(state, state.aim.power + (e.deltaY < 0 ? 1.6 : -1.6));
    hooks.onAim();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.repeat && e.code !== 'ArrowUp' && e.code !== 'ArrowDown') return;
    if (e.code === 'Space') { e.preventDefault(); hooks.onThrow(); }
    else if (e.code === 'KeyS') input.sweeping = true;
    else if (e.code === 'ArrowUp') { setPower(state, state.aim.power + 1.5); hooks.onAim(); }
    else if (e.code === 'ArrowDown') { setPower(state, state.aim.power - 1.5); hooks.onAim(); }
    else if (e.code === 'ArrowLeft') { state.aim.angle = Math.max(-0.16, state.aim.angle - 0.004); hooks.onAim(); }
    else if (e.code === 'ArrowRight') { state.aim.angle = Math.min(0.16, state.aim.angle + 0.004); hooks.onAim(); }
    else if (e.code === 'KeyQ') { hooks.onCurl(-1); }
    else if (e.code === 'KeyE') { hooks.onCurl(1); }
    else if (e.code === 'KeyN') hooks.onNext();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyS') input.sweeping = false;
  });
  return input;
}

export function setPower(state, power) {
  state.aim.power = Math.max(18, Math.min(100, power));
  state.aim.speed = powerToSpeed(state.aim.power);
}
export function setCurl(state, spin) {
  state.aim.spin = spin;
}
