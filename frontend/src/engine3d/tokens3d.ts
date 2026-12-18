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

/** Exponential fog density in scene units; the fog colour matches the sky horizon. */
export const FOG_DENSITY = 0.0035

/** Direction towards the moon (normalised in code); low over the far shore. */
export const MOON_DIR = [-0.35, 0.42, -0.84] as const

/** Resolution of the shoreline depth mask texture. */
export const SHORE_MASK_SIZE = 128

/** Candle geometry in scene units; the body is `BODY_HEIGHT * heightFraction` tall. */
export const BODY_HEIGHT = 2.2
export const BODY_RADIUS = 0.36
/** Beyond this camera distance candles fade to a glow only (LOD). */
export const LOD_FAR_START = 110
export const LOD_FAR_END = 150
