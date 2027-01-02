import type { Clock } from '../../text-game/src/types.ts'
import type { Season } from '../../text-game/src/story.ts'
import { stageOf } from './freezeup.ts'
import type { Mark, Prop, Space, SpaceId } from './levels.ts'
import type { Lighting } from './lighting.ts'
import { sunDirection } from './lighting.ts'

// Authentic Interior Alaska / Fairbanks deep-winter atmospheric optics (#573):
// 1. Sun dogs (parhelia), 22° circular ice-crystal halo, and horizontal parhelic streak on low-sun winter days.
// 2. Vertical ice-crystal light pillars rising above outdoor lamps in winter blue hour and -40°F sodium ice fog.
// 3. Suspended diamond-dust glints in sub-zero air and low-altitude blowing snow spindrift on exposed snowfields.
// Pure data and math: winterOpticsView.ts draws them in PlayCanvas, and winterOptics.test.ts verifies all bounds.

export type Vec3 = readonly [number, number, number]

export const PARHELION_ANGLE_DEG = 22
export const SKY_OPTICS_RADIUS = 160
export const PILLAR_HEIGHT_MIN = 6
export const PILLAR_HEIGHT_MAX = 18
export const DIAMOND_DUST_COUNT = 96
export const SPINDRIFT_COUNT = 28

// Exposed winter snowfields where low ground-hugging spindrift blows across open terrain.
export const SPINDRIFT_SPACES: ReadonlySet<SpaceId> = new Set(['owensCamp', 'search', 'wreck', 'strip'])

// Grounded, painterly Fairbanks winter optics palette: every color strictly < 70% HSV saturation and never clipped
// pure white (docs/art/README.md, Materials no-go list).
export const WINTER_OPTICS_PALETTE = {
  parhelionInner: '#e3b58c',
  parhelionOuter: '#c4d4e6',
  halo: '#dfd4ca',
  parhelicStreak: '#d8dce3',
  pillarSodium: '#e8a85c',
  pillarTungsten: '#dfc496',
  pillarBeaconRed: '#c96b63',
  pillarBeaconBlue: '#6c8bc4',
  dustAlpenglow: '#e8ddd0',
  dustBlueHour: '#b8c6dc',
  dustSodium: '#dfb88a',
  spindriftAlpenglow: '#e4dad6',
  spindriftBlueHour: '#8d9bb8',
  spindriftSodium: '#a69278',
} as const

export const hexToRgb = (hex: string): Vec3 => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

// HSV saturation in [0, 1] for an sRGB hex color.
export const hsvSaturation = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex)
  const hi = Math.max(r, g, b)
  const lo = Math.min(r, g, b)
  return hi <= 1e-6 ? 0 : (hi - lo) / hi
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
const rad = (deg: number): number => (deg * Math.PI) / 180
const deg = (r: number): number => (r * 180) / Math.PI

// Deterministic hash in [0, 1) for particle seeding without runtime randomness.
const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

const wrap = (v: number, span: number): number => ((((v + span / 2) % span) + span) % span) - span / 2

// --- 1. Sun dogs (parhelia), 22° ice halo, and parhelic streak -------------------------------------------------------

export type ParhelionSpec = Readonly<{
  side: 'left' | 'right'
  dir: Vec3
  azimuthDeg: number
  elevationDeg: number
  innerColor: string
  outerColor: string
  opacity: number
  sizeDeg: number
}>

export type HaloSpec = Readonly<{
  centerDir: Vec3
  radiusDeg: number
  thicknessDeg: number
  color: string
  opacity: number
}>

export type ParhelicStreakSpec = Readonly<{
  azimuthDeg: number
  elevationDeg: number
  spanDeg: number
  color: string
  opacity: number
}>

export type SunDogsSpec = Readonly<{
  sunDir: Vec3
  left: ParhelionSpec
  right: ParhelionSpec
  halo: HaloSpec
  parhelicStreak: ParhelicStreakSpec
  shimmer: boolean
}>

// Exact azimuth delta (in degrees) on the parhelic circle (same elevation e as the sun) that yields an exact
// 22-degree 3D angular separation from the sun direction: cos(22°) = sin²(e) + cos²(e) * cos(Δa).
const parhelionAzimuthDelta = (elevationDeg: number): number => {
  const e = rad(elevationDeg)
  const cosE = Math.cos(e)
  if (cosE <= 1e-4) return PARHELION_ANGLE_DEG
  const sinE = Math.sin(e)
  const cosDelta = clamp((Math.cos(rad(PARHELION_ANGLE_DEG)) - sinE * sinE) / (cosE * cosE), -1, 1)
  return deg(Math.acos(cosDelta))
}

const normalizeAzimuth = (a: number): number => ((a % 360) + 360) % 360

// Sun dogs and 22° ice halo appear only on outdoor winter day / alpenglow scenes with the low winter sun up.
export const sunDogsSpec = (
  l: Pick<Lighting, 'grade' | 'sunUp' | 'sunAzimuth' | 'sunElevation'>,
  season: Season,
  interior: boolean,
  reduced = false,
): SunDogsSpec | undefined => {
  if (interior || season !== 'winter' || l.grade !== 'alpenglow' || !l.sunUp) return undefined
  const sunDir = sunDirection(l)
  const delta = parhelionAzimuthDelta(l.sunElevation)
  // Lower winter sun produces crisper, slightly brighter ice-plate parhelia.
  const lowFactor = clamp(1 - l.sunElevation / 18, 0.45, 1)
  const makeDog = (side: 'left' | 'right', sign: -1 | 1): ParhelionSpec => {
    const az = normalizeAzimuth(l.sunAzimuth + sign * delta)
    return {
      side,
      dir: sunDirection({ sunAzimuth: az, sunElevation: l.sunElevation }),
      azimuthDeg: az,
      elevationDeg: l.sunElevation,
      innerColor: WINTER_OPTICS_PALETTE.parhelionInner,
      outerColor: WINTER_OPTICS_PALETTE.parhelionOuter,
      opacity: Number((0.28 + 0.14 * lowFactor).toFixed(3)),
      sizeDeg: 4.8,
    }
  }
  return {
    sunDir,
    left: makeDog('left', -1),
    right: makeDog('right', 1),
    halo: {
      centerDir: sunDir,
      radiusDeg: PARHELION_ANGLE_DEG,
      thicknessDeg: 2.2,
      color: WINTER_OPTICS_PALETTE.halo,
      opacity: Number((0.14 + 0.06 * lowFactor).toFixed(3)),
    },
    parhelicStreak: {
      azimuthDeg: normalizeAzimuth(l.sunAzimuth),
      elevationDeg: l.sunElevation,
      spanDeg: 58,
      color: WINTER_OPTICS_PALETTE.parhelicStreak,
      opacity: Number((0.09 + 0.04 * lowFactor).toFixed(3)),
    },
    shimmer: !reduced,
  }
}

// --- 2. Vertical ice-crystal light pillars ---------------------------------------------------------------------------

export type PillarKind = 'sodium' | 'tungsten' | 'beacon'

export type LightPillar = Readonly<{
  at: Vec3
  kind: PillarKind
  color: string
  height: number
  width: number
  opacity: number
  shimmer: boolean
  while?: Mark
}>

const classifyPropColor = (hex: string): 'red' | 'blue' | 'warm' => {
  const [r, g, b] = hexToRgb(hex)
  if (r > 0.55 && r > g * 1.6 && r > b * 1.6) return 'red'
  if (b > 0.5 && b > r * 1.4 && b > g * 1.15) return 'blue'
  return 'warm'
}

const distSqXZ = (a: Vec3, b: Vec3): number => {
  const dx = a[0] - b[0]
  const dz = a[2] - b[2]
  return dx * dx + dz * dz
}

// Vertical ice-crystal light pillars rise straight up above outdoor lamps in deep-winter dusk/night
// (blueHour / sodium -40°F ice fog). Zero pillars indoors, in daylight alpenglow, or in non-winter seasons.
export const lightPillarsFor = (
  space: Pick<Space, 'interior' | 'props'>,
  l: Pick<Lighting, 'grade' | 'lamp'>,
  season: Season,
  props: readonly Prop[] = space.props,
  reduced = false,
  activeWhile?: (mark: Mark) => boolean,
): readonly LightPillar[] => {
  if (space.interior || season !== 'winter') return []
  if (l.grade !== 'blueHour' && l.grade !== 'sodium') return []

  const iceFog = l.grade === 'sodium'
  const out: LightPillar[] = []

  const pushPillar = (
    at: Vec3,
    kind: PillarKind,
    color: string,
    height: number,
    width: number,
    opacity: number,
    mark?: Mark,
  ): void => {
    out.push({
      at,
      kind,
      color,
      height: clamp(height, PILLAR_HEIGHT_MIN, PILLAR_HEIGHT_MAX),
      width,
      opacity,
      shimmer: !reduced,
      ...(mark ? { while: mark } : {}),
    })
  }

  // Primary outdoor streetlamp from lighting.ts (tallest pillar in the space).
  if (l.lamp) {
    pushPillar(
      l.lamp.at,
      iceFog ? 'sodium' : 'tungsten',
      iceFog ? WINTER_OPTICS_PALETTE.pillarSodium : WINTER_OPTICS_PALETTE.pillarTungsten,
      iceFog ? 16.5 : 11.0,
      iceFog ? 1.15 : 0.82,
      iceFog ? 0.36 : 0.22,
    )
  }

  // Derive pillars from every glowing outdoor lamp / beacon / yard light prop, deduplicated against l.lamp.
  for (const p of props) {
    if (!p.glow || p.unseen) continue
    if (p.while && activeWhile && !activeWhile(p.while)) continue
    const at: Vec3 = [p.box.x, (p.y ?? 0) + p.h * 0.5, p.box.z]
    if (out.some((existing) => distSqXZ(existing.at, at) < 1.44 && Math.abs(existing.at[1] - at[1]) < 1.5)) continue

    const tone = classifyPropColor(p.color)
    if (tone === 'red' || tone === 'blue') {
      pushPillar(
        at,
        'beacon',
        tone === 'red' ? WINTER_OPTICS_PALETTE.pillarBeaconRed : WINTER_OPTICS_PALETTE.pillarBeaconBlue,
        iceFog ? 9.5 : 6.8,
        iceFog ? 0.72 : 0.55,
        iceFog ? 0.28 : 0.18,
        p.while,
      )
      continue
    }

    const highFixture = at[1] >= 2.2
    const kind: PillarKind = iceFog && highFixture ? 'sodium' : 'tungsten'
    const color = kind === 'sodium' ? WINTER_OPTICS_PALETTE.pillarSodium : WINTER_OPTICS_PALETTE.pillarTungsten
    const height = iceFog ? (highFixture ? 13.5 : 8.8) : highFixture ? 8.5 : 6.5
    const width = iceFog ? (highFixture ? 0.96 : 0.72) : highFixture ? 0.72 : 0.58
    const opacity = iceFog ? (highFixture ? 0.31 : 0.24) : highFixture ? 0.2 : 0.16
    pushPillar(at, kind, color, height, width, opacity, p.while)
  }

  return out
}

// --- 3. Diamond dust & low blowing snow spindrift --------------------------------------------------------------------

export type DiamondGlint = Readonly<{
  pos: Vec3
  scale: number
  alpha: number
}>

export type DiamondDustFrame = Readonly<{
  active: boolean
  color: string
  opacity: number
  glints: readonly DiamondGlint[]
}>

export const diamondDustActive = (season: Season, clock: Clock | undefined, interior: boolean): boolean => {
  if (interior) return false
  if (season === 'winter') return true
  if (season === 'freezeup') {
    const stage = stageOf(season, clock)
    return stage === 'snow' || stage === 'skim'
  }
  return false
}

const dustColorFor = (grade: Lighting['grade']): string => {
  if (grade === 'sodium') return WINTER_OPTICS_PALETTE.dustSodium
  if (grade === 'blueHour') return WINTER_OPTICS_PALETTE.dustBlueHour
  return WINTER_OPTICS_PALETTE.dustAlpenglow
}

const DUST_SPAN_XZ = 22
const DUST_SPAN_Y = 7

// Sparse suspended ice-crystal glints drifting in sub-zero air around the camera.
// Frozen in place with steady alpha when reduced === true.
export const diamondDustStep = (
  center: Vec3,
  t: number,
  l: Pick<Lighting, 'grade'>,
  season: Season,
  interior: boolean,
  clock?: Clock,
  reduced = false,
): DiamondDustFrame => {
  const color = dustColorFor(l.grade)
  if (!diamondDustActive(season, clock, interior)) return { active: false, color, opacity: 0, glints: [] }

  const deepWinter = season === 'winter'
  const baseOpacity = (deepWinter ? 1 : 0.55) * (l.grade === 'alpenglow' ? 0.42 : l.grade === 'sodium' ? 0.36 : 0.3)
  const time = reduced ? 0 : t

  const glints: DiamondGlint[] = Array.from({ length: DIAMOND_DUST_COUNT }, (_, i) => {
    const bx = (hash(i * 3 + 1) - 0.5) * DUST_SPAN_XZ
    const by = (hash(i * 3 + 2) - 0.5) * DUST_SPAN_Y
    const bz = (hash(i * 3 + 3) - 0.5) * DUST_SPAN_XZ
    const phase = hash(i * 7 + 5) * Math.PI * 2
    const driftSpeed = 0.25 + hash(i * 11 + 2) * 0.35
    const fallSpeed = 0.1 + hash(i * 13 + 4) * 0.14

    const dx = bx + time * driftSpeed + Math.sin(time * 0.6 + phase) * 0.28
    const dy = by - time * fallSpeed + Math.cos(time * 0.45 + phase) * 0.12
    const dz = bz + time * driftSpeed * 0.35

    const x = center[0] + wrap(dx - center[0], DUST_SPAN_XZ)
    const y = Math.max(0.25, center[1] + wrap(dy - center[1], DUST_SPAN_Y))
    const z = center[2] + wrap(dz - center[2], DUST_SPAN_XZ)

    const twinkle = reduced ? 0.72 : 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * (1.8 + hash(i * 5 + 9) * 2.2) + phase), 3)
    const scale = (0.022 + hash(i * 17 + 1) * 0.024) * (0.75 + 0.35 * twinkle)

    return { pos: [x, y, z], scale, alpha: baseOpacity * twinkle }
  })

  return { active: true, color, opacity: baseOpacity, glints }
}

export type SpindriftRibbon = Readonly<{
  pos: Vec3
  length: number
  height: number
  yawRad: number
  alpha: number
}>

export type SpindriftFrame = Readonly<{
  active: boolean
  color: string
  opacity: number
  ribbons: readonly SpindriftRibbon[]
}>

export const spindriftActive = (spaceId: SpaceId, season: Season, clock: Clock | undefined, interior: boolean): boolean =>
  diamondDustActive(season, clock, interior) && SPINDRIFT_SPACES.has(spaceId)

const spindriftColorFor = (grade: Lighting['grade']): string => {
  if (grade === 'sodium') return WINTER_OPTICS_PALETTE.spindriftSodium
  if (grade === 'blueHour') return WINTER_OPTICS_PALETTE.spindriftBlueHour
  return WINTER_OPTICS_PALETTE.spindriftAlpenglow
}

const SPINDRIFT_SPAN = 36
// Steady northwest-to-southeast katabatic drift across Interior snowfields.
const WIND_YAW = 0.42
const WIND_DX = Math.cos(WIND_YAW)
const WIND_DZ = Math.sin(WIND_YAW)

// Low-altitude ground-hugging blowing snow spindrift ribbons across exposed snowfields.
export const spindriftStep = (
  spaceId: SpaceId,
  center: Vec3,
  groundY: number,
  t: number,
  l: Pick<Lighting, 'grade'>,
  season: Season,
  interior: boolean,
  clock?: Clock,
  reduced = false,
): SpindriftFrame => {
  const color = spindriftColorFor(l.grade)
  if (!spindriftActive(spaceId, season, clock, interior)) return { active: false, color, opacity: 0, ribbons: [] }

  const deepWinter = season === 'winter'
  const baseOpacity = (deepWinter ? 1 : 0.6) * (l.grade === 'alpenglow' ? 0.22 : l.grade === 'sodium' ? 0.16 : 0.18)
  const time = reduced ? 0 : t

  const ribbons: SpindriftRibbon[] = Array.from({ length: SPINDRIFT_COUNT }, (_, i) => {
    const bx = (hash(i * 19 + 3) - 0.5) * SPINDRIFT_SPAN
    const bz = (hash(i * 23 + 7) - 0.5) * SPINDRIFT_SPAN
    const speed = 2.4 + hash(i * 29 + 1) * 1.8
    const relX = wrap(bx + time * speed * WIND_DX - center[0], SPINDRIFT_SPAN)
    const relZ = wrap(bz + time * speed * WIND_DZ - center[2], SPINDRIFT_SPAN)
    const edgeFade = Math.max(0, 1 - Math.hypot(relX, relZ) / (SPINDRIFT_SPAN * 0.55))

    const y = groundY + 0.12 + hash(i * 31 + 5) * 0.34
    const length = 2.2 + hash(i * 37 + 2) * 2.6
    const height = 0.22 + hash(i * 41 + 4) * 0.22
    const yawRad = WIND_YAW + (hash(i * 43 + 6) - 0.5) * 0.18

    return {
      pos: [center[0] + relX, y, center[2] + relZ],
      length,
      height,
      yawRad,
      alpha: baseOpacity * (0.45 + 0.55 * edgeFade),
    }
  })

  return { active: true, color, opacity: baseOpacity, ribbons }
}

// Convenience check: whether any winter optical effect can appear for this space and season/clock.
export const winterOpticsActive = (season: Season, clock: Clock | undefined, interior: boolean): boolean =>
  diamondDustActive(season, clock, interior)
