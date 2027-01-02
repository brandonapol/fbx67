import type { Figure, Prop, Space } from './levels.ts'
import type { Vec } from './world.ts'
import { angleTo, distance, vec } from './world.ts'

// The land office on Second, the morning after the water peaked (place `landOffice`; docs/town-map.md, a 14 m lot,
// two floors, its door on Second at the north). Local x east, z south. The ground floor has 0.30 m of river in it
// (the town map's flood table); Lucy is hauling the wet ledgers up the staircase on the east wall to the dry floor
// above. Wade comes in the front door behind Eli.
//
// What the scene says comes from the story's menu. The ledgers in Wade's hands and the cigarette are the game's own:
// they send no note and change no state the story keeps.

export const W = 12
export const D = 10

// The ground floor's water line: thirty centimetres, flat across the room.
export const WATER = 0.3

export const SPAWN = vec(0, -4.1)

// The staircase runs up the east wall from the room toward the back, STEPS treads of RISE each to the dry floor.
export const STAIR_X = 4.6
export const STEPS = 10
export const RISE = 0.3
export const TREAD = 0.5
export const STAIR_FOOT_Z = -1.6

export const LUCY_AT = vec(STAIR_X, -2.3)
// In from the door, toward Lucy at the foot of the stair.
export const SPAWN_FACING = angleTo(SPAWN, LUCY_AT)
export const PILE_AT = vec(-3.5, -1.6)

// How close Lucy has to be to take a lit cigarette out of Wade's mouth: as close as she is to talk to.
export const LUCY_REACH = 1.6

export const takesIt = (pos: Vec): boolean => distance(pos, LUCY_AT) <= LUCY_REACH

// What Wade can reach for, by what is in his hands: a ledger off the pile, or the one he carries handed up to Lucy.
// She talks to him with his hands empty; after her setup cutscene, Wade commits to getting the photos or hangs back.
export const officeSpot = (carrying: boolean, id: string, staged?: string): boolean => {
  if (carrying) return id === 'handLedger'
  if (staged === 'a1_lucy_office') return id === 'offerPhotos' || id === 'noIdea'
  return id === 'ledgers' || id === 'lucy'
}

// The ledger is in his hands from the pile until Lucy takes it (render.ts draws it there).
export const holdsLedger = (g: Readonly<{ space: string; carrying?: 'ledger' }>): boolean => g.space === 'office' && g.carrying === 'ledger'

export const wall = (x: number, z: number, w: number, d: number, color: string): Prop => ({
  box: { x, z, w, d },
  h: 3.2,
  color,
  solid: true,
  occludes: true,
  roughness: 0.88,
})

export const plaster = '#a49c88'
export const oak = '#5a4630'
const ledger = '#5b3a2a'
export const DOOR = 1.2

// The stair's handrail, on its open side: a newel on the bottom tread's nose and one at the landing's edge, a baluster
// on every tread between, and the rail sloping over them all at one height above the treads.
const RAIL_X = STAIR_X - 0.56
const RAIL_UP = 0.9
const RAIL_THICK = 0.06
const railTop = (z: number): number => RAIL_UP + RISE * ((z - STAIR_FOOT_Z) / TREAD + 0.5)
const railPost = (z: number, base: number, w: number): Prop => ({
  box: { x: RAIL_X, z, w, d: w },
  y: base,
  h: railTop(z) - base,
  color: '#3e2f20',
  roughness: 0.68,
})
const RAIL_FOOT = STAIR_FOOT_Z + 0.05
const RAIL_HEAD = STAIR_FOOT_Z + TREAD * STEPS + 0.05

export const railPosts: readonly Prop[] = [
  railPost(RAIL_FOOT, RISE, 0.09),
  ...Array.from({ length: STEPS - 1 }, (_, i) => railPost(STAIR_FOOT_Z + TREAD * (i + 1.5), RISE * (i + 2), 0.035)),
  railPost(RAIL_HEAD, RISE * STEPS + 0.15, 0.09),
]

export const handrail: Prop = {
  box: { x: RAIL_X, z: (RAIL_FOOT + RAIL_HEAD) / 2, w: 0.07, d: RAIL_HEAD - RAIL_FOOT },
  h: RAIL_THICK,
  y: railTop((RAIL_FOOT + RAIL_HEAD) / 2) - RAIL_THICK / 2,
  pitch: Math.atan2(RISE, TREAD),
  color: '#3e2f20',
  roughness: 0.62,
}

export const stairs: readonly Prop[] = [
  ...railPosts,
  handrail,
  ...Array.from({ length: STEPS }, (_, i): Prop => ({
    box: { x: STAIR_X, z: STAIR_FOOT_Z + TREAD * (i + 0.5), w: 1.2, d: TREAD },
    h: RISE * (i + 1),
    color: '#9a8268',
    solid: true,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 1],
    roughness: 0.72,
  })),
  // The dry floor the stair comes up to.
  {
    box: { x: STAIR_X - 0.4, z: STAIR_FOOT_Z + TREAD * STEPS + 0.7, w: 2.6, d: 1.4 },
    h: 0.15,
    y: RISE * STEPS,
    color: '#b8a48a',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [2, 1],
    roughness: 0.72,
  },
]

const stair: readonly Prop[] = [
  ...stairs,
  // Ledgers already carried up, stacked on the treads where she sets them down.
  { box: { x: STAIR_X + 0.3, z: STAIR_FOOT_Z + TREAD * 3.5, w: 0.4, d: 0.32 }, h: 0.14, y: RISE * 4, color: ledger, roughness: 0.62 },
  { box: { x: STAIR_X + 0.3, z: STAIR_FOOT_Z + TREAD * 6.5, w: 0.4, d: 0.32 }, h: 0.2, y: RISE * 7, color: ledger, roughness: 0.62 },
]

const pile: readonly Prop[] = [
  { box: { x: PILE_AT.x, z: PILE_AT.z, w: 1.0, d: 0.8 }, h: 0.5, color: '#4e3426', solid: true, roughness: 0.58 },
  { box: { x: PILE_AT.x + 0.1, z: PILE_AT.z - 0.05, w: 0.5, d: 0.36 }, h: 0.18, y: 0.5, color: ledger, roughness: 0.56 },
  { box: { x: PILE_AT.x - 0.2, z: PILE_AT.z + 0.15, w: 0.45, d: 0.34 }, h: 0.12, y: 0.68, color: '#6a4632', roughness: 0.58 },
  { box: { x: PILE_AT.x + 0.12, z: PILE_AT.z + 0.12, w: 0.42, d: 0.3 }, h: 0.08, y: 0.68, color: '#b7ae94', roughness: 0.72 },
]

// The dressing, piece by piece, named the way #174 asks for the room: wet ledgers, a 1967 government office after the
// water. The public side in front of the counter took the river through the door: the sandbags that did not hold, the
// waiting bench and its chairs, papers floating. Behind the counter the clerks' side: desks, the plat table, the file
// cabinets and the safe, the wet records hung up to dry and the ledgers still on the upper shelves, above the water.
// Grounded 1967 PBR materials and period dressing (#469); nothing carries lettering, real trademarks, or agency seals.
// The big furniture is solid; everything stands off every way Wade walks, to the pile, to Lucy at the stair and out
// the door (landoffice.test.ts holds it to that).

export const on = (
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  color: string,
  shape?: 'cylinder',
  roughness = 0.8,
  metalness?: number,
): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color,
  ...(shape ? { shape } : {}),
  roughness,
  ...(metalness !== undefined ? { metalness } : {}),
})
export const can = (x: number, z: number, r: number, h: number, color: string, y = 0, roughness = 0.72, metalness?: number): Prop =>
  on(x, z, r, r, y, h, color, 'cylinder', roughness, metalness)
export const solid = (p: Prop): Prop => ({ ...p, solid: true })
export const flat = (x: number, z: number, w: number, d: number, color: string, y = 0, roughness = 0.78): Prop => ({
  box: { x, z, w, d },
  h: 0.01,
  y,
  color,
  flat: true,
  roughness,
})

export const COUNTER_TOP = 1.05
export const DESK_TOP = 0.76
// The inside faces of the walls.
export const NORTH = -D / 2 + 0.16
export const SOUTH = D / 2 - 0.16
const WEST = -W / 2 + 0.16
const EAST = W / 2 - 0.16

export const paper = '#d9d2bc'
const wetPaper = '#b7ae94'
const steel = '#6e706a'
const olive = '#59604a'
export const cardboard = '#8a7556'
export const brass = '#9a8040'
export const leather = ['#5b3a2a', '#4a3324', '#6a4632', '#3e3a2c', '#5a2e26']

// A chair: the seat and its back, the back toward `back` (+1 south, -1 north).
export const chair = (x: number, z: number, back: 1 | -1, color = oak): readonly Prop[] => [
  on(x, z, 0.42, 0.42, 0, 0.45, color),
  on(x, z + back * 0.19, 0.42, 0.05, 0.45, 0.45, color),
]

// The shelves' east face: runs of ledgers on the three shelves above the water, gaps where Lucy has taken them down.
const SHELF_FACE = -5.35 + 0.1
const RUNS: readonly (readonly [number, number])[] = [[-0.9, 0.5], [-0.2, 0.4], [1.3, 0.6], [2.1, 0.3], [2.9, 0.5], [3.7, 0.5]]
const SHELF_ROWS = [1.0, 1.45, 1.9]

const CABINETS = [-4.8, -4.05, -3.3]

export const pieces: Readonly<Record<string, readonly Prop[]>> = {
  // The sandbags inside the door, either side, where the river came in over them anyway.
  sandbags: [-1.75, -1.3, 1.3, 1.75].flatMap((x) => [on(x, NORTH + 0.2, 0.42, 0.28, 0, 0.16, '#8a7b5a'), on(x + 0.15, NORTH + 0.2, 0.42, 0.28, 0.16, 0.15, '#857656')]),
  // The public side's waiting bench along the north wall, the ash stand by it, a chair knocked over and one floating.
  bench: [solid(on(-3.4, NORTH + 0.25, 1.8, 0.42, 0, 0.45, oak)), on(-3.4, NORTH + 0.05, 1.8, 0.05, 0.45, 0.5, oak)],
  ashStand: [can(-2.2, NORTH + 0.25, 0.28, 0.7, '#3a3a36'), can(-2.2, NORTH + 0.25, 0.3, 0.04, '#5a5a54', 0.7)],
  chairs: [
    on(-4.9, -4.0, 0.42, 0.45, 0, 0.42, oak),
    on(-4.9, -3.78, 0.45, 0.06, 0.1, 0.42, oak),
    on(-4.4, -2.6, 0.42, 0.42, WATER - 0.04, 0.06, '#5a4630'),
  ],
  coatTree: [can(WEST + 0.3, NORTH + 0.35, 0.06, 1.8, '#3e2f20'), can(WEST + 0.3, NORTH + 0.35, 0.4, 0.05, '#3e2f20'), on(WEST + 0.3, NORTH + 0.42, 0.4, 0.16, 1.05, 0.7, '#4a4f3a'), can(WEST + 0.3, NORTH + 0.35, 0.3, 0.12, '#3a3028', 1.8), can(WEST + 0.3, NORTH + 0.85, 0.25, 0.6, '#3e3a2c')],
  // The lobby's rug, rolled up soaked and shoved against the bench.
  rug: [on(-3.4, NORTH + 0.72, 1.6, 0.3, 0, 0.3, '#5a3a30')],
  // The map case by the west wall, its drawers of plats, and the rolled plats stood in a can on top.
  mapCase: [
    solid(on(WEST + 0.4, -2.85, 0.75, 1.1, 0, 0.9, olive)),
    ...[0.2, 0.45, 0.7].map((y) => on(WEST + 0.79, -2.85, 0.03, 1.0, y, 0.18, '#4d5340')),
    can(WEST + 0.4, -3.15, 0.28, 0.3, cardboard, 0.9),
    ...[-0.06, 0.06].map((dz) => can(WEST + 0.4 + dz, -3.15 + dz, 0.07, 0.75, paper, 0.9)),
    on(WEST + 0.4, -2.55, 0.6, 0.45, 0.9, 0.05, wetPaper),
  ],
  // The window wall: the radiator under the window, the bulletin board and its notices, the stopped clock over the door.
  radiator: [solid(on(3.4, NORTH + 0.12, 1.4, 0.2, 0, 0.7, '#7a7a72')), on(3.4, NORTH + 0.12, 1.45, 0.24, 0.7, 0.03, '#6a6a62')],
  bulletin: [
    on(1.75, NORTH + 0.01, 0.9, 0.03, 1.2, 0.7, '#8a6e4a'),
    ...[[1.5, 1.6], [1.8, 1.65], [2.05, 1.5], [1.65, 1.3]].map(([x, y]) => on(x, NORTH + 0.03, 0.2, 0.01, y, 0.26, paper)),
  ],
  clock: [on(0, NORTH + 0.03, 0.32, 0.04, 2.65, 0.32, '#e8e4d8'), on(0, NORTH + 0.06, 0.02, 0.01, 2.76, 0.13, '#1e1e1c')],
  plats: [
    on(-3.9, NORTH + 0.01, 1.1, 0.03, 1.35, 0.8, '#3e2f20'),
    on(-2.6, NORTH + 0.01, 0.8, 0.03, 1.45, 0.6, '#3e2f20'),
    { ...on(-3.9, NORTH + 0.03, 1.0, 0.01, 1.4, 0.7, '#f0ebe0'), texture: 'textures/land-office-plat.webp' },
    { ...on(-2.6, NORTH + 0.03, 0.7, 0.01, 1.5, 0.5, '#f0ebe0'), texture: 'textures/land-office-plat.webp' },
  ],
  // The northeast corner: the water cooler, the flags on their stands, the fire extinguisher on the east wall.
  cooler: [solid(on(EAST - 0.25, NORTH + 0.3, 0.4, 0.4, 0, 0.9, '#8a8a82')), can(EAST - 0.25, NORTH + 0.3, 0.3, 0.45, '#9db4bc', 0.9)],
  flags: [
    can(EAST - 0.35, -3.55, 0.05, 2.3, brass),
    can(EAST - 0.35, -3.55, 0.36, 0.08, '#3a3a36'),
    on(EAST - 0.35, -3.35, 0.03, 0.4, 1.5, 0.75, '#8a2a2a'),
    can(EAST - 0.35, -3.05, 0.05, 2.3, brass),
    can(EAST - 0.35, -3.05, 0.36, 0.08, '#3a3a36'),
    on(EAST - 0.35, -2.85, 0.03, 0.4, 1.5, 0.75, '#1f3a6a'),
  ],
  extinguisher: [can(EAST - 0.1, -4.05, 0.16, 0.5, '#8a2a24', 1.0)],
  // Lucy's mop and galvanized buckets at the end of the counter, with tall rims standing cleanly above WATER (0.30).
  mop: [
    can(1.85, -0.75, 0.32, 0.46, steel, 0, 0.46, 0.55),
    can(1.85, -0.75, 0.04, 1.45, '#8a6a44', 0, 0.78),
    can(2.0, -0.3, 0.3, 0.42, '#7a7c78', 0, 0.46, 0.55),
  ],
  // What floats on the river in the room: a ledger, the papers, a wastebasket on its side, a seat cushion.
  floating: [
    on(-4.6, -1.0, 0.36, 0.28, WATER - 0.02, 0.04, '#5b3a2a'),
    on(-2.9, -3.95, 0.34, 0.26, WATER - 0.02, 0.04, '#4a3324'),
    can(4.6, -4.0, 0.28, 0.3, steel, WATER - 0.12),
    on(-5.0, -2.1, 0.4, 0.4, WATER - 0.02, 0.06, '#6a3b33'),
    ...[[-1.0, -2.6], [0.8, -1.6], [-2.0, -1.0], [1.6, -3.5], [-0.4, -1.2], [2.3, -1.0], [-3.2, -2.6], [1.2, -2.4]].map(([x, z], i) =>
      flat(x, z, 0.22, 0.28, i % 2 ? paper : wetPaper, WATER + 0.005),
    ),
  ],
  // The high-water line and damp flood-silt foundation trim along the lower walls, split cleanly across the north front doorway.
  waterline: [
    ...[
      flat(-3.2, NORTH + 0.005, 5.2, 0.01, '#5a5444', 0.62),
      flat(3.2, NORTH + 0.005, 5.2, 0.01, '#5a5444', 0.62),
      flat(0, SOUTH - 0.005, W - 0.3, 0.01, '#5a5444', 0.62),
      flat(EAST - 0.005, 0, 0.01, D - 0.3, '#5a5444', 0.62),
    ].map((p) => ({ ...p, h: 0.06 })),
    { ...flat(-3.2, NORTH + 0.01, 5.2, 0.02, '#a8a294', 0), h: 0.62, texture: 'textures/flood-concrete-albedo.webp', tile: [3, 1] },
    { ...flat(3.2, NORTH + 0.01, 5.2, 0.02, '#a8a294', 0), h: 0.62, texture: 'textures/flood-concrete-albedo.webp', tile: [3, 1] },
    { ...flat(0, SOUTH - 0.01, W - 0.32, 0.02, '#a8a294', 0), h: 0.62, texture: 'textures/flood-concrete-albedo.webp', tile: [6, 1] },
    { ...flat(WEST + 0.01, 0, 0.02, D - 0.32, '#a8a294', 0), h: 0.62, texture: 'textures/flood-concrete-albedo.webp', tile: [5, 1] },
    { ...flat(EAST - 0.01, 0, 0.02, D - 0.32, '#a8a294', 0), h: 0.62, texture: 'textures/flood-concrete-albedo.webp', tile: [5, 1] },
  ],
  // Wainscot wood paneling above the flood-silt foundation trim along all four walls, with an oak chair-rail cap.
  wainscoting: [
    // North wall wainscoting (split around the front doorway).
    { ...on(-3.22, NORTH + 0.02, 5.1, 0.04, 0.62, 0.58, '#8a7458', undefined, 0.74), texture: 'textures/plank-siding-albedo.webp', tile: [3, 1] },
    { ...on(3.22, NORTH + 0.02, 5.1, 0.04, 0.62, 0.58, '#8a7458', undefined, 0.74), texture: 'textures/plank-siding-albedo.webp', tile: [3, 1] },
    on(-3.22, NORTH + 0.03, 5.1, 0.05, 1.18, 0.05, oak, undefined, 0.66),
    on(3.22, NORTH + 0.03, 5.1, 0.05, 1.18, 0.05, oak, undefined, 0.66),
    // South wall wainscoting and chair rail.
    { ...on(0, SOUTH - 0.02, 11.6, 0.04, 0.62, 0.58, '#8a7458', undefined, 0.74), texture: 'textures/plank-siding-albedo.webp', tile: [6, 1] },
    on(0, SOUTH - 0.03, 11.6, 0.05, 1.18, 0.05, oak, undefined, 0.66),
    // West and east wall wainscoting and chair rails.
    { ...on(WEST + 0.02, 0, 0.04, 9.6, 0.62, 0.58, '#8a7458', undefined, 0.74), texture: 'textures/plank-siding-albedo.webp', tile: [5, 1] },
    on(WEST + 0.03, 0, 0.05, 9.6, 1.18, 0.05, oak, undefined, 0.66),
    { ...on(EAST - 0.02, 0, 0.04, 9.6, 0.62, 0.58, '#8a7458', undefined, 0.74), texture: 'textures/plank-siding-albedo.webp', tile: [5, 1] },
    on(EAST - 0.03, 0, 0.05, 9.6, 1.18, 0.05, oak, undefined, 0.66),
  ],
  // Wooden counter railing along the public counter, leaving the east clerk window open, plus a satin oak top lip and brass kickplate.
  counterRail: [
    { ...on(-2.1, 0.6, 7.26, 0.76, COUNTER_TOP - 0.04, 0.05, '#725638', undefined, 0.62), texture: 'textures/wood-floor-albedo.webp', tile: [4, 1] },
    on(-2.1, 0.24, 7.1, 0.02, 0.02, 0.14, brass, undefined, 0.42, 0.68),
    ...[-5.5, -4.5, -3.5, -2.5, -1.5, -0.5, 1.35].map((x) => on(x, 0.3, 0.05, 0.05, COUNTER_TOP, 0.22, '#4a3624', undefined, 0.66)),
    on(-3.0, 0.3, 5.1, 0.06, COUNTER_TOP + 0.2, 0.05, '#4a3624', undefined, 0.62),
  ],
  // The public counter: ledgers opened to dry, the wire trays, the stamp rack, the bell, a kerosene lamp, the power off.
  counter: [
    ...[-5.0, -4.3, -3.6, -2.9].map((x, i) => on(x, 0.6, 0.5, 0.36, COUNTER_TOP, 0.03 + (i % 2) * 0.02, i % 2 ? wetPaper : paper, undefined, 0.82)),
    ...[-5.0, -4.3, -3.6, -2.9].map((x, i) => on(x, 0.6, 0.06, 0.38, COUNTER_TOP, 0.05, leather[i % leather.length], undefined, 0.64)),
    on(-1.9, 0.55, 0.36, 0.28, COUNTER_TOP, 0.1, steel, undefined, 0.48, 0.5),
    on(-1.9, 0.55, 0.3, 0.22, COUNTER_TOP + 0.03, 0.06, paper, undefined, 0.86),
    on(-1.3, 0.55, 0.36, 0.28, COUNTER_TOP, 0.12, steel, undefined, 0.48, 0.5),
    on(-0.6, 0.75, 0.26, 0.14, COUNTER_TOP, 0.18, '#3e2f20', undefined, 0.68),
    can(0.2, 0.5, 0.1, 0.06, brass, COUNTER_TOP, 0.4, 0.72),
    { ...can(1.1, 0.6, 0.16, 0.3, '#ffc27a', COUNTER_TOP, 0.36), glow: true, light: { color: '#ffb877', intensity: 1.1, range: 4.5 } },
    on(0.5, 0.65, 0.42, 0.3, COUNTER_TOP, 0.2, cardboard, undefined, 0.88),
  ],
  // The bound county ledgers packed on the upper shelves above the water, with timber shelf planks and brass spine bands.
  shelfLedgers: [
    ...[0.52, 0.98, 1.43, 1.88, 2.34].map((y): Prop => ({
      ...on(-5.5, 1.5, 0.46, 5.3, y, 0.04, '#6a5238', undefined, 0.74),
      texture: 'textures/wood-floor-albedo.webp',
      tile: [1, 3],
    })),
    ...SHELF_ROWS.flatMap((y, row) =>
      RUNS.filter((_, i) => (i + row) % 3 !== 0).flatMap(([z, len], i) => [
        on(SHELF_FACE, z, 0.22, len, y, 0.34, leather[(i + row) % leather.length], undefined, 0.76),
        on(SHELF_FACE + 0.11, z, 0.02, len - 0.04, y + 0.24, 0.03, brass, undefined, 0.45, 0.55),
      ]),
    ),
  ],
  silt: [{ ...flat(SHELF_FACE + 0.02, 1.5, 0.02, 5.2, '#8a8272', 0.5, 0.84), h: 0.2, texture: 'textures/flood-concrete-albedo.webp', tile: [3, 1] }],
  // The clerk's desk behind the counter: chair, typewriter, telephone, blotter, wet ledger stack, and brass banker's lamp.
  clerkDesk: [
    ...chair(-2.5, 3.5, 1),
    on(-2.5, 2.7, 0.45, 0.35, DESK_TOP, 0.18, '#3a3c38', undefined, 0.48, 0.45),
    on(-3.0, 2.85, 0.22, 0.2, DESK_TOP, 0.1, '#262624', undefined, 0.44, 0.15),
    on(-2.0, 2.65, 0.32, 0.26, DESK_TOP, 0.08, steel, undefined, 0.48, 0.5),
    on(-2.0, 3.0, 0.32, 0.26, DESK_TOP, 0.12, '#5b3a2a', undefined, 0.58),
    flat(-2.5, 3.0, 0.6, 0.4, '#3d4a3a', DESK_TOP + 0.005, 0.86),
    can(-3.6, 3.3, 0.28, 0.32, steel, 0, 0.48, 0.55),
    can(-3.05, 2.55, 0.14, 0.04, brass, DESK_TOP, 0.38, 0.72),
    can(-3.05, 2.55, 0.03, 0.32, brass, DESK_TOP + 0.04, 0.38, 0.72),
    on(-3.05, 2.55, 0.24, 0.15, DESK_TOP + 0.34, 0.09, '#3c6248', undefined, 0.38),
    { ...can(-3.05, 2.55, 0.1, 0.08, '#ffb877', DESK_TOP + 0.27, 0.35), glow: true, light: { color: '#ffb877', intensity: 1.2, range: 4.5 } },
  ],
  // The second desk, toward the counter gap, and its chair.
  secondDesk: [
    { ...solid(on(-0.2, 2.0, 1.5, 0.75, 0, DESK_TOP, '#624a34', undefined, 0.72)), texture: 'textures/wood-floor-albedo.webp', tile: [2, 1] },
    ...chair(-0.2, 2.75, 1),
    on(-0.6, 1.95, 0.34, 0.28, DESK_TOP, 0.14, '#4a3324', undefined, 0.6),
    on(-0.6, 1.95, 0.34, 0.28, DESK_TOP + 0.14, 0.1, '#5a2e26', undefined, 0.62),
    on(0.2, 1.9, 0.3, 0.24, DESK_TOP, 0.06, paper, undefined, 0.86),
    on(0.3, 2.2, 0.18, 0.18, DESK_TOP, 0.3, '#3a3a36', undefined, 0.5, 0.45),
    can(-0.2, 2.25, 0.16, 0.12, '#6e6a5e', DESK_TOP, 0.48, 0.4),
  ],
  // The wide wooden drafting/plat table under the window light, with the township plat pinned flat, brass weights, T-square, stool, and drafting lamp.
  platTable: [
    { ...solid(on(2.6, 2.4, 1.4, 1.0, 0, 0.95, '#7c664a', undefined, 0.7)), texture: 'textures/wood-floor-albedo.webp', tile: [2, 2] },
    { ...on(2.6, 2.4, 1.1, 0.8, 0.95, 0.02, '#f0ebe0', undefined, 0.85), texture: 'textures/land-office-plat.webp' },
    ...[
      [2.12, 2.06],
      [3.08, 2.06],
      [2.12, 2.74],
      [3.08, 2.74],
    ].map(([x, z]) => can(x, z, 0.05, 0.025, brass, 0.97, 0.42, 0.68)),
    on(2.3, 2.2, 0.5, 0.04, 0.97, 0.02, '#8a7e66', undefined, 0.68),
    can(2.6, 3.25, 0.36, 0.65, '#3e2f20', 0, 0.68),
    can(3.1, 2.05, 0.14, 0.04, brass, 0.95, 0.4, 0.7),
    can(3.1, 2.05, 0.03, 0.38, brass, 0.99, 0.4, 0.7),
    on(3.02, 2.1, 0.24, 0.15, 1.35, 0.09, '#3c6248', undefined, 0.38),
    { ...can(3.02, 2.1, 0.1, 0.08, '#ffb877', 1.28, 0.35), glow: true, light: { color: '#ffb877', intensity: 1.2, range: 4.5 } },
  ],
  // Heavy olive/steel filing cabinets along the south wall with brass label holders & drawer pulls, bottom drawers pulled to drain, and archive boxes on top.
  cabinets: [
    ...CABINETS.map((x, i) => solid(on(x, SOUTH - 0.33, 0.7, 0.65, 0, 1.32, i % 2 === 0 ? olive : steel, undefined, 0.48, 0.42))),
    ...CABINETS.flatMap((x) =>
      [0.44, 0.74, 1.04].flatMap((y) => [
        on(x, SOUTH - 0.67, 0.58, 0.02, y, 0.24, '#4c5244', undefined, 0.5, 0.4),
        on(x, SOUTH - 0.69, 0.14, 0.02, y + 0.14, 0.05, brass, undefined, 0.4, 0.72),
        on(x, SOUTH - 0.69, 0.12, 0.03, y + 0.06, 0.03, brass, undefined, 0.4, 0.72),
      ]),
    ),
    ...CABINETS.map((x) => on(x, SOUTH - 0.85, 0.6, 0.4, 0.1, 0.28, '#555a4e', undefined, 0.5, 0.42)),
    ...CABINETS.map((x) => on(x, SOUTH - 1.06, 0.14, 0.02, 0.22, 0.04, brass, undefined, 0.4, 0.72)),
    ...CABINETS.map((x, i) => on(x, SOUTH - 0.33, 0.55, 0.42, 1.32, 0.28 + (i % 2) * 0.06, cardboard, undefined, 0.88)),
  ],
  safe: [
    solid(on(-1.0, SOUTH - 0.38, 0.8, 0.7, 0, 1.1, '#3d4a3a', undefined, 0.48, 0.5)),
    can(-1.0, SOUTH - 0.74, 0.14, 0.03, brass, 0.6, 0.4, 0.72),
  ],
  // The wet records strung up to dry on a line across the back of the room.
  dryingLine: [
    on(-1.9, 4.0, 5.6, 0.02, 2.05, 0.02, '#c8c0aa', undefined, 0.88),
    ...Array.from({ length: 12 }, (_, i) => on(-4.5 + i * 0.47, 4.0, 0.22, 0.01, 1.72 + (i % 3) * 0.04, 0.3 - (i % 3) * 0.04, i % 2 ? wetPaper : paper, undefined, 0.86)),
  ],
  // The township plat and the office's framed aerial survey photographs on the south wall, over the cabinets.
  southWall: [
    on(-4.05, SOUTH - 0.01, 2.2, 0.03, 1.9, 1.0, '#3e2f20', undefined, 0.64),
    { ...on(-4.05, SOUTH - 0.03, 2.0, 0.02, 1.95, 0.9, '#f0ebe0', undefined, 0.82), texture: 'textures/land-office-plat.webp' },
    ...[-2.0, -1.2, 0.4, 1.2].flatMap((x) => [
      on(x, SOUTH - 0.01, 0.44, 0.03, 1.68, 0.54, '#2e2a24', undefined, 0.62),
      { ...on(x, SOUTH - 0.03, 0.36, 0.02, 1.72, 0.46, '#e8e2d4', undefined, 0.58), texture: 'textures/land-office-survey-photo.webp' },
    ]),
  ],
  // Boxes of records carried in from the vault, stacked off the floor on the clerk's side.
  boxes: [
    on(1.9, 4.3, 0.5, 0.4, 0, 0.3, '#5e4a36'),
    on(1.9, 4.3, 0.5, 0.4, 0.3, 0.3, cardboard),
    on(2.45, 4.35, 0.5, 0.4, 0, 0.3, cardboard),
    on(2.45, 4.35, 0.5, 0.4, 0.3, 0.3, '#5e4a36'),
    on(-1.4, 1.5, 0.5, 0.4, 0, 0.3, cardboard),
    on(-1.9, 1.5, 0.5, 0.4, 0, 0.3, '#5e4a36'),
    on(-1.9, 1.5, 0.5, 0.4, 0.3, 0.3, cardboard),
  ],
  // Ceiling: the dead light globes on their cords and the stopped fan over the public side.
  lights: [-3.0, 1.5].flatMap((x) => [-2.4, 2.6].flatMap((z) => [can(x, z, 0.03, 0.5, '#1e1e1c', 2.7), can(x, z, 0.32, 0.3, '#e0dccb', 2.4)])),
  fan: [on(-0.6, -2.0, 1.3, 0.14, 2.75, 0.02, '#5a4630'), on(-0.6, -2.0, 0.14, 1.3, 2.75, 0.02, '#5a4630'), can(-0.6, -2.0, 0.22, 0.2, '#3a3a36', 2.8)],
  // More ledgers she has carried up: on the treads and stacked on the dry floor at the top.
  carried: [
    on(STAIR_X - 0.25, STAIR_FOOT_Z + TREAD * 5.5, 0.4, 0.32, RISE * 6, 0.12, leather[1]),
    on(STAIR_X + 0.3, STAIR_FOOT_Z + TREAD * 8.5, 0.4, 0.32, RISE * 9, 0.18, leather[2]),
    ...[3.5, 4.0, 4.5, 5.0].map((x, i) => on(x, STAIR_FOOT_Z + TREAD * STEPS + 0.9, 0.4, 0.32, RISE * STEPS + 0.15, 0.2 + (i % 2) * 0.12, leather[i % leather.length])),
  ],
  // Her rubber boots, kicked off on the bottom tread she keeps dry.
  boots: [on(STAIR_X + 0.35, STAIR_FOOT_Z + TREAD * 1.5, 0.14, 0.3, RISE * 2, 0.32, '#1e1e1c'), on(STAIR_X + 0.15, STAIR_FOOT_Z + TREAD * 1.5, 0.14, 0.3, RISE * 2, 0.32, '#1e1e1c')],
}

// The room itself, wet or dry: the walls, Second Avenue through the door, the big furniture and the window.
export const room: readonly Prop[] = [
  wall(-(W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, 0.3, plaster),
  wall((W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, 0.3, plaster),
  wall(0, D / 2, W, 0.3, plaster),
  wall(-W / 2, 0, 0.3, D, plaster),
  wall(W / 2, 0, 0.3, D, plaster),
  // Second Avenue through the open door, so the room does not end in black.
  { box: { x: 0, z: -D / 2 - 0.6, w: DOOR + 0.6, d: 0.6 }, h: 0.02, color: '#6c665a', flat: true, roughness: 0.86 },
  // The public counter, the shelves the ledgers came off, a file cabinet, the clerk's desk behind the counter.
  { box: { x: -2.1, z: 0.6, w: 7.2, d: 0.7 }, h: 1.05, color: '#6e563c', solid: true, occludes: true, texture: 'textures/plank-siding-albedo.webp', tile: [4, 1], roughness: 0.72 },
  { box: { x: -5.6, z: 1.5, w: 0.5, d: 5.4 }, h: 2.4, color: '#5c4a34', solid: true, occludes: true, texture: 'textures/plank-siding-albedo.webp', tile: [3, 2], roughness: 0.76 },
  { box: { x: 1.0, z: 3.9, w: 0.9, d: 0.7 }, h: 1.4, color: olive, solid: true, roughness: 0.48, metalness: 0.42 },
  { box: { x: -2.5, z: 2.8, w: 1.6, d: 0.8 }, h: 0.76, color: '#5c4430', solid: true, texture: 'textures/wood-floor-albedo.webp', tile: [2, 1], roughness: 0.7 },
  ...stair,
]

const figures: readonly Figure[] = [
  { id: 'lucy', cast: 'lucy', at: LUCY_AT, facing: -1.3, height: 1.66 },
  { id: 'eli', cast: 'eli', at: vec(-1.8, -3.6), facing: 1.37, height: 1.8 },
]

export const office: Space = {
  id: 'office',
  act: 'Act 1: Flood',
  place: 'landOffice',
  name: 'The land office',
  interior: true,
  size: { w: W, d: D },
  ground: '#4a4234',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props: [
    wall(-(W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, 0.3, plaster),
    wall((W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, 0.3, plaster),
    wall(0, D / 2, W, 0.3, plaster),
    wall(-W / 2, 0, 0.3, D, plaster),
    wall(W / 2, 0, 0.3, D, plaster),
    // Silt-tracked linoleum on the ground floor beneath the standing river water.
    { box: { x: 0, z: 0, w: W - 0.3, d: D - 0.3 }, h: 0.02, color: '#c8c4b4', flat: true, texture: 'textures/flooded-linoleum-albedo.webp', tile: [6, 5], roughness: 0.58 },
    // Second Avenue through the open door, so the room does not end in black.
    { box: { x: 0, z: -D / 2 - 0.6, w: DOOR + 0.6, d: 0.6 }, h: 0.02, color: '#b8b2a4', flat: true, texture: 'textures/flood-concrete-albedo.webp', tile: [2, 1], roughness: 0.84 },
    // The public counter, the shelves the ledgers came off, a file cabinet, the clerk's desk behind the counter.
    { box: { x: -2.1, z: 0.6, w: 7.2, d: 0.7 }, h: 1.05, color: '#6e563c', solid: true, occludes: true, texture: 'textures/plank-siding-albedo.webp', tile: [4, 1], roughness: 0.72 },
    { box: { x: -5.6, z: 1.5, w: 0.5, d: 5.4 }, h: 2.4, color: '#5c4a34', solid: true, occludes: true, texture: 'textures/plank-siding-albedo.webp', tile: [3, 2], roughness: 0.76 },
    { box: { x: 1.0, z: 3.9, w: 0.9, d: 0.7 }, h: 1.4, color: olive, solid: true, roughness: 0.48, metalness: 0.42 },
    { box: { x: -2.5, z: 2.8, w: 1.6, d: 0.8 }, h: 0.76, color: '#5c4430', solid: true, texture: 'textures/wood-floor-albedo.webp', tile: [2, 1], roughness: 0.7 },
    ...stair,
    ...pile,
    // The river in the room, flat at the water line, and the window light off Second.
    { box: { x: 0, z: 0, w: W - 0.3, d: D - 0.3 }, h: 0.02, y: WATER - 0.02, color: '#4f5446', flat: true, roughness: 0.36 },
    { box: { x: 3.4, z: -D / 2 + 0.2, w: 1.6, d: 0.08 }, h: 1.2, y: 0.9, color: '#d8d4c4', glow: true, roughness: 0.5 },
    ...Object.values(pieces).flat(),
    // The cigarette Lucy dropped, floating where she let go of it.
    { box: { x: LUCY_AT.x - 0.5, z: LUCY_AT.z + 0.3, w: 0.08, d: 0.02 }, h: 0.02, y: WATER + 0.01, color: '#f2efe6', while: 'doused', roughness: 0.85 },
  ],
  figures,
  spots: [
    { id: 'ledgers', x: PILE_AT.x, z: PILE_AT.z, r: 1.5, prompt: 'Pick up a wet ledger' },
    { id: 'lucy', x: LUCY_AT.x, z: LUCY_AT.z, r: LUCY_REACH, prompt: 'Talk to Lucy' },
    { id: 'offerPhotos', x: LUCY_AT.x, z: LUCY_AT.z, r: LUCY_REACH, note: 'offerPhotos', prompt: '"I can get you Owen\'s aerial photos."' },
    { id: 'noIdea', x: 2.0, z: -2.8, r: 1.8, note: 'noIdea', prompt: '"I don\'t know. I could get in trouble."' },
    { id: 'handLedger', x: LUCY_AT.x, z: LUCY_AT.z, r: LUCY_REACH, prompt: 'Hand Lucy the ledger' },
  ],
}
