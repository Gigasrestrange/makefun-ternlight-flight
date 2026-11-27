// The land: the height grid as one indexed mesh. Colour comes from the baked ground texture, with
// ploughed fields redrawn crisp from the farm mask, grass and rock grain added up close, facets
// from screen-space normals, the low sun's light under cloud shadow, and haze.
import { createProgram, useProgram } from './glContext.js';
import { FIELDS_GLSL } from '../world/fields.js';
import { HEADER } from './shaderLibrary.js';

const VERTEX = `${HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProjection;
out vec3 vWorld;
out vec3 vNormal;
void main() {
  vWorld = aPosition;
  vNormal = aNormal;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`;

const FRAGMENT = `${HEADER}${FIELDS_GLSL}
in vec3 vWorld;
in vec3 vNormal;
uniform sampler2D uGround;
uniform sampler2D uMasks;
out vec4 fragColour;
void main() {
  vec2 uv = vWorld.xz / LAND_SIZE + 0.5;
  vec4 ground = texture(uGround, uv);
  vec4 mask = texture(uMasks, uv);
  float range = length(vWorld - uCamera), close = exp(-range / 500.0);
  vec3 facet = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 normal = normalize(mix(normalize(vNormal), facet.y < 0.0 ? -facet : facet, 0.5));
  vec3 albedo = mix(ground.rgb, fieldColour(vWorld.xz, range), smoothstep(0.45, 0.55, mask.r));
  // Grain: tufts and stones near the eye, broad mottling farther off, strata on steep rock.
  float grain = valueNoise(vWorld.xz * 0.19) * 0.5 + valueNoise(vWorld.xz * 0.9) * 0.3 + valueNoise(vWorld.xz * 3.7) * 0.2;
  albedo *= mix(1.0, 0.72 + 0.56 * grain, close) * (0.93 + 0.14 * valueNoise(vWorld.xz * 0.012));
  albedo *= 1.0 - 0.16 * smoothstep(0.75, 0.55, normal.y) * step(0.5, fract(vWorld.y * 0.07 + grain * 0.6));
  vec3 colour = lightSurface(albedo, normal, ground.a * cloudShade(vWorld.xz), 0.0);
  fragColour = vec4(applyHaze(colour, vWorld, 1.0), 1.0);
}`;

export function createTerrainPass(gl, terrain) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const row = terrain.row, cells = row - 1;
  const vertices = new Float32Array(row * row * 6), indices = new Uint32Array(cells * cells * 6);
  for (let k = 0; k < row * row; k += 1) {
    vertices.set([(k % row) * terrain.step - terrain.half, terrain.heights[k], Math.floor(k / row) * terrain.step - terrain.half], k * 6);
    vertices.set(terrain.normals.subarray(k * 3, k * 3 + 3), k * 6 + 3);
  }
  for (let j = 0, n = 0; j < cells; j += 1) {
    for (let i = 0; i < cells; i += 1, n += 6) {
      const a = j * row + i;
      indices.set([a, a + row, a + 1, a + 1, a + row, a + row + 1], n);
    }
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  for (const slot of [0, 1]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 24, slot * 12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {
    draw(frame) {
      useProgram(gl, shader, frame);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    },
  };
}
