// One sortie in progress: steps the flight model and the mission together at a fixed rate and
// turns what happens (touchdown, crash, ring, delivery) into sound, sparks, smoke and notices.
import { stepFlight } from '../flight/aerodynamics.js';
import { resolveGroundContact } from '../flight/landingGear.js';
import { obstacleStrike, structuralStress } from '../flight/damageModel.js';
import { dropSack, startMission, stepMission } from '../mission/missionRunner.js';
import { runwayUnder } from '../world/airfields.js';
import { crashBurst, dustPuff, landingPuff, ringBurst, smokePuff } from '../effects/particles.js';

const STEP = 1 / 120;
const NOTICE_SECONDS = 3.2;

/** Start a sortie of mission `def`. */
export function createSession(def, world) {
  const run = startMission(def, world);
  return { def, run, aircraft: run.aircraft, notices: [], briefing: 8, sinceOver: 0, smokeClock: 0 };
}

/** Sound and sparks for one mission effect. */
function showEffect(effect, stage) {
  if (effect.type === 'ring') {
    ringBurst(stage.particles, effect.ring, effect.ring.kind === 'fuel' ? [0.4, 1, 0.5] : [1, 0.8, 0.3]);
    stage.audio.play('chime');
  } else if (effect.type === 'miss') stage.audio.play('miss');
  else if (effect.type === 'sackLanded') {
    landingPuff(stage.particles, effect.sack.position, effect.sack.inSea);
    stage.audio.play(effect.zone ? 'chime' : effect.sack.inSea ? 'splash' : 'miss');
  } else if (effect.type === 'phase') stage.audio.play('click');
}

/** Sound and sparks for one event from the flight model. */
function showFlightEvent(event, session, stage) {
  const aircraft = session.aircraft;
  if (event.type === 'touchdown') {
    stage.audio.play('thump', Math.min(1, event.sink / 4));
    for (let i = 0; i < 6; i += 1) dustPuff(stage.particles, [aircraft.position[0], aircraft.position[1] - 1.2, aircraft.position[2]], !!event.field, event.speed);
  } else if (event.type === 'crash') {
    crashBurst(stage.particles, aircraft.position, event.surface);
    stage.audio.play(event.surface === 'water' ? 'splash' : 'crash');
    if (event.surface === 'water') stage.audio.play('thump', 1);
  } else if (event.type === 'damage' && event.amount > 3) stage.audio.play('knock');
}

/**
 * Advance the sortie by `dt` seconds under `inputs` ({ pitch, roll, yaw, throttle, brake,
 * flapsSet }). `stage` is { audio, particles }.
 */
export function stepSession(session, inputs, world, dt, stage) {
  const { run, aircraft } = session;
  const steps = Math.max(1, Math.ceil(dt / STEP)), step = dt / steps;
  for (let n = 0; n < steps; n += 1) {
    const events = [];
    if (!aircraft.crashed) {
      aircraft.flapsSet = inputs.flapsSet;
      aircraft.brake = inputs.brake;
      stepFlight(aircraft, inputs, step);
      resolveGroundContact(aircraft, inputs, world, step, events);
      structuralStress(aircraft, step, events);
      obstacleStrike(aircraft, world, step, events);
    }
    const wasOver = run.over;
    stepMission(run, world, step, events, (effect) => showEffect(effect, stage));
    for (const event of events) showFlightEvent(event, session, stage);
    if (run.over && !wasOver && run.complete) stage.audio.play('fanfare');
  }
  for (const item of run.notices.splice(0)) {
    session.notices.unshift({ ...item, life: NOTICE_SECONDS });
    session.notices.length = Math.min(session.notices.length, 4);
  }
  for (const item of session.notices) item.life -= dt;
  session.notices = session.notices.filter((item) => item.life > 0);
  session.briefing = Math.max(0, session.briefing - dt);
  if (run.over) session.sinceOver += dt;
  trailSmoke(session, world, dt, stage);
}

/** Smoke from a wreck or a hurt engine, dust from a fast roll on grass. */
function trailSmoke(session, world, dt, stage) {
  const aircraft = session.aircraft, p = aircraft.position, f = aircraft.forward;
  session.smokeClock += dt;
  if (session.smokeClock < 0.05) return;
  session.smokeClock = 0;
  const nose = [p[0] + f[0] * 2.4, p[1] + f[1] * 2.4, p[2] + f[2] * 2.4];
  if (aircraft.crashed) {
    if (world.terrain.heightAt(p[0], p[2]) >= 0) smokePuff(stage.particles, [p[0], p[1] + 1, p[2]], [1.5, 2, 0.5], 1.4);
  } else if (aircraft.hull < 45) smokePuff(stage.particles, nose, aircraft.velocity.map((v) => v * 0.4), 1 - aircraft.hull / 60);
  if (aircraft.onGround && !aircraft.crashed && aircraft.airspeed > 14 && !runwayUnder(p[0], p[2], 2)) dustPuff(stage.particles, [p[0], p[1] - 1.2, p[2]], false, aircraft.airspeed);
}

/** Release a mail sack, with its sound. Returns true when one was dropped. */
export function releaseMail(session, stage) {
  const sack = dropSack(session.run);
  stage.audio.play(sack ? 'release' : 'click');
  return !!sack;
}

/** Points earned in the air so far, shown on the HUD before the debrief adds the rest. */
export function scoreSoFar(run) {
  let total = 0;
  for (const ring of run.rings) if (ring.state === 'threaded') total += ring.kind === 'fuel' ? 150 : ring.points;
  for (const zone of run.zones) total += zone.points;
  return total;
}
