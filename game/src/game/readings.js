// Everything the HUD and the gauges show, read off the aircraft and the mission once per frame.
import { projectPoint } from '../math/mat4.js';
import { FEET_PER_M, KNOTS_PER_MS } from '../math/scalar.js';
import { attitudeOf } from '../flight/aircraft.js';
import { stallSpeed } from '../flight/aerodynamics.js';
import { fuelFraction } from '../flight/fuelSystem.js';
import { objectiveTarget, objectiveText } from '../mission/missionRunner.js';
import { formatClock } from '../mission/scoring.js';
import { airfieldLevelling } from '../world/airfields.js';
import { scoreSoFar } from './flightSession.js';

function rangeText(metres) {
  return metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 10) * 10} m`;
}

/** True when the present flight path meets the land within a few seconds. */
function terrainAhead(aircraft, run, terrain) {
  if (aircraft.onGround || aircraft.velocity[1] > -1.5) return false;
  const p = aircraft.position, v = aircraft.velocity;
  if (airfieldLevelling(run.destination, p[0], p[2]) > 0.4 && v[1] > -6) return false;
  for (const t of [1.5, 3, 4.5]) {
    if (p[1] + v[1] * t < Math.max(terrain.heightAt(p[0] + v[0] * t, p[2] + v[2] * t), 0) + 8) return true;
  }
  return false;
}

/** Where the goal sits on screen and how far off it is. */
function goalOnScreen(run, frame) {
  const target = objectiveTarget(run), p = run.aircraft.position;
  const range = Math.hypot(target.position[0] - p[0], target.position[1] - p[1], target.position[2] - p[2]);
  const projected = projectPoint(frame.viewProjection, target.position);
  const size = target.label === 'BEACON' ? 36 : 14;
  return { x: projected[0], y: projected[1], depth: projected[2], pixels: (size * frame.pixelScale) / Math.max(projected[2], 1) / (frame.sheetScale || 1), label: target.label, rangeText: rangeText(range), range, bearing: Math.atan2(target.position[0] - p[0], -(target.position[2] - p[2])) };
}

/** Build the readings for one frame of a sortie. */
export function readFlight(session, controls, frame, world) {
  const { run, aircraft } = session, attitude = attitudeOf(aircraft), p = aircraft.position;
  const goal = run.over ? null : goalOnScreen(run, frame);
  const ground = Math.max(world.terrain.heightAt(p[0], p[2]), 0);
  return {
    speedKnots: aircraft.airspeed * KNOTS_PER_MS,
    stallKnots: stallSpeed(aircraft.spec, aircraft.flaps) * KNOTS_PER_MS,
    altitudeFeet: Math.max(0, (p[1] - aircraft.spec.gearDrop) * FEET_PER_M),
    heightFeet: Math.max(0, (p[1] - aircraft.spec.gearDrop - ground) * FEET_PER_M),
    climbFeetPerMinute: aircraft.velocity[1] * FEET_PER_M * 60,
    heading: attitude.heading, pitch: attitude.pitch, bank: attitude.bank,
    bearing: goal ? goal.bearing : null,
    throttle: aircraft.throttle, rpm: aircraft.rpm,
    fuelLitres: aircraft.fuel, fuelFraction: fuelFraction(aircraft), hull: aircraft.hull,
    flaps: aircraft.flaps, brake: aircraft.brake > 0, onGround: aircraft.onGround, mouseYoke: controls.mouseYoke,
    loadFactor: aircraft.onGround ? 1 : aircraft.loadFactor,
    stalled: aircraft.stalled, stallWarning: aircraft.stallWarning,
    overspeed: aircraft.airspeed > aircraft.spec.neverExceed - 3,
    pullUp: terrainAhead(aircraft, run, world.terrain),
    missionName: session.def.name, objective: objectiveText(run), clock: formatClock(run.time),
    rangeText: goal ? `${goal.label.charAt(0)}${goal.label.slice(1).toLowerCase()} ${goal.rangeText} away` : '',
    score: scoreSoFar(run), goal, notices: session.notices,
    stickX: controls.roll, stickY: controls.pitch,
  };
}
