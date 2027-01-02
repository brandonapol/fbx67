import type { Place } from '../../text-game/src/types.ts'
import type { Interactable, Vec } from './world.ts'
import { vec } from './world.ts'
import { PERIOD_PAINTS, pickup1967, placeVehicle, sedan1967, trooperCruiser1967 } from './vehicles.ts'
import type { Heading } from './vehicles.ts'

// Downtown Fairbanks, summer 1967, as a gray box: streets, walks, block massing, the river edge and the Cushman
// Street bridge, in the meters of docs/town-map.md. Every coordinate here is a world coordinate off that map:
// x east, z south, origin at the bridge's south end. Pass 1 is flat: Owen walks at y 0, and the grade, the bank's
// slope and the bridge's crown are drawn flat until the building kit (issue #41, pass 2).

// A rectangle as the map writes it: x0..x1, z0..z1.
export type Rect = readonly [number, number, number, number]

type Kind = 'ground' | 'solid' | 'blocker'

// What the space needs from a prop, kept structural so this file does not import levels.ts (which imports it).
export type Piece = Readonly<{
  box: Readonly<{ x: number; z: number; w: number; d: number }>
  h: number
  y?: number
  color: string
  solid?: boolean
  occludes?: boolean
  flat?: boolean
  glow?: boolean
  shape?: 'box' | 'cylinder' | 'cone'
  texture?: string
  tile?: readonly [number, number]
  roughness?: number
  metalness?: number
  rot?: readonly [number, number, number]
  opacity?: number
  mesh?: Readonly<{
    id: string
    yawDeg?: number
    scale?: readonly [number, number, number]
    offset?: readonly [number, number, number]
  }>
}>

const box = (r: Rect) => ({ x: (r[0] + r[1]) / 2, z: (r[2] + r[3]) / 2, w: r[1] - r[0], d: r[3] - r[2] })

// Tile count scaled cleanly from piece dimensions so repeated PBR albedos hold uniform texel density across blocks.
const tileFor = (w: number, d: number, step: number): readonly [number, number] => [
  Math.max(1, Math.round(w / step)),
  Math.max(1, Math.round(d / step)),
]

const piece = (
  r: Rect,
  h: number,
  color: string,
  kind: Kind,
  y?: number,
  mat?: Readonly<{ texture?: string; tileStep?: number; roughness?: number }>,
): Piece => {
  const b = box(r)
  return {
    box: b,
    h,
    color,
    ...(y === undefined ? {} : { y }),
    ...(kind === 'ground' ? { flat: true } : { solid: true }),
    ...(kind === 'solid' ? { occludes: true } : {}),
    ...(mat?.roughness === undefined ? {} : { roughness: mat.roughness }),
    ...(mat?.texture ? { texture: mat.texture, tile: tileFor(b.w, b.d, mat.tileStep ?? 4) } : {}),
  }
}

export const PLAY: Rect = [-55, 195, -60, 140]

export const CENTER = vec((PLAY[0] + PLAY[1]) / 2, (PLAY[2] + PLAY[3]) / 2)

export const SIZE = { w: PLAY[1] - PLAY[0], d: PLAY[3] - PLAY[2] } as const

const color = {
  lot: '#6c665a',
  paved: '#4b4b4d',
  gravel: '#857d6d',
  walk: '#a19d94',
  boards: '#7a6248',
  water: '#3d5561',
  bank: '#5d6648',
  deck: '#8e8c86',
  rail: '#5f5d58',
  block: '#8a8782',
  named: '#9b978f',
  brick: '#8f7f72',
  slab: '#a8a59e',
  door: '#2c2622',
  backdrop: '#77756f',
} as const

// Surface heights, stacked so no two flat pieces share a top.
const ROAD = 0.03
const WALK = 0.06
const CURB = 0.075
const BOARDS = 0.09

type Span = readonly [number, number]

// The pieces of lo..hi left after cutting out every span in cuts.
export const gaps = (lo: number, hi: number, cuts: readonly Span[]): readonly Span[] => {
  const sorted = [...cuts].filter(([a, b]) => b > lo && a < hi).sort((a, b) => a[0] - b[0])
  const out = sorted.reduce<{ at: number; spans: Span[] }>(
    (acc, [a, b]) => ({ at: Math.max(acc.at, b), spans: a > acc.at ? [...acc.spans, [acc.at, a] as const] : acc.spans }),
    { at: lo, spans: [] },
  )
  return out.at < hi ? [...out.spans, [out.at, hi]] : out.spans
}

// An avenue runs east-west: its right of way and roadway in z, its extent in x.
type Avenue = Readonly<{ name: string; row: Span; road: Span; x: Span }>
// A street runs north-south: right of way and roadway in x, extent in z.
type Street = Readonly<{ name: string; row: Span; road: Span; z: Span; surface: 'paved' | 'gravel'; walks: 'concrete' | 'boards' }>

export const avenues: readonly Avenue[] = [
  { name: 'First Avenue', row: [2, 16], road: [5, 13], x: [PLAY[0], PLAY[1]] },
  { name: 'Second Avenue', row: [48, 64], road: [52, 60], x: [PLAY[0], PLAY[1]] },
  { name: 'Third Avenue', row: [96, 110], road: [99, 107], x: [PLAY[0], PLAY[1]] },
  { name: 'Fourth Avenue', row: [124, 134], road: [126, 132], x: [-40, 40] },
]

export const streets: readonly Street[] = [
  { name: 'Cushman Street', row: [-7, 7], road: [-4, 4], z: [2, PLAY[3]], surface: 'paved', walks: 'concrete' },
  { name: 'Lacey Street', row: [74, 88], road: [77, 85], z: [2, 110], surface: 'paved', walks: 'concrete' },
  { name: 'Noble Street', row: [154, 168], road: [157, 165], z: [2, 110], surface: 'gravel', walks: 'boards' },
]

const inX = (s: Street, a: Avenue): boolean => s.row[0] < a.x[1] && s.row[1] > a.x[0]
const inZ = (a: Avenue, s: Street): boolean => a.row[0] < s.z[1] && a.row[1] > s.z[0]

const TEX = {
  concrete: { texture: 'textures/flood-concrete-albedo.webp', tileStep: 4, roughness: 0.84 },
  boards: { texture: 'textures/wood-floor-albedo.webp', tileStep: 3, roughness: 0.82 },
  siding: { texture: 'textures/plank-siding-albedo.webp', tileStep: 5, roughness: 0.80 },
  asphalt: { roughness: 0.86 },
  gravel: { roughness: 0.90 },
} as const

// Avenue roadways run unbroken; cross-street roadways stop at them. Avenue walks run to the cross street's roadway, so
// they cover the corners; cross-street walks stop at the avenue's right of way. No two pieces overlap.
const avenuePieces = (a: Avenue): readonly Piece[] => {
  const cuts = streets.filter((s) => inX(s, a)).map((s) => s.road)
  const walks = gaps(a.x[0], a.x[1], cuts).flatMap(([x0, x1]): Piece[] => [
    piece([x0, x1, a.row[0], a.road[0]], WALK, color.walk, 'ground', undefined, TEX.concrete),
    piece([x0, x1, a.road[1], a.row[1]], WALK, color.walk, 'ground', undefined, TEX.concrete),
    ...(a.name !== 'Fourth Avenue'
      ? [
          piece([x0, x1, a.road[0] - 0.18, a.road[0]], CURB, '#7b7770', 'ground', undefined, TEX.concrete),
          piece([x0, x1, a.road[1], a.road[1] + 0.18], CURB, '#7b7770', 'ground', undefined, TEX.concrete),
        ]
      : []),
  ])
  return [piece([a.x[0], a.x[1], a.road[0], a.road[1]], ROAD, color.paved, 'ground', undefined, TEX.asphalt), ...walks]
}

const streetPieces = (s: Street): readonly Piece[] => {
  const crossing = avenues.filter((a) => inZ(a, s) && inX(s, a))
  const road = gaps(s.z[0], s.z[1], crossing.map((a) => a.road)).map(([z0, z1]) =>
    piece(
      [s.road[0], s.road[1], z0, z1],
      ROAD,
      s.surface === 'paved' ? color.paved : color.gravel,
      'ground',
      undefined,
      s.surface === 'paved' ? TEX.asphalt : TEX.gravel,
    ),
  )
  const [h, c, mat] = s.walks === 'boards' ? [BOARDS, color.boards, TEX.boards] : [WALK, color.walk, TEX.concrete]
  const walks = gaps(s.z[0], s.z[1], crossing.map((a) => a.row)).flatMap(([z0, z1]): Piece[] => [
    piece([s.row[0], s.road[0], z0, z1], h, c, 'ground', undefined, mat),
    piece([s.road[1], s.row[1], z0, z1], h, c, 'ground', undefined, mat),
  ])
  return [...road, ...walks]
}

const LANE: Rect = [39, 44, 16, 48]
const ALLEY: Span = [78, 82]

// Connecting pedestrian passages & mid-block gravel alleys so players can explore freely between First, Second, Third
// Avenues, Blanchfield Lane, the riverfront float dock, and Owen's boarding house block.
export const PASSAGES: readonly Rect[] = [
  [21, 23, 16, 48], // Side passage between The Ptarmigan and The Silver Pan (First–Second)
  [116.5, 121.5, 16, 48], // Dockside lane through A2, aligned with the float dock gangway (First–Second)
  [119, 123, 64, 78], // Boarding-house cut-through north of main alley (Second–Alley)
  [119, 123, 82, 96], // Boarding-house cut-through south of main alley (Alley–Third)
]

const boardwalks: readonly Piece[] = [
  // Riverfront timber river walk along the bank crest (z 0.2..1.9), clear of bridge & gangway.
  ...([
    [-52, -7, 0.2, 1.9],
    [7, 74, 0.2, 1.9],
    [88, 116.8, 0.2, 1.9],
    [120.2, 154, 0.2, 1.9],
  ] as const).map((r) => piece(r, BOARDS, color.boards, 'ground', undefined, TEX.boards)),
  // Older frame-block wooden boardwalk strips along Blanchfield Lane and the Dockside lane.
  piece([39.0, 39.9, 32, 48], BOARDS, color.boards, 'ground', undefined, TEX.boards),
  piece([43.1, 44.0, 16, 48], BOARDS, color.boards, 'ground', undefined, TEX.boards),
  piece([120.5, 121.5, 16, 48], BOARDS, color.boards, 'ground', undefined, TEX.boards),
]

const lanes: readonly Piece[] = [
  piece(LANE, ROAD, color.gravel, 'ground', undefined, TEX.gravel),
  ...PASSAGES.map((r) => piece(r, ROAD, color.gravel, 'ground', undefined, TEX.gravel)),
  ...gaps(7, PLAY[1], streets.map((s) => s.row)).map(([x0, x1]) =>
    piece([x0, x1, ALLEY[0], ALLEY[1]], ROAD, color.gravel, 'ground', undefined, TEX.gravel),
  ),
  ...boardwalks,
]

// A building as the map gives it. `door` is the front door on the wall it opens through; `place` is the story place
// it holds, when it has one.
export type Building = Readonly<{
  id: string
  name: string
  rect: Rect
  h: number
  color: string
  door?: Vec
  place?: Place
}>

export const buildings: readonly Building[] = [
  { id: 'nc', name: 'Northern Commercial Co.', rect: [-74, -7, 16, 48], h: 9, color: color.brick, door: vec(-31, 16) },
  { id: 'federal', name: 'Federal Building and Post Office', rect: [-74, -7, 64, 96], h: 13, color: color.brick, door: vec(-7, 80) },
  { id: 'polaris', name: 'Polaris Building', rect: [88, 112, 16, 32], h: 35, color: color.slab, door: vec(88, 24) },
  { id: 'theater', name: 'Lacey Street Theater', rect: [56, 74, 26, 48], h: 9, color: color.brick, door: vec(66, 48) },
  { id: 'theaterTower', name: 'Lacey Street Theater tower', rect: [70, 74, 44, 48], h: 16, color: color.brick },
  { id: 'nordale', name: 'Nordale Hotel', rect: [18, 38, 64, 78], h: 11, color: color.brick, door: vec(28, 64) },
  { id: 'coop', name: 'Co-op Drug', rect: [39, 57, 64, 78], h: 8, color: color.brick, door: vec(48, 64) },
  { id: 'silverPan', name: 'The Silver Pan', rect: [23, 39, 32, 48], h: 6, color: color.named, door: vec(33, 48), place: 'silverPan' },
  { id: 'ptarmigan', name: 'The Ptarmigan', rect: [7, 21, 34, 48], h: 5.5, color: color.named, door: vec(14, 48) },
  { id: 'sluiceBox', name: 'The Sluice Box', rect: [44, 56, 34, 48], h: 5, color: color.named, door: vec(50, 48) },
  { id: 'blueSpruce', name: 'The Blue Spruce Lounge', rect: [88, 102, 34, 48], h: 7, color: color.named, door: vec(95, 48) },
  { id: 'nlCafe', name: 'Northern Lights Café', rect: [7, 17, 64, 78], h: 4.5, color: color.named, door: vec(12, 64) },
  { id: 'landOffice', name: 'The land office', rect: [100, 114, 64, 78], h: 7, color: color.named, door: vec(107, 64), place: 'landOffice' },
  { id: 'boardingHouse', name: "Owen's boarding house", rect: [126, 142, 82, 96], h: 7, color: color.named, door: vec(134, 96), place: 'owensRoom' },
  { id: 'floatShed', name: 'Quonset float shed', rect: [130, 150, 18, 28], h: 5, color: color.slab, door: vec(140, 18) },
]

// The blocks' unnamed frontage: one low mass per block, inset a little so a named building's wall on the block line
// never shares a plane with it. Split where mid-block passages open through A1w, A2, and B2.
export const blocks: readonly Readonly<{ id: string; rect: Rect }>[] = [
  { id: 'A1wNw', rect: [7, 21, 16, 34] },
  { id: 'A1wNe', rect: [23, 39, 16, 32] },
  { id: 'A1e', rect: [44, 74, 16, 48] },
  { id: 'A2w', rect: [88, 116.5, 16, 48] },
  { id: 'A2e', rect: [121.5, 154, 16, 48] },
  { id: 'A3', rect: [168, 195, 16, 48] },
  { id: 'B1n', rect: [7, 74, 64, 78] },
  { id: 'B1s', rect: [7, 74, 82, 96] },
  { id: 'B2nw', rect: [88, 119, 64, 78] },
  { id: 'B2ne', rect: [123, 154, 64, 78] },
  { id: 'B2sw', rect: [88, 119, 82, 96] },
  { id: 'B2se', rect: [123, 154, 82, 96] },
  { id: 'B3n', rect: [168, 195, 64, 78] },
  { id: 'B3s', rect: [168, 195, 82, 96] },
  { id: 'Cw', rect: [-40, -7, 110, 124] },
  { id: 'Ce', rect: [7, 40, 110, 124] },
  { id: 'Dw', rect: [-40, -7, 134, 140] },
  { id: 'De', rect: [7, 40, 134, 140] },
]

// Varied 1967 Fairbanks infill buildings sitting inside the unnamed block lots (frame false-fronts, two-story rooming
// houses, brick annexes, and a log cabin east of Noble per docs/town-map.md). Non-solid because each sits strictly
// inside its already-solid block footprint; occludes camera so it never clips through upper stories.
const infill: readonly Piece[] = (
  [
    // First Avenue riverfront frame outfitters, warehouses & brick annexes
    { r: [7.2, 20.8, 16.2, 33.8], h: 6.2, color: '#7b6956', rough: 0.86 },
    { r: [23.2, 38.8, 16.2, 31.8], h: 5.4, color: '#747670', rough: 0.84 },
    { r: [44.2, 55.8, 16.2, 33.8], h: 6.8, color: '#856d60', rough: 0.82 },
    { r: [56.2, 73.8, 16.2, 25.8], h: 4.8, color: '#8e7e64', rough: 0.85 },
    // Second Avenue infill frame false-fronts & brick mercantile (B1n east of Co-op backs Act 1's coffee window)
    { r: [102.2, 116.3, 34.2, 47.8], h: 5.8, color: '#7d7365', rough: 0.84 },
    { r: [121.7, 138.0, 34.2, 47.8], h: 6.5, color: '#7c6352', rough: 0.85 },
    { r: [138.2, 153.8, 34.2, 47.8], h: 5.0, color: '#6d7668', rough: 0.84 },
    { r: [57.2, 73.8, 64.2, 77.8], h: 7.4, color: '#8a7c70', rough: 0.82 },
    { r: [88.2, 99.8, 64.2, 77.8], h: 7.5, color: '#867266', rough: 0.82 },
    { r: [123.2, 139.0, 64.2, 77.8], h: 5.2, color: '#827565', rough: 0.84 },
    { r: [139.5, 153.8, 64.2, 77.8], h: 4.6, color: '#6e6a62', rough: 0.86 },
    // Third Avenue rooming houses & cottages (x 7..21 on B1s stays at block height so Act 3's Tolliver office clears it)
    { r: [22.0, 46.0, 82.2, 95.8], h: 6.2, color: '#7c7264', rough: 0.85 },
    { r: [47.0, 73.8, 82.2, 95.8], h: 5.4, color: '#73685c', rough: 0.85 },
    { r: [88.2, 103.0, 82.2, 95.8], h: 5.6, color: '#7b6e5e', rough: 0.85 },
    { r: [103.5, 118.8, 82.2, 95.8], h: 4.8, color: '#6f736a', rough: 0.85 },
    { r: [142.2, 153.8, 82.2, 95.8], h: 4.6, color: '#7a6858', rough: 0.86 },
    // East of Noble: log cabin & frame outbuilding; Cushman 3rd–4th Ave frontage
    { r: [168.5, 180.0, 20.0, 32.0], h: 4.2, color: '#6a523c', rough: 0.88 },
    { r: [168.5, 186.0, 82.5, 95.5], h: 4.8, color: '#756a5e', rough: 0.86 },
    { r: [-39.5, -7.2, 110.2, 123.8], h: 6.4, color: '#7f766a', rough: 0.84 },
    { r: [7.2, 39.5, 110.2, 123.8], h: 5.6, color: '#776c5e', rough: 0.85 },
  ] as const
).map(({ r, h, color: c, rough }): Piece => ({
  box: box(r),
  h,
  color: c,
  occludes: true,
  roughness: rough,
}))

const INSET = 0.1
const BLOCK_H = 3.5

const inset = (r: Rect, k = INSET): Rect => [r[0] + k, r[1] - k, r[2] + k, r[3] - k]

// South of Third, only Cushman's lots are play space; the rest is town seen past the end of the street.
const backdrops: readonly Rect[] = [
  [PLAY[0], -40, 110, PLAY[3]],
  [40, PLAY[1], 110, PLAY[3]],
]

const DOOR_W = 1.2
const DOOR_H = 2.2

// A dark slab on the outside of the wall the door is in, so a door reads from the street.
const doorPiece = (b: Building): readonly Piece[] => {
  const d = b.door
  if (!d) return []
  const [x0, x1, z0, z1] = b.rect
  const out = 0.06
  const r: Rect =
    d.z === z0 || d.z === z1
      ? [d.x - DOOR_W / 2, d.x + DOOR_W / 2, d.z === z0 ? z0 - out : z1, d.z === z0 ? z0 : z1 + out]
      : [d.x === x0 ? x0 - out : x1, d.x === x0 ? x0 : x1 + out, d.z - DOOR_W / 2, d.z + DOOR_W / 2]
  return [{ box: box(r), h: DOOR_H, color: color.door }]
}

// The river and its edge. Water is drawn as one sheet and blocked as four, around the bridge deck and the float.
export const WATER_EDGE = -10
export const BRIDGE: Rect = [-6, 6, PLAY[2], 2]
export const BRIDGE_WALKOUT: Rect = [-5, 5, -24, 2]
export const FLOAT: Rect = [112, 126, -22, -10]
export const GANGWAY: Rect = [117, 120, -10, 0]

// Steel Warren truss side girders, concrete sidewalk curbs, and overhead portal cross-braces for the walkable south
// span of the Cushman Street Bridge (x -5..5, z -24..2). Small truss members are `flat: true` so shadow-cascade draw
// calls stay lean across downtown and Act 3's cushman space.
const BRIDGE_STEEL = '#4f575c'
// Diagonal strut geometry connecting bottom chord center (y = 0.24) and top chord center (y = 3.99) across an 8 m bay.
const TRUSS_BAY = 8
const TRUSS_RISE = 3.75
const TRUSS_DIAG_LEN = Math.hypot(TRUSS_RISE, TRUSS_BAY)
const TRUSS_DIAG_DEG = (Math.atan2(TRUSS_RISE, TRUSS_BAY) * 180) / Math.PI
const TRUSS_DIAG_THICK = 0.15
const TRUSS_DIAG_Y = (0.24 + 3.99) / 2 - TRUSS_DIAG_THICK / 2

export const bridgeTruss: readonly Piece[] = [
  // Sidewalk curbs flanking the bridge roadway (top 0.115 clears deck BOARDS 0.09 with zero z-fighting)
  piece([-5.45, -4.1, -24, 2], 0.115, color.walk, 'ground', undefined, TEX.concrete),
  piece([4.1, 5.45, -24, 2], 0.115, color.walk, 'ground', undefined, TEX.concrete),
  // Left & right steel Warren truss girders (x = ±5.65, z = -24..0)
  ...([-5.65, 5.65] as const).flatMap((x): readonly Piece[] => [
    // Bottom & top chords
    { box: { x, z: -12, w: 0.24, d: 24 }, h: 0.28, y: 0.1, color: BRIDGE_STEEL, flat: true, roughness: 0.56, metalness: 0.35 },
    { box: { x, z: -12, w: 0.24, d: 24 }, h: 0.28, y: 3.85, color: BRIDGE_STEEL, flat: true, roughness: 0.56, metalness: 0.35 },
    // Vertical steel posts
    ...[0, -8, -16, -24].map((z): Piece => ({
      box: { x, z, w: 0.2, d: 0.2 },
      h: 3.85,
      y: 0.1,
      color: BRIDGE_STEEL,
      flat: true,
      roughness: 0.56,
      metalness: 0.35,
    })),
    // Alternating Warren diagonal struts spanning cleanly between bottom (0.10..0.38) and top (3.85..4.13) chords
    ...([-4, -12, -20] as const).map((z, i): Piece => ({
      box: { x, z, w: TRUSS_DIAG_THICK, d: TRUSS_DIAG_LEN },
      h: TRUSS_DIAG_THICK,
      y: TRUSS_DIAG_Y,
      color: BRIDGE_STEEL,
      flat: true,
      roughness: 0.56,
      metalness: 0.35,
      rot: [i % 2 === 0 ? TRUSS_DIAG_DEG : -TRUSS_DIAG_DEG, 0, 0],
    })),
  ]),
  // Overhead portal cross-braces framing the bridge entrance and Chena River / White Mountains vista
  ...[0, -24].map((z): Piece => ({
    box: { x: 0, z, w: 11.54, d: 0.24 },
    h: 0.24,
    y: 3.92,
    color: BRIDGE_STEEL,
    flat: true,
    roughness: 0.56,
    metalness: 0.35,
  })),
]

const river: readonly Piece[] = [
  piece([PLAY[0] - 40, PLAY[1] + 40, PLAY[2] - 60, WATER_EDGE], 0.02, color.water, 'ground'),
  piece([PLAY[0], PLAY[1], WATER_EDGE, 0], ROAD, color.bank, 'ground'),
  ...([
    [PLAY[0], BRIDGE[0], PLAY[2], WATER_EDGE],
    [BRIDGE[1], FLOAT[0], PLAY[2], WATER_EDGE],
    [FLOAT[0], FLOAT[1], PLAY[2], FLOAT[2]],
    [FLOAT[1], PLAY[1], PLAY[2], WATER_EDGE],
  ] as const).map((r) => piece(r, 0.01, color.water, 'blocker')),
  piece([BRIDGE[0], BRIDGE[1], BRIDGE[2], BRIDGE[3]], BOARDS, color.deck, 'ground', undefined, TEX.concrete),
  // Solid walkout boundary across the Cushman Street Bridge at z = -24 (end of BRIDGE_WALKOUT and truss).
  piece([BRIDGE[0], BRIDGE[1], BRIDGE_WALKOUT[2] - 0.5, BRIDGE_WALKOUT[2]], 0.01, color.deck, 'blocker'),
  piece([BRIDGE[0] - 0.4, -5.45, BRIDGE[2], 0], 1.05, color.rail, 'solid', undefined, { roughness: 0.72 }),
  piece([5.45, BRIDGE[1] + 0.4, BRIDGE[2], 0], 1.05, color.rail, 'solid', undefined, { roughness: 0.72 }),
  piece(FLOAT, 0.12, color.boards, 'ground', undefined, TEX.boards),
  piece(GANGWAY, BOARDS, color.boards, 'ground', undefined, TEX.boards),
  ...[24, 31, 38, 52, 61].map((x) => piece([x, x + 1.4, -9.5, -5.5], 0.5, color.boards, 'solid')),
  { box: box([97, 110, -17.5, -15.5]), h: 1.4, y: 0.9, color: '#c9c4b5' },
  { box: box([101, 104, -22, -11]), h: 0.15, y: 2.4, color: '#c9c4b5' },
  { box: box([97, 110, -19.5, -18.9]), h: 0.5, y: 0.1, color: '#6a6f72' },
  { box: box([97, 110, -14.1, -13.5]), h: 0.5, y: 0.1, color: '#6a6f72' },
]

// Across the river and past the south edge: seen, never reached.
const beyond: readonly Piece[] = [
  { box: box([-40, -22, -88, -66]), h: 8, color: color.backdrop },
  { box: box([-33, -29, -88, -84]), h: 15, color: color.backdrop, shape: 'cone' },
  { box: box([-130, -80, -118, -82]), h: 14, color: color.backdrop },
  { box: box([88, 154, 112, 160]), h: 26, color: color.slab },
  { box: box([-67.25, -64.75, 20.75, 23.25]), h: 28, color: color.rail, shape: 'cylinder' },
  { box: box([-67.25, -64.75, 28.75, 31.25]), h: 28, color: color.rail, shape: 'cylinder' },
]

const POST_BOX = vec(-4.5, 66)

// Natural kit sizes in game/assets/environment.json so each building .glb scales cleanly onto its exact lot rect.
// storefront.glb carries 0.3 m roof eaves on its left/right/back edges; scaling its footprint to keep those eaves
// within ~0.12 m of the lot edges prevents clipped eaves across narrow passages and neighboring facades.
const KIT_SIZE = {
  storefront: { w: 7.2, h: 6.0, d: 12.0, eaveX: 0.24, eaveBack: 0.3 },
  brickBlock: { w: 10.4, h: 8.05, d: 14.0, eaveX: 0, eaveBack: 0 },
} as const

const buildingPiece = (b: Building): Piece => {
  const mat = b.color === color.slab ? TEX.concrete : b.color === color.named ? TEX.siding : { roughness: 0.84 }
  const base = piece(b.rect, b.h, b.color, 'solid', undefined, mat)
  const [x0, x1, z0, z1] = b.rect
  const facesSouth = b.door?.z === z1
  const facesNorth = b.door?.z === z0
  if (!facesSouth && !facesNorth) return base
  const kitId = b.color === color.brick ? 'brickBlock' : b.color === color.named ? 'storefront' : undefined
  if (!kitId) return base
  const kit = KIT_SIZE[kitId]
  const w = x1 - x0
  const d = z1 - z0
  const sx = w / (kit.w + kit.eaveX * 2)
  const sz = d / (kit.d + kit.eaveBack)
  const wMesh = kit.w * sx
  return {
    ...base,
    mesh: {
      id: kitId,
      yawDeg: facesSouth ? 180 : 0,
      scale: [sx, b.h / kit.h, sz],
      offset: facesSouth ? [wMesh / 2, 0, d / 2] : [-wMesh / 2, 0, -d / 2],
    },
  }
}

// Second Avenue power poles every 30 m (docs/art/README.md#density), sidewalk curb bays, and parked 1950s-60s vehicles.
export const POLE_XS: readonly number[] = [-20, 10, 40, 70, 100, 130, 160]

export type VehicleId = 'sedan50s' | 'pickup50s' | 'wagon50s'

export type ParkedVehicle = Readonly<{
  x: number
  curb: number
  side: -1 | 1
  kind: VehicleId
  color: string
}>

const VEHICLE_SIZE: Readonly<Record<VehicleId, Readonly<{ l: number; w: number; h: number }>>> = {
  sedan50s: { l: 4.9, w: 1.84, h: 1.52 },
  pickup50s: { l: 5.0, w: 1.88, h: 1.7 },
  wagon50s: { l: 5.05, w: 1.86, h: 1.54 },
}

export const vehicleSize = (kind: VehicleId): Readonly<{ l: number; w: number; h: number }> => VEHICLE_SIZE[kind]

export const vehicleZ = (v: ParkedVehicle): number => v.curb - v.side * (VEHICLE_SIZE[v.kind].w / 2 + 0.2)

export const vehiclePiece = (v: ParkedVehicle): Piece => {
  const s = VEHICLE_SIZE[v.kind]
  return {
    box: { x: v.x, z: vehicleZ(v), w: s.l, d: s.w },
    h: s.h,
    color: v.color,
    solid: true,
    mesh: { id: v.kind, yawDeg: v.side === -1 ? 180 : 0 },
  }
}

// Parked 1950s-60s curb vehicles every ~15-20 m along Second Avenue (docs/art/README.md#density), kept clear of
// cross-streets, Blanchfield lane, storefront doors, sidewalks, officerStop's cruiser, Act 1's window crossing,
// and smoke camera poses.
export const secondAveVehicles: readonly ParkedVehicle[] = [
  // North curb (z = 52, facing west)
  { x: -38, curb: 52, side: -1, kind: 'pickup50s', color: '#855747' },
  { x: -20, curb: 52, side: -1, kind: 'sedan50s', color: '#617368' },
  { x: 18, curb: 52, side: -1, kind: 'sedan50s', color: '#617368' },
  { x: 33, curb: 52, side: -1, kind: 'wagon50s', color: '#57687a' },
  { x: 50, curb: 52, side: -1, kind: 'pickup50s', color: '#855747' },
  { x: 66, curb: 52, side: -1, kind: 'sedan50s', color: '#617368' },
  { x: 96, curb: 52, side: -1, kind: 'wagon50s', color: '#57687a' },
  { x: 114, curb: 52, side: -1, kind: 'sedan50s', color: '#617368' },
  { x: 132, curb: 52, side: -1, kind: 'pickup50s', color: '#855747' },
  { x: 148, curb: 52, side: -1, kind: 'sedan50s', color: '#617368' },
  { x: 178, curb: 52, side: -1, kind: 'wagon50s', color: '#57687a' },
  // South curb (z = 60, facing east)
  { x: -36, curb: 60, side: 1, kind: 'wagon50s', color: '#57687a' },
  { x: -19, curb: 60, side: 1, kind: 'sedan50s', color: '#617368' },
  { x: 29, curb: 60, side: 1, kind: 'sedan50s', color: '#617368' },
  { x: 46, curb: 60, side: 1, kind: 'pickup50s', color: '#855747' },
  { x: 98, curb: 60, side: 1, kind: 'pickup50s', color: '#855747' },
  { x: 116, curb: 60, side: 1, kind: 'wagon50s', color: '#57687a' },
  { x: 134, curb: 60, side: 1, kind: 'sedan50s', color: '#617368' },
  { x: 148, curb: 60, side: 1, kind: 'pickup50s', color: '#855747' },
  { x: 178, curb: 60, side: 1, kind: 'sedan50s', color: '#617368' },
]

const secondAveKit: readonly Piece[] = [
  ...POLE_XS.map((x): Piece => ({
    box: { x, z: 51.6, w: 0.3, d: 0.3 },
    h: 8.8,
    color: color.boards,
    mesh: { id: 'powerPole', yawDeg: 180 },
  })),
  ...[16, 30, 48, 96, 112].map((x): Piece => ({
    box: { x, z: 50.56, w: 6.0, d: 2.6 },
    h: 1.4,
    color: color.walk,
    flat: true,
    mesh: { id: 'curbBay', yawDeg: 180, offset: [3.0, -0.095, 1.3] },
  })),
  ...secondAveVehicles.map(vehiclePiece),
]

// Period 1967 street vehicles (sedans, bush pickups, and an Alaska State Trooper cruiser) parked along First Ave,
// Third Ave, and Cushman St (#599), clear of cross-streets, sidewalks, doors, spawns, legs, and Cushman's southbound lane.
export type StreetVehiclePlacement = Readonly<{
  id: string
  at: Vec
  heading: Heading
  kind: 'sedan' | 'pickup' | 'trooperCruiser'
  props: readonly Piece[]
}>

export const downtownStreetVehicles: readonly StreetVehiclePlacement[] = [
  {
    id: 'firstAveSedan',
    at: vec(18, 6.12),
    heading: 'west',
    kind: 'sedan',
    props: placeVehicle(sedan1967({ paint: PERIOD_PAINTS.teal, solid: true }), vec(18, 6.12), 'west'),
  },
  {
    id: 'firstAvePickupNorth',
    at: vec(56, 6.14),
    heading: 'west',
    kind: 'pickup',
    props: placeVehicle(pickup1967({ paint: PERIOD_PAINTS.rustRed, load: 'lumber', solid: true }), vec(56, 6.14), 'west'),
  },
  {
    id: 'firstAvePickupSouth',
    at: vec(104, 11.86),
    heading: 'east',
    kind: 'pickup',
    props: placeVehicle(pickup1967({ paint: PERIOD_PAINTS.forestGreen, load: 'tarp', solid: true }), vec(104, 11.86), 'east'),
  },
  {
    id: 'thirdAveSedan',
    at: vec(42, 100.12),
    heading: 'west',
    kind: 'sedan',
    props: placeVehicle(sedan1967({ paint: PERIOD_PAINTS.cream, solid: true }), vec(42, 100.12), 'west'),
  },
  {
    id: 'thirdAvePickup',
    at: vec(112, 100.14),
    heading: 'west',
    kind: 'pickup',
    props: placeVehicle(pickup1967({ paint: PERIOD_PAINTS.slateBlue, load: 'jerrycan', solid: true }), vec(112, 100.14), 'west'),
  },
  {
    id: 'cushmanTrooperCruiser',
    at: vec(2.87, 30),
    heading: 'north',
    kind: 'trooperCruiser',
    props: placeVehicle(trooperCruiser1967({ solid: true }), vec(2.87, 30), 'north'),
  },
  {
    id: 'cushmanSedan',
    at: vec(-2.88, 117),
    heading: 'south',
    kind: 'sedan',
    props: placeVehicle(sedan1967({ paint: PERIOD_PAINTS.ochre, solid: true }), vec(-2.88, 117), 'south'),
  },
]

// Overhead power-line cables strung cleanly between consecutive Second Avenue power poles (POLE_XS at z = 51.6).
export const powerLines: readonly Piece[] = POLE_XS.slice(1).map((x1, i): Piece => {
  const x0 = POLE_XS[i]!
  return {
    box: { x: (x0 + x1) / 2, z: 51.6, w: x1 - x0, d: 0.05 },
    h: 0.05,
    y: 8.45,
    color: '#252628',
    flat: true,
    roughness: 0.72,
  }
})

// Period 1967 Second Ave curb parking meters, river-walk & Lacey Street Theater wooden benches, and galvanized trash
// barrels. Exported separately and attached to `downtown` and `flood` in levels.ts so Act 3's `cushman` space stays
// lean and safely under docs/perf.md's 1,500 draw-call cap.
export const PARKING_METERS: readonly (readonly [number, number])[] = [
  [18, 51.75],
  [33, 51.75],
  [50, 51.75],
  [96, 51.75],
  [29, 60.25],
  [46, 60.25],
]

export const STREET_BENCHES: readonly (readonly [number, number])[] = [
  [-14, 1.5],
  [18, 1.5],
  [52, 1.5],
  [62, 63.4],
]

export const TRASH_BARRELS: readonly (readonly [number, number])[] = [
  [38.4, 51.5],
  [73.2, 51.5],
  [8.0, 60.5],
  [11.0, 1.6],
]

// Street-level 1967 Fairbanks landmark details (#619): Lacey Street Theater illuminated poster cases & warm marquee
// bulb trim, Nordale Hotel brass-trimmed entrance canopy & lobby transom, Co-op Drugstore warm storefront window
// display shelves, and the Chena riverfront painted timber flood-gauge piling near the Cushman Bridge / First Ave walk.
// Attached to `downtownStreetFurniture` (flat: true, zero real trademarks/seals) so `line`, `street`, and Act 3
// `cushman` add zero draw calls.
export const FLOOD_GAUGE_AT = vec(7.4, -1.6)

export const landmarkDetails: readonly Piece[] = [
  // Lacey Street Theater (south wall z = 48, marquee z = 48..50.15, y = 3.56..4.28, door x = 66):
  // Illuminated glass poster display cases flanking the entrance + warm marquee bulb trim clear of brickBlock's baked awning.
  ...[64.2, 67.8].flatMap((x): readonly Piece[] => [
    { box: { x, z: 48.07, w: 0.96, d: 0.08 }, h: 1.32, y: 0.94, color: '#b6924a', flat: true, roughness: 0.4, metalness: 0.55 },
    { box: { x, z: 48.12, w: 0.8, d: 0.03 }, h: 1.14, y: 1.03, color: '#e8c98e', flat: true, glow: true, roughness: 0.42 },
  ]),
  { box: { x: 66.0, z: 50.21, w: 10.6, d: 0.06 }, h: 0.06, y: 3.59, color: '#ffe09a', flat: true, glow: true, roughness: 0.42 },
  { box: { x: 66.0, z: 50.21, w: 10.6, d: 0.06 }, h: 0.06, y: 4.19, color: '#ffe09a', flat: true, glow: true, roughness: 0.42 },

  // Nordale Hotel (north wall z = 64, canopy x = 26..30, z = 62.8..64, door x = 28):
  // Brass-trimmed entrance canopy fascia, slim jamb columns, and illuminated lobby transom window, clear of brickBlock's baked awning (x 18.96..25.88).
  { box: { x: 28.0, z: 62.76, w: 4.1, d: 0.08 }, h: 0.22, y: 2.93, color: '#b89448', flat: true, roughness: 0.38, metalness: 0.6 },
  { box: { x: 26.15, z: 63.75, w: 0.08, d: 0.08 }, h: 2.95, color: '#4d463e', flat: true, roughness: 0.52, metalness: 0.4 },
  { box: { x: 29.85, z: 63.75, w: 0.08, d: 0.08 }, h: 2.95, color: '#4d463e', flat: true, roughness: 0.52, metalness: 0.4 },
  { box: { x: 28.0, z: 63.94, w: 2.4, d: 0.06 }, h: 0.54, y: 2.28, color: '#e8c484', flat: true, glow: true, roughness: 0.42 },

  // Co-op Drugstore (north wall z = 64, display windows x = 41..46.5 & 49.5..55, door x = 48):
  // Warm storefront window display shelves & illuminated bays (zero real trademarks).
  ...[43.75, 52.25].flatMap((cx): readonly Piece[] => [
    { box: { x: cx, z: 63.9, w: 5.1, d: 0.04 }, h: 1.46, y: 0.97, color: '#e0be86', flat: true, glow: true, roughness: 0.46 },
    { box: { x: cx, z: 63.82, w: 5.2, d: 0.16 }, h: 0.12, y: 0.92, color: '#6b4e34', flat: true, roughness: 0.78 },
  ]),

  // Chena riverfront painted timber flood-gauge piling near the Cushman Bridge / First Ave river walk.
  { box: { x: FLOOD_GAUGE_AT.x, z: FLOOD_GAUGE_AT.z, w: 0.34, d: 0.34 }, h: 3.2, color: '#4d3e30', shape: 'cylinder', flat: true, roughness: 0.88 },
  { box: { x: FLOOD_GAUGE_AT.x, z: FLOOD_GAUGE_AT.z + 0.19, w: 0.22, d: 0.04 }, h: 2.85, y: 0.15, color: '#e2ded2', flat: true, roughness: 0.76 },
  { box: { x: FLOOD_GAUGE_AT.x, z: FLOOD_GAUGE_AT.z + 0.22, w: 0.2, d: 0.02 }, h: 0.1, y: 1.35, color: '#2e3236', flat: true, roughness: 0.8 },
  { box: { x: FLOOD_GAUGE_AT.x, z: FLOOD_GAUGE_AT.z + 0.22, w: 0.22, d: 0.02 }, h: 0.22, y: 2.45, color: '#a83c32', flat: true, roughness: 0.78 },
]

export const downtownStreetFurniture: readonly Piece[] = [
  ...bridgeTruss,
  ...powerLines,
  ...landmarkDetails,
  ...PARKING_METERS.flatMap(([x, z]): readonly Piece[] => [
    { box: { x, z, w: 0.08, d: 0.08 }, h: 1.15, color: '#5a5d60', shape: 'cylinder', flat: true, roughness: 0.54, metalness: 0.35 },
    { box: { x, z, w: 0.14, d: 0.1 }, h: 0.22, y: 1.15, color: '#464a4d', flat: true, roughness: 0.5, metalness: 0.35 },
  ]),
  ...STREET_BENCHES.flatMap(([x, z]): readonly Piece[] => [
    { box: { x, z, w: 1.6, d: 0.44 }, h: 0.46, color: '#785e42', solid: true, flat: true, roughness: 0.84 },
    { box: { x, z: z + 0.2, w: 1.6, d: 0.08 }, h: 0.4, y: 0.46, color: '#6b533a', flat: true, roughness: 0.84 },
  ]),
  ...TRASH_BARRELS.flatMap(([x, z]): readonly Piece[] => [
    { box: { x, z, w: 0.52, d: 0.52 }, h: 0.82, color: '#7a8084', shape: 'cylinder', solid: true, flat: true, roughness: 0.52, metalness: 0.35 },
    { box: { x, z, w: 0.56, d: 0.56 }, h: 0.06, y: 0.78, color: '#5a6064', shape: 'cylinder', flat: true, roughness: 0.48, metalness: 0.4 },
  ]),
]

const furniture: readonly Piece[] = [
  piece([POST_BOX.x - 0.25, POST_BOX.x + 0.25, POST_BOX.z - 0.25, POST_BOX.z + 0.25], 1.2, '#2d4f86', 'solid'),
  ...secondAveKit,
  ...downtownStreetVehicles.flatMap((v) => v.props),
]

// Distinct 1967 Fairbanks landmark facades: overhead awnings (at y = 2.95, clearing 2.2 m doors and sitting beneath
// snowLoad.ts's 3.15 m winter awning snow pads), the Lacey Street Theater marquee, recessed shop windows, painted
// false-front fascia boards (zero real trademarks/seals), and the Silver Pan's Blanchfield Lane side door.
// Outward clearance (m) along each facade's normal so window bands and fascia signs sit proud of wall faces and never
// Z-fight on any cardinal facing (north -z, south +z, east +x, west -x).
export const FACADE_OFFSET = 0.03
const FACADE_DEPTH = 0.06

type Cardinal = 'N' | 'S' | 'E' | 'W'

const facadeRect = (facing: Cardinal, wall: number, along0: number, along1: number, depth = FACADE_DEPTH): Rect =>
  facing === 'N'
    ? [along0, along1, wall - FACADE_OFFSET - depth, wall - FACADE_OFFSET]
    : facing === 'S'
      ? [along0, along1, wall + FACADE_OFFSET, wall + FACADE_OFFSET + depth]
      : facing === 'W'
        ? [wall - FACADE_OFFSET - depth, wall - FACADE_OFFSET, along0, along1]
        : [wall + FACADE_OFFSET, wall + FACADE_OFFSET + depth, along0, along1]

const awning = (x0: number, x1: number, z0: number, z1: number, c: string): Piece => ({
  box: box([x0, x1, z0, z1]),
  h: 0.18,
  y: 2.95,
  color: c,
  flat: true,
  roughness: 0.82,
})

const windowBand = (facing: Cardinal, wall: number, along0: number, along1: number, y: number, h: number, c: string, glow = false): Piece => ({
  box: box(facadeRect(facing, wall, along0, along1)),
  h,
  y,
  color: c,
  flat: true,
  roughness: 0.42,
  ...(glow ? { glow: true } : {}),
})

const fasciaSign = (facing: Cardinal, wall: number, along0: number, along1: number, y: number, h: number, c: string, depth = FACADE_DEPTH): Piece => ({
  box: box(facadeRect(facing, wall, along0, along1, depth)),
  h,
  y,
  color: c,
  flat: true,
  roughness: 0.76,
})

export const facadeTrim: readonly Piece[] = [
  // The Silver Pan: warm storefront windows, painted fascia sign, and parapet trim
  windowBand('S', 48, 26.5, 30.8, 1.0, 1.35, '#d6a468', true),
  windowBand('S', 48, 35.0, 38.0, 1.0, 1.35, '#d6a468', true),
  fasciaSign('S', 48, 27.5, 37.5, 4.15, 0.65, '#4c3828'),
  fasciaSign('S', 48, 23.55, 38.45, 5.8, 0.25, '#594534'),
  // The Ptarmigan
  windowBand('S', 48, 9.5, 12.6, 1.0, 1.35, '#c49660', true),
  windowBand('S', 48, 15.4, 18.8, 1.0, 1.35, '#c49660', true),
  fasciaSign('S', 48, 9.5, 18.5, 4.15, 0.6, '#3f4f42'),
  // The Sluice Box
  windowBand('S', 48, 45.8, 48.6, 1.0, 1.3, '#cfa168', true),
  windowBand('S', 48, 51.4, 54.2, 1.0, 1.3, '#cfa168', true),
  fasciaSign('S', 48, 46.0, 54.0, 4.05, 0.55, '#523d2d'),
  // Lacey Street Theater: lit marquee reader-board band (clear of brickBlock's baked awning) and Art Deco tower vertical trim
  windowBand('S', 50.15, 61.0, 71.0, 3.68, 0.46, '#e5d6b2', true),
  fasciaSign('S', 48, 71.5, 72.5, 5.2, 9.8, '#b89f74', 0.11),
  // The Blue Spruce Lounge
  windowBand('S', 48, 90.0, 93.4, 1.0, 1.35, '#bfa06e', true),
  windowBand('S', 48, 96.6, 100.0, 1.0, 1.35, '#bfa06e', true),
  windowBand('S', 48, 90.0, 100.0, 4.8, 1.1, '#444e56'),
  fasciaSign('S', 48, 90.5, 99.5, 6.1, 0.6, '#364a3e'),
  // Northern Lights Café
  windowBand('N', 64, 8.8, 10.8, 1.0, 1.4, '#e0b87a', true),
  windowBand('N', 64, 13.2, 15.8, 1.0, 1.4, '#e0b87a', true),
  fasciaSign('N', 64, 8.5, 15.8, 3.55, 0.55, '#663f38'),
  // Nordale Hotel uses brickBlock.glb's baked ground & upper window bays (no redundant windowBand overlays).
  // Co-op Drug uses brickBlock.glb's baked window bays; keep its painted fascia sign above the awning line.
  fasciaSign('N', 64, 42.0, 54.0, 3.6, 0.6, '#46525c'),
  // The Land Office
  windowBand('N', 64, 101.8, 105.6, 1.0, 1.4, '#4c565e'),
  windowBand('N', 64, 108.4, 112.2, 1.0, 1.4, '#4c565e'),
  windowBand('N', 64, 102.0, 112.0, 4.6, 1.1, '#48525a'),
  fasciaSign('N', 64, 102.5, 111.5, 6.2, 0.55, '#4b453d'),
  // Owen's Boarding House: downstairs & upstairs windows
  windowBand('S', 96, 128.0, 131.5, 1.1, 1.3, '#545c62'),
  windowBand('S', 96, 136.5, 140.0, 1.1, 1.3, '#545c62'),
  windowBand('S', 96, 128.0, 140.0, 4.4, 1.15, '#545c62'),
  // Polaris Building: 1952 modernist concrete spandrel & horizontal window ribbons
  ...[6, 12, 18, 24, 30].map((y) => windowBand('W', 88, 18, 30, y, 1.4, '#46505a')),
  ...[6, 12, 18, 24, 30].map((y) => windowBand('S', 32, 90, 110, y, 1.4, '#46505a')),
  // Federal Building & Post Office: granite cornice and tall civic window bands on Cushman (east-facing +x)
  fasciaSign('E', -7, 64.5, 95.5, 12.4, 0.55, '#9d968a'),
  windowBand('E', -7, 67, 77, 1.4, 2.2, '#4a545e'),
  windowBand('E', -7, 83, 93, 1.4, 2.2, '#4a545e'),
  windowBand('E', -7, 67, 93, 5.4, 1.8, '#46505a'),
  windowBand('E', -7, 67, 93, 9.2, 1.8, '#46505a'),
  // Northern Commercial Co. uses brickBlock.glb's baked window bays; keep its painted fascia sign.
  fasciaSign('N', 16, -38, -24, 3.6, 0.65, '#4c4640'),
  // Quonset float shed: sliding hangar door track
  fasciaSign('N', 18, 136, 144, 2.4, 0.16, '#484a4c'),
]

const facades: readonly Piece[] = [
  ...facadeTrim,
  // Storefront awnings, theater marquee, Nordale blade sign, Silver Pan Blanchfield Lane side door, and Quonset ridge cap
  awning(27, 38, 48, 49.0, '#5c4330'),
  { box: box([38.53, 38.59, 34.4, 35.6]), h: DOOR_H, color: color.door, roughness: 0.84 },
  awning(9, 19, 48, 48.95, '#4b5d4e'),
  awning(45.5, 54.5, 48, 48.95, '#6a4f3a'),
  { box: box([60.5, 71.5, 48, 50.15]), h: 0.72, y: 3.56, color: '#3d4248', flat: true, roughness: 0.68 },
  awning(89.5, 100.5, 48, 48.95, '#3e5446'),
  awning(8.5, 15.8, 63.05, 64, '#7d4b42'),
  awning(26.0, 30.0, 62.8, 64, '#4a4642'),
  { box: box([22.0, 22.8, 63.37, 63.97]), h: 4.1, y: 5.2, color: '#9c7d5c', flat: true, roughness: 0.72 },
  awning(46.4, 55.2, 63.0, 64, '#525e68'),
  awning(102, 112, 63.1, 64, '#585248'),
  awning(131.5, 136.5, 96, 97.3, '#5e4c3c'),
  awning(86.8, 88, 21.5, 26.5, '#52565a'),
  awning(-38, -24, 14.8, 16, '#50565c'),
  { box: box([130.2, 149.8, 22.0, 24.0]), h: 0.35, y: 4.95, color: '#8a8f92', flat: true, roughness: 0.55, metalness: 0.4 },
]

// Street lamps along First Ave riverfront, Second Ave, Third Ave, and Cushman Street, kept clear of all walks, spawns,
// doors, vehicles, street signs, ambient slots, and camera poses.
export const STREET_LAMPS: readonly (readonly [number, number])[] = [
  [-24, 1.8],
  [5.2, 1.8],
  [26, 1.8],
  [62, 1.8],
  [102, 1.8],
  [142, 1.8],
  [-6.2, 49.4],
  [39.3, 49.4],
  [75.2, 49.4],
  [122.0, 49.4],
  [155.2, 49.4],
  [75.2, 62.6],
  [123.5, 62.6],
  [8.5, 108.4],
  [48.0, 108.4],
  [90.0, 108.4],
  [152.0, 108.4],
  [-5.6, 120.0],
]

const streetLamps: readonly Piece[] = STREET_LAMPS.flatMap(([x, z]): readonly Piece[] => [
  { box: { x, z, w: 0.16, d: 0.16 }, h: 4.6, color: '#474540', shape: 'cylinder', solid: true, roughness: 0.72 },
  { box: { x, z, w: 0.36, d: 0.36 }, h: 0.28, y: 4.6, color: '#ffd699', glow: true, roughness: 0.42 },
])

// Riverfront pilings, mooring bollards, bank retaining crib, and Cushman Street Bridge south abutment wing-walls.
const riverfrontDetails: readonly Piece[] = [
  // Float dock corner pilings (rise above floodwater so the float rides up on them in August)
  ...([
    [112.2, -21.8],
    [125.6, -21.6],
    [112.4, -10.4],
    [125.6, -10.4],
  ] as const).map(([x, z]): Piece => ({
    box: { x, z, w: 0.36, d: 0.36 },
    h: 2.6,
    color: '#4c3e32',
    shape: 'cylinder',
    solid: true,
    roughness: 0.88,
  })),
  // Skiff landing mooring posts along the water's edge
  ...[18, 28, 44, 58, 68].map((x): Piece => ({
    box: { x, z: -9.6, w: 0.28, d: 0.28 },
    h: 1.15,
    color: '#544436',
    shape: 'cylinder',
    solid: true,
    roughness: 0.88,
  })),
  // Weathered timber bank retaining crib along the river walk
  ...([
    [-52, -7, -0.35, -0.1],
    [7, 74, -0.35, -0.1],
    [88, 116.8, -0.35, -0.1],
    [120.2, 154, -0.35, -0.1],
  ] as const).map((r): Piece => ({
    box: box(r),
    h: 0.22,
    color: '#5a4a3a',
    flat: true,
    roughness: 0.86,
  })),
  // Cushman Street Bridge south concrete abutment wing-walls
  { box: box([-6.45, -5.85, -0.5, 2.0]), h: 1.15, color: '#82807a', solid: true, roughness: 0.86 },
  { box: box([5.85, 6.45, -0.5, 2.0]), h: 1.15, color: '#82807a', solid: true, roughness: 0.86 },
]

// Alley & service-lane dressing: weathered wood crates, barrels, and 55-gallon oil drums tucked against walls so every
// alley stays wide and walkable with zero snag points.
const crateProp = (x: number, z: number, w = 0.72, d = 0.72, h = 0.72, c = '#7c6344'): Piece => ({
  box: { x, z, w, d },
  h,
  color: c,
  solid: true,
  roughness: 0.86,
})

const drumProp = (x: number, z: number, c = '#5b4638'): Piece => ({
  box: { x, z, w: 0.58, d: 0.58 },
  h: 0.88,
  color: c,
  shape: 'cylinder',
  solid: true,
  roughness: 0.65,
  metalness: 0.25,
})

const barrelProp = (x: number, z: number): Piece => ({
  box: { x, z, w: 0.62, d: 0.62 },
  h: 0.86,
  color: '#6b5038',
  shape: 'cylinder',
  solid: true,
  roughness: 0.85,
})

const alleyProps: readonly Piece[] = [
  // Blanchfield Lane (well clear of Silver Pan's side door at 39, 35)
  crateProp(39.45, 22.0, 0.76, 0.9),
  crateProp(39.45, 28.5, 0.72, 0.72, 0.68, '#725a3e'),
  barrelProp(43.55, 25.0),
  drumProp(43.55, 38.0, '#5b4638'),
  drumProp(43.55, 38.8, '#4f5947'),
  // Main east-west Alley (z 78..82)
  crateProp(24.0, 78.45, 0.9, 0.72),
  crateProp(46.0, 78.45, 0.8, 0.72, 0.76, '#745c40'),
  drumProp(62.0, 78.45, '#5c6166'),
  drumProp(62.8, 78.45, '#5b4638'),
  crateProp(104.0, 78.45, 0.82, 0.72),
  crateProp(105.0, 78.45, 0.68, 0.68, 0.62, '#6f593f'),
  drumProp(132.0, 78.45, '#4f5947'),
  barrelProp(128.0, 81.55),
  barrelProp(140.0, 81.55),
  // Dockside Lane (x 116.5..121.5)
  drumProp(117.0, 24.0, '#5b4638'),
  drumProp(117.0, 24.8, '#5c6166'),
  crateProp(117.0, 39.0, 0.8, 0.9),
  // Boarding-house cut-through (x 119..123)
  crateProp(119.45, 70.0, 0.76, 0.76),
  drumProp(119.45, 89.0, '#4f5947'),
]

const edges: readonly Piece[] = [
  piece([PLAY[0] - 1, PLAY[1] + 1, PLAY[2] - 1, PLAY[2]], 0.01, '#000000', 'blocker'),
  piece([PLAY[0] - 1, PLAY[1] + 1, PLAY[3], PLAY[3] + 1], 0.01, '#000000', 'blocker'),
  piece([PLAY[0] - 1, PLAY[0], PLAY[2], PLAY[3]], 0.01, '#000000', 'blocker'),
  piece([PLAY[1], PLAY[1] + 1, PLAY[2], PLAY[3]], 0.01, '#000000', 'blocker'),
]

export const pieces: readonly Piece[] = [
  ...edges,
  ...river,
  ...riverfrontDetails,
  ...avenues.flatMap(avenuePieces),
  ...streets.flatMap(streetPieces),
  ...lanes,
  ...blocks.map((b) => piece(inset(b.rect), BLOCK_H, color.block, 'solid', undefined, TEX.siding)),
  ...backdrops.map((r) => piece(inset(r), BLOCK_H, color.backdrop, 'solid', undefined, TEX.siding)),
  ...infill,
  ...buildings.map(buildingPiece),
  ...buildings.flatMap(doorPiece),
  ...facades,
  ...beyond,
  ...furniture,
  ...streetLamps,
  ...alleyProps,
]

// Spawn points, one per row of the town map's spawn table. Facing is a unit vector; (0, -1) faces north.
export type Spawn = Readonly<{ id: string; x: number; y: number; z: number; facing: Vec; inside?: string }>

export const spawns: readonly Spawn[] = [
  { id: 'silverPan', x: 33, y: 0.67, z: 46, facing: vec(0, -1), inside: 'silverPan' },
  { id: 'secondAve', x: 33, y: 0.4, z: 50.5, facing: vec(1, 0) },
  { id: 'boardingHouse', x: 134, y: 0.87, z: 98.5, facing: vec(0, -1) },
  { id: 'owensRoom', x: 134, y: 4.16, z: 86, facing: vec(0, -1), inside: 'boardingHouse' },
  { id: 'floatDock', x: 118.5, y: -0.3, z: 1, facing: vec(0, -1) },
  { id: 'floodedStreet', x: 135.4, y: 0.87, z: 98, facing: vec(0, -1) },
  { id: 'postBox', x: -6, y: 0.63, z: 66, facing: vec(1, 0) },
  { id: 'landOffice', x: 107, y: 0.57, z: 62, facing: vec(0, 1) },
  { id: 'nlCafe', x: 12, y: 0.57, z: 62, facing: vec(0, 1) },
  { id: 'bridgeSouth', x: 0, y: -0.18, z: -2, facing: vec(0, 1) },
]

export const spawnAt = (id: string): Spawn => {
  const s = spawns.find((p) => p.id === id)
  if (!s) throw new Error(`no downtown spawn ${id}`)
  return s
}

// The yaw a spawn's facing vector points along, in the convention of world.angleTo.
export const yawOf = (f: Vec): number => Math.atan2(f.x, f.z)

// Where an interior space sits on the map (the town map's "Interiors" table). Yaw is 0 or 180 degrees.
export type Placement = Readonly<{ space: string; at: Vec; yaw: 0 | 180 }>

export const placements: readonly Placement[] = [
  { space: 'bar', at: vec(33, 43), yaw: 0 },
  { space: 'boarding', at: vec(134, 89), yaw: 0 },
  { space: 'room', at: vec(134, 85), yaw: 0 },
]

export const toWorld = (p: Placement, local: Vec): Vec =>
  p.yaw === 0 ? vec(p.at.x + local.x, p.at.z + local.z) : vec(p.at.x - local.x, p.at.z - local.z)

// The doors and the dock: what Owen can walk up to. A door opens when the story is at its place; the land office is
// locked through the prologue (its interior is a later pass), and says so.
// `via` is the space the door opens into when that is not the place's own: the boarding house door opens on its ground
// floor, and the stair goes on up to the room.
export type Door = Readonly<{ id: string; place: Place; at: Vec; r: number; prompt: string; title: string; locked?: true; via?: 'boarding' }>

const outside = (b: Building, by = 0.6): Vec => {
  const d = b.door ?? vec(0, 0)
  const [x0, x1, z0, z1] = b.rect
  return d.z === z0 ? vec(d.x, z0 - by) : d.z === z1 ? vec(d.x, z1 + by) : d.x === x0 ? vec(x0 - by, d.z) : vec(x1 + by, d.z)
}

const building = (id: string): Building => {
  const b = buildings.find((x) => x.id === id)
  if (!b) throw new Error(`no building ${id}`)
  return b
}

export const doors: readonly Door[] = [
  { id: 'silverPan', place: 'silverPan', at: outside(building('silverPan')), r: 1.4, prompt: 'Go into the Silver Pan', title: 'The Silver Pan' },
  { id: 'boardingHouse', place: 'owensRoom', at: outside(building('boardingHouse')), r: 1.4, prompt: 'Go in', title: "Owen's boarding house", via: 'boarding' },
  { id: 'landOffice', place: 'landOffice', at: outside(building('landOffice')), r: 1.4, prompt: 'Try the door', title: 'The land office', locked: true },
  { id: 'floatDock', place: 'floatDock', at: vec(118.5, -16), r: 2.5, prompt: 'Walk out to the plane', title: 'The float dock' },
]

export const doorSpots: readonly Interactable[] = doors.map((d) => ({ id: d.id, x: d.at.x, z: d.at.z, r: d.r, prompt: d.prompt }))

// The walks the prologue plays between its rooms, from the town map's route table. A leg starts when the story moves
// from one space to a place downtown reaches on foot; it ends at that place's door.
export type Leg = Readonly<{ from: string; place: Place; spawn: string; route: readonly (readonly [number, number])[] }>

export const legs: readonly Leg[] = [
  {
    from: 'bar',
    place: 'owensRoom',
    spawn: 'secondAve',
    route: [
      [81, 50.5],
      [81, 98],
      [134, 98],
      [134, 96.6],
    ],
  },
  {
    from: 'room',
    place: 'floatDock',
    spawn: 'boardingHouse',
    route: [
      [134, 98.8],
      [-5.5, 98.8],
      [-5.5, 66],
      [-5.5, 3],
      [118.5, 3],
      [118.5, -16],
    ],
  },
]
