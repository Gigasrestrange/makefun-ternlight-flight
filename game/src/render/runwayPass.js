// Runways and aprons: asphalt laid over the levelled airfields. The shader paints centreline
// dashes, edge lines, threshold bars, touchdown marks and rubber streaks from runway metres.
import { runwayPoint } from '../world/airfields.js';
import { createMesh, createProgram, drawMesh, useProgram } from './glContext.js';
import { HEADER } from './shaderLibrary.js';

const VERTEX = `${HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aSurface;
uniform mat4 uViewProjection;
out vec3 vWorld;
out vec3 vSurface;
void main() {
  vWorld = aPosition;
  vSurface = aSurface;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`;

// vSurface: x metres from the centreline, y metres from the runway's middle, z half its length
// (negative z marks apron and taxiway, which carry only a yellow guide line).
const FRAGMENT = `${HEADER}
in vec3 vWorld;
in vec3 vSurface;
uniform float uHalfWidth;
out vec4 fragColour;
float bar(float value, float centre, float halfWidth) {
  float edge = fwidth(value) * 0.75;
  return 1.0 - smoothstep(halfWidth - edge, halfWidth + edge, abs(value - centre));
}
void main() {
  float across = vSurface.x, fromEnd = vSurface.z - abs(vSurface.y);
  float grain = valueNoise(vWorld.xz * 0.9) * 0.5 + valueNoise(vWorld.xz * 0.12) * 0.5;
  vec3 asphalt = vec3(0.36, 0.35, 0.35) * (0.8 + 0.4 * grain);
  if (vSurface.z > 0.0) {
    float paint = bar(abs(across), uHalfWidth - 1.3, 0.45);
    paint = max(paint, bar(across, 0.0, 0.45) * step(0.42, fract(vSurface.y / 50.0)) * step(60.0, fromEnd));
    paint = max(paint, bar(fract(across / 3.6), 0.5, 0.3) * step(abs(across), uHalfWidth - 3.0) * bar(fromEnd, 20.0, 12.0));
    paint = max(paint, bar(abs(across), 6.5, 2.0) * max(bar(fromEnd, 150.0, 14.0), bar(fromEnd, 240.0, 9.0)));
    float rubber = bar(abs(across), 3.2, 2.2) * smoothstep(60.0, 150.0, fromEnd) * (1.0 - smoothstep(210.0, 330.0, fromEnd));
    asphalt = mix(asphalt * (1.0 - 0.4 * rubber * (0.6 + 0.4 * grain)), vec3(0.95, 0.93, 0.86) * (0.85 + 0.15 * grain), paint * 0.92);
  } else {
    asphalt = mix(asphalt * 1.25, vec3(0.9, 0.75, 0.2), bar(across, 0.0, 0.25) * 0.85);
  }
  vec3 colour = lightSurface(asphalt, vec3(0.0, 1.0, 0.0), cloudShade(vWorld.xz), 0.0);
  fragColour = vec4(applyHaze(colour, vWorld, 1.0), 1.0);
}`;

export function createRunwayPass(gl, airfieldSites) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const strips = airfieldSites.map(({ field, side }) => {
    const data = [], half = field.length / 2, w = field.width / 2;
    // Two triangles for a rectangle given in runway coordinates, lifted a hand above the grass.
    const slab = (along0, along1, across0, across1, kind) => {
      const corner = (along, across) => [...runwayPoint(field, along, across, 0.12), kind > 0 ? across : across - (across0 + across1) / 2, along, kind];
      const a = corner(along0, across0), b = corner(along1, across0), c = corner(along1, across1), d = corner(along0, across1);
      data.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    for (let s = -half; s < half; s += field.length / 12) slab(s, s + field.length / 12, -w, w, half);
    slab(14, 28, Math.min(side * w, side * 62), Math.max(side * w, side * 62), -1);
    slab(-70, 130, Math.min(side * 62, side * 104), Math.max(side * 62, side * 104), -1);
    return { mesh: createMesh(gl, new Float32Array(data), [3, 3]), halfWidth: w };
  });
  return {
    draw(frame) {
      const u = useProgram(gl, shader, frame);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -2);
      for (const strip of strips) {
        gl.uniform1f(u.uHalfWidth, strip.halfWidth);
        drawMesh(gl, strip.mesh);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.CULL_FACE);
    },
  };
}
