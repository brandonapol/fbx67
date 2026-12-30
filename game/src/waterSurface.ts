import type { Lighting } from './lighting.ts'
import type { Prop } from './levels.ts'

// Act 1 reflective muddy floodwater surface (docs/art/README.md, #471). Pure procedural normal/roughness generators
// and band-driven surface parameters so render.ts stays thin and unit tests hold without a WebGL context.

export const FLOODWATER_COLOR = '#5b4b37'
export const LAND_OFFICE_WATER_COLOR = '#4f5446'

// docs/art/README.md: roughness floor >= 0.3 for turbid floodwater so reflections stay muted with zero plastic blowout.
export const WATER_ROUGHNESS_FLOOR = 0.3
export const WATER_ROUGHNESS_CEIL = 0.65
export const WATER_TEX_SIZE = 128

export type WaterSurfaceSpec = Readonly<{
  albedo: string
  roughness: number
  roughnessVariance: number
  bumpiness: number
  reflectivity: number
  metalness: number
  tileMeters: number
}>

export const isFloodwaterProp = (p: Pick<Prop, 'color' | 'flat' | 'box'>): boolean =>
  Boolean(p.flat && (p.color === FLOODWATER_COLOR || p.color === LAND_OFFICE_WATER_COLOR) && p.box.w >= 10 && p.box.d >= 10)

// Band-driven muddy floodwater parameters: muted glacial-silt albedo and low-angle Fresnel sky/streetlight sheen
// tuned for overcast daylight (alpenglow), dusk streetlights (blueHour), and night rain (sodium).
export const waterSurfaceSpec = (l: Lighting): WaterSurfaceSpec => {
  if (l.grade === 'sodium') {
    return {
      albedo: '#3c352c',
      roughness: 0.36,
      roughnessVariance: 0.06,
      bumpiness: 0.34,
      reflectivity: 0.42,
      metalness: 0,
      tileMeters: 5.5,
    }
  }
  if (l.grade === 'blueHour') {
    return {
      albedo: '#48453d',
      roughness: 0.32,
      roughnessVariance: 0.05,
      bumpiness: 0.32,
      reflectivity: 0.48,
      metalness: 0,
      tileMeters: 5.5,
    }
  }
  return {
    albedo: '#594c3c',
    roughness: 0.35,
    roughnessVariance: 0.06,
    bumpiness: 0.28,
    reflectivity: 0.38,
    metalness: 0,
    tileMeters: 5.5,
  }
}

const TAU = Math.PI * 2

// Periodic multi-harmonic heightfield (u, v in [0, 1)) combining Chena current ripples and rain chop.
const rippleHeight = (u: number, v: number): number =>
  0.42 * Math.sin(TAU * (3 * u + v)) +
  0.26 * Math.cos(TAU * (5 * u - 2 * v) + 0.7) +
  0.18 * Math.sin(TAU * (2 * u + 4 * v) + 1.9) +
  0.14 * Math.cos(TAU * (7 * u + 5 * v) + 2.6)

// Seamless tiling tangent-space normal map (RGBA8) for muddy floodwater current ripples.
export const generateRippleNormalData = (size = WATER_TEX_SIZE): Uint8Array => {
  const out = new Uint8Array(size * size * 4)
  const eps = 1 / size
  const strength = 0.015
  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const dhdu = (rippleHeight(u + eps, v) - rippleHeight(u - eps, v)) / (2 * eps)
      const dhdv = (rippleHeight(u, v + eps) - rippleHeight(u, v - eps)) / (2 * eps)
      const nx = -dhdu * strength
      const ny = -dhdv * strength
      const nz = 1
      const inv = 1 / Math.hypot(nx, ny, nz)
      const o = (y * size + x) * 4
      out[o] = Math.round(((nx * inv) * 0.5 + 0.5) * 255)
      out[o + 1] = Math.round(((ny * inv) * 0.5 + 0.5) * 255)
      out[o + 2] = Math.round(((nz * inv) * 0.5 + 0.5) * 255)
      out[o + 3] = 255
    }
  }
  return out
}

// Seamless tiling roughness variation map (RGBA8, used with glossInvert=true) representing silt streaks and eddies.
// Every texel is clamped to [WATER_ROUGHNESS_FLOOR, WATER_ROUGHNESS_CEIL] so roughness never falls below 0.3.
export const generateWaterRoughnessData = (
  baseRoughness: number,
  variance = 0.06,
  size = WATER_TEX_SIZE,
): Uint8Array => {
  const out = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const streak =
        0.55 * Math.sin(TAU * (u + 3 * v) + 0.4) +
        0.3 * Math.cos(TAU * (4 * u - v) + 1.5) +
        0.15 * Math.sin(TAU * (6 * u + 4 * v))
      const r = Math.max(WATER_ROUGHNESS_FLOOR, Math.min(WATER_ROUGHNESS_CEIL, baseRoughness + streak * variance))
      const byte = Math.round(r * 255)
      const o = (y * size + x) * 4
      out[o] = byte
      out[o + 1] = byte
      out[o + 2] = byte
      out[o + 3] = 255
    }
  }
  return out
}

// Gentle westward current UV drift (matching Chena flood flow in hazards.ts); completely static under reduced motion.
export const waterFlowOffset = (t: number, reducedMotion: boolean): readonly [number, number] => {
  if (reducedMotion) return [0, 0]
  const wrap = (x: number): number => ((x % 1) + 1) % 1
  return [wrap(t * 0.032), wrap(t * 0.009)]
}

export const waterTileCount = (w: number, d: number, tileMeters: number): readonly [number, number] => [
  Math.max(1, w / tileMeters),
  Math.max(1, d / tileMeters),
]
