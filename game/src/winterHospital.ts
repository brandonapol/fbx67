import type { State } from '../../text-game/src/types.ts'
import { place } from '../../text-game/src/story.ts'
import { handFor } from './letters.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Interactable } from './world.ts'
import { vec } from './world.ts'
import { pickup1967, placeVehicle, sedan1967 } from './vehicles.ts'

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
// Seated on the east edge of his mattress facing east into the open aisle so his shins and boots clear the solid bed.
export const JAKE_SEAT_AT = vec(JAKE_BED_AT.x + 0.42, JAKE_BED_AT.z + 0.1)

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

const FLOOR_Y = 0.02
const plaster = '#c9c2b2'
const frame = '#d8d6cc'
const steel = '#9fa39e'
const steelDark = '#5d6260'
const brass = '#b59244'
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
  texture: 'textures/plank-siding-albedo.webp',
  tile: [Math.max(1, Math.round(Math.max(w, d) / 2.4)), 1.5],
  roughness: 0.84,
  solid: true,
  occludes: true,
})

const bed = (x: number, z: number): readonly Prop[] => [
  // Steel frame and institutional mattress.
  { box: { x, z, w: 0.95, d: 2.0 }, h: 0.5, color: frame, roughness: 0.62, solid: true },
  // Tubular steel headboard and footboard.
  { box: { x, z: z - 0.98, w: 0.95, d: 0.05 }, h: 1.05, color: steel, metalness: 0.48, roughness: 0.44 },
  { box: { x, z: z + 0.98, w: 0.95, d: 0.05 }, h: 0.78, color: steel, metalness: 0.48, roughness: 0.44 },
  // Folded wool blanket, turn-down band, and linen pillow.
  { box: { x, z: z + 0.1, w: 0.86, d: 1.5 }, h: 0.08, y: 0.5, color: blanket, roughness: 0.92 },
  { box: { x, z: z + 0.72, w: 0.82, d: 0.32 }, h: 0.1, y: 0.54, color: '#4b5864', roughness: 0.92 },
  { box: { x, z: z - 0.7, w: 0.65, d: 0.35 }, h: 0.12, y: 0.5, color: linen, roughness: 0.9 },
  // Metal chart clipboard hung at the footboard with paper sheet.
  { box: { x, z: z + 1.02, w: 0.24, d: 0.03 }, h: 0.3, y: 0.46, color: steel, metalness: 0.45, roughness: 0.44 },
  { box: { x, z: z + 1.04, w: 0.19, d: 0.01 }, h: 0.24, y: 0.48, color: '#ebe4d2', roughness: 0.88 },
]

export const wardPieces: Readonly<Record<string, readonly Prop[]>> = {
  // Institutional linoleum floor slab, baseboard, and protective corridor chair-rail trim.
  floorAndTrim: [
    {
      box: { x: 0, z: 0, w: WARD_W - 0.25, d: WARD_D - 0.25 },
      h: FLOOR_Y,
      color: '#9e9b8f',
      texture: 'textures/flooded-linoleum-albedo.webp',
      tile: [5, 4],
      roughness: 0.7,
      flat: true,
    },
    // Protective corridor chair-rail along north, west, east, and south walls (clear of south doorway).
    { box: { x: 0, z: -WARD_D / 2 + 0.145, w: WARD_W - 0.28, d: 0.04 }, h: 0.08, y: 1.04, color: '#6e685c', roughness: 0.76 },
    { box: { x: -WARD_W / 2 + 0.145, z: 0, w: 0.04, d: WARD_D - 0.28 }, h: 0.08, y: 1.04, color: '#6e685c', roughness: 0.76 },
    { box: { x: WARD_W / 2 - 0.145, z: 0, w: 0.04, d: WARD_D - 0.28 }, h: 0.08, y: 1.04, color: '#6e685c', roughness: 0.76 },
    { box: { x: -3.46, z: WARD_D / 2 - 0.145, w: 4.84, d: 0.04 }, h: 0.08, y: 1.04, color: '#6e685c', roughness: 0.76 },
    { box: { x: 3.46, z: WARD_D / 2 - 0.145, w: 4.84, d: 0.04 }, h: 0.08, y: 1.04, color: '#6e685c', roughness: 0.76 },
    // Dark institutional baseboard along the wall perimeter.
    { box: { x: 0, z: -WARD_D / 2 + 0.14, w: WARD_W - 0.28, d: 0.03 }, h: 0.12, y: FLOOR_Y, color: '#4b4842', roughness: 0.8 },
    { box: { x: -WARD_W / 2 + 0.14, z: 0, w: 0.03, d: WARD_D - 0.28 }, h: 0.12, y: FLOOR_Y, color: '#4b4842', roughness: 0.8 },
    { box: { x: WARD_W / 2 - 0.14, z: 0, w: 0.03, d: WARD_D - 0.28 }, h: 0.12, y: FLOOR_Y, color: '#4b4842', roughness: 0.8 },
  ],
  // Brick vestibule jambs and lintel framing the south doorway, with tracked snow on the mat and winter parkas hung by it.
  brickEntrance: [
    { box: { x: -0.92, z: WARD_D / 2 - 0.14, w: 0.26, d: 0.32 }, h: 2.4, color: brick, roughness: 0.86, solid: true },
    { box: { x: 0.92, z: WARD_D / 2 - 0.14, w: 0.26, d: 0.32 }, h: 2.4, color: brick, roughness: 0.86, solid: true },
    { box: { x: 0, z: WARD_D / 2 - 0.14, w: 2.1, d: 0.32 }, h: 0.35, y: 2.4, color: brickDark, roughness: 0.86 },
    { box: { x: 0, z: WARD_D / 2 - 0.55, w: 1.4, d: 0.7 }, h: 0.02, y: FLOOR_Y, color: '#3a3834', roughness: 0.88, flat: true },
    { box: { x: 0.15, z: WARD_D / 2 - 0.65, w: 0.6, d: 0.4 }, h: 0.025, y: FLOOR_Y, color: snow, roughness: 0.9, flat: true },
    // Coat rack with heavy winter parkas east of the doorway.
    { box: { x: 2.4, z: WARD_D / 2 - 0.45, w: 0.12, d: 0.12 }, h: 1.75, color: wood, shape: 'cylinder', roughness: 0.72, solid: true },
    { box: { x: 2.35, z: WARD_D / 2 - 0.45, w: 0.42, d: 0.22 }, h: 0.72, y: 0.95, color: '#4a5244', roughness: 0.92 },
    { box: { x: 2.55, z: WARD_D / 2 - 0.45, w: 0.38, d: 0.2 }, h: 0.68, y: 0.98, color: '#5a4a3a', roughness: 0.92 },
  ],
  // Frosted winter windows along the north wall, sills, mullions, and cast-iron steam radiators under them.
  windowsAndRadiators: [-3.2, 0, 3.2].flatMap((x): readonly Prop[] => [
    {
      box: { x, z: -WARD_D / 2 + 0.14, w: 1.8, d: 0.05 },
      h: 1.3,
      y: 1.1,
      color: frost,
      roughness: 0.42,
      glow: true,
      ...(x === 0 ? { light: { color: '#bfd8ec', intensity: 0.55, range: 6.5, offsetY: -0.1 } } : {}),
    },
    { box: { x, z: -WARD_D / 2 + 0.17, w: 0.05, d: 0.04 }, h: 1.3, y: 1.1, color: '#5e5a52', roughness: 0.78 },
    { box: { x, z: -WARD_D / 2 + 0.17, w: 1.86, d: 0.05 }, h: 0.06, y: 2.4, color: '#5e5a52', roughness: 0.78 },
    {
      box: { x, z: -WARD_D / 2 + 0.2, w: 1.9, d: 0.14 },
      h: 0.08,
      y: 1.04,
      color: concrete,
      texture: 'textures/flood-concrete-albedo.webp',
      tile: [1, 1],
      roughness: 0.86,
    },
    // Cast-iron steam radiator manifold, fin bank, wall-pier riser pipe, horizontal supply stub, and brass shutoff valve.
    { box: { x, z: -WARD_D / 2 + 0.3, w: 1.2, d: 0.22 }, h: 0.65, color: '#787a74', metalness: 0.48, roughness: 0.52, solid: true },
    { box: { x, z: -WARD_D / 2 + 0.32, w: 1.14, d: 0.18 }, h: 0.06, y: 0.62, color: '#6a6c66', metalness: 0.5, roughness: 0.5 },
    { box: { x: x - 1.18, z: -WARD_D / 2 + 0.28, w: 0.055, d: 0.055 }, h: 2.8, color: steelDark, shape: 'cylinder', metalness: 0.5, roughness: 0.48 },
    { box: { x: x - 0.89, z: -WARD_D / 2 + 0.28, w: 0.58, d: 0.045 }, h: 0.045, y: 0.14, color: steelDark, metalness: 0.5, roughness: 0.48 },
    { box: { x: x - 0.64, z: -WARD_D / 2 + 0.3, w: 0.07, d: 0.07 }, h: 0.035, y: 0.16, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
  ]),
  // Ward beds along the north wall: Jake's, Wade's, and a spare.
  beds: [...bed(JAKE_BED_AT.x, JAKE_BED_AT.z), ...bed(0.6, -3.1), ...bed(3.8, -3.1)],
  // Bedside rolling tables with water carafes, cups, and metal clipboards, plus an IV stand by Jake's bed.
  bedside: [
    ...[-1.6, 1.6, 4.8].flatMap((x): readonly Prop[] => [
      { box: { x, z: -3.6, w: 0.45, d: 0.45 }, h: 0.65, color: frame, metalness: 0.25, roughness: 0.54, solid: true },
      { box: { x, z: -3.6, w: 0.5, d: 0.5 }, h: 0.03, y: 0.65, color: steel, metalness: 0.32, roughness: 0.46 },
      { box: { x: x - 0.1, z: -3.6, w: 0.14, d: 0.14 }, h: 0.22, y: 0.68, color: '#e4e2da', shape: 'cylinder', roughness: 0.38 },
      { box: { x: x + 0.08, z: -3.52, w: 0.08, d: 0.08 }, h: 0.1, y: 0.68, color: '#d8d6cc', shape: 'cylinder', roughness: 0.42 },
      { box: { x: x + 0.12, z: -3.72, w: 0.18, d: 0.22 }, h: 0.016, y: 0.68, color: steel, metalness: 0.45, roughness: 0.44 },
    ]),
    { box: { x: -1.95, z: -2.55, w: 0.05, d: 0.05 }, h: 1.85, color: steel, shape: 'cylinder', metalness: 0.6, roughness: 0.38 },
    { box: { x: -1.95, z: -2.55, w: 0.14, d: 0.14 }, h: 0.22, y: 1.6, color: '#c9d2cf', shape: 'cylinder', roughness: 0.38 },
  ],
  // Overhead privacy curtain tracks with ceiling drop rods and gathered curtains tied back at the north wall.
  curtainRails: [-1.0, 2.2].flatMap((x): readonly Prop[] => [
    { box: { x, z: -3.1, w: 0.04, d: 2.3 }, h: 0.04, y: 2.4, color: steel, metalness: 0.55, roughness: 0.42 },
    { box: { x, z: -4.15, w: 0.025, d: 0.025 }, h: 0.6, y: 2.4, color: steel, shape: 'cylinder', metalness: 0.55, roughness: 0.42 },
    { box: { x, z: -2.05, w: 0.025, d: 0.025 }, h: 0.6, y: 2.4, color: steel, shape: 'cylinder', metalness: 0.55, roughness: 0.42 },
    { box: { x, z: -4.15, w: 0.18, d: 0.24 }, h: 1.82, y: 0.56, color: '#cfd4ce', roughness: 0.92 },
  ]),
  // Nurses' station counter on the west side with Mama's letter, chart ledger, warm desk lamp, and chair.
  desk: [
    {
      box: { x: -4.2, z: 1.8, w: 1.5, d: 0.75 },
      h: 0.8,
      color: wood,
      texture: 'textures/plank-siding-albedo.webp',
      tile: [2, 1],
      roughness: 0.74,
      solid: true,
      occludes: true,
    },
    {
      box: { x: -4.2, z: 1.8, w: 1.58, d: 0.82 },
      h: 0.04,
      y: 0.8,
      color: '#73573d',
      texture: 'textures/wood-floor-albedo.webp',
      tile: [2, 1],
      roughness: 0.6,
    },
    { box: { x: -4.0, z: 1.75, w: 0.24, d: 0.16 }, h: 0.02, y: 0.84, color: '#efe6cf', roughness: 0.88 },
    { box: { x: -4.32, z: 1.85, w: 0.3, d: 0.22 }, h: 0.04, y: 0.84, color: '#3b3226', roughness: 0.84 },
    // Warm shaded nurses' desk lamp with practical point light.
    { box: { x: -4.6, z: 1.6, w: 0.14, d: 0.14 }, h: 0.03, y: 0.84, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
    { box: { x: -4.6, z: 1.6, w: 0.03, d: 0.03 }, h: 0.24, y: 0.87, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
    { box: { x: -4.6, z: 1.6, w: 0.22, d: 0.22 }, h: 0.11, y: 1.08, color: '#385c48', shape: 'cone', roughness: 0.44 },
    {
      box: { x: -4.6, z: 1.6, w: 0.12, d: 0.12 },
      h: 0.06,
      y: 1.04,
      color: '#ffd9a0',
      shape: 'cylinder',
      glow: true,
      light: { color: '#ffb868', intensity: 1.45, range: 5.5, offsetY: -0.06 },
    },
    { box: { x: -4.2, z: 2.55, w: 0.46, d: 0.46 }, h: 0.46, color: wood, roughness: 0.72, solid: true },
    { box: { x: -4.2, z: 2.75, w: 0.46, d: 0.06 }, h: 0.45, y: 0.46, color: wood, roughness: 0.72 },
  ],
  // Medical supply cabinet against the east wall.
  cabinet: [
    { box: { x: 5.55, z: 0.8, w: 0.55, d: 1.4 }, h: 1.55, color: frame, metalness: 0.28, roughness: 0.48, solid: true, occludes: true },
    { box: { x: 5.55, z: 0.6, w: 0.32, d: 0.42 }, h: 0.14, y: 1.55, color: steel, metalness: 0.55, roughness: 0.4 },
    { box: { x: 5.55, z: 1.15, w: 0.12, d: 0.12 }, h: 0.22, y: 1.55, color: '#6a4a24', shape: 'cylinder', roughness: 0.38 },
  ],
  // Recessed ceiling ward fixtures with warm practical lights.
  ceilingLights: [-2, 2].flatMap((x): readonly Prop[] => [
    { box: { x, z: 0, w: 0.52, d: 0.52 }, h: 0.05, y: 2.9, color: steelDark, metalness: 0.45, roughness: 0.46 },
    {
      box: { x, z: 0, w: 0.4, d: 0.4 },
      h: 0.06,
      y: 2.84,
      color: '#ffe4c4',
      glow: true,
      light: { color: '#ffd8a8', intensity: 1.65, range: 8.5, offsetY: -0.15 },
    },
  ]),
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
    at: JAKE_SEAT_AT,
    facing: Math.PI / 2,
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
  const heading = v.noseDir === 1 ? 'east' : 'west'
  const local =
    v.kind === 'pickup'
      ? pickup1967({
          paint: v.color,
          length: CAR_L,
          width: CAR_W,
          solid: true,
          occludes: true,
          snowCap: true,
          load: 'snow',
          lightsOn: Boolean(v.idling),
        })
      : sedan1967({
          paint: v.color,
          length: CAR_L,
          width: CAR_W,
          solid: true,
          occludes: true,
          snowCap: true,
          wagon: v.kind === 'wagon',
          lightsOn: Boolean(v.idling),
        })
  return placeVehicle(local, vec(v.x, v.z), heading)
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

// Tailpipe + subtle translucent frozen-vapor puffs for idling vehicles at forty below; live rising plumes are also
// animated by render.ts via HOSPITAL_LOT_EXHAUST.
export const HOSPITAL_LOT_EXHAUST = LOT_VEHICLES.filter((v) => v.idling).map((v) => ({
  at: [v.x - v.noseDir * (CAR_L / 2 + 0.16), 0.28, v.z + v.noseDir * 0.42] as const,
  drift: [-v.noseDir * 0.55, 1.6, 0.08] as const,
  scale: 0.95,
}))

const exhaustPlumeProps = (v: LotVehicle): readonly Prop[] => {
  const tailX = v.x - v.noseDir * (CAR_L / 2 + 0.1)
  const tailZ = v.z + v.noseDir * 0.42
  return [
    // Clean steel exhaust tailpipe
    {
      box: { x: tailX, z: tailZ, w: 0.1, d: 0.1 },
      h: 0.22,
      y: 0.22,
      color: '#5c6064',
      shape: 'cylinder',
      roughness: 0.55,
      metalness: 0.25,
      flat: true,
      rot: [0, 0, 90],
    },
    // Subtle translucent exhaust vapor puffs (replacing opaque stacked cylinders)
    {
      box: { x: tailX - v.noseDir * 0.18, z: tailZ, w: 0.34, d: 0.34 },
      h: 0.38,
      y: 0.32,
      color: '#dce4ea',
      shape: 'cylinder',
      roughness: 0.9,
      opacity: 0.22,
      flat: true,
    },
    {
      box: { x: tailX - v.noseDir * 0.34, z: tailZ, w: 0.56, d: 0.56 },
      h: 0.55,
      y: 0.72,
      color: '#e6edf2',
      shape: 'cylinder',
      roughness: 0.9,
      opacity: 0.12,
      flat: true,
    },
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
