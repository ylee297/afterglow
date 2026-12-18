import * as THREE from 'three'
import { PALETTE } from '../engine/tokens'
import { MOON_DIR } from './tokens3d'
import { SKY_CHUNK } from './shaders/skyChunk'

/** Uniform objects shared by the sky dome and the water reflection. */
export interface SkyUniforms {
  uSkyZenith: { value: THREE.Color }
  uSkyHorizon: { value: THREE.Color }
  uStarlight: { value: THREE.Color }
  uStarTime: { value: number }
  uMoonDir: { value: THREE.Vector3 }
  uMoonColor: { value: THREE.Color }
}

export function createSkyUniforms(): SkyUniforms {
  return {
    uSkyZenith: { value: new THREE.Color(PALETTE.zenith) },
    uSkyHorizon: { value: new THREE.Color(PALETTE.duskViolet) },
    uStarlight: { value: new THREE.Color(PALETTE.starlight) },
    uStarTime: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(...MOON_DIR).normalize() },
    uMoonColor: { value: new THREE.Color(PALETTE.starlight) },
  }
}

const VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const FRAG = /* glsl */ `
${SKY_CHUNK}
varying vec3 vWorld;
void main() {
  vec3 dir = normalize(vWorld - cameraPosition);
  gl_FragColor = vec4(skyColor(dir), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/** Night sky dome: horizon gradient, stars and a moon. Night only. */
export class Sky {
  readonly mesh: THREE.Mesh
  private readonly uniforms: SkyUniforms
  private last = -1

  constructor(uniforms: SkyUniforms, centre: THREE.Vector3) {
    this.uniforms = uniforms
    const material = new THREE.ShaderMaterial({
      uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), material)
    this.mesh.position.copy(centre)
    this.mesh.renderOrder = -1
    this.mesh.frustumCulled = false
  }

  /** Stars twinkle slowly; in calm mode they hold still. */
  update(timeSec: number, calm: boolean): void {
    const dt = this.last < 0 ? 0 : timeSec - this.last
    this.last = timeSec
    if (!calm) this.uniforms.uStarTime.value += dt
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as THREE.Material).dispose()
  }
}
