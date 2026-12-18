import type { EngineOptions, LakeEngine } from './api'
import { Engine } from './engine'

/** Creates the requested engine. The Three.js engine is a separate chunk, loaded only when asked for. */
export async function createEngine(
  kind: 'pixi' | 'three',
  host: HTMLElement,
  opts: EngineOptions,
): Promise<LakeEngine> {
  if (kind === 'three') {
    const { Engine3D } = await import('../engine3d/engine3d')
    return Engine3D.create(host, opts)
  }
  return Engine.create(host, opts)
}
