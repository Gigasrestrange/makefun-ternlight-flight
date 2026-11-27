// Everything the HUD and the gauges show, read off the aircraft and the mission once per frame.
import { projectPoint } from '../math/mat4.js';
import { FEET_PER_M, KNOTS_PER_MS } from '../math/scalar.js';
import { attitudeOf } from '../flight/aircraft.js';
import { stallSpeed } from '../flight/aerodynamics.js';
import { objectiveTarget, objectiveText } from '../mission/missionRunner.js';
import { formatClock } from '../mission/scoring.js';
import { airfieldLevelling } from '../world/airfields.js';
import { scoreSoFar } from './flightSession.js';

// True when the present flight path meets the land within a few seconds (not on a normal approach).
function terrainAhead(aircraft, run, terrain) {
  const p = aircraft.position, v = aircraft.velocity;
  if (aircraft.onGround || v[1] > -1.5 || (airfieldLevelling(run.destination, p[0], p[2]) > 0.4 && v[1] > -6)) return false;
  return [1.5, 3, 4.5].some((t) => p[1] + v[1] * t < Math.max(terrain.heightAt(p[0] + v[0] * t, p[2] + v[2] * t), 0) + 8);
}

// Where the goal sits on screen (-1 to 1 each way), how big, how far and on what bearing.
function goalOnScreen(run, frame) {
  const target = objectiveTarget(run), p = run.aircraft.position, t = target.position;
  const range = Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]), projected = projectPoint(frame.viewProjection, t);
  const rangeText = range >= 1000 ? `${(range / 1000).toFixed(1)} km` : `${Math.round(range / 10) * 10} m`;
  const pixels = ((target.label === 'BEACON' ? 36 : 14) * frame.pixelScale) / Math.max(projected[2], 1) / frame.sheetScale;
  return { x: projected[0], y: projected[1], depth: projected[2], pixels, label: target.label, rangeText, bearing: Math.atan2(t[0] - p[0], p[2] - t[2]) };
}

// Build the readings for one frame of a sortie.
export function readFlight(session, controls, frame, world) {
  const { run, aircraft } = session, attitude = attitudeOf(aircraft), p = aircraft.position;
  const goal = run.over ? null : goalOnScreen(run, frame), wheels = p[1] - aircraft.spec.gearDrop;
  return {
    speedKnots: aircraft.airspeed * KNOTS_PER_MS,
    stallKnots: stallSpeed(aircraft.spec, aircraft.flaps) * KNOTS_PER_MS,
    altitudeFeet: Math.max(0, wheels * FEET_PER_M),
    heightFeet: Math.max(0, (wheels - Math.max(world.terrain.heightAt(p[0], p[2]), 0)) * FEET_PER_M),
    climbFeetPerMinute: aircraft.velocity[1] * FEET_PER_M * 60,
    heading: attitude.heading, pitch: attitude.pitch, bank: attitude.bank, bearing: goal ? goal.bearing : null,
    throttle: aircraft.throttle, rpm: aircraft.rpm, fuelLitres: aircraft.fuel, tankLitres: aircraft.spec.tankLitres, hull: aircraft.hull,
    flaps: aircraft.flaps > 0.5, brake: aircraft.brake > 0, onGround: aircraft.onGround, mouseYoke: controls.mouseYoke,
    loadFactor: aircraft.onGround ? 1 : aircraft.loadFactor,
    stalled: aircraft.stalled, stallWarning: aircraft.stallWarning,
    overspeed: aircraft.airspeed > aircraft.spec.neverExceed - 3, pullUp: terrainAhead(aircraft, run, world.terrain),
    missionName: session.def.name, objective: objectiveText(run), clock: formatClock(run.time),
    score: scoreSoFar(run), goal, notices: session.notices, stickX: controls.roll, stickY: controls.pitch,
  };
}
