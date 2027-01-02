import type { CacheSpot, State } from '../../text-game/src/types.ts'
import { cacheIsAt } from '../../text-game/src/logic.ts'
import { digLabels } from '../../text-game/src/scenes/act3.ts'
import { clock, menu } from '../../text-game/src/story.ts'
import { N } from '../../text-game/src/names.ts'
import { CACHE, CRATES, MARKER, STOVE, STOVE_AT, TENT, campProps } from './camp.ts'
import type { Surface } from './campGround.ts'
import { CREEK_FAR, CREEK_NEAR, groundY, surfaceAt } from './campGround.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { JAKE_HEIGHT } from './bushStrip.ts'
import { bushSkiPlane, placeProps } from './heroVehicles.ts'
import type { Exposure, Failure, Run } from './survival.ts'
import { begin, expose, failure, handTime, lightLeft, reach, retry } from './survival.ts'
import type { Box, Interactable, Vec } from './world.ts'
import { angleTo, vec } from './world.ts'
import { HANDS_IN_PARKA, aidSeconds, canTend, cured } from './lucyAid.ts'
import type { Pov } from '../../text-game/src/story.ts'
import type { Footing, Ground } from './lucyFooting.ts'
import { footing, sureFooted } from './lucyFooting.ts'

// Lucy's dig at Owen's survey camp (docs/acts/act3-missions.md, section 1; #139): 12 December, thirty-eight below. The
// space is the prologue's camp (camp.ts), the same ground and the same three places Owen could hide his notes, with the
// winter laid over it as data: snow on the bar, the creek frozen, the tent slashed, the crates emptied and the stove
// kicked over, and Jake's plane on the ice with its engine warm.
//
// Nothing here decides where the notes are. The first dig sends the spot as a3_camp's note and the story answers
// (a3_found or a3_wrong_spot); after a wrong one the story asks only for the dig in the right place, and which place
// that is the engine reads from the story's own gate, cacheIsAt over owenCache. Further wrong digs cost light and
// fingers, never story (Rule 4). The light and the cold are survival.ts's: a run with two checkpoints, stepping off
// the plane and the first spot dug.

// --- The camp in winter ----------------------------------------------------------------------------------------------

// Jake's plane on the creek ice below the camp, nosed upstream, and Jake by its door on the bar.
export const PLANE = vec(-8.6, (CREEK_NEAR + CREEK_FAR) / 2)
export const JAKE_AT = vec(-7.6, CREEK_NEAR - 0.7)
// Lucy steps off the plane onto the bar beside him, facing the slashed cook tent.
export const SPAWN = vec(-7.0, CREEK_NEAR - 2.8)
export const SPAWN_FACING = angleTo(SPAWN, vec(TENT.x, TENT.z))

// The ground's winter, which the camp's own view paints over the bar's terrain (campView.ts): snow over the gravel and
// the tussocks, the creek frozen bank to bank, and the summer's fireweed and mosquitoes gone.
export type Season = Readonly<{ snow: string; ice: string }>
export const SEASON: Season = { snow: '#dfe3e6', ice: '#b4c4cc' }

const drift = '#cfd6dc'
const snowCap = '#e4e9ed'
const canvas = '#a39a80'
const canvasShade = '#8f876f'
const plankTone = '#7c654b'
const timberTone = '#5f4b38'
const ironTone = '#423f3c'
const spruceNeedle = '#263829'

const TEX_CANVAS = 'textures/help-tent-canvas-albedo.webp'
const TEX_FLOOR = 'textures/wood-floor-albedo.webp'
const TEX_PLANK = 'textures/plank-siding-albedo.webp'
const TEX_TIMBER = 'textures/log-cabin-timber-albedo.webp'
const TEX_METAL = 'textures/corrugated-hangar-metal-albedo.webp'

// The drifts in the lee of the tent and the crates: drawn below, and waded (groundAt).
export const DRIFTS: readonly Box[] = [
  { x: TENT.x - TENT.w / 2 - 0.4, z: TENT.z, w: 0.8, d: TENT.d + 0.6 },
  { x: TENT.x + TENT.w / 2 + 0.3, z: TENT.z - 0.6, w: 0.6, d: 2.0 },
]

// Jake's plane idling on the frozen creek: cowling exhaust drawn as a rising vapor plume in render.ts.
export const PLANE_EXHAUST = {
  at: [PLANE.x + 0.4, 0.85, PLANE.z - 3.0] as const,
  drift: [0.35, 1.55, 0.55] as const,
  scale: 1.15,
} as const

const tentGround = groundY(TENT.x, TENT.z)
const tentSlopeDeg = (Math.atan2(TENT.ridge - TENT.wall, TENT.w / 2) * 180) / Math.PI
const tentRoofHalf = Math.hypot(TENT.w / 2, TENT.ridge - TENT.wall) + 0.16

// Perimeter snow-capped spruce surround framing the winter camp edges, clear of all walk corridors and Act 3 sightlines.
const WINTER_SPRUCE: readonly (readonly [number, number, number])[] = [
  [-12.2, -9.2, 6.2],
  [-8.6, -10.4, 5.8],
  [-4.4, -10.8, 6.4],
  [5.8, -10.4, 6.0],
  [10.2, -9.6, 6.5],
  [12.8, -4.6, 5.6],
  [12.6, 0.2, 5.2],
  [-12.6, -3.2, 5.8],
]

const snowSpruce = ([x, z, h]: readonly [number, number, number]): readonly Prop[] => {
  const gy = groundY(x, z)
  const w = h * 0.34
  return [
    { box: { x, z, w: 0.26, d: 0.26 }, h: 1.1, y: gy, color: timberTone, texture: TEX_TIMBER, roughness: 0.88, shape: 'cylinder' },
    { box: { x, z, w, d: w }, h: h - 0.9, y: gy + 0.85, color: spruceNeedle, roughness: 0.88, shape: 'cone' },
    { box: { x, z, w: w * 0.72, d: w * 0.72 }, h: (h - 0.9) * 0.56, y: gy + 0.85 + (h - 0.9) * 0.46, color: snowCap, roughness: 0.92, shape: 'cone', flat: true },
  ]
}

// Wooden survey tripod near the north-east rise, clear of MARKER and WAYS.marker.
const TRIPOD_AT = vec(4.2, -7.8)
const tripodGround = groundY(TRIPOD_AT.x, TRIPOD_AT.z)
const surveyTripod: readonly Prop[] = [
  { box: { x: TRIPOD_AT.x - 0.22, z: TRIPOD_AT.z + 0.14, w: 0.05, d: 0.05 }, h: 1.28, y: tripodGround, color: timberTone, texture: TEX_TIMBER, roughness: 0.86, rot: [-12, 0, -14] },
  { box: { x: TRIPOD_AT.x + 0.22, z: TRIPOD_AT.z + 0.14, w: 0.05, d: 0.05 }, h: 1.28, y: tripodGround, color: timberTone, texture: TEX_TIMBER, roughness: 0.86, rot: [-12, 0, 14] },
  { box: { x: TRIPOD_AT.x, z: TRIPOD_AT.z - 0.24, w: 0.05, d: 0.05 }, h: 1.28, y: tripodGround, color: timberTone, texture: TEX_TIMBER, roughness: 0.86, rot: [15, 0, 0] },
  { box: { x: TRIPOD_AT.x, z: TRIPOD_AT.z, w: 0.24, d: 0.24 }, h: 0.1, y: tripodGround + 1.22, color: '#a89254', roughness: 0.44, metalness: 0.5, shape: 'cylinder' },
  { box: { x: TRIPOD_AT.x, z: TRIPOD_AT.z, w: 0.12, d: 0.34 }, h: 0.12, y: tripodGround + 1.32, color: '#464440', roughness: 0.46, metalness: 0.45 },
]

// Flagged wooden survey stakes along the camp apron edge.
const SURVEY_STAKES: readonly Vec[] = [vec(4.8, -6.2), vec(9.8, -4.4), vec(-1.8, -7.2)]
const surveyStakes: readonly Prop[] = SURVEY_STAKES.flatMap((p): readonly Prop[] => {
  const gy = groundY(p.x, p.z)
  return [
    { box: { x: p.x, z: p.z, w: 0.05, d: 0.04 }, h: 0.92, y: gy, color: timberTone, texture: TEX_TIMBER, roughness: 0.86 },
    { box: { x: p.x + 0.04, z: p.z, w: 0.03, d: 0.14 }, h: 0.16, y: gy + 0.72, color: '#a63e34', roughness: 0.82 },
  ]
})

// Supply table north-east of the tent, clear of CRATES and walk paths.
const TABLE_AT = vec(TENT.x + TENT.w / 2 + 1.1, TENT.z - 1.55)
const tableGround = groundY(TABLE_AT.x, TABLE_AT.z)
const supplyTable: readonly Prop[] = [
  { box: { x: TABLE_AT.x, z: TABLE_AT.z, w: 1.25, d: 0.7 }, h: 0.07, y: tableGround + 0.74, color: plankTone, texture: TEX_PLANK, tile: [2, 1], roughness: 0.82 },
  ...[[-0.54, -0.27], [0.54, -0.27], [-0.54, 0.27], [0.54, 0.27]].map(([dx, dz]): Prop => ({
    box: { x: TABLE_AT.x + dx!, z: TABLE_AT.z + dz!, w: 0.08, d: 0.08 },
    h: 0.74,
    y: tableGround,
    color: timberTone,
    texture: TEX_TIMBER,
    roughness: 0.88,
  })),
  // Supply crate resting on the table.
  { box: { x: TABLE_AT.x + 0.24, z: TABLE_AT.z - 0.04, w: 0.44, d: 0.34 }, h: 0.28, y: tableGround + 0.81, color: '#846b4e', texture: TEX_PLANK, roughness: 0.84 },
]

// Stacked cordwood firewood and corner camp posts.
const firewoodAndPosts: readonly Prop[] = [
  // Split firewood stack west of the tent, clear of DRIFTS[0] and HUB paths.
  { box: { x: 2.9, z: -1.65, w: 0.62, d: 1.15 }, h: 0.34, y: groundY(2.9, -1.65), color: timberTone, texture: TEX_TIMBER, tile: [2, 1], roughness: 0.88 },
  { box: { x: 2.9, z: -1.65, w: 0.5, d: 1.05 }, h: 0.24, y: groundY(2.9, -1.65) + 0.34, color: '#6b553f', texture: TEX_TIMBER, tile: [2, 1], roughness: 0.88 },
  { box: { x: 2.9, z: -1.65, w: 0.54, d: 1.08 }, h: 0.05, y: groundY(2.9, -1.65) + 0.58, color: snowCap, roughness: 0.92, flat: true },
  // Four corner camp guy-posts around the tent.
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]): Prop => {
    const px = TENT.x + sx! * (TENT.w / 2 + 0.65)
    const pz = TENT.z + sz! * (TENT.d / 2 - 0.25)
    return {
      box: { x: px, z: pz, w: 0.1, d: 0.1 },
      h: 0.72,
      y: groundY(px, pz),
      color: timberTone,
      texture: TEX_TIMBER,
      roughness: 0.88,
      shape: 'cylinder',
    }
  }),
]

// Wall tent PBR canvas shell, ridge pole, floorboard, and corner lantern post with warm practical light.
// No upright stovepipe through the roof: the kicked-over stove and detached pipe lie out in the snow below.
const lanternPostX = TENT.x - TENT.w / 2 - 0.34
const lanternPostZ = TENT.z + TENT.d / 2 + 0.2
const lanternGround = groundY(lanternPostX, lanternPostZ)
const lanternX = lanternPostX + 0.16

const tentPbrDressing: readonly Prop[] = [
  // Canvas roof slopes (proud of campView roof to avoid coplanar overlap).
  {
    box: { x: TENT.x - TENT.w / 4 - 0.02, z: TENT.z, w: tentRoofHalf, d: TENT.d + 0.34 },
    h: 0.05,
    y: tentGround + (TENT.wall + TENT.ridge) / 2 + 0.04,
    color: canvasShade,
    texture: TEX_CANVAS,
    tile: [2, 2],
    roughness: 0.88,
    rot: [0, 0, tentSlopeDeg],
  },
  {
    box: { x: TENT.x + TENT.w / 4 + 0.02, z: TENT.z, w: tentRoofHalf, d: TENT.d + 0.34 },
    h: 0.05,
    y: tentGround + (TENT.wall + TENT.ridge) / 2 + 0.04,
    color: canvas,
    texture: TEX_CANVAS,
    tile: [2, 2],
    roughness: 0.88,
    rot: [0, 0, -tentSlopeDeg],
  },
  // Canvas side walls (offset 0.04 m outside campView walls).
  { box: { x: TENT.x - TENT.w / 2 - 0.04, z: TENT.z, w: 0.04, d: TENT.d }, h: TENT.wall, y: tentGround, color: canvasShade, texture: TEX_CANVAS, tile: [2, 1], roughness: 0.88 },
  { box: { x: TENT.x + TENT.w / 2 + 0.04, z: TENT.z, w: 0.04, d: TENT.d }, h: TENT.wall, y: tentGround, color: canvas, texture: TEX_CANVAS, tile: [2, 1], roughness: 0.88 },
  { box: { x: TENT.x, z: TENT.z - TENT.d / 2 - 0.04, w: TENT.w, d: 0.04 }, h: TENT.wall, y: tentGround, color: canvasShade, texture: TEX_CANVAS, tile: [2, 1], roughness: 0.88 },
  // Timber ridge pole extending past both gables.
  { box: { x: TENT.x, z: TENT.z, w: 0.1, d: TENT.d + 0.72 }, h: 0.1, y: tentGround + TENT.ridge + 0.06, color: timberTone, texture: TEX_TIMBER, roughness: 0.86 },
  // Tent entry wood floorboard apron (flat overlay >= 0.01 m above campView floor planks).
  { box: { x: TENT.x, z: TENT.z + TENT.d / 2 - 0.36, w: 1.5, d: 0.65 }, h: 0.02, y: tentGround + 0.055, color: plankTone, texture: TEX_FLOOR, tile: [2, 1], roughness: 0.82, flat: true },
  // Grounded wooden corner post, horizontal bracket arm, iron hanger bail, and camp kerosene lantern with PropLight.
  { box: { x: lanternPostX, z: lanternPostZ, w: 0.1, d: 0.1 }, h: 1.48, y: lanternGround, color: timberTone, texture: TEX_TIMBER, roughness: 0.88, shape: 'cylinder' },
  { box: { x: lanternPostX + 0.1, z: lanternPostZ, w: 0.24, d: 0.06 }, h: 0.06, y: lanternGround + 1.32, color: timberTone, texture: TEX_TIMBER, roughness: 0.86 },
  { box: { x: lanternX, z: lanternPostZ, w: 0.025, d: 0.025 }, h: 0.06, y: lanternGround + 1.28, color: ironTone, texture: TEX_METAL, roughness: 0.54, metalness: 0.45, shape: 'cylinder' },
  {
    box: { x: lanternX, z: lanternPostZ, w: 0.16, d: 0.16 },
    h: 0.26,
    y: lanternGround + 1.02,
    color: '#ffbe74',
    glow: true,
    roughness: 0.42,
    shape: 'cylinder',
    light: { color: '#ffb868', intensity: 1.8, range: 6.5, offsetY: 0.12 },
  },
]

// The winter over the camp, on top of the prologue's props. The kicked-over stove and the plane on the ice stop Lucy;
// the rest is cover.
export const winter: readonly Prop[] = [
  // Drifts in the lee of the tent and the crates.
  { box: DRIFTS[0]!, h: 0.35, color: drift, roughness: 0.92 },
  { box: DRIFTS[1]!, h: 0.25, color: drift, roughness: 0.92 },
  // Wall tent PBR canvas shell, ridge pole, floorboard, and post-mounted lantern light.
  ...tentPbrDressing,
  // The tent slashed: its south wall hangs open in two flaps either side of the door.
  { box: { x: TENT.x - 1.1, z: TENT.z + TENT.d / 2 + 0.2, w: 1.0, d: 0.06 }, h: 0.9, color: canvas, texture: TEX_CANVAS, roughness: 0.88 },
  { box: { x: TENT.x + 1.2, z: TENT.z + TENT.d / 2 + 0.25, w: 0.9, d: 0.06 }, h: 0.7, color: canvas, texture: TEX_CANVAS, roughness: 0.88 },
  // The cast-iron camp stove kicked over out of the door onto its side, its pipe in the snow, with lingering ember glow.
  {
    box: { x: STOVE_AT.x + 1.9, z: STOVE_AT.z + 1.8, w: 0.75, d: 0.5 },
    h: 0.45,
    color: ironTone,
    texture: TEX_METAL,
    roughness: 0.56,
    metalness: 0.45,
    solid: true,
    light: { color: '#ff9648', intensity: 1.1, range: 4.5, offsetY: 0.28 },
  },
  { box: { x: STOVE_AT.x + 2.6, z: STOVE_AT.z + 2.2, w: 1.4, d: 0.14 }, h: 0.14, color: '#3a3836', texture: TEX_METAL, roughness: 0.54, metalness: 0.45 },
  // Supply table, firewood stack, camp posts, wooden survey tripod, and survey stakes.
  ...supplyTable,
  ...firewoodAndPosts,
  ...surveyTripod,
  ...surveyStakes,
  // The crates emptied: plank crates and tossed lids on the snow.
  ...CRATES.flatMap((c, i): readonly Prop[] => [
    { box: { x: c.at.x, z: c.at.z, w: 0.64, d: 0.48 }, h: 0.44, y: groundY(c.at.x, c.at.z) + 0.01, color: plankTone, texture: TEX_PLANK, roughness: 0.84 },
    { box: { x: c.at.x - 0.7, z: c.at.z + 0.3 * (i - 1), w: 0.6, d: 0.04 }, h: 0.02, y: groundY(c.at.x - 0.7, c.at.z + 0.3 * (i - 1)) + 0.02, color: '#7a6248', texture: TEX_PLANK, roughness: 0.84, flat: true },
  ]),
  { box: { x: 7.3, z: -0.7, w: 0.5, d: 0.35 }, h: 0.05, y: 0.02, color: '#c9c0a8', texture: TEX_CANVAS, roughness: 0.88, flat: true },
  { box: { x: 7.9, z: -0.3, w: 0.3, d: 0.4 }, h: 0.05, y: 0.02, color: '#8a7c5a', texture: TEX_PLANK, roughness: 0.84, flat: true },
  // Snow-capped perimeter spruce surround.
  ...WINTER_SPRUCE.flatMap(snowSpruce),
  // Jake's plane on the ice: on winter skis, high braced wing; cowling exhaust is drawn as a rising vapor plume in
  // render.ts (PLANE_EXHAUST).
  ...placeProps(
    bushSkiPlane({
      cabinFloor: 0.45,
      wingSpan: 10.4,
      wingZ: 0.6,
      wingY: 1.75,
      fuselageSolid: { w: 1.0, d: 6.4, h: 1.1, y: 0.45 },
      skiY: -0.1,
      skiTrackHalf: 0.7,
      skiZ: 0.4,
    }),
    PLANE,
    'north',
  ),
]

// The prologue's camp without its summer things that the winter replaces: Curly's floatplane on the bar.
export const winterCamp: readonly Prop[] = [...campProps.filter((p) => p.while !== 'parked'), ...winter]

// Seconds of survival clock a dig takes with good hands, mitts off on the shovel or the axe in frozen ground: ten game minutes.
export const DIG_TIME = 30
// Real-time seconds held to finish a dig (warm hands; white hands double it) while the survival clock advances the full DIG_TIME.
export const DIG_HOLD = 6
// Reading Owen's second letter, mitts off: five game minutes (READ_HOLD real seconds).
export const READ_TIME = 15
export const READ_HOLD = 3
// Warming white fingers inside her parka: one minute of survival clock (HANDS_IN_PARKA) in WARM_HOLD real seconds.
export const WARM_HOLD = 4
// The reread after a wrong dig (a3_wrong_spot): twenty minutes of light for the line, mitts off.
export const REREAD = 60

// The three places, held to dig. None carries a note: the note is the story's to pick (dug, below).
export const DIG_SPOTS: readonly Interactable[] = [
  { id: 'stove', x: STOVE.x, z: STOVE.z, r: 1.1, prompt: 'Pry up the floorboards behind the stove', hold: DIG_HOLD },
  { id: 'cache', x: CACHE.x, z: CACHE.z, r: 1.1, prompt: 'Climb up to the meat cache', hold: DIG_HOLD },
  { id: 'marker', x: MARKER.x, z: MARKER.z, r: 1.1, prompt: 'Dig at the survey marker', hold: DIG_HOLD },
]

// The ways across the camp clear of the spruce and the tent: from the plane up the bar to the fire ring, and from there
// to each place. The camp's scripted digger (digBot.ts) walks them.
export const HUB = vec(0.5, 4.0)
export const WAYS: Readonly<Record<CacheSpot, readonly Vec[]>> = {
  stove: [vec(STOVE.x, STOVE.z + 0.6)],
  cache: [vec(CACHE.x, CACHE.z - 0.3)],
  marker: [vec(1.0, -4.2), vec(MARKER.x, MARKER.z + 0.3)],
}

export const JAKE = 'jake'
export const JAKE_SPOT: Interactable = { id: JAKE, x: JAKE_AT.x, z: JAKE_AT.z, r: 1.8, prompt: `Back to ${N.jake.split(' ')[0]}` }

// Jake by his plane on the ice (bushStrip.ts).
export const figures: readonly Figure[] = [
  { id: JAKE, cast: 'jake', at: JAKE_AT, facing: -Math.PI / 2, height: JAKE_HEIGHT, activity: 'stand' },
]

// The space without its id, which levels.ts gives it, as it does the ski search's slope (skiing.ts).
export const owensCamp: Omit<Space, 'id'> = {
  act: 'Act 3: Deep Winter',
  place: 'surveyCamp',
  name: "Owen's camp in winter",
  interior: false,
  size: { w: 28, d: 24 },
  ground: '#d6dadc',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props: winterCamp,
  figures,
  spots: [...DIG_SPOTS, JAKE_SPOT],
}

// --- The snow underfoot ---------------------------------------------------------------------------------------------

// The bar's summer ground under the winter (campGround.ts surfaceAt): the gravel under wind crust, the tussocks and the
// willow under rough snow, the creek under ice.
const WINTER: Readonly<Record<Surface, Ground>> = { gravel: 'crust', tussock: 'rough', willow: 'rough', water: 'ice' }

// Assumed: a rise of more than one in eight is a slope a stranger slips on: the flanks of the marker's rise and the
// bank down to the creek ice.
export const GRADE = 1 / 8
const H = 0.25
const grade = (p: Vec): number =>
  Math.hypot(groundY(p.x + H, p.z) - groundY(p.x - H, p.z), groundY(p.x, p.z + H) - groundY(p.x, p.z - H)) / (2 * H)

const inBox = (p: Vec, b: Box): boolean => Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.z - b.z) <= b.d / 2

// The ground under a point of the camp in winter.
export const groundAt = (p: Vec): Ground => (DRIFTS.some((b) => inBox(p, b)) ? 'drift' : grade(p) > GRADE ? 'slope' : WINTER[surfaceAt(p)])

// How whoever the story's pov is moves at a point of the camp (lucyFooting.ts): Lucy keeps her footing.
export const campFooting = (who: Pov, p: Vec): Footing => footing(sureFooted(who), groundAt(p))

// --- The dig ---------------------------------------------------------------------------------------------------------

const isSpot = (id: string): id is CacheSpot => DIG_SPOTS.some((d) => d.id === id)

// What the run carries to its checkpoints: where Lucy stands, the spots she has dug, and any partial dig progress (0..1).
export type Carried = Readonly<{ at: Vec; facing: number; dug: readonly CacheSpot[]; progress?: Readonly<Partial<Record<CacheSpot, number>>> }>

export type Dig = Run<Carried>

export const isDigSpot = (id: string): id is CacheSpot => isSpot(id)

export const spotProgress = (d: Dig, spot: CacheSpot): number => d.carried.progress?.[spot] ?? 0

export const saveProgress = (d: Dig, spot: CacheSpot, fraction: number): Dig => {
  const clamped = Math.max(0, Math.min(1, fraction))
  const next: Partial<Record<CacheSpot, number>> = { ...d.carried.progress }
  if (clamped > 0) next[spot] = clamped
  else delete next[spot]
  const hasAny = Object.keys(next).length > 0
  return { ...d, carried: hasAny ? { ...d.carried, progress: next } : { at: d.carried.at, facing: d.carried.facing, dug: d.carried.dug } }
}

// The notes the story's menu offers here. The dig plays while it offers a place to dig (the first dig's three) or the dig
// in the right place; once it offers the way home the bundle is found and Jake is waiting.
const offered = (s: State): readonly string[] => menu(s).options.map((o) => o.note)
const FIRST: readonly string[] = ['stove', 'cache', 'marker']
export const DIG_NOTE = 'dig'
export const HOME_NOTE = 'home'
const firstDig = (s: State): boolean => offered(s).some((n) => FIRST.includes(n))
export const digging = (s: State): boolean => firstDig(s) || offered(s).includes(DIG_NOTE)
export const found = (s: State): boolean => offered(s).includes(HOME_NOTE)

// Stepping off the plane: the first checkpoint, the clock the scene's.
export const arrival = (s: State): Dig => begin<Carried>({ at: SPAWN, facing: SPAWN_FACING, dug: [] }, clock(s)!)

// Which spots are open: the three places until the bundle is found, less the ones already dug; then only Jake.
export const campSpot = (s: State, d: Dig | undefined, id: string): boolean =>
  id === JAKE ? found(s) : digging(s) && isSpot(id) && !(d?.carried.dug.includes(id) ?? false)

// A dig takes twice as long with white hands (survival.ts, handTime): DIG_TIME in survival seconds, DIG_HOLD in real seconds.
export const digTime = (d: Dig): number => handTime(d.body, DIG_TIME)
export const digHoldTime = (d: Dig): number => handTime(d.body, DIG_HOLD)

// How many survival seconds pass per real second while holding a winter camp action, keeping in-world clock & cold cost intact.
export const workRate = (id: string | undefined): number => {
  if (!id) return 1
  if (id === WARM_HANDS) return HANDS_IN_PARKA / WARM_HOLD
  if (id === 'letter') return READ_TIME / READ_HOLD
  if (isSpot(id)) return DIG_TIME / DIG_HOLD
  return 1
}

// The world on Lucy this moment: the open bar at thirty-eight below, standing still or not, mitts off while she digs or
// reads.
export const exposure = (moving: boolean, mittsOff: boolean): Exposure => ({ open: true, wind: false, still: !moving, mittsOff, wet: false })

// One moment of the dig. Freezing too long or the light gone fades back to the last checkpoint (Rule 4: the story never
// hears of it).
export const step = (d: Dig, e: Exposure, dt: number): Readonly<{ dig: Dig; failed?: Failure }> => {
  const moved: Dig = { ...d, body: expose(d.body, e, dt), played: d.played + dt }
  const f = failure(moved)
  return f ? { dig: retry(moved), failed: f } : { dig: moved }
}

// How much of the daylight the dig began with is spent, from 0 stepping off the plane to 1 when the light is gone
// (survival.ts, lightOf): the sky darkens by it (lighting.ts, dusk), and it is the only clock Lucy has. In DUSK_STEPS
// steps, each too small to see, so the sky is repainted every few seconds and not every frame.
export const DUSK_STEPS = 96

// The light a dig starts with, kept for the start it was last asked for: finding it walks the day a minute at a time.
const day: { start?: Dig['start']; left: number } = { left: 0 }
const lightFrom = (start: Dig['start']): number => {
  if (day.start !== start) Object.assign(day, { start, left: lightLeft(start) })
  return day.left
}

export const lightSpent = (d: Dig): number => {
  const left = lightFrom(d.start)
  return left <= 0 ? 1 : Math.round(Math.min(1, d.played / left) * DUSK_STEPS) / DUSK_STEPS
}

// A spot dug to the bottom. At a3_camp the spot is the scene's note, whatever it holds, and the dig reaches its second
// checkpoint. At a3_wrong_spot the right place sends the scene's `dig`; a wrong one sends nothing and is only dug.
export type Dug = Readonly<{ send?: string; dig: Dig }>

export const dug = (s: State, d: Dig, spot: CacheSpot, at: Vec, facing: number): Dug => {
  const rest: Partial<Record<CacheSpot, number>> = { ...d.carried.progress }
  delete rest[spot]
  const hasAny = Object.keys(rest).length > 0
  const carried: Carried = { at, facing, dug: [...d.carried.dug, spot], ...(hasAny ? { progress: rest } : {}) }
  if (firstDig(s)) return { send: spot, dig: reach(d, carried) }
  if (cacheIsAt(s, spot)) return { send: DIG_NOTE, dig: { ...d, carried } }
  return { dig: { ...d, carried } }
}

// The reread after a wrong first dig: twenty minutes of light, bare-handed, for the line.
export const reread = (d: Dig): Dig => ({ ...d, body: expose(d.body, exposure(false, true), REREAD), played: d.played + REREAD })

// The read of Owen's second letter, mitts off: the one line in it about where he put things, for the spot he chose.
export const LETTER_TITLE = `${N.owenShort}'s second letter`
export const letterLine = (s: State): string => (s.owenCache ? digLabels[s.owenCache] : '')

// Her white fingers warmed inside her parka against her skin (lucyAid.ts): no fire at the camp, so it costs a minute
// of light standing still, mitts not off. Held, with nothing in front of her, in place of reading the letter.
export const WARM_HANDS = 'warmHands'
export const WARM_PROMPT = 'Warm your hands inside your parka'

export const canWarm = (d: Dig): boolean => canTend(d.body, 'hands')
export const warmTime = (d: Dig): number => aidSeconds(d.body, 'hands', false)
export const warmHoldTime = (): number => WARM_HOLD
export const warmed = (d: Dig): Dig => ({ ...d, body: cured(d.body, 'hands') })

// What the fade says before the checkpoint.
export const FAILED: Readonly<Record<Failure, string>> = {
  dark: 'The light is gone.',
  froze: 'Too cold to go on.',
}

