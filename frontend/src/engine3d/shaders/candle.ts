import { BODY_HEIGHT, BODY_RADIUS, LOD_FAR_END, LOD_FAR_START } from '../tokens3d'

/**
 * Shaders for the four instanced candle layers (body, flame, glow, water streak).
 * Everything per candle (bob, drift, flicker, height, colour, LOD) is computed here from instance
 * attributes, so the CPU does nothing per candle per frame.
 */
const COMMON_VERT = /* glsl */ `
attribute vec3 aPos;
attribute float aPhase;
attribute float aHeight;
attribute vec3 aColour;
uniform float uTime;
uniform float uWind;
uniform float uAmp;
uniform float uSelected;
const float BODY_H = ${BODY_HEIGHT.toFixed(3)};
const float BODY_R = ${BODY_RADIUS.toFixed(3)};

vec3 candleBase() {
  float bob = sin(uTime * 0.9 + aPhase) * 0.04 * uAmp;
  vec3 drift = vec3(sin(uTime * 0.11 + aPhase * 3.0), 0.0, cos(uTime * 0.13 + aPhase * 2.0)) * 0.22 * uAmp;
  return aPos + drift + vec3(0.0, bob, 0.0);
}
float farFade(vec3 p) {
  return smoothstep(${LOD_FAR_START.toFixed(1)}, ${LOD_FAR_END.toFixed(1)}, length(cameraPosition - p));
}
float selectedNow() {
  return (gl_InstanceID == int(uSelected)) ? 1.0 : 0.0;
}
// x: height scale, y: sideways lean per unit height, z: brightness.
vec3 flicker(float t, float p) {
  float a = 0.5 * sin(t * 6.1 + p) + 0.3 * sin(t * 9.7 + p * 1.7) + 0.2 * sin(t * 2.3 + p * 0.6);
  float b = 0.5 + 0.5 * (0.6 * sin(t * 7.3 + p * 2.3) + 0.4 * sin(t * 3.7 + p));
  float s = 0.6 * sin(t * 4.1 + p * 1.3) + 0.4 * sin(t * 8.9 + p * 0.7);
  return vec3(1.0 + 0.12 * a * uAmp, uAmp * (0.12 * s + 0.15 * uWind), 1.0 - 0.15 * b * uAmp);
}
vec3 linearColour() {
  return pow(aColour, vec3(2.2));
}
`

const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

export const BODY_VERT = /* glsl */ `
${COMMON_VERT}
varying vec3 vN;
varying float vY;
varying vec3 vColour;
void main() {
  vec3 base = candleBase();
  float far = farFade(base);
  vec3 local = vec3(position.x * BODY_R, position.y * BODY_H * aHeight, position.z * BODY_R) * (1.0 - far);
  vN = normal;
  vY = position.y;
  vColour = linearColour();
  gl_Position = projectionMatrix * viewMatrix * vec4(base + local, 1.0);
}
`

export const BODY_FRAG = /* glsl */ `
uniform vec3 uMoonDir;
varying vec3 vN;
varying float vY;
varying vec3 vColour;
void main() {
  vec3 wax = mix(vec3(0.60, 0.50, 0.36), vColour, 0.30);
  float moon = clamp(dot(normalize(vN), uMoonDir) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = wax * (0.10 + 0.25 * moon);
  col += mix(vColour, vec3(1.0, 0.72, 0.35), 0.5) * smoothstep(0.35, 1.0, vY) * 0.85;
  gl_FragColor = vec4(col, 1.0);
${OUT}
}
`

export const FLAME_VERT = /* glsl */ `
${COMMON_VERT}
varying vec2 vUv;
varying vec3 vColour;
varying float vBright;
void main() {
  vec3 base = candleBase();
  float far = farFade(base);
  vec3 f = flicker(uTime, aPhase);
  vec3 anchor = base + vec3(0.0, BODY_H * aHeight + 0.05, 0.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float h = 1.15 * f.x * (1.0 - far);
  float w = 0.55 * (1.0 - far);
  vec3 p = anchor + right * (position.x * w + f.y * position.y * h) + up * (position.y * h);
  vUv = uv;
  vColour = linearColour();
  vBright = f.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`

export const FLAME_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColour;
varying float vBright;
void main() {
  float y = vUv.y;
  float px = (vUv.x - 0.5) * 2.0;
  float w = pow(sin(3.14159 * clamp(pow(y, 0.8), 0.0, 1.0)), 0.7) * 0.9;
  float m = smoothstep(w, w * 0.35, abs(px)) * smoothstep(0.0, 0.08, y);
  vec3 col = mix(vec3(1.0, 0.90, 0.62), vColour, smoothstep(0.1, 0.9, y) * 0.65);
  gl_FragColor = vec4(col * 1.3, m * vBright);
${OUT}
}
`

export const GLOW_VERT = /* glsl */ `
${COMMON_VERT}
varying vec2 vUv;
varying vec3 vColour;
varying float vBright;
void main() {
  vec3 base = candleBase();
  float far = farFade(base);
  vec3 f = flicker(uTime, aPhase);
  float sel = selectedNow();
  vec3 centre = base + vec3(0.0, BODY_H * aHeight + 0.5, 0.0);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float size = (4.5 + 3.5 * sel) * (1.0 + 0.5 * far);
  vec3 p = centre + (right * position.x + up * position.y) * size;
  vUv = uv;
  vColour = linearColour();
  vBright = (0.55 + 0.35 * sel) * (0.88 + 0.12 * f.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`

export const GLOW_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColour;
varying float vBright;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float a = pow(clamp(1.0 - r, 0.0, 1.0), 2.4) * vBright;
  gl_FragColor = vec4(mix(vColour, vec3(1.0, 0.78, 0.45), 0.35), a);
${OUT}
}
`

export const STREAK_VERT = /* glsl */ `
${COMMON_VERT}
varying vec2 vUv;
varying vec3 vColour;
varying float vBright;
void main() {
  vec3 base = candleBase();
  float far = farFade(base);
  vec2 toCam = cameraPosition.xz - base.xz;
  vec2 d = toCam / max(length(toCam), 1e-4);
  vec2 side = vec2(-d.y, d.x);
  float v = position.y + 0.5;
  float len = 3.5 * (1.0 - far);
  float width = mix(0.9, 0.2, v) * (1.0 - far);
  float wobble = sin(v * 18.0 - uTime * 2.4 + aPhase) * 0.12 * v * uAmp;
  vec2 xz = base.xz + d * (v * len) + side * (position.x * width + wobble);
  vUv = uv;
  vColour = linearColour();
  vBright = 0.6 * (0.7 + 0.3 * flicker(uTime, aPhase).z);
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, 0.03, xz.y, 1.0);
}
`

export const STREAK_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColour;
varying float vBright;
void main() {
  float v = vUv.y;
  float u = (vUv.x - 0.5) * 2.0;
  float a = pow(1.0 - v, 1.6) * (1.0 - u * u) * vBright;
  gl_FragColor = vec4(mix(vColour, vec3(1.0, 0.78, 0.45), 0.5), a);
${OUT}
}
`
