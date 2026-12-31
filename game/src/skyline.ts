import type { Lighting } from './lighting.ts'
import type { Vec } from './world.ts'

// Beyond the play area (docs/art/README.md): the skyline and terrain shell around an outdoor space, out to about
// 5 km, rendered in a background pass before the world. Pure geometry and lighting rules; skiView.ts and render.ts
// draw it. Also computes the translucent atmospheric halo around streetlights / sodium lamps when `l.lamp.halo` is set.

// Background-pass clipping distances from docs/art/README.md ("Two passes").
export const SKYLINE_NEAR = 50
export const SKYLINE_FAR = 6000

// Perspective-preserving scale that maps 5 km into ~143 m (strictly inside farClipFor(l) >= 200 m for every visible
// band, with < 3 cm depth error at 5 km) while projecting every vertex to the exact same screen pixel as at 1:1.
export const SKYLINE_SCALE = 1 / 35

export type Rgb = readonly [number, number, number]

export type SkylineRing = Readonly<{
  radius: number
  baseY: number
  minHeight: number
  maxHeight: number
  // Base albedo (snow-dusted spruce foothills to pale distant snow ridges) before atmospheric haze.
  albedo: Rgb
  // Distance haze fraction baked into the ring on summer and clean presets.
  haze: number
}>

// Three concentric low-poly ridge rings from beyond the playable edge out to ~5 km: inner spruce foothills,
// mid-ground ridges, and the distant Yukon-Tanana uplands. Heights sit gently around the horizon so rolling
// silhouettes frame both level-camera play and ridge-top overlooks.
export const SKYLINE_RINGS: readonly SkylineRing[] = [
  { radius: 650, baseY: -400, minHeight: -28, maxHeight: 8, albedo: [0.42, 0.47, 0.52], haze: 0.48 },
  { radius: 1900, baseY: -600, minHeight: -12, maxHeight: 46, albedo: [0.54, 0.58, 0.63], haze: 0.68 },
  { radius: 4800, baseY: -900, minHeight: 10, maxHeight: 130, albedo: [0.68, 0.71, 0.76], haze: 0.85 },
]

export const SKYLINE_RADIUS = SKYLINE_RINGS[SKYLINE_RINGS.length - 1]!.radius
export const SKYLINE_SEGMENTS = 64

export type SkylineStyle = Readonly<{
  visible: boolean
  useFog: false
  // Runtime tint applied over the shell's baked haze: white on clean/summer, fog-tinted on strained.
  tint: Rgb
  // Extra haze blend toward the band's fog color (0 on clean/summer, positive on strained).
  strainedHaze: number
}>

const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

// The shell's haze follows the preset (docs/art/README.md):
// - summer and clean (alpenglow): haze baked into albedo, useFog = false, visible past the scene's fog end.
// - strained (blueHour): runtime tint fades it toward the band's fog color, useFog = false.
// - danger (sodium): hidden, because the fog ends the world at one block.
export const skylineStyle = (l: Lighting): SkylineStyle => {
  if (l.grade === 'sodium') return { visible: false, useFog: false, tint: [0, 0, 0], strainedHaze: 1 }
  if (l.grade === 'blueHour') return { visible: true, useFog: false, tint: mix([1, 1, 1], rgb(l.fog), 0.55), strainedHaze: 0.45 }
  return { visible: true, useFog: false, tint: [1, 1, 1], strainedHaze: 0 }
}

// Per-ring atmospheric material parameters: lit surface albedo attenuated by (1 - haze) plus atmospheric haze
// in-scattering toward the band's fog/horizon color, so distant ridges soften into the horizon instead of darkening.
export type RingAppearance = Readonly<{
  diffuse: Rgb
  emissive: Rgb
  haze: number
}>

export const ringAppearance = (ring: SkylineRing, l: Lighting): RingAppearance => {
  const style = skylineStyle(l)
  const fog = rgb(l.fog)
  const horizon = rgb(l.sky.horizon)
  const hazeColor = mix(fog, horizon, 0.25)
  const haze = Math.min(1, ring.haze + (1 - ring.haze) * style.strainedHaze)
  const surface = 1 - haze
  return {
    diffuse: [
      ring.albedo[0] * style.tint[0] * surface,
      ring.albedo[1] * style.tint[1] * surface,
      ring.albedo[2] * style.tint[2] * surface,
    ],
    emissive: [hazeColor[0] * haze, hazeColor[1] * haze, hazeColor[2] * haze],
    haze,
  }
}

// Deterministic Interior Alaska ridgeline profile: higher uplands to the north and east (angle near 0..PI/2),
// lower toward the Tanana flats to the south and west. Returns a value in [0, 1].
export const ridgeProfile = (angle: number, ringIndex: number): number => {
  const phase = ringIndex * 1.37
  const uplands = 0.5 + 0.5 * Math.cos(angle - 0.35)
  const wave1 = 0.5 + 0.5 * Math.sin(angle * 3 + phase)
  const wave2 = 0.5 + 0.5 * Math.sin(angle * 7 - phase * 1.7)
  const wave3 = 0.5 + 0.5 * Math.cos(angle * 13 + phase * 2.3)
  return Math.max(0, Math.min(1, uplands * 0.4 + wave1 * 0.3 + wave2 * 0.2 + wave3 * 0.1))
}

export const ridgeHeight = (angle: number, ringIndex: number): number => {
  const ring = SKYLINE_RINGS[ringIndex]!
  return ring.minHeight + (ring.maxHeight - ring.minHeight) * ridgeProfile(angle, ringIndex)
}

export type RingMesh = Readonly<{
  positions: readonly number[]
  normals: readonly number[]
  indices: readonly number[]
  triangles: number
}>

// Low-poly mesh for one concentric ridge ring centered on `center`.
export const ringMeshData = (center: Vec, ringIndex: number, segments = SKYLINE_SEGMENTS): RingMesh => {
  const ring = SKYLINE_RINGS[ringIndex]!
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2
    const sin = Math.sin(a)
    const cos = Math.cos(a)
    const x = center.x + sin * ring.radius
    const z = center.z - cos * ring.radius
    const topY = ridgeHeight(a, ringIndex)

    // Inward-facing normal tilted slightly upward to catch low winter sun.
    const nLen = Math.hypot(-sin, 0.35, cos)
    const nx = -sin / nLen
    const ny = 0.35 / nLen
    const nz = cos / nLen

    positions.push(x, ring.baseY, z, x, topY, z)
    normals.push(nx, ny, nz, nx, ny, nz)
  }

  for (let i = 0; i < segments; i++) {
    const v = i * 2
    indices.push(v, v + 2, v + 3, v, v + 3, v + 1)
  }

  return { positions, normals, indices, triangles: indices.length / 3 }
}

// Perspective-preserving transform around the camera position C: P' = (1 - s) * C + s * P,
// so (P' - C) = s * (P - C), projecting to the exact same screen pixel as 1:1 while fitting inside farClipFor(l).
export const skylineTransform = (
  camPos: readonly [number, number, number],
  scale = SKYLINE_SCALE,
): Readonly<{ pos: readonly [number, number, number]; scale: number }> => ({
  pos: [camPos[0] * (1 - scale), camPos[1] * (1 - scale), camPos[2] * (1 - scale)],
  scale,
})

// Horizon ridge cards for non-search outdoor spaces (~3.2 km out, drawn on their own background camera pass).
export const HORIZON_RADIUS = 3200

export type SkylineMode = 'baked' | 'tinted' | 'hidden'

// Summer and clean (alpenglow) keep baked aerial-perspective haze with useFog = false; strained (blueHour) tints
// toward the band's fog color; danger (sodium) hides the skyline because fog ends the world at one block.
export const skylineMode = (l: Lighting): SkylineMode => {
  if (l.grade === 'sodium') return 'hidden'
  if (l.grade === 'blueHour') return 'tinted'
  return 'baked'
}

const parseHex = (hex: string): readonly [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const toHex = (r: number, g: number, b: number): string =>
  '#' + [r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')

const mixHex = (a: string, b: string, t: number): string => {
  const [ar, ag, ab] = parseHex(a)
  const [br, bg, bb] = parseHex(b)
  return toHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t)
}

// Base ridge color before aerial perspective: dark Interior spruce hills in summer/fall, snow-dusted slate in winter.
export const skylineColor = (l: Lighting): string => {
  const base = l.snowLoad ? '#5b6678' : '#3d4a44'
  const mode = skylineMode(l)
  if (mode === 'tinted') return mixHex(base, l.fog, 0.72)
  return mixHex(base, l.sky.horizon, 0.48)
}

export type RidgeCard = Readonly<{
  x: number
  y: number
  z: number
  w: number
  h: number
  yawDeg: number
}>

// Deterministic low-poly horizon ridge cards ringing the Fairbanks basin (~3.2 km out, rolling 70-210 m high hills
// reminiscent of Birch Hill and Ester Dome). No randomness, so every build and smoke capture is identical.
export const horizonRidgeCards = (segments = 24, radius = HORIZON_RADIUS): readonly RidgeCard[] => {
  const arc = (2 * Math.PI * radius) / segments
  return Array.from({ length: segments }, (_, i) => {
    const theta = (i / segments) * Math.PI * 2
    // Rolling multi-harmonic silhouette: higher to the north/northwest (Birch Hill / Ester Dome), lower toward the flats.
    const h = 130 + 52 * Math.cos(theta - 0.5) + 28 * Math.sin(theta * 3 + 0.4) + 16 * Math.cos(theta * 5 - 1.1)
    const x = Math.sin(theta) * radius
    const z = -Math.cos(theta) * radius
    return {
      x,
      y: h / 2 - 20,
      z,
      w: arc * 1.18,
      h,
      yawDeg: (-theta * 180) / Math.PI,
    }
  })
}

export type HaloSpec = Readonly<{
  at: readonly [number, number, number]
  diameter: number
  color: string
  opacity: number
}>

// Atmospheric halo around the active practical lamp (e.g. 4 m sodium halo in -40°F ice fog, docs/art/README.md).
export const haloSpec = (l: Lighting): HaloSpec | undefined => {
  if (!l.lamp?.halo || l.lamp.halo <= 0) return undefined
  return {
    at: l.lamp.at,
    diameter: l.lamp.halo,
    color: l.lamp.color,
    opacity: l.grade === 'sodium' ? 0.28 : 0.18,
  }
}
