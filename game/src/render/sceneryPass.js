// Draws everything that stands on the land with instancing: thousands of trees, the villages,
// hangars, the lighthouse, boats bobbing at anchor, clouds, and the turning windmill sails.
import { compose, rotationY, rotationZ, translation } from '../math/mat4.js';
import { attachInstances, createMesh, drawMesh, useProgram } from './glContext.js';

/** How each kind is drawn: whether its tint colours every face, takes ground shadow, bobs, how hazy. */
const KINDS = {
  pine: { tintAll: 1, shade: 1 }, oak: { tintAll: 1, shade: 1 }, house: { shade: 1 }, church: { shade: 1 },
  hangar: { shade: 1 }, tower: { shade: 1 }, lighthouse: { shade: 1 }, windmill: { shade: 1 }, haystack: { tintAll: 1, shade: 1 },
  boat: { bob: 0.35 }, cloud: { tintAll: 1, haze: 0.45 },
};

export function createSceneryPass(gl, shaders, models, scenery) {
  const meshes = [];
  for (const name of Object.keys(KINDS)) {
    if (!scenery.instances[name] || !scenery.instances[name].length) continue;
    meshes.push({ ...KINDS[name], name, mesh: attachInstances(gl, createMesh(gl, models[name]), scenery.instances[name]) });
  }
  const sails = createMesh(gl, models.windmillSails);
  return {
    draw(frame, groundTexture) {
      const u = useProgram(gl, shaders.instanced, frame);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, groundTexture);
      gl.uniform1i(u.uGround, 0);
      gl.uniform1f(u.uGloss, 0);
      for (const kind of meshes) {
        gl.uniform1f(u.uTintAll, kind.tintAll || 0);
        gl.uniform1f(u.uGroundShade, kind.shade || 0);
        gl.uniform1f(u.uBob, kind.bob || 0);
        gl.uniform1f(u.uHaze, kind.haze || 1);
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
