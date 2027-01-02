import type { Clock, SceneId, State } from '../../text-game/src/types.ts'
import type { Season } from '../../text-game/src/story.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { angleTo, vec } from './world.ts'

// St. Joseph's after the water: the hospital took water on its first floor and sent everyone it could carry up the
// hill, so its patients and the nurses who stayed work from the help tent on the high ground south of town (place
// `helpTent`, off the walkable town map; docs/town-map.md, design.md). Local x east, z south. Wade comes in at the
// flap on the south side; the cots run down the north and west sides; Owen is on the last cot at the back, east,
// under a tarp, and Joan is still at it.
//
// What is said comes from the story's menu: Barnette's ruling and Joan's clue are the scenes' own text, shown when
// Wade talks to her. The room only says where each beat happens (BEATS), never what it means.

const W = 12
const D = 9

export const FLAP_AT = vec(0, D / 2 - 0.5)
export const SPAWN = vec(0, 2.5)
export const JOAN_AT = vec(3.0, -2.2)
// In from the flap, toward Joan.
export const SPAWN_FACING = angleTo(SPAWN, JOAN_AT)
export const OWEN_COT_AT = vec(4.3, -3.2)

// Where each Act 1 beat at the tent happens (docs/acts/act1.md): the morning errand, the ruling and her answer at
// Joan; on the laugh path she catches Wade's sleeve on his way out, at the flap.
export const BEATS: Readonly<Partial<Record<SceneId, 'joan' | 'flap'>>> = {
  a1_errand: 'joan',
  a1_ruling: 'joan',
  a1_joan_ask: 'joan',
  a1_joan_laugh: 'flap',
}

export const tentSpot = (s: State, id: string, staged?: string): boolean => {
  if (staged === 'a1_ruling_tarp') return id === 'askJoan' || id === 'makeLaugh'
  return BEATS[s.scene] === id
}

const canvas = '#cfc9b4'
const olive = '#64674e'
const woolBlanket = '#6a685e'
const timber = '#5c4630'
const ropeColor = '#9b8b6c'
const tungsten = '#ffb877'
const bulbGlow = '#ffd996'

const wall = (x: number, z: number, w: number, d: number): Prop => ({
  box: { x, z, w, d },
  h: 2.6,
  color: canvas,
  solid: true,
  occludes: true,
  texture: 'textures/help-tent-canvas-albedo.webp',
  tile: [Math.max(1, Math.round(Math.max(w, d) / 2.5)), 1],
  roughness: 0.9,
})

const cot = (x: number, z: number, along: 'x' | 'z' = 'z'): readonly Prop[] => {
  const [w, d] = along === 'z' ? [0.75, 1.9] : [1.9, 0.75]
  const railA: Prop = along === 'z'
    ? { box: { x: x - w / 2 + 0.03, z, w: 0.04, d }, h: 0.05, y: 0.37, color: '#4d3c2b', roughness: 0.78 }
    : { box: { x, z: z - d / 2 + 0.03, w, d: 0.04 }, h: 0.05, y: 0.37, color: '#4d3c2b', roughness: 0.78 }
  const railB: Prop = along === 'z'
    ? { box: { x: x + w / 2 - 0.03, z, w: 0.04, d }, h: 0.05, y: 0.37, color: '#4d3c2b', roughness: 0.78 }
    : { box: { x, z: z + d / 2 - 0.03, w, d: 0.04 }, h: 0.05, y: 0.37, color: '#4d3c2b', roughness: 0.78 }
  return [
    {
      box: { x, z, w, d },
      h: 0.42,
      color: olive,
      solid: true,
      texture: 'textures/help-tent-canvas-albedo.webp',
      tile: [1, 2],
      roughness: 0.88,
    },
    railA,
    railB,
    { box: { x, z, w: w - 0.08, d: d - 0.28 }, h: 0.06, y: 0.42, color: woolBlanket, roughness: 0.92 },
  ]
}

// A hanging 2700 K warm bare-bulb drop lamp suspended from the tent's ridge pole.
const dropLamp = (x: number, z: number): readonly Prop[] => [
  { box: { x, z, w: 0.02, d: 0.02 }, h: 0.78, y: 2.3, color: '#2c2822', roughness: 0.82 },
  { box: { x, z, w: 0.06, d: 0.06 }, h: 0.07, y: 2.24, color: '#4a463e', shape: 'cylinder', roughness: 0.5, metalness: 0.5 },
  {
    box: { x, z, w: 0.1, d: 0.1 },
    h: 0.12,
    y: 2.12,
    color: bulbGlow,
    shape: 'cylinder',
    glow: true,
    roughness: 0.35,
    light: { color: tungsten, intensity: 1.15, range: 5.8, offsetY: -0.06 },
  },
]

// Slatted wooden supply crate with corner battens and plank siding texture.
const supplyCrate = (x: number, z: number, w: number, d: number, h: number): readonly Prop[] => [
  {
    box: { x, z, w, d },
    h,
    color: '#9c7e58',
    solid: true,
    texture: 'textures/plank-siding-albedo.webp',
    tile: [1, 1],
    roughness: 0.82,
  },
  { box: { x, z: z - d / 2 + 0.02, w: w + 0.02, d: 0.04 }, h: 0.06, y: h - 0.06, color: '#644a30', roughness: 0.84 },
  { box: { x, z: z + d / 2 - 0.02, w: w + 0.02, d: 0.04 }, h: 0.06, y: h - 0.06, color: '#644a30', roughness: 0.84 },
  { box: { x, z: z - d / 2 + 0.02, w: w + 0.02, d: 0.04 }, h: 0.06, y: 0.02, color: '#644a30', roughness: 0.84 },
  { box: { x, z: z + d / 2 - 0.02, w: w + 0.02, d: 0.04 }, h: 0.06, y: 0.02, color: '#644a30', roughness: 0.84 },
]

const props: readonly Prop[] = [
  // The tent's damp plank floor, laid over the ground inside the canvas.
  {
    box: { x: 0, z: 0, w: W - 0.2, d: D - 0.2 },
    h: 0.02,
    color: '#cbb9a2',
    flat: true,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [6, 4],
    roughness: 0.74,
  },
  // The weathered olive canvas shell, with the open flap gap in the south wall.
  wall(0, -D / 2, W, 0.2),
  wall(-W / 2, 0, 0.2, D),
  wall(W / 2, 0, 0.2, D),
  wall(-W / 4 - 0.35, D / 2, W / 2 - 0.7, 0.2),
  wall(W / 4 + 0.35, D / 2, W / 2 - 0.7, 0.2),
  // Tied-back canvas flaps flanking the doorway, with rope tie-backs.
  {
    box: { x: -0.92, z: D / 2 - 0.06, w: 0.34, d: 0.08 },
    h: 2.35,
    color: '#c2bca4',
    texture: 'textures/help-tent-canvas-albedo.webp',
    tile: [1, 1],
    roughness: 0.9,
  },
  {
    box: { x: 0.92, z: D / 2 - 0.06, w: 0.34, d: 0.08 },
    h: 2.35,
    color: '#c2bca4',
    texture: 'textures/help-tent-canvas-albedo.webp',
    tile: [1, 1],
    roughness: 0.9,
  },
  { box: { x: -0.92, z: D / 2 - 0.11, w: 0.38, d: 0.03 }, h: 0.04, y: 1.15, color: ropeColor, roughness: 0.88 },
  { box: { x: 0.92, z: D / 2 - 0.11, w: 0.38, d: 0.03 }, h: 0.04, y: 1.15, color: ropeColor, roughness: 0.88 },
  // Cool overcast daylight spilling through the open tent flap, contrasting with the warm 2700 K interior bulbs.
  {
    box: { x: 0, z: D / 2 - 0.04, w: 1.25, d: 0.04 },
    h: 0.42,
    y: 2.08,
    color: '#c4d4e0',
    glow: true,
    roughness: 0.5,
    light: { color: '#b8ccdc', intensity: 1.05, range: 5.5, offsetY: -0.3 },
  },
  // The timber ridge pole, its two central uprights with iron base collars, overhead collar beams, and eaves framing.
  {
    box: { x: 0, z: 0, w: W - 0.3, d: 0.12 },
    h: 0.12,
    y: 3.06,
    color: timber,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [4, 1],
    roughness: 0.82,
  },
  { box: { x: -3, z: 0, w: 0.12, d: 0.12 }, h: 3.1, color: timber, shape: 'cylinder', solid: true, roughness: 0.82 },
  { box: { x: 3, z: 0, w: 0.12, d: 0.12 }, h: 3.1, color: timber, shape: 'cylinder', solid: true, roughness: 0.82 },
  { box: { x: -3, z: 0, w: 0.16, d: 0.16 }, h: 0.14, y: 0, color: '#464844', shape: 'cylinder', roughness: 0.48, metalness: 0.55 },
  { box: { x: 3, z: 0, w: 0.16, d: 0.16 }, h: 0.14, y: 0, color: '#464844', shape: 'cylinder', roughness: 0.48, metalness: 0.55 },
  // Overhead timber cross-ties and north/south eaves purlins.
  ...[-3, 0, 3].map((x): Prop => ({
    box: { x, z: 0, w: 0.09, d: D - 0.4 },
    h: 0.09,
    y: 2.52,
    color: timber,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 3],
    roughness: 0.82,
  })),
  { box: { x: 0, z: -D / 2 + 0.16, w: W - 0.3, d: 0.08 }, h: 0.08, y: 2.52, color: timber, roughness: 0.82 },
  { box: { x: 0, z: D / 2 - 0.16, w: W - 0.3, d: 0.08 }, h: 0.08, y: 2.52, color: timber, roughness: 0.82 },
  // Perimeter eaves posts tucked tight against the canvas corners and side bays.
  ...[
    [-5.82, -4.32],
    [5.82, -4.32],
    [-5.82, 0],
    [5.82, 0],
    [-5.82, 4.32],
    [5.82, 4.32],
    [-2.0, -4.32],
    [2.0, -4.32],
    [-2.0, 4.32],
    [2.0, 4.32],
  ].map(([x, z]): Prop => ({
    box: { x, z, w: 0.08, d: 0.08 },
    h: 2.56,
    color: timber,
    shape: 'cylinder',
    roughness: 0.84,
  })),
  // Taut guy-rope and eaves tension cords anchored from perimeter eaves posts down to the canvas wall base.
  ...[
    { x: -1.58, z: 4.34, rot: [0, 0, 18] as const },
    { x: 1.58, z: 4.34, rot: [0, 0, -18] as const },
    { x: -5.84, z: -3.92, rot: [-18, 0, 0] as const },
    { x: 5.84, z: -3.92, rot: [-18, 0, 0] as const },
    { x: -5.84, z: 3.92, rot: [18, 0, 0] as const },
    { x: 5.84, z: 3.92, rot: [18, 0, 0] as const },
  ].map(({ x, z, rot }): Prop => ({
    box: { x, z, w: 0.025, d: 0.025 },
    h: 2.56,
    y: 0,
    color: ropeColor,
    shape: 'cylinder',
    roughness: 0.88,
    rot,
  })),
  // Three hanging 2700 K bare-bulb drop lamps along the ridge pole.
  ...[-2.8, 0.0, 2.8].flatMap((x) => dropLamp(x, 0)),
  // The cots: down the north side and the west side.
  ...[-4.6, -3.4, -2.2, -1.0, 0.2, 1.4, 2.6].flatMap((x) => cot(x, -3.35)),
  ...[-1.2, 0.4, 1.9].flatMap((z) => cot(-4.95, z, 'x')),
  // The last cot at the back, where Owen is laid.
  ...cot(OWEN_COT_AT.x, OWEN_COT_AT.z),
  // The slatted wooden crates out of the hospital pharmacy, and the timber table Joan counts pills on.
  ...supplyCrate(-4.4, 3.4, 0.9, 0.6, 0.55),
  {
    box: { x: 2.4, z: 2.8, w: 1.4, d: 0.7 },
    h: 0.76,
    color: '#7c6244',
    solid: true,
    occludes: true,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [2, 1],
    roughness: 0.74,
  },
  { box: { x: 2.1, z: 2.8, w: 0.3, d: 0.2 }, h: 0.02, y: 0.76, color: '#efe6cf', roughness: 0.88 },
  // What the hospital sent up with its patients, against the canvas: more of the pharmacy's crates, the ward's
  // mattresses stacked under a tarp, the stretcher stood on end, a wheelchair, the wash stand and its water.
  ...supplyCrate(-5.25, 3.35, 0.6, 0.6, 1.1),
  { box: { x: 4.6, z: 3.85, w: 1.9, d: 0.8 }, h: 0.6, color: '#c9c1aa', solid: true, roughness: 0.9 },
  {
    box: { x: 4.6, z: 3.85, w: 1.95, d: 0.85 },
    h: 0.05,
    y: 0.6,
    color: '#4d5448',
    texture: 'textures/help-tent-canvas-albedo.webp',
    tile: [2, 1],
    roughness: 0.85,
  },
  { box: { x: 5.7, z: -0.1, w: 0.1, d: 0.6 }, h: 2.0, color: '#7a6a4c', solid: true, roughness: 0.84 },
  { box: { x: 4.3, z: 2.4, w: 0.6, d: 0.6 }, h: 0.5, color: '#4a4a46', solid: true, roughness: 0.52, metalness: 0.45 },
  { box: { x: 4.3, z: 2.68, w: 0.6, d: 0.06 }, h: 0.5, y: 0.5, color: '#4a4a46', roughness: 0.68 },
  { box: { x: 4.3, z: 2.4, w: 0.66, d: 0.66 }, h: 0.05, y: 0.08, color: '#2c2c2a', shape: 'cylinder', roughness: 0.58, metalness: 0.35 },
  {
    box: { x: 5.45, z: 1.0, w: 0.6, d: 0.9 },
    h: 0.8,
    color: '#765c3e',
    solid: true,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 1],
    roughness: 0.76,
  },
  { box: { x: 5.45, z: 0.85, w: 0.4, d: 0.4 }, h: 0.1, y: 0.8, color: '#d8d6cc', shape: 'cylinder', roughness: 0.38, metalness: 0.12 },
  { box: { x: 5.45, z: 1.25, w: 0.16, d: 0.16 }, h: 0.28, y: 0.8, color: '#d8d6cc', shape: 'cylinder', roughness: 0.38, metalness: 0.12 },
  ...[2.0, 2.45].map((z): Prop => ({ box: { x: 5.55, z, w: 0.2, d: 0.36 }, h: 0.47, color: '#55603f', solid: true, roughness: 0.52, metalness: 0.38 })),
  // Two kerosene lanterns hung on the central uprights.
  { box: { x: -3, z: 0.15, w: 0.16, d: 0.16 }, h: 0.04, y: 2.12, color: '#464844', shape: 'cylinder', roughness: 0.46, metalness: 0.55 },
  {
    box: { x: -3, z: 0.15, w: 0.14, d: 0.14 },
    h: 0.22,
    y: 1.9,
    color: '#ffc27a',
    shape: 'cylinder',
    glow: true,
    roughness: 0.36,
    light: { color: tungsten, intensity: 0.75, range: 4.0 },
  },
  { box: { x: 3, z: 0.15, w: 0.16, d: 0.16 }, h: 0.04, y: 2.12, color: '#464844', shape: 'cylinder', roughness: 0.46, metalness: 0.55 },
  {
    box: { x: 3, z: 0.15, w: 0.14, d: 0.14 },
    h: 0.22,
    y: 1.9,
    color: '#ffc27a',
    shape: 'cylinder',
    glow: true,
    roughness: 0.36,
    light: { color: tungsten, intensity: 0.75, range: 4.0 },
  },
]

// The dressing, piece by piece, named the way #171 asks for the tent: dripping, emptied, cots down the hall. St.
// Joseph's emptied its first floor up the hill, so what came with the patients is here: the pharmacy's crates, the
// ward's mattresses and a wheelchair, a stretcher, the patients' bags under their cots. The canvas drips along the
// ridge seam into buckets. Gray-box primitives only (docs/art/assets.md); nothing carries lettering. None of it is
// solid: the tent's season layer adds nothing to collision (levels.ts), so everything here sits on a cot, on Joan's
// table, under a solid, or against the canvas off every way Wade walks (hospital.test.ts holds it to that).

const NORTH_COTS = [-4.6, -3.4, -2.2, -1.0, 0.2, 1.4, 2.6]
const WEST_COTS = [-1.2, 0.4, 1.9]
const NORTH_Z = -3.35
const WEST_X = -4.95

// Aisle floor overlays sit proud of the y = 0..0.02 plank floor so they never coplanar Z-fight across the aisle.
const flat = (x: number, z: number, w: number, d: number, color: string, roughness = 0.82, y = 0.012): Prop => ({
  box: { x, z, w, d },
  h: 0.02,
  y,
  color,
  flat: true,
  roughness,
})
const on = (
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  color: string,
  shape?: 'cylinder',
  roughness = 0.84,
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
const can = (x: number, z: number, r: number, h: number, color: string, y = 0, roughness = 0.72, metalness?: number): Prop =>
  on(x, z, r, r, y, h, color, 'cylinder', roughness, metalness)

const water = '#3b4244'
const wetMud = '#4a3e2c'
const linen = '#d9d3c2'
const enamel = '#d8d6cc'
const bagColors = ['#5b4a36', '#3f4a3a', '#6b5a48', '#4a3b30']

// Where the ridge seam leaks: under it, a bucket or a puddle, and the drop falling.
const DRIPS: readonly (readonly [number, number])[] = [[-4.2, 0.1], [-1.6, -0.1], [0.9, -1.4], [4.4, 0.2], [-0.4, -1.7]]

export const pieces: Readonly<Record<string, readonly Prop[]>> = {
  // Mud tracked in from the flap and down to the last cot.
  mud: [flat(0, 2.6, 1.6, 3.4, wetMud, 0.5), flat(1.6, -0.6, 1.2, 2.6, '#4f4330', 0.52), flat(3.4, -1.6, 1.4, 1.0, wetMud, 0.5)],
  // Muddy plank duckboards laid over the worst of it, from the flap in.
  duckboards: [0.9, 1.7, 2.5, 3.3, 4.0].map((z) => ({
    ...flat(0, z, 1.1, 0.5, '#b8a48a', 0.76, 0.02),
    h: 0.03,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 1],
  })),
  // Sandbags each side of the flap, where the water was meant to stop.
  sandbags: [-1.5, -1.05, 1.05, 1.5].flatMap((x) => [
    on(x, 4.15, 0.42, 0.28, 0, 0.16, '#8a7b5a', undefined, 0.92),
    on(x + 0.2, 4.15, 0.42, 0.28, 0.16, 0.15, '#857656', undefined, 0.92),
  ]),
  // The ridge seam drips: subtle translucent falling droplets, the galvanized bucket under them, the puddle round them, and the stain on the canvas above.
  drips: DRIPS.map(([x, z], i) => ({
    ...on(x, z, 0.016, 0.016, 1.95 + (i % 3) * 0.22, 0.045, '#b8c4c8', 'cylinder', 0.36),
    opacity: 0.45,
    flat: true,
  })),
  buckets: DRIPS.filter((_, i) => i % 2 === 0).map(([x, z]) => can(x, z, 0.3, 0.32, '#6e7276', 0, 0.46, 0.55)),
  puddles: DRIPS.map(([x, z], i) => flat(x + 0.1, z + 0.1, 0.9 + (i % 2) * 0.4, 0.7, water, 0.36, 0.016)),
  stains: [-4.4, -1.6, 1.2, 4.0].map((x, i) => on(x, -4.36, 1.1 + (i % 2) * 0.5, 0.02, 1.2, 1.3, '#6f6a50', undefined, 0.92)),
  // Each cot made up: a linen pillow at the head, a folded wool blanket at the foot.
  pillows: [
    ...NORTH_COTS.map((x) => on(x, NORTH_Z - 0.7, 0.55, 0.32, 0.48, 0.1, linen, undefined, 0.9)),
    ...WEST_COTS.map((z) => on(WEST_X - 0.7, z, 0.32, 0.55, 0.48, 0.1, linen, undefined, 0.9)),
  ],
  blankets: [
    ...NORTH_COTS.map((x) => on(x, NORTH_Z + 0.75, 0.6, 0.3, 0.48, 0.12, '#646258', undefined, 0.92)),
    ...WEST_COTS.map((z) => on(WEST_X + 0.75, z, 0.3, 0.6, 0.48, 0.12, '#646258', undefined, 0.92)),
  ],
  // What the patients carried up, under their cots.
  bags: [
    ...NORTH_COTS.map((x, i) => on(x + 0.05, NORTH_Z + 0.2, 0.5, 0.32, 0, 0.3, bagColors[i % bagColors.length], undefined, 0.88)),
    ...WEST_COTS.map((z, i) => on(WEST_X + 0.2, z, 0.32, 0.5, 0, 0.3, bagColors[(i + 1) % bagColors.length], undefined, 0.88)),
  ],
  bedpans: NORTH_COTS.filter((_, i) => i % 2 === 1).map((x) => on(x - 0.1, NORTH_Z - 0.5, 0.36, 0.26, 0, 0.08, enamel, undefined, 0.4, 0.15)),
  // An upturned wooden box between each pair of north cots, an enamel basin or cup on it.
  nightstands: NORTH_COTS.slice(1).map((x) => ({
    ...on(x - 0.6, -3.95, 0.36, 0.34, 0, 0.42, '#826444', undefined, 0.82),
    texture: 'textures/plank-siding-albedo.webp',
    tile: [1, 1],
  })),
  basins: NORTH_COTS.slice(1).map((x, i) => can(x - 0.6, -3.95, i % 2 ? 0.1 : 0.3, i % 2 ? 0.12 : 0.08, enamel, 0.42, 0.38, 0.12)),
  // The IV stands over the cots that still have someone on them.
  ivStands: [-3.4, -1.0, 1.4].flatMap((x) => [
    can(x + 0.5, -2.6, 0.04, 1.75, '#9a9a96', 0, 0.4, 0.7),
    can(x + 0.5, -2.6, 0.12, 0.2, '#c9d2cf', 1.55, 0.36),
  ]),
  // Shoes and boots set by the cots, and the row by the flap.
  boots: [
    ...[-2.6, -2.25, -1.9].map((x) => on(x, 4.1, 0.22, 0.32, 0, 0.3, '#2e2a24', undefined, 0.64)),
    ...[-4.6, -2.2, 0.2].flatMap((x) => [
      on(x - 0.15, -2.25, 0.14, 0.28, 0, 0.16, '#3a3028', undefined, 0.68),
      on(x + 0.05, -2.25, 0.14, 0.28, 0, 0.16, '#3a3028', undefined, 0.68),
    ]),
  ],
  // Joan's medicine table: enamel washbasin, folded linen towels, clipboard, metal tray of amber & clear glass bottles, and her lamp.
  joansTable: [
    // Enamel washbasin with dark-blue enamel lip.
    can(2.85, 2.72, 0.4, 0.11, enamel, 0.76, 0.38, 0.12),
    can(2.85, 2.72, 0.42, 0.02, '#3a4a52', 0.86, 0.42, 0.3),
    // Folded linen towels & bandage rolls beside the basin.
    on(2.15, 2.58, 0.28, 0.22, 0.76, 0.06, linen, undefined, 0.9),
    on(2.15, 2.58, 0.26, 0.2, 0.82, 0.05, '#cfc8b6', undefined, 0.9),
    can(2.38, 2.94, 0.07, 0.09, linen, 0.76, 0.9),
    can(2.47, 2.94, 0.07, 0.09, linen, 0.76, 0.9),
    // Wooden clipboard with chart sheet and metal spring clip.
    on(1.92, 2.94, 0.26, 0.34, 0.76, 0.02, '#5a422c', undefined, 0.76),
    on(1.92, 2.95, 0.22, 0.28, 0.78, 0.02, '#ebe4cf', undefined, 0.88),
    on(1.92, 2.79, 0.1, 0.04, 0.79, 0.02, '#868882', undefined, 0.42, 0.65),
    // Steel tray with amber and clear glass medicine bottles.
    on(2.48, 2.62, 0.46, 0.3, 0.76, 0.03, '#8e908a', undefined, 0.42, 0.6),
    ...[2.32, 2.42, 2.52, 2.62].flatMap((x, i) => [
      can(x, 2.62, 0.06, 0.13 + (i % 2) * 0.04, i % 2 ? '#8a5220' : '#9eb2aa', 0.79, 0.35),
      can(x, 2.62, 0.035, 0.03, i % 2 ? '#4a3a28' : '#b8b4a8', 0.92 + (i % 2) * 0.04, 0.52),
    ]),
    // Warm table lamp.
    { ...can(3.0, 3.0, 0.16, 0.26, '#ffc27a', 0.76, 0.36), glow: true, light: { color: tungsten, intensity: 0.9, range: 4.2 } },
  ],
  chairs: [on(2.4, 3.55, 0.42, 0.42, 0, 0.45, timber, undefined, 0.76), on(2.4, 3.74, 0.42, 0.05, 0.45, 0.45, timber, undefined, 0.76)],
  // Joan cleaning up: the mop in its galvanized bucket in the corner at the end of the row.
  mop: [can(-5.45, -2.0, 0.32, 0.3, '#6e7276', 0, 0.46, 0.55), can(-5.35, -2.0, 0.04, 1.35, '#8a6a44', 0, 0.78)],
  // Sheets drying on a line along the east canvas.
  clothesline: [
    on(5.75, 1.6, 0.02, 4.4, 1.95, 0.02, '#c8c0aa', undefined, 0.88),
    ...[0.0, 1.0, 2.0, 3.0].map((z, i) => on(5.72, z, 0.03, 0.8, 1.15 + (i % 2) * 0.1, 0.8 - (i % 2) * 0.1, i % 2 ? '#cfc8b6' : linen, undefined, 0.9)),
  ],
  // The sisters' crucifix, brought up from the ward and hung over the cots.
  crucifix: [on(-1.6, -4.37, 0.06, 0.02, 1.75, 0.5, timber, undefined, 0.72), on(-1.6, -4.37, 0.32, 0.02, 2.05, 0.06, timber, undefined, 0.72)],
  // Drinking water in cans by the flap, and the laundry basket under the line.
  water: [2.95, 3.3].map((x) => on(x, 4.15, 0.2, 0.36, 0, 0.47, '#55603f', undefined, 0.52, 0.38)),
  laundry: [on(5.3, 3.1, 0.6, 0.4, 0, 0.32, '#9a8458', undefined, 0.86)],
  // Coats and a stethoscope hung on the uprights.
  hooks: [on(-3, 0.12, 0.3, 0.12, 1.2, 0.6, '#5a4f3c', undefined, 0.88), on(3, -0.12, 0.28, 0.12, 1.25, 0.55, '#e8e4d8', undefined, 0.86)],
  // On and beside the pharmacy's crates by the flap: wool blankets, a first-aid kit, the kerosene can.
  crateTops: [
    on(-4.4, 3.4, 0.7, 0.5, 0.55, 0.2, '#6a685e', undefined, 0.92),
    on(-5.25, 3.35, 0.6, 0.45, 1.1, 0.2, '#efe6cf', undefined, 0.68),
    can(-3.75, 3.7, 0.24, 0.36, '#7a3a2a', 0, 0.48, 0.45),
  ],
  // Unmarked cardboard boxes of wet charts carried out of the records room, in the back corner past the last cot.
  records: [-3.85, -3.3, -2.75].flatMap((z, i) => [
    on(5.5, z, 0.36, 0.5, 0, 0.3 + (i % 2) * 0.06, i % 2 ? '#8a7c62' : '#7e7158', undefined, 0.88),
    on(5.5, z, 0.38, 0.52, 0.28 + (i % 2) * 0.06, 0.04, i % 2 ? '#7c6e56' : '#72664e', undefined, 0.86),
  ]),
}

// Deep winter dressing for the same hospital data (#222): the flood's mud, drips, puddles and sandbags are gone,
// replaced by tracked snow at the doorway, frost along the cold walls, heavy winter wool blankets, space heaters,
// parkas and bunny boots, and a thermos on Joan's table. Non-solid only, clear of every walking lane and Owen's cot.
const snow = '#dce3ea'
const frost = '#d9e6ee'
const wool = '#4c5c6a'
const woolAlt = '#5b645c'

export const winterPieces: Readonly<Record<string, readonly Prop[]>> = {
  // Tracked snow at the doorway and down the center aisle.
  snowTracked: [flat(0, 3.6, 1.3, 1.2, snow), flat(0.4, 2.3, 0.9, 0.9, '#cfd7df')],
  // Frost sheets along the north and west walls.
  frostPanels: [
    ...[-4.4, -1.6, 1.2, 4.0].map((x) => on(x, -4.36, 1.3, 0.02, 1.15, 1.25, frost)),
    ...[-2.4, 0.6, 2.8].map((z) => on(-5.86, z, 0.02, 1.2, 1.15, 1.2, frost)),
  ],
  // Heavy winter wool blankets and pillows on every north and west cot.
  pillows: [
    ...NORTH_COTS.map((x) => on(x, NORTH_Z - 0.7, 0.55, 0.32, 0.48, 0.1, linen)),
    ...WEST_COTS.map((z) => on(WEST_X - 0.7, z, 0.32, 0.55, 0.48, 0.1, linen)),
  ],
  winterBlankets: [
    ...NORTH_COTS.map((x, i) => on(x, NORTH_Z + 0.15, 0.66, 1.35, 0.48, 0.1, i % 2 ? wool : woolAlt)),
    ...WEST_COTS.map((z, i) => on(WEST_X + 0.15, z, 1.35, 0.66, 0.48, 0.1, i % 2 ? woolAlt : wool)),
  ],
  // Cast-iron radiators / space heaters along the walls, with warm pilot glow.
  heaters: [
    ...[-3.8, -0.4, 3.0].flatMap((x) => [
      on(x, -4.22, 0.95, 0.22, 0, 0.62, '#6a6a66'),
      { ...on(x, -4.1, 0.18, 0.04, 0.24, 0.12, '#ff9a3c'), glow: true },
    ]),
    on(-5.72, 3.1, 0.22, 0.9, 0, 0.62, '#6a6a66'),
  ],
  // Winter parkas on the uprights and white bunny boots / rubber-bottomed winter boots lined by the flap.
  winterGear: [
    on(-3, 0.12, 0.36, 0.16, 1.15, 0.72, '#4a5244'),
    on(3, -0.12, 0.34, 0.16, 1.15, 0.7, '#5a4a3a'),
    ...[-2.6, -2.25, -1.9].map((x, i) => on(x, 4.1, 0.22, 0.32, 0, 0.34, i === 1 ? '#d8d6cc' : '#3a3228')),
  ],
  // Joan's table in winter: thermos, enamel mug, chart ledger, and her warm lamp.
  joansTable: [
    can(2.85, 2.75, 0.14, 0.32, '#5a4a3c', 0.76),
    can(2.6, 2.72, 0.1, 0.12, enamel, 0.76),
    on(1.95, 3.0, 0.32, 0.24, 0.77, 0.04, '#3b3226'),
    { ...can(3.0, 3.0, 0.16, 0.26, '#ffc27a', 0.77), glow: true },
  ],
  // Winter admission charts in the back corner and the sisters' crucifix on the north wall.
  records: [-3.85, -3.3, -2.75].map((z, i) => on(5.5, z, 0.36, 0.5, 0, 0.3 + (i % 2) * 0.06, i % 2 ? '#8a7e66' : '#7e735c')),
  crucifix: [on(-1.6, -4.37, 0.06, 0.02, 1.75, 0.5, '#5a4630'), on(-1.6, -4.37, 0.32, 0.02, 2.05, 0.06, '#5a4630')],
}

// The dressing chosen by the story's season, as data: August's flood is `pieces`, and deep winter (#222) is
// `winterPieces`, so the same hospital data renders summer-flood and winter. A season with no entry shows the bare
// space.
export const dressing: Readonly<Partial<Record<Season, readonly Prop[]>>> = {
  flood: Object.values(pieces).flat(),
  winter: Object.values(winterPieces).flat(),
}

export const dressedFor = (season: Season | undefined): readonly Prop[] => (season === undefined ? [] : (dressing[season] ?? []))

// Owen under a tarp on the last cot, from the evening of the 15th, when Wade and Eli bring him in from the boat; on
// the errand that morning the cot is empty. Clocks in one format compare as strings.
export const BODY_IN: Clock = '1967-08-15T18:00'

const tarp: Prop = {
  box: { x: OWEN_COT_AT.x, z: OWEN_COT_AT.z, w: 0.6, d: 1.75 },
  h: 0.22,
  y: 0.42,
  color: '#4d5448',
  texture: 'textures/help-tent-canvas-albedo.webp',
  tile: [1, 2],
  roughness: 0.86,
}

export const bodyIn = (season: Season, clock: Clock | undefined): boolean => season === 'flood' && clock !== undefined && clock >= BODY_IN

// The tent as a season and a clock show it: its own props when nothing is added, so collision reads the same props.
export const tentProps = (props: readonly Prop[], season: Season, clock?: Clock): readonly Prop[] => {
  const extra = [...dressedFor(season), ...(bodyIn(season, clock) ? [tarp] : [])]
  return extra.length ? [...props, ...extra] : props
}

const figures: readonly Figure[] = [
  { id: 'joan', cast: 'joan', at: JOAN_AT, facing: Math.PI * 0.75, height: 1.66 },
  { id: 'eli', cast: 'eli', at: vec(5.1, -1.7), facing: -Math.PI * 0.85, height: 1.8 },
  { id: 'patient', at: vec(-4.95, 0.4), facing: Math.PI / 2, coat: '#c9c6bb', skin: '#dcb08a', hair: '#bdb8ae', height: 1.7, activity: 'sit' },
]

export const helpTent: Space = {
  id: 'helpTent',
  act: 'Act 1: Flood',
  place: 'helpTent',
  name: 'The help tent',
  interior: true,
  size: { w: W, d: D },
  ground: '#6a5f4a',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props,
  figures,
  spots: [
    { id: 'joan', x: JOAN_AT.x, z: JOAN_AT.z, r: 1.9, prompt: 'Talk to the nurse' },
    { id: 'askJoan', x: 3.8, z: -2.6, r: 2.2, note: 'askJoan', prompt: 'Ask Joan if anything looked wrong' },
    { id: 'makeLaugh', x: 2.4, z: -2.1, r: 2.2, note: 'makeLaugh', prompt: 'Make her laugh' },
    { id: 'flap', x: FLAP_AT.x, z: FLAP_AT.z, r: 1.4, prompt: 'Head out' },
  ],
}
