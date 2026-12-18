import type { EngineOptions, LakeEngine } from '../engine/api'

/** Placeholder until Task 6; the real engine replaces this file. */
export class Engine3D {
  static create(_host: HTMLElement, _opts: EngineOptions): Promise<LakeEngine> {
    return Promise.reject(new Error('not implemented'))
  }
}
