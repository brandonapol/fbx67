import type { Place, SceneId, State } from '../../text-game/src/types.ts'
import type { Prop, Space } from './levels.ts'
import type { Box, Interactable, Vec } from './world.ts'
import { blocked, vec } from './world.ts'
import { placeVehicle, sedan1967 } from './vehicles.ts'
import { scenesAt } from './actTransitions.ts'
import type { Rect } from './downtown.ts'
import { gaps } from './downtown.ts'

// Eielson Air Force Base, fall and winter 1967, as a gray box off docs/base-map.md: the gate, the gate road, Dorm
// Street and Flight Line Road; Wade's dormitory with his room, the squadron building with the duty desk and the
// Major's office, the photo lab with its records room, and the hangar, all walkable from one to the next with no cut;
// the dining hall, the pass office and the munitions igloos as closed masses. Every coordinate is a world coordinate
// off the base map: meters, x east, z south, origin at the gate shack. The ground is flat at y 0 and every building
// floor is a deck at y 0.3.
//
// Pass 1 draws the walkable buildings one storey high and roofless, so the camera can follow Wade inside; their full
// height, the snow and the plow berms are later passes. A scene's text and its gates stay in the text
// build; the missions played on the base read them in their own files, and the two beats that are only a talk or a walk
// (the Major's morning, Wade back in his room) have their spots here.

export const PLAY: Rect = [-20, 340, -140, 140]

export const CENTER = vec((PLAY[0] + PLAY[1]) / 2, (PLAY[2] + PLAY[3]) / 2)

export const SIZE = { w: PLAY[1] - PLAY[0], d: PLAY[3] - PLAY[2] } as const

export const FLOOR = 0.3

const WALL_H = 3
const WALL_T = 0.2
export const DOOR_W = 1.2
const DOOR_H = 2.1

const color = {
  ground: '#7d7a70',
  paved: '#4b4b4d',
  gravel: '#857d6d',
  walk: '#a19d94',
  lot: '#6c665a',
  apron: '#8e8c86',
  block: '#a6a397',
  dorm: '#9c9a8c',
  lab: '#8f9a96',
  steel: '#7f8a8e',
  floor: '#6e6b62',
  door: '#2c2622',
  fence: '#5f5d58',
  wood: '#5b3e28',
  locker: '#4f5a4a',
  bunk: '#5d6f7f',
  metal: '#5e6264',
  lamp: '#ffc27a',
  safelight: '#c4302b',
  igloo: '#b9b8ae',
  backdrop: '#77756f',
} as const

const box = (r: Rect): Box => ({ x: (r[0] + r[1]) / 2, z: (r[2] + r[3]) / 2, w: r[1] - r[0], d: r[3] - r[2] })

const solid = (r: Rect, h: number, c: string, y?: number): Prop => ({ box: box(r), h, color: c, solid: true, occludes: true, ...(y === undefined ? {} : { y }) })

const low = (r: Rect, h: number, c: string, y = FLOOR): Prop => ({ box: box(r), h, y, color: c, solid: true })

const flat = (r: Rect, h: number, c: string): Prop => ({ box: box(r), h, color: c, flat: true })

const glow = (r: Rect, h: number, y: number, c: string = color.lamp): Prop => ({ box: box(r), h, y, color: c, glow: true })

// The doors Wade walks through. Each is a 1.2 m gap in the wall it sits on, cut by the wall builders below, with a
// lintel over it and a dark threshold: `along` is the axis that wall runs on. A door is open in pass 1; who locks
// which door when is the missions' business.
export type Door = Readonly<{ id: string; at: Vec; along: 'x' | 'z' }>

export const doors: readonly Door[] = [
  { id: 'dormFront', at: vec(60, -30), along: 'x' },
  { id: 'dormSide', at: vec(90, -62), along: 'z' },
  { id: 'wadesRoom', at: vec(86, -54), along: 'x' },
  { id: 'squadronFront', at: vec(160, -40), along: 'x' },
  { id: 'squadronBack', at: vec(130, -58), along: 'z' },
  { id: 'dutyDesk', at: vec(160, -56), along: 'x' },
  { id: 'majorsOffice', at: vec(182, -60), along: 'x' },
  { id: 'labFront', at: vec(160, 30), along: 'x' },
  { id: 'labHall', at: vec(165, 40), along: 'x' },
  { id: 'darkroom', at: vec(160, 46), along: 'z' },
  { id: 'photoRecords', at: vec(170, 52), along: 'x' },
  { id: 'labBack', at: vec(190, 62), along: 'z' },
  { id: 'hangar', at: vec(262, -108), along: 'z' },
]

const span = (d: Door): readonly [number, number] => {
  const c = d.along === 'x' ? d.at.x : d.at.z
  return [c - DOOR_W / 2, c + DOOR_W / 2]
}

// A wall along x at z, from x0 to x1, with every door on that line cut out.
const wallX = (z: number, x0: number, x1: number, c: string): readonly Prop[] =>
  gaps(x0, x1, doors.filter((d) => d.along === 'x' && d.at.z === z).map(span)).map(([a, b]) =>
    solid([a, b, z - WALL_T / 2, z + WALL_T / 2], WALL_H, c),
  )

// A wall along z at x, from z0 to z1, with every door on that line cut out.
const wallZ = (x: number, z0: number, z1: number, c: string): readonly Prop[] =>
  gaps(z0, z1, doors.filter((d) => d.along === 'z' && d.at.x === x).map(span)).map(([a, b]) =>
    solid([x - WALL_T / 2, x + WALL_T / 2, a, b], WALL_H, c),
  )

const doorDressing = (d: Door): readonly Prop[] => {
  const [a, b] = span(d)
  const r: Rect = d.along === 'x' ? [a, b, d.at.z - WALL_T / 2, d.at.z + WALL_T / 2] : [d.at.x - WALL_T / 2, d.at.x + WALL_T / 2, a, b]
  return [
    { box: box(r), h: WALL_H - DOOR_H, y: DOOR_H, color: color.door },
    { box: box(r), h: 0.01, y: FLOOR, color: color.door, flat: true },
  ]
}

// A closed door drawn on the outside of a wall: a building the base map gives no interior.
const shut = (r: Rect): Prop => ({ box: box(r), h: DOOR_H, color: color.door })

// The four walls of a building's rectangle, and its floor.
const shell = (r: Rect, c: string): readonly Prop[] => [
  { box: box(r), h: FLOOR, color: color.floor, deck: true },
  ...wallX(r[2], r[0], r[1], c),
  ...wallX(r[3], r[0], r[1], c),
  ...wallZ(r[0], r[2], r[3], c),
  ...wallZ(r[1], r[2], r[3], c),
]

// Wade's dormitory, x 30..90, z -80..-30: the front door on the lot, a corridor north to the center hall, the hall
// east to the stair vestibule and the side door, and Wade's room at the east end with its window on the east wall.
// The other rooms are closed.
export const DORM: Rect = [30, 90, -80, -30]
export const WADES_ROOM: Rect = [82, 90, -54, -46]

const dorm: readonly Prop[] = [
  ...shell(DORM, color.dorm),
  ...wallZ(58, -54, -30, color.dorm),
  ...wallZ(62, -54, -30, color.dorm),
  ...wallX(-54, 30, 58, color.dorm),
  ...wallX(-54, 62, 90, color.dorm),
  ...wallX(-58, 30, 84, color.dorm),
  ...wallZ(84, -64, -58, color.dorm),
  ...wallX(-64, 84, 90, color.dorm),
  ...wallZ(82, -54, -46, color.dorm),
  ...wallX(-46, 82, 90, color.dorm),
  // Wade's room: two bunks on the west wall, the lockers, the desk under the window, the footlocker at the foot of
  // his bunk, the window itself.
  low([82.2, 83.2, -53.4, -51.4], 0.6, color.bunk),
  low([82.2, 83.2, -48.6, -46.6], 0.6, color.bunk),
  low([84.2, 85.8, -46.7, -46.2], 1.9, color.locker),
  low([86.2, 87.8, -46.7, -46.2], 1.9, color.locker),
  low([88.7, 89.7, -50.7, -49.3], 0.76, color.wood),
  low([83.4, 84.2, -48.3, -47.7], 0.45, color.wood),
  glow([89.82, 89.9, -50.6, -49.4], 1.0, FLOOR + 1.0, '#cfd9e0'),
  glow([85.9, 86.1, -50.1, -49.9], 0.1, FLOOR + 2.6),
]

// The dorm lot and its plug-in posts along z -27, one per stall.
const dormLot: readonly Prop[] = [
  flat([30, 90, -28, -8], 0.02, color.lot),
  ...Array.from({ length: 20 }, (_, i) => low([31.5 + 3 * i - 0.08, 31.5 + 3 * i + 0.08, -27.08, -26.92], 1.1, color.metal, 0)),
]

// The squadron building, x 130..190, z -80..-40: the entry with the duty desk, the hall the length of the building
// behind it, the Major's office at the hall's east end, the back door at its west end. The offices are closed.
export const SQUADRON: Rect = [130, 190, -80, -40]
export const MAJORS_OFFICE: Rect = [174, 190, -80, -60]

const LAB_CONCRETE_TEX = 'textures/flood-concrete-albedo.webp'
const LAB_LINOLEUM_TEX = 'textures/flooded-linoleum-albedo.webp'
const LAB_WALL_TEX = 'textures/courthouse-granite-albedo.webp'
const LAB_PLANK_TEX = 'textures/plank-siding-albedo.webp'
const LAB_WOOD_TEX = 'textures/wood-floor-albedo.webp'
const LAB_PRINT_TEX = 'textures/land-office-survey-photo.webp'
const PLAT_MAP_TEX = 'textures/land-office-plat.webp'

const tileFor = (p: Prop, sx: number, sy: number): readonly [number, number] => [
  Math.max(1, Math.round(Math.max(p.box.w, p.box.d) / sx)),
  Math.max(1, Math.round(p.h / sy)),
]

const graniteWall = (p: Prop, tint = '#9e9c92'): Prop => ({
  ...p,
  color: tint,
  roughness: 0.86,
  texture: LAB_WALL_TEX,
  tile: tileFor(p, 3, 2.5),
})

const plankWall = (p: Prop, tint = '#8a7a68'): Prop => ({
  ...p,
  color: tint,
  roughness: 0.82,
  texture: LAB_PLANK_TEX,
  tile: tileFor(p, 2.5, 2.5),
})

// A four-drawer steel filing cabinet's recessed front seams, brass pulls, and label holders on its south face.
const cabinetFront = (x0: number, x1: number, faceZ: number, skipTopSeam = false): readonly Prop[] => {
  const cx = (x0 + x1) / 2
  const seams = (skipTopSeam ? [0.34, 0.68] : [0.34, 0.68, 1.02]).map((dy): Prop => ({
    box: box([x0 + 0.04, x1 - 0.04, faceZ, faceZ + 0.015]),
    h: 0.02,
    y: FLOOR + dy,
    color: '#2e3438',
    roughness: 0.72,
    flat: true,
  }))
  const pulls = [0.16, 0.5, 0.84, 1.16].flatMap((dy): readonly Prop[] => [
    { box: box([cx - 0.08, cx + 0.08, faceZ, faceZ + 0.026]), h: 0.026, y: FLOOR + dy, color: '#b59652', roughness: 0.38, metalness: 0.58, flat: true },
    { box: box([cx - 0.075, cx + 0.075, faceZ, faceZ + 0.018]), h: 0.055, y: FLOOR + dy + 0.065, color: '#9c8346', roughness: 0.44, metalness: 0.5, flat: true },
    { box: box([cx - 0.055, cx + 0.055, faceZ + 0.016, faceZ + 0.022]), h: 0.036, y: FLOOR + dy + 0.074, color: '#ded6c0', roughness: 0.86, flat: true },
  ])
  return [...seams, ...pulls]
}

// The Major's office PBR interior dressing (x 174..190, z -80..-60): linoleum floor proud of FLOOR, mahogany desk
// with green blotter, folder stack, calendar, warm brass desk lamp (PropLight), steel filing cabinets, and framed
// Interior survey map on the north wall. Preserves all existing solid footprints, spawns, spots, and camera sightlines.
const DESK_TOP = FLOOR + 0.76
const majorsOfficeDressing: readonly Prop[] = [
  // Linoleum floor overlay proud of the deck (flat: true, non-solid so standAt remains FLOOR = 0.3).
  { box: box([174.2, 189.8, -79.8, -60.2]), h: 0.01, y: FLOOR + 0.01, color: '#8a867a', texture: LAB_LINOLEUM_TEX, tile: [5, 6], roughness: 0.76, flat: true },
  // Mahogany desk (preserves exact solid collision footprint [180.8, 183.2, -70.5, -69.5], h 0.76) + top lip.
  { ...low([180.8, 183.2, -70.5, -69.5], 0.76, '#5a3624'), texture: LAB_WOOD_TEX, tile: [2, 1], roughness: 0.68 },
  { box: box([180.74, 183.26, -70.54, -69.46]), h: 0.03, y: DESK_TOP - 0.01, color: '#4d2d1d', roughness: 0.64, flat: true },
  // Green desk blotter centered in front of the Major.
  { box: box([181.55, 182.45, -70.28, -69.68]), h: 0.012, y: DESK_TOP + 0.02, color: '#354f3c', roughness: 0.86, flat: true },
  // Manila folder stack and desk calendar on the east end of the desk.
  { box: box([182.6, 183.02, -70.22, -69.84]), h: 0.035, y: DESK_TOP + 0.02, color: '#d8caa4', roughness: 0.86, flat: true },
  { box: box([182.64, 182.98, -70.18, -69.88]), h: 0.025, y: DESK_TOP + 0.055, color: '#c8b48c', roughness: 0.86, flat: true },
  { box: box([182.66, 182.94, -69.78, -69.56]), h: 0.05, y: DESK_TOP + 0.02, color: '#e6decb', roughness: 0.88, flat: true },
  // Warm brass banker's desk lamp with green glass shade and practical PropLight on the west corner of the desk.
  { box: { x: 181.14, z: -70.18, w: 0.16, d: 0.16 }, h: 0.04, y: DESK_TOP + 0.02, color: '#b59652', shape: 'cylinder', roughness: 0.38, metalness: 0.62, flat: true },
  { box: { x: 181.14, z: -70.18, w: 0.035, d: 0.035 }, h: 0.28, y: DESK_TOP + 0.06, color: '#b59652', shape: 'cylinder', roughness: 0.38, metalness: 0.62, flat: true },
  { box: box([181.02, 181.26, -70.28, -70.08]), h: 0.085, y: DESK_TOP + 0.32, color: '#385c44', roughness: 0.42, flat: true },
  {
    box: { x: 181.14, z: -70.18, w: 0.09, d: 0.09 },
    h: 0.07,
    y: DESK_TOP + 0.25,
    color: '#ffd296',
    shape: 'cylinder',
    roughness: 0.4,
    glow: true,
    flat: true,
    light: { color: '#ffd296', intensity: 1.2, range: 9, offsetY: -0.05 },
  },
  // Overhead warm ceiling fixture lighting the office interior.
  {
    box: box([181.8, 182.2, -71.2, -70.8]),
    h: 0.08,
    y: FLOOR + 2.62,
    color: color.lamp,
    roughness: 0.45,
    glow: true,
    flat: true,
    light: { color: '#ffd9a0', intensity: 1.0, range: 12, offsetY: -0.2 },
  },
  // Primary steel filing cabinet (preserves exact solid footprint [185.6, 186.4, -78.3, -77.7] and PRY_MARKS clearance).
  { ...low([185.6, 186.4, -78.3, -77.7], 1.35, '#5a6264'), roughness: 0.52, metalness: 0.36 },
  ...cabinetFront(185.6, 186.4, -77.7, true),
  // Companion steel filing cabinets flush against the north wall, east of the window and clear of AT_CABINET.
  ...[186.8, 187.7].flatMap((cx): readonly Prop[] => [
    { box: box([cx - 0.4, cx + 0.4, -79.82, -79.22]), h: 1.35, y: FLOOR, color: '#565e60', roughness: 0.52, metalness: 0.36 },
    ...cabinetFront(cx - 0.4, cx + 0.4, -79.22),
  ]),
  // Framed Interior survey map on the north wall west of the window, visible behind Dekker.
  { box: box([175.8, 178.8, -79.88, -79.8]), h: 1.38, y: FLOOR + 1.12, color: '#4a2e1d', roughness: 0.72, flat: true },
  { box: box([175.9, 178.7, -79.8, -79.77]), h: 1.2, y: FLOOR + 1.21, color: '#e6dfc8', texture: PLAT_MAP_TEX, tile: [1, 1], roughness: 0.84, flat: true },
  // North office window.
  glow([180, 184, -79.9, -79.82], 1.0, FLOOR + 1.0, '#cfd9e0'),
]

const squadron: readonly Prop[] = [
  ...shell(SQUADRON, color.block).map((p) => (p.deck ? p : graniteWall(p))),
  ...wallZ(150, -56, -40, color.block),
  ...wallZ(170, -56, -40, color.block),
  ...wallX(-56, 130, 190, color.block),
  ...wallX(-60, 130, 174, color.block),
  ...wallX(-60, 174, 190, color.block).map((p) => plankWall(p)),
  ...wallZ(153, -80, -60, color.block),
  ...wallZ(174, -80, -60, color.block).map((p) => plankWall(p)),
  // The duty desk's window onto the hall, the counter, the desk, its lamp and the phone.
  glow([152, 158, -56.12, -55.88], 1.0, FLOOR + 1.0, '#e8dcc0'),
  low([151, 155, -52, -44], 1.05, color.wood),
  low([163, 167, -50, -46], 0.76, color.wood),
  glow([165.8, 166.2, -48.6, -48.2], 0.35, FLOOR + 0.76),
  low([164, 164.3, -49, -48.6], 0.12, '#1e1e1e', FLOOR + 0.76),
  // The closed office doors along the hall.
  shut([140, 141, -55.8, -55.7]),
  shut([163, 164, -60.3, -60.2]),
  shut([142, 143, -60.3, -60.2]),
  ...majorsOfficeDressing,
]

// The squadron lot, its posts along z -37, and the Major's staff car in the stall nearest the door.
const squadronLot: readonly Prop[] = [
  flat([130, 190, -38, -8], 0.02, color.lot),
  ...Array.from({ length: 20 }, (_, i) => low([131.5 + 3 * i - 0.08, 131.5 + 3 * i + 0.08, -37.08, -36.92], 1.1, color.metal, 0)),
  ...placeVehicle(sedan1967({ paint: '#2f3a48', length: 4.6, width: 2.0, solid: true }), vec(186, -30), 'north'),
]

// The photo lab, x 130..190, z 30..70: the counter inside the front door, the darkrooms west, the lab hall east, the
// records room behind it with the back door onto the service lane.
export const LAB: Rect = [130, 190, 30, 70]
export const RECORDS: Rect = [160, 190, 52, 70]

const labMasonry = (p: Prop): Prop => graniteWall(p, '#939c98')

const labPlank = (p: Prop): Prop => plankWall(p, '#8a928d')

const darkroomBench = (z: number): readonly Prop[] => {
  const top = FLOOR + 0.9
  return [
    // Stainless/slate darkroom sink bench (preserves exact solid collision footprint).
    { ...low([131, 139, z - 0.5, z + 0.5], 0.9, '#5e6567'), roughness: 0.56, metalness: 0.28 },
    // Three enamel developing trays (developer, stop bath, fixer) with dark chemical liquid surfaces.
    ...[132.5, 134.0, 135.5].flatMap((tx): readonly Prop[] => [
      { box: box([tx - 0.5, tx + 0.5, z - 0.34, z + 0.34]), h: 0.08, y: top, color: '#d4d0c4', roughness: 0.44, flat: true },
      { box: box([tx - 0.44, tx + 0.44, z - 0.28, z + 0.28]), h: 0.02, y: top + 0.065, color: '#2b221c', roughness: 0.36, flat: true },
    ]),
    // Metal enlarger stand, baseboard, vertical steel column, lamphouse head, and bellows cone on the east end.
    { box: box([136.9, 137.8, z - 0.34, z + 0.34]), h: 0.05, y: top, color: '#7a634b', texture: LAB_WOOD_TEX, tile: [1, 1], roughness: 0.78, flat: true },
    { box: { x: 137.65, z, w: 0.06, d: 0.06 }, h: 0.92, y: top + 0.05, color: '#9aa0a2', shape: 'cylinder', roughness: 0.42, metalness: 0.55, flat: true },
    { box: box([137.12, 137.56, z - 0.16, z + 0.16]), h: 0.26, y: top + 0.64, color: '#2e3236', roughness: 0.52, metalness: 0.25, flat: true },
    { box: { x: 137.34, z, w: 0.24, d: 0.24 }, h: 0.22, y: top + 0.42, color: '#242628', shape: 'cone', roughness: 0.62, flat: true },
    // Brown glass chemical bottles with cream paper labels clustered on the west end.
    ...[131.35, 131.62, 131.86].flatMap((bx, i): readonly Prop[] => [
      { box: { x: bx, z: z - 0.16 + (i % 2) * 0.28, w: 0.11, d: 0.11 }, h: 0.24 + (i % 2) * 0.05, y: top, color: '#5a361e', shape: 'cylinder', roughness: 0.38, flat: true },
      { box: { x: bx, z: z - 0.16 + (i % 2) * 0.28, w: 0.115, d: 0.115 }, h: 0.08, y: top + 0.08, color: '#dfd6be', shape: 'cylinder', roughness: 0.85, flat: true },
    ]),
    // Overhead warm amber-red darkroom safelight housing + glowing lens + practical point light.
    { box: box([134.7, 135.3, z - 0.24, z + 0.24]), h: 0.08, y: FLOOR + 2.66, color: '#383a3c', roughness: 0.58, metalness: 0.25, flat: true },
    {
      box: box([134.78, 135.22, z - 0.18, z + 0.18]),
      h: 0.1,
      y: FLOOR + 2.56,
      color: '#cf5a2c',
      roughness: 0.42,
      glow: true,
      flat: true,
      light: { color: '#ff8a48', intensity: 1.0, range: 8.5, offsetY: -0.2 },
    },
  ]
}

// Overhead drying wire with hanging translucent negative strips, clear of the airman's path (x 150..159.3, z 46).
const dryingLine: readonly Prop[] = [
  { box: box([142.48, 142.52, 47.5, 62.5]), h: 0.03, y: FLOOR + 2.38, color: '#7a7e80', roughness: 0.48, metalness: 0.45, flat: true },
  ...[49, 51.5, 54, 56.5, 59, 61.5].map((nz): Prop => ({
    box: box([142.48, 142.52, nz - 0.12, nz + 0.12]),
    h: 0.66,
    y: FLOOR + 1.72,
    color: '#4c3b2c',
    roughness: 0.42,
    opacity: 0.58,
    flat: true,
  })),
]

// Wall-mounted wooden drying rack / pegboard shelf on the darkroom west wall with pinned survey prints.
const darkroomWallRack: readonly Prop[] = [
  { box: box([130.12, 130.22, 50.2, 53.8]), h: 1.15, y: FLOOR + 1.15, color: '#7c6248', texture: LAB_WOOD_TEX, tile: [2, 1], roughness: 0.8, flat: true },
  ...[1.35, 1.75, 2.1].map((sy): Prop => ({
    box: box([130.22, 130.44, 50.3, 53.7]),
    h: 0.05,
    y: FLOOR + sy,
    color: '#6b523b',
    roughness: 0.82,
    flat: true,
  })),
  ...[50.9, 52.0, 53.1].map((pz): Prop => ({
    box: box([130.22, 130.26, pz - 0.34, pz + 0.34]),
    h: 0.46,
    y: FLOOR + 1.44,
    color: '#dcd6c6',
    texture: LAB_PRINT_TEX,
    tile: [1, 1],
    roughness: 0.82,
    flat: true,
  })),
]

export const PHOTO_LAB_PROPS: readonly Prop[] = [
  // Concrete base deck (deck: true preserves standAt = 0.3) and concrete-masonry outer walls.
  ...shell(LAB, color.lab).map((p): Prop =>
    p.deck
      ? { ...p, color: '#84827a', texture: LAB_CONCRETE_TEX, tile: [15, 10], roughness: 0.84, flat: true }
      : labMasonry(p),
  ),
  // Linoleum floor overlays in the front lobby and records room (flat: true, roughness >= 0.72).
  { box: box([150.2, 169.8, 30.2, 39.8]), h: 0.01, y: FLOOR + 0.005, color: '#8c897d', texture: LAB_LINOLEUM_TEX, tile: [5, 3], roughness: 0.76, flat: true },
  { box: box([160.2, 189.8, 52.2, 69.8]), h: 0.01, y: FLOOR + 0.005, color: '#848378', texture: LAB_LINOLEUM_TEX, tile: [8, 5], roughness: 0.76, flat: true },
  // Interior partition walls (plank paneling in the lobby/hallway divider; masonry at the records room firewall).
  ...wallZ(150, 30, 40, color.lab).map(labPlank),
  ...wallZ(170, 30, 40, color.lab).map(labPlank),
  ...wallX(40, 130, 190, color.lab).map(labMasonry),
  ...wallZ(160, 40, 70, color.lab).map(labPlank),
  ...wallX(52, 160, 190, color.lab).map(labMasonry),
  // The front counter (open at its east end), laminate top lip, sign-in book, brass counter bell, and lobby ceiling lamp.
  { ...low([150.2, 163, 37.4, 38.2], 1.05, '#7a5c40'), texture: LAB_WOOD_TEX, tile: [4, 1], roughness: 0.76 },
  { box: box([150.16, 163.04, 37.36, 38.24]), h: 0.04, y: FLOOR + 1.05, color: '#4c4942', roughness: 0.62, flat: true },
  { ...low([157, 157.6, 37.5, 37.9], 0.04, '#e8dfc8', FLOOR + 1.09), roughness: 0.88, flat: true },
  { box: { x: 161.8, z: 37.75, w: 0.14, d: 0.14 }, h: 0.08, y: FLOOR + 1.09, color: '#b59a58', shape: 'cylinder', roughness: 0.42, metalness: 0.5, flat: true },
  {
    box: box([159.7, 160.3, 34.7, 35.3]),
    h: 0.1,
    y: FLOOR + 2.62,
    color: color.lamp,
    roughness: 0.45,
    glow: true,
    flat: true,
    light: { color: '#ffd296', intensity: 1.1, range: 11, offsetY: -0.2 },
  },
  // The darkrooms: dressed benches with developing trays, metal enlargers, chemical bottles, and amber-red safelights.
  ...[48, 56, 64].flatMap(darkroomBench),
  ...dryingLine,
  ...darkroomWallRack,
  // The records room: three rows of flat steel drawers, as tall as a man, so the aisles behind them are out of sight of
  // the door; the front bank carries recessed horizontal seams, vertical bay dividers, brass pulls, and label holders.
  ...[58, 62, 66].flatMap((z): readonly Prop[] => {
    const faceZ = z - 0.5
    const body: Prop = { ...low([164, 186, z - 0.5, z + 0.5], 2.2, '#5a6266'), occludes: true, roughness: 0.54, metalness: 0.32 }
    const seams: readonly Prop[] = [0.4, 0.8, 1.2, 1.6, 2.0].map((dy): Prop => ({
      box: box([164.05, 185.95, faceZ - 0.015, faceZ]),
      h: 0.025,
      y: FLOOR + dy,
      color: '#2e3438',
      roughness: 0.72,
      flat: true,
    }))
    if (z !== 58) return [body, ...seams]
    const bays = [165.2, 166.6, 168.0, 169.4, 170.8, 172.2, 173.6]
    const dividers: readonly Prop[] = [164.5, 165.9, 167.3, 168.7, 170.1, 171.5, 172.9, 174.3].map((x): Prop => ({
      box: box([x - 0.02, x + 0.02, faceZ - 0.02, faceZ]),
      h: 2.2,
      y: FLOOR,
      color: '#3a4145',
      roughness: 0.62,
      metalness: 0.35,
      flat: true,
    }))
    const hardware: readonly Prop[] = bays.flatMap((x) =>
      [0.2, 0.6, 1.0, 1.4, 1.8].flatMap((dy): readonly Prop[] => [
        // Brass drawer pull handle.
        {
          box: box([x - 0.09, x + 0.09, faceZ - 0.035, faceZ - 0.005]),
          h: 0.032,
          y: FLOOR + dy + 0.08,
          color: '#b89b52',
          roughness: 0.38,
          metalness: 0.58,
          flat: true,
        },
        // Brass-framed ivory index label holder above the pull.
        {
          box: box([x - 0.085, x + 0.085, faceZ - 0.022, faceZ - 0.002]),
          h: 0.068,
          y: FLOOR + dy + 0.16,
          color: '#9e8648',
          roughness: 0.44,
          metalness: 0.52,
          flat: true,
        },
        {
          box: box([x - 0.065, x + 0.065, faceZ - 0.026, faceZ - 0.02]),
          h: 0.044,
          y: FLOOR + dy + 0.172,
          color: '#ddd5be',
          roughness: 0.86,
          flat: true,
        },
      ]),
    )
    return [body, ...seams, ...dividers, ...hardware]
  }),
  { ...low([172, 173, 52.7, 53.3], 1.3, '#72563c'), texture: LAB_WOOD_TEX, tile: [1, 1], roughness: 0.78 },
  {
    box: box([174.8, 175.2, 60.8, 61.2]),
    h: 0.1,
    y: FLOOR + 2.62,
    color: color.lamp,
    roughness: 0.45,
    glow: true,
    flat: true,
    light: { color: '#ffd9a0', intensity: 1.2, range: 14, offsetY: -0.25 },
  },
  {
    box: box([167.8, 168.2, 55.3, 55.7]),
    h: 0.1,
    y: FLOOR + 2.62,
    color: color.lamp,
    roughness: 0.45,
    glow: true,
    flat: true,
    light: { color: '#ffd296', intensity: 0.9, range: 9, offsetY: -0.2 },
  },
]

const lab: readonly Prop[] = PHOTO_LAB_PROPS

// The mess pulling everything leaves (photoLab.ts): the index card's three drawers hanging open out of the first row,
// and prints on the floor in front of them. Drawn only once Wade has started pulling.
const print = (x: number, z: number): Prop => ({ box: box([x - 0.12, x + 0.12, z - 0.1, z + 0.1]), h: 0.01, y: FLOOR, color: '#e9e4d6', roughness: 0.86, flat: true, while: 'mess' })

export const MESS: readonly Prop[] = [
  ...[[166.6, 1.0], [168, 1.4], [169.4, 0.6]].map(([x, y]): Prop => ({ box: box([x! - 0.6, x! + 0.6, 56.95, 57.5]), h: 0.14, y: FLOOR + y!, color: color.metal, roughness: 0.54, metalness: 0.32, while: 'mess' })),
  ...[[166.2, 56.4], [167.1, 55.9], [168.4, 56.2], [169.1, 55.4], [167.7, 54.9], [170.3, 56.1], [165.6, 55.3]].map(([x, z]) => print(x!, z!)),
]

// The screwdriver's marks on the Major's cabinet (majorsCabinet.ts): bright metal gouged along the top drawer's seam,
// drawn from the moment it is forced and left there.
export const PRY_MARKS: readonly Prop[] = [
  { box: box([185.65, 186.35, -77.69, -77.66]), h: 0.03, y: FLOOR + 1.0, color: '#d9d6cc', while: 'pried' },
  { box: box([185.9, 186.1, -77.69, -77.66]), h: 0.1, y: FLOOR + 0.95, color: '#d9d6cc', while: 'pried' },
]

// The hangar, x 262..302, z -130..-100: the big doors shut on the south face, the personnel door on the west; the
// light plane up on jacks with its cowling off, the workbench and the parts racks on the west wall, the heater.
export const HANGAR: Rect = [262, 302, -130, -100]

// The four walkable buildings on the base: inside any of them Wade uses the indoor camera boom and indoor pace.
export const BUILDINGS: readonly Rect[] = [DORM, SQUADRON, LAB, HANGAR]

export const indoors = (p: Vec): boolean =>
  BUILDINGS.some(([x0, x1, z0, z1]) => p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1)

const HANGAR_TEX = 'textures/corrugated-hangar-metal-albedo.webp'

const corrugated = (p: Prop, tint = '#bfc4c7'): Prop => ({
  ...p,
  color: tint,
  roughness: 0.62,
  metalness: 0.35,
  texture: HANGAR_TEX,
  tile: [Math.max(1, Math.round(Math.max(p.box.w, p.box.d) / 3)), Math.max(1, Math.round(p.h / 2.5))],
})

const hangar: readonly Prop[] = [
  ...shell(HANGAR, color.steel).map((p) => (p.deck ? p : corrugated(p))),
  corrugated(solid([266, 298, -99.9, -99.6], 6, color.steel), '#a8aeb2'),
  low([279, 281, -122, -112], 1.2, '#c9c4b5', 1.0),
  low([272, 288, -118.5, -116.5], 0.15, '#c9c4b5', 2.0),
  ...[[279.5, -121], [280.5, -121], [279.5, -113], [280.5, -113]].map(([x, z]) => low([x! - 0.1, x! + 0.1, z! - 0.1, z! + 0.1], 0.7, color.metal)),
  low([262.4, 263.4, -128, -116], 0.9, color.wood),
  low([262.4, 263.4, -104, -101], 2.0, color.metal),
  low([266.6, 267.4, -112.4, -111.6], 0.9, '#7a2a1c'),
  glow([266.8, 267.2, -112.2, -111.8], 0.1, FLOOR + 0.9, '#ff8a4a'),
]

// The gate: the shack on its island in the gate road, the floodlight, and the fence at x 6 from edge to edge but for
// the gate road; the pass office outside it.
const gate: readonly Prop[] = [
  low([-3, 3, -1.5, 1.5], 0.15, color.walk, 0),
  solid([-1.5, 1.5, -1.2, 1.2], 3.5, color.block),
  glow([-0.3, 0.3, -0.3, 0.3], 0.3, 3.6),
  ...[[PLAY[2], -7], [7, PLAY[3]]].map(([z0, z1]) => low([5.95, 6.05, z0!, z1!], 2.4, color.fence, 0)),
  solid([-18, -6, 12, 22], 4, color.block),
  shut([-12.6, -11.4, 11.9, 12]),
]

// The dining hall, closed; the munitions storage area, seen through its fence and its shut gate.
const closed: readonly Prop[] = [
  solid([30, 90, 30, 60], 5, color.block),
  shut([59.4, 60.6, 29.9, 30]),
  low([289.95, 290.05, 60, PLAY[3]], 2.4, color.fence, 0),
  low([290, PLAY[1], 59.95, 60.05], 2.4, color.fence, 0),
  ...[76, 100, 124].flatMap((z) => [306, 324].map((x) => solid([x, x + 12, z, z + 12], 4, color.igloo))),
]

// Gate road, Dorm Street, Flight Line Road, the munitions road and the service lane, at heights that never tie.
const ROAD = 0.03
const WALK = 0.06

const ground: readonly Prop[] = [
  flat([PLAY[0], 250, -5, 5], ROAD, color.paved),
  ...gaps(6, 240, [[104, 114]]).flatMap(([a, b]) => [flat([a, b, -7, -5], WALK, color.walk), flat([a, b, 5, 7], WALK, color.walk)]),
  ...[[104, 114], [240, 250]].flatMap(([x0, x1]) => [flat([x0!, x1!, PLAY[2], -5], ROAD, color.paved), flat([x0!, x1!, 5, PLAY[3]], ROAD, color.paved)]),
  flat([250, 290, 96, 104], ROAD, color.gravel),
  flat([190, 196, 8, 70], ROAD, color.gravel),
  flat([250, PLAY[1], PLAY[2], -90], 0.02, color.apron),
  // The Richardson Highway past the west edge, and the base past the north and south edges: seen, never reached.
  flat([-40, -24, PLAY[2] - 60, PLAY[3] + 60], ROAD, color.paved),
  solid([30, 90, -130, -100], 10.5, color.backdrop),
  solid([30, 90, 90, 120], 10.5, color.backdrop),
]

const edges: readonly Prop[] = [
  low([PLAY[0] - 1, PLAY[1] + 1, PLAY[2] - 1, PLAY[2]], 0.01, '#000000', 0),
  low([PLAY[0] - 1, PLAY[1] + 1, PLAY[3], PLAY[3] + 1], 0.01, '#000000', 0),
  low([PLAY[0] - 1, PLAY[0], PLAY[2], PLAY[3]], 0.01, '#000000', 0),
  low([PLAY[1], PLAY[1] + 1, PLAY[2], PLAY[3]], 0.01, '#000000', 0),
]

export const pieces: readonly Prop[] = [
  ...edges,
  ...ground,
  ...dormLot,
  ...squadronLot,
  ...gate,
  ...closed,
  ...dorm,
  ...squadron,
  ...lab,
  ...MESS,
  ...hangar,
  ...PRY_MARKS,
  ...doors.flatMap(doorDressing),
]

// Spawn points, one per row of the base map's spawn table. Facing is a unit vector; (0, -1) faces north.
export type Spawn = Readonly<{ id: Place | 'eielsonGate' | 'barracksWindow' | 'munitionsFence'; x: number; y: number; z: number; facing: Vec }>

export const spawns: readonly Spawn[] = [
  { id: 'eielsonGate', x: 8, y: 0, z: 3, facing: vec(1, 0) },
  { id: 'eielsonBarracks', x: 86, y: 0.3, z: -50, facing: vec(1, 0) },
  { id: 'barracksWindow', x: 92, y: 0, z: -50, facing: vec(-1, 0) },
  { id: 'squadronBuilding', x: 160, y: 0, z: -36, facing: vec(0, -1) },
  { id: 'majorsOffice', x: 182, y: 0.3, z: -62, facing: vec(0, -1) },
  { id: 'photoLab', x: 160, y: 0.3, z: 36, facing: vec(0, 1) },
  { id: 'photoRecords', x: 170, y: 0.3, z: 54, facing: vec(0, 1) },
  { id: 'baseHangar', x: 258, y: 0, z: -108, facing: vec(1, 0) },
  { id: 'munitionsFence', x: 284, y: 0, z: 100, facing: vec(1, 0) },
]

export const spawnAt = (id: string): Spawn => {
  const s = spawns.find((p) => p.id === id)
  if (!s) throw new Error(`no base spawn ${id}`)
  return s
}

const barracks = spawnAt('eielsonBarracks')

// The way back to the records room from the photo lab's front door: the open east end of the counter, which the lab
// hall door is past. The photo lab's menu (when Wade goes in, or whether) comes up here (photoLab.ts).
export const LAB_SPOT: Interactable = { id: 'recordsWay', x: 163.5, z: 38, r: 3, prompt: 'Look past the counter to the records room' }
export const LUNCH_WAY_SPOT: Interactable = { id: 'lunchWay', x: 163.6, z: 37.8, r: 2.2, note: 'lunch' }
export const LOCKUP_WAY_SPOT: Interactable = { id: 'lockupWay', x: 160.8, z: 37.8, r: 2.2, note: 'afterLockup' }

// The index card's three drawers, on the north face of the first row in from the door (photoLab.ts).
export const DRAWERS: Interactable = { id: 'drawers', x: 168, z: 57.3, r: 1.5, prompt: 'Open the drawers on the index card' }
export const CROSS_CHECK_SPOT: Interactable = { id: 'crossCheckDrawers', x: 168.4, z: 57.1, r: 1.8, note: 'crossCheck' }
export const PULL_ALL_SPOT: Interactable = { id: 'pullAllDrawers', x: 166.9, z: 57.1, r: 1.8, note: 'pullAll' }

// The Major's office (majorsCabinet.ts): his desk with the calendar on it, and the cabinet against the north wall, where
// Wade dials, pries, photographs and puts back. Holds are seconds.
export const DESK_SPOT = { id: 'majorsDesk', x: 182, z: -69.4, r: 1.6, prompt: "Look over the Major's desk" } as const satisfies Interactable
const AT_CABINET = { x: 186, z: -77.4, r: 1.4 } as const
export const DIAL_SPOT = { id: 'cabinetDial', ...AT_CABINET, prompt: 'Try the combination lock' } as const satisfies Interactable
export const PRY_SPOT = { id: 'cabinetPry', ...AT_CABINET, prompt: 'Pry the drawer with the screwdriver', hold: 6 } as const satisfies Interactable
export const PAGE_SPOT = { id: 'cabinetPage', ...AT_CABINET, prompt: 'Photograph the next page', hold: 1.2 } as const satisfies Interactable
export const BACK_SPOT = { id: 'cabinetBack', ...AT_CABINET, prompt: 'Put everything back as it was', hold: 2 } as const satisfies Interactable

// The beat with no run of its own: the Major at his desk in September (a2_major). One spot, there only in its scene,
// that opens the scene's own menu.
const MAJOR_AT = vec(182, -71.2)
export const MAJOR_SPOT = { id: 'major', x: 182, z: -69.4, r: 2.2, prompt: 'Report to the Major' } as const satisfies Interactable

const BEATS: Readonly<Record<string, readonly SceneId[]>> = {
  [MAJOR_SPOT.id]: scenesAt('Act 2: Freeze-up', 'majorsOffice', 'yesSir'),
}

export const beatSpot = (s: State, id: string): boolean => BEATS[id]?.includes(s.scene) ?? false

export const eielson: Space = {
  id: 'eielson',
  act: 'Act 2: Freeze-up',
  name: 'Eielson Air Force Base',
  places: ['majorsOffice', 'photoLab', 'photoRecords'],
  interior: false,
  size: SIZE,
  center: CENTER,
  ground: color.ground,
  spawn: vec(barracks.x, barracks.z),
  props: pieces,
  figures: [{ id: 'major', cast: 'dekker', at: MAJOR_AT, facing: 0, height: 1.8, activity: 'stand', when: (s) => beatSpot(s, MAJOR_SPOT.id) }],
  spots: [LAB_SPOT, LUNCH_WAY_SPOT, LOCKUP_WAY_SPOT, DRAWERS, CROSS_CHECK_SPOT, PULL_ALL_SPOT, DESK_SPOT, DIAL_SPOT, PRY_SPOT, PAGE_SPOT, BACK_SPOT, MAJOR_SPOT],
}

// The nav graph: the base's walkable network as nodes on the base map's routes, through the doors, and the straight
// edges between them, every one clear of the collision. Every spawn is a node; a mission walks Wade, and a patrol
// walks its man, along it.
export type Nav = Readonly<{ nodes: Readonly<Record<string, Vec>>; edges: readonly (readonly [string, string])[] }>

const spawnNodes = Object.fromEntries(spawns.map((s) => [s.id, vec(s.x, s.z)]))

export const nav: Nav = {
  nodes: {
    ...spawnNodes,
    gateSouthWalk: vec(40, 6),
    dormLotFoot: vec(60, -7),
    dormFrontOut: vec(60, -29),
    dormEntry: vec(60, -32),
    dormHall: vec(60, -56),
    dormHallEast: vec(86, -56),
    dormVestibule: vec(87, -62),
    dormSideOut: vec(91.5, -62),
    dormStreet: vec(109, -62),
    dormStreetFoot: vec(109, -7),
    squadronBackOut: vec(129, -58),
    squadronHallWest: vec(133, -58),
    squadronHall: vec(160, -58),
    squadronHallEast: vec(182, -58),
    squadronEntry: vec(160, -42),
    squadronLotFoot: vec(160, -7),
    labWalk: vec(160, 8),
    labFrontOut: vec(160, 28.5),
    labCounterEast: vec(165, 36),
    labHall: vec(165, 43),
    recordsDoor: vec(170, 50),
    recordsAisle: vec(188, 55),
    recordsBack: vec(188, 62),
    laneBack: vec(193, 62),
    laneMouth: vec(193, 6),
    flightLine: vec(245, 0),
    flightLineHangar: vec(245, -108),
    hangarFloor: vec(266, -108),
    flightLineMunitions: vec(245, 100),
  },
  edges: [
    ['eielsonGate', 'gateSouthWalk'],
    ['gateSouthWalk', 'dormLotFoot'],
    ['dormLotFoot', 'dormFrontOut'],
    ['dormFrontOut', 'dormEntry'],
    ['dormEntry', 'dormHall'],
    ['dormHall', 'dormHallEast'],
    ['dormHallEast', 'eielsonBarracks'],
    ['dormHallEast', 'dormVestibule'],
    ['dormVestibule', 'dormSideOut'],
    ['dormSideOut', 'barracksWindow'],
    ['dormSideOut', 'dormStreet'],
    ['dormStreet', 'dormStreetFoot'],
    ['dormStreet', 'squadronBackOut'],
    ['squadronBackOut', 'squadronHallWest'],
    ['squadronHallWest', 'squadronHall'],
    ['squadronHall', 'squadronHallEast'],
    ['squadronHallEast', 'majorsOffice'],
    ['squadronHall', 'squadronEntry'],
    ['squadronEntry', 'squadronBuilding'],
    ['squadronBuilding', 'squadronLotFoot'],
    ['dormLotFoot', 'dormStreetFoot'],
    ['dormStreetFoot', 'squadronLotFoot'],
    ['squadronLotFoot', 'labWalk'],
    ['labWalk', 'labFrontOut'],
    ['labFrontOut', 'photoLab'],
    ['photoLab', 'labCounterEast'],
    ['labCounterEast', 'labHall'],
    ['labHall', 'recordsDoor'],
    ['recordsDoor', 'photoRecords'],
    ['photoRecords', 'recordsAisle'],
    ['recordsAisle', 'recordsBack'],
    ['recordsBack', 'laneBack'],
    ['laneBack', 'laneMouth'],
    ['labWalk', 'laneMouth'],
    ['laneMouth', 'flightLine'],
    ['flightLine', 'flightLineHangar'],
    ['flightLineHangar', 'baseHangar'],
    ['baseHangar', 'hangarFloor'],
    ['flightLine', 'flightLineMunitions'],
    ['flightLineMunitions', 'munitionsFence'],
  ],
}

const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.z - b.z)

// The shortest way along the nav graph from one node to another, as the nodes' points, both ends included.
export const navRoute = (from: string, to: string, g: Nav = nav): readonly Vec[] => {
  const at = (id: string): Vec => {
    const p = g.nodes[id]
    if (!p) throw new Error(`no nav node ${id}`)
    return p
  }
  const near = (id: string): readonly string[] => g.edges.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []))
  type Best = Readonly<Record<string, Readonly<{ d: number; via?: string }>>>
  // Dijkstra over the graph's few dozen nodes: settle the nearest open node, relax its edges, repeat.
  const settle = (best: Best, open: readonly string[]): Best => {
    if (open.length === 0) return best
    const here = open.reduce((m, id) => (best[id]!.d < best[m]!.d ? id : m))
    const d = best[here]!.d
    const better = near(here).filter((n) => d + dist(at(here), at(n)) < (best[n]?.d ?? Infinity))
    const next = better.reduce<Best>((acc, n) => ({ ...acc, [n]: { d: d + dist(at(here), at(n)), via: here } }), best)
    return settle(next, [...open.filter((id) => id !== here && !better.includes(id)), ...better])
  }
  at(from)
  at(to)
  const best = settle({ [from]: { d: 0 } }, [from])
  if (!best[to]) throw new Error(`no way from ${from} to ${to}`)
  const back = (id: string): readonly string[] => (id === from ? [id] : [...back(best[id]!.via!), id])
  return back(to).map(at)
}

// Whether a straight walk from a to b stays clear of the boxes, sampled every 10 cm.
export const clear = (a: Vec, b: Vec, boxes: readonly Box[]): boolean => {
  const n = Math.max(1, Math.ceil(dist(a, b) / 0.1))
  return Array.from({ length: n + 1 }, (_, i) => vec(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)).every((p) => !blocked(p, boxes))
}

// The patrol lines of the base map, as data: who, the path walked in order, the speed in m/s, and when. A `loop`
// path runs back to its start; otherwise the man walks it out and back. Corners the base map leaves implicit (the
// turn through a door, the step off the walk) are written in, so every leg stays clear of the collision.
export type Shift =
  | Readonly<{ kind: 'dark' }>
  | Readonly<{ kind: 'every'; minutes: number }>
  | Readonly<{ kind: 'between'; from: string; to: string }>
  | Readonly<{ kind: 'once'; at: string }>
  | Readonly<{ kind: 'always' }>

export type Patrol = Readonly<{ id: string; who: string; path: readonly Vec[]; loop: boolean; speed: number; shift: Shift}>

const pts = (ps: readonly (readonly [number, number])[]): readonly Vec[] => ps.map(([x, z]) => vec(x, z))

export const patrols: readonly Patrol[] = [
  {
    id: 'P1',
    who: 'Air Police pickup truck',
    path: pts([[10, 4], [109, 4], [109, -130], [109, 4], [245, 4], [245, 104], [245, -130], [245, -4], [10, -4]]),
    loop: true,
    speed: 4,
    shift: { kind: 'dark' },
  },
  {
    id: 'P2',
    who: 'The duty runner',
    path: pts([[160, -48], [160, -58], [134, -58], [186, -58], [160, -58]]),
    loop: true,
    speed: 1.2,
    shift: { kind: 'every', minutes: 20 },
  },
  {
    id: 'P3',
    who: 'The photo lab clerk',
    path: pts([[160, 35], [160, 8], [160, 6], [60, 6], [60, 29]]),
    loop: false,
    speed: 1.3,
    shift: { kind: 'between', from: '12:00', to: '12:45' },
  },
  {
    id: 'P4',
    who: 'The duty sergeant at lockup',
    path: pts([[160, 29], [193, 29], [193, 62], [188, 62], [193, 62], [193, 6], [100, 6]]),
    loop: false,
    speed: 1.3,
    shift: { kind: 'once', at: '17:00' },
  },
  { id: 'P5', who: 'The gate', path: pts([[-10, 9], [4, 9]]), loop: false, speed: 1.0, shift: { kind: 'always' } },
  { id: 'P6', who: 'Munitions area truck', path: pts([[296, 136], [296, 66], [338, 66]]), loop: false, speed: 3, shift: { kind: 'dark' } },
]

// The legs a patrol walks, in order: out and back for an open path, round to the start for a loop.
export const legsOf = (p: Patrol): readonly (readonly [Vec, Vec])[] => {
  const out = p.path.slice(1).map((b, i) => [p.path[i]!, b] as const)
  return p.loop ? [...out, [p.path.at(-1)!, p.path[0]!] as const] : [...out, ...out.map(([a, b]) => [b, a] as const).reverse()]
}

// Where a patrol is t seconds into its round.
export const patrolAt = (p: Patrol, t: number): Vec => {
  const legs = legsOf(p)
  const total = legs.reduce((s, [a, b]) => s + dist(a, b), 0)
  const along = (((t * p.speed) % total) + total) % total
  const walk = (i: number, left: number): Vec => {
    const [a, b] = legs[i]!
    const l = dist(a, b)
    if (left <= l || i === legs.length - 1) return l < 1e-9 ? a : vec(a.x + ((b.x - a.x) * left) / l, a.z + ((b.z - a.z) * left) / l)
    return walk(i + 1, left - l)
  }
  return walk(0, along)
}
