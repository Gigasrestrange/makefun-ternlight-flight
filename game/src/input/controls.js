// Keyboard and mouse: turns keys held and a mouse yoke into smooth stick, rudder and throttle
// values for the flight model, and queues one-shot commands (camera, flaps, drop, pause...).
import { clamp } from '../math/scalar.js';

/** One-shot commands by key code. */
const COMMANDS = {
  KeyC: 'camera', KeyM: 'mute', KeyP: 'pause', KeyR: 'restart', KeyF: 'flaps', KeyH: 'help', Space: 'drop',
  Enter: 'confirm', NumpadEnter: 'confirm', Escape: 'back', Digit1: 'pick1', Digit2: 'pick2', Digit3: 'pick3',
  ArrowLeft: 'previous', ArrowRight: 'next', KeyA: 'previous', KeyD: 'next', KeyX: 'fullThrottle',
};

/** Listen on the window and the game canvas. `onFirstInput` fires once, at the first key or click. */
export function createControls(canvas, onFirstInput) {
  const controls = {
    pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flapsSet: 0,
    held: new Set(), commands: [], mouseYoke: false, stick: [0, 0], woke: false,
  };
  const wake = () => {
    if (controls.woke) return;
    controls.woke = true;
    onFirstInput();
  };
  globalThis.addEventListener('keydown', (event) => {
    wake();
    if (event.code.startsWith('Arrow') || event.code === 'Space' || event.code === 'PageUp' || event.code === 'PageDown') event.preventDefault();
    if (!event.repeat && COMMANDS[event.code]) controls.commands.push(COMMANDS[event.code]);
    controls.held.add(event.code);
  });
  globalThis.addEventListener('keyup', (event) => controls.held.delete(event.code));
  globalThis.addEventListener('blur', () => controls.held.clear());
  canvas.addEventListener('mousedown', (event) => {
    wake();
    if (event.button === 0) controls.commands.push('click');
    if (event.button === 2) controls.stick = [0, 0];
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  globalThis.addEventListener('mousemove', (event) => {
    if (!controls.mouseYoke) return;
    controls.stick[0] = clamp(controls.stick[0] + event.movementX / 260, -1, 1);
    controls.stick[1] = clamp(controls.stick[1] + event.movementY / 260, -1, 1);
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    controls.throttle = clamp(controls.throttle - Math.sign(event.deltaY) * 0.05, 0, 1);
  }, { passive: false });
  document.addEventListener('pointerlockchange', () => {
    controls.mouseYoke = document.pointerLockElement === canvas;
    if (!controls.mouseYoke) controls.stick = [0, 0];
  });
  return controls;
}

/** Turn the mouse yoke on or off; with it on, the mouse moves the stick and Esc releases it. */
export function toggleMouseYoke(controls, canvas) {
  if (controls.mouseYoke) document.exitPointerLock();
  else if (canvas.requestPointerLock) Promise.resolve(canvas.requestPointerLock()).catch(() => {});
}

/** Take and clear the queued one-shot commands. */
export function takeCommands(controls) {
  const commands = controls.commands;
  controls.commands = [];
  return commands;
}

function ease(value, target, dt, rate) {
  const step = rate * dt;
  return Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;
}

/** Read the keys held this frame into the control values. */
export function readControls(controls, dt) {
  const held = (...codes) => codes.some((code) => controls.held.has(code));
  const pull = (held('ArrowDown', 'KeyS') ? 1 : 0) - (held('ArrowUp', 'KeyW') ? 1 : 0);
  const bank = (held('ArrowRight', 'KeyD') ? 1 : 0) - (held('ArrowLeft', 'KeyA') ? 1 : 0);
  const rudder = (held('KeyE') ? 1 : 0) - (held('KeyQ') ? 1 : 0);
  controls.keyPitch = ease(controls.keyPitch || 0, pull, dt, pull ? 3.2 : 5);
  controls.keyRoll = ease(controls.keyRoll || 0, bank, dt, bank ? 4 : 6);
  controls.yaw = ease(controls.yaw, rudder, dt, rudder ? 3.5 : 5);
  controls.pitch = clamp(controls.keyPitch + controls.stick[1], -1, 1);
  controls.roll = clamp(controls.keyRoll + controls.stick[0], -1, 1);
  // Ctrl is left alone on purpose: Ctrl+W with the stick pushed forward would close the tab.
  const lever = (held('ShiftLeft', 'ShiftRight', 'Equal', 'NumpadAdd', 'PageUp') ? 1 : 0) - (held('KeyZ', 'Minus', 'NumpadSubtract', 'PageDown') ? 1 : 0);
  controls.throttle = clamp(controls.throttle + lever * 0.55 * dt, 0, 1);
  controls.brake = held('KeyB') ? 1 : 0;
  return controls;
}
