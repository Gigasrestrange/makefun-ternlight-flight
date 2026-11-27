// The four screenshot scenes behind ?shot=beacon|final|canyon|debrief. Each puts the real game
// into a moment of a sortie and flies the real flight model for a couple of seconds under fixed
// controls, so the frame is what that moment of play looks like.
import { placeAirborne, placeOnRunway } from './flight/aircraft.js';
import { runwayPoint } from './world/airfields.js';
import { ringPoints } from './mission/ringCourse.js';
import { deliveryPoints } from './mission/mailDrop.js';
import { tallyScore } from './mission/scoring.js';

// Put the aircraft in the air and fly it for `seconds` with the stick held as `controls` says.
function fly(game, api, seconds, position, heading, speed, pitch, bank, controls) {
  const { run, aircraft } = game.session;
  aircraft.throttle = controls.throttle;
  aircraft.flaps = controls.flapsSet || 0;
  placeAirborne(aircraft, position, heading, speed, pitch, bank);
  run.flew = true;
  run.lastPosition = position.slice();
  game.session.notices = [];
  game.pilot = () => ({ pitch: 0, roll: 0, yaw: 0, brake: 0, flapsSet: 0, ...controls });
  game.cameras.chase.offset = null;
  for (let t = 0; t < seconds; t += 1 / 60) api.update(1 / 60);
}

// Mark the first `count` beacons as threaded, each a little off centre; the next one turns gold.
function threadRings(run, count) {
  run.rings.forEach((ring, i) => {
    ring.state = i < count ? 'threaded' : i === count ? 'next' : 'waiting';
    if (i < count) ring.points = ringPoints(4 + ((i * 7) % 16), ring.radius);
  });
}

// A point `back` metres before a ring on its axis, `aside` metres to its left, `below` under it.
function before(ring, back, aside, below) {
  const a = ring.axis;
  return [ring.position[0] - a[0] * back + a[2] * aside, ring.position[1] - below, ring.position[2] - a[2] * back - a[0] * aside];
}

const SCENES = {
  // The cover. Chase view on the Beacon Run: banking over Pennywhistle toward the gold ring,
  // Whistle Sound and the peaks beyond, the sun low on the left.
  beacon(game, api) {
    api.beginSortie(0);
    const { run, aircraft } = game.session, ring = run.rings[3];
    threadRings(run, 3);
    aircraft.fuel = 78;
    run.time = 84;
    fly(game, api, 2.2, before(ring, 430, 70, 4), Math.atan2(ring.axis[0], -ring.axis[2]) - 0.3, 54, 0.02, 0.5, { throttle: 0.85, pitch: 0.1 });
    game.session.notices = [{ text: 'Dead centre! +288', tone: 'good', life: 3 }];
  },

  // Cockpit view, Home on Fumes: tank dry, propeller windmilling, gliding down final to the lit
  // runway at Gullhaven with the sun going down beyond it.
  final(game, api) {
    api.beginSortie(2);
    const { run, aircraft } = game.session, home = run.destination;
    run.rings[0].state = 'threaded';
    aircraft.fuel = 0;
    aircraft.rpm = 0.1;
    run.time = 233;
    game.cockpit = true;
    fly(game, api, 1.2, runwayPoint(home, home.length / 2 + 230, -3, 27), home.heading + Math.PI, 33, -0.07, 0, { throttle: 0, flapsSet: 1 });
    aircraft.propellerAngle = 1.15;
  },

  // Chase view in Tern Gap: canyon walls either side, the next ring ahead, the sun in the notch.
  canyon(game, api) {
    api.beginSortie(0);
    const { run, aircraft } = game.session, ring = run.rings[6];
    threadRings(run, 6);
    aircraft.fuel = 52;
    run.time = 188;
    fly(game, api, 2.2, before(ring, 420, -30, 6), Math.atan2(ring.axis[0], -ring.axis[2]) + 0.16, 56, 0, -0.32, { throttle: 0.9, pitch: 0.06 });
  },

  // The debrief after a clean Mail Drop: the Tern stopped on Cinder Strand, the score added up.
  debrief(game, api) {
    api.beginSortie(1);
    const { run, aircraft } = game.session, strand = run.destination;
    run.zones.forEach((zone, i) => Object.assign(zone, { delivered: true, miss: [9, 31, 22][i], points: deliveryPoints([9, 31, 22][i]) }));
    placeOnRunway(aircraft, strand);
    aircraft.position = runwayPoint(strand, 40, 1.5, aircraft.spec.gearDrop);
    aircraft.fuel = 38.5;
    Object.assign(run, { sacksLeft: 1, phase: 'land', time: 342, flew: true, over: true, complete: true });
    run.touchdown = { sink: 1.1, speed: 27, field: strand, bank: 0, centreline: 1.8, along: -160 };
    run.result = tallyScore(run, aircraft);
    game.orbitAngle = -0.52;
    api.enterDebrief();
    api.update(0.1);
  },
};

// Put the game into the named scene (an unknown name leaves the title screen up).
export function stageShot(name, game, api) {
  if (SCENES[name]) SCENES[name](game, api);
  else api.update(0.5);
}
