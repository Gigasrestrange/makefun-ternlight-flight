// The chase camera: sits behind and above the Tern, eases after it, banks only a little with it
// and never dips under the ground, so the view follows the pilot without fighting them.
import { clamp, damp, DEG } from '../math/scalar.js';
import { cross, normalize } from '../math/vec3.js';

const TRAIL = 14.5;
const RISE = 4.0;

export function createChaseCamera() {
  return { eye: [0, 10, 0], forward: [0, 0, -1], up: [0, 1, 0], right: [1, 0, 0], fieldOfView: 62 * DEG, near: 1, offset: null, lean: [0, 1, 0] };
}

/** Where the camera wants to sit relative to the aircraft. */
function wantedOffset(aircraft) {
  const f = aircraft.forward, v = aircraft.velocity, speed = Math.hypot(v[0], v[1], v[2]);
  const blend = clamp((speed - 8) / 20, 0, 0.55);
  const trail = normalize([f[0] + (v[0] / (speed || 1) - f[0]) * blend, (f[1] + (v[1] / (speed || 1) - f[1]) * blend) * 0.7, f[2] + (v[2] / (speed || 1) - f[2]) * blend]);
  return [-trail[0] * TRAIL + aircraft.up[0] * 1.1, -trail[1] * TRAIL + RISE + aircraft.up[1] * 1.1, -trail[2] * TRAIL + aircraft.up[2] * 1.1];
}

/** Ease the camera toward its place behind the aircraft. `snap` jumps straight there. */
export function updateChaseCamera(camera, aircraft, terrain, dt, snap = false) {
  const wanted = wantedOffset(aircraft);
  if (snap || !camera.offset) {
    camera.offset = wanted;
    camera.lean = [aircraft.up[0] * 0.35, 1, aircraft.up[2] * 0.35];
  } else {
    for (let c = 0; c < 3; c += 1) camera.offset[c] = damp(camera.offset[c], wanted[c], 4.2, dt);
    camera.lean[0] = damp(camera.lean[0], aircraft.up[0] * 0.35, 3, dt);
    camera.lean[2] = damp(camera.lean[2], aircraft.up[2] * 0.35, 3, dt);
  }
  const p = aircraft.position, f = aircraft.forward;
  const eye = [p[0] + camera.offset[0], p[1] + camera.offset[1], p[2] + camera.offset[2]];
  eye[1] = Math.max(eye[1], Math.max(terrain.heightAt(eye[0], eye[2]), 0) + 2.2);
  const target = [p[0] + f[0] * 16, p[1] + f[1] * 16 + 2.6, p[2] + f[2] * 16];
  camera.eye = eye;
  camera.forward = normalize([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]]);
  camera.right = normalize(cross(camera.forward, normalize(camera.lean)));
  camera.up = cross(camera.right, camera.forward);
  camera.fieldOfView = (62 + clamp((aircraft.airspeed - 30) * 0.22, 0, 9)) * DEG;
  camera.near = 1;
  return camera;
}
