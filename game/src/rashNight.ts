import type { Place, SceneId, State } from '../../text-game/src/types.ts'
import { N } from '../../text-game/src/names.ts'
import { endOf, missions } from '../../text-game/src/missions.ts'
import { initialState } from '../../text-game/src/state.ts'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import { offers, place } from '../../text-game/src/story.ts'
import { placeVehicle, sedan1967 } from './vehicles.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Box, Interactable, Vec } from './world.ts'
import { blocked, distance, sees, vec } from './world.ts'
import type { Rect } from './downtown.ts'
import { CENTER, SIZE, pieces as town } from './downtown.ts'
import { standing } from './freezeup.ts'
import { streetSigns } from './streetSigns.ts'
import { DORM, FLOOR, WADES_ROOM, eielson, pieces as base } from './eielson.ts'
import type { Interaction } from './oneHand.ts'

// Two of the rash plans (docs/acts/act3-missions.md, section 5; #226), each playable up to where Lucy stops Wade.
//
// Staying out of it (a3_rash_none): Wade's bunk, the CQ runner at his door at midnight, and the walk out past the gate
// to the car. Lucy can't get onto the base (docs/base-map.md), so the walk is Wade's, and the car takes him only once
// he has heard who is calling.
//
// The safe (a3_rash_safe): a night shift in the munitions bunker, where he lifts a demolition kit; the charge built on
// his bunk, one-handed; Tolliver's office looked over from the street; then down Cushman with it in a lunchbox, out of
// the headlights. Nothing here places the charge: the office's doors have no spot, and Lucy steps out of the dark at a
// line round each of them, when he has been out long enough, or when he turns back past where he started, because she is
// behind him. The scene's note goes only then. A patrol car's lights on him are a retry (Rule 4 in docs/story-api.md).
//
// Pure data and rules; prologue.ts plays them, rashBot.ts is their scripted player, render.ts draws them.

export type Phase = 'bunk' | 'knock' | 'called' | 'kit' | 'build' | 'case' | 'walk' | 'stopped'

export type Pose = Readonly<{ at: Vec; facing: number }>

export type Rash = Readonly<{
  phase: Phase
  // Seconds into the phase: the patrol car runs by it on the walk.
  t: number
  // Steps of the charge done, and which looks at the office Wade has had.
  made: number
  cased: readonly string[]
  // How much of Wade the patrol car has seen, and seconds since it stopped him.
  aware: number
  caught?: number
  // Where Lucy stands once she has stepped out of the dark.
  lucy?: Pose
}>

const phase = (p: Phase): Rash => ({ phase: p, t: 0, made: 0, cased: [], aware: 0 })

// The scenes each plan plays, read off the story: the safe's where its mission note lands, at Tolliver's office, and the
// one before it there; staying out of it, the one in the barracks that offers the car.
const LET_HER_IN = 'letHerIn'
const rashPlan = missions.find((m) => m.id === 'theRashPlan')!
const scenesAt = (p: Place | undefined): readonly SceneId[] => sceneIds.filter((scene) => place({ ...initialState, scene }) === p)
export const MET_SCENE: SceneId = endOf(rashPlan, rashPlan.endings.find((e) => e.note === 'safe')!)
export const SAFE_SCENES: readonly SceneId[] = scenesAt(place({ ...initialState, scene: MET_SCENE })).filter((id) => id !== MET_SCENE)
export const NONE_SCENES: readonly SceneId[] = scenesAt('eielsonBarracks').filter((scene) => offers({ ...initialState, scene }, LET_HER_IN))

const EAST = Math.PI / 2
const WEST = -Math.PI / 2
const NORTH = Math.PI
const SOUTH = 0

const rect = (r: Rect): Box => ({ x: (r[0] + r[1]) / 2, z: (r[2] + r[3]) / 2, w: r[1] - r[0], d: r[3] - r[2] })

// --- The munitions bunker ---

const IGLOO_W = 8
const IGLOO_D = 6
const concrete = '#8d8c86'
const crate = '#55603f'

const side = (x: number, z: number, w: number, d: number): Prop => ({ box: { x, z, w, d }, h: 3, color: concrete, solid: true, occludes: true })
const rack = (x: number, z: number): readonly Prop[] => [
  { box: { x, z, w: 1.6, d: 0.7 }, h: 0.5, color: crate, solid: true },
  { box: { x: x - 0.2, z, w: 1.1, d: 0.6 }, h: 0.45, y: 0.5, color: '#4a5437' },
]

const KIT_AT = vec(0.6, -2.1)
export const KIT_SPOT: Interactable = { id: 'demoKit', x: KIT_AT.x, z: KIT_AT.z, r: 1.5, prompt: 'Lift the demolition kit, one-handed', hold: 2.5 }

export const igloo: Space = {
  id: 'igloo',
  act: 'Act 3: Deep Winter',
  scenes: SAFE_SCENES,
  name: 'The munitions bunker',
  interior: true,
  size: { w: IGLOO_W, d: IGLOO_D },
  ground: '#77766f',
  // Far enough in from the steel door that the camera's arm stands in the bunker.
  spawn: vec(0, 0.3),
  spawnFacing: NORTH,
  props: [
    side(0, -IGLOO_D / 2, IGLOO_W, 0.3),
    side(0, IGLOO_D / 2, IGLOO_W, 0.3),
    side(-IGLOO_W / 2, 0, 0.3, IGLOO_D),
    side(IGLOO_W / 2, 0, 0.3, IGLOO_D),
    // The steel door behind him, the crates in their rows, the kit's canvas satchel on the nearest of them, one bulb.
    { box: { x: 0, z: IGLOO_D / 2 - 0.2, w: 2, d: 0.1 }, h: 2.3, color: '#4f5a4a' },
    ...[-2.6, KIT_AT.x, 2.9].flatMap((x) => rack(x, KIT_AT.z - 0.2)),
    ...rack(-2.8, 0.3),
    ...rack(2.8, 0.3),
    { box: { x: KIT_AT.x + 0.1, z: KIT_AT.z - 0.1, w: 0.45, d: 0.3 }, h: 0.28, y: 0.95, color: '#8a7f55' },
    { box: { x: 0, z: 0, w: 0.15, d: 0.15 }, h: 0.1, y: 2.6, color: '#ffd29a', glow: true },
  ],
  figures: [],
  spots: [KIT_SPOT],
}

// --- Wade's barracks and the way out to the gate ---

// On the edge of his bunk, and on his feet beside it.
export const BUNK_AT: Pose = { at: vec(83.3, -47.6), facing: EAST }
export const UP_AT: Pose = { at: vec(85, -49.6), facing: NORTH }

// He sits there this long before the runner bangs on the door.
export const BUNK_TIME = 6

const RUNNER_AT: Pose = { at: vec(86, -54.8), facing: SOUTH }

export const DOOR_SPOT: Interactable = { id: 'bunkDoor', x: 86, z: -53.4, r: 1.6, prompt: 'Answer the door' }
export const BENCH_SPOT = { id: 'bunkBench', x: 82.9, z: -48.2, r: 1.8 } as const

// The cousin's car on the shoulder outside the gate, by the pay phone on the pass office's wall. Its spot carries the
// scene's one note, so its prompt is the story's own line.
const CAR_AT = vec(-12, 8.2)
export const CAR_SPOT: Interactable = { id: 'cousinsCar', x: CAR_AT.x, z: CAR_AT.z - 1.3, r: 1.8, note: LET_HER_IN }

// The charge on the bunk, a few clumsy steps in order: a hold each. The cap takes three tries.
export type Step = Readonly<{ prompt: string; hold: number; verb: Interaction }>
export const STEPS: readonly Step[] = [
  { prompt: 'Pin the wire under the lunchbox lid', hold: 2, verb: 'fineWork' },
  { prompt: 'Crimp the cap', hold: 1.6, verb: 'fineWork' },
  { prompt: 'Try the cap again', hold: 1.6, verb: 'fineWork' },
  { prompt: 'Try it once more, in your teeth', hold: 2.4, verb: 'fineWork' },
  { prompt: 'Shut it in the lunchbox', hold: 1.2, verb: 'carry' },
]

const dark = '#27303a'

// Barracks interior PBR dressing for Wade's room and dorm corridor (#630): replaces the bare gray-box interior
// furnishings inside WADES_ROOM while keeping identical solid footprints, door clearances, and nav routes.
const iron = '#343638'
const oliveSteel = '#4a5544'
const brass = '#b59244'
const oliveWool = '#4d5740'
const oliveFold = '#3d4633'
const pillowLinen = '#d8d2c2'
const timberTrim = '#4a3828'
const frostPane = '#bfd4e4'

const inWadesRoomInterior = (p: Prop): boolean =>
  !p.deck &&
  !(p.solid && p.occludes && p.h === 3) &&
  p.box.x > WADES_ROOM[0] + 0.15 &&
  p.box.x < WADES_ROOM[1] - 0.05 &&
  p.box.z > WADES_ROOM[2] + 0.15 &&
  p.box.z < WADES_ROOM[3] - 0.15

const isDormWall = (p: Prop): boolean =>
  Boolean(p.solid && p.occludes && p.h === 3) &&
  p.box.x >= DORM[0] - 0.2 &&
  p.box.x <= DORM[1] + 0.2 &&
  p.box.z >= DORM[2] - 0.2 &&
  p.box.z <= DORM[3] + 0.2

const barracksBaseProps: readonly Prop[] = base
  .filter((p) => p.while === undefined && !inWadesRoomInterior(p))
  .map((p): Prop =>
    isDormWall(p)
      ? {
          ...p,
          color: '#8f8b7d',
          texture: 'textures/plank-siding-albedo.webp',
          tile: [Math.max(1, Math.round(Math.max(p.box.w, p.box.d) / 2.4)), 1.5],
          roughness: 0.86,
        }
      : p,
  )

const ironBunk = (zCenter: number): readonly Prop[] => [
  // Mattress & frame base matching eielson.ts footprint ([82.2..83.2, zCenter±1.0], top at FLOOR + 0.6 = 0.9).
  { box: { x: 82.7, z: zCenter, w: 1.0, d: 2.0 }, h: 0.6, y: FLOOR, color: oliveWool, roughness: 0.92, solid: true },
  // Iron headboard and footboard frames.
  { box: { x: 82.7, z: zCenter - 1.005, w: 1.04, d: 0.05 }, h: 1.08, y: FLOOR, color: iron, metalness: 0.55, roughness: 0.44 },
  { box: { x: 82.7, z: zCenter + 1.005, w: 1.04, d: 0.05 }, h: 0.84, y: FLOOR, color: iron, metalness: 0.55, roughness: 0.44 },
  // Folded olive wool blanket at the foot and regulation pillow at the head.
  { box: { x: 82.7, z: zCenter + 0.68, w: 0.88, d: 0.42 }, h: 0.07, y: FLOOR + 0.6, color: oliveFold, roughness: 0.92 },
  { box: { x: 82.7, z: zCenter - 0.72, w: 0.68, d: 0.34 }, h: 0.11, y: FLOOR + 0.6, color: pillowLinen, roughness: 0.9 },
]

const steelFootlocker = (x: number, z: number): readonly Prop[] => [
  { box: { x, z, w: 0.8, d: 0.6 }, h: 0.45, y: FLOOR, color: oliveSteel, metalness: 0.42, roughness: 0.5, solid: true },
  { box: { x, z, w: 0.82, d: 0.62 }, h: 0.04, y: FLOOR + 0.42, color: '#3b4436', metalness: 0.45, roughness: 0.48 },
  // Brass clasps and center hasp along the front face.
  { box: { x: x - 0.22, z: z - 0.31, w: 0.05, d: 0.02 }, h: 0.09, y: FLOOR + 0.36, color: brass, metalness: 0.68, roughness: 0.38 },
  { box: { x: x + 0.22, z: z - 0.31, w: 0.05, d: 0.02 }, h: 0.09, y: FLOOR + 0.36, color: brass, metalness: 0.68, roughness: 0.38 },
  { box: { x, z: z - 0.31, w: 0.06, d: 0.025 }, h: 0.11, y: FLOOR + 0.35, color: brass, metalness: 0.68, roughness: 0.38 },
]

const frostedWindow = (z: number, withMoonlight: boolean): readonly Prop[] => [
  { box: { x: 89.84, z, w: 0.06, d: 1.32 }, h: 0.06, y: FLOOR + 0.96, color: timberTrim, roughness: 0.78 },
  { box: { x: 89.84, z, w: 0.06, d: 1.32 }, h: 0.06, y: FLOOR + 2.02, color: timberTrim, roughness: 0.78 },
  { box: { x: 89.84, z, w: 0.05, d: 0.04 }, h: 1.04, y: FLOOR + 1.0, color: timberTrim, roughness: 0.78 },
  {
    box: { x: 89.87, z, w: 0.03, d: 1.24 },
    h: 1.02,
    y: FLOOR + 1.0,
    color: frostPane,
    roughness: 0.42,
    glow: true,
    ...(withMoonlight ? { light: { color: '#9abce0', intensity: 0.85, range: 7.0, offsetY: -0.05 } } : {}),
  },
]

const shadedCeilingLamp = (x: number, z: number, color: string, intensity: number): readonly Prop[] => [
  { box: { x, z, w: 0.03, d: 0.03 }, h: 0.24, y: FLOOR + 2.58, color: iron, shape: 'cylinder', metalness: 0.55, roughness: 0.44 },
  { box: { x, z, w: 0.34, d: 0.34 }, h: 0.1, y: FLOOR + 2.52, color: '#39463c', shape: 'cone', metalness: 0.35, roughness: 0.48 },
  {
    box: { x, z, w: 0.14, d: 0.14 },
    h: 0.08,
    y: FLOOR + 2.46,
    color: '#ffe0a8',
    shape: 'cylinder',
    glow: true,
    light: { color, intensity, range: 8.5, offsetY: -0.15 },
  },
]

export const barracksInteriorProps: readonly Prop[] = [
  // Worn wood plank floor slabs in Wade's room and the adjacent dorm corridor.
  {
    box: { x: 86.0, z: -50.0, w: 7.8, d: 7.8 },
    h: 0.015,
    y: FLOOR + 0.01,
    color: '#78644c',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [4, 4],
    roughness: 0.8,
    flat: true,
  },
  {
    box: { x: 74.0, z: -56.0, w: 31.8, d: 3.8 },
    h: 0.015,
    y: FLOOR + 0.01,
    color: '#725f48',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [12, 2],
    roughness: 0.8,
    flat: true,
  },
  // Timber baseboard trim inside Wade's room, breaking cleanly at the north doorway (x = 85.4..86.6).
  { box: { x: 82.12, z: -50.0, w: 0.03, d: 7.8 }, h: 0.12, y: FLOOR, color: timberTrim, roughness: 0.82 },
  { box: { x: 89.88, z: -50.0, w: 0.03, d: 7.8 }, h: 0.12, y: FLOOR, color: timberTrim, roughness: 0.82 },
  { box: { x: 86.0, z: -46.12, w: 7.8, d: 0.03 }, h: 0.12, y: FLOOR, color: timberTrim, roughness: 0.82 },
  { box: { x: 83.75, z: -53.88, w: 3.2, d: 0.03 }, h: 0.12, y: FLOOR, color: timberTrim, roughness: 0.82 },
  { box: { x: 88.25, z: -53.88, w: 3.2, d: 0.03 }, h: 0.12, y: FLOOR, color: timberTrim, roughness: 0.82 },
  // Iron-frame bunks along the west wall with folded olive wool blankets.
  ...ironBunk(-52.4),
  ...ironBunk(-47.6),
  // Steel footlockers with brass clasps at the foot of each bunk.
  ...steelFootlocker(83.8, -48.0),
  ...steelFootlocker(83.8, -52.4),
  // Tall olive steel wall lockers on the south wall with brass handles.
  ...[85.0, 87.0].flatMap((x): readonly Prop[] => [
    { box: { x, z: -46.45, w: 1.6, d: 0.5 }, h: 1.9, y: FLOOR, color: oliveSteel, metalness: 0.4, roughness: 0.52, solid: true },
    { box: { x: x - 0.12, z: -46.71, w: 0.03, d: 0.02 }, h: 0.14, y: FLOOR + 1.0, color: brass, metalness: 0.65, roughness: 0.4 },
    { box: { x: x + 0.12, z: -46.71, w: 0.03, d: 0.02 }, h: 0.14, y: FLOOR + 1.0, color: brass, metalness: 0.65, roughness: 0.4 },
  ]),
  // Wall-mounted coat & gear peg rail on the north wall west of the door with hanging winter parka.
  {
    box: { x: 84.3, z: -53.86, w: 1.2, d: 0.04 },
    h: 0.14,
    y: FLOOR + 1.48,
    color: '#634932',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 1],
    roughness: 0.76,
  },
  ...[83.85, 84.15, 84.45, 84.75].map((x): Prop => ({
    box: { x, z: -53.81, w: 0.03, d: 0.08 },
    h: 0.03,
    y: FLOOR + 1.54,
    color: brass,
    metalness: 0.6,
    roughness: 0.42,
  })),
  { box: { x: 84.15, z: -53.78, w: 0.42, d: 0.16 }, h: 0.76, y: FLOOR + 0.76, color: '#454e3c', roughness: 0.92 },
  // Cast-iron steam radiator under the north-east frosted window with riser pipe and brass shutoff valve.
  { box: { x: 89.72, z: -52.2, w: 0.24, d: 1.05 }, h: 0.64, y: FLOOR, color: '#6c6e6a', metalness: 0.48, roughness: 0.52, solid: true },
  { box: { x: 89.72, z: -52.2, w: 0.2, d: 1.0 }, h: 0.06, y: FLOOR + 0.61, color: '#5e605c', metalness: 0.5, roughness: 0.5 },
  { box: { x: 89.74, z: -52.8, w: 0.05, d: 0.05 }, h: 2.68, y: FLOOR, color: '#545652', shape: 'cylinder', metalness: 0.5, roughness: 0.48 },
  { box: { x: 89.7, z: -52.75, w: 0.07, d: 0.07 }, h: 0.035, y: FLOOR + 0.16, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
  // Wood-framed frosted winter windows on the east wall with cold moonlight fill.
  ...frostedWindow(-50.0, true),
  ...frostedWindow(-52.2, false),
  // Wood desk under the east window with letter pad and warm shaded desk lamp.
  {
    box: { x: 89.2, z: -50.0, w: 1.0, d: 1.4 },
    h: 0.76,
    y: FLOOR,
    color: '#6b4f36',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 2],
    roughness: 0.7,
    solid: true,
  },
  { box: { x: 89.1, z: -50.05, w: 0.26, d: 0.34 }, h: 0.02, y: FLOOR + 0.76, color: '#eae2cc', roughness: 0.88 },
  { box: { x: 89.38, z: -49.55, w: 0.14, d: 0.14 }, h: 0.03, y: FLOOR + 0.76, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
  { box: { x: 89.38, z: -49.55, w: 0.03, d: 0.03 }, h: 0.24, y: FLOOR + 0.79, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
  { box: { x: 89.38, z: -49.55, w: 0.22, d: 0.22 }, h: 0.1, y: FLOOR + 1.01, color: '#34543e', shape: 'cone', roughness: 0.44 },
  {
    box: { x: 89.38, z: -49.55, w: 0.12, d: 0.12 },
    h: 0.06,
    y: FLOOR + 0.96,
    color: '#ffd694',
    shape: 'cylinder',
    glow: true,
    light: { color: '#ffb868', intensity: 1.4, range: 5.5, offsetY: -0.06 },
  },
  // Warm shaded ceiling lamp in Wade's room and corridor lamp outside his door.
  ...shadedCeilingLamp(86.0, -50.0, '#ffc47c', 1.6),
  ...shadedCeilingLamp(86.0, -56.0, '#ffba6c', 1.4),
]

export const rashBarracks: Space = {
  ...eielson,
  id: 'rashBarracks',
  act: 'Act 3: Deep Winter',
  places: undefined,
  scenes: NONE_SCENES,
  ground: '#d5dade',
  spawn: UP_AT.at,
  spawnFacing: UP_AT.facing,
  props: [
    ...barracksBaseProps,
    ...barracksInteriorProps,
    ...placeVehicle(
      sedan1967({ paint: dark, length: 4.8, width: 1.8, solid: true, snowCap: true, lightsOn: true }),
      CAR_AT,
      'east',
    ),
    { box: { x: -8.5, z: 11.8, w: 0.5, d: 0.25 }, h: 0.8, y: 1.0, color: '#3a4a5a', roughness: 0.52 },
    { box: { x: -8.5, z: 11.7, w: 0.4, d: 0.2 }, h: 0.08, y: 1.9, color: '#ffe2ae', glow: true },
    // The work on the bunk: the kit's satchel, the lunchbox open beside it.
    { box: { x: 82.7, z: -48.1, w: 0.4, d: 0.3 }, h: 0.2, y: 0.9, color: '#8a7f55', roughness: 0.88, while: 'charge' },
    { box: { x: 82.8, z: -47.5, w: 0.25, d: 0.36 }, h: 0.16, y: 0.9, color: '#3e4a44', roughness: 0.52, while: 'charge' },
  ],
  figures: [{ id: 'cqRunner', at: RUNNER_AT.at, facing: RUNNER_AT.facing, coat: '#4a5240', skin: '#d9a982', hair: '#3a2c22', height: 1.76, when: () => false }],
  spots: [DOOR_SPOT, CAR_SPOT],
}

// --- Cushman Street and Tolliver's office ---

// Tolliver's office: the corner of Cushman and the alley behind Second (docs/town-map.md), ground floor, its front door
// on Cushman and its back door off the alley at street level. Neither door has a spot.
export const OFFICE: Rect = [7, 21, 82, 96]
export const FRONT_DOOR = vec(7, 89)
export const BACK_DOOR = vec(14, 82)

// The doorways on Cushman's east side deep enough to stand in, out of headlights from behind: a pier either side.
export const DOORWAYS: readonly number[] = [22, 40, 70]
const PIER_X0 = 5.7
// Where he stands in one, his back to the door.
export const HIDE_X = 6.55

const doorway = (z: number): readonly Prop[] => [
  ...[z - 0.95, z + 0.95].map((at): Prop => ({ box: { x: (PIER_X0 + 7.1) / 2, z: at, w: 7.1 - PIER_X0, d: 0.3 }, h: 2.7, color: '#7d746a', solid: true, occludes: true })),
  { box: { x: (PIER_X0 + 7.1) / 2, z, w: 7.1 - PIER_X0, d: 2.2 }, h: 0.25, y: 2.7, color: '#7d746a' },
  { box: { x: 7.05, z, w: 0.12, d: 1.1 }, h: 2.1, color: '#2c2622' },
]

const office: readonly Prop[] = [
  { box: rect(OFFICE), h: 4.8, color: '#94897b', solid: true, occludes: true },
  { box: { x: 6.97, z: FRONT_DOOR.z, w: 0.1, d: 1.2 }, h: 2.2, color: '#2c2622' },
  { box: { x: 6.97, z: FRONT_DOOR.z - 3.2, w: 0.08, d: 2.6 }, h: 1.4, y: 0.9, color: '#39434c' },
  { box: { x: BACK_DOOR.x, z: 81.97, w: 1.1, d: 0.1 }, h: 2.1, color: '#2c2622' },
  { box: { x: BACK_DOOR.x, z: 81.9, w: 0.2, d: 0.2 }, h: 0.15, y: 2.4, color: '#ffc27a', glow: true },
]

export const LAMP_AT = vec(5.2, 74.5)
export const LAMP_HEAD = 4.4
const lamp: readonly Prop[] = [
  { box: { x: LAMP_AT.x, z: LAMP_AT.z, w: 0.14, d: 0.14 }, h: LAMP_HEAD, color: '#3a3c3e', shape: 'cylinder', solid: true },
  { box: { x: LAMP_AT.x - 0.4, z: LAMP_AT.z, w: 0.3, d: 0.4 }, h: 0.18, y: LAMP_HEAD - 0.1, color: '#ffd9a0', glow: true },
]

// The two looks he has at the office beforehand, both from out on the street.
export const LOOKS: readonly Interactable[] = [
  { id: 'caseFront', x: -5.4, z: 88, r: 1.6, prompt: `Look over ${N.tolliverLast}'s office`, hold: 2.5 },
  { id: 'caseBack', x: 5.2, z: 80, r: 1.6, prompt: 'Look down the alley at the back door', hold: 2.5 },
]
export const CASE_AT: Pose = { at: vec(-5.4, 74), facing: SOUTH }

// The walk's start on First Avenue, the last checkpoint: the charge is built.
export const WALK_AT: Pose = { at: vec(5, 12), facing: SOUTH }

// Where Lucy steps out, when the scene after the plan is opened cold: at the alley's mouth.
const MET_AT = vec(5, 81.0)
const LUCY_AT: Pose = { at: vec(5, 79), facing: SOUTH }

const met = (s: State): boolean => s.scene === MET_SCENE

export const LUCY = 'lucy'

const figures: readonly Figure[] = [{ id: LUCY, at: LUCY_AT.at, facing: LUCY_AT.facing, cast: 'lucy', height: 1.62, when: met }]

export const cushman: Space = {
  id: 'cushman',
  act: 'Act 3: Deep Winter',
  name: 'Cushman Street',
  interior: false,
  size: SIZE,
  center: CENTER,
  ground: '#6c665a',
  spawn: MET_AT,
  spawnFacing: NORTH,
  props: [...town, ...standing, ...streetSigns, ...DOORWAYS.flatMap(doorway), ...office, ...lamp],
  figures,
  spots: LOOKS,
}

// --- The patrol car ---

// It comes down Cushman from the bridge in the southbound lane, behind anyone walking south, and round again.
export const CAR_PERIOD = 32
const CAR_X = -1.9
const CAR_FROM = -58
const CAR_TO = 138
const CAR_SPEED = 9
// Seconds into the walk before the first one comes onto the street.
const CAR_FIRST = 6
const BEAM = 26
const BEAM_HALF = 0.45

export const PATROL = { who: 'A patrol car', line: 'You. Hold it there. What have you got in the lunchbox?' } as const

// The car `t` seconds into the walk; none while the street is empty.
export const carAt = (t: number): Vec | undefined => {
  if (t < CAR_FIRST) return undefined
  const z = CAR_FROM + ((t - CAR_FIRST) % CAR_PERIOD) * CAR_SPEED
  return z <= CAR_TO ? vec(CAR_X, z) : undefined
}

const blinds: readonly Box[] = cushman.props.filter((p) => p.occludes).map((p) => p.box)

// Whether its headlights are on Wade.
export const lit = (t: number, at: Vec): boolean => {
  const car = carAt(t)
  return car !== undefined && sees({ at: vec(car.x, car.z + 2.4), facing: SOUTH, range: BEAM, halfAngle: BEAM_HALF }, at, blinds)
}

export const FILL = 0.7
export const DRAIN = 1.5
export const CAUGHT_TIME = 1.8

// --- Lucy ---

// The line round each of the office's doors that every way to it crosses.
export const STOP_WITHIN = 8
// However he dawdles, she stops him by then; and back past the start, she is there.
export const WALK_TIME = 210
export const BACK_Z = WALK_AT.at.z - 7

export const intercepted = (t: number, at: Vec): boolean =>
  distance(at, FRONT_DOOR) <= STOP_WITHIN || distance(at, BACK_DOOR) <= STOP_WITHIN || t >= WALK_TIME || at.z <= BACK_Z

// How long she stands there before she speaks: then the scene's note goes.
export const STOP_TIME = 2.2

// She comes up behind him, or the nearest clear side of that.
export const lucyBehind = (at: Vec, facing: number, walls: readonly Box[]): Pose => {
  const from = (a: number): Vec => vec(at.x + Math.sin(a) * 1.6, at.z + Math.cos(a) * 1.6)
  const turn = [Math.PI, Math.PI - 0.7, Math.PI + 0.7, EAST, WEST, 0].find((d) => !blocked(from(facing + d), walls)) ?? Math.PI
  return { at: from(facing + turn), facing: facing + turn + Math.PI }
}

// --- One plan, step by step ---

export type Begun = Readonly<{ rash: Rash; space: 'igloo' | 'rashBarracks' | 'cushman' } & Pose>

export const stayIn: Begun = { rash: phase('bunk'), space: 'rashBarracks', ...BUNK_AT }
export const liftKit: Begun = { rash: phase('kit'), space: 'igloo', at: igloo.spawn, facing: NORTH }
const build: Begun = { rash: phase('build'), space: 'rashBarracks', ...UP_AT }
const casing: Begun = { rash: phase('case'), space: 'cushman', ...CASE_AT }
export const walkOut: Begun = { rash: phase('walk'), space: 'cushman', ...WALK_AT }

// Nothing moves him while he sits there, while Lucy has stopped him, or while the patrol car has.
export const held = (r: Rash | undefined): boolean => r !== undefined && (r.phase === 'bunk' || r.phase === 'stopped' || r.caught !== undefined)

// The spots there are to use now, the charge's with its next step.
export const rashSpots = (r: Rash | undefined): readonly Interactable[] => {
  if (!r) return []
  if (r.phase === 'knock') return [DOOR_SPOT]
  if (r.phase === 'called') return [CAR_SPOT]
  if (r.phase === 'kit') return [KIT_SPOT]
  if (r.phase === 'build') return STEPS.slice(r.made, r.made + 1).map((s) => ({ ...BENCH_SPOT, prompt: s.prompt, hold: s.hold }))
  if (r.phase === 'case') return LOOKS.filter((l) => !r.cased.includes(l.id))
  return []
}

// A held spot done: the plan where he stands, or its next part somewhere else.
export const did = (r: Rash, id: string): Rash | Begun => {
  if (r.phase === 'kit') return build
  if (r.phase === 'build') return r.made + 1 < STEPS.length ? { ...r, made: r.made + 1 } : casing
  if (r.phase === 'case') return r.cased.length + 1 < LOOKS.length ? { ...r, cased: [...r.cased, id] } : walkOut
  return r
}

export const answered = (r: Rash): Rash => ({ ...r, phase: 'called' })

// One frame of a plan after Wade's step. 'up': the runner is at the door. 'go': Lucy has him. 'busted': the retry.
export const step = (r: Rash, at: Vec, facing: number, walls: readonly Box[], dt: number): Rash | 'up' | 'go' | 'busted' => {
  if (r.caught !== undefined) return r.caught + dt >= CAUGHT_TIME ? 'busted' : { ...r, caught: r.caught + dt }
  const t = r.t + dt
  if (r.phase === 'bunk') return t >= BUNK_TIME ? 'up' : { ...r, t }
  if (r.phase === 'stopped') return t >= STOP_TIME ? 'go' : { ...r, t }
  if (r.phase !== 'walk') return { ...r, t }
  if (intercepted(t, at)) return { ...r, phase: 'stopped', t: 0, aware: 0, lucy: lucyBehind(at, facing, walls) }
  const seen = lit(t, at)
  const aware = Math.max(0, Math.min(1, r.aware + (seen ? dt / FILL : -dt / DRAIN)))
  return { ...r, t, aware, ...(seen && aware >= 1 ? { caught: 0 } : {}) }
}

export const knocked: Rash = phase('knock')

// Who the plan puts in the space now: the runner at the door until Wade has heard him out, and Lucy.
export const figureAt = (r: Rash | undefined, id: string, talking: boolean): Pose | undefined =>
  id === 'cqRunner' ? (r?.phase === 'knock' || (r?.phase === 'called' && talking) ? RUNNER_AT : undefined) : id === LUCY ? r?.lucy : undefined
