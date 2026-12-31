import type { State } from '../../text-game/src/types.ts'
import { place } from '../../text-game/src/story.ts'
import { handFor } from './letters.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Interactable } from './world.ts'
import { vec } from './world.ts'

// St. Joseph's in deep winter (#223): the hospital ward (`hospital`, a3_home, a3_curly, a3_joan) and the parking lot
// at forty below (`hospitalLot`, a3_eli).
//
// - `hospital`: back in town after the wreck. At `a3_home`, Eli waits in the ward and tells Wade about the staff car
//   at the strip (or Curly hanging around Jake's plane). At `a3_curly`, Mama's letter is waiting at the desk and opens
//   through the letters view (`letters.ts`, Wade's hand). At `a3_joan`, Joan reads Mama's Tuesday letter and takes
//   down Wade's reply through the same letters view in her own handwriting (`hand: 'joan'`).
// - `hospitalLot`: forty below outside the ward, plug-in posts and cords along the parked cars, ice fog under the lot
//   lamp, Wade smoking one-handed. Talking to Eli opens decision 4 (`a3_eli`): deliberate and untimed, with only the
//   story's three notes (`quiet`, `report`, `leverage`).
//
// The game sends the scenes' notes and reads their menus; nothing here copies scene text or re-implements a gate.
// Gray-box primitives only (docs/art/assets.md); local x east, z south.

// --- St. Joseph's ward in winter (`hospital`) ---

const WARD_W = 12
const WARD_D = 9

// Far enough in from the south door that the arrival camera's arm stands in the ward.
export const HOSPITAL_SPAWN = vec(0, 2.2)
export const ELI_WARD_AT = vec(1.8, -1.2)
export const JOAN_WARD_AT = vec(-3.1, 1.8)
export const JAKE_BED_AT = vec(-2.6, -3.1)

export const ELI_WARD_SPOT: Interactable = {
  id: 'eli',
  x: ELI_WARD_AT.x,
  z: ELI_WARD_AT.z,
  r: 1.9,
  prompt: 'Talk to Eli',
}

// In the ward, only `a3_home` walks up to Eli; `a3_curly` (Mama's letter at the desk) and `a3_joan` (Joan's dictation)
// open straight into the letters view (`letters.ts`) with no spot blocking them.
export const hospitalSpot = (s: State, id: string): boolean =>
  id === ELI_WARD_SPOT.id && place(s) === 'hospital' && handFor(s) === undefined

const plaster = '#c9c2b2'
const frame = '#d8d6cc'
const linen = '#e4dfd0'
const blanket = '#5e6d7a'
const wood = '#5e4632'
const frost = '#d9e6ee'

const wall = (x: number, z: number, w: number, d: number, color = plaster, h = 3): Prop => ({
  box: { x, z, w, d },
  h,
  color,
  solid: true,
  occludes: true,
})

const bed = (x: number, z: number): readonly Prop[] => [
  { box: { x, z, w: 0.95, d: 2.0 }, h: 0.5, color: frame, solid: true },
  { box: { x, z: z + 0.1, w: 0.85, d: 1.5 }, h: 0.08, y: 0.5, color: blanket },
  { box: { x, z: z - 0.7, w: 0.65, d: 0.35 }, h: 0.12, y: 0.5, color: linen },
]

const wardProps: readonly Prop[] = [
  // Four ward walls, doorway in the south wall.
  wall(0, -WARD_D / 2, WARD_W, 0.25),
  wall(-WARD_W / 2, 0, 0.25, WARD_D),
  wall(WARD_W / 2, 0, 0.25, WARD_D),
  wall(-WARD_W / 4 - 0.4, WARD_D / 2, WARD_W / 2 - 0.8, 0.25),
  wall(WARD_W / 4 + 0.4, WARD_D / 2, WARD_W / 2 - 0.8, 0.25),
  // Frosted winter windows along the north wall, radiators under them.
  ...[-3.2, 0, 3.2].flatMap((x): readonly Prop[] => [
    { box: { x, z: -WARD_D / 2 + 0.14, w: 1.8, d: 0.05 }, h: 1.3, y: 1.1, color: frost, glow: true },
    { box: { x, z: -WARD_D / 2 + 0.3, w: 1.2, d: 0.22 }, h: 0.65, color: '#9a9a94', solid: true },
  ]),
  // Ward beds along the north wall: Jake's, Wade's, and a spare.
  ...bed(JAKE_BED_AT.x, JAKE_BED_AT.z),
  ...bed(0.6, -3.1),
  ...bed(3.8, -3.1),
  // Bedside stands.
  ...[-1.6, 1.6, 4.8].map((x): Prop => ({ box: { x, z: -3.6, w: 0.45, d: 0.45 }, h: 0.65, color: frame, solid: true })),
  // The ward desk on the west side with Mama's letter and a desk lamp.
  { box: { x: -4.2, z: 1.8, w: 1.5, d: 0.75 }, h: 0.8, color: wood, solid: true, occludes: true },
  { box: { x: -4.0, z: 1.75, w: 0.24, d: 0.16 }, h: 0.02, y: 0.8, color: '#efe6cf' },
  { box: { x: -4.6, z: 1.6, w: 0.18, d: 0.18 }, h: 0.32, y: 0.8, color: '#ffd9a0', glow: true },
  // Ceiling fixtures.
  { box: { x: -2, z: 0, w: 0.4, d: 0.4 }, h: 0.08, y: 2.85, color: '#ffe4c4', glow: true },
  { box: { x: 2, z: 0, w: 0.4, d: 0.4 }, h: 0.08, y: 2.85, color: '#ffe4c4', glow: true },
]

const eliLook = { coat: '#4a4f3a', skin: '#a8754f', hair: '#1e1a17', height: 1.76 } as const
const joanLook = { coat: '#e8e4d8', skin: '#e6c0a0', hair: '#6b4a2e', height: 1.66 } as const

const wardFigures: readonly Figure[] = [
  { id: 'eli', at: ELI_WARD_AT, facing: 0.35, ...eliLook, when: (s) => place(s) === 'hospital' && handFor(s) === undefined },
  { id: 'joan', at: JOAN_WARD_AT, facing: Math.PI / 2, ...joanLook },
  {
    id: 'jake',
    cast: 'jake',
    at: JAKE_BED_AT,
    facing: 0,
    height: 2.0,
    activity: 'sit',
    when: (s) => handFor(s) !== 'joan',
  },
]

export const hospital: Space = {
  id: 'hospital',
  act: 'Act 3: Deep Winter',
  place: 'hospital',
  name: "St. Joseph's Hospital",
  interior: true,
  size: { w: WARD_W, d: WARD_D },
  ground: '#8a867c',
  spawn: HOSPITAL_SPAWN,
  props: wardProps,
  figures: wardFigures,
  spots: [ELI_WARD_SPOT],
}

// --- St. Joseph's parking lot in winter (`hospitalLot`) ---

const LOT_W = 24
const LOT_D = 18

export const LOT_SPAWN = vec(0, -4.5)
export const ELI_LOT_AT = vec(1.8, 0.5)

export const ELI_LOT_SPOT: Interactable = {
  id: 'eli',
  x: ELI_LOT_AT.x,
  z: ELI_LOT_AT.z,
  r: 1.9,
  prompt: 'Hear Eli out',
}

export const lotSpot = (s: State, id: string): boolean => id === ELI_LOT_SPOT.id && place(s) === 'hospitalLot'

// One lot lamp on a pole east of the doorway, casting into the ice fog at forty below (lighting.ts).
export const LOT_LAMP_AT = vec(5.5, -2.5)
export const LOT_LAMP_HEAD = 4.6

const snow = '#dce3ea'
const brick = '#7a4b3c'
const post = '#3a3c3e'
const cord = '#1e1e1e'

const parkedCar = (x: number, z: number, color: string): readonly Prop[] => [
  { box: { x, z, w: 4.5, d: 1.85 }, h: 0.9, y: 0.22, color, solid: true, occludes: true },
  { box: { x: x - 0.15, z, w: 2.3, d: 1.65 }, h: 0.52, y: 1.12, color },
  // Snow cap on the roof and hood.
  { box: { x: x - 0.15, z, w: 2.2, d: 1.55 }, h: 0.08, y: 1.64, color: snow },
  // Plug-in post and block-heater cord running to the front grille.
  { box: { x: x + 2.8, z, w: 0.14, d: 0.14 }, h: 1.05, color: post, solid: true },
  { box: { x: x + 2.5, z, w: 0.6, d: 0.04 }, h: 0.04, y: 0.72, color: cord },
]

const lotProps: readonly Prop[] = [
  // Perimeter walls keeping Wade in the lot.
  { box: { x: 0, z: -LOT_D / 2, w: LOT_W, d: 1.6 }, h: 5.5, color: brick, solid: true, occludes: true },
  { box: { x: 0, z: LOT_D / 2 + 0.5, w: LOT_W + 2, d: 1 }, h: 0.8, color: snow, solid: true },
  { box: { x: -LOT_W / 2 - 0.5, z: 0, w: 1, d: LOT_D + 2 }, h: 0.8, color: snow, solid: true },
  { box: { x: LOT_W / 2 + 0.5, z: 0, w: 1, d: LOT_D + 2 }, h: 0.8, color: snow, solid: true },
  // Hospital doorway and lit windows on the north facade.
  { box: { x: 0, z: -LOT_D / 2 + 0.85, w: 1.6, d: 0.14 }, h: 2.3, color: '#3b2e24' },
  { box: { x: 0, z: -LOT_D / 2 + 0.9, w: 1.2, d: 0.08 }, h: 0.25, y: 2.45, color: '#ffd9a0', glow: true },
  ...[-6.5, -3.5, 3.5, 6.5].map((x): Prop => ({ box: { x, z: -LOT_D / 2 + 0.85, w: 1.6, d: 0.08 }, h: 1.3, y: 2.1, color: '#ffe0b0', glow: true })),
  // Parked cars along the west and east sides of the lot, plugged in against forty below.
  ...parkedCar(-7.2, -1.5, '#3b4a58'),
  ...parkedCar(-7.2, 3.0, '#6a3c34'),
  ...parkedCar(7.2, 3.2, '#4a5544'),
  // Lot streetlight pole and head.
  { box: { x: LOT_LAMP_AT.x, z: LOT_LAMP_AT.z, w: 0.16, d: 0.16 }, h: LOT_LAMP_HEAD, color: post, shape: 'cylinder', solid: true },
  { box: { x: LOT_LAMP_AT.x - 0.4, z: LOT_LAMP_AT.z, w: 0.4, d: 0.3 }, h: 0.18, y: LOT_LAMP_HEAD - 0.1, color: '#ffd9a0', glow: true },
]

const lotFigures: readonly Figure[] = [{ id: 'eli', at: ELI_LOT_AT, facing: Math.PI, ...eliLook }]

export const hospitalLot: Space = {
  id: 'hospitalLot',
  act: 'Act 3: Deep Winter',
  place: 'hospitalLot',
  name: "St. Joseph's parking lot",
  interior: false,
  size: { w: LOT_W, d: LOT_D },
  ground: '#cfd7df',
  spawn: LOT_SPAWN,
  props: lotProps,
  figures: lotFigures,
  spots: [ELI_LOT_SPOT],
}
