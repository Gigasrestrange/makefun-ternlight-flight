// Hull damage: what hurts the airframe, what a hurt airframe loses, and what ends the flight.
import { airfieldLevelling, AIRFIELDS } from '../world/airfields.js';
import { attitudeOf, setAttitude } from './aircraft.js';

/** Take `amount` off the hull (0 to 100). Returns true when that destroys the aircraft. */
export function applyDamage(aircraft, amount, cause, events) {
  if (aircraft.crashed || amount <= 0) return false;
  aircraft.hull = Math.max(0, aircraft.hull - amount);
  events.push({ type: 'damage', amount, cause });
  if (aircraft.hull <= 0) {
    crash(aircraft, cause, events);
    return true;
  }
  return false;
}

/** End the flight: the aircraft stops where it is and the cause is kept for the debrief. */
export function crash(aircraft, cause, events, surface = 'ground') {
  if (aircraft.crashed) return;
  aircraft.crashed = true;
  aircraft.crashCause = cause;
  aircraft.hull = 0;
  aircraft.impactSpeed = Math.hypot(aircraft.velocity[0], aircraft.velocity[1], aircraft.velocity[2]);
  aircraft.velocity = [0, 0, 0];
  aircraft.throttle = 0;
  aircraft.airspeed = 0;
  aircraft.loadFactor = 1;
  aircraft.stalled = aircraft.stallWarning = false;
  // The wreck lies where it struck: nose dug in, one wing down.
  const attitude = attitudeOf(aircraft);
  setAttitude(aircraft, attitude.heading, surface === 'water' ? -0.12 : -0.3, attitude.bank < 0 ? -0.45 : 0.45);
  events.push({ type: 'crash', cause, surface });
}

/** Share of engine thrust a damaged airframe still delivers. */
export function engineHealth(aircraft) {
  if (aircraft.engineDead) return 0;
  return aircraft.hull >= 40 ? 1 : 0.5 + (aircraft.hull / 40) * 0.5;
}

/** Extra drag coefficient from torn fabric and bent struts. */
export function damageDrag(aircraft) {
  return (100 - aircraft.hull) * 0.00022;
}

/** Wear from flying past the red line or pulling past the g limit. */
export function structuralStress(aircraft, dt, events) {
  const over = aircraft.airspeed - aircraft.spec.neverExceed;
  if (over > 0) applyDamage(aircraft, (4 + over * 1.6) * dt, 'Airframe flutter past the red line', events);
  const g = Math.abs(aircraft.loadFactor) - aircraft.spec.gLimit - 0.4;
  if (g > 0) applyDamage(aircraft, g * 30 * dt, 'Overstressed the wings', events);
}

/** Strike treetops, roofs and towers when flying below them. A tall tower ends the flight. */
export function obstacleStrike(aircraft, world, dt, events) {
  const [x, y, z] = aircraft.position;
  const top = world.scenery.obstacleAt(x, z);
  if (top <= 0 || aircraft.crashed) return;
  const above = y - aircraft.spec.gearDrop - Math.max(world.terrain.heightAt(x, z), 0);
  if (above > top * 0.8) return;
  if (AIRFIELDS.some((field) => airfieldLevelling(field, x, z) > 0.9) && top < 15) return;
  aircraft.strikeCooldown = (aircraft.strikeCooldown || 0) - dt;
  if (aircraft.strikeCooldown > 0) return;
  aircraft.strikeCooldown = 0.45;
  if (top >= 20 && aircraft.airspeed > 15) {
    crash(aircraft, 'Flew into a tower', events);
    return;
  }
  const speed = aircraft.airspeed;
  if (speed < 6) return;
  for (let c = 0; c < 3; c += 1) aircraft.velocity[c] *= 0.86;
  applyDamage(aircraft, 14 + speed * 0.45, top > 11.5 ? 'Clipped the treetops' : 'Struck a rooftop', events);
}
