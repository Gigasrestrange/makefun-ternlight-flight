// The flight model: lift, drag, thrust and weight on the Tern, and the pitch, roll and yaw its
// controls and its own stability give it. Stalls break the lift curve; speed feeds every control.
import { clamp } from '../math/scalar.js';
import { cross, dot, normalize } from '../math/vec3.js';
import { squareAxes } from './aircraft.js';
import { burnFuel } from './fuelSystem.js';
import { damageDrag, engineHealth } from './damageModel.js';

export const GRAVITY = 9.81;
const AIR_DENSITY = 1.225;
/** Speed at which the controls have their full, reference authority. */
const REFERENCE_SPEED = 45;

/** Lift coefficient at an angle of attack: a straight line that breaks into a stall. */
export function liftCoefficient(spec, alpha, flaps) {
  const stall = stallAngle(spec, flaps);
  const base = spec.liftAtZero + flaps * spec.flapLift;
  if (alpha > stall) {
    const peak = base + spec.liftSlope * stall;
    const t = clamp((alpha - stall) / 0.1, 0, 1);
    return peak + (Math.sin(2 * alpha) - peak) * t;
  }
  if (alpha < -0.2) {
    const t = clamp((-0.2 - alpha) / 0.1, 0, 1);
    const floor = base - spec.liftSlope * 0.2;
    return floor + (0.9 * Math.sin(2 * alpha) - floor) * t;
  }
  return base + spec.liftSlope * alpha;
}

/** Drag coefficient: skin and gear, lift-induced drag, flaps, damage and the wall of a stalled wing. */
export function dragCoefficient(aircraft, liftCoeff, alpha) {
  const spec = aircraft.spec, s = Math.sin(alpha);
  return spec.dragClean + 0.006 + spec.dragInduced * liftCoeff * liftCoeff + aircraft.flaps * spec.dragFlaps + damageDrag(aircraft) + 1.1 * s * s;
}

export function stallAngle(spec, flaps) {
  return spec.stallAngle + flaps * spec.flapStallShift;
}

/** Slowest level-flight speed for the present flap setting, metres per second. */
export function stallSpeed(spec, flaps) {
  const peak = spec.liftAtZero + flaps * spec.flapLift + spec.liftSlope * stallAngle(spec, flaps);
  return Math.sqrt((2 * spec.mass * GRAVITY) / (AIR_DENSITY * spec.wingArea * peak));
}

/** Thrust in newtons: falls away as the propeller runs out of bite at speed. */
export function propellerThrust(aircraft, forwardSpeed) {
  return aircraft.rpm * engineHealth(aircraft) * aircraft.spec.staticThrust * Math.max(0, 1 - forwardSpeed / aircraft.spec.propellerRunout);
}

/**
 * Advance the aircraft one step of `dt` seconds under `controls`
 * ({ pitch: +1 pulls the nose up, roll: +1 rolls right, yaw: +1 yaws right, throttle, flaps }).
 * Ground contact is resolved afterwards by landingGear.js.
 */
export function stepFlight(aircraft, controls, dt) {
  const spec = aircraft.spec;
  aircraft.throttle = clamp(controls.throttle, 0, 1);
  const running = burnFuel(aircraft, dt) && !aircraft.engineDead;
  const wantedRpm = running ? 0.12 + 0.88 * aircraft.throttle : Math.min(0.1, aircraft.airspeed / 400);
  aircraft.rpm += (wantedRpm - aircraft.rpm) * Math.min(1, dt * 2.2);
  aircraft.flaps += clamp(aircraft.flapsSet - aircraft.flaps, -dt * 0.45, dt * 0.45);
  aircraft.propellerAngle += aircraft.rpm * 240 * dt;

  // Air data in body axes.
  const v = aircraft.velocity, f = aircraft.forward, u = aircraft.up, r = aircraft.right;
  const speed = Math.hypot(v[0], v[1], v[2]);
  const along = dot(v, f), lifted = dot(v, u), slipped = dot(v, r);
  const moving = speed > 3;
  const alpha = moving ? Math.atan2(-lifted, Math.max(along, 0.5)) : 0;
  const beta = moving ? Math.atan2(slipped, Math.max(along, 0.5)) : 0;
  const pressure = 0.5 * AIR_DENSITY * speed * speed * spec.wingArea;

  // Forces.
  const cl = liftCoefficient(spec, alpha, aircraft.flaps);
  const cd = dragCoefficient(aircraft, cl, alpha);
  const lift = pressure * cl, drag = pressure * cd, side = -pressure * 0.9 * beta;
  const thrust = propellerThrust(aircraft, along);
  const direction = moving ? [v[0] / speed, v[1] / speed, v[2] / speed] : f;
  const liftAxis = moving ? normalize(cross(r, direction)) : u;
  const inverseMass = 1 / spec.mass;
  for (let c = 0; c < 3; c += 1) {
    const force = liftAxis[c] * lift - direction[c] * drag + r[c] * side + f[c] * thrust;
    v[c] += (force * inverseMass - (c === 1 ? GRAVITY : 0)) * dt;
    aircraft.position[c] += v[c] * dt;
  }

  // Stall state.
  const limit = stallAngle(spec, aircraft.flaps);
  const flying = !aircraft.onGround && speed > 8;
  const wasStalled = aircraft.stalled;
  aircraft.stalled = flying && alpha > limit;
  aircraft.stallWarning = flying && alpha > limit - 0.055;
  if (aircraft.stalled && !wasStalled) aircraft.stallBias = aircraft.right[1] > 0 ? -1 : 1;

  // Control authority grows with dynamic pressure; a stalled wing answers poorly.
  const authority = clamp((speed * speed) / (REFERENCE_SPEED * REFERENCE_SPEED), 0, 1.5);
  const grip = aircraft.stalled ? 0.35 : 1;

  // Pitch: the elevator asks for an angle of attack; trim holds one g hands-off, a little more in a bank.
  const cosPitch = clamp(Math.hypot(f[0], f[2]), 0.3, 1), cosBank = clamp(u[1] / cosPitch, 0.7, 1);
  const weightLift = (spec.mass * GRAVITY * cosPitch) / cosBank / Math.max(pressure, 1);
  const trim = aircraft.onGround ? 0 : clamp((weightLift - spec.liftAtZero - aircraft.flaps * spec.flapLift) / spec.liftSlope, -0.04, 0.2);
  const gCeiling = ((spec.gLimit * spec.mass * GRAVITY) / Math.max(pressure, 1) - spec.liftAtZero) / spec.liftSlope;
  const pullLimit = Math.max(Math.min(limit + 0.045, gCeiling), trim + 0.02);
  const wanted = controls.pitch >= 0 ? trim + controls.pitch * (pullLimit - trim) : trim + controls.pitch * (trim + 0.13);
  aircraft.pitchRate += ((wanted - alpha) * 14 * authority * grip - aircraft.pitchRate * 5.5 * (0.25 + authority)) * dt;
  if (aircraft.stalled) aircraft.pitchRate -= 1.0 * dt;

  // Roll: ailerons command a rate; sideslip rolls the wings away (dihedral); a stall drops a wing.
  const rollWanted = controls.roll * spec.rollRate * Math.min(authority, 1.2) * grip;
  aircraft.rollRate += ((rollWanted - aircraft.rollRate) * (1.5 + 5 * authority) - beta * 1.3 * authority) * dt;
  if (aircraft.stalled) aircraft.rollRate += aircraft.stallBias * (0.9 + (alpha - limit) * 6) * dt;

  // Yaw: the fin weathervanes the nose into the airflow; the rudder pushes against it.
  aircraft.yawRate += ((controls.yaw * 1.0 + beta * 4.6) * authority - aircraft.yawRate * (0.4 + 2.6 * authority)) * dt;

  // Integrate the rotation: roll about forward, pitch about right, yaw about up.
  const wx = f[0] * aircraft.rollRate + r[0] * aircraft.pitchRate - u[0] * aircraft.yawRate;
  const wy = f[1] * aircraft.rollRate + r[1] * aircraft.pitchRate - u[1] * aircraft.yawRate;
  const wz = f[2] * aircraft.rollRate + r[2] * aircraft.pitchRate - u[2] * aircraft.yawRate;
  const spin = [wx * dt, wy * dt, wz * dt];
  const df = cross(spin, f), du = cross(spin, u);
  aircraft.forward = [f[0] + df[0], f[1] + df[1], f[2] + df[2]];
  aircraft.up = [u[0] + du[0], u[1] + du[1], u[2] + du[2]];
  squareAxes(aircraft);

  // What the instruments and the airframe model read.
  aircraft.airspeed = speed;
  aircraft.angleOfAttack = alpha;
  aircraft.sideslip = beta;
  aircraft.loadFactor = lift / (spec.mass * GRAVITY);
  const ease = Math.min(1, dt * 12);
  aircraft.surfaces.aileron += (controls.roll - aircraft.surfaces.aileron) * ease;
  aircraft.surfaces.elevator += (controls.pitch - aircraft.surfaces.elevator) * ease;
  aircraft.surfaces.rudder += (controls.yaw - aircraft.surfaces.rudder) * ease;
}
