// The cockpit camera: the pilot's eye in the left seat, looking over the cowl through the
// propeller, with the head settling a little under g and in a stall's buffet.
import { damp, DEG } from '../math/scalar.js';
import { cross, normalize } from '../math/vec3.js';

export function createCockpitCamera() {
  return { eye: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], right: [1, 0, 0], fieldOfView: 72 * DEG, near: 0.3, bodyNear: 1.33, sag: 0 };
}

export function updateCockpitCamera(camera, aircraft, dt, time) {
  const seat = aircraft.spec.eye, r = aircraft.right, u = aircraft.up, f = aircraft.forward, p = aircraft.position;
  camera.sag = damp(camera.sag, Math.max(-0.05, Math.min(0.09, (aircraft.loadFactor - 1) * 0.03)), 6, dt);
  const buffet = aircraft.stalled ? Math.sin(time * 47) * 0.018 : aircraft.onGround ? Math.sin(time * 31) * Math.min(aircraft.airspeed, 40) * 0.0004 : 0;
  const height = seat[1] - camera.sag + buffet;
  camera.eye = [p[0] + r[0] * seat[0] + u[0] * height - f[0] * seat[2], p[1] + r[1] * seat[0] + u[1] * height - f[1] * seat[2], p[2] + r[2] * seat[0] + u[2] * height - f[2] * seat[2]];
  // Look a few degrees below the nose line so the runway shows over the glare shield.
  const tilt = -5 * DEG;
  camera.forward = normalize([f[0] * Math.cos(tilt) + u[0] * Math.sin(tilt), f[1] * Math.cos(tilt) + u[1] * Math.sin(tilt), f[2] * Math.cos(tilt) + u[2] * Math.sin(tilt)]);
  camera.right = r.slice();
  camera.up = cross(camera.right, camera.forward);
  return camera;
}
