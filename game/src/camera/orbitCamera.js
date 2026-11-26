// The orbit camera: circles a point of interest. It shows the Tern on the title screen and
// lingers on the landing or the wreck during the debrief.
import { DEG } from '../math/scalar.js';
import { cross, normalize } from '../math/vec3.js';

export function createOrbitCamera() {
  return { eye: [0, 0, 0], forward: [0, 0, -1], up: [0, 1, 0], right: [1, 0, 0], fieldOfView: 50 * DEG, near: 1 };
}

/** Place the camera on a circle around `target`: `angle` round it, `radius` out, `height` above. */
export function updateOrbitCamera(camera, target, angle, radius, height, terrain, lookAbove = 1, pan = 0) {
  const eye = [target[0] + Math.sin(angle) * radius, target[1] + height, target[2] + Math.cos(angle) * radius];
  eye[1] = Math.max(eye[1], Math.max(terrain.heightAt(eye[0], eye[2]), 0) + 2);
  camera.eye = eye;
  // `pan` turns the view aside so the subject sits off-centre, clear of a card on screen.
  const toward = normalize([target[0] - eye[0], target[1] + lookAbove - eye[1], target[2] - eye[2]]);
  const aside = normalize(cross(toward, [0, 1, 0]));
  camera.forward = normalize([toward[0] * Math.cos(pan) + aside[0] * Math.sin(pan), toward[1], toward[2] * Math.cos(pan) + aside[2] * Math.sin(pan)]);
  camera.right = normalize(cross(camera.forward, [0, 1, 0]));
  camera.up = cross(camera.right, camera.forward);
  return camera;
}
