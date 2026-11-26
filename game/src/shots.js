// The scenes behind ?shot=beacon|approach|mail|title (the screenshots) and debrief|wreck|lost. Each one puts the real
// game into a moment of a sortie and lets the autopilot fly the real flight model for a breath,
// so the frame is what that moment of play looks like.
import { placeAirborne, placeOnRunway } from './flight/aircraft.js';
import { steerToward } from './flight/autopilot.js';
import { runwayPoint } from './world/airfields.js';
import { ringPoints } from './mission/ringCourse.js';
import { tallyScore } from './mission/scoring.js';

const STEP = 1 / 60;

function advance(api, seconds) {
  for (let t = 0; t < seconds; t += STEP) api.update(STEP);
}

/** Mark the first `count` beacons as threaded, each a little off centre. */
function threadRings(run, count) {
  run.rings.forEach((ring, i) => {
    if (i < count) { ring.state = 'threaded'; ring.points = ringPoints(4 + ((i * 7) % 16), ring.radius); } else ring.state = i === count ? 'next' : 'waiting';
  });
  run.flew = true;
}

/** Chase view, mid-course on the Beacon Run: the gold ring ahead, the sun low beyond it. */
function beaconScene(game, api) {
  api.beginSortie(0);
  const { run, aircraft } = game.session, ring = run.rings[3];
  threadRings(run, 3);
  const heading = Math.atan2(ring.axis[0], -ring.axis[2]);
  const from = [ring.position[0] - ring.axis[0] * 330 + ring.axis[2] * 14, ring.position[1] - 9, ring.position[2] - ring.axis[2] * 330 - ring.axis[0] * 14];
  aircraft.throttle = 0.82;
  placeAirborne(aircraft, from, heading, 53, 0.03, 0.2);
  aircraft.fuel = 76;
  run.time = 84;
  run.lastPosition = from.slice();
  game.session.briefing = 0;
  game.pilot = (session) => ({ ...steerToward(session.aircraft, ring.position, 54), flapsSet: 0 });
  game.cameras.chase.offset = null;
  advance(api, 0.9);
  game.session.notices = [{ text: 'Dead centre! +288', tone: 'good', life: 3 }];
}

/** Cockpit view on short final to Gullhaven, flaps down, every beacon lit. */
function approachScene(game, api) {
  api.beginSortie(0);
  const { run, aircraft } = game.session, home = run.destination;
  threadRings(run, run.rings.length);
  run.phase = 'land';
  const from = runwayPoint(home, -home.length / 2 - 150, 2, 19);
  aircraft.throttle = 0.4;
  aircraft.flaps = aircraft.flapsSet = 1;
  placeAirborne(aircraft, from, home.heading, 33, -0.05, 0);
  aircraft.fuel = 31;
  run.time = 302;
  run.lastPosition = from.slice();
  game.session.briefing = 0;
  game.cockpit = true;
  const aim = runwayPoint(home, -home.length / 2 + 120, 0, 2);
  game.pilot = (session) => ({ ...steerToward(session.aircraft, aim, 33), flapsSet: 1 });
  advance(api, 0.5);
}

/** Chase view over a drop zone on the Mail Drop, one sack falling. */
function mailScene(game, api) {
  api.beginSortie(1);
  const { run, aircraft } = game.session, zone = run.zones[1];
  const from = [zone.x + 250, zone.y + 62, zone.z + 330];
  const heading = Math.atan2(zone.x - from[0], -(zone.z - from[2]));
  aircraft.throttle = 0.5;
  placeAirborne(aircraft, from, heading, 40, 0, 0);
  aircraft.fuel = 63;
  run.time = 148; run.flew = true; run.zones[0].delivered = true; run.zones[0].points = 480; run.zones[0].miss = 21; run.sacksLeft = 3;
  run.lastPosition = from.slice();
  game.session.briefing = 0;
  game.pilot = (session) => ({ ...steerToward(session.aircraft, [zone.x, zone.y + 60, zone.z], 40), flapsSet: 0 });
  game.cameras.chase.offset = null;
  advance(api, 0.5);
}

/** The debrief after a clean Beacon Run: the Tern stopped on the runway, the score added up. */
function debriefScene(game, api) {
  api.beginSortie(0);
  const { run, aircraft } = game.session, home = run.destination;
  threadRings(run, run.rings.length);
  run.rings[3].state = 'missed';
  placeOnRunway(aircraft, home);
  aircraft.position = runwayPoint(home, 60, 1.5, aircraft.spec.gearDrop);
  aircraft.fuel = 27.4;
  run.phase = 'land';
  run.time = 287;
  run.touchdown = { sink: 0.8, speed: 28, field: home, bank: 0, centreline: 2.3, along: -210 };
  run.over = true;
  run.complete = true;
  run.result = tallyScore(run, aircraft);
  game.orbitAngle = 0.9;
  api.enterDebrief();
  advance(api, 0.2);
}

/** A dive into the fields by the third beacon: `seconds` 3.4 shows the wreck, 6.5 its debrief. */
function wreckScene(game, api, seconds) {
  api.beginSortie(0);
  const { run, aircraft } = game.session, ring = run.rings[2];
  threadRings(run, 2);
  const from = [ring.position[0] - 260, ring.position[1] + 30, ring.position[2] + 420];
  aircraft.throttle = 1;
  placeAirborne(aircraft, from, 0.4, 58, -0.55, 0.5);
  aircraft.fuel = 80;
  run.time = 61;
  run.lastPosition = from.slice();
  game.session.briefing = 0;
  game.pilot = () => ({ pitch: -0.4, roll: 0.3, yaw: 0, throttle: 1, brake: 0, flapsSet: 0 });
  advance(api, seconds);
}

/** Put the game into the named scene (any unknown name is the title screen). */
export function stageShot(name, game, api) {
  if (name === 'beacon') beaconScene(game, api);
  else if (name === 'approach') approachScene(game, api);
  else if (name === 'mail') mailScene(game, api);
  else if (name === 'debrief') debriefScene(game, api);
  else if (name === 'wreck') wreckScene(game, api, 3.4);
  else if (name === 'lost') wreckScene(game, api, 6.5);
  else advance(api, 1.5);
}
