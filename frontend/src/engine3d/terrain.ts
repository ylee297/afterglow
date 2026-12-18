import * as THREE from 'three'
import { createRng } from '../mock/rng'
import { PALETTE, WORLD } from '../engine/tokens'
import { SCALE } from './tokens3d'
import type { Pt } from './shoreline'

/** Dark land around the lake with the shoreline cut out of it, plus low hills along the far shore. */
export class Terrain {
  readonly group = new THREE.Group()

  constructor(shore: readonly Pt[]) {
    const far = 6000
    const outer = new THREE.Shape()
    outer.moveTo(-far, -far)
    outer.lineTo(WORLD.width + far, -far)
    outer.lineTo(WORLD.width + far, WORLD.height + far)
    outer.lineTo(-far, WORLD.height + far)
    outer.closePath()
    // Holes wind the opposite way to the outline.
    const hole = new THREE.Path(shore.map((p) => new THREE.Vector2(p.x, p.y)).reverse())
    outer.holes.push(hole)

    const landGeo = new THREE.ShapeGeometry(outer)
    landGeo.scale(SCALE, SCALE, 1)
    landGeo.rotateX(Math.PI / 2)
    const landMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(PALETTE.shore).multiplyScalar(2.2), side: THREE.DoubleSide })
    const land = new THREE.Mesh(landGeo, landMat)
    land.position.y = 0.25
    this.group.add(land)

    // Low rounded hills behind the far shore (small world y = far side).
    const rng = createRng(7)
    const hillMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(PALETTE.midnight).multiplyScalar(0.8), flatShading: true })
    const unit = new THREE.SphereGeometry(1, 20, 10)
    for (let i = 0; i < 10; i++) {
      const hill = new THREE.Mesh(unit, hillMat)
      const w = 35 + rng() * 55
      const h = 8 + rng() * 14
      hill.scale.set(w, h, 22 + rng() * 14)
      hill.position.set(-60 + (i / 9) * 520 + (rng() - 0.5) * 30, 0, -8 - rng() * 22)
      this.group.add(hill)
    }
  }

  dispose(): void {
    const seen = new Set<THREE.BufferGeometry | THREE.Material>()
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      seen.add(o.geometry)
      seen.add(o.material as THREE.Material)
    })
    for (const x of seen) x.dispose()
  }
}
