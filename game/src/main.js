// Ternlight: boot, the game's screens (title, flight, debrief) and the frame loop.
import { MISSIONS } from './mission/missions.js';
import { tallyScore } from './mission/scoring.js';
import { loadRecords, saveRecord } from './mission/records.js';
import { createSession, releaseMail, stepSession } from './game/flightSession.js';
import { readFlight } from './game/readings.js';
import { createTitleDemo, stepTitleDemo } from './game/titleDemo.js';
import { createControls, readControls, takeCommands, toggleMouseYoke } from './input/controls.js';
import { createChaseCamera, updateChaseCamera } from './camera/chaseCamera.js';
import { createCockpitCamera, updateCockpitCamera } from './camera/cockpitCamera.js';
import { createOrbitCamera, updateOrbitCamera } from './camera/orbitCamera.js';
import { buildWorld } from './world/world.js';
import { sunIsVisible, TERRAIN_SIZE } from './world/terrain.js';
import { createRenderer } from './render/renderer.js';
import { createHud } from './hud/hud.js';
import { createAudio } from './audio/audioEngine.js';
import { createParticles, stepParticles } from './effects/particles.js';
import { stageShot } from './shots.js';

const shotName = new URLSearchParams(globalThis.location.search).get('shot');
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Load the world, then hand over to the frame loop (or stage one screenshot scene). */
async function boot() {
  const worldCanvas = document.getElementById('world'), hudCanvas = document.getElementById('hud');
  const hud = createHud(hudCanvas, shotName ? 1 : 2);
  hud.draw({ mode: 'loading', loadingText: 'Charting the Saltmarrow Isles…' });
  await nextFrame();
  await nextFrame();
  const world = buildWorld();
  const renderer = createRenderer(worldCanvas, world, shotName ? 1 : 1.5);
  const audio = createAudio();
  const controls = createControls(hudCanvas, () => audio.start());
  const game = {
    mode: 'title', selected: 0, session: null, cockpit: false, paused: false, help: false, time: 0,
    records: loadRecords(), demo: createTitleDemo(), particles: createParticles(), pilot: null, debrief: null,
    orbitAngle: 0.9, sunStrength: 1,
    cameras: { chase: createChaseCamera(), cockpit: createCockpitCamera(), orbit: createOrbitCamera() }, camera: null,
  };
  const stage = { audio, particles: game.particles };

  /** Leave the title (or a debrief) and start sortie `index`. */
  function beginSortie(index) {
    game.selected = index;
    game.session = createSession(MISSIONS[index], world);
    game.mode = 'flight';
    game.paused = false;
    game.debrief = null;
    game.particles.items = [];
    controls.throttle = game.session.aircraft.throttle;
    controls.flapsSet = 0;
    controls.stick = [0, 0];
    updateChaseCamera(game.cameras.chase, game.session.aircraft, world.terrain, 0, true);
  }

  function backToTitle() {
    game.mode = 'title';
    game.session = null;
    game.paused = false;
    if (controls.mouseYoke) toggleMouseYoke(controls, hudCanvas);
  }

  /** The sortie is over: keep the score, check for a record and show the debrief. */
  function enterDebrief() {
    const { run, def, aircraft } = game.session;
    const result = run.result || tallyScore(run, aircraft);
    const isRecord = run.complete && saveRecord(game.records, def.id, result.total, result.medal);
    const best = game.records[def.id] ? game.records[def.id].total : 0;
    game.debrief = { mission: def, result, crashed: aircraft.crashed, complete: run.complete, time: run.time, isRecord, best };
    game.mode = 'debrief';
    if (controls.mouseYoke) toggleMouseYoke(controls, hudCanvas);
  }

  /** One-shot keys: each screen answers its own. */
  function obey(command) {
    if (command === 'mute') { audio.toggleMute(); return; }
    if (game.mode === 'title') {
      if (command === 'previous') game.selected = (game.selected + MISSIONS.length - 1) % MISSIONS.length;
      if (command === 'next') game.selected = (game.selected + 1) % MISSIONS.length;
      if (command.startsWith('pick')) game.selected = Number(command.slice(4)) - 1;
      if (command === 'help') game.help = !game.help;
      if (command === 'previous' || command === 'next' || command.startsWith('pick')) audio.play('click');
      if (command === 'confirm' && !game.help) beginSortie(game.selected);
    } else if (game.mode === 'flight') {
      if (command === 'pause' || command === 'help' || (command === 'confirm' && game.paused)) game.paused = !game.paused;
      if (command === 'back') backToTitle();
      if (command === 'restart') beginSortie(game.selected);
      if (game.paused) return;
      if (command === 'camera') { game.cockpit = !game.cockpit; audio.play('click'); }
      if (command === 'flaps') { controls.flapsSet = controls.flapsSet ? 0 : 1; audio.play('click'); }
      if (command === 'fullThrottle') controls.throttle = 1;
      if (command === 'drop') releaseMail(game.session, stage);
      if (command === 'click') toggleMouseYoke(controls, hudCanvas);
    } else if (game.mode === 'debrief') {
      if (command === 'confirm' || command === 'restart') beginSortie(game.selected);
      if (command === 'back') backToTitle();
    }
  }

  /** Advance the game by `dt` seconds. */
  function update(dt) {
    game.time += dt;
    for (const command of takeCommands(controls)) obey(command);
    const cameras = game.cameras;
    if (game.mode === 'title') {
      stepTitleDemo(game.demo, dt, world.terrain);
      game.orbitAngle += dt * 0.07;
      game.camera = updateOrbitCamera(cameras.orbit, game.demo.position, game.orbitAngle, 21, 3.4, world.terrain, 0.5);
    } else if (game.mode === 'flight') {
      const { aircraft, run } = game.session;
      if (!game.paused) {
        readControls(controls, dt);
        const inputs = game.pilot ? game.pilot(game.session) : controls;
        stepSession(game.session, inputs, world, dt, stage);
        if (run.over && game.session.sinceOver > (aircraft.crashed ? 3 : 1.8)) enterDebrief();
      }
      if (aircraft.crashed) {
        game.orbitAngle += dt * 0.35;
        game.camera = updateOrbitCamera(cameras.orbit, aircraft.position, game.orbitAngle, 42, 13, world.terrain);
      } else if (game.cockpit) game.camera = updateCockpitCamera(cameras.cockpit, aircraft, dt, game.time);
      else game.camera = updateChaseCamera(cameras.chase, aircraft, world.terrain, dt);
    } else if (game.mode === 'debrief') {
      game.orbitAngle += dt * 0.12;
      const wreck = game.session.aircraft.crashed;
      game.camera = updateOrbitCamera(cameras.orbit, game.session.aircraft.position, game.orbitAngle, wreck ? 42 : 21, wreck ? 13 : 4.5, world.terrain, 1, 0.3);
    }
    if (!game.paused) stepParticles(game.particles, dt);
    const seen = sunIsVisible(world.terrain, game.camera.eye) ? 1 : 0;
    game.sunStrength += (seen - game.sunStrength) * Math.min(1, dt * 5);
    const flown = game.session ? game.session.aircraft : game.demo;
    audio.follow({ rpm: flown.rpm, throttle: flown.throttle, airspeed: flown.airspeed, stalled: flown.stalled, stallWarning: flown.stallWarning && game.mode === 'flight', flying: game.mode === 'flight', quiet: game.mode !== 'flight' || game.paused || flown.crashed });
  }

  /** Draw the 3D view, then the overlay for the screen that is up. */
  function render() {
    const session = game.session, aircraft = session ? session.aircraft : game.demo;
    const frame = renderer.draw({ camera: game.camera, time: game.time, aircraft, run: session ? session.run : null, particles: game.particles });
    frame.sheetScale = worldCanvas.height / (worldCanvas.clientHeight / Math.min(worldCanvas.clientWidth / 1280, worldCanvas.clientHeight / 800));
    const view = { mode: game.mode, time: game.time, frame, sunStrength: game.sunStrength, help: game.help, paused: game.paused };
    if (game.mode === 'title') view.menu = { missions: MISSIONS, selected: game.selected, records: game.records, time: game.time, soundOn: !audio.muted };
    if (game.mode === 'flight') {
      view.cockpit = game.cockpit && !aircraft.crashed;
      view.readings = readFlight(session, controls, frame, world);
      view.chart = { chart: world.groundTexture.chart, landSize: TERRAIN_SIZE, position: aircraft.position, heading: view.readings.heading, rings: session.run.rings, zones: session.run.zones };
      view.briefing = session.briefing > 0 && !session.run.over ? { mission: session.def, fade: Math.min(1, session.briefing) } : null;
    }
    if (game.mode === 'debrief') view.debrief = game.debrief;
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
  // Frame-rate governor: if frames average slower than about 48 a second, draw the 3D view at a
  // lower resolution, a step at a time; the HUD stays sharp.
  let last = performance.now(), averageFrame = 1 / 60, sinceChange = 0, quality = 1;
  const loop = (now) => {
    const elapsed = Math.max(0.001, (now - last) / 1000);
    update(Math.min(0.05, elapsed));
    last = now;
    if (elapsed < 0.25) averageFrame += (elapsed - averageFrame) * 0.05;
    sinceChange += elapsed;
    if (sinceChange > 2 && averageFrame > 1 / 48 && quality > 0.5) {
      quality = renderer.setQuality(quality * 0.85);
      sinceChange = 0;
    }
    render();
    requestAnimationFrame(loop);
  };
  update(1 / 60);
  requestAnimationFrame(loop);
}

boot().catch((error) => {
  document.getElementById('status').textContent = `Ternlight could not start: ${error.message}`;
  document.getElementById('status').className = 'failed';
  throw error;
});
