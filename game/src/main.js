// Ternlight: boot, the game's screens (title, flight, debrief), the frame loop and its governor.
import { createSession, releaseMail, stepSession } from './game/flightSession.js';
import { MISSIONS } from './mission/missions.js';
import { loadRecords, saveRecord } from './mission/records.js';
import { readFlight } from './game/readings.js';
import { createAircraft, placeOnRunway } from './flight/aircraft.js';
import { createControls, readControls, takeCommands, toggleMouseYoke } from './input/controls.js';
import { createChaseCamera, updateChaseCamera } from './camera/chaseCamera.js';
import { createCockpitCamera, updateCockpitCamera } from './camera/cockpitCamera.js';
import { createOrbitCamera, updateOrbitCamera } from './camera/orbitCamera.js';
import { createHud } from './hud/hud.js';
import { createAudio } from './audio/audioEngine.js';
import { createParticles, stepParticles } from './effects/particles.js';
import { AIRFIELDS } from './world/airfields.js';
import { TERRAIN_SIZE } from './world/terrain.js';
import { createRenderer } from './render/renderer.js';
import { buildWorld } from './world/world.js';
import { stageShot } from './shots.js';

const shotName = new URLSearchParams(globalThis.location.search).get('shot');
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

// Load the world, then hand over to the frame loop (or stage one screenshot scene).
async function boot() {
  const worldCanvas = document.getElementById('world'), hudCanvas = document.getElementById('hud');
  const hud = createHud(hudCanvas, shotName ? 1 : 2);
  hud.draw({ mode: 'loading' });
  await nextFrame();
  await nextFrame();
  const world = buildWorld();
  const renderer = createRenderer(worldCanvas, world, shotName ? 1 : 1.5);
  const audio = createAudio();
  const controls = createControls(hudCanvas, () => audio.start());
  // On the title screen the Tern waits on the runway at Gullhaven, engine idling.
  const parked = createAircraft();
  placeOnRunway(parked, AIRFIELDS[0]);
  const game = {
    mode: 'title', selected: 0, session: null, cockpit: false, paused: false, help: false, time: 0,
    records: loadRecords(), particles: createParticles(), pilot: null, debrief: null, orbitAngle: 1.9,
    cameras: { chase: createChaseCamera(), cockpit: createCockpitCamera(), orbit: createOrbitCamera() }, camera: null,
  };
  const stage = { audio, particles: game.particles };
  globalThis.ternlight = game; // a handle for testing from the browser console

  function beginSortie(index) {
    game.selected = index;
    game.session = createSession(MISSIONS[index], world);
    game.mode = 'flight';
    game.paused = false;
    game.particles.items = [];
    controls.throttle = game.session.aircraft.throttle;
    controls.flapsSet = 0;
    controls.stick = [0, 0];
    game.cameras.chase.offset = null;
  }

  function backToTitle() {
    game.mode = 'title';
    game.session = null;
    game.paused = false;
    if (controls.mouseYoke) toggleMouseYoke(controls, hudCanvas);
  }

  // The sortie is over: check for a record and show the debrief.
  function enterDebrief() {
    const { run, def, aircraft } = game.session, result = run.result;
    const isRecord = run.complete && saveRecord(game.records, def.id, result.total, result.medal);
    game.debrief = { mission: def, result, crashed: aircraft.crashed, complete: run.complete, time: run.time, isRecord, best: (game.records[def.id] || { total: 0 }).total };
    game.mode = 'debrief';
    if (controls.mouseYoke) toggleMouseYoke(controls, hudCanvas);
  }

  // One-shot keys: each screen answers its own.
  function obey(command) {
    if (command === 'mute') audio.toggleMute();
    else if (game.mode === 'title') {
      const step = { previous: MISSIONS.length - 1, next: 1 }[command];
      if (step) game.selected = (game.selected + step) % MISSIONS.length;
      if (command.startsWith('pick')) game.selected = Number(command.slice(4)) - 1;
      if (command === 'help') game.help = !game.help;
      if (command === 'confirm' && !game.help) beginSortie(game.selected);
      else audio.play('click');
    } else if (game.mode === 'flight') {
      if (command === 'pause' || command === 'help' || (command === 'confirm' && game.paused)) game.paused = !game.paused;
      else if (command === 'back') backToTitle();
      else if (command === 'restart') beginSortie(game.selected);
      else if (game.paused) return;
      else if (command === 'camera') game.cockpit = !game.cockpit;
      else if (command === 'flaps') controls.flapsSet = controls.flapsSet ? 0 : 1;
      else if (command === 'fullThrottle') controls.throttle = 1;
      else if (command === 'drop') releaseMail(game.session, stage);
      else if (command === 'click') toggleMouseYoke(controls, hudCanvas);
      if (command === 'camera' || command === 'flaps') audio.play('click');
    } else if (command === 'confirm' || command === 'restart') beginSortie(game.selected);
    else if (command === 'back') backToTitle();
  }

  // Advance the game by `dt` seconds.
  function update(dt) {
    game.time += dt;
    for (const command of takeCommands(controls)) obey(command);
    const { chase, cockpit, orbit } = game.cameras, flown = game.session ? game.session.aircraft : parked;
    game.orbitAngle += dt * (flown.crashed ? 0.3 : 0.08);
    if (game.mode === 'title') {
      parked.rpm = 0.3;
      game.camera = updateOrbitCamera(orbit, parked.position, game.orbitAngle, 19, 3.2, world.terrain, 0.6);
    } else if (game.mode === 'flight') {
      if (!game.paused) {
        readControls(controls, dt);
        stepSession(game.session, game.pilot ? game.pilot(game.session) : controls, world, dt, stage);
        if (game.session.run.over && game.session.sinceOver > (flown.crashed ? 3 : 1.8)) enterDebrief();
      }
      if (flown.crashed) game.camera = updateOrbitCamera(orbit, flown.position, game.orbitAngle, 42, 13, world.terrain);
      else if (game.cockpit) game.camera = updateCockpitCamera(cockpit, flown, dt, game.time);
      else game.camera = updateChaseCamera(chase, flown, world.terrain, dt);
    } else game.camera = updateOrbitCamera(orbit, flown.position, game.orbitAngle, flown.crashed ? 42 : 19, flown.crashed ? 13 : 3.6, world.terrain, 1, 0.34);
    if (!game.paused) stepParticles(game.particles, dt);
    const flying = game.mode === 'flight';
    audio.follow({ rpm: flown.rpm, throttle: flown.throttle, airspeed: flown.airspeed, stalled: flown.stalled, stallWarning: flown.stallWarning && flying, flying, quiet: !flying || game.paused || flown.crashed });
  }

  // Draw the 3D view, then the overlay for the screen that is up.
  function render() {
    const session = game.session, aircraft = session ? session.aircraft : parked;
    const frame = renderer.draw({ camera: game.camera, time: game.time, aircraft, run: session ? session.run : null, particles: game.particles });
    frame.sheetScale = worldCanvas.height / (worldCanvas.clientHeight / Math.min(worldCanvas.clientWidth / 1280, worldCanvas.clientHeight / 800));
    const view = { mode: game.mode, time: game.time, help: game.help, paused: game.paused, debrief: game.debrief };
    if (game.mode === 'title') view.menu = { missions: MISSIONS, selected: game.selected, records: game.records, soundOn: !audio.muted };
    if (game.mode === 'flight') {
      view.cockpit = game.cockpit && !aircraft.crashed;
      view.readings = readFlight(session, controls, frame, world);
      view.chart = { pixels: world.groundTexture.chart, landSize: TERRAIN_SIZE, position: aircraft.position, heading: view.readings.heading, rings: session.run.rings, zones: session.run.zones };
    }
    hud.draw(view);
  }

  if (shotName) {
    // A screenshot scene: stage it with the real rules, draw it, and say when the frame is ready.
    stageShot(shotName, game, { beginSortie, enterDebrief, update, world });
    render();
    await nextFrame();
    render();
    await nextFrame();
    document.title = 'shot-ready';
    return;
  }

  // The loop keeps real time down to four frames a second (the flight model sub-steps), and its
  // governor trades 3D resolution for frame rate: a step down when frames average slower than
  // about 48 a second, and (twice at most) a step back up after a long smooth spell.
  let last = performance.now(), average = 1 / 60, settled = 0, quality = 1, recoveries = 2;
  const loop = (now) => {
    const elapsed = Math.max(0.001, (now - last) / 1000);
    last = now;
    update(Math.min(0.25, elapsed));
    if (elapsed < 0.5) average += (elapsed - average) * 0.05;
    settled += elapsed;
    const slow = average > 1 / 48 && quality > 0.5, smooth = average < 1 / 58 && quality < 1 && settled > 12 && recoveries > 0;
    if (settled > 2 && (slow || smooth)) {
      quality = renderer.setQuality(quality * (slow ? 0.85 : 1.1));
      if (smooth) recoveries -= 1;
      settled = 0;
    }
    render();
    requestAnimationFrame(loop);
  };
  update(1 / 60);
  requestAnimationFrame(loop);
}

boot().catch((error) => {
  const status = document.getElementById('status');
  status.textContent = `Ternlight could not start: ${error.message}`;
  status.className = 'failed';
  throw error;
});
