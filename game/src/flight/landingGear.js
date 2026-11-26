// Wheels on the world: touchdowns judged by sink rate, attitude and surface; rolling, braking and
// nose-wheel steering on the ground; and every way an arrival can turn into a crash.
import { clamp } from '../math/scalar.js';
import { dot } from '../math/vec3.js';
import { runwayCoordinates, runwayUnder } from '../world/airfields.js';
import { attitudeOf, setAttitude } from './aircraft.js';
import { GRAVITY } from './aerodynamics.js';
import { applyDamage, crash } from './damageModel.js';

/** Sink rates in metres per second: firm, damaging, and fatal. */
export const SINK_FIRM = 1.6;
export const SINK_HARD = 3.2;
export const SINK_FATAL = 6.8;

/** Judge the moment the wheels meet the surface. Pushes a touchdown or a crash event. */
function judgeTouchdown(aircraft, land, normal, events) {
  const attitude = attitudeOf(aircraft);
  const sink = -dot(aircraft.velocity, normal);
  const [x, , z] = aircraft.position;
  const field = runwayUnder(x, z, 3);
  const speed = Math.hypot(aircraft.velocity[0], aircraft.velocity[2]);
  if (land < 0) return crash(aircraft, speed > 45 ? 'Hit the sea at speed' : 'Ditched in the sea', events, 'water');
  if (normal[1] < 0.93 && !field) return crash(aircraft, 'Flew into the hillside', events);
  if (sink > SINK_FATAL) return crash(aircraft, `Hit the ground sinking at ${sink.toFixed(1)} m/s`, events);
  if (Math.abs(attitude.bank) > 0.4) return crash(aircraft, 'Caught a wingtip on touchdown', events);
  if (attitude.pitch < -0.17) return crash(aircraft, 'Went in nose first', events);
  aircraft.onGround = true;
  aircraft.groundTime = 0;
  const offset = field ? runwayCoordinates(field, x, z) : null;
  events.push({ type: 'touchdown', sink, speed, field, bank: attitude.bank, centreline: offset ? Math.abs(offset.across) : null, along: offset ? offset.along : null });
  if (sink > SINK_HARD) applyDamage(aircraft, (sink - SINK_HARD) * 24, `Hard landing at ${sink.toFixed(1)} m/s`, events);
  if (Math.abs(attitude.bank) > 0.22) applyDamage(aircraft, 16, 'Scraped a wingtip', events);
  if (!field && speed > 12) applyDamage(aircraft, 5, 'Rough field landing', events);
  return undefined;
}

/**
 * Keep the aircraft on or above the surface. Call after stepFlight each step with the same
 * controls ({ yaw, brake }). `world` is { terrain, scenery }.
 */
export function resolveGroundContact(aircraft, controls, world, dt, events) {
  const p = aircraft.position, v = aircraft.velocity;
  const land = world.terrain.heightAt(p[0], p[2]);
  const surface = Math.max(land, 0);
  const clearance = p[1] - aircraft.spec.gearDrop - surface;
  const stuck = aircraft.onGround && clearance < 0.3 && v[1] < 0.6;
  if (clearance > 0 && !stuck) {
    if (aircraft.onGround) {
      aircraft.onGround = false;
      aircraft.airborneTime = 0;
      events.push({ type: 'liftoff' });
    }
    aircraft.airborneTime += dt;
    return;
  }
  const normal = land < 0 ? [0, 1, 0] : world.terrain.normalAt(p[0], p[2]);
  if (!aircraft.onGround) {
    judgeTouchdown(aircraft, land, normal, events);
    if (aircraft.crashed) { p[1] = surface + (land < 0 ? 0.2 : 0.7); return; }
  } else if (land < 0) {
    crash(aircraft, 'Rolled into the sea', events, 'water');
    return;
  }

  p[1] = surface + aircraft.spec.gearDrop;
  const into = dot(v, normal);
  if (into < 0) for (let c = 0; c < 3; c += 1) v[c] -= normal[c] * into;

  // Tyres: roll freely along the heading, grip sideways, brake when asked.
  const attitude = attitudeOf(aircraft);
  const heading = attitude.heading + controls.yaw * 0.6 * clamp(Math.hypot(v[0], v[2]) / 6, 0, 1) / (1 + Math.hypot(v[0], v[2]) / 22) * dt;
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  let rolling = v[0] * fx + v[2] * fz;
  const sideways = (v[0] * -fz + v[2] * fx) * Math.exp(-9 * dt);
  const paved = !!runwayUnder(p[0], p[2], 60);
  const friction = GRAVITY * ((paved ? 0.016 : 0.07) + controls.brake * (paved ? 0.45 : 0.32)) * dt;
  rolling = rolling > 0 ? Math.max(0, rolling - friction) : Math.min(0, rolling + friction);
  if (Math.abs(rolling) < 0.25 && aircraft.throttle < 0.08) rolling = 0;
  v[0] = fx * rolling - fz * sideways;
  v[2] = fz * rolling + fx * sideways;
  v[1] = Math.max(v[1], -(normal[0] * v[0] + normal[2] * v[2]) / normal[1]);
  if (!paved && Math.abs(rolling) > 40) applyDamage(aircraft, 5 * dt, 'Shaken apart on rough ground', events);

  // Attitude: the nose wheel holds the nose up, the main gear levels the wings, the tail limits rotation.
  const slope = Math.atan(-(normal[0] * fx + normal[2] * fz) / normal[1]);
  const pitch = clamp(attitude.pitch, slope, slope + 0.2);
  if (attitude.pitch <= slope) aircraft.pitchRate = Math.max(aircraft.pitchRate, 0);
  if (attitude.pitch >= slope + 0.2) aircraft.pitchRate = Math.min(aircraft.pitchRate, 0);
  aircraft.rollRate *= Math.exp(-12 * dt);
  aircraft.yawRate *= Math.exp(-8 * dt);
  setAttitude(aircraft, heading, pitch, attitude.bank * Math.exp(-9 * dt));
  aircraft.groundTime += dt;
  aircraft.airborneTime = 0;
}
