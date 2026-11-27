// Mission markers in the world: beacon rings with their glow and a pillar of light to the ground,
// drop zones painted on the land, and mail sacks tumbling down.
import { compose, modelFromAxes, rotationX, rotationY, scaling, translation } from '../math/mat4.js';
import { cross } from '../math/vec3.js';
import { createMesh, drawMesh, useProgram } from './glContext.js';

const GOLD = [1, 0.72, 0.14], WAITING = [0.36, 0.82, 0.86], FUEL = [0.36, 1, 0.42];

// Colour, glow and pulse of a ring that is still to be flown; null for one that is done.
function ringLook(ring, time) {
  if (ring.state !== 'next' && ring.state !== 'waiting') return null;
  if (ring.kind === 'fuel') return { colour: FUEL, glow: 0.45, size: ring.radius * (1 + 0.03 * Math.sin(time * 3)), pillar: true };
  if (ring.state === 'next') return { colour: GOLD, glow: 0.45, size: ring.radius * (1 + 0.04 * Math.sin(time * 5)), pillar: true };
  return { colour: WAITING, glow: 0.16, size: ring.radius };
}

export function createBeaconPass(gl, shaders, models) {
  const hoop = createMesh(gl, models.hoop), halo = createMesh(gl, models.hoopGlow), pillar = createMesh(gl, models.lightPillar);
  const groundRing = createMesh(gl, models.groundRing), sack = createMesh(gl, models.mailSack);
  const ringMatrix = (ring, size) => modelFromAxes(ring.position, cross(ring.axis, [0, 1, 0]), [0, 1, 0], ring.axis, size);
  const place = (u, mesh, matrix, colour, strength) => {
    gl.uniform4f(u.uTint, colour[0], colour[1], colour[2], strength);
    gl.uniformMatrix4fv(u.uModel, false, matrix);
    drawMesh(gl, mesh);
  };

  return {
    // Solid parts: the hoops themselves, the painted zones and the sacks.
    drawSolid(frame, run) {
      const u = useProgram(gl, shaders.single, frame);
      gl.uniform1f(u.uHaze, 0.5);
      gl.uniform1f(u.uGloss, 0);
      gl.disable(gl.CULL_FACE);
      for (const ring of run.rings) {
        const look = ringLook(ring, frame.time);
        if (look) place(u, hoop, ringMatrix(ring, look.size), look.colour, 1);
      }
      for (const zone of run.zones) {
        for (const size of [1, 0.24]) place(u, groundRing, compose(translation(zone.x, zone.y + 2.2, zone.z), scaling(zone.radius * size, 1, zone.radius * size)), zone.delivered ? FUEL : GOLD, 1);
      }
      gl.enable(gl.CULL_FACE);
      for (const item of run.sacks) {
        place(u, sack, compose(translation(...item.position), rotationY(item.spin * 0.7), rotationX(item.landed ? 0 : item.spin), scaling(1.5, 1.5, 1.5)), [1, 1, 1], 1);
      }
    },

    // Light: halos round the rings, pillars under the next ring and over each open zone.
    drawLight(frame, run) {
      const u = useProgram(gl, shaders.light, frame);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.uniform1f(u.uSolid, 0);
      for (const ring of run.rings) {
        const look = ringLook(ring, frame.time), p = ring.position;
        if (!look) continue;
        place(u, halo, ringMatrix(ring, look.size), look.colour, look.glow);
        if (look.pillar) place(u, pillar, compose(translation(p[0], p[1] - ring.radius, p[2]), scaling(2.2, -(p[1] - ring.radius) - 5, 2.2)), look.colour, 0.3);
      }
      for (const zone of run.zones) {
        if (!zone.delivered) place(u, pillar, compose(translation(zone.x, zone.y, zone.z), scaling(7, 260, 7)), GOLD, 0.4);
      }
    },
  };
}
