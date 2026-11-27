// The chase camera: sits behind and above the Tern and eases after it. In a turn it swings to the
// inside and banks a little, so the pilot sees the wing's top and where the turn is going; it
// never dips under the ground and never rolls far enough to fight the pilot.
import { clamp, damp, DEG } from '../math/scalar.js';
import { cross, normalize } from '../math/vec3.js';

const TRAIL = 14.5, RISE = 3.6, SWING = 7, LEAN = 0.4;

export function createChaseCamera() {
  return { eye: [0, 10, 0], forward: [0, 0, -1], up: [0, 1, 0], right: [1, 0, 0], fieldOfView: 62 * DEG, near: 1, offset: null, lean: [0, 1, 0] };
}

// Where the camera wants to sit relative to the aircraft: behind its path, and to the low-wing side.
function wantedOffset(aircraft) {
  const f = aircraft.forward, u = aircraft.up, v = aircraft.velocity, speed = Math.hypot(v[0], v[1], v[2]) || 1;
  const blend = clamp((speed - 8) / 20, 0, 0.55);
  const trail = normalize([f[0] + (v[0] / speed - f[0]) * blend, (f[1] + (v[1] / speed - f[1]) * blend) * 0.7, f[2] + (v[2] / speed - f[2]) * blend]);
  // In a climb the camera rises with the nose so the aircraft stays clear of the gauges.
  return [-trail[0] * TRAIL + u[0] * SWING, -trail[1] * TRAIL + RISE + u[1] * 1.4 + Math.max(f[1], 0) * 9, -trail[2] * TRAIL + u[2] * SWING];
}

// Ease the camera toward its place behind the aircraft. `snap` jumps straight there.
export function updateChaseCamera(camera, aircraft, terrain, dt, snap = false) {
  const wanted = wantedOffset(aircraft), u = aircraft.up, p = aircraft.position, f = aircraft.forward;
  if (snap || !camera.offset) {
    camera.offset = wanted;
    camera.lean = [u[0] * LEAN, 1, u[2] * LEAN];
  }
  for (let c = 0; c < 3; c += 1) camera.offset[c] = damp(camera.offset[c], wanted[c], 3.4, dt);
  camera.lean[0] = damp(camera.lean[0], u[0] * LEAN, 3, dt);
  camera.lean[2] = damp(camera.lean[2], u[2] * LEAN, 3, dt);
  const eye = [p[0] + camera.offset[0], p[1] + camera.offset[1], p[2] + camera.offset[2]];
  eye[1] = Math.max(eye[1], Math.max(terrain.heightAt(eye[0], eye[2]), 0) + 2.2);
  camera.eye = eye;
  camera.forward = normalize([p[0] + f[0] * 18 - eye[0], p[1] + f[1] * 18 - 0.6 - eye[1], p[2] + f[2] * 18 - eye[2]]);
  camera.right = normalize(cross(camera.forward, normalize(camera.lean)));
  camera.up = cross(camera.right, camera.forward);
  // The view widens with speed.
  camera.fieldOfView = (60 + clamp((aircraft.airspeed - 30) * 0.3, 0, 12)) * DEG;
  return camera;
}
