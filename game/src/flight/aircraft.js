// The Tern: a high-wing mail plane. Its numbers, its state, and how to put it somewhere.
import { cross, headingVector, normalize } from '../math/vec3.js';
import { runwayPoint } from '../world/airfields.js';

/** Airframe figures of the Tern Mk II, SI units. */
export const TERN = {
  mass: 1080,
  wingArea: 16.2,
  liftSlope: 5.1,
  liftAtZero: 0.28,
  stallAngle: 0.275,
  flapLift: 0.42,
  flapStallShift: -0.03,
  dragClean: 0.031,
  dragInduced: 0.052,
  dragFlaps: 0.03,
  staticThrust: 4100,
  propellerRunout: 98,
  rollRate: 1.9,
  gLimit: 4.6,
  neverExceed: 82,
  tankLitres: 120,
  gearDrop: 1.32,
  eye: [-0.24, 0.76, -0.5],
};

/** A fresh aircraft state: at rest at the origin, pointing north, tanks full. */
export function createAircraft() {
  return {
    spec: TERN,
    position: [0, 0, 0],
    velocity: [0, 0, 0],
    forward: [0, 0, -1],
    up: [0, 1, 0],
    right: [1, 0, 0],
    rollRate: 0, pitchRate: 0, yawRate: 0,
    throttle: 0, rpm: 0, flaps: 0, flapsSet: 0, brake: 0,
    fuel: TERN.tankLitres, hull: 100,
    onGround: true, airborneTime: 0, groundTime: 0,
    airspeed: 0, angleOfAttack: 0, sideslip: 0, loadFactor: 1, stalled: false, stallWarning: false, stallBias: 1,
    surfaces: { aileron: 0, elevator: 0, rudder: 0 },
    propellerAngle: 0, crashed: false, crashCause: '', engineDead: false,
  };
}

/** Rebuild the body axes from compass heading, pitch (nose up) and bank (right wing down). */
export function setAttitude(aircraft, heading, pitch, bank) {
  const flat = headingVector(heading);
  const forward = [flat[0] * Math.cos(pitch), Math.sin(pitch), flat[2] * Math.cos(pitch)];
  const levelRight = [Math.cos(heading), 0, Math.sin(heading)];
  const levelUp = cross(levelRight, forward);
  const c = Math.cos(bank), s = Math.sin(bank);
  aircraft.forward = forward;
  aircraft.right = [levelRight[0] * c - levelUp[0] * s, levelRight[1] * c - levelUp[1] * s, levelRight[2] * c - levelUp[2] * s];
  aircraft.up = [levelUp[0] * c + levelRight[0] * s, levelUp[1] * c + levelRight[1] * s, levelUp[2] * c + levelRight[2] * s];
}

/** Compass heading, pitch and bank of the aircraft, in radians. */
export function attitudeOf(aircraft) {
  const f = aircraft.forward;
  return {
    heading: (Math.atan2(f[0], -f[2]) + Math.PI * 2) % (Math.PI * 2),
    pitch: Math.asin(Math.max(-1, Math.min(1, f[1]))),
    bank: Math.atan2(-aircraft.right[1], aircraft.up[1]),
  };
}

/** Keep the three body axes unit length and square to each other after integrating rotation. */
export function squareAxes(aircraft) {
  aircraft.forward = normalize(aircraft.forward);
  aircraft.right = normalize(cross(aircraft.forward, aircraft.up));
  aircraft.up = cross(aircraft.right, aircraft.forward);
}

/** Park the aircraft at a runway threshold, lined up, engine idling. `reverse` uses the far end. */
export function placeOnRunway(aircraft, field, reverse = false) {
  const along = (field.length / 2 - 46) * (reverse ? 1 : -1);
  const p = runwayPoint(field, along, 0, aircraft.spec.gearDrop);
  aircraft.position = p;
  aircraft.velocity = [0, 0, 0];
  setAttitude(aircraft, field.heading + (reverse ? Math.PI : 0), 0, 0);
  aircraft.rollRate = aircraft.pitchRate = aircraft.yawRate = 0;
  aircraft.onGround = true;
  aircraft.throttle = 0;
}

/** Put the aircraft in the air at `position`, flying `heading` at `speed` metres per second. */
export function placeAirborne(aircraft, position, heading, speed, pitch = 0, bank = 0) {
  aircraft.position = [position[0], position[1], position[2]];
  setAttitude(aircraft, heading, pitch, bank);
  aircraft.velocity = [aircraft.forward[0] * speed, aircraft.forward[1] * speed, aircraft.forward[2] * speed];
  aircraft.rollRate = aircraft.pitchRate = aircraft.yawRate = 0;
  aircraft.onGround = false;
  aircraft.airborneTime = 5;
  aircraft.rpm = aircraft.throttle;
}
