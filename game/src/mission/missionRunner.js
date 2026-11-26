// Runs one sortie: sets the aircraft at its start, follows the objectives (rings, mail, fuel
// drums), hears the flight events (touchdown, crash) and decides when the mission is over.
import { createAircraft, placeAirborne, placeOnRunway } from '../flight/aircraft.js';
import { addFuel } from '../flight/fuelSystem.js';
import { ringCrossing, ringPoints } from './ringCourse.js';
import { releaseSack, stepSacks } from './mailDrop.js';
import { tallyScore } from './scoring.js';

const FUEL_DRUM_LITRES = 7;

/** Begin a mission: a new aircraft at the start, and a run that tracks everything about it. */
export function startMission(def, world) {
  const plan = def.plan(world);
  const aircraft = createAircraft();
  aircraft.fuel = def.fuel;
  if (plan.start.field) placeOnRunway(aircraft, plan.start.field);
  else {
    const a = plan.start.airborne;
    aircraft.throttle = 0.25;
    placeAirborne(aircraft, a.position, a.heading, a.speed);
  }
  const run = {
    def, aircraft,
    rings: plan.rings, zones: plan.zones, destination: plan.destination,
    sacks: [], sacksLeft: plan.sacks,
    time: 0, flew: !plan.start.field, phase: 'objectives', over: false, complete: false,
    touchdown: null, lastPosition: aircraft.position.slice(), notices: [], result: null, endTimer: 0,
  };
  markNextRing(run);
  if (!hasOpenObjectives(run)) run.phase = 'land';
  return run;
}

/** The ring to fly next on an ordered course, or null. Fuel rings are never "next". */
export function nextRing(run) {
  return run.rings.find((ring) => ring.kind === 'beacon' && (ring.state === 'waiting' || ring.state === 'next')) || null;
}

function markNextRing(run) {
  const ring = nextRing(run);
  if (ring) ring.state = 'next';
}

function hasOpenObjectives(run) {
  if (nextRing(run)) return true;
  return run.zones.some((zone) => !zone.delivered) && (run.sacksLeft > 0 || run.sacks.some((sack) => !sack.landed));
}

/** One short line saying what the pilot should do now. */
export function objectiveText(run) {
  if (run.phase === 'land') return `Land at ${run.destination.name}`;
  const ring = nextRing(run);
  if (ring) return `Beacon ${ring.index + 1} of ${run.rings.length}`;
  const open = run.zones.filter((zone) => !zone.delivered).length;
  return `Mail: ${open} zone${open === 1 ? '' : 's'} left, ${run.sacksLeft} sack${run.sacksLeft === 1 ? '' : 's'}`;
}

/** Where the pilot should be heading: the next ring, the nearest open drop zone, or the runway. */
export function objectiveTarget(run) {
  const ring = run.phase === 'land' ? null : nextRing(run);
  if (ring) return { position: ring.position, label: 'BEACON' };
  if (run.phase !== 'land') {
    const p = run.aircraft.position;
    let best = null, bestRange = Infinity;
    for (const zone of run.zones) {
      const range = Math.hypot(zone.x - p[0], zone.z - p[2]);
      if (!zone.delivered && range < bestRange) { best = zone; bestRange = range; }
    }
    if (best) return { position: [best.x, best.y + 6, best.z], label: best.name.toUpperCase() };
  }
  const field = run.destination;
  return { position: [field.x, field.elevation + 4, field.z], label: 'RUNWAY' };
}

/** Release a mail sack if any are left and the aircraft is flying. Returns the sack or null. */
export function dropSack(run) {
  if (run.over || run.sacksLeft <= 0 || run.aircraft.onGround) return null;
  run.sacksLeft -= 1;
  const sack = releaseSack(run.aircraft);
  run.sacks.push(sack);
  return sack;
}

function notice(run, text, tone = 'info') {
  run.notices.push({ text, tone });
}

/**
 * Advance the mission one step. `flightEvents` are this step's events from the flight model;
 * `effects` gets one call per thing worth a sound or a spark ({ type, ... }).
 */
export function stepMission(run, world, dt, flightEvents, effects) {
  const aircraft = run.aircraft, p = aircraft.position;
  if (run.over) return;
  run.time += dt;

  for (const ring of run.rings) {
    if (ring.state !== 'next' && !(ring.kind === 'fuel' && ring.state === 'waiting')) continue;
    const crossing = ringCrossing(ring, run.lastPosition, p);
    if (!crossing) continue;
    if (crossing.through) {
      ring.state = 'threaded';
      if (ring.kind === 'fuel') {
        addFuel(aircraft, FUEL_DRUM_LITRES);
        notice(run, `Fuel drum caught: +${FUEL_DRUM_LITRES} litres`, 'good');
      } else {
        ring.points = ringPoints(crossing.miss, ring.radius);
        notice(run, crossing.miss < ring.radius * 0.3 ? `Dead centre! +${ring.points}` : `Beacon lit +${ring.points}`, 'good');
      }
      effects({ type: 'ring', ring });
    } else if (ring.kind === 'beacon' && crossing.miss < 400) {
      ring.state = 'missed';
      notice(run, `Missed beacon ${ring.index + 1}`, 'bad');
      effects({ type: 'miss', ring });
    }
    if (ring.kind === 'beacon') markNextRing(run);
  }

  stepSacks(run.sacks, run.zones, world.terrain, dt, (sack, zone, miss) => {
    if (zone) notice(run, `${zone.name}: mail down ${miss.toFixed(0)} m from centre, +${zone.points}`, 'good');
    else notice(run, sack.inSea ? 'Sack lost at sea' : 'Sack fell wide of any zone', 'bad');
    effects({ type: 'sackLanded', sack, zone });
  });

  if (run.phase === 'objectives' && !hasOpenObjectives(run)) {
    run.phase = 'land';
    notice(run, `Now land at ${run.destination.name}`, 'info');
    effects({ type: 'phase' });
  }

  for (const event of flightEvents) {
    if (event.type === 'liftoff') run.flew = true;
    if (event.type === 'touchdown') run.touchdown = event;
    if (event.type === 'damage' && event.amount > 3) notice(run, event.cause, 'bad');
    if (event.type === 'crash') finish(run, false);
  }

  // A full stop after flying ends the sortie once the objectives are done, or the tank is dry.
  const stopped = aircraft.onGround && run.flew && aircraft.groundTime > 1 && Math.hypot(aircraft.velocity[0], aircraft.velocity[2]) < 1.2;
  if (stopped && !run.over) {
    run.endTimer += dt;
    if (run.endTimer > 0.8 && (run.phase === 'land' || aircraft.fuel <= 0)) finish(run, run.phase === 'land');
  } else run.endTimer = 0;
  run.lastPosition = p.slice();
}

function finish(run, complete) {
  run.over = true;
  run.complete = complete;
  run.result = tallyScore(run, run.aircraft);
}
