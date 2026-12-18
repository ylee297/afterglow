import { WORLD } from '../engine/tokens'

/** Scene units per M1 world pixel. The lake plane is XZ at y = 0. */
export const SCALE = 0.1

export const ELEVATION_MIN_DEG = 8
export const ELEVATION_MAX_DEG = 80

/** Orbit distance limits in scene units (starting values, tuned by eye in Task 7). */
export const DISTANCE = { min: 12, max: 140, start: 90 } as const

/** Vertical field of view of the perspective camera. */
export const FOV_DEG = 50

/** The camera target stays inside the lake, in scene units. */
export const LAKE_BOUNDS = {
  minX: 0,
  maxX: WORLD.width * SCALE,
  minZ: 0,
  maxZ: WORLD.height * SCALE,
} as const

/** Rotation never faster than this, however hard the fling (R-CAM-6). */
export const ORBIT_MAX_RATE_RAD_PER_S = 3

/** Same inertia constant as the M1 camera. */
export const INERTIA_MS = 450
