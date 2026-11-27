// One sortie in progress: steps the flight model and the mission together at a fixed rate and
// turns what happens (touchdown, crash, ring, delivery) into sound, sparks, smoke and notices.
import { stepFlight } from '../flight/aerodynamics.js';
import { resolveGroundContact } from '../flight/landingGear.js';
import { obstacleStrike, structuralStress } from '../flight/damageModel.js';
import { dropSack, startMission, stepMission } from '../mission/missionRunner.js';
import { runwayUnder } from '../world/airfields.js';
import { DUST, SPRAY, TYRE_SMOKE, crashBurst, groundPuff, ringBurst, smokePuff, vapour } from '../effects/particles.js';

const STEP = 1 / 120;

// Start a sortie of mission `def`; its goal and first tip open the notices.
export function createSession(def, world) {
  const run = startMission(def, world);
  const notices = [{ text: def.goal, tone: 'info', life: 9 }, { text: def.tips[0], tone: 'tip', life: 9 }];
  return { def, run, aircraft: run.aircraft, notices, sinceOver: 0, puffClock: 0 };
}

// Sound and sparks for one mission effect or one event from the flight model.
function show(event, session, stage) {
  const { audio, particles } = stage, aircraft = session.aircraft, p = aircraft.position;
  if (event.type === 'ring') {
    ringBurst(particles, event.ring, event.ring.kind === 'fuel' ? [0.4, 1, 0.5] : [1, 0.8, 0.3]);
    audio.play('chime');
  } else if (event.type === 'miss') audio.play('miss');
  else if (event.type === 'sackLanded') {
    groundPuff(particles, event.sack.position, event.sack.inSea ? SPRAY : DUST, 16, 3);
    audio.play(event.zone ? 'chime' : event.sack.inSea ? 'splash' : 'miss');
  } else if (event.type === 'touchdown') {
    audio.play('thump', Math.min(1, event.sink / 4));
    groundPuff(particles, [p[0], p[1] - 1.2, p[2]], event.field ? TYRE_SMOKE : DUST, 10, 1);
  } else if (event.type === 'crash') {
    crashBurst(particles, p, event.surface === 'water');
    audio.play(event.surface === 'water' ? 'splash' : 'crash');
  } else if (event.type === 'damage' && event.amount > 3) audio.play('knock');
}

// Advance the sortie by `dt` seconds under `inputs` ({ pitch, roll, yaw, throttle, brake,
// flapsSet }). `stage` is { audio, particles }.
export function stepSession(session, inputs, world, dt, stage) {
  const { run, aircraft } = session, steps = Math.max(1, Math.ceil(dt / STEP)), step = dt / steps;
  for (let n = 0; n < steps; n += 1) {
    const events = [], wasOver = run.over;
    if (!aircraft.crashed) {
      aircraft.flapsSet = inputs.flapsSet;
      aircraft.brake = inputs.brake;
      stepFlight(aircraft, inputs, step);
      resolveGroundContact(aircraft, inputs, world, step, events);
      structuralStress(aircraft, step, events);
      obstacleStrike(aircraft, world, step, events);
    }
    stepMission(run, world, step, events, (effect) => show(effect, session, stage));
    for (const event of events) show(event, session, stage);
    if (run.over && !wasOver && run.complete) stage.audio.play('fanfare');
    trail(aircraft, stage.particles);
  }
  for (const item of run.notices.splice(0)) session.notices.unshift({ ...item, life: 3.2 });
  session.notices = session.notices.slice(0, 4).filter((item) => (item.life -= dt) > 0);
  if (run.over) session.sinceOver += dt;
  session.puffClock += dt;
  if (session.puffClock > 0.05) {
    session.puffClock = 0;
    puffs(aircraft, world, stage.particles);
  }
}

// Vapour streams from both wingtips at speed, thicker when the wing is pulling g.
function trail(aircraft, particles) {
  const strength = Math.min(1, (aircraft.airspeed - 34) / 14) * Math.min(1.6, 0.5 + Math.abs(aircraft.loadFactor) * 0.5);
  if (aircraft.onGround || aircraft.crashed || strength <= 0) return;
  const p = aircraft.position, r = aircraft.right, u = aircraft.up, f = aircraft.forward;
  for (const side of [-5.5, 5.5]) vapour(particles, [0, 1, 2].map((c) => p[c] + r[c] * side + u[c] * 1.3 - f[c] * 0.4), strength);
}

// Smoke from a wreck or a hurt engine, dust from a fast roll on grass.
function puffs(aircraft, world, particles) {
  const p = aircraft.position, f = aircraft.forward;
  if (aircraft.crashed) {
    if (world.terrain.heightAt(p[0], p[2]) >= 0) smokePuff(particles, [p[0], p[1] + 1, p[2]], [1.5, 2, 0.5], 1.4);
  } else if (aircraft.hull < 45) smokePuff(particles, [0, 1, 2].map((c) => p[c] + f[c] * 2.4), aircraft.velocity.map((v) => v * 0.4), 1 - aircraft.hull / 60);
  if (aircraft.onGround && !aircraft.crashed && aircraft.airspeed > 14 && !runwayUnder(p[0], p[2], 2)) groundPuff(particles, [p[0], p[1] - 1.2, p[2]], DUST, 2, 0.5);
}

// Release a mail sack, with its sound.
export function releaseMail(session, stage) {
  stage.audio.play(dropSack(session.run) ? 'release' : 'click');
}

// Points earned in the air so far, shown on the HUD before the debrief adds the rest.
export function scoreSoFar(run) {
  let total = 0;
  for (const ring of run.rings) if (ring.state === 'threaded') total += ring.kind === 'fuel' ? 150 : ring.points;
  for (const zone of run.zones) total += zone.points;
  return total;
}
