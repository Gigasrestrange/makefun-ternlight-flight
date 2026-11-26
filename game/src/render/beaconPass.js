// Mission markers in the world: beacon rings with their glow and a pillar of light to the ground,
// drop zones painted on the land, and mail sacks tumbling down.
import { compose, modelFromAxes, rotationX, rotationY, scaling, translation } from '../math/mat4.js';
import { cross } from '../math/vec3.js';
import { createMesh, drawMesh, useProgram } from './glContext.js';

const GOLD = [1, 0.74, 0.16];
const WAITING = [0.36, 0.82, 0.86];
const FUEL = [0.36, 1, 0.42];

function ringLook(ring, time) {
  if (ring.kind === 'fuel') return { colour: FUEL, glow: 0.45, pulse: 1 + 0.03 * Math.sin(time * 3) };
  if (ring.state === 'next') return { colour: GOLD, glow: 0.42, pulse: 1 + 0.04 * Math.sin(time * 5) };
  return { colour: WAITING, glow: 0.16, pulse: 1 };
}

export function createBeaconPass(gl, shaders, models) {
  const hoop = createMesh(gl, models.hoop), halo = createMesh(gl, models.hoopGlow), pillar = createMesh(gl, models.lightPillar);
  const groundRing = createMesh(gl, models.groundRing), sack = createMesh(gl, models.mailSack);

  const ringMatrix = (ring, size) => modelFromAxes(ring.position, cross(ring.axis, [0, 1, 0]), [0, 1, 0], ring.axis, size);
  const live = (ring) => ring.state === 'next' || ring.state === 'waiting';

  return {
    /** Solid parts: the hoops themselves, the painted zones and the sacks. */
    drawSolid(frame, run) {
      const u = useProgram(gl, shaders.single, frame);
      gl.uniform1f(u.uHaze, 0.5);
      gl.uniform1f(u.uGloss, 0);
      gl.disable(gl.CULL_FACE);
      for (const ring of run.rings) {
        if (!live(ring)) continue;
        const look = ringLook(ring, frame.time);
        gl.uniform4f(u.uTint, look.colour[0], look.colour[1], look.colour[2], 1);
        gl.uniformMatrix4fv(u.uModel, false, ringMatrix(ring, ring.radius * look.pulse));
        drawMesh(gl, hoop);
      }
      for (const zone of run.zones) {
        const colour = zone.delivered ? FUEL : GOLD;
        gl.uniform4f(u.uTint, colour[0], colour[1], colour[2], 1);
        for (const size of [1, 0.24]) {
          gl.uniformMatrix4fv(u.uModel, false, compose(translation(zone.x, zone.y + 2.2, zone.z), scaling(zone.radius * size, 1, zone.radius * size)));
          drawMesh(gl, groundRing);
        }
      }
      gl.enable(gl.CULL_FACE);
      gl.uniform4f(u.uTint, 1, 1, 1, 1);
      gl.uniform1f(u.uHaze, 1);
      for (const item of run.sacks) {
        const p = item.position;
        gl.uniformMatrix4fv(u.uModel, false, compose(translation(p[0], p[1], p[2]), rotationY(item.spin * 0.7), rotationX(item.landed ? 0 : item.spin), scaling(1.5, 1.5, 1.5)));
        drawMesh(gl, sack);
      }
    },

    /** Light: halos round the rings and pillars under the next ring and over each open zone. */
    drawLight(frame, run) {
      const u = useProgram(gl, shaders.light, frame);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.uniform1f(u.uSolid, 0);
      for (const ring of run.rings) {
        if (!live(ring)) continue;
        const look = ringLook(ring, frame.time);
        gl.uniform4f(u.uTint, look.colour[0], look.colour[1], look.colour[2], look.glow);
        gl.uniformMatrix4fv(u.uModel, false, ringMatrix(ring, ring.radius * look.pulse));
        drawMesh(gl, halo);
        if (ring.state === 'next' || ring.kind === 'fuel') {
          const p = ring.position;
          gl.uniform4f(u.uTint, look.colour[0], look.colour[1], look.colour[2], 0.3);
          gl.uniformMatrix4fv(u.uModel, false, compose(translation(p[0], p[1] - ring.radius, p[2]), scaling(2.2, -(p[1] - ring.radius) - 5, 2.2)));
          drawMesh(gl, pillar);
        }
      }
      for (const zone of run.zones) {
        if (zone.delivered) continue;
        gl.uniform4f(u.uTint, GOLD[0], GOLD[1], GOLD[2], 0.4);
        gl.uniformMatrix4fv(u.uModel, false, compose(translation(zone.x, zone.y, zone.z), scaling(7, 260, 7)));
        drawMesh(gl, pillar);
      }
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
  };
}
