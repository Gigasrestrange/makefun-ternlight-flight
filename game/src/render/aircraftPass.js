// Draws the Tern: hull, each control surface turned on its hinge by the pilot's inputs, the
// propeller (blades at idle, a blurred disc at speed) and its shadow thrown along the sun's rays.
import { compose, modelFromAxes, multiply, rotationX, rotationY, rotationZ, translation } from '../math/mat4.js';
import { SUN_DIRECTION } from '../world/sky.js';
import { createMesh, drawMesh, useProgram } from './glContext.js';

// Matrix that slides every point along the sun's rays onto the plane through `point` with `normal`.
function shadowProjection(point, normal) {
  const L = SUN_DIRECTION, facing = normal[0] * L[0] + normal[1] * L[1] + normal[2] * L[2];
  const offset = (normal[0] * point[0] + normal[1] * point[1] + normal[2] * point[2]) / facing;
  const m = new Float32Array(16);
  for (let column = 0; column < 3; column += 1) {
    for (let row = 0; row < 3; row += 1) m[column * 4 + row] = (column === row ? 1 : 0) - (L[row] * normal[column]) / facing;
    m[12 + column] = L[column] * offset + normal[column] * 0.15;
  }
  m[15] = 1;
  return m;
}

// Where the sun's ray through the aircraft meets the land or the sea.
function shadowFoot(aircraft, terrain) {
  const p = aircraft.position;
  let foot = p;
  for (let pass = 0; pass < 4; pass += 1) {
    const t = pass ? (p[1] - foot[1]) / SUN_DIRECTION[1] : 0;
    const x = p[0] - SUN_DIRECTION[0] * t, z = p[2] - SUN_DIRECTION[2] * t;
    foot = [x, Math.max(terrain.heightAt(x, z), 0), z];
  }
  return { foot, normal: foot[1] <= 0.01 ? [0, 1, 0] : terrain.normalAt(foot[0], foot[2]), drop: p[1] - foot[1] };
}

export function createAircraftPass(gl, shaders, tern) {
  const hull = createMesh(gl, tern.hull), propeller = createMesh(gl, tern.propeller), disc = createMesh(gl, tern.propellerDisc);
  const surfaces = tern.surfaces.map((surface) => ({ ...surface, mesh: createMesh(gl, surface.mesh) }));

  // Meshes and model matrices of every solid part for the aircraft's present state.
  function parts(aircraft) {
    const body = modelFromAxes(aircraft.position, aircraft.right, aircraft.up, aircraft.forward);
    const list = [{ mesh: hull, matrix: body }];
    for (const surface of surfaces) {
      const input = surface.drive === 'flaps' ? aircraft.flaps : aircraft.surfaces[surface.drive];
      const upright = rotationZ(surface.axis === 'y' ? Math.PI / 2 : surface.bank);
      list.push({ mesh: surface.mesh, matrix: compose(body, translation(...surface.hinge), upright, rotationY(surface.sweep), rotationX(input * surface.gain)) });
    }
    const hub = multiply(body, translation(...tern.hub));
    if (aircraft.rpm < 0.24) list.push({ mesh: propeller, matrix: multiply(hub, rotationZ(aircraft.propellerAngle)) });
    return { list, hub };
  }

  function drawParts(u, list, flatten) {
    for (const part of list) {
      gl.uniformMatrix4fv(u.uModel, false, flatten ? multiply(flatten, part.matrix) : part.matrix);
      drawMesh(gl, part.mesh);
    }
  }

  return {
    // `fromInside` (the cockpit view) also draws inner faces, so the cowl hides what is behind it.
    draw(frame, aircraft, sunlight, fromInside) {
      const u = useProgram(gl, shaders.single, frame), soot = aircraft.crashed ? 0.3 : 1;
      gl.uniform1f(u.uHaze, 1);
      gl.uniform1f(u.uGloss, 0.55);
      gl.uniform4f(u.uTint, soot, soot, soot, sunlight);
      if (fromInside) gl.disable(gl.CULL_FACE);
      drawParts(u, parts(aircraft).list);
      gl.enable(gl.CULL_FACE);
    },

    // The propeller's blur: drawn late, with the other see-through things.
    drawPropellerDisc(frame, aircraft) {
      const blur = Math.min(1, (aircraft.rpm - 0.08) / 0.16);
      if (blur <= 0 || aircraft.crashed) return;
      const u = useProgram(gl, shaders.light, frame);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u.uSolid, 0);
      gl.uniform4f(u.uTint, 1, 1, 1, blur * 0.85);
      gl.uniformMatrix4fv(u.uModel, false, multiply(parts(aircraft).hub, rotationZ(frame.time * 9)));
      drawMesh(gl, disc);
    },

    // The shadow: every part flattened onto the ground, darkening each pixel once.
    drawShadow(frame, aircraft, terrain) {
      const { foot, normal, drop } = shadowFoot(aircraft, terrain), strength = 0.55 * Math.max(0, 1 - drop / 320);
      if (strength <= 0.01) return;
      const u = useProgram(gl, shaders.light, frame);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-4, -4);
      gl.uniform1f(u.uSolid, 1);
      gl.uniform4f(u.uTint, 0.02, 0.03, 0.08, strength);
      drawParts(u, parts(aircraft).list, shadowProjection(foot, normal));
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.STENCIL_TEST);
    },
  };
}
