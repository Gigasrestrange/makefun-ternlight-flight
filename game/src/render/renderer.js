// The frame: builds the camera matrices and runs every pass in order, solid things first, then
// everything made of light, shadow or smoke.
import { multiply, perspective, viewFromAxes } from '../math/mat4.js';
import { createContext, createTexture } from './glContext.js';
import { createLitShaders } from './litShaders.js';
import { createSkyPass } from './skyPass.js';
import { createTerrainPass } from './terrainPass.js';
import { createWaterPass } from './waterPass.js';
import { createSceneryPass } from './sceneryPass.js';
import { createRunwayPass } from './runwayPass.js';
import { createAircraftPass } from './aircraftPass.js';
import { createBeaconPass } from './beaconPass.js';
import { createParticlePass } from './particlePass.js';
import { buildTern } from '../model/aircraftModel.js';
import { buildSceneryModels } from '../model/sceneryModels.js';

const FAR_PLANE = 60000;

// Set up WebGL and every pass for a world ({ terrain, scenery, groundTexture }).
export function createRenderer(canvas, world, pixelRatioLimit = 1.5) {
  const gl = createContext(canvas), shaders = createLitShaders(gl), models = buildSceneryModels();
  const ground = createTexture(gl, world.groundTexture.size, world.groundTexture.pixels, true);
  const masks = createTexture(gl, world.terrain.row, world.groundTexture.masks, false);
  const sky = createSkyPass(gl), terrain = createTerrainPass(gl, world.terrain), water = createWaterPass(gl);
  const scenery = createSceneryPass(gl, shaders, models, world.scenery), runways = createRunwayPass(gl, world.scenery.airfieldSites);
  const aircraftPass = createAircraftPass(gl, shaders, buildTern()), beacons = createBeaconPass(gl, shaders, models);
  const particles = createParticlePass(gl, world.scenery.lamps);
  // Render scale, 1 at full sharpness: the frame-rate governor in main.js lowers it when frames run slow.
  let quality = 1;

  // Camera matrices and the values every pass shares this frame.
  function frameFor(camera, time, near) {
    const projection = perspective(camera.fieldOfView, canvas.width / canvas.height, near, FAR_PLANE);
    const viewProjection = multiply(projection, viewFromAxes(camera.eye, camera.right, camera.up, camera.forward));
    return { viewProjection, eye: camera.eye, time, pixelScale: canvas.height * projection[5] * 0.5, aspect: canvas.width / canvas.height };
  }

  return {
    setQuality(value) {
      quality = Math.min(1, Math.max(0.5, value));
      return quality;
    },

    // Draw one frame of `scene`: { camera, time, aircraft, run, particles }; `run` may be null.
    // Returns the frame, whose matrices the HUD uses to place its markers.
    draw(scene) {
      const ratio = Math.min(globalThis.devicePixelRatio || 1, pixelRatioLimit) * quality;
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio)), height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const { camera, aircraft, run } = scene, frame = frameFor(camera, scene.time, camera.near);
      gl.viewport(0, 0, width, height);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      [ground, masks].forEach((texture, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
      });
      sky.draw(frame, camera);
      terrain.draw(frame);
      runways.draw(frame);
      scenery.draw(frame);
      if (run) beacons.drawSolid(frame, run);
      // From the cockpit the airframe gets its own near plane, just ahead of the windscreen: the
      // cowl and propeller stay, the cabin walls round the pilot's head go.
      const bodyFrame = camera.bodyNear ? frameFor(camera, scene.time, camera.bodyNear) : frame;
      const p = aircraft.position, low = p[1] - world.terrain.heightAt(p[0], p[2]) < 60;
      aircraftPass.draw(bodyFrame, aircraft, low ? 0.3 + 0.7 * world.terrain.sample(world.terrain.shade, p[0], p[2]) : 1, !!camera.bodyNear);
      water.draw(frame);
      // Light, shadow and smoke: blended over the scene without writing depth.
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      aircraftPass.drawShadow(frame, aircraft, world.terrain);
      if (run) beacons.drawLight(frame, run);
      particles.draw(frame, scene.particles);
      aircraftPass.drawPropellerDisc(bodyFrame, aircraft);
      gl.depthMask(true);
      return frame;
    },
  };
}
