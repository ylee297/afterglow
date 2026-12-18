import * as THREE from 'three'
import { PALETTE, WORLD } from '../engine/tokens'
import { SCALE } from './tokens3d'
import { SKY_CHUNK } from './shaders/skyChunk'
import type { SkyUniforms } from './sky'

const VERT = /* glsl */ `
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const FRAG = /* glsl */ `
${SKY_CHUNK}
uniform float uTime;
uniform float uDetail;
uniform sampler2D uShoreMask;
uniform vec4 uBounds;
uniform vec3 uDeep;
uniform vec3 uShallow;
varying vec3 vWorld;
#include <fog_pars_fragment>

// Gradient of a sum of travelling sine waves: x,y = d(height)/d(x,z).
vec2 waves(vec2 p, float t) {
  vec2 g = vec2(0.0);
  // Large, slow swell.
  g += vec2(0.80, 0.60) * cos(dot(vec2(0.80, 0.60), p) * 0.55 + t * 0.55) * 0.55 * 0.55;
  g += vec2(-0.55, 0.83) * cos(dot(vec2(-0.55, 0.83), p) * 0.80 - t * 0.45) * 0.40 * 0.80;
  return g;
}
vec2 ripples(vec2 p, float t) {
  vec2 g = vec2(0.0);
  g += vec2(0.30, 0.95) * cos(dot(vec2(0.30, 0.95), p) * 2.3 + t * 1.30) * 0.20 * 2.3;
  g += vec2(-0.90, 0.43) * cos(dot(vec2(-0.90, 0.43), p) * 3.1 - t * 1.10) * 0.14 * 3.1;
  g += vec2(0.70, -0.71) * cos(dot(vec2(0.70, -0.71), p) * 4.4 + t * 1.70) * 0.09 * 4.4;
  g += vec2(-0.42, -0.91) * cos(dot(vec2(-0.42, -0.91), p) * 5.7 - t * 1.45) * 0.06 * 5.7;
  // A slow patchy envelope keeps the pattern from reading as a regular lattice.
  return g * (0.65 + 0.35 * sin(p.x * 0.21 + p.y * 0.17 + t * 0.2));
}

void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;

  vec2 g = waves(vWorld.xz, uTime);
  float fade = 1.0 - smoothstep(30.0, 120.0, dist);
  g += ripples(vWorld.xz, uTime) * uDetail * fade * 0.45;
  vec3 N = normalize(vec3(-g.x * 0.5, 1.0, -g.y * 0.5));

  float m = texture2D(uShoreMask, (vWorld.xz - uBounds.xy) / uBounds.zw).r;
  float depth = smoothstep(0.0, 1.0, sqrt(m));
  vec3 body = mix(uShallow, uDeep, depth);

  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  float fresnel = 0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  vec3 col = mix(body, skyReflection(R), clamp(fresnel * 0.95, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

/** The lake surface: moving normals, fresnel, sky reflection and a shoreline depth mask. */
export class Water {
  readonly mesh: THREE.Mesh
  private readonly material: THREE.ShaderMaterial
  private readonly maskTexture: THREE.DataTexture
  private t = 0
  private last = -1

  constructor(mask: Uint8Array, maskSize: number, sky: SkyUniforms) {
    this.maskTexture = new THREE.DataTexture(mask as Uint8Array<ArrayBuffer>, maskSize, maskSize, THREE.RedFormat, THREE.UnsignedByteType)
    this.maskTexture.minFilter = THREE.LinearFilter
    this.maskTexture.magFilter = THREE.LinearFilter
    this.maskTexture.wrapS = THREE.ClampToEdgeWrapping
    this.maskTexture.wrapT = THREE.ClampToEdgeWrapping
    this.maskTexture.needsUpdate = true

    const w = WORLD.width * SCALE
    const h = WORLD.height * SCALE
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uDetail: { value: 1 },
          uShoreMask: { value: this.maskTexture },
          uBounds: { value: new THREE.Vector4(0, 0, w, h) },
          uDeep: { value: new THREE.Color(PALETTE.zenith) },
          uShallow: { value: new THREE.Color(PALETTE.mist).multiplyScalar(0.55) },
        },
        sky as unknown as Record<string, THREE.IUniform>,
      ]),
      vertexShader: VERT,
      fragmentShader: FRAG,
      fog: true,
    })
    // Shared sky uniform objects must stay shared (merge clones values), so point at the originals.
    for (const key of Object.keys(sky) as (keyof SkyUniforms)[]) this.material.uniforms[key] = sky[key]

    const geo = new THREE.PlaneGeometry(w + 60, h + 60)
    geo.rotateX(-Math.PI / 2)
    this.mesh = new THREE.Mesh(geo, this.material)
    this.mesh.position.set(w / 2, 0, h / 2)
  }

  /** Wave time advances with `timeSec`, and stands still in calm mode. */
  update(timeSec: number, calm: boolean): void {
    const dt = this.last < 0 ? 0 : timeSec - this.last
    this.last = timeSec
    if (!calm) this.t += dt
    this.material.uniforms.uTime.value = this.t
  }

  /** 0 turns off the small ripple layer (low tier); 1 is full detail. */
  setDetail(detail: number): void {
    this.material.uniforms.uDetail.value = detail
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.material.dispose()
    this.maskTexture.dispose()
  }
}
