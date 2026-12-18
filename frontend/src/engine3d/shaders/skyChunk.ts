/**
 * GLSL shared by the sky dome and the water (which reflects it): gradient, stars and a moon.
 * Uniforms are shared objects (see `createSkyUniforms`).
 */
export const SKY_CHUNK = /* glsl */ `
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uStarlight;
uniform float uStarTime;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

vec3 skyGradient(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  return mix(uSkyHorizon, uSkyZenith, pow(h, 0.45));
}

vec3 starField(vec3 d) {
  vec3 p = d * 220.0;
  vec3 id = floor(p);
  vec3 f = fract(p) - 0.5;
  float h = hash13(id);
  float on = step(0.9965, h);
  float size = 0.18 + 0.3 * ((h - 0.9965) / 0.0035);
  float tw = 0.75 + 0.25 * sin(uStarTime * 1.5 + h * 400.0);
  float s = on * smoothstep(size, 0.0, length(f)) * tw;
  return uStarlight * s * smoothstep(0.02, 0.2, d.y);
}

vec3 moonDisc(vec3 d) {
  float c = dot(d, uMoonDir);
  float disc = smoothstep(0.9993, 0.9996, c);
  float halo = pow(max(c, 0.0), 64.0) * 0.25;
  return uMoonColor * (disc * 1.6 + halo);
}

vec3 skyColor(vec3 d) {
  return skyGradient(d) + starField(d) + moonDisc(d);
}

// What the water mirrors: stars are dimmed so rippled normals do not turn them into speckle.
vec3 skyReflection(vec3 d) {
  return skyGradient(d) + starField(d) * 0.25 + moonDisc(d);
}
`
