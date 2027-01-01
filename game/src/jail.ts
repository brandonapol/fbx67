import type { State } from '../../text-game/src/types.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Vec } from './world.ts'
import { vec } from './world.ts'

// The Fairbanks PD city jail, the morning after the barfight (place `cityJail`, off the walkable town map): the
// drunk tank on the west side behind a wall of bars, the front desk on the east, the corridor door at the south.
// Local x east, z south. Wade wakes on the cell floor; Barnette comes to the bars; once Wade has answered him he is
// let out to the desk side, where Ashby is talking Barnette down.
//
// What the scene says comes from the story's menu. What the room shows comes from the state the story keeps: the
// barfight answer (`barfight`) is set by decision 1 and is all this file reads.

const W = 10
const D = 8

// The bars run north-south at BARS_X; the cell is everything west of them.
export const BARS_X = -1.5

export const CELL_SPAWN = vec(-3.6, 1.4)
// Toward the bars and Barnette at them, turned enough off the wall behind that the camera's arm stands clear of it.
export const CELL_FACING = Math.PI * 0.75

// Where Wade stands once he is let out, by the cell door, facing the desk.
export const LET_OUT_AT = vec(-0.4, 1.6)
export const LET_OUT_FACING = Math.PI * 0.6

export const BARNETTE_AT_BARS = vec(-0.85, 0.2)
export const ASHBY_AT = vec(2.0, -0.5)

// Wade has answered Barnette: decision 1 is made.
export const answered = (s: State): boolean => s.barfight !== undefined

// The text's variants by Wade's answer, as the room shows them: Eli stays in the cell when Wade blamed him, and
// Curly is at Wade's shoulder on the way out when Wade sided with him.
const eliStays = (s: State): boolean => s.barfight === 'blameEli'
const curlyClaps = (s: State): boolean => s.barfight === 'sideCurly'

export const inCell = (p: Vec): boolean => p.x < BARS_X

// The pose Wade is let out to: once he has answered, while he is still in the cell.
export const letOut = (s: State, p: Vec): Readonly<{ at: Vec; facing: number }> | undefined =>
  answered(s) && inCell(p) ? { at: LET_OUT_AT, facing: LET_OUT_FACING } : undefined

const FLOOR_Y = 0.02
const NORTH = -D / 2 + 0.15
const SOUTH = D / 2 - 0.15
const WEST = -W / 2 + 0.15
const EAST = W / 2 - 0.15

const block = '#969993'
const baseboard = '#333532'
const iron = '#2e2f30'
const steelDark = '#3a3d3c'
const brass = '#b59244'
const POSTS = 28

const wall = (x: number, z: number, w: number, d: number): Prop => ({
  box: { x, z, w, d },
  h: 3,
  color: block,
  texture: 'textures/courthouse-granite-albedo.webp',
  tile: [Math.max(1, Math.round(Math.max(w, d) / 2.2)), 1.5],
  roughness: 0.86,
  solid: true,
  occludes: true,
})

const ironProp = (x: number, z: number, w: number, d: number, y: number, h: number, shape?: 'cylinder', solid?: true): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color: iron,
  metalness: 0.55,
  roughness: 0.42,
  ...(shape ? { shape } : {}),
  ...(solid ? { solid } : {}),
})

// Caged ceiling bulb fixture mounted under the 3.0 m ceiling, clear of cutscene sightlines.
const cagedCeilingLight = (x: number, z: number, lightColor: string, intensity: number, range: number): readonly Prop[] => [
  { box: { x, z, w: 0.16, d: 0.16 }, h: 0.06, y: 2.94, color: steelDark, shape: 'cylinder', metalness: 0.5, roughness: 0.48 },
  { box: { x, z, w: 0.03, d: 0.03 }, h: 0.2, y: 2.75, color: iron, shape: 'cylinder', metalness: 0.55, roughness: 0.42 },
  {
    box: { x, z, w: 0.11, d: 0.11 },
    h: 0.12,
    y: 2.63,
    color: '#ffe0a8',
    shape: 'cylinder',
    glow: true,
    light: { color: lightColor, intensity, range, offsetY: -0.15 },
  },
  // Wire guard rings and four vertical cage ribs around the bulb.
  { box: { x, z, w: 0.19, d: 0.19 }, h: 0.015, y: 2.74, color: iron, shape: 'cylinder', metalness: 0.6, roughness: 0.42 },
  { box: { x, z, w: 0.17, d: 0.17 }, h: 0.015, y: 2.58, color: iron, shape: 'cylinder', metalness: 0.6, roughness: 0.42 },
  ...([
    [0.085, 0],
    [-0.085, 0],
    [0, 0.085],
    [0, -0.085],
  ] as const).map(([dx, dz]): Prop => ironProp(x + dx, z + dz, 0.014, 0.014, 2.58, 0.17, 'cylinder')),
]

const floorAndTrim: readonly Prop[] = [
  // Concrete floor slab.
  {
    box: { x: 0, z: 0, w: W - 0.3, d: D - 0.3 },
    h: FLOOR_Y,
    color: '#8f8d84',
    texture: 'textures/flood-concrete-albedo.webp',
    tile: [4, 3],
    roughness: 0.88,
    flat: true,
  },
  // Dark baseboard trim around the perimeter, breaking cleanly around the south corridor door (x = 0.06..1.14).
  { box: { x: 0, z: NORTH + 0.015, w: W - 0.32, d: 0.03 }, h: 0.14, y: FLOOR_Y, color: baseboard, roughness: 0.78 },
  { box: { x: WEST + 0.015, z: 0, w: 0.03, d: D - 0.32 }, h: 0.14, y: FLOOR_Y, color: baseboard, roughness: 0.78 },
  { box: { x: EAST - 0.015, z: 0, w: 0.03, d: D - 0.32 }, h: 0.14, y: FLOOR_Y, color: baseboard, roughness: 0.78 },
  { box: { x: -2.4, z: SOUTH - 0.015, w: 4.9, d: 0.03 }, h: 0.14, y: FLOOR_Y, color: baseboard, roughness: 0.78 },
  { box: { x: 3.0, z: SOUTH - 0.015, w: 3.7, d: 0.03 }, h: 0.14, y: FLOOR_Y, color: baseboard, roughness: 0.78 },
]

const bars: readonly Prop[] = [
  // The posts are drawn; the floor rail under them is what stops a man.
  ...Array.from({ length: POSTS }, (_, i): Prop =>
    ironProp(BARS_X, -D / 2 + (D / POSTS) * (i + 0.5), 0.05, 0.05, FLOOR_Y, 2.6 - FLOOR_Y, 'cylinder'),
  ),
  ironProp(BARS_X, 0, 0.14, D, 0, 0.08, undefined, true),
  ironProp(BARS_X, 0, 0.1, D, 2.6, 0.08),
  ironProp(BARS_X, 0, 0.08, D, 1.1, 0.06),
  // Steel cell-door frame and heavy lockbox at z = 1.15..2.15 (by LET_OUT_AT, clear of Barnette's cutscene sightline).
  ironProp(BARS_X, 1.15, 0.09, 0.09, FLOOR_Y, 2.6 - FLOOR_Y),
  ironProp(BARS_X, 2.15, 0.09, 0.09, FLOOR_Y, 2.6 - FLOOR_Y),
  ironProp(BARS_X, 1.65, 0.11, 1.08, 2.15, 0.08),
  { box: { x: BARS_X + 0.03, z: 1.15, w: 0.16, d: 0.2 }, h: 0.28, y: 0.96, color: steelDark, metalness: 0.55, roughness: 0.42 },
  { box: { x: BARS_X + 0.115, z: 1.15, w: 0.015, d: 0.07 }, h: 0.1, y: 1.05, color: brass, metalness: 0.65, roughness: 0.4 },
  ironProp(BARS_X, 1.28, 0.04, 0.18, 1.08, 0.04),
]

const cellProps: readonly Prop[] = [
  // Planked cell bench along the west wall with iron wall brackets and a folded grey wool blanket at the south end.
  {
    box: { x: -4.5, z: -0.5, w: 0.6, d: 5 },
    h: 0.06,
    y: 0.39,
    color: '#8a7456',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 4],
    roughness: 0.78,
    solid: true,
  },
  ...[-2.6, -1.2, 0.2, 1.6].flatMap((z): readonly Prop[] => [
    ironProp(-4.78, z, 0.06, 0.06, FLOOR_Y, 0.37),
    ironProp(-4.48, z, 0.52, 0.05, 0.34, 0.05),
    ironProp(-4.26, z, 0.05, 0.05, FLOOR_Y, 0.34),
  ]),
  { box: { x: -4.5, z: 1.45, w: 0.48, d: 0.68 }, h: 0.1, y: 0.45, color: '#6e7173', roughness: 0.92 },
  { box: { x: -4.5, z: 1.45, w: 0.44, d: 0.62 }, h: 0.05, y: 0.55, color: '#626568', roughness: 0.92 },
  { box: { x: -4.5, z: 1.45, w: 0.45, d: 0.08 }, h: 0.012, y: 0.6, color: '#3f4245', roughness: 0.92 },
  // Slatted cast-iron floor drain grate.
  { box: { x: -3.2, z: 1.0, w: 0.34, d: 0.34 }, h: 0.012, y: FLOOR_Y, color: '#282927', metalness: 0.5, roughness: 0.52, flat: true },
  ...[-0.1, -0.05, 0, 0.05, 0.1].map((dz): Prop => ({
    box: { x: -3.2, z: 1.0 + dz, w: 0.28, d: 0.022 },
    h: 0.01,
    y: FLOOR_Y + 0.012,
    color: '#484a48',
    metalness: 0.55,
    roughness: 0.48,
    flat: true,
  })),
  // Multi-fin cast-iron steam radiator with vertical riser pipe and brass shutoff valve.
  { box: { x: -1.85, z: -1.6, w: 0.25, d: 1.0 }, h: 0.07, y: 0.07, color: '#6c6e6a', metalness: 0.48, roughness: 0.52, solid: true },
  { box: { x: -1.85, z: -1.6, w: 0.21, d: 0.96 }, h: 0.06, y: 0.64, color: '#6c6e6a', metalness: 0.48, roughness: 0.52 },
  ...Array.from({ length: 8 }, (_, i): Prop => ({
    box: { x: -1.85, z: -2.02 + i * 0.12, w: 0.22, d: 0.055 },
    h: 0.58,
    y: 0.08,
    color: '#767872',
    metalness: 0.48,
    roughness: 0.52,
  })),
  ironProp(-1.85, -2.0, 0.2, 0.06, FLOOR_Y, 0.06),
  ironProp(-1.85, -1.2, 0.2, 0.06, FLOOR_Y, 0.06),
  { box: { x: -1.85, z: -2.18, w: 0.045, d: 0.045 }, h: 2.96, y: FLOOR_Y, color: '#585a56', shape: 'cylinder', metalness: 0.5, roughness: 0.48 },
  { box: { x: -1.85, z: -2.13, w: 0.07, d: 0.07 }, h: 0.03, y: 0.14, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
  // High barred clerestory window on the west wall letting in cool overcast morning light.
  { box: { x: WEST + 0.03, z: -0.5, w: 0.08, d: 1.84 }, h: 0.07, y: 2.04, color: '#4c4e4a', roughness: 0.8 },
  { box: { x: WEST + 0.03, z: -0.5, w: 0.08, d: 1.84 }, h: 0.07, y: 2.62, color: '#4c4e4a', roughness: 0.8 },
  { box: { x: WEST + 0.03, z: -1.39, w: 0.08, d: 0.07 }, h: 0.54, y: 2.1, color: '#4c4e4a', roughness: 0.8 },
  { box: { x: WEST + 0.03, z: 0.39, w: 0.08, d: 0.07 }, h: 0.54, y: 2.1, color: '#4c4e4a', roughness: 0.8 },
  {
    box: { x: WEST + 0.015, z: -0.5, w: 0.025, d: 1.7 },
    h: 0.52,
    y: 2.11,
    color: '#b8cbd8',
    roughness: 0.4,
    glow: true,
    light: { color: '#b4cce0', intensity: 0.75, range: 6.5, offsetY: -0.1 },
  },
  ...[-1.12, -0.81, -0.5, -0.19, 0.12].map((z): Prop => ironProp(WEST + 0.055, z, 0.03, 0.03, 2.1, 0.53, 'cylinder')),
  // Cell ceiling caged bulb (warm 2700 K practical light).
  ...cagedCeilingLight(-3.2, -0.5, '#ffb870', 1.5, 7.5),
]

const deskProps: readonly Prop[] = [
  // Wood-paneled booking desk with overhanging desktop, trim, and chair.
  {
    box: { x: 3.2, z: -1.5, w: 2.8, d: 0.8 },
    h: 1.0,
    color: '#6a503a',
    texture: 'textures/plank-siding-albedo.webp',
    tile: [2, 1],
    roughness: 0.72,
    solid: true,
    occludes: true,
  },
  {
    box: { x: 3.2, z: -1.5, w: 2.92, d: 0.9 },
    h: 0.05,
    y: 1.0,
    color: '#7c5e42',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [2, 1],
    roughness: 0.58,
  },
  { box: { x: 3.2, z: -1.09, w: 2.74, d: 0.03 }, h: 0.12, y: FLOOR_Y, color: '#38281c', roughness: 0.76 },
  { box: { x: 3.2, z: -2.6, w: 0.5, d: 0.5 }, h: 0.46, color: '#4a3524', roughness: 0.68, solid: true },
  { box: { x: 3.2, z: -2.82, w: 0.48, d: 0.06 }, h: 0.44, y: 0.46, color: '#4a3524', roughness: 0.68 },
  // Dark green desk blotter, bound booking ledger, charge-sheet stack, coffee mug, and green-shade brass lamp.
  { box: { x: 3.15, z: -1.48, w: 0.92, d: 0.54 }, h: 0.012, y: 1.05, color: '#254032', roughness: 0.86 },
  { box: { x: 2.68, z: -1.48, w: 0.04, d: 0.54 }, h: 0.015, y: 1.05, color: '#2a2018', roughness: 0.74 },
  { box: { x: 3.62, z: -1.48, w: 0.04, d: 0.54 }, h: 0.015, y: 1.05, color: '#2a2018', roughness: 0.74 },
  { box: { x: 3.15, z: -1.48, w: 0.42, d: 0.3 }, h: 0.045, y: 1.062, color: '#4c2622', roughness: 0.84 },
  { box: { x: 3.15, z: -1.48, w: 0.38, d: 0.26 }, h: 0.012, y: 1.107, color: '#e8dec4', roughness: 0.9 },
  { box: { x: 2.52, z: -1.48, w: 0.28, d: 0.22 }, h: 0.032, y: 1.05, color: '#ebe2cb', roughness: 0.88 },
  { box: { x: 2.52, z: -1.48, w: 0.27, d: 0.21 }, h: 0.008, y: 1.082, color: '#f2ead6', roughness: 0.88, rot: [0, 7, 0] },
  { box: { x: 3.74, z: -1.35, w: 0.085, d: 0.085 }, h: 0.1, y: 1.05, color: '#d6cfc0', shape: 'cylinder', roughness: 0.42 },
  { box: { x: 3.74, z: -1.35, w: 0.072, d: 0.072 }, h: 0.01, y: 1.142, color: '#2a1b12', shape: 'cylinder', roughness: 0.38 },
  { box: { x: 4.15, z: -1.62, w: 0.18, d: 0.14 }, h: 0.035, y: 1.05, color: brass, metalness: 0.65, roughness: 0.4 },
  { box: { x: 4.15, z: -1.62, w: 0.035, d: 0.035 }, h: 0.3, y: 1.085, color: brass, shape: 'cylinder', metalness: 0.65, roughness: 0.4 },
  { box: { x: 4.15, z: -1.62, w: 0.26, d: 0.15 }, h: 0.1, y: 1.35, color: '#26643f', roughness: 0.38 },
  {
    box: { x: 4.15, z: -1.62, w: 0.18, d: 0.09 },
    h: 0.035,
    y: 1.325,
    color: '#ffd694',
    glow: true,
    light: { color: '#ffb464', intensity: 1.4, range: 5.2, offsetY: -0.08 },
  },
  // Four-drawer steel filing cabinet against the north-east wall.
  { box: { x: 4.45, z: -3.45, w: 0.54, d: 0.64 }, h: 1.34, y: FLOOR_Y, color: '#525a52', metalness: 0.38, roughness: 0.52, solid: true },
  ...[0.08, 0.4, 0.72, 1.04].flatMap((y): readonly Prop[] => [
    { box: { x: 4.45, z: -3.12, w: 0.48, d: 0.02 }, h: 0.27, y, color: '#474f48', metalness: 0.4, roughness: 0.52 },
    { box: { x: 4.45, z: -3.1, w: 0.1, d: 0.02 }, h: 0.025, y: y + 0.16, color: brass, metalness: 0.65, roughness: 0.38 },
    { box: { x: 4.45, z: -3.105, w: 0.12, d: 0.01 }, h: 0.055, y: y + 0.2, color: '#dfd9c8', roughness: 0.86 },
  ]),
  // Cork bulletin board with abstract paper notices (no seals or trademarks) on the north wall.
  { box: { x: 2.0, z: NORTH + 0.02, w: 1.38, d: 0.04 }, h: 0.84, y: 1.34, color: '#4a3524', roughness: 0.72 },
  { box: { x: 2.0, z: NORTH + 0.035, w: 1.28, d: 0.02 }, h: 0.74, y: 1.39, color: '#9a7a52', roughness: 0.9 },
  ...([
    [1.56, 1.76, 0.22, 0.28, '#e8e0ca'],
    [1.86, 1.8, 0.24, 0.24, '#dfd3b4'],
    [2.18, 1.74, 0.22, 0.3, '#ece6d4'],
    [1.68, 1.46, 0.26, 0.22, '#e2d8bd'],
    [2.38, 1.48, 0.2, 0.26, '#e6dec6'],
  ] as const).flatMap(([x, y, w, h, color]): readonly Prop[] => [
    { box: { x, z: NORTH + 0.05, w, d: 0.01 }, h, y, color, roughness: 0.88 },
    { box: { x, z: NORTH + 0.058, w: 0.02, d: 0.015 }, h: 0.02, y: y + h - 0.025, color: '#9a362c', roughness: 0.55 },
  ]),
  // Wall-mounted wooden key rack with brass hooks and hanging keys.
  {
    box: { x: 3.45, z: NORTH + 0.02, w: 0.68, d: 0.04 },
    h: 0.48,
    y: 1.48,
    color: '#5b422d',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1, 1],
    roughness: 0.72,
  },
  ...[-0.22, -0.07, 0.08, 0.22].flatMap((dx): readonly Prop[] => [
    { box: { x: 3.45 + dx, z: NORTH + 0.05, w: 0.02, d: 0.03 }, h: 0.02, y: 1.82, color: brass, metalness: 0.65, roughness: 0.4 },
    { box: { x: 3.45 + dx, z: NORTH + 0.055, w: 0.022, d: 0.012 }, h: 0.08, y: 1.73, color: '#8a7a50', metalness: 0.6, roughness: 0.44 },
    { box: { x: 3.45 + dx, z: NORTH + 0.05, w: 0.02, d: 0.03 }, h: 0.02, y: 1.62, color: brass, metalness: 0.65, roughness: 0.4 },
  ]),
  // Steel corridor door at the south wall with recessed frame, kickplate, handle, and overhead transom.
  { box: { x: 0.08, z: SOUTH - 0.03, w: 0.08, d: 0.1 }, h: 2.18, y: FLOOR_Y, color: '#2a2c2b', metalness: 0.45, roughness: 0.48 },
  { box: { x: 1.12, z: SOUTH - 0.03, w: 0.08, d: 0.1 }, h: 2.18, y: FLOOR_Y, color: '#2a2c2b', metalness: 0.45, roughness: 0.48 },
  { box: { x: 0.6, z: SOUTH - 0.03, w: 1.12, d: 0.1 }, h: 0.08, y: 2.12, color: '#2a2c2b', metalness: 0.45, roughness: 0.48 },
  { box: { x: 0.6, z: SOUTH - 0.01, w: 0.96, d: 0.05 }, h: 2.1, y: FLOOR_Y, color: '#454844', metalness: 0.35, roughness: 0.56 },
  { box: { x: 0.6, z: SOUTH - 0.04, w: 0.92, d: 0.015 }, h: 0.24, y: FLOOR_Y, color: '#333634', metalness: 0.5, roughness: 0.46 },
  { box: { x: 0.6, z: SOUTH - 0.04, w: 0.24, d: 0.015 }, h: 0.28, y: 1.46, color: '#7e8c92', roughness: 0.38 },
  { box: { x: 0.98, z: SOUTH - 0.05, w: 0.04, d: 0.03 }, h: 0.16, y: 0.94, color: brass, metalness: 0.65, roughness: 0.38 },
  { box: { x: 0.96, z: SOUTH - 0.07, w: 0.08, d: 0.03 }, h: 0.03, y: 1.0, color: brass, metalness: 0.65, roughness: 0.38 },
  // Transom frame and frosted transom glass above the door.
  { box: { x: 0.6, z: SOUTH - 0.03, w: 1.12, d: 0.09 }, h: 0.4, y: 2.2, color: '#2a2c2b', metalness: 0.45, roughness: 0.48 },
  { box: { x: 0.6, z: SOUTH - 0.045, w: 0.96, d: 0.02 }, h: 0.28, y: 2.26, color: '#9da49c', roughness: 0.45 },
  // Booking side ceiling caged bulb (warm 2700 K practical light).
  ...cagedCeilingLight(2, 0.5, '#ffc278', 1.7, 8.5),
]

const figures: readonly Figure[] = [
  { id: 'barnette', cast: 'barnette', at: BARNETTE_AT_BARS, facing: -Math.PI / 2, height: 1.82, when: (s) => !answered(s) },
  { id: 'barnetteDesk', cast: 'barnette', at: vec(3.2, -2.4), facing: 0, height: 1.82, when: answered },
  { id: 'ashby', cast: 'ashby', at: ASHBY_AT, facing: -Math.PI / 2, height: 1.8, when: answered },
  { id: 'eli', cast: 'eli', at: vec(-2.6, -2.9), facing: Math.PI / 2, height: 1.8, activity: 'sit', when: (s) => !answered(s) || eliStays(s) },
  { id: 'eliOut', cast: 'eli', at: vec(0.4, 3.2), facing: Math.PI, height: 1.8, when: (s) => answered(s) && !eliStays(s) },
  { id: 'curly', cast: 'curly', at: vec(-4.3, -1.6), facing: Math.PI / 2, height: 1.75, activity: 'sit', when: (s) => !curlyClaps(s) },
  { id: 'curlyOut', cast: 'curly', at: vec(-0.9, 2.4), facing: -0.6, height: 1.75, when: curlyClaps },
]

export const jail: Space = {
  id: 'jail',
  act: 'Act 1: Flood',
  place: 'cityJail',
  name: 'The city jail',
  interior: true,
  size: { w: W, d: D },
  ground: '#5e5d58',
  spawn: CELL_SPAWN,
  spawnFacing: CELL_FACING,
  props: [
    wall(0, -D / 2, W, 0.3),
    wall(0, D / 2, W, 0.3),
    wall(-W / 2, 0, 0.3, D),
    wall(W / 2, 0, 0.3, D),
    ...floorAndTrim,
    ...bars,
    ...cellProps,
    ...deskProps,
  ],
  figures,
  spots: [
    { id: 'barnette', x: BARNETTE_AT_BARS.x, z: BARNETTE_AT_BARS.z, r: 1.5, prompt: 'Go to the bars' },
    { id: 'coverEli', x: -1.7, z: 0.2, r: 1.3, note: 'coverEli', prompt: 'Step to the bars: "I started it."' },
    { id: 'blameEli', x: -2.6, z: -2.6, r: 1.4, note: 'blameEli', prompt: 'Point at Eli: "He threw the first punch."' },
    { id: 'sideCurly', x: -3.9, z: -1.4, r: 1.4, note: 'sideCurly', prompt: 'Nod at Curly: "Ask Curly. He saw it."' },
    { id: 'ashby', x: ASHBY_AT.x, z: ASHBY_AT.z, r: 1.9, prompt: 'Talk to the man at the desk' },
  ],
}

// Barnette at the bars until Wade has answered him; after his cutscene, Decision 1's three untimed diegetic cell spots
// stand inside the cell. Once answered, Ashby waits at the desk.
export const jailSpot = (s: State, id: string, staged?: string): boolean => {
  if (answered(s)) return id === 'ashby'
  if (staged === 'a1_tank_barnette') return id === 'coverEli' || id === 'blameEli' || id === 'sideCurly'
  return id === 'barnette'
}
