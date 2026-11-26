// The frame: builds the camera matrices and runs every pass in order, far to near, solid to light.
import { invert, multiply, perspective, viewFromAxes } from '../math/mat4.js';
import { buildTern } from '../model/aircraftModel.js';
import { buildSceneryModels } from '../model/sceneryModels.js';
import { createContext } from './glContext.js';
import { createLitShaders } from './litShaders.js';
import { createSkyPass } from './skyPass.js';
import { createTerrainPass } from './terrainPass.js';
import { createWaterPass } from './waterPass.js';
import { createSceneryPass } from './sceneryPass.js';
import { createRunwayPass } from './runwayPass.js';
import { createAircraftPass } from './aircraftPass.js';
import { createBeaconPass } from './beaconPass.js';
import { createParticlePass } from './particlePass.js';

const FAR_PLANE = 60000;

/** Set up WebGL and every pass for a world ({ terrain, scenery, groundTexture }). */
export function createRenderer(canvas, world, pixelRatioLimit = 1.5) {
  const gl = createContext(canvas);
  const shaders = createLitShaders(gl);
  const models = buildSceneryModels();
  const sky = createSkyPass(gl);
  const terrain = createTerrainPass(gl, world.terrain, world.groundTexture);
  const water = createWaterPass(gl);
  const scenery = createSceneryPass(gl, shaders, models, world.scenery);
  const runways = createRunwayPass(gl, world.scenery.airfieldSites);
  const aircraftPass = createAircraftPass(gl, shaders, buildTern());
  const beacons = createBeaconPass(gl, shaders, models);
  const particles = createParticlePass(gl);

  // Render scale, 1 at full sharpness: main.js lowers it when frames run slow.
  let quality = 1;

  function resize() {
    const ratio = Math.min(globalThis.devicePixelRatio || 1, pixelRatioLimit) * quality;
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio)), height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  }

  /** Camera matrices and the values every pass shares this frame. */
  function frameFor(camera, time) {
    const aspect = canvas.width / canvas.height;
    const projection = perspective(camera.fieldOfView, aspect, camera.near, FAR_PLANE);
    const viewProjection = multiply(projection, viewFromAxes(camera.eye, camera.right, camera.up, camera.forward));
    return { viewProjection, inverseViewProjection: invert(viewProjection), eye: camera.eye, time, pixelScale: canvas.height * projection[5] * 0.5, aspect };
  }

  return {
    gl,
    /** Set the render scale (0.5 to 1) and return it. */
    setQuality(value) {
      quality = Math.min(1, Math.max(0.5, value));
      return quality;
    },
    /**
     * Draw one frame of `scene`: { camera, time, aircraft, run, particles }. `run` may be null
     * (no mission markers). Returns the frame, whose matrices the HUD uses to place its markers.
     */
    draw(scene) {
      resize();
      const frame = frameFor(scene.camera, scene.time);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearStencil(0);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      sky.draw(frame);
      terrain.draw(frame);
      runways.draw(frame);
      scenery.draw(frame, terrain.groundTexture);
      if (scene.run) beacons.drawSolid(frame, scene.run);
      // From the cockpit the airframe is drawn with its own near plane, just ahead of the
      // windscreen: the cowl and propeller stay, the cabin walls round the pilot's head go.
      const inside = !!scene.camera.bodyNear;
      const bodyFrame = inside ? frameFor({ ...scene.camera, near: scene.camera.bodyNear }, scene.time) : frame;
      const spin = aircraftPass.draw(bodyFrame, scene.aircraft, world.terrain, inside);
      gl.disable(gl.CULL_FACE);
      water.draw(frame);
      gl.enable(gl.CULL_FACE);
      aircraftPass.drawShadow(frame, scene.aircraft, world.terrain);
      if (scene.run) beacons.drawLight(frame, scene.run);
      particles.draw(frame, scene.particles);
      aircraftPass.drawPropellerDisc(bodyFrame, scene.aircraft, spin);
      return frame;
    },
  };
}
