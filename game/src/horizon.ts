import type { Space } from './levels.ts'
import type { Lighting } from './lighting.ts'

// Distant mountain range horizon silhouettes for outdoor Fairbanks spaces (#597):
// - South horizon (+z, azimuth PI): Delta Range / Alaska Range — jagged glaciated alpine peaks
//   inspired by Mt. Hayes, Mt. Deborah, and Hess Mountain, with snow-capped ridge highlights in
//   clear and winter light.
// - North horizon (-z, azimuth 0): White Mountains — broader, lower rolling subarctic ridges and
//   limestone/snow crests, fronted by nearer interior hills (Birch Hill NE, Ester Dome WNW).
//
// Coordinates follow docs/town-map.md: x east, z south, -z north, y up.
// Pure data module (zero PlayCanvas dependency); render.ts builds two lightweight meshes on skylineLayer.

export const HORIZON_FAR_RADIUS = 175
export const HORIZON_NEAR_RADIUS = 155
export const HORIZON_FAR_SEGMENTS = 128
export const HORIZON_NEAR_SEGMENTS = 96
// Skirt extends well below y = 0 so the mountain base always tucks behind the ground plane edge
// with zero floating sky gap underneath, regardless of camera elevation or ground extent.
export const HORIZON_SKIRT_Y = -45

export type Rgb = readonly [number, number, number]

export type HorizonLayerId = 'mountains' | 'foothills'

export type HorizonPalette = Readonly<{
  base: Rgb
  body: Rgb
  crest: Rgb
  snowStrength: number
  foothillBody: Rgb
  foothillCrest: Rgb
}>

export type HorizonMeshData = Readonly<{
  layer: HorizonLayerId
  radius: number
  segments: number
  rows: number
  positions: readonly number[]
  normals: readonly number[]
  colors: readonly number[]
  indices: readonly number[]
  triangles: number
}>

const DEG = Math.PI / 180
const TWO_PI = Math.PI * 2

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

// Shortest signed angular distance in [-PI, PI].
const angularDist = (a: number, b: number): number => {
  const d = ((a - b + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI
  return d
}

// Smooth raised-cosine bell in [0, 1] for rolling subarctic hills and arc envelopes.
const smoothBell = (azimuth: number, centerDeg: number, halfWidthDeg: number): number => {
  const u = Math.abs(angularDist(azimuth, centerDeg * DEG)) / (halfWidthDeg * DEG)
  if (u >= 1) return 0
  return 0.5 * (1 + Math.cos(Math.PI * u))
}

// Sharp pyramidal/glaciated alpine peak kernel: concave flanks meeting at a crisp crest.
const alpinePeak = (azimuth: number, centerDeg: number, halfWidthDeg: number, height: number, sharpness: number): number => {
  const u = 1 - Math.abs(angularDist(azimuth, centerDeg * DEG)) / (halfWidthDeg * DEG)
  if (u <= 0) return 0
  return height * Math.pow(u, sharpness)
}

type AlpinePeakSpec = Readonly<{
  centerDeg: number
  halfWidthDeg: number
  height: number
  sharpness: number
}>

// Delta Range / Alaska Range peaks centered around south (+z, 180°), spanning SE to SW.
const DELTA_PEAKS: readonly AlpinePeakSpec[] = [
  { centerDeg: 132, halfWidthDeg: 14, height: 14.2, sharpness: 1.45 },
  { centerDeg: 146, halfWidthDeg: 16, height: 20.4, sharpness: 1.4 },
  // Mt. Hayes: iconic broad glaciated pyramid SSE of Fairbanks.
  { centerDeg: 162, halfWidthDeg: 18, height: 28.8, sharpness: 1.35 },
  { centerDeg: 174, halfWidthDeg: 10, height: 21.2, sharpness: 1.55 },
  // Mt. Deborah: steep narrow alpine spire near due south.
  { centerDeg: 183, halfWidthDeg: 11, height: 26.4, sharpness: 1.65 },
  // Hess Mountain: strong glaciated massif SSW.
  { centerDeg: 196, halfWidthDeg: 15, height: 23.8, sharpness: 1.45 },
  { centerDeg: 211, halfWidthDeg: 16, height: 18.2, sharpness: 1.4 },
  { centerDeg: 226, halfWidthDeg: 14, height: 12.6, sharpness: 1.35 },
]

// Jagged Delta Range elevation profile on the south horizon (+z, azimuth near PI).
export const deltaRangeHeight = (azimuth: number): number => {
  const southArc = smoothBell(azimuth, 180, 74)
  if (southArc <= 0) return 0
  let peak = 0
  for (const p of DELTA_PEAKS) {
    const h = alpinePeak(azimuth, p.centerDeg, p.halfWidthDeg, p.height, p.sharpness)
    if (h > peak) peak = h
  }
  // Sharp ridged serration along alpine arêtes (1 - |sin| creates crisp ridges rather than sine swells).
  const crags =
    (1 - Math.abs(Math.sin(azimuth * 19 + 0.6))) * 2.2 +
    (1 - Math.abs(Math.sin(azimuth * 31 - 1.1))) * 1.1
  return peak + crags * southArc
}

// Broader, lower rolling White Mountains profile on the north horizon (-z, azimuth near 0).
export const whiteMountainsHeight = (azimuth: number): number => {
  const northArc = smoothBell(azimuth, 0, 82)
  if (northArc <= 0) return 0
  const west = 10.8 * smoothBell(azimuth, 326, 36)
  const center = 13.4 * smoothBell(azimuth, 355, 42)
  const east = 11.8 * smoothBell(azimuth, 26, 38)
  const farEast = 8.4 * smoothBell(azimuth, 55, 32)
  const baseRidge = Math.max(west, center, east, farEast)
  const gentleRoll = (0.75 * Math.sin(azimuth * 5 + 0.4) + 0.45 * Math.cos(azimuth * 8 - 0.7)) * northArc
  return Math.max(0, baseRidge + gentleRoll)
}

// Nearer interior hills (Birch Hill NE, Ester Dome WNW) and Tanana Valley foothills on the south.
const foothillHeight = (azimuth: number): number => {
  const birchHill = 9.0 * smoothBell(azimuth, 30, 34)
  const esterDome = 8.4 * smoothBell(azimuth, 302, 36)
  const northBench = 6.2 * smoothBell(azimuth, 354, 30)
  const southEastFoothill = 8.2 * smoothBell(azimuth, 150, 34)
  const southCenterFoothill = 9.4 * smoothBell(azimuth, 180, 32)
  const southWestFoothill = 7.6 * smoothBell(azimuth, 210, 34)
  const valleyTreeLine = 3.2 + 0.6 * Math.sin(azimuth * 4 + 0.9) + 0.35 * Math.cos(azimuth * 7 - 0.3)
  return Math.max(valleyTreeLine, birchHill, esterDome, northBench, southEastFoothill, southCenterFoothill, southWestFoothill)
}

// Full 360-degree elevation profile (in meters at the layer's radius). Always strictly positive.
export const horizonElevation = (azimuth: number, layer: HorizonLayerId = 'mountains'): number => {
  if (layer === 'foothills') return foothillHeight(azimuth)
  const valleyFloor = 4.6 + 0.8 * Math.sin(azimuth * 3 + 0.5) + 0.4 * Math.cos(azimuth * 6 - 0.8)
  return Math.max(valleyFloor, deltaRangeHeight(azimuth), whiteMountainsHeight(azimuth))
}

// Render the mountain horizon only in outdoor spaces, never inside interior: true rooms or 'story'.
export const shouldRenderHorizon = (space: Pick<Space, 'id' | 'interior'>): boolean =>
  space.interior !== true && space.id !== 'story'

const hexToRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

export const rec709Luma = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

// Keep every horizon tone safely above the Rec.709 p1 >= 16 shadow floor (even after sodium 0.7x brightness)
// and below bloom/glow levels.
const MIN_HORIZON_LUMA = 0.16
const MAX_HORIZON_LUMA = 0.86

const boundLuma = (c: Rgb): Rgb => {
  const y = rec709Luma(c)
  if (y < MIN_HORIZON_LUMA) {
    const lift = MIN_HORIZON_LUMA - y
    return [clamp(c[0] + lift, 0, 1), clamp(c[1] + lift, 0, 1), clamp(c[2] + lift, 0, 1)]
  }
  if (y > MAX_HORIZON_LUMA) {
    const scale = MAX_HORIZON_LUMA / y
    return [c[0] * scale, c[1] * scale, c[2] * scale]
  }
  return [clamp(c[0], 0, 1), clamp(c[1], 0, 1), clamp(c[2], 0, 1)]
}

// Atmospheric-perspective palette derived from each space's sky/fog/time-of-day lighting.
// Never washes out to 100% flat fog, never glows, and honors the Rec.709 luma floor.
export const horizonPalette = (l: Lighting): HorizonPalette => {
  const fog = hexToRgb(l.fog)
  const horizon = hexToRgb(l.sky.horizon)
  const sunward = hexToRgb(l.sky.sunward)
  const hazeBase = mixRgb(fog, horizon, 0.35)

  if (l.grade === 'sodium') {
    // Deep winter night / sodium haze: subtle dark slate-umber ridge outline emerging from warm-dark mist.
    const body = boundLuma(mixRgb([0.16, 0.16, 0.21], hazeBase, 0.5))
    const crest = boundLuma(mixRgb([0.26, 0.25, 0.3], hazeBase, 0.45))
    const foothillBody = boundLuma(mixRgb([0.14, 0.14, 0.18], hazeBase, 0.38))
    const foothillCrest = boundLuma(mixRgb([0.19, 0.18, 0.22], hazeBase, 0.42))
    return { base: boundLuma(hazeBase), body, crest, snowStrength: 0.28, foothillBody, foothillCrest }
  }

  if (l.grade === 'blueHour') {
    // Twilight / strained dusk: cool deep indigo silhouette against paler blue-hour horizon, soft snow crests.
    const body = boundLuma(mixRgb([0.18, 0.23, 0.36], hazeBase, 0.42))
    const crest = boundLuma(mixRgb([0.46, 0.54, 0.7], horizon, 0.3))
    const foothillBody = boundLuma(mixRgb([0.15, 0.19, 0.29], hazeBase, 0.3))
    const foothillCrest = boundLuma(mixRgb([0.22, 0.27, 0.39], hazeBase, 0.36))
    return { base: boundLuma(hazeBase), body, crest, snowStrength: l.snowLoad ? 0.65 : 0.45, foothillBody, foothillCrest }
  }

  if (l.rain) {
    // August flood overcast: heavier rain mist veiling muted slate-blue peaks, faint glaciated crest.
    const body = boundLuma(mixRgb([0.3, 0.36, 0.44], hazeBase, 0.58))
    const crest = boundLuma(mixRgb([0.52, 0.57, 0.64], hazeBase, 0.55))
    const foothillBody = boundLuma(mixRgb([0.24, 0.3, 0.34], hazeBase, 0.46))
    const foothillCrest = boundLuma(mixRgb([0.32, 0.38, 0.42], hazeBase, 0.5))
    return { base: boundLuma(hazeBase), body, crest, snowStrength: 0.32, foothillBody, foothillCrest }
  }

  if (l.grade === 'alpenglow') {
    // Clear winter / freeze-up / breakup: cool alpine blue-slate mass against the warm pale horizon,
    // with cool glaciated snow caps that hold clear atmospheric-perspective contrast in daylight.
    const body = boundLuma(mixRgb([0.24, 0.32, 0.48], hazeBase, 0.22))
    const snowCap = mixRgb([0.56, 0.64, 0.78], sunward, l.sunUp ? 0.14 : 0.06)
    const crest = boundLuma(mixRgb(snowCap, horizon, 0.08))
    const foothillRaw: Rgb = l.snowLoad ? [0.22, 0.29, 0.41] : [0.2, 0.28, 0.32]
    const foothillBody = boundLuma(mixRgb(foothillRaw, hazeBase, 0.18))
    const foothillCrest = boundLuma(mixRgb(l.snowLoad ? [0.38, 0.45, 0.58] : [0.3, 0.37, 0.43], hazeBase, 0.22))
    return { base: boundLuma(hazeBase), body, crest, snowStrength: l.snowLoad ? 0.88 : 0.72, foothillBody, foothillCrest }
  }

  // Summer (Prologue July): clear subarctic haze, cool blue-slate Alaska Range with glaciated snow crests,
  // darker spruce-green foothills.
  const body = boundLuma(mixRgb([0.23, 0.31, 0.45], hazeBase, 0.28))
  const snowCap = mixRgb([0.78, 0.81, 0.86], sunward, l.sunUp ? 0.22 : 0.1)
  const crest = boundLuma(mixRgb(snowCap, horizon, 0.22))
  const foothillBody = boundLuma(mixRgb([0.18, 0.26, 0.26], hazeBase, 0.24))
  const foothillCrest = boundLuma(mixRgb([0.26, 0.35, 0.37], hazeBase, 0.28))
  return { base: boundLuma(hazeBase), body, crest, snowStrength: 0.78, foothillBody, foothillCrest }
}

// Per-vertex RGBA colors matching horizonMeshData's vertex order so lighting changes recolor in-place.
export const horizonVertexColors = (
  layer: HorizonLayerId,
  l: Lighting,
  segments = layer === 'mountains' ? HORIZON_FAR_SEGMENTS : HORIZON_NEAR_SEGMENTS,
): readonly number[] => {
  const pal = horizonPalette(l)
  const colors: number[] = []
  const sunRad = l.sunAzimuth * DEG

  for (let i = 0; i <= segments; i++) {
    const azimuth = (i / segments) * TWO_PI
    const h = horizonElevation(azimuth, layer)
    // Gentle sunward lift on ridges facing the sun azimuth when the sun is up.
    const sunFacing = l.sunUp ? 0.5 + 0.5 * Math.cos(azimuth - sunRad) : 0.5

    if (layer === 'mountains') {
      // Glaciated high peaks (Delta Range) hold brighter snow caps; White Mountains hold softer limestone/snow crests.
      const heightSnow = clamp((h - 9.5) / 14, 0, 1)
      const whiteLimestone = smoothBell(azimuth, 0, 75) * 0.32
      const crestMix = clamp((heightSnow * 0.85 + whiteLimestone) * pal.snowStrength * (0.85 + 0.15 * sunFacing), 0, 1)
      const midColor = mixRgb(pal.base, pal.body, 0.78)
      const topColor = mixRgb(pal.body, pal.crest, crestMix)

      // Row 0: below-ground skirt (y = HORIZON_SKIRT_Y) -> Row 1: haze base (y = 0) -> Row 2: mid-slope -> Row 3: crest
      colors.push(
        pal.base[0], pal.base[1], pal.base[2], 1,
        pal.base[0], pal.base[1], pal.base[2], 1,
        midColor[0], midColor[1], midColor[2], 1,
        topColor[0], topColor[1], topColor[2], 1,
      )
    } else {
      const topColor = mixRgb(pal.foothillBody, pal.foothillCrest, 0.45 + 0.35 * sunFacing)
      // Row 0: below-ground skirt (y = HORIZON_SKIRT_Y) -> Row 1: haze base (y = 0) -> Row 2: foothill crest
      colors.push(
        pal.base[0], pal.base[1], pal.base[2], 1,
        pal.base[0], pal.base[1], pal.base[2], 1,
        topColor[0], topColor[1], topColor[2], 1,
      )
    }
  }

  return colors
}

const DEFAULT_PALETTE_LIGHTING: Lighting = {
  grade: 'summer',
  sky: { zenith: '#8592b4', horizon: '#7d8fb8', sunward: '#f3b98a' },
  ambient: '#a09cae',
  sun: '#ffc48a',
  sunIntensity: 2.4,
  sunAzimuth: 340,
  sunElevation: 3,
  sunUp: true,
  fog: '#c4aa9a',
  fogStart: 30,
  fogEnd: 220,
  rain: false,
  breath: false,
  snowLoad: false,
}

// Low-poly cylindrical-band mesh centered on the local origin (x = sin(a)*R, z = -cos(a)*R),
// with a below-ground skirt at HORIZON_SKIRT_Y and atmospheric haze row at y = 0.
export const horizonMeshData = (
  layer: HorizonLayerId,
  l: Lighting = DEFAULT_PALETTE_LIGHTING,
  segments = layer === 'mountains' ? HORIZON_FAR_SEGMENTS : HORIZON_NEAR_SEGMENTS,
): HorizonMeshData => {
  const radius = layer === 'mountains' ? HORIZON_FAR_RADIUS : HORIZON_NEAR_RADIUS
  const rows = layer === 'mountains' ? 4 : 3
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TWO_PI
    const sin = Math.sin(a)
    const cos = Math.cos(a)
    const x = sin * radius
    const z = -cos * radius
    const topY = horizonElevation(a, layer)

    const nLen = Math.hypot(-sin, 0.35, cos)
    const nx = -sin / nLen
    const ny = 0.35 / nLen
    const nz = cos / nLen

    if (rows === 4) {
      const midY = topY * 0.56
      positions.push(x, HORIZON_SKIRT_Y, z, x, 0, z, x, midY, z, x, topY, z)
      normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz)
    } else {
      positions.push(x, HORIZON_SKIRT_Y, z, x, 0, z, x, topY, z)
      normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
    }
  }

  for (let i = 0; i < segments; i++) {
    const col0 = i * rows
    const col1 = (i + 1) * rows
    for (let r = 0; r < rows - 1; r++) {
      const v00 = col0 + r
      const v10 = col1 + r
      const v01 = col0 + r + 1
      const v11 = col1 + r + 1
      indices.push(v00, v10, v11, v00, v11, v01)
    }
  }

  const colors = horizonVertexColors(layer, l, segments)
  return { layer, radius, segments, rows, positions, normals, colors, indices, triangles: indices.length / 3 }
}

// Keep the horizon ring centered on the camera XZ so distant mountains never shift or clip into world props,
// with base slightly below eye level so y = 0 meets the skybox horizon seam cleanly.
export const horizonAnchor = (camEye: readonly [number, number, number]): readonly [number, number, number] => [
  camEye[0],
  camEye[1] - 1.7,
  camEye[2],
]
