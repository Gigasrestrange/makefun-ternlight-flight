// The flight behind the title screen: the autopilot flies a real Tern in a wide circle over
// Whistle Sound, under the mountains, while the camera drifts round it.
import { createAircraft, placeAirborne } from '../flight/aircraft.js';
import { stepFlight } from '../flight/aerodynamics.js';
import { orbit } from '../flight/autopilot.js';

const CENTRE = [1450, 0, -770];
const RADIUS = 1700;
const HEIGHT = 430;
/** Where on the circle the demo starts (radians, east is 0, south is a quarter turn). */
const START = 2.1;

export function createTitleDemo() {
  const aircraft = createAircraft();
  aircraft.throttle = 0.7;
  const position = [CENTRE[0] + Math.cos(START) * RADIUS, HEIGHT, CENTRE[2] + Math.sin(START) * RADIUS];
  // Fly the circle's tangent from the first frame, already in the gentle bank the turn needs.
  placeAirborne(aircraft, position, Math.atan2(-Math.sin(START), -Math.cos(START)), 46, 0.02, 0.12);
  return aircraft;
}

/** Fly the demo aircraft for `dt` seconds, keeping well clear of the high ground. */
export function stepTitleDemo(aircraft, dt, terrain) {
  const p = aircraft.position, f = aircraft.forward;
  const ahead = terrain.heightAt(p[0] + f[0] * 600, p[2] + f[2] * 600);
  const height = Math.max(HEIGHT, ahead + 230, terrain.heightAt(p[0], p[2]) + 200);
  const steps = Math.max(1, Math.ceil(dt * 120)), step = dt / steps;
  for (let n = 0; n < steps; n += 1) stepFlight(aircraft, orbit(aircraft, CENTRE, RADIUS, height), step);
  aircraft.fuel = aircraft.spec.tankLitres;
}
