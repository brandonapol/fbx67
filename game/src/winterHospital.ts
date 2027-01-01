import type { State } from '../../text-game/src/types.ts'
import { place } from '../../text-game/src/story.ts'
import { handFor } from './letters.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Interactable } from './world.ts'
import { vec } from './world.ts'

// St. Joseph's in deep winter (#222, #223): the brick hospital ward (`hospital`, a3_home, a3_curly, a3_joan) and the
// snow-banked parking lot at forty below (`hospitalLot`, a3_eli) with plugged-in 1950s-60s vehicles, block-heater
// posts, pole lamps throwing 4 m ice-fog halos, and idling exhaust plumes per docs/art/README.md Act 3 winter row.
//
// - `hospital`: back in town after the wreck. At `a3_home`, Eli waits in the ward and tells Wade about the staff car
//   at the strip (or Curly hanging around Jake's plane). At `a3_curly`, Mama's letter is waiting at the desk and opens
//   through the letters view (`letters.ts`, Wade's hand). At `a3_joan`, Joan reads Mama's Tuesday letter and takes
//   down Wade's reply through the same letters view in her own handwriting (`hand: 'joan'`).
// - `hospitalLot`: forty below outside the brick hospital entrance, snowbanks along the edges, plug-in posts and cords
//   along the parked 1950s-60s vehicles, idling exhaust plumes, ice fog under the pole lamps, Wade smoking one-handed.
//   Talking to Eli opens decision 4 (`a3_eli`): deliberate and untimed, with only the story's three notes (`quiet`,
//   `report`, `leverage`).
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
export const TELL_ELI_SPOT: Interactable = { id: 'tellEli', x: ELI_WARD_AT.x, z: ELI_WARD_AT.z, r: 1.9, note: 'tellEli' }
export const LIE_ELI_SPOT: Interactable = { id: 'lieToEli', x: 0.0, z: 1.6, r: 1.9, note: 'lie' }
export const POLICE_SPOT: Interactable = { id: 'leaveToPolice', x: 0.0, z: 1.6, r: 1.9, note: 'police' }

// In the ward, only `a3_home` walks up to Eli; `a3_curly` (Mama's letter at the desk) and `a3_joan` (Joan's dictation)
// open straight into the letters view (`letters.ts`) with no spot blocking them.
export const hospitalSpot = (s: State, id: string, staged?: string): boolean => {
  if (place(s) !== 'hospital' || handFor(s) !== undefined) return false
  if (staged === 'a3_home_leaked') return id === TELL_ELI_SPOT.id || id === LIE_ELI_SPOT.id
  if (staged === 'a3_home_clean') return id === TELL_ELI_SPOT.id || id === POLICE_SPOT.id
  return id === ELI_WARD_SPOT.id
}

const plaster = '#c9c2b2'
const frame = '#d8d6cc'
const linen = '#e4dfd0'
const blanket = '#5e6d7a'
const wood = '#5e4632'
const frost = '#d9e6ee'
const brick = '#7a4b3c'
const brickDark = '#6a4033'
const snow = '#dce3ea'
const snowShade = '#cfd7df'
const concrete = '#8a8882'
const post = '#3a3c3e'
const cord = '#1e1e1e'
const sodiumGlow = '#ff9a3c'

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
  { box: { x, z: z + 0.72, w: 0.8, d: 0.32 }, h: 0.1, y: 0.54, color: '#4b5864' },
  { box: { x, z: z - 0.7, w: 0.65, d: 0.35 }, h: 0.12, y: 0.5, color: linen },
  // Chart clipboard hung at the foot rail.
  { box: { x, z: z + 1.02, w: 0.24, d: 0.04 }, h: 0.3, y: 0.48, color: '#7a5a38' },
]

export const wardPieces: Readonly<Record<string, readonly Prop[]>> = {
  // Brick vestibule jambs and lintel framing the south doorway, with tracked snow on the mat and winter parkas hung by it.
  brickEntrance: [
    { box: { x: -0.92, z: WARD_D / 2 - 0.14, w: 0.26, d: 0.32 }, h: 2.4, color: brick, solid: true },
    { box: { x: 0.92, z: WARD_D / 2 - 0.14, w: 0.26, d: 0.32 }, h: 2.4, color: brick, solid: true },
    { box: { x: 0, z: WARD_D / 2 - 0.14, w: 2.1, d: 0.32 }, h: 0.35, y: 2.4, color: brickDark },
    { box: { x: 0, z: WARD_D / 2 - 0.55, w: 1.4, d: 0.7 }, h: 0.02, color: '#3a3834', flat: true },
    { box: { x: 0.15, z: WARD_D / 2 - 0.65, w: 0.6, d: 0.4 }, h: 0.025, color: snow, flat: true },
    // Coat rack with heavy winter parkas east of the doorway.
    { box: { x: 2.4, z: WARD_D / 2 - 0.45, w: 0.12, d: 0.12 }, h: 1.75, color: wood, shape: 'cylinder', solid: true },
    { box: { x: 2.35, z: WARD_D / 2 - 0.45, w: 0.42, d: 0.22 }, h: 0.72, y: 0.95, color: '#4a5244' },
    { box: { x: 2.55, z: WARD_D / 2 - 0.45, w: 0.38, d: 0.2 }, h: 0.68, y: 0.98, color: '#5a4a3a' },
  ],
  // Frosted winter windows along the north wall, sills and cast-iron radiators under them.
  windowsAndRadiators: [-3.2, 0, 3.2].flatMap((x): readonly Prop[] => [
    { box: { x, z: -WARD_D / 2 + 0.14, w: 1.8, d: 0.05 }, h: 1.3, y: 1.1, color: frost, glow: true },
    { box: { x, z: -WARD_D / 2 + 0.2, w: 1.9, d: 0.14 }, h: 0.08, y: 1.04, color: concrete },
    { box: { x, z: -WARD_D / 2 + 0.3, w: 1.2, d: 0.22 }, h: 0.65, color: '#9a9a94', solid: true },
    { box: { x: x - 0.68, z: -WARD_D / 2 + 0.28, w: 0.06, d: 0.06 }, h: 2.8, color: '#7a7a74', shape: 'cylinder' },
  ]),
  // Ward beds along the north wall: Jake's, Wade's, and a spare.
  beds: [...bed(JAKE_BED_AT.x, JAKE_BED_AT.z), ...bed(0.6, -3.1), ...bed(3.8, -3.1)],
  // Bedside stands with enamel pitchers and cups, plus an IV stand by Jake's bed.
  bedside: [
    ...[-1.6, 1.6, 4.8].flatMap((x): readonly Prop[] => [
      { box: { x, z: -3.6, w: 0.45, d: 0.45 }, h: 0.65, color: frame, solid: true },
      { box: { x: x - 0.08, z: -3.6, w: 0.14, d: 0.14 }, h: 0.22, y: 0.65, color: '#e4e2da', shape: 'cylinder' },
      { box: { x: x + 0.12, z: -3.52, w: 0.08, d: 0.08 }, h: 0.1, y: 0.65, color: '#d8d6cc', shape: 'cylinder' },
    ]),
    { box: { x: -1.95, z: -2.55, w: 0.05, d: 0.05 }, h: 1.85, color: '#9a9a96', shape: 'cylinder' },
    { box: { x: -1.95, z: -2.55, w: 0.14, d: 0.14 }, h: 0.22, y: 1.6, color: '#c9d2cf', shape: 'cylinder' },
  ],
  // Overhead privacy curtain rails between the beds.
  curtainRails: [-1.0, 2.2].map((x): Prop => ({ box: { x, z: -3.1, w: 0.04, d: 2.3 }, h: 0.04, y: 2.4, color: '#9a9a96' })),
  // The ward desk on the west side with Mama's letter, chart ledger, desk lamp, and chair.
  desk: [
    { box: { x: -4.2, z: 1.8, w: 1.5, d: 0.75 }, h: 0.8, color: wood, solid: true, occludes: true },
    { box: { x: -4.0, z: 1.75, w: 0.24, d: 0.16 }, h: 0.02, y: 0.8, color: '#efe6cf' },
    { box: { x: -4.32, z: 1.85, w: 0.3, d: 0.22 }, h: 0.04, y: 0.8, color: '#3b3226' },
    { box: { x: -4.6, z: 1.6, w: 0.18, d: 0.18 }, h: 0.32, y: 0.8, color: '#ffd9a0', glow: true },
    { box: { x: -4.2, z: 2.55, w: 0.46, d: 0.46 }, h: 0.46, color: wood, solid: true },
    { box: { x: -4.2, z: 2.75, w: 0.46, d: 0.06 }, h: 0.45, y: 0.46, color: wood },
  ],
  // Medical supply cabinet against the east wall.
  cabinet: [
    { box: { x: 5.55, z: 0.8, w: 0.55, d: 1.4 }, h: 1.55, color: frame, solid: true, occludes: true },
    { box: { x: 5.55, z: 0.6, w: 0.32, d: 0.42 }, h: 0.14, y: 1.55, color: '#9a9890' },
    { box: { x: 5.55, z: 1.15, w: 0.12, d: 0.12 }, h: 0.22, y: 1.55, color: '#6a4a24', shape: 'cylinder' },
  ],
  // Ceiling fixtures.
  ceilingLights: [
    { box: { x: -2, z: 0, w: 0.4, d: 0.4 }, h: 0.08, y: 2.85, color: '#ffe4c4', glow: true },
    { box: { x: 2, z: 0, w: 0.4, d: 0.4 }, h: 0.08, y: 2.85, color: '#ffe4c4', glow: true },
  ],
}

const wardProps: readonly Prop[] = [
  // Four ward walls, doorway in the south wall.
  wall(0, -WARD_D / 2, WARD_W, 0.25),
  wall(-WARD_W / 2, 0, 0.25, WARD_D),
  wall(WARD_W / 2, 0, 0.25, WARD_D),
  wall(-WARD_W / 4 - 0.4, WARD_D / 2, WARD_W / 2 - 0.8, 0.25),
  wall(WARD_W / 4 + 0.4, WARD_D / 2, WARD_W / 2 - 0.8, 0.25),
  ...Object.values(wardPieces).flat(),
]

const wardFigures: readonly Figure[] = [
  { id: 'eli', cast: 'eli', at: ELI_WARD_AT, facing: 0.35, height: 1.8, when: (s) => place(s) === 'hospital' && handFor(s) === undefined },
  { id: 'joan', cast: 'joan', at: JOAN_WARD_AT, facing: Math.PI / 2, height: 1.66 },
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
  spots: [ELI_WARD_SPOT, TELL_ELI_SPOT, LIE_ELI_SPOT, POLICE_SPOT],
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
export const QUIET_SPOT: Interactable = { id: 'keepQuiet', x: ELI_LOT_AT.x, z: ELI_LOT_AT.z, r: 1.9, note: 'quiet' }
export const REPORT_SPOT: Interactable = { id: 'reportEli', x: -2.2, z: 4.5, r: 2.0, note: 'report' }
export const LEVERAGE_SPOT: Interactable = { id: 'holdLeverage', x: -3.0, z: -2.0, r: 2.0, note: 'leverage' }

export const lotSpot = (s: State, id: string, staged?: string): boolean => {
  if (place(s) !== 'hospitalLot') return false
  if (staged === 'a3_eli_lot_trust' || staged === 'a3_eli_lot_guarded') {
    return id === QUIET_SPOT.id || id === REPORT_SPOT.id || id === LEVERAGE_SPOT.id
  }
  return id === ELI_LOT_SPOT.id
}

// Pole lamps in the lot: the primary east lamp drives lighting.ts's omni light and 4 m ice-fog halo; a second lamp
// stands across the lot on the west side.
export const LOT_LAMP_AT = vec(5.5, -2.5)
export const LOT_LAMP_HEAD = 4.6
export const LOT_LAMPS = [LOT_LAMP_AT, vec(-5.5, 4.5)] as const

// 1950s-60s vehicles parked along the west and east rows of the lot, noses toward the center aisle (`noseDir` is +1
// facing east, -1 facing west), each on a block-heater plug-in post; two sit idling in the -40°F air with exhaust
// plumes rising into the ice fog.
export type LotVehicle = Readonly<{
  id: string
  kind: 'sedan' | 'wagon' | 'pickup'
  x: number
  z: number
  noseDir: 1 | -1
  color: string
  idling?: boolean
}>

export const LOT_VEHICLES: readonly LotVehicle[] = [
  { id: 'sedan_west_north', kind: 'sedan', x: -7.4, z: -2.5, noseDir: 1, color: '#3b4a58', idling: true },
  { id: 'wagon_west_mid', kind: 'wagon', x: -7.4, z: 1.8, noseDir: 1, color: '#6a3c34' },
  { id: 'pickup_west_south', kind: 'pickup', x: -7.4, z: 5.6, noseDir: 1, color: '#4a5544' },
  { id: 'sedan_east_north', kind: 'sedan', x: 7.8, z: -0.5, noseDir: -1, color: '#8a7a5c' },
  { id: 'sedan_east_south', kind: 'sedan', x: 7.8, z: 4.2, noseDir: -1, color: '#44524a', idling: true },
]

const CAR_L = 4.5
const CAR_W = 1.85

const vehicleProps = (v: LotVehicle): readonly Prop[] => {
  const cabW = v.kind === 'wagon' ? 3.0 : v.kind === 'pickup' ? 1.55 : 2.3
  const cabX = v.kind === 'pickup' ? v.x + v.noseDir * 0.45 : v.x - v.noseDir * 0.18
  const wheelY = 0
  const base: Prop[] = [
    // Lower body hull, solid for collision.
    { box: { x: v.x, z: v.z, w: CAR_L, d: CAR_W }, h: 0.88, y: 0.24, color: v.color, solid: true, occludes: true },
    // Greenhouse cabin.
    { box: { x: cabX, z: v.z, w: cabW, d: CAR_W - 0.2 }, h: 0.54, y: 1.12, color: v.color },
    // Chrome/steel front and rear bumpers.
    { box: { x: v.x + v.noseDir * (CAR_L / 2 + 0.06), z: v.z, w: 0.12, d: CAR_W - 0.1 }, h: 0.18, y: 0.34, color: '#9c9e9a' },
    { box: { x: v.x - v.noseDir * (CAR_L / 2 + 0.06), z: v.z, w: 0.12, d: CAR_W - 0.1 }, h: 0.18, y: 0.34, color: '#9c9e9a' },
    // Four wheels.
    { box: { x: v.x - 1.35, z: v.z - 0.82, w: 0.62, d: 0.22 }, h: 0.56, y: wheelY, color: '#242422', shape: 'cylinder' },
    { box: { x: v.x + 1.35, z: v.z - 0.82, w: 0.62, d: 0.22 }, h: 0.56, y: wheelY, color: '#242422', shape: 'cylinder' },
    { box: { x: v.x - 1.35, z: v.z + 0.82, w: 0.62, d: 0.22 }, h: 0.56, y: wheelY, color: '#242422', shape: 'cylinder' },
    { box: { x: v.x + 1.35, z: v.z + 0.82, w: 0.62, d: 0.22 }, h: 0.56, y: wheelY, color: '#242422', shape: 'cylinder' },
    // Snow cap on the roof and hood (flat: no shadows).
    { box: { x: cabX, z: v.z, w: cabW - 0.1, d: CAR_W - 0.3 }, h: 0.08, y: 1.66, color: snow, flat: true },
    { box: { x: v.x + v.noseDir * 1.45, z: v.z, w: 1.3, d: CAR_W - 0.25 }, h: 0.06, y: 1.12, color: snow, flat: true },
  ]
  if (v.kind === 'pickup') {
    // Snow drifted inside the open pickup bed.
    base.push({ box: { x: v.x - v.noseDir * 1.15, z: v.z, w: 1.9, d: CAR_W - 0.3 }, h: 0.18, y: 0.96, color: snowShade, flat: true })
  }
  return base
}

const heaterPostProps = (v: LotVehicle): readonly Prop[] => {
  const grilleX = v.x + v.noseDir * (CAR_L / 2)
  const postX = grilleX + v.noseDir * 0.55
  const cordX = (grilleX + postX) / 2
  return [
    // Steel block-heater pipe post and duplex outlet box.
    { box: { x: postX, z: v.z, w: 0.14, d: 0.14 }, h: 1.05, color: post, solid: true },
    { box: { x: postX, z: v.z, w: 0.22, d: 0.16 }, h: 0.18, y: 0.92, color: '#5a5c5e' },
    // Heavy black rubber block-heater cord running to the front grille.
    { box: { x: cordX, z: v.z, w: Math.abs(postX - grilleX), d: 0.04 }, h: 0.04, y: 0.68, color: cord, flat: true },
  ]
}

// Frozen water-vapor exhaust plumes rising vertically from idling tailpipes at forty below (flat: no shadows).
const exhaustPlumeProps = (v: LotVehicle): readonly Prop[] => {
  const tailX = v.x - v.noseDir * (CAR_L / 2 + 0.18)
  const tailZ = v.z + v.noseDir * 0.42
  return [
    { box: { x: tailX, z: tailZ, w: 0.36, d: 0.36 }, h: 0.7, y: 0.24, color: '#d4dce2', shape: 'cylinder', flat: true },
    { box: { x: tailX - v.noseDir * 0.14, z: tailZ, w: 0.7, d: 0.7 }, h: 0.95, y: 0.94, color: '#dfe6ec', shape: 'cylinder', flat: true },
    { box: { x: tailX - v.noseDir * 0.3, z: tailZ, w: 1.15, d: 1.15 }, h: 1.25, y: 1.89, color: '#e8eef2', shape: 'cylinder', flat: true },
  ]
}

const poleLampProps = (at: (typeof LOT_LAMPS)[number]): readonly Prop[] => {
  const armDir = at.x >= 0 ? -1 : 1
  return [
    { box: { x: at.x, z: at.z, w: 0.16, d: 0.16 }, h: LOT_LAMP_HEAD, color: post, shape: 'cylinder', solid: true },
    { box: { x: at.x + armDir * 0.24, z: at.z, w: 0.48, d: 0.08 }, h: 0.08, y: LOT_LAMP_HEAD - 0.14, color: post },
    { box: { x: at.x + armDir * 0.42, z: at.z, w: 0.42, d: 0.3 }, h: 0.18, y: LOT_LAMP_HEAD - 0.22, color: sodiumGlow, glow: true },
  ]
}

export const lotPieces: Readonly<Record<string, readonly Prop[]>> = {
  // St. Joseph's brick hospital facade, projecting entrance portico, concrete steps, and two floors of lit windows.
  brickHospital: [
    { box: { x: 0, z: -LOT_D / 2, w: LOT_W, d: 1.6 }, h: 6.2, color: brick, solid: true, occludes: true },
    { box: { x: 0, z: -LOT_D / 2 + 0.82, w: LOT_W, d: 0.16 }, h: 0.45, color: concrete },
    // Snow-laden roof parapet.
    { box: { x: 0, z: -LOT_D / 2, w: LOT_W + 0.2, d: 1.8 }, h: 0.26, y: 6.2, color: snow, flat: true },
    // Brick entrance portico canopy, snow cap, and flanking brick piers.
    { box: { x: 0, z: -LOT_D / 2 + 1.55, w: 3.8, d: 1.6 }, h: 0.28, y: 2.75, color: brickDark },
    { box: { x: 0, z: -LOT_D / 2 + 1.55, w: 3.9, d: 1.7 }, h: 0.16, y: 3.03, color: snow, flat: true },
    { box: { x: -1.65, z: -LOT_D / 2 + 2.1, w: 0.42, d: 0.42 }, h: 2.75, color: brick, solid: true },
    { box: { x: 1.65, z: -LOT_D / 2 + 2.1, w: 0.42, d: 0.42 }, h: 2.75, color: brick, solid: true },
    // Concrete entry steps, double doors, lit transom, and entrance globe lamp under the canopy.
    { box: { x: 0, z: -LOT_D / 2 + 1.5, w: 2.8, d: 1.3 }, h: 0.18, color: concrete, flat: true },
    { box: { x: 0, z: -LOT_D / 2 + 0.85, w: 1.7, d: 0.14 }, h: 2.3, color: '#3b2e24' },
    { box: { x: 0, z: -LOT_D / 2 + 0.9, w: 1.25, d: 0.08 }, h: 0.26, y: 2.45, color: '#ffd9a0', glow: true },
    { box: { x: 0, z: -LOT_D / 2 + 1.75, w: 0.24, d: 0.24 }, h: 0.22, y: 2.52, color: '#ffd9a0', shape: 'cylinder', glow: true },
    // Ground-floor and second-floor lit hospital windows with concrete sills.
    ...[-8.5, -5.0, 5.0, 8.5].flatMap((x): readonly Prop[] => [
      { box: { x, z: -LOT_D / 2 + 0.85, w: 1.6, d: 0.08 }, h: 1.3, y: 1.7, color: '#ffe0b0', glow: true },
      { box: { x, z: -LOT_D / 2 + 0.88, w: 1.75, d: 0.14 }, h: 0.1, y: 1.6, color: concrete },
      { box: { x, z: -LOT_D / 2 + 0.85, w: 1.6, d: 0.08 }, h: 1.25, y: 4.1, color: '#ffe0b0', glow: true },
      { box: { x, z: -LOT_D / 2 + 0.88, w: 1.75, d: 0.14 }, h: 0.1, y: 4.0, color: concrete },
    ]),
  ],
  // Plowed snowbanks framing the south, west and east edges of the lot, plus layered drifts.
  snowBanks: [
    { box: { x: 0, z: LOT_D / 2 + 0.5, w: LOT_W + 2, d: 1.4 }, h: 1.1, color: snow, solid: true },
    { box: { x: -LOT_W / 2 - 0.5, z: 0, w: 1.4, d: LOT_D + 2 }, h: 1.05, color: snow, solid: true },
    { box: { x: LOT_W / 2 + 0.5, z: 0, w: 1.4, d: LOT_D + 2 }, h: 1.05, color: snow, solid: true },
    // Plowed ridges and corner drifts (non-solid, flat to avoid shadow cost).
    { box: { x: 0, z: LOT_D / 2 - 0.1, w: LOT_W - 2, d: 0.9 }, h: 0.55, color: snowShade, flat: true },
    { box: { x: -10.8, z: 7.8, w: 2.2, d: 2.0 }, h: 1.35, color: snow, flat: true },
    { box: { x: 10.8, z: 7.8, w: 2.2, d: 2.0 }, h: 1.35, color: snow, flat: true },
    { box: { x: -10.6, z: -6.8, w: 2.0, d: 1.6 }, h: 0.9, color: snowShade, flat: true },
    { box: { x: 10.6, z: -6.8, w: 2.0, d: 1.6 }, h: 0.9, color: snowShade, flat: true },
  ],
  // Plugged-in 1950s-60s vehicles parked along both sides of the lot.
  vehicles: LOT_VEHICLES.flatMap(vehicleProps),
  // Block-heater plug-in posts and cords for every vehicle, plus one open-stall post.
  blockHeaterPosts: [
    ...LOT_VEHICLES.flatMap(heaterPostProps),
    { box: { x: 5.0, z: -5.2, w: 0.14, d: 0.14 }, h: 1.05, color: post, solid: true },
    { box: { x: 5.0, z: -5.2, w: 0.22, d: 0.16 }, h: 0.18, y: 0.92, color: '#5a5c5e' },
  ],
  // Lot pole lamps casting sodium light into the forty-below ice fog.
  poleLamps: LOT_LAMPS.flatMap(poleLampProps),
  // Idling exhaust plumes rising from the running cars in the forty-below air.
  exhaustPlumes: LOT_VEHICLES.filter((v) => v.idling).flatMap(exhaustPlumeProps),
}

const lotProps: readonly Prop[] = Object.values(lotPieces).flat()

const lotFigures: readonly Figure[] = [{ id: 'eli', cast: 'eli', at: ELI_LOT_AT, facing: Math.PI, height: 1.8 }]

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
  spots: [ELI_LOT_SPOT, QUIET_SPOT, REPORT_SPOT, LEVERAGE_SPOT],
}
