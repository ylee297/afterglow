import * as THREE from 'three'
import { PALETTE, WORLD } from '../engine/tokens'
import { buildShoreMask, makeShoreline } from './shoreline'
import { Sky, createSkyUniforms, type SkyUniforms } from './sky'
import { Terrain } from './terrain'
import { Water } from './water'
import { FOG_DENSITY, SCALE, SHORE_MASK_SIZE } from './tokens3d'

export interface SceneParts {
  scene: THREE.Scene
  water: Water
  sky: Sky
  terrain: Terrain
  skyUniforms: SkyUniforms
  /** Advance the animated parts. `calm` freezes water and stars. */
  update(timeSec: number, calm: boolean): void
  dispose(): void
}

/** Builds the static scene: sky, water, land, fog and the moon light. No candles. */
export function createSceneParts(): SceneParts {
  const scene = new THREE.Scene()
  const centre = new THREE.Vector3((WORLD.width * SCALE) / 2, 0, (WORLD.height * SCALE) / 2)

  const shore = makeShoreline()
  const skyUniforms = createSkyUniforms()
  const sky = new Sky(skyUniforms, centre)
  const water = new Water(buildShoreMask(SHORE_MASK_SIZE, shore), SHORE_MASK_SIZE, skyUniforms)
  const terrain = new Terrain(shore)

  scene.add(sky.mesh, water.mesh, terrain.group)
  scene.fog = new THREE.FogExp2(new THREE.Color(PALETTE.duskViolet).lerp(new THREE.Color(PALETTE.midnight), 0.4), FOG_DENSITY)

  const moon = new THREE.DirectionalLight(new THREE.Color(PALETTE.starlight), 0.9)
  moon.position.copy(skyUniforms.uMoonDir.value).multiplyScalar(100).add(centre)
  moon.target.position.copy(centre)
  scene.add(moon, moon.target)
  scene.add(new THREE.HemisphereLight(new THREE.Color(PALETTE.mist), new THREE.Color(PALETTE.shore), 0.35))

  return {
    scene,
    water,
    sky,
    terrain,
    skyUniforms,
    update(timeSec, calm) {
      water.update(timeSec, calm)
      sky.update(timeSec, calm)
    },
    dispose() {
      water.dispose()
      sky.dispose()
      terrain.dispose()
    },
  }
}
