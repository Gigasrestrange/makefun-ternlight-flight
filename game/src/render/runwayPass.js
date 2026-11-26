// Runways and aprons: asphalt laid over the levelled airfields, with centreline dashes, threshold
// bars, touchdown marks, rubber streaks and edge lights, all drawn by the shader from runway metres.
import { runwayPoint } from '../world/airfields.js';
import { createProgram, useProgram } from './glContext.js';
import { HEADER, LIGHTING, NOISE, SKY } from './shaderLibrary.js';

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

// vSurface: x = metres from the centreline, y = metres from the runway's middle, z = half length
// (negative z marks apron and taxiway, which carry no paint).
const FRAGMENT = `${HEADER}${NOISE}${SKY}${LIGHTING}
in vec3 vWorld;
in vec3 vSurface;
uniform vec3 uCamera;
uniform float uHalfWidth;
uniform float uTime;
out vec4 fragColour;
float bar(float value, float centre, float halfWidth) {
  float edge = fwidth(value) * 0.75;
  return 1.0 - smoothstep(halfWidth - edge, halfWidth + edge, abs(value - centre));
}
void main() {
  float across = vSurface.x, along = vSurface.y, halfLength = vSurface.z;
  float grain = valueNoise(vWorld.xz * 0.9) * 0.5 + valueNoise(vWorld.xz * 0.12) * 0.5;
  vec3 asphalt = vec3(0.3, 0.3, 0.31) * (0.82 + 0.36 * grain);
  float glow = 0.0;
  if (halfLength > 0.0) {
    float fromEnd = halfLength - abs(along);
    float paint = bar(abs(across), uHalfWidth - 1.3, 0.45);
    paint = max(paint, bar(across, 0.0, 0.45) * step(0.42, fract(along / 50.0)) * step(60.0, fromEnd));
    float keys = bar(fract(across / 3.6), 0.5, 0.3) * step(abs(across), uHalfWidth - 3.0);
    paint = max(paint, keys * bar(fromEnd, 20.0, 12.0));
    paint = max(paint, bar(abs(across), 6.5, 2.0) * max(bar(fromEnd, 150.0, 14.0), bar(fromEnd, 240.0, 9.0)));
    float rubber = bar(abs(across), 3.2, 2.2) * smoothstep(60.0, 150.0, fromEnd) * (1.0 - smoothstep(210.0, 330.0, fromEnd));
    asphalt *= 1.0 - 0.38 * rubber * (0.6 + 0.4 * grain);
    asphalt = mix(asphalt, vec3(0.93, 0.92, 0.86) * (0.85 + 0.15 * grain), paint * 0.92);
    float lamp = bar(abs(across), uHalfWidth - 0.35, 0.3) * bar(fract(along / 40.0), 0.5, 0.012 + 0.2 / 40.0);
    float endLamp = bar(fromEnd, 0.5, 0.35) * bar(fract(across / 3.0), 0.5, 0.12);
    glow = max(lamp, endLamp);
    asphalt = mix(asphalt, along * endLamp > 0.0 ? vec3(1.0, 0.25, 0.15) : endLamp > 0.0 ? vec3(0.3, 1.0, 0.4) : vec3(1.0, 0.9, 0.62), glow);
  } else {
    asphalt = vec3(0.4, 0.4, 0.4) * (0.85 + 0.3 * grain);
    asphalt = mix(asphalt, vec3(0.9, 0.75, 0.2), bar(across, 0.0, 0.25) * step(halfLength, -1.5) * 0.85);
  }
  vec3 colour = lightSurface(asphalt, vec3(0.0, 1.0, 0.0), 1.0, glow);
  fragColour = vec4(applyHaze(colour, vWorld, uCamera, 1.0), 1.0);
}`;

/** Two triangles for a rectangle given in runway coordinates, lifted a hand above the grass. */
function slab(field, along0, along1, across0, across1, lift, kind, out) {
  const corner = (along, across) => {
    const p = runwayPoint(field, along, across, lift);
    const surface = kind > 0 ? [across, along, kind] : [across - (across0 + across1) / 2, along, kind];
    return [p[0], p[1], p[2], ...surface];
  };
  const a = corner(along0, across0), b = corner(along1, across0), c = corner(along1, across1), d = corner(along0, across1);
  out.push(...a, ...b, ...c, ...a, ...c, ...d);
}

export function createRunwayPass(gl, airfieldSites) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const strips = airfieldSites.map(({ field, side }) => {
    const data = [];
    const half = field.length / 2, w = field.width / 2;
    for (let s = -half; s < half; s += field.length / 12) slab(field, s, s + field.length / 12, -w, w, 0.12, half, data);
    // A taxiway from the runway's middle to the apron, and the apron in front of the hangars.
    const near = side * w, far = side * 62;
    slab(field, 14, 28, Math.min(near, far), Math.max(near, far), 0.1, -2, data);
    slab(field, -70, 130, Math.min(side * 62, side * 104), Math.max(side * 62, side * 104), 0.1, -1, data);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindVertexArray(null);
    return { vao, count: data.length / 6, halfWidth: w };
  });
  return {
    draw(frame) {
      const u = useProgram(gl, shader, frame);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -2);
      for (const strip of strips) {
        gl.uniform1f(u.uHalfWidth, strip.halfWidth);
        gl.bindVertexArray(strip.vao);
        gl.drawArrays(gl.TRIANGLES, 0, strip.count);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.CULL_FACE);
    },
  };
}
