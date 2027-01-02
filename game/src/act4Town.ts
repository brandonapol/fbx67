import type { SceneId, State } from '../../text-game/src/types.ts'
import { curlyTalks } from '../../text-game/src/logic.ts'
import { ACT4_TOWN_STAGE_SCENES, act4TownStage } from '../../text-game/src/queries.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { JAKE_HEIGHT, jakeLook } from './bushStrip.ts'
import type { Interactable } from './world.ts'
import { angleTo, vec } from './world.ts'

// Act 4 breakup town, Ashby's hotel lunches, and the courthouse steps (Part of #5):
// - `breakupTown` (exterior, spring thaw): Prudhoe Bay on the radio (news), visiting hours (curly), and Jake on
//   crutches (jake).
// - `hotelLunch` (interior, hotel dining room): Ashby's offer (offer) and the wired second lunch (wire).
// - `courthouse` (exterior, Fairbanks courthouse steps): Barnette on the record (testify).
//
// Each space routes only its listed scenes (`router.ts` reads `scenes`). The engine never copies scene text or
// re-implements story gates: interacting with a spot opens the story's own `menu(state)` and sends its note.
// Local x east, z south, as every space.

export type Act4TownSpace = 'breakupTown' | 'hotelLunch' | 'courthouse'

export const BREAKUP_TOWN_SCENES: readonly SceneId[] = [
  ACT4_TOWN_STAGE_SCENES.news,
  ACT4_TOWN_STAGE_SCENES.curly,
  ACT4_TOWN_STAGE_SCENES.jake,
]
export const HOTEL_LUNCH_SCENES: readonly SceneId[] = [
  ACT4_TOWN_STAGE_SCENES.offer,
  ACT4_TOWN_STAGE_SCENES.wire,
]
export const COURTHOUSE_SCENES: readonly SceneId[] = [ACT4_TOWN_STAGE_SCENES.testify]

export const ACT4_TOWN_SCENES: readonly SceneId[] = [
  ...BREAKUP_TOWN_SCENES,
  ...HOTEL_LUNCH_SCENES,
  ...COURTHOUSE_SCENES,
]

const wall = (x: number, z: number, w: number, d: number, color: string, h = 3.2): Prop => ({
  box: { x, z, w, d },
  h,
  color,
  solid: true,
  occludes: true,
})

const on = (x: number, z: number, w: number, d: number, y: number, h: number, color: string, shape?: 'cylinder' | 'cone'): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color,
  ...(shape ? { shape } : {}),
})

// --- Dressing materials ---

// Plain PBR color and roughness, no textures. Nothing is glossier than 0.35 or more saturated than 70% (HSV), as
// docs/art/README.md asks. `sheen` is wet, glazed or polished; `matte` is mud, wood, cloth, masonry and old snow.
type Finish = Readonly<{ color: string; rough: number }>

export const sheen = {
  meltwater: { color: '#4b555c', rough: 0.35 },
  wetMud: { color: '#40382f', rough: 0.5 },
  dampPlank: { color: '#54442f', rough: 0.45 },
  wetGranite: { color: '#5f5d59', rough: 0.45 },
  glass: { color: '#39434a', rough: 0.35 },
  tumbler: { color: '#9ab0ba', rough: 0.36 },
  brass: { color: '#9a7b45', rough: 0.35 },
  china: { color: '#d5d0c4', rough: 0.4 },
  stoneware: { color: '#c2b6a2', rough: 0.52 },
  coffee: { color: '#2e1f16', rough: 0.4 },
  silver: { color: '#8d8f8e', rough: 0.4 },
  oakVarnish: { color: '#4a3020', rough: 0.55 },
} as const satisfies Readonly<Record<string, Finish>>

export const matte = {
  mud: { color: '#54493c', rough: 0.9 },
  mudbank: { color: '#625647', rough: 0.95 },
  oldSnow: { color: '#a19f99', rough: 0.8 },
  snow: { color: '#bcbcba', rough: 0.8 },
  concreteWet: { color: '#8c8982', rough: 0.72 },
  plank: { color: '#6b5a45', rough: 0.8 },
  plankWorn: { color: '#776650', rough: 0.85 },
  clapboard: { color: '#6f695c', rough: 0.85 },
  batten: { color: '#4b3e30', rough: 0.85 },
  trim: { color: '#8d8675', rough: 0.8 },
  darkTrim: { color: '#3c342b', rough: 0.75 },
  mortar: { color: '#6a574e', rough: 0.95 },
  awningRed: { color: '#75463e', rough: 0.9 },
  awningCream: { color: '#a59b87', rough: 0.9 },
  signGreen: { color: '#3f4d42', rough: 0.8 },
  signOchre: { color: '#86704a', rough: 0.8 },
  granite: { color: '#85827b', rough: 0.8 },
  graniteDark: { color: '#6c6a65', rough: 0.85 },
  graniteBlock: { color: '#c4bfb4', rough: 0.82 },
  iron: { color: '#2f3132', rough: 0.65 },
  woodFloor: { color: '#8c6e4e', rough: 0.78 },
  wainscot: { color: '#4b3525', rough: 0.7 },
  wainscotPlank: { color: '#6e5038', rough: 0.84 },
  wainscotRail: { color: '#5a4130', rough: 0.65 },
  oakRail: { color: '#5c3f29', rough: 0.68 },
  credenza: { color: '#4e3524', rough: 0.72 },
  tablecloth: { color: '#ddd6c6', rough: 0.88 },
  linen: { color: '#cfc8b8', rough: 0.9 },
  napkin: { color: '#b9b2a4', rough: 0.9 },
  printMat: { color: '#d8d2c4', rough: 0.72 },
  curtain: { color: '#6f4a40', rough: 0.95 },
  plaster: { color: '#8b8171', rough: 0.95 },
  shade: { color: '#3f4a3e', rough: 0.7 },
  skylight: { color: '#75685c', rough: 0.85 },
  skylightFaint: { color: '#6a5746', rough: 0.85 },
} as const satisfies Readonly<Record<string, Finish>>

const WOOD_FLOOR_TEX = 'textures/wood-floor-albedo.webp'
const PLANK_SIDING_TEX = 'textures/plank-siding-albedo.webp'
const CONCRETE_TEX = 'textures/flood-concrete-albedo.webp'
const RIVERBOAT_TEX = 'textures/silver-pan-riverboat.webp'
const DREDGE_TEX = 'textures/silver-pan-dredge.webp'

// A dressing piece: never solid, so it changes nothing about where Wade can walk. `trim` is one too thin to need a shadow.
const piece = (m: Finish, x: number, z: number, w: number, d: number, y: number, h: number, shape?: 'cylinder' | 'cone'): Prop => ({
  ...on(x, z, w, d, y, h, m.color, shape),
  rough: m.rough,
  roughness: m.rough,
})
const trim = (...a: Parameters<typeof piece>): Prop => ({ ...piece(...a), flat: true })
const textured = (p: Prop, texture: string, tile: readonly [number, number]): Prop => ({ ...p, texture, tile })
const metal = (p: Prop, metalness = 0.65): Prop => ({ ...p, metalness })

// Count of evenly spaced centers across a span.
const spread = (n: number, from: number, to: number): readonly number[] => Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n)

// A meltwater sheet: dark wet ground, and the water inside it.
const puddle = (x: number, z: number, w: number, d: number, rim: Finish): readonly Prop[] => [
  trim(rim, x, z, w, d, 0, 0.025, 'cylinder'),
  trim(sheen.meltwater, x + w * 0.03, z, w * 0.84, d * 0.72, 0, 0.032, 'cylinder'),
]

// A melting heap h high from y: a sheet of the first finish, and mounds of the rest slumped into one another along it.
const heap = (m: readonly [Finish, ...Finish[]], x: number, z: number, w: number, d: number, y: number, h: number): readonly Prop[] => [
  trim(m[0], x, z, w, d, y, 0.03, 'cylinder'),
  ...([[-0.27, -0.08, 0.44, 0.62], [0.24, 0.1, 0.5, 0.75], [-0.03, 0, 0.6, 1], [0.38, -0.1, 0.24, 0.4], [-0.41, 0.08, 0.18, 0.34]] as const).map(([dx, dz, k, up], i) =>
    piece(m[1 + (i % (m.length - 1))] ?? m[0], x + dx * w, z + dz * d, w * k, d * 0.8, y, h * up, 'cone'),
  ),
]

// A sash window on a wall that faces south at `face`: glass, frame, mullions and sill.
const sash = (frame: Finish, x: number, y: number, w: number, h: number, face: number, lights: number): readonly Prop[] => [
  trim(sheen.glass, x, face + 0.03, w, 0.06, y, h),
  trim(frame, x, face + 0.05, w + 0.2, 0.1, y + h, 0.14),
  piece(frame, x, face + 0.08, w + 0.24, 0.16, y - 0.1, 0.1),
  ...[-1, 1].map((s) => trim(frame, x + (s * (w + 0.1)) / 2, face + 0.05, 0.1, 0.1, y, h)),
  ...Array.from({ length: lights - 1 }, (_, i) => trim(frame, x - w / 2 + (w * (i + 1)) / lights, face + 0.04, 0.06, 0.08, y, h)),
  trim(frame, x, face + 0.04, w, 0.08, y + h * 0.7, 0.05),
]

// --- Spring breakup town (news, visiting hours, Jake on crutches) ---

const TOWN_W = 22
const TOWN_D = 18

export const TOWN_SPAWN = vec(0, 6.5)
export const TOWN_SPAWN_FACING = Math.PI
export const TOWN_LAMP = vec(-8.2, 4.5)
export const TOWN_LAMP_HEAD = 4.6

const NEWS_TABLE_AT = vec(-5.5, -3.6)
const VISITING_COUNTER_AT = vec(5.5, -3.6)
const JAKE_AT = vec(0.4, -3.4)

export const NEWS_SPOT: Interactable = { id: 'radio', x: NEWS_TABLE_AT.x, z: -2.4, r: 2.2, prompt: 'Listen to the radio' }
export const CURLY_VISIT_SPOT: Interactable = { id: 'visiting', x: VISITING_COUNTER_AT.x, z: -2.4, r: 2.2, prompt: 'Step up to the visiting window' }
export const JAKE_VISIT_SPOT: Interactable = { id: 'jake', x: JAKE_AT.x, z: -2.3, r: 2.2, prompt: 'Talk to Jake' }

const slush = '#9c968c'
const mud = '#5c5246'
const timber = '#5b4c3c'
const brick = '#64463b'
const siding = '#8a8272'

const FRONT = -4.7 // the storefronts' south face
const WALK_TOP = 0.14 // the boardwalk

const awning = (x: number, w: number): readonly Prop[] => [
  // Canvas in stripes, stepping down and out over the walk, with a valance; its underside clears a tall man's hat.
  ...spread(11, x - w / 2, x + w / 2).flatMap((sx, i) => {
    const stripe = i % 2 === 0 ? matte.awningRed : matte.awningCream
    return [
      ...[0, 1, 2, 3].map((k) => piece(stripe, sx, FRONT + 0.14 + k * 0.26, w / 11, 0.28, 3.02 - k * 0.12, 0.13)),
      trim(stripe, sx, FRONT + 1.05, w / 11, 0.03, 2.46, 0.24),
    ]
  }),
]

const cornice = (x: number, w: number, top: number, m: Finish): readonly Prop[] => [
  piece(m, x, FRONT + 0.14, w, 0.28, top - 0.2, 0.2),
  trim(m, x, FRONT + 0.05, w, 0.1, top - 0.62, 0.1),
  ...spread(Math.round(w / 0.6), x - w / 2, x + w / 2).map((bx) => trim(m, bx, FRONT + 0.1, 0.12, 0.2, top - 0.42, 0.22)),
]

const door = (x: number, m: Finish): readonly Prop[] => [
  trim(m, x, FRONT + 0.03, 1.0, 0.06, WALK_TOP, 2.15),
  trim(sheen.glass, x, FRONT + 0.07, 0.62, 0.03, 1.15, 0.9),
  trim(sheen.brass, x + 0.38, FRONT + 0.09, 0.06, 0.06, 1.05, 0.16),
  ...[-0.56, 0.56].map((dx) => trim(matte.trim, x + dx, FRONT + 0.05, 0.12, 0.1, WALK_TOP, 2.2)),
  trim(matte.trim, x, FRONT + 0.05, 1.24, 0.1, 2.34, 0.14),
]

const woodenBench = (x: number, z: number, w: number, baseY: number, backDir: 1 | -1 = -1): readonly Prop[] => [
  // Cast-iron end legs, weathered plank seat, and slat backrest tucked flush against a wall or curb.
  ...[-1, 1].map((s) => metal(piece(matte.iron, x + s * (w / 2 - 0.12), z, 0.06, 0.28, baseY, 0.3), 0.5)),
  textured(piece(matte.plank, x, z, w, 0.32, baseY + 0.3, 0.05), WOOD_FLOOR_TEX, [2, 1]),
  textured(piece(matte.plankWorn, x, z + backDir * 0.13, w, 0.05, baseY + 0.42, 0.28), PLANK_SIDING_TEX, [2, 1]),
]

const streetlampGlobe = (x: number, z: number, headY: number): readonly Prop[] => [
  metal(piece(matte.iron, x, z, 0.3, 0.3, 0, 0.32, 'cylinder'), 0.5),
  metal(piece(matte.iron, x + 0.16, z, 0.36, 0.06, headY - 0.06, 0.06), 0.5),
  {
    ...on(x + 0.32, z, 0.36, 0.36, headY - 0.24, 0.28, '#ffd9a0', 'cylinder'),
    glow: true,
    roughness: 0.45,
    light: { color: '#ffd9a0', intensity: 1.1, range: 7.5, offsetY: -0.05 },
  },
  metal(piece(matte.iron, x + 0.32, z, 0.32, 0.32, headY + 0.04, 0.08, 'cone'), 0.5),
]

export const townDressing: readonly Prop[] = [
  // The café, west: clapboard laps, a wide shop window under a striped awning, a painted board above.
  ...spread(15, 0.2, 4.2).map((y) => trim(matte.clapboard, -7.2, FRONT + 0.015, 7.6, 0.03, y, 0.2)),
  ...sash(matte.trim, -7.6, 0.85, 4.4, 1.55, FRONT, 4),
  ...door(-4.35, matte.signGreen),
  ...awning(-7.6, 4.9),
  piece(matte.signOchre, -7.6, FRONT + 0.06, 3.6, 0.12, 3.3, 0.7),
  trim(matte.signGreen, -7.6, FRONT + 0.13, 3.36, 0.02, 3.4, 0.5),
  ...cornice(-7.2, 7.6, 4.8, matte.trim),
  // The center porch: board and batten, two small windows, a plank canopy.
  ...spread(13, -3.4, 3.8).map((x) => trim(matte.batten, x, FRONT + 0.02, 0.08, 0.04, WALK_TOP, 3.75)),
  ...door(0.2, sheen.oakVarnish),
  ...[-1.95, 2.35].flatMap((x) => sash(matte.trim, x, 1.0, 1.3, 1.25, FRONT, 2)),
  piece(matte.plank, 0.2, FRONT + 0.5, 6.6, 1.0, 2.78, 0.1),
  piece(matte.darkTrim, 0.2, FRONT + 1.0, 6.7, 0.08, 2.68, 0.24),
  ...cornice(0.2, 7.2, 4.5, matte.darkTrim),
  // The jail annex, east: brick courses, granite sill bands, the visiting window behind Curly's bars.
  ...spread(14, 0.3, 4.3).map((y) => trim(matte.mortar, 7.4, FRONT + 0.005, 7.2, 0.01, y, 0.03)),
  piece(matte.graniteDark, 7.4, FRONT + 0.05, 7.2, 0.1, WALK_TOP, 0.5),
  ...sash(matte.granite, 5.5, 1.0, 1.7, 1.3, FRONT, 2),
  ...sash(matte.granite, 9.9, 1.0, 1.2, 1.3, FRONT, 2),
  ...door(7.9, matte.darkTrim),
  piece(matte.granite, 7.4, FRONT + 0.06, 7.2, 0.12, 2.75, 0.22),
  ...cornice(7.4, 7.2, 5.0, matte.granite),
  metal(piece(matte.iron, VISITING_COUNTER_AT.x, VISITING_COUNTER_AT.z - 0.22, 1.36, 0.07, 2.18, 0.06), 0.5),
  // Damp plank sheen patches over the PBR wood-plank boardwalk deck, plus two storefront wooden benches.
  ...[-8.2, -5.0, -1.8, 1.4, 4.6, 7.8].map((x) => trim(sheen.dampPlank, x, -3.4, 0.9, 2.2, 0.13, 0.02)),
  ...woodenBench(-8.2, -4.52, 1.5, WALK_TOP, -1),
  ...woodenBench(-1.9, -4.52, 1.3, WALK_TOP, -1),
  // Wet spring concrete sidewalk aprons along both curbs.
  textured(trim(matte.concreteWet, 0, -1.75, 20, 0.9, 0, 0.028), CONCRETE_TEX, [6, 1]),
  textured(trim(matte.concreteWet, 0, 7.1, 20, 1.0, 0, 0.028), CONCRETE_TEX, [6, 1]),
  // Wheel ruts the length of the street, half thawed.
  ...[0.2, 1.7, 3.9, 5.4].flatMap((z, i) => [
    trim(sheen.wetMud, i % 2 === 0 ? -1.5 : 1.2, z, 18, 0.34, 0, 0.022),
    trim(matte.mud, i % 2 === 0 ? 1 : -1, z + 0.32, 17, 0.2, 0, 0.05),
  ]),
  // Meltwater standing along both curbs and in the low spots of the ruts.
  ...([[-7.9, -1.1, 4.6, 0.9], [-2.6, -1.0, 3.8, 0.8], [3.0, -1.1, 3.4, 0.9], [8.3, -1.0, 4.2, 0.9], [-3.5, 2.2, 4.8, 1.7], [4.2, 3.1, 4.2, 1.5], [-6.4, 6.4, 5.0, 1.1], [6.2, 6.5, 5.6, 1.1]] as const).flatMap(
    ([x, z, w, d]) => puddle(x, z, w, d, sheen.wetMud),
  ),
  // What is left of the plowed snow under the boardwalk's edge, open where people step up.
  ...([[-9.2, 2.0, 0.24], [-3.3, 1.7, 0.2], [-1.7, 1.3, 0.16], [2.9, 1.9, 0.22], [8.2, 2.4, 0.26]] as const).flatMap(([x, w, h]) =>
    heap([matte.mudbank, matte.oldSnow, matte.snow], x, -1.85, w, 0.6, 0, h),
  ),
  // The south bank: mud and rotten snow the grader stacked, on the solid curb bank; low spill at the street's ends.
  ...([[-9.3, 3.0, 0.4], [-6.2, 3.6, 0.32], [-2.8, 3.2, 0.2], [0.8, 3.4, 0.26], [4.4, 3.8, 0.42], [8.4, 4.0, 0.5]] as const).flatMap(([x, w, h]) =>
    heap([matte.mudbank, matte.oldSnow, matte.mudbank, matte.snow], x, 8.2, w, 1.15, 0.5, h),
  ),
  ...[-10.3, 10.3].flatMap((x) => heap([matte.mudbank, matte.mudbank, matte.oldSnow], x, 4.6, 1.3, 4.6, 0, 0.33)),
  // Warm streetlamp globe, bracket, and cap.
  ...streetlampGlobe(TOWN_LAMP.x, TOWN_LAMP.z, TOWN_LAMP_HEAD),
]

const townProps: readonly Prop[] = [
  // Storefronts along the north edge of the boardwalk: the café/porch west, porch center, jail annex east.
  { ...wall(-7.2, -6.2, 7.6, 3.0, siding, 4.8), roughness: 0.84, texture: PLANK_SIDING_TEX, tile: [4, 2] },
  wall(0.2, -6.2, 7.2, 3.0, timber, 4.5),
  wall(7.4, -6.2, 7.2, 3.0, brick, 5.0),
  // Wooden boardwalk along the frontage (deck, not solid).
  { box: { x: 0, z: -3.4, w: 20, d: 2.4 }, h: WALK_TOP, color: '#6b5a45', roughness: 0.78, texture: WOOD_FLOOR_TEX, tile: [10, 2], deck: true },
  // Slush bank along the south curb.
  { box: { x: 0, z: 8.2, w: TOWN_W, d: 1.2 }, h: 0.5, color: slush, roughness: 0.85, solid: true },
  // Radio and reel-to-reel table on the west boardwalk (news beat).
  { box: { x: NEWS_TABLE_AT.x, z: NEWS_TABLE_AT.z, w: 1.2, d: 0.7 }, h: 0.78, color: '#5a3f2a', roughness: 0.78, solid: true },
  on(NEWS_TABLE_AT.x - 0.28, NEWS_TABLE_AT.z, 0.36, 0.22, 0.78, 0.24, '#4a3524'),
  {
    ...on(NEWS_TABLE_AT.x - 0.28, NEWS_TABLE_AT.z + 0.12, 0.18, 0.03, 0.86, 0.07, '#ffc27a'),
    glow: true,
    roughness: 0.45,
    light: { color: '#ffc27a', intensity: 0.35, range: 2.0, offsetY: 0.04 },
  },
  on(NEWS_TABLE_AT.x + 0.26, NEWS_TABLE_AT.z, 0.44, 0.32, 0.78, 0.14, '#3a3a38'),
  on(NEWS_TABLE_AT.x + 0.16, NEWS_TABLE_AT.z, 0.16, 0.16, 0.92, 0.03, '#8a8a86', 'cylinder'),
  on(NEWS_TABLE_AT.x + 0.36, NEWS_TABLE_AT.z, 0.16, 0.16, 0.92, 0.03, '#8a8a86', 'cylinder'),
  // Visiting counter and barred window on the east boardwalk (visiting hours beat).
  { box: { x: VISITING_COUNTER_AT.x, z: VISITING_COUNTER_AT.z, w: 1.8, d: 0.6 }, h: 0.85, color: '#4d4640', roughness: 0.82, solid: true },
  ...[-0.6, -0.2, 0.2, 0.6].map((dx): Prop => ({ ...on(VISITING_COUNTER_AT.x + dx, VISITING_COUNTER_AT.z - 0.22, 0.05, 0.05, 0.85, 1.35, '#2c2c2c', 'cylinder'), roughness: 0.55, metalness: 0.5 })),
  // Jake's crutches leaned against the center porch storefront wall (only while Jake is present in a4_jake).
  { ...on(JAKE_AT.x + 0.65, FRONT + 0.16, 0.06, 0.06, WALK_TOP, 1.35, '#8c6e4a'), roughness: 0.78, rot: [-10, 0, 4], while: 'jakePresent' },
  { ...on(JAKE_AT.x + 0.8, FRONT + 0.16, 0.06, 0.06, WALK_TOP, 1.35, '#8c6e4a'), roughness: 0.78, rot: [-10, 0, -4], while: 'jakePresent' },
  // Streetlamp post on the west side of the street (globe and bracket in townDressing).
  { box: { x: TOWN_LAMP.x, z: TOWN_LAMP.z, w: 0.18, d: 0.18 }, h: TOWN_LAMP_HEAD, color: '#3b3d3e', roughness: 0.58, metalness: 0.5, solid: true, shape: 'cylinder' },
  ...townDressing,
]

export const jakePresent = (s: State): boolean => act4TownStage(s) === 'jake'

const townFigures: readonly Figure[] = [
  { id: 'lucy', cast: 'lucy', at: vec(-4.1, -3.6), facing: 0, height: 1.66, activity: 'stand', when: (s) => act4TownStage(s) === 'news' && s.afterConfession === 'stay' },
  { id: 'dottie', at: vec(-4.1, -3.6), facing: 0, coat: '#7a8fa0', skin: '#e3bfa0', hair: '#a8a29a', height: 1.6, activity: 'stand', when: (s) => act4TownStage(s) === 'news' && s.afterConfession === 'turn' },
  { id: 'eli', cast: 'eli', at: vec(-4.1, -3.6), facing: 0, height: 1.78, activity: 'stand', when: (s) => act4TownStage(s) === 'news' && s.afterConfession !== 'stay' && s.afterConfession !== 'turn' },
  { id: 'curly', cast: 'curly', at: vec(VISITING_COUNTER_AT.x, VISITING_COUNTER_AT.z - 0.55), facing: 0, height: 1.75, activity: 'sit', when: (s) => act4TownStage(s) === 'curly' && curlyTalks(s) },
  { ...jakeLook, id: 'jake', at: JAKE_AT, facing: 0, height: JAKE_HEIGHT, activity: 'stand', when: jakePresent },
]

export const breakupTown: Space = {
  id: 'breakupTown',
  act: 'Act 4: Breakup',
  scenes: BREAKUP_TOWN_SCENES,
  name: 'Fairbanks — Breakup',
  interior: false,
  size: { w: TOWN_W, d: TOWN_D },
  ground: mud,
  spawn: TOWN_SPAWN,
  spawnFacing: TOWN_SPAWN_FACING,
  props: townProps,
  figures: townFigures,
  spots: [NEWS_SPOT, CURLY_VISIT_SPOT, JAKE_VISIT_SPOT],
}

// --- Hotel dining room (offer and wired second lunch) ---

const HOTEL_W = 12
const HOTEL_D = 10

// Far enough in from the south door that the camera's arm stands in the room.
export const HOTEL_SPAWN = vec(0, 2.6)
export const ASHBY_BOOTH_AT = vec(3.2, -1.6)
export const ASHBY_BOOTH_SPOT: Interactable = { id: 'ashbyBooth', x: 3.2, z: -0.2, r: 2.0, prompt: 'Sit down with Ashby' }
export const TAKE_OFFER_SPOT: Interactable = { id: 'takeOffer', x: 3.2, z: -0.2, r: 2.0, prompt: 'Take Ashby’s envelope', note: 'take' }
export const REFUSE_OFFER_SPOT: Interactable = { id: 'refuseOffer', x: 0, z: 3.8, r: 2.2, prompt: 'Refuse and walk out the door', note: 'refuse' }
export const FAKE_OFFER_SPOT: Interactable = { id: 'fakeOffer', x: 1.5, z: -1.4, r: 2.0, prompt: 'Ask for a day — come back wired', note: 'fake' }
export const HOTEL_SPAWN_FACING = angleTo(HOTEL_SPAWN, ASHBY_BOOTH_SPOT)

const hotelWall = '#625a4d'
const linen = '#e5dfd1'
const boothLeather = '#5c2c28'

const INNER_X = HOTEL_W / 2 - 0.125 // the walls' inside faces
const INNER_Z = HOTEL_D / 2 - 0.125
const CEILING = 3.2
export const HOTEL_PENDANT_Y = 1.95
const TABLE_TOP = 0.76

// Wood paneling to an oak chair rail along one wall: (x, z) its middle, on the inside face, running `len` along x or z.
const wainscot = (x: number, z: number, len: number, along: 'x' | 'z'): readonly Prop[] => {
  const run = (m: Finish, thick: number, y: number, h: number): Prop => (along === 'x' ? trim(m, x, z, len, thick, y, h) : trim(m, x, z, thick, len, y, h))
  const stiles = spread(Math.round(len / 0.8), -len / 2, len / 2).map((t) =>
    along === 'x' ? trim(matte.oakRail, x + t, z, 0.08, 0.08, 0.14, 0.82) : trim(matte.oakRail, x, z + t, 0.08, 0.08, 0.14, 0.82),
  )
  return [
    textured(run(matte.wainscotPlank, 0.05, 0, 1), PLANK_SIDING_TEX, [Math.max(1, Math.round(len / 2)), 1]),
    run(matte.oakRail, 0.11, 0, 0.14),
    run(matte.oakRail, 0.14, 0.96, 0.07),
    ...stiles,
  ]
}

const hotelWindow = (x: number): readonly Prop[] => {
  const z = -INNER_Z + 0.08
  return [
    ...[-0.6, 0, 0.6].map((dx) => trim(matte.oakRail, x + dx, z, 0.06, 0.08, 0.95, 1.8)),
    trim(matte.oakRail, x, z, 2.4, 0.08, 1.95, 0.06),
    trim(matte.oakRail, x, z, 2.7, 0.12, 2.75, 0.14),
    piece(matte.oakRail, x, z + 0.04, 2.7, 0.2, 0.87, 0.08),
    // Drapes in folds, drawn half back.
    ...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => piece(matte.curtain, x + s * (1.3 - k * 0.14), z + 0.08, 0.13, k % 2 === 0 ? 0.1 : 0.14, 0.75, 2.05))),
    // The spring north light it lets onto the wood boards, in panes, longer and fainter into the room.
    ...[-0.9, -0.3, 0.3, 0.9].flatMap((dx) => [trim(matte.skylight, x + dx, -3.85, 0.5, 1.2, 0.008, 0.02), trim(matte.skylightFaint, x + dx * 1.1, -2.75, 0.54, 0.9, 0.008, 0.02)]),
  ]
}

// A place laid: dinner plate, saucer and stoneware coffee cup, glass water tumbler, folded napkin, fork and knife; `s` is the side the guest sits.
const setting = (x: number, z: number, s: 1 | -1): readonly Prop[] => [
  trim(sheen.china, x, z, 0.26, 0.26, TABLE_TOP, 0.02, 'cylinder'),
  trim(sheen.china, x + 0.24, z, 0.15, 0.15, TABLE_TOP, 0.02, 'cylinder'),
  piece(sheen.stoneware, x + 0.24, z, 0.085, 0.085, TABLE_TOP + 0.02, 0.075, 'cylinder'),
  trim(sheen.coffee, x + 0.24, z, 0.065, 0.065, TABLE_TOP + 0.08, 0.02, 'cylinder'),
  piece(sheen.tumbler, x - 0.18, z - s * 0.1, 0.075, 0.075, TABLE_TOP, 0.12, 'cylinder'),
  trim(matte.napkin, x - 0.24, z + s * 0.02, 0.1, 0.18, TABLE_TOP, 0.02),
  ...[-0.16, 0.16].map((dx) => metal(trim(sheen.silver, x + dx, z, 0.02, 0.19, TABLE_TOP, 0.02), 0.55)),
]

// A crisp cream tablecloth's top, hem and corner folds over the table.
const cloth = (x: number, z: number, w: number, d: number): readonly Prop[] => [
  trim(matte.tablecloth, x, z, w + 0.05, d + 0.05, TABLE_TOP - 0.34, 0.35),
  ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => trim(matte.napkin, x + (sx * w) / 2, z + (sz * d) / 2, 0.09, 0.09, TABLE_TOP - 0.42, 0.42))),
]

// Warm brass table lamp with a glowing shade and practical PropLight.
const tableLamp = (x: number, z: number, intensity = 0.65): readonly Prop[] => [
  metal(piece(sheen.brass, x, z, 0.14, 0.14, TABLE_TOP, 0.04, 'cylinder')),
  metal(piece(sheen.brass, x, z, 0.04, 0.04, TABLE_TOP + 0.04, 0.14, 'cylinder')),
  {
    ...on(x, z, 0.2, 0.2, TABLE_TOP + 0.16, 0.16, '#ffd28e', 'cone'),
    glow: true,
    roughness: 0.45,
    light: { color: '#ffd08a', intensity, range: 3.6, offsetY: 0.08 },
  },
]

const ashtray = (x: number, z: number): readonly Prop[] => [
  piece(sheen.glass, x, z, 0.15, 0.15, TABLE_TOP, 0.035, 'cylinder'),
  trim(matte.plaster, x, z, 0.1, 0.1, TABLE_TOP + 0.02, 0.02, 'cylinder'),
  trim(sheen.china, x + 0.06, z, 0.08, 0.02, TABLE_TOP + 0.035, 0.02),
]

const pendant = (x: number, z: number, y: number, intensity = 0.85): readonly Prop[] => [
  metal(trim(sheen.brass, x, z, 0.14, 0.14, CEILING - 0.04, 0.04, 'cylinder')),
  metal(trim(sheen.brass, x, z, 0.03, 0.03, y + 0.24, CEILING - y - 0.24)),
  trim(matte.shade, x, z, 0.24, 0.24, y + 0.16, 0.1, 'cylinder'),
  trim(matte.shade, x, z, 0.46, 0.46, y + 0.06, 0.1, 'cylinder'),
  {
    ...on(x, z, 0.4, 0.4, y, 0.06, '#ffd29a', 'cylinder'),
    glow: true,
    roughness: 0.45,
    light: { color: '#ffd29a', intensity, range: 5.5, offsetY: -0.05 },
  },
]

// Framed Fairbanks riverboat or dredge print mounted flush on an interior wall.
const framedPrint = (x: number, z: number, along: 'x' | 'z', inward: 1 | -1, y: number, tex: string): readonly Prop[] =>
  along === 'x'
    ? [
        piece(matte.oakRail, x, z, 0.86, 0.04, y, 0.64),
        textured(trim(matte.printMat, x, z + inward * 0.025, 0.74, 0.02, y + 0.06, 0.52), tex, [1, 1]),
      ]
    : [
        piece(matte.oakRail, x, z, 0.04, 0.86, y, 0.64),
        textured(trim(matte.printMat, x + inward * 0.025, z, 0.02, 0.74, y + 0.06, 0.52), tex, [1, 1]),
      ]

export const hotelDressing: readonly Prop[] = [
  trim(matte.plaster, 0, 0, HOTEL_W, HOTEL_D, CEILING, 0.05),
  // PBR wood plank floor.
  textured(trim(matte.woodFloor, 0, 0, 2 * INNER_X, 2 * INNER_Z, 0, 0.02), WOOD_FLOOR_TEX, [5, 4]),
  // Warm wainscot paneling with oak chair rail on all four walls, open at the door.
  ...wainscot(0, -INNER_Z, 2 * INNER_X, 'x'),
  ...[-1, 1].flatMap((s) => [...wainscot(s * 3.35, INNER_Z, 5.2, 'x'), ...wainscot(s * INNER_X, 0, 2 * INNER_Z, 'z')]),
  ...[-0.76, 0.76].map((x) => trim(matte.oakRail, x, INNER_Z, 0.14, 0.12, 0, 2.3)),
  ...hotelWindow(-2.5),
  ...hotelWindow(2.5),
  // Framed Fairbanks riverboat and dredge prints on east, west, and south walls.
  ...framedPrint(INNER_X - 0.03, -1.6, 'z', -1, 1.55, RIVERBOAT_TEX),
  ...framedPrint(INNER_X - 0.03, 1.8, 'z', -1, 1.55, DREDGE_TEX),
  ...framedPrint(-INNER_X + 0.03, -2.3, 'z', 1, 1.55, DREDGE_TEX),
  ...framedPrint(-INNER_X + 0.03, 1.9, 'z', 1, 1.55, RIVERBOAT_TEX),
  ...framedPrint(-3.2, INNER_Z - 0.03, 'x', -1, 1.55, RIVERBOAT_TEX),
  ...framedPrint(3.2, INNER_Z - 0.03, 'x', -1, 1.55, DREDGE_TEX),
  // Ashby's table: crisp cream tablecloth, laid for two, brass table lamp, ashtray, and low warm pendant.
  ...cloth(ASHBY_BOOTH_AT.x, ASHBY_BOOTH_AT.z, 1.4, 0.9),
  ...setting(ASHBY_BOOTH_AT.x - 0.25, ASHBY_BOOTH_AT.z - 0.2, -1),
  ...setting(ASHBY_BOOTH_AT.x - 0.25, ASHBY_BOOTH_AT.z + 0.2, 1),
  ...ashtray(ASHBY_BOOTH_AT.x + 0.26, ASHBY_BOOTH_AT.z),
  ...tableLamp(ASHBY_BOOTH_AT.x + 0.52, ASHBY_BOOTH_AT.z, 0.75),
  metal(piece(sheen.silver, ASHBY_BOOTH_AT.x - 0.58, ASHBY_BOOTH_AT.z, 0.1, 0.1, TABLE_TOP, 0.12, 'cylinder'), 0.55),
  ...spread(5, ASHBY_BOOTH_AT.x - 0.8, ASHBY_BOOTH_AT.x + 0.8).map((x) => trim(matte.wainscot, x, ASHBY_BOOTH_AT.z - 1.13, 0.03, 0.03, 0.48, 0.6)),
  metal(trim(sheen.brass, ASHBY_BOOTH_AT.x, ASHBY_BOOTH_AT.z - 1.2, 1.64, 0.14, 1.1, 0.04)),
  ...pendant(ASHBY_BOOTH_AT.x, ASHBY_BOOTH_AT.z, HOTEL_PENDANT_Y, 0.9),
  // Hanging warm dining pendants along the center aisle, clear above Wade's hat and cutscene sightlines.
  ...pendant(0, -1.2, 2.55, 0.8),
  ...pendant(0, 1.6, 2.55, 0.8),
  // The other two dining tables, dressed with cream tablecloths, settings, brass table lamps, and chairs pushed in.
  ...[-1.8, 1.4].flatMap((z) => [
    ...cloth(-3.4, z, 1.2, 1),
    ...setting(-3.4, z - 0.28, -1),
    ...setting(-3.4, z + 0.28, 1),
    ...tableLamp(-2.98, z, 0.55),
    ...[-1, 1].map((s) => piece(matte.wainscot, -3.4, z + s * 0.81, 0.42, 0.05, 0.46, 0.46)),
  ]),
  // The sideboard credenza: oak top trim, paneled cabinet doors with brass pulls, runner, coffee urn, and stacked stoneware cups.
  trim(sheen.oakVarnish, -5.45, -0.2, 0.7, 2.26, 0.88, 0.03),
  ...[-0.85, -0.2, 0.45].flatMap((z) => [
    trim(matte.credenza, -5.11, z, 0.03, 0.54, 0.16, 0.62),
    metal(trim(sheen.brass, -5.09, z, 0.03, 0.12, 0.72, 0.03)),
  ]),
  trim(matte.tablecloth, -5.45, -0.2, 0.5, 1.9, 0.91, 0.02),
  metal(piece(sheen.silver, -5.5, -0.8, 0.28, 0.28, 0.93, 0.42, 'cylinder'), 0.6),
  metal(piece(sheen.brass, -5.5, -0.8, 0.1, 0.1, 1.35, 0.06, 'cylinder')),
  ...[0.1, 0.28, 0.46].map((z, i) => piece(sheen.stoneware, -5.45, z, 0.13, 0.13, 0.93, 0.08 + 0.05 * i, 'cylinder')),
]

const hotelProps: readonly Prop[] = [
  // Perimeter walls with door gap on the south wall.
  wall(0, -HOTEL_D / 2, HOTEL_W, 0.25, hotelWall),
  wall(-3.35, HOTEL_D / 2, 5.3, 0.25, hotelWall),
  wall(3.35, HOTEL_D / 2, 5.3, 0.25, hotelWall),
  wall(-HOTEL_W / 2, 0, 0.25, HOTEL_D, hotelWall),
  wall(HOTEL_W / 2, 0, 0.25, HOTEL_D, hotelWall),
  // Tall spring-lit dining-room windows along the north wall overlooking breakup light on Second.
  { ...on(-2.5, -HOTEL_D / 2 + 0.14, 2.4, 0.06, 0.95, 1.8, '#b6c5d0'), glow: true, roughness: 0.5, light: { color: '#c8d6e0', intensity: 0.45, range: 4.5, offsetY: 0.4 } },
  { ...on(2.5, -HOTEL_D / 2 + 0.14, 2.4, 0.06, 0.95, 1.8, '#b6c5d0'), glow: true, roughness: 0.5, light: { color: '#c8d6e0', intensity: 0.45, range: 4.5, offsetY: 0.4 } },
  // Ashby's corner booth: cream-clothed table and cushioned benches (place settings and brass lamp in hotelDressing).
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z, w: 1.4, d: 0.9 }, h: 0.76, color: linen, roughness: 0.88, solid: true },
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z - 0.95, w: 1.6, d: 0.5 }, h: 0.48, color: boothLeather, roughness: 0.65, solid: true },
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z - 1.2, w: 1.6, d: 0.12 }, h: 1.1, color: '#3e231c', roughness: 0.72, solid: true },
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z + 0.95, w: 1.6, d: 0.5 }, h: 0.48, color: boothLeather, roughness: 0.65, solid: true },
  // Two other dining tables on the west side, clear of the center aisle.
  ...[-1.8, 1.4].flatMap((z): readonly Prop[] => [
    { box: { x: -3.4, z, w: 1.2, d: 1.0 }, h: 0.76, color: linen, roughness: 0.88, solid: true },
    { ...on(-3.4, z - 0.75, 0.42, 0.42, 0, 0.46, '#4a3222'), roughness: 0.75 },
    { ...on(-3.4, z + 0.75, 0.42, 0.42, 0, 0.46, '#4a3222'), roughness: 0.75 },
  ]),
  // Sideboard credenza along the west wall.
  { box: { x: -5.45, z: -0.2, w: 0.65, d: 2.2 }, h: 0.9, color: '#5c412c', roughness: 0.72, texture: WOOD_FLOOR_TEX, tile: [1, 2], solid: true },
  ...hotelDressing,
]

const hotelFigures: readonly Figure[] = [
  { id: 'ashby', cast: 'ashby', at: vec(ASHBY_BOOTH_AT.x, ASHBY_BOOTH_AT.z - 0.85), facing: 0, height: 1.8, activity: 'sit' },
  { id: 'waiter', at: vec(-4.75, -0.2), facing: Math.PI / 2, coat: '#d8d4c8', skin: '#d4a882', hair: '#3a2c22', height: 1.76, activity: 'stand' },
]

export const hotelLunch: Space = {
  id: 'hotelLunch',
  act: 'Act 4: Breakup',
  scenes: HOTEL_LUNCH_SCENES,
  name: 'The Hotel Dining Room',
  interior: true,
  size: { w: HOTEL_W, d: HOTEL_D },
  ground: '#5e4532',
  spawn: HOTEL_SPAWN,
  spawnFacing: HOTEL_SPAWN_FACING,
  props: hotelProps,
  figures: hotelFigures,
  spots: [ASHBY_BOOTH_SPOT, TAKE_OFFER_SPOT, REFUSE_OFFER_SPOT, FAKE_OFFER_SPOT],
}

// --- Fairbanks courthouse steps (testimony) ---

const COURT_W = 22
const COURT_D = 18

export const COURTHOUSE_SPAWN = vec(0, 6.2)
export const COURTHOUSE_SPAWN_FACING = Math.PI
export const COURTHOUSE_LAMP = vec(-7.2, 4.8)
export const COURTHOUSE_LAMP_HEAD = 4.6
export const BARNETTE_AT = vec(0.4, -2.5)
export const COURTHOUSE_STEPS_SPOT: Interactable = { id: 'courthouseSteps', x: BARNETTE_AT.x, z: -1.6, r: 2.3, prompt: 'Meet Barnette on the steps' }
export const TESTIFY_DOORS_SPOT: Interactable = { id: 'testifyDoors', x: 0, z: -4.2, r: 2.2, prompt: 'Walk through the courthouse doors — testify', note: 'testify' }
export const SILENT_WALK_SPOT: Interactable = { id: 'silentWalk', x: -3.2, z: 3.4, r: 2.4, prompt: 'Turn down the sidewalk — say nothing', note: 'silent' }

const GRANITE_TEX = 'textures/courthouse-granite-albedo.webp'

const graniteTex = (p: Prop, tile: readonly [number, number]): Prop => ({ ...p, texture: GRANITE_TEX, tile })

const STEPS = 5
const courthouseSteps: readonly Prop[] = Array.from({ length: STEPS }, (_, i): Prop => ({
  box: { x: 0, z: 1.5 - i * 0.9, w: 7.2, d: 0.9 },
  h: 0.18 * (i + 1),
  color: '#ccc7bc',
  roughness: 0.82,
  texture: GRANITE_TEX,
  tile: [3, 1],
  deck: true,
}))

const FACADE = -5.0 // the courthouse's south face
const LANDING = 0.9
const COLUMN_XS = [-4.5, -1.8, 1.8, 4.5] as const
const COLUMN_Z = -3.6
const COLUMN_H = 6.2
const FLUTES = 12
const RAIL_XS = [-3.7, 3.7] as const

// A granite column's base and capital, and the fillets that stand between its flutes.
const column = (x: number): readonly Prop[] => [
  piece(matte.granite, x, COLUMN_Z, 0.8, 0.8, LANDING, 0.14),
  piece(matte.granite, x, COLUMN_Z, 0.7, 0.7, LANDING + 0.14, 0.12, 'cylinder'),
  ...Array.from({ length: FLUTES }, (_, i) => (i * 2 * Math.PI) / FLUTES).map((a) =>
    trim(matte.granite, x + Math.cos(a) * 0.27, COLUMN_Z + Math.sin(a) * 0.27, 0.075, 0.075, LANDING + 0.26, COLUMN_H - 0.56, 'cylinder'),
  ),
  piece(matte.granite, x, COLUMN_Z, 0.7, 0.7, LANDING + COLUMN_H - 0.3, 0.14, 'cylinder'),
  piece(matte.granite, x, COLUMN_Z, 0.84, 0.84, LANDING + COLUMN_H - 0.16, 0.16),
]

// One leaf of the doors: a glazed upper panel, a carved lower one, brass stiles, kick plate and pull.
const leaf = (s: 1 | -1): readonly Prop[] => {
  const x = s * 0.54
  const z = FACADE + 0.14
  return [
    trim(sheen.oakVarnish, x, z, 1.02, 0.06, LANDING, 2.75),
    trim(sheen.glass, x, z + 0.04, 0.6, 0.03, LANDING + 1.35, 1.1),
    trim(matte.wainscot, x, z + 0.04, 0.6, 0.04, LANDING + 0.45, 0.65),
    metal(trim(sheen.brass, x, z + 0.04, 0.94, 0.03, LANDING + 0.05, 0.26)),
    metal(trim(sheen.brass, x, z + 0.05, 0.7, 0.03, LANDING + 2.45, 0.05)),
    metal(trim(sheen.brass, x, z + 0.05, 0.7, 0.03, LANDING + 1.3, 0.05)),
    ...[-0.33, 0.33].map((dx) => metal(trim(sheen.brass, x + dx, z + 0.05, 0.05, 0.03, LANDING + 1.3, 1.2))),
    metal(trim(sheen.brass, s * 0.13, z + 0.08, 0.05, 0.06, LANDING + 0.85, 0.45)),
  ]
}

// The iron-and-brass rail up one side of the steps, on a granite cheek: iron newel posts and intermediate balusters,
// brass newel finials, and continuous sloped brass handrail + iron lower bar matching the 0.18 / 0.90 = 0.2 stair pitch.
const RAIL_SLOPE_DEG = (Math.atan(0.2) * 180) / Math.PI
const RAIL_RUN = 3.72
const RAIL_LEN = Math.hypot(RAIL_RUN, RAIL_RUN * 0.2)

const stepRail = (x: number): readonly Prop[] => [
  ...Array.from({ length: STEPS }, (_, i) => piece(matte.granite, x, 1.35 - i * 0.84, 0.34, 0.84, 0, 0.18 * (i + 1) + 0.1)),
  ...Array.from({ length: STEPS }, (_, i) => metal(piece(matte.iron, x, 1.5 - i * 0.9, 0.05, 0.05, 0.18 * (i + 1), 0.92), 0.5)),
  ...Array.from({ length: STEPS - 1 }, (_, i) => metal(trim(matte.iron, x, 1.05 - i * 0.9, 0.035, 0.035, 0.18 * (i + 1) + 0.09, 0.9), 0.5)),
  metal(piece(sheen.brass, x, 1.5, 0.09, 0.09, 1.12, 0.08, 'cylinder')),
  metal(piece(sheen.brass, x, 1.5 - (STEPS - 1) * 0.9, 0.09, 0.09, 0.18 * STEPS + 0.94, 0.08, 'cylinder')),
  { ...metal(piece(sheen.brass, x, -0.3, 0.065, RAIL_LEN, 1.44, 0.08)), rot: [RAIL_SLOPE_DEG, 0, 0] },
  { ...metal(trim(matte.iron, x, -0.3, 0.035, RAIL_LEN, 0.99, 0.05), 0.5), rot: [RAIL_SLOPE_DEG, 0, 0] },
]

export const courthouseDressing: readonly Prop[] = [
  // Granite water table, granite belts, and tall windows either side of the portico and behind it.
  ...spread(22, 0.95, 7.1).map((y) => trim(matte.mortar, 0, FACADE + 0.005, 18, 0.01, y, 0.03)),
  graniteTex(piece(matte.graniteBlock, 0, FACADE + 0.06, 18, 0.12, 0, LANDING), [6, 1]),
  piece(matte.granite, 0, FACADE + 0.05, 18, 0.1, 4.35, 0.24),
  piece(matte.granite, 0, FACADE + 0.14, 18, 0.28, 7.2, 0.3),
  ...[-7.4, -3.15, 3.15, 7.4].flatMap((x) => [...sash(matte.granite, x, 1.9, 1.3, 1.9, FACADE, 2), ...sash(matte.granite, x, 4.95, 1.3, 1.6, FACADE, 2)]),
  // The doorway: granite jambs, brass threshold and transom bar, carved lintel, warm brass wall lanterns, and oak doors in brass trim.
  ...leaf(-1),
  ...leaf(1),
  metal(trim(sheen.brass, 0, FACADE + 0.2, 0.05, 0.04, LANDING, 2.75)),
  metal(trim(sheen.brass, 0, FACADE + 0.22, 2.16, 0.18, LANDING, 0.02)),
  metal(trim(sheen.brass, 0, FACADE + 0.18, 2.16, 0.05, LANDING + 2.76, 0.05)),
  ...[-1, 1].map((s) => piece(matte.granite, s * 1.24, FACADE + 0.15, 0.32, 0.3, LANDING, 2.85)),
  piece(matte.granite, 0, FACADE + 0.15, 3.0, 0.3, 3.75, 0.36),
  piece(matte.granite, 0, FACADE + 0.17, 3.2, 0.34, 4.11, 0.12),
  ...spread(13, -1.35, 1.35).map((x) => trim(matte.graniteDark, x, FACADE + 0.31, 0.1, 0.04, 3.98, 0.1)),
  ...spread(5, -1.2, 1.2).map((x) => trim(matte.graniteDark, x, FACADE + 0.305, 0.22, 0.03, 3.81, 0.12, 'cylinder')),
  ...[-1.62, 1.62].flatMap((x): readonly Prop[] => [
    metal(piece(sheen.brass, x, FACADE + 0.1, 0.16, 0.2, 2.5, 0.08)),
    {
      ...on(x, FACADE + 0.14, 0.14, 0.14, 2.58, 0.34, '#ffe0b2', 'cylinder'),
      glow: true,
      roughness: 0.45,
      light: { color: '#ffd9a0', intensity: 0.75, range: 4.5, offsetY: 0.12 },
    },
    metal(piece(matte.iron, x, FACADE + 0.14, 0.18, 0.18, 2.92, 0.06), 0.5),
  ]),
  // The portico: fluted columns under architrave, dentils and cornice.
  ...COLUMN_XS.flatMap(column),
  graniteTex(piece(matte.graniteBlock, 0, -4.1, 10.2, 1.8, LANDING + COLUMN_H, 0.45), [4, 1]),
  ...spread(26, -5.1, 5.1).map((x) => trim(matte.graniteDark, x, -3.16, 0.2, 0.08, LANDING + COLUMN_H + 0.45, 0.16)),
  graniteTex(piece(matte.graniteBlock, 0, -4.05, 10.6, 1.95, LANDING + COLUMN_H + 0.61, 0.24), [4, 1]),
  // Steps: worn nosings, damp where the melt runs.
  ...Array.from({ length: STEPS }, (_, i) => trim(matte.graniteDark, 0, 1.94 - i * 0.9, 7.2, 0.05, 0.18 * (i + 1) - 0.04, 0.042)),
  ...([[-2.4, 0, 1.5], [-2.2, 1, 1.2], [2.3, 0, 1.1], [2.5, 2, 1.3], [-2.6, 3, 1.0]] as const).map(([x, i, w]) => trim(sheen.wetGranite, x, 1.5 - i * 0.9, w, 0.82, 0.18 * (i + 1) - 0.015, 0.022, 'cylinder')),
  ...RAIL_XS.flatMap(stepRail),
  // The plaza: granite flags meeting the wet spring concrete sidewalk along the south curb, plus an east sidewalk bench.
  graniteTex(trim(matte.graniteBlock, 0, 4.45, 18, 4.3, 0, 0.022), [6, 2]),
  textured(trim(matte.concreteWet, 0, 7.1, 20, 1.0, 0, 0.026), CONCRETE_TEX, [6, 1]),
  ...woodenBench(6.2, 7.42, 1.5, 0.026, 1),
  ...spread(9, -9, 9).map((x) => trim(matte.darkTrim, x, 4.45, 0.03, 4.3, 0, 0.026)),
  ...[3.35, 4.75, 6.15].map((z) => trim(matte.darkTrim, 0, z, 18, 0.03, 0, 0.026)),
  ...([[-5.2, 2.9, 3.0, 1.0], [4.9, 3.0, 3.4, 1.2], [-3.0, 5.4, 2.6, 0.8], [3.2, 6.6, 4.4, 0.9]] as const).flatMap(([x, z, w, d]) => puddle(x, z, w, d, sheen.wetGranite)),
  ...([[-6.6, 0.9, 3.8, 2.0, 0.3], [6.5, 0.7, 3.9, 2.2, 0.32], [-8.6, -2.6, 3.0, 2.6, 0.33], [8.6, -2.4, 3.0, 2.8, 0.33], [-6.0, 2.3, 1.8, 0.7, 0.1], [5.7, 2.2, 2.0, 0.8, 0.12], [8.3, 4.6, 2.0, 2.4, 0.2], [-9.4, 6.0, 1.8, 1.6, 0.2]] as const).flatMap(([x, z, w, d, h]) =>
    heap([matte.oldSnow, matte.snow, matte.snow], x, z, w, d, 0, h),
  ),
  ...([[-7.5, 4.6, 0.3], [-2.2, 4.0, 0.22], [2.6, 4.4, 0.28], [7.8, 4.2, 0.4]] as const).flatMap(([x, w, h]) => heap([matte.mudbank, matte.oldSnow, matte.snow], x, 8.2, w, 1.15, 0.5, h)),
  // Warm streetlamp globe, bracket, and cap.
  ...streetlampGlobe(COURTHOUSE_LAMP.x, COURTHOUSE_LAMP.z, COURTHOUSE_LAMP_HEAD),
]

const courthouseProps: readonly Prop[] = [
  // The granite masonry courthouse facade, its doors behind the portico.
  { ...wall(0, -6.2, 18, 2.4, '#c4bfb4', 7.5), roughness: 0.82, texture: GRANITE_TEX, tile: [6, 3] },
  // Top landing deck and wide granite steps climbing north.
  { box: { x: 0, z: -3.7, w: 11.6, d: 2.6 }, h: LANDING, color: '#c8c3b8', roughness: 0.82, texture: GRANITE_TEX, tile: [4, 1], deck: true },
  ...courthouseSteps,
  // Classical columns along the portico.
  ...COLUMN_XS.map((x): Prop => ({
    box: { x, z: COLUMN_Z, w: 0.55, d: 0.55 },
    h: COLUMN_H,
    y: LANDING,
    color: '#bbb6ac',
    roughness: 0.82,
    texture: GRANITE_TEX,
    tile: [1, 3],
    solid: true,
    occludes: true,
    shape: 'cylinder',
  })),
  // The handrails flanking the steps stop Wade as one box each; `stepRail` draws their iron and brass.
  ...RAIL_XS.map((x): Prop => ({ box: { x, z: -0.3, w: 0.14, d: 4.2 }, h: 1.3, color: matte.iron.color, solid: true, unseen: true })),
  // Slush banks along the south curb and a streetlamp post on the walk (globe and bracket in courthouseDressing).
  { box: { x: 0, z: 8.2, w: COURT_W, d: 1.2 }, h: 0.5, color: slush, roughness: 0.85, solid: true },
  { box: { x: COURTHOUSE_LAMP.x, z: COURTHOUSE_LAMP.z, w: 0.18, d: 0.18 }, h: COURTHOUSE_LAMP_HEAD, color: '#3b3d3e', roughness: 0.58, metalness: 0.5, solid: true, shape: 'cylinder' },
  ...courthouseDressing,
]

const courthouseFigures: readonly Figure[] = [
  { id: 'barnette', cast: 'barnette', at: BARNETTE_AT, facing: 0, height: 1.82, activity: 'stand' },
]

export const courthouse: Space = {
  id: 'courthouse',
  act: 'Act 4: Breakup',
  scenes: COURTHOUSE_SCENES,
  name: 'Fairbanks Courthouse',
  interior: false,
  size: { w: COURT_W, d: COURT_D },
  ground: '#6a6258',
  spawn: COURTHOUSE_SPAWN,
  spawnFacing: COURTHOUSE_SPAWN_FACING,
  props: courthouseProps,
  figures: courthouseFigures,
  spots: [COURTHOUSE_STEPS_SPOT, TESTIFY_DOORS_SPOT, SILENT_WALK_SPOT],
}

export const act4TownSpaces: Readonly<Record<Act4TownSpace, Space>> = { breakupTown, hotelLunch, courthouse }

export const isAct4TownSpace = (id: string): id is Act4TownSpace => id in act4TownSpaces

// Only the active scene's spot(s) are available in each Act 4 town space. After Decision 6 (hotelLunch) or Decision 7
// (courthouse) finishes its setup cutscene, the untimed diegetic choice spots unlock in the live room.
export const act4TownSpot = (s: State, space: Act4TownSpace, id: string, staged?: string): boolean => {
  const stage = act4TownStage(s)
  if (space === 'breakupTown') {
    return (
      (stage === 'news' && id === NEWS_SPOT.id) ||
      (stage === 'curly' && id === CURLY_VISIT_SPOT.id) ||
      (stage === 'jake' && id === JAKE_VISIT_SPOT.id)
    )
  }
  if (space === 'hotelLunch') {
    if (stage === 'offer' && staged === 'a4_offer_ashby') {
      return id === TAKE_OFFER_SPOT.id || id === REFUSE_OFFER_SPOT.id || id === FAKE_OFFER_SPOT.id
    }
    return (stage === 'offer' || stage === 'wire') && id === ASHBY_BOOTH_SPOT.id
  }
  if (stage === 'testify' && (staged === 'a4_testify_clean' || staged === 'a4_testify_paid')) {
    return id === TESTIFY_DOORS_SPOT.id || id === SILENT_WALK_SPOT.id
  }
  return stage === 'testify' && id === COURTHOUSE_STEPS_SPOT.id
}

// Stepping back is offered on town/lunch beats, never on the final courthouse testimony decision.
export const act4TownBack = (s: State): string | undefined => (act4TownStage(s) === 'testify' ? undefined : 'Step back.')
