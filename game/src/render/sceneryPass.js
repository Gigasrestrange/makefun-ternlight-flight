// Draws everything that stands on the land with instancing: thousands of trees, the villages,
// hangars, the lighthouse, boats bobbing at anchor, clouds, and the turning windmill sails.
import { compose, rotationY, rotationZ, translation } from '../math/mat4.js';
import { createMesh, drawMesh, useProgram } from './glContext.js';

// Per kind: [tint every face, take the ground's shadow, bob on the swell, haze strength].
const KINDS = {
  pine: [1, 1, 0, 1], oak: [1, 1, 0, 1], house: [0, 1, 0, 1], church: [0, 1, 0, 1], hangar: [0, 1, 0, 1], tower: [0, 1, 0, 1],
  lighthouse: [0, 1, 0, 1], windmill: [0, 1, 0, 1], boat: [0, 0, 0.35, 1], cloud: [1, 0, 0, 0.45],
};

export function createSceneryPass(gl, shaders, models, scenery) {
  const kinds = Object.keys(KINDS).filter((name) => scenery.instances[name].length)
    .map((name) => ({ style: KINDS[name], mesh: createMesh(gl, models[name], [3, 3, 4], scenery.instances[name]) }));
  const sails = createMesh(gl, models.windmillSails);
  return {
    draw(frame) {
      const u = useProgram(gl, shaders.instanced, frame);
      gl.uniform1f(u.uGloss, 0);
      for (const kind of kinds) {
        gl.uniform3f(u.uStyle, kind.style[0], kind.style[1], kind.style[2]);
        gl.uniform1f(u.uHaze, kind.style[3]);
        drawMesh(gl, kind.mesh);
      }
      const s = useProgram(gl, shaders.single, frame);
      gl.uniform1f(s.uHaze, 1);
      gl.uniform1f(s.uGloss, 0);
      gl.uniform4f(s.uTint, 1, 1, 1, 1);
      for (const mill of scenery.windmills) {
        gl.uniformMatrix4fv(s.uModel, false, compose(translation(mill.x, mill.y + 18.2, mill.z), rotationY(mill.yaw), translation(0, 0, -4.4), rotationZ(frame.time * 0.7 + mill.phase)));
        drawMesh(gl, sails);
      }
    },
  };
}
