// Draws the Tern: hull, each control surface turned on its hinge by the pilot's inputs, the
// propeller (blades at idle, a blurred disc at speed) and its shadow thrown along the sun's rays.
import { compose, modelFromAxes, multiply, rotationX, rotationY, rotationZ, translation } from '../math/mat4.js';
import { SUN_DIRECTION } from '../world/sky.js';
import { createMesh, drawMesh, useProgram } from './glContext.js';

/** Matrix that slides every point along the sun's rays onto the plane through `point` with `normal`. */
function shadowProjection(point, normal) {
  const L = SUN_DIRECTION, facing = normal[0] * L[0] + normal[1] * L[1] + normal[2] * L[2];
  const offset = (normal[0] * point[0] + normal[1] * point[1] + normal[2] * point[2]) / facing;
  const m = new Float32Array(16);
  for (let column = 0; column < 3; column += 1) {
    for (let row = 0; row < 3; row += 1) m[column * 4 + row] = (column === row ? 1 : 0) - (L[row] * normal[column]) / facing;
  }
  m[12] = L[0] * offset; m[13] = L[1] * offset; m[14] = L[2] * offset; m[15] = 1;
  return m;
}

/** Where the sun's ray through the aircraft meets the land or the sea. */
function shadowFoot(aircraft, terrain) {
  const p = aircraft.position;
  let foot = [p[0], Math.max(terrain.heightAt(p[0], p[2]), 0), p[2]];
  for (let pass = 0; pass < 3; pass += 1) {
    const t = (p[1] - foot[1]) / SUN_DIRECTION[1];
    const x = p[0] - SUN_DIRECTION[0] * t, z = p[2] - SUN_DIRECTION[2] * t;
    foot = [x, Math.max(terrain.heightAt(x, z), 0), z];
  }
  const normal = foot[1] <= 0.01 ? [0, 1, 0] : terrain.normalAt(foot[0], foot[2]);
  return { foot, normal, drop: p[1] - foot[1] };
}

export function createAircraftPass(gl, shaders, tern) {
  const hull = createMesh(gl, tern.hull), propeller = createMesh(gl, tern.propeller), disc = createMesh(gl, tern.propellerDisc);
  const surfaces = tern.surfaces.map((surface) => ({ ...surface, mesh: createMesh(gl, surface.mesh) }));

  /** Model matrices of every part for the aircraft's present state. */
  function partMatrices(aircraft) {
    const body = modelFromAxes(aircraft.position, aircraft.right, aircraft.up, aircraft.forward);
    const parts = [{ mesh: hull, matrix: body }];
    for (const surface of surfaces) {
      const input = surface.drive === 'flaps' ? aircraft.flaps : aircraft.surfaces[surface.drive];
      const upright = surface.axis === 'y' ? rotationZ(Math.PI / 2) : rotationZ(surface.bank);
      parts.push({ mesh: surface.mesh, matrix: compose(body, translation(...surface.hinge), upright, rotationY(surface.sweep), rotationX(input * surface.gain)) });
    }
    const hub = multiply(body, translation(...tern.hub));
    return { parts, hub };
  }

  return {
    /** `fromInside` (the cockpit view) also draws inner faces, so the cowl hides what is behind it. */
    draw(frame, aircraft, terrain, fromInside = false) {
      const { parts, hub } = partMatrices(aircraft);
      if (fromInside) gl.disable(gl.CULL_FACE);
      const crashed = aircraft.crashed;
      const sunlight = terrain.sample(terrain.shade, aircraft.position[0], aircraft.position[2]) < 0.3 && aircraft.position[1] - terrain.heightAt(aircraft.position[0], aircraft.position[2]) < 40 ? 0.35 : 1;
      const u = useProgram(gl, shaders.single, frame);
      gl.uniform1f(u.uHaze, 1);
      gl.uniform1f(u.uGloss, 0.5);
      const soot = crashed ? 0.32 : 1;
      gl.uniform4f(u.uTint, soot, soot, soot, sunlight);
      for (const part of parts) {
        gl.uniformMatrix4fv(u.uModel, false, part.matrix);
        drawMesh(gl, part.mesh);
      }
      const blur = Math.min(1, Math.max(0, (aircraft.rpm - 0.08) / 0.16));
      if (blur < 1) {
        gl.uniformMatrix4fv(u.uModel, false, multiply(hub, rotationZ(aircraft.propellerAngle)));
        drawMesh(gl, propeller);
      }
      gl.enable(gl.CULL_FACE);
      return { hub, blur };
    },

    /** The propeller's blur: drawn late, with the other see-through things. */
    drawPropellerDisc(frame, aircraft, spin) {
      if (spin.blur <= 0 || aircraft.crashed) return;
      const u = useProgram(gl, shaders.light, frame);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.uniform1f(u.uSolid, 0);
      gl.uniform4f(u.uTint, 1, 1, 1, spin.blur * 0.85);
      gl.uniformMatrix4fv(u.uModel, false, multiply(spin.hub, rotationZ(frame.time * 9)));
      drawMesh(gl, disc);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
    },

    /** The shadow: every part flattened onto the ground, darkening each pixel once. */
    drawShadow(frame, aircraft, terrain) {
      const { foot, normal, drop } = shadowFoot(aircraft, terrain);
      const strength = 0.5 * Math.max(0, 1 - drop / 260);
      if (strength <= 0.01) return;
      const flatten = multiply(translation(normal[0] * 0.15, normal[1] * 0.15, normal[2] * 0.15), shadowProjection(foot, normal));
      const u = useProgram(gl, shaders.light, frame);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-4, -4);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.uniform1f(u.uSolid, 1);
      gl.uniform4f(u.uTint, 0.02, 0.03, 0.08, strength);
      for (const part of partMatrices(aircraft).parts) {
        gl.uniformMatrix4fv(u.uModel, false, multiply(flatten, part.matrix));
        drawMesh(gl, part.mesh);
      }
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.BLEND);
    },
  };
}
