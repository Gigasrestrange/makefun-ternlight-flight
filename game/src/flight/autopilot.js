// A simple autopilot: flies the real flight model toward a point. It flies the demo on the title
// screen and holds the aircraft steady for a breath when a mission starts in the air.
import { clamp, wrapAngle } from '../math/scalar.js';
import { attitudeOf } from './aircraft.js';

/**
 * Controls that steer `aircraft` toward `target` ([x, y, z]) at `cruise` metres per second.
 * Returns the same shape the pilot's controls have.
 */
export function steerToward(aircraft, target, cruise = 48) {
  const attitude = attitudeOf(aircraft);
  const dx = target[0] - aircraft.position[0], dz = target[2] - aircraft.position[2];
  const range = Math.max(Math.hypot(dx, dz), 1);
  const turn = wrapAngle(Math.atan2(dx, -dz) - attitude.heading);
  const bankWanted = clamp(turn * 1.5, -0.7, 0.7);
  const roll = clamp((bankWanted - attitude.bank) * 2.4 - aircraft.rollRate * 0.6, -1, 1);
  const speed = Math.max(aircraft.airspeed, 10);
  const path = Math.asin(clamp(aircraft.velocity[1] / speed, -1, 1));
  const pathWanted = clamp((target[1] - aircraft.position[1]) / range, -0.16, 0.14);
  const pitch = clamp((pathWanted - path) * 5 - aircraft.pitchRate * 0.8 + (1 / Math.cos(attitude.bank) - 1) * 0.35, -0.6, 0.9);
  const throttle = clamp(0.62 + (cruise - speed) * 0.06 + pathWanted * 2, 0.15, 1);
  return { pitch, roll, yaw: 0, throttle, brake: 0 };
}

/** Controls that orbit a centre point at a radius and height: the title-screen patrol. */
export function orbit(aircraft, centre, radius, height, cruise = 46) {
  const dx = aircraft.position[0] - centre[0], dz = aircraft.position[2] - centre[2];
  const bearing = Math.atan2(dz, dx) + 0.5;
  return steerToward(aircraft, [centre[0] + Math.cos(bearing) * radius, height, centre[2] + Math.sin(bearing) * radius], cruise);
}
