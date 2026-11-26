// The shaders for solid models: one for many instances standing on the land (trees, houses,
// clouds), one for a single model under its own matrix (the aircraft, sails, sacks), and one for
// things made of light or shadow (beacon glow, light pillars, the propeller blur, the shadow).
import { createProgram } from './glContext.js';
import { HEADER, LIGHTING, SKY } from './shaderLibrary.js';

const INSTANCED_VERTEX = `${HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColour;
layout(location = 3) in vec4 iPlace;
layout(location = 4) in vec4 iLook;
uniform mat4 uViewProjection;
uniform sampler2D uGround;
uniform float uTintAll;
uniform float uGroundShade;
uniform float uBob;
uniform float uTime;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vColour;
out float vSunlight;
void main() {
  float c = cos(iLook.x), s = sin(iLook.x);
  vec3 p = aPosition * iPlace.w;
  vWorld = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + iPlace.xyz;
  vWorld.y += uBob * sin(uTime * 1.3 + iPlace.x * 0.05);
  vNormal = vec3(c * aNormal.x + s * aNormal.z, aNormal.y, -s * aNormal.x + c * aNormal.z);
  bool tintable = aColour.r > 0.995 && aColour.g > 0.995 && aColour.b > 0.995;
  vColour = vec4(tintable ? iLook.yzw : aColour.rgb * mix(vec3(1.0), iLook.yzw, uTintAll), aColour.a);
  vSunlight = mix(1.0, textureLod(uGround, iPlace.xz / LAND_SIZE + 0.5, 1.0).a, uGroundShade);
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}`;

const SINGLE_VERTEX = `${HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aColour;
uniform mat4 uViewProjection;
uniform mat4 uModel;
uniform vec4 uTint;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vColour;
out float vSunlight;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(uModel) * aNormal);
  vColour = vec4(aColour.rgb * uTint.rgb, aColour.a);
  vSunlight = uTint.a;
  gl_Position = uViewProjection * world;
}`;

const LIT_FRAGMENT = `${HEADER}${SKY}${LIGHTING}
in vec3 vWorld;
in vec3 vNormal;
in vec4 vColour;
in float vSunlight;
uniform vec3 uCamera;
uniform float uHaze;
uniform float uGloss;
out vec4 fragColour;
void main() {
  vec3 normal = normalize(vNormal);
  vec3 colour = lightSurface(vColour.rgb, normal, vSunlight, vColour.a);
  vec3 view = normalize(uCamera - vWorld);
  float shine = pow(max(dot(reflect(-SUN, normal), view), 0.0), 24.0) + 0.35 * pow(1.0 - max(dot(normal, view), 0.0), 3.0);
  colour += SUN_COLOUR * shine * uGloss * vSunlight;
  fragColour = vec4(applyHaze(colour, vWorld, uCamera, uHaze), 1.0);
}`;

const LIGHT_FRAGMENT = `${HEADER}${SKY}
in vec3 vWorld;
in vec3 vNormal;
in vec4 vColour;
in float vSunlight;
uniform vec3 uCamera;
uniform float uSolid;
out vec4 fragColour;
void main() {
  float veil = exp(-length(vWorld - uCamera) * HAZE * 0.6);
  fragColour = vec4(vColour.rgb, mix(vColour.a, 1.0, uSolid) * vSunlight * veil);
}`;

export function createLitShaders(gl) {
  return {
    instanced: createProgram(gl, INSTANCED_VERTEX, LIT_FRAGMENT),
    single: createProgram(gl, SINGLE_VERTEX, LIT_FRAGMENT),
    light: createProgram(gl, SINGLE_VERTEX, LIGHT_FRAGMENT),
  };
}
