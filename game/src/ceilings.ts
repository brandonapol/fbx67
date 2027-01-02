import type { SpaceId } from './levels.ts'
import type { Box } from './world.ts'
import { DORM, HANGAR, LAB, SQUADRON } from './eielson.ts'
import type { Rect } from './downtown.ts'

// Overhead ceilings and pitched roofs for every interior space and Eielson's walkable indoor buildings (#543).
// Pure data and geometry helpers: render.ts draws these as non-solid, downward-facing (single-sided) surfaces with
// camera-above-ceiling cutaway so open sky never bleeds above walls while player collision, camera.ts wall blocks,
// and overhead probe cameras remain completely unaffected.

export type BeamSpec = Readonly<{
  color: string
  // Spacing between rafters/beams in meters across the room.
  spacing: number
  // Beam cross-section width and drop depth below the ceiling plane.
  width: number
  depth: number
  // Axis each beam runs along: 'x' spans width (repeated along z), 'z' spans depth (repeated along x).
  along: 'x' | 'z'
}>

export type FlatCeiling = Readonly<{
  kind: 'flat'
  box: Box
  // Height of the ceiling underside in meters (>= 3.0 m, safely above camera.CEILING = 2.7 m).
  y: number
  color: string
  // Matte PBR roughness (>= 0.7; PlayCanvas StandardMaterial gloss = 1 - roughness).
  roughness: number
  beams?: BeamSpec
}>

export type PitchedRoof = Readonly<{
  kind: 'pitched'
  box: Box
  // Eave height meeting the side walls and ridge peak height meeting the ridge pole.
  eaveY: number
  ridgeY: number
  // Axis the ridge runs along: 'x' means the ridge runs east-west at z = box.z.
  ridge: 'x' | 'z'
  color: string
  roughness: number
}>

export type Ceiling = FlatCeiling | PitchedRoof

export type BeamBox = Readonly<{ x: number; y: number; z: number; w: number; h: number; d: number; color: string }>

export type MeshData = Readonly<{
  positions: readonly number[]
  normals: readonly number[]
  indices: readonly number[]
}>

// Slight overhang over perimeter wall centerlines so no hairline sky gap appears at the wall-to-ceiling seam.
const WALL_OVERHANG = 0.3

const flat = (
  w: number,
  d: number,
  y: number,
  color: string,
  roughness: number,
  beams?: BeamSpec,
): FlatCeiling => ({
  kind: 'flat',
  box: { x: 0, z: 0, w: w + WALL_OVERHANG, d: d + WALL_OVERHANG },
  y,
  color,
  roughness,
  ...(beams ? { beams } : {}),
})

const fromRect = (r: Rect, y: number, color: string, roughness: number, beams?: BeamSpec): FlatCeiling => ({
  kind: 'flat',
  box: { x: (r[0] + r[1]) / 2, z: (r[2] + r[3]) / 2, w: r[1] - r[0] + 0.2, d: r[3] - r[2] + 0.2 },
  y,
  color,
  roughness,
  ...(beams ? { beams } : {}),
})

// Lucy's kitchen (Act 2 kitchen and Act 3 winterKitchen): warm plaster ceiling with timber rafters.
const kitchenCeiling: FlatCeiling = flat(6, 5, 3.0, '#877d6a', 0.86, {
  color: '#634a32',
  spacing: 2.0,
  width: 0.12,
  depth: 0.1,
  along: 'z',
})

// The Silver Pan (Prologue bar, Act 1 pan, Act 2 steak): dark matte timber ceiling with exposed beams.
const silverPanCeiling: FlatCeiling = flat(12, 10, 3.0, '#523b2a', 0.85, {
  color: '#3d291c',
  spacing: 3.0,
  width: 0.16,
  depth: 0.12,
  along: 'z',
})

// Walkable indoor buildings on Eielson Air Force Base (eielson.ts: WALL_H = 3, FLOOR = 0.3, bulbs at 2.9).
const eielsonCeilings: readonly Ceiling[] = [
  fromRect(DORM, 3.0, '#757368', 0.88, { color: '#5b5950', spacing: 10.0, width: 0.18, depth: 0.08, along: 'z' }),
  fromRect(SQUADRON, 3.0, '#7c7a70', 0.88, { color: '#605e56', spacing: 10.0, width: 0.18, depth: 0.08, along: 'z' }),
  fromRect(LAB, 3.0, '#6d7572', 0.88, { color: '#545c59', spacing: 10.0, width: 0.18, depth: 0.08, along: 'z' }),
  fromRect(HANGAR, 3.0, '#5f676a', 0.82, { color: '#485054', spacing: 8.0, width: 0.22, depth: 0.08, along: 'z' }),
]

// The land office (Act 1 office, Act 2 letGo): pale plaster ceiling with timber beams.
const landOfficeCeiling: FlatCeiling = flat(12, 10, 3.2, '#7d7768', 0.88, {
  color: '#5c5548',
  spacing: 3.0,
  width: 0.14,
  depth: 0.12,
  along: 'z',
})

// Ceiling definitions keyed by SpaceId. Every interior: true space has an entry, plus Eielson's walkable buildings.
export const ceilings: Readonly<Partial<Record<SpaceId, readonly Ceiling[]>>> = {
  bar: [silverPanCeiling],
  pan: [silverPanCeiling],
  steak: [silverPanCeiling],
  boarding: [
    flat(16, 14, 3.0, '#746756', 0.88, {
      color: '#564738',
      spacing: 4.0,
      width: 0.14,
      depth: 0.1,
      along: 'z',
    }),
  ],
  room: [
    flat(6, 6, 3.0, '#726452', 0.88, {
      color: '#534334',
      spacing: 3.0,
      width: 0.12,
      depth: 0.1,
      along: 'x',
    }),
  ],
  helpTent: [
    {
      kind: 'pitched',
      box: { x: 0, z: 0, w: 12 + 0.2, d: 9 + 0.2 },
      eaveY: 2.6,
      ridgeY: 3.15,
      ridge: 'x',
      color: '#6d6b52',
      roughness: 0.9,
    },
  ],
  office: [landOfficeCeiling],
  letGo: [landOfficeCeiling],
  records: [
    {
      kind: 'flat',
      box: { x: 0, z: 2, w: 12 + WALL_OVERHANG, d: 14 + WALL_OVERHANG },
      y: 3.2,
      color: '#7d7768',
      roughness: 0.88,
      beams: {
        color: '#5c5548',
        spacing: 3.0,
        width: 0.14,
        depth: 0.12,
        along: 'z',
      },
    },
  ],
  jail: [
    flat(10, 8, 3.0, '#686860', 0.9, {
      color: '#52524c',
      spacing: 3.3,
      width: 0.16,
      depth: 0.12,
      along: 'z',
    }),
  ],
  kitchen: [kitchenCeiling],
  winterKitchen: [kitchenCeiling],
  hospital: [
    flat(12, 9, 3.0, '#969186', 0.9, {
      color: '#7a766c',
      spacing: 3.0,
      width: 0.14,
      depth: 0.1,
      along: 'z',
    }),
  ],
  post: [
    flat(7, 6, 3.0, '#7d7b70', 0.88, {
      color: '#5c5a50',
      spacing: 2.4,
      width: 0.14,
      depth: 0.1,
      along: 'z',
    }),
  ],
  hotelLunch: [
    flat(12, 10, 3.2, '#6b5845', 0.86, {
      color: '#4e3d2d',
      spacing: 3.0,
      width: 0.16,
      depth: 0.12,
      along: 'z',
    }),
  ],
  hotelBar: [
    flat(14, 10, 3.0, '#4f3a2b', 0.82, {
      color: '#3a281c',
      spacing: 3.5,
      width: 0.16,
      depth: 0.12,
      along: 'z',
    }),
  ],
  cafe: [
    flat(10, 7, 3.0, '#8a7f68', 0.86, {
      color: '#685d4b',
      spacing: 2.5,
      width: 0.12,
      depth: 0.1,
      along: 'z',
    }),
  ],
  curlysHangar: [
    flat(12, 10, 4.2, '#5a6063', 0.85, {
      color: '#454a4d',
      spacing: 3.0,
      width: 0.18,
      depth: 0.14,
      along: 'z',
    }),
  ],
  hall: [
    flat(14, 11, 3.0, '#847d6c', 0.88, {
      color: '#635848',
      spacing: 3.5,
      width: 0.16,
      depth: 0.12,
      along: 'z',
    }),
  ],
  igloo: [
    flat(8, 6, 3.0, '#787770', 0.92, {
      color: '#5e5d58',
      spacing: 2.6,
      width: 0.16,
      depth: 0.1,
      along: 'z',
    }),
  ],
  story: [flat(8, 8, 3.0, '#242830', 0.9)],
  // Walkable indoor buildings on Eielson Air Force Base (shared with barracks and rashBarracks).
  eielson: eielsonCeilings,
  barracks: eielsonCeilings,
  rashBarracks: eielsonCeilings,
}

export const ceilingsFor = (id: SpaceId): readonly Ceiling[] => ceilings[id] ?? []

export const ceilingPeakY = (c: Ceiling): number => (c.kind === 'flat' ? c.y : c.ridgeY)

// Underside height of a ceiling or pitched roof directly above (x, z).
export const ceilingHeightAt = (c: Ceiling, x: number, z: number): number => {
  if (c.kind === 'flat') return c.y
  const half = c.ridge === 'x' ? c.box.d / 2 : c.box.w / 2
  const offset = c.ridge === 'x' ? Math.abs(z - c.box.z) : Math.abs(x - c.box.x)
  const t = half > 0 ? Math.min(1, offset / half) : 0
  return c.ridgeY - t * (c.ridgeY - c.eaveY)
}

const inFootprint = (b: Box, x: number, z: number): boolean =>
  Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2

// Margin below the ceiling at which an elevated camera cuts the ceiling away so overhead probes are never blocked.
export const CUTAWAY_MARGIN = 0.05

// Whether a ceiling group should be rendered for a camera at `eye`: visible when the camera is below the ceiling
// underside, hidden when an overhead camera sits at or above it.
export const ceilingVisible = (c: Ceiling, eye: readonly [number, number, number]): boolean => {
  const limit = c.kind === 'pitched' && inFootprint(c.box, eye[0], eye[2]) ? ceilingHeightAt(c, eye[0], eye[2]) : ceilingPeakY(c)
  return eye[1] < limit - CUTAWAY_MARGIN
}

// Non-solid rafter/beam boxes hanging flush under a flat ceiling plane.
export const beamBoxes = (c: FlatCeiling): readonly BeamBox[] => {
  const b = c.beams
  if (!b || b.spacing <= 0) return []
  const span = b.along === 'z' ? c.box.w : c.box.d
  const length = (b.along === 'z' ? c.box.d : c.box.w) - WALL_OVERHANG
  const count = Math.floor(span / b.spacing)
  if (count <= 0 || length <= 0) return []
  const centerY = c.y - b.depth / 2
  const result: BeamBox[] = []
  for (let i = 1; i < count; i++) {
    const offset = -span / 2 + (span * i) / count
    if (b.along === 'z') {
      result.push({ x: c.box.x + offset, y: centerY, z: c.box.z, w: b.width, h: b.depth, d: length, color: b.color })
    } else {
      result.push({ x: c.box.x, y: centerY, z: c.box.z + offset, w: length, h: b.depth, d: b.width, color: b.color })
    }
  }
  return result
}

const normalize = (x: number, y: number, z: number): readonly [number, number, number] => {
  const len = Math.hypot(x, y, z)
  return len > 1e-9 ? [x / len, y / len, z / len] : [0, -1, 0]
}

// Inward-facing, single-sided mesh for a pitched roof (two sloped roof panels + two gable end triangles).
// PlayCanvas uses CCW front-face winding, so every triangle's (v1 - v0) x (v2 - v0) points inward into the space.
export const pitchedMeshData = (c: PitchedRoof): MeshData => {
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []

  const addTri = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    d: readonly [number, number, number],
    n: readonly [number, number, number],
  ): void => {
    const base = positions.length / 3
    positions.push(...a, ...b, ...d)
    normals.push(...n, ...n, ...n)
    indices.push(base, base + 1, base + 2)
  }

  const addQuad = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    d: readonly [number, number, number],
    e: readonly [number, number, number],
    n: readonly [number, number, number],
  ): void => {
    const base = positions.length / 3
    positions.push(...a, ...b, ...d, ...e)
    normals.push(...n, ...n, ...n, ...n)
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  const x0 = c.box.x - c.box.w / 2
  const x1 = c.box.x + c.box.w / 2
  const z0 = c.box.z - c.box.d / 2
  const z1 = c.box.z + c.box.d / 2
  const dy = c.ridgeY - c.eaveY

  if (c.ridge === 'x') {
    const halfD = c.box.d / 2
    const nNorth = normalize(0, -halfD, dy)
    const nSouth = normalize(0, -halfD, -dy)
    // North slope (faces down & south)
    addQuad([x0, c.eaveY, z0], [x1, c.eaveY, z0], [x1, c.ridgeY, c.box.z], [x0, c.ridgeY, c.box.z], nNorth)
    // South slope (faces down & north)
    addQuad([x0, c.ridgeY, c.box.z], [x1, c.ridgeY, c.box.z], [x1, c.eaveY, z1], [x0, c.eaveY, z1], nSouth)
    // West gable triangle (faces east, +X)
    addTri([x0, c.eaveY, z0], [x0, c.ridgeY, c.box.z], [x0, c.eaveY, z1], [1, 0, 0])
    // East gable triangle (faces west, -X)
    addTri([x1, c.eaveY, z1], [x1, c.ridgeY, c.box.z], [x1, c.eaveY, z0], [-1, 0, 0])
  } else {
    const halfW = c.box.w / 2
    const nWest = normalize(dy, -halfW, 0)
    const nEast = normalize(-dy, -halfW, 0)
    // West slope (faces down & east)
    addQuad([x0, c.eaveY, z1], [x0, c.eaveY, z0], [c.box.x, c.ridgeY, z0], [c.box.x, c.ridgeY, z1], nWest)
    // East slope (faces down & west)
    addQuad([c.box.x, c.ridgeY, z1], [c.box.x, c.ridgeY, z0], [x1, c.eaveY, z0], [x1, c.eaveY, z1], nEast)
    // North gable triangle (faces south, +Z)
    addTri([x1, c.eaveY, z0], [c.box.x, c.ridgeY, z0], [x0, c.eaveY, z0], [0, 0, 1])
    // South gable triangle (faces north, -Z)
    addTri([x0, c.eaveY, z1], [c.box.x, c.ridgeY, z1], [x1, c.eaveY, z1], [0, 0, -1])
  }

  return { positions, normals, indices }
}
