import type { CacheSpot } from '../../text-game/src/types.ts'
import type { ClipId } from './cast.ts'
import type { Prop, Space } from './levels.ts'
import type { Box, Vec } from './world.ts'
import { angleTo, distance, hits, vec } from './world.ts'
import { CREEK_FAR, CREEK_NEAR, SPRUCE_IN_CAMP, WILLOWS, groundY, hash, surfaceAt } from './campGround.ts'

// The survey camp (#49), Prologue, place surveyCamp: a gravel bar on a clearwater creek (campGround.ts), Curly's
// floatplane pulled up on it, the cook tent, the old meat cache on stilts, the survey marker on its rise, gear crates
// and a fire ring. Owen has three places to hide his notes: under a floorboard behind the stove in the cook tent, up the
// ladder in the cache, and dug in at the marker. Curly is on his routine by the plane (curly.ts).
//
// The props are what stops Owen and what Curly cannot see through. The tent, the cache, the marker, the trees and the
// willow are drawn by the camp's own view (campView.ts) with real shapes; their props here are `unseen`.

// Seconds held to hide the notes at a spot.
export const HIDE_TIME = 2.5

export const STOVE = vec(5.6, -0.5)
export const CACHE = vec(9.2, 3.8)
export const MARKER = vec(1.8, -8.1)

// The cook tent: a wall tent, door to the south, the stove just inside the door.
export const TENT = Object.freeze({ x: 6, z: -2.4, w: 3.6, d: 3.0, wall: 1.3, ridge: 2.3 })
export const STOVE_AT = vec(5.5, -1.4)
// Where Owen comes up the bar, a few steps past the nose of Curly's plane (flight.ts, PARKED), facing the cook tent: the
// camera hangs behind him short of the plane, its hull and wing out of the frame.
export const SPAWN = vec(-7, 1)
export const SPAWN_FACING = angleTo(SPAWN, vec(TENT.x, TENT.z))

// The meat cache: a box on four poles, the ladder up its south face.
export const CACHE_BOX = Object.freeze({ x: 9.2, z: 5.2, w: 1.8, d: 1.6, legs: 1.9, h: 1.2 })
export const LADDER_FOOT = vec(9.2, 3.95)
// The survey marker: a brass cap on an iron pipe, on the rise.
export const MARKER_AT = vec(1.8, -9.3)
export const DRUM = vec(-5.5, 6.7)
export const FIRE_RING = vec(0.8, 3.4)
// The west stump beside the fire ring where Curly sits with coffee once Owen has hidden the notes.
export const FIRE_SEAT = vec(FIRE_RING.x - 1.2, FIRE_RING.z + 0.6)
export const CRATES: readonly Readonly<{ at: Vec; yaw: number }>[] = [
  { at: vec(8.45, -2.0), yaw: 0.1 },
  { at: vec(8.5, -2.85), yaw: -0.05 },
  { at: vec(8.45, -2.4), yaw: 0.3 },
]
export const JERRY_CANS: readonly Readonly<{ at: Vec; yaw: number }>[] = [
  { at: vec(-5.95, 6.05), yaw: 0.2 },
  { at: vec(-5.6, 5.85), yaw: 1.4 },
  { at: vec(-5.25, 6.15), yaw: 0.9 },
]

const edges = (w: number, d: number): readonly Prop[] => [
  { box: { x: 0, z: -d / 2 - 0.5, w: w + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: 0, z: d / 2 + 0.5, w: w + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: -w / 2 - 0.5, z: 0, w: 1, d: d + 2 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: w / 2 + 0.5, z: 0, w: 1, d: d + 2 }, h: 0.01, color: '#000000', solid: true },
]

const unseen = (p: Omit<Prop, 'unseen'>): Prop => ({ ...p, unseen: true })

export const campProps: readonly Prop[] = [
  ...edges(28, 24),
  // The creek, and the plane pulled up on the bar (drawn by the flight's own hull, flight.ts).
  unseen({ box: { x: 0, z: (CREEK_NEAR + CREEK_FAR) / 2 + 0.2, w: 28, d: CREEK_FAR - CREEK_NEAR + 0.4 }, h: 0.05, color: '#4f6f78', solid: true }),
  unseen({ box: { x: -9, z: 7.2, w: 1.1, d: 5.2 }, h: 1.2, y: 0.5, color: '#c9c2b0', solid: true, occludes: true, while: 'parked' }),
  // The fuel drum by the cans.
  { box: { x: DRUM.x, z: DRUM.z, w: 0.6, d: 0.6 }, h: 0.88, color: '#7a2a1c', solid: true, shape: 'cylinder' },
  unseen({ box: { x: TENT.x, z: TENT.z, w: TENT.w, d: TENT.d }, h: TENT.ridge, color: '#d8ceb0', solid: true, occludes: true }),
  unseen({ box: { x: CACHE_BOX.x, z: CACHE_BOX.z, w: CACHE_BOX.w, d: CACHE_BOX.d }, h: CACHE_BOX.legs + CACHE_BOX.h, color: '#6a5034', solid: true }),
  unseen({ box: { x: MARKER_AT.x, z: MARKER_AT.z, w: 0.3, d: 0.3 }, h: 1.3, y: groundY(MARKER_AT.x, MARKER_AT.z), color: '#d9c25a', solid: true }),
  ...CRATES.map((c) => unseen({ box: { x: c.at.x, z: c.at.z, w: 0.62, d: 0.45 }, h: 0.45, color: '#6a5034', solid: true })),
  ...SPRUCE_IN_CAMP.map((p) => unseen({ box: { x: p.x, z: p.z, w: 1.4, d: 1.4 }, h: 4, color: '#2f4a33', solid: true, occludes: true })),
  // The willow: Owen walks through it, Curly cannot see through it.
  ...WILLOWS.map((b) => unseen({ box: b, h: 1.4, color: '#5b7a3a', occludes: true })),
]

export const camp: Space = {
  id: 'camp',
  act: 'Prologue',
  place: 'surveyCamp',
  name: 'The survey camp',
  interior: false,
  size: { w: 28, d: 24 },
  ground: '#6f7a4a',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props: campProps,
  figures: [{ id: 'curly', cast: 'curly', at: vec(-6.4, 5.4), facing: -Math.PI / 2, height: 1.75 }],
  spots: [
    { id: 'stove', x: STOVE.x, z: STOVE.z, r: 1.1, note: 'stove', hold: HIDE_TIME },
    { id: 'cache', x: CACHE.x, z: CACHE.z, r: 1.1, note: 'cache', hold: HIDE_TIME },
    { id: 'marker', x: MARKER.x, z: MARKER.z, r: 1.1, note: 'marker', hold: HIDE_TIME },
    { id: 'plane', x: -7.6, z: 4.6, r: 1.6, prompt: 'Fly home with Curly' },
  ],
}

// How Owen looks while he hides the notes, k from 0 to 1 through the hold: kneeling in the tent door to lift the
// floorboard behind the stove; up the cache's ladder and back down; down on one knee digging at the marker with the
// trenching tool. `lift` raises him off the ground (the ladder), `facing` is the way he faces the work, `tool` is how
// far the board is lifted or the shovel is in its stroke (0 to 1), `rate` is the clip playback speed.
export type HidePose = Readonly<{ spot: CacheSpot; lift: number; facing: number; clip: ClipId; rate: number; tool: number; at?: Vec }>

const RUNG = 0.3

export const hidePose = (spot: CacheSpot, k: number, reduced = false): HidePose => {
  if (spot === 'stove')
    return { spot, lift: 0, facing: Math.PI, clip: 'sneak', rate: reduced ? 0.45 : 0.65, tool: Math.min(1, Math.sin(Math.min(1, k * 1.15) * Math.PI) * 1.4) }
  if (spot === 'cache') {
    // Up four rungs in the first 40%, in at the hatch, and down again in the last 40%.
    const climb = k < 0.4 ? k / 0.4 : k > 0.6 ? (1 - k) / 0.4 : 1
    const climbing = climb > 0 && climb < 1
    return {
      spot,
      lift: 4 * RUNG * climb,
      facing: 0,
      clip: climbing ? 'walk' : reduced ? 'idle' : 'talk',
      rate: climbing ? (reduced ? 0.6 : 0.9) : reduced ? 0.5 : 0.75,
      tool: k > 0.4 && k < 0.6 ? 1 : 0,
      at: LADDER_FOOT,
    }
  }
  return { spot, lift: 0, facing: Math.PI, clip: 'sneak', rate: reduced ? 0.45 : 0.7, tool: 0.5 + 0.5 * Math.sin(k * Math.PI * 6) }
}

// Whether Owen is in stealth cover at the camp: inside willow or tussock brush, or closing in on a hide spot.
export const isCover = (p: Vec): boolean => {
  const s = surfaceAt(p)
  if (s === 'willow' || s === 'tussock') return true
  return camp.spots.some((sp) => sp.id !== 'plane' && distance(p, sp) < 2.2)
}

// --- Camp dressing props (docs/art/README.md#density) ---
// Clustered within 6 m of the cook tent and fire ring at >= 1 prop/m², keeping walk paths, hide spots and Curly's
// sightlines clear, with bare gravel and brush beyond so camp reads as a lived-in pocket in the country.

export const CAMP_DENSITY_RADIUS = 6

export type DressingKind =
  | 'drum'
  | 'jerrycan'
  | 'lantern'
  | 'cookware'
  | 'stake'
  | 'firewood'
  | 'coreBox'
  | 'stool'
  | 'washbasin'
  | 'tarpBundle'

export const DRESSING_KINDS: readonly DressingKind[] = [
  'drum',
  'jerrycan',
  'lantern',
  'cookware',
  'stake',
  'firewood',
  'coreBox',
  'stool',
  'washbasin',
  'tarpBundle',
]

// Largest dimension in meters for each dressing prop kind (every prop >= 0.15 m per docs/art/README.md#density).
export const DRESSING_SIZE: Readonly<Record<DressingKind, number>> = {
  drum: 0.88,
  jerrycan: 0.46,
  lantern: 0.34,
  cookware: 0.28,
  stake: 0.72,
  firewood: 0.52,
  coreBox: 0.68,
  stool: 0.44,
  washbasin: 0.4,
  tarpBundle: 0.64,
}

export type CampDressing = Readonly<{
  kind: DressingKind
  at: Vec
  yaw: number
  scale: number
  size: number
}>

const distToSegment = (p: Vec, a: Vec, b: Vec): number => {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len2 = dx * dx + dz * dz
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t))
}

// Walk corridors kept clear of dressing props (both the prologue's routes in drive.ts and Act 3's ways in owensCamp.ts).
const WALK_SEGMENTS: readonly (readonly [Vec, Vec])[] = [
  // Prologue routes from camp.spawn / back through [-6, 2] -> [-2, -1.5] to each hide spot.
  [SPAWN, vec(-6, 2)],
  [vec(-7.4, 3.8), vec(-6, 2)],
  [vec(-6, 2), vec(-2, -1.5)],
  [vec(-2, -1.5), vec(5.6, 0.5)],
  [vec(5.6, 0.5), vec(5.6, 0.1)],
  [vec(-2, -1.5), vec(7.5, 0.2)],
  [vec(7.5, 0.2), vec(9.2, 3.2)],
  [vec(-2, -1.5), vec(0, -6)],
  [vec(0, -6), vec(1.8, -7.5)],
  // Act 3 ways from Lucy's spawn (-7, 5.4) -> HUB (0.5, 4.0) to each dig spot.
  [vec(-7.0, 5.4), vec(0.5, 4.0)],
  [vec(0.5, 4.0), vec(STOVE.x, STOVE.z + 0.6)],
  [vec(0.5, 4.0), vec(CACHE.x, CACHE.z - 0.3)],
  [vec(0.5, 4.0), vec(1.0, -4.2)],
  [vec(1.0, -4.2), vec(MARKER.x, MARKER.z + 0.3)],
]

// Curly's sightlines from his station at (-6.4, 5.4) to the three hide spots: kept clear of tall dressing props.
const CURLY_STATION = vec(-6.4, 5.4)
const SIGHTLINES: readonly (readonly [Vec, Vec])[] = [
  [CURLY_STATION, STOVE],
  [CURLY_STATION, CACHE],
  [CURLY_STATION, MARKER],
]

const TENT_BOX: Box = { x: TENT.x, z: TENT.z, w: TENT.w, d: TENT.d }
const CACHE_FOOTPRINT: Box = { x: CACHE_BOX.x, z: CACHE_BOX.z, w: CACHE_BOX.w, d: CACHE_BOX.d }
const FIRE_STUMPS: readonly Vec[] = [
  vec(FIRE_RING.x + 1.4, FIRE_RING.z + 0.2),
  FIRE_SEAT,
  vec(FIRE_RING.x + 0.3, FIRE_RING.z - 1.3),
]
// Winter's kicked-over stove & pipe (owensCamp.ts) so summer dressing never overlaps them.
const WINTER_STOVE: Box = { x: STOVE_AT.x + 1.9, z: STOVE_AT.z + 1.8, w: 1.6, d: 1.1 }

const TENT_CENTER = vec(TENT.x, TENT.z)
const TALL_KINDS: ReadonlySet<DressingKind> = new Set(['drum', 'stake'])

const clearForDressing = (p: Vec, kind: DressingKind): boolean => {
  if (Math.abs(p.x) > 13.0 || p.z < -10.8 || p.z > CREEK_NEAR - 0.65) return false
  if (distance(p, TENT_CENTER) > CAMP_DENSITY_RADIUS && distance(p, FIRE_RING) > CAMP_DENSITY_RADIUS) return false
  if (hits(p, TENT_BOX, 0.32) || hits(p, CACHE_FOOTPRINT, 0.35) || hits(p, WINTER_STOVE, 0.25)) return false
  if (distance(p, FIRE_RING) < 0.85) return false
  if (FIRE_STUMPS.some((s) => distance(p, s) < 0.45)) return false
  if (camp.spots.some((s) => distance(p, s) < Math.max(1.35, s.r + 0.25))) return false
  if (distance(p, camp.spawn) < 1.2 || distance(p, vec(-7.0, 5.4)) < 1.2) return false
  if (SPRUCE_IN_CAMP.some((s) => distance(p, s) < 0.95)) return false
  if (CRATES.some((c) => distance(p, c.at) < 0.5)) return false
  if (distance(p, DRUM) < 0.6 || JERRY_CANS.some((c) => distance(p, c.at) < 0.45)) return false
  if (WALK_SEGMENTS.some(([a, b]) => distToSegment(p, a, b) < 0.9)) return false
  if (TALL_KINDS.has(kind) && SIGHTLINES.some(([a, b]) => distToSegment(p, a, b) < 0.8)) return false
  return true
}

// Weighted kind pick per cluster zone: firewood, cookware, stools and lanterns near the fire; core boxes, tarp bundles,
// jerrycans, drums, washbasins and survey stakes around the cook tent and work apron.
const TENT_POOL: readonly DressingKind[] = [
  'firewood', 'coreBox', 'coreBox', 'tarpBundle', 'jerrycan', 'stake', 'stake', 'washbasin', 'lantern', 'cookware', 'stool', 'drum',
]
const FIRE_POOL: readonly DressingKind[] = [
  'firewood', 'firewood', 'cookware', 'cookware', 'stool', 'lantern', 'tarpBundle', 'washbasin', 'jerrycan', 'coreBox', 'stake', 'drum',
]

const buildCampDressing = (): readonly CampDressing[] => {
  const placed: CampDressing[] = []
  const minSep = (k: DressingKind): number => (k === 'drum' || k === 'coreBox' || k === 'tarpBundle' ? 0.5 : 0.38)

  const tryPlace = (kind: DressingKind, at: Vec, yaw: number, scale: number): boolean => {
    if (!clearForDressing(at, kind)) return false
    const sep = minSep(kind)
    if (placed.some((q) => distance(q.at, at) < Math.max(sep, minSep(q.kind)))) return false
    placed.push({ kind, at, yaw, scale, size: DRESSING_SIZE[kind] * scale })
    return true
  }

  // Hand-placed thematic hero clusters right around the cook tent eaves and fire pit.
  const hero: readonly (readonly [DressingKind, number, number, number, number])[] = [
    // Stacked firewood and tarp bundles along the tent's north and west eaves.
    ['firewood', 3.7, -2.8, 0.08, 1.0],
    ['firewood', 3.7, -2.1, -0.05, 0.95],
    ['tarpBundle', 3.6, -3.5, 0.35, 1.0],
    ['washbasin', 3.7, -1.3, 0.2, 1.0],
    ['lantern', 4.3, -4.3, 0.4, 1.0],
    ['coreBox', 5.2, -4.35, 0.05, 1.0],
    ['coreBox', 6.1, -4.35, -0.08, 1.0],
    ['coreBox', 7.0, -4.3, 0.12, 0.95],
    ['drum', 8.3, -3.9, 0.2, 1.0],
    ['jerrycan', 8.4, -3.3, 0.7, 1.0],
    ['stake', 8.3, -1.2, 0.3, 1.0],
    ['stool', 7.6, -0.3, 0.5, 1.0],
    // Fire ring apron: cookware, lantern, stacked firewood, stools, washbasin.
    ['cookware', 1.5, 2.7, 0.3, 1.0],
    ['cookware', 0.1, 2.6, 1.1, 0.95],
    ['lantern', 1.8, 4.3, 0.2, 1.0],
    ['firewood', 0.6, 4.6, 0.15, 1.0],
    ['firewood', -0.1, 4.7, -0.2, 1.0],
    ['stool', 1.9, 2.9, 0.8, 1.0],
    ['washbasin', -0.9, 3.0, 0.4, 1.0],
    ['tarpBundle', -1.5, 4.6, 0.6, 1.0],
    ['jerrycan', -2.0, 5.2, 1.2, 1.0],
    ['drum', -2.6, 5.4, 0.1, 1.0],
  ]
  for (const [kind, x, z, yaw, scale] of hero) tryPlace(kind, vec(x, z), yaw, scale)

  // Deterministic clustered fill within 6 m of TENT and FIRE_RING until each 6 m zone reaches >= 1 prop/m²
  // (pi * 6^2 ≈ 113.1 m² per zone; union ≈ 199.5 m²).
  const countNear = (center: Vec): number => placed.filter((p) => distance(p.at, center) <= CAMP_DENSITY_RADIUS).length
  const fillZone = (center: Vec, pool: readonly DressingKind[], seed: number, target: number): void => {
    for (let i = 0; i < 4000 && countNear(center) < target; i++) {
      const a = hash(i, seed) * Math.PI * 2
      // Slight inward bias so props cluster tighter near the tent/fire and taper toward the 6 m rim.
      const r = 0.8 + (CAMP_DENSITY_RADIUS - 0.85) * Math.pow(hash(seed + 7.1, i + 0.3), 0.62)
      const kind = pool[Math.floor(hash(i + 13.7, seed + 2.3) * pool.length) % pool.length]!
      const yaw = hash(i * 1.3, seed + 19.1) * Math.PI * 2
      const scale = 0.88 + 0.24 * hash(seed + 31.3, i * 1.7)
      tryPlace(kind, vec(center.x + Math.cos(a) * r, center.z + Math.sin(a) * r), yaw, scale)
    }
  }

  fillZone(TENT_CENTER, TENT_POOL, 101, 122)
  fillZone(FIRE_RING, FIRE_POOL, 203, 122)
  // Top up union if overlap left total under 212.
  if (placed.length < 212) fillZone(TENT_CENTER, TENT_POOL, 307, countNear(TENT_CENTER) + (212 - placed.length))

  return placed
}

export const CAMP_DRESSING: readonly CampDressing[] = buildCampDressing()
