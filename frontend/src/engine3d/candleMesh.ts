import * as THREE from 'three'
import type { CandleInstances } from './instances'
import { MOON_DIR } from './tokens3d'
import {
  BODY_FRAG,
  BODY_VERT,
  FLAME_FRAG,
  FLAME_VERT,
  GLOW_FRAG,
  GLOW_VERT,
  STREAK_FRAG,
  STREAK_VERT,
} from './shaders/candle'

const HEIGHT_REFRESH_MS = 1000

/**
 * Draws every candle with four instanced meshes (body, flame, glow, water streak). Per-candle
 * motion is in the shaders; `sync` only uploads changed data and sets a few uniforms.
 */
export class CandleMesh {
  readonly object = new THREE.Group()
  private readonly instances: CandleInstances
  private readonly uniforms: Record<string, THREE.IUniform>
  private readonly geometries: THREE.InstancedBufferGeometry[] = []
  private readonly materials: THREE.ShaderMaterial[] = []
  private readonly streak: THREE.Mesh
  private attrs: Record<string, THREE.InstancedBufferAttribute> = {}
  private version = -1
  private lastHeightMs = -Infinity

  constructor(instances: CandleInstances) {
    this.instances = instances
    this.uniforms = {
      uTime: { value: 0 },
      uWind: { value: 0 },
      uAmp: { value: 1 },
      uSelected: { value: -1 },
      uMoonDir: { value: new THREE.Vector3(...MOON_DIR).normalize() },
    }

    const body = new THREE.CylinderGeometry(1, 1.05, 1, 10, 1)
    body.translate(0, 0.5, 0)
    const flame = new THREE.PlaneGeometry(1, 1)
    flame.translate(0, 0.5, 0)
    const quad = new THREE.PlaneGeometry(1, 1)

    // Draw order: streaks on the water, then bodies, then additive flames and glows on top.
    this.streak = this.layer(quad, STREAK_VERT, STREAK_FRAG, 'additive', 1)
    this.layer(body, BODY_VERT, BODY_FRAG, 'opaque', 2)
    this.layer(flame, FLAME_VERT, FLAME_FRAG, 'additive', 3)
    this.layer(quad, GLOW_VERT, GLOW_FRAG, 'additive', 4)
    for (const g of [body, flame, quad]) g.dispose()
  }

  /** Upload changes and update the per-frame uniforms. `calm` stills bob, drift and flicker. */
  sync(nowMs: number, timeSec: number, wind: number, calm: boolean): void {
    const inst = this.instances
    if (nowMs - this.lastHeightMs >= HEIGHT_REFRESH_MS) {
      inst.refreshHeights(nowMs)
      this.lastHeightMs = nowMs
    }
    if (this.version !== inst.arraysVersion) this.rebuildAttributes()
    if (inst.dirty) {
      for (const a of Object.values(this.attrs)) a.needsUpdate = true
      inst.dirty = false
    }
    for (const g of this.geometries) g.instanceCount = inst.count
    this.object.visible = inst.count > 0
    this.uniforms.uTime.value = timeSec
    this.uniforms.uWind.value = wind
    this.uniforms.uAmp.value = calm ? 0 : 1
  }

  /** Highlight one instance index (-1 for none). */
  setSelected(index: number): void {
    this.uniforms.uSelected.value = index
  }

  /** The water streaks are the first thing the low tier gives up. */
  setStreaks(on: boolean): void {
    this.streak.visible = on
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose()
    for (const m of this.materials) m.dispose()
  }

  private layer(
    base: THREE.BufferGeometry,
    vertexShader: string,
    fragmentShader: string,
    blend: 'opaque' | 'additive',
    order: number,
  ): THREE.Mesh {
    const geo = new THREE.InstancedBufferGeometry()
    geo.copy(base as THREE.InstancedBufferGeometry)
    geo.instanceCount = 0
    this.geometries.push(geo)
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      transparent: blend === 'additive',
      blending: blend === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: blend === 'opaque',
      side: THREE.DoubleSide,
    })
    this.materials.push(material)
    const mesh = new THREE.Mesh(geo, material)
    mesh.frustumCulled = false
    mesh.renderOrder = order
    this.object.add(mesh)
    return mesh
  }

  private rebuildAttributes(): void {
    const inst = this.instances
    const make = (array: Float32Array, size: number) => {
      const a = new THREE.InstancedBufferAttribute(array, size)
      a.setUsage(THREE.DynamicDrawUsage)
      return a
    }
    this.attrs = {
      aPos: make(inst.position, 3),
      aPhase: make(inst.phase, 1),
      aHeight: make(inst.heightFrac, 1),
      aColour: make(inst.colour, 3),
    }
    for (const g of this.geometries) {
      for (const [name, attr] of Object.entries(this.attrs)) g.setAttribute(name, attr)
    }
    this.version = inst.arraysVersion
    inst.dirty = true
  }
}
